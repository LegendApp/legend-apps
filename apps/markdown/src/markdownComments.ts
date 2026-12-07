import type { MarkdownSavedPassage, MarkdownStoredPassage } from "@legend-apps/markdown-document";
import { observable } from "@legendapp/state";
import { markdownStorage } from "./markdownStorage";

export type MarkdownEditorialFocus = "clarity" | "repetition" | "sources";

export type MarkdownCommentThread = {
  id: number;
  passage: MarkdownStoredPassage;
  editorialFocus?: MarkdownEditorialFocus;
  comment: string;
  replies: string[];
  resolved: boolean;
};

type NewComment = Pick<MarkdownCommentThread, "comment" | "passage" | "editorialFocus">;
export type MarkdownEditorialFinding = NewComment & { editorialFocus: MarkdownEditorialFocus };

type CommentFile = {
  nextId: number;
  byFilename: Record<string, MarkdownCommentThread[]>;
  archived?: { filename: string; threads: MarkdownCommentThread[] }[];
};

const filename = "markdown-comments.json";
const format = { format: "text" } as const;
const emptyThreads: readonly MarkdownCommentThread[] = [];

type CommentRename = { from: string; to: string };

function moveCommentThreads(current: CommentFile, { from, to }: CommentRename): CommentFile {
  const threads = current.byFilename[from];
  const previousDestination = current.byFilename[to];
  if (!threads && !previousDestination) return current;
  const byFilename = { ...current.byFilename };
  delete byFilename[from];
  delete byFilename[to];
  if (threads) byFilename[to] = threads;
  const archived = previousDestination
    ? [...(current.archived ?? []), { filename: to, threads: previousDestination }]
    : current.archived;
  return { ...current, byFilename, archived };
}

function isThreadList(threads: MarkdownCommentThread[]) {
  return Array.isArray(threads) && threads.every(thread => {
    const passage = thread?.passage;
    return Number.isSafeInteger(thread?.id) && typeof thread.comment === "string" &&
      typeof thread.resolved === "boolean" && Array.isArray(thread.replies) &&
      thread.replies.every(reply => typeof reply === "string") &&
      !!passage && Number.isSafeInteger(passage.blockIndex) && typeof passage.sourceHash === "string" &&
      typeof passage.markdown === "string" && typeof passage.quote === "string" &&
      ("sourceQuote" in passage ? passage.sourceQuote === true :
        typeof passage.renderedText === "string" && Number.isSafeInteger(passage.start) && Number.isSafeInteger(passage.end));
  });
}

function readCommentFile(source: string): CommentFile {
  const saved: CommentFile = JSON.parse(source);
  if (!Number.isSafeInteger(saved?.nextId) || saved.nextId < 1 || !saved.byFilename ||
      Array.isArray(saved.byFilename) || typeof saved.byFilename !== "object" ||
      !Object.values(saved.byFilename).every(isThreadList) ||
      (saved.archived !== undefined && (!Array.isArray(saved.archived) ||
        !saved.archived.every(entry => typeof entry?.filename === "string" && isThreadList(entry.threads))))) {
    throw new Error("Invalid comment storage format.");
  }
  return saved;
}

export function createMarkdownCommentStore(storage: Pick<typeof markdownStorage, "list" | "read" | "write">) {
  const documents$ = observable<CommentFile["byFilename"]>({});
  let data: CommentFile | undefined;
  const pendingRenames$ = observable<CommentRename[]>([]);
  const hasPendingRename = (path: string) => {
    const pendingRenames = pendingRenames$.get();
    for (let index = pendingRenames.length - 1; index >= 0; index--) {
      const { from, to } = pendingRenames[index]!;
      if (to === path) return true;
      if (from === path) return false;
    }
    return false;
  };

  const publish = (next: CommentFile) => {
    data = next;
    documents$.set(next.byFilename);
  };

  const load = (): CommentFile => {
    if (data) return data;
    const pendingRenames = pendingRenames$.peek();
    let saved: CommentFile;
    try {
      const source = storage.read(filename, format);
      if (source === undefined) {
        // Native storage also returns undefined for a file it cannot read.
        if (pendingRenames.length || storage.list("", { extension: "json" }).some(entry => entry.name === filename)) {
          throw new Error("Comment storage is unavailable.");
        }
        return { nextId: 1, byFilename: {} };
      }
      saved = readCommentFile(source);
    } catch (error) {
      throw new Error(`Could not read Markdown comments. Restore a readable ${filename}. ${String(error)}`);
    }
    const current = pendingRenames.reduce(moveCommentThreads, saved);
    publish(current);
    return current;
  };

  const pendingRenameError = (path: string, error: unknown) =>
    new Error(`Renamed the file to "${path}". Restore access to a readable, writable ${filename}, then submit the current filename again before quitting to save its comments. ${String(error)}`);

  const write = (next: CommentFile) => {
    storage.write(filename, JSON.stringify(next), format);
    pendingRenames$.set([]);
    publish(next);
  };

  const update = (path: string, id: number, change: (thread: MarkdownCommentThread) => MarkdownCommentThread) => {
    const current = load();
    const threads = current.byFilename[path];
    if (!threads?.some(thread => thread.id === id)) return;
    write({
      ...current,
      byFilename: { ...current.byFilename, [path]: threads.map(thread => thread.id === id ? change(thread) : thread) },
    });
  };

  const append = (path: string, current: CommentFile, comments: readonly NewComment[]) => {
    const added = comments.map((comment, index) => ({
      ...comment, id: current.nextId + index, replies: [], resolved: false,
    }));
    write({
      ...current,
      nextId: current.nextId + added.length,
      byFilename: { ...current.byFilename, [path]: [...(current.byFilename[path] ?? []), ...added] },
    });
    return added[0]?.id;
  };

  return {
    load,
    hasPendingRename,
    threads: (path: string) => documents$[path].get() ?? emptyThreads,
    add(path: string, passage: MarkdownSavedPassage, comment: string) {
      const body = comment.trim();
      if (body) append(path, load(), [{ passage, comment: body }]);
    },
    addEditorialReview(path: string, findings: readonly MarkdownEditorialFinding[]) {
      const current = load();
      const threads = current.byFilename[path] ?? [];
      const key = ({ editorialFocus, passage, comment }: NewComment) =>
        JSON.stringify([editorialFocus, passage.sourceHash, passage.blockIndex, passage.quote, comment]);
      const existing = new Map<string, number | undefined>(threads.filter(thread => thread.editorialFocus).map(thread => [key(thread), thread.id]));
      const added: MarkdownEditorialFinding[] = [];
      let existingId: number | undefined;
      for (const finding of findings) {
        const id = key(finding);
        if (existing.has(id)) {
          existingId ??= existing.get(id);
        } else {
          added.push(finding);
          existing.set(id, undefined);
        }
      }
      return added.length ? append(path, current, added) : existingId;
    },
    reply(path: string, id: number, reply: string) {
      const body = reply.trim();
      if (body) update(path, id, thread => ({ ...thread, replies: [...thread.replies, body] }));
    },
    setResolved(path: string, id: number, resolved: boolean) {
      update(path, id, thread => ({ ...thread, resolved }));
    },
    retryRename(path: string) {
      if (!hasPendingRename(path)) return;
      try {
        write(load());
      } catch (error) {
        throw pendingRenameError(path, error);
      }
    },
    rename(from: string, to: string, restoreFile: () => void) {
      if (from === to) return;
      const move = { from, to };
      let current: CommentFile;
      try {
        current = load();
      } catch (error) {
        pendingRenames$.set(moves => [...moves, move]);
        throw pendingRenameError(to, error);
      }
      const next = moveCommentThreads(current, move);
      if (next === current && !hasPendingRename(from)) return;
      try {
        write(next);
      } catch (error) {
        try {
          restoreFile();
        } catch (restoreError) {
          pendingRenames$.set(moves => [...moves, move]);
          publish(next);
          throw pendingRenameError(to, `${String(error)} ${String(restoreError)}`);
        }
        throw new Error(`The file kept its original filename. Restore write access to ${filename} and retry the rename. ${String(error)}`);
      }
    },
  };
}

export const markdownComments = createMarkdownCommentStore(markdownStorage);

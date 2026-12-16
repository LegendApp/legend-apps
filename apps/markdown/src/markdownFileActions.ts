import { nativeMarkdownDocumentAdapter, type MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { renameMarkdownFilePath } from "@legend-apps/markdown-parser";
import { showPrompt } from "@legendapp/spark/dialogs";
import { copy, revealInFileManager, stat, trash } from "@legendapp/spark/files";
import type { FileAction } from "@legend-apps/workspace";
import { removeRecentMarkdownFile } from "./appMetadata";
import { markdownComments } from "./markdownComments";
import { prepareMarkdownFileRename } from "./markdownEditorActions";
import { getFilename, getMarkdownFilenameParts, validateMarkdownTitle } from "./markdownFiles";
import type { MarkdownCloseGroup } from "./useMarkdownDocumentSession";

export type PrepareMarkdownTabForClose = {
  commands: () => MarkdownDocumentCommands | null;
  isDirty: () => boolean;
  prepare: (reason: "close" | "quit" | "delete", group?: MarkdownCloseGroup) => Promise<string | null>;
};

type FileActionTab = {
  path: string;
  key: number | object;
  editor?: PrepareMarkdownTabForClose;
};

type FileActionWindow = {
  paths: () => readonly string[];
  refreshSidebar: () => void;
  tabs: (paths: readonly string[]) => FileActionTab[];
  remove: (paths: readonly string[]) => void;
};

const windows = new Set<FileActionWindow>();
let mutationInFlight = false;

export function registerMarkdownFileActionWindow(window: FileActionWindow) {
  windows.add(window);
  return () => { windows.delete(window); };
}

export function resolveMarkdownFileActionPath(path: string) {
  return nativeMarkdownDocumentAdapter.resolveFilePath?.(path) ?? path;
}

function matchingWindows(source: string) {
  return [...windows].map(window => ({
    window,
    paths: window.paths().filter(path => path === source || resolveMarkdownFileActionPath(path) === source),
  }));
}

export function hasUnsavedMarkdownDocument(path: string) {
  return matchingWindows(resolveMarkdownFileActionPath(path)).some(({ window, paths }) =>
    window.tabs(paths).some(tab => tab.editor?.isDirty()));
}

function refreshSidebars() {
  for (const window of windows) window.refreshSidebar();
}

async function statFile(path: string) {
  const info = await stat(path);
  if (info.type !== "file") throw new Error("Choose the original Markdown file.");
  const { identity } = info;
  if (!identity) throw new Error("The original file could not be identified.");
  return { ...info, identity };
}

async function renameMarkdownFile(path: string, source: string, windowId: string, verify: () => Promise<string>) {
  const { basename, extension } = getMarkdownFilenameParts(path);
  const result = await showPrompt({ title: "Rename File", defaultValue: basename, confirmLabel: "Rename", windowId });
  if (result.canceled) return;
  const name = validateMarkdownTitle(result.value) + extension;
  const destination = source.slice(0, source.lastIndexOf("/") + 1) + name;
  const identity = await verify();
  if (name === getFilename(path)) {
    if (__DEV__) markdownComments.retryRename(source);
    return;
  }

  await relocateMarkdownFile(path, source, destination, identity);
}

export async function dropMarkdownFiles(paths: readonly string[], directory: string, duplicate: boolean) {
  if (mutationInFlight) throw new Error("Finish the other file action first.");
  mutationInFlight = true;
  try {
    const folder = resolveMarkdownFileActionPath(directory);
    for (const path of paths) {
      const source = resolveMarkdownFileActionPath(path);
      const destination = folder.replace(/\/$/, "") + "/" + getFilename(path);
      const { identity } = await statFile(path);
      if (duplicate) await copy(path, destination);
      else if (source !== destination) await relocateMarkdownFile(path, source, destination, identity);
    }
  } finally {
    mutationInFlight = false;
    if (duplicate) refreshSidebars();
  }
}

async function relocateMarkdownFile(path: string, source: string, destination: string, identity: string) {
  const destinationPath = resolveMarkdownFileActionPath(destination);
  for (const window of windows) {
    if (window.paths().some(open => {
      const resolved = resolveMarkdownFileActionPath(open);
      return resolved !== source && resolved === destinationPath;
    })) {
      throw new Error("That filename is open. Choose another name.");
    }
  }
  const commands = matchingWindows(source)
    .flatMap(({ window, paths }) => window.tabs(paths))
    .map(tab => tab.editor?.commands()).find(Boolean);
  try {
    if (commands) {
      await commands.renameFile(getFilename(destination), prepareMarkdownFileRename, __DEV__ ? markdownComments.rename : undefined, { path, identity, destination });
    } else {
      const finishRename = prepareMarkdownFileRename(source, destination);
      renameMarkdownFilePath(path, destination, identity);
      let restored = false;
      try {
        if (__DEV__) {
          markdownComments.rename(source, destination, () => {
            renameMarkdownFilePath(destination, source, identity);
            restored = true;
          });
        }
      } finally {
        if (!restored) {
          finishRename();
          removeRecentMarkdownFile(path);
        }
      }
    }
  } finally {
    refreshSidebars();
  }
}

async function deleteMarkdownFile(path: string, source: string, file: NonNullable<MarkdownCloseGroup["file"]>) {
  const closeState = (tab: FileActionTab) => tab.editor?.commands()?.getCloseState?.();
  const snapshots = new Map(matchingWindows(source).map(({ window, paths }) => [
    window, window.tabs(paths).map(tab => ({ ...tab, view: closeState(tab)?.view })),
  ]));
  const tabs = [...snapshots.values()].flat();
  const views = new Set(tabs.flatMap(tab => tab.view ? [tab.view] : []));
  const group: MarkdownCloseGroup = { views, approvedDocuments: new Map(), file };
  const canClose = (window: FileActionWindow, tab: FileActionTab) => {
    const state = closeState(tab);
    return snapshots.get(window)?.some(prior => prior.path === tab.path && prior.key === tab.key &&
      prior.editor === tab.editor && prior.view === state?.view) &&
      (state ? group.approvedDocuments.get(state.document)?.() : true);
  };
  const changedError = () => new Error("An editor for this file changed while Delete was pending. Try again.");
  for (const tab of tabs) {
    if (!tab.editor && typeof tab.key === "number") throw changedError();
    if (tab.editor && !await tab.editor.prepare("delete", group)) return;
  }
  const identity = await file.verify("check");
  const matches = matchingWindows(source);
  for (const { window, paths } of matches) {
    if (window.tabs(paths).some(tab => !canClose(window, tab))) throw changedError();
  }

  await trash(path, { expectedIdentity: identity });
  const removedPaths = new Set([path]);
  let retainedEditor = false;
  for (const { window, paths } of matches) {
    if (!windows.has(window)) continue;
    const safePaths = paths.filter(file => window.tabs([file]).every(tab => canClose(window, tab)));
    if (safePaths.length !== paths.length) retainedEditor = true;
    if (safePaths.length) window.remove(safePaths);
    for (const file of safePaths) removedPaths.add(file);
  }
  refreshSidebars();
  for (const removed of removedPaths) removeRecentMarkdownFile(removed);
  if (retainedEditor) throw new Error("The file moved to Trash. Editors that changed during Delete were kept open.");
}

export async function prepareMarkdownFileAction(path: string, windowId: string) {
  const source = resolveMarkdownFileActionPath(path);
  const [selection] = await Promise.allSettled([statFile(path)]);
  return async (action: FileAction) => {
    if (action === "reveal") {
      await revealInFileManager(path);
      return;
    }
    if (selection.status === "rejected") throw selection.reason;
    if (mutationInFlight) throw new Error("Finish the other file action first.");
    mutationInFlight = true;
    try {
      let expected = selection.value;
      let savedIdentity: string | undefined;
      const file: NonNullable<MarkdownCloseGroup["file"]> = {
        async verify(phase) {
          const current = await statFile(path);
          const identity = phase === "check" ? expected.identity : savedIdentity;
          if (current.identity !== identity || resolveMarkdownFileActionPath(path) !== source || (phase === "check" && (
            current.modifiedAt !== expected.modifiedAt || current.size !== expected.size
          ))) throw new Error("The file changed while the action was pending. Try again.");
          expected = current;
          savedIdentity = undefined;
          return current.identity;
        },
        saveGuard: () => ({
          expectedIdentity: expected.identity,
          onSaved: identity => { savedIdentity = identity; },
        }),
      };
      if (action === "rename") await renameMarkdownFile(path, source, windowId, () => file.verify("check"));
      else await deleteMarkdownFile(path, source, file);
    } finally {
      mutationInFlight = false;
    }
  };
}

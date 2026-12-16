import { WorkspaceSearchPanel } from "@legend-apps/workspace/file-search";
import { FileFinder } from "@legendapp/spark/fff";
import { useEffect, useState } from "react";
import { getFilename, isMarkdownPath, normalizePath } from "./markdownFiles";
import { markdownHotkeyRouter } from "./markdownHotkeys";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export type SearchLocation = { path: string; sourceByte: number; query: string };
type Result = SearchLocation & { key: string; name: string; directory: string };
type Props = {
  folders: readonly string[];
  onDismiss: () => void;
  onError: (error: unknown) => void;
  onOpen: (result: SearchLocation) => void;
  windowId: string;
};

const limit = 50;

async function search(finders: FileFinder[], folders: readonly string[], query: string, current: () => boolean) {
  const matches = new Map<string, Result>();
  let cursors: (number | undefined)[] = finders.map(() => 0);
  do {
    const pages = await Promise.all(finders.map(async (finder, index) => {
      const cursor = cursors[index];
      if (cursor === undefined) return;
      return finder.multiGrep({
        patterns: [query], cursor, pageSize: limit, timeBudgetMs: 50, enforceTimeBudget: true,
      });
    }));
    cursors = pages.map((page, index) => {
      if (!page) return;
      const root = normalizePath(folders[index]);
      for (const match of page.items) {
        if (match.isBinary || !isMarkdownPath(match.relativePath)) continue;
        if (match.relativePath.split("/").some(part => part === "node_modules" || part === ".git")) continue;
        const path = normalizePath(root + "/" + match.relativePath);
        if (!path.startsWith(root === "/" ? "/" : root + "/")) continue;
        const sourceByte = match.byteOffset + match.col;
        const key = path + ":" + sourceByte;
        const label = folders.length > 1 ? getFilename(root) + "/" + match.relativePath : match.relativePath;
        matches.set(key, {
          path, sourceByte, query, key, name: label + ":" + match.lineNumber, directory: match.lineContent.trim(),
        });
      }
      return page.nextCursor !== undefined && page.nextCursor > cursors[index]! ? page.nextCursor : undefined;
    });
  } while (current() && matches.size < limit && cursors.some(cursor => cursor !== undefined));
  const results = [...matches.values()].slice(0, limit);
  const more = matches.size > limit || cursors.some(cursor => cursor !== undefined);
  return { results, status: more ? "Showing 50 matches. Refine your search to narrow results." : results.length ? undefined : "No matches" };
}

export function MarkdownSearchAllFiles({ folders, ...props }: Props) {
  const { colors } = useMarkdownWindowTheme();
  const [query, setQuery] = useState("");
  const [finders, setFinders] = useState<FileFinder[]>();
  const [error, setError] = useState<string>();
  const [page, setPage] = useState<{ results: Result[]; status?: string }>();
  useEffect(() => {
    if (!folders.length) return;
    let active = true;
    const opened: FileFinder[] = [];
    async function open(basePath: string) {
      const finder = await FileFinder.create({ basePath, followSymlinks: false });
      if (!active) {
        await finder.close();
        return finder;
      }
      opened.push(finder);
      if (!await finder.waitForIndexReady(30000)) throw new Error("Indexing timed out");
      return finder;
    }
    void Promise.all(folders.map(open)).then(
      ready => { if (active) setFinders(ready); },
      reason => { if (active) setError(String(reason)); },
    );
    return () => {
      active = false;
      for (const finder of opened) void finder.close().catch(props.onError);
    };
  }, [folders, props.onError]);

  useEffect(() => {
    if (!finders || !query.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      void search(finders, folders, query, () => active).then(
        result => { if (active) setPage(result); },
        reason => { if (active) setPage({ results: [], status: String(reason) }); },
      );
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
      for (const finder of finders) finder.cancelSearches();
    };
  }, [finders, folders, query]);

  const status = !folders.length ? "Add a folder to this workspace to search its Markdown files."
    : error ?? (!query.trim() ? "Search Markdown file contents in this workspace"
      : !finders ? "Indexing…" : !page ? "Searching…" : page.status);
  return (
    <WorkspaceSearchPanel
      {...props}
      colors={colors}
      multiline
      label="Workspace search results"
      query={query}
      results={page?.results ?? []}
      router={markdownHotkeyRouter}
      searchLabel="Search All Files"
      setQuery={text => {
        if (text === query) return;
        setPage(undefined);
        setQuery(text);
      }}
      status={status}
    />
  );
}

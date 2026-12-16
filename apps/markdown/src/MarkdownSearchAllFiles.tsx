import { WorkspaceSearchPanel } from "@legend-apps/workspace/file-search";
import { FileFinder } from "@legendapp/spark/fff";
import { useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { SFSymbol } from "@legendapp/spark/ui/symbol";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { getFilename, isMarkdownPath, normalizePath } from "./markdownFiles";
import { markdownHotkeyRouter } from "./markdownHotkeys";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export type SearchLocation = { path: string; sourceByte: number; query: string };
type Result = SearchLocation & { file: string; line: number; key: string; name: string; directory: string };
type Props = {
  onPin: (selected?: Result) => void;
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
          path, sourceByte, query, key, file: label, line: match.lineNumber, name: label + ":" + match.lineNumber, directory: match.lineContent.trim(),
        });
      }
      return page.nextCursor !== undefined && page.nextCursor > cursors[index]! ? page.nextCursor : undefined;
    });
  } while (current() && matches.size < limit && cursors.some(cursor => cursor !== undefined));
  const results = [...matches.values()].slice(0, limit);
  const more = matches.size > limit || cursors.some(cursor => cursor !== undefined);
  return { results, status: more ? "Showing 50 matches. Refine your search to narrow results." : results.length ? undefined : "No matches" };
}

const inactive: readonly string[] = [];
const SearchContext = createContext<ReturnType<typeof useSearch> | null>(null);

// Keep the native indexes and in-flight query alive as the UI moves between split view children.
export function MarkdownSearchProvider({ folders = inactive, children, onError }: {
  folders?: readonly string[]; children: ReactNode; onError: Props["onError"];
}) {
  const search = useSearch(folders, onError);
  return <SearchContext.Provider value={search}>{children}</SearchContext.Provider>;
}

function useSearch(folders: readonly string[], onError: Props["onError"]) {
  const [query, setQuery] = useState("");
  const [finders, setFinders] = useState<FileFinder[]>();
  const [error, setError] = useState<string>();
  const [page, setPage] = useState<{ results: Result[]; status?: string }>();
  const [scope, setScope] = useState(folders);
  if (scope !== folders) {
    setScope(folders);
    setFinders(undefined);
    setError(undefined);
    setPage(undefined);
    if (folders === inactive) setQuery("");
  }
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
      for (const finder of opened) void finder.close().catch(onError);
    };
  }, [folders, onError]);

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
  return {
    query, results: page?.results ?? [], status,
    setQuery(text: string) {
      if (text === query) return;
      setPage(undefined);
      setQuery(text);
    },
  };
}

export function MarkdownSearchAllFiles(props: Props) {
  const search = useContext(SearchContext)!;
  const { colors } = useMarkdownWindowTheme();
  return (
    <WorkspaceSearchPanel {...props} {...search} colors={colors} multiline label="Workspace search results"
      router={markdownHotkeyRouter} searchLabel="Search All Files" />
  );
}

const sidebarKeys = [
  { id: "next", title: "Next Match", defaultBindings: ["Down"], repeat: true },
  { id: "previous", title: "Previous Match", defaultBindings: ["Up"], repeat: true },
  { id: "open", title: "Open Match", defaultBindings: ["Enter"] },
  { id: "dismiss", title: "Close Search", defaultBindings: ["Escape"] },
];

export function MarkdownSearchSidebar({ focus, initialSelection, onFocusChange, titleBarHeight, onOpen, onDismiss, onError, windowId }:
  Omit<Props, "onPin"> & { focus: number; initialSelection?: string; onFocusChange: (focused: boolean) => void; titleBarHeight: number }) {
  const { colors } = useMarkdownWindowTheme();
  const { results, status, query, setQuery } = useContext(SearchContext)!;
  const input = useRef<TextInput>(null);
  const scroll = useRef<ScrollView>(null);
  const [focused, setFocused] = useState(false);
  const [selection, select] = useState(initialSelection);
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const groups = new Map<string, Result[]>();
  for (const result of results) {
    const group = groups.get(result.path);
    if (group) group.push(result);
    else groups.set(result.path, [result]);
  }
  const visible = [...groups.values()].flatMap(group => collapsed.has(group[0].path) ? [] : group);
  const index = Math.max(0, visible.findIndex(result => result.key === selection));
  const selected = visible[index];
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [focus]);

  useEffect(() => {
    if (!focused) return;
    onFocusChange(true);
    return () => onFocusChange(false);
  }, [focused, onFocusChange]);

  const viewport = useRef({ height: 0, offset: 0 });
  const reveal = () => {
    const { height, offset } = viewport.current;
    if (!height || !selected) return;
    const headers = [...groups.keys()].indexOf(selected.path) + 1;
    const y = headers * headerHeight + index * matchHeight;
    if (y < offset || y + matchHeight > offset + height) {
      scroll.current?.scrollTo({ y: Math.max(0, y - height / 2), animated: false });
    }
  };
  useEffect(reveal, [selected, index, collapsed]);
  useRoutedHotkeys({
    definitions: sidebarKeys, enabled: focused, router: markdownHotkeyRouter, scope: { kind: "window", windowId }, onError,
    handlers: {
      next: () => { if (visible[index + 1]) select(visible[index + 1].key); },
      previous: () => { if (index > 0) select(visible[index - 1].key); },
      open: () => { if (selected) onOpen(selected); },
      dismiss: onDismiss,
    },
  });

  return (
    <View style={styles.root}>
      <View style={[styles.toolbar, { height: titleBarHeight }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close Search and Show Files" onPress={onDismiss} style={styles.close}>
          <SFSymbol name="xmark" color={colors.foreground} size={12} />
        </Pressable>
      </View>
      <TextInput ref={input} accessibilityLabel="Search All Files" placeholder="Search All Files"
        value={query} onChangeText={text => { setQuery(text); select(undefined); setCollapsed(new Set()); }}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        placeholderTextColor={colors.muted} style={[styles.input, { color: colors.foreground, backgroundColor: colors.surfaceMuted }]} />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="always" scrollEventThrottle={32}
        onLayout={event => { viewport.current.height = event.nativeEvent.layout.height; reveal(); }}
        onScroll={event => { viewport.current.offset = event.nativeEvent.contentOffset.y; }}>
        {[...groups].map(([path, group]) => {
          const expanded = !collapsed.has(path);
          const file = group[0].file;
          return (
            <View key={path}>
              <Pressable accessibilityRole="button" accessibilityLabel={file + ", " + group.length + (group.length === 1 ? " match" : " matches")}
                accessibilityState={{ expanded }} style={styles.group} onPress={() => {
                  const next = new Set(collapsed);
                  if (expanded) next.add(path);
                  else next.delete(path);
                  setCollapsed(next);
                }}>
                <SFSymbol name={expanded ? "chevron.down" : "chevron.right"} color={colors.muted} size={10} />
                <Text ellipsizeMode="head" numberOfLines={1} style={[styles.file, { color: colors.foreground }]}>{file}</Text>
                <Text style={{ color: colors.muted }}>{group.length}</Text>
              </Pressable>
              {expanded && group.map(result => (
                <Pressable key={result.key} accessibilityRole="button" accessibilityLabel={result.name + ", " + result.directory}
                  accessibilityState={{ selected: result === selected }} onPress={() => { select(result.key); onOpen(result); }}
                  style={[styles.match, result === selected && { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[styles.line, { color: colors.muted }]}>{result.line}</Text>
                  <Text numberOfLines={1} style={[styles.snippet, { color: colors.foreground }]}>{result.directory}</Text>
                </Pressable>
              ))}
            </View>
          );
        })}
        {status ? <Text style={[styles.status, { color: colors.muted }]}>{status}</Text> : null}
      </ScrollView>
    </View>
  );
}

const headerHeight = 30;
const matchHeight = 26;
const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 8 },
  toolbar: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center" },
  close: { padding: 8 },
  input: { borderRadius: 7, paddingHorizontal: 8, height: 28, marginBottom: 6, fontSize: 13 },
  group: { height: headerHeight, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 6 },
  file: { flex: 1, fontWeight: "600", fontSize: 13 },
  match: { height: matchHeight, flexDirection: "row", alignItems: "center", borderRadius: 6, paddingHorizontal: 6, gap: 8 },
  line: { fontSize: 11, fontVariant: ["tabular-nums"], minWidth: 24, textAlign: "right" },
  snippet: { flex: 1, fontSize: 12 },
  status: { fontSize: 12, padding: 8 },
});

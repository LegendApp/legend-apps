import { type HotkeyRouter, useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { TextInputSearch, type TextInputSearchRef } from "@legendapp/spark/ui/search";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { listWorkspaceFiles } from "./fileTree";
import { findOpenFileResults } from "./fileSearchResults";

const rowHeight = 28;
/** The pane body Open File needs: its 26 pt of margins, 2 pt of borders, the 38 pt search header, a 22 pt results viewport and the 32 pt footer. */
export const openFilePanelMinHeight = 120;
const panelDefinitions = [
  { id: "next", title: "Next File", defaultBindings: ["Down"], repeat: true },
  { id: "previous", title: "Previous File", defaultBindings: ["Up"], repeat: true },
  { id: "open", title: "Open File", defaultBindings: ["Enter"] },
  { id: "dismiss", title: "Dismiss Open File", defaultBindings: ["Escape"] },
];

export type WorkspaceFileSearchProps = {
  acceptsPath: (path: string) => boolean;
  colors: { border: string; foreground: string; muted: string; surface: string; surfaceMuted: string };
  folders: readonly string[];
  /** The footer's Open File: dismisses the panel for the system picker. */
  onBrowse: () => void;
  onDismiss: () => void;
  onError: (error: unknown) => void;
  onOpen: (path: string) => void;
  label: string;
  recentPaths: readonly string[] | null;
  router: HotkeyRouter;
  searchLabel?: string;
  windowId: string;
};

export function WorkspaceFileSearch({ acceptsPath, colors, folders, label, onBrowse, onDismiss, onError, onOpen, recentPaths, router, searchLabel = label, windowId }: WorkspaceFileSearchProps) {
  const [listing, setListing] = useState<{ folders: readonly string[]; paths: string[] } | null>(null);
  const paths = listing?.folders === folders ? listing.paths : null;
  const ready = paths !== null && recentPaths !== null;
  const [query, setQuery] = useState("");
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  // autoFocus does not take focus on macOS here, so focus once the panel is in the window.
  const input = useRef<TextInputSearchRef>(null);
  useEffect(() => {
    const timeout = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    let current = true;
    void listWorkspaceFiles(folders, error => { if (current) onError(error); }).then(paths => {
      if (current) setListing({ folders, paths: paths.filter(acceptsPath) });
    });
    return () => { current = false; };
  }, [acceptsPath, folders, onError]);
  const results = useMemo(
    () => paths && recentPaths ? findOpenFileResults(paths, folders, recentPaths, query) : [],
    [folders, paths, query, recentPaths],
  );
  const indexForPath = (path: string | null) =>
    path === null ? 0 : Math.max(0, results.findIndex(result => result.path === path));
  const selectedIndex = results.length ? indexForPath(highlightedPath) : -1;
  const selected = results[selectedIndex];
  // Keeps the highlighted row in view as the keyboard moves it.
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  useEffect(() => {
    const height = viewportHeight.current;
    if (selectedIndex < 0 || !height) return;
    const top = selectedIndex * rowHeight;
    if (top < offset.current) scroll.current?.scrollTo({ animated: false, y: top });
    else if (top + rowHeight > offset.current + height) scroll.current?.scrollTo({ animated: false, y: top + rowHeight - height });
  }, [selectedIndex]);

  const moveHighlight = (direction: number) => {
    if (!results.length) return;
    setHighlightedPath(path => {
      const index = Math.max(0, Math.min(indexForPath(path) + direction, results.length - 1));
      return results[index].path;
    });
  };

  useRoutedHotkeys({
    definitions: panelDefinitions,
    handlers: {
      dismiss: onDismiss,
      next: () => moveHighlight(1),
      open: () => { if (selected) onOpen(selected.path); },
      previous: () => moveHighlight(-1),
    },
    router,
    scope: { kind: "window", windowId },
    onError,
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable accessible={false} onPress={onDismiss} style={StyleSheet.absoluteFill} />
      {/* The shadow sits outside the clipped panel, which would clip it too. */}
      <View style={[styles.shadow, { backgroundColor: colors.surface }]}>
        <View accessibilityLabel={label} accessibilityRole="menu" style={[styles.panel, { borderColor: colors.border }]}>
          <View style={[styles.header, { borderColor: colors.border }]}>
            <TextInputSearch
              accessibilityLabel={searchLabel}
              onChangeText={text => { setQuery(text); setHighlightedPath(null); }}
              placeholder="Search files"
              ref={input}
              style={styles.input}
              value={query}
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="always"
            onLayout={event => { viewportHeight.current = event.nativeEvent.layout.height; }}
            onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }}
            ref={scroll}
            scrollEventThrottle={32}
            style={styles.results}
          >
            {results.map(result => (
              <Pressable
                accessibilityLabel={`${result.name}, ${result.directory}`}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: result === selected }}
                key={result.path}
                onHoverIn={() => setHighlightedPath(result.path)}
                onPress={() => onOpen(result.path)}
                style={[styles.row, result === selected && { backgroundColor: colors.surfaceMuted }]}
              >
                <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>{result.name}</Text>
                <Text numberOfLines={1} style={[styles.directory, { color: colors.muted }]}>{result.directory}</Text>
              </Pressable>
            ))}
            {ready && results.length === 0
              ? <Text style={[styles.empty, { color: colors.muted }]}>{query.trim() ? "No matching files" : "No recent files"}</Text>
              : null}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onBrowse} style={[styles.footer, { borderColor: colors.border }]}>
            <Text style={[styles.name, { color: colors.foreground }]}>Open File</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  directory: {
    flexShrink: 1,
    fontSize: 11,
  },
  empty: {
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  footer: {
    borderTopWidth: 1,
    height: 32,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  header: {
    borderBottomWidth: 1,
    height: 38,
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  input: {
    height: 28,
  },
  name: {
    flexShrink: 0,
    fontSize: 13,
  },
  panel: {
    borderWidth: 1,
    borderRadius: 8,
    flexShrink: 1,
    overflow: "hidden",
  },
  shadow: {
    alignSelf: "center",
    borderRadius: 8,
    // The panel shrinks to the pane, taking its rows from the results so the search field and footer stay.
    flexShrink: 1,
    marginBottom: 8,
    marginTop: 18,
    maxWidth: "90%",
    shadowColor: "#000000",
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    width: 440,
  },
  results: {
    maxHeight: 320,
  },
  row: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: 8,
    height: rowHeight,
    paddingHorizontal: 12,
    paddingTop: 6,
  },
});

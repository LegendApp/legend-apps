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
  getRecentPaths: () => readonly string[] | Promise<readonly string[]>;
  label: string;
  router: HotkeyRouter;
  searchLabel?: string;
  windowId: string;
};

export function WorkspaceFileSearch({ acceptsPath, colors, folders, getRecentPaths, label, onBrowse, onDismiss, onError, onOpen, router, searchLabel = label, windowId }: WorkspaceFileSearchProps) {
  const [listing, setListing] = useState<{ folders: readonly string[]; paths: string[]; recents: readonly string[] } | null>(null);
  const currentListing = listing?.folders === folders ? listing : null;
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  // autoFocus does not take focus on macOS here, so focus once the panel is in the window.
  const input = useRef<TextInputSearchRef>(null);
  useEffect(() => {
    const timeout = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    let current = true;
    void Promise.all([
      listWorkspaceFiles(folders, error => { if (current) onError(error); }),
      Promise.resolve().then(getRecentPaths).catch(error => {
        if (current) onError(error);
        return [];
      }),
    ]).then(([paths, recents]) => {
      if (current) setListing({ folders, paths: paths.filter(acceptsPath), recents });
    });
    return () => { current = false; };
  }, [acceptsPath, folders, getRecentPaths, onError]);
  const results = useMemo(
    () => currentListing ? findOpenFileResults(currentListing.paths, folders, currentListing.recents, query) : [],
    [currentListing, folders, query],
  );
  const selectedIndex = Math.min(highlighted, results.length - 1);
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

  useRoutedHotkeys({
    definitions: panelDefinitions,
    handlers: {
      dismiss: onDismiss,
      next: () => { if (results.length) setHighlighted(index => Math.min(index + 1, results.length - 1)); },
      open: () => { if (selected) onOpen(selected.path); },
      previous: () => setHighlighted(index => Math.max(Math.min(index, results.length - 1) - 1, 0)),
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
              onChangeText={text => { setQuery(text); setHighlighted(0); }}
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
            {results.map((result, index) => (
              <Pressable
                accessibilityLabel={`${result.name}, ${result.directory}`}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: result === selected }}
                key={result.path}
                onHoverIn={() => setHighlighted(index)}
                onPress={() => onOpen(result.path)}
                style={[styles.row, result === selected && { backgroundColor: colors.surfaceMuted }]}
              >
                <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>{result.name}</Text>
                <Text numberOfLines={1} style={[styles.directory, { color: colors.muted }]}>{result.directory}</Text>
              </Pressable>
            ))}
            {currentListing && results.length === 0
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

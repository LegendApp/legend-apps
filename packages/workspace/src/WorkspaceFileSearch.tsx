import { type HotkeyRouter, useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { TextInput, type TextInputRef } from "@legendapp/spark/ui";
import { SFSymbol } from "@legendapp/spark/ui/symbol";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { listWorkspaceFiles } from "./fileTree";
import { findOpenFileResults } from "./fileSearchResults";

/** The pane body Open File needs: its 26 pt of margins, 2 pt of borders, the 38 pt search header, a 22 pt results viewport and the 32 pt footer. */
export const openFilePanelMinHeight = 120;
const panelDefinitions = [
  { id: "next", title: "Next File", defaultBindings: ["Down"], repeat: true },
  { id: "previous", title: "Previous File", defaultBindings: ["Up"], repeat: true },
  { id: "open", title: "Open File", defaultBindings: ["Enter"] },
  { id: "dismiss", title: "Dismiss Open File", defaultBindings: ["Escape"] },
];

const pinnableDefinitions = [...panelDefinitions, { id: "pin", title: "Show Search in Sidebar", defaultBindings: ["Cmd+Enter"] }];

export type WorkspaceFileSearchProps = {
  acceptsPath: (path: string) => boolean;
  colors: { border: string; foreground: string; muted: string; surface: string; surfaceMuted: string };
  folders: readonly string[];
  /** Dismisses search and opens the system picker. */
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
  return (
    <WorkspaceSearchPanel
      {...{ colors, label, onBrowse, onDismiss, onError, query, results, router, searchLabel, setQuery, windowId }}
      onOpen={result => onOpen(result.path)}
      status={ready && !results.length ? query.trim() ? "No matching files" : "No recent files" : undefined}
    />
  );
}

type SearchPanelProps<T> = Pick<WorkspaceFileSearchProps, "colors" | "label" | "onDismiss" | "onError" | "router" | "windowId"> & {
  onBrowse?: () => void;
  multiline?: boolean;
  onPin?: (selected: T | undefined) => void;
  onOpen: (result: T) => void;
  query: string;
  results: readonly T[];
  searchLabel: string;
  setQuery: (query: string) => void;
  status?: string;
};

export function WorkspaceSearchPanel<T extends { path: string; name: string; directory: string; key?: string }>({
  colors, label, multiline, onBrowse, onDismiss, onError, onOpen, onPin, query, results, router, searchLabel, setQuery, status, windowId,
}: SearchPanelProps<T>) {
  const rowHeight = multiline ? 46 : 28;
  const keyFor = (result: T) => result.key ?? result.path;
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  // autoFocus does not take focus on macOS here, so focus once the panel is in the window.
  const input = useRef<TextInputRef>(null);
  useEffect(() => {
    const timeout = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(timeout);
  }, []);
  const indexForPath = (path: string | null) =>
    path === null ? 0 : results.findIndex(result => keyFor(result) === path);
  const selectedIndex = results.length ? indexForPath(highlightedPath) : -1;
  const selected = results[selectedIndex];
  // Keeps the highlighted row in view as the keyboard moves it.
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  useEffect(() => {
    const height = viewportHeight.current;
    if (selectedIndex < 0 || !height) return;
    // The viewport may still have the loading message's height when matches arrive.
    // Never scroll past the top of a row to reveal its bottom.
    const top = selectedIndex * rowHeight;
    const bottomAligned = top + rowHeight - Math.max(height, rowHeight);
    if (top < offset.current) scroll.current?.scrollTo({ animated: false, y: top });
    else if (bottomAligned > offset.current) scroll.current?.scrollTo({ animated: false, y: bottomAligned });
  }, [rowHeight, selectedIndex]);

  const moveHighlight = (direction: number) => {
    if (!results.length) return;
    setHighlightedPath(path => {
      const index = Math.max(0, Math.min(indexForPath(path) + direction, results.length - 1));
      return keyFor(results[index]);
    });
  };

  useRoutedHotkeys({
    definitions: onPin ? pinnableDefinitions : panelDefinitions,
    handlers: {
      ...(onPin && { pin: () => onPin(selected) }),
      dismiss: onDismiss,
      next: () => moveHighlight(1),
      open: () => { if (selected) onOpen(selected); },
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
        <View style={[styles.panel, { borderColor: colors.border }]}>
          <View style={[styles.header, results.length > 0 || status ? { borderBottomWidth: 1, borderColor: colors.border } : null]}>
            <TextInput
              variant="search"
              macos={{ showFocusRing: false }}
              accessibilityLabel={searchLabel}
              onChangeText={text => { setQuery(text); setHighlightedPath(null); }}
              placeholder={onBrowse ? "Search files" : searchLabel}
              ref={input}
              style={styles.input}
              value={query}
            />
          </View>
          <ScrollView
            accessibilityLabel={label}
            accessibilityRole="menu"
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
                key={keyFor(result)}
                onHoverIn={() => setHighlightedPath(keyFor(result))}
                onPress={() => onOpen(result)}
                style={[styles.row, { height: rowHeight }, multiline && styles.multiline, result === selected && { backgroundColor: colors.surfaceMuted }]}
              >
                <Text numberOfLines={1} ellipsizeMode="head" style={[styles.name, { color: colors.foreground }]}>{result.name}</Text>
                <Text numberOfLines={1} style={[styles.directory, { color: colors.muted }]}>{result.directory}</Text>
              </Pressable>
            ))}
            {status
              ? <Text style={[styles.empty, { color: colors.muted }]}>{status}</Text>
              : null}
          </ScrollView>
          {onPin && selected && (
            <SearchActions colors={colors} onOpen={() => onOpen(selected)} onPin={() => onPin(selected)} />
          )}
          {onBrowse && <Pressable accessibilityRole="button" onPress={onBrowse} style={[styles.footer, { borderColor: colors.border }]}>
            <Text style={[styles.name, { color: colors.foreground }]}>Browse…</Text>
          </Pressable>}
        </View>
      </View>
    </View>
  );
}

type SearchColors = WorkspaceFileSearchProps["colors"];

function SearchActions({ colors, onOpen, onPin }: { colors: SearchColors; onOpen: () => void; onPin: () => void }) {
  const [width, setWidth] = useState(440);
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="Search actions"
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[styles.footer, styles.actions, { borderColor: colors.border }]}>
      <SearchAction colors={colors} width={width} onPress={onOpen} />
      <SearchAction colors={colors} width={width} onPress={onPin} sidebar />
    </View>
  );
}

function SearchAction({ colors, width, onPress, sidebar }: {
  colors: SearchColors; width: number; onPress: () => void; sidebar?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const label = sidebar ? "Open in sidebar" : "Open";
  const keycap = [styles.keycap, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={sidebar ? "Command-Return" : "Return"}
      focusable={false}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      tooltip={sidebar ? "Open in sidebar (⌘↩)" : "Open (↩)"}
      style={({ pressed }) => [styles.action, {
        backgroundColor: hovered ? colors.surfaceMuted : "transparent",
        opacity: pressed ? 0.7 : 1,
      }]}
    >
      <View style={styles.keys} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {sidebar && <>
          <View style={keycap}><SFSymbol name="command" size={10} color={colors.foreground} /></View>
          <Text style={[styles.plus, { color: colors.muted }]}>+</Text>
        </>}
        <View style={keycap}><Text style={[styles.keyText, { color: colors.foreground }]}>Enter</Text></View>
      </View>
      {width >= 250 && <Text numberOfLines={1} style={[styles.actionLabel, { color: colors.foreground }]}>
        {sidebar && width < 300 ? "Sidebar" : label}
      </Text>}
    </Pressable>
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
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    justifyContent: "flex-end",
    paddingHorizontal: 6,
  },
  action: {
    alignItems: "center",
    borderRadius: 5,
    cursor: "default" as ViewStyle["cursor"],
    flexDirection: "row",
    gap: 5,
    height: 24,
    paddingHorizontal: 6,
  },
  actionLabel: { fontSize: 11 },
  keys: { alignItems: "center", flexDirection: "row", gap: 3 },
  keycap: {
    alignItems: "center",
    borderRadius: 4,
    borderWidth: 1,
    height: 17,
    justifyContent: "center",
    minWidth: 19,
    paddingHorizontal: 4,
  },
  keyText: { fontSize: 10, fontWeight: "600" },
  plus: { fontSize: 10 },
  input: {
    flex: 1,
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
  multiline: {
    alignItems: "stretch",
    flexDirection: "column",
    gap: 2,
  },
  row: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 6,
  },
});

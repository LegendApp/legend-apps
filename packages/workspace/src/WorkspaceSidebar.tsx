import { showContextMenu, type MenuItem } from "@legendapp/spark/context-menu";
import { revealInFileManager, watch } from "@legendapp/spark/files";
import { Button } from "@legendapp/spark/ui";
import { Sidebar, SidebarItem, type SidebarListStyle } from "@legendapp/spark/ui/sidebar";
import { SFSymbol } from "@legendapp/spark/ui/symbol";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { PlatformColor, Pressable, StyleSheet, Text, View } from "react-native";
import { flattenWorkspaceTree, getPathName, isNotFoundError, isSameListing, listWorkspaceDirectory, type DirectoryListing, type WorkspaceTreeRow } from "./fileTree";
import { showFileActionMenu, type FileActionMenu } from "./fileActionMenu";
import type { IgnoreScope } from "./gitignore";
import { SidebarToggle, trafficLightsWidth, withAlpha } from "./titleBar";
import { createWorkspaceFile, createWorkspaceFolder } from "./workspaceFiles";

/** Concrete colors: SF Symbols do not take PlatformColor. `primary` tints folder symbols. */
export type WorkspaceColors = { border: string; foreground: string; muted: string; primary?: string; selection: string };

export type WorkspaceSidebarRef = { refresh: () => void };

export type WorkspaceSidebarProps = {
  activePath: string | null;
  colors: WorkspaceColors;
  fileMenu?: FileActionMenu;
  files: readonly string[];
  folders: readonly string[];
  /** Enables folder menus (right-click, and the section header's hover button). New File creates `newFileName`. */
  folderMenu?: { newFileName: string; onNewFileError?: (error: unknown) => void; onRemoveFolder: (path: string) => void; windowId: string };
  /** Rows for other files are shown dimmed and cannot be opened. */
  isDocumentPath?: (path: string) => boolean;
  listStyle?: SidebarListStyle;
  onError: (error: unknown) => void;
  /** Called when every expanded folder has its listing, at first after the root folders load. */
  onListingsReady?: () => void;
  onAddFolder?: () => void;
  onDropFiles?: (paths: readonly string[], directory: string, copy: boolean) => Promise<void>;
  onPreviewFile?: (path: string) => void;
  onOpenFile: (path: string) => void;
  outlineContextMenuTarget?: boolean;
  ref?: Ref<WorkspaceSidebarRef>;
  /** Shows the sidebar toggle beside the traffic lights, where the title bar's toggle sits while the sidebar is hidden. */
  onToggleSidebar?: () => void;
  showHiddenFiles?: boolean;
  /** The chrome theme's title bar height; the list starts below it. */
  titleBarHeight: number;
};

const rowHeight = 24;
const sectionHeight = 26;
// AppKit already leaves space above the first inset section. Keep room for its hover button.
const firstSectionHeight = 18;
const indentation = 16;
// Lets a save's burst of file events, and its temporary file, settle before reading.
const refreshDelay = 100;

const folderMenuItems: MenuItem[] = [
  { type: "action", id: "newFile", label: "New File" },
  { type: "action", id: "newFolder", label: "New Folder" },
  { type: "separator" },
  { type: "action", id: "reveal", label: "Reveal in Finder" },
];
const rootFolderMenuItems: MenuItem[] = [...folderMenuItems, { type: "separator" }, { type: "action", id: "remove", label: "Remove Folder from Sidebar" }];

export function WorkspaceSidebar({ activePath, colors, fileMenu, files, folderMenu, folders, isDocumentPath, listStyle, onAddFolder, onDropFiles, onError, onListingsReady, onOpenFile, onPreviewFile, onToggleSidebar, outlineContextMenuTarget, ref, showHiddenFiles, titleBarHeight }: WorkspaceSidebarProps) {
  const [contextMenuPath, setContextMenuPath] = useState<string | null>(null);
  const contextMenuOpen = useRef(false);
  const [listings, setListings] = useState<ReadonlyMap<string, DirectoryListing>>(new Map());
  // Root folders start expanded and other directories collapsed; a toggle flips that.
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const loading = useRef(new Set<string>());
  const expanded = useMemo(() => new Set([
    ...folders.filter(folder => !toggled.has(folder)),
    ...[...toggled].filter(path => !folders.includes(path)),
  ]), [folders, toggled]);
  const roots = useMemo(() => [
    ...folders.map(path => ({ isDirectory: true, name: getPathName(path), path })),
    ...files.map(path => ({ isDirectory: false, name: getPathName(path), path })),
  ], [files, folders]);
  const rows = useMemo(() => flattenWorkspaceTree(roots, listings, expanded, showHiddenFiles), [expanded, listings, roots, showHiddenFiles]);
  // For the refresh below, which outlives renders.
  const latestListings = useRef(listings);
  latestListings.current = listings;
  /** Requests a background read of the loaded directories. */
  const refreshRef = useRef(() => {});
  useImperativeHandle(ref, () => ({ refresh: () => refreshRef.current() }), []);

  const listingsReady = rows.every(row => !row.expanded || listings.has(row.path));
  useEffect(() => {
    if (listingsReady) onListingsReady?.();
  }, [listingsReady, onListingsReady]);

  useEffect(() => {
    for (const row of rows) {
      if (!row.expanded || listings.has(row.path) || loading.current.has(row.path)) continue;
      loading.current.add(row.path);
      listWorkspaceDirectory(row.path, row.parent ? listings.get(row.parent)?.scopes : [])
        .catch((error: unknown) => { onError(error); return { entries: [], scopes: [] }; })
        .then(listing => { setListings(current => new Map(current).set(row.path, listing)); })
        // The directory or its parents' ignore rules may have changed while it loaded.
        .finally(() => { loading.current.delete(row.path); refreshRef.current(); });
    }
  }, [listings, onError, rows]);

  // A watch event only says that something under a folder changed, saves of open files included. So every loaded
  // directory, collapsed ones too, is read again while rows stay mounted, and only different listings replace them.
  useEffect(() => {
    let mounted = true;
    let refreshing = false;
    let stale = false;
    const read = async (path: string, parentScopes: readonly IgnoreScope[], next: Map<string, DirectoryListing>) => {
      const listing = await listWorkspaceDirectory(path, parentScopes).catch((error: unknown) => {
        const previous = latestListings.current.get(path);
        const gone = isNotFoundError(error);
        // A nested directory can disappear mid-refresh; a folder going away is reported while its rows still show.
        if (!gone || (folders.includes(path) && previous?.entries.length)) onError(error);
        // Only absence removes rows. Other failures keep them, and the next change reads again.
        return (!gone && previous) || { entries: [], scopes: [] };
      });
      next.set(path, listing);
      // A folder in the sidebar keeps its own ignore rules, also when another folder contains it.
      const nested = listing.entries.filter(entry => entry.isDirectory && latestListings.current.has(entry.path) && !folders.includes(entry.path));
      await Promise.all(nested.map(entry => read(entry.path, listing.scopes, next)));
    };
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      // Events during a read run one more pass; each pass still publishes, so constant changes cannot starve the tree.
      while (mounted && stale) {
        await new Promise(resolve => setTimeout(resolve, refreshDelay));
        if (!mounted) break;
        stale = false;
        const before = latestListings.current;
        const next = new Map<string, DirectoryListing>();
        // First loads own the directories not listed yet, and request another pass when they finish.
        await Promise.all(folders.filter(folder => before.has(folder)).map(folder => read(folder, [], next)));
        if (!mounted) break;
        setListings(current => {
          // Listings cached before this pass and not read by it are gone from the tree.
          const merged = new Map([...current].filter(([path, listing]) => before.get(path) !== listing && !next.has(path)));
          for (const [path, listing] of next) {
            const previous = current.get(path);
            merged.set(path, previous && isSameListing(previous, listing) ? previous : listing);
          }
          return merged.size === current.size && [...merged].every(([path, listing]) => current.get(path) === listing) ? current : merged;
        });
      }
      refreshing = false;
    };
    const invalidate = () => { stale = true; refresh().catch(onError); };
    refreshRef.current = invalidate;
    const registrations = folders.map(folder => watch(folder, invalidate, { recursive: true }));
    for (const registration of registrations) registration.catch(onError);
    // Changes before the watches started sent no event, as with a folder that was out of the sidebar.
    Promise.allSettled(registrations).then(invalidate);
    return () => {
      mounted = false;
      for (const registration of registrations) registration.then(({ remove }) => remove()).catch(onError);
    };
  }, [folders, onError]);

  const toggle = (path: string) => setToggled(current => { const next = new Set(current); if (!next.delete(path)) next.add(path); return next; });
  const expand = (path: string) => { if (!expanded.has(path)) toggle(path); };
  async function presentContextMenu(path: string, options: Parameters<typeof showContextMenu>[0]): ReturnType<typeof showContextMenu> {
    if (!outlineContextMenuTarget) return showContextMenu(options);
    if (contextMenuOpen.current) return { canceled: true };
    contextMenuOpen.current = true;
    setContextMenuPath(path);
    try {
      // Let the row paint before AppKit enters its menu tracking loop.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return await showContextMenu(options);
    } finally {
      contextMenuOpen.current = false;
      setContextMenuPath(null);
    }
  }

  const openFolderMenu = folderMenu && (async (path: string, position: { x: number; y: number }) => {
    const selection = await presentContextMenu(path, { items: folders.includes(path) ? rootFolderMenuItems : folderMenuItems, position, windowId: folderMenu.windowId });
    if (selection.canceled) return;
    switch (selection.itemId) {
      case "newFile": {
        const file = await createWorkspaceFile(path, folderMenu.newFileName).catch(folderMenu.onNewFileError ?? onError);
        if (!file) return;
        expand(path);
        onOpenFile(file);
        return;
      }
      case "newFolder":
        await createWorkspaceFolder(path);
        expand(path);
        return;
      case "reveal":
        await revealInFileManager(path);
        return;
      case "remove":
        folderMenu.onRemoveFolder(path);
    }
  });
  const openable = (row: WorkspaceTreeRow) => row.isDirectory || !isDocumentPath || isDocumentPath(row.path);
  // The native list selects only file rows it can open; the open document is selected when it is in the tree.
  const selectedId = rows.some(row => row.path === activePath && !row.isDirectory && openable(row)) ? activePath : null;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { height: titleBarHeight }]}>
        {onToggleSidebar ? <SidebarToggle colors={colors} label="Hide Sidebar" onPress={onToggleSidebar} /> : null}
      </View>
      {onAddFolder && !folders.length && !files.length ? (
        <View style={styles.empty}>
          <Button onPress={onAddFolder}>Add Folder…</Button>
        </View>
      ) : null}
      <Sidebar
        contextHighlightEnabled={!outlineContextMenuTarget}
        defaultRowHeight={rowHeight}
        listStyle={listStyle}
        onSelectionChange={({ id }) => { if (id && id !== activePath) (onPreviewFile ?? onOpenFile)(id); }}
        onFileDrop={onDropFiles && (({ id, paths, duplicate }) => {
          const row = rows.find(row => row.path === id);
          if (!row) return;
          const directory = row.isDirectory ? id : row.parent ?? (id.slice(0, id.lastIndexOf("/")) || "/");
          onDropFiles(paths, directory, duplicate).catch(fileMenu?.onError ?? onError);
        })}
        onDoubleClick={onPreviewFile && (({ id }) => {
          if (rows.some(row => row.path === id && !row.isDirectory && openable(row))) onOpenFile(id);
        })}
        selectedId={selectedId}
        style={styles.list}
      >
        {rows.map((row, index) => {
          if (!row.isDirectory && isDocumentPath && !isDocumentPath(row.path)) return null;
          const header = row.depth === 0 && row.isDirectory && folders.includes(row.path);
          const firstInsetSection = index === 0 && listStyle === "inset";
          const onMenu = openFolderMenu && row.isDirectory ? (position: { x: number; y: number }) => {
            openFolderMenu(row.path, position).catch(onError);
          } : undefined;
          return (
            <SidebarItem
              id={row.path}
              key={row.path}
              onContextMenu={onMenu ? event => onMenu(event.windowPosition)
                : !row.isDirectory && fileMenu && (fileMenu.isFilePath?.(row.path) ?? true)
                  ? event => { showFileActionMenu(fileMenu, row.path, event.windowPosition, options => presentContextMenu(row.path, options)).catch(fileMenu.onError); }
                  : undefined}
              rowHeight={header ? (firstInsetSection ? firstSectionHeight : sectionHeight) : rowHeight}
              selectable={!row.isDirectory && openable(row)}
            >
              {header
                ? <SectionHeader colors={colors} compact={firstInsetSection} inset={listStyle === "inset"} onMenu={onMenu} row={row} onPress={() => toggle(row.path)} />
                : <TreeRow colors={colors} inset={listStyle === "inset"} openable={openable(row)} row={row} onToggle={() => toggle(row.path)} />}
              {contextMenuPath === row.path ? <View pointerEvents="none" style={styles.contextMenuOutline} /> : null}
            </SidebarItem>
          );
        })}
      </Sidebar>
    </View>
  );
}

/** A root folder, as a sidebar section whose chevron and menu button show on hover; the chevron also shows while collapsed. */
function SectionHeader({ colors, compact, inset, onMenu, onPress, row }: {
  colors: WorkspaceColors;
  compact: boolean;
  inset: boolean;
  onMenu?: (position: { x: number; y: number }) => void;
  onPress: () => void;
  row: WorkspaceTreeRow;
}) {
  const [hovered, setHovered] = useState(false);
  const menuButton = useRef<View>(null);
  return (
    <Pressable
      accessibilityLabel={row.name}
      accessibilityRole="button"
      accessibilityState={{ expanded: row.expanded }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      style={[styles.section, inset && styles.insetSection, compact && styles.firstSection]}
    >
      <Text numberOfLines={1} style={[styles.sectionTitle, { color: colors.muted }]}>{row.name}</Text>
      <View style={styles.sectionAccessories}>
        {hovered && onMenu
          ? (
            <Pressable
              accessibilityLabel={`${row.name} Actions`}
              accessibilityRole="button"
              hitSlop={4}
              // The menu drops below the button, whether a click or the keyboard pressed it.
              onPress={() => menuButton.current?.measureInWindow((x, y, _width, height) => onMenu({ x, y: y + height }))}
              ref={menuButton}
              tooltip="Folder Actions"
              style={({ pressed }) => [styles.sectionButton, pressed && { backgroundColor: withAlpha(colors.foreground, 0.1) }]}
            >
              <SFSymbol color={colors.muted} name="ellipsis" size={11} />
            </Pressable>
          )
          : null}
        {hovered || !row.expanded ? <SFSymbol color={colors.muted} name={row.expanded ? "chevron.down" : "chevron.right"} size={10} /> : null}
      </View>
    </Pressable>
  );
}

function TreeRow({ colors, inset, onToggle, openable, row }: { colors: WorkspaceColors; inset: boolean; onToggle: () => void; openable: boolean; row: WorkspaceTreeRow }) {
  const content = (
    <>
      <View style={[styles.disclosure, inset && styles.insetDisclosure]}>
        {row.isDirectory ? <SFSymbol color={colors.muted} name={row.expanded ? "chevron.down" : "chevron.right"} size={10} /> : null}
      </View>
      <View style={styles.icon}>
        <SFSymbol
          color={row.isDirectory ? colors.primary ?? colors.muted : withAlpha(colors.muted, openable ? 1 : 0.6)}
          name={row.isDirectory ? "folder" : openable ? "doc.text" : "doc"}
          size={14}
        />
      </View>
      <Text numberOfLines={1} style={[styles.name, { color: openable ? colors.foreground : colors.muted }]}>{row.name}</Text>
    </>
  );
  // Roots of a folder section sit at depth 1; loose files sit at depth 0 beside them.
  const style = [styles.row, inset && styles.insetRow, { paddingLeft: Math.max(0, row.depth - 1) * indentation }];
  return row.isDirectory
    ? (
      <View style={style}>
        {content}
        <Button
          accessibilityLabel={`${row.expanded ? "Collapse" : "Expand"} ${row.name}`}
          onPress={onToggle}
          size="small"
          style={styles.folderButton}
          variant="borderless"
        >
          {" "}
        </Button>
      </View>
    )
    : <View accessibilityLabel={row.name} accessibilityState={{ disabled: !openable }} accessible style={style}>{content}</View>;
}

const styles = StyleSheet.create({
  contextMenuOutline: {
    position: "absolute",
    top: 1,
    right: 2,
    bottom: 1,
    left: 2,
    borderColor: PlatformColor("controlAccentColor"),
    borderRadius: 6,
    borderWidth: 2,
  },
  disclosure: {
    alignItems: "center",
    height: rowHeight,
    justifyContent: "center",
    width: 14,
  },
  folderButton: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  firstSection: {
    height: firstSectionHeight,
    paddingTop: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: trafficLightsWidth,
  },
  icon: {
    alignItems: "center",
    height: rowHeight,
    justifyContent: "center",
    marginRight: 5,
    width: 16,
  },
  insetDisclosure: {
    width: 16,
  },
  insetRow: {
    marginLeft: -6,
  },
  insetSection: {
    marginLeft: -9,
    paddingLeft: 0,
  },
  empty: {
    padding: 12,
  },
  list: {
    flex: 1,
  },
  name: {
    flexShrink: 1,
    fontSize: 13,
  },
  root: {
    flex: 1,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    height: rowHeight,
    paddingRight: 8,
  },
  section: {
    alignItems: "center",
    flexDirection: "row",
    height: sectionHeight,
    justifyContent: "space-between",
    paddingLeft: 6,
    paddingRight: 8,
    paddingTop: 4,
  },
  sectionAccessories: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  sectionButton: {
    alignItems: "center",
    borderRadius: 4,
    height: 18,
    justifyContent: "center",
    width: 20,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "600",
  },
});

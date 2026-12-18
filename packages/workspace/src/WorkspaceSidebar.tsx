import { showContextMenu, type MenuItem } from "@legendapp/spark/context-menu";
import { revealInFileManager, watch } from "@legendapp/spark/files";
import { Button } from "@legendapp/spark/ui";
import { Sidebar, SidebarItem, type SidebarItemData, type SidebarListStyle } from "@legendapp/spark/ui/sidebar";
import { SFSymbol } from "@legendapp/spark/ui/symbol";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
  /** Start directory reads immediately, but hold their rows while the window restores. */
  deferListingsUntil?: Promise<void>;
  fileMenu?: FileActionMenu;
  files: readonly string[];
  folders: readonly string[];
  /** Enables folder menus (right-click, and the section header's hover button). New File creates `newFileName`. */
  folderMenu?: { newFileName: string; onNewFileError?: (error: unknown) => void; onRemoveFolder: (path: string) => void; windowId: string };
  /** Only files matching this predicate are shown. */
  isDocumentPath?: (path: string) => boolean;
  listStyle?: SidebarListStyle;
  onError: (error: unknown) => void;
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
// Rows start their chevron this far before the cell: inset cells leave a gap, and source-list rows keep the chevron
// where a 14 pt disclosure column put it.
const insetRowOffset = -6;
const sourceListRowOffset = -1;
// Lets a save's burst of file events, and its temporary file, settle before reading.
const refreshDelay = 100;

const folderMenuItems: MenuItem[] = [
  { type: "action", id: "newFile", label: "New File" },
  { type: "action", id: "newFolder", label: "New Folder" },
  { type: "separator" },
  { type: "action", id: "reveal", label: "Reveal in Finder" },
];
const rootFolderMenuItems: MenuItem[] = [...folderMenuItems, { type: "separator" }, { type: "action", id: "remove", label: "Remove Folder from Sidebar" }];

export function WorkspaceSidebar({ activePath, colors, deferListingsUntil, fileMenu, files, folderMenu, folders, isDocumentPath, listStyle, onAddFolder, onDropFiles, onError, onOpenFile, onPreviewFile, onToggleSidebar, outlineContextMenuTarget, ref, showHiddenFiles, titleBarHeight }: WorkspaceSidebarProps) {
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

  useEffect(() => {
    for (const row of rows) {
      if (!row.expanded || listings.has(row.path) || loading.current.has(row.path)) continue;
      loading.current.add(row.path);
      listWorkspaceDirectory(row.path, row.parent ? listings.get(row.parent)?.scopes : [])
        .catch((error: unknown) => { onError(error); return { entries: [], scopes: [] }; })
        .then(async listing => {
          if (deferListingsUntil) await deferListingsUntil.catch(onError);
          setListings(current => new Map(current).set(row.path, listing));
        })
        // The directory or its parents' ignore rules may have changed while it loaded.
        .finally(() => { loading.current.delete(row.path); refreshRef.current(); });
    }
  }, [deferListingsUntil, listings, onError, rows]);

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
  // Only folders and files the window can open are listed.
  const shownRows = useMemo(() => rows.filter(row => row.isDirectory || !isDocumentPath || isDocumentPath(row.path)), [isDocumentPath, rows]);
  const rowsById = useMemo(() => new Map(shownRows.map(row => [row.path, row])), [shownRows]);
  const inset = listStyle === "inset";
  // The native list draws the file and folder rows and recycles their cells, so a large folder costs no React rows.
  // Only the root folders' section headers, with their hover controls, are React rows.
  const headers = useMemo(() => shownRows.filter(isSectionHeader), [shownRows]);
  const items = useMemo<SidebarItemData[]>(() => {
    const color = hexColor(colors.foreground);
    const muted = hexColor(colors.muted);
    const folderColor = hexColor(colors.primary ?? colors.muted);
    return shownRows.map(row => {
      const label = row.name || row.path;
      if (isSectionHeader(row)) return { id: row.path, label, selectable: false };
      return {
        id: row.path,
        label,
        selectable: !row.isDirectory,
        color,
        disclosure: row.isDirectory ? row.expanded ? "expanded" : "collapsed" : "none",
        disclosureColor: muted,
        // Roots of a folder section sit at depth 1; loose files sit at depth 0 beside them.
        indent: Math.max(0, row.depth - 1) * indentation + (inset ? insetRowOffset : sourceListRowOffset),
        symbol: row.isDirectory ? "folder" : "doc.text",
        symbolColor: row.isDirectory ? folderColor : muted,
      };
    });
  }, [colors.foreground, colors.muted, colors.primary, inset, shownRows]);
  const contextMenu = (row: WorkspaceTreeRow) => {
    if (openFolderMenu && row.isDirectory) return (position: { x: number; y: number }) => { openFolderMenu(row.path, position).catch(onError); };
    if (!row.isDirectory && fileMenu && (fileMenu.isFilePath?.(row.path) ?? true)) {
      return (position: { x: number; y: number }) => {
        showFileActionMenu(fileMenu, row.path, position, options => presentContextMenu(row.path, options)).catch(fileMenu.onError);
      };
    }
  };
  // The native list selects only file rows it can open; the open document is selected when it is in the tree.
  const activeRow = activePath === null ? undefined : rowsById.get(activePath);
  const selectedId = activeRow && !activeRow.isDirectory ? activePath : null;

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
        contextMenuTargetId={contextMenuPath}
        defaultRowHeight={rowHeight}
        items={items}
        listStyle={listStyle}
        onContextMenu={({ id, windowPosition }) => {
          const row = rowsById.get(id);
          if (row) contextMenu(row)?.(windowPosition);
        }}
        onExpandedChange={({ id }) => { if (rowsById.get(id)?.isDirectory) toggle(id); }}
        onSelectionChange={({ id }) => { if (id && id !== activePath) (onPreviewFile ?? onOpenFile)(id); }}
        onFileDrop={onDropFiles && (({ id, paths, duplicate }) => {
          const row = rowsById.get(id);
          if (!row) return;
          const directory = row.isDirectory ? id : row.parent ?? (id.slice(0, id.lastIndexOf("/")) || "/");
          onDropFiles(paths, directory, duplicate).catch(fileMenu?.onError ?? onError);
        })}
        onDoubleClick={onPreviewFile && (({ id }) => {
          const row = rowsById.get(id);
          if (row && !row.isDirectory) onOpenFile(id);
        })}
        selectedId={selectedId}
        style={styles.list}
      >
        {headers.map((row, index) => {
          const compact = index === 0 && inset;
          const onMenu = contextMenu(row);
          return (
            <SidebarItem
              id={row.path}
              key={row.path}
              onContextMenu={onMenu && (event => onMenu(event.windowPosition))}
              rowHeight={compact ? firstSectionHeight : sectionHeight}
              selectable={false}
            >
              <SectionHeader colors={colors} compact={compact} inset={inset} onMenu={onMenu} row={row} onPress={() => toggle(row.path)} />
            </SidebarItem>
          );
        })}
      </Sidebar>
    </View>
  );
}

/** A workspace folder's root row heads its section. */
function isSectionHeader(row: WorkspaceTreeRow) {
  return row.depth === 0 && row.isDirectory;
}

/** Native rows take #RRGGBB or #RRGGBBAA colors; others fall back to the system's. */
function hexColor(color: string) {
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color)?.[1];
  if (!hex) return undefined;
  return `#${hex.length <= 4 ? [...hex].map(digit => digit + digit).join("") : hex}`;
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

const styles = StyleSheet.create({
  firstSection: {
    height: firstSectionHeight,
    paddingTop: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: trafficLightsWidth,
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
  root: {
    flex: 1,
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

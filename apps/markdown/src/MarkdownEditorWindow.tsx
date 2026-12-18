import { showMessage } from "@legendapp/spark/dialogs";
import { watch } from "@legendapp/spark/files";
import { ownRegistration } from "@legend-apps/runtime-utils";
import { SidebarSplitView } from "@legendapp/spark/ui/split-view";
import {
  MarkdownDocument,
  nativeMarkdownDocumentAdapter,
  type MarkdownDocumentCommands,
  type MarkdownDocumentProps,
  type MarkdownSelectionAnchor,
  type MarkdownSavedPassage,
} from "@legend-apps/markdown-document";
import { getLegendDisplayTheme, getLegendDisplayThemeAppearance, getMarkdownLayoutTheme } from "@legend-apps/theme";
import {
  canSplitPane,
  chooseFolders,
  closeOtherPanes,
  closePane,
  closePaneTab,
  createPaneLayout,
  createWorkspaceFile,
  DocumentTabBar,
  findWorkspaceRoot,
  focusAdjacentPane,
  focusPane,
  getPaneHeir,
  getPaneIds,
  getPaneMinimumWidth,
  layoutPanes,
  movePaneTab,
  openPaneTab,
  paneGap,
  renamePaneTab,
  setSplitFraction,
  splitPane,
  splitPaneWithTab,
  trackDocumentWindow,
  useWorkspaceWindow,
  WorkspaceSidebar,
  type DocumentTabBarProps,
  type DocumentTabs,
  type FileActionMenu,
  type PaneAxis,
  type PaneFrame,
  type PaneLayout,
  type WorkspaceSidebarRef,
} from "@legend-apps/workspace";
import { closeWindow } from "@legendapp/spark/windows";
import { getPaneCardColor, MarkdownPaneArea, MarkdownPaneChrome, PaneTabDropTarget, useAssistantDock, type TabDropZone } from "./MarkdownPaneArea";
import type { Observable } from "@legendapp/state";
import { useResolvedMarkdownDisplayTheme } from "./markdownDisplayTheme";
import { useObservable, useObserveEffect, useValue } from "@legendapp/state/react";
import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { MarkdownE2EEditorSmokeVariant } from "./MarkdownE2EEditorSmoke";
import {
  getMarkdownE2ERunFromLaunchArguments,
  isMarkdownDocumentE2EScenario,
  type MarkdownE2ELaunchScenario,
  MarkdownE2ERunner,
} from "./MarkdownE2ERunner";
import { BacklinksPanel } from "./BacklinksPanel";
import { MarkdownNoteNavigation, useMarkdownBacklinks } from "./useMarkdownBacklinks";
import { MarkdownFloatingSurface } from "./MarkdownFloatingSurface";
import { MarkdownFormattingToolbar } from "./MarkdownFormattingToolbar";
import { createMarkdownPluginReview, useMarkdownCommentsEnabled, useMarkdownDocumentChatEnabled, useMarkdownEditorialReviewEnabled, useMarkdownSuggestedEditsEnabled, type MarkdownPluginReview } from "./markdownPluginHost";
import { MarkdownCommentsControls, MarkdownCommentsPanel } from "./MarkdownCommentsPanel";
import { createMarkdownDocumentChat, type MarkdownDocumentChat } from "./markdownDocumentChat";
import { MarkdownDocumentChatPanel } from "./MarkdownDocumentChatPanel";
import { createMarkdownEditProposals, type MarkdownEditProposals } from "./markdownEditProposals";
import { MarkdownEditProposalsPanel } from "./MarkdownEditProposalsPanel";
import { MarkdownDockButton } from "./MarkdownDocumentDock";
import { MarkdownEditorialReviewPanel } from "./MarkdownEditorialReviewPanel";
import { MarkdownPluginReviewBar } from "./MarkdownPluginReviewBar";
import { useMarkdownPersonalPluginPanel } from "./MarkdownPersonalPluginPanel";
import { isPersonalPluginId } from "./markdownPersonalPlugins";
import {
  registerMarkdownWindowQuitGuard,
  useMarkdownWindowCloseRequest,
  useRecentMarkdownDocumentOpener,
} from "./useMarkdownDocumentEvents";
import { useMarkdownDocumentSession, type MarkdownCloseGroup } from "./useMarkdownDocumentSession";
import { useMarkdownKeyboardShortcuts } from "./useMarkdownKeyboardShortcuts";
import { useMarkdownMenus } from "./useMarkdownMenus";
import {
  useMarkdownEditorWindowOptions,
  useMarkdownSettingsWindow,
} from "./useMarkdownWindows";
import { editorWindowIdentifier } from "./appConstants";
import { getDirectory, getFilename, getLaunchMarkdownFile, isMarkdownPath, shouldLaunchNewMarkdownDocument } from "./markdownFiles";
import { captureMarkdownWindow, pendingSidebarRestoration, restoreMarkdownPanes } from "./markdownWindowSession";
import { markdownContentMinWidth, markdownSidebarWidth, openMarkdownFolder, registerMarkdownFolderWindow, type MarkdownEditorWindowProps } from "./markdownWindows";
import {
  applyMarkdownThemeSetting,
  getMarkdownSidebarOpenSetting,
  setMarkdownSidebarOpenSetting,
  useMarkdownAppearanceSettings,
  useMarkdownAutosaveSetting,
  useMarkdownChromeTheme,
  useMarkdownDisplayThemeSetting,
  useMarkdownFormattingToolbarModeSetting,
  useMarkdownLayoutThemeSetting,
  useMarkdownShowHiddenFilesSetting,
} from "./markdownSettings";
import {
  getMarkdownLayoutForAppearance,
  getMarkdownStyleForAppearance,
} from "./markdownAppearance";
import { getMarkdownMeasurementSignature } from "./markdownMeasurementSignature";
import { MarkdownLinkPopover } from "./MarkdownLinkPopover";
import { MarkdownDocumentTitle } from "./MarkdownDocumentTitle";
import { loadMarkdownUserThemesSync } from "./userThemes";
import { createMarkdownDraft, getMarkdownDraftRelativePath, isMarkdownDraft, removeMarkdownDraft } from "./markdownDrafts";
import { createEmptyTab, getMarkdownTabTitle, isEmptyTab, MarkdownEmptyState } from "./MarkdownEmptyTab";
import { MarkdownSearchAllFiles, MarkdownSearchProvider, MarkdownSearchSidebar } from "./MarkdownSearchAllFiles";
import { MarkdownOpenFilePanel, openFilePanelMinHeight } from "./MarkdownOpenFilePanel";
import { refreshMarkdownEditorMenuState, registerMarkdownFileRenameHandler } from "./markdownEditorActions";
import {
  dropMarkdownFiles,
  registerMarkdownFileActionWindow,
  resolveMarkdownFileActionPath,
  prepareMarkdownFileAction,
  type PrepareMarkdownTabForClose as PrepareTabForClose,
} from "./markdownFileActions";
import { createMarkdownAssistant } from "./markdownAssistant";
import { MarkdownWindowTheme, useMarkdownWindowTheme } from "./markdownWindowTheme";

const minAssistantWidth = 160;
const assistantWidth = 320;

const newMarkdownFileName = "Untitled.md";

/** Loads the Assistant panel when a window first opens it. */
function AssistantPanel(props: ComponentProps<typeof import("./MarkdownAssistantPanel").MarkdownAssistantPanel>) {
  const { MarkdownAssistantPanel } = require("./MarkdownAssistantPanel") as typeof import("./MarkdownAssistantPanel");
  return <MarkdownAssistantPanel {...props} />;
}

/** A dragged tab carries its path under this type. */
const tabDragType = "application/x-legend-markdown-tab";

type MarkdownDocumentSession = ReturnType<typeof useMarkdownDocumentSession>;
type MarkdownFormattingToolbarMode = ReturnType<typeof useMarkdownFormattingToolbarModeSetting>;

function editorSmokeVariantForScenario(scenario: MarkdownE2ELaunchScenario): MarkdownE2EEditorSmokeVariant | null {
  if (scenario === "editor-large-document") return "largeDocument";
  if (scenario === "editor-selection-smoke") {
    return "selection";
  }
  if (scenario === "editor-soft-wrap-selection") {
    return "softWrap";
  }
  if (scenario === "editor-code-block-smoke") {
    return "codeBlock";
  }
  if (scenario === "editor-edit-navigation-smoke") {
    return "editNavigation";
  }
  if (scenario === "editor-navigation-smoke") {
    return "navigation";
  }
  if (scenario === "editor-theme-reflow-smoke") {
    return "themeReflow";
  }
  if (scenario === "editor-ui-smoke") {
    return "ui";
  }
  if (scenario === "editor-blank-line-smoke") {
    return "blankLine";
  }
  return null;
}

type PaneCommands = Omit<Parameters<typeof useMarkdownMenus>[0]["paneCommands"], "closeTab">;
type PaneCommandState = Parameters<typeof useMarkdownMenus>[0]["paneCommandState"];

type CloseReason = "close" | "quit";

type TabPreviews = Record<string, { path: string; key: number } | undefined>;

type PaneActions = {
  previews$: Observable<TabPreviews>;
  /** Whether the tab being dragged in this window can drop on that part of the pane. */
  canDropTab: (paneId: string, zone: TabDropZone) => boolean;
  closeTab: (paneId: string, path: string, editorKey: number | undefined) => void;
  dragTab: (paneId: string, path: string) => void;
  /** Drops the dragged tab at a slot in the pane's bar, into the pane, or on an edge to split it. */
  dropTab: (paneId: string, drop: number | TabDropZone) => void;
  focus: (paneId: string) => void;
  pinTab: (paneId: string, path: string) => void;
  openTab: (paneId: string, path: string) => void;
  /** Opens a file from the tab `from` (null in an idle pane) unless that tab has since closed, moved or been replaced. */
  openFrom: (paneId: string, from: string | null, editorKey: number | undefined, file: string) => boolean;
  register: (paneId: string, tabsForClose: (path?: string) => PrepareTabForClose[]) => () => void;
  renameTab: (paneId: string, from: string, to: string) => void;
  reportNewFileError: (error: unknown) => void;
};

type TabRename = { paneId?: string; from: string; to: string };

type LayoutState = {
  animate: boolean;
  layout: PaneLayout;
  editorKeys: Record<string, ReadonlyMap<string, number>>;
  nextEditorKey: number;
};

function updateLayoutState(layout: PaneLayout, animate: boolean, previous?: LayoutState, rename?: TabRename): LayoutState {
  if (previous?.layout.panes === layout.panes) return { ...previous, animate, layout };
  let nextEditorKey = previous?.nextEditorKey ?? 0;
  const editorKeys = Object.fromEntries(Object.entries(layout.panes).map(([paneId, tabs]) => {
    const previousKeys = previous?.editorKeys[paneId];
    const previousTabs = previous?.layout.panes[paneId];
    if (previousKeys && tabs === previousTabs) return [paneId, previousKeys];

    const keys = new Map<string, number>();
    for (const path of tabs.paths) {
      let key = previousKeys?.get(path);
      if (key === undefined && rename?.to === path && (rename.paneId === undefined || rename.paneId === paneId) && !previousTabs?.paths.includes(path)) {
        key = previousKeys?.get(rename.from);
      }
      if (key !== undefined || path === tabs.active) keys.set(path, key ?? nextEditorKey++);
    }
    return [paneId, keys];
  }));
  return { animate, layout, editorKeys, nextEditorKey };
}

/** Reports that a document a pane shows at startup has loaded or failed to. */
const SettleStartupDocument = createContext<(path: string) => void>(() => {});

/** Drafts and empty tabs are not files the workspace or the restored panes keep. */
function isFileTab(path: string) {
  return !isMarkdownDraft(path) && !isEmptyTab(path);
}

function newMarkdownFileRoot(folders: readonly string[], activePath: string | null) {
  if (folders.length === 1) return folders[0];
  if (activePath && isFileTab(activePath)) return findWorkspaceRoot(folders, activePath);
}

function splitMarkdownPane(layout: PaneLayout, axis: PaneAxis) {
  const next = splitPane(layout, axis);
  const path = next.panes[next.focused]?.active;
  if (next !== layout && path && !isFileTab(path)) {
    next.panes[next.focused] = { active: null, paths: [] };
  }
  return next;
}

export function MarkdownEditorWindow({ files, folders, launchArguments, session, sidebarOpen: initialSidebarOpen, windowId = editorWindowIdentifier, workspacePath, sparkInitialContentSize }: MarkdownEditorWindowProps) {
  loadMarkdownUserThemesSync();
  const launchFile = getLaunchMarkdownFile(launchArguments);
  const launchFiles = files ?? (launchFile ? [launchFile] : []);
  const workspace = useWorkspaceWindow({
    files: session?.files ?? launchFiles,
    folders: session?.folders ?? folders,
    sidebarOpen: session?.sidebarOpen ?? initialSidebarOpen ?? (launchFiles.length ? undefined : getMarkdownSidebarOpenSetting()),
    workspacePath: session?.workspacePath ?? workspacePath,
  }, {
    onSidebarOpenChange: setMarkdownSidebarOpenSetting,
    sidebarOpenSetting: getMarkdownSidebarOpenSetting(),
  });
  const {
    addFolders,
    getState: getWorkspaceState,
    openTab: openWorkspaceTab,
    removeFile: removeWorkspaceFile,
    renameFile: renameWorkspaceFile,
    renameTab: renameWorkspaceTab,
  } = workspace;
  const workspaceFolders = workspace.state.folders;
  const showHiddenFiles = useMarkdownShowHiddenFilesSetting();
  const reportError = useCallback((error: unknown) => console.error(error), []);
  const reportNewFileError = useCallback((error: unknown) => {
    void showMessage({ windowId, kind: "error", title: "Could Not Create File", message: error instanceof Error ? error.message : String(error) }).catch(reportError);
  }, [reportError, windowId]);

  const [initialPanes] = useState(() =>
    session ? restoreMarkdownPanes(session) : createPaneLayout(workspace.state.tabs));
  useEffect(() => {
    const path = initialPanes.panes[initialPanes.focused].active;
    if (path && isFileTab(path)) openWorkspaceTab(path);
  }, [initialPanes, openWorkspaceTab]);
  // The startup shell covers the window until each pane's first document has loaded or failed. Sidebar folders
  // list in the background and fill in afterwards.
  const [startupWaits] = useState(() => new Set(
    Object.values(initialPanes.panes).flatMap(({ active }) => active && isFileTab(active) ? [active] : [])));
  const [sidebarReady] = useState(() => session && startupWaits.size ? pendingSidebarRestoration(session.id) : undefined);
  const [startupPending, setStartupPending] = useState(() => startupWaits.size > 0);
  const settleStartup = useCallback((path: string) => {
    if (startupWaits.delete(path) && startupWaits.size === 0) setStartupPending(false);
  }, [startupWaits]);
  const [layoutState, setLayoutState] = useState(() => updateLayoutState(initialPanes, false));
  const { animate, layout, editorKeys } = layoutState;
  // Actions read the ref so consecutive calls see each other's changes before rendering.
  const layoutStateRef = useRef(layoutState);
  const setLayout = useCallback((
    change: (layout: PaneLayout) => PaneLayout,
    animated = true,
    rename?: TabRename,
  ) => {
    const previous = layoutStateRef.current;
    const next = change(previous.layout);
    if (next === previous.layout) return;
    const state = updateLayoutState(next, animated, previous, rename);
    layoutStateRef.current = state;
    setLayoutState(state);
  }, []);
  const [assistant] = useState(createMarkdownAssistant);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const assistantOpenRef = useRef(false);
  const focusedDocument = useRef<RefObject<MarkdownDocumentCommands | null> | null>(null);
  useEffect(() => () => assistant.close(), [assistant]);

  const [search, setSearch] = useState<"popup" | { focus: number; selection?: string } | null>(null);
  const pinned = search && search !== "popup" ? search : null;
  const searchAllFiles = useCallback(() => {
    if (pinned) {
      workspace.setSidebarOpen(true);
      setSearch({ ...pinned, focus: pinned.focus + 1 });
    } else setSearch("popup");
  }, [pinned, workspace.setSidebarOpen]);
  const sidebarOpen = workspace.state.sidebarOpen;
  const [initialPaneMetrics] = useState(() => {
    if (!sparkInitialContentSize) return;
    const { width, height } = sparkInitialContentSize;
    const sidebarWidth = sidebarOpen ? Math.max(0, Math.min(markdownSidebarWidth, width - markdownContentMinWidth - 1)) : 0;
    return {
      sidebarWidth,
      sidebarHeight: height,
      contentWidth: width - sidebarWidth - (sidebarWidth > 0 ? 1 : 0),
      contentHeight: height,
    };
  });
  const [areaSize, setAreaSize] = useState(() => ({
    height: initialPaneMetrics?.contentHeight ?? 0,
    width: initialPaneMetrics?.contentWidth ?? 0,
  }));
  function updateAreaSize({ height, width }: { height: number; width: number }) {
    setAreaSize(current => current.height === height && current.width === width ? current : { height, width });
  }
  const { titleBarHeight } = useMarkdownChromeTheme();
  const paneMinHeight = titleBarHeight + openFilePanelMinHeight;
  const dockWidth = Math.min(assistantWidth, areaSize.width / 2, areaSize.width - 2 * paneGap - getPaneMinimumWidth(layout.root));
  const assistantFits = dockWidth >= minAssistantWidth;
  const assistantVisible = assistantOpen && assistantFits;
  const toggleAssistant = useCallback(() => {
    if (assistantOpenRef.current) {
      assistantOpenRef.current = false;
      assistant.close();
      focusedDocument.current?.current?.focus();
      setAssistantOpen(false);
    } else if (assistantFits) {
      assistantOpenRef.current = true;
      setAssistantOpen(true);
    }
  }, [assistant, assistantFits]);
  const allocatedDockWidth = assistantVisible ? dockWidth : 0;
  const dock = useAssistantDock(assistantVisible, allocatedDockWidth, layout.root, animate);
  const paneAreaWidth = areaSize.width - allocatedDockWidth;
  const { panes: frames, splits } = useMemo(() => layoutPanes(layout.root, {
    height: Math.max(0, areaSize.height - paneGap),
    width: Math.max(0, paneAreaWidth - 2 * paneGap),
    x: paneGap,
    y: 0,
  }, paneMinHeight), [areaSize.height, layout.root, paneAreaWidth, paneMinHeight]);
  const framesRef = useRef(frames);
  framesRef.current = frames;
  const focusedFrame = frames.find(frame => frame.id === layout.focused);
  const canSplitRight = canSplitPane(focusedFrame, "horizontal", paneMinHeight);
  const canSplitDown = canSplitPane(focusedFrame, "vertical", paneMinHeight);
  const hasOtherPanes = layout.root.kind === "split";

  const paneClosers = useRef(new Map<string, (path?: string) => PrepareTabForClose[]>());
  const preparePanes = useCallback(async (ids: string[], reason: CloseReason = "close", path?: string,
    approvedDocuments = new Map<object, () => boolean>()) => {
    const closers = ids.flatMap(id => paneClosers.current.get(id)?.(path) ?? []);
    const views = new Set<object>();
    for (const closer of closers) {
      const view = closer.commands()?.getCloseState?.()?.view;
      if (view) views.add(view);
    }
    for (const closer of closers) {
      if (!await closer.prepare(reason, { views, approvedDocuments })) return false;
    }
    return true;
  }, []);
  const discardWindowDrafts = useCallback(() => {
    const paths = new Set(Object.values(layoutStateRef.current.layout.panes).flatMap(tabs => tabs.paths));
    for (const path of paths) removeMarkdownDraft(path);
  }, []);
  const tabDrag = useRef<{ paneId: string; path: string } | null>(null);
  const previews$ = useObservable<TabPreviews>({});
  const paneActions = useMemo<PaneActions>(() => {
    const pinTab = (paneId: string, path: string) => {
      if (previews$[paneId].peek()?.path === path) previews$[paneId].delete();
    };
    const openTab = (paneId: string, path: string) => {
      if (!layoutStateRef.current.layout.panes[paneId]) return;
      pinTab(paneId, path);
      if (isFileTab(path)) openWorkspaceTab(path);
      setLayout(current => openPaneTab(current, paneId, path), false);
    };
    const renameTab = (paneId: string, from: string, to: string) => {
      if (isFileTab(from)) renameWorkspaceTab(from, to);
      else if (isFileTab(to)) openWorkspaceTab(to);
      setLayout(current => {
        const tabs = current.panes[paneId];
        return from !== to && tabs?.paths.includes(from) ? renamePaneTab(current, paneId, from, to) : current;
      }, false, { paneId, from, to });
    };
    const openFrom = (paneId: string, from: string | null, editorKey: number | undefined, file: string) => {
      const { editorKeys, layout } = layoutStateRef.current;
      const tabs = layout.panes[paneId];
      if (!tabs || (from === null ? tabs.active !== null : editorKeys[paneId].get(from) !== editorKey)) return false;
      if (from === file) return true;
      const existingPane = tabs.paths.includes(file) ? paneId : getPaneIds(layout.root)
        .find(id => layout.panes[id].paths.includes(file));
      if (existingPane) {
        setLayout(current => {
          const opened = openPaneTab(current, existingPane, file);
          const next = from !== null && isEmptyTab(from) ? closePaneTab(opened, paneId, from) : opened;
          return focusPane(next, existingPane);
        }, false);
      } else if (from !== null && isEmptyTab(from)) renameTab(paneId, from, file);
      else openTab(paneId, file);
      return true;
    };
    return {
      canDropTab: (paneId, zone) => {
        const drag = tabDrag.current;
        if (!drag) return false;
        if (zone === "center") return drag.paneId !== paneId;
        const ownOnlyTab = drag.paneId === paneId && layoutStateRef.current.layout.panes[paneId]?.paths.length === 1;
        return !ownOnlyTab && canSplitPane(framesRef.current.find(frame => frame.id === paneId), zone === "left" || zone === "right" ? "horizontal" : "vertical", paneMinHeight);
      },
      closeTab: (paneId, path, editorKey) => {
        const current = layoutStateRef.current;
        if (!current.layout.panes[paneId]?.paths.includes(path) || current.editorKeys[paneId].get(path) !== editorKey) return;
        removeMarkdownDraft(path);
        setLayout(layout => closePaneTab(layout, paneId, path));
      },
      dragTab: (paneId, path) => { tabDrag.current = { paneId, path }; },
      dropTab: (paneId, drop) => {
        const drag = tabDrag.current;
        tabDrag.current = null;
        if (!drag) return;
        const { paneId: from, path } = drag;
        void (async () => {
          // The shown document leaves its pane, so save it first and the destination opens what the user sees.
          const leaves = !(from === paneId && typeof drop === "number");
          if (leaves && !await preparePanes([from], "close", path)) return;
          setLayout(current => typeof drop === "number" ? movePaneTab(current, from, path, paneId, drop)
            : drop === "center" ? movePaneTab(current, from, path, paneId, current.panes[paneId]?.paths.length ?? 0)
            : splitPaneWithTab(current, from, path, paneId, drop));
        })().catch(reportError);
      },
      focus: paneId => setLayout(current => focusPane(current, paneId), false),
      openTab,
      pinTab,
      previews$,
      openFrom,
      register: (paneId, prepareForClose) => {
        paneClosers.current.set(paneId, prepareForClose);
        return () => { if (paneClosers.current.get(paneId) === prepareForClose) paneClosers.current.delete(paneId); };
      },
      renameTab,
      reportNewFileError,
    };
  }, [openWorkspaceTab, paneMinHeight, preparePanes, previews$, renameWorkspaceTab, reportError, reportNewFileError, setLayout]);
  const sidebar = useRef<WorkspaceSidebarRef>(null);
  useEffect(() => trackDocumentWindow(windowId, () => {
    refreshMarkdownEditorMenuState();
    // Reconcile changes missed while the app was asleep or the volume was disconnected.
    sidebar.current?.refresh();
    for (const editors of paneClosers.current.values()) {
      for (const editor of editors()) editor.commands()?.checkForExternalChanges().catch(reportError);
    }
  }), [reportError, windowId]);
  const filePaths = useCallback(() => [...new Set([
    ...getWorkspaceState().files,
    ...Object.values(layoutStateRef.current.layout.panes).flatMap(tabs => tabs.paths.filter(isFileTab)),
  ])], [getWorkspaceState]);
  useEffect(() => registerMarkdownFileActionWindow({
    paths: filePaths,
    refreshSidebar: () => sidebar.current?.refresh(),
    tabs: paths => {
      const { layout, editorKeys } = layoutStateRef.current;
      return Object.entries(layout.panes).flatMap(([paneId, pane]) => pane.paths.filter(path => paths.includes(path)).map(path => ({
        path,
        key: editorKeys[paneId].get(path) ?? pane,
        editor: paneClosers.current.get(paneId)?.(path)[0],
      })));
    },
    remove: paths => {
      if (!paths.length) return;
      for (const path of paths) removeWorkspaceFile(path);
      setLayout(current => {
        let next = current;
        for (const [paneId, tabs] of Object.entries(current.panes)) {
          for (const path of paths) {
            if (tabs.paths.includes(path)) next = closePaneTab(next, paneId, path);
          }
        }
        return next;
      }, false);
    },
  }), [filePaths, removeWorkspaceFile, setLayout]);
  const fileMenu = useMemo<FileActionMenu>(() => ({
    windowId,
    isFilePath: isFileTab,
    onOpen: path => prepareMarkdownFileAction(path, windowId),
    onError: error => {
      void showMessage({
        windowId, kind: "error", title: "Could Not Complete File Action",
        message: error instanceof Error ? error.message : String(error),
      }).catch(reportError);
    },
  }), [reportError, windowId]);
  useEffect(() => registerMarkdownFileRenameHandler((from, to) => {
    // Resolve aliases and filename casing while the old directory entry still exists.
    const matchingPaths = filePaths().filter(path => path === from || resolveMarkdownFileActionPath(path) === from);
    if (!matchingPaths.length) return;
    const newName = getFilename(to);
    return () => {
      const target = resolveMarkdownFileActionPath(to);
      for (const path of matchingPaths) {
        const sibling = path.slice(0, path.lastIndexOf("/") + 1) + newName;
        const destination = resolveMarkdownFileActionPath(sibling) === target ? sibling : to;
        if (destination === path) continue;
        const panes = Object.entries(layoutStateRef.current.layout.panes)
          .filter(([, tabs]) => tabs.paths.includes(path));
        renameWorkspaceFile(path, destination);
        setLayout(current => panes.reduce((next, [paneId]) => renamePaneTab(next, paneId, path, destination), current),
          false, { from: path, to: destination });
      }
    };
  }), [filePaths, renameWorkspaceFile, setLayout]);
  const resize = useCallback((splitId: string, fraction: number, animated: boolean) => {
    setLayout(current => setSplitFraction(current, splitId, fraction), animated);
  }, [setLayout]);

  const preview = useValue(() => assistantVisible ? assistant.preview$.get() : undefined);
  const storedDisplayTheme = useResolvedMarkdownDisplayTheme(useMarkdownDisplayThemeSetting());
  const storedLayoutTheme = useMarkdownLayoutThemeSetting();
  const displayThemeSetting = useResolvedMarkdownDisplayTheme(preview?.displayTheme ?? storedDisplayTheme);
  const displayTheme = getLegendDisplayTheme(displayThemeSetting);
  const layoutTheme = getMarkdownLayoutTheme(preview?.layoutTheme ?? storedLayoutTheme);
  const nativeWindowAppearance = getLegendDisplayThemeAppearance(displayThemeSetting);
  const cardColor = getPaneCardColor(displayTheme.colors.background, nativeWindowAppearance);
  const cardStyle = useMemo(() => ({ backgroundColor: cardColor }), [cardColor]);
  const documentTheme = useMemo(() => ({ ...displayTheme.markdownDocument, backgroundColor: cardColor }), [cardColor, displayTheme.markdownDocument]);
  const storedToolbarMode = useMarkdownFormattingToolbarModeSetting();
  const formattingToolbarMode = preview?.formattingToolbarMode ?? storedToolbarMode;
  const autosave = useMarkdownAutosaveSetting();
  const storedAppearance = useMarkdownAppearanceSettings();
  const appearanceSettings = useMemo(() => preview ? { ...storedAppearance, ...preview } : storedAppearance, [preview, storedAppearance]);
  const markdownStyle = useMemo(
    () => getMarkdownStyleForAppearance(displayTheme, layoutTheme, appearanceSettings),
    [appearanceSettings, displayTheme, layoutTheme],
  );
  const markdownLayout = useMemo(() => getMarkdownLayoutForAppearance(layoutTheme, appearanceSettings), [appearanceSettings, layoutTheme]);
  const measurementSignature = useMemo(
    () => getMarkdownMeasurementSignature(markdownLayout, markdownStyle),
    [markdownLayout, markdownStyle],
  );
  const openSettingsWindow = useMarkdownSettingsWindow({
    backgroundColor: getLegendDisplayTheme(storedDisplayTheme).colors.windowBackground,
    onError: reportError,
  });

  useEffect(() => {
    applyMarkdownThemeSetting();
  }, [storedDisplayTheme]);

  const closePaneById = useCallback(async (paneId: string) => {
    if (getPaneHeir(layoutStateRef.current.layout, paneId) && await preparePanes([paneId])) {
      setLayout(current => closePane(current, paneId));
    }
  }, [preparePanes, setLayout]);
  const paneCommands = useMemo<PaneCommands>(() => ({
    closeOtherPanes: () => {
      const { focused, root } = layoutStateRef.current.layout;
      preparePanes(getPaneIds(root).filter(id => id !== focused)).then(ready => {
        if (ready) setLayout(current => closeOtherPanes(current, focused));
      }).catch(reportError);
    },
    closePane: () => { closePaneById(layoutStateRef.current.layout.focused).catch(reportError); },
    closeWindow: () => { closeWindow(windowId).catch(reportError); },
    focusNextPane: () => setLayout(current => focusAdjacentPane(current, 1), false),
    focusPreviousPane: () => setLayout(current => focusAdjacentPane(current, -1), false),
    splitDown: () => { if (canSplitDown) setLayout(current => splitMarkdownPane(current, "vertical")); },
    splitRight: () => { if (canSplitRight) setLayout(current => splitMarkdownPane(current, "horizontal")); },
  }), [canSplitDown, canSplitRight, closePaneById, preparePanes, reportError, setLayout, windowId]);
  const paneCommandState = useMemo(() => ({ canSplitDown, canSplitRight, hasOtherPanes }), [canSplitDown, canSplitRight, hasOtherPanes]);

  const focusedTabs = layout.panes[layout.focused];
  const activePath = focusedTabs?.active ?? null;
  const currentFile = activePath && isFileTab(activePath) ? activePath : null;
  const previewInFocusedPane = useCallback((path: string) => {
    const { layout, editorKeys } = layoutStateRef.current;
    const paneId = layout.focused;
    const tabs = layout.panes[paneId];
    if (tabs.paths.includes(path)) {
      setLayout(current => openPaneTab(current, paneId, path), false);
      return;
    }
    const previous = previews$[paneId].peek();
    const replace = previous && editorKeys[paneId].get(previous.path) === previous.key &&
      !paneClosers.current.get(paneId)?.(previous.path).some(tab => tab.isDirty());
    openWorkspaceTab(path);
    setLayout(current => {
      const opened = openPaneTab(current, paneId, path);
      return replace ? closePaneTab(opened, paneId, previous.path) : opened;
    }, false);
    const key = layoutStateRef.current.editorKeys[paneId].get(path);
    if (key !== undefined) previews$[paneId].set({ path, key });
  }, [openWorkspaceTab, previews$, setLayout]);
  const openInFocusedPane = useCallback((path: string) => paneActions.openTab(layoutStateRef.current.layout.focused, path), [paneActions]);
  const getActivePath = useCallback((paneId: string) =>
    layoutStateRef.current.layout.panes[paneId]?.active ?? null, []);
  const getNoteCommands = useCallback((paneId: string, path: string) =>
    paneClosers.current.get(paneId)?.(path)[0]?.commands() ?? null, []);
  const openNoteTab = useCallback((paneId: string, path: string) => {
    paneActions.openTab(paneId, path);
    paneActions.focus(paneId);
  }, [paneActions]);
  const backlinks = useMarkdownBacklinks({
    folders: workspaceFolders,
    paneId: layout.focused,
    path: currentFile,
    windowId,
    openTab: openNoteTab,
    getActivePath,
    getCommands: getNoteCommands,
    onError: reportError,
  });
  const linkMention = useCallback((path: string, mention: Parameters<typeof backlinks.linkUnlinkedMention>[1]) => {
    void backlinks.linkUnlinkedMention(path, mention).catch(error => {
      void showMessage({
        windowId,
        kind: "error",
        title: "Could Not Link Mention",
        message: error instanceof Error ? error.message : String(error),
      }).catch(reportError);
    });
  }, [backlinks.linkUnlinkedMention, reportError, windowId]);

  const addFolder = useCallback(() => { chooseFolders().then(addFolders).catch(reportError); }, [addFolders, reportError]);
  useEffect(() => registerMarkdownFolderWindow(windowId, {
    folders: () => getWorkspaceState().folders,
    isEmpty: () => {
      const { folders, workspacePath } = getWorkspaceState();
      return !folders.length && !workspacePath && Object.values(layoutStateRef.current.layout.panes)
        .every(({ paths }) => paths.every(isEmptyTab));
    },
    addFolders,
  }), [addFolders, getWorkspaceState, windowId]);
  const newFile = useCallback(async () => {
    const { focused, panes } = layoutStateRef.current.layout;
    const root = newMarkdownFileRoot(workspaceFolders, panes[focused].active);
    if (!root) {
      paneActions.openTab(focused, createMarkdownDraft());
      return;
    }
    const path = await createWorkspaceFile(root, newMarkdownFileName).catch(reportNewFileError);
    if (path) paneActions.openTab(focused, path);
  }, [paneActions, reportNewFileError, workspaceFolders]);
  const searchFocused$ = useObservable(false);
  const composerFocused$ = useObservable(() => searchFocused$.get() || assistant.state$.composerFocused.get());
  const windowMenus = useMemo<WindowMenuOptions>(() => ({
    assistantEnabled: assistantFits || assistantOpen,
    assistantOpen,
    onAddFolder: addFolder,
    onNewFile: newFile,
    onNewTab: () => openInFocusedPane(createEmptyTab()),
    onOpenSettings: openSettingsWindow,
    onSaveWorkspace: workspace.saveWorkspace,
    onToggleAssistant: toggleAssistant,
    onToggleSidebar: workspace.toggleSidebar,
    sidebarOpen,
    composerFocused$,
    focusedDocument,
  }), [addFolder, assistantFits, assistantOpen, composerFocused$, newFile, openInFocusedPane, openSettingsWindow, sidebarOpen, toggleAssistant, workspace.saveWorkspace, workspace.toggleSidebar]);

  const e2eRun = getMarkdownE2ERunFromLaunchArguments(launchArguments);
  const newOnLaunch = useRef(shouldLaunchNewMarkdownDocument(launchArguments));
  const openExternalFile = useCallback((file: string) => {
    const { editorKeys, layout } = layoutStateRef.current;
    const { focused } = layout;
    const from = layout.panes[focused].active;
    paneActions.openFrom(focused, from, from === null ? undefined : editorKeys[focused].get(from), file);
  }, [paneActions]);
  useRecentMarkdownDocumentOpener({ openSelectedFile: openExternalFile, windowId });
  useEffect(() => {
    if (!newOnLaunch.current) return;
    newOnLaunch.current = false;
    try {
      openInFocusedPane(createMarkdownDraft());
    } catch (error) {
      reportError(error);
    }
  }, [openInFocusedPane, reportError]);
  useMarkdownWindowCloseRequest({
    windowId: e2eRun ? undefined : windowId,
    handleError: reportError,
    prepareWindowForClose: async () => {
      if (!await preparePanes(getPaneIds(layoutStateRef.current.layout.root))) return false;
      discardWindowDrafts();
      return true;
    },
  });
  useEffect(() => registerMarkdownWindowQuitGuard(windowId, {
    prepare: (approvedDocuments) => preparePanes(getPaneIds(layoutStateRef.current.layout.root), "quit", undefined, approvedDocuments),
    snapshot: () => captureMarkdownWindow(windowId, getWorkspaceState(), layoutStateRef.current.layout),
    draftPaths: () => Object.values(layoutStateRef.current.layout.panes)
      .flatMap(tabs => tabs.paths.map(getMarkdownDraftRelativePath).filter((path): path is string => path !== undefined)),
  }), [getWorkspaceState, preparePanes, windowId]);

  const workspaceColors = displayTheme.colors;

  if (e2eRun) {
    const editorSmokeVariant = editorSmokeVariantForScenario(e2eRun.scenario);
    if (editorSmokeVariant) {
      // E2E screens load only for a test launch that asks for one.
      const { MarkdownE2EEditorSmoke } = require("./MarkdownE2EEditorSmoke") as typeof import("./MarkdownE2EEditorSmoke");
      return (
        <MarkdownE2EEditorSmoke
          autoSelectBlocks={e2eRun.scenario === "editor-selection-smoke"}
          variant={editorSmokeVariant}
        />
      );
    }
    if (isMarkdownDocumentE2EScenario(e2eRun.scenario)) {
      return (
        <MarkdownE2ERunner
          blockCount={e2eRun.blockCount}
          scenario={e2eRun.scenario}
          seed={e2eRun.seed}
        />
      );
    }
  }

  const hairlineColor = displayTheme.colors.border;
  const content = (
    <View onLayout={event => updateAreaSize(event.nativeEvent.layout)} style={styles.row} testID="markdown-editor-area">
      <MarkdownPaneArea
        animate={animate}
        cardColor={cardColor}
        dockGliding={dock.gliding}
        frames={frames}
        hairlineColor={hairlineColor}
        onResize={resize}
        renderPane={frame => (
          <MarkdownPane
            actions={paneActions}
            autosaveEnabled={autosave === "enabled"}
            backgroundStyle={cardStyle}
            colors={workspaceColors}
            commandState={paneCommandState}
            commands={paneCommands}
            dangerColor={displayTheme.colors.danger}
            editorKeys={editorKeys[frame.id]}
            fileMenu={fileMenu}
            focused={frame.id === layout.focused}
            folders={workspaceFolders}
            formattingToolbarMode={formattingToolbarMode}
            frame={frame}
            markdownLayout={markdownLayout}
            markdownStyle={markdownStyle}
            measurementSignature={measurementSignature}
            nativeWindowAppearance={nativeWindowAppearance}
            onSearchAllFiles={searchAllFiles}
            searchPopup={search === "popup" && frame.id === layout.focused ? (
              <MarkdownSearchAllFiles
                onDismiss={() => setSearch(null)}
                onError={reportError}
                onOpen={result => {
                  setSearch(null);
                  backlinks.navigation.openSearchResult(frame.id, result);
                }}
                onPin={selected => {
                  setSearch({ focus: 0, selection: selected?.key });
                  workspace.setSidebarOpen(true);
                }}
                windowId={windowId}
              />
            ) : null}
            onToggleSidebar={!sidebarOpen && frame.x === paneGap && frame.y === 0 ? workspace.toggleSidebar : undefined}
            tabs={layout.panes[frame.id]}
            theme={documentTheme}
            titleBarHeight={titleBarHeight}
            windowId={windowId}
            windowMenus={windowMenus}
          />
        )}
        paneMinHeight={paneMinHeight}
        reduceMotion={dock.reduceMotion}
        root={layout.root}
        splits={splits}
        tabBarHeight={titleBarHeight}
      />
      {assistantOpen || dock.gliding ? (
        <Animated.View style={[styles.assistantDock, { width: dock.animatedWidth }]} testID="markdown-assistant-dock">
          <View style={{ width: Math.max(minAssistantWidth, dockWidth), flex: 1 }}>
            <AssistantPanel assistant={assistant} colors={displayTheme.colors} onClose={toggleAssistant} open={assistantVisible} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );

  const splitView = (
    <SidebarSplitView
      appearance={nativeWindowAppearance}
      content={(
        <MarkdownWindowTheme.Provider value={displayTheme}>
          <MarkdownNoteNavigation.Provider value={backlinks.navigation}>
            <SettleStartupDocument.Provider value={settleStartup}>
              <View style={styles.row}>
                {content}
                {backlinks.open ? (
                  <BacklinksPanel
                    onLinkMention={linkMention}
                    onOpenMention={backlinks.openMention}
                    target={currentFile}
                    vault={backlinks.vault}
                  />
                ) : null}
              </View>
            </SettleStartupDocument.Provider>
          </MarkdownNoteNavigation.Provider>
        </MarkdownWindowTheme.Provider>
      )}
      sharedGlassTint={{ color: displayTheme.colors.background, opacity: 0.8 }}
      dividerColor="#00000000"
      sidebar={pinned ? (
        <MarkdownWindowTheme.Provider value={displayTheme}>
          <MarkdownSearchSidebar
            focus={pinned.focus}
            initialSelection={pinned.selection}
            onFocusChange={searchFocused$.set}
            onDismiss={() => setSearch(null)}
            onError={reportError}
            onOpen={result => backlinks.navigation.openSearchResult(layout.focused, result)}
            titleBarHeight={titleBarHeight}
            windowId={windowId}
          />
        </MarkdownWindowTheme.Provider>
      ) : (
        <WorkspaceSidebar
          activePath={currentFile}
          colors={workspaceColors}
          deferListingsUntil={sidebarReady}
          fileMenu={fileMenu}
          files={workspace.state.files}
          folderMenu={{ newFileName: newMarkdownFileName, onNewFileError: reportNewFileError, onRemoveFolder: workspace.removeFolder, windowId }}
          folders={workspaceFolders}
          isDocumentPath={isMarkdownPath}
          listStyle="inset"
          onError={reportError}
          onAddFolder={addFolder}
          onOpenFile={openInFocusedPane}
          onDropFiles={dropMarkdownFiles}
          onPreviewFile={previewInFocusedPane}
          outlineContextMenuTarget
          onToggleSidebar={workspace.toggleSidebar}
          ref={sidebar}
          showHiddenFiles={showHiddenFiles}
          titleBarHeight={titleBarHeight}
        />
      )}
      onResize={({ contentHeight, contentWidth, phase }) => {
        if (phase === "ready" && contentWidth > 0 && contentHeight > 0) {
          updateAreaSize({ height: contentHeight, width: contentWidth });
        }
      }}
      onSidebarCollapsedChange={collapsed => workspace.setSidebarOpen(!collapsed)}
      sidebarCollapsed={!sidebarOpen}
      contentMinWidth={markdownContentMinWidth}
      initialPaneMetrics={initialPaneMetrics}
      startupPending={startupPending}
      sidebarWidth={markdownSidebarWidth}
      style={styles.root}
    />
  );
  return (
    <View style={styles.root}>
      <MarkdownSearchProvider folders={search ? workspaceFolders : undefined} onError={reportError}>
        {splitView}
      </MarkdownSearchProvider>
    </View>
  );
}

type WindowMenuOptions = { assistantOpen: boolean; focusedDocument: RefObject<RefObject<MarkdownDocumentCommands | null> | null> } & Pick<Parameters<typeof useMarkdownMenus>[0], "assistantEnabled" | "composerFocused$" | "onAddFolder" | "onNewFile" | "onNewTab" | "onOpenSettings" | "onSaveWorkspace" | "onToggleAssistant" | "onToggleSidebar" | "sidebarOpen">;

type MarkdownPaneProps = {
  actions: PaneActions;
  autosaveEnabled: boolean;
  backgroundStyle: { backgroundColor: string };
  colors: DocumentTabBarProps["colors"];
  commandState: PaneCommandState;
  commands: PaneCommands;
  dangerColor: string;
  editorKeys: ReadonlyMap<string, number>;
  fileMenu: FileActionMenu;
  focused: boolean;
  /** The window's root folders, which Open File searches. */
  folders: readonly string[];
  formattingToolbarMode: MarkdownFormattingToolbarMode;
  frame: PaneFrame;
  markdownLayout: MarkdownDocumentProps["markdownLayout"];
  markdownStyle: MarkdownDocumentProps["markdownStyle"];
  measurementSignature: string;
  nativeWindowAppearance: "dark" | "light";
  onSearchAllFiles: () => void;
  searchPopup: ReactNode;
  /** Set for the top-leading pane while the sidebar is hidden: it shows the toggle and clears the traffic lights. */
  onToggleSidebar?: () => void;
  /** The launch arguments for the window's first pane when nothing was restored. */
  tabs: DocumentTabs;
  theme: MarkdownDocumentProps["theme"];
  titleBarHeight: number;
  windowId: string;
  windowMenus: WindowMenuOptions;
};

/** One document pane: its own tabs, session and editor. The focused pane drives the menus, hotkeys and window title. */
function MarkdownPane({
  actions,
  autosaveEnabled,
  backgroundStyle,
  colors,
  commandState,
  commands,
  dangerColor,
  editorKeys,
  fileMenu,
  focused,
  folders,
  formattingToolbarMode,
  frame,
  markdownLayout,
  markdownStyle,
  measurementSignature,
  nativeWindowAppearance,
  onSearchAllFiles,
  searchPopup,
  onToggleSidebar,
  tabs,
  theme,
  titleBarHeight,
  windowId,
  windowMenus,
}: MarkdownPaneProps) {
  const paneId = frame.id;
  const preview = useValue(actions.previews$[paneId]);
  const estimatedListSize = useMemo(() => ({
    width: frame.width,
    height: Math.max(0, frame.height - titleBarHeight),
  }), [frame.width, frame.height, titleBarHeight]);
  const isOnlyPane = !commandState.hasOtherPanes;
  const active = tabs.active;
  const tabClosers = useRef(new Map<string, PrepareTabForClose>());
  const registerTab = useCallback((path: string, prepare: PrepareTabForClose) => {
    tabClosers.current.set(path, prepare);
    return () => { if (tabClosers.current.get(path) === prepare) tabClosers.current.delete(path); };
  }, []);
  useEffect(() => actions.register(paneId, (path) => {
    if (path === undefined) return [...tabClosers.current.values()];
    const closer = tabClosers.current.get(path);
    return closer ? [closer] : [];
  }), [actions, paneId]);

  const openTab = useCallback((path: string) => actions.openTab(paneId, path), [actions, paneId]);
  const renameTab = useCallback((from: string, to: string) => actions.renameTab(paneId, from, to), [actions, paneId]);
  const openFrom = useCallback(
    (from: string | null, file: string) => actions.openFrom(paneId, from, from === null ? undefined : editorKeys.get(from), file),
    [actions, editorKeys, paneId],
  );
  const reportError = useCallback((error: unknown) => console.error(error), []);
  const newDocument = useCallback(async (from: string | null) => {
    const root = newMarkdownFileRoot(folders, from);
    if (!root) {
      openFrom(from, createMarkdownDraft());
      return;
    }
    const path = await createWorkspaceFile(root, newMarkdownFileName).catch(actions.reportNewFileError);
    if (path && !openFrom(from, path)) openTab(path);
  }, [actions, folders, openFrom, openTab]);
  // Open File searches the root folders in a panel over this pane; without folders, or from the panel's footer, it is the system picker.
  const activeKey = active === null ? undefined : editorKeys.get(active);
  const [openFile, setOpenFile] = useState<{
    from: string | null; key: number | undefined;
    browse: () => Promise<void>;
  } | null>(null);
  const openFileCurrent = focused && openFile?.from === active && openFile.key === activeKey;
  useEffect(() => { if (!openFileCurrent) setOpenFile(null); }, [openFileCurrent]);
  const showOpenFile = useCallback(async (from: string | null, browse: () => Promise<void>) => {
    if (folders.length > 0) setOpenFile({ browse, from, key: from === null ? undefined : editorKeys.get(from) });
    else await browse();
  }, [editorKeys, folders.length]);
  const closeTab = useCallback(async (path: string) => {
    const prepare = tabClosers.current.get(path);
    const closingPath = prepare ? await prepare.prepare("close") : path;
    if (!closingPath) return;
    actions.closeTab(paneId, closingPath, editorKeys.get(path));
  }, [actions, editorKeys, paneId]);

  const closeActiveTab = useCallback(() => {
    if (active) closeTab(active).catch(reportError);
    else if (!isOnlyPane) commands.closePane();
    else commands.closeWindow();
  }, [active, closeTab, commands, isOnlyPane, reportError]);

  return (
    <MarkdownPaneChrome
      cardColor={backgroundStyle.backgroundColor}
      hairlineColor={colors.border}
      tabBar={(
        <View onStartShouldSetResponderCapture={event => {
          if ((event.nativeEvent as typeof event.nativeEvent & { button?: number }).button !== 2) actions.focus(paneId);
          return false;
        }} style={styles.root}>
          <DocumentTabBar
            activePath={tabs.active}
            colors={colors}
            fileMenu={fileMenu}
            focused={focused}
            initialWidth={frame.width}
            onClose={path => { actions.focus(paneId); closeTab(path).catch(reportError); }}
            onNewTab={() => { actions.focus(paneId); openTab(createEmptyTab()); }}
            onSelect={path => { actions.focus(paneId); actions.openTab(paneId, path); }}
            onToggleSidebar={onToggleSidebar}
            sidebarOpen={!onToggleSidebar}
            paths={tabs.paths}
            previewPath={preview && editorKeys.get(preview.path) === preview.key ? preview.path : undefined}
            separated={false}
            tabDrag={{ onDragStart: path => actions.dragTab(paneId, path), onDrop: index => actions.dropTab(paneId, index), type: tabDragType }}
            title={getMarkdownTabTitle}
            titleBarHeight={titleBarHeight}
          />
        </View>
      )}
      tabBarHeight={titleBarHeight}
    >
      <PaneTabDropTarget accepts={zone => actions.canDropTab(paneId, zone)} color={colors.primary ?? colors.foreground} onDrop={zone => actions.dropTab(paneId, zone)} type={tabDragType}>
        {/* Clicking anywhere in a pane focuses it without taking the click from the editor. */}
        <View onStartShouldSetResponderCapture={() => { actions.focus(paneId); return false; }} style={styles.root} testID={`markdown-pane-${paneId}`}>
          {(active ? tabs.paths.filter(path => editorKeys.has(path)) : [null]).map(path => (
            <MarkdownTabEditor
              key={path === null ? "idle" : editorKeys.get(path)}
              compactDock={frame.width < 600}
              estimatedListSize={estimatedListSize}
              paneId={paneId}
              path={path}
              visible={path === active}
              focused={focused && path === active}
              autosaveEnabled={autosaveEnabled}
              backgroundStyle={backgroundStyle}
              closeActiveTab={closeActiveTab}
              commandState={commandState}
              commands={commands}
              dangerColor={dangerColor}
              foregroundColor={colors.foreground}
              formattingToolbarMode={formattingToolbarMode}
              markdownLayout={markdownLayout}
              markdownStyle={markdownStyle}
              measurementSignature={measurementSignature}
              nativeWindowAppearance={nativeWindowAppearance}
              newDocument={newDocument}
              openPickedFile={openFrom}
              openFileSearchOpen={!!openFileCurrent || !!searchPopup}
              pinTab={actions.pinTab}
              registerTab={registerTab}
              renameTab={renameTab}
              onSearchAllFiles={onSearchAllFiles}
              showOpenFile={showOpenFile}
              theme={theme}
              windowId={windowId}
              windowMenus={windowMenus}
            />
          ))}
          {searchPopup ?? (openFileCurrent && openFile ? (
            <MarkdownOpenFilePanel
              folders={folders}
              onBrowse={() => { setOpenFile(null); openFile.browse().catch(reportError); }}
              onDismiss={() => setOpenFile(null)}
              onError={reportError}
              onOpen={file => { setOpenFile(null); actions.openFrom(paneId, openFile.from, openFile.key, file); }}
              windowId={windowId}
            />
          ) : null)}
        </View>
      </PaneTabDropTarget>
    </MarkdownPaneChrome>
  );
}

type MarkdownCommentDraft = { filename: string; passage: MarkdownSavedPassage };

function MarkdownTabEditor({
  paneId,
  path,
  visible,
  compactDock,
  estimatedListSize,
  focused,
  autosaveEnabled,
  backgroundStyle,
  closeActiveTab,
  commandState,
  commands,
  dangerColor,
  foregroundColor,
  formattingToolbarMode,
  markdownLayout,
  markdownStyle,
  measurementSignature,
  nativeWindowAppearance,
  newDocument,
  openPickedFile,
  openFileSearchOpen,
  pinTab,
  registerTab,
  renameTab,
  onSearchAllFiles,
  showOpenFile,
  theme,
  windowId,
  windowMenus,
}: Pick<MarkdownPaneProps, "autosaveEnabled" | "backgroundStyle" | "commandState" | "commands" | "dangerColor" |
  "focused" | "formattingToolbarMode" | "markdownLayout" | "markdownStyle" | "measurementSignature" |
  "nativeWindowAppearance" | "theme" | "windowId" | "windowMenus"> & {
  paneId: string;
  path: string | null;
  visible: boolean;
  compactDock: boolean;
  estimatedListSize: NonNullable<MarkdownDocumentProps["estimatedListSize"]>;
  foregroundColor: string;
  closeActiveTab: () => void;
  newDocument: (from: string | null) => Promise<void>;
  openPickedFile: (from: string | null, file: string) => void;
  openFileSearchOpen: boolean;
  pinTab: PaneActions["pinTab"];
  registerTab: (path: string, prepare: PrepareTabForClose) => () => void;
  renameTab: (from: string, to: string) => void;
  onSearchAllFiles: () => void;
  showOpenFile: (from: string | null, browse: () => Promise<void>) => Promise<void>;
}) {
  // A picker can answer after this editor unmounts, and the idle pane's next editor shares its null path.
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  const newFile = useCallback(() => newDocument(path), [newDocument, path]);
  const onPickedFile = useCallback((file: string) => { if (live.current) openPickedFile(path, file); }, [openPickedFile, path]);
  const session = useMarkdownDocumentSession({ onOpenFile: onPickedFile, onOpenFolder: openMarkdownFolder, onFileSavedAs: renameTab, windowId });
  const { documentCommandsRef, handleError, openMarkdownDialog, openSelectedFile, prepareCurrentDocumentForClose, sessionState$ } = session;
  const openDocument = useCallback(() => showOpenFile(path, openMarkdownDialog), [openMarkdownDialog, path, showOpenFile]);
  const documentPath = isEmptyTab(path) ? null : path;
  useObserveEffect(() => {
    if (documentPath && sessionState$.isDirty.get()) pinTab(paneId, documentPath);
  });
  const navigation = useContext(MarkdownNoteNavigation);
  const loadedPath = useValue(() => focused && visible ? sessionState$.watchedFilename.get() : null);
  useEffect(() => {
    const commands = documentCommandsRef.current;
    if (loadedPath && documentPath && commands) navigation?.reveal(paneId, documentPath, commands);
  }, [documentCommandsRef, documentPath, loadedPath, navigation, paneId]);
  const onLinkPress = useCallback((url: string) =>
    !!(navigation && documentPath && isFileTab(documentPath) && navigation.openLink(paneId, documentPath, url)),
  [documentPath, navigation, paneId]);

  useEffect(() => {
    if (documentPath) openSelectedFile(documentPath);
  }, [documentPath, openSelectedFile]);
  useEffect(() => {
    if (!documentPath) return;
    return registerTab(documentPath, {
      commands: () => documentCommandsRef.current,
      isDirty: () => sessionState$.isDirty.peek(),
      prepare: async (reason, group) => {
        const ready = await prepareCurrentDocumentForClose({ autosaveEnabled, reason, group });
        return ready ? sessionState$.filename.peek() : null;
      },
    });
  }, [autosaveEnabled, documentCommandsRef, documentPath, prepareCurrentDocumentForClose, registerTab, sessionState$]);
  const commentsEnabled = useMarkdownCommentsEnabled() && Platform.OS === "macos";
  const editorialEnabled = useMarkdownEditorialReviewEnabled() && Platform.OS === "macos";
  const commentFile = useValue(() => (commentsEnabled || editorialEnabled) && sessionState$.documentSource.get() === "file"
    ? sessionState$.filename.get() : null);
  const commentsFilename = useMemo(
    () => commentFile ? nativeMarkdownDocumentAdapter.resolveFilePath?.(commentFile) ?? commentFile : null,
    [commentFile],
  );
  const chatEnabled = useMarkdownDocumentChatEnabled() && Platform.OS === "macos";
  const chatFile = useValue(() => chatEnabled ? sessionState$.filename.get() : null);
  const chatFilename = useMemo(
    () => chatFile ? nativeMarkdownDocumentAdapter.resolveFilePath?.(chatFile) ?? chatFile : null,
    [chatFile],
  );
  const [chat] = useState(() => createMarkdownDocumentChat(documentCommandsRef));
  const editsEnabled = useMarkdownSuggestedEditsEnabled() && Platform.OS === "macos";
  const editsFile = useValue(() => editsEnabled ? sessionState$.filename.get() : null);
  const [editProposals] = useState(() => createMarkdownEditProposals(documentCommandsRef));
  const [dock, setDock] = useState<"comments" | "chat" | "edits" | "editorial" | null>(null);
  useLayoutEffect(() => editProposals.reset, [editProposals, editsFile]);
  useLayoutEffect(() => {
    if (!editsFile || !visible || !focused) return;
    editProposals.setActive(true);
    return () => editProposals.setActive(false);
  }, [editProposals, editsFile, focused, visible]);
  useLayoutEffect(() => {
    if (dock !== "edits") return;
    return () => {
      editProposals.cancel();
      editProposals.state$.composerFocused.set(false);
    };
  }, [dock, editProposals]);
  useLayoutEffect(() => chat.reset, [chat, chatFilename]);
  const chatActive = dock === "chat" && !!chatFilename && visible && focused;
  useLayoutEffect(() => {
    if (!chatActive) return;
    chat.setActive(true);
    return () => chat.setActive(false);
  }, [chat, chatActive, chatFilename]);
  const [commentDraft, setCommentDraft] = useState<MarkdownCommentDraft>();
  const commentComposerFocused$ = useObservable(false);
  const setCommentComposerFocused = useCallback((value: boolean) => commentComposerFocused$.set(value), [commentComposerFocused$]);
  const commentsActive = dock === "comments" && !!commentsFilename && visible && focused;
  useLayoutEffect(() => {
    if (!commentsActive) commentComposerFocused$.set(false);
  }, [commentComposerFocused$, commentsActive]);
  const [commentError, setCommentError] = useState<string>();
  const [jumpToComment, setJumpToComment] = useState<number>();
  const captureRequest = useRef(0);
  const openWritingDock = useCallback((panel: "chat" | "edits" | "editorial" | "comments") => {
    captureRequest.current += 1;
    setCommentDraft(undefined);
    setCommentError(undefined);
    setDock(panel);
  }, []);
  const openCommentThread = useCallback((id: number) => {
    setJumpToComment(id);
    openWritingDock("comments");
  }, [openWritingDock]);
  const suggestSelection = useCallback(() => {
    if (!visible || !editsFile) return;
    openWritingDock("edits");
    editProposals.capture();
  }, [editProposals, editsFile, openWritingDock, visible]);
  const attachSelection = useCallback(() => {
    if (!visible || !chatFilename || !chatFile) return;
    openWritingDock("chat");
    const title = sessionState$.draftTitle.peek() ?? getMarkdownTabTitle(chatFile);
    chat.attach(chatFilename, title);
  }, [chat, chatFile, chatFilename, openWritingDock, sessionState$, visible]);
  useLayoutEffect(() => () => { captureRequest.current += 1; }, [commentsEnabled, commentsFilename, visible]);
  useEffect(() => {
    if (!visible) documentCommandsRef.current?.commitAndBlurActiveBlock();
  }, [documentCommandsRef, visible]);
  const cancelComment = useCallback(() => setCommentDraft(undefined), []);

  const { colors } = useMarkdownWindowTheme();
  const findInput = useRef<TextInput>(null);
  const findFocused$ = useObservable(false);
  const [findVisible, setFindVisible] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findStatus, setFindStatus] = useState("");
  const [isLinkPopoverOpen, setIsLinkPopoverOpen] = useState(false);
  const linkFocused$ = useObservable(false);
  const hasObservedLayoutInputsRef = useRef(false);
  const find = useCallback(async (backwards = false) => {
    try {
      const found = await documentCommandsRef.current?.find(findQuery, backwards, false, undefined, findVisible);
      setFindStatus(found ? "Match selected" : "No matches");
    } catch (error) { handleError(error); }
  }, [documentCommandsRef, findQuery, findVisible, handleError]);
  const onFind = useCallback((direction?: "next" | "previous") => {
    if (openFileSearchOpen) return;
    if (!direction || !findQuery.trim()) {
      setFindVisible(true);
      findInput.current?.focus();
    } else {
      void find(direction === "previous");
    }
  }, [find, findQuery, openFileSearchOpen]);
  const insertLink = useCallback(() => setIsLinkPopoverOpen(true), []);
  const [pluginReview] = useState(() => createMarkdownPluginReview(documentCommandsRef));
  const openPersonalEditReview = useCallback(() => {
    if (!editsEnabled) {
      handleError(new Error(__DEV__
        ? "Enable Suggested Edits in Settings → General → Plugins to review plugin edits."
        : "Plugin edit review is available in development builds."));
      return false;
    }
    if (!editsFile || !focused || !visible) return false;
    openWritingDock("edits");
    return true;
  }, [editsEnabled, editsFile, focused, handleError, openWritingDock, visible]);
  const { open: openPersonalPlugin, render: renderPersonalPlugin, isOpen: personalPluginOpen } =
    useMarkdownPersonalPluginPanel(documentCommandsRef, editProposals, openPersonalEditReview, visible, documentPath, handleError);
  const runPlugin = useCallback((id: string) => {
    if (isPersonalPluginId(id)) openPersonalPlugin(id);
    else void pluginReview.run(id);
  }, [openPersonalPlugin, pluginReview]);
  const applyLink = useCallback((url: string) => {
    documentCommandsRef.current?.insertLink({ url });
    setIsLinkPopoverOpen(false);
  }, [documentCommandsRef]);
  const captureComment = useCallback(() => {
    const commands = documentCommandsRef.current;
    if (!commands || !visible || !commentsEnabled || !commentsFilename || commentDraft?.filename === commentsFilename) return;
    const request = ++captureRequest.current;
    commands.capturePassage(reference => {
      if (request !== captureRequest.current) return;
      const finish = (draft: MarkdownCommentDraft | null) => {
        if (request !== captureRequest.current) return;
        if (draft?.filename === commentsFilename) {
          setCommentDraft(draft);
          setCommentError(undefined);
        } else {
          setCommentError(reference ? "The selection changed. Select the passage again." : "Select text within one paragraph.");
        }
        setJumpToComment(undefined);
        setDock("comments");
      };
      if (reference) {
        commands.snapshotPassage(reference).then(finish).catch(error => {
          if (request === captureRequest.current) handleError(error);
        });
      } else {
        finish(null);
      }
    });
  }, [commentDraft, commentsEnabled, commentsFilename, documentCommandsRef, handleError, visible]);
  const renderSelectionToolbar = useCallback(
    (anchor: MarkdownSelectionAnchor) => personalPluginOpen ? null : (
      <MarkdownFloatingSurface anchor={anchor} coordinateSpace="content">
        <MarkdownFormattingToolbar
          commandsRef={documentCommandsRef}
          floating
          onInsertLink={insertLink}
          onAddComment={commentsEnabled && commentsFilename && anchor.kind === "textSelection" ? captureComment : undefined}
          onOpenPersonalPlugin={anchor.kind === "textSelection" ? openPersonalPlugin : undefined}
          onAskAI={chatFilename && anchor.kind === "textSelection" ? attachSelection : undefined}
          onSuggestEdit={editsFile && anchor.kind === "textSelection" ? suggestSelection : undefined}
        />
      </MarkdownFloatingSurface>
    ),
    [attachSelection, captureComment, chatFilename, commentsEnabled, commentsFilename, documentCommandsRef, editsFile, insertLink, openPersonalPlugin, personalPluginOpen, suggestSelection],
  );

  useEffect(() => {
    if (hasObservedLayoutInputsRef.current) {
      documentCommandsRef.current?.invalidateLayoutMeasurements();
    } else {
      hasObservedLayoutInputsRef.current = true;
    }
  }, [measurementSignature, documentCommandsRef]);

  return (
    <View collapsable={false} style={visible ? styles.root : styles.hiddenTab}>
      {focused ? (
        <FocusedPaneBindings
          chat={chat}
          commentComposerFocused$={commentComposerFocused$}
          editProposals={editProposals}
          findFocused$={findFocused$}
          linkFocused$={linkFocused$}
          openFileSearchOpen={openFileSearchOpen}
          closeActiveTab={closeActiveTab}
          commandState={commandState}
          commands={commands}
          nativeWindowAppearance={nativeWindowAppearance}
          onSearchAllFiles={onSearchAllFiles}
          onFind={onFind}
          onInsertLink={insertLink}
          onRunPluginCommand={runPlugin}
          onOpenDocument={openDocument}
          session={session}
          windowId={windowId}
          windowMenus={windowMenus}
        />
      ) : null}
      <MarkdownFileWatcher session={session} />
      {findVisible && <View className="flex-row items-center gap-3 border-b px-4 py-2" style={{ backgroundColor: colors.background, borderColor: colors.border }}>
        <TextInput ref={findInput} accessibilityLabel="Find in document" autoFocus submitBehavior="submit" className="flex-1" placeholderTextColor={colors.muted} style={{ color: colors.foreground }}
          onFocus={() => findFocused$.set(true)} onBlur={() => findFocused$.set(false)}
          value={findQuery} onChangeText={setFindQuery} onSubmitEditing={() => { void find(); }} placeholder="Find…" />
        <Pressable accessibilityRole="button" accessibilityLabel="Previous match" onPress={() => { void find(true); }}><Text style={{ color: colors.foreground }}>Previous</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next match" onPress={() => { void find(); }}><Text style={{ color: colors.foreground }}>Next</Text></Pressable>
        <Text style={{ color: colors.muted }}>{findStatus}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close Find" onPress={() => { findFocused$.set(false); setFindVisible(false); }}><Text style={{ color: colors.foreground }}>Done</Text></Pressable>
      </View>}
      {documentPath && visible && (commentsFilename || chatFilename || editsFile) ? (
        <View className="flex-row flex-wrap items-center justify-end gap-3 border-b border-border bg-surface px-4 py-2">
          {commentsFilename ? (
            <MarkdownCommentsControls
              filename={commentsFilename}
              editorialOnly={!commentsEnabled}
              open={dock === "comments"}
              onToggle={() => {
                captureRequest.current += 1;
                setDock(dock === "comments" ? null : "comments");
                setJumpToComment(undefined);
                setCommentDraft(undefined);
                setCommentError(undefined);
              }}
              onAdd={commentsEnabled && formattingToolbarMode !== "selection" ? captureComment : undefined}
              onError={handleError}
            />
          ) : null}
          {chatFilename ? (
            <MarkdownDockButton open={dock === "chat"} onToggle={() => {
              if (dock === "chat") setDock(null);
              else openWritingDock("chat");
            }}>Ask</MarkdownDockButton>
          ) : null}
          {editorialEnabled && commentsFilename ? (
            <MarkdownDockButton open={dock === "editorial"} onToggle={() => {
              if (dock === "editorial") setDock(null);
              else openWritingDock("editorial");
            }}>Review document</MarkdownDockButton>
          ) : null}
          {editsFile ? (
            <MarkdownDockButton open={dock === "edits"} onToggle={() => {
              if (dock === "edits") setDock(null);
              else openWritingDock("edits");
            }}>Suggested Edits</MarkdownDockButton>
          ) : null}
        </View>
      ) : null}
      {!documentPath ? (
        <View style={styles.idlePane}>
          <MarkdownEmptyState onNewFile={() => { newFile().catch(handleError); }} onOpenFile={() => { openDocument().catch(handleError); }} />
          <MarkdownSessionError color={dangerColor} session={session} />
        </View>
      ) : (
        <View style={compactDock ? styles.root : styles.row}>
          <View style={styles.row}>
            <MarkdownEditorSessionContent
              autosaveEnabled={autosaveEnabled}
              focused={focused}
              backgroundStyle={backgroundStyle}
              dangerColor={dangerColor}
              foregroundColor={foregroundColor}
              formattingToolbarMode={formattingToolbarMode}
              estimatedListSize={estimatedListSize}
              isLinkPopoverOpen={isLinkPopoverOpen}
              markdownLayout={markdownLayout}
              markdownStyle={markdownStyle}
              onApplyLink={applyLink}
              onCancelLink={() => setIsLinkPopoverOpen(false)}
              onInsertLink={insertLink}
              onLinkPress={onLinkPress}
              onLinkFocusChange={linkFocused$.set}
              pluginReview={pluginReview}
              preserveAssistantFocus={focused && (windowMenus.assistantOpen || (dock === "chat" && !!chatFilename))}
              renderSelectionToolbar={renderSelectionToolbar}
              session={session}
              theme={theme}
            />
            {renderPersonalPlugin()}
          </View>
          {dock === "comments" && commentsFilename ? (
            <MarkdownCommentsPanel
              key={commentsFilename}
              active={visible}
              compact={compactDock}
              commandsRef={documentCommandsRef}
              draft={commentsEnabled && commentDraft?.filename === commentsFilename ? commentDraft.passage : undefined}
              editorialOnly={!commentsEnabled}
              error={commentsEnabled ? commentError : undefined}
              filename={commentsFilename}
              jumpToThread={jumpToComment}
              onCancel={cancelComment}
              onError={handleError}
              onFocusChange={setCommentComposerFocused}
              onSuggestEdit={editsFile && visible ? thread => {
                openWritingDock("edits");
                editProposals.select({ target: { filename: commentsFilename, passage: thread.passage }, comment: thread });
              } : undefined}
            />
          ) : null}
          {dock === "chat" && chatFilename && visible ? (
            <MarkdownDocumentChatPanel
              key={chatFilename}
              active={chatActive}
              chat={chat}
              commandsRef={documentCommandsRef}
              compact={compactDock}
              filename={chatFilename}
              onAttach={attachSelection}
              onError={handleError}
              onSuggestEdit={editsFile ? ({ filename, passage }) => {
                openWritingDock("edits");
                editProposals.select({ target: { filename, passage } });
              } : undefined}
            />
          ) : null}
          {dock === "editorial" && editorialEnabled && commentsFilename && visible ? (
            <MarkdownEditorialReviewPanel
              key={focused ? commentsFilename : "inactive"}
              active={focused}
              commandsRef={documentCommandsRef}
              compact={compactDock}
              filename={commentsFilename}
              onError={handleError}
              onSaved={openCommentThread}
            />
          ) : null}
          {dock === "edits" && editsFile && visible ? (
            <MarkdownEditProposalsPanel
              key={editsFile}
              active={focused}
              compact={compactDock}
              commandsRef={documentCommandsRef}
              onError={handleError}
              onOpenComment={commentsFilename ? openCommentThread : undefined}
              proposals={editProposals}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function FocusedPaneBindings({ chat, commentComposerFocused$, editProposals, findFocused$, linkFocused$, openFileSearchOpen, closeActiveTab, commandState, commands, nativeWindowAppearance, onSearchAllFiles, onFind, onInsertLink, onOpenDocument, onRunPluginCommand, session, windowId, windowMenus }: {
  chat: MarkdownDocumentChat;
  commentComposerFocused$: Observable<boolean>;
  editProposals: MarkdownEditProposals;
  closeActiveTab: () => void;
  commandState: PaneCommandState;
  commands: PaneCommands;
  nativeWindowAppearance: "dark" | "light";
  findFocused$: Observable<boolean>;
  linkFocused$: Observable<boolean>;
  openFileSearchOpen: boolean;
  onSearchAllFiles: () => void;
  onFind: Parameters<typeof useMarkdownMenus>[0]["onFind"];
  onInsertLink: () => void;
  onOpenDocument: () => Promise<void>;
  onRunPluginCommand: (commandId: string) => void;
  session: MarkdownDocumentSession;
  windowId: string;
  windowMenus: WindowMenuOptions;
}) {
  const { focusedDocument } = windowMenus;
  const composerFocused$ = useObservable(() => windowMenus.composerFocused$.get() || chat.state$.composerFocused.get() ||
    editProposals.state$.composerFocused.get() || commentComposerFocused$.get());
  const nativeTextFocused$ = useObservable(() =>
    composerFocused$.get() || findFocused$.get() || session.titleFocused$.get() || linkFocused$.get() || openFileSearchOpen, [openFileSearchOpen]);
  useLayoutEffect(() => {
    const commands = session.documentCommandsRef;
    // The editor may register its commands after this binding mounts.
    focusedDocument.current = commands;
    return () => { focusedDocument.current = null; };
  }, [focusedDocument, session.documentCommandsRef]);
  useMarkdownKeyboardShortcuts({
    composerFocused$,
    documentCommandsRef: session.documentCommandsRef,
    onRunPluginCommand,
    sessionState$: session.sessionState$,
    cancelTitleEditRef: session.cancelTitleEditRef,
    windowId,
  });
  useMarkdownMenus({
    ...windowMenus,
    composerFocused$,
    nativeTextFocused$,
    openFileSearchOpen,
    documentCommandsRef: session.documentCommandsRef,
    onError: session.handleError,
    onSearchAllFiles,
    onFind,
    onInsertLink,
    onOpenDocument,
    onRunPluginCommand,
    onSaveDocument: session.saveCurrentDocument,
    onSaveDocumentAs: session.saveCurrentDocumentAs,
    paneCommands: useMemo(() => ({ ...commands, closeTab: closeActiveTab }), [closeActiveTab, commands]),
    paneCommandState: commandState,
    sessionState$: session.sessionState$,
    windowId,
  });
  useMarkdownEditorWindowOptions({
    appearance: nativeWindowAppearance,
    onError: session.handleError,
    sessionState$: session.sessionState$,
    windowId,
  });
  return null;
}

export default MarkdownEditorWindow;

function MarkdownFileWatcher({ session }: { session: MarkdownDocumentSession }) {
  const watchedDirectory = useValue(() => {
    const state = session.sessionState$;
    if (state.documentSource.get() !== "file") return null;
    const filename = state.watchedFilename.get() ?? state.filename.get();
    return filename ? getDirectory(filename) ?? "/" : null;
  });
  const checkDocument = useCallback(() => {
    session.documentCommandsRef.current?.checkForExternalChanges().catch(session.handleError);
  }, [session.documentCommandsRef, session.handleError]);
  useEffect(() => {
    if (!watchedDirectory) return;
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const scheduleCheck = () => {
      if (!active || timeout !== undefined) return;
      timeout = setTimeout(() => {
        timeout = undefined;
        checkDocument();
      }, 100);
    };
    const subscription = ownRegistration(watch(watchedDirectory, scheduleCheck, { recursive: true }).then(registration => {
      // The initial read may have finished before the watch started.
      scheduleCheck();
      return registration;
    }), session.handleError);
    return () => {
      active = false;
      clearTimeout(timeout);
      void subscription.remove().catch(session.handleError);
    };
  }, [checkDocument, session.handleError, watchedDirectory]);

  return null;
}

type MarkdownEditorSessionContentProps = {
  estimatedListSize: MarkdownDocumentProps["estimatedListSize"];
  autosaveEnabled: boolean;
  focused: boolean;
  backgroundStyle: { backgroundColor: string };
  dangerColor: string;
  foregroundColor: string;
  formattingToolbarMode: MarkdownFormattingToolbarMode;
  isLinkPopoverOpen: boolean;
  markdownLayout: MarkdownDocumentProps["markdownLayout"];
  markdownStyle: MarkdownDocumentProps["markdownStyle"];
  onApplyLink: (url: string) => void;
  onCancelLink: () => void;
  onInsertLink: () => void;
  onLinkFocusChange: (focused: boolean) => void;
  onLinkPress: NonNullable<MarkdownDocumentProps["onLinkPress"]>;
  pluginReview: MarkdownPluginReview;
  preserveAssistantFocus: boolean;
  renderSelectionToolbar: NonNullable<MarkdownDocumentProps["renderSelectionToolbar"]>;
  session: MarkdownDocumentSession;
  theme: MarkdownDocumentProps["theme"];
};

function MarkdownEditorSessionContent({
  estimatedListSize,
  autosaveEnabled,
  focused,
  backgroundStyle,
  dangerColor,
  foregroundColor,
  formattingToolbarMode,
  isLinkPopoverOpen,
  markdownLayout,
  markdownStyle,
  onApplyLink,
  onCancelLink,
  onInsertLink,
  onLinkFocusChange,
  onLinkPress,
  pluginReview,
  preserveAssistantFocus,
  renderSelectionToolbar,
  session,
  theme,
}: MarkdownEditorSessionContentProps) {
  const filename = useValue(session.sessionState$.filename);
  const documentSource = useValue(session.sessionState$.documentSource);
  const isDraft = documentSource === "draft";

  if (!filename) {
    return null;
  }

  return (
    <View style={[styles.root, backgroundStyle]}>
      <MarkdownConflictBanner color={foregroundColor} session={session} />
      <MarkdownSessionError color={dangerColor} session={session} />
      {formattingToolbarMode === "top" ? (
        <MarkdownFormattingToolbar commandsRef={session.documentCommandsRef} onInsertLink={onInsertLink} onRunPluginCommand={pluginReview.run} />
      ) : null}
      {formattingToolbarMode === "bottom" ? null : <MarkdownPluginReviewBar review={pluginReview} />}
      <View style={styles.documentFrame}>
        <MarkdownDocumentSurface
          estimatedListSize={estimatedListSize}
          linkPopoverOpen={isLinkPopoverOpen}
          preserveEditingOnBlur={isLinkPopoverOpen || preserveAssistantFocus}
          autosaveEnabled={autosaveEnabled}
          backgroundStyle={backgroundStyle}
          dangerColor={dangerColor}
          filename={filename}
          focused={focused}
          foregroundColor={foregroundColor}
          isDraft={isDraft}
          markdownLayout={markdownLayout}
          markdownStyle={markdownStyle}
          onLinkPress={onLinkPress}
          renderSelectionToolbar={renderSelectionToolbar}
          session={session}
          selectionToolbarEnabled={formattingToolbarMode === "selection"}
          theme={theme}
        />
        {isLinkPopoverOpen ? (
          <MarkdownLinkPopover
            onCancel={onCancelLink}
            onFocusChange={onLinkFocusChange}
            onSubmit={onApplyLink}
          />
        ) : null}
      </View>
      {formattingToolbarMode === "bottom" ? (
        <>
          <MarkdownPluginReviewBar review={pluginReview} />
          <MarkdownFormattingToolbar
            commandsRef={session.documentCommandsRef}
            onInsertLink={onInsertLink}
            onRunPluginCommand={pluginReview.run}
            placement="bottom"
            style={styles.bottomToolbar}
          />
        </>
      ) : null}
    </View>
  );
}

function MarkdownConflictBanner({ color, session }: { color: string; session: MarkdownDocumentSession }) {
  const conflict = useValue(session.sessionState$.conflict);
  const saving = useValue(() => session.sessionState$.saveState.get() === "saving");
  if (!conflict) return null;
  return (
    <View className="gap-2 border-b border-amber-500 px-4 py-3" accessibilityRole="alert">
      <Text style={{ color }}>
        {conflict === "missing" ? "This file was removed from disk." : "This file changed on disk."}
        {" Your local version is preserved. Autosave is paused."}
      </Text>
      <View className="flex-row flex-wrap gap-4">
        {conflict !== "missing" && (
          <Pressable accessibilityRole="button" disabled={saving} onPress={session.useDiskVersion}>
            <Text style={{ color }}>Use disk</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" disabled={saving} onPress={session.overwriteWithLocal}>
          <Text style={{ color }}>Overwrite with local</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={saving} onPress={() => session.saveCurrentDocumentAs(true)}>
          <Text style={{ color }}>Save local separately</Text>
        </Pressable>
      </View>
    </View>
  );
}

function MarkdownSessionError({
  color,
  session,
}: {
  color: string;
  session: MarkdownDocumentSession;
}) {
  const lastError = useValue(session.sessionState$.lastError);

  if (!lastError) {
    return null;
  }

  return <Text style={[styles.error, { color }]}>{lastError}</Text>;
}

type MarkdownDocumentSurfaceProps = {
  estimatedListSize: MarkdownDocumentProps["estimatedListSize"];
  linkPopoverOpen: boolean;
  preserveEditingOnBlur: boolean;
  autosaveEnabled: boolean;
  backgroundStyle: { backgroundColor: string };
  dangerColor: string;
  filename: string;
  focused: boolean;
  foregroundColor: string;
  isDraft: boolean;
  markdownLayout: MarkdownDocumentProps["markdownLayout"];
  markdownStyle: MarkdownDocumentProps["markdownStyle"];
  onLinkPress: NonNullable<MarkdownDocumentProps["onLinkPress"]>;
  renderSelectionToolbar: NonNullable<MarkdownDocumentProps["renderSelectionToolbar"]>;
  selectionToolbarEnabled: boolean;
  session: MarkdownDocumentSession;
  theme: MarkdownDocumentProps["theme"];
};

const markdownFlags = { hardSoftBreaks: true, wikilinks: true };

const MarkdownDocumentSurface = memo(function MarkdownDocumentSurface({
  estimatedListSize,
  linkPopoverOpen,
  preserveEditingOnBlur,
  autosaveEnabled,
  backgroundStyle,
  dangerColor,
  filename,
  focused,
  foregroundColor,
  isDraft,
  markdownLayout,
  markdownStyle,
  onLinkPress,
  renderSelectionToolbar,
  selectionToolbarEnabled,
  session,
  theme,
}: MarkdownDocumentSurfaceProps) {
  const documentStyle = useMemo(() => [styles.document, backgroundStyle], [backgroundStyle]);
  const settleStartup = useContext(SettleStartupDocument);
  const savePolicy = useMemo(
    () => ({ autosave: !isDraft && autosaveEnabled }),
    [autosaveEnabled, isDraft],
  );
  const {
    fontSize: h1FontSize,
    lineHeight: h1LineHeight,
    fontWeight: h1FontWeight,
    marginBottom: h1StyleMarginBottom,
  } = markdownStyle?.h1 ?? {};
  const renderScrollHeader = useCallback(() => (
    <MarkdownDocumentTitle
      key={filename}
      filename={filename}
      foregroundColor={foregroundColor}
      dangerColor={dangerColor}
      h1FontSize={h1FontSize}
      h1LineHeight={h1LineHeight}
      h1FontWeight={h1FontWeight}
      h1MarginBottom={(h1StyleMarginBottom ?? 0) + Math.max(16, markdownLayout?.blockSpacing?.heading?.[1]?.marginBottom ?? 0)}
      inScrollContent
      layout={markdownLayout}
      session={session}
    />
  ), [dangerColor, filename, foregroundColor, h1FontSize, h1LineHeight, h1FontWeight, h1StyleMarginBottom, markdownLayout, session]);

  return (
    <View pointerEvents={linkPopoverOpen ? "none" : "auto"} style={styles.document} testID="markdown-document-input-surface">
      <MarkdownDocument
        estimatedListSize={estimatedListSize}
        freezeSelection={linkPopoverOpen}
        preserveEditingOnBlur={preserveEditingOnBlur}
        adapter={nativeMarkdownDocumentAdapter}
        commandsRef={session.documentCommandsRef}
        filename={filename}
        shareFile
        markdownLayout={markdownLayout}
        markdownStyle={markdownStyle}
        md4cFlags={markdownFlags}
        onLinkPress={onLinkPress}
        onCommandStateChange={session.setCommandState}
        onDirtyChange={session.setIsDirty}
        onError={session.handleError}
        onLoadError={error => {
          settleStartup(filename);
          session.handleDocumentLoadError(error);
        }}
        onLoaded={({ filename: loadedFilename, sourceSize }) => {
          // The loaded name is the resolved path, which differs from the pane's for a symlinked file.
          settleStartup(filename);
          session.handleDocumentLoaded(loadedFilename);
          // A preloaded document loads as it mounts, before its commands are attached.
          if (sourceSize === 0 && focused) queueMicrotask(() => session.documentCommandsRef.current?.focusFirstBlock());
        }}
        onFileRenamed={session.handleDocumentRenamed}
        onConflictChange={session.setConflict}
        onSaveStateChange={session.setSaveState}
        renderScrollHeader={renderScrollHeader}
        renderSelectionToolbar={renderSelectionToolbar}
        savePolicy={savePolicy}
        selectionToolbarEnabled={selectionToolbarEnabled}
        style={documentStyle}
        theme={theme}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  assistantDock: { overflow: "hidden" },
  hiddenTab: {
    display: "none",
  },
  idlePane: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  document: {
    flex: 1,
  },
  documentFrame: {
    flex: 1,
    position: "relative",
  },
  bottomToolbar: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    zIndex: 1,
  },
  error: {
    fontSize: 13,
    paddingHorizontal: 24,
    paddingVertical: 8,
    textAlign: "center",
  },
  root: {
    flex: 1,
    position: "relative",
  },
  row: {
    flex: 1,
    flexDirection: "row",
  },
});

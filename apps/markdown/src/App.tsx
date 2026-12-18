import {
  useDocumentAppController,
  type DocumentAppController,
} from "@legendapp/spark/app/documents";
import { addAppListener, finishWindowRestoration, getAppContext } from "@legendapp/spark/app";
import { checkForUpdates } from "@legendapp/spark/updates";
import type { MenuAction } from "@legendapp/spark/menus";
import { useObservable, useValue } from "@legendapp/state/react";
import { withMenuState } from "@legend-apps/runtime-utils";
import { createWorkspaceMenuHandlers, getLastFocusedDocumentWindowId, isDocumentWindowFocused, useFocusedDocumentWindowId } from "@legend-apps/workspace";
import { closeWindow, listWindows, showWindow } from "@legendapp/spark/windows";
import { markdownPaneMenuItems } from "./useMarkdownMenus";
import { useEffect, useState } from "react";
import { editorWindowIdentifier, markdownMenuOwnerId, settingsWindowIdentifier } from "./appConstants";
import {
  dispatchMarkdownEditorMenuAction,
  clearPendingMarkdownDocuments,
  openMarkdownDocumentInWindow,
} from "./markdownEditorActions";
import { chooseMarkdownFileOrFolder, getLaunchMarkdownFile, isMarkdownPath, newMarkdownDocumentLaunchArgument, shouldLaunchNewMarkdownDocument } from "./markdownFiles";
import { getMarkdownE2ERunFromLaunchArguments } from "./MarkdownE2ERunner";
import { allowedWithoutEditorFocus, getMarkdownMenuConfig, markdownMenuState$, markdownNativeTextFocused$, withNativeTextEditCommands } from "./markdownMenus";
import { getMarkdownPluginCommands, useMarkdownPluginCommands } from "./markdownPluginHost";
import { personalPlugins } from "./markdownPersonalPlugins";
import { applyMarkdownThemeSetting, toggleMarkdownBacklinksOpenSetting } from "./markdownSettings";
import { deferRestoredSidebar, isMarkdownEditorWindowId, preloadMarkdownWindow, readMarkdownWindowSession, stageMarkdownWindowSession, unadoptedMarkdownWindows, type MarkdownWindowSession } from "./markdownWindowSession";
import { unregisterMarkdownWindowQuitGuard, useMarkdownAppExit, whileOpeningMarkdownEditors } from "./useMarkdownDocumentEvents";
import { loadMarkdownUserThemesSync } from "./userThemes";
import {
  openMarkdownEditorWindow,
  openMarkdownFolder,
  openMarkdownSettingsWindow,
  registerMarkdownWindows,
} from "./markdownWindows";

loadMarkdownUserThemesSync();
registerMarkdownWindows();

type MenuHandlers = Record<string, (action: MenuAction) => unknown>;

type MarkdownAppProps = {
  launchArguments?: string[];
};

function reportMarkdownAppControllerError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[MarkdownAppController] ${message}`);
}

async function openMarkdownEditorForSelection(controller: DocumentAppController) {
  const selection = await chooseMarkdownFileOrFolder();
  if (!selection) return;
  if (selection.kind === "folder") await openMarkdownFolder(selection.path);
  else await openMarkdownEditorWindow({ files: [selection.path] });
  controller.setDocumentWindowOpen(true);
}

async function openNewMarkdownEditorWindow(controller: DocumentAppController) {
  await openMarkdownEditorWindow({ launchArguments: [newMarkdownDocumentLaunchArgument] });
  controller.setDocumentWindowOpen(true);
}

function dispatchFocusedEditorMenuAction(action: MenuAction) {
  return isDocumentWindowFocused() && dispatchMarkdownEditorMenuAction(action);
}

function dispatchDocumentTextEditCommand(action: MenuAction) {
  if (!markdownNativeTextFocused$.peek()) dispatchMarkdownEditorMenuAction(action);
}

function createMarkdownMenuHandlers(controller: DocumentAppController): MenuHandlers {
  const workspaceHandlers = createWorkspaceMenuHandlers(async (props) => {
    await openMarkdownEditorWindow(props);
    controller.setDocumentWindowOpen(true);
  }, reportMarkdownAppControllerError);
  return {
    ...workspaceHandlers,
    ...Object.fromEntries([...getMarkdownPluginCommands(), ...personalPlugins.getCommands()].map(({ id }) => [id, dispatchMarkdownEditorMenuAction])),
    addFolder: dispatchMarkdownEditorMenuAction,
    assistant: dispatchMarkdownEditorMenuAction,
    toggleSidebar: dispatchMarkdownEditorMenuAction,
    toggleBacklinks: toggleMarkdownBacklinksOpenSetting,
    newTab: dispatchMarkdownEditorMenuAction,
    newFile: (action: MenuAction) => {
      if (!dispatchFocusedEditorMenuAction(action)) {
        openNewMarkdownEditorWindow(controller)
          .catch(reportMarkdownAppControllerError);
      }
    },
    open: (action: MenuAction) => {
      if (!dispatchFocusedEditorMenuAction(action)) {
        openMarkdownEditorForSelection(controller)
          .catch(reportMarkdownAppControllerError);
      }
    },
    checkForUpdates: () => checkForUpdates().catch(reportMarkdownAppControllerError),
    settings: (action: MenuAction) => {
      if (!dispatchFocusedEditorMenuAction(action)) {
        openMarkdownSettingsWindow().catch(reportMarkdownAppControllerError);
      }
    },
    save: dispatchMarkdownEditorMenuAction,
    saveAs: dispatchMarkdownEditorMenuAction,
    saveWorkspace: dispatchMarkdownEditorMenuAction,
    undo: dispatchDocumentTextEditCommand,
    redo: dispatchDocumentTextEditCommand,
    selectAll: dispatchDocumentTextEditCommand,
    find: dispatchMarkdownEditorMenuAction,
    searchAllFiles: dispatchMarkdownEditorMenuAction,
    findNext: dispatchMarkdownEditorMenuAction,
    findPrevious: dispatchMarkdownEditorMenuAction,
    bold: dispatchMarkdownEditorMenuAction,
    italic: dispatchMarkdownEditorMenuAction,
    underline: dispatchMarkdownEditorMenuAction,
    strikethrough: dispatchMarkdownEditorMenuAction,
    spoiler: dispatchMarkdownEditorMenuAction,
    link: dispatchMarkdownEditorMenuAction,
    increaseFontSize: dispatchMarkdownEditorMenuAction,
    decreaseFontSize: dispatchMarkdownEditorMenuAction,
    resetFontSize: dispatchMarkdownEditorMenuAction,
    // ⌘W closes an editor's tab; any other key window, such as Settings, still just closes.
    closeTab: (action: MenuAction) => {
      if (!dispatchFocusedEditorMenuAction(action)) {
        closeWindow(settingsWindowIdentifier).catch(reportMarkdownAppControllerError);
      }
    },
    ...Object.fromEntries(markdownPaneMenuItems.filter(id => id !== "closeTab").map(id => [id, dispatchMarkdownEditorMenuAction])),
  };
}

async function findOpenEditor(preferredId?: string) {
  const editors = (await listWindows()).filter(window => isMarkdownEditorWindowId(window.id));
  const lastFocused = getLastFocusedDocumentWindowId();
  return editors.find(window => window.focused) ?? editors.find(window => window.id === lastFocused)
    ?? editors.find(window => window.id === preferredId) ?? editors[0];
}

/** Shows an open editor and returns its ID. If the chosen editor closes before it shows, another one stands in. */
async function showOpenEditor(preferredId?: string) {
  for (let editor = await findOpenEditor(preferredId); editor; editor = await findOpenEditor(preferredId)) {
    const { id } = editor;
    try {
      await showWindow(id);
      return id;
    } catch (error) {
      if ((await listWindows()).some(window => window.id === id)) throw error;
    }
  }
}

function createMarkdownStartup() {
  let initialOpen: Promise<void> | undefined;
  const startupFiles = new Set<string>();
  let openRequests = Promise.resolve();
  let persistSession = false;
  let releaseSidebar: (() => void) | undefined;

  function finishSidebar() {
    releaseSidebar?.();
    releaseSidebar = undefined;
  }

  function afterInitialOpen(action: () => Promise<void>) {
    const request = openRequests.then(() => initialOpen).then(action);
    openRequests = request.catch(() => {});
    return request;
  }

  async function restore(launchArguments: string[] | undefined) {
    applyMarkdownThemeSetting();
    const { launch } = await getAppContext();
    try { personalPlugins.initialize({ safeMode: !!launch.safeMode, primary: launch.instance === "primary" }); }
    catch (error) { reportMarkdownAppControllerError(error); }
    const restoresSession = !launch.safeMode && launch.instance === "primary" && !getMarkdownE2ERunFromLaunchArguments(launchArguments);
    const launchFile = getLaunchMarkdownFile(launchArguments);
    const files = [...new Set([...(launchFile ? [launchFile] : []), ...startupFiles])];
    startupFiles.clear();
    let restoredFocusedId: string | undefined;
    try {
      if (!(await findOpenEditor()) && restoresSession) {
        // The session lists the focused window last. It opens first; the rest open behind it in saved order.
        // Sessions stay unadopted until their window opens, so a window opened meanwhile cannot take their IDs.
        const sessions = readMarkdownWindowSession();
        sessions.forEach(preloadMarkdownWindow);
        const focused = sessions.pop();
        if (focused) sessions.unshift(focused);
        for (const session of sessions) unadoptedMarkdownWindows.set(session.id, session);
        for (const session of sessions) {
          // A slow secondary window must never delay the focused window's files.
          finishSidebar();
          if (session.sidebarOpen && session.folders.length) releaseSidebar = deferRestoredSidebar(session.id);
          try {
            await openMarkdownEditorWindow({ windowId: session.id, session }, session === focused ? undefined : focused?.id);
            unadoptedMarkdownWindows.delete(session.id);
          } catch (error) {
            reportMarkdownAppControllerError(error);
          }
        }
        // Show it unless the user closed it or picked another window while the rest opened.
        restoredFocusedId = focused?.id;
      }
      const editorId = shouldLaunchNewMarkdownDocument(launchArguments) ? undefined : await showOpenEditor(restoredFocusedId);
      if (editorId) {
        for (const path of files) openMarkdownDocumentInWindow(editorId, path);
      } else {
        await openMarkdownEditorWindow({ launchArguments, files });
      }
    } finally {
      try {
        await finishWindowRestoration();
      } finally {
        finishSidebar();
      }
    }
    persistSession = restoresSession;
  }

  return {
    finishSidebar,
    async onInitialOpen(launchArguments: string[] | undefined, controller: DocumentAppController) {
      await (initialOpen ??= whileOpeningMarkdownEditors(() => restore(launchArguments)));
      controller.setDocumentWindowOpen(true);
    },
    onOpenDocument(path: string, controller: DocumentAppController) {
      if (!isMarkdownPath(path)) return;
      // Spark replays Finder open requests before it calls onInitialOpen.
      if (!initialOpen) {
        startupFiles.add(path);
        return;
      }
      return afterInitialOpen(async () => {
        const editor = await findOpenEditor();
        if (editor) openMarkdownDocumentInWindow(editor.id, path);
        else await openMarkdownEditorWindow({ files: [path] });
        controller.setDocumentWindowOpen(true);
      });
    },
    onReopenRequested(controller: DocumentAppController) {
      return afterInitialOpen(async () => {
        if (!(await showOpenEditor())) await openMarkdownEditorWindow();
        controller.setDocumentWindowOpen(true);
      });
    },
    async stage(windows: MarkdownWindowSession[], focusedId: string | undefined, drafts: string[]) {
      if (persistSession) {
        const sessions = new Map(unadoptedMarkdownWindows);
        for (const window of windows) sessions.set(window.id, window);
        await stageMarkdownWindowSession([...sessions.values()], focusedId, drafts);
      }
    },
  };
}

export function App({ launchArguments }: MarkdownAppProps) {
  const [startup] = useState(createMarkdownStartup);
  useEffect(() => startup.finishSidebar, [startup]);
  useMarkdownAppExit(reportMarkdownAppControllerError, startup.stage);
  const menuState = useValue(markdownMenuState$);
  const editorFocused = useFocusedDocumentWindowId() !== null;
  const noWindows$ = useObservable(false);
  const noWindows = useValue(noWindows$);
  const nativeTextFocused = useValue(markdownNativeTextFocused$);
  const personalCommands = useValue(personalPlugins.commands$);
  const menus = withMenuState(getMarkdownMenuConfig(useMarkdownPluginCommands(), personalCommands), {
    ...menuState,
    addFolder: { disabled: !editorFocused },
    toggleSidebar: { ...menuState.toggleSidebar, disabled: !editorFocused },
  });
  useDocumentAppController({
    onMenuAction: (action, controller) => {
      if (!isDocumentWindowFocused() && !allowedWithoutEditorFocus(action.itemId, noWindows$.peek())) return;
      createMarkdownMenuHandlers(controller)[action.itemId]?.(action);
    },
    launchArguments,
    menus: !editorFocused || nativeTextFocused ? withNativeTextEditCommands(menus, editorFocused, noWindows) : menus,
    onInitialOpen: startup.onInitialOpen,
    onOpenDocument: startup.onOpenDocument,
    onReopenRequested: startup.onReopenRequested,
    ownerId: markdownMenuOwnerId,
    reportError: reportMarkdownAppControllerError,
    windowId: editorWindowIdentifier,
  });

  useEffect(() => {
    if (editorFocused) {
      noWindows$.set(false);
      return;
    }
    let revision = 0;
    function checkWindows() {
      const current = ++revision;
      listWindows().then(windows => {
        // Spark keeps the hidden main host alive after the last Markdown window closes.
        if (revision === current) noWindows$.set(windows.every(window => window.id === "main"));
      }).catch(reportMarkdownAppControllerError);
    }
    checkWindows();
    const opened = addAppListener("windowOpened", () => {
      revision++;
      noWindows$.set(false);
    });
    const closed = addAppListener("windowClosed", checkWindows);
    return () => {
      revision++;
      opened.remove();
      closed.remove();
    };
  }, [editorFocused, noWindows$]);

  useEffect(() => {
    applyMarkdownThemeSetting();
    const registration = addAppListener("windowClosed", ({ windowId }) => {
      clearPendingMarkdownDocuments(windowId);
      unregisterMarkdownWindowQuitGuard(windowId);
    });
    return () => registration.remove();
  }, []);

  return null;
}

export default App;

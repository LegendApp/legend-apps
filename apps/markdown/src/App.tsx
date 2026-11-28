import {
  openSelectedDocumentPath,
  useDocumentAppController,
  type DocumentAppController,
} from "@legendapp/spark/app/documents";
import type { MenuAction } from "@legendapp/spark/menus";
import { useValue } from "@legendapp/state/react";
import { withMenuState } from "@legend-apps/runtime-utils";
import { createWorkspaceMenuHandlers, isDocumentWindowFocused } from "@legend-apps/workspace";
import { closeWindow } from "@legendapp/spark/windows";
import { markdownPaneMenuItems } from "./useMarkdownMenus";
import { useEffect } from "react";
import { editorWindowIdentifier, markdownFileTypes, markdownMenuOwnerId, settingsWindowIdentifier } from "./appConstants";
import {
  dispatchMarkdownEditorMenuAction,
  getMarkdownEditorRecentDocumentHandler,
} from "./markdownEditorActions";
import { isMarkdownPath, newMarkdownDocumentLaunchArgument } from "./markdownFiles";
import { getMarkdownMenuConfig, markdownMenuState$ } from "./markdownMenus";
import { getMarkdownPluginCommands, useMarkdownPluginCommands } from "./markdownPluginHost";
import { applyMarkdownThemeSetting } from "./markdownSettings";
import { useMarkdownAppExit } from "./useMarkdownDocumentEvents";
import { loadMarkdownUserThemesSync } from "./userThemes";
import {
  openMarkdownEditorWindow,
  openMarkdownSettingsWindow,
  registerMarkdownWindows,
  showMarkdownEditorWindow,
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

async function openMarkdownEditorForSelectedFile(controller: DocumentAppController) {
  const path = await openSelectedDocumentPath({
    allowedFileTypes: markdownFileTypes,
    invalidSelectionMessage: `Choose a Markdown file (${markdownFileTypes.map((type) => `.${type}`).join(", ")}).`,
    isDocumentPath: isMarkdownPath,
  });

  if (path) {
    await openMarkdownEditorWindow({ files: [path] });
    controller.setDocumentWindowOpen(true);
    return true;
  }

  return false;
}

async function openNewMarkdownEditorWindow(controller: DocumentAppController) {
  await openMarkdownEditorWindow({ launchArguments: [newMarkdownDocumentLaunchArgument] });
  controller.setDocumentWindowOpen(true);
}

function createMarkdownMenuHandlers(controller: DocumentAppController): MenuHandlers {
  const workspaceHandlers = createWorkspaceMenuHandlers(async (props) => {
    await openMarkdownEditorWindow(props);
    controller.setDocumentWindowOpen(true);
  }, reportMarkdownAppControllerError);
  return {
    ...workspaceHandlers,
    ...Object.fromEntries(getMarkdownPluginCommands().map(({ id }) => [id, dispatchMarkdownEditorMenuAction])),
    assistant: dispatchMarkdownEditorMenuAction,
    // Without an editor window, Add Folder opens one on the chosen folders.
    addFolder: (action: MenuAction) => {
      if (!dispatchMarkdownEditorMenuAction(action)) workspaceHandlers.openFolder();
    },
    newTab: dispatchMarkdownEditorMenuAction,
    newFolder: dispatchMarkdownEditorMenuAction,
    newFile: (action: MenuAction) => {
      if (!dispatchMarkdownEditorMenuAction(action)) {
        openNewMarkdownEditorWindow(controller)
          .catch(reportMarkdownAppControllerError);
      }
    },
    open: (action: MenuAction) => {
      if (!dispatchMarkdownEditorMenuAction(action)) {
        openMarkdownEditorForSelectedFile(controller)
          .catch(reportMarkdownAppControllerError);
      }
    },
    settings: (action: MenuAction) => {
      if (!dispatchMarkdownEditorMenuAction(action)) {
        openMarkdownSettingsWindow().catch(reportMarkdownAppControllerError);
      }
    },
    save: dispatchMarkdownEditorMenuAction,
    saveAs: dispatchMarkdownEditorMenuAction,
    saveWorkspace: dispatchMarkdownEditorMenuAction,
    revealInFinder: dispatchMarkdownEditorMenuAction,
    undo: dispatchMarkdownEditorMenuAction,
    redo: dispatchMarkdownEditorMenuAction,
    selectAll: dispatchMarkdownEditorMenuAction,
    find: dispatchMarkdownEditorMenuAction,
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
      if (!isDocumentWindowFocused() || !dispatchMarkdownEditorMenuAction(action)) {
        closeWindow(settingsWindowIdentifier).catch(reportMarkdownAppControllerError);
      }
    },
    ...Object.fromEntries(markdownPaneMenuItems.filter(id => id !== "closeTab").map(id => [id, dispatchMarkdownEditorMenuAction])),
  };
}

async function openRecentMarkdownDocument(path: string, controller: DocumentAppController) {
  if (isMarkdownPath(path)) {
    const editorHandler = getMarkdownEditorRecentDocumentHandler();
    if (editorHandler) {
      await editorHandler(path);
    } else {
      await openMarkdownEditorWindow({ files: [path] });
      controller.setDocumentWindowOpen(true);
    }
  }
}

async function openInitialMarkdownEditor(launchArguments: string[] | undefined, controller: DocumentAppController) {
  applyMarkdownThemeSetting();
  console.info("[MarkdownAppController] mounted in hidden host; opening editor window.");
  try {
    await openMarkdownEditorWindow({ launchArguments });
    controller.setDocumentWindowOpen(true);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "E_ALREADY_EXISTS") {
      await showMarkdownEditorWindow();
      controller.setDocumentWindowOpen(true);
      return;
    }
    throw error instanceof Error ? new Error(`Unable to open editor window: ${error.message}`) : error;
  }
}

export function App({ launchArguments }: MarkdownAppProps) {
  useMarkdownAppExit(reportMarkdownAppControllerError);
  const menuState = useValue(markdownMenuState$);
  const menus = withMenuState(getMarkdownMenuConfig(useMarkdownPluginCommands()), menuState);
  useDocumentAppController({
    onMenuAction: (action, controller) => { if (action.type === "action") createMarkdownMenuHandlers(controller)[action.itemId]?.(action); },
    launchArguments,
    menus,
    onInitialOpen: openInitialMarkdownEditor,
    onOpenDocument: openRecentMarkdownDocument,
    ownerId: markdownMenuOwnerId,
    reportError: reportMarkdownAppControllerError,
    windowId: editorWindowIdentifier,
  });

  useEffect(() => {
    applyMarkdownThemeSetting();
  }, []);

  return null;
}

export default App;

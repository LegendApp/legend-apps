import {
  useDocumentAppController,
  type DocumentAppController,
} from "@legendapp/spark/app/documents";
import type { MenuAction } from "@legendapp/spark/menus";
import { closeWindow } from "@legendapp/spark/windows";
import { createWorkspaceMenuHandlers, isDocumentWindowFocused, useFocusedDocumentWindowId } from "@legend-apps/workspace";
import { useValue } from "@legendapp/state/react";
import { useMemo } from "react";
import { useEffect } from "react";
import { codeMenuOwnerId, codeViewerWindowIdentifier } from "./appConstants";
import { installCodeBenchmarkHook } from "./codeBenchmark";
import { getLaunchCodeFile, isCodePath, openCodeFileDialog } from "./codeFiles";
import { closeTabMenuItem, codeMenuConfig, searchProjectFilesMenuItem } from "./codeMenus";
import { focusCodeViewerWindow, openCodeSettingsWindow, openCodeViewerWindow, registerCodeWindows } from "./codeWindows";
import { requestCodeViewerFile, dispatchCodeViewerMenu, codeAutomaticPairs$, codeViewerWindows } from "./codeViewerRequests";

registerCodeWindows();
installCodeBenchmarkHook();

const openingCodeFiles = new Map<string, Promise<void>>();

declare global {
  var __legendCodeBenchmarkOpenFile: ((filePath: string) => Promise<void>) | undefined;
  var __legendCodeBenchmarkCloseFile: (() => Promise<void>) | undefined;
  var __legendCodeBenchmarkGetTokenizedLineCount: (() => number) | undefined;
}

type MenuHandlers = Record<string, (action: MenuAction) => unknown>;

type CodeAppProps = {
  launchArguments?: string[];
};

function reportCodeAppControllerError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[CodeAppController] ${message}`);
}

if (__DEV__) {
  globalThis.__legendCodeBenchmarkCloseFile = async () => {
    await closeWindow(codeViewerWindowIdentifier);
  };
}

async function openCodeFileInViewer(filePath: string) {
  const viewer = requestCodeViewerFile(filePath);
  if (viewer) await focusCodeViewerWindow(viewer.windowId);
  else {
    let opening = openingCodeFiles.get(filePath);
    if (!opening) {
      opening = openCodeViewerWindow({ files: [filePath] }).then(() => {});
      openingCodeFiles.set(filePath, opening);
    }
    try {
      await opening;
    } finally {
      if (openingCodeFiles.get(filePath) === opening) openingCodeFiles.delete(filePath);
    }
  }
}

async function openCodeViewerForSelectedFile(controller: DocumentAppController) {
  const path = await openCodeFileDialog();

  if (path) {
    await openCodeFileInViewer(path);
    controller.setDocumentWindowOpen(true);
    return true;
  }

  return false;
}

function createCodeMenuHandlers(controller: DocumentAppController): MenuHandlers {
  const workspaceHandlers = createWorkspaceMenuHandlers(async (props) => {
    await openCodeViewerWindow(props);
    controller.setDocumentWindowOpen(true);
  }, reportCodeAppControllerError);
  // The focused viewer runs the picker, so a blank window takes the result; without one, a new window does.
  const inViewer = (itemId: "openFolder" | "openWorkspace") => () => {
    if (codeViewerWindows.active()) dispatchCodeViewerMenu(itemId);
    else workspaceHandlers[itemId]();
  };
  return {
    ...workspaceHandlers,
    openFolder: inViewer("openFolder"),
    openWorkspace: inViewer("openWorkspace"),
    // A press that races the native menu update must not reach a viewer behind Settings or a panel.
    closeTab: () => { if (isDocumentWindowFocused()) dispatchCodeViewerMenu("closeTab"); },
    searchProjectFiles: () => { if (isDocumentWindowFocused()) dispatchCodeViewerMenu("searchProjectFiles"); },
    open: () => {
      openCodeViewerForSelectedFile(controller)
        .catch(reportCodeAppControllerError);
    },
    settings: () => {
      openCodeSettingsWindow().catch(reportCodeAppControllerError);
    },
  };
}

async function openRecentCodeDocument(path: string, controller: DocumentAppController) {
  if (isCodePath(path)) {
    await openCodeFileInViewer(path);
    controller.setDocumentWindowOpen(true);
  }
}

async function openInitialCodeViewer(launchArguments: string[] | undefined, controller: DocumentAppController) {
  const launchFile = getLaunchCodeFile(launchArguments);
  try {
    if (launchFile) await openCodeFileInViewer(launchFile);
    else await openCodeViewerWindow({ launchArguments });
  } catch (error) {
    if (!error || typeof error !== "object" || !("code" in error) || error.code !== "E_ALREADY_EXISTS") throw error;
    if (launchFile) requestCodeViewerFile(launchFile);
    await focusCodeViewerWindow();
  }
  controller.setDocumentWindowOpen(true);
}

export function App({ launchArguments }: CodeAppProps) {
  const automaticPairs = useValue(codeAutomaticPairs$);
  const viewerFocused = useFocusedDocumentWindowId() !== null;
  const menus = useMemo(() => codeMenuConfig.map(item => {
    if (item.type !== "submenu") return item;
    const items = item.items.map(child => child.type === "checkbox" && child.id === "automaticPairs" ? { ...child, checked: automaticPairs } : child);
    return { ...item, items: item.id === "file" && viewerFocused ? [...items, closeTabMenuItem, searchProjectFilesMenuItem] : items };
  }), [automaticPairs, viewerFocused]);
  const controllerState = useDocumentAppController({
    onMenuAction: (action, controller) => { if (action.type === "action") { const handler = createCodeMenuHandlers(controller)[action.itemId]; if (handler) handler(action); else dispatchCodeViewerMenu(action.itemId); } },
    launchArguments,
    menus,
    onInitialOpen: openInitialCodeViewer,
    onOpenDocument: openRecentCodeDocument,
    ownerId: codeMenuOwnerId,
    reportError: reportCodeAppControllerError,
    windowId: codeViewerWindowIdentifier,
  });

  const controller = controllerState.status === "ready" ? controllerState.controller : undefined;
  useEffect(() => {
    if (__DEV__ && controller) {
      globalThis.__legendCodeBenchmarkOpenFile = async (filePath: string) => {
        await openCodeFileInViewer(filePath);
        controller.setDocumentWindowOpen(true);
      };
    }

    return () => {
      if (__DEV__ && globalThis.__legendCodeBenchmarkOpenFile) {
        globalThis.__legendCodeBenchmarkOpenFile = undefined;
      }
    };
  }, [controller]);

  return null;
}

export default App;

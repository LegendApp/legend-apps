import { resolveMarkdownDisplayTheme } from "./markdownDisplayTheme";
import { createSettingsWindowOptions } from "@legendapp/spark/ui/settings";
import { createWindowsNavigator, type WindowsConfig } from "@legendapp/spark/windows";
import { listWindows, setWindowOptions, showWindow } from "@legendapp/spark/windows";
import { getLegendDisplayTheme, getLegendDisplayThemeAppearance } from "@legend-apps/theme";
import type { MarkdownSaveState } from "@legend-apps/markdown-document";
import { editorWindowIdentifier, editorWindowModuleName, settingsWindowIdentifier, settingsWindowModuleName, } from "./appConstants";
import { getMarkdownChromeTheme, getMarkdownDisplayThemeSetting, getMarkdownSidebarOpenSetting } from "./markdownSettings";
import { markdownEditorWindowTitle } from "./markdownWindowTitle";
import { isMarkdownEditorWindowId, unadoptedMarkdownWindows, type MarkdownWindowSession } from "./markdownWindowSession";
import { createElement } from "react";
import { loadMarkdownUserThemesSync } from "./userThemes";
import { openOrShowWindow } from "@legend-apps/runtime-utils";
import { createWorkspaceWindowState, openDocumentWindow, type WorkspaceWindowProps } from "@legend-apps/workspace";
import { whileOpeningMarkdownEditors } from "./useMarkdownDocumentEvents";
loadMarkdownUserThemesSync();

export const markdownSidebarWidth = 220;
export const markdownContentMinWidth = 320;

function createMarkdownEditorWindowStyle(appearance?: "dark" | "light") {
    return {
        appearance: appearance ?? getLegendDisplayThemeAppearance(resolveMarkdownDisplayTheme(getMarkdownDisplayThemeSetting())),
        // Clear, so the editor's Liquid Glass chrome shows what is behind the window.
        backgroundColor: "#00000000",

        macos: {
            toolbar: {
                visible: true,
                // The toolbar style sets the native title bar height, which centers the traffic lights.
                style: getMarkdownChromeTheme().titleBarHeight < 44 ? "unifiedCompact" as const : "unified" as const,
            },
            titleBar: {
                contentLayout: "fullSize" as const,
                transparent: true,
                titleVisibility: "hidden" as const
            }
        }
    };
}
function createMarkdownEditorWindowOptions(sidebarOpen = getMarkdownSidebarOpenSetting()) {
    const theme = getLegendDisplayTheme(resolveMarkdownDisplayTheme(getMarkdownDisplayThemeSetting()));
    const editorWindowStyle = createMarkdownEditorWindowStyle();
    return {
        title: "Untitled",
        size: { width: 1180, height: 780 },
        ...editorWindowStyle,
        macos: {
            ...editorWindowStyle.macos,
            restoreOnLaunch: true,
            startupSplitView: {
                appearance: editorWindowStyle.appearance,
                backgroundColor: theme.colors.background,
                sidebarBackgroundColor: theme.colors.surface,
                sidebarWidth: markdownSidebarWidth,
                sidebarMinWidth: 180,
                sidebarCollapsed: !sidebarOpen,
                contentMinWidth: markdownContentMinWidth,
                waitsForReady: true,
            },
        }
    };
}
/** Loads the Settings window and its pages when that window first renders, not when the app registers it. */
function SettingsWindow(props: { initialPage?: string }) {
    const { SettingsWindow: Window } = require("./SettingsWindow") as typeof import("./SettingsWindow");
    return createElement(Window, props);
}
function createMarkdownWindowsNavigator() {
    // Register synchronously after this module has loaded, so editor hooks can
    // import its window operations without an initialization cycle.
    const { MarkdownEditorWindow } = require("./MarkdownEditorWindow") as typeof import("./MarkdownEditorWindow");
    const markdownWindowsConfig = {
        [editorWindowModuleName]: {
            component: MarkdownEditorWindow,
            id: editorWindowIdentifier,
            options: createMarkdownEditorWindowOptions(),
        },
        [settingsWindowModuleName]: {
            component: SettingsWindow,
            id: settingsWindowIdentifier,
            options: createSettingsWindowOptions(),
        },
    } satisfies WindowsConfig;
    return createWindowsNavigator(markdownWindowsConfig);
}
// Fast Refresh can re-evaluate this module while Spark retains its registered window IDs.
const markdownWindowRuntime = globalThis as typeof globalThis & {
    __legendMarkdownWindowsNavigator?: ReturnType<typeof createMarkdownWindowsNavigator>;
};
export function registerMarkdownWindows() {
    return markdownWindowRuntime.__legendMarkdownWindowsNavigator ??= createMarkdownWindowsNavigator();
}
export function openMarkdownSettingsWindow() {
    return openOrShowWindow(settingsWindowIdentifier, () => registerMarkdownWindows().open(settingsWindowModuleName));
}
export type MarkdownEditorWindowProps = WorkspaceWindowProps & {
    launchArguments?: string[];
    session?: MarkdownWindowSession;
    sparkInitialContentSize?: { width: number; height: number };
};
/** Opens a new editor window; the first takes the restorable base ID and later ones are numbered. */
export function openMarkdownEditorWindow(props: MarkdownEditorWindowProps = {}, showBehind?: string) {
    const setting = getMarkdownSidebarOpenSetting();
    const sidebarOpen = props.session?.sidebarOpen ?? props.sidebarOpen ??
        (props.files?.length ? createWorkspaceWindowState(props, setting).sidebarOpen : setting);
    return whileOpeningMarkdownEditors(() =>
        openDocumentWindow(editorWindowIdentifier, props, { ...createMarkdownEditorWindowOptions(sidebarOpen), showBehind }, unadoptedMarkdownWindows));
}
type MarkdownFolderWindow = {
    folders: () => readonly string[];
    isEmpty: () => boolean;
    addFolders: (paths: readonly string[]) => void;
};
const folderWindows = new Map<string, MarkdownFolderWindow>();
export function registerMarkdownFolderWindow(windowId: string, window: MarkdownFolderWindow) {
    folderWindows.set(windowId, window);
    return () => {
        if (folderWindows.get(windowId) === window) folderWindows.delete(windowId);
    };
}

export async function openMarkdownFolder(path: string, sourceWindowId?: string) {
    const windows = (await listWindows()).filter(window => isMarkdownEditorWindowId(window.id));
    const existing = windows.find(window => folderWindows.get(window.id)?.folders().includes(path));
    if (existing) {
        await showWindow(existing.id);
        return;
    }
    const empty = windows.filter(window => folderWindows.get(window.id)?.isEmpty());
    const target = empty.find(window => window.id === sourceWindowId) ?? empty.find(window => window.focused) ?? empty[0];
    if (target) {
        folderWindows.get(target.id)?.addFolders([path]);
        await showWindow(target.id);
    } else await openMarkdownEditorWindow({ folders: [path], sidebarOpen: true });
}

export function setMarkdownEditorWindowOptions({ appearance, filename, isDirty, isUntitledDocument, saveState, windowId, }: {
    appearance: "dark" | "light";
    filename: string;
    isDirty: boolean;
    isUntitledDocument: boolean;
    saveState: MarkdownSaveState;
    windowId: string;
}) {
    return setWindowOptions(windowId, {
        title: markdownEditorWindowTitle({ filename, isDirty, isUntitledDocument, saveState }),
        ...createMarkdownEditorWindowStyle(appearance)
    });
}

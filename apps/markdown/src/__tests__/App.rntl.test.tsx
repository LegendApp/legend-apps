import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { subscribeToOpenRequests } from "@legendapp/spark/app/documents";
import { checkForUpdates } from "@legendapp/spark/updates";
import { createMenu, type MenuUpdate } from "@legendapp/spark/menus";
import { addAppListener, beforeQuit, finishWindowRestoration } from "@legendapp/spark/app";
import { editorWindowIdentifier, settingsWindowIdentifier } from "../appConstants";
import { App } from "../App";
import { registerMarkdownEditorMenuHandlers, registerMarkdownEditorRecentDocumentHandler } from "../markdownEditorActions";
import { markdownMenuConfig, markdownNativeTextFocused$ } from "../markdownMenus";
import { newMarkdownDocumentLaunchArgument } from "../markdownFiles";
import { addWindowListener, closeWindow, listWindows, showWindow } from "@legendapp/spark/windows";
import { trackDocumentWindow } from "@legend-apps/workspace";
import { pendingSidebarRestoration, readMarkdownWindowSession, stageMarkdownWindowSession, unadoptedMarkdownWindows } from "../markdownWindowSession";
import { openMarkdownEditorWindow } from "../markdownWindows";
const mockAddRecentDocumentOpenListener = subscribeToOpenRequests as jest.MockedFunction<typeof subscribeToOpenRequests>;
const mockAddWindowClosedListener = addAppListener as jest.MockedFunction<typeof addAppListener>;
const mockListWindows = jest.mocked(listWindows);
const mockUseNativeMenu = createMenu as jest.MockedFunction<typeof createMenu>;
const mockOpenMarkdownEditorWindow = openMarkdownEditorWindow as jest.MockedFunction<typeof openMarkdownEditorWindow>;
function dispatchCreation(itemId = "newFile") {
    mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId });
}
function openRecent() {
    mockAddRecentDocumentOpenListener.mock.lastCall![0]({ type: "file", id: String(Date.now()), path: "/tmp/recent.md", source: "recent" } as any);
}
function emitWindowClosed(windowId = editorWindowIdentifier) {
    for (const [type, callback] of mockAddWindowClosedListener.mock.calls) {
        if (type === "windowClosed") callback({ type: "windowClosed", windowId });
    }
}
jest.mock("@legendapp/spark/dialogs", () => ({
    openFileDialog: jest.fn(),
}));
jest.mock("@legendapp/spark/menus", () => ({
    createMenu: jest.fn(),
}));
jest.mock("@legendapp/spark-desktop-app/src/open-requests", () => ({ subscribeToOpenRequests: jest.fn() }));
jest.mock("@legendapp/spark/app", () => ({
    addAppListener: jest.fn(() => ({ remove: jest.fn() })),
    finishWindowRestoration: jest.fn(async () => {}),
    getAppContext: jest.fn(async () => ({ launch: { safeMode: null, instance: "primary" } })),
    beforeQuit: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
}));
jest.mock("@legendapp/spark/windows", () => ({
    addWindowListener: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
    closeWindow: jest.fn(async () => {}),
    listWindows: jest.fn(),
    showWindow: jest.fn(async () => {}),
}));
jest.mock("../MarkdownE2ERunner", () => ({ getMarkdownE2ERunFromLaunchArguments: () => null }));
jest.mock("../markdownQuitChanges", () => ({ clearMarkdownQuitChanges: jest.fn(async () => {}) }));
jest.mock("../markdownStorage", () => ({ markdownStorage: { read: jest.fn(), write: jest.fn() } }));
jest.mock("@legend-apps/markdown-document", () => ({ nativeMarkdownDocumentAdapter: { preload: jest.fn() } }));
jest.mock("../markdownWindowSession", () => ({
    ...jest.requireActual("../markdownWindowSession"),
    readMarkdownWindowSession: jest.fn(() => []),
    stageMarkdownWindowSession: jest.fn(),
}));
const mockPluginState = { installed: [] };

jest.mock("../markdownSettings", () => ({
    applyMarkdownThemeSetting: jest.fn(),
    getMarkdownPluginState: () => mockPluginState,
    useMarkdownPluginState: () => mockPluginState,
}));
jest.mock("@legendapp/spark/updates", () => ({ checkForUpdates: jest.fn(async () => {}) }));
jest.mock("../markdownWindows", () => ({
    openMarkdownEditorWindow: jest.fn(async () => undefined),
    openMarkdownSettingsWindow: jest.fn(async () => undefined),
    registerMarkdownWindows: jest.fn(),
}));
jest.mock("../userThemes", () => ({
    loadMarkdownUserThemesSync: jest.fn(),
}));
describe("App markdown shell actions", () => {
    beforeEach(() => {
        unadoptedMarkdownWindows.clear();
        jest.mocked(stageMarkdownWindowSession).mockClear();
        mockAddRecentDocumentOpenListener.mockReset();
        mockAddWindowClosedListener.mockReset();
        mockOpenMarkdownEditorWindow.mockReset();
        mockOpenMarkdownEditorWindow.mockResolvedValue(undefined as any);
        jest.mocked(showWindow).mockReset().mockResolvedValue(undefined);
        mockListWindows.mockReset();
        mockListWindows.mockResolvedValue([]);
        jest.mocked(readMarkdownWindowSession).mockClear();
        jest.mocked(finishWindowRestoration).mockClear();
        mockUseNativeMenu.mockReset();
        mockUseNativeMenu.mockResolvedValue({ id: "markdown", update: jest.fn(async () => {}), remove: jest.fn(async () => {}) });
        mockAddRecentDocumentOpenListener.mockResolvedValue({ remove: jest.fn() });
        mockAddWindowClosedListener.mockReturnValue({ remove: jest.fn() });
    });
    it("routes update checks without a focused document", async () => {
        await render(<App />);
        expect(checkForUpdates).not.toHaveBeenCalled();
        dispatchCreation("checkForUpdates");
        expect(checkForUpdates).toHaveBeenCalledTimes(1);
    });
    it("blocks document shortcuts while Settings has focus and restores them on return", async () => {
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const focusListener = jest.mocked(addWindowListener).mock.lastCall![2];
        const focus = (focused: boolean) => act(async () => focusListener({ focused, windowId: editorWindowIdentifier }));
        const command = jest.fn();
        const ids = ["newFile", "newTab", "save", "bold", "toggleSidebar", "splitRight", "assistant", "selectAll", "closeTab"];
        const unregister = registerMarkdownEditorMenuHandlers(editorWindowIdentifier, Object.fromEntries(ids.map(id => [id, command])), jest.fn());
        const update = jest.fn(async (_options: MenuUpdate) => {});
        mockUseNativeMenu.mockResolvedValue({ id: "markdown", update, remove: jest.fn(async () => {}) });
        const items = () => update.mock.lastCall![0].items.flatMap(menu => menu.items);
        try {
            await render(<App />);
            await waitFor(() => expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1));
            mockListWindows.mockResolvedValue([{ id: editorWindowIdentifier, focused: false }, { id: settingsWindowIdentifier, focused: true }] as any);
            await focus(false);
            await act(async () => [...ids, "newWindow"].forEach(dispatchCreation));
            expect(command).not.toHaveBeenCalled();
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
            expect(closeWindow).toHaveBeenCalledWith(settingsWindowIdentifier);
            expect(items()).toContainEqual(expect.objectContaining({ id: "newFile", disabled: true }));
            expect(items()).toContainEqual(expect.objectContaining({ id: "selectAll", type: "role", disabled: false }));

            await focus(true);
            expect(items()).not.toContainEqual(expect.objectContaining({ id: "newFile", disabled: true }));
            await act(async () => ids.forEach(dispatchCreation));
            expect(command).toHaveBeenCalledTimes(ids.length);
        } finally {
            unregister();
            await act(async () => stopTracking());
        }
    });
    it("reuses an editor window retained across a host reload", async () => {
        mockListWindows.mockResolvedValue([{ id: editorWindowIdentifier, focused: true } as any]);
        await render(<App />);
        await waitFor(() => expect(showWindow).toHaveBeenCalledWith(editorWindowIdentifier));
        expect(mockOpenMarkdownEditorWindow).not.toHaveBeenCalled();
        expect(readMarkdownWindowSession).not.toHaveBeenCalled();
    });
    it("opens a fresh untitled editor window for New File when no editor is registered", async () => {
        await render(<App />);
        await waitFor(() => {
            expect(mockUseNativeMenu).toHaveBeenCalled();
        });
        await act(async () => dispatchCreation());
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(2);
        });
        expect(mockOpenMarkdownEditorWindow).toHaveBeenLastCalledWith({ launchArguments: [newMarkdownDocumentLaunchArgument] });
    });
    it("blocks New File immediately when Settings opens after the last window closed", async () => {
        await render(<App />);
        await act(async () => emitWindowClosed());
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        await act(async () => {
            for (const [type, callback] of mockAddWindowClosedListener.mock.calls) {
                if (type === "windowOpened") callback({ type, windowId: settingsWindowIdentifier });
            }
            dispatchCreation();
        });
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
    });
    it("folds an OS replay of the launch file into one initial editor", async () => {
        mockAddRecentDocumentOpenListener.mockImplementationOnce(async emit => {
            emit({ type: "file", id: "initial", path: "/tmp/recent.md" });
            return { remove: jest.fn() };
        });
        // A command-line path need not be standardized like the replayed one.
        const launchArguments = ["/tmp/folder/../recent.md"];
        await render(<App launchArguments={launchArguments} />);
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalled());
        expect(mockOpenMarkdownEditorWindow.mock.calls).toEqual([[{ launchArguments, files: ["/tmp/recent.md"] }]]);
    });
    /** Lists the windows that opened as native windows, the first one key, and rejects showing any other. */
    function trackOpenedWindows() {
        const opened: { id: string, focused: boolean }[] = [];
        mockOpenMarkdownEditorWindow.mockImplementation(async props => {
            if (props?.windowId) opened.push({ id: props.windowId, focused: opened.length === 0 });
            return undefined as any;
        });
        mockListWindows.mockImplementation(async () => opened.map(window => ({ ...window })) as any);
        jest.mocked(showWindow).mockImplementation(async id => {
            if (!opened.some(window => window.id === id)) throw new Error("E_NOT_FOUND");
        });
        return opened;
    }
    it.each(["finish", "unmount", "error"])("releases restored sidebar rows on %s", async reason => {
        const session = { id: editorWindowIdentifier, layout: null, files: ["/team/a.md"], folders: ["/team"], sidebarOpen: true, workspacePath: null };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([session]);
        trackOpenedWindows();
        let finish!: () => void;
        const report = jest.spyOn(console, "error").mockImplementation(() => {});
        jest.mocked(finishWindowRestoration).mockImplementationOnce(() => new Promise<void>((resolve, reject) => {
            finish = reason === "error" ? () => reject(new Error("restoration failed")) : resolve;
        }));
        const view = await render(<App />);
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
        const ready = pendingSidebarRestoration(session.id);
        expect(ready).toBeDefined();
        if (reason === "unmount") await view.unmount();
        else finish();
        await ready;
        expect(pendingSidebarRestoration(session.id)).toBeUndefined();
        if (reason === "unmount") finish();
        if (reason === "error") await waitFor(() => expect(report).toHaveBeenCalledWith("[MarkdownAppController] restoration failed"));
        report.mockRestore();
    });
    it("adopts the focused session first, then the rest behind it, before routing a launch file and a live reopen", async () => {
        const first = { id: "markdown-editor-2", layout: null, files: [], folders: ["/team"], sidebarOpen: true, workspacePath: null };
        const second = { ...first, id: "markdown-editor-4", folders: [], sidebarOpen: false };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([first, second]);
        const opened = trackOpenedWindows();
        await render(<App launchArguments={["/tmp/requested.md"]} />);
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
        expect(mockOpenMarkdownEditorWindow.mock.calls).toEqual([
            [{ windowId: second.id, session: second }, undefined], [{ windowId: first.id, session: first }, second.id],
        ]);
        const opener = jest.fn();
        const unregister = registerMarkdownEditorRecentDocumentHandler(second.id, opener);
        expect(opener).toHaveBeenCalledWith("/tmp/requested.md");
        // Dock reopen after both intentional closes opens a fresh editor without reading saved windows again.
        opened.length = 0;
        for (const [type, callback] of mockAddWindowClosedListener.mock.calls) {
            if (type === "reopen") await act(async () => callback({ type: "reopen", hasVisibleWindows: false, mainWindowWasVisible: false }));
        }
        await waitFor(() => expect(mockOpenMarkdownEditorWindow).toHaveBeenLastCalledWith());
        expect(readMarkdownWindowSession).toHaveBeenCalledTimes(1);
        unregister();
    });
    it("retains a failed adoption through the next quit", async () => {
        const failed = { id: editorWindowIdentifier, layout: null, files: ["/tmp/pending.md"], folders: [], sidebarOpen: false, workspacePath: null };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([failed]);
        mockOpenMarkdownEditorWindow.mockRejectedValueOnce(new Error("adoption failed"));
        const error = jest.spyOn(console, "error").mockImplementation(() => {});
        const view = await render(<App />);
        try {
            await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
            expect(await jest.mocked(beforeQuit).mock.lastCall![0]()).toBe(true);
            expect(stageMarkdownWindowSession).toHaveBeenCalledWith([failed], undefined, []);
        } finally {
            await view.unmount();
            error.mockRestore();
        }
    });
    it("shows a remaining window and keeps saving when the focused window closes while the rest open", async () => {
        const behind = { id: "markdown-editor-2", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: editorWindowIdentifier };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        const opened = trackOpenedWindows();
        const openBehind = mockOpenMarkdownEditorWindow.getMockImplementation()!;
        mockOpenMarkdownEditorWindow.mockImplementationOnce(openBehind).mockImplementationOnce(async (...args) => {
            opened.length = 0;
            return openBehind(...args);
        });
        const view = await render(<App />);
        try {
            await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
            expect(showWindow).toHaveBeenLastCalledWith(behind.id);
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(2);
            // Mounted windows register quit guards; these mocked ones do not, so quit with none listed.
            mockListWindows.mockResolvedValue([]);
            expect(await jest.mocked(beforeQuit).mock.lastCall![0]()).toBe(true);
            expect(stageMarkdownWindowSession).toHaveBeenCalled();
        } finally {
            await view.unmount();
        }
    });
    it("leaves focus on a restored window the user picked while the rest opened", async () => {
        const behind = { id: "markdown-editor-2", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: editorWindowIdentifier };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        const opened = trackOpenedWindows();
        const openWindow = mockOpenMarkdownEditorWindow.getMockImplementation()!;
        mockOpenMarkdownEditorWindow.mockImplementationOnce(openWindow).mockImplementationOnce(async (...args) => {
            const result = await openWindow(...args);
            opened.forEach(window => { window.focused = window.id === behind.id; });
            return result;
        });
        await render(<App />);
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
        expect(showWindow).toHaveBeenLastCalledWith(behind.id);
    });
    it("shows the remaining windows when the focused window fails to open", async () => {
        const behind = { id: "markdown-editor-2", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: editorWindowIdentifier };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        trackOpenedWindows();
        mockOpenMarkdownEditorWindow.mockRejectedValueOnce(new Error("adoption failed"));
        const error = jest.spyOn(console, "error").mockImplementation(() => {});
        const view = await render(<App />);
        try {
            await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
            expect(showWindow).toHaveBeenLastCalledWith(behind.id);
            mockListWindows.mockResolvedValue([]);
            expect(await jest.mocked(beforeQuit).mock.lastCall![0]()).toBe(true);
            expect(stageMarkdownWindowSession).toHaveBeenCalledWith([focused], undefined, []);
        } finally {
            await view.unmount();
            error.mockRestore();
        }
    });
    it("shows the restored focused window when the app is inactive and that window has not mounted", async () => {
        const behind = { id: "markdown-editor-8", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: "markdown-editor-9" };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        const opened = trackOpenedWindows();
        // No window is key while the app is inactive, and the window list can start with the one behind.
        mockListWindows.mockImplementation(async () => opened.map(window => ({ ...window, focused: false })).reverse() as any);
        await render(<App />);
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
        expect(showWindow).toHaveBeenLastCalledWith(focused.id);
    });
    it("shows another window and keeps saving when the chosen window closes before it shows", async () => {
        const behind = { id: "markdown-editor-2", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: editorWindowIdentifier };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        const opened = trackOpenedWindows();
        const show = jest.mocked(showWindow).getMockImplementation()!;
        jest.mocked(showWindow).mockImplementationOnce(async id => {
            opened.splice(opened.findIndex(window => window.id === id), 1);
            return show(id);
        });
        const view = await render(<App />);
        try {
            await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
            expect(showWindow).toHaveBeenLastCalledWith(behind.id);
            mockListWindows.mockResolvedValue([]);
            expect(await jest.mocked(beforeQuit).mock.lastCall![0]()).toBe(true);
            expect(stageMarkdownWindowSession).toHaveBeenCalled();
        } finally {
            await view.unmount();
        }
    });
    it("reserves the IDs of sessions that have not opened yet", async () => {
        const behind = { id: "markdown-editor-2", layout: null, files: ["/tmp/behind.md"], folders: [], sidebarOpen: false, workspacePath: null };
        const focused = { ...behind, id: editorWindowIdentifier, files: ["/tmp/focused.md"], folders: ["/tmp"], sidebarOpen: true };
        jest.mocked(readMarkdownWindowSession).mockReturnValueOnce([behind, focused]);
        let finishOpening!: () => void;
        mockOpenMarkdownEditorWindow.mockResolvedValueOnce(undefined as any)
            .mockReturnValueOnce(new Promise(resolve => { finishOpening = () => resolve(undefined as any); }));
        await render(<App />);
        await waitFor(() => expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(2));
        expect([...unadoptedMarkdownWindows.keys()]).toEqual([behind.id]);
        expect(pendingSidebarRestoration(focused.id)).toBeUndefined();
        await act(async () => finishOpening());
        await waitFor(() => expect(finishWindowRestoration).toHaveBeenCalledTimes(1));
        expect(unadoptedMarkdownWindows.size).toBe(0);
    });
    it("opens a recent file in a fresh window after the editor closes", async () => {
        const staleRecentHandler = jest.fn(async () => undefined);
        const unregister = registerMarkdownEditorRecentDocumentHandler("markdown-editor", staleRecentHandler);
        await render(<App />);
        await waitFor(() => {
            expect(mockAddRecentDocumentOpenListener).toHaveBeenCalled();
            expect(mockAddWindowClosedListener).toHaveBeenCalled();
        });
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        });
        await act(async () => emitWindowClosed());
        await act(async () => openRecent());
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledWith({ files: ["/tmp/recent.md"] });
        });
        expect(staleRecentHandler).not.toHaveBeenCalled();
        unregister();
    });
    it("keeps the remaining editor's menu and recent-file handlers after the base closes", async () => {
        const save = jest.fn();
        const recent = jest.fn(async () => undefined);
        const stopTracking = trackDocumentWindow("markdown-editor-2");
        const unregisterMenu = registerMarkdownEditorMenuHandlers("markdown-editor-2", { save }, jest.fn());
        const unregisterRecent = registerMarkdownEditorRecentDocumentHandler("markdown-editor-2", recent);
        await render(<App />);
        await waitFor(() => expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1));
        await act(async () => emitWindowClosed());
        mockListWindows.mockResolvedValue([{ id: "markdown-editor-2", focused: true } as any]);
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "save" }));
        await act(async () => openRecent());
        expect(save).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(recent).toHaveBeenCalledWith("/tmp/recent.md"));
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        unregisterMenu();
        unregisterRecent();
        await act(async () => stopTracking());
    });
    it.each([
        ["newTab", "New Tab", "Cmd+t"],
        ["newFile", "New File", "Cmd+n"],
    ])("registers and routes %s to the active editor", async (itemId, label, shortcut) => {
        const editorNew = jest.fn();
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { [itemId]: editorNew }, jest.fn());
        const file = markdownMenuConfig.find(item => item.id === "file");
        expect(file?.type === "submenu" && file.items.find(item => item.type !== "separator" && item.id === itemId))
            .toMatchObject({ label, shortcut });
        await render(<App />);
        await waitFor(() => {
            expect(mockUseNativeMenu).toHaveBeenCalled();
        });
        await act(async () => dispatchCreation(itemId));
        expect(editorNew).toHaveBeenCalledTimes(1);
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        unregister();
        await act(async () => stopTracking());
    });
    it.each([
        ["bold", "Cmd+b"],
        ["italic", "Cmd+i"],
        ["underline", "Cmd+u"],
        ["link", "Cmd+k"],
    ])("registers %s in the main menu and routes its shortcut to the editor", async (itemId, shortcut) => {
        const command = jest.fn();
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { [itemId]: command }, jest.fn());
        const format = markdownMenuConfig.find(item => item.id === "format");
        expect(format?.type === "submenu" && format.items.find(item => item.type !== "separator" && item.id === itemId))
            .toMatchObject({ shortcut });
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId }));
        expect(command).toHaveBeenCalledTimes(1);
        unregister();
        await act(async () => stopTracking());
    });
    it("routes View > Assistant and its shortcut from the native menu to the editor", async () => {
        const assistant = jest.fn();
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { assistant }, jest.fn());
        const view = markdownMenuConfig.find(item => item.id === "view");
        expect(view?.type === "submenu" && view.items.find(item => item.type !== "separator" && item.id === "assistant"))
            .toMatchObject({ shortcut: "Cmd+Shift+a" });
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "assistant" }));
        expect(assistant).toHaveBeenCalledTimes(1);
        unregister();
        await act(async () => stopTracking());
    });
    it("routes the native Select All menu action to the document", async () => {
        const selectAll = jest.fn();
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const unregister = registerMarkdownEditorMenuHandlers(editorWindowIdentifier, { selectAll }, jest.fn());
        const view = await render(<App />);
        try {
            await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
            await act(async () => dispatchCreation("selectAll"));
            expect(selectAll).toHaveBeenCalledTimes(1);
            await act(async () => markdownNativeTextFocused$.set(true));
            await act(async () => dispatchCreation("selectAll"));
            expect(selectAll).toHaveBeenCalledTimes(1);
        } finally {
            await view.unmount();
            markdownNativeTextFocused$.set(false);
            unregister();
            stopTracking();
        }
    });
    it.each(["find", "searchAllFiles", "findNext", "findPrevious"])("routes %s from the menu to the focused document", async (itemId) => {
        const find = jest.fn();
        const stopTracking = trackDocumentWindow(editorWindowIdentifier);
        const unregister = registerMarkdownEditorMenuHandlers(editorWindowIdentifier, { [itemId]: find }, jest.fn());
        const view = await render(<App />);
        try {
            await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
            await act(async () => dispatchCreation(itemId));
            expect(find).toHaveBeenCalledTimes(1);
        } finally {
            await view.unmount();
            unregister();
            stopTracking();
        }
    });
    it("keeps New File disabled until the last window closes, even when only Settings remains", async () => {
        const staleNewHandler = jest.fn();
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { newFile: staleNewHandler }, jest.fn());
        await render(<App />);
        await waitFor(() => {
            expect(mockUseNativeMenu).toHaveBeenCalled();
            expect(mockAddWindowClosedListener).toHaveBeenCalled();
        });
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        });
        mockListWindows.mockResolvedValue([{ id: settingsWindowIdentifier, focused: true }] as any);
        await act(async () => emitWindowClosed());
        await act(async () => dispatchCreation());
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);

        mockListWindows.mockResolvedValue([{ id: "main", visible: false, focused: false }] as any);
        await act(async () => emitWindowClosed(settingsWindowIdentifier));
        await act(async () => dispatchCreation());
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(2);
        });
        expect(mockOpenMarkdownEditorWindow).toHaveBeenLastCalledWith({ launchArguments: [newMarkdownDocumentLaunchArgument] });
        expect(staleNewHandler).not.toHaveBeenCalled();
        unregister();
    });
});

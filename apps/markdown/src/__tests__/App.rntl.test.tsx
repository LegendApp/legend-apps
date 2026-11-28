import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { subscribeToOpenRequests } from "@legendapp/spark/app/documents";
import { createMenu } from "@legendapp/spark/menus";
import { addAppListener } from "@legendapp/spark/app";
import { editorWindowIdentifier } from "../appConstants";
import { App } from "../App";
import { registerMarkdownEditorMenuHandlers, registerMarkdownEditorRecentDocumentHandler } from "../markdownEditorActions";
import { markdownMenuConfig } from "../markdownMenus";
import { newMarkdownDocumentLaunchArgument } from "../markdownFiles";
import { openMarkdownEditorWindow, showMarkdownEditorWindow } from "../markdownWindows";
const mockAddRecentDocumentOpenListener = subscribeToOpenRequests as jest.MockedFunction<typeof subscribeToOpenRequests>;
const mockAddWindowClosedListener = addAppListener as jest.MockedFunction<typeof addAppListener>;
const mockUseNativeMenu = createMenu as jest.MockedFunction<typeof createMenu>;
const mockOpenMarkdownEditorWindow = openMarkdownEditorWindow as jest.MockedFunction<typeof openMarkdownEditorWindow>;
function dispatchCreation(itemId = "newFile") {
    mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId });
}
function openRecent() {
    mockAddRecentDocumentOpenListener.mock.lastCall![0]({ type: "file", id: String(Date.now()), path: "/tmp/recent.md", source: "recent" } as any);
}
function closeEditor() {
    mockAddWindowClosedListener.mock.lastCall![1]({ type: "windowClosed", windowId: editorWindowIdentifier });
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
    beforeQuit: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
}));
const mockPluginState = { installed: [] };

jest.mock("../markdownSettings", () => ({
    applyMarkdownThemeSetting: jest.fn(),
    getMarkdownPluginState: () => mockPluginState,
    useMarkdownPluginState: () => mockPluginState,
}));
jest.mock("../markdownWindows", () => ({
    openMarkdownEditorWindow: jest.fn(async () => undefined),
    openMarkdownSettingsWindow: jest.fn(async () => undefined),
    registerMarkdownWindows: jest.fn(),
    showMarkdownEditorWindow: jest.fn(async () => undefined),
}));
jest.mock("../userThemes", () => ({
    loadMarkdownUserThemesSync: jest.fn(),
}));
describe("App markdown shell actions", () => {
    beforeEach(() => {
        mockAddRecentDocumentOpenListener.mockReset();
        mockAddWindowClosedListener.mockReset();
        mockOpenMarkdownEditorWindow.mockReset();
        mockOpenMarkdownEditorWindow.mockResolvedValue(undefined as any);
        (showMarkdownEditorWindow as jest.Mock).mockClear();
        mockUseNativeMenu.mockReset();
        mockUseNativeMenu.mockResolvedValue({ id: "markdown", update: jest.fn(async () => {}), remove: jest.fn(async () => {}) });
        mockAddRecentDocumentOpenListener.mockResolvedValue({ remove: jest.fn() });
        mockAddWindowClosedListener.mockReturnValue({ remove: jest.fn() });
    });
    it("reuses an editor window retained across a host reload", async () => {
        mockOpenMarkdownEditorWindow.mockRejectedValueOnce({ code: "E_ALREADY_EXISTS" });
        await render(<App />);
        await waitFor(() => expect(showMarkdownEditorWindow).toHaveBeenCalledTimes(1));
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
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
    it("opens a recent file in a fresh editor window when no editor is registered", async () => {
        await render(<App />);
        await waitFor(() => {
            expect(mockAddRecentDocumentOpenListener).toHaveBeenCalled();
        });
        await act(async () => openRecent());
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledWith({ files: ["/tmp/recent.md"] });
        });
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
        await act(async () => { closeEditor(); unregister(); });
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
        const unregisterMenu = registerMarkdownEditorMenuHandlers("markdown-editor-2", { save }, jest.fn());
        const unregisterRecent = registerMarkdownEditorRecentDocumentHandler("markdown-editor-2", recent);
        await render(<App />);
        await waitFor(() => expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1));
        await act(async () => closeEditor());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "save" }));
        await act(async () => openRecent());
        expect(save).toHaveBeenCalledTimes(1);
        expect(recent).toHaveBeenCalledWith("/tmp/recent.md");
        expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(1);
        unregisterMenu();
        unregisterRecent();
    });
    it.each([
        ["newTab", "New Tab", "Cmd+t"],
        ["newFile", "New File", "Cmd+n"],
    ])("registers and routes %s to the active editor", async (itemId, label, shortcut) => {
        const editorNew = jest.fn();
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
    });
    it.each([
        ["bold", "Cmd+b"],
        ["italic", "Cmd+i"],
        ["underline", "Cmd+u"],
        ["link", "Cmd+k"],
    ])("registers %s in the main menu and routes its shortcut to the editor", async (itemId, shortcut) => {
        const command = jest.fn();
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { [itemId]: command }, jest.fn());
        const format = markdownMenuConfig.find(item => item.id === "format");
        expect(format?.type === "submenu" && format.items.find(item => item.type !== "separator" && item.id === itemId))
            .toMatchObject({ shortcut });
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId }));
        expect(command).toHaveBeenCalledTimes(1);
        unregister();
    });
    it("routes View > Assistant and its shortcut from the native menu to the editor", async () => {
        const assistant = jest.fn();
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { assistant }, jest.fn());
        const view = markdownMenuConfig.find(item => item.id === "view");
        expect(view?.type === "submenu" && view.items.find(item => item.type !== "separator" && item.id === "assistant"))
            .toMatchObject({ shortcut: "Cmd+Shift+a" });
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "assistant" }));
        expect(assistant).toHaveBeenCalledTimes(1);
        unregister();
    });
    it("routes the native Select All menu action to the document", async () => {
        const selectAll = jest.fn();
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { selectAll }, jest.fn());
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "selectAll" }));
        expect(selectAll).toHaveBeenCalledTimes(1);
        unregister();
    });
    it("routes the native Find menu action to the document", async () => {
        const find = jest.fn();
        const unregister = registerMarkdownEditorMenuHandlers("markdown-editor", { find }, jest.fn());
        await render(<App />);
        await waitFor(() => expect(mockUseNativeMenu).toHaveBeenCalled());
        await act(async () => mockUseNativeMenu.mock.lastCall![0].onAction?.({ type: "action", itemId: "find" }));
        expect(find).toHaveBeenCalledTimes(1);
        unregister();
    });
    it("opens a fresh untitled window for New File after the editor closes", async () => {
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
        await act(async () => { closeEditor(); unregister(); });
        await act(async () => dispatchCreation());
        await waitFor(() => {
            expect(mockOpenMarkdownEditorWindow).toHaveBeenCalledTimes(2);
        });
        expect(mockOpenMarkdownEditorWindow).toHaveBeenLastCalledWith({ launchArguments: [newMarkdownDocumentLaunchArgument] });
        expect(staleNewHandler).not.toHaveBeenCalled();
        unregister();
    });
});

import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { getLaunchDocumentPath, useWatchedDocumentReload } from "@legendapp/spark/app/documents";
import { noteRecentDocument } from "@legendapp/spark/app/documents";
import { loadCodeFile } from "@legend-apps/syntax-parser";
import { SnapshotDataSource } from "@legend-apps/runtime-utils/src/SnapshotDataSource";
import { VirtualizedFixedDocumentList } from "@legend-apps/virtualized-document";
import { CodeViewerWindow } from "../CodeViewerWindow";
import { useCodeHighlightActiveLineSetting, useCodeSyntaxThemeSetting, useCodeSyntaxHighlightingEnabledSetting } from "../codeSettings";
import { requestCodeViewerFile } from "../codeViewerRequests";
import { getCodeLanguage, getCodeRepresentedUri, getLaunchCodeFile, isCodePath } from "../codeFiles";
import { beforeWindowClose } from "@legendapp/spark/windows";
import { beforeQuit } from "@legendapp/spark/app";
import { dispatchCodeViewerMenu } from "../codeViewerRequests";
import { focusCodeViewerWindow, openCodeViewerWindow } from "../codeWindows";
import { closeWindow } from "@legendapp/spark/windows";
import { chooseFolders, chooseWorkspace } from "../../../../packages/workspace/src/workspaceFiles";
import { setCodeViewerWindowOptions } from "../codeWindows";
import { prepareDocument, cancelPreparedDocument } from "@legend-apps/source-editor";
import { openFileDialog } from "@legendapp/spark/dialogs";
import { WorkspaceSidebar } from "@legend-apps/workspace";
import { WorkspaceFileSearch } from "@legend-apps/workspace/file-search";
import { useRoutedHotkeys, type HotkeyHandlerContext } from "@legendapp/spark/shortcuts/commands";
const mockEditorCommand = jest.fn(async () => true);
jest.mock("@legendapp/spark/app/documents", () => ({
    createDocumentTransitionGuard: jest.requireActual("@legendapp/spark/app/documents").createDocumentTransitionGuard,
    getLaunchDocumentPath: jest.fn(() => null),
    getRecentDocuments: jest.fn(async () => [{ path: "/repo/nested/Makefile" }]),
    getFilename: (path: string) => path.split("/").pop(),
    useWatchedDocumentReload: jest.fn(),
    noteRecentDocument: jest.fn(),
}));
jest.mock("@legend-apps/workspace/file-search", () => ({ WorkspaceFileSearch: () => null }));
jest.mock("@legendapp/spark/dialogs", () => ({ openFileDialog: jest.fn() }));
jest.mock("@legendapp/spark/shortcuts/commands", () => ({ createHotkeyRouter: jest.fn(() => ({})), useRoutedHotkeys: jest.fn() }));
jest.mock("@legendapp/spark/app", () => ({ beforeQuit: jest.fn(async () => ({ remove: async () => {} })) }));
jest.mock("@legendapp/spark/windows", () => ({
    addWindowListener: jest.fn(async () => ({ remove: async () => {} })),
    beforeWindowClose: jest.fn(async () => ({ remove: async () => {} })),
    closeWindow: jest.fn(async () => { }),
}));
jest.mock("@legendapp/spark/ui/split-view", () => {
    const React = require("react");
    return { SidebarSplitView: ({ content, onSidebarCollapsedChange, sidebar, sidebarCollapsed }: Record<string, unknown>) => React.createElement("SplitView", { onSidebarCollapsedChange, sidebarCollapsed }, sidebar, content) };
});
jest.mock("@legend-apps/source-editor", () => {
    const React = require("react");
    return { prepareDocument: jest.fn((path: string) => `prepared:${path}`), cancelPreparedDocument: jest.fn(), SourceDocumentEditor: React.forwardRef((props: object, ref: React.Ref<unknown>) => {
            React.useImperativeHandle(ref, () => ({ command: mockEditorCommand }), []);
            return React.createElement("SourceDocumentEditor", props);
        }) };
});
jest.mock("@legend-apps/source-editor/preload", () => {
    const editor = jest.requireMock("@legend-apps/source-editor");
    return { prepareDocument: editor.prepareDocument, cancelPreparedDocument: editor.cancelPreparedDocument };
});
jest.mock("@legend-apps/source-viewer", () => ({
    SourceDocumentView: () => { throw new Error("The old viewer must not mount"); },
    useSourceDocumentRows: () => { throw new Error("The old tokenization pipeline must not run"); },
}));
jest.mock("@legend-apps/storage", () => ({ createStorage: jest.fn(() => ({})) }));
jest.mock("@legend-apps/syntax-parser", () => ({
    loadCodeFile: jest.fn(),
    getSyntaxLanguageForPath: jest.requireActual("../../../../packages/syntax-parser/src/syntaxAssets").getSyntaxLanguageForPath,
}));
jest.mock("../codeWindows", () => ({ focusCodeViewerWindow: jest.fn(), openCodeViewerWindow: jest.fn(async () => { }), setCodeViewerWindowOptions: jest.fn(async () => { }) }));
jest.mock("../../../../packages/workspace/src/workspaceFiles", () => ({ ...jest.requireActual("../../../../packages/workspace/src/workspaceFiles"), chooseFolders: jest.fn(), chooseWorkspace: jest.fn() }));
jest.mock("../codeSettings", () => ({
    getCodeSidebarOpenSetting: () => true,
    setCodeSidebarOpenSetting: jest.fn(),
    useCodeFontFamilySetting: () => "Menlo",
    useCodeFontSizeSetting: () => 13,
    useCodeHighlightActiveLineSetting: jest.fn(() => true),
    useCodeSyntaxHighlightingEnabledSetting: jest.fn(() => true),
    useCodeSyntaxThemeSetting: jest.fn(() => "dark"),
    useCodeSyntaxTheme: () => ({ appearance: "dark", background: "#000", foreground: "#fff" }),
}));
jest.mock("@legendapp/list/react-native", () => {
    const React = require("react");
    return {
        LegendList: React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
            React.useImperativeHandle(ref, () => ({ getState: () => ({ start: -1, end: -1 }) }), []);
            return React.createElement("List", props);
        }),
    };
});
describe("Code default editor", () => {
    let renderer: ReactTestRenderer;
    // The visible editor belongs to the active tab; inactive tabs stay mounted but hidden.
    const editors = () => renderer.root.findAllByType("SourceDocumentEditor" as never);
    const isVisible = (node: ReturnType<typeof editors>[number]) => {
        for (let parent = node.parent; parent; parent = parent.parent) if (parent.props.style?.opacity === 0) return false;
        return true;
    };
    const editor = () => editors().find(isVisible)!;
    const pressable = (label: string) => renderer.root.find((node) => typeof node.type === "string" && node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
    const openButton = () => pressable("Open File");
    const tabTitles = () => renderer.root.findAll((node) => typeof node.type === "string" && node.props.accessibilityRole === "tab").map((node) => [node.props.accessibilityLabel, node.props.accessibilityState.selected]);
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockEditorCommand.mockReset().mockResolvedValue(true);
        jest.replaceProperty(process, "argv", ["node", "code"]);
        jest.mocked(getLaunchDocumentPath).mockReturnValue(null);
        jest.mocked(useCodeHighlightActiveLineSetting).mockReturnValue(true);
        jest.mocked(useCodeSyntaxThemeSetting).mockReturnValue("dark");
        jest.mocked(useCodeSyntaxHighlightingEnabledSetting).mockReturnValue(true);
    });
    afterEach(async () => {
        if (renderer)
            await act(async () => renderer.unmount());
        jest.useRealTimers();
        jest.restoreAllMocks();
    });
    it("opens directly in the editor without loading or mounting the old viewer", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={[]}/>); });
        expect(renderer.root.findAllByType("Text" as never).map(node => node.props.children)).toContain("Open File");
        expect(openButton().props.accessibilityLabel).toBe("Open File");
        expect(renderer.root.findAllByType("SourceDocumentEditor" as never)).toHaveLength(0);
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        expect(prepareDocument).toHaveBeenCalledTimes(1);
        expect(prepareDocument).toHaveBeenCalledWith("/one.ts");
        expect(editor().props.preparedDocumentId).toBe("prepared:/one.ts");
        expect(editor().props.filePath).toBe("/one.ts");
        expect(editor().props.language).toBe("typescript");
        expect(editor().props.rightAlignLineNumbers).toBe(true);
        expect(editor().props.highlightActiveLine).toBe(true);
        expect(editor().props.syntaxHighlightingEnabled).toBe(true);
        expect(editor().props.syntaxHighlightingMode).toBe("background");
        expect(editor().props.showFileLoadingBanner).toBe(false);
        expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Open File")).toHaveLength(0);
        expect(tabTitles()).toEqual([["one.ts", true]]);
        expect(renderer.root.findByType(WorkspaceSidebar).props.files).toEqual(["/one.ts"]);
        expect(JSON.stringify(renderer.toJSON())).not.toContain("No file open");
        expect(JSON.stringify(renderer.toJSON())).not.toContain("Open scratch editor prototype");
        expect(loadCodeFile).not.toHaveBeenCalled();
        expect(useWatchedDocumentReload).not.toHaveBeenCalled();
        expect(noteRecentDocument).not.toHaveBeenCalled();
        await act(async () => editor().props.onLoad());
        expect(noteRecentDocument).toHaveBeenCalledWith("/one.ts");
    });
    it("keeps gutter alignment when the active line highlight is disabled", async () => {
        jest.mocked(useCodeHighlightActiveLineSetting).mockReturnValue(false);
        await act(async () => { renderer = create(<CodeViewerWindow files={["/sample.txt"]} />); });
        expect(editor().props.rightAlignLineNumbers).toBe(true);
        expect(editor().props.highlightActiveLine).toBe(false);
    });
    it("falls back to the native picker before a root is added, then searches the current roots and opens a tab", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={[]} />); });
        jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: true });
        await act(async () => dispatchCodeViewerMenu("searchProjectFiles"));
        expect(openFileDialog).toHaveBeenCalledWith({ selection: "files" });
        expect(renderer.root.findAllByType(WorkspaceFileSearch)).toHaveLength(0);

        jest.mocked(chooseFolders).mockResolvedValueOnce(["/repo", "/repo/nested", "/other"]);
        await act(async () => dispatchCodeViewerMenu("openFolder"));
        await act(async () => dispatchCodeViewerMenu("searchProjectFiles"));
        const search = () => renderer.root.findByType(WorkspaceFileSearch).props;
        expect(search().folders).toEqual(["/repo", "/repo/nested", "/other"]);
        expect(search().windowId).toBe("code-viewer");
        expect(search().recentPaths).toEqual(["/repo/nested/Makefile"]);
        expect(search().acceptsPath("/repo/nested/Makefile")).toBe(true);
        await act(async () => search().onOpen("/repo/nested/Makefile"));
        expect(editor().props.filePath).toBe("/repo/nested/Makefile");
        expect(renderer.root.findAllByType(WorkspaceFileSearch)).toHaveLength(0);

        await act(async () => dispatchCodeViewerMenu("searchProjectFiles"));
        mockEditorCommand.mockClear();
        await act(async () => search().onDismiss());
        expect(mockEditorCommand).toHaveBeenCalledWith("focus");
        expect(editor().props.filePath).toBe("/repo/nested/Makefile");
    });
    it("opens folders and workspaces into a blank window instead of leaving it behind", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        jest.mocked(chooseFolders).mockResolvedValueOnce([]);
        await act(async () => pressable("Open Folder").props.onPress());
        expect(renderer.root.findByType(WorkspaceSidebar).props.folders).toEqual([]);
        jest.mocked(chooseWorkspace).mockResolvedValueOnce({ folders: ["/saved"], workspacePath: "/w.json" });
        await act(async () => pressable("Open Workspace").props.onPress());
        expect(openCodeViewerWindow).toHaveBeenLastCalledWith({ folders: ["/saved"], workspacePath: "/w.json" });
        expect(closeWindow).toHaveBeenCalledWith("code-viewer");

        jest.mocked(openCodeViewerWindow).mockClear();
        jest.mocked(chooseFolders).mockResolvedValueOnce(["/repo"]);
        await act(async () => pressable("Open Folder").props.onPress());
        expect(renderer.root.findByType(WorkspaceSidebar).props.folders).toEqual(["/repo"]);
        expect(focusCodeViewerWindow).toHaveBeenCalledWith("code-viewer");
        expect(openCodeViewerWindow).not.toHaveBeenCalled();

        // The window now has a folder, so the next choice gets its own window.
        jest.mocked(closeWindow).mockClear();
        jest.mocked(chooseFolders).mockResolvedValueOnce(["/other"]);
        await act(async () => { dispatchCodeViewerMenu("openFolder"); });
        expect(openCodeViewerWindow).toHaveBeenLastCalledWith({ folders: ["/other"] });
        expect(closeWindow).not.toHaveBeenCalled();
    });
    it("keeps a blank window and reports a workspace that cannot be read", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        jest.mocked(chooseWorkspace).mockRejectedValueOnce(new Error("bad workspace"));
        await act(async () => pressable("Open Workspace").props.onPress());
        expect(closeWindow).not.toHaveBeenCalled();
        expect(JSON.stringify(renderer.toJSON())).toContain("bad workspace");
    });
    it("keeps a window that gained a file or closed while a workspace opened", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        let finishOpening!: () => void;
        const slowOpen = () => jest.mocked(openCodeViewerWindow).mockImplementationOnce(() => new Promise(resolve => { finishOpening = () => resolve(undefined as never); }));
        slowOpen();
        jest.mocked(chooseWorkspace).mockResolvedValueOnce({ folders: [], workspacePath: "/w.json" });
        await act(async () => pressable("Open Workspace").props.onPress());
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        await act(async () => finishOpening());
        expect(closeWindow).not.toHaveBeenCalled();
        // The sidebar still lists a closed tab's file, so the window is not blank.
        await act(async () => pressable("Close one.ts").props.onPress({ stopPropagation: () => {} }));
        jest.mocked(chooseFolders).mockResolvedValueOnce(["/repo"]);
        await act(async () => pressable("Open Folder").props.onPress());
        expect(openCodeViewerWindow).toHaveBeenLastCalledWith({ folders: ["/repo"] });
        await act(async () => renderer.unmount());

        await act(async () => { renderer = create(<CodeViewerWindow />); });
        slowOpen();
        jest.mocked(chooseWorkspace).mockResolvedValueOnce({ folders: [], workspacePath: "/w.json" });
        await act(async () => pressable("Open Workspace").props.onPress());
        await act(async () => renderer.unmount());
        await act(async () => finishOpening());
        expect(closeWindow).not.toHaveBeenCalled();
    });
    it("encodes the native document proxy URI", () => {
        expect(getCodeRepresentedUri("/tmp/My #1?.ts")).toBe("file:///tmp/My%20%231%3F.ts");
        expect(getCodeRepresentedUri(null)).toBeNull();
    });
    it("opens launch files directly in the editor", async () => {
        jest.mocked(getLaunchDocumentPath).mockReturnValue("/launch.tsx");
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={["/launch.tsx"]}/>); });
        expect(editor().props.filePath).toBe("/launch.tsx");
        expect(editor().props.language).toBe("tsx");
        expect(loadCodeFile).not.toHaveBeenCalled();
    });
    it.each(["/readme.md", "/data.json", "/script.py", "/notes.txt", "/LICENSE", "/.env", "/custom.unknown"])("accepts text path %s", (path) => {
        expect(isCodePath(path)).toBe(true);
        expect(getLaunchCodeFile(["--debug", path])).toBe(path);
    });
    it("detects supported languages and falls back to plain text", () => {
        const binary = "/Applications/Legend Code.app/Contents/MacOS/Legend Code";
        expect(getLaunchCodeFile([binary, "--syntax-backend=tree-sitter", "/tmp/README"])).toBe("/tmp/README");
        expect(getLaunchCodeFile([binary])).toBeNull();
        expect(getCodeLanguage("/script.py")).toBe("python");
        expect(getCodeLanguage("/data.json")).toBe("json");
        expect(getCodeLanguage("/README.MD")).toBe("markdown");
        expect(getCodeLanguage("/LICENSE")).toBe("");
        expect(getCodeLanguage("/file.unknown")).toBe("");
        expect(getLaunchCodeFile([])).toBeNull();
        expect(isCodePath("--debug")).toBe(false);
        expect(isCodePath("/folder/")).toBe(false);
    });
    it("preserves the buffer on settings changes and same-file requests", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        const mountedEditor = editor();
        jest.mocked(useCodeSyntaxThemeSetting).mockReturnValue("github-light");
        await act(async () => renderer.update(<CodeViewerWindow />));
        expect(editor()).toBe(mountedEditor);
        expect(editor().props.syntaxTheme).toBe("github-light");
        jest.mocked(useCodeSyntaxHighlightingEnabledSetting).mockReturnValue(false);
        await act(async () => renderer.update(<CodeViewerWindow />));
        expect(editor()).toBe(mountedEditor);
        expect(editor().props.syntaxHighlightingEnabled).toBe(false);
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        expect(editor()).toBe(mountedEditor);
        expect(loadCodeFile).not.toHaveBeenCalled();
    });
    it("opens other files as tabs and keeps each editor mounted", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        const first = editor();
        await act(async () => { requestCodeViewerFile("/two.tsx"); });
        expect(editors()).toHaveLength(2);
        expect(editor()).not.toBe(first);
        expect(editor().props.filePath).toBe("/two.tsx");
        expect(editor().props.language).toBe("tsx");
        expect(tabTitles()).toEqual([["one.ts", false], ["two.tsx", true]]);
        expect(mockEditorCommand).toHaveBeenLastCalledWith("focus");
        expect(first.parent!.parent!.props.pointerEvents).toBe("none");
        expect(first.parent!.parent!.props.accessibilityElementsHidden).toBe(true);
        await act(async () => pressable("one.ts").props.onPress());
        expect(editor()).toBe(first);
        expect(mockEditorCommand).toHaveBeenLastCalledWith("focus");
        expect(first.parent!.parent!.props.pointerEvents).toBe("auto");
        expect(first.parent!.parent!.props.accessibilityElementsHidden).toBe(false);
        expect(setCodeViewerWindowOptions).toHaveBeenLastCalledWith(expect.objectContaining({ filePath: "/one.ts", windowId: "code-viewer" }));
    });
    it("keeps launched and later files as tabs without replaying the launch file", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={["/one.ts"]}/>); });
        expect(editor().props.filePath).toBe("/one.ts");
        await act(async () => { requestCodeViewerFile("/two.tsx"); });
        expect(editor().props.filePath).toBe("/two.tsx");
        const second = editor();
        await act(async () => renderer.update(<CodeViewerWindow launchArguments={["/one.ts"]}/>));
        expect(editor()).toBe(second);
        await act(async () => { requestCodeViewerFile("/three.md"); });
        expect(tabTitles()).toEqual([["one.ts", false], ["two.tsx", false], ["three.md", true]]);
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        expect(editor().props.filePath).toBe("/one.ts");
        expect(editors()).toHaveLength(3);
    });
    it("keeps a tab open when closing it is cancelled or saving fails", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        await act(async () => { requestCodeViewerFile("/two.ts"); });
        mockEditorCommand.mockResolvedValueOnce(false);
        await act(async () => pressable("Close two.ts").props.onPress());
        expect(mockEditorCommand).toHaveBeenLastCalledWith("confirmClose");
        expect(editors()).toHaveLength(2);
        mockEditorCommand.mockRejectedValueOnce(new Error("File changed outside the editor"));
        await act(async () => pressable("Close two.ts").props.onPress());
        expect(editors()).toHaveLength(2);
        expect(JSON.stringify(renderer.toJSON())).toContain("File changed outside the editor");
        await act(async () => pressable("Close two.ts").props.onPress());
        expect(editors()).toHaveLength(1);
        expect(editor().props.filePath).toBe("/one.ts");
        await act(async () => pressable("Close one.ts").props.onPress());
        expect(editors()).toHaveLength(0);
        expect(openButton()).toBeDefined();
        expect(closeWindow).not.toHaveBeenCalled();
    });
    it("closes the active tab from File > Close, and the window only when there are no tabs", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(closeWindow).toHaveBeenCalledTimes(1);
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        await act(async () => { requestCodeViewerFile("/two.ts"); });
        mockEditorCommand.mockResolvedValueOnce(false);
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(mockEditorCommand).toHaveBeenLastCalledWith("confirmClose");
        expect(tabTitles()).toEqual([["one.ts", false], ["two.ts", true]]);
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(tabTitles()).toEqual([["one.ts", true]]);
        expect(closeWindow).toHaveBeenCalledTimes(1);
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(tabTitles()).toEqual([]);
        expect(closeWindow).toHaveBeenCalledTimes(1);
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(closeWindow).toHaveBeenLastCalledWith("code-viewer");
        expect(closeWindow).toHaveBeenCalledTimes(2);
    });
    it("decides File > Close from the current tabs before the window rerenders", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        await act(async () => { requestCodeViewerFile("/two.ts"); dispatchCodeViewerMenu("closeTab"); });
        // Neither the window nor the unrendered tab, whose prepared load only its editor releases, is closed.
        expect(closeWindow).not.toHaveBeenCalled();
        expect(tabTitles()).toEqual([["one.ts", false], ["two.ts", true]]);
        await act(async () => dispatchCodeViewerMenu("closeTab"));
        expect(tabTitles()).toEqual([["one.ts", true]]);
    });
    it("routes Command-W to the numbered viewer and absorbs held-key repeats", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow windowId="code-viewer-2" files={["/one.ts", "/two.ts"]}/>); });
        const shortcut = jest.mocked(useRoutedHotkeys).mock.calls.find(([options]) => options.handlers.closeTab)![0];
        expect(shortcut.scope).toEqual({ kind: "window", windowId: "code-viewer-2" });
        expect(shortcut.definitions).toEqual([{ id: "closeTab", title: "Close", defaultBindings: ["Cmd+w"], repeat: true }]);
        const press = (repeated: boolean) => act(async () => { shortcut.handlers.closeTab!({ repeated } as HotkeyHandlerContext); });
        mockEditorCommand.mockResolvedValueOnce(false);
        await press(false);
        expect(mockEditorCommand).toHaveBeenLastCalledWith("confirmClose");
        expect(editors()).toHaveLength(2);
        await press(false);
        expect(editors()).toHaveLength(1);
        await press(true);
        expect(closeWindow).not.toHaveBeenCalled();
        await press(false);
        expect(tabTitles()).toEqual([]);
        expect(closeWindow).not.toHaveBeenCalled();
        await press(false);
        expect(closeWindow).toHaveBeenCalledWith("code-viewer-2");
    });
    it("passes a launch preparation through without starting a duplicate read", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={["/launch.ts"]} preparedDocumentId="launch-token"/>); });
        expect(editor().props.preparedDocumentId).toBe("launch-token");
        expect(prepareDocument).not.toHaveBeenCalled();
    });
    it("does not replay an old request when the viewer is reopened", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        await act(async () => renderer.unmount());
        await act(async () => { renderer = create(<CodeViewerWindow launchArguments={["/new.ts"]} preparedDocumentId="new-token"/>); });
        expect(editor().props.filePath).toBe("/new.ts");
        expect(editor().props.preparedDocumentId).toBe("new-token");
    });
    it("updates the Save As title and language without remounting, then can reopen the original", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        const first = editor();
        await act(async () => editor().props.onDocumentState({ dirty: false, path: "/copy.py" }));
        expect(editor()).toBe(first);
        expect(editor().props.language).toBe("python");
        expect(setCodeViewerWindowOptions).toHaveBeenLastCalledWith(expect.objectContaining({ filePath: "/copy.py" }));
        expect(tabTitles()).toEqual([["copy.py", true]]);
        await act(async () => { requestCodeViewerFile("/copy.py"); });
        expect(editor()).toBe(first);
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        expect(editor()).not.toBe(first);
        expect(tabTitles()).toEqual([["copy.py", false], ["one.ts", true]]);
    });
    it("keeps an open destination document alive when Save As merges its tab", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow files={["/one.ts", "/two.ts"]} />); });
        const source = editor();
        await act(async () => pressable("two.ts").props.onPress());
        const destination = editor();
        await act(async () => destination.props.onDocumentState({ dirty: true, path: "/two.ts" }));
        await act(async () => pressable("one.ts").props.onPress());
        await act(async () => source.props.onDocumentState({ dirty: false, path: "/two.ts" }));
        expect(editor()).toBe(destination);
        expect(editors()).toHaveLength(1);
        expect(tabTitles()).toEqual([["two.ts", true]]);
    });
    it("guards close and quit for every tab, routes menu commands and toggles pairing", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        await act(async () => { requestCodeViewerFile("/one.ts"); });
        const close = jest.mocked(beforeWindowClose).mock.calls[0][1];
        const quit = jest.mocked(beforeQuit).mock.calls[0][0];
        const menu = dispatchCodeViewerMenu;
        mockEditorCommand.mockResolvedValueOnce(false);
        await act(async () => { expect(await close()).toBe(false); });
        await act(async () => { expect(await close()).toBe(true); });
        await act(async () => { requestCodeViewerFile("/two.ts"); });
        mockEditorCommand.mockClear().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await act(async () => { expect(await close()).toBe(false); });
        expect(mockEditorCommand).toHaveBeenCalledTimes(2);
        mockEditorCommand.mockResolvedValueOnce(false);
        await act(async () => { expect(await quit()).toBe(false); });
        await act(async () => { expect(await quit()).toBe(true); });
        for (const itemId of ["save", "saveAs", "find", "goToLine", "indent", "toggleComment", "duplicateLine", "moveLineUp"]) {
            await act(async () => menu(itemId));
            expect(mockEditorCommand).toHaveBeenLastCalledWith(itemId);
        }
        await act(async () => menu("automaticPairs"));
        expect(editor().props.automaticPairs).toBe(false);
        expect(renderer.root.findByType("SplitView" as never).props.sidebarCollapsed).toBe(true);
        const shortcut = jest.mocked(useRoutedHotkeys).mock.calls.find(([options]) => options.handlers.toggleSidebar)![0];
        expect(shortcut.scope).toEqual({ kind: "window", windowId: "code-viewer" });
        expect(shortcut.definitions).toEqual([{ id: "toggleSidebar", title: "Toggle Sidebar", defaultBindings: ["Cmd+Ctrl+s"] }]);
        const toggleSidebarShortcut = shortcut.handlers.toggleSidebar!;
        await act(async () => { toggleSidebarShortcut({} as any); });
        expect(renderer.root.findByType("SplitView" as never).props.sidebarCollapsed).toBe(false);
        await act(async () => { toggleSidebarShortcut({} as any); });
        // View › Show Sidebar collapses the native split view itself; the window follows it.
        await act(async () => renderer.root.findByType("SplitView" as never).props.onSidebarCollapsedChange(false));
        expect(renderer.root.findByType("SplitView" as never).props.sidebarCollapsed).toBe(false);
    });
    it("keeps the empty state usable when the dialog cancels or fails, then opens a file", async () => {
        await act(async () => { renderer = create(<CodeViewerWindow />); });
        jest.mocked(openFileDialog).mockResolvedValue({ canceled: true });
        await act(async () => openButton().props.onPress());
        expect(openFileDialog).toHaveBeenCalledWith({ selection: "files" });
        expect(renderer.root.findAllByType("SourceDocumentEditor" as never)).toHaveLength(0);
        jest.mocked(openFileDialog).mockRejectedValue(new Error("Dialog failed"));
        await act(async () => openButton().props.onPress());
        expect(renderer.root.findAllByType("SourceDocumentEditor" as never)).toHaveLength(0);
        expect(JSON.stringify(renderer.toJSON())).toContain("Dialog failed");
        jest.mocked(openFileDialog).mockResolvedValue({ canceled: false, paths: ["/two.ts"] });
        await act(async () => openButton().props.onPress());
        expect(editor().props.filePath).toBe("/two.ts");
        expect(JSON.stringify(renderer.toJSON())).not.toContain("Dialog failed");
    });
    it("restarts initial requests for a new viewer dataset and cancels old overscan work", async () => {
        // Retain shared-list regression coverage even though Code no longer uses it.
        const requestRange = jest.fn();
        const onInitialRowsRequested = jest.fn();
        const list = () => renderer.root.findByType("List" as never);
        const dataSource = new SnapshotDataSource([0, 1, 2], String);
        const render = (dataKey: string) => (<VirtualizedFixedDocumentList dataKey={dataKey} dataSource={dataSource} rowHeight={22} getRow={() => undefined} renderRow={() => <></>} requestRange={requestRange} onInitialRowsRequested={onInitialRowsRequested} lineOverscan={10} overscanRequestDelayMs={80}/>);
        await act(async () => { renderer = create(render("one")); });
        await act(async () => list().props.onLayout({ nativeEvent: { layout: { height: 440 } } }));
        expect(onInitialRowsRequested).toHaveBeenCalledTimes(1);
        await act(async () => renderer.update(render("two")));
        expect(onInitialRowsRequested).toHaveBeenCalledTimes(2);
        await act(async () => jest.advanceTimersByTime(100));
        expect(requestRange.mock.calls.filter((call) => call[2].reason === "overscan")).toHaveLength(1);
        await act(async () => renderer.update(render("two")));
        expect(onInitialRowsRequested).toHaveBeenCalledTimes(2);
    });
});

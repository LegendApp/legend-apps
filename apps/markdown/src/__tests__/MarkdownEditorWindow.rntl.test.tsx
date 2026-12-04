import { act, fireEvent, render, within } from "@testing-library/react-native";
import { openFileDialog, saveFileDialog, showMessage } from "@legendapp/spark/dialogs";
import { watch, writeChunks } from "@legendapp/spark/files";
import { useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { beforeWindowClose } from "@legendapp/spark/windows";
import { observable } from "@legendapp/state";
import React from "react";
import { Animated, StyleSheet, Text } from "react-native";
import type { TestInstance } from "test-renderer";
import { nativeMarkdownDocumentAdapter, type MarkdownDocumentProps, type PrepareMarkdownFileRename } from "@legend-apps/markdown-document";
import { MarkdownEditorWindow as Editor } from "../MarkdownEditorWindow";
import type { MarkdownEditorWindowProps } from "../markdownWindows";
import type { PaneLayout } from "@legend-apps/workspace";
import { confirmDirtyDocumentTransition } from "../confirmDirtyDocumentTransition";
import { createMarkdownDraft, removeMarkdownDraft } from "../markdownDrafts";
import * as markdownAppearance from "../markdownAppearance";
import { dispatchMarkdownEditorMenuAction, prepareMarkdownFileRename } from "../markdownEditorActions";
import { newMarkdownDocumentLaunchArgument } from "../markdownFiles";
import { type MarkdownAppearanceSettings } from "../markdownSettings";
import { preferenceSpecs } from "../settings/preferenceSpecs";
import { registerMarkdownWindowQuitGuard } from "../useMarkdownDocumentEvents";
import type { MarkdownDocumentSessionState } from "../useMarkdownDocumentSession";

const mockRegisterMarkdownWindowQuitGuard = jest.mocked(registerMarkdownWindowQuitGuard);
const mockBeforeWindowClose = jest.mocked(beforeWindowClose);
const { useMarkdownDocumentSession: mockUseMarkdownDocumentSession } = jest.requireMock<{
  useMarkdownDocumentSession: jest.Mock<typeof mockSession | ReturnType<typeof import("../useMarkdownDocumentSession").useMarkdownDocumentSession>, [import("../useMarkdownDocumentSession").MarkdownDocumentSessionOptions]>;
}>("../useMarkdownDocumentSession");
const mockWatchFiles = watch as jest.MockedFunction<typeof watch>;

const mockMarkdownE2EEditorSmoke = jest.fn((props: { autoSelectBlocks?: boolean; variant?: string }) => (
  <Text>{`editor-smoke:${props.variant}:${props.autoSelectBlocks ? "auto" : "manual"}`}</Text>
));
const mockMarkdownE2ERunner = jest.fn((props: { scenario: string }) => (
  <Text>{`document-runner:${props.scenario}`}</Text>
));
const mockMarkdownDocument = jest.fn((_props: MarkdownDocumentProps) => {
  const React = require("react");
  const { Text } = require("react-native");
  return React.createElement(Text, null, "markdown-document");
});
const mockInvalidateLayoutMeasurements = jest.fn();
const mockReloadDocument = jest.fn();
const mockCheckForExternalChanges = jest.fn(async () => {});
const mockSessionState$ = observable<MarkdownDocumentSessionState>({
  conflict: null,
  commandState: { canCommitAndBlur: false, canRedo: false, canUndo: false },
  documentSource: "file",
  filename: "test.md",
  isDirty: false,
  lastError: null,
  saveState: "idle",
  watchedFilename: null,
});
const mockSession = {
  documentCommandsRef: {
    current: {
      invalidateLayoutMeasurements: mockInvalidateLayoutMeasurements,
      reload: mockReloadDocument,
      focus: jest.fn(),
      checkForExternalChanges: mockCheckForExternalChanges,
      commitAndBlurActiveBlock: jest.fn(),
    },
  },
  handleError: jest.fn(),
  handleDocumentLoaded: jest.fn(),
  handleDocumentLoadError: jest.fn(),
  handleDocumentRenamed: jest.fn(),
  renameCurrentDocument: jest.fn(),
  openMarkdownDialog: jest.fn(),
  // Opening a file shows it, as the real session does, so the pane's active tab and its document agree.
  openSelectedFile: jest.fn((path: string) => mockSessionState$.assign({ documentSource: "file", filename: path })),
  prepareCurrentDocumentForClose: jest.fn(async () => true),
  saveCurrentDocument: jest.fn(async () => true),
  saveCurrentDocumentAs: jest.fn(async () => true),
  sessionState$: mockSessionState$,
  setConflict: jest.fn(),
  useDiskVersion: jest.fn(),
  overwriteWithLocal: jest.fn(),
  setCommandState: jest.fn(),
  setIsDirty: jest.fn(),
  setSaveState: jest.fn(),
  cancelTitleEditRef: { current: null as (() => void) | null },
};

jest.mock("@legendapp/spark/windows", () => ({
  addWindowListener: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
  beforeWindowClose: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
}));

jest.mock("@legendapp/spark/shortcuts/commands", () => ({ getDefaultHotkeyBindings: jest.requireActual("@legendapp/spark/shortcuts/commands").getDefaultHotkeyBindings, createHotkeyRouter: jest.fn(() => ({})), useRoutedHotkeys: jest.fn() }));

jest.mock("@legendapp/spark/files", () => ({
  list: jest.fn(async () => []),
  watch: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
  writeChunks: jest.fn(async () => 0),
}));


jest.mock("@legendapp/spark/dialogs", () => ({
  openFileDialog: jest.fn(),
  saveFileDialog: jest.fn(),
  showMessage: jest.fn(async () => ({ buttonId: "ok" })),
}));

jest.mock("@legend-apps/markdown-document", () => ({
  MarkdownDocument: (props: MarkdownDocumentProps) => {
    const content = mockMarkdownDocument(props);
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(React.Fragment, null,
      props.renderScrollHeader?.() ?? null,
      content ?? React.createElement(Text, null, "markdown-document"),
    );
  },
  defaultMarkdownLayout: {},
  nativeMarkdownDocumentAdapter: { resolveFilePath: jest.fn((path: string) => path) },
  isMarkdownFileConflictError: () => false,
}));

jest.mock("../MarkdownE2EEditorSmoke", () => ({
  MarkdownE2EEditorSmoke: (props: { autoSelectBlocks?: boolean; variant?: string }) => mockMarkdownE2EEditorSmoke(props),
}));

jest.mock("../MarkdownE2ERunner", () => {
  const actual = jest.requireActual("../MarkdownE2ERunner");
  return {
    ...actual,
    MarkdownE2ERunner: (props: { scenario: string }) => mockMarkdownE2ERunner(props),
  };
});

jest.mock("../MarkdownFormattingToolbar", () => ({
  MarkdownFormattingToolbar: () => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, null, "formatting-toolbar");
  },
}));

jest.mock("../MarkdownFloatingSurface", () => ({
  MarkdownFloatingSurface: ({ children }: { children: React.ReactNode }) => {
    const React = require("react");
    return React.createElement(React.Fragment, null, children);
  },
}));

jest.mock("../confirmDirtyDocumentTransition", () => ({
  confirmDirtyDocumentTransition: jest.fn(),
}));

jest.mock("../appMetadata", () => ({
  ...jest.requireActual("../appMetadata"),
  addRecentMarkdownFile: jest.fn(),
}));

jest.mock("@legendapp/spark/app/documents", () => ({
  ...jest.requireActual("@legendapp/spark/app/documents"),
  noteRecentDocument: jest.fn(),
}));

jest.mock("../markdownDrafts", () => ({
  getMarkdownDraftRelativePath: (path: string) => path.startsWith("/test-drafts/") ? path.replace("/test-drafts/", "Drafts/") : undefined,
  createMarkdownDraft: jest.fn(),
  isMarkdownDraft: (path: string) => path.startsWith("/test-drafts/"),
  removeMarkdownDraft: jest.fn(),
}));

let mockOpenFilePanel: { folders: readonly string[]; onBrowse: () => void; onDismiss: () => void; onOpen: (path: string) => void } | null = null;
jest.mock("../MarkdownOpenFilePanel", () => ({
  MarkdownOpenFilePanel: (props: typeof mockOpenFilePanel) => { mockOpenFilePanel = props; return null; },
  openFilePanelMinHeight: jest.requireActual("../MarkdownOpenFilePanel").openFilePanelMinHeight,
}));

jest.mock("../useMarkdownDocumentSession", () => ({
  useMarkdownDocumentSession: jest.fn(() => mockSession),
}));

jest.mock("../markdownQuitChanges", () => ({}));
jest.mock("../markdownStorage", () => ({ markdownStorage: {} }));
jest.mock("../useMarkdownDocumentEvents", () => ({
  registerMarkdownWindowQuitGuard: jest.fn(),
  useMarkdownWindowCloseRequest: jest.requireActual("../useMarkdownDocumentEvents").useMarkdownWindowCloseRequest,
  useRecentMarkdownDocumentOpener: jest.fn(),
}));

jest.mock("../useMarkdownMenus", () => ({
  useMarkdownMenus: jest.fn(),
}));

jest.mock("../useMarkdownWindows", () => ({
  useMarkdownEditorWindowOptions: jest.fn(),
  useMarkdownSettingsWindow: () => jest.fn(),
}));

const mockChromeTheme = { titleBarHeight: 36 };
const defaultAppearance: MarkdownAppearanceSettings = {
  contentWidth: preferenceSpecs.contentWidth.defaultValue,
  density: preferenceSpecs.density.defaultValue,
  fontFamily: preferenceSpecs.fontFamily.defaultValue,
  fontSize: preferenceSpecs.fontSize.defaultValue,
  lineHeight: preferenceSpecs.lineHeight.defaultValue,
};
let mockAppearance = defaultAppearance;
let mockDisplayTheme = "system";
let mockAutosave: "enabled" | "disabled" = "enabled";
let mockSidebarFolders: string[] = [];
let mockSavedPaneLayout: PaneLayout | undefined;

function MarkdownEditorWindow(props: MarkdownEditorWindowProps) {
  const id = props.windowId ?? "markdown-editor";
  const session = id === "markdown-editor" && mockSavedPaneLayout
    ? { id, layout: mockSavedPaneLayout, files: [], folders: mockSidebarFolders, sidebarOpen: mockSidebarFolders.length > 0, workspacePath: null }
    : undefined;
  return <Editor {...props} session={props.session ?? session}
    folders={props.folders ?? (id === "markdown-editor" && !props.workspacePath ? mockSidebarFolders : undefined)} />;
}

const mockPluginState = { installed: [] };

jest.mock("../markdownSettings", () => ({
  applyMarkdownThemeSetting: jest.fn(),
  getMarkdownPluginState: () => mockPluginState,
  useMarkdownPluginState: () => mockPluginState,
  getMarkdownSidebarOpenSetting: () => true,
  setMarkdownSidebarOpenSetting: jest.fn(),
  useMarkdownAppearanceSettings: () => mockAppearance,
  useMarkdownAutosaveSetting: () => mockAutosave,
  useMarkdownChromeTheme: () => mockChromeTheme,
  useMarkdownDisplayThemeSetting: () => mockDisplayTheme,
  useMarkdownFormattingToolbarModeSetting: () => "selection",
  useMarkdownLayoutThemeSetting: () => "default",
  useMarkdownHotkeySettings: () => ({}),
}));

jest.mock("@legendapp/list/react-native", () => ({ LegendList: () => null }));

jest.mock("../userThemes", () => ({
  loadMarkdownUserThemesSync: jest.fn(),
}));

describe("MarkdownEditorWindow e2e launch routing", () => {
  beforeEach(() => {
    mockDisplayTheme = "system";
    mockCheckForExternalChanges.mockClear();
    (globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ = true;
    mockMarkdownE2EEditorSmoke.mockClear();
    mockMarkdownE2ERunner.mockClear();
    mockMarkdownDocument.mockClear();
    mockSession.openSelectedFile.mockClear();
    mockSession.prepareCurrentDocumentForClose.mockClear();
    jest.mocked(createMarkdownDraft).mockReset();
    jest.mocked(removeMarkdownDraft).mockClear();
    mockInvalidateLayoutMeasurements.mockClear();
    mockReloadDocument.mockClear();
    mockWatchFiles.mockClear();
    jest.mocked(writeChunks).mockClear();
    mockWatchFiles.mockResolvedValue({ remove: jest.fn(async () => {}) });
    mockRegisterMarkdownWindowQuitGuard.mockClear();
    mockBeforeWindowClose.mockClear();
    mockSessionState$.assign({
      conflict: null,
      commandState: { canCommitAndBlur: false, canRedo: false, canUndo: false },
      documentSource: "file",
      filename: "test.md",
      isDirty: false,
      lastError: null,
      saveState: "idle",
    });
  });

  it.each(["light", "dark"])("shares native %s glass behind the sidebar and pane cards", async (theme) => {
    mockDisplayTheme = theme;
    const view = await render(<MarkdownEditorWindow files={["/Alpha.md", "/Beta.md"]} />);
    const splitView = view.root!.children[0] as TestInstance;
    expect(splitView.props.sharedGlassTint).toEqual({ color: expect.stringMatching(/^#[\da-f]{6}$/i), opacity: 0.8 });
    expect(splitView.props.dividerColor).toBe("#00000000");
    expect(within(splitView).getAllByLabelText("Beta.md").some(node => node.props.accessibilityRole === "tab")).toBe(true);
    expect(within(splitView).getByTestId("markdown-pane-p0")).toBeTruthy();
    const sidebar = splitView.children[0] as TestInstance;
    expect(within(sidebar).getByText("Add Folder…")).toBeTruthy();
    await view.unmount();
  });

  it("scopes document and commit hotkeys to the current document window", async () => {
    const { useRoutedHotkeys } = jest.requireMock("@legendapp/spark/shortcuts/commands");
    useRoutedHotkeys.mockClear();
    const view = await render(<MarkdownEditorWindow windowId="markdown-editor-3" />);
    for (const id of ["focusFirstBlock", "commit"]) {
      expect(useRoutedHotkeys).toHaveBeenCalledWith(expect.objectContaining({
        definitions: expect.arrayContaining([expect.objectContaining({ id })]),
        scope: { kind: "window", windowId: "markdown-editor-3" },
      }));
    }
    await view.unmount();
  });

  it("preserves the editor selection only while the link popover is open", async () => {
    const view = await render(<MarkdownEditorWindow files={["/tmp/test.md"]} />);
    const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
    const documentProps = () => mockMarkdownDocument.mock.calls.at(-1)![0] as { preserveEditingOnBlur: boolean };
    expect(documentProps().preserveEditingOnBlur).toBe(false);
    await act(async () => useMarkdownMenus.mock.calls.at(-1)[0].onInsertLink());
    expect(documentProps().preserveEditingOnBlur).toBe(true);
    expect(view.getByTestId("markdown-document-input-surface").props.pointerEvents).toBe("none");
    await fireEvent.press(view.getByLabelText("Cancel"));
    expect(documentProps().preserveEditingOnBlur).toBe(false);
    expect(view.getByTestId("markdown-document-input-surface").props.pointerEvents).toBe("auto");
    await view.unmount();
  });

  it.each([
    ["editor-ui-smoke", "ui", false],
    ["editor-selection-smoke", "selection", true],
    ["editor-soft-wrap-selection", "softWrap", false],
    ["editor-code-block-smoke", "codeBlock", false],
    ["editor-edit-navigation-smoke", "editNavigation", false],
    ["editor-navigation-smoke", "navigation", false],
    ["editor-theme-reflow-smoke", "themeReflow", false],
  ])("routes %s to the editor smoke harness", async (scenario, variant, autoSelectBlocks) => {
    const view = await render(<MarkdownEditorWindow launchArguments={[`--markdown-e2e=${scenario}`]} />);

    expect(view.getByText(`editor-smoke:${variant}:${autoSelectBlocks ? "auto" : "manual"}`)).toBeTruthy();
    expect(mockMarkdownE2EEditorSmoke).toHaveBeenCalledWith({ autoSelectBlocks, variant });
    expect(mockMarkdownE2ERunner).not.toHaveBeenCalled();
    await view.unmount();
  });

  it("routes document scenarios to the document e2e runner", async () => {
    const view = await render(<MarkdownEditorWindow launchArguments={["--markdown-e2e=far-down-structural-edits"]} />);

    expect(view.getByText("document-runner:far-down-structural-edits")).toBeTruthy();
    expect(mockMarkdownE2ERunner).toHaveBeenCalledWith(expect.objectContaining({
      scenario: "far-down-structural-edits",
    }));
    expect(mockMarkdownE2EEditorSmoke).not.toHaveBeenCalled();
    await view.unmount();
  });

  it("uses the autosave-aware close preparation for app quit", async () => {
    const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);

    const quit = mockRegisterMarkdownWindowQuitGuard.mock.lastCall?.[1];
    expect(await quit?.prepare(new Set())).toBe(true);
    expect(mockSession.prepareCurrentDocumentForClose).toHaveBeenCalledWith(expect.objectContaining({ autosaveEnabled: true, reason: "quit" }));
    await view.unmount();
  });

  it("keeps a file tab open when switching and confirms on close", async () => {
    // The sidebar lists the same files, so tabs are found by role.
    const tab = (view: Awaited<ReturnType<typeof render>>, label: string) => view.queryAllByLabelText(label).find(node => node.props.accessibilityRole === "tab");
    mockSessionState$.assign({ documentSource: "file", filename: "/docs/a.md" });
    const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
    // Single-file windows start with the sidebar hidden even though the setting is open.
    expect(view.getByLabelText("Show Sidebar")).toBeTruthy();

    await act(async () => fireEvent.press(tab(view, "b.md")!));
    expect(mockSession.prepareCurrentDocumentForClose).not.toHaveBeenCalled();
    expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/docs/b.md");

    mockSession.prepareCurrentDocumentForClose.mockClear();
    mockSession.prepareCurrentDocumentForClose.mockResolvedValueOnce(false);
    await act(async () => fireEvent.press(view.getByLabelText("Close b.md")));
    expect(tab(view, "b.md")).toBeTruthy();
    await act(async () => fireEvent.press(view.getByLabelText("Close b.md")));
    expect(mockSession.prepareCurrentDocumentForClose).toHaveBeenCalledTimes(2);
    expect(mockSession.prepareCurrentDocumentForClose).toHaveBeenLastCalledWith({ autosaveEnabled: true, reason: "close" });
    expect(tab(view, "b.md")).toBeUndefined();
    expect(mockSession.openSelectedFile.mock.calls).toEqual([["/docs/a.md"], ["/docs/b.md"]]);

    await act(async () => fireEvent.press(view.getByLabelText("Show Sidebar")));
    expect(view.getByLabelText("Hide Sidebar")).toBeTruthy();
    expect(view.getByLabelText("Hide Sidebar").props.tooltip).toBe("Hide Sidebar");
    expect(view.queryByLabelText("Add File")).toBeNull();
    expect(view.queryByLabelText("Add Folder")).toBeNull();
    await view.unmount();
  });

  it("keeps each window's sidebar folders in its own quit snapshot", async () => {
    const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
    mockSidebarFolders = ["/notes"];
    try {
      const view = await render(<MarkdownEditorWindow />);
      expect(view.getByLabelText("notes")).toBeTruthy();
      expect(view.queryByText("Add Folder…")).toBeNull();
      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().folders).toEqual(["/notes"]);
      expect(useMarkdownMenus).toHaveBeenLastCalledWith(expect.objectContaining({ hasFolders: true }));
      await view.unmount();

      const other = await render(<MarkdownEditorWindow windowId="markdown-editor-2" />);
      expect(other.queryByLabelText("notes")).toBeNull();
      expect(other.getByText("Add Folder…")).toBeTruthy();
      expect(useMarkdownMenus).toHaveBeenLastCalledWith(expect.objectContaining({ hasFolders: false }));
      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().folders).toEqual([]);
      await other.unmount();
    } finally {
      mockSidebarFolders = [];
    }
  });

  it("opens two real draft tabs without confirming the existing document", async () => {
    const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
    const newDocument = () => useMarkdownMenus.mock.calls.at(-1)[0].onNewFile();
    jest.mocked(createMarkdownDraft)
      .mockReturnValueOnce("/test-drafts/Untitled.md")
      .mockReturnValueOnce("/test-drafts/Untitled 2.md");
    const view = await render(<MarkdownEditorWindow />);
    expect(view.getByLabelText("New File")).toBeTruthy();
    expect(mockMarkdownDocument).not.toHaveBeenCalled();

    await act(async () => newDocument());
    await act(async () => { mockSessionState$.isDirty.set(true); });
    await act(async () => newDocument());
    expect(mockSession.openSelectedFile.mock.calls).toEqual([["/test-drafts/Untitled.md"], ["/test-drafts/Untitled 2.md"]]);
    expect(mockSession.prepareCurrentDocumentForClose).not.toHaveBeenCalled();
    const tab = (label: string) => view.getAllByLabelText(label).find(node => node.props.accessibilityRole === "tab")!;
    expect(tab("Untitled 2.md").props.accessibilityState.selected).toBe(true);
    await fireEvent.press(tab("Untitled.md"));
    expect(tab("Untitled.md").props.accessibilityState.selected).toBe(true);
    expect(mockSession.openSelectedFile).toHaveBeenCalledTimes(2);
    expect(removeMarkdownDraft).not.toHaveBeenCalled();

    await view.unmount();
  });

  describe("workspace New File", () => {
    const menus = () => jest.requireMock("../useMarkdownMenus").useMarkdownMenus.mock.calls.at(-1)[0];

    it("opens a saved file at the only root, even when the active document is nested", async () => {
      const view = await render(<MarkdownEditorWindow files={["/notes/deep/old.md"]} folders={["/notes"]} />);
      await act(async () => menus().onNewFile());

      expect(writeChunks).toHaveBeenCalledWith("/notes/Untitled.md", [], { mode: "createNew" });
      expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/notes/Untitled.md");
      expect(createMarkdownDraft).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("reports a delayed workspace New File error after the user switches tabs and preserves the draft", async () => {
      const menuHook = jest.requireMock("../useMarkdownMenus").useMarkdownMenus;
      jest.mocked(showMessage).mockClear();
      menuHook.mockImplementation(jest.requireActual("../useMarkdownMenus").useMarkdownMenus);
      try {
        const draft = "/test-drafts/Untitled.md";
        const error = Object.assign(new Error("Read-only workspace"), { code: "E_PERMISSION_DENIED" });
        let failWrite!: (error: Error) => void;
        jest.mocked(writeChunks).mockReturnValueOnce(new Promise((_resolve, reject) => { failWrite = reject; }));
        const view = await render(<MarkdownEditorWindow files={["/notes/previous.md", draft]} folders={["/notes"]} />);
        const tab = (label: string) => view.getAllByLabelText(label).find(node => node.props.accessibilityRole === "tab")!;
        await fireEvent.press(tab("Untitled.md"));
        expect(dispatchMarkdownEditorMenuAction({ type: "action", itemId: "newFile" })).toBe(true);
        await fireEvent.press(tab("previous.md"));
        await act(async () => { failWrite(error); });

        expect(showMessage).toHaveBeenCalledWith(expect.objectContaining({ kind: "error", title: "Could Not Create File", message: "Read-only workspace" }));
        expect(tab("previous.md").props.accessibilityState.selected).toBe(true);
        expect(tab("Untitled.md").props.accessibilityState.selected).toBe(false);
        expect(removeMarkdownDraft).not.toHaveBeenCalled();
        await view.unmount();
      } finally {
        menuHook.mockImplementation(() => {});
      }
    });

    it("keeps the draft fallback when multiple roots do not contain the active document", async () => {
      const view = await render(<MarkdownEditorWindow files={["/elsewhere/old.md"]} folders={["/notes", "/work"]} />);
      jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
      await act(async () => menus().onNewFile());

      expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/test-drafts/Untitled.md");
      expect(writeChunks).not.toHaveBeenCalled();
      await view.unmount();
    });
  });

  describe("empty tabs", () => {
    const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
    const menus = () => useMarkdownMenus.mock.calls.at(-1)[0];
    const tabs = (view: Awaited<ReturnType<typeof render>>) => view.queryAllByLabelText(/./).filter(node => node.props.accessibilityRole === "tab")
      .map(node => `${node.props.accessibilityLabel}${node.props.accessibilityState.selected ? "*" : ""}`);
    const button = (view: Awaited<ReturnType<typeof render>>, label: string) => view.getAllByLabelText(label).find(node => node.props.accessibilityRole === "button")!;
    const showPanel = async (view: Awaited<ReturnType<typeof render>>) => {
      mockOpenFilePanel = null;
      await act(async () => fireEvent.press(button(view, "Open File")));
      return mockOpenFilePanel!;
    };

    beforeEach(() => {
      mockSession.openMarkdownDialog.mockReset().mockResolvedValue(undefined);
      mockSessionState$.assign({ documentSource: "file", filename: "/docs/a.md", isDirty: true });
    });
    afterEach(() => {
      mockSessionState$.isDirty.set(false);
      mockSidebarFolders = [];
    });

    it("opens a New Tab beside a dirty document, and its New File button turns it into a draft", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      mockSession.openSelectedFile.mockClear();
      await act(async () => menus().onNewTab());
      expect(tabs(view)).toEqual(["a.md", "New Tab*"]);
      expect(mockSession.prepareCurrentDocumentForClose).not.toHaveBeenCalled();
      expect(mockSession.openSelectedFile).not.toHaveBeenCalled();
      expect(button(view, "New File").props.accessibilityHint).toBe("⌘N");
      expect(button(view, "Open File").props.accessibilityHint).toBe("⌘O");

      jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
      await act(async () => fireEvent.press(button(view, "New File")));
      expect(tabs(view)).toEqual(["a.md", "Untitled.md*"]);
      expect(mockSession.openSelectedFile).toHaveBeenCalledWith("/test-drafts/Untitled.md");
      expect(mockSession.prepareCurrentDocumentForClose).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("opens a saved New File in its surviving pane when the user adds a new tab during the write", async () => {
      let finishWrite!: (bytes: number) => void;
      jest.mocked(writeChunks).mockReturnValueOnce(new Promise(resolve => { finishWrite = resolve; }));
      const view = await render(<MarkdownEditorWindow folders={["/notes"]} />);
      await fireEvent.press(button(view, "New File"));
      expect(writeChunks).toHaveBeenCalledWith("/notes/Untitled.md", [], { mode: "createNew" });
      await act(async () => menus().onNewTab());
      await act(async () => { finishWrite(0); });

      expect(tabs(view)).toEqual(["New Tab", "Untitled.md*"]);
      await view.unmount();
    });

    it("opens a separate draft from File > New File while an empty tab is selected", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");

      await act(async () => menus().onNewTab());
      await act(async () => menus().onNewFile());

      expect(tabs(view)).toEqual(["a.md", "New Tab", "Untitled.md*"]);
      expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/test-drafts/Untitled.md");
      expect(mockSession.prepareCurrentDocumentForClose).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("searches the folders from an empty tab: a result replaces it, an open file's tab takes over, and dismissing keeps it", async () => {
      mockSidebarFolders = ["/notes", "/work"];
      const view = await render(<MarkdownEditorWindow />);
      await act(async () => fireEvent.press(button(view, "New Tab")));
      let panel = await showPanel(view);
      expect(panel.folders).toEqual(["/notes", "/work"]);
      await act(async () => panel.onDismiss());
      mockOpenFilePanel = null;
      expect(tabs(view)).toEqual(["New Tab*"]);

      // Cmd+O runs the same Open File.
      mockOpenFilePanel = null;
      await act(async () => menus().onOpenDocument());
      await act(async () => mockOpenFilePanel!.onOpen("/work/deep/plan.md"));
      expect(tabs(view)).toEqual(["plan.md*"]);
      expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/work/deep/plan.md");

      await act(async () => fireEvent.press(button(view, "New Tab")));
      panel = await showPanel(view);
      await act(async () => panel.onOpen("/work/deep/plan.md"));
      expect(tabs(view)).toEqual(["plan.md*"]);

      // The footer's Open File hands over to the system picker; canceling it leaves the empty tab.
      await act(async () => fireEvent.press(button(view, "New Tab")));
      panel = await showPanel(view);
      await act(async () => panel.onBrowse());
      expect(mockSession.openMarkdownDialog).toHaveBeenCalledTimes(1);
      expect(tabs(view)).toEqual(["plan.md", "New Tab*"]);
      expect(mockSession.openSelectedFile).toHaveBeenCalledTimes(1);
      await view.unmount();
    });

    it("opens the system picker without folders, and its file replaces the empty tab", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      await act(async () => fireEvent.press(button(view, "New Tab")));
      mockOpenFilePanel = null;
      await act(async () => fireEvent.press(button(view, "Open File")));
      expect(mockOpenFilePanel).toBeNull();
      expect(mockSession.openMarkdownDialog).toHaveBeenCalledTimes(1);
      expect(tabs(view)).toEqual(["a.md", "New Tab*"]);

      // The empty tab's session renders last and opens what the picker chose in its place.
      await act(async () => (mockUseMarkdownDocumentSession.mock.calls.at(-1) as unknown as [{ onOpenFile: (path: string) => void }])[0].onOpenFile("/elsewhere/b.md"));
      expect(tabs(view)).toEqual(["a.md", "b.md*"]);
      await view.unmount();
    });

    it("drops a picker result once its empty tab is replaced, leaving the sidebar alone", async () => {
      const view = await render(<MarkdownEditorWindow />);
      await act(async () => fireEvent.press(button(view, "New Tab")));
      await act(async () => menus().onOpenDocument());
      const latePick = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFile;
      jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
      await act(async () => fireEvent.press(button(view, "New File")));
      await act(async () => latePick("/outside/late.md"));
      expect(tabs(view)).toEqual(["Untitled.md*"]);
      expect(view.queryByText("late.md")).toBeNull();
      await view.unmount();
    });

    it("drops a picker result once its idle pane has had a tab, and opens one from the idle pane it shows now", async () => {
      const view = await render(<MarkdownEditorWindow />);
      await act(async () => menus().onOpenDocument());
      const latePick = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFile;
      await act(async () => fireEvent.press(button(view, "New Tab")));
      await act(async () => fireEvent.press(view.getByLabelText("Close New Tab")));
      expect(tabs(view)).toEqual([]);
      await act(async () => latePick("/outside/late.md"));
      expect(tabs(view)).toEqual([]);

      await act(async () => menus().onOpenDocument());
      await act(async () => mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFile("/outside/picked.md"));
      expect(tabs(view)).toEqual(["picked.md*"]);
      await view.unmount();
    });

    it("drops a picker result for an already open file once its empty tab has closed", async () => {
      mockSessionState$.isDirty.set(false);
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
      await act(async () => fireEvent.press(button(view, "New Tab")));
      await act(async () => fireEvent.press(button(view, "Open File")));
      const latePick = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFile;
      await act(async () => fireEvent.press(view.getByLabelText("Close New Tab")));
      await act(async () => fireEvent.press(view.getAllByLabelText("a.md").find(node => node.props.accessibilityRole === "tab")!));
      await act(async () => latePick("/docs/b.md"));
      expect(tabs(view)).toEqual(["a.md*", "b.md"]);
      await view.unmount();
    });

    it("closes the Open File panel once its empty tab is replaced", async () => {
      mockSidebarFolders = ["/notes"];
      const view = await render(<MarkdownEditorWindow />);
      await act(async () => fireEvent.press(button(view, "New Tab")));
      const panel = await showPanel(view);
      mockOpenFilePanel = null;
      jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
      await act(async () => fireEvent.press(button(view, "New File")));
      expect(mockOpenFilePanel).toBeNull();
      await act(async () => panel.onOpen("/notes/late.md"));
      expect(tabs(view)).toEqual(["Untitled.md*"]);
      await view.unmount();
    });

    describe("from a document tab", () => {
      const prepare = mockSession.prepareCurrentDocumentForClose;
      const pick = async (file: string) => {
        mockOpenFilePanel = null;
        await act(async () => menus().onOpenDocument());
        await act(async () => mockOpenFilePanel!.onOpen(file));
      };
      beforeEach(() => { mockSidebarFolders = ["/notes"]; });
      afterEach(() => { prepare.mockReset().mockResolvedValue(true); });

      it("replaces the tab Open File came from once it is ready to close, and keeps it when that is canceled", async () => {
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
        prepare.mockResolvedValueOnce(false);
        await pick("/notes/c.md");
        expect(tabs(view)).toEqual(["a.md*", "b.md"]);

        await pick("/notes/c.md");
        expect(prepare).toHaveBeenCalledTimes(2);
        expect(prepare).toHaveBeenNthCalledWith(1, expect.objectContaining({ autosaveEnabled: true, reason: "close" }));
        expect(prepare).toHaveBeenNthCalledWith(2, expect.objectContaining({ autosaveEnabled: true, reason: "close" }));
        expect(tabs(view)).toEqual(["c.md*", "b.md"]);
        expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/notes/c.md");
        await view.unmount();
      });

      it("leaves a pick of the same file alone, and lets an open file's tab take the place of the one Open File came from", async () => {
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
        await pick("/docs/a.md");
        expect(tabs(view)).toEqual(["a.md*", "b.md"]);
        expect(prepare).not.toHaveBeenCalled();

        await pick("/docs/b.md");
        expect(tabs(view)).toEqual(["b.md*"]);
        expect(prepare).toHaveBeenCalledTimes(1);
        await view.unmount();
      });

      it("puts an already open file in the slot of the tab Open File came from", async () => {
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md", "/docs/c.md", "/docs/d.md"]} />);
        await pick("/docs/c.md");
        expect(tabs(view)).toEqual(["c.md*", "b.md", "d.md"]);
        await view.unmount();
      });

      it("leaves the selection alone when a late system pick names the tab it came from", async () => {
        mockSidebarFolders = [];
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
        await act(async () => menus().onOpenDocument());
        const latePick = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFile;
        await act(async () => fireEvent.press(view.getAllByLabelText("b.md").find(node => node.props.accessibilityRole === "tab")!));
        await act(async () => latePick("/docs/a.md"));
        expect(tabs(view)).toEqual(["a.md", "b.md*"]);
        expect(prepare).not.toHaveBeenCalled();
        await view.unmount();
      });

      it("follows a draft saved before the system picker answers", async () => {
        mockSidebarFolders = [];
        jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
        await act(async () => menus().onNewFile());
        await act(async () => menus().onOpenDocument());
        const session = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0];
        await act(async () => session.onFileSavedAs("/test-drafts/Untitled.md", "/docs/saved.md"));
        expect(tabs(view)).toEqual(["a.md", "saved.md*"]);
        await act(async () => session.onOpenFile("/elsewhere/c.md"));
        expect(tabs(view)).toEqual(["a.md", "c.md*"]);
        await view.unmount();
      });

      it("replaces a draft with the system picker's file after Save As renames it", async () => {
        mockSidebarFolders = [];
        jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
        await act(async () => menus().onNewFile());
        await act(async () => menus().onOpenDocument());
        expect(mockSession.openMarkdownDialog).toHaveBeenCalledTimes(1);
        const session = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0];
        prepare.mockImplementationOnce(async () => { session.onFileSavedAs("/test-drafts/Untitled.md", "/docs/saved.md"); return true; });
        await act(async () => session.onOpenFile("/elsewhere/c.md"));
        expect(tabs(view)).toEqual(["a.md", "c.md*"]);
        expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/elsewhere/c.md");
        await view.unmount();
      });

      it("drops a pick whose tab closed while it waited to close", async () => {
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
        let ready!: (value: boolean) => void;
        prepare.mockImplementationOnce(() => new Promise(resolve => { ready = resolve; }));
        await pick("/notes/c.md");
        await act(async () => fireEvent.press(view.getByLabelText("Close a.md")));
        expect(tabs(view)).toEqual(["b.md*"]);
        await act(async () => ready(true));
        expect(tabs(view)).toEqual(["b.md*"]);
        await view.unmount();
      });
    });
  });

  it("starts a fresh window at the empty editor", async () => {
    jest.mocked(createMarkdownDraft).mockClear();
    const view = await render(<MarkdownEditorWindow />);
    expect(createMarkdownDraft).not.toHaveBeenCalled();
    expect(view.getByLabelText("New File")).toBeTruthy();
    await view.unmount();
  });

  it("still creates a draft for an explicit new-document launch", async () => {
    jest.mocked(createMarkdownDraft).mockReturnValue("/test-drafts/Untitled.md");
    const view = await render(<MarkdownEditorWindow launchArguments={[newMarkdownDocumentLaunchArgument]} />);
    expect(createMarkdownDraft).toHaveBeenCalledTimes(1);
    expect(mockSession.openSelectedFile).toHaveBeenCalledWith("/test-drafts/Untitled.md");
    await view.unmount();
  });

  it("sizes the title bar from the chrome theme", async () => {
    mockChromeTheme.titleBarHeight = 44;
    try {
      const view = await render(<MarkdownEditorWindow />);

      // The sidebar header holds the toggle and spans the title bar.
      expect(StyleSheet.flatten(view.getByLabelText("Hide Sidebar").parent?.props.style).height).toBe(44);
      await view.unmount();
    } finally {
      mockChromeTheme.titleBarHeight = 36;
    }
  });

  it("keeps session chrome state changes out of the document render path", async () => {
    const view = await render(<MarkdownEditorWindow files={["/tmp/test.md"]} />);
    const initialDocumentRenderCount = mockMarkdownDocument.mock.calls.length;

    await act(async () => {
      mockSessionState$.assign({
        isDirty: true,
        lastError: "Unable to save",
        saveState: "saving",
      });
    });

    expect(view.getByText("Unable to save")).toBeTruthy();
    expect(mockMarkdownDocument).toHaveBeenCalledTimes(initialDocumentRenderCount);
    await view.unmount();
  });

  it.each(["idle", "saving", "error"] as const)("checks file contents even while %s or dirty", async (saveState) => {
    jest.useFakeTimers();
    mockSessionState$.assign({ documentSource: "file", filename: "/tmp/test.md", isDirty: true, saveState });
    const view = await render(<MarkdownEditorWindow />);
    expect(mockWatchFiles).toHaveBeenCalledWith("/tmp", expect.any(Function), { recursive: true });
    const changed = mockWatchFiles.mock.calls[0]?.[1];
    await act(async () => {
      changed?.("/tmp/test.md");
      jest.advanceTimersByTime(100);
    });
    expect(mockCheckForExternalChanges).toHaveBeenCalledTimes(1);
    expect(mockReloadDocument).not.toHaveBeenCalled();
    await view.unmount();
    jest.useRealTimers();
  });

  it("offers all conflict resolutions and hides Use disk for deleted files", async () => {
    mockSessionState$.conflict.set("changed");
    const view = await render(<MarkdownEditorWindow files={["/tmp/test.md"]} />);
    await fireEvent.press(view.getByText("Use disk"));
    await fireEvent.press(view.getByText("Overwrite with local"));
    await fireEvent.press(view.getByText("Save local separately"));
    expect(mockSession.useDiskVersion).toHaveBeenCalledTimes(1);
    expect(mockSession.overwriteWithLocal).toHaveBeenCalledTimes(1);
    expect(mockSession.saveCurrentDocumentAs).toHaveBeenCalledWith(true);
    await act(async () => { mockSessionState$.conflict.set("missing"); });
    expect(view.queryByText("Use disk")).toBeNull();
    expect(view.getByText(/removed from disk/)).toBeTruthy();
    await view.unmount();
  });

  describe("split panes", () => {
    const menus = () => jest.requireMock("../useMarkdownMenus").useMarkdownMenus.mock.calls.at(-1)[0];
    const measure = async (view: Awaited<ReturnType<typeof render>>) => {
      await act(async () => fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 1206 } } }));
    };
    // The animated rect around a pane's tab row and card carries its frame.
    const paneRect = (view: Awaited<ReturnType<typeof render>>, paneId: string) => {
      let node = view.getByTestId(`markdown-pane-${paneId}`).parent;
      while (node && node.type !== "Animated.View") node = node.parent;
      return node!;
    };
    const paneAnimatedStyle = (view: Awaited<ReturnType<typeof render>>, paneId: string) =>
      StyleSheet.flatten(paneRect(view, paneId).props.style) as Record<string, { value: number }>;
    const paneStyle = (view: Awaited<ReturnType<typeof render>>, paneId: string) => {
      const style = paneAnimatedStyle(view, paneId);
      return { height: style.height.value, left: style.left.value, top: style.top.value, width: style.width.value };
    };
    const paneContentWidth = (view: Awaited<ReturnType<typeof render>>, paneId: string) => {
      const content = paneRect(view, paneId).children[0] as TestInstance;
      return StyleSheet.flatten(content.props.style).width;
    };

    const holdGlides = () => {
      const animation = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
      jest.spyOn(Animated, "parallel").mockReturnValue(animation);
      return jest.spyOn(Animated, "timing").mockReturnValue(animation);
    };

    afterEach(() => {
      jest.restoreAllMocks();
      mockSidebarFolders = [];
    });

    beforeEach(() => {
      mockSavedPaneLayout = undefined;
      mockSessionState$.assign({ documentSource: "file", filename: "/docs/a.md" });
    });

    it("uses the invoking pane's containing root and opens there even if focus moves during creation", async () => {
      const north = "/notes/North.md";
      const south = "/work/nested/South.md";
      mockSidebarFolders = ["/notes", "/work"];
      mockSavedPaneLayout = {
        focused: "p1", nextId: 2,
        panes: { p0: { active: north, paths: [north] }, p1: { active: south, paths: [south] } },
        root: { kind: "split", id: "s1", axis: "horizontal", fraction: 0.5, first: { kind: "pane", id: "p0" }, second: { kind: "pane", id: "p1" } },
      };
      let finishWrite!: (bytes: number) => void;
      jest.mocked(writeChunks).mockReturnValueOnce(new Promise(resolve => { finishWrite = resolve; }));
      const view = await render(<MarkdownEditorWindow />);
      await measure(view);
      const created = menus().onNewFile();
      expect(writeChunks).toHaveBeenCalledWith("/work/Untitled.md", [], { mode: "createNew" });
      await act(async () => menus().paneCommands.focusPreviousPane());
      await act(async () => { finishWrite(0); await created; });

      const selected = (paneId: string, label: string) => within(paneRect(view, paneId)).getAllByLabelText(label)
        .find(node => node.props.accessibilityRole === "tab")?.props.accessibilityState.selected;
      expect(selected("p1", "Untitled.md")).toBe(true);
      expect(selected("p0", "North.md")).toBe(true);
      await view.unmount();
    });

    it("splits right into a focused pane on the same document, and closes it back into its neighbour", async () => {
      jest.useFakeTimers();
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
      expect(menus().paneCommandState).toEqual({ canSplitDown: false, canSplitRight: false, hasOtherPanes: false });
      await measure(view);
      expect(menus().paneCommandState).toEqual({ canSplitDown: true, canSplitRight: true, hasOtherPanes: false });

      await act(async () => menus().paneCommands.splitRight());
      expect(view.getByTestId("markdown-pane-p1")).toBeTruthy();
      expect(menus().paneCommandState.hasOtherPanes).toBe(true);
      // The sidebar hides for single-file windows, so the cards keep a 6 pt gutter on every side but the top.
      expect(paneStyle(view, "p0")).toEqual({ height: 794, left: 6, top: 0, width: 594 });
      expect(paneStyle(view, "p1")).toEqual({ height: 794, left: 606, top: 0, width: 594 });
      await fireEvent.press(view.getByLabelText("Show Sidebar"));
      expect(view.getByLabelText("Hide Sidebar")).toBeTruthy();
      expect(paneStyle(view, "p0").left).toBe(6);

      const tabsOf = (paneId: string) => within(paneRect(view, paneId)).queryAllByLabelText(/\.md$/).filter(node => node.props.accessibilityRole === "tab").map(node => node.props.accessibilityLabel);
      expect(tabsOf("p1")).toEqual(["a.md"]);

      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().layout).toEqual(expect.objectContaining({ focused: "p1", root: expect.objectContaining({ axis: "horizontal" }) }));

      await act(async () => menus().paneCommands.closePane());
      expect(view.queryByTestId("markdown-pane-p1")).toBeNull();
      expect(paneStyle(view, "p0").width).toBe(1194);
      expect(menus().paneCommandState.hasOtherPanes).toBe(false);
      await view.unmount();
      jest.useRealTimers();
    });

    it("reserves dock width without replacing either editor or saving a different split", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      await measure(view);
      await act(async () => menus().paneCommands.splitRight());
      const first = paneRect(view, "p0");
      const second = paneRect(view, "p1");

      await act(async () => menus().onToggleAssistant());
      expect(mockMarkdownDocument.mock.calls.at(-1)?.[0]).toMatchObject({ preserveEditingOnBlur: true, freezeSelection: false });
      expect(view.getAllByTestId("markdown-document-input-surface").every(surface => surface.props.pointerEvents === "auto")).toBe(true);
      const dock = () => StyleSheet.flatten(view.getByTestId("markdown-assistant-dock").props.style).width.value;
      expect(dock()).toBe(320);
      expect(paneStyle(view, "p1").width).toBe(434);
      await fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 620 } } });
      expect(dock()).toBe(162);
      expect(paneStyle(view, "p0").width).toBe(220);
      expect(paneStyle(view, "p1").width).toBe(220);
      expect(paneRect(view, "p0")).toBe(first);
      expect(paneRect(view, "p1")).toBe(second);

      const panel = view.getByTestId("markdown-assistant-panel");
      await fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 520 } } });
      expect(dock()).toBe(0);
      expect(panel.props.accessibilityElementsHidden).toBe(true);
      expect(menus().assistantEnabled).toBe(true);
      await fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 620 } } });
      expect(dock()).toBe(162);
      expect(view.getByTestId("markdown-assistant-panel")).toBe(panel);
      expect(panel.props.accessibilityElementsHidden).toBe(false);

      await fireEvent(view.getByLabelText("Close Assistant"), "buttonPress");
      expect(view.queryByTestId("markdown-assistant-dock")).toBeNull();
      expect(mockSession.documentCommandsRef.current.focus).toHaveBeenCalled();
      expect(mockMarkdownDocument.mock.calls.at(-1)?.[0]).toMatchObject({ preserveEditingOnBlur: false });
      expect(paneStyle(view, "p1").width).toBe(301);
      expect(paneRect(view, "p0")).toBe(first);
      expect(paneRect(view, "p1")).toBe(second);

      await fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 520 } } });
      expect(menus().assistantEnabled).toBe(false);
      await act(async () => menus().onToggleAssistant());
      expect(view.queryByTestId("markdown-assistant-dock")).toBeNull();
      await view.unmount();
    });

    it("checks both dirty panes before allowing their window to close", async () => {
      const { createPaneLayout, openPaneTab, splitPane } = jest.requireActual("@legend-apps/workspace");
      const layout = createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md"] });
      mockSavedPaneLayout = openPaneTab(splitPane(layout, "horizontal"), "p1", "/docs/b.md");

      const makeDirtySession = (filename: string) => {
        const sessionState$ = observable({ ...mockSessionState$.peek(), filename, isDirty: true });
        return {
          ...mockSession,
          sessionState$,
          prepareCurrentDocumentForClose: jest.fn(async () => {
            sessionState$.isDirty.set(false);
            return true;
          }),
        };
      };
      const first = makeDirtySession("/docs/a.md");
      const second = makeDirtySession("/docs/b.md");
      second.prepareCurrentDocumentForClose.mockResolvedValueOnce(false);
      const sessions = [first, second];
      mockUseMarkdownDocumentSession.mockImplementation(() => {
        const [session] = React.useState(() => sessions.shift()!);
        return session;
      });

      let guard: Parameters<typeof beforeWindowClose>[1] | undefined;
      const remove = jest.fn(async () => { guard = undefined; });
      mockBeforeWindowClose.mockImplementation(async (_windowId, handler) => {
        if (guard) throw Object.assign(new Error("Window already has a close guard"), { code: "E_BUSY" });
        guard = handler;
        return { remove };
      });

      const view = await render(<MarkdownEditorWindow />);
      try {
        await act(async () => { expect(await guard!()).toBe(false); });
        expect(first.prepareCurrentDocumentForClose).toHaveBeenCalledWith(expect.objectContaining({ autosaveEnabled: true, reason: "close" }));
        expect(second.prepareCurrentDocumentForClose).toHaveBeenCalledWith(expect.objectContaining({ autosaveEnabled: true, reason: "close" }));
        expect(first.sessionState$.isDirty.peek()).toBe(false);
        expect(second.sessionState$.isDirty.peek()).toBe(true);

        await act(async () => { expect(await guard!()).toBe(true); });
        expect(second.sessionState$.isDirty.peek()).toBe(false);
        expect(mockBeforeWindowClose).toHaveBeenCalledTimes(1);
        expect(mockBeforeWindowClose).toHaveBeenCalledWith("markdown-editor", expect.any(Function), expect.any(Object));
      } finally {
        await view.unmount();
        mockSavedPaneLayout = undefined;
        mockUseMarkdownDocumentSession.mockImplementation(() => mockSession);
        mockBeforeWindowClose.mockResolvedValue({ remove: jest.fn(async () => {}) });
      }
      expect(remove).toHaveBeenCalledTimes(1);
    });

    it("restores saved panes, tabs and focus in the main window", async () => {
      const { createPaneLayout, openPaneTab, splitPane } = jest.requireActual("@legend-apps/workspace");
      const saved = splitPane(splitPane(createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md"] }), "horizontal"), "vertical");
      mockSavedPaneLayout = JSON.parse(JSON.stringify({ ...openPaneTab(saved, "p2", "/docs/c.md"), focused: "p1" }));
      const view = await render(<MarkdownEditorWindow />);
      expect(["p0", "p1", "p2"].map(id => !!view.queryByTestId(`markdown-pane-${id}`))).toEqual([true, true, true]);
      await measure(view);
      expect(paneStyle(view, "p2").top).toBe(397);
      expect(mockSession.openSelectedFile).toHaveBeenCalledWith("/docs/c.md");
      await view.unmount();

      // Another window never takes the main window's panes.
      const other = await render(<MarkdownEditorWindow windowId="markdown-editor-2" />);
      expect(other.queryByTestId("markdown-pane-p1")).toBeNull();
      await other.unmount();
    });

    it("drags tabs between panes: onto a bar slot, onto an edge to split, closing an emptied pane", async () => {
      jest.useFakeTimers();
      const { createPaneLayout, openPaneTab, splitPane } = jest.requireActual("@legend-apps/workspace");
      const saved = openPaneTab(splitPane(createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md", "/docs/b.md"] }), "horizontal"), "p1", "/docs/c.md");
      mockSavedPaneLayout = JSON.parse(JSON.stringify({ ...saved, panes: { ...saved.panes, p1: { active: "/docs/c.md", paths: ["/docs/c.md"] } } }));
      const view = await render(<MarkdownEditorWindow />);
      await measure(view);
      type Node = ReturnType<typeof paneRect>;
      const findAll = (node: Node, match: (node: Node) => boolean): Node[] => [
        ...(match(node) ? [node] : []),
        ...node.children.flatMap(child => typeof child === "string" ? [] : findAll(child as Node, match)),
      ];
      const drag = (paneId: string, path: string) => act(async () => {
        findAll(paneRect(view, paneId), node => node.props.source?.data?.["application/x-legend-markdown-tab"] === path)[0].props.onDragStart();
      });
      const targets = (paneId: string) => findAll(paneRect(view, paneId), node => typeof node.props.onDrop === "function");
      const tabsOf = (paneId: string) => within(paneRect(view, paneId)).queryAllByLabelText(/\.md$/).filter(node => node.props.accessibilityRole === "tab").map(node => node.props.accessibilityLabel);

      // Onto p1's right edge: p1 splits and the new pane holds just the tab.
      await drag("p0", "/docs/b.md");
      const card = targets("p1").find(node => node.props.onLayout)!;
      await act(async () => card.props.onLayout({ nativeEvent: { layout: { height: 770, width: 594 } } }));
      await act(async () => card.props.onDragOver({ operation: "move", x: 580, y: 300 }));
      await act(async () => card.props.onDrop({ operation: "move", x: 580, y: 300 }));
      expect(tabsOf("p0")).toEqual(["a.md"]);
      expect(tabsOf("p2")).toEqual(["b.md"]);
      expect(paneStyle(view, "p2").left).toBeGreaterThan(paneStyle(view, "p1").left);

      // Onto p0's bar before a.md: p1 loses its last tab and closes; its shown document is saved first.
      mockSession.prepareCurrentDocumentForClose.mockClear();
      await drag("p1", "/docs/c.md");
      await act(async () => targets("p0").find(node => !node.props.onLayout)!.props.onDrop({ operation: "move", x: -10, y: 10 }));
      expect(mockSession.prepareCurrentDocumentForClose).toHaveBeenCalledWith(expect.objectContaining({ autosaveEnabled: true, reason: "close" }));
      expect(view.queryByTestId("markdown-pane-p1")).toBeNull();
      expect(tabsOf("p0")).toEqual(["c.md", "a.md"]);

      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().layout).toEqual(expect.objectContaining({
        focused: "p0",
        panes: { p0: { active: "/docs/c.md", paths: ["/docs/c.md", "/docs/a.md"] }, p2: { active: "/docs/b.md", paths: ["/docs/b.md"] } },
      }));
      await view.unmount();
    });

    it("resizes live while dragging a divider and evens a split on double-click", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      await measure(view);
      await act(async () => menus().paneCommands.splitRight());
      const divider = view.getByLabelText("Resize panes side by side");
      await act(async () => {
        divider.props.onPanResponderGrant();
        divider.props.onPanResponderMove({}, { dx: -120, dy: 0 });
      });
      expect(paneStyle(view, "p0").width).toBe(474);
      await act(async () => divider.props.onPanResponderMove({}, { dx: -2000, dy: 0 }));
      expect(paneStyle(view, "p0").width).toBe(220);
      await act(async () => divider.props.onPanResponderMove({}, { dx: 2000, dy: 0 }));
      expect(paneStyle(view, "p1").width).toBe(220);
      await act(async () => divider.props.onPanResponderRelease());
      const timing = holdGlides();
      for (let click = 0; click < 2; click++) {
        await act(async () => {
          divider.props.onPanResponderGrant();
          divider.props.onPanResponderRelease();
        });
      }
      expect(paneStyle(view, "p1").width).toBe(220);
      expect(paneContentWidth(view, "p0")).toBe(594);
      expect(paneContentWidth(view, "p1")).toBeUndefined();
      for (const paneId of ["p0", "p1"]) {
        expect(timing).toHaveBeenCalledWith(paneAnimatedStyle(view, paneId).width, expect.objectContaining({ toValue: 594 }));
      }
      await view.unmount();
    });

    it.each([false, true])("lays out pane content as the Assistant toggles from open=%s", async (initiallyOpen) => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      await measure(view);
      if (initiallyOpen) await act(async () => menus().onToggleAssistant());

      const timing = holdGlides();
      await act(async () => menus().onToggleAssistant());

      const dockStyle = StyleSheet.flatten(view.getByTestId("markdown-assistant-dock").props.style);
      expect(dockStyle.width.value).toBe(initiallyOpen ? 320 : 0);
      expect(paneStyle(view, "p0").width).toBe(initiallyOpen ? 874 : 1194);
      expect(paneContentWidth(view, "p0")).toBe(initiallyOpen ? undefined : 874);
      expect(timing).toHaveBeenCalledWith(paneAnimatedStyle(view, "p0").width, expect.objectContaining({ toValue: initiallyOpen ? 1194 : 874 }));
      await view.unmount();
    });

    it("updates pane content from ready sidebar metrics before onLayout", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
      await measure(view);
      const splitView = view.root!.children[0] as TestInstance;
      const resize = (phase: "provisional" | "ready") => fireEvent(splitView, "resize", {
        contentHeight: 700, contentWidth: 800, phase,
      });

      await resize("provisional");
      expect(paneStyle(view, "p0").width).toBe(1194);
      await resize("ready");
      expect(paneStyle(view, "p0").width).toBe(788);
      expect(paneStyle(view, "p0").height).toBe(694);
      await view.unmount();
    });

    it("keeps a stacked pane tall enough for Open File under the chrome theme's tab bar", async () => {
      for (const [titleBarHeight, minHeight] of [[36, 156], [80, 200]]) {
        mockChromeTheme.titleBarHeight = titleBarHeight;
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
        await measure(view);
        await act(async () => menus().paneCommands.splitDown());
        const divider = view.getByLabelText("Resize stacked panes");
        await act(async () => {
          divider.props.onPanResponderGrant();
          divider.props.onPanResponderMove({}, { dx: 0, dy: 2000 });
        });
        expect(paneStyle(view, "p1").height).toBe(minHeight);
        await view.unmount();
      }
      mockChromeTheme.titleBarHeight = 36;
    });

    it("closes a split pane once Close Tab empties it, keeping focus on the neighbour", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
      await measure(view);
      await act(async () => menus().paneCommands.splitDown());
      expect(view.getByTestId("markdown-pane-p1")).toBeTruthy();
      await act(async () => menus().paneCommands.closeTab());
      expect(view.queryByTestId("markdown-pane-p1")).toBeNull();
      expect(menus().paneCommandState.hasOtherPanes).toBe(false);
      await view.unmount();
    });
  });
});

describe("MarkdownEditorWindow save identity", () => {
  const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
  const menu = () => useMarkdownMenus.mock.lastCall[0] as Parameters<typeof import("../useMarkdownMenus").useMarkdownMenus>[0];
  const saveAs = jest.fn(async (_path: string) => {});
  const draft = "/test-drafts/Untitled.md";
  const destination = "/docs/copy.md";
  const tab = (view: Awaited<ReturnType<typeof render>>, label: string) =>
    view.queryAllByLabelText(label).find(node => node.props.accessibilityRole === "tab");

  beforeEach(() => {
    (globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ = true;
    mockUseMarkdownDocumentSession.mockImplementation(jest.requireActual("../useMarkdownDocumentSession").useMarkdownDocumentSession);
    mockMarkdownDocument.mockImplementation(props => {
      const { commandsRef, filename } = props as MarkdownDocumentProps;
      React.useEffect(() => {
        if (!commandsRef || typeof commandsRef === "function") return;
        commandsRef.current = { saveAs, commitAndBlurActiveBlock: jest.fn() } as unknown as NonNullable<typeof commandsRef.current>;
        return () => { commandsRef.current = null; };
      }, [commandsRef]);
      return <Text>{`document:${filename}`}</Text>;
    });
    jest.mocked(createMarkdownDraft).mockReturnValue(draft);
    jest.mocked(saveFileDialog).mockReset();
    jest.mocked(removeMarkdownDraft).mockClear();
    saveAs.mockClear();
  });

  afterEach(() => {
    mockUseMarkdownDocumentSession.mockImplementation(() => mockSession);
    mockMarkdownDocument.mockImplementation(() => <Text>markdown-document</Text>);
    mockAutosave = "enabled";
    mockSavedPaneLayout = undefined;
  });

  it.each(["draft", "file"] as const)("preserves the mounted document after saving a %s under a new path", async source => {
    const original = source === "draft" ? draft : "/docs/original.md";
    const view = await render(<MarkdownEditorWindow files={source === "draft" ? [] : [original]} />);
    if (source === "draft") await act(async () => menu().onNewFile());
    const document = view.getByText(`document:${original}`);
    const save = source === "draft" ? menu().onSaveDocument : menu().onSaveDocumentAs;
    await act(async () => { menu().sessionState$.isDirty.set(true); });
    jest.mocked(saveFileDialog).mockResolvedValueOnce({ canceled: true });
    await act(async () => { expect(await save()).toBe(false); });
    expect(view.getByText(`document:${original}`)).toBe(document);
    expect(menu().sessionState$.isDirty.peek()).toBe(true);

    jest.mocked(saveFileDialog).mockResolvedValueOnce({ canceled: false, path: destination });
    await act(async () => { expect(await save()).toBe(true); });
    expect(view.getByText(`document:${destination}`)).toBe(document);
    expect(tab(view, "copy.md")?.props.accessibilityState.selected).toBe(true);
    expect(menu().sessionState$.isDirty.peek()).toBe(false);
    expect(saveAs).toHaveBeenCalledWith(destination);
    if (source === "draft") expect(removeMarkdownDraft).toHaveBeenCalledWith(draft);
    else expect(removeMarkdownDraft).not.toHaveBeenCalled();

    await fireEvent.press(view.getByLabelText("Close copy.md"));
    expect(view.queryByText(`document:${destination}`)).toBeNull();
    jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: [destination] });
    await act(async () => menu().onOpenDocument());
    expect(view.getByText(`document:${destination}`)).not.toBe(document);
    await view.unmount();
  });

  it.each([true, false])("keeps the destination when closing a draft into it (visited: %s)", async visited => {
    const view = await render(<MarkdownEditorWindow files={[destination, ...(visited ? [] : ["/docs/other.md"])]} />);
    const document = view.queryByText(`document:${destination}`);
    await act(async () => menu().onNewFile());
    await act(async () => { menu().sessionState$.isDirty.set(true); });
    jest.mocked(confirmDirtyDocumentTransition).mockResolvedValueOnce("cancel");
    await fireEvent.press(view.getByLabelText("Close Untitled.md"));
    expect(tab(view, "Untitled.md")?.props.accessibilityState.selected).toBe(true);

    jest.mocked(confirmDirtyDocumentTransition).mockResolvedValueOnce("save");
    jest.mocked(saveFileDialog).mockResolvedValueOnce({ canceled: false, path: destination });
    await fireEvent.press(view.getByLabelText("Close Untitled.md"));
    expect(tab(view, "Untitled.md")).toBeUndefined();
    expect(tab(view, "copy.md")?.props.accessibilityState.selected).toBe(true);
    const savedDocument = view.getByText(`document:${destination}`);
    if (visited) expect(savedDocument).toBe(document);
    expect(saveAs).toHaveBeenCalledWith(destination);
    expect(removeMarkdownDraft).toHaveBeenCalledWith(draft);
    await view.unmount();
  });

  it("renames both panes without remounting the document and preserves the extension", async () => {
    const { createPaneLayout, splitPane } = jest.requireActual("@legend-apps/workspace");
    const original = "/docs/Project Notes.MD";
    const renamed = "/docs/Release Notes.MD";
    mockSavedPaneLayout = splitPane(createPaneLayout({ active: original, paths: [original] }), "horizontal");
    const onRenamed = new Set<NonNullable<MarkdownDocumentProps["onFileRenamed"]>>();
    const renameFile = jest.fn(async (_basename: string, prepareRename?: PrepareMarkdownFileRename) => {
      const finishRename = prepareRename?.(original, renamed);
      onRenamed.forEach(callback => callback(renamed));
      finishRename?.();
    });
    mockMarkdownDocument.mockImplementation(props => {
      const { commandsRef, filename, onFileRenamed, onDirtyChange } = props as MarkdownDocumentProps;
      React.useEffect(() => {
        if (!commandsRef || typeof commandsRef === "function" || !onFileRenamed) return;
        onRenamed.add(onFileRenamed);
        commandsRef.current = { renameFile, commitAndBlurActiveBlock: jest.fn() } as unknown as NonNullable<typeof commandsRef.current>;
        onDirtyChange?.(true);
        return () => { onRenamed.delete(onFileRenamed); commandsRef.current = null; };
      }, [commandsRef, onDirtyChange, onFileRenamed]);
      return <Text>{`document:${filename}`}</Text>;
    });
    const view = await render(<MarkdownEditorWindow />);
    const panes = ["p0", "p1"].map(id => within(view.getByTestId(`markdown-pane-${id}`)));
    const [left, right] = panes.map(pane => pane.getByText(`document:${original}`));
    const title = panes[0]!.getByLabelText("Document filename");
    expect(title.props.value).toBe("Project Notes");

    await fireEvent.changeText(title, "Release Notes");
    await fireEvent(title, "submitEditing");
    expect(renameFile).toHaveBeenCalledWith("Release Notes.MD", prepareMarkdownFileRename);
    expect(panes[0]!.getByText(`document:${renamed}`)).toBe(left);
    expect(panes[1]!.getByText(`document:${renamed}`)).toBe(right);
    expect(view.getAllByLabelText("Document filename").map(node => node.props.value)).toEqual(["Release Notes", "Release Notes"]);
    expect(view.getAllByLabelText("Release Notes.MD").filter(node => node.props.accessibilityRole === "tab")).toHaveLength(2);
    expect(menu().sessionState$.watchedFilename.peek()).toBe(renamed);
    expect(menu().sessionState$.isDirty.peek()).toBe(true);
  });

  it.each([
    { directory: "/docs", leaf: "Original.md", foldsCase: false, followsRename: true },
    { directory: "/alias", leaf: "Original.md", foldsCase: false, followsRename: true },
    { directory: "/alias", leaf: "original.md", foldsCase: true, followsRename: true },
    { directory: "/docs", leaf: "original.md", foldsCase: false, followsRename: false },
  ])("renames only the same unopened file at $directory/$leaf (case insensitive: $foldsCase)", async ({
    directory, leaf, foldsCase, followsRename,
  }) => {
    const source = "/docs/Original.md";
    const renamed = "/docs/Renamed.md";
    let moved = false;
    const resolveFilePath = jest.mocked(nativeMarkdownDocumentAdapter.resolveFilePath!);
    resolveFilePath.mockImplementation(path => {
      const resolved = path.replace(/^\/alias\//, "/docs/");
      return foldsCase && !moved && resolved === "/docs/original.md" ? source : resolved;
    });
    mockMarkdownDocument.mockImplementation(props => {
      const { commandsRef, filename, onFileRenamed } = props as MarkdownDocumentProps;
      React.useEffect(() => {
        if (!commandsRef || typeof commandsRef === "function") return;
        commandsRef.current = {
          renameFile: async (_basename: string, prepareRename?: PrepareMarkdownFileRename) => {
            const finishRename = prepareRename?.(source, renamed);
            moved = true;
            onFileRenamed?.(renamed);
            finishRename?.();
          },
          commitAndBlurActiveBlock: jest.fn(),
        } as unknown as NonNullable<typeof commandsRef.current>;
        return () => { commandsRef.current = null; };
      }, [commandsRef, onFileRenamed]);
      return <Text>{`document:${filename}`}</Text>;
    });
    try {
      const view = await render(<>
        <MarkdownEditorWindow files={[source]} windowId="markdown-editor-2" />
        <MarkdownEditorWindow files={["/docs/Other.md", `${directory}/${leaf}`]} windowId="markdown-editor-3" />
      </>);
      expect(view.getAllByText(`document:${source}`)).toHaveLength(1);
      const input = view.getAllByLabelText("Document filename").find(node => node.props.value === "Original")!;
      await fireEvent.changeText(input, "Renamed");
      await fireEvent(input, "submitEditing");
      const tabs = view.getAllByLabelText("Renamed.md").filter(node => node.props.accessibilityRole === "tab");
      expect(tabs).toHaveLength(followsRename ? 2 : 1);
      const nextLeaf = followsRename ? "Renamed.md" : leaf;
      const background = view.getAllByLabelText(nextLeaf).find(
        node => node.props.accessibilityRole === "tab" && !node.props.accessibilityState.selected,
      )!;
      await fireEvent.press(background);
      expect(view.getAllByText(`document:${directory}/${nextLeaf}`)).toHaveLength(directory === "/docs" && followsRename ? 2 : 1);
    } finally {
      resolveFilePath.mockImplementation(path => path);
    }
  });

  it("uses the real destination for an unopened alias of a now-moved file symlink's target", async () => {
    const source = "/elsewhere/Original.md";
    const destination = "/elsewhere/Renamed.md";
    let moved = false;
    const resolveFilePath = jest.mocked(nativeMarkdownDocumentAdapter.resolveFilePath!);
    resolveFilePath.mockImplementation(path => path === "/alias/Link.md" && !moved
      ? source : path.replace(/^\/alias\//, "/docs/"));
    const view = await render(
      <MarkdownEditorWindow files={["/docs/Other.md", "/alias/Link.md"]} windowId="markdown-editor-3" />,
    );
    try {
      await act(async () => {
        const finishRename = prepareMarkdownFileRename(source, destination);
        moved = true;
        finishRename();
      });
      const renamed = view.getAllByLabelText("Renamed.md").find(node => node.props.accessibilityRole === "tab")!;
      await fireEvent.press(renamed);
      expect(view.getByText("document:/elsewhere/Renamed.md")).toBeTruthy();
    } finally {
      resolveFilePath.mockImplementation(path => path);
    }
  });

  it("routes consumed Escape to the title while Assistant preserves an active body block", async () => {
    const view = await render(<MarkdownEditorWindow files={["/docs/Original.md"]} />);
    await fireEvent(view.getByTestId("markdown-editor-area"), "layout", { nativeEvent: { layout: { height: 800, width: 1206 } } });
    await act(async () => menu().onToggleAssistant());
    expect(view.getByTestId("markdown-assistant-panel")).toBeTruthy();

    const document = mockMarkdownDocument.mock.lastCall![0] as MarkdownDocumentProps;
    expect(document.preserveEditingOnBlur).toBe(true);
    await act(async () => document.onCommandStateChange?.({ canCommitAndBlur: true, canRedo: false, canUndo: false }));
    const registration = jest.mocked(useRoutedHotkeys).mock.calls.filter(
      ([{ definitions }]) => definitions.some(({ id }) => id === "commit"),
    ).at(-1)![0];
    expect(registration.enabled).toBe(true);
    const escape = registration.handlers.commit!;
    const context = {} as Parameters<typeof escape>[0];
    mockSession.documentCommandsRef.current.commitAndBlurActiveBlock.mockClear();
    const title = view.getByLabelText("Document filename");

    await fireEvent.changeText(title, "Canceled");
    await act(async () => { escape(context); });
    const restoredTitle = view.getByLabelText("Document filename");
    expect(restoredTitle.props.value).toBe("Original");
    await fireEvent(restoredTitle, "blur");
    expect(mockSession.cancelTitleEditRef.current).toBeNull();
    expect(mockSession.renameCurrentDocument).not.toHaveBeenCalled();
    expect(mockSession.documentCommandsRef.current.commitAndBlurActiveBlock).not.toHaveBeenCalled();

    await view.unmount();
  });

  it("shows duplicate and illegal title errors, restores on blur, and cancels on Escape", async () => {
    const original = "/docs/Original.md";
    const renameFile = jest.fn(async () => { throw new Error("That filename already exists. Choose another name."); });
    const save = jest.fn(async () => {});
    mockMarkdownDocument.mockImplementation(props => {
      const { commandsRef } = props as MarkdownDocumentProps;
      React.useEffect(() => {
        if (!commandsRef || typeof commandsRef === "function") return;
        commandsRef.current = { renameFile, save, commitAndBlurActiveBlock: jest.fn() } as unknown as NonNullable<typeof commandsRef.current>;
        return () => { commandsRef.current = null; };
      }, [commandsRef]);
      return <Text>Existing body heading</Text>;
    });
    const view = await render(<MarkdownEditorWindow files={[original]} />);
    const input = view.getByLabelText("Document filename");
    expect(input.props.value).toBe("Original");

    await fireEvent.changeText(input, "Existing");
    await fireEvent(input, "submitEditing");
    expect(input.props.value).toBe("Existing");
    expect(view.getByText("That filename already exists. Choose another name.")).toBeTruthy();
    await fireEvent(input, "blur");
    expect(input.props.value).toBe("Original");
    expect(renameFile).toHaveBeenCalledTimes(1);
    expect(view.queryByText("That filename already exists. Choose another name.")).toBeNull();
    expect(view.getByText("Existing body heading")).toBeTruthy();
    await act(async () => { expect(await menu().onSaveDocument()).toBe(true); });
    expect(save).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(input, "invalid/title");
    await fireEvent(input, "blur");
    expect(input.props.value).toBe("Original");
    expect(view.getByText("Choose a valid filename without slashes, colons, or control characters.")).toBeTruthy();
    await fireEvent.changeText(input, "   ");
    await fireEvent(input, "submitEditing");
    expect(view.getByText("Enter a filename.")).toBeTruthy();
    await fireEvent.changeText(input, "Canceled");
    await fireEvent(input, "keyPress", { nativeEvent: { key: "Escape" } });
    await fireEvent(input, "blur");
    expect(input.props.value).toBe("Original");
    expect(renameFile).toHaveBeenCalledTimes(1);
  });

  it("uses an edited draft title in Save As without changing the draft identity", async () => {
    const view = await render(<MarkdownEditorWindow files={[]} />);
    expect(view.queryByLabelText("Document filename")).toBeNull();
    await act(async () => menu().onNewFile());
    const input = view.getByLabelText("Document filename");
    expect(input.props.value).toBe("Untitled");
    await fireEvent.changeText(input, "Field Notes");
    await fireEvent(input, "blur");
    expect(input.props.value).toBe("Field Notes");
    expect(view.getByText(`document:${draft}`)).toBeTruthy();
    expect(saveAs).not.toHaveBeenCalled();
    expect(removeMarkdownDraft).not.toHaveBeenCalled();
    jest.mocked(saveFileDialog).mockResolvedValueOnce({ canceled: true });
    await act(async () => { expect(await menu().onSaveDocument()).toBe(false); });
    expect(saveFileDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultName: "Field Notes.md" }));
    expect(input.props.value).toBe("Field Notes");
  });

  it("renames a restored tab independently of the same path in another pane", async () => {
    const { createPaneLayout, openPaneTab, focusPane, splitPane } = jest.requireActual("@legend-apps/workspace");
    const original = "/docs/original.md";
    const split = splitPane(createPaneLayout({ active: original, paths: [original] }), "horizontal");
    mockSavedPaneLayout = focusPane(openPaneTab(split, split.focused, destination), "p0");
    const view = await render(<MarkdownEditorWindow />);
    const left = within(view.getByTestId("markdown-pane-p0"));
    const right = within(view.getByTestId("markdown-pane-p1"));
    const sourceDocument = left.getByText(`document:${original}`);
    const otherDocument = right.getByText(`document:${destination}`);

    jest.mocked(saveFileDialog).mockResolvedValueOnce({ canceled: false, path: destination });
    await act(async () => { expect(await menu().onSaveDocumentAs()).toBe(true); });
    expect(left.getByText(`document:${destination}`)).toBe(sourceDocument);
    expect(right.getByText(`document:${destination}`)).toBe(otherDocument);

    jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: [original] });
    await act(async () => menu().onOpenDocument());
    // Open File replaces the renamed tab with a fresh editor for the original, and the other pane keeps its own tab.
    expect(left.getByText(`document:${original}`)).not.toBe(sourceDocument);
    expect(left.queryByText(`document:${destination}`, { includeHiddenElements: true })).toBeNull();
    expect(right.getByText(`document:${destination}`)).toBe(otherDocument);
    await view.unmount();
  });

  it.each(["enabled", "disabled"] as const)("protects the last dirty view when Open File replaces a pane with autosave %s", async autosave => {
    const { createPaneLayout, focusPane, splitPane } = jest.requireActual("@legend-apps/workspace");
    const original = "/docs/original.md";
    const document = {};
    const views = new Set<object>();
    const save = jest.fn(async () => {});
    const confirm = jest.mocked(confirmDirtyDocumentTransition);
    confirm.mockClear();
    mockAutosave = autosave;
    mockSavedPaneLayout = focusPane(splitPane(createPaneLayout({ active: original, paths: [original] }), "horizontal"), "p0");
    mockMarkdownDocument.mockImplementation(props => {
      const { commandsRef, filename, onDirtyChange } = props as MarkdownDocumentProps;
      React.useEffect(() => {
        if (!commandsRef || typeof commandsRef === "function" || filename !== original) return;
        const view = {};
        views.add(view);
        commandsRef.current = {
          save, getCloseState: () => ({ document, view, views }), commitAndBlurActiveBlock: jest.fn(),
        } as unknown as NonNullable<typeof commandsRef.current>;
        onDirtyChange?.(true);
        return () => {
          views.delete(view);
          commandsRef.current = null;
        };
      }, [commandsRef, filename, onDirtyChange]);
      return <Text>{`document:${filename}`}</Text>;
    });
    const pick = async () => {
      jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: [destination] });
      await act(async () => menu().onOpenDocument());
    };
    const rendered = await render(<MarkdownEditorWindow />);
    const left = within(rendered.getByTestId("markdown-pane-p0"));
    const right = within(rendered.getByTestId("markdown-pane-p1"));
    const peer = right.getByText(`document:${original}`);
    expect(views.size).toBe(2);
    await pick();
    expect(left.getByText(`document:${destination}`)).toBeTruthy();
    expect(right.getByText(`document:${original}`)).toBe(peer);
    expect(views.size).toBe(1);
    expect(save).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();

    await act(async () => fireEvent(rendered.getByTestId("markdown-pane-p1"), "startShouldSetResponderCapture"));
    if (autosave === "disabled") {
      confirm.mockResolvedValueOnce("cancel");
      await pick();
      expect(right.getByText(`document:${original}`)).toBe(peer);
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(save).not.toHaveBeenCalled();
      confirm.mockResolvedValueOnce("save");
    }
    await pick();
    expect(save).toHaveBeenCalledTimes(1);
    expect(right.getByText(`document:${destination}`)).toBeTruthy();
    expect(views.size).toBe(0);
    await rendered.unmount();
  });
});

// MARKDOWN-19: title in scroll header regression
describe("scroll header title placement", () => {
  beforeEach(() => {
    (globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ = true;
    mockMarkdownDocument.mockClear();
    mockWatchFiles.mockClear();
    mockWatchFiles.mockResolvedValue({ remove: jest.fn(async () => {}) });
    mockSession.cancelTitleEditRef.current = null;
    mockSessionState$.assign({ documentSource: "file", filename: "/docs/note.md", isDirty: false, conflict: null, lastError: null, saveState: "idle" });
  });

  afterEach(() => {
    mockAppearance = defaultAppearance;
  });

  function expectTitleStyle(input: TestInstance, { markdownStyle, markdownLayout }: MarkdownDocumentProps) {
    const { fontSize, lineHeight, fontWeight, marginBottom = 0 } = markdownStyle!.h1!;
    const headingSpacing = markdownLayout!.blockSpacing!.heading![1]!.marginBottom!;
    expect(StyleSheet.flatten(input.props.style)).toMatchObject({ fontSize, lineHeight, fontWeight });
    expect(StyleSheet.flatten(input.parent?.parent?.props.style)).toMatchObject({ marginBottom: marginBottom + headingSpacing });
  }

  it("matches the default document H1 style for the filename", async () => {
    const view = await render(<MarkdownEditorWindow files={["/docs/note.md"]} />);
    const docProps = mockMarkdownDocument.mock.lastCall![0];
    const h1 = docProps.markdownStyle?.h1;

    expect(h1).toEqual(expect.objectContaining({
      fontSize: expect.any(Number),
      lineHeight: expect.any(Number),
      fontWeight: "700",
      marginBottom: expect.any(Number),
    }));
    expectTitleStyle(view.getByLabelText("Document filename"), docProps);
  });

  it("updates the filename style when the document H1 size changes", async () => {
    const view = await render(<MarkdownEditorWindow files={["/docs/note.md"]} />);
    const initialH1 = mockMarkdownDocument.mock.lastCall?.[0].markdownStyle?.h1;
    mockAppearance = { ...defaultAppearance, fontSize: "xlarge" };
    await view.rerender(<MarkdownEditorWindow files={["/docs/note.md"]} />);

    const docProps = mockMarkdownDocument.mock.lastCall![0];
    const h1 = docProps.markdownStyle?.h1;

    expect(h1?.fontSize).toBeGreaterThan(initialH1!.fontSize!);
    expect(h1?.lineHeight).toBeGreaterThan(initialH1!.lineHeight!);
    expectTitleStyle(view.getByLabelText("Document filename"), docProps);
  });

  it("uses custom document H1 typography and spacing for the filename", async () => {
    const resolveStyle = markdownAppearance.getMarkdownStyleForAppearance;
    const customH1 = { lineHeight: 62, fontWeight: "500", marginBottom: 17 };
    const resolveCustomStyle = jest.spyOn(markdownAppearance, "getMarkdownStyleForAppearance")
      .mockImplementation((...args) => {
        const style = resolveStyle(...args);
        return { ...style, h1: { ...style.h1, ...customH1 } };
      });
    try {
      const view = await render(<MarkdownEditorWindow files={["/docs/note.md"]} />);
      const docProps = mockMarkdownDocument.mock.lastCall![0];
      const h1 = docProps.markdownStyle?.h1;

      expect(h1).toMatchObject(customH1);
      expectTitleStyle(view.getByLabelText("Document filename"), docProps);
    } finally {
      resolveCustomStyle.mockRestore();
    }
  });

  it("passes renderScrollHeader to MarkdownDocument so the title scrolls with body content", async () => {
    const view = await render(<MarkdownEditorWindow files={["/docs/note.md"]} />);
    const docProps = mockMarkdownDocument.mock.calls.at(-1)![0] as MarkdownDocumentProps;

    // Title is delivered via renderScrollHeader, not via a sibling prop
    expect(typeof docProps.renderScrollHeader).toBe("function");
    // The mock renders it, so it appears in the tree
    expect(view.getByLabelText("Document filename")).toBeTruthy();

    await view.unmount();
  });

  it("renderScrollHeader renders a MarkdownDocumentTitle with inScrollContent and the current filename", async () => {
    await render(<MarkdownEditorWindow files={["/docs/my-notes.md"]} />);
    const { renderScrollHeader } = mockMarkdownDocument.mock.calls.at(-1)![0] as MarkdownDocumentProps;
    expect(typeof renderScrollHeader).toBe("function");

    const headerView = await render(renderScrollHeader!() as React.ReactElement);
    const titleInput = headerView.getByLabelText("Document filename");
    // value is filename basename (no draftTitle in mock state)
    expect(titleInput.props.value).toContain("my-notes");
    // inScrollContent: outer wrapper must NOT apply its own maxWidth/paddingHorizontal
    const outerView = titleInput.parent?.parent;
    const flatStyle = StyleSheet.flatten(outerView?.props?.style ?? {}) as Record<string, unknown>;
    expect(flatStyle.paddingHorizontal).toBeUndefined();

    headerView.unmount();
  });

  it("wires cancelTitleEditRef through the scroll header so Escape/duplicate can cancel title edits", async () => {
    await render(<MarkdownEditorWindow files={["/docs/note.md"]} />);
    const { renderScrollHeader } = mockMarkdownDocument.mock.calls.at(-1)![0] as MarkdownDocumentProps;

    expect(mockSession.cancelTitleEditRef.current).toBeNull();

    const headerView = await render(renderScrollHeader!() as React.ReactElement);
    const titleInput = headerView.getByLabelText("Document filename");
    await act(async () => { fireEvent(titleInput, "focus"); });

    expect(mockSession.cancelTitleEditRef.current).not.toBeNull();
    expect(typeof mockSession.cancelTitleEditRef.current).toBe("function");

    headerView.unmount();
  });

  it("re-creates the scroll header when the filename changes so the title stays in sync", async () => {
    await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
    const firstProps = mockMarkdownDocument.mock.calls.at(-1)![0] as MarkdownDocumentProps;
    const firstHeader = firstProps.renderScrollHeader;

    await act(async () => { mockSessionState$.assign({ filename: "/docs/b.md" }); });

    const secondProps = mockMarkdownDocument.mock.calls.at(-1)![0] as MarkdownDocumentProps;
    expect(typeof secondProps.renderScrollHeader).toBe("function");

    const headerView = await render(secondProps.renderScrollHeader!() as React.ReactElement);
    expect(headerView.getByLabelText("Document filename").props.value).toContain("b");
    headerView.unmount();

    void firstHeader;
  });
});

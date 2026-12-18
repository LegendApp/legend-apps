import { act, fireEvent, render, within } from "@testing-library/react-native";
import { openFileDialog, saveFileDialog, showMessage } from "@legendapp/spark/dialogs";
import { getDirectory, list, readText, stat, watch, writeChunks } from "@legendapp/spark/files";
import { resolveCommand, runCommand } from "@legendapp/spark/processes";
import { useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { beforeWindowClose, listWindows, showWindow } from "@legendapp/spark/windows";
import { observable } from "@legendapp/state";
import React from "react";
import { Animated, Platform, StyleSheet, Text } from "react-native";
import type { TestInstance } from "test-renderer";
import { nativeMarkdownDocumentAdapter, type MarkdownDocumentCommands, type MarkdownDocumentProps, type MarkdownPassageReference, type MarkdownPassageStatus, type MarkdownPassageTarget, type PrepareMarkdownFileRename } from "@legend-apps/markdown-document";
import { MarkdownEditorWindow as Editor } from "../MarkdownEditorWindow";
import type { MarkdownEditorWindowProps } from "../markdownWindows";
import type { PaneLayout } from "@legend-apps/workspace";
import { confirmDirtyDocumentTransition } from "../confirmDirtyDocumentTransition";
import { createMarkdownDraft, removeMarkdownDraft } from "../markdownDrafts";
import * as markdownAppearance from "../markdownAppearance";
import { dispatchMarkdownEditorMenuAction, prepareMarkdownFileRename } from "../markdownEditorActions";
import { markdownComments } from "../markdownComments";
import { createMarkdownEditProposals } from "../markdownEditProposals";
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
const mockCapturePassage = jest.fn<void, [(reference: MarkdownPassageReference | null) => void]>();
const mockSnapshotPassage = jest.fn<ReturnType<import("@legend-apps/markdown-document").MarkdownDocumentCommands["snapshotPassage"]>, [MarkdownPassageReference]>();
const mockShowPassage = jest.fn<Promise<void>, [MarkdownPassageTarget, "preview" | "jump", (status: MarkdownPassageStatus) => void]>();
const mockGetPassageDocumentIdentity = jest.fn<ReturnType<MarkdownDocumentCommands["getPassageDocumentIdentity"]>, []>();
const mockPreparePassageEdit = jest.fn<ReturnType<MarkdownDocumentCommands["preparePassageEdit"]>, Parameters<MarkdownDocumentCommands["preparePassageEdit"]>>();
const mockReadPassageDocument = jest.fn<ReturnType<MarkdownDocumentCommands["readPassageDocument"]>, []>();
const mockClearPassage = jest.fn();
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
      capturePassage: mockCapturePassage,
      snapshotPassage: mockSnapshotPassage,
      getPassageDocumentIdentity: mockGetPassageDocumentIdentity,
      readPassageDocument: mockReadPassageDocument,
      preparePassageEdit: mockPreparePassageEdit,
      showPassage: mockShowPassage,
      clearPassage: mockClearPassage,
      focus: jest.fn(),
      find: jest.fn(async () => true),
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
  titleFocused$: observable(false),
};

jest.mock("@legendapp/spark/windows", () => ({
  addWindowListener: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
  beforeWindowClose: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
  listWindows: jest.fn(async () => []),
  showWindow: jest.fn(async () => {}),
}));

jest.mock("@legendapp/spark/shortcuts/commands", () => ({ getDefaultHotkeyBindings: jest.requireActual("@legendapp/spark/shortcuts/commands").getDefaultHotkeyBindings, createHotkeyRouter: jest.fn(() => ({})), useRoutedHotkeys: jest.fn() }));

jest.mock("@legendapp/spark/processes", () => ({
  resolveCommand: jest.fn(),
  runCommand: jest.fn(),
}));

jest.mock("@legendapp/spark/files", () => ({
  getDirectory: jest.fn(async () => "/app-data"),
  list: jest.fn(async () => []),
  // These tests drive the list and stat path that hosts without listEntries use.
  listEntries: jest.fn(async () => { throw Object.assign(new Error("Unsupported"), { code: "E_UNSUPPORTED_PLATFORM" }); }),
  readText: jest.fn(),
  stat: jest.fn(async () => ({ type: "file", modifiedAt: 0, size: 0 })),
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
  MarkdownFormattingToolbar: ({ onAddComment, onAskAI, onSuggestEdit }: Pick<Parameters<typeof import("../MarkdownFormattingToolbar").MarkdownFormattingToolbar>[0], "onAddComment" | "onAskAI" | "onSuggestEdit">) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(React.Fragment, null,
      ...(Object.entries({ "Add Comment": onAddComment, "Ask AI": onAskAI, "Suggest Edit": onSuggestEdit }).flatMap(([label, onPress]) => onPress
        ? [React.createElement(Pressable, { key: label, accessibilityLabel: label, accessibilityRole: "button", onPress }, React.createElement(Text, null, label))]
        : [])),
      React.createElement(Text, null, "formatting-toolbar"),
    );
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
const mockCommentsStorage = new Map<string, string>();
jest.mock("../markdownStorage", () => ({ markdownStorage: {
  list: () => [],
  read: (path: string) => mockCommentsStorage.get(path),
  write: (path: string, value: string) => mockCommentsStorage.set(path, value),
} }));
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
let mockCommentsEnabled = false;
let mockChatEnabled = false;
let mockEditsEnabled = false;
let mockEditorialEnabled = false;

jest.mock("../markdownSettings", () => ({
  applyMarkdownThemeSetting: jest.fn(),
  getMarkdownPluginState: () => ({
    ...mockPluginState, builtInEnabled: {
      "so.legend.document-chat": mockChatEnabled,
      "so.legend.suggested-edits": mockEditsEnabled,
      "so.legend.editorial-review": mockEditorialEnabled,
    },
  }),
  useMarkdownPluginState: () => mockPluginState,
  useMarkdownBuiltInPluginEnabled: (id: string) => ({
    "so.legend.document-chat": mockChatEnabled,
    "so.legend.comments": mockCommentsEnabled,
    "so.legend.editorial-review": mockEditorialEnabled,
    "so.legend.suggested-edits": mockEditsEnabled,
  })[id],
  getMarkdownSidebarOpenSetting: () => true,
  setMarkdownSidebarOpenSetting: jest.fn(),
  useMarkdownAppearanceSettings: () => mockAppearance,
  useMarkdownAutosaveSetting: () => mockAutosave,
  useMarkdownBacklinksOpenSetting: () => false,
  useMarkdownChromeTheme: () => mockChromeTheme,
  useMarkdownDisplayThemeSetting: () => mockDisplayTheme,
  useMarkdownFormattingToolbarModeSetting: () => "selection",
  useMarkdownLayoutThemeSetting: () => "default",
  useMarkdownHotkeySettings: () => ({}),
  useMarkdownShowHiddenFilesSetting: () => false,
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

  it("creates a manual thread, routes passage events to its pane, and reopens the stored thread", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "macos" as typeof Platform.OS);
    const filename = "/docs/comment-fixture.md";
    const reference: MarkdownPassageReference = {
      pane: Symbol(), generation: 1, blockId: "b", markdown: "A **passage**",
      renderedText: "A passage", start: 2, end: 9, quote: "passage",
    };
    const { markdown, renderedText, start, end, quote } = reference;
    const passage = { markdown, renderedText, start, end, quote, blockIndex: 2, sourceHash: "fixture" };
    mockCapturePassage.mockImplementation(onCapture => onCapture(reference));
    mockSnapshotPassage.mockResolvedValue({ filename, passage });
    mockShowPassage.mockImplementation(async (_target, mode, onStatus) => {
      onStatus(mode === "preview" ? "ready" : "changed");
    });
    mockClearPassage.mockClear();
    mockMarkdownDocument.mockImplementation(props => props.renderSelectionToolbar?.({
      kind: "textSelection", blockId: "b", x: 0, y: 25, width: 100, height: 20,
    }) as React.ReactElement);
    const disabled = await render(<MarkdownEditorWindow files={[filename]} />);
    try {
      expect(disabled.queryByText("Add Comment")).toBeNull();
      expect(disabled.queryByText("Comments")).toBeNull();
      await disabled.unmount();
      mockCommentsEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      expect(view.queryByTestId("markdown-comments")).toBeNull();
      await fireEvent.press(view.getByText("Add Comment"));
      expect(mockSnapshotPassage).toHaveBeenCalledWith(reference);
      const composerFocused = () => jest.requireMock("../useMarkdownMenus").useMarkdownMenus.mock.calls.at(-1)[0].composerFocused$.peek();
      await fireEvent(view.getByLabelText("Comment"), "focus");
      expect(composerFocused()).toBe(true);
      await fireEvent.changeText(view.getByLabelText("Comment"), "Clarify the rollout date.");
      await fireEvent.press(view.getByText("Save Comment"));
      expect(composerFocused()).toBe(false);
      expect(view.getByText("Clarify the rollout date.")).toBeTruthy();
      expect(view.queryByText("Propose Edit")).toBeNull();
      const link = view.getByLabelText("Jump to passage: passage");
      await fireEvent(link, "hoverIn");
      expect(mockShowPassage).toHaveBeenLastCalledWith({ filename, passage }, "preview", expect.any(Function));
      await fireEvent(link, "focus");
      await fireEvent(link, "hoverOut");
      expect(mockClearPassage).not.toHaveBeenCalledWith(true);
      await fireEvent(link, "blur");
      expect(mockClearPassage).toHaveBeenLastCalledWith(true);
      await fireEvent.press(link);
      expect(mockShowPassage).toHaveBeenLastCalledWith({ filename, passage }, "jump", expect.any(Function));
      expect(view.getByText("Passage changed")).toBeTruthy();
      expect(view.getByText("passage")).toBeTruthy();
      const reply = view.getByLabelText("Reply");
      await fireEvent(reply, "focus");
      expect(composerFocused()).toBe(true);
      await fireEvent.changeText(reply, "Use Monday.");
      await fireEvent.press(view.getByText("Post Reply"));
      await fireEvent.press(view.getByText("Resolve"));
      expect(composerFocused()).toBe(false);
      expect(view.getByText("Reopen")).toBeTruthy();
      expect(view.queryByLabelText("Reply")).toBeNull();
      await view.unmount();
      expect(mockClearPassage).toHaveBeenLastCalledWith();

      const stored = JSON.parse(mockCommentsStorage.get("markdown-comments.json")!);
      expect(stored.byFilename[filename]).toEqual([{
        id: 1, passage, comment: "Clarify the rollout date.", replies: ["Use Monday."], resolved: true,
      }]);
      const reopened = await render(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(reopened.getByText("Comments"));
      expect(reopened.getByText("Use Monday.")).toBeTruthy();
      await fireEvent.press(reopened.getByText("Reopen"));
      expect(reopened.getByText("Comments (1)")).toBeTruthy();
      await fireEvent.press(reopened.getByText("Comments (1)"));
      expect(reopened.queryByTestId("markdown-comments")).toBeNull();
      await reopened.unmount();
      const unrelated = await render(<MarkdownEditorWindow files={["/other/comment-fixture.md"]} />);
      await fireEvent.press(unrelated.getByText("Comments"));
      expect(unrelated.queryByText("Clarify the rollout date.")).toBeNull();
      await unrelated.unmount();
    } finally {
      mockCommentsEnabled = false;
      mockCapturePassage.mockReset();
      mockSnapshotPassage.mockReset();
      mockShowPassage.mockReset();
      mockMarkdownDocument.mockImplementation(() => <Text>markdown-document</Text>);
      platform.restore();
    }
  });

  describe("Editorial Review", () => {
    const filename = "/docs/review-fixture.md";
    const identity = { pane: Symbol(), generation: 1, filename };
    const quote = "Most testers";
    const markdown = "Most testers finished early. Really really early.";
    const passage = { sourceQuote: true as const, markdown, quote, blockIndex: 0, sourceHash: "review-fixture" };
    const finding = { block: 0, quote, comment: "What share of the testers finished early?" };
    const model = jest.mocked(runCommand);
    const isCurrent = jest.fn(async () => true);
    const result = (findings: unknown[] = [finding]) => ({
      aborted: false, exit: { type: "exited" as const, code: 0 }, outputTruncated: false, stderr: new Uint8Array(),
      stdout: new TextEncoder().encode(JSON.stringify({ findings })), timedOut: false,
    });
    let restorePlatform: () => void;

    beforeEach(() => {
      const platform = jest.replaceProperty(Platform, "OS", "macos" as typeof Platform.OS);
      restorePlatform = () => platform.restore();
      isCurrent.mockReset().mockResolvedValue(true);
      mockGetPassageDocumentIdentity.mockReturnValue(identity);
      mockReadPassageDocument.mockResolvedValue({
        identity, sourceHash: passage.sourceHash, blocks: [markdown], isCurrent, cite: () => null,
        citeSaved: (block, excerpt) => block === 0 && excerpt === quote ? passage : null,
      });
      mockShowPassage.mockImplementation(async (_target, _mode, onStatus) => onStatus("ready"));
      jest.mocked(resolveCommand).mockResolvedValue("/usr/bin/claude");
    });

    afterEach(() => {
      mockEditorialEnabled = false;
      mockEditsEnabled = false;
      mockCommentsEnabled = false;
      mockGetPassageDocumentIdentity.mockReset();
      mockReadPassageDocument.mockReset();
      mockShowPassage.mockReset();
      model.mockReset();
      restorePlatform();
    });

    it("requires an explicit review and saves only verified findings to the single comments dock", async () => {
      const disabled = await render(<MarkdownEditorWindow files={[filename]} />);
      expect(disabled.queryByText("Review document")).toBeNull();
      expect(mockReadPassageDocument).not.toHaveBeenCalled();
      expect(model).not.toHaveBeenCalled();
      await disabled.unmount();

      mockEditorialEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      const dock = () => within(view.getByTestId("markdown-editorial-review"));
      markdownComments.add(filename, {
        markdown, renderedText: markdown, start: 0, end: quote.length, quote, blockIndex: 0, sourceHash: passage.sourceHash,
      }, "Manual feedback");
      expect(view.queryByText("Add Comment")).toBeNull();
      expect(view.getAllByText("Comments")).toHaveLength(1);
      await fireEvent.press(view.getByText("Review document"));
      await fireEvent(view.getByLabelText("Review focus"), "valueChange", { nativeEvent: { value: "sources" } });
      expect(mockReadPassageDocument).not.toHaveBeenCalled();
      expect(model).not.toHaveBeenCalled();
      model.mockResolvedValueOnce(result([
        finding, finding, { ...finding, quote: "really", comment: "Ambiguous feedback" },
        { ...finding, quote: "Invented", comment: "Unanchored feedback" },
        { ...finding, block: 1, comment: "Wrong block" },
      ]));
      await fireEvent(dock().getByLabelText("Run Review"), "buttonPress");
      const prompt = String(model.mock.calls[0][0].input);
      expect(JSON.parse(prompt.split("\n").at(-1)!)).toEqual({ focus: "sources", source: [markdown] });
      expect(prompt).not.toContain("Manual feedback");
      expect(dock().getAllByText(finding.comment)).toHaveLength(1);
      expect(dock().getByText("AI review · Claims needing a source")).toBeTruthy();
      expect(dock().queryByText("Ambiguous feedback")).toBeNull();
      expect(dock().queryByText("Unanchored feedback")).toBeNull();
      expect(dock().queryByText("Wrong block")).toBeNull();
      expect(markdownComments.threads(filename)).toHaveLength(1);

      await fireEvent.press(dock().getByLabelText(`Jump to passage: ${quote}`));
      expect(mockShowPassage).toHaveBeenLastCalledWith({ filename, passage }, "jump", expect.any(Function));
      await fireEvent.press(view.getByText("Review document"));
      expect(markdownComments.threads(filename)).toHaveLength(1);
      await fireEvent.press(view.getByText("Review document"));
      expect(dock().queryByText(finding.comment)).toBeNull();
      await fireEvent(view.getByLabelText("Review focus"), "valueChange", { nativeEvent: { value: "sources" } });
      model.mockResolvedValueOnce(result());
      await fireEvent(dock().getByLabelText("Run Review"), "buttonPress");
      await fireEvent(dock().getByLabelText("Save as Comments"), "buttonPress");
      expect(view.queryByTestId("markdown-editorial-review")).toBeNull();
      const comments = within(view.getByTestId("markdown-comments"));
      expect(comments.getByText(finding.comment)).toBeTruthy();
      expect(comments.getByText("AI review · Claims needing a source")).toBeTruthy();
      mockShowPassage.mockClear();
      await fireEvent.press(comments.getByLabelText(`Jump to passage: ${quote}`));
      expect(mockShowPassage).toHaveBeenLastCalledWith({ filename, passage }, "jump", expect.any(Function));
      expect(comments.queryByText("Manual feedback")).toBeNull();
      expect(comments.queryByText("Propose Edit")).toBeNull();
      expect(markdownComments.threads(filename)).toHaveLength(2);
      expect(markdownComments.threads("/other/review-fixture.md")).toEqual([]);
      expect(mockPreparePassageEdit).not.toHaveBeenCalled();

      mockEditsEnabled = true;
      await view.rerender(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(comments.getByText("Propose Edit"));
      const edits = within(view.getByTestId("markdown-suggested-edits"));
      expect(edits.getByText(`From AI review: ${finding.comment}`)).toBeTruthy();
      expect(model).toHaveBeenCalledTimes(2);
      await view.unmount();
    });

    it("aborts on cancel, focus change, close and tab switch, and ignores replies after disabling", async () => {
      mockEditorialEnabled = true;
      const files = ["/other/another-review.md", filename];
      const view = await render(<MarkdownEditorWindow files={files} />);
      const selectTab = (name: string) => fireEvent.press(
        view.getAllByLabelText(name).find(node => node.props.accessibilityRole === "tab")!,
      );
      await selectTab("review-fixture.md");
      const dock = () => within(view.getByTestId("markdown-editorial-review"));
      await fireEvent.press(view.getByText("Review document"));
      let finish!: (reply: ReturnType<typeof result>) => void;
      const startReview = async () => {
        model.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        await fireEvent(dock().getByLabelText("Run Review"), "buttonPress");
        return model.mock.lastCall![0].signal;
      };
      let signal = await startReview();
      await fireEvent(dock().getByLabelText("Cancel"), "buttonPress");
      expect(signal?.aborted).toBe(true);
      await act(async () => finish(result()));
      expect(dock().queryByText(finding.comment)).toBeNull();

      signal = await startReview();
      await fireEvent(view.getByLabelText("Review focus"), "valueChange", { nativeEvent: { value: "repetition" } });
      expect(signal?.aborted).toBe(true);
      await act(async () => finish(result()));
      expect(dock().queryByText(finding.comment)).toBeNull();

      signal = await startReview();
      await fireEvent.press(view.getByText("Review document"));
      expect(signal?.aborted).toBe(true);
      await act(async () => finish(result()));
      await fireEvent.press(view.getByText("Review document"));
      expect(dock().queryByText(finding.comment)).toBeNull();

      signal = await startReview();
      await selectTab("another-review.md");
      expect(signal?.aborted).toBe(true);
      expect(view.queryByTestId("markdown-editorial-review")).toBeNull();
      await act(async () => finish(result()));
      await selectTab("review-fixture.md");
      expect(dock().queryByText(finding.comment)).toBeNull();

      await startReview();
      mockEditorialEnabled = false;
      await act(async () => finish(result()));
      expect(dock().queryByText(finding.comment)).toBeNull();
      await view.rerender(<MarkdownEditorWindow files={files} />);
      expect(view.queryByTestId("markdown-editorial-review")).toBeNull();
      expect(isCurrent).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("refuses findings for an edited snapshot or a different pane before writing", async () => {
      mockEditorialEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(view.getByText("Review document"));
      const dock = within(view.getByTestId("markdown-editorial-review"));
      const review = async () => {
        model.mockResolvedValueOnce(result());
        await fireEvent(dock.getByLabelText("Run Review"), "buttonPress");
      };
      const before = markdownComments.threads(filename);
      isCurrent.mockResolvedValueOnce(false);
      await review();
      expect(dock.queryByLabelText("Save as Comments")).toBeNull();

      await review();
      isCurrent.mockResolvedValueOnce(false);
      await fireEvent(dock.getByLabelText("Save as Comments"), "buttonPress");
      expect(dock.getByText("The document changed. Review it again before saving findings.")).toBeTruthy();
      expect(dock.queryByLabelText("Save as Comments")).toBeNull();
      expect(markdownComments.threads(filename)).toEqual(before);

      await review();
      let finish!: (current: boolean) => void;
      isCurrent.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      await fireEvent(dock.getByLabelText("Save as Comments"), "buttonPress");
      mockGetPassageDocumentIdentity.mockReturnValue({ ...identity, pane: Symbol() });
      await act(async () => finish(true));
      expect(dock.queryByLabelText("Save as Comments")).toBeNull();
      expect(markdownComments.threads(filename)).toEqual(before);
      await view.unmount();
    });
  });

  describe("Suggested Edits", () => {
    const filename = "/docs/edit-fixture.md";
    const identity = { pane: Symbol(), generation: 1, filename };
    const reference = {
      ...identity, blockId: "b", markdown: "Start Monday after the private announcement.",
      renderedText: "Start Monday after the private announcement.", start: 0, end: 12, quote: "Start Monday",
    };
    const { markdown, renderedText, start, end, quote } = reference;
    const saved = { filename, passage: { markdown, renderedText, start, end, quote, blockIndex: 0, sourceHash: "fixture" } };
    const model = jest.mocked(runCommand);
    const apply = jest.fn(() => true);
    const result = (output: unknown) => ({
      aborted: false, exit: { type: "exited" as const, code: 0 }, outputTruncated: false, stderr: new Uint8Array(),
      stdout: new TextEncoder().encode(JSON.stringify(output)), timedOut: false,
    });
    const payload = (index: number) => JSON.parse(String(model.mock.calls[index][0].input).split("\n").at(-1)!);
    let restorePlatform: () => void;

    async function instruct(view: Awaited<ReturnType<typeof render>>, text: string) {
      const field = view.getByLabelText("Edit instructions");
      await fireEvent(field, "textChange", { nativeEvent: { text, eventCount: field.props.eventCount + 1 } });
    }

    beforeEach(() => {
      const platform = jest.replaceProperty(Platform, "OS", "macos" as typeof Platform.OS);
      restorePlatform = () => platform.restore();
      mockGetPassageDocumentIdentity.mockReturnValue(identity);
      mockCapturePassage.mockImplementation(onCapture => onCapture(reference));
      mockSnapshotPassage.mockResolvedValue(saved);
      mockPreparePassageEdit.mockResolvedValue({
        target: reference,
        isCurrent: () => true,
        propose: replacement => ({ target: reference, replacement, apply }),
      });
      mockShowPassage.mockImplementation(async (_target, _mode, onStatus) => onStatus("ready"));
      mockMarkdownDocument.mockImplementation(props => props.renderSelectionToolbar?.({
        kind: "textSelection", blockId: "b", x: 0, y: 25, width: 100, height: 20,
      }) as React.ReactElement);
      jest.mocked(resolveCommand).mockResolvedValue("/usr/bin/claude");
      apply.mockReset().mockReturnValue(true);
    });

    afterEach(() => {
      mockEditsEnabled = false;
      mockChatEnabled = false;
      mockCommentsEnabled = false;
      mockGetPassageDocumentIdentity.mockReset();
      mockCapturePassage.mockReset();
      mockSnapshotPassage.mockReset();
      mockPreparePassageEdit.mockReset();
      mockShowPassage.mockReset();
      mockMarkdownDocument.mockImplementation(() => <Text>markdown-document</Text>);
      model.mockReset();
      restorePlatform();
    });

    it("opens from a selection or chat attachment and reviews each response before applying it", async () => {
      const disabled = await render(<MarkdownEditorWindow files={[filename]} />);
      expect(disabled.queryByText("Suggested Edits")).toBeNull();
      expect(disabled.queryByText("Suggest Edit")).toBeNull();
      await disabled.unmount();

      mockEditsEnabled = true;
      mockChatEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      const dock = () => within(view.getByTestId("markdown-suggested-edits"));
      await fireEvent.press(view.getByLabelText("Suggest Edit"));
      expect(model).not.toHaveBeenCalled();
      await instruct(view, "Move the start to Thursday.");
      model.mockResolvedValueOnce(result({ replacement: "Start Thursday" }));
      await fireEvent(dock().getByLabelText("Generate Suggestion"), "buttonPress");
      expect(mockPreparePassageEdit).toHaveBeenCalledWith(reference);
      expect(payload(0)).toEqual({ original: quote, instruction: "Move the start to Thursday." });
      expect(apply).not.toHaveBeenCalled();

      await fireEvent.press(view.getByLabelText("Ask AI"));
      await fireEvent(within(view.getByTestId("markdown-document-chat")).getByLabelText("Suggest Edit"), "buttonPress");
      expect(model).toHaveBeenCalledTimes(1);
      await instruct(view, "Move the start to Friday.");
      model.mockResolvedValueOnce(result({ replacement: "Start Friday" }));
      await fireEvent(dock().getByLabelText("Generate Suggestion"), "buttonPress");
      expect(mockPreparePassageEdit).toHaveBeenLastCalledWith(saved);
      expect(payload(1)).toEqual({ original: quote, instruction: "Move the start to Friday." });
      expect(dock().getAllByText("Suggested by AI")).toHaveLength(2);
      await fireEvent.press(dock().getAllByLabelText(`Jump to passage: ${quote}`)[0]);
      expect(mockShowPassage).toHaveBeenLastCalledWith(reference, "jump", expect.any(Function));

      await fireEvent(dock().getAllByLabelText("Dismiss")[0], "buttonPress");
      expect(dock().queryByText("Start Thursday")).toBeNull();
      expect(apply).not.toHaveBeenCalled();
      await fireEvent(dock().getByLabelText("Apply"), "buttonPress");
      expect(apply).toHaveBeenCalledTimes(1);
      expect(dock().getByText("Edit applied. Use Undo in the editor to revert it.")).toBeTruthy();
      expect(dock().queryByText("Start Friday")).toBeNull();
      await view.unmount();
    });

    it("scopes comment feedback to its thread and reports a refused Apply", async () => {
      mockEditsEnabled = true;
      mockCommentsEnabled = true;
      const file = "/docs/edit-comment-fixture.md";
      const target = { ...saved, filename: file };
      mockGetPassageDocumentIdentity.mockReturnValue({ ...identity, filename: file });
      markdownComments.add(file, saved.passage, "Ask for the next business day.");
      const thread = markdownComments.threads(file)[0];
      markdownComments.reply(file, thread.id, "Use Tuesday.");
      markdownComments.add(file, saved.passage, "An unrelated comment.");
      const view = await render(<MarkdownEditorWindow files={[file]} />);
      await fireEvent.press(view.getByText("Comments (2)"));
      await fireEvent.press(view.getAllByText("Propose Edit")[0]);
      expect(model).not.toHaveBeenCalled();
      const dock = within(view.getByTestId("markdown-suggested-edits"));
      model.mockResolvedValueOnce(result({ replacement: "Start Tuesday", offset: 0 }));
      await fireEvent(dock.getByLabelText("Generate Suggestion"), "buttonPress");
      expect(dock.getByText("Claude returned an invalid suggestion. Try again.")).toBeTruthy();
      expect(dock.queryByLabelText("Apply")).toBeNull();

      model.mockResolvedValueOnce(result({ replacement: "Start Tuesday" }));
      await fireEvent(dock.getByLabelText("Generate Suggestion"), "buttonPress");
      expect(mockPreparePassageEdit).toHaveBeenLastCalledWith(target);
      expect(payload(1)).toEqual({
        original: quote, instruction: "", comment: "Ask for the next business day.", replies: ["Use Tuesday."],
      });
      expect(dock.getByText("From comment: Ask for the next business day.")).toBeTruthy();
      apply.mockReturnValueOnce(false);
      await fireEvent(dock.getByLabelText("Apply"), "buttonPress");
      expect(dock.getByText("The passage changed or the editor is busy. Check the passage and try again.")).toBeTruthy();
      expect(dock.queryByText(/Edit applied/)).toBeNull();
      expect(dock.getByLabelText("Dismiss")).toBeTruthy();
      await fireEvent(dock.getByLabelText("Open Comment Thread"), "buttonPress");
      const comments = within(view.getByTestId("markdown-comments"));
      expect(comments.getByText("Ask for the next business day.")).toBeTruthy();
      expect(comments.getByText("Use Tuesday.")).toBeTruthy();
      expect(view.queryByTestId("markdown-suggested-edits")).toBeNull();
      await view.unmount();
    });

    it("lets another app UI queue a review using the same feature and editor identity gates", async () => {
      const controller = createMarkdownEditProposals({
        current: mockSession.documentCommandsRef.current as unknown as MarkdownDocumentCommands,
      });
      controller.setActive(true);
      await expect(controller.review({ target: reference }, "Start Friday")).resolves.toBeUndefined();
      expect(mockPreparePassageEdit).not.toHaveBeenCalled();
      mockEditsEnabled = true;
      const previousProposals = controller.state$.proposals.peek();
      const id = (await controller.review({ target: reference }, "Start Friday"))!;
      expect(controller.state$.proposals.peek()).not.toBe(previousProposals);
      expect(controller.state$.proposals.peek()).toEqual([
        { id, target: reference, replacement: "Start Friday", fromAI: false, comment: undefined },
      ]);
      mockGetPassageDocumentIdentity.mockReturnValue({ ...identity, pane: Symbol() });
      expect(controller.apply(id)).toBe(false);
      expect(apply).not.toHaveBeenCalled();
      mockGetPassageDocumentIdentity.mockReturnValue(identity);
      expect(controller.apply(id)).toBe(true);
      expect(controller.apply(id)).toBe(false);
      expect(apply).toHaveBeenCalledTimes(1);
      expect(model).not.toHaveBeenCalled();
    });

    it("ignores canceled and stale model replies", async () => {
      mockEditsEnabled = true;
      const view = await render(<MarkdownEditorWindow files={["/other/another.md", filename]} />);
      const selectTab = (name: string) => fireEvent.press(
        view.getAllByLabelText(name).find(node => node.props.accessibilityRole === "tab")!,
      );
      await selectTab("edit-fixture.md");
      await fireEvent.press(view.getByLabelText("Suggest Edit"));
      await instruct(view, "Make the start date definite.");
      const dock = within(view.getByTestId("markdown-suggested-edits"));
      let finish!: (value: ReturnType<typeof result>) => void;
      const waitForReply = () => model.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      waitForReply();
      await fireEvent(dock.getByLabelText("Generate Suggestion"), "buttonPress");
      await fireEvent(dock.getByLabelText("Cancel"), "buttonPress");
      expect(model.mock.calls[0][0].signal?.aborted).toBe(true);
      await act(async () => finish(result({ replacement: "The start is Monday" })));
      expect(dock.queryByText("The start is Monday")).toBeNull();

      waitForReply();
      await fireEvent(dock.getByLabelText("Generate Suggestion"), "buttonPress");
      mockGetPassageDocumentIdentity.mockReturnValue({ ...identity, generation: 2 });
      await act(async () => finish(result({ replacement: "A stale reply" })));
      expect(dock.queryByText("A stale reply")).toBeNull();
      expect(dock.queryByLabelText("Cancel")).toBeNull();

      mockGetPassageDocumentIdentity.mockReturnValue(identity);
      waitForReply();
      await fireEvent(dock.getByLabelText("Generate Suggestion"), "buttonPress");
      const signal = model.mock.calls[2][0].signal;
      expect(signal?.aborted).toBe(false);
      await selectTab("another.md");
      expect(signal?.aborted).toBe(true);
      expect(view.queryByTestId("markdown-suggested-edits")).toBeNull();
      await act(async () => finish(result({ replacement: "A reply from another tab" })));
      await selectTab("edit-fixture.md");
      expect(view.queryByText("A reply from another tab")).toBeNull();
      await view.unmount();
    });
  });

  it("keeps writing tools out of the production editor even with saved opt-ins", async () => {
    const globals = globalThis as typeof globalThis & { __DEV__: boolean };
    const original = globals.__DEV__;
    globals.__DEV__ = false;
    mockCommentsEnabled = true;
    mockChatEnabled = true;
    mockEditsEnabled = true;
    mockEditorialEnabled = true;
    mockMarkdownDocument.mockImplementation(props => props.renderSelectionToolbar?.({
      kind: "textSelection", blockId: "b", x: 0, y: 25, width: 100, height: 20,
    }) as React.ReactElement);
    try {
      const view = await render(<MarkdownEditorWindow files={["/docs/release-fixture.md"]} />);
      for (const label of ["Comments", "Add Comment", "Ask", "Ask AI", "Suggested Edits", "Suggest Edit", "Review document"]) {
        expect(view.queryByText(label)).toBeNull();
        expect(view.queryByLabelText(label)).toBeNull();
      }
      await view.unmount();
    } finally {
      globals.__DEV__ = original;
      mockCommentsEnabled = false;
      mockChatEnabled = false;
      mockEditsEnabled = false;
      mockEditorialEnabled = false;
      mockMarkdownDocument.mockImplementation(() => <Text>markdown-document</Text>);
    }
  });

  describe("Document Chat", () => {
    const filename = "/docs/chat-fixture.md";
    const sameName = "/other/chat-fixture.md";
    const identity = { pane: Symbol(), generation: 1, filename };
    const reference: MarkdownPassageReference = {
      ...identity, blockId: "b", markdown: "A **public excerpt** with private neighboring text",
      renderedText: "A public excerpt with private neighboring text", start: 2, end: 16, quote: "public excerpt",
    };
    const { markdown, renderedText, start, end, quote } = reference;
    const passage = { markdown, renderedText, start, end, quote, blockIndex: 1, sourceHash: "fixture" };
    const documentTarget = { pane: identity.pane, generation: 1, blockId: "c", markdown: "outside selection", quote: "outside selection", sourceQuote: true as const };
    const cite = jest.fn((block: number, quote: string) => block === 2 && quote === "outside selection" ? documentTarget : null);
    const processResult = (answer: string, citations: unknown[] = []) => ({
      aborted: false, exit: { type: "exited" as const, code: 0 }, outputTruncated: false, stderr: new Uint8Array(),
      stdout: new TextEncoder().encode(JSON.stringify({ answer, citations })), timedOut: false,
    });
    const model = jest.mocked(runCommand);
    const input = (call: number) => String(model.mock.calls[call][0].input);
    const prompt = (call: number) => JSON.parse(input(call).split("\n").at(-1)!);

    async function ask(view: Awaited<ReturnType<typeof render>>, text: string) {
      const composer = view.getByLabelText("Ask about this document");
      await fireEvent(composer, "textChange", { nativeEvent: { text, eventCount: composer.props.eventCount + 1 } });
      await fireEvent(composer, "sparkTextInputSubmit");
    }

    beforeEach(() => {
      mockGetPassageDocumentIdentity.mockImplementation(() => ({ ...identity, filename: mockSessionState$.filename.peek()! }));
      mockReadPassageDocument.mockImplementation(async () => ({
        identity: mockGetPassageDocumentIdentity()!, sourceHash: "fixture", blocks: ["# Heading", markdown, "outside selection"], cite, citeSaved: () => null, isCurrent: async () => true,
      }));
      mockCapturePassage.mockImplementation(onCapture => onCapture(reference));
      mockSnapshotPassage.mockResolvedValue({ filename, passage, heading: "Heading" });
      mockShowPassage.mockImplementation(async (_target, mode, onStatus) => { onStatus(mode === "jump" ? "changed" : "ready"); });
      mockMarkdownDocument.mockImplementation(props => props.renderSelectionToolbar?.({
        kind: "textSelection", blockId: "b", x: 0, y: 25, width: 100, height: 20,
      }) as React.ReactElement);
      jest.mocked(resolveCommand).mockResolvedValue("/usr/bin/claude");
    });

    afterEach(() => {
      mockChatEnabled = false;
      mockCommentsEnabled = false;
      mockUseMarkdownDocumentSession.mockImplementation(() => mockSession);
      mockGetPassageDocumentIdentity.mockReset();
      mockReadPassageDocument.mockReset();
      mockCapturePassage.mockReset();
      mockSnapshotPassage.mockReset();
      mockShowPassage.mockReset();
      mockMarkdownDocument.mockImplementation(() => <Text>markdown-document</Text>);
      model.mockReset();
      cite.mockClear();
    });

    it("sends only by user command, isolates scopes and gives verified citations and retained quotes pane-local links", async () => {
      const disabled = await render(<MarkdownEditorWindow files={[filename]} />);
      expect(disabled.queryByText("Ask AI")).toBeNull();
      expect(disabled.queryByText("Ask")).toBeNull();
      await disabled.unmount();

      mockChatEnabled = true;
      mockCommentsEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(view.getByText("Add Comment"));
      expect(view.getByTestId("markdown-comments")).toBeTruthy();
      await fireEvent.press(view.getByText("Ask AI"));
      expect(view.queryByTestId("markdown-comments")).toBeNull();
      const dock = () => view.getByTestId("markdown-document-chat");
      expect(within(dock()).getByText("chat-fixture.md")).toBeTruthy();
      expect(within(dock()).getByText("Heading")).toBeTruthy();
      expect(within(dock()).getByText(quote)).toBeTruthy();
      expect(model).not.toHaveBeenCalled();
      const citeRequest = { block: 2, quote: "outside selection" };
      model.mockResolvedValueOnce(processResult("Document answer exposes outside selection", [
        citeRequest, citeRequest, { block: 2, quote: "invented" }, { block: -1, quote: "invalid" },
      ]));
      await ask(view, "Summarize the full document");
      expect(prompt(0)).toEqual({
        scope: "document", source: ["# Heading", markdown, "outside selection"], attachment: quote,
        question: "Summarize the full document", history: [],
      });
      expect(model.mock.calls[0][0]).toMatchObject({
        cwd: "/app-data", target: { type: "command", name: "claude" },
      });
      expect(view.getByText("Document answer exposes outside selection")).toBeTruthy();
      expect(view.queryByText("invented")).toBeNull();
      const citation = view.getByLabelText("Jump to passage: outside selection");
      await fireEvent(citation, "focus");
      expect(mockShowPassage).toHaveBeenLastCalledWith(documentTarget, "preview", expect.any(Function));
      await fireEvent.press(citation);
      expect(mockShowPassage).toHaveBeenLastCalledWith(documentTarget, "jump", expect.any(Function));
      expect(view.getByText("Passage changed")).toBeTruthy();
      expect(view.getByText("outside selection")).toBeTruthy();

      await fireEvent(view.getByLabelText("Chat scope"), "valueChange", { nativeEvent: { value: "selection" } });
      model.mockResolvedValueOnce(processResult("Selection answer", [{ block: 0, quote }, citeRequest]));
      await ask(view, "Summarize this excerpt");
      expect(prompt(1)).toEqual({ scope: "selection", source: [quote], question: "Summarize this excerpt", history: [] });
      expect(input(1)).not.toMatch(/private neighboring text|outside selection|Summarize the full document|Heading/);
      expect(mockReadPassageDocument).toHaveBeenCalledTimes(1);
      expect(within(dock()).getAllByLabelText(`Jump to passage: ${quote}`)).toHaveLength(4);
      model.mockResolvedValueOnce(processResult("Selection follow-up"));
      await ask(view, "Can you expand on that?");
      expect(prompt(2).history).toEqual([{ question: "Summarize this excerpt", answer: "Selection answer" }]);
      await fireEvent(view.getByLabelText("Remove attachment"), "buttonPress");
      expect(view.getByLabelText("Attach selection")).toBeTruthy();
      expect(within(dock()).getAllByText("Heading")).toHaveLength(3);
      await ask(view, "Nothing attached");
      expect(model).toHaveBeenCalledTimes(3);

      await fireEvent(view.getByLabelText("Chat scope"), "valueChange", { nativeEvent: { value: "document" } });
      model.mockResolvedValueOnce(processResult("New document turn"));
      await ask(view, "What else?");
      expect(prompt(3)).toMatchObject({ scope: "document", history: [], question: "What else?" });
      mockReadPassageDocument.mockResolvedValueOnce({
        identity, sourceHash: "revised", blocks: ["This is the active draft now."], cite, citeSaved: () => null, isCurrent: async () => true,
      });
      model.mockResolvedValueOnce(processResult("Revised document answer"));
      await ask(view, "Tell me about the current version");
      expect(prompt(4)).toEqual({
        scope: "document", source: ["This is the active draft now."], history: [], question: "Tell me about the current version",
      });
      expect(input(4)).not.toMatch(/Revised document answer|outside selection|New document turn|What else/);
      let finish!: (result: ReturnType<typeof processResult>) => void;
      model.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      await ask(view, "Question before reloading");
      mockGetPassageDocumentIdentity.mockReturnValue({ ...identity, generation: 2 });
      await act(async () => finish(processResult("Answer for old generation")));
      expect(view.queryByText("Answer for old generation")).toBeNull();
      expect(view.queryByText("Thinking…")).toBeNull();
      await view.unmount();
    });

    it("does not contact Claude when chat is disabled during snapshot capture", async () => {
      mockChatEnabled = true;
      let finish!: (snapshot: Awaited<ReturnType<MarkdownDocumentCommands["readPassageDocument"]>>) => void;
      mockReadPassageDocument.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(view.getByText("Ask"));
      await ask(view, "Pending question");
      expect(mockReadPassageDocument).toHaveBeenCalledTimes(1);
      mockChatEnabled = false;
      await act(async () => finish({
        identity, sourceHash: "fixture", blocks: [markdown], cite, citeSaved: () => null, isCurrent: async () => true,
      }));
      expect(model).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("does not hand the prompt to Claude when chat is disabled during provider setup", async () => {
      mockChatEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[filename]} />);
      await fireEvent.press(view.getByText("Ask"));
      let finish!: (path: string) => void;
      jest.mocked(getDirectory).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
      await ask(view, "Pending question");
      expect(finish).toBeDefined();
      expect(model).not.toHaveBeenCalled();
      mockChatEnabled = false;
      await act(async () => finish("/app-data"));
      expect(model).not.toHaveBeenCalled();
      await view.unmount();
    });

    it("cancels a pending turn on tab switch and isolates transcripts with identical tab titles", async () => {
      mockUseMarkdownDocumentSession.mockImplementation(() => {
        const [session] = React.useState(() => {
          const sessionState$ = observable({ ...mockSessionState$.peek() });
          const pane = Symbol();
          const getPassageDocumentIdentity = jest.fn(() => ({ pane, generation: 1, filename: sessionState$.filename.peek()! }));
          return {
            ...mockSession,
            sessionState$,
            openSelectedFile: jest.fn((path: string) => sessionState$.assign({ documentSource: "file", filename: path })),
            documentCommandsRef: {
              current: {
                ...mockSession.documentCommandsRef.current,
                getPassageDocumentIdentity,
                readPassageDocument: jest.fn(async () => ({
                  identity: getPassageDocumentIdentity(), sourceHash: "fixture", blocks: ["Synthetic source"], cite, citeSaved: () => null, isCurrent: async () => true,
                })),
              },
            },
          };
        });
        return session;
      });
      mockChatEnabled = true;
      const view = await render(<MarkdownEditorWindow files={[sameName, filename]} />);
      const tabs = () => view.getAllByLabelText("chat-fixture.md").filter(node => node.props.accessibilityRole === "tab");
      const select = (index: number) => fireEvent.press(tabs()[index]);
      await select(1);
      await fireEvent.press(view.getByText("Ask"));
      let finish!: (result: ReturnType<typeof processResult>) => void;
      model.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      await ask(view, "Pending question");
      const signal = model.mock.calls[0][0].signal;
      expect(signal?.aborted).toBe(false);
      await select(0);
      expect(signal?.aborted).toBe(true);
      expect(view.queryByTestId("markdown-document-chat")).toBeNull();
      await fireEvent.press(view.getByText("Ask"));
      expect(view.queryByText("Pending question")).toBeNull();
      await act(async () => finish(processResult("Late reply")));
      expect(view.queryByText("Late reply")).toBeNull();
      await select(1);
      expect(view.getByText("Pending question")).toBeTruthy();
      expect(view.queryByText("Late reply")).toBeNull();
      expect(view.queryByText("Thinking…")).toBeNull();
      await view.unmount();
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
    expect(within(sidebar).getByLabelText("Hide Sidebar")).toBeTruthy();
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
    const nativeTextFocused$ = useMarkdownMenus.mock.lastCall[0].nativeTextFocused$;
    expect(nativeTextFocused$.peek()).toBe(false);
    await fireEvent(view.getByLabelText("Link URL"), "focus");
    expect(nativeTextFocused$.peek()).toBe(true);
    await fireEvent(view.getByLabelText("Link URL"), "blur");
    expect(nativeTextFocused$.peek()).toBe(false);
    await fireEvent.press(view.getByLabelText("Cancel"));
    expect(documentProps().preserveEditingOnBlur).toBe(false);
    expect(view.getByTestId("markdown-document-input-surface").props.pointerEvents).toBe("auto");
    await view.unmount();
  });

  it("opens a wikilink in a tab and waits for its document before revealing the heading", async () => {
    const source = "/notes/Start.md";
    const target = "/notes/Target.md";
    const listFiles = jest.mocked(list).mockResolvedValueOnce([
      { path: source, name: "Start.md" }, { path: target, name: "Target.md" },
    ]);
    jest.mocked(stat).mockResolvedValue({ type: "file", modifiedAt: 0, size: 0 });
    jest.mocked(readText).mockImplementation(async path =>
      path === target ? "# Section\n" : "[[Target#Section]]\n");
    mockSessionState$.watchedFilename.set(null);
    const find = mockSession.documentCommandsRef.current.find;
    find.mockClear();
    const view = await render(<MarkdownEditorWindow files={[source]} />);
    try {
      const link = () => mockMarkdownDocument.mock.calls.at(-1)![0];
      expect(link().md4cFlags).toEqual({ hardSoftBreaks: true, wikilinks: true });
      await act(async () => {
        expect(link().onLinkPress?.("legend-wikilink:Target#Section")).toBe(true);
      });
      expect(listFiles).toHaveBeenCalledWith("/notes");
      expect(mockSession.openSelectedFile).toHaveBeenCalledWith(target);
      expect(find).not.toHaveBeenCalled();
      await act(async () => { mockSessionState$.watchedFilename.set(target); });
      expect(find).toHaveBeenCalledWith("Section", false, true, "heading");
      expect(link().onLinkPress?.("https://example.com")).toBe(false);
      expect(link().onLinkPress?.("manual.pdf")).toBe(false);
    } finally {
      await view.unmount();
      mockSessionState$.watchedFilename.set(null);
      jest.mocked(list).mockResolvedValue([]);
      jest.mocked(stat).mockReset().mockResolvedValue({ type: "file", modifiedAt: 0, size: 0 });
      jest.mocked(readText).mockReset();
    }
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
    expect(await quit?.prepare(new Map())).toBe(true);
    expect(mockSession.prepareCurrentDocumentForClose).toHaveBeenCalledWith(expect.objectContaining({ autosaveEnabled: true, reason: "quit" }));
    await view.unmount();
  });

  it("opens Find without a query and navigates the pane's document in both directions", async () => {
    const { useMarkdownMenus } = jest.requireMock("../useMarkdownMenus");
    const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
    const findFromMenu = (direction?: "next" | "previous") => useMarkdownMenus.mock.lastCall[0].onFind(direction);

    await act(async () => findFromMenu("next"));
    const input = view.getByLabelText("Find in document");
    await act(async () => fireEvent.changeText(input, "needle"));
    await act(async () => findFromMenu("next"));
    expect(mockSession.documentCommandsRef.current.find).toHaveBeenLastCalledWith("needle", false, false, undefined, true);
    expect(input.props.submitBehavior).toBe("submit");
    await fireEvent(input, "submitEditing");
    expect(mockSession.documentCommandsRef.current.find).toHaveBeenLastCalledWith("needle", false, false, undefined, true);
    await act(async () => findFromMenu("previous"));
    expect(mockSession.documentCommandsRef.current.find).toHaveBeenLastCalledWith("needle", true, false, undefined, true);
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
    mockSidebarFolders = ["/notes"];
    try {
      const view = await render(<MarkdownEditorWindow />);
      expect(view.getByLabelText("notes")).toBeTruthy();
      expect(view.queryByLabelText("Add Folder")).toBeNull();
      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().folders).toEqual(["/notes"]);
      await view.unmount();

      const other = await render(<MarkdownEditorWindow windowId="markdown-editor-2" />);
      expect(other.queryByLabelText("notes")).toBeNull();
      expect(other.queryByText("Add Folder…")).toBeNull();
      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().folders).toEqual([]);
      await other.unmount();
    } finally {
      mockSidebarFolders = [];
    }
  });

  it("adds the first folder to the current editor from the Workspace menu", async () => {
    const menuHook = jest.requireMock("../useMarkdownMenus").useMarkdownMenus;
    menuHook.mockImplementation(jest.requireActual("../useMarkdownMenus").useMarkdownMenus);
    const view = await render(<MarkdownEditorWindow />);
    try {
      jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: ["/notes"] });
      await act(async () => {
        expect(dispatchMarkdownEditorMenuAction({ type: "action", itemId: "addFolder" })).toBe(true);
      });

      expect(openFileDialog).toHaveBeenCalledWith({ multiple: true, selection: "directories" });
      expect(view.getByLabelText("notes")).toBeTruthy();
      expect(mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().folders).toEqual(["/notes"]);
    } finally {
      await view.unmount();
      menuHook.mockImplementation(() => {});
    }
  });

  it("uses an empty window for a folder and focuses that workspace when opened again", async () => {
    const emptyId = "markdown-editor";
    const busyId = "markdown-editor-2";
    const empty = await render(<MarkdownEditorWindow windowId={emptyId} />);
    const busy = await render(<MarkdownEditorWindow windowId={busyId} files={["/docs/a.md"]} />);
    const pickFolder = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0].onOpenFolder;
    const windows = [{ id: emptyId, focused: true }, { id: busyId, focused: false }] as Awaited<ReturnType<typeof listWindows>>;
    jest.mocked(listWindows).mockResolvedValue(windows);
    try {
      await act(async () => pickFolder("/notes", busyId));
      expect(empty.getByLabelText("notes")).toBeTruthy();
      expect(busy.queryByLabelText("notes")).toBeNull();

      await act(async () => pickFolder("/notes", busyId));
      expect(showWindow).toHaveBeenLastCalledWith(emptyId);
      expect(busy.getAllByLabelText("a.md").some(node => node.props.accessibilityRole === "tab")).toBe(true);
    } finally {
      jest.mocked(listWindows).mockResolvedValue([]);
      await empty.unmount();
      await busy.unmount();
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

    it("shows the sidebar on empty launch and reuses only unedited sidebar previews", async () => {
      mockSessionState$.isDirty.set(false);
      const view = await render(<MarkdownEditorWindow />);
      expect(view.getByLabelText("Hide Sidebar")).toBeTruthy();
      await view.unmount();
      const files = ["/a.md", "/b.md", "/c.md", "/d.md"];
      jest.mocked(list).mockResolvedValue(files.map(path => ({ path, name: path.slice(1) })));
      const pane = await render(<MarkdownEditorWindow folders={["/"]} />);
      const click = (id: string) => fireEvent(pane.getByTestId("sidebar"), "selectionChange", { id });
      await click("/b.md");
      await click("/c.md");
      expect(tabs(pane)).toEqual(["c.md*"]);
      await fireEvent(pane.getByTestId("sidebar"), "doubleClick", { id: "/c.md" });
      await click("/b.md");
      await act(async () => mockSessionState$.isDirty.set(true));
      await act(async () => mockSessionState$.isDirty.set(false));
      await click("/d.md");
      expect(tabs(pane)).toEqual(["c.md", "b.md", "d.md*"]);
      jest.mocked(list).mockResolvedValue([]);
      await pane.unmount();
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
      expect(menus().nativeTextFocused$.peek()).toBe(true);
      await act(async () => menus().onFind());
      expect(view.queryByLabelText("Find in document")).toBeNull();
      await act(async () => panel.onDismiss());
      expect(menus().nativeTextFocused$.peek()).toBe(false);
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

      it("opens a new tab without closing the current document, then focuses an existing tab", async () => {
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md", "/docs/b.md"]} />);
        await pick("/notes/c.md");
        expect(tabs(view)).toEqual(["a.md", "c.md*", "b.md"]);
        expect(mockSession.openSelectedFile).toHaveBeenLastCalledWith("/notes/c.md");

        await pick("/docs/b.md");
        expect(tabs(view)).toEqual(["a.md", "c.md", "b.md*"]);
        expect(prepare).not.toHaveBeenCalled();
        await view.unmount();
      });

      it("focuses an existing tab in another split pane", async () => {
        const { createPaneLayout, openPaneTab, focusPane, splitPane } = jest.requireActual("@legend-apps/workspace");
        const split = splitPane(createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md"] }), "horizontal");
        const layoutBeforeOpen = focusPane(openPaneTab(split, split.focused, "/docs/b.md"), "p0");
        const view = await render(<MarkdownEditorWindow session={{
          id: "markdown-editor", files: [], folders: ["/notes"], sidebarOpen: true, workspacePath: null, layout: layoutBeforeOpen,
        }} />);
        await pick("/docs/b.md");
        const layout = mockRegisterMarkdownWindowQuitGuard.mock.lastCall![1].snapshot().layout;
        expect(layout?.focused).toBe("p1");
        expect(layout?.panes.p0.paths).toEqual(["/docs/a.md"]);
        expect(layout?.panes.p1.active).toBe("/docs/b.md");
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

      it("keeps a draft open when the system picker opens another file", async () => {
        mockSidebarFolders = [];
        jest.mocked(createMarkdownDraft).mockReturnValueOnce("/test-drafts/Untitled.md");
        const view = await render(<MarkdownEditorWindow files={["/docs/a.md"]} />);
        await act(async () => menus().onNewFile());
        await act(async () => menus().onOpenDocument());
        const session = mockUseMarkdownDocumentSession.mock.calls.at(-1)![0];
        await act(async () => session.onOpenFile("/elsewhere/c.md"));
        expect(tabs(view)).toEqual(["a.md", "Untitled.md", "c.md*"]);
        expect(prepare).not.toHaveBeenCalled();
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

  it("checks when the watch starts and during continuous folder changes", async () => {
    jest.useFakeTimers();
    mockSessionState$.assign({ documentSource: "file", filename: "/tmp/test.md" });
    const view = await render(<MarkdownEditorWindow />);
    try {
      const changed = mockWatchFiles.mock.calls[0]![1];
      await act(async () => { jest.advanceTimersByTime(100); });
      expect(mockCheckForExternalChanges).toHaveBeenCalledTimes(1);
      await act(async () => {
        changed("/tmp");
        jest.advanceTimersByTime(60);
        changed("/tmp");
        jest.advanceTimersByTime(40);
      });
      expect(mockCheckForExternalChanges).toHaveBeenCalledTimes(2);
    } finally {
      await view.unmount();
      jest.useRealTimers();
    }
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

    it("keeps the startup shell until every pane's first document has loaded or failed", async () => {
      const { createPaneLayout, openPaneTab, splitPane } = jest.requireActual("@legend-apps/workspace");
      mockSavedPaneLayout = JSON.parse(JSON.stringify(openPaneTab(splitPane(createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md"] }), "horizontal"), "p1", "/docs/c.md")));
      const view = await render(<MarkdownEditorWindow />);
      const startupPending = () => (view.root!.children[0] as TestInstance).props.startupPending;
      const documentProps = (filename: string) => mockMarkdownDocument.mock.calls.filter(([props]) => props.filename === filename).at(-1)![0];
      expect(startupPending()).toBe(true);
      // A symlinked file loads under its resolved path.
      await act(async () => documentProps("/docs/a.md").onLoaded?.({ filename: "/private/docs/a.md", sourceSize: 10 } as never));
      expect(startupPending()).toBe(true);
      await act(async () => documentProps("/docs/c.md").onLoadError?.(new Error("missing")));
      expect(startupPending()).toBe(false);
    });

    it("ends the startup shell once the documents settle, while a split window's sidebar folder is still listing", async () => {
      const { createPaneLayout, openPaneTab, splitPane } = jest.requireActual("@legend-apps/workspace");
      mockSavedPaneLayout = JSON.parse(JSON.stringify(openPaneTab(splitPane(createPaneLayout({ active: "/docs/a.md", paths: ["/docs/a.md"] }), "horizontal"), "p1", "/docs/c.md")));
      mockSidebarFolders = ["/vault"];
      jest.mocked(list).mockImplementation(() => new Promise(() => {}));
      try {
        const view = await render(<MarkdownEditorWindow />);
        const startupPending = () => (view.root!.children[0] as TestInstance).props.startupPending;
        const documentProps = (filename: string) => mockMarkdownDocument.mock.calls.filter(([props]) => props.filename === filename).at(-1)![0];
        expect(list).toHaveBeenCalledWith("/vault");
        await act(async () => documentProps("/docs/a.md").onLoaded?.({ filename: "/docs/a.md", sourceSize: 10 } as never));
        expect(startupPending()).toBe(true);
        await act(async () => documentProps("/docs/c.md").onLoaded?.({ filename: "/docs/c.md", sourceSize: 10 } as never));
        expect(startupPending()).toBe(false);
        await view.unmount();
      } finally {
        jest.mocked(list).mockImplementation(async () => []);
        mockSidebarFolders = [];
      }
    });

    it("shows a window without documents at once, with its sidebar hidden or still listing", async () => {
      mockSavedPaneLayout = undefined;
      jest.mocked(list).mockImplementation(() => new Promise(() => {}));
      try {
        for (const sidebarOpen of [true, false]) {
          const view = await render(<MarkdownEditorWindow folders={["/vault"]} sidebarOpen={sidebarOpen} />);
          expect((view.root!.children[0] as TestInstance).props).toMatchObject({ sidebarCollapsed: !sidebarOpen, startupPending: false });
          await view.unmount();
        }
      } finally {
        jest.mocked(list).mockImplementation(async () => []);
      }
    });

    it("focuses an empty document whose commands attach after it reports loaded", async () => {
      const view = await render(<MarkdownEditorWindow files={["/docs/empty.md"]} />);
      const props = mockMarkdownDocument.mock.calls.filter(([props]) => props.filename === "/docs/empty.md").at(-1)![0];
      const commands = mockSession.documentCommandsRef.current;
      const focusFirstBlock = jest.fn();
      // A preloaded document loads as it mounts, before React attaches its commands.
      await act(async () => {
        mockSession.documentCommandsRef.current = undefined as never;
        props.onLoaded?.({ filename: "/docs/empty.md", sourceSize: 0 } as never);
        mockSession.documentCommandsRef.current = { ...commands, focusFirstBlock } as never;
      });
      mockSession.documentCommandsRef.current = commands;
      expect(focusFirstBlock).toHaveBeenCalledTimes(1);
      await view.unmount();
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
    const passage = {
      blockIndex: 0, sourceHash: "rename-fixture", markdown: "Keep me.", renderedText: "Keep me.",
      start: 0, end: 8, quote: "Keep me.",
    };
    markdownComments.add(original, passage, "Keep the thread on rename.");
    mockSavedPaneLayout = splitPane(createPaneLayout({ active: original, paths: [original] }), "horizontal");
    const onRenamed = new Set<NonNullable<MarkdownDocumentProps["onFileRenamed"]>>();
    const renameFile = jest.fn(async (...[, prepareRename, persistRename]: Parameters<MarkdownDocumentCommands["renameFile"]>) => {
      const finishRename = prepareRename?.(original, renamed);
      persistRename?.(original, renamed, jest.fn());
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
    expect(renameFile).toHaveBeenCalledWith("Release Notes.MD", expect.any(Function), expect.any(Function));
    expect(markdownComments.threads(original)).toEqual([]);
    expect(markdownComments.threads(renamed)).toEqual([expect.objectContaining({
      passage, comment: "Keep the thread on rename.",
    })]);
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
    expect(right.getByText(`document:${original}`)).not.toBe(sourceDocument);
    expect(left.getByText(`document:${destination}`)).toBe(sourceDocument);
    expect(right.getByText(`document:${destination}`, { includeHiddenElements: true })).toBe(otherDocument);
    await view.unmount();
  });

  it.each(["enabled", "disabled"] as const)("preserves dirty views when Open opens another tab with autosave %s", async autosave => {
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
    expect(views.size).toBe(2);
    expect(save).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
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
    expect(StyleSheet.flatten(input.parent?.parent?.props.style)).toMatchObject({ marginBottom: marginBottom + Math.max(16, headingSpacing) });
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

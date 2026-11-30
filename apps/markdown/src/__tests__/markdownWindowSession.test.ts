import { pathExists } from "@legend-apps/storage";
import { stageMarkdownQuitChanges } from "../markdownQuitChanges";
import { createPaneLayout, openPaneTab, splitPane } from "@legend-apps/workspace";
import { captureMarkdownWindow, readMarkdownWindowSession, restoreMarkdownPanes, stageMarkdownWindowSession } from "../markdownWindowSession";
import { isEmptyTab } from "../MarkdownEmptyTab";
import { markdownStorage } from "../markdownStorage";
import { getLastMarkdownDocumentPath, getMarkdownPaneLayoutSetting, getMarkdownSidebarFoldersSetting } from "../markdownSettings";

jest.mock("../markdownQuitChanges", () => ({ stageMarkdownQuitChanges: jest.fn(async () => {}) }));
jest.mock("@legend-apps/storage", () => ({ pathExists: jest.fn(() => false) }));
jest.mock("../markdownStorage", () => ({ markdownStorage: { read: jest.fn(), file: () => ({ uri: "/app-data/open-windows.json" }) } }));
jest.mock("../markdownSettings", () => ({
  getLastMarkdownDocumentPath: jest.fn(), getMarkdownPaneLayoutSetting: jest.fn(),
  getMarkdownSidebarFoldersSetting: jest.fn(() => []), getMarkdownSidebarOpenSetting: () => true,
}));
jest.mock("../markdownDrafts", () => ({ isMarkdownDraft: (path: string) => path.startsWith("/drafts/") }));

const firstId = "markdown-editor";
const secondId = "markdown-editor-2";
const diskFile = "/notes/retained.md";
const draft = "/drafts/Untitled.md";
const missing = "/notes/missing.md";
const workspace = { files: [diskFile], folders: ["/notes"], sidebarOpen: false, workspacePath: "/work/workspace.json",
  tabs: { active: diskFile, paths: [diskFile] } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(pathExists).mockReturnValue(false);
  jest.mocked(markdownStorage.read).mockReturnValue(undefined);
  jest.mocked(getLastMarkdownDocumentPath).mockReturnValue(null);
  jest.mocked(getMarkdownPaneLayoutSetting).mockReturnValue(undefined);
  jest.mocked(getMarkdownSidebarFoldersSetting).mockReturnValue([]);
});

it("round trips split panes, missing tabs, active blank tabs, workspace and last-focused window", () => {
  const split = splitPane(createPaneLayout(workspace.tabs), "horizontal");
  const layout = openPaneTab(openPaneTab(split, split.focused, missing), split.focused, draft);
  const first = captureMarkdownWindow(firstId, workspace, layout);
  const blank = { ...workspace, files: [], folders: [], workspacePath: null };
  const second = captureMarkdownWindow(secondId, blank, createPaneLayout());
  stageMarkdownWindowSession([first, second], firstId, []);
  const value = jest.mocked(stageMarkdownQuitChanges).mock.calls[0]![1];
  expect(value).not.toContain(draft);
  jest.mocked(markdownStorage.read).mockReturnValue(value);

  const saved = readMarkdownWindowSession();
  expect(saved.map(window => window.id)).toEqual([secondId, firstId]);
  expect(saved[1]).toMatchObject({ workspacePath: workspace.workspacePath, sidebarOpen: false, folders: ["/notes"] });
  const panes = restoreMarkdownPanes(saved[1]!);
  expect(panes.root).toEqual(layout.root);
  expect(panes.focused).toBe(layout.focused);
  expect(panes.panes[layout.focused].paths.slice(0, 2)).toEqual([diskFile, missing]);
  expect(isEmptyTab(panes.panes[layout.focused].active)).toBe(true);
  expect(restoreMarkdownPanes(saved[0]!)).toEqual(createPaneLayout());
});

it("opens the original legacy last file when no layout exists and respects a saved empty layout", () => {
  jest.mocked(getLastMarkdownDocumentPath).mockReturnValue(diskFile);
  const [legacy] = readMarkdownWindowSession();
  expect(legacy?.files).toEqual([diskFile]);
  jest.mocked(getMarkdownPaneLayoutSetting).mockReturnValue(createPaneLayout());
  const [empty] = readMarkdownWindowSession();
  expect(restoreMarkdownPanes(empty!)).toEqual(createPaneLayout());
  jest.mocked(markdownStorage.read).mockReturnValue("[]");
  expect(readMarkdownWindowSession()).toEqual([]);
});

it("keeps valid partial entries and ignores invalid and duplicate IDs", () => {
  jest.mocked(markdownStorage.read).mockReturnValue(JSON.stringify([
    null, { id: "main" }, { id: firstId, layout: { broken: true }, files: [diskFile, 42] },
    { id: firstId, files: ["/notes/duplicate.md"] }, { id: secondId, folders: ["/other"], sidebarOpen: true },
  ]));
  const saved = readMarkdownWindowSession();
  expect(saved.map(window => window.id)).toEqual([firstId, secondId]);
  expect(restoreMarkdownPanes(saved[0]!).panes.p0.active).toBe(diskFile);
  expect(saved[1]?.folders).toEqual(["/other"]);
});


it("never falls back to stale legacy settings when an authoritative file is corrupt", () => {
  jest.mocked(getLastMarkdownDocumentPath).mockReturnValue(diskFile);
  jest.mocked(markdownStorage.read).mockImplementation((_file, options) =>
    options.format === "text" ? "{invalid" : undefined);
  expect(readMarkdownWindowSession()).toEqual([]);
  expect(getLastMarkdownDocumentPath).not.toHaveBeenCalled();
});

it("treats an unreadable but present session as authoritative", () => {
  jest.mocked(pathExists).mockReturnValue(true);
  jest.mocked(getLastMarkdownDocumentPath).mockReturnValue(diskFile);
  expect(readMarkdownWindowSession()).toEqual([]);
  expect(getLastMarkdownDocumentPath).not.toHaveBeenCalled();
});

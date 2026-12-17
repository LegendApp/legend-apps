import { AppRegistry } from "react-native";

jest.mock("react-native", () => ({
  ...jest.requireActual("react-native"),
  AppRegistry: { registerComponent: jest.fn() },
}));
jest.mock("@legendapp/spark/ui/settings", () => ({
  createSettingsWindowOptions: () => ({}),
}));
jest.mock("../MarkdownEditorWindow", () => ({ MarkdownEditorWindow: () => null }));
jest.mock("../SettingsWindow", () => ({ SettingsWindow: () => null }));
jest.mock("../markdownWindowSession", () => ({}));
jest.mock("../userThemes", () => ({ loadMarkdownUserThemesSync: () => undefined }));
jest.mock("../useMarkdownDocumentEvents", () => ({
  whileOpeningMarkdownEditors: (open: () => Promise<unknown>) => open(),
}));
jest.mock("@legend-apps/workspace", () => ({ openDocumentWindow: jest.fn() }));

const spark = jest.requireActual<typeof import("@legendapp/spark/windows")>("@legendapp/spark/windows");
jest.doMock("@legendapp/spark/windows", () => spark);

test("retains Markdown window registrations when the app module is refreshed", () => {
  const initial = require("../markdownWindows") as typeof import("../markdownWindows");
  initial.registerMarkdownWindows();
  jest.isolateModules(() => {
    const refreshed = require("../markdownWindows") as typeof import("../markdownWindows");
    refreshed.registerMarkdownWindows();
  });

  expect(jest.mocked(AppRegistry.registerComponent).mock.calls.map(([name]) => name)).toEqual([
    "spark.window.markdown-editor",
    "spark.window.markdown-settings",
  ]);
  expect(() => spark.createWindowsNavigator({
    other: { id: "markdown-editor", component: () => null },
  })).toThrow("Window ID is already registered or reserved");
});

test("only supplies a default size for new editor windows", async () => {
  const { openMarkdownEditorWindow } = require("../markdownWindows") as typeof import("../markdownWindows");
  const { openDocumentWindow } = jest.requireMock("@legend-apps/workspace");
  await openMarkdownEditorWindow();
  expect(openDocumentWindow.mock.lastCall[2]).toMatchObject({
    size: { width: 1180, height: 780 },
    restoreBounds: true,
  });

  const session = { id: "markdown-editor-2", layout: null, files: [], folders: [], sidebarOpen: false, workspacePath: null };
  await openMarkdownEditorWindow({ windowId: session.id, session });
  const options = openDocumentWindow.mock.lastCall[2];
  expect(options).toMatchObject({ restoreBounds: true, macos: { restoreOnLaunch: true } });
  expect(options).not.toHaveProperty("size");
});

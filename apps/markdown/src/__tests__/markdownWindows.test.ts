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
jest.mock("../useMarkdownDocumentEvents", () => ({}));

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

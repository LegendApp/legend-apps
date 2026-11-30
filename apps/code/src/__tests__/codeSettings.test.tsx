import { codeSettings$, setCodeHighlightActiveLineSetting } from "../codeSettings";

const mockFiles = new Map([["settings.json", '{"fontSize":15}']]);
let mockOnSettingsWrite: () => void;
jest.mock("../../../../packages/storage/src/NativeStorage", () => ({
  __esModule: true,
  default: {
    getStoragePathUri: (_root: string, file: string) => `file:///fixture/${file}`,
    readStorageText: (_root: string, file: string) => mockFiles.get(file) ?? null,
    writeStorageText: (_root: string, file: string, data: string) => {
      mockFiles.set(file, data);
      if (file === "settings.json") mockOnSettingsWrite();
      return true;
    },
  },
}));
jest.mock("@legend-apps/syntax-parser", () => ({
  defaultSyntaxThemeName: "dark-plus",
}));

it("defaults the active line on for older settings and restores a persisted off value", async () => {
  expect(codeSettings$.fontSize.get()).toBe(15);
  expect(codeSettings$.highlightActiveLine.get()).toBe(true);

  const persisted = new Promise<void>(resolve => { mockOnSettingsWrite = resolve; });
  setCodeHighlightActiveLineSetting(false);
  await persisted;
  expect(JSON.parse(mockFiles.get("settings.json")!)).toMatchObject({
    fontSize: 15,
    highlightActiveLine: false,
  });

  jest.isolateModules(() => {
    const { codeSettings$: restored } = require("../codeSettings") as typeof import("../codeSettings");
    expect(restored.highlightActiveLine.get()).toBe(false);
  });
});

import { getMarkdownMenuConfig, markdownMenuConfig } from "../markdownMenus";

const globals = globalThis as typeof globalThis & { __DEV__: boolean };
const original = globals.__DEV__;
afterEach(() => {
  globals.__DEV__ = original;
});

it("adds the Plugins menu for enabled plugin commands only in DEV", () => {
  const commands = [{ id: "com.example.check.run", title: "Run", pluginName: "Check" }];
  globals.__DEV__ = true;
  expect(getMarkdownMenuConfig(commands).map((menu) => menu.id)).toEqual([...markdownMenuConfig.map((menu) => menu.id), "plugins"]);
  globals.__DEV__ = false;
  expect(getMarkdownMenuConfig(commands)).toBe(markdownMenuConfig);
});

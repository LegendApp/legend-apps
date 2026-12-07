import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import { readFileSync } from "fs";
import { join } from "path";
import React from "react";
import { headingCheckPlugin } from "../headingCheckPlugin";
import { activateMarkdownPlugin, markdownPluginApiVersion, type MarkdownPlugin, type MarkdownPluginBlock } from "../markdownPluginApi";
import {
  createMarkdownPluginReview,
  getMarkdownPluginCommand,
  getMarkdownPluginCommands,
  getMarkdownPluginHotkeyDefinitions,
  setMarkdownPluginSetting,
  useMarkdownPluginCommands,
} from "../markdownPluginHost";
import { MarkdownPluginReviewBar } from "../MarkdownPluginReviewBar";
import { parseMarkdownPluginManifest, parseMarkdownPreset } from "../markdownPlugins";
import { applyMarkdownPreset, getMarkdownInstalledPlugins, installMarkdownPlugin, setMarkdownPluginEnabled } from "../markdownSettings";

jest.mock("@legend-apps/storage", () => ({
  createObservableFile: ({ initialValue }: { initialValue: unknown }) => jest.requireActual("@legendapp/state").observable(initialValue),
}));

const example = (name: string) => readFileSync(join(__dirname, "../../examples/house-style", name), "utf8");
const houseId = "com.example.house-style";
const houseCommand = `${houseId}.check-document`;
const headingId = headingCheckPlugin.id;
const headingCommand = `${headingId}.check`;
const topLevelSetting = `${headingId}.require-top-level`;

const heading = (id: string, level: number, text: string): MarkdownPluginBlock => (
  { id, markdown: `${"#".repeat(level)} ${text}`, type: "heading", headingLevel: level }
);
const paragraph = (id: string, markdown: string): MarkdownPluginBlock => ({ id, markdown, type: "paragraph", headingLevel: 0 });

function editorFixture(blocks: MarkdownPluginBlock[]) {
  const document = { blocks };
  const replaceBlockText = jest.fn((_generation: number, blockId: string, before: string, after: string) => {
    const block = document.blocks.find(({ id }) => id === blockId);
    if (block?.markdown !== before) return false;
    document.blocks = document.blocks.map((candidate) => candidate === block ? { ...block, markdown: after } : candidate);
    return true;
  });
  const commands = {
    readBlocks: jest.fn(async () => ({ generation: 7, blocks: document.blocks })),
    replaceBlockText,
  } as unknown as MarkdownDocumentCommands;
  return { document, replaceBlockText, review: createMarkdownPluginReview({ current: commands }) };
}

const withdrawn = "The document or plugin changed; suggestion withdrawn. Check again.";
const message = (review: ReturnType<typeof createMarkdownPluginReview>) => review.proposal$.peek()?.message;

const testPlugin = (change: Partial<MarkdownPlugin> = {}): MarkdownPlugin => ({
  apiVersion: markdownPluginApiVersion,
  id: "com.example.test",
  name: "Test",
  version: "1.0.0",
  commands: [{ id: "com.example.test.run", title: "Run", run: () => ({ message: "ran" }) }],
  ...change,
});

describe("markdown plugin activation", () => {
  it("registers a plugin until it is disposed, and refuses a second activation", () => {
    const dispose = activateMarkdownPlugin(testPlugin());
    expect(getMarkdownPluginCommand("com.example.test.run")?.pluginName).toBe("Test");
    expect(() => activateMarkdownPlugin(testPlugin())).toThrow("already active");
    dispose();
    expect(getMarkdownPluginCommand("com.example.test.run")).toBeUndefined();
    activateMarkdownPlugin(testPlugin())();
  });

  it.each<[string, Partial<MarkdownPlugin>, string]>([
    ["another API version", { apiVersion: 2 as 1 }, "needs plugin API 2"],
    ["an undotted id", { id: "test" }, "lowercase and dotted"],
    ["a contribution outside its namespace", { commands: [{ id: "com.other.run", title: "Run", run: () => ({ message: "" }) }] }, "must start with"],
    ["a duplicate contribution", { settings: [{ id: "com.example.test.run", title: "Run", type: "boolean", default: true }] }, "declared twice"],
    ["a default of the wrong type", { settings: [{ id: "com.example.test.on", title: "On", type: "boolean", default: "yes" as never }] }, "default must be a boolean"],
  ])("refuses %s without registering anything", (_name, change, error) => {
    const before = getMarkdownPluginCommands().map(({ id }) => id);
    expect(() => activateMarkdownPlugin(testPlugin(change))).toThrow(error);
    expect(getMarkdownPluginCommands().map(({ id }) => id)).toEqual(before);
  });

  it("refuses an installed manifest that claims a built-in plugin's IDs", () => {
    const manifest = parseMarkdownPluginManifest(JSON.stringify({
      schemaVersion: 1, id: headingId, name: "Impostor", version: "1", commands: [], rules: [],
    }));
    expect(() => installMarkdownPlugin(manifest)).toThrow(`already declared by ${headingId}`);
  });
});

describe("markdown plugin contributions", () => {
  it("updates mounted contributions on activation and disposal", async () => {
    const { result } = await renderHook(() => useMarkdownPluginCommands().map(({ id }) => id));
    let dispose = () => {};
    await act(async () => { dispose = activateMarkdownPlugin(testPlugin()); });
    expect(result.current).toContain("com.example.test.run");
    await act(async () => dispose());
    expect(result.current).not.toContain("com.example.test.run");
  });

  it("ignores a stored manifest that claims a built-in plugin's IDs", () => {
    installMarkdownPlugin(parseMarkdownPluginManifest(JSON.stringify({
      schemaVersion: 1, id: "com.example.test", name: "Stored", version: "1", rules: [],
      commands: [{ id: "com.example.test.run", title: "Stored run", kind: "checkDocument" }],
    })));
    expect(getMarkdownPluginCommand("com.example.test.run")?.pluginName).toBe("Stored");
    const dispose = activateMarkdownPlugin(testPlugin());
    expect(getMarkdownPluginCommands().filter(({ id }) => id === "com.example.test.run").map(({ pluginName }) => pluginName)).toEqual(["Test"]);
    expect(getMarkdownInstalledPlugins()).toEqual([]);
    // The built-in's switch must reach it, not the hidden manifest sharing its ID.
    setMarkdownPluginEnabled("com.example.test", false);
    expect(getMarkdownPluginCommand("com.example.test.run")).toBeUndefined();
    setMarkdownPluginEnabled("com.example.test", true);
    dispose();
    expect(getMarkdownInstalledPlugins()).toHaveLength(1);
    setMarkdownPluginEnabled("com.example.test", false);
  });
});

describe("Heading Check", () => {
  it("proposes the missing level for the first skipped heading and applies it after review", async () => {
    const { document, replaceBlockText, review } = editorFixture([
      heading("a", 1, "Guide"), paragraph("b", "### not a heading block"), heading("c", 3, "Setup"), heading("d", 5, "More"),
    ]);
    const view = await render(<MarkdownPluginReviewBar review={review} />);
    await act(() => review.run(headingCommand));
    expect(view.getByText("“Setup” skips from H1 to H3. Change it to H2?")).toBeTruthy();
    expect(replaceBlockText).not.toHaveBeenCalled();

    await fireEvent.press(view.getByLabelText("Apply Fix"));
    expect(replaceBlockText).toHaveBeenCalledWith(7, "c", "### Setup", "## Setup");
    expect(document.blocks[2]!.markdown).toBe("## Setup");
    expect(view.getByText("Fix applied")).toBeTruthy();
    expect(view.queryByLabelText("Apply Fix")).toBeNull();
    await fireEvent.press(view.getByLabelText("Dismiss"));
    expect(view.queryByLabelText("Plugin result")).toBeNull();
    await view.unmount();
  });

  it("checks a deeper first heading only when its setting asks, and validates the setting", async () => {
    const { review } = editorFixture([heading("a", 2, "Start")]);
    await review.run(headingCommand);
    expect(message(review)).toBe("Check Heading Levels: no issues");

    expect(() => setMarkdownPluginSetting(topLevelSetting, "yes")).toThrow("must be a boolean");
    expect(() => setMarkdownPluginSetting(`${headingId}.unknown`, true)).toThrow("not a plugin setting");
    setMarkdownPluginSetting(topLevelSetting, true);
    await review.run(headingCommand);
    expect(message(review)).toBe("“Start” starts the document at H2. Change it to H1?");

    setMarkdownPluginSetting(topLevelSetting, false);
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);
  });

  it("withdraws a proposal made stale by a change elsewhere in the document", async () => {
    const { document, replaceBlockText, review } = editorFixture([heading("a", 1, "Guide"), heading("c", 3, "Setup")]);
    await review.run(headingCommand);
    document.blocks = [heading("a", 2, "Guide"), heading("c", 3, "Setup")];
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);
    expect(replaceBlockText).not.toHaveBeenCalled();
  });

  it("withdraws a proposal when the block changed or the plugin was disabled", async () => {
    const { document, replaceBlockText, review } = editorFixture([heading("a", 1, "Guide"), heading("c", 3, "Setup")]);
    await review.run(headingCommand);
    document.blocks = [heading("a", 1, "Guide"), heading("c", 3, "Install")];
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);

    await review.run(headingCommand);
    replaceBlockText.mockClear();
    setMarkdownPluginEnabled(headingId, false);
    expect(getMarkdownPluginCommand(headingCommand)).toBeUndefined();
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);
    expect(replaceBlockText).not.toHaveBeenCalled();
    setMarkdownPluginEnabled(headingId, true);
    expect(getMarkdownPluginHotkeyDefinitions(getMarkdownPluginCommands())).toEqual([
      { id: headingCommand, title: "Heading Check: Check Heading Levels", defaultBindings: ["Cmd+Ctrl+H"] },
    ]);
  });

  it("withdraws a proposal of a disposed plugin and reports a failing command", async () => {
    const run = jest.fn(() => ({ message: "Fix?", edit: { blockId: "a", before: "Text", after: "Texts" } }));
    const dispose = activateMarkdownPlugin(testPlugin({ commands: [{ id: "com.example.test.run", title: "Run", run }] }));
    const { replaceBlockText, review } = editorFixture([paragraph("a", "Text")]);
    await review.run("com.example.test.run");
    dispose();
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);
    expect(replaceBlockText).not.toHaveBeenCalled();

    const disposeFailing = activateMarkdownPlugin(testPlugin({
      commands: [{ id: "com.example.test.run", title: "Run", run: () => { throw new Error("broken"); } }],
    }));
    await review.run("com.example.test.run");
    expect(message(review)).toBe("Error: broken");
    disposeFailing();
  });
});

describe("House Style through the plugin API", () => {
  it("keeps legacy commands development-only without removing installed manifests", () => {
    const manifest = parseMarkdownPluginManifest(example("markdown-plugin.json"));
    installMarkdownPlugin(manifest);
    const globals = globalThis as typeof globalThis & { __DEV__: boolean };
    const original = globals.__DEV__;
    try {
      expect(getMarkdownPluginCommands().map(({ id }) => id)).toEqual(expect.arrayContaining([headingCommand, houseCommand]));
      globals.__DEV__ = false;
      expect(getMarkdownPluginCommands()).toEqual([]);
      expect(getMarkdownPluginCommand(headingCommand)).toBeUndefined();
      expect(getMarkdownPluginCommand(houseCommand)).toBeUndefined();
      expect(getMarkdownInstalledPlugins()).toContainEqual({ enabled: true, manifest });
    } finally {
      globals.__DEV__ = original;
      setMarkdownPluginEnabled(houseId, false);
    }
  });

  it("keeps preset rule settings, toolbar order, guarded apply and disable", async () => {
    const manifest = parseMarkdownPluginManifest(example("markdown-plugin.json"));
    installMarkdownPlugin(manifest);
    const { document, replaceBlockText, review } = editorFixture([paragraph("a", "Please log in to continue.")]);
    await review.run(houseCommand);
    expect(message(review)).toBe("Check Document: no issues");

    const preset = JSON.parse(example("markdown-preset.json"));
    preset.toolbar.top = [headingCommand, houseCommand];
    expect(() => parseMarkdownPreset(JSON.stringify(preset), [manifest])).toThrow("not a command of an installed plugin");
    applyMarkdownPreset(parseMarkdownPreset(JSON.stringify(preset), [manifest], [headingCommand]));
    await review.run(houseCommand);
    expect(message(review)).toBe("Replace “log in” with “sign in”");

    applyMarkdownPreset({ schemaVersion: 1, rules: { [`${houseId}.sign-in`]: { enabled: true, replace: "sign on" } } });
    await act(() => review.apply());
    expect(message(review)).toBe(withdrawn);
    expect(replaceBlockText).not.toHaveBeenCalled();

    await review.run(houseCommand);
    await act(() => review.apply());
    expect(document.blocks[0]!.markdown).toBe("Please sign on to continue.");

    setMarkdownPluginEnabled(houseId, false);
    expect(getMarkdownPluginCommand(houseCommand)).toBeUndefined();
  });
});

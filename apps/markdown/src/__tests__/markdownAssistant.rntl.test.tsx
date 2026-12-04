import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { getLegendDisplayTheme } from "@legend-apps/theme";
import { getDirectory } from "@legendapp/spark/files";
import { resolveCommand, runCommand } from "@legendapp/spark/processes";
import { createMarkdownAssistant, parseAssistantReply, readAssistantSettings, runAssistantModel, type AssistantMessage, type AssistantSettings } from "../markdownAssistant";
import { MarkdownAssistantPanel } from "../MarkdownAssistantPanel";
import {
  getMarkdownToolbarLayoutSetting,
  resetMarkdownToolbarLayoutSetting,
  setMarkdownChromeTheme,
  setMarkdownAutosaveSetting,
  setMarkdownDisplayThemeSetting,
  setMarkdownLayoutThemeSetting,
  setMarkdownContentWidthSetting,
  setMarkdownDocumentDensitySetting,
  setMarkdownFontFamilySetting,
  setMarkdownFontSizeSetting,
  setMarkdownFormattingToolbarModeSetting,
  setMarkdownLineHeightSetting,
} from "../markdownSettings";

type MockListProps = {
  data: AssistantMessage[];
  keyExtractor: (item: AssistantMessage) => string;
  ListEmptyComponent: React.ReactElement;
  ListFooterComponent: React.ReactElement | null;
  renderItem: (value: { item: AssistantMessage }) => React.ReactElement;
};
// The transcript's native scroll geometry is verified in the macOS app.
jest.mock("@legendapp/list/react-native", () => ({
  LegendList: ({ data, keyExtractor, ListEmptyComponent, ListFooterComponent, renderItem }: MockListProps) => {
    const { createElement, Fragment } = jest.requireActual("react");
    const { View } = jest.requireActual("react-native");
    return createElement(View, {}, data.length ? data.map(item =>
      createElement(Fragment, { key: keyExtractor(item) }, renderItem({ item }))) : ListEmptyComponent, ListFooterComponent);
  },
}));

jest.mock("@legendapp/spark/processes", () => ({ resolveCommand: jest.fn(), runCommand: jest.fn() }));
jest.mock("@legendapp/spark/files", () => ({ getDirectory: jest.fn(async () => "/app-data"), watch: jest.fn() }));
const mockFocus = jest.fn();
const mockBlur = jest.fn();
jest.mock("@legendapp/spark-ui/src/SparkTextInputNativeComponent", () => {
  const { createElement, forwardRef, useImperativeHandle } = jest.requireActual<typeof React>("react");
  type MockTextInputTarget = { focus: () => void; blur: () => void };
  return {
    __esModule: true,
    default: forwardRef<MockTextInputTarget, { onInputFocus?: () => void; onInputBlur?: () => void }>((props, ref) => {
      useImperativeHandle(ref, () => ({
        focus: () => {
          mockFocus();
          props.onInputFocus?.();
        },
        blur: () => {
          mockBlur();
          props.onInputBlur?.();
        },
      }), [props.onInputFocus, props.onInputBlur]);
      return createElement("NativeTextInput", props);
    }),
    Commands: { focus: (target: MockTextInputTarget) => target.focus(), blur: (target: MockTextInputTarget) => target.blur() },
  };
});

function changeComposer(input: ReturnType<Awaited<ReturnType<typeof render>>["getByLabelText"]>, text: string) {
  return fireEvent(input, "textChange", { nativeEvent: { text, eventCount: input.props.eventCount + 1 } });
}

const originalPreferences = { contentWidth: "standard", density: "comfortable", fontFamily: "system", fontSize: "default", formattingToolbarMode: "top", lineHeight: "normal" } as const;
const defaults: AssistantSettings = {
  ...originalPreferences,
  displayTheme: "dark",
  layoutTheme: "default",
  autosave: "enabled",
  titleBarHeight: 36,
  topToolbarLayout: getMarkdownToolbarLayoutSetting("top").shown,
  selectionToolbarLayout: getMarkdownToolbarLayoutSetting("selection").shown,
};
const colors = getLegendDisplayTheme("dark").colors;
const longForm = JSON.stringify({
  message: "Here are 4 settings changes. Switch to After to see them in the editor.",
  changes: { fontFamily: "serif", fontSize: "large", contentWidth: "narrow", formattingToolbarMode: "selection" },
});

beforeEach(() => {
  resetMarkdownToolbarLayoutSetting("top");
  resetMarkdownToolbarLayoutSetting("selection");
  setMarkdownChromeTheme({ titleBarHeight: defaults.titleBarHeight });
  setMarkdownAutosaveSetting(defaults.autosave);
  setMarkdownDisplayThemeSetting(defaults.displayTheme);
  setMarkdownLayoutThemeSetting(defaults.layoutTheme);
  setMarkdownContentWidthSetting(defaults.contentWidth);
  setMarkdownDocumentDensitySetting(defaults.density);
  setMarkdownFontFamilySetting(defaults.fontFamily);
  setMarkdownFontSizeSetting(defaults.fontSize);
  setMarkdownFormattingToolbarModeSetting(defaults.formattingToolbarMode);
  setMarkdownLineHeightSetting(defaults.lineHeight);
});

/** Spark's native AppKit Button, mocked as a host component, found by its title. */
function nativeButton(view: Awaited<ReturnType<typeof render>>, title: string) {
  const [button] = view.container.queryAll(node => node.type === "NativeButton" && node.props.title === title);
  if (!button) throw new Error(`No ${title} button`);
  return button;
}

function deferred() {
  let resolve!: (value: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((res, rej) => { resolve = res; reject = rej; });
  return { promise, reject, resolve };
}

describe("parseAssistantReply", () => {
  it.each([
    ["prose", "Sure, I made it serif."],
    ["no message", JSON.stringify({ changes: { fontFamily: "serif" } })],
    ["changes as a list", JSON.stringify({ message: "ok", changes: [["fontFamily", "serif"]] })],
    ["an unknown setting", JSON.stringify({ message: "ok", changes: { sidebarFolders: ["/private-folder"] } })],
    ["the retired Startup preference", JSON.stringify({ message: "ok", changes: { startupBehavior: "newDocument" } })],
    ["an invalid value", JSON.stringify({ message: "ok", changes: { fontSize: "huge" } })],
    ["no changes object", JSON.stringify({ message: "ok" })],
    ["an object inside prose", `Here you go: ${JSON.stringify({ message: "ok", changes: { fontFamily: "serif" } })} Enjoy!`],
    ["a fenced block inside prose", "Sure:\n```json\n" + JSON.stringify({ message: "ok", changes: {} }) + "\n```"],
  ])("rejects %s", (_name, output) => {
    expect(() => parseAssistantReply(output, defaults)).toThrow();
  });

  it("reads one whole JSON or fenced reply and keeps only real changes", () => {
    expect(parseAssistantReply("```json\n" + JSON.stringify({ message: "Done.", changes: { fontFamily: "serif", fontSize: "default" } }) + "\n```", defaults))
      .toEqual({ message: "Done.", changes: [{ key: "fontFamily", from: "system", to: "serif" }] });
    expect(parseAssistantReply(JSON.stringify({ message: "I can only change editor preferences.", changes: {} }), defaults))
      .toEqual({ message: "I can only change editor preferences.", changes: [] });
  });
});

describe("runAssistantModel", () => {
  const encode = (text: string) => new TextEncoder().encode(text);
  const exited = (stdout: string, stderr = "", code = 0) => ({ aborted: false, exit: { type: "exited", code }, outputTruncated: false, stderr: encode(stderr), stdout: encode(stdout), timedOut: false });

  it("runs only Claude with no tools, MCP, settings or plugins and the prompt on stdin", async () => {
    (resolveCommand as jest.Mock).mockResolvedValue("/usr/local/bin/claude");
    (runCommand as jest.Mock).mockResolvedValue(exited("{\"message\":\"ok\",\"changes\":{}}"));
    await expect(runAssistantModel("the prompt", new AbortController().signal)).resolves.toBe("{\"message\":\"ok\",\"changes\":{}}");
    expect(runCommand).toHaveBeenLastCalledWith(expect.objectContaining({
      args: ["-p", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence"],
      cwd: "/app-data",
      input: "the prompt",
      target: { type: "command", name: "claude" },
    }));
    // Only Claude is looked up; Codex is never probed.
    expect((resolveCommand as jest.Mock).mock.calls).toEqual([["claude"]]);
  });

  it("does not fall back to Codex", async () => {
    (runCommand as jest.Mock).mockClear();
    (resolveCommand as jest.Mock).mockImplementation(async (name: string) => name === "codex" ? "/usr/local/bin/codex" : null);
    await expect(runAssistantModel("the prompt", new AbortController().signal)).rejects.toThrow("Install the Claude command-line tool");
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("never reads a reply from stderr", async () => {
    (resolveCommand as jest.Mock).mockResolvedValue("/usr/local/bin/claude");
    const reply = JSON.stringify({ message: "ok", changes: { fontFamily: "serif" } });
    (runCommand as jest.Mock).mockResolvedValue(exited("", reply));
    const output = await runAssistantModel("the prompt", new AbortController().signal);
    expect(() => parseAssistantReply(output, defaults)).toThrow();
    (runCommand as jest.Mock).mockResolvedValue(exited("", "not signed in", 1));
    await expect(runAssistantModel("the prompt", new AbortController().signal)).rejects.toThrow("not signed in");
  });
});

describe("createMarkdownAssistant", () => {
  it("sends only settings and the conversation, and previews without writing", async () => {
    const run = jest.fn(async (_prompt: string, _signal: AbortSignal) => longForm);
    const assistant = createMarkdownAssistant({ run });
    await assistant.send("Make this nicer for long-form writing");

    const prompt = run.mock.calls[0]![0];
    expect(prompt).toContain(JSON.stringify(originalPreferences));
    expect(prompt).toContain("User: Make this nicer for long-form writing");
    expect(assistant.preview$.get()).toBeUndefined();

    assistant.setShowAfter(true);
    expect(assistant.preview$.get()).toEqual({ contentWidth: "narrow", fontFamily: "serif", fontSize: "large", formattingToolbarMode: "selection" });
    expect(readAssistantSettings()).toEqual(defaults);

    assistant.setShowAfter(false);
    expect(assistant.preview$.get()).toBeUndefined();
  });

  it("proposes Light using the bundled catalog, keeps private theme names local, and applies ordinary settings together", async () => {
    setMarkdownDisplayThemeSetting("my-private-display-theme");
    setMarkdownLayoutThemeSetting("my-private-layout-theme");
    const run = jest.fn(async (_prompt: string) => JSON.stringify({
      message: "I suggest Light and turning Autosave off.",
      changes: { displayTheme: "light", autosave: "disabled" },
    }));
    const assistant = createMarkdownAssistant({ run });
    await assistant.send("Change the app to light mode and turn off autosave");

    const prompt = run.mock.calls[0]![0];
    expect(prompt).toContain('"light" (Light)');
    expect(prompt).toContain("Autosave, apply only");
    expect(prompt).not.toMatch(/my-private-|"autosave":|startupBehavior/);
    assistant.setShowAfter(true);
    expect(assistant.preview$.get()).toEqual({ displayTheme: "light" });
    expect(readAssistantSettings()).toMatchObject({ displayTheme: "my-private-display-theme", autosave: "enabled" });
    assistant.apply(assistant.state$.messages.peek().at(-1)!.id);
    expect(readAssistantSettings()).toMatchObject({
      displayTheme: "light", autosave: "disabled", layoutTheme: "my-private-layout-theme",
    });
  });

  it("applies the reviewed toolbar order and title bar height through their Settings setters", async () => {
    const changes = { topToolbarLayout: ["link", "bold"], titleBarHeight: 52 };
    const assistant = createMarkdownAssistant({ run: async () => JSON.stringify({ message: "I suggest a shorter toolbar.", changes }) });
    await assistant.send("Set the top toolbar to Link and Bold, and use the regular title bar.");
    assistant.setShowAfter(true);
    expect(assistant.preview$.get()).toBeUndefined();
    assistant.apply(assistant.state$.messages.peek().at(-1)!.id);
    expect(readAssistantSettings()).toEqual({ ...defaults, ...changes });
  });

  it.each([
    { topToolbarLayout: ["bold", "bold"] },
    { topToolbarLayout: ["installed-plugin.command"] },
    { titleBarHeight: "52" },
    { titleBarHeight: 90 },
    { hotkeys: { focusFirstBlock: ["Cmd+Up"] } },
  ])("rejects an unvalidated or local-only preference %j", changes => {
    expect(() => parseAssistantReply(JSON.stringify({ message: "Proposed.", changes }), defaults)).toThrow("unsupported setting");
  });

  it("rejects a proposal when a reviewed theme changed while the model was pending", async () => {
    const reply = deferred();
    const assistant = createMarkdownAssistant({ run: () => reply.promise });
    const request = assistant.send("Change to light");
    setMarkdownDisplayThemeSetting("custom");
    reply.resolve(JSON.stringify({ message: "I suggest Light.", changes: { displayTheme: "light" } }));
    await request;
    assistant.apply(assistant.state$.messages.peek().at(-1)!.id);

    expect(readAssistantSettings().displayTheme).toBe("custom");
    expect(assistant.state$.messages.peek().at(-2)?.proposal?.status).toBe("discarded");
  });

  it("applies only the reviewed fields and keeps a concurrent edit to another setting", async () => {
    const assistant = createMarkdownAssistant({ run: async () => longForm });
    await assistant.send("long-form");
    assistant.setShowAfter(true);
    setMarkdownLineHeightSetting("relaxed");

    assistant.apply(assistant.state$.messages.peek().at(-1)!.id);

    expect(readAssistantSettings()).toEqual({ ...defaults, contentWidth: "narrow", fontFamily: "serif", fontSize: "large", formattingToolbarMode: "selection", lineHeight: "relaxed" });
    expect(assistant.preview$.get()).toBeUndefined();
    expect(assistant.state$.messages.peek().at(-1)?.proposal?.status).toBe("applied");
    assistant.setShowAfter(true);
    expect(assistant.preview$.get()).toBeUndefined();
  });

  it("discards without writing or undoing an edit made while previewing", async () => {
    const assistant = createMarkdownAssistant({ run: async () => longForm });
    await assistant.send("long-form");
    assistant.setShowAfter(true);
    setMarkdownFontSizeSetting("small");
    const { id } = assistant.state$.messages.peek().at(-1)!;

    assistant.discard(id);

    expect(readAssistantSettings()).toEqual({ ...defaults, fontSize: "small" });
    expect(assistant.preview$.get()).toBeUndefined();
    expect(assistant.state$.messages.peek().at(-1)?.proposal?.status).toBe("discarded");
    assistant.apply(id);
    expect(readAssistantSettings()).toEqual({ ...defaults, fontSize: "small" });
  });

  it("drops a reply or failure that arrives after close", async () => {
    const reply = deferred();
    const assistant = createMarkdownAssistant({ run: () => reply.promise });
    const sent = assistant.send("long-form");
    expect(assistant.state$.pending.peek()).toBe(true);

    assistant.close();
    reply.resolve(longForm);
    await sent;

    expect(assistant.state$.pending.peek()).toBe(false);
    expect(assistant.state$.messages.peek()).toEqual([]);
    assistant.setShowAfter(true);
    expect(assistant.preview$.get()).toBeUndefined();
    expect(readAssistantSettings()).toEqual(defaults);

    const failure = deferred();
    const second = createMarkdownAssistant({ run: () => failure.promise });
    const failed = second.send("again");
    second.close();
    failure.reject(new Error("Cancelled."));
    await failed;
    expect(second.state$.messages.peek()).toEqual([]);
  });

  it("leaves a turn cancelled by close out of later requests, even when its reply arrives late", async () => {
    const first = deferred();
    const run = jest.fn((_prompt: string, _signal: AbortSignal) => Promise.resolve(longForm)).mockReturnValueOnce(first.promise);
    const assistant = createMarkdownAssistant({ run });
    const cancelled = assistant.send("Use a monospaced font");
    assistant.close();
    await assistant.send("Make it calmer");
    first.resolve(JSON.stringify({ message: "Mono.", changes: { fontFamily: "mono" } }));
    await cancelled;

    expect(run.mock.calls[1]![0]).not.toContain("monospaced");
    expect(assistant.state$.messages.peek().map(message => message.text)).toEqual(["Make it calmer", "Here are 4 settings changes. Switch to After to see them in the editor."]);
    expect(assistant.state$.pending.peek()).toBe(false);
  });

  it("ignores actions from a card that is no longer the open proposal", async () => {
    const replies = [longForm, JSON.stringify({ message: "Bigger.", changes: { fontSize: "xlarge" } })];
    const assistant = createMarkdownAssistant({ run: async () => replies.shift()! });
    await assistant.send("long-form");
    const older = assistant.state$.messages.peek().at(-1)!.id;
    await assistant.send("bigger");
    const newer = assistant.state$.messages.peek().at(-1)!.id;

    assistant.apply(older);
    assistant.discard(older);
    expect(readAssistantSettings()).toEqual(defaults);
    expect(assistant.state$.messages.peek().at(-1)?.proposal?.status).toBe("open");

    assistant.apply(newer);
    expect(readAssistantSettings()).toEqual({ ...defaults, fontSize: "xlarge" });
  });

  it("applies nothing when a reviewed setting changed after the proposal", async () => {
    const assistant = createMarkdownAssistant({ run: async () => longForm });
    await assistant.send("long-form");
    const { id } = assistant.state$.messages.peek().at(-1)!;
    setMarkdownFontSizeSetting("small");

    assistant.apply(id);

    expect(readAssistantSettings()).toEqual({ ...defaults, fontSize: "small" });
    expect(assistant.state$.messages.peek().at(-2)?.proposal?.status).toBe("discarded");
    expect(assistant.state$.messages.peek().at(-1)).toMatchObject({ role: "error", text: "Font Size changed since this proposal, so nothing was applied. Ask again for a fresh proposal." });
  });

  it("settles the open proposal when a newer one arrives and shows model errors", async () => {
    const replies = [longForm, JSON.stringify({ message: "Bigger.", changes: { fontSize: "xlarge" } })];
    const assistant = createMarkdownAssistant({ run: async () => replies.shift() ?? "not json" });
    await assistant.send("long-form");
    assistant.setShowAfter(true);
    await assistant.send("bigger");

    expect(assistant.state$.messages.peek().map(message => message.proposal?.status)).toEqual([undefined, "discarded", undefined, "open"]);
    expect(assistant.preview$.get()).toBeUndefined();

    await assistant.send("third");
    expect(assistant.state$.messages.peek().at(-1)).toMatchObject({ role: "error", text: "The Assistant's reply was not in the expected format." });
    expect(readAssistantSettings()).toEqual(defaults);
  });
});

it("runs send, After, Discard, then send and Apply through the panel", async () => {
  const assistant = createMarkdownAssistant({ run: async () => longForm });
  const view = await render(<MarkdownAssistantPanel assistant={assistant} colors={colors} onClose={jest.fn()} />);
  const notice = "Your chat and relevant settings go to Claude. Organization-managed hooks can receive the prompt.";
  // Non-selectable text is not an accessibility element on macOS.
  expect(view.getByText(notice).props.selectable).toBe(true);
  expect(view.container.queryAll(node => node.type === "NativeButton" && node.props.title === "Send")).toHaveLength(1);

  await changeComposer(view.getByLabelText("Ask Assistant"), "Make this nicer for long-form writing");
  await fireEvent(view.getByLabelText("Ask Assistant"), "sparkTextInputSubmit");
  await view.findByText("Here are 4 settings changes. Switch to After to see them in the editor.");
  expect(view.queryByText(notice)).toBeNull();
  expect(view.getByLabelText("Font: Theme to Serif").props.accessible).toBe(true);
  expect(view.getByLabelText("Formatting Toolbar: Top to Floating")).toBeTruthy();

  const segmented = () => view.container.queryAll(node => node.type === "NativeSegmentedControl")[0]!;
  await fireEvent(segmented(), "valueChange", { nativeEvent: { value: "after" } });
  expect(assistant.preview$.get()?.fontFamily).toBe("serif");
  await fireEvent(nativeButton(view, "Discard"), "buttonPress");
  expect(assistant.preview$.get()).toBeUndefined();
  expect(view.getByText("Discarded")).toBeTruthy();

  await changeComposer(view.getByLabelText("Ask Assistant"), "Again");
  await fireEvent(nativeButton(view, "Send"), "buttonPress");
  await fireEvent(await waitFor(() => nativeButton(view, "Apply 4 changes")), "buttonPress");
  expect(readAssistantSettings()).toMatchObject({ contentWidth: "narrow", fontFamily: "serif", fontSize: "large", formattingToolbarMode: "selection" });
  expect(view.getByText("Applied")).toBeTruthy();
  await view.unmount();
});

it("returns focus to the composer after send, Discard and Apply", async () => {
  const reply = deferred();
  const replies = [reply.promise, Promise.resolve(longForm)];
  const assistant = createMarkdownAssistant({ run: () => replies.shift()! });
  const view = await render(<MarkdownAssistantPanel assistant={assistant} colors={colors} onClose={jest.fn()} />);
  const composer = () => view.getByLabelText("Ask Assistant");
  const focused = () => assistant.state$.composerFocused.peek();

  await changeComposer(composer(), "long-form");
  await fireEvent(nativeButton(view, "Send"), "buttonPress");
  expect(focused()).toBe(true);
  expect(composer().props.disabled).toBe(false);
  reply.resolve(longForm);
  await fireEvent(composer(), "inputBlur");
  await fireEvent(await waitFor(() => nativeButton(view, "Discard")), "buttonPress");
  expect(focused()).toBe(true);

  await changeComposer(composer(), "again");
  await fireEvent(composer(), "sparkTextInputSubmit");
  await fireEvent(composer(), "inputBlur");
  await fireEvent(await waitFor(() => nativeButton(view, "Apply 4 changes")), "buttonPress");
  expect(focused()).toBe(true);
  await view.unmount();
});

it("keeps the draft on a blank or pending Return, then sends the draft once after an error", async () => {
  const reply = deferred();
  const run = jest.fn().mockReturnValueOnce(reply.promise).mockResolvedValueOnce(longForm);
  const assistant = createMarkdownAssistant({ run });
  const view = await render(<MarkdownAssistantPanel assistant={assistant} colors={colors} onClose={jest.fn()} />);
  const composer = () => view.getByLabelText("Ask Assistant");
  const pressReturn = () => fireEvent(composer(), "sparkTextInputSubmit");
  mockFocus.mockClear();
  await fireEvent(composer(), "inputFocus");

  await pressReturn();
  expect(run).not.toHaveBeenCalled();

  const input = composer();
  await act(async () => {
    input.props.onTextChange({ nativeEvent: { text: "first", eventCount: 1 } });
    input.props.onSparkTextInputSubmit();
    input.props.onSparkTextInputSubmit();
  });
  expect(run.mock.calls[0]![0]).toContain("first");
  await changeComposer(composer(), "next");
  await pressReturn();
  expect(composer().props.text).toBe("next");
  expect(run).toHaveBeenCalledTimes(1);
  expect(nativeButton(view, "Send").props.disabled).toBe(true);
  expect(assistant.state$.composerFocused.peek()).toBe(true);
  expect(mockFocus).not.toHaveBeenCalled();

  reply.reject(new Error("Claude exited with code 1"));
  await view.findByText("Claude exited with code 1");
  expect(assistant.state$.pending.peek()).toBe(false);
  expect(composer().props.text).toBe("next");
  await pressReturn();
  expect(composer().props.text).toBe("");
  expect(run).toHaveBeenCalledTimes(2);
  expect(run.mock.calls[1]![0]).toContain("next");
  await waitFor(() => nativeButton(view, "Apply 4 changes"));
  await view.unmount();
});

it("keeps each card's buttons on its own proposal and reports composer focus", async () => {
  const replies = [longForm, JSON.stringify({ message: "Bigger.", changes: { fontSize: "xlarge" } })];
  const assistant = createMarkdownAssistant({ run: async () => replies.shift()! });
  const view = await render(<MarkdownAssistantPanel assistant={assistant} colors={colors} onClose={jest.fn()} />);
  const composer = view.getByLabelText("Ask Assistant");

  await fireEvent(composer, "inputFocus");
  expect(assistant.state$.composerFocused.peek()).toBe(true);
  await changeComposer(composer, "long-form");
  await fireEvent(composer, "sparkTextInputSubmit");
  const olderApply = await waitFor(() => nativeButton(view, "Apply 4 changes"));
  await changeComposer(composer, "bigger");
  await fireEvent(composer, "sparkTextInputSubmit");
  await waitFor(() => nativeButton(view, "Apply 1 change"));
  await fireEvent(olderApply, "buttonPress");
  expect(readAssistantSettings()).toEqual(defaults);
  await fireEvent(composer, "inputBlur");
  expect(assistant.state$.composerFocused.peek()).toBe(false);
  await view.unmount();
});


it("blurs a closing composer and preserves its draft for reopening", async () => {
  const run = jest.fn();
  const onClose = jest.fn();
  const assistant = createMarkdownAssistant({ run });
  const panel = (open: boolean) => <MarkdownAssistantPanel assistant={assistant} colors={colors} onClose={onClose} open={open} />;
  const view = await render(panel(true));
  await fireEvent(view.getByLabelText("Ask Assistant"), "inputFocus");
  expect(assistant.state$.composerFocused.peek()).toBe(true);
  await changeComposer(view.getByLabelText("Ask Assistant"), "Keep this");
  mockBlur.mockClear();

  await fireEvent(nativeButton(view, "✕"), "buttonPress");
  expect(onClose).toHaveBeenCalledTimes(1);
  await view.rerender(panel(false));
  expect(mockBlur).toHaveBeenCalledTimes(1);
  expect(assistant.state$.composerFocused.peek()).toBe(false);
  await view.rerender(panel(true));
  expect(view.getByLabelText("Ask Assistant").props.text).toBe("Keep this");
  expect(run).not.toHaveBeenCalled();
  await view.unmount();
});

import { getLegendDisplayTheme } from "@legend-apps/theme";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import React, { createRef } from "react";
import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { MarkdownFormattingToolbar } from "../MarkdownFormattingToolbar";
import { MarkdownPluginReviewBar } from "../MarkdownPluginReviewBar";
import { MarkdownWindowTheme } from "../markdownWindowTheme";

const mockToolbarLayouts = {
  selection: {
    shown: ["bold", "italic", "underline", "strikethrough", "link", "code-block"],
  },
  top: {
    shown: ["paragraph", "heading-1", "heading-2"],
  },
};

const mockPluginCommand = { id: "com.example.house-style.check-document", title: "Check Document" };
const mockPlugin = { enabled: false };

jest.mock("../markdownSettings", () => ({
  useMarkdownDisplayThemeSetting: () => "light",
  useMarkdownToolbarLayoutSetting: (layoutId: "selection" | "top") => mockToolbarLayouts[layoutId],
}));

jest.mock("../markdownPluginHost", () => ({
  useMarkdownPluginToolbarCommands: (layoutId: "selection" | "top") => (mockPlugin.enabled && layoutId === "top" ? [mockPluginCommand] : []),
}));

function commandsFixture() {
  return {
    insertLink: jest.fn(),
    insertThematicBreak: jest.fn(),
    setHeading: jest.fn(),
    setParagraph: jest.fn(),
    toggleBlockquote: jest.fn(),
    toggleBold: jest.fn(),
    toggleCodeBlock: jest.fn(),
    toggleItalic: jest.fn(),
    toggleOrderedList: jest.fn(),
    toggleSpoiler: jest.fn(),
    toggleStrikethrough: jest.fn(),
    toggleTaskList: jest.fn(),
    toggleUnderline: jest.fn(),
    toggleUnorderedList: jest.fn(),
  } as unknown as MarkdownDocumentCommands;
}

function commandsRefFixture(commands = commandsFixture()) {
  const commandsRef = createRef<MarkdownDocumentCommands>();
  commandsRef.current = commands;
  return { commands, commandsRef };
}

describe("MarkdownFormattingToolbar", () => {
  beforeEach(() => {
    mockPlugin.enabled = false;
    mockToolbarLayouts.selection = {
      shown: ["bold", "italic", "link"],
    };
    mockToolbarLayouts.top = {
      shown: ["paragraph", "heading-1", "heading-2"],
    };
  });

  it("renders top bottom and floating toolbar controls from their configured layouts", async () => {
    const { commands, commandsRef } = commandsRefFixture();
    const onInsertLink = jest.fn();
    const onAddComment = jest.fn();
    const onAskAI = jest.fn();

    const view = await render(
      <>
        <MarkdownFormattingToolbar commandsRef={commandsRef} />
        <MarkdownFormattingToolbar commandsRef={commandsRef} placement="bottom" />
        <MarkdownFormattingToolbar commandsRef={commandsRef} floating onInsertLink={onInsertLink} onAddComment={onAddComment} onAskAI={onAskAI} />
      </>,
    );

    expect(view.getAllByLabelText("Paragraph")).toHaveLength(2);
    expect(view.getAllByLabelText("Heading 1")).toHaveLength(2);
    expect(view.getAllByLabelText("Heading 2")).toHaveLength(2);
    expect(view.getByLabelText("Bold")).toBeTruthy();
    expect(view.getByLabelText("Italic")).toBeTruthy();
    expect(view.getByLabelText("Link")).toBeTruthy();
    expect(view.queryByLabelText("Code Block")).toBeNull();
    expect(view.getAllByLabelText(/^(Bold|Italic|Link|Add Comment|Ask AI)$/).map(button => button.props.accessibilityLabel))
      .toEqual(["Bold", "Italic", "Link", "Add Comment", "Ask AI"]);

    await fireEvent(view.getAllByLabelText("Heading 1")[0], "pressIn");
    await fireEvent(view.getByLabelText("Bold"), "pressIn");
    await fireEvent(view.getByLabelText("Link"), "pressIn");
    await fireEvent.press(view.getByLabelText("Add Comment"));
    await fireEvent.press(view.getByLabelText("Ask AI"));

    expect(commands.setHeading).toHaveBeenCalledWith(1);
    expect(commands.toggleBold).toHaveBeenCalledTimes(1);
    expect(onInsertLink).toHaveBeenCalledTimes(1);
    expect(onAddComment).toHaveBeenCalledTimes(1);
    expect(onAskAI).toHaveBeenCalledTimes(1);
    expect(commands.insertLink).not.toHaveBeenCalled();
    for (const label of ["Paragraph", "Bold", "Italic", "Link"]) {
      expect(view.getAllByLabelText(label)[0].props.tooltip).toBe(label);
    }
    await view.unmount();
  });

  it("colors the toolbar and plugin review in the previewing window", async () => {
    const { commandsRef } = commandsRefFixture();
    const { createMarkdownPluginReview } = jest.requireActual<typeof import("../markdownPluginHost")>("../markdownPluginHost");
    const review = createMarkdownPluginReview(commandsRef);
    review.proposal$.set({ message: "Plugin result" });
    const dark = getLegendDisplayTheme("dark");
    const light = getLegendDisplayTheme("light");
    const view = await render(
      <>
        <MarkdownWindowTheme.Provider value={dark}>
          <MarkdownFormattingToolbar commandsRef={commandsRef} />
          <MarkdownPluginReviewBar review={review} />
        </MarkdownWindowTheme.Provider>
        <MarkdownFormattingToolbar commandsRef={commandsRef} />
        <MarkdownPluginReviewBar review={review} />
      </>,
    );

    expect(view.getAllByLabelText("Paragraph").map(button => StyleSheet.flatten(button.props.style).backgroundColor))
      .toEqual([dark.colors.surfaceMuted, light.colors.surfaceMuted]);
    expect(view.getAllByLabelText("Plugin result").map(label => StyleSheet.flatten(label.props.style).color))
      .toEqual([dark.colors.foreground, light.colors.foreground]);
    await view.unmount();
  });

  it("appends enabled plugin commands to the docked toolbar and dispatches them by ID", async () => {
    mockPlugin.enabled = true;
    const { commandsRef } = commandsRefFixture();
    const onRunPluginCommand = jest.fn();
    const view = await render(<MarkdownFormattingToolbar commandsRef={commandsRef} onRunPluginCommand={onRunPluginCommand} />);

    await fireEvent.press(view.getByLabelText("Check Document"));
    expect(onRunPluginCommand).toHaveBeenCalledWith(mockPluginCommand.id);
    await view.unmount();
  });
});

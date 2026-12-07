import type { MarkdownDocumentCommands, MarkdownPassageReference } from "@legend-apps/markdown-document";
import { act, render, fireEvent } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { useMarkdownPersonalPluginPanel } from "../MarkdownPersonalPluginPanel";
import { createMarkdownEditProposals, type MarkdownEditProposals } from "../markdownEditProposals";
import { markdownSuggestedEditsPluginId } from "../markdownPluginHost";
import { setMarkdownPluginEnabled } from "../markdownSettings";
import { personalPlugins } from "../markdownPersonalPlugins";

test("submits a plugin replacement to the shared review controller and leaves applying to the editor", async () => {
  const passage: MarkdownPassageReference = {
    pane: Symbol(), generation: 8, blockId: "one", markdown: "Very good.", renderedText: "Very good.",
    start: 0, end: 9, quote: "Very good",
  };
  const showPassage = jest.fn(async (_target, _mode, onStatus) => onStatus("ready"));
  const applyEdit = jest.fn(() => true);
  const editSource = {
    target: passage,
    isCurrent: () => true,
    propose: (replacement: string) => ({ target: passage, replacement, apply: applyEdit }),
  };
  const preparePassageEdit = jest.fn(async () => editSource);
  const identity = { pane: passage.pane, generation: passage.generation, filename: "Fixture.md" };
  const commandsRef = { current: {
    capturePassage: (callback: (value: MarkdownPassageReference) => void) => callback(passage),
    showPassage,
    getPassageDocumentIdentity: () => identity,
    preparePassageEdit,
  } as unknown as MarkdownDocumentCommands };
  personalPlugins.initialize({ safeMode: false, primary: true });
  personalPlugins.approve({
    sdkVersion: 1, name: "Tighten", actionTitle: "Tighten", example: "Very good → good",
    source: "Fixture TSX",
    javascript: `
      const { createElement } = require("react");
      const { Pressable, Text, View } = require("react-native");
      module.exports.default = ({ selectionText, revealSelection, proposeEdit }) => createElement(View, null,
        createElement(Text, null, selectionText),
        createElement(Pressable, { onPress: revealSelection }, createElement(Text, null, "Jump")),
        createElement(Pressable, { onPress: () => proposeEdit("Good") }, createElement(Text, null, "Suggest"))
      );
    `,
  });
  const [plugin] = personalPlugins.plugins$.peek();
  const onError = jest.fn();
  const openReview = jest.fn(() => true);
  let review: MarkdownEditProposals | undefined;
  setMarkdownPluginEnabled(markdownSuggestedEditsPluginId, true);
  function Pane() {
    const [state] = useState(() => {
      const controller = createMarkdownEditProposals(commandsRef);
      controller.setActive(true);
      return controller;
    });
    review = state;
    const panel = useMarkdownPersonalPluginPanel(commandsRef, state, openReview, true, "Fixture.md", onError);
    return <>
      <Pressable onPress={() => panel.open(plugin.id)}><Text>Open plugin</Text></Pressable>
      <Pressable onPress={() => {
        const id = state.state$.proposals.peek()[0]?.id;
        if (id !== undefined) state.apply(id);
      }}><Text>Apply candidate</Text></Pressable>
      {panel.render()}
    </>;
  }
  const view = await render(<Pane />);
  try {
    expect(view.queryByText("Very good")).toBeNull();
    await fireEvent.press(view.getByText("Open plugin"));
    expect(view.getByText("Very good")).toBeTruthy();
    await fireEvent.press(view.getByText("Jump"));
    expect(showPassage).toHaveBeenCalledWith(passage, "jump", expect.any(Function));
    await fireEvent.press(view.getByText("Suggest"));
    expect(preparePassageEdit).toHaveBeenCalledWith(passage);
    expect(applyEdit).not.toHaveBeenCalled();
    expect(review?.state$.proposals.peek()).toMatchObject([{ target: passage, replacement: "Good", fromAI: false }]);
    expect(view.queryByText("Very good")).toBeNull();
    await fireEvent.press(view.getByText("Apply candidate"));
    expect(applyEdit).toHaveBeenCalledTimes(1);
    expect(review?.state$.proposals.peek()).toEqual([]);
    await fireEvent.press(view.getByText("Open plugin"));
    await fireEvent.press(view.getByText("Open plugin"));
    expect(personalPlugins.active(plugin.id)?.opening).toBeUndefined();
    let finishPreparation!: (source: typeof editSource) => void;
    preparePassageEdit.mockImplementationOnce(() => new Promise(resolve => { finishPreparation = resolve; }));
    await fireEvent.press(view.getByText("Suggest"));
    await fireEvent.press(view.getByLabelText("Close plugin sidebar"));
    await act(async () => { finishPreparation(editSource); });
    expect(review?.state$.proposals.peek()).toEqual([]);
    expect(applyEdit).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  } finally {
    await view.unmount();
    personalPlugins.uninstall(plugin.id);
    setMarkdownPluginEnabled(markdownSuggestedEditsPluginId, false);
  }
});

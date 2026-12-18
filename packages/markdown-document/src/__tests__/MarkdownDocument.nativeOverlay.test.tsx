import { MarkdownBlockRenderer, MarkdownEditorHost, MarkdownEditorHostCommands } from "@legend-apps/markdown-block-editor";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Image, Linking, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { MarkdownDocument, MarkdownDocumentView } from "../MarkdownDocument";
import { MarkdownBlockRow, MarkdownRowEditorInput } from "../MarkdownBlockRow";
import { defaultMarkdownStyle } from "../styles";
import type {
  MarkdownBlockMetadata,
  MarkdownBlockSnapshot,
  MarkdownDocumentAdapter,
  MarkdownDocumentCommands,
  MarkdownDocumentSnapshot,
  MarkdownPassageReference,
  MarkdownTransaction,
  MarkdownTransactionResult,
} from "../types";

const { __legendListTestHooks } = jest.requireMock("@legendapp/list/react-native") as {
  __legendListTestHooks: {
    setItemSize: jest.Mock;
    scrollToIndex: jest.Mock;
    viewport: { override?: { start: number; end: number; elementAtIndex?: (index: number) => object | undefined } };
  };
};
const { __enrichedMarkdownTestHooks } = jest.requireMock("react-native-enriched-markdown") as {
  __enrichedMarkdownTestHooks: {
    inputInstances: () => Array<{
      focus: jest.Mock;
      setSelection: jest.Mock;
      setSelectionForVerticalNavigation: jest.Mock;
      setValue: jest.Mock;
      insertLink: jest.Mock;
    }>;
  };
};

jest.mock("../constants", () => ({
  ...jest.requireActual("../constants"),
  usesNativeEditorOverlay: true,
}));

function block(id: string, index: number, markdown: string): MarkdownBlockSnapshot {
  return {
    contentEndByte: markdown.length,
    contentStartByte: 0,
    depth: 0,
    headingLevel: 0,
    id,
    index,
    markdown,
    sourceEndByte: markdown.length,
    sourceStartByte: 0,
    textRevision: 0,
    type: "paragraph",
  };
}

function headingBlock(id: string, index: number, markdown: string, headingLevel: MarkdownBlockSnapshot["headingLevel"]): MarkdownBlockSnapshot {
  return {
    ...block(id, index, markdown),
    headingLevel,
    type: "heading",
  };
}

function headingLevelFromMarkdown(markdown: string) {
  const match = /^(#{1,6})\s/.exec(markdown);
  return match ? match[1]!.length : 0;
}

function metadataOnly(block: MarkdownBlockSnapshot): MarkdownBlockMetadata {
  const { markdown: _markdown, ...metadata } = block;
  return metadata;
}

function snapshot(initialBlocks: MarkdownBlockSnapshot[]): MarkdownDocumentSnapshot {
  return {
    blockCount: initialBlocks.length,
    documentId: "test-document",
    filename: "test.md",
    initialBlocks,
    sourceSize: 100,
    timing: {
      documentMs: 0,
      parseMs: 0,
      readMs: 0,
    },
  };
}

class NativeOverlayAdapter implements MarkdownDocumentAdapter {
  applyTransactions: MarkdownTransaction[] = [];
  pendingGetBlockGate: Promise<void> | undefined;
  pendingTransactionGate: Promise<void> | undefined;
  private blocks: MarkdownBlockSnapshot[] = [];
  private nextBlockNumber = 100;
  private revision = 0;

  constructor(
    private documentSnapshot: MarkdownDocumentSnapshot,
    private options: { metadataOnlySyncBlocks?: boolean; splitParagraphUpdates?: boolean } = {},
  ) {}

  get blockIds() {
    return this.blocks.map((candidate) => candidate.id);
  }

  get sourceMarkdown() {
    return this.blocks.map((candidate) => candidate.markdown).join("\n\n");
  }

  async load() {
    this.blocks = [...this.documentSnapshot.initialBlocks] as MarkdownBlockSnapshot[];
    return this.documentSnapshot;
  }

  async getBlock(_documentId: string, blockId: string) {
    if (this.pendingGetBlockGate) {
      await this.pendingGetBlockGate;
      this.pendingGetBlockGate = undefined;
    }

    const blockSnapshot = this.blocks.find((candidate) => candidate.id === blockId);
    if (!blockSnapshot) {
      throw new Error(`Missing test block: ${blockId}`);
    }
    return blockSnapshot;
  }

  getBlockAtIndexSync(_documentId: string, index: number) {
    const blockSnapshot = this.blocks[index];
    return this.options.metadataOnlySyncBlocks && blockSnapshot ? metadataOnly(blockSnapshot) : blockSnapshot;
  }

  async getBlocks(_documentId: string, startIndex: number, count: number) {
    return this.blocks.slice(startIndex, startIndex + count);
  }

  async applyTransaction(_documentId: string, transaction: MarkdownTransaction): Promise<MarkdownTransactionResult> {
    this.applyTransactions.push(transaction);
    if (this.pendingTransactionGate) {
      await this.pendingTransactionGate;
      this.pendingTransactionGate = undefined;
    }
    if (transaction.type === "replaceBlockRange" || transaction.type === "joinEmptyBlocks") {
      const startIndex = this.blocks.findIndex((candidate) => candidate.id === transaction.startBlockId);
      const endIndex = this.blocks.findIndex((candidate) => candidate.id === transaction.endBlockId);
      if (startIndex < 0 || endIndex < startIndex) {
        throw new Error(`Missing test block range: ${transaction.startBlockId} ${transaction.endBlockId}`);
      }

      const markdown = transaction.markdown ?? "";
      const nextHeadingLevel = headingLevelFromMarkdown(markdown);
      const nextBlock = {
        ...this.blocks[startIndex]!,
        contentEndByte: markdown.length,
        contentStartByte: 0,
        headingLevel: nextHeadingLevel,
        markdown,
        sourceEndByte: markdown.length,
        textRevision: this.blocks[startIndex]!.textRevision + 1,
        type: nextHeadingLevel > 0 ? "heading" : "paragraph",
      } satisfies MarkdownBlockSnapshot;
      const deleteCount = endIndex - startIndex + 1;
      const removesRange = transaction.type === "replaceBlockRange" && markdown === "" && deleteCount < this.blocks.length;
      const retiredBlockIds = this.blocks.slice(startIndex + (removesRange ? 0 : 1), endIndex + 1).map((candidate) => candidate.id);
      const changedBlocks = removesRange ? [] : this.options.splitParagraphUpdates
        ? markdown.split("\n\n").map((text, offset) => ({
          ...nextBlock, markdown: text, index: startIndex + offset,
          id: offset === 0 ? nextBlock.id : this.nextBlockId(),
        })) : [nextBlock];
      let sourceOffset = nextBlock.sourceStartByte;
      for (const changed of changedBlocks) {
        changed.sourceStartByte = sourceOffset;
        changed.sourceEndByte = sourceOffset + Buffer.byteLength(changed.markdown);
        changed.contentStartByte = changed.sourceStartByte;
        changed.contentEndByte = changed.sourceEndByte;
        sourceOffset = changed.sourceEndByte + 2;
      }
      this.blocks.splice(startIndex, deleteCount, ...changedBlocks);
      this.blocks = this.blocks.map((candidate, index) => ({ ...candidate, index }));
      this.revision += 1;

      return {
        changedBlocks,
        changedRange: {
          blockIds: changedBlocks.map((changed) => changed.id),
          deleteCount,
          startBlockIndex: startIndex,
        },
        retiredBlockIds,
        removedSeparator: transaction.type === "joinEmptyBlocks" ? "\n \n\r\n" : undefined,
        revision: this.revision,
        sourceLength: sourceOffset,
      };
    }

    if (transaction.type === "splitBlock") {
      const index = this.blocks.findIndex((candidate) => candidate.id === transaction.blockId);
      if (index < 0) {
        throw new Error(`Missing test block: ${transaction.blockId}`);
      }

      const originalBlock = this.blocks[index]!;
      const beforeHeadingLevel = headingLevelFromMarkdown(transaction.beforeMarkdown);
      const afterHeadingLevel = headingLevelFromMarkdown(transaction.afterMarkdown);
      const beforeBlock = {
        ...originalBlock,
        contentEndByte: transaction.beforeMarkdown.length,
        contentStartByte: 0,
        headingLevel: beforeHeadingLevel,
        markdown: transaction.beforeMarkdown,
        sourceEndByte: transaction.beforeMarkdown.length,
        textRevision: originalBlock.textRevision + 1,
        type: beforeHeadingLevel > 0 ? "heading" : "paragraph",
      } satisfies MarkdownBlockSnapshot;
      const afterBlock = {
        ...originalBlock,
        contentEndByte: transaction.afterMarkdown.length,
        contentStartByte: 0,
        headingLevel: afterHeadingLevel,
        id: this.nextBlockId(),
        index: index + 1,
        markdown: transaction.afterMarkdown,
        sourceEndByte: transaction.afterMarkdown.length,
        sourceStartByte: 0,
        textRevision: 0,
        type: afterHeadingLevel > 0 ? "heading" : transaction.afterMarkdown === originalBlock.markdown ? originalBlock.type : "paragraph",
      } satisfies MarkdownBlockSnapshot;

      this.blocks.splice(index, 1, beforeBlock, afterBlock);
      this.blocks = this.blocks.map((candidate, nextIndex) => ({ ...candidate, index: nextIndex }));
      this.revision += 1;

      return {
        changedBlocks: [this.blocks[index]!, this.blocks[index + 1]!],
        changedRange: {
          blockIds: [beforeBlock.id, afterBlock.id],
          deleteCount: 1,
          startBlockIndex: index,
        },
        retiredBlockIds: [],
        revision: this.revision,
        sourceLength: this.blocks.reduce((total, blockSnapshot) => total + blockSnapshot.markdown.length, 0),
      };
    }

    if (transaction.type !== "updateBlockMarkdown") {
      throw new Error(`Unexpected native overlay transaction: ${transaction.type}`);
    }

    const index = this.blocks.findIndex((candidate) => candidate.id === transaction.blockId);
    if (index < 0) {
      throw new Error(`Missing test block: ${transaction.blockId}`);
    }

    this.revision += 1;
    const nextHeadingLevel = headingLevelFromMarkdown(transaction.markdown);
    const nextBlock = {
      ...this.blocks[index]!,
      contentEndByte: transaction.markdown.length,
      contentStartByte: 0,
      headingLevel: nextHeadingLevel,
      markdown: transaction.markdown,
      sourceEndByte: transaction.markdown.length,
      textRevision: this.blocks[index]!.textRevision + 1,
      type: nextHeadingLevel > 0 ? "heading" : "paragraph",
    } satisfies MarkdownBlockSnapshot;
    const changedBlocks = this.options.splitParagraphUpdates
      ? transaction.markdown.split(/\n\n|\n(?=#{1,6}[ \t])/).map((markdown, offset) => {
        const headingLevel = headingLevelFromMarkdown(markdown);
        return {
          ...nextBlock, markdown, headingLevel, type: headingLevel ? "heading" as const : "paragraph" as const,
          index: index + offset, id: offset === 0 ? nextBlock.id : this.nextBlockId(),
        };
      })
      : [nextBlock];
    let sourceOffset = nextBlock.sourceStartByte;
    for (const changed of changedBlocks) {
      changed.sourceStartByte = sourceOffset;
      changed.sourceEndByte = sourceOffset + Buffer.byteLength(changed.markdown);
      changed.contentStartByte = changed.sourceStartByte;
      changed.contentEndByte = changed.sourceEndByte;
      sourceOffset = changed.sourceEndByte + 2;
    }
    this.blocks.splice(index, 1, ...changedBlocks);
    this.blocks = this.blocks.map((candidate, index) => ({ ...candidate, index }));

    return {
      changedBlocks,
      changedRange: {
        blockIds: changedBlocks.map((block) => block.id),
        deleteCount: 1,
        startBlockIndex: index,
      },
      retiredBlockIds: [],
      revision: this.revision,
      sourceLength: sourceOffset,
    };
  }

  async save() {}

  async saveAs() {}

  saveCopy(_documentId: string, _path: string) {}

  async getFileStatus() { return "unchanged"; }

  resolveFilePath(filename: string) { return filename; }

  async close() {}

  private nextBlockId() {
    const existingBlockIds = new Set(this.blocks.map((candidate) => candidate.id));
    let id = `d1:b${this.nextBlockNumber}`;
    while (existingBlockIds.has(id)) {
      this.nextBlockNumber += 1;
      id = `d1:b${this.nextBlockNumber}`;
    }
    this.nextBlockNumber += 1;
    return id;
  }
}

function renderedNodeIndex(renderer: TestRenderer.ReactTestRenderer, predicate: (node: TestRenderer.ReactTestInstance) => boolean) {
  return renderer.root.findAll(() => true).findIndex(predicate);
}

function editorInput(root: TestRenderer.ReactTestRenderer | TestRenderer.ReactTestInstance) {
  const testRoot = "root" in root ? root.root : root;
  const input = testRoot.findAllByProps({ testID: "markdown-editor-input" })[0];
  if (!input) {
    throw new Error("Missing markdown editor input");
  }
  return input;
}

function nativeHost(renderer: TestRenderer.ReactTestRenderer) {
  return renderer.root.find((node) => (
    typeof node.props.activeBlockId === "string" &&
    typeof node.props.onBeginEditing === "function" &&
    typeof node.props.onEditorFrameChange === "function"
  ));
}

describe("shared Markdown files", () => {
  it("joins unsaved edits, shares history, and keeps the backing alive until the last view closes", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original")]));
    jest.spyOn(adapter, "resolveFilePath").mockImplementation(filename => filename.replace(/^alias\//, ""));
    const load = jest.spyOn(adapter, "load");
    const close = jest.spyOn(adapter, "close");
    const save = jest.spyOn(adapter, "save");
    const first = React.createRef<MarkdownDocumentCommands>();
    const second = React.createRef<MarkdownDocumentCommands>();
    const third = React.createRef<MarkdownDocumentCommands>();
    const dirty = jest.fn();
    const policy = { autosave: false };
    function panes(showFirst: boolean, showThird = false) {
      return <>
        {showFirst && <MarkdownDocument key="first" adapter={adapter} filename="test.md" shareFile
          ref={first} autoFocusFirstBlock savePolicy={policy} />}
        <MarkdownDocument key="second" adapter={adapter} filename="alias/test.md" shareFile
          ref={second} onDirtyChange={dirty} savePolicy={policy} />
        {showThird && <MarkdownDocument key="third" adapter={adapter} filename="test.md" shareFile
          ref={third} savePolicy={policy} />}
      </>;
    }
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(panes(true)); });
    try {
      expect(load).toHaveBeenCalledTimes(1);
      const peerRevision = () => renderer.root.findAllByType(EnrichedMarkdownText)[1]!.props.nativeMarkdownRevision;
      const before = peerRevision();
      await act(async () => editorInput(renderer).props.onChangeMarkdown("Unsaved"));
      expect(adapter.applyTransactions).toHaveLength(1);
      expect(dirty).toHaveBeenLastCalledWith(true);
      expect(peerRevision()).toBeGreaterThan(before);
      expect((await second.current!.readBlocks()).blocks[0]?.markdown).toBe("Unsaved");
      await act(async () => renderer.update(panes(true, true)));
      expect(load).toHaveBeenCalledTimes(1);
      expect((await third.current!.readBlocks()).blocks[0]?.markdown).toBe("Unsaved");
      expect(save).not.toHaveBeenCalled();

      await act(async () => second.current!.undo());
      expect(adapter.applyTransactions).toHaveLength(2);
      expect((await first.current!.readBlocks()).blocks[0]?.markdown).toBe("Original");
      await act(async () => renderer.update(panes(false, true)));
      expect(close).not.toHaveBeenCalled();
      await act(async () => third.current!.redo());
      expect(adapter.applyTransactions).toHaveLength(3);
      expect((await second.current!.readBlocks()).blocks[0]?.markdown).toBe("Unsaved");
      await act(async () => { await Promise.all([second.current!.save(), third.current!.save()]); });
      expect(save).toHaveBeenCalledTimes(1);
      expect(dirty).toHaveBeenLastCalledWith(false);
    } finally {
      await act(async () => renderer.unmount());
    }
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("renders the rows of a view that opens a shared file after it loaded", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original"), block("second", 1, "Next")]));
    const panes = (showSecond: boolean) => <>
      <MarkdownDocument key="first" adapter={adapter} filename="test.md" shareFile />
      {showSecond && <MarkdownDocument key="second" adapter={adapter} filename="test.md" shareFile />}
    </>;
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(panes(false)); });
    try {
      await act(async () => renderer.update(panes(true)));
      // Both blocks render in both views.
      expect(renderer.root.findAllByType(EnrichedMarkdownText)).toHaveLength(4);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("opens a preloaded file in its first render without loading it again", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original"), block("second", 1, "Next")]));
    const preloaded = await adapter.load();
    // Only an adapter with the synchronous block index opens a preload.
    Object.assign(adapter, {
      takeLoaded: jest.fn(() => preloaded),
      getBlockIdAtIndexSync: (_documentId: string, index: number) => adapter.blockIds[index],
      getBlockIndexForIdSync: (_documentId: string, id: string) => adapter.blockIds.indexOf(id),
    });
    const load = jest.spyOn(adapter, "load");
    const onLoaded = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    // A synchronous pass: no awaited load can finish before the assertions.
    act(() => { renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" shareFile onLoaded={onLoaded} />); });
    try {
      expect(renderer.root.findAllByType(EnrichedMarkdownText)).toHaveLength(2);
      expect(onLoaded).toHaveBeenCalledTimes(1);
      expect(load).not.toHaveBeenCalled();
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("merges rapid native input from two views and does not replay a peer update", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original"), block("next", 1, "Next")]));
    const left = React.createRef<MarkdownDocumentCommands>();
    const right = React.createRef<MarkdownDocumentCommands>();
    const policy = { autosave: false };
    let release!: () => void;
    adapter.pendingTransactionGate = new Promise<void>(resolve => { release = resolve; });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<>
        <View testID="left"><MarkdownDocument adapter={adapter} filename="test.md" shareFile
          autoFocusFirstBlock ref={left} savePolicy={policy} /></View>
        <View testID="right"><MarkdownDocument adapter={adapter} filename="test.md" shareFile
          autoFocusFirstBlock ref={right} savePolicy={policy} /></View>
      </>);
    });
    const leftInput = () => editorInput(renderer.root.findByProps({ testID: "left" }));
    const rightInput = () => editorInput(renderer.root.findByProps({ testID: "right" }));
    try {
      await act(async () => {
        leftInput().props.onChangeMarkdown("α Original");
        await Promise.resolve();
        rightInput().props.onChangeMarkdown("Original β");
        rightInput().props.onChangeMarkdown("Original βγ");
        release();
      });
      expect(adapter.applyTransactions).toHaveLength(2);
      expect(adapter.sourceMarkdown).toBe("α Original βγ\n\nNext");
      const rightHost = renderer.root.findByProps({ testID: "right" }).find((node) => (
        typeof node.props.activeBlockId === "string" && typeof node.props.onActiveBlockSynchronized === "function"
      ));
      // A peer update is acknowledged only after native has safely applied it.
      await act(async () => rightHost.props.onActiveBlockSynchronized({ nativeEvent: {
        blockId: "first", before: "Original βγ", after: "α Original βγ",
      } }));
      expect(adapter.applyTransactions).toHaveLength(2);
      await act(async () => rightInput().props.onChangeMarkdown("α Original βγδ"));
      expect(adapter.sourceMarkdown).toBe("α Original βγδ\n\nNext");
      await act(async () => left.current!.undo());
      expect(adapter.sourceMarkdown).toBe("α Original\n\nNext");

      adapter.pendingTransactionGate = new Promise<void>(resolve => { release = resolve; });
      await act(async () => {
        leftInput().props.onChangeMarkdown("α Original left");
        await Promise.resolve();
        rightInput().props.onChangeMarkdown("α Original βγδ right");
        rightHost.props.onBeginEditing({ nativeEvent: {
          blockId: "next", markdown: "Next", height: 25, rowHeight: 25, width: 600, x: 0, y: 40,
        } });
        release();
      });
      expect(adapter.sourceMarkdown).toBe("α Original left right\n\nNext");
      expect(rightHost.props.activeBlockId).toBe("next");

      adapter.pendingTransactionGate = new Promise<void>(resolve => { release = resolve; });
      await act(async () => {
        leftInput().props.onChangeMarkdown("α Original left!");
        await Promise.resolve();
        rightInput().props.onChangeMarkdown("Next with draft");
        right.current!.focusPreviousBlock();
        await Promise.resolve();
        release();
      });
      expect(adapter.sourceMarkdown).toBe("α Original left right!\n\nNext with draft");
      expect(rightHost.props.activeBlockId).toBe("first");

      await act(async () => right.current!.focusNextBlock());
      expect(rightHost.props.activeBlockId).toBe("next");
      const leftHost = renderer.root.findByProps({ testID: "left" }).find(node => typeof node.props.onDeleteAtEnd === "function");
      await act(async () => {
        leftHost.props.onDeleteAtEnd({ nativeEvent: { blockId: "first" } });
        rightInput().props.onChangeMarkdown("Next with draft!");
      });
      expect(adapter.sourceMarkdown).toBe("α Original left right!Next with draft!");
      expect(rightHost.props.activeBlockId).toBe("");
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it.each([
    ["split", "Peer Original\n\n suffix\n\nNext"],
    ["format", "## Peer Original suffix\n\nNext"],
    ["paste", "Peer Original! suffix\n\nNext"],
    ["merge", "Peer Original suffixNext"],
  ] as const)("rebases a native %s while the peer update awaits acknowledgement", async (action, expected) => {
    const initial = "Original suffix";
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, initial), block("next", 1, "Next")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    const policy = { autosave: false };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<>
        <View testID="left"><MarkdownDocument adapter={adapter} filename="test.md" shareFile
          autoFocusFirstBlock savePolicy={policy} /></View>
        <View testID="right"><MarkdownDocument adapter={adapter} filename="test.md" shareFile
          autoFocusFirstBlock ref={commands} savePolicy={policy} /></View>
      </>);
    });
    try {
      const leftInput = editorInput(renderer.root.findByProps({ testID: "left" }));
      const host = renderer.root.findByProps({ testID: "right" }).find(node => typeof node.props.onEnterPressed === "function");
      await act(async () => leftInput.props.onChangeMarkdown("Peer " + initial));
      await act(async () => {
        const nativeEvent = { blockId: "first", beforeMarkdown: "Original", afterMarkdown: " suffix" };
        if (action === "split") host.props.onEnterPressed({ nativeEvent });
        if (action === "paste") host.props.onPasteMarkdown({ nativeEvent: { ...nativeEvent, text: "!" } });
        if (action === "format") commands.current!.setHeading(2);
        if (action === "merge") host.props.onDeleteAtEnd({ nativeEvent });
      });
      expect(adapter.sourceMarkdown).toBe(expected);
      await act(async () => commands.current!.undo());
      expect(adapter.sourceMarkdown).toBe("Peer Original suffix\n\nNext");
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("rekeys the shared native view and orders queued saves around a rename", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original")]));
    jest.spyOn(adapter, "resolveFilePath").mockImplementation(path => path.replace(/^\/directory-alias\//, "/docs/"));
    const operations: string[] = [];
    let path = "/docs/original.md";
    let releaseSave!: () => void;
    let beginSave!: () => void;
    const saveStarted = new Promise<void>(resolve => { beginSave = resolve; });
    jest.spyOn(adapter, "save").mockImplementation(async () => { operations.push(`save:${path}:${adapter.sourceMarkdown}`); })
      .mockImplementationOnce(async () => {
        beginSave();
        await new Promise<void>(resolve => { releaseSave = resolve; });
        operations.push(`save:${path}:${adapter.sourceMarkdown}`);
      });
    const rename = jest.fn((_id: string, destination: string) => {
      operations.push(`rename:${path}:${destination}`);
      path = destination;
    });
    const finishRename = jest.fn(() => { operations.push(`retarget:${path}`); });
    const prepareRename = jest.fn(() => {
      operations.push(`prepare:${path}`);
      return finishRename;
    });
    Object.assign(adapter, { renameFile: rename });
    const load = jest.spyOn(adapter, "load");
    const left = React.createRef<MarkdownDocumentCommands>();
    const right = React.createRef<MarkdownDocumentCommands>();
    const policy = { autosave: false };
    const onRenamed = jest.fn();
    const panes = (filename: string) => <>
      <MarkdownDocument adapter={adapter} filename={filename.replace("/docs/", "/directory-alias/")} shareFile autoFocusFirstBlock
        ref={left} onFileRenamed={onRenamed} savePolicy={policy} />
      <MarkdownDocument adapter={adapter} filename={filename} shareFile
        ref={right} onFileRenamed={onRenamed} savePolicy={policy} />
    </>;
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(panes(path)); });
    try {
      const view = left.current!.getCloseState();
      await act(async () => editorInput(renderer).props.onChangeMarkdown("Local edit"));
      expect(adapter.sourceMarkdown).toBe("Local edit");
      await act(async () => {
        const saving = right.current!.save();
        await saveStarted;
        const renaming = left.current!.renameFile("renamed.md", prepareRename);
        expect(rename).not.toHaveBeenCalled();
        expect(prepareRename).not.toHaveBeenCalled();
        releaseSave();
        await Promise.all([saving, renaming]);
        renderer.update(panes(path));
      });
      expect(rename).toHaveBeenCalledWith("test-document", "/docs/renamed.md", "/directory-alias/original.md");
      expect(prepareRename).toHaveBeenCalledWith("/docs/original.md", "/docs/renamed.md");
      expect(onRenamed.mock.calls).toEqual([["/directory-alias/renamed.md"], ["/docs/renamed.md"]]);
      expect(left.current!.getCloseState()?.view).toBe(view?.view);
      expect(right.current!.getCloseState()?.document).toBe(view?.document);
      expect(load).toHaveBeenCalledTimes(1);
      expect(adapter.sourceMarkdown).toBe("Local edit");
      await act(async () => { right.current!.undo(); await left.current!.save(); });
      expect(operations).toEqual([
        "save:/docs/original.md:Local edit",
        "prepare:/docs/original.md",
        "rename:/docs/original.md:/docs/renamed.md",
        "retarget:/docs/renamed.md",
        "save:/docs/renamed.md:Original",
      ]);
      rename.mockImplementationOnce(() => { throw new Error("That filename already exists."); });
      await expect(left.current!.renameFile("duplicate.md", prepareRename)).rejects.toThrow("already exists");
      expect(finishRename).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("discards an in-flight watch result for the old filename and checks the shared renamed file", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original")]));
    Object.assign(adapter, { renameFile: jest.fn() });
    let finishCheck!: (status: string) => void;
    let startCheck!: () => void;
    const checkingFile = new Promise<void>(resolve => { startCheck = resolve; });
    const checkFile = jest.spyOn(adapter, "getFileStatus")
      .mockImplementationOnce(() => new Promise(resolve => { finishCheck = resolve; startCheck(); }))
      .mockResolvedValue("changed");
    const commands = React.createRef<MarkdownDocumentCommands>();
    const conflict = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="/docs/original.md" shareFile
        onConflictChange={conflict} autoFocusFirstBlock ref={commands} savePolicy={{ autosave: false }} />);
    });
    try {
      await act(async () => editorInput(renderer).props.onChangeMarkdown("Local edit"));
      await act(async () => {
        const watching = commands.current!.checkForExternalChanges();
        await checkingFile;
        await commands.current!.renameFile("renamed.md");
        finishCheck("missing");
        await watching;
      });
      expect(checkFile).toHaveBeenCalledTimes(2);
      expect(conflict).not.toHaveBeenCalledWith("missing");
      expect(conflict).toHaveBeenLastCalledWith("changed");
      expect(adapter.sourceMarkdown).toBe("Local edit");
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("loads the new watch path when another pane opens a sole view's Save As destination", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original")]));
    Object.assign(adapter, { saveAsSync: jest.fn() });
    const load = jest.spyOn(adapter, "load");
    const commands = React.createRef<MarkdownDocumentCommands>();
    const onLoaded = jest.fn();
    const policy = { autosave: false };
    const panes = (join: boolean) => <>
      <MarkdownDocument key="original" adapter={adapter} filename="test.md" shareFile ref={commands} savePolicy={policy} />
      {join && <MarkdownDocument key="joined" adapter={adapter} filename="copy.md" shareFile
        onLoaded={onLoaded} savePolicy={policy} />}
    </>;
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(panes(false)); });
    try {
      await act(async () => { await commands.current!.saveAs("copy.md"); });
      await act(async () => renderer.update(panes(true)));
      expect(load).toHaveBeenCalledTimes(1);
      expect(onLoaded).toHaveBeenLastCalledWith(expect.objectContaining({ filename: "copy.md" }));
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("preserves the original backing on Save As and publishes one external conflict to both views", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "Original")]));
    const load = jest.spyOn(adapter, "load");
    const saveCopy = jest.spyOn(adapter, "saveCopy");
    const checkFile = jest.spyOn(adapter, "getFileStatus");
    const left = React.createRef<MarkdownDocumentCommands>();
    const right = React.createRef<MarkdownDocumentCommands>();
    const leftConflict = jest.fn();
    const rightConflict = jest.fn();
    const rightDirty = jest.fn();
    const policy = { autosave: false };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<>
        <MarkdownDocument adapter={adapter} filename="test.md" shareFile autoFocusFirstBlock
          ref={left} onConflictChange={leftConflict} savePolicy={policy} />
        <MarkdownDocument adapter={adapter} filename="test.md" shareFile
          ref={right} onConflictChange={rightConflict} onDirtyChange={rightDirty} savePolicy={policy} />
      </>);
    });
    try {
      await act(async () => editorInput(renderer).props.onChangeMarkdown("Local"));
      await act(async () => { await left.current!.saveAs("copy.md"); });
      expect(saveCopy).toHaveBeenCalledWith("test-document", "copy.md");
      expect(rightDirty).toHaveBeenLastCalledWith(true);
      expect(right.current!.getCloseState()?.document).toBe(left.current!.getCloseState()?.document);
      expect(adapter.sourceMarkdown).toBe("Local");

      checkFile.mockResolvedValueOnce("changed");
      await act(async () => {
        await Promise.all([left.current!.checkForExternalChanges(), right.current!.checkForExternalChanges()]);
      });
      expect(checkFile).toHaveBeenCalledTimes(1);
      expect(leftConflict).toHaveBeenLastCalledWith("changed");
      expect(rightConflict).toHaveBeenLastCalledWith("changed");
      expect(load).toHaveBeenCalledTimes(1);

      const closedWithOldEditor: boolean[] = [];
      jest.spyOn(adapter, "close").mockImplementationOnce(async () => {
        closedWithOldEditor.push(renderer.root.findAllByType(MarkdownRowEditorInput)
          .some(input => input.props.block.markdown === "Local"));
      });
      await act(async () => right.current!.reload());
      expect(closedWithOldEditor).toEqual([false]);
      expect(load).toHaveBeenCalledTimes(2);
      expect(leftConflict).toHaveBeenLastCalledWith(null);
      expect(rightDirty).toHaveBeenLastCalledWith(false);
      expect((await right.current!.readBlocks()).blocks[0]?.markdown).toBe("Original");
    } finally {
      await act(async () => renderer.unmount());
    }
  });
});

describe("native document text selection", () => {
  it.each(["```ts\n", "~~~~swift\n", "  ```js\r\n"])("extends block selection upward from the code body after %j", async (opening) => {
    const markdown = `${opening}const selected = true;\n${opening.trim().startsWith("~") ? "~~~~" : "```"}`;
    const adapter = new NativeOverlayAdapter(snapshot([
      block("before", 0, "Before"), { ...block("code", 1, markdown), type: "codeBlock" },
    ]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        ref={commands} savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "code", height: 80, rowHeight: 80, width: 640, x: 40, y: 80, markdown,
    } }));
    await flushPromises();
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: opening.length + 1, end: opening.length + 1 }));
    expect(commands.current?.extendBlockSelectionUp()).toBe(false);
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: opening.length, end: opening.length }));
    let handled = false;
    await act(async () => { handled = commands.current?.extendBlockSelectionUp() ?? false; });
    expect(handled).toBe(true);
    expect(renderer.root.findAllByType(MarkdownRowEditorInput)).toHaveLength(0);
    expect(adapter.applyTransactions).toEqual([]);
    await act(async () => renderer.unmount());
  });

  it("sizes an active code row from the editor even when the hidden preview is taller", async () => {
    const blockId = "d1:b1";
    const markdown = "```js\nconst selected = true;\n```";
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "Before"), { ...block(blockId, 1, markdown), type: "codeBlock" },
    ]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        savePolicy={{ autosave: false }} />);
    });
    const frame = { blockId, markdown, width: 560, x: 40, y: 80 };
    const rowStyle = () => flattenStyle(activationView(renderer, blockId).props.style);
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      ...frame, height: 0, rowHeight: 20, width: 0,
    } }));
    expect(rowStyle().height).toBeUndefined();
    await act(async () => nativeHost(renderer).props.onEditorFrameChange({ nativeEvent: {
      ...frame, height: 66, rowHeight: 86,
    } }));
    expect(rowStyle().height).toBe(86);

    await act(async () => nativeHost(renderer).props.onEditorFrameChange({ nativeEvent: {
      ...frame, height: 110, rowHeight: 130,
    } }));
    expect(rowStyle().height).toBe(130);

    await act(async () => editorInput(renderer).props.onBlur());
    await flushPromises();
    expect(rowStyle().height).toBeUndefined();
    await act(async () => renderer.unmount());
  });

  it("focuses the code body after a native Enter splits before its opening fence", async () => {
    const markdown = "```ts\nconst selected = true;\n```";
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("code", 0, markdown), type: "codeBlock" }]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        autoFocusFirstBlock savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onEnterPressed({ nativeEvent: {
      blockId: "code", beforeMarkdown: "", afterMarkdown: markdown,
    } }));
    await flushPromises();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    expect(input.setSelection).toHaveBeenLastCalledWith(6, 6);
    const edited = markdown.replace("const", "typed const");
    await act(async () => editorInput(renderer).props.onChangeMarkdown(edited));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(`\n\n${edited}`);
    expect(adapter.applyTransactions.map((transaction) => transaction.type)).toEqual(["splitBlock", "updateBlockMarkdown"]);
    await act(async () => renderer.unmount());
  });

  it.each(["```ts\n", "~~~~swift\n", "  ```js\r\n"])("focuses the code body after %j before newline typing", async (opening) => {
    const markdown = `${opening}const selected = true;\n${opening.trim().startsWith("~") ? "~~~~" : "```"}`;
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("code", 0, markdown), type: "codeBlock" }]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        autoFocusFirstBlock savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    expect(input.setSelection).toHaveBeenLastCalledWith(opening.length, opening.length);
    input.setValue.mockClear();
    input.setSelection.mockClear();
    const nextMarkdown = `${opening}\nconst edited = true;const selected = true;\n${opening.trim().startsWith("~") ? "~~~~" : "```"}`;
    await act(async () => {
      editorInput(renderer).props.onChangeSelection({ start: opening.length + 1, end: opening.length + 1 });
      editorInput(renderer).props.onChangeMarkdown(`${opening}\n${markdown.slice(opening.length)}`);
    });
    await flushPromises();
    await act(async () => editorInput(renderer).props.onChangeMarkdown(nextMarkdown));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(nextMarkdown);
    expect(adapter.applyTransactions.every((transaction) => transaction.type === "updateBlockMarkdown")).toBe(true);
    expect(input.setValue).not.toHaveBeenCalled();
    expect(input.setSelection).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it("exits a newly typed single-item list without recreating its marker", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("d1:b0", 0, "- Shortcut item"), type: "unorderedList" }]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />); });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "d1:b0", markdown: "- Shortcut item", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    await act(async () => nativeHost(renderer).props.onEnterPressed({ nativeEvent: {
      blockId: "d1:b0", beforeMarkdown: "- Shortcut item", afterMarkdown: "",
    } }));
    await flushPromises();
    expect(adapter.applyTransactions.at(-1)).toMatchObject({
      type: "splitBlock", beforeMarkdown: "- Shortcut item", afterMarkdown: "",
    });
  });

  it.each([true, false])("commits an ordinary blur and keeps the editor only for a range (%s)", async (hasRange) => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "First words")]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", markdown: "First words", height: 25, rowHeight: 25, width: 640, x: 40, y: 80,
    } }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    input.focus.mockClear();
    input.setSelection.mockClear();
    input.setValue.mockClear();

    let finishCommit!: () => void;
    adapter.pendingTransactionGate = new Promise<void>((resolve) => { finishCommit = resolve; });
    await act(async () => {
      editorInput(renderer).props.onChangeMarkdown("Edited words");
      editorInput(renderer).props.onChangeSelection({ start: 1, end: hasRange ? 4 : 1 });
      editorInput(renderer).props.onBlur();
    });
    expect(nativeHost(renderer).props.activeBlockId).toBe("a");
    finishCommit();
    await flushPromises();

    expect(adapter.sourceMarkdown).toBe("Edited words");
    expect(adapter.applyTransactions).toHaveLength(1);
    expect(nativeHost(renderer).props.activeBlockId).toBe(hasRange ? "a" : "");
    expect(__enrichedMarkdownTestHooks.inputInstances()).toEqual(hasRange
      ? expect.arrayContaining([input]) : expect.not.arrayContaining([input]));
    expect(input.focus).not.toHaveBeenCalled();
    expect(input.setSelection).not.toHaveBeenCalled();
    expect(input.setValue).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it("selects the exact source byte from workspace search after multibyte text", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("a", 0, "cat"),
      { ...block("b", 1, "🦀 cat"), sourceStartByte: 5, sourceEndByte: 13 },
    ]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md"
        savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) });
    });
    await flushPromises();
    await act(async () => {
      expect(await commands.current!.find("cat", false, true, { sourceByte: 10 })).toBe(true);
      expect(await commands.current!.find("cat", false, true, { sourceByte: 6 })).toBe(false);
    });
    expect(MarkdownEditorHostCommands.setSelectionForMarkdownRange).toHaveBeenLastCalledWith(expect.anything(), "b", 3, 6);
    await act(async () => renderer.unmount());
  });

  it("selects successive Find matches without focusing the mounted editor", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "First cat"), block("b", 1, "cat again")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md"
        savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) });
    });
    await flushPromises();
    for (const [id, offset] of [["a", 6], ["b", 0], ["a", 6]] as const) {
      await act(async () => { expect(await commands.current!.find("cat", false, false, undefined, true)).toBe(true); });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      expect(MarkdownEditorHostCommands.setSelectionForMarkdownRange).toHaveBeenLastCalledWith(expect.anything(), id, offset, offset + 3);
      expect(editorInput(renderer).props.autoFocus).toBe(false);
      expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)!.focus).not.toHaveBeenCalled();
    }
    expect(adapter.applyTransactions).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it("retains the active editor while a formatting popover owns focus", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "First"), block("b", 1, "Selected text")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />); });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "b", markdown: "Selected text", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: 0, end: 8 }));
    await act(async () => renderer.update(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" preserveEditingOnBlur savePolicy={{ autosave: false }} />));
    await act(async () => editorInput(renderer).props.onBlur());
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: 13, end: 13 }));
    await act(async () => commands.current!.insertLink({ url: "https://example.com" }));
    expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)!.insertLink).toHaveBeenCalledWith("Selected", "https://example.com");
    await flushPromises();
    expect(nativeHost(renderer).props.activeBlockId).toBe("b");
    await act(async () => renderer.update(<MarkdownDocument adapter={adapter} filename="test.md" preserveEditingOnBlur={false} savePolicy={{ autosave: false }} />));
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: 13, end: 13 }));
    await act(async () => editorInput(renderer).props.onBlur());
    await flushPromises();
    expect(nativeHost(renderer).props.activeBlockId).toBe("");
    await act(async () => renderer.unmount());
  });

  it("restores the latest range when an external control releases focus", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("b", 0, "Selected text")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument
        ref={commands}
        adapter={adapter}
        filename="test.md"
        freezeSelection={false}
        preserveEditingOnBlur
        savePolicy={{ autosave: false }}
      />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "b", markdown: "Selected text", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: 0, end: 8 }));
    await act(async () => editorInput(renderer).props.onChangeSelection({ start: 9, end: 13 }));
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    await act(async () => editorInput(renderer).props.onBlur());
    await act(async () => commands.current!.focus());
    expect(nativeHost(renderer).props.activeBlockId).toBe("b");
    expect(input.setSelection).toHaveBeenLastCalledWith(9, 13);
    await act(async () => renderer.unmount());
  });

  it.each([
    ["ArrowLeft", true], ["ArrowRight", false], ["ArrowUp", true], ["ArrowDown", false],
  ] as const)("collapses Select All to the document edge on %s", async (key, toStart) => {
    const rows = ["First words", "Second words"];
    const adapter = new NativeOverlayAdapter(snapshot(rows.map((text, index) => block(`row-${index}`, index, text))));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    const selectionInput = renderer.root.findByType(TextInput);
    expect(selectionInput.props.keyDownEvents).toContainEqual({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false });
    const event = { nativeEvent: { key, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false } };
    await act(async () => selectionInput.props.onKeyDown({ nativeEvent: { ...event.nativeEvent, shiftKey: true } }));
    expect(nativeHost(renderer).props.activeBlockId).toBe("");
    await act(async () => selectionInput.props.onKeyDown(event));
    await flushPromises();
    expect(nativeHost(renderer).props.activeBlockId).toBe(toStart ? "row-0" : "row-1");
    const offset = toStart ? 0 : rows[1]!.length;
    expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)!.setSelection).toHaveBeenLastCalledWith(offset, offset);
    expect(adapter.applyTransactions).toEqual([]);
    await act(async () => renderer.unmount());
  });

  it.each([
    { anchor: 1, focus: 2, edge: 2, upwards: false, target: 3, atBoundary: false },
    { anchor: 2, focus: 1, edge: 2, upwards: false, target: 3, atBoundary: false },
    { anchor: 2, focus: 1, edge: 1, upwards: true, target: 0, atBoundary: false },
    { anchor: 0, focus: 1, edge: 0, upwards: true, target: 0, atBoundary: true },
    { anchor: 2, focus: 3, edge: 3, upwards: false, target: 3, atBoundary: true },
  ])("moves from cross-item edge $edge to row $target (upwards: $upwards)", async ({ anchor, focus, edge, upwards, target, atBoundary }) => {
    const rows = ["First words", "Second words", "Third words", "Fourth words"];
    const adapter = new NativeOverlayAdapter(snapshot(rows.map((text, index) => block(`row-${index}`, index, text))));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    // The anchor stays the active editor while the selection field owns the keyboard.
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: `row-${anchor}`, markdown: rows[anchor], height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    const endpoint = (index: number) => ({
      blockId: `row-${index}`, index, offset: 2,
      beforeMarkdown: rows[index]!.slice(0, 2), afterMarkdown: rows[index]!.slice(2),
    });
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: {
      json: JSON.stringify({ anchor: endpoint(anchor), focus: endpoint(focus), sameBlockMarkdown: "" }), dragging: false, revision: 1,
    } }));
    jest.useFakeTimers();
    try {
      await act(async () => renderer.root.findByType(MarkdownEditorHost).props.onTextSelectionVerticalCollapse({ nativeEvent: {
        blockId: `row-${edge}`, upwards, preferredX: 24,
      } }));
      await flushPromises();
      await act(async () => jest.runOnlyPendingTimers());
    } finally {
      jest.useRealTimers();
    }
    const host = nativeHost(renderer);
    expect(host.props.activeBlockId).toBe(`row-${target}`);
    expect(host.props.textSelectionJson).toBe("");
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    if (atBoundary) {
      const offset = upwards ? 0 : rows[target]!.length;
      expect(input.setSelection).toHaveBeenLastCalledWith(offset, offset);
      expect(input.setSelectionForVerticalNavigation).not.toHaveBeenCalled();
    } else {
      expect(input.setSelectionForVerticalNavigation).toHaveBeenCalledWith(upwards ? "up" : "down", 24);
    }
    expect(adapter.applyTransactions).toEqual([]);
    await act(async () => renderer.unmount());
  });

  it.each(["fence-start-cr", "fence-end", "opposite-arrow", "late-mount", "superseded-mount"] as const)(
    "resolves cross-item navigation through %s",
    async (scenario) => {
      const fence = "~~~js\n\tamber words\n~~~";
      const firstFence = scenario === "fence-start-cr";
      const wrapped = "maple larch alder aspen fir ".repeat(20);
      const rows = [block("top", 0, "Top words"), block("a", 1, "First words"), block("b", 2, "Last words"), block("bottom", 3, wrapped)];
      if (firstFence) rows[0] = { ...block("top", 0, "~~~js\ramber words\r~~~"), type: "codeBlock" };
      if (scenario === "fence-end") rows.splice(2, 2, { ...block("b", 2, fence), type: "codeBlock" });
      const adapter = new NativeOverlayAdapter(snapshot(rows));
      const { __legendListTestHooks: list } = jest.requireMock("@legendapp/list/react-native");
      jest.useFakeTimers();
      let renderer!: TestRenderer.ReactTestRenderer;
      try {
        await act(async () => {
          renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
        });
        await flushPromises();
        const leaf = () => renderer.root.findByType(MarkdownEditorHost);
        const activate = (id: string, markdown: string) => act(async () => leaf().props.onBeginEditing({ nativeEvent: {
          blockId: id, markdown, height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
        } }));
        const arrow = (upwards: boolean) => act(async () => leaf().props.onTextSelectionVerticalCollapse({
          nativeEvent: { blockId: upwards ? firstFence ? "top" : "a" : "b", upwards, preferredX: 61 },
        }));
        await activate("a", "First words");
        await act(async () => jest.runOnlyPendingTimers());
        await act(async () => leaf().props.onTextSelectionChange({ nativeEvent: {
          dragging: false, revision: 1,
          json: JSON.stringify({
            anchor: { blockId: "a", index: 1, offset: 2, beforeMarkdown: "Fi", afterMarkdown: "rst words" },
            focus: firstFence
              ? { blockId: "top", index: 0, offset: 0, beforeMarkdown: "", afterMarkdown: rows[0]!.markdown }
              : { blockId: "b", index: 2, offset: 2, beforeMarkdown: "La", afterMarkdown: "st words" },
            sameBlockMarkdown: "",
          }),
        } }));
        if (scenario === "opposite-arrow") {
          let releaseReveal!: () => void;
          list.viewport.override = { start: 0, end: 2, elementAtIndex: (index: number) => index === 3 ? undefined : {} };
          list.scrollToIndex.mockClear();
          list.scrollToIndex.mockImplementationOnce(() => new Promise<void>((resolve) => { releaseReveal = resolve; }));
          await arrow(false);
          expect(list.scrollToIndex).toHaveBeenCalledWith({ animated: false, index: 3, viewPosition: 1 });
          await arrow(true);
          expect(leaf().props.activeBlockId).toBe("a");
          await act(async () => {
            list.viewport.override = undefined;
            releaseReveal();
          });
          expect(leaf().props.activeBlockId).toBe("top");
          expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelectionForVerticalNavigation).not.toHaveBeenCalled();
          await act(async () => jest.runOnlyPendingTimers());
          expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelectionForVerticalNavigation).toHaveBeenCalledWith("up", 61);
          return;
        }
        await arrow(firstFence);
        if (firstFence) {
          await act(async () => jest.runOnlyPendingTimers());
          expect(leaf().props.activeBlockId).toBe("top");
          expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelection).toHaveBeenLastCalledWith(6, 6);
          return;
        }
        if (scenario === "fence-end") {
          await act(async () => jest.runOnlyPendingTimers());
          expect(leaf().props.activeBlockId).toBe("b");
          expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelection).toHaveBeenLastCalledWith(18, 18);
          return;
        }
        const row = renderer.root.findByType(MarkdownRowEditorInput);
        expect(row.props.block.markdown).toBe(wrapped);
        const { activeInputRef, onEditorReady } = row.props;
        const input = activeInputRef.current;
        activeInputRef.current = null;
        await act(async () => jest.runOnlyPendingTimers());
        expect(input.setSelectionForVerticalNavigation).not.toHaveBeenCalled();
        if (scenario === "superseded-mount") {
          await activate("top", "Top words");
          expect(leaf().props.activeBlockId).toBe("top");
          onEditorReady("bottom");
          expect(input.setSelectionForVerticalNavigation).not.toHaveBeenCalled();
          await activate("bottom", wrapped);
          await act(async () => jest.runOnlyPendingTimers());
          expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelectionForVerticalNavigation).not.toHaveBeenCalled();
          return;
        }
        activeInputRef.current = input;
        onEditorReady("bottom");
        onEditorReady("bottom");
        expect(input.setSelectionForVerticalNavigation).toHaveBeenCalledTimes(1);
        expect(input.setSelectionForVerticalNavigation).toHaveBeenCalledWith("down", 61);
      } finally {
        list.viewport.override = undefined;
        if (renderer) await act(async () => renderer.unmount());
        jest.useRealTimers();
      }
    },
  );

  it.each([
    ["toggleBold", "**"], ["toggleItalic", "*"], ["toggleUnderline", "_"],
    ["toggleStrikethrough", "~~"], ["toggleSpoiler", "||"],
  ] as const)("applies %s to a cross-paragraph selection and supports undo", async (command, delimiter) => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "Alpha old"), block("b", 1, "remove suffix")]), { splitParagraphUpdates: true });
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />); });
    await flushPromises();
    const selection = {
      anchor: { blockId: "a", index: 0, offset: 6, beforeMarkdown: "Alpha ", afterMarkdown: "old" },
      focus: { blockId: "b", index: 1, offset: 6, beforeMarkdown: "remove", afterMarkdown: " suffix" },
      sameBlockMarkdown: "",
    };
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 } }));
    await act(async () => commands.current![command]());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(`Alpha ${delimiter}old${delimiter}\n\n${delimiter}remove${delimiter} suffix`);
    await act(async () => commands.current!.save());
    await act(async () => commands.current!.undo());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("Alpha old\n\nremove suffix");
    await act(async () => renderer.unmount());
  });

  it.each([false, true])("links a document selection instead of the active input (already linked: %s)", async (linked) => {
    const old = linked ? "[old](https://old.example)" : "old";
    const remove = linked ? "[remove](https://old.example)" : "remove";
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, `Alpha ${old}`), block("b", 1, `${remove} suffix`)]), { splitParagraphUpdates: true });
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />); });
    await flushPromises();
    const selection = {
      anchor: { blockId: "a", index: 0, offset: 6, beforeMarkdown: "Alpha ", afterMarkdown: old },
      focus: { blockId: "b", index: 1, offset: 6, beforeMarkdown: remove, afterMarkdown: " suffix" },
      sameBlockMarkdown: "",
    };
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 } }));
    await act(async () => commands.current!.insertLink({ url: "https://example.com" }));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("Alpha [old](https://example.com)\n\n[remove](https://example.com) suffix");
    await act(async () => commands.current!.undo());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(`Alpha ${old}\n\n${remove} suffix`);
    await act(async () => renderer.unmount());
  });

  it.each(["Last", "**👩🏽‍💻 café**"])("places the caret after a multi-paragraph selection paste ending in %s", async (last) => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "Alpha old"), block("b", 1, "remove suffix"), block("tail", 2, "Tail")]), { splitParagraphUpdates: true });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
      savePolicy={{ autosave: false }} />, { createNodeMock: () => ({ focus: jest.fn() }) }); });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", markdown: "Alpha old", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    const selection = {
      anchor: { blockId: "a", index: 0, offset: 6, beforeMarkdown: "Alpha ", afterMarkdown: "old" },
      focus: { blockId: "b", index: 1, offset: 6, beforeMarkdown: "remove", afterMarkdown: " suffix" },
      sameBlockMarkdown: "",
    };
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 } }));
    await act(async () => nativeHost(renderer).props.onTextSelectionAction({ nativeEvent: { action: "v", text: `First\n\n${last}` } }));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(`Alpha First\n\n${last} suffix\n\nTail`);
    expect(nativeHost(renderer).props.activeBlockId).toBe(adapter.blockIds[1]);
    expect(MarkdownEditorHostCommands.setSelectionAfterMarkdown).toHaveBeenLastCalledWith(expect.anything(), adapter.blockIds[1], last);
    await act(async () => renderer.unmount());
  });

  it.each([
    ["orderedList", "1. First\n2. Second"],
    ["unorderedList", "- [ ] First\n- [x] Second"],
    ["unorderedList", "- Parent\n   - Child"],
  ])("keeps typing in the paragraph after exiting a multiline %s (%s)", async (type, markdown) => {
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("list", 0, markdown), type }, block("tail", 1, "Tail")]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "list", height: 50, rowHeight: 50, width: 640, x: 40, y: 80, markdown,
    } }));
    await flushPromises();
    // Native Return strips the empty final item and hands off to a new paragraph.
    await act(async () => nativeHost(renderer).props.onEnterPressed({ nativeEvent: {
      blockId: "list", beforeMarkdown: markdown, afterMarkdown: "",
    } }));
    await flushPromises();
    const paragraphId = adapter.blockIds[1];
    expect(nativeHost(renderer).props.activeBlockId).toBe(paragraphId);
    await act(async () => editorInput(renderer).props.onChangeMarkdown("After the list"));
    await flushPromises();
    expect(nativeHost(renderer).props.activeBlockId).toBe(paragraphId);
    expect(adapter.sourceMarkdown).toBe(`${markdown}\n\nAfter the list\n\nTail`);
    await act(async () => renderer.unmount());
  });

  it("publishes native edits before another edit can replace their structural or layout changes", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "Original"), block("tail", 1, "Tail")]), { splitParagraphUpdates: true });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    const source = renderer.root.find((node) => !!node.props.dataSource && typeof node.props.renderItem === "function").props.dataSource;
    const mutations = jest.fn();
    const unsubscribe = source.subscribe(mutations);
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", height: 25, rowHeight: 25, width: 640, x: 40, y: 80, markdown: "Original",
    } }));
    await flushPromises();
    await act(async () => editorInput(renderer).props.onChangeMarkdown("One\n\nTwo"));
    await flushPromises();
    expect(source.getLength()).toBe(3);
    expect(Array.from({ length: source.getLength() }, (_, i) => source.getKey(i))).toEqual(adapter.blockIds);
    expect(mutations).toHaveBeenCalledWith(expect.objectContaining({ operations: expect.arrayContaining([
      expect.objectContaining({ type: "splice", insertCount: 1 }),
    ]) }));
    mutations.mockClear();
    await act(async () => editorInput(renderer).props.onChangeMarkdown("One expanded"));
    await flushPromises();
    expect(source.getLength()).toBe(3);
    expect(mutations).toHaveBeenCalledWith(expect.objectContaining({ operations: expect.arrayContaining([
      expect.objectContaining({ type: "update", layout: "preserve" }),
    ]) }));
    unsubscribe();
    await act(async () => renderer.unmount());
  });

  it("passes complex pasted Markdown to the document without rich-text normalization", async () => {
    const text = "## 👩🏽‍💻 café 中文 שלום\n\n- [ ] parent\n  - **nested**\n\n| A | B |\n| --- | --- |\n| 0 | 🧪 |\n\n```js\nconst n = 0;\n```\n\n[broken link]( with ~tilde~.";
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "beforeafter")]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", height: 25, rowHeight: 25, width: 640, x: 40, y: 80, markdown: "beforeafter",
    } }));
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onPasteMarkdown({ nativeEvent: {
      blockId: "a", beforeMarkdown: "before", afterMarkdown: "after", text,
    } }));
    await flushPromises();
    expect(adapter.applyTransactions).toEqual([{ type: "updateBlockMarkdown", blockId: "a", markdown: `before${text}after` }]);
    expect(adapter.sourceMarkdown).toBe(`before${text}after`);
    await act(async () => renderer.unmount());
  });

  it.each(["nativePaste", "changeMarkdown"])("synchronizes multi-block %s through undo, redo, and further typing", async (path) => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "Original"), block("tail", 1, "Tail")]), { splitParagraphUpdates: true });
    const commands = React.createRef<MarkdownDocumentCommands>();
    const onError = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" ref={commands} onError={onError} savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) });
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", height: 25, rowHeight: 25, width: 640, x: 40, y: 80, markdown: "Original",
    } }));
    await flushPromises();
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    await act(async () => {
      if (path === "nativePaste") {
        nativeHost(renderer).props.onPasteMarkdown({ nativeEvent: { blockId: "a", beforeMarkdown: "", afterMarkdown: "", text: "One\n\nTwo" } });
      } else {
        editorInput(renderer).props.onChangeMarkdown("One\n\nTwo");
      }
    });
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("One\n\nTwo\n\nTail");
    if (path === "nativePaste") {
      expect(nativeHost(renderer).props.activeBlockId).toBe(adapter.blockIds[1]);
      expect(MarkdownEditorHostCommands.setSelectionAfterMarkdown).toHaveBeenLastCalledWith(
        expect.anything(), adapter.blockIds[1], "Two",
      );
    } else {
      expect(input.setValue).toHaveBeenLastCalledWith("One");
    }
    await act(async () => commands.current?.undo());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("Original\n\nTail");
    if (path === "nativePaste") {
      expect(editorInput(renderer).props.defaultValue).toBe("Original");
    } else {
      expect(input.setValue).toHaveBeenLastCalledWith("Original");
    }
    await act(async () => commands.current?.redo());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("One\n\nTwo\n\nTail");
    await act(async () => commands.current?.undo());
    await flushPromises();
    await act(async () => editorInput(renderer).props.onChangeMarkdown("OriginalX"));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("OriginalX\n\nTail");
    expect(onError).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it.each(["delete", "v"])("replaces partial formatted endpoints with %s and undoes the full transaction", async (action) => {
    const original = "Hello **world**\n\nmiddle\n\n*Good* bye";
    const adapter = new NativeOverlayAdapter(snapshot([
      block("a", 0, "Hello **world**"), block("b", 1, "middle"), block("c", 2, "*Good* bye"),
    ]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    const onError = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" ref={commands} onError={onError} savePolicy={{ autosave: false }} />, { createNodeMock: () => ({ focus: jest.fn() }) });
    });
    await flushPromises();
    const selection = {
      // Deliberately backwards: the native focus is not necessarily the end.
      anchor: { blockId: "c", index: 2, offset: 2, beforeMarkdown: "*Go*", afterMarkdown: "*od* bye" },
      focus: { blockId: "a", index: 0, offset: 8, beforeMarkdown: "Hello **wo**", afterMarkdown: "**rld**" },
      sameBlockMarkdown: "",
    };
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", height: 25, rowHeight: 25, width: 640, x: 40, y: 80, markdown: "Hello **world**",
    } }));
    await flushPromises();
    const inputInstance = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 } }));
    await act(async () => nativeHost(renderer).props.onTextSelectionAction({ nativeEvent: { action, text: "X" } }));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(`Hello **wo**${action === "v" ? "X" : ""}*od* bye`);
    expect(inputInstance.setValue).toHaveBeenCalledWith(adapter.sourceMarkdown);
    expect(MarkdownEditorHostCommands.setSelectionAfterMarkdown).toHaveBeenLastCalledWith(
      expect.anything(), "a", `Hello **wo**${action === "v" ? "X" : ""}`,
    );
    expect(nativeHost(renderer).props.textSelectionJson).toBe("");
    await act(async () => commands.current?.undo());
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe(original);
    expect(onError).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it("undoes earlier typing in a row restored by undoing drag replacement", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("a", 0, "alpha"), block("b", 1, "bravo"), block("c", 2, "charlie"),
    ]), { splitParagraphUpdates: true });
    const commands = React.createRef<MarkdownDocumentCommands>();
    const onError = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" onError={onError} savePolicy={{ autosave: false }} />);
    });
    try {
      await act(async () => nativeHost(renderer).props.onBeginEditing({
        nativeEvent: { blockId: "b", markdown: "bravo", height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
      }));
      await changeText(activationView(renderer, "b").findByProps({ testID: "markdown-editor-input" }), "bravoX");
      await act(async () => { await commands.current!.save(); });
      expect(adapter.sourceMarkdown).toBe("alpha\n\nbravoX\n\ncharlie");

      const selection = {
        anchor: { blockId: "a", index: 0, offset: 0, beforeMarkdown: "", afterMarkdown: "alpha" },
        focus: { blockId: "b", index: 1, offset: 6, beforeMarkdown: "bravoX", afterMarkdown: "" },
        sameBlockMarkdown: "",
      };
      await act(async () => nativeHost(renderer).props.onTextSelectionChange({
        nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 },
      }));
      await act(async () => renderer.root.findAllByType(TextInput).find((input) => input.props.nativeID === "markdown-block-selection-input")!.props.onChangeText("new"));
      await flushPromises();
      expect(adapter.sourceMarkdown).toBe("new\n\ncharlie");

      await act(async () => commands.current!.undo());
      expect(adapter.sourceMarkdown).toBe("alpha\n\nbravoX\n\ncharlie");
      expect(adapter.blockIds[1]).not.toBe("b");
      await act(async () => commands.current!.undo());
      expect(onError).not.toHaveBeenCalled();
      expect(adapter.sourceMarkdown).toBe("alpha\n\nbravo\n\ncharlie");

      await act(async () => commands.current!.redo());
      expect(adapter.sourceMarkdown).toBe("alpha\n\nbravoX\n\ncharlie");
      await act(async () => commands.current!.redo());
      expect(adapter.sourceMarkdown).toBe("new\n\ncharlie");
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it.each([
    ["a", "b", "c", 0, "charlie"],
    ["b", "c", "a", 5, "alpha"],
    ["a", "b", "c", 6, "```js\none\n```"],
    ["b", "c", "a", 9, "```js\none\n```"],
  ])("places the caret after deleting %s to %s in surviving row %s at offset %i", async (startId, endId, survivorId, caret, remaining) => {
    const blocks = ["alpha", "bravo", "charlie"].map((text, index) => {
      const id = ["a", "b", "c"][index]!;
      const row = block(id, index, id === survivorId ? remaining : text);
      return id === survivorId && remaining.startsWith("```") ? { ...row, type: "codeBlock" as const } : row;
    });
    const adapter = new NativeOverlayAdapter(snapshot(blocks));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    try {
      const first = blocks.find((item) => item.id === startId)!;
      const last = blocks.find((item) => item.id === endId)!;
      await act(async () => nativeHost(renderer).props.onBeginEditing({
        nativeEvent: { blockId: first.id, markdown: first.markdown, height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
      }));
      const selection = {
        anchor: { blockId: first.id, index: first.index, offset: 0, beforeMarkdown: "", afterMarkdown: first.markdown },
        focus: { blockId: last.id, index: last.index, offset: last.markdown.length, beforeMarkdown: last.markdown, afterMarkdown: "" },
        sameBlockMarkdown: "",
      };
      await act(async () => nativeHost(renderer).props.onTextSelectionChange({
        nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 },
      }));
      await act(async () => nativeHost(renderer).props.onTextSelectionAction({ nativeEvent: { action: "delete", text: "" } }));
      await flushPromises();
      expect(adapter.sourceMarkdown).toBe(remaining);
      expect(nativeHost(renderer).props.activeBlockId).toBe(survivorId);
      const input = activationView(renderer, survivorId).findByProps({ testID: "markdown-editor-input" });
      expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelection).toHaveBeenCalledWith(caret, caret);
      const typed = remaining.slice(0, caret) + "X" + remaining.slice(caret);
      await changeText(input, typed);
      await act(async () => { await commands.current!.save(); });
      expect(adapter.sourceMarkdown).toBe(typed);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("does not apply an asynchronous selection edit after a new click clears the range", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, "bravo")]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    const selection = { anchor: { blockId: "a", index: 0, offset: 2, beforeMarkdown: "al", afterMarkdown: "pha" },
      focus: { blockId: "b", index: 1, offset: 2, beforeMarkdown: "br", afterMarkdown: "avo" }, sameBlockMarkdown: "" };
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: false, revision: 1 } }));
    await act(async () => {
      nativeHost(renderer).props.onTextSelectionAction({ nativeEvent: { action: "delete", text: "" } });
      nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: "", dragging: false, revision: 9 } });
    });
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("alpha\n\nbravo");
    expect(adapter.applyTransactions).toHaveLength(0);
    await act(async () => renderer.unmount());
  });
});

function activationView(renderer: TestRenderer.ReactTestRenderer, blockId: string) {
  return renderer.root.find((node) => node.props.blockId === blockId);
}

async function changeText(input: TestRenderer.ReactTestInstance, markdown: string) {
  await act(async () => {
    input.props.onChangeText(markdown);
  });
  await Promise.resolve();
}

async function changeSelection(input: TestRenderer.ReactTestInstance, start: number, end = start) {
  await act(async () => {
    input.props.onChangeSelection({ end, start });
  });
  await Promise.resolve();
}

async function flushPromises(iterations = 20) {
  await act(async () => {
    for (let index = 0; index < iterations; index += 1) {
      await Promise.resolve();
    }
  });
}

function expectUniqueBlockIds(adapter: NativeOverlayAdapter) {
  expect(new Set(adapter.blockIds).size).toBe(adapter.blockIds.length);
}

async function expectStableKeyboardState(
  renderer: TestRenderer.ReactTestRenderer,
  adapter: NativeOverlayAdapter,
  onError: jest.Mock,
) {
  await Promise.resolve();
  expect(editorInput(renderer).props.defaultValue).toEqual(expect.any(String));
  expectUniqueBlockIds(adapter);
  expect(onError).not.toHaveBeenCalled();
}

class MarkdownKeyboardDriver {
  private selection = { end: 0, start: 0 };
  private value = "";

  constructor(
    private renderer: TestRenderer.ReactTestRenderer,
    private adapter: NativeOverlayAdapter,
    private onError: jest.Mock,
  ) {
    this.syncFromInput();
  }

  async setSelection(start: number, end = start) {
    this.selection = { end, start };
    await changeSelection(editorInput(this.renderer), start, end);
    await expectStableKeyboardState(this.renderer, this.adapter, this.onError);
  }

  async pressEnter() {
    const nextValue = this.replaceSelection("\n");
    const nextSelection = Math.min(this.selection.start, this.selection.end) + 1;
    await changeText(editorInput(this.renderer), nextValue);
    this.syncFromInput(nextValue, nextSelection);
    await expectStableKeyboardState(this.renderer, this.adapter, this.onError);
  }

  async typeText(text: string) {
    const nextValue = this.replaceSelection(text);
    const nextSelection = Math.min(this.selection.start, this.selection.end) + text.length;
    await changeText(editorInput(this.renderer), nextValue);
    this.syncFromInput(nextValue, nextSelection);
    await expectStableKeyboardState(this.renderer, this.adapter, this.onError);
  }

  private replaceSelection(text: string) {
    const selectionStart = Math.min(this.selection.start, this.selection.end);
    const selectionEnd = Math.max(this.selection.start, this.selection.end);
    return `${this.value.slice(0, selectionStart)}${text}${this.value.slice(selectionEnd)}`;
  }

  private syncFromInput(fallbackValue?: string, fallbackSelection?: number) {
    const inputValue = editorInput(this.renderer).props.defaultValue;
    this.value = typeof inputValue === "string" && inputValue !== this.value ? inputValue : fallbackValue ?? this.value;
    const nextSelection = Math.min(fallbackSelection ?? this.selection.start, this.value.length);
    this.selection = { end: nextSelection, start: nextSelection };
  }
}

function flattenStyle(style: unknown) {
  const flattened: Record<string, unknown> = {};

  const appendStyle = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(appendStyle);
    } else if (value && typeof value === "object") {
      const styleObject = value as Record<string, unknown>;
      Object.keys(styleObject)
        .filter((key) => /^\d+$/.test(key))
        .sort((left, right) => Number(left) - Number(right))
        .forEach((key) => appendStyle(styleObject[key]));

      Object.keys(styleObject)
        .filter((key) => !/^\d+$/.test(key))
        .forEach((key) => {
          flattened[key] = styleObject[key];
        });
    }
  };

  appendStyle(style);
  return flattened;
}

function headingMarkerText(renderer: TestRenderer.ReactTestRenderer) {
  const marker = renderer.root.findByProps({ testID: "markdown-heading-edit-marker" });
  return marker
    .findAllByType(Text)
    .map((node) => node.props.children)
    .filter((child) => typeof child === "string" || typeof child === "number")
    .map(String);
}

function headingMarkerStyle(renderer: TestRenderer.ReactTestRenderer) {
  return flattenStyle(renderer.root.findByProps({ testID: "markdown-heading-edit-marker" }).props.style);
}

describe("MarkdownDocument native row editor", () => {
  it("renders the editor inside the active row while the toolbar renders from the list footer", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
      block("d1:b1", 1, "Second"),
    ]));
    const selectionToolbarAnchor = {
      blockId: "d1:b0",
      height: 25,
      itemHeight: 25,
      itemWidth: 640,
      itemX: 40,
      itemY: 80,
      kind: "textSelection" as const,
      width: 120,
      x: 40,
      y: 80,
    };
    const renderSelectionToolbar = jest.fn(() => (
      <View testID="markdown-selection-toolbar" />
    ));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          renderSelectionToolbar={renderSelectionToolbar}
          savePolicy={{ autosave: false }}
          selectionToolbarAnchor={selectionToolbarAnchor}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 25,
          markdown: "First",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const footer = renderer!.root.findByProps({ testID: "legend-list-footer" });
    const input = editorInput(renderer!);
    const footerIndex = renderedNodeIndex(renderer!, (node) => node.props.testID === "legend-list-footer");
    const inputIndex = renderedNodeIndex(renderer!, (node) => node === input);

    expect(footer.findAllByProps({ testID: "markdown-editor-input" })).toHaveLength(0);
    expect(footer.findAll((node) => (
      String(node.type) === "View" && node.props.testID === "markdown-selection-toolbar"
    ))).toHaveLength(1);
    expect(inputIndex).toBeLessThan(footerIndex);
    expect(activationView(renderer!, "d1:b0").findAllByProps({ testID: "markdown-editor-input" })).toContain(input);
    expect(flattenStyle(input.props.style)).toEqual(expect.objectContaining({
      position: "absolute",
      width: "100%",
    }));
    expect(flattenStyle(input.props.style)).toEqual(expect.not.objectContaining({
      height: 25,
      left: -10000,
      width: 640,
    }));
  });

  it("lets native pointer activation own the initial row editor selection", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "Paragraph"),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 25,
          markdown: "Paragraph",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    expect(activeInput?.setSelection).not.toHaveBeenCalled();
  });

  it("keeps the new native row active when the previous editor blurs after Enter", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
    ]));
    const onError = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          onError={onError}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 25,
          markdown: "First",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const keyboard = new MarkdownKeyboardDriver(renderer!, adapter, onError);
    await keyboard.setSelection("First".length);
    const blurPreviousInput = editorInput(renderer!).props.onBlur;
    await keyboard.pressEnter();
    await act(async () => {
      blurPreviousInput();
    });
    expect(nativeHost(renderer!).props.activeBlockId).toBe("d1:b100");
    await keyboard.typeText("Second");

    expect(adapter.applyTransactions).toEqual([
      {
        afterMarkdown: "",
        beforeMarkdown: "First",
        blockId: "d1:b0",
        type: "splitBlock",
      },
      {
        blockId: "d1:b100",
        markdown: "Second",
        type: "updateBlockMarkdown",
      },
    ]);
    expect(adapter.sourceMarkdown).toBe("First\n\nSecond");
    expectUniqueBlockIds(adapter);
    expect(onError).not.toHaveBeenCalled();
  });

  it("renders retained rows by stable id when their index predates repeated splits", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
      block("d1:b1", 1, "Tail"),
    ]));
    const onError = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;
    let retainedRenderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument adapter={adapter} filename="test.md" onError={onError} savePolicy={{ autosave: false }} />,
      );
      await Promise.resolve();
    });
    await act(async () => {
      nativeHost(renderer!).props.onBeginEditing({
        nativeEvent: { blockId: "d1:b0", height: 25, markdown: "First", rowHeight: 25, width: 640, x: 40, y: 80 },
      });
    });
    const keyboard = new MarkdownKeyboardDriver(renderer!, adapter, onError);
    await keyboard.setSelection(5);
    await keyboard.pressEnter();
    await keyboard.typeText("Second");
    await keyboard.pressEnter();

    const tail = renderer!.root.find((node) => node.props.item === "d1:b1" && typeof node.props.getBlockMetadata === "function");
    const tailProps = tail.props as React.ComponentProps<typeof MarkdownBlockRow>;
    // A retained container can rerender before its index prop catches up.
    await act(async () => {
      retainedRenderer = TestRenderer.create(<MarkdownBlockRow {...tailProps} index={2} />);
    });
    const retainedView = activationView(retainedRenderer!, "d1:b1");
    expect(retainedView.props.previousBlockId).toBe(adapter.blockIds[2]);
    expect(retainedView.props.nextBlockId).toBe("");
    expect(onError).not.toHaveBeenCalled();
    await act(async () => {
      retainedRenderer!.unmount();
      renderer!.unmount();
    });
  });

  it.each([
    ["paragraph", "Original", "Replacement", true],
    ["quote", "> [!NOTE] First", "> [!NOTE] Second", false],
  ] as const)("retains the row and handles preview identity when recycling a %s", async (type, first, second, reuse) => {
    const adapter = new NativeOverlayAdapter(snapshot([
      { ...block("d1:b0", 0, first), type },
      { ...block("d1:b1", 1, second), type },
    ]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />,
      );
      await Promise.resolve();
    });

    const row = renderer.root.find((node) => node.props.item === "d1:b0" && typeof node.props.getBlockMetadata === "function");
    const rowProps = { ...row.props as React.ComponentProps<typeof MarkdownBlockRow>, onInitialMount: undefined };
    let retainedRenderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      retainedRenderer = TestRenderer.create(<MarkdownBlockRow {...rowProps} />);
    });
    const wrapper = activationView(retainedRenderer, "d1:b0");
    const preview = wrapper.findByType(MarkdownBlockRenderer);

    await act(async () => {
      rowProps.documentRenderState$.rowStatesById.get("d1:b0").set({ commentAnchor: null, renderRevision: 1 });
    });
    expect(wrapper.findByType(MarkdownBlockRenderer)).toBe(preview);
    expect(preview.props.renderRevision).toBe(1);

    await act(async () => {
      retainedRenderer.update(<MarkdownBlockRow {...rowProps} item="d1:b1" index={1} />);
    });
    const retainedWrapper = activationView(retainedRenderer, "d1:b1");
    expect(retainedWrapper).toBe(wrapper);
    const nextPreview = retainedWrapper.findByType(MarkdownBlockRenderer);
    if (reuse) expect(nextPreview).toBe(preview);
    else expect(nextPreview).not.toBe(preview);
    expect(nextPreview.props.blockId).toBe("d1:b1");
    expect(nextPreview.props.synchronousFirstRender).toBe(true);
    expect(nextPreview.props.renderRevision).toBe(0);

    await act(async () => {
      retainedRenderer.unmount();
      renderer.unmount();
    });
  });

  it("keeps enter-then-type stable when typing starts before the split transaction resolves", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
    ]));
    let resolvePendingTransaction!: () => void;
    adapter.pendingTransactionGate = new Promise<void>((resolve) => {
      resolvePendingTransaction = resolve;
    });
    const onError = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          onError={onError}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 25,
          markdown: "First",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const keyboard = new MarkdownKeyboardDriver(renderer!, adapter, onError);
    await keyboard.setSelection("First".length);
    await keyboard.pressEnter();
    await keyboard.typeText("Second");

    await act(async () => {
      resolvePendingTransaction();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(adapter.sourceMarkdown).toBe("First\n\nSecond");
    expectUniqueBlockIds(adapter);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps backspace-merge-then-type stable when typing starts before the merge resolves", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
      block("d1:b1", 1, "Second"),
    ]));
    let resolvePendingTransaction!: () => void;
    adapter.pendingTransactionGate = new Promise<void>((resolve) => {
      resolvePendingTransaction = resolve;
    });
    const onError = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          onError={onError}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b1",
          height: 25,
          markdown: "Second",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 105,
        },
      });
    });

    const keyboard = new MarkdownKeyboardDriver(renderer!, adapter, onError);
    await keyboard.setSelection(0);
    await act(async () => {
      host.props.onBackspaceAtStart({
        nativeEvent: {
          blockId: "d1:b1",
        },
      });
      await Promise.resolve();
    });
    await keyboard.typeText("!");

    await act(async () => {
      resolvePendingTransaction();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(adapter.sourceMarkdown).toBe("First!Second");
    expectUniqueBlockIds(adapter);
    expect(onError).not.toHaveBeenCalled();
  });

  it("splits formatted markdown using the native editor's serialized halves", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First **bold** line"),
    ]));
    const onError = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          onError={onError}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    expect(activationView(renderer!, "d1:b0").props.nextBlockId).toBe("");
    const host = nativeHost(renderer!);
    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 24,
          markdown: "First **bold** line",
          rowHeight: 43.2,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    await act(async () => {
      host.props.onEnterPressed({
        nativeEvent: {
          afterMarkdown: " line",
          blockId: "d1:b0",
          beforeMarkdown: "First **bold**",
        },
      });
    });
    await flushPromises();

    expect(adapter.applyTransactions).toEqual([
      {
        afterMarkdown: " line",
        beforeMarkdown: "First **bold**",
        blockId: "d1:b0",
        type: "splitBlock",
      },
    ]);
    expect(adapter.sourceMarkdown).toBe("First **bold**\n\n line");
    expect(activationView(renderer!, "d1:b0").props.nextBlockId).toBe("d1:b100");
    expect(nativeHost(renderer!).props.activeBlockId).toBe("d1:b100");
    expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelection).toHaveBeenCalledWith(0, 0);
    // A single Enter continues on the next line without a paragraph margin.
    expect(flattenStyle(activationView(renderer!, "d1:b100").props.style).minHeight).toBeCloseTo(43.2);
    expectUniqueBlockIds(adapter);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps full heading markdown in the row editor while heading level changes", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    const commandsRef = React.createRef<MarkdownDocumentCommands>();
    const markdownStyle = {
      ...defaultMarkdownStyle,
      h2: { ...defaultMarkdownStyle.h2, fontSize: 22 },
      h3: { ...defaultMarkdownStyle.h3, fontSize: 18 },
      paragraph: { ...defaultMarkdownStyle.paragraph, fontSize: 12 },
    };
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          ref={commandsRef}
          adapter={adapter}
          filename="test.md"
          markdownStyle={markdownStyle}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const initialOverlayStyle = flattenStyle(editorInput(renderer!).props.style);
    expect(initialOverlayStyle).toEqual(expect.objectContaining({
      fontSize: 18,
      minHeight: 25,
      padding: 0,
      width: "100%",
    }));
    expect(headingMarkerText(renderer!)).toEqual(["H", "3"]);

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    activeInput?.setValue.mockClear();

    await act(async () => {
      commandsRef.current?.setHeading(2);
      await Promise.resolve();
    });

    expect(host.props.activeBlockId).toBe("d1:b0");
    expect(host.props.activeBlockMarkdown).toBe("## Heading");
    expect(activeInput?.setValue).toHaveBeenCalledWith("## Heading");
    expect(flattenStyle(editorInput(renderer!).props.style)).toEqual(expect.objectContaining({
      fontSize: 22,
    }));
    expect(headingMarkerText(renderer!)).toEqual(["H", "2"]);
  });

  it.each([{ start: 3, end: 3 }, { start: 1, end: 5 }])("refreshes focused toolbar cycles while retaining selection %j", async (selection) => {
    const adapter = new NativeOverlayAdapter(snapshot([headingBlock("b", 0, "# Heading", 1)]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "b", markdown: "# Heading", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    await flushPromises();
    const input = __enrichedMarkdownTestHooks.inputInstances().at(-1)!;
    await act(async () => editorInput(renderer).props.onChangeSelection(selection));
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const [command, markdown] of [
        [() => commands.current!.toggleUnorderedList(), "- Heading"],
        [() => commands.current!.toggleOrderedList(), "1. Heading"],
        [() => commands.current!.setHeading(1), "# Heading"],
      ] as const) {
        input.setSelection.mockClear();
        await act(async () => command());
        await flushPromises();
        expect(adapter.sourceMarkdown).toBe(markdown);
        expect(nativeHost(renderer).props.activeBlockId).toBe("b");
        expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)).toBe(input);
        expect(input.setValue).toHaveBeenLastCalledWith(markdown);
        expect(input.setSelection).toHaveBeenLastCalledWith(selection.start, selection.end);
      }
    }
    await act(async () => renderer.unmount());
  });

  it("reduces heading level on native backspace at the editable start", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    activeInput?.setValue.mockClear();

    await act(async () => {
      host.props.onBackspaceAtStart({
        nativeEvent: {
          blockId: "d1:b0",
        },
      });
      await Promise.resolve();
    });

    expect(adapter.applyTransactions.at(-1)).toEqual({
      blockId: "d1:b0",
      markdown: "## Heading",
      type: "updateBlockMarkdown",
    });
    expect(activeInput?.setValue).toHaveBeenCalledWith("## Heading");
    expect(headingMarkerText(renderer!)).toEqual(["H", "2"]);
  });

  it("converts an h1 to a paragraph on native backspace at the editable start", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "# Heading", 1),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "# Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    activeInput?.setValue.mockClear();

    await act(async () => {
      host.props.onBackspaceAtStart({
        nativeEvent: {
          blockId: "d1:b0",
        },
      });
      await Promise.resolve();
    });

    expect(adapter.applyTransactions.at(-1)).toEqual({
      blockId: "d1:b0",
      markdown: "Heading",
      type: "updateBlockMarkdown",
    });
    expect(activeInput?.setValue).toHaveBeenCalledWith("Heading");
    expect(headingMarkerStyle(renderer!)).toEqual(expect.objectContaining({
      opacity: 0,
    }));
  });

  it("merges a non-heading block into the previous block on native backspace at the editable start", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
      block("d1:b1", 1, "Second"),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b1",
          height: 25,
          markdown: "Second",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 105,
        },
      });
    });

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    activeInput?.setSelection.mockClear();
    activeInput?.setValue.mockClear();

    await act(async () => {
      host.props.onBackspaceAtStart({
        nativeEvent: {
          blockId: "d1:b1",
        },
      });
      await Promise.resolve();
    });

    const mergedInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    expect(adapter.applyTransactions.at(-1)).toEqual({
      endBlockId: "d1:b1",
      markdown: "FirstSecond",
      startBlockId: "d1:b0",
      type: "replaceBlockRange",
    });
    expect(activeInput?.setValue).not.toHaveBeenCalled();
    expect(mergedInput?.setSelection).toHaveBeenCalledWith("First".length, "First".length);
  });

  it("merges the next block into the active block on native delete at the editable end", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "First"),
      block("d1:b1", 1, "Second"),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);
    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 25,
          markdown: "First",
          rowHeight: 25,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    const activeInput = __enrichedMarkdownTestHooks.inputInstances().at(-1);
    activeInput?.setSelection.mockClear();

    await act(async () => {
      host.props.onDeleteAtEnd({
        nativeEvent: {
          blockId: "d1:b0",
        },
      });
      await Promise.resolve();
    });

    expect(adapter.applyTransactions.at(-1)).toEqual({
      endBlockId: "d1:b1",
      markdown: "FirstSecond",
      startBlockId: "d1:b0",
      type: "replaceBlockRange",
    });
    expect(activeInput?.setSelection).toHaveBeenCalledWith("First".length, "First".length);
  });

  it.each([
    ["onBackspaceAtStart", "right"],
    ["onDeleteAtEnd", "left"],
  ])("joins two live empty blocks on %s and restores them through history", async (event, blockId) => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("top", 0, "Hello"),
      block("left", 1, ""),
      block("right", 2, ""),
      block("next", 3, ""),
      block("tail", 4, "World"),
    ]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />,
      );
    });
    await act(async () => {
      nativeHost(renderer).props.onBeginEditing({
        nativeEvent: { blockId, height: 25, markdown: "", rowHeight: 44, width: 640, x: 40, y: 105 },
      });
    });

    await act(async () => nativeHost(renderer).props[event]({ nativeEvent: { blockId } }));
    expect(adapter.applyTransactions.at(-1)).toMatchObject({
      type: "joinEmptyBlocks", startBlockId: "left", endBlockId: "right",
    });
    expect(adapter.sourceMarkdown).toBe("Hello\n\n\n\n\n\nWorld");
    expect(nativeHost(renderer).props.activeBlockId).toBe("left");
    expect(__enrichedMarkdownTestHooks.inputInstances().at(-1)?.setSelection).toHaveBeenLastCalledWith(0, 0);

    await act(async () => commands.current!.undo());
    expect(adapter.sourceMarkdown).toBe("Hello\n\n\n\n\n\n\n\nWorld");
    await act(async () => commands.current!.redo());
    expect(adapter.applyTransactions.map(({ type }) => type)).toEqual([
      "joinEmptyBlocks", "splitBlock", "joinEmptyBlocks",
    ]);
    expect(adapter.sourceMarkdown).toBe("Hello\n\n\n\n\n\nWorld");
    expect(nativeHost(renderer).props.activeBlockId).toBe("left");
    await act(async () => commands.current!.undo());
    expect(adapter.applyTransactions.at(-1)).toMatchObject({
      type: "splitBlock", separator: "\n \n\r\n",
    });
    expect(adapter.sourceMarkdown).toBe("Hello\n\n\n\n\n\n\n\nWorld");
    await act(async () => renderer.unmount());
  });

  it("uses native event markdown for row editor font metrics while the full block loads", async () => {
    const adapter = new NativeOverlayAdapter(
      snapshot([
        headingBlock("d1:b0", 0, "## Heading", 2),
      ]),
      { metadataOnlySyncBlocks: true },
    );
    let resolveGetBlock!: () => void;
    adapter.pendingGetBlockGate = new Promise<void>((resolve) => {
      resolveGetBlock = resolve;
    });
    const markdownStyle = {
      ...defaultMarkdownStyle,
      h2: { ...defaultMarkdownStyle.h2, fontSize: 22 },
      paragraph: { ...defaultMarkdownStyle.paragraph, fontSize: 12 },
    };
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          markdownStyle={markdownStyle}
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    await act(async () => {
      nativeHost(renderer!).props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "## Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(flattenStyle(editorInput(renderer!).props.style)).toEqual(expect.objectContaining({
      fontSize: 22,
    }));

    resolveGetBlock();
    await act(async () => {
      await Promise.resolve();
    });

    expect(flattenStyle(editorInput(renderer!).props.style)).toEqual(expect.objectContaining({
      fontSize: 22,
    }));
  });

  it("keeps typing in a heading parsed from the last line of a multiline paragraph", async () => {
    const markdown = "First line\nLast line";
    const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, markdown)]), { splitParagraphUpdates: true });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "a", height: 50, rowHeight: 50, width: 640, x: 40, y: 80, markdown,
    } }));
    for (const suffix of ["\n", "\n#", "\n# "]) {
      await act(async () => editorInput(renderer).props.onChangeMarkdown(markdown + suffix));
      await flushPromises();
    }
    expect(adapter.blockIds).toHaveLength(2);
    expect(nativeHost(renderer).props.activeBlockId).toBe(adapter.blockIds[1]);
    await act(async () => editorInput(renderer).props.onChangeMarkdown("# Title"));
    await flushPromises();
    expect(adapter.applyTransactions.at(-1)).toMatchObject({ blockId: adapter.blockIds[1], markdown: "# Title" });
    await act(async () => renderer.unmount());
  });

  it("does not resize the list row while typed heading changes are still committing", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    let resolveTransaction!: () => void;
    adapter.pendingTransactionGate = new Promise<void>((resolve) => {
      resolveTransaction = resolve;
    });
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    __legendListTestHooks.setItemSize.mockClear();
    await changeText(editorInput(renderer!), "### Heading text");

    expect(adapter.applyTransactions).toEqual([
      {
        blockId: "d1:b0",
        markdown: "### Heading text",
        type: "updateBlockMarkdown",
      },
    ]);
    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 35,
          markdown: "### Heading text",
          rowHeight: 54.2,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();

    resolveTransaction();
    await act(async () => {
      await Promise.resolve();
    });
  });

  it("lets the active row measure itself for text edits that do not change block presentation", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "# Heading", 1),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    const host = nativeHost(renderer!);

    await act(async () => {
      host.props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 44,
          markdown: "# Heading",
          rowHeight: 68,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    __legendListTestHooks.setItemSize.mockClear();
    await changeText(editorInput(renderer!), "# Heading text");

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 60,
          markdown: "# Heading text",
          rowHeight: 84,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 84,
    }));
  });

  it("sizes the active native row locally from the activation frame", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    await act(async () => {
      nativeHost(renderer!).props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 44,
    }));
    __legendListTestHooks.setItemSize.mockClear();

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 44,
          markdown: "### Heading",
          rowHeight: 60,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 60,
    }));

    await changeText(editorInput(renderer!), "### Heading changed");

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 46,
          markdown: "### Heading changed",
          rowHeight: 62,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 62,
    }));
  });

  it("uses native editor frame changes only for the active row min height", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    __legendListTestHooks.setItemSize.mockClear();
    await act(async () => {
      nativeHost(renderer!).props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: -10,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 44,
    }));

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: -10,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 44,
    }));

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 36,
          markdown: "### Heading",
          rowHeight: 52,
          width: 640,
          x: -10,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
    expect(flattenStyle(activationView(renderer!, "d1:b0").props.style)).toEqual(expect.objectContaining({
      minHeight: 52,
    }));

    await changeText(editorInput(renderer!), "### Heading changed");

    await act(async () => {
      nativeHost(renderer!).props.onEditorFrameChange({
        nativeEvent: {
          blockId: "d1:b0",
          height: 36,
          markdown: "### Heading changed",
          rowHeight: 52,
          width: 640,
          x: -10,
          y: 80,
        },
      });
    });

    expect(__legendListTestHooks.setItemSize).not.toHaveBeenCalled();
  });

  it("restores the visible block and offset after global measurement invalidation resets scrolling", async () => {
    const { __legendListTestHooks: hooks } = jest.requireMock("@legendapp/list/react-native") as {
      __legendListTestHooks: { clearCaches: jest.Mock; scrollToIndex: jest.Mock; viewport: { override: unknown } };
    };
    const adapter = new NativeOverlayAdapter(snapshot([block("d1:b0", 0, "First"), block("d1:b1", 1, "Second")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
    });
    hooks.viewport.override = { start: 1, scroll: 80 };
    hooks.clearCaches.mockImplementationOnce(() => { hooks.viewport.override = { start: 0, scroll: 0 }; });
    hooks.scrollToIndex.mockClear();
    try {
      await act(async () => {
        commands.current!.invalidateLayoutMeasurements();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(hooks.scrollToIndex).toHaveBeenCalledWith({ animated: false, index: 1, viewOffset: -7, viewPosition: 0 });
      expect(adapter.sourceMarkdown).toBe("First\n\nSecond");
    } finally {
      hooks.viewport.override = undefined;
      await act(async () => renderer.unmount());
    }
  });

  it.each([
    ["quote", "> [!NOTE] Note\n> Details", true],
    ["codeBlock", "```question\nid: choice\nprompt: Pick\noptions: [One, Two]\n```", true],
    ["codeBlock", "```mermaid\ngraph TD; A-->B\n```", true],
    ["codeBlock", '```chart\n{"type":"bar","x":["Mon"],"series":[{"name":"a","data":[1]}]}\n```', true],
    ["codeBlock", "```chart\n{}\n```", false],
    ["codeBlock", "```unknown\nhello\n```", false],
  ] as const)("navigates to %s source %s with the matching editor mode", async (type, markdown, rich) => {
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "Before"),
      { ...block("d1:b1", 1, markdown), type },
      block("d1:b2", 2, "After"),
    ]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" autoFocusFirstBlock />);
    });
    await act(async () => {
      editorInput(renderer).props.onVerticalNavigationOutside({ direction: "down", preferredX: 15 });
    });
    if (rich) {
      expect(renderer.root.findAllByProps({ testID: "markdown-editor-input" })).toHaveLength(0);
      expect(renderer.root.findAllByProps({ testID: "markdown-block-selection-overlay-d1:b1" })).not.toHaveLength(0);
      await act(async () => {
        renderer.root.findAllByProps({ nativeID: "markdown-block-selection-input" })[0]!.props.onKeyDown({ nativeEvent: { key: "ArrowDown" } });
      });
      expect(editorInput(renderer).props.defaultValue).toBe("After");
    } else {
      expect(editorInput(renderer).props.defaultValue).toBe(markdown);
    }
    await act(async () => renderer.unmount());
  });

  it("saves a question answer in shared source and restores it through history", async () => {
    const source = "```question\nid: date\nprompt: Pick\noptions: [Today, Tomorrow]\nanswer: # pending\n```";
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("d1:b0", 0, source), type: "codeBlock" }]));
    const save = jest.spyOn(adapter, "save");
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" shareFile savePolicy={{ autosave: false }} />);
    });
    const answer = renderer.root.findByType(MarkdownBlockRenderer).props.onQuestionAnswer;
    await act(async () => { await answer("date", "Tomorrow"); });
    expect(adapter.sourceMarkdown).toContain('answer: "Tomorrow" # pending');
    expect(adapter.sourceMarkdown).toContain("answeredAt:");
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => commands.current!.undo());
    expect(adapter.sourceMarkdown).toBe(source);
    await act(async () => commands.current!.redo());
    expect(adapter.sourceMarkdown).toContain('answer: "Tomorrow" # pending');
    await act(async () => renderer.unmount());
  });

  it("relocates a question answer after a shared document changes on disk", async () => {
    const source = "```question\nid: date\nprompt: Pick\noptions: [Today, Tomorrow]\n```";
    const original = snapshot([{ ...block("d1:b0", 0, source), type: "codeBlock" }]);
    const adapter = new NativeOverlayAdapter(original);
    const status = jest.spyOn(adapter, "getFileStatus").mockResolvedValueOnce("changed");
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" shareFile savePolicy={{ autosave: false }} />);
    });
    const answer = renderer.root.findByType(MarkdownBlockRenderer).props.onQuestionAnswer;
    original.initialBlocks = [block("d1:new", 0, "External introduction"), { ...block("d1:updated", 1, source), type: "codeBlock" }];
    original.blockCount = original.initialBlocks.length;
    await act(async () => { await answer("date", "Tomorrow"); });
    expect(status).toHaveBeenCalledTimes(2);
    expect(adapter.sourceMarkdown).toMatch(/^External introduction/);
    expect(adapter.applyTransactions).toEqual([expect.objectContaining({ blockId: "d1:updated", type: "updateBlockMarkdown" })]);
    await act(async () => renderer.unmount());
  });

  it("preserves a peer draft when disk changes during a question answer", async () => {
    const source = "```question\nid: date\nprompt: Pick\noptions: [Today, Tomorrow]\n```";
    const adapter = new NativeOverlayAdapter(snapshot([
      block("d1:b0", 0, "Before"),
      { ...block("d1:b1", 1, source), type: "codeBlock" },
    ]));
    const load = jest.spyOn(adapter, "load");
    const checked = Promise.withResolvers<void>();
    const disk = Promise.withResolvers<string>();
    jest.spyOn(adapter, "getFileStatus").mockImplementationOnce(() => {
      checked.resolve();
      return disk.promise;
    });
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<>
        <View testID="question-answer-pane"><MarkdownDocument adapter={adapter} filename="test.md" shareFile savePolicy={{ autosave: false }} /></View>
        <View testID="question-draft-pane"><MarkdownDocument ref={commands} adapter={adapter} filename="test.md" shareFile autoFocusFirstBlock savePolicy={{ autosave: false }} /></View>
      </>);
    });
    const answerPane = renderer.root.findAllByProps({ testID: "question-answer-pane" }).at(-1)!;
    const draftPane = renderer.root.findAllByProps({ testID: "question-draft-pane" }).at(-1)!;
    const answer = answerPane.findAllByType(MarkdownBlockRenderer).find(row => row.props.blockId === "d1:b1")!.props.onQuestionAnswer;
    let pending!: Promise<unknown>;
    await act(async () => {
      pending = answer("date", "Tomorrow").catch((error: unknown) => error);
      await checked.promise;
      editorInput(draftPane).props.onChangeMarkdown("Concurrent peer edit");
    });
    await act(async () => {
      disk.resolve("changed");
      expect(String(await pending)).toContain("Resolve the conflict");
    });
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => { await commands.current!.save(); });
    expect(adapter.sourceMarkdown).toBe(`Concurrent peer edit\n\n${source}`);
    await act(async () => renderer.unmount());
  });

  it("keeps both copies of a duplicate question id in the editable fallback", async () => {
    const question = "```question\nid: date\nprompt: Pick\noptions: [Today, Tomorrow]\n```";
    const invalidDuplicate = "```question\nid: date\nprompt: Missing options\n```";
    const adapter = new NativeOverlayAdapter(snapshot([
      { ...block("d1:b0", 0, question), type: "codeBlock" },
      { ...block("d1:b1", 1, invalidDuplicate), type: "codeBlock" },
    ]));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" />);
    });
    const rows = renderer.root.findAllByType(MarkdownBlockRenderer);
    expect(rows[0]!.props.getQuestionError("date")).toContain("must be unique");
    await act(async () => {
      await expect(rows[0]!.props.onQuestionAnswer("date", "Tomorrow")).rejects.toThrow("must be unique");
    });
    expect(adapter.applyTransactions).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it.each([false, true])("persists rendered task checkbox changes with undo and redo (shared: %s)", async (shareFile) => {
    const original = "- [ ] First\n- [x] Second";
    const adapter = new NativeOverlayAdapter(snapshot([{ ...block("d1:b0", 0, original), markdownLength: original.length }]), { metadataOnlySyncBlocks: true });
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" shareFile={shareFile} savePolicy={{ autosave: false }} />);
    });
    await act(async () => {
      await activationView(renderer, "d1:b0").findByType(EnrichedMarkdownText).props.onTaskListItemPress({ index: 0, checked: true, text: "First" });
    });
    expect(adapter.sourceMarkdown).toBe("- [x] First\n- [x] Second");
    expect(renderer.root.findAllByProps({ testID: "markdown-editor-input" })).toHaveLength(0);
    await act(async () => commands.current!.undo());
    expect(adapter.sourceMarkdown).toBe(original);
    await act(async () => commands.current!.redo());
    expect(adapter.sourceMarkdown).toBe("- [x] First\n- [x] Second");
    await act(async () => renderer.unmount());
  });

  it("lets onLinkPress claim a pressed link before it opens as a URL", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("d1:b0", 0, "[a](Note.md) [b](https://x.dev)")]));
    const onLinkPress = jest.fn((url: string) => !url.startsWith("https:"));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" onLinkPress={onLinkPress} savePolicy={{ autosave: false }} />);
    });
    jest.mocked(Linking.openURL).mockClear();
    const press = (url: string) => activationView(renderer, "d1:b0").findByType(EnrichedMarkdownText).props.onLinkPress({ url });
    await act(async () => press("Note.md"));
    expect(Linking.openURL).not.toHaveBeenCalled();
    await act(async () => press("https://x.dev"));
    expect(onLinkPress.mock.calls).toEqual([["Note.md"], ["https://x.dev"]]);
    expect(Linking.openURL).toHaveBeenCalledWith("https://x.dev");
    await act(async () => renderer.unmount());
  });

  it("passes md4cFlags to rendered blocks", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("d1:b0", 0, "[[Note]]")]));
    const md4cFlags = { wikilinks: true };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" md4cFlags={md4cFlags} savePolicy={{ autosave: false }} />);
    });
    expect(activationView(renderer, "d1:b0").findByType(EnrichedMarkdownText).props.md4cFlags).toBe(md4cFlags);
    await act(async () => renderer.unmount());
  });

  it.each(["ios", "macos"] as const)("opens and closes an image viewer on %s without activating the editor", async (platform) => {
    const platformMock = jest.replaceProperty(Platform, "OS", platform);
    try {
      const adapter = new NativeOverlayAdapter(snapshot([
        block("d1:b0", 0, "![Sample](file:///sample.png)"),
      ]));
      let renderer!: TestRenderer.ReactTestRenderer;

      await act(async () => {
        renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
      });
      const image = { url: "file:///sample.png", altText: "Sample" };
      await act(async () => {
        activationView(renderer, "d1:b0").findByType(EnrichedMarkdownText).props.onImagePress(image);
      });

      if (platform === "macos") {
        expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
      } else {
        expect(renderer.root.findByType(Modal).props.visible).toBe(true);
      }
      expect(renderer.root.findByType(Image).props.source).toEqual({ uri: image.url });
      expect(renderer.root.findAllByProps({ testID: "markdown-editor-input" })).toHaveLength(0);
      await act(async () => {
        renderer.root.findAllByType(Pressable).find((node) => node.props.accessibilityLabel === "Close image viewer")!.props.onPress();
      });
      expect(renderer.root.findAllByType(Image)).toHaveLength(0);
      expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
      await act(async () => renderer.unmount());
    } finally {
      platformMock.restore();
    }
  });

  it("keeps rendered markdown mounted with the editor inside the active native row", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([
      headingBlock("d1:b0", 0, "### Heading", 3),
    ]));
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <MarkdownDocument
          adapter={adapter}
          filename="test.md"
          savePolicy={{ autosave: false }}
        />,
      );
      await Promise.resolve();
    });

    expect(activationView(renderer!, "d1:b0").findAllByType(EnrichedMarkdownText)).toHaveLength(1);

    await act(async () => {
      nativeHost(renderer!).props.onBeginEditing({
        nativeEvent: {
          blockId: "d1:b0",
          height: 28,
          markdown: "### Heading",
          rowHeight: 44,
          width: 640,
          x: 40,
          y: 80,
        },
      });
    });

    expect(activationView(renderer!, "d1:b0").findAllByType(EnrichedMarkdownText)).toHaveLength(1);
    expect(activationView(renderer!, "d1:b0").findAllByProps({ testID: "markdown-editor-input" }).length).toBeGreaterThan(0);
  });

});

describe("passage references", () => {
  class PassageAdapter extends NativeOverlayAdapter {
    getBlockSync(documentId: string, blockId: string) {
      return this.getBlockAtIndexSync(documentId, this.blockIds.indexOf(blockId)) as MarkdownBlockSnapshot | undefined;
    }
  }

  const markdown = "**🪶 passage** and passage";
  const renderedText = "🪶 passage and passage";
  const selected = { blockId: "b", markdown, renderedText, start: 3, end: 10 };
  const nativeCapture = jest.mocked(MarkdownEditorHostCommands.capturePassage);
  const nativeShow = jest.mocked(MarkdownEditorHostCommands.showPassage);
  const { scrollToIndex, viewport } = __legendListTestHooks;

  beforeEach(() => {
    nativeCapture.mockClear();
    nativeShow.mockClear();
    scrollToIndex.mockClear();
  });

  afterEach(() => { viewport.override = undefined; });

  function capture(host: TestRenderer.ReactTestInstance, commands: MarkdownDocumentCommands) {
    const onCapture = jest.fn<void, [MarkdownPassageReference | null]>();
    commands.capturePassage(onCapture);
    const requestId = nativeCapture.mock.lastCall![1];
    host.props.onPassageCapture({ nativeEvent: { ...selected, requestId: requestId - 1 } });
    expect(onCapture).not.toHaveBeenCalled();
    host.props.onPassageCapture({ nativeEvent: { ...selected, requestId } });
    const reference = onCapture.mock.lastCall![0];
    expect(reference).toMatchObject({ ...selected, quote: "passage" });
    return reference!;
  }

  it("reads current drafts without committing and binds exact citations to the snapshot's own blocks", async () => {
    const adapter = new PassageAdapter(snapshot([
      headingBlock("a", 0, "# Rollout", 1), block("b", 1, markdown), block("c", 2, "The new wording"),
    ]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="/docs/test.md" savePolicy={{ autosave: false }} />, {
        createNodeMock: () => ({}),
      });
    });
    try {
      const host = nativeHost(renderer);
      const reference = capture(host, commands.current!);
      expect(await commands.current!.snapshotPassage(reference)).toMatchObject({ heading: "Rollout" });
      await act(async () => host.props.onBeginEditing({
        nativeEvent: { blockId: "b", markdown, height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
      }));
      const unsaved = "The new wording with repeated repeated text";
      const apply = adapter.applyTransaction.bind(adapter);
      let finishEdit!: () => void;
      const commit = jest.spyOn(adapter, "applyTransaction").mockImplementationOnce((...args) => new Promise(resolve => {
        finishEdit = () => resolve(apply(...args));
      }));
      await changeText(editorInput(renderer), unsaved);
      await flushPromises();
      const source = (await commands.current!.readPassageDocument())!;
      expect(source.identity).toEqual(commands.current!.getPassageDocumentIdentity());
      expect(source.blocks).toEqual(["# Rollout", unsaved, "The new wording"]);
      expect(adapter.getBlockSync("d1", "b")?.markdown).toBe(markdown);
      expect(commit).toHaveBeenCalledTimes(1);

      expect(source.cite(1, "repeated")).toBeNull();
      expect(source.cite(1, "invented")).toBeNull();
      expect(source.cite(3, "The new wording")).toBeNull();
      const target = source.cite(1, "The new wording")!;
      expect(target).toMatchObject({ blockId: "b", quote: "The new wording" });
      expect(source.citeSaved(1, "repeated")).toBeNull();
      expect(source.citeSaved(1, "invented")).toBeNull();
      const saved = JSON.parse(JSON.stringify(source.citeSaved(1, "The new wording")));
      expect(saved).toEqual({
        blockIndex: 1, markdown: unsaved, quote: "The new wording", sourceHash: source.sourceHash, sourceQuote: true,
      });
      expect(await source.isCurrent()).toBe(true);
      const status = jest.fn();
      viewport.override = { start: 0, end: 2 };
      await commands.current!.showPassage(target, "preview", status);
      expect(status).toHaveBeenLastCalledWith("ready");
      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify({
        blockId: "b", markdown: unsaved, sourceQuote: "The new wording",
      }), false, expect.any(Number));

      await commands.current!.showPassage({ filename: "/docs/test.md", passage: saved }, "jump", status);
      expect(status).toHaveBeenLastCalledWith("ready");
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify({
        blockId: "b", markdown: unsaved, sourceQuote: "The new wording",
      }), true, expect.any(Number));
      scrollToIndex.mockClear();

      await act(async () => finishEdit());
      await changeText(editorInput(renderer), "A replacement draft");
      await flushPromises();
      nativeShow.mockClear();
      expect(await source.isCurrent()).toBe(false);
      await commands.current!.showPassage({ filename: "/docs/test.md", passage: saved }, "jump", status);
      expect(status).toHaveBeenLastCalledWith("changed");
      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(nativeShow.mock.calls.map(([, payload]) => payload)).toEqual([""]);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("uses displayed UTF-16 offsets, previews without scrolling, and jumps without changing selection", async () => {
    const adapter = new PassageAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, markdown)]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    const focus = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" />, {
        createNodeMock: () => ({ focus }),
      });
    });
    try {
      const host = nativeHost(renderer);
      const reference = capture(host, commands.current!);
      const status = jest.fn();
      const json = JSON.stringify({
        anchor: { blockId: "a", index: 0, offset: 0, beforeMarkdown: "", afterMarkdown: "alpha" },
        focus: { blockId: "a", index: 0, offset: 3, beforeMarkdown: "alp", afterMarkdown: "ha" },
        sameBlockMarkdown: "alp",
      });
      await act(async () => host.props.onTextSelectionChange({ nativeEvent: { json, dragging: false, revision: 3 } }));
      expect(host.props.textSelectionJson).toBe(json);

      viewport.override = { start: 0, end: 0, elementAtIndex: (index) => index === 0 ? {} : undefined };
      await commands.current!.showPassage(reference, "preview", status);
      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(nativeShow).toHaveBeenCalledTimes(1);
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify(selected), false, expect.any(Number));
      expect(status).toHaveBeenLastCalledWith("ready");
      const previewRequest = nativeShow.mock.lastCall![3];

      viewport.override = { start: 0, end: 0 };
      await commands.current!.showPassage(reference, "jump", status);
      expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: false, viewPosition: 0 });
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify(selected), true, expect.any(Number));
      const jumpRequest = nativeShow.mock.lastCall![3];
      expect(jumpRequest).toBeGreaterThan(previewRequest);
      host.props.onPassageUnavailable({ nativeEvent: { requestId: previewRequest } });
      expect(status).toHaveBeenLastCalledWith("ready");
      commands.current!.clearPassage(true);
      expect(nativeShow.mock.lastCall![3]).toBe(jumpRequest);
      host.props.onPassageUnavailable({ nativeEvent: { requestId: jumpRequest } });
      expect(status).toHaveBeenLastCalledWith("unavailable");

      viewport.override = { start: 0, end: 1 };
      scrollToIndex.mockClear();
      await commands.current!.showPassage(reference, "preview", status);
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify(selected), false, expect.any(Number));
      commands.current!.clearPassage(true);
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), "", false, expect.any(Number));
      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(focus).not.toHaveBeenCalled();
      expect(host.props.textSelectionJson).toBe(json);
      expect(host.props.textSelectionRevision).toBe(3);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("follows the stable block when preceding rows disappear and preserves the quote after source changes or removal", async () => {
    const adapter = new PassageAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, markdown), block("c", 2, markdown)]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />, {
        createNodeMock: () => ({}),
      });
    });
    try {
      const host = nativeHost(renderer);
      const reference = capture(host, commands.current!);
      const status = jest.fn();

      const removeBlock = async (id: string, text: string, revision: number) => {
        const index = adapter.blockIds.indexOf(id);
        await act(async () => host.props.onTextSelectionChange({ nativeEvent: { dragging: false, revision, json: JSON.stringify({
          anchor: { blockId: id, index, offset: 0, beforeMarkdown: "", afterMarkdown: text },
          focus: { blockId: id, index, offset: text.length, beforeMarkdown: text, afterMarkdown: "" },
          sameBlockMarkdown: text,
        }) } }));
        await act(async () => host.props.onTextSelectionAction({ nativeEvent: { action: "delete", text: "" } }));
        await flushPromises();
      };
      await removeBlock("a", "alpha", 10);
      expect(adapter.blockIds).toEqual(["b", "c"]);
      viewport.override = { start: 1, end: 1 };
      await commands.current!.showPassage(reference, "jump", status);
      expect(scrollToIndex).toHaveBeenLastCalledWith({ index: 0, animated: false, viewPosition: 0 });
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify(selected), true, expect.any(Number));

      const changed = "Only the other passage remains";
      await act(async () => host.props.onBeginEditing({
        nativeEvent: { blockId: "b", markdown, height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
      }));
      await changeText(editorInput(renderer), changed);
      await flushPromises();
      nativeShow.mockClear();
      await commands.current!.showPassage(reference, "preview", status);
      expect(status).toHaveBeenLastCalledWith("changed");
      expect(nativeShow.mock.calls.map(([, payload]) => payload)).toEqual([""]);
      expect(reference.quote).toBe("passage");

      await removeBlock("b", changed, 11);
      expect(adapter.blockIds).toEqual(["c"]);
      nativeShow.mockClear();
      await commands.current!.showPassage(reference, "jump", status);
      expect(status).toHaveBeenLastCalledWith("missing");
      expect(nativeShow.mock.calls.map(([, payload]) => payload)).toEqual([""]);
    } finally {
      await act(async () => renderer.unmount());
    }
  });

  it("restores the exact row after reopen and refuses a remaining duplicate after deletion", async () => {
    const commands = React.createRef<MarkdownDocumentCommands>();
    const open = async (blocks: MarkdownBlockSnapshot[], filename = "/docs/test.md") => {
      const adapter = new PassageAdapter(snapshot(blocks));
      let renderer!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename={filename} />, {
          createNodeMock: () => ({}),
        });
      });
      return renderer;
    };
    const close = async (renderer: TestRenderer.ReactTestRenderer) => {
      await act(async () => renderer.unmount());
    };
    const original = await open([block("a", 0, markdown), block("b", 1, markdown)]);
    const captured = capture(nativeHost(original), commands.current!);
    const saved = JSON.parse(JSON.stringify(await commands.current!.snapshotPassage(captured)));
    expect(saved).toEqual({
      filename: "/docs/test.md",
      passage: {
        markdown, renderedText, start: 3, end: 10, quote: "passage",
        blockIndex: 1, sourceHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      },
    });
    await close(original);

    const status = jest.fn();
    const reopened = await open([block("new-a", 0, markdown), block("new-b", 1, markdown)]);
    try {
      await commands.current!.showPassage(saved, "preview", status);
      expect(status).toHaveBeenLastCalledWith("ready");
      expect(scrollToIndex).not.toHaveBeenCalled();
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(),
        JSON.stringify({ ...selected, blockId: "new-b" }), false, expect.any(Number));

      viewport.override = { start: 0, end: 0 };
      await commands.current!.showPassage(saved, "jump", status);
      expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: false, viewPosition: 0 });
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(),
        JSON.stringify({ ...selected, blockId: "new-b" }), true, expect.any(Number));
      scrollToIndex.mockClear();
      viewport.override = undefined;
    } finally {
      await close(reopened);
    }

    for (const filename of ["/docs/test.md", "/other/test.md"]) {
      const view = await open([block("survivor", 0, markdown)], filename);
      nativeShow.mockClear();
      try {
        await commands.current!.showPassage(saved, "jump", status);
        expect(status).toHaveBeenLastCalledWith(filename === saved.filename ? "changed" : "unavailable");
        expect(nativeShow).not.toHaveBeenCalled();
        expect(scrollToIndex).not.toHaveBeenCalled();
      } finally {
        await close(view);
      }
    }
  });

  it("refuses references from another pane sharing the same document and after a reload", async () => {
    const adapter = new PassageAdapter(snapshot([block("b", 0, markdown)]));
    const first = React.createRef<MarkdownDocumentCommands>();
    const second = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<>
        <MarkdownDocument ref={first} adapter={adapter} filename="test.md" shareFile />
        <MarkdownDocument ref={second} adapter={adapter} filename="test.md" shareFile />
      </>, { createNodeMock: () => ({}) });
    });
    try {
      const reference = capture(renderer.root.findAllByType(MarkdownEditorHost)[0]!, first.current!);
      const status = jest.fn();
      await second.current!.showPassage(reference, "preview", status);
      expect(status).toHaveBeenLastCalledWith("unavailable");
      await act(async () => first.current!.reload());
      await first.current!.showPassage(reference, "jump", status);
      expect(status.mock.calls).toEqual([["unavailable"], ["unavailable"]]);
      expect(nativeShow).not.toHaveBeenCalled();
      expect(scrollToIndex).not.toHaveBeenCalled();

      const reloaded = capture(renderer.root.findAllByType(MarkdownEditorHost)[0]!, first.current!);
      const saved = await first.current!.snapshotPassage(reloaded);
      await second.current!.showPassage(saved!, "preview", status);
      expect(status).toHaveBeenLastCalledWith("ready");
      expect(nativeShow).toHaveBeenLastCalledWith(expect.anything(), JSON.stringify(selected), false, expect.any(Number));
    } finally {
      await act(async () => renderer.unmount());
    }
  });
});

it("leaves native selection release focus to the native owner", async () => {
  const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, "bravo")]));
  const directFocus = jest.fn();
  jest.mocked(MarkdownEditorHostCommands.focusTextSelection).mockClear();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />, {
      createNodeMock: () => ({ focus: directFocus }),
    });
  });
  try {
    await flushPromises();
    const selection = {
      anchor: { blockId: "a", index: 0, offset: 1, beforeMarkdown: "a", afterMarkdown: "lpha" },
      focus: { blockId: "b", index: 1, offset: 2, beforeMarkdown: "br", afterMarkdown: "avo" },
      sameBlockMarkdown: "",
    };
    const json = JSON.stringify(selection);
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json, dragging: false, revision: 3 },
    }));
    expect(nativeHost(renderer).props.textSelectionJson).toBe(json);
    expect(nativeHost(renderer).props.textSelectionRevision).toBe(3);
    expect(MarkdownEditorHostCommands.focusTextSelection).toHaveBeenCalledWith(expect.anything(), 3);
    expect(directFocus).not.toHaveBeenCalled();
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json: "", dragging: false, revision: 4 },
    }));
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json, dragging: false, revision: 3 },
    }));
    expect(nativeHost(renderer).props.textSelectionJson).toBe("");
    expect(nativeHost(renderer).props.textSelectionRevision).toBe(4);
    expect(MarkdownEditorHostCommands.focusTextSelection).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => renderer.unmount());
  }
});

it("focuses the command input when Select All replaces a released native drag", async () => {
  const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, "bravo")]));
  const commands = React.createRef<MarkdownDocumentCommands>();
  const focus = jest.fn();
  jest.mocked(MarkdownEditorHostCommands.focusTextSelection).mockClear();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" ref={commands} savePolicy={{ autosave: false }} />, {
      createNodeMock: ({ props }) => (props as { nativeID?: string }).nativeID === "markdown-block-selection-input" ? { focus } : {},
    });
  });
  try {
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({
      nativeEvent: { blockId: "a", markdown: "alpha", height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
    }));
    expect(nativeHost(renderer).props.activeBlockId).toBe("a");
    const json = JSON.stringify({
      anchor: { blockId: "a", index: 0, offset: 0, beforeMarkdown: "", afterMarkdown: "alpha" },
      focus: { blockId: "b", index: 1, offset: 5, beforeMarkdown: "bravo", afterMarkdown: "", wholeBlockEnd: true },
      sameBlockMarkdown: "",
    });
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json, dragging: false, revision: 3, clearedSelectAllVersion: 0 },
    }));
    expect(nativeHost(renderer).props.textSelectionJson).toBe(json);
    expect(MarkdownEditorHostCommands.focusTextSelection).toHaveBeenCalledWith(expect.anything(), 3);
    expect(focus).not.toHaveBeenCalled();

    jest.useFakeTimers();
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    await act(async () => jest.runOnlyPendingTimers());
    expect(nativeHost(renderer).props.activeBlockId).toBe("");
    expect(nativeHost(renderer).props.textSelectionJson).toBe("");
    expect(nativeHost(renderer).props.textSelectionRevision).toBe(3);
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(1);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(MarkdownEditorHostCommands.focusTextSelection).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
    await act(async () => renderer.unmount());
  }
});

it("requests focus on repeated Select All before accepting replacement input", async () => {
  const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, "bravo")]));
  const commands = React.createRef<MarkdownDocumentCommands>();
  const focus = jest.fn();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" ref={commands} savePolicy={{ autosave: false }} />, {
      createNodeMock: ({ props }) => (props as { nativeID?: string }).nativeID === "markdown-block-selection-input" ? { focus } : {},
    });
  });
  try {
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({
      nativeEvent: { blockId: "a", markdown: "alpha", height: 25, rowHeight: 25, width: 640, x: 0, y: 0 },
    }));
    jest.useFakeTimers();
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    await act(async () => jest.runOnlyPendingTimers());
    expect(focus).toHaveBeenCalledTimes(1);
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(1);

    focus.mockClear();
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    await act(async () => jest.runOnlyPendingTimers());
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(2);
    expect(focus).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
    await act(async () => renderer.root.findByType(TextInput).props.onChangeText("quartz"));
    await flushPromises();
    expect(adapter.sourceMarkdown).toBe("quartz");
    expect(nativeHost(renderer).props.activeBlockId).toBe("a");
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(0);
  } finally {
    jest.useRealTimers();
    await act(async () => renderer.unmount());
  }
});

it("projects Select All as paint, preserves structural replacement, and clears the projection", async () => {
  const adapter = new NativeOverlayAdapter(snapshot([
    block("a", 0, "alpha amber"), block("image", 1, "![Synthetic](file:///synthetic.png)"),
    { ...block("code", 2, "```js\nconst sample = 1;\n```"), type: "codeBlock" }, block("b", 3, "bravo birch"),
  ]));
  const commands = React.createRef<MarkdownDocumentCommands>();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />);
  });
  try {
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(1);
    expect(renderer.root.findAll((node) => node.props.testID?.startsWith("markdown-block-selection-overlay-"))).toHaveLength(0);

    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json: "", dragging: false, revision: 1, clearedSelectAllVersion: 1 },
    }));
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(0);
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(2);
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json: "", dragging: false, revision: 2, clearedSelectAllVersion: 1 },
    }));
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(2);

    await act(async () => renderer.root.findByType(TextInput).props.onChangeText("quartz"));
    await flushPromises();
    expect(adapter.applyTransactions).toEqual([{ type: "replaceBlockRange", startBlockId: "a", endBlockId: "b", markdown: "quartz" }]);
    expect(nativeHost(renderer).props.selectAllPaintVersion).toBe(0);
  } finally {
    await act(async () => renderer.unmount());
  }
});

it("updates native selection offsets without rendering the document owner", async () => {
  const renderSpy = jest.spyOn(MarkdownDocumentView as unknown as { render: (...args: unknown[]) => unknown }, "render");
  const adapter = new NativeOverlayAdapter(snapshot([block("a", 0, "alpha"), block("b", 1, "bravo")]));
  const onCommandStateChange = jest.fn();
  const commands = React.createRef<MarkdownDocumentCommands>();
  let renderer!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" onCommandStateChange={onCommandStateChange} savePolicy={{ autosave: false }} />); });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "b", markdown: "bravo", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    expect(onCommandStateChange.mock.calls.at(-1)?.[0].canCommitAndBlur).toBe(true);
    const send = async (offset: number) => {
      const selection = {
        anchor: { blockId: "a", index: 0, offset: 1, beforeMarkdown: "a", afterMarkdown: "lpha" },
        focus: { blockId: "b", index: 1, offset, beforeMarkdown: "bravo".slice(0, offset), afterMarkdown: "bravo".slice(offset) },
        sameBlockMarkdown: "",
      };
      await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: JSON.stringify(selection), dragging: true, revision: offset + 1 } }));
    };
    await send(0);
    expect(onCommandStateChange.mock.calls.at(-1)?.[0].canCommitAndBlur).toBe(false);
    expect(commands.current!.commitAndBlurActiveBlock()).toBe(false);
    onCommandStateChange.mockClear();
    renderSpy.mockClear();
    for (const offset of [1, 2, 3, 4, 5]) await send(offset);
    expect(JSON.parse(nativeHost(renderer).props.textSelectionJson).focus.offset).toBe(5);
    expect(renderSpy).not.toHaveBeenCalled();
    expect(onCommandStateChange).not.toHaveBeenCalled();
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({ nativeEvent: { json: "", dragging: false, revision: 9 } }));
    expect(nativeHost(renderer).props.textSelectionJson).toBe("");
    expect(onCommandStateChange.mock.calls.at(-1)?.[0].canCommitAndBlur).toBe(true);
    expect(renderSpy).toHaveBeenCalled();
  } finally {
    if (renderer) await act(async () => renderer.unmount());
    renderSpy.mockRestore();
  }
});


describe("native editor handoff readiness", () => {
  it.each(["undo", "redo"] as const)("buffers keys until a pending %s has restored the editor", async (command) => {
    jest.useFakeTimers();
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "First")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => { renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        ref={commands} savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) }); });
      await flushPromises();
      await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
        blockId: "first", markdown: "First", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
      } }));
      await act(async () => editorInput(renderer).props.onChangeMarkdown("First edited"));
      await flushPromises();
      if (command === "redo") {
        await act(async () => commands.current!.undo());
        await flushPromises();
      }
      await act(async () => jest.runOnlyPendingTimers());
      let resolveTransaction!: () => void;
      adapter.pendingTransactionGate = new Promise<void>((resolve) => { resolveTransaction = resolve; });
      jest.mocked(MarkdownEditorHostCommands.beginKeyboardHandoff).mockClear();
      jest.mocked(MarkdownEditorHostCommands.cancelKeyboardHandoff).mockClear();
      await act(async () => commands.current![command]());
      await flushPromises();
      expect(MarkdownEditorHostCommands.beginKeyboardHandoff).toHaveBeenCalledTimes(1);
      expect(MarkdownEditorHostCommands.cancelKeyboardHandoff).not.toHaveBeenCalled();
      await act(async () => resolveTransaction());
      await flushPromises();
      await act(async () => jest.runOnlyPendingTimers());
      expect(MarkdownEditorHostCommands.cancelKeyboardHandoff).toHaveBeenCalledTimes(1);
      const restored = command === "redo" ? "First edited" : "First";
      expect(adapter.sourceMarkdown).toBe(restored);
      await act(async () => editorInput(renderer).props.onChangeMarkdown(`${restored} replayed`));
      await flushPromises();
      expect(adapter.sourceMarkdown).toBe(`${restored} replayed`);
    } finally {
      if (renderer) await act(async () => renderer.unmount());
      jest.useRealTimers();
    }
  });

  it.each(["empty", "failed"])("releases history keyboard buffering after %s undo", async (scenario) => {
    jest.useFakeTimers();
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "First")]));
    const commands = React.createRef<MarkdownDocumentCommands>();
    let renderer!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => { renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md"
        ref={commands} savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) }); });
      await flushPromises();
      if (scenario === "failed") {
        await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
          blockId: "first", markdown: "First", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
        } }));
        await act(async () => editorInput(renderer).props.onChangeMarkdown("First edited"));
        await flushPromises();
        jest.spyOn(adapter, "applyTransaction").mockRejectedValueOnce(new Error("history failed"));
      }
      jest.mocked(MarkdownEditorHostCommands.cancelKeyboardHandoff).mockClear();
      await act(async () => commands.current!.undo());
      await flushPromises();
      await act(async () => jest.runOnlyPendingTimers());
      expect(MarkdownEditorHostCommands.cancelKeyboardHandoff).toHaveBeenCalledTimes(1);
    } finally {
      if (renderer) await act(async () => renderer.unmount());
      jest.useRealTimers();
    }
  });

  it("releases the keyboard handoff when the split transaction fails", async () => {
    const adapter = new NativeOverlayAdapter(snapshot([block("first", 0, "First")]));
    const onError = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownDocument adapter={adapter} filename="test.md" onError={onError}
        savePolicy={{ autosave: false }} />, { createNodeMock: () => ({}) });
    });
    await flushPromises();
    await act(async () => nativeHost(renderer).props.onBeginEditing({ nativeEvent: {
      blockId: "first", markdown: "First", height: 25, rowHeight: 25, width: 640, x: 0, y: 0,
    } }));
    jest.spyOn(adapter, "applyTransaction").mockRejectedValueOnce(new Error("split failed"));
    jest.mocked(MarkdownEditorHostCommands.cancelKeyboardHandoff).mockClear();
    await act(async () => nativeHost(renderer).props.onEnterPressed({ nativeEvent: {
      blockId: "first", beforeMarkdown: "First", afterMarkdown: "",
    } }));
    await flushPromises();
    expect(MarkdownEditorHostCommands.cancelKeyboardHandoff).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "split failed" }));
    expect(adapter.sourceMarkdown).toBe("First");
    await act(async () => renderer.unmount());
  });

  it("releases queued keys only after the final focus and selection commands", async () => {
    jest.useFakeTimers();
    const inputRef = { current: null as any };
    const ready = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    const noop = { current: jest.fn() };
    await act(async () => {
      renderer = TestRenderer.create(<MarkdownRowEditorInput
        block={block("next", 0, "")} activeInputRef={inputRef}
        activationMode="programmatic" initialSelection={0} markdownStyle={defaultMarkdownStyle}
        onEditorReady={ready} onBlurRef={noop} onChangeMarkdownRef={noop} onChangeSelectionRef={noop}
        onSelectionDragOutsideRef={noop} onVerticalNavigationOutsideRef={noop}
      />);
    });
    expect(ready).not.toHaveBeenCalled();
    await act(async () => jest.runOnlyPendingTimers());
    expect(ready).toHaveBeenCalledWith("next");
    // The command must follow selection, otherwise replayed typing moves the caret
    // and the delayed selection effect moves it back again.
    expect(inputRef.current.focus.mock.invocationCallOrder.at(-1)).toBeLessThan(inputRef.current.setSelection.mock.invocationCallOrder.at(-1));
    expect(inputRef.current.setSelection.mock.invocationCallOrder.at(-1)).toBeLessThan(ready.mock.invocationCallOrder[0]);
    await act(async () => renderer.unmount());
    jest.useRealTimers();
  });
});

it("copies literal Select All Markdown through the exact host and rejects stale requests", async () => {
  const rows = ["quartz amber", "~~~js\n\tconst signal = 1;\n~~~", "![Synthetic](./sample.png)", "olive fern"];
  const adapter = new NativeOverlayAdapter(snapshot(rows.map((markdown, index) => block("row-" + index, index, markdown))), { metadataOnlySyncBlocks: true });
  const load = jest.spyOn(adapter, "getBlocks");
  const write = jest.mocked(MarkdownEditorHostCommands.writeSelectAllClipboard);
  write.mockClear();
  const commands = React.createRef<MarkdownDocumentCommands>();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<MarkdownDocument ref={commands} adapter={adapter} filename="test.md" savePolicy={{ autosave: false }} />, {
      createNodeMock: ({ props }) => (props as { onTextSelectionAction?: unknown }).onTextSelectionAction
        ? { owner: "primary-host" } : { focus: jest.fn() },
    });
  });
  try {
    await act(async () => commands.current!.selectAll());
    await flushPromises();
    load.mockClear();
    const copy = (version: string) => nativeHost(renderer).props.onTextSelectionAction({ nativeEvent: { action: "copySelectAll", text: version } });
    await act(async () => { copy("2"); });
    expect(load).not.toHaveBeenCalled();
    await act(async () => { copy("1"); });
    await flushPromises();
    expect(load).toHaveBeenCalledWith("test-document", 0, 4);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith({ owner: "primary-host" }, 1, rows.join("\n\n"));

    let release!: () => void;
    load.mockImplementationOnce(async (...args) => {
      await new Promise<void>((resolve) => { release = resolve; });
      return rows.slice(args[1], args[1] + args[2]).map((markdown, offset) => block("row-" + (args[1] + offset), args[1] + offset, markdown));
    });
    await act(async () => { copy("1"); });
    expect(release).toBeDefined();
    await act(async () => nativeHost(renderer).props.onTextSelectionChange({
      nativeEvent: { json: "", dragging: false, revision: 1, clearedSelectAllVersion: 1 },
    }));
    await act(async () => { release(); });
    await flushPromises();
    expect(write).toHaveBeenCalledTimes(1);
    expect(adapter.applyTransactions).toEqual([]);
  } finally {
    await act(async () => renderer.unmount());
  }
});

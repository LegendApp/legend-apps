import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { SourceDocumentEditor } from "../index";
import NativeSourceDocuments from "../NativeSourceDocuments";

jest.mock("../NativeSourceDocuments", () => ({ __esModule: true, default: {
  prepare: jest.fn(), snapshot: jest.fn(() => ""), cancel: jest.fn(),
} }));

jest.mock("@legend-apps/syntax-parser", () => ({
  ...jest.requireActual("../../../syntax-parser/src/grammarDownloads"), defaultSyntaxThemeName: "dark-plus",
}));
jest.mock("@legend-apps/design-system", () => ({ SelectControl: "SelectControl" }));
jest.mock("../SourceEditorHostNativeComponent", () => "SourceEditorHost");
jest.mock("../SourceEditorRowNativeComponent", () => "SourceEditorRow");
jest.mock("../useTreeGrammar", () => ({
  useTreeGrammar: (name: string) => ({ name, known: !!name, ready: true }),
  useEmbeddedGrammars: () => ({ revision: 0, languages: [], request: jest.fn() }),
}));
jest.mock("../GrammarProgressBanner", () => ({ GrammarProgressBanner: () => null }));
jest.mock("../SourceProgressBanner", () => ({ SourceProgressBanner: () => null }));
jest.mock("@legendapp/list/react-native", () => ({ LegendList: "LegendList", useRecyclingState: jest.fn() }));

describe("shared editor language selection", () => {
  let renderer: ReactTestRenderer;
  beforeEach(() => { jest.mocked(NativeSourceDocuments.snapshot).mockReset().mockReturnValue(""); });
  afterEach(async () => { await act(async () => renderer?.unmount()); });
  it("uses prepared exact heights before row mounting and rejects stale resize/edit batches", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/file.ts" />); });
    await act(async () => host().props.onReady({ nativeEvent: { lineCount: 3, firstId: 1, complete: true, error: "", sourcePrefix: "" } }));
    const list = () => renderer.root.findByType("LegendList" as never);
    await act(async () => list().props.onLayout({ nativeEvent: { layout: { width: 400 } } }));
    const source = list().props.dataSource;
    const key = () => list().props.renderItem({ item: source.getItem(0), index: 0 }).props.heightKey;
    const send = async (event: unknown) => act(async () => host().props.onLineHeights({ nativeEvent: { json: JSON.stringify(event) } }));
    const firstKey = key();
    expect(list().props.getFixedItemSize(source.getItem(0))).toBeUndefined();
    await send({ key: firstKey, revision: 0, rows: [["1", 0, 69], ["wrong-id", 1, 100]] });
    expect(list().props.getFixedItemSize(source.getItem(0))).toBe(69);
    expect(list().props.getFixedItemSize(source.getItem(1))).toBeUndefined();
    await act(async () => list().props.onLayout({ nativeEvent: { layout: { width: 800 } } }));
    await send({ key: firstKey, revision: 0, rows: [["1", 0, 69]] });
    expect(list().props.getFixedItemSize(source.getItem(0))).toBeUndefined();
    await send({ key: key(), revision: 0, rows: [["1", 0, 23]] });
    expect(list().props.getFixedItemSize(source.getItem(0))).toBe(23);
    await act(async () => host().props.onEdit({ nativeEvent: { json: JSON.stringify({
      startLine: 0, removedLineCount: 1, lines: [{ id: "1" }], revision: 1, lineCount: 3,
      offset: 0, removedLength: 0, insertedText: "more text",
    }) } }));
    await send({ key: key(), revision: 0, rows: [["1", 0, 23]] });
    expect(list().props.getFixedItemSize(source.getItem(0))).toBeUndefined();
    await send({ key: key(), revision: 1, rows: [["1", 0, 46]] });
    expect(list().props.getFixedItemSize(source.getItem(0))).toBe(46);
  });
  const host = () => renderer.root.findByType("SourceEditorHost" as never);
  const select = () => renderer.root.findByType("SelectControl" as never);
  it("forwards optional row appearance to the native host and updates it in place", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/sample.txt" />); });
    const originalHost = host();
    expect(host().props.rightAlignLineNumbers).toBeUndefined();
    expect(host().props.highlightActiveLine).toBeUndefined();
    await act(async () => renderer.update(<SourceDocumentEditor filePath="/sample.txt" rightAlignLineNumbers highlightActiveLine />));
    expect(host()).toBe(originalHost);
    expect(host().props.rightAlignLineNumbers).toBe(true);
    expect(host().props.highlightActiveLine).toBe(true);
    await act(async () => renderer.update(<SourceDocumentEditor filePath="/sample.txt" rightAlignLineNumbers highlightActiveLine={false} />));
    expect(host().props.highlightActiveLine).toBe(false);
  });
  it("mounts prepared rows in the first render and keeps them on native adoption", async () => {
    const metadata = { lineCount: 129, firstId: 1, complete: false, error: "", sourcePrefix: "#!/bin/bash\n" };
    jest.mocked(NativeSourceDocuments.snapshot).mockReturnValue(JSON.stringify(metadata));
    const commits = jest.fn();
    await act(async () => { renderer = create(<React.Profiler id="editor" onRender={commits}>
      <SourceDocumentEditor filePath="/script" preparedDocumentId="prepared" />
    </React.Profiler>); });
    const source = renderer.root.findByType("LegendList" as never).props.dataSource;
    expect(source.getLength()).toBe(129);
    expect(host().props.preparedDocumentId).toBe("prepared");
    expect(host().props.syntaxLanguage).toBe("bash");
    const initialCommits = commits.mock.calls.length;
    await act(async () => host().props.onReady({ nativeEvent: metadata }));
    expect(commits).toHaveBeenCalledTimes(initialCommits);
    expect(renderer.root.findByType("LegendList" as never).props.dataSource).toBe(source);
    await act(async () => host().props.onAppend({ nativeEvent: { complete: true, error: "", json: JSON.stringify({
      startLine: 128, retainedId: "129", firstId: 130, count: 10, revision: 1, lineCount: 139,
    }) } }));
    expect(source.getLength()).toBe(139);
    expect(source.getKey(138)).toBe("139");
  });
  it("uses the ready event when preparation is still pending", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/file.ts" preparedDocumentId="pending" />); });
    expect(renderer.root.findAllByType("LegendList" as never)).toHaveLength(0);
    expect(host().props.preparedDocumentId).toBe("pending");
    await act(async () => host().props.onReady({ nativeEvent: {
      lineCount: 2, firstId: 1, complete: true, error: "", sourcePrefix: "",
    } }));
    expect(renderer.root.findByType("LegendList" as never).props.dataSource.getLength()).toBe(2);
  });
  it("does not replace an in-memory draft with a prepared disk buffer", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/deck.mdx" initialSource="# Unsaved draft" preparedDocumentId="disk-token" />); });
    expect(NativeSourceDocuments.snapshot).not.toHaveBeenCalled();
    expect(host().props.preparedDocumentId).toBeUndefined();
    expect(host().props.initialSource).toBe("# Unsaved draft");
  });
  it("mounts the native host without a loading placeholder, then displays the ready document", async () => {
    const onLoad = jest.fn();
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/file.ts" showLanguageSelector={false} onLoad={onLoad} />); });
    const originalHost = host();
    expect(renderer.toJSON()).toMatchObject({ type: "SourceEditorHost", children: null });
    expect(onLoad).not.toHaveBeenCalled();
    await act(async () => host().props.onReady({ nativeEvent: {
      lineCount: 200, firstId: 1, complete: true, error: "", sourcePrefix: "",
    } }));
    expect(host()).toBe(originalHost);
    expect(renderer.root.findByType("LegendList" as never).props.dataSource.getLength()).toBe(200);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });
  it("still displays file-loading errors instead of leaving an unexplained blank editor", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/missing.ts" showLanguageSelector={false} />); });
    await act(async () => host().props.onReady({ nativeEvent: {
      lineCount: 0, firstId: 1, complete: true, error: "File not found", sourcePrefix: "",
    } }));
    expect(renderer.root.findByType("Text" as never).props.children).toBe("File not found");
    expect(renderer.root.findAllByType("LegendList" as never)).toHaveLength(0);
  });
  it("overlays the language selector without reserving space below the list", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/file.ts" />); });
    await act(async () => host().props.onReady({ nativeEvent: {
      lineCount: 200, firstId: 1, complete: true, error: "", sourcePrefix: "",
    } }));
    const overlay = select().parent!;
    expect(overlay.props.className.split(" ")).toEqual(expect.arrayContaining(["absolute", "bottom-1", "right-10"]));
    expect(overlay.props.pointerEvents).toBe("box-none");
    expect(renderer.root.findByType("LegendList" as never).props.style).toEqual({ flex: 1 });
    await act(async () => renderer.update(<SourceDocumentEditor filePath="/file.ts" showLanguageSelector={false} />));
    expect(renderer.root.findAllByType("SelectControl" as never)).toHaveLength(0);
    expect(renderer.root.findByType("LegendList" as never).props.style).toEqual({ flex: 1 });
  });
  it("uses the bounded prefix for extensionless files and preserves the loaded buffer on override", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/build" />); });
    const originalHost = host();
    expect(host().props.syntaxLanguage).toBe("");
    await act(async () => host().props.onReady({ nativeEvent: {
      lineCount: 20, firstId: 1, complete: true, error: "", sourcePrefix: "#!/usr/bin/env fish\n",
    } }));
    expect(host().props.syntaxLanguage).toBe("fish");
    const list = renderer.root.findByType("LegendList" as never);
    const source = list.props.dataSource;
    await act(async () => select().props.onChange("python"));
    expect(host()).toBe(originalHost);
    expect(host().props.syntaxLanguage).toBe("python");
    expect(renderer.root.findByType("LegendList" as never).props.dataSource).toBe(source);
    await act(async () => select().props.onChange(""));
    expect(host().props.syntaxHighlightingEnabled).toBe(false);
    await act(async () => select().props.onChange("auto"));
    expect(host().props.syntaxLanguage).toBe("fish");
  });
  it("allows overriding an explicit MDX preference without replacing its initial source", async () => {
    await act(async () => { renderer = create(<SourceDocumentEditor filePath="/deck.mdx" language="mdx" initialSource="# Deck" />); });
    const originalHost = host();
    expect(host().props.syntaxLanguage).toBe("mdx");
    await act(async () => select().props.onChange("markdown"));
    expect(host()).toBe(originalHost);
    expect(host().props.initialSource).toBe("# Deck");
    expect(host().props.syntaxLanguage).toBe("markdown");
    expect(select().props.options.some((option: { value: string }) => option.value === "markdown-inline")).toBe(false);
  });
});

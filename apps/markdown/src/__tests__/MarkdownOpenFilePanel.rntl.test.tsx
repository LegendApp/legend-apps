import { act, fireEvent, render } from "@testing-library/react-native";
import { useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import React from "react";
import { addRecentMarkdownFile, markdownAppMetadata$ } from "../appMetadata";
import { MarkdownSearchAllFiles, MarkdownSearchProvider, MarkdownSearchSidebar } from "../MarkdownSearchAllFiles";
import { MarkdownOpenFilePanel } from "../MarkdownOpenFilePanel";

const mockTree: Record<string, string | null> = {
  "/notes": null,
  "/notes/todo.md": "",
  "/notes/image.png": "",
  "/notes/archive": null,
  "/notes/archive/old.md": "",
  "/work": null,
  "/work/todo.md": "",
};
let mockHeld: ((value: { name: string; path: string }[]) => void) | null = null;

jest.mock("@legendapp/spark/files", () => ({
  list: jest.fn(async (directory: string) => {
    const entries = Object.keys(mockTree)
      .filter(path => path.startsWith(`${directory}/`) && !path.slice(directory.length + 1).includes("/"))
      .map(path => ({ name: path.slice(directory.length + 1), path }));
    return directory === "/held" ? new Promise(resolve => { mockHeld = resolve; }) : entries;
  }),
  // These tests drive the list and stat path that hosts without listEntries use.
  listEntries: jest.fn(async () => { throw Object.assign(new Error("Unsupported"), { code: "E_UNSUPPORTED_PLATFORM" }); }),
  readText: jest.fn(async () => ""),
  stat: jest.fn(async (path: string) => ({ type: mockTree[path] === null ? "directory" : "file" })),
}));
const mockFocus = jest.fn();
const mockScrollTo = jest.fn();
let mockScrollLayout: ((event: object) => void) | undefined;
// The search field is focused through its ref once the panel mounts, and the results scroll through theirs.
jest.mock("@legendapp/spark/ui", () => {
  const React = require("react");
  return {
    TextInput: React.forwardRef((props: object, ref: React.Ref<unknown>) => {
      React.useImperativeHandle(ref, () => ({ focus: mockFocus }));
      return React.createElement("TextInput", props);
    }),
  };
});
jest.mock("react-native", () => {
  const React = require("react");
  const actual = jest.requireActual("react-native");
  return {
    ...actual,
    ScrollView: React.forwardRef((props: { onLayout?: (event: object) => void }, ref: React.Ref<unknown>) => {
      React.useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
      mockScrollLayout = props.onLayout;
      return React.createElement(actual.View, props);
    }),
  };
});
jest.mock("@legendapp/spark/shortcuts/commands", () => ({ ...jest.requireActual("@legendapp/spark/shortcuts/commands"), createHotkeyRouter: jest.fn(() => ({})), useRoutedHotkeys: jest.fn() }));
jest.mock("@legend-apps/storage", () => ({
  createObservableFile: ({ initialValue }: { initialValue: unknown }) => jest.requireActual("@legendapp/state").observable(initialValue),
}));

const handlers = () => jest.mocked(useRoutedHotkeys).mock.calls.at(-1)![0].handlers as Record<string, () => void>;
const rows = (view: Awaited<ReturnType<typeof render>>) => view.queryAllByLabelText(/./).filter(node => node.props.accessibilityRole === "menuitem")
  .map(node => `${node.props.accessibilityLabel}${node.props.accessibilityState.selected ? "*" : ""}`);

describe("MarkdownOpenFilePanel", () => {
  const props = { onBrowse: jest.fn(), onDismiss: jest.fn(), onError: jest.fn(), onOpen: jest.fn(), windowId: "w" };
  beforeEach(() => {
    jest.clearAllMocks();
    markdownAppMetadata$.recentFiles.set([]);
    for (const path of ["/notes/archive/old.md", "/gone/x.md", "/work/todo.md"]) addRecentMarkdownFile(path);
  });

  it("lists recent files of every folder, searches all of them, and opens by keyboard", async () => {
    const view = await render(<MarkdownOpenFilePanel {...props} folders={["/notes", "/work"]} />);
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    expect(mockFocus).toHaveBeenCalledTimes(1);
    expect(rows(view)).toEqual(["todo.md, work*", "old.md, notes/archive"]);

    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "todo"));
    expect(rows(view)).toEqual(["todo.md, work*", "todo.md, notes"]);
    await act(async () => handlers().next());
    await act(async () => handlers().next());
    expect(rows(view)).toEqual(["todo.md, work", "todo.md, notes*"]);
    await act(async () => handlers().open());
    expect(props.onOpen).toHaveBeenCalledWith("/notes/todo.md");

    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "image"));
    expect(rows(view)).toEqual([]);
    expect(view.getByText("No matching files")).toBeTruthy();
    await act(async () => handlers().open());
    expect(props.onOpen).toHaveBeenCalledTimes(1);

    await act(async () => handlers().dismiss());
    expect(props.onDismiss).toHaveBeenCalledTimes(1);
    await act(async () => fireEvent.press(view.getByText("Browse…")));
    expect(props.onBrowse).toHaveBeenCalledTimes(1);
    expect(props.onOpen).toHaveBeenCalledTimes(1);
    await view.unmount();
  });

  it("keeps the keyboard's row inside the results as laid out", async () => {
    const view = await render(<MarkdownOpenFilePanel {...props} folders={["/notes", "/work"]} />);
    await act(async () => mockScrollLayout!({ nativeEvent: { layout: { height: 56 } } }));
    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "md"));
    await act(async () => handlers().next());
    expect(mockScrollTo).not.toHaveBeenCalled();
    await act(async () => handlers().next());
    expect(mockScrollTo).toHaveBeenLastCalledWith({ animated: false, y: 28 });
    await view.unmount();
  });

  it("reranks as recents arrive and keeps the file selected by keyboard", async () => {
    mockTree["/held"] = null;
    addRecentMarkdownFile("/held/Note A.md");
    const view = await render(<MarkdownOpenFilePanel {...props} folders={["/held"]} />);

    await act(async () => {
      addRecentMarkdownFile("/held/Note B.md");
      mockHeld!([
        { name: "Note A.md", path: "/held/Note A.md" },
        { name: "Note B.md", path: "/held/Note B.md" },
        { name: "Note C.md", path: "/held/Note C.md" },
      ]);
    });
    expect(rows(view)).toEqual(["Note B.md, held*", "Note A.md, held"]);

    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "note"));
    await act(async () => addRecentMarkdownFile("/held/Note A.md"));
    expect(rows(view)).toEqual(["Note A.md, held*", "Note B.md, held", "Note C.md, held"]);

    await act(async () => handlers().next());
    expect(rows(view)).toEqual(["Note A.md, held", "Note B.md, held*", "Note C.md, held"]);
    await act(async () => addRecentMarkdownFile("/held/Note C.md"));
    expect(rows(view)).toEqual(["Note C.md, held", "Note A.md, held", "Note B.md, held*"]);
    await act(async () => handlers().open());
    expect(props.onOpen).toHaveBeenCalledWith("/held/Note B.md");
    await act(async () => handlers().previous());
    expect(rows(view)).toEqual(["Note C.md, held", "Note A.md, held*", "Note B.md, held"]);

    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "Note "));
    expect(rows(view)).toEqual(["Note C.md, held*", "Note A.md, held", "Note B.md, held"]);
    await view.unmount();
  });

  it.each(["next", "previous"])("waits for %s to choose a row after a recent selection disappears", async direction => {
    const names = Array.from({ length: 11 }, (_, index) => `Note ${String(index).padStart(2, "0")}.md`);
    const files = names.map(name => ({ name, path: `/held/${name}` }));
    mockTree["/held"] = null;
    const view = await render(<MarkdownOpenFilePanel {...props} folders={["/held"]} />);
    await act(async () => {
      for (const file of files.slice(0, 10)) addRecentMarkdownFile(file.path);
      mockHeld!(files);
    });
    await act(async () => mockScrollLayout!({ nativeEvent: { layout: { height: 56 } } }));
    for (let index = 0; index < 9; index++) await act(async () => handlers().next());
    expect(rows(view)).toEqual(names.slice(1, 10).reverse().map(name => `${name}, held`).concat("Note 00.md, held*"));
    mockScrollTo.mockClear();

    await act(async () => addRecentMarkdownFile(files[10].path));
    await act(async () => handlers().open());
    expect(props.onOpen).not.toHaveBeenCalled();
    expect(rows(view)).toEqual(names.slice(1).reverse().map(name => `${name}, held`));
    expect(mockScrollTo).not.toHaveBeenCalled();

    await act(async () => handlers()[direction]());
    expect(rows(view)[0]).toBe("Note 10.md, held*");
    await act(async () => handlers().open());
    expect(props.onOpen).toHaveBeenCalledTimes(1);
    expect(props.onOpen).toHaveBeenLastCalledWith(files[10].path);

    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "note 00"));
    expect(rows(view)).toEqual(["Note 00.md, held*"]);
    await act(async () => handlers().open());
    expect(props.onOpen).toHaveBeenLastCalledWith(files[0].path);
    await view.unmount();
  });

  it("ignores a listing that finishes after the folders change", async () => {
    mockTree["/held"] = null;
    const view = await render(<MarkdownOpenFilePanel {...props} folders={["/held"]} />);
    await view.rerender(<MarkdownOpenFilePanel {...props} folders={["/notes"]} />);
    await act(async () => {});
    await act(async () => fireEvent.changeText(view.getByLabelText("Search Markdown files"), "md"));
    expect(rows(view)).toEqual(["old.md, notes/archive*", "todo.md, notes"]);
    await act(async () => mockHeld!([{ name: "late.md", path: "/held/late.md" }]));
    expect(rows(view)).toEqual(["old.md, notes/archive*", "todo.md, notes"]);
    await view.unmount();
  });
});

const mockCreate = require("@legendapp/spark/fff").FileFinder.create as jest.Mock;

it("scopes content matches to workspace Markdown, ignores superseded results and closes each finder", async () => {
  const onOpen = jest.fn();
  let finish!: (page: unknown) => void;
  const oldPage = new Promise(resolve => { finish = resolve; });
  const hit = { relativePath: "note.md", byteOffset: 5, col: 5, lineContent: "🦀 cat", lineNumber: 3 };
  const close = jest.fn(async () => {});
  const cancelSearches = jest.fn();
  const multiGrep = jest.fn(async ({ patterns, cursor }) => {
    if (patterns[0] === "old") return oldPage;
    if (!cursor) return { items: [{ ...hit, relativePath: "../outside.md" }, { ...hit, relativePath: "other.txt" }], nextCursor: 2 };
    return { items: [hit] };
  });
  mockCreate.mockResolvedValue({ close, cancelSearches, multiGrep, waitForIndexReady: async () => true });
  const onPin = jest.fn();
  const view = await render(<MarkdownSearchProvider folders={["/notes", "/work"]} onError={jest.fn()}><MarkdownSearchAllFiles onPin={onPin} onOpen={onOpen}
    onDismiss={jest.fn()} onError={jest.fn()} windowId="w" /></MarkdownSearchProvider>);
  const change = async (text: string) => {
    await act(async () => fireEvent.changeText(view.getByLabelText("Search All Files"), text));
    await act(() => new Promise(resolve => setTimeout(resolve, 130)));
  };
  expect(view.queryByText(/Search Markdown file contents/)).toBeNull();
  expect(view.queryByLabelText("Search actions")).toBeNull();
  await change("old");
  expect(multiGrep).toHaveBeenCalledTimes(2);
  expect(view.queryByLabelText("Open in sidebar")).toBeNull();
  // The loading message is shorter than a match when results first arrive.
  await act(async () => mockScrollLayout!({ nativeEvent: { layout: { height: 36 } } }));
  mockScrollTo.mockClear();
  await change("cat");
  expect(mockScrollTo).not.toHaveBeenCalled();
  await act(async () => mockScrollLayout!({ nativeEvent: { layout: { height: 92 } } }));
  await act(async () => finish({ items: [{ ...hit, relativePath: "stale.md" }] }));
  expect(rows(view)).toEqual(["notes/note.md:3, 🦀 cat*", "work/note.md:3, 🦀 cat"]);
  await act(async () => handlers().next());
  await act(async () => handlers().open());
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ path: "/work/note.md", sourceByte: 10, query: "cat" }));
  await fireEvent.press(view.getByLabelText("Open"));
  await fireEvent.press(view.getByLabelText("Open in sidebar"));
  expect(onOpen).toHaveBeenCalledTimes(2);
  expect(onPin).toHaveBeenLastCalledWith(onOpen.mock.calls[0][0]);
  expect(cancelSearches).toHaveBeenCalledTimes(2);
  await view.unmount();
  expect(close).toHaveBeenCalledTimes(2);
});

it("pins the highlighted match without searching again and keeps grouped results open across visits", async () => {
  const onOpen = jest.fn();
  const close = jest.fn(async () => {});
  const multiGrep = jest.fn(async () => ({
    items: ["one.md", "two.md", "two.md"].map((relativePath, i) => ({
      relativePath, lineNumber: i + 1, byteOffset: i * 10, col: 0, lineContent: "cat " + i,
    })),
  }));
  mockCreate.mockResolvedValue({ close, cancelSearches: jest.fn(), multiGrep, waitForIndexReady: async () => true });
  const folders = ["/notes"];
  const props = { onOpen, onDismiss: jest.fn(), onError: jest.fn(), windowId: "w" };
  function Search() {
    const [pin, setPin] = React.useState<string>();
    return (
      <MarkdownSearchProvider folders={folders} onError={props.onError}>
        {pin
          ? <MarkdownSearchSidebar {...props} focus={0} onFocusChange={jest.fn()} initialSelection={pin} titleBarHeight={40} />
          : <MarkdownSearchAllFiles {...props} onPin={match => setPin(match?.key)} />}
      </MarkdownSearchProvider>
    );
  }
  const view = await render(<Search />);
  await act(async () => fireEvent.changeText(view.getByLabelText("Search All Files"), "cat"));
  await act(() => new Promise(resolve => setTimeout(resolve, 130)));
  await act(async () => handlers().next());
  expect(view.getByLabelText("Search All Files").props.variant).toBe("search");
  await act(async () => handlers().pin());
  expect(view.getByLabelText("Search All Files").props).toMatchObject({ variant: "search", value: "cat" });
  expect(view.getByLabelText("two.md:2, cat 1").props.accessibilityState.selected).toBe(true);
  await act(async () => fireEvent.press(view.getByLabelText("two.md:2, cat 1")));
  await act(async () => fireEvent.press(view.getByLabelText("two.md:3, cat 2")));
  expect(onOpen.mock.calls.map(([match]) => match.sourceByte)).toEqual([10, 20]);
  await act(async () => fireEvent.press(view.getByLabelText("two.md, 2 matches")));
  expect(view.queryByLabelText("two.md:3, cat 2")).toBeNull();
  expect(view.getByLabelText("one.md:1, cat 0")).toBeTruthy();
  expect(multiGrep).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  await view.unmount();
  expect(close).toHaveBeenCalledTimes(1);
});

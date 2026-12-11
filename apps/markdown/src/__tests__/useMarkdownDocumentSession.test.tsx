import { stat } from "@legendapp/spark/files";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import React, { useEffect, useRef } from "react";
import { Text } from "react-native";
import { useValue } from "@legendapp/state/react";
import { openFileDialog, saveFileDialog } from "@legendapp/spark/dialogs";
import type { MarkdownDocumentAdapter, MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { MarkdownDocumentBacking } from "../../../../packages/markdown-document/src/MarkdownDocumentBacking";
import { markdownFileTypes } from "../appConstants";
import { MarkdownDocumentTitle } from "../MarkdownDocumentTitle";
import { removeMarkdownDraft } from "../markdownDrafts";
import { createMarkdownCommentStore, markdownComments } from "../markdownComments";
import { registerMarkdownFileRenameHandler } from "../markdownEditorActions";
import { markdownCommentsPluginId, markdownDocumentChatPluginId, markdownEditorialReviewPluginId, markdownSuggestedEditsPluginId } from "../markdownPluginHost";
import { setMarkdownPluginEnabled } from "../markdownSettings";
import { markdownStorage } from "../markdownStorage";
import { noteRecentDocument } from "@legendapp/spark/app/documents";
import { confirmDirtyDocumentTransition } from "../confirmDirtyDocumentTransition";
import { useMarkdownDocumentSession, type MarkdownDocumentSessionOptions, type MarkdownDocumentSessionState$ } from "../useMarkdownDocumentSession";

const mockOpenFileDialog = openFileDialog as jest.MockedFunction<typeof openFileDialog>;
const mockConfirmDirtyDocumentTransition = confirmDirtyDocumentTransition as jest.MockedFunction<typeof confirmDirtyDocumentTransition>;

jest.mock("@legendapp/spark/dialogs", () => ({
  openFileDialog: jest.fn(),
  saveFileDialog: jest.fn(),
}));

jest.mock("@legend-apps/markdown-document", () => ({
  nativeMarkdownDocumentAdapter: { resolveFilePath: (path: string) => path.replace(/^\/alias/, "") },
  isMarkdownFileConflictError: (error: unknown) => String(error).includes("MARKDOWN_FILE_CONFLICT:"),
}));

jest.mock("../confirmDirtyDocumentTransition", () => ({
  confirmDirtyDocumentTransition: jest.fn(),
}));

jest.mock("@legendapp/spark/app/documents", () => ({
  ...jest.requireActual("@legendapp/spark/app/documents"),
  noteRecentDocument: jest.fn(),
}));

jest.mock("../markdownDrafts", () => ({
  isMarkdownDraft: (path: string) => path.startsWith("/test-drafts/"),
  removeMarkdownDraft: jest.fn(),
}));

jest.mock("../markdownStorage", () => ({ markdownStorage: { list: jest.fn(), read: jest.fn(), write: jest.fn() } }));

jest.mock("@legendapp/spark/files", () => ({ stat: jest.fn(async () => ({ type: "file" })) }));

const defaultOptions = { onOpenFile: jest.fn(), onOpenFolder: jest.fn(async () => {}), onFileSavedAs: jest.fn(), windowId: "markdown-editor" };

function SessionHarness({ onState }: { onState: (state$: MarkdownDocumentSessionState$) => void }) {
  const session = useMarkdownDocumentSession(defaultOptions);
  const lastError = useValue(session.sessionState$.lastError);
  const didOpenRef = useRef(false);

  useEffect(() => {
    if (!didOpenRef.current) {
      didOpenRef.current = true;
      onState(session.sessionState$);
      void session.openMarkdownDialog();
    }
  }, [onState, session]);

  return <Text>{lastError}</Text>;
}

type MarkdownDocumentSession = ReturnType<typeof useMarkdownDocumentSession>;

function SessionApiHarness({ onSession, options, showTitle }: {
  onSession: (session: MarkdownDocumentSession) => void;
  options?: MarkdownDocumentSessionOptions;
  showTitle?: boolean;
}) {
  const session = useMarkdownDocumentSession(options ?? defaultOptions);
  const filename = useValue(() => showTitle ? session.sessionState$.filename.get() : null);

  useEffect(() => {
    onSession(session);
  }, [onSession, session]);

  return filename ? <MarkdownDocumentTitle key={filename} filename={filename} foregroundColor="#000" dangerColor="#f00" session={session} inScrollContent /> : null;
}

async function openRenameSession(filename: string, showTitle?: boolean) {
  const renameFile = jest.fn();
  const adapter: MarkdownDocumentAdapter = {
    load: async path => ({
      blockCount: 0, documentId: path, filename: path, initialBlocks: [], sourceSize: 0,
      timing: { documentMs: 0, parseMs: 0, readMs: 0 },
    }),
    close: async () => {},
    getBlock: async () => { throw new Error("The test document has no blocks."); },
    getBlocks: async () => [],
    renameFile,
    save: async () => {},
    saveAs: async () => {},
  };
  let session!: MarkdownDocumentSession;
  const view = await render(<SessionApiHarness onSession={next => { session = next; }} showTitle={showTitle} />);
  const backing = MarkdownDocumentBacking.acquire(adapter, filename, true);
  const release = backing.retain();
  const connection = {
    onLoad: jest.fn(), onFileRenamed: (path: string) => session.handleDocumentRenamed(path),
    onTransaction: jest.fn(), onError: jest.fn(), flushDraft: async () => {}, getDraft: () => undefined,
  };
  const disconnect = backing.connect(connection);
  await waitFor(() => expect(backing.state$.peek().status).toBe("loaded"));
  session.openSelectedFile(filename);
  session.handleDocumentLoaded();
  session.documentCommandsRef.current = {
    renameFile: (basename, prepare, persist) => backing.renameFile(basename, connection, backing.filename, prepare, persist),
  } as MarkdownDocumentCommands;
  return {
    session, renameFile, view,
    async close() {
      disconnect();
      release();
      await view.unmount();
    },
  };
}

describe("useMarkdownDocumentSession", () => {
  beforeEach(() => {
    mockOpenFileDialog.mockReset();
    (saveFileDialog as jest.Mock).mockReset();
    mockConfirmDirtyDocumentTransition.mockReset();
    jest.mocked(removeMarkdownDraft).mockClear();
    jest.mocked(noteRecentDocument).mockClear();
    defaultOptions.onOpenFile.mockClear();
    jest.mocked(markdownStorage.list).mockReset().mockReturnValue([]);
    jest.mocked(markdownStorage.read).mockReset();
    jest.mocked(markdownStorage.write).mockReset();
    Object.assign(markdownComments, createMarkdownCommentStore(markdownStorage));
  });

  it("shows rename recovery on the remounted title and retries on Enter without moving the file", async () => {
    const from = "/notes/original.md";
    const to = "/notes/renamed.md";
    const thread = {
      id: 1, passage: { blockIndex: 0, sourceHash: "fixture", markdown: "quote", renderedText: "quote", start: 0, end: 5, quote: "quote" },
      comment: "Original thread", replies: [], resolved: false,
    };
    let durable = '{"nextId":';
    jest.mocked(markdownStorage.read).mockImplementation(() => durable);
    const write = jest.mocked(markdownStorage.write).mockImplementation((_path, value) => { durable = value as string; });
    const opened = await openRenameSession(from, true);
    try {
      const input = () => opened.view.getByLabelText("Document filename");
      await fireEvent.changeText(input(), "renamed");
      await fireEvent(input(), "submitEditing");
      await waitFor(() => expect(input().props.value).toBe("renamed"));
      expect(opened.view.getByRole("alert").props.children).toMatch(/press Enter.*before quitting/);
      expect(write).not.toHaveBeenCalled();

      await fireEvent(input(), "focus");
      await fireEvent(input(), "submitEditing");
      expect(opened.view.getByRole("alert")).toBeTruthy();
      expect(write).not.toHaveBeenCalled();
      durable = JSON.stringify({ nextId: 2, byFilename: { [from]: [thread] } });

      await fireEvent(input(), "submitEditing");
      expect(opened.view.queryByRole("alert")).toBeNull();
      expect(opened.renameFile.mock.calls).toEqual([[from, to, from]]);
      expect(write).toHaveBeenCalledTimes(1);
      const reopened = createMarkdownCommentStore(markdownStorage);
      reopened.load();
      expect(reopened.threads(from)).toEqual([]);
      expect(reopened.threads(to)).toEqual([thread]);
    } finally {
      await opened.close();
    }
  });

  it.each([
    ["truncated", '{"nextId":'],
    ["invalid", '{"nextId":2,"byFilename":{"/notes/original.md":[null]}}'],
    ["unreadable", "Unreadable fixture bytes"],
  ])("renames with writing plugins off when the comment sidecar is %s", async (problem, oldBytes) => {
    for (const id of [markdownCommentsPluginId, markdownDocumentChatPluginId, markdownEditorialReviewPluginId, markdownSuggestedEditsPluginId]) {
      setMarkdownPluginEnabled(id, false);
    }
    const from = "/notes/original.md";
    const intermediate = "/notes/intermediate.md";
    const to = "/notes/renamed.md";
    let durable = oldBytes;
    const read = jest.mocked(markdownStorage.read);
    read.mockImplementation(() => problem === "unreadable" ? undefined : durable);
    jest.mocked(markdownStorage.list).mockReturnValue([{ name: "markdown-comments.json", uri: "/support/markdown-comments.json", isDirectory: false }]);
    const write = jest.mocked(markdownStorage.write).mockImplementation((_path, value) => { durable = value as string; });
    const original = await openRenameSession(from);
    try {
      await expect(original.session.renameCurrentDocument("intermediate")).rejects.toThrow("Renamed the file");
      await expect(original.session.renameCurrentDocument("renamed")).rejects.toThrow("Renamed the file");
      expect(original.renameFile.mock.calls).toEqual([[from, intermediate, from], [from, to, intermediate]]);
      expect(original.session.sessionState$.filename.peek()).toBe(to);
      expect(durable).toBe(oldBytes);
      expect(write).not.toHaveBeenCalled();

      const replacement = await openRenameSession(intermediate);
      try {
        await replacement.session.renameCurrentDocument("intermediate");
        expect(write).not.toHaveBeenCalled();
        const thread = {
          id: 1, passage: { blockIndex: 0, sourceHash: "fixture", markdown: "quote", renderedText: "quote", start: 0, end: 5, quote: "quote" },
          comment: "Original thread", replies: [], resolved: false,
        };
        durable = JSON.stringify({ nextId: 2, byFilename: { [from]: [thread] } });
        read.mockImplementation(() => durable);
        markdownComments.load();
        expect(markdownComments.threads(from)).toEqual([]);
        expect(markdownComments.threads(replacement.session.sessionState$.filename.peek()!)).toEqual([]);
        expect(markdownComments.threads(to)).toEqual([thread]);
        await original.session.renameCurrentDocument("renamed");
        expect(original.renameFile).toHaveBeenCalledTimes(2);
        expect(write).toHaveBeenCalledTimes(1);
        const reopened = createMarkdownCommentStore(markdownStorage);
        reopened.load();
        expect(reopened.threads(from)).toEqual([]);
        expect(reopened.threads(intermediate)).toEqual([]);
        expect(reopened.threads(to)).toEqual([thread]);
      } finally {
        await replacement.close();
      }
    } finally {
      await original.close();
    }
  });

  it.each([true, false])("recovers a failed comment write during a shared rename (can restore: %s)", async canRestore => {
    const folder = canRestore ? "/restore" : "/retain";
    const from = folder + "/original.md";
    const to = folder + "/renamed.md";
    const alias = (path: string) => "/alias" + path;
    let diskFilename = from;
    const renameFile = jest.fn((_id: string, destination: string) => {
      if (destination === from && !canRestore) throw new Error("The old filename is occupied.");
      diskFilename = destination;
    });
    const adapter: MarkdownDocumentAdapter = {
      load: async filename => ({
        blockCount: 0, documentId: from, filename, initialBlocks: [], sourceSize: 0,
        timing: { documentMs: 0, parseMs: 0, readMs: 0 },
      }),
      close: async () => {},
      getBlock: async () => { throw new Error("The test document has no blocks."); },
      getBlocks: async () => [],
      renameFile,
      resolveFilePath: path => path.replace(/^\/alias/, ""),
      save: async () => {},
      saveAs: async () => {},
    };
    let durable: string | undefined;
    jest.mocked(markdownStorage.read).mockImplementation(() => durable);
    const storageWrite = jest.mocked(markdownStorage.write);
    storageWrite.mockImplementation((_path, value) => { durable = value as string; });
    const passage = { blockIndex: 0, sourceHash: "fixture", markdown: "quote", renderedText: "quote", start: 0, end: 5, quote: "quote" };
    markdownComments.add(from, passage, "Source thread");
    markdownComments.add(to, passage, "Previous destination thread");
    const source = markdownComments.threads(from)[0]!;
    const previous = markdownComments.threads(to)[0]!;
    const before = durable;
    const backing = MarkdownDocumentBacking.acquire(adapter, alias(from), true);
    const release = backing.retain();
    let session!: MarkdownDocumentSession;
    const view = await render(<SessionApiHarness onSession={next => { session = next; }} />);
    const peer = jest.fn();
    const connection = {
      onLoad: jest.fn(), onFileRenamed: (path: string) => session.handleDocumentRenamed(alias(path)),
      onTransaction: jest.fn(), onError: jest.fn(), flushDraft: async () => {}, getDraft: () => undefined,
    };
    const disconnect = backing.connect(connection);
    const disconnectPeer = backing.connect({ ...connection, onFileRenamed: peer });
    const finishWorkspace = jest.fn();
    const unregister = registerMarkdownFileRenameHandler(() => finishWorkspace);
    try {
      await waitFor(() => expect(backing.state$.peek().status).toBe("loaded"));
      session.openSelectedFile(alias(from));
      session.handleDocumentLoaded();
      session.documentCommandsRef.current = {
        renameFile: (basename, prepare, persist) => backing.renameFile(basename, connection, alias(backing.filename), prepare, persist),
      } as MarkdownDocumentCommands;

      storageWrite.mockImplementationOnce(() => {
        expect(diskFilename).toBe(to);
        throw new Error("Could not write comment storage.");
      });
      await expect(session.renameCurrentDocument("renamed")).rejects.toThrow("Could not write comment storage.");
      expect(renameFile.mock.calls.map(([, destination]) => destination)).toEqual([to, from]);
      expect(durable).toBe(before);
      expect(diskFilename).toBe(canRestore ? from : to);
      expect(session.sessionState$.filename.peek()).toBe(alias(diskFilename));
      expect(session.sessionState$.watchedFilename.peek()).toBe(alias(diskFilename));
      expect(peer).toHaveBeenCalledTimes(canRestore ? 0 : 1);
      expect(finishWorkspace).toHaveBeenCalledTimes(canRestore ? 0 : 1);
      expect(markdownComments.threads(from)).toEqual(canRestore ? [source] : []);
      expect(markdownComments.threads(to)).toEqual(canRestore ? [previous] : [source]);

      if (!canRestore) {
        const other = await openRenameSession(folder + "/other.md");
        try {
          storageWrite.mockImplementation(() => { throw new Error("Could not write comment storage."); });
          const failedWrites = storageWrite.mock.calls.length;
          await other.session.renameCurrentDocument("other-renamed");
          expect(other.session.sessionState$.filename.peek()).toBe(folder + "/other-renamed.md");
          expect(other.renameFile).toHaveBeenCalledTimes(1);
          expect(storageWrite).toHaveBeenCalledTimes(failedWrites);
          await expect(session.renameCurrentDocument("renamed")).rejects.toThrow("before quitting");
          expect(renameFile).toHaveBeenCalledTimes(2);
          expect(durable).toBe(before);
        } finally {
          await other.close();
          storageWrite.mockImplementation((_path, value) => { durable = value as string; });
        }
      }

      await session.renameCurrentDocument("renamed");
      expect(renameFile.mock.calls.map(([, destination]) => destination)).toEqual(canRestore ? [to, from, to] : [to, from]);
      expect(diskFilename).toBe(to);
      expect(backing.filename).toBe(to);
      expect(MarkdownDocumentBacking.acquire(adapter, alias(to), true)).toBe(backing);
      expect(session.sessionState$.filename.peek()).toBe(alias(to));
      expect(session.sessionState$.watchedFilename.peek()).toBe(alias(to));
      expect(peer).toHaveBeenCalledTimes(1);
      expect(peer).toHaveBeenCalledWith(to);
      expect(finishWorkspace).toHaveBeenCalledTimes(canRestore ? 1 : 2);
      expect(markdownComments.threads(from)).toEqual([]);
      expect(markdownComments.threads(to)).toEqual([source]);

      const reopened = createMarkdownCommentStore(markdownStorage);
      const reloaded = reopened.load();
      expect(reopened.threads(from)).toEqual([]);
      expect(reopened.threads(to)).toEqual([source]);
      expect(reloaded.archived?.filter(entry => entry.filename === to)).toEqual([{ filename: to, threads: [previous] }]);
    } finally {
      unregister();
      disconnectPeer();
      disconnect();
      release();
      await view.unmount();
      storageWrite.mockReset();
    }
  });

  it("filters the open dialog to Markdown files and attaches it to its window", async () => {
    mockOpenFileDialog.mockResolvedValue({ canceled: true });

    await render(<SessionHarness onState={() => undefined} />);

    await waitFor(() => {
      expect(mockOpenFileDialog).toHaveBeenCalledWith({
        filters: [{ extensions: markdownFileTypes }],
        macos: { mixedSelection: true },
        selection: "files",
        windowId: "markdown-editor",
      });
    });
  });

  it("routes a selected directory with a Markdown extension as a folder", async () => {
    jest.mocked(stat).mockResolvedValueOnce({ type: "directory", modifiedAt: 0, size: 0 });
    mockOpenFileDialog.mockResolvedValue({ canceled: false, paths: ["/tmp/notes.md"] });

    await render(<SessionHarness onState={() => undefined} />);
    await waitFor(() => expect(defaultOptions.onOpenFolder).toHaveBeenCalledWith("/tmp/notes.md", "markdown-editor"));
  });

  it("reports unsupported files if the dialog returns a non-Markdown path", async () => {
    let state$: MarkdownDocumentSessionState$ | undefined;
    mockOpenFileDialog.mockResolvedValue({ canceled: false, paths: ["/tmp/notes.txt"] });

    const view = await render(<SessionHarness onState={(nextState$) => {
      state$ = nextState$;
    }} />);

    await view.findByText("Choose a Markdown file (.md, .markdown, .mdown, .mkd, .mdx) or folder.");
    expect(state$?.lastError.peek()).toBe("Choose a Markdown file (.md, .markdown, .mdown, .mkd, .mdx) or folder.");
  });

  it("autosaves a dirty file-backed document before quit without prompting", async () => {
    let session: MarkdownDocumentSession | undefined;
    const save = jest.fn(async () => undefined);
    render(<SessionApiHarness onSession={(nextSession) => {
      session = nextSession;
    }} />);

    await waitFor(() => {
      expect(session).toBeDefined();
    });
    session!.documentCommandsRef.current = { save } as unknown as MarkdownDocumentCommands;
    await act(async () => {
      session!.sessionState$.assign({
        documentSource: "file",
        filename: "/tmp/notes.md",
        isDirty: true,
      });
    });

    await expect(session!.prepareCurrentDocumentForClose({
      autosaveEnabled: true,
      reason: "quit",
    })).resolves.toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(mockConfirmDirtyDocumentTransition).not.toHaveBeenCalled();
  });

  it("prompts before quitting a dirty document when autosave is disabled", async () => {
    let session: MarkdownDocumentSession | undefined;
    const save = jest.fn(async () => undefined);
    mockConfirmDirtyDocumentTransition.mockResolvedValue("save");
    render(<SessionApiHarness onSession={(nextSession) => {
      session = nextSession;
    }} />);

    await waitFor(() => {
      expect(session).toBeDefined();
    });
    session!.documentCommandsRef.current = { save } as unknown as MarkdownDocumentCommands;
    await act(async () => {
      session!.sessionState$.assign({
        documentSource: "file",
        filename: "/tmp/notes.md",
        isDirty: true,
      });
    });

    await expect(session!.prepareCurrentDocumentForClose({
      autosaveEnabled: false,
      reason: "quit",
    })).resolves.toBe(true);
    expect(mockConfirmDirtyDocumentTransition).toHaveBeenCalledWith({
      filename: "notes.md",
      reason: "quit",
    });
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("keeps the session and conflict when Save local separately is canceled or uses the original path", async () => {
    let session!: MarkdownDocumentSession;
    const saveAs = jest.fn(async () => {});
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    session.sessionState$.assign({ documentSource: "file", filename: "/tmp/notes.md", isDirty: true, conflict: "changed" });
    const dialog = saveFileDialog as jest.MockedFunction<typeof saveFileDialog>;
    dialog.mockResolvedValueOnce({ canceled: true }).mockResolvedValueOnce({ canceled: false, path: "/tmp/notes.md" });
    expect(await session.saveCurrentDocumentAs(true)).toBe(false);
    expect(await session.saveCurrentDocumentAs(true)).toBe(false);
    expect(saveAs).not.toHaveBeenCalled();
    expect(session.sessionState$.conflict.peek()).toBe("changed");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    dialog.mockResolvedValueOnce({ canceled: false, path: "/tmp/notes copy.md" });
    expect(await session.saveCurrentDocumentAs(true)).toBe(true);
    expect(saveAs).toHaveBeenCalledWith("/tmp/notes copy.md", true);
    expect(session.sessionState$.filename.peek()).toBe("/tmp/notes copy.md");
    expect(session.sessionState$.conflict.peek()).toBeNull();
    await view.unmount();
  });

  it("reports opened files and Save As renames so window tabs can follow", async () => {
    let session!: MarkdownDocumentSession;
    const options = { ...defaultOptions, onOpenFile: jest.fn(), onFileSavedAs: jest.fn() };
    const saveAs = jest.fn(async () => {});
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} options={options} />);
    mockOpenFileDialog.mockResolvedValueOnce({ canceled: false, paths: ["/tmp/notes.md"] });
    await act(async () => session.openMarkdownDialog());
    expect(options.onOpenFile).toHaveBeenCalledWith("/tmp/notes.md");
    await act(async () => session.openSelectedFile("/tmp/notes.md"));
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    (saveFileDialog as jest.Mock).mockResolvedValueOnce({ canceled: false, path: "/tmp/renamed.md" });
    await act(async () => { await session.saveCurrentDocumentAs(); });
    expect(options.onFileSavedAs).toHaveBeenCalledWith("/tmp/notes.md", "/tmp/renamed.md");
    await view.unmount();
  });

  it("prompts before closing a deleted clean document instead of losing its only remaining buffer", async () => {
    let session!: MarkdownDocumentSession;
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    session.sessionState$.assign({ documentSource: "file", filename: "/tmp/notes.md", isDirty: false, conflict: "missing" });
    mockConfirmDirtyDocumentTransition.mockResolvedValue("cancel");
    expect(await session.prepareCurrentDocumentForClose({ autosaveEnabled: true })).toBe(false);
    expect(mockConfirmDirtyDocumentTransition).toHaveBeenCalled();
    await view.unmount();
  });

  it("allows editor commands to refresh while the Save As dialog is open", async () => {
    let session!: MarkdownDocumentSession;
    let resolveDialog!: (result: import("@legendapp/spark/dialogs").SaveFileDialogResult) => void;
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    const saveAs = jest.fn(async () => {});
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    session.sessionState$.filename.set("/tmp/notes.md");
    (saveFileDialog as jest.Mock).mockImplementationOnce(() => new Promise((resolve) => { resolveDialog = resolve; }));
    const save = session.saveCurrentDocumentAs(true);
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    resolveDialog({ canceled: false, path: "/tmp/copy.md" });
    expect(await save).toBe(true);
    expect(saveAs).toHaveBeenCalledWith("/tmp/copy.md", true);
    await view.unmount();
  });

  it("does not save a newly opened document into a stale Save As dialog's destination", async () => {
    let session!: MarkdownDocumentSession;
    let resolveDialog!: (result: import("@legendapp/spark/dialogs").SaveFileDialogResult) => void;
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    const saveAs = jest.fn(async () => {});
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    session.sessionState$.filename.set("/tmp/first.md");
    (saveFileDialog as jest.Mock).mockImplementationOnce(() => new Promise((resolve) => { resolveDialog = resolve; }));
    const save = session.saveCurrentDocumentAs(true);
    session.openSelectedFile("/tmp/second.md");
    resolveDialog({ canceled: false, path: "/tmp/copy.md" });
    expect(await save).toBe(false);
    expect(saveAs).not.toHaveBeenCalled();
    await view.unmount();
  });

  it.each([false, true])("uses the renamed source when Save As resolves (choose source: %s)", async chooseSource => {
    let session!: MarkdownDocumentSession;
    let resolveDialog!: (result: import("@legendapp/spark/dialogs").SaveFileDialogResult) => void;
    const onFileSavedAs = jest.fn();
    const options = { ...defaultOptions, onFileSavedAs };
    const view = await render(<SessionApiHarness onSession={value => { session = value; }} options={options} />);
    const saveAs = jest.fn(async () => {});
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    session.openSelectedFile("/tmp/first.md");
    jest.mocked(saveFileDialog).mockImplementationOnce(() => new Promise(resolve => { resolveDialog = resolve; }));
    const saving = session.saveCurrentDocumentAs(true);
    session.handleDocumentRenamed("/tmp/renamed.md");
    const destination = chooseSource ? "/tmp/renamed.md" : "/tmp/copy.md";
    resolveDialog({ canceled: false, path: destination });
    expect(await saving).toBe(!chooseSource);
    if (chooseSource) {
      expect(saveAs).not.toHaveBeenCalled();
      expect(session.sessionState$.lastError.peek()).toMatch("Choose a different filename");
    } else {
      expect(saveAs).toHaveBeenCalledWith("/tmp/copy.md", true);
      expect(onFileSavedAs).toHaveBeenCalledWith("/tmp/renamed.md", "/tmp/copy.md");
    }
    await view.unmount();
  });

  it.each([false, true])("ignores a stale Save As write completion (failure=%s)", async (fail) => {
    let session!: MarkdownDocumentSession;
    let finish!: () => void;
    const view = await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    session.openSelectedFile("/tmp/first.md");
    const saveAs = jest.fn(() => new Promise<void>((resolve, reject) => {
      finish = () => fail ? reject(new Error("Old write failed")) : resolve();
    }));
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    (saveFileDialog as jest.Mock).mockResolvedValue({ canceled: false, path: "/tmp/copy.md" });
    const saving = session.saveCurrentDocumentAs();
    await waitFor(() => expect(saveAs).toHaveBeenCalled());
    session.openSelectedFile("/tmp/second.md");
    session.setIsDirty(true);
    finish();
    expect(await saving).toBe(false);
    expect(session.sessionState$.filename.peek()).toBe("/tmp/second.md");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    expect(session.sessionState$.lastError.peek()).toBeNull();
    await view.unmount();
  });

  async function openSession() {
    let session!: MarkdownDocumentSession;
    await render(<SessionApiHarness onSession={(value) => { session = value; }} />);
    session.openSelectedFile("/tmp/original.md");
    session.setIsDirty(true);
    return session;
  }

  it("skips a shared close prompt only while another view survives or the group approved it", async () => {
    const session = await openSession();
    const document = {};
    const view = {};
    const other = {};
    const group = { views: new Set([view, other]), approvedDocuments: new Map<object, () => boolean>() };
    session.documentCommandsRef.current = {
      getCloseState: () => ({ document, view, views: group.views, isUnchanged: () => true }),
    } as unknown as MarkdownDocumentCommands;

    const close = (options = {}) => session.prepareCurrentDocumentForClose({ autosaveEnabled: false, ...options });
    expect(await close()).toBe(true);
    expect(mockConfirmDirtyDocumentTransition).not.toHaveBeenCalled();

    mockConfirmDirtyDocumentTransition.mockResolvedValueOnce("cancel").mockResolvedValueOnce("discard");
    expect(await close({ group })).toBe(false);
    expect(group.approvedDocuments.size).toBe(0);
    expect(await close({ group })).toBe(true);
    expect(await close({ group })).toBe(true);
    expect(mockConfirmDirtyDocumentTransition).toHaveBeenCalledTimes(2);
  });

  it.each(["discard", "save"] as const)("tracks the document version that Delete approves after %s", async action => {
    const session = await openSession();
    const document = {}, view = {};
    let version = 0;
    const save = jest.fn(async () => {
      version++;
      session.setIsDirty(false);
    });
    session.documentCommandsRef.current = {
      getCloseState: () => {
        const expected = version;
        return { document, view, views: [view], isUnchanged: () => version === expected };
      },
      save,
    } as unknown as MarkdownDocumentCommands;
    const file = { verify: jest.fn(async (_phase: string) => "original"), saveGuard: () => ({ expectedIdentity: "original", onSaved: jest.fn() }) };
    const group = { views: new Set([view]), approvedDocuments: new Map<object, () => boolean>(), file };
    mockConfirmDirtyDocumentTransition.mockResolvedValueOnce(action);
    const run = () => session.prepareCurrentDocumentForClose({ autosaveEnabled: false, reason: "delete", group });

    expect(await run()).toBe(true);
    expect(group.approvedDocuments.get(document)?.()).toBe(true);
    version++;
    expect(await run()).toBe(true);
    expect(group.approvedDocuments.get(document)?.()).toBe(false);
    expect(mockConfirmDirtyDocumentTransition).toHaveBeenCalledTimes(1);
    expect(file.verify.mock.calls).toEqual(action === "save" ? [["check"], ["afterSave"]] : []);
  });

  it.each(["close", "quit"] as const)("preserves unsaved work when %s is canceled", async (transition) => {
    const session = await openSession();
    const save = jest.fn(async () => {});
    session.documentCommandsRef.current = { save } as unknown as MarkdownDocumentCommands;
    mockConfirmDirtyDocumentTransition.mockResolvedValue("cancel");
    mockOpenFileDialog.mockResolvedValue({ canceled: false, paths: ["/tmp/next.md"] });
    expect(await session.prepareCurrentDocumentForClose({ autosaveEnabled: false, reason: transition })).toBe(false);
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it.each(["close", "quit"] as const)("blocks %s when saving fails and allows retry", async (transition) => {
    const session = await openSession();
    const save = jest.fn().mockRejectedValueOnce(new Error("Disk full")).mockResolvedValue(undefined);
    session.documentCommandsRef.current = { save } as unknown as MarkdownDocumentCommands;
    mockConfirmDirtyDocumentTransition.mockResolvedValue("save");
    mockOpenFileDialog.mockResolvedValue({ canceled: false, paths: ["/tmp/next.md"] });
    const run = () => session.prepareCurrentDocumentForClose({ autosaveEnabled: false, reason: transition });
    await run();
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    expect(session.sessionState$.lastError.peek()).toBe("Disk full");
    const retryResult = await run();
    expect(retryResult).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it.each(["changed", "missing"] as const)("never silently autosaves over a %s conflict on close", async (conflict) => {
    const session = await openSession();
    session.setConflict(conflict);
    const save = jest.fn(async () => {});
    session.documentCommandsRef.current = { save } as unknown as MarkdownDocumentCommands;
    mockConfirmDirtyDocumentTransition.mockResolvedValue("cancel");
    expect(await session.prepareCurrentDocumentForClose({ autosaveEnabled: true })).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(session.sessionState$.conflict.peek()).toBe(conflict);
    expect(session.sessionState$.isDirty.peek()).toBe(true);
  });

  it("retains the original document after Save As fails, then completes a successful retry", async () => {
    const session = await openSession();
    const saveAs = jest.fn().mockRejectedValueOnce(new Error("Permission denied")).mockResolvedValue(undefined);
    session.documentCommandsRef.current = { saveAs } as unknown as MarkdownDocumentCommands;
    (saveFileDialog as jest.Mock).mockResolvedValue({ canceled: false, path: "/tmp/copy.md" });
    expect(await session.saveCurrentDocumentAs()).toBe(false);
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    expect(await session.saveCurrentDocumentAs()).toBe(true);
    expect(session.sessionState$.filename.peek()).toBe("/tmp/copy.md");
    expect(session.sessionState$.isDirty.peek()).toBe(false);
    expect(session.sessionState$.lastError.peek()).toBeNull();
  });

  it("keeps a draft on cancel and write failure, then renames and removes it after first save", async () => {
    const session = await openSession();
    const draft = "/test-drafts/Untitled.md";
    session.openSelectedFile(draft);
    session.handleDocumentLoaded();
    session.setIsDirty(true);
    const save = jest.fn();
    const saveAs = jest.fn().mockRejectedValueOnce(new Error("Disk full")).mockResolvedValueOnce(undefined);
    session.documentCommandsRef.current = { save, saveAs } as unknown as MarkdownDocumentCommands;
    jest.mocked(saveFileDialog)
      .mockResolvedValueOnce({ canceled: true })
      .mockResolvedValue({ canceled: false, path: "/tmp/new.md" });

    expect(noteRecentDocument).not.toHaveBeenCalled();
    expect(await session.saveCurrentDocument()).toBe(false);
    expect(await session.saveCurrentDocument()).toBe(false);
    expect(session.sessionState$.filename.peek()).toBe(draft);
    expect(session.sessionState$.documentSource.peek()).toBe("draft");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    expect(removeMarkdownDraft).not.toHaveBeenCalled();

    expect(await session.saveCurrentDocument()).toBe(true);
    expect(saveFileDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultName: "Untitled.md", defaultPath: undefined }));
    expect(saveAs).toHaveBeenLastCalledWith("/tmp/new.md");
    expect(save).not.toHaveBeenCalled();
    expect(defaultOptions.onFileSavedAs).toHaveBeenLastCalledWith(draft, "/tmp/new.md");
    expect(removeMarkdownDraft).toHaveBeenCalledTimes(1);
    expect(removeMarkdownDraft).toHaveBeenCalledWith(draft);
    expect(noteRecentDocument).toHaveBeenCalledWith("/tmp/new.md");
  });

  it("prevents duplicate open dialogs while one is pending and recovers after a dialog error", async () => {
    const session = await openSession();
    let rejectDialog!: (error: Error) => void;
    mockOpenFileDialog.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectDialog = reject; }));
    const pending = session.openMarkdownDialog();
    await session.openMarkdownDialog();
    expect(mockOpenFileDialog).toHaveBeenCalledTimes(1);
    rejectDialog(new Error("Dialog unavailable"));
    await pending;
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
    mockOpenFileDialog.mockResolvedValue({ canceled: false, paths: ["/tmp/retry.md"] });
    mockConfirmDirtyDocumentTransition.mockResolvedValue("discard");
    await session.openMarkdownDialog();
    expect(defaultOptions.onOpenFile).toHaveBeenCalledWith("/tmp/retry.md");
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
  });

  it("keeps conflict state after overwrite failure and uses disk only for an existing file", async () => {
    const session = await openSession();
    session.setConflict("changed");
    const reload = jest.fn(), overwrite = jest.fn().mockRejectedValueOnce(new Error("Read only"));
    session.documentCommandsRef.current = { reload, overwrite } as unknown as MarkdownDocumentCommands;
    await session.overwriteWithLocal();
    expect(session.sessionState$.lastError.peek()).toBe("Read only");
    expect(session.sessionState$.conflict.peek()).toBe("changed");
    expect(session.sessionState$.isDirty.peek()).toBe(true);
    session.useDiskVersion();
    expect(reload).toHaveBeenCalledTimes(1);
    session.setConflict("missing");
    session.useDiskVersion();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("keeps a file load error on its own tab until recovery", async () => {
    const session = await openSession();
    session.handleDocumentLoadError(new Error("File disappeared"));
    expect(session.sessionState$.filename.peek()).toBe("/tmp/original.md");
    expect(session.sessionState$.lastError.peek()).toBe("File disappeared");
    session.openSelectedFile("/tmp/recovered.md");
    session.handleDocumentLoaded();
    expect(session.sessionState$.lastError.peek()).toBeNull();
  });

});

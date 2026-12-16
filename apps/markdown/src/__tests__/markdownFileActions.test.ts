import { nativeMarkdownDocumentAdapter, type MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { renameMarkdownFilePath } from "@legend-apps/markdown-parser";
import { showPrompt } from "@legendapp/spark/dialogs";
import { copy, revealInFileManager, stat, trash } from "@legendapp/spark/files";
import { markdownComments } from "../markdownComments";
import { registerMarkdownFileRenameHandler } from "../markdownEditorActions";
import { dropMarkdownFiles, registerMarkdownFileActionWindow, prepareMarkdownFileAction, type PrepareMarkdownTabForClose } from "../markdownFileActions";
import type { FileAction } from "@legend-apps/workspace";
import type { MarkdownCloseGroup } from "../useMarkdownDocumentSession";

jest.mock("@legend-apps/markdown-document", () => ({
  nativeMarkdownDocumentAdapter: { resolveFilePath: jest.fn() },
}));
jest.mock("@legendapp/spark/dialogs", () => ({ showPrompt: jest.fn() }));
jest.mock("@legendapp/spark/files", () => ({
  copy: jest.fn(), revealInFileManager: jest.fn(), stat: jest.fn(), trash: jest.fn(),
}));
jest.mock("../markdownComments", () => ({ markdownComments: { rename: jest.fn(), retryRename: jest.fn() } }));
jest.mock("../appMetadata", () => ({ removeRecentMarkdownFile: jest.fn() }));
jest.mock("@legend-apps/workspace", () => ({
  createDocumentWindowRegistry: () => ({}),
}));

const path = "/docs/Clicked.MD";
const alias = "/alias/Clicked.MD";
const other = "/docs/Active.md";
const destination = "/docs/Renamed.MD";
const statFile = { type: "file" as const, size: 12, modifiedAt: 10, identity: "original" };
const cleanups: (() => void)[] = [];

async function runMarkdownFileAction(action: FileAction, path: string, windowId: string) {
  const actOnFile = await prepareMarkdownFileAction(path, windowId);
  await actOnFile(action);
}

function fileWindow(paths: string[], tabs: Record<string, PrepareMarkdownTabForClose> = {}) {
  const remove = jest.fn();
  cleanups.push(registerMarkdownFileActionWindow({
    paths: () => paths,
    refreshSidebar: jest.fn(),
    tabs: paths => paths.flatMap(path => tabs[path] ? [{ path, key: tabs[path], editor: tabs[path] }] : []),
    remove,
  }));
  return remove;
}

function editor(view: object, document = {}) {
  const renameFile = jest.fn<ReturnType<MarkdownDocumentCommands["renameFile"]>, Parameters<MarkdownDocumentCommands["renameFile"]>>();
  const isUnchanged = jest.fn(() => true);
  const commands = { renameFile, getCloseState: () => ({ view, document, views: new Set([view]), isUnchanged }) };
  const prepare = jest.fn<Promise<string | null>, ["close" | "quit" | "delete", MarkdownCloseGroup?]>()
    .mockImplementation(async (_reason, group) => {
      if (group && !group.approvedDocuments.has(document)) group.approvedDocuments.set(document, isUnchanged);
      return path;
    });
  return { commands: () => commands as unknown as MarkdownDocumentCommands, isDirty: () => false, prepare, renameFile, isUnchanged };
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(stat).mockResolvedValue(statFile);
  jest.mocked(nativeMarkdownDocumentAdapter.resolveFilePath!).mockImplementation(file => file.replace(/^\/alias\//, "/docs/"));
  jest.mocked(showPrompt).mockResolvedValue({ canceled: false, value: "Renamed" });
});

afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

it("reveals the clicked path, preserving its spelling and parent", async () => {
  fileWindow([other, alias]);
  await runMarkdownFileAction("reveal", alias, "clicked-window");
  expect(revealInFileManager).toHaveBeenCalledWith(alias);
  expect(stat).toHaveBeenCalledTimes(1);
});

it("preserves the extension and reconciles tabs only after an exclusive rename succeeds", async () => {
  const finish = jest.fn();
  const prepare = jest.fn(() => finish);
  cleanups.push(registerMarkdownFileRenameHandler(prepare));
  fileWindow([other, path]);
  jest.mocked(renameMarkdownFilePath).mockImplementationOnce(() => {
    expect(prepare).toHaveBeenCalledWith(path, destination);
    expect(finish).not.toHaveBeenCalled();
  });
  await runMarkdownFileAction("rename", path, "clicked-window");
  expect(showPrompt).toHaveBeenCalledWith(expect.objectContaining({ defaultValue: "Clicked", windowId: "clicked-window" }));
  expect(renameMarkdownFilePath).toHaveBeenCalledWith(path, destination, "original");
  expect(markdownComments.rename).toHaveBeenCalledWith(path, destination, expect.any(Function));
  expect(finish).toHaveBeenCalledTimes(1);
});

it("keeps the unopened file at its original path when comment persistence rolls back the rename", async () => {
  const finish = jest.fn();
  cleanups.push(registerMarkdownFileRenameHandler(() => finish));
  jest.mocked(markdownComments.rename).mockImplementationOnce((_from, _to, restore) => {
    restore();
    throw new Error("Comment storage is read-only");
  });
  await expect(runMarkdownFileAction("rename", path, "clicked-window")).rejects.toThrow("read-only");
  expect(jest.mocked(renameMarkdownFilePath).mock.calls).toEqual([
    [path, destination, "original"],
    [destination, path, "original"],
  ]);
  expect(finish).not.toHaveBeenCalled();
});

it("retries comment persistence when the existing name is submitted again", async () => {
  jest.mocked(showPrompt).mockResolvedValueOnce({ canceled: false, value: "Clicked" });
  await runMarkdownFileAction("rename", path, "clicked-window");
  expect(markdownComments.retryRename).toHaveBeenCalledWith(path);
  expect(renameMarkdownFilePath).not.toHaveBeenCalled();
});

it("renames open and closed files and accepts the existing name without touching comments in production", async () => {
  const globals = globalThis as typeof globalThis & { __DEV__: boolean };
  const previous = globals.__DEV__;
  globals.__DEV__ = false;
  try {
    jest.mocked(showPrompt).mockResolvedValueOnce({ canceled: false, value: "Clicked" });
    await runMarkdownFileAction("rename", path, "clicked-window");
    expect(renameMarkdownFilePath).not.toHaveBeenCalled();

    const finish = jest.fn();
    cleanups.push(registerMarkdownFileRenameHandler(() => finish));
    await runMarkdownFileAction("rename", path, "clicked-window");
    expect(renameMarkdownFilePath).toHaveBeenCalledWith(path, destination, "original");
    expect(finish).toHaveBeenCalledTimes(1);

    const open = editor({});
    fileWindow([alias], { [alias]: open });
    await runMarkdownFileAction("rename", path, "clicked-window");
    expect(open.renameFile).toHaveBeenCalledWith("Renamed.MD", expect.any(Function), undefined, { path, identity: "original", destination });
    expect(renameMarkdownFilePath).toHaveBeenCalledTimes(1);
    expect(markdownComments.rename).not.toHaveBeenCalled();
    expect(markdownComments.retryRename).not.toHaveBeenCalled();
  } finally {
    globals.__DEV__ = previous;
  }
});

it("renames the spelling of an unopened file on a case-insensitive volume", async () => {
  const caseChanged = "/docs/CLICKED.MD";
  jest.mocked(showPrompt).mockResolvedValue({ canceled: false, value: "CLICKED" });
  const adapter = nativeMarkdownDocumentAdapter;
  jest.mocked(adapter.resolveFilePath!).mockImplementation(file => file === caseChanged ? path : file);
  const refreshSidebar = jest.fn();
  cleanups.push(registerMarkdownFileActionWindow({ paths: () => [], tabs: () => [], refreshSidebar, remove: jest.fn() }));
  await runMarkdownFileAction("rename", path, "clicked-window");
  expect(renameMarkdownFilePath).toHaveBeenCalledWith(path, caseChanged, "original");
  expect(refreshSidebar).toHaveBeenCalledTimes(1);
});

it("uses the live backing in another pane when the clicked file already has an open copy", async () => {
  const open = editor({});
  fileWindow([other, path]);
  fileWindow([alias], { [alias]: open });
  await runMarkdownFileAction("rename", path, "clicked-window");
  expect(open.renameFile).toHaveBeenCalledWith("Renamed.MD", expect.any(Function), markdownComments.rename, { path, identity: "original", destination });
  expect(renameMarkdownFilePath).not.toHaveBeenCalled();
});

it("skips canceled rename and refuses a stale source or already open destination", async () => {
  jest.mocked(showPrompt).mockResolvedValueOnce({ canceled: true });
  await runMarkdownFileAction("rename", path, "clicked-window");
  jest.mocked(stat).mockResolvedValueOnce(statFile).mockResolvedValueOnce({ ...statFile, modifiedAt: 13 });
  await expect(runMarkdownFileAction("rename", path, "clicked-window")).rejects.toThrow("file changed");
  fileWindow(["/alias/Renamed.MD"]);
  await expect(runMarkdownFileAction("rename", path, "clicked-window")).rejects.toThrow("filename is open");
  expect(renameMarkdownFilePath).not.toHaveBeenCalled();
});

it("keeps open copies until Trash succeeds and deduplicates the close group across windows", async () => {
  const document = {};
  const leftView = {}, rightView = {};
  const left = editor(leftView, document), right = editor(rightView, document);
  const removeLeft = fileWindow([path, other], { [path]: left });
  const removeRight = fileWindow([alias], { [alias]: right });
  jest.mocked(trash).mockRejectedValueOnce(new Error("Trash denied"));
  await expect(runMarkdownFileAction("delete", path, "clicked-window")).rejects.toThrow("Trash denied");
  expect(removeLeft).not.toHaveBeenCalled();
  expect(removeRight).not.toHaveBeenCalled();
  left.prepare.mockResolvedValueOnce(null);
  await runMarkdownFileAction("delete", path, "clicked-window");
  expect(trash).toHaveBeenCalledTimes(1);
  await runMarkdownFileAction("delete", path, "clicked-window");
  const group = left.prepare.mock.lastCall?.[1];
  expect(group?.views).toEqual(new Set([leftView, rightView]));
  expect(right.prepare).toHaveBeenLastCalledWith("delete", group);
  expect(trash).toHaveBeenLastCalledWith(path, { expectedIdentity: "original" });
  expect(removeLeft).toHaveBeenCalledWith([path]);
  expect(removeRight).toHaveBeenCalledWith([alias]);
});

it("stops Delete when the selected file changes while dirty edits are being resolved", async () => {
  const item = editor({});
  const remove = fileWindow([path], { [path]: item });
  jest.mocked(stat).mockResolvedValueOnce(statFile).mockResolvedValueOnce({ ...statFile, size: 90 });
  await expect(runMarkdownFileAction("delete", path, "clicked-window")).rejects.toThrow("file changed");
  expect(trash).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it.each(["rename", "delete"] as const)("rejects a same-metadata replacement while the file menu is open for %s", async action => {
  const act = await prepareMarkdownFileAction(path, "clicked-window");
  jest.mocked(stat).mockResolvedValue({ ...statFile, identity: "replacement" });

  await expect(act(action)).rejects.toThrow("file changed");

  expect(renameMarkdownFilePath).not.toHaveBeenCalled();
  expect(trash).not.toHaveBeenCalled();
});

it.each(["saved", "replacement"] as const)("only carries forward the identity produced by Save, seeing %s", async currentIdentity => {
  const open = editor({});
  fileWindow([path], { [path]: open });
  open.prepare.mockImplementationOnce(async (_reason, group) => {
    await group!.file!.verify("check");
    const save = group!.file!.saveGuard();
    expect(save.expectedIdentity).toBe("original");
    save.onSaved("saved");
    jest.mocked(stat).mockResolvedValue({ ...statFile, identity: currentIdentity, modifiedAt: 20 });
    await group!.file!.verify("afterSave");
    group!.approvedDocuments.set(open.commands().getCloseState()!.document, open.isUnchanged);
    return path;
  });

  const action = runMarkdownFileAction("delete", path, "clicked-window");
  if (currentIdentity === "saved") {
    await action;
    expect(trash).toHaveBeenCalledWith(path, { expectedIdentity: "saved" });
  } else {
    await expect(action).rejects.toThrow("file changed");
    expect(trash).not.toHaveBeenCalled();
  }
});

it("keeps an occurrence opened while native Trash is pending", async () => {
  const original = editor({});
  const newcomer = editor({});
  const paths = [path];
  const tabs = { [path]: original };
  const remove = fileWindow(paths, tabs);
  jest.mocked(trash).mockImplementationOnce(async () => { tabs[path] = newcomer; });

  await expect(runMarkdownFileAction("delete", path, "clicked-window")).rejects.toThrow("moved to Trash");

  expect(original.prepare).toHaveBeenCalledTimes(1);
  expect(newcomer.prepare).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});


it("keeps a checked editor that changes during Trash and closes an unaffected occurrence", async () => {
  const changed = editor({});
  const unchanged = editor({});
  const keep = fileWindow([path], { [path]: changed });
  const close = fileWindow([alias], { [alias]: unchanged });
  jest.mocked(trash).mockImplementationOnce(async () => { changed.isUnchanged.mockReturnValue(false); });

  await expect(runMarkdownFileAction("delete", path, "clicked-window")).rejects.toThrow("moved to Trash");

  expect(keep).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledWith([alias]);
});

it("stops before Trash if a layout occurrence is added during the close checks", async () => {
  const original = editor({});
  const tabs = { [path]: original };
  const remove = fileWindow([path], tabs);
  original.prepare.mockImplementationOnce(async (_reason, group) => {
    await Promise.resolve();
    group?.approvedDocuments.set(original.commands().getCloseState()!.document, original.isUnchanged);
    tabs[path] = editor({});
    return path;
  });

  await expect(runMarkdownFileAction("delete", path, "clicked-window")).rejects.toThrow("changed while Delete was pending");

  expect(trash).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it("moves an open note through its backing and copies the disk file without retargeting it", async () => {
  const open = editor({});
  fileWindow([path], { [path]: open });
  await dropMarkdownFiles([path], "/archive", true);
  expect(copy).toHaveBeenCalledWith(path, "/archive/Clicked.MD");
  expect(open.renameFile).not.toHaveBeenCalled();
  await dropMarkdownFiles([path], "/archive", false);
  expect(open.renameFile).toHaveBeenCalledWith("Clicked.MD", expect.any(Function), expect.anything(),
    { path, identity: "original", destination: "/archive/Clicked.MD" });
});

it("ignores moves to the same folder and leaves the source alone on a destination collision", async () => {
  await dropMarkdownFiles([path], "/docs", false);
  expect(renameMarkdownFilePath).not.toHaveBeenCalled();
  jest.mocked(renameMarkdownFilePath).mockImplementationOnce(() => { throw new Error("already exists"); });
  await expect(dropMarkdownFiles([path], "/archive", false)).rejects.toThrow("already exists");
  expect(trash).not.toHaveBeenCalled();
});

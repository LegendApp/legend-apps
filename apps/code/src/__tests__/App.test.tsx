import React from "react";
import { act, create } from "react-test-renderer";
import { useDocumentAppController } from "@legendapp/spark/app/documents";
import { App } from "../App";
import { focusCodeViewerWindow, openCodeViewerWindow } from "../codeWindows";
import { codeViewerWindows, dispatchCodeViewerMenu, requestCodeViewerFile } from "../codeViewerRequests";
import { openFileDialog } from "@legendapp/spark/dialogs";
import { isDocumentWindowFocused, useFocusedDocumentWindowId } from "@legend-apps/workspace";

jest.mock("@legendapp/spark/dialogs", () => ({ openFileDialog: jest.fn() }));

jest.mock("@legendapp/spark/app/documents", () => ({
  getFilename: (path: string) => path.split("/").pop(),
  useDocumentAppController: jest.fn(() => ({ status: "loading" })),
}));
jest.mock("@legend-apps/syntax-parser", () => ({ getSyntaxLanguageForPath: jest.fn() }));
jest.mock("../codeWindows", () => ({ registerCodeWindows: jest.fn(), openCodeViewerWindow: jest.fn(async () => undefined), focusCodeViewerWindow: jest.fn() }));
jest.mock("../codeBenchmark", () => ({ installCodeBenchmarkHook: jest.fn() }));
jest.mock("../codeMenus", () => ({ codeMenuConfig: [{ type: "submenu", id: "file", items: [] }], closeTabMenuItem: { id: "closeTab" }, searchProjectFilesMenuItem: { id: "searchProjectFiles" } }));
jest.mock("../codeViewerRequests", () => ({ codeAutomaticPairs$: require("@legendapp/state").observable(true), codeViewerWindows: { active: jest.fn() }, dispatchCodeViewerMenu: jest.fn(), requestCodeViewerFile: jest.fn() }));
jest.mock("@legend-apps/workspace", () => ({ ...jest.requireActual("@legend-apps/workspace/src/workspaceMenus"), useFocusedDocumentWindowId: jest.fn(() => null), isDocumentWindowFocused: jest.fn(() => false) }));
jest.mock("@legend-apps/workspace/src/workspaceFiles", () => ({ chooseFolders: jest.fn(async () => ["/repo"]), chooseWorkspace: jest.fn() }));

it("opens the requested document in a window retained across a host reload", async () => {
  jest.mocked(openCodeViewerWindow).mockRejectedValueOnce({ code: "E_ALREADY_EXISTS" });
  const controller = { setDocumentWindowOpen: jest.fn() };
  let renderer: ReturnType<typeof create>;
  await act(async () => { renderer = create(<App />); });
  const options = jest.mocked(useDocumentAppController).mock.lastCall![0];
  await options.onInitialOpen!(["/tmp/requested.ts"], controller as any);
  expect(requestCodeViewerFile).toHaveBeenCalledWith("/tmp/requested.ts");
  expect(focusCodeViewerWindow).toHaveBeenCalledTimes(1);
  expect(controller.setDocumentWindowOpen).toHaveBeenCalledWith(true);
  const failure = new Error("native open failed");
  jest.mocked(openCodeViewerWindow).mockRejectedValueOnce(failure);
  await expect(options.onInitialOpen!([], controller as any)).rejects.toBe(failure);
  await act(async () => renderer!.unmount());
});

it("opens folders and new windows from the File menu and routes files to the focused viewer", async () => {
  const controller = { isDocumentWindowOpen: () => true, setDocumentWindowOpen: jest.fn() };
  let renderer: ReturnType<typeof create>;
  await act(async () => { renderer = create(<App />); });
  const options = jest.mocked(useDocumentAppController).mock.lastCall![0];
  const menu = (itemId: string) => options.onMenuAction!({ type: "action", itemId } as any, controller as any);
  await act(async () => menu("openFolder"));
  expect(openCodeViewerWindow).toHaveBeenLastCalledWith({ folders: ["/repo"] });
  await act(async () => menu("newWindow"));
  expect(openCodeViewerWindow).toHaveBeenLastCalledWith({});
  // With a viewer, it runs the folder and workspace pickers itself.
  jest.mocked(codeViewerWindows.active).mockReturnValue({ windowId: "code-viewer" } as any);
  await act(async () => menu("openFolder"));
  await act(async () => menu("openWorkspace"));
  expect(jest.mocked(dispatchCodeViewerMenu).mock.calls).toEqual([["openFolder"], ["openWorkspace"]]);
  jest.mocked(codeViewerWindows.active).mockReset();

  jest.mocked(openCodeViewerWindow).mockClear();
  jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: ["/tmp/menu.ts"] });
  jest.mocked(requestCodeViewerFile).mockReturnValueOnce({ windowId: "code-viewer-2" } as any);
  await act(async () => menu("open"));
  expect(openFileDialog).toHaveBeenCalledWith({ selection: "files" });
  expect(requestCodeViewerFile).toHaveBeenLastCalledWith("/tmp/menu.ts");
  expect(focusCodeViewerWindow).toHaveBeenLastCalledWith("code-viewer-2");
  jest.mocked(requestCodeViewerFile).mockReturnValueOnce({ windowId: "code-viewer-2" } as any);
  await options.onOpenDocument!("/tmp/a.ts", controller as any);
  expect(focusCodeViewerWindow).toHaveBeenLastCalledWith("code-viewer-2");
  await options.onOpenDocument!("/tmp/b.ts", controller as any);
  expect(openCodeViewerWindow).toHaveBeenCalledWith({ files: ["/tmp/b.ts"] });
  await act(async () => renderer!.unmount());
});

it("publishes and routes the viewer File commands only while a viewer window is key", async () => {
  let renderer: ReturnType<typeof create>;
  const options = () => jest.mocked(useDocumentAppController).mock.lastCall![0];
  const fileItems = () => (options().menus![0] as any).items;
  jest.mocked(useFocusedDocumentWindowId).mockReturnValue("code-viewer");
  await act(async () => { renderer = create(<App />); });
  expect(fileItems()).toEqual([{ id: "closeTab" }, { id: "searchProjectFiles" }]);
  // Settings or a panel keeps the native item.
  jest.mocked(useFocusedDocumentWindowId).mockReturnValue(null);
  await act(async () => renderer!.update(<App />));
  expect(fileItems()).toEqual([]);
  // A press still delivered by the outgoing item reaches no viewer.
  jest.mocked(dispatchCodeViewerMenu).mockClear();
  for (const itemId of ["closeTab", "searchProjectFiles"]) {
    jest.mocked(dispatchCodeViewerMenu).mockClear();
    const action = () => options().onMenuAction!({ type: "action", itemId }, {} as any);
    action();
    expect(dispatchCodeViewerMenu).not.toHaveBeenCalled();
    jest.mocked(isDocumentWindowFocused).mockReturnValueOnce(true);
    action();
    expect(dispatchCodeViewerMenu).toHaveBeenCalledWith(itemId);
  }
  await act(async () => renderer!.unmount());
});

it("shares an in-flight viewer between launch and document-open events for the same file", async () => {
  const openViewer = jest.mocked(openCodeViewerWindow);
  openViewer.mockClear();
  let finishOpening!: () => void;
  openViewer.mockImplementationOnce(() => new Promise(resolve => {
    finishOpening = () => resolve({} as Awaited<ReturnType<typeof openCodeViewerWindow>>);
  }));
  const controller = { isDocumentWindowOpen: () => false, setDocumentWindowOpen: jest.fn() };
  let renderer: ReturnType<typeof create>;
  await act(async () => { renderer = create(<App />); });
  const options = jest.mocked(useDocumentAppController).mock.lastCall![0];

  const path = "/tmp/shared.ts";
  const launch = options.onInitialOpen!([path], controller as any);
  const open = options.onOpenDocument!(path, controller as any);
  expect(openViewer).toHaveBeenCalledTimes(1);
  expect(openViewer).toHaveBeenCalledWith({ files: [path] });
  finishOpening();
  await Promise.all([launch, open]);
  expect(controller.setDocumentWindowOpen).toHaveBeenCalledTimes(2);
  await act(async () => renderer!.unmount());
});

it("anchors File commands to the system items", () => {
  const { codeMenuConfig } = jest.requireActual("../codeMenus");
  const file = codeMenuConfig.find(({ id }: any) => id === "file");
  expect(file.items.map(({ id, placement }: any) => [id, placement])).toEqual([
    ["newWindow", { after: { role: "new" } }],
    ["open", undefined],
    ["openFolder", { after: { role: "open" } }],
    ["openWorkspace", { after: { id: "openFolder" } }],
    ["save", undefined],
    ["saveAs", undefined],
    ["saveWorkspace", { after: { role: "saveAs" } }],
  ]);
});

it("keeps File after the app menu and Editor before Window", () => {
  const { codeMenuConfig } = jest.requireActual("../codeMenus");
  expect(codeMenuConfig.map(({ id, placement }: any) => [id, placement])).toEqual([
    ["editor", { before: { menu: "window" } }],
    ["app", undefined],
    ["file", { after: { menu: "app" } }],
  ]);
});

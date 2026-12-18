import React, { Profiler } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { showContextMenu } from "@legendapp/spark/context-menu";
import { list, mkdir, revealInFileManager, watch, writeChunks, writeText } from "@legendapp/spark/files";
import { useWorkspaceWindow } from "../useWorkspaceWindow";
import { WorkspaceSidebar, type WorkspaceSidebarRef } from "../WorkspaceSidebar";
import type { WorkspaceWindowProps } from "../workspaceState";

let mockTree: Record<string, string | null>;

jest.mock("@legendapp/spark/files", () => ({
  getDirectory: jest.fn(async () => "/data"),
  list: jest.fn(async (directory: string) => Object.keys(mockTree)
    .filter(path => path.startsWith(`${directory}/`) && !path.slice(directory.length + 1).includes("/"))
    .map(path => ({ name: path.slice(directory.length + 1), path }))),
  // These tests drive the list and stat path that hosts without listEntries use.
  listEntries: jest.fn(async () => { throw Object.assign(new Error("Unsupported"), { code: "E_UNSUPPORTED_PLATFORM" }); }),
  mkdir: jest.fn(async (path: string) => { mockTree[path] = null; }),
  readText: jest.fn(async (path: string) => mockTree[path]),
  revealInFileManager: jest.fn(async () => {}),
  stat: jest.fn(async (path: string) => {
    if (!(path in mockTree)) throw Object.assign(new Error(`Not found: ${path}`), { code: "E_NOT_FOUND" });
    return { type: mockTree[path] === null ? "directory" : "file" };
  }),
  watch: jest.fn(async (_path: string, listener: (path: string) => void) => {
    mockWatchers.push(listener);
    return { remove: async () => { mockWatchers.splice(mockWatchers.indexOf(listener), 1); } };
  }),
  writeChunks: jest.fn(async (path: string) => {
    if (path in mockTree) throw Object.assign(new Error("Already exists"), { code: "E_ALREADY_EXISTS" });
    mockTree[path] = "";
    return 0;
  }),
  writeText: jest.fn(async (path: string, text: string) => { if (!path.startsWith("/data/")) mockTree[path] = text; }),
}));
jest.mock("@legendapp/spark/context-menu", () => ({ showContextMenu: jest.fn() }));
const mockWatchers: ((path: string) => void)[] = [];
jest.mock("@legendapp/spark/ui/symbol", () => ({ SFSymbol: () => null }));
jest.mock("@legendapp/spark/ui", () => {
  const React = require("react");
  return {
    Button: ({ children, ...props }: { children: string }) =>
      React.createElement("NativeButton", { accessibilityLabel: children, ...props }),
  };
});
// Like the native list: item rows are SidebarRow elements, except those a SidebarItem child draws.
jest.mock("@legendapp/spark/ui/sidebar", () => {
  const React = require("react");
  return {
    Sidebar: ({ children, items, ...props }: { children: React.ReactNode; items: { id: string }[] }) => {
      const drawn = new Map<string, React.ReactElement>();
      React.Children.forEach(children, (child: React.ReactElement<{ id: string }> | null) => { if (child) drawn.set(child.props.id, child); });
      return React.createElement("Sidebar", { ...props, items }, items.map(item => drawn.get(item.id) ?? React.createElement("SidebarRow", { key: item.id, ...item })));
    },
    SidebarItem: ({ children, id, onContextMenu, selectable }: { children: React.ReactNode; id: string; onContextMenu?: unknown; selectable?: boolean }) =>
      React.createElement("SidebarItem", { id, onContextMenu, selectable }, children),
  };
});

const colors = { border: "#ccc", foreground: "#000", muted: "#888", selection: "#ddd" };
let workspace: ReturnType<typeof useWorkspaceWindow>;

const onError = jest.fn((error: unknown): void => { throw error; });

function Harness({ props, sidebarOpenSetting = true, sidebarColors = colors, fileMenu }: { props: WorkspaceWindowProps; sidebarOpenSetting?: boolean; sidebarColors?: typeof colors; fileMenu?: React.ComponentProps<typeof WorkspaceSidebar>["fileMenu"] }) {
  workspace = useWorkspaceWindow(props, { sidebarOpenSetting });
  const { files, folders, tabs } = workspace.state;
  return (
    <WorkspaceSidebar
      activePath={tabs.active}
      colors={sidebarColors}
      fileMenu={fileMenu}
      files={files}
      folderMenu={{ newFileName: "Untitled.md", onRemoveFolder: workspace.removeFolder, windowId: "w" }}
      folders={folders}
      isDocumentPath={path => path.endsWith(".md")}
      onError={onError}
      onOpenFile={workspace.openTab}
      titleBarHeight={36}
    />
  );
}

describe("WorkspaceSidebar", () => {
  let renderer: ReactTestRenderer;
  const sidebar = () => renderer.root.findByType("Sidebar" as never);
  /** Every row in order: native item rows and the section headers SidebarItems draw. */
  const rows = () => sidebar().findAll(node => node.type === ("SidebarRow" as never) || node.type === ("SidebarItem" as never), { deep: false });
  const pressable = (label?: string) => renderer.root.find(node => node.type === ("Pressable" as never) && node.props.accessibilityLabel === label);
  const rowLabel = (row: ReturnType<typeof rows>[number]) => row.type === ("SidebarRow" as never) ? row.props.label
    : row.find(node => node.type === ("Pressable" as never)).props.accessibilityLabel;
  const labels = () => rows().map(row => [rowLabel(row), row.props.symbol !== "doc"]);
  const sidebarItem = (id: string) => rows().find(row => row.props.id === id)!;
  /** A right-click on the row, as native item rows report it through the sidebar and SidebarItems themselves. */
  const contextMenuOn = (id: string, windowPosition = { x: 0, y: 0 }) => {
    const row = sidebarItem(id);
    return row.type === ("SidebarItem" as never) ? row.props.onContextMenu?.({ windowPosition }) : sidebar().props.onContextMenu({ id, windowPosition });
  };
  const press = (label: string) => act(async () => {
    const row = rows().find(row => rowLabel(row) === label)!;
    if (row.type === ("SidebarItem" as never)) return pressable(label).props.onPress();
    const { disclosure, id } = row.props;
    if (disclosure === "none") return sidebar().props.onSelectionChange({ id });
    return sidebar().props.onExpandedChange({ id, expanded: disclosure === "collapsed" });
  });
  it("keeps the current menu target outlined until its menu closes", async () => {
    let dismiss!: (result: { canceled: true }) => void;
    jest.mocked(showContextMenu).mockImplementationOnce(() => new Promise(resolve => { dismiss = resolve; }));
    const frame = jest.spyOn(global, "requestAnimationFrame").mockImplementation(callback => { callback(0); return 0; });
    try {
      await act(async () => {
        renderer = create(<WorkspaceSidebar activePath="/repo/notes.md" colors={colors} files={[]} folders={["/repo"]}
          folderMenu={{ newFileName: "Untitled.md", onRemoveFolder: jest.fn(), windowId: "w" }}
          onError={onError} onOpenFile={jest.fn()} outlineContextMenuTarget titleBarHeight={36} />);
      });
      const openMenu = () => contextMenuOn("/repo", { x: 20, y: 40 });
      await act(async () => { openMenu(); openMenu(); });
      expect(showContextMenu).toHaveBeenCalledTimes(1);
      expect(sidebar().props.contextMenuTargetId).toBe("/repo");
      expect(sidebar().props.contextHighlightEnabled).toBe(false);
      expect(sidebar().props.selectedId).toBe("/repo/notes.md");
      await act(async () => { dismiss({ canceled: true }); });
      expect(sidebar().props.contextMenuTargetId).toBeNull();
    } finally {
      frame.mockRestore();
    }
  });

  it("drops onto a folder or the parent of a file and ignores stale rows", async () => {
    const drop = jest.fn(async () => {});
    await act(async () => {
      renderer = create(<WorkspaceSidebar activePath={null} colors={colors} files={["/loose/file.md"]} folders={["/repo"]}
        onDropFiles={drop} onError={onError} onOpenFile={jest.fn()} titleBarHeight={36} />);
    });
    const paths = ["/source/a.md"];
    const onFileDrop = renderer.root.findByType("Sidebar" as never).props.onFileDrop;
    onFileDrop({ id: "/repo", paths, duplicate: false });
    onFileDrop({ id: "/repo/notes.md", paths, duplicate: true });
    onFileDrop({ id: "/loose/file.md", paths, duplicate: true });
    onFileDrop({ id: "/missing", paths, duplicate: false });
    expect(drop.mock.calls).toEqual([[paths, "/repo", false], [paths, "/repo", true], [paths, "/loose", true]]);
  });

  it("refreshes a loaded directory after a file operation without a watch event", async () => {
    const ref = React.createRef<WorkspaceSidebarRef>();
    await act(async () => {
      renderer = create(<WorkspaceSidebar activePath={null} colors={colors} files={[]} folders={["/repo"]}
        onError={onError} onOpenFile={jest.fn()} ref={ref} titleBarHeight={36} />);
    });
    expect(sidebarItem("/repo/notes.md")).toBeTruthy();
    delete mockTree["/repo/notes.md"];
    await act(async () => {
      ref.current!.refresh();
      await new Promise(resolve => setTimeout(resolve, 150));
    });
    expect(renderer.root.findAll(node => node.props.id === "/repo/notes.md")).toHaveLength(0);
  });

  const chooseMenuItem = (itemId: string) => jest.mocked(showContextMenu).mockResolvedValueOnce({ canceled: false, itemId });

  it("dispatches the exact inactive sidebar document from the same native file actions", async () => {
    const onAction = jest.fn();
    await act(async () => {
      renderer = create(<Harness props={{ files: ["/active.md", "/inactive.md"] }} fileMenu={{ onOpen: async path => action => onAction(action, path), onError, windowId: "sidebar-window" }} />);
    });
    chooseMenuItem("delete");
    await act(async () => contextMenuOn("/inactive.md", { x: 21, y: 42 }));
    const { items, position, windowId } = jest.mocked(showContextMenu).mock.lastCall![0];
    expect(items.map(item => item.type === "action" && item.id)).toEqual(["rename", "reveal", "delete"]);
    expect(windowId).toBe("sidebar-window");
    expect(position).toEqual({ x: 21, y: 42 });
    expect(onAction).toHaveBeenCalledWith("delete", "/inactive.md");
    expect(workspace.getState().tabs.active).toBe("/active.md");
    await act(async () => workspace.removeFile("/inactive.md"));
    expect(workspace.getState().files).toEqual(["/active.md"]);
    expect(workspace.getState().tabs.paths).toEqual(["/active.md"]);
  });

  const listImplementation = jest.mocked(list).getMockImplementation()!;
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(list).mockImplementation(listImplementation);
    mockWatchers.length = 0;
    mockTree = {
      "/repo": null,
      "/repo/src": null,
      "/repo/src/a.ts": "",
      "/repo/node_modules": null,
      "/repo/notes.md": "",
      "/data/w.json": '{"folders":["/repo"],"theme":"dark"}',
    };
  });
  afterEach(() => act(async () => renderer.unmount()));

  it("starts single files with the sidebar closed", async () => {
    await act(async () => { renderer = create(<Harness props={{ files: ["/x/one.md"] }} />); });
    expect(workspace.state.sidebarOpen).toBe(false);
    expect(labels()).toEqual([["one.md", true]]);

    expect(workspace.state.workspacePath).toBeNull();
    expect(writeText).not.toHaveBeenCalled();
  });

  it("refreshes mounted row colors when the theme changes without changing the files", async () => {
    const props = { files: ["/x/one.md"] };
    await act(async () => { renderer = create(<Harness props={props} />); });
    const filenameColor = () => sidebarItem("/x/one.md").props.color;
    expect(filenameColor()).toBe("#000000");
    await act(async () => renderer.update(<Harness props={props} sidebarColors={{ ...colors, foreground: "#fff" }} />));
    expect(filenameColor()).toBe("#ffffff");
  });

  it("expands directories lazily and hides files the app cannot open", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    expect(workspace.state.sidebarOpen).toBe(true);
    await press("src");
    // a.ts is hidden because isDocumentPath returns false for it; src and notes.md still appear
    expect(labels()).toEqual([["repo", true], ["src", true], ["notes.md", true]]);
    expect(rows().map(node => [node.props.id, node.props.selectable]))
      .toEqual([["/repo", false], ["/repo/src", false], ["/repo/notes.md", true]]);
    await press("repo");
    expect(labels().map(([label]) => label)).toEqual(["repo"]);
    expect(list).not.toHaveBeenCalledWith("/repo/node_modules");
  });

  it("toggles dotfiles and dotfolders in expanded directories without losing their expansion", async () => {
    Object.assign(mockTree, {
      "/repo/.git": null,
      "/repo/.config": null,
      "/repo/.config/settings.md": "",
      "/repo/src/.notes.md": "",
    });
    const sidebar = (showHiddenFiles: boolean) => (
      <WorkspaceSidebar activePath={null} colors={colors} files={[]} folders={["/repo"]}
        onError={onError} onOpenFile={jest.fn()} showHiddenFiles={showHiddenFiles} titleBarHeight={36} />
    );
    await act(async () => { renderer = create(sidebar(false)); });
    await press("src");
    expect(names()).toEqual(["repo", "src", "a.ts", "notes.md"]);

    await act(async () => renderer.update(sidebar(true)));
    await press(".config");
    expect(names()).toEqual(["repo", ".config", "settings.md", "src", ".notes.md", "a.ts", "notes.md"]);

    await act(async () => renderer.update(sidebar(false)));
    expect(names()).toEqual(["repo", "src", "a.ts", "notes.md"]);
    await act(async () => renderer.update(sidebar(true)));
    expect(names()).toContain("settings.md");
  });

  it("draws a large folder as native item rows, with React drawing only the section header", async () => {
    for (let index = 0; index < 1000; index++) mockTree[`/repo/Note ${String(index).padStart(4, "0")}.md`] = "";
    await act(async () => {
      renderer = create(<WorkspaceSidebar activePath="/repo/Note 0500.md" colors={{ ...colors, primary: "#0a84ff" }} files={[]} folders={["/repo"]}
        isDocumentPath={path => path.endsWith(".md")} listStyle="inset" onError={onError} onOpenFile={jest.fn()} titleBarHeight={36} />);
    });
    const { items, selectedId } = sidebar().props as unknown as { items: Record<string, unknown>[]; selectedId: string };
    expect(items).toHaveLength(1003);
    expect(renderer.root.findAll(node => node.type === ("SidebarItem" as never)).map(node => node.props.id)).toEqual(["/repo"]);
    expect(selectedId).toBe("/repo/Note 0500.md");
    expect(items[0]).toEqual({ id: "/repo", label: "repo", selectable: false });
    expect(items.find(item => item.id === "/repo/src")).toEqual({
      id: "/repo/src", label: "src", selectable: false, color: "#000000", disclosure: "collapsed", disclosureColor: "#888888",
      indent: -6, symbol: "folder", symbolColor: "#0a84ff",
    });
    expect(items.find(item => item.id === "/repo/Note 0999.md")).toMatchObject({ disclosure: "none", indent: -6, selectable: true, symbol: "doc.text", symbolColor: "#888888" });
    await press("src");
    expect(sidebarItem("/repo/src").props.disclosure).toBe("expanded");
  });

  it("toggles the folder from its native disclosure and opens its child", async () => {
    mockTree["/repo/src/a.md"] = "";
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    const disclosure = () => sidebarItem("/repo/src").props.disclosure;
    expect(disclosure()).toBe("collapsed");
    expect(list).not.toHaveBeenCalledWith("/repo/src");
    await act(async () => sidebar().props.onExpandedChange({ id: "/repo/src", expanded: true }));
    expect(disclosure()).toBe("expanded");
    expect(sidebarItem("/repo/src/a.md").props.indent).toBe(15);
    await press("a.md");
    expect(workspace.state.tabs.active).toBe("/repo/src/a.md");
    // A file row has no disclosure to toggle.
    await act(async () => sidebar().props.onExpandedChange({ id: "/repo/src/a.md", expanded: true }));
    await act(async () => sidebar().props.onExpandedChange({ id: "/repo/src", expanded: false }));
    expect(disclosure()).toBe("collapsed");
    expect(names()).not.toContain("a.md");
  });

  it("hides unsupported files in mixed and nested folders, and shows them when renamed to a supported type", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    await press("src");
    // a.ts must not appear; src directory still navigates; notes.md appears
    expect(names()).toEqual(["repo", "src", "notes.md"]);
    expect(rows().map(node => [node.props.id, node.props.selectable]))
      .toEqual([["/repo", false], ["/repo/src", false], ["/repo/notes.md", true]]);

    // Rename an unsupported file to a supported type: it should appear
    delete mockTree["/repo/src/a.ts"];
    mockTree["/repo/src/a.md"] = "";
    await changeOnDisk();
    expect(names()).toContain("a.md");
    expect(names()).not.toContain("a.ts");

    // Rename a supported file to an unsupported type: it should disappear
    delete mockTree["/repo/notes.md"];
    mockTree["/repo/notes.txt"] = "";
    await changeOnDisk();
    expect(names()).not.toContain("notes.md");
    expect(names()).not.toContain("notes.txt");
  });

  it("opens files as tabs and saves workspace folders without overwriting other fields", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo", "/other"], workspacePath: "/data/w.json" }} />); });
    await press("notes.md");
    expect(workspace.state.tabs).toEqual({ active: "/repo/notes.md", paths: ["/repo/notes.md"] });
    expect(renderer.root.findByType("Sidebar" as never).props.selectedId).toBe("/repo/notes.md");

    await act(async () => workspace.saveWorkspace());
    expect(writeText).toHaveBeenCalledWith("/data/w.json", '{\n  "folders": [\n    "/repo",\n    "/other"\n  ],\n  "theme": "dark"\n}\n');
  });

  it("adds and removes folders without touching disk", async () => {
    await act(async () => { renderer = create(<Harness props={{}} />); });

    await act(async () => workspace.addFolders(["/repo", "/other", "/repo"]));
    expect(workspace.state.folders).toEqual(["/repo", "/other"]);
    expect(workspace.state.sidebarOpen).toBe(true);

    chooseMenuItem("remove");
    await act(async () => contextMenuOn("/other", { x: 5, y: 6 }));
    expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({ position: { x: 5, y: 6 }, windowId: "w" }));
    expect(jest.mocked(showContextMenu).mock.calls[0][0].items.map(item => item.type === "action" ? item.label : "-"))
      .toEqual(["New File", "New Folder", "-", "Reveal in Finder", "-", "Remove Folder from Sidebar"]);
    expect(workspace.state.folders).toEqual(["/repo"]);
    expect(mkdir).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });

  it("runs the section header's hover menu: New File opens a numbered file and Reveal shows the folder", async () => {
    mockTree["/repo/Untitled.md"] = "";
    const measureInWindow = (callback: (x: number, y: number, width: number, height: number) => void) => callback(10, 20, 20, 18);
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />, { createNodeMock: () => ({ measureInWindow }) }); });
    expect(renderer.root.findAll(node => node.props.accessibilityLabel === "repo Actions")).toHaveLength(0);
    await act(async () => pressable("repo").props.onHoverIn());
    expect(pressable("repo Actions").props.tooltip).toBe("Folder Actions");

    chooseMenuItem("newFile");
    await act(async () => pressable("repo Actions").props.onPress());
    expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({ position: { x: 10, y: 38 } }));
    expect(writeChunks).toHaveBeenCalledWith("/repo/Untitled 2.md", [], { mode: "createNew" });
    expect(workspace.state.tabs.active).toBe("/repo/Untitled 2.md");

    chooseMenuItem("reveal");
    await act(async () => contextMenuOn("/repo"));
    expect(revealInFileManager).toHaveBeenCalledWith("/repo");
  });

  it("offers New File and New Folder on folder rows, and reloads listings when files change on disk", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    // Without a file menu, files have no menu.
    await act(async () => contextMenuOn("/repo/notes.md"));
    expect(showContextMenu).not.toHaveBeenCalled();

    chooseMenuItem("newFolder");
    await act(async () => contextMenuOn("/repo/src"));
    expect(jest.mocked(showContextMenu).mock.calls[0][0].items.map(item => item.type === "action" ? item.id : "-"))
      .toEqual(["newFile", "newFolder", "-", "reveal"]);
    expect(mkdir).toHaveBeenCalledWith("/repo/src/New Folder");
    // a.ts is hidden; New Folder (directory) still appears under src
    expect(labels().map(([label]) => label)).toEqual(["repo", "src", "New Folder", "notes.md"]);

    mockTree["/repo/later.md"] = "";
    expect(labels().map(([label]) => label)).not.toContain("later.md");
    await changeOnDisk();
    expect(labels().map(([label]) => label)).toContain("later.md");
  });

  // Spark's recursive watch reports the watched root, whatever changed under it.
  const notify = () => act(async () => mockWatchers.at(-1)!("/repo"));
  const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 200)));
  const changeOnDisk = async () => { await notify(); await settle(); };
  const names = () => labels().map(([label]) => label);
  it("reads immediately, holds the first rows, then reconciles a change during restoration", async () => {
    let release!: () => void;
    const ready = new Promise<void>(resolve => { release = resolve; });
    await act(async () => {
      renderer = create(<WorkspaceSidebar activePath={null} colors={colors} deferListingsUntil={ready}
        files={[]} folders={["/repo"]} onError={onError} onOpenFile={jest.fn()} titleBarHeight={36} />);
    });
    expect(list).toHaveBeenCalledWith("/repo");
    expect(names()).not.toContain("notes.md");
    mockTree["/repo/added.md"] = "";
    await changeOnDisk();
    expect(names()).not.toContain("added.md");
    await act(async () => release());
    expect(names()).toContain("notes.md");
    await settle();
    expect(names()).toContain("added.md");
  });

  /** Holds the next listing of `directory` until released, with the names it had when it was read. */
  const holdListing = (directory: string) => {
    const read = jest.mocked(list).getMockImplementation()!;
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let pending = true;
    jest.mocked(list).mockImplementation(async path => {
      const entries = await read(path);
      if (pending && path === directory) {
        pending = false;
        await held;
      }
      return entries;
    });
    return () => act(async () => release());
  };
  const openRepo = async (onCommit = () => {}) => {
    await act(async () => { renderer = create(<Profiler id="sidebar" onRender={onCommit}><Harness props={{ folders: ["/repo"] }} /></Profiler>); });
    await press("src");
    await press("notes.md");
    await settle();
  };
  const selectedId = () => renderer.root.findByType("Sidebar" as never).props.selectedId;

  it("keeps rows and selection mounted, and publishes nothing, when a save leaves the names unchanged", async () => {
    const onCommit = jest.fn();
    await openRepo(onCommit);
    onCommit.mockClear();
    const release = holdListing("/repo");
    mockTree["/repo/notes.md"] = "typed";
    await changeOnDisk();
    expect(names()).toEqual(["repo", "src", "notes.md"]);
    await release();
    await changeOnDisk();
    expect(names()).toEqual(["repo", "src", "notes.md"]);
    expect(selectedId()).toBe("/repo/notes.md");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("replaces nested rows in one step after a rename, create, delete or type change", async () => {
    await openRepo();
    delete mockTree["/repo/src/a.ts"];
    mockTree["/repo/src/b.ts"] = "";
    mockTree["/repo/src/lib"] = null;
    const release = holdListing("/repo/src");
    await changeOnDisk();
    // a.ts is hidden; during the held listing the src contents don't update yet
    expect(names()).toEqual(["repo", "src", "notes.md"]);
    await release();
    // lib (directory) appears; b.ts is hidden (unsupported)
    expect(names()).toEqual(["repo", "src", "lib", "notes.md"]);
    expect(selectedId()).toBe("/repo/notes.md");

    // lib becomes a file (non-markdown): it should not be rendered
    delete mockTree["/repo/src/lib"];
    mockTree["/repo/src/lib"] = "";
    await changeOnDisk();
    expect(rows().filter(node => node.props.id === "/repo/src/lib")).toHaveLength(0);

    for (const path of ["/repo/src", "/repo/src/b.ts", "/repo/src/lib"]) delete mockTree[path];
    await changeOnDisk();
    expect(names()).toEqual(["repo", "notes.md"]);
  });

  it("applies .gitignore edits to expanded nested directories", async () => {
    mockTree["/repo/.gitignore"] = "";
    mockTree["/repo/src/readme.md"] = "";
    await openRepo();
    expect(names()).toContain("readme.md");
    mockTree["/repo/.gitignore"] = "*.md\n";
    await changeOnDisk();
    expect(names()).not.toContain("readme.md");
    mockTree["/repo/.gitignore"] = "";
    await changeOnDisk();
    expect(names()).toContain("readme.md");
  });

  it("reads again after a change that lands while a refresh or a first listing is in flight", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    const releaseFirst = holdListing("/repo/src");
    await press("src");
    mockTree["/repo/src/during-load.md"] = "";
    await changeOnDisk();
    await releaseFirst();
    await settle();
    expect(names()).toContain("during-load.md");

    const releaseRefresh = holdListing("/repo/src");
    await changeOnDisk();
    mockTree["/repo/src/during-refresh.md"] = "";
    await notify();
    await releaseRefresh();
    await settle();
    expect(names()).toContain("during-refresh.md");
  });

  it("finishes a refresh that a change of folders interrupted", async () => {
    await openRepo();
    const release = holdListing("/repo/src");
    mockTree["/repo/src/b.md"] = "";
    await changeOnDisk();
    await act(async () => workspace.addFolders(["/other"]));
    await release();
    await settle();
    expect(names()).toContain("b.md");
  });

  it("does not keep a first listing that was read before a change to a directory collapsed meanwhile", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    const release = holdListing("/repo/src");
    await press("src");
    await press("src");
    mockTree["/repo/src/b.md"] = "";
    await changeOnDisk();
    await release();
    await settle();
    await press("src");
    expect(names()).toContain("b.md");
  });

  it("keeps rows of a cached directory expanded after the refresh read past its parent", async () => {
    mockTree["/repo/zed"] = null;
    mockTree["/repo/zed/z.md"] = "";
    await openRepo();
    await press("zed");
    await press("src");
    const release = holdListing("/repo/zed");
    await changeOnDisk();
    await press("src");
    // A reload would be held here, leaving the rows missing.
    holdListing("/repo/src");
    await release();
    // a.ts hidden; z.md visible
    expect(names()).toEqual(["repo", "src", "zed", "z.md", "notes.md"]);
  });

  it("does not keep a stale first listing under a directory collapsed while it loaded", async () => {
    mockTree["/repo/src/lib"] = null;
    await openRepo();
    const release = holdListing("/repo/src/lib");
    await press("lib");
    await press("src");
    mockTree["/repo/src/lib/new.md"] = "";
    await changeOnDisk();
    await release();
    await settle();
    await press("src");
    expect(names()).toContain("new.md");
  });

  it("applies new parent ignore rules to a first listing that finished after the refresh passed it", async () => {
    mockTree["/repo/.gitignore"] = "";
    mockTree["/repo/zed"] = null;
    mockTree["/repo/zed/z.md"] = "";
    mockTree["/repo/src/guide.md"] = "";
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    await press("zed");
    await settle();
    const release = holdListing("/repo/zed");
    mockTree["/repo/.gitignore"] = "src/*.md\n";
    await changeOnDisk();
    await press("src");
    await release();
    await settle();
    // guide.md in src is hidden by the gitignore rule applied during the in-flight listing
    expect(names()).not.toContain("guide.md");
  });

  it("re-reads a folder that changed while it was out of the sidebar", async () => {
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo", "/other"] }} />); });
    await act(async () => workspace.removeFolder("/repo"));
    mockTree["/repo/late.md"] = "";
    await act(async () => workspace.addFolders(["/repo"]));
    await settle();
    expect(names()).toContain("late.md");
  });

  it("picks up a change between the first listing and the start of the watch", async () => {
    const start = jest.mocked(watch).getMockImplementation()!;
    jest.mocked(watch).mockImplementationOnce(async (...args) => {
      mockTree["/repo/before-watch.md"] = "";
      return start(...args);
    });
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    await settle();
    expect(names()).toContain("before-watch.md");
  });

  it("keeps rows and selection when a background read fails, and reports it", async () => {
    await openRepo();
    const failure = Object.assign(new Error("Read failed"), { code: "E_IO" });
    onError.mockImplementationOnce(() => {});
    jest.mocked(list).mockRejectedValueOnce(failure);
    await changeOnDisk();
    expect(onError).toHaveBeenCalledWith(failure);
    expect(names()).toEqual(["repo", "src", "notes.md"]);
    expect(selectedId()).toBe("/repo/notes.md");
  });

  it("keeps the same ignore result for a folder nested in another when nothing changed", async () => {
    mockTree["/repo/.gitignore"] = "src/*.ts\n";
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo", "/repo/src"] }} />); });
    const initial = names();
    const release = holdListing("/repo");
    await changeOnDisk();
    await release();
    await settle();
    expect(names()).toEqual(initial);
  });

  it("leaves a folder that is still loading to its first listing, so a slower one cannot replace newer rows", async () => {
    const release = holdListing("/repo");
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo"] }} />); });
    mockTree["/repo/during-load.md"] = "";
    await settle();
    expect(names()).toEqual(["repo"]);
    await release();
    await settle();
    expect(names()).toContain("during-load.md");
  });

  it("keeps first-loaded rows and selection when a refresh was in flight during the load", async () => {
    mockTree["/other"] = null;
    const releaseRepo = holdListing("/repo");
    await act(async () => { renderer = create(<Harness props={{ folders: ["/repo", "/other"] }} />); });
    onError.mockImplementationOnce(() => {});
    jest.mocked(list).mockRejectedValueOnce(Object.assign(new Error("Read failed"), { code: "E_IO" }));
    const releaseOther = holdListing("/other");
    await settle();
    await releaseRepo();
    await press("notes.md");
    await releaseOther();
    expect(names()).toEqual(["repo", "src", "notes.md", "other"]);
    expect(selectedId()).toBe("/repo/notes.md");
  });

  it("re-reads a collapsed directory that changed when it expands again", async () => {
    await openRepo();
    await press("src");
    mockTree["/repo/src/b.md"] = "";
    await changeOnDisk();
    await press("src");
    // a.ts hidden; b.md visible
    expect(names()).toEqual(["repo", "src", "b.md", "notes.md"]);
  });

  it("skips an entry that disappears between listing and stat, such as an atomic save's temporary file", async () => {
    await openRepo();
    const read = jest.mocked(list).getMockImplementation()!;
    jest.mocked(list).mockImplementation(async path => [
      ...await read(path),
      ...path === "/repo" ? [{ name: ".dat.nosync1", path: "/repo/.dat.nosync1" }] : [],
    ]);
    await changeOnDisk();
    // .dat.nosync1 disappears between listing and stat; a.ts is hidden; notes.md visible
    expect(names()).toEqual(["repo", "src", "notes.md"]);
  });

  it("saves a new workspace and remembers the sidebar choice only for folders", async () => {
    const onSidebarOpenChange = jest.fn();
    function Toggle({ props }: { props: WorkspaceWindowProps }) {
      workspace = useWorkspaceWindow(props, { onSidebarOpenChange, sidebarOpenSetting: false });
      return null;
    }
    await act(async () => { renderer = create(<Toggle props={{ files: ["/x/one.md"] }} />); });
    await act(async () => workspace.toggleSidebar());
    expect(workspace.state.sidebarOpen).toBe(true);
    expect(onSidebarOpenChange).not.toHaveBeenCalled();

    await act(async () => renderer.update(<Toggle key="folder" props={{ folders: ["/repo"] }} />));
    await act(async () => workspace.toggleSidebar());
    expect(onSidebarOpenChange).toHaveBeenCalledWith(true);
    await act(async () => workspace.saveWorkspace());
    expect(workspace.state.workspacePath).toBe("/data/Workspaces/repo.json");
  });
});

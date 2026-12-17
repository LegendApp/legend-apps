import { list, listEntries, stat } from "@legendapp/spark/files";
import { findWorkspaceRoot, flattenWorkspaceTree, listWorkspaceDirectory, listWorkspaceFiles } from "../fileTree";

const tree: Record<string, string | null> = {
  "/repo": null,
  "/repo/.gitignore": "dist/\n*.log",
  "/repo/node_modules": null,
  "/repo/dist": null,
  "/repo/src": null,
  "/repo/src/.gitignore": "generated.ts",
  "/repo/src/generated.ts": "",
  "/repo/src/index.ts": "",
  "/repo/src/debug.log": "",
  "/repo/README.md": "",
  "/other": null,
  "/other/deep": null,
  "/other/deep/er": null,
  "/other/deep/er/notes.md": "",
  "/other/deep/locked": null,
  "/links": null,
  "/links/folder": null,
  "/links/to-folder": "symlink",
};

const children = (directory: string) => directory.endsWith("/locked") ? Promise.reject(new Error("denied")) : Promise.resolve(Object.keys(tree)
  .filter(path => path.startsWith(`${directory}/`) && !path.slice(directory.length + 1).includes("/"))
  .sort()
  .map(path => ({ name: path.slice(directory.length + 1), path })));
const typeOf = (path: string) => tree[path] === null ? "directory" : tree[path] === "symlink" ? "symlink" : "file";

jest.mock("@legendapp/spark/files", () => ({
  list: jest.fn((directory: string) => children(directory)),
  listEntries: jest.fn(async (directory: string) => (await children(directory)).map(entry => ({ ...entry, type: typeOf(entry.path) }))),
  readText: jest.fn(async (path: string) => tree[path]),
  stat: jest.fn(async (path: string) => ({ type: typeOf(path) })),
}));

beforeEach(() => jest.clearAllMocks());

it("finds the most specific containing workspace root across trailing slashes and filesystem root", () => {
  expect(findWorkspaceRoot(["/notes", "/notes/nested/"], "/notes/nested/a.md")).toBe("/notes/nested");
  expect(findWorkspaceRoot(["/notes", "/"], "/outside/a.md")).toBe("/");
  expect(findWorkspaceRoot(["/notes"], "/notes-extra/a.md")).toBeUndefined();
});

describe("listWorkspaceDirectory", () => {
  it("lists directories first and hides ignored entries", async () => {
    const root = await listWorkspaceDirectory("/repo");
    expect(root.entries.map(entry => entry.name)).toEqual(["src", ".gitignore", "README.md"]);
  });

  it("reads names and types in one call per directory and keeps symlinks as leaves", async () => {
    const links = await listWorkspaceDirectory("/links");
    expect(links.entries).toEqual([
      { isDirectory: true, name: "folder", path: "/links/folder" },
      { isDirectory: false, name: "to-folder", path: "/links/to-folder" },
    ]);
    expect(listEntries).toHaveBeenCalledTimes(1);
    expect(list).not.toHaveBeenCalled();
    expect(stat).not.toHaveBeenCalled();
  });

  it.each(["E_UNSUPPORTED_PLATFORM", "E_INVALID_ARGUMENT"])("falls back to list and stat when listEntries rejects with %s", async code => {
    jest.mocked(listEntries).mockRejectedValueOnce(Object.assign(new Error("Unsupported"), { code }));
    // Removed between the listing and its stat, as an atomic save's temporary file is.
    const stated = jest.mocked(stat).getMockImplementation()!;
    jest.mocked(stat).mockImplementation(async path => path === "/repo/README.md" ? Promise.reject(Object.assign(new Error("Not found"), { code: "E_NOT_FOUND" })) : stated(path));
    const root = await listWorkspaceDirectory("/repo");
    jest.mocked(stat).mockImplementation(stated);
    expect(root.entries.map(entry => entry.name)).toEqual(["src", ".gitignore"]);
    expect(stat).not.toHaveBeenCalledWith("/repo/node_modules");
  });

  it("rejects with other listEntries failures instead of listing again", async () => {
    const failure = Object.assign(new Error("Denied"), { code: "E_PERMISSION" });
    jest.mocked(listEntries).mockRejectedValueOnce(failure);
    await expect(listWorkspaceDirectory("/repo")).rejects.toBe(failure);
    expect(list).not.toHaveBeenCalled();
  });

  it("combines parent and nested .gitignore scopes", async () => {
    const root = await listWorkspaceDirectory("/repo");
    const src = await listWorkspaceDirectory("/repo/src", root.scopes);
    expect(src.entries.map(entry => entry.name)).toEqual([".gitignore", "index.ts"]);
    expect(src.scopes.map(scope => scope.base)).toEqual(["/repo", "/repo/src"]);
  });
});

describe("flattenWorkspaceTree", () => {
  it("keeps row paths unique when added files and folders overlap", async () => {
    const root = await listWorkspaceDirectory("/repo");
    const src = await listWorkspaceDirectory("/repo/src", root.scopes);
    const listings = new Map([["/repo", root], ["/repo/src", src]]);
    const roots = [
      { isDirectory: true, name: "repo", path: "/repo" },
      { isDirectory: true, name: "src", path: "/repo/src" },
      { isDirectory: false, name: "index.ts", path: "/repo/src/index.ts" },
    ];
    expect(flattenWorkspaceTree(roots, listings, new Set(["/repo", "/repo/src"])).map(row => row.path)).toEqual([
      "/repo", "/repo/src", "/repo/src/.gitignore", "/repo/src/index.ts", "/repo/.gitignore", "/repo/README.md",
    ]);
    expect(flattenWorkspaceTree(roots, listings, new Set(["/repo/src"])).map(row => row.path)).toEqual([
      "/repo", "/repo/src", "/repo/src/.gitignore", "/repo/src/index.ts",
    ]);
  });

  it("emits rows for expanded directories only", async () => {
    const root = await listWorkspaceDirectory("/repo");
    const listings = new Map([["/repo", root]]);
    const roots = [{ isDirectory: true, name: "repo", path: "/repo" }, { isDirectory: false, name: "a.md", path: "/x/a.md" }];

    expect(flattenWorkspaceTree(roots, listings, new Set()).map(row => row.path)).toEqual(["/repo", "/x/a.md"]);
    expect(flattenWorkspaceTree(roots, listings, new Set(["/repo"])).map(row => [row.path, row.depth, row.parent])).toEqual([
      ["/repo", 0, null],
      ["/repo/src", 1, "/repo"],
      ["/repo/.gitignore", 1, "/repo"],
      ["/repo/README.md", 1, "/repo"],
      ["/x/a.md", 0, null],
    ]);
  });
});

describe("listWorkspaceFiles", () => {
  it("lists nested files of every folder once, hiding ignored ones and skipping unreadable directories", async () => {
    const onError = jest.fn();
    const files = await listWorkspaceFiles(["/repo", "/other", "/repo/src"], onError);
    // As in the sidebar, the src root applies only its own .gitignore, so it shows debug.log.
    expect(files.sort()).toEqual([
      "/other/deep/er/notes.md", "/repo/.gitignore", "/repo/README.md", "/repo/src/.gitignore", "/repo/src/debug.log", "/repo/src/index.ts",
    ]);
    expect(onError).toHaveBeenCalledWith(new Error("denied"));
  });
});

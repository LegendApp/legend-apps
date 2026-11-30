import { openFileDialog } from "@legendapp/spark/dialogs";
import { readText, writeChunks, writeText } from "@legendapp/spark/files";
import { chooseWorkspace, createWorkspaceFile, getNewEntryDirectory, parseWorkspaceSettings, writeWorkspace } from "../workspaceFiles";

jest.mock("@legendapp/spark/files", () => ({
  getDirectory: jest.fn(async () => "/data/app/"),
  list: jest.fn(async () => [{ name: "repo.json", path: "/data/app/Workspaces/repo.json" }]),
  mkdir: jest.fn(async () => {}),
  readText: jest.fn(),
  writeChunks: jest.fn(),
  writeText: jest.fn(async () => {}),
}));
jest.mock("@legendapp/spark/dialogs", () => ({ openFileDialog: jest.fn() }));

describe("workspace files", () => {
  it("keeps valid folders and future settings keys", () => {
    expect(parseWorkspaceSettings('{"folders":["/a",3,"relative"],"theme":"dark"}')).toEqual({ folders: ["/a"], theme: "dark" });
    expect(parseWorkspaceSettings("{}")).toEqual({ folders: [] });
    expect(() => parseWorkspaceSettings("[]")).toThrow("JSON object");
  });

  it("names new workspaces after their first folder without overwriting", async () => {
    const path = await writeWorkspace({ folders: ["/src/repo", "/src/other"] });
    expect(path).toBe("/data/app/Workspaces/repo 2.json");
    expect(writeText).toHaveBeenCalledWith(path, '{\n  "folders": [\n    "/src/repo",\n    "/src/other"\n  ]\n}\n');
  });

  it("rewrites an existing workspace in place", async () => {
    await expect(writeWorkspace({ folders: [] }, "/data/app/Workspaces/w.json")).resolves.toBe("/data/app/Workspaces/w.json");
  });

  it("opens saved workspaces from the app data folder", async () => {
    jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: true });
    await expect(chooseWorkspace()).resolves.toBeNull();
    expect(openFileDialog).toHaveBeenCalledWith({ defaultPath: "/data/app/Workspaces", filters: [{ extensions: ["json"] }], selection: "files" });

    jest.mocked(openFileDialog).mockResolvedValueOnce({ canceled: false, paths: ["/data/app/Workspaces/w.json"] });
    jest.mocked(readText).mockResolvedValueOnce('{"folders":["/a","/b"]}');
    await expect(chooseWorkspace()).resolves.toEqual({ folders: ["/a", "/b"], workspacePath: "/data/app/Workspaces/w.json" });
  });

  it("reserves a distinct empty file for concurrent requests without overwriting", async () => {
    const files = new Map([["/repo/Untitled.md", "existing content"]]);
    jest.mocked(writeChunks).mockImplementation(async (path, _chunks, options) => {
      expect(options).toEqual({ mode: "createNew" });
      if (files.has(path)) throw Object.assign(new Error("Already exists"), { code: "E_ALREADY_EXISTS" });
      files.set(path, "");
      return 0;
    });

    const created = await Promise.all([
      createWorkspaceFile("/repo", "Untitled.md"),
      createWorkspaceFile("/repo", "Untitled.md"),
    ]);
    expect(created.sort()).toEqual(["/repo/Untitled 2.md", "/repo/Untitled 3.md"]);
    expect(files.get("/repo/Untitled.md")).toBe("existing content");
  });

  it.each([["/", "/Untitled.md"], ["/repo/", "/repo/Untitled.md"]])(
    "creates a canonical tab path under a root with a trailing slash (%s)",
    async (root, path) => {
      jest.mocked(writeChunks).mockResolvedValueOnce(0);
      await expect(createWorkspaceFile(root, "Untitled.md")).resolves.toBe(path);
      expect(writeChunks).toHaveBeenLastCalledWith(path, [], { mode: "createNew" });
    },
  );

  it("creates new entries beside the open file in a root folder, else in the first root", () => {
    expect(getNewEntryDirectory(["/a", "/b"], "/b/docs/x.md")).toBe("/b/docs");
    expect(getNewEntryDirectory(["/a", "/b"], "/bc/x.md")).toBe("/a");
    expect(getNewEntryDirectory(["/a"], null)).toBe("/a");
    expect(getNewEntryDirectory([], "/a/x.md")).toBeNull();
  });
});

import type { DiffFileSummary } from "@legend-apps/diff-parser";
import { mirrorDataSource } from "../../viewer/__tests__/dataSourceMirror";
import { DiffSidebarDataSource } from "../diffSidebarDataSource";

function createFiles(paths: readonly string[]) {
  return paths.map((path, index) => ({ index, path }) as DiffFileSummary);
}

const files = createFiles(["a/x.ts", "a/b/y.ts", "a/z.ts", "c/w.ts", "c/v.ts"]);

describe("DiffSidebarDataSource", () => {
  it("keys folders and files by path", () => {
    const source = new DiffSidebarDataSource(files, new Set());

    expect(mirrorDataSource(source).getKeys()).toEqual([
      "folder:a:a/x.ts",
      "file:a/x.ts",
      "folder:a/b:a/b/y.ts",
      "file:a/b/y.ts",
      "folder:a:a/z.ts",
      "file:a/z.ts",
      "folder:c:c/w.ts",
      "file:c/w.ts",
      "file:c/v.ts",
    ]);
  });

  it("splices only a collapsed folder's files and keeps every other key", () => {
    const source = new DiffSidebarDataSource(files, new Set());
    const mirror = mirrorDataSource(source);

    source.update(files, new Set(["c"]));
    source.update(files, new Set(["a", "c"]));
    source.update(files, new Set(["a"]));

    expect(mirror.getOperations()).toEqual([
      [
        { type: "update", index: 6, count: 1, layout: "preserve" },
        { type: "splice", index: 7, deleteCount: 2, insertCount: 0 },
      ],
      [
        { type: "update", index: 0, count: 1, layout: "preserve" },
        { type: "splice", index: 1, deleteCount: 1, insertCount: 0 },
        { type: "update", index: 3, count: 1, layout: "preserve" },
        { type: "splice", index: 4, deleteCount: 1, insertCount: 0 },
      ],
      [
        { type: "update", index: 4, count: 1, layout: "preserve" },
        { type: "splice", index: 5, deleteCount: 0, insertCount: 2 },
      ],
    ]);
    expect(mirror.getKeys()).toEqual([
      "folder:a:a/x.ts",
      "folder:a/b:a/b/y.ts",
      "file:a/b/y.ts",
      "folder:a:a/z.ts",
      "folder:c:c/w.ts",
      "file:c/w.ts",
      "file:c/v.ts",
    ]);
    expect(source.getItem(0)).toMatchObject({ collapsed: true, title: "a", type: "folder" });
    expect(source.getItem(4)).toMatchObject({ collapsed: false, title: "c", type: "folder" });
  });

  it("resets the rows when the file list changes and skips unchanged updates", () => {
    const collapsed = new Set(["a/b"]);
    const source = new DiffSidebarDataSource(files, collapsed);
    const mirror = mirrorDataSource(source);

    source.update(files, collapsed);
    const nextFiles = createFiles(["a/x.ts", "a/b/y.ts", "a/b/u.ts"]);
    source.update(nextFiles, collapsed);

    expect(mirror.getOperations()).toEqual([[{ type: "reset" }]]);
    expect(mirror.getKeys()).toEqual(["folder:a:a/x.ts", "file:a/x.ts", "folder:a/b:a/b/y.ts"]);
  });

  // Show Only Hunks reloads the document: the same paths arrive as a new file list while a folder
  // collapse resets. Splicing every row out and back in left the List rendering a surviving row at
  // its old offset over the row now there, so a click landed on the wrong file.
  it("resets rather than re-splicing surviving keys when a reload expands a collapsed folder", () => {
    const source = new DiffSidebarDataSource(files, new Set(["a"]));
    const mirror = mirrorDataSource(source);

    source.update(createFiles(files.map((file) => file.path)), new Set());

    expect(mirror.getOperations()).toEqual([[{ type: "reset" }]]);
    expect(mirror.getKeys()).toEqual(mirrorDataSource(new DiffSidebarDataSource(files, new Set())).getKeys());
  });
});

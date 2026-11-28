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

  it("replaces the rows when the file list changes and skips unchanged updates", () => {
    const collapsed = new Set(["a/b"]);
    const source = new DiffSidebarDataSource(files, collapsed);
    const mirror = mirrorDataSource(source);

    source.update(files, collapsed);
    const nextFiles = createFiles(["a/x.ts", "a/b/y.ts", "a/b/u.ts"]);
    source.update(nextFiles, collapsed);

    expect(mirror.getOperations()).toEqual([
      [{ type: "splice", index: 0, deleteCount: 8, insertCount: 3 }],
    ]);
    expect(mirror.getKeys()).toEqual(["folder:a:a/x.ts", "file:a/x.ts", "folder:a/b:a/b/y.ts"]);
  });
});

import type { DiffFileSummary } from "@legend-apps/diff-parser";
import { DiffUnifiedInlineMergeDataSource, type DiffUnifiedLayout } from "../diffUnifiedInlineMergeDataSource";
import { mirrorDataSource } from "./dataSourceMirror";

function createFile(index: number, rowStart: number, rowCount: number) {
  return { index, path: `src/${index}.ts`, rowCount, rowStart } as DiffFileSummary;
}

const files = [createFile(0, 0, 3), createFile(1, 3, 4), createFile(2, 7, 2)];
const noMerge = new Map<number, readonly number[]>();

function layout(overrides: Partial<DiffUnifiedLayout> = {}): DiffUnifiedLayout {
  return {
    collapsedFileIndexes: new Set(),
    files,
    itemCount: 9,
    mergeItemIndexesByFileIndex: noMerge,
    ...overrides,
  };
}

function getItems(source: DiffUnifiedInlineMergeDataSource) {
  return Array.from({ length: source.getLength() }, (_, index) => source.getItem(index));
}

describe("DiffUnifiedInlineMergeDataSource", () => {
  it("reads document rows by index with stable keys", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout());

    expect(getItems(source)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(source.getKey(4)).toBe("unified:4");
    expect(source.getKey(9)).toBe("unified:missing:9");
    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 3], [2, 7]]);
  });

  it("splices only a toggled file's body on collapse and expand", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout());
    const mirror = mirrorDataSource(source);

    source.update(layout({ collapsedFileIndexes: new Set([1]) }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, 7, 8]);
    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 3], [2, 4]]);

    source.update(layout({ collapsedFileIndexes: new Set([0, 1]) }));
    expect(getItems(source)).toEqual([0, 3, 7, 8]);

    source.update(layout({ collapsedFileIndexes: new Set([0]) }));
    expect(getItems(source)).toEqual([0, 3, 4, 5, 6, 7, 8]);

    expect(mirror.getOperations()).toEqual([
      [{ type: "splice", index: 4, deleteCount: 3, insertCount: 0 }],
      [{ type: "splice", index: 1, deleteCount: 2, insertCount: 0 }],
      [{ type: "splice", index: 2, deleteCount: 0, insertCount: 3 }],
    ]);
    expect(mirror.batches.map((batch) => batch.revision)).toEqual([1, 2, 3]);
  });

  it("swaps a file body for merge rows and splices merge row changes", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout());
    const mirror = mirrorDataSource(source);

    source.update(layout({ mergeItemIndexesByFileIndex: new Map([[1, [-1, -2]]]) }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, -1, -2, 7, 8]);
    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 3], [2, 6]]);

    source.update(layout({ mergeItemIndexesByFileIndex: new Map([[1, [-1, -2, -3]]]) }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, -1, -2, -3, 7, 8]);

    const collapsed = new Set([1]);
    const merged = new Map([[1, [-1]]]);
    source.update(layout({ collapsedFileIndexes: collapsed, mergeItemIndexesByFileIndex: merged }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, 7, 8]);

    source.update(layout({ collapsedFileIndexes: new Set(), mergeItemIndexesByFileIndex: merged }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, -1, 7, 8]);

    source.update(layout());
    expect(getItems(source)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);

    expect(mirror.getOperations()).toEqual([
      [{ type: "splice", index: 4, deleteCount: 3, insertCount: 2 }],
      [{ type: "update", index: 4, count: 2, layout: "invalidate" }, { type: "splice", index: 6, deleteCount: 0, insertCount: 1 }],
      [{ type: "splice", index: 4, deleteCount: 3, insertCount: 0 }],
      [{ type: "splice", index: 4, deleteCount: 0, insertCount: 1 }],
      [{ type: "splice", index: 4, deleteCount: 1, insertCount: 3 }],
    ]);
    expect(source.getKey(4)).toBe("unified:4");
  });

  it("does not publish when no file changes", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout({ collapsedFileIndexes: new Set([2]) }));
    const mirror = mirrorDataSource(source);

    source.update(layout({ collapsedFileIndexes: new Set([2]) }));

    expect(source.getRevision()).toBe(0);
    expect(mirror.batches).toEqual([]);
  });

  it("appends streamed rows after the rows a growing file already had", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout({
      files: [createFile(0, 0, 3), createFile(1, 3, 2)],
      itemCount: 5,
    }));
    const mirror = mirrorDataSource(source);

    source.update(layout());

    expect(getItems(source)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(mirror.getOperations()).toEqual([
      [{ type: "splice", index: 5, deleteCount: 0, insertCount: 4 }],
    ]);
  });

  it("keeps listed rows that a streamed file summary regroups", () => {
    const source = new DiffUnifiedInlineMergeDataSource(layout({ files: [createFile(0, 0, 3)], itemCount: 7 }));
    const mirror = mirrorDataSource(source);

    // Rows 3-6 were listed outside every file; file 1's summary now claims them.
    source.update(layout());
    expect(getItems(source)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    // A tail whose removed rows don't come back is one splice.
    source.update(layout({ collapsedFileIndexes: new Set([2]), files: [...files, createFile(3, 9, 2)], itemCount: 11 }));
    expect(getItems(source)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 9, 10]);

    expect(mirror.getOperations()).toEqual([
      [{ type: "update", index: 3, count: 4, layout: "invalidate" }, { type: "splice", index: 7, deleteCount: 0, insertCount: 2 }],
      [{ type: "splice", index: 8, deleteCount: 1, insertCount: 2 }],
    ]);
  });

  it("keeps rows outside file summaries and clamps files to the loaded row count", () => {
    expect(getItems(new DiffUnifiedInlineMergeDataSource(layout({ files: [], itemCount: 3 })))).toEqual([0, 1, 2]);
    expect(getItems(new DiffUnifiedInlineMergeDataSource(layout({
      collapsedFileIndexes: new Set([1]),
      files: [createFile(1, 2, 2)],
      itemCount: 6,
    })))).toEqual([0, 1, 2, 4, 5]);
    expect(getItems(new DiffUnifiedInlineMergeDataSource(layout({ itemCount: 5 })))).toEqual([0, 1, 2, 3, 4]);
  });
});

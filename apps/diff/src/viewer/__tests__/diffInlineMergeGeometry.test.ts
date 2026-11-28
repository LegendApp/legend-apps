import type { DataSourceMutationBatch, LegendListDataSource } from "@legendapp/list/react-native";
import type { DiffFileSummary } from "@legend-apps/diff-parser";
import { type DiffMergeConflictFile, type DiffMergeDisplayRow, createDiffMergeHunkDisplayModel } from "../../diffMerge";
import { type DiffInlineMergeRow, createDiffInlineMergeItemIndexAllocator, createInlineRowsForFile } from "../diffInlineMergeModel";
import { DiffSideBySideInlineMergeDataSource, type DiffSideBySideProjectionDataSource } from "../diffSideBySideInlineMergeDataSource";
import { DiffUnifiedInlineMergeDataSource } from "../diffUnifiedInlineMergeDataSource";
import { measureDataSource } from "./dataSourceMirror";

const rowHeight = 20;
const hunkHeaderHeight = 24;
// File 0 (rows 0-3) holds the conflict; file 1 (rows 4-6) sits below it.
const files = [
  { index: 0, path: "src/Conflict.ts", rowStart: 0, rowCount: 4 },
  { index: 1, path: "src/Below.ts", rowStart: 4, rowCount: 3 },
] as DiffFileSummary[];
const mergeFile = { path: "src/Conflict.ts" } as DiffMergeConflictFile;
const fullRows: DiffMergeDisplayRow[] = [
  { kind: "line", leftChangeType: "modify", leftText: "before", rightText: "after", lineNumber: 1 },
  { kind: "line", leftText: "context", rightText: "context", lineNumber: 2 },
];

// Mirrors useDiffInlineMergeModel: Show Only Hunks rebuilds the merge rows at the same item indexes.
function createMergeItems(showOnlyHunks: boolean, allocator = createDiffInlineMergeItemIndexAllocator()) {
  const rowByItemIndex = new Map<number, DiffInlineMergeRow>();
  const model = showOnlyHunks ? createDiffMergeHunkDisplayModel(fullRows, []) : { conflictRanges: [], rows: fullRows };
  const itemIndexes = createInlineRowsForFile({
    file: mergeFile,
    getMergeItemIndex: allocator.getItemIndex,
    model,
    rowByItemIndex,
    sourceFileIndex: 0,
    sourceRowIndex: 0,
  });
  return { allocator, itemIndexesByFileIndex: new Map([[0, itemIndexes]]), rowByItemIndex };
}

function expectJumpBelowConflict(
  source: LegendListDataSource<number | undefined> & { getListIndexByFileIndex(): ReadonlyMap<number, number> },
  toggle: (items: ReturnType<typeof createMergeItems>) => void,
  allocator: ReturnType<typeof createDiffInlineMergeItemIndexAllocator>,
) {
  let rowByItemIndex = createMergeItems(false, allocator).rowByItemIndex;
  const getSize = (index: number) => {
    const row = rowByItemIndex.get(source.getItem(index) ?? 0)?.row;
    return rowHeight + (row?.hunkHeader ? hunkHeaderHeight : 0);
  };
  const measured = measureDataSource(source, getSize);
  measured.measureAll();
  const keys = Array.from({ length: source.getLength() }, (_, index) => source.getKey(index));

  const showOnlyHunks = createMergeItems(true, allocator);
  rowByItemIndex = showOnlyHunks.rowByItemIndex;
  toggle(showOnlyHunks);

  // The header row keeps its key and count but grows by the hunk header height.
  expect(keys.map((_, index) => source.getKey(index))).toEqual(keys);
  const target = source.getListIndexByFileIndex().get(1)!;
  expect(measured.offsetOf(target)).toBe(3 * rowHeight + hunkHeaderHeight);
}

function expectUnifiedJump(initialItemCount: number) {
  const initial = createMergeItems(false);
  const layout = { collapsedFileIndexes: new Set<number>(), files, itemCount: 7 };
  const source = new DiffUnifiedInlineMergeDataSource({
    ...layout,
    itemCount: initialItemCount,
    mergeItemIndexesByFileIndex: initial.itemIndexesByFileIndex,
  });
  expectJumpBelowConflict(
    source,
    (items) => source.update({ ...layout, mergeItemIndexesByFileIndex: items.itemIndexesByFileIndex }),
    initial.allocator,
  );
}

function expectSideBySideJump(
  toggle: (source: DiffSideBySideInlineMergeDataSource, items: ReturnType<typeof createMergeItems>) => void,
) {
  const base: DiffSideBySideProjectionDataSource = {
    getDocumentGeneration: () => 0,
    getFileLocation: (fileIndex) => ({ collapsed: false, listIndex: fileIndex === 0 ? 0 : 4 }),
    getItem: (index) => index,
    getKey: (index) => String(index),
    getLength: () => 7,
    getRevision: () => 0,
    subscribe: (_listener: (batch: DataSourceMutationBatch) => void) => () => undefined,
  };
  const initial = createMergeItems(false);
  const source = new DiffSideBySideInlineMergeDataSource(base, files, initial.itemIndexesByFileIndex);
  expectJumpBelowConflict(source, (items) => toggle(source, items), initial.allocator);
}

describe("inline merge row geometry", () => {
  it("unified invalidates retained merge rows when Show Only Hunks adds a hunk header", () => {
    expectUnifiedJump(7);
  });

  it("unified invalidates retained merge rows rebuilt while the row cap grows", () => {
    expectUnifiedJump(5);
  });

  it("side-by-side invalidates retained merge rows when Show Only Hunks adds a hunk header", () => {
    expectSideBySideJump((source, items) => source.setMergeItemIndexes(items.itemIndexesByFileIndex));
  });

  it("side-by-side invalidates retained merge rows rebuilt with new file summaries", () => {
    expectSideBySideJump((source, items) => source.update([...files], items.itemIndexesByFileIndex));
  });
});

import type { DiffFileSummary } from "@legend-apps/diff-parser";
import type { DiffMergeConflictFile, DiffMergeDisplayModel, DiffMergeDisplayRow } from "../../diffMerge";
import type { DiffInlineMergeRow } from "../diffInlineMergeModel";
import { createDiffInlineMergeItemIndexAllocator, createInlineRowsForFile, getMergeFileForDiffFile } from "../diffInlineMergeModel";

function createFile(overrides: Partial<DiffFileSummary>): DiffFileSummary {
  return {
    additions: 0,
    deletions: 0,
    index: 0,
    isBinary: false,
    oldPath: "",
    path: "src/App.tsx",
    rowCount: 1,
    rowStart: 0,
    status: "modified",
    ...overrides,
  };
}

function createMergeRow(overrides: Partial<DiffMergeDisplayRow> = {}): DiffMergeDisplayRow {
  return {
    kind: "line",
    leftText: "ours",
    lineNumber: 1,
    rightText: "theirs",
    ...overrides,
  };
}

function createMergeFile(path: string): DiffMergeConflictFile {
  return {
    conflictRanges: [],
    displayRows: [],
    markerBlocks: [],
    path,
    stages: [],
  };
}

function createMergeModel(labels: readonly string[]): DiffMergeDisplayModel {
  return {
    conflictRanges: [],
    rows: labels.map((label, index) => createMergeRow({
      leftText: `${label}:left`,
      lineNumber: index + 1,
      rightText: `${label}:right`,
    })),
  };
}

describe("diffInlineMergeModel", () => {
  it("maps inline merge rows to their source file", () => {
    const mergeFile = createMergeFile("src/Conflict.ts");
    const rowByItemIndex = new Map<number, DiffInlineMergeRow>();

    const itemIndexes = createInlineRowsForFile({
      file: mergeFile,
      getMergeItemIndex: createDiffInlineMergeItemIndexAllocator().getItemIndex,
      model: createMergeModel(["ours", "theirs"]),
      rowByItemIndex,
      sourceFileIndex: 1,
      sourceRowIndex: 3,
    });

    // Bug caught: active file tracking jumps to the wrong file when inline merge rows replace source rows.
    expect(itemIndexes).toEqual([-1, -2]);
    expect(rowByItemIndex.get(-1)?.sourceFileIndex).toBe(1);
    expect(rowByItemIndex.get(-1)?.sourceRowIndex).toBe(3);
  });

  it("matches renamed conflict files by their old path", () => {
    const file = createFile({ oldPath: "src/OldConflict.ts", path: "src/NewConflict.ts", status: "renamed" });
    const mergeFile = createMergeFile("src/OldConflict.ts");

    // Bug caught: renamed conflicted files lose inline merge controls when the diff path changes.
    expect(getMergeFileForDiffFile(new Map([[mergeFile.path, mergeFile]]), file)).toBe(mergeFile);
  });

  it("keeps later merge file item indexes stable when an earlier file changes row count", () => {
    const allocator = createDiffInlineMergeItemIndexAllocator();
    const createRows = (path: string, labels: readonly string[]) => createInlineRowsForFile({
      file: createMergeFile(path),
      getMergeItemIndex: allocator.getItemIndex,
      model: createMergeModel(labels),
      rowByItemIndex: new Map(),
      sourceFileIndex: 0,
      sourceRowIndex: 0,
    });

    expect(createRows("src/First.ts", ["first-a", "first-b"])).toEqual([-1, -2]);
    expect(createRows("src/Second.ts", ["second-a", "second-b"])).toEqual([-3, -4]);
    expect(createRows("src/First.ts", ["first-a"])).toEqual([-1]);
    expect(createRows("src/Second.ts", ["second-a", "second-b"])).toEqual([-3, -4]);
    expect(allocator.locationByItemIndex.get(-3)).toEqual({ filePath: "src/Second.ts", rowIndex: 0 });
  });
});

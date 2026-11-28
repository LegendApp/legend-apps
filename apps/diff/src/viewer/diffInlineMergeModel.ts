import type { DiffFileSummary } from "@legend-apps/diff-parser";
import type { DataSourceOperation } from "@legendapp/list/react-native";
import type { DiffMergeConflictFile, DiffMergeDisplayModel, DiffMergeDisplayRow } from "../diffMerge";

export type DiffInlineMergeRow = {
  file: DiffMergeConflictFile;
  itemIndex: number;
  row: DiffMergeDisplayRow;
  rowIndex: number;
  sourceFileIndex: number;
  sourceRowIndex: number;
};

export type DiffInlineMergeItemIndexAllocator = {
  getItemIndex: (filePath: string, rowIndex: number) => number;
  locationByItemIndex: ReadonlyMap<number, { filePath: string; rowIndex: number }>;
};

export function createDiffInlineMergeItemIndexAllocator(): DiffInlineMergeItemIndexAllocator {
  const itemIndexesByFilePath = new Map<string, number[]>();
  const locationByItemIndex = new Map<number, { filePath: string; rowIndex: number }>();
  let nextItemIndex = -1;
  return {
    getItemIndex: (filePath, rowIndex) => {
      let itemIndexes = itemIndexesByFilePath.get(filePath);
      if (!itemIndexes) {
        itemIndexes = [];
        itemIndexesByFilePath.set(filePath, itemIndexes);
      }
      let itemIndex = itemIndexes[rowIndex];
      if (itemIndex === undefined) {
        itemIndex = nextItemIndex;
        nextItemIndex -= 1;
        itemIndexes[rowIndex] = itemIndex;
        locationByItemIndex.set(itemIndex, { filePath, rowIndex });
      }
      return itemIndex;
    },
    locationByItemIndex,
  };
}

export function createInlineRowsForFile({
  file,
  getMergeItemIndex,
  model,
  rowByItemIndex,
  sourceFileIndex,
  sourceRowIndex,
}: {
  file: DiffMergeConflictFile;
  getMergeItemIndex: (filePath: string, rowIndex: number) => number;
  model: DiffMergeDisplayModel | undefined;
  rowByItemIndex: Map<number, DiffInlineMergeRow>;
  sourceFileIndex: number;
  sourceRowIndex: number;
}) {
  const itemIndexes: number[] = [];
  if (model && model.rows.length > 0) {
    for (let rowIndex = 0; rowIndex < model.rows.length; rowIndex += 1) {
      const itemIndex = getMergeItemIndex(file.path, rowIndex);
      itemIndexes.push(itemIndex);
      rowByItemIndex.set(itemIndex, {
        file,
        itemIndex,
        row: model.rows[rowIndex],
        rowIndex,
        sourceFileIndex,
        sourceRowIndex,
      });
    }
  }
  return itemIndexes;
}

export function getMergeFileForDiffFile(
  mergeFileByPath: ReadonlyMap<string, DiffMergeConflictFile>,
  file: DiffFileSummary | undefined,
) {
  if (!file) {
    return undefined;
  }
  return mergeFileByPath.get(file.path) ?? (file.oldPath ? mergeFileByPath.get(file.oldPath) : undefined);
}

type FileBody = { bodyCount: number; mergeItemIndexes: readonly number[] | null };

// Operations for a file's body after its header row. Document rows and positional merge rows keep
// their keys up to the shorter body, so only a switch between the two replaces the whole body. A new
// merge model can change a retained merge row's height (a hunk header), so retained merge rows are
// invalidated.
export function createFileBodyOperations(headerIndex: number, previous: FileBody, next: FileBody) {
  const isMerge = next.mergeItemIndexes !== null;
  const retainedCount = (previous.mergeItemIndexes !== null) === isMerge ? Math.min(previous.bodyCount, next.bodyCount) : 0;
  const operations: DataSourceOperation[] = [];
  if (isMerge && retainedCount > 0 && previous.mergeItemIndexes !== next.mergeItemIndexes) {
    operations.push({ type: "update", index: headerIndex + 1, count: retainedCount, layout: "invalidate" });
  }
  if (previous.bodyCount !== retainedCount || next.bodyCount !== retainedCount) {
    operations.push({
      type: "splice",
      index: headerIndex + 1 + retainedCount,
      deleteCount: previous.bodyCount - retainedCount,
      insertCount: next.bodyCount - retainedCount,
    });
  }
  return operations;
}

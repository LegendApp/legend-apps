import type { DiffFileSummary } from "@legend-apps/diff-parser";
import type {
  DataSourceMutationBatch,
  DataSourceOperation,
  LegendListDataSource,
} from "@legendapp/list/react-native";
import { createFileBodyOperations, createTailOperations } from "./diffInlineMergeModel";

type MutationListener = (batch: DataSourceMutationBatch) => void;
type UnifiedItemIndex = number | undefined;

export type DiffUnifiedLayout = {
  collapsedFileIndexes: ReadonlySet<number>;
  files: readonly DiffFileSummary[];
  itemCount: number;
  mergeItemIndexesByFileIndex: ReadonlyMap<number, readonly number[]>;
};

// One header row plus a body of document rows, or of merge rows when the file has an inline merge.
// Rows outside every file summary form segments with fileIndex -1 that never collapse.
type Segment = {
  collapsed: boolean;
  fileIndex: number;
  mergeItemIndexes: readonly number[] | null;
  outputCount: number;
  outputStart: number;
  rowCount: number;
  rowStart: number;
};

function getBodyCount(segment: Pick<Segment, "collapsed" | "mergeItemIndexes" | "rowCount">) {
  return segment.collapsed ? 0 : segment.mergeItemIndexes ? segment.mergeItemIndexes.length : segment.rowCount - 1;
}

function createSegments({ collapsedFileIndexes, files, itemCount, mergeItemIndexesByFileIndex }: DiffUnifiedLayout) {
  const segments: Segment[] = [];
  let outputStart = 0;
  let cursor = 0;
  const push = (fileIndex: number, rowStart: number, rowEnd: number) => {
    const segment: Segment = {
      collapsed: fileIndex >= 0 && collapsedFileIndexes.has(fileIndex),
      fileIndex,
      mergeItemIndexes: mergeItemIndexesByFileIndex.get(fileIndex) ?? null,
      outputCount: 0,
      outputStart,
      rowCount: rowEnd - rowStart,
      rowStart,
    };
    segment.outputCount = 1 + getBodyCount(segment);
    segments.push(segment);
    outputStart += segment.outputCount;
    cursor = rowEnd;
  };
  for (const file of files) {
    const rowStart = Math.max(cursor, Math.floor(file.rowStart));
    const rowEnd = Math.min(itemCount, rowStart + Math.max(0, Math.floor(file.rowCount)));
    if (rowStart > cursor && cursor < itemCount) {
      push(-1, cursor, Math.min(rowStart, itemCount));
    }
    if (rowEnd > rowStart) {
      push(file.index, rowStart, rowEnd);
    }
  }
  if (cursor < itemCount) {
    push(-1, cursor, itemCount);
  }
  return segments;
}

function lengthOf(segments: readonly Segment[]) {
  const last = segments[segments.length - 1];
  return last ? last.outputStart + last.outputCount : 0;
}

function findSegment(
  segments: readonly Segment[],
  index: number,
  start: "outputStart" | "rowStart",
  count: "outputCount" | "rowCount",
) {
  let low = 0;
  let high = segments.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    const segment = segments[middle];
    if (index < segment[start]) {
      high = middle;
    } else if (index >= segment[start] + segment[count]) {
      low = middle + 1;
    } else {
      return segment;
    }
  }
  return undefined;
}

function getItem(segments: readonly Segment[], index: number) {
  const segment = findSegment(segments, index, "outputStart", "outputCount");
  if (!segment) {
    return undefined;
  }
  const localIndex = index - segment.outputStart;
  return segment.mergeItemIndexes && localIndex > 0
    ? segment.mergeItemIndexes[localIndex - 1]
    : segment.rowStart + localIndex;
}

function getKey(segments: readonly Segment[], index: number) {
  const itemIndex = getItem(segments, index);
  return itemIndex === undefined
    ? `unified:missing:${index}`
    : `unified:${itemIndex}`;
}

function isSameSegment(left: Segment, right: Segment) {
  return left.fileIndex === right.fileIndex
    && left.rowStart === right.rowStart
    && left.outputCount === right.outputCount
    && (left.mergeItemIndexes === null) === (right.mergeItemIndexes === null);
}

export class DiffUnifiedInlineMergeDataSource implements LegendListDataSource<UnifiedItemIndex> {
  private readonly listeners = new Set<MutationListener>();
  private layout: DiffUnifiedLayout;
  private segments: Segment[];
  private revision = 0;

  constructor(layout: DiffUnifiedLayout) {
    this.layout = layout;
    this.segments = createSegments(layout);
  }

  getLength() {
    return lengthOf(this.segments);
  }

  getItem(index: number) {
    return getItem(this.segments, index);
  }

  getKey(index: number) {
    return getKey(this.segments, index);
  }

  getRevision() {
    return this.revision;
  }

  subscribe(listener: MutationListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getListIndexByFileIndex() {
    const indexes = new Map<number, number>();
    for (const segment of this.segments) {
      if (segment.fileIndex >= 0) {
        indexes.set(segment.fileIndex, segment.outputStart);
      }
    }
    return indexes;
  }

  /** The list index of a document row, or undefined while it is collapsed, replaced by merge rows, or not loaded. */
  getListIndexForRow(rowIndex: number) {
    const segment = findSegment(this.segments, rowIndex, "rowStart", "rowCount");
    const localIndex = segment ? rowIndex - segment.rowStart : -1;
    return segment && (localIndex === 0 || (!segment.collapsed && !segment.mergeItemIndexes))
      ? segment.outputStart + localIndex
      : undefined;
  }

  update(layout: DiffUnifiedLayout) {
    const previous = this.layout;
    this.layout = layout;
    if (layout.files !== previous.files || layout.itemCount !== previous.itemCount) {
      this.replaceFromFirstChangedSegment(createSegments(layout));
    } else {
      this.applyFileChanges(layout);
    }
  }

  // Collapse and merge changes keep every file's rows, so each changed file splices only its own body.
  private applyFileChanges({ collapsedFileIndexes, mergeItemIndexesByFileIndex }: DiffUnifiedLayout) {
    const previousLength = this.getLength();
    const operations: DataSourceOperation[] = [];
    let outputStart = 0;
    for (const segment of this.segments) {
      segment.outputStart = outputStart;
      if (segment.fileIndex >= 0) {
        const collapsed = collapsedFileIndexes.has(segment.fileIndex);
        const mergeItemIndexes = mergeItemIndexesByFileIndex.get(segment.fileIndex) ?? null;
        const nextBodyCount = getBodyCount({ collapsed, mergeItemIndexes, rowCount: segment.rowCount });
        operations.push(...createFileBodyOperations(
          outputStart,
          { bodyCount: getBodyCount(segment), mergeItemIndexes: segment.mergeItemIndexes },
          { bodyCount: nextBodyCount, mergeItemIndexes },
        ));
        segment.collapsed = collapsed;
        segment.mergeItemIndexes = mergeItemIndexes;
        segment.outputCount = 1 + nextBodyCount;
      }
      outputStart += segment.outputCount;
    }
    this.publish(previousLength, operations);
  }

  // New document rows or file summaries arrive at the tail while a diff streams in.
  private replaceFromFirstChangedSegment(next: Segment[]) {
    const previous = this.segments;
    let ordinal = 0;
    while (ordinal < previous.length && ordinal < next.length && isSameSegment(previous[ordinal], next[ordinal])) {
      ordinal += 1;
    }
    const left = previous[ordinal];
    const right = next[ordinal];
    // A growing file keeps the rows it already had.
    const retainedCount = left && right && left.fileIndex === right.fileIndex && left.rowStart === right.rowStart
      ? left.collapsed === right.collapsed && (left.mergeItemIndexes === null) === (right.mergeItemIndexes === null)
        ? Math.min(left.outputCount, right.outputCount)
        : 1
      : 0;
    const start = (right?.outputStart ?? lengthOf(next)) + retainedCount;
    const previousLength = lengthOf(previous);
    const length = lengthOf(next);
    this.segments = next;
    // Retained merge rows that were rebuilt keep their keys, so their cached sizes need invalidating.
    const operations: DataSourceOperation[] = [];
    for (let retained = 0; retained < ordinal + (retainedCount > 0 ? 1 : 0); retained += 1) {
      const bodyCount = retained < ordinal ? getBodyCount(next[retained]) : retainedCount - 1;
      operations.push(...createFileBodyOperations(
        next[retained].outputStart,
        { bodyCount, mergeItemIndexes: previous[retained].mergeItemIndexes },
        { bodyCount, mergeItemIndexes: next[retained].mergeItemIndexes },
      ));
    }
    const tail = createTailOperations(start, previousLength, length, (index) => getKey(next, index), (index) => getKey(previous, index));
    this.publish(previousLength, tail[0]?.type === "reset" ? tail : [...operations, ...tail]);
  }

  private publish(previousLength: number, operations: DataSourceOperation[]) {
    if (operations.length > 0) {
      const previousRevision = this.revision;
      this.revision += 1;
      const batch: DataSourceMutationBatch = {
        previousRevision,
        revision: this.revision,
        previousLength,
        length: this.getLength(),
        operations,
      };
      this.listeners.forEach((listener) => listener(batch));
    }
  }
}

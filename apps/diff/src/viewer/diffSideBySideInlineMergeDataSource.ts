import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from "@legendapp/list/react-native";
import type { DiffFileSummary } from "@legend-apps/diff-parser";
import { createFileBodyOperations, createTailOperations } from "./diffInlineMergeModel";

type MutationListener = (batch: DataSourceMutationBatch) => void;

export type DiffSideBySideProjectionDataSource = LegendListDataSource<number | undefined> & {
  getDocumentGeneration(): number;
  getFileLocation(fileIndex: number): {
    collapsed: boolean;
    listIndex: number;
  };
};

type FileLayout = {
  baseCount: number;
  collapsed: boolean;
  baseStart: number;
  fileIndex: number;
  mergeItemIndexes: readonly number[] | null;
  outputCount: number;
  outputStart: number;
};

export class DiffSideBySideInlineMergeDataSource implements LegendListDataSource<number | undefined> {
  private readonly listeners = new Set<MutationListener>();
  private readonly unsubscribeBase: () => void;
  private layouts: FileLayout[] = [];
  private documentGeneration: number;
  private mergeItemIndexesByFileIndex = new Map<number, readonly number[]>();
  private revision = 0;

  constructor(
    private readonly base: DiffSideBySideProjectionDataSource,
    private files: readonly DiffFileSummary[],
    mergeItemIndexesByFileIndex: ReadonlyMap<number, readonly number[]> = new Map(),
  ) {
    this.mergeItemIndexesByFileIndex = new Map(mergeItemIndexesByFileIndex);
    this.layouts = this.createLayouts();
    this.documentGeneration = base.getDocumentGeneration();
    this.unsubscribeBase = base.subscribe((batch) => {
      const nextDocumentGeneration = base.getDocumentGeneration();
      if (nextDocumentGeneration !== this.documentGeneration) {
        const previousLayouts = this.layouts;
        this.layouts = this.createLayouts();
        this.publishDocumentRefresh(previousLayouts, this.layouts, batch);
      } else {
        this.forwardBaseSplice(batch);
      }
      this.documentGeneration = nextDocumentGeneration;
    });
  }

  getLength() {
    const finalLayout = this.layouts[this.layouts.length - 1];
    return finalLayout ? finalLayout.outputStart + finalLayout.outputCount : 0;
  }

  getItem(index: number) {
    return this.getItemIn(this.layouts, index);
  }

  getKey(index: number) {
    return this.getKeyIn(this.layouts, index);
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

  setMergeItemIndexes(next: ReadonlyMap<number, readonly number[]>) {
    this.update(this.files, next);
  }

  update(
    files: readonly DiffFileSummary[],
    mergeItemIndexesByFileIndex: ReadonlyMap<number, readonly number[]>,
  ) {
    this.mergeItemIndexesByFileIndex = new Map(mergeItemIndexesByFileIndex);
    if (files !== this.files) {
      const previousLayouts = this.layouts;
      this.files = files;
      this.layouts = this.createLayouts();
      this.publishFromFirstChangedLayout(previousLayouts, this.layouts);
    } else {
      this.applyMergeChanges();
    }
  }

  getListIndexByFileIndex() {
    const indexes = new Map<number, number>();
    for (const layout of this.layouts) {
      indexes.set(layout.fileIndex, layout.outputStart);
    }
    return indexes;
  }

  getBaseRange(start: number, count: number) {
    const safeStart = Math.max(0, Math.floor(start));
    const safeEnd = Math.min(this.getLength(), safeStart + Math.max(0, Math.ceil(count)));
    let baseStart = Number.POSITIVE_INFINITY;
    let baseEnd = Number.NEGATIVE_INFINITY;
    for (const layout of this.layouts) {
      const overlapStart = Math.max(safeStart, layout.outputStart);
      const overlapEnd = Math.min(safeEnd, layout.outputStart + layout.outputCount);
      if (overlapStart < overlapEnd) {
        if (layout.mergeItemIndexes) {
          baseStart = Math.min(baseStart, layout.baseStart);
          baseEnd = Math.max(baseEnd, layout.baseStart + 1);
        } else {
          baseStart = Math.min(baseStart, layout.baseStart + overlapStart - layout.outputStart);
          baseEnd = Math.max(baseEnd, layout.baseStart + overlapEnd - layout.outputStart);
        }
      }
    }
    return baseStart < baseEnd
      ? { start: baseStart, count: baseEnd - baseStart }
      : { start: 0, count: 0 };
  }

  dispose() {
    this.unsubscribeBase();
    this.listeners.clear();
  }

  private createLayouts() {
    const baseLocations = this.files.map((file) => this.base.getFileLocation(file.index));
    const layouts: FileLayout[] = [];
    let outputStart = 0;
    for (let fileOrdinal = 0; fileOrdinal < this.files.length; fileOrdinal += 1) {
      const file = this.files[fileOrdinal];
      const location = baseLocations[fileOrdinal];
      if (location.listIndex < 0) {
        continue;
      }
      let nextBaseStart = this.base.getLength();
      for (let nextOrdinal = fileOrdinal + 1; nextOrdinal < baseLocations.length; nextOrdinal += 1) {
        if (baseLocations[nextOrdinal].listIndex >= 0) {
          nextBaseStart = baseLocations[nextOrdinal].listIndex;
          break;
        }
      }
      const baseCount = Math.max(0, nextBaseStart - location.listIndex);
      const mergeItemIndexes = !location.collapsed && this.mergeItemIndexesByFileIndex.has(file.index)
        ? this.mergeItemIndexesByFileIndex.get(file.index) ?? []
        : null;
      const outputCount = mergeItemIndexes ? 1 + mergeItemIndexes.length : baseCount;
      layouts.push({
        baseCount,
        collapsed: location.collapsed,
        baseStart: location.listIndex,
        fileIndex: file.index,
        mergeItemIndexes,
        outputCount,
        outputStart,
      });
      outputStart += outputCount;
    }
    return layouts;
  }

  private getItemIn(layouts: readonly FileLayout[], index: number) {
    const layout = this.findLayout(layouts, index);
    if (!layout) {
      return undefined;
    }
    const localIndex = index - layout.outputStart;
    return layout.mergeItemIndexes && localIndex > 0
      ? layout.mergeItemIndexes[localIndex - 1]
      : this.base.getItem(layout.baseStart + localIndex);
  }

  private getKeyIn(layouts: readonly FileLayout[], index: number) {
    const item = this.getItemIn(layouts, index);
    return item !== undefined
      ? item < 0 ? `merge:${item}` : `side-by-side:${item}`
      : `side-by-side:missing:${index}`;
  }

  private findLayout(layouts: readonly FileLayout[], index: number) {
    let low = 0;
    let high = layouts.length;
    while (low < high) {
      const middle = low + Math.floor((high - low) / 2);
      const layout = layouts[middle];
      if (index < layout.outputStart) {
        high = middle;
      } else if (index >= layout.outputStart + layout.outputCount) {
        low = middle + 1;
      } else {
        return layout;
      }
    }
    return undefined;
  }

  // A collapse toggle in the base projection is one splice inside one file: forward it with that
  // file's output offset, or swap that file's merge body, and shift the files after it.
  private forwardBaseSplice(batch: DataSourceMutationBatch) {
    const operation = batch.operations.length === 1 ? batch.operations[0] : undefined;
    let ordinal = this.layouts.length - 1;
    while (operation?.type === "splice" && ordinal > 0 && this.layouts[ordinal].baseStart >= operation.index) {
      ordinal -= 1;
    }
    const layout = this.layouts[ordinal];
    if (
      operation?.type === "splice"
      && layout
      && operation.index > layout.baseStart
      && operation.index + operation.deleteCount <= layout.baseStart + layout.baseCount
    ) {
      const previousLength = this.getLength();
      const operations: DataSourceOperation[] = [];
      const baseDelta = operation.insertCount - operation.deleteCount;
      const next = this.createFileLayout(layout, layout.baseCount + baseDelta, this.base.getFileLocation(layout.fileIndex).collapsed);
      if (!layout.mergeItemIndexes && !next.mergeItemIndexes) {
        operations.push({ ...operation, index: operation.index + layout.outputStart - layout.baseStart });
      } else {
        this.pushBodySplice(operations, layout, next);
      }
      this.replaceLayout(ordinal, next, baseDelta);
      this.publishOperations(previousLength, operations);
    } else {
      const previousLayouts = this.layouts;
      this.layouts = this.createLayouts();
      this.publishFromFirstChangedLayout(previousLayouts, this.layouts, false);
    }
  }

  private applyMergeChanges() {
    const previousLength = this.getLength();
    const operations: DataSourceOperation[] = [];
    for (let ordinal = 0; ordinal < this.layouts.length; ordinal += 1) {
      const layout = this.layouts[ordinal];
      const next = this.createFileLayout(layout, layout.baseCount, layout.collapsed);
      if (next.mergeItemIndexes !== layout.mergeItemIndexes) {
        this.pushBodySplice(operations, layout, next);
        this.replaceLayout(ordinal, next, 0);
      }
    }
    this.publishOperations(previousLength, operations);
  }

  private createFileLayout(layout: FileLayout, baseCount: number, collapsed: boolean): FileLayout {
    const mergeItemIndexes = !collapsed ? this.mergeItemIndexesByFileIndex.get(layout.fileIndex) ?? null : null;
    return {
      ...layout,
      baseCount,
      collapsed,
      mergeItemIndexes,
      outputCount: mergeItemIndexes ? 1 + mergeItemIndexes.length : baseCount,
    };
  }

  private pushBodySplice(operations: DataSourceOperation[], previous: FileLayout, next: FileLayout) {
    operations.push(...createFileBodyOperations(
      previous.outputStart,
      { bodyCount: previous.outputCount - 1, mergeItemIndexes: previous.mergeItemIndexes },
      { bodyCount: next.outputCount - 1, mergeItemIndexes: next.mergeItemIndexes },
    ));
  }

  private replaceLayout(ordinal: number, next: FileLayout, baseDelta: number) {
    const outputDelta = next.outputCount - this.layouts[ordinal].outputCount;
    this.layouts[ordinal] = next;
    for (let later = ordinal + 1; later < this.layouts.length; later += 1) {
      const layout = this.layouts[later];
      layout.baseStart += baseDelta;
      layout.outputStart += outputDelta;
    }
  }

  // File summaries stream in at the tail; files before the first changed layout keep their rows. The
  // previous layouts' keys are readable only while the base still holds the rows they were built from.
  private publishFromFirstChangedLayout(previous: readonly FileLayout[], next: readonly FileLayout[], readsPrevious = true) {
    let ordinal = 0;
    while (
      ordinal < previous.length
      && ordinal < next.length
      && previous[ordinal].fileIndex === next[ordinal].fileIndex
      && previous[ordinal].outputCount === next[ordinal].outputCount
      && (previous[ordinal].mergeItemIndexes === null) === (next[ordinal].mergeItemIndexes === null)
    ) {
      ordinal += 1;
    }
    // Retained merge rows that were rebuilt keep their keys, so their cached sizes need invalidating.
    const operations: DataSourceOperation[] = [];
    for (let retained = 0; retained < ordinal; retained += 1) {
      this.pushBodySplice(operations, previous[retained], next[retained]);
    }
    const tail = createTailOperations(
      next[ordinal]?.outputStart ?? this.lengthOf(next),
      this.lengthOf(previous),
      this.lengthOf(next),
      (index) => this.getKeyIn(next, index),
      readsPrevious ? (index) => this.getKeyIn(previous, index) : undefined,
    );
    this.publish(previous, next, tail[0]?.type === "reset" ? tail : [...operations, ...tail]);
  }

  private publishDocumentRefresh(
    previous: readonly FileLayout[],
    next: readonly FileLayout[],
    batch: DataSourceMutationBatch,
  ) {
    let baseStart = Math.min(batch.previousLength, batch.length);
    for (const operation of batch.operations) {
      if (operation.type === "reset") {
        baseStart = 0;
      } else if (operation.type === "move") {
        baseStart = Math.min(baseStart, operation.from, operation.to);
      } else {
        baseStart = Math.min(baseStart, operation.index);
      }
    }
    const outputStart = Math.min(
      this.outputBoundaryForBaseIndex(previous, baseStart),
      this.outputBoundaryForBaseIndex(next, baseStart),
    );
    // The refreshed base can no longer read the previous rows' keys.
    this.publish(previous, next, createTailOperations(outputStart, this.lengthOf(previous), this.lengthOf(next), (index) => this.getKeyIn(next, index)));
  }

  private outputBoundaryForBaseIndex(layouts: readonly FileLayout[], baseIndex: number) {
    for (const layout of layouts) {
      if (baseIndex <= layout.baseStart) {
        return layout.outputStart;
      }
      if (baseIndex < layout.baseStart + layout.baseCount) {
        return layout.mergeItemIndexes
          ? layout.outputStart + layout.outputCount
          : layout.outputStart + baseIndex - layout.baseStart;
      }
    }
    return this.lengthOf(layouts);
  }

  private publish(
    previous: readonly FileLayout[],
    next: readonly FileLayout[],
    operations: DataSourceOperation[],
  ) {
    this.publishOperations(this.lengthOf(previous), operations, this.lengthOf(next));
  }

  private publishOperations(previousLength: number, operations: DataSourceOperation[], length = this.getLength()) {
    if (operations.length > 0) {
      const previousRevision = this.revision;
      this.revision += 1;
      const batch: DataSourceMutationBatch = {
        previousRevision,
        revision: this.revision,
        previousLength,
        length,
        operations,
      };
      this.listeners.forEach((listener) => listener(batch));
    }
  }

  private lengthOf(layouts: readonly FileLayout[]) {
    const finalLayout = layouts[layouts.length - 1];
    return finalLayout ? finalLayout.outputStart + finalLayout.outputCount : 0;
  }
}

import type { DataSourceMutationBatch } from "@legendapp/list/react-native";
import type { DiffFileSummary } from "@legend-apps/diff-parser";
import { failOnReinsertedKeys } from "@legend-apps/runtime-utils/tests/reinsertedKeys";
import { mirrorDataSource } from "./dataSourceMirror";
import {
  DiffSideBySideInlineMergeDataSource,
  type DiffSideBySideProjectionDataSource,
} from "../diffSideBySideInlineMergeDataSource";

class TestProjectionSource implements DiffSideBySideProjectionDataSource {
  private collapsed = false;
  private documentGeneration = 0;
  private listeners = new Set<(batch: DataSourceMutationBatch) => void>();
  private revision = 0;
  fileLocationReads = 0;

  getLength() {
    return this.collapsed ? 4 : 8;
  }

  getItem(index: number) {
    return this.collapsed && index > 0 ? index + 4 : index;
  }

  getKey(index: number) {
    return String(this.getItem(index));
  }

  getRevision() {
    return this.revision;
  }

  getDocumentGeneration() {
    return this.documentGeneration;
  }

  getFileLocation(fileIndex: number) {
    this.fileLocationReads += 1;
    return fileIndex === 0
      ? { collapsed: this.collapsed, listIndex: 0 }
      : { collapsed: false, listIndex: this.collapsed ? 1 : 5 };
  }

  subscribe(listener: (batch: DataSourceMutationBatch) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setCollapsed(collapsed: boolean) {
    const previousLength = this.getLength();
    const previousRevision = this.revision;
    this.collapsed = collapsed;
    this.revision += 1;
    const batch: DataSourceMutationBatch = {
      previousRevision,
      revision: this.revision,
      previousLength,
      length: this.getLength(),
      operations: [{
        type: "splice",
        index: 1,
        deleteCount: collapsed ? 4 : 0,
        insertCount: collapsed ? 0 : 4,
      }],
    };
    this.listeners.forEach((listener) => listener(batch));
  }

  refreshSecondFile() {
    const previousRevision = this.revision;
    this.documentGeneration += 1;
    this.revision += 1;
    const batch: DataSourceMutationBatch = {
      previousRevision,
      revision: this.revision,
      previousLength: this.getLength(),
      length: this.getLength(),
      operations: [{ type: "splice", index: 5, deleteCount: 3, insertCount: 3 }],
    };
    this.listeners.forEach((listener) => listener(batch));
  }
}

const files = [
  { index: 0 },
  { index: 1 },
] as DiffFileSummary[];

describe("DiffSideBySideInlineMergeDataSource", () => {
  it("replaces a conflicted body without materializing the base rows", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[0, [-1, -2]]]));

    expect(source.getLength()).toBe(6);
    expect(Array.from({ length: source.getLength() }, (_, index) => source.getItem(index))).toEqual([
      0,
      -1,
      -2,
      5,
      6,
      7,
    ]);
  });

  it("publishes only the conflicted file body when collapse changes", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[0, [-1, -2]]]));
    const batches: DataSourceMutationBatch[] = [];
    failOnReinsertedKeys(source);
    source.subscribe((batch) => batches.push(batch));

    base.setCollapsed(true);

    expect(batches).toEqual([{
      previousRevision: 0,
      revision: 1,
      previousLength: 6,
      length: 4,
      operations: [{ type: "splice", index: 1, deleteCount: 2, insertCount: 0 }],
    }]);
    expect(Array.from({ length: source.getLength() }, (_, index) => source.getItem(index))).toEqual([0, 5, 6, 7]);
  });

  it("publishes a precise merge-row insertion", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[0, [-1, -2]]]));
    const batches: DataSourceMutationBatch[] = [];
    failOnReinsertedKeys(source);
    source.subscribe((batch) => batches.push(batch));

    source.setMergeItemIndexes(new Map([[0, [-1, -2, -3]]]));

    expect(batches[0]).toEqual({
      previousRevision: 0,
      revision: 1,
      previousLength: 6,
      length: 7,
      operations: [
        { type: "update", index: 1, count: 2, layout: "invalidate" },
        { type: "splice", index: 3, deleteCount: 0, insertCount: 1 },
      ],
    });
  });

  it("resets on a native document suffix refresh, which can return the rows it removed", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[0, [-1, -2]]]));
    const batches: DataSourceMutationBatch[] = [];
    failOnReinsertedKeys(source);
    source.subscribe((batch) => batches.push(batch));

    base.refreshSecondFile();

    expect(batches).toEqual([{
      previousRevision: 0,
      revision: 1,
      previousLength: 6,
      length: 6,
      operations: [{ type: "reset" }],
    }]);
  });

  it("keeps the rows a new file summary regroups", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files.slice(0, 1));
    const mirror = mirrorDataSource(source);

    source.update(files, new Map());

    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 5]]);
    expect(mirror.getOperations()).toEqual([[{ type: "update", index: 0, count: 8, layout: "invalidate" }]]);
  });

  it("forwards a plain file collapse offset by the merge rows before it", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[1, [-1]]]));
    const mirror = mirrorDataSource(source);

    expect(Array.from({ length: source.getLength() }, (_, index) => source.getItem(index))).toEqual([0, 1, 2, 3, 4, 5, -1]);
    base.setCollapsed(true);
    base.setCollapsed(false);

    expect(mirror.getOperations()).toEqual([
      [{ type: "splice", index: 1, deleteCount: 4, insertCount: 0 }],
      [{ type: "splice", index: 1, deleteCount: 0, insertCount: 4 }],
    ]);
    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 5]]);
  });

  it("recomputes only the merge-toggled file without re-reading base file locations", () => {
    const base = new TestProjectionSource();
    const source = new DiffSideBySideInlineMergeDataSource(base, files, new Map([[0, [-1, -2]]]));
    const mirror = mirrorDataSource(source);
    const reads = base.fileLocationReads;

    source.setMergeItemIndexes(new Map([[0, [-1, -2]], [1, [-3]]]));
    source.setMergeItemIndexes(new Map([[1, [-3]]]));

    expect(base.fileLocationReads).toBe(reads);
    expect(mirror.getOperations()).toEqual([
      [{ type: "update", index: 1, count: 2, layout: "invalidate" }, { type: "splice", index: 4, deleteCount: 2, insertCount: 1 }],
      [{ type: "splice", index: 1, deleteCount: 2, insertCount: 4 }, { type: "update", index: 6, count: 1, layout: "invalidate" }],
    ]);
    expect(Array.from({ length: source.getLength() }, (_, index) => source.getItem(index))).toEqual([0, 1, 2, 3, 4, 5, -3]);
    expect([...source.getListIndexByFileIndex()]).toEqual([[0, 0], [1, 5]]);
  });
});

// @ts-nocheck Bun test types are not part of the application TypeScript project.
import { expect, test } from "bun:test";
import { SnapshotDataSource } from "../src/SnapshotDataSource";
import { failOnReinsertedKeys } from "./reinsertedKeys";

test("a replaced snapshot is read in place and publishes one reset per replacement", () => {
  const first = [{ id: "a" }, { id: "b" }];
  const source = new SnapshotDataSource(first, item => `row:${item.id}`);
  const batches = [];
  failOnReinsertedKeys(source);
  source.subscribe(batch => batches.push({ batch, length: source.getLength(), keys: [0, 1, 2].slice(0, source.getLength()).map(i => source.getKey(i)) }));
  expect(source.getItem(1)).toBe(first[1]);
  expect(source.getKey(0)).toBe("row:a");

  source.replace(first);
  expect(batches).toEqual([]);

  const next = [{ id: "c" }, first[0], { id: "d" }];
  source.replace(next);
  source.replace([]);
  expect(batches).toEqual([
    { batch: { length: 3, operations: [{ type: "reset" }], previousLength: 2, previousRevision: 0, revision: 1 }, length: 3, keys: ["row:c", "row:a", "row:d"] },
    { batch: { length: 0, operations: [{ type: "reset" }], previousLength: 3, previousRevision: 1, revision: 2 }, length: 0, keys: [] },
  ]);
  expect(source.getItem(0)).toBeUndefined();
  expect(source.getRevision()).toBe(2);
});

import type { DataSourceMutationBatch, LegendListDataSource } from "@legendapp/list/react-native";
import { failOnReinsertedKeys } from "@legend-apps/runtime-utils/tests/reinsertedKeys";

function getKeys(source: LegendListDataSource<unknown>) {
  return Array.from({ length: source.getLength() }, (_, index) => source.getKey(index));
}

// Replays each published batch over the keys a list last read and checks that every retained key
// sits where the source now reports it, so a batch that moves or drops a key it should keep fails.
export function mirrorDataSource(source: LegendListDataSource<unknown>) {
  failOnReinsertedKeys(source);
  let keys: (string | null)[] = getKeys(source);
  let revision = source.getRevision();
  const batches: DataSourceMutationBatch[] = [];
  source.subscribe((batch) => {
    expect(batch.previousRevision).toBe(revision);
    expect(batch.previousLength).toBe(keys.length);
    for (const operation of batch.operations) {
      if (operation.type === "move") {
        throw new Error("Unexpected move operation");
      }
      if (operation.type === "reset") {
        keys = new Array<null>(batch.length).fill(null);
      } else if (operation.type === "splice") {
        keys.splice(operation.index, operation.deleteCount, ...new Array<null>(operation.insertCount).fill(null));
      }
    }
    expect(batch.length).toBe(keys.length);
    expect(source.getRevision()).toBe(batch.revision);
    const nextKeys = getKeys(source);
    expect(keys.map((key, index) => key ?? nextKeys[index])).toEqual(nextKeys);
    keys = nextKeys;
    revision = batch.revision;
    batches.push(batch);
  });
  return {
    batches,
    getKeys: () => getKeys(source),
    getOperations: () => batches.map((batch) => batch.operations),
  };
}

// Caches measured sizes the way a list does: splices shift them, invalidating updates drop them.
export function measureDataSource(source: LegendListDataSource<unknown>, getSize: (index: number) => number) {
  const sizes: (number | undefined)[] = [];
  source.subscribe((batch) => {
    for (const operation of batch.operations) {
      if (operation.type === "splice") {
        sizes.splice(operation.index, operation.deleteCount, ...new Array<undefined>(operation.insertCount));
      } else if (operation.type === "update" && operation.layout === "invalidate") {
        sizes.fill(undefined, operation.index, operation.index + operation.count);
      }
    }
  });
  const sizeAt = (index: number) => sizes[index] ?? getSize(index);
  return {
    measureAll: () => {
      for (let index = 0; index < source.getLength(); index += 1) {
        sizes[index] = sizeAt(index);
      }
    },
    offsetOf: (index: number) => Array.from({ length: index }, (_, before) => sizeAt(before)).reduce((sum, size) => sum + size, 0),
  };
}

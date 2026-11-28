import type { DataSourceMutationBatch, LegendListDataSource } from "@legendapp/list/react-native";

function getKeys(source: LegendListDataSource<unknown>) {
  return Array.from({ length: source.getLength() }, (_, index) => source.getKey(index));
}

// Replays each published batch over the keys a list last read and checks that every retained key
// sits where the source now reports it, so a batch that moves or drops a key it should keep fails.
export function mirrorDataSource(source: LegendListDataSource<unknown>) {
  let keys: (string | null)[] = getKeys(source);
  let revision = source.getRevision();
  const batches: DataSourceMutationBatch[] = [];
  source.subscribe((batch) => {
    expect(batch.previousRevision).toBe(revision);
    expect(batch.previousLength).toBe(keys.length);
    for (const operation of batch.operations) {
      if (operation.type === "move" || operation.type === "reset") {
        throw new Error(`Unexpected ${operation.type} operation`);
      }
      if (operation.type === "splice") {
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

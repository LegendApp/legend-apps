import type { DataSourceMutationBatch, LegendListDataSource } from "@legendapp/list/react-native";

function readKeys(source: LegendListDataSource<unknown>) {
  return Array.from({ length: source.getLength() }, (_, index) => source.getKey(index));
}

// LegendList keeps a removed key's container bound, so a batch that splices out a key and inserts it
// again renders that row twice. Throws from the listener when a non-reset batch inserts a key that
// was already listed before it.
export function failOnReinsertedKeys(source: LegendListDataSource<unknown>) {
  let keys = readKeys(source);
  return source.subscribe((batch: DataSourceMutationBatch) => {
    const previous = new Set(keys);
    const slots: (string | null)[] = [...keys];
    for (const operation of batch.operations) {
      if (operation.type === "splice") {
        slots.splice(operation.index, operation.deleteCount, ...new Array<null>(operation.insertCount).fill(null));
      } else if (operation.type === "move") {
        slots.splice(operation.to, 0, ...slots.splice(operation.from, operation.count));
      }
    }
    keys = readKeys(source);
    if (batch.operations.some(operation => operation.type === "reset")) return;
    const reinserted = keys.filter((key, index) => slots[index] === null && previous.has(key));
    if (reinserted.length) throw new Error(`Batch removed and re-inserted surviving keys: ${reinserted.slice(0, 5).join(", ")}`);
  });
}

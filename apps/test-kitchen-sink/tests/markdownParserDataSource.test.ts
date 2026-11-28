import { expect, test } from "bun:test";
import type { DataSourceMutationBatch } from "@legendapp/list/react-native";
import type { MarkdownTransactionResult } from "@legend-apps/markdown-parser";
import { MarkdownParserDataSource } from "../src/examples/MarkdownParserDataSource";

// The parser document is native; this stand-in applies the changed ranges that
// packages/markdown-parser/tests/markdown_document_transactions_test.cpp asserts for each transaction.
function createDocument(ids: string[]) {
  return {
    get blockCount() {
      return ids.length;
    },
    getBlockKey: (index: number) => ids[index]!,
    apply(startBlockIndex: number, deleteCount: number, blockIds: string[], retainsFirstChangedBlock: boolean) {
      ids.splice(startBlockIndex, deleteCount, ...blockIds);
      return { changedRange: { startBlockIndex, deleteCount, blockIds, retainsFirstChangedBlock } } as MarkdownTransactionResult;
    },
  };
}

test("publishes each parser transaction as ordered batches over block-ID keys", () => {
  const document = createDocument(["a", "b", "c"]);
  const source = new MarkdownParserDataSource(document);
  const batches: DataSourceMutationBatch[] = [];
  source.subscribe((batch) => {
    expect(source.getLength()).toBe(batch.length);
    expect(source.getRevision()).toBe(batch.revision);
    batches.push(batch);
  });
  const keys = () => Array.from({ length: source.getLength() }, (_, index) => source.getKey(index));

  // Paragraph update keeps its ID.
  source.applyTransactionResult(document.apply(0, 1, ["a"], true));
  // Split keeps the first ID and inserts a new block after it.
  source.applyTransactionResult(document.apply(1, 1, ["b", "b2"], true));
  // Range replace keeps the first selected block and retires the next.
  source.applyTransactionResult(document.apply(1, 2, ["b"], true));
  // A move reports its range as a splice.
  source.applyTransactionResult(document.apply(0, 2, ["b", "a"], false));

  expect(keys()).toEqual(["b", "a", "c"]);
  expect(source.getItem(1)).toBe("a");
  expect(batches).toEqual([
    { previousLength: 3, length: 3, previousRevision: 0, revision: 1, operations: [
      { type: "update", index: 0, count: 1, layout: "invalidate" },
    ] },
    { previousLength: 3, length: 4, previousRevision: 1, revision: 2, operations: [
      { type: "update", index: 1, count: 1, layout: "invalidate" },
      { type: "splice", index: 2, deleteCount: 0, insertCount: 1 },
    ] },
    { previousLength: 4, length: 3, previousRevision: 2, revision: 3, operations: [
      { type: "update", index: 1, count: 1, layout: "invalidate" },
      { type: "splice", index: 2, deleteCount: 1, insertCount: 0 },
    ] },
    { previousLength: 3, length: 3, previousRevision: 3, revision: 4, operations: [
      { type: "splice", index: 0, deleteCount: 2, insertCount: 2 },
    ] },
  ]);
});

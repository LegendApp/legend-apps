import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from "@legendapp/list/react-native";
import type { MarkdownDocument, MarkdownTransactionResult } from "@legend-apps/markdown-parser";

type MutationListener = (batch: DataSourceMutationBatch) => void;

// Reads block IDs by index from the native parser document and publishes each transaction's changed range.
export class MarkdownParserDataSource implements LegendListDataSource<string> {
  private readonly listeners = new Set<MutationListener>();
  private length: number;
  private revision = 0;

  constructor(private readonly document: Pick<MarkdownDocument, "blockCount" | "getBlockKey">) {
    this.length = document.blockCount;
  }

  getLength() {
    return this.length;
  }

  getItem(index: number) {
    return this.document.getBlockKey(index);
  }

  getKey(index: number) {
    return this.document.getBlockKey(index);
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

  applyTransactionResult({ changedRange, retiredBlockIds }: MarkdownTransactionResult) {
    const { blockIds, deleteCount, retainsFirstChangedBlock, startBlockIndex } = changedRange;
    const retained = retainsFirstChangedBlock ? 1 : 0;
    // Blocks the range neither retires nor retains in place were moved, and only a reset keeps their rows.
    const moved = deleteCount - retained > retiredBlockIds.length;
    const operations: DataSourceOperation[] = moved
      ? [{ type: "reset" }]
      : retained ? [{ type: "update", index: startBlockIndex, count: 1, layout: "invalidate" }] : [];
    if (!moved && (deleteCount > retained || blockIds.length > retained)) {
      operations.push({
        type: "splice",
        index: startBlockIndex + retained,
        deleteCount: deleteCount - retained,
        insertCount: blockIds.length - retained,
      });
    }

    const previousLength = this.length;
    const previousRevision = this.revision;
    this.length = this.document.blockCount;
    this.revision += 1;
    const batch: DataSourceMutationBatch = {
      length: this.length,
      operations,
      previousLength,
      previousRevision,
      revision: this.revision,
    };
    this.listeners.forEach((listener) => listener(batch));
  }
}

import {
  createMarkdownDocument,
  loadMarkdownFile,
  resolveMarkdownFilePath,
  type MarkdownFileLoadResult,
  type MarkdownDocument as NativeMarkdownDocument,
  type MarkdownDocumentContent,
  type MarkdownBlockMetadata as NativeMarkdownBlockMetadata,
  type MarkdownRenderBlock,
  type MarkdownTransactionResult as NativeMarkdownTransactionResult,
} from "@legend-apps/markdown-parser";
import type {
  MarkdownBlockMetadata,
  MarkdownBlockSnapshot,
  MarkdownDocumentAdapter,
  MarkdownDocumentSnapshot,
  MarkdownTransaction,
  MarkdownTransactionResult,
} from "../types";
import { usesNativeEditorOverlay } from "../constants";

const loadOptions = { initialBlockCount: 64, editableLines: usesNativeEditorOverlay };

let nextDocumentNumber = 1;
type Preload = { promise: Promise<MarkdownFileLoadResult>; result?: MarkdownFileLoadResult };
const preloads = new Map<string, Preload>();
// Covers a window's startup, like the native startup shell's fallback. A preload nobody opened by then could go stale.
const preloadLifetimeMs = 5000;

type NativeDocumentSession = {
  nativeDocument: NativeMarkdownDocument;
};

const sessions = new Map<string, NativeDocumentSession>();

function nextDocumentId() {
  const documentId = `native:${nextDocumentNumber}`;
  nextDocumentNumber += 1;
  return documentId;
}

function toBlockSnapshot(block: MarkdownRenderBlock): MarkdownBlockSnapshot {
  return {
    id: block.id,
    index: block.index,
    type: block.type,
    depth: block.depth,
    headingLevel: block.headingLevel,
    markdown: block.markdown,
    sourceStartByte: block.sourceStartByte,
    sourceEndByte: block.sourceEndByte,
    contentStartByte: block.contentStartByte,
    contentEndByte: block.contentEndByte,
    textRevision: block.textRevision,
  };
}

function toBlockMetadata(block: NativeMarkdownBlockMetadata): MarkdownBlockMetadata {
  return {
    id: block.id,
    index: block.index,
    type: block.type,
    depth: block.depth,
    headingLevel: block.headingLevel,
    markdownLength: block.markdownLength,
    sourceStartByte: block.sourceStartByte,
    sourceEndByte: block.sourceEndByte,
    contentStartByte: block.contentStartByte,
    contentEndByte: block.contentEndByte,
    textRevision: block.textRevision,
  };
}

function getBlockAtIndex(session: NativeDocumentSession, index: number) {
  const block = session.nativeDocument.getBlockMetadata(index, 1)[0];
  if (!block) {
    return undefined;
  }

  return toBlockMetadata(block);
}

function toTransactionResult(result: NativeMarkdownTransactionResult): MarkdownTransactionResult {
  return {
    revision: result.revision,
    sourceLength: result.sourceLength,
    changedRange: {
      startBlockIndex: result.changedRange.startBlockIndex,
      deleteCount: result.changedRange.deleteCount,
      blockIds: result.changedRange.blockIds,
      retainsFirstChangedBlock: result.changedRange.retainsFirstChangedBlock,
    },
    changedBlocks: result.changedBlocks.map(toBlockSnapshot),
    retiredBlockIds: result.retiredBlockIds,
    removedSeparator: result.removedSeparator,
    moveSeparators: result.moveSeparators,
  };
}

function getSession(documentId: string) {
  const session = sessions.get(documentId);
  if (!session) {
    throw new Error(`Markdown document session is closed: ${documentId}`);
  }
  return session;
}

function applyTransactionSync(documentId: string, transaction: MarkdownTransaction): MarkdownTransactionResult {
  const session = getSession(documentId);
  const nativeTransaction =
    transaction.type === "replaceBlockRange" || transaction.type === "joinEmptyBlocks"
      ? {
          type: transaction.type,
          blockId: transaction.startBlockId,
          beforeMarkdown: transaction.endBlockId,
          markdown: transaction.markdown,
        }
      : transaction.type === "moveBlockRange"
      ? {
          type: transaction.type,
          blockId: transaction.startBlockId,
          beforeMarkdown: transaction.endBlockId,
          markdown: transaction.targetBlockId,
          afterMarkdown: transaction.placement,
          moveSeparators: transaction.moveSeparators,
        }
      : transaction.type === "splitBlock"
      ? {
          type: transaction.type,
          blockId: transaction.blockId,
          beforeMarkdown: transaction.beforeMarkdown,
          afterMarkdown: transaction.afterMarkdown,
          markdown: transaction.separator,
        }
      : transaction;
  return toTransactionResult(session.nativeDocument.applyTransaction(nativeTransaction));
}

function openLoadedDocument(filename: string, result: MarkdownFileLoadResult): MarkdownDocumentSnapshot {
  const documentId = nextDocumentId();
  sessions.set(documentId, { nativeDocument: result.document });
  return {
    documentId,
    filename,
    sourceSize: result.document.sourceSize,
    blockCount: result.document.blockCount,
    initialBlocks: result.initialBlocks.map(toBlockMetadata),
    timing: result.document.getTiming(),
  };
}

type NativeMarkdownDocumentAdapter = MarkdownDocumentAdapter & {
  loadDocument(filename: string, result: MarkdownFileLoadResult): Promise<MarkdownDocumentSnapshot>;
  loadMarkdown(filename: string, markdown: string): Promise<MarkdownDocumentSnapshot>;
  /** Starts reading a file that is about to open, so its first render can skip the loading pass. */
  preload(filename: string): void;
};

export const nativeMarkdownDocumentAdapter: NativeMarkdownDocumentAdapter = {
  blockSeparator: usesNativeEditorOverlay ? "\n" : "\n\n",
  replaceDocument(documentId, startBlockId, endBlockId, content) {
    const result = getSession(documentId).nativeDocument.replaceDocument(startBlockId, endBlockId, content as MarkdownDocumentContent | undefined);
    if (!result.removedDocument) throw new Error("The native document replacement returned no Undo state.");
    return { ...toTransactionResult(result), removedDocument: result.removedDocument };
  },

  async loadDocument(filename: string, result: MarkdownFileLoadResult): Promise<MarkdownDocumentSnapshot> {
    return openLoadedDocument(filename, result);
  },

  async load(filename: string): Promise<MarkdownDocumentSnapshot> {
    const preload = preloads.get(filename);
    preloads.delete(filename);
    return openLoadedDocument(filename, await (preload?.promise ?? loadMarkdownFile(filename, loadOptions)));
  },

  preload(path: string) {
    // Shared documents look a preload up by the resolved path.
    const filename = resolveMarkdownFilePath(path);
    if (preloads.has(filename)) return;
    const preload: Preload = { promise: loadMarkdownFile(filename, loadOptions) };
    preloads.set(filename, preload);
    const discard = () => { if (preloads.get(filename) === preload) preloads.delete(filename); };
    preload.promise.then(result => { preload.result = result; }, discard);
    setTimeout(discard, preloadLifetimeMs);
  },

  takeLoaded(filename: string): MarkdownDocumentSnapshot | undefined {
    const result = preloads.get(filename)?.result;
    if (!result) return undefined;
    preloads.delete(filename);
    return openLoadedDocument(filename, result);
  },

  async loadMarkdown(filename: string, markdown: string): Promise<MarkdownDocumentSnapshot> {
    return nativeMarkdownDocumentAdapter.loadDocument(filename, await createMarkdownDocument(markdown, loadOptions));
  },

  getBlockAtIndexSync(documentId: string, index: number): MarkdownBlockMetadata | undefined {
    const session = getSession(documentId);
    return getBlockAtIndex(session, index);
  },

  getBlockIdAtIndexSync(documentId: string, index: number): string | undefined {
    const session = getSession(documentId);
    return index >= 0 && index < session.nativeDocument.blockCount
      ? session.nativeDocument.getBlockKey(index)
      : undefined;
  },

  getBlockIndexForIdSync(documentId: string, blockId: string): number {
    const session = getSession(documentId);
    return session.nativeDocument.getIndexForBlockId(blockId);
  },

  getBlockSync(documentId: string, blockId: string): MarkdownBlockSnapshot | undefined {
    const session = getSession(documentId);
    return session.nativeDocument.getIndexForBlockId(blockId) >= 0
      ? toBlockSnapshot(session.nativeDocument.getRenderBlockById(blockId))
      : undefined;
  },

  async getBlock(documentId: string, blockId: string): Promise<MarkdownBlockSnapshot> {
    const session = getSession(documentId);
    return toBlockSnapshot(session.nativeDocument.getRenderBlockById(blockId));
  },

  async getBlockIds(documentId: string, startIndex: number, count: number): Promise<string[]> {
    if (count <= 0) {
      return [];
    }

    const session = getSession(documentId);
    return session.nativeDocument.getBlockIds(startIndex, count);
  },

  async getBlockMetadata(documentId: string, startIndex: number, count: number): Promise<MarkdownBlockMetadata[]> {
    if (count <= 0) {
      return [];
    }

    const session = getSession(documentId);
    return session.nativeDocument.getBlockMetadata(startIndex, count).map(toBlockMetadata);
  },

  async getBlocks(documentId: string, startIndex: number, count: number): Promise<MarkdownBlockSnapshot[]> {
    if (count <= 0) {
      return [];
    }

    const session = getSession(documentId);
    return session.nativeDocument.getRenderBlocks(startIndex, count).map(toBlockSnapshot);
  },

  async getFileStatus(documentId: string) {
    return getSession(documentId).nativeDocument.getFileStatus();
  },

  async overwrite(documentId: string) {
    getSession(documentId).nativeDocument.overwrite();
  },

  async save(documentId: string, expectedIdentity?: string) {
    return getSession(documentId).nativeDocument.save(expectedIdentity);
  },

  async saveAs(documentId: string, filename: string): Promise<void> {
    nativeMarkdownDocumentAdapter.saveAsSync!(documentId, filename);
  },

  saveAsSync(documentId: string, filename: string) {
    getSession(documentId).nativeDocument.saveAs(filename);
  },

  saveCopy(documentId: string, filename: string) {
    getSession(documentId).nativeDocument.saveCopy(filename);
  },

  renameFile(documentId: string, filename: string, openedFilename: string, expectedIdentity?: string) {
    const { nativeDocument } = getSession(documentId);
    try {
      nativeDocument.renameFile(filename, openedFilename, expectedIdentity);
    } catch (error) {
      if (error instanceof Error) {
        const message = error.message.replace(/^MarkdownDocument\.renameFile\(\.\.\.\): /, "");
        if (message !== error.message) throw new Error(message, { cause: error });
      }
      throw error;
    }
  },

  resolveFilePath: resolveMarkdownFilePath,

  async close(documentId: string): Promise<void> {
    sessions.delete(documentId);
  },

  applyTransaction: applyTransactionSync,
  applyTransactionSync,
};

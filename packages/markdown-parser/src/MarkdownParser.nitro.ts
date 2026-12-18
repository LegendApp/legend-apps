import type { HybridObject } from "react-native-nitro-modules";

export interface MarkdownDocumentTiming {
  sourceBytes: number;
  readMs: number;
  mdParseMs: number;
  blockRangeMs: number;
  parseMs: number;
  documentMs: number;
}

export interface MarkdownRenderBlock {
  id: string;
  index: number;
  type: string;
  depth: number;
  headingLevel: number;
  markdown: string;
  sourceStartByte: number;
  sourceEndByte: number;
  contentStartByte: number;
  contentEndByte: number;
  textRevision: number;
}

export interface MarkdownBlockMetadata {
  id: string;
  index: number;
  type: string;
  depth: number;
  headingLevel: number;
  markdownLength: number;
  sourceStartByte: number;
  sourceEndByte: number;
  contentStartByte: number;
  contentEndByte: number;
  textRevision: number;
}

export interface MarkdownMoveSeparator {
  beforeBlockIndex: number;
  markdown: string;
}

export interface MarkdownTransaction {
  type: string;
  blockId: string;
  markdown?: string;
  beforeMarkdown?: string;
  afterMarkdown?: string;
  moveSeparators?: MarkdownMoveSeparator[];
}

export interface MarkdownChangedRange {
  startBlockIndex: number;
  deleteCount: number;
  blockIds: string[];
  retainsFirstChangedBlock: boolean;
}

export interface MarkdownTransactionResult {
  revision: number;
  sourceLength: number;
  changedRange: MarkdownChangedRange;
  changedBlocks: MarkdownRenderBlock[];
  retiredBlockIds: string[];
  removedSeparator?: string;
  removedDocument?: MarkdownDocumentContent;
  moveSeparators?: MarkdownMoveSeparator[];
}

export interface MarkdownFileLoadResult {
  document: MarkdownDocument;
  initialBlocks: MarkdownBlockMetadata[];
}

export interface MarkdownDocumentContent extends HybridObject<{ ios: "c++" }> {
  readonly sourceSize: number;
}

export interface MarkdownDocument
  extends HybridObject<{
    ios: "c++";
  }> {
  readonly blockCount: number;
  readonly sourceSize: number;
  getBlockIds(start: number, count: number): string[];
  getBlockKey(index: number): string;
  getIndexForBlockId(blockId: string): number;
  getBlockMetadataById(blockId: string): MarkdownBlockMetadata;
  getBlockMetadata(start: number, count: number): MarkdownBlockMetadata[];
  getRenderBlockById(blockId: string): MarkdownRenderBlock;
  getRenderBlocks(start: number, count: number): MarkdownRenderBlock[];
  getTiming(): MarkdownDocumentTiming;
  applyTransaction(transaction: MarkdownTransaction): MarkdownTransactionResult;
  replaceDocument(startBlockId: string, endBlockId: string, content?: MarkdownDocumentContent): MarkdownTransactionResult;
  getFileStatus(): Promise<string>;
  overwrite(): void;
  save(expectedIdentity?: string): string | undefined;
  saveAs(filePath: string): void;
  saveCopy(filePath: string): void;
  renameFile(filePath: string, openedPath: string, expectedIdentity?: string): void;
}

export interface MarkdownParser
  extends HybridObject<{
    ios: "c++";
  }> {
  resolveFilePath(filePath: string): string;
  renameFile(from: string, to: string, expectedIdentity: string): void;
  createMarkdownDocument(markdown: string, initialBlockCount: number, editableLines: boolean): Promise<MarkdownFileLoadResult>;
  loadMarkdownFile(filePath: string, initialBlockCount: number, editableLines: boolean): Promise<MarkdownFileLoadResult>;
}

import type { Observable } from "@legendapp/state";
import type { ReactNode, Ref } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import type { MarkdownStyle, Md4cFlags } from "react-native-enriched-markdown";

export type MarkdownBlockMetadata = {
  id: string;
  index: number;
  type: string;
  depth: number;
  headingLevel: number;
  markdownLength?: number;
  sourceStartByte: number;
  sourceEndByte: number;
  contentStartByte?: number;
  contentEndByte?: number;
  textRevision: number;
};

export type MarkdownBlockSnapshot = MarkdownBlockMetadata & {
  markdown: string;
};

export type MarkdownDocumentSnapshot = {
  documentId: string;
  filename: string;
  sourceSize: number;
  blockCount: number;
  initialBlocks: MarkdownBlockMetadata[];
  timing: {
    readMs: number;
    parseMs: number;
    documentMs: number;
  };
};

export type MarkdownMoveSeparator = {
  beforeBlockIndex: number;
  markdown: string;
};

export type MarkdownTransaction =
  | {
      // replaceBlockText refuses, without writing, a reparse that changes the block's id or type or any other row.
      type: "updateBlockMarkdown" | "replaceBlockText";
      blockId: string;
      markdown: string;
    }
  | {
      type: "splitBlock";
      blockId: string;
      beforeMarkdown: string;
      afterMarkdown: string;
      separator?: string;
    }
  | {
      type: "replaceBlockRange";
      startBlockId: string;
      endBlockId: string;
      markdown?: string;
    }
  | {
      type: "joinEmptyBlocks";
      startBlockId: string;
      endBlockId: string;
      markdown?: string;
    }
  | {
      type: "moveBlockRange";
      startBlockId: string;
      endBlockId: string;
      targetBlockId: string;
      placement: "before" | "after";
      moveSeparators?: MarkdownMoveSeparator[];
    };

export type MarkdownTransactionResult = {
  revision: number;
  sourceLength: number;
  changedRange: {
    startBlockIndex: number;
    deleteCount: number;
    blockIds: string[];
    retainsFirstChangedBlock?: boolean;
  };
  changedBlocks: MarkdownBlockSnapshot[];
  retiredBlockIds: string[];
  removedSeparator?: string;
  moveSeparators?: MarkdownMoveSeparator[];
};

export type MarkdownReplaceDocumentResult = MarkdownTransactionResult & { removedDocument: object };

export type MarkdownDocumentAdapter = {
  /** Source between adjacent editor rows. Paragraph-based adapters default to a blank line. */
  blockSeparator?: string;
  load(filename: string): Promise<MarkdownDocumentSnapshot>;
  /** Returns a document whose preload has already finished, so it can open without an asynchronous load. */
  takeLoaded?: (filename: string) => MarkdownDocumentSnapshot | undefined;
  getBlock(documentId: string, blockId: string): Promise<MarkdownBlockSnapshot>;
  getBlockSync?: (documentId: string, blockId: string) => MarkdownBlockSnapshot | undefined;
  getBlockIdAtIndexSync?: (documentId: string, index: number) => string | undefined;
  getBlockIndexForIdSync?: (documentId: string, blockId: string) => number;
  getBlockAtIndexSync?: (documentId: string, index: number) => MarkdownBlockMetadata | undefined;
  getBlockIds?: (documentId: string, startIndex: number, count: number) => Promise<string[]>;
  getBlockMetadata?: (documentId: string, startIndex: number, count: number) => Promise<MarkdownBlockMetadata[]>;
  getBlocks(documentId: string, startIndex: number, count: number): Promise<MarkdownBlockSnapshot[]>;
  getFileStatus?(documentId: string): Promise<string>;
  overwrite?(documentId: string): Promise<void>;
  save(documentId: string, expectedIdentity?: string): Promise<string | void>;
  saveAs(documentId: string, filename: string): Promise<void>;
  saveAsSync?(documentId: string, filename: string): void;
  saveCopy?(documentId: string, filename: string): void;
  renameFile?(documentId: string, filename: string, openedFilename: string, expectedIdentity?: string): void;
  resolveFilePath?(filename: string): string;
  close(documentId: string): Promise<void>;
  applyTransaction?: (
    documentId: string,
    transaction: MarkdownTransaction,
  ) => MarkdownTransactionResult | Promise<MarkdownTransactionResult>;
  replaceDocument?: (
    documentId: string,
    startBlockId: string,
    endBlockId: string,
    content?: object,
  ) => MarkdownReplaceDocumentResult | Promise<MarkdownReplaceDocumentResult>;
  applyTransactionSync?: (documentId: string, transaction: MarkdownTransaction) => MarkdownTransactionResult;
};

export type PrepareMarkdownFileRename = (from: string, to: string) => (() => void) | undefined;
export type PersistMarkdownFileRename = (from: string, to: string, restoreFile: () => void) => void;

/** A live pane reference whose UTF-16 range indexes renderedText. */
export type MarkdownPassageReference = Readonly<{
  pane: symbol;
  generation: number;
  blockId: string;
  markdown: string;
  renderedText: string;
  start: number;
  end: number;
  quote: string;
}>;

export type MarkdownSavedPassage = Readonly<Omit<MarkdownPassageReference, "pane" | "generation" | "blockId"> & {
  blockIndex: number;
  sourceHash: string;
}>;

type MarkdownSavedSourcePassage = Readonly<Pick<MarkdownSavedPassage, "blockIndex" | "sourceHash" | "markdown" | "quote"> & {
  sourceQuote: true;
}>;

export type MarkdownStoredPassage = MarkdownSavedPassage | MarkdownSavedSourcePassage;

export type MarkdownPassageDocumentIdentity = Readonly<{
  pane: symbol;
  generation: number;
  filename: string;
}>;

type MarkdownSourcePassage = Readonly<Omit<MarkdownPassageReference, "renderedText" | "start" | "end"> & { sourceQuote: true }>;

export type MarkdownEditablePassage = MarkdownPassageReference | { filename: string; passage: MarkdownStoredPassage };
export type MarkdownPassageTarget = MarkdownEditablePassage | MarkdownSourcePassage;

export type MarkdownPassageEditSource = Readonly<{
  target: MarkdownPassageReference;
  isCurrent(): boolean;
  propose(replacement: string): MarkdownPassageEdit;
}>;

export type MarkdownPassageEdit = Readonly<{
  target: MarkdownPassageReference;
  replacement: string;
  apply(): boolean;
}>;

export type MarkdownPassageDocument = Readonly<{
  identity: MarkdownPassageDocumentIdentity;
  sourceHash: string;
  blocks: readonly string[];
  cite(blockIndex: number, quote: string): MarkdownPassageTarget | null;
  citeSaved(blockIndex: number, quote: string): MarkdownSavedSourcePassage | null;
  isCurrent(): Promise<boolean>;
}>;

export type MarkdownPassageStatus = "ready" | "changed" | "missing" | "unavailable";

export type MarkdownFileSaveGuard = {
  expectedIdentity: string;
  onSaved: (identity: string) => void;
};

export type MarkdownDocumentCommands = {
  capturePassage(onCapture: (reference: MarkdownPassageReference | null) => void): void;
  snapshotPassage(reference: MarkdownPassageReference): Promise<{ filename: string; passage: MarkdownSavedPassage; heading?: string } | null>;
  preparePassageEdit(target: MarkdownEditablePassage): Promise<MarkdownPassageEditSource>;
  getPassageDocumentIdentity(): MarkdownPassageDocumentIdentity | null;
  readPassageDocument(): Promise<MarkdownPassageDocument | null>;
  showPassage(reference: MarkdownPassageTarget, mode: "preview" | "jump", onStatus: (status: MarkdownPassageStatus) => void): Promise<void>;
  clearPassage(previewOnly?: boolean): void;
  reload(): void;
  checkForExternalChanges(): Promise<void>;
  getCloseState(): { document: object; view: object; views: Iterable<object>; isUnchanged: () => boolean } | undefined;
  overwrite(): Promise<void>;
  save(guard?: MarkdownFileSaveGuard): Promise<void>;
  saveAs(filename: string, requireDifferentFile?: boolean): Promise<void>;
  renameFile(basename: string, prepareRename?: PrepareMarkdownFileRename, persistRename?: PersistMarkdownFileRename, file?: { path: string; identity: string; destination?: string }): Promise<void>;
  undo(): void;
  redo(): void;
  selectAll(): void;
  /** Selects the next case-insensitive match, or the first one when `fromStart` is set. */
  find(query: string, backwards?: boolean, fromStart?: boolean, anchor?: "heading" | "block" | { sourceByte: number }, preserveFocus?: boolean): Promise<boolean>;
  commitAndBlurActiveBlock(): boolean;
  extendBlockSelectionDown(): boolean;
  extendBlockSelectionUp(): boolean;
  focus(): void;
  focusFirstBlock(): void;
  focusLastBlock(): void;
  focusNextBlock(): void;
  focusPreviousBlock(): void;
  invalidateLayoutMeasurements(): void;
  moveActiveBlockDown(): void;
  moveActiveBlockUp(): void;
  setParagraph(): void;
  setHeading(level: 1 | 2 | 3 | 4 | 5 | 6): void;
  toggleBold(): void;
  toggleItalic(): void;
  toggleUnderline(): void;
  toggleStrikethrough(): void;
  toggleSpoiler(): void;
  toggleBlockquote(): void;
  toggleCodeBlock(): void;
  toggleOrderedList(): void;
  toggleTaskList(): void;
  toggleUnorderedList(): void;
  insertThematicBreak(): void;
  insertLink(options?: { text?: string; url?: string }): void;
  /** Commits the active draft and returns every block's current markdown with the loaded document's generation. */
  readBlocks(): Promise<{ generation: number; blocks: { id: string; markdown: string; type: string; headingLevel: number }[] }>;
  /**
   * Synchronously replaces block `blockId` of document `generation` with `after` as one undoable edit when it still
   * reads `before`; returns false when it doesn't. An identical `after` changes nothing. Throws without writing unless
   * the edit keeps a plain paragraph one paragraph or changes only a "#" heading's level, leaves every other block
   * unchanged, and the adapter has `getBlockSync` and `applyTransactionSync`.
   */
  replaceBlockText(generation: number, blockId: string, before: string, after: string): boolean;
};

export type MarkdownDocumentCommandState = {
  canCommitAndBlur: boolean;
  canRedo: boolean;
  canUndo: boolean;
};

export type MarkdownSelectionAnchor = {
  kind: "textSelection" | "blockSelection";
  blockId?: string;
  selectedLength?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  itemY?: number;
  itemHeight?: number;
  itemX?: number;
  itemWidth?: number;
};

export type MarkdownSavePolicy = {
  autosave?: boolean;
  debounceMs?: number;
};

export type MarkdownSaveState = "idle" | "saving" | "error";

export type MarkdownDocumentLoadedInfo = {
  documentId: string;
  filename: string;
  blockCount: number;
  sourceSize: number;
};

export type MarkdownDocumentTheme = {
  backgroundColor?: string;
  foregroundColor?: string;
  mutedForegroundColor?: string;
  errorColor?: string;
  selectionColor?: string;
};

export type MarkdownBlockLayoutStyle = {
  marginTop?: number;
  marginBottom?: number;
};

export type MarkdownDocumentLayout = {
  content?: {
    maxWidth?: number;
    horizontalPadding?: number;
    verticalPadding?: number;
  };
  blockSpacing: {
    paragraph: MarkdownBlockLayoutStyle;
    heading: Record<1 | 2 | 3 | 4 | 5 | 6, MarkdownBlockLayoutStyle>;
    codeBlock: MarkdownBlockLayoutStyle;
    blockquote: MarkdownBlockLayoutStyle;
    list: MarkdownBlockLayoutStyle;
    thematicBreak: MarkdownBlockLayoutStyle;
    table: MarkdownBlockLayoutStyle;
    fallback: MarkdownBlockLayoutStyle;
  };
};

export type MarkdownDocumentProps = {
  filename: string;
  /** Reuse the open backing when this file is shown in another view. */
  shareFile?: boolean;
  adapter?: MarkdownDocumentAdapter;
  autoFocusFirstBlock?: boolean;
  estimatedListSize?: { width: number; height: number };
  /** Retain the active text range while an external formatting control owns focus. */
  preserveEditingOnBlur?: boolean;
  /** Keep the captured selection while an overlay owns document input. Defaults to preserveEditingOnBlur. */
  freezeSelection?: boolean;
  savePolicy?: MarkdownSavePolicy;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  markdownStyle?: MarkdownStyle;
  /** Parser options for rendered blocks, such as `{ wikilinks: true }`. */
  md4cFlags?: Md4cFlags;
  markdownLayout?: MarkdownDocumentLayout;
  theme?: MarkdownDocumentTheme;
  commandsRef?: Ref<MarkdownDocumentCommands>;
  onCommandStateChange?: (state: MarkdownDocumentCommandState) => void;
  onLoadError?: (error: Error) => void;
  onLoaded?: (info: MarkdownDocumentLoadedInfo) => void;
  onFileRenamed?: (filename: string) => void;
  /** Handles a pressed link; return true to keep it from opening as a URL. */
  onLinkPress?: (url: string) => boolean;
  onDirtyChange?: (isDirty: boolean) => void;
  onConflictChange?: (status: "changed" | "missing" | null) => void;
  onSaveStateChange?: (state: MarkdownSaveState) => void;
  onSelectionAnchorChange?: (anchor: MarkdownSelectionAnchor | null) => void;
  selectionAnchor$?: Observable<MarkdownSelectionAnchor | null>;
  commentAnchor?: MarkdownSelectionAnchor | null;
  renderCommentBubble?: (anchor: MarkdownSelectionAnchor) => ReactNode;
  selectionToolbarEnabled?: boolean;
  selectionToolbarAnchor?: MarkdownSelectionAnchor | null;
  renderSelectionToolbar?: (anchor: MarkdownSelectionAnchor) => ReactNode;
  renderScrollHeader?: () => ReactNode;
  onError?: (error: Error) => void;
};

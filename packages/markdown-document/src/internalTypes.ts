import type { MarkdownBlockSnapshot, MarkdownDocumentSnapshot, MarkdownMoveSeparator, MarkdownSelectionAnchor } from "./types";

export type DocumentState =
  | {
      status: "loading";
      snapshot?: undefined;
      error?: undefined;
    }
  | {
      status: "loaded";
      snapshot: MarkdownDocumentSnapshot;
      error?: undefined;
    }
  | {
      status: "error";
      snapshot?: undefined;
      error: Error;
    };

export type UpdateBlockHistoryEntry = {
  type: "updateBlockMarkdown";
  blockId: string;
  beforeMarkdown: string;
  afterMarkdown: string;
  selectionOwner?: object;
  beforeSelection?: { start: number; end: number };
  afterSelection?: { start: number; end: number };
};

export type ReplaceBlockRangeHistoryEntry = {
  type: "replaceBlockRange" | "joinEmptyBlocks";
  startBlockId: string;
  endBlockId: string;
  replacementMarkdown: string;
  inverseMarkdown: string;
  restoredBlockIds?: string[];
  inverseSplit?: {
    afterMarkdown: string;
    beforeMarkdown: string;
  };
};

export type SplitBlockHistoryEntry = {
  type: "splitBlock";
  blockId: string;
  beforeMarkdown: string;
  afterMarkdown: string;
  replacementMarkdown: string;
  separator?: string;
  restoredBlockIds?: string[];
};

export type MoveBlockRangeHistoryEntry = {
  type: "moveBlockRange";
  startBlockId: string;
  endBlockId: string;
  targetBlockId: string;
  placement: "before" | "after";
  inverseTargetBlockId: string;
  inversePlacement: "before" | "after";
  moveSeparators?: MarkdownMoveSeparator[];
};

export type HistoryEntry = (
  | UpdateBlockHistoryEntry
  | ReplaceBlockRangeHistoryEntry
  | { type: "replaceDocument"; content: object }
  | SplitBlockHistoryEntry
  | MoveBlockRangeHistoryEntry
) & { savedBefore?: boolean; savedAfter?: boolean };

export type BlockSelectionState = {
  anchorBlockId: string;
  focusBlockId: string;
  textSelection?: import("./textSelection").MarkdownTextSelection;
  selectAllVersion?: number;
};

export type SelectionDragOutsideEvent = {
  direction: string;
  windowX?: number;
  windowY?: number;
};

export type VerticalNavigationOutsideEvent = {
  direction: string;
  preferredX: number;
};

export type NativeSelectionDragOutsideEvent = {
  nativeEvent?: SelectionDragOutsideEvent;
} & SelectionDragOutsideEvent;

export type BlockLayout = {
  y: number;
  height: number;
};

export type OverlayFrame = {
  height: number;
  left: number;
  rowHeight: number;
  top: number;
  width: number;
};

export type ActiveBlockRenderState = {
  activationMode: "nativePointer" | "programmatic" | "find";
  block: MarkdownBlockSnapshot;
  draftMarkdown: string;
  editorFrame?: OverlayFrame;
  selection: number;
};

export type MarkdownBlockRowRenderState = {
  failedRichSource?: string;
  commentAnchor: MarkdownSelectionAnchor | null;
  renderRevision: number;
};

export type MarkdownDocumentRenderState = {
  activeBlocksById: Map<string, ActiveBlockRenderState>;
  blockSelection: BlockSelectionState | null;
  nativeTextSelectionRevision: number;
  rowStatesById: Map<string, MarkdownBlockRowRenderState>;
  selectedBlocksById: Map<string, boolean>;
};

export type ChangeMarkdownHandler = (block: MarkdownBlockSnapshot, markdown: string) => void;
export type ChangeSelectionHandler = (selection: { start: number; end: number }) => void;
export type SelectionDragOutsideHandler = (blockId: string, event: SelectionDragOutsideEvent) => void;
export type VerticalNavigationOutsideHandler = (blockId: string, event: VerticalNavigationOutsideEvent) => void;

import { sha256 } from "@legend-apps/runtime-utils/src/sha256";
import { isMarkdownFileConflictError } from "./fileConflict";
import {
  LegendList,
  type DataSourceOperation,
  type LegendListDataSourceRenderItemProps,
  type LegendListRef,
} from "@legendapp/list/react-native";
import { synchronousScroll } from "@legendapp/list-synchronous-scroll";
import { batch, type Observable } from "@legendapp/state";
import { useObservable, useObserveEffect, useValue } from "@legendapp/state/react";
import {
  MarkdownEditorHost,
  MarkdownEditorHostCommands,
  MarkdownImageViewer,
  getQuestionId,
  parseRichBlock,
  questionFences,
  writeQuestionAnswer,
  type MarkdownViewerImage,
  type QuestionAnswer,
} from "@legend-apps/markdown-block-editor";
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import {
  type EnrichedMarkdownTextInputInstance,
} from "react-native-enriched-markdown";
import {
  Platform,
  Linking,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { nativeMarkdownDocumentAdapter } from "./adapters/nativeMarkdownDocumentAdapter";
import { findBlockIdAtContentY, getBlockSelectionRects } from "./blockSelection";
import { replaceSelectedText, selectedTextFragments, type MarkdownTextSelection } from "./textSelection";
import { MarkdownDocumentBacking } from "./MarkdownDocumentBacking";
import { MarkdownBlockRow } from "./MarkdownBlockRow";
import { markdownDocumentStyles as styles } from "./MarkdownDocument.styles";
import { contentHorizontalPadding, contentMaxWidth, estimatedItemSize, hydrateChunkSize, usesNativeEditorOverlay } from "./constants";
import { getPasteCaret, markdownOffsetAtByte } from "./pasteCaret";
import type {
  ActiveBlockRenderState,
  BlockLayout,
  BlockSelectionState,
  HistoryEntry,
  MarkdownDocumentRenderState,
  OverlayFrame,
  SelectionDragOutsideEvent,
  UpdateBlockHistoryEntry,
  VerticalNavigationOutsideEvent,
} from "./internalTypes";
import {
  blockRowSpacingStyle,
  estimateMarkdownEditorHeight,
  resolveSelectionColor,
  splitMarkdownAtFirstLineBreak,
} from "./markdownLayout";
import { resolveTextSelectionAnchor } from "./selectionAnchor";
import {
  fencedCodeBlockBodyEnd,
  getSplitContinuationMarkdown,
  linkSelectedMarkdown,
  setHeadingMarkdown,
  setParagraphMarkdown,
  thematicBreakMarkdown,
  toggleBlockquoteMarkdown,
  toggleCodeBlockMarkdown,
  toggleOrderedListMarkdown,
  toggleInlineMarkdown,
  toggleTaskListMarkdown,
  toggleUnorderedListMarkdown,
  type HeadingLevel,
} from "./markdownFormatting";
import { mapTypingOffset, mergeTypingEdit } from "./mergeTypingEdit";
import { resolveOptimisticBlockPresentation } from "./optimisticBlockPresentation";
import { defaultMarkdownLayout, defaultMarkdownStyle } from "./styles";
import type {
  MarkdownBlockMetadata,
  MarkdownBlockSnapshot,
  MarkdownDocumentCommandState,
  MarkdownDocumentCommands,
  MarkdownDocumentProps,
  MarkdownSelectionAnchor,
  MarkdownPassageReference,
  MarkdownPassageStatus,
  MarkdownStoredPassage,
  MarkdownDocumentSnapshot,
  MarkdownTransactionResult,
  MarkdownReplaceDocumentResult,
} from "./types";
import { useLatestRef } from "./useLatestRef";

function ObservableMarkdownNativeEditorHost({ activeBlockId$, draftMarkdown$, documentRenderState$, ...props }: Omit<Parameters<typeof MarkdownNativeEditorHost>[0], "activeBlockId" | "activeBlockMarkdown" | "textSelectionJson" | "textSelectionRevision" | "selectAllPaintVersion"> & {
  activeBlockId$: Observable<string | null>;
  draftMarkdown$: Observable<string>;
  documentRenderState$: Observable<MarkdownDocumentRenderState>;
}) {
  const activeBlockId = useValue(activeBlockId$);
  const activeBlockMarkdown = useValue(() => activeBlockId
    ? documentRenderState$.activeBlocksById.get(activeBlockId).block.markdown.get() ?? draftMarkdown$.get()
    : "");
  const textSelectionJson = useValue(() => {
    const selection = documentRenderState$.blockSelection.get();
    return selection?.textSelection ? JSON.stringify(selection.textSelection) : "";
  });
  const textSelectionRevision = useValue(documentRenderState$.nativeTextSelectionRevision);
  const selectAllPaintVersion = useValue(() => documentRenderState$.blockSelection.get()?.selectAllVersion ?? 0);
  return <MarkdownNativeEditorHost textSelectionJson={textSelectionJson} textSelectionRevision={textSelectionRevision} selectAllPaintVersion={selectAllPaintVersion} {...props} activeBlockId={activeBlockId ?? ""} activeBlockMarkdown={activeBlockMarkdown} />;
}

let nextPassageRequestId = 0;
const savedPassageLocations = new WeakMap<MarkdownStoredPassage, { generation: number; blockId: string }>();

const typingHistoryGroupTimeoutMs = 1000;
const markdownLineBreakPattern = /\r\n|\r|\n/g;
const markdownListLinePattern = /^\s*(?:[-*+]|\d+[.)])(?:\s|$)/;
const markdownFenceStartPattern = /^\s*(?:```|~~~)/;

type FocusAdjacentBlockRequest = {
  direction: "up" | "down";
  preferredX?: number;
  collapseFrom?: { blockId: string; selection: BlockSelectionState };
};

type PendingVerticalNavigationSelection = {
  blockId: string;
  direction: "up" | "down";
  preferredX: number;
};

type MarkdownSelectionToolbarFooterProps = {
  anchorPublisherProps: MarkdownBlockSelectionAnchorPublisherProps;
  enabled: boolean;
  renderSelectionToolbar?: (anchor: MarkdownSelectionAnchor) => ReactNode;
  selectionAnchor$: Observable<MarkdownSelectionAnchor | null>;
};

function createMarkdownDocumentRenderState(): MarkdownDocumentRenderState {
  return {
    activeBlocksById: new Map(),
    blockSelection: null,
    nativeTextSelectionRevision: 0,
    rowStatesById: new Map(),
    selectedBlocksById: new Map(),
  };
}

const MarkdownSelectionToolbarFooter = memo(function MarkdownSelectionToolbarFooter({
  anchorPublisherProps,
  enabled,
  renderSelectionToolbar,
  selectionAnchor$,
}: MarkdownSelectionToolbarFooterProps) {
  const anchor = useValue(selectionAnchor$);

  return (
    <View pointerEvents="box-none" style={styles.selectionToolbarFooterContent}>
      <MarkdownBlockSelectionAnchorPublisher {...anchorPublisherProps} />
      {enabled && anchor && renderSelectionToolbar ? renderSelectionToolbar(anchor) : null}
    </View>
  );
});

type MarkdownBlockSelectionAnchorPublisherProps = {
  dataRevision$: Observable<number>;
  enabled: boolean;
  documentRenderState$: Observable<MarkdownDocumentRenderState>;
  getBlockIdAtIndex: (index: number) => string | undefined;
  getBlockIndexById: (blockId: string) => number;
  inactiveOverlayWidth$: Observable<number>;
  listRef: RefObject<LegendListRef | null>;
  onSelectionAnchorChangeRef: RefObject<((anchor: MarkdownSelectionAnchor | null) => void) | undefined>;
  resolvedContentHorizontalPadding: number;
  resolvedContentVerticalPadding: number;
  selectionAnchor$: Observable<MarkdownSelectionAnchor | null>;
};

const MarkdownBlockSelectionAnchorPublisher = memo(function MarkdownBlockSelectionAnchorPublisher({
  dataRevision$,
  enabled,
  documentRenderState$,
  getBlockIdAtIndex,
  getBlockIndexById,
  inactiveOverlayWidth$,
  listRef,
  onSelectionAnchorChangeRef,
  resolvedContentHorizontalPadding,
  resolvedContentVerticalPadding,
  selectionAnchor$,
}: MarkdownBlockSelectionAnchorPublisherProps) {
  const dataRevision = useValue(dataRevision$);
  const blockSelection = useValue(documentRenderState$.blockSelection);
  const inactiveOverlayWidth = useValue(inactiveOverlayWidth$);

  useEffect(() => {
    if (enabled) {
      let blockSelectionAnchor: MarkdownSelectionAnchor | null = null;
      if (blockSelection) {
        const listState = listRef.current?.getState();
        const blockSelectionRects = getBlockSelectionRects({
          blockSelection,
          getBlockIdAtIndex,
          getBlockIndexById,
          getBlockLayout: (_blockId, index) => getBlockLayoutFromListState(listState, index),
        });
        if (blockSelectionRects.length > 0) {
          const firstRect = blockSelectionRects.reduce((closestRect, rect) => (
            rect.y < closestRect.y ? rect : closestRect
          ), blockSelectionRects[0]);
          if (firstRect) {
            blockSelectionAnchor = {
              blockId: firstRect.blockId,
              height: firstRect.height,
              itemHeight: firstRect.height,
              itemWidth: inactiveOverlayWidth,
              itemX: resolvedContentHorizontalPadding,
              itemY: firstRect.y + resolvedContentVerticalPadding,
              kind: "blockSelection",
              width: inactiveOverlayWidth,
              x: resolvedContentHorizontalPadding,
              y: firstRect.y + resolvedContentVerticalPadding,
            };
          }
        }
      }

      selectionAnchor$.set(blockSelectionAnchor);
      onSelectionAnchorChangeRef.current?.(blockSelectionAnchor);
    }
  }, [
    blockSelection,
    dataRevision,
    enabled,
    getBlockIdAtIndex,
    getBlockIndexById,
    inactiveOverlayWidth,
    listRef,
    onSelectionAnchorChangeRef,
    resolvedContentHorizontalPadding,
    resolvedContentVerticalPadding,
    selectionAnchor$,
  ]);

  return null;
});

type SelectionKeyEvent = {
  nativeEvent: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };
};

type MarkdownBlockSelectionInputProps = {
  inputRef: RefObject<TextInput | null>;
  inputText$: Observable<string>;
  selection$: Observable<BlockSelectionState | null>;
  onKeyDown: (event: SelectionKeyEvent) => void;
  onChangeText: (text: string) => void;
  onKeyPress: (event: { nativeEvent: { key: string } }) => void;
};

type NativeEditorFramePayload = {
  blockId: string;
  height: number;
  markdown?: string;
  rowHeight: number;
  width: number;
  x: number;
  y: number;
};

type NativeEditorFrameEvent = {
  nativeEvent: NativeEditorFramePayload;
};

type NativeBackspaceAtStartEvent = {
  nativeEvent: {
    blockId: string;
  };
};

type NativeDeleteAtEndEvent = {
  nativeEvent: {
    blockId: string;
  };
};

type NativeEnterPressedEvent = {
  nativeEvent: {
    afterMarkdown: string;
    blockId: string;
    beforeMarkdown: string;
  };
};

type NativePasteMarkdownEvent = { nativeEvent: NativeEnterPressedEvent["nativeEvent"] & { text: string } };

function hasSameBlockPresentation(left: MarkdownBlockMetadata, right: MarkdownBlockMetadata) {
  return left.type === right.type && left.headingLevel === right.headingLevel && left.depth === right.depth;
}

function estimateSplitEditorContentHeight(
  block: MarkdownBlockSnapshot,
  sourceBlock: MarkdownBlockSnapshot,
  sourceFrame: OverlayFrame,
) {
  const estimatedHeight = estimateMarkdownEditorHeight(block.markdown, sourceFrame.width);
  const sourceEstimatedHeight = estimateMarkdownEditorHeight(sourceBlock.markdown, sourceFrame.width);
  if (!hasSameBlockPresentation(block, sourceBlock) || sourceFrame.height <= 0 || sourceEstimatedHeight <= 0) {
    return estimatedHeight;
  }

  return Math.ceil(estimatedHeight * (sourceFrame.height / sourceEstimatedHeight));
}

type MarkdownNativeEditorHostProps = {
  activeBlockId: string | null;
  activeBlockMarkdown: string;
  children: ReactNode;
  containerRef: RefObject<View | null>;
  markdownLayoutConfigJson?: string;
  textSelectionJson: string;
  textSelectionRevision: number;
  selectAllPaintVersion: number;
  onPassageCapture: NonNullable<ComponentProps<typeof MarkdownEditorHost>["onPassageCapture"]>;
  onPassageUnavailable: NonNullable<ComponentProps<typeof MarkdownEditorHost>["onPassageUnavailable"]>;
  onTextSelectionChange: NonNullable<ComponentProps<typeof MarkdownEditorHost>["onTextSelectionChange"]>;
  onTextSelectionReveal: (event: { nativeEvent: { index: number; upwards: boolean } }) => void;
  onTextSelectionVerticalCollapse: (event: { nativeEvent: { blockId: string; upwards: boolean; preferredX: number } }) => void;
  onTextSelectionAction: (event: { nativeEvent: { action: string; text: string } }) => void;
  onBeginEditing: (event: NativeEditorFrameEvent) => void;
  onBackspaceAtStart: (event: NativeBackspaceAtStartEvent) => void;
  onDeleteAtEnd: (event: NativeDeleteAtEndEvent) => void;
  onEnterPressed: (event: NativeEnterPressedEvent) => void;
  onPasteMarkdown: (event: NativePasteMarkdownEvent) => void;
  onActiveBlockSynchronized: (event: { nativeEvent: { blockId: string; before: string; after: string } }) => void;
  onEditorFrameChange: (event: NativeEditorFrameEvent) => void;
  onLayout: () => void;
  style: StyleProp<ViewStyle>;
};

const MarkdownNativeEditorHost = memo(function MarkdownNativeEditorHost({
  activeBlockId,
  activeBlockMarkdown,
  children,
  containerRef,
  markdownLayoutConfigJson,
  textSelectionJson,
  textSelectionRevision,
  selectAllPaintVersion,
  onPassageCapture,
  onPassageUnavailable,
  onTextSelectionChange,
  onTextSelectionReveal,
  onTextSelectionVerticalCollapse,
  onTextSelectionAction,
  onBeginEditing,
  onBackspaceAtStart,
  onDeleteAtEnd,
  onEnterPressed,
  onPasteMarkdown,
  onActiveBlockSynchronized,
  onEditorFrameChange,
  onLayout,
  style,
}: MarkdownNativeEditorHostProps) {
  return (
    <MarkdownEditorHost
      ref={containerRef}
      activeBlockId={activeBlockId ?? ""}
      activeBlockMarkdown={activeBlockMarkdown}
      markdownLayoutConfigJson={markdownLayoutConfigJson}
      textSelectionJson={textSelectionJson}
      textSelectionRevision={textSelectionRevision}
      selectAllPaintVersion={selectAllPaintVersion}
      onPassageCapture={onPassageCapture}
      onPassageUnavailable={onPassageUnavailable}
      onTextSelectionChange={onTextSelectionChange}
      onTextSelectionReveal={onTextSelectionReveal}
      onTextSelectionVerticalCollapse={onTextSelectionVerticalCollapse}
      onTextSelectionAction={onTextSelectionAction}
      onBeginEditing={onBeginEditing}
      onBackspaceAtStart={onBackspaceAtStart}
      onDeleteAtEnd={onDeleteAtEnd}
      onEnterPressed={onEnterPressed}
      onPasteMarkdown={onPasteMarkdown}
      onActiveBlockSynchronized={onActiveBlockSynchronized}
      onEditorFrameChange={onEditorFrameChange}
      onLayout={onLayout}
      style={style}
    >
      {children}
    </MarkdownEditorHost>
  );
});

const blockSelectionInputPlatformProps = Platform.OS === "macos"
  ? { enableFocusRing: false }
  : {};

const blockSelectionArrowKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].map((key) => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
}));

const MarkdownBlockSelectionInput = memo(function MarkdownBlockSelectionInput({
  inputRef,
  inputText$,
  selection$,
  onKeyDown,
  onChangeText,
  onKeyPress,
}: MarkdownBlockSelectionInputProps) {
  const inputText = useValue(inputText$);
  const handlesArrows = useValue(() => {
    const selection = selection$.get();
    return usesNativeEditorOverlay && !!selection && !selection.textSelection &&
      (Boolean(selection.selectAllVersion) || selection.anchorBlockId === selection.focusBlockId);
  });

  return (
    <TextInput
      {...blockSelectionInputPlatformProps}
      {...(handlesArrows ? { keyDownEvents: blockSelectionArrowKeys, onKeyDown } : {})}
      ref={inputRef}
      autoCorrect={false}
      multiline={false}
      nativeID="markdown-block-selection-input"
      onChangeText={onChangeText}
      onKeyPress={onKeyPress}
      style={styles.blockSelectionInput}
      value={inputText}
    />
  );
});

function uniqueSourceQuoteStart(markdown: string, quote: string) {
  if (!quote.trim() || /[\uD800-\uDFFF]/u.test(quote)) return -1;
  const start = markdown.indexOf(quote);
  return start >= 0 && markdown.indexOf(quote, start + 1) === -1 ? start : -1;
}

function countMarkdownLineBreaks(markdown: string) {
  return markdown.match(markdownLineBreakPattern)?.length ?? 0;
}

function waitForAnimationFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

// Shared across editors, so a document generation from one editor instance never matches another's.

// Characters a paragraph can hold without Markdown syntax, other than ordered list markers.
const plainParagraphText = /^[\p{L}\p{N} \n.,;:!?'’"()]*$/u;

/**
 * Whether editing a plain paragraph from `before` to `after` keeps it one paragraph: both are free of Markdown syntax,
 * no line is added or removed, and every changed line starts with a letter, so it cannot become a list item.
 */
function isPlainParagraphEdit(before: string, after: string) {
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  return plainParagraphText.test(before) && plainParagraphText.test(after) && beforeLines.length === afterLines.length &&
    afterLines.every((line, index) => line === beforeLines[index] || /^\p{L}/u.test(line));
}

/** Whether `after` changes only the number of `#` markers of a one-line heading. */
function isHeadingLevelEdit(before: string, after: string) {
  const text = (markdown: string) => /^#{1,6}([ \t].*)$/.exec(markdown)?.[1];
  return text(before) !== undefined && text(before) === text(after);
}

function activeInputMarkdownForBlock(_block: MarkdownBlockSnapshot | undefined, markdown: string) {
  return markdown;
}

function activeInputSelectionForBlock(_block: MarkdownBlockSnapshot | undefined, selection: number, _markdown: string) {
  return selection;
}

type MarkdownLegendListState = ReturnType<LegendListRef["getState"]>;

function getBlockLayoutFromListState(listState: MarkdownLegendListState | undefined, index: number): BlockLayout | undefined {
  let layout: BlockLayout | undefined;
  if (
    listState &&
    index >= 0 &&
    typeof listState.positionAtIndex === "function" &&
    typeof listState.sizeAtIndex === "function"
  ) {
    const y = listState.positionAtIndex(index);
    const height = listState.sizeAtIndex(index);
    if (
      typeof y === "number" &&
      Number.isFinite(y) &&
      typeof height === "number" &&
      Number.isFinite(height)
    ) {
      layout = { y, height };
    }
  }
  return layout;
}

function isTwoLineMarkdownPasteFromEmptyBlock(markdown: string) {
  const lines = markdown.split(markdownLineBreakPattern);
  return lines.length === 2 && (
    (markdownFenceStartPattern.test(lines[0] ?? "") && (lines[1] ?? "").length > 0) ||
    (markdownListLinePattern.test(lines[0] ?? "") && markdownListLinePattern.test(lines[1] ?? ""))
  );
}

function isFencedCodeMarkdown(markdown: string) {
  return markdownFenceStartPattern.test(markdown.split(markdownLineBreakPattern)[0] ?? "");
}

function getCodeBlockBodyStart(markdown: string) {
  return /^ {0,3}(?:`{3,}|~{3,})[^\r\n]*(?:\r\n|\r|\n)/.exec(markdown)?.[0].length ?? 0;
}

function getStructuralSplitMarkdown(
  markdown: string,
  committedMarkdown: string,
  selection: { start: number; end: number },
) {
  const splitMarkdown = splitMarkdownAtFirstLineBreak(markdown);
  const isCollapsedSelection = selection.start === selection.end;
  const shouldSplit =
    splitMarkdown &&
    isCollapsedSelection &&
    !committedMarkdown.includes("\n") &&
    countMarkdownLineBreaks(markdown) === 1 &&
    !(committedMarkdown.length === 0 && isTwoLineMarkdownPasteFromEmptyBlock(markdown));

  return shouldSplit ? splitMarkdown : null;
}

function isMarkdownBlockSnapshot(block: MarkdownBlockMetadata): block is MarkdownBlockSnapshot {
  return typeof (block as Partial<MarkdownBlockSnapshot>).markdown === "string";
}

export const MarkdownDocument = forwardRef<MarkdownDocumentCommands, MarkdownDocumentProps>(
  ({ adapter = nativeMarkdownDocumentAdapter, filename, onFileRenamed, shareFile = false, ...props }, ref) => {
    const previous = useRef<MarkdownDocumentBacking | null>(null);
    const hasLoadedDocumentRef = useRef(false);
    const [backing, setBacking] = useState<MarkdownDocumentBacking | null>(null);
    useLayoutEffect(() => {
      const current = previous.current;
      const next = current?.filename === filename && !shareFile && !current.isShared && current.adapter === adapter
        ? current : MarkdownDocumentBacking.acquire(adapter, filename, shareFile);
      previous.current = next;
      setBacking(next);
      return next.retain();
    }, [adapter, filename, shareFile]);
    const handleFileRenamed = (destination: string) => {
      if (!onFileRenamed) return;
      const presentedPath = filename.slice(0, filename.lastIndexOf("/") + 1)
        + destination.slice(destination.lastIndexOf("/") + 1);
      const resolved = adapter.resolveFilePath?.(presentedPath) ?? presentedPath;
      onFileRenamed(resolved === destination ? presentedPath : destination);
    };
    return backing && <MarkdownDocumentView key={backing.id} {...props} adapter={adapter}
      backing={backing} filename={filename} hasLoadedDocumentRef={hasLoadedDocumentRef}
      onFileRenamed={handleFileRenamed} ref={ref} />;
  },
);

export const MarkdownDocumentView = forwardRef<MarkdownDocumentCommands, MarkdownDocumentProps & {
  backing: MarkdownDocumentBacking;
  hasLoadedDocumentRef: RefObject<boolean>;
}>(
  (
    {
      adapter = nativeMarkdownDocumentAdapter,
      autoFocusFirstBlock,
      estimatedListSize,
      backing,
      filename,
      hasLoadedDocumentRef,
      preserveEditingOnBlur,
      freezeSelection = preserveEditingOnBlur,
      commandsRef,
      commentAnchor,
      contentContainerStyle,
      markdownLayout,
      markdownStyle,
      md4cFlags,
      onDirtyChange,
      onCommandStateChange,
      onError,
      onLoadError,
      onLoaded,
      onFileRenamed,
      onLinkPress,
      onConflictChange,
      onSaveStateChange,
      onSelectionAnchorChange,
      renderCommentBubble,
      renderScrollHeader,
      renderSelectionToolbar,
      savePolicy,
      selectionAnchor$: selectionAnchorProp$,
      selectionToolbarEnabled,
      selectionToolbarAnchor,
      style,
      theme,
    },
    ref,
  ) => {
    "use no memo";
    const blockSeparator = adapter.blockSeparator ?? "\n\n";
    // React Compiler does not yet support the editor's async transaction control flow.

    const { loadVersionRef, currentRevisionRef, undoStackRef, redoStackRef, suppressHistoryRef, typingHistoryGroupRef } = backing;
    const documentState$ = backing.state$;
    const questionIndexRef = useRef<{ documentId: string; revision: number; counts: Map<string, number>; blockIds: Set<string> } | undefined>(undefined);
    const viewRef = useRef<Parameters<MarkdownDocumentBacking["connect"]>[0] | undefined>(undefined);
    const hydrateFrameRef = useRef<number | undefined>(undefined);
    const containerRef = useRef<View>(null);
    const listRef = useRef<LegendListRef | null>(null);
    const initialRowsPending = useRef(true);
    const finishInitialRows = useCallback(() => { initialRowsPending.current = false; }, []);
    const initialRows = Math.ceil((estimatedListSize?.height ?? 0) / 16);
    const activeInputRef = useRef<EnrichedMarkdownTextInputInstance | null>(null);
    const [viewerImage, setViewerImage] = useState<MarkdownViewerImage | null>(null);
    const commitQueueRef = useRef(Promise.resolve());
    // A shared file can already be loaded when this view mounts. Its first rows render before onLoad runs.
    const initialDocumentState = documentState$.peek();
    const loadedSnapshotRef = useRef(initialDocumentState.status === "loaded" ? initialDocumentState.snapshot : null);
    const activeBlockSnapshotRef = useRef<MarkdownBlockSnapshot | undefined>(undefined);
    const peerBlockRef = useRef<MarkdownBlockSnapshot | undefined>(undefined);
    const absorbedSourceRef = useRef<{
      documentId: string;
      blockId: string;
      markdown: string;
      suffix: string;
    } | null>(null);
    const blockSelectionInputRef = useRef<TextInput | null>(null);
    const blockSelectionGestureRef = useRef<BlockSelectionState | null>(null);
    const activeInputSelectionRef = useRef({ start: 0, end: 0 });
    const previousInputSelectionRef = useRef({ start: 0, end: 0 });
    const draftSelectionRef = useRef({ before: { start: 0, end: 0 }, after: { start: 0, end: 0 } });
    const nativeEditingBlockIdRef = useRef<string | null>(null);
    const pendingSplitRef = useRef<{
      afterMarkdown: string;
      inputAfterMarkdown: string;
      inputBeforeMarkdown: string;
      rebasedAfterMarkdown: string;
      sourceBlockId: string;
    } | null>(null);
    const pendingMergeRef = useRef<{
      currentMarkdown: string;
      inputMarkdown: string;
      leadingMarkdown: string;
      mergedMarkdown: string;
      sourceBlockId: string;
      trailingMarkdown: string;
    } | null>(null);
    const focusAdjacentBlockQueueRef = useRef<FocusAdjacentBlockRequest[]>([]);
    const focusAdjacentBlockInFlightRef = useRef(false);
    const pendingVerticalNavigationSelectionRef = useRef<PendingVerticalNavigationSelection | null>(null);
    const activeRenderBlockIdRef = useRef<string | null>(null);
    const selectedRenderBlockIdsRef = useRef(new Set<string>());
    const selectAllVersionRef = useRef(0);
    const commentAnchorBlockIdRef = useRef<string | null>(null);
    const overlayFrameRef = useRef<OverlayFrame | undefined>(undefined);
    const overlayFrameBlockIdRef = useRef<string | undefined>(undefined);
    const pendingInitialEditorFrameRef = useRef<{ blockId: string; frame: OverlayFrame } | undefined>(undefined);
    const draftMarkdown$ = useObservable("");
    const committedMarkdownRef = useRef("");
    const findMatchRef = useRef<{ query: string; blockId: string; offset: number } | undefined>(undefined);
    const commandStateRef = useRef<MarkdownDocumentCommandState>({ canCommitAndBlur: false, canRedo: false, canUndo: false });
    const selectionAnchorRequestRef = useRef(0);
    const internalSelectionAnchor$ = useObservable<MarkdownSelectionAnchor | null>(null);
    const selectionAnchor$ = selectionAnchorProp$ ?? internalSelectionAnchor$;
    const documentRenderState$ = useObservable(createMarkdownDocumentRenderState);
    const [passagePane] = useState(() => Symbol());
    const passageCaptureRef = useRef<{
      requestId: number;
      generation: number;
      onCapture: (reference: MarkdownPassageReference | null) => void;
    } | null>(null);
    const passageRevealRef = useRef<{
      requestId: number;
      mode: "preview" | "jump";
      onStatus: (status: MarkdownPassageStatus) => void;
    } | null>(null);
    const blockDataSourceRef = useRef(backing.dataSource);
    const blockDataSource = backing.dataSource;
    // Retain the native document until this pane commits the replacement list.
    useLayoutEffect(() => {
      if (blockDataSource) return backing.retainDataSource(blockDataSource);
    }, [backing, blockDataSource]);
    const blockDataRevision$ = useObservable(0);
    const activeEditor$ = useObservable({
      blockId: null as string | null,
      selection: 0,
      activationMode: "programmatic" as ActiveBlockRenderState["activationMode"],
    });
    const activeBlockId = useValue(activeEditor$.blockId);
    const hasBlockSelection = useValue(() => documentRenderState$.blockSelection.get() !== null);
    const blockSelectionInputText$ = useObservable("");
    const layoutMetrics$ = useObservable({
      containerWindowY: 0,
      containerWidth: estimatedListSize?.width ?? 0,
    });
    const textSelectionAnchor$ = useObservable<MarkdownSelectionAnchor | null>(null);

    const documentStatus = useValue(documentState$.status);
    const documentState = documentState$.peek();
    const documentError = documentState.status === "error" ? documentState.error.message : undefined;
    const onDirtyChangeRef = useLatestRef(onDirtyChange);
    const onCommandStateChangeRef = useLatestRef(onCommandStateChange);
    const onErrorRef = useLatestRef(onError);
    const onConflictChangeRef = useLatestRef(onConflictChange);
    const onLoadErrorRef = useLatestRef(onLoadError);
    const onLinkPressRef = useLatestRef(onLinkPress);
    const handleLinkPress = useCallback((url: string) => {
      if (!onLinkPressRef.current?.(url)) Linking.openURL(url).catch(() => {});
    }, [onLinkPressRef]);
    const onLoadedRef = useLatestRef(onLoaded);
    const onFileRenamedRef = useLatestRef(onFileRenamed);
    const onSaveStateChangeRef = useLatestRef(onSaveStateChange);
    const preserveEditingOnBlurRef = useLatestRef(preserveEditingOnBlur);
    const freezeSelectionRef = useLatestRef(freezeSelection);
    const onSelectionAnchorChangeRef = useLatestRef(onSelectionAnchorChange);
    const resolvedMarkdownLayout = markdownLayout ?? defaultMarkdownLayout;
    const resolvedMarkdownStyle = markdownStyle ?? defaultMarkdownStyle;
    const getBlockCount = useCallback(() => blockDataSourceRef.current?.getLength() ?? 0, []);
    const getBlockIdAtIndex = useCallback((index: number) => blockDataSourceRef.current?.getItem(index), []);
    const getBlockIndexById = useCallback((blockId: string | undefined | null) => (
      blockId ? blockDataSourceRef.current?.getIndexForBlockId(blockId) ?? -1 : -1
    ), []);
    const nativeMarkdownLayoutConfigJson = useMemo(
      () => usesNativeEditorOverlay ? JSON.stringify({ blockSpacing: resolvedMarkdownLayout.blockSpacing }) : undefined,
      [resolvedMarkdownLayout],
    );
    const resolvedContentMaxWidth = resolvedMarkdownLayout.content?.maxWidth ?? contentMaxWidth;
    const horizontalPadding = resolvedMarkdownLayout.content?.horizontalPadding ?? contentHorizontalPadding;
    // Let Yoga center and resize the text in one layout pass. The list still spans both gutters.
    const columnStyle = useMemo<ViewStyle>(() => ({
      alignSelf: "center",
      maxWidth: Math.max(1, resolvedContentMaxWidth - horizontalPadding * 2),
      width: "100%",
    }), [horizontalPadding, resolvedContentMaxWidth]);
    const containerWidth = useValue(layoutMetrics$.containerWidth);
    const resolvedContentHorizontalPadding = horizontalPadding + Math.max(0, (containerWidth - resolvedContentMaxWidth) / 2);
    const inactiveOverlayWidth$ = useObservable(contentMaxWidth - contentHorizontalPadding * 2);
    useLayoutEffect(() => {
      if (containerWidth) inactiveOverlayWidth$.set(Math.max(1, containerWidth - resolvedContentHorizontalPadding * 2));
    }, [containerWidth, inactiveOverlayWidth$, resolvedContentHorizontalPadding]);
    const resolvedContentVerticalPadding = resolvedMarkdownLayout.content?.verticalPadding ?? 48;
    const [scrollHeaderHeight, setScrollHeaderHeight] = useState(0);
    const topOffset = renderScrollHeader ? scrollHeaderHeight : resolvedContentVerticalPadding;

    // Publish the active row at the mutation boundary, without a React render/effect hop.
    const publishActiveEditor = useCallback(() => {
      const { blockId, selection, activationMode } = activeEditor$.peek();
      const previousId = activeRenderBlockIdRef.current;
      batch(() => {
        if (previousId && previousId !== blockId) {
          documentRenderState$.activeBlocksById.get(previousId).delete();
          if (overlayFrameBlockIdRef.current === previousId) {
            overlayFrameRef.current = undefined;
            overlayFrameBlockIdRef.current = undefined;
          }
        }
        const block = activeBlockSnapshotRef.current;
        if (blockId && block?.id === blockId) {
          const previous = documentRenderState$.activeBlocksById.get(blockId).peek();
          const pending = pendingInitialEditorFrameRef.current;
          const markdown = draftMarkdown$.peek();
          documentRenderState$.activeBlocksById.get(blockId).set({
            activationMode,
            block: { ...block, markdown },
            draftMarkdown: markdown,
            editorFrame: previous?.editorFrame
              ?? (overlayFrameBlockIdRef.current === blockId ? overlayFrameRef.current : undefined)
              ?? (pending?.blockId === blockId ? pending.frame : undefined),
            selection,
          });
          if (pending?.blockId === blockId) pendingInitialEditorFrameRef.current = undefined;
          activeRenderBlockIdRef.current = blockId;
        } else if (!blockId) {
          activeRenderBlockIdRef.current = null;
        }
      });
    }, [activeEditor$, documentRenderState$, draftMarkdown$]);
    const setActiveActivationMode = useCallback((mode: ActiveBlockRenderState["activationMode"]) => {
      activeEditor$.activationMode.set(mode);
      publishActiveEditor();
    }, [activeEditor$, publishActiveEditor]);
    const setActiveSelection = useCallback((selection: number) => {
      activeEditor$.selection.set(selection);
      publishActiveEditor();
    }, [activeEditor$, publishActiveEditor]);
    const setActiveBlockId = useCallback((blockId: string | null) => {
      batch(() => {
        activeEditor$.blockId.set(blockId);
        publishActiveEditor();
      });
    }, [activeEditor$, publishActiveEditor]);
    const setDraftMarkdown = useCallback((markdown: string) => {
      batch(() => {
        draftMarkdown$.set(markdown);
        publishActiveEditor();
      });
    }, [draftMarkdown$, publishActiveEditor]);

    const reportAsyncError = useCallback(
      (error: unknown) => {
        const nextError = error instanceof Error ? error : new Error(String(error));
        if (!isMarkdownFileConflictError(nextError) || !onConflictChangeRef.current) {
          onErrorRef.current?.(nextError);
        }
      },
      [onConflictChangeRef, onErrorRef],
    );

    const clearOverlayFrame = useCallback(() => {
      overlayFrameRef.current = undefined;
      overlayFrameBlockIdRef.current = undefined;
    }, []);

    const markDirty = backing.markDirty;
    useLayoutEffect(() => backing.configureSave(savePolicy), [backing, savePolicy]);
    useObserveEffect(() => { onDirtyChangeRef.current?.(backing.status$.dirty.get()); });
    useObserveEffect(() => { onConflictChangeRef.current?.(backing.status$.conflict.get()); });
    useObserveEffect(() => { onSaveStateChangeRef.current?.(backing.status$.save.get()); });

    const publishSelectedBlockIds = useCallback(() => {
      const selection = documentRenderState$.blockSelection.peek();
      const selectedIds = new Set<string>();
      if (selection && !selection.textSelection && !(usesNativeEditorOverlay && selection.selectAllVersion)) {
        const anchor = getBlockIndexById(selection.anchorBlockId);
        const focus = getBlockIndexById(selection.focusBlockId);
        if (anchor >= 0 && focus >= 0) {
          for (let index = Math.min(anchor, focus); index <= Math.max(anchor, focus); index += 1) {
            const id = getBlockIdAtIndex(index);
            if (id) selectedIds.add(id);
          }
        }
      }
      batch(() => {
        selectedRenderBlockIdsRef.current.forEach((id) => {
          if (!selectedIds.has(id)) documentRenderState$.selectedBlocksById.get(id).delete();
        });
        selectedIds.forEach((id) => {
          if (!selectedRenderBlockIdsRef.current.has(id)) documentRenderState$.selectedBlocksById.get(id).set(true);
        });
      });
      selectedRenderBlockIdsRef.current = selectedIds;
    }, [documentRenderState$, getBlockIdAtIndex, getBlockIndexById]);
    const setNextBlockSelection = useCallback((selection: BlockSelectionState | null, nativeRevision?: number) => {
      batch(() => {
        if (nativeRevision !== undefined) documentRenderState$.nativeTextSelectionRevision.set(nativeRevision);
        documentRenderState$.blockSelection.set(selection);
        publishSelectedBlockIds();
      });
    }, [documentRenderState$, publishSelectedBlockIds]);

    const setBlockRowCommentAnchor = useCallback((blockId: string, nextCommentAnchor: MarkdownSelectionAnchor | null) => {
      const rowState$ = documentRenderState$.rowStatesById.get(blockId);
      const rowState = rowState$.peek();
      if (rowState?.commentAnchor !== nextCommentAnchor) {
        if (rowState || nextCommentAnchor) {
          rowState$.set({
            ...rowState,
            commentAnchor: nextCommentAnchor,
            renderRevision: rowState?.renderRevision ?? 0,
          });
        }
      }
    }, [documentRenderState$]);

    const bumpBlockRowRenderRevision = useCallback((blockId: string) => {
      const rowState$ = documentRenderState$.rowStatesById.get(blockId);
      const rowState = rowState$.peek();
      rowState$.set({
        ...rowState,
        commentAnchor: rowState?.commentAnchor ?? null,
        renderRevision: (rowState?.renderRevision ?? 0) + 1,
      });
    }, [documentRenderState$]);

    const bumpTransactionRowRenderRevisions = useCallback((result: MarkdownTransactionResult) => {
      batch(() => {
        result.retiredBlockIds.forEach((blockId) => {
          documentRenderState$.rowStatesById.get(blockId).delete();
        });
        result.changedRange.blockIds.forEach(bumpBlockRowRenderRevision);
      });
    }, [bumpBlockRowRenderRevision, documentRenderState$]);

    const publishCommandState = useCallback(() => backing.publishHistory(), [backing]);
    useObserveEffect(() => {
      const canCommitAndBlur = Boolean(activeEditor$.blockId.get() && !documentRenderState$.blockSelection.get()?.textSelection);
      const canRedo = backing.history$.canRedo.get();
      const canUndo = backing.history$.canUndo.get();
      const currentState = commandStateRef.current;
      if (canCommitAndBlur !== currentState.canCommitAndBlur || canRedo !== currentState.canRedo || canUndo !== currentState.canUndo) {
        const nextState = { canCommitAndBlur, canRedo, canUndo };
        commandStateRef.current = nextState;
        onCommandStateChangeRef.current?.(nextState);
      }
    });

    const clearTypingHistoryGroup = useCallback(() => {
      typingHistoryGroupRef.current = undefined;
    }, []);

    const pushHistoryEntry = useCallback((entry: HistoryEntry) => {
      entry.savedBefore = undoStackRef.current.at(-1)?.savedAfter
        ?? redoStackRef.current.at(-1)?.savedAfter
        ?? (undoStackRef.current.length === 0 && redoStackRef.current.length === 0);
      undoStackRef.current.push(entry);
    }, []);

    const pushUpdateBlockHistoryEntry = useCallback(
      (entry: UpdateBlockHistoryEntry, options: { groupTyping?: boolean } = {}) => {
        if (suppressHistoryRef.current) {
          return;
        }

        const now = Date.now();
        const currentGroup = typingHistoryGroupRef.current;
        if (
          options.groupTyping &&
          currentGroup &&
          currentGroup.view === viewRef &&
          currentGroup.entry.blockId === entry.blockId &&
          currentGroup.entry.afterMarkdown === entry.beforeMarkdown &&
          now - currentGroup.updatedAt <= typingHistoryGroupTimeoutMs
        ) {
          currentGroup.entry.afterMarkdown = entry.afterMarkdown;
          currentGroup.entry.afterSelection = entry.afterSelection;
          currentGroup.updatedAt = now;
          redoStackRef.current = [];
          publishCommandState();
          return;
        }

        entry.selectionOwner = viewRef;
        pushHistoryEntry(entry);
        redoStackRef.current = [];
        typingHistoryGroupRef.current = options.groupTyping
          ? { entry, updatedAt: now, view: viewRef }
          : undefined;
        publishCommandState();
      },
      [publishCommandState, pushHistoryEntry],
    );

    const publishTextSelectionAnchor = useCallback((anchor: MarkdownSelectionAnchor | null) => {
      textSelectionAnchor$.set(anchor);
      if (!documentRenderState$.blockSelection.peek() && selectionToolbarAnchor === undefined) {
        selectionAnchor$.set(anchor);
        onSelectionAnchorChangeRef.current?.(anchor);
      }
    }, [onSelectionAnchorChangeRef, selectionAnchor$, selectionToolbarAnchor, textSelectionAnchor$, documentRenderState$]);

    const clearTextSelectionAnchor = useCallback(() => {
      selectionAnchorRequestRef.current += 1;
      activeInputSelectionRef.current = { start: 0, end: 0 };
      publishTextSelectionAnchor(null);
    }, [publishTextSelectionAnchor]);

    const updateTextSelectionAnchor = useCallback((selection: { start: number; end: number }) => {
      if (freezeSelectionRef.current) return;
      const previous = activeInputSelectionRef.current;
      if (previous.start !== selection.start || previous.end !== selection.end) {
        previousInputSelectionRef.current = previous;
      }
      activeInputSelectionRef.current = selection;
      const requestId = selectionAnchorRequestRef.current + 1;
      selectionAnchorRequestRef.current = requestId;
      const selectedLength = Math.abs(selection.end - selection.start);
      const selectionStart = Math.min(selection.start, selection.end);
      const selectionEnd = Math.max(selection.start, selection.end);

      if (selection.start === selection.end) {
        publishTextSelectionAnchor(null);
        return;
      }

      requestAnimationFrame(() => {
        const input = activeInputRef.current;
        if (!input || !containerRef.current || requestId !== selectionAnchorRequestRef.current) {
          return;
        }

        input.getCaretRect().then((caretRect) => {
          if (requestId !== selectionAnchorRequestRef.current) {
            return;
          }

          input.measureInWindow((inputX, inputY, inputWidth, inputHeight) => {
            containerRef.current?.measureInWindow((containerX, containerY) => {
              if (requestId !== selectionAnchorRequestRef.current) {
                return;
              }
              const measuredItemX = inputX - containerX;
              const measuredItemY = inputY - containerY;
              const activeBlockId = activeEditor$.blockId.peek() ?? undefined;
              const activeBlockIndex = getBlockIndexById(activeBlockId);
              const activeBlockLayout = getBlockLayoutFromListState(listRef.current?.getState(), activeBlockIndex);
              const nativeOverlayFrame = usesNativeEditorOverlay ? overlayFrameRef.current : undefined;
              const contentItemX = activeBlockLayout
                ? resolvedContentHorizontalPadding
                : nativeOverlayFrame?.left ?? measuredItemX;
              const itemY = activeBlockLayout
                ? activeBlockLayout.y + topOffset
                : nativeOverlayFrame
                ? nativeOverlayFrame.top + topOffset
                : measuredItemY;
              const inactiveOverlayWidth = inactiveOverlayWidth$.peek();
              const itemWidth = activeBlockLayout
                ? inactiveOverlayWidth
                : nativeOverlayFrame?.width ?? inputWidth;
              const itemHeight = activeBlockLayout?.height ?? nativeOverlayFrame?.height ?? inputHeight;
              const paragraphStyle = resolvedMarkdownStyle.paragraph;
              const paragraphFontSize = typeof paragraphStyle?.fontSize === "number" ? paragraphStyle.fontSize : 16;
              const paragraphLineHeight = typeof paragraphStyle?.lineHeight === "number"
                ? paragraphStyle.lineHeight
                : Math.ceil(paragraphFontSize * 1.5);
              const anchor = resolveTextSelectionAnchor({
                blockId: activeBlockId,
                caretRect,
                contentItemX,
                itemHeight,
                itemWidth,
                itemY,
                paragraphLineHeight,
                scrollOffsetY: activeBlockLayout || nativeOverlayFrame ? 0 : (listRef.current?.getState().scroll ?? 0),
                selectedLength,
              });
              publishTextSelectionAnchor(anchor);
            });
          });
        }).catch(reportAsyncError);
      });
    }, [freezeSelectionRef, getBlockIndexById,
      inactiveOverlayWidth$,
      layoutMetrics$,
      publishTextSelectionAnchor,
      reportAsyncError,
      resolvedContentHorizontalPadding,
      topOffset,
      resolvedMarkdownStyle, activeEditor$]);

    const cancelHydration = useCallback(() => {
      if (hydrateFrameRef.current !== undefined) {
        cancelAnimationFrame(hydrateFrameRef.current);
        hydrateFrameRef.current = undefined;
      }
    }, []);

    const getBlockAtIndexForRender = useCallback((blockId: string, index: number): MarkdownBlockMetadata | undefined => {
      const activeBlock = activeBlockSnapshotRef.current;
      if (activeBlock?.id === blockId) {
        return activeBlock;
      }

      const snapshot = loadedSnapshotRef.current;
      if (!snapshot) {
        return undefined;
      }

      let block = adapter.getBlockAtIndexSync?.(snapshot.documentId, index);
      // Retained list rows may render with their pre-splice index. Resolve the
      // stable ID before treating a shifted block as missing.
      if (block?.id !== blockId) {
        const currentIndex = getBlockIndexById(blockId);
        if (currentIndex >= 0 && currentIndex !== index) {
          block = adapter.getBlockAtIndexSync?.(snapshot.documentId, currentIndex);
        }
      }
      if (block?.id !== blockId) {
        const initialBlock = snapshot.initialBlocks[index];
        return initialBlock?.id === blockId ? initialBlock : undefined;
      }

      // Only rich-block candidates need their source on the JS render path.
      return usesNativeEditorOverlay && (block.type === "codeBlock" || block.type === "quote")
        ? adapter.getBlockSync?.(snapshot.documentId, blockId) ?? block
        : block;
    }, [adapter, getBlockIndexById]);

    const getMarkdownBlockItemType = useCallback((blockId: string | undefined, index: number) => {
      if (!blockId) {
        return "unknown";
      }
      const block = getBlockAtIndexForRender(blockId, index);
      if (!block) {
        return "unknown";
      }

      return block.headingLevel > 0
        ? `${block.type}:${block.headingLevel}:${block.depth}`
        : `${block.type}:${block.depth}`;
    }, [getBlockAtIndexForRender]);

    const loadBlockAtIndex = useCallback(async (blockId: string | undefined, index: number) => {
      const documentState = documentState$.peek();
      if (!blockId || documentState.status !== "loaded") {
        return undefined;
      }

      const activeBlock = activeBlockSnapshotRef.current;
      if (activeBlock?.id === blockId) {
        return activeBlock;
      }

      return adapter.getBlockSync?.(documentState.snapshot.documentId, blockId) ??
        adapter.getBlock(documentState.snapshot.documentId, blockId);
    }, [adapter, documentState$]);

    const loadBlocksForRange = useCallback(async (startIndex: number, count: number) => {
      const documentState = documentState$.peek();
      if (documentState.status !== "loaded" || count <= 0) {
        return [];
      }

      return adapter.getBlocks(documentState.snapshot.documentId, startIndex, count);
    }, [adapter, documentState$]);

    const mergeBlocks = useCallback((blocks: MarkdownBlockMetadata[], requestRevision: number) => {
      if (blocks.length === 0 || requestRevision !== currentRevisionRef.current) {
        return;
      }

      blockDataSourceRef.current?.appendHydratedBlocks(blocks);
    }, []);

    const validateTransactionResult = useCallback((result: MarkdownTransactionResult) => {
      blockDataSourceRef.current?.validateTransactionResult(result);
    }, []);

    const applyTransactionResult = useCallback((
      result: MarkdownTransactionResult,
      move?: Extract<DataSourceOperation, { type: "move" }>,
      retainedBlock?: { blockId: string; index: number },
    ) => {
      backing.applyTransactionResult(result, viewRef.current, move, retainedBlock);
    }, [backing]);

    const updateRenderedBlockMarkdown = useCallback((blockId: string, markdown: string) => {
      const block = activeBlockSnapshotRef.current?.id === blockId ? activeBlockSnapshotRef.current : undefined;
      if (!block || block.markdown === markdown) {
        return;
      }

      const nextBlock = {
        ...block,
        ...resolveOptimisticBlockPresentation(markdown),
        contentEndByte: block.contentStartByte !== undefined ? block.contentStartByte + markdown.length : block.contentEndByte,
        markdown,
        sourceEndByte: block.sourceStartByte + markdown.length,
        textRevision: block.textRevision + 1,
      };
      activeBlockSnapshotRef.current = nextBlock;
      if (activeEditor$.blockId.peek() === blockId) {
        const previousRenderState = documentRenderState$.activeBlocksById.get(blockId).peek();
        const pendingEditorFrame = overlayFrameBlockIdRef.current === blockId ? overlayFrameRef.current : undefined;
        documentRenderState$.activeBlocksById.get(blockId).set({
          activationMode: previousRenderState?.activationMode ?? activeEditor$.activationMode.peek(),
          block: nextBlock,
          draftMarkdown: markdown,
          editorFrame: previousRenderState?.editorFrame ?? pendingEditorFrame,
          selection: activeInputSelectionRef.current.start,
        });
      }
    }, [documentRenderState$, activeEditor$]);

    const synchronizePeerBlock = useCallback(() => {
      const peer = peerBlockRef.current;
      const blockId = activeEditor$.blockId.peek();
      const before = committedMarkdownRef.current;
      if (!peer || peer.id !== blockId || draftMarkdown$.peek() !== before) return;
      if (peer.markdown === before) {
        peerBlockRef.current = undefined;
        return;
      }
      if (usesNativeEditorOverlay && containerRef.current) {
        MarkdownEditorHostCommands.synchronizeActiveBlock(containerRef.current, peer.id, before, peer.markdown);
      }
    }, [activeEditor$, draftMarkdown$]);

    const handleChangeSelectionRef = useLatestRef((selection: { start: number; end: number }) => {
      updateTextSelectionAnchor(selection);
      if (peerBlockRef.current) synchronizePeerBlock();
    });

    const handlePeerBlockSynchronized = useCallback((event: { nativeEvent: { blockId: string; before: string; after: string } }) => {
      const { blockId, before, after } = event.nativeEvent;
      if (activeEditor$.blockId.peek() !== blockId || committedMarkdownRef.current !== before || draftMarkdown$.peek() !== before) return;
      committedMarkdownRef.current = after;
      draftMarkdown$.set(after);
      updateRenderedBlockMarkdown(blockId, after);
      if (peerBlockRef.current?.markdown === after) peerBlockRef.current = undefined;
      else synchronizePeerBlock();
    }, [activeEditor$, draftMarkdown$, synchronizePeerBlock, updateRenderedBlockMarkdown]);

    const setActiveBlock = useCallback((
      block: MarkdownBlockSnapshot,
      selection: number,
      activationMode: ActiveBlockRenderState["activationMode"] = "programmatic",
      verticalPlacement?: Omit<PendingVerticalNavigationSelection, "blockId">,
    ) => {
      pendingVerticalNavigationSelectionRef.current = verticalPlacement
        ? { blockId: block.id, ...verticalPlacement }
        : null;
      if (activationMode === "programmatic" && block.type === "codeBlock" && selection === 0) {
        selection = getCodeBlockBodyStart(block.markdown);
      }
      peerBlockRef.current = undefined;
      activeBlockSnapshotRef.current = block;
      nativeEditingBlockIdRef.current = block.id;
      activeEditor$.blockId.set(block.id);
      activeInputSelectionRef.current = { start: selection, end: selection };
      draftMarkdown$.set(block.markdown);
      committedMarkdownRef.current = block.markdown;
      setActiveActivationMode(activationMode);
      setDraftMarkdown(block.markdown);
      setActiveSelection(selection);
      setActiveBlockId(block.id);
    }, [setActiveActivationMode, activeEditor$, draftMarkdown$, setActiveSelection, setActiveBlockId, setDraftMarkdown]);

    const runCommitActiveBlock = useCallback(async (options: { updateReactState?: boolean; throwOnError?: boolean } = {}) => {
      const documentState = documentState$.peek();
      const loadVersion = loadVersionRef.current;
      const updateReactState = options.updateReactState ?? true;
      const activeBlockIdValue = activeEditor$.blockId.peek();
      const inputMarkdown = draftMarkdown$.peek();
      if (
        documentState.status !== "loaded" ||
        !adapter.applyTransaction ||
        !activeBlockIdValue ||
        inputMarkdown === committedMarkdownRef.current
      ) {
        return;
      }

      try {
        const inputBefore = committedMarkdownRef.current;
        const peer = peerBlockRef.current?.id === activeBlockIdValue ? peerBlockRef.current : undefined;
        const previousMarkdown = peer?.markdown ?? inputBefore;
        const markdown = peer ? mergeTypingEdit(inputBefore, inputMarkdown, previousMarkdown) : inputMarkdown;
        const absorbedSource = absorbedSourceRef.current;
        const sourceSuffix = absorbedSource?.documentId === documentState.snapshot.documentId &&
          absorbedSource.blockId === activeBlockIdValue && absorbedSource.markdown === previousMarkdown
          ? absorbedSource.suffix : "";
        const selection = draftSelectionRef.current;
        if (markdown === previousMarkdown) {
          committedMarkdownRef.current = inputMarkdown;
          return;
        }
        const retainedBlock = { blockId: activeBlockIdValue, index: blockDataSourceRef.current!.getIndexForBlockId(activeBlockIdValue) };
        if (updateReactState && !peer) {
          updateRenderedBlockMarkdown(activeBlockIdValue, markdown);
        }
        const transaction = adapter.applyTransaction(documentState.snapshot.documentId, {
          type: "updateBlockMarkdown",
          blockId: activeBlockIdValue,
          markdown: markdown + sourceSuffix,
        });
        const result = transaction instanceof Promise ? await transaction : transaction;
        if (loadVersion !== loadVersionRef.current) return;
        validateTransactionResult(result);
        const nextActiveBlock = result.changedBlocks.find((candidate) => candidate.id === activeBlockIdValue)
          ?? result.changedBlocks[0];
        // An incomplete fence can absorb following source. Preserve it in later
        // transactions without rewriting the native input during typing.
        const nextSourceSuffix = nextActiveBlock?.id === activeBlockIdValue && nextActiveBlock.markdown.startsWith(markdown)
          ? nextActiveBlock.markdown.slice(markdown.length) : "";
        const newlyAbsorbedSource = nextSourceSuffix.slice(sourceSuffix.length);
        const beforeMarkdown = previousMarkdown + sourceSuffix + newlyAbsorbedSource;
        const afterMarkdown = markdown + sourceSuffix + newlyAbsorbedSource;
        const firstChangedBlockId = result.changedRange.blockIds[0];
        const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
        let isSingleActiveBlockChange = false;
        if (result.changedRange.blockIds.length === 1) {
          isSingleActiveBlockChange = firstChangedBlockId === activeBlockIdValue;
        }
        if (isSingleActiveBlockChange) {
          pushUpdateBlockHistoryEntry(
            {
              type: "updateBlockMarkdown",
              blockId: activeBlockIdValue,
              beforeMarkdown,
              afterMarkdown,
              beforeSelection: selection.before,
              afterSelection: selection.after,
            },
            { groupTyping: true },
          );
        } else if (firstChangedBlockId) {
          if (lastChangedBlockId) {
            clearTypingHistoryGroup();
            pushHistoryEntry({
              type: "replaceBlockRange",
              startBlockId: firstChangedBlockId,
              endBlockId: lastChangedBlockId,
              replacementMarkdown: beforeMarkdown,
              inverseMarkdown: afterMarkdown,
            });
            redoStackRef.current = [];
            publishCommandState();
          }
        }
        if (activeEditor$.blockId.peek() === activeBlockIdValue) {
          // A heading typed after a soft break becomes its own block. The old ID stays with the paragraph.
          const tail = result.changedBlocks.at(-1);
          const hasNewerDraft = draftMarkdown$.peek() !== inputMarkdown;
          if (!hasNewerDraft && !peer && !sourceSuffix && result.changedBlocks.length > 1 &&
              tail?.type === "heading" && markdown.startsWith(inputBefore) &&
              markdown.endsWith(`\n${tail.markdown}`)) {
            setActiveBlock(tail, tail.markdown.length);
          } else if (nextActiveBlock) {
            const nextMarkdown = nextSourceSuffix ? markdown : nextActiveBlock.markdown;
            absorbedSourceRef.current = nextSourceSuffix ? {
              documentId: documentState.snapshot.documentId,
              blockId: nextActiveBlock.id,
              markdown: nextMarkdown,
              suffix: nextSourceSuffix,
            } : null;
            activeBlockSnapshotRef.current = nextActiveBlock;
            activeEditor$.blockId.set(nextActiveBlock.id);
            nativeEditingBlockIdRef.current = nextActiveBlock.id;
            if (peer && nextActiveBlock.id === activeBlockIdValue) {
              peerBlockRef.current = nextActiveBlock;
              committedMarkdownRef.current = inputMarkdown;
              if (!hasNewerDraft) synchronizePeerBlock();
            } else {
              peerBlockRef.current = undefined;
              if (!hasNewerDraft) draftMarkdown$.set(nextMarkdown);
              committedMarkdownRef.current = nextMarkdown;
            }
            if (!peer && !hasNewerDraft && (updateReactState || !usesNativeEditorOverlay)) {
              setDraftMarkdown(nextMarkdown);
              setActiveActivationMode("programmatic");
              setActiveSelection(Math.min(activeInputSelectionRef.current.start, nextMarkdown.length));
            }
            setActiveBlockId(nextActiveBlock.id);
            if (!peer && !hasNewerDraft && !isSingleActiveBlockChange) {
              activeInputRef.current?.setValue(activeInputMarkdownForBlock(nextActiveBlock, nextMarkdown));
            }
          } else {
            committedMarkdownRef.current = inputMarkdown;
          }
        }
        // Native edits mutate the adapter immediately. Publish every transaction
        // in order so the list's keys, count, and measurements stay in sync.
        applyTransactionResult(result, undefined, retainedBlock);
      } catch (error) {
        if (loadVersion !== loadVersionRef.current) return;
        if (updateReactState && peerBlockRef.current?.id !== activeBlockIdValue) {
          updateRenderedBlockMarkdown(activeBlockIdValue, committedMarkdownRef.current);
          draftMarkdown$.set(committedMarkdownRef.current);
          setDraftMarkdown(committedMarkdownRef.current);
          activeInputRef.current?.setValue(activeInputMarkdownForBlock(activeBlockSnapshotRef.current, committedMarkdownRef.current));
          setActiveActivationMode("programmatic");
          setActiveSelection(Math.min(activeInputSelectionRef.current.start, committedMarkdownRef.current.length));
        }
        const nextError = error instanceof Error ? error : new Error(String(error));
        if (options.throwOnError) throw nextError;
        onErrorRef.current?.(nextError);
      }
    }, [adapter,
      applyTransactionResult,
      setActiveBlock,
      clearTypingHistoryGroup,
      documentState$,
      onErrorRef,
      publishCommandState,
      pushHistoryEntry,
      pushUpdateBlockHistoryEntry,
      synchronizePeerBlock, updateRenderedBlockMarkdown,
      validateTransactionResult, activeEditor$, draftMarkdown$, setActiveActivationMode, setActiveSelection, setActiveBlockId, setDraftMarkdown]);

    const commitActiveBlock = useCallback((options: { updateReactState?: boolean; throwOnError?: boolean } = {}) => {
      if (backing.isShared) return backing.mutate(() => runCommitActiveBlock(options));
      const commitPromise = commitQueueRef.current
        .catch(() => {})
        .then(() => runCommitActiveBlock(options));
      commitQueueRef.current = commitPromise.catch(() => {});
      return commitPromise;
    }, [backing, runCommitActiveBlock]);

    const activateAfterDraft = useCallback((activate: () => void) => {
      if (!backing.isShared) {
        commitActiveBlock({ updateReactState: true }).catch(reportAsyncError);
      } else if (activeEditor$.blockId.peek() && draftMarkdown$.peek() !== committedMarkdownRef.current) {
        // A queued commit must read the old block's draft before activation replaces it.
        const generation = loadVersionRef.current;
        const view = viewRef.current;
        commitActiveBlock({ updateReactState: false, throwOnError: true }).then(() => {
          if (generation === loadVersionRef.current && view && backing.views.has(view)) activate();
        }).catch(reportAsyncError);
        return;
      }
      activate();
    }, [activeEditor$, backing, commitActiveBlock, draftMarkdown$, loadVersionRef, reportAsyncError]);

    const activateBlock = useCallback(
      (block: MarkdownBlockSnapshot, selection: number) => activateAfterDraft(() => {
        blockSelectionGestureRef.current = null;
        setNextBlockSelection(null);
        clearTextSelectionAnchor();
        setActiveBlock(block, selection);
      }),
      [activateAfterDraft, clearTextSelectionAnchor, setActiveBlock, setNextBlockSelection],
    );

    const beginBlockSelection = useCallback(
      (anchorBlockId: string, focusBlockId: string) => activateAfterDraft(() => {
        const activeBlockIdValue = activeEditor$.blockId.peek();
        clearTextSelectionAnchor();
        if (activeBlockIdValue && activeBlockIdValue !== anchorBlockId) {
          activeInputRef.current?.blur();
          nativeEditingBlockIdRef.current = null;
          clearOverlayFrame();
          activeBlockSnapshotRef.current = undefined;
          activeEditor$.blockId.set(null);
          setActiveBlockId(null);
          setActiveActivationMode("programmatic");
          setActiveSelection(0);
        }
        const nextBlockSelection = { anchorBlockId, focusBlockId };
        blockSelectionGestureRef.current = nextBlockSelection;
        setNextBlockSelection(nextBlockSelection);
      }),
      [activateAfterDraft, clearOverlayFrame, clearTextSelectionAnchor, setNextBlockSelection, activeEditor$, setActiveActivationMode, setActiveSelection, setActiveBlockId],
    );

    const updateBlockSelectionGesture = useCallback(
      (sourceBlockId: string, focusBlockId: string) => {
        const nextSelection = {
          anchorBlockId: blockSelectionGestureRef.current?.anchorBlockId ?? sourceBlockId,
          focusBlockId,
        };
        blockSelectionGestureRef.current = nextSelection;
        setNextBlockSelection(nextSelection);
      },
      [setNextBlockSelection],
    );

    const blockIdAtWindowY = useCallback((y: number, direction: "down" | "up") => {
      const listState = listRef.current?.getState();
      const contentY = y - layoutMetrics$.containerWindowY.peek() + (listState?.scroll ?? 0) - (renderScrollHeader ? scrollHeaderHeight : 0);
      return findBlockIdAtContentY({
        direction,
        endIndex: listState?.endBuffered,
        getBlockCount,
        getBlockIdAtIndex,
        getBlockLayout: (_blockId, index) => getBlockLayoutFromListState(listState, index),
        startIndex: listState?.startBuffered,
        y: contentY,
      });
    }, [getBlockCount, getBlockIdAtIndex, layoutMetrics$, renderScrollHeader, scrollHeaderHeight]);

    const scrollBlockIntoView = useCallback((block: MarkdownBlockSnapshot) => {
      const blockIndex = getBlockIndexById(block.id);
      const listState = listRef.current?.getState();
      const blockLayout = getBlockLayoutFromListState(listState, blockIndex);
      const viewportHeight = listState?.scrollLength ?? 0;
      const currentScrollOffset = listState?.scroll ?? 0;

      if (blockLayout && viewportHeight > 0) {
        const scrollMargin = 12;
        const blockTop = blockLayout.y;
        const blockBottom = blockLayout.y + blockLayout.height;
        const visibleTop = currentScrollOffset;
        const visibleBottom = currentScrollOffset + viewportHeight;
        let nextScrollOffset: number | undefined;

        if (blockTop < visibleTop + scrollMargin) {
          nextScrollOffset = Math.max(0, blockTop - scrollMargin);
        } else if (blockBottom > visibleBottom - scrollMargin) {
          nextScrollOffset = Math.max(0, blockBottom - viewportHeight + scrollMargin);
        }

        if (nextScrollOffset !== undefined && nextScrollOffset !== currentScrollOffset) {
          listRef.current?.scrollToOffset({ animated: true, offset: nextScrollOffset }).catch(reportAsyncError);
        }
      }
    }, [getBlockIndexById, reportAsyncError]);

    const prepareBlockIndexForKeyboardFocus = useCallback(async (index: number, direction: "up" | "down") => {
      const list = listRef.current;
      const state = list?.getState();
      if (!list || !state) {
        return;
      }

      const targetIsVisible = index >= state.start && index <= state.end;
      const targetIsMounted = state.elementAtIndex(index) !== undefined;
      if (!targetIsVisible || !targetIsMounted) {
        await list.scrollToIndex({
          animated: false,
          index,
          viewPosition: direction === "up" ? 0 : 1,
        });

        for (let frame = 0; frame < 4; frame += 1) {
          if (list.getState().elementAtIndex(index) !== undefined) {
            break;
          }
          await waitForAnimationFrame();
        }
      }
    }, []);

    const measureContainerWindowLayout = useCallback((event?: LayoutChangeEvent) => {
      if (event) {
        layoutMetrics$.containerWidth.set(event.nativeEvent.layout.width);
      }
      requestAnimationFrame(() => {
        containerRef.current?.measureInWindow((_x, y) => {
          layoutMetrics$.containerWindowY.set(y);
        });
      });
    }, [layoutMetrics$]);

    const handleSelectionDragOutside = useCallback(
      (blockId: string, event: SelectionDragOutsideEvent) => {
        // macOS's document controller owns precise endpoints and drag lifetime.
        if (usesNativeEditorOverlay) return;
        if (event.direction === "end") {
          blockSelectionGestureRef.current = null;
          if (documentRenderState$.blockSelection.peek()) {
            setNextBlockSelection(documentRenderState$.blockSelection.peek());
          }
          blockSelectionInputRef.current?.focus();
          return;
        }

        const blockIndex = getBlockIndexById(blockId);
        if (blockIndex < 0) {
          return;
        }

        const targetBlockId = typeof event.windowY === "number" ? blockIdAtWindowY(event.windowY, event.direction === "up" ? "up" : "down") : undefined;
        if (targetBlockId && targetBlockId !== blockId) {
          if (blockSelectionGestureRef.current) {
            updateBlockSelectionGesture(blockId, targetBlockId);
          } else {
            beginBlockSelection(blockId, targetBlockId);
          }
          return;
        }

        const nextBlockId = getBlockIdAtIndex(event.direction === "up" ? blockIndex - 1 : blockIndex + 1);
        if (!nextBlockId) {
          return;
        }

        if (blockSelectionGestureRef.current) {
          updateBlockSelectionGesture(blockId, nextBlockId);
        } else {
          beginBlockSelection(blockId, nextBlockId);
        }
      },
      [beginBlockSelection, blockIdAtWindowY, getBlockIdAtIndex, getBlockIndexById, setNextBlockSelection, updateBlockSelectionGesture, documentRenderState$],
    );
    const handleSelectionDragOutsideRef = useLatestRef(handleSelectionDragOutside);

    const estimateInitialNativeEditorFrame = useCallback(
      (
        block: MarkdownBlockSnapshot,
        sourceBlock: MarkdownBlockSnapshot,
        previousBlock: MarkdownBlockMetadata | undefined,
        hasPreviousBlock: boolean,
        hasNextBlock: boolean,
      ): OverlayFrame | undefined => {
        const sourceFrame = activeEditor$.blockId.peek() && overlayFrameBlockIdRef.current === activeEditor$.blockId.peek()
          ? overlayFrameRef.current
          : undefined;
        if (!sourceFrame) {
          return undefined;
        }

        const rowStyle = blockRowSpacingStyle(block, previousBlock, hasPreviousBlock, hasNextBlock, resolvedMarkdownLayout);
        const paddingTop = typeof rowStyle.paddingTop === "number" ? rowStyle.paddingTop : 0;
        const paddingBottom = typeof rowStyle.paddingBottom === "number" ? rowStyle.paddingBottom : 0;
        const height = estimateSplitEditorContentHeight(block, sourceBlock, sourceFrame);
        return {
          height,
          left: sourceFrame.left,
          rowHeight: height + paddingTop + paddingBottom,
          top: sourceFrame.top + sourceFrame.rowHeight,
          width: sourceFrame.width,
        };
      },
      [resolvedMarkdownLayout, activeEditor$],
    );

    const splitActiveBlock = useCallback(
      async (block: MarkdownBlockSnapshot, beforeMarkdown: string, afterMarkdown: string,
        inputMarkdown = draftMarkdown$.peek()) => backing.mutate(async () => {
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction || activeEditor$.blockId.peek() !== block.id) {
          return;
        }

        const inputBeforeMarkdown = beforeMarkdown;
        const inputAfterMarkdown = afterMarkdown;
        const previousMarkdown = backing.isShared ? peerBlockRef.current?.markdown ?? committedMarkdownRef.current : block.markdown;
        if (backing.isShared && previousMarkdown !== inputMarkdown) {
          const splitMarkdown = beforeMarkdown + afterMarkdown;
          const rebased = mergeTypingEdit(inputMarkdown, splitMarkdown, previousMarkdown);
          const offset = mapTypingOffset(splitMarkdown, rebased, beforeMarkdown.length);
          beforeMarkdown = rebased.slice(0, offset);
          afterMarkdown = rebased.slice(offset);
        }
        const pendingSplit = {
          afterMarkdown,
          inputAfterMarkdown,
          inputBeforeMarkdown,
          rebasedAfterMarkdown: afterMarkdown,
          sourceBlockId: block.id,
        };
        pendingSplitRef.current = pendingSplit;

        try {
          clearTypingHistoryGroup();
          const transaction = {
            type: "splitBlock",
            blockId: block.id,
            beforeMarkdown,
            afterMarkdown,
          } as const;
          const transactionResult = adapter.applyTransaction(documentState.snapshot.documentId, transaction);
          const result = transactionResult instanceof Promise ? await transactionResult : transactionResult;
          validateTransactionResult(result);
          applyTransactionResult(result);

          const firstChangedBlockId = result.changedRange.blockIds[0];
          const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
          if (!suppressHistoryRef.current) {
            if (firstChangedBlockId) {
              if (lastChangedBlockId) {
                const historyEntry: HistoryEntry = {
                  type: "replaceBlockRange",
                  startBlockId: firstChangedBlockId,
                  endBlockId: lastChangedBlockId,
                  replacementMarkdown: previousMarkdown,
                  inverseMarkdown: `${beforeMarkdown}${blockSeparator}${afterMarkdown}`,
                  restoredBlockIds: [block.id],
                };
                if (beforeMarkdown.length > 0 || afterMarkdown.length > 0) {
                  historyEntry.inverseSplit = { afterMarkdown, beforeMarkdown };
                }
                pushHistoryEntry(historyEntry);
                redoStackRef.current = [];
                publishCommandState();
              }
            }
          }

          let nextActiveBlockId = result.changedRange.blockIds[1];
          if (!nextActiveBlockId) {
            nextActiveBlockId = result.changedRange.blockIds[0];
          }
          if (!nextActiveBlockId) {
            nextActiveBlockId = block.id;
          }
          const nextActiveBlock = result.changedBlocks.find((candidate) => candidate.id === nextActiveBlockId);
          const pendingAfterMarkdown = pendingSplitRef.current === pendingSplit
            ? pendingSplit.afterMarkdown
            : afterMarkdown;
          if (pendingSplitRef.current === pendingSplit) {
            pendingSplitRef.current = null;
          }
          const nextActiveBlockSnapshot = nextActiveBlock ?? {
            ...block,
            id: nextActiveBlockId,
            markdown: afterMarkdown,
          };
          const nextActiveBlockOffset = result.changedRange.blockIds.indexOf(nextActiveBlockId);
          const previousActiveBlockId = nextActiveBlockOffset > 0
            ? result.changedRange.blockIds[nextActiveBlockOffset - 1]
            : undefined;
          const previousActiveBlock = previousActiveBlockId
            ? result.changedBlocks.find((candidate) => candidate.id === previousActiveBlockId)
            : undefined;
          const nextBlockIndex = result.changedRange.startBlockIndex + Math.max(0, nextActiveBlockOffset);
          const nextBlockCount =
            documentState.snapshot.blockCount -
            result.changedRange.deleteCount +
            result.changedRange.blockIds.length;
          const initialEditorFrame = estimateInitialNativeEditorFrame(
            nextActiveBlockSnapshot,
            block,
            previousActiveBlock,
            nextBlockIndex > 0,
            nextBlockIndex + 1 < nextBlockCount,
          );
          if (initialEditorFrame) {
            pendingInitialEditorFrameRef.current = {
              blockId: nextActiveBlockId,
              frame: initialEditorFrame,
            };
          }
          setActiveBlock(nextActiveBlockSnapshot, 0);

          if (pendingAfterMarkdown !== nextActiveBlockSnapshot.markdown) {
            updateRenderedBlockMarkdown(nextActiveBlockId, pendingAfterMarkdown);
            const updateResult = await adapter.applyTransaction(documentState.snapshot.documentId, {
              type: "updateBlockMarkdown",
              blockId: nextActiveBlockId,
              markdown: pendingAfterMarkdown,
            });
            validateTransactionResult(updateResult);
            pushUpdateBlockHistoryEntry({
              type: "updateBlockMarkdown",
              blockId: nextActiveBlockId,
              beforeMarkdown: nextActiveBlockSnapshot.markdown,
              afterMarkdown: pendingAfterMarkdown,
            });
            applyTransactionResult(updateResult);

            const updatedActiveBlock = updateResult.changedBlocks[0];
            if (updatedActiveBlock) {
              activeBlockSnapshotRef.current = updatedActiveBlock;
              draftMarkdown$.set(updatedActiveBlock.markdown);
              committedMarkdownRef.current = updatedActiveBlock.markdown;
              setDraftMarkdown(updatedActiveBlock.markdown);
              setActiveSelection(updatedActiveBlock.markdown.length);
              const activeInput = activeInputRef.current;
              if (activeInput) {
                activeInput.setValue(activeInputMarkdownForBlock(updatedActiveBlock, updatedActiveBlock.markdown));
                activeInput.setSelection(updatedActiveBlock.markdown.length, updatedActiveBlock.markdown.length);
              }
            }
          }
          markDirty();
        } catch (error) {
          if (pendingSplitRef.current === pendingSplit) {
            pendingSplitRef.current = null;
          }
          if (containerRef.current) MarkdownEditorHostCommands.cancelKeyboardHandoff(containerRef.current);
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
        }
      }),
      [blockSeparator, adapter, backing,
        applyTransactionResult,
        clearTypingHistoryGroup,
        documentState$,
        estimateInitialNativeEditorFrame,
        markDirty,
        onErrorRef,
        publishCommandState,
      pushHistoryEntry,
        pushUpdateBlockHistoryEntry,
        setActiveBlock,
        updateRenderedBlockMarkdown,
        validateTransactionResult, activeEditor$, draftMarkdown$, setActiveSelection, setDraftMarkdown],
    );

    const handleChangeMarkdown = useCallback(
      (block: MarkdownBlockSnapshot, markdown: string) => {
        if (activeEditor$.blockId.peek() !== block.id) {
          return;
        }

        const pendingSplit = pendingSplitRef.current;
        if (pendingSplit?.sourceBlockId === block.id) {
          const splitMarkdown = getStructuralSplitMarkdown(markdown, committedMarkdownRef.current, activeInputSelectionRef.current);
          if (splitMarkdown && splitMarkdown.beforeMarkdown === pendingSplit.inputBeforeMarkdown) {
            const continuationMarkdown = getSplitContinuationMarkdown(splitMarkdown.beforeMarkdown, splitMarkdown.afterMarkdown);
            pendingSplit.afterMarkdown = mergeTypingEdit(
              pendingSplit.inputAfterMarkdown, continuationMarkdown.afterMarkdown, pendingSplit.rebasedAfterMarkdown,
            );
            return;
          }
        }

        const pendingMerge = pendingMergeRef.current;
        if (pendingMerge?.sourceBlockId === block.id) {
          const rebased = mergeTypingEdit(pendingMerge.inputMarkdown, markdown, pendingMerge.currentMarkdown);
          pendingMerge.mergedMarkdown = pendingMerge.leadingMarkdown + rebased + pendingMerge.trailingMarkdown;
          return;
        }

        if (block.type === "codeBlock") {
          const committedMarkdown = committedMarkdownRef.current;
          const selection = activeInputSelectionRef.current;
          const isCollapsedSelection = selection.start === selection.end;
          const isBoundaryNewline =
            isCollapsedSelection &&
            ((selection.start === 0 && markdown === `\n${committedMarkdown}`) ||
              (selection.start === committedMarkdown.length && markdown === `${committedMarkdown}\n`));

          if (isBoundaryNewline) {
            splitActiveBlock(
              block,
              selection.start === 0 ? "" : committedMarkdown,
              selection.start === 0 ? committedMarkdown : "",
            ).catch(reportAsyncError);
            return;
          }
        }

        const nativeListContinuation = usesNativeEditorOverlay && markdownListLinePattern.test(committedMarkdownRef.current);
        if (block.type !== "codeBlock" && !isFencedCodeMarkdown(markdown) && !nativeListContinuation) {
          const splitMarkdown = getStructuralSplitMarkdown(markdown, committedMarkdownRef.current, activeInputSelectionRef.current);
          if (splitMarkdown) {
            const continuationMarkdown = getSplitContinuationMarkdown(splitMarkdown.beforeMarkdown, splitMarkdown.afterMarkdown);
            splitActiveBlock(
              block,
              continuationMarkdown.beforeMarkdown ?? splitMarkdown.beforeMarkdown,
              continuationMarkdown.afterMarkdown,
            ).catch(reportAsyncError);
            return;
          }
        }

        draftSelectionRef.current = {
          before: draftMarkdown$.peek() === committedMarkdownRef.current
            ? { ...previousInputSelectionRef.current }
            : draftSelectionRef.current.before,
          after: { ...activeInputSelectionRef.current },
        };
        draftMarkdown$.set(markdown);
        if (!usesNativeEditorOverlay) {
          setDraftMarkdown(markdown);
        }
        updateRenderedBlockMarkdown(block.id, markdown);
        markDirty();
        commitActiveBlock({ updateReactState: false }).catch(reportAsyncError);
      },
      [commitActiveBlock, markDirty, reportAsyncError, splitActiveBlock, updateRenderedBlockMarkdown, activeEditor$, draftMarkdown$, setDraftMarkdown],
    );
    const handleChangeMarkdownRef = useLatestRef(handleChangeMarkdown);

    const handleEditorBlur = useCallback((blurredBlockId: string) => {
      if (preserveEditingOnBlurRef.current) return;
      // Keep the anchor's native text layout mounted while the document's
      // selection input owns keyboard/IME events. Hiding its editing chrome
      // would change the endpoint's coordinate space midway through selection.
      if (documentRenderState$.blockSelection.peek()?.textSelection) return;
      // The previous native input can blur after Enter has focused the new row.
      if (activeEditor$.blockId.peek() !== blurredBlockId) {
        return;
      }
      const selection = activeInputSelectionRef.current;
      const retainNativeRange = usesNativeEditorOverlay && selection.start !== selection.end;
      commitActiveBlock({ updateReactState: !retainNativeRange }).then(() => {
        if (retainNativeRange || preserveEditingOnBlurRef.current || activeEditor$.blockId.peek() !== blurredBlockId ||
            documentRenderState$.blockSelection.peek()?.textSelection) {
          return;
        }
        nativeEditingBlockIdRef.current = null;
        clearOverlayFrame();
        activeBlockSnapshotRef.current = undefined;
        activeEditor$.blockId.set(null);
        setActiveBlockId(null);
        setActiveActivationMode("programmatic");
        setActiveSelection(0);
        clearTextSelectionAnchor();
        clearTypingHistoryGroup();
      }).catch(reportAsyncError);
    }, [preserveEditingOnBlurRef, clearOverlayFrame, clearTextSelectionAnchor, clearTypingHistoryGroup, commitActiveBlock, reportAsyncError, activeEditor$, documentRenderState$, setActiveActivationMode, setActiveSelection, setActiveBlockId]);
    const handleEditorBlurRef = useLatestRef(handleEditorBlur);

    const commitAndBlurActiveBlock = useCallback(() => {
      if (documentRenderState$.blockSelection.peek()?.textSelection) {
        // Let the native document selection collapse to its focus endpoint.
        return false;
      }
      const activeBlockIdValue = activeEditor$.blockId.peek();
      if (!activeBlockIdValue) {
        return false;
      }

      commitActiveBlock({ updateReactState: true }).then(() => {
        if (activeEditor$.blockId.peek() !== activeBlockIdValue) {
          return;
        }
        activeInputRef.current?.blur();
        nativeEditingBlockIdRef.current = null;
        clearOverlayFrame();
        activeBlockSnapshotRef.current = undefined;
        activeEditor$.blockId.set(null);
        setActiveBlockId(null);
        setActiveActivationMode("programmatic");
        setActiveSelection(0);
        clearTextSelectionAnchor();
        clearTypingHistoryGroup();
      }).catch(reportAsyncError);

      return true;
    }, [clearOverlayFrame, clearTextSelectionAnchor, clearTypingHistoryGroup, commitActiveBlock, reportAsyncError, activeEditor$, documentRenderState$, setActiveActivationMode, setActiveSelection, setActiveBlockId]);

    const loadSelectedBlockMarkdown = useCallback(async (selection: BlockSelectionState) => {
      const anchorIndex = getBlockIndexById(selection.anchorBlockId);
      const focusIndex = getBlockIndexById(selection.focusBlockId);
      if (anchorIndex < 0 || focusIndex < 0) {
        return null;
      }

      const startIndex = Math.min(anchorIndex, focusIndex);
      const endIndex = Math.max(anchorIndex, focusIndex);
      const startBlockId = getBlockIdAtIndex(startIndex);
      const endBlockId = getBlockIdAtIndex(endIndex);
      if (!startBlockId || !endBlockId) {
        return null;
      }

      const blocks = await loadBlocksForRange(startIndex, endIndex - startIndex + 1);
      if (blocks.length !== endIndex - startIndex + 1) {
        return null;
      }

      const originalMarkdown = blocks.map((block) => block.markdown).join(blockSeparator);
      return {
        blocks,
        endBlockId,
        endIndex,
        originalMarkdown,
        markdown: selection.textSelection
          ? selectedTextFragments(selection.textSelection, blocks, blockSeparator)?.markdown ?? ""
          : originalMarkdown,
        startBlockId,
        startIndex,
      };
    }, [blockSeparator, getBlockIdAtIndex, getBlockIndexById, loadBlocksForRange]);

    const replaceBlockSelection = useCallback(
      async (markdown: string) => backing.mutate(async () => {
        const blockSelection = documentRenderState$.blockSelection.peek();
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction || !blockSelection) {
          return;
        }

        const selection = blockSelection;
        const selectionDocumentVersion = loadVersionRef.current;
        if (backing.isShared) await backing.flushDrafts();
        else await commitActiveBlock({ updateReactState: true });
        const selectedBlocks = await loadSelectedBlockMarkdown(selection);
        if (!selectedBlocks) {
          return;
        }
        if (documentRenderState$.blockSelection.peek() !== selection) return;
        const partial = selection.textSelection ? replaceSelectedText(selection.textSelection, selectedBlocks.blocks, markdown, blockSeparator) : undefined;
        if (selection.textSelection && !partial) return;
        markdown = partial?.replacement ?? markdown;
        const nextBlockId = getBlockIdAtIndex(selectedBlocks.endIndex + 1);
        const previousBlockId = getBlockIdAtIndex(selectedBlocks.startIndex - 1);
        const nextBlock = await loadBlockAtIndex(nextBlockId, selectedBlocks.endIndex + 1);
        const previousBlock = await loadBlockAtIndex(previousBlockId, selectedBlocks.startIndex - 1);
        if (documentRenderState$.blockSelection.peek() !== selection || loadVersionRef.current !== selectionDocumentVersion) return;

        try {
          clearTypingHistoryGroup();
          const selectsWholeDocument = !selection.textSelection &&
            selectedBlocks.startIndex === 0 && selectedBlocks.endIndex === getBlockCount() - 1;
          const clearResult = markdown === "" && selectsWholeDocument && adapter.replaceDocument
            ? await adapter.replaceDocument(documentState.snapshot.documentId, selectedBlocks.startBlockId, selectedBlocks.endBlockId)
            : undefined;
          const result = clearResult ?? await adapter.applyTransaction(documentState.snapshot.documentId, {
            type: "replaceBlockRange",
            startBlockId: selectedBlocks.startBlockId,
            endBlockId: selectedBlocks.endBlockId,
            markdown,
          });
          validateTransactionResult(result);
          const firstChangedBlockId = result.changedRange.blockIds[0];
          const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
          if (!suppressHistoryRef.current) {
            let nextHistoryEntry: HistoryEntry | undefined;
            if (clearResult) {
              nextHistoryEntry = { type: "replaceDocument", content: clearResult.removedDocument };
            } else if (firstChangedBlockId && lastChangedBlockId) {
              nextHistoryEntry = {
                type: "replaceBlockRange",
                startBlockId: firstChangedBlockId,
                endBlockId: lastChangedBlockId,
                replacementMarkdown: selectedBlocks.originalMarkdown,
                inverseMarkdown: markdown,
                restoredBlockIds: result.changedRange.startBlockIndex === selectedBlocks.startIndex &&
                    result.changedRange.deleteCount === selectedBlocks.blocks.length
                  ? selectedBlocks.blocks.map((block) => block.id)
                  : undefined,
              };
            }
            if (!nextHistoryEntry) {
              if (nextBlock) {
                nextHistoryEntry = {
                  type: "replaceBlockRange" as const,
                  startBlockId: nextBlock.id,
                  endBlockId: nextBlock.id,
                  replacementMarkdown: `${selectedBlocks.originalMarkdown}${blockSeparator}${nextBlock.markdown}`,
                  inverseMarkdown: nextBlock.markdown,
                };
              } else if (previousBlock) {
                nextHistoryEntry = {
                  type: "replaceBlockRange" as const,
                  startBlockId: previousBlock.id,
                  endBlockId: previousBlock.id,
                  replacementMarkdown: `${previousBlock.markdown}${blockSeparator}${selectedBlocks.originalMarkdown}`,
                  inverseMarkdown: previousBlock.markdown,
                };
              }
            }

            if (nextHistoryEntry) {
              pushHistoryEntry(nextHistoryEntry);
              redoStackRef.current = [];
              publishCommandState();
            }
          }
          const previousActiveBlockId = activeEditor$.blockId.peek();
          applyTransactionResult(result);
          markDirty();
          blockSelectionGestureRef.current = null;
          setNextBlockSelection(null);

          if (result.changedBlocks.length === 0) {
            const nextIndex = result.changedRange.startBlockIndex;
            const hasFollowingBlock = nextIndex < getBlockCount();
            const neighborIndex = hasFollowingBlock ? nextIndex : nextIndex - 1;
            const activeBlockId = activeEditor$.blockId.peek();
            const neighbor = await loadBlockAtIndex(getBlockIdAtIndex(neighborIndex), neighborIndex);
            if (!neighbor || loadVersionRef.current !== selectionDocumentVersion ||
                documentRenderState$.blockSelection.peek() || activeEditor$.blockId.peek() !== activeBlockId) return;
            const offset = hasFollowingBlock ? 0 : neighbor.type === "codeBlock"
              ? fencedCodeBlockBodyEnd(neighbor.markdown) : neighbor.markdown.length;
            setActiveBlock(neighbor, offset);
            if (activeBlockId === neighbor.id) {
              const input = activeInputRef.current;
              const caret = activeInputSelectionRef.current.start;
              input?.focus();
              input?.setSelection(caret, caret);
            }
            await prepareBlockIndexForKeyboardFocus(neighborIndex, hasFollowingBlock ? "down" : "up");
            return;
          }

          const pasteCaret = getPasteCaret(result.changedBlocks, selectedBlocks.blocks[0]!.sourceStartByte, partial?.insertionPrefix ?? markdown);
          const nextActiveBlock = pasteCaret?.block ?? result.changedBlocks[0];
          if (nextActiveBlock) {
            const nativeCaret = usesNativeEditorOverlay && pasteCaret && containerRef.current;
            const nextSelection = Math.min(partial?.caret ?? markdown.length, nextActiveBlock.markdown.length);
            activeBlockSnapshotRef.current = nextActiveBlock;
            activeEditor$.blockId.set(nextActiveBlock.id);
            nativeEditingBlockIdRef.current = nextActiveBlock.id;
            draftMarkdown$.set(nextActiveBlock.markdown);
            committedMarkdownRef.current = nextActiveBlock.markdown;
            setDraftMarkdown(nextActiveBlock.markdown);
            setActiveActivationMode(nativeCaret ? "nativePointer" : "programmatic");
            setActiveSelection(nextSelection);
            setActiveBlockId(nextActiveBlock.id);
            activeInputSelectionRef.current = { start: nextSelection, end: nextSelection };
            if (previousActiveBlockId === nextActiveBlock.id) {
              const input = activeInputRef.current;
              input?.setValue(nextActiveBlock.markdown);
              input?.focus();
              if (!nativeCaret) input?.setSelection(nextSelection, nextSelection);
            }
            if (nativeCaret) {
              MarkdownEditorHostCommands.setSelectionAfterMarkdown(containerRef.current!, nextActiveBlock.id, pasteCaret.markdownPrefix);
              await prepareBlockIndexForKeyboardFocus(nextActiveBlock.index, "down");
            }
          }
        } catch (error) {
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
        }
      }),
      [blockSeparator, adapter, backing,
        prepareBlockIndexForKeyboardFocus,
        applyTransactionResult,
        documentRenderState$,
        commitActiveBlock,
        clearTypingHistoryGroup,
        documentState$,
        getBlockCount,
        getBlockIdAtIndex,
        loadBlockAtIndex,
        loadSelectedBlockMarkdown,
        markDirty,
        onErrorRef,
        publishCommandState,
      pushHistoryEntry,
        validateTransactionResult, setActiveBlock, activeEditor$, draftMarkdown$, setActiveActivationMode, setActiveSelection, setActiveBlockId, setDraftMarkdown],
    );

    const replaceActiveBlockMarkdown = useCallback(
      async (edit: (markdown: string) => string, selection?: { start: number; end: number },
        paste?: { markdown: string; offset: number }, activeBlockIdValue = activeEditor$.blockId.peek()) => backing.mutate(async () => {
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction || !activeBlockIdValue ||
          activeEditor$.blockId.peek() !== activeBlockIdValue) {
          return;
        }

        try {
          const peer = peerBlockRef.current;
          const draft = draftMarkdown$.peek();
          const beforeMarkdown = peer?.markdown ?? draft;
          const currentMarkdown = peer ? mergeTypingEdit(committedMarkdownRef.current, draft, beforeMarkdown) : draft;
          const markdown = edit(currentMarkdown);
          if (markdown === beforeMarkdown) {
            return;
          }
          const insertionPrefix = paste === undefined ? undefined
            : markdown.slice(0, mapTypingOffset(paste.markdown, markdown, paste.offset));
          updateRenderedBlockMarkdown(activeBlockIdValue, markdown);
          const result = await adapter.applyTransaction(documentState.snapshot.documentId, {
            type: "updateBlockMarkdown",
            blockId: activeBlockIdValue,
            markdown,
          });
          validateTransactionResult(result);

          if (result.changedRange.blockIds.length > 1) {
            clearTypingHistoryGroup();
            pushHistoryEntry({
              type: "replaceBlockRange",
              startBlockId: result.changedRange.blockIds[0]!,
              endBlockId: result.changedRange.blockIds[result.changedRange.blockIds.length - 1]!,
              replacementMarkdown: beforeMarkdown,
              inverseMarkdown: markdown,
            });
            redoStackRef.current = [];
            publishCommandState();
          } else {
            pushUpdateBlockHistoryEntry({
              type: "updateBlockMarkdown",
              blockId: activeBlockIdValue,
              beforeMarkdown,
              afterMarkdown: markdown,
            });
          }

          const pasteCaret = insertionPrefix === undefined ? undefined : getPasteCaret(
            result.changedBlocks,
            activeBlockSnapshotRef.current?.sourceStartByte ?? 0,
            insertionPrefix,
          );
          applyTransactionResult(result);
          let nextActiveBlock: MarkdownBlockSnapshot | undefined = pasteCaret?.block ?? result.changedBlocks[0];
          if (!nextActiveBlock) {
            nextActiveBlock = activeBlockSnapshotRef.current?.id === activeBlockIdValue
              ? activeBlockSnapshotRef.current
              : undefined;
          }
          markDirty();
          if (nextActiveBlock) {
            const activationMode = selection
              ? activeEditor$.activationMode.peek()
              : pasteCaret ? "nativePointer" : "programmatic";
            setActiveBlock(nextActiveBlock, selection?.start ?? 0, activationMode);
            if (selection) activeInputSelectionRef.current = selection;
            const activeInput = activeInputRef.current;
            if (activeInput && nextActiveBlock.id === activeBlockIdValue) {
              activeInput.setValue(activeInputMarkdownForBlock(nextActiveBlock, nextActiveBlock.markdown));
              if (!pasteCaret) activeInput.setSelection(selection?.start ?? 0, selection?.end ?? 0);
            }
            if (pasteCaret && containerRef.current) {
              MarkdownEditorHostCommands.setSelectionAfterMarkdown(
                containerRef.current, nextActiveBlock.id, pasteCaret.markdownPrefix,
              );
              await prepareBlockIndexForKeyboardFocus(nextActiveBlock.index, "down");
            }
          }
        } catch (error) {
          updateRenderedBlockMarkdown(activeBlockIdValue, committedMarkdownRef.current);
          draftMarkdown$.set(committedMarkdownRef.current);
          setDraftMarkdown(committedMarkdownRef.current);
          activeInputRef.current?.setValue(activeInputMarkdownForBlock(activeBlockSnapshotRef.current, committedMarkdownRef.current));
          setActiveActivationMode("programmatic");
          setActiveSelection(Math.min(activeInputSelectionRef.current.start, committedMarkdownRef.current.length));
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
        }
      }),
      [adapter, backing,
        setActiveBlock,
        prepareBlockIndexForKeyboardFocus,
        applyTransactionResult,
        clearTypingHistoryGroup,
        publishCommandState,
      pushHistoryEntry,
        documentState$,
        markDirty,
        onErrorRef,
        pushUpdateBlockHistoryEntry,
        updateRenderedBlockMarkdown,
        validateTransactionResult, activeEditor$, draftMarkdown$, setActiveActivationMode, setActiveSelection, setDraftMarkdown],
    );

    const mergeActiveBlockWithAdjacent = useCallback(
      async (block: MarkdownBlockSnapshot, direction: "next" | "previous") => backing.mutate(async () => {
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction) {
          return;
        }

        if (backing.isShared) await backing.flushDrafts();
        if (activeEditor$.blockId.peek() !== block.id) return;
        const blockIndex = getBlockIndexById(block.id);
        const adjacentBlockIndex = direction === "previous" ? blockIndex - 1 : blockIndex + 1;
        const adjacentBlockId = getBlockIdAtIndex(adjacentBlockIndex);
        const adjacentBlock = adjacentBlockId
          ? adapter.getBlockSync?.(documentState.snapshot.documentId, adjacentBlockId) ??
            await loadBlockAtIndex(adjacentBlockId, adjacentBlockIndex)
          : undefined;
        if (!adjacentBlock) {
          return;
        }

        const peerMarkdown = peerBlockRef.current?.markdown;
        const currentMarkdown = peerMarkdown ?? draftMarkdown$.peek();
        const startBlockId = direction === "previous" ? adjacentBlock.id : block.id;
        const endBlockId = direction === "previous" ? block.id : adjacentBlock.id;
        const leadingMarkdown = direction === "previous" ? adjacentBlock.markdown : "";
        const trailingMarkdown = direction === "next" ? adjacentBlock.markdown : "";
        const mergedMarkdown = `${leadingMarkdown}${currentMarkdown}${trailingMarkdown}`;
        const joinsEmptyBlocks = mergedMarkdown.length === 0 && (peerMarkdown ?? committedMarkdownRef.current).length === 0;
        const originalRangeMarkdown = direction === "previous"
          ? `${adjacentBlock.markdown}${blockSeparator}${currentMarkdown}`
          : `${currentMarkdown}${blockSeparator}${adjacentBlock.markdown}`;
        const joinSelection = direction === "previous" ? adjacentBlock.markdown.length : currentMarkdown.length;
        const pendingMerge = {
          currentMarkdown,
          inputMarkdown: draftMarkdown$.peek(),
          leadingMarkdown,
          mergedMarkdown,
          sourceBlockId: block.id,
          trailingMarkdown,
        };
        pendingMergeRef.current = pendingMerge;

        try {
          clearTypingHistoryGroup();
          const transactionResult = adapter.applyTransaction(documentState.snapshot.documentId, {
            type: joinsEmptyBlocks ? "joinEmptyBlocks" : "replaceBlockRange",
            startBlockId,
            endBlockId,
            markdown: mergedMarkdown,
          });
          const result = transactionResult instanceof Promise ? await transactionResult : transactionResult;
          validateTransactionResult(result);
          applyTransactionResult(result);

          const firstChangedBlockId = result.changedRange.blockIds[0];
          const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
          if (!suppressHistoryRef.current && firstChangedBlockId && lastChangedBlockId) {
            pushHistoryEntry(joinsEmptyBlocks || (blockSeparator === "\n" && firstChangedBlockId === lastChangedBlockId) ? {
              type: "splitBlock",
              blockId: firstChangedBlockId,
              beforeMarkdown: direction === "previous" ? adjacentBlock.markdown : currentMarkdown,
              afterMarkdown: direction === "previous" ? currentMarkdown : adjacentBlock.markdown,
              replacementMarkdown: mergedMarkdown,
              restoredBlockIds: [startBlockId, endBlockId],
              separator: result.removedSeparator,
            } : {
              type: "replaceBlockRange",
              startBlockId: firstChangedBlockId,
              endBlockId: lastChangedBlockId,
              replacementMarkdown: originalRangeMarkdown,
              inverseMarkdown: mergedMarkdown,
            });
            redoStackRef.current = [];
            publishCommandState();
          }

          const nextActiveBlock = result.changedBlocks[0];
          if (nextActiveBlock) {
            const pendingMergedMarkdown = pendingMergeRef.current === pendingMerge
              ? pendingMerge.mergedMarkdown
              : mergedMarkdown;
            if (pendingMergeRef.current === pendingMerge) {
              pendingMergeRef.current = null;
            }
            const nextSelection = Math.min(joinSelection, nextActiveBlock.markdown.length);
            peerBlockRef.current = undefined;
            activeBlockSnapshotRef.current = nextActiveBlock;
            activeEditor$.blockId.set(nextActiveBlock.id);
            nativeEditingBlockIdRef.current = nextActiveBlock.id;
            activeInputSelectionRef.current = { start: nextSelection, end: nextSelection };
            draftMarkdown$.set(nextActiveBlock.markdown);
            committedMarkdownRef.current = nextActiveBlock.markdown;
            setDraftMarkdown(nextActiveBlock.markdown);
            setActiveActivationMode("programmatic");
            setActiveSelection(nextSelection);
            setActiveBlockId(nextActiveBlock.id);

            if (pendingMergedMarkdown !== nextActiveBlock.markdown) {
              updateRenderedBlockMarkdown(nextActiveBlock.id, pendingMergedMarkdown);
              const updateResult = await adapter.applyTransaction(documentState.snapshot.documentId, {
                type: "updateBlockMarkdown",
                blockId: nextActiveBlock.id,
                markdown: pendingMergedMarkdown,
              });
              validateTransactionResult(updateResult);
              pushUpdateBlockHistoryEntry({
                type: "updateBlockMarkdown",
                blockId: nextActiveBlock.id,
                beforeMarkdown: nextActiveBlock.markdown,
                afterMarkdown: pendingMergedMarkdown,
              });
              applyTransactionResult(updateResult);

              const updatedActiveBlock = updateResult.changedBlocks[0];
              if (updatedActiveBlock) {
                const updatedSelection = Math.min(joinSelection, updatedActiveBlock.markdown.length);
                activeBlockSnapshotRef.current = updatedActiveBlock;
                draftMarkdown$.set(updatedActiveBlock.markdown);
                committedMarkdownRef.current = updatedActiveBlock.markdown;
                activeInputSelectionRef.current = { start: updatedSelection, end: updatedSelection };
                setDraftMarkdown(updatedActiveBlock.markdown);
                setActiveSelection(updatedSelection);
                const activeInput = activeInputRef.current;
                if (activeInput) {
                  activeInput.setValue(activeInputMarkdownForBlock(updatedActiveBlock, updatedActiveBlock.markdown));
                  activeInput.setSelection(updatedSelection, updatedSelection);
                }
              }
            }
          }
          markDirty();
        } catch (error) {
          if (pendingMergeRef.current === pendingMerge) {
            pendingMergeRef.current = null;
          }
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
        }
      }),
      [blockSeparator, adapter, backing,
        applyTransactionResult,
        clearTypingHistoryGroup,
        documentState$,
        getBlockIdAtIndex,
        getBlockIndexById,
        loadBlockAtIndex,
        markDirty,
        onErrorRef,
        publishCommandState,
      pushHistoryEntry,
        pushUpdateBlockHistoryEntry,
        updateRenderedBlockMarkdown,
        validateTransactionResult, activeEditor$, draftMarkdown$, setActiveActivationMode, setActiveSelection, setActiveBlockId, setDraftMarkdown],
    );

    const handleNativeBackspaceAtStart = useCallback(
      (event: NativeBackspaceAtStartEvent) => {
        const activeBlock = activeBlockSnapshotRef.current;
        if (activeBlock && activeBlock.id === event.nativeEvent.blockId) {
          if (activeBlock.type === "heading") {
            const headingLevel = activeBlock.headingLevel;
            replaceActiveBlockMarkdown(markdown => headingLevel > 1
              ? setHeadingMarkdown(markdown, (headingLevel - 1) as HeadingLevel)
              : setParagraphMarkdown(markdown)).catch(reportAsyncError);
          } else {
            mergeActiveBlockWithAdjacent(activeBlock, "previous").catch(reportAsyncError);
          }
        }
      },
      [mergeActiveBlockWithAdjacent, replaceActiveBlockMarkdown, reportAsyncError],
    );

    const handleNativeDeleteAtEnd = useCallback(
      (event: NativeDeleteAtEndEvent) => {
        const activeBlock = activeBlockSnapshotRef.current;
        if (activeBlock && activeBlock.id === event.nativeEvent.blockId) {
          mergeActiveBlockWithAdjacent(activeBlock, "next").catch(reportAsyncError);
        }
      },
      [mergeActiveBlockWithAdjacent, reportAsyncError],
    );

    const handleNativePasteMarkdown = useCallback(
      (event: NativePasteMarkdownEvent) => {
        const { blockId, beforeMarkdown, afterMarkdown, text } = event.nativeEvent;
        if (activeEditor$.blockId.peek() !== blockId || !text) return;
        const before = draftMarkdown$.peek();
        const after = beforeMarkdown + text + afterMarkdown;
        async function paste() {
          await commitActiveBlock({ updateReactState: true });
          if (activeEditor$.blockId.peek() === blockId) {
            await replaceActiveBlockMarkdown(markdown => mergeTypingEdit(before, after, markdown),
              undefined, { markdown: after, offset: beforeMarkdown.length + text.length });
          }
        }
        paste().catch(reportAsyncError);
      },
      [activeEditor$, commitActiveBlock, draftMarkdown$, replaceActiveBlockMarkdown, reportAsyncError],
    );

    const handleNativeEnterPressed = useCallback(
      (event: NativeEnterPressedEvent) => {
        const activeBlock = activeBlockSnapshotRef.current;
        const { afterMarkdown, beforeMarkdown, blockId } = event.nativeEvent;
        if (activeBlock && activeBlock.id === blockId) {
          const markdown = draftMarkdown$.peek();
          const isNativeList = activeBlock.type === "orderedList" || activeBlock.type === "unorderedList"
            || markdownListLinePattern.test(markdown);
          const continuationMarkdown = isNativeList
            ? { beforeMarkdown, afterMarkdown }
            : getSplitContinuationMarkdown(beforeMarkdown, afterMarkdown);
          splitActiveBlock(
            activeBlock,
            continuationMarkdown.beforeMarkdown ?? beforeMarkdown,
            continuationMarkdown.afterMarkdown,
          ).catch(reportAsyncError);
        }
      },
      [reportAsyncError, splitActiveBlock, draftMarkdown$],
    );

    const formatCurrentBlockRange = useCallback(
      (transform: (markdown: string) => string) => {
        const blockSelection = documentRenderState$.blockSelection.peek();
        async function runFormat() {
          if (blockSelection) {
            const selectedBlocks = await loadSelectedBlockMarkdown(blockSelection);
            if (selectedBlocks && documentRenderState$.blockSelection.peek() === blockSelection) {
              await replaceBlockSelection(transform(selectedBlocks.markdown));
            }
            return;
          }

          if (activeEditor$.blockId.peek()) {
            await replaceActiveBlockMarkdown(transform, activeInputSelectionRef.current);
          }
        }

        runFormat().catch(reportAsyncError);
      },
      [documentRenderState$,
        loadSelectedBlockMarkdown,
        replaceActiveBlockMarkdown,
        replaceBlockSelection,
        reportAsyncError, activeEditor$],
    );

    const applyMoveBlockRange = useCallback(
      async ({
        endBlockId,
        placement,
        startBlockId,
        targetBlockId,
      }: {
        endBlockId: string;
        placement: "before" | "after";
        startBlockId: string;
        targetBlockId: string;
      }) => backing.mutate(async () => {
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction) {
          return;
        }

        const firstIndex = getBlockIndexById(startBlockId);
        const secondIndex = getBlockIndexById(endBlockId);
        const targetIndex = getBlockIndexById(targetBlockId);
        if (firstIndex < 0 || secondIndex < 0 || targetIndex < 0) {
          return;
        }

        const rangeStartIndex = Math.min(firstIndex, secondIndex);
        const rangeEndIndex = Math.max(firstIndex, secondIndex);
        if (targetIndex >= rangeStartIndex && targetIndex <= rangeEndIndex) {
          return;
        }

        const previousBlockId = getBlockIdAtIndex(rangeStartIndex - 1);
        const nextBlockId = getBlockIdAtIndex(rangeEndIndex + 1);
        const inverseTargetBlockId = previousBlockId ?? nextBlockId;
        const inversePlacement = previousBlockId ? "after" : "before";
        if (!inverseTargetBlockId) {
          return;
        }

        try {
          clearTypingHistoryGroup();
          const result = await adapter.applyTransaction(documentState.snapshot.documentId, {
            type: "moveBlockRange",
            startBlockId,
            endBlockId,
            targetBlockId,
            placement,
          });
          validateTransactionResult(result);
          const count = rangeEndIndex - rangeStartIndex + 1;
          const insertionIndex = targetIndex + (placement === "after" ? 1 : 0);
          applyTransactionResult(result, {
            type: "move",
            from: rangeStartIndex,
            to: insertionIndex > rangeStartIndex ? insertionIndex - count : insertionIndex,
            count,
          });
          const nextBlockSelection = documentRenderState$.blockSelection.peek();
          blockSelectionGestureRef.current = null;
          setNextBlockSelection(nextBlockSelection);
          if (!suppressHistoryRef.current) {
            pushHistoryEntry({
              type: "moveBlockRange",
              startBlockId,
              endBlockId,
              targetBlockId: inverseTargetBlockId,
              placement: inversePlacement,
              inverseTargetBlockId: targetBlockId,
              inversePlacement: placement,
              moveSeparators: result.moveSeparators,
            });
            redoStackRef.current = [];
            publishCommandState();
          }

          const activeBlockIdValue = activeEditor$.blockId.peek();
          let nextActiveBlock: MarkdownBlockSnapshot | undefined;
          if (activeBlockIdValue) {
            nextActiveBlock = result.changedBlocks.find((candidate) => candidate.id === activeBlockIdValue);
          }
          if (nextActiveBlock) {
            activeBlockSnapshotRef.current = nextActiveBlock;
            nativeEditingBlockIdRef.current = nextActiveBlock.id;
            draftMarkdown$.set(nextActiveBlock.markdown);
            committedMarkdownRef.current = nextActiveBlock.markdown;
            setDraftMarkdown(nextActiveBlock.markdown);
            setActiveActivationMode("programmatic");
            setActiveSelection(Math.min(activeInputSelectionRef.current.start, nextActiveBlock.markdown.length));
            setActiveBlockId(nextActiveBlock.id);
          }
          markDirty();
        } catch (error) {
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
        }
      }),
      [adapter, backing,
        applyTransactionResult,
        clearTypingHistoryGroup,
        documentState$,
        getBlockIdAtIndex,
        getBlockIndexById,
        markDirty,
        onErrorRef,
        publishCommandState,
      pushHistoryEntry,
        setNextBlockSelection,
        validateTransactionResult, activeEditor$, draftMarkdown$, documentRenderState$, setActiveActivationMode, setActiveSelection, setActiveBlockId, setDraftMarkdown],
    );

    const moveActiveBlock = useCallback(
      (direction: "up" | "down") => {
        async function runMove() {
          await commitActiveBlock({ updateReactState: true });
          const currentBlockSelection = documentRenderState$.blockSelection.peek();
          if (currentBlockSelection) {
            const anchorIndex = getBlockIndexById(currentBlockSelection.anchorBlockId);
            const focusIndex = getBlockIndexById(currentBlockSelection.focusBlockId);
            if (anchorIndex >= 0 && focusIndex >= 0) {
              const rangeStartIndex = Math.min(anchorIndex, focusIndex);
              const rangeEndIndex = Math.max(anchorIndex, focusIndex);
              const targetBlockId = direction === "up"
                ? getBlockIdAtIndex(rangeStartIndex - 1)
                : getBlockIdAtIndex(rangeEndIndex + 1);
              if (targetBlockId) {
                await applyMoveBlockRange({
                  endBlockId: getBlockIdAtIndex(rangeEndIndex)!,
                  placement: direction === "up" ? "before" : "after",
                  startBlockId: getBlockIdAtIndex(rangeStartIndex)!,
                  targetBlockId,
                });
              }
            }
          } else {
            const activeBlockIdValue = activeEditor$.blockId.peek();
            if (!activeBlockIdValue) {
              return;
            }

            const activeBlockIndex = getBlockIndexById(activeBlockIdValue);
            const targetBlockId = getBlockIdAtIndex(direction === "up" ? activeBlockIndex - 1 : activeBlockIndex + 1);
            if (targetBlockId) {
              await applyMoveBlockRange({
                endBlockId: activeBlockIdValue,
                placement: direction === "up" ? "before" : "after",
                startBlockId: activeBlockIdValue,
                targetBlockId,
              });
            }
          }
        }

        runMove().catch(reportAsyncError);
      },
      [applyMoveBlockRange, commitActiveBlock, getBlockIdAtIndex, getBlockIndexById, reportAsyncError, activeEditor$, documentRenderState$],
    );

    const focusActiveInput = useCallback(() => {
      const input = activeInputRef.current;
      if (!input) return false;

      const selection = activeInputSelectionRef.current;
      const activeBlock = activeBlockSnapshotRef.current;
      input.focus();
      input.setSelection(
        activeInputSelectionForBlock(activeBlock, selection.start, draftMarkdown$.peek()),
        activeInputSelectionForBlock(activeBlock, selection.end, draftMarkdown$.peek()),
      );
      return true;
    }, [draftMarkdown$]);
    const getQuestionError = useCallback((id: string) => {
      const state = documentState$.peek();
      if (state.status !== "loaded") return undefined;
      const { documentId, blockCount, initialBlocks } = state.snapshot;
      let questionIndex = questionIndexRef.current;
      if (!questionIndex || questionIndex.documentId !== documentId || questionIndex.revision !== currentRevisionRef.current) {
        const counts = new Map<string, number>();
        const blockIds = new Set<string>();
        for (let index = 0; index < blockCount; index++) {
          const metadata = adapter.getBlockAtIndexSync?.(documentId, index) ?? initialBlocks[index];
          if (metadata?.type !== "codeBlock") continue;
          const block = adapter.getBlockSync?.(documentId, metadata.id) ?? (isMarkdownBlockSnapshot(metadata) ? metadata : undefined);
          if (!block) continue;
          for (const fence of questionFences(block.markdown)) {
            const questionId = getQuestionId(fence.body);
            if (questionId) {
              counts.set(questionId, (counts.get(questionId) ?? 0) + 1);
              blockIds.add(block.id);
            }
          }
        }
        questionIndex = { documentId, revision: currentRevisionRef.current, counts, blockIds };
        questionIndexRef.current = questionIndex;
      }
      return (questionIndex.counts.get(id) ?? 0) > 1 ? `Question id must be unique: ${id}` : undefined;
    }, [adapter, documentState$]);
    const setKeyboardBlockSelection = useCallback((selection: BlockSelectionState) => {
      activeInputRef.current?.blur?.();
      nativeEditingBlockIdRef.current = null;
      clearOverlayFrame();
      activeBlockSnapshotRef.current = undefined;
      activeEditor$.blockId.set(null);
      blockSelectionGestureRef.current = null;
      clearTextSelectionAnchor();
      setActiveBlockId(null);
      setActiveActivationMode("programmatic");
      setActiveSelection(0);
      setNextBlockSelection(selection);
    }, [clearOverlayFrame, clearTextSelectionAnchor, setNextBlockSelection, activeEditor$, setActiveActivationMode, setActiveSelection, setActiveBlockId]);

    const selectRichBlock = useCallback((blockId: string) => activateAfterDraft(() => {
      if (getBlockIndexById(blockId) >= 0) setKeyboardBlockSelection({ anchorBlockId: blockId, focusBlockId: blockId });
    }), [activateAfterDraft, getBlockIndexById, setKeyboardBlockSelection]);

    const isRenderedRichBlock = useCallback((block: MarkdownBlockSnapshot) => {
      if (!usesNativeEditorOverlay || (block.type !== "quote" && block.type !== "codeBlock")) return false;
      const rich = parseRichBlock(block.markdown, getQuestionError);
      return rich !== null && rich.type !== "error" && (rich.type !== "question" || !!adapter.applyTransaction) &&
        documentRenderState$.rowStatesById.get(block.id).peek()?.failedRichSource !== block.markdown;
    }, [adapter, documentRenderState$, getQuestionError]);

    const focusAdjacentBlock = useCallback(
      (direction: "up" | "down", options?: Omit<FocusAdjacentBlockRequest, "direction">) => {
        pendingVerticalNavigationSelectionRef.current = null;
        const queue = focusAdjacentBlockQueueRef.current;
        queue.push({ direction, ...options });
        if (!focusAdjacentBlockInFlightRef.current) {
          focusAdjacentBlockInFlightRef.current = true;

          async function runQueuedFocus() {
            while (queue.length > 0) {
              const request = queue.shift();
              if (request) {
                const generation = loadVersionRef.current;
                const commit = commitActiveBlock({ updateReactState: true });
                if (backing.isShared) await commit;
                else commit.catch(reportAsyncError);
                if (generation !== loadVersionRef.current) continue;
                const activeBlockIdValue = activeEditor$.blockId.peek();
                const collapseFrom = request.collapseFrom;
                const collapseIsStale = () => collapseFrom && (
                  documentRenderState$.blockSelection.peek() !== collapseFrom.selection ||
                  queue.some((next) => next.collapseFrom?.selection === collapseFrom.selection)
                );
                if (collapseIsStale()) continue;
                const sourceBlockId = collapseFrom?.blockId ?? activeBlockIdValue;
                if (sourceBlockId) {
                  const sourceBlockIndex = getBlockIndexById(sourceBlockId);
                  if (sourceBlockIndex < 0) continue;
                  const upwards = request.direction === "up";
                  const adjacentIndex = sourceBlockIndex + (upwards ? -1 : 1);
                  const atBoundary = collapseFrom && (adjacentIndex < 0 || adjacentIndex >= getBlockCount());
                  const targetBlockIndex = atBoundary ? sourceBlockIndex : adjacentIndex;
                  const targetBlockId = getBlockIdAtIndex(targetBlockIndex);
                  const targetBlock = await loadBlockAtIndex(targetBlockId, targetBlockIndex);
                  if (targetBlock && generation === loadVersionRef.current) {
                    await prepareBlockIndexForKeyboardFocus(targetBlockIndex, request.direction);
                    if (generation !== loadVersionRef.current || activeEditor$.blockId.peek() !== activeBlockIdValue) continue;
                    if (collapseIsStale()) continue;
                    const preferredX = atBoundary ? undefined : request.preferredX;
                    let targetSelection = Math.min(activeInputSelectionRef.current.start, targetBlock.markdown.length);
                    if (atBoundary) {
                      targetSelection = upwards ? 0 : targetBlock.type === "codeBlock"
                        ? fencedCodeBlockBodyEnd(targetBlock.markdown) : targetBlock.markdown.length;
                    } else if (collapseFrom || preferredX !== undefined) {
                      targetSelection = upwards ? targetBlock.markdown.length : 0;
                    }
                    if (isRenderedRichBlock(targetBlock)) {
                      setKeyboardBlockSelection({ anchorBlockId: targetBlock.id, focusBlockId: targetBlock.id });
                    } else {
                      blockSelectionGestureRef.current = null;
                      setNextBlockSelection(null);
                      clearTextSelectionAnchor();
                      setActiveBlock(targetBlock, targetSelection, "programmatic", preferredX !== undefined
                        ? { direction: request.direction, preferredX }
                        : undefined);
                      if (collapseFrom && targetBlock.id === activeBlockIdValue) focusActiveInput();
                    }
                    scrollBlockIntoView(targetBlock);
                  }
                }
              }
            }
          }

          runQueuedFocus()
            .catch(reportAsyncError)
            .finally(() => {
              focusAdjacentBlockInFlightRef.current = false;
            });
        }
      },
      [backing, clearTextSelectionAnchor,
        commitActiveBlock,
        documentRenderState$,
        focusActiveInput,
        getBlockCount,
        getBlockIdAtIndex,
        getBlockIndexById,
        loadBlockAtIndex,
        prepareBlockIndexForKeyboardFocus,
        reportAsyncError,
        scrollBlockIntoView,
        isRenderedRichBlock,
        setKeyboardBlockSelection,
        setActiveBlock,
        setNextBlockSelection, activeEditor$],
    );

    const handleVerticalNavigationOutside = useCallback(
      (blockId: string, { direction, preferredX }: VerticalNavigationOutsideEvent) => {
        if ((direction !== "up" && direction !== "down") || !Number.isFinite(preferredX) ||
          activeEditor$.blockId.peek() !== blockId) return;

        const index = getBlockIndexById(blockId);
        if (index < 0) return;
        const atBoundary = direction === "up" ? index === 0 : index === getBlockCount() - 1;
        if (!atBoundary) {
          focusAdjacentBlock(direction, { preferredX });
          return;
        }

        const input = activeInputRef.current;
        if (!input) return;
        const offset = direction === "up" ? 0 : draftMarkdown$.peek().length;
        pendingVerticalNavigationSelectionRef.current = null;
        input.setSelection(offset, offset);
      },
      [activeEditor$, draftMarkdown$, focusAdjacentBlock, getBlockCount, getBlockIndexById],
    );
    const handleVerticalNavigationOutsideRef = useLatestRef(handleVerticalNavigationOutside);

    const focusBoundaryBlock = useCallback(
      (direction: "up" | "down") => {
        async function runFocus() {
          await commitActiveBlock({ updateReactState: true });
          const blockCount = getBlockCount();
          const targetBlockId = direction === "up"
            ? getBlockIdAtIndex(0)
            : getBlockIdAtIndex(blockCount - 1);
          const targetBlockIndex = direction === "up" ? 0 : blockCount - 1;
          const targetBlock = await loadBlockAtIndex(targetBlockId, targetBlockIndex);
          if (targetBlock) {
            await prepareBlockIndexForKeyboardFocus(targetBlockIndex, direction);
            const targetSelection = Math.min(activeInputSelectionRef.current.start, targetBlock.markdown.length);
            if (isRenderedRichBlock(targetBlock)) {
              setKeyboardBlockSelection({ anchorBlockId: targetBlock.id, focusBlockId: targetBlock.id });
            } else {
              blockSelectionGestureRef.current = null;
              setNextBlockSelection(null);
              clearTextSelectionAnchor();
              setActiveBlock(targetBlock, targetSelection);
            }
            scrollBlockIntoView(targetBlock);
          }
        }

        runFocus().catch(reportAsyncError);
      },
      [clearTextSelectionAnchor, commitActiveBlock, getBlockCount, getBlockIdAtIndex, loadBlockAtIndex, prepareBlockIndexForKeyboardFocus, reportAsyncError, scrollBlockIntoView, isRenderedRichBlock, setKeyboardBlockSelection, setActiveBlock, setNextBlockSelection],
    );

    const extendBlockSelection = useCallback(
      (direction: "up" | "down") => {
        const currentBlockSelection = documentRenderState$.blockSelection.peek();
        if (currentBlockSelection) {
          const focusIndex = getBlockIndexById(currentBlockSelection.focusBlockId);
          const nextFocusBlockId = getBlockIdAtIndex(direction === "up" ? focusIndex - 1 : focusIndex + 1);
          if (focusIndex >= 0 && nextFocusBlockId) {
            setNextBlockSelection({
              anchorBlockId: currentBlockSelection.anchorBlockId,
              focusBlockId: nextFocusBlockId,
            });
          }
          return true;
        }

        const activeBlockIdValue = activeEditor$.blockId.peek();
        const activeBlockIndex = getBlockIndexById(activeBlockIdValue);
        const selection = activeInputSelectionRef.current;
        const selectionStart = Math.min(selection.start, selection.end);
        const selectionEnd = Math.max(selection.start, selection.end);
        const markdown = draftMarkdown$.peek();
        const isAtSelectionBoundary = direction === "up"
          ? selectionStart === 0 || (activeBlockSnapshotRef.current?.type === "codeBlock" && selectionStart === getCodeBlockBodyStart(markdown))
          : selectionEnd === markdown.length;
        const targetBlockId = getBlockIdAtIndex(direction === "up" ? activeBlockIndex - 1 : activeBlockIndex + 1);
        if (activeBlockIdValue && activeBlockIndex >= 0 && isAtSelectionBoundary && targetBlockId) {
          const shouldCommitBeforeSelecting = (
            draftMarkdown$.peek() !== committedMarkdownRef.current
          );
          if (!shouldCommitBeforeSelecting) {
            setKeyboardBlockSelection({ anchorBlockId: activeBlockIdValue, focusBlockId: targetBlockId });
            return true;
          }

          async function runExtendSelection() {
            await commitActiveBlock({ updateReactState: true });
            const nextActiveBlockId = activeEditor$.blockId.peek();
            const nextActiveBlockIndex = getBlockIndexById(nextActiveBlockId);
            const nextFocusBlockId = getBlockIdAtIndex(
              direction === "up" ? nextActiveBlockIndex - 1 : nextActiveBlockIndex + 1,
            );
            if (nextActiveBlockId && nextActiveBlockIndex >= 0 && nextFocusBlockId) {
              setKeyboardBlockSelection({ anchorBlockId: nextActiveBlockId, focusBlockId: nextFocusBlockId });
            }
          }

          runExtendSelection().catch(reportAsyncError);
          return true;
        }

        return false;
      },
      [commitActiveBlock, getBlockIdAtIndex, getBlockIndexById, reportAsyncError, setKeyboardBlockSelection, setNextBlockSelection, activeEditor$, draftMarkdown$, documentRenderState$],
    );

    const runActiveInputCommand = useCallback((command: () => void, delimiter?: Parameters<typeof toggleInlineMarkdown>[1]) => {
      if (delimiter && documentRenderState$.blockSelection.peek()) {
        formatCurrentBlockRange((markdown) => toggleInlineMarkdown(markdown, delimiter));
        return;
      }
      if (focusActiveInput()) command();
    }, [documentRenderState$, focusActiveInput, formatCurrentBlockRange]);

    const handleBlockSelectionKeyDown = useCallback(({ nativeEvent }: SelectionKeyEvent) => {
      const selection = documentRenderState$.blockSelection.peek();
      const { key, altKey, ctrlKey, metaKey, shiftKey } = nativeEvent;
      if (!selection || selection.textSelection || altKey || ctrlKey || metaKey || shiftKey ||
        (!selection.selectAllVersion && selection.anchorBlockId !== selection.focusBlockId)) return;
      const toStart = key === "ArrowLeft" || key === "ArrowUp";
      if (!toStart && key !== "ArrowRight" && key !== "ArrowDown") return;
      const blockId = selection.selectAllVersion && toStart ? selection.anchorBlockId : selection.focusBlockId;
      focusAdjacentBlock(toStart ? "up" : "down", { collapseFrom: { blockId, selection } });
    }, [documentRenderState$, focusAdjacentBlock]);

    const handleBlockSelectionKeyPress = useCallback(
      (event: { nativeEvent: { key: string } }) => {
        const blockSelection = documentRenderState$.blockSelection.peek();
        if (!blockSelection) {
          return;
        }

        const { key } = event.nativeEvent;
        if (key === "Backspace" || key === "Delete" || key === "Enter") {
          replaceBlockSelection("").catch(reportAsyncError);
        }
      },
      [documentRenderState$, replaceBlockSelection, reportAsyncError],
    );

    const handleBlockSelectionInputChange = useCallback(
      (text: string) => {
        const blockSelection = documentRenderState$.blockSelection.peek();
        blockSelectionInputText$.set("");
        if (blockSelection && text.length > 0) {
          replaceBlockSelection(text).catch(reportAsyncError);
        }
      },
      [documentRenderState$, blockSelectionInputText$, replaceBlockSelection, reportAsyncError],
    );

    const hydrateRemainingBlocks = useCallback(
      (snapshot: MarkdownDocumentSnapshot, loadVersion: number) => {
        cancelHydration();

        let startIndex = snapshot.initialBlocks.length;
        const requestRevision = currentRevisionRef.current;
        const hydrateNextChunk = () => {
          hydrateFrameRef.current = undefined;
          if (loadVersion !== loadVersionRef.current || requestRevision !== currentRevisionRef.current || startIndex >= snapshot.blockCount) {
            return;
          }

          const count = Math.min(hydrateChunkSize, snapshot.blockCount - startIndex);
          const hydrateRequest = adapter.getBlockMetadata
            ? adapter.getBlockMetadata(snapshot.documentId, startIndex, count)
            : adapter.getBlocks(snapshot.documentId, startIndex, count);

          hydrateRequest
            .then((blocksOrIds) => {
              if (loadVersion !== loadVersionRef.current || requestRevision !== currentRevisionRef.current) {
                return;
              }

              const blocks = blocksOrIds as MarkdownBlockMetadata[];
              mergeBlocks(blocks, requestRevision);
              startIndex += blocks.length;

              if (blocksOrIds.length > 0 && startIndex < snapshot.blockCount) {
                hydrateFrameRef.current = requestAnimationFrame(hydrateNextChunk);
              }
            })
            .catch((error: unknown) => {
              if (loadVersion !== loadVersionRef.current) {
                return;
              }

              const nextError = error instanceof Error ? error : new Error(String(error));
              documentState$.set({ status: "error", error: nextError });
              onErrorRef.current?.(nextError);
            });
        };

        if (startIndex < snapshot.blockCount) {
          hydrateFrameRef.current = requestAnimationFrame(hydrateNextChunk);
        }
      },
      [documentState$, adapter, cancelHydration, mergeBlocks, onErrorRef],
    );

    const draftOperations = useLatestRef({
      flush: () => backing.isShared
        ? runCommitActiveBlock({ updateReactState: false, throwOnError: true })
        : commitActiveBlock({ updateReactState: false, throwOnError: true }),
      getDraft: () => {
        const blockId = activeEditor$.blockId.peek();
        const markdown = draftMarkdown$.peek();
        return blockId && markdown !== committedMarkdownRef.current ? { blockId, markdown } : undefined;
      },
    });
    useLayoutEffect(() => {
      let connected = true;
      function onLoad() {
        const state = documentState$.peek();
        if (state.status === "error") {
          onLoadErrorRef.current?.(state.error);
          onErrorRef.current?.(state.error);
          return;
        }
        if (state.status === "loading") {
          questionIndexRef.current = undefined;
          cancelHydration();
          activeEditor$.blockId.set(null);
          activeBlockSnapshotRef.current = undefined;
          peerBlockRef.current = undefined;
          if (activeRenderBlockIdRef.current) {
            documentRenderState$.activeBlocksById.get(activeRenderBlockIdRef.current).delete();
            activeRenderBlockIdRef.current = null;
          }
          commentAnchorBlockIdRef.current = null;
          selectedRenderBlockIdsRef.current.forEach((blockId) => {
            documentRenderState$.selectedBlocksById.get(blockId).delete();
          });
          selectedRenderBlockIdsRef.current = new Set();
          draftMarkdown$.set("");
          committedMarkdownRef.current = "";
          loadedSnapshotRef.current = null;
          blockSelectionGestureRef.current = null;
          activeInputSelectionRef.current = { start: 0, end: 0 };
          selectionAnchorRequestRef.current += 1;
          nativeEditingBlockIdRef.current = null;
          pendingVerticalNavigationSelectionRef.current = null;
          clearOverlayFrame();
          blockDataSourceRef.current = null;
          blockDataRevision$.set(0);
          setViewerImage(null);
          documentRenderState$.rowStatesById.set(new Map());
          setActiveBlockId(null);
          setActiveActivationMode("programmatic");
          setActiveSelection(0);
          setNextBlockSelection(null);
          blockSelectionInputText$.set("");
          setDraftMarkdown("");
          publishTextSelectionAnchor(null);

          return;
        }
        const { snapshot } = state;
        const loadVersion = loadVersionRef.current;
          loadedSnapshotRef.current = snapshot;
          blockDataSourceRef.current = backing.dataSource!;
          blockDataRevision$.set(backing.dataSource!.getRevision());
          hasLoadedDocumentRef.current = true;
          if (autoFocusFirstBlock) {
            const firstId = backing.dataSource!.getItem(0);
            const firstBlock = firstId
              ? adapter.getBlockSync?.(snapshot.documentId, firstId) ?? snapshot.initialBlocks[0]
              : undefined;
            if (firstBlock && (!isMarkdownBlockSnapshot(firstBlock) || !isRenderedRichBlock(firstBlock))) {
              activeEditor$.blockId.set(firstBlock.id);
              nativeEditingBlockIdRef.current = firstBlock.id;
              setActiveActivationMode("programmatic");
              setActiveSelection(0);
              setActiveBlockId(firstBlock.id);
              if (isMarkdownBlockSnapshot(firstBlock)) {
                setActiveBlock(firstBlock, 0);
              } else {
                adapter.getBlock(snapshot.documentId, firstBlock.id)
                  .then((block) => {
                    if (connected && loadVersion === loadVersionRef.current && activeEditor$.blockId.peek() === block.id) {
                      if (isRenderedRichBlock(block)) {
                        nativeEditingBlockIdRef.current = null;
                        setActiveBlockId(null);
                      } else setActiveBlock(block, 0);
                    }
                  })
                  .catch(reportAsyncError);
              }
            }
          }
          onLoadedRef.current?.({
            documentId: snapshot.documentId,
            filename: snapshot.filename,
            blockCount: snapshot.blockCount,
            sourceSize: snapshot.sourceSize,
          });
      }

      const view = {
        onLoad,
        onFileRenamed: (filename: string) => onFileRenamedRef.current?.(filename),
        onTransaction(result: MarkdownTransactionResult, fromPeer: boolean) {
          const questionIndex = questionIndexRef.current;
          if (questionIndex && (
            result.changedBlocks.some(block => block.type === "codeBlock" && questionFences(block.markdown).length > 0) ||
            result.retiredBlockIds.some(id => questionIndex.blockIds.has(id)) ||
            result.changedRange.blockIds.some(id => questionIndex.blockIds.has(id))
          )) {
            questionIndex.blockIds.forEach(id => {
              if (!result.retiredBlockIds.includes(id) && !result.changedRange.blockIds.includes(id)) {
                bumpBlockRowRenderRevision(id);
              }
            });
          }
          bumpTransactionRowRenderRevisions(result);
          if (fromPeer) {
            const blockId = activeEditor$.blockId.peek();
            const peer = blockId ? result.changedBlocks.find(block => block.id === blockId) : undefined;
            if (peer) {
              peerBlockRef.current = peer;
              synchronizePeerBlock();
            } else if (blockId && result.retiredBlockIds.includes(blockId)) {
              peerBlockRef.current = undefined;
              nativeEditingBlockIdRef.current = null;
              activeBlockSnapshotRef.current = undefined;
              activeEditor$.blockId.set(null);
              setActiveBlockId(null);
              clearTextSelectionAnchor();
            }
          }
        },
        onError(error: Error) {
          if (!isMarkdownFileConflictError(error) || !onConflictChangeRef.current) onErrorRef.current?.(error);
        },
        flushDraft: () => draftOperations.current.flush(),
        getDraft: () => draftOperations.current.getDraft(),
      };
      viewRef.current = view;
      const disconnect = backing.connect(view);
      return () => {
        connected = false;
        disconnect();
        cancelHydration();
        pendingVerticalNavigationSelectionRef.current = null;
      };
    }, [activeEditor$, adapter, autoFocusFirstBlock, backing, blockDataRevision$, blockSelectionInputText$,
      bumpBlockRowRenderRevision, bumpTransactionRowRenderRevisions, cancelHydration, clearOverlayFrame, clearTextSelectionAnchor,
      documentRenderState$, documentState$, draftMarkdown$, draftOperations, hasLoadedDocumentRef,
      isRenderedRichBlock, loadVersionRef, onConflictChangeRef,
      onErrorRef, onFileRenamedRef, onLoadErrorRef, onLoadedRef, publishTextSelectionAnchor, reportAsyncError, setActiveActivationMode,
      setActiveBlock, setActiveBlockId, setActiveSelection, setDraftMarkdown, setNextBlockSelection, synchronizePeerBlock]);

    const keyboardBlockSelectionVersion = useValue(() => {
      const selection = documentRenderState$.blockSelection.get();
      return selection && !selection.textSelection ? selection.selectAllVersion ?? 0 : null;
    });
    useEffect(() => {
      if (keyboardBlockSelectionVersion === null) {
        return;
      }
      if (activeEditor$.blockId.peek()) {
        return;
      }

      const timeout = setTimeout(() => {
        const selection = documentRenderState$.blockSelection.peek();
        if (selection && !selection.textSelection) blockSelectionInputRef.current?.focus();
      }, 0);
      return () => clearTimeout(timeout);
    }, [keyboardBlockSelectionVersion, activeEditor$, documentRenderState$]);

    const save = useCallback<MarkdownDocumentCommands["save"]>(guard => backing.save(undefined, false, false, guard), [backing]);
    const saveAs = useCallback((filename: string, requireDifferentFile = false) => (
      backing.save(filename, false, requireDifferentFile)
    ), [backing]);
    const overwrite = useCallback(() => backing.save(undefined, true), [backing]);
    const { reload, checkForExternalChanges } = backing;

    const applyHistoryEntry = useCallback(
      async (entry: HistoryEntry) => {
        const documentState = documentState$.peek();
        if (documentState.status !== "loaded" || !adapter.applyTransaction) {
          return null;
        }

        suppressHistoryRef.current = true;
        const finishHistoryEntry = (nextEntry: HistoryEntry | null) => {
          if (nextEntry) {
            nextEntry.savedBefore = entry.savedAfter;
            nextEntry.savedAfter = entry.savedBefore;
            if (entry.savedBefore) {
              backing.markClean();
            }
          }
          suppressHistoryRef.current = false;
          return nextEntry;
        };
        const remapRestoredBlockIds = (result: MarkdownTransactionResult, startIndex: number) => {
          if (!("restoredBlockIds" in entry) || !entry.restoredBlockIds ||
              result.changedRange.startBlockIndex !== startIndex ||
              entry.restoredBlockIds.length !== result.changedRange.blockIds.length) return;
          const ids = new Map(entry.restoredBlockIds.map((id, index) => [id, result.changedRange.blockIds[index]!]));
          const remap = (id: string) => ids.get(id) ?? id;
          for (const pending of [...undoStackRef.current, ...redoStackRef.current]) {
            if (pending.type === "updateBlockMarkdown" || pending.type === "splitBlock") {
              pending.blockId = remap(pending.blockId);
            } else if (pending.type !== "replaceDocument") {
              pending.startBlockId = remap(pending.startBlockId);
              pending.endBlockId = remap(pending.endBlockId);
              if (pending.type === "moveBlockRange") {
                pending.targetBlockId = remap(pending.targetBlockId);
                pending.inverseTargetBlockId = remap(pending.inverseTargetBlockId);
              }
            }
            if ("restoredBlockIds" in pending) pending.restoredBlockIds = pending.restoredBlockIds?.map(remap);
          }
        };
        try {
          if (entry.type === "updateBlockMarkdown") {
            const result = await adapter.applyTransaction(documentState.snapshot.documentId, {
              type: "updateBlockMarkdown",
              blockId: entry.blockId,
              markdown: entry.beforeMarkdown,
            });
            applyTransactionResult(result);
            if (activeEditor$.blockId.peek() === entry.blockId) {
              activeBlockSnapshotRef.current = result.changedBlocks.find((block) => block.id === entry.blockId);
              nativeEditingBlockIdRef.current = entry.blockId;
              peerBlockRef.current = undefined;
              draftMarkdown$.set(entry.beforeMarkdown);
              committedMarkdownRef.current = entry.beforeMarkdown;
              setDraftMarkdown(entry.beforeMarkdown);
              const activeInput = activeInputRef.current;
              if (activeInput) {
                activeInput.setValue(activeInputMarkdownForBlock(activeBlockSnapshotRef.current, entry.beforeMarkdown));
                const selection = !backing.isShared || entry.selectionOwner === viewRef
                  ? entry.beforeSelection : activeInputSelectionRef.current;
                if (selection) {
                  activeInputSelectionRef.current = selection;
                  activeInput.setSelection(selection.start, selection.end);
                }
              }
            }
            markDirty();
            return finishHistoryEntry({
              type: "updateBlockMarkdown",
              blockId: entry.blockId,
              beforeMarkdown: entry.afterMarkdown,
              afterMarkdown: entry.beforeMarkdown,
              beforeSelection: entry.afterSelection,
              afterSelection: entry.beforeSelection,
              selectionOwner: entry.selectionOwner,
            } satisfies HistoryEntry);
          }

          if (entry.type === "splitBlock") {
            const startIndex = getBlockIndexById(entry.blockId);
            const result = await adapter.applyTransaction(documentState.snapshot.documentId, {
              type: "splitBlock",
              blockId: entry.blockId,
              beforeMarkdown: entry.beforeMarkdown,
              afterMarkdown: entry.afterMarkdown,
              separator: entry.separator,
            });
            remapRestoredBlockIds(result, startIndex);
            applyTransactionResult(result);
            blockSelectionGestureRef.current = null;
            setNextBlockSelection(null);

            const firstChangedBlockId = result.changedRange.blockIds[0];
            const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
            let nextActiveBlockId = result.changedRange.blockIds[1];
            if (!nextActiveBlockId) {
              nextActiveBlockId = result.changedRange.blockIds[0];
            }
            const nextActiveBlock = result.changedBlocks.find((candidate) => candidate.id === nextActiveBlockId);
            if (nextActiveBlock) {
              activeBlockSnapshotRef.current = nextActiveBlock;
              activeEditor$.blockId.set(nextActiveBlock.id);
              nativeEditingBlockIdRef.current = nextActiveBlock.id;
              draftMarkdown$.set(nextActiveBlock.markdown);
              committedMarkdownRef.current = nextActiveBlock.markdown;
              setDraftMarkdown(nextActiveBlock.markdown);
              setActiveActivationMode("programmatic");
              setActiveSelection(nextActiveBlock.markdown.length);
              setActiveBlockId(nextActiveBlock.id);
            }
            markDirty();
            if (!firstChangedBlockId) {
              return finishHistoryEntry(null);
            }
            if (!lastChangedBlockId) {
              return finishHistoryEntry(null);
            }
            return finishHistoryEntry({
              type: entry.beforeMarkdown === "" && entry.afterMarkdown === "" ? "joinEmptyBlocks" : "replaceBlockRange",
              startBlockId: firstChangedBlockId,
              endBlockId: lastChangedBlockId,
              replacementMarkdown: entry.replacementMarkdown,
              inverseMarkdown: `${entry.beforeMarkdown}${blockSeparator}${entry.afterMarkdown}`,
              restoredBlockIds: [entry.blockId],
              inverseSplit: {
                afterMarkdown: entry.afterMarkdown,
                beforeMarkdown: entry.beforeMarkdown,
              },
            } satisfies HistoryEntry);
          }

          if (entry.type === "moveBlockRange") {
            const from = Math.min(getBlockIndexById(entry.startBlockId), getBlockIndexById(entry.endBlockId));
            const count = Math.abs(getBlockIndexById(entry.endBlockId) - getBlockIndexById(entry.startBlockId)) + 1;
            const insertionIndex = getBlockIndexById(entry.targetBlockId) + (entry.placement === "after" ? 1 : 0);
            const result = await adapter.applyTransaction(documentState.snapshot.documentId, {
              type: "moveBlockRange",
              startBlockId: entry.startBlockId,
              endBlockId: entry.endBlockId,
              targetBlockId: entry.targetBlockId,
              placement: entry.placement,
              moveSeparators: entry.moveSeparators,
            });
            applyTransactionResult(result, {
              type: "move", from, count,
              to: insertionIndex > from ? insertionIndex - count : insertionIndex,
            });
            const nextBlockSelection = documentRenderState$.blockSelection.peek();
            blockSelectionGestureRef.current = null;
            setNextBlockSelection(nextBlockSelection);
            const activeBlockIdValue = activeEditor$.blockId.peek();
            let nextActiveBlock: MarkdownBlockSnapshot | undefined;
            if (activeBlockIdValue) {
              nextActiveBlock = result.changedBlocks.find((candidate) => candidate.id === activeBlockIdValue);
            }
            if (nextActiveBlock) {
              activeBlockSnapshotRef.current = nextActiveBlock;
              nativeEditingBlockIdRef.current = nextActiveBlock.id;
              draftMarkdown$.set(nextActiveBlock.markdown);
              committedMarkdownRef.current = nextActiveBlock.markdown;
              setDraftMarkdown(nextActiveBlock.markdown);
              setActiveActivationMode("programmatic");
              setActiveSelection(Math.min(activeInputSelectionRef.current.start, nextActiveBlock.markdown.length));
              setActiveBlockId(nextActiveBlock.id);
            }
            markDirty();
            return finishHistoryEntry({
              type: "moveBlockRange",
              startBlockId: entry.startBlockId,
              endBlockId: entry.endBlockId,
              targetBlockId: entry.inverseTargetBlockId,
              placement: entry.inversePlacement,
              inverseTargetBlockId: entry.targetBlockId,
              inversePlacement: entry.placement,
              moveSeparators: result.moveSeparators,
            } satisfies HistoryEntry);
          }

          let result: MarkdownTransactionResult | MarkdownReplaceDocumentResult;
          let replacedBlockIds: string[] | undefined;
          if (entry.type === "replaceDocument") {
            const first = getBlockIdAtIndex(0);
            const last = getBlockIdAtIndex(getBlockCount() - 1);
            if (!adapter.replaceDocument || !first || !last) return finishHistoryEntry(null);
            result = await adapter.replaceDocument(documentState.snapshot.documentId, first, last, entry.content);
          } else {
            const startIndex = getBlockIndexById(entry.startBlockId);
            const endIndex = getBlockIndexById(entry.endBlockId);
            replacedBlockIds = Array.from({ length: Math.abs(endIndex - startIndex) + 1 }, (_, offset) =>
              blockDataSourceRef.current!.getKey(Math.min(startIndex, endIndex) + offset));
            result = await adapter.applyTransaction(documentState.snapshot.documentId, {
              type: entry.type,
              startBlockId: entry.startBlockId,
              endBlockId: entry.endBlockId,
              markdown: entry.replacementMarkdown,
            });
            remapRestoredBlockIds(result, Math.min(startIndex, endIndex));
          }
          applyTransactionResult(result);
          blockSelectionGestureRef.current = null;
          setNextBlockSelection(null);
          const firstChangedBlockId = result.changedRange.blockIds[0];
          const lastChangedBlockId = result.changedRange.blockIds[result.changedRange.blockIds.length - 1];
          const firstChangedBlock = result.changedBlocks[0];
          if (firstChangedBlock) {
            activeBlockSnapshotRef.current = firstChangedBlock;
            activeEditor$.blockId.set(firstChangedBlock.id);
            nativeEditingBlockIdRef.current = firstChangedBlock.id;
            draftMarkdown$.set(firstChangedBlock.markdown);
            committedMarkdownRef.current = firstChangedBlock.markdown;
            setDraftMarkdown(firstChangedBlock.markdown);
            setActiveActivationMode("programmatic");
            const split = entry.type === "replaceDocument" ? undefined : entry.inverseSplit;
            const caret = split && firstChangedBlock.markdown === split.beforeMarkdown + split.afterMarkdown
              ? split.beforeMarkdown.length
              : 0;
            setActiveSelection(caret);
            setActiveBlockId(firstChangedBlock.id);
            activeInputRef.current?.setValue(activeInputMarkdownForBlock(firstChangedBlock, firstChangedBlock.markdown));
            activeInputRef.current?.setSelection(caret, caret);
          }
          markDirty();
          if (entry.type === "replaceDocument") {
            return finishHistoryEntry("removedDocument" in result
              ? { type: "replaceDocument", content: result.removedDocument }
              : null);
          }
          if (!firstChangedBlockId) {
            return finishHistoryEntry(null);
          }
          if (!lastChangedBlockId) {
            return finishHistoryEntry(null);
          }
          if (entry.inverseSplit) {
            return finishHistoryEntry({
              type: "splitBlock",
              blockId: firstChangedBlockId,
              beforeMarkdown: entry.inverseSplit.beforeMarkdown,
              afterMarkdown: entry.inverseSplit.afterMarkdown,
              replacementMarkdown: entry.replacementMarkdown,
              restoredBlockIds: replacedBlockIds,
              separator: entry.type === "joinEmptyBlocks" ? result.removedSeparator : undefined,
            } satisfies HistoryEntry);
          }
          return finishHistoryEntry({
            type: "replaceBlockRange",
            startBlockId: firstChangedBlockId,
            endBlockId: lastChangedBlockId,
            replacementMarkdown: entry.inverseMarkdown,
            inverseMarkdown: entry.replacementMarkdown,
            restoredBlockIds: replacedBlockIds,
          } satisfies HistoryEntry);
        } catch (error) {
          const nextError = error instanceof Error ? error : new Error(String(error));
          onErrorRef.current?.(nextError);
          return finishHistoryEntry(null);
        }
      },
      [blockSeparator, adapter, applyTransactionResult, backing, documentState$, getBlockCount, getBlockIdAtIndex, getBlockIndexById, markDirty, onDirtyChangeRef, onErrorRef, activeEditor$, draftMarkdown$, documentRenderState$, setActiveActivationMode, setActiveSelection, setActiveBlockId, setDraftMarkdown],
    );

    const releaseHistoryKeyboard = useCallback(() => {
      // Let the restored editor's focus/selection effect finish before replaying
      // keys that arrived while the history transaction was in flight.
      setTimeout(() => {
        if (usesNativeEditorOverlay && containerRef.current) MarkdownEditorHostCommands.cancelKeyboardHandoff(containerRef.current);
      }, 0);
    }, []);

    const undo = useCallback(() => {
      if (usesNativeEditorOverlay && containerRef.current) MarkdownEditorHostCommands.beginKeyboardHandoff(containerRef.current);
      async function runUndo() {
        clearTypingHistoryGroup();
        if (backing.isShared) await backing.flushDrafts();
        else await commitActiveBlock({ updateReactState: true });
        const entry = undoStackRef.current.pop();
        if (!entry) {
          return;
        }

        const redoEntry = await applyHistoryEntry(entry);
        if (redoEntry) {
          redoStackRef.current.push(redoEntry);
        } else {
          undoStackRef.current.push(entry);
        }
        publishCommandState();
      }

      backing.mutate(runUndo).catch(reportAsyncError).finally(releaseHistoryKeyboard);
    }, [applyHistoryEntry, backing, clearTypingHistoryGroup, commitActiveBlock, publishCommandState, releaseHistoryKeyboard, reportAsyncError]);

    const redo = useCallback(() => {
      if (usesNativeEditorOverlay && containerRef.current) MarkdownEditorHostCommands.beginKeyboardHandoff(containerRef.current);
      async function runRedo() {
        clearTypingHistoryGroup();
        if (backing.isShared) await backing.flushDrafts();
        else await commitActiveBlock({ updateReactState: true });
        const entry = redoStackRef.current.pop();
        if (!entry) {
          return;
        }

        const undoEntry = await applyHistoryEntry(entry);
        if (undoEntry) {
          undoStackRef.current.push(undoEntry);
        } else {
          redoStackRef.current.push(entry);
        }
        publishCommandState();
      }

      backing.mutate(runRedo).catch(reportAsyncError).finally(releaseHistoryKeyboard);
    }, [applyHistoryEntry, backing, clearTypingHistoryGroup, commitActiveBlock, publishCommandState, releaseHistoryKeyboard, reportAsyncError]);

    const selectAll = useCallback(() => {
      async function selectDocument() {
        await commitActiveBlock({ updateReactState: true });
        const first = getBlockIdAtIndex(0);
        const last = getBlockIdAtIndex(getBlockCount() - 1);
        if (first && last) {
          setKeyboardBlockSelection({ anchorBlockId: first, focusBlockId: last, selectAllVersion: ++selectAllVersionRef.current });
        }
      }
      selectDocument().catch(reportAsyncError);
    }, [commitActiveBlock, getBlockCount, getBlockIdAtIndex, reportAsyncError, setKeyboardBlockSelection]);

    // Runs in one JS turn, so no typing, Return, focus change or load can interleave between the checks and the write.
    const replaceBlockText = useCallback((generation: number, blockId: string, before: string, after: string) => {
      const state = documentState$.peek();
      if (!adapter.getBlockSync || !adapter.applyTransactionSync) throw new Error("This document can't apply fixes.");
      if (state.status !== "loaded" || generation !== loadVersionRef.current || !backing.canMutateSynchronously) return false;
      const isActive = activeEditor$.blockId.peek() === blockId;
      if (isActive && draftMarkdown$.peek() !== committedMarkdownRef.current) return false;
      const block = adapter.getBlockSync(state.snapshot.documentId, blockId);
      if (block?.markdown !== before) return false;
      if (before === after) return true;
      const keepsStructure = block.type === "paragraph" ? isPlainParagraphEdit(before, after)
        : block.type === "heading" && isHeadingLevelEdit(before, after);
      if (!keepsStructure) throw new Error("This fix could change the document structure.");
      const result = adapter.applyTransactionSync(state.snapshot.documentId, { type: "replaceBlockText", blockId, markdown: after });
      validateTransactionResult(result);
      pushUpdateBlockHistoryEntry({ type: "updateBlockMarkdown", blockId, beforeMarkdown: before, afterMarkdown: after });
      applyTransactionResult(result);
      const nextBlock = result.changedBlocks[0];
      if (isActive && nextBlock) {
        const caret = Math.min(activeInputSelectionRef.current.start, after.length);
        setActiveBlock(nextBlock, caret);
        activeInputRef.current?.setValue(activeInputMarkdownForBlock(nextBlock, after));
        activeInputRef.current?.setSelection(caret, caret);
      }
      markDirty();
      return true;
    }, [adapter, activeEditor$, applyTransactionResult, backing, documentState$, draftMarkdown$, markDirty, pushUpdateBlockHistoryEntry, setActiveBlock, validateTransactionResult]);

    const find = useCallback<MarkdownDocumentCommands["find"]>(async (query, backwards = false, fromStart = false, anchor, preserveFocus = false) => {
      if (!query) return false;
      await commitActiveBlock({ updateReactState: true });
      const count = getBlockCount();
      if (count === 0) return false;
      const previous = findMatchRef.current;
      const sourceByte = typeof anchor === "object" ? anchor.sourceByte : undefined;
      const continuing = sourceByte === undefined && !fromStart && previous?.query === query && getBlockIndexById(previous.blockId) >= 0;
      let firstIndex = continuing ? getBlockIndexById(previous.blockId) : 0;
      if (sourceByte !== undefined) {
        let end = count;
        while (firstIndex < end) {
          const mid = Math.floor((firstIndex + end) / 2);
          const block = await loadBlockAtIndex(getBlockIdAtIndex(mid), mid);
          if (!block) return false;
          if (block.sourceEndByte <= sourceByte) firstIndex = mid + 1;
          else end = mid;
        }
        if (firstIndex === count) return false;
      }
      for (let step = 0; step <= (sourceByte === undefined ? count : 0); step += 1) {
        const index = (firstIndex + (backwards ? -step : step) + count) % count;
        const id = getBlockIdAtIndex(index);
        const block = await loadBlockAtIndex(id, index);
        if (!block) continue;
        const text = block.markdown.toLocaleLowerCase();
        const needle = query.toLocaleLowerCase();
        const from = step === 0 && continuing ? previous.offset + (backwards ? -1 : query.length) : backwards ? text.length : 0;
        const offset = sourceByte !== undefined ? markdownOffsetAtByte(block, sourceByte)
          : anchor === "block" ? text.trimEnd().length - needle.length
          : backwards ? from < 0 ? -1 : text.lastIndexOf(needle, from) : text.indexOf(needle, from);
        if (sourceByte !== undefined && (sourceByte < block.sourceStartByte ||
          block.markdown.slice(offset, offset + query.length).toLocaleLowerCase() !== needle)) return false;
        if (offset < 0) continue;
        if (anchor === "heading" && (block.headingLevel <= 0 ||
          text.trim().replace(/^#{1,6}\s+/, "").replace(/\s+#+$|\n[=-]+$/g, "").trim() !== needle)) continue;
        if (anchor === "block" && (!text.trimEnd().endsWith(needle) ||
          (offset > 0 && !/\s/.test(text[offset - 1])))) continue;
        await prepareBlockIndexForKeyboardFocus(index, backwards ? "up" : "down");
        setNextBlockSelection(null);
        clearTextSelectionAnchor();
        setActiveBlock(block, offset, usesNativeEditorOverlay ? (preserveFocus ? "find" : "nativePointer") : "programmatic");
        scrollBlockIntoView(block);
        if (usesNativeEditorOverlay && containerRef.current) {
          MarkdownEditorHostCommands.setSelectionForMarkdownRange(containerRef.current, block.id, offset, offset + query.length);
        } else {
          activeInputRef.current?.setSelection(offset, offset + query.length);
        }
        findMatchRef.current = { query, blockId: block.id, offset };
        return true;
      }
      return false;
    }, [clearTextSelectionAnchor, commitActiveBlock, getBlockCount, getBlockIdAtIndex, getBlockIndexById,
      loadBlockAtIndex, prepareBlockIndexForKeyboardFocus, scrollBlockIntoView, setActiveBlock, setNextBlockSelection]);

    const getPassageMarkdown = useCallback((blockId: string) => {
      const state = documentState$.peek();
      if (state.status !== "loaded" || getBlockIndexById(blockId) < 0) return undefined;
      const markdown = adapter.getBlockSync?.(state.snapshot.documentId, blockId)?.markdown;
      const drafts = [...backing.views].map(view => view.getDraft()).filter(draft => draft?.blockId === blockId);
      if (drafts.length > 1 && drafts.some(draft => draft?.markdown !== drafts[0]?.markdown)) return undefined;
      return drafts[0]?.markdown ?? markdown;
    }, [adapter, backing, documentState$, getBlockIndexById]);

    const readPassageSource = useCallback(async () => {
      const generation = loadVersionRef.current;
      const revision = currentRevisionRef.current;
      const filename = backing.filename;
      if (documentState$.peek().status !== "loaded" || backing.status$.conflict.peek() === "missing") return null;
      const count = getBlockCount();
      const blocks = await loadBlocksForRange(0, count);
      if (blocks.length !== count || generation !== loadVersionRef.current || revision !== currentRevisionRef.current ||
          filename !== backing.filename || backing.status$.conflict.peek() === "missing") return null;
      const drafts = new Map<string, string>();
      for (const view of backing.views) {
        const draft = view.getDraft();
        if (!draft) continue;
        const previous = drafts.get(draft.blockId);
        if (previous !== undefined && previous !== draft.markdown) return null;
        drafts.set(draft.blockId, draft.markdown);
      }
      const markdown = blocks.map(block => drafts.get(block.id) ?? block.markdown);
      return { blocks, markdown, sourceHash: sha256(JSON.stringify(markdown)) };
    }, [backing, currentRevisionRef, documentState$, getBlockCount, loadBlocksForRange, loadVersionRef]);

    const getPassageDocumentIdentity = useCallback<MarkdownDocumentCommands["getPassageDocumentIdentity"]>(() => (
      documentState$.peek().status === "loaded" && backing.status$.conflict.peek() !== "missing"
        ? { pane: passagePane, generation: loadVersionRef.current, filename: backing.filename }
        : null
    ), [backing, documentState$, loadVersionRef, passagePane]);

    const readPassageDocument = useCallback<MarkdownDocumentCommands["readPassageDocument"]>(async () => {
      const identity = getPassageDocumentIdentity();
      if (!identity) return null;
      const source = await readPassageSource();
      if (!source) return null;
      const { blocks, markdown, sourceHash } = source;
      const findQuote = (blockIndex: number, quote: string) => {
        const text = markdown[blockIndex];
        if (text && uniqueSourceQuoteStart(text, quote) >= 0) return text;
      };
      return {
        identity,
        sourceHash,
        blocks: markdown,
        cite(blockIndex, quote) {
          const markdown = findQuote(blockIndex, quote);
          return markdown ? { pane: identity.pane, generation: identity.generation, blockId: blocks[blockIndex].id, markdown, quote, sourceQuote: true } : null;
        },
        citeSaved(blockIndex, quote) {
          const markdown = findQuote(blockIndex, quote);
          if (!markdown) return null;
          const passage = { sourceQuote: true as const, blockIndex, sourceHash, markdown, quote };
          savedPassageLocations.set(passage, { generation: identity.generation, blockId: blocks[blockIndex].id });
          return passage;
        },
        async isCurrent() {
          const current = await readPassageSource();
          return backing.filename === identity.filename && loadVersionRef.current === identity.generation &&
            current?.sourceHash === sourceHash && blocks.every((block, index) => block.id === current.blocks[index]?.id);
        },
      };
    }, [backing, getPassageDocumentIdentity, loadVersionRef, readPassageSource]);

    const snapshotPassage = useCallback<MarkdownDocumentCommands["snapshotPassage"]>(async (reference) => {
      if (reference.pane !== passagePane || reference.generation !== loadVersionRef.current) return null;
      const filename = backing.filename;
      const source = await readPassageSource();
      if (!source || filename !== backing.filename || reference.generation !== loadVersionRef.current) return null;
      const { blockId, markdown, renderedText, start, end, quote } = reference;
      const blockIndex = source.blocks.findIndex(block => block.id === blockId);
      if (source.markdown[blockIndex] !== markdown || getPassageMarkdown(blockId) !== markdown) return null;
      const passage = { blockIndex, sourceHash: source.sourceHash, markdown, renderedText, start, end, quote };
      savedPassageLocations.set(passage, { generation: reference.generation, blockId });
      let headingIndex = blockIndex;
      while (headingIndex >= 0 && source.blocks[headingIndex].headingLevel <= 0) headingIndex -= 1;
      const heading = source.markdown[headingIndex]?.replace(/^\s{0,3}#{1,6}\s+/, "").trim();
      return heading ? { filename, passage, heading } : { filename, passage };
    }, [backing, getPassageMarkdown, loadVersionRef, passagePane, readPassageSource]);

    const preparePassageEdit = useCallback<MarkdownDocumentCommands["preparePassageEdit"]>(async requested => {
      const identity = getPassageDocumentIdentity();
      const view = viewRef.current;
      const isSameEditor = () => !!identity && !!view && backing.views.has(view) &&
        backing.filename === identity.filename && loadVersionRef.current === identity.generation &&
        backing.status$.conflict.peek() === null;
      const stale = "The original passage changed. Select it again to suggest an edit.";
      if (!identity || !isSameEditor()) throw new Error(stale);
      const passage = "pane" in requested ? requested : requested.passage;
      let blockId: string;
      if ("pane" in requested) {
        if (requested.pane !== identity.pane || requested.generation !== identity.generation) throw new Error(stale);
        blockId = requested.blockId;
      } else {
        if (requested.filename !== identity.filename) throw new Error(stale);
        const location = savedPassageLocations.get(requested.passage);
        if (location?.generation === identity.generation) {
          blockId = location.blockId;
        } else {
          const source = await readPassageSource();
          const index = requested.passage.blockIndex;
          const block = source?.blocks[index];
          if (!block || source?.sourceHash !== requested.passage.sourceHash || source.markdown[index] !== passage.markdown) {
            throw new Error(stale);
          }
          blockId = block.id;
        }
      }
      const { markdown, quote } = passage;
      const sourceQuote = "sourceQuote" in passage;
      const renderedText = sourceQuote ? markdown : passage.renderedText;
      const start = sourceQuote ? uniqueSourceQuoteStart(markdown, quote) : passage.start;
      const end = sourceQuote ? start + quote.length : passage.end;
      const state = documentState$.peek();
      const block = state.status === "loaded" ? adapter.getBlockSync?.(state.snapshot.documentId, blockId) : undefined;
      const isCurrent = () => isSameEditor() && getPassageMarkdown(blockId) === markdown;
      if (!isCurrent() || block?.markdown !== markdown) throw new Error(stale);
      // Source and rendered offsets agree only in a plain paragraph.
      if (!adapter.applyTransactionSync || block.type !== "paragraph" || !plainParagraphText.test(markdown) ||
          markdown.includes("\n") || (renderedText !== markdown && renderedText !== markdown + "\n") ||
          !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > markdown.length ||
          !quote.trim() || !plainParagraphText.test(quote) || markdown.slice(start, end) !== quote) {
        throw new Error("Select plain text within one unformatted paragraph to suggest an edit.");
      }
      const target = { ...identity, blockId, markdown, renderedText, start, end, quote };
      return {
        target,
        isCurrent,
        propose(replacement) {
          if (!isCurrent()) throw new Error(stale);
          const after = markdown.slice(0, start) + replacement + markdown.slice(end);
          if (!replacement.trim() || replacement === quote || !isPlainParagraphEdit(markdown, after)) {
            throw new Error("The suggestion must change the selection and keep the paragraph as plain text.");
          }
          return {
            target,
            replacement,
            apply: () => isCurrent() && replaceBlockText(identity.generation, blockId, markdown, after),
          };
        },
      };
    }, [adapter, backing, documentState$, getPassageDocumentIdentity, getPassageMarkdown, loadVersionRef, readPassageSource, replaceBlockText]);

    const clearPassage = useCallback((previewOnly = false) => {
      const host = containerRef.current;
      const reveal = passageRevealRef.current;
      if (!reveal || (previewOnly && reveal.mode !== "preview")) return;
      passageRevealRef.current = null;
      if (host && usesNativeEditorOverlay) MarkdownEditorHostCommands.showPassage(host, "", false, ++nextPassageRequestId);
    }, []);

    const capturePassage = useCallback<MarkdownDocumentCommands["capturePassage"]>((onCapture) => {
      const host = containerRef.current;
      if (!usesNativeEditorOverlay || !host || !adapter.getBlockSync || documentState$.peek().status !== "loaded") {
        onCapture(null);
        return;
      }
      const requestId = ++nextPassageRequestId;
      passageCaptureRef.current = { requestId, generation: loadVersionRef.current, onCapture };
      MarkdownEditorHostCommands.capturePassage(host, requestId);
    }, [adapter, documentState$, loadVersionRef]);

    const showPassage = useCallback<MarkdownDocumentCommands["showPassage"]>(async (target, mode, onStatus) => {
      const host = containerRef.current;
      const generation = loadVersionRef.current;
      const filename = backing.filename;
      if (!usesNativeEditorOverlay || !host || ("pane" in target
        ? target.pane !== passagePane || target.generation !== generation
        : target.filename !== filename)) {
        onStatus("unavailable");
        return;
      }
      clearPassage();
      const request = { requestId: ++nextPassageRequestId, mode, onStatus };
      passageRevealRef.current = request;
      const isCurrent = () => passageRevealRef.current === request && containerRef.current === host &&
        generation === loadVersionRef.current && filename === backing.filename;
      const passage = "pane" in target ? target : target.passage;
      let blockId: string;
      if ("pane" in target) {
        blockId = target.blockId;
      } else {
        const { passage } = target;
        const location = savedPassageLocations.get(passage);
        if (location?.generation === generation) {
          blockId = location.blockId;
        } else {
          const source = await readPassageSource();
          if (!isCurrent()) return;
          if (backing.status$.conflict.peek() === "missing") {
            onStatus("missing");
            return;
          }
          const block = source?.blocks[passage.blockIndex];
          if (!block || source?.sourceHash !== passage.sourceHash || source.markdown[passage.blockIndex] !== passage.markdown) {
            onStatus(source ? "changed" : "unavailable");
            return;
          }
          blockId = block.id;
          savedPassageLocations.set(passage, { generation, blockId });
        }
      }
      const status = (): MarkdownPassageStatus => {
        if (backing.status$.conflict.peek() === "missing") return "missing";
        const markdown = getPassageMarkdown(blockId);
        if (markdown === undefined) return "missing";
        return markdown === passage.markdown ? "ready" : "changed";
      };
      let currentStatus = status();
      if (currentStatus === "ready" && mode === "jump") {
        const index = getBlockIndexById(blockId);
        await prepareBlockIndexForKeyboardFocus(index, "up");
        if (!isCurrent()) return;
        currentStatus = status();
        if (currentStatus === "ready" && getBlockIndexById(blockId) !== index) currentStatus = "unavailable";
      }
      onStatus(currentStatus);
      if (!isCurrent() || currentStatus !== "ready") return;
      const { markdown } = passage;
      const extent = "sourceQuote" in passage ? { sourceQuote: passage.quote } : {
        renderedText: passage.renderedText, start: passage.start, end: passage.end,
      };
      MarkdownEditorHostCommands.showPassage(host, JSON.stringify({ blockId, markdown, ...extent }), mode === "jump", request.requestId);
    }, [backing, clearPassage, getBlockIndexById, getPassageMarkdown, loadVersionRef, passagePane, prepareBlockIndexForKeyboardFocus, readPassageSource]);

    const handlePassageCapture = useCallback<MarkdownNativeEditorHostProps["onPassageCapture"]>((event) => {
      const { requestId, blockId, markdown, renderedText, start, end } = event.nativeEvent;
      const capture = passageCaptureRef.current;
      if (capture?.requestId !== requestId) return;
      passageCaptureRef.current = null;
      const quote = renderedText.slice(start, end);
      if (capture.generation !== loadVersionRef.current || !blockId ||
          !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > renderedText.length ||
          !quote.trim() || getPassageMarkdown(blockId) !== markdown) {
        capture.onCapture(null);
        return;
      }
      capture.onCapture({ pane: passagePane, generation: capture.generation, blockId, markdown, renderedText, start, end, quote });
    }, [getPassageMarkdown, loadVersionRef, passagePane]);

    const handlePassageUnavailable = useCallback<MarkdownNativeEditorHostProps["onPassageUnavailable"]>((event) => {
      const request = passageRevealRef.current;
      if (request?.requestId === event.nativeEvent.requestId) request.onStatus("unavailable");
    }, []);

    const commands = useMemo<MarkdownDocumentCommands>(
      () => ({
        capturePassage,
        snapshotPassage,
        preparePassageEdit,
        getPassageDocumentIdentity,
        readPassageDocument,
        showPassage,
        clearPassage,
        focus() {
          focusActiveInput();
        },
        insertLink(options) {
          const url = (options?.url ?? "https://").trim();
          if (!url) return;
          if (documentRenderState$.blockSelection.peek()) {
            formatCurrentBlockRange((markdown) => linkSelectedMarkdown(options?.text ?? markdown, url));
            return;
          }
          const selection = activeInputSelectionRef.current;
          const selectionStart = Math.min(selection.start, selection.end);
          const selectionEnd = Math.max(selection.start, selection.end);
          const selectedText = draftMarkdown$.peek().slice(selectionStart, selectionEnd);
          const text = options?.text ?? (selectedText.length > 0 ? selectedText : "Link");
          if (url.length > 0) {
            runActiveInputCommand(() => activeInputRef.current?.insertLink(text, url));
          }
        },
        invalidateLayoutMeasurements() {
          const list = listRef.current;
          if (!list) return;
          const state = list.getState();
          const blockId = getBlockIdAtIndex(state.start);
          const layout = getBlockLayoutFromListState(state, state.start);
          const viewOffset = layout ? layout.y + topOffset - state.scroll : 0;
          list.clearCaches({ mode: "sizes" });
          if (blockId) {
            requestAnimationFrame(() => {
              const index = getBlockIndexById(blockId);
              if (index >= 0) {
                listRef.current?.scrollToIndex({ animated: false, index, viewOffset, viewPosition: 0 }).catch(reportAsyncError);
              }
            });
          }
        },
        insertThematicBreak() {
          formatCurrentBlockRange(thematicBreakMarkdown);
        },
        extendBlockSelectionDown() {
          return extendBlockSelection("down");
        },
        extendBlockSelectionUp() {
          return extendBlockSelection("up");
        },
        focusFirstBlock() {
          focusBoundaryBlock("up");
        },
        focusLastBlock() {
          focusBoundaryBlock("down");
        },
        focusNextBlock() {
          focusAdjacentBlock("down");
        },
        focusPreviousBlock() {
          focusAdjacentBlock("up");
        },
        checkForExternalChanges,
        getCloseState() {
          const view = viewRef.current;
          if (!view) return;
          const { editVersion } = backing;
          const loadVersion = loadVersionRef.current;
          return {
            document: backing,
            view,
            views: backing.views,
            isUnchanged: () => backing.views.has(view) && editVersion === backing.editVersion &&
              loadVersion === loadVersionRef.current && backing.canMutateSynchronously,
          };
        },
        overwrite,
        async renameFile(basename, prepareRename, persistRename, file) {
          const view = viewRef.current;
          if (!view) throw new Error("The document is closed.");
          await backing.renameFile(basename, view, filename, prepareRename, persistRename, file);
        },
        redo,
        reload,
        save,
        saveAs,
        selectAll,
        find,
        commitAndBlurActiveBlock,
        moveActiveBlockDown() {
          moveActiveBlock("down");
        },
        moveActiveBlockUp() {
          moveActiveBlock("up");
        },
        setHeading(level: HeadingLevel) {
          formatCurrentBlockRange((markdown) => setHeadingMarkdown(markdown, level));
        },
        setParagraph() {
          formatCurrentBlockRange(setParagraphMarkdown);
        },
        toggleBold() {
          runActiveInputCommand(() => activeInputRef.current?.toggleBold(), "**");
        },
        toggleBlockquote() {
          formatCurrentBlockRange(toggleBlockquoteMarkdown);
        },
        toggleCodeBlock() {
          formatCurrentBlockRange(toggleCodeBlockMarkdown);
        },
        toggleItalic() {
          runActiveInputCommand(() => activeInputRef.current?.toggleItalic(), "*");
        },
        toggleOrderedList() {
          formatCurrentBlockRange(toggleOrderedListMarkdown);
        },
        toggleSpoiler() {
          runActiveInputCommand(() => activeInputRef.current?.toggleSpoiler(), "||");
        },
        toggleStrikethrough() {
          runActiveInputCommand(() => activeInputRef.current?.toggleStrikethrough(), "~~");
        },
        toggleTaskList() {
          formatCurrentBlockRange(toggleTaskListMarkdown);
        },
        toggleUnderline() {
          runActiveInputCommand(() => activeInputRef.current?.toggleUnderline(), "_");
        },
        toggleUnorderedList() {
          formatCurrentBlockRange(toggleUnorderedListMarkdown);
        },
        undo,
        readBlocks: async () => {
          const result = await backing.mutate(async () => {
            const generation = loadVersionRef.current;
            if (backing.isShared) await backing.flushDrafts();
            else await commitActiveBlock({ updateReactState: true, throwOnError: true });
            const blocks = await loadBlocksForRange(0, getBlockCount());
            if (generation !== loadVersionRef.current) throw new Error("The document changed while it was being read.");
            return { generation, blocks: blocks.map(({ id, markdown, type, headingLevel }) => ({ id, markdown, type, headingLevel })) };
          });
          if (!result) throw new Error("The document changed while it was being read.");
          return result;
        },
        replaceBlockText,
      }),
      [backing,
        capturePassage,
        clearPassage,
        snapshotPassage,
        preparePassageEdit,
        getPassageDocumentIdentity,
        readPassageDocument,
        showPassage,
        commitAndBlurActiveBlock,
        commitActiveBlock,
        filename,
        getBlockCount,
        loadBlocksForRange,
        replaceBlockText,
        getBlockIdAtIndex,
        getBlockIndexById,
        reportAsyncError,
        topOffset,
        extendBlockSelection,
        focusActiveInput,
        focusAdjacentBlock,
        focusBoundaryBlock,
        formatCurrentBlockRange,
        moveActiveBlock,
        checkForExternalChanges,
        overwrite,
        redo,
        reload,
        runActiveInputCommand,
        save,
        saveAs,
        selectAll,
        find,
        undo, draftMarkdown$],
    );

    useImperativeHandle(ref, () => commands, [commands]);
    useImperativeHandle(commandsRef, () => commands, [commands]);

    useEffect(() => {
      if (blockDataSource) {
        return blockDataSource.subscribe(() => {
          if (documentRenderState$.blockSelection.peek()) {
            publishSelectedBlockIds();
            blockDataRevision$.set(blockDataSource.getRevision());
          }
        });
      }
      return undefined;
    }, [blockDataRevision$, blockDataSource, documentRenderState$, publishSelectedBlockIds]);

    useEffect(() => {
      const previousCommentAnchorBlockId = commentAnchorBlockIdRef.current;
      const nextCommentAnchorBlockId = commentAnchor?.blockId ?? null;
      batch(() => {
        if (previousCommentAnchorBlockId && previousCommentAnchorBlockId !== nextCommentAnchorBlockId) {
          setBlockRowCommentAnchor(previousCommentAnchorBlockId, null);
        }
        if (nextCommentAnchorBlockId) {
          setBlockRowCommentAnchor(nextCommentAnchorBlockId, commentAnchor ?? null);
        }
      });
      commentAnchorBlockIdRef.current = nextCommentAnchorBlockId;
    }, [commentAnchor, setBlockRowCommentAnchor]);
    const selectionToolbarAnchorValue = selectionToolbarAnchor === undefined ? null : selectionToolbarAnchor;
    const isSelectionToolbarEnabled = selectionToolbarEnabled ?? selectionToolbarAnchor !== undefined;
    useEffect(() => {
      if (selectionToolbarAnchor !== undefined) {
        selectionAnchor$.set(selectionToolbarAnchorValue);
        onSelectionAnchorChange?.(selectionToolbarAnchorValue);
      }
    }, [onSelectionAnchorChange, selectionAnchor$, selectionToolbarAnchor, selectionToolbarAnchorValue]);
    useEffect(() => {
      return () => {
        selectionAnchor$.set(null);
        onSelectionAnchorChange?.(null);
      };
    }, [onSelectionAnchorChange, selectionAnchor$]);
    const listExtraData = useMemo(
      () => ({
        renderCommentBubble,
        resolvedMarkdownLayout,
        resolvedMarkdownStyle,
      }),
      [renderCommentBubble, resolvedMarkdownLayout, resolvedMarkdownStyle],
    );
    const textSelectionAnchorId = useValue(() => documentRenderState$.blockSelection.get()?.textSelection?.anchor.blockId);
    const textSelectionFocusId = useValue(() => documentRenderState$.blockSelection.get()?.textSelection?.focus.blockId);
    const alwaysRenderActiveBlock = useMemo(
      () => {
        const keys = new Set<string>();
        if (activeBlockId) keys.add(activeBlockId);
        if (textSelectionAnchorId) keys.add(textSelectionAnchorId);
        if (textSelectionFocusId) keys.add(textSelectionFocusId);
        return keys.size ? { keys: [...keys] } : undefined;
      },
      [activeBlockId, textSelectionAnchorId, textSelectionFocusId],
    );
    const contentStyle = useMemo(
      () => [
        styles.contentContainer,
        {
          paddingHorizontal: horizontalPadding,
          paddingTop: renderScrollHeader ? 0 : resolvedContentVerticalPadding,
          paddingBottom: resolvedContentVerticalPadding,
        },
        contentContainerStyle,
      ],
      [contentContainerStyle, horizontalPadding, renderScrollHeader, resolvedContentVerticalPadding],
    );
    const blockSelectionOverlayStyle = useMemo(
      () => [styles.blockSelectionOverlay, { backgroundColor: resolveSelectionColor(theme?.selectionColor) }],
      [theme?.selectionColor],
    );
    const scrollHeaderContent = useMemo(() => renderScrollHeader ? (
      <View onLayout={(e: LayoutChangeEvent) => setScrollHeaderHeight(e.nativeEvent.layout.height)}>
        {renderScrollHeader()}
      </View>
    ) : null, [renderScrollHeader]);
    const handleTaskListItemPress = useCallback(async (blockId: string, taskIndex: number, checked: boolean) => backing.mutate(async () => {
      if (!adapter.applyTransaction) return;
      try {
        if (backing.isShared) await backing.flushDrafts();
        else await commitActiveBlock({ updateReactState: true, throwOnError: true });
        const state = documentState$.peek();
        if (state.status !== "loaded") return;
        const block = await loadBlockAtIndex(blockId, getBlockIndexById(blockId));
        if (!block) return;
        let index = 0;
        const markdown = block.markdown.replace(/^([ \t]*[-*+][ \t]+\[)[ xX](\])/gm, (match, prefix, suffix) => (
          index++ === taskIndex ? `${prefix}${checked ? "x" : " "}${suffix}` : match
        ));
        if (markdown === block.markdown) return;
        const result = await adapter.applyTransaction(state.snapshot.documentId, {
          type: "updateBlockMarkdown",
          blockId,
          markdown,
        });
        validateTransactionResult(result);
        pushUpdateBlockHistoryEntry({
          type: "updateBlockMarkdown",
          blockId,
          beforeMarkdown: block.markdown,
          afterMarkdown: markdown,
        });
        applyTransactionResult(result);
        markDirty();
      } catch (error) {
        reportAsyncError(error);
      }
    }), [adapter, backing, applyTransactionResult, commitActiveBlock, documentState$, getBlockIndexById, loadBlockAtIndex, markDirty, reportAsyncError, pushUpdateBlockHistoryEntry, validateTransactionResult]);
    const handleQuestionAnswer = useCallback(async (id: string, answer: QuestionAnswer) => {
      const apply = adapter.applyTransaction?.bind(adapter);
      if (!apply) throw new Error("This document is read-only.");
      const filename = backing.filename;
      let generation = loadVersionRef.current;
      for (let attempt = 0; attempt < 2; attempt++) {
        const updated = await backing.mutate(async () => {
          if (backing.isShared) await backing.flushDrafts();
          else await commitActiveBlock({ updateReactState: true, throwOnError: true });
          const state = documentState$.peek();
          if (state.status !== "loaded" || generation !== loadVersionRef.current || filename !== backing.filename) {
            throw new Error("The document changed while answering. Try again.");
          }
          const { documentId, blockCount } = state.snapshot;
          const revision = currentRevisionRef.current;
          const editVersion = backing.editVersion;
          const wasDirty = backing.status$.dirty.peek();
          const hasNewEdits = () => currentRevisionRef.current !== revision ||
            backing.editVersion !== editVersion || [...backing.views].some(view => view.getDraft());
          const status = await adapter.getFileStatus?.(documentId);
          if (status === "missing") throw new Error("The document is missing on disk.");
          if (status === "changed") {
            if (wasDirty || hasNewEdits() || attempt > 0) {
              throw new Error("The file changed on disk. Resolve the conflict before answering.");
            }
            return { needsReload: true as const, editVersion };
          }
          let match: MarkdownBlockSnapshot | undefined;
          for (let start = 0; start < blockCount; start += hydrateChunkSize) {
            const blocks = await adapter.getBlocks(documentId, start, hydrateChunkSize);
            for (const block of blocks) {
              if (block.type !== "codeBlock") continue;
              for (const fence of questionFences(block.markdown)) {
                if (getQuestionId(fence.body) !== id) continue;
                if (match) throw new Error(`Question id must be unique: ${id}`);
                match = block;
              }
            }
          }
          if (!match) throw new Error(`Question not found: ${id}`);
          if (generation !== loadVersionRef.current || filename !== backing.filename || hasNewEdits()) {
            throw new Error("The document was edited while answering. Try again.");
          }
          const { id: blockId, markdown: beforeMarkdown } = match;
          const markdown = writeQuestionAnswer(beforeMarkdown, id, answer);
          const result = await apply(documentId, { type: "updateBlockMarkdown", blockId, markdown });
          if (generation !== loadVersionRef.current) throw new Error("The document changed while answering. Try again.");
          validateTransactionResult(result);
          pushUpdateBlockHistoryEntry({ type: "updateBlockMarkdown", blockId, beforeMarkdown, afterMarkdown: markdown });
          applyTransactionResult(result);
          markDirty();
          return { needsReload: false as const, wasDirty, editVersion: backing.editVersion };
        });
        if (!updated) throw new Error("The document changed while answering. Try again.");
        if (!updated.needsReload) {
          try {
            await backing.save();
            if (generation !== loadVersionRef.current || filename !== backing.filename) {
              throw new Error("The document changed while answering. Try again.");
            }
            return;
          } catch (error) {
            if (attempt > 0 || updated.wasDirty || !isMarkdownFileConflictError(error) ||
              backing.status$.conflict.peek() !== "changed") throw error;
          }
        }
        await backing.reloadForQuestion(filename, generation, updated.editVersion);
        generation = loadVersionRef.current;
      }
    }, [adapter, backing, applyTransactionResult, commitActiveBlock, currentRevisionRef, documentState$, loadVersionRef, markDirty, pushUpdateBlockHistoryEntry, validateTransactionResult]);

    const handleEditorReady = useCallback((blockId: string) => {
      const pending = pendingVerticalNavigationSelectionRef.current;
      const input = activeInputRef.current;
      if (pending?.blockId === blockId && activeEditor$.blockId.peek() === blockId && input) {
        pendingVerticalNavigationSelectionRef.current = null;
        input.setSelectionForVerticalNavigation(pending.direction, pending.preferredX);
      }
      const host = containerRef.current;
      if (usesNativeEditorOverlay && host) MarkdownEditorHostCommands.completeKeyboardHandoff(host, blockId);
    }, [activeEditor$]);
    const renderMarkdownBlockRow = useCallback(
      (props: LegendListDataSourceRenderItemProps<string>) => props.item ? (
        <MarkdownBlockRow
          {...props}
          item={props.item}
          columnStyle={columnStyle}
          onInitialMount={initialRowsPending.current && props.index < initialRows ? finishInitialRows : undefined}
          activeInputRef={activeInputRef}
          documentRenderState$={documentRenderState$}
          getBlockIdAtIndex={getBlockIdAtIndex}
          getBlockMetadata={getBlockAtIndexForRender}
          markdownLayout={resolvedMarkdownLayout}
          markdownStyle={resolvedMarkdownStyle}
          md4cFlags={md4cFlags}
          onActivate={activateBlock}
          onSelect={selectRichBlock}
          onImagePress={setViewerImage}
          onLinkPress={handleLinkPress}
          onTaskListItemPress={handleTaskListItemPress}
          onQuestionAnswer={adapter.applyTransaction ? handleQuestionAnswer : undefined}
          getQuestionError={getQuestionError}
          onEditorReady={handleEditorReady}
          onBlurRef={handleEditorBlurRef}
          onChangeMarkdownRef={handleChangeMarkdownRef}
          onChangeSelectionRef={handleChangeSelectionRef}
          onSelectionDragOutsideRef={handleSelectionDragOutsideRef}
          onVerticalNavigationOutsideRef={handleVerticalNavigationOutsideRef}
          renderCommentBubble={renderCommentBubble}
          selectionOverlayStyle={blockSelectionOverlayStyle}
        />
      ) : null,
      [
        activateBlock,
        columnStyle,
        selectRichBlock,
        handleEditorReady,
        handleTaskListItemPress,
        handleQuestionAnswer,
        getQuestionError,
        handleLinkPress,
        documentRenderState$,
        getBlockIdAtIndex,
        getBlockAtIndexForRender,
        initialRows,
        finishInitialRows,
        handleEditorBlurRef,
        handleChangeMarkdownRef,
        handleChangeSelectionRef,
        handleSelectionDragOutsideRef,
        handleVerticalNavigationOutsideRef,
        renderCommentBubble,
        resolvedMarkdownLayout,
        resolvedMarkdownStyle,
        md4cFlags,
        blockSelectionOverlayStyle,
      ],
    );
    const selectionToolbarAnchorPublisherProps = useMemo<MarkdownBlockSelectionAnchorPublisherProps>(() => ({
      dataRevision$: blockDataRevision$,
      documentRenderState$,
      enabled: selectionToolbarAnchor === undefined && hasBlockSelection,
      getBlockIdAtIndex,
      getBlockIndexById,
      inactiveOverlayWidth$,
      listRef,
      onSelectionAnchorChangeRef,
      resolvedContentHorizontalPadding,
      resolvedContentVerticalPadding: topOffset,
      selectionAnchor$,
    }), [
      blockDataRevision$,
      hasBlockSelection,
      documentRenderState$,
      getBlockIdAtIndex,
      getBlockIndexById,
      inactiveOverlayWidth$,
      listRef,
      onSelectionAnchorChangeRef,
      resolvedContentHorizontalPadding,
      topOffset,
      selectionAnchor$,
      selectionToolbarAnchor,
    ]);
    const selectionToolbarFooter = useMemo(() => (
      <MarkdownSelectionToolbarFooter
        anchorPublisherProps={selectionToolbarAnchorPublisherProps}
        enabled={isSelectionToolbarEnabled}
        renderSelectionToolbar={renderSelectionToolbar}
        selectionAnchor$={selectionAnchor$}
      />
    ), [isSelectionToolbarEnabled, renderSelectionToolbar, selectionAnchor$, selectionToolbarAnchorPublisherProps]);
    const handleListLoad = useCallback(() => {
      const snapshot = loadedSnapshotRef.current;
      if (!adapter.getBlockIds && snapshot) {
        hydrateRemainingBlocks(snapshot, loadVersionRef.current);
      }
    }, [adapter, hydrateRemainingBlocks]);
    const applyNativeEditorFrame = useCallback((frame: NativeEditorFramePayload, source: "begin" | "change") => {
      const { blockId, height, rowHeight, width, x, y } = frame;
      const blockIndex = getBlockIndexById(blockId);
      const blockMetadata = blockIndex >= 0 ? getBlockAtIndexForRender(blockId, blockIndex) : undefined;
      const block = blockMetadata && !isMarkdownBlockSnapshot(blockMetadata) && frame.markdown !== undefined
        ? {
          ...blockMetadata,
          markdown: frame.markdown,
        }
        : blockMetadata;
      if (!block) {
        return undefined;
      }

      if (source === "change" && activeEditor$.blockId.peek() && activeEditor$.blockId.peek() !== blockId) {
        return undefined;
      }

      nativeEditingBlockIdRef.current = blockId;
      const nextOverlayFrame = {
        height,
        left: x,
        rowHeight,
        top: y,
        width,
      };
      overlayFrameRef.current = nextOverlayFrame;
      overlayFrameBlockIdRef.current = blockId;
      if (pendingInitialEditorFrameRef.current?.blockId === blockId) {
        pendingInitialEditorFrameRef.current = undefined;
      }
      const activeRenderState$ = documentRenderState$.activeBlocksById.get(blockId);
      const activeRenderState = activeRenderState$.peek();
      if (activeRenderState) {
        activeRenderState$.set({
          ...activeRenderState,
          editorFrame: nextOverlayFrame,
        });
      }

      return block;
    }, [documentRenderState$, getBlockAtIndexForRender, getBlockIndexById, activeEditor$]);
    const handleNativeBeginEditing = useCallback(
      (event: NativeEditorFrameEvent) => {
        const block = applyNativeEditorFrame(event.nativeEvent, "begin");
        if (block) {
          if (activeEditor$.blockId.peek() !== block.id) activateAfterDraft(() => {
            const documentState = documentState$.peek();
            if (getBlockIndexById(block.id) < 0) return;
            blockSelectionGestureRef.current = null;
            setNextBlockSelection(null);
            clearTextSelectionAnchor();
            activeEditor$.blockId.set(block.id);
            nativeEditingBlockIdRef.current = block.id;
            setActiveActivationMode("nativePointer");
            setActiveSelection(0);
            setActiveBlockId(block.id);
            const latestBlock = backing.isShared && documentState.status === "loaded"
              ? adapter.getBlockSync?.(documentState.snapshot.documentId, block.id) ?? block : block;
            if (isMarkdownBlockSnapshot(latestBlock)) {
              setActiveBlock(latestBlock, 0, "nativePointer");
            } else if (documentState.status === "loaded") {
              const documentId = documentState.snapshot.documentId;
              adapter.getBlock(documentId, block.id)
                .then((nextBlock) => {
                  if (activeEditor$.blockId.peek() === nextBlock.id) {
                    setActiveBlock(nextBlock, 0, "nativePointer");
                  }
                })
                .catch(reportAsyncError);
            }
          });
        }
      },
      [activateAfterDraft, adapter, backing,
        applyNativeEditorFrame,
        clearTextSelectionAnchor,
        documentState$,
        getBlockIndexById,
        reportAsyncError,
        setActiveActivationMode,
        setActiveBlock,
        setNextBlockSelection, activeEditor$, setActiveSelection, setActiveBlockId],
    );
    const handleNativeEditorFrameChange = useCallback(
      (event: NativeEditorFrameEvent) => {
        applyNativeEditorFrame(event.nativeEvent, "change");
      },
      [applyNativeEditorFrame],
    );

    function handleNativeTextSelectionChange(event: Parameters<MarkdownNativeEditorHostProps["onTextSelectionChange"]>[0]) {
      const { json, dragging, revision, clearedSelectAllVersion } = event.nativeEvent;
      if (revision < documentRenderState$.nativeTextSelectionRevision.peek()) return;
      if (!json) {
        const selection = documentRenderState$.blockSelection.peek();
        if (selection?.selectAllVersion && selection.selectAllVersion !== clearedSelectAllVersion) {
          documentRenderState$.nativeTextSelectionRevision.set(revision);
          return;
        }
        setNextBlockSelection(null, revision);
        return;
      }
      const textSelection = JSON.parse(json) as MarkdownTextSelection;
      if (getBlockIndexById(textSelection.anchor.blockId) < 0 || getBlockIndexById(textSelection.focus.blockId) < 0) return;
      pendingVerticalNavigationSelectionRef.current = null;
      setNextBlockSelection({
        anchorBlockId: textSelection.anchor.blockId,
        focusBlockId: textSelection.focus.blockId,
        textSelection,
      }, revision);
      clearTextSelectionAnchor();
      if (!dragging && containerRef.current) MarkdownEditorHostCommands.focusTextSelection(containerRef.current, revision);
    }

    function handleNativeTextSelectionReveal(event: { nativeEvent: { index: number; upwards: boolean } }) {
      const { index, upwards } = event.nativeEvent;
      if (index >= 0 && index < getBlockCount()) {
        prepareBlockIndexForKeyboardFocus(index, upwards ? "up" : "down").catch(reportAsyncError);
      }
    }

    function handleNativeTextSelectionVerticalCollapse(event: { nativeEvent: { blockId: string; upwards: boolean; preferredX: number } }) {
      const { blockId, upwards, preferredX } = event.nativeEvent;
      const selection = documentRenderState$.blockSelection.peek();
      if (!selection?.textSelection || selection.anchorBlockId === selection.focusBlockId) return;
      if (blockId !== selection.anchorBlockId && blockId !== selection.focusBlockId) return;
      focusAdjacentBlock(upwards ? "up" : "down", {
        collapseFrom: { blockId, selection },
        preferredX: Number.isFinite(preferredX) && preferredX >= 0 ? preferredX : undefined,
      });
    }

    function handleNativeTextSelectionAction(event: { nativeEvent: { action: string; text: string } }) {
      const { action, text } = event.nativeEvent;
      const selection = documentRenderState$.blockSelection.peek();
      if (action === "copySelectAll") {
        const host = containerRef.current;
        if (!selection?.selectAllVersion || selection.selectAllVersion !== Number(text) || !host) return;
        const version = selection.selectAllVersion;
        loadSelectedBlockMarkdown(selection).then((selected) => {
          if (selected && documentRenderState$.blockSelection.peek() === selection && containerRef.current === host) {
            MarkdownEditorHostCommands.writeSelectAllClipboard(host, version, selected.markdown);
          }
        }).catch(reportAsyncError);
        return;
      }
      if (!selection?.textSelection) return;
      if (action === "clear") {
        setNextBlockSelection(null);
        activeInputRef.current?.focus();
      } else if (action === "delete" || action === "v") {
        replaceBlockSelection(action === "v" ? text : "").catch(reportAsyncError);
      } else if (action === "c" || action === "x") {
        loadSelectedBlockMarkdown(selection).then(async (selected) => {
          if (!selected || documentRenderState$.blockSelection.peek() !== selection) return;
          if (containerRef.current) MarkdownEditorHostCommands.writeSelectionClipboard(containerRef.current, selected.markdown);
          if (action === "x") await replaceBlockSelection("");
        }).catch(reportAsyncError);
      }
    }

    if (documentStatus === "error") {
      return (
        <View style={[styles.container, theme?.backgroundColor ? { backgroundColor: theme.backgroundColor } : null, style]}>
          <Text style={[styles.errorText, theme?.errorColor ? { color: theme.errorColor } : null]}>
            {documentError}
          </Text>
        </View>
      );
    }

    if (documentStatus === "loading" || !blockDataSource) {
      return (
        <View style={[styles.container, styles.centered, theme?.backgroundColor ? { backgroundColor: theme.backgroundColor } : null, style]}>
          {hasLoadedDocumentRef.current ? null : (
            <Text style={[styles.statusText, theme?.mutedForegroundColor ? { color: theme.mutedForegroundColor } : null]}>
              Loading document...
            </Text>
          )}
        </View>
      );
    }

    const documentContent = (
      <>
        <MarkdownImageViewer image={viewerImage} onClose={() => setViewerImage(null)} />
        <MarkdownBlockSelectionInput
          inputRef={blockSelectionInputRef}
          inputText$={blockSelectionInputText$}
          selection$={documentRenderState$.blockSelection}
          onKeyDown={handleBlockSelectionKeyDown}
          onChangeText={handleBlockSelectionInputChange}
          onKeyPress={handleBlockSelectionKeyPress}
        />
        <LegendList
          synchronous={synchronousScroll}
          ref={listRef}
          alwaysRender={alwaysRenderActiveBlock}
          contentContainerStyle={contentStyle}
          dataSource={blockDataSource}
          estimatedItemSize={estimatedItemSize}
          estimatedListSize={estimatedListSize}
          extraData={listExtraData}
          getItemType={getMarkdownBlockItemType}
          ListHeaderComponent={scrollHeaderContent}
          ListHeaderComponentStyle={columnStyle}
          estimatedHeaderSize={renderScrollHeader ? 60 : undefined}
          ListFooterComponent={selectionToolbarFooter}
          ListFooterComponentStyle={styles.selectionToolbarFooter}
          onLoad={handleListLoad}
          onScroll={event => { if (event.nativeEvent.contentOffset.y > 0) finishInitialRows(); }}
          recycleItems
          renderItem={renderMarkdownBlockRow}
          showImmediately={!!estimatedListSize && estimatedListSize.width > 0 && estimatedListSize.height > 0}
          style={styles.list}
        />
      </>
    );
    const containerStyle = [styles.container, theme?.backgroundColor ? { backgroundColor: theme.backgroundColor } : null, style];

    if (usesNativeEditorOverlay) {
      return (
        <ObservableMarkdownNativeEditorHost
          activeBlockId$={activeEditor$.blockId}
          draftMarkdown$={draftMarkdown$}
          documentRenderState$={documentRenderState$}
          containerRef={containerRef}
          markdownLayoutConfigJson={nativeMarkdownLayoutConfigJson}
          onPassageCapture={handlePassageCapture}
          onPassageUnavailable={handlePassageUnavailable}
          onTextSelectionChange={handleNativeTextSelectionChange}
          onTextSelectionReveal={handleNativeTextSelectionReveal}
          onTextSelectionVerticalCollapse={handleNativeTextSelectionVerticalCollapse}
          onTextSelectionAction={handleNativeTextSelectionAction}
          onBeginEditing={handleNativeBeginEditing}
          onBackspaceAtStart={handleNativeBackspaceAtStart}
          onDeleteAtEnd={handleNativeDeleteAtEnd}
          onEnterPressed={handleNativeEnterPressed}
          onPasteMarkdown={handleNativePasteMarkdown}
          onActiveBlockSynchronized={handlePeerBlockSynchronized}
          onEditorFrameChange={handleNativeEditorFrameChange}
          onLayout={measureContainerWindowLayout}
          style={containerStyle}
        >
          {documentContent}
        </ObservableMarkdownNativeEditorHost>
      );
    }

    return (
      <View
        ref={containerRef}
        onLayout={measureContainerWindowLayout}
        style={containerStyle}
      >
        {documentContent}
      </View>
    );
  },
);

MarkdownDocument.displayName = "MarkdownDocument";

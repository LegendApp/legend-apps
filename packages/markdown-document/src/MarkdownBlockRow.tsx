import type { LegendListDataSourceRenderItemProps } from "@legendapp/list/react-native";
import type { Observable } from "@legendapp/state";
import { useObservable, useValue } from "@legendapp/state/react";
import { MarkdownBlockActivationView, MarkdownBlockRenderer, parseRichBlock } from "@legend-apps/markdown-block-editor";
import { memo, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import {
  EnrichedMarkdownText,
  EnrichedMarkdownTextInput,
  type EnrichedMarkdownTextInputInstance,
  type ImagePressEvent,
} from "react-native-enriched-markdown";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { markdownDocumentStyles as styles } from "./MarkdownDocument.styles";
import { usesNativeEditorOverlay } from "./constants";
import type {
  ActiveBlockRenderState,
  ChangeMarkdownHandler,
  ChangeSelectionHandler,
  MarkdownDocumentRenderState,
  SelectionDragOutsideHandler,
  VerticalNavigationOutsideHandler,
} from "./internalTypes";
import {
  blockRowSpacingStyle,
  editableTextStyleForBlock,
  emptyParagraphPlaceholderStyle,
  estimateMarkdownEditorHeight,
  estimateMarkdownSelection,
  getHeadingLevel,
  inputStyleFromMarkdownStyle,
  normalizeSelectionDragOutsideEvent,
} from "./markdownLayout";
import type { MarkdownBlockMetadata, MarkdownBlockSnapshot, MarkdownDocumentLayout, MarkdownDocumentProps, MarkdownSelectionAnchor } from "./types";
import { useLatestRef } from "./useLatestRef";

function isMarkdownBlockSnapshot(block: MarkdownBlockMetadata): block is MarkdownBlockSnapshot {
  return typeof (block as Partial<MarkdownBlockSnapshot>).markdown === "string";
}

export const MarkdownEditorInput = memo(
  function MarkdownEditorInput({
    activeInputRef,
    block,
    initialMarkdown,
    initialSelection,
    markdownStyle,
    onEditorReady,
    onBlurRef,
    onChangeMarkdownRef,
    onChangeSelectionRef,
    onSelectionDragOutsideRef,
    onVerticalNavigationOutsideRef,
    rowWidth$,
  }: {
    activeInputRef: RefObject<EnrichedMarkdownTextInputInstance | null>;
    block: MarkdownBlockSnapshot;
    initialMarkdown: string;
    initialSelection: number;
    markdownStyle: NonNullable<MarkdownDocumentProps["markdownStyle"]>;
    onEditorReady?: (blockId: string) => void;
    onBlurRef: RefObject<(blockId: string) => void>;
    onChangeMarkdownRef: RefObject<ChangeMarkdownHandler>;
    onChangeSelectionRef: RefObject<ChangeSelectionHandler>;
    onSelectionDragOutsideRef: RefObject<SelectionDragOutsideHandler>;
    onVerticalNavigationOutsideRef: RefObject<VerticalNavigationOutsideHandler>;
    rowWidth$: Observable<number>;
  }) {
    const rowWidth = useValue(rowWidth$);
    const initialSelectionRef = useLatestRef(initialSelection);

    useEffect(() => {
      const timeout = setTimeout(() => {
        activeInputRef.current?.focus();
        const selection = initialSelectionRef.current;
        activeInputRef.current?.setSelection(selection, selection);
        onEditorReady?.(block.id);
      }, 0);

      return () => clearTimeout(timeout);
    }, [activeInputRef, block.id, initialSelectionRef, onEditorReady]);

    return (
      <EnrichedMarkdownTextInput
        ref={activeInputRef}
        autoFocus
        defaultValue={initialMarkdown}
        markdownShortcuts
        markdownStyle={inputStyleFromMarkdownStyle(markdownStyle)}
        multiline
        onBlur={() => onBlurRef.current(block.id)}
        onChangeMarkdown={(markdown) => onChangeMarkdownRef.current(block, markdown)}
        onChangeSelection={(selection) => onChangeSelectionRef.current(selection)}
        onSelectionDragOutside={(event) => onSelectionDragOutsideRef.current(block.id, normalizeSelectionDragOutsideEvent(event))}
        onVerticalNavigationOutside={(event) => onVerticalNavigationOutsideRef.current(block.id, event)}
        scrollEnabled={false}
        style={StyleSheet.flatten([
          editableTextStyleForBlock(block, markdownStyle),
          { minHeight: estimateMarkdownEditorHeight(initialMarkdown, rowWidth) },
        ])}
      />
    );
  },
  (previousProps, nextProps) =>
    previousProps.activeInputRef === nextProps.activeInputRef &&
    previousProps.block.id === nextProps.block.id &&
    previousProps.block.type === nextProps.block.type &&
    previousProps.block.headingLevel === nextProps.block.headingLevel &&
    previousProps.initialMarkdown === nextProps.initialMarkdown &&
    previousProps.initialSelection === nextProps.initialSelection &&
    previousProps.markdownStyle === nextProps.markdownStyle &&
    previousProps.onEditorReady === nextProps.onEditorReady &&
    previousProps.onBlurRef === nextProps.onBlurRef &&
    previousProps.onChangeMarkdownRef === nextProps.onChangeMarkdownRef &&
    previousProps.onChangeSelectionRef === nextProps.onChangeSelectionRef &&
    previousProps.onSelectionDragOutsideRef === nextProps.onSelectionDragOutsideRef &&
    previousProps.onVerticalNavigationOutsideRef === nextProps.onVerticalNavigationOutsideRef &&
    previousProps.rowWidth$ === nextProps.rowWidth$,
);

export const MarkdownRowEditorInput = memo(
  function MarkdownRowEditorInput({
    block,
    activeInputRef,
    activationMode,
    initialSelection,
    markdownStyle,
    onEditorReady,
    onBlurRef,
    onChangeMarkdownRef,
    onChangeSelectionRef,
    onSelectionDragOutsideRef,
    onVerticalNavigationOutsideRef,
    style,
  }: {
    block: MarkdownBlockSnapshot;
    activeInputRef: RefObject<EnrichedMarkdownTextInputInstance | null>;
    activationMode: ActiveBlockRenderState["activationMode"];
    initialSelection: number;
    markdownStyle: NonNullable<MarkdownDocumentProps["markdownStyle"]>;
    onEditorReady?: (blockId: string) => void;
    onBlurRef: RefObject<(blockId: string) => void>;
    onChangeMarkdownRef: RefObject<ChangeMarkdownHandler>;
    onChangeSelectionRef: RefObject<ChangeSelectionHandler>;
    onSelectionDragOutsideRef: RefObject<SelectionDragOutsideHandler>;
    onVerticalNavigationOutsideRef: RefObject<VerticalNavigationOutsideHandler>;
    style?: StyleProp<TextStyle>;
  }) {
    const blockRef = useLatestRef(block);
    const initialSelectionRef = useLatestRef(initialSelection);

    useEffect(() => {
      const applyInitialSelection = () => {
        const input = activeInputRef.current;
        const selection = initialSelectionRef.current;
        if (activationMode !== "find") input?.focus();
        if (activationMode === "programmatic") {
          input?.setSelection(selection, selection);
        }
      };
      applyInitialSelection();
      const timeout = setTimeout(() => {
        applyInitialSelection();
        onEditorReady?.(block.id);
      }, 0);

      return () => clearTimeout(timeout);
    }, [activationMode, activeInputRef, block.id, initialSelectionRef, onEditorReady]);

    return (
      <EnrichedMarkdownTextInput
        ref={activeInputRef}
        autoFocus={activationMode !== "find"}
        defaultValue={block.markdown}
        markdownShortcuts
        markdownStyle={inputStyleFromMarkdownStyle(markdownStyle)}
        multiline
        onBlur={() => onBlurRef.current(blockRef.current.id)}
        onChangeMarkdown={(markdown) => onChangeMarkdownRef.current(blockRef.current, markdown)}
        onChangeSelection={(selection) => onChangeSelectionRef.current(selection)}
        onSelectionDragOutside={(event) => {
          onSelectionDragOutsideRef.current(blockRef.current.id, normalizeSelectionDragOutsideEvent(event));
        }}
        onVerticalNavigationOutside={(event) => {
          onVerticalNavigationOutsideRef.current(blockRef.current.id, event);
        }}
        scrollEnabled={false}
        style={StyleSheet.flatten([
          styles.editorInputShell,
          ...editableTextStyleForBlock(block, markdownStyle),
          ...(Array.isArray(style) ? style : [style]),
        ])}
      />
    );
  },
  (previousProps, nextProps) =>
    previousProps.block.id === nextProps.block.id &&
    previousProps.block.markdown === nextProps.block.markdown &&
    previousProps.block.type === nextProps.block.type &&
    previousProps.block.headingLevel === nextProps.block.headingLevel &&
    previousProps.activationMode === nextProps.activationMode &&
    previousProps.activeInputRef === nextProps.activeInputRef &&
    previousProps.initialSelection === nextProps.initialSelection &&
    previousProps.markdownStyle === nextProps.markdownStyle &&
    previousProps.onEditorReady === nextProps.onEditorReady &&
    previousProps.onBlurRef === nextProps.onBlurRef &&
    previousProps.onChangeMarkdownRef === nextProps.onChangeMarkdownRef &&
    previousProps.onChangeSelectionRef === nextProps.onChangeSelectionRef &&
    previousProps.onSelectionDragOutsideRef === nextProps.onSelectionDragOutsideRef &&
    previousProps.onVerticalNavigationOutsideRef === nextProps.onVerticalNavigationOutsideRef &&
    previousProps.style === nextProps.style,
);

function HeadingEditMarker({
  block,
  markdownStyle,
  top,
}: {
  block: MarkdownBlockMetadata | undefined;
  markdownStyle: NonNullable<MarkdownDocumentProps["markdownStyle"]>;
  top: number;
}) {
  const headingLevel = block ? getHeadingLevel(block) : undefined;
  const headingStyle = headingLevel === 1
    ? markdownStyle.h1
    : headingLevel === 2
      ? markdownStyle.h2
      : headingLevel === 3
        ? markdownStyle.h3
        : headingLevel === 4
          ? markdownStyle.h4
          : headingLevel === 5
            ? markdownStyle.h5
            : markdownStyle.h6;
  const fontSize = typeof headingStyle?.fontSize === "number" ? headingStyle.fontSize : 24;
  const lineHeight = typeof headingStyle?.lineHeight === "number" ? headingStyle.lineHeight : Math.ceil(fontSize * 1.25);
  const color = headingStyle?.color ?? markdownStyle.paragraph?.color ?? "#6b7280";
  const opacity = headingLevel ? 1 : 0;

  return (
    <View
      pointerEvents="none"
      style={[styles.headingEditMarker, { height: lineHeight, opacity, top }]}
      testID="markdown-heading-edit-marker"
    >
      <Text style={[styles.headingEditMarkerText, { color, fontSize: Math.max(16, Math.round(fontSize * 0.72)), lineHeight }]}>
        H
      </Text>
      <Text style={[styles.headingEditMarkerLevel, { color, fontSize: Math.max(9, Math.round(fontSize * 0.42)), lineHeight }]}>
        {headingLevel ?? ""}
      </Text>
    </View>
  );
}

export const MarkdownBlockRow = memo(function MarkdownBlockRow({
  activeInputRef,
  columnStyle,
  getBlockIdAtIndex,
  getBlockMetadata,
  onActivate,
  onSelect,
  onImagePress,
  onLinkPress,
  onTaskListItemPress,
  onQuestionAnswer,
  getQuestionError,
  onEditorReady,
  onBlurRef,
  onChangeMarkdownRef,
  onChangeSelectionRef,
  onSelectionDragOutsideRef,
  onVerticalNavigationOutsideRef,
  documentRenderState$,
  markdownLayout,
  markdownStyle,
  md4cFlags,
  renderCommentBubble,
  selectionOverlayStyle,
  onInitialMount,
  item: blockId,
  index: itemIndex,
}: Omit<LegendListDataSourceRenderItemProps<string>, "item"> & {
  item: string;
  columnStyle: ViewStyle;
  onInitialMount?: () => void;
  activeInputRef: RefObject<EnrichedMarkdownTextInputInstance | null>;
  getBlockIdAtIndex: (index: number) => string | undefined;
  getBlockMetadata: (blockId: string, index: number) => MarkdownBlockMetadata | undefined;
  documentRenderState$: Observable<MarkdownDocumentRenderState>;
  markdownLayout: MarkdownDocumentLayout;
  markdownStyle: NonNullable<MarkdownDocumentProps["markdownStyle"]>;
  md4cFlags: MarkdownDocumentProps["md4cFlags"];
  onActivate: (block: MarkdownBlockSnapshot, selection: number) => void;
  onSelect: (blockId: string) => void;
  onImagePress: (image: ImagePressEvent) => void;
  onLinkPress: (url: string) => void;
  onTaskListItemPress: (blockId: string, index: number, checked: boolean) => void;
  onQuestionAnswer?: (id: string, answer: string | string[]) => Promise<void>;
  getQuestionError?: (id: string) => string | undefined;
  onEditorReady?: (blockId: string) => void;
  onBlurRef: RefObject<(blockId: string) => void>;
  onChangeMarkdownRef: RefObject<ChangeMarkdownHandler>;
  onChangeSelectionRef: RefObject<ChangeSelectionHandler>;
  onSelectionDragOutsideRef: RefObject<SelectionDragOutsideHandler>;
  onVerticalNavigationOutsideRef: RefObject<VerticalNavigationOutsideHandler>;
  renderCommentBubble?: (anchor: MarkdownSelectionAnchor) => ReactNode;
  selectionOverlayStyle: StyleProp<ViewStyle>;
}) {
  "use no memo"; // The stable block getters read the live document order.

  const activeBlock = useValue(documentRenderState$.activeBlocksById.get(blockId));
  const isBlockSelected = useValue(documentRenderState$.selectedBlocksById.get(blockId)) === true;
  const rowState = useValue(documentRenderState$.rowStatesById.get(blockId));
  const block = getBlockMetadata(blockId, itemIndex);
  useLayoutEffect(() => {
    if (block) onInitialMount?.();
  }, [block, onInitialMount]);
  const index = block?.index ?? itemIndex;
  const previousBlockId = getBlockIdAtIndex(index - 1);
  const nextBlockId = getBlockIdAtIndex(index + 1);
  const previousBlock = previousBlockId ? getBlockMetadata(previousBlockId, index - 1) : undefined;
  const draftMarkdown = activeBlock?.draftMarkdown ?? "";
  const activationMode = activeBlock?.activationMode ?? "programmatic";
  const initialSelection = activeBlock?.selection ?? 0;
  const isActive = activeBlock !== undefined;
  const hasPreviousBlock = index > 0;
  const hasNextBlock = nextBlockId !== undefined;
  const rowWidth$ = useObservable(700);
  const rowRef = useRef<View>(null);

  if (!block) {
    return null;
  }

  const activeEditorBlock = activeBlock?.block ?? (isMarkdownBlockSnapshot(block) ? block : undefined);
  const layoutBlock = activeEditorBlock ?? block;
  const rowStyle = blockRowSpacingStyle(layoutBlock, previousBlock, hasPreviousBlock, hasNextBlock, markdownLayout);
  const rowPaddingTop = typeof rowStyle.paddingTop === "number" ? rowStyle.paddingTop : 0;
  const rowPaddingBottom = typeof rowStyle.paddingBottom === "number" ? rowStyle.paddingBottom : 0;
  const activeEditorFrame = activeBlock?.editorFrame;
  const activeEditorRowStyle = activeEditorFrame
    ? layoutBlock.type === "codeBlock" && activeEditorFrame.height > 0
      ? { height: activeEditorFrame.rowHeight }
      : { minHeight: activeEditorFrame.rowHeight }
    : null;
  const commentAnchor = rowState?.commentAnchor ?? null;
  const commentBubble = commentAnchor && renderCommentBubble ? renderCommentBubble(commentAnchor) : null;
  const selectionOverlay = isBlockSelected ? (
    <View pointerEvents="none" style={selectionOverlayStyle} testID={`markdown-block-selection-overlay-${block.id}`} />
  ) : null;

  if (isActive && !usesNativeEditorOverlay && activeEditorBlock) {
    return (
      <View
        ref={rowRef}
        onLayout={(event) => {
          rowWidth$.set(event.nativeEvent.layout.width);
        }}
        style={[rowStyle, styles.blockRow, columnStyle]}
      >
        <MarkdownEditorInput
          activeInputRef={activeInputRef}
          onEditorReady={onEditorReady}
          block={activeEditorBlock}
          initialMarkdown={draftMarkdown}
          initialSelection={initialSelection}
          markdownStyle={markdownStyle}
          onBlurRef={onBlurRef}
          onChangeMarkdownRef={onChangeMarkdownRef}
          onChangeSelectionRef={onChangeSelectionRef}
          onSelectionDragOutsideRef={onSelectionDragOutsideRef}
          onVerticalNavigationOutsideRef={onVerticalNavigationOutsideRef}
          rowWidth$={rowWidth$}
        />
        {commentBubble}
      </View>
    );
  }

  const markdownLength = block.markdownLength ?? (isMarkdownBlockSnapshot(block) ? block.markdown.length : 0);
  const isEmptyParagraph = block.type === "paragraph" && markdownLength === 0;
  const renderRevision = block.textRevision * 1000000 + (rowState?.renderRevision ?? 0);
  const markdown = isMarkdownBlockSnapshot(block) ? block.markdown : "";
  const rich = parseRichBlock(markdown, getQuestionError);
  const interactiveRichBlock = rich !== null && rich.type !== "error" &&
    (rich.type !== "question" || onQuestionAnswer !== undefined) && rowState?.failedRichSource !== markdown;
  const renderedMarkdown = isEmptyParagraph ? (
    <View style={[styles.emptyParagraphPlaceholder, emptyParagraphPlaceholderStyle(markdownStyle)]} />
  ) : usesNativeEditorOverlay ? (
    <MarkdownBlockRenderer
      key={rich ? block.id : undefined}
      allowTrailingMargin={false}
      blockId={block.id}
      containerStyle={styles.renderedText}
      markdownStyle={markdownStyle}
      md4cFlags={md4cFlags}
      onImagePress={onImagePress}
      onTaskListItemPress={(event) => onTaskListItemPress(block.id, event.index, event.checked)}
      onLinkPress={(event) => onLinkPress(event.url)}
      onSelectionDragOutside={(event) => onSelectionDragOutsideRef.current(block.id, normalizeSelectionDragOutsideEvent(event))}
      renderRevision={renderRevision}
      sourceMarkdown={markdown}
      synchronousFirstRender
      onQuestionAnswer={onQuestionAnswer}
      getQuestionError={getQuestionError}
      selected={isBlockSelected}
      onSelect={() => onSelect(block.id)}
      onRenderError={() => {
        documentRenderState$.rowStatesById.get(blockId).set({
          ...(documentRenderState$.rowStatesById.get(blockId).peek() ?? { commentAnchor: null, renderRevision: 0 }),
          failedRichSource: markdown,
        });
      }}
      onEditSource={() => { if (isMarkdownBlockSnapshot(block)) onActivate(block, 0); }}
      selectable
    />
  ) : (
    <EnrichedMarkdownText
      allowTrailingMargin={false}
      containerStyle={styles.renderedText}
      flavor="github"
      markdown={markdown}
      markdownStyle={markdownStyle}
      md4cFlags={md4cFlags}
      onImagePress={onImagePress}
      onTaskListItemPress={(event) => onTaskListItemPress(block.id, event.index, event.checked)}
      onLinkPress={(event) => onLinkPress(event.url)}
      onSelectionDragOutside={(event) => onSelectionDragOutsideRef.current(block.id, normalizeSelectionDragOutsideEvent(event))}
      selectable
    />
  );
  const activeNativeEditor = usesNativeEditorOverlay && isActive && activeEditorBlock ? (
    <MarkdownRowEditorInput
      activeInputRef={activeInputRef}
      activationMode={activationMode}
      onEditorReady={onEditorReady}
      block={activeEditorBlock}
      initialSelection={initialSelection}
      markdownStyle={markdownStyle}
      onBlurRef={onBlurRef}
      onChangeMarkdownRef={onChangeMarkdownRef}
      onChangeSelectionRef={onChangeSelectionRef}
      onSelectionDragOutsideRef={onSelectionDragOutsideRef}
      onVerticalNavigationOutsideRef={onVerticalNavigationOutsideRef}
      style={[styles.editorInputOverlay, { top: rowPaddingTop }]}
    />
  ) : null;

  if (usesNativeEditorOverlay) {
    return (
      <View style={[styles.blockRow, columnStyle]}>
        <MarkdownBlockActivationView
          ref={rowRef}
          blockId={block.id}
          blockIndex={index}
          contentsHidden={isActive}
          interactiveContents={!isActive && interactiveRichBlock}
          nextBlockId={nextBlockId ?? ""}
          onLayout={(event) => {
            rowWidth$.set(event.nativeEvent.layout.width);
          }}
          preserveFocus={activationMode === "find"}
          previousBlockId={previousBlockId ?? ""}
          renderRevision={renderRevision}
          style={[rowStyle, activeEditorRowStyle, styles.blockRow]}
        >
          {/* Keep the editor's native sibling stable when an empty preview becomes text. */}
          <View collapsable={false}>{renderedMarkdown}</View>
          {activeNativeEditor}
        </MarkdownBlockActivationView>
        {selectionOverlay}
        <HeadingEditMarker block={isActive ? activeEditorBlock : undefined} markdownStyle={markdownStyle} top={rowPaddingTop} />
        {commentBubble}
      </View>
    );
  }

  return (
    <View
      ref={rowRef}
      onLayout={(event) => {
        rowWidth$.set(event.nativeEvent.layout.width);
      }}
      style={[styles.blockRow, columnStyle]}
    >
      <Pressable
        delayHoverIn={0}
        delayHoverOut={0}
        onPress={(event) => {
          if (isMarkdownBlockSnapshot(block)) {
            onActivate(block, estimateMarkdownSelection(block.markdown, event, rowWidth$.peek(), {
              paddingBottom: rowPaddingBottom,
              paddingTop: rowPaddingTop,
            }));
          }
        }}
        style={[rowStyle, styles.rowContent]}
      >
        {renderedMarkdown}
      </Pressable>
      {selectionOverlay}
      {commentBubble}
    </View>
  );
});

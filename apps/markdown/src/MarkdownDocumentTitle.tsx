import { defaultMarkdownLayout, nativeMarkdownDocumentAdapter, type MarkdownDocumentLayout } from "@legend-apps/markdown-document";
import { useValue } from "@legendapp/state/react";
import { useLayoutEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextStyle } from "react-native";
import { markdownComments } from "./markdownComments";
import { getMarkdownFilenameParts } from "./markdownFiles";
import type { useMarkdownDocumentSession } from "./useMarkdownDocumentSession";

type TitleEdit = { text: string; rejected?: boolean };

export function MarkdownDocumentTitle({
  filename,
  foregroundColor,
  dangerColor,
  h1FontSize = 28,
  h1LineHeight,
  h1FontWeight = "600",
  h1MarginBottom = 0,
  layout,
  session,
  inScrollContent,
}: {
  filename: string;
  foregroundColor: string;
  dangerColor: string;
  h1FontSize?: number;
  h1LineHeight?: number;
  h1FontWeight?: string;
  h1MarginBottom?: number;
  inScrollContent?: boolean;
  layout?: MarkdownDocumentLayout;
  session: ReturnType<typeof useMarkdownDocumentSession>;
}) {
  const { cancelTitleEditRef, titleFocused$ } = session;
  const title = useValue(session.sessionState$.draftTitle) ?? getMarkdownFilenameParts(filename).basename;
  const pendingCommentRename = useValue(() => __DEV__ && session.sessionState$.documentSource.get() === "file" &&
    markdownComments.hasPendingRename(nativeMarkdownDocumentAdapter.resolveFilePath?.(filename) ?? filename));
  const { horizontalPadding, maxWidth } = inScrollContent ? {} : { ...defaultMarkdownLayout.content, ...layout?.content };
  const edit = useRef<TitleEdit | null>(null);
  const request = useRef<{ showAfterBlur: boolean } | null>(null);
  const [value, setValue] = useState<string>();
  const [error, setError] = useState<string>();
  const warning = error ?? (pendingCommentRename
    ? "Restore access to markdown-comments.json, then press Enter in this filename field before quitting to save its comments."
    : undefined);

  useLayoutEffect(() => () => {
    cancelTitleEditRef.current = null;
    titleFocused$.set(false);
  }, [cancelTitleEditRef, titleFocused$]);

  function revert() {
    edit.current = null;
    setValue(undefined);
    setError(undefined);
  }

  function cancel() {
    if (request.current) request.current.showAfterBlur = false;
    revert();
  }

  async function commit(blurred: boolean) {
    const retry = pendingCommentRename && (edit.current?.text.trim() ?? title) === title;
    const proposal = edit.current ?? (!blurred && retry ? { text: title } : null);
    if (blurred) revert();
    if (!proposal || (blurred && proposal.rejected)) return;
    if (request.current) {
      request.current.showAfterBlur = blurred;
      return;
    }

    const submission = { showAfterBlur: blurred };
    request.current = submission;
    try {
      await session.renameCurrentDocument(proposal.text);
      if (edit.current === proposal) revert();
    } catch (error) {
      if (!retry && (edit.current === proposal || (!edit.current && submission.showAfterBlur))) {
        proposal.rejected = true;
        setError(error instanceof Error ? error.message : String(error));
      }
    } finally {
      request.current = null;
    }
  }

  return (
    <View style={[styles.column, { marginBottom: h1MarginBottom }, !inScrollContent && { maxWidth, paddingHorizontal: horizontalPadding }]}>
      <View>
        <TextInput
          accessibilityLabel="Document filename"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          style={[styles.input, { color: foregroundColor, fontSize: h1FontSize, lineHeight: h1LineHeight, fontWeight: h1FontWeight as TextStyle["fontWeight"] }]}
          submitBehavior="submit"
          value={value ?? title}
          onFocus={() => {
            titleFocused$.set(true);
            cancelTitleEditRef.current = cancel;
            setError(undefined);
          }}
          onChangeText={text => {
            cancelTitleEditRef.current = cancel;
            edit.current = { text };
            setValue(text);
            setError(undefined);
          }}
          onBlur={() => {
            titleFocused$.set(false);
            cancelTitleEditRef.current = null;
            void commit(true);
          }}
          onSubmitEditing={() => { void commit(false); }}
          onKeyPress={({ nativeEvent: { key } }) => {
            if (key === "Escape") cancel();
          }}
        />
        {warning && (
          <Text accessibilityRole="alert" style={[styles.error, { color: dangerColor }]}>
            {warning}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    alignSelf: "center",
    paddingTop: 24,
    width: "100%",
    zIndex: 1,
  },
  input: {
    padding: 0,
  },
  error: {
    fontSize: 12,
    left: 0,
    marginTop: 4,
    position: "absolute",
    right: 0,
    top: "100%",
  },
});

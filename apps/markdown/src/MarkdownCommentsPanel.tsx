import type {
  MarkdownDocumentCommands,
  MarkdownSavedPassage,
} from "@legend-apps/markdown-document";
import { useValue } from "@legendapp/state/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from "react-native";
import { MarkdownCommentBubble } from "./MarkdownCommentBubble";
import { MarkdownDockButton, MarkdownDocumentDock, MarkdownPassageLink, useMarkdownPassageLinks } from "./MarkdownDocumentDock";
import { markdownComments, type MarkdownCommentThread } from "./markdownComments";
import { editorialFocusLabels } from "./markdownEditorialReview";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export function MarkdownCommentsControls({ filename, editorialOnly, open, onToggle, onAdd, onError }: {
  filename: string;
  editorialOnly: boolean;
  open: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  onError: (error: unknown) => void;
}) {
  const count = useValue(() => markdownComments.threads(filename).filter(thread => !thread.resolved && (!editorialOnly || !!thread.editorialFocus)).length);
  useEffect(() => {
    try {
      markdownComments.load();
    } catch (error) {
      onError(error);
    }
  }, [onError]);

  return (
    <>
      {onAdd ? <CommentButton label="Add Comment" onPress={onAdd} /> : null}
      <MarkdownDockButton open={open} onToggle={onToggle}>{count ? `Comments (${count})` : "Comments"}</MarkdownDockButton>
    </>
  );
}

export function MarkdownCommentsPanel({ active, compact, commandsRef, draft, editorialOnly, error, filename, jumpToThread, onCancel, onError, onFocusChange, onSuggestEdit }: {
  active: boolean;
  compact: boolean;
  commandsRef: RefObject<MarkdownDocumentCommands | null>;
  draft: MarkdownSavedPassage | undefined;
  editorialOnly: boolean;
  jumpToThread?: number;
  error: string | undefined;
  filename: string;
  onCancel: () => void;
  onError: (error: unknown) => void;
  onFocusChange: (focused: boolean) => void;
  onSuggestEdit?: (thread: MarkdownCommentThread) => void;
}) {
  const list = useRef<ScrollView>(null);
  const jumped = useRef(false);
  const savedThreads = useValue(() => markdownComments.threads(filename));
  const threads = editorialOnly ? savedThreads.filter(thread => thread.editorialFocus) : savedThreads;
  const links = useMarkdownPassageLinks(active, commandsRef, onError);

  return (
    <MarkdownDocumentDock compact={compact} testID="markdown-comments">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" ref={list}>
        {error ? <Text accessibilityRole="alert" className="text-foreground">{error}</Text> : null}
        {draft ? (
          <CommentComposer filename={filename} passage={draft} onCancel={onCancel} onError={onError} onFocusChange={onFocusChange} />
        ) : null}
        {!draft && !error && threads.length === 0 ? (
          <Text className="text-muted">{editorialOnly ? "Saved review findings appear here." : "Select a passage to add a comment."}</Text>
        ) : null}
        {threads.map(thread => (
          <CommentThread
            key={thread.id}
            filename={filename}
            thread={thread}
            onError={onError}
            onFocusChange={onFocusChange}
            onLayout={thread.id === jumpToThread ? event => {
              if (jumped.current || !list.current) return;
              jumped.current = true;
              list.current.scrollTo({ y: event.nativeEvent.layout.y, animated: false });
            } : undefined}
            onSuggestEdit={onSuggestEdit}
            links={links}
          />
        ))}
      </ScrollView>
    </MarkdownDocumentDock>
  );
}

function useCommentInputFocus(onFocusChange: (focused: boolean) => void, enabled = true) {
  const focused = useRef(false);
  useLayoutEffect(() => () => {
    if (focused.current) {
      focused.current = false;
      onFocusChange(false);
    }
  }, [enabled, onFocusChange]);
  return {
    onFocus: () => {
      focused.current = true;
      onFocusChange(true);
    },
    onBlur: () => {
      focused.current = false;
      onFocusChange(false);
    },
  };
}

function CommentComposer({ filename, passage, onCancel, onError, onFocusChange }: {
  filename: string;
  passage: MarkdownSavedPassage;
  onCancel: () => void;
  onError: (error: unknown) => void;
  onFocusChange: (focused: boolean) => void;
}) {
  const [value, setValue] = useState("");
  const focus = useCommentInputFocus(onFocusChange);
  return (
    <MarkdownCommentBubble
      quote={passage.quote}
      value={value}
      {...focus}
      onChangeText={setValue}
      onCancel={onCancel}
      onSave={() => {
        try {
          markdownComments.add(filename, passage, value);
          onCancel();
        } catch (error) {
          onError(error);
        }
      }}
    />
  );
}

function CommentThread({ filename, thread, onError, onFocusChange, onLayout, onSuggestEdit, links }: {
  filename: string;
  thread: MarkdownCommentThread;
  onLayout?: (event: LayoutChangeEvent) => void;
  onSuggestEdit?: (thread: MarkdownCommentThread) => void;
  onError: (error: unknown) => void;
  onFocusChange: (focused: boolean) => void;
  links: ReturnType<typeof useMarkdownPassageLinks>;
}) {
  const [reply, setReply] = useState("");
  const focus = useCommentInputFocus(onFocusChange, !thread.resolved);
  const { colors } = useMarkdownWindowTheme();

  return (
    <View className="gap-2 rounded-md border border-border bg-background p-3" onLayout={onLayout}>
      {thread.editorialFocus ? <Text className="text-xs text-muted">AI review · {editorialFocusLabels[thread.editorialFocus]}</Text> : null}
      <MarkdownPassageLink links={links} quote={thread.passage.quote} target={{ filename, passage: thread.passage }} />
      <Text className="text-foreground">{thread.comment}</Text>
      {thread.replies.map((message, i) => (
        <Text key={i} className="border-l border-border pl-2 text-foreground">{message}</Text>
      ))}
      {!thread.resolved ? (
        <TextInput
          accessibilityLabel="Reply"
          className="rounded-md border border-border px-2 py-1 text-foreground"
          multiline
          {...focus}
          onChangeText={setReply}
          placeholder="Reply"
          placeholderTextColor={colors.muted}
          value={reply}
        />
      ) : null}
      <View className="flex-row flex-wrap justify-end gap-3">
        {!thread.resolved && reply.trim() ? (
          <CommentButton label="Post Reply" onPress={() => {
            try {
              markdownComments.reply(filename, thread.id, reply);
              setReply("");
            } catch (error) {
              onError(error);
            }
          }} />
        ) : null}
        {onSuggestEdit ? <CommentButton label="Propose Edit" onPress={() => onSuggestEdit(thread)} /> : null}
        <CommentButton label={thread.resolved ? "Reopen" : "Resolve"} onPress={() => {
          try {
            markdownComments.setResolved(filename, thread.id, !thread.resolved);
          } catch (error) {
            onError(error);
          }
        }} />
      </View>
    </View>
  );
}

function CommentButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Text className="text-primary">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 12 },
});

import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { Button, SegmentedControl, TextInput, type TextInputFocusRef } from "@legendapp/spark/ui";
import { useValue } from "@legendapp/state/react";
import { useRef, type RefObject } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MarkdownDocumentDock, MarkdownPassageLink, useMarkdownPassageLinks } from "./MarkdownDocumentDock";
import type { MarkdownChatAttachment, MarkdownDocumentChat } from "./markdownDocumentChat";

const scopeOptions = [
  { label: "Document", value: "document" },
  { label: "Selection", value: "selection" },
] as const;

export function MarkdownDocumentChatPanel({ active, chat, commandsRef, compact, filename, onAttach, onError, onSuggestEdit }: {
  active: boolean;
  chat: MarkdownDocumentChat;
  commandsRef: RefObject<MarkdownDocumentCommands | null>;
  compact: boolean;
  filename: string;
  onAttach: () => void;
  onSuggestEdit?: (attachment: MarkdownChatAttachment) => void;
  onError: (error: unknown) => void;
}) {
  const links = useMarkdownPassageLinks(active, commandsRef, onError);
  const messages = useValue(chat.state$.messages);
  const scope = useValue(chat.state$.scope);
  const attachment = useValue(chat.state$.attachment);
  const error = useValue(chat.state$.error);
  const pending = useValue(chat.state$.pending);
  const draft = useValue(chat.state$.draft);
  const transcript = useRef<ScrollView>(null);
  const scrolledTo = useRef<{ messageCount: number; attachment: typeof attachment } | undefined>(undefined);
  const composer = useRef<TextInputFocusRef>(null);
  const canSend = active && !pending && !!draft.trim() && (scope === "document" || !!attachment);
  const send = () => {
    if (canSend) void chat.send(filename);
  };

  return (
    <MarkdownDocumentDock compact={compact} testID="markdown-document-chat">
      <ScrollView
        className="shrink"
        contentContainerStyle={styles.transcript}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (scrolledTo.current?.messageCount !== messages.length || scrolledTo.current.attachment !== attachment) {
            scrolledTo.current = { messageCount: messages.length, attachment };
            transcript.current?.scrollToEnd({ animated: false });
          }
        }}
        ref={transcript}
      >
        {messages.map(message => (
          <View className="gap-1 rounded-md border border-border bg-background p-2" key={message.id}>
            {message.role === "user" ? <Text className="text-xs text-muted">{message.scope === "document" ? "Document" : "Selection"}</Text> : null}
            <Text selectable className="text-foreground">{message.text}</Text>
            {message.role === "user" && message.attachment ? (
              <AttachmentLink attachment={message.attachment} links={links} />
            ) : null}
            {message.role === "assistant" ? message.citations.map(({ quote, target }, index) => (
              <MarkdownPassageLink key={index} links={links} quote={quote} target={target} />
            )) : null}
          </View>
        ))}
        {pending ? <Text accessibilityLiveRegion="polite" className="text-muted">Thinking…</Text> : null}
        {error ? <Text accessibilityRole="alert" className="text-foreground">{error}</Text> : null}
        <View className="gap-2 border-t border-border pt-3">
          <SegmentedControl accessibilityLabel="Chat scope" options={scopeOptions} value={scope} onValueChange={value => chat.setScope(value === "selection" ? "selection" : "document")} />
          <Text className="text-xs text-muted">
            {scope === "document" ? "Sends the current document to Claude." : "Sends the attached excerpt to Claude."}
          </Text>
          {attachment ? (
            <View className="gap-1 rounded-md border border-border bg-background p-2">
              <AttachmentLink attachment={attachment} links={links} />
              {onSuggestEdit ? (
                <Button disabled={!active} onPress={() => onSuggestEdit(attachment)} size="small" variant="borderless">Suggest Edit</Button>
              ) : null}
              <Button onPress={chat.removeAttachment} size="small" variant="borderless">Remove attachment</Button>
            </View>
          ) : <Button onPress={onAttach} size="small" variant="borderless">Attach selection</Button>}
          <TextInput
            accessibilityLabel="Ask about this document"
            macos={{
              focusRef: composer,
              onBlur: () => chat.state$.composerFocused.set(false),
              onFocus: () => chat.state$.composerFocused.set(true),
              onSubmitEditing: send,
              showFocusRing: false,
            }}
            onChangeText={chat.state$.draft.set}
            placeholder="Ask about this document…"
            value={draft}
          />
          {pending ? <Button onPress={chat.cancel} size="small">Cancel</Button> : (
            <Button disabled={!canSend} onPress={() => {
              send();
              composer.current?.focus();
            }} size="small">Send</Button>
          )}
        </View>
      </ScrollView>
    </MarkdownDocumentDock>
  );
}

function AttachmentLink({ attachment, links }: {
  attachment: MarkdownChatAttachment;
  links: ReturnType<typeof useMarkdownPassageLinks>;
}) {
  const { filename, title, heading, passage } = attachment;
  const { sourceHash, blockIndex, start, end, quote } = passage;
  return (
    <MarkdownPassageLink
      key={JSON.stringify([sourceHash, blockIndex, start, end])}
      title={title}
      heading={heading}
      links={links}
      quote={quote}
      target={{ filename, passage }}
    />
  );
}

const styles = StyleSheet.create({
  transcript: { gap: 8, padding: 12 },
});

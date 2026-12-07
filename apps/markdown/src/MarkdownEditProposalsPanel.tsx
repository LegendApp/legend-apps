import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { Button, TextInput } from "@legendapp/spark/ui";
import { useValue } from "@legendapp/state/react";
import { useState, type RefObject } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MarkdownDocumentDock, MarkdownPassageLink, useMarkdownPassageLinks } from "./MarkdownDocumentDock";
import type { MarkdownEditProposals } from "./markdownEditProposals";

export function MarkdownEditProposalsPanel({ active, compact, commandsRef, onError, onOpenComment, proposals }: {
  active: boolean;
  compact: boolean;
  commandsRef: RefObject<MarkdownDocumentCommands | null>;
  onError: (error: unknown) => void;
  onOpenComment?: (id: number) => void;
  proposals: MarkdownEditProposals;
}) {
  const links = useMarkdownPassageLinks(active, commandsRef, onError);
  const source = useValue(proposals.state$.source);
  const changes = useValue(proposals.state$.proposals);
  const pending = useValue(proposals.state$.pending);
  const error = useValue(proposals.state$.error);
  const status = useValue(proposals.state$.status);
  const [instruction, setInstruction] = useState("");
  const target = source?.target;
  const quote = target && ("pane" in target ? target.quote : target.passage.quote);
  const canRequest = active && !pending && !!source && (!!source.comment || !!instruction.trim());

  return (
    <MarkdownDocumentDock compact={compact} testID="markdown-suggested-edits">
      <ScrollView className="shrink" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? <Text accessibilityRole="alert" className="text-foreground">{error}</Text> : null}
        {status ? <Text accessibilityLiveRegion="polite" className="text-foreground">{status}</Text> : null}
        {changes.map(({ comment, fromAI, id, replacement, target }) => (
          <View className="gap-2 rounded-md border border-border bg-background p-2" key={id}>
            {fromAI ? <Text className="text-xs text-muted">Suggested by AI</Text> : null}
            {comment ? (
              <>
                <Text className="text-foreground">{comment.editorialFocus ? "From AI review: " : "From comment: "}{comment.comment}</Text>
                {onOpenComment ? (
                  <Button disabled={!active} onPress={() => onOpenComment(comment.id)} size="small" variant="borderless">Open Comment Thread</Button>
                ) : null}
              </>
            ) : null}
            <Text className="text-xs text-muted">Original</Text>
            <MarkdownPassageLink fullQuote links={links} target={target} quote={target.quote} />
            <Text className="text-xs text-muted">Proposed</Text>
            <Text selectable className="text-foreground">{replacement}</Text>
            <View className="flex-row justify-end gap-2">
              <Button disabled={!active} onPress={() => proposals.dismiss(id)} size="small" variant="borderless">Dismiss</Button>
              <Button disabled={!active} onPress={() => proposals.apply(id)} size="small">Apply</Button>
            </View>
          </View>
        ))}
        {target && quote ? (
          <View className="gap-2 border-t border-border pt-3">
            <MarkdownPassageLink links={links} target={target} quote={quote} />
            {source.comment ? (
              <View className="gap-1">
                <Text className="text-foreground">{source.comment.editorialFocus ? "From AI review: " : null}{source.comment.comment}</Text>
                {source.comment.replies.map((reply, index) => (
                  <Text className="border-l border-border pl-2 text-foreground" key={index}>{reply}</Text>
                ))}
              </View>
            ) : null}
            <Text className="text-xs text-muted">
              {source.comment ? "Sends this excerpt and comment thread to Claude." : "Sends this excerpt and your instructions to Claude."}
            </Text>
            <TextInput
              accessibilityLabel="Edit instructions"
              macos={{
                onBlur: () => proposals.state$.composerFocused.set(false),
                onFocus: () => proposals.state$.composerFocused.set(true),
              }}
              onChangeText={setInstruction}
              placeholder={source.comment ? "Additional instructions…" : "How should this passage change?"}
              value={instruction}
            />
            {pending ? (
              <>
                <Text accessibilityLiveRegion="polite" className="text-muted">Generating suggestion…</Text>
                <Button onPress={proposals.cancel} size="small">Cancel</Button>
              </>
            ) : (
              <Button disabled={!canRequest} onPress={() => {
                if (canRequest) void proposals.generate(source, instruction);
              }} size="small">Generate Suggestion</Button>
            )}
            <Button disabled={!active || pending} onPress={proposals.capture} size="small" variant="borderless">Use Current Selection</Button>
          </View>
        ) : (
          <Button disabled={!active} onPress={proposals.capture} size="small">Use Current Selection</Button>
        )}
      </ScrollView>
    </MarkdownDocumentDock>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 12 },
});

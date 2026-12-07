import type { MarkdownDocumentCommands, MarkdownPassageDocument } from "@legend-apps/markdown-document";
import { Button, SegmentedControl } from "@legendapp/spark/ui";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MarkdownDocumentDock, MarkdownPassageLink, useMarkdownPassageLinks } from "./MarkdownDocumentDock";
import { markdownComments, type MarkdownEditorialFinding, type MarkdownEditorialFocus } from "./markdownComments";
import { editorialFocusLabels, reviewMarkdownDocument } from "./markdownEditorialReview";
import { markdownEditorialReviewPluginId } from "./markdownPluginHost";
import { getMarkdownPluginState } from "./markdownSettings";

const focusOptions = [
  { value: "clarity", label: "Clarity" },
  { value: "repetition", label: "Repetition" },
  { value: "sources", label: "Sources" },
] as const;

type Review = { document: MarkdownPassageDocument; findings: MarkdownEditorialFinding[] };

const stale = "The document changed. Review it again before saving findings.";

export function MarkdownEditorialReviewPanel({ active, commandsRef, compact, filename, onError, onSaved }: {
  active: boolean;
  commandsRef: RefObject<MarkdownDocumentCommands | null>;
  compact: boolean;
  filename: string;
  onError: (error: unknown) => void;
  onSaved: (id: number) => void;
}) {
  const [focus, setFocus] = useState<MarkdownEditorialFocus>("clarity");
  const [pending, setPending] = useState<"review" | "save">();
  const [error, setError] = useState("");
  const [review, setReview] = useState<Review>();
  const requestRef = useRef<AbortController | undefined>(undefined);
  const links = useMarkdownPassageLinks(active, commandsRef, onError);

  useLayoutEffect(() => () => requestRef.current?.abort(), []);

  function cancel() {
    requestRef.current?.abort();
    requestRef.current = undefined;
    setPending(undefined);
  }

  async function run(existing?: Review) {
    const enabled = () => __DEV__ && getMarkdownPluginState().builtInEnabled?.[markdownEditorialReviewPluginId] === true;
    if (!active || !enabled() || requestRef.current) return;
    const commands = commandsRef.current;
    const identity = commands?.getPassageDocumentIdentity();
    if (!commands || identity?.filename !== filename) {
      setError("The document is still loading.");
      return;
    }
    const request = new AbortController();
    requestRef.current = request;
    setPending(existing ? "save" : "review");
    setError("");
    const isActive = () => !request.signal.aborted && enabled();
    const matches = (other: typeof identity | null) =>
      other?.pane === identity.pane && other.generation === identity.generation && other.filename === identity.filename;

    try {
      if (!existing) setReview(undefined);
      const document = existing?.document ?? await commands.readPassageDocument();
      if (!isActive()) return;
      if (!document || !matches(document.identity) || !matches(commandsRef.current?.getPassageDocumentIdentity() ?? null)) {
        setReview(undefined);
        throw new Error(stale);
      }
      const findings = existing?.findings ?? await reviewMarkdownDocument(document, focus, request.signal,
        () => isActive() && matches(commandsRef.current?.getPassageDocumentIdentity() ?? null));
      if (!isActive()) return;
      const current = await document.isCurrent();
      if (!isActive()) return;
      if (!current || !matches(commandsRef.current?.getPassageDocumentIdentity() ?? null)) {
        setReview(undefined);
        throw new Error(stale);
      }
      if (existing) {
        const id = markdownComments.addEditorialReview(filename, findings);
        if (id !== undefined) onSaved(id);
      } else {
        setReview({ document, findings });
      }
    } catch (error) {
      if (isActive()) setError(error instanceof Error ? error.message : String(error));
    } finally {
      if (!request.signal.aborted && requestRef.current === request) {
        requestRef.current = undefined;
        setPending(undefined);
      }
    }
  }

  return (
    <MarkdownDocumentDock compact={compact} testID="markdown-editorial-review">
      <ScrollView className="shrink" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SegmentedControl
          accessibilityLabel="Review focus"
          onValueChange={value => {
            if (value === focus || (value !== "clarity" && value !== "repetition" && value !== "sources")) return;
            cancel();
            setFocus(value);
            setReview(undefined);
            setError("");
          }}
          options={focusOptions}
          value={focus}
        />
        <Text className="text-xs text-muted">Sends the current document to Claude.</Text>
        {error ? <Text accessibilityRole="alert" className="text-foreground">{error}</Text> : null}
        {pending ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-muted">
              {pending === "review" ? "Reviewing document…" : "Checking passages…"}
            </Text>
            <Button onPress={cancel} size="small">Cancel</Button>
          </>
        ) : (
          <Button disabled={!active} onPress={() => { void run(); }} size="small">Run Review</Button>
        )}
        {review?.findings.length === 0 ? <Text accessibilityLiveRegion="polite" className="text-muted">No anchored findings.</Text> : null}
        {review?.findings.map(({ passage, comment, editorialFocus }) => (
          <View className="gap-2 rounded-md border border-border bg-background p-2" key={JSON.stringify([passage.blockIndex, passage.quote, comment])}>
            <Text className="text-xs text-muted">AI review · {editorialFocusLabels[editorialFocus]}</Text>
            <MarkdownPassageLink links={links} target={{ filename, passage }} quote={passage.quote} />
            <Text className="text-foreground">{comment}</Text>
          </View>
        ))}
        {review?.findings.length ? (
          <Button disabled={!active || !!pending} onPress={() => { void run(review); }} size="small">Save as Comments</Button>
        ) : null}
      </ScrollView>
    </MarkdownDocumentDock>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 12 },
});

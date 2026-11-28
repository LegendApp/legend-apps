import { useValue } from "@legendapp/state/react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MarkdownPluginReview } from "./markdownPluginHost";

function ReviewButton({ label, onPress, title }: { label: string; onPress: () => void; title: string }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" className="border border-border bg-surface-muted" onPress={onPress} style={styles.button}>
      <Text className="text-foreground" style={styles.text}>{title}</Text>
    </Pressable>
  );
}

/** The latest plugin command result, with its proposed edit awaiting review. */
export function MarkdownPluginReviewBar({ review }: { review: MarkdownPluginReview }) {
  const proposal = useValue(review.proposal$);
  if (!proposal) return null;
  return (
    <View className="border-b border-border bg-surface" style={styles.bar}>
      <Text accessibilityLabel="Plugin result" className="text-foreground" style={[styles.text, styles.message]}>{proposal.message}</Text>
      {proposal.pending ? <ReviewButton label="Apply Fix" onPress={review.apply} title="Apply" /> : null}
      <ReviewButton label="Dismiss" onPress={review.dismiss} title="Dismiss" />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  button: {
    alignItems: "center",
    borderRadius: 6,
    height: 30,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  message: {
    flexShrink: 1,
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
});

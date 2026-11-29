import type { LegendDisplayThemeColors } from "@legend-apps/theme";
import { useValue } from "@legendapp/state/react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MarkdownPluginReview } from "./markdownPluginHost";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

function ReviewButton({ colors, label, onPress, title }: { colors: LegendDisplayThemeColors; label: string; onPress: () => void; title: string }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" className="border" onPress={onPress} style={[styles.button, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
      <Text style={[styles.text, { color: colors.foreground }]}>{title}</Text>
    </Pressable>
  );
}

/** The latest plugin command result, with its proposed edit awaiting review. */
export function MarkdownPluginReviewBar({ review }: { review: MarkdownPluginReview }) {
  const proposal = useValue(review.proposal$);
  const { colors } = useMarkdownWindowTheme();
  if (!proposal) return null;
  return (
    <View className="border-b" style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text accessibilityLabel="Plugin result" style={[styles.text, styles.message, { color: colors.foreground }]}>{proposal.message}</Text>
      {proposal.pending ? <ReviewButton colors={colors} label="Apply Fix" onPress={review.apply} title="Apply" /> : null}
      <ReviewButton colors={colors} label="Dismiss" onPress={review.dismiss} title="Dismiss" />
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

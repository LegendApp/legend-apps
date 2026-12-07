import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useResolveClassNames } from "uniwind";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export function MarkdownCommentBubble({
  quote,
  onCancel,
  onChangeText,
  onFocus,
  onBlur,
  onSave,
  value,
}: {
  quote: string;
  onCancel: () => void;
  onChangeText: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onSave: () => void;
  value: string;
}) {
  const cardStyle = useResolveClassNames("border-border bg-surface");
  const inputStyle = useResolveClassNames("border-border bg-background text-foreground");
  const secondaryButtonStyle = useResolveClassNames("border-border bg-surface-muted");
  const primaryButtonStyle = useResolveClassNames("bg-primary");
  const { colors } = useMarkdownWindowTheme();
  const canSave = value.trim().length > 0;
  return (
    <View
      className="border"
      pointerEvents="auto"
      style={[styles.bubble, cardStyle]}
    >
      <Text className="text-muted" numberOfLines={3}>{quote}</Text>
      <TextInput
        accessibilityLabel="Comment"
        autoFocus
        className="border"
        multiline
        onBlur={onBlur}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder="Add a comment"
        placeholderTextColor={colors.muted}
        style={[styles.input, inputStyle]}
        value={value}
      />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          className="border"
          onPress={onCancel}
          style={[styles.button, secondaryButtonStyle]}
        >
          <Text className="text-foreground" style={styles.secondaryButtonText}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={onSave}
          style={[styles.button, styles.primaryButton, primaryButtonStyle, !canSave ? styles.disabledButton : null]}
        >
          <Text className="text-primary-foreground" style={styles.primaryButtonText}>Save Comment</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "flex-end",
    marginTop: 12,
  },
  bubble: {
    borderRadius: 8,
    padding: 12,
  },
  button: {
    alignItems: "center",
    borderRadius: 6,
    minWidth: 72,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  disabledButton: {
    opacity: 0.45,
  },
  input: {
    borderRadius: 6,
    borderWidth: 1,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    minHeight: 76,
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlignVertical: "top",
  },
  primaryButton: {
    borderWidth: 0,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
  },
});

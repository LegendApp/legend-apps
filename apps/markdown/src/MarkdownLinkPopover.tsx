import { SFSymbol } from "@legendapp/spark/ui/symbol";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

const defaultLinkURL = "https://";

export function MarkdownLinkPopover({
  onCancel,
  onFocusChange,
  onSubmit,
}: {
  onCancel: () => void;
  onFocusChange: (focused: boolean) => void;
  onSubmit: (url: string) => void;
}) {
  const [url, setUrl] = useState(defaultLinkURL);
  const { colors } = useMarkdownWindowTheme();
  const foreground = { color: colors.foreground };
  const trimmedURL = url.trim();
  const canSubmit = trimmedURL.length > 0;

  useEffect(() => () => onFocusChange(false), [onFocusChange]);

  return (
    <View pointerEvents="box-none" style={styles.container}>
      <View className="border" style={[styles.popover, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.header}>
          <SFSymbol color={colors.foreground} name="link" size={14} />
          <Text style={[styles.title, foreground]}>Link</Text>
        </View>
        <TextInput
          accessibilityLabel="Link URL"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          className="border"
          onChangeText={setUrl}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onSubmitEditing={(event) => {
            const submittedURL = event.nativeEvent.text.trim();
            if (submittedURL.length > 0) {
              onSubmit(submittedURL);
            }
          }}
          placeholder={defaultLinkURL}
          placeholderTextColor={colors.muted}
          style={[styles.input, foreground, { backgroundColor: colors.background, borderColor: colors.border }]}
          value={url}
        />
        <View style={styles.actions}>
          <Pressable
            accessibilityLabel="Cancel"
            accessibilityRole="button"
            className="border"
            onPress={onCancel}
            style={[styles.button, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryButtonText, foreground]}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Apply"
            accessibilityRole="button"
            disabled={!canSubmit}
            onPress={() => onSubmit(trimmedURL)}
            style={[styles.button, styles.primaryButton, { backgroundColor: colors.primary }, !canSubmit ? styles.disabledButton : null]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.background }]}>Apply</Text>
          </Pressable>
        </View>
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
  button: {
    alignItems: "center",
    borderRadius: 6,
    minWidth: 72,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  container: {
    alignItems: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 18,
    zIndex: 30,
  },
  disabledButton: {
    opacity: 0.45,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  input: {
    borderRadius: 6,
    borderWidth: 1,
    fontSize: 13,
    height: 34,
    lineHeight: 18,
    marginTop: 10,
    minWidth: 280,
    paddingHorizontal: 10,
  },
  popover: {
    borderRadius: 8,
    padding: 12,
    shadowColor: "#000000",
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    width: 320,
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
  title: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
});

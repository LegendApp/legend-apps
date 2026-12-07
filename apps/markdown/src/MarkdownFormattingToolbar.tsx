import { useMemo } from "react";
import { useValue } from "@legendapp/state/react";
import type { RefObject } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SFSymbol } from "@legendapp/spark/ui/symbol";
import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import {
  type MarkdownToolbarLayoutId,
  useMarkdownToolbarLayoutSetting,
} from "./markdownSettings";
import { useMarkdownPluginToolbarCommands } from "./markdownPluginHost";
import { personalPlugins } from "./markdownPersonalPlugins";
import { markdownToolbarItemMap } from "./markdownToolbarItems";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

declare module "react-native" {
  interface PressableProps {
    tooltip?: string;
  }
}

type MarkdownFormattingToolbarPlacement = "top" | "bottom";

export function MarkdownFormattingToolbar({
  commandsRef,
  floating,
  layoutId = floating ? "selection" : "top",
  onInsertLink,
  onAddComment,
  onAskAI,
  onSuggestEdit,
  onRunPluginCommand,
  onOpenPersonalPlugin,
  placement = "top",
  style,
}: {
  commandsRef: RefObject<MarkdownDocumentCommands | null>;
  floating?: boolean;
  layoutId?: MarkdownToolbarLayoutId;
  onInsertLink?: () => void;
  onAddComment?: () => void;
  onAskAI?: () => void;
  onSuggestEdit?: () => void;
  onRunPluginCommand?: (commandId: string) => void;
  onOpenPersonalPlugin?: (id: string) => void;
  placement?: MarkdownFormattingToolbarPlacement;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useMarkdownWindowTheme();
  const toolbarStyle = { borderColor: colors.border, backgroundColor: colors.surface };
  const buttonStyle = { borderColor: colors.border, backgroundColor: colors.surfaceMuted };
  const foreground = { color: colors.foreground };
  const toolbarLayout = useMarkdownToolbarLayoutSetting(layoutId);
  const toolbarItems = useMemo(
    () => toolbarLayout.shown.map((itemId) => markdownToolbarItemMap[itemId]).filter(Boolean),
    [toolbarLayout],
  );
  const pluginCommands = useMarkdownPluginToolbarCommands(layoutId);
  const pluginButtons = pluginCommands.map((command) => (
    <Pressable
      accessibilityLabel={command.title}
      accessibilityRole="button"
      className="border"
      key={command.id}
      onPress={() => onRunPluginCommand?.(command.id)}
      style={[styles.button, buttonStyle]}
      tooltip={command.title}
    >
      {command.icon ? <SFSymbol color={colors.foreground} name={command.icon} size={14} style={styles.icon} /> : null}
      <Text style={[styles.buttonText, foreground]}>{command.title}</Text>
    </Pressable>
  ));
  const toolbarButtons = [...toolbarItems.map((item) => (
    <Pressable
      accessibilityLabel={item.accessibilityLabel}
      accessibilityRole="button"
      className="border"
      key={item.id}
      onPressIn={() => {
        if (item.id === "link" && onInsertLink) {
          onInsertLink();
          return;
        }

        const commands = commandsRef.current;
        if (commands) {
          item.run(commands);
        }
      }}
      style={[styles.button, buttonStyle]}
      tooltip={item.accessibilityLabel}
    >
      {item.icon ? (
        <SFSymbol color={colors.foreground} name={item.icon} size={14} style={styles.icon} />
      ) : (
        <Text
          style={[styles.textIcon, foreground, "textStyle" in item && item.textStyle ? styles[item.textStyle] : null]}
        >
          {item.fallbackLabel}
        </Text>
      )}
    </Pressable>
  )), ...pluginButtons];

  for (const [label, onPress] of [["Add Comment", onAddComment], ["Ask AI", onAskAI], ["Suggest Edit", onSuggestEdit]] as const) {
    if (onPress) {
      toolbarButtons.push(
        <Pressable
          accessibilityLabel={label}
          accessibilityRole="button"
          className="border"
          key={label}
          onPress={onPress}
          style={[styles.button, buttonStyle]}
          tooltip={label}
        >
          <Text style={[styles.buttonText, foreground]}>{label}</Text>
        </Pressable>,
      );
    }
  }

  const pinned = useValue(() => onOpenPersonalPlugin ? personalPlugins.pinnedCommands$.get() : []);
  if (onOpenPersonalPlugin) for (const command of pinned) {
    toolbarButtons.push(
      <Pressable accessibilityLabel={command.title} accessibilityRole="button" key={command.id}
        onPress={() => onOpenPersonalPlugin(command.id)} style={[styles.button, buttonStyle]} tooltip={command.title}>
        <Text style={[styles.buttonText, foreground]}>{command.title}</Text>
      </Pressable>,
    );
  }

  if (toolbarButtons.length === 0) {
    return null;
  }

  return (
    <View
      className="border"
      style={[
        styles.toolbar,
        floating ? styles.floatingToolbar : placement === "bottom" ? styles.bottomToolbar : styles.topToolbar,
        toolbarStyle,
        style,
      ]}
    >
      {floating ? (
        <View style={styles.toolbarContent}>{toolbarButtons}</View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.toolbarContent, styles.dockedToolbarContent]}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {toolbarButtons}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bold: {
    fontWeight: "700",
  },
  button: {
    alignItems: "center",
    borderRadius: 6,
    height: 30,
    justifyContent: "center",
    minWidth: 30,
    paddingHorizontal: 8,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  floatingToolbar: {
    shadowColor: "#000000",
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  icon: {
    flexShrink: 0,
  },
  italic: {
    fontStyle: "italic",
  },
  strikethrough: {
    textDecorationLine: "line-through",
  },
  toolbar: {
    borderRadius: 8,
    // React Native's types omit macOS cursor values; without this the text underneath shows its I-beam.
    cursor: "default" as ViewStyle["cursor"],
    maxWidth: "100%",
  },
  textIcon: {
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    minWidth: 16,
    textAlign: "center",
  },
  toolbarContent: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  dockedToolbarContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  bottomToolbar: {
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderRadius: 0,
    borderRightWidth: 0,
  },
  topToolbar: {
    borderLeftWidth: 0,
    borderRadius: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  underline: {
    textDecorationLine: "underline",
  },
});

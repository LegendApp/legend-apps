import { LegendList, type LegendListRenderItemProps } from "@legendapp/list/react-native";
import type { LegendDisplayThemeColors } from "@legend-apps/theme";
import { Button, SegmentedControl } from "@legendapp/spark/ui";
import { useValue } from "@legendapp/state/react";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { isApplyOnly, settingLabel, valueLabel, type AssistantMessage, type MarkdownAssistant, type Proposal } from "./markdownAssistant";

const previewOptions = [
  { label: "Before", value: "before" },
  { label: "After", value: "after" },
] as const;

const messageKey = (message: AssistantMessage) => String(message.id);
const followReplies = { on: { dataAppend: true, footerLayout: true, itemLayout: true, layout: true } };

export function MarkdownAssistantPanel({ assistant, colors, onClose, open = true }: {
  assistant: MarkdownAssistant;
  colors: LegendDisplayThemeColors;
  onClose: () => void;
  open?: boolean;
}) {
  const messages = useValue(assistant.state$.messages);
  const pending = useValue(assistant.state$.pending);
  const [text, setText] = useState("");
  const composer = useRef<TextInput>(null);
  useLayoutEffect(() => {
    if (!open) composer.current?.blur();
  }, [open]);
  const focusComposer = useCallback(() => composer.current?.focus(), []);
  const rowContext = useMemo(() => ({ colors, open }), [colors, open]);
  const renderMessage = useCallback(({ item }: LegendListRenderItemProps<AssistantMessage>) => (
    <Message assistant={assistant} focusComposer={focusComposer} message={item} {...rowContext} />
  ), [assistant, focusComposer, rowContext]);
  const notice = useMemo(() => (
    <Text className="text-xs" selectable style={{ color: colors.muted }}>Your chat and relevant settings go to Claude. Organization-managed hooks can receive the prompt.</Text>
  ), [colors.muted]);
  const status = useMemo(() => pending ? (
    <Text accessibilityLiveRegion="polite" className="pt-4 text-sm" style={{ color: colors.muted }}>Thinking…</Text>
  ) : null, [colors.muted, pending]);
  const canSend = open && !pending && !!text.trim();
  const send = () => {
    if (!open || assistant.state$.pending.peek() || !text.trim()) return;
    setText("");
    void assistant.send(text);
  };

  return (
    <View
      accessibilityElementsHidden={!open}
      accessibilityLabel="Assistant"
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      pointerEvents={open ? "auto" : "none"}
      style={[styles.panel, { backgroundColor: colors.background, borderColor: colors.border }]}
      testID="markdown-assistant-panel"
    >
      <View className="flex-row items-center justify-between px-4 py-3">
        <Text accessibilityRole="header" className="text-sm font-semibold" style={{ color: colors.foreground }}><Text style={{ color: colors.primary }}>✦</Text> Assistant</Text>
        <Button accessibilityLabel="Close Assistant" disabled={!open} onPress={onClose} size="small" style={styles.close} variant="borderless">✕</Button>
      </View>
      <LegendList
        contentContainerStyle={styles.transcript}
        data={messages}
        extraData={rowContext}
        initialScrollAtEnd
        keyExtractor={messageKey}
        ListEmptyComponent={notice}
        ListFooterComponent={status}
        maintainScrollAtEnd={followReplies}
        maintainVisibleContentPosition
        recycleItems
        renderItem={renderMessage}
        style={styles.list}
      />
      <View className="m-3 flex-row items-center gap-2">
        <TextInput
          accessibilityLabel="Ask Assistant"
          editable={open}
          onBlur={() => assistant.state$.composerFocused.set(false)}
          onChangeText={setText}
          onFocus={() => assistant.state$.composerFocused.set(true)}
          onSubmitEditing={send}
          placeholder="Ask Assistant…"
          placeholderTextColor={colors.muted}
          ref={composer}
          returnKeyType="send"
          style={[styles.composer, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground }]}
          submitBehavior="submit"
          value={text}
        />
        <Button disabled={!canSend} onPress={() => {
          send();
          focusComposer();
        }} size="small">Send</Button>
      </View>
    </View>
  );
}

function Message({ assistant, colors, focusComposer, message, open }: {
  assistant: MarkdownAssistant;
  colors: LegendDisplayThemeColors;
  focusComposer: () => void;
  message: AssistantMessage;
  open: boolean;
}) {
  if (message.role === "user") {
    return (
      <View className="ml-8 self-end rounded-lg px-3 py-2" style={{ backgroundColor: colors.surface }}>
        <Text className="text-sm" selectable style={{ color: colors.foreground }}>{message.text}</Text>
      </View>
    );
  }
  if (message.role === "error") {
    return <Text accessibilityRole="alert" className="text-sm" selectable style={{ color: colors.danger }}>{message.text}</Text>;
  }
  return (
    <View className="gap-1">
      <Text className="text-xs font-semibold" style={{ color: colors.primary }}>✦ Assistant</Text>
      <Text className="text-sm" selectable style={{ color: colors.foreground }}>{message.text}</Text>
      {message.proposal ? (
        <ChangesCard
          assistant={assistant}
          colors={colors}
          focusComposer={focusComposer}
          id={message.id}
          interactive={open}
          proposal={message.proposal}
        />
      ) : null}
    </View>
  );
}

function ChangesCard({ assistant, colors, focusComposer, id, interactive, proposal }: {
  assistant: MarkdownAssistant;
  colors: LegendDisplayThemeColors;
  focusComposer: () => void;
  id: number;
  interactive: boolean;
  proposal: Proposal;
}) {
  const open = proposal.status === "open";
  const showAfter = useValue(() => open && assistant.state$.showAfter.get());
  const count = proposal.changes.length;
  const hasPreview = proposal.changes.some(change => !isApplyOnly(change.key));
  return (
    <View className="mt-2 overflow-hidden rounded-lg border" style={{ borderColor: colors.border }} testID="markdown-assistant-changes">
      <View className="flex-row flex-wrap items-center justify-between gap-2 px-3 py-2" style={{ backgroundColor: colors.surface }}>
        <Text className="text-sm font-semibold" style={{ color: colors.foreground }}>Settings changes</Text>
        {open
          ? hasPreview && <SegmentedControl distribution="fill" onValueChange={value => assistant.setShowAfter(value === "after")} options={previewOptions} size="small" style={styles.preview} value={showAfter ? "after" : "before"} />
          : <Text className="text-xs" style={{ color: colors.muted }}>{proposal.status === "applied" ? "Applied" : "Discarded"}</Text>}
      </View>
      {proposal.changes.map(change => (
        <View
          accessible
          accessibilityLabel={`${settingLabel(change.key)}: ${valueLabel(change.key, change.from)} to ${valueLabel(change.key, change.to)}${isApplyOnly(change.key) ? ", Apply only" : ""}`}
          accessibilityRole="text"
          className="flex-row items-center justify-between gap-2 border-t px-3 py-2"
          style={{ borderColor: colors.border }}
          key={change.key}
        >
          <View className="shrink">
            <Text className="text-sm font-medium" style={{ color: colors.foreground }}>{settingLabel(change.key)}</Text>
            {isApplyOnly(change.key) ? <Text className="text-xs" style={{ color: colors.muted }}>Apply only</Text> : null}
          </View>
          <Text className="shrink text-right text-sm" style={{ color: colors.foreground }}>
            <Text style={[styles.strike, { color: colors.muted }]}>{valueLabel(change.key, change.from)}</Text>
            {" → "}
            <Text className="font-semibold">{valueLabel(change.key, change.to)}</Text>
          </Text>
        </View>
      ))}
      {open ? (
        <View className="flex-row flex-wrap justify-end gap-2 border-t px-3 py-2" style={{ borderColor: colors.border }}>
          <Button disabled={!interactive} onPress={() => {
            assistant.discard(id);
            focusComposer();
          }}>Discard</Button>
          <Button disabled={!interactive} onPress={() => {
            assistant.apply(id);
            focusComposer();
          }}>{count === 1 ? "Apply 1 change" : `Apply ${count} changes`}</Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  close: { width: 24, height: 24 },
  // AppKit positions the single-line cell text and its field editor from the top inset.
  composer: { flex: 1, minWidth: 0, height: 30, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, fontSize: 13, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 0 },
  list: { flex: 1 },
  panel: { borderLeftWidth: StyleSheet.hairlineWidth, flex: 1 },
  preview: { width: 100, maxWidth: "100%" },
  strike: { textDecorationLine: "line-through" },
  transcript: { paddingHorizontal: 16, paddingVertical: 16, rowGap: 16 },
});

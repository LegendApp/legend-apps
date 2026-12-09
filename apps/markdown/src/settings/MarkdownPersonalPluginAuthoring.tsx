import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  draftPersonalMarkdownPlugin,
  personalPluginDescriptionLimit,
  type PersonalPluginDraft,
  type PersonalPluginProgress,
} from "../markdownPersonalPluginAuthoring";

export function MarkdownPersonalPluginAuthoring({ previous, onApprove, onCancel }: {
  previous?: PersonalPluginDraft;
  onApprove: (draft: PersonalPluginDraft) => void;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState<PersonalPluginDraft>();
  const [progress, setProgress] = useState<PersonalPluginProgress>();
  const [error, setError] = useState("");
  const request = useRef<AbortController>(null);
  const approved = useRef(false);

  useEffect(() => () => request.current?.abort(), []);

  function generate() {
    if (request.current || !description.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    setProgress({ step: "drafting" });
    setError("");
    void draftPersonalMarkdownPlugin(description, previous, controller.signal, setProgress).then((result) => {
      if (!controller.signal.aborted) setDraft(result);
    }, (reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    }).finally(() => {
      if (request.current !== controller) return;
      request.current = null;
      if (!controller.signal.aborted) setProgress(undefined);
    });
  }

  function cancel() {
    request.current?.abort();
    request.current = null;
    setProgress(undefined);
    setDraft(undefined);
    setError("");
    onCancel();
  }

  function approve() {
    if (!draft || approved.current) return;
    approved.current = true;
    setError("");
    try {
      onApprove(draft);
    } catch (reason) {
      approved.current = false;
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <View className="gap-3 px-4 py-3">
      <Text accessibilityRole="header" className="font-semibold text-foreground">
        {previous ? `Revise ${previous.name}` : "Create a Personal Plugin"}
      </Text>
      {draft ? (
        <>
          <Text className="font-semibold text-foreground">{draft.name}</Text>
          <Text className="text-foreground">“{draft.actionTitle}” opens a sidebar for the selected text. The plugin can propose changes for you to review.</Text>
          <Text className="font-semibold text-foreground">Example</Text>
          <Text className="text-foreground" selectable>{draft.example}</Text>
          <Text className="text-foreground">When you open this plugin, its code runs with Legend’s app permissions. Review the source before you approve it.</Text>
          <Text className="font-semibold text-foreground">Plugin source</Text>
          <Text className="rounded-md bg-background p-3 font-mono text-sm text-foreground" selectable>{draft.source}</Text>
        </>
      ) : (
        <>
          <Text className="font-semibold text-foreground">Describe what the plugin should do</Text>
          <TextInput
            accessibilityLabel="Plugin description"
            className="min-h-20 rounded-md border border-border bg-background p-2 text-foreground"
            editable={!progress}
            maxLength={personalPluginDescriptionLimit}
            multiline
            onChangeText={setDescription}
            value={description}
          />
          <Text className="text-sm text-text-secondary">
            {previous ? "Your description and the current plugin source go to Claude." : "Your description goes to Claude."}
          </Text>
        </>
      )}
      {progress ? (
        <Text accessibilityLiveRegion="polite" className="text-text-secondary">
          {progress.step === "downloading"
            ? `Downloading plugin compiler… ${Math.round(progress.fraction * 100)}%`
            : progress.step === "drafting" ? "Drafting plugin…" : "Compiling plugin…"}
        </Text>
      ) : null}
      {error ? <Text accessibilityRole="alert" className="text-foreground" selectable>{error}</Text> : null}
      <View className="flex-row justify-end gap-2">
        <Action label="Cancel" onPress={cancel} />
        {draft ? (
          <>
            <Action label="Edit Request" onPress={() => { setDraft(undefined); setError(""); }} />
            <Action label={previous ? "Approve Revision" : "Install and Enable"} onPress={approve} primary />
          </>
        ) : <Action disabled={!!progress || !description.trim()} label="Generate Draft" onPress={generate} primary />}
      </View>
    </View>
  );
}

function Action({ disabled, label, onPress, primary }: {
  disabled?: boolean;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={primary ? "rounded-md bg-primary px-3 py-2" : "rounded-md border border-border px-3 py-2"}
      disabled={disabled}
      onPress={onPress}
      style={disabled ? { opacity: 0.45 } : undefined}
    >
      <Text className={primary ? "font-medium text-primary-foreground" : "font-medium text-foreground"}>{label}</Text>
    </Pressable>
  );
}

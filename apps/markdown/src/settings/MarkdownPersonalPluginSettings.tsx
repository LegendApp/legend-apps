import { SettingsRow, SettingsSwitchRow } from "@legendapp/spark/ui/settings";
import { useValue } from "@legendapp/state/react";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { personalPlugins, type PersonalPlugin } from "../markdownPersonalPlugins";
import { MarkdownPersonalPluginAuthoring } from "./MarkdownPersonalPluginAuthoring";

function PluginButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="rounded-md px-2 py-1 hover:bg-background-secondary/60">
      <Text className="text-text-secondary">{label}</Text>
    </Pressable>
  );
}

export function MarkdownPersonalPluginSettings({ plugins }: { plugins: readonly PersonalPlugin[] }) {
  const available = useValue(personalPlugins.available$);
  const canAuthor = available && __DEV__;
  const [authoring, setAuthoring] = useState<PersonalPlugin | "new">();
  const [error, setError] = useState<string>();
  const previous = authoring === "new" ? undefined : authoring;
  if (!available && plugins.length === 0) return null;

  function change(action: () => void) {
    try { action(); setError(undefined); }
    catch (error) { setError(String(error)); }
  }

  return (
    <>
      {canAuthor ? <SettingsRow label="Personal Plugins" description={error ?? "Install React Native plugins you create with the Assistant."}>
        <PluginButton label="Create with Assistant" onPress={() => setAuthoring("new")} />
      </SettingsRow> : error !== undefined || !available ? <SettingsRow label="Personal Plugins" description={error ?? "Executable plugins are paused in this session."} /> : null}
      {authoring && canAuthor ? (
        <MarkdownPersonalPluginAuthoring
          key={previous?.id ?? "new"}
          previous={previous?.revision.draft}
          onApprove={draft => {
            personalPlugins.approve(draft, previous && { id: previous.id, digest: previous.revision.digest });
            setAuthoring(undefined);
          }}
          onCancel={() => setAuthoring(undefined)}
        />
      ) : null}
      {plugins.map(plugin => (
        <PluginRows key={plugin.id} available={available} canAuthor={canAuthor} plugin={plugin} onRevise={() => setAuthoring(plugin)} change={change} />
      ))}
    </>
  );
}

function PluginRows({ available, canAuthor, plugin, onRevise, change }: {
  available: boolean;
  canAuthor: boolean;
  plugin: PersonalPlugin;
  onRevise: () => void;
  change: (action: () => void) => void;
}) {
  const { id, enabled, pinned, revision, error } = plugin;
  return (
    <>
      <SettingsSwitchRow label={revision.draft.name} description={error ?? revision.draft.actionTitle} value={enabled}
        onValueChange={value => change(() => personalPlugins.setEnabled(id, value))} />
      {available ? <SettingsSwitchRow label={`Pin ${revision.draft.actionTitle} to selection toolbar`} value={pinned}
        onValueChange={value => change(() => personalPlugins.setPinned(id, value))} /> : null}
      <SettingsRow label={`Manage ${revision.draft.name}`}>
        {canAuthor ? <PluginButton label={`Revise ${revision.draft.name}`} onPress={onRevise} /> : null}
        <PluginButton label={`Remove ${revision.draft.name}`} onPress={() => change(() => personalPlugins.uninstall(id))} />
      </SettingsRow>
    </>
  );
}

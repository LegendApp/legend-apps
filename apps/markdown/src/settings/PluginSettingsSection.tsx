import { useValue } from "@legendapp/state/react";
import { useState } from "react";
import { Platform, Pressable, Text } from "react-native";
import { openFileDialog } from "@legendapp/spark/dialogs";
import { readText } from "@legendapp/spark/files";
import { SettingsRow, SettingsSection, SettingsSwitchRow } from "@legendapp/spark/ui/settings";
import { MarkdownPersonalPluginSettings } from "./MarkdownPersonalPluginSettings";
import { personalPlugins } from "../markdownPersonalPlugins";
import { getActivatedMarkdownPlugins } from "../markdownPluginApi";
import {
  markdownCommentsPluginId,
  markdownDocumentChatPluginId,
  markdownEditorialReviewPluginId,
  markdownSuggestedEditsPluginId,
  setMarkdownPluginSetting,
  useMarkdownBuiltInPlugins,
} from "../markdownPluginHost";
import { parseMarkdownPluginManifest, parseMarkdownPreset } from "../markdownPlugins";
import {
  applyMarkdownPreset,
  getMarkdownInstalledPlugins,
  installMarkdownPlugin,
  setMarkdownPluginEnabled,
  useMarkdownInstalledPlugins,
} from "../markdownSettings";

async function readChosenJson(): Promise<string | undefined> {
  const result = await openFileDialog({ filters: [{ extensions: ["json"] }], selection: "files" });
  const path = result.canceled ? undefined : result.paths[0];
  return path ? readText(path) : undefined;
}

function ChooseButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      className="h-7 justify-center rounded-md px-2.5 hover:bg-background-secondary/60 active:bg-background-secondary"
      onPress={onPress}
    >
      <Text className="text-text-secondary">{label}</Text>
    </Pressable>
  );
}

const writingPlugins = new Map([
  [markdownCommentsPluginId, "Add private comment threads to selected passages in saved documents."],
  [markdownDocumentChatPluginId, "Ask Claude about the current document or an attached selection."],
  [markdownSuggestedEditsPluginId, "Ask Claude for a reviewable edit to a selection or comment thread."],
  [markdownEditorialReviewPluginId, "Ask Claude to review the document and save the findings as comments."],
]);

export function PluginSettingsSection() {
  const installedPersonalPlugins = useValue(personalPlugins.plugins$);
  const plugins = useMarkdownInstalledPlugins();
  const builtInPlugins = useMarkdownBuiltInPlugins().filter(({ plugin }) =>
    __DEV__ && (!writingPlugins.has(plugin.id) || Platform.OS === "macos"),
  );
  const [status, setStatus] = useState<string>();
  if (!__DEV__ && installedPersonalPlugins.length === 0) return null;

  const run = (action: () => Promise<string | undefined>) => {
    action().then(setStatus, (error: unknown) => setStatus(error instanceof Error ? error.message : String(error)));
  };

  return (
    <SettingsSection title="Plugins">
      {Platform.OS === "macos" ? <MarkdownPersonalPluginSettings plugins={installedPersonalPlugins} /> : null}
      {__DEV__ ? <SettingsRow
        description={status ?? "Install a local plugin manifest, then import a preset that configures its rules and toolbar."}
        label="Local Plugins"
      >
        <ChooseButton
          label="Install Plugin…"
          onPress={() => run(async () => {
            const source = await readChosenJson();
            if (!source) return undefined;
            const manifest = parseMarkdownPluginManifest(source);
            installMarkdownPlugin(manifest);
            return `Installed ${manifest.name} ${manifest.version}`;
          })}
        />
        <ChooseButton
          label="Import Preset…"
          onPress={() => run(async () => {
            const source = await readChosenJson();
            if (!source) return undefined;
            applyMarkdownPreset(parseMarkdownPreset(
              source,
              getMarkdownInstalledPlugins().map(({ manifest }) => manifest),
              getActivatedMarkdownPlugins().flatMap(({ commands }) => commands.map(({ id }) => id)),
            ));
            return "Imported preset";
          })}
        />
      </SettingsRow> : null}
      {builtInPlugins.flatMap(({ plugin, enabled, values }) => [
        <SettingsSwitchRow
          description={writingPlugins.get(plugin.id) ?? `Built in ${plugin.version}`}
          key={plugin.id}
          label={plugin.name}
          value={enabled}
          onValueChange={(checked) => setMarkdownPluginEnabled(plugin.id, checked)}
        />,
        ...(enabled ? plugin.settings ?? [] : []).flatMap((setting) => setting.type === "boolean" ? [
          <SettingsSwitchRow
            description={setting.description}
            key={setting.id}
            label={setting.title}
            value={values[setting.id] === true}
            onValueChange={(checked) => setMarkdownPluginSetting(setting.id, checked)}
          />,
        ] : []),
      ])}
      {__DEV__ ? plugins.map(({ enabled, manifest }) => (
        <SettingsSwitchRow
          description={`${manifest.id} ${manifest.version}`}
          key={manifest.id}
          label={manifest.name}
          value={enabled}
          onValueChange={(checked) => setMarkdownPluginEnabled(manifest.id, checked)}
        />
      )) : null}
    </SettingsSection>
  );
}

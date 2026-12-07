import { Platform } from "react-native";
import {
  SettingsSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@legendapp/spark/ui/settings";
import {
  useMarkdownAutosaveSetting,
  useMarkdownFormattingToolbarModeSetting,
} from "../markdownSettings";
import { PluginSettingsSection } from "./PluginSettingsSection";
import { markdownPreferences } from "./settingOptions";

export function GeneralSettingsContent() {
  const autosave = useMarkdownAutosaveSetting();
  const formattingToolbarMode = useMarkdownFormattingToolbarModeSetting();

  return (
    <>
      <SettingsSection title="Editor">
        <SettingsSwitchRow
          description="Save file-backed documents automatically while you edit."
          label={markdownPreferences.autosave.label}
          value={autosave === "enabled"}
          onValueChange={(checked) => markdownPreferences.autosave.set(checked ? "enabled" : "disabled")}
        />
        <SettingsSelectRow
          description="Pick where formatting controls appear while editing."
          label={markdownPreferences.formattingToolbarMode.label}
          options={markdownPreferences.formattingToolbarMode.options}
          value={formattingToolbarMode}
          onValueChange={markdownPreferences.formattingToolbarMode.set}
        />
      </SettingsSection>
      {__DEV__ || Platform.OS === "macos" ? <PluginSettingsSection /> : null}
    </>
  );
}

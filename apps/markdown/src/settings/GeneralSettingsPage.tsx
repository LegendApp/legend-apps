import { Platform } from "react-native";
import {
  SettingsSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@legendapp/spark/ui/settings";
import {
  setMarkdownShowHiddenFilesSetting,
  useMarkdownAutosaveSetting,
  useMarkdownFormattingToolbarModeSetting,
  useMarkdownShowHiddenFilesSetting,
} from "../markdownSettings";
import { PluginSettingsSection } from "./PluginSettingsSection";
import { markdownPreferences } from "./settingOptions";

export function GeneralSettingsContent() {
  const autosave = useMarkdownAutosaveSetting();
  const formattingToolbarMode = useMarkdownFormattingToolbarModeSetting();
  const showHiddenFiles = useMarkdownShowHiddenFilesSetting();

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
      <SettingsSection title="Sidebar">
        <SettingsSwitchRow
          description="Show files and folders whose names start with a dot."
          label="Show Hidden Files"
          value={showHiddenFiles}
          onValueChange={setMarkdownShowHiddenFilesSetting}
        />
      </SettingsSection>
      {__DEV__ || Platform.OS === "macos" ? <PluginSettingsSection /> : null}
    </>
  );
}

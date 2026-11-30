import {
  SettingsSection,
  SettingsSegmentedRow,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@legendapp/spark/ui/settings";
import {
  useMarkdownAutosaveSetting,
  useMarkdownFormattingToolbarModeSetting,
  useMarkdownStartupBehaviorSetting,
} from "../markdownSettings";
import { PluginSettingsSection } from "./PluginSettingsSection";
import { markdownPreferences } from "./settingOptions";
import { ToolbarLayoutEditor } from "./ToolbarLayoutEditor";

export function GeneralSettingsContent() {
  const startupBehavior = useMarkdownStartupBehaviorSetting();
  const autosave = useMarkdownAutosaveSetting();
  const formattingToolbarMode = useMarkdownFormattingToolbarModeSetting();

  return (
    <>
      <SettingsSection title="Editor">
        <SettingsSegmentedRow
          description="Choose the document that appears when Markdown starts."
          label={markdownPreferences.startupBehavior.label}
          options={markdownPreferences.startupBehavior.options}
          value={startupBehavior}
          onValueChange={markdownPreferences.startupBehavior.set}
        />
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
      <SettingsSection title="Toolbar Layout">
        <ToolbarLayoutEditor
          description="Choose the controls and order used by the top and bottom toolbars."
          layoutId="top"
          title={markdownPreferences.topToolbarLayout.label}
        />
        <ToolbarLayoutEditor
          description="Choose the controls and order used by the floating toolbar above selected text."
          layoutId="selection"
          title={markdownPreferences.selectionToolbarLayout.label}
        />
      </SettingsSection>
      {__DEV__ ? <PluginSettingsSection /> : null}
    </>
  );
}

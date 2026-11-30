import { SettingsSection } from "@legendapp/spark/ui/settings";
import { markdownPreferences } from "./settingOptions";
import { ToolbarLayoutEditor } from "./ToolbarLayoutEditor";

export function ToolbarLayoutSettingsContent() {
  return (
    <SettingsSection>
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
  );
}

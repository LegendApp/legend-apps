import { ChromeSettingsSection } from "@legend-apps/appearance-settings";
import { getLegendDisplayThemeFiles, getMarkdownLayoutThemeFiles } from "@legend-apps/theme";
import {
  SettingsSection,
  SettingsSelectRow,
  SettingsSegmentedRow,
} from "@legendapp/spark/ui/settings";
import { useMemo } from "react";
import { Text, View } from "react-native";
import {
  useMarkdownChromeTheme,
  useMarkdownContentWidthSetting,
  useMarkdownDocumentDensitySetting,
  useMarkdownDisplayThemeSetting,
  useMarkdownFontFamilySetting,
  useMarkdownFontSizeSetting,
  useMarkdownLayoutThemeSetting,
  useMarkdownLineHeightSetting,
} from "../markdownSettings";
import { loadMarkdownUserThemesSync } from "../userThemes";
import { displayThemeOptions as getDisplayThemeOptions } from "./preferenceSpecs";
import { markdownPreferences, themeOptions } from "./settingOptions";

function getSelectedThemeValue(options: readonly { value: string }[], selectedTheme: string) {
  return options.some((theme) => theme.value === selectedTheme)
    ? selectedTheme
    : options[0]?.value ?? selectedTheme;
}

export function AppearanceSettingsContent() {
  const userThemeLoadResult = useMemo(() => loadMarkdownUserThemesSync({ force: true }), []);
  const displayThemeOptions = useMemo(
    () => getDisplayThemeOptions(getLegendDisplayThemeFiles()),
    [userThemeLoadResult],
  );
  const layoutThemeOptions = useMemo(
    () => themeOptions(getMarkdownLayoutThemeFiles()),
    [userThemeLoadResult],
  );
  const selectedDisplayTheme = useMarkdownDisplayThemeSetting();
  const selectedLayoutTheme = useMarkdownLayoutThemeSetting();
  const selectedFontFamily = useMarkdownFontFamilySetting();
  const selectedFontSize = useMarkdownFontSizeSetting();
  const selectedLineHeight = useMarkdownLineHeightSetting();
  const selectedContentWidth = useMarkdownContentWidthSetting();
  const selectedDensity = useMarkdownDocumentDensitySetting();
  const chrome = useMarkdownChromeTheme();

  return (
    <>
      <SettingsSection>
        <SettingsSelectRow
          label={markdownPreferences.displayTheme.label}
          options={displayThemeOptions}
          value={getSelectedThemeValue(displayThemeOptions, selectedDisplayTheme)}
          onValueChange={markdownPreferences.displayTheme.setFromSettings}
        />
        {userThemeLoadResult.displayThemes.issues.length > 0 ? (
          <ThemeIssueMessages issues={userThemeLoadResult.displayThemes.issues} />
        ) : null}
        <SettingsSelectRow
          label={markdownPreferences.layoutTheme.label}
          options={layoutThemeOptions}
          value={getSelectedThemeValue(layoutThemeOptions, selectedLayoutTheme)}
          onValueChange={markdownPreferences.layoutTheme.setFromSettings}
        />
        {userThemeLoadResult.layoutThemes.issues.length > 0 ? (
          <ThemeIssueMessages issues={userThemeLoadResult.layoutThemes.issues} />
        ) : null}
      </SettingsSection>
      <ChromeSettingsSection chrome={chrome} onChromeChange={({ titleBarHeight }) => markdownPreferences.titleBarHeight.set(titleBarHeight)} />
      <SettingsSection title="Document">
        <SettingsSegmentedRow
          description="Use the theme typeface, a serif reading face, or a fixed-width face."
          label={markdownPreferences.fontFamily.label}
          options={markdownPreferences.fontFamily.options}
          value={selectedFontFamily}
          onValueChange={markdownPreferences.fontFamily.set}
        />
        <SettingsSelectRow
          description="Adjust the base text size for the editor."
          label={markdownPreferences.fontSize.label}
          options={markdownPreferences.fontSize.options}
          value={selectedFontSize}
          onValueChange={markdownPreferences.fontSize.set}
        />
        <SettingsSelectRow
          description="Change vertical rhythm for dense editing or slower reading."
          label={markdownPreferences.lineHeight.label}
          options={markdownPreferences.lineHeight.options}
          value={selectedLineHeight}
          onValueChange={markdownPreferences.lineHeight.set}
        />
        <SettingsSelectRow
          description="Set the maximum width used by the document body."
          label={markdownPreferences.contentWidth.label}
          options={markdownPreferences.contentWidth.options}
          value={selectedContentWidth}
          onValueChange={markdownPreferences.contentWidth.set}
        />
        <SettingsSelectRow
          description="Control the outer padding and spacing between blocks."
          label={markdownPreferences.density.label}
          options={markdownPreferences.density.options}
          value={selectedDensity}
          onValueChange={markdownPreferences.density.set}
        />
      </SettingsSection>
    </>
  );
}

function ThemeIssueMessages({ issues }: { issues: readonly { filename: string; message: string }[] }) {
  return (
    <View className="gap-1 px-4 pb-3.5">
      {issues.map((issue) => (
        <Text className="text-sm text-text-secondary" key={`${issue.filename}-${issue.message}`}>
          {issue.filename}: {issue.message}
        </Text>
      ))}
    </View>
  );
}

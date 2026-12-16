import { resolveMarkdownDisplayTheme } from "../markdownDisplayTheme";
import checkedInSchema from "../../schema/preferences.v1.schema.json";
import { markdownPreferences } from "../settings/settingOptions";
import { localSettingsActions, preferenceSpecs } from "../settings/preferenceSpecs";
import { markdownPreferencesSchema } from "../settings/preferencesSchema";

it("publishes the versioned preset schema from the Settings catalog without local actions or internal state", () => {
  expect(markdownPreferencesSchema).toEqual(checkedInSchema);
  expect(checkedInSchema.properties.version.const).toBe(1);
  const portableKeys = [
    "displayTheme", "layoutTheme", "fontFamily", "fontSize", "lineHeight", "contentWidth",
    "density", "formattingToolbarMode", "autosave", "titleBarHeight",
    "topToolbarLayout", "selectionToolbarLayout",
  ];
  expect(Object.keys(checkedInSchema.properties.preferences.properties)).toEqual(portableKeys);
  expect(Object.keys(markdownPreferences)).toEqual(portableKeys);
  expect(Object.keys(localSettingsActions)).toEqual(["userThemes", "hotkeys", "pluginInstall", "pluginManagement", "sidebar"]);
  expect(checkedInSchema.properties.preferences.additionalProperties).toBe(false);
  for (const [key, spec] of Object.entries(preferenceSpecs)) {
    expect(spec.isValue(spec.schema.default)).toBe(true);
    expect(markdownPreferences[key as keyof typeof markdownPreferences].read()).toEqual(spec.schema.default);
  }
});

it("follows the system by default and preserves explicit themes", () => {
  const setting = preferenceSpecs.displayTheme.defaultValue;
  expect(resolveMarkdownDisplayTheme(setting, "dark")).toBe("dark");
  expect(resolveMarkdownDisplayTheme(setting, "light")).toBe("light");
  expect(resolveMarkdownDisplayTheme("light", "dark")).toBe("light");
  expect(resolveMarkdownDisplayTheme("custom", "light")).toBe("custom");
});

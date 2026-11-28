import { legendDisplayThemeFiles, markdownLayoutThemeFiles } from "@legend-apps/theme";
import {
  getMarkdownAutosaveSetting,
  getMarkdownContentWidthSetting,
  getMarkdownDisplayThemeSetting,
  getMarkdownDocumentDensitySetting,
  getMarkdownFontFamilySetting,
  getMarkdownFontSizeSetting,
  getMarkdownFormattingToolbarModeSetting,
  getMarkdownLayoutThemeSetting,
  getMarkdownLineHeightSetting,
  getMarkdownStartupBehaviorSetting,
  setMarkdownAutosaveSetting,
  setMarkdownContentWidthSetting,
  setMarkdownDisplayThemeSetting,
  setMarkdownDocumentDensitySetting,
  setMarkdownFontFamilySetting,
  setMarkdownFontSizeSetting,
  setMarkdownFormattingToolbarModeSetting,
  setMarkdownLayoutThemeSetting,
  setMarkdownLineHeightSetting,
  setMarkdownStartupBehaviorSetting,
} from "../markdownSettings";

export function themeOptions(themes: readonly { name: string }[]) {
  return themes.map(({ name }) => ({
    label: name.split(/[-_\s]+/).filter(Boolean).map(part => part[0]!.toUpperCase() + part.slice(1)).join(" "),
    value: name,
  }));
}

const fontFamilyOptions = [
  { label: "Theme", value: "system" },
  { label: "Serif", value: "serif" },
  { label: "Mono", value: "mono" },
] as const;

const fontSizeOptions = [
  { label: "Small", value: "small" },
  { label: "Default", value: "default" },
  { label: "Large", value: "large" },
  { label: "XL", value: "xlarge" },
] as const;

const lineHeightOptions = [
  { label: "Compact", value: "compact" },
  { label: "Normal", value: "normal" },
  { label: "Relaxed", value: "relaxed" },
] as const;

const contentWidthOptions = [
  { label: "Narrow", value: "narrow" },
  { label: "Standard", value: "standard" },
  { label: "Wide", value: "wide" },
  { label: "Full", value: "full" },
] as const;

const densityOptions = [
  { label: "Compact", value: "compact" },
  { label: "Comfortable", value: "comfortable" },
  { label: "Spacious", value: "spacious" },
] as const;

const formattingToolbarModeOptions = [
  { label: "Floating", value: "selection" },
  { label: "Top", value: "top" },
  { label: "Bottom", value: "bottom" },
  { label: "Hidden", value: "hidden" },
] as const;

const startupBehaviorOptions = [
  { label: "New", value: "newDocument" },
  { label: "Last", value: "lastDocument" },
] as const;

const autosaveOptions = [
  { label: "On", value: "enabled" },
  { label: "Off", value: "disabled" },
] as const;

function preference<T extends string>(
  label: string,
  options: readonly { label: string; value: T }[],
  read: () => T,
  write: (value: T) => void,
  applyOnly = false,
) {
  return {
    label, options, read, applyOnly,
    set(value: string) {
      const option = options.find(option => option.value === value);
      if (option) write(option.value);
    },
  };
}

// Themes here come from the bundled catalogs. Settings also offers locally installed themes.
export const markdownPreferences = {
  displayTheme: preference("Display Theme", themeOptions(legendDisplayThemeFiles), getMarkdownDisplayThemeSetting, setMarkdownDisplayThemeSetting),
  layoutTheme: preference("Layout Theme", themeOptions(markdownLayoutThemeFiles), getMarkdownLayoutThemeSetting, setMarkdownLayoutThemeSetting),
  fontFamily: preference("Font", fontFamilyOptions, getMarkdownFontFamilySetting, setMarkdownFontFamilySetting),
  fontSize: preference("Font Size", fontSizeOptions, getMarkdownFontSizeSetting, setMarkdownFontSizeSetting),
  lineHeight: preference("Line Height", lineHeightOptions, getMarkdownLineHeightSetting, setMarkdownLineHeightSetting),
  contentWidth: preference("Maximum Width", contentWidthOptions, getMarkdownContentWidthSetting, setMarkdownContentWidthSetting),
  density: preference("Density", densityOptions, getMarkdownDocumentDensitySetting, setMarkdownDocumentDensitySetting),
  formattingToolbarMode: preference("Formatting Toolbar", formattingToolbarModeOptions, getMarkdownFormattingToolbarModeSetting, setMarkdownFormattingToolbarModeSetting),
  startupBehavior: preference("Startup", startupBehaviorOptions, getMarkdownStartupBehaviorSetting, setMarkdownStartupBehaviorSetting, true),
  autosave: preference("Autosave", autosaveOptions, getMarkdownAutosaveSetting, setMarkdownAutosaveSetting, true),
};

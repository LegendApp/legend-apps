import { titleBarHeightOptions } from "../../../../packages/appearance-settings/src/chromeOptions";
import { generatedDisplayThemeFiles, generatedMarkdownLayoutThemeFiles } from "../../../../packages/theme/src/generatedThemes";
import { getDefaultMarkdownToolbarLayout, isMarkdownToolbarItemId, type MarkdownToolbarLayoutId } from "../markdownToolbarLayout";
import { markdownToolbarItemIds, markdownToolbarItemMap, type MarkdownToolbarItemId } from "../markdownToolbarItems";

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

function choice<const Value extends string>(
  label: string,
  options: readonly { label: string; value: Value }[],
  defaultValue: Value,
  mode: "preview" | "apply" = "preview",
) {
  return {
    label, options, defaultValue, mode,
    isValue(value: unknown): value is Value {
      return options.some(option => option.value === value);
    },
    valueLabel: (value: string) => options.find(option => option.value === value)?.label ?? "Custom theme",
    promptOptions: options.map(option => `${JSON.stringify(option.value)} (${option.label})`).join(", "),
    schema: { type: "string", enum: options.map(option => option.value), default: defaultValue },
  };
}

const titleBarHeightRange = { minimum: 28, maximum: 80 };

export function isTitleBarHeight(value: unknown): value is number {
  return typeof value === "number" && value >= titleBarHeightRange.minimum && value <= titleBarHeightRange.maximum;
}

function toolbar(label: string, layout: MarkdownToolbarLayoutId) {
  return {
    label, mode: "apply" as const,
    isValue(value: unknown): value is MarkdownToolbarItemId[] {
      return Array.isArray(value) && value.length <= markdownToolbarItemIds.length &&
        value.every(isMarkdownToolbarItemId) && new Set(value).size === value.length;
    },
    valueLabel: (ids: readonly MarkdownToolbarItemId[]) => ids.map(id => markdownToolbarItemMap[id].accessibilityLabel).join(", ") || "No controls",
    promptOptions: `A JSON array of unique IDs in the order the controls should appear: ${markdownToolbarItemIds.join(", ")}. Omitted controls are hidden.`,
    schema: {
      type: "array",
      uniqueItems: true,
      items: { type: "string", enum: markdownToolbarItemIds },
      default: getDefaultMarkdownToolbarLayout(layout).shown,
    },
  };
}

export const preferenceSpecs = {
  displayTheme: choice("Display Theme", themeOptions(generatedDisplayThemeFiles), "light"),
  layoutTheme: choice("Layout Theme", themeOptions(generatedMarkdownLayoutThemeFiles), "default"),
  fontFamily: choice("Font", fontFamilyOptions, "system"),
  fontSize: choice("Font Size", fontSizeOptions, "default"),
  lineHeight: choice("Line Height", lineHeightOptions, "normal"),
  contentWidth: choice("Maximum Width", contentWidthOptions, "standard"),
  density: choice("Density", densityOptions, "comfortable"),
  formattingToolbarMode: choice("Formatting Toolbar", formattingToolbarModeOptions, "selection"),
  startupBehavior: choice("Startup", startupBehaviorOptions, "newDocument", "apply"),
  autosave: choice("Autosave", autosaveOptions, "enabled", "apply"),
  titleBarHeight: {
    label: "Title Bar", mode: "apply" as const,
    isValue: isTitleBarHeight,
    valueLabel: (value: number) => titleBarHeightOptions.find(option => Number(option.value) === value)?.label ?? `${value} pt`,
    promptOptions: `A number from ${titleBarHeightRange.minimum} to ${titleBarHeightRange.maximum} points. Presets: ${titleBarHeightOptions.map(option => `${option.value} (${option.label})`).join(", ")}.`,
    schema: { type: "number", ...titleBarHeightRange, default: Number(titleBarHeightOptions[0].value) },
  },
  topToolbarLayout: toolbar("Top and Bottom Toolbars", "top"),
  selectionToolbarLayout: toolbar("Floating Toolbar", "selection"),
};

export const localSettingsActions = {
  userThemes: "Choose locally installed themes in Settings → Appearance → Display Theme or Layout Theme.",
  hotkeys: "Record or reset shortcuts in Settings → Hotkeys. The user chooses the keys locally.",
  pluginInstall: "Open Settings → General → Plugins to install or import with the local chooser.",
  pluginManagement: "Open Settings → General → Plugins to enable or disable a plugin or change the options it provides there.",
  sidebar: "Use the Show Sidebar or Hide Sidebar button to change this window's sidebar. Add or remove folders in the sidebar using the local controls.",
};

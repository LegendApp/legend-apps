import { preferenceSpecs } from "./preferenceSpecs";
import {
  getMarkdownAutosaveSetting,
  getMarkdownChromeTheme,
  getMarkdownToolbarLayoutSetting,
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
  setMarkdownChromeTheme,
  setMarkdownToolbarLayoutSetting,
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

export { themeOptions } from "./preferenceSpecs";

function preference<T, Spec extends { isValue(value: unknown): value is T; valueLabel(value: T): string }>(
  spec: Spec,
  read: () => T,
  write: (value: NoInfer<T>) => void,
) {
  return {
    ...spec,
    read,
    setFromSettings: write,
    labelValue(value: unknown) {
      return spec.isValue(value) ? spec.valueLabel(value) : "Custom theme";
    },
    set(value: unknown) {
      if (spec.isValue(value)) write(value);
    },
  };
}

export const markdownPreferences = {
  displayTheme: preference(preferenceSpecs.displayTheme, getMarkdownDisplayThemeSetting, setMarkdownDisplayThemeSetting),
  layoutTheme: preference(preferenceSpecs.layoutTheme, getMarkdownLayoutThemeSetting, setMarkdownLayoutThemeSetting),
  fontFamily: preference(preferenceSpecs.fontFamily, getMarkdownFontFamilySetting, setMarkdownFontFamilySetting),
  fontSize: preference(preferenceSpecs.fontSize, getMarkdownFontSizeSetting, setMarkdownFontSizeSetting),
  lineHeight: preference(preferenceSpecs.lineHeight, getMarkdownLineHeightSetting, setMarkdownLineHeightSetting),
  contentWidth: preference(preferenceSpecs.contentWidth, getMarkdownContentWidthSetting, setMarkdownContentWidthSetting),
  density: preference(preferenceSpecs.density, getMarkdownDocumentDensitySetting, setMarkdownDocumentDensitySetting),
  formattingToolbarMode: preference(preferenceSpecs.formattingToolbarMode, getMarkdownFormattingToolbarModeSetting, setMarkdownFormattingToolbarModeSetting),
  startupBehavior: preference(preferenceSpecs.startupBehavior, getMarkdownStartupBehaviorSetting, setMarkdownStartupBehaviorSetting),
  autosave: preference(preferenceSpecs.autosave, getMarkdownAutosaveSetting, setMarkdownAutosaveSetting),
  titleBarHeight: preference(preferenceSpecs.titleBarHeight,
    () => getMarkdownChromeTheme().titleBarHeight,
    titleBarHeight => setMarkdownChromeTheme({ ...getMarkdownChromeTheme(), titleBarHeight })),
  topToolbarLayout: preference(preferenceSpecs.topToolbarLayout,
    () => getMarkdownToolbarLayoutSetting("top").shown,
    shown => setMarkdownToolbarLayoutSetting("top", { shown })),
  selectionToolbarLayout: preference(preferenceSpecs.selectionToolbarLayout,
    () => getMarkdownToolbarLayoutSetting("selection").shown,
    shown => setMarkdownToolbarLayoutSetting("selection", { shown })),
} satisfies Record<keyof typeof preferenceSpecs, { read(): unknown; set(value: unknown): void }>;

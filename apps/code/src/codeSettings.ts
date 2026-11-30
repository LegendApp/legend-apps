import { createObservableSettings } from "@legend-apps/storage";
import {
  normalizeBooleanSetting,
  normalizeSourceFontFamily,
  normalizeSourceFontSize,
  sourceFontFamilyOptions,
  sourceFontSizeOptions,
  type SourceFontFamilySetting,
} from "@legend-apps/syntax-settings/values";
import {
  defaultSyntaxThemeName,
  getSyntaxTheme,
  normalizeSyntaxThemeName,
  type SyntaxTheme,
} from "@legend-apps/syntax-parser";
import { useValue } from "@legendapp/state/react";

export type CodeSettingsFile = {
  fontFamily?: CodeFontFamilySetting;
  fontSize?: number;
  highlightActiveLine?: boolean;
  sidebarOpen?: boolean;
  syntaxHighlightingEnabled?: boolean;
  syntaxTheme: string;
};

export type CodeFontFamilySetting = SourceFontFamilySetting;

export const codeFontFamilyOptions = sourceFontFamilyOptions;
export const codeFontSizeOptions = sourceFontSizeOptions;
export const defaultCodeFontFamily: CodeFontFamilySetting = "Menlo";
export const defaultCodeFontSize = 13;
export const defaultCodeSyntaxHighlightingEnabled = true;

function normalizeCodeFontFamily(fontFamily: unknown): CodeFontFamilySetting {
  return normalizeSourceFontFamily(fontFamily, defaultCodeFontFamily);
}

function normalizeCodeFontSize(fontSize: unknown): number {
  return normalizeSourceFontSize(fontSize, defaultCodeFontSize);
}

const codeSettings = createObservableSettings({
  fields: {
    fontFamily: {
      defaultValue: defaultCodeFontFamily,
      normalize: normalizeCodeFontFamily,
    },
    fontSize: {
      defaultValue: defaultCodeFontSize,
      normalize: normalizeCodeFontSize,
    },
    highlightActiveLine: {
      defaultValue: true,
      normalize: (value) => normalizeBooleanSetting(value, true),
    },
    sidebarOpen: {
      defaultValue: true,
      normalize: (value) => normalizeBooleanSetting(value, true),
    },
    syntaxHighlightingEnabled: {
      defaultValue: defaultCodeSyntaxHighlightingEnabled,
      normalize: (value) => normalizeBooleanSetting(value, defaultCodeSyntaxHighlightingEnabled),
    },
    syntaxTheme: {
      defaultValue: defaultSyntaxThemeName,
      normalize: normalizeSyntaxThemeName,
    },
  },
  filename: "settings",
});
const fontFamilySetting = codeSettings.field("fontFamily");
const fontSizeSetting = codeSettings.field("fontSize");
const highlightActiveLineSetting = codeSettings.field("highlightActiveLine");
const sidebarOpenSetting = codeSettings.field("sidebarOpen");
const syntaxHighlightingEnabledSetting = codeSettings.field("syntaxHighlightingEnabled");
const syntaxThemeSetting = codeSettings.field("syntaxTheme");
export const codeSettings$ = codeSettings.settings$;

export function getCodeFontFamilySetting(): CodeFontFamilySetting {
  return fontFamilySetting.get();
}

export function getCodeFontSizeSetting(): number {
  return fontSizeSetting.get();
}

/** Whether folder and workspace windows open with the sidebar shown. */
export function getCodeSidebarOpenSetting(): boolean {
  return sidebarOpenSetting.get();
}

export function setCodeSidebarOpenSetting(open: boolean) {
  sidebarOpenSetting.set(open);
}

export function getCodeSyntaxHighlightingEnabledSetting(): boolean {
  return syntaxHighlightingEnabledSetting.get();
}

export function getCodeSyntaxThemeSetting(): string {
  return syntaxThemeSetting.get();
}

export function getCodeSyntaxTheme(): SyntaxTheme {
  return getSyntaxTheme(getCodeSyntaxThemeSetting());
}

export function useCodeFontFamilySetting(): CodeFontFamilySetting {
  return normalizeCodeFontFamily(useValue(codeSettings$.fontFamily));
}

export function useCodeFontSizeSetting(): number {
  return normalizeCodeFontSize(useValue(codeSettings$.fontSize));
}

export function useCodeHighlightActiveLineSetting(): boolean {
  return highlightActiveLineSetting.use();
}

export function useCodeSyntaxHighlightingEnabledSetting(): boolean {
  return normalizeBooleanSetting(useValue(codeSettings$.syntaxHighlightingEnabled), defaultCodeSyntaxHighlightingEnabled);
}

export function useCodeSyntaxThemeSetting(): string {
  return normalizeSyntaxThemeName(useValue(codeSettings$.syntaxTheme));
}

export function useCodeSyntaxTheme(): SyntaxTheme {
  return getSyntaxTheme(useCodeSyntaxThemeSetting());
}

export function setCodeFontFamilySetting(fontFamily: CodeFontFamilySetting) {
  fontFamilySetting.set(fontFamily);
}

export function setCodeFontSizeSetting(fontSize: number) {
  fontSizeSetting.set(fontSize);
}

export function setCodeHighlightActiveLineSetting(enabled: boolean) {
  highlightActiveLineSetting.set(enabled);
}

export function setCodeSyntaxHighlightingEnabledSetting(enabled: boolean) {
  syntaxHighlightingEnabledSetting.set(enabled);
}

export function setCodeSyntaxThemeSetting(syntaxTheme: string) {
  syntaxThemeSetting.set(syntaxTheme);
}

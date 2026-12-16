import { Appearance, useColorScheme } from "react-native";

export function resolveMarkdownDisplayTheme(setting: string, scheme = Appearance.getColorScheme()) {
  return setting === "system" ? (scheme === "dark" ? "dark" : "light") : setting;
}

export function useResolvedMarkdownDisplayTheme(setting: string) {
  return resolveMarkdownDisplayTheme(setting, useColorScheme());
}

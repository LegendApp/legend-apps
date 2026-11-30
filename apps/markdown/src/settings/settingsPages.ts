export type SettingsPage = "general" | "appearance" | "hotkeys" | "toolbar-layout";

export function isSettingsPage(value: string): value is SettingsPage {
  return value === "general" || value === "appearance" || value === "hotkeys" || value === "toolbar-layout";
}

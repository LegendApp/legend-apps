// Legend Apps interface colors for each appearance. They match the shell stylesheet's semantic
// classes and the default display themes, for apps that style React Native views without Uniwind.
// This module has no imports, so consumers get the colors without the app shell or Markdown theming.
export const uiColors = {
  light: {
    background: "#f5f6f8",
    foreground: "#111827",
    muted: "#6b7280",
    surface: "#ffffff",
    surfaceMuted: "#f3f4f6",
    border: "#d1d5db",
    primary: "#2563eb",
    danger: "#b42318",
  },
  dark: {
    background: "#191A1B",
    foreground: "#f5f5f5",
    muted: "#a3a3a3",
    surface: "#242526",
    surfaceMuted: "#2d2e30",
    border: "#3e4042",
    primary: "#60a5fa",
    danger: "#f87171",
  },
} as const;

export type UIColors = { [Key in keyof typeof uiColors.light]: string };

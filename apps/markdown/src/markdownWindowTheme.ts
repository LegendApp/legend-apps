import { useResolvedMarkdownDisplayTheme } from "./markdownDisplayTheme";
import { getLegendDisplayTheme, type LegendDisplayTheme } from "@legend-apps/theme";
import { createContext, useContext } from "react";
import { useMarkdownDisplayThemeSetting } from "./markdownSettings";

export const MarkdownWindowTheme = createContext<LegendDisplayTheme | null>(null);

export function useMarkdownWindowTheme() {
  const theme = useContext(MarkdownWindowTheme);
  const storedTheme = useResolvedMarkdownDisplayTheme(useMarkdownDisplayThemeSetting());
  return theme ?? getLegendDisplayTheme(storedTheme);
}

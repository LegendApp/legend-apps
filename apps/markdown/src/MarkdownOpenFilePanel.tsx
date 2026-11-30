import { WorkspaceFileSearch, type WorkspaceFileSearchProps } from "@legend-apps/workspace/file-search";
import { useValue } from "@legendapp/state/react";
import { useMemo } from "react";
import { markdownAppMetadata$ } from "./appMetadata";
import { isMarkdownPath } from "./markdownFiles";
import { markdownHotkeyRouter } from "./markdownHotkeys";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export { openFilePanelMinHeight } from "@legend-apps/workspace/file-search";

type MarkdownOpenFilePanelProps = Omit<WorkspaceFileSearchProps, "acceptsPath" | "colors" | "label" | "recentPaths" | "router" | "searchLabel">;

export function MarkdownOpenFilePanel(props: MarkdownOpenFilePanelProps) {
  const { colors } = useMarkdownWindowTheme();
  const recentFiles = useValue(markdownAppMetadata$.recentFiles);
  const recentPaths = useMemo(() => recentFiles?.map(file => file.path) ?? [], [recentFiles]);
  return (
    <WorkspaceFileSearch
      {...props}
      acceptsPath={isMarkdownPath}
      colors={colors}
      label="Open File"
      recentPaths={recentPaths}
      router={markdownHotkeyRouter}
      searchLabel="Search Markdown files"
    />
  );
}

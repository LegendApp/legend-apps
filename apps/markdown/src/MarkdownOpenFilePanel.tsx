import { WorkspaceFileSearch, type WorkspaceFileSearchProps } from "@legend-apps/workspace/file-search";
import { getRecentMarkdownFiles } from "./appMetadata";
import { isMarkdownPath } from "./markdownFiles";
import { markdownHotkeyRouter } from "./markdownHotkeys";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

export { openFilePanelMinHeight } from "@legend-apps/workspace/file-search";

type MarkdownOpenFilePanelProps = Omit<WorkspaceFileSearchProps, "acceptsPath" | "colors" | "getRecentPaths" | "label" | "router" | "searchLabel">;

const getRecentPaths = () => getRecentMarkdownFiles().map(file => file.path);

export function MarkdownOpenFilePanel(props: MarkdownOpenFilePanelProps) {
  const { colors } = useMarkdownWindowTheme();
  return (
    <WorkspaceFileSearch
      {...props}
      acceptsPath={isMarkdownPath}
      colors={colors}
      getRecentPaths={getRecentPaths}
      label="Open File"
      router={markdownHotkeyRouter}
      searchLabel="Search Markdown files"
    />
  );
}

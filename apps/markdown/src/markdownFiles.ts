import { openFileDialog } from "@legendapp/spark/dialogs";
import { stat } from "@legendapp/spark/files";
import { getLaunchDocumentPath } from "@legendapp/spark/app/documents";
import { markdownFileTypes } from "./appConstants";

export const newMarkdownDocumentLaunchArgument = "--markdown-new-document";

export function isMarkdownPath(path: string) {
  return markdownFileTypes.includes(getMarkdownFilenameParts(path).extension.slice(1).toLowerCase());
}

export async function chooseMarkdownFileOrFolder(windowId?: string) {
  const result = await openFileDialog({
    filters: [{ extensions: markdownFileTypes }],
    macos: { mixedSelection: true },
    selection: "files",
    windowId,
  });
  const path = result.canceled ? undefined : result.paths[0];
  if (!path) return;
  if ((await stat(path)).type === "directory") return { kind: "folder" as const, path: normalizePath(path) };
  if (isMarkdownPath(path)) return { kind: "file" as const, path };
  throw new Error(`Choose a Markdown file (${markdownFileTypes.map(type => `.${type}`).join(", ")}) or folder.`);
}

export function shouldLaunchNewMarkdownDocument(launchArguments: string[] | undefined) {
  return launchArguments?.includes(newMarkdownDocumentLaunchArgument) ?? false;
}

export function getLaunchMarkdownFile(launchArguments: string[] | undefined) {
  const path = getLaunchDocumentPath({
    isDocumentPath: isMarkdownPath,
    launchArguments,
  });
  // AppKit also replays a launch argument as an open request with a standardized path. Match it so both open one tab.
  return path?.startsWith("/") ? normalizePath(path) : path;
}

export function normalizePath(path: string) {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return `/${parts.join("/")}`;
}

export function getDirectory(path: string) {
  const separatorIndex = path.lastIndexOf("/");
  return separatorIndex > 0 ? path.slice(0, separatorIndex) : undefined;
}

export function getFilename(path: string) {
  const separatorIndex = path.lastIndexOf("/");
  return separatorIndex >= 0 ? path.slice(separatorIndex + 1) : path;
}

export function validateMarkdownTitle(title: string) {
  const trimmed = title.trim();
  if (!trimmed) throw new Error("Enter a filename.");
  if (trimmed === "." || trimmed === ".." || /[/:\x00-\x1f\x7f]/.test(title)) {
    throw new Error("Choose a valid filename without slashes, colons, or control characters.");
  }
  return trimmed;
}

export function getMarkdownFilenameParts(path: string) {
  const name = getFilename(path);
  const separator = name.lastIndexOf(".");
  return separator < 0
    ? { basename: name, extension: "" }
    : { basename: name.slice(0, separator), extension: name.slice(separator) };
}

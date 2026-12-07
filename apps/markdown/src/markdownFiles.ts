import { getLaunchDocumentPath } from "@legendapp/spark/app/documents";
import { markdownFileTypes } from "./appConstants";

export const newMarkdownDocumentLaunchArgument = "--markdown-new-document";

export function isMarkdownPath(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  return extension !== undefined && markdownFileTypes.includes(extension);
}

export function shouldLaunchNewMarkdownDocument(launchArguments: string[] | undefined) {
  return launchArguments?.includes(newMarkdownDocumentLaunchArgument) ?? false;
}

export function getLaunchMarkdownFile(launchArguments: string[] | undefined) {
  return getLaunchDocumentPath({
    isDocumentPath: isMarkdownPath,
    launchArguments,
  });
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

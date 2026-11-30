import type { MenuAction } from "@legendapp/spark/menus";
import type { PrepareMarkdownFileRename } from "@legend-apps/markdown-document";
import { createDocumentWindowRegistry } from "@legend-apps/workspace";

export type MarkdownMenuHandlers = Record<string, (action: MenuAction) => unknown>;

type RecentDocumentHandler = (path: string) => void;

const menuHandlerWindows = createDocumentWindowRegistry<{ handlers: MarkdownMenuHandlers; refreshMenuState: () => void }>();
const recentDocumentWindows = new Map<string, RecentDocumentHandler>();
const pendingDocuments = new Map<string, Set<string>>();

export function registerMarkdownEditorMenuHandlers(windowId: string, handlers: MarkdownMenuHandlers, refreshMenuState: () => void) {
  return menuHandlerWindows.register(windowId, { handlers, refreshMenuState });
}

export function refreshMarkdownEditorMenuState() {
  const target = menuHandlerWindows.active();
  target?.refreshMenuState();
  return !!target;
}

/** Dispatches to the most recently focused editor window. */
export function dispatchMarkdownEditorMenuAction(action: MenuAction) {
  const handler = menuHandlerWindows.active()?.handlers[action.itemId];
  if (!handler) {
    return false;
  }

  handler(action);
  return true;
}

export function registerMarkdownEditorRecentDocumentHandler(windowId: string, handler: RecentDocumentHandler) {
  recentDocumentWindows.set(windowId, handler);
  const paths = pendingDocuments.get(windowId);
  pendingDocuments.delete(windowId);
  paths?.forEach(path => handler(path));
  return () => { if (recentDocumentWindows.get(windowId) === handler) recentDocumentWindows.delete(windowId); };
}

export function openMarkdownDocumentInWindow(windowId: string, path: string) {
  const handler = recentDocumentWindows.get(windowId);
  if (handler) handler(path);
  else {
    const paths = pendingDocuments.get(windowId) ?? new Set<string>();
    paths.add(path);
    pendingDocuments.set(windowId, paths);
  }
}

export function clearPendingMarkdownDocuments(windowId: string) {
  pendingDocuments.delete(windowId);
}

const fileRenameHandlers = new Set<PrepareMarkdownFileRename>();

export function registerMarkdownFileRenameHandler(handler: PrepareMarkdownFileRename) {
  fileRenameHandlers.add(handler);
  return () => { fileRenameHandlers.delete(handler); };
}

export function prepareMarkdownFileRename(from: string, to: string) {
  const finishers = Array.from(fileRenameHandlers, handler => handler(from, to));
  return () => finishers.forEach(finish => finish?.());
}

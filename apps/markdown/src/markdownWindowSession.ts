import { createPaneLayout, parsePaneLayout, type PaneLayout, type WorkspaceWindowState } from "@legend-apps/workspace";
import { nativeMarkdownDocumentAdapter } from "@legend-apps/markdown-document";
import { pathExists } from "@legend-apps/storage";
import { editorWindowIdentifier } from "./appConstants";
import { createEmptyTab, isEmptyTab } from "./MarkdownEmptyTab";
import { isMarkdownDraft } from "./markdownDrafts";
import { getLastMarkdownDocumentPath, getMarkdownPaneLayoutSetting, getMarkdownSidebarFoldersSetting, getMarkdownSidebarOpenSetting } from "./markdownSettings";
import { stageMarkdownQuitChanges } from "./markdownQuitChanges";
import { markdownStorage } from "./markdownStorage";

export type MarkdownWindowSession = {
  id: string;
  layout: PaneLayout | null;
} & Pick<WorkspaceWindowState, "files" | "folders" | "sidebarOpen" | "workspacePath">;

export const unadoptedMarkdownWindows = new Map<string, MarkdownWindowSession>();

// Window props cross the native bridge, so keep the pending promise here, keyed by the restored window.
const sidebarRestoration = new Map<string, Promise<void>>();

export function pendingSidebarRestoration(id: string) {
  return sidebarRestoration.get(id);
}

export function deferRestoredSidebar(id: string) {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  sidebarRestoration.set(id, pending);
  return () => {
    if (sidebarRestoration.get(id) === pending) sidebarRestoration.delete(id);
    release();
  };
}

const sessionFile = "open-windows.json";
const editorId = new RegExp(`^${editorWindowIdentifier}(?:-[1-9][0-9]*)?$`);

export function isMarkdownEditorWindowId(id: string) {
  return id.length <= 100 && editorId.test(id);
}

function paths(value: unknown) {
  return Array.isArray(value) ? value.filter((path): path is string => typeof path === "string" && path.length > 0) : [];
}

function parseSession(value: unknown): MarkdownWindowSession[] {
  if (!Array.isArray(value)) return [];
  const windows = new Map<string, MarkdownWindowSession>();
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") continue;
    const { id, files, folders, layout, sidebarOpen, workspacePath } = candidate as Record<string, unknown>;
    if (typeof id !== "string" || !isMarkdownEditorWindowId(id) || windows.has(id)) continue;
    windows.set(id, {
      id, layout: parsePaneLayout(layout) ?? null, files: paths(files), folders: paths(folders),
      sidebarOpen: sidebarOpen === true, workspacePath: typeof workspacePath === "string" && workspacePath ? workspacePath : null,
    });
  }
  return [...windows.values()];
}

export function readMarkdownWindowSession(): MarkdownWindowSession[] {
  const saved = markdownStorage.read(sessionFile, { format: "text" });
  if (saved !== undefined) {
    let value: unknown;
    try {
      value = JSON.parse(saved);
    } catch {
      return [];
    }
    return parseSession(value);
  }
  if (pathExists(markdownStorage.file(sessionFile).uri)) return [];

  const layout = getMarkdownPaneLayoutSetting();
  const folders = getMarkdownSidebarFoldersSetting();
  // An explicitly saved empty pane is a session. Only older profiles need the last-file fallback.
  const lastFile = layout ? null : getLastMarkdownDocumentPath();
  if (!layout && !folders.length && !lastFile) return [];
  return [{
    id: editorWindowIdentifier, layout: layout ?? null, folders, files: lastFile ? [lastFile] : [],
    sidebarOpen: folders.length > 0 && getMarkdownSidebarOpenSetting(), workspacePath: null,
  }];
}

export function stageMarkdownWindowSession(windows: MarkdownWindowSession[], focusedId: string | undefined, drafts: string[]) {
  const ordered = windows.filter(window => window.id !== focusedId);
  const focused = windows.find(window => window.id === focusedId);
  if (focused) ordered.push(focused);
  return stageMarkdownQuitChanges(sessionFile, JSON.stringify(ordered), drafts);
}

function mapTabs(layout: PaneLayout, map: (path: string) => string): PaneLayout {
  return {
    ...layout,
    panes: Object.fromEntries(Object.entries(layout.panes).map(([id, tabs]) => {
      const paths = tabs.paths.map(map);
      return [id, { paths, active: tabs.active ? paths[tabs.paths.indexOf(tabs.active)] ?? null : null }];
    })),
  };
}

export function captureMarkdownWindow(id: string, state: WorkspaceWindowState, layout: PaneLayout): MarkdownWindowSession {
  const { files, folders, sidebarOpen, workspacePath } = state;
  return {
    id, files, folders, sidebarOpen, workspacePath,
    layout: mapTabs(layout, path => isMarkdownDraft(path) ? createEmptyTab() : path),
  };
}

export function restoreMarkdownPanes(session: MarkdownWindowSession) {
  const saved = session.layout ?? createPaneLayout({ active: session.files[0] ?? null, paths: session.files });
  return mapTabs(saved, path => isEmptyTab(path) || isMarkdownDraft(path) ? createEmptyTab() : path);
}

/** Starts reading the documents a restored window shows first while the window opens. */
export function preloadMarkdownWindow(session: MarkdownWindowSession) {
  for (const { active } of Object.values(restoreMarkdownPanes(session).panes)) {
    if (active && !isEmptyTab(active)) nativeMarkdownDocumentAdapter.preload(active);
  }
}

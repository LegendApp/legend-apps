import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { confirm } from "@legendapp/spark/dialogs";
import { exists, mkdir, writeChunks, writeTextIfUnchanged } from "@legendapp/spark/files";
import { findWorkspaceRoot } from "@legend-apps/workspace";
import { createContext, useCallback, useMemo, useRef } from "react";
import type { SearchLocation } from "./MarkdownSearchAllFiles";
import { revealMention } from "./BacklinksPanel";
import { hasUnsavedMarkdownDocument } from "./markdownFileActions";
import { getDirectory, getFilename } from "./markdownFiles";
import { getNewNotePath, getNoteTitle, parseNoteLinkUrl, type NoteMention } from "./markdownLinkIndex";
import { useMarkdownBacklinksOpenSetting } from "./markdownSettings";
import { scanVault, useVaultLinkIndex } from "./useVaultLinkIndex";

type NoteReveal = SearchLocation | { path: string } & ({ mention: Pick<NoteMention, "start" | "text">; text: string } | { subpath: string });
type NoteNavigation = {
  openSearchResult: (paneId: string, result: SearchLocation) => void;
  openLink: (paneId: string, source: string, url: string) => boolean;
  reveal: (paneId: string, path: string, commands: MarkdownDocumentCommands) => void;
};

export const MarkdownNoteNavigation = createContext<NoteNavigation | null>(null);

type Options = {
  folders: readonly string[];
  paneId: string;
  path: string | null;
  windowId: string;
  openTab: (paneId: string, path: string) => void;
  getActivePath: (paneId: string) => string | null;
  getCommands: (paneId: string, path: string) => MarkdownDocumentCommands | null;
  onError: (error: unknown) => void;
};

async function createMissingNote(path: string, windowId: string) {
  if (await exists(path)) return path;
  if (!await confirm(`No note matches this link. Create a new note at ${path}?`, {
    title: `Create “${getNoteTitle(path)}”?`, confirmLabel: "Create", windowId,
  })) return null;
  const folder = getDirectory(path);
  if (!folder) return null;
  await mkdir(folder, { recursive: true });
  try {
    await writeChunks(path, [], { mode: "createNew" });
  } catch (error) {
    if ((error as { code?: string } | null)?.code !== "E_ALREADY_EXISTS") throw error;
  }
  return path;
}

export function useMarkdownBacklinks({ folders, paneId, path, windowId, openTab, getActivePath, getCommands, onError }: Options) {
  const open = useMarkdownBacklinksOpenSetting();
  const rootFor = useCallback((source: string) =>
    findWorkspaceRoot(folders, source) ?? getDirectory(source), [folders]);
  const root = path ? rootFor(path) : null;
  const vault = useVaultLinkIndex(open ? root : null, onError);
  const pending = useRef(new Map<string, NoteReveal>());

  const reveal = useCallback((paneId: string, target: string, commands: MarkdownDocumentCommands) => {
    const next = pending.current.get(paneId);
    if (next?.path !== target) return;
    pending.current.delete(paneId);
    const revealed = "sourceByte" in next
      ? commands.find(next.query, false, true, { sourceByte: next.sourceByte })
      : "subpath" in next
      ? commands.find(next.subpath, false, true, next.subpath.startsWith("^") ? "block" : "heading")
      : revealMention(commands, next.text, next.mention);
    void revealed.catch(onError);
  }, [onError]);

  const openNote = useCallback((paneId: string, target: string, next?: NoteReveal) => {
    if (next) pending.current.set(paneId, next);
    else pending.current.delete(paneId);
    const alreadyActive = getActivePath(paneId) === target;
    openTab(paneId, target);
    const commands = alreadyActive ? getCommands(paneId, target) : null;
    if (commands?.getPassageDocumentIdentity()) reveal(paneId, target, commands);
  }, [getActivePath, getCommands, openTab, reveal]);

  const openLink = useCallback((paneId: string, source: string, url: string) => {
    const link = parseNoteLinkUrl(url);
    const sourceRoot = rootFor(source);
    if (!link || !sourceRoot) return false;
    if (!link.target && link.subpath) {
      openNote(paneId, source, { path: source, subpath: link.subpath });
      return true;
    }
    void (async () => {
      const index = sourceRoot === root && vault.index ? vault.index : await scanVault(sourceRoot);
      if (getActivePath(paneId) !== source) return;
      const existing = index.resolve(link, source);
      const missingPath = existing ? null : getNewNotePath(sourceRoot, link, source);
      if (missingPath && !missingPath.startsWith(`${sourceRoot === "/" ? "" : sourceRoot}/`)) {
        throw new Error("Choose a note inside the workspace folder.");
      }
      const target = existing ?? (missingPath && await createMissingNote(missingPath, windowId));
      if (!target || getActivePath(paneId) !== source) return;
      openNote(paneId, target, link.subpath ? { path: target, subpath: link.subpath } : undefined);
    })().catch(onError);
    return true;
  }, [getActivePath, onError, openNote, root, rootFor, vault.index, windowId]);

  const openMention = (source: string, mention: NoteMention) =>
    openNote(paneId, source, { path: source, mention, text: vault.index?.getText(source) ?? "" });

  const linkUnlinkedMention = async (source: string, mention: NoteMention) => {
    if (hasUnsavedMarkdownDocument(source)) throw new Error(`Save ${getFilename(source)} before linking mentions in it.`);
    const rewrite = path && vault.index?.linkUnlinkedMention(source, path, mention);
    if (!rewrite || !(await writeTextIfUnchanged(source, rewrite.text, rewrite.updated)).written) {
      throw new Error(`${getFilename(source)} changed on disk. Try again once backlinks refresh.`);
    }
  };

  const navigation = useMemo<NoteNavigation>(() => ({
    openLink, reveal,
    openSearchResult: (paneId, result) => openNote(paneId, result.path, result),
  }), [openLink, openNote, reveal]);
  return { open, vault, navigation, openMention, linkUnlinkedMention };
}

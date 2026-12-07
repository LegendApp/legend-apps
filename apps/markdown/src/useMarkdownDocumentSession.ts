import { openFileDialog, saveFileDialog } from "@legendapp/spark/dialogs";
import {
  isMarkdownFileConflictError,
  nativeMarkdownDocumentAdapter,
  type MarkdownDocumentCommandState,
  type MarkdownDocumentCommands,
  type MarkdownSaveState,
} from "@legend-apps/markdown-document";
import { noteRecentDocument } from "@legendapp/spark/app/documents";
import type { Observable } from "@legendapp/state";
import { useObservable } from "@legendapp/state/react";
import { useCallback, useRef } from "react";
import { markdownFileTypes } from "./appConstants";
import { addRecentMarkdownFile, removeRecentMarkdownFile } from "./appMetadata";
import { confirmDirtyDocumentTransition } from "./confirmDirtyDocumentTransition";
import { prepareMarkdownFileRename } from "./markdownEditorActions";
import { markdownComments } from "./markdownComments";
import { getDirectory, getFilename, getMarkdownFilenameParts, isMarkdownPath } from "./markdownFiles";
import { isMarkdownDraft, removeMarkdownDraft } from "./markdownDrafts";

export type MarkdownCloseGroup = {
  views: ReadonlySet<object>;
  approvedDocuments: Set<object>;
};

export type DocumentSource = "file" | "draft";

export type MarkdownDocumentSessionState = {
  conflict: "changed" | "missing" | null;
  commandState: MarkdownDocumentCommandState;
  documentSource: DocumentSource;
  draftTitle?: string;
  filename: string | null;
  isDirty: boolean;
  watchedFilename: string | null;
  lastError: string | null;
  saveState: MarkdownSaveState;
};

export type MarkdownDocumentSessionState$ = Observable<MarkdownDocumentSessionState>;

export type MarkdownDocumentSessionOptions = {
  onOpenFile: (path: string) => void;
  onFileSavedAs: (from: string, to: string) => void;
  /** The window that owns the Open dialog. */
  windowId: string;
};

function markOpenedFile(path: string) {
  addRecentMarkdownFile(path);
  noteRecentDocument(path);
}

export function useMarkdownDocumentSession({ onOpenFile, onFileSavedAs, windowId }: MarkdownDocumentSessionOptions) {
  const sessionState$ = useObservable<MarkdownDocumentSessionState>({
    conflict: null,
    commandState: { canCommitAndBlur: false, canRedo: false, canUndo: false },
    documentSource: "file",
    filename: null,
    isDirty: false,
    lastError: null,
    saveState: "idle",
    watchedFilename: null,
  });
  const titleFocused$ = useObservable(false);
  const cancelTitleEditRef = useRef<(() => void) | null>(null);
  const documentCommandsRef = useRef<MarkdownDocumentCommands | null>(null);
  const openDialogInFlight = useRef(false);
  const documentGenerationRef = useRef(0);

  const handleDocumentLoaded = useCallback((loadedFilename?: string) => {
    documentGenerationRef.current += 1;
    if (sessionState$.lastError.peek()) sessionState$.lastError.set(null);
    const { documentSource, filename } = sessionState$.peek();
    if (filename && documentSource === "file") {
      sessionState$.watchedFilename.set(loadedFilename ?? filename);
      markOpenedFile(filename);
    }
  }, [sessionState$]);

  const handleError = useCallback((error: unknown) => {
    if (isMarkdownFileConflictError(error)) return;
    const message = error instanceof Error ? error.message : String(error);
    sessionState$.lastError.set(message);
  }, [sessionState$]);

  const setCommandState = useCallback((commandState: MarkdownDocumentCommandState) => {
    sessionState$.commandState.set(commandState);
  }, [sessionState$]);

  const setIsDirty = useCallback((isDirty: boolean) => {
    sessionState$.isDirty.set(isDirty);
  }, [sessionState$]);

  const setConflict = useCallback((conflict: "changed" | "missing" | null) => {
    sessionState$.conflict.set(conflict);
  }, [sessionState$]);

  const useDiskVersion = useCallback(() => {
    if (sessionState$.conflict.peek() === "changed") documentCommandsRef.current?.reload();
  }, [sessionState$]);

  const overwriteWithLocal = useCallback(async () => {
    try {
      await documentCommandsRef.current?.overwrite();
      sessionState$.lastError.set(null);
    } catch (error) {
      handleError(error);
    }
  }, [handleError, sessionState$]);

  const setSaveState = useCallback((saveState: MarkdownSaveState) => {
    sessionState$.saveState.set(saveState);
  }, [sessionState$]);

  const openSelectedFile = useCallback((path: string) => {
    if (sessionState$.filename.peek() === path) return;
    documentGenerationRef.current += 1;
    sessionState$.assign({
      conflict: null,
      documentSource: isMarkdownDraft(path) ? "draft" : "file",
      draftTitle: undefined,
      filename: path,
      watchedFilename: null,
      isDirty: false,
      lastError: null,
      saveState: "idle",
    });
  }, [sessionState$]);

  const handleDocumentLoadError = useCallback((error: Error) => {
    handleError(error);
    const { documentSource, filename } = sessionState$.peek();
    if (documentSource === "file" && filename) {
      removeRecentMarkdownFile(filename);
    }
  }, [handleError, sessionState$]);

  const completeSaveAs = useCallback((from: string, path: string) => {
    documentGenerationRef.current += 1;
    sessionState$.assign({
      conflict: null,
      documentSource: "file",
      draftTitle: undefined,
      filename: path,
      watchedFilename: path,
      isDirty: false,
      lastError: null,
      saveState: "idle",
    });
    markOpenedFile(path);
    onFileSavedAs(from, path);
  }, [onFileSavedAs, sessionState$]);

  const handleDocumentRenamed = useCallback((path: string) => {
    const from = sessionState$.filename.peek();
    if (!from || from === path) return;
    sessionState$.assign({ filename: path, watchedFilename: path });
    try {
      removeRecentMarkdownFile(from);
      markOpenedFile(path);
    } catch (error) {
      handleError(error);
    }
  }, [handleError, sessionState$]);

  const renameCurrentDocument = useCallback(async (title: string) => {
    const { documentSource, draftTitle, filename } = sessionState$.peek();
    if (!filename) return;
    const { basename, extension } = getMarkdownFilenameParts(filename);
    const currentTitle = draftTitle ?? basename;
    const newTitle = title.trim();
    if (title === currentTitle || newTitle === currentTitle) {
      if (documentSource === "file") {
        markdownComments.retryRename(nativeMarkdownDocumentAdapter.resolveFilePath?.(filename) ?? filename);
      }
      return;
    }
    if (!newTitle) throw new Error("Enter a filename.");
    if (newTitle === "." || newTitle === ".." || /[/:\x00-\x1f\x7f]/.test(title)) {
      throw new Error("Choose a valid filename without slashes, colons, or control characters.");
    }
    if (documentSource === "draft") {
      sessionState$.draftTitle.set(newTitle);
    } else {
      const commands = documentCommandsRef.current;
      if (!commands) throw new Error("Wait for the document to load before renaming.");
      await commands.renameFile(newTitle + extension, prepareMarkdownFileRename, markdownComments.rename);
    }
  }, [sessionState$]);

  const saveCurrentDocumentAs = useCallback(async (saveSeparately = false) => {
    const state = sessionState$.peek();
    if (!state.filename || !documentCommandsRef.current) {
      return false;
    }

    const documentGeneration = documentGenerationRef.current;
    const originalFilename = state.filename;
    const currentDocumentFilename = () => documentGenerationRef.current === documentGeneration && documentCommandsRef.current
      ? sessionState$.filename.peek() : null;
    let defaultName = state.draftTitle === undefined
      ? getFilename(originalFilename) : state.draftTitle + getMarkdownFilenameParts(originalFilename).extension;
    if (saveSeparately) defaultName = defaultName.replace(/(\.[^.]+)?$/, " copy$1");
    const isDraft = state.documentSource === "draft";
    const directory = isDraft ? undefined : getDirectory(originalFilename);

    try {
      const result = await saveFileDialog({
        filters: [{ extensions: markdownFileTypes }],
        defaultName,
        defaultPath: directory,
      });

      const path = result.canceled ? null : result.path;
      const currentFilename = currentDocumentFilename();
      const commands = documentCommandsRef.current;
      if (!path || !currentFilename || !commands) {
        return false;
      }

      if (isMarkdownDraft(path)) {
        throw new Error("Choose a destination outside Markdown's drafts folder.");
      }
      if (saveSeparately && path === currentFilename) {
        throw new Error("Choose a different filename to save your local version separately.");
      }
      const original = commands.getCloseState?.();
      if (saveSeparately) await commands.saveAs(path, true);
      else await commands.saveAs(path);
      const from = currentDocumentFilename();
      if (!from) return false;
      completeSaveAs(from, path);
      if (isDraft && (!original || ![...original.views].some(view => view !== original.view))) {
        try {
          removeMarkdownDraft(originalFilename);
        } catch (error) {
          handleError(error);
        }
      }
      return true;
    } catch (error) {
      if (currentDocumentFilename()) handleError(error);
      return false;
    }
  }, [completeSaveAs, handleError, sessionState$]);

  const saveCurrentDocument = useCallback(async () => {
    if (!documentCommandsRef.current) {
      return false;
    }

    if (sessionState$.documentSource.peek() === "draft") {
      return saveCurrentDocumentAs();
    }

    try {
      await documentCommandsRef.current.save();
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  }, [handleError, saveCurrentDocumentAs, sessionState$]);

  const prepareCurrentDocumentForClose = useCallback(async ({
    autosaveEnabled,
    reason = "close",
    group,
  }: {
    autosaveEnabled: boolean;
    reason?: "close" | "quit";
    group?: MarkdownCloseGroup;
  }) => {
    const state = sessionState$.peek();
    if (!state.filename || (!state.isDirty && !state.conflict)) {
      return true;
    }

    const closing = documentCommandsRef.current?.getCloseState?.();
    if (closing) {
      if (group?.approvedDocuments.has(closing.document)) return true;
      if (reason !== "quit") {
        for (const view of closing.views) {
          if (view !== closing.view && !group?.views.has(view)) return true;
        }
      }
    }
    const approve = (approved: boolean) => {
      if (approved && closing) group?.approvedDocuments.add(closing.document);
      return approved;
    };

    if (state.documentSource !== "draft" && autosaveEnabled && !state.conflict) {
      return approve(await saveCurrentDocument());
    }

    const action = await confirmDirtyDocumentTransition({
      filename: getFilename(state.filename),
      reason,
    });

    if (action === "discard") return approve(true);
    if (action === "save") return approve(await saveCurrentDocument());

    return false;
  }, [saveCurrentDocument, sessionState$]);

  const openMarkdownDialog = useCallback(async () => {
    if (openDialogInFlight.current) {
      return;
    }

    openDialogInFlight.current = true;
    const markdownFileTypeList = markdownFileTypes.map((type) => `.${type}`).join(", ");

    try {
      const result = await openFileDialog({
        filters: [{ extensions: markdownFileTypes }],
        selection: "files",
        windowId,
      });
      const paths = result.canceled ? [] : result.paths;
      let path: string | null = null;
      if (paths) {
        const markdownPath = paths.find(isMarkdownPath);
        if (markdownPath) {
          path = markdownPath;
        }
      }

      if (path) {
        onOpenFile(path);
      } else {
        let hasSelectedInvalidFile = false;
        if (paths) {
          if (paths.length > 0) {
            hasSelectedInvalidFile = true;
          }
        }
        if (hasSelectedInvalidFile) {
          handleError(new Error(`Choose a Markdown file (${markdownFileTypeList}).`));
        }
      }
    } catch (error) {
      openDialogInFlight.current = false;
      handleError(error);
      return;
    }

    openDialogInFlight.current = false;
  }, [handleError, onOpenFile, windowId]);

  return {
    documentCommandsRef,
    handleError,
    handleDocumentLoaded,
    handleDocumentLoadError,
    handleDocumentRenamed,
    openMarkdownDialog,
    openSelectedFile,
    prepareCurrentDocumentForClose,
    renameCurrentDocument,
    saveCurrentDocument,
    saveCurrentDocumentAs,
    sessionState$,
    setConflict,
    useDiskVersion,
    overwriteWithLocal,
    setCommandState,
    setIsDirty,
    setSaveState,
    cancelTitleEditRef,
    titleFocused$,
  };
}

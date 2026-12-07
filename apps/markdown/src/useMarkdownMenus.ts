import type {
  MarkdownDocumentCommands,
} from "@legend-apps/markdown-document";
import { revealInFileManager } from "@legendapp/spark/files";
import type { MarkdownMenuHandlers } from "./markdownEditorActions";
import { markdownMenuState$, markdownNativeTextFocused$ } from "./markdownMenus";
import { useMarkdownPluginCommands } from "./markdownPluginHost";
import { personalPlugins } from "./markdownPersonalPlugins";
import { batch, type Observable } from "@legendapp/state";
import { useObserveEffect, useValue } from "@legendapp/state/react";
import { useCallback, useEffect, useMemo, type RefObject } from "react";
import { refreshMarkdownEditorMenuState, registerMarkdownEditorMenuHandlers } from "./markdownEditorActions";
import {
  decreaseMarkdownFontSizeSetting,
  increaseMarkdownFontSizeSetting,
  resetMarkdownFontSizeSetting,
} from "./markdownSettings";
import type { MarkdownDocumentSessionState, MarkdownDocumentSessionState$ } from "./useMarkdownDocumentSession";

type MarkdownMenuOptions = {
  assistantEnabled: boolean;
  /** While the Assistant composer has keyboard focus, document editing commands are disabled. */
  composerFocused$: Observable<boolean>;
  nativeTextFocused$: Observable<boolean>;
  openFileSearchOpen: boolean;
  /** Whether the window has root folders, which New Folder needs. */
  hasFolders: boolean;
  onAddFolder: () => void;
  onNewFile: () => Promise<void>;
  onNewFolder: () => void;
  onNewTab: () => void;
  documentCommandsRef: RefObject<MarkdownDocumentCommands | null>;
  onError: (error: unknown) => void;
  onOpenDocument: () => Promise<void>;
  onOpenSettings: () => void;
  onInsertLink: () => void;
  onRunPluginCommand: (commandId: string) => void;
  onFind: (direction?: "next" | "previous") => void;
  onSaveDocument: () => Promise<boolean>;
  onSaveDocumentAs: () => Promise<boolean>;
  onSaveWorkspace: () => Promise<void>;
  onToggleAssistant: () => void;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
  /** Close Tab, Close Window and the split pane commands of the window. */
  paneCommands: Record<MarkdownPaneMenuItem, () => void>;
  paneCommandState: { canSplitDown: boolean; canSplitRight: boolean; hasOtherPanes: boolean };
  sessionState$: MarkdownDocumentSessionState$;
  windowId: string;
};

export const markdownPaneMenuItems = ["closeTab", "closeWindow", "splitRight", "splitDown", "closePane", "closeOtherPanes", "focusNextPane", "focusPreviousPane"] as const;

type MarkdownPaneMenuItem = (typeof markdownPaneMenuItems)[number];

function getCurrentFilePath(state: MarkdownDocumentSessionState) {
  return state.documentSource === "draft" ? null : state.filename;
}

const disabledDocumentMenuItems = [
  "assistant",
  "save",
  "saveAs",
  "revealInFinder",
  "undo",
  "redo",
  "selectAll",
  "find",
  "findNext",
  "findPrevious",
  "bold",
  "italic",
  "underline",
  "strikethrough",
  "spoiler",
  "link",
  "newTab",
  "newFolder",
  ...markdownPaneMenuItems.filter(id => id !== "closeTab"),
];

function disableDocumentMenuItems() {
  markdownMenuState$.set(Object.fromEntries(disabledDocumentMenuItems.map(id => [id, { disabled: true }])));
}

export function useMarkdownMenus({
  assistantEnabled,
  composerFocused$,
  nativeTextFocused$,
  openFileSearchOpen,
  hasFolders,
  onAddFolder,
  onNewFile,
  onNewFolder,
  onNewTab,
  documentCommandsRef,
  onError,
  onOpenDocument,
  onOpenSettings,
  onInsertLink,
  onRunPluginCommand,
  onFind,
  onSaveDocument,
  onSaveDocumentAs,
  onSaveWorkspace,
  onToggleAssistant,
  onToggleSidebar,
  sidebarOpen,
  paneCommands,
  paneCommandState,
  sessionState$,
  windowId,
}: MarkdownMenuOptions) {
  const builtInCommands = useMarkdownPluginCommands();
  const personalCommands = useValue(personalPlugins.commands$);
  const pluginCommands = useMemo(() => [...builtInCommands, ...personalCommands], [builtInCommands, personalCommands]);
  const menuHandlers = useMemo<MarkdownMenuHandlers>(() => ({
    ...Object.fromEntries(pluginCommands.map(({ id }) => [id, () => onRunPluginCommand(id)])),
    ...paneCommands,
    addFolder: onAddFolder,
    assistant: onToggleAssistant,
    toggleSidebar: onToggleSidebar,
    newFile: () => {
      onNewFile().catch(onError);
    },
    newFolder: onNewFolder,
    newTab: onNewTab,
    bold: () => documentCommandsRef.current?.toggleBold(),
    decreaseFontSize: decreaseMarkdownFontSizeSetting,
    italic: () => documentCommandsRef.current?.toggleItalic(),
    increaseFontSize: increaseMarkdownFontSizeSetting,
    link: onInsertLink,
    open: () => {
      onOpenDocument().catch(onError);
    },
    redo: () => documentCommandsRef.current?.redo(),
    selectAll: () => documentCommandsRef.current?.selectAll(),
    find: () => onFind(),
    findNext: () => onFind("next"),
    findPrevious: () => onFind("previous"),
    revealInFinder: () => {
      const currentFilePath = getCurrentFilePath(sessionState$.peek());
      if (currentFilePath) {
        revealInFileManager(currentFilePath)
          .catch(onError);
      }
    },
    save: () => {
      onSaveDocument().catch(onError);
    },
    saveAs: () => {
      onSaveDocumentAs().catch(onError);
    },
    saveWorkspace: () => {
      onSaveWorkspace().catch(onError);
    },
    settings: onOpenSettings,
    resetFontSize: resetMarkdownFontSizeSetting,
    spoiler: () => documentCommandsRef.current?.toggleSpoiler(),
    strikethrough: () => documentCommandsRef.current?.toggleStrikethrough(),
    underline: () => documentCommandsRef.current?.toggleUnderline(),
    undo: () => documentCommandsRef.current?.undo(),
  }), [
    onAddFolder,
    onNewFile,
    onNewFolder,
    onNewTab,
    documentCommandsRef,
    onError,
    onOpenDocument,
    onOpenSettings,
    onInsertLink,
    onFind,
    onSaveDocument,
    onSaveDocumentAs,
    onSaveWorkspace,
    onToggleAssistant,
    onToggleSidebar,
    onRunPluginCommand,
    paneCommands,
    pluginCommands,
    sessionState$,
  ]);

  const refreshMenuState = useCallback(() => {
    const state = sessionState$.peek();
    const hasDocument = state.filename !== null;
    const canEdit = hasDocument && !composerFocused$.peek();
    const canFind = canEdit && !openFileSearchOpen;
    const currentFilePath = getCurrentFilePath(state);

    const stateByCommand = Object.fromEntries([
      { id: "save", enabled: hasDocument && (state.isDirty || state.documentSource === "draft") && state.saveState !== "saving" },
      { id: "saveAs", enabled: hasDocument && state.saveState !== "saving" },
      { id: "revealInFinder", enabled: currentFilePath !== null },
      { id: "settings", enabled: true },
      { id: "undo", enabled: canEdit && state.commandState.canUndo },
      { id: "redo", enabled: canEdit && state.commandState.canRedo },
      { id: "selectAll", enabled: canEdit },
      { id: "find", enabled: canFind },
      { id: "findNext", enabled: canFind },
      { id: "findPrevious", enabled: canFind },
      { id: "bold", enabled: canEdit },
      { id: "italic", enabled: canEdit },
      { id: "underline", enabled: canEdit },
      { id: "strikethrough", enabled: canEdit },
      { id: "spoiler", enabled: canEdit },
      { id: "link", enabled: canEdit },
      { id: "newTab", enabled: true },
      { id: "assistant", enabled: assistantEnabled },
      { id: "newFolder", enabled: hasFolders },
      { id: "closeWindow", enabled: true },
      { id: "splitRight", enabled: paneCommandState.canSplitRight },
      { id: "splitDown", enabled: paneCommandState.canSplitDown },
      { id: "closePane", enabled: paneCommandState.hasOtherPanes },
      { id: "closeOtherPanes", enabled: paneCommandState.hasOtherPanes },
      { id: "focusNextPane", enabled: paneCommandState.hasOtherPanes },
      { id: "focusPreviousPane", enabled: paneCommandState.hasOtherPanes },
      ...pluginCommands.map(({ id }) => ({ id, enabled: canEdit })),
    ].map(({ id, enabled }) => [id, { disabled: !enabled }]));
    batch(() => {
      markdownNativeTextFocused$.set(nativeTextFocused$.peek());
      markdownMenuState$.set({
        ...stateByCommand,
        toggleSidebar: { label: sidebarOpen ? "Hide Sidebar" : "Show Sidebar" },
      });
    });
  }, [assistantEnabled, composerFocused$, hasFolders, nativeTextFocused$, openFileSearchOpen, paneCommandState, pluginCommands, sessionState$, sidebarOpen]);

  useEffect(() => {
    const unregister = registerMarkdownEditorMenuHandlers(windowId, menuHandlers, refreshMenuState);
    refreshMarkdownEditorMenuState();
    return () => {
      unregister();
      if (!refreshMarkdownEditorMenuState()) {
        batch(() => {
          markdownNativeTextFocused$.set(false);
          disableDocumentMenuItems();
        });
      }
    };
  }, [menuHandlers, refreshMenuState, windowId]);

  useObserveEffect(() => {
    sessionState$.get();
    composerFocused$.get();
    nativeTextFocused$.get();
    refreshMarkdownEditorMenuState();
  }, [composerFocused$, nativeTextFocused$, sessionState$]);
}

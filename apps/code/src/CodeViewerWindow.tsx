import { createDocumentTransitionGuard, getRecentDocuments, noteRecentDocument } from "@legendapp/spark/app/documents";
import { beforeQuit } from "@legendapp/spark/app";
import { createHotkeyRouter, useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import { SidebarSplitView } from "@legendapp/spark/ui/split-view";
import { beforeWindowClose, closeWindow } from "@legendapp/spark/windows";
import { ownRegistration } from "@legend-apps/runtime-utils";
import { prepareDocument, SourceDocumentEditor, type SourceDocumentEditorHandle } from "@legend-apps/source-editor";
import { defaultLegendChromeTheme, getLegendDisplayTheme } from "@legend-apps/theme";
import { createWorkspaceMenuHandlers, DocumentTabBar, useDocumentWindow, useWorkspaceWindow, WorkspaceSidebar } from "@legend-apps/workspace";
import { WorkspaceFileSearch, type WorkspaceFileSearchProps } from "@legend-apps/workspace/file-search";
import { useValue } from "@legendapp/state/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { codeViewerWindowIdentifier } from "./appConstants";
import { getCodeLanguage, getLaunchCodeFile, isCodePath, openCodeFileDialog } from "./codeFiles";
import {
  getCodeSidebarOpenSetting,
  setCodeSidebarOpenSetting,
  useCodeFontFamilySetting,
  useCodeFontSizeSetting,
  useCodeHighlightActiveLineSetting,
  useCodeSyntaxHighlightingEnabledSetting,
  useCodeSyntaxTheme,
  useCodeSyntaxThemeSetting,
} from "./codeSettings";
import { codeAutomaticPairs$, codeViewerWindows } from "./codeViewerRequests";
import { focusCodeViewerWindow, openCodeViewerWindow, setCodeViewerWindowOptions, type CodeViewerWindowProps } from "./codeWindows";

const editorCommands = ["save", "saveAs", "find", "goToLine", "indent", "outdent", "duplicateLine", "moveLineUp", "moveLineDown", "toggleComment"];
const codeHotkeyRouter = createHotkeyRouter();
const closeHotkeys = [{ id: "closeTab", title: "Close", defaultBindings: ["Cmd+w"], repeat: true }] as const;

/** A tab's React key outlives Save As, so renaming its path does not remount the native editor. */
type CodeTabDocument = { key: string; preparedDocumentId?: string };

/** Removes a tab's document, or moves it to `to` after Save As. */
function moveTabDocument(documents: Record<string, CodeTabDocument>, from: string, to?: string) {
  const { [from]: document, ...rest } = documents;
  // An open destination may have unsaved edits; retain its native document.
  return document && to && !rest[to] ? { ...rest, [to]: document } : rest;
}

function CodeFileSearch(props: Omit<WorkspaceFileSearchProps, "recentPaths">) {
  const { folders, onError } = props;
  const [recents, setRecents] = useState<{ folders: readonly string[]; paths: readonly string[] } | null>(null);
  useEffect(() => {
    let current = true;
    void getRecentDocuments().then(
      files => { if (current) setRecents({ folders, paths: files.map(file => file.path) }); },
      error => {
        if (current) {
          onError(error);
          setRecents({ folders, paths: [] });
        }
      },
    );
    return () => { current = false; };
  }, [folders, onError]);

  return <WorkspaceFileSearch {...props} recentPaths={recents?.folders === folders ? recents.paths : null} />;
}

export function CodeViewerWindow({ files, folders, launchArguments, preparedDocumentId, windowId = codeViewerWindowIdentifier, workspacePath }: CodeViewerWindowProps) {
  const fontFamily = useCodeFontFamilySetting();
  const fontSize = useCodeFontSizeSetting();
  const highlightActiveLine = useCodeHighlightActiveLineSetting();
  const selectedSyntaxTheme = useCodeSyntaxThemeSetting();
  const syntaxHighlightingEnabled = useCodeSyntaxHighlightingEnabledSetting();
  const syntaxTheme = useCodeSyntaxTheme();
  const displayTheme = getLegendDisplayTheme(syntaxTheme.appearance);
  const launchFile = useMemo(() => files?.[0] ?? getLaunchCodeFile(launchArguments), [files, launchArguments]);
  const [error, setError] = useState<string | null>(null);
  const reportError = useCallback((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)), []);
  const workspace = useWorkspaceWindow(
    { files: files ?? (launchFile ? [launchFile] : []), folders, workspacePath },
    { onSidebarOpenChange: setCodeSidebarOpenSetting, sidebarOpenSetting: getCodeSidebarOpenSetting() },
  );
  const { addFolders, closeTab, openTab, renameTab } = workspace;
  const { files: sidebarFiles, folders: sidebarFolders, sidebarOpen, tabs, workspacePath: savedPath } = workspace.state;
  // Read after a picker or a window open, when this window may have changed or closed.
  const blank = useRef(false);
  blank.current = tabs.paths.length === 0 && sidebarFiles.length === 0 && sidebarFolders.length === 0 && !savedPath;
  useEffect(() => () => { blank.current = false; }, []);
  const [tabDocuments, setTabDocuments] = useState<Record<string, CodeTabDocument>>(() =>
    Object.fromEntries(workspace.state.tabs.paths.map(path => [path, { key: path, preparedDocumentId: path === launchFile ? preparedDocumentId : undefined }])));
  const nextTabKey = useRef(0);
  const editors = useRef(new Map<string, SourceDocumentEditorHandle>());
  const automaticPairs = useValue(codeAutomaticPairs$);
  const [transition] = useState(createDocumentTransitionGuard);
  const loadedLaunchFileRef = useRef(launchFile);
  const backgroundColor = syntaxTheme.background;
  const foregroundColor = syntaxTheme.foreground;
  const borderColor = displayTheme.colors.border;
  const workspaceColors = useMemo(() => ({ ...displayTheme.colors, foreground: foregroundColor }), [displayTheme.colors, foregroundColor]);
  const [searchOpen, setSearchOpen] = useState(false);
  const activeKey = tabs.active ? tabDocuments[tabs.active]?.key : undefined;
  useDocumentWindow(windowId, workspace.toggleSidebar);

  useEffect(() => {
    if (!searchOpen) void (activeKey ? editors.current.get(activeKey) : undefined)?.command("focus").catch(reportError);
  }, [activeKey, reportError, searchOpen]);

  const openFile = useCallback((path: string) => {
    setSearchOpen(false);
    setError(null);
    if (!tabDocuments[path]) {
      // Begin I/O before the tab renders; the editor adopts the prepared document.
      const document = { key: `${path}#${++nextTabKey.current}`, preparedDocumentId: prepareDocument(path) };
      setTabDocuments(current => ({ ...current, [path]: document }));
    }
    openTab(path);
  }, [openTab, tabDocuments]);

  const closeFile = useCallback(async (path: string) => {
    const document = tabDocuments[path];
    const editor = document ? editors.current.get(document.key) : undefined;
    try {
      // The mounted editor owns its prepared document, so closing needs no cancellation.
      await transition(() => editor?.command("confirmClose") ?? Promise.resolve(true), () => {
        closeTab(path);
        setTabDocuments(current => moveTabDocument(current, path));
      });
    } catch (cause) { reportError(cause); }
  }, [closeTab, reportError, tabDocuments, transition]);

  const closeActiveTabOrWindow = useCallback(() => {
    const { active, paths } = workspace.getState().tabs;
    if (paths.length === 0) closeWindow(windowId).catch(reportError);
    // An unrendered tab has no editor yet to release its prepared load.
    else if (active && tabDocuments[active]) closeFile(active);
  }, [closeFile, reportError, tabDocuments, windowId, workspace]);

  useRoutedHotkeys({
    definitions: closeHotkeys,
    handlers: {
      closeTab: ({ repeated }) => {
        // Consume repeats in AppKit so they cannot fall through to File > Close.
        if (!repeated) closeActiveTabOrWindow();
      },
    },
    router: codeHotkeyRouter,
    scope: { kind: "window", windowId },
    onError: reportError,
  });

  const renameFile = useCallback((from: string, to: string) => {
    renameTab(from, to);
    setTabDocuments(current => moveTabDocument(current, from, to));
    noteRecentDocument(to);
  }, [renameTab]);

  useEffect(() => {
    const prepare = async () => {
      for (const editor of editors.current.values()) if (!await editor.command("confirmClose")) return false;
      return true;
    };
    let active = true;
    const report = (cause: unknown) => { if (active) reportError(cause); else console.error(cause); };
    const approve = () => active ? transition(prepare, () => {}) : Promise.resolve(false);
    const close = ownRegistration(beforeWindowClose(windowId, approve, { onError: report }), report);
    const quit = ownRegistration(beforeQuit(approve, { onError: report }), report);
    return () => { active = false; void close.remove().catch(report); void quit.remove().catch(report); };
  }, [reportError, transition, windowId]);

  // A blank window takes the chosen folders or workspace instead of being left behind a new one.
  const workspaceHandlers = useMemo(() => createWorkspaceMenuHandlers(async (props) => {
    if (blank.current && !props.workspacePath) {
      addFolders(props.folders ?? []);
      await focusCodeViewerWindow(windowId);
      return;
    }
    const replace = blank.current;
    await openCodeViewerWindow(props);
    if (replace && blank.current) await closeWindow(windowId);
  }, reportError), [addFolders, reportError, windowId]);

  const openCodeDialog = useCallback(async () => {
    try {
      const path = await openCodeFileDialog();
      if (path) openFile(path);
    } catch (cause) {
      reportError(cause);
    }
  }, [openFile, reportError]);

  useEffect(() => codeViewerWindows.register(windowId, {
    command: (itemId) => {
      if (itemId === "automaticPairs") codeAutomaticPairs$.set(value => !value);
      if (itemId === "openFolder" || itemId === "openWorkspace") workspaceHandlers[itemId]();
      if (itemId === "closeTab") closeActiveTabOrWindow();
      if (itemId === "searchProjectFiles") {
        if (workspace.getState().folders.length) setSearchOpen(true);
        else void openCodeDialog();
      }
      if (itemId === "saveWorkspace") workspace.saveWorkspace().catch(reportError);
      if (editorCommands.includes(itemId))
        void (activeKey ? editors.current.get(activeKey) : undefined)?.command(itemId).then(completed => { if (completed) setError(null); }).catch(reportError);
    },
    openFile,
    windowId,
  }), [activeKey, closeActiveTabOrWindow, openCodeDialog, openFile, reportError, windowId, workspace, workspaceHandlers]);

  useEffect(() => {
    if (launchFile && loadedLaunchFileRef.current !== launchFile) {
      loadedLaunchFileRef.current = launchFile;
      openFile(launchFile);
    }
  }, [launchFile, openFile]);

  useEffect(() => {
    setCodeViewerWindowOptions({
      appearance: syntaxTheme.appearance,
      backgroundColor: syntaxTheme.background,
      filePath: tabs.active,
      windowId,
    }).catch((cause: unknown) => {
      console.error(cause instanceof Error ? cause.message : String(cause));
    });
  }, [syntaxTheme.appearance, syntaxTheme.background, tabs.active, windowId]);

  const content = (
    <View style={StyleSheet.absoluteFill}>
      <DocumentTabBar
        activePath={tabs.active}
        colors={workspaceColors}
        onClose={closeFile}
        onSelect={openTab}
        onToggleSidebar={workspace.toggleSidebar}
        sidebarOpen={sidebarOpen}
        paths={tabs.paths}
        titleBarHeight={defaultLegendChromeTheme.titleBarHeight}
      />
      {error ? <Text style={[styles.error, { color: displayTheme.colors.danger }]}>{error}</Text> : null}
      <View style={styles.list}>
        {tabs.paths.map(path => {
          const document = tabDocuments[path];
          return document ? (
            <View key={document.key} style={path === tabs.active ? styles.list : styles.hidden} pointerEvents={path === tabs.active ? "auto" : "none"} accessibilityElementsHidden={path !== tabs.active}>
              <SourceDocumentEditor
                ref={(editor: SourceDocumentEditorHandle | null) => { if (editor) editors.current.set(document.key, editor); else editors.current.delete(document.key); }}
                automaticPairs={automaticPairs}
                onDocumentState={(state) => { if (state.path && state.path !== path) renameFile(path, state.path); }}
                filePath={path}
                preparedDocumentId={document.preparedDocumentId}
                fontFamily={fontFamily}
                fontSize={fontSize}
                foreground={foregroundColor}
                rightAlignLineNumbers
                highlightActiveLine={highlightActiveLine}
                language={getCodeLanguage(path)}
                syntaxTheme={selectedSyntaxTheme}
                syntaxHighlightingEnabled={syntaxHighlightingEnabled}
                syntaxHighlightingMode="background"
                showFileLoadingBanner={false}
                syntaxBackend="tree-sitter"
                onLoad={() => noteRecentDocument(path)}
              />
            </View>
          ) : null;
        })}
        {tabs.paths.length === 0 ? (
          <View style={styles.empty}>
            {([
              ["Open File", openCodeDialog],
              ["Open Folder", workspaceHandlers.openFolder],
              ["Open Workspace", workspaceHandlers.openWorkspace],
            ] as const).map(([label, onPress]) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={onPress}
                style={({ pressed }) => [styles.openButton, { borderColor, opacity: pressed ? 0.72 : 1 }]}
              >
                <Text style={[styles.openButtonText, { color: foregroundColor }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      {searchOpen ? (
        <CodeFileSearch
          acceptsPath={isCodePath}
          colors={workspaceColors}
          folders={sidebarFolders}
          label="Search project files"
          onBrowse={() => { setSearchOpen(false); void openCodeDialog(); }}
          onDismiss={() => setSearchOpen(false)}
          onError={reportError}
          onOpen={openFile}
          router={codeHotkeyRouter}
          windowId={windowId}
        />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor }]}>
      <SidebarSplitView
        appearance={syntaxTheme.appearance}
        content={content}
        sidebar={(
          <WorkspaceSidebar
            activePath={tabs.active}
            colors={workspaceColors}
            files={sidebarFiles}
            folders={sidebarFolders}
            onError={reportError}
            onOpenFile={openFile}
            titleBarHeight={defaultLegendChromeTheme.titleBarHeight}
          />
        )}
        onSidebarCollapsedChange={collapsed => workspace.setSidebarOpen(!collapsed)}
        sidebarCollapsed={!sidebarOpen}
        style={styles.root}
      />
    </View>
  );
}

export default CodeViewerWindow;

const styles = StyleSheet.create({
  empty: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    gap: 8,
    justifyContent: "center",
    padding: 32,
  },
  hidden: {
    // Keep native editors in layout so Fabric preserves their document and undo state.
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  error: {
    fontSize: 13,
    paddingHorizontal: 24,
    paddingVertical: 8,
    textAlign: "center",
  },
  list: {
    flex: 1,
  },
  openButton: {
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  openButtonText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  root: {
    flex: 1,
  },
});

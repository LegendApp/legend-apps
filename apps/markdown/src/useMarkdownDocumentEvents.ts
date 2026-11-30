import { beforeQuit, getAppContext } from "@legendapp/spark/app";
import { beforeWindowClose, listWindows } from "@legendapp/spark/windows";
import { useEffect, useRef } from "react";
import { registerMarkdownEditorRecentDocumentHandler } from "./markdownEditorActions";
import { ownRegistration } from "@legend-apps/runtime-utils";
import { getLastFocusedDocumentWindowId } from "@legend-apps/workspace";
import { isMarkdownEditorWindowId, type MarkdownWindowSession } from "./markdownWindowSession";
import { clearMarkdownQuitChanges } from "./markdownQuitChanges";

export function useRecentMarkdownDocumentOpener({
  openSelectedFile,
  windowId,
}: { openSelectedFile: (path: string) => void; windowId: string }) {
  useEffect(() => {
    return registerMarkdownEditorRecentDocumentHandler(windowId, openSelectedFile);
  }, [openSelectedFile, windowId]);
}

type WindowQuitGuard = {
  prepare: (approvedDocuments: Set<object>) => Promise<boolean>;
  snapshot: () => MarkdownWindowSession;
  draftPaths: () => string[];
};

const windowQuitGuards = new Map<string, WindowQuitGuard>();
let openingEditors = 0;
let editorRevision = 0;
let quitReplyPending: Promise<void> | undefined;

export async function whileOpeningMarkdownEditors<T>(open: () => Promise<T>) {
  while (quitReplyPending) await quitReplyPending;
  openingEditors++;
  editorRevision++;
  try {
    return await open();
  } finally {
    openingEditors--;
  }
}

export function registerMarkdownWindowQuitGuard(windowId: string, guard: WindowQuitGuard) {
  windowQuitGuards.set(windowId, guard);
  editorRevision++;
  return () => { if (windowQuitGuards.get(windowId) === guard) unregisterMarkdownWindowQuitGuard(windowId); };
}

export function unregisterMarkdownWindowQuitGuard(windowId: string) {
  if (windowQuitGuards.delete(windowId)) editorRevision++;
}

export function useMarkdownAppExit(
  handleError: (error: unknown) => void,
  stageWindows: (windows: MarkdownWindowSession[], focusedId: string | undefined, drafts: string[]) => Promise<void>,
) {
  const handleErrorRef = useRef(handleError);
  handleErrorRef.current = handleError;
  const teardown = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    let attempt = 0;
    const onError = (error: unknown) => handleErrorRef.current(error);
    const subscription = ownRegistration(teardown.current.then(() => beforeQuit(async () => {
      if (!active) return false;
      const request = ++attempt;
      const revision = editorRevision;
      const isCurrent = () => active && request === attempt;
      const editorsUnchanged = () => openingEditors === 0 && revision === editorRevision;
      await clearMarkdownQuitChanges();
      if (!isCurrent() || !editorsUnchanged()) return false;

      const focusedId = getLastFocusedDocumentWindowId();
      const windows = await listWindows();
      if (!isCurrent() || !editorsUnchanged()) return false;
      const guards = new Map<string, WindowQuitGuard>();
      for (const { id } of windows) {
        if (!isMarkdownEditorWindowId(id)) continue;
        const guard = windowQuitGuards.get(id);
        if (!guard) return false;
        guards.set(id, guard);
      }

      const approvedDocuments = new Set<object>();
      for (const guard of guards.values()) {
        if (!isCurrent() || !await guard.prepare(approvedDocuments)) return false;
      }
      const liveIds = (await listWindows()).map(window => window.id).filter(isMarkdownEditorWindowId);
      if (!isCurrent() || !editorsUnchanged() || guards.size !== liveIds.length ||
          liveIds.some(id => !guards.has(id) || guards.get(id) !== windowQuitGuards.get(id))) return false;

      const approved = [...guards.values()];
      await stageWindows(approved.map(guard => guard.snapshot()), focusedId,
        [...new Set(approved.flatMap(guard => guard.draftPaths()))]);
      if (!isCurrent()) return false;
      if (!editorsUnchanged()) {
        await clearMarkdownQuitChanges();
        return false;
      }

      // Spark posts the reply from a promise continuation. Fence that reply on
      // the same native module on the next JS turn before starting another open.
      const reply = new Promise<void>(resolve => setTimeout(resolve, 0))
        .then(getAppContext).then(() => {}, onError).finally(() => {
          if (quitReplyPending === reply) quitReplyPending = undefined;
        });
      quitReplyPending = reply;
      return true;
    }, { onError })), onError);
    return () => {
      active = false;
      teardown.current = clearMarkdownQuitChanges().then(() => subscription.remove()).catch(onError);
    };
  }, [stageWindows]);
}

export function useMarkdownWindowCloseRequest({
  handleError,
  prepareWindowForClose,
  windowId,
}: {
  handleError: (error: unknown) => void;
  prepareWindowForClose: () => Promise<boolean>;
  windowId: string | undefined;
}) {
  const latest = useRef({ handleError, prepareWindowForClose });
  latest.current = { handleError, prepareWindowForClose };
  const teardown = useRef(Promise.resolve());
  useEffect(() => {
    if (windowId === undefined) return;
    let active = true;
    const onError = (error: unknown) => latest.current.handleError(error);
    const subscription = ownRegistration(teardown.current.then(() => beforeWindowClose(windowId, () => active
      ? latest.current.prepareWindowForClose()
      : false, { onError })), onError);
    return () => {
      active = false;
      teardown.current = subscription.remove().catch(onError);
    };
  }, [windowId]);
}

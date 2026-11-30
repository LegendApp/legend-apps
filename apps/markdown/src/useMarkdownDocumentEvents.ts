import { beforeQuit } from "@legendapp/spark/app";
import { beforeWindowClose } from "@legendapp/spark/windows";
import { useEffect, useRef } from "react";
import { registerMarkdownEditorRecentDocumentHandler } from "./markdownEditorActions";
import { ownRegistration } from "@legend-apps/runtime-utils";
import { getLastFocusedDocumentWindowId } from "@legend-apps/workspace";
import type { MarkdownWindowSession } from "./markdownWindowSession";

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
  discardDrafts: () => void;
};

const windowQuitGuards = new Map<string, WindowQuitGuard>();

export function registerMarkdownWindowQuitGuard(windowId: string, guard: WindowQuitGuard) {
  windowQuitGuards.set(windowId, guard);
  return () => { if (windowQuitGuards.get(windowId) === guard) windowQuitGuards.delete(windowId); };
}

export function unregisterMarkdownWindowQuitGuard(windowId: string) {
  windowQuitGuards.delete(windowId);
}

export function useMarkdownAppExit(
  handleError: (error: unknown) => void,
  persistWindows: (windows: MarkdownWindowSession[], focusedId: string | undefined) => void,
) {
  const handleErrorRef = useRef(handleError);
  handleErrorRef.current = handleError;
  const teardown = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    const onError = (error: unknown) => handleErrorRef.current(error);
    const subscription = ownRegistration(teardown.current.then(() => beforeQuit(async () => {
      const focusedId = getLastFocusedDocumentWindowId();
      const guards = [...windowQuitGuards];
      const approvedDocuments = new Set<object>();
      for (const [id, guard] of guards) {
        if (!active || (windowQuitGuards.get(id) === guard && !await guard.prepare(approvedDocuments))) return false;
      }
      const liveGuards = guards.filter(([id, guard]) => windowQuitGuards.get(id) === guard).map(([, guard]) => guard);
      if (!active || liveGuards.length !== windowQuitGuards.size) return false;
      persistWindows(liveGuards.map(guard => guard.snapshot()), focusedId);
      for (const guard of liveGuards) {
        try {
          guard.discardDrafts();
        } catch (error) {
          onError(error);
        }
      }
      return true;
    }, { onError })), onError);
    return () => {
      active = false;
      teardown.current = subscription.remove().catch(onError);
    };
  }, [persistWindows]);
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

import { addWindowListener, getWindow, openWindow, type AsyncRegistration, type NavigatorWindowOptions, type WindowOpenOptions } from "@legendapp/spark/windows";
import { useEffect, useSyncExternalStore } from "react";
import { createHotkeyRouter, useRoutedHotkeys } from "@legendapp/spark/shortcuts/commands";
import type { WorkspaceWindowProps } from "./workspaceState";

const liveWindowIds = new Set<string>();
// Windows opened behind another one do not take focus when they mount.
const openedBehind = new Set<string>();
const focusOrder: string[] = [];
let focusedWindowId: string | null = null;
const focusListeners = new Set<() => void>();
const documentWindowHotkeyRouter = createHotkeyRouter();
const sidebarHotkeyDefinitions = [{ id: "toggleSidebar", title: "Toggle Sidebar", defaultBindings: ["Cmd+Ctrl+s"] }];

/** Whether a document window, rather than another of the app's windows, is key. */
export function isDocumentWindowFocused() {
  return focusedWindowId !== null;
}

export function getLastFocusedDocumentWindowId() {
  return focusOrder.at(-1);
}

function setFocusedWindow(windowId: string | null) {
  focusedWindowId = windowId;
  focusListeners.forEach(listener => listener());
}

function subscribeFocus(listener: () => void) {
  focusListeners.add(listener);
  return () => { focusListeners.delete(listener); };
}

/** The key document window's ID, or null while another window is key. */
export function useFocusedDocumentWindowId() {
  return useSyncExternalStore(subscribeFocus, () => focusedWindowId);
}

function noteFocus(windowId: string) {
  setFocusedWindow(windowId);
  const index = focusOrder.indexOf(windowId);
  if (index >= 0) focusOrder.splice(index, 1);
  focusOrder.push(windowId);
}

/**
 * Opens another window on the component Spark's navigator registered for `baseId`. The first window takes
 * the base ID while it is free, so it keeps its restored state; later ones are numbered.
 */
export async function openDocumentWindow(
  baseId: string,
  { windowId: requestedId, ...props }: WorkspaceWindowProps & Record<string, unknown>,
  options: NavigatorWindowOptions,
  reservedIds?: Pick<ReadonlySet<string>, "has">,
) {
  let windowId = requestedId ?? baseId;
  if (requestedId === undefined) {
    for (let count = 2; liveWindowIds.has(windowId) || reservedIds?.has(windowId); count++) windowId = `${baseId}-${count}`;
  } else if (liveWindowIds.has(requestedId)) {
    throw new Error(`Document window "${requestedId}" is already open`);
  }
  liveWindowIds.add(windowId);
  if (options.showBehind) openedBehind.add(windowId);
  try {
    // Optional props must be absent rather than undefined at the native JSON boundary.
    const windowProps = Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined));
    return await openWindow({ ...options, component: `spark.window.${baseId}`, id: windowId, props: { ...windowProps, windowId } } as WindowOpenOptions);
  } catch (error) {
    liveWindowIds.delete(windowId);
    openedBehind.delete(windowId);
    throw error;
  }
}

/** Marks a mounted window live and tracks its focus until the returned cleanup runs. */
export function trackDocumentWindow(windowId: string, onFocus?: () => void) {
  liveWindowIds.add(windowId);
  const behind = openedBehind.delete(windowId);
  if (!behind) noteFocus(windowId);
  let disposed = false;
  let sawFocusEvent = false;
  let registration: AsyncRegistration | undefined;
  const focusChanged = (focused: boolean) => {
    if (disposed) return;
    if (focused) {
      noteFocus(windowId);
      onFocus?.();
    } else if (focusedWindowId === windowId) {
      setFocusedWindow(null);
    }
  };
  void addWindowListener(windowId, "focusChanged", event => {
    sawFocusEvent = true;
    focusChanged(event.focused);
  }).then(async value => {
    if (disposed) return void value.remove().catch(console.error);
    registration = value;
    // A window shown behind may have been clicked before the listener existed; later events take precedence.
    if (behind) {
      const { focused } = await getWindow(windowId);
      if (focused && !sawFocusEvent) focusChanged(true);
    }
  }).catch(console.error);
  return () => {
    disposed = true;
    liveWindowIds.delete(windowId);
    if (focusedWindowId === windowId) setFocusedWindow(null);
    const index = focusOrder.indexOf(windowId);
    if (index >= 0) focusOrder.splice(index, 1);
    void registration?.remove().catch(console.error);
  };
}

export function useDocumentWindow(windowId: string, onToggleSidebar: () => void, onFocus?: () => void) {
  useEffect(() => trackDocumentWindow(windowId, onFocus), [onFocus, windowId]);
  useRoutedHotkeys({
    definitions: sidebarHotkeyDefinitions,
    handlers: { toggleSidebar: onToggleSidebar },
    router: documentWindowHotkeyRouter,
    scope: { kind: "window", windowId },
    onError: console.error,
  });
}

/** Per-window targets for app-level menus and open requests, resolved by focus order, then registration order. */
export function createDocumentWindowRegistry<T>() {
  const targets = new Map<string, T>();
  return {
    active(): T | undefined {
      for (let index = focusOrder.length - 1; index >= 0; index--) {
        const target = targets.get(focusOrder[index]);
        if (target) return target;
      }
      return [...targets.values()].pop();
    },
    register(windowId: string, target: T) {
      targets.delete(windowId);
      targets.set(windowId, target);
      return () => { if (targets.get(windowId) === target) targets.delete(windowId); };
    },
  };
}

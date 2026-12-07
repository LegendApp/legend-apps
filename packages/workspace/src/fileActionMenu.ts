import { showContextMenu, type MenuItem } from "@legendapp/spark/context-menu";

const actions = [
  { type: "action", id: "rename", label: "Rename" },
  { type: "action", id: "reveal", label: "Reveal in Finder" },
  { type: "action", id: "delete", label: "Delete" },
] as const satisfies readonly MenuItem[];

export type FileAction = typeof actions[number]["id"];

export type FileActionMenu = {
  windowId: string;
  isFilePath?: (path: string) => boolean;
  onOpen: (path: string) => Promise<(action: FileAction) => void | Promise<void>>;
  onError: (error: unknown) => void;
};

export async function showFileActionMenu(menu: FileActionMenu, path: string, position: { x: number; y: number }, present = showContextMenu) {
  const actOnFile = await menu.onOpen(path);
  const selected = await present({ items: actions, position, windowId: menu.windowId });
  if (selected.canceled) return;
  const action = actions.find(({ id }) => id === selected.itemId);
  if (action) await actOnFile(action.id);
}

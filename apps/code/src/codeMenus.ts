import { type MenuRootItem } from "@legendapp/spark/menus";
import { macMenuPlacement, workspaceMenuItems } from "@legend-apps/workspace/menu-items";

// File > Close stays native until this takes its role, so it is added only while a viewer window is key.
export const closeTabMenuItem = { type: "action", id: "closeTab", target: { role: "close" }, label: "Close", shortcut: "Cmd+w" } as const;

export const searchProjectFilesMenuItem = {
  type: "action",
  id: "searchProjectFiles",
  label: "Search project files…",
  shortcut: "Cmd+p",
  placement: { after: { role: "open" } },
} as const;

export const codeMenuConfig: MenuRootItem[] = [
  { type: "submenu",
    id: "editor", label: "Editor", placement: macMenuPlacement.appMenu, items: [
      { type: "checkbox", id: "automaticPairs", label: "Automatic Bracket and Quote Pairs", checked: true },
      { type: "action", id: "goToLine", label: "Go to Line…", shortcut: "Cmd+l" },
      { type: "action", id: "indent", label: "Indent Lines", shortcut: "Cmd+]" },
      { type: "action", id: "outdent", label: "Outdent Lines", shortcut: "Cmd+[" },
      { type: "action", id: "toggleComment", label: "Toggle Line Comments", shortcut: "Cmd+/" },
      { type: "action", id: "duplicateLine", label: "Duplicate Lines", shortcut: "Cmd+Shift+d" },
      { type: "action", id: "moveLineUp", label: "Move Lines Up", shortcut: "Alt+Up" },
      { type: "action", id: "moveLineDown", label: "Move Lines Down", shortcut: "Alt+Down" },
    ],
  },
  { type: "submenu",
    id: "app",
    label: "Legend Code",
    target: { menu: "app" },
    items: [
      { type: "action",
        id: "settings",
        target: { role: "settings" }, label: "Settings…",
        },
    ],
  },
  { type: "submenu",
    id: "file",
    label: "File",
    target: { menu: "file" },
    placement: macMenuPlacement.file,
    items: [
      { ...workspaceMenuItems.newWindow, placement: { after: { role: "new" } } },
      { type: "action",
        id: "open",
        target: { role: "open" }, label: "Open…",
        shortcut: "Cmd+o",
      },
      { ...workspaceMenuItems.openFolder, placement: { after: { role: "open" } } },
      { ...workspaceMenuItems.openWorkspace, placement: { after: { id: "openFolder" } } },
      { type: "action", id: "save", target: { role: "save" }, label: "Save", shortcut: "Cmd+s" },
      { type: "action", id: "saveAs", target: { role: "saveAs" }, label: "Save As…", shortcut: "Cmd+Shift+s" },
      { ...workspaceMenuItems.saveWorkspace, placement: { after: { role: "saveAs" } } },
    ],
  },
];

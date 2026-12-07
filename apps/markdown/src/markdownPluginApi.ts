/**
 * The Markdown plugin contract, version 1. Plugins contribute commands and settings; the app owns activation, menus,
 * toolbar, shortcuts, persistence and every document write. A command reads blocks and may propose one edit, which the
 * user reviews before the app applies it as a single undoable change.
 */
import { observable } from "@legendapp/state";

export const markdownPluginApiVersion = 1;

export type MarkdownPluginBlock = { id: string; markdown: string; type: string; headingLevel: number };

export type MarkdownPluginSetting = { id: string; title: string; description?: string } & (
  | { type: "boolean"; default: boolean }
  | { type: "string"; default: string }
);

/** Every declared setting's stored value, or its default when none of the declared type is stored. */
export type MarkdownPluginSettingValues = Readonly<Record<string, boolean | string>>;

export type MarkdownDocumentEdit = { blockId: string; before: string; after: string };

export type MarkdownPluginResult = { message: string; edit?: MarkdownDocumentEdit };

export type MarkdownPluginCommand = {
  id: string;
  title: string;
  icon?: string;
  /** The initial key binding; users change it in Settings → Hotkeys. */
  defaultShortcut?: string;
  /** Synchronous and free of side effects: the app runs it again to confirm a proposal before applying it. */
  run(context: { blocks: readonly MarkdownPluginBlock[]; settings: MarkdownPluginSettingValues }): MarkdownPluginResult;
};

export type MarkdownPlugin = {
  apiVersion: typeof markdownPluginApiVersion;
  id: string;
  name: string;
  version: string;
  commands: readonly MarkdownPluginCommand[];
  defaultEnabled?: boolean;
  settings?: readonly MarkdownPluginSetting[];
};

export const markdownPluginIdPattern = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

const activated = new Map<string, MarkdownPlugin>();

/** Changes on every activation and disposal, for mounted menus, toolbars and shortcuts. */
export const markdownPluginActivations$ = observable(0);
const activationsChanged = () => markdownPluginActivations$.set((count) => count + 1);

/** The ID of the built-in plugin already using one of `ids`. */
export function getMarkdownPluginIdOwner(ids: readonly string[]) {
  return getActivatedMarkdownPlugins().find(({ id, commands, settings = [] }) => (
    [id, ...[...commands, ...settings].map((contribution) => contribution.id)].some((owned) => ids.includes(owned))
  ))?.id;
}

export function getActivatedMarkdownPlugins(): MarkdownPlugin[] {
  return [...activated.values()];
}

/** Validates and registers a plugin built into the app. Nothing is registered when it throws. Returns its disposer. */
export function activateMarkdownPlugin(plugin: MarkdownPlugin): () => void {
  if (plugin.apiVersion !== markdownPluginApiVersion) {
    throw new Error(`${plugin.id} needs plugin API ${String(plugin.apiVersion)}; this app provides ${markdownPluginApiVersion}`);
  }
  if (!markdownPluginIdPattern.test(plugin.id)) throw new Error(`Plugin id "${plugin.id}" must be lowercase and dotted`);
  if (activated.has(plugin.id)) throw new Error(`Plugin "${plugin.id}" is already active`);
  const otherIds = new Set(getActivatedMarkdownPlugins().flatMap(({ commands, settings = [] }) => (
    [...commands, ...settings].map(({ id }) => id)
  )));
  const seen = new Set<string>();
  for (const { id } of [...plugin.commands, ...(plugin.settings ?? [])]) {
    if (!id.startsWith(`${plugin.id}.`)) throw new Error(`"${id}" must start with "${plugin.id}."`);
    if (seen.has(id) || otherIds.has(id)) throw new Error(`"${id}" is declared twice`);
    seen.add(id);
  }
  for (const setting of plugin.settings ?? []) {
    if (typeof setting.default !== setting.type) throw new Error(`"${setting.id}" default must be a ${setting.type}`);
  }
  activated.set(plugin.id, plugin);
  activationsChanged();
  return () => {
    if (activated.get(plugin.id) === plugin && activated.delete(plugin.id)) activationsChanged();
  };
}

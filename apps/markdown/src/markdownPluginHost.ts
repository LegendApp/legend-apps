import type { MarkdownDocumentCommands } from "@legend-apps/markdown-document";
import { observable } from "@legendapp/state";
import { useValue } from "@legendapp/state/react";
import { useMemo, type RefObject } from "react";
import { headingCheckPlugin } from "./headingCheckPlugin";
import {
  activateMarkdownPlugin,
  getActivatedMarkdownPlugins,
  markdownPluginApiVersion,
  markdownPluginActivations$,
  type MarkdownDocumentEdit,
  type MarkdownPlugin,
  type MarkdownPluginCommand,
  type MarkdownPluginSetting,
  type MarkdownPluginSettingValues,
} from "./markdownPluginApi";
import { createMarkdownManifestPlugin } from "./markdownPlugins";
import {
  getMarkdownPluginState,
  useMarkdownBuiltInPluginEnabled,
  setMarkdownPluginSettingValue,
  useMarkdownPluginState,
  type MarkdownPluginState,
  type MarkdownToolbarLayoutId,
} from "./markdownSettings";

activateMarkdownPlugin(headingCheckPlugin);
export const markdownCommentsPluginId = "so.legend.comments";
const commentsPlugin = {
  apiVersion: markdownPluginApiVersion,
  id: markdownCommentsPluginId,
  name: "Comments",
  version: "1.0.0",
  defaultEnabled: false,
  commands: [],
} satisfies MarkdownPlugin;
activateMarkdownPlugin(commentsPlugin);

export const markdownDocumentChatPluginId = "so.legend.document-chat";
const documentChatPlugin = {
  apiVersion: markdownPluginApiVersion,
  id: markdownDocumentChatPluginId,
  name: "Document Chat",
  version: "1.0.0",
  defaultEnabled: false,
  commands: [],
} satisfies MarkdownPlugin;
activateMarkdownPlugin(documentChatPlugin);

export const markdownSuggestedEditsPluginId = "so.legend.suggested-edits";
const suggestedEditsPlugin = {
  apiVersion: markdownPluginApiVersion,
  id: markdownSuggestedEditsPluginId,
  name: "Suggested Edits",
  version: "1.0.0",
  defaultEnabled: false,
  commands: [],
} satisfies MarkdownPlugin;
activateMarkdownPlugin(suggestedEditsPlugin);

export const markdownEditorialReviewPluginId = "so.legend.editorial-review";
const editorialReviewPlugin = {
  apiVersion: markdownPluginApiVersion,
  id: markdownEditorialReviewPluginId,
  name: "Editorial Review",
  version: "1.0.0",
  defaultEnabled: false,
  commands: [],
} satisfies MarkdownPlugin;
activateMarkdownPlugin(editorialReviewPlugin);

export function useMarkdownEditorialReviewEnabled() {
  return useMarkdownBuiltInPluginEnabled(editorialReviewPlugin.id, editorialReviewPlugin.defaultEnabled) && __DEV__;
}

export function useMarkdownSuggestedEditsEnabled() {
  return useMarkdownBuiltInPluginEnabled(suggestedEditsPlugin.id, suggestedEditsPlugin.defaultEnabled) && __DEV__;
}

export function useMarkdownDocumentChatEnabled() {
  return useMarkdownBuiltInPluginEnabled(documentChatPlugin.id, documentChatPlugin.defaultEnabled) && __DEV__;
}

export function useMarkdownCommentsEnabled() {
  return useMarkdownBuiltInPluginEnabled(commentsPlugin.id, commentsPlugin.defaultEnabled) && __DEV__;
}

/** A command of an enabled plugin, with that plugin's current setting values. */
export type MarkdownHostCommand = MarkdownPluginCommand & { pluginName: string; settings: MarkdownPluginSettingValues };

function listBuiltInPlugins({ builtInEnabled }: MarkdownPluginState) {
  return getActivatedMarkdownPlugins().map((plugin) => ({ plugin, enabled: builtInEnabled?.[plugin.id] ?? plugin.defaultEnabled ?? true }));
}

/** Built-in plugins, then installed manifests. */
function listPlugins(state: MarkdownPluginState) {
  return [
    ...listBuiltInPlugins(state),
    ...state.installed.map(({ enabled, manifest }) => ({ plugin: createMarkdownManifestPlugin(manifest), enabled })),
  ];
}

function settingValue(setting: MarkdownPluginSetting, { ruleOverrides, values }: MarkdownPluginState) {
  // Rule settings keep the storage presets write, `<rule id>.enabled` and `<rule id>.replace`.
  const split = setting.id.lastIndexOf(".");
  const stored: unknown = values?.[setting.id] ??
    (ruleOverrides?.[setting.id.slice(0, split)] as Record<string, unknown> | undefined)?.[setting.id.slice(split + 1)];
  return typeof stored === setting.type ? stored as boolean | string : setting.default;
}

function settingValues(plugin: MarkdownPlugin, state: MarkdownPluginState): MarkdownPluginSettingValues {
  return Object.fromEntries((plugin.settings ?? []).map((setting) => [setting.id, settingValue(setting, state)]));
}

function listCommands(state: MarkdownPluginState): MarkdownHostCommand[] {
  if (!__DEV__) return [];
  return listPlugins(state).filter(({ enabled }) => enabled).flatMap(({ plugin }) => {
    const settings = settingValues(plugin, state);
    return plugin.commands.map((command) => ({ ...command, pluginName: plugin.name, settings }));
  });
}

export function getMarkdownPluginCommands() {
  return listCommands(getMarkdownPluginState());
}

/** Resolves an enabled plugin's command at dispatch time, so disabling a plugin takes effect immediately. */
export function getMarkdownPluginCommand(commandId: string) {
  return getMarkdownPluginCommands().find(({ id }) => id === commandId);
}

/** Plugin state that also changes identity when built-in plugins are activated or disposed. */
function useHostState() {
  const state = useMarkdownPluginState();
  const activations = useValue(markdownPluginActivations$);
  return useMemo(() => ({ ...state }), [activations, state]);
}

export function useMarkdownPluginCommands() {
  const state = useHostState();
  return useMemo(() => listCommands(state), [state]);
}

export function useMarkdownPluginToolbarCommands(layoutId: MarkdownToolbarLayoutId) {
  const state = useHostState();
  return useMemo(() => {
    const ids = layoutId === "top" && Array.isArray(state.toolbar?.top) ? state.toolbar.top : [];
    const commands = listCommands(state);
    return ids.flatMap((id) => commands.find((command) => command.id === id) ?? []);
  }, [layoutId, state]);
}

export function getMarkdownPluginHotkeyDefinitions(commands: readonly MarkdownHostCommand[]) {
  return commands.map(({ id, title, pluginName, defaultShortcut }) => ({
    id,
    title: `${pluginName}: ${title}`,
    defaultBindings: defaultShortcut ? [defaultShortcut] : [],
  }));
}

export function useMarkdownBuiltInPlugins() {
  const state = useHostState();
  return useMemo(() => listBuiltInPlugins(state).map(({ plugin, enabled }) => (
    { plugin, enabled, values: settingValues(plugin, state) }
  )), [state]);
}

/** Sets a built-in plugin's declared setting. Installed manifests are configured by presets. */
export function setMarkdownPluginSetting(settingId: string, value: boolean | string) {
  const setting = getActivatedMarkdownPlugins().flatMap(({ settings = [] }) => settings).find(({ id }) => id === settingId);
  if (!setting) throw new Error(`"${settingId}" is not a plugin setting`);
  if (typeof value !== setting.type) throw new Error(`"${settingId}" must be a ${setting.type}`);
  setMarkdownPluginSettingValue(settingId, value);
}

type MarkdownPluginProposal = {
  message: string;
  pending?: { commandId: string; edit: MarkdownDocumentEdit };
};

export type MarkdownPluginReview = ReturnType<typeof createMarkdownPluginReview>;

/** One editor's command results. Documents are read and written only here. */
export function createMarkdownPluginReview(commandsRef: RefObject<MarkdownDocumentCommands | null>) {
  const proposal$ = observable<MarkdownPluginProposal | undefined>(undefined);
  const fail = (error: unknown) => proposal$.set({ message: String(error) });

  return {
    proposal$,
    async run(commandId: string) {
      const commands = commandsRef.current;
      if (!commands || !getMarkdownPluginCommand(commandId)) return;
      try {
        const { blocks } = await commands.readBlocks();
        // The plugin or its settings can change during the read.
        const command = getMarkdownPluginCommand(commandId);
        if (!command) return;
        const { message, edit } = command.run({ blocks, settings: command.settings });
        proposal$.set({ message, pending: edit && { commandId, edit } });
      } catch (error) {
        fail(error);
      }
    },
    async apply() {
      const proposal = proposal$.peek();
      const commands = commandsRef.current;
      if (!proposal?.pending || !commands) return;
      const { commandId, edit } = proposal.pending;
      // A second press must not apply or report this proposal again.
      proposal$.set({ message: proposal.message });
      try {
        // The command runs again on the document as it is now, so a change anywhere in it or to the plugin counts.
        const { generation, blocks } = await commands.readBlocks();
        const command = getMarkdownPluginCommand(commandId);
        const current = command?.run({ blocks, settings: command.settings }).edit;
        const applied = !!current && current.blockId === edit.blockId && current.before === edit.before && current.after === edit.after &&
          commands.replaceBlockText(generation, edit.blockId, edit.before, edit.after);
        proposal$.set({ message: applied ? "Fix applied" : "The document or plugin changed; suggestion withdrawn. Check again." });
      } catch (error) {
        fail(error);
      }
    },
    dismiss() {
      proposal$.set(undefined);
    },
  };
}

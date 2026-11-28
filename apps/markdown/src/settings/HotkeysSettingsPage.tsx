import {
  HotkeyBindingsSettingsContent as SharedHotkeysSettingsContent,
  HotkeyBindingsSettingsPage as SharedHotkeysSettingsPage,
} from "@legendapp/spark/shortcuts/commands";
import type { HotkeyDefinition } from "@legendapp/spark/shortcuts/commands";
import { useMemo } from "react";
import { markdownHotkeyDefinitions } from "../markdownHotkeys";
import { getMarkdownPluginHotkeyDefinitions, useMarkdownPluginCommands } from "../markdownPluginHost";
import {
  setMarkdownHotkeySetting,
  useMarkdownHotkeySettings,
} from "../markdownSettings";

function useHotkeyDefinitions() {
  const pluginCommands = useMarkdownPluginCommands();
  return useMemo<readonly HotkeyDefinition<string>[]>(
    () => [...markdownHotkeyDefinitions, ...getMarkdownPluginHotkeyDefinitions(pluginCommands)],
    [pluginCommands],
  );
}

export function HotkeysSettingsPage() {
  const hotkeys = useMarkdownHotkeySettings();
  const definitions = useHotkeyDefinitions();

  return (
    <SharedHotkeysSettingsPage
      maxBindingsPerCommand={1}
      definitions={definitions}
      onChange={setMarkdownHotkeySetting}
      values={hotkeys}
    />
  );
}

export function HotkeysSettingsContent() {
  const hotkeys = useMarkdownHotkeySettings();
  const definitions = useHotkeyDefinitions();

  return (
    <SharedHotkeysSettingsContent
      maxBindingsPerCommand={1}
      definitions={definitions}
      onChange={setMarkdownHotkeySetting}
      showTitle={false}
      values={hotkeys}
    />
  );
}

import * as React from "react";
import * as JSXRuntime from "react/jsx-runtime";
import * as ReactNative from "react-native";
import type { PersonalPluginRevision } from "./markdownPersonalPlugins";

export type PersonalPluginPanelProps = Readonly<{
  selectionText: string;
  revealSelection: () => void;
  proposeEdit: (replacement: string) => void;
}>;

const hostModules = { react: React, "react/jsx-runtime": JSXRuntime, "react-native": ReactNative };

export function loadPersonalPluginPanel({ draft }: PersonalPluginRevision) {
  const module = { exports: { default: undefined as React.ComponentType<PersonalPluginPanelProps> | undefined } };
  function requireHostModule(id: string) {
    if (!Object.prototype.hasOwnProperty.call(hostModules, id)) throw new Error(`Unsupported plugin import: ${id}`);
    return hostModules[id as keyof typeof hostModules];
  }
  new Function("require", "module", "exports", draft.javascript)(requireHostModule, module, module.exports);
  const panel = module.exports?.default;
  if (typeof panel !== "function") throw new Error("Export a React Native function component as the default export.");
  return panel;
}

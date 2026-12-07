import { sha256 } from "@legend-apps/runtime-utils/src/sha256";
import { observable } from "@legendapp/state";
import type { PersonalPluginDraft } from "./markdownPersonalPluginAuthoring";
import { markdownStorage } from "./markdownStorage";

export type PersonalPluginRevision = Readonly<{ draft: PersonalPluginDraft; digest: string }>;
export type PersonalPlugin = Readonly<{
  id: string;
  revision: PersonalPluginRevision;
  previous?: PersonalPluginRevision;
  confirmed?: boolean;
  enabled: boolean;
  pinned: boolean;
  opening?: number;
  error?: string;
}>;

const path = "personal-plugins.json";

export function isPersonalPluginId(id: string) {
  return /^personal\.[a-f0-9]{32}$/.test(id);
}

function digest(draft: PersonalPluginDraft) {
  return sha256(JSON.stringify([draft.sdkVersion, draft.name, draft.actionTitle, draft.example, draft.source, draft.javascript]));
}

function isRevision(value: unknown): value is PersonalPluginRevision {
  if (!value || typeof value !== "object") return false;
  const { draft, digest: approvedDigest } = value as PersonalPluginRevision;
  return !!draft && draft.sdkVersion === 1 && typeof approvedDigest === "string" &&
    [draft.name, draft.actionTitle, draft.example, draft.source, draft.javascript].every(text => typeof text === "string" && text.length > 0) &&
    digest(draft) === approvedDigest;
}

function isPlugin(value: unknown): value is PersonalPlugin {
  if (!value || typeof value !== "object") return false;
  const plugin = value as PersonalPlugin;
  return typeof plugin.id === "string" && isPersonalPluginId(plugin.id) &&
    typeof plugin.enabled === "boolean" && typeof plugin.pinned === "boolean" && isRevision(plugin.revision) &&
    (plugin.previous === undefined || isRevision(plugin.previous));
}

function recover(plugin: PersonalPlugin, error: string): PersonalPlugin {
  const { previous, revision } = plugin;
  return { ...plugin, revision: previous ?? revision, previous: undefined, confirmed: !!previous, enabled: previous !== undefined, opening: undefined, error };
}

export function createPersonalPluginStore(storage: Pick<typeof markdownStorage, "read" | "write">) {
  const plugins$ = observable<readonly PersonalPlugin[]>([]);
  const available$ = observable(false);
  let initialized = false;
  let nextAttempt = 0;

  function save(plugins: readonly PersonalPlugin[]) {
    storage.write(path, plugins, { format: "json" });
    plugins$.set(plugins);
  }

  function update(id: string, change: (plugin: PersonalPlugin) => PersonalPlugin | null) {
    const current = plugins$.peek();
    const index = current.findIndex(plugin => plugin.id === id);
    if (index < 0) return;
    const next = change(current[index]);
    save(next ? current.map((plugin, at) => at === index ? next : plugin) : current.filter(plugin => plugin.id !== id));
  }

  function active(id: string, approvedDigest?: string) {
    if (!available$.peek()) return;
    return plugins$.peek().find(plugin => plugin.id === id && plugin.enabled &&
      (approvedDigest === undefined || plugin.revision.digest === approvedDigest));
  }

  function listCommands(plugins: readonly PersonalPlugin[], onlyPinned = false) {
    return plugins.flatMap(({ id, enabled, pinned, revision: { draft } }) => enabled && (!onlyPinned || pinned)
      ? [{ id, title: draft.actionTitle, pluginName: draft.name }] : []);
  }

  const commands$ = observable(() => listCommands(available$.get() ? plugins$.get() : []));
  const pinnedCommands$ = observable(() => listCommands(available$.get() ? plugins$.get() : [], true));

  return {
    available$,
    plugins$,
    commands$,
    pinnedCommands$,
    getCommands: () => commands$.peek(),
    active,
    initialize({ safeMode, primary }: { safeMode: boolean; primary: boolean }) {
      if (initialized || !primary) return;
      const saved = storage.read(path, { format: "json" });
      const plugins = Array.isArray(saved) ? saved.filter(isPlugin) : [];
      if (plugins.some(plugin => plugin.opening)) {
        save(plugins.map(plugin => plugin.opening ? recover(plugin, "An earlier load was interrupted.") : plugin));
      } else {
        plugins$.set(plugins);
      }
      available$.set(!safeMode);
      initialized = true;
    },
    approve(draft: PersonalPluginDraft, installed?: { id: string; digest: string }) {
      if (!available$.peek()) throw new Error("Executable plugins are unavailable in this session.");
      const revision = Object.freeze({ draft: Object.freeze({ ...draft }), digest: digest(draft) });
      if (!isRevision(revision)) throw new Error("Unsupported plugin revision.");
      if (installed) {
        const plugin = plugins$.peek().find(item => item.id === installed.id);
        if (plugin?.revision.digest !== installed.digest || plugin.opening) throw new Error("This plugin changed. Reopen its draft.");
        if (plugin.revision.digest === revision.digest) return;
        update(plugin.id, current => ({ ...current, revision, previous: current.confirmed ? current.revision : current.previous, confirmed: undefined, enabled: true, error: undefined }));
      } else {
        const id = "personal." + sha256(`${Date.now()}:${Math.random()}:${revision.digest}`).slice(0, 32);
        save([...plugins$.peek(), { id, revision, enabled: true, pinned: false }]);
      }
    },
    setEnabled(id: string, enabled: boolean) {
      update(id, plugin => ({ ...plugin, enabled, opening: undefined, error: undefined }));
    },
    setPinned(id: string, pinned: boolean) {
      update(id, plugin => ({ ...plugin, pinned }));
    },
    uninstall(id: string) {
      update(id, () => null);
    },
    begin(id: string, approvedDigest: string) {
      const plugin = active(id, approvedDigest);
      if (!plugin || plugin.opening || !isRevision(plugin.revision)) return;
      const attempt = ++nextAttempt;
      update(id, item => ({ ...item, opening: attempt }));
      return attempt;
    },
    mounted(id: string, approvedDigest: string, attempt: number) {
      if (active(id, approvedDigest)?.opening === attempt) {
        update(id, plugin => ({ ...plugin, opening: undefined, confirmed: true, error: undefined }));
      }
    },
    abandon(id: string, approvedDigest: string, attempt: number) {
      if (active(id, approvedDigest)?.opening === attempt) {
        update(id, plugin => ({ ...plugin, opening: undefined }));
      }
    },
    failed(id: string, approvedDigest: string, attempt: number, message: string) {
      const plugin = active(id, approvedDigest);
      if (plugin && (!plugin.opening || plugin.opening === attempt)) update(id, item => recover(item, message));
    },
  };
}

export const personalPlugins = createPersonalPluginStore(markdownStorage);

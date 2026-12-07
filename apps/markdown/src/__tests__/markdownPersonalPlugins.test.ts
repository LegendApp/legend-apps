import { createPersonalPluginStore } from "../markdownPersonalPlugins";
import { loadPersonalPluginPanel } from "../markdownPersonalPluginRuntime";
import type { PersonalPluginDraft } from "../markdownPersonalPluginAuthoring";

const first: PersonalPluginDraft = {
  sdkVersion: 1, name: "Tighten", actionTitle: "Tighten wording", example: "very good → good",
  source: "export default function Sidebar() { return null; }",
  javascript: "module.exports.default = function Sidebar() { return null; };",
};
const second = { ...first, source: first.source + "\n", javascript: first.javascript + "\n" };

function fixture() {
  let saved: unknown;
  const storage = {
    read: jest.fn(() => saved),
    write: jest.fn((_path: unknown, next: unknown) => { saved = JSON.parse(JSON.stringify(next)); }),
  };
  function start(safeMode = false) {
    const store = createPersonalPluginStore(storage as never);
    store.initialize({ safeMode, primary: true });
    return store;
  }
  return { start, storage, tamper: (change: (data: unknown) => unknown) => { saved = change(saved); } };
}

test("approves exact source and runtime output and only lists pinned entries in the selection toolbar", () => {
  const { start, tamper } = fixture();
  const store = start();
  store.approve(first);
  const [plugin] = store.plugins$.peek();
  expect(store.getCommands()).toEqual([{ id: plugin.id, title: first.actionTitle, pluginName: first.name }]);
  expect(store.pinnedCommands$.peek()).toEqual([]);
  store.setPinned(plugin.id, true);
  expect(store.pinnedCommands$.peek()).toEqual(store.getCommands());
  tamper(data => (data as Array<typeof plugin>).map(item => ({
    ...item, revision: { ...item.revision, draft: { ...item.revision.draft, javascript: "changed" } },
  })));
  expect(start().getCommands()).toEqual([]);
});

test("recovers an interrupted update to its activated revision, and a first load to disabled", () => {
  const { start } = fixture();
  const store = start();
  store.approve(first);
  const [plugin] = store.plugins$.peek();
  expect(store.begin(plugin.id, plugin.revision.digest)).toBeDefined();
  const recovered = start();
  expect(recovered.plugins$.peek()[0].enabled).toBe(false);
  recovered.setEnabled(plugin.id, true);
  const attempt = recovered.begin(plugin.id, plugin.revision.digest)!;
  recovered.mounted(plugin.id, plugin.revision.digest, attempt);
  const next = recovered.begin(plugin.id, plugin.revision.digest)!;
  recovered.abandon(plugin.id, plugin.revision.digest, attempt);
  expect(recovered.plugins$.peek()[0].opening).toBe(next);
  recovered.abandon(plugin.id, plugin.revision.digest, next);
  recovered.approve(second, { id: plugin.id, digest: plugin.revision.digest });
  const [updated] = recovered.plugins$.peek();
  expect(recovered.begin(plugin.id, plugin.revision.digest)).toBeUndefined();
  expect(recovered.begin(plugin.id, updated.revision.digest)).toBeDefined();
  expect(start().plugins$.peek()[0]).toMatchObject({ enabled: true, revision: plugin.revision });
});

test("safe mode allows removal and prevents activation or approval", () => {
  const { start } = fixture();
  const store = start();
  store.approve(first);
  const [plugin] = store.plugins$.peek();
  const safe = start(true);
  expect(safe.getCommands()).toEqual([]);
  expect(safe.begin(plugin.id, plugin.revision.digest)).toBeUndefined();
  expect(() => safe.approve(second)).toThrow("unavailable");
  safe.uninstall(plugin.id);
  expect(start().plugins$.peek()).toEqual([]);
});

test("loading uses host modules and rejects undeclared imports", () => {
  const store = fixture().start();
  store.approve(first);
  const [plugin] = store.plugins$.peek();
  expect(loadPersonalPluginPanel(plugin.revision).name).toBe("Sidebar");
  expect(() => loadPersonalPluginPanel({ ...plugin.revision, draft: { ...first, javascript: 'require("fs")' } })).toThrow("Unsupported plugin import");
});

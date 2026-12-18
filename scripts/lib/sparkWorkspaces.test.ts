import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import sparkCapabilities from "./sparkDesktopCapabilities.json";
import { test } from "node:test";
import { appIds, loadAppManifest, loadAppPackageMetadata, rootDir } from "./apps";
import { expandSparkSubpath } from "./sparkSubpaths";
import { codeDevGrammarWorkspace, prepareSparkWorkspace, sparkAppEntry, sparkConfig, sparkMetroBlockList, sparkWorkspace } from "./sparkWorkspaces";
import { preservePreviousSparkInstall, sharedSparkWorkspace, sparkSdkPackages } from "./sparkSdk";
import { getActiveNativePackages, getExcludedNativePackages } from "./nativeModules";
import { getMacOSSparkleFeedUrl, getMacOSSparklePublicEdKey } from "./release";
import { codeMenuConfig } from "../../apps/code/src/codeMenus";
import { diffMenuConfig } from "../../apps/diff/src/diffMenus";
import { markdownMenuConfig } from "../../apps/markdown/src/markdownMenus";

const require = createRequire(import.meta.url);
const sdkRoot = fs.realpathSync(path.resolve("node_modules/@legendapp/spark"));
const releaseFile = path.join(sdkRoot, "vendor/node_modules/@legendapp/spark-cli/dist/release.json");
const { toExpo } = require("@legendapp/spark/config");
const { identity } = require(path.join(sdkRoot, "vendor/node_modules/@legendapp/spark-desktop-config/identity.cjs"));

test("Code pins grammars only in its dedicated Debug workspace", async () => {
  const code = await loadAppManifest("code");
  const project = codeDevGrammarWorkspace("code", "dev");
  assert.equal(project, sparkWorkspace("code-dev-grammars"));
  const plugins = sparkConfig(code, "dev", project).expo.plugins ?? [];
  assert.ok(plugins.some(plugin => Array.isArray(plugin) && plugin[0].endsWith("withDevGrammars.cjs")));
  assert.doesNotMatch(JSON.stringify(sparkConfig(code)), /withDevGrammars/);
  assert.equal(codeDevGrammarWorkspace("code", "release"), undefined);
  assert.doesNotMatch(JSON.stringify(sparkConfig(code, "release", project)), /withDevGrammars/);
  for (const app of ["diff", "git", "slides"]) {
    assert.equal(codeDevGrammarWorkspace(app, "dev"), undefined);
    assert.doesNotMatch(JSON.stringify(sparkConfig(await loadAppManifest(app), "dev", project)), /withDevGrammars/);
  }
});

for (const [app, items] of Object.entries({ code: codeMenuConfig, diff: diffMenuConfig, markdown: markdownMenuConfig })) {
  test(`${app} menus bind native commands without depending on display labels`, async () => {
    const { menuItems } = require(path.join(sdkRoot, "vendor/node_modules/@legendapp/spark-desktop-app/src/contracts/menu.ts"));
    const { composeWindowsMenus } = require(path.join(sdkRoot, "vendor/node_modules/@legendapp/spark-native-menu/src/windows-menus.ts"));
    const native = [
      { id: "native-app", target: { menu: "app" }, items: [{ role: "about" }, { role: "settings" }] },
      { id: "native-file", target: { menu: "file" }, items: ["new", "open", "close", "save", "saveAs"].map(role => ({ role })) },
      { id: "native-edit", target: { menu: "edit" }, items: [{ role: "undo" }, { role: "redo" }, { role: "selectAll" }] },
      { id: "native-view", target: { menu: "view" }, items: [{ role: "toggleFullscreen" }] },
      { id: "native-window", target: { menu: "window" }, items: [] },
    ];
    const contribution = menuItems(items, { types: ["action", "checkbox", "separator", "submenu", "role"], shortcuts: true, targeting: true }, "macos");
    const result = composeWindowsMenus(new Map([["native", native], [app, contribution]]));
    const manifest = await loadAppManifest(app);
    assert.equal(result.find((item: any) => item.target?.menu === "app").title, manifest.displayName);
    assert.equal(result.filter((item: any) => item.target?.menu === "file").length, 1);
    const file = result.find((item: any) => item.target?.menu === "file");
    assert.equal(file.items.filter((item: any) => item.role === "saveAs" || item.target?.role === "saveAs").length, 1);
  });
}

test("all workspace consumers resolve the root catalog Spark SDK", async () => {
  const root = path.resolve(import.meta.dirname, "../..");
  const repo = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(repo.dependencies["@legendapp/spark"], "catalog:");
  assert.equal(repo.overrides?.["@legendapp/spark"], undefined);
  const sdk = repo.catalog["@legendapp/spark"];
  const project = prepareSparkWorkspace(await loadAppManifest("hello-world"));
  const generated = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"));
  assert.equal(generated.dependencies["@legendapp/spark"], sdk);
  assert.equal(generated.overrides["@legendapp/spark"], sdk);
  assert.match(sdk, /^\d+\.\d+\.\d+$/);
  assert.ok(Object.values(generated.overrides).every(value => typeof value !== "string" || !value.includes("legend-spark/artifacts")));
  for (const pkg of sparkSdkPackages) assert.ok(pkg.root.startsWith(sdkRoot));
  for (const folder of ["apps", "packages"]) for (const name of fs.readdirSync(path.join(root, folder))) {
    const file = path.join(root, folder, name, "package.json");
    if (!fs.existsSync(file)) continue;
    const dependency = JSON.parse(fs.readFileSync(file, "utf8")).dependencies?.["@legendapp/spark"];
    if (dependency) assert.equal(dependency, "catalog:", `${folder}/${name} must share the current SDK`);
  }
});

test("Spark initializes fresh generated workspaces and preserves their migration receipt", async t => {
  fs.mkdirSync(sharedSparkWorkspace, { recursive: true });
  const project = fs.mkdtempSync(path.join(sharedSparkWorkspace, ".init-test-"));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const manifest = await loadAppManifest("hello-world");
  prepareSparkWorkspace(manifest, "dev", project);
  const { version } = JSON.parse(fs.readFileSync(path.join(sdkRoot, "package.json"), "utf8"));
  const receipt = path.join(project, ".spark/version");
  const pointer = path.join(project, "AGENTS.md");
  assert.equal(fs.readFileSync(receipt, "utf8"), `${version}\n`);
  const instructions = fs.readFileSync(pointer, "utf8");
  assert.match(instructions, /<!-- spark:skill:start -->/);
  prepareSparkWorkspace(manifest, "dev", project);
  assert.equal(fs.readFileSync(pointer, "utf8"), instructions);

  const transport = JSON.parse(fs.readFileSync(path.join(project, "app.json"), "utf8"));
  assert.equal(transport.expo.experiments.tsconfigPaths, false);
  assert.equal(transport.expo.extra.spark.projectId, "so.legend.helloworld.macos");
});

test("regeneration applies Spark's migration for an existing 0.0.3 workspace", async t => {
  fs.mkdirSync(sharedSparkWorkspace, { recursive: true });
  const project = fs.mkdtempSync(path.join(sharedSparkWorkspace, ".migration-test-"));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, ".spark"));
  fs.writeFileSync(path.join(project, ".spark/version"), "0.0.3\n");
  const instructions = path.join(project, "AGENTS.md");
  fs.writeFileSync(instructions, "Local instructions.\n");

  prepareSparkWorkspace(await loadAppManifest("hello-world"), "dev", project);

  assert.match(fs.readFileSync(path.join(project, ".spark/upgrade-notes.md"), "utf8"), /\[0\.0\.4\]/);
  assert.match(fs.readFileSync(instructions, "utf8"), /^Local instructions\.\n.*spark:skill:start/s);
});

test("a shared native host workspace preserves the normal app workspace", async () => {
  const manifest = await loadAppManifest("hello-world");
  const app = prepareSparkWorkspace(manifest);
  const original = fs.readFileSync(path.join(app, "desktop.config.json"), "utf8");
  const host = fs.mkdtempSync(path.join(sharedSparkWorkspace, ".shared-host-test-"));
  try {
    prepareSparkWorkspace({ ...manifest, displayName: "Shared Host" }, "dev", host);
    assert.equal(JSON.parse(fs.readFileSync(path.join(host, "desktop.config.json"), "utf8")).name, "Shared Host");
    assert.equal(fs.readFileSync(path.join(app, "desktop.config.json"), "utf8"), original);
  } finally { fs.rmSync(host, { recursive: true, force: true }); }
});

test("the root install pins Spark's published native archives", async () => {
  const release = JSON.parse(fs.readFileSync(releaseFile, "utf8"));
  assert.equal(rootDir, path.resolve("."));
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  for (const [name, asset] of Object.entries(release.packages) as [string, { url: string }][]) {
    assert.equal(pkg.overrides[name], asset.url, name);
  }
});

test("Metro excludes sibling consumer installs while retaining its dependencies and shared source", () => {
  const patterns = sparkMetroBlockList("code").map(pattern => new RegExp(pattern));
  const blocked = (file: string) => patterns.some(pattern => pattern.test(file));
  assert.equal(blocked(path.join(sparkWorkspace("test-kitchen-sink"), "node_modules/react/index.js")), true);
  assert.equal(blocked(sparkWorkspace("code-other")), true);
  assert.equal(blocked(path.resolve("shell/.legend/workspaces/dev/code/node_modules/react/index.js")), true);
  assert.equal(blocked(path.join(sparkWorkspace("code"), "node_modules/react/index.js")), false);
  assert.equal(blocked(path.join(sparkWorkspace("code"), ".spark/products/app")), true);
  assert.equal(blocked(path.join(sharedSparkWorkspace, "node_modules/react/index.js")), true);
  assert.equal(blocked(path.resolve("node_modules/react/index.js")), false);
  assert.equal(blocked(path.join(sharedSparkWorkspace, ".legacy-installs/code/node_modules/react/index.js")), true);
  assert.equal(blocked(path.resolve("packages/source-editor/src/index.tsx")), false);
  assert.equal(blocked(path.resolve("apps/code/src/App.tsx")), false);
});

test("Metro resolves animation runtimes and their self-imports from the native host", async () => {
  const project = prepareSparkWorkspace(await loadAppManifest("hello-world"));
  const config = { server: {}, resolver: { resolveRequest: (context: { originModulePath: string }, _name: string, _platform: string) => context.originModulePath } };
  const module = { exports: {} as typeof config };
  const dependencies: Record<string, unknown> = {
    "node:path": path,
    "expo-desktop-metro-config": { makeMetroConfig: () => config },
    "@legendapp/spark/metro": { withDesktop: (value: unknown) => value },
    "uniwind/metro": { withUniwindConfig: (value: unknown) => value },
  };
  new Function("require", "module", "__dirname", fs.readFileSync(path.join(project, "metro.config.js"), "utf8"))(
    (name: string) => dependencies[name], module, project,
  );
  const context = { originModulePath: path.resolve("apps/slides/node_modules/react-native-worklets/src/createSerializable.ts") };
  for (const name of ["react-native-worklets", "react-native-worklets/src/index", "react-native-reanimated", "react-native-reanimated/lib/module/index"]) {
    assert.equal(module.exports.resolver.resolveRequest(context, name, "macos"), path.join(project, "index.ts"));
  }
  const libraryContext = { originModulePath: path.resolve("packages/presentation/src/index.tsx") };
  assert.equal(module.exports.resolver.resolveRequest(libraryContext, "@shopify/react-native-skia", "macos"), path.join(project, "index.ts"));
  assert.equal(module.exports.resolver.resolveRequest(libraryContext, "./local", "macos"), libraryContext.originModulePath);
  const vendorContext = { originModulePath: path.join(sharedSparkWorkspace, "node_modules/vendor/index.js") };
  assert.equal(module.exports.resolver.resolveRequest(vendorContext, "vendor-peer", "macos"), vendorContext.originModulePath);
});

test("generated native config loads the current Spark native API", async () => {
  const manifest = await loadAppManifest("hello-world");
  const project = prepareSparkWorkspace(manifest);
  const config = require(path.join(project, "react-native.config.js"));
  for (const name of sparkConfig(manifest).expo.autolinking.exclude) {
    assert.equal(config.dependencies[name]?.platforms?.macos, null, name);
  }
});

test("Slides Release declares its built-in compiler helper; Debug uses the checkout", async () => {
  const manifest = await loadAppManifest("slides");
  const release = sparkConfig(manifest, "release");
  assert.deepEqual(release.helpers?.["slides-compiler"]["macos-arm64"], { directory: ".spark/compiler/helper", executable: "run" });
  assert.equal(sparkConfig(manifest, "dev").helpers, undefined);
});

test("unknown declared native modules cannot be silently excluded", async () => {
  const manifest = await loadAppManifest("hello-world");
  const invalid = { ...manifest, nativeModules: { ...manifest.nativeModules, macos: ["@legend-apps/missing-native-module"] } };
  assert.throws(() => getActiveNativePackages(invalid, "macos"), /unregistered native package/);
});

test("the generated macOS entry initializes the runtime before loading the shell", async () => {
  const markdown = await loadAppManifest("markdown");
  const slides = await loadAppManifest("slides");
  for (const [manifest, mode, managed, expected] of [
    [markdown, "release", true, "@legendapp/spark/app-entry"],
    [slides, "release", true, "@legendapp/spark/app-entry"],
    [markdown, "release", false, "react-native"],
    [markdown, "dev", false, "expo"],
    [{ ...markdown, expoModules: { macos: true } }, "release", false, "expo"],
    [slides, "release", false, "expo"],
  ] as const) {
    const calls: unknown[] = [];
    const shell = () => null;
    runInNewContext(sparkAppEntry(manifest, mode, managed), {
      require(name: string) {
        calls.push(name);
        if (name === "@legendapp/spark/app-entry") return { registerApp: (load: () => unknown) => calls.push("main", load()) };
        if (name === expected) return name === "react-native"
          ? { AppRegistry: { registerComponent: (key: string, get: () => unknown) => calls.push(key, get()) } }
          : { registerRootComponent: (component: unknown) => calls.push("main", component) };
        return { default: shell };
      },
    });
    assert.deepEqual(calls, [...(expected === "react-native" ? ["expo/src/winter"] : []), expected, path.join(rootDir, "shell/src/ShellApp"), "main", shell]);
  }
});

test("Markdown release selects the bundled native dependencies", async () => {
  const config = sparkConfig(await loadAppManifest("markdown"), "release");
  for (const name of ["@legendapp/spark-desktop-links", "@legendapp/spark-processes", "react-native-webview"]) {
    assert.ok(config.include.includes(name), `${name} must be explicitly selected`);
    assert.ok(!config.expo.autolinking.exclude.includes(name), `${name} must not be excluded`);
  }
  const canSkipWorklets = fs.existsSync(path.join(path.dirname(releaseFile), "no-worklets.cjs"));
  assert.equal(config.include.includes("react-native-worklets"), !canSkipWorklets);
  assert.equal(config.expo.autolinking.exclude.includes("react-native-worklets"), canSkipWorklets);
  assert.ok(!config.include.includes("react-native-reanimated"));
  assert.ok(config.expo.autolinking.exclude.includes("react-native-reanimated"));
});

for (const name of ["@legend-apps/markdown-block-editor", "@legend-apps/markdown-parser", "react-native-worklets"]) {
  test(`Chat History release selects the bundled native dependency ${name}`, async () => {
    const config = sparkConfig(await loadAppManifest("chat-history"), "release");
    assert.ok(config.include.includes(name), `${name} must be explicitly selected`);
    assert.ok(!config.expo.autolinking.exclude.includes(name), `${name} must not be excluded`);
    for (const unused of ["@legendapp/spark-processes", "react-native-reanimated", "react-native-webview"]) {
      assert.ok(!config.include.includes(unused), `${unused} must remain unused`);
      assert.ok(config.expo.autolinking.exclude.includes(unused), `${unused} must remain excluded`);
    }
  });
}

test("Chat History release does not exclude peer native dependencies of included packages", async () => {
  const manifest = await loadAppManifest("chat-history");
  const config = sparkConfig(manifest, "release");
  for (const pkg of getActiveNativePackages(manifest, "macos")) {
    const metadata = JSON.parse(fs.readFileSync(path.join(pkg.root, "package.json"), "utf8"));
    for (const peer of Object.keys(metadata.peerDependencies ?? {})) {
      assert.ok(!config.expo.autolinking.exclude.includes(peer), `${peer} required by ${pkg.name} must not be excluded`);
    }
  }
});

for (const name of ["@legend-apps/instrumentation", "react-native-worklets"]) {
  test(`Diff release selects the bundled native dependency ${name}`, async () => {
    const config = sparkConfig(await loadAppManifest("diff"), "release");
    assert.ok(config.include.includes(name), `${name} must be explicitly selected`);
    assert.ok(!config.expo.autolinking.exclude.includes(name), `${name} must not be excluded`);
  });
}

test("manifests declare Spark modules by import subpath", async () => {
  assert.deepEqual(expandSparkSubpath("@legendapp/spark/dialogs"), ["@legendapp/spark-file-dialog", "@legendapp/spark-message-dialog"]);
  assert.equal(expandSparkSubpath("@legendapp/spark/system")[0], "@legendapp/spark-system");
  assert.throws(() => expandSparkSubpath("@legendapp/spark/nope"), /Unknown Spark native module subpath/);
  assert.deepEqual(expandSparkSubpath("react-native-webview"), ["react-native-webview"]);
  for (const appId of appIds) {
    const source = fs.readFileSync(path.resolve("apps", appId, "app.manifest.ts"), "utf8");
    assert.doesNotMatch(source, /"@legendapp\/spark-[a-z-]+"/, `${appId} must declare Spark modules as @legendapp/spark/<subpath>`);
  }
});

for (const appId of appIds) {
  test(`Spark preserves ${appId} identity and explicit native graph`, async () => {
    const manifest = await loadAppManifest(appId);
    const config = sparkConfig(manifest, "release");
    const expo = toExpo(config).expo;
    const nativeIdentity = identity(expo);
    assert.equal(expo.macos.infoPlist.CFBundleName, manifest.displayName);
    for (const [key, value] of Object.entries(manifest.infoPlist?.macos ?? {})) {
      assert.deepEqual(expo.macos.infoPlist[key], value);
    }
    assert.deepEqual(nativeIdentity.SparkLifecycleConfiguration, config.macos.lifecycle);
    assert.equal(nativeIdentity.SparkProjectIdentifier, manifest.bundleIds.macos);
    assert.equal(config.projectId, manifest.bundleIds.macos);
    assert.equal(config.macos.bundleIdentifier, manifest.bundleIds.macos);
    assert.equal(config.version, loadAppPackageMetadata(appId).version);
    assert.deepEqual(config.include, getActiveNativePackages(manifest, "macos").map(pkg => pkg.name));
    for (const pkg of getExcludedNativePackages(manifest, "macos")) if (pkg.name !== "@legendapp/spark-desktop-app" && !(pkg.name === "@legendapp/spark-desktop-links" && manifest.urlSchemes?.macos?.length)) assert.ok(config.expo.autolinking.exclude.includes(pkg.name));
    assert.ok(!config.expo.autolinking.exclude.includes("@legendapp/spark-desktop-app"));
    assert.equal(config.expo.autolinking.exclude.includes("@legendapp/spark-desktop-windows"), !manifest.nativeModules.macos.includes("@legendapp/spark-desktop-windows"));
    assert.equal(config.macos.infoPlist.LegendHostWindowHidden, manifest.hostWindow?.macos?.hidden ?? false);
    assert.deepEqual(config.scheme, manifest.urlSchemes?.macos);
    const documents = config.macos.infoPlist.CFBundleDocumentTypes;
    for (const [index, type] of (manifest.documentTypes?.macos ?? []).entries()) {
      assert.deepEqual(documents?.[index]?.CFBundleTypeExtensions, type.extensions);
      assert.equal(documents?.[index]?.LSHandlerRank, type.handlerRank ?? "Owner");
      assert.deepEqual(documents?.[index]?.LSItemContentTypes, type.contentTypes);
      assert.equal(documents?.[index]?.CFBundleTypeRole, type.role ?? "Editor");
      assert.equal(documents?.[index]?.CFBundleTypeIconFile, type.iconFile);
    }
  });
}
test("Spark uses native policy without replacing its application delegate", async () => {
  const code = sparkConfig(await loadAppManifest("code"));
  assert.equal(code.macos.lifecycle.mainWindow.hidden, true);
  assert.deepEqual(code.macos.lifecycle.plugins, ["RNWindowManagerStartup", "RNRecentDocumentsStartup"]);
  assert.ok(code.expo.plugins!.every(plugin => Array.isArray(plugin) && plugin[0].endsWith("macosAppIcon.cjs")));
  const hello = sparkConfig(await loadAppManifest("hello-world"));
  assert.deepEqual(hello.macos.lifecycle.plugins, []);
  assert.equal(hello.macos.lifecycle.mainWindow.hidden, false);
  const music = sparkConfig(await loadAppManifest("music"));
  assert.equal(music.macos.lifecycle.mainWindow.closeBehavior, "hide");
  const diff = sparkConfig(await loadAppManifest("diff"));
  assert.equal(diff.macos.lifecycle.mainWindow.closeBehavior, "request");
  assert.deepEqual(diff.expo.autolinking.exclude, []);
  assert.equal(diff.expo.plugins!.at(-1), path.resolve("packages/diff-parser/app.plugin.cjs"));
  assert.equal("plugins" in hello.expo, false);
});

test("standard desktop capabilities use Spark while Diff and Git retain the richer directory watcher", async () => {
  for (const appId of appIds) {
    // Diff consumes batched change metadata. Git filters by the changed path and content flag.
    const retainsDirectoryWatcher = appId === "diff" || appId === "git";
    const moved = new Set(Object.keys(sparkCapabilities).filter(name => !retainsDirectoryWatcher || name !== "@legend-apps/file-system-watcher"));
    const manifest = await loadAppManifest(appId);
    if (manifest.nativeModules.macos.includes("@legendapp/spark-file-dialog")) {
      assert.ok(manifest.nativeModules.macos.includes("@legendapp/spark-message-dialog"), "The public dialogs entry includes both file and message dialogs");
    }
    for (const name of manifest.nativeModules.macos) {
      assert.ok(!moved.has(name), `${appId} still links the old desktop module ${name}`);
    }
    const source = path.resolve("apps", appId, "src");
    for (const relative of fs.readdirSync(source, { recursive: true }) as string[]) {
      if (!/\.[cm]?[jt]sx?$/.test(relative)) continue;
      const content = fs.readFileSync(path.join(source, relative), "utf8");
      for (const name of moved) {
        assert.ok(!content.includes(`"${name}"`) && !content.includes(`"${name}/`), `${appId}/${relative} still imports ${name}`);
      }
    }
  }
});

test("recent document lifecycle follows the app option rather than its identity", async () => {
  const manifest = await loadAppManifest("hello-world");
  assert.ok(sparkConfig({ ...manifest, recentDocuments: { macos: true } }).macos.lifecycle.plugins.includes("RNRecentDocumentsStartup"));
});

test("Spark release preserves architecture-specific update identity", async () => {
  const manifest = await loadAppManifest("diff");
  const original = process.env.SPARK_MACOS_ARCH;
  try {
    for (const arch of ["arm", "x86"] as const) {
      process.env.SPARK_MACOS_ARCH = arch === "arm" ? "arm64" : "x64";
      const release = sparkConfig(manifest, "release");
      const plist = identity(toExpo(release).expo);
      assert.equal(plist.SUFeedURL, getMacOSSparkleFeedUrl(manifest, arch));
      assert.equal(plist.SUPublicEDKey, getMacOSSparklePublicEdKey(manifest));
      assert.equal(sparkConfig(manifest).updates, undefined);
    }
  } finally {
    if (original === undefined) delete process.env.SPARK_MACOS_ARCH;
    else process.env.SPARK_MACOS_ARCH = original;
  }
});

test("Photos native packages expose podspecs to the Apple autolinker", () => {
  for (const [directory, pod] of [["photo-library", "RNPhotoLibrary"], ["color-picker", "RNColorPicker"]]) {
    const root = path.resolve("packages", directory);
    const config = require(path.join(root, "react-native.config.js"));
    assert.equal(config.dependency.platforms.ios.podspecPath, `./${pod}.podspec`);
    assert.equal(config.dependency.platforms.macos.podspecPath, `./${pod}.podspec`);
    assert.ok(fs.existsSync(path.join(root, config.dependency.platforms.ios.podspecPath)));
  }
});

for (const appId of ["slides", "code", "diff", "markdown", "chat-history", "photos"]) {
  test(`Spark compiles ${appId}'s icon with a mask and preserves its artwork`, { timeout: 60_000 }, async () => {
    const config = sparkConfig(await loadAppManifest(appId));
    const [pluginPath, options] = config.expo.plugins!.find(plugin => Array.isArray(plugin)) as [string, { source: string; hash: string }];
    assert.match(options.hash, /^[a-f0-9]{64}$/);
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "legend-app-icon-"));
    try {
      const appRoot = path.join(temporary, "macos/legendapp-shell-macos");
      const target = path.join(appRoot, "Assets.xcassets/AppIcon.appiconset");
      fs.mkdirSync(target, { recursive: true });
      fs.writeFileSync(path.join(target, "Contents.json"), '{"images":[]}');
      fs.writeFileSync(path.join(path.dirname(target), "Contents.json"), '{"info":{"author":"xcode","version":1}}');
      const plugin = require(pluginPath);
      const mod = plugin({ _internal: { projectRoot: sparkWorkspace("slides") } }, options);
      const request = { platformProjectRoot: path.join(temporary, "macos") };
      const xcode = require(require.resolve("xcode", { paths: [sparkWorkspace("slides")] }));
      const project = xcode.project(path.resolve("shell/macos/legendapp-shell-macos.xcodeproj/project.pbxproj"));
      project.parseSync();
      const input = { ...mod, modRequest: request, modResults: project };
      await mod.mods.macos.xcodeproj(input);
      const first = project.writeSync();
      await mod.mods.macos.xcodeproj(input);
      assert.equal(project.writeSync(), first, "regeneration must not duplicate Xcode resources");
      const icon = path.join(appRoot, "AppIcon.icon");
      if (appId === "photos") {
        assert.equal(fs.existsSync(icon), false);
        const catalog = JSON.parse(fs.readFileSync(path.join(target, "Contents.json"), "utf8"));
        for (const image of catalog.images) {
          assert.deepEqual(fs.readFileSync(path.join(target, image.filename)), fs.readFileSync(path.join(options.source, image.filename)));
        }
      } else {
        assert.equal(fs.existsSync(target), false);
        const reference = project.hasFile("AppIcon.icon");
        assert.equal(reference.lastKnownFileType, "folder.iconcomposer.icon");
        const macTarget = project.findTargetKey('"legendapp-shell-macos"');
        const phase = project.pbxResourcesBuildPhaseObj(macTarget);
        assert.equal(phase.files.filter((file: any) => file.comment.includes("AppIcon.icon")).length, 1);
        const iosPhase = project.pbxResourcesBuildPhaseObj(project.findTargetKey('"legendapp-shell-ios"'));
        assert.ok(!iosPhase.files.some((file: any) => file.comment.includes("AppIcon.icon")));
        const images = JSON.parse(fs.readFileSync(path.join(options.source, "Contents.json"), "utf8")).images;
        const scale = appId === "markdown" ? "1x" : "2x";
        const artwork = images.find((image: any) => image.size === "512x512" && image.scale === scale);
        assert.deepEqual(fs.readFileSync(path.join(icon, "Assets/Artwork.png")), fs.readFileSync(path.join(options.source, artwork.filename)));
        const layer = JSON.parse(fs.readFileSync(path.join(icon, "icon.json"), "utf8")).groups[0].layers[0];
        assert.equal(layer.position?.scale ?? 1, scale === "1x" ? 2 : 1);
        if (process.platform === "darwin") {
          const output = path.join(temporary, "compiled");
          fs.mkdirSync(output);
          execFileSync("xcrun", ["actool", path.dirname(target), icon, "--compile", output, "--app-icon", "AppIcon", "--platform", "macosx",
            "--minimum-deployment-target", "14.0", "--output-partial-info-plist", path.join(output, "icon-info.plist")]);
          const assets = JSON.parse(execFileSync("xcrun", ["assetutil", "--info", path.join(output, "Assets.car")], { encoding: "utf8" }));
          assert.ok(assets.some((asset: any) => asset.Name === "AppIcon" && asset.AssetType === "IconImageStack"));
          assert.ok(assets.some((asset: any) => asset.Name === "AppIcon" && asset.AssetType === "MultiSized Image"));
          const samples = JSON.parse(execFileSync("osascript", ["-l", "JavaScript", "-e", `
            ObjC.import("AppKit");
            var image = $.NSImage.alloc.initWithContentsOfFile(${JSON.stringify(path.join(output, "AppIcon.icns"))});
            var result = [];
            for (var i = 0; i < image.representations.count; i++) {
              var rep = image.representations.objectAtIndex(i), size = Number(rep.pixelsWide);
              result.push({ size: size, corner: Number(rep.colorAtXY(0, 0).alphaComponent),
                innerCorner: Number(rep.colorAtXY(Math.floor(size * .1), Math.floor(size * .1)).alphaComponent),
                center: Number(rep.colorAtXY(Math.floor(size / 2), Math.floor(size / 2)).alphaComponent) });
            }
            JSON.stringify(result);
          `], { encoding: "utf8" }));
          assert.ok(samples.some((sample: any) => sample.size >= 256));
          for (const sample of samples) {
            assert.equal(sample.corner, 0);
            assert.equal(sample.innerCorner, 0);
            assert.equal(sample.center, 1);
          }
        }
        if (appId === "slides") {
          const photos = sparkConfig(await loadAppManifest("photos"));
          const [, photoOptions] = photos.expo.plugins![0] as [string, { source: string; hash: string }];
          const photoMod = plugin({ _internal: { projectRoot: sparkWorkspace("slides") } }, photoOptions);
          await photoMod.mods.macos.xcodeproj({ ...photoMod, modRequest: request, modResults: project });
          assert.equal(fs.existsSync(icon), false);
          assert.equal(project.hasFile("AppIcon.icon"), false);
          assert.ok(fs.existsSync(target));
          assert.ok(!phase.files.some((file: any) => file.comment.includes("AppIcon.icon")));
          await mod.mods.macos.xcodeproj(input);
          assert.equal(fs.existsSync(target), false);
          assert.ok(project.hasFile("AppIcon.icon"));
        }
      }
    } finally {
      fs.rmSync(temporary, { recursive: true, force: true });
    }
  });
}

test("shared install holds every app dependency while projects keep their native selection", { timeout: 60_000 }, async () => {
  const shared = rootDir;
  const pkg = JSON.parse(fs.readFileSync(path.join(shared, "package.json"), "utf8"));
  assert.deepEqual(pkg.workspaces, ["shell", "apps/*", "packages/*"]);
  for (const appId of appIds) {
    const manifest = await loadAppManifest(appId);
    const declared = JSON.parse(fs.readFileSync(path.join(rootDir, "apps", appId, "package.json"), "utf8"));
    for (const name of Object.keys(declared.dependencies ?? {})) assert.ok(name in pkg.dependencies || name in pkg.devDependencies, `${appId}: ${name} must be declared at the root`);
    assert.deepEqual(sparkConfig(manifest).expo.autolinking.exclude, [], `${appId}: Debug must link all root modules`);
    const project = prepareSparkWorkspace(manifest);
    const app = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"));
    assert.equal(app.workspaces, undefined);
    for (const [name, version] of Object.entries(app.dependencies)) {
      const spec = pkg.dependencies[name] ?? pkg.devDependencies[name];
      assert.equal(spec === "catalog:" ? pkg.catalog[name] : spec, version, name);
    }
    assert.deepEqual(sparkConfig(manifest, "release").include, getActiveNativePackages(manifest, "macos").map(pkg => pkg.name));
  }
  assert.equal(pkg.dependencies["@legend-apps/source-editor"], "workspace:*");
  const hello = await loadAppManifest("hello-world");
  assert.equal(prepareSparkWorkspace(hello, "release"), sparkWorkspace("hello-world", "release"));
  assert.notEqual(sparkWorkspace("hello-world"), sparkWorkspace("hello-world", "release"));
});

test("Spark Release workspaces apply benchmark Markdown options only to Chat History exports", async () => {
  const previous = process.env.LEGEND_CHAT_HISTORY_BENCHMARK;
  const manifest = await loadAppManifest("chat-history");
  const config = (mode: "dev" | "release") => {
    const project = prepareSparkWorkspace(manifest, mode);
    return JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"))["enriched-markdown"];
  };
  try {
    delete process.env.LEGEND_CHAT_HISTORY_BENCHMARK;
    const regular = config("release");
    assert.equal(regular.externalCodeHighlightGrammars, undefined);
    process.env.LEGEND_CHAT_HISTORY_BENCHMARK = "1";
    const benchmark = config("release");
    assert.equal(benchmark.externalCodeHighlightGrammars, true);
    assert.equal(benchmark.codeHighlightLanguages.length, 19);
    assert.equal(config("dev").externalCodeHighlightGrammars, undefined);
    delete process.env.LEGEND_CHAT_HISTORY_BENCHMARK;
    assert.deepEqual(config("release"), regular);
  } finally {
    if (previous === undefined) delete process.env.LEGEND_CHAT_HISTORY_BENCHMARK;
    else process.env.LEGEND_CHAT_HISTORY_BENCHMARK = previous;
  }
});

test("Markdown Release downloads code highlighting grammars without linking fixture parsers", async () => {
  const manifest = await loadAppManifest("markdown");
  const config = (mode: "dev" | "release") =>
    JSON.parse(fs.readFileSync(path.join(prepareSparkWorkspace(manifest, mode), "package.json"), "utf8"))["enriched-markdown"];
  for (const mode of ["dev", "release"] as const) {
    const plugins = sparkConfig(manifest, mode).expo.plugins ?? [];
    assert.ok(!plugins.some(plugin => (Array.isArray(plugin) ? plugin[0] : plugin).endsWith("withDevGrammars.cjs")));
  }
  assert.equal(config("release").downloadableCodeHighlightGrammars, true);
  assert.equal(config("dev").downloadableCodeHighlightGrammars, undefined);
});

test("preparing a shared consumer preserves old installs without leaving a shadowing node_modules", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "spark-previous-install-"));
  const project = path.join(root, "example");
  try {
    fs.mkdirSync(path.join(project, "node_modules"), { recursive: true });
    fs.writeFileSync(path.join(project, "node_modules/source.js"), "old source");
    fs.writeFileSync(path.join(project, "bun.lock"), "old lock");
    fs.mkdirSync(path.join(project, ".spark"));
    fs.writeFileSync(path.join(project, ".spark/native-selection.json"), "stale native roots");
    for (const host of ["debug-host", "music-host"]) {
      const derivedData = path.join(project, host, ".spark/DerivedData");
      fs.mkdirSync(derivedData, { recursive: true });
      fs.writeFileSync(path.join(derivedData, "module-cache"), "stale modules");
    }
    preservePreviousSparkInstall(project);
    preservePreviousSparkInstall(project);
    const backup = path.join(root, ".legacy-installs/example");
    assert.equal(fs.existsSync(path.join(project, "node_modules")), false);
    assert.equal(fs.existsSync(path.join(project, ".spark/native-selection.json")), false);
    for (const host of ["debug-host", "music-host"]) {
      assert.equal(fs.existsSync(path.join(project, host, ".spark/DerivedData")), false);
    }
    assert.equal(fs.readFileSync(path.join(backup, "node_modules/source.js"), "utf8"), "old source");
    assert.equal(fs.readFileSync(path.join(backup, "bun.lock"), "utf8"), "old lock");
    fs.mkdirSync(path.join(project, "node_modules/.cache"), { recursive: true });
    fs.writeFileSync(path.join(project, "node_modules/.cache/metro"), "cache");
    preservePreviousSparkInstall(project);
    assert.equal(fs.existsSync(path.join(project, "node_modules")), false);
    fs.mkdirSync(path.join(project, "node_modules"));
    fs.writeFileSync(path.join(project, "node_modules/source.js"), "another install");
    assert.throws(() => preservePreviousSparkInstall(project), /already exists/);
    assert.ok(fs.existsSync(path.join(project, "node_modules")));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("Release config, which ships in the app, names its plugins relative to the workspace", async () => {
  for (const id of ["slides", "diff"]) {
    const plugins = sparkConfig(await loadAppManifest(id), "release").expo.plugins!;
    assert.equal(JSON.stringify(plugins).includes(rootDir), false);
    assert.ok(plugins.some(plugin => Array.isArray(plugin) && plugin[0].endsWith("macosReleasePaths.cjs")));
    for (const plugin of plugins) {
      const [file, options] = Array.isArray(plugin) ? plugin : [plugin, undefined];
      if (file.startsWith(".")) assert.ok(fs.existsSync(path.resolve(sparkWorkspace(id, "release"), file)), file);
      const source = (options as { source?: string } | undefined)?.source;
      if (source) assert.ok(fs.existsSync(path.resolve(sparkWorkspace(id, "release"), source)), source);
    }
  }
});

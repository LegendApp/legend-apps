#!/usr/bin/env bun
import { assertPublishedSpark } from "./lib/localSpark.cjs";
import { runSharedDebugMetro } from "./lib/sparkDevServer";
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import { assertSupportedPlatform, loadAppManifest, rootDir } from "./lib/apps";
import { assertRaTeXVendor } from "./lib/enrichedMarkdownRaTeX";
import { assertSparkOfflineArgs, assertSparkOfflineBuild, installSparkWorkspace, parseSparkInstallArgs, SparkInstallError, sparkOfflineHelp } from "./lib/sparkInstall";
import { codeDevGrammarWorkspace, prepareSparkWorkspace, sparkWorkspace } from "./lib/sparkWorkspaces";
import { getDevSyntaxAssetSourceRoot, getSlidesCompilerPath, runCommand } from "./lib/run";

const { extra, ...installOptions } = parseSparkInstallArgs(process.argv.slice(2));
const separator = extra.indexOf("--");
const commandArgs = separator < 0 ? extra : extra.slice(0, separator);
const [appId, action = "prepare"] = commandArgs;
const actionArgs = commandArgs.slice(2);
const actionTail = [...actionArgs, ...(separator < 0 ? [] : extra.slice(separator))];
const appArgs = separator < 0 ? [] : extra.slice(separator + 1);
if (!appId) throw new Error(`Usage: bun scripts/spark-app.ts <app> <prepare|install|build|build-release|run|start|pods|analyze> [--offline] [--reinstall]\n${sparkOfflineHelp}`);
if (!["prepare", "install", "build", "build-release", "run", "start", "pods", "analyze"].includes(action)) throw new Error(`Unknown Spark action: ${action}`);
const manifest = await loadAppManifest(appId);
assertSupportedPlatform(manifest, "macos");
const mode = action === "build-release" ? "release" : "dev";
const markdownCompiler = appId === "markdown" && mode === "release";
const arch = (process.env.SPARK_MACOS_ARCH ?? process.arch).toLowerCase();
const compilerPackage = `@esbuild/darwin-${arch}`;
const devGrammarProject = codeDevGrammarWorkspace(appId, mode);
const sharedDebug = !devGrammarProject && mode === "dev" && ["build", "run", "start"].includes(action);
const sharedHost = sharedDebug ? await import("./lib/sharedDebugHost") : undefined;
const project = devGrammarProject ?? (sharedHost ? sharedHost.sharedDebugAppWorkspace(manifest.id) : sparkWorkspace(manifest.id, mode));
const env = {
  LEGEND_APP: appId, LEGEND_PLATFORM: "macos", SPARK_PLATFORM: "macos",
  ...(installOptions.offline ? { LEGEND_OFFLINE: "1", EXPO_OFFLINE: "1" } : {}),
  EXPO_PUBLIC_LEGEND_SYNTAX_ASSET_SOURCE: ["start", "run"].includes(action) ? getDevSyntaxAssetSourceRoot() : undefined,
  EXPO_PUBLIC_LEGEND_SLIDES_COMPILER_PATH: appId === "slides" ? getSlidesCompilerPath() : undefined,
  EXPO_PUBLIC_LEGEND_DIFF_CUSTOMIZER_PATH: appId === "diff" ? path.resolve(project, "../../../../scripts/diff-customization.mjs") : undefined,
};
if (installOptions.offline) {
  for (const [key, value] of Object.entries(env)) if (value !== undefined) process.env[key] = value;
}
let cli = "";
const buildArgs = ["build", action === "build-release" ? "--release" : "--dev", ...(action === "run" ? [] : actionTail)];
try {
  if (mode === "release" || process.env.CI) assertPublishedSpark();
  if (installOptions.offline) assertSparkOfflineArgs(action === "run" ? actionArgs : actionTail);
  if (["install", "build", "build-release", "run", "start", "pods"].includes(action)) {
    const requiredOptionalPackage = markdownCompiler && arch !== process.arch ? compilerPackage : undefined;
    installSparkWorkspace({ project: rootDir, appId, env, ...installOptions, requiredOptionalPackage });
  }
  if (markdownCompiler) {
    const require = createRequire(path.join(rootDir, "package.json"));
    const compiler = createRequire(require.resolve("esbuild/package.json"));
    const directory = path.join(project, ".spark");
    fs.mkdirSync(directory, { recursive: true });
    const staging = fs.mkdtempSync(path.join(directory, "plugin-compiler-stage-"));
    try {
      const staged = path.join(staging, "esbuild");
      fs.copyFileSync(compiler.resolve(`${compilerPackage}/bin/esbuild`), staged);
      fs.renameSync(staged, path.join(directory, `plugin-compiler-${arch}.bin`));
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }
  if (appId === "slides" && action === "build-release") {
    const { packageSlidesCompilerBundle } = await import("./lib/slidesCompiler");
    await packageSlidesCompilerBundle(path.join(project, ".spark/compiler"), process.env.SPARK_MACOS_ARCH ?? process.arch);
  }
  if (action === "pods" && !devGrammarProject) {
    const { prebuildSharedDebugHost } = await import("./lib/sharedDebugHost");
    cli = createRequire(path.join(rootDir, "package.json")).resolve("@legendapp/spark/cli");
    await prebuildSharedDebugHost(cli, env, installOptions.offline, actionTail);
  } else {
    prepareSparkWorkspace(manifest, mode, project);
    if (!["prepare", "install"].includes(action)) cli = createRequire(path.join(project, "package.json")).resolve("@legendapp/spark/cli");
  }
  if (devGrammarProject && ["build", "pods", "run"].includes(action) && !actionArgs.includes("--help")) {
    assertRaTeXVendor(rootDir, installOptions.offline);
  }
  if (devGrammarProject && action === "pods") {
    const prebuildArgs = ["prebuild", "--platform", "macos", ...actionTail];
    if (installOptions.offline) await assertSparkOfflineBuild(project, cli, prebuildArgs);
    runCommand("node", [cli, ...prebuildArgs], { cwd: project, env });
  }
  if (!sharedDebug && installOptions.offline && ["build", "build-release", "run"].includes(action)) {
    await assertSparkOfflineBuild(project, cli, buildArgs);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(error instanceof SparkInstallError ? error.exitCode : 1);
}
if (action === "prepare") console.log(project);
else if (action !== "install" && action !== "pods") {
  if (action === "build" && actionArgs.includes("--help")) {
    if (installOptions.offline) console.log(sparkOfflineHelp);
    runCommand("node", [cli, "build", "--help"], { cwd: project, env });
  }
  else if (action === "analyze") runCommand("node", [cli, "analyze", ...actionTail], { cwd: project, env });
  else {
    if (action !== "start") {
      if (sharedHost) sharedHost.materializeDebugApp(manifest, await sharedHost.buildSharedDebugHost(cli, env, installOptions.offline, action === "build" ? actionArgs : []));
      else runCommand("node", [cli, ...buildArgs], { cwd: project, env });
    }
    if (action === "run" || action === "start") await runSharedDebugMetro({ appId, project, runnerArgs: actionArgs, appArgs, noOpen: action === "start", env });
  }
}

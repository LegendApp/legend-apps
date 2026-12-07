import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rootDir } from "./apps";

const ignoredDirectories = new Set(["node_modules", ".git"]);
const ignoredFiles = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);

function fileList(directory: string, prefix = ""): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (ignoredDirectories.has(entry.name)) return [];
    if (ignoredFiles.has(entry.name)) return [];
    const relative = path.join(prefix, entry.name);
    if (!entry.isDirectory()) return [relative];
    return fileList(path.join(directory, entry.name), relative);
  });
}

function localDependencies(pkg: Record<string, Record<string, string>>) {
  return [pkg.dependencies, pkg.devDependencies, pkg.optionalDependencies, pkg.peerDependencies, pkg.overrides]
    .flatMap(section => Object.values(section ?? {}))
    .filter(value => value.startsWith("file:")).map(value => value.slice(5));
}

export function sparkInstallHash(project: string, repoRoot = rootDir, includeLock = true) {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(process.versions.bun));
  const files = new Set([path.join(project, "package.json")]);
  const config = path.join(project, "bunfig.toml");
  if (fs.existsSync(config)) files.add(config);
  const lock = path.join(project, "bun.lock");
  if (includeLock && fs.existsSync(lock)) files.add(lock);
  const pkg = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"));
  const sdk = pkg.dependencies["@legendapp/spark"] as string;
  if (sdk.startsWith("file:")) {
    const manifest = path.join(path.dirname(path.resolve(project, sdk.slice(5))), "manifest.json");
    if (fs.existsSync(manifest)) {
      files.add(manifest);
      for (const archive of Object.values(JSON.parse(fs.readFileSync(manifest, "utf8"))) as string[]) {
        files.add(path.resolve(path.dirname(manifest), archive));
      }
    }
  }
  for (const patch of Object.values(pkg.patchedDependencies ?? {}) as string[]) files.add(path.resolve(project, patch));
  const sparkPatches = path.join(project, "patches");
  if (fs.existsSync(sparkPatches)) {
    for (const patch of fs.readdirSync(sparkPatches)) {
      if (/@[^@]+\.patch$/.test(patch)) files.add(path.join(sparkPatches, patch));
    }
  }
  for (const workspace of pkg.workspaces ?? []) {
    if (!workspace.endsWith("/*")) {
      files.add(path.resolve(project, workspace, "package.json"));
      continue;
    }
    const directory = path.resolve(project, workspace.slice(0, -2));
    for (const entry of fs.readdirSync(directory)) {
      const manifest = path.join(directory, entry, "package.json");
      if (fs.existsSync(manifest)) files.add(manifest);
    }
  }
  const local = new Set(localDependencies(pkg).map(file => path.resolve(project, file)));
  for (const location of local) {
    if (!fs.statSync(location).isDirectory()) {
      files.add(location);
      continue;
    }
    hash.update(JSON.stringify([path.relative(repoRoot, location), fileList(location).sort()]));
    const manifest = path.join(location, "package.json");
    files.add(manifest);
    for (const dependency of localDependencies(JSON.parse(fs.readFileSync(manifest, "utf8")))) {
      local.add(path.resolve(location, dependency));
    }
  }
  for (const file of [...files].sort()) {
    hash.update(JSON.stringify(path.relative(repoRoot, file)));
    hash.update(createHash("sha256").update(fs.readFileSync(file)).digest());
  }
  return hash.digest("hex");
}

export function stampPreparedSparkInstall(project: string, lockfileHash: string, repoRoot = rootDir) {
  const lock = path.join(project, "bun.lock");
  if (!/^[a-f0-9]{64}$/.test(lockfileHash) || !fs.existsSync(lock) ||
    createHash("sha256").update(fs.readFileSync(lock)).digest("hex") !== lockfileHash) {
    throw new SparkInstallError("Prepared dependencies do not match the verified wt-deps lockfile.");
  }
  const nodeModules = path.join(project, "node_modules");
  if (!fs.existsSync(nodeModules) || !fs.lstatSync(nodeModules).isDirectory()) {
    throw new SparkInstallError("Prepared dependencies require a real node_modules directory.");
  }
  fs.writeFileSync(path.join(nodeModules, ".legend-install-stamp"), `${sparkInstallHash(project, repoRoot)}\n`);
}

export function parseSparkInstallArgs(args: string[], env: Record<string, string | undefined> = process.env) {
  const separator = args.indexOf("--");
  const beforeSeparator = separator < 0 ? args : args.slice(0, separator);
  return {
    offline: env.LEGEND_OFFLINE === "1" || beforeSeparator.includes("--offline"),
    force: beforeSeparator.includes("--reinstall"),
    extra: [...beforeSeparator.filter(arg => arg !== "--offline" && arg !== "--reinstall"), ...(separator < 0 ? [] : args.slice(separator))],
  };
}

type InstallOptions = {
  project: string;
  appId: string;
  repoRoot?: string;
  offline?: boolean;
  force?: boolean;
  requiredOptionalPackage?: string;
  env?: Record<string, string | undefined>;
};

export class SparkInstallError extends Error {
  constructor(message: string, readonly exitCode = 1) {
    super(message);
  }
}

function runInstall(args: string[], options: InstallOptions) {
  const result = spawnSync("bun", args, { cwd: options.project, env: { ...process.env, ...options.env }, stdio: "inherit" });
  if (result.error) throw new SparkInstallError(`Could not run Bun install for ${options.appId}: ${result.error.message}`);
  if (result.status !== 0) throw new SparkInstallError(`Bun install failed for ${options.appId} (${result.signal ?? result.status}).`, result.status ?? 1);
}

function catalogInstallMismatches(project: string) {
  const root = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"));
  const workspaces = [project, ...(root.workspaces ?? []).flatMap((workspace: string) => {
    if (!workspace.endsWith("/*")) return [path.resolve(project, workspace)];
    const directory = path.resolve(project, workspace.slice(0, -2));
    return fs.readdirSync(directory).map((name: string) => path.join(directory, name));
  })];
  const mismatches = new Set<string>();
  for (const workspace of workspaces) {
    const manifest = path.join(workspace, "package.json");
    if (!fs.existsSync(manifest)) continue;
    const pkg = JSON.parse(fs.readFileSync(manifest, "utf8"));
    for (const section of [pkg.dependencies, pkg.devDependencies, pkg.optionalDependencies, pkg.peerDependencies]) {
      for (const [name, spec] of Object.entries(section ?? {})) {
        if (spec !== "catalog:") continue;
        const pin = root.catalog?.[name];
        let installed = path.join(workspace, "node_modules", name, "package.json");
        let directory = workspace;
        while (!fs.existsSync(installed) && directory !== project) {
          directory = path.dirname(directory);
          installed = path.join(directory, "node_modules", name, "package.json");
        }
        const version = fs.existsSync(installed) && JSON.parse(fs.readFileSync(installed, "utf8")).version;
        if (typeof pin !== "string" || typeof version !== "string" || !Bun.semver.satisfies(version, pin)) {
          mismatches.add(path.dirname(installed));
        }
      }
    }
  }
  return [...mismatches];
}

function sparkNestedDependencyMismatches(project: string) {
  const lock = path.join(project, "bun.lock");
  if (!fs.existsSync(lock)) return [];
  const packages: Record<string, [string]> = (Bun.JSONC.parse(fs.readFileSync(lock, "utf8")) as { packages?: Record<string, [string]> }).packages ?? {};
  const spark = path.join(project, "node_modules/@legendapp/spark");
  return Object.entries(packages).flatMap(([key, entry]) => {
    if (!key.startsWith("@legendapp/spark/")) return [];
    const name = key.slice("@legendapp/spark/".length);
    const resolution = (entry as [string])[0];
    const version = resolution.slice(resolution.lastIndexOf("@") + 1);
    const manifest = path.join(spark, "node_modules", name, "package.json");
    return fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest, "utf8")).version === version ? [] : [name];
  });
}

export function acquireInstallLock(project: string, timeoutMs = 60_000) {
  const lock = path.join(project, ".legend-install.lock");
  const owner = `${process.pid}-${randomUUID()}`;
  const candidate = `${lock}.${owner}`;
  const started = Date.now();
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  // Publish a populated directory atomically. A replacement always contains
  // its own unique owner file, so another recoverer's rmdir cannot remove it.
  fs.mkdirSync(candidate);
  try {
    fs.writeFileSync(path.join(candidate, owner), "");
    for (;;) {
      try {
        fs.renameSync(candidate, lock);
        return () => {
          fs.unlinkSync(path.join(lock, owner));
          try { fs.rmdirSync(lock); }
          catch (error) {
            if (!["ENOENT", "ENOTEMPTY"].includes((error as NodeJS.ErrnoException).code!)) throw error;
          }
        };
      } catch (error) {
        if (!["EEXIST", "ENOTEMPTY"].includes((error as NodeJS.ErrnoException).code!)) throw error;
      }
      try {
        const [observed] = fs.readdirSync(lock);
        let stale = !observed;
        if (observed) {
          const pid = Number(observed.split("-")[0]);
          if (!Number.isInteger(pid) || pid <= 0) throw new SparkInstallError(`Invalid install lock owner: ${lock}/${observed}`);
          try { process.kill(pid, 0); }
          catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
            stale = true;
          }
        }
        if (stale) {
          if (observed) fs.unlinkSync(path.join(lock, observed));
          fs.rmdirSync(lock);
          continue;
        }
      } catch (error) {
        if (["ENOENT", "ENOTEMPTY"].includes((error as NodeJS.ErrnoException).code!)) continue;
        throw error;
      }
      if (Date.now() - started >= timeoutMs) throw new SparkInstallError(`Timed out waiting for ${lock}. Another process may be preparing this workspace.`);
      Atomics.wait(sleeper, 0, 0, 50);
    }
  } finally {
    fs.rmSync(candidate, { recursive: true, force: true });
  }
}

export function installSparkWorkspace(options: InstallOptions, execute = runInstall): "skipped" | "installed" {
  const release = acquireInstallLock(options.project);
  try {
    return installUnlocked(options, execute);
  } finally {
    release();
  }
}

function installUnlocked(options: InstallOptions, execute: typeof runInstall): "skipped" | "installed" {
  const { project, appId } = options;
  const hash = sparkInstallHash(project, options.repoRoot);
  const nodeModules = path.join(project, "node_modules");
  const stamp = path.join(nodeModules, ".legend-install-stamp");
  const optionalPackage = options.requiredOptionalPackage;
  const missingOptionalPackage = optionalPackage && !fs.existsSync(path.join(nodeModules, optionalPackage));
  if (!missingOptionalPackage && !options.force && fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8").trim() === hash &&
    !catalogInstallMismatches(project).length && !sparkNestedDependencyMismatches(project).length) {
    console.log(`${appId}: dependencies unchanged; skipping Bun install.`);
    return "skipped";
  }
  if (options.offline) {
    if (missingOptionalPackage) {
      throw new SparkInstallError(`${appId}: missing ${optionalPackage}. Rerun the same build with LEGEND_OFFLINE=0 and without --offline to prepare the target architecture.`);
    }
    const retry = options.force ? appId === "shared Spark" ? "spark:warm --reinstall" : `spark ${appId} install --reinstall` : "spark:warm";
    throw new SparkInstallError(`${appId}: ${options.force ? "cannot reinstall offline" : "dependencies changed or install stamp missing"}; Bun has no offline install. Reconnect and run LEGEND_OFFLINE=0 bun run ${retry} (without --offline).`);
  }
  // A failed install must not leave a previously valid stamp behind.
  fs.rmSync(stamp, { force: true });
  const inputs = sparkInstallHash(project, options.repoRoot, false);
  try {
    for (const link of catalogInstallMismatches(project)) {
      try { if (fs.lstatSync(link).isSymbolicLink()) fs.unlinkSync(link); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    }
    // When a patch's content changes, Bun rebuilds that package in place and leaves the
    // dependencies that cannot hoist (Spark's typescript and ws) out of its node_modules.
    // A package that is already gone is linked anew together with them.
    fs.rmSync(path.join(nodeModules, "@legendapp/spark"), { recursive: true, force: true });
    const args = ["install", "--linker", "hoisted", "--prefer-offline"];
    if (optionalPackage) args.push("--cpu=*");
    execute(args, options);
    if (optionalPackage && !fs.existsSync(path.join(nodeModules, optionalPackage))) {
      throw new SparkInstallError(`Bun did not install ${optionalPackage}.`);
    }
    const mismatches = catalogInstallMismatches(project);
    if (mismatches.length) throw new SparkInstallError(`${appId}: catalog dependencies still resolve incorrectly: ${mismatches.map(link => path.relative(project, link)).join(", ")}.`);
    const nestedMismatches = sparkNestedDependencyMismatches(project);
    if (nestedMismatches.length) throw new SparkInstallError(`${appId}: Spark nested dependencies still resolve incorrectly: ${nestedMismatches.join(", ")}.`);
    fs.mkdirSync(nodeModules, { recursive: true });
    fs.writeFileSync(stamp, `${inputs === sparkInstallHash(project, options.repoRoot, false) ? sparkInstallHash(project, options.repoRoot) : hash}\n`);
  } catch (error) {
    fs.rmSync(stamp, { force: true });
    throw error;
  }
  return "installed";
}

export const sparkOfflineHelp = "Offline builds require installed Bun dependencies and current native preparation.";

export function assertSparkOfflineArgs(args: string[]) {
  if (args.some(arg => arg === "--project" || arg.startsWith("--project="))) {
    throw new SparkInstallError("Offline mode does not support --project redirects; use the named app's prepared workspace.");
  }
}

export async function assertSparkOfflineBuild(project: string, cli: string, args: string[]) {
  // Use the installed SDK's fingerprints and framework checks. Keep the branch
  // order aligned with spark-cli/dist/build.js, including cached-app reuse.
  const dist = path.resolve(path.dirname(cli), "../vendor/node_modules/@legendapp/spark-cli/dist");
  const { cliArguments } = await import(pathToFileURL(path.join(dist, "cli-arguments.js")).href);
  const { values } = cliArguments(args);
  if (values.help) {
    console.log(sparkOfflineHelp);
    return;
  }
  const { buildMode } = await import(pathToFileURL(path.join(dist, "build-mode.js")).href);
  const action = args[0] === "prebuild" ? "prebuild" : "build";
  const mode = action === "prebuild" ? "dev" : buildMode(values);
  const force = !!values.force;
  if (values.platform) process.env.SPARK_PLATFORM = values.platform;
  const sdk = await import(pathToFileURL(path.join(dist, "project.js")).href);
  const native = await import(pathToFileURL(path.join(dist, "native-preparation.js")).href);
  sdk.prepareConfig(project);
  const all = sdk.nativePackages(project);
  let chosen = { included: all };
  if (mode === "release") {
    const { analyze } = await import(pathToFileURL(path.join(dist, "build.js")).href);
    chosen = await analyze(project, all);
  }
  const inputs = sdk.nativePreparationInputs(project, chosen.included);
  const fingerprint = sdk.digest(JSON.stringify(inputs));
  const projectFingerprint = sdk.nativeProjectFingerprint(inputs, chosen.included);
  if (action === "build") {
    const runtime = sdk.runtimeFor(project, chosen.included, mode);
    if (mode === "release") runtime.fingerprint = sdk.digest(runtime.fingerprint + sdk.hashFiles(project, [path.relative(project, sdk.stateFile(project, "analysis/app.js"))]));
    const resultFile = sdk.stateFile(project, `${mode}-build.json`);
    const existing = fs.existsSync(resultFile) ? sdk.readJson(resultFile) : undefined;
    if (!force && existing?.runtime.fingerprint === runtime.fingerprint && existing?.preparation?.fingerprint === fingerprint && fs.existsSync(existing.app)) return;
  }
  const preparedFile = sdk.stateFile(project, "native-preparation.json");
  const prepared = fs.existsSync(preparedFile) ? sdk.readJson(preparedFile) : undefined;
  const nativeRoot = path.join(project, "macos");
  const hasProject = fs.existsSync(nativeRoot) && fs.readdirSync(nativeRoot).some(name => name.endsWith(".xcodeproj") && fs.existsSync(path.join(nativeRoot, name, "project.pbxproj")));
  const needsProject = force || !hasProject || prepared?.projectFingerprint !== projectFingerprint;
  const needsPods = needsProject || prepared?.fingerprint !== fingerprint || !fs.existsSync(path.join(nativeRoot, "Pods/Manifest.lock"));
  const missing = native.missingNativeFrameworks(project) as string[];
  if (needsPods || missing.length) {
    const reason = needsProject ? "native project needs generation" : prepared?.fingerprint !== fingerprint ? "native preparation is missing or out of date" : missing.length ? `native frameworks missing: ${missing.join(", ")}` : "Pods/Manifest.lock missing";
    throw new SparkInstallError(`Spark ${action} needs ${needsProject ? "template prebuild and " : ""}pod install (${reason}), which may require the network. Reconnect and rerun this command without --offline and with LEGEND_OFFLINE=0. ${sparkOfflineHelp}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  stampPreparedSparkInstall(rootDir, process.env.WT_DEPS_LOCKFILE_SHA256 ?? "");
}

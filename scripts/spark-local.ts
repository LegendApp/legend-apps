#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rootDir } from "./lib/apps";
import { installSparkWorkspace } from "./lib/sparkInstall";

const usage = `Usage: bun run spark:local [path-to-legend-spark]

Packs a Spark checkout (default: ../legend-spark) and installs that SDK in this workspace.
Run it while this checkout is idle: no installs, app builds or Metro servers.
It never fetches, pulls or switches the checkout. Run "bun install" there first if needed.
package.json and bun.lock are edited for local use; do not commit them.
The Spark patch in patchedDependencies is rebased onto the packed SDK as patches/spark-local.patch (ignored).`;

const read = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));

// Bun applies patch hunks by line number without checking context, so give it a patch cut from this exact archive.
// git tolerates drifted surrounding lines (-C1), reports where it did, and fails if a changed line moved on.
function rebasePatch(patch: string, archive: string) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "spark-local-"));
  const run = (cwd: string, command: string, args: string[]) => spawnSync(command, args, { cwd, encoding: "utf8" });
  try {
    const before = path.join(temporary, "a");
    const after = path.join(temporary, "b");
    fs.mkdirSync(before);
    const unpacked = run(before, "tar", ["-xzf", archive, "--strip-components=1"]);
    if (unpacked.status !== 0) throw new Error(`Cannot unpack ${archive}: ${unpacked.stderr}`);
    fs.cpSync(before, after, { recursive: true });
    const applied = run(after, "git", ["apply", "-C1", "-v", patch]);
    const drift = applied.stderr.split("\n").filter(line => /^(Hunk|Context|error)/.test(line)).join("\n");
    if (applied.status !== 0) throw new Error(`${patch} does not apply to this Spark source. Nothing changed in this workspace.\n${drift}`);
    if (drift) console.log(`Adjusted ${path.basename(patch)} for this Spark source:\n${drift}`);
    const diff = run(temporary, "git", ["diff", "--no-index", "--no-prefix", "--no-color", "--no-ext-diff", "a", "b"]).stdout;
    const files = [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map(([, file]) => [file, fs.readFileSync(path.join(after, file))] as const);
    return { diff, files };
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

export function useLocalSpark(checkout: string, root = rootDir) {
  const source = path.join(checkout, "packages/desktop/package.json");
  const sdk = fs.existsSync(source) ? read(source) : undefined;
  if (sdk?.name !== "@legendapp/spark") throw new Error(`Not a legend-spark checkout: ${checkout}`);
  const manifestFile = path.join(root, "package.json");
  const pin = read(manifestFile).catalog["@legendapp/spark"];
  if (!Bun.semver.satisfies(sdk.version, pin)) {
    throw new Error(`${checkout} is Spark ${sdk.version}, but this workspace supports ${pin} (catalog pin).`);
  }
  if (spawnSync("bun", ["run", "pack:local"], { cwd: checkout, stdio: "inherit" }).status !== 0) {
    throw new Error(`pack:local failed in ${checkout}. Nothing changed in this workspace.`);
  }
  const packages = path.join(checkout, "artifacts/packages");
  // Absolute: Bun 1.3.14 cannot replace a locked tarball by relative path when workspaces consume it.
  // Bun records the same path as the package's resolution, which also names its patch.
  const archive = path.resolve(packages, read(path.join(packages, "manifest.json"))["@legendapp/spark"]);

  const manifestPatch = "patches/spark-local.patch";
  const localPatch = path.join(root, manifestPatch);
  const manifest = read(manifestFile);
  const patches = Object.entries<string>(manifest.patchedDependencies ?? {}).filter(([, file]) => file !== manifestPatch);
  const published = patches.find(([key]) => key.startsWith("@legendapp/spark@"))?.[1];
  const rebased = published ? rebasePatch(path.join(root, published), archive) : undefined;
  const originals = [manifestFile, path.join(root, "bun.lock"), localPatch]
    .map(file => [file, fs.existsSync(file) ? fs.readFileSync(file) : undefined] as const);
  manifest.dependencies["@legendapp/spark"] = manifest.overrides["@legendapp/spark"] = `file:${archive}`;
  if (rebased) {
    // Keep the published entry: Bun skips it for a tarball, and Spark would apply an unlisted file in patches/ itself.
    manifest.patchedDependencies = Object.fromEntries([...patches, [`@legendapp/spark@${archive}`, manifestPatch]]);
  }
  try {
    if (rebased) fs.writeFileSync(localPatch, rebased.diff);
    fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
    installSparkWorkspace({ project: root, appId: "spark:local" });
    // Bun exits successfully when it skips or misplaces a patch, and patch tools tolerate moved hunks, so compare bytes.
    const wrong = rebased?.files.find(([file, content]) => !fs.readFileSync(path.join(root, "node_modules/@legendapp/spark", file)).equals(content));
    if (wrong) throw new Error(`${manifestPatch} was not applied exactly to the installed SDK: ${wrong[0]}`);
  } catch (error) {
    for (const [file, content] of originals) {
      if (content) fs.writeFileSync(file, content);
      else fs.rmSync(file, { force: true });
    }
    throw new Error(`${(error as Error).message}\nRestored package.json and bun.lock. To restore installed packages: rm -rf node_modules/@legendapp/spark && bun install`);
  }
  return archive;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) console.log(usage);
  else if (args.length > 1 || args[0]?.startsWith("-")) {
    console.error(usage);
    process.exit(1);
  } else {
    try {
      const archive = useLocalSpark(path.resolve(args[0] ?? path.join(rootDir, "../legend-spark")));
      console.log(`\nInstalled local Spark: ${archive}\nRebuild and run Legend Code: bun run code run macos\nUndo before committing: see "Local Spark SDK" in README.md.`);
    } catch (error) {
      console.error((error as Error).message);
      process.exit(1);
    }
  }
}

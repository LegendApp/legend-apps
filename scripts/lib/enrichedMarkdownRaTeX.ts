import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { SparkInstallError } from "./sparkInstall";

export function ratexVendorPaths(rootDir: string): { vendorScript: string; manifest: string; output: string } | null {
  const root = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8"));
  if (root["enriched-markdown"]?.enableMath === false) return null;
  const pkgRoot = path.join(rootDir, "node_modules/react-native-enriched-markdown");
  if (!existsSync(pkgRoot)) return null;
  const vendorScript = path.join(pkgRoot, "vendor-ratex.mjs");
  const manifest = path.join(pkgRoot, "ratex-version.json");
  const output = path.join(pkgRoot, "ios/vendor");
  if (!existsSync(vendorScript) || !existsSync(manifest)) return null;
  return { vendorScript, manifest, output };
}

export function ratexVendorCurrent(manifest: string, output: string): boolean {
  if (!existsSync(path.join(output, "RaTeX.xcframework/Info.plist"))) return false;
  // Info.plist can exist while platform slices are absent (partial extraction); check the macOS slice too.
  if (!existsSync(path.join(output, "RaTeX.xcframework/macos-arm64_x86_64"))) return false;
  const stampFile = path.join(output, ".stamp");
  if (!existsSync(stampFile)) return false;
  const m = JSON.parse(readFileSync(manifest, "utf8"));
  for (const rel of m.source.swiftSources as string[]) {
    if (!existsSync(path.join(output, path.basename(rel)))) return false;
  }
  if (!existsSync(path.join(output, "Fonts"))) return false;
  const key = `${m.tag}|${m.xcframework.sha256}|${m.source.sha256}`;
  return readFileSync(stampFile, "utf8").trim() === key;
}

// bun install stamps valid even when postinstall exits 0 on network failure, leaving assets absent;
// this restores them from the installed package's pinned vendor-ratex.mjs before CocoaPods runs.
export function assertRaTeXVendor(rootDir: string, offline: boolean): void {
  const paths = ratexVendorPaths(rootDir);
  if (!paths) return;
  const { vendorScript, manifest, output } = paths;
  if (ratexVendorCurrent(manifest, output)) return;
  // The vendorer itself accepts a valid stamp and Info.plist even when a slice is missing.
  const args = [vendorScript, "--force", "--manifest", manifest, "--output", output];
  const recoveryCommand = [process.execPath, ...args].map(arg => `'${arg.replaceAll("'", "'\\''")}'`).join(" ");
  if (offline) {
    throw new SparkInstallError(
      `RaTeX vendor assets are missing or incomplete (${output}).\n` +
      `Reconnect and run: ${recoveryCommand}`,
    );
  }
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.error) throw new SparkInstallError(`RaTeX vendor-ratex.mjs failed: ${result.error.message}`);
  if (result.status !== 0) throw new SparkInstallError(`RaTeX vendor-ratex.mjs failed (exit ${result.status ?? "unknown"})`);
  if (!ratexVendorCurrent(manifest, output)) {
    throw new SparkInstallError(
      `RaTeX vendor assets still incomplete after restore (${output}).\n` +
      `Run manually: ${recoveryCommand}`,
    );
  }
}

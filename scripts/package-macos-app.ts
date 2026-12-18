#!/usr/bin/env bun
import { assertPublishedSpark } from "./lib/localSpark.cjs";
import { assertDistributionArchitecture } from "./lib/distributionArchitectures";
import { sparkWorkspace } from "./lib/sparkWorkspaces";
import { signMacOSAppInsideOut } from "./lib/macosCodeSign";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertSupportedPlatform,
  loadAppManifest,
  loadAppPackageMetadata,
  rootDir,
  shellDir,
} from "./lib/apps";
import { getMacOSAppWrapperName } from "./lib/macosShell";
import {
  getGitHubReleaseDownloadUrlPrefix,
  getMacOSReleaseArchiveName,
  getMacOSReleaseDistDir,
  getMacOSSparkleAppcastPath,
  getReleaseAssetStem,
} from "./lib/release";
import { assertNoIsolatedInstallLinks, assertReleaseHermes, validateMacOSReleaseApp, validateMacOSReleaseArchive } from "./lib/macosReleaseValidation";
import { smokeLaunchMacOSApp } from "./lib/macosSmoke";
import type { MacOSReleaseArch } from "./lib/types";

type MacOSPackageArch = MacOSReleaseArch | "all";

type PackageOptions = {
  arch: MacOSPackageArch;
  skipAppcast: boolean;
  skipBuild: boolean;
  skipNotarize: boolean;
  skipSign: boolean;
  skipSmoke: boolean;
};

function runCommand(command: string, args: string[], options: { cwd?: string } = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: process.env,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function parseOptions(args: string[]): PackageOptions {
  const options: PackageOptions = {
    arch: "arm",
    skipAppcast: false,
    skipBuild: false,
    skipNotarize: false,
    skipSign: false,
    skipSmoke: false,
  };

  for (const arg of args) {
    if (arg === "--arch=arm" || arg === "arm") {
      options.arch = "arm";
    } else if (arg === "--arch=x86" || arg === "x86") {
      options.arch = "x86";
    } else if (arg === "--arch=all" || arg === "all") {
      options.arch = "all";
    } else if (arg === "--skip-appcast") {
      options.skipAppcast = true;
    } else if (arg === "--skip-build") {
      options.skipBuild = true;
    } else if (arg === "--skip-notarize") {
      options.skipNotarize = true;
    } else if (arg === "--skip-sign") {
      options.skipSign = true;
    } else if (arg === "--skip-smoke") {
      options.skipSmoke = true;
    } else {
      throw new Error(`Unexpected package option "${arg}".`);
    }
  }

  return options;
}

function getPackageArchitectures(arch: MacOSPackageArch): MacOSReleaseArch[] {
  return arch === "all" ? ["arm", "x86"] : [arch];
}

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)\s*$/);
    if (!match || process.env[match[1]] != null) {
      continue;
    }

    process.env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, "");
  }
}

function getDeveloperIdApplicationIdentity() {
  const explicitIdentity = process.env.LEGEND_DEVELOPER_ID_APPLICATION;
  if (explicitIdentity) {
    return explicitIdentity;
  }

  const teamName = process.env.LEGEND_TEAM_NAME;
  const teamId = process.env.LEGEND_TEAM_ID;
  if (teamName && teamId) {
    return `Developer ID Application: ${teamName} (${teamId})`;
  }

  throw new Error(
    "Missing Developer ID signing identity. Set LEGEND_DEVELOPER_ID_APPLICATION, or set LEGEND_TEAM_NAME and LEGEND_TEAM_ID.",
  );
}

function signApp(appPath: string, entitlementsPath: string, options: PackageOptions) {
  if (options.skipSign) {
    console.warn("Skipping Developer ID signing because --skip-sign was passed.");
    return;
  }

  signMacOSAppInsideOut(appPath, getDeveloperIdApplicationIdentity(), fs.existsSync(entitlementsPath) ? entitlementsPath : undefined);
}

function notarizeApp(appPath: string, safeAppName: string, options: PackageOptions) {
  if (options.skipNotarize) {
    console.warn("Skipping notarization because --skip-notarize was passed.");
    return;
  }

  const notaryZipPath = path.join("/tmp", `${safeAppName}-notarize.zip`);
  fs.rmSync(notaryZipPath, { force: true });
  runCommand("ditto", ["-c", "-k", "-rsrc", "--sequesterRsrc", "--keepParent", appPath, notaryZipPath]);

  const keychainProfile = process.env.LEGEND_NOTARY_KEYCHAIN_PROFILE;
  if (keychainProfile) {
    runCommand("xcrun", [
      "notarytool",
      "submit",
      notaryZipPath,
      "--keychain-profile",
      keychainProfile,
      "--wait",
    ]);
  } else {
    const appleId = process.env.LEGEND_APPLE_ID;
    const appPassword = process.env.LEGEND_APP_PASSWORD;
    const teamId = process.env.LEGEND_TEAM_ID;
    if (!appleId || !appPassword || !teamId) {
      throw new Error(
        "Missing notarization credentials. Set LEGEND_NOTARY_KEYCHAIN_PROFILE, or set LEGEND_APPLE_ID, LEGEND_APP_PASSWORD, and LEGEND_TEAM_ID.",
      );
    }

    runCommand("xcrun", [
      "notarytool",
      "submit",
      notaryZipPath,
      "--apple-id",
      appleId,
      "--password",
      appPassword,
      "--team-id",
      teamId,
      "--wait",
    ]);
  }

  runCommand("xcrun", ["stapler", "staple", appPath]);
}

function getGenerateAppcastPath(appId: string) {
  const workspaceToolPath = path.join(
    sparkWorkspace(appId, "release"),
    "macos",
    "Pods",
    "Sparkle",
    "bin",
    "generate_appcast",
  );
  const sharedToolPath = path.join(shellDir, "macos", "Pods", "Sparkle", "bin", "generate_appcast");

  if (fs.existsSync(workspaceToolPath)) {
    return workspaceToolPath;
  }

  if (fs.existsSync(sharedToolPath)) {
    return sharedToolPath;
  }

  throw new Error(`Could not find Sparkle generate_appcast at ${workspaceToolPath} or ${sharedToolPath}.`);
}

async function packageArchitecture(
  appId: string,
  manifest: Awaited<ReturnType<typeof loadAppManifest>>,
  appPackage: ReturnType<typeof loadAppPackageMetadata>,
  options: PackageOptions,
  arch: MacOSReleaseArch,
) {
  assertNoIsolatedInstallLinks(rootDir);
  if (!options.skipBuild) {
    runCommand("bun", ["scripts/build-app.ts", appId, "macos", arch], { cwd: rootDir });
  }

  const workspaceDir = path.join(sparkWorkspace(appId, "release"), "macos");
  const products = path.join(sparkWorkspace(appId, "release"), `.spark/products/macos-${arch === "arm" ? "arm64" : "x64"}/release`);
  const product = fs.existsSync(products) ? fs.readdirSync(products).find(name => name.endsWith(".app")) : undefined;
  const appWrapperName = getMacOSAppWrapperName(manifest.displayName);
  const builtAppPath = path.join(products, product ?? appWrapperName);
  if (!fs.existsSync(builtAppPath)) {
    throw new Error(`Missing built app at ${builtAppPath}. Run bun scripts/build-app.ts ${appId} macos ${arch}.`);
  }
  assertReleaseHermes(builtAppPath);

  const distDir = getMacOSReleaseDistDir(manifest);
  const distAppPath = path.join(distDir, appWrapperName);
  const archiveName = getMacOSReleaseArchiveName(manifest, appPackage, arch);
  const archivePath = path.join(distDir, archiveName);
  const entitlement = (fs.readdirSync(workspaceDir, { recursive: true }) as string[]).find(file => !file.startsWith("Pods/") && file.endsWith(".entitlements"));
  if (!entitlement) throw new Error(`Spark generated no app entitlements in ${workspaceDir}`);
  const entitlementsPath = path.join(workspaceDir, entitlement);

  fs.mkdirSync(distDir, { recursive: true });
  fs.rmSync(distAppPath, { recursive: true, force: true });
  runCommand("ditto", [builtAppPath, distAppPath]);
  // Read with the app it belongs to; written beside the archive only once that archive exists.
  const sourceMap = fs.readFileSync(path.join(products, "main.jsbundle.map"));
  const sourceMapPath = archivePath.replace(/\.zip$/, ".jsbundle.map");

  if (options.skipSmoke) {
    console.warn("Skipping release smoke launch because --skip-smoke was passed.");
  } else {
    const info = spawnSync("plutil", ["-extract", "CFBundleExecutable", "raw", "-o", "-", path.join(distAppPath, "Contents/Info.plist")], { encoding: "utf8" });
    if (info.status !== 0) throw new Error(`Could not read release executable: ${info.stderr}`);
    await smokeLaunchMacOSApp({
      executablePath: path.join(distAppPath, "Contents/MacOS", info.stdout.trim()),
      appId,
      arch,
    });
  }

  signApp(distAppPath, entitlementsPath, options);
  notarizeApp(distAppPath, `${manifest.id}-${arch}`, options);
  if (!options.skipSign && !options.skipNotarize) {
    validateMacOSReleaseApp({
      appPackage,
      appPath: distAppPath,
      arch,
      manifest,
    });
  }

  fs.rmSync(archivePath, { force: true });
  fs.rmSync(sourceMapPath, { force: true });
  runCommand("ditto", [
    "-ck",
    "-rsrc",
    "--sequesterRsrc",
    "--keepParent",
    distAppPath,
    archivePath,
  ]);
  if (!options.skipSign && !options.skipNotarize) {
    validateMacOSReleaseArchive({
      appPackage,
      archivePath,
      arch,
      manifest,
    });
  }
  // Kept beside the archive, and not uploaded, to resolve this release's JavaScript stack traces.
  fs.writeFileSync(sourceMapPath, sourceMap);

  console.log(`Packaged ${manifest.displayName} ${arch} at ${archivePath}`);
}

function generateArchitectureAppcast(
  appId: string,
  manifest: Awaited<ReturnType<typeof loadAppManifest>>,
  appPackage: ReturnType<typeof loadAppPackageMetadata>,
  arch: MacOSReleaseArch,
) {
  const distDir = getMacOSReleaseDistDir(manifest);
  const appcastPath = getMacOSSparkleAppcastPath(manifest, arch);
  const appcastName = path.basename(appcastPath);
  const archiveSuffix = `-${arch}.zip`;
  const archiveNames = fs.readdirSync(distDir).filter((name) => name.endsWith(archiveSuffix));
  const expectedArchiveName = getMacOSReleaseArchiveName(manifest, appPackage, arch);
  if (!archiveNames.includes(expectedArchiveName)) {
    throw new Error(`Missing ${arch} release archive at ${path.join(distDir, expectedArchiveName)}.`);
  }

  const temporaryDir = fs.mkdtempSync(path.join(os.tmpdir(), `${manifest.id}-appcast-${arch}-`));
  try {
    for (const archiveName of archiveNames) {
      fs.copyFileSync(path.join(distDir, archiveName), path.join(temporaryDir, archiveName));
    }
    if (fs.existsSync(appcastPath)) {
      fs.copyFileSync(appcastPath, path.join(temporaryDir, appcastName));
    }

    runCommand(getGenerateAppcastPath(appId), [
      temporaryDir,
      "--account",
      manifest.release?.macos?.sparkle.signingAccount ?? "LegendApp",
      "-o",
      path.join(temporaryDir, appcastName),
      "--download-url-prefix",
      getGitHubReleaseDownloadUrlPrefix(manifest, appPackage),
    ]);

    const generatedAppcastPath = path.join(temporaryDir, appcastName);
    if (!fs.existsSync(generatedAppcastPath)) {
      throw new Error(`Sparkle did not generate ${appcastName}.`);
    }

    let appcast = fs.readFileSync(generatedAppcastPath, "utf8");
    const assetStem = getReleaseAssetStem(manifest);
    for (const deltaName of fs.readdirSync(temporaryDir).filter((name) => name.endsWith(".delta"))) {
      const releaseDeltaName = `${assetStem}-${arch}-${deltaName}`;
      fs.copyFileSync(path.join(temporaryDir, deltaName), path.join(distDir, releaseDeltaName));
      appcast = appcast
        .replaceAll(encodeURIComponent(deltaName), encodeURIComponent(releaseDeltaName))
        .replaceAll(deltaName, releaseDeltaName);
    }

    fs.mkdirSync(path.dirname(appcastPath), { recursive: true });
    fs.writeFileSync(appcastPath, appcast);
  } finally {
    fs.rmSync(temporaryDir, { force: true, recursive: true });
  }
}

async function main() {
  assertPublishedSpark();
  const [appId, ...args] = process.argv.slice(2);
  if (appId === "--help" || appId === "-h" || args.includes("--help") || args.includes("-h")) {
    console.log("Usage: bun run package:macos <app> [arm|x86|all] [--skip-build] [--skip-sign] [--skip-notarize] [--skip-smoke] [--skip-appcast]\nSlides supports arm only and must be packaged on Apple Silicon.");
    return;
  }
  if (!appId) {
    throw new Error("Usage: bun scripts/package-macos-app.ts <app> [arm|x86|all] [--skip-build] [--skip-sign] [--skip-notarize] [--skip-smoke]");
  }

  const options = parseOptions(args);
  assertDistributionArchitecture(appId, "package", options.arch, process.arch);
  loadEnvFile(path.join(rootDir, ".env"));
  loadEnvFile(path.join(rootDir, ".env.local"));
  const manifest = await loadAppManifest(appId);
  assertSupportedPlatform(manifest, "macos");

  if (!manifest.release?.macos) {
    throw new Error(`${manifest.id}/macos must define release metadata before packaging.`);
  }

  const appPackage = loadAppPackageMetadata(appId);
  const architectures = getPackageArchitectures(options.arch);
  for (const arch of architectures) {
    await packageArchitecture(appId, manifest, appPackage, options, arch);
  }

  if (!options.skipAppcast) {
    const distDir = getMacOSReleaseDistDir(manifest);
    const deltaPrefixes = architectures.map((arch) => `${getReleaseAssetStem(manifest)}-${arch}-`);
    for (const name of fs.readdirSync(distDir)) {
      if (name.endsWith(".delta") && deltaPrefixes.some((prefix) => name.startsWith(prefix))) {
        fs.rmSync(path.join(distDir, name));
      }
    }
    fs.rmSync(path.join(distDir, "appcast.xml"), { force: true });
    architectures.forEach((arch) => generateArchitectureAppcast(appId, manifest, appPackage, arch));
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

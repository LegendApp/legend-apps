import { exists, getDirectory, mkdir, move, remove } from "@legendapp/spark/files";
import { runCommand, type RunCommandOptions } from "@legendapp/spark/processes";
import { decodeProcessText } from "@legend-apps/runtime-utils";

/**
 * Official esbuild binaries from npm, downloaded on first use instead of shipping in the app.
 * The SHA-256 values are of the npm tarballs, which also matched npm's published sha512 integrity.
 */
export const pinnedEsbuild = {
  version: "0.25.12",
  assets: {
    arm64: { sha256: "2e0d011f852e45046ca5c107db54cfc56338f77aca49d227a063696d958451d7" },
    x64: { sha256: "bf56cdf7b330a8605395ee13de805c784c7346d0802c7cced8490b4bfac2291a" },
  },
} as const;

async function run(path: string, args: string[], options: Omit<RunCommandOptions, "target" | "args"> = {}) {
  const result = await runCommand({ target: { type: "executable", path }, args, timeoutMs: 30_000, ...options });
  return result.exit.type === "exited" && result.exit.code === 0 && !result.timedOut ? decodeProcessText(result.stdout) : undefined;
}

/**
 * Returns the pinned esbuild, downloading it first when it is not installed. The download is checked
 * against the SHA-256 compiled into the app and renamed into place, so a partial install is never used.
 */
export async function installPluginCompiler(signal: AbortSignal, onProgress: (fraction: number) => void) {
  const root = `${await getDirectory("data")}/plugin-compiler`;
  const final = `${root}/esbuild-${pinnedEsbuild.version}`;
  if (await exists(`${final}/esbuild`)) return `${final}/esbuild`;

  onProgress(0);
  const arch = (await run("/usr/bin/uname", ["-m"]))?.trim() === "arm64" ? "arm64" : "x64";
  const scratch = `${root}/.install-${Date.now().toString(36)}`;
  await mkdir(scratch, { recursive: true });
  try {
    const archive = `${scratch}/esbuild.tgz`;
    const url = `https://registry.npmjs.org/@esbuild/darwin-${arch}/-/darwin-${arch}-${pinnedEsbuild.version}.tgz`;
    const downloaded = await run("/usr/bin/curl", ["-fL", "--proto", "=https", "--proto-redir", "=https", "--tlsv1.2", "--retry", "2", "--connect-timeout", "20", "--progress-bar", "-o", archive, url], {
      signal,
      timeoutMs: 5 * 60_000,
      onOutput: ({ stream, bytes }) => {
        const percent = stream === "stderr" ? [...decodeProcessText(bytes).matchAll(/(\d{1,3}(?:\.\d)?)%/g)].pop()?.[1] : undefined;
        if (percent) onProgress(Math.min(1, Number(percent) / 100));
      },
    });
    if (signal.aborted) throw new Error("Cancelled.");
    if (downloaded === undefined) throw new Error("Couldn't download the plugin compiler. Check your connection and try again.");
    if ((await run("/usr/bin/shasum", ["-a", "256", archive]))?.split(/\s+/)[0] !== pinnedEsbuild.assets[arch].sha256) {
      throw new Error("The plugin compiler download didn't match its expected checksum, so it wasn't installed. Try again.");
    }
    if (await run("/usr/bin/tar", ["-xzf", archive, "-C", scratch, "package/bin/esbuild"]) === undefined) {
      throw new Error("Couldn't unpack the plugin compiler. Try again.");
    }
    const unpacked = `${scratch}/package/bin`;
    // Gatekeeper blocks a quarantined ad hoc signed binary; the pinned checksum is what vouches for this one.
    await run("/usr/bin/xattr", ["-d", "com.apple.quarantine", `${unpacked}/esbuild`]);
    if ((await run(`${unpacked}/esbuild`, ["--version"]))?.trim() !== pinnedEsbuild.version) {
      throw new Error("The downloaded plugin compiler didn't start on this Mac.");
    }
    if (await exists(final)) await remove(final, { recursive: true });
    await move(unpacked, final);
    return `${final}/esbuild`;
  } finally {
    await remove(scratch, { recursive: true }).catch(() => {});
  }
}

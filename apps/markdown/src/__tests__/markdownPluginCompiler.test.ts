import { runCommand } from "@legendapp/spark/processes";
import { installPluginCompiler, pinnedEsbuild } from "../markdownPluginCompiler";

const mockFiles = new Set<string>();
const mockUnder = (path: string) => [...mockFiles].filter(file => file === path || file.startsWith(`${path}/`));
jest.mock("@legendapp/spark/files", () => ({
  getDirectory: jest.fn(async () => "/data"),
  exists: jest.fn(async (path: string) => mockUnder(path).length > 0),
  mkdir: jest.fn(async () => {}),
  remove: jest.fn(async (path: string) => { for (const file of mockUnder(path)) mockFiles.delete(file); }),
  move: jest.fn(async (from: string, to: string) => {
    for (const file of mockUnder(from)) { mockFiles.delete(file); mockFiles.add(to + file.slice(from.length)); }
  }),
}));
jest.mock("@legendapp/spark/processes", () => ({ runCommand: jest.fn() }));

const installed = `/data/plugin-compiler/esbuild-${pinnedEsbuild.version}/esbuild`;
const bytes = (text: string) => new Uint8Array(Buffer.from(text));

function system(sha256: string = pinnedEsbuild.assets.arm64.sha256, downloadCode = 0) {
  jest.mocked(runCommand).mockImplementation(async ({ target, args = [], onOutput }) => {
    const path = target.type === "executable" ? target.path : "";
    let code = 0, stdout = "";
    if (path === "/usr/bin/uname") stdout = "arm64\n";
    else if (path === "/usr/bin/curl") {
      onOutput?.({ stream: "stderr", bytes: bytes("\r####      40.0%") });
      if (downloadCode === 0) mockFiles.add(args[args.indexOf("-o") + 1]!);
      code = downloadCode;
    } else if (path === "/usr/bin/shasum") stdout = `${sha256}  ${args[2]}\n`;
    else if (path === "/usr/bin/tar") mockFiles.add(`${args[3]}/package/bin/esbuild`);
    else if (path === "/usr/bin/xattr") code = 1;
    else if (path.endsWith("/esbuild") && mockFiles.has(path)) stdout = `${pinnedEsbuild.version}\n`;
    else code = 1;
    return { aborted: false, timedOut: false, outputTruncated: false, exit: { type: "exited", code }, stdout: bytes(stdout), stderr: bytes("") };
  });
}
const commands = () => jest.mocked(runCommand).mock.calls.map(([options]) => options.target.type === "executable" ? options.target.path : "");

beforeEach(() => {
  mockFiles.clear();
  jest.mocked(runCommand).mockReset();
});

it("downloads the pinned compiler once, verifies it, and then works offline", async () => {
  system();
  const progress: number[] = [];
  await expect(installPluginCompiler(new AbortController().signal, fraction => progress.push(fraction))).resolves.toBe(installed);
  expect(progress).toEqual([0, 0.4]);
  expect(commands()).toEqual(["/usr/bin/uname", "/usr/bin/curl", "/usr/bin/shasum", "/usr/bin/tar", "/usr/bin/xattr", expect.stringMatching(/\/package\/bin\/esbuild$/)]);
  expect(jest.mocked(runCommand).mock.calls[1]![0].args).toContain(`https://registry.npmjs.org/@esbuild/darwin-arm64/-/darwin-arm64-${pinnedEsbuild.version}.tgz`);
  expect([...mockFiles]).toEqual([installed]);

  jest.mocked(runCommand).mockClear();
  await expect(installPluginCompiler(new AbortController().signal, () => {})).resolves.toBe(installed);
  expect(runCommand).not.toHaveBeenCalled();
});

it("installs nothing when the download fails or does not match its checksum", async () => {
  system(pinnedEsbuild.assets.arm64.sha256, 6);
  await expect(installPluginCompiler(new AbortController().signal, () => {})).rejects.toThrow("Couldn't download the plugin compiler");
  system("0".repeat(64));
  await expect(installPluginCompiler(new AbortController().signal, () => {})).rejects.toThrow("expected checksum");
  expect(commands()).not.toContain("/usr/bin/tar");
  expect([...mockFiles]).toEqual([]);
});

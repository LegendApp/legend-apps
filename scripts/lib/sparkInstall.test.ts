import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { installSparkWorkspace, parseSparkInstallArgs, sparkInstallHash, stampPreparedSparkInstall } from "./sparkInstall";

function fixture(t: TestContext) {
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), "legend-spark-install-"));
  t.after(() => fs.rmSync(repoRoot, { recursive: true, force: true }));
  const project = path.join(repoRoot, "project");
  const appId = "example";
  const write = (file: string, content: string | object) => {
    const location = path.join(repoRoot, file);
    fs.mkdirSync(path.dirname(location), { recursive: true });
    fs.writeFileSync(location, typeof content === "string" ? content : JSON.stringify(content));
  };
  write("project/bun.lock", { packages: {} });
  write("project/bunfig.toml", '[install]\nlinker = "hoisted"\n');
  write("apps/example/package.json", { name: "example" });
  write("apps/example/src/index.ts", "app source");
  write("packages/local/package.json", { name: "local", dependencies: { nested: "file:../nested" } });
  write("packages/local/src/index.ts", "package source");
  write("packages/nested/package.json", { name: "nested" });
  write("sdk/spark.tgz", "sdk archive");
  write("sdk/companion.tgz", "companion archive");
  write("sdk/manifest.json", { "@legendapp/spark": "spark.tgz", companion: "companion.tgz" });
  write("patches/local.patch", "patch");
  write("project/patches/native@1.0.0.patch", "Spark patch");
  write("project/package.json", {
    dependencies: { "@legendapp/spark": "file:../sdk/spark.tgz" },
    overrides: { local: "file:../packages/local" },
    patchedDependencies: { local: "../patches/local.patch" },
  });
  const options = { project, appId, repoRoot };
  const hash = () => sparkInstallHash(project, repoRoot);
  const stamp = path.join(project, "node_modules/.legend-install-stamp");
  return { repoRoot, project, write, options, hash, stamp };
}

test("verified cloned dependencies receive the normal stamp and work offline", t => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.project, "node_modules"));
  const lockHash = createHash("sha256").update(fs.readFileSync(path.join(f.project, "bun.lock"))).digest("hex");
  stampPreparedSparkInstall(f.project, lockHash, f.repoRoot);
  assert.equal(fs.readFileSync(f.stamp, "utf8").trim(), f.hash());
  const execute = () => { throw new Error("unexpected install"); };
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, execute), "skipped");
  f.write("project/bun.lock", "changed lock");
  assert.throws(() => stampPreparedSparkInstall(f.project, lockHash, f.repoRoot), /lockfile/);
  assert.throws(() => installSparkWorkspace({ ...f.options, offline: true }, execute), /dependencies changed/);
});

test("a cross-architecture build prepares its optional binary even with a current stamp", t => {
  const f = fixture(t);
  const requiredOptionalPackage = "@esbuild/darwin-x64";
  installSparkWorkspace(f.options, () => {});
  const options = { ...f.options, requiredOptionalPackage };
  assert.throws(() => installSparkWorkspace({ ...options, offline: true }), /missing @esbuild\/darwin-x64/);
  assert.equal(installSparkWorkspace(options, args => {
    assert.ok(args.includes("--cpu=*"));
    f.write(`project/node_modules/${requiredOptionalPackage}/bin/esbuild`, "compiler");
  }), "installed");
  assert.equal(installSparkWorkspace({ ...options, offline: true }), "skipped");
});

test("Spark install checks accept trailing commas in bun.lock", t => {
  const f = fixture(t);
  f.write("project/bun.lock", '{"packages": {},}\n');
  let installs = 0;
  assert.equal(installSparkWorkspace(f.options, () => { installs++; }), "installed");
  assert.equal(installs, 1);
});

test("unverified or missing dependencies cannot receive a cloned-install stamp", t => {
  const f = fixture(t);
  const lockHash = createHash("sha256").update(fs.readFileSync(path.join(f.project, "bun.lock"))).digest("hex");
  assert.throws(() => stampPreparedSparkInstall(f.project, lockHash, f.repoRoot), /node_modules/);
  fs.mkdirSync(path.join(f.project, "node_modules"));
  for (const hash of ["", "invalid", "0".repeat(64)]) {
    assert.throws(() => stampPreparedSparkInstall(f.project, hash, f.repoRoot), /lockfile/);
    assert.equal(fs.existsSync(f.stamp), false);
  }
});

test("postinstall stamps only a verified clone after native preparation succeeds", t => {
  const f = fixture(t);
  for (const file of ["prepare-spark-install.cjs", "lib/sparkInstall.ts", "lib/apps.ts", "lib/sparkSubpaths.ts"]) {
    f.write(`project/scripts/${file}`, fs.readFileSync(path.resolve(import.meta.dirname, "..", file), "utf8"));
  }
  f.write("project/node_modules/@legendapp/spark/package.json", { name: "@legendapp/spark" });
  f.write("project/node_modules/@legendapp/spark/vendor/node_modules/@legendapp/spark-desktop-config/native-patches.cjs",
    'exports.prepareNativePatches = () => { if (process.env.TEST_PATCH_FAIL) throw Error("native patch failed"); };');
  const lockHash = createHash("sha256").update(fs.readFileSync(path.join(f.project, "bun.lock"))).digest("hex");
  const run = (env: Record<string, string> = {}) => spawnSync("node", ["scripts/prepare-spark-install.cjs"], {
    cwd: f.project, env: { ...process.env, WT_DEPS_LOCKFILE_SHA256: "", ...env }, encoding: "utf8",
  });
  assert.equal(run().status, 0);
  assert.equal(fs.existsSync(f.stamp), false);
  assert.notEqual(run({ WT_DEPS_LOCKFILE_SHA256: lockHash, TEST_PATCH_FAIL: "1" }).status, 0);
  assert.equal(fs.existsSync(f.stamp), false);
  assert.notEqual(run({ WT_DEPS_LOCKFILE_SHA256: "0".repeat(64) }).status, 0);
  assert.equal(fs.existsSync(f.stamp), false);
  const result = run({ WT_DEPS_LOCKFILE_SHA256: lockHash });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(f.stamp, "utf8").trim(), sparkInstallHash(f.project, f.project));
});

for (const file of ["project/package.json", "project/bun.lock", "project/bunfig.toml", "sdk/spark.tgz", "sdk/companion.tgz", "sdk/manifest.json", "patches/local.patch", "project/patches/native@1.0.0.patch", "packages/local/package.json"]) {
  test(`install hash tracks content changes to ${file}`, t => {
    const f = fixture(t);
    const before = f.hash();
    fs.appendFileSync(path.join(f.repoRoot, file), " ");
    assert.notEqual(f.hash(), before);
  });
}

for (const directory of ["packages/local", "packages/nested"]) {
  test(`install hash tracks file additions and removals in ${directory}`, t => {
    const f = fixture(t);
    const before = f.hash();
    f.write(`${directory}/src/new.ts`, "new source");
    assert.notEqual(f.hash(), before);
    fs.rmSync(path.join(f.repoRoot, directory, "src/new.ts"));
    assert.equal(f.hash(), before);
  });
}

for (const owner of ["project", "packages/local"]) {
  test(`file dependencies in every section survive name collisions in ${owner}`, t => {
    const f = fixture(t);
    const pkg = JSON.parse(fs.readFileSync(path.join(f.repoRoot, owner, "package.json"), "utf8"));
    const sections = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies", "overrides"];
    for (const section of sections) {
      const dependency = `packages/${section}`;
      f.write(`${dependency}/package.json`, { name: section });
      pkg[section] = { ...pkg[section], collision: `file:${path.relative(path.join(f.repoRoot, owner), path.join(f.repoRoot, dependency))}` };
    }
    f.write(`${owner}/package.json`, pkg);
    const before = f.hash();
    for (const section of sections) {
      const file = `packages/${section}/new.ts`;
      f.write(file, "new");
      assert.notEqual(f.hash(), before, section);
      fs.rmSync(path.join(f.repoRoot, file));
      assert.equal(f.hash(), before);
    }
  });
}

test("source edits, node_modules, and .git do not invalidate the file snapshot", t => {
  const f = fixture(t);
  const before = f.hash();
  f.write("packages/local/src/index.ts", "edited source");
  f.write("apps/example/src/index.ts", "edited app");
  for (const directory of ["node_modules", ".git"]) {
    f.write(`packages/local/${directory}/new.ts`, "ignored");
    f.write(`apps/example/${directory}/new.ts`, "ignored");
  }
  fs.rmSync(path.join(f.repoRoot, "packages/local/node_modules"), { recursive: true });
  fs.symlinkSync(path.join(f.repoRoot, "packages/nested"), path.join(f.repoRoot, "packages/local/node_modules"));
  assert.equal(f.hash(), before);
});

test("OS metadata files do not invalidate the file snapshot", t => {
  const f = fixture(t);
  const before = f.hash();
  for (const file of [".DS_Store", "Thumbs.db", "desktop.ini"]) {
    f.write(`apps/example/${file}`, "OS metadata");
    f.write(`packages/local/src/${file}`, "OS metadata");
  }
  assert.equal(f.hash(), before);
});

test("file snapshots are sorted independently of directory enumeration order", t => {
  const f = fixture(t);
  f.write("packages/local/src/z.ts", "z");
  f.write("packages/local/src/a.ts", "a");
  const before = f.hash();
  fs.rmSync(path.join(f.repoRoot, "packages/local/src"), { recursive: true });
  f.write("packages/local/src/a.ts", "a");
  f.write("packages/local/src/index.ts", "package source");
  f.write("packages/local/src/z.ts", "z");
  assert.equal(f.hash(), before);
});

test("install hash tracks payload additions in build and dist directories", t => {
  const f = fixture(t);
  for (const directory of ["build", ".build", "dist", ".spark", ".expo", ".gradle", "Pods", "DerivedData", "target"]) {
    const before = f.hash();
    const file = `packages/local/${directory}/new.js`;
    f.write(file, "payload");
    assert.notEqual(f.hash(), before, file);
    fs.rmSync(path.join(f.repoRoot, file));
    assert.equal(f.hash(), before);
  }
});

test("install hash includes the Bun version", t => {
  const f = fixture(t);
  const before = f.hash();
  const descriptor = Object.getOwnPropertyDescriptor(process.versions, "bun")!;
  try {
    Object.defineProperty(process.versions, "bun", { ...descriptor, value: "different-version" });
    assert.notEqual(f.hash(), before);
  } finally {
    Object.defineProperty(process.versions, "bun", descriptor);
  }
});

test("plain install writes a stamp, skips unchanged inputs, and reinstalls changed or missing inputs", t => {
  const f = fixture(t);
  const calls: string[][] = [];
  const execute = (args: string[]) => { calls.push(args); assert.equal(fs.existsSync(f.stamp), false); };
  assert.equal(installSparkWorkspace(f.options, execute), "installed");
  assert.equal(fs.readFileSync(f.stamp, "utf8").trim(), f.hash());
  assert.equal(installSparkWorkspace(f.options, execute), "skipped");
  assert.deepEqual(calls, [["install", "--linker", "hoisted", "--prefer-offline"]]);
  f.write("packages/local/src/new.ts", "new");
  assert.equal(installSparkWorkspace(f.options, execute), "installed");
  assert.equal(calls.length, 2);
  fs.rmSync(path.join(f.project, "node_modules"), { recursive: true });
  assert.equal(installSparkWorkspace(f.options, execute), "installed");
  assert.equal(calls.length, 3);
});

test("force bypasses a matching stamp and a failed install invalidates it without retrying", t => {
  const f = fixture(t);
  installSparkWorkspace(f.options, () => {});
  let attempts = 0;
  assert.equal(installSparkWorkspace({ ...f.options, force: true }, () => { attempts++; }), "installed");
  assert.equal(attempts, 1);
  assert.throws(() => installSparkWorkspace({ ...f.options, force: true }, () => {
    attempts++;
    // An installer can recreate node_modules and restore an old stamp before
    // failing. Invalidate it again while still holding the workspace lock.
    fs.writeFileSync(f.stamp, f.hash());
    throw new Error("bad patch");
  }), /bad patch/);
  assert.equal(attempts, 2);
  assert.equal(fs.existsSync(f.stamp), false);
  assert.equal(fs.existsSync(path.join(f.project, ".legend-install.lock")), false);
  assert.equal(installSparkWorkspace(f.options, () => {}), "installed");
});

test("a matching install stamp cannot hide an older installed Spark", t => {
  const f = fixture(t);
  const spark = "@legendapp/spark";
  const sdk = `project/node_modules/${spark}/package.json`;
  f.write("project/package.json", { dependencies: { [spark]: "catalog:" }, catalog: { [spark]: "0.0.5" } });
  f.write(sdk, { version: "0.0.4" });
  fs.writeFileSync(f.stamp, f.hash());
  assert.throws(() => installSparkWorkspace({ ...f.options, offline: true }, () => assert.fail("unexpected install")), /dependencies changed/);
  assert.throws(() => installSparkWorkspace(f.options, () => {}), /catalog dependencies still resolve incorrectly/);
  assert.equal(fs.existsSync(f.stamp), false);
  assert.equal(installSparkWorkspace(f.options, () => f.write(sdk, { version: "0.0.5" })), "installed");
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => assert.fail("unexpected install")), "skipped");
});

test("catalog version mismatches in workspace links force Bun to relink them", t => {
  const f = fixture(t);
  const spark = "@legendapp/spark";
  f.write("project/package.json", {
    workspaces: ["apps/*"],
    dependencies: { [spark]: "catalog:" },
    catalog: { [spark]: "0.0.5" },
  });
  f.write("project/apps/example/package.json", { dependencies: { [spark]: "catalog:" } });
  f.write("project/node_modules/@legendapp/spark/package.json", { version: "0.0.5" });
  f.write("project/node_modules/.bun/spark-old/package.json", { version: "0.0.4" });
  f.write("project/node_modules/.bun/spark-new/package.json", { version: "0.0.5" });
  const appLink = path.join(f.project, "apps/example/node_modules", spark);
  fs.mkdirSync(path.dirname(appLink), { recursive: true });
  fs.symlinkSync(path.relative(path.dirname(appLink), path.join(f.project, "node_modules/.bun/spark-old")), appLink);
  fs.writeFileSync(f.stamp, f.hash());

  assert.equal(installSparkWorkspace(f.options, () => {
    assert.equal(fs.existsSync(appLink), false);
    // Bun links back the package the workspace removed before installing, with the app's entry.
    f.write("project/node_modules/@legendapp/spark/package.json", { version: "0.0.5" });
    fs.symlinkSync(path.relative(path.dirname(appLink), path.join(f.project, "node_modules/.bun/spark-new")), appLink);
  }), "installed");
  assert.equal(JSON.parse(fs.readFileSync(path.join(appLink, "package.json"), "utf8")).version, "0.0.5");
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => assert.fail("unexpected install")), "skipped");
});

test("a Spark nested dependency mismatch forces a reinstall instead of skipping", t => {
  const f = fixture(t);
  const sdk = "project/node_modules/@legendapp/spark";
  f.write(`${sdk}/package.json`, { name: "@legendapp/spark", version: "0.0.5" });
  f.write("project/node_modules/ws/package.json", { name: "ws", version: "7.5.14" });
  f.write("project/bun.lock", { packages: {
    "@legendapp/spark": ["@legendapp/spark@0.0.5", "", { dependencies: { ws: "8.21.0" } }],
    "@legendapp/spark/ws": ["ws@8.21.0", "", {}],
  } });
  fs.mkdirSync(path.join(f.project, "node_modules"), { recursive: true });
  fs.writeFileSync(f.stamp, f.hash());

  assert.equal(installSparkWorkspace(f.options, args => {
    assert.deepEqual(args, ["install", "--linker", "hoisted", "--prefer-offline"]);
    assert.equal(fs.existsSync(path.join(f.repoRoot, sdk)), false);
    f.write(`${sdk}/package.json`, { name: "@legendapp/spark", version: "0.0.5" });
    f.write(`${sdk}/node_modules/ws/package.json`, { name: "ws", version: "8.21.0" });
  }), "installed");
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => assert.fail("unexpected install")), "skipped");
});

test("a changed Spark patch relinks Spark from scratch, not in place", t => {
  const f = fixture(t);
  const spark = "project/node_modules/@legendapp/spark";
  f.write(`${spark}/package.json`, { name: "@legendapp/spark", version: "0.0.7" });
  f.write(`${spark}/node_modules/ws/package.json`, { name: "ws", version: "8.21.0" });
  f.write("project/bun.lock", { packages: {
    "@legendapp/spark": ["@legendapp/spark@0.0.7", "", { dependencies: { ws: "8.21.0" } }],
    "@legendapp/spark/ws": ["ws@8.21.0", "", {}],
  } });
  fs.mkdirSync(path.join(f.project, "node_modules"), { recursive: true });
  fs.writeFileSync(f.stamp, f.hash());
  // Editing the patch is what makes Bun rebuild the package on the next install.
  fs.appendFileSync(path.join(f.repoRoot, "patches/local.patch"), " ");

  const install = () => {
    // An in-place rebuild loses the dependencies that cannot hoist; a package Bun did not
    // find is linked anew together with them.
    const directory = path.join(f.project, "node_modules/@legendapp/spark");
    const existed = fs.existsSync(directory);
    fs.rmSync(directory, { recursive: true, force: true });
    f.write(`${spark}/package.json`, { name: "@legendapp/spark", version: "0.0.7" });
    if (!existed) f.write(`${spark}/node_modules/ws/package.json`, { name: "ws", version: "8.21.0" });
  };
  assert.equal(installSparkWorkspace(f.options, install), "installed");
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => assert.fail("unexpected install")), "skipped");
});

test("install locks recover dead owners and empty directories", t => {
  const f = fixture(t);
  const lock = path.join(f.project, ".legend-install.lock");
  const child = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" });
  fs.mkdirSync(lock);
  fs.writeFileSync(path.join(lock, `${child.stdout}-stale`), "");
  assert.equal(installSparkWorkspace(f.options, () => {}), "installed");
  fs.mkdirSync(lock);
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => { throw new Error("must skip"); }), "skipped");
  assert.equal(fs.existsSync(lock), false);
});

for (const pauseAfter of ["read", "unlink"]) {
  test(`concurrent stale-lock recoverers preserve a replacement after ${pauseAfter}`, { timeout: 30_000 }, async t => {
    const f = fixture(t);
    const lock = path.join(f.project, ".legend-install.lock");
    const dead = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" });
    fs.mkdirSync(lock);
    fs.writeFileSync(path.join(lock, `${dead.stdout}-stale`), "");
    const ready = path.join(f.repoRoot, "ready");
    const installing = path.join(f.repoRoot, "installing");
    f.write("recoverer.ts", `import fs from "node:fs";
import { installSparkWorkspace } from ${JSON.stringify(path.resolve("scripts/lib/sparkInstall.ts"))};
const sleeper = new Int32Array(new SharedArrayBuffer(4));
function waitFor(file) {
  const deadline = Date.now() + 5000;
  while (!fs.existsSync(file)) {
    if (Date.now() > deadline) throw new Error("barrier timed out: " + file);
    Atomics.wait(sleeper, 0, 0, 10);
  }
}
if (process.argv.includes("--delayed")) {
  if (${JSON.stringify(pauseAfter)} === "read") {
    const readdir = fs.readdirSync;
    fs.readdirSync = (...args) => {
      const entries = readdir(...args);
      if (args[0] === ${JSON.stringify(lock)} && entries.some(name => name.endsWith("-stale"))) {
        fs.writeFileSync(${JSON.stringify(ready)}, "");
        waitFor(${JSON.stringify(installing)});
      }
      return entries;
    };
  } else {
    const unlink = fs.unlinkSync;
    fs.unlinkSync = file => {
      unlink(file);
      if (file.endsWith("-stale")) {
        fs.writeFileSync(${JSON.stringify(ready)}, "");
        waitFor(${JSON.stringify(installing)});
      }
    };
  }
} else waitFor(${JSON.stringify(ready)});
installSparkWorkspace({ ...${JSON.stringify(f.options)}, force: true }, () => {
  const fd = fs.openSync(${JSON.stringify(installing)}, "wx");
  fs.closeSync(fd);
  Atomics.wait(sleeper, 0, 0, 300);
  fs.unlinkSync(${JSON.stringify(installing)});
});
`);
    const launch = (args: string[]) => {
      const child = spawn(process.execPath, [path.join(f.repoRoot, "recoverer.ts"), ...args], { stdio: ["ignore", "pipe", "pipe"] });
      t.after(() => { child.kill(); });
      let output = "";
      child.stderr.on("data", data => { output += data; });
      return new Promise<{ code: number | null; output: string }>((resolve, reject) => {
        child.on("error", reject);
        child.on("close", code => resolve({ code, output }));
      });
    };
    for (const result of await Promise.all([launch(["--delayed"]), launch([])])) {
      assert.equal(result.code, 0, result.output);
    }
    assert.equal(fs.existsSync(lock), false);
    assert.equal(fs.readFileSync(f.stamp, "utf8").trim(), f.hash());
  });
}

test("concurrent workspace installs serialize the stamp check and write", { timeout: 30_000 }, async t => {
  const f = fixture(t);
  const marker = path.join(f.repoRoot, "installing");
  const finished = path.join(f.repoRoot, "finished");
  f.write("worker.ts", `import fs from "node:fs";
import { installSparkWorkspace } from ${JSON.stringify(path.resolve("scripts/lib/sparkInstall.ts"))};
try {
console.log(installSparkWorkspace({ ...${JSON.stringify(f.options)}, offline: process.argv.includes("--offline") }, () => {
  fs.writeFileSync(${JSON.stringify(marker)}, "started");
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  fs.writeFileSync(${JSON.stringify(finished)}, "finished");
}));
} catch (error) {
  if (!fs.existsSync(${JSON.stringify(finished)})) throw new Error("stamp checked before installer finished");
  throw error;
}
`);
  const launch = (args: string[]) => {
    const child = spawn(process.execPath, [path.join(f.repoRoot, "worker.ts"), ...args], { stdio: ["ignore", "pipe", "pipe"] });
    t.after(() => { child.kill(); });
    let output = "";
    child.stdout.on("data", data => { output += data; });
    child.stderr.on("data", data => { output += data; });
    return new Promise<{ code: number | null; output: string }>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", code => resolve({ code, output }));
    });
  };
  const first = launch([]);
  const deadline = Date.now() + 5_000;
  while (!fs.existsSync(marker) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(fs.existsSync(marker), "first installer acquired the lock");
  // This source addition must be seen by the waiting stamp check, rather than
  // hashed before acquiring the lock. It therefore cannot use the old stamp.
  f.write("packages/local/src/new.ts", "new");
  const second = launch(["--offline"]);
  const [installed, refused] = await Promise.all([first, second]);
  assert.equal(installed.code, 0, installed.output);
  assert.match(installed.output, /installed/);
  assert.equal(refused.code, 1, refused.output);
  assert.match(refused.output, /dependencies changed/);
  assert.equal(fs.readFileSync(f.stamp, "utf8").trim() === f.hash(), false);
  assert.equal(fs.existsSync(path.join(f.project, ".legend-install.lock")), false);
  fs.rmSync(marker);
  const next = launch([]);
  const nextDeadline = Date.now() + 5_000;
  while (!fs.existsSync(marker) && Date.now() < nextDeadline) await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(fs.existsSync(marker));
  const [one, two] = await Promise.all([next, launch(["--offline"])]);
  assert.equal(one.code, 0, one.output);
  assert.equal(two.code, 0, two.output);
  assert.match(two.output, /skipped/);
  assert.equal(fs.readFileSync(f.stamp, "utf8").trim(), f.hash());
});

for (const offline of ["flag", "env"] as const) {
  test(`${offline} offline mode skips only a matching stamp and preserves it on refusal`, t => {
    const f = fixture(t);
    const options = { ...f.options, ...parseSparkInstallArgs(offline === "flag" ? ["--offline"] : [], offline === "env" ? { LEGEND_OFFLINE: "1" } : {}) };
    const execute = () => { throw new Error("offline must never execute Bun"); };
    assert.throws(() => installSparkWorkspace(options, execute), /stamp missing.*Bun has no offline install/);
    assert.equal(fs.existsSync(f.stamp), false);
    installSparkWorkspace(f.options, () => {});
    const stamp = fs.readFileSync(f.stamp, "utf8");
    assert.equal(installSparkWorkspace(options, execute), "skipped");
    assert.throws(() => installSparkWorkspace({ ...options, force: true }, execute), /cannot reinstall offline.*LEGEND_OFFLINE=0 bun run spark example install --reinstall/);
    assert.equal(fs.readFileSync(f.stamp, "utf8"), stamp);
    assert.equal(installSparkWorkspace(options, execute), "skipped");
    f.write("packages/local/src/new.ts", "new");
    assert.throws(() => installSparkWorkspace(options, execute), /dependencies changed/);
    assert.equal(fs.readFileSync(f.stamp, "utf8"), stamp);
  });
}

test("install flags respect env and preserve flags passed to the launched app", () => {
  assert.deepEqual(parseSparkInstallArgs(["--offline", "--reinstall", "--port", "19098", "--", "--offline", "--reinstall"], {}), {
    offline: true, force: true, extra: ["--port", "19098", "--", "--offline", "--reinstall"],
  });
  assert.deepEqual(parseSparkInstallArgs([], { LEGEND_OFFLINE: "1", LEGEND_REINSTALL: "1" }), { offline: true, force: false, extra: [] });
  assert.deepEqual(parseSparkInstallArgs(["--", "--offline"], { LEGEND_OFFLINE: "0" }), { offline: false, force: false, extra: ["--", "--offline"] });
  assert.deepEqual(parseSparkInstallArgs(["--offline", "slides", "run", "--reinstall", "--", "--offline"], {}), {
    offline: true, force: true, extra: ["slides", "run", "--", "--offline"],
  });
});

function cliFixture(t: TestContext, appIds = ["example"]) {
  const f = fixture(t);
  f.write("scripts/lib/apps.ts", `export const rootDir = ${JSON.stringify(f.repoRoot)};
export const appIds = ${JSON.stringify(appIds)};
export async function loadAppManifest(id) { return { id, platforms: id === "unsupported" ? ["ios"] : ["macos"] }; }
export function assertSupportedPlatform() {}
`);
  f.write("scripts/lib/sparkWorkspaces.ts", `import fs from "node:fs";
import path from "node:path";
import { rootDir } from "./apps";
export function sparkWorkspace(id) { return path.join(rootDir, id); }
export function prepareSparkWorkspace(manifest) {
  fs.appendFileSync(path.join(rootDir, "prepared"), manifest.id + "\\n");
  return path.join(rootDir, manifest.id);
}
`);
  for (const file of ["spark-app.ts", "spark-warm.ts", "lib/localSpark.cjs", "lib/sparkInstall.ts"]) {
    f.write(`scripts/${file}`, fs.readFileSync(path.resolve("scripts", file), "utf8"));
  }
  const sdk = path.join(f.repoRoot, "node_modules/@legendapp/spark");
  const sdkStore = path.join(f.repoRoot, "spark-sdk");
  f.write("bin/bun", `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
fs.appendFileSync(${JSON.stringify(path.join(f.repoRoot, "attempts"))}, JSON.stringify([path.basename(process.cwd()), process.argv.slice(2)]) + "\\n");
// Bun links the SDK it finds missing, as an install does after the workspace removes it.
if (!fs.existsSync(${JSON.stringify(sdk)}) && fs.existsSync(${JSON.stringify(sdkStore)})) fs.cpSync(${JSON.stringify(sdkStore)}, ${JSON.stringify(sdk)}, { recursive: true });
process.exit(fs.existsSync(${JSON.stringify(path.join(f.repoRoot, "fail"))}) ? 23 : 0);
`);
  fs.chmodSync(path.join(f.repoRoot, "bin/bun"), 0o755);
  f.write("package.json", { dependencies: { "@legendapp/spark": "0.0.1" } });
  for (const id of appIds) {
    f.write(`${id}/package.json`, { dependencies: { "@legendapp/spark": "0.0.1" } });
    f.write(`apps/${id}/package.json`, { name: id });
  }
  const env = { ...process.env, PATH: `${path.join(f.repoRoot, "bin")}:${process.env.PATH}`, LEGEND_OFFLINE: "0", EXPO_OFFLINE: "0" };
  const invoke = (script: string, args: string[], offlineEnv = false) => {
    // The store is where Bun would link the SDK back from, so it holds what the tests installed.
    if (fs.existsSync(sdk)) fs.cpSync(sdk, sdkStore, { recursive: true });
    return spawnSync(process.execPath, [path.join(f.repoRoot, `scripts/${script}.ts`), ...args], {
      env: { ...env, LEGEND_OFFLINE: offlineEnv ? "1" : "0" }, encoding: "utf8", timeout: 30_000,
    });
  };
  const attempts = () => fs.existsSync(path.join(f.repoRoot, "attempts"))
    ? fs.readFileSync(path.join(f.repoRoot, "attempts"), "utf8").trim().split("\n").map(line => JSON.parse(line)) : [];
  return { ...f, invoke, attempts };
}

function nativeFixture(f: ReturnType<typeof cliFixture>) {
  const sdk = "node_modules/@legendapp/spark";
  const dist = `${sdk}/vendor/node_modules/@legendapp/spark-cli/dist`;
  f.write(`${sdk}/package.json`, { name: "@legendapp/spark", exports: { "./cli": "./bin/spark.cjs" } });
  f.write(`${sdk}/bin/spark.cjs`, "");
  // Stub graph discovery; use Spark's real framework-file checks below.
  f.write(`${dist}/project.js`, `import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
export const digest = value => createHash("sha256").update(value).digest("hex");
export const stateFile = (root, name) => path.join(root, ".spark", name);
export const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));
export function prepareConfig() {}
export const nativePackages = () => [];
export const incompatible = runtime => runtime.incompatible ? ["changed native package"] : [];
export const nativePreparationInputs = root => readJson(path.join(root, "inputs.json"));
export const nativeProjectFingerprint = inputs => digest(JSON.stringify(inputs.config));
export const runtimeFor = root => ({ fingerprint: fs.readFileSync(path.join(root, "runtime"), "utf8") });
export const hashFiles = () => "bundle";
`);
  f.write(`${dist}/native-preparation.js`, fs.readFileSync("node_modules/@legendapp/spark/vendor/node_modules/@legendapp/spark-cli/dist/native-preparation.js", "utf8"));
  for (const file of ["cli-arguments.js", "build-mode.js"]) {
    f.write(`${dist}/${file}`, fs.readFileSync(`node_modules/@legendapp/spark/vendor/node_modules/@legendapp/spark-cli/dist/${file}`, "utf8"));
  }
  f.write(`${dist}/local.js`, `import fs from "node:fs";
export const findGo = () => fs.existsSync(${JSON.stringify(path.join(f.repoRoot, "runner.json"))})
  ? JSON.parse(fs.readFileSync(${JSON.stringify(path.join(f.repoRoot, "runner.json"))}, "utf8")) : undefined;
`);
  f.write(`${dist}/build.js`, `export async function analyze() {
  if (process.env.EXPO_OFFLINE !== "1") throw new Error("analysis must be offline");
  return { included: [] };
}
`);
  f.write("example/inputs.json", { config: {}, packages: [], plugin: "host" });
  f.write("example/runtime", "runtime");
  f.write("example/.spark/settings.json", { target: "dev" });
  const inputs = fs.readFileSync(path.join(f.repoRoot, "example/inputs.json"), "utf8");
  const fingerprint = createHash("sha256").update(inputs).digest("hex");
  const projectFingerprint = createHash("sha256").update("{}").digest("hex");
  f.write("example/.spark/native-preparation.json", { fingerprint, projectFingerprint });
  f.write("example/macos/Example.xcodeproj/project.pbxproj", "project");
  f.write("example/macos/Podfile.lock", "pods");
  f.write("example/macos/Pods/Manifest.lock", "pods");
  fs.mkdirSync(path.join(f.repoRoot, "example/macos/Pods/Target Support Files"), { recursive: true });
  return { fingerprint, projectFingerprint };
}

test("warm installs once, retains Bun status, and preserves stamps offline", { timeout: 30_000 }, t => {
  const f = cliFixture(t, ["example", "unsupported", "last"]);
  f.write("fail", "");
  const failed = f.invoke("spark-warm", []);
  assert.equal(failed.status, 23, failed.stderr);
  assert.match(failed.stderr, /Bun install failed.*23/);
  assert.doesNotMatch(failed.stderr, /at .*sparkInstall|cache|retry/);
  assert.equal(fs.existsSync(path.join(f.repoRoot, "prepared")), false);
  assert.equal(f.attempts().length, 1);
  fs.rmSync(path.join(f.repoRoot, "fail"));
  assert.equal(f.invoke("spark-warm", []).status, 0);
  const before = f.attempts();
  for (const offlineEnv of [false, true]) {
    const args = offlineEnv ? [] : ["--offline"];
    const skipped = f.invoke("spark-warm", args, offlineEnv);
    assert.equal(skipped.status, 0, skipped.stderr);
    assert.match(skipped.stdout, /shared Spark: dependencies unchanged; skipping/);
    const refused = f.invoke("spark-warm", [...args, "--reinstall"], offlineEnv);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /cannot reinstall offline/);
    assert.equal(f.invoke("spark-warm", args, offlineEnv).status, 0);
    assert.deepEqual(f.attempts(), before);
  }
});

function appFixture(t: TestContext) {
  const f = cliFixture(t);
  f.write("scripts/lib/run.ts", `import fs from "node:fs";
import path from "node:path";
import { rootDir } from "./apps";
export function getDevSyntaxAssetSourceRoot() { return "syntax"; }
export function getSlidesCompilerPath() { return "compiler"; }
export function runPlatformCommand() { throw new Error("Unexpected platform command"); }
export function runCommand(command, args, options) {
  if (command === "node" && args.includes("build") && args.includes("--dev")) {
    fs.writeFileSync(path.join(options.cwd, ".spark/settings.json"), JSON.stringify({ target: "dev" }));
  }
  fs.appendFileSync(path.join(rootDir, "commands"), JSON.stringify({ command, args, ...options }) + "\\n");
}
`);
  f.write("scripts/lib/sparkDevServer.ts", `import { runCommand } from "./run";
export async function runSharedDebugMetro(options) { runCommand("dev", options.runnerArgs, options); }
`);
  f.write("scripts/lib/sharedDebugHost.ts", `import { runCommand } from "./run";
import { sparkWorkspace } from "./sparkWorkspaces";
import { assertSparkOfflineBuild } from "./sparkInstall";
export const sharedDebugAppWorkspace = sparkWorkspace;
export async function buildSharedDebugHost(cli, env, offline, args = []) {
  const project = sparkWorkspace("example");
  if (offline) await assertSparkOfflineBuild(project, cli, ["build", "--dev", ...args]);
  runCommand("node", [cli, "build", "--dev", ...args], { cwd: project, env }); return {};
}
export function materializeDebugApp() {}
`);
  const { fingerprint, projectFingerprint } = nativeFixture(f);
  const app = (action: string, args: string[] = [], offlineEnv = false) => f.invoke("spark-app", ["example", action, ...args], offlineEnv);
  const stamp = path.join(f.repoRoot, "node_modules/.legend-install-stamp");
  const commands = () => fs.existsSync(path.join(f.repoRoot, "commands"))
    ? fs.readFileSync(path.join(f.repoRoot, "commands"), "utf8").trim().split("\n").map(line => JSON.parse(line)) : [];
  return { ...f, fingerprint, projectFingerprint, app, stamp, commands };
}

test("spark-app wires installs and reports Bun failures cleanly", { timeout: 30_000 }, t => {
  const f = appFixture(t);
  const { app, stamp, commands } = f;
  for (const action of ["prepare", "analyze"]) {
    const result = app(action);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(f.attempts().length, 0);
  }
  for (const action of ["install", "build", "build-release", "run", "start"]) {
    const before = f.attempts().length;
    const result = app(action, ["--reinstall", "--port", "19098"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(f.attempts().length, before + 1, action);
  }
  assert.ok(commands().every(call => !call.args.includes("--reinstall")));
  f.write("fail", "");
  const failed = app("start", ["--reinstall"]);
  assert.equal(failed.status, 23, failed.stderr);
  assert.match(failed.stderr, /Bun install failed.*23/);
  assert.doesNotMatch(failed.stderr, /at .*sparkInstall|cache|retry/);
  assert.equal(fs.existsSync(stamp), false);
});

test("Debug defaults to the shared host and plain Metro, keeps app arguments, and leaves Release per-app", t => {
  const f = appFixture(t);
  f.write("scripts/lib/sparkDevServer.ts", `import { runCommand } from "./run";
export async function runSharedDebugMetro(options) { runCommand("expo", options.appArgs, options); }
`);
  assert.equal(f.app("install").status, 0);
  const run = f.invoke("spark-app", ["example", "run", "--offline", "--port", "19098", "--", "--preview"]);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(f.commands().map(call => call.command), ["node", "expo"]);
  assert.deepEqual(f.commands()[1].args, ["--preview"]);
  assert.equal(f.commands()[1].noOpen, false);
  const start = f.invoke("spark-app", ["example", "start", "--offline"]);
  assert.equal(start.status, 0, start.stderr);
  assert.equal(f.commands().at(-1).noOpen, true);
  const release = f.invoke("spark-app", ["example", "build-release"]);
  assert.equal(release.status, 0, release.stderr);
  assert.equal(f.commands().at(-1).command, "node");
  assert.deepEqual(f.commands().at(-1).args.slice(1), ["build", "--release"]);
});

test("diff pods macos dispatches to shared-host prebuild with zero app builds", t => {
  const f = appFixture(t);
  for (const file of ["run-app.ts", "lib/apps.ts", "lib/sharedDebugHost.ts", "lib/enrichedMarkdownRaTeX.ts"]) {
    f.write(`scripts/${file}`, fs.readFileSync(path.resolve("scripts", file), "utf8"));
  }
  f.write("scripts/lib/sparkSubpaths.ts", "export const expandSparkSubpath = name => [name];");
  f.write("scripts/lib/nativeModules.ts", "export function writeGeneratedConfig() { throw new Error('Unexpected shell preparation'); }");
  f.write("apps/diff/app.manifest.ts", "export default { id: 'diff', platforms: ['macos'], nativeModules: { macos: [] }, bundleIds: {} };");
  f.write("apps/hello-world/app.manifest.ts", "export default { id: 'hello-world', platforms: ['macos'], nativeModules: { macos: [] }, bundleIds: {} };");
  const root = fs.realpathSync(f.repoRoot);
  const cli = path.join(root, "node_modules/@legendapp/spark/bin/spark.cjs");
  const sdk = path.dirname(path.dirname(cli));
  const host = path.join(root, "shell/.legend/spark/debug-host");
  f.write("node_modules/@legendapp/spark/package.json", { exports: { "./cli": "./bin/spark.cjs", "./config": "./config.cjs" } });
  f.write("node_modules/@legendapp/spark/config.cjs", "");
  f.write("node_modules/@legendapp/spark/vendor/node_modules/@legendapp/spark-desktop-config/identity.cjs", "");
  f.write("scripts/lib/sparkSdk.ts", `export const sparkSdkRoot = ${JSON.stringify(sdk)};`);
  f.write("scripts/lib/sparkWorkspaces.ts", `
    import fs from "node:fs";
    import path from "node:path";
    import { rootDir } from "./apps";
    export const sparkWorkspace = id => path.join(rootDir, "shell/.legend/spark", id);
    export function prepareSparkWorkspace(manifest, mode, project) {
      fs.mkdirSync(path.join(project, ".spark"), { recursive: true });
      fs.writeFileSync(path.join(project, "config-input.json"), JSON.stringify(manifest));
    }
    export function sparkConfig() {}
  `);
  const dispatch = f.invoke("run-app", ["diff", "pods", "macos"]);
  assert.equal(dispatch.status, 0, dispatch.stderr);
  const route = f.commands()[0];
  assert.equal(route.command, "bun");
  const result = f.invoke("spark-app", route.args.slice(1));
  const calls = f.commands().slice(1);
  assert.equal(calls.filter(call => call.args.includes("build") || call.command === "xcodebuild").length, 0);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(calls.map(({ command, args }) => [command, args]), [
    ["node", [cli, "prebuild", "--platform", "macos", "--project", host]],
  ]);
  const config = JSON.parse(fs.readFileSync(path.join(host, "config-input.json"), "utf8"));
  assert.equal(config.bundleIds.macos, "so.legend.debughost");
  assert.deepEqual(config.nativeModules.macos, ["@legend-apps/diff-parser"]);

  f.write("shell/.legend/spark/debug-host/inputs.json", { config: {}, packages: [], plugin: "host" });
  const offline = f.invoke("spark-app", [...route.args.slice(1), "--offline"]);
  assert.equal(offline.status, 1);
  assert.match(offline.stderr, /Spark prebuild needs .*pod install/);
  assert.deepEqual(f.commands().slice(1), calls);
});

test("spark-app forwards only the analyze action tail to the CLI and offline guard", { timeout: 30_000 }, t => {
  const f = appFixture(t);
  const offlineArgsFile = path.join(f.repoRoot, "offline-args.json");
  f.write("scripts/lib/sparkInstall.ts", fs.readFileSync(path.join(f.repoRoot, "scripts/lib/sparkInstall.ts"), "utf8").replace(
    "export function assertSparkOfflineArgs(args: string[]) {",
    `export function assertSparkOfflineArgs(args: string[]) {
  fs.writeFileSync(${JSON.stringify(offlineArgsFile)}, JSON.stringify(args));`,
  ));
  const cli = fs.realpathSync(path.join(f.repoRoot, "node_modules/@legendapp/spark/bin/spark.cjs"));
  for (const tail of [[], ["--help"], ["--help", "--", "--offline", "--reinstall"]]) {
    for (const mode of ["online", "flag", "env"]) {
      const result = mode === "flag"
        ? f.invoke("spark-app", ["--offline", "example", "analyze", ...tail])
        : f.app("analyze", tail, mode === "env");
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(f.commands().at(-1).args, [cli, "analyze", ...tail]);
      if (mode !== "online") {
        assert.deepEqual(JSON.parse(fs.readFileSync(offlineArgsFile, "utf8")), tail);
      }
    }
  }
  assert.deepEqual(f.attempts(), []);
});

for (const offlineEnv of [false, true]) {
  test(`spark-app enforces offline downstream via ${offlineEnv ? "env" : "flag"}`, { timeout: 30_000 }, t => {
    const f = appFixture(t);
    const { fingerprint, projectFingerprint, app, stamp, commands } = f;
    assert.equal(app("install").status, 0);
    const args = offlineEnv ? [] : ["--offline"];
    const originalStamp = fs.readFileSync(stamp, "utf8");
    const before = f.attempts().length;
    const started = app("start", [...args, "--port", "19098"], offlineEnv);
    assert.equal(started.status, 0, started.stderr);
    assert.match(started.stdout, /dependencies unchanged; skipping/);
    const dev = commands().at(-1);
    assert.equal(dev.command, "dev");
    assert.equal(dev.env.EXPO_OFFLINE, "1");
    assert.equal(dev.env.LEGEND_OFFLINE, "1");
    assert.deepEqual(dev.args, ["--port", "19098"]);
    for (const action of ["build", "build-release", "run"]) {
      const built = app(action, args, offlineEnv);
      assert.equal(built.status, 0, built.stderr);
      const calls = commands().slice(action === "run" ? -2 : -1);
      assert.ok(calls.every(call => call.env.EXPO_OFFLINE === "1"));
      assert.deepEqual(calls[0].args.slice(1), ["build", action === "build-release" ? "--release" : "--dev"]);
    }
    const count = commands().length;
    fs.rmSync(path.join(f.repoRoot, "example/macos/Pods/Manifest.lock"));
    for (const action of ["build", "build-release", "run"]) {
      const refused = app(action, args, offlineEnv);
      assert.equal(refused.status, 1);
      assert.match(refused.stderr, /needs pod install.*Manifest.lock missing/);
      assert.match(refused.stderr, /Offline builds require/);
    }
    assert.equal(commands().length, count);
    const help = app("build", [...args, "--help"], offlineEnv);
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /Offline builds require/);
    f.write("example/macos/Pods/Manifest.lock", "pods");
    for (const [file, value, reason] of [
      ["example/.spark/native-preparation.json", { fingerprint: "stale", projectFingerprint: "stale" }, "native project needs generation"],
      ["example/.spark/native-preparation.json", { fingerprint: "stale", projectFingerprint }, "native preparation is missing or out of date"],
      ["example/macos/Pods/Target Support Files/Example/Example-xcframeworks.sh", 'install_xcframework "${PODS_ROOT}/Missing.xcframework" "Missing" "framework" "macos-arm64"', "native frameworks missing"],
    ] as const) {
      const previous = fs.existsSync(path.join(f.repoRoot, file)) ? fs.readFileSync(path.join(f.repoRoot, file)) : undefined;
      f.write(file, value);
      const refused = app("build", args, offlineEnv);
      assert.equal(refused.status, 1, refused.stdout);
      assert.ok(refused.stderr.includes(reason), refused.stderr);
      if (previous) fs.writeFileSync(path.join(f.repoRoot, file), previous);
      else fs.rmSync(path.join(f.repoRoot, file));
    }
    const forced = app("build", [...args, "--force"], offlineEnv);
    assert.equal(forced.status, 1);
    assert.match(forced.stderr, /native project needs generation/);
    f.write("alternate/inputs.json", { config: {}, packages: [], plugin: "host" });
    f.write("alternate/runtime", "runtime");
    const redirected = app("build", [...args, "--project", "../alternate"], offlineEnv);
    assert.equal(redirected.status, 1);
    assert.match(redirected.stderr, /Offline mode does not support --project redirects/);
    assert.equal(commands().length, count + 1);
    // Spark reuses a cached app before checking missing Pods/frameworks.
    f.write("example/.spark/dev-build.json", { runtime: { fingerprint: "runtime" }, preparation: { fingerprint }, app: path.join(f.repoRoot, "example/runtime") });
    fs.rmSync(path.join(f.repoRoot, "example/macos/Pods/Manifest.lock"));
    const cached = app("build", args, offlineEnv);
    assert.equal(cached.status, 0, cached.stderr);
    fs.rmSync(path.join(f.repoRoot, "example/.spark/dev-build.json"));
    f.write("example/macos/Pods/Manifest.lock", "pods");
    const afterBuilds = commands().length;
    assert.equal(app("install", [...args, "--reinstall"], offlineEnv).status, 1);
    assert.equal(fs.readFileSync(stamp, "utf8"), originalStamp);
    assert.equal(app("install", args, offlineEnv).status, 0);
    fs.rmSync(stamp);
    const missing = app("start", args, offlineEnv);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /stamp missing.*Bun has no offline install/);
    assert.equal(commands().length, afterBuilds);
    assert.equal(f.attempts().length, before);
    assert.equal(app("install").status, 0);
  });
}

for (const offlineEnv of [false, true]) {
  test(`offline project redirects reject missing and stale stamps via ${offlineEnv ? "env" : "flag"}`, { timeout: 30_000 }, t => {
    const f = appFixture(t);
    const { app, commands } = f;
    assert.equal(app("install").status, 0);
    const args = offlineEnv ? [] : ["--offline"];
    // The original workspace is warmed; redirected workspaces may have either
    // no stamp or a stale stamp. Reject both forms before any SDK command runs.
    for (const redirectedStamp of [undefined, "stale"]) {
      if (redirectedStamp) f.write("alternate/node_modules/.legend-install-stamp", redirectedStamp);
      else fs.rmSync(path.join(f.repoRoot, "alternate/node_modules/.legend-install-stamp"), { force: true });
      for (const action of ["build", "build-release", "run", "start", "analyze"]) {
        for (const redirect of [["--project", "../alternate"], ["--project=../alternate"]]) {
          const refused = app(action, [...args, ...redirect], offlineEnv);
          assert.equal(refused.status, 1);
          assert.match(refused.stderr, /Offline mode does not support --project redirects/);
        }
      }
    }
    const afterSeparator = app("start", [...args, "--", "--project=../alternate"], offlineEnv);
    assert.equal(afterSeparator.status, 1);
    assert.match(afterSeparator.stderr, /Offline mode does not support --project redirects/);
    assert.equal(commands().length, 0);
    assert.equal(f.attempts().length, 1);
  });
}

test("live workspaces invalidate on package metadata, not new source files", t => {
  const f = fixture(t);
  f.write("project/package.json", { dependencies: { "@legendapp/spark": "0.0.1" }, workspaces: ["../packages/*"] });
  installSparkWorkspace(f.options, () => {});
  f.write("packages/local/src/new.ts", "new live source");
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => { throw new Error("must skip"); }), "skipped");
  f.write("packages/nested/package.json", { name: "nested", version: "2.0.0" });
  assert.throws(() => installSparkWorkspace({ ...f.options, offline: true }, () => {}), /dependencies changed/);
});

test("stamp includes the lock Bun writes during installation", t => {
  const f = fixture(t);
  fs.rmSync(path.join(f.project, "bun.lock"));
  installSparkWorkspace(f.options, () => f.write("project/bun.lock", { packages: {} }));
  assert.equal(installSparkWorkspace({ ...f.options, offline: true }, () => { throw new Error("must skip"); }), "skipped");
});

test("Bun links external workspaces live through a per-app project", t => {
  const f = fixture(t);
  f.write("project/package.json", { name: "shared", private: true, workspaces: ["../packages/*"], dependencies: { local: "workspace:*" } });
  f.write("packages/local/package.json", { name: "local", version: "1.0.0" });
  f.write("project/example/package.json", { name: "example", dependencies: { local: "workspace:*" } });
  const result = spawnSync(process.execPath, ["install", "--linker", "hoisted", "--ignore-scripts"], { cwd: f.project, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.lstatSync(path.join(f.project, "node_modules/local")).isSymbolicLink());
  f.write("packages/local/src/new.js", "module.exports = 42;");
  const resolved = spawnSync(process.execPath, ["-e", 'console.log(require("local/src/new.js"))'], { cwd: path.join(f.project, "example"), encoding: "utf8" });
  assert.equal(resolved.status, 0, resolved.stderr);
  assert.equal(resolved.stdout.trim(), "42");
  assert.equal(fs.existsSync(path.join(f.project, "example/node_modules")), false);
});

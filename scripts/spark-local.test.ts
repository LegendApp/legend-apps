import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "bun:test";
import { useLocalSpark } from "./spark-local";

test("installs the packed SDK with a rebased patch for every consumer, and leaves manifests intact on failure", () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "legend-spark-local-"));
  const root = path.join(temporary, "apps-repo");
  const spark = path.join(temporary, "legend-spark");
  const write = (file: string, content: string | object) => {
    const location = path.join(temporary, file);
    fs.mkdirSync(path.dirname(location), { recursive: true });
    fs.writeFileSync(location, typeof content === "string" ? content : `${JSON.stringify(content, null, 2)}\n`);
  };
  const readRoot = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
  const installed = () => readRoot("node_modules/@legendapp/spark/a.txt");
  const cache = process.env.BUN_INSTALL_CACHE_DIR;
  process.env.BUN_INSTALL_CACHE_DIR = path.join(temporary, "cache");
  try {
    // A stand-in checkout whose pack:local names the archive after its content.
    write("legend-spark/package.json", { name: "spark-workspace", scripts: { "pack:local": "bun pack.ts" } });
    write("legend-spark/pack.ts", `import fs from "node:fs";
import { spawnSync } from "node:child_process";
const archive = "spark-" + Bun.hash(fs.readFileSync("packages/desktop/a.txt")) + ".tgz";
fs.mkdirSync("artifacts/packages", { recursive: true });
if (spawnSync("tar", ["-czf", "artifacts/packages/" + archive, "-C", "packages", "-s", "/^desktop/package/", "desktop"]).status) process.exit(1);
fs.writeFileSync("artifacts/packages/manifest.json", JSON.stringify({ "@legendapp/spark": archive }));
`);
    write("legend-spark/packages/desktop/package.json", { name: "@legendapp/spark", version: "1.0.0" });
    write("legend-spark/packages/desktop/a.txt", "added\nhead\noriginal\ntail\nlocal only\n");
    write("apps-repo/package.json", {
      name: "apps-repo",
      scripts: { postinstall: "node postinstall.cjs" },
      workspaces: ["apps/*"],
      catalog: { "@legendapp/spark": "1.0.0" },
      dependencies: { "@legendapp/spark": "catalog:" },
      overrides: {},
      patchedDependencies: { "@legendapp/spark@1.0.0": "patches/@legendapp+spark@1.0.0.patch" },
    });
    write("apps-repo/apps/one/package.json", { name: "one", dependencies: { "@legendapp/spark": "catalog:" } });
    // Published context: the line after the change differs in the local source above.
    write("apps-repo/patches/@legendapp+spark@1.0.0.patch", "diff --git a/a.txt b/a.txt\n--- a/a.txt\n+++ b/a.txt\n@@ -1,4 +1,4 @@\n head\n-original\n+patched\n tail\n published only\n");
    write("apps-repo/bun.lock", { lockfileVersion: 1, workspaces: {}, packages: {} });
    // Lets a later step damage the installed patch the way a misplaced hunk would.
    write("apps-repo/postinstall.cjs", `const fs = require("node:fs");
const file = "node_modules/@legendapp/spark/a.txt";
if (fs.existsSync("damage")) { fs.rmSync(file); fs.writeFileSync(file, fs.readFileSync("damage")); }
`);
    const published = { "@legendapp/spark@1.0.0": "patches/@legendapp+spark@1.0.0.patch" };

    const first = useLocalSpark(spark, root);
    const manifest = JSON.parse(readRoot("package.json"));
    assert.equal(manifest.dependencies["@legendapp/spark"], `file:${first}`);
    assert.equal(manifest.overrides["@legendapp/spark"], `file:${first}`);
    assert.equal(manifest.catalog["@legendapp/spark"], "1.0.0");
    assert.deepEqual(manifest.patchedDependencies, { ...published, [`@legendapp/spark@${first}`]: "patches/spark-local.patch" });
    assert.equal(installed(), "added\nhead\npatched\ntail\nlocal only\n");
    assert.ok(!fs.existsSync(path.join(root, "apps/one/node_modules/@legendapp/spark")));

    // A newer pack replaces the earlier local one.
    write("legend-spark/packages/desktop/a.txt", "added\nadded again\nhead\noriginal\ntail\nlocal only\n");
    const second = useLocalSpark(spark, root);
    assert.notEqual(second, first);
    assert.equal(installed(), "added\nadded again\nhead\npatched\ntail\nlocal only\n");
    assert.deepEqual(JSON.parse(readRoot("package.json")).patchedDependencies, { ...published, [`@legendapp/spark@${second}`]: "patches/spark-local.patch" });

    const files = () => ["package.json", "bun.lock", "patches/spark-local.patch"].map(readRoot);
    const before = files();
    write("legend-spark/packages/desktop/a.txt", "changed upstream\n");
    assert.throws(() => useLocalSpark(spark, root), /does not apply to this Spark source\. Nothing changed/);
    assert.deepEqual(files(), before);

    // The intended line is unpatched, although a nearby block matches the hunk.
    write("legend-spark/packages/desktop/a.txt", "head\noriginal\ntail\n");
    write("apps-repo/damage", "head\noriginal\ntail\nhead\npatched\ntail\n");
    assert.throws(() => useLocalSpark(spark, root), /was not applied exactly[\s\S]*Restored/);
    assert.deepEqual(files(), before);
    fs.rmSync(path.join(root, "damage"));

    // The pack succeeds but the install cannot.
    write("legend-spark/packages/desktop/a.txt", "added\nhead\noriginal\ntail\n");
    write("apps-repo/apps/one/package.json", { name: "one", dependencies: { missing: "file:./absent.tgz" } });
    assert.throws(() => useLocalSpark(spark, root), /Restored package.json and bun.lock/);
    assert.deepEqual(files(), before);

    write("legend-spark/pack.ts", "process.exit(1);");
    assert.throws(() => useLocalSpark(spark, root), /Nothing changed/);
    write("legend-spark/packages/desktop/package.json", { name: "@legendapp/spark", version: "2.0.0" });
    assert.throws(() => useLocalSpark(spark, root), /supports 1\.0\.0/);
    assert.throws(() => useLocalSpark(temporary, root), /Not a legend-spark checkout/);
    assert.deepEqual(files(), before);
  } finally {
    if (cache === undefined) delete process.env.BUN_INSTALL_CACHE_DIR;
    else process.env.BUN_INSTALL_CACHE_DIR = cache;
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}, 60_000);

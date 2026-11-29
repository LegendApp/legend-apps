import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { assertRaTeXVendor, ratexVendorCurrent, ratexVendorPaths } from "./enrichedMarkdownRaTeX";

const MANIFEST = {
  tag: "v0.1.14",
  xcframework: { url: "https://example.com/ratex.zip", sha256: "aabbcc" },
  source: {
    url: "https://example.com/ratex-src.tgz",
    sha256: "ddeeff",
    prefix: "RaTeX-0.1.14",
    swiftSources: ["platforms/ios/Sources/Ratex/RaTeXEngine.swift", "platforms/ios/Sources/Ratex/RaTeXFontLoader.swift"],
    fontsDir: "platforms/ios/Sources/Ratex/Fonts",
    license: "LICENSE",
  },
};
const STAMP = `${MANIFEST.tag}|${MANIFEST.xcframework.sha256}|${MANIFEST.source.sha256}`;

function fixture(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "RaTeX's preflight-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const pkgRoot = path.join(root, "node_modules/react-native-enriched-markdown");
  const output = path.join(pkgRoot, "ios/vendor");
  const manifest = path.join(pkgRoot, "ratex-version.json");
  const vendorScript = path.join(pkgRoot, "vendor-ratex.mjs");

  fs.mkdirSync(pkgRoot, { recursive: true });
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ "enriched-markdown": { enableMath: true } }));
  fs.writeFileSync(manifest, JSON.stringify(MANIFEST));
  fs.writeFileSync(vendorScript, "");

  function writeAssets() {
    fs.mkdirSync(path.join(output, "RaTeX.xcframework/macos-arm64_x86_64"), { recursive: true });
    fs.writeFileSync(path.join(output, "RaTeX.xcframework/Info.plist"), "");
    fs.mkdirSync(path.join(output, "Fonts"), { recursive: true });
    for (const rel of MANIFEST.source.swiftSources) {
      fs.writeFileSync(path.join(output, path.basename(rel)), "");
    }
    fs.writeFileSync(path.join(output, ".stamp"), STAMP + "\n");
  }

  return { root, pkgRoot, output, manifest, vendorScript, writeAssets };
}

test("ratexVendorPaths: returns null when math is disabled", t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, "package.json"), JSON.stringify({ "enriched-markdown": { enableMath: false } }));
  assert.equal(ratexVendorPaths(f.root), null);
});

test("ratexVendorPaths: returns null when package is not installed", t => {
  const f = fixture(t);
  fs.rmSync(f.pkgRoot, { recursive: true, force: true });
  assert.equal(ratexVendorPaths(f.root), null);
});

test("ratexVendorCurrent: returns false when Info.plist is missing", t => {
  const f = fixture(t);
  assert.equal(ratexVendorCurrent(f.manifest, f.output), false);
});

test("ratexVendorCurrent: returns false when stamp is missing", t => {
  const f = fixture(t);
  f.writeAssets();
  fs.rmSync(path.join(f.output, ".stamp"), { force: true });
  assert.equal(ratexVendorCurrent(f.manifest, f.output), false);
});

test("ratexVendorCurrent: returns false when stamp key mismatches", t => {
  const f = fixture(t);
  f.writeAssets();
  fs.writeFileSync(path.join(f.output, ".stamp"), "wrong-stamp\n");
  assert.equal(ratexVendorCurrent(f.manifest, f.output), false);
});

test("ratexVendorCurrent: returns false when a swift source is missing", t => {
  const f = fixture(t);
  f.writeAssets();
  fs.rmSync(path.join(f.output, "RaTeXEngine.swift"), { force: true });
  assert.equal(ratexVendorCurrent(f.manifest, f.output), false);
});

test("ratexVendorCurrent: returns false when macos-arm64_x86_64 slice is absent", t => {
  const f = fixture(t);
  f.writeAssets();
  fs.rmSync(path.join(f.output, "RaTeX.xcframework/macos-arm64_x86_64"), { recursive: true, force: true });
  assert.equal(ratexVendorCurrent(f.manifest, f.output), false);
});

test("ratexVendorCurrent: returns true when all assets and stamp are present", t => {
  const f = fixture(t);
  f.writeAssets();
  assert.equal(ratexVendorCurrent(f.manifest, f.output), true);
});

test("assertRaTeXVendor: warm path skips vendor script when assets are current", t => {
  const f = fixture(t);
  f.writeAssets();
  assert.doesNotThrow(() => assertRaTeXVendor(f.root, false));
});

test("assertRaTeXVendor: offline + missing slice gives a forced recovery command", t => {
  const f = fixture(t);
  f.writeAssets();
  fs.rmSync(path.join(f.output, "RaTeX.xcframework/macos-arm64_x86_64"), { recursive: true });
  assert.throws(
    () => assertRaTeXVendor(f.root, true),
    (err: Error) => {
      assert.equal(err.constructor.name, "SparkInstallError");
      const command = err.message.split("Reconnect and run: ")[1];
      assert.ok(command);
      fs.writeFileSync(f.vendorScript, "console.log(JSON.stringify(process.argv.slice(2)));");
      assert.deepEqual(JSON.parse(execSync(command, { encoding: "utf8" })), [
        "--force", "--manifest", f.manifest, "--output", f.output,
      ]);
      return true;
    },
  );
});

test("assertRaTeXVendor: math disabled skips check entirely", t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, "package.json"), JSON.stringify({ "enriched-markdown": { enableMath: false } }));
  // No assets, no vendor script — should still not throw.
  assert.doesNotThrow(() => assertRaTeXVendor(f.root, false));
});

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { assertNoIsolatedInstallLinks, assertReleaseHermes } from "./macosReleaseValidation";

function tempDir(t: TestContext) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "release-validation-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("packages linked into an old isolated install's node_modules/.bun stop a release", (t) => {
  const root = tempDir(t);
  for (const dir of ["shell", "apps/markdown/node_modules/@legendapp", "packages/theme/node_modules", "node_modules/.bun/@legendapp+state@3.0.0-beta.47/node_modules/@legendapp/state"]) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
  }
  fs.symlinkSync("../../theme", path.join(root, "packages/theme/node_modules/workspace-link"));
  assertNoIsolatedInstallLinks(root);

  fs.symlinkSync("../../../../node_modules/.bun/@legendapp+state@3.0.0-beta.47/node_modules/@legendapp/state", path.join(root, "apps/markdown/node_modules/@legendapp/state"));
  assert.throws(() => assertNoIsolatedInstallLinks(root), /1 packages link into node_modules\/\.bun.*apps\/markdown\/node_modules\/@legendapp\/state/);
});

test("a Release app with the debug Hermes VM stops a release", (t) => {
  const app = tempDir(t);
  const framework = path.join(app, "Contents/Frameworks/hermesvm.framework");
  fs.mkdirSync(framework, { recursive: true });
  fs.writeFileSync(path.join(framework, "hermesvm"), "release vm");
  assertReleaseHermes(app);

  fs.writeFileSync(path.join(framework, "hermesvm"), "vm with Debugger.enable");
  assert.throws(() => assertReleaseHermes(app), /debug Hermes VM/);
});

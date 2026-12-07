/** @jest-environment node */
import { execFileSync } from "node:child_process";
import path from "node:path";

// Compiles the installed native sidebar, so a Spark upgrade or patch edit that moves rows on click fails here.
(process.platform === "darwin" ? test : test.skip)("clicking and updating the native sidebar never moves its rows", () => {
  // A moved row exits non-zero, and the error carries the harness's FAIL lines.
  execFileSync("bash", [path.join(__dirname, "../../tests/sidebar-native/run.sh")], { stdio: "pipe" });
}, 120_000);

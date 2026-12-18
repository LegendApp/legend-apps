# Legend Markdown size audit

The macOS arm64 Release app shrank from **27.40 MB to 24.80 MB** in a controlled test. The local ZIP shrank from **14.11 MB to 12.71 MB**. Markdown now uses the smaller icon. The search saving requires a Spark release containing commit `53d1881f` and a native rebuild.

| Measurement | Original | Optimized | Saved |
| --- | ---: | ---: | ---: |
| Native executable with fff | 17,189,712 | 15,395,776 | 1,793,936 |
| Icon catalog and ICNS | 3,408,535 | 2,603,897 | 804,638 |
| **App bytes** | **27,402,983** | **24,804,409** | **2,598,574 (9.5%)** |
| **ZIP bytes** | **14,108,403** | **12,709,196** | **1,399,207 (9.9%)** |

## What changed

### Search

Spark already builds the same fff revision with Cargo's `opt-level=z` and upstream fat LTO as of `53d1881f`. That change landed after Spark 0.0.10. Markdown's pinned 0.0.9 contains the older archive. Adopt a published SDK containing that commit, refresh the native dependencies and rebuild. No new library or search API is needed.

I replayed the original Release link with the installed archive and with the optimized Spark archive, keeping the React Native bridge and other inputs fixed. The two C headers matched byte for byte. Both copies were stripped and ad hoc signed the same way. The original link map attributed 5.53 MB to the search archive and 0.21 MB to its bridge. The executable delta above measures the saving from the archive alone. A full SDK upgrade can also change unrelated files.

### Icon

The [icon plugin](../../../scripts/lib/macosAppIcon.cjs) uses Markdown's existing [512-pixel artwork](../macos/legendapp-shell-macos/Assets.xcassets/AppIcon.appiconset/Contents.json) at double scale on Icon Composer's 1024-point canvas. Other apps retain their existing inputs. The 256-pixel fallback preview preserved the letter size and rounded corners. At the largest sizes the texture may appear softer. The classic catalog saved another 0.20 MB in the experiment but risked square corners with this opaque artwork.

### Compatibility

In an isolated macOS test copy, [Search All Files](../src/MarkdownSearchAllFiles.tsx) found a match after an accented character, opened the correct document and highlighted the matching word. The app rendered a display equation and a Mermaid flowchart side by side. The packaged JavaScript, math fonts and rendering libraries were unchanged. This was a functional check on a small workspace. Large-workspace latency and other macOS versions remain unmeasured.

## Original build

Measured December 17, 2026 at 22:09 Pacific, version 0.0.1 (1000.0.1), Spark 0.0.9. This is the existing ad hoc signed build from before commit `3b33983c`. The ZIP is a local compression comparison. A signed, notarized distribution with the updater can differ.

| Component | Bytes in app | Share |
| --- | ---: | ---: |
| Native executable | 17,189,712 | 62.7% |
| Hermes bytecode | 3,966,348 | 14.5% |
| Compiled icon catalog and ICNS | 3,408,535 | 12.4% |
| Hermes framework | 2,224,204 | 8.1% |
| Math fonts | 514,953 | 1.9% |
| Other resources, metadata and signature files | 99,231 | 0.4% |
| **Total** | **27,402,983** | **100%** |

The icon files occupy 3.35 MB of the ZIP, about **24% of the download**. The entire JavaScript bundle compresses to 2.11 MB. No regular files had duplicate contents. The 11.14 MB source map sits beside the app and is excluded. The executable is already single-architecture and stripped. The link uses size optimization, dead stripping and ThinLTO.

## Bytecode experiments

Recompiling the original Metro output with Hermes 96 and the release flags reproduced the packaged bytecode byte for byte. Each row changes one input relative to that baseline. The alternatives were compiled for size only. Savings overlap.

| Experiment | Bytecode bytes | Bytes saved | Trade-off |
| --- | ---: | ---: | --- |
| Release baseline | 3,966,348 | 0 | Full feature set |
| Replace Pele with an empty module | 2,966,784 | 999,564 | Measurement only, breaks diagrams |
| Pele core with six diagram types | 3,363,624 | 602,724 | Keeps flowchart, sequence, state, class, ER and pie |
| Pele core with all 33 types | 3,929,372 | 36,976 | Adds bundling complexity |
| Terser compression and mangling before Hermes | 3,865,912 | 100,436 | Requires source map and runtime checks |
| Strip Hermes function names | 3,911,516 | 54,832 | Less useful stack traces |

## Measurement notes

- Count regular file lengths under `shell/.legend/spark/markdown-release/.spark/products/macos-arm64/release/Legend Markdown.app`, skipping symlinks. MB means 1,000,000 bytes. A symlink-preserving `zip -qry` of the app alone produced 14,108,403 bytes.
- Replay the recorded Release link with a separate output, LTO cache and link map. The relinked machine-code section matched the original by SHA-256. Sum live symbol sizes by archive, excluding zero-fill sections. Attribution is approximate because of shared symbols, link-time optimization, alignment and metadata. Compare actual linked outputs to establish savings.
- Inspect the asset catalog with `xcrun assetutil --info`. Compare the combined catalog and ICNS sizes from `actool`, then compare their Deflate sizes.
- Use the adjacent Hermes source map to find large dependencies. For the Pele experiments, replace only the body of its Metro module with the selected esbuild and Babel output before recompiling. Recheck all candidates in the real app before shipping.

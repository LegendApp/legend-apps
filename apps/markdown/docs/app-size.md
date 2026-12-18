# Legend Markdown size audit

The macOS arm64 Release app measured **27.40 MB**. A local ZIP measured **14.11 MB**. The best immediate saving is **1.00 MB** from icon packaging, subject to a visual check. The largest engineering opportunity is the native search library. Keep math and diagram support unless a smaller download justifies changing what users can open offline.

## What ships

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

## Recommended order

### 1. Compare the classic icon in Finder and the Dock

The [icon plugin](../../../scripts/lib/macosAppIcon.cjs) wraps opaque artwork in an Icon Composer project. The compiled catalog contains two 1024 × 1024 icon renditions totaling 2.08 MB and an 0.82 MB artwork layer. Xcode generates these for different roles, so deleting individual catalog entries would be fragile.

I compiled the generated icon and the [existing app icon set](../macos/legendapp-shell-macos/Assets.xcassets/AppIcon.appiconset/Contents.json) separately with Xcode 27.2, targeting macOS 14. The control matched the app's file sizes.

| Icon input | Assets.car | AppIcon.icns | Combined |
| --- | ---: | ---: | ---: |
| Icon Composer | 3,320,488 | 88,047 | 3,408,535 |
| Classic app icon set | 2,287,000 | 116,786 | 2,403,786 |

**Saving of 1,004,749 bytes**, about 0.99 MB after compression. This would put the app near **26.40 MB** with everything else held constant. Make the choice specific to Markdown. Check the mask, corners, padding, and light, dark and tinted appearances on macOS 14 and current macOS. If the classic icon loses too much, simplify the layered artwork and measure the compiled output again.

### 2. Build a smaller search library while keeping Search All Files

The link map attributes **5.53 MB** to the Rust search library `libfff_c.a` and **0.21 MB** to its React Native bridge. Together they account for about 21% of the app. These bytes are already included in the executable. Only a fraction may be removable.

[Search All Files](../src/MarkdownSearchAllFiles.tsx) opens an index, waits for readiness, calls literal `multiGrep`, cancels searches and closes the index. Spark's general bridge also references fuzzy matching, directory search, regex search and other APIs. About 0.96 MB of linked symbols contain the fuzzy matcher's name, `neo_frizbee`. Shared code and internal calls can keep those symbols live.

1. Rebuild the pinned Spark search library with Cargo size profiles `s` and `z`, comparing each against the current release profile. Keep the API unchanged. Measure the final executable and ZIP along with indexing time and query latency.
2. If more savings are needed, prototype a narrower native interface and gate unused Rust search paths at compile time. Changing the JavaScript imports alone leaves those native references in place.
3. Verify ignore rules, file changes, Unicode byte offsets, cancellation, paging, and jumping to the correct match across multiple folders. Compare large workspaces before adopting a smaller build.

### 3. Preserve document compatibility

- **Math** accounts for 2.59 MB of linked RaTeX symbols plus 0.51 MB of fonts. Try a size-optimized Rust build first. The [workspace math setting](../../../package.json) affects other apps too. Disabling math would need an app-specific build and a fallback for inline and display equations. The 3.11 MB footprint is an attribution, not a measured saving.
- **Mermaid** accounts for about 1.00 MB of bytecode. The [renderer](../../../packages/markdown-block-editor/src/MarkdownMermaid.tsx) imports Pele's full package. Registering all 33 diagram types individually saved only 37 KB. Restricting types saved more but would break existing documents. Keep the full set.
- **Expo** merits a smaller follow-up. Spark's selection report conservatively includes Expo FileSystem (0.19 MB of linked symbols), Font, KeepAwake and others. Check transitive native requirements before excluding any. Expo Modules Core itself accounts for about 0.97 MB and can remain necessary even after trimming individual modules.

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

# Legend List workspace snapshot

All apps resolve `@legendapp/list` here through the root Bun catalog and override.
The source is LegendApp/legend-list branch `synchronous-on-sparse-layout-63`,
commit `aef3a12d7ddc4c0714937c0ea6f4b992c7e4465b`.

To refresh, run `bun run build` in Legend List and copy the JavaScript,
declarations, license and package manifest from `dist`. Keep the package private
and match the root catalog to the snapshot version. Preserve the hidden-tab
fix from legend-apps commit `2039e39b` until upstream includes it. In both native
bundles, ignore container measurements with zero width and height in
`updateItemSizesBatch` so hidden editors keep their last layout.

The sibling `legend-list-synchronous-scroll` package contains the macOS adapter
from `packages/synchronous-scroll` at commit
`3359b7d9506f76bf0ebf26c3970acc99d4ab8780`. Keep its source, macOS
files, license and codegen metadata in sync. The local manifest and podspec
only target macOS. Markdown opts in on its document list.

After refreshing, run `bun install`, `bun markdown pods macos` and
`bun markdown run macos` from the workspace root.

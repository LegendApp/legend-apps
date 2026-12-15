# Legend List workspace snapshot

All apps resolve `@legendapp/list` here through the root Bun catalog and override.
The source is LegendApp/legend-list branch `synchronous-on-sparse-layout-63`,
commit `f1649ce0935f5522659e0ae3bee390c6eb4f5426`.

To refresh, run `bun run build` in Legend List and copy the JavaScript,
declarations, license and package manifest from `dist`. Keep the package private
and match the root catalog to the snapshot version. Preserve the hidden-tab
fix from legend-apps commit `2039e39b` until upstream includes it. In both native
bundles, ignore container measurements with zero width and height in
`updateItemSizesBatch` so hidden editors keep their last layout.

The sibling `legend-list-synchronous-scroll` package contains the macOS adapter
from `packages/synchronous-scroll` at commit
`147c4af36a00a25cf4b54478e5d025d9802d9763`. Keep its source, macOS
files, license and codegen metadata in sync. The local manifest and podspec
only target macOS. Markdown opts in on its document list.

After refreshing, run `bun install`, `bun markdown pods macos` and
`bun markdown run macos` from the workspace root.

# Legend List workspace snapshot

All apps resolve `@legendapp/list` here through the root Bun catalog and override.
The source is LegendApp/legend-list branch `synchronous-on-sparse-layout-63`,
commit `005fa3f192b7684fc5e377013b9134bccd7ddabc`.

To refresh, run `bun run build` in Legend List and copy the JavaScript,
declarations, license and package manifest from `dist`. Keep the package private
and match the root catalog to the snapshot version. Preserve the hidden-tab
fix from legend-apps commit `2039e39b` until upstream includes it. In both native
bundles, ignore container measurements with zero width and height in
`updateItemSizesBatch` so hidden editors keep their last layout.

The sibling `legend-list-synchronous-scroll` package contains the macOS adapter
from `packages/synchronous-scroll` at the same commit, plus the scrollbar flush changes
from `6792dfcd`, `47e42ef4`, and `2b01417ba929fd5ec7a622b41eb233ce1e2162fb`.
Keep the original scroll-view lookup until the JavaScript snapshot also
includes the native wrapper change from `1276d741`. Keep source, macOS files, license and
codegen metadata in sync. The local manifest and podspec
only target macOS. Markdown opts in on its document list.

After refreshing, run `bun install`, `bun markdown pods macos` and
`bun markdown run macos` from the workspace root.

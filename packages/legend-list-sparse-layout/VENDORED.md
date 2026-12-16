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

Both native bundles also include the macOS overscan change from
`106bf37b4a514bcd570a6db758d3d11c6c6f068b`. Keep it when refreshing from
an older base so large jumps restore the buffer on landing or cancellation.

The sibling `legend-list-synchronous-scroll` package contains the macOS adapter
from `packages/synchronous-scroll` at commit
`3450e3d06af326988ea221343fdce5b7b133dbe3`. Keep its source, macOS
files, license and codegen metadata in sync. The local manifest and podspec
only target macOS. Markdown opts in on its document list.

After refreshing, run `bun install`, `bun markdown pods macos` and
`bun markdown run macos` from the workspace root.

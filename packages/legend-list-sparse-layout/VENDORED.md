# Legend List workspace snapshot

All apps resolve `@legendapp/list` here through the root Bun catalog and override.
Both snapshots come from LegendApp/legend-list branch `synchronous-on-sparse-layout-63`.

- The JavaScript bundle and declarations use `cc39b5d340ca4f5477300902c96d7e929c4c6435`.
- The sibling `legend-list-synchronous-scroll` macOS adapter uses `b0bc5bf34017d8a256db01e75ccac69ec1649b8d`
  for native wheel scheduling and gesture cancellation.

To refresh, run `bun run build` in Legend List and copy the JavaScript,
declarations, license and package manifest from `dist`. Keep the package private
and match the root catalog to the snapshot version. Upstream now handles
hidden-tab measurements, so the built bundles need no local edits.

Copy `src`, `macos` and the license from `packages/synchronous-scroll` at the
same commit. Keep the local manifest and podspec scoped to macOS and check
that the codegen metadata matches. Markdown opts in on its document list.
The controller lives inside the scroll view, so refresh both packages together.

After refreshing, run `bun install`, `bun markdown pods macos` and
`bun markdown run macos` from the workspace root.

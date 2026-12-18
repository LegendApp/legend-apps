# Legend List workspace snapshot

All apps resolve `@legendapp/list` here through the root Bun catalog and override.
Both snapshots come from LegendApp/legend-list branch `synchronous-on-sparse-layout-63`.

The JavaScript, declarations and macOS adapter are based on `1db0c83c4c36887aa4748eb217396acb159943dd`.
The macOS adapter also follows the bottom during row measurement after a
scrollbar drag. Preserve this local fix on refresh until the upstream adapter
passes [ScrollbarEnd.mm](../legend-list-synchronous-scroll/tests/ScrollbarEnd.mm).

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

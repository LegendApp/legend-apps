# Legend Markdown

Legend Markdown is a local-first block Markdown editor for macOS. It combines rendered inactive blocks with direct editing, native document behavior, configurable formatting tools, and persistent appearance and hotkey settings.

## Current scope

- create untitled documents and open `.md`, `.markdown`, `.mdown`, `.mkd`, and `.mdx` files
- search saved Markdown content across the window’s folders with Cmd+Shift+F, then choose a matching line with the arrow keys and Return
- save, Save As, and optionally autosave file-backed documents
- prompt before discarding unsaved work when opening, creating, closing, or quitting
- reopen the editor windows, tabs and panes from the previous session
- keep recent documents and reload a clean file after an external change
- edit Markdown as blocks with undo/redo and keyboard navigation
- format headings, emphasis, links, lists, quotes, code, dividers, and other supported block types through native menus and toolbars
- place the formatting toolbar above selections, at the top, at the bottom, or hide it
- customize toolbar contents and order
- customize display and layout themes, font family, font size, line height, content width, and document density
- customize editor hotkeys and load user-provided theme files

The app currently supports macOS and one document window at a time. It edits the Markdown document directly rather than exposing a separate raw-source mode.

## Search All Files

Search All Files appears under Edit → Find when the installed SDK exports `@legendapp/spark/fff`. The published Spark 0.0.8 predates this export. For local development, use [the local Spark SDK workflow](../../README.md#local-spark-sdk) with Legend Spark commit `360615f3` or later. Run `bun run build:native` in Spark’s `packages/fff` before packing the SDK, then run `bun run markdown pods macos` and rebuild Markdown. Keep local SDK pins out of commits.

Search uses the folders added to this window and shows up to 50 matching lines. Unsaved changes are excluded. Cmd+F still searches the active document and Cmd+O searches filenames.

## Run

From the repository root:

```sh
bun run markdown start macos
bun run markdown run macos
```

Open an existing development build without rebuilding:

```sh
bun run markdown open macos
```

The Markdown Metro server uses port `19092` by default.

## Validate

Run the editor's non-runtime suites and native parser checks with:

```sh
bun run test:markdown-editing
bun run markdown verify macos
bun run typecheck
```

The full runtime matrix is separate because it drives the macOS app:

```sh
bun run test:markdown-editing:all
```

Focused E2E scenarios are available for UI, selection, soft wrapping, code blocks, navigation, edit navigation, and theme reflow; see the `test:markdown-e2e:*` scripts in the root `package.json`.

## Key files

- `app.manifest.ts` declares the Markdown document types, macOS native modules, and release metadata.
- `src/App.tsx` owns startup, native menus, recents, and document-window orchestration.
- `src/MarkdownEditorWindow.tsx` owns the active session, file watching, editor surface, and toolbar placement.
- `src/useMarkdownDocumentSession.ts` and `src/useMarkdownDocumentEvents.ts` own save, transition, close, and quit behavior.
- `src/settings/` and `src/markdownSettings.ts` define editor, appearance, toolbar, and hotkey preferences.
- `packages/markdown-document/` contains the reusable document model and React surface.

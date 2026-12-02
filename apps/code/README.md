# Legend Code

Legend Code is a single-file text editor prototype for macOS. It opens UTF-8 text files of any extension, including dotfiles and extensionless files, with native parsing, incremental syntax highlighting, and a virtualized line list. Recognized formats use the shared syntax language detection; unknown formats are plain text. Edits are not saved yet.

## Current scope

- open text files from Finder, the native Open dialog, launch arguments, or recent documents
- parse and tokenize source through `@legend-apps/syntax-parser`
- render only the visible line range and continue tokenizing in the background
- reload the open file after external file-system changes
- show progress for large-file loading and background highlighting
- customize the source font, font size, syntax theme, and syntax-highlighting toggle

Edits currently live in memory; the app does not modify source files. Its manifest supports macOS only.

## Run

From the repository root:

```sh
bun run code start macos
bun run code run macos
```

Open an existing development build without rebuilding:

```sh
bun run code open macos
```

The Code Metro server uses port `19094` by default.

## Validate

```sh
bun run typecheck
bun run code verify macos
```

Run `bun run test:code --runInBand` and `bun run test:source-editor`. Changes to shared parsing or native input should also run `bun run test:source-editor:native`.

## Key files

- `app.manifest.ts` declares the macOS identity, text document type, native modules, and release metadata.
- `src/App.tsx` owns document-app startup, menus, recents, and window orchestration.
- `src/CodeViewerWindow.tsx` owns file loading, watching, incremental highlighting, and virtualized rendering.
- `src/codeSettings.ts` and `src/SettingsWindow.tsx` define persisted appearance settings.
## Grammar highlighting in macOS development

On macOS, `run`, `build --dev`, `start`, and `open` use the Code Debug
workspace at `shell/.legend/spark/code-dev-grammars`. The Debug build includes
vendored Tree-sitter grammars because ad hoc signing cannot satisfy the
signing-team check for downloaded grammar libraries.

Run `bun run code run macos` to prepare CocoaPods, build, and launch Code.
Use `--offline` once the native inputs are prepared. A Metro reload cannot add
parsers to an existing binary.

Before switching between Code builds, quit the running Code app with Command-Q
and wait for its process to exit. The builds share a bundle identifier, and an
existing instance can receive the new launch. Stop the old Metro server or
choose a different port when changing Debug workspaces. After launching, get
the new Code PID from Activity Monitor and check its executable path:

```sh
app="$(bun run code open macos --print)"
exe="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
test "$(/bin/ps -ww -p "$pid" -o comm=)" = "$app/Contents/MacOS/$exe"
```

Set `pid` to the new PID before running the check. Exit status zero confirms the
path. To print the Release app path, use
`bun run code open macos --mode Release --print`.

The vendored set covers JavaScript/JSX, TypeScript/TSX, JSON, CSS, Python, YAML,
Markdown block and inline syntax, and MDX. Markdown can highlight fences whose
parsers are available, including JavaScript. Other languages use the standard
signed download path. Release builds always use the download path.
See the [grammar catalog and installer notes](../../grammars/README.md).

Tree-sitter owns a separate serial-worker document mirror. Prefix colors arrive
before the full parse; full parses use cooperative slices without blocking the
input thread or abandoning progress on each keystroke. Themes reuse captured
tokens. See `packages/syntax-parser/TREE_SITTER_INTEGRATION_PLAN.md` for validation
and remaining limitations.

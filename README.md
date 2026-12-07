# Legend Apps

Legend Apps is a collection of focused, local-first apps for working with code,
documents, and media. The apps are designed around files you control, native
platform behavior, and responsive handling of large libraries and documents.

See the [Legend Apps design system](packages/design-system/README.md) for shared
controls, interaction patterns, and examples from the apps.

## Apps

### App-specific Babel plugins

The shell owns the shared Babel presets and plugins. An app can add plugins with
`apps/<app>/babel.config.cjs`, exporting `{ plugins: [...] }` or a function taking
the Babel `api` and returning that object. Only the app selected by `LEGEND_APP`
is loaded. App plugins are appended after the shared plugins, in declared order.
Resolve plugin dependencies from the app config so they belong to that app:

```js
module.exports = {
  plugins: [require.resolve("some-babel-plugin")],
};
```

For environment-dependent configuration, use `api.cache.using(() => value)` in
the app's factory. App configs may add plugins only; shared presets remain under
shell ownership. Restart Metro after changing an app config; its contents are
included in Metro's cache version. See `apps/slides/babel.config.cjs` for an example.
Run the configuration checks with `node --test shell/tests/babel-config.test.cjs`.

### [Legend Diff](apps/diff/README.md)

Legend Diff is a native macOS viewer for reviewing changes across repositories,
files, patches, GitHub pull requests, and commits. It can:

- compare a Git working tree, branches, tags, commits, or other refs
- compare two files or open existing `.diff` and `.patch` files
- load GitHub pull request and commit URLs
- browse changed files, search across a diff, and switch between unified and
  block-oriented views
- detect merge conflicts, choose ours, theirs, or both for each conflict, and
  save the resolved file

Files, folders, and URLs can be opened through dialogs, drag and drop, paste,
launch arguments, or the optional `ldiff` command-line helper. Appearance,
syntax highlighting, context, and window restoration are configurable. Legend
Diff requires macOS 14 or later. Local repository comparisons require Git.

### [Legend Git](apps/git/README.md)

Legend Git is an empty native macOS app shell with a repository sidebar,
window toolbar, and system folder chooser. Git features are planned.

### [Legend Markdown](apps/markdown/README.md) ![Pre-release][pre-release-badge]

Legend Markdown is a local-first block Markdown editor for macOS. It edits the
Markdown file directly while presenting inactive blocks as rendered content and
turning the active block into an editor.

It supports new and existing Markdown documents, Save and Save As, optional
autosave, recent documents, external file changes, undo and redo, keyboard
navigation, and native formatting menus and toolbars. Themes, typography,
content width, document density, toolbar placement, toolbar contents, and
hotkeys are customizable. The current app supports one document window at a
time and does not expose a separate raw-source mode.

### [Legend Music](apps/music/README.md) ![Pre-release][pre-release-badge]

Legend Music is a local music player built around folders and audio files you
own. It scans one or more library folders, reads track metadata and artwork, and
lets you browse by library, album, artist, or playlist.

Playback includes a persistent queue, next and previous controls, shuffle,
repeat, volume, seeking, media keys, and configurable global hotkeys. Local
`.m3u` playlists can be created, edited, imported, and exported. The macOS app
also supports drag and drop, a configurable now-playing overlay, multiple
utility windows, themes, and customizable playback controls. iOS and Android
development targets exist, but the full experience is currently macOS-first.

### [Legend Code](apps/code/README.md) ![Pre-release][pre-release-badge] ![Demo App][demo-app-badge]

Legend Code is a read-only TypeScript and TSX viewer for macOS. It uses native
parsing, incremental syntax highlighting, and virtualized rendering to keep
large source files responsive.

Files can be opened from Finder, the native Open dialog, launch arguments, or
recent documents. The viewer reloads files after external changes and provides
font, size, syntax-theme, and highlighting settings. Legend Code intentionally
does not modify source files.

### Legend Chat History ![Demo App][demo-app-badge]

Legend Chat History is a macOS demo for browsing recent local Codex and Claude
transcripts. It discovers sessions on the Mac, groups them by provider, and
renders the selected conversation in a virtualized transcript view.

The composer is an interaction and performance demo: it streams a simulated
response in memory, sends nothing to a model, and does not persist the generated
messages.

## Availability

Legend Diff is currently packaged for Apple silicon and Intel Macs through the
repository's [GitHub Releases](https://github.com/LegendApp/legend-apps/releases).
The repository is private, so public downloads are not yet available. Other app
statuses are marked above.

## For developers and contributors

This repository is a Bun workspace built around React Native and a reusable
JavaScript shell under `shell/`. Spark owns the macOS native host and standard
desktop capabilities; iOS and Android use the mobile shell. Each app supplies its JavaScript entrypoint,
identity, supported platforms, native-module graph, and release metadata through
`apps/<app>/app.manifest.ts`.

### Developer baseline and integration apps

- **[Legend Hello World](apps/hello-world/README.md)** is a minimal macOS app
  using the Spark host, with no app-specific native modules. Run it with
  `bun run hello-world start macos` and `bun run hello-world run macos` in
  separate terminals.
- **Legend Test Kitchen Sink** is the integration harness for shared packages
  across macOS, iOS, and Android.

### Requirements

- [Bun](https://bun.sh/) for workspace installation, scripts, and tests
- Xcode and CocoaPods for macOS and iOS native builds
- Android Studio and an Android SDK for Android builds

Install workspace dependencies from the repository root:

```sh
bun install
```

### Run an app

All app commands use the same shape:

```sh
bun run <app> <action> [platform] [options]
```

The platform defaults to `macos`. For example, start Music's Metro server and
run its macOS app from separate terminals:

```sh
bun run music start macos
bun run music run macos
```

Common actions:

| Action | Purpose |
| --- | --- |
| `start` | Start Metro for macOS or the Expo dev server for iOS and Android |
| `run` | Prepare native configuration, build, and launch a development app |
| `open` | Open an already-built macOS development app |
| `verify` | Verify generated configuration, identity, and native package linking |
| `pods` | Refresh the Spark macOS debug build, or install iOS CocoaPods |
| `prebuild` | Generate the Expo iOS or Android native project |
| `build` | Create a release build; add `--dev` for a macOS debug build |
| `package` | Package, sign, notarize, and generate appcasts for a macOS release |
| `githubrelease` | Publish an already-packaged macOS build as a GitHub release |

Only use actions and platforms supported by the selected app. Running
`bun run <app>` without an action prints the complete command help. Dedicated
Metro ports in `scripts/lib/apps.ts` allow multiple app servers to run without
colliding.

On macOS, `run` and `start` reuse a healthy Metro server for the same app and
port. `run` opens the development app against that server; its original terminal
keeps ownership of Metro. A server for another project requires a different `--port`.

Most macOS Debug commands use one root Bun install and one shared native host at
`shell/.legend/spark/debug-host`, with one Podfile and Pods set. The root
`package.json` defines its dependencies; `bun install` applies the repository and
Spark patches there. Debug links every native module from that install. Native
source, SDK or dependency changes rebuild the host; JS and window-profile changes
reuse it.

Each shared-host app gets an APFS-cloned bundle with its normal bundle ID, display name,
storage namespace and window lifecycle policy, including Music's dark glass
chrome. These bundles share compiled native code and are signed locally.
Plain Expo Metro serves each shared-host app from its `<app>-shared-debug` workspace, avoiding
Spark's per-app development-build fingerprint gate. Generated workspaces have no
dependency installs. [Code Debug](apps/code/README.md#grammar-highlighting-in-macos-development) uses its own workspace and native build. Release builds retain per-app native pruning and workspaces.

When an app manifest or native package link changes, refresh CocoaPods before
rebuilding macOS:

```sh
bun run <app> pods macos
```

For iOS or Android, generate the native project before the first run when it is
not already present:

```sh
bun run music prebuild ios
bun run music run ios
```

### Validate changes

The baseline repository checks are:

```sh
bun run typecheck
bun run verify:all
bun run verify:react-compiler
```

Focused suites cover the main app and package workflows:

```sh
bun run test:music --runInBand
bun run test:diff:fast
bun run test:markdown-editing
```

Runtime E2E scripts are separate because they build or control apps:

```sh
bun run test:diff-e2e
bun run test:markdown-e2e
```

### Workspace layout

- `apps/` contains app manifests, package metadata, UI, state, and app-specific
  tests.
- `packages/` contains shared TypeScript libraries and React Native native
  modules.
- `shell/` contains the shared JavaScript entrypoint and mobile native host.
  Spark generates macOS Debug consumers under `shell/.legend/spark/<app>-shared-debug`
  for shared-host apps. Code Debug uses `code-dev-grammars` and Release uses
  `<app>-release`. These workspaces use root `node_modules`.
- `scripts/` contains app selection, configuration generation, verification,
  build, package, and release tooling.
- `patches/` contains Bun `patchedDependencies` applied during installation.
- `themes/` contains shared display, syntax, and document themes.
- `updates/` contains architecture-specific Sparkle feeds for macOS releases.

Generated per-app native workspaces and configuration live under
`shell/.legend/` and are build output rather than app source.

The committed Spark catalog and lockfile select the published npm SDK. Native
workspace preparation reads that installed SDK and does not need a sibling
`legend-spark` checkout. Update the root catalog pin and lockfile together when
upgrading Spark.

To try local Spark JavaScript or TypeScript in a macOS Debug app, stop its Metro
server and start it with a Spark checkout:

```sh
LEGEND_SPARK_LOCAL=/path/to/legend-spark bun music run macos
```

Metro watches the checkout's packages. Restart Metro without the variable to
return to published source. Bun installs, the Spark CLI, native autolinking,
and the Debug host continue using the pinned SDK and release prebuilds.
Changes to native modules, codegen specs, or native dependencies need a matching
SDK and a native rebuild. CI, release, distribution, and push checks require
`LEGEND_SPARK_LOCAL` to be unset.

#### Local Spark SDK

To build against a Spark checkout, including native changes, pack and install it:

```sh
bun run spark:local                       # ../legend-spark
bun run spark:local /path/to/legend-spark
bun run code run macos                    # rebuild and launch Legend Code
```

Run it while this checkout is idle, with no installs, app builds or Metro
servers: it edits the manifests and replaces installed packages.
Pull or switch Spark yourself first and install its dependencies there; the
command does neither. It runs Spark's `pack:local` (which registers the pack in
`~/.spark`), then points the root `@legendapp/spark` dependency and override at
the packed archive and installs it. The checkout's version must satisfy the
catalog pin. Run the command again after changing Spark.

Bun skips the published Spark entry in `patchedDependencies` for a local
archive, so the command rebases that patch onto the archive as
`patches/spark-local.patch` (ignored by Git) and reports hunks it had to move.
If a changed line no longer matches, it stops before touching this workspace.

`package.json` and `bun.lock` now hold local paths. Do not commit them; the
commit, push, CI, release and distribution checks reject them. To undo, restore
both files and reinstall. `git restore package.json bun.lock` is enough if they
had no other edits; otherwise revert only the Spark dependency, override, added
`patchedDependencies` entry and matching lock lines.

```sh
rm -rf node_modules/@legendapp/spark && bun install
```

Enable the commit and push checks with `git config core.hooksPath .githooks`.
It permits local test overrides in the working tree and rejects staging them.
`bun run verify:spark-dependency` checks the working tree directly.

### Release builds

Release builds are opt-in and are not part of the normal iteration loop:

```sh
bun package chat-history
bun release chat-history
```

macOS release builds enable dead-code stripping, ThinLTO, and size-oriented
`-Oz` compilation for the app and source-built Pods. Each build targets one
architecture and strips distribution symbols, including prebuilt Hermes symbols.
The shared settings also apply to the Chat History benchmark exporter. Debug,
iOS, and Android build settings are unchanged.

These interactive commands assume macOS and include both Apple Silicon and Intel.
Packaging shows the configured version/build for confirmation, then always builds
from source for signed, notarized distribution. Releasing offers verification or
publication and asks for confirmation after the release checks pass. Omit the app
name to choose from the release apps; Kitchen Sink is excluded from the picker.

macOS distribution packaging requires
the signing, notarization, Sparkle, and GitHub credentials expected by the
release scripts. App versions come from `apps/<app>/package.json`, and build
numbers are derived from those versions. Sparkle metadata comes from the app
manifest. See [RELEASING.md](RELEASING.md)
for the complete release workflow.

[pre-release-badge]: https://img.shields.io/badge/-PRE--RELEASE-B45309?style=flat-square
[demo-app-badge]: https://img.shields.io/badge/-DEMO%20APP-4F46E5?style=flat-square

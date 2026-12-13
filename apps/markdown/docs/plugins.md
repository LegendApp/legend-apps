# Markdown plugins

Built-in commands and declarative manifests run through plugin API version 1 ([`markdownPluginApi.ts`](../src/markdownPluginApi.ts)). Two kinds of plugin use it:

- **Built-in plugins** are TypeScript modules that ship with the app and are activated by it. [Heading Check](../src/headingCheckPlugin.ts) is the reference.
- **Installed plugins** are declarative JSON manifests (schema version 1). The app adapts each one to the same contract with its own code; an installed plugin never executes JavaScript. The example in [`examples/house-style`](../examples/house-style) flags “log in” and offers “sign in”.

Opening or viewing a file never installs a plugin or imports a preset. Both happen only from **Settings → General → Plugins**.

Built-in plugin commands and declarative manifests are available in DEV builds. On macOS, only DEV builds let you create or revise personal plugins. Release builds still let you use and manage installed personal plugins. Stored plugins and settings are kept in every build.

## Personal React Native plugins

In a macOS DEV build, open **Settings → General → Plugins → Create with Assistant**. Describe a tool that should act on selected text. Legend uses the signed-in Claude CLI to draft one TSX module, then compiles it with esbuild. The first time you create a plugin, Legend downloads that compiler (about 4 MB), checks it against a checksum built into the app, and keeps it for offline use. The review shows the exact TSX and a fictional example. **Install and Enable** approves that source and its compiled output together.

Select text within one block, then choose the action from the **Plugins** menu. You can also pin it in Settings to add its button to the floating selection toolbar. The component opens in a sidebar in the current editor pane. Its selectionText prop is the captured quote. Call revealSelection() to jump to the passage or proposeEdit(replacement) to send a replacement to Legend’s Suggested Edits panel. Enable Suggested Edits in Plugins settings to review a replacement. The first version accepts reviewed replacements in plain paragraphs. Legend checks the original passage before Apply, and the change is undoable.

The plugin module exports a default function component and uses the host’s React, JSX runtime, and React Native imports. Plugins run on explicit invocation after approval and have Legend’s app privileges. The Assistant receives your request and, for revisions, the current plugin source. Plugin packages stay local to this app. The review sample is static.

**Revise** creates a new draft for approval. If a revised plugin fails to open, Legend restores the previous working revision when available. Each plugin can be disabled, unpinned, or removed in Settings. Launch Legend with --spark-safe-mode to open Settings with executable plugins paused.

## Plugin API (version 1)

A `MarkdownPlugin` is `{ apiVersion: 1, id, name, version, commands, settings? }`. Activation checks the API version first, then that the ID is lowercase and dotted, that command and setting IDs start with the plugin ID and are unique, and that each setting's default has its declared type. A refused plugin registers nothing. Activation returns a disposer.

**Commands** are `{ id, title, icon?, defaultShortcut?, run }`. `run({ blocks, settings })` receives only the open document's blocks (`id`, `markdown`, `type`, `headingLevel`) and the plugin's own setting values. It returns `{ message, edit? }`, where `edit` is `{ blockId, before, after }`. It must be synchronous and free of side effects.

The app contributes each enabled command to:

- the **Plugins** menu;
- **Settings → Hotkeys**, where its shortcut (`defaultShortcut`, if any) can be changed;
- the docked toolbar, when a preset lists it.

**Reviewing edits.** A result with an edit shows **Apply** and **Dismiss** above the document (above the toolbar when it is docked at the bottom). Apply reads the document again, runs the command with the current settings, and withdraws the suggestion unless it proposes the same edit, so a change anywhere in the document or disabling, updating or reconfiguring the plugin takes effect. It then replaces that one block as a single undoable edit.

**Settings** are `{ id, title, description?, type, default }` with `type` `"boolean"` or `"string"`. A stored value of another type is ignored in favor of the default. Boolean settings of built-in plugins appear under the plugin's switch; installed manifests are configured by presets.

### Heading Check

**Check Heading Levels** (⌃⌘H) finds the first heading that skips a level, such as an H1 followed by an H3, and proposes the missing level. By default the document may start at any level; **Require a top-level first heading** also reports a first heading below H1. It proposes edits only to `#` headings.

## Plugin manifest

Install with **Install Plugin…**. The app validates the file and copies it into its settings; later edits to the file have no effect until it is installed again. Installing enables the plugin, and the switch beside its name disables it immediately.

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Must be `1`. |
| `id` | Lowercase dotted ID, such as `com.example.house-style`. |
| `name`, `version` | Shown in Settings. |
| `commands[]` | `{ id, title, icon?, kind }`. `kind` must be `"checkDocument"`. `icon` is an SF Symbol name. |
| `rules[]` | `{ id, title, find, replace, enabled? }`. A rule matches `find` as a whole word, case-sensitively. `enabled` must be a boolean and defaults to `true`. |

Command and rule IDs must start with the plugin ID and a dot, and must be unique within the manifest and across installed plugins. Installing a plugin that reuses another plugin's ID fails and changes nothing.

**Check Document** reads the open document, including unsaved edits, and offers the first match of an enabled rule. **Apply** replaces that one match as a single undoable edit, as described under *Reviewing edits*. A rule whose replacement equals its phrase is never offered.

Apply edits only the number of `#` markers of a one-line heading, or a plain paragraph whose result stays one paragraph: neither the paragraph nor the replacement may contain Markdown syntax characters (anything other than letters, digits, spaces and `.,;:!?'’"()`), the replacement may not add or remove lines, and every changed line must start with a letter. Any other fix, such as one to a heading's text, a list or a table, or one whose reparse would change a neighboring block (for example the empty line Return leaves next to the paragraph), is refused with a message before the document changes. The edit is written synchronously, which the app's native document supports.

## Preset

Import with **Import Preset…** after installing the plugins it names. Import changes only the fields present. It rejects unknown command or rule IDs and unsupported rule or toolbar options without changing any setting.

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Must be `1`. |
| `formattingToolbarMode` | Optional: `selection`, `top`, `bottom` or `hidden`. |
| `toolbar.top` | Required when `toolbar` is present: built-in or installed plugin command IDs appended to the docked (top or bottom) toolbar, in order. Replaces the previous list; `[]` clears it. |
| `rules` | Overrides keyed by rule ID: `{ enabled?, replace? }`. Replaces the previous overrides. |

## Limits

- Installed manifests support only `checkDocument` commands and literal phrase rules.
- A command proposes at most one single-block edit; there are no panels, background checks or asynchronous commands.
- Plugin commands are placed only on the docked toolbar, after the built-in controls.
- No uninstall, workspace overrides, marketplace or remote installation.

## Next steps

Both reference plugins needed the same four things: read the blocks, read their own settings, return a message with at most one edit, and let the app place the command. Neither needed a panel, asynchronous work or its own storage. The smallest next steps, each worth taking only with a plugin that needs it:

1. **Panel.** Let `run` return a list of findings, each with an optional edit, shown by the app in one list in place of the review bar. Plugins would still not render views.
2. **Declared capabilities.** Add `capabilities` to the manifest (`readDocument`, `proposeEdit`), and refuse activation for unknown ones. Check `apiVersion` and capabilities before any plugin code is loaded.
3. **Execution.** Before running downloaded code, run it outside the app process (a separate JavaScript runtime without native modules), pass it only serialized blocks and settings, bound its time and memory, and accept only serialized results. Edits keep going through the same review.
4. **Distribution and recovery.** Install from a local file with its capabilities listed for confirmation; add uninstall and a startup option that disables all non-built-in plugins, so a bad plugin can always be turned off.

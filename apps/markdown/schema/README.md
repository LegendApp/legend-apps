# Markdown preferences presets

`preferences.v1.schema.json` describes the portable preferences in `{ "version": 1, "preferences": { … } }`. Every preference is optional. Omitted values leave the receiver's preferences alone. Toolbar array order is display order. An empty array hides the built-in controls for that toolbar.

Regenerate this file from the repository root:

```sh
bun apps/markdown/schema/generate.ts > apps/markdown/schema/preferences.v1.schema.json
```

The schema describes portable preferences independently of the existing app settings file and the House Style plugin preset format. Markdown loads its existing settings as before. The Assistant proposes validated fields, compares them against the locally reviewed values, and invokes the same setters as Settings on Apply.

| Settings control | Assistant behavior |
| --- | --- |
| Display Theme and Layout Theme | Preview built-in options in the source window. Select an installed custom theme locally in Appearance. |
| Font, Font Size, Line Height, Maximum Width, Density | Preview in the source window. |
| Formatting Toolbar position or visibility | Preview in the source window. |
| Title Bar | Apply through the normal chrome preference. |
| Startup and Autosave | Apply through the normal Editor preferences. |
| Top and Bottom Toolbars, Floating Toolbar, Reset | Apply the reviewed built-in control order. Reset corresponds to the catalog default. |
| Hotkeys | Open Settings → Hotkeys and record, clear, or reset the binding locally. |
| Install Plugin, Import Preset, plugin enable switches and plugin-provided settings | Use the local chooser or the controls in Settings → General → Plugins. Plugin values are scoped to the plugin. |
| Show Sidebar, Hide Sidebar, folder controls | Use the window's sidebar controls. Visibility is tracked with the workspace and folders can contain private paths. |

The Assistant receives built-in option metadata, the conversation, and the original six current editor settings. It can describe the local actions in this table without receiving installed theme names, hotkey bindings, plugin data, document contents, folder paths, or workspace state.

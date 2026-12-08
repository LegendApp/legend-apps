# Legend Apps design system

Start with the closest example below when building an app screen. Use the existing control and keep the app's labels and workflow specific to the task.

## Where things live

| Owner | Use it for |
| --- | --- |
| Spark | Platform controls and their behavior. Import `Button`, `Select`, and `SegmentedControl` from `@legendapp/spark/ui`, sidebar primitives from `@legendapp/spark/ui/sidebar`, and settings layouts and rows from `@legendapp/spark/ui/settings`. |
| `@legend-apps/design-system` | Reusable app-level controls, including `SelectControl`, `SegmentedOptions`, and `ColorValueInput`. Start here when an existing wrapper already fits the interaction. [Exports](src/index.tsx) |
| `@legend-apps/theme` and the app shell | The theme package owns display and document theme data and the `createAppTheme` helper. The shell's Uniwind stylesheet defines the semantic classes used by shared app UI. Use classes such as `bg-surface`, `text-foreground`, `text-muted`, and `border-border` for themed surfaces. Preserve platform colors in native chrome where the app uses them. [Theme API](../theme/src/index.ts) · [Shell stylesheet](../../shell/src/global.css) · [Git sheet](../../apps/git/src/CreatePullRequestSheet.tsx) |
| `@legend-apps/design-system/tokens` | Light and dark interface colors (`uiColors`) for apps that style React Native views without the shell stylesheet. The values match the shell's semantic classes and the default display themes. Importing it pulls in no other code. [Tokens](src/tokens.ts) |
| App | Screen composition, labels, validation, and workflow state. Keep a pattern in its app until another app needs the same interaction, then extend its existing shared owner. |

## Action buttons

| Interaction | Use | Example |
| --- | --- | --- |
| Confirm a sheet | Use Spark `Button` with `variant="default"` for the main action. Put Cancel beside it with a bordered appearance. Name the result, such as **Create Pull Request**. | [Git pull request sheet](../../apps/git/src/CreatePullRequestSheet.tsx) |
| Act on nearby content | Use `variant="borderless"` for contextual actions such as **Attach selection** or **Remove attachment**. Keep the main action visible. | [Markdown document chat](../../apps/markdown/src/MarkdownDocumentChatPanel.tsx) |

Keep one primary action per form or sheet. Give icon-only controls an accessible name. Use the control's `disabled` prop when submission is unavailable and preserve native keyboard focus. Show progress while a request is pending and put errors near the action so the user can retry. If Return submits the form, send it through the same handler as the button. [Markdown chat submission](../../apps/markdown/src/MarkdownDocumentChatPanel.tsx)

## Navigation

- Use selected sidebar rows for destinations such as files or settings pages. Keep the selected row tied to the item or page shown in the content pane, and expose selection to assistive technology in custom rows. [Git file sidebar](../../apps/git/src/App.tsx) · [Markdown settings navigation](../../apps/markdown/src/SettingsWindow.tsx)
- Use `SegmentedControl` for a few mutually exclusive modes or choices in the same pane. Give the group an accessible name and each segment a short label. [Markdown chat scope](../../apps/markdown/src/MarkdownDocumentChatPanel.tsx) · [Git review action](../../apps/git/src/ReviewThreadView.tsx)

## Forms and composers

- Start with the inputs needed to complete the task. If a brief supplies a meaningful title, derive it on submit. When a title is required, prefill it from available context where possible. Show a fixed workspace or branch as text and put optional configuration behind a labeled disclosure. [Markdown chat composer](../../apps/markdown/src/MarkdownDocumentChatPanel.tsx) · [Git pull request form](../../apps/git/src/CreatePullRequestSheet.tsx)
- Give each input an accessible label. Keep multiline Return available for newlines and provide an explicit submit button. Disable duplicate submission while work is pending. [Git review sheet](../../apps/git/src/ReviewThreadView.tsx)

## Settings

Use Spark's settings window, pages, sections, and rows. Give each setting a label and add a description when it explains an effect the label leaves unclear. [Markdown settings window](../../apps/markdown/src/SettingsWindow.tsx) · [Slides settings pages](../../apps/slides/src/SettingsWindow.tsx)

| Setting | Use | Example |
| --- | --- | --- |
| On or off | `SettingsSwitchRow` with a label that describes the enabled state. | [Slides timer settings](../../apps/slides/src/SettingsWindow.tsx) |
| One value from a list | Use Spark's `SettingsSelectRow` for a compact macOS picker or `SettingsSegmentedRow` when a short set of supported options should stay visible. | [Slides notes width](../../apps/slides/src/SettingsWindow.tsx) · [Slides title animation speed](../../apps/slides/src/TransitionSettingsPage.tsx) |
| Editable color | `ColorValueInput` for a color value with a swatch. For a palette of preset colors, give each swatch a name and show selection with a mark as well as color. | [Shared background appearance settings](../appearance-settings/src/index.tsx) |

## Verify a UI change

Check the control in a consuming app on the affected platform. The examples here are macOS-first. Check availability and platform-specific options before reusing a Spark control on another target. Exercise keyboard or touch interaction, focus, and disabled states. Confirm that assistive technology announces the control's name and selection state where applicable. Check that labels and actions fit at the smallest supported window size and remain legible in the app's supported appearances.

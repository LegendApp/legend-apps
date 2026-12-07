# Legend app UI patterns

Start with the platform controls from `@legendapp/spark/ui`. Use the controls in this package for settings patterns shared by several apps, such as `SelectControl`, `SegmentedOptions`, and `ColorValueInput`. Use `@legend-apps/theme` for shared surface, text, and accent tokens.

| Interaction | Pattern | Example |
| --- | --- | --- |
| Confirm the main action in a sheet | Use Spark `Button` with `variant="default"`. Pair it with a bordered Cancel button. | [Git pull request sheet](../../apps/git/src/CreatePullRequestSheet.tsx) |
| Secondary action near content | Use a borderless Spark button. Use an accessible name for icon-only actions. | [Markdown document chat](../../apps/markdown/src/MarkdownDocumentChatPanel.tsx) |
| Switch views in the same pane | Use a segmented control for mutually exclusive views. | [Git review thread](../../apps/git/src/ReviewThreadView.tsx) |
| Choose a setting | Use `SelectControl` for a compact choice. Give each option a meaningful label. | [Slides settings](../../apps/slides/src/SettingsWindow.tsx) |

Show the inputs needed for the primary action. Put optional choices behind a labeled disclosure. Display the active workspace as text when it cannot be changed from the current view. Use selected sidebar rows for navigation between sections.

Use the platform control's disabled and focus states. Preserve accessible names and selection states in custom rows. Give color choices names and a visible selection mark. Check the affected controls in the actual app at its supported window sizes.

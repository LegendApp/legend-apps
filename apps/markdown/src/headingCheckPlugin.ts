import { markdownPluginApiVersion, type MarkdownPlugin } from "./markdownPluginApi";

const requireTopLevel = "com.legendapp.heading-check.require-top-level";

/** Finds the first heading that skips a level, such as H1 to H3, and proposes the missing level. */
export const headingCheckPlugin: MarkdownPlugin = {
  apiVersion: markdownPluginApiVersion,
  id: "com.legendapp.heading-check",
  name: "Heading Check",
  version: "1.0.0",
  settings: [{
    id: requireTopLevel,
    title: "Require a top-level first heading",
    description: "Also report a document whose first heading is not H1.",
    type: "boolean",
    default: false,
  }],
  commands: [{
    id: "com.legendapp.heading-check.check",
    title: "Check Heading Levels",
    icon: "list.number",
    defaultShortcut: "Cmd+Ctrl+H",
    run({ blocks, settings }) {
      let previous = settings[requireTopLevel] ? 0 : undefined;
      for (const { id, markdown, type, headingLevel } of blocks) {
        if (type !== "heading") continue;
        if (previous !== undefined && headingLevel > previous + 1) {
          const level = previous + 1;
          const skip = previous ? `skips from H${previous} to H${headingLevel}` : `starts the document at H${headingLevel}`;
          // Only a one-line "#" heading can be changed by rewriting its markers.
          const marked = /^#{1,6}([ \t].*)$/.exec(markdown);
          if (!marked) return { message: `A heading ${skip}. Change it to H${level} by hand.` };
          const title = marked[1]!.trim();
          return {
            message: `“${title}” ${skip}. Change it to H${level}?`,
            edit: { blockId: id, before: markdown, after: "#".repeat(level) + marked[1] },
          };
        }
        previous = headingLevel;
      }
      return { message: "Check Heading Levels: no issues" };
    },
  }],
};

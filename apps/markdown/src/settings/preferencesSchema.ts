import { preferenceSpecs } from "./preferenceSpecs";

export const markdownPreferencesSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "urn:legend:markdown:preferences:1",
  title: "Legend Markdown preferences preset",
  type: "object",
  required: ["version", "preferences"],
  additionalProperties: false,
  properties: {
    version: { const: 1 },
    preferences: {
      type: "object",
      additionalProperties: false,
      properties: Object.fromEntries(Object.entries(preferenceSpecs).map(([key, spec]) => [
        key,
        { title: spec.label, ...spec.schema },
      ])),
    },
  },
};

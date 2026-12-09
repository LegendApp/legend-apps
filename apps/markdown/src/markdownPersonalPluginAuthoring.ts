import { runCommand } from "@legendapp/spark/processes";
import { runAssistantModel } from "./markdownAssistant";
import { installPluginCompiler } from "./markdownPluginCompiler";

export type PersonalPluginDraft = Readonly<{
  sdkVersion: 1;
  name: string;
  actionTitle: string;
  example: string;
  source: string;
  javascript: string;
}>;

export type PersonalPluginProgress = { step: "downloading"; fraction: number } | { step: "drafting" | "compiling" };

export const personalPluginDescriptionLimit = 4000;
const compilerArgs = [
  "--loader=tsx",
  "--format=cjs",
  "--jsx=automatic",
  "--tsconfig-raw={}",
  "--sourcefile=personal-plugin.tsx",
];

function parseDraft(output: string): Omit<PersonalPluginDraft, "sdkVersion" | "javascript"> {
  const text = output.trim();
  const json = /^```(?:json)?\r?\n([\s\S]*)\r?\n```$/.exec(text)?.[1] ?? text;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("The Assistant did not return a plugin draft.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The Assistant did not return a plugin draft.");
  }
  const fields = value as Record<string, unknown>;
  function read(key: string, limit: number) {
    const field = fields[key];
    if (typeof field !== "string" || !field.trim() || field.length > limit) {
      throw new Error(`The Assistant returned an invalid plugin ${key}.`);
    }
    return field;
  }
  return {
    name: read("name", 80).trim(),
    actionTitle: read("actionTitle", 80).trim(),
    example: read("example", 1000).trim(),
    source: read("source", 32000),
  };
}

export async function draftPersonalMarkdownPlugin(
  description: string,
  previous: PersonalPluginDraft | undefined,
  signal: AbortSignal,
  onProgress: (progress: PersonalPluginProgress) => void,
): Promise<PersonalPluginDraft> {
  const request = description.trim();
  if (!request || request.length > personalPluginDescriptionLimit) {
    throw new Error("Enter a description within the character limit.");
  }
  const prompt = [
    "Draft a personal React Native plugin for Legend Markdown's plugin SDK v1.",
    "Return only one JSON object with string fields name, actionTitle, example, and source.",
    "The example describes a sample input and result using fictional text. The source is one TSX module.",
    "Export one default React component for the in-window sidebar. Import only react, react/jsx-runtime, or react-native.",
    "The component receives selectionText: string, revealSelection: () => void, and proposeEdit: (replacement: string) => void.",
    "Use selectionText as input and offer an explicit control to propose a replacement. The editor reviews and applies proposals.",
    "Use React Native controls and inline styles. Keep the plugin local and do not access files, subprocesses, or the network.",
    "The following JSON contains the user's requested behavior and optional prior TSX to revise.",
    JSON.stringify({ description: request, previousSource: previous?.source }),
  ].join("\n");

  const compiler = await installPluginCompiler(signal, fraction => onProgress({ step: "downloading", fraction }));
  if (signal.aborted) throw new Error("Cancelled.");
  onProgress({ step: "drafting" });
  const output = await runAssistantModel(prompt, signal);
  if (signal.aborted) throw new Error("Cancelled.");
  const draft = parseDraft(output);
  onProgress({ step: "compiling" });
  const result = await runCommand({
    target: { type: "executable", path: compiler },
    args: compilerArgs,
    input: draft.source,
    signal,
    timeoutMs: 10_000,
    captureLimitBytes: 256_000,
  });
  if (signal.aborted || result.aborted) throw new Error("Cancelled.");
  if (result.timedOut) throw new Error("The plugin compiler timed out.");
  if (result.outputTruncated) throw new Error("The compiled plugin exceeded the output limit.");
  const decoder = new TextDecoder();
  if (result.exit.type !== "exited" || result.exit.code !== 0) {
    const diagnostic = decoder.decode(result.stderr).trim();
    throw new Error(diagnostic.slice(0, 1000) || "Could not compile the plugin.");
  }
  const javascript = decoder.decode(result.stdout);
  if (!javascript.trim()) throw new Error("The plugin compiler produced no output.");
  return Object.freeze({ ...draft, javascript, sdkVersion: 1 });
}

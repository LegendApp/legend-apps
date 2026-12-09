import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { runCommand } from "@legendapp/spark/processes";
import { runAssistantModel } from "../markdownAssistant";
import { installPluginCompiler } from "../markdownPluginCompiler";
import { draftPersonalMarkdownPlugin, type PersonalPluginDraft } from "../markdownPersonalPluginAuthoring";
import { MarkdownPersonalPluginAuthoring } from "../settings/MarkdownPersonalPluginAuthoring";

jest.mock("../markdownAssistant", () => ({ runAssistantModel: jest.fn() }));
jest.mock("@legendapp/spark/processes", () => ({ runCommand: jest.fn() }));
jest.mock("../markdownPluginCompiler", () => ({ installPluginCompiler: jest.fn(async () => "/data/plugin-compiler/esbuild") }));

const fields = {
  name: "Tighten Notes",
  actionTitle: "Tighten Selection",
  example: "For example, rewrite a sample paragraph in fewer words.",
  source: 'import { Text } from "react-native";\nexport default function Plugin() { return <Text>Draft</Text>; }\n',
};
const javascript = 'throw new Error("A draft must never run during review");\n';
const bytes = (text: string) => new Uint8Array(Buffer.from(text));
const compiled = {
  aborted: false,
  timedOut: false,
  outputTruncated: false,
  exit: { type: "exited", code: 0 } as const,
  stdout: bytes(javascript),
  stderr: bytes(""),
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(runAssistantModel).mockResolvedValue(JSON.stringify(fields));
  jest.mocked(runCommand).mockResolvedValue(compiled);
});

it("compiles the exact proposed source with the installed compiler and no project inputs", async () => {
  const controller = new AbortController();
  const previous: PersonalPluginDraft = {
    ...fields,
    sdkVersion: 1,
    javascript: "approved JavaScript",
    source: "// approved TSX",
  };
  const onProgress = jest.fn();
  const draft = await draftPersonalMarkdownPlugin("  Make it shorter  ", previous, controller.signal, onProgress);
  const [prompt, signal] = jest.mocked(runAssistantModel).mock.calls[0];
  expect(JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1))).toEqual({
    description: "Make it shorter",
    previousSource: "// approved TSX",
  });
  expect(signal).toBe(controller.signal);
  expect(onProgress.mock.calls).toEqual([[{ step: "drafting" }], [{ step: "compiling" }]]);
  expect(runCommand).toHaveBeenCalledWith({
    target: { type: "executable", path: "/data/plugin-compiler/esbuild" },
    args: ["--loader=tsx", "--format=cjs", "--jsx=automatic", "--tsconfig-raw={}", "--sourcefile=personal-plugin.tsx"],
    input: fields.source,
    signal: controller.signal,
    timeoutMs: 10_000,
    captureLimitBytes: 256_000,
  });
  expect(draft).toEqual({ ...fields, javascript, sdkVersion: 1 });
  expect(Object.isFrozen(draft)).toBe(true);
});

it("does not compile an incomplete model response or a cancelled draft", async () => {
  jest.mocked(runAssistantModel).mockResolvedValueOnce(JSON.stringify({ ...fields, actionTitle: "" }));
  const controller = new AbortController();
  await expect(draftPersonalMarkdownPlugin("Draft a plugin", undefined, controller.signal, jest.fn())).rejects.toThrow("invalid plugin actionTitle");

  jest.mocked(runAssistantModel).mockImplementationOnce(async () => {
    controller.abort();
    return JSON.stringify(fields);
  });
  await expect(draftPersonalMarkdownPlugin("Draft a plugin", undefined, controller.signal, jest.fn())).rejects.toThrow("Cancelled");
  expect(runCommand).not.toHaveBeenCalled();
});

it("shows the source and sample before explicit approval and reports compiler errors", async () => {
  jest.mocked(runCommand).mockResolvedValueOnce({
    ...compiled,
    exit: { type: "exited", code: 1 },
    stderr: bytes("Unexpected token"),
  });
  const onApprove = jest.fn();
  const view = await render(<MarkdownPersonalPluginAuthoring onApprove={onApprove} onCancel={jest.fn()} />);
  await fireEvent.changeText(view.getByLabelText("Plugin description"), "Tighten a selected paragraph");
  await fireEvent.press(view.getByLabelText("Generate Draft"));
  await waitFor(() => expect(view.getByText("Unexpected token")).toBeTruthy());
  expect(view.queryByLabelText("Install and Enable")).toBeNull();

  await fireEvent.press(view.getByLabelText("Generate Draft"));
  await waitFor(() => expect(view.getByText(fields.source)).toBeTruthy());
  expect(view.getByText(fields.example)).toBeTruthy();
  expect(view.getByText(/Legend’s app permissions/)).toBeTruthy();
  expect(onApprove).not.toHaveBeenCalled();
  await fireEvent.press(view.getByLabelText("Install and Enable"));
  expect(onApprove).toHaveBeenCalledWith({ ...fields, javascript, sdkVersion: 1 });
});

it("cancels a running draft and ignores a late model response", async () => {
  let complete!: (output: string) => void;
  jest.mocked(runAssistantModel).mockImplementationOnce(() => new Promise((resolve) => { complete = resolve; }));
  const onCancel = jest.fn();
  const view = await render(<MarkdownPersonalPluginAuthoring onApprove={jest.fn()} onCancel={onCancel} />);
  await fireEvent.changeText(view.getByLabelText("Plugin description"), "Tighten a selected paragraph");
  await fireEvent.press(view.getByLabelText("Generate Draft"));
  expect(view.getByText("Drafting plugin…")).toBeTruthy();
  await fireEvent.press(view.getByLabelText("Cancel"));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(jest.mocked(runAssistantModel).mock.calls[0][1].aborted).toBe(true);

  await act(() => { complete(JSON.stringify(fields)); });
  expect(runCommand).not.toHaveBeenCalled();
  expect(view.queryByText("Plugin source")).toBeNull();
});

it("shows compiler download progress and retries a failed download before drafting", async () => {
  let fail!: (error: Error) => void;
  jest.mocked(installPluginCompiler).mockImplementationOnce((_signal, onProgress) => {
    onProgress(0.42);
    return new Promise((_, reject) => { fail = reject; });
  });
  const view = await render(<MarkdownPersonalPluginAuthoring onApprove={jest.fn()} onCancel={jest.fn()} />);
  await fireEvent.changeText(view.getByLabelText("Plugin description"), "Tighten a selected paragraph");
  await fireEvent.press(view.getByLabelText("Generate Draft"));
  expect(view.getByText("Downloading plugin compiler… 42%")).toBeTruthy();
  await act(() => { fail(new Error("Couldn't download the plugin compiler. Check your connection and try again.")); });
  expect(view.getByText(/Couldn't download the plugin compiler/)).toBeTruthy();
  expect(runAssistantModel).not.toHaveBeenCalled();

  await fireEvent.press(view.getByLabelText("Generate Draft"));
  await waitFor(() => expect(view.getByText(fields.source)).toBeTruthy());
});

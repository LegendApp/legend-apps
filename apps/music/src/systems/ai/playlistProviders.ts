import { getDirectory, remove, writeChunks } from "@legendapp/spark/files";
import { resolveCommand, runCommand, type ProcessResult } from "@legendapp/spark/processes";
import { decodeProcessText } from "@legend-apps/runtime-utils";
import { PLAYLIST_AI_PROVIDER_LABELS, settings$, type PlaylistAIProvider } from "../Settings";

export type PlaylistAIProviderStatus =
    | { state: "ready"; path: string }
    | { state: "missing" | "signed-out" | "failed" | "update-required" };

const claudeSafeArgs = ["--safe-mode", "--setting-sources", "", "--strict-mcp-config", "--no-chrome"];
const codexAuthArgs = ["-c", 'cli_auth_credentials_store="auto"'];
const probeOptions = { timeoutMs: 5_000, captureLimitBytes: 64 * 1024 };
let schemaSequence = 0;

function exitCode(result: ProcessResult): number | undefined {
    if (result.exit.type === "exited" && !result.aborted && !result.timedOut && !result.outputTruncated) {
        return result.exit.code;
    }
}

export function playlistAIProviderStatusLabel(status?: PlaylistAIProviderStatus): string {
    switch (status?.state) {
        case "ready": return "Ready";
        case "missing": return "CLI not installed";
        case "signed-out": return "Signed out";
        case "failed": return "Status check failed";
        case "update-required": return "CLI update required";
        default: return "Checking…";
    }
}

export async function checkPlaylistAIProvider(provider: PlaylistAIProvider): Promise<PlaylistAIProviderStatus> {
    try {
        const path = await resolveCommand(provider);
        if (!path) return { state: "missing" };

        const target = { type: "executable", path } as const;
        const help = await runCommand({
            target,
            args: provider === "claude" ? ["--help"] : ["exec", "--help"],
            ...probeOptions,
        });
        if (exitCode(help) !== 0) return { state: "failed" };
        const helpText = decodeProcessText(help.stdout);
        const requiredFlags = provider === "claude"
            ? [...claudeSafeArgs.filter((arg) => arg.startsWith("--")), "--tools", "--json-schema", "--no-session-persistence", "--disable-slash-commands", "--permission-mode"]
            : ["--ignore-user-config", "--ignore-rules", "--ephemeral", "--output-schema", "--json"];
        if (!requiredFlags.every((flag) => helpText.includes(flag))) return { state: "update-required" };

        const result = await runCommand({
            target,
            args: provider === "claude"
                ? [...claudeSafeArgs, "auth", "status", "--json"]
                : [...codexAuthArgs, "login", "status"],
            ...probeOptions,
        });
        const code = exitCode(result);
        if (code === 0 || code === 1) {
            const stdout = decodeProcessText(result.stdout).trim();
            if (provider === "claude") {
                const status = JSON.parse(stdout) as { loggedIn?: unknown };
                if (status?.loggedIn === true && code === 0) return { state: "ready", path };
                if (status?.loggedIn === false) return { state: "signed-out" };
            } else {
                const lines = [stdout, decodeProcessText(result.stderr).trim()].join("\n").split("\n");
                if (code === 0 && lines.some((line) => /^Logged in (using|with)\b/.test(line))) {
                    return { state: "ready", path };
                }
                if (code === 1 && lines.some((line) => /^Not logged in\.?$/.test(line))) {
                    return { state: "signed-out" };
                }
            }
        }
    } catch {
        // CLI diagnostics can contain account information. Only surface classified states.
    }
    return { state: "failed" };
}

export async function runPlaylistAIProvider(
    provider: PlaylistAIProvider,
    input: string,
    { instructions, outputSchema, timeoutMs }: { instructions: string; outputSchema: object; timeoutMs: number },
): Promise<unknown> {
    const label = PLAYLIST_AI_PROVIDER_LABELS[provider];
    function requireEnabled() {
        if (!settings$.ai.toolbarEnabled.peek() || !settings$.ai.providers[provider].peek()) {
            throw new Error(`Enable ${label} in AI Playlists settings to generate suggestions.`);
        }
    }

    requireEnabled();
    const status = await checkPlaylistAIProvider(provider);
    if (status.state !== "ready") throw new Error(`${label} · ${playlistAIProviderStatusLabel(status)}`);

    const cwd = await getDirectory("temp");
    const target = { type: "executable", path: status.path } as const;
    const generate = (args: string[]) => {
        requireEnabled();
        return runCommand({ target, args, cwd, input, timeoutMs, captureLimitBytes: 1024 * 1024 })
            .catch(() => { throw new Error(`Could not start ${label}.`); });
    };
    let result: ProcessResult;
    if (provider === "claude") {
        result = await generate([
            ...claudeSafeArgs,
            "--print", "--tools", "", "--disable-slash-commands", "--permission-mode", "dontAsk",
            "--no-session-persistence", "--output-format", "json",
            "--system-prompt", instructions, "--json-schema", JSON.stringify(outputSchema),
        ]);
    } else {
        const schemaPath = `${cwd}/music-playlist-${Date.now()}-${++schemaSequence}.json`;
        await writeChunks(schemaPath, [new TextEncoder().encode(JSON.stringify(outputSchema))], { mode: "createNew" });
        try {
            result = await generate([
                ...codexAuthArgs, "--ask-for-approval", "never", "exec",
                "--ephemeral", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check",
                "--sandbox", "read-only", "--disable", "shell_tool", "--disable", "shell_snapshot",
                "--disable", "view_image", "--disable", "apps", "--disable", "plugins", "--disable", "remote_plugin",
                "-c", "mcp_servers={}", "-c", 'web_search="disabled"', "-c", 'model_reasoning_effort="low"',
                "-c", `developer_instructions=${JSON.stringify(instructions)}`,
                "--output-schema", schemaPath, "--json", "-",
            ]);
        } finally {
            await remove(schemaPath);
        }
    }

    if (result.timedOut) throw new Error(`${label} timed out. Try a shorter prompt.`);
    if (exitCode(result) !== 0) throw new Error(`${label} could not generate suggestions. Check its status in AI Playlists settings.`);
    return readProviderOutput(provider, decodeProcessText(result.stdout));
}

function readProviderOutput(provider: PlaylistAIProvider, stdout: string): unknown {
    try {
        if (provider === "claude") {
            const result = JSON.parse(stdout);
            if (result.type === "result" && result.subtype === "success" && result.is_error === false) {
                if (result.structured_output !== undefined) return result.structured_output;
            }
        } else {
            let message: string | undefined;
            let completed = false;
            for (const line of stdout.trim().split("\n")) {
                const event = JSON.parse(line);
                if (event.type === "turn.failed") {
                    completed = false;
                    break;
                }
                if (event.type === "turn.completed") completed = true;
                if (event.type === "item.completed" && event.item?.type === "agent_message") {
                    message = event.item.text;
                }
            }
            if (completed && typeof message === "string") return JSON.parse(message);
        }
    } catch {
        // Keep CLI output out of error messages.
    }
    throw new Error(`${PLAYLIST_AI_PROVIDER_LABELS[provider]} returned an invalid playlist response.`);
}

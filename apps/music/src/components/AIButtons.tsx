import { type MenuItem, showContextMenu } from "@legendapp/spark/context-menu";
import { useWindowId } from "@legendapp/spark/windows";
import { useCallback } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";

import { Button } from "./Button";
import { useToast } from "./Toast";
import { state$ as appState$ } from "../systems/State";
import type { NativeMouseEvent } from "../types/NativeMouseEvent";
import { WindowsNavigator } from "../windows";
import { checkPlaylistAIProvider, playlistAIProviderStatusLabel } from "../systems/ai/playlistProviders";
import { generatePlaylistExtension } from "../systems/ai/playlistGeneration";
import type { PlaylistAIContext } from "../systems/ai/playlistContext";
import type { LocalTrack } from "../systems/LocalMusicState";
import { batch, type Observable } from "@legendapp/state";
import { Show, useObservable, useValue } from "@legendapp/state/react";
import { spotifyStatus$ } from "../providers/spotify/provider";
import { appleMusicStatus$ } from "../providers/appleMusic/provider";
import {
    AI_SOURCE_IDS,
    AI_SOURCE_LABELS,
    PLAYLIST_AI_PROVIDERS,
    PLAYLIST_AI_PROVIDER_LABELS,
    normalizeAISources,
    settings$,
    type AITrackSources,
    type MusicProviderId,
    type PlaylistAIProvider,
} from "../systems/Settings";

export type AIButtonsAddResult = {
    addedCount: number;
    targetName?: string;
    undo?: () => void;
};

export type AIButtonsProps = {
    canUseAI: boolean;
    disabledReason?: string;
    libraryTracks: LocalTrack[];
    onAddTracks: (tracks: LocalTrack[]) => Promise<AIButtonsAddResult> | AIButtonsAddResult;
    playlist: PlaylistAIContext;
};

export function AIButtons(props: AIButtonsProps) {
    const toolbarEnabled = useValue(settings$.ai.toolbarEnabled);
    return toolbarEnabled ? <AIButtonsContent {...props} /> : null;
}

function AIButtonsContent({ canUseAI, disabledReason, libraryTracks, onAddTracks, playlist }: AIButtonsProps) {
    const showToast = useToast();
    const windowId = useWindowId();
    const state$ = useObservable({
        promptProvider: null as PlaylistAIProvider | null,
        prompt: "",
        isGenerating: false,
    });
    const isGenerating = useValue(state$.isGenerating);
    const promptProvider = useValue(state$.promptProvider);
    const promptProviderEnabled = useValue(() => promptProvider !== null && settings$.ai.providers[promptProvider].get());
    const defaultSources = useValue(settings$.ai.defaultSources);
    const overrideSources = useValue(settings$.ai.playlistSourceOverrides[playlist.id]);
    const spotifyStatus = useValue(spotifyStatus$);
    const appleMusicStatus = useValue(appleMusicStatus$);
    const hasSourceOverride = Array.isArray(overrideSources) && overrideSources.length > 0;
    const sources: AITrackSources = normalizeAISources(
        hasSourceOverride ? overrideSources : defaultSources,
        AI_SOURCE_IDS,
    );
    let unavailableMessage: string | null = null;
    if (!canUseAI) {
        unavailableMessage = disabledReason ?? "AI cannot edit this playlist in its current state.";
    } else if (sources.length === 1 && sources[0] === "local" && libraryTracks.length === 0) {
        unavailableMessage = "No local songs are available. Add or re-authorize a folder in Settings → Library, then rescan.";
    } else if (sources.length === 1 && sources[0] === "spotify" && (!spotifyStatus.enabled || !spotifyStatus.authenticated)) {
        unavailableMessage = "Connect Spotify in Settings → Spotify, then try again.";
    } else if (sources.length === 1 && sources[0] === "appleMusic" && (!appleMusicStatus.enabled || !appleMusicStatus.authenticated)) {
        unavailableMessage = "Connect Apple Music in Settings → Apple Music, then try again.";
    } else if (
        (!sources.includes("local") || libraryTracks.length === 0)
        && (!sources.includes("spotify") || !spotifyStatus.enabled || !spotifyStatus.authenticated)
        && (!sources.includes("appleMusic") || !appleMusicStatus.enabled || !appleMusicStatus.authenticated)
    ) {
        unavailableMessage = "None of the selected music sources are available. Add a local library, connect a selected service, or choose other sources.";
    }

    const canGenerate = unavailableMessage === null && promptProviderEnabled && !isGenerating;

    const handleGenerate = useCallback(
        async (provider: PlaylistAIProvider, userPrompt?: string) => {
            if (unavailableMessage !== null || state$.isGenerating.peek()) {
                return;
            }

            state$.isGenerating.set(true);
            try {
                const result = await generatePlaylistExtension({
                    libraryTracks,
                    playlist,
                    provider,
                    sources,
                    userPrompt,
                });
                const addResult = await onAddTracks(result.tracks);

                if (addResult.addedCount === 0) {
                    showToast("No new tracks to add", "info");
                } else {
                    let targetName = playlist.name;
                    if (addResult.targetName) {
                        targetName = addResult.targetName;
                    }

                    let unresolvedSuffix = "";
                    if (result.unresolvedCount > 0) {
                        unresolvedSuffix = ` (${result.unresolvedCount} unresolved)`;
                    }

                    let undo: { label: string; onPress: () => void } | undefined;
                    if (addResult.undo) {
                        undo = { label: "Undo", onPress: addResult.undo };
                    }

                    let trackNoun = "tracks";
                    if (addResult.addedCount === 1) {
                        trackNoun = "track";
                    }

                    showToast(
                        `Added ${addResult.addedCount} ${trackNoun} to ${targetName}${unresolvedSuffix}`,
                        "info",
                        undo,
                    );
                }
            } catch (error) {
                const message = error instanceof Error ? error.message : "Failed to generate playlist tracks";
                showToast(message, "error");
            }
            state$.isGenerating.set(false);
        },
        [unavailableMessage, libraryTracks, onAddTracks, playlist, showToast, sources, state$],
    );

    const handleSubmitPrompt = useCallback(() => {
        const trimmedPrompt = state$.prompt.peek().trim();
        if (!trimmedPrompt) {
            showToast("Enter a prompt first", "error");
            return;
        }
        if (!promptProvider || !canGenerate) {
            const message = unavailableMessage ?? "AI playlist generation is unavailable.";
            showToast(message, "error");
            return;
        }

        batch(() => {
            state$.promptProvider.set(null);
            state$.prompt.set("");
        });
        void handleGenerate(promptProvider, trimmedPrompt);
    }, [canGenerate, handleGenerate, promptProvider, showToast, unavailableMessage, state$]);

    const handleOpenMenu = useCallback(async (event: NativeMouseEvent) => {
        const enabledProviders = PLAYLIST_AI_PROVIDERS.filter((provider) => settings$.ai.providers[provider].peek());
        const checkedProviders = await Promise.all(enabledProviders.map(async (provider) => ({
            provider,
            status: await checkPlaylistAIProvider(provider),
        })));
        const ready = checkedProviders.filter(({ provider, status }) =>
            status.state === "ready" && settings$.ai.providers[provider].peek()
        );
        const generationItems = ready.flatMap(({ provider }): MenuItem[] => {
            const suffix = ready.length > 1 ? ` with ${PLAYLIST_AI_PROVIDER_LABELS[provider]}` : "";
            return [
                { type: "action", id: `auto:${provider}`, label: `Add Similar Songs${suffix}`, disabled: !!unavailableMessage || playlist.trackPaths.length === 0 },
                { type: "action", id: `prompt:${provider}`, label: `Add Songs from Prompt${suffix}…`, disabled: !!unavailableMessage },
            ];
        });
        const items: MenuItem[] = [
            ...generationItems,
            ...checkedProviders.filter(({ status }) => status.state !== "ready").map(({ provider, status }): MenuItem => ({
                type: "action",
                id: `status:${provider}`,
                label: `${PLAYLIST_AI_PROVIDER_LABELS[provider]} · ${playlistAIProviderStatusLabel(status)}`,
                disabled: true,
            })),
            ...(enabledProviders.length === 0 ? [{ type: "action", id: "no-providers", label: "Enable a provider in AI Settings", disabled: true } as const] : []),
            ...(unavailableMessage ? [{ type: "action", id: "source-unavailable", label: unavailableMessage, disabled: true } as const] : []),
            { type: "separator" },
            ...AI_SOURCE_IDS.map((source): MenuItem => ({
                type: "checkbox",
                id: `source:${source}`,
                label: `Search ${AI_SOURCE_LABELS[source]}`,
                checked: sources.includes(source),
            })),
            { type: "action", id: "defaults", label: "Use Default Sources", hidden: !hasSourceOverride },
            { type: "separator" },
            { type: "action", id: "settings", label: "AI Settings…" },
        ];
        const selection = await showContextMenu({
            items,
            windowId,
            position: { x: event.pageX ?? event.x ?? 0, y: event.pageY ?? event.y ?? 0 },
        });
        if (selection.canceled) return;
        const { itemId } = selection;
        if (itemId === "settings") {
            const alreadyOpen = appState$.showSettings.peek();
            appState$.assign({ showSettings: true, showSettingsPage: "ai-playlists" });
            if (alreadyOpen) {
                void WindowsNavigator.show("SettingsWindow").catch(() => showToast("Could not show Settings.", "error"));
            }
        } else if (itemId === "defaults") {
            settings$.ai.playlistSourceOverrides[playlist.id].delete();
        } else if (itemId.startsWith("source:")) {
            const source = itemId.slice("source:".length) as MusicProviderId;
            const nextSources = sources.includes(source)
                ? sources.filter((candidate) => candidate !== source)
                : AI_SOURCE_IDS.filter((candidate) => candidate === source || sources.includes(candidate));
            if (nextSources.length === 0) {
                showToast("Choose at least one AI music source.", "error");
            } else {
                settings$.ai.playlistSourceOverrides[playlist.id].set(nextSources);
            }
        } else if (!unavailableMessage) {
            for (const { provider } of ready) {
                if (itemId === `auto:${provider}` && playlist.trackPaths.length > 0) {
                    void handleGenerate(provider);
                } else if (itemId === `prompt:${provider}`) {
                    state$.promptProvider.set(provider);
                }
            }
        }
    }, [handleGenerate, hasSourceOverride, playlist, showToast, sources, state$, unavailableMessage, windowId]);

    return (
        <Show
            if={promptProvider !== null}
            else={
                <View className="absolute bottom-2 right-3 z-10">
                    {isGenerating ? (
                        <View className="size-7 items-center justify-center">
                            <ActivityIndicator size="small" accessibilityLabel="Generating playlist suggestions" />
                        </View>
                    ) : (
                        <Button
                            size="small"
                            variant="icon-bg"
                            icon="sparkles"
                            iconSize={13}
                            accessibilityLabel="AI playlist"
                            accessibilityRole="button"
                            tooltip="AI playlist"
                            onClick={handleOpenMenu}
                        />
                    )}
                </View>
            }
        >
            <View className="px-3 py-2 flex-row items-center gap-2 border-t border-border-primary">
                <PromptInput
                    prompt$={state$.prompt}
                    onSubmit={handleSubmitPrompt}
                    provider={promptProvider}
                />
                <Button
                    size="small"
                    variant="icon"
                    icon="xmark"
                    iconSize={12}
                    accessibilityLabel="Cancel prompt"
                    accessibilityRole="button"
                    onClick={() => {
                        state$.promptProvider.set(null);
                        state$.prompt.set("");
                    }}
                />
                <PromptSubmit prompt$={state$.prompt} canGenerate={canGenerate} onSubmit={handleSubmitPrompt} provider={promptProvider} />
            </View>
        </Show>
    );
}

function PromptInput({ prompt$, onSubmit, provider }: { prompt$: Observable<string>; onSubmit: () => void; provider: PlaylistAIProvider | null }) {
    const prompt = useValue(prompt$);
    return <TextInput
        autoFocus value={prompt} onChangeText={(value) => prompt$.set(value)} onSubmitEditing={onSubmit}
        placeholder={provider ? `Describe songs to add with ${PLAYLIST_AI_PROVIDER_LABELS[provider]}…` : undefined}
        accessibilityLabel="AI prompt"
        className="h-7 min-w-0 flex-1 rounded-md border border-border-primary bg-black/20 px-2 text-sm text-text-primary"
    />;
}

function PromptSubmit({ prompt$, canGenerate, onSubmit, provider }: { prompt$: Observable<string>; canGenerate: boolean; onSubmit: () => void; provider: PlaylistAIProvider | null }) {
    const enabled = useValue(() => canGenerate && prompt$.get().trim().length > 0);
    return <Button size="small" variant="primary" accessibilityLabel="Generate playlist" accessibilityRole="button"
        disabled={!enabled} className={!enabled ? "opacity-50" : undefined} onClick={onSubmit}>
        {provider ? `Generate with ${PLAYLIST_AI_PROVIDER_LABELS[provider]}` : "Generate"}
    </Button>;
}

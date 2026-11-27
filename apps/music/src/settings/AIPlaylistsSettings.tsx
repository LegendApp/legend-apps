import { useValue } from "@legendapp/state/react";
import { Button } from "@legendapp/spark/ui";
import { useCallback, useEffect, useState } from "react";
import {
    AI_SOURCE_IDS,
    AI_SOURCE_LABELS,
    PLAYLIST_AI_PROVIDERS,
    PLAYLIST_AI_PROVIDER_LABELS,
    normalizeAISources,
    settings$,
    type MusicProviderId,
    type PlaylistAIProvider,
} from "../systems/Settings";
import {
    checkPlaylistAIProvider,
    playlistAIProviderStatusLabel,
    type PlaylistAIProviderStatus,
} from "../systems/ai/playlistProviders";
import { SettingsCaption, SettingsRow, SettingsSection, SettingsSwitchRow } from "./components";

export function AIPlaylistsSettingsContent() {
    const toolbarEnabled = useValue(settings$.ai.toolbarEnabled);
    return (
        <>
            <SettingsSection title="Playlist Suggestions">
                <SettingsSwitchRow
                    label="Enable AI playlists"
                    description="Show an AI button on playlists to add similar songs or songs from a prompt."
                    value={toolbarEnabled}
                    onValueChange={(value) => settings$.ai.toolbarEnabled.set(value)}
                />
            </SettingsSection>
            <AIProviderSettings />
            {toolbarEnabled ? <AISourceSettings /> : null}
        </>
    );
}

function AIProviderSettings() {
    const [statuses, setStatuses] = useState<Partial<Record<PlaylistAIProvider, PlaylistAIProviderStatus>>>({});
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        let active = true;
        for (const provider of PLAYLIST_AI_PROVIDERS) {
            void checkPlaylistAIProvider(provider).then((status) => {
                if (active) setStatuses((previous) => ({ ...previous, [provider]: status }));
            });
        }
        return () => { active = false; };
    }, [refresh]);

    const refreshStatuses = useCallback(() => {
        setStatuses({});
        setRefresh((value) => value + 1);
    }, []);

    return (
        <SettingsSection title="AI Providers">
            {PLAYLIST_AI_PROVIDERS.map((provider) => (
                <AIProviderRow key={provider} provider={provider} status={statuses[provider]} />
            ))}
            <SettingsRow label="Connection status">
                <Button onPress={refreshStatuses}>Refresh</Button>
            </SettingsRow>
        </SettingsSection>
    );
}

function AIProviderRow({ provider, status }: { provider: PlaylistAIProvider; status?: PlaylistAIProviderStatus }) {
    const enabled$ = settings$.ai.providers[provider];
    const enabled = useValue(enabled$);
    return (
        <SettingsSwitchRow
            label={PLAYLIST_AI_PROVIDER_LABELS[provider]}
            description={playlistAIProviderStatusLabel(status)}
            value={enabled}
            onValueChange={(value) => enabled$.set(value)}
        />
    );
}

function toggleDefaultAISource(source: MusicProviderId, checked: boolean) {
    const currentSources = normalizeAISources(settings$.ai.defaultSources.peek());
    const nextSources = checked
        ? AI_SOURCE_IDS.filter((candidate) => candidate === source || currentSources.includes(candidate))
        : currentSources.filter((candidate) => candidate !== source);
    if (nextSources.length > 0) settings$.ai.defaultSources.set(nextSources);
}

function AISourceSettings() {
    const defaultSources = normalizeAISources(useValue(settings$.ai.defaultSources));
    return (
        <SettingsSection title="Music Sources">
            <SettingsCaption>Find songs in these sources. A matching local copy is always preferred.</SettingsCaption>
            {AI_SOURCE_IDS.map((source) => {
                const enabled = defaultSources.includes(source);
                return (
                    <SettingsSwitchRow
                        key={source}
                        label={AI_SOURCE_LABELS[source]}
                        value={enabled}
                        disabled={enabled && defaultSources.length === 1}
                        onValueChange={(value) => toggleDefaultAISource(source, value)}
                    />
                );
            })}
        </SettingsSection>
    );
}

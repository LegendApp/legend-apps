import { createObservableFile } from "@legend-apps/storage";
import type { KeyboardEventCodeHotkey } from "./keyboard/Keyboard";
import { KeyCodes } from "./keyboard/KeyboardManager";
import { isMusicThemeName, type MusicThemeName } from "../theme/musicThemes";

export type PlaylistStyle = "compact";

export type OverlayVerticalPosition = "top" | "middle" | "bottom";
export type OverlayHorizontalPosition = "left" | "center" | "right";

export const OVERLAY_MIN_DISPLAY_DURATION_SECONDS = 1;
export const OVERLAY_MAX_DISPLAY_DURATION_SECONDS = 30;

export interface OverlaySettingsConfig {
    enabled: boolean;
    displayDurationSeconds: number;
    position: {
        vertical: OverlayVerticalPosition;
        horizontal: OverlayHorizontalPosition;
    };
}

export type RepeatMode = "off" | "all" | "one";

export type MusicProviderId = "local" | "spotify" | "appleMusic";
export const AI_SOURCE_IDS = ["local", "spotify", "appleMusic"] as const satisfies readonly MusicProviderId[];
export const AI_SOURCE_LABELS: Record<MusicProviderId, string> = {
    local: "Local Music",
    spotify: "Spotify",
    appleMusic: "Apple Music",
};
export type AITrackSources = MusicProviderId[];

export const PLAYLIST_AI_PROVIDERS = ["codex", "claude"] as const;
export type PlaylistAIProvider = typeof PLAYLIST_AI_PROVIDERS[number];
export const PLAYLIST_AI_PROVIDER_LABELS: Record<PlaylistAIProvider, string> = {
    claude: "Claude Code",
    codex: "Codex",
};

const defaultAIProviders = { claude: false, codex: true };

export interface AISettingsConfig {
    providers: Record<PlaylistAIProvider, boolean>;
    defaultSources: AITrackSources;
    playlistSourceOverrides: Record<string, AITrackSources>;
    toolbarEnabled: boolean;
}

export interface SpotifySettingsConfig {
    enabled: boolean;
    clientId: string;
    expiresAt: number;
    displayName: string;
    product: string;
}

export interface AppleMusicSettingsConfig {
    enabled: boolean;
    connected: boolean;
    storefront: string;
    userName: string;
    subscription: string;
}

export interface PlaybackSettingsConfig {
    shuffle: boolean;
    repeatMode: RepeatMode;
}

export type PlaybackControlId =
    | "previous"
    | "playPause"
    | "next"
    | "shuffle"
    | "repeat"
    | "search"
    | "savePlaylist"
    | "toggleLibrary"
    | "spacer";

export interface UIControlLayout<T extends string> {
    shown: T[];
}

export interface UISettingsConfig {
    playbackControlsEnabled: boolean;
    playback: UIControlLayout<PlaybackControlId>;
}

export type MusicThemeSetting = MusicThemeName;

export interface MusicBackgroundSettings {
    color: string;
    glassEnabled: boolean;
}

export interface MusicAppearanceSettings {
    background: MusicBackgroundSettings;
    theme: MusicThemeSetting;
}

export interface AppSettings {
    state: {
        sidebarWidth: number;
        isSidebarOpen: boolean;
        panels: Record<string, number>;
    };
    library: {
        paths: string[];
        autoScanOnStart: boolean;
        lastScanTime: number;
    };
    general: {
        playlistStyle: PlaylistStyle;
        showHints: boolean;
        showTitleBarOnHover: boolean;
        globalHotkeyEnabled: boolean;
        globalHotkey: KeyboardEventCodeHotkey | null;
    };
    registration: {
        isRegistered: boolean;
        registrationType?: "legendkit" | "standalone";
    };
    overlay: OverlaySettingsConfig;
    appearance: MusicAppearanceSettings;
    playback: PlaybackSettingsConfig;
    providers: {
        spotify: SpotifySettingsConfig;
        appleMusic: AppleMusicSettingsConfig;
    };
    ai: AISettingsConfig;
    ui: UISettingsConfig;
    uniqueId: string;
    isAuthed: boolean;
}

export const defaultMusicBackground: MusicBackgroundSettings = {
    color: "#00000044",
    glassEnabled: true,
};

export const defaultMusicAppearance: MusicAppearanceSettings = {
    background: defaultMusicBackground,
    theme: "dark",
};

function isColor(value: unknown): value is string {
    if (typeof value !== "string") {
        return false;
    }

    if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)) {
        return true;
    }

    return /^rgba?\(\s*(25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(25[0-5]|2[0-4]\d|1?\d?\d)(\s*,\s*(0|1|0?\.\d+))?\s*\)$/i.test(value);
}

function normalizeMusicBackgroundColor(background: Record<string, unknown>): string {
    if (isColor(background.color)) {
        return background.color;
    }

    const source = background.source;
    if (source && typeof source === "object" && !Array.isArray(source)) {
        const sourceRecord = source as Record<string, unknown>;
        if (sourceRecord.type === "color" && isColor(sourceRecord.color)) {
            return sourceRecord.color;
        }
    }

    const tint = background.tint;
    if (tint && typeof tint === "object" && !Array.isArray(tint)) {
        const tintRecord = tint as Record<string, unknown>;
        if (tintRecord.enabled === true && isColor(tintRecord.color)) {
            return tintRecord.color;
        }
    }

    return defaultMusicBackground.color;
}

export function normalizeMusicAppearanceSettings(value: unknown): MusicAppearanceSettings {
    const settings = value && typeof value === "object" ? value as Partial<MusicAppearanceSettings> : {};
    const background = settings.background && typeof settings.background === "object" && !Array.isArray(settings.background)
        ? settings.background as unknown as Record<string, unknown>
        : {};

    return {
        background: {
            color: normalizeMusicBackgroundColor(background),
            glassEnabled: typeof background.glassEnabled === "boolean"
                ? background.glassEnabled
                : defaultMusicBackground.glassEnabled,
        },
        theme: isMusicThemeName(settings.theme)
            ? settings.theme
            : defaultMusicAppearance.theme,
    };
}

export const settings$ = createObservableFile<AppSettings>({
    filename: "settings",
    initialValue: {
        // State
        state: {
            sidebarWidth: 140,
            isSidebarOpen: true,
            panels: {},
        },
        library: {
            paths: [],
            autoScanOnStart: true,
            lastScanTime: 0,
        },
        // General settings
        general: {
            playlistStyle: "compact",
            showHints: true,
            showTitleBarOnHover: true,
            globalHotkeyEnabled: false,
            globalHotkey: "Cmd+Shift+L",
        },
        // Registration settings
        registration: {
            isRegistered: false,
        },
        overlay: {
            enabled: true,
            displayDurationSeconds: 2.5,
            position: {
                vertical: "bottom",
                horizontal: "center",
            },
        },
        appearance: defaultMusicAppearance,
        playback: {
            shuffle: false,
            repeatMode: "off",
        },
        providers: {
            spotify: {
                enabled: false,
                clientId: "",
                expiresAt: 0,
                displayName: "",
                product: "",
            },
            appleMusic: {
                enabled: false,
                connected: false,
                storefront: "",
                userName: "",
                subscription: "",
            },
        },
        ai: {
            defaultSources: [...AI_SOURCE_IDS],
            playlistSourceOverrides: {},
            providers: { ...defaultAIProviders },
            toolbarEnabled: false,
        },
        ui: {
            playbackControlsEnabled: true,
            playback: {
                shown: [
                    "previous",
                    "playPause",
                    "next",
                    "spacer",
                    "search",
                    "savePlaylist",
                    "toggleLibrary",
                ],
            },
        },
        uniqueId: "",
        isAuthed: false,
    },
    subfolder: "data",
});

export function ensureMusicAppearanceSettings() {
    const current = settings$.appearance.get();
    const normalized = normalizeMusicAppearanceSettings(current);
    if (JSON.stringify(current) !== JSON.stringify(normalized)) {
        settings$.appearance.set(normalized);
    }
    return normalized;
}

export function ensureMusicProviderSettings() {
    if (!settings$.providers.peek()) {
        settings$.providers.set({
            spotify: {
                enabled: false,
                clientId: "",
                expiresAt: 0,
                displayName: "",
                product: "",
            },
            appleMusic: {
                enabled: false,
                connected: false,
                storefront: "",
                userName: "",
                subscription: "",
            },
        });
    }
    const currentAI = settings$.ai.peek();
    const normalizedAI = normalizeAISettings(currentAI);
    if (JSON.stringify(currentAI) !== JSON.stringify(normalizedAI)) {
        settings$.ai.set(normalizedAI);
    }
}

export function normalizeAISources(value: unknown, fallback: readonly MusicProviderId[] = AI_SOURCE_IDS): AITrackSources {
    if (!Array.isArray(value)) return [...fallback];
    const sources = AI_SOURCE_IDS.filter((source) => value.includes(source));
    return sources.length > 0 ? sources : [...fallback];
}

export function normalizeAISettings(value: unknown): AISettingsConfig {
    const current = value && typeof value === "object" && !Array.isArray(value)
        ? value as {
            defaultSources?: unknown;
            playlistSourceOverrides?: unknown;
            providers?: { claude?: unknown; codex?: unknown };
            source?: unknown;
            toolbarEnabled?: unknown;
        }
        : undefined;
    const legacyDefault = current?.source === "any" ? AI_SOURCE_IDS : [current?.source];
    return {
        defaultSources: normalizeAISources(current?.defaultSources ?? legacyDefault, AI_SOURCE_IDS),
        playlistSourceOverrides: normalizePlaylistSourceOverrides(current?.playlistSourceOverrides),
        providers: {
            claude: typeof current?.providers?.claude === "boolean" ? current.providers.claude : defaultAIProviders.claude,
            codex: typeof current?.providers?.codex === "boolean" ? current.providers.codex : defaultAIProviders.codex,
        },
        toolbarEnabled: typeof current?.toolbarEnabled === "boolean" ? current.toolbarEnabled : false,
    };
}

function normalizePlaylistSourceOverrides(value: unknown): Record<string, AITrackSources> {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value)
        .map(([playlistId, sources]) => [playlistId, normalizeAISources(sources, [])] as const)
        .filter(([, sources]) => sources.length > 0));
}

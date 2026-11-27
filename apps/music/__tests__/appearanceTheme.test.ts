import {
    AI_SOURCE_IDS,
    defaultMusicBackground,
    normalizeAISettings,
    normalizeAISources,
    normalizeMusicAppearanceSettings,
} from "../src/systems/Settings";
import {
    getMusicTheme,
    getMusicWindowAppearance,
    isMusicThemeName,
    musicThemeOptions,
} from "../src/theme/musicThemes";

describe("music appearance themes", () => {
    it("offers Light, Dark, and Auto and resolves Auto from the system", () => {
        expect(musicThemeOptions).toEqual([
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
            { label: "Auto", value: "auto" },
        ]);
        expect(getMusicTheme("dark").appearance).toBe("dark");
        expect(getMusicTheme("light", "dark").appearance).toBe("light");
        expect(getMusicTheme("auto", "dark").appearance).toBe("dark");
        expect(getMusicTheme("auto", "light").appearance).toBe("light");
        expect(getMusicWindowAppearance("auto")).toBe("system");
        expect(normalizeMusicAppearanceSettings({ theme: "auto" }).theme).toBe("auto");
    });

    it("falls back to the dark theme for invalid theme names", () => {
        expect(isMusicThemeName("grey")).toBe(false);
        expect(getMusicTheme("grey").name).toBe("dark");
    });

    it("normalizes missing music appearance settings", () => {
        expect(normalizeMusicAppearanceSettings({ theme: "" })).toEqual({
            background: defaultMusicBackground,
            theme: "dark",
        });
    });

    it("accepts alpha in hex or rgba background colors", () => {
        expect(
            normalizeMusicAppearanceSettings({
                background: {
                    color: "rgba(0, 0, 0, 0.27)",
                    glassEnabled: false,
                },
                theme: "light",
            }),
        ).toEqual({
            background: {
                color: "rgba(0, 0, 0, 0.27)",
                glassEnabled: false,
            },
            theme: "light",
        });

        expect(
            normalizeMusicAppearanceSettings({
                background: {
                    color: "#00000044",
                    glassEnabled: true,
                },
                theme: "dark",
            }),
        ).toEqual({
            background: {
                color: "#00000044",
                glassEnabled: true,
            },
            theme: "dark",
        });
    });

    it("migrates old color-source or tint settings into one background color", () => {
        expect(
            normalizeMusicAppearanceSettings({
                background: {
                    glassEnabled: true,
                    opacity: 0.8,
                    source: {
                        color: "#101014cc",
                        type: "color",
                    },
                    tint: {
                        color: "#00000044",
                        enabled: true,
                    },
                },
                theme: "dark",
            }),
        ).toEqual({
            background: {
                color: "#101014cc",
                glassEnabled: true,
            },
            theme: "dark",
        });
    });

    it("falls back to the default background color for invalid colors", () => {
        expect(
            normalizeMusicAppearanceSettings({
                background: {
                    color: "transparent",
                    glassEnabled: true,
                },
                theme: "dark",
            }).background.color,
        ).toBe(defaultMusicBackground.color);
    });
});

describe("AI music sources", () => {
    it("normalizes multiple sources in stable provider order", () => {
        expect(normalizeAISources(["appleMusic", "local", "local"])).toEqual(["local", "appleMusic"]);
    });

    it("falls back to every source for a missing legacy selection", () => {
        expect(normalizeAISources(undefined)).toEqual(AI_SOURCE_IDS);
    });

    it("migrates a legacy single-source preference", () => {
        expect(normalizeAISettings({ source: "spotify" })).toEqual({
            defaultSources: ["spotify"],
            playlistSourceOverrides: {},
            providers: { claude: false, codex: true },
            toolbarEnabled: false,
        });
    });

    it("preserves existing preferences and normalizes each provider independently", () => {
        const current = {
            toolbarEnabled: true,
            defaultSources: ["local", "appleMusic"],
            playlistSourceOverrides: { queue: ["spotify"] },
            providers: { claude: true, codex: false },
        };
        expect(normalizeAISettings(current)).toEqual(current);
        expect(normalizeAISettings({ ...current, providers: { codex: false } }).providers)
            .toEqual({ claude: false, codex: false });
        expect(normalizeAISettings({ ...current, providers: { codex: "off" } }).providers)
            .toEqual({ claude: false, codex: true });
    });
});

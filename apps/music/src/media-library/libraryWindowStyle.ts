import { getLegendDisplayTheme } from "@legend-apps/theme";
import type { NavigatorWindowOptions } from "@legendapp/spark/windows";
import { processColor } from "react-native";
import { defaultMusicBackground } from "../systems/Settings";
import type { getMusicWindowAppearance, MusicTheme } from "../theme/musicThemes";

export const LIBRARY_SIDEBAR_WIDTH = 220;
export const MEDIA_LIBRARY_DEFAULT_WIDTH = 640;
export const MEDIA_LIBRARY_DEFAULT_HEIGHT = 600;
const SPLIT_DIVIDER_WIDTH = 1;

// The window opens at the saved size; sizing the panes from it keeps the track list bounded until AppKit reports its own metrics.
export function getLibraryInitialPaneMetrics({ width, height }: { width: number; height: number }) {
    const windowWidth = width > 0 ? width : MEDIA_LIBRARY_DEFAULT_WIDTH;
    const windowHeight = height > 0 ? height : MEDIA_LIBRARY_DEFAULT_HEIGHT;
    return {
        sidebarWidth: LIBRARY_SIDEBAR_WIDTH,
        sidebarHeight: windowHeight,
        contentWidth: Math.max(0, windowWidth - LIBRARY_SIDEBAR_WIDTH - SPLIT_DIVIDER_WIDTH),
        contentHeight: windowHeight,
    };
}

// AppKit's light sidebar glass brightens its trailing ~54 pt, so Light chrome lays the tint over a near-opaque gray matching that glass.
const LIGHT_GLASS_GRAY = 0x88;
const LIGHT_GLASS_OPACITY = 0.95;

// Spark's native glass takes #RRGGBBAA, while the saved Music tint may be any color Settings accepts, in any case.
export function getLibraryChromeTint(color: string, appearance: MusicTheme["appearance"]): string {
    const argb = processColor(color.toLowerCase());
    if (typeof argb !== "number") {
        return getLibraryChromeTint(defaultMusicBackground.color, appearance);
    }
    let alpha = (argb >>> 24) / 255;
    let rgb = [16, 8, 0].map(shift => (argb >>> shift) & 255);
    if (appearance === "light") {
        const tintAlpha = alpha;
        alpha = tintAlpha + LIGHT_GLASS_OPACITY * (1 - tintAlpha);
        rgb = rgb.map(channel => (channel * tintAlpha + LIGHT_GLASS_GRAY * LIGHT_GLASS_OPACITY * (1 - tintAlpha)) / alpha);
    }
    return `#${[...rgb, alpha * 255].map(value => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

// Light glass rows sit on that near-opaque chrome, and a selected row adds the list's 10% white highlight, so rows take
// the ink whose weaker contrast across both backgrounds is higher.
export function getLibraryLightGlassInk(chromeTint: string): string {
    const luminance = (highlight: number) => {
        const [r, g, b] = [1, 3, 5].map(i => {
            const chrome = parseInt(chromeTint.slice(i, i + 2), 16) / 255;
            const channel = chrome + (1 - chrome) * highlight;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return 1.05 / (luminance(0.1) + 0.05) > (luminance(0) + 0.05) / 0.05 ? "text-white" : "text-black";
}

export function createLibraryWindowStyle(theme: MusicTheme, appearance: ReturnType<typeof getMusicWindowAppearance>, glassEnabled: boolean): NavigatorWindowOptions {
    // The library panes use the shared Uniwind background tokens.
    const { colors } = getLegendDisplayTheme(theme.appearance);
    return {
        appearance,
        // Clear with glass on, so the library's Liquid Glass chrome shows what is behind the window.
        backgroundColor: glassEnabled ? "#00000000" : theme.colors.background.secondary,
        macos: {
            startupSplitView: {
                appearance: theme.appearance,
                backgroundColor: colors.background,
                sidebarBackgroundColor: colors.surface,
                sidebarWidth: LIBRARY_SIDEBAR_WIDTH,
                sidebarMinWidth: LIBRARY_SIDEBAR_WIDTH,
                contentMinWidth: 360,
            },
            // Window open and restyle calls replace the registered macOS options, so keep the whole title bar here.
            titleBar: {
                contentLayout: "fullSize",
                transparent: true,
                titleVisibility: "hidden",
            },
            toolbar: {
                style: "automatic"
            }
        }
    };
}

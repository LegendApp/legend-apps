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

// Spark takes #RRGGBBAA, while Settings also accepts functional colors and preserves their casing.
export function getLibraryChromeTint(color: string): string {
    const argb = processColor(color.toLowerCase());
    if (typeof argb !== "number") {
        return getLibraryChromeTint(defaultMusicBackground.color);
    }
    const rgba = ((argb << 8) | (argb >>> 24)) >>> 0;
    return `#${rgba.toString(16).padStart(8, "0")}`;
}

// Estimate the tinted Light material from its sampled neutral gray. The selected row adds a 10% white highlight.
export function getLibraryLightGlassInk(chromeTint: string): string {
    const alpha = parseInt(chromeTint.slice(7), 16) / 255;
    const luminance = (highlight: number) => {
        const [r, g, b] = [1, 3, 5].map(i => {
            const tint = parseInt(chromeTint.slice(i, i + 2), 16);
            const chrome = (tint * alpha + 0x88 * (1 - alpha)) / 255;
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

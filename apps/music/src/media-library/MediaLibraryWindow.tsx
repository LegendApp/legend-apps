import { PortalProvider } from "@gorhom/portal";
import { useValue } from "@legendapp/state/react";
import { cn } from "@legendapp/spark/ui/classnames";
import { SidebarSplitView, } from "@legendapp/spark/ui/split-view";
import { setWindowOptions, showWindow } from "@legendapp/spark/windows";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LayoutChangeEvent } from "react-native";
import { Platform, StyleSheet, useColorScheme, View } from "react-native";
import { DragDropProvider } from "../components/dnd";
import { MediaLibraryView } from "../components/MediaLibrary";
import { MediaLibrarySidebar } from "../components/MediaLibrary/Sidebar";
import { TrackList } from "../components/MediaLibrary/TrackList";
import { ToastProvider } from "../components/Toast";
import { TooltipProvider } from "../components/TooltipProvider";
import { HiddenTextInput } from "../systems/keyboard/HookKeyboard";
import { normalizeMusicAppearanceSettings, settings$ } from "../systems/Settings";
import { stateSaved$ } from "../systems/State";
import { ThemeProvider } from "../theme/ThemeProvider";
import { getMusicTheme, getMusicWindowAppearance } from "../theme/musicThemes";
import { WindowProvider, WindowsNavigator } from "../windows";
import { createLibraryWindowStyle, getLibraryInitialPaneMetrics, getLibraryChromeTint, getLibraryLightGlassInk, LIBRARY_SIDEBAR_WIDTH } from "./libraryWindowStyle";
const MEDIA_LIBRARY_WINDOW_ID = WindowsNavigator.getId("MediaLibraryWindow");
export default function MediaLibraryWindow() {
    const isMacOS = Platform.OS === "macos";
    const appearanceSettings = normalizeMusicAppearanceSettings(useValue(settings$.appearance));
    const musicTheme = getMusicTheme(appearanceSettings.theme, useColorScheme());
    const windowAppearance = getMusicWindowAppearance(appearanceSettings.theme);
    const { glassEnabled } = appearanceSettings.background;
    const tintColor = getLibraryChromeTint(appearanceSettings.background.color);
    const lightGlass = glassEnabled && musicTheme.appearance === "light";
    const sharedGlass = isMacOS && lightGlass && Number.parseInt(String(Platform.Version), 10) >= 26;
    const windowShownRef = useRef(false);
    const [initialPaneMetrics] = useState(() => getLibraryInitialPaneMetrics(stateSaved$.libraryWindowSize.peek()));
    const updateWindowStyle = useCallback(() => setWindowOptions(MEDIA_LIBRARY_WINDOW_ID, createLibraryWindowStyle(musicTheme, windowAppearance, glassEnabled)), [glassEnabled, musicTheme, windowAppearance]);
    const handleLayout = useCallback((event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) {
            stateSaved$.libraryWindowSize.set({ width: Math.round(width), height: Math.round(height) });
        }
    }, []);
    const handleSplitViewReady = useCallback(() => {
        if (!windowShownRef.current) {
            windowShownRef.current = true;
            updateWindowStyle()
                .then(() => showWindow(MEDIA_LIBRARY_WINDOW_ID))
                .catch((error: unknown) => {
                windowShownRef.current = false;
                console.error("Failed to show media library window:", error);
            });
        }
    }, [updateWindowStyle]);
    useEffect(() => {
        updateWindowStyle().catch((error: unknown) => {
            console.error("Failed to update media library window style:", error);
        });
    }, [updateWindowStyle]);
    return (<WindowProvider id={MEDIA_LIBRARY_WINDOW_ID}>
            <ThemeProvider>
                <HiddenTextInput />
                <PortalProvider>
                    <TooltipProvider>
                        <DragDropProvider>
                            {isMacOS ? (<SidebarSplitView appearance={windowAppearance} className={cn(!glassEnabled && "bg-background-primary")} contentGlassTint={glassEnabled ? { color: tintColor } : undefined} contentGlassUnderSidebar={sharedGlass} contentMinWidth={360} dividerColor={glassEnabled ? "#00000000" : undefined} initialPaneMetrics={initialPaneMetrics} onLayout={handleLayout} onResize={event => { if (event.phase === "ready") handleSplitViewReady(); }} sidebarMinWidth={LIBRARY_SIDEBAR_WIDTH} style={styles.root}
                                  sidebar={<View className={cn("min-w-0 flex-1", !glassEnabled && "bg-background-secondary")} style={[styles.sidebarPane, glassEnabled && !sharedGlass && { backgroundColor: tintColor }]}><MediaLibrarySidebar glassNavigation={sharedGlass} navTextClassName={lightGlass && !sharedGlass ? getLibraryLightGlassInk(tintColor) : undefined} /></View>}
                                  content={<View className="min-w-0 flex-1 bg-background-primary" style={glassEnabled && styles.contentChrome}><ToastProvider><TrackList /></ToastProvider></View>}
                                />) : (<MediaLibraryView />)}
                        </DragDropProvider>
                    </TooltipProvider>
                </PortalProvider>
            </ThemeProvider>
        </WindowProvider>);
}
// The window has no toolbar, so this is the plain native title bar around the traffic lights.
const TITLE_BAR_HEIGHT = 32;

const styles = StyleSheet.create({
    contentChrome: {
        marginTop: TITLE_BAR_HEIGHT,
    },
    root: {
        flex: 1,
    },
    sidebarPane: {
        paddingTop: TITLE_BAR_HEIGHT,
    },
});

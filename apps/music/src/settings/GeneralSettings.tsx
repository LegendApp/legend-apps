import { useValue } from "@legendapp/state/react";
import { HotkeyCapture } from "@legendapp/spark/shortcuts/commands";
import { Button } from "@legendapp/spark/ui";
import { Linking, PlatformColor, StyleSheet, Text, View } from "react-native";

import { SettingsRow, SettingsSection, SettingsSwitchRow } from "./components";
import { globalHotkeyStatus$ } from "../systems/GlobalHotkey";
import { settings$ } from "../systems/Settings";
import { state$ } from "../systems/State";
import packageJson from "../../package.json";

export function GeneralSettingsContent() {
    const showHints = useValue(settings$.general.showHints);
    const showTitleBarOnHover = useValue(settings$.general.showTitleBarOnHover);
    const globalHotkeyEnabled = useValue(settings$.general.globalHotkeyEnabled);
    const globalHotkey = useValue(settings$.general.globalHotkey);
    const globalHotkeyError = useValue(globalHotkeyStatus$.error);

    return (
        <>
            <SettingsSection title="Appearance">
                <SettingsSwitchRow
                    label="Display Hints"
                    description="Toggle contextual hints like the media library status bar"
                    value={showHints}
                    onValueChange={(value) => settings$.general.showHints.set(value)}
                />
                <SettingsSwitchRow
                    label="Show Titlebar on Hover"
                    description="Reveal macOS window controls when hovering near the top edge"
                    value={showTitleBarOnHover}
                    onValueChange={(value) => settings$.general.showTitleBarOnHover.set(value)}
                />
            </SettingsSection>

            <SettingsSection title="Shortcuts">
                <SettingsSwitchRow
                    label="Global Hotkey"
                    description="Show the main window from anywhere"
                    value={globalHotkeyEnabled}
                    onValueChange={(value) => settings$.general.globalHotkeyEnabled.set(value)}
                />
                <SettingsRow label="Shortcut">
                    <View className="flex-col items-end gap-2">
                        <HotkeyCapture
                            value={globalHotkey}
                            onChange={(next) => settings$.general.globalHotkey.set(next)}
                            onCaptureChange={(isCapturing) => state$.listeningForKeyPress.set(isCapturing)}
                            disabled={!globalHotkeyEnabled}
                            className={globalHotkeyError ? "border-red-400" : undefined}
                        />
                        {globalHotkeyError ? (
                            <Text className="text-xs text-red-200">{globalHotkeyError}</Text>
                        ) : null}
                    </View>
                </SettingsRow>
            </SettingsSection>

            <SettingsSection title="About">
                <SettingsRow label="Version">
                    <Text style={styles.value}>{packageJson.version}</Text>
                </SettingsRow>
                <SettingsRow label="Feedback" description="Found a bug or have an idea? Open an issue on GitHub.">
                    <Button onPress={() => Linking.openURL("https://github.com/LegendApp/legend-music/issues/new")}>
                        Report an Issue
                    </Button>
                </SettingsRow>
            </SettingsSection>
        </>
    );
}

const styles = StyleSheet.create({
    value: { color: PlatformColor("secondaryLabelColor"), fontSize: 13 },
});

import { getMusicTheme } from "../../theme/musicThemes";
import { createLibraryWindowStyle } from "../libraryWindowStyle";

// Opening and restyling the window replaces its registered `macos` options, so the style must carry the whole title bar.
test("keeps the library title bar transparent and untitled over the full-size content", () => {
    const style = createLibraryWindowStyle(getMusicTheme("dark"), "dark", true);

    expect(style.macos?.titleBar).toEqual({ contentLayout: "fullSize", transparent: true, titleVisibility: "hidden" });
});

test("starts the native library window in the system appearance for Auto", () => {
    const style = createLibraryWindowStyle(getMusicTheme("auto", "light"), "system", true);

    expect(style.appearance).toBe("system");
    expect(style.macos?.startupSplitView?.appearance).toBe("light");
});

test("clears the library window behind glass and keeps it opaque with glass off", () => {
    const theme = getMusicTheme("dark");

    expect(createLibraryWindowStyle(theme, "dark", true).backgroundColor).toBe("#00000000");
    expect(createLibraryWindowStyle(theme, "dark", false).backgroundColor).toBe(theme.colors.background.secondary);
});

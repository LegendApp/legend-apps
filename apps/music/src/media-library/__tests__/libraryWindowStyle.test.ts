import { getMusicTheme } from "../../theme/musicThemes";
import { createLibraryWindowStyle, getLibraryChromeTint, getLibraryLightGlassInk } from "../libraryWindowStyle";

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

test("passes every saved tint form to Spark's glass as #RRGGBBAA, unchanged in Dark", () => {
    expect(getLibraryChromeTint("#00000044", "dark")).toBe("#00000044");
    expect(getLibraryChromeTint("#123456", "dark")).toBe("#123456ff");
    expect(getLibraryChromeTint("rgb(255, 0, 128)", "dark")).toBe("#ff0080ff");
    expect(getLibraryChromeTint("rgba(0, 0, 0, 0)", "dark")).toBe("#00000000");
});

test("lays the tint over near-opaque glass gray in Light, keeping opaque tints as saved", () => {
    expect(getLibraryChromeTint("#00000044", "light")).toBe("#626262f6");
    expect(getLibraryChromeTint("rgba(0, 0, 0, 0)", "light")).toBe("#888888f2");
    expect(getLibraryChromeTint("rgb(255, 0, 128)", "light")).toBe("#ff0080ff");
});

test("reads saved functional tints in any case and falls back to the default when React Native cannot parse one", () => {
    expect(getLibraryChromeTint("RGBA(37, 99, 235, 0.6)", "dark")).toBe("#2563eb99");
    expect(getLibraryChromeTint("RGB(255, 0, 128)", "dark")).toBe("#ff0080ff");
    expect(getLibraryChromeTint("RGBA(37, 99, 235, 0.6)", "light")).toBe(getLibraryChromeTint("rgba(37, 99, 235, 0.6)", "light"));
    expect(getLibraryChromeTint("not-a-color", "dark")).toBe("#00000044");
});

test("gives Light glass rows the ink with the better contrast on both the plain and the selected row", () => {
    expect(getLibraryLightGlassInk(getLibraryChromeTint("#00000044", "light"))).toBe("text-white");
    expect(getLibraryLightGlassInk(getLibraryChromeTint("rgba(37, 99, 235, 0.6)", "light"))).toBe("text-black");
    expect(getLibraryLightGlassInk(getLibraryChromeTint("#ffffff", "light"))).toBe("text-black");
    expect(getLibraryLightGlassInk(getLibraryChromeTint("rgb(20, 20, 60)", "light"))).toBe("text-white");
});

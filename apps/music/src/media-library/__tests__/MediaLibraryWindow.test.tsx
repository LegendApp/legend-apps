// @ts-nocheck Native surfaces and child panes are mocked; this checks the split view's initial pane sizes.
const React = require("react");
const { act, create } = require("react-test-renderer");

const splitViews = [];
jest.mock("@legendapp/spark/ui/split-view", () => ({
    SidebarSplitView: (props) => {
        splitViews.push(props);
        return null;
    },
}));
jest.mock("@gorhom/portal", () => ({ PortalProvider: ({ children }) => children }));
jest.mock("../../components/dnd", () => ({ DragDropProvider: ({ children }) => children }));
jest.mock("../../components/MediaLibrary", () => ({ MediaLibraryView: () => null }));
jest.mock("../../components/MediaLibrary/Sidebar", () => ({ MediaLibrarySidebar: () => null }));
jest.mock("../../components/MediaLibrary/TrackList", () => ({ TrackList: () => null }));
jest.mock("../../components/Toast", () => ({ ToastProvider: ({ children }) => children }));
jest.mock("../../components/TooltipProvider", () => ({ TooltipProvider: ({ children }) => children }));
jest.mock("../../systems/keyboard/HookKeyboard", () => ({ HiddenTextInput: () => null }));
jest.mock("../../theme/ThemeProvider", () => ({ ThemeProvider: ({ children }) => children }));
jest.mock("../../windows", () => ({
    WindowProvider: ({ children }) => children,
    WindowsNavigator: { getId: (key) => key },
}));
jest.mock("react-native", () => ({
    ...jest.requireActual("../../../jest/mocks/reactNativeMock.cjs"),
    Platform: { OS: "macos", Version: "27.2.1", select: (options) => options.macos ?? options.default },
}));

const { settings$ } = require("../../systems/Settings");
const { stateSaved$ } = require("../../systems/State");
const MediaLibraryWindow = require("../MediaLibraryWindow").default;

test("sizes the library panes from the saved window size before native metrics arrive", async () => {
    stateSaved$.libraryWindowSize.set({ width: 856, height: 960 });
    let tree;
    await act(() => {
        tree = create(React.createElement(MediaLibraryWindow));
    });

    expect(splitViews.at(-1).initialPaneMetrics).toEqual({
        sidebarWidth: 220,
        sidebarHeight: 960,
        contentWidth: 635,
        contentHeight: 960,
    });
    await act(() => tree.unmount());
});

test("puts Music's tint on the native content glass and clears the divider only while glass is enabled", async () => {
    // A saved functional color must reach Spark as the hex it validates, keeping its alpha.
    settings$.appearance.background.set({ color: "rgba(255, 0, 0, 0.5)", glassEnabled: true });
    let tree;
    await act(() => {
        tree = create(React.createElement(MediaLibraryWindow));
    });
    expect(splitViews.at(-1).contentGlassTint).toEqual({ color: "#ff000080" });
    expect(splitViews.at(-1).dividerColor).toBe("#00000000");

    await act(() => settings$.appearance.background.color.set("rgb(0, 128, 255)"));
    expect(splitViews.at(-1).contentGlassTint).toEqual({ color: "#0080ffff" });
    expect(settings$.appearance.background.color.peek()).toBe("rgb(0, 128, 255)");

    await act(() => settings$.appearance.background.color.set("RGBA(37, 99, 235, 0.6)"));
    expect(splitViews.at(-1).contentGlassTint).toEqual({ color: "#2563eb99" });
    expect(settings$.appearance.background.color.peek()).toBe("RGBA(37, 99, 235, 0.6)");

    await act(() => settings$.appearance.background.glassEnabled.set(false));
    expect(splitViews.at(-1).contentGlassTint).toBeUndefined();
    expect(splitViews.at(-1).dividerColor).toBeUndefined();
    await act(() => tree.unmount());
});

test("enables the sidebar row surfaces only over the shared Light glass", async () => {
    settings$.appearance.set({ background: { color: "#00000044", glassEnabled: true }, theme: "light" });
    let tree;
    await act(() => {
        tree = create(React.createElement(MediaLibraryWindow));
    });
    const sidebar = () => splitViews.at(-1).sidebar.props.children.props;
    expect(splitViews.at(-1).contentGlassUnderSidebar).toBe(true);
    expect(splitViews.at(-1).contentGlassTint).toEqual({ color: "#00000044" });
    expect(sidebar().glassNavigation).toBe(true);
    expect(sidebar().navTextClassName).toBeUndefined();

    await act(() => settings$.appearance.background.color.set("#ffffff"));
    expect(sidebar().glassNavigation).toBe(true);
    expect(splitViews.at(-1).contentGlassTint).toEqual({ color: "#ffffffff" });

    await act(() => settings$.appearance.background.glassEnabled.set(false));
    expect(splitViews.at(-1).contentGlassUnderSidebar).toBe(false);
    expect(sidebar().glassNavigation).toBe(false);
    expect(sidebar().navTextClassName).toBeUndefined();

    await act(() => settings$.appearance.set({ background: { color: "#00000044", glassEnabled: true }, theme: "dark" }));
    expect(splitViews.at(-1).contentGlassUnderSidebar).toBe(false);
    expect(sidebar().glassNavigation).toBe(false);
    expect(sidebar().navTextClassName).toBeUndefined();
    await act(() => tree.unmount());
});

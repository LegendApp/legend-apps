// @ts-nocheck Native surfaces are controlled; application components use strict React Compiler output.
const createHarness = require("./helpers/musicRenderHarness.cjs");

test("streaming selection updates only its previous and next buttons without stale actions", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const h = createHarness();
    const { React, act, create, providerLibrary$, providerPlaylists, libraryUI$ } = h;
    const Sidebar = h.getMediaLibrarySidebar();
    const buttons = () => tree.root.findAllByType("button").filter((node) => node.props.children?.[0]?.type === "badge" && node.props.onDoubleClick);
    let tree;
    try {
        await act(() => { tree = create(React.createElement(Sidebar)); });
        const firstClick = buttons()[0].props.onClick;
        h.resetCounts();
        for (let i = 1; i <= 5; i++) {
            await act(() => providerLibrary$.selectedPlaylist.set(providerPlaylists[i]));
            expect(buttons().filter((node) => node.props.className.split(" ").includes("bg-white/10"))).toHaveLength(1);
        }
        expect(h.getCounts()["ProviderButton"]).toBe(10);
        expect(h.getCounts()["MediaLibrary.Sidebar.render"] ?? 0).toBe(0);
        await act(() => providerLibrary$.selectedPlaylist.set(null));
        expect(buttons().some((node) => node.props.className.split(" ").includes("bg-white/10"))).toBe(false);
        await act(() => firstClick());
        expect(providerLibrary$.selectedPlaylist.id.peek()).toBe("p0");
        await act(() => buttons()[1].props.onDoubleClick());
        expect(h.actions.at(-1)).toEqual(["append", h.tracks.slice(0, 2)]);
        await act(() => libraryUI$.selectedView.set("songs"));
        expect(buttons().every((node) => !node.props.className.split(" ").includes("bg-white/10"))).toBe(true);
    } finally {
        if (tree) await act(() => tree.unmount());
        log.mockRestore();
    }
});

test("sidebar headings preserve the original line heights and center compact glass labels", async () => {
    const { twMerge } = require("tailwind-merge");
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const { React, act, create, getMediaLibrarySidebar } = createHarness();
    const Sidebar = getMediaLibrarySidebar();
    const heading = (label) => tree.root.findAllByType("text").find((node) => node.props.children === label);
    let tree;
    try {
        await act(() => { tree = create(React.createElement(Sidebar)); });
        const originalHeading = "text-xs font-semibold text-white/40 uppercase tracking-wider";
        const headings = [
            ["Library", "h-6 px-2 leading-6"],
            ["Playlists", ""],
            ["Streaming Playlists", "h-7 px-2 leading-7"],
            ["Sources", "h-6 px-2 leading-6"],
        ];
        for (const [label, layout] of headings) {
            expect(twMerge(heading(label).props.className).split(" ").sort()).toEqual(
                [originalHeading, layout].filter(Boolean).join(" ").split(" ").sort(),
            );
        }

        await act(() => tree.update(React.createElement(Sidebar, { glassNavigation: true })));
        for (const label of ["Library", "Playlists", "Sources"]) {
            const text = heading(label);
            expect(text.props.className).toContain("text-black");
            const pill = text.parent;
            expect(pill.type).toBe("view");
            expect(pill.props.className.split(" ")).toEqual(expect.arrayContaining([
                "items-center", "justify-center", "px-2", "rounded-md", "bg-white/50",
            ]));
        }
        expect(twMerge(heading("Streaming Playlists").props.className)).toBe(
            "px-2 text-xs font-semibold uppercase tracking-wider rounded-md bg-white/50 text-black h-5 self-start leading-5 mt-1 mb-1",
        );
    } finally {
        if (tree) await act(() => tree.unmount());
        log.mockRestore();
    }
});

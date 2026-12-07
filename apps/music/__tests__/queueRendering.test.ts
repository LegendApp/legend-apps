// @ts-nocheck Native surfaces are controlled; application components use strict React Compiler output.
const createHarness = require("./helpers/musicRenderHarness.cjs");

test("queue appends preserve visible rows while edits, reorder, and retained actions stay current", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const previousFrame = global.requestAnimationFrame;
    global.requestAnimationFrame = () => 1;
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const h = createHarness();
    const { React, act, create, queue$, setQueue, tracks, TrackItem } = h;
    const Playlist = h.getPlaylist();
    let tree;
    try {
        await act(() => { tree = create(React.createElement(Playlist)); });
        const initialDrop = tree.root.findAllByType("drop-zone").find((node) => node.props.id === "playlist-drop-1").props.onDrop;
        h.resetCounts();
        for (let i = 0; i < 5; i++) {
            await act(() => {
                const added = { ...tracks[0], id: `added${i}`, queueEntryId: `added${i}` };
                const length = queue$.tracks.peek().length;
                setQueue([...queue$.tracks.peek(), added], [{ type: "splice", index: length, deleteCount: 0, insertCount: 1 }]);
            });
        }
        expect(h.getListData()).toHaveLength(25);
        expect(h.getCounts()["TrackItem.render"] ?? 0).toBe(0);
        await act(() => initialDrop({ data: { type: "playlist-track", queueEntryId: "added4" } }));
        expect(h.actions).toContainEqual(["reorder", 24, 1]);

        h.resetCounts();
        await act(() => setQueue(queue$.tracks.peek().map((track, index) => index === 0
            ? { ...track, title: "Edited title", filePath: "/music/edited.mp3", isMissing: true }
            : track), [{ type: "update", index: 0, count: 1, layout: "preserve" }]));
        expect(h.getCounts()["TrackItem.render"]).toBe(1);
        expect(tree.root.findAllByType(TrackItem)[0].props.track).toMatchObject({ title: "Edited title", isMissing: true });
        expect(tree.root.findAllByType("track-drag")[0].props.tracks[0].title).toBe("Edited title");

        await act(() => {
            const current = queue$.tracks.peek();
            setQueue([current[1], current[0], ...current.slice(2)], [{ type: "move", from: 0, to: 1, count: 1 }]);
        });
        const rows = tree.root.findAllByType(TrackItem);
        expect(rows[0].props.track.queueEntryId).toBe("q1");
        expect(rows[1].props.track.title).toBe("Edited title");
        await act(() => rows[1].props.onDoubleClick(1));
        expect(h.actions).toContainEqual(["play", 1]);
        await act(() => rows[1].props.onRightClick(1, { pageX: 0, pageY: 0 }));
        expect(h.actions).toContainEqual(["context", "/music/edited.mp3"]);
    } finally {
        if (tree) await act(() => tree.unmount());
        global.requestAnimationFrame = previousFrame;
        log.mockRestore();
    }
});


test("every queue row remains visible after moving the first entry to the end", async () => {
    const h = createHarness({ cacheListItems: true });
    const { React, act, create, setQueue, tracks, TrackItem } = h;
    let tree;
    try {
        await act(() => { tree = create(React.createElement(h.getPlaylist())); });
        await act(() => setQueue([...tracks.slice(1), tracks[0]], [{ type: "move", from: 0, to: tracks.length - 1, count: 1 }]));
        expect(tree.root.findAllByType(TrackItem).map(row => row.props.track.queueEntryId))
            .toEqual([...tracks.slice(1), tracks[0]].map(track => track.queueEntryId));
    } finally {
        if (tree) await act(() => tree.unmount());
    }
});


test("queue drag payload keeps the track's path and filename", async () => {
    const h = createHarness();
    let tree;
    try {
        await h.act(() => { tree = h.create(h.React.createElement(h.getPlaylist())); });
        expect(tree.root.findAllByType("track-drag")[0].props.tracks[0])
            .toMatchObject({ filePath: h.tracks[0].filePath, fileName: h.tracks[0].fileName });
    } finally {
        if (tree) await h.act(() => tree.unmount());
    }
});

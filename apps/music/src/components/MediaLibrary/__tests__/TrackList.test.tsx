import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { LegendList, type DataSourceMutationBatch, type LegendListDataSource } from "@legendapp/list/react-native";
import { TrackList } from "../TrackList";
import { library$, libraryUI$, selectLibraryPlaylist, selectLibraryView } from "../../../systems/LibraryState";
import { localMusicState$, type LocalTrack } from "../../../systems/LocalMusicState";
import { TableRow } from "../../Table";

jest.mock("@legendapp/spark/shortcuts/commands", () => ({ ...jest.requireActual("@legendapp/spark/shortcuts/commands"), useRoutedHotkeys: jest.fn() }));
jest.mock("../../AIButtons", () => ({ AIButtons: () => null }));
jest.mock("../../TooltipProvider", () => ({
    useTooltip: () => ({ hideTooltip: jest.fn(), showTooltip: jest.fn() }),
}));
const mockBatches: DataSourceMutationBatch[] = [];
jest.mock("@legendapp/list/react-native", () => {
    const React = require("react");
    const { failOnReinsertedKeys } = require("@legend-apps/runtime-utils/tests/reinsertedKeys");
    return {
        LegendList: ({ dataSource, renderItem }: {
            dataSource: LegendListDataSource<string>;
            renderItem: (info: { item: string | undefined; index: number }) => React.ReactNode;
        }) => {
            const [, rerender] = React.useReducer((count: number) => count + 1, 0);
            React.useLayoutEffect(() => failOnReinsertedKeys(dataSource), [dataSource]);
            React.useLayoutEffect(() => dataSource.subscribe((batch) => {
                mockBatches.push(batch);
                rerender();
            }), [dataSource]);
            return React.createElement(React.Fragment, null, Array.from({ length: dataSource.getLength() }, (_, index) => (
                React.createElement(React.Fragment, { key: dataSource.getKey(index) }, renderItem({ item: dataSource.getItem(index), index }))
            )));
        },
    };
});

it("reuses the list across playlists and views while updating tracks and selection", async () => {
    const tracks: LocalTrack[] = ["a", "b"].map((id) => ({
        id, title: `Track ${id}`, artist: "Artist", duration: "1:00", filePath: `/music/${id}.mp3`, fileName: `${id}.mp3`,
    }));
    library$.tracks.set(tracks);
    localMusicState$.tracks.set(tracks);
    localMusicState$.playlists.set(tracks.map((track) => ({
        id: track.id, name: `Playlist ${track.id}`, filePath: `/music/${track.id}.m3u`,
        trackPaths: [track.filePath], trackCount: 1, source: "cache" as const,
    })));
    libraryUI$.assign({ selectedView: "playlist", selectedPlaylistId: "a", searchQuery: "", playlistSort: "playlist-order", playlistSortDirection: "asc" });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(<TrackList />); });
    const labels = () => renderer.root.findAllByType("Text" as never).flatMap((node) => node.children);
    try {
        const mountedList = renderer.root.findByType(LegendList);
        expect(mountedList.props.dataKey).toBe("playlist:a");
        expect(labels()).toContain("Track a");
        await act(async () => renderer.root.findByType(TableRow).props.onClick({}));
        expect(renderer.root.findByType(TableRow).props.isSelected).toBe(true);

        await act(async () => selectLibraryPlaylist("b"));
        expect(renderer.root.findByType(LegendList)).toBe(mountedList);
        expect(mountedList.props.dataKey).toBe("playlist:b");
        expect(labels()).toContain("Track b");
        expect(labels()).not.toContain("Track a");
        expect(mockBatches.at(-1)?.operations).toEqual([{ type: "reset" }]);
        expect(renderer.root.findByType(TableRow).props.isSelected).toBe(false);

        await act(async () => selectLibraryView("songs"));
        expect(renderer.root.findByType(LegendList)).toBe(mountedList);
        expect(mountedList.props.dataKey).toBe("songs");
        expect(renderer.root.findAllByType(TableRow)).toHaveLength(2);
        expect(mockBatches.at(-1)).toMatchObject({ previousLength: 1, length: 2, operations: [{ type: "reset" }] });

        const batchCount = mockBatches.length;
        await act(async () => library$.tracks.set([{ ...tracks[0], title: "Track a renamed" }, tracks[1]]));
        expect(mockBatches.slice(batchCount).map((batch) => batch.operations)).toEqual([[{ type: "update", index: 0, count: 2, layout: "preserve" }]]);
        expect(labels()).toContain("Track a renamed");
        await act(async () => library$.tracks.set(tracks));
        await act(async () => selectLibraryPlaylist("a"));
        expect(renderer.root.findByType(LegendList)).toBe(mountedList);
        expect(labels()).toContain("Track a");
        expect(renderer.root.findByType(TableRow).props.isSelected).toBe(false);
    } finally {
        await act(async () => renderer.unmount());
    }
});

import { generatePlaylistExtension } from "../playlistGeneration";
import { runPlaylistAIProvider } from "../playlistProviders";
import { getAvailableSourceProviders, searchProviders } from "../../../providers/registry";
import type { LocalPlaylist, LocalTrack } from "../../LocalMusicState";

const track = (overrides: Partial<LocalTrack>): LocalTrack => ({
    id: overrides.filePath ?? "track",
    title: "Title",
    artist: "Artist",
    duration: "3:00",
    fileName: "track.mp3",
    filePath: "/music/track.mp3",
    ...overrides,
});

const playlist = (overrides: Partial<LocalPlaylist> = {}): LocalPlaylist => ({
    id: "playlist",
    name: "Road Trip",
    filePath: "/playlists/road-trip.m3u",
    trackPaths: ["/music/a.mp3"],
    tracks: [{ id: "a", filePath: "/music/a.mp3", title: "Song A", artist: "Artist A", duration: 180 }],
    trackCount: 1,
    source: "cache",
    ...overrides,
});

jest.mock("../playlistProviders", () => ({ runPlaylistAIProvider: jest.fn() }));
jest.mock("../../../providers/registry", () => ({
    getAvailableSourceProviders: jest.fn(),
    getProviderFixMessage: jest.fn(),
    searchProviders: jest.fn(),
}));

const run = jest.mocked(runPlaylistAIProvider);
const getAvailable = jest.mocked(getAvailableSourceProviders);
const search = jest.mocked(searchProviders);

beforeEach(() => {
    jest.resetAllMocks();
    getAvailable.mockReturnValue([]);
});

it.each(["codex", "claude"] as const)("uses %s with the same local matching and exclusions", async (provider) => {
    run.mockResolvedValue({
        tracks: [
            { filePath: "/music/a.mp3" },
            { filePath: "/music/b.mp3" },
            { filePath: "/music/missing.mp3" },
        ],
    });
    const libraryTracks = [track({ filePath: "/music/a.mp3" }), track({ filePath: "/music/b.mp3" })];

    const result = await generatePlaylistExtension({ provider, libraryTracks, playlist: playlist(), targetCount: 10 });

    expect(result).toEqual({ tracks: [libraryTracks[1]], unresolvedCount: 1 });
    expect(run).toHaveBeenCalledWith(provider, expect.stringContaining("Local library catalog"), expect.objectContaining({
        outputSchema: expect.objectContaining({ type: "object" }),
    }));
});

it.each(["codex", "claude"] as const)("uses %s with local-first and streaming matching", async (provider) => {
    getAvailable.mockReturnValue([{ id: "spotify" }] as ReturnType<typeof getAvailableSourceProviders>);
    const local = track({ filePath: "/music/b.mp3", title: "Local B", artist: "Artist B" });
    const streaming = track({ filePath: "spotify:track:c", title: "Stream C", artist: "Artist C" });
    run.mockResolvedValue({
        tracks: [
            { title: "Local B", artist: "Artist B", album: "" },
            { title: "Stream C", artist: "Artist C", album: "" },
        ],
    });
    search.mockResolvedValue([streaming]);

    const result = await generatePlaylistExtension({
        provider, libraryTracks: [local], playlist: playlist(), sources: ["local", "spotify"],
    });

    expect(result).toEqual({ tracks: [local, streaming], unresolvedCount: 0 });
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith("Stream C Artist C", ["spotify"], 10);
});

it("requires a prompt for an empty playlist", async () => {
    const empty = playlist({ trackPaths: [], tracks: [], trackCount: 0 });
    const libraryTracks = [track({ filePath: "/music/b.mp3" })];
    const options = { provider: "codex", libraryTracks, playlist: empty } as const;

    await expect(generatePlaylistExtension(options)).rejects.toThrow("Add tracks to the playlist or enter a prompt first.");
    expect(run).not.toHaveBeenCalled();
    run.mockResolvedValue({ tracks: [{ filePath: "/music/b.mp3" }] });
    await expect(generatePlaylistExtension({ ...options, userPrompt: "make it energetic" }))
        .resolves.toEqual({ tracks: libraryTracks, unresolvedCount: 0 });
});

it("propagates the selected provider failure without trying another provider", async () => {
    run.mockRejectedValue(new Error("Claude Code timed out."));
    await expect(generatePlaylistExtension({
        provider: "claude", libraryTracks: [track({ filePath: "/music/b.mp3" })], playlist: playlist(),
    })).rejects.toThrow("Claude Code timed out.");
    expect(run).toHaveBeenCalledTimes(1);
});

it("does not call the provider when no new local songs are available", async () => {
    await expect(generatePlaylistExtension({
        provider: "codex", libraryTracks: [track({ filePath: "/music/a.mp3" })], playlist: playlist(),
    })).rejects.toThrow("No new local library tracks are available for this playlist.");
    expect(run).not.toHaveBeenCalled();
});

import { parsePlaylistAISuggestions } from "../parser";

describe("parsePlaylistAISuggestions", () => {
    it("trims and deduplicates structured local suggestions", () => {
        expect(parsePlaylistAISuggestions({
            tracks: [{ filePath: " /music/A.mp3 " }, { filePath: "/music/a.mp3" }, { filePath: " " }],
        }, ["filePath"])).toEqual([{ filePath: "/music/A.mp3" }]);
    });

    it("keeps searchable metadata and ignores blank fields", () => {
        expect(parsePlaylistAISuggestions({
            tracks: [{ title: " Track ", artist: " Artist ", album: "" }],
        }, ["title", "artist", "album"])).toEqual([{ title: "Track", artist: "Artist" }]);
    });

    it.each([
        "not json",
        [{ filePath: "/music/a.mp3" }],
        { tracks: { filePath: "/music/a.mp3" } },
        { tracks: [{ filePath: 5 }] },
        { tracks: [{ filePath: "/music/a.mp3", title: "Unexpected" }] },
    ])("rejects invalid structured output %p", (output) => {
        expect(() => parsePlaylistAISuggestions(output, ["filePath"])).toThrow("invalid playlist response");
    });
});

export type PlaylistAISuggestion = {
    filePath?: string;
    title?: string;
    artist?: string;
    album?: string;
};

export function parsePlaylistAISuggestions(
    value: unknown,
    fields: readonly (keyof PlaylistAISuggestion)[],
): PlaylistAISuggestion[] {
    const tracks = value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 1
        ? (value as { tracks?: unknown }).tracks
        : undefined;
    if (!Array.isArray(tracks) || !tracks.every((track) =>
        track && typeof track === "object" && !Array.isArray(track)
        && Object.keys(track).length === fields.length
        && fields.every((field) => typeof track[field] === "string")
    )) {
        throw new Error("AI returned an invalid playlist response.");
    }

    const seen = new Set<string>();
    return tracks.flatMap((track) => {
        const suggestion: PlaylistAISuggestion = {};
        for (const field of fields) {
            const text = track[field].trim();
            if (text) suggestion[field] = text;
        }
        if (!suggestion.filePath && !suggestion.title) return [];
        const key = `${suggestion.filePath ?? ""}::${suggestion.title ?? ""}::${suggestion.artist ?? ""}`.toLowerCase();
        if (seen.has(key)) return [];
        seen.add(key);
        return [suggestion];
    });
}

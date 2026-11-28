import { useWindowId } from "@legendapp/spark/windows";
import { LegendList } from "@legendapp/list/react-native";
import type { Observable } from "@legendapp/state";
import { useValue } from "@legendapp/state/react";
import { useCallback, useMemo } from "react";
import { Platform, Text, View } from "react-native";
import type { NativeMouseEvent } from "../../types/NativeMouseEvent";

import { AIButtons, type AIButtonsAddResult } from "../AIButtons";
import { Button } from "../Button";
import {
    type DragData,
    DraggableItem,
    type DraggedItem,
    DroppableZone,
    LOCAL_PLAYLIST_DRAG_ZONE_ID,
    type LocalPlaylistDragData,
    MEDIA_LIBRARY_DRAG_ZONE_ID,
    type MediaLibraryDragData,
} from "../dnd";
import { localPlayerState$ } from "../LocalAudioPlayer";
import { Table, TableCell, type TableColumnSpec, TableHeader, TableRow } from "../Table";
import type { TrackData } from "../TrackItem";
import { useListItemStyles } from "../../hooks/useListItemStyles";
import { type MenuItem, showContextMenu } from "@legendapp/spark/context-menu";
import { libraryTrackToMusicDrag, MusicTrackDragSource, musicTrackDragSourceRowStyle } from "../../utils/musicDrag";
import { Icon } from "../../systems/Icon";
import { libraryUI$ } from "../../systems/LibraryState";
import { type LocalTrack, localMusicState$, saveLocalPlaylistTracks } from "../../systems/LocalMusicState";
import { addTracksToPlaylist } from "../../systems/LocalPlaylists";
import { themeState$ } from "../../theme/ThemeProvider";
import { cn } from "@legendapp/spark/ui/classnames";
import type { QueueAction } from "../../utils/queueActions";
import { useLibraryTrackList } from "./useLibraryTrackList";
import { providerLibrary$, providerSearch$ } from "../../providers/registry";
import { ProviderBadge } from "../ProviderBadge";

type TrackListProps = {};

const formatAddedDate = (timestamp?: number): string => {
    if (!timestamp) {
        return "";
    }

    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
};

export function TrackList(_props: TrackListProps) {
    const {
        tracks,
        trackIds,
        trackById,
        selectedIndices$,
        handleTrackClick,
        handleTrackDoubleClick,
        handleTrackContextMenu,
        handleTrackQueueAction,
        syncSelectionAfterReorder,
        handleNativeDragStart,
        buildDragData,
        trackDataSource,
    } = useLibraryTrackList();

    const selectedView = useValue(libraryUI$.selectedView);
    const selectedPlaylistId = useValue(libraryUI$.selectedPlaylistId);
    const searchQuery = useValue(libraryUI$.searchQuery);
    const playlistSort = useValue(libraryUI$.playlistSort);
    const playlistSortDirection = useValue(libraryUI$.playlistSortDirection);
    const libraryTracks = useValue(localMusicState$.tracks);
    const providerPlaylist = useValue(providerLibrary$.selectedPlaylist);
    const providerPlaylistError = useValue(providerLibrary$.error);
    const providerSearchError = useValue(providerSearch$.error);

    const nonSeparatorTrackCount = useMemo(
        () => tracks.reduce((count, track) => (track.isSeparator ? count : count + 1), 0),
        [tracks],
    );

    const selectedPlaylist = useValue(() => selectedView === "playlist" && selectedPlaylistId
        ? localMusicState$.playlists.get().find((playlist) => playlist.id === selectedPlaylistId) ?? null
        : null);

    const headerConfig = useMemo(() => {
        if (selectedView === "playlist" && selectedPlaylist) {
            return { title: selectedPlaylist.name, count: selectedPlaylist.trackCount, showSort: true };
        }

        if (selectedView === "artists") {
            return { title: "Artists", count: nonSeparatorTrackCount };
        }

        if (selectedView === "albums") {
            return { title: "Albums", count: nonSeparatorTrackCount };
        }

        if (selectedView === "songs") {
            return { title: "Songs", count: nonSeparatorTrackCount };
        }

        if (selectedView === "provider-playlist" && providerPlaylist) {
            return { title: providerPlaylist.name, count: nonSeparatorTrackCount };
        }

        return null;
    }, [nonSeparatorTrackCount, providerPlaylist, selectedPlaylist, selectedView]);

    const isPlaylistEditable =
        selectedView === "playlist" &&
        selectedPlaylist !== null &&
        selectedPlaylist.source === "cache" &&
        playlistSort === "playlist-order" &&
        playlistSortDirection === "asc" &&
        searchQuery.trim().length === 0;
    let playlistAIUnavailableReason: string | undefined;
    if (selectedPlaylist?.source !== "cache") {
        playlistAIUnavailableReason = "Import this playlist before editing it with AI.";
    } else if (searchQuery.trim().length > 0) {
        playlistAIUnavailableReason = "Clear the search before editing this playlist with AI.";
    } else if (playlistSort !== "playlist-order" || playlistSortDirection !== "asc") {
        playlistAIUnavailableReason = "Sort by playlist order, ascending, before editing this playlist with AI.";
    }

    const handleAddAITracksToPlaylist = useCallback(
        async (tracksToAdd: LocalTrack[]): Promise<AIButtonsAddResult> => {
            if (!selectedPlaylist) {
                return { addedCount: 0 };
            }

            const { addedPaths, playlist } = await addTracksToPlaylist(
                selectedPlaylist.id,
                tracksToAdd.map((track) => track.filePath),
                { tracks: tracksToAdd },
            );

            let undo: (() => void) | undefined;
            if (addedPaths.length > 0) {
                undo = () => {
                    const latestPlaylist =
                        localMusicState$.playlists.peek().find((candidate) => candidate.id === playlist.id) ?? null;
                    if (!latestPlaylist) {
                        return;
                    }

                    const addedKeys = new Set(addedPaths.map((path) => path.toLowerCase()));
                    const nextPaths = latestPlaylist.trackPaths.filter((path) => !addedKeys.has(path.toLowerCase()));
                    saveLocalPlaylistTracks(latestPlaylist, nextPaths);
                };
            }

            return {
                addedCount: addedPaths.length,
                targetName: playlist.name,
                undo,
            };
        },
        [selectedPlaylist],
    );

    const showDateAddedColumn = selectedView === "playlist";

    const columns = useMemo<TableColumnSpec[]>(() => {
        const nextColumns: TableColumnSpec[] = [
            { id: "number", label: "#", width: 36, align: "right", sortId: "playlist-order" },
            { id: "title", label: "Title", flex: 3, minWidth: 120, sortId: "title" },
            { id: "artist", label: "Artist", flex: 2, minWidth: 100, sortId: "artist" },
            { id: "album", label: "Album", flex: 2, minWidth: 100, sortId: "album" },
        ];

        if (showDateAddedColumn) {
            nextColumns.push({ id: "date-added", label: "Date added", width: 120, sortId: "date-added" });
        }

        nextColumns.push(
            { id: "duration", label: "Duration", width: 64, align: "right" },
            { id: "actions", width: 28, align: "center" },
        );

        return nextColumns;
    }, [showDateAddedColumn]);

    const handleColumnSort = useCallback(
        (sortId: string) => {
            if (
                sortId !== "playlist-order" &&
                sortId !== "date-added" &&
                sortId !== "title" &&
                sortId !== "artist" &&
                sortId !== "album"
            ) {
                return;
            }

            if (sortId === playlistSort) {
                const nextDirection = playlistSortDirection === "asc" ? "desc" : "asc";
                libraryUI$.playlistSortDirection.set(nextDirection);
                return;
            }

            const defaultDirection = sortId === "date-added" ? "desc" : "asc";
            libraryUI$.playlistSort.set(sortId);
            libraryUI$.playlistSortDirection.set(defaultDirection);
        },
        [playlistSort, playlistSortDirection],
    );

    const allowPlaylistDrop = useCallback(
        (item: DraggedItem<DragData>) => {
            if (!isPlaylistEditable || !selectedPlaylist) {
                return false;
            }

            const data = item.data;
            if (!data) {
                return false;
            }

            if (data.type === "local-playlist-track" && item.sourceZoneId === LOCAL_PLAYLIST_DRAG_ZONE_ID) {
                return data.playlistId === selectedPlaylist.id;
            }

            if (data.type === "media-library-tracks" && item.sourceZoneId === MEDIA_LIBRARY_DRAG_ZONE_ID) {
                return data.tracks.length > 0;
            }

            return false;
        },
        [isPlaylistEditable, selectedPlaylist],
    );

    const handleDropAtPosition = useCallback(
        async (item: DraggedItem<DragData>, targetPosition: number) => {
            if (!isPlaylistEditable || !selectedPlaylist) {
                return;
            }

            const data = item.data;
            const currentPaths = selectedPlaylist.trackPaths;
            const boundedTarget = Math.max(0, Math.min(targetPosition, currentPaths.length));

            if (data.type === "local-playlist-track") {
                if (data.playlistId !== selectedPlaylist.id) {
                    return;
                }

                const sourceIndex = Math.max(0, Math.min(data.sourceIndex, currentPaths.length - 1));
                if (
                    sourceIndex === boundedTarget ||
                    (sourceIndex < boundedTarget && sourceIndex + 1 === boundedTarget)
                ) {
                    return;
                }

                const nextPaths = currentPaths.slice();
                const [movedPath] = nextPaths.splice(sourceIndex, 1);
                const insertIndex = boundedTarget > sourceIndex ? boundedTarget - 1 : boundedTarget;
                nextPaths.splice(insertIndex, 0, movedPath);

                await saveLocalPlaylistTracks(selectedPlaylist, nextPaths);
                syncSelectionAfterReorder(sourceIndex, boundedTarget);
                return;
            }

            if (data.type === "media-library-tracks") {
                const insertPaths = data.tracks.map((track) => track.filePath);
                const nextPaths = currentPaths.slice();
                nextPaths.splice(boundedTarget, 0, ...insertPaths);
                await saveLocalPlaylistTracks(selectedPlaylist, nextPaths);
            }
        },
        [isPlaylistEditable, selectedPlaylist, syncSelectionAfterReorder],
    );

    const renderTrack = useCallback(
        ({ item: trackId, index }: { item: string | undefined; index: number }) => {
            const item = trackId === undefined ? undefined : trackById.get(trackId);
            if (!item) {
                return null;
            }

            if (item.isSeparator) {
                return <LibrarySeparatorRow title={item.title} />;
            }

            const trackPathForPlaylist =
                isPlaylistEditable && selectedPlaylist ? (selectedPlaylist.trackPaths[index] ?? item.id) : null;

            const trackRow = (
                <LibraryTrackRow
                    track={item}
                    index={index}
                    columns={columns}
                    onClick={handleTrackClick}
                    onDoubleClick={handleTrackDoubleClick}
                    onRightClick={handleTrackContextMenu}
                    onMenuAction={handleTrackQueueAction}
                    selectedIndices$={selectedIndices$}
                    buildDragData={buildDragData}
                    onNativeDragStart={handleNativeDragStart}
                    isPlaylistEditable={isPlaylistEditable}
                    playlistId={selectedPlaylist?.id ?? null}
                    trackPath={trackPathForPlaylist}
                />
            );

            if (isPlaylistEditable && Platform.OS !== "macos") {
                return (
                    <View>
                        {trackRow}
                        <LocalPlaylistDropZone
                            position={index + 1}
                            allowDrop={allowPlaylistDrop}
                            onDrop={handleDropAtPosition}
                        />
                    </View>
                );
            }

            return trackRow;
        },
        [
            allowPlaylistDrop,
            buildDragData,
            handleTrackClick,
            handleTrackDoubleClick,
            handleTrackContextMenu,
            handleTrackQueueAction,
            handleNativeDragStart,
            handleDropAtPosition,
            isPlaylistEditable,
            selectedPlaylist,
            selectedIndices$,
            columns,
            trackById,
        ],
    );

    const getItemType = useCallback((item: string) => (item.startsWith("sep-") ? "separator" : "track"), []);

    const getFixedItemSize = useCallback((item: string) => (item.startsWith("sep-") ? 72 : 32), []);

    const listDataKey =
        selectedView === "playlist"
            ? `playlist:${selectedPlaylistId ?? ""}`
            : selectedView === "provider-playlist"
              ? `provider-playlist:${providerPlaylist?.provider ?? ""}:${providerPlaylist?.id ?? ""}`
              : selectedView;

    return (
        <View className="flex-1 pl-2 relative">
            {headerConfig ? (
                <View className="px-3 py-2 flex-row items-center gap-2">
                    <View className="flex-1 min-w-0">
                        <Text className="text-sm font-semibold text-text-primary" numberOfLines={1}>
                            {headerConfig.title}
                        </Text>
                        <Text className="text-xs text-text-secondary" numberOfLines={1}>
                            {headerConfig.count} {headerConfig.count === 1 ? "track" : "tracks"}
                        </Text>
                    </View>
                </View>
            ) : null}
            {providerPlaylistError || providerSearchError ? (
                <View className="mx-3 mb-2 rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2">
                    <Text className="text-xs leading-relaxed text-red-200">{providerPlaylistError ?? providerSearchError}</Text>
                </View>
            ) : null}
            <Table
                header={
                    <TableHeader
                        columns={columns}
                        activeSortId={playlistSort}
                        activeSortDirection={playlistSortDirection}
                        onColumnClick={handleColumnSort}
                    />
                }
            >
                <LegendList
                    dataSource={trackDataSource}
                    dataKey={listDataKey}
                    renderItem={renderTrack}
                    getItemType={getItemType}
                    getFixedItemSize={getFixedItemSize}
                    ListHeaderComponent={
                        isPlaylistEditable && Platform.OS !== "macos" ? (
                            <LocalPlaylistDropZone
                                position={0}
                                allowDrop={allowPlaylistDrop}
                                onDrop={handleDropAtPosition}
                            />
                        ) : undefined
                    }
                    style={{ flex: 1 }}
                    contentContainerStyle={
                        trackIds.length
                            ? undefined
                            : {
                                  flexGrow: 1,
                                  justifyContent: "center",
                                  alignItems: "flex-start",
                                  paddingVertical: 16,
                              }
                    }
                    recycleItems
                    ListEmptyComponent={
                        <View className="items-center justify-center py-4 px-2.5 w-full">
                            <Text className="text-sm text-white/60">No tracks found</Text>
                        </View>
                    }
                />
            </Table>
            {selectedView === "playlist" && selectedPlaylist ? (
                <AIButtons
                    canUseAI={isPlaylistEditable}
                    disabledReason={playlistAIUnavailableReason}
                    libraryTracks={libraryTracks}
                    onAddTracks={handleAddAITracksToPlaylist}
                    playlist={selectedPlaylist}
                />
            ) : null}
        </View>
    );
}

function LibrarySeparatorRow({ title }: { title: string }) {
    return (
        <View className="flex items-center pt-6 pb-2 border-b border-white/10">
            <Text className="text-white/90 text-xl font-semibold" numberOfLines={1}>
                {title.replace(/^— (.+) —$/, "$1")}
            </Text>
        </View>
    );
}

interface LocalPlaylistDropZoneProps {
    position: number;
    allowDrop: (item: DraggedItem<DragData>) => boolean;
    onDrop: (item: DraggedItem<DragData>, position: number) => void;
}

function LocalPlaylistDropZone({ position, allowDrop, onDrop }: LocalPlaylistDropZoneProps) {
    const dropId = `local-playlist-drop-${position}`;
    const isFirstZone = position === 0;

    return (
        <DroppableZone
            id={dropId}
            allowDrop={(item) => allowDrop(item as DraggedItem<DragData>)}
            onDrop={(item) => onDrop(item as DraggedItem<DragData>, position)}
        >
            {(isActive) => (
                <View
                    pointerEvents="none"
                    className={cn("h-[3px] rounded-full bg-blue-500", isFirstZone ? "-mb-[3px]" : "-mt-[3px]")}
                    style={{ opacity: isActive ? 1 : 0 }}
                />
            )}
        </DroppableZone>
    );
}

interface LibraryTrackRowProps {
    track: TrackData;
    index: number;
    columns: TableColumnSpec[];
    onClick: (index: number, event?: NativeMouseEvent) => void;
    onDoubleClick: (index: number, event?: NativeMouseEvent) => void;
    onRightClick: (index: number, event: NativeMouseEvent) => void;
    onMenuAction: (index: number, action: QueueAction) => void;
    selectedIndices$: Observable<Set<number>>;
    buildDragData: (activeIndex: number) => MediaLibraryDragData;
    onNativeDragStart: () => void;
    isPlaylistEditable: boolean;
    playlistId: string | null;
    trackPath: string | null;
}

const TRACK_ROW_MENU_ITEMS: MenuItem[] = [
    { type: "action", id: "play-now", label: "Play Now" },
    { type: "action", id: "play-next", label: "Play Next" },
    { type: "action", id: "star", label: "Star", disabled: true },
];

function LibraryTrackRow({
    track,
    index,
    columns,
    onClick,
    onDoubleClick,
    onRightClick,
    onMenuAction,
    selectedIndices$,
    buildDragData,
    onNativeDragStart,
    isPlaylistEditable,
    playlistId,
    trackPath,
}: LibraryTrackRowProps) {
    const windowId = useWindowId();
    const dragData = buildDragData(index);
    const listItemStyles = useListItemStyles();
    const isSelected = useValue(() => selectedIndices$.get().has(index));
    const isPlaying = useValue(() => {
        const currentTrack = localPlayerState$.currentTrack.get();
        return currentTrack ? currentTrack.id === track.id : false;
    });
    const accentColor = useValue(() => themeState$.customColors.dark.accent.primary.get());
    const displayIndex = track.trackIndex;
    const numberColumn = columns.find((column) => column.id === "number") ?? columns[0];
    const titleColumn = columns.find((column) => column.id === "title") ?? columns[1];
    const artistColumn = columns.find((column) => column.id === "artist") ?? columns[2];
    const albumColumn = columns.find((column) => column.id === "album") ?? columns[3];
    const dateAddedColumn = columns.find((column) => column.id === "date-added");
    const durationColumn = columns.find((column) => column.id === "duration") ?? columns[columns.length - 2];
    const actionsColumn = columns.find((column) => column.id === "actions") ?? columns[columns.length - 1];
    const addedAtLabel = formatAddedDate(track.addedAt);

    const handleMenuClick = useCallback(
        async (event: NativeMouseEvent) => {
            const x = event.pageX ?? event.x ?? 0;
            const y = event.pageY ?? event.y ?? 0;

            const selection = await showContextMenu({ items: TRACK_ROW_MENU_ITEMS, windowId, position: { x, y } });
            if (selection.canceled) {
                return;
            }

            if (selection.itemId === "play-now" || selection.itemId === "play-next") {
                onMenuAction(index, selection.itemId);
            }
        },
        [index, onMenuAction, windowId],
    );

    const cells = (
        <>
            <TableCell column={numberColumn}>
                {isPlaying ? (
                    <Icon name="play.fill" size={12} color={accentColor} />
                ) : displayIndex != null ? (
                    <Text className={cn("text-xs tabular-nums", listItemStyles.text.muted)}>{displayIndex}</Text>
                ) : null}
            </TableCell>
            <TableCell column={titleColumn}>
                <View className="flex-1 flex-row items-center gap-2">
                    <Text className={cn("flex-1 text-sm font-medium truncate", listItemStyles.text.primary)} numberOfLines={1}>
                        {track.title}
                    </Text>
                    <ProviderBadge provider={track.provider} compact />
                </View>
            </TableCell>
            <TableCell column={artistColumn}>
                <Text className={cn("text-sm truncate", listItemStyles.text.secondary)} numberOfLines={1}>
                    {track.artist}
                </Text>
            </TableCell>
            <TableCell column={albumColumn}>
                <Text className={cn("text-sm truncate", listItemStyles.text.secondary)} numberOfLines={1}>
                    {track.album ?? ""}
                </Text>
            </TableCell>
            {dateAddedColumn ? (
                <TableCell column={dateAddedColumn}>
                    <Text className={cn("text-xs truncate", listItemStyles.text.secondary)} numberOfLines={1}>
                        {addedAtLabel || "-"}
                    </Text>
                </TableCell>
            ) : null}
            <TableCell column={durationColumn}>
                <Text className={listItemStyles.getMetaClassName({ className: "text-xs" })}>{track.duration}</Text>
            </TableCell>
        </>
    );

    // Spark's native drag source takes every click inside it, so the row and its actions button wrap it instead.
    const row = (
        <TableRow
            className="w-full"
            isSelected={isSelected}
            isActive={isPlaying}
            onClick={(event) => onClick(index, event)}
            onDoubleClick={(event) => onDoubleClick(index, event)}
            onRightClick={(event) => onRightClick(index, event)}
        >
            {Platform.OS === "macos" ? (
                <MusicTrackDragSource
                    tracks={dragData.tracks.map(libraryTrackToMusicDrag)}
                    onDragStart={onNativeDragStart}
                    style={musicTrackDragSourceRowStyle}
                >
                    {cells}
                </MusicTrackDragSource>
            ) : (
                cells
            )}
            <TableCell column={actionsColumn} className="pl-1 pr-1">
                <Button
                    icon="ellipsis"
                    variant="icon"
                    size="small"
                    accessibilityLabel="Track actions"
                    onClick={handleMenuClick}
                    className="bg-transparent hover:bg-white/10"
                />
            </TableCell>
        </TableRow>
    );

    if (Platform.OS === "macos") {
        return row;
    }

    if (isPlaylistEditable && playlistId && trackPath) {
        const playlistDragData = {
            type: "local-playlist-track",
            playlistId,
            trackPath,
            sourceIndex: index,
        } satisfies LocalPlaylistDragData;

        return (
            <DraggableItem
                id={`local-playlist-track-${playlistId}-${index}`}
                zoneId={LOCAL_PLAYLIST_DRAG_ZONE_ID}
                data={playlistDragData}
                className="flex-1"
            >
                {row}
            </DraggableItem>
        );
    }

    return (
        <DraggableItem
            id={`library-track-${track.id}`}
            zoneId={MEDIA_LIBRARY_DRAG_ZONE_ID}
            data={() => dragData}
            className="flex-1"
        >
            {row}
        </DraggableItem>
    );
}

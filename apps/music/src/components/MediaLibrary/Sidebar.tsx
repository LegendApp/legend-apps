import { musicTrackMime, droppedMusicTracks } from "../../utils/musicDrag";
import { useWindowId } from "@legendapp/spark/windows";
import { batch, type Observable } from "@legendapp/state";
import { useObservable, useValue } from "@legendapp/state/react";
import { memo, useCallback, useRef, type ComponentProps } from "react";
import {
    Alert,
    Platform,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import type { NativeMouseEvent } from "../../types/NativeMouseEvent";

import { Button } from "../Button";
import {
    type DraggedItem,
    DroppableZone,
    MEDIA_LIBRARY_DRAG_ZONE_ID,
    type MediaLibraryDragData,
} from "../dnd";
import { localAudioControls } from "../LocalAudioPlayer";
import type { TextInputSearchRef } from "../TextInputSearch";
import { showToast } from "../Toast";
import { useListItemStyles } from "../../hooks/useListItemStyles";
import { type MenuItem, showContextMenu } from "@legendapp/spark/context-menu";
import { DragDropView } from "@legendapp/spark/drag-drop";
import { revealInFileManager } from "@legendapp/spark/files";
import { SUPPORT_PLAYLISTS } from "../../systems/constants";
import { type LibraryView, libraryUI$, selectLibraryPlaylist, selectLibraryView } from "../../systems/LibraryState";
import { createLocalPlaylist, type LocalPlaylist, localMusicState$ } from "../../systems/LocalMusicState";
import {
    addTracksToPlaylist,
    deletePlaylist,
    duplicatePlaylistToCache,
    exportPlaylistToFile,
    renamePlaylist,
} from "../../systems/LocalPlaylists";
import { cn } from "@legendapp/spark/ui/classnames";
import { perfCount } from "@legend-apps/runtime-utils";
import { getQueueAction } from "../../utils/queueActions";
import { buildTrackLookup, resolvePlaylistTracks } from "../../utils/trackResolution";
import { MediaLibrarySearchBar } from "./SearchBar";
import { appleMusicStatus$ } from "../../providers/appleMusic/provider";
import { providerLibrary$, selectProviderPlaylist } from "../../providers/registry";
import { spotifyStatus$ } from "../../providers/spotify/provider";
import type { ProviderPlaylist } from "../../providers/types";
import { Icon } from "../../systems/Icon";
import { state$ } from "../../systems/State";
import { ProviderBadge } from "../ProviderBadge";

const LIBRARY_VIEWS: { id: LibraryView; label: string; disabled?: boolean }[] = [
    { id: "artists", label: "Artists" },
    { id: "albums", label: "Albums" },
    { id: "songs", label: "Songs" },
    { id: "starred", label: "Starred", disabled: true },
];

const glassRow = "bg-white/50 hover:bg-white/60 active:bg-white/65";
const glassSelection = "border-black/30 bg-white/75";
const glassSelectedRow = cn(glassSelection, "hover:bg-white/80 active:bg-white/85 hover:border-black/30");
const glassLabelBacking = "rounded-md bg-white/50";
const glassLabel = `${glassLabelBacking} text-black`;
const sectionHeading = "text-xs font-semibold uppercase tracking-wider";

function SidebarHeading({ children, glassNavigation, inHeaderRow }: {
    children: string;
    glassNavigation?: boolean;
    inHeaderRow?: boolean;
}) {
    if (glassNavigation) {
        return (
            <View className={cn(glassLabelBacking, "items-center justify-center px-2", inHeaderRow ? "h-6" : "h-5 self-start mb-1")}>
                <Text className={cn(sectionHeading, "text-black")}>{children}</Text>
            </View>
        );
    }

    return (
        <Text className={cn(sectionHeading, "text-white/40", !inHeaderRow && "h-6 px-2 leading-6")}>
            {children}
        </Text>
    );
}

export function MediaLibrarySidebar({ glassNavigation, navTextClassName }: {
    glassNavigation?: boolean;
    navTextClassName?: string;
} = {}) {
    const windowId = useWindowId();
    perfCount("MediaLibrary.Sidebar.render");
    const selectedView = useValue(libraryUI$.selectedView);
    const playlists = useValue(localMusicState$.playlists);
    const providerPlaylists = useValue(providerLibrary$.playlists);
    const spotifyStatus = useValue(spotifyStatus$);
    const appleMusicStatus = useValue(appleMusicStatus$);
    const listItemStyles = useListItemStyles();
    const searchInputRef = useRef<TextInputSearchRef | null>(null);
    const editing$ = useObservable<PlaylistEditingState>({
        tempPlaylistId: null,
        tempPlaylistName: "",
        editingPlaylistId: null,
        editingPlaylistName: "",
        activeNativeDropPlaylistId: null,
    });
    const setTempPlaylistId = editing$.tempPlaylistId.set;
    const setTempPlaylistName = editing$.tempPlaylistName.set;
    const setEditingPlaylistId = editing$.editingPlaylistId.set;
    const setEditingPlaylistName = editing$.editingPlaylistName.set;
    const handleSelectView = useCallback((view: LibraryView) => {
        selectLibraryView(view);
    }, []);
    const handleSelectProviderPlaylist = useCallback(async (playlist: ProviderPlaylist) => {
        libraryUI$.selectedView.set("provider-playlist");
        libraryUI$.selectedPlaylistId.set(null);
        try {
            await selectProviderPlaylist(playlist);
        } catch (error) {
            showToast(error instanceof Error ? error.message : `Could not load ${playlist.name}.`, "error");
        }
    }, []);

    const handleAddPlaylist = useCallback(() => {
        console.log("handleAddPlaylist");
        if (editing$.tempPlaylistId.peek()) {
            return;
        }

        const id = `pl-temp-${Date.now()}`;
        const defaultName = "New Playlist";
        localMusicState$.playlists.push({
            id,
            name: defaultName,
            filePath: "",
            trackPaths: [],
            trackCount: 0,
            source: "cache",
        });
        batch(() => {
            setTempPlaylistName(defaultName);
            setTempPlaylistId(id);
        });
        selectLibraryPlaylist(id);
    }, [editing$, setTempPlaylistName, setTempPlaylistId]);

    const finalizeTempPlaylist = useCallback(async () => {
        const tempPlaylistId = editing$.tempPlaylistId.peek();
        if (!tempPlaylistId) {
            return;
        }

        const name = editing$.tempPlaylistName.peek().trim();
        const currentPlaylists = localMusicState$.playlists.peek();
        localMusicState$.playlists.set(currentPlaylists.filter((pl) => pl.id !== tempPlaylistId));

        batch(() => {
            setTempPlaylistId(null);
            setTempPlaylistName("");
        });

        if (!name) {
            selectLibraryView("songs");
            return;
        }

        try {
            const playlist = await createLocalPlaylist(name);
            selectLibraryPlaylist(playlist.id);
        } catch (error) {
            console.error("Failed to create playlist:", error);
            selectLibraryView("songs");
        }
    }, [editing$, setTempPlaylistId, setTempPlaylistName]);

    const cancelRename = useCallback(() => {
        batch(() => {
            setEditingPlaylistId(null);
            setEditingPlaylistName("");
        });
    }, [setEditingPlaylistId, setEditingPlaylistName, windowId]);

    const finalizeRename = useCallback(async () => {
        const editingPlaylistId = editing$.editingPlaylistId.peek();
        if (!editingPlaylistId) {
            return;
        }

        const playlistId = editingPlaylistId;
        const nextName = editing$.editingPlaylistName.peek().trim();
        cancelRename();

        if (!nextName) {
            return;
        }

        try {
            const result = await renamePlaylist(playlistId, nextName);
            if (result) {
                showToast(`Renamed playlist to ${result.playlistName}`, "info");
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to rename playlist";
            showToast(message, "error");
        }
    }, [cancelRename, editing$]);

    const handlePlaylistDoubleClick = useCallback((playlist: LocalPlaylist, event?: NativeMouseEvent) => {
        const allTracks = localMusicState$.tracks.peek();
        if (allTracks.length === 0) {
            return;
        }

        const { tracks: resolvedTracks, missingPaths } = resolvePlaylistTracks(
            {
                id: playlist.id,
                name: playlist.name,
                type: playlist.source,
                trackPaths: playlist.trackPaths,
            },
            allTracks,
            buildTrackLookup(allTracks),
        );

        if (missingPaths.length > 0) {
            console.warn(`Playlist ${playlist.name} is missing ${missingPaths.length} tracks from the library`);
        }

        if (resolvedTracks.length === 0) {
            showToast(`No tracks found in ${playlist.name}`, "info");
            return;
        }

        const action = getQueueAction({ event });
        switch (action) {
            case "play-now":
                localAudioControls.queue.insertNext(resolvedTracks, { playImmediately: true });
                break;
            case "play-next":
                localAudioControls.queue.insertNext(resolvedTracks);
                break;
            default:
                localAudioControls.queue.append(resolvedTracks);
                break;
        }

        const addedLabel = resolvedTracks.length === 1 ? "track" : "tracks";
        showToast(`Added ${resolvedTracks.length} ${addedLabel} from ${playlist.name} to queue`, "info");
    }, []);

    const handleAddTracks = useCallback(async (playlistId: string, trackPaths: string[]) => {
        try {
            const { addedPaths, playlist } = await addTracksToPlaylist(playlistId, trackPaths);
            const addedCount = addedPaths.length;
            if (addedCount > 0) {
                let msg: string;
                if (addedCount === 1) {
                    msg = "track";
                } else {
                    msg = "tracks";
                }
                showToast(`Added ${addedCount} ${msg} to ${playlist.name}`, "info");
            } else {
                showToast("No new tracks to add", "info");
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to add tracks to playlist";
            showToast(message, "error");
        }
    }, []);

    const handlePlaylistContextMenu = useCallback(
        async (playlist: LocalPlaylist, event: NativeMouseEvent, mode: "full" | "basic" = "full") => {
            const x = event.pageX ?? event.x ?? 0;
            const y = event.pageY ?? event.y ?? 0;

            const isEditable = playlist.source === "cache" && Boolean(playlist.filePath);
            const menuItems: MenuItem[] = [];

            if (mode === "basic") {
                if (!isEditable) {
                    return;
                }

                menuItems.push({ type: "action", id: "rename", label: "Rename" });
                menuItems.push({ type: "action", id: "delete", label: "Delete" });
            } else if (isEditable) {
                menuItems.push({ type: "action", id: "rename", label: "Rename" });
                menuItems.push({ type: "action", id: "delete", label: "Delete" });
                menuItems.push({ type: "action", id: "export", label: "Export .m3u" });
                menuItems.push({ type: "action", id: "reveal", label: "Reveal in Finder" });
            } else {
                menuItems.push({ type: "action", id: "import", label: "Import to Local Playlists" });
                menuItems.push({ type: "action", id: "export", label: "Export .m3u" });
                menuItems.push({ type: "action", id: "reveal", label: "Reveal in Finder" });
            }

            const selection = await showContextMenu({ items: menuItems, windowId, position: { x, y } });
            if (selection.canceled) {
                return;
            }

            switch (selection.itemId) {
                case "rename":
                    batch(() => {
                        setEditingPlaylistName(playlist.name);
                        setEditingPlaylistId(playlist.id);
                    });
                    return;
                case "delete":
                    Alert.alert("Delete playlist", `Delete “${playlist.name}”?`, [
                        { text: "Cancel", style: "cancel" },
                        {
                            text: "Delete",
                            style: "destructive",
                            onPress: () => {
                                void (async () => {
                                    try {
                                        await deletePlaylist(playlist.id);
                                        showToast(`Deleted ${playlist.name}`, "info");
                                    } catch (error) {
                                        const message =
                                            error instanceof Error ? error.message : "Failed to delete playlist";
                                        showToast(message, "error");
                                    }
                                })();
                            },
                        },
                    ]);
                    return;
                case "reveal": {
                    await revealInFileManager(playlist.filePath);
                    return;
                }
                case "export": {
                    try {
                        const exportedPath = await exportPlaylistToFile(playlist.id);
                        if (exportedPath) {
                            await revealInFileManager(exportedPath);
                            showToast(`Exported ${playlist.name}`, "info");
                        }
                    } catch (error) {
                        const message = error instanceof Error ? error.message : "Failed to export playlist";
                        showToast(message, "error");
                    }
                    return;
                }
                case "import": {
                    try {
                        const nextPlaylist = await duplicatePlaylistToCache(playlist.id);
                        selectLibraryPlaylist(nextPlaylist.id);
                        showToast(`Imported ${playlist.name}`, "info");
                    } catch (error) {
                        const message = error instanceof Error ? error.message : "Failed to import playlist";
                        showToast(message, "error");
                    }
                    return;
                }
                default:
                    return;
            }
        },
        [setEditingPlaylistId, setEditingPlaylistName, windowId],
    );

    const sourceRowClassName = cn(
        "h-7 flex-row items-center gap-2 rounded-md px-2 hover:bg-white/10",
        glassNavigation && glassRow,
    );
    const sourceInk = glassNavigation ? "text-black" : "text-white/70";
    const setupInk = glassNavigation ? "text-black" : "text-white/35";

    return (
        <View className="flex-1 min-h-0">
            <MediaLibrarySearchBar searchInputRef={searchInputRef} />
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-2 pb-4"
                showsVerticalScrollIndicator={false}
            >
                <View className="pb-1">
                    <SidebarHeading glassNavigation={glassNavigation}>Library</SidebarHeading>
                    {LIBRARY_VIEWS.map((view) => {
                        const isSelected = selectedView === view.id;
                        return (
                            <Button
                                key={view.id}
                                disabled={view.disabled}
                                className={listItemStyles.getRowClassName({
                                    variant: "compact",
                                    isSelected,
                                    isInteractive: !view.disabled,
                                    className: cn(
                                        "h-7 rounded-md px-2",
                                        glassNavigation && (isSelected ? glassSelectedRow : glassRow),
                                    ),
                                })}
                                onClick={() => handleSelectView(view.id)}
                            >
                                <Text
                                    className={cn(
                                        "text-sm truncate flex-1 pr-4",
                                        glassNavigation ? "text-black" : navTextClassName
                                            ?? (isSelected ? listItemStyles.text.primary : listItemStyles.text.secondary),
                                        view.disabled ? "opacity-40" : "",
                                    )}
                                    numberOfLines={1}
                                >
                                    {view.label}
                                </Text>
                            </Button>
                        );
                    })}
                </View>

                {SUPPORT_PLAYLISTS ? (
                    <View className="pt-2 pb-1">
                        <View className={cn("h-7 flex-row items-center justify-between px-2", glassNavigation && "pl-0")}>
                            <SidebarHeading glassNavigation={glassNavigation} inHeaderRow>Playlists</SidebarHeading>
                            <AddPlaylistButton editing$={editing$} onAdd={handleAddPlaylist} glassNavigation={glassNavigation} />
                        </View>
                        {playlists.length === 0 ? (
                            <View className={cn("py-1", !glassNavigation && "px-2")}>
                                <Text className={cn("text-sm", glassNavigation ? glassLabel : "text-white/40", glassNavigation && "self-start px-2 py-1")}>
                                    No playlists yet
                                </Text>
                            </View>
                        ) : (
                            playlists.map((playlist) => {
                                return <LibraryPlaylistRow key={playlist.id} playlist={playlist} editing$={editing$} glassNavigation={glassNavigation}
                                    finalizeTempPlaylist={finalizeTempPlaylist} finalizeRename={finalizeRename}
                                    handlePlaylistDoubleClick={handlePlaylistDoubleClick} handlePlaylistContextMenu={handlePlaylistContextMenu}
                                    handleAddTracks={handleAddTracks} />;
                            })
                        )}
                    </View>
                ) : null}

                {providerPlaylists.length > 0 ? (
                    <View className="pt-2 pb-1">
                        <Text className={cn(
                            "h-7 px-2",
                            sectionHeading,
                            glassNavigation ? glassLabel : "text-white/40",
                            glassNavigation ? "h-5 self-start leading-5 mt-1 mb-1" : "leading-7",
                        )}>
                            Streaming Playlists
                        </Text>
                        {providerPlaylists.map((playlist) => (
                            <ProviderPlaylistRow key={`${playlist.provider}:${playlist.id}`} playlist={playlist}
                                onSelect={handleSelectProviderPlaylist} glassNavigation={glassNavigation} />
                        ))}
                    </View>
                ) : null}

                <View className="pt-2 pb-2">
                    <SidebarHeading glassNavigation={glassNavigation}>Sources</SidebarHeading>
                    <View className={cn("h-7 justify-center px-2", glassNavigation && "rounded-md bg-white/50")}>
                        <Text className={cn("text-sm", sourceInk)}>✓ Local Music</Text>
                    </View>
                    <Button
                        className={sourceRowClassName}
                        onClick={() => state$.assign({ showSettings: true, showSettingsPage: "spotify" })}
                    >
                        <ProviderBadge provider="spotify" compact />
                        <Text className={cn("flex-1 text-sm", sourceInk)}>{spotifyStatus.authenticated ? "✓ Spotify" : "Spotify"}</Text>
                        {!spotifyStatus.enabled || !spotifyStatus.authenticated ? <Text className={cn("text-xs", setupInk)}>Set up</Text> : null}
                    </Button>
                    <Button
                        className={sourceRowClassName}
                        onClick={() => state$.assign({ showSettings: true, showSettingsPage: "apple-music" })}
                    >
                        <ProviderBadge provider="appleMusic" compact />
                        <Text className={cn("flex-1 text-sm", sourceInk)}>{appleMusicStatus.authenticated ? "✓ Apple Music" : "Apple Music"}</Text>
                        {!appleMusicStatus.enabled || !appleMusicStatus.authenticated ? <Text className={cn("text-xs", setupInk)}>Set up</Text> : null}
                    </Button>
                </View>
            </ScrollView>
        </View>
    );
}

const ProviderPlaylistRow = memo(function ProviderPlaylistRow({ playlist, onSelect, glassNavigation }: {
    playlist: ProviderPlaylist;
    glassNavigation?: boolean;
    onSelect: (playlist: ProviderPlaylist) => void;
}) {
    const isSelected = useValue(() => libraryUI$.selectedView.get() === "provider-playlist"
        && providerLibrary$.selectedPlaylist.provider.get() === playlist.provider
        && providerLibrary$.selectedPlaylist.id.get() === playlist.id);
    const listItemStyles = useListItemStyles();
    return <Button
        className={listItemStyles.getRowClassName({
            variant: "compact",
            isSelected,
            className: cn("h-7 rounded-md px-2 gap-2", glassNavigation && (isSelected ? glassSelectedRow : glassRow)),
        })}
        onClick={() => void onSelect(playlist)}
        onDoubleClick={() => {
            void selectProviderPlaylist(playlist)
                .then(() => {
                    const tracks = providerLibrary$.selectedTracks.peek();
                    if (tracks.length > 0) localAudioControls.queue.append(tracks);
                })
                .catch((error) => showToast(error instanceof Error ? error.message : `Could not load ${playlist.name}.`, "error"));
        }}
    >
        <ProviderBadge provider={playlist.provider} compact />
        <Text className={cn("flex-1 text-sm", glassNavigation ? "text-black" : isSelected ? listItemStyles.text.primary : listItemStyles.text.secondary)} numberOfLines={1}>
            {playlist.name}
        </Text>
        <Text className={listItemStyles.getMetaClassName({ className: glassNavigation ? "text-black" : undefined })}>{playlist.trackCount || ""}</Text>
    </Button>;
});

type PlaylistEditingState = {
    tempPlaylistId: string | null;
    tempPlaylistName: string;
    editingPlaylistId: string | null;
    editingPlaylistName: string;
    activeNativeDropPlaylistId: string | null;
};

function AddPlaylistButton({ editing$, onAdd, glassNavigation }: {
    editing$: Observable<PlaylistEditingState>;
    onAdd: () => void;
    glassNavigation?: boolean;
}) {
    const disabled = useValue(() => editing$.tempPlaylistId.get() !== null);
    return <Button icon={glassNavigation ? undefined : "plus"} variant="icon" size="small" accessibilityLabel="Add playlist"
        disabled={disabled} onClick={onAdd}
        className={glassNavigation ? cn("items-center justify-center", glassRow) : "bg-transparent hover:bg-white/10"}
    >
        {glassNavigation ? <Icon name="plus" size={14} color="black" /> : null}
    </Button>;
}

function PlaylistNameInput({ value$, ...props }: ComponentProps<typeof TextInput> & { value$: Observable<string> }) {
    const value = useValue(value$);
    return <TextInput {...props} value={value} onChangeText={value$.set} />;
}

function LibraryPlaylistRow({ playlist, editing$, glassNavigation, finalizeTempPlaylist, finalizeRename, handlePlaylistDoubleClick, handlePlaylistContextMenu, handleAddTracks }: {
    playlist: LocalPlaylist;
    glassNavigation?: boolean;
    editing$: Observable<PlaylistEditingState>;
    finalizeTempPlaylist: () => Promise<void>;
    finalizeRename: () => Promise<void>;
    handlePlaylistDoubleClick: (playlist: LocalPlaylist, event?: NativeMouseEvent) => void;
    handlePlaylistContextMenu: (playlist: LocalPlaylist, event: NativeMouseEvent, mode?: "full" | "basic") => Promise<void>;
    handleAddTracks: (id: string, paths: string[]) => Promise<void>;
}) {
    const listItemStyles = useListItemStyles();
    const setActiveNativeDropPlaylistId = editing$.activeNativeDropPlaylistId.set;
    const isSelected = useValue(() => libraryUI$.selectedView.get() === "playlist" && libraryUI$.selectedPlaylistId.get() === playlist.id);
    const isTemp = useValue(() => playlist.id === editing$.tempPlaylistId.get());
    const isEditing = useValue(() => playlist.id === editing$.editingPlaylistId.get());
    const isDroppable = playlist.source === "cache" && Boolean(playlist.filePath);
    const isNativeDropActive = useValue(() => Platform.OS === "macos" && isDroppable && editing$.activeNativeDropPlaylistId.get() === playlist.id);

    if (isTemp) {
        return (
            <View
                key={playlist.id}
                className={listItemStyles.getRowClassName({
                    variant: "compact",
                    isSelected: true,
                    isInteractive: false,
                    className: cn("h-7 rounded-md px-2", glassNavigation && glassSelection),
                })}
            >
                <PlaylistNameInput
                    value$={editing$.tempPlaylistName}
                    onSubmitEditing={finalizeTempPlaylist}
                    onBlur={finalizeTempPlaylist}
                    autoFocus
                    selectTextOnFocus
                    placeholder="New Playlist"
                    className={cn("flex-1 text-sm", glassNavigation ? "text-black" : "text-text-primary")}
                />
            </View>
        );
    }

    if (isEditing) {
        return (
            <View
                key={playlist.id}
                className={listItemStyles.getRowClassName({
                    variant: "compact",
                    isSelected: true,
                    isInteractive: false,
                    className: cn("h-7 rounded-md px-2", glassNavigation && glassSelection),
                })}
            >
                <PlaylistNameInput
                    value$={editing$.editingPlaylistName}
                    onSubmitEditing={finalizeRename}
                    onBlur={finalizeRename}
                    autoFocus
                    selectTextOnFocus
                    placeholder="Playlist name"
                    className={cn("flex-1 text-sm", glassNavigation ? "text-black" : "text-text-primary")}
                />
            </View>
        );
    }

    const renderRow = (className?: string) => (
        <Button
            className={cn(
                listItemStyles.getRowClassName({
                    variant: "compact",
                    isSelected,
                    className: cn("h-7 rounded-md px-2", glassNavigation && (isSelected ? glassSelectedRow : glassRow)),
                }),
                className,
            )}
            onClick={() => selectLibraryPlaylist(playlist.id)}
            onDoubleClick={(event) => handlePlaylistDoubleClick(playlist, event)}
            onRightClick={(event) => handlePlaylistContextMenu(playlist, event)}
        >
            <View className="flex-1 flex-row items-center justify-between overflow-hidden">
                <Text
                    className={cn(
                        "text-sm truncate flex-1 pr-2",
                        glassNavigation ? "text-black" : isSelected ? listItemStyles.text.primary : listItemStyles.text.secondary,
                    )}
                    numberOfLines={1}
                >
                    {playlist.name}
                </Text>
                <Text className={listItemStyles.getMetaClassName({ className: glassNavigation ? "text-black" : undefined })}>
                    {playlist.trackCount}
                </Text>
            </View>
        </Button>
    );

    if (Platform.OS === "macos") {
        return (
            <DragDropView
                key={playlist.id}
                className={cn(
                    "relative",
                    isNativeDropActive ? "bg-blue-500/15 border border-blue-400/50" : "",
                )}
                acceptedTypes={[musicTrackMime]} onDragEnter={() => {
                    if (isDroppable) {
                        setActiveNativeDropPlaylistId(playlist.id);
                    }
                }}
                onDragLeave={() => {
                    setActiveNativeDropPlaylistId((prev) =>
                        prev === playlist.id ? null : prev,
                    );
                }}
                onDrop={(event) => {
                    setActiveNativeDropPlaylistId((prev) =>
                        prev === playlist.id ? null : prev,
                    );
                    const tracks = droppedMusicTracks(event);
                    const trackPaths = tracks
                        .map((track) => track.filePath ?? track.id)
                        .filter((path): path is string => Boolean(path));
                    if (isDroppable && trackPaths.length > 0) {
                        void handleAddTracks(playlist.id, trackPaths);
                    }
                }}
            >
                {renderRow()}
            </DragDropView>
        );
    }

    if (!isDroppable) {
        return <View key={playlist.id}>{renderRow()}</View>;
    }

    return (
        <View key={playlist.id} className="relative">
            <DroppableZone
                id={`library-playlist-drop-${playlist.id}`}
                className="absolute inset-0"
                allowDrop={(item: DraggedItem) => {
                    if (item.sourceZoneId !== MEDIA_LIBRARY_DRAG_ZONE_ID) {
                        return false;
                    }

                    const data = item.data as MediaLibraryDragData;
                    return data?.type === "media-library-tracks" && data.tracks.length > 0;
                }}
                onDrop={(item: DraggedItem) => {
                    const data = item.data as MediaLibraryDragData;
                    if (data?.type !== "media-library-tracks") {
                        return;
                    }

                    const trackPaths = data.tracks
                        .map((track) => track.filePath)
                        .filter((path): path is string => Boolean(path));
                    if (trackPaths.length === 0) {
                        return;
                    }

                    void handleAddTracks(playlist.id, trackPaths);
                }}
            >
                {(isActive) =>
                    isActive ? (
                        <View className="absolute inset-0 rounded-md bg-blue-500/15 border border-blue-400/50" />
                    ) : null
                }
            </DroppableZone>
            {renderRow()}
        </View>
    );

}

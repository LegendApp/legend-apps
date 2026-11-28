import type { DataSourceOperation } from "@legendapp/list/react-native";
import type { Observable } from "@legendapp/state";
import { useObservable } from "@legendapp/state/react";
import type { HotkeyHandlerContext } from "@legendapp/spark/shortcuts/commands";
import { useStableCallback } from "@legend-apps/runtime-utils";
import type { NativeMouseEvent } from "../types/NativeMouseEvent";
import { playlistNavigationState$ } from "../state/playlistNavigationState";
import { useOnHotkeys } from "../systems/keyboard/Keyboard";
import { KeyCodes } from "../systems/keyboard/KeyboardManager";
import { state$ } from "../systems/State";

interface UsePlaylistSelectionOptions<T extends { isSeparator?: boolean }> {
    items: T[];
    onDeleteSelection?: (indices: number[]) => void;
}

interface UsePlaylistSelectionResult {
    selectedIndices$: Observable<Set<number>>;
    handleTrackClick: (index: number, event?: NativeMouseEvent) => void;
    syncSelectionAfterReorder: (fromIndex: number, toIndex: number) => void;
    applySelectionOperations: (operations: DataSourceOperation[]) => void;
    clearSelection: () => void;
}

/** Maps an index through a list mutation; -1 when the item was removed. */
export function mapIndexThroughOperation(index: number, operation: DataSourceOperation): number {
    switch (operation.type) {
        case "splice":
            if (index < operation.index) return index;
            if (index < operation.index + operation.deleteCount) return -1;
            return index - operation.deleteCount + operation.insertCount;
        case "move": {
            if (index >= operation.from && index < operation.from + operation.count) {
                return operation.to + index - operation.from;
            }
            const withoutRange = index >= operation.from + operation.count ? index - operation.count : index;
            return withoutRange >= operation.to ? withoutRange + operation.count : withoutRange;
        }
        case "update":
            return index;
        case "reset":
            return -1;
    }
}

function createRangeSelection(start: number, end: number): Set<number> {
    const [minIndex, maxIndex] = start < end ? [start, end] : [end, start];
    const selection = new Set<number>();

    for (let i = minIndex; i <= maxIndex; i += 1) {
        selection.add(i);
    }

    return selection;
}

export function usePlaylistSelection<T extends { isSeparator?: boolean }>(
    options: UsePlaylistSelectionOptions<T>,
): UsePlaylistSelectionResult {
    const { items, onDeleteSelection } = options;
    const selectedIndices$ = useObservable<Set<number>>(new Set());
    const selectionAnchor$ = useObservable<number>(-1);
    const selectionFocus$ = useObservable<number>(-1);
    const itemsLength = items.length;

    const updateSelectionState = useStableCallback((nextSelection: Set<number>) => {
        selectedIndices$.set(nextSelection);
        playlistNavigationState$.hasSelection.set(nextSelection.size > 0);
    });

    const setAnchorAndFocus = useStableCallback((anchor: number, focus: number) => {
        selectionAnchor$.set(anchor);
        selectionFocus$.set(focus);
    });

    const clearSelection = useStableCallback(() => {
        // Callers may observe dataset changes; clearing must not subscribe them to selection.
        const currentSelection = selectedIndices$.peek();
        if (currentSelection.size === 0 && selectionAnchor$.peek() === -1 && selectionFocus$.peek() === -1) {
            return;
        }

        updateSelectionState(new Set());
        setAnchorAndFocus(-1, -1);
    });

    const applySingleSelection = useStableCallback((index: number) => {
        updateSelectionState(new Set<number>([index]));
        setAnchorAndFocus(index, index);
    });

    const applyRangeSelection = useStableCallback((anchor: number, focus: number) => {
        updateSelectionState(createRangeSelection(anchor, focus));
        selectionFocus$.set(focus);
    });

    const toggleSelection = useStableCallback((index: number) => {
        const nextSelection = new Set(selectedIndices$.get());

        if (nextSelection.has(index)) {
            nextSelection.delete(index);
            updateSelectionState(nextSelection);

            if (nextSelection.size === 0) {
                setAnchorAndFocus(-1, -1);
                return;
            }

            if (selectionFocus$.get() === index) {
                const nextFocus = Math.min(...nextSelection);
                selectionFocus$.set(nextFocus);

                if (!nextSelection.has(selectionAnchor$.get())) {
                    selectionAnchor$.set(nextFocus);
                }
            }

            return;
        }

        nextSelection.add(index);
        updateSelectionState(nextSelection);
        setAnchorAndFocus(index, index);
    });

    const canHandleHotkeys = useStableCallback(() => {
        if (itemsLength === 0) {
            return false;
        }

        if (playlistNavigationState$.isSearchDropdownOpen.get()) {
            return false;
        }

        return true;
    });

    const shouldHandleHotkeys = useStableCallback(() => {
        if (!canHandleHotkeys()) {
            return false;
        }

        if (state$.isDropdownOpen.get()) {
            return false;
        }

        return true;
    });

    const getPrimarySelectionIndex = useStableCallback(() => {
        const focusIndex = selectionFocus$.get();
        if (focusIndex !== -1) {
            return focusIndex;
        }
        const currentSelection = selectedIndices$.get();
        if (currentSelection.size === 0) {
            return -1;
        }
        return Math.min(...currentSelection);
    });

    const moveSelection = useStableCallback((direction: "up" | "down", pressedKeys: ReadonlySet<number>) => {
        if (!shouldHandleHotkeys()) {
            return false;
        }

        const hasShift = pressedKeys.has(KeyCodes.MODIFIER_SHIFT);
        const currentFocus = selectionFocus$.get();
        const currentSelection = selectedIndices$.get();
        const baseIndex =
            currentFocus !== -1
                ? currentFocus
                : currentSelection.size > 0
                  ? direction === "up"
                      ? Math.min(...currentSelection)
                      : Math.max(...currentSelection)
                  : direction === "up"
                    ? 0
                    : -1;

        const nextIndex =
            direction === "up"
                ? baseIndex <= 0
                    ? itemsLength - 1
                    : baseIndex - 1
                : baseIndex >= itemsLength - 1 || baseIndex === -1
                  ? 0
                  : baseIndex + 1;

        if (hasShift && selectionAnchor$.get() !== -1) {
            applyRangeSelection(selectionAnchor$.get(), nextIndex);
        } else {
            applySingleSelection(nextIndex);
        }
        return true;
    });

    const moveSelectionUp = useStableCallback((context: HotkeyHandlerContext) => {
        return moveSelection("up", context.pressedKeys);
    });

    const moveSelectionDown = useStableCallback((context: HotkeyHandlerContext) => {
        return moveSelection("down", context.pressedKeys);
    });

    const applySelectionOperations = useStableCallback((operations: DataSourceOperation[]) => {
        const mapIndex = (index: number) =>
            operations.reduce((mapped, operation) => (mapped === -1 ? -1 : mapIndexThroughOperation(mapped, operation)), index);

        const currentSelection = selectedIndices$.peek();
        if (currentSelection.size > 0) {
            const nextSelection = new Set<number>();
            currentSelection.forEach((index) => {
                const mapped = mapIndex(index);
                if (mapped !== -1) nextSelection.add(mapped);
            });
            updateSelectionState(nextSelection);
        }

        const anchor = selectionAnchor$.peek();
        const focus = selectionFocus$.peek();
        setAnchorAndFocus(anchor === -1 ? -1 : mapIndex(anchor), focus === -1 ? -1 : mapIndex(focus));
    });

    const syncSelectionAfterReorder = useStableCallback((fromIndex: number, toIndex: number) => {
        const length = itemsLength;
        if (length === 0) {
            return;
        }

        const boundedFrom = Math.max(0, Math.min(fromIndex, length - 1));
        const boundedTarget = Math.max(0, Math.min(toIndex, length));

        if (boundedFrom === boundedTarget || (boundedFrom < boundedTarget && boundedFrom + 1 === boundedTarget)) {
            return;
        }

        const finalIndex = boundedFrom < boundedTarget
            ? Math.max(0, Math.min(boundedTarget - 1, length - 1))
            : Math.max(0, Math.min(boundedTarget, length - 1));
        applySelectionOperations([{ type: "move", from: boundedFrom, to: finalIndex, count: 1 }]);
    });

    const handleTrackClick = useStableCallback((index: number, event?: NativeMouseEvent) => {
        const track = items[index];

        if (track?.isSeparator) {
            return;
        }

        const isShiftPressed = event?.shiftKey;
        const isMultiToggle = event?.metaKey || event?.ctrlKey;
        if (__DEV__) {
            console.log("Queue -> select index", index, {
                shift: isShiftPressed,
                meta: isMultiToggle,
            });
        }

        if (isShiftPressed) {
            const anchorIndex = selectionAnchor$.get();
            const start = anchorIndex !== -1 ? anchorIndex : index;
            applyRangeSelection(start, index);
            if (anchorIndex === -1) {
                selectionAnchor$.set(index);
            }
            return;
        }

        if (isMultiToggle) {
            toggleSelection(index);
            return;
        }

        applySingleSelection(index);
    });

    const activateSelection = useStableCallback(() => {
        if (!shouldHandleHotkeys()) {
            return false;
        }

        const currentIndex = getPrimarySelectionIndex();
        if (currentIndex >= 0 && currentIndex < itemsLength) {
            handleTrackClick(currentIndex);
            return true;
        }
        return false;
    });

    const handleDeleteHotkey = useStableCallback(() => {
        console.log("Playlist.handleDeleteHotkey", { canHandleHotkeys: canHandleHotkeys() });
        if (!onDeleteSelection || !canHandleHotkeys()) {
            return false;
        }

        const currentSelection = selectedIndices$.get();
        if (currentSelection.size === 0) {
            return false;
        }

        const indices = Array.from(currentSelection).sort((a, b) => a - b);
        onDeleteSelection(indices);
        clearSelection();
        return true;
    });

    const selectAllItems = useStableCallback(() => {
        if (!shouldHandleHotkeys()) {
            return false;
        }

        if (items.length === 0) {
            clearSelection();
            return false;
        }

        const selectableIndices: number[] = [];
        for (let index = 0; index < items.length; index += 1) {
            if (!items[index]?.isSeparator) {
                selectableIndices.push(index);
            }
        }

        if (selectableIndices.length === 0) {
            clearSelection();
            return false;
        }

        updateSelectionState(new Set(selectableIndices));
        setAnchorAndFocus(selectableIndices[0], selectableIndices[selectableIndices.length - 1]);
        return true;
    });

    const handleEscapeHotkey = useStableCallback(() => {
        if (!shouldHandleHotkeys()) {
            return false;
        }

        const hadSelection = selectedIndices$.get().size > 0;
        clearSelection();
        return hadSelection;
    });

    const deleteHotkey = onDeleteSelection ? handleDeleteHotkey : undefined;

    useOnHotkeys(
        {
            Up: moveSelectionUp,
            Down: moveSelectionDown,
            Enter: activateSelection,
            Space: activateSelection,
            Delete: deleteHotkey,
            Backspace: deleteHotkey,
            ForwardDelete: deleteHotkey,
            SelectAll: selectAllItems,
            Escape: handleEscapeHotkey,
        },
        { priority: 200 },
    );

    return {
        selectedIndices$,
        handleTrackClick,
        syncSelectionAfterReorder,
        applySelectionOperations,
        clearSelection,
    };
}

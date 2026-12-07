import { observable } from "@legendapp/state";
import { act, render, renderHook } from "@testing-library/react-native";
import type { DataSourceMutationBatch } from "@legendapp/list/react-native";
import type { DiffDocument, DiffFileSummary } from "@legend-apps/diff-parser";
import type { VirtualizedFixedDocumentListRef } from "@legend-apps/virtualized-document";
import { useLayoutEffect } from "react";
import { findFileIndexForRow } from "../../viewer/diffLoadedDocumentIndexes";
import type { DiffSearchResult } from "../../viewer/diffSearch";
import { DiffSideBySideInlineMergeDataSource, type DiffSideBySideProjectionDataSource } from "../../viewer/diffSideBySideInlineMergeDataSource";
import { DiffUnifiedInlineMergeDataSource } from "../../viewer/diffUnifiedInlineMergeDataSource";
import { diffTitlebarTopInset } from "../../viewer/diffViewerConstants";
import type { DiffViewerModel } from "../../viewer/diffViewerModel";
import type { DiffInlineListSource } from "../diffWindowTypes";
import { useDiffViewerNavigation } from "../useDiffViewerNavigation";

type NavigationOptions = Parameters<typeof useDiffViewerNavigation>[0];

function createOptions(overrides: Partial<NavigationOptions> & { scrollToIndex: jest.Mock }): NavigationOptions {
  const { scrollToIndex, ...rest } = overrides;
  return {
    loadedDocument: {} as DiffDocument, viewMode: "unified", unifiedHunkRowIndexSet: new Set<number>(),
    sideBySideHunkHeaderIndexes: new Set<number>(),
    listRef: { current: { getState: () => ({ scroll: 0 }), scrollToIndex } as unknown as VirtualizedFixedDocumentListRef }, listTopInset: 0,
    sideBySideListIndexByRowIndex: new Map(), inlineListSourceRef: { current: null },
    collapsedFileIndexList: [], sideBySideRowCount: 0, state$: observable({ status: "empty" }) as unknown as DiffViewerModel["state$"],
    activeFileIndex$: observable<number | null>(null), setCollapsedFileIndexesValue: jest.fn(), searchResults$: observable([]) as unknown as DiffViewerModel["searchResults$"],
    setActiveSearchResultIndex: jest.fn(), activeSearchResultIndex$: observable(-1) as unknown as DiffViewerModel["activeSearchResultIndex$"],
    searchQuery$: observable("") as unknown as DiffViewerModel["searchQuery$"], lastSubmittedSearchQueryRef: { current: "" }, setSearchQuery: jest.fn(),
    ...rest,
  } as unknown as NavigationOptions;
}

describe("sidebar file clicks", () => {
  const rowHeight = 20;
  const files = [
    { index: 0, path: "a.ts", rowStart: 0, rowCount: 10 },
    { index: 1, path: "b.ts", rowStart: 10, rowCount: 10 },
  ] as unknown as DiffFileSummary[];

  // A list whose first unobscured row sits `obscuredTop` px below its top edge. Like the real list,
  // it reports the first unobscured row as the top item, which drives the sidebar highlight.
  it.each([
    ["content scrolls under the titlebar", diffTitlebarTopInset],
    ["a repository banner sits above the list", 0],
  ])("keep the clicked file highlighted when %s", async (_case, obscuredTop) => {
    const activeFileIndex$ = observable<number | null>(null);
    const scrollToIndex = jest.fn(async ({ index, viewOffset = 0 }: { index: number; viewOffset?: number }) => {
      const topRow = Math.floor((index * rowHeight - viewOffset + obscuredTop) / rowHeight);
      activeFileIndex$.set(findFileIndexForRow(files, topRow));
    });
    const source = new DiffUnifiedInlineMergeDataSource({ collapsedFileIndexes: new Set(), files, itemCount: 20, mergeItemIndexesByFileIndex: new Map() });
    const options = createOptions({ activeFileIndex$, inlineListSourceRef: { current: source }, listTopInset: obscuredTop, scrollToIndex });
    const { result, unmount } = await renderHook(() => useDiffViewerNavigation(options));
    activeFileIndex$.set(1);
    result.current.scrollToFile(files[1]);
    expect(activeFileIndex$.peek()).toBe(1);
    await unmount();
  });

  it("land on the live side-by-side index after the parent commits a collapse", async () => {
    const sideBySideFiles = [{ index: 0, rowStart: 0, rowCount: 4 }, { index: 1, rowStart: 4, rowCount: 2 }] as DiffFileSummary[];
    let collapsed = false;
    const listeners = new Set<(batch: DataSourceMutationBatch) => void>();
    const base: DiffSideBySideProjectionDataSource = {
      getDocumentGeneration: () => 0,
      getFileLocation: (fileIndex) => ({ collapsed: fileIndex === 0 && collapsed, listIndex: fileIndex === 0 ? 0 : collapsed ? 1 : 4 }),
      getItem: (index) => (collapsed && index > 0 ? index + 3 : index),
      getKey: (index) => String(index),
      getLength: () => (collapsed ? 3 : 6),
      getRevision: () => (collapsed ? 1 : 0),
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const source = new DiffSideBySideInlineMergeDataSource(base, sideBySideFiles);
    const scrollToIndex = jest.fn(async () => undefined);
    const options = createOptions({ inlineListSourceRef: { current: null }, scrollToIndex, viewMode: "blocks" });
    let navigation: ReturnType<typeof useDiffViewerNavigation> | undefined;
    // Like DiffLoadedContentPane: the child registers its source before the parent's layout effect
    // applies the collapse to the native projection.
    function Pane({ onInlineListSourceChanged }: { onInlineListSourceChanged: (source: DiffInlineListSource | null) => void }) {
      useLayoutEffect(() => {
        onInlineListSourceChanged(source);
        return () => onInlineListSourceChanged(null);
      }, [onInlineListSourceChanged]);
      return null;
    }
    function Window({ collapseFirstFile }: { collapseFirstFile: boolean }) {
      navigation = useDiffViewerNavigation(options);
      useLayoutEffect(() => {
        if (collapseFirstFile && !collapsed) {
          collapsed = true;
          listeners.forEach((listener) => listener({
            previousRevision: 0, revision: 1, previousLength: 6, length: 3,
            operations: [{ type: "splice", index: 1, deleteCount: 3, insertCount: 0 }],
          }));
        }
      }, [collapseFirstFile]);
      return <Pane onInlineListSourceChanged={navigation.handleInlineListSourceChanged} />;
    }
    const screen = await render(<Window collapseFirstFile={false} />);
    await act(() => screen.rerender(<Window collapseFirstFile />));

    navigation!.scrollToFile(sideBySideFiles[1]);
    expect(source.getListIndexByFileIndex().get(1)).toBe(1);
    expect(scrollToIndex).toHaveBeenLastCalledWith(expect.objectContaining({ index: 1 }));
    await screen.unmount();
  });
});

describe("unified search and hunk navigation", () => {
  // File 0 (rows 0-3) shows five merge rows in place of its three body rows; file 1 is rows 4-6.
  const files = [
    { index: 0, path: "conflict.ts", rowStart: 0, rowCount: 4 },
    { index: 1, path: "below.ts", rowStart: 4, rowCount: 3 },
  ] as unknown as DiffFileSummary[];
  const lineResult = (rowIndex: number) => ({ fileIndex: 1, id: `row-${rowIndex}`, kind: "line", rowIndex }) as unknown as DiffSearchResult;

  async function navigate(source: DiffUnifiedInlineMergeDataSource, rowIndex: number) {
    const scrollToIndex = jest.fn(async (_options: { index: number }) => undefined);
    const options = createOptions({
      inlineListSourceRef: { current: source },
      scrollToIndex,
      searchResults$: observable([lineResult(rowIndex)]) as unknown as DiffViewerModel["searchResults$"],
      state$: observable({ status: "loaded", files }) as unknown as DiffViewerModel["state$"],
      unifiedHunkRowIndexSet: new Set([rowIndex]),
    });
    const { result, unmount } = await renderHook(() => useDiffViewerNavigation(options));
    result.current.handleSearchSubmit("query", 1);
    result.current.navigateToNextHunk();
    await unmount();
    return scrollToIndex.mock.calls.map(([call]) => call.index);
  }

  it("target rows after a resized merge body", async () => {
    const source = new DiffUnifiedInlineMergeDataSource({
      collapsedFileIndexes: new Set(), files, itemCount: 7, mergeItemIndexesByFileIndex: new Map([[0, [-1, -2, -3, -4, -5]]]),
    });
    expect(source.getItem(7)).toBe(5);
    expect(await navigate(source, 5)).toEqual([7, 7]);
  });

  it("skip rows beyond the progressive item cap with an earlier file collapsed", async () => {
    const source = new DiffUnifiedInlineMergeDataSource({
      collapsedFileIndexes: new Set([0]), files, itemCount: 5, mergeItemIndexesByFileIndex: new Map(),
    });
    expect(source.getLength()).toBe(2);
    expect(await navigate(source, 4)).toEqual([1, 1]);
    expect(await navigate(source, 5)).toEqual([]);
  });
});

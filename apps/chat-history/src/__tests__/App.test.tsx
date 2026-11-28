import { addAppListener } from "@legendapp/spark/app";
import { Fragment, Profiler } from "react";
import { getRecentChats, openChat, type ChatDocument, type ChatSummary } from "@legend-apps/chat-history";
import { openWindow, setWindowOptions } from "@legendapp/spark/windows";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { App, ChatHistoryWindow } from "../App";
import { emitChatBenchmarkEvent, getChatBenchmarkConfig } from "../chatBenchmark";
import { readSavedChatSelection } from "../chatStorage";
jest.mock("react-native", () => ({
    ActivityIndicator: "ActivityIndicator",
    Platform: { OS: "macos" },
    Pressable: "Pressable",
    StyleSheet: { create: (styles: unknown) => styles },
    Text: "Text",
    View: "View",
}));
jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn() } }));
jest.mock("@legendapp/spark/ui/split-view", () => ({
    SidebarSplitView: ({ sidebar, content }: any) => <>{sidebar}{content}</>,
}));
jest.mock("@legend-apps/chat-history", () => ({
    cancelPendingOpen: jest.fn(),
    getRecentChats: jest.fn().mockResolvedValue([]),
    openChat: jest.fn(),
}));
jest.mock("@legend-apps/theme", () => ({
    useSystemLegendDisplayTheme: () => ({
        appearance: "light",
        colors: { windowBackground: "#f5f6f8", background: "#fff", surfaceMuted: "#eee" },
    }),
}));
jest.mock("@legendapp/spark/windows", () => ({
    useWindowId: () => "main", WindowProvider: ({ children }: any) => children,
    openWindow: jest.fn(), setWindowOptions: jest.fn(async () => {}),
}));
jest.mock("@legendapp/spark/app", () => ({ addAppListener: jest.fn(() => ({ remove: jest.fn() })) }));
jest.mock("@legendapp/list/react-native", () => ({ LegendList: "LegendList" }));
jest.mock("../ChatComposer", () => ({ ChatComposer: "ChatComposer" }));
jest.mock("../ChatHistoryAppMenu", () => ({ ChatHistoryAppMenu: "ChatHistoryAppMenu" }));
jest.mock("../DemoTranscriptRow", () => ({ DemoTranscriptRow: "DemoTranscriptRow" }));
jest.mock("../TranscriptRow", () => ({ TranscriptRow: "TranscriptRow" }));
jest.mock("../chatStorage", () => ({
    flushSelectedChatWrite: jest.fn(),
    readSavedChatSelection: jest.fn(() => ({})),
    writeSelectedChat: jest.fn(),
}));
jest.mock("../chatBenchmark", () => ({
    emitChatBenchmarkEvent: jest.fn(),
    getChatBenchmarkConfig: jest.fn(),
}));
describe("Chat History host window", () => {
    let renderer: ReactTestRenderer;
    beforeAll(() => {
        (globalThis as {
            IS_REACT_ACT_ENVIRONMENT?: boolean;
        }).IS_REACT_ACT_ENVIRONMENT = true;
    });
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getRecentChats).mockResolvedValue([]);
        jest.mocked(openChat).mockImplementation(() => new Promise(() => { }));
    });
    afterEach(async () => {
        if (renderer) {
            await act(async () => renderer.unmount());
        }
    });
    it("renders one chat in the host and updates that window without opening another", async () => {
        const launchArguments = ["Legend Chat History", "--example-launch-argument"];
        await act(async () => {
            renderer = create(<App launchArguments={launchArguments}/>);
        });
        expect(renderer!.root.findAllByType(ChatHistoryWindow)).toHaveLength(1);
        expect(renderer!.root.findByType(ChatHistoryWindow).props.launchArguments).toBe(launchArguments);
        expect(getChatBenchmarkConfig).toHaveBeenCalledWith(launchArguments);
        expect(getRecentChats).toHaveBeenCalledTimes(1);
        expect(setWindowOptions).toHaveBeenCalledWith("main", {
            title: "Legend Chat History",
            ...{
                appearance: "system",
                backgroundColor: "#f5f6f8",
                macos: {
                    titleBar: {
                        contentLayout: "fullSize",
                        separator: "shadow"
                    }
                }
            }
        });
        expect(openWindow).not.toHaveBeenCalled();
        expect(JSON.stringify(renderer!.toJSON())).toContain("No local Codex or Claude transcripts found.");
    });
    it("discovers benchmark chats instead of accepting fixture paths", async () => {
        const initial: ChatSummary = { id: "codex:initial", title: "Initial", path: "/discovered-initial.jsonl", provider: "codex", updatedAt: 2 };
        const secondary: ChatSummary = { id: "codex:secondary", title: "Secondary", path: "/discovered-secondary.jsonl", provider: "codex", updatedAt: 1 };
        jest.mocked(getChatBenchmarkConfig).mockReturnValueOnce({
            eventFileName: "events.json",
            loadImages: false,
            switchDelayMs: 3000,
            topDelayMs: 3000,
            targets: [
                { id: initial.id, provider: initial.provider },
                { id: secondary.id, provider: secondary.provider },
            ],
            version: 2,
        });
        jest.mocked(getRecentChats).mockResolvedValueOnce([initial, secondary]);
        await act(async () => { renderer = create(<App />); });
        expect(getRecentChats).toHaveBeenCalledWith(1000000);
        expect(openChat).toHaveBeenCalledWith("codex", "/discovered-initial.jsonl");
    });
    it("renders imported Codex names and plain previews unchanged", async () => {
        const chats: ChatSummary[] = ["Explicit name", "Indexed name", "Derived request"].map((title, id) => ({
            id: `codex:${id}`, title, path: `/${id}.jsonl`, provider: "codex", updatedAt: 3 - id,
        }));
        jest.mocked(getRecentChats).mockResolvedValueOnce(chats);
        await act(async () => { renderer = create(<App />); });
        const sidebar = renderer!.root.findAllByType("LegendList" as never)[0]!;
        let rows!: ReactTestRenderer;
        try {
            await act(async () => {
                rows = create(<>{chats.map((summary) => <Fragment key={summary.id}>{sidebar.props.renderItem({ item: { type: "chat", id: summary.id, summary } })}</Fragment>)}</>);
            });
            for (const chat of chats) expect(JSON.stringify(rows.toJSON())).toContain(chat.title);
            expect(setWindowOptions).toHaveBeenLastCalledWith("main", expect.objectContaining({ title: chats[0]!.title }));
        } finally {
            if (rows) await act(async () => rows.unmount());
        }
    });
    it("opens a saved chat while catalog discovery is still pending", async () => {
        const saved: ChatSummary = {
            id: "saved",
            path: "/saved.jsonl",
            provider: "codex",
            title: "Saved",
            updatedAt: 1,
        };
        jest.mocked(readSavedChatSelection).mockReturnValueOnce({ selectedChat: saved, selectedId: saved.id });
        jest.mocked(getRecentChats).mockReturnValueOnce(new Promise(() => { }));
        await act(async () => { renderer = create(<App />); });
        expect(openChat).toHaveBeenCalledWith("codex", "/saved.jsonl");
        expect(setWindowOptions).toHaveBeenLastCalledWith("main", expect.objectContaining({ title: "Saved" }));
    });
    it("updates only the old and new selected sidebar rows", async () => {
        const chats: ChatSummary[] = [3, 2, 1].map((id) => ({
            id: String(id), path: `/${id}.jsonl`, title: String(id), provider: "codex", updatedAt: id,
        }));
        jest.mocked(getRecentChats).mockResolvedValueOnce(chats);
        await act(async () => { renderer = create(<App />); });
        const sidebar = renderer!.root.findAllByType("LegendList" as never)[0]!;
        const renders = new Map<string, number>();
        let rows!: ReactTestRenderer;
        try {
            await act(async () => {
                rows = create(<>{chats.map((summary) => (<Profiler key={summary.id} id={summary.id} onRender={(id) => renders.set(id, (renders.get(id) ?? 0) + 1)}>
            {sidebar.props.renderItem({ item: { type: "chat", id: summary.id, summary } })}
          </Profiler>))}</>);
            });
            renders.clear();
            await act(async () => rows.root.findAllByType("Pressable" as never)[1]!.props.onPress());
            expect(renders.get("3")).toBe(1);
            expect(renders.get("2")).toBe(1);
            expect(renders.has("1")).toBe(false);
            expect(rows.root.findAllByType("Pressable" as never)[1]!.props.accessibilityState.selected).toBe(true);
        }
        finally {
            if (rows)
                await act(async () => rows.unmount());
        }
    });
    it("releases a pending document after the window unmounts", async () => {
        const selected: ChatSummary = { id: "one", path: "/one.jsonl", title: "One", provider: "codex", updatedAt: 1 };
        jest.mocked(getRecentChats).mockResolvedValueOnce([selected]);
        let resolveOpen!: (document: ChatDocument) => void;
        jest.mocked(openChat).mockReturnValueOnce(new Promise((resolve) => { resolveOpen = resolve; }));
        await act(async () => { renderer = create(<App />); });
        await act(async () => renderer.unmount());
        const releaseNativeResources = jest.fn();
        await act(async () => resolveOpen({ releaseNativeResources } as unknown as ChatDocument));
        expect(releaseNativeResources).toHaveBeenCalledTimes(1);
    });
    it("refreshes on reopen while retaining an unchanged selected transcript", async () => {
        const original: ChatSummary = { id: "old", title: "Original", path: "/old.jsonl", provider: "codex", updatedAt: 1 };
        const latest: ChatSummary = { id: "new", title: "New", path: "/new.jsonl", provider: "codex", updatedAt: 2 };
        jest.mocked(getRecentChats).mockResolvedValueOnce([original]);
        await act(async () => { renderer = create(<App />); });
        expect(openChat).toHaveBeenCalledTimes(1);
        const reopen = jest.mocked(addAppListener).mock.calls[0]![1];
        const source = renderer!.root.findAllByType("LegendList" as never)[0]!.props.dataSource;
        const batches: unknown[] = [];
        source.subscribe((batch: unknown) => batches.push(batch));
        jest.mocked(getRecentChats).mockResolvedValueOnce([latest, { ...original }]);
        await act(async () => { reopen({ type: "reopen", mainWindowWasVisible: false, hasVisibleWindows: false }); });
        expect(getRecentChats).toHaveBeenCalledTimes(2);
        expect(openChat).toHaveBeenCalledTimes(1);
        const sidebar = renderer!.root.findAllByType("LegendList" as never)[0]!;
        expect(sidebar.props.extraData).toBeUndefined();
        const row = sidebar.props.renderItem({ item: { type: "chat", id: original.id, summary: original } });
        expect(row.props.selectedId$.peek()).toBe(original.id);
        // A refreshed catalog is a whole snapshot, so the sidebar source publishes one reset.
        expect(sidebar.props.dataSource).toBe(source);
        expect(batches).toEqual([{ length: 5, operations: [{ type: "reset" }], previousLength: 4, previousRevision: 1, revision: 2 }]);
        expect(Array.from({ length: source.getLength() }, (_, index) => source.getKey(index)))
            .toEqual(["provider-section:codex", "new", "old", "provider-section-spacer:claude", "provider-section:claude"]);
        await act(async () => { reopen({ type: "reopen", mainWindowWasVisible: false, hasVisibleWindows: true }); });
        expect(getRecentChats).toHaveBeenCalledTimes(2);
    });
    it("ignores a stale catalog response after a newer reopen refresh", async () => {
        let resolveInitial!: (chats: ChatSummary[]) => void;
        jest.mocked(getRecentChats).mockReturnValueOnce(new Promise((resolve) => { resolveInitial = resolve; }));
        await act(async () => { renderer = create(<App />); });
        const reopen = jest.mocked(addAppListener).mock.calls[0]![1];
        const latest: ChatSummary = { id: "new", title: "New", path: "/new.jsonl", provider: "codex", updatedAt: 2 };
        jest.mocked(getRecentChats).mockResolvedValueOnce([latest]);
        await act(async () => { reopen({ type: "reopen", mainWindowWasVisible: false, hasVisibleWindows: false }); });
        await act(async () => { resolveInitial([]); });
        expect(openChat).toHaveBeenCalledTimes(1);
        expect(setWindowOptions).toHaveBeenLastCalledWith("main", expect.objectContaining({ title: "New" }));
    });
    it("keeps the transcript list mounted through benchmark loading and switching", async () => {
        jest.useFakeTimers();
        const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
        globalThis.requestAnimationFrame = (callback) => {
            callback(0);
            return 0;
        };
        const initial: ChatSummary = { id: "initial", title: "Initial", path: "/initial.jsonl", provider: "codex", updatedAt: 2 };
        const secondary: ChatSummary = { ...initial, id: "secondary", path: "/secondary.jsonl" };
        const createDocument = (documentId: string) => ({
            documentId,
            rowCount: 0,
            contentDigest: documentId,
            getTiming: () => ({}),
            releaseNativeResources: jest.fn(),
        } as unknown as ChatDocument);
        const firstDocument = createDocument("first");
        const secondDocument = createDocument("second");
        let resolveFirst!: (document: ChatDocument) => void;
        let resolveSecond!: (document: ChatDocument) => void;
        jest.mocked(getChatBenchmarkConfig).mockReturnValueOnce({
            eventFileName: "switch-events.json",
            loadImages: false,
            switchDelayMs: 100,
            topDelayMs: 100,
            targets: [initial, secondary],
            version: 2,
        });
        jest.mocked(getRecentChats).mockResolvedValueOnce([initial, secondary]);
        jest.mocked(openChat)
            .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
            .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));
        try {
            await act(async () => { renderer = create(<App />); });
            const transcriptList = () => renderer!.root.findAllByType("LegendList" as never)[1]!;
            const list = transcriptList();
            expect(list.props.dataSource.getLength()).toBe(0);
            await act(async () => { resolveFirst(firstDocument); });
            expect(transcriptList()).toBe(list);
            await act(async () => { list.props.onLoad(); });
            expect(emitChatBenchmarkEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                name: "contentReady", phase: "initial", path: initial.path,
            }));
            await act(async () => { jest.advanceTimersByTime(100); });
            expect(emitChatBenchmarkEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                name: "viewportReady", phase: "top", path: initial.path,
            }));
            expect(openChat).toHaveBeenCalledTimes(1);
            await act(async () => { jest.advanceTimersByTime(100); });
            expect(openChat).toHaveBeenLastCalledWith("codex", secondary.path);
            expect(transcriptList()).toBe(list);
            expect(firstDocument.releaseNativeResources).toHaveBeenCalledTimes(1);
            await act(async () => { resolveSecond(secondDocument); });
            expect(transcriptList()).toBe(list);
            expect(list.props.dataKey).toBe(secondary.id);
            await act(async () => { list.props.onLoad(); });
            expect(emitChatBenchmarkEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                name: "contentReady", phase: "switch", path: secondary.path,
            }));
            await act(async () => { jest.runOnlyPendingTimers(); });
        }
        finally {
            globalThis.requestAnimationFrame = originalRequestAnimationFrame;
            jest.useRealTimers();
        }
    });
    it("waits for the first transcript row to become visible before benchmark switching", async () => {
        jest.useFakeTimers();
        const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
        globalThis.requestAnimationFrame = (callback) => {
            callback(0);
            return 0;
        };
        const initial: ChatSummary = { id: "initial", title: "Initial", path: "/initial.jsonl", provider: "codex", updatedAt: 2 };
        const secondary: ChatSummary = { ...initial, id: "secondary", path: "/secondary.jsonl" };
        const document = {
            contentDigest: "first",
            documentId: "first",
            getRowKind: () => "message",
            getRowMetadata: () => ({ imageCount: 0, kind: "assistant" }),
            getTiming: () => ({
                documentMs: 1,
                mappedMs: 2,
                normalizedMs: 3,
                recordCount: 2,
                rowCount: 2,
                scannedMs: 4,
                sourceBytes: 5,
                totalMs: 6,
            }),
            releaseNativeResources: jest.fn(),
            rowCount: 2,
        } as unknown as ChatDocument;
        jest.mocked(getChatBenchmarkConfig).mockReturnValueOnce({
            eventFileName: "visibility-events.json",
            loadImages: false,
            switchDelayMs: 50,
            topDelayMs: 50,
            targets: [initial, secondary],
            version: 2,
        });
        jest.mocked(getRecentChats).mockResolvedValueOnce([initial, secondary]);
        jest.mocked(openChat).mockResolvedValueOnce(document);
        try {
            await act(async () => { renderer = create(<App />); });
            const list = renderer!.root.findAllByType("LegendList" as never)[1]!;
            await act(async () => {
                list.props.onFirstVisibleItemChanged({ index: 1, item: 1, key: "first:1" });
                list.props.renderItem({ item: 1 }).props.onLayout();
            });
            await act(async () => { jest.advanceTimersByTime(50); });
            expect(openChat).toHaveBeenCalledTimes(1);
            expect(emitChatBenchmarkEvent).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                name: "viewportReady",
            }));
            await act(async () => {
                list.props.onFirstVisibleItemChanged({ index: 0, item: 0, key: "first:0" });
            });
            expect(emitChatBenchmarkEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                name: "viewportReady", phase: "top", path: initial.path,
            }));
            await act(async () => { jest.advanceTimersByTime(50); });
            expect(openChat).toHaveBeenLastCalledWith("codex", secondary.path);
        }
        finally {
            globalThis.requestAnimationFrame = originalRequestAnimationFrame;
            jest.useRealTimers();
        }
    });
});

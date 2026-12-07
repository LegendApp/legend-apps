import { addWindowListener, getWindow, openWindow } from "@legendapp/spark/windows";
import { createElement } from "react";
import { act, create } from "react-test-renderer";
import { createDocumentWindowRegistry, isDocumentWindowFocused, openDocumentWindow, trackDocumentWindow, useFocusedDocumentWindowId } from "../documentWindows";

const mockFocusListeners = new Map<string, (event: { focused: boolean }) => void>();

jest.mock("@legendapp/spark/windows", () => ({
  addWindowListener: jest.fn(async (id: string, _type: string, listener: (event: { focused: boolean }) => void) => {
    mockFocusListeners.set(id, listener);
    return { remove: jest.fn(async () => {}) };
  }),
  getWindow: jest.fn(async (id: string) => ({ id, focused: false })),
  openWindow: jest.fn(async ({ id }: { id: string }) => ({ id })),
}));

describe("document windows", () => {
  it("omits absent optional props before opening a native window", async () => {
    await openDocumentWindow("optional", { files: ["/file.ts"], folders: undefined, preparedDocumentId: undefined, workspacePath: undefined }, {});
    expect(openWindow).toHaveBeenLastCalledWith({
      component: "spark.window.optional",
      id: "optional",
      props: { files: ["/file.ts"], windowId: "optional" },
    });
  });

  it("opens numbered instances of the base window component", async () => {
    const untrack = trackDocumentWindow("editor");
    await openDocumentWindow("editor", { folders: ["/repo"] }, { title: "Editor" });
    expect(openWindow).toHaveBeenLastCalledWith({
      component: "spark.window.editor",
      id: "editor-2",
      props: { folders: ["/repo"], windowId: "editor-2" },
      title: "Editor",
    });

    untrack();
    await openDocumentWindow("editor", {}, {});
    expect(openWindow).toHaveBeenLastCalledWith(expect.objectContaining({ id: "editor" }));
  });

  it("releases an instance ID when opening fails", async () => {
    jest.mocked(openWindow).mockRejectedValueOnce(new Error("failed"));
    await expect(openDocumentWindow("viewer", {}, {})).rejects.toThrow("failed");
    await openDocumentWindow("viewer", {}, {});
    expect(openWindow).toHaveBeenLastCalledWith(expect.objectContaining({ id: "viewer" }));
  });

  it("keeps an unadopted window ID available for the next session", async () => {
    const failed = new Set(["pending", "pending-2"]);
    await openDocumentWindow("pending", {}, {}, failed);
    expect(openWindow).toHaveBeenLastCalledWith(expect.objectContaining({ id: "pending-3" }));
  });

  it("routes to the most recently focused registered window", async () => {
    const registry = createDocumentWindowRegistry<string>();
    const cleanups = [trackDocumentWindow("a"), trackDocumentWindow("b")];
    registry.register("a", "target-a");
    const unregisterB = registry.register("b", "target-b");
    await Promise.resolve();
    expect(addWindowListener).toHaveBeenCalledWith("a", "focusChanged", expect.any(Function));
    expect(registry.active()).toBe("target-b");

    mockFocusListeners.get("a")?.({ focused: true });
    expect(registry.active()).toBe("target-a");

    mockFocusListeners.get("b")?.({ focused: true });
    unregisterB();
    expect(registry.active()).toBe("target-a");

    cleanups.forEach(cleanup => cleanup());
    expect(registry.active()).toBe("target-a");
    registry.register("c", "target-c");
    expect(registry.active()).toBe("target-c");
  });

  it("leaves focus with the front window when another opens behind it", async () => {
    const registry = createDocumentWindowRegistry<string>();
    const cleanups = [trackDocumentWindow("front")];
    registry.register("front", "target-front");
    await openDocumentWindow("back", {}, { showBehind: "front" });
    expect(openWindow).toHaveBeenLastCalledWith(expect.objectContaining({ id: "back", showBehind: "front" }));
    cleanups.push(trackDocumentWindow("back"));
    registry.register("back", "target-back");
    expect(registry.active()).toBe("target-front");

    await Promise.resolve();
    mockFocusListeners.get("back")?.({ focused: true });
    expect(registry.active()).toBe("target-back");
    cleanups.forEach(cleanup => cleanup());
  });

  it("records focus on a window behind that was clicked before its listener registered", async () => {
    const registry = createDocumentWindowRegistry<string>();
    const cleanups = [trackDocumentWindow("clicked-front")];
    registry.register("clicked-front", "target-front");
    await openDocumentWindow("clicked-back", {}, { showBehind: "clicked-front" });
    jest.mocked(getWindow).mockResolvedValueOnce({ id: "clicked-back", focused: true } as any);
    cleanups.push(trackDocumentWindow("clicked-back"));
    registry.register("clicked-back", "target-back");
    expect(registry.active()).toBe("target-front");

    await new Promise(resolve => setTimeout(resolve, 0));
    expect(getWindow).toHaveBeenCalledWith("clicked-back");
    expect(registry.active()).toBe("target-back");
    cleanups.forEach(cleanup => cleanup());
  });

  it("knows when another of the app's windows takes focus", async () => {
    const untrack = trackDocumentWindow("focus-a");
    await Promise.resolve();
    expect(isDocumentWindowFocused()).toBe(true);
    mockFocusListeners.get("focus-a")?.({ focused: false });
    expect(isDocumentWindowFocused()).toBe(false);
    mockFocusListeners.get("focus-a")?.({ focused: true });
    expect(isDocumentWindowFocused()).toBe(true);
    untrack();
    expect(isDocumentWindowFocused()).toBe(false);
  });

  it("rerenders subscribers as the key document window changes", async () => {
    let focused: string | null = null;
    const Probe = () => { focused = useFocusedDocumentWindowId(); return null; };
    await act(async () => { create(createElement(Probe)); });
    let untrack!: () => void;
    await act(async () => { untrack = trackDocumentWindow("key-a"); });
    expect(focused).toBe("key-a");
    await act(async () => mockFocusListeners.get("key-a")?.({ focused: false }));
    expect(focused).toBeNull();
    await act(async () => mockFocusListeners.get("key-a")?.({ focused: true }));
    expect(focused).toBe("key-a");
    await act(async () => untrack());
    expect(focused).toBeNull();
  });
});

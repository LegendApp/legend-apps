import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { beforeWindowClose, listWindows } from "@legendapp/spark/windows";
import { beforeQuit, getAppContext } from "@legendapp/spark/app";
import { clearMarkdownQuitChanges } from "../markdownQuitChanges";
import { registerMarkdownWindowQuitGuard, useMarkdownAppExit, useMarkdownWindowCloseRequest, whileOpeningMarkdownEditors } from "../useMarkdownDocumentEvents";

const mockAddAppExitListener = beforeQuit as jest.MockedFunction<typeof beforeQuit>;

jest.mock("@legendapp/spark/app", () => ({
  beforeQuit: jest.fn(),
  getAppContext: jest.fn(async () => ({})),
}));

jest.mock("@legendapp/spark/app/documents", () => ({
  addRecentDocumentOpenListener: jest.fn(),
}));

jest.mock("@legendapp/spark/windows", () => ({
  listWindows: jest.fn(),
  beforeWindowClose: jest.fn(async () => ({ remove: jest.fn(async () => {}) })),
}));

jest.mock("../markdownQuitChanges", () => ({ clearMarkdownQuitChanges: jest.fn(async () => {}) }));
jest.mock("../markdownWindowSession", () => ({ isMarkdownEditorWindowId: (id: string) => id.startsWith("markdown-editor") }));

const stageWindows = jest.fn(async () => {});
type WindowInfo = Awaited<ReturnType<typeof listWindows>>[number];
function showWindows(...ids: string[]) {
  jest.mocked(listWindows).mockResolvedValue(ids.map(id => ({ id }) as WindowInfo));
}
const firstSnapshot = { id: "markdown-editor", layout: null, files: ["/tmp/file.md"], folders: [], sidebarOpen: false, workspacePath: null };

function AppExitHarness({ handleError }: { handleError: (error: unknown) => void }) {
  useMarkdownAppExit(handleError, stageWindows);
  return null;
}

describe("useMarkdownAppExit", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    stageWindows.mockClear();
    jest.mocked(clearMarkdownQuitChanges).mockClear();
    jest.mocked(getAppContext).mockClear();
    jest.mocked(listWindows).mockResolvedValue([]);
    mockAddAppExitListener.mockReset();
    mockAddAppExitListener.mockResolvedValue({ remove: jest.fn(async () => {}) });
  });

  afterEach(async () => {
    try {
      await jest.runOnlyPendingTimersAsync();
    } finally {
      jest.useRealTimers();
    }
  });

  it("vetoes a shown editor until its React quit guard has registered", async () => {
    const secondSnapshot = { ...firstSnapshot, id: "markdown-editor-2" };
    const first = { prepare: jest.fn(async () => true), snapshot: () => firstSnapshot, draftPaths: jest.fn(() => ["Drafts/Untitled.md"]) };
    const second = { ...first, snapshot: () => secondSnapshot };
    const unregister = registerMarkdownWindowQuitGuard(firstSnapshot.id, first);
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    showWindows(firstSnapshot.id, secondSnapshot.id);
    try {
      expect(await quit()).toBe(false);
      expect(stageWindows).not.toHaveBeenCalled();
      expect(first.prepare).not.toHaveBeenCalled();
      const unregisterSecond = registerMarkdownWindowQuitGuard(secondSnapshot.id, second);
      try {
        expect(await quit()).toBe(true);
        expect(stageWindows).toHaveBeenCalledWith([firstSnapshot, secondSnapshot], undefined, ["Drafts/Untitled.md"]);
      } finally {
        unregisterSecond();
      }
    } finally {
      unregister();
      await view.unmount();
    }
  });

  it("vetoes an opening editor even before it appears in the native window list", async () => {
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    let finish!: () => void;
    const opening = whileOpeningMarkdownEditors(() => new Promise<void>(resolve => { finish = resolve; }));
    try {
      expect(await quit()).toBe(false);
      expect(stageWindows).not.toHaveBeenCalled();
    } finally {
      finish();
      await opening;
      await view.unmount();
    }
  });

  it("clears a pending stage and vetoes when a new editor opens before staging answers", async () => {
    let finishStage!: () => void;
    stageWindows.mockImplementationOnce(() => new Promise<void>(resolve => { finishStage = resolve; }));
    const secondSnapshot = { ...firstSnapshot, id: "markdown-editor-2" };
    const first = registerMarkdownWindowQuitGuard(firstSnapshot.id, {
      prepare: async () => true, snapshot: () => firstSnapshot, draftPaths: () => [],
    });
    const prepareSecond = jest.fn(async () => false);
    showWindows(firstSnapshot.id);
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    let second: (() => void) | undefined;
    try {
      const pending = quit();
      await waitFor(() => expect(stageWindows).toHaveBeenCalledTimes(1));
      await whileOpeningMarkdownEditors(async () => {
        showWindows(firstSnapshot.id, secondSnapshot.id);
        second = registerMarkdownWindowQuitGuard(secondSnapshot.id, {
          prepare: prepareSecond, snapshot: () => secondSnapshot, draftPaths: () => [],
        });
      });
      finishStage();
      expect(await pending).toBe(false);
      expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(2);
      expect(await quit()).toBe(false);
      expect(prepareSecond).toHaveBeenCalledTimes(1);
      expect(stageWindows).toHaveBeenCalledTimes(1);
    } finally {
      first();
      second?.();
      await view.unmount();
    }
  });

  it("keeps a newer valid stage when an invalidated older stage answers late", async () => {
    let finishOld!: () => void;
    stageWindows.mockImplementationOnce(() => new Promise<void>(resolve => { finishOld = resolve; }));
    const secondSnapshot = { ...firstSnapshot, id: "markdown-editor-2" };
    const first = registerMarkdownWindowQuitGuard(firstSnapshot.id, {
      prepare: async () => true, snapshot: () => firstSnapshot, draftPaths: () => [],
    });
    showWindows(firstSnapshot.id);
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    let second: (() => void) | undefined;
    try {
      const stale = quit();
      await waitFor(() => expect(stageWindows).toHaveBeenCalledTimes(1));
      showWindows(firstSnapshot.id, secondSnapshot.id);
      second = registerMarkdownWindowQuitGuard(secondSnapshot.id, {
        prepare: async () => true, snapshot: () => secondSnapshot, draftPaths: () => [],
      });
      expect(await quit()).toBe(true);
      expect(stageWindows).toHaveBeenLastCalledWith([firstSnapshot, secondSnapshot], undefined, []);
      finishOld();
      expect(await stale).toBe(false);
      expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(2);
    } finally {
      first();
      second?.();
      await view.unmount();
    }
  });

  it("defers another native open until Spark's approved reply has crossed the native queue", async () => {
    let acknowledge!: () => void;
    jest.mocked(getAppContext).mockImplementationOnce(() => new Promise(resolve => {
      acknowledge = () => resolve({} as Awaited<ReturnType<typeof getAppContext>>);
    }));
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    const open = jest.fn(async () => {});
    try {
      expect(await quit()).toBe(true);
      const opening = whileOpeningMarkdownEditors(open);
      await waitFor(() => expect(getAppContext).toHaveBeenCalledTimes(1));
      expect(open).not.toHaveBeenCalled();
      acknowledge();
      await opening;
      expect(open).toHaveBeenCalledTimes(1);
    } finally {
      acknowledge?.();
      await view.unmount();
    }
  });

  it("cannot approve a stage completed after teardown", async () => {
    let finishStage!: () => void;
    stageWindows.mockImplementationOnce(() => new Promise<void>(resolve => { finishStage = resolve; }));
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    const pending = quit();
    await waitFor(() => expect(stageWindows).toHaveBeenCalledTimes(1));
    await view.unmount();
    await waitFor(() => expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(2));
    finishStage();
    expect(await pending).toBe(false);
    expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(2);
  });

  it("vetoes Quit until an approved editor close has passed its native reply", async () => {
    let settleClose!: (windows: WindowInfo[]) => void;
    const listed = jest.mocked(listWindows);
    listed.mockClear();
    listed.mockImplementationOnce(() => new Promise(resolve => { settleClose = resolve; }));
    const prepare = jest.fn(async () => true);
    function Harness() {
      useMarkdownAppExit(jest.fn(), stageWindows);
      useMarkdownWindowCloseRequest({ windowId: firstSnapshot.id, handleError: jest.fn(), prepareWindowForClose: prepare });
      return null;
    }
    const view = await render(<Harness />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    const [, close] = jest.mocked(beforeWindowClose).mock.lastCall!;
    try {
      expect(await close()).toBe(true);
      await waitFor(() => expect(listed).toHaveBeenCalledTimes(1));
      expect(await quit()).toBe(false);
      expect(listed).toHaveBeenCalledTimes(1);
      expect(stageWindows).not.toHaveBeenCalled();
      await act(async () => settleClose([]));
      expect(await quit()).toBe(true);
      expect(stageWindows).toHaveBeenCalledWith([], undefined, []);
    } finally {
      settleClose?.([]);
      await view.unmount();
    }
  });

  it("defers a close across the app Quit reply and preserves Cancel if Quit was vetoed", async () => {
    let acknowledge!: () => void;
    jest.mocked(getAppContext).mockImplementationOnce(() => new Promise(resolve => {
      acknowledge = () => resolve({} as Awaited<ReturnType<typeof getAppContext>>);
    }));
    const prepare = jest.fn(async () => false);
    function Harness() {
      useMarkdownAppExit(jest.fn(), stageWindows);
      useMarkdownWindowCloseRequest({ windowId: firstSnapshot.id, handleError: jest.fn(), prepareWindowForClose: prepare });
      return null;
    }
    const view = await render(<Harness />);
    const [quit] = mockAddAppExitListener.mock.calls[0]!;
    const [, close] = jest.mocked(beforeWindowClose).mock.lastCall!;
    try {
      expect(await quit()).toBe(true);
      await waitFor(() => expect(getAppContext).toHaveBeenCalledTimes(1));
      const pendingClose = close();
      await act(async () => {});
      expect(prepare).not.toHaveBeenCalled();
      await act(async () => acknowledge());
      expect(await pendingClose).toBe(false);
      expect(prepare).toHaveBeenCalledTimes(1);
    } finally {
      acknowledge?.();
      await view.unmount();
    }
  });

  it("clears the staged native work before unregistering the quit guard", async () => {
    const remove = jest.fn(async () => {});
    mockAddAppExitListener.mockResolvedValue({ remove });
    let cleared!: () => void;
    jest.mocked(clearMarkdownQuitChanges).mockImplementationOnce(() => new Promise<void>(resolve => { cleared = resolve; }));
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    await view.unmount();
    try {
      await waitFor(() => expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(1));
      expect(remove).not.toHaveBeenCalled();
    } finally {
      cleared();
    }
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  });

  it("never stages a vetoed or superseded attempt", async () => {
    let approve!: (value: boolean) => void;
    const prepare = jest.fn(async () => true)
      .mockResolvedValueOnce(false)
      .mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve; }));
    const unregister = registerMarkdownWindowQuitGuard(firstSnapshot.id, {
      prepare, snapshot: () => firstSnapshot, draftPaths: () => ["Drafts/Untitled.md"],
    });
    showWindows(firstSnapshot.id);
    const view = await render(<AppExitHarness handleError={jest.fn()} />);
    try {
      const [quit] = mockAddAppExitListener.mock.calls[0]!;
      expect(await quit()).toBe(false);
      expect(stageWindows).not.toHaveBeenCalled();
      const stale = quit();
      await waitFor(() => expect(prepare).toHaveBeenCalledTimes(2));
      expect(await quit()).toBe(true);
      approve(true);
      expect(await stale).toBe(false);
      expect(stageWindows).toHaveBeenCalledTimes(1);
      expect(stageWindows).toHaveBeenCalledWith([firstSnapshot], undefined, ["Drafts/Untitled.md"]);
      expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(3);
    } finally {
      unregister();
      await view.unmount();
    }
    await waitFor(() => expect(clearMarkdownQuitChanges).toHaveBeenCalledTimes(4));
  });

});

describe("useMarkdownWindowCloseRequest", () => {
  it("serializes close-guard teardown during a development remount", async () => {
    const registration = jest.mocked(beforeWindowClose);
    registration.mockClear();
    let claimed = false;
    registration.mockImplementation(async () => {
      if (claimed) throw new Error("Window already has a close guard");
      claimed = true;
      return { remove: async () => { await Promise.resolve(); claimed = false; } };
    });
    const handleError = jest.fn();
    const bytes = "Close sentinel EXACT.\r\n";
    let disk = "";
    function Harness() {
      useMarkdownWindowCloseRequest({ handleError, windowId: "markdown-editor",
        prepareWindowForClose: async () => { disk = bytes; return true; } });
      return null;
    }
    const view = await render(<React.StrictMode><Harness /></React.StrictMode>);
    await waitFor(() => expect(registration).toHaveBeenCalledTimes(2));
    expect(await registration.mock.calls.at(-1)![1]()).toBe(true);
    expect(disk).toBe(bytes);
    expect(handleError).not.toHaveBeenCalled();
    await view.unmount();
    registration.mockImplementation(async () => ({ remove: jest.fn(async () => {}) }));
  });

  it("uses the latest close callback and removes the guard on unmount", async () => {
    const remove = jest.fn(async () => {});
    jest.mocked(beforeWindowClose).mockClear();
    jest.mocked(beforeWindowClose).mockResolvedValue({ remove });
    const first = jest.fn(async () => true), second = jest.fn(async () => false);
    const handleError = jest.fn();
    function CloseHarness({ prepare }: { prepare: typeof first }) {
      useMarkdownWindowCloseRequest({ handleError, prepareWindowForClose: prepare, windowId: "markdown-editor" });
      return null;
    }
    const view = await render(<CloseHarness prepare={first} />);
    await view.rerender(<CloseHarness prepare={second} />);
    expect(beforeWindowClose).toHaveBeenCalledTimes(1);
    expect(await jest.mocked(beforeWindowClose).mock.calls[0][1]()).toBe(false);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    await view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

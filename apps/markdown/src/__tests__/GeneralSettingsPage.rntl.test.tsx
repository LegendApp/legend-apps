import { act, fireEvent, render } from "@testing-library/react-native";
import React from "react";
import { Platform } from "react-native";
import { personalPlugins } from "../markdownPersonalPlugins";
import { markdownStorage } from "../markdownStorage";
import { GeneralSettingsContent } from "../settings/GeneralSettingsPage";
import { ToolbarLayoutSettingsContent } from "../settings/ToolbarLayoutSettingsPage";

const mockSettings = {
  autosave: "enabled",
  formattingToolbarMode: "selection",
  showHiddenFiles: false,
  toolbarLayouts: {
    selection: {
      shown: ["bold", "italic", "link"],
    },
    top: {
      shown: ["paragraph", "heading-1", "bold"],
    },
  },
};
const mockSetMarkdownAutosaveSetting = jest.fn((autosave: string) => {
  mockSettings.autosave = autosave;
});
const mockSetMarkdownFormattingToolbarModeSetting = jest.fn((formattingToolbarMode: string) => {
  mockSettings.formattingToolbarMode = formattingToolbarMode;
});

const mockPluginState = { installed: [] };

jest.mock("../markdownSettings", () => ({
  useMarkdownPluginState: () => mockPluginState,
  setMarkdownAutosaveSetting: (autosave: string) => mockSetMarkdownAutosaveSetting(autosave),
  setMarkdownFormattingToolbarModeSetting: (formattingToolbarMode: string) => mockSetMarkdownFormattingToolbarModeSetting(formattingToolbarMode),
  setMarkdownShowHiddenFilesSetting: (show: boolean) => { mockSettings.showHiddenFiles = show; },
  setMarkdownToolbarLayoutSetting: jest.fn(),
  useMarkdownAutosaveSetting: () => mockSettings.autosave,
  useMarkdownDisplayThemeSetting: () => "light",
  useMarkdownFormattingToolbarModeSetting: () => mockSettings.formattingToolbarMode,
  useMarkdownInstalledPlugins: () => [],
  useMarkdownShowHiddenFilesSetting: () => mockSettings.showHiddenFiles,
  useMarkdownToolbarLayoutSetting: (layoutId: "selection" | "top") => mockSettings.toolbarLayouts[layoutId],
}));

describe("GeneralSettingsContent", () => {
  beforeEach(() => {
    mockSettings.autosave = "enabled";
    mockSettings.formattingToolbarMode = "selection";
    mockSettings.showHiddenFiles = false;
    mockSetMarkdownAutosaveSetting.mockClear();
    mockSetMarkdownFormattingToolbarModeSetting.mockClear();
  });

  it("lets users show hidden files from General settings", async () => {
    const view = await render(<GeneralSettingsContent />);
    const hiddenFiles = () => view.getByLabelText("Show Hidden Files");
    expect(hiddenFiles().props.accessibilityState?.checked).toBe(false);
    await fireEvent(hiddenFiles(), "valueChange", true);
    await view.rerender(<GeneralSettingsContent />);
    expect(hiddenFiles().props.accessibilityState?.checked).toBe(true);
    await view.unmount();
  });

  it.each([["DEV", true], ["production", false]])("offers writing and experimental plugins only in DEV (%s)", async (_mode, dev) => {
    const globals = globalThis as typeof globalThis & { __DEV__: boolean };
    const original = globals.__DEV__;
    const platform = jest.replaceProperty(Platform, "OS", "macos" as typeof Platform.OS);
    globals.__DEV__ = dev;
    personalPlugins.initialize({ safeMode: false, primary: true });
    try {
      const view = await render(<GeneralSettingsContent />);
      for (const label of ["Comments", "Document Chat", "Suggested Edits", "Editorial Review"]) {
        const plugin = view.queryByLabelText(label);
        if (dev) expect(plugin?.props.accessibilityState?.checked).toBe(false);
        else expect(plugin).toBeNull();
      }
      expect(view.queryByText("Heading Check") !== null).toBe(dev);
      expect(view.queryByText("Local Plugins") !== null).toBe(dev);
      expect(view.queryByLabelText("Create with Assistant") !== null).toBe(dev);
      expect(view.queryByText("Plugins") !== null).toBe(dev);

      await act(() => personalPlugins.approve({
        sdkVersion: 1, name: "Tighten", actionTitle: "Shorten", example: "Very good → good",
        source: "Fixture TSX", javascript: "Fixture JS",
      }));
      expect(view.queryByLabelText("Revise Tighten") !== null).toBe(dev);
      expect(view.getByLabelText("Tighten").props.accessibilityState.checked).toBe(true);
      expect(view.getByLabelText("Pin Shorten to selection toolbar")).toBeTruthy();

      const write = jest.spyOn(markdownStorage, "write").mockImplementationOnce(() => { throw new Error("Disk full"); });
      try {
        await fireEvent.press(view.getByLabelText("Remove Tighten"));
        expect(view.getByText("Error: Disk full")).toBeTruthy();
      } finally {
        write.mockRestore();
      }
      await fireEvent(view.getByLabelText("Tighten"), "valueChange", false);
      expect(view.queryByText("Error: Disk full")).toBeNull();

      await act(() => { personalPlugins.available$.set(false); });
      expect(view.getByText("Executable plugins are paused in this session.")).toBeTruthy();
      expect(view.queryByLabelText("Create with Assistant")).toBeNull();
      expect(view.queryByLabelText("Revise Tighten")).toBeNull();
      await fireEvent.press(view.getByLabelText("Remove Tighten"));
      expect(view.queryByText("Plugins") !== null).toBe(dev);
      expect(view.queryByText("Top and Bottom Toolbars")).toBeNull();
      expect(view.queryByText("Floating Toolbar")).toBeNull();
      await view.unmount();
    } finally {
      personalPlugins.available$.set(true);
      globals.__DEV__ = original;
      platform.restore();
    }
  });

  it("offers autosave and toolbar mode settings without a Startup preference", async () => {
    const view = await render(<GeneralSettingsContent />);
    expect(view.queryByLabelText("Startup")).toBeNull();
    const autosave = view.getByLabelText("Autosave");
    expect(autosave.props.accessibilityState?.checked).toBe(true);
    const toolbar = view.getByLabelText("Formatting Toolbar");
    expect(toolbar.type).toBe("NativeSelect");
    expect(toolbar.props.borderless).toBe(true);
    expect(toolbar.props.value).toBe("selection");
    expect(JSON.parse(toolbar.props.itemsJson)).toEqual([
      { label: "Floating", value: "selection" },
      { label: "Top", value: "top" },
      { label: "Bottom", value: "bottom" },
      { label: "Hidden", value: "hidden" },
    ]);

    await fireEvent(autosave, "valueChange", false);
    await fireEvent(toolbar, "valueChange", { nativeEvent: { value: "bottom" } });
    await view.rerender(<GeneralSettingsContent />);

    expect(mockSetMarkdownAutosaveSetting).toHaveBeenCalledWith("disabled");
    expect(mockSetMarkdownFormattingToolbarModeSetting).toHaveBeenCalledWith("bottom");
    expect(view.getByLabelText("Autosave").props.accessibilityState?.checked).toBe(false);
    expect(view.getByLabelText("Formatting Toolbar").props.value).toBe("bottom");
    await view.unmount();
  });
});

describe("ToolbarLayoutSettingsContent", () => {
  it("renders toolbar customization for the top, bottom and floating toolbars", async () => {
    const view = await render(<ToolbarLayoutSettingsContent />);

    expect(view.getByText("Top and Bottom Toolbars")).toBeTruthy();
    expect(view.getByText("Floating Toolbar")).toBeTruthy();
    expect(view.getAllByText("Shown")).toHaveLength(2);
    expect(view.getAllByText("Hidden").length).toBeGreaterThanOrEqual(2);
    await view.unmount();
  });
});

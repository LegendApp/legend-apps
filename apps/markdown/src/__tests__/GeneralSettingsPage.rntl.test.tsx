import { fireEvent, render } from "@testing-library/react-native";
import React from "react";
import { Platform } from "react-native";
import { GeneralSettingsContent } from "../settings/GeneralSettingsPage";
import { ToolbarLayoutSettingsContent } from "../settings/ToolbarLayoutSettingsPage";

const mockSettings = {
  autosave: "enabled",
  formattingToolbarMode: "selection",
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
  setMarkdownToolbarLayoutSetting: jest.fn(),
  useMarkdownAutosaveSetting: () => mockSettings.autosave,
  useMarkdownDisplayThemeSetting: () => "light",
  useMarkdownFormattingToolbarModeSetting: () => mockSettings.formattingToolbarMode,
  useMarkdownInstalledPlugins: () => [],
  useMarkdownToolbarLayoutSetting: (layoutId: "selection" | "top") => mockSettings.toolbarLayouts[layoutId],
}));

describe("GeneralSettingsContent", () => {
  beforeEach(() => {
    mockSettings.autosave = "enabled";
    mockSettings.formattingToolbarMode = "selection";
    mockSetMarkdownAutosaveSetting.mockClear();
    mockSetMarkdownFormattingToolbarModeSetting.mockClear();
  });

  it.each([["DEV", true], ["production", false]])("offers writing plugins in both builds and keeps experimental plugins in DEV (%s)", async (_mode, dev) => {
    const globals = globalThis as typeof globalThis & { __DEV__: boolean };
    const original = globals.__DEV__;
    const platform = jest.replaceProperty(Platform, "OS", "macos" as typeof Platform.OS);
    globals.__DEV__ = dev;
    try {
      const view = await render(<GeneralSettingsContent />);
      expect(view.getByLabelText("Comments").props.accessibilityState?.checked).toBe(false);
      expect(view.getByLabelText("Document Chat").props.accessibilityState?.checked).toBe(false);
      expect(view.getByLabelText("Suggested Edits").props.accessibilityState?.checked).toBe(false);
      expect(view.getByLabelText("Editorial Review").props.accessibilityState?.checked).toBe(false);
      expect(view.queryByText("Heading Check") !== null).toBe(dev);
      expect(view.queryByText("Local Plugins") !== null).toBe(dev);
      expect(view.queryByText("Top and Bottom Toolbars")).toBeNull();
      expect(view.queryByText("Floating Toolbar")).toBeNull();
      await view.unmount();
    } finally {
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

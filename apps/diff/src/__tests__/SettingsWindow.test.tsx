import { act, render } from "@testing-library/react-native";
import type { ComponentType, ReactElement } from "react";
import { openDiffSettingsWindow, registerDiffWindows } from "../diffWindows";
import { SettingsWindow } from "../SettingsWindow";

let mockWindowProps: {
  children: ReactElement<{ id: string }>[];
  selectedPageId: string;
  onSelectionChange: (page: string) => void;
};
// Native window calls run one at a time, in the order JavaScript issued them.
let mockNativeWindow: { props: object } | null = null;
const mockQueue: { lookup: boolean; run: () => void }[] = [];
const mockNative = <T,>(operation: () => T, lookup = false) => new Promise<T>((resolve, reject) => {
  mockQueue.push({ lookup, run: () => { try { resolve(operation()); } catch (error) { reject(error); } } });
});

jest.mock("@legendapp/spark/windows", () => ({
  createWindowsNavigator: () => ({
    open: (_name: string, options?: { props?: object }) => mockNative(() => {
      if (mockNativeWindow) throw { code: "E_ALREADY_EXISTS" };
      mockNativeWindow = { props: options?.props ?? {} };
      return {};
    }),
  }),
  getWindow: () => mockNative(() => {
    if (!mockNativeWindow) throw { code: "E_NOT_FOUND" };
    return {};
  }, true),
  showWindow: () => mockNative(() => {}),
}));
jest.mock("@legendapp/spark/ui/settings", () => ({
  createSettingsWindowOptions: () => ({}),
  SettingsPage: () => null,
  VirtualizedSettingsWindow: (props: typeof mockWindowProps) => {
    mockWindowProps = props;
    return null;
  },
}));
jest.mock("react-native", () => ({ ...jest.requireActual("react-native"), AppRegistry: { registerComponent: jest.fn() } }));
jest.mock("../DiffViewerWindowShell", () => ({}));
jest.mock("../customization/DiffCustomizationViewer", () => ({}));
jest.mock("../story/AISkillsSettings", () => ({ AISkillsSettings: () => null }));
jest.mock("../customization/CustomizeDiffSettings", () => ({ CustomizeDiffSettings: () => null }));

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
async function flush() {
  await tick();
  while (mockQueue.length) {
    mockQueue.shift()!.run();
    await tick();
  }
}
const open = (page?: "aiSkills") => act(async () => {
  const opening = openDiffSettingsWindow(page);
  await flush();
  await opening;
});
function mount() {
  const Window = SettingsWindow as ComponentType<object>;
  return render(<Window {...mockNativeWindow!.props} />);
}
async function close(screen: Awaited<ReturnType<typeof mount>>) {
  mockNativeWindow = null;
  await screen.unmount();
}
const select = (page: string) => act(() => mockWindowProps.onSelectionChange(page));

beforeAll(() => registerDiffWindows());
beforeEach(() => { mockNativeWindow = null; });

it("opens on Appearance, listed first, with AI Skills and Customize App last", async () => {
  await open();
  await mount();

  expect(mockWindowProps.selectedPageId).toBe("appearance");
  expect(mockWindowProps.children.map(page => page.props.id)).toEqual(
    ["appearance", "syntax", "hotkeys", "debugging", "commandLine", "aiSkills", "customize"],
  );
});

it("keeps an open window's page, and returns to Appearance after close and reopen", async () => {
  await open();
  const screen = await mount();
  await select("syntax");
  await open();
  expect(mockWindowProps.selectedPageId).toBe("syntax");

  await close(screen);
  await open();
  await mount();
  expect(mockWindowProps.selectedPageId).toBe("appearance");
});

it("opens on Appearance when the old window closes just before the new one is created", async () => {
  await open();
  const screen = await mount();
  await select("syntax");

  const opening = openDiffSettingsWindow();
  await tick();
  if (mockQueue[0]?.lookup) {
    mockQueue.shift()!.run();
    await tick();
  }
  await close(screen);
  await flush();
  await opening;
  await mount();

  expect(mockWindowProps.selectedPageId).toBe("appearance");
});

it("shows AI Skills for Edit Skill, in a new window and each time in an open one", async () => {
  await open("aiSkills");
  const screen = await mount();
  expect(mockWindowProps.selectedPageId).toBe("aiSkills");

  await select("hotkeys");
  await open("aiSkills");
  expect(mockWindowProps.selectedPageId).toBe("aiSkills");

  await close(screen);
  await open();
  await mount();
  expect(mockWindowProps.selectedPageId).toBe("appearance");
});

it.each([
  ["normal open, then Edit Skill", [undefined, "aiSkills"]],
  ["Edit Skill, then normal open", ["aiSkills", undefined]],
] as const)("shows AI Skills when opens overlap: %s", async (_name, [first, second]) => {
  const opening = [openDiffSettingsWindow(first), openDiffSettingsWindow(second)];
  await flush();
  await Promise.all(opening);
  await mount();

  expect(mockWindowProps.selectedPageId).toBe("aiSkills");
});

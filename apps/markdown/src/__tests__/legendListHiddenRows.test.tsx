import { Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

jest.mock("react-native", () => {
  const ReactNative = jest.requireActual("react-native");
  return { ...ReactNative, Animated: { ...ReactNative.Animated, ScrollView: ReactNative.ScrollView } };
});

type Measure = (x: number, y: number, width: number, height: number) => void;

describe("LegendList in a hidden tab", () => {
  beforeAll(() => {
    (global as { nativeFabricUIManager?: object }).nativeFabricUIManager = {};
  });
  afterAll(() => {
    delete (global as { nativeFabricUIManager?: object }).nativeFabricUIManager;
  });

  it("keeps its rows when they measure 0×0 while hidden", () => {
    const { LegendList } = jest.requireActual<typeof import("@legendapp/list/react-native")>("@legendapp/list/react-native");
    // Fabric measures every view inside a display: none subtree, such as a hidden Markdown tab, as 0×0.
    let hidden = false;
    const createNodeMock = (element: { type: unknown }) => ({
      measure: (callback: Measure) => hidden ? callback(0, 0, 0, 0)
        : callback(0, 0, 400, element.type === "ScrollView" ? 716 : 40),
    });
    const keyExtractor = (item: string) => item;
    const data = Array.from({ length: 1000 }, (_, index) => `row-${index}`);
    const renderList = (extraData: number) => (
      <LegendList
        data={data}
        estimatedItemSize={120}
        estimatedListSize={{ height: 716, width: 400 }}
        extraData={extraData}
        keyExtractor={keyExtractor}
        recycleItems
        renderItem={({ item }) => <Text>{item}</Text>}
      />
    );
    let renderer!: ReactTestRenderer;
    act(() => { renderer = create(renderList(0), { createNodeMock }); });
    const mountedRows = () => renderer.root.findAllByType(Text).length;
    const visibleRows = mountedRows();
    expect(visibleRows).toBeGreaterThan(0);

    hidden = true;
    act(() => renderer.update(renderList(1)));

    expect(mountedRows()).toBe(visibleRows);

    hidden = false;
    act(() => renderer.update(renderList(2)));
    expect(mountedRows()).toBe(visibleRows);
    act(() => renderer.unmount());
  });
});

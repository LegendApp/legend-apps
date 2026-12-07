// @ts-nocheck Exercise compiler output with controlled native and keyboard boundaries.
import { readFileSync } from "node:fs";
import path from "node:path";
import { transformSync } from "@babel/core";
import React from "react";
import { observable } from "@legendapp/state";
import * as stateReact from "@legendapp/state/react";
import { act, create } from "react-test-renderer";

function compiled(relative, mocks) {
    const filename = path.resolve(__dirname, relative);
    const { code } = transformSync(readFileSync(filename, "utf8"), {
        filename, babelrc: false, configFile: false,
        presets: [require.resolve("@react-native/babel-preset")],
        plugins: [[require.resolve("babel-plugin-react-compiler"), { panicThreshold: "all_errors", target: "19" }]],
    });
    expect(code).toContain("react/compiler-runtime");
    const module = { exports: {} };
    new Function("require", "module", "exports", code)(
        (name) => ({ "@legendapp/state/react": stateReact, ...mocks }[name] ?? require(name)), module, module.exports,
    );
    return module.exports;
}

test("keyboard highlighting updates only the affected search rows and submits the current result", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const keys = { KEY_ESCAPE: 1, KEY_DOWN: 2, KEY_UP: 3, KEY_RETURN: 4 };
    const registrations = new Set();
    const remove = jest.fn(async () => {});
    const router = { register: jest.fn(async options => {
        const entry = { ...options }; registrations.add(entry);
        return { setEnabled: async enabled => { entry.enabled = enabled; }, remove: async () => { registrations.delete(entry); await remove(); } };
    }) };
    const commands = { ...jest.requireActual("@legendapp/spark/shortcuts/commands"), createHotkeyRouter: () => router };
    const keyboard = { hasModifier: (event, bit) => Boolean(event.modifiers & bit) };
    const actions = { getQueueAction: () => "play-now" };
    const { useDropdownKeyboardNavigation } = compiled("../hooks.ts", {
        "@legendapp/spark/shortcuts/commands": commands,
        "../../state/playlistNavigationState": {},
        "../../systems/keyboard/KeyboardManager": { ...keyboard, KeyCodes: keys },
        "../../utils/queueActions": actions,
    });
    let results = Array.from({ length: 8 }, (_, i) => ({ type: "track", item: { id: String(i), title: `Track ${i}` } }));
    const handleOpenChange = jest.fn();
    const dropdown = { searchQuery$: observable("track"), searchQuery: "track", isOpen: true, isOpen$: observable(true), handleOpenChange };
    const listRenders = jest.fn(), trackRenders = jest.fn();
    const Wrapper = ({ children }) => <>{children}</>;
    const Item = ({ children, ...props }) => <item {...props}>{children}</item>;
    const List = React.memo(({ dataSource, renderItem }) => {
        listRenders();
        const [, rerender] = React.useReducer(n => n + 1, 0);
        React.useEffect(() => dataSource.subscribe(rerender), [dataSource]);
        return <>{Array.from({ length: dataSource.getLength() }, (_, index) => renderItem({ item: dataSource.getItem(index), index }))}</>;
    });
    const Track = React.memo((props) => { trackRenders(); return <track {...props} />; });
    const { JumpSearchMenuDropdown } = compiled("../../JumpSearchMenuDropdown.tsx", {
        "react-native": { View: "view", Text: "text", useWindowDimensions: () => ({ width: 800, height: 600 }) },
        "@legendapp/list/react-native": { LegendList: List },
        "@legendapp/spark/ui/classnames": { cn: (...parts) => parts.filter(Boolean).join(" ") },
        "./Button": { Button: "button" },
        "./DropdownMenu": { DropdownMenu: { Root: Wrapper, Trigger: Wrapper, Content: Wrapper, Item } },
        "./TextInputSearch": { TextInputSearch: "input" }, "./TrackItem": { TrackItem: Track },
        "../systems/LibraryState": { library$: observable({ albums: [], artists: [] }) },
        "../utils/queueActions": actions,
        "./JumpSearchMenuDropdown/hooks": { useSearchDropdownState: () => dropdown, usePlaylistSearchResults: () => results, useDropdownKeyboardNavigation },
    });
    const select = jest.fn();
    let tree;
    const press = async (keyCode) => { await act(() => {
        const id = ({ [keys.KEY_DOWN]: "down", [keys.KEY_UP]: "up", [keys.KEY_RETURN]: "submit", [keys.KEY_ESCAPE]: "escape" })[keyCode];
        const entry = [...registrations].find(entry => entry.enabled && entry.handlers[id]);
        expect(entry).toBeDefined(); entry.handlers[id]({ event: { keyCode, modifiers: 0 } });
    }); };
    const highlighted = () => tree.root.findAllByType("item").findIndex((item) => item.props.className.includes("bg-white/20"));
    try {
        await act(async () => { tree = create(<JumpSearchMenuDropdown tracks={[]} playlists={[]} onSelectTrack={select} />); });
        expect(highlighted()).toBe(0);
        listRenders.mockClear(); trackRenders.mockClear();
        const listenerRegistrations = router.register.mock.calls.length;
        for (let index = 1; index <= 5; index++) { await press(keys.KEY_DOWN); expect(highlighted()).toBe(index); }
        expect(listRenders).not.toHaveBeenCalled();
        expect(trackRenders).not.toHaveBeenCalled();
        expect(router.register).toHaveBeenCalledTimes(listenerRegistrations);
        await press(keys.KEY_RETURN);
        expect(select).toHaveBeenLastCalledWith(results[5].item, "play-now");
        expect(handleOpenChange).toHaveBeenCalledWith(false);
        for (let i = 0; i < 3; i++) await press(keys.KEY_DOWN);
        expect(highlighted()).toBe(0);
        await press(keys.KEY_UP);
        expect(highlighted()).toBe(7);
        // A shorter result set must reset an out-of-range highlight before submission.
        results = results.slice(0, 3);
        await act(() => tree.update(<JumpSearchMenuDropdown tracks={[]} playlists={[]} onSelectTrack={select} dropdownWidth={500} />));
        await press(keys.KEY_RETURN);
        expect(select).toHaveBeenLastCalledWith(results[0].item, "play-now");
        await press(keys.KEY_ESCAPE);
    } finally {
        if (tree) await act(() => tree.unmount());
        log.mockRestore();
    }
    expect(remove).toHaveBeenCalledTimes(2);
    expect(registrations.size).toBe(0);
});

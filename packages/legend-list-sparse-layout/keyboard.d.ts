import * as React from 'react';
import { ScrollViewProps, View, LayoutChangeEvent } from 'react-native';
import { KeyboardChatScrollViewProps } from 'react-native-keyboard-controller';
import { SharedValue } from 'react-native-reanimated';
import { AnchoredEndSpaceConfig } from '@legendapp/list/react';
import { LegendListRef } from '@legendapp/list/react-native';
import { AnimatedLegendListDataSourceProps, AnimatedLegendListProps } from '@legendapp/list/reanimated';

type KeyboardChatScrollViewPropsUnique = Omit<KeyboardChatScrollViewProps, keyof ScrollViewProps | "inverted" | "ScrollViewComponent" | "blankSpace" | "extraContentPadding" | "onContentInsetChange" | "offset">;
type KeyboardAwareLegendListPropsOverrides<Props> = Omit<Props, "anchoredEndSpace" | "contentInsetEndAdjustment" | "renderScrollComponent"> & KeyboardChatScrollViewPropsUnique & {
    anchoredEndSpace?: AnchoredEndSpaceConfig;
    contentInsetEndAdjustment?: SharedValue<number>;
    keyboardOffset?: number;
};
type KeyboardAwareLegendListProps<ItemT> = KeyboardAwareLegendListPropsOverrides<AnimatedLegendListProps<ItemT>>;
type KeyboardAwareLegendListDataSourceProps<ItemT> = KeyboardAwareLegendListPropsOverrides<AnimatedLegendListDataSourceProps<ItemT>>;
type ScrollMessageToEndOptions = {
    animated: boolean;
    closeKeyboard: boolean;
};
type KeyboardScrollToEndListRef = {
    current: {
        scrollToEnd: LegendListRef["scrollToEnd"];
    } | null;
};
type UseKeyboardScrollToEndOptions = {
    freeze?: SharedValue<boolean>;
    listRef: KeyboardScrollToEndListRef;
};
type KeyboardChatComposerInsetListRef = {
    current: Pick<LegendListRef, "reportContentInset"> | null;
};
type KeyboardChatComposerRef = {
    current: Pick<View, "measure"> | null;
};
declare function useKeyboardChatComposerInset(_listRef: KeyboardChatComposerInsetListRef, composerRef: KeyboardChatComposerRef, initialHeight?: number): {
    contentInsetEndAdjustment: SharedValue<number>;
    onComposerLayout: (event: LayoutChangeEvent) => void;
};
declare function useKeyboardScrollToEnd({ freeze: freezeProp, listRef }: UseKeyboardScrollToEndOptions): {
    freeze: SharedValue<boolean>;
    scrollMessageToEnd: ({ animated, closeKeyboard }: ScrollMessageToEndOptions) => Promise<void>;
};
declare const KeyboardAwareLegendList: {
    <ItemT>(props: KeyboardAwareLegendListDataSourceProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
    <ItemT>(props: KeyboardAwareLegendListProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
};

export { KeyboardAwareLegendList, useKeyboardChatComposerInset, useKeyboardScrollToEnd };

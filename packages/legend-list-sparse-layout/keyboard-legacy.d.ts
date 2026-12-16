import * as React from 'react';
import { Insets } from 'react-native';
import { ScrollEvent, ScrollHandlerProcessed } from 'react-native-reanimated';
import { LegendListRef } from '@legendapp/list/react-native';
import { AnimatedLegendListDataSourceProps, AnimatedLegendListProps } from '@legendapp/list/reanimated';

type KeyboardOnScrollCallback = (event: ScrollEvent) => void;
type KeyboardOnScrollHandler = KeyboardOnScrollCallback | ScrollHandlerProcessed<Record<string, unknown>>;
type KeyboardControllerLegendListPropsOverrides<Props> = Omit<Props, "onScroll" | "contentInset" | "automaticallyAdjustContentInsets"> & {
    onScroll?: KeyboardOnScrollHandler;
    contentInset?: Insets | undefined;
    safeAreaInsetBottom?: number;
};
type KeyboardControllerLegendListProps<ItemT> = KeyboardControllerLegendListPropsOverrides<AnimatedLegendListProps<ItemT>>;
type KeyboardControllerLegendListDataSourceProps<ItemT> = KeyboardControllerLegendListPropsOverrides<AnimatedLegendListDataSourceProps<ItemT>>;
declare const KeyboardAvoidingLegendList: {
    <ItemT>(props: KeyboardControllerLegendListDataSourceProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
    <ItemT>(props: KeyboardControllerLegendListProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
};

export { KeyboardAvoidingLegendList };

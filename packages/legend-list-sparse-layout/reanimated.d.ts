import * as React from 'react';
import { ComponentProps } from 'react';
import Reanimated, { SharedValue } from 'react-native-reanimated';
import { LegendListDataSourceProps, LegendListRef, LegendListProps } from '@legendapp/list/react-native';

type KeysToOmit = "getFixedItemSize" | "getItemType" | "itemsAreEqual" | "ItemSeparatorComponent" | "keyExtractor" | "onItemSizeChanged" | "renderItem";
type PropsBase<ItemT> = LegendListProps<ItemT>;
type AnimatedScrollView = React.ElementRef<typeof Reanimated.ScrollView>;
type ReanimatedLayoutAnimation = ComponentProps<typeof Reanimated.View>["layout"];
interface AnimatedLegendListSharedValues {
    activeStickyIndex?: SharedValue<number>;
    isAtEnd?: SharedValue<boolean>;
    isAtStart?: SharedValue<boolean>;
    isNearEnd?: SharedValue<boolean>;
    isNearStart?: SharedValue<boolean>;
    isWithinMaintainScrollAtEndThreshold?: SharedValue<boolean>;
    scrollOffset?: SharedValue<number>;
}
interface AnimatedLegendListAdditionalProps {
    animatedProps?: ComponentProps<typeof Reanimated.ScrollView>["animatedProps"];
    refScrollView?: React.Ref<AnimatedScrollView>;
    sharedValues?: AnimatedLegendListSharedValues;
    /**
     * Reanimated layout transition applied to each item container position view.
     * Example: `LinearTransition.duration(280)`.
     */
    itemLayoutAnimation?: ReanimatedLayoutAnimation;
}
interface AnimatedLegendListPropsBase<ItemT> extends Omit<PropsBase<ItemT>, KeysToOmit | "refScrollView">, AnimatedLegendListAdditionalProps {
}
type AnimatedLegendListProps<ItemT> = Omit<PropsBase<ItemT>, "refScrollView"> & AnimatedLegendListAdditionalProps;
type AnimatedLegendListDataSourceProps<ItemT> = Omit<LegendListDataSourceProps<ItemT>, "refScrollView"> & AnimatedLegendListAdditionalProps;
type AnimatedLegendListDefinition = {
    <ItemT>(props: AnimatedLegendListDataSourceProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
    <ItemT>(props: AnimatedLegendListProps<ItemT> & React.RefAttributes<LegendListRef>): React.ReactElement | null;
};
declare const AnimatedLegendList: AnimatedLegendListDefinition;

export { AnimatedLegendList, type AnimatedLegendListDataSourceProps, type AnimatedLegendListProps, type AnimatedLegendListPropsBase, type AnimatedLegendListSharedValues };

'use strict';

var React = require('react');
var reactNative$1 = require('react-native');
var Reanimated = require('react-native-reanimated');
var reactNative = require('@legendapp/list/react-native');

function _interopDefault (e) { return e && e.__esModule ? e : { default: e }; }

function _interopNamespace(e) {
  if (e && e.__esModule) return e;
  var n = Object.create(null);
  if (e) {
    Object.keys(e).forEach(function (k) {
      if (k !== 'default') {
        var d = Object.getOwnPropertyDescriptor(e, k);
        Object.defineProperty(n, k, d.get ? d : {
          enumerable: true,
          get: function () { return e[k]; }
        });
      }
    });
  }
  n.default = e;
  return Object.freeze(n);
}

var React__namespace = /*#__PURE__*/_interopNamespace(React);
var Reanimated__default = /*#__PURE__*/_interopDefault(Reanimated);

// src/integrations/reanimated.tsx
var { POSITION_OUT_OF_VIEW, typedMemo, useArr$, useCombinedRef, useStableRenderComponent } = reactNative.internal;
var { peek$, useStateContext } = reactNative.internal;
var ItemLayoutAnimationContext = React__namespace.createContext(void 0);
var ScrollView = reactNative$1.Platform.OS === "android" ? Reanimated__default.default.createAnimatedComponent(reactNative$1.Animated.ScrollView) : Reanimated__default.default.ScrollView;
var ReanimatedScrollBridge = typedMemo(function ReanimatedScrollBridgeComponent({
  forwardedRef,
  scrollOffset,
  renderScrollComponent,
  ...props
}) {
  const animatedScrollRef = Reanimated.useAnimatedRef();
  const combinedRef = useCombinedRef(animatedScrollRef, forwardedRef);
  const ScrollOffsetTracker = React__namespace.useMemo(() => {
    if (!scrollOffset) return;
    return function TrackScrollOffset() {
      Reanimated.useScrollViewOffset(animatedScrollRef, scrollOffset);
      return null;
    };
  }, [animatedScrollRef, scrollOffset]);
  const CustomScrollComponent = useStableRenderComponent(renderScrollComponent, (scrollViewProps, ref) => ({
    ...scrollViewProps,
    ref,
    scrollEventThrottle: 1
  }));
  const ScrollComponent = renderScrollComponent ? CustomScrollComponent : ScrollView;
  return /* @__PURE__ */ React__namespace.createElement(React__namespace.Fragment, null, ScrollOffsetTracker && /* @__PURE__ */ React__namespace.createElement(ScrollOffsetTracker, null), /* @__PURE__ */ React__namespace.createElement(ScrollComponent, { ...props, ref: combinedRef }));
});
var ReanimatedPositionView = typedMemo(function ReanimatedPositionViewComponent(props) {
  const ctx = useStateContext();
  const { id, horizontal, style, refView, children, ...rest } = props;
  const layoutTransition = React__namespace.useContext(ItemLayoutAnimationContext);
  const itemKeySignal = `containerItemKey${id}`;
  const [positionValue = POSITION_OUT_OF_VIEW, layoutReady = true, scrollActiveOrItemKey] = useArr$([
    `containerPosition${id}`,
    `containerLayoutReady${id}`,
    // Without a transition, track assignments like the regular position view.
    layoutTransition ? "isScrollActive" : itemKeySignal
  ]);
  const prevItemKeyRef = React__namespace.useRef(void 0);
  let shouldSkipTransitionForRecycleReuse = false;
  if (layoutTransition) {
    const itemKey = peek$(ctx, itemKeySignal);
    shouldSkipTransitionForRecycleReuse = itemKey !== void 0 && prevItemKeyRef.current !== void 0 && prevItemKeyRef.current !== itemKey;
    if (itemKey !== void 0) {
      prevItemKeyRef.current = itemKey;
    }
  } else {
    prevItemKeyRef.current = void 0;
  }
  const previousAdjustment = React__namespace.useRef(ctx.state.layoutAdjustmentEpoch);
  const wasAdjusted = previousAdjustment.current !== ctx.state.layoutAdjustmentEpoch;
  previousAdjustment.current = ctx.state.layoutAdjustmentEpoch;
  const shouldSkipLayoutTransition = wasAdjusted || scrollActiveOrItemKey === true || !!ctx.state.scrollingTo;
  const viewStyle = React__namespace.useMemo(
    () => [style, horizontal ? { left: positionValue } : { top: positionValue }, !layoutReady && { opacity: 0 }],
    [horizontal, layoutReady, positionValue, style]
  );
  return /* @__PURE__ */ React__namespace.createElement(
    Reanimated__default.default.View,
    {
      layout: shouldSkipTransitionForRecycleReuse || shouldSkipLayoutTransition ? void 0 : layoutTransition,
      ref: refView,
      style: viewStyle,
      ...rest,
      pointerEvents: layoutReady ? void 0 : "none"
    },
    children
  );
});
function useWorkletEventProps(props, legendList) {
  var _a, _b, _c, _d;
  const names = [];
  let begin;
  let end;
  for (const key in props) {
    const handler = (_a = props[key]) == null ? void 0 : _a.workletEventHandler;
    if (handler && !("listeners" in handler)) {
      for (const name of handler.eventNames.length > 0 ? handler.eventNames : [key]) {
        if (name === "onMomentumScrollBegin") begin = handler;
        if (name === "onMomentumScrollEnd") end = handler;
        if (typeof props[name] !== "function") {
          names.push(name);
        }
      }
    }
  }
  const jsEndTracksUI = typeof props.onMomentumScrollEnd === "function" && (!!((_b = props.sharedValues) == null ? void 0 : _b.scrollOffset) || names.includes("onScroll"));
  const paced = reactNative$1.Platform.OS === "android" && !!(begin || end || jsEndTracksUI);
  const owned = React__namespace.useMemo(() => paced ? { scrollOffset: Reanimated.makeMutable(0) } : void 0, [paced]);
  const supplied = (_c = props.sharedValues) == null ? void 0 : _c.scrollOffset;
  const offset = (_d = owned == null ? void 0 : owned.scrollOffset) != null ? _d : supplied;
  React__namespace.useLayoutEffect(() => {
    if (legendList && offset) setSharedValueValue(offset, legendList.getState().scroll);
  }, [legendList, offset]);
  React__namespace.useLayoutEffect(() => {
    if (!legendList || !owned || !supplied) return;
    const current = owned.scrollOffset;
    Reanimated.executeOnUIRuntimeSync(() => {
      "worklet";
      supplied.value = current.value;
      current.addListener(0, (value) => {
        supplied.value = value;
      });
    })();
    return () => {
      Reanimated.executeOnUIRuntimeSync(() => {
        "worklet";
        current.removeListener(0);
      })();
    };
  }, [legendList, owned, supplied]);
  const horizontal = !!props.horizontal;
  const onProgrammaticMomentumInternal = React__namespace.useMemo(() => {
    if (!offset || !paced) return;
    return (eventName, event, readOffset) => {
      var _a2;
      const worklet = (_a2 = eventName === "onMomentumScrollBegin" ? begin : end) == null ? void 0 : _a2.worklet;
      const axis = horizontal ? "x" : "y";
      if (worklet) {
        Reanimated.runOnUI((receipt) => {
          "worklet";
          const contentOffset = { ...receipt.contentOffset, [axis]: offset.value };
          worklet({ ...receipt, contentOffset, eventName });
        })(event);
      }
      if (readOffset) {
        const value = offset.value;
        if (value !== event.contentOffset[axis]) {
          return { ...event, contentOffset: { ...event.contentOffset, [axis]: value } };
        }
      }
    };
  }, [begin, end, horizontal, offset, paced]);
  return {
    onProgrammaticMomentumInternal,
    sharedValues: owned != null ? owned : props.sharedValues,
    workletEventNamesInternal: names.length > 0 ? names.join(",") : void 0
  };
}
function setSharedValueValue(sharedValue, value) {
  if (!sharedValue) {
    return;
  }
  const sharedValueWithMethods = sharedValue;
  if (typeof sharedValueWithMethods.set === "function") {
    sharedValueWithMethods.set(value);
  } else {
    sharedValueWithMethods.value = value;
  }
}
function useAnimatedLegendListSharedValuesSync(legendList, sharedValues) {
  React__namespace.useEffect(() => {
    if (!legendList || !sharedValues) {
      return;
    }
    const state = legendList.getState();
    setSharedValueValue(sharedValues.activeStickyIndex, state.activeStickyIndex);
    setSharedValueValue(sharedValues.isAtEnd, state.isAtEnd);
    setSharedValueValue(sharedValues.isAtStart, state.isAtStart);
    setSharedValueValue(sharedValues.isNearEnd, state.isNearEnd);
    setSharedValueValue(sharedValues.isNearStart, state.isNearStart);
    setSharedValueValue(
      sharedValues.isWithinMaintainScrollAtEndThreshold,
      state.isWithinMaintainScrollAtEndThreshold
    );
    const unsubscribers = [
      sharedValues.activeStickyIndex ? state.listen(
        "activeStickyIndex",
        (value) => setSharedValueValue(sharedValues.activeStickyIndex, value)
      ) : void 0,
      sharedValues.isAtEnd ? state.listen("isAtEnd", (value) => setSharedValueValue(sharedValues.isAtEnd, value)) : void 0,
      sharedValues.isAtStart ? state.listen("isAtStart", (value) => setSharedValueValue(sharedValues.isAtStart, value)) : void 0,
      sharedValues.isNearEnd ? state.listen("isNearEnd", (value) => setSharedValueValue(sharedValues.isNearEnd, value)) : void 0,
      sharedValues.isNearStart ? state.listen("isNearStart", (value) => setSharedValueValue(sharedValues.isNearStart, value)) : void 0,
      sharedValues.isWithinMaintainScrollAtEndThreshold ? state.listen(
        "isWithinMaintainScrollAtEndThreshold",
        (value) => setSharedValueValue(sharedValues.isWithinMaintainScrollAtEndThreshold, value)
      ) : void 0
    ];
    return () => {
      for (const unsubscribe of unsubscribers) {
        unsubscribe == null ? void 0 : unsubscribe();
      }
    };
  }, [legendList, sharedValues]);
}
var LegendListForwardedRef = typedMemo(
  // biome-ignore lint/nursery/noShadow: const function name shadowing is intentional
  React__namespace.forwardRef(function LegendListForwardedRef2(props, ref) {
    var _a;
    const {
      itemLayoutAnimation,
      refLegendList,
      renderScrollComponent,
      sharedValues,
      workletEventNamesInternal,
      ...rest
    } = props;
    for (const name of (_a = workletEventNamesInternal == null ? void 0 : workletEventNamesInternal.split(",")) != null ? _a : []) {
      delete rest[name];
    }
    const scrollOffset = sharedValues == null ? void 0 : sharedValues.scrollOffset;
    const renderScrollComponentForBridge = React__namespace.useMemo(
      () => renderScrollComponent ? (scrollViewProps) => renderScrollComponent(scrollViewProps) : void 0,
      [renderScrollComponent]
    );
    const renderReanimatedScrollComponent = React.useCallback(
      (scrollViewProps) => {
        const { ref: forwardedRef, ...restScrollViewProps } = scrollViewProps;
        return /* @__PURE__ */ React__namespace.createElement(
          ReanimatedScrollBridge,
          {
            ...restScrollViewProps,
            forwardedRef,
            renderScrollComponent: renderScrollComponentForBridge,
            scrollOffset
          }
        );
      },
      [renderScrollComponentForBridge, scrollOffset]
    );
    const hasUsedItemLayoutAnimationRef = React__namespace.useRef(false);
    hasUsedItemLayoutAnimationRef.current || (hasUsedItemLayoutAnimationRef.current = !!itemLayoutAnimation);
    const legendListProps = {
      ...rest,
      hasItemLayoutAnimationInternal: !!itemLayoutAnimation,
      nativeAnimatedScrollViewInternal: !renderScrollComponent,
      positionComponentInternal: hasUsedItemLayoutAnimationRef.current ? ReanimatedPositionView : void 0,
      renderScrollComponent: renderReanimatedScrollComponent
    };
    return /* @__PURE__ */ React__namespace.createElement(ItemLayoutAnimationContext.Provider, { value: itemLayoutAnimation }, /* @__PURE__ */ React__namespace.createElement(reactNative.LegendList, { ref: refLegendList, refScrollView: ref, ...legendListProps }));
  })
);
var AnimatedLegendListComponent = Reanimated__default.default.createAnimatedComponent(LegendListForwardedRef);
var AnimatedLegendListComponentTyped = AnimatedLegendListComponent;
var AnimatedLegendList = typedMemo(
  // biome-ignore lint/nursery/noShadow: const function name shadowing is intentional
  React__namespace.forwardRef(function AnimatedLegendList2(props, ref) {
    const { refScrollView, ...rest } = props;
    const { animatedProps, sharedValues } = props;
    const [legendList, setLegendList] = React__namespace.useState(null);
    const combinedRef = useCombinedRef(
      React__namespace.useCallback((instance) => {
        setLegendList((prev) => prev === instance ? prev : instance);
      }, []),
      ref
    );
    useAnimatedLegendListSharedValuesSync(legendList, sharedValues);
    const forwardedProps = {
      // Reanimated expands onScroll into placeholders. Apply explicit JS callbacks after it.
      onScroll: rest.onScroll,
      ...rest,
      animatedPropsInternal: animatedProps,
      refLegendList: combinedRef,
      ...useWorkletEventProps(rest, legendList)
    };
    return /* @__PURE__ */ React__namespace.createElement(AnimatedLegendListComponentTyped, { ...forwardedProps, ref: refScrollView });
  })
);

exports.AnimatedLegendList = AnimatedLegendList;

'use strict';

var React2 = require('react');
var ReactNative = require('react-native');
var shim = require('use-sync-external-store/shim');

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

var React2__namespace = /*#__PURE__*/_interopNamespace(React2);
var ReactNative__namespace = /*#__PURE__*/_interopNamespace(ReactNative);

// src/components/LegendList.tsx
ReactNative.Animated.View;
var View = ReactNative.View;

// src/core/IndexedData.ts
var ArrayDataAdapter = class {
  constructor(data, keyExtractor) {
    this.data = data;
    this.keyExtractor = keyExtractor;
    this.kind = "array";
  }
  getItem(index) {
    return index >= 0 && index < this.data.length ? this.data[index] : void 0;
  }
  getKey(index) {
    return this.keyExtractor ? this.keyExtractor(this.data[index], index) : index;
  }
  getLegacyData() {
    return this.data;
  }
  getLength() {
    return this.data.length;
  }
  matches(data, keyExtractor) {
    return this.data === data && this.keyExtractor === keyExtractor;
  }
};
var DataSourceAdapter = class {
  constructor(source) {
    this.source = source;
    this.kind = "dataSource";
  }
  getItem(index) {
    return index >= 0 && index < this.source.getLength() ? this.source.getItem(index) : void 0;
  }
  getKey(index) {
    return this.source.getKey(index);
  }
  getLegacyData() {
    return void 0;
  }
  getLength() {
    return this.source.getLength();
  }
};
function resolveIndexedData(indexedData, data, dataSource, keyExtractor) {
  if (dataSource) {
    return indexedData instanceof DataSourceAdapter && indexedData.source === dataSource ? indexedData : new DataSourceAdapter(dataSource);
  }
  return indexedData instanceof ArrayDataAdapter && indexedData.matches(data, keyExtractor) ? indexedData : new ArrayDataAdapter(data, keyExtractor);
}
var EMPTY_DATA = [];
function getIndexedData(state) {
  const { data, dataSource, keyExtractor } = state.props;
  if (state.indexedData && data === void 0 && dataSource === void 0) {
    return state.indexedData;
  }
  state.indexedData = resolveIndexedData(state.indexedData, data != null ? data : EMPTY_DATA, dataSource, keyExtractor);
  return state.indexedData;
}
function getDataItem(state, index) {
  return getIndexedData(state).getItem(index);
}
function getDataKey(state, index) {
  return getIndexedData(state).getKey(index);
}
function getDataLength(state) {
  return getIndexedData(state).getLength();
}
function getLegacyData(state) {
  return getIndexedData(state).getLegacyData();
}
function findIndexForKey(state, key) {
  var _a, _b;
  const data = getIndexedData(state);
  const length = data.getLength();
  const prepared = state.indexByKey.get(key);
  if (prepared !== void 0 && prepared < length && data.getKey(prepared) === key) {
    return prepared;
  }
  if (data.kind === "dataSource") {
    const index = (_b = (_a = state.props.dataSource) == null ? void 0 : _a.getIndex) == null ? void 0 : _b.call(_a, key);
    if (index !== void 0 && Number.isInteger(index) && index >= 0 && index < length && data.getKey(index) === key) {
      return index;
    }
    return;
  }
  if (!state.props.keyExtractor) {
    const index = Number(key);
    return Number.isInteger(index) && String(index) === key && index >= 0 && index < length ? index : void 0;
  }
  for (let index = 0; index < length; index++) {
    if (data.getKey(index) === key) return index;
  }
}
var Platform = ReactNative.Platform;
var PlatformAdjustBreaksScroll = Platform.OS === "android" || Platform.OS === "macos";

// src/utils/rtl.ts
function clampHorizontalOffset(offset, maxOffset) {
  if (maxOffset === void 0) {
    return offset;
  }
  return Math.max(0, Math.min(maxOffset, offset));
}
function getHorizontalMaxOffset(state, contentWidth) {
  if (contentWidth === void 0 || !Number.isFinite(contentWidth) || !Number.isFinite(state.scrollLength)) {
    return void 0;
  }
  return Math.max(0, contentWidth - state.scrollLength);
}
var webScrollTypes = /* @__PURE__ */ new WeakMap();
function getNativeHorizontalRTLScrollType(state) {
  var _a, _b, _c, _d;
  if (Platform.OS === "web") {
    const owner = (_c = (_b = (_a = state == null ? void 0 : state.refScroller) == null ? void 0 : _a.current) == null ? void 0 : _b.getScrollableNode) == null ? void 0 : _c.call(_b);
    if (owner && typeof getComputedStyle === "function") {
      let mode = webScrollTypes.get(owner);
      if (!mode) {
        mode = getComputedStyle(owner).direction === "ltr" ? "normal" : "negative";
        webScrollTypes.set(owner, mode);
      }
      return mode;
    }
  }
  return (_d = state == null ? void 0 : state.horizontalRTLScrollType) != null ? _d : Platform.OS === "web" ? "negative" : "inverted";
}
function invalidateHorizontalRTLScrollType(state) {
  var _a, _b, _c;
  if (Platform.OS === "web" && isHorizontalRTL(state)) {
    const owner = (_c = (_b = (_a = state.refScroller) == null ? void 0 : _a.current) == null ? void 0 : _b.getScrollableNode) == null ? void 0 : _c.call(_b);
    if (owner) webScrollTypes.delete(owner);
  }
}
function isHorizontalRTL(state) {
  return isHorizontalRTLProps(state == null ? void 0 : state.props);
}
function isHorizontalRTLProps(props) {
  var _a;
  return !!(props == null ? void 0 : props.horizontal) && ((_a = props.rtl) != null ? _a : !!ReactNative.I18nManager.isRTL);
}
function getStylePaddingEnd(props) {
  if (!(props == null ? void 0 : props.horizontal)) {
    return (props == null ? void 0 : props.stylePaddingBottom) || 0;
  }
  return (isHorizontalRTLProps(props) ? props.stylePaddingLeft : props.stylePaddingRight) || 0;
}
function getHorizontalInsetEnd(state, inset) {
  if (!inset) {
    return 0;
  }
  return (isHorizontalRTL(state) ? inset.left : inset.right) || 0;
}
function toPhysicalHorizontalItemPosition(state, logicalPosition, itemSize, listSize) {
  if (!isHorizontalRTL(state) || listSize === void 0 || !Number.isFinite(listSize)) {
    return logicalPosition;
  }
  if (Platform.OS === "web" && getNativeHorizontalRTLScrollType(state) === "normal") return logicalPosition;
  return Math.max(0, listSize - logicalPosition - itemSize);
}
function toNativeHorizontalOffset(state, logicalOffset, contentWidth) {
  if (!state || !isHorizontalRTL(state)) {
    return logicalOffset;
  }
  const maxOffset = getHorizontalMaxOffset(state, contentWidth);
  const clampedLogicalOffset = clampHorizontalOffset(logicalOffset, maxOffset);
  const mode = getNativeHorizontalRTLScrollType(state);
  if (mode === "negative") {
    return clampedLogicalOffset === 0 ? 0 : -clampedLogicalOffset;
  }
  if (mode === "inverted") {
    if (maxOffset === void 0) {
      return clampedLogicalOffset;
    }
    return clampHorizontalOffset(maxOffset - clampedLogicalOffset, maxOffset);
  }
  return clampedLogicalOffset;
}
function peekLogicalHorizontalOffset(state, rawOffset, maxOffset) {
  if (!isHorizontalRTL(state)) {
    return rawOffset;
  }
  let mode = getNativeHorizontalRTLScrollType(state);
  if (rawOffset < 0 && (Platform.OS !== "web" || mode !== "normal")) {
    mode = "negative";
  }
  if (mode === "negative") {
    return clampHorizontalOffset(-rawOffset, maxOffset);
  }
  if (mode === "inverted" && maxOffset !== void 0) {
    return clampHorizontalOffset(maxOffset - rawOffset, maxOffset);
  }
  return clampHorizontalOffset(rawOffset, maxOffset);
}
function toLogicalHorizontalOffset(state, rawOffset, contentWidth) {
  if (!isHorizontalRTL(state)) {
    state.horizontalRTLScrollType = void 0;
    return rawOffset;
  }
  const maxOffset = getHorizontalMaxOffset(state, contentWidth);
  const mode = getNativeHorizontalRTLScrollType(state);
  if (Platform.OS === "web" && mode === "normal") {
    state.horizontalRTLScrollType = "normal";
    return clampHorizontalOffset(rawOffset, maxOffset);
  }
  if (rawOffset < 0 || mode === "negative") {
    state.horizontalRTLScrollType = "negative";
    return clampHorizontalOffset(-rawOffset, maxOffset);
  }
  if (maxOffset === void 0) {
    return rawOffset;
  }
  const normalOffset = rawOffset;
  const invertedOffset = maxOffset - rawOffset;
  if (!Number.isFinite(invertedOffset)) {
    state.horizontalRTLScrollType = "normal";
    return normalOffset;
  }
  const previousMode = state.horizontalRTLScrollType;
  if (previousMode === "inverted") {
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  if (previousMode === "normal") {
    return clampHorizontalOffset(normalOffset, maxOffset);
  }
  if (!state.hasScrolled) {
    state.horizontalRTLScrollType = "inverted";
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  const referenceScroll = state.scroll;
  const distanceNormal = Math.abs(normalOffset - referenceScroll);
  const distanceInverted = Math.abs(invertedOffset - referenceScroll);
  const useInverted = distanceInverted + 0.5 < distanceNormal;
  state.horizontalRTLScrollType = useInverted ? "inverted" : "normal";
  return clampHorizontalOffset(useInverted ? invertedOffset : normalOffset, maxOffset);
}
var createAnimatedValue = (value) => new ReactNative.Animated.Value(value);

// src/state/state.tsx
var ContextState = React2__namespace.createContext(null);
var RowConfigContext = React2__namespace.createContext(
  void 0
);
var SIGNAL_NAMES_SEPARATOR = "\0";
var contextNum = 0;
function StateProvider({ children }) {
  const [value] = React2__namespace.useState(() => ({
    animatedScrollY: createAnimatedValue(0),
    columnWrapperStyle: void 0,
    containerLayoutTriggers: /* @__PURE__ */ new Map(),
    contextNum: contextNum++,
    listeners: /* @__PURE__ */ new Map(),
    mapViewabilityAmountCallbacks: /* @__PURE__ */ new Map(),
    mapViewabilityAmountValues: /* @__PURE__ */ new Map(),
    mapViewabilityCallbacks: /* @__PURE__ */ new Map(),
    mapViewabilityConfigStates: /* @__PURE__ */ new Map(),
    mapViewabilityValues: /* @__PURE__ */ new Map(),
    pendingContainerIds: void 0,
    positionListeners: /* @__PURE__ */ new Map(),
    scrollAxisGap: 0,
    state: void 0,
    values: /* @__PURE__ */ new Map([
      ["alignItemsAtEndPadding", 0],
      ["containerLayoutEpoch", 0],
      ["stylePaddingTop", 0],
      ["headerSize", 0],
      ["numContainers", 0],
      ["activeStickyIndex", -1],
      ["isAtEnd", false],
      ["isAtStart", false],
      ["isNearEnd", false],
      ["isNearStart", false],
      ["isWithinMaintainScrollAtEndThreshold", false],
      ["adaptiveRender", "normal"],
      ["totalSize", 0],
      ["scrollAdjustPending", 0]
    ]),
    viewRefs: /* @__PURE__ */ new Map()
  }));
  return /* @__PURE__ */ React2__namespace.createElement(ContextState.Provider, { value }, children);
}
function useStateContext() {
  return React2__namespace.useContext(ContextState);
}
function createSelectorFunctionsArr(ctx, signalNames) {
  if (!ctx) {
    const emptyValues = [];
    return {
      get: () => emptyValues,
      subscribe: () => () => {
      }
    };
  }
  let lastValues = [];
  let lastSignalValues = [];
  return {
    get: () => {
      const currentValues = [];
      let hasChanged = false;
      for (let i = 0; i < signalNames.length; i++) {
        const value = peek$(ctx, signalNames[i]);
        currentValues.push(value);
        if (value !== lastSignalValues[i]) {
          hasChanged = true;
        }
      }
      lastSignalValues = currentValues;
      if (hasChanged) {
        lastValues = currentValues;
      }
      return lastValues;
    },
    subscribe: (cb) => {
      const listeners = [];
      for (const signalName of signalNames) {
        listeners.push(listen$(ctx, signalName, cb));
      }
      return () => {
        for (const listener of listeners) {
          listener();
        }
      };
    }
  };
}
function getSignalNamesKey(signalNames) {
  return signalNames.length === 1 ? signalNames[0] : signalNames.join(SIGNAL_NAMES_SEPARATOR);
}
function getSignalNamesFromKey(signalNamesKey) {
  return signalNamesKey.split(SIGNAL_NAMES_SEPARATOR);
}
function listen$(ctx, signalName, cb) {
  const { listeners } = ctx;
  let setListeners = listeners.get(signalName);
  if (!setListeners) {
    setListeners = /* @__PURE__ */ new Set();
    listeners.set(signalName, setListeners);
  }
  setListeners.add(cb);
  return () => setListeners.delete(cb);
}
function peek$(ctx, signalName) {
  const { values } = ctx;
  return values.get(signalName);
}
function set$(ctx, signalName, value, deferred) {
  const { listeners, values } = ctx;
  if (values.get(signalName) !== value) {
    values.set(signalName, value);
    const setListeners = listeners.get(signalName);
    if (setListeners) {
      for (const listener of setListeners) {
        if (deferred) {
          deferred.set(listener, value);
        } else {
          listener(value);
        }
      }
    }
  }
}
function listenPosition$(ctx, key, cb) {
  const { positionListeners } = ctx;
  let setListeners = positionListeners.get(key);
  if (!setListeners) {
    setListeners = /* @__PURE__ */ new Set();
    positionListeners.set(key, setListeners);
  }
  setListeners.add(cb);
  return () => setListeners.delete(cb);
}
function notifyPosition$(ctx, key, value) {
  const { positionListeners } = ctx;
  const setListeners = positionListeners.get(key);
  if (setListeners) {
    for (const listener of setListeners) {
      listener(value);
    }
  }
}
function useArr$(signalNames) {
  const ctx = React2__namespace.useContext(ContextState);
  const signalNamesKey = getSignalNamesKey(signalNames);
  const { subscribe, get } = React2__namespace.useMemo(
    () => createSelectorFunctionsArr(ctx, getSignalNamesFromKey(signalNamesKey)),
    [ctx, signalNamesKey]
  );
  const value = shim.useSyncExternalStore(subscribe, get, get);
  return value;
}
function useSelector$(signalName, selector) {
  const ctx = React2__namespace.useContext(ContextState);
  const { subscribe, get } = React2__namespace.useMemo(() => createSelectorFunctionsArr(ctx, [signalName]), [ctx, signalName]);
  const getSelectedValue = React2__namespace.useCallback(() => selector(get()[0]), [get, selector]);
  const value = shim.useSyncExternalStore(subscribe, getSelectedValue, getSelectedValue);
  return value;
}

// src/state/getContentInsetEnd.ts
function getContentInsetEndAdjustmentEnd(adjustment) {
  return Math.max(0, adjustment != null ? adjustment : 0);
}
function getContentInsetEnd(ctx, contentInsetEndAdjustmentOverride) {
  var _a;
  const state = ctx.state;
  const { props } = state;
  const horizontal = props.horizontal;
  const contentInset = Platform.OS === "ios" ? props.contentInset : void 0;
  const baseInset = contentInset != null ? contentInset : state.nativeContentInset;
  const contentInsetEndAdjustment = getContentInsetEndAdjustmentEnd(
    contentInsetEndAdjustmentOverride != null ? contentInsetEndAdjustmentOverride : props.contentInsetEndAdjustment
  );
  const anchoredEndSpaceSize = peek$(ctx, "anchoredEndSpaceSize");
  const anchoredEndInset = props.anchoredEndSpace && anchoredEndSpaceSize ? anchoredEndSpaceSize : 0;
  const overrideInset = (_a = state.contentInsetOverride) != null ? _a : void 0;
  const mergedInset = overrideInset ? { bottom: 0, left: 0, right: 0, ...baseInset, ...overrideInset } : baseInset;
  const endInset = ((horizontal ? getHorizontalInsetEnd(state, mergedInset) : mergedInset == null ? void 0 : mergedInset.bottom) || 0) + contentInsetEndAdjustment;
  return Platform.OS !== "web" && props.anchoredEndSpaceOwner === "list" && !isHorizontalRTL(state) ? endInset + anchoredEndInset : Math.max(endInset, anchoredEndInset);
}

// src/state/getContentSize.ts
function getContentSize(ctx, includeContentContainerMinSize = true) {
  var _a, _b, _c;
  const { values, state } = ctx;
  const stylePaddingStart = state.props.horizontal ? state.props.stylePaddingLeft || 0 : values.get("stylePaddingTop") || 0;
  const stylePaddingEnd = state.props.horizontal ? state.props.stylePaddingRight || 0 : state.props.stylePaddingBottom || 0;
  const alignItemsAtEndPadding = values.get("alignItemsAtEndPadding") || 0;
  const headerSize = values.get("headerSize") || 0;
  const footerSize = values.get("footerSize") || 0;
  const contentInsetEnd = getContentInsetEnd(ctx);
  const totalSize = (_b = (_a = state.pendingTotalSize) != null ? _a : state.totalSize) != null ? _b : values.get("totalSize");
  const layoutSize = Math.max(0, totalSize - (getDataLength(state) > 0 ? ctx.scrollAxisGap : 0));
  const contentSize = headerSize + footerSize + layoutSize + stylePaddingStart + alignItemsAtEndPadding + stylePaddingEnd;
  const inContentInset = Platform.OS === "web" || isHorizontalRTL(state) ? contentInsetEnd : state.props.anchoredEndSpace && state.props.anchoredEndSpaceOwner === "list" ? values.get("anchoredEndSpaceSize") || 0 : 0;
  const containerSize = contentSize + inContentInset;
  return (includeContentContainerMinSize ? Math.max(containerSize, (_c = state.props.contentContainerMinSize) != null ? _c : 0) : containerSize) + contentInsetEnd - inContentInset;
}

// src/constants-platform.native.ts
var f = global.nativeFabricUIManager;
var IsNewArchitecture = f !== void 0 && f != null;

// src/core/containerItemMetadata.ts
function createContainerItemMetadata(state, itemIndex, itemData, itemType) {
  return {
    data: state.props.data,
    dataChangeEpoch: state.dataChangeEpoch,
    dataSource: state.props.dataSource,
    getFixedItemSize: state.props.getFixedItemSize,
    getItemType: state.props.getItemType,
    itemData,
    itemIndex,
    itemType
  };
}
function updateContainerItemMetadata(state, containerId, itemIndex, itemData, itemType) {
  var _a;
  const { getItemType } = state.props;
  const previousMetadata = state.containerItemMetadata.get(containerId);
  if ((previousMetadata == null ? void 0 : previousMetadata.dataChangeEpoch) === state.dataChangeEpoch && previousMetadata.getItemType === getItemType && previousMetadata.itemData === itemData && previousMetadata.itemIndex === itemIndex) {
    return previousMetadata;
  }
  const resolvedItemType = itemData !== void 0 && getItemType ? (_a = getItemType(itemData, itemIndex)) != null ? _a : "" : void 0;
  const metadata = createContainerItemMetadata(state, itemIndex, itemData, resolvedItemType);
  state.containerItemMetadata.set(containerId, metadata);
  return metadata;
}
function resolveContainerItemMetadata(state, containerId, itemIndex, itemData) {
  var _a;
  const { getFixedItemSize } = state.props;
  const metadata = updateContainerItemMetadata(state, containerId, itemIndex, itemData);
  if (metadata.getFixedItemSize !== getFixedItemSize) {
    metadata.didResolveFixedItemSize = false;
    metadata.fixedItemSize = void 0;
    metadata.getFixedItemSize = getFixedItemSize;
  }
  if (itemData !== void 0 && getFixedItemSize && !metadata.didResolveFixedItemSize) {
    metadata.fixedItemSize = getFixedItemSize(itemData, itemIndex, (_a = metadata.itemType) != null ? _a : "");
    metadata.didResolveFixedItemSize = true;
  }
  return metadata;
}
function clearItemSizeHistory(state) {
  state.sizes.clear();
  state.sizesKnown.clear();
  state.averageSizes = {};
  invalidateFixedItemSizes(state);
}
function invalidateFixedItemSizes(state) {
  var _a, _b, _c;
  for (const key of (_a = state.fixedItemSizeKeys) != null ? _a : []) {
    state.sizesKnown.delete(key);
  }
  (_b = state.fixedItemSizeKeys) == null ? void 0 : _b.clear();
  const { getFixedItemSize, getItemType } = state.props;
  if (getFixedItemSize) {
    const data = getIndexedData(state);
    for (const key of state.sizesKnown.keys()) {
      const index = findIndexForKey(state, key);
      if (index === void 0) continue;
      const item = data.getItem(index);
      if (item !== void 0 && getFixedItemSize(item, index, (_c = getItemType == null ? void 0 : getItemType(item, index)) != null ? _c : "") !== void 0) {
        state.sizesKnown.delete(key);
      }
    }
  }
  for (const metadata of state.containerItemMetadata.values()) {
    metadata.didResolveFixedItemSize = false;
    metadata.fixedItemSize = void 0;
  }
}
function invalidateContainerMeasurements(state) {
  var _a;
  for (let id = 0; id < state.containerItemGenerations.length; id++) {
    state.containerItemGenerations[id] = ((_a = state.containerItemGenerations[id]) != null ? _a : 0) + 1;
  }
  state.containerItemMetadata.clear();
}
var PixelRatio = ReactNative.PixelRatio;

// src/core/clampScrollOffset.ts
function isAtTargetPixel(scroll, target) {
  return Math.abs(target - scroll) * PixelRatio.get() < 0.5;
}
function getContentInsetTop(ctx) {
  var _a, _b, _c, _d;
  const state = ctx.state;
  if (Platform.OS !== "ios" || state.props.horizontal) {
    return 0;
  }
  const baseInset = (_a = state.props.contentInset) != null ? _a : state.nativeContentInset;
  return Math.max(0, (_d = (_c = (_b = state.contentInsetOverride) == null ? void 0 : _b.top) != null ? _c : baseInset == null ? void 0 : baseInset.top) != null ? _d : 0);
}
function getScrollRangeEnd(ctx, contentSize = getContentSize(ctx)) {
  return Math.max(0 - getContentInsetTop(ctx), contentSize - ctx.state.scrollLength);
}
function getEndTargetOffset(ctx, viewOffset = 0) {
  return Math.max(0 - getContentInsetTop(ctx), getScrollRangeEnd(ctx) - viewOffset);
}
function clampScrollOffset(ctx, offset, scrollTarget) {
  var _a;
  const state = ctx.state;
  const minOffset = 0 - getContentInsetTop(ctx);
  const contentSize = getContentSize(ctx, !scrollTarget || !!scrollTarget.clampToContentContainerMinSize);
  let clampedOffset = offset;
  if (Number.isFinite(contentSize) && Number.isFinite(state.scrollLength) && (Platform.OS !== "android" || state.lastLayout)) {
    const baseMaxOffset = getScrollRangeEnd(ctx, contentSize);
    const viewOffset = Platform.OS === "web" && (scrollTarget == null ? void 0 : scrollTarget.isInitialScroll) ? void 0 : scrollTarget == null ? void 0 : scrollTarget.viewOffset;
    const extraEndOffset = typeof viewOffset === "number" && viewOffset < 0 ? -viewOffset : 0;
    const isRawOffset = (scrollTarget == null ? void 0 : scrollTarget.offset) !== void 0 && (scrollTarget.index === void 0 || scrollTarget.isInitialScroll && ((_a = state.initialScroll) == null ? void 0 : _a.kind) === "offset");
    const maxOffset = Math.max(isRawOffset ? 0 : minOffset, baseMaxOffset + extraEndOffset);
    clampedOffset = Math.min(offset, maxOffset);
  }
  return Math.max(minOffset, clampedOffset);
}

// src/core/getStartOffsetAdjustment.ts
function getStartOffsetAdjustment(ctx) {
  const { state } = ctx;
  const stylePaddingStart = state.props.horizontal ? (isHorizontalRTL(state) ? state.props.stylePaddingRight : state.props.stylePaddingLeft) || 0 : peek$(ctx, "stylePaddingTop") || 0;
  return stylePaddingStart + (peek$(ctx, "alignItemsAtEndPadding") || 0) + (peek$(ctx, "headerSize") || 0);
}
function getItemSpaceOffset(ctx, scrollOffset, pending = ((_a) => (_a = peek$(ctx, "scrollAdjustPending")) != null ? _a : 0)(), startOffset = getStartOffsetAdjustment(ctx)) {
  return Math.round(scrollOffset + (pending - startOffset));
}

// src/core/layoutAccessors.ts
function getLayoutOffset(ctx, index) {
  var _a;
  const store = (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
  return getLayoutOffsetForStore(store, index);
}
function getLayoutSize(ctx, index) {
  var _a;
  const store = (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
  return getLayoutSizeForStore(store, index);
}
function getLayoutColumnForStore(store, index) {
  let column;
  if (hasColumnLayout(store) && store.hasIndex(index)) {
    column = store.getColumn(index);
  }
  return column;
}
function getLayoutOffsetForStore(store, index) {
  let offset;
  if (store == null ? void 0 : store.hasIndex(index)) {
    offset = store.getOffset(index);
  }
  return offset;
}
function getLayoutSizeForStore(store, index) {
  let size;
  if (store == null ? void 0 : store.hasIndex(index)) {
    size = store.getSize(index);
  }
  return size;
}
function getLayoutSpanForStore(store, index) {
  let span;
  if (hasColumnLayout(store) && store.hasIndex(index)) {
    span = store.getSpan(index);
  }
  return span;
}
function hasColumnLayout(store) {
  return !!store && "getColumn" in store && "getSpan" in store;
}

// src/core/calculateOffsetWithOffsetPosition.ts
function getViewPositionOffset(availableSpace, viewPosition, viewPositionFallback) {
  let alignment = viewPosition;
  if (availableSpace < 0 && viewPositionFallback !== void 0) {
    alignment = viewPositionFallback === "start" ? 0 : 1;
  }
  return -alignment * availableSpace;
}
function calculateOffsetWithOffsetPosition(ctx, offsetParam, params, index = params.index) {
  var _a, _b;
  const state = ctx.state;
  const { viewOffset, viewPosition, viewPositionFallback } = params;
  let offset = offsetParam;
  if (viewOffset) {
    offset -= viewOffset;
  }
  const leadingInset = index !== void 0 ? getContentInsetTop(ctx) : 0;
  if (index !== void 0) {
    offset += getStartOffsetAdjustment(ctx) - leadingInset;
  }
  if (viewPosition !== void 0 && index !== void 0) {
    const dataLength = getDataLength(state);
    if (dataLength === 0) {
      return offset;
    }
    const isOutOfBounds = index < 0 || index >= dataLength;
    const fallbackEstimatedSize = (_a = state.props.estimatedItemSize) != null ? _a : 0;
    const measuredItemSize = isOutOfBounds ? fallbackEstimatedSize : (_b = getLayoutSize(ctx, index)) != null ? _b : fallbackEstimatedSize;
    const itemSize = Math.max(0, measuredItemSize - (isOutOfBounds ? 0 : ctx.scrollAxisGap));
    const trailingInset = getContentInsetEnd(ctx);
    const availableSpace = state.scrollLength - leadingInset - trailingInset - itemSize;
    offset += getViewPositionOffset(availableSpace, viewPosition, viewPositionFallback);
  }
  if (index !== void 0 && params.clampToContentContainerMinSize) {
    offset += getContentSize(ctx) - getContentSize(ctx, false);
  }
  return offset;
}

// src/utils/clampScrollIndex.ts
function clampScrollIndex(index, dataLength) {
  if (dataLength <= 0) {
    return -1;
  }
  if (index >= dataLength) {
    return dataLength - 1;
  }
  if (index < 0) {
    return 0;
  }
  return index;
}

// src/core/getCurrentTargetOffset.ts
function isEndAlignedLastItemTarget(ctx, scrollingTo) {
  return (scrollingTo.isScrollToEnd || scrollingTo.index === getDataLength(ctx.state) - 1) && scrollingTo.viewPosition === 1;
}
function isIndexScrollTarget(ctx, scrollingTo) {
  return !scrollingTo.isInitialScroll || ctx.state.initialScroll !== void 0 && ctx.state.initialScroll.kind !== "offset";
}
function getCommittedWebEndOffset(ctx) {
  var _a, _b, _c;
  (_a = ctx.clearTemporaryScrollAdjust) == null ? void 0 : _a.call(ctx);
  return (_c = (_b = ctx.state.refScroller.current) == null ? void 0 : _b.getMaxScrollOffset) == null ? void 0 : _c.call(_b);
}
function getMaintainedWebEndOffset(ctx, scrollingTo) {
  if (Platform.OS === "web" && ctx.state.maintainingScrollAtEnd && !scrollingTo.isInitialScroll && scrollingTo.clampToContentContainerMinSize && isEndAlignedLastItemTarget(ctx, scrollingTo)) {
    return getCommittedWebEndOffset(ctx);
  }
}
function getCurrentTargetOffset(ctx, scrollingTo) {
  var _a, _b;
  const committedEnd = getMaintainedWebEndOffset(ctx, scrollingTo);
  if (committedEnd !== void 0) return Math.max(0, committedEnd - ((_a = scrollingTo.viewOffset) != null ? _a : 0));
  if (scrollingTo.kind === "end") return getScrollRangeEnd(ctx);
  if (scrollingTo.isScrollToEnd) return getEndTargetOffset(ctx, scrollingTo.viewOffset);
  const index = scrollingTo.index === void 0 ? void 0 : clampScrollIndex(scrollingTo.index, getDataLength(ctx.state));
  const followsIndex = isIndexScrollTarget(ctx, scrollingTo);
  const isRetargetingWebScroll = Platform.OS === "web" && followsIndex;
  const indexOffset = index === void 0 ? void 0 : getLayoutOffset(ctx, index);
  const requestedTargetOffset = indexOffset !== void 0 && (followsIndex || isEndAlignedLastItemTarget(ctx, scrollingTo)) ? calculateOffsetWithOffsetPosition(ctx, indexOffset, scrollingTo, index) : isRetargetingWebScroll ? calculateOffsetWithOffsetPosition(ctx, scrollingTo.offset, scrollingTo) : (_b = scrollingTo.targetOffset) != null ? _b : scrollingTo.offset - (scrollingTo.viewOffset || 0);
  return clampScrollOffset(ctx, requestedTargetOffset, scrollingTo);
}

// src/core/doScrollParams.ts
function needsAndroidExtent(ctx, offset) {
  const { androidContentSize, scrollLength, scrollingTo } = ctx.state;
  return androidContentSize !== void 0 && !!(scrollingTo == null ? void 0 : scrollingTo.isScrollToEnd) && Math.min(offset + scrollLength, getContentSize(ctx)) > androidContentSize + 1;
}
function scheduleAndroidScroll(ctx) {
  const { scheduledWork } = ctx.state;
  if (!scheduledWork.has("androidScroll")) return false;
  scheduledWork.frame(() => {
    const target = ctx.state.scrollingTo;
    if (target && !needsAndroidExtent(ctx, getCurrentTargetOffset(ctx, target))) {
      scheduledWork.flush("androidScroll");
    }
  }, "platformScrollCompletion");
  return true;
}
function getNativeScrollPoint(ctx, offset, horizontal = ctx.state.props.horizontal) {
  var _a;
  const { state } = ctx;
  const committedMax = horizontal && Platform.OS === "web" && state.maintainingScrollAtEnd ? getCommittedWebEndOffset(ctx) : void 0;
  return horizontal ? {
    x: toNativeHorizontalOffset(
      state,
      offset,
      committedMax !== void 0 ? committedMax + state.scrollLength : Math.max(getContentSize(ctx), (_a = state.props.contentContainerMinSize) != null ? _a : 0)
    ),
    y: 0
  } : { x: 0, y: offset };
}

// src/utils/devEnvironment.ts
function isDevelopment() {
  var _a;
  if (typeof process !== "undefined" && typeof process.env === "object" && process.env) {
    const mode = (_a = process.env.NODE_ENV) != null ? _a : process.env.MODE;
    if (mode === "production") return false;
    if (typeof mode === "string") return mode.toLowerCase() !== "production";
  }
  return typeof __DEV__ !== "undefined" && __DEV__;
}
var IS_DEV = isDevelopment();

// src/constants.ts
var POSITION_OUT_OF_VIEW = -1e7;
var EDGE_POSITION_EPSILON = 1;
var MAX_ANIMATED_SCROLL_VIEWPORTS = 6;
var USER_MOMENTUM_WAIT_TIMEOUT_MS = 100;
var USER_MOMENTUM_STALL_TIMEOUT_MS = 500;
var ENABLE_DEVMODE = IS_DEV && false;
var ENABLE_DEBUG_VIEW = IS_DEV && false;

// src/core/endOfContentTarget.ts
function getEndAlignedViewOffset(stylePaddingEnd, footerSize = 0) {
  return -stylePaddingEnd - footerSize;
}
function isEndOfContentTarget(target, dataLength) {
  return !!target && dataLength > 0 && target.viewPosition === 1 && !!target.preserveForBottomPadding && target.index !== void 0 && target.index >= dataLength - 1;
}

// src/core/cancelImperativeScroll.ts
function cancelScrollCompletionChecks(state) {
  var _a, _b, _c;
  const { scheduledWork, scrollingTo } = state;
  scheduledWork.cancel("checkFinishedScrollFrame");
  scheduledWork.cancel("checkFinishedScrollRetryFrame");
  scheduledWork.cancel("checkFinishedScrollFallback");
  scheduledWork.cancel("platformScrollCompletion");
  {
    scheduledWork.cancel("androidScroll");
    (_b = (_a = scrollingTo == null ? void 0 : scrollingTo.sourceViewport) == null ? void 0 : _a.jump) == null ? void 0 : _b.restore();
    if (scrollingTo == null ? void 0 : scrollingTo.androidMotion) {
      const { event, issued } = scrollingTo.androidMotion;
      scrollingTo.androidMotion = void 0;
      if (event && (state.props.onMomentumScrollEnd || state.props.onProgrammaticMomentumInternal)) {
        const pending = issued !== void 0 && !isAtTargetPixel((_c = state.lastNativeScroll) != null ? _c : state.scroll, issued);
        queueMicrotask(() => {
          if (state.isUnmounted) return;
          const { onMomentumScrollEnd, onProgrammaticMomentumInternal } = state.props;
          const nativeEvent = onProgrammaticMomentumInternal == null ? void 0 : onProgrammaticMomentumInternal(
            "onMomentumScrollEnd",
            event.nativeEvent,
            pending && !!onMomentumScrollEnd
          );
          onMomentumScrollEnd == null ? void 0 : onMomentumScrollEnd(
            nativeEvent ? Object.assign(Object.create(Object.getPrototypeOf(event)), event, { nativeEvent }) : event
          );
        });
      }
    }
  }
}
function syncScrollActive(ctx) {
  const { state } = ctx;
  set$(
    ctx,
    "isScrollActive",
    !!state.isDragging || !!state.isMomentumScrolling || !!state.scrollingTo || !!state.scrollRequest
  );
}
function releaseScrollTarget(state) {
  cancelScrollCompletionChecks(state);
  state.scrollingTo = void 0;
  state.scrollTargetPinnedRange = void 0;
}
function detachScrollRequest(state, request) {
  if (!request || state.scrollRequest !== request) return;
  if (request.waiting) state.scheduledWork.cancel("imperativeScrollReady");
  state.scrollRequest = void 0;
  return request.resolve;
}
function cancelImperativeScroll(state) {
  var _a;
  releaseScrollTarget(state);
  state.pendingStartEdgeSeek = void 0;
  (_a = detachScrollRequest(state, state.scrollRequest)) == null ? void 0 : _a();
}

// src/core/deferredPublicOnScroll.ts
function withResolvedContentOffset(state, event, resolvedOffset) {
  return {
    ...event,
    nativeEvent: {
      ...event.nativeEvent,
      contentOffset: state.props.horizontal ? { x: resolvedOffset, y: 0 } : { x: 0, y: resolvedOffset }
    }
  };
}
function releaseDeferredPublicOnScroll(ctx, resolvedOffset) {
  var _a, _b, _c, _d;
  const state = ctx.state;
  const deferredEvent = state.deferredPublicOnScrollEvent;
  state.deferredPublicOnScrollEvent = void 0;
  if (deferredEvent) {
    (_d = (_c = state.props).onScroll) == null ? void 0 : _d.call(
      _c,
      withResolvedContentOffset(
        state,
        deferredEvent,
        (_b = (_a = resolvedOffset != null ? resolvedOffset : state.scrollPending) != null ? _a : state.scroll) != null ? _b : 0
      )
    );
  }
}

// src/core/initialScrollSession.ts
var INITIAL_SCROLL_MIN_TARGET_OFFSET = 1;
function ensureInitialScrollSessionCompletion(state) {
  var _a, _b;
  if (!state.initialScroll) return void 0;
  (_b = (_a = state.initialScroll).completion) != null ? _b : _a.completion = {};
  return state.initialScroll.completion;
}
var initialScrollCompletion = {
  didDispatchNativeScroll(state) {
    var _a, _b;
    return !!((_b = (_a = state.initialScroll) == null ? void 0 : _a.completion) == null ? void 0 : _b.didDispatchNativeScroll);
  },
  didRetrySilentInitialScroll(state) {
    var _a, _b;
    return !!((_b = (_a = state.initialScroll) == null ? void 0 : _a.completion) == null ? void 0 : _b.didRetrySilentInitialScroll);
  },
  markInitialScrollNativeDispatch(state) {
    const completion = ensureInitialScrollSessionCompletion(state);
    if (completion) completion.didDispatchNativeScroll = true;
  },
  markSilentInitialScrollRetry(state) {
    const completion = ensureInitialScrollSessionCompletion(state);
    if (completion) completion.didRetrySilentInitialScroll = true;
  },
  resetFlags(state) {
    var _a;
    const completion = (_a = state.initialScroll) == null ? void 0 : _a.completion;
    if (!completion) return;
    completion.didDispatchNativeScroll = void 0;
    completion.didRetrySilentInitialScroll = void 0;
  }
};
var initialScrollWatchdog = {
  clear(state) {
    initialScrollWatchdog.set(state, void 0);
  },
  didReachTarget(newScroll, watchdog) {
    const nextDistance = Math.abs(newScroll - watchdog.targetOffset);
    return nextDistance <= INITIAL_SCROLL_MIN_TARGET_OFFSET;
  },
  get(state) {
    var _a, _b;
    return (_b = (_a = state.initialScroll) == null ? void 0 : _a.completion) == null ? void 0 : _b.watchdog;
  },
  hasNonZeroTargetOffset(targetOffset) {
    return targetOffset !== void 0 && targetOffset > INITIAL_SCROLL_MIN_TARGET_OFFSET;
  },
  isAtZeroTargetOffset(targetOffset) {
    return targetOffset <= INITIAL_SCROLL_MIN_TARGET_OFFSET;
  },
  set(state, watchdog) {
    var _a, _b;
    if (!watchdog && !((_b = (_a = state.initialScroll) == null ? void 0 : _a.completion) == null ? void 0 : _b.watchdog)) {
      return;
    }
    const completion = ensureInitialScrollSessionCompletion(state);
    if (!completion) return;
    completion.watchdog = watchdog;
  }
};

// src/core/observedScroll.ts
function getObservedScrollOffset(ctx, fallbackOffset = ctx.state.scroll) {
  var _a, _b, _c, _d;
  const { state } = ctx;
  const scroller = state.refScroller.current;
  const observed = (_a = scroller == null ? void 0 : scroller.getCurrentScrollOffset) == null ? void 0 : _a.call(scroller);
  if (observed === void 0 || !Number.isFinite(observed) || observed === ((_b = state.scrollingTo) == null ? void 0 : _b.rejectedNativeOffset)) {
    return (_c = state.lastNativeScroll) != null ? _c : fallbackOffset;
  }
  return state.props.horizontal ? peekLogicalHorizontalOffset(state, observed, (_d = scroller == null ? void 0 : scroller.getMaxScrollOffset) == null ? void 0 : _d.call(scroller)) : observed;
}

// src/core/updateContentMetricsState.ts
function getRawContentLength(ctx) {
  var _a, _b, _c;
  const { state, values } = ctx;
  return (values.get("headerSize") || 0) + (values.get("footerSize") || 0) + ((_c = (_b = (_a = state.pendingTotalSize) != null ? _a : state.totalSize) != null ? _b : values.get("totalSize")) != null ? _c : 0) + (state.props.stylePaddingTop || 0) + (state.props.stylePaddingBottom || 0);
}
function getAlignItemsAtEndPadding(ctx) {
  const { state } = ctx;
  const shouldPad = !!state.props.alignItemsAtEndPaddingEnabled && !state.props.horizontal && getDataLength(state) > 0 && state.scrollLength > 0;
  return shouldPad ? Math.max(0, state.scrollLength - getRawContentLength(ctx) - getContentInsetTop(ctx) - getContentInsetEnd(ctx)) : 0;
}
function updateContentMetricsState(ctx) {
  var _a;
  const { state } = ctx;
  const previousPadding = peek$(ctx, "alignItemsAtEndPadding") || 0;
  const nextPadding = getAlignItemsAtEndPadding(ctx);
  if (previousPadding !== nextPadding) {
    const isAnimatedMaintainActive = state.maintainingScrollAtEnd === "pending-animated" || state.maintainingScrollAtEnd === "animated";
    const isMaintainExpected = state.didContainersLayout && ((_a = state.props.maintainScrollAtEnd) == null ? void 0 : _a.animated) && (isAnimatedMaintainActive || previousPadding > nextPadding && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"));
    if (isMaintainExpected && !isAnimatedMaintainActive && !state.pendingMaintainScrollAtEnd) {
      state.scheduledWork.microtask(() => {
        if (!state.maintainingScrollAtEnd && !state.pendingMaintainScrollAtEnd) {
          set$(ctx, "alignItemsAtEndPadding", getAlignItemsAtEndPadding(ctx));
        }
      }, "alignItemsAtEndPaddingFallback");
    } else if (!isMaintainExpected) {
      set$(ctx, "alignItemsAtEndPadding", nextPadding);
    }
  }
}

// src/core/nativeScrollToStart.ts
function hasNativeScrollToStart(ctx) {
  return ctx.state.scheduledWork.has("nativeScrollToStart");
}
function cancelNativeScrollToStart(ctx) {
  ctx.state.scheduledWork.cancel("nativeScrollToStart");
}

// src/utils/requestAdjust.ts
function preservesOffsetTarget(ctx, source) {
  var _a, _b, _c, _d;
  const state = ctx.state;
  const target = state.scrollingTo;
  if (Platform.OS === "web") {
    if (hasNativeScrollToStart(ctx)) return true;
    if (source !== "data" && !target && !state.scrollRequest && !state.isDragging && !state.isMomentumScrolling && state.didFinishInitialScroll && peek$(ctx, "readyToRender") && ((_b = (_a = state.refScroller.current) == null ? void 0 : _a.isScrollInRange) == null ? void 0 : _b.call(_a)) !== false && ((_d = (_c = state.refScroller.current) == null ? void 0 : _c.getCurrentScrollOffset) == null ? void 0 : _d.call(_c)) === 0)
      return true;
  }
  return source === "item-size" && target && target.index === void 0 && !target.isScrollToEnd;
}
function requestAdjust(ctx, positionDiff, source) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const state = ctx.state;
  if (preservesOffsetTarget(ctx, source)) return;
  let scroll = state.scroll;
  let scrollCorrection = positionDiff;
  let modelCorrection = positionDiff;
  if (Math.abs(positionDiff) > 0.1 && Platform.OS === "web") {
    const observed = getObservedScrollOffset(ctx);
    const remainder = (_c = (_b = (_a = state.scrollAdjustHandler).getWebAdjustRemainder) == null ? void 0 : _b.call(_a, observed)) != null ? _c : 0;
    const max = (_e = (_d = state.refScroller.current) == null ? void 0 : _d.getMaxScrollOffset) == null ? void 0 : _e.call(_d);
    if (max !== void 0 && observed !== state.scroll && observed === Math.max(0, Math.min(state.scroll, max))) {
      scrollCorrection -= observed + remainder - state.scroll;
    }
    if (((_g = (_f = state.refScroller.current) == null ? void 0 : _f.isScrollInRange) == null ? void 0 : _g.call(_f)) !== false && observed !== state.lastNativeScroll) {
      scroll = observed + remainder;
      modelCorrection = scrollCorrection;
    }
  }
  if (Math.abs(positionDiff) > 0.1) {
    state.layoutAdjustmentEpoch = ((_h = state.layoutAdjustmentEpoch) != null ? _h : 0) + 1;
    const dataChanged = source === "data";
    const needsScrollWorkaround = Platform.OS === "android" && !IsNewArchitecture && dataChanged && state.scroll <= positionDiff;
    const doit = () => {
      if (preservesOffsetTarget(ctx, source)) return;
      if (needsScrollWorkaround) {
        ctx.doScrollTo({ horizontal: state.props.horizontal, isAdjustment: true, offset: state.scroll });
      } else {
        state.scrollAdjustHandler.requestAdjust(scrollCorrection);
      }
    };
    state.scroll = scroll + modelCorrection;
    if (state.userScrollContentSize !== void 0) {
      state.userScrollContentSize += positionDiff;
    }
    state.scrollForNextCalculateItemsInView = void 0;
    const readyToRender = peek$(ctx, "readyToRender");
    if (readyToRender) {
      doit();
      if (Platform.OS !== "web" && source !== "item-size") {
        const threshold = state.scroll - positionDiff / 2;
        if (!state.ignoreScrollFromMVCP) {
          state.ignoreScrollFromMVCP = {};
        }
        if (positionDiff > 0) {
          state.ignoreScrollFromMVCP.lt = threshold;
        } else {
          state.ignoreScrollFromMVCP.gt = threshold;
        }
        const delay = needsScrollWorkaround ? 250 : 100;
        state.scheduledWork.timeout(
          () => {
            var _a2;
            state.ignoreScrollFromMVCP = void 0;
            const shouldForceUpdate = state.ignoreScrollFromMVCPIgnored && state.scrollProcessingEnabled !== false;
            if (shouldForceUpdate) {
              state.ignoreScrollFromMVCPIgnored = false;
              state.scrollPending = state.scroll;
              (_a2 = state.reprocessCurrentScroll) == null ? void 0 : _a2.call(state);
            }
          },
          delay,
          "ignoreScrollFromMVCP"
        );
      }
    } else {
      if (!((_i = state.initialMountAdjusts) == null ? void 0 : _i.length)) {
        state.initialMountAdjusts = [];
        requestAnimationFrame(() => flushInitialMountAdjusts(state));
      }
      state.initialMountAdjusts.push(doit);
    }
  }
}
function flushInitialMountAdjusts(state) {
  const adjusts = state.initialMountAdjusts;
  while (adjusts == null ? void 0 : adjusts.length) {
    adjusts[0]();
    adjusts.shift();
  }
}

// src/core/finishMaintainScrollAtEnd.ts
function interruptMaintainScrollAtEnd(ctx) {
  var _a;
  const { state } = ctx;
  const maintaining = state.maintainingScrollAtEnd;
  state.endFollowInterrupted = true;
  set$(ctx, "isFollowingEnd", false);
  if (maintaining === "animated" || maintaining === "instant" || maintaining && ((_a = state.scrollingTo) == null ? void 0 : _a.isScrollToEnd)) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
  }
  if (maintaining || state.pendingMaintainScrollAtEnd) {
    finishMaintainScrollAtEnd(ctx);
  }
}
function armAppScrollRearm(ctx) {
  ctx.state.scheduledWork.timeout(
    () => rearmEndFollowIfSettled(ctx),
    USER_MOMENTUM_STALL_TIMEOUT_MS,
    "appScrollRearm"
  );
}
function rearmEndFollowIfSettled(ctx) {
  const { state } = ctx;
  if (state.endFollowInterrupted && (!state.visibleContentAnchor || state.visibleContentAnchor.sizeOnly) && !state.isDragging && state.userScrollContentSize === void 0 && !state.scheduledWork.has("appScrollRearm") && !state.scrollingTo && !state.scrollRequest && peek$(ctx, "isWithinMaintainScrollAtEndThreshold")) {
    state.endFollowInterrupted = false;
    if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
  }
}
function finishMaintainScrollAtEnd(ctx) {
  var _a, _b;
  const { state } = ctx;
  const currentPadding = peek$(ctx, "alignItemsAtEndPadding") || 0;
  const nextPadding = getAlignItemsAtEndPadding(ctx);
  state.maintainingScrollAtEnd = void 0;
  state.pendingMaintainScrollAtEnd = false;
  for (const key of (_a = state.pendingEndMeasurements) != null ? _a : []) {
    if (!state.containerItemKeys.has(key)) state.pendingEndMeasurements.delete(key);
  }
  if (currentPadding !== nextPadding) {
    set$(ctx, "alignItemsAtEndPadding", nextPadding);
    state.scrollForNextCalculateItemsInView = void 0;
    (_b = state.triggerCalculateItemsInView) == null ? void 0 : _b.call(state, { forceFullItemPositions: true });
    const nextScroll = clampScrollOffset(ctx, state.scroll + nextPadding - currentPadding);
    const nativeScroll = Platform.OS === "ios" ? clampScrollOffset(ctx, state.scroll) : state.scroll;
    state.scroll = nativeScroll;
    requestAdjust(ctx, nextScroll - nativeScroll);
  }
}

// src/utils/checkThreshold.ts
var HYSTERESIS_MULTIPLIER = 1.3;
function isOutsideThresholdHysteresis(distance, atThreshold, threshold) {
  const absDistance = Math.abs(distance);
  return !atThreshold && threshold > 0 && absDistance >= threshold * HYSTERESIS_MULTIPLIER || !atThreshold && threshold <= 0 && absDistance > 0;
}
function didThresholdDataChange(snapshot, context) {
  return !!snapshot && !snapshot.isRequestPending && (snapshot.dataLength !== context.dataLength || (snapshot.data !== context.data || snapshot.dataRevision !== context.dataRevision) && snapshot.contentSize !== context.contentSize);
}
var checkThreshold = (distance, atThreshold, threshold, wasReached, snapshot, context, onReached, setSnapshot, allowEmptyDataChange = false) => {
  const absDistance = Math.abs(distance);
  const within = (context.dataLength !== 0 || allowEmptyDataChange) && (atThreshold || threshold > 0 && absDistance <= threshold);
  const didScroll = (snapshot == null ? void 0 : snapshot.scroll) !== context.scroll;
  if (snapshot) snapshot.scroll = context.scroll;
  if (!within) {
    if ((context.dataLength === 0 || didScroll && isOutsideThresholdHysteresis(distance, atThreshold, threshold)) && (wasReached || snapshot)) {
      setSnapshot(void 0);
    }
    return false;
  }
  if ((!wasReached || didThresholdDataChange(snapshot, context)) && onReached(distance)) {
    return true;
  }
  return !!wasReached;
};

// src/utils/edgeReachedGate.ts
function getDistanceFromStart(ctx, offset = ctx.state.scroll) {
  return offset + getContentInsetTop(ctx);
}
function takeStartEdgeSeekAllowance(ctx) {
  var _a;
  const { state } = ctx;
  const offset = (_a = state.pendingStartEdgeSeek) == null ? void 0 : _a.observedOffset;
  if (state.scrollingTo) return;
  if (offset === void 0 || !(Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON)) return;
  state.pendingStartEdgeSeek = void 0;
  if (!state.pendingNativeMVCPAdjust && Math.abs(getDistanceFromStart(ctx)) <= EDGE_POSITION_EPSILON) {
    return "start";
  }
}
function resetSharedEdgeGateIfOutsideHysteresis(ctx) {
  const state = ctx.state;
  if (!state.edgeReachedGate || state.edgeReachedGateScroll === state.scroll) {
    return;
  }
  state.edgeReachedGateScroll = state.scroll;
  const contentSize = getContentSize(ctx);
  const endDistance = contentSize - state.scroll - state.scrollLength;
  const isContentLess = contentSize < state.scrollLength;
  const startThreshold = state.props.onStartReachedThreshold * state.scrollLength;
  const endThreshold = state.props.onEndReachedThreshold * state.scrollLength;
  const isOutsideStart = isOutsideThresholdHysteresis(getDistanceFromStart(ctx), false, startThreshold);
  const isOutsideEnd = isOutsideThresholdHysteresis(endDistance, isContentLess, endThreshold);
  if (isOutsideStart && isOutsideEnd) {
    state.edgeReachedGate = void 0;
  }
}
function canDispatchReachedEdge(ctx, edge, allowedEdge, allowGateCreatedInCurrentCheck) {
  var _a;
  const state = ctx.state;
  if (edge === "start" && (state.pendingStartEdgeSeek || ((_a = state.scrollRequest) == null ? void 0 : _a.waiting))) return false;
  return !state.edgeReachedGate || allowedEdge === edge || !!allowGateCreatedInCurrentCheck || didThresholdDataChange(
    edge === "start" ? state.startReachedSnapshot : state.endReachedSnapshot,
    getThresholdSnapshot(ctx)
  );
}
function markReachedEdge(ctx, edge) {
  const state = ctx.state;
  state.edgeReachedGate = "closed";
  state.edgeReachedGateScroll = state.scroll;
  const snapshotKey = edge === "start" ? "startReachedSnapshot" : "endReachedSnapshot";
  const snapshot = getThresholdSnapshot(ctx);
  snapshot.didRearmForData = didThresholdDataChange(state[snapshotKey], snapshot);
  state[snapshotKey] = snapshot;
}
function dispatchReachedEdge(ctx, edge, dispatch) {
  markReachedEdge(ctx, edge);
  const snapshot = ctx.state[edge === "start" ? "startReachedSnapshot" : "endReachedSnapshot"];
  snapshot.isRequestPending = true;
  let result;
  try {
    result = dispatch();
  } catch (error) {
    snapshot.isRequestPending = false;
    throw error;
  }
  if (typeof (result == null ? void 0 : result.then) === "function") {
    const settle = () => {
      snapshot.isRequestPending = false;
      if (!ctx.state.isUnmounted) {
        ctx.state.scheduledWork.frame(() => {
          var _a, _b;
          return (_b = (_a = ctx.state).reprocessCurrentScroll) == null ? void 0 : _b.call(_a);
        }, "reachedEdgeSettle");
      }
    };
    result.then(settle, settle);
  } else {
    snapshot.isRequestPending = false;
  }
}
function getThresholdSnapshot(ctx, contentSize = getContentSize(ctx)) {
  var _a;
  const { state } = ctx;
  const { dataSource } = state.props;
  return {
    contentSize,
    data: (_a = getLegacyData(state)) != null ? _a : dataSource,
    dataLength: getDataLength(state),
    dataRevision: dataSource == null ? void 0 : dataSource.getRevision(),
    scroll: state.scroll
  };
}
function prepareReachedEdgeForNextUserScroll(ctx) {
  if (ctx.state.edgeReachedGate) {
    ctx.state.edgeReachedGate = "prepared";
  }
}
function beginReachedEdgeUserScroll(ctx, scrollDelta) {
  var _a, _b;
  const state = ctx.state;
  const allowedEdge = scrollDelta < 0 ? "start" : "end";
  if (state.edgeReachedGate !== "prepared" && state.edgeReachedGate !== (allowedEdge === "start" ? "consumed-end" : "consumed-start")) {
    return void 0;
  }
  const snapshotKey = allowedEdge === "start" ? "startReachedSnapshot" : "endReachedSnapshot";
  const snapshot = state[snapshotKey];
  if ((snapshot == null ? void 0 : snapshot.didRearmForData) && snapshot.data === ((_a = getLegacyData(state)) != null ? _a : state.props.dataSource) && snapshot.dataRevision === ((_b = state.props.dataSource) == null ? void 0 : _b.getRevision())) {
    snapshot.didRearmForData = false;
    state.edgeReachedGate = state.edgeReachedGate === "prepared" ? `consumed-${allowedEdge}` : "closed";
    return void 0;
  }
  state[allowedEdge === "start" ? "isStartReached" : "isEndReached"] = false;
  state[snapshotKey] = void 0;
  return allowedEdge;
}

// src/utils/hasActiveInitialScroll.ts
function hasActiveInitialScroll(state) {
  return !!(state == null ? void 0 : state.initialScroll) && !state.didFinishInitialScroll;
}

// src/utils/checkAtBottom.ts
function checkAtBottom(ctx, allowedEdge, allowGateCreatedInCurrentCheck) {
  var _a, _b;
  const state = ctx.state;
  if (!state) {
    return;
  }
  const {
    queuedInitialLayout,
    scrollLength,
    scroll,
    maintainingScrollAtEnd,
    props: { maintainScrollAtEndThreshold, onEndReachedThreshold }
  } = state;
  const dataLength = getDataLength(state);
  const contentSize = getContentSize(ctx);
  const distanceFromEnd = contentSize - scroll - scrollLength;
  const allowEmptyDataChange = dataLength === 0 && !!((_a = state.endReachedSnapshot) == null ? void 0 : _a.dataLength) && contentSize - (peek$(ctx, "alignItemsAtEndPadding") || 0) > ((_b = state.pendingTotalSize) != null ? _b : state.totalSize);
  resetSharedEdgeGateIfOutsideHysteresis(ctx);
  if (dataLength === 0 && scrollLength > 0 && contentSize <= scrollLength && !allowEmptyDataChange) {
    set$(ctx, "isAtEnd", true);
    set$(ctx, "isNearEnd", true);
    set$(ctx, "isWithinMaintainScrollAtEndThreshold", true);
    return;
  }
  if (contentSize > 0 && queuedInitialLayout) {
    const isContentLess = contentSize < scrollLength;
    const isAtEnd = isContentLess || distanceFromEnd <= EDGE_POSITION_EPSILON;
    const deferEndExit = !isAtEnd && state.measuringContainersInLayout && (maintainingScrollAtEnd === "pending-instant" || maintainingScrollAtEnd === "pending-animated") && !state.endFollowInterrupted && peek$(ctx, "isAtEnd");
    if (!deferEndExit) set$(ctx, "isAtEnd", isAtEnd);
    set$(ctx, "isNearEnd", isContentLess || distanceFromEnd <= onEndReachedThreshold * scrollLength);
    set$(
      ctx,
      "isWithinMaintainScrollAtEndThreshold",
      isContentLess || // A zero threshold still includes fractional offsets considered
      // at the end; otherwise following can stop after rounding/layout.
      distanceFromEnd <= Math.max(EDGE_POSITION_EPSILON, maintainScrollAtEndThreshold * scrollLength) || state.pendingMaintainScrollAtEnd || !!maintainingScrollAtEnd || !!peek$(ctx, "isFollowingEnd")
    );
    const shouldSkipThresholdChecks = hasActiveInitialScroll(state) || maintainingScrollAtEnd;
    if (!shouldSkipThresholdChecks) {
      state.isEndReached = checkThreshold(
        distanceFromEnd,
        isContentLess,
        onEndReachedThreshold * scrollLength,
        state.isEndReached,
        state.endReachedSnapshot,
        getThresholdSnapshot(ctx, contentSize),
        (distance) => {
          if (state.props.onEndReached && canDispatchReachedEdge(ctx, "end", allowedEdge, allowGateCreatedInCurrentCheck)) {
            dispatchReachedEdge(ctx, "end", () => state.props.onEndReached({ distanceFromEnd: distance }));
            return true;
          }
          return false;
        },
        (snapshot) => {
          state.endReachedSnapshot = snapshot;
        },
        allowEmptyDataChange
      );
    }
  }
}

// src/utils/checkAtTop.ts
function checkAtTop(ctx, allowedEdge, allowGateCreatedInCurrentCheck) {
  const state = ctx == null ? void 0 : ctx.state;
  if (!state) {
    return;
  }
  const {
    props: { onStartReachedThreshold },
    scrollLength
  } = state;
  const threshold = onStartReachedThreshold * scrollLength;
  const distanceFromStart = getDistanceFromStart(ctx);
  resetSharedEdgeGateIfOutsideHysteresis(ctx);
  set$(ctx, "isAtStart", distanceFromStart <= EDGE_POSITION_EPSILON);
  set$(ctx, "isNearStart", distanceFromStart <= threshold);
  const shouldSkipThresholdChecks = !state.queuedInitialLayout || hasActiveInitialScroll(state) || !!state.scrollingTo;
  if (!shouldSkipThresholdChecks) {
    state.isStartReached = checkThreshold(
      distanceFromStart,
      false,
      threshold,
      state.isStartReached,
      state.startReachedSnapshot,
      getThresholdSnapshot(ctx),
      (distance) => {
        if (state.props.onStartReached && canDispatchReachedEdge(ctx, "start", allowedEdge, allowGateCreatedInCurrentCheck)) {
          dispatchReachedEdge(
            ctx,
            "start",
            () => state.props.onStartReached({ distanceFromStart: distance })
          );
          return true;
        }
        return false;
      },
      (snapshot) => {
        state.startReachedSnapshot = snapshot;
      }
    );
  }
}

// src/utils/checkThresholds.ts
function isSettledAwayFromEdges(ctx) {
  var _a;
  const { state } = ctx;
  const { props, scrollLength } = state;
  if (!state.queuedInitialLayout || getDataLength(state) === 0 || state.edgeReachedGate || state.isEndReached || state.isStartReached || state.endReachedSnapshot || state.startReachedSnapshot || state.maintainingScrollAtEnd || state.pendingMaintainScrollAtEnd || peek$(ctx, "isFollowingEnd") || peek$(ctx, "isAtEnd") || peek$(ctx, "isNearEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold") || peek$(ctx, "isAtStart") || peek$(ctx, "isNearStart")) {
    return false;
  }
  const contentSize = getContentSize(ctx);
  const endThreshold = Math.max(props.onEndReachedThreshold, (_a = props.maintainScrollAtEndThreshold) != null ? _a : 0);
  return contentSize >= scrollLength && getDistanceFromStart(ctx) > Math.max(EDGE_POSITION_EPSILON, props.onStartReachedThreshold * scrollLength) && contentSize - state.scroll - scrollLength > Math.max(EDGE_POSITION_EPSILON, endThreshold * scrollLength);
}
function checkThresholds(ctx, allowedEdge) {
  if (isSettledAwayFromEdges(ctx)) return;
  const allowGateCreatedInCurrentCheck = !ctx.state.edgeReachedGate;
  checkAtBottom(ctx, allowedEdge, allowGateCreatedInCurrentCheck);
  checkAtTop(ctx, allowedEdge, allowGateCreatedInCurrentCheck);
  rearmEndFollowIfSettled(ctx);
}

// src/core/recalculateSettledScroll.ts
function recalculateSettledScroll(ctx) {
  var _a, _b;
  const state = ctx.state;
  if ((_a = state.props) == null ? void 0 : _a.data) {
    (_b = state.triggerCalculateItemsInView) == null ? void 0 : _b.call(state, { forceFullItemPositions: true });
  }
  checkThresholds(ctx, takeStartEdgeSeekAllowance(ctx));
}

// src/core/adaptiveRender.ts
var DEFAULT_ADAPTIVE_RENDER_ENTER_VELOCITY = 3;
var DEFAULT_ADAPTIVE_RENDER_EXIT_VELOCITY = 1;
var DEFAULT_ADAPTIVE_RENDER_EXIT_DELAY = 250;
var DEFAULT_WEB_ADAPTIVE_RENDER_ENTER_VELOCITY = 6;
var DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_VELOCITY = 3;
var DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_DELAY = 250;
function clearAdaptiveRenderExitTimeout(ctx) {
  ctx.state.scheduledWork.cancel("adaptiveRender");
}
function scheduleAdaptiveRenderExit(ctx, exitDelay) {
  const state = ctx.state;
  clearAdaptiveRenderExitTimeout(ctx);
  if (exitDelay <= 0) {
    setAdaptiveRender(ctx, "normal", "scroll");
  } else {
    state.scheduledWork.timeout(() => setAdaptiveRender(ctx, "normal", "scroll"), exitDelay, "adaptiveRender");
  }
}
function setAdaptiveRender(ctx, mode, reason) {
  var _a, _b;
  const previousMode = peek$(ctx, "adaptiveRender");
  if (previousMode !== mode) {
    set$(ctx, "adaptiveRender", mode);
    (_b = (_a = ctx.state.props.adaptiveRender) == null ? void 0 : _a.onChange) == null ? void 0 : _b.call(_a, mode, reason);
  }
}
function resetAdaptiveRender(ctx) {
  var _a, _b;
  clearAdaptiveRenderExitTimeout(ctx);
  const mode = (_b = (_a = ctx.state.props.adaptiveRender) == null ? void 0 : _a.initialMode) != null ? _b : "normal";
  if (peek$(ctx, "adaptiveRender") !== mode) {
    setAdaptiveRender(ctx, mode, "initial");
  }
}
function updateAdaptiveRender(ctx, scrollVelocity, options) {
  var _a, _b, _c;
  const state = ctx.state;
  const adaptiveRender = state.props.adaptiveRender;
  if (!adaptiveRender || !peek$(ctx, "readyToRender")) {
    return;
  }
  const currentMode = peek$(ctx, "adaptiveRender");
  const isWeb = Platform.OS === "web";
  const enterVelocity = (_a = adaptiveRender.enterVelocity) != null ? _a : isWeb ? DEFAULT_WEB_ADAPTIVE_RENDER_ENTER_VELOCITY : DEFAULT_ADAPTIVE_RENDER_ENTER_VELOCITY;
  const exitVelocity = (_b = adaptiveRender.exitVelocity) != null ? _b : isWeb ? DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_VELOCITY : DEFAULT_ADAPTIVE_RENDER_EXIT_VELOCITY;
  const exitDelay = (_c = adaptiveRender.exitDelay) != null ? _c : isWeb ? DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_DELAY : DEFAULT_ADAPTIVE_RENDER_EXIT_DELAY;
  const threshold = currentMode === "light" ? exitVelocity : enterVelocity;
  const nextMode = (options == null ? void 0 : options.forceLight) || Math.abs(scrollVelocity) > threshold ? "light" : "normal";
  const previousMode = state.scheduledWork.has("adaptiveRender") ? "normal" : currentMode;
  if (nextMode !== previousMode && (nextMode === "light" || currentMode === "light")) {
    if (nextMode === "light") {
      setAdaptiveRender(ctx, "light", "scroll");
    }
    scheduleAdaptiveRenderExit(ctx, exitDelay);
  }
}

// src/utils/containerPool.ts
var MIN_INITIAL_CONTAINER_POOL_SIZE = 32;
var MAX_INITIAL_SPARE_CONTAINERS = 64;
var AUTOMATIC_INITIAL_POOL_MULTIPLIER = 3;
function getInitialContainerPoolSize(dataLength, numContainers) {
  if (dataLength <= 0 || numContainers <= 0) {
    return 0;
  }
  const ratioPoolSize = Math.ceil(numContainers * AUTOMATIC_INITIAL_POOL_MULTIPLIER);
  const cappedSparePoolSize = numContainers + MAX_INITIAL_SPARE_CONTAINERS;
  const targetPoolSize = Math.max(
    numContainers,
    Math.min(ratioPoolSize, cappedSparePoolSize),
    Math.min(dataLength, MIN_INITIAL_CONTAINER_POOL_SIZE)
  );
  const maxUsefulPoolSize = Math.max(dataLength, numContainers);
  return Math.min(maxUsefulPoolSize, targetPoolSize);
}
function getExpandedContainerPoolSize(dataLength, numContainers) {
  if (dataLength <= 0 || numContainers <= 0) {
    return 0;
  }
  return Math.min(Math.max(dataLength, numContainers), Math.max(numContainers, Math.ceil(numContainers * 1.5)));
}

// src/utils/getEffectiveDrawDistance.ts
var INITIAL_DRAW_DISTANCE = 50;
var FULL_DRAW_DISTANCE_PREWARM_DELAY = 100;
var DRAW_DISTANCE_STEP_DELAY = 16;
function getEffectiveDrawDistance(ctx, mode) {
  var _a, _b;
  const drawDistance = ctx.state.props.drawDistance;
  const initialScroll = ctx.state.initialScroll;
  const needsFullInitialDrawDistance = initialScroll !== void 0 && ((_a = initialScroll.viewPosition) != null ? _a : 0) > 0;
  const shouldCapDrawDistance = mode === "visible-first" || !needsFullInitialDrawDistance && !peek$(ctx, "readyToRender");
  if (shouldCapDrawDistance) {
    return Math.min(drawDistance, INITIAL_DRAW_DISTANCE);
  }
  return needsFullInitialDrawDistance ? drawDistance : Math.min(drawDistance, (_b = ctx.state.drawDistanceLimit) != null ? _b : drawDistance);
}
function isSparePoolPending(state) {
  return !state.didFullDrawDistancePrewarm && state.props.drawDistance > INITIAL_DRAW_DISTANCE;
}
function scheduleFullDrawDistancePrewarm(ctx) {
  const { state } = ctx;
  if (state.props.drawDistance <= INITIAL_DRAW_DISTANCE || state.scheduledWork.has("fullDrawDistancePrewarm")) {
    return;
  }
  const widen = () => {
    var _a, _b, _c;
    if (state.props.hasExternalScroll && !hasActiveInitialScroll(state) && !state.scrollingTo && !state.pendingNativeMVCPAdjust) {
      const offset = (_b = (_a = state.refScroller.current) == null ? void 0 : _a.getRawScrollOffset) == null ? void 0 : _b.call(_a);
      if (offset !== void 0) {
        state.scroll = state.scrollPending = state.props.horizontal ? toLogicalHorizontalOffset(state, offset, state.totalSize) : offset;
      }
    }
    if (isSparePoolPending(state)) {
      const pooled = getInitialContainerPoolSize(getDataLength(state), peek$(ctx, "numContainers"));
      if (pooled > peek$(ctx, "numContainersPooled")) {
        set$(ctx, "numContainersPooled", pooled);
      }
    }
    state.didFullDrawDistancePrewarm = peek$(ctx, "readyToRender");
    if (state.drawDistanceLimit !== void 0) {
      state.drawDistanceLimit += Math.max(1, state.scrollLength / 2);
      if (state.drawDistanceLimit >= state.props.drawDistance) {
        state.drawDistanceLimit = void 0;
      } else {
        state.scheduledWork.timeout(widen, DRAW_DISTANCE_STEP_DELAY, "fullDrawDistancePrewarm");
      }
    }
    (_c = state.triggerCalculateItemsInView) == null ? void 0 : _c.call(state);
  };
  state.scheduledWork.timeout(widen, FULL_DRAW_DISTANCE_PREWARM_DELAY, "fullDrawDistancePrewarm");
}

// src/utils/setInitialRenderState.ts
function resetInitialRenderState(ctx, {
  resetLayout,
  resetInitialScroll
}) {
  const { state } = ctx;
  if (resetLayout) {
    state.didContainersLayout = false;
    state.queuedInitialLayout = false;
    state.scrollBufferDirection = void 0;
    state.scrollHistory.length = 0;
    state.scheduledWork.cancel("renderRangeProjection");
    state.edgeReachedGate = void 0;
    state.isStartReached = null;
    state.isEndReached = null;
    state.startReachedSnapshot = void 0;
    state.endReachedSnapshot = void 0;
  }
  if (resetInitialScroll) {
    state.didFinishInitialScroll = false;
  }
  state.didFullDrawDistancePrewarm = false;
  set$(ctx, "readyToRender", false);
  resetAdaptiveRender(ctx);
}
function setInitialRenderState(ctx, {
  didLayout,
  didInitialScroll
}) {
  const { state } = ctx;
  const {
    loadStartTime,
    props: { onLoad, onReady }
  } = state;
  if (didLayout) {
    state.didContainersLayout = true;
  }
  if (didInitialScroll) {
    state.didFinishInitialScroll = true;
  }
  const isReadyToRender = Boolean(state.didContainersLayout && state.didFinishInitialScroll);
  if (isReadyToRender && !peek$(ctx, "readyToRender")) {
    flushInitialMountAdjusts(state);
    set$(ctx, "readyToRender", true);
    setAdaptiveRender(ctx, "normal", "ready");
    if (state.props.drawDistance > INITIAL_DRAW_DISTANCE) {
      state.drawDistanceLimit = INITIAL_DRAW_DISTANCE;
      scheduleFullDrawDistancePrewarm(ctx);
    }
    if (!state.didLoad) {
      state.didLoad = true;
      if (onLoad) {
        onLoad({ elapsedTimeInMs: Date.now() - loadStartTime });
      }
    }
    onReady == null ? void 0 : onReady();
  }
}

// src/core/finishInitialScroll.ts
function syncInitialScrollOffset(state, offset) {
  state.scroll = offset;
  state.scrollPending = offset;
}
function clearInitialScrollAnchor(state) {
  state.scheduledWork.cancel("preservedInitialScroll");
  state.scheduledWork.cancel("initialScrollAlignment");
  state.initialScrollAnchor = void 0;
}
function preserveInitialScrollAnchor(state, target) {
  var _a;
  const { bootstrap: _, completion: __, previousDataLength: ___, ...anchor } = target;
  state.initialScrollAnchor = { ...anchor, contentOffset: (_a = state.scrollPending) != null ? _a : state.scroll };
  state.scheduledWork.timeout(() => clearInitialScrollAnchor(state), 2e3, "preservedInitialScroll");
}
function clearPreservedInitialScrollTarget(state) {
  state.scheduledWork.cancel("initialScrollCompletion");
  clearInitialScrollAnchor(state);
  state.initialScroll = void 0;
}
function supersedeInitialScroll(ctx) {
  var _a, _b;
  const state = ctx.state;
  if (state.initialScroll || state.initialScrollAnchor || ((_a = state.scrollingTo) == null ? void 0 : _a.isInitialScroll)) {
    state.scheduledWork.cancel("initialScrollFrame");
    state.scheduledWork.cancel("initialScrollLayout");
    if ((_b = state.scrollingTo) == null ? void 0 : _b.isInitialScroll) {
      releaseScrollTarget(state);
    }
    initialScrollCompletion.resetFlags(state);
    if (state.initialScroll) state.initialScroll.bootstrap = void 0;
    finishInitialScroll(ctx);
  }
}
function finishInitialScroll(ctx, options) {
  var _a;
  const state = ctx.state;
  const freshDataTransitionEpoch = state.freshDataTransitionEpoch;
  const target = state.initialScroll;
  state.scheduledWork.cancel("initialScrollCompletion");
  if ((options == null ? void 0 : options.resolvedOffset) !== void 0) {
    syncInitialScrollOffset(state, options.resolvedOffset);
  } else if ((options == null ? void 0 : options.syncObservedOffset) && ((_a = state.initialScroll) == null ? void 0 : _a.kind) === "offset") {
    const observedOffset = getObservedScrollOffset(ctx);
    if (Number.isFinite(observedOffset)) {
      syncInitialScrollOffset(state, observedOffset);
    }
  }
  const complete = () => {
    var _a2, _b, _c, _d, _e;
    if (state.isUnmounted) {
      return;
    }
    if (freshDataTransitionEpoch !== state.freshDataTransitionEpoch) {
      (_a2 = options == null ? void 0 : options.onFinished) == null ? void 0 : _a2.call(options);
      return;
    }
    if (state.initialScroll !== target) return;
    const shouldReleaseDeferredPublicOnScroll = Platform.OS === "web" && !!state.initialScroll && state.initialScroll.kind !== "offset";
    if (isEndOfContentTarget(state.initialScroll, getDataLength(state)) && state.props.maintainScrollAtEnd && !state.endFollowInterrupted) {
      set$(ctx, "isFollowingEnd", true);
    }
    const finalScrollOffset = (_d = (_c = (_b = options == null ? void 0 : options.resolvedOffset) != null ? _b : state.scrollPending) != null ? _c : state.scroll) != null ? _d : 0;
    initialScrollWatchdog.clear(state);
    if ((options == null ? void 0 : options.preserveTarget) && state.initialScroll && getDataLength(state) === 0) {
      state.initialScroll.bootstrap = void 0;
    } else {
      const preserved = (options == null ? void 0 : options.preserveTarget) ? state.initialScroll : void 0;
      clearPreservedInitialScrollTarget(state);
      if (preserved) preserveInitialScrollAnchor(state, preserved);
    }
    if (options == null ? void 0 : options.recalculateItems) {
      recalculateSettledScroll(ctx);
    }
    setInitialRenderState(ctx, { didInitialScroll: true });
    if (shouldReleaseDeferredPublicOnScroll) {
      releaseDeferredPublicOnScroll(ctx, finalScrollOffset);
    }
    (_e = options == null ? void 0 : options.onFinished) == null ? void 0 : _e.call(options);
  };
  if (options == null ? void 0 : options.waitForCompletionFrame) {
    state.scheduledWork.frame(complete, "initialScrollCompletion");
    return;
  }
  complete();
}

// src/core/PrefixLayoutStore.ts
var PIECE_UNKNOWN = 0;
var PIECE_KNOWN = 1;
var SIZE_CACHED = 1;
var SIZE_MEASURED = 2;
var KNOWN_BLOCK_CAPACITY = 128;
var nextNodeId = 1;
var SparseSequenceLayoutStore = class {
  constructor(length, estimatedSize) {
    this.offsetVersion = 0;
    this.lengthValue = normalizeLength(length);
    this.estimatedSize = normalizeSize(estimatedSize);
    this.root = createUnknownNode(this.lengthValue);
  }
  get length() {
    return this.lengthValue;
  }
  findIndexAtOffset(offset) {
    let index;
    if (this.length > 0 && !Number.isNaN(offset)) {
      let node = this.root;
      let logicalIndex = 0;
      let prefixSize = 0;
      while (node) {
        const leftSize = getEffectiveSize(node.left, this.estimatedSize);
        const leftEnd = prefixSize + leftSize;
        if (!isLessThanOrEqualOffset(leftEnd, offset)) {
          if (node.left) {
            node = node.left;
          } else {
            index = logicalIndex;
            break;
          }
        } else {
          prefixSize = leftEnd;
          logicalIndex += getLogicalCount(node.left);
          const pieceSize = getPieceEffectiveSize(node.piece, this.estimatedSize);
          const pieceEnd = prefixSize + pieceSize;
          if (!isLessThanOrEqualOffset(pieceEnd, offset)) {
            index = logicalIndex + findIndexInPiece(node.piece, prefixSize, offset, this.estimatedSize);
            break;
          }
          prefixSize = pieceEnd;
          logicalIndex += node.piece.count;
          node = node.right;
        }
      }
    }
    return index;
  }
  findIndexRangeAtOffsets(startOffset, endOffset) {
    var _a, _b;
    let range;
    if (this.length > 0) {
      const start = (_a = this.findIndexAtOffset(startOffset)) != null ? _a : this.length - 1;
      const end = (_b = this.findIndexAtOffset(endOffset)) != null ? _b : this.length - 1;
      range = { end: Math.max(start, end), start };
    }
    return range;
  }
  findFirstUnmeasuredIndex(fromIndex = 0) {
    return findFirstUnresolvedIndex(this.root, 0, fromIndex, true);
  }
  findFirstUnknownIndex(fromIndex = 0) {
    return findFirstUnresolvedIndex(this.root, 0, fromIndex, false);
  }
  clearKnownSizes() {
    this.offsetVersion++;
    this.root = createUnknownNode(this.length);
  }
  clearKnownSize(index) {
    this.assertIndex(index);
    const located = findPieceAtIndex(this.root, index);
    const piece = located == null ? void 0 : located.node.piece;
    const knownSize = located && (piece == null ? void 0 : piece.type) === PIECE_KNOWN ? piece.sizes[located.offset] : void 0;
    const didChange = knownSize !== void 0 && knownSize !== this.estimatedSize;
    if (knownSize !== void 0) {
      const [before, fromIndex] = splitTree(this.root, index);
      const [, after] = splitTree(fromIndex, 1);
      this.root = joinTrees(joinTrees(before, createUnknownNode(1)), after);
    }
    if (didChange) this.offsetVersion++;
    return didChange;
  }
  setEstimatedSize(estimatedSize) {
    const size = normalizeSize(estimatedSize);
    if (size !== this.estimatedSize) this.offsetVersion++;
    this.estimatedSize = size;
  }
  getEstimatedSize() {
    return this.estimatedSize;
  }
  getMeasuredAverageSize() {
    const measuredCount = this.getMeasuredCount();
    return measuredCount > 0 ? getMeasuredSizeTotal(this.root) / measuredCount : void 0;
  }
  getPositiveMeasuredAverageSize() {
    const count = getPositiveMeasuredCount(this.root);
    return count > 0 ? getMeasuredSizeTotal(this.root) / count : void 0;
  }
  getMeasuredCount() {
    return getMeasuredCount(this.root);
  }
  hasIndex(index) {
    return index !== void 0 && Number.isInteger(index) && index >= 0 && index < this.length;
  }
  getOffset(index) {
    this.assertIndex(index);
    let node = this.root;
    let remaining = index;
    let offset = 0;
    while (node) {
      const leftCount = getLogicalCount(node.left);
      if (remaining < leftCount) {
        node = node.left;
      } else {
        offset += getEffectiveSize(node.left, this.estimatedSize);
        remaining -= leftCount;
        if (remaining < node.piece.count) {
          offset += getPiecePrefixSize(node.piece, remaining, this.estimatedSize);
          break;
        }
        offset += getPieceEffectiveSize(node.piece, this.estimatedSize);
        remaining -= node.piece.count;
        node = node.right;
      }
    }
    return offset;
  }
  getSize(index) {
    this.assertIndex(index);
    const located = findPieceAtIndex(this.root, index);
    return (located == null ? void 0 : located.node.piece.type) === PIECE_KNOWN ? located.node.piece.sizes[located.offset] : this.estimatedSize;
  }
  getTotalSize() {
    return getEffectiveSize(this.root, this.estimatedSize);
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    if (start <= end) {
      let prefix = maxOffset === void 0 ? this.getOffset(start) : 0;
      const visit = (node, baseIndex) => {
        if (!node) return false;
        const pieceStart = baseIndex + getLogicalCount(node.left);
        const pieceEnd = pieceStart + node.piece.count;
        if (start < pieceStart && visit(node.left, baseIndex)) return true;
        const first = Math.max(start, pieceStart);
        const last = Math.min(end, pieceEnd - 1);
        let pieceOffset = 0;
        if (maxOffset !== void 0 && first <= last) {
          pieceOffset = this.getOffset(pieceStart);
          prefix = getPiecePrefixSize(node.piece, first - pieceStart, this.estimatedSize);
        }
        for (let index = first; index <= last; index++) {
          const offset = pieceOffset + prefix;
          if (maxOffset !== void 0 && offset > maxOffset) return true;
          const size = node.piece.type === PIECE_KNOWN ? node.piece.sizes[index - pieceStart] : this.estimatedSize;
          callback(index, offset, size);
          prefix = maxOffset !== void 0 && node.piece.type === PIECE_UNKNOWN ? (index - pieceStart + 1) * this.estimatedSize : prefix + size;
        }
        return end >= pieceEnd && visit(node.right, pieceEnd);
      };
      visit(this.root, 0);
    }
  }
  replaceKnownSizeEntries(entries, estimatedSize = this.estimatedSize) {
    const normalizedEstimate = normalizeSize(estimatedSize);
    const byIndex = /* @__PURE__ */ new Map();
    for (const entry of entries) {
      this.assertIndex(entry.index);
      normalizeSize(entry.size);
      const existing = byIndex.get(entry.index);
      if (entry.type === "measured") {
        byIndex.set(entry.index, { kind: SIZE_MEASURED, size: entry.size });
      } else if ((existing == null ? void 0 : existing.kind) !== SIZE_MEASURED) {
        byIndex.set(entry.index, { kind: SIZE_CACHED, size: entry.size });
      }
    }
    const sortedEntries = Array.from(byIndex, ([index, entry]) => ({ index, ...entry })).sort(
      (first, second) => first.index - second.index
    );
    let root;
    let cursor = 0;
    let entryIndex = 0;
    while (entryIndex < sortedEntries.length) {
      const first = sortedEntries[entryIndex];
      if (first.index > cursor) {
        root = joinTrees(root, createUnknownNode(first.index - cursor));
        cursor = first.index;
      }
      const blockEntries = [];
      while (entryIndex < sortedEntries.length && sortedEntries[entryIndex].index === cursor && blockEntries.length < KNOWN_BLOCK_CAPACITY) {
        const entry = sortedEntries[entryIndex];
        blockEntries.push(entry);
        cursor++;
        entryIndex++;
      }
      root = joinTrees(root, createKnownNodeFromEntries(blockEntries));
    }
    if (cursor < this.length) {
      root = joinTrees(root, createUnknownNode(this.length - cursor));
    }
    this.estimatedSize = normalizedEstimate;
    this.root = root;
    this.offsetVersion++;
  }
  invalidateRange(index, count) {
    assertMutationRange(this.length, index, count, "invalidateRange");
    if (count > 0) {
      const [before, fromIndex] = splitTree(this.root, index);
      const [, after] = splitTree(fromIndex, count);
      this.root = joinTrees(joinTrees(before, createUnknownNode(count)), after);
      this.offsetVersion++;
    }
  }
  move(from, to, count) {
    assertMoveRange(this.length, from, to, count);
    if (count > 0 && from !== to) {
      const [before, fromIndex] = splitTree(this.root, from);
      const [moved, after] = splitTree(fromIndex, count);
      const withoutMoved = joinTrees(before, after);
      const [atDestination, afterDestination] = splitTree(withoutMoved, to);
      this.root = joinTrees(joinTrees(atDestination, moved), afterDestination);
      this.offsetVersion++;
    }
  }
  resize(length) {
    const normalizedLength = normalizeLength(length);
    if (normalizedLength > this.length) {
      this.splice(this.length, 0, normalizedLength - this.length);
    } else if (normalizedLength < this.length) {
      this.splice(normalizedLength, this.length - normalizedLength, 0);
    }
  }
  splice(index, deleteCount, insertCount) {
    assertMutationRange(this.length, index, deleteCount, "splice");
    normalizeLength(insertCount);
    if (deleteCount > 0 || insertCount > 0) {
      const [before, fromIndex] = splitTree(this.root, index);
      const [, after] = splitTree(fromIndex, deleteCount);
      this.lengthValue += insertCount - deleteCount;
      this.root = joinTrees(joinTrees(before, createUnknownNode(insertCount)), after);
      this.offsetVersion++;
    }
  }
  setCachedSize(index, size) {
    return this.setKnownSize(index, size, SIZE_CACHED);
  }
  setMeasuredSize(index, size) {
    return this.setKnownSize(index, size, SIZE_MEASURED);
  }
  setKnownSize(index, size, kind) {
    this.assertIndex(index);
    const normalizedSize = normalizeSize(size);
    const located = findPieceAtIndexWithPath(this.root, index);
    const existingPiece = located == null ? void 0 : located.node.piece;
    const previousSize = located && (existingPiece == null ? void 0 : existingPiece.type) === PIECE_KNOWN ? existingPiece.sizes[located.offset] : this.estimatedSize;
    const didChange = previousSize !== normalizedSize;
    if (located && (existingPiece == null ? void 0 : existingPiece.type) === PIECE_KNOWN) {
      const wasMeasured = existingPiece.kinds[located.offset] === SIZE_MEASURED;
      if (didChange || existingPiece.kinds[located.offset] !== kind) {
        const previousMeasuredSize = wasMeasured ? previousSize : 0;
        existingPiece.sizes[located.offset] = normalizedSize;
        existingPiece.kinds[located.offset] = kind;
        existingPiece.knownSizeTotal += normalizedSize - previousSize;
        existingPiece.measuredCount += Number(kind === SIZE_MEASURED) - Number(wasMeasured);
        const measuredSize = kind === SIZE_MEASURED ? normalizedSize : 0;
        existingPiece.measuredSizeTotal += measuredSize - previousMeasuredSize;
        existingPiece.positiveMeasuredCount += Number(measuredSize > 0) - Number(previousMeasuredSize > 0);
        updatePath(located.path);
      }
    } else if (!this.tryAppendKnownToPreviousBlock(index, normalizedSize, kind, located)) {
      const [before, fromIndex] = splitTree(this.root, index);
      const [, after] = splitTree(fromIndex, 1);
      const known = createKnownNodeFromEntries([{ kind, size: normalizedSize }]);
      this.root = joinTrees(joinTrees(before, known), after);
    }
    if (didChange) this.offsetVersion++;
    return didChange;
  }
  assertIndex(index) {
    if (!this.hasIndex(index)) {
      throw new RangeError(`PrefixLayoutStore index ${index} is out of bounds for length ${this.length}`);
    }
  }
  tryAppendKnownToPreviousBlock(index, size, kind, current) {
    let didAppend = false;
    const currentPiece = current == null ? void 0 : current.node.piece;
    if (index > 0 && (current == null ? void 0 : current.offset) === 0 && (currentPiece == null ? void 0 : currentPiece.type) === PIECE_UNKNOWN && currentPiece.count > 1) {
      const previous = findPieceAtIndexWithPath(this.root, index - 1);
      const previousPiece = previous == null ? void 0 : previous.node.piece;
      if (previous && (previousPiece == null ? void 0 : previousPiece.type) === PIECE_KNOWN && previous.offset === previousPiece.count - 1 && previousPiece.count < KNOWN_BLOCK_CAPACITY) {
        ensureKnownPieceCapacity(previousPiece, previousPiece.count + 1);
        previousPiece.sizes[previousPiece.count] = size;
        previousPiece.kinds[previousPiece.count] = kind;
        previousPiece.count++;
        previousPiece.knownSizeTotal += size;
        if (kind === SIZE_MEASURED) {
          previousPiece.measuredCount++;
          previousPiece.positiveMeasuredCount += Number(size > 0);
          previousPiece.measuredSizeTotal += size;
        }
        currentPiece.count--;
        updatePath(previous.path);
        updatePath(current.path);
        didAppend = true;
      }
    }
    return didAppend;
  }
};
function findFirstUnresolvedIndex(node, index, fromIndex, includeCached) {
  if (!node || index + node.logicalCount <= fromIndex || (includeCached ? node.measuredCount : node.knownCount) === node.logicalCount) {
    return void 0;
  }
  const left = findFirstUnresolvedIndex(node.left, index, fromIndex, includeCached);
  if (left !== void 0) return left;
  index += getLogicalCount(node.left);
  const piece = node.piece;
  if (index + piece.count > fromIndex) {
    if (piece.type === PIECE_UNKNOWN) return Math.max(index, fromIndex);
    if (includeCached && piece.measuredCount < piece.count) {
      for (let offset = Math.max(0, fromIndex - index); offset < piece.count; offset++) {
        if (piece.kinds[offset] !== SIZE_MEASURED) return index + offset;
      }
    }
  }
  return findFirstUnresolvedIndex(node.right, index + piece.count, fromIndex, includeCached);
}
function createUnknownNode(count) {
  return count > 0 ? createNode({ count, type: PIECE_UNKNOWN }) : void 0;
}
function createKnownNodeFromEntries(entries) {
  let node;
  if (entries.length > 0) {
    const sizes = new Float64Array(entries.length);
    const kinds = new Uint8Array(entries.length);
    for (let index = 0; index < entries.length; index++) {
      sizes[index] = entries[index].size;
      kinds[index] = entries[index].kind;
    }
    node = createNode(createKnownPiece(sizes, kinds, entries.length));
  }
  return node;
}
function createNode(piece) {
  return updateNode({
    knownCount: 0,
    knownSizeTotal: 0,
    logicalCount: 0,
    measuredCount: 0,
    measuredSizeTotal: 0,
    piece,
    positiveMeasuredCount: 0,
    priority: getNodePriority(nextNodeId++)
  });
}
function updateNode(node) {
  var _a, _b, _c, _d, _e;
  const knownPiece = node.piece.type === PIECE_KNOWN ? node.piece : void 0;
  node.logicalCount = getLogicalCount(node.left) + node.piece.count + getLogicalCount(node.right);
  node.knownCount = getKnownCount(node.left) + ((_a = knownPiece == null ? void 0 : knownPiece.count) != null ? _a : 0) + getKnownCount(node.right);
  node.knownSizeTotal = getKnownSizeTotal(node.left) + ((_b = knownPiece == null ? void 0 : knownPiece.knownSizeTotal) != null ? _b : 0) + getKnownSizeTotal(node.right);
  node.measuredCount = getMeasuredCount(node.left) + ((_c = knownPiece == null ? void 0 : knownPiece.measuredCount) != null ? _c : 0) + getMeasuredCount(node.right);
  node.positiveMeasuredCount = getPositiveMeasuredCount(node.left) + ((_d = knownPiece == null ? void 0 : knownPiece.positiveMeasuredCount) != null ? _d : 0) + getPositiveMeasuredCount(node.right);
  node.measuredSizeTotal = getMeasuredSizeTotal(node.left) + ((_e = knownPiece == null ? void 0 : knownPiece.measuredSizeTotal) != null ? _e : 0) + getMeasuredSizeTotal(node.right);
  return node;
}
function getLogicalCount(node) {
  var _a;
  return (_a = node == null ? void 0 : node.logicalCount) != null ? _a : 0;
}
function getKnownCount(node) {
  var _a;
  return (_a = node == null ? void 0 : node.knownCount) != null ? _a : 0;
}
function getKnownSizeTotal(node) {
  var _a;
  return (_a = node == null ? void 0 : node.knownSizeTotal) != null ? _a : 0;
}
function getMeasuredCount(node) {
  var _a;
  return (_a = node == null ? void 0 : node.measuredCount) != null ? _a : 0;
}
function getPositiveMeasuredCount(node) {
  var _a;
  return (_a = node == null ? void 0 : node.positiveMeasuredCount) != null ? _a : 0;
}
function getMeasuredSizeTotal(node) {
  var _a;
  return (_a = node == null ? void 0 : node.measuredSizeTotal) != null ? _a : 0;
}
function getEffectiveSize(node, estimatedSize) {
  return node ? node.knownSizeTotal + (node.logicalCount - node.knownCount) * estimatedSize : 0;
}
function getPieceEffectiveSize(piece, estimatedSize) {
  let size = piece.count * estimatedSize;
  if (piece.type === PIECE_KNOWN) {
    size = piece.knownSizeTotal;
  }
  return size;
}
function getPiecePrefixSize(piece, count, estimatedSize) {
  let size = count * estimatedSize;
  if (piece.type === PIECE_KNOWN) {
    size = 0;
    for (let index = 0; index < count; index++) {
      size += piece.sizes[index];
    }
  }
  return size;
}
function findPieceAtIndex(root, index) {
  let node = root;
  let remaining = index;
  while (node) {
    const leftCount = getLogicalCount(node.left);
    if (remaining < leftCount) {
      node = node.left;
    } else if (remaining < leftCount + node.piece.count) {
      return { node, offset: remaining - leftCount };
    } else {
      remaining -= leftCount + node.piece.count;
      node = node.right;
    }
  }
  return void 0;
}
function findPieceAtIndexWithPath(root, index) {
  let node = root;
  let remaining = index;
  const path = [];
  let result;
  while (node) {
    path.push(node);
    const leftCount = getLogicalCount(node.left);
    if (remaining < leftCount) {
      node = node.left;
    } else if (remaining < leftCount + node.piece.count) {
      result = { node, offset: remaining - leftCount, path };
      break;
    } else {
      remaining -= leftCount + node.piece.count;
      node = node.right;
    }
  }
  return result;
}
function updatePath(path) {
  for (let index = path.length - 1; index >= 0; index--) {
    updateNode(path[index]);
  }
}
function ensureKnownPieceCapacity(piece, count) {
  if (piece.sizes.length < count) {
    const sizes = new Float64Array(KNOWN_BLOCK_CAPACITY);
    const kinds = new Uint8Array(KNOWN_BLOCK_CAPACITY);
    sizes.set(piece.sizes.subarray(0, piece.count));
    kinds.set(piece.kinds.subarray(0, piece.count));
    piece.sizes = sizes;
    piece.kinds = kinds;
  }
}
function findIndexInPiece(piece, prefixSize, offset, estimatedSize) {
  let index = 0;
  if (piece.type === PIECE_KNOWN) {
    let end = prefixSize;
    for (let current = 0; current < piece.count; current++) {
      end += piece.sizes[current];
      if (!isLessThanOrEqualOffset(end, offset)) {
        index = current;
        break;
      }
    }
  } else if (estimatedSize > 0) {
    index = Math.max(0, Math.min(piece.count - 1, Math.floor((offset - prefixSize) / estimatedSize)));
    while (index < piece.count - 1 && isLessThanOrEqualOffset(prefixSize + (index + 1) * estimatedSize, offset)) {
      index++;
    }
    while (index > 0 && !isLessThanOrEqualOffset(prefixSize + index * estimatedSize, offset)) {
      index--;
    }
  }
  return index;
}
function splitTree(root, leftLogicalCount) {
  if (!root) {
    return [void 0, void 0];
  }
  const leftCount = getLogicalCount(root.left);
  if (leftLogicalCount < leftCount) {
    const [before, after] = splitTree(root.left, leftLogicalCount);
    root.left = after;
    return [before, updateNode(root)];
  }
  if (leftLogicalCount > leftCount + root.piece.count) {
    const [before, after] = splitTree(root.right, leftLogicalCount - leftCount - root.piece.count);
    root.right = before;
    return [updateNode(root), after];
  }
  if (leftLogicalCount === leftCount) {
    const before = root.left;
    root.left = void 0;
    return [before, updateNode(root)];
  }
  if (leftLogicalCount === leftCount + root.piece.count) {
    const after = root.right;
    root.right = void 0;
    return [updateNode(root), after];
  }
  const pieceOffset = leftLogicalCount - leftCount;
  const [leftPiece, rightPiece] = splitPiece(root.piece, pieceOffset);
  return [joinTrees(root.left, createNode(leftPiece)), joinTrees(createNode(rightPiece), root.right)];
}
function splitPiece(piece, count) {
  return piece.type === PIECE_UNKNOWN ? [
    { count, type: PIECE_UNKNOWN },
    { count: piece.count - count, type: PIECE_UNKNOWN }
  ] : [
    createKnownPiece(piece.sizes.slice(0, count), piece.kinds.slice(0, count), count),
    createKnownPiece(
      piece.sizes.slice(count, piece.count),
      piece.kinds.slice(count, piece.count),
      piece.count - count
    )
  ];
}
function joinTrees(left, right) {
  if (!left) {
    return right;
  }
  if (!right) {
    return left;
  }
  const [leftRest, last] = popRightNode(left);
  const [first, rightRest] = popLeftNode(right);
  const mergedPiece = mergePieces(last.piece, first.piece);
  if (mergedPiece) {
    last.piece = mergedPiece;
    return joinTrees(joinTrees(leftRest, updateNode(last)), rightRest);
  }
  return mergeTreesRaw(mergeTreesRaw(leftRest, last), mergeTreesRaw(first, rightRest));
}
function mergePieces(left, right) {
  let merged;
  if (left.type === PIECE_UNKNOWN && right.type === PIECE_UNKNOWN) {
    merged = { count: left.count + right.count, type: PIECE_UNKNOWN };
  } else if (left.type === PIECE_KNOWN && right.type === PIECE_KNOWN && left.count + right.count <= KNOWN_BLOCK_CAPACITY) {
    const count = left.count + right.count;
    let sizes = left.sizes;
    let kinds = left.kinds;
    if (sizes.length < count) {
      sizes = new Float64Array(KNOWN_BLOCK_CAPACITY);
      kinds = new Uint8Array(KNOWN_BLOCK_CAPACITY);
      sizes.set(left.sizes.subarray(0, left.count));
      kinds.set(left.kinds.subarray(0, left.count));
    }
    sizes.set(right.sizes.subarray(0, right.count), left.count);
    kinds.set(right.kinds.subarray(0, right.count), left.count);
    merged = {
      count,
      kinds,
      knownSizeTotal: left.knownSizeTotal + right.knownSizeTotal,
      measuredCount: left.measuredCount + right.measuredCount,
      measuredSizeTotal: left.measuredSizeTotal + right.measuredSizeTotal,
      positiveMeasuredCount: left.positiveMeasuredCount + right.positiveMeasuredCount,
      sizes,
      type: PIECE_KNOWN
    };
  }
  return merged;
}
function createKnownPiece(sizes, kinds, count) {
  let knownSizeTotal = 0;
  let measuredCount = 0;
  let positiveMeasuredCount = 0;
  let measuredSizeTotal = 0;
  for (let index = 0; index < count; index++) {
    const size = sizes[index];
    knownSizeTotal += size;
    if (kinds[index] === SIZE_MEASURED) {
      measuredCount++;
      positiveMeasuredCount += Number(size > 0);
      measuredSizeTotal += size;
    }
  }
  return {
    count,
    kinds,
    knownSizeTotal,
    measuredCount,
    measuredSizeTotal,
    positiveMeasuredCount,
    sizes,
    type: PIECE_KNOWN
  };
}
function mergeTreesRaw(left, right) {
  let root;
  if (!left) {
    root = right;
  } else if (!right) {
    root = left;
  } else if (left.priority < right.priority) {
    left.right = mergeTreesRaw(left.right, right);
    root = updateNode(left);
  } else {
    right.left = mergeTreesRaw(left, right.left);
    root = updateNode(right);
  }
  return root;
}
function popRightNode(root) {
  if (root.right) {
    const [remainingRight, last] = popRightNode(root.right);
    root.right = remainingRight;
    return [updateNode(root), last];
  }
  const remainingTree = root.left;
  root.left = void 0;
  root.right = void 0;
  return [remainingTree, updateNode(root)];
}
function popLeftNode(root) {
  if (root.left) {
    const [first, remainingLeft] = popLeftNode(root.left);
    root.left = remainingLeft;
    return [first, updateNode(root)];
  }
  const remainingTree = root.right;
  root.left = void 0;
  root.right = void 0;
  return [updateNode(root), remainingTree];
}
function getNodePriority(id) {
  let value = id + 2654435769 >>> 0;
  value = Math.imul(value ^ value >>> 16, 2246822507) >>> 0;
  value = Math.imul(value ^ value >>> 13, 3266489909) >>> 0;
  return (value ^ value >>> 16) >>> 0;
}
function assertMoveRange(length, from, to, count) {
  assertMutationRange(length, from, count, "move");
  if (!Number.isInteger(to) || to < 0 || to > length - count) {
    throw new RangeError(
      `PrefixLayoutStore move destination ${to} is invalid for length ${length} and count ${count}`
    );
  }
}
function assertMutationRange(length, index, count, operation) {
  if (!Number.isInteger(index) || !Number.isInteger(count) || index < 0 || count < 0 || index + count > length) {
    throw new RangeError(`PrefixLayoutStore ${operation} range ${index}:${count} is invalid for length ${length}`);
  }
}
function normalizeLength(length) {
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`PrefixLayoutStore length must be a non-negative integer. Received ${length}`);
  }
  return length;
}
function normalizeSize(size) {
  if (!Number.isFinite(size) || size < 0) {
    throw new RangeError(`Layout size must be a finite non-negative number. Received ${size}`);
  }
  return size;
}
function isLessThanOrEqualOffset(prefixSize, offset) {
  return prefixSize <= offset || Number.isFinite(prefixSize) && Number.isFinite(offset) && Math.abs(prefixSize - offset) <= Number.EPSILON * Math.max(1, Math.abs(prefixSize), Math.abs(offset)) * 16;
}

// src/core/renderScrollRange.ts
function getRenderScrollOffset(ctx, itemOffset, totalSize, startOffset = getStartOffsetAdjustment(ctx)) {
  const { state } = ctx;
  if (state.props.hasExternalScroll) return itemOffset;
  const end = totalSize - state.scrollLength;
  return itemOffset + startOffset > end ? Math.max(0, end) - startOffset : itemOffset;
}
function getRenderBufferMultiplier(state, scroll, drawDistance) {
  return state.props.hasExternalScroll && scroll < 0 || state.scrollBufferDirection === 1 || state.scrollBufferDirection === void 0 && scroll < Math.max(50, drawDistance) ? 1.5 : 0.5;
}
function getRenderViewportEnd(state, scroll, scrollStart, nativeScroll) {
  const overscroll = state.props.hasExternalScroll ? 0 : Math.max(0, -nativeScroll);
  return Math.max(scrollStart, scroll + state.scrollLength + overscroll);
}
function getBufferedRenderEnd(state, viewportEnd, scrollStart, bufferTop, bufferBottom, projection = 0) {
  var _a;
  const end = viewportEnd + bufferBottom + projection;
  return scrollStart >= 0 && scrollStart - bufferTop + projection < 0 && state.didFullDrawDistancePrewarm ? Math.max(end, state.scrollLength + bufferTop + bufferBottom + ((_a = state.props.estimatedItemSize) != null ? _a : 0)) : end;
}

// src/core/addTotalSize.ts
function addTotalSize(ctx, key, add, notifyTotalSize = true) {
  const state = ctx.state;
  const prevTotalSize = state.totalSize;
  let totalSize = state.totalSize;
  if (key === null) {
    totalSize = add;
    if (state.timeoutSetPaddingTop) {
      clearTimeout(state.timeoutSetPaddingTop);
      state.timeoutSetPaddingTop = void 0;
    }
  } else {
    totalSize += add;
  }
  if (prevTotalSize !== totalSize) {
    if (!IsNewArchitecture && state.initialScroll && totalSize < prevTotalSize) {
      state.pendingTotalSize = totalSize;
    } else {
      state.pendingTotalSize = void 0;
      state.totalSize = totalSize;
      if (notifyTotalSize) {
        set$(ctx, "totalSize", totalSize);
      }
      updateContentMetricsState(ctx);
    }
  } else if (notifyTotalSize && ctx.values.get("totalSize") !== totalSize) {
    set$(ctx, "totalSize", totalSize);
  }
}

// src/core/rowSpanMutations.ts
function moveSpans(spans, from, to, count) {
  const moved = spans.slice(from, from + count);
  if (to < from) {
    spans.copyWithin(to + count, to, from);
  } else {
    spans.copyWithin(from, from + count, to + count);
  }
  for (let index = 0; index < count; index++) {
    spans[to + index] = moved[index];
  }
}
function spliceSpans(spans, index, deleteCount, insertCount, insertedSpan) {
  const previousLength = spans.length;
  const nextLength = previousLength - deleteCount + insertCount;
  if (insertCount > deleteCount) {
    spans.length = nextLength;
    spans.copyWithin(index + insertCount, index + deleteCount, previousLength);
  } else if (insertCount < deleteCount) {
    spans.copyWithin(index + insertCount, index + deleteCount, previousLength);
    spans.length = nextLength;
  }
  spans.fill(insertedSpan, index, index + insertCount);
}

// src/core/LayoutStoreRuntime.ts
var LayoutStoreRuntime = class {
  constructor(store, estimatedSize) {
    this.didFlushInitialEstimate = false;
    this.pendingEstimateMeasurements = 0;
    this.propEstimatedSize = estimatedSize;
    this.store = store;
  }
  resetTransientState() {
    this.didFlushInitialEstimate = false;
    this.pendingEstimateMeasurements = 0;
    this.positionListenerOffsets = void 0;
  }
  clearRowSpanCache() {
    this.rowSpanCache = void 0;
  }
  getCachedRowSpans(input) {
    return this.rowSpanCache && areRowSpanCacheInputsEqual(this.rowSpanCache.input, input) ? this.rowSpanCache.spans : void 0;
  }
  setCachedRowSpans(input, spans) {
    this.rowSpanCache = { input, spans };
  }
  transformCachedRowSpans(operations) {
    var _a;
    const spans = (_a = this.rowSpanCache) == null ? void 0 : _a.spans;
    if (spans) {
      for (const operation of operations) {
        if (operation.type === "splice") {
          spliceSpans(spans, operation.index, operation.deleteCount, operation.insertCount, void 0);
        } else if (operation.type === "move" && operation.count > 0 && operation.from !== operation.to) {
          moveSpans(spans, operation.from, operation.to, operation.count);
        }
      }
    }
    return spans;
  }
};
function areRowSpanCacheInputsEqual(prev, next) {
  return prev.data === next.data && Object.is(prev.dataKey, next.dataKey) && Object.is(prev.dataVersion, next.dataVersion) && Object.is(prev.extraData, next.extraData) && prev.numColumns === next.numColumns && prev.overrideItemLayout === next.overrideItemLayout;
}

// src/core/LayoutStore.ts
function transformMoveIndex(index, from, to, count) {
  if (index >= from && index < from + count) return to + index - from;
  const afterRemoval = index >= from + count ? index - count : index;
  return afterRemoval >= to ? afterRemoval + count : afterRemoval;
}

// src/core/RowLayoutStore.ts
var SIZE_CACHED2 = 1;
var SIZE_MEASURED2 = 2;
var RowLayoutStore = class {
  constructor(options) {
    this.offsetVersion = 0;
    this.knownSizes = /* @__PURE__ */ new Map();
    this.measuredCount = 0;
    this.positiveMeasuredCount = 0;
    this.measuredSizeTotal = 0;
    this.lengthValue = normalizeLength2(options.length);
    this.estimatedSize = normalizeSize2(options.estimatedSize);
    this.numColumns = normalizeNumColumns(options.numColumns);
    this.spanInput = options.spans;
    this.spanTopology = options.spans ? createSpanTopology(this.length, this.numColumns, options.spans) : void 0;
    this.rowLayout = new SparseSequenceLayoutStore(this.getRowCount(), this.estimatedSize);
  }
  get length() {
    return this.lengthValue;
  }
  clearKnownSizes() {
    this.offsetVersion++;
    this.knownSizes.clear();
    this.measuredCount = 0;
    this.positiveMeasuredCount = 0;
    this.measuredSizeTotal = 0;
    this.rowLayout = new SparseSequenceLayoutStore(this.getRowCount(), this.estimatedSize);
  }
  findIndexRangeAtOffsets(startOffset, endOffset) {
    const rowRange = this.rowLayout.findIndexRangeAtOffsets(startOffset, endOffset);
    return rowRange ? {
      end: this.getRowEndIndex(rowRange.end),
      start: this.getRowStartIndex(rowRange.start)
    } : void 0;
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    if (start <= end) {
      let previousRowIndex = -1;
      let offset = 0;
      for (let index = start; index <= end; index++) {
        const rowIndex = this.getRowIndex(index);
        if (rowIndex !== previousRowIndex) {
          offset = this.rowLayout.getOffset(rowIndex);
          if (maxOffset !== void 0 && offset > maxOffset) break;
          previousRowIndex = rowIndex;
        }
        callback(index, offset, this.getSize(index));
      }
    }
  }
  getColumn(index) {
    var _a;
    this.assertIndex(index);
    return ((_a = this.spanTopology) == null ? void 0 : _a.columns[index]) || index % this.numColumns + 1;
  }
  getOffset(index) {
    this.assertIndex(index);
    return this.rowLayout.getOffset(this.getRowIndex(index));
  }
  getSize(index) {
    var _a, _b;
    this.assertIndex(index);
    return (_b = (_a = this.knownSizes.get(index)) == null ? void 0 : _a.size) != null ? _b : this.estimatedSize;
  }
  getSpan(index) {
    var _a;
    this.assertIndex(index);
    return ((_a = this.spanTopology) == null ? void 0 : _a.spans[index]) || 1;
  }
  getTotalSize() {
    return this.rowLayout.getTotalSize();
  }
  getMeasuredAverageSize() {
    return this.measuredCount > 0 ? this.measuredSizeTotal / this.measuredCount : void 0;
  }
  getPositiveMeasuredAverageSize() {
    return this.positiveMeasuredCount > 0 ? this.measuredSizeTotal / this.positiveMeasuredCount : void 0;
  }
  findFirstUnmeasuredIndex(fromIndex = 0) {
    var _a;
    if (fromIndex < this.length && this.measuredCount < this.length) {
      let row = this.rowLayout.findFirstUnmeasuredIndex(this.getRowIndex(fromIndex));
      while (row !== void 0) {
        for (let index = Math.max(fromIndex, this.getRowStartIndex(row)); index <= this.getRowEndIndex(row); index++) {
          if (((_a = this.knownSizes.get(index)) == null ? void 0 : _a.kind) !== SIZE_MEASURED2) return index;
        }
        row = this.rowLayout.findFirstUnmeasuredIndex(row + 1);
      }
    }
    return void 0;
  }
  getMeasuredCount() {
    return this.measuredCount;
  }
  getEstimatedSize() {
    return this.estimatedSize;
  }
  hasIndex(index) {
    return index !== void 0 && Number.isInteger(index) && index >= 0 && index < this.length;
  }
  replaceKnownSizeEntries(entries, estimatedSize = this.estimatedSize) {
    const normalizedEstimate = normalizeSize2(estimatedSize);
    const knownSizes = /* @__PURE__ */ new Map();
    for (const entry of entries) {
      this.assertIndex(entry.index);
      normalizeSize2(entry.size);
      const existing = knownSizes.get(entry.index);
      if (entry.type === "measured") {
        knownSizes.set(entry.index, { kind: SIZE_MEASURED2, size: entry.size });
      } else if ((existing == null ? void 0 : existing.kind) !== SIZE_MEASURED2) {
        knownSizes.set(entry.index, { kind: SIZE_CACHED2, size: entry.size });
      }
    }
    this.estimatedSize = normalizedEstimate;
    this.knownSizes = knownSizes;
    this.rebuildRowsAndTotals();
  }
  invalidateRange(index, count) {
    assertMutationRange2(this.length, index, count, "invalidateRange");
    const end = index + count;
    const changedRows = /* @__PURE__ */ new Set();
    const invalidate = (knownIndex) => {
      const entry = this.knownSizes.get(knownIndex);
      if (entry) {
        this.knownSizes.delete(knownIndex);
        if (entry.kind === SIZE_MEASURED2) {
          this.measuredCount--;
          this.positiveMeasuredCount -= Number(entry.size > 0);
          this.measuredSizeTotal -= entry.size;
        }
        changedRows.add(this.getRowIndex(knownIndex));
      }
    };
    if (count < this.knownSizes.size) {
      for (let knownIndex = index; knownIndex < end; knownIndex++) {
        invalidate(knownIndex);
      }
    } else {
      for (const knownIndex of this.knownSizes.keys()) {
        if (knownIndex >= index && knownIndex < end) {
          invalidate(knownIndex);
        }
      }
    }
    if (this.measuredCount === 0) {
      this.measuredSizeTotal = 0;
    }
    for (const rowIndex of changedRows) {
      this.syncRowHeight(rowIndex);
    }
  }
  move(from, to, count) {
    assertMoveRange2(this.length, from, to, count);
    if (count > 0 && from !== to) {
      const knownSizes = /* @__PURE__ */ new Map();
      for (const [index, entry] of this.knownSizes) {
        knownSizes.set(transformMoveIndex(index, from, to, count), entry);
      }
      this.knownSizes = knownSizes;
      const spans = this.getMutableSpans();
      if (spans) {
        moveSpans(spans, from, to, count);
        this.spanInput = spans;
        this.spanTopology = createSpanTopology(this.length, this.numColumns, spans);
      }
      this.rebuildRowsAndTotals();
    }
  }
  resize(length, spans, numColumns = this.numColumns, topologyInvalidationIndex) {
    const normalizedLength = normalizeLength2(length);
    const normalizedNumColumns = normalizeNumColumns(numColumns);
    const didTopologyChange = topologyInvalidationIndex !== void 0 || normalizedLength !== this.length || normalizedNumColumns !== this.numColumns || spans !== this.spanInput;
    if (didTopologyChange) {
      const canUpdateTopologyTail = topologyInvalidationIndex !== void 0 && normalizedLength === this.length && normalizedNumColumns === this.numColumns && spans !== void 0 && this.spanTopology !== void 0;
      this.lengthValue = normalizedLength;
      this.numColumns = normalizedNumColumns;
      this.spanInput = spans;
      if (canUpdateTopologyTail) {
        updateSpanTopologyTail(
          this.spanTopology,
          this.length,
          this.numColumns,
          spans,
          topologyInvalidationIndex
        );
      } else {
        this.spanTopology = spans ? createSpanTopology(this.length, this.numColumns, spans) : void 0;
      }
      this.pruneKnownSizes();
      this.rebuildRowsAndTotals();
    }
  }
  splice(index, deleteCount, insertCount) {
    assertMutationRange2(this.length, index, deleteCount, "splice");
    normalizeLength2(insertCount);
    if (deleteCount > 0 || insertCount > 0) {
      const deletedEnd = index + deleteCount;
      const knownSizes = /* @__PURE__ */ new Map();
      for (const [knownIndex, entry] of this.knownSizes) {
        if (knownIndex < index) {
          knownSizes.set(knownIndex, entry);
        } else if (knownIndex >= deletedEnd) {
          knownSizes.set(knownIndex + insertCount - deleteCount, entry);
        }
      }
      this.knownSizes = knownSizes;
      const spans = this.getMutableSpans();
      if (spans) {
        spliceSpans(spans, index, deleteCount, insertCount, 1);
        this.spanInput = spans;
      }
      this.lengthValue += insertCount - deleteCount;
      this.spanTopology = spans ? createSpanTopology(this.length, this.numColumns, spans) : void 0;
      this.rebuildRowsAndTotals();
    }
  }
  setEstimatedSize(estimatedSize) {
    const normalizedSize = normalizeSize2(estimatedSize);
    if (normalizedSize !== this.estimatedSize) {
      this.estimatedSize = normalizedSize;
      this.rebuildRowsAndTotals();
    }
  }
  setMeasuredSize(index, size) {
    this.assertIndex(index);
    const normalizedSize = normalizeSize2(size);
    const previous = this.knownSizes.get(index);
    if ((previous == null ? void 0 : previous.kind) === SIZE_MEASURED2 && previous.size === normalizedSize) return false;
    const rowIndex = this.getRowIndex(index);
    if ((previous == null ? void 0 : previous.kind) === SIZE_MEASURED2) {
      this.measuredSizeTotal += normalizedSize - previous.size;
    } else {
      this.measuredCount++;
      this.measuredSizeTotal += normalizedSize;
    }
    this.positiveMeasuredCount += Number(normalizedSize > 0) - Number((previous == null ? void 0 : previous.kind) === SIZE_MEASURED2 && previous.size > 0);
    this.knownSizes.set(index, { kind: SIZE_MEASURED2, size: normalizedSize });
    return this.syncRowHeight(rowIndex);
  }
  assertIndex(index) {
    if (!this.hasIndex(index)) {
      throw new RangeError(`RowLayoutStore index ${index} is out of bounds for length ${this.length}`);
    }
  }
  getRowCount() {
    var _a, _b;
    return (_b = (_a = this.spanTopology) == null ? void 0 : _a.rowStartIndexes.length) != null ? _b : Math.ceil(this.length / this.numColumns);
  }
  getRowEndIndex(rowIndex) {
    var _a, _b;
    return (_b = (_a = this.spanTopology) == null ? void 0 : _a.rowEndIndexes[rowIndex]) != null ? _b : Math.min(this.length - 1, (rowIndex + 1) * this.numColumns - 1);
  }
  getRowIndex(index) {
    var _a, _b;
    return (_b = (_a = this.spanTopology) == null ? void 0 : _a.itemRowIndexes[index]) != null ? _b : Math.floor(index / this.numColumns);
  }
  getRowStartIndex(rowIndex) {
    var _a, _b;
    return (_b = (_a = this.spanTopology) == null ? void 0 : _a.rowStartIndexes[rowIndex]) != null ? _b : rowIndex * this.numColumns;
  }
  getMutableSpans() {
    let spans;
    if (this.spanTopology) {
      spans = Array.from({ length: this.length }, (_, index) => {
        var _a;
        return ((_a = this.spanTopology) == null ? void 0 : _a.spans[index]) || 1;
      });
    }
    return spans;
  }
  pruneKnownSizes() {
    for (const index of this.knownSizes.keys()) {
      if (index >= this.length) {
        this.knownSizes.delete(index);
      }
    }
  }
  rebuildRowsAndTotals() {
    this.offsetVersion++;
    this.measuredCount = 0;
    this.positiveMeasuredCount = 0;
    this.measuredSizeTotal = 0;
    this.rowLayout = new SparseSequenceLayoutStore(this.getRowCount(), this.estimatedSize);
    const knownRows = /* @__PURE__ */ new Set();
    for (const [index, entry] of this.knownSizes) {
      knownRows.add(this.getRowIndex(index));
      if (entry.kind === SIZE_MEASURED2) {
        this.measuredCount++;
        this.positiveMeasuredCount += Number(entry.size > 0);
        this.measuredSizeTotal += entry.size;
      }
    }
    for (const rowIndex of knownRows) {
      this.syncRowHeight(rowIndex);
    }
  }
  syncRowHeight(rowIndex) {
    const start = this.getRowStartIndex(rowIndex);
    const end = this.getRowEndIndex(rowIndex);
    let knownCount = 0;
    let measuredCount = 0;
    let maxKnownSize = 0;
    for (let index = start; index <= end; index++) {
      const entry = this.knownSizes.get(index);
      const knownSize = entry == null ? void 0 : entry.size;
      measuredCount += Number((entry == null ? void 0 : entry.kind) === SIZE_MEASURED2);
      if (knownSize !== void 0) {
        knownCount++;
        maxKnownSize = Math.max(maxKnownSize, knownSize);
      }
    }
    const itemCount = end - start + 1;
    const changed = measuredCount === itemCount ? this.rowLayout.setMeasuredSize(rowIndex, maxKnownSize) : knownCount === itemCount || maxKnownSize > this.estimatedSize ? this.rowLayout.setCachedSize(rowIndex, maxKnownSize) : this.rowLayout.clearKnownSize(rowIndex);
    if (changed) this.offsetVersion++;
    return changed;
  }
};
function assertMoveRange2(length, from, to, count) {
  assertMutationRange2(length, from, count, "move");
  if (!Number.isInteger(to) || to < 0 || to > length - count) {
    throw new RangeError(
      `RowLayoutStore move destination ${to} is invalid for length ${length} and count ${count}`
    );
  }
}
function assertMutationRange2(length, index, count, operation) {
  if (!Number.isInteger(index) || !Number.isInteger(count) || index < 0 || count < 0 || index + count > length) {
    throw new RangeError(`RowLayoutStore ${operation} range ${index}:${count} is invalid for length ${length}`);
  }
}
function createSpanTopology(length, numColumns, inputSpans) {
  const columns = new Uint16Array(length);
  const itemRowIndexes = new Uint32Array(length);
  const rowEndIndexes = [];
  const rowStartIndexes = [];
  const spans = new Uint16Array(length);
  let column = 1;
  let rowIndex = -1;
  for (let index = 0; index < length; index++) {
    const span = normalizeSpan(inputSpans[index], numColumns);
    if (column + span - 1 > numColumns) {
      column = 1;
    }
    if (column === 1) {
      rowIndex++;
      rowStartIndexes[rowIndex] = index;
    }
    columns[index] = column;
    itemRowIndexes[index] = rowIndex;
    rowEndIndexes[rowIndex] = index;
    spans[index] = span;
    column += span;
    if (column > numColumns) {
      column = 1;
    }
  }
  return {
    columns,
    itemRowIndexes,
    rowEndIndexes,
    rowStartIndexes,
    spans
  };
}
function updateSpanTopologyTail(topology, length, numColumns, inputSpans, invalidationIndex) {
  var _a, _b;
  const boundedIndex = Math.max(0, Math.min(length - 1, invalidationIndex));
  const firstRowIndex = Math.max(0, ((_a = topology.itemRowIndexes[boundedIndex]) != null ? _a : 0) - 1);
  const startIndex = (_b = topology.rowStartIndexes[firstRowIndex]) != null ? _b : 0;
  topology.rowStartIndexes.length = firstRowIndex;
  topology.rowEndIndexes.length = firstRowIndex;
  let column = 1;
  let rowIndex = firstRowIndex - 1;
  for (let index = startIndex; index < length; index++) {
    const span = normalizeSpan(inputSpans[index], numColumns);
    if (column + span - 1 > numColumns) {
      column = 1;
    }
    if (column === 1) {
      rowIndex++;
      topology.rowStartIndexes[rowIndex] = index;
    }
    topology.columns[index] = column;
    topology.itemRowIndexes[index] = rowIndex;
    topology.rowEndIndexes[rowIndex] = index;
    topology.spans[index] = span;
    column += span;
    if (column > numColumns) {
      column = 1;
    }
  }
}
function normalizeLength2(length) {
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`RowLayoutStore length must be a non-negative integer. Received ${length}`);
  }
  return length;
}
function normalizeNumColumns(numColumns) {
  if (!Number.isInteger(numColumns) || numColumns < 1) {
    throw new RangeError(`RowLayoutStore numColumns must be a positive integer. Received ${numColumns}`);
  }
  return numColumns;
}
function normalizeSize2(size) {
  if (!Number.isFinite(size) || size < 0) {
    throw new RangeError(`Layout size must be a finite non-negative number. Received ${size}`);
  }
  return size;
}
function normalizeSpan(span, numColumns) {
  let normalizedSpan = 1;
  if (span !== void 0 && Number.isFinite(span)) {
    normalizedSpan = Math.max(1, Math.min(numColumns, Math.round(span)));
  }
  return normalizedSpan;
}

// src/utils/getId.ts
function getId(state, index) {
  if (!state.props.dataSource && !state.props.data) {
    return "";
  }
  const id = index < getDataLength(state) ? getDataKey(state, index) : null;
  state.idCache[index] = id;
  return id;
}

// src/core/shouldMaintainScrollAtEndOnDataChange.ts
function shouldMaintainScrollAtEndOnDataChange(state, didColumnsChange = state.didColumnsChange) {
  const {
    previousData,
    props: { data, keyExtractor, maintainScrollAtEnd }
  } = state;
  const onDataChange = maintainScrollAtEnd == null ? void 0 : maintainScrollAtEnd.onDataChange;
  return !!(!didColumnsChange && onDataChange && (onDataChange !== "append" || previousData && data.length > previousData.length && previousData.every(
    (item, index) => {
      var _a;
      return item === data[index] || ((_a = keyExtractor == null ? void 0 : keyExtractor(item, index)) != null ? _a : index) === getId(state, index);
    }
  )));
}

// src/core/scrollCorrection.ts
function canFollowEnd(state) {
  var _a;
  return state.didFinishInitialScroll && !state.endFollowInterrupted && !((_a = state.scrollRequest) == null ? void 0 : _a.waiting) && (!state.scrollingTo || state.scrollingTo.isScrollToEnd);
}
function getScrollCorrectionMode(ctx, dataChanged, source) {
  var _a;
  const { state } = ctx;
  const follow = state.props.maintainScrollAtEnd;
  if ((state.maintainingScrollAtEnd === "pending-animated" || state.maintainingScrollAtEnd === "animated") && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))
    return "defer";
  if (!follow || !canFollowEnd(state) || !peek$(ctx, "isFollowingEnd")) return "anchor";
  if (follow.animated) {
    if (Platform.OS !== "web") return "anchor";
    if (state.pendingMaintainScrollAtEnd) return "defer";
  } else if (state.isDragging || state.userScrollContentSize !== void 0 || state.visibleContentAnchor || state.scrollingTo) {
    return "anchor";
  }
  const followsChange = dataChanged ? shouldMaintainScrollAtEndOnDataChange(state) : source === "item-size" ? follow.onItemLayout : source === "layout" && !follow.animated && follow.onLayout;
  if (!followsChange) return "anchor";
  return follow.animated || ((_a = state.scrollPreparation) == null ? void 0 : _a.holdEnd) ? "defer" : "end";
}
function getEndCorrection(ctx) {
  const { state } = ctx;
  const end = getScrollRangeEnd(ctx);
  if (state.scroll > end) state.scroll = state.scrollPending = end;
  return end - state.scroll;
}

// src/utils/getScrollVelocity.ts
var MAX_SCROLL_VELOCITY_WINDOW_MS = 1e3;
var SCROLL_VELOCITY_HALF_LIFE_MS = 200;
var getScrollVelocity = (state) => {
  const { scrollHistory } = state;
  const newestIndex = scrollHistory.length - 1;
  if (newestIndex < 1) {
    return 0;
  }
  const newest = scrollHistory[newestIndex];
  if (Date.now() - newest.time > MAX_SCROLL_VELOCITY_WINDOW_MS) {
    return 0;
  }
  let direction = 0;
  let weightedVelocity = 0;
  let totalWeight = 0;
  for (let i = newestIndex; i > 0; i--) {
    const current = scrollHistory[i];
    const previous = scrollHistory[i - 1];
    const scrollDiff = current.scroll - previous.scroll;
    const timeDiff = current.time - previous.time;
    const deltaSign = Math.sign(scrollDiff);
    if (deltaSign !== 0) {
      if (direction === 0) {
        direction = deltaSign;
      } else if (deltaSign !== direction) {
        break;
      }
    }
    if (newest.time - previous.time > MAX_SCROLL_VELOCITY_WINDOW_MS) {
      break;
    }
    if (scrollDiff === 0 || timeDiff <= 0) {
      continue;
    }
    const age = newest.time - current.time;
    const weight = Math.exp(-age / SCROLL_VELOCITY_HALF_LIFE_MS);
    weightedVelocity += scrollDiff / timeDiff * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? weightedVelocity / totalWeight : 0;
};

// src/utils/hasActiveMVCPAnchorLock.ts
function hasActiveMVCPAnchorLock(state) {
  const lock = state.mvcpAnchorLock;
  if (!lock) {
    return false;
  }
  if (Date.now() > lock.expiresAt) {
    state.mvcpAnchorLock = void 0;
    return false;
  }
  return true;
}

// src/utils/helpers.ts
function isFunction(obj) {
  return typeof obj === "function";
}
function isArray(obj) {
  return Array.isArray(obj);
}
var warned = /* @__PURE__ */ new Set();
function warnDevOnce(id, text) {
  if (IS_DEV && !warned.has(id)) {
    warned.add(id);
    console.warn(`[legend-list] ${text}`);
  }
}
function roundSize(size) {
  return Math.round(size * 8) / 8;
}
function isNullOrUndefined(value) {
  return value === null || value === void 0;
}
function getPadding(s, type) {
  var _a, _b, _c;
  const axisPadding = type === "Left" || type === "Right" ? s.paddingHorizontal : s.paddingVertical;
  return (_c = (_b = (_a = s[`padding${type}`]) != null ? _a : axisPadding) != null ? _b : s.padding) != null ? _c : 0;
}
function extractPadding(style, contentContainerStyle, type) {
  return getPadding(style, type) + getPadding(contentContainerStyle, type);
}
function findContainerId(ctx, key) {
  var _a, _b;
  const directMatch = (_b = (_a = ctx.state) == null ? void 0 : _a.containerItemKeys) == null ? void 0 : _b.get(key);
  if (directMatch !== void 0) {
    return directMatch;
  }
  const numContainers = peek$(ctx, "numContainers");
  for (let i = 0; i < numContainers; i++) {
    const itemKey = peek$(ctx, `containerItemKey${i}`);
    if (itemKey === key) {
      return i;
    }
  }
  return -1;
}

// src/utils/layoutMeasurement.ts
var FLOATING_POINT_SLACK = 0.01;
function getMeasuredItemSize(size, known) {
  if (Platform.OS === "web") return Math.round(size);
  if (known !== void 0 && Math.abs(size - known) <= 1 / PixelRatio.get() + FLOATING_POINT_SLACK) return known;
  return Platform.OS === "android" ? size : roundSize(size);
}
function normalizeLayoutSize(size, fallback = 0) {
  if (!Number.isFinite(size) || size < 0) {
    warnDevOnce(
      "invalid-layout-size",
      `Item sizes must be finite non-negative numbers. Received ${size}; using ${fallback} instead.`
    );
    return fallback;
  }
  return size;
}
function getLayoutStorePropEstimatedSize(ctx) {
  var _a;
  return ((_a = ctx.state.props.estimatedItemSize) != null ? _a : 100) + ctx.scrollAxisGap;
}

// src/utils/updateSnapToOffsets.ts
function updateSnapToOffsets(ctx) {
  const state = ctx.state;
  const indices = state.props.snapToIndices;
  const runtime = state.layoutStoreRuntime;
  const { scrollLength } = state;
  const rtlMode = isHorizontalRTL(state) ? getNativeHorizontalRTLScrollType(state) : void 0;
  const contentSize = rtlMode ? getContentSize(ctx, false) : void 0;
  if (runtime) {
    const { snap, store } = runtime;
    if (snap && snap.indices === indices && snap.version === store.offsetVersion && snap.contentSize === contentSize && snap.scrollLength === scrollLength && snap.rtlMode === rtlMode)
      return;
    runtime.snap = { contentSize, indices, rtlMode, scrollLength, version: store.offsetVersion };
  }
  const snapToOffsets = Array(indices.length);
  for (let i = 0; i < indices.length; i++) {
    const index = indices[i];
    const logicalOffset = getLayoutOffset(ctx, index);
    snapToOffsets[i] = logicalOffset === void 0 ? void 0 : toNativeHorizontalOffset(state, logicalOffset, contentSize);
  }
  set$(ctx, "snapToOffsets", snapToOffsets);
}

// src/core/layoutStoreLifecycle.ts
var INITIAL_ESTIMATE_FLUSH_THRESHOLD = 1;
var INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS = 2;
var PERIODIC_ESTIMATE_FLUSH_DELAY = 250;
var PERIODIC_ESTIMATE_FLUSH_MAX_VELOCITY = 0.25;
var PERIODIC_ESTIMATE_FLUSH_MIN_NEW_MEASUREMENTS = 4;
function clearLayoutStoreKnownSizes(ctx) {
  var _a;
  (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store.clearKnownSizes();
  resetLayoutStoreRuntimeState(ctx.state);
}
function getActiveLayoutStore(ctx) {
  var _a;
  return (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
}
function resetLayoutIdentities(state) {
  const previous = state.idCache;
  state.idCache = [];
  state.indexByKey.clear();
  resetLayoutStoreRuntimeState(state);
  return previous;
}
function materializeLayoutStoreRange(ctx, startIndex, endIndex) {
  const state = ctx.state;
  const runtime = ctx.state.layoutStoreRuntime;
  const store = runtime == null ? void 0 : runtime.store;
  let range;
  if (store) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(store.length - 1, Math.trunc(endIndex));
    if (start <= end) {
      range = { end, start };
      store.forEachLayout(start, end, (index, offset) => {
        var _a;
        const id = (_a = state.idCache[index]) != null ? _a : getId(state, index);
        if (ctx.positionListeners.has(id)) {
          notifyLayoutStorePosition(ctx, runtime, id, offset);
        }
        state.indexByKey.set(id, index);
      });
    }
  }
  return range;
}
function getMaterializeRange(state, fallbackStart, fallbackEnd) {
  const start = typeof state.startBuffered === "number" && state.startBuffered >= 0 ? state.startBuffered : fallbackStart;
  const end = typeof state.endBuffered === "number" && state.endBuffered >= start ? state.endBuffered : fallbackEnd;
  return { end, start };
}
function flushLayoutStoreEstimate(ctx, estimatedSize, anchorIndex, options) {
  const state = ctx.state;
  const store = getActiveLayoutStore(ctx);
  let didFlush = false;
  if (store && store.length > 0 && Math.abs(estimatedSize - store.getEstimatedSize()) > INITIAL_ESTIMATE_FLUSH_THRESHOLD) {
    const canCorrectAnchor2 = state.didContainersLayout && state.props.maintainVisibleContentPosition.size;
    if (!(options == null ? void 0 : options.requireAnchorCorrection) || anchorIndex === 0 || canCorrectAnchor2) {
      const clampedAnchorIndex = Math.min(Math.max(anchorIndex, 0), store.length - 1);
      const adjust = canCorrectAnchor2 && (options == null ? void 0 : options.adjustAnchor) !== false;
      const oldAnchorTop = adjust ? store.getOffset(clampedAnchorIndex) : 0;
      store.setEstimatedSize(estimatedSize);
      state.containerSyncAdjust = void 0;
      syncLayoutStoreState(ctx, options == null ? void 0 : options.notifyTotalSize);
      if (adjust) {
        const mode = getScrollCorrectionMode(ctx, false, "item-size");
        if (mode !== "defer") {
          const delta = mode === "end" ? getEndCorrection(ctx) : store.getOffset(clampedAnchorIndex) - oldAnchorTop;
          requestAdjust(ctx, delta, "item-size");
        }
      }
      const range = getMaterializeRange(state, clampedAnchorIndex, clampedAnchorIndex);
      materializeLayoutStoreRange(ctx, range.start, range.end);
      didFlush = true;
    }
  }
  return didFlush;
}
function maybeFlushInitialLayoutStoreEstimate(ctx, options) {
  var _a, _b;
  const state = ctx.state;
  const runtime = ctx.state.layoutStoreRuntime;
  const store = runtime == null ? void 0 : runtime.store;
  let didFlush = false;
  const startNoBuffer = state.startNoBuffer;
  const endNoBuffer = state.endNoBuffer;
  if (store && !runtime.didFlushInitialEstimate && !state.scrollingTo && typeof startNoBuffer === "number" && typeof endNoBuffer === "number" && startNoBuffer >= 0 && endNoBuffer >= startNoBuffer) {
    let totalMeasuredSize = 0;
    let measuredCount = 0;
    let areAllVisibleSizesKnown = true;
    for (let index = startNoBuffer; index <= endNoBuffer; index++) {
      const id = (_a = state.idCache[index]) != null ? _a : getId(state, index);
      const size = state.sizesKnown.get(id);
      if (size === void 0) {
        areAllVisibleSizesKnown = false;
        break;
      }
      if (size > 0 && !((_b = state.fixedItemSizeKeys) == null ? void 0 : _b.has(id))) {
        totalMeasuredSize += size;
        measuredCount++;
      }
    }
    if (areAllVisibleSizesKnown && measuredCount >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS) {
      const nextEstimate = totalMeasuredSize / measuredCount;
      runtime.didFlushInitialEstimate = true;
      runtime.pendingEstimateMeasurements = 0;
      didFlush = flushLayoutStoreEstimate(ctx, nextEstimate, startNoBuffer, options);
    }
  }
  return didFlush;
}
function hasEnoughNewMeasurementsForPeriodicFlush(runtime) {
  return runtime.pendingEstimateMeasurements >= PERIODIC_ESTIMATE_FLUSH_MIN_NEW_MEASUREMENTS;
}
function shouldDeferPeriodicEstimateFlush(state) {
  var _a;
  const recentScrollAge = state.scrollTime > 0 ? Date.now() - state.scrollTime : Number.POSITIVE_INFINITY;
  return !state.didContainersLayout || hasActiveInitialScroll(state) || !!state.queuedInitialLayout || !!state.scrollingTo || !!state.scrollRequest || !!state.pendingNativeMVCPAdjust || !!((_a = state.userScrollAnchorReset) == null ? void 0 : _a.keys.size) || hasActiveMVCPAnchorLock(state) || recentScrollAge < PERIODIC_ESTIMATE_FLUSH_DELAY || Math.abs(getScrollVelocity(state)) > PERIODIC_ESTIMATE_FLUSH_MAX_VELOCITY;
}
function getEstimateFlushAnchorIndex(state) {
  const dataLength = getDataLength(state);
  let anchorIndex;
  if (typeof state.firstFullyOnScreenIndex === "number" && state.firstFullyOnScreenIndex >= 0) {
    anchorIndex = state.firstFullyOnScreenIndex;
  } else if (typeof state.startNoBuffer === "number" && state.startNoBuffer >= 0) {
    anchorIndex = state.startNoBuffer;
  } else if (typeof state.startBuffered === "number" && state.startBuffered >= 0) {
    anchorIndex = state.startBuffered;
  }
  return anchorIndex !== void 0 && dataLength > 0 ? Math.min(anchorIndex, dataLength - 1) : void 0;
}
function flushPeriodicLayoutStoreEstimate(ctx) {
  const state = ctx.state;
  const runtime = ctx.state.layoutStoreRuntime;
  let didFlush = false;
  if (runtime && hasEnoughNewMeasurementsForPeriodicFlush(runtime)) {
    if (shouldDeferPeriodicEstimateFlush(state)) {
      schedulePeriodicLayoutStoreEstimateFlush(ctx);
    } else {
      const store = runtime.store;
      const measuredAverage = store.getPositiveMeasuredAverageSize();
      const anchorIndex = getEstimateFlushAnchorIndex(state);
      runtime.pendingEstimateMeasurements = 0;
      if (measuredAverage !== void 0 && anchorIndex !== void 0) {
        didFlush = flushLayoutStoreEstimate(ctx, measuredAverage, anchorIndex, {
          requireAnchorCorrection: true
        });
      }
    }
  }
  return didFlush;
}
function schedulePeriodicLayoutStoreEstimateFlush(ctx) {
  const state = ctx.state;
  const runtime = ctx.state.layoutStoreRuntime;
  let didSchedule = false;
  if (runtime && !state.scheduledWork.has("layoutStoreEstimateFlush") && hasEnoughNewMeasurementsForPeriodicFlush(runtime)) {
    state.scheduledWork.timeout(
      () => flushPeriodicLayoutStoreEstimate(ctx),
      PERIODIC_ESTIMATE_FLUSH_DELAY,
      "layoutStoreEstimateFlush"
    );
    didSchedule = true;
  }
  return didSchedule;
}
function resetLayoutStoreRuntimeState(state) {
  var _a;
  state.scheduledWork.cancel("layoutStoreEstimateFlush");
  (_a = state.layoutStoreRuntime) == null ? void 0 : _a.resetTransientState();
}
function setLayoutStoreMeasuredSize(ctx, index, size, notifyTotalSize = true) {
  const runtime = ctx.state.layoutStoreRuntime;
  const store = runtime == null ? void 0 : runtime.store;
  let didSet = false;
  if (runtime && (store == null ? void 0 : store.hasIndex(index))) {
    const previousCount = store.getMeasuredCount();
    const previousSize = store.getSize(index);
    const didChange = store.setMeasuredSize(index, size);
    if (previousSize !== size || store.getMeasuredCount() !== previousCount) {
      runtime.pendingEstimateMeasurements++;
    }
    if (didChange) {
      ctx.state.scrollForNextCalculateItemsInView = void 0;
      ctx.state.containerSyncAdjust = void 0;
      syncLayoutStoreState(ctx, notifyTotalSize);
    }
    didSet = true;
  }
  return didSet;
}
function reconcileLayoutStoreDataChange(ctx) {
  const state = ctx.state;
  const runtime = state.layoutStoreRuntime;
  if (!runtime) return false;
  const didFlush = runtime.didFlushInitialEstimate;
  const previous = resetLayoutIdentities(state);
  const seed = getLayoutStoreSeed(ctx, previous);
  if (seed.hasDuplicateKey) return false;
  runtime.didFlushInitialEstimate = didFlush && seed.sizeEntries.length > 0;
  runtime.store.replaceKnownSizeEntries(
    seed.sizeEntries,
    runtime.didFlushInitialEstimate ? void 0 : seed.estimatedSize
  );
  return true;
}
function syncActiveRowLayoutStoreSpans(ctx) {
  const state = ctx.state;
  const runtime = ctx.state.layoutStoreRuntime;
  const store = runtime == null ? void 0 : runtime.store;
  const { numColumns, overrideItemLayout } = state.props;
  const dataLength = getDataLength(state);
  let didSync = false;
  if (runtime && store instanceof RowLayoutStore && overrideItemLayout && numColumns > 1) {
    const extraData = peek$(ctx, "extraData");
    const cacheInput = getRowSpanCacheInput(state, extraData);
    const cachedSpans = runtime.getCachedRowSpans(cacheInput);
    const spanInvalidationIndex = state.dataSourceSpanInvalidationIndex;
    if (!cachedSpans || spanInvalidationIndex !== void 0) {
      const layoutConfig = { span: 1 };
      const spans = cachedSpans != null ? cachedSpans : new Array(dataLength);
      const startIndex = cachedSpans ? Math.max(0, Math.min(spanInvalidationIndex != null ? spanInvalidationIndex : 0, dataLength)) : 0;
      for (let index = startIndex; index < dataLength; index++) {
        layoutConfig.span = 1;
        const item = getDataItem(state, index);
        if (item !== void 0) {
          overrideItemLayout(layoutConfig, item, index, numColumns, extraData);
        }
        spans[index] = layoutConfig.span;
      }
      store.resize(dataLength, spans, numColumns, spanInvalidationIndex);
      runtime.setCachedRowSpans(cacheInput, spans);
      state.dataSourceSpanInvalidationIndex = void 0;
      didSync = true;
    }
  } else {
    runtime == null ? void 0 : runtime.clearRowSpanCache();
  }
  return didSync;
}
function syncLayoutStoreStructure(ctx) {
  var _a;
  const state = ctx.state;
  const estimatedSize = getLayoutStorePropEstimatedSize(ctx);
  const dataLength = getDataLength(state);
  const nextStoreKind = getLayoutStoreKind(state);
  let runtime = state.layoutStoreRuntime;
  if (runtime && getLayoutStoreKindForStore(runtime.store) === nextStoreKind) {
    if (runtime.store instanceof RowLayoutStore) {
      if (!state.dataSourceMutationApplied || state.didColumnsChange) {
        runtime.store.resize(dataLength, getReusableRowSpans(ctx, runtime), state.props.numColumns);
      }
    } else {
      runtime.store.resize(dataLength);
    }
    if (estimatedSize !== runtime.propEstimatedSize) {
      runtime.store.setEstimatedSize(estimatedSize);
    }
  } else {
    const store = nextStoreKind === "row" ? new RowLayoutStore({
      estimatedSize,
      length: dataLength,
      numColumns: state.props.numColumns
    }) : new SparseSequenceLayoutStore(dataLength, estimatedSize);
    runtime = new LayoutStoreRuntime(store, estimatedSize);
    state.layoutStoreRuntime = runtime;
    if (canSeedLayoutStore(state)) {
      const seed = getLayoutStoreSeed(ctx);
      runtime.store.replaceKnownSizeEntries(seed.sizeEntries, seed.estimatedSize);
    }
  }
  runtime.propEstimatedSize = estimatedSize;
  return (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
}
function getRowSpanCacheInput(state, extraData) {
  const { dataKey, dataVersion, numColumns, overrideItemLayout } = state.props;
  return {
    data: getIndexedData(state),
    dataKey,
    dataVersion,
    extraData,
    numColumns,
    overrideItemLayout
  };
}
function canSeedLayoutStore(state) {
  return state.sizesKnown.size > 0 || state.sizes.size > 0;
}
function getReusableRowSpans(ctx, runtime) {
  const state = ctx.state;
  const { numColumns, overrideItemLayout } = state.props;
  let spans;
  if (overrideItemLayout && numColumns > 1) {
    spans = runtime.getCachedRowSpans(getRowSpanCacheInput(state, peek$(ctx, "extraData")));
  } else {
    runtime.clearRowSpanCache();
  }
  return spans;
}
function getLayoutStoreKind(state) {
  return state.props.numColumns > 1 ? "row" : "prefix";
}
function getLayoutStoreKindForStore(store) {
  return store instanceof RowLayoutStore ? "row" : "prefix";
}
function rebuildLayoutStoreExact(ctx) {
  var _a, _b;
  const state = ctx.state;
  const previousStore = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  const store = syncLayoutStoreStructure(ctx);
  if (store && store === previousStore) {
    const seed = getLayoutStoreSeed(ctx);
    store.replaceKnownSizeEntries(seed.sizeEntries, seed.estimatedSize);
  }
  state.containerSyncAdjust = void 0;
  return (_b = state.layoutStoreRuntime) == null ? void 0 : _b.store;
}
function syncLayoutStoreState(ctx, notifyTotalSize = true) {
  const runtime = ctx.state.layoutStoreRuntime;
  let didSync = false;
  if (runtime) {
    const store = runtime.store;
    addTotalSize(ctx, null, store.getTotalSize(), notifyTotalSize);
    if (ctx.state.props.snapToIndices) {
      updateSnapToOffsets(ctx);
    }
    syncLayoutStorePositionListeners(ctx, runtime);
    didSync = true;
  }
  return didSync;
}
function syncLayoutStorePositionListeners(ctx, runtime) {
  const state = ctx.state;
  const store = runtime.store;
  if (ctx.positionListeners.size > 0) {
    for (const [key] of ctx.positionListeners) {
      const index = state.indexByKey.get(key);
      if (store.hasIndex(index)) {
        notifyLayoutStorePosition(ctx, runtime, key, store.getOffset(index));
      }
    }
  }
}
function notifyLayoutStorePosition(ctx, runtime, key, offset) {
  let offsets = runtime.positionListenerOffsets;
  if (!offsets) {
    offsets = /* @__PURE__ */ new Map();
    runtime.positionListenerOffsets = offsets;
  }
  if (offsets.get(key) !== offset) {
    offsets.set(key, offset);
    notifyPosition$(ctx, key, offset);
  }
}
function getLayoutStoreSeed(ctx, previousIdCache) {
  var _a;
  const state = ctx.state;
  const { data } = state.props;
  const dataLength = getDataLength(state);
  const fallbackSize = getLayoutStorePropEstimatedSize(ctx);
  const sizeEntries = [];
  const canSeedKnownSizes = state.sizesKnown.size > 0;
  const canSeedCachedSizes = state.sizes.size > 0;
  if (!previousIdCache && !canSeedKnownSizes && !canSeedCachedSizes) {
    return { estimatedSize: fallbackSize, sizeEntries };
  }
  const previousData = state.previousData;
  const statePendingDataComparison = state.pendingDataComparison;
  const pendingDataComparison = statePendingDataComparison && statePendingDataComparison.previousData === previousData && statePendingDataComparison.nextData === data ? statePendingDataComparison : void 0;
  let hasDuplicateKey = false;
  let measuredCount = 0;
  let measuredTotalSize = 0;
  const dataLengthDelta = previousData ? dataLength - previousData.length : 0;
  let retainedIndicesByKey;
  const identities = previousIdCache != null ? previousIdCache : state.idCache;
  for (const slot of Object.keys(identities)) {
    const index = Number(slot);
    if (!Number.isInteger(index) || identities[index] === void 0) continue;
    const isIndexInRange = index >= 0 && index < dataLength;
    if (!isIndexInRange && (!previousIdCache || !state.props.hasReliableKeyExtractor)) {
      continue;
    }
    const previousKey = previousIdCache == null ? void 0 : previousIdCache[index];
    const canReusePreviousKey = isIndexInRange && !state.dataChangeKeyExtractorChanged && previousKey !== void 0 && previousData !== void 0 && // A versioned in-place edit makes both arrays show the new item.
    previousData !== data && (previousData[index] === getDataItem(state, index) || (pendingDataComparison == null ? void 0 : pendingDataComparison.byIndex[index]) !== void 0);
    let shouldSeedKey = isIndexInRange;
    let targetIndex = index;
    let key = canReusePreviousKey ? previousKey : isIndexInRange ? getId(state, index) : previousKey;
    if (previousIdCache && !canReusePreviousKey && previousKey !== void 0 && (!isIndexInRange || key !== previousKey)) {
      shouldSeedKey = dataLengthDelta === 0 && isIndexInRange;
      if (dataLengthDelta !== 0) {
        const shiftedIndex = index + dataLengthDelta;
        if (shiftedIndex >= 0 && shiftedIndex < dataLength) {
          const shiftedKey = (_a = state.idCache[shiftedIndex]) != null ? _a : getId(state, shiftedIndex);
          if (shiftedKey === previousKey) {
            shouldSeedKey = true;
            targetIndex = shiftedIndex;
            key = previousKey;
          }
        }
      }
      if (previousData && (key !== previousKey || !shouldSeedKey)) {
        if (!retainedIndicesByKey) {
          const retainedKeys = new Set(Object.values(previousIdCache));
          retainedIndicesByKey = /* @__PURE__ */ new Map();
          const indexedData = getIndexedData(state);
          for (let nextIndex = 0; nextIndex < dataLength; nextIndex++) {
            const nextKey = indexedData.getKey(nextIndex);
            if (retainedKeys.has(nextKey)) {
              if (retainedIndicesByKey.has(nextKey)) {
                return { estimatedSize: fallbackSize, hasDuplicateKey: true, sizeEntries };
              }
              retainedIndicesByKey.set(nextKey, nextIndex);
            }
          }
        }
        const retainedIndex = retainedIndicesByKey.get(previousKey);
        if (retainedIndex !== void 0) {
          shouldSeedKey = true;
          targetIndex = retainedIndex;
          key = previousKey;
        }
      }
    }
    if (!shouldSeedKey || key === void 0) {
      continue;
    }
    if (previousIdCache) {
      state.idCache[targetIndex] = key;
      if (state.indexByKey.get(key) === targetIndex) {
        continue;
      }
      if (state.indexByKey.has(key)) {
        hasDuplicateKey = true;
        break;
      }
      state.indexByKey.set(key, targetIndex);
    }
    const knownSize = canSeedKnownSizes ? state.sizesKnown.get(key) : void 0;
    if (knownSize !== void 0) {
      if (knownSize > 0) {
        measuredCount++;
        measuredTotalSize += knownSize;
      }
      sizeEntries.push({
        index: targetIndex,
        size: knownSize,
        type: "measured"
      });
    } else {
      const cachedSize = canSeedCachedSizes ? state.sizes.get(key) : void 0;
      if (cachedSize !== void 0) {
        sizeEntries.push({
          index: targetIndex,
          size: cachedSize,
          type: "cached"
        });
      }
    }
  }
  return {
    estimatedSize: measuredCount >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS ? measuredTotalSize / measuredCount : fallbackSize,
    hasDuplicateKey,
    sizeEntries
  };
}

// src/core/setSize.ts
function setSize(ctx, itemKey, size, notifyTotalSize = true) {
  var _a;
  const state = ctx.state;
  const { sizes } = state;
  if (!state.layoutStoreRuntime) {
    const diff = size - ((_a = sizes.get(itemKey)) != null ? _a : 0);
    if (diff !== 0) addTotalSize(ctx, itemKey, diff, notifyTotalSize);
  }
  sizes.set(itemKey, size);
}

// src/utils/getItemSize.ts
function getFixedItemLayoutSize(ctx, index, data, resolved) {
  var _a, _b;
  const state = ctx.state;
  const { getFixedItemSize, getItemType } = state.props;
  let size;
  if (getFixedItemSize && data !== void 0) {
    const itemType = (_b = resolved == null ? void 0 : resolved.itemType) != null ? _b : getItemType ? (_a = getItemType(data, index)) != null ? _a : "" : "";
    const fixedSize = (resolved == null ? void 0 : resolved.didResolveFixedItemSize) ? resolved.fixedItemSize : getFixedItemSize(data, index, itemType);
    if (fixedSize !== void 0) {
      size = normalizeLayoutSize(normalizeLayoutSize(fixedSize) + ctx.scrollAxisGap);
    }
  }
  return size;
}
function getKnownOrFixedSize(ctx, key, index, data, resolved) {
  var _a;
  const state = ctx.state;
  let size = key ? state.sizesKnown.get(key) : void 0;
  if (size === void 0 && key) {
    const fixedLayoutSize = getFixedItemLayoutSize(ctx, index, data, resolved);
    if (fixedLayoutSize !== void 0) {
      size = fixedLayoutSize;
      state.sizesKnown.set(key, size);
      (_a = state.fixedItemSizeKeys) != null ? _a : state.fixedItemSizeKeys = /* @__PURE__ */ new Set();
      state.fixedItemSizeKeys.add(key);
    }
  }
  return size;
}
function getKnownOrFixedItemSize(ctx, index, key = getId(ctx.state, index)) {
  const wasKnown = ctx.state.sizesKnown.has(key);
  const size = getKnownOrFixedSize(ctx, key, index, getDataItem(ctx.state, index));
  if (!wasKnown && size !== void 0) {
    setLayoutStoreMeasuredSize(ctx, index, size);
  }
  return size;
}
function areKnownOrFixedItemSizesAvailable(ctx, startIndex, endIndex) {
  for (let index = startIndex; index <= endIndex; index++) {
    if (getKnownOrFixedItemSize(ctx, index) === void 0) {
      return false;
    }
  }
  return true;
}
function getItemSize(ctx, key, index, data, notifyTotalSize, resolved) {
  const state = ctx.state;
  const sizeKnown = state.sizesKnown.get(key);
  if (sizeKnown !== void 0) {
    return sizeKnown;
  }
  const fixedSize = getKnownOrFixedSize(ctx, key, index, data, resolved);
  if (fixedSize !== void 0) {
    setSize(ctx, key, fixedSize, notifyTotalSize);
    return fixedSize;
  }
  const renderedSize = state.sizes.get(key);
  if (renderedSize !== void 0) {
    return renderedSize;
  }
  const size = state.props.estimatedItemSize + ctx.scrollAxisGap;
  setSize(ctx, key, size, notifyTotalSize);
  return size;
}
function getItemSizeAtIndex(ctx, index) {
  if (index === void 0 || index < 0) {
    return void 0;
  }
  const targetId = getId(ctx.state, index);
  return getItemSize(ctx, targetId, index, getDataItem(ctx.state, index));
}

// src/core/fixedLayoutMaterialization.ts
function materializeLayoutStoreItem(ctx, store, index, averageSizeMode) {
  var _a, _b, _c, _d;
  const { state } = ctx;
  const existingKey = state.idCache[index];
  const knownSize = existingKey === void 0 ? void 0 : state.sizesKnown.get(existingKey);
  if (knownSize !== void 0) return store.setMeasuredSize(index, knownSize);
  const item = getDataItem(state, index);
  const itemType = averageSizeMode && item !== void 0 ? (_c = (_b = (_a = state.props).getItemType) == null ? void 0 : _b.call(_a, item, index)) != null ? _c : "" : void 0;
  const fixedSize = getFixedItemLayoutSize(ctx, index, item, itemType === void 0 ? void 0 : { itemType });
  if (fixedSize !== void 0) {
    const didChange = store.setMeasuredSize(index, fixedSize);
    if (existingKey !== void 0) {
      state.sizesKnown.set(existingKey, fixedSize);
      state.sizes.set(existingKey, fixedSize);
      (_d = state.fixedItemSizeKeys) != null ? _d : state.fixedItemSizeKeys = /* @__PURE__ */ new Set();
      state.fixedItemSizeKeys.add(existingKey);
    }
    return didChange;
  }
  if (itemType !== void 0 && store instanceof SparseSequenceLayoutStore) {
    const average = state.averageSizes[itemType];
    if ((average == null ? void 0 : average.num) > 0) {
      const size = roundSize(average.avg);
      if (averageSizeMode === "replace" || size > store.getSize(index)) {
        return store.setCachedSize(index, size);
      }
    } else if (averageSizeMode === "replace") {
      const size = getLayoutStorePropEstimatedSize(ctx);
      if (size > store.getSize(index)) {
        return store.setCachedSize(index, size);
      }
    }
  }
  return false;
}
function materializePrependedPredecessor(ctx, index) {
  var _a;
  const { state } = ctx;
  const store = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  const didChange = store instanceof SparseSequenceLayoutStore && store.findFirstUnknownIndex(index) === index && materializeLayoutStoreItem(ctx, store, index, "grow");
  if (didChange) state.containerSyncAdjust = void 0;
  return didChange;
}
function materializeFixedLayoutStoreRange(ctx, startIndex, endIndex) {
  var _a;
  const state = ctx.state;
  const store = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  let didChange = false;
  if (store && state.props.getFixedItemSize) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(store.length - 1, Math.trunc(endIndex));
    for (let index = start; index <= end; index++) {
      didChange = materializeLayoutStoreItem(ctx, store, index) || didChange;
    }
  }
  if (didChange) state.containerSyncAdjust = void 0;
  return didChange;
}
function materializeFixedLayoutStorePrefix(ctx, index) {
  var _a;
  if (ctx.state.props.dataSource) return materializeFixedLayoutStoreIndex(ctx, index);
  const store = (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
  let didChange = false;
  if (ctx.state.props.getFixedItemSize && (store == null ? void 0 : store.hasIndex(index))) {
    let next = store.findFirstUnmeasuredIndex();
    while (next !== void 0 && next <= index) {
      didChange = materializeFixedLayoutStoreRange(ctx, next, next) || didChange;
      next = store.findFirstUnmeasuredIndex(next + 1);
    }
  }
  return didChange;
}
function materializeFixedLayoutStoreIndex(ctx, index) {
  let didChange = false;
  if (index !== void 0 && Number.isInteger(index)) {
    didChange = materializeFixedLayoutStoreRange(ctx, index, index);
  }
  return didChange;
}
function materializeFixedLayoutStoreRangeAtOffsets(ctx, startOffset, endOffset) {
  var _a, _b;
  const store = (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
  let range = store == null ? void 0 : store.findIndexRangeAtOffsets(startOffset, endOffset);
  let didChange = false;
  if (store && range && ctx.state.props.getFixedItemSize) {
    let materializedEnd = range.start - 1;
    let nextEnd = range.end;
    while (nextEnd > materializedEnd) {
      if (!materializeFixedLayoutStoreRange(ctx, materializedEnd + 1, nextEnd)) break;
      didChange = true;
      materializedEnd = nextEnd;
      range = store.findIndexRangeAtOffsets(startOffset, endOffset);
      nextEnd = (_b = range == null ? void 0 : range.end) != null ? _b : materializedEnd;
    }
  }
  return { didChange, range };
}
function getPublicStartSeekBufferedEnd(ctx, targetOffset, itemOffset) {
  const { state } = ctx;
  const startLimit = EDGE_POSITION_EPSILON - getContentInsetTop(ctx);
  if (itemOffset + state.scrollLength <= 0 || targetOffset > startLimit || getObservedScrollOffset(ctx) <= startLimit) {
    return;
  }
  const totalSize = getContentSize(ctx, Platform.OS === "web" || !isHorizontalRTL(state));
  const scroll = getRenderScrollOffset(ctx, itemOffset, totalSize);
  const drawDistance = getEffectiveDrawDistance(ctx);
  const bufferMultiplier = getRenderBufferMultiplier(state, scroll, drawDistance);
  const bufferTop = drawDistance * (2 - bufferMultiplier);
  const bufferBottom = drawDistance * bufferMultiplier;
  const scrollStart = state.props.hasExternalScroll ? scroll : Math.max(0, scroll);
  return getBufferedRenderEnd(
    state,
    getRenderViewportEnd(state, scroll, scrollStart, targetOffset),
    scrollStart,
    bufferTop,
    bufferBottom
  );
}
function materializeStartSeekPrefix(ctx, range) {
  var _a;
  const { state } = ctx;
  const store = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  if (!state.props.dataSource || !state.props.getItemType || !(store instanceof SparseSequenceLayoutStore) || store.getEstimatedSize() === 0 || Object.keys(state.averageSizes).length === 0) {
    return false;
  }
  const bufferedEnd = typeof range === "number" ? range : getPublicStartSeekBufferedEnd(ctx, range.targetOffset, range.itemOffset);
  if (bufferedEnd === void 0) return false;
  let didChange = false;
  for (let index = store.findFirstUnknownIndex(); index !== void 0 && store.getOffset(index) <= bufferedEnd; index = store.findFirstUnknownIndex(index + 1)) {
    didChange = materializeLayoutStoreItem(ctx, store, index, "replace") || didChange;
  }
  if (didChange) state.containerSyncAdjust = void 0;
  return didChange;
}
var FIXED_SIZE_SAMPLE_COUNT = 20;
function sampleFixedItemSizes(ctx) {
  var _a;
  const state = ctx.state;
  const store = !state.props.dataSource ? (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store : void 0;
  const isFirstSample = (store == null ? void 0 : store.getMeasuredCount()) === 0;
  let totalSize = 0;
  let areAllFixed = true;
  const num = Math.min(FIXED_SIZE_SAMPLE_COUNT, getDataLength(state));
  for (let i = 0; i < num; i++) {
    let fixedSize;
    if (store && i < store.length) {
      if (store.findFirstUnmeasuredIndex(i) === i) materializeFixedLayoutStoreIndex(ctx, i);
      if (store.findFirstUnmeasuredIndex(i) !== i) fixedSize = store.getSize(i);
    } else {
      const item = getDataItem(state, i);
      fixedSize = item !== void 0 ? getFixedItemLayoutSize(ctx, i, item) : void 0;
    }
    areAllFixed && (areAllFixed = fixedSize !== void 0);
    totalSize += fixedSize != null ? fixedSize : state.props.estimatedItemSize + ctx.scrollAxisGap;
  }
  const averageItemSize = totalSize / num;
  if (areAllFixed && isFirstSample && averageItemSize > 0) store.setEstimatedSize(averageItemSize);
  return averageItemSize;
}

// src/core/calculateOffsetForIndex.ts
function calculateOffsetForIndex(ctx, index) {
  var _a;
  return (_a = getLayoutOffset(ctx, index)) != null ? _a : 0;
}

// src/core/mvcp.ts
var MVCP_POSITION_EPSILON = 0.1;
var MVCP_ANCHOR_LOCK_TTL_MS = 300;
var MVCP_ANCHOR_LOCK_QUIET_PASSES_TO_RELEASE = 2;
var NATIVE_END_CLAMP_EPSILON = 1;
function resolveAnchorLock(state, enableMVCPAnchorLock, mvcpData, now) {
  if (!enableMVCPAnchorLock) {
    state.mvcpAnchorLock = void 0;
    return void 0;
  }
  const lock = state.mvcpAnchorLock;
  if (!lock) {
    return void 0;
  }
  const isExpired = now > lock.expiresAt;
  const isMissing = state.indexByKey.get(lock.id) === void 0;
  if (isExpired || isMissing || !mvcpData) {
    state.mvcpAnchorLock = void 0;
    return void 0;
  }
  return lock;
}
function updateAnchorLock(state, params) {
  if (Platform.OS === "web") {
    const { anchorId, anchorPosition, dataChanged, now, positionDiff } = params;
    const enableMVCPAnchorLock = !!dataChanged || !!state.mvcpAnchorLock;
    const mvcpData = state.props.maintainVisibleContentPosition.data;
    if (!enableMVCPAnchorLock || !mvcpData || state.scrollingTo || !anchorId || anchorPosition === void 0) {
      return;
    }
    const existingLock = state.mvcpAnchorLock;
    const quietPasses = !dataChanged && Math.abs(positionDiff) <= MVCP_POSITION_EPSILON && (existingLock == null ? void 0 : existingLock.id) === anchorId ? existingLock.quietPasses + 1 : 0;
    if (!dataChanged && quietPasses >= MVCP_ANCHOR_LOCK_QUIET_PASSES_TO_RELEASE) {
      state.mvcpAnchorLock = void 0;
      return;
    }
    state.mvcpAnchorLock = {
      expiresAt: now + MVCP_ANCHOR_LOCK_TTL_MS,
      id: anchorId,
      position: anchorPosition,
      quietPasses
    };
  }
}
function shouldQueueNativeMVCPAdjust(dataChanged, state, positionDiff, prevTotalSize, prevScroll, scrollTarget) {
  if (!dataChanged || Platform.OS === "web" || !state.props.maintainVisibleContentPosition.data || scrollTarget !== void 0 || positionDiff >= -MVCP_POSITION_EPSILON) {
    return false;
  }
  const distanceFromEnd = prevTotalSize - prevScroll - state.scrollLength;
  return distanceFromEnd < Math.abs(positionDiff) - MVCP_POSITION_EPSILON;
}
function getPredictedNativeClamp(ctx, unresolvedAmount, totalSize) {
  if (Math.abs(unresolvedAmount) <= MVCP_POSITION_EPSILON) {
    return 0;
  }
  const state = ctx.state;
  const maxScroll = getScrollRangeEnd(ctx, totalSize);
  const clampDelta = maxScroll - state.scroll;
  if (unresolvedAmount < 0) {
    return Math.max(unresolvedAmount, Math.min(0, clampDelta));
  }
  if (unresolvedAmount > 0) {
    return Math.min(unresolvedAmount, Math.max(0, clampDelta));
  }
  return 0;
}
function getProgressTowardAmount(targetDelta, nativeDelta) {
  return targetDelta < 0 ? -nativeDelta : nativeDelta;
}
function settlePendingNativeMVCPAdjust(ctx, remainingAfterManual, nativeDelta) {
  const state = ctx.state;
  state.pendingNativeMVCPAdjust = void 0;
  const remaining = remainingAfterManual - nativeDelta;
  if (Math.abs(remaining) > MVCP_POSITION_EPSILON) {
    requestAdjust(ctx, remaining, "data");
  }
}
function maybeApplyPredictedNativeMVCPAdjust(ctx) {
  const state = ctx.state;
  const pending = state.pendingNativeMVCPAdjust;
  if (!pending || Math.abs(pending.manualApplied) > MVCP_POSITION_EPSILON) {
    return;
  }
  const totalSize = getContentSize(ctx);
  const predictedNativeClamp = getPredictedNativeClamp(ctx, pending.amount, totalSize);
  if (Math.abs(predictedNativeClamp) <= MVCP_POSITION_EPSILON) {
    return;
  }
  const manualDesired = pending.amount - predictedNativeClamp;
  if (Math.abs(manualDesired) <= MVCP_POSITION_EPSILON) {
    return;
  }
  pending.manualApplied = manualDesired;
  requestAdjust(ctx, manualDesired, "data");
  pending.furthestProgressTowardAmount = 0;
}
function resolvePendingNativeMVCPAdjust(ctx, newScroll) {
  const state = ctx.state;
  const pending = state.pendingNativeMVCPAdjust;
  if (!pending) {
    return false;
  }
  const remainingAfterManual = pending.amount - pending.manualApplied;
  const nativeDelta = newScroll - (pending.startScroll + pending.manualApplied);
  const isWrongDirection = remainingAfterManual < 0 && nativeDelta > MVCP_POSITION_EPSILON || remainingAfterManual > 0 && nativeDelta < -MVCP_POSITION_EPSILON;
  const progressTowardAmount = getProgressTowardAmount(remainingAfterManual, nativeDelta);
  if (Math.abs(remainingAfterManual) <= MVCP_POSITION_EPSILON) {
    state.pendingNativeMVCPAdjust = void 0;
    return true;
  }
  if (isWrongDirection) {
    state.pendingNativeMVCPAdjust = void 0;
    return false;
  }
  if (progressTowardAmount + MVCP_POSITION_EPSILON >= Math.abs(remainingAfterManual)) {
    settlePendingNativeMVCPAdjust(ctx, remainingAfterManual, nativeDelta);
    return true;
  }
  const expectedNativeClampScroll = getScrollRangeEnd(ctx);
  const distanceToClamp = Math.abs(newScroll - expectedNativeClampScroll);
  const isAtExpectedNativeClamp = distanceToClamp <= NATIVE_END_CLAMP_EPSILON;
  if (isAtExpectedNativeClamp) {
    settlePendingNativeMVCPAdjust(ctx, remainingAfterManual, nativeDelta);
    return true;
  }
  if (state.pendingMaintainScrollAtEnd && peek$(ctx, "isWithinMaintainScrollAtEndThreshold") && progressTowardAmount > MVCP_POSITION_EPSILON) {
    settlePendingNativeMVCPAdjust(ctx, remainingAfterManual, nativeDelta);
    return true;
  }
  if (progressTowardAmount > pending.furthestProgressTowardAmount + MVCP_POSITION_EPSILON) {
    pending.furthestProgressTowardAmount = progressTowardAmount;
    return false;
  }
  if (pending.furthestProgressTowardAmount > MVCP_POSITION_EPSILON && progressTowardAmount < pending.furthestProgressTowardAmount - MVCP_POSITION_EPSILON) {
    state.pendingNativeMVCPAdjust = void 0;
    return false;
  }
  return false;
}
function prepareMVCP(ctx, dataChanged, adjustmentSource, prependedCount = 0, idsInView = ctx.state.idsInView) {
  var _a, _b, _c, _d, _e, _f;
  const state = ctx.state;
  const { props } = state;
  const {
    maintainVisibleContentPosition: {
      autoscrollToTopThreshold,
      data: mvcpData,
      size: mvcpScroll,
      shouldRestorePosition
    }
  } = props;
  const isWeb = Platform.OS === "web";
  const prefersTrailingAnchor = props.alignItemsAtEnd && props.maintainScrollAtEnd;
  const anchorsRetainedPrepend = !isWeb && prefersTrailingAnchor && !state.scrollingTo && prependedCount > 0;
  const anchorCandidateIds = prefersTrailingAnchor && !anchorsRetainedPrepend ? [...idsInView].reverse() : idsInView;
  const now = Date.now();
  const enableMVCPAnchorLock = isWeb && (!!dataChanged || !!state.mvcpAnchorLock);
  const scrollingTo = state.scrollingTo;
  if ((scrollingTo == null ? void 0 : scrollingTo.key) !== void 0) {
    const nextIndex = state.indexByKey.get(scrollingTo.key);
    if (nextIndex !== void 0) scrollingTo.index = nextIndex;
  }
  if (isWeb && dataChanged && ((_a = state.scrollRequest) == null ? void 0 : _a.end) && scrollingTo === void 0) {
    state.mvcpAnchorLock = void 0;
    return void 0;
  }
  const anchorLock = isWeb ? resolveAnchorLock(state, enableMVCPAnchorLock, mvcpData, now) : void 0;
  let prevPosition;
  let targetId;
  const idsInViewWithPositions = [];
  const scrollTarget = scrollingTo == null ? void 0 : scrollingTo.index;
  const scrollingToViewPosition = scrollingTo == null ? void 0 : scrollingTo.viewPosition;
  const isEndAnchoredScrollTarget = scrollTarget !== void 0 && getDataLength(state) > 0 && scrollTarget >= getDataLength(state) - 1 && (scrollingToViewPosition != null ? scrollingToViewPosition : 0) > 0;
  if (dataChanged && ((_b = state.visibleContentAnchor) == null ? void 0 : _b.sizeOnly)) {
    state.visibleContentAnchor = void 0;
  }
  const explicitAnchor = state.visibleContentAnchor;
  const shouldMVCP = !!explicitAnchor || (dataChanged ? mvcpData : mvcpScroll);
  const indexByKey = state.indexByKey;
  const prevScroll = state.scroll;
  const prevTotalSize = getContentSize(ctx);
  if (shouldMVCP) {
    if (!isWeb && state.pendingNativeMVCPAdjust && scrollTarget === void 0) {
      maybeApplyPredictedNativeMVCPAdjust(ctx);
      return void 0;
    }
    if (explicitAnchor && scrollTarget === void 0) {
      targetId = explicitAnchor.key;
      prevPosition = state.scroll - explicitAnchor.offset;
    } else if (anchorLock && scrollTarget === void 0) {
      targetId = anchorLock.id;
      prevPosition = anchorLock.position;
    } else if (scrollTarget !== void 0) {
      if (!IsNewArchitecture && (scrollingTo == null ? void 0 : scrollingTo.isInitialScroll)) {
        return void 0;
      }
      targetId = (_c = scrollingTo == null ? void 0 : scrollingTo.key) != null ? _c : getId(state, scrollTarget);
    } else if (idsInView.length > 0 && state.didContainersLayout && !dataChanged) {
      targetId = anchorCandidateIds.find((id) => indexByKey.get(id) !== void 0);
    }
    if (dataChanged && idsInView.length > 0 && state.didContainersLayout) {
      for (const id of anchorCandidateIds) {
        const index = indexByKey.get(id);
        if (index !== void 0) {
          const previousSourcePosition = (_d = state.dataSourceAnchorPositions) == null ? void 0 : _d.get(id);
          if (anchorsRetainedPrepend && (index < prependedCount || previousSourcePosition === void 0)) {
            continue;
          }
          const position = previousSourcePosition != null ? previousSourcePosition : getLayoutOffset(ctx, index);
          if (position !== void 0) {
            idsInViewWithPositions.push({ id, position });
          }
        }
      }
    }
    if (targetId !== void 0 && prevPosition === void 0) {
      const targetIndex = indexByKey.get(targetId);
      if (targetIndex !== void 0) {
        prevPosition = (_f = (_e = state.dataSourceAnchorPositions) == null ? void 0 : _e.get(targetId)) != null ? _f : getLayoutOffset(ctx, targetIndex);
      }
    }
    return (materializeAnchorRange) => {
      var _a2, _b2, _c2;
      if (scrollTarget !== void 0 && state.scrollingTo !== scrollingTo) {
        return;
      }
      let positionDiff = 0;
      let anchorIdForLock = anchorLock == null ? void 0 : anchorLock.id;
      let anchorPositionForLock;
      let skipTargetAnchor = false;
      const data = (_a2 = getLegacyData(state)) != null ? _a2 : [];
      const shouldValidateLockedAnchor = isWeb && dataChanged && mvcpData && scrollTarget === void 0 && targetId !== void 0 && (anchorLock == null ? void 0 : anchorLock.id) === targetId && shouldRestorePosition !== void 0;
      if (shouldValidateLockedAnchor && targetId !== void 0) {
        const index = indexByKey.get(targetId);
        if (index !== void 0) {
          const item = getDataItem(state, index);
          skipTargetAnchor = item === void 0 || !shouldRestorePosition(item, index, data);
          if (skipTargetAnchor && (anchorLock == null ? void 0 : anchorLock.id) === targetId) {
            state.mvcpAnchorLock = void 0;
          }
        }
      }
      const shouldUseFallbackVisibleAnchor = dataChanged && mvcpData && scrollTarget === void 0 && (() => {
        if (targetId === void 0 || skipTargetAnchor) {
          return true;
        }
        const targetIndex = indexByKey.get(targetId);
        return targetIndex === void 0 || getLayoutOffset(ctx, targetIndex) === void 0;
      })();
      if (shouldUseFallbackVisibleAnchor) {
        for (let i = 0; i < idsInViewWithPositions.length; i++) {
          const { id, position } = idsInViewWithPositions[i];
          const index = indexByKey.get(id);
          if (index !== void 0 && shouldRestorePosition) {
            const item = getDataItem(state, index);
            if (item === void 0 || !shouldRestorePosition(item, index, data)) {
              continue;
            }
          }
          const newPosition = getLayoutOffset(ctx, index);
          if (newPosition !== void 0) {
            positionDiff = newPosition - position;
            anchorIdForLock = id;
            anchorPositionForLock = newPosition;
            break;
          }
        }
      }
      if (!skipTargetAnchor && targetId !== void 0 && prevPosition !== void 0) {
        const targetIndex = indexByKey.get(targetId);
        const newPosition = getLayoutOffset(ctx, targetIndex);
        if (newPosition !== void 0) {
          if ((scrollingTo == null ? void 0 : scrollingTo.key) === targetId) scrollingTo.index = targetIndex;
          const totalSize = getContentSize(ctx);
          let diff = newPosition - prevPosition;
          if (diff !== 0 && isEndAnchoredScrollTarget && state.scroll + state.scrollLength > totalSize) {
            if (diff > 0) {
              diff = Math.max(0, totalSize - state.scroll - state.scrollLength);
            } else {
              const maxScroll = getScrollRangeEnd(ctx, totalSize);
              state.scroll = maxScroll;
              state.scrollPending = maxScroll;
              diff = 0;
            }
          }
          positionDiff = diff;
          anchorIdForLock = targetId;
          anchorPositionForLock = newPosition;
        }
      }
      if (scrollingTo && scrollingToViewPosition !== void 0 && (scrollingToViewPosition > 0 || scrollingTo.viewPositionFallback)) {
        const targetIndex = scrollingTo.index;
        const newSize = getItemSize(
          ctx,
          getId(state, targetIndex),
          targetIndex,
          getDataItem(state, targetIndex)
        );
        const prevSize = scrollingTo.itemSize;
        if (prevSize !== void 0 && newSize !== prevSize) {
          if (scrollingTo.viewPositionFallback) {
            const viewport = state.scrollLength - getContentInsetTop(ctx) - getContentInsetEnd(ctx);
            const previousSpace = viewport - Math.max(0, prevSize - ctx.scrollAxisGap);
            const nextSpace = viewport - Math.max(0, newSize - ctx.scrollAxisGap);
            positionDiff += getViewPositionOffset(
              nextSpace,
              scrollingToViewPosition,
              scrollingTo.viewPositionFallback
            ) - getViewPositionOffset(
              previousSpace,
              scrollingToViewPosition,
              scrollingTo.viewPositionFallback
            );
          } else {
            positionDiff += (newSize - prevSize) * scrollingToViewPosition;
          }
          scrollingTo.itemSize = newSize;
        }
      }
      if (materializeAnchorRange && anchorIdForLock !== void 0 && anchorPositionForLock !== void 0) {
        const anchorIndex = indexByKey.get(anchorIdForLock);
        const positionBefore = anchorPositionForLock;
        materializeAnchorRange(
          () => {
            var _a3;
            return positionDiff + ((_a3 = getLayoutOffset(ctx, anchorIndex)) != null ? _a3 : positionBefore) - positionBefore;
          },
          anchorIndex
        );
        const position = getLayoutOffset(ctx, anchorIndex);
        if (position !== void 0) {
          positionDiff += position - anchorPositionForLock;
          anchorPositionForLock = position;
        }
      }
      updateAnchorLock(state, {
        anchorId: anchorIdForLock,
        anchorPosition: anchorPositionForLock,
        dataChanged,
        now,
        positionDiff
      });
      const mode = getScrollCorrectionMode(ctx, dataChanged, adjustmentSource);
      if (mode === "end") positionDiff = getEndCorrection(ctx);
      if (Platform.OS === "android" && !dataChanged && scrollTarget === void 0) {
        const maxScroll = getScrollRangeEnd(ctx);
        if (state.scroll > maxScroll + MVCP_POSITION_EPSILON) {
          const targetScroll = Math.max(0, Math.min(state.scroll + positionDiff, maxScroll));
          state.scroll = maxScroll;
          state.scrollPending = maxScroll;
          positionDiff = targetScroll - maxScroll;
        }
      }
      if (shouldQueueNativeMVCPAdjust(dataChanged, state, positionDiff, prevTotalSize, prevScroll, scrollTarget)) {
        state.pendingNativeMVCPAdjust = {
          amount: positionDiff,
          furthestProgressTowardAmount: 0,
          manualApplied: 0,
          startScroll: prevScroll
        };
        maybeApplyPredictedNativeMVCPAdjust(ctx);
        return;
      }
      if (Math.abs(positionDiff) > MVCP_POSITION_EPSILON) {
        if ((scrollingTo == null ? void 0 : scrollingTo.animated) && adjustmentSource === "item-size" && (Platform.OS === "android" || state.scroll + positionDiff < -getContentInsetTop(ctx))) {
          return;
        }
        if (mode === "defer") return;
        const isDataAdjustment = dataChanged && mvcpData;
        const autoscrollToStart = isWeb && isDataAdjustment && autoscrollToTopThreshold !== void 0 && mode !== "end" && !state.scrollingTo && !hasNativeScrollToStart(ctx) && ((_c2 = (_b2 = state.refScroller.current) == null ? void 0 : _b2.isScrollInRange) == null ? void 0 : _c2.call(_b2)) !== false && getObservedScrollOffset(ctx, prevScroll) <= autoscrollToTopThreshold;
        requestAdjust(ctx, positionDiff, isDataAdjustment ? "data" : adjustmentSource);
        if (autoscrollToStart) {
          state.scheduledWork.frame(() => {
            var _a3;
            if (!state.scrollingTo && !((_a3 = state.scrollRequest) == null ? void 0 : _a3.end) && !hasNativeScrollToStart(ctx)) {
              state.mvcpAnchorLock = void 0;
              ctx.scrollTo({ animated: true, offset: 0 });
            }
          }, "mvcpAutoscrollToStart");
        }
      }
    };
  }
}

// src/platform/flushSync.native.ts
var flushSync = (fn) => {
  fn();
};

// src/utils/isInMVCPActiveMode.native.ts
function isInMVCPActiveMode(state) {
  return state.dataChangeNeedsScrollUpdate;
}

// src/core/updateScroll.ts
function needsStickyRecalculation(ctx) {
  var _a, _b;
  const { state } = ctx;
  const { stickyHeaderIndicesArr, stickyHeaderIndicesSet } = state.props;
  if (stickyHeaderIndicesArr.length === 0 && !state.stickyScrollRange) return false;
  const layout = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  if (!layout || ((_b = state.initialScroll) == null ? void 0 : _b.bootstrap) || !state.queuedInitialLayout && hasActiveInitialScroll(state)) {
    return false;
  }
  const activeIndex = peek$(ctx, "activeStickyIndex");
  if (stickyHeaderIndicesArr.length === 0) return activeIndex >= 0;
  const range = state.stickyScrollRange;
  if ((range == null ? void 0 : range.indices) !== stickyHeaderIndicesSet || range.layoutLength !== layout.length || range.currentIndex !== activeIndex) {
    return true;
  }
  const current = getLayoutOffsetForStore(layout, range.currentIndex);
  const next = getLayoutOffsetForStore(layout, range.nextIndex);
  if (current === void 0 && next === void 0) return false;
  const totalSize = getContentSize(ctx, Platform.OS === "web" || !isHorizontalRTL(state));
  const scroll = getRenderScrollOffset(ctx, getItemSpaceOffset(ctx, state.scroll), totalSize);
  return current !== void 0 && scroll < current || next !== void 0 && scroll >= next;
}
function isWebScrollAwayFromEnd(ctx, newScroll, previousComparableScroll, previousNativeScroll) {
  var _a;
  const { state } = ctx;
  const { scrollingTo } = state;
  return Platform.OS === "web" && newScroll < previousComparableScroll - 1 && !state.pendingNativeMVCPAdjust && (!scrollingTo || (scrollingTo.isInitialScroll || scrollingTo.isScrollToEnd) && newScroll < ((_a = scrollingTo.targetOffset) != null ? _a : scrollingTo.offset) - 1) && (!hasActiveInitialScroll(state) && !scrollingTo || newScroll < (previousNativeScroll != null ? previousNativeScroll : newScroll) - 1);
}
function updateScroll(ctx, newScroll, forceUpdate, options) {
  var _a, _b, _c, _d, _e;
  const state = ctx.state;
  const { ignoreScrollFromMVCP, lastScrollAdjustForHistory, scrollAdjustHandler, scrollHistory, scrollingTo } = state;
  const prevScroll = state.scroll;
  if ((options == null ? void 0 : options.markHasScrolled) !== false) {
    state.hasScrolled = true;
  }
  const currentTime = Date.now();
  state.lastBatchingAction = currentTime;
  const adjust = scrollAdjustHandler.getAdjust();
  const adjustChanged = lastScrollAdjustForHistory !== void 0 && Math.abs(adjust - lastScrollAdjustForHistory) > 0.1;
  if (adjustChanged || (options == null ? void 0 : options.nativeGeometryChanged)) {
    scrollHistory.length = 0;
  }
  if (options == null ? void 0 : options.nativeGeometryChanged) {
    state.scrollForNextCalculateItemsInView = void 0;
  }
  state.lastScrollAdjustForHistory = adjust;
  if (scrollingTo === void 0 && !(scrollHistory.length === 0 && newScroll === state.scroll)) {
    if (!adjustChanged && !(options == null ? void 0 : options.nativeGeometryChanged)) {
      scrollHistory.push({ scroll: newScroll, time: currentTime });
    }
  }
  if (scrollHistory.length > 5) {
    scrollHistory.shift();
  }
  if (ignoreScrollFromMVCP && !scrollingTo) {
    const { lt, gt } = ignoreScrollFromMVCP;
    if (lt && newScroll < lt || gt && newScroll > gt) {
      state.ignoreScrollFromMVCPIgnored = true;
      return;
    }
  }
  state.scroll = newScroll;
  state.scrollTime = currentTime;
  const previousComparableScroll = Platform.OS === "web" && (options == null ? void 0 : options.fromNativeScrollEvent) && newScroll < prevScroll ? Math.min(prevScroll, (_c = (_b = (_a = state.refScroller.current) == null ? void 0 : _a.getMaxScrollOffset) == null ? void 0 : _b.call(_a)) != null ? _c : prevScroll) : prevScroll;
  const scrollDelta = Math.abs(newScroll - prevScroll);
  const isUserScrollEvent = !!(options == null ? void 0 : options.fromNativeScrollEvent) && scrollDelta > 0.1 && (Platform.OS !== "web" || !hasActiveInitialScroll(state) && Math.abs(newScroll - previousComparableScroll) > 0.1) && !adjustChanged && scrollingTo === void 0 && !state.pendingNativeMVCPAdjust;
  if (isUserScrollEvent && !(options == null ? void 0 : options.nativeGeometryChanged)) {
    state.scrollBufferDirection = newScroll > prevScroll ? 1 : -1;
  }
  const didCancelMaintainScrollAtEnd = !!(state.maintainingScrollAtEnd || state.pendingMaintainScrollAtEnd || peek$(ctx, "isFollowingEnd")) && (Platform.OS === "web" ? !!(options == null ? void 0 : options.fromNativeScrollEvent) && isWebScrollAwayFromEnd(ctx, newScroll, previousComparableScroll, options.previousNativeScroll) : isUserScrollEvent && !(options == null ? void 0 : options.nativeGeometryChanged) && !state.maintainingScrollAtEnd && !state.pendingMaintainScrollAtEnd && !state.isDragging && state.userScrollContentSize === void 0 && getContentSize(ctx) - newScroll - state.scrollLength > Math.max(
    EDGE_POSITION_EPSILON,
    ((_d = state.props.maintainScrollAtEndThreshold) != null ? _d : 0) * state.scrollLength
  ));
  if (didCancelMaintainScrollAtEnd) {
    if (Platform.OS === "web") {
      ctx.interruptUserScroll();
    } else {
      interruptMaintainScrollAtEnd(ctx);
    }
  }
  if (isUserScrollEvent) {
    state.visibleContentAnchor = void 0;
    if (!state.isDragging && !state.isMomentumScrolling && state.userScrollContentSize === void 0 && newScroll > prevScroll && getContentSize(ctx) - newScroll - state.scrollLength <= 1) {
      state.endFollowInterrupted = false;
      if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
    }
  }
  const pendingStartEdgeSeek = state.pendingStartEdgeSeek;
  let allowedEdge;
  if ((options == null ? void 0 : options.fromNativeScrollEvent) && pendingStartEdgeSeek) {
    pendingStartEdgeSeek.observedOffset = newScroll;
    allowedEdge = takeStartEdgeSeekAllowance(ctx);
  } else if (isUserScrollEvent) {
    allowedEdge = beginReachedEdgeUserScroll(ctx, newScroll - prevScroll);
  }
  const didResolvePendingNativeMVCPAdjust = resolvePendingNativeMVCPAdjust(ctx, newScroll);
  const scrollLength = state.scrollLength;
  const isLargeUserScrollJump = scrollLength > 0 && scrollingTo === void 0 && scrollDelta > scrollLength && !state.pendingNativeMVCPAdjust;
  if (state.synchronousScrollActive && isLargeUserScrollJump) scrollHistory.length = 0;
  const lastCalculated = state.scrollLastCalculate;
  const useAggressiveItemRecalculation = isInMVCPActiveMode(state);
  const shouldUpdateRange = useAggressiveItemRecalculation || didResolvePendingNativeMVCPAdjust || didCancelMaintainScrollAtEnd || allowedEdge !== void 0 || (options == null ? void 0 : options.nativeGeometryChanged) || forceUpdate || lastCalculated === void 0 || Math.abs(state.scroll - lastCalculated) > 2;
  const shouldUpdate = shouldUpdateRange || needsStickyRecalculation(ctx);
  const scrollVelocity = shouldUpdate || state.props.adaptiveRender ? getScrollVelocity(state) : 0;
  updateAdaptiveRender(ctx, scrollVelocity, { forceLight: isLargeUserScrollJump });
  if (shouldUpdate) {
    state.scrollLastCalculate = state.scroll;
    state.ignoreScrollFromMVCPIgnored = false;
    if ((scrollingTo == null ? void 0 : scrollingTo.animated) && (options == null ? void 0 : options.fromNativeScrollEvent)) {
      if (Platform.OS === "ios") scrollingTo.previousScrollDelta = state.lastScrollDelta;
      state.lastScrollDelta = scrollDelta;
    }
    const runCalculateItems = () => {
      var _a2;
      const calculateItemsParams = {
        doMVCP: scrollingTo !== void 0,
        scrollVelocity
      };
      if (options == null ? void 0 : options.preparingIndex) calculateItemsParams.preparingIndex = true;
      if (isLargeUserScrollJump) {
        calculateItemsParams.drawDistanceMode = "visible-first";
        const previousNativeScroll = options == null ? void 0 : options.previousNativeScroll;
        if (isUserScrollEvent && Platform.OS !== "web" && state.didFinishInitialScroll && !state.props.hasExternalScroll && !(options == null ? void 0 : options.nativeGeometryChanged) && !ignoreScrollFromMVCP && !pendingStartEdgeSeek && (!state.didDataChange || state.layoutDataChangeEpoch === state.dataChangeEpoch) && previousNativeScroll !== void 0 && previousNativeScroll - newScroll > scrollLength && Math.abs(getDistanceFromStart(ctx, newScroll)) <= EDGE_POSITION_EPSILON && getDistanceFromStart(ctx, previousNativeScroll) > EDGE_POSITION_EPSILON) {
          calculateItemsParams.nativeStartEdgeJump = true;
          const firstPosition = getLayoutOffset(ctx, 0);
          if (state.props.maintainVisibleContentPosition.size && firstPosition !== void 0) {
            state.visibleContentAnchor = {
              key: getDataKey(state, 0),
              offset: newScroll - firstPosition,
              sizeOnly: true
            };
          }
        }
      }
      (_a2 = state.triggerCalculateItemsInView) == null ? void 0 : _a2.call(state, calculateItemsParams);
      checkThresholds(ctx, allowedEdge);
    };
    if (isLargeUserScrollJump) {
      state.mvcpAnchorLock = void 0;
      state.pendingNativeMVCPAdjust = void 0;
      state.userScrollAnchorReset = { keys: /* @__PURE__ */ new Set() };
      state.scheduledWork.cancel("mvcpRecalculate");
      if (options == null ? void 0 : options.fromLayoutClamp) runCalculateItems();
      else flushSync(runCalculateItems);
      scheduleFullDrawDistancePrewarm(ctx);
    } else {
      runCalculateItems();
    }
    const shouldMaintainScrollAtEndAfterPendingSettle = !!state.pendingMaintainScrollAtEnd || !!((_e = state.props.maintainScrollAtEnd) == null ? void 0 : _e.onDataChange);
    if (didResolvePendingNativeMVCPAdjust && shouldMaintainScrollAtEndAfterPendingSettle) {
      state.pendingMaintainScrollAtEnd = false;
      ctx.doMaintainScrollAtEnd();
    }
    state.dataChangeNeedsScrollUpdate = false;
  } else {
    checkThresholds(ctx, allowedEdge);
  }
}

// src/core/cancelScroll.ts
function cancelScroll(ctx, stopAnimation = true, commitAdjust = true, inputDelta = 0, cancelledOffset) {
  var _a, _b, _c, _d, _e, _f;
  const { state } = ctx;
  const source = (_a = state.scrollingTo) == null ? void 0 : _a.sourceViewport ;
  const observed = cancelledOffset != null ? cancelledOffset : getObservedScrollOffset(
    ctx,
    (_d = (_c = (_b = source == null ? void 0 : source.origin) == null ? void 0 : _b.offset) != null ? _c : source == null ? void 0 : source.offset) != null ? _d : peek$(ctx, "scrollAdjustPending") ? state.scrollPending : void 0
  );
  const wasAnimating = cancelledOffset !== void 0 || !!((_e = state.scrollingTo) == null ? void 0 : _e.animated) || !!((_f = state.scrollRequest) == null ? void 0 : _f.stopAnimation);
  const stopped = wasAnimating && stopAnimation;
  const stopOffset = stopped && inputDelta ? clampScrollOffset(ctx, observed + inputDelta) : observed;
  releaseScrollOwners(ctx, true);
  state.scrollPending = stopOffset;
  const ignoreScrollFromMVCP = state.ignoreScrollFromMVCP;
  if (peek$(ctx, "scrollAdjustPending")) state.ignoreScrollFromMVCP = void 0;
  updateScroll(ctx, stopOffset, true, { markHasScrolled: false });
  state.ignoreScrollFromMVCP = ignoreScrollFromMVCP;
  if (stopped) stopScrollAnimation(ctx, observed, inputDelta);
  if (commitAdjust) state.scrollAdjustHandler.commitPendingAdjust();
  else state.scrollAdjustHandler.supersedePendingAdjust();
  return stopped;
}
function stopScrollAnimation(ctx, observed = getObservedScrollOffset(ctx), inputDelta = 0) {
  var _a, _b;
  const { state } = ctx;
  const scroller = state.refScroller.current;
  const offset = observed + inputDelta;
  const x = !state.props.horizontal ? 0 : inputDelta ? getNativeScrollPoint(ctx, offset).x : (_b = (_a = scroller == null ? void 0 : scroller.getCurrentScrollOffset) == null ? void 0 : _a.call(scroller)) != null ? _b : getNativeScrollPoint(ctx, observed).x;
  scroller == null ? void 0 : scroller.scrollTo({ animated: false, x, y: state.props.horizontal ? 0 : offset });
}
function releaseScrollOwners(ctx, supersedeInitial) {
  const { state } = ctx;
  cancelNativeScrollToStart(ctx);
  interruptMaintainScrollAtEnd(ctx);
  cancelImperativeScroll(state);
  state.pendingEndMeasurements = void 0;
  state.visibleContentAnchor = void 0;
  if (supersedeInitial) supersedeInitialScroll(ctx);
  clearPreservedInitialScrollTarget(state);
  syncScrollActive(ctx);
}
function interruptUserScroll(ctx, inputDelta = 0, cancelledAnimationOffset) {
  var _a;
  if (ctx.state.scrollingTo || ((_a = ctx.state.scrollRequest) == null ? void 0 : _a.waiting) || ctx.state.initialScroll && !ctx.state.didFinishInitialScroll) {
    return cancelScroll(ctx, Platform.OS === "web", true, inputDelta, cancelledAnimationOffset) && inputDelta !== 0;
  }
  releaseScrollOwners(ctx, false);
  return false;
}

// src/core/scrollRequestTracker.ts
function supersedeInstantScroll(ctx, request) {
  var _a, _b, _c;
  const { state } = ctx;
  const source = (_a = state.scrollingTo) == null ? void 0 : _a.sourceViewport;
  const prior = (_b = state.scrollRequest) == null ? void 0 : _b.supersededOffsets;
  if (source == null ? void 0 : source.awaitingCommit) {
    cancelScroll(ctx, false, false, 0, source.offset);
    request.supersededOffsets = prior;
  } else if (source) {
    const { scroll } = state;
    request.supersededOffsets = {
      max: prior ? Math.max(prior.max, scroll) : scroll,
      min: prior ? Math.min(prior.min, scroll) : scroll,
      origin: (_c = prior == null ? void 0 : prior.origin) != null ? _c : source.offset
    };
  }
}
function getScrollRequestTracker(ctx) {
  if (!ctx.scrollRequestTracker) {
    const start = (resolve, isInternal = false) => {
      var _a, _b, _c, _d, _e;
      const { state } = ctx;
      const previous = state.scrollRequest;
      const request = { resolve, waiting: true };
      if (!isInternal) {
        (_a = state.scrollPreparation) == null ? void 0 : _a.release();
        state.pendingStartEdgeSeek = void 0;
        if ((_b = state.scrollingTo) == null ? void 0 : _b.animated) {
          request.stopAnimation = true;
          const sent = (_d = (_c = state.scrollingTo) == null ? void 0 : _c.androidMotion) == null ? void 0 : _d.issued ;
          cancelScroll(ctx, false, false);
          if (sent !== void 0) {
            if (!((_e = state.refScroller.current) == null ? void 0 : _e.getCurrentScrollOffset)) request.motionOrigin = sent;
            const origin = state.scroll;
            if (Math.abs(sent - origin) > 1) {
              request.supersededOffsets = {
                max: Math.max(origin, sent),
                min: Math.min(origin, sent),
                origin
              };
            }
          }
        } else {
          if (previous == null ? void 0 : previous.stopAnimation) {
            request.stopAnimation = true;
            request.motionOrigin = previous.motionOrigin;
            request.supersededOffsets = previous.supersededOffsets;
          }
          supersedeInstantScroll(ctx, request);
        }
        state.scheduledWork.cancel("appScrollRearm");
        state.pendingEndMeasurements = void 0;
        state.visibleContentAnchor = void 0;
        state.userScrollAnchorReset = void 0;
        interruptMaintainScrollAtEnd(ctx);
      }
      if (state.scrollRequest && state.scrollRequest !== previous) {
        resolve();
        return request;
      }
      const settle = detachScrollRequest(state, previous);
      state.scrollRequest = request;
      set$(ctx, "isScrollActive", true);
      settle == null ? void 0 : settle();
      return request;
    };
    const runNow = (request, run) => {
      var _a;
      const { state } = ctx;
      if (request !== state.scrollRequest || !request.waiting) return;
      request.waiting = false;
      const started = run();
      if (request !== state.scrollRequest) return;
      if (request.stopAnimation) {
        request.motionOrigin = void 0;
        request.stopAnimation = false;
        if (started !== true) {
          stopScrollAnimation(ctx);
          state.scrollAdjustHandler.commitPendingAdjust();
          if (request !== state.scrollRequest) return;
        }
      }
      if (started === "unreachable" || !started && state.scrollingTo) {
        cancelScroll(ctx);
      } else if (!started || !state.scrollingTo) {
        (_a = detachScrollRequest(state, request)) == null ? void 0 : _a();
        syncScrollActive(ctx);
        rearmEndFollowIfSettled(ctx);
      }
    };
    const tracker = {
      runNow,
      runNowIfIdle: (run) => {
        const state = ctx.state;
        if (state.scrollRequest || state.scrollingTo) {
          return Promise.resolve();
        }
        return new Promise((resolve) => {
          runNow(start(resolve, true), run);
        });
      },
      start
    };
    ctx.scrollRequestTracker = tracker;
  }
  return ctx.scrollRequestTracker;
}

// src/core/doMaintainScrollAtEnd.ts
function doMaintainScrollAtEnd(ctx, options) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n;
  const state = ctx.state;
  if (state.isUnmounted) return false;
  if (Platform.OS === "web" && hasNativeScrollToStart(ctx)) return false;
  if (Platform.OS === "web") {
    const observed = getObservedScrollOffset(ctx);
    const comparable = Math.min(
      state.scroll,
      (_a = state.lastNativeScroll) != null ? _a : observed,
      (_d = (_c = (_b = state.refScroller.current) == null ? void 0 : _b.getMaxScrollOffset) == null ? void 0 : _c.call(_b)) != null ? _d : state.scroll
    );
    if (isWebScrollAwayFromEnd(ctx, observed, comparable, state.lastNativeScroll)) {
      ctx.interruptUserScroll();
      return false;
    }
  }
  if (state.isDragging || state.userScrollContentSize !== void 0 || ((_f = (_e = state.refScroller.current) == null ? void 0 : _e.isScrollInRange) == null ? void 0 : _f.call(_e)) === false) {
    finishMaintainScrollAtEnd(ctx);
    return false;
  }
  const {
    didContainersLayout,
    didFinishInitialScroll,
    pendingNativeMVCPAdjust,
    props: { maintainScrollAtEnd }
  } = state;
  const initialEndScrollOwnsViewport = ((_g = state.scrollingTo) == null ? void 0 : _g.isInitialScroll) || Platform.OS === "web" && !didFinishInitialScroll && !state.scrollingTo && didContainersLayout && state.initialScroll && state.initialScroll.kind !== "offset" && !state.initialScroll.bootstrap && state.initialScroll.completion;
  if (initialEndScrollOwnsViewport && maintainScrollAtEnd && !state.endFollowInterrupted && !((_h = state.scrollRequest) == null ? void 0 : _h.waiting) && isEndOfContentTarget(state.initialScroll, getDataLength(state))) {
    state.pendingMaintainScrollAtEnd = true;
    return false;
  }
  const immediate = (options == null ? void 0 : options.immediate) && Platform.OS === "web" && !(maintainScrollAtEnd == null ? void 0 : maintainScrollAtEnd.animated);
  const isWithinMaintainScrollAtEndThreshold = peek$(ctx, "isWithinMaintainScrollAtEndThreshold");
  const isReplayingPendingMaintain = !!state.pendingMaintainScrollAtEnd;
  const shouldMaintainScrollAtEnd = !!(canFollowEnd(state) && (peek$(ctx, "isFollowingEnd") || isWithinMaintainScrollAtEndThreshold || isReplayingPendingMaintain || ((_i = state.scrollingTo) == null ? void 0 : _i.isScrollToEnd)) && maintainScrollAtEnd);
  if (!shouldMaintainScrollAtEnd) {
    if (pendingNativeMVCPAdjust) state.pendingMaintainScrollAtEnd = false;
    else finishMaintainScrollAtEnd(ctx);
    return false;
  }
  set$(ctx, "isFollowingEnd", true);
  if (!state.scrollingTo || Platform.OS === "web") {
    const scroller = state.refScroller.current;
    const nativeMax = (_j = scroller == null ? void 0 : scroller.getMaxScrollOffset) == null ? void 0 : _j.call(scroller);
    const observed = (_k = scroller == null ? void 0 : scroller.getCurrentScrollOffset) == null ? void 0 : _k.call(scroller);
    if (nativeMax !== void 0 && observed !== void 0 && nativeMax < state.scroll - 1 && Math.abs(observed - nativeMax) <= 1) {
      state.pendingMaintainScrollAtEnd = true;
      state.scrollPending = observed;
      updateScroll(ctx, observed, true, { fromLayoutClamp: true, markHasScrolled: false });
    }
  }
  if (options == null ? void 0 : options.prepareOnly) return true;
  const anchorIndex = (_l = state.props.anchoredEndSpace) == null ? void 0 : _l.anchorIndex;
  const dataLength = getDataLength(state);
  if (((_m = state.scrollPreparation) == null ? void 0 : _m.holdEnd) || !didContainersLayout || // Wait for the anchored tail to be measured.
  anchorIndex !== void 0 && anchorIndex >= 0 && anchorIndex < dataLength && !areKnownOrFixedItemSizesAvailable(ctx, anchorIndex, dataLength - 1) || // Native MVCP must finish its clamp before end following takes ownership.
  pendingNativeMVCPAdjust) {
    state.pendingMaintainScrollAtEnd = true;
    return false;
  }
  if (state.scrollingTo || state.scrollRequest) {
    if ((options == null ? void 0 : options.immediate) && !maintainScrollAtEnd.animated && ((_n = state.scrollingTo) == null ? void 0 : _n.isScrollToEnd) && !state.scrollingTo.animated) {
      state.pendingMaintainScrollAtEnd = false;
      ctx.scrollToEnd({ animated: false, viewOffset: state.scrollingTo.viewOffset });
      return true;
    }
    state.pendingMaintainScrollAtEnd = true;
    return false;
  }
  state.pendingMaintainScrollAtEnd = false;
  const contentSize = getContentSize(ctx);
  if (contentSize < state.scrollLength) {
    state.scroll = clampScrollOffset(ctx, 0);
  }
  if (!state.maintainingScrollAtEnd || immediate && (state.maintainingScrollAtEnd === "pending-instant" || state.maintainingScrollAtEnd === "instant")) {
    const pendingState = maintainScrollAtEnd.animated ? "pending-animated" : "pending-instant";
    const activeState = maintainScrollAtEnd.animated ? "animated" : "instant";
    const scrollAtRequest = state.scroll;
    state.maintainingScrollAtEnd = pendingState;
    const run = () => {
      var _a2, _b2, _c2;
      if (state.maintainingScrollAtEnd !== pendingState) return;
      if (state.isDragging || state.userScrollContentSize !== void 0 || ((_b2 = (_a2 = state.refScroller.current) == null ? void 0 : _a2.isScrollInRange) == null ? void 0 : _b2.call(_a2)) === false || // Layout may move the end beyond the threshold. Only web offset changes
      // cancel here; native user input is canceled by its drag handler.
      !isReplayingPendingMaintain && !peek$(ctx, "isWithinMaintainScrollAtEndThreshold") && Platform.OS === "web" && state.scroll !== scrollAtRequest) {
        finishMaintainScrollAtEnd(ctx);
      } else if (((_c2 = state.scrollPreparation) == null ? void 0 : _c2.holdEnd) || state.scrollingTo || state.scrollRequest) {
        state.pendingMaintainScrollAtEnd = true;
        state.maintainingScrollAtEnd = void 0;
      } else if (
        // The preceding end animation can land on the resized target before its queued follow runs.
        (options == null ? void 0 : options.viewOffset) !== void 0 && state.lastNativeScroll !== void 0 && isAtTargetPixel(state.lastNativeScroll, getEndTargetOffset(ctx, options.viewOffset))
      ) {
        finishMaintainScrollAtEnd(ctx);
      } else {
        state.maintainingScrollAtEnd = activeState;
        const scrollPromise = getScrollRequestTracker(ctx).runNowIfIdle(
          () => ctx.scrollToEnd({ animated: maintainScrollAtEnd.animated, viewOffset: options == null ? void 0 : options.viewOffset })
        );
        void scrollPromise.then(() => {
          if (state.maintainingScrollAtEnd === activeState && !state.scrollingTo && !state.scrollRequest) {
            if (state.pendingMaintainScrollAtEnd) {
              state.maintainingScrollAtEnd = void 0;
              doMaintainScrollAtEnd(ctx);
            } else {
              finishMaintainScrollAtEnd(ctx);
            }
          }
        });
      }
    };
    if (immediate) {
      run();
    } else {
      state.scheduledWork.frame(run, "maintainScrollAtEnd");
    }
  } else if (state.maintainingScrollAtEnd === "animated" || state.maintainingScrollAtEnd === "instant" || // Only scrollers without size events lack the Android extent check before dispatch.
  Platform.OS === "android" && state.androidContentSize === void 0 && state.maintainingScrollAtEnd === "pending-instant") {
    state.pendingMaintainScrollAtEnd = true;
  }
  return true;
}

// src/core/finishScrollTo.ts
function finishScrollTo(ctx) {
  var _a, _b, _c;
  const state = ctx.state;
  const scrollingTo = state == null ? void 0 : state.scrollingTo;
  if (scrollingTo) {
    state.scheduledWork.flush("checkFinishedScrollRetryFrame");
    if (state.scrollingTo !== scrollingTo) return;
    const request = ((_a = state.scrollRequest) == null ? void 0 : _a.waiting) ? void 0 : state.scrollRequest;
    const finishesInitialScroll = scrollingTo.isInitialScroll || state.initialScroll !== void 0;
    const waitForCompletionFrame = finishesInitialScroll && !!scrollingTo.waitForInitialScrollCompletionFrame;
    const resolve = waitForCompletionFrame ? void 0 : detachScrollRequest(state, request);
    state.scrollHistory.length = 0;
    releaseScrollTarget(state);
    syncScrollActive(ctx);
    if (state.pendingTotalSize !== void 0) {
      addTotalSize(ctx, null, state.pendingTotalSize);
    }
    if (PlatformAdjustBreaksScroll || Platform.OS === "macos") {
      state.scrollAdjustHandler.commitPendingAdjust(scrollingTo);
    }
    const complete = () => {
      var _a2;
      if (waitForCompletionFrame) {
        if (request && state.scrollRequest !== request) return;
        (_a2 = detachScrollRequest(state, request)) == null ? void 0 : _a2();
        syncScrollActive(ctx);
      } else {
        resolve == null ? void 0 : resolve();
      }
      if (state.pendingMaintainScrollAtEnd) {
        state.maintainingScrollAtEnd = void 0;
        doMaintainScrollAtEnd(ctx, {
          immediate: !!scrollingTo.isInitialScroll,
          viewOffset: scrollingTo.isScrollToEnd ? scrollingTo.viewOffset : void 0
        });
      }
    };
    if (finishesInitialScroll) {
      const isOffsetSession = ((_b = state.initialScroll) == null ? void 0 : _b.kind) === "offset";
      const shouldPreserveResizeTarget = !!scrollingTo.isInitialScroll && getDataLength(state) > 0 && ((_c = state.initialScroll) == null ? void 0 : _c.viewPosition) === 1;
      finishInitialScroll(ctx, {
        onFinished: complete,
        preserveTarget: isOffsetSession && getDataLength(state) === 0 || shouldPreserveResizeTarget,
        recalculateItems: true,
        syncObservedOffset: isOffsetSession,
        waitForCompletionFrame
      });
      return;
    }
    recalculateSettledScroll(ctx);
    complete();
  }
}

// src/core/checkFinishedScroll.ts
var INITIAL_SCROLL_MAX_FALLBACK_CHECKS = 20;
var INITIAL_SCROLL_COMPLETION_TARGET_EPSILON = 1;
var INITIAL_SCROLL_ZERO_TARGET_EPSILON = 1;
var NATIVE_SCROLL_SETTLE_MS = 64;
var SILENT_INITIAL_SCROLL_RETRY_DELAY_MS = 16;
var SILENT_INITIAL_SCROLL_TARGET_EPSILON = 1;
function isNativeOffsetBehind(observedOffset, targetOffset) {
  return observedOffset < targetOffset - 1;
}
function reissueClampedNativeEndScroll(ctx, size) {
  var _a;
  const state = ctx.state;
  const target = state.scrollingTo;
  if (Platform.OS === "android" && size !== void 0) {
    state.androidContentSize = size;
    if (scheduleAndroidScroll(ctx) || ((_a = target == null ? void 0 : target.sourceViewport) == null ? void 0 : _a.awaitingCommit)) return;
  }
  if (!(target == null ? void 0 : target.isScrollToEnd) || target.animated) return;
  const retry = (waitForScroll) => {
    var _a2, _b;
    if (state.scrollingTo !== target || ((_a2 = state.scrollRequest) == null ? void 0 : _a2.waiting)) return;
    const targetOffset = getCurrentTargetOffset(ctx, target);
    const needsRetry = state.lastNativeScroll === void 0 ? targetOffset > 1 || Math.abs(targetOffset - state.scroll) > 1 : isNativeOffsetBehind(state.lastNativeScroll, targetOffset);
    if (!needsRetry || ((_b = target.endRetry) == null ? void 0 : _b.offset) === targetOffset && target.endRetry.size === size) return;
    if (waitForScroll && state.scroll === targetOffset) {
      state.scheduledWork.frame(() => retry(false), "platformScrollCompletion");
      return;
    }
    const scroller = state.refScroller.current;
    if (!scroller) return;
    target.endRetry = { offset: targetOffset, size };
    scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, targetOffset) });
  };
  state.scheduledWork.cancel("platformScrollCompletion");
  retry(true);
}
function checkFinishedScroll(ctx, options) {
  const scrollingTo = ctx.state.scrollingTo;
  if (options == null ? void 0 : options.onlyIfAligned) {
    if (!(scrollingTo == null ? void 0 : scrollingTo.isInitialScroll) || scrollingTo.animated) {
      return;
    }
    if (!getResolvedScrollCompletionState(ctx, scrollingTo).isAtResolvedTarget) {
      return;
    }
  }
  ctx.state.scheduledWork.frame(() => checkFinishedScrollFrame(ctx), "checkFinishedScrollFrame");
}
function isSilentInitialDispatch(state, scrollingTo) {
  return !!(scrollingTo == null ? void 0 : scrollingTo.isInitialScroll) && initialScrollCompletion.didDispatchNativeScroll(state) && !state.hasScrolled;
}
function isNativeInitialNonZeroTarget(state) {
  var _a;
  const targetOffset = (_a = initialScrollWatchdog.get(state)) == null ? void 0 : _a.targetOffset;
  return !state.didFinishInitialScroll && initialScrollWatchdog.hasNonZeroTargetOffset(targetOffset);
}
function shouldFinishInitialScrollWithoutNativeProgress(state, scrollingTo) {
  var _a;
  if (!scrollingTo.isInitialScroll || scrollingTo.animated || !state.didContainersLayout) {
    return false;
  }
  if (!!state.initialScroll && state.initialScroll.kind !== "offset") {
    return false;
  }
  const targetOffset = (_a = scrollingTo.targetOffset) != null ? _a : scrollingTo.offset;
  if (initialScrollWatchdog.hasNonZeroTargetOffset(targetOffset) && initialScrollCompletion.didDispatchNativeScroll(state) && !state.hasScrolled) {
    return false;
  }
  if (initialScrollWatchdog.isAtZeroTargetOffset(targetOffset) || Math.abs(state.scroll - targetOffset) > 1 || Math.abs(state.scrollPending - targetOffset) > 1) {
    return false;
  }
  return !!scrollingTo.waitForInitialScrollCompletionFrame || isNativeInitialNonZeroTarget(state);
}
function shouldFinishInitialZeroTargetScroll(ctx) {
  var _a;
  const { state } = ctx;
  return !!((_a = state.scrollingTo) == null ? void 0 : _a.isInitialScroll) && getDataLength(state) > 0 && getContentSize(ctx) <= state.scrollLength && state.scrollPending <= INITIAL_SCROLL_ZERO_TARGET_EPSILON;
}
function isMeasuredIndexTarget(ctx, scrollingTo) {
  return isIndexScrollTarget(ctx, scrollingTo) && scrollingTo.index !== void 0 && getLayoutOffset(ctx, scrollingTo.index) !== void 0;
}
function getResolvedScrollCompletionState(ctx, scrollingTo) {
  var _a;
  const { state } = ctx;
  const isWebInitialScroll = Platform.OS === "web" && scrollingTo.isInitialScroll;
  const scroll = isWebInitialScroll ? getObservedScrollOffset(ctx, state.scrollPending) : state.scrollPending;
  const adjust = state.scrollAdjustHandler.getAdjust();
  const clampedTargetOffset = getCurrentTargetOffset(ctx, scrollingTo);
  const maxOffset = clampScrollOffset(ctx, scroll, scrollingTo);
  const diff1 = Math.abs(scroll - clampedTargetOffset);
  const adjustedTargetOffset = clampedTargetOffset + adjust;
  const diff2 = Math.abs(scroll - adjustedTargetOffset);
  const hasMeasuredIndexTarget = isMeasuredIndexTarget(ctx, scrollingTo);
  const canUseAdjustedCompletion = !isWebInitialScroll && !hasMeasuredIndexTarget && (!scrollingTo.animated || Platform.OS === "ios");
  const isWaitingForNativeEnd = Platform.OS !== "web" && scrollingTo.isScrollToEnd && !state.maintainingScrollAtEnd && !scrollingTo.isInitialScroll && !scrollingTo.animated && state.lastNativeScroll !== void 0 && isNativeOffsetBehind(state.lastNativeScroll, Math.min(clampedTargetOffset, adjustedTargetOffset));
  return {
    clampedTargetOffset,
    // A measurement moved the target away from the offset already issued.
    didTargetOffsetChange: Math.abs(clampedTargetOffset - ((_a = scrollingTo.targetOffset) != null ? _a : scrollingTo.offset)) > 1,
    hasMeasuredIndexTarget,
    isAtResolvedTarget: !isWaitingForNativeEnd && Math.abs(scroll - maxOffset) < 1 && (diff1 < 1 || canUseAdjustedCompletion && diff2 < 1)
  };
}
function checkFinishedScrollFrame(ctx, settled = false) {
  var _a, _b, _c;
  const scrollingTo = ctx.state.scrollingTo;
  if (!scrollingTo || scrollingTo.sourceViewport) {
    return;
  }
  const { state } = ctx;
  const completionState = getResolvedScrollCompletionState(ctx, scrollingTo);
  if (scrollingTo.androidMotion && completionState.didTargetOffsetChange && Math.abs(state.scrollPending - scrollingTo.targetOffset) < 1 && !state.scheduledWork.has("platformScrollCompletion")) {
    scrollingTo.targetOffset = completionState.clampedTargetOffset;
    scrollToFallbackOffset(ctx, scrollingTo.targetOffset);
    return;
  }
  const targetMoved = scrollingTo.animated && !scrollingTo.isInitialScroll && completionState.didTargetOffsetChange;
  if (targetMoved && scrollingTo.isScrollToEnd && ((_a = scrollingTo.viewOffset) != null ? _a : 0) > 0 && completionState.clampedTargetOffset < ((_b = scrollingTo.targetOffset) != null ? _b : scrollingTo.offset)) {
    if (!scrollingTo.androidMotion && !completionState.isAtResolvedTarget) {
      scrollingTo.targetOffset = completionState.clampedTargetOffset;
      state.scheduledWork.cancel("checkFinishedScrollFallback");
      checkFinishedScrollFallback(ctx);
      scrollToFallbackOffset(ctx, scrollingTo.targetOffset, true);
    }
    return;
  }
  const isPassingTarget = targetMoved && (Platform.OS === "web" || completionState.hasMeasuredIndexTarget && !isEndAlignedLastItemTarget(ctx, scrollingTo));
  if (!isPassingTarget && completionState.isAtResolvedTarget && (!scrollingTo.isInitialScroll || state.hasScrolled || completionState.clampedTargetOffset <= INITIAL_SCROLL_COMPLETION_TARGET_EPSILON)) {
    if (scrollingTo.animated && !scrollingTo.isInitialScroll && !settled && !isAtTargetPixel(state.scrollPending, completionState.clampedTargetOffset)) {
      const quiet = state.isMomentumScrolling ? USER_MOMENTUM_STALL_TIMEOUT_MS : NATIVE_SCROLL_SETTLE_MS;
      const remaining = quiet - (Date.now() - ((_c = state.lastNativeScrollTime) != null ? _c : 0));
      if (remaining > 0) {
        state.scheduledWork.timeout(
          () => checkFinishedScrollFrame(ctx, true),
          remaining,
          "checkFinishedScrollFrame"
        );
        return;
      }
    }
    finishScrollTo(ctx);
  }
}
function scrollToFallbackOffset(ctx, offset, animated = false) {
  var _a, _b;
  if (Platform.OS !== "web") {
    ctx.state.initialMountAdjusts = void 0;
    const motion = (_a = ctx.state.scrollingTo) == null ? void 0 : _a.androidMotion;
    if (motion) motion.issued = offset;
  }
  (_b = ctx.state.refScroller.current) == null ? void 0 : _b.scrollTo({ animated, ...getNativeScrollPoint(ctx, offset) });
}
function getRetryTargetOffset(ctx, scrollingTo) {
  var _a, _b;
  const state = ctx.state;
  const watchdog = initialScrollWatchdog.get(state);
  const targetOffset = Platform.OS === "web" || isMeasuredIndexTarget(ctx, scrollingTo) ? getCurrentTargetOffset(ctx, scrollingTo) : (_b = (_a = watchdog == null ? void 0 : watchdog.targetOffset) != null ? _a : scrollingTo.targetOffset) != null ? _b : state.scrollPending;
  if (watchdog) {
    watchdog.targetOffset = targetOffset;
  }
  return targetOffset;
}
function checkFinishedScrollFallback(ctx) {
  var _a, _b;
  const state = ctx.state;
  if (state.scheduledWork.has("checkFinishedScrollFallback") || state.scheduledWork.has("androidScroll")) {
    return;
  }
  const scrollingTo = state.scrollingTo;
  const shouldFinishInitialZeroTarget = shouldFinishInitialZeroTargetScroll(ctx);
  const silentInitialDispatch = isSilentInitialDispatch(state, scrollingTo);
  const canFinishInitialWithoutNativeProgress = scrollingTo !== void 0 ? shouldFinishInitialScrollWithoutNativeProgress(state, scrollingTo) : false;
  const geometry = state.nativeScrollGeometry;
  const slowTimeout = (
    // Native can silently clamp a follow at the old end. Allow the size event
    // to retry it without repeatedly writing to scrollers that omit events.
    state.maintainingScrollAtEnd === "instant" && geometry && state.lastNativeScroll !== void 0 && state.lastNativeScroll + geometry.length >= geometry.content - 1 || !!((_b = (_a = scrollingTo == null ? void 0 : scrollingTo.sourceViewport) == null ? void 0 : _a.jump) == null ? void 0 : _b.dispatch) || (scrollingTo == null ? void 0 : scrollingTo.isInitialScroll) && !shouldFinishInitialZeroTarget && !canFinishInitialWithoutNativeProgress || !state.didContainersLayout || // Allow native animations to deliver their first event after an idle period.
    Platform.OS !== "web" && !!(scrollingTo == null ? void 0 : scrollingTo.animated)
  );
  const initialDelay = shouldFinishInitialZeroTarget || canFinishInitialWithoutNativeProgress ? 0 : silentInitialDispatch ? SILENT_INITIAL_SCROLL_RETRY_DELAY_MS : slowTimeout ? 500 : 100;
  let numChecks = 0;
  let previousScroll = state.scrollPending;
  const scheduleFallbackCheck = (delay) => {
    state.scheduledWork.timeout(checkHasScrolled, delay, "checkFinishedScrollFallback");
  };
  const checkHasScrolled = () => {
    var _a2, _b2, _c, _d;
    const isStillScrollingTo = state.scrollingTo;
    if (isStillScrollingTo) {
      if (((_b2 = (_a2 = isStillScrollingTo.sourceViewport) == null ? void 0 : _a2.jump) == null ? void 0 : _b2.dispatch))
        return isStillScrollingTo.sourceViewport.jump.dispatch();
      numChecks++;
      const isNativeInitialPending = isNativeInitialNonZeroTarget(state) && !state.hasScrolled;
      const maxChecks = !silentInitialDispatch && isNativeInitialPending ? INITIAL_SCROLL_MAX_FALLBACK_CHECKS : 5;
      const shouldFinishZeroTarget = shouldFinishInitialZeroTargetScroll(ctx);
      const canFinishInitialScrollWithoutNativeProgress = shouldFinishInitialScrollWithoutNativeProgress(
        state,
        isStillScrollingTo
      );
      const completionState = getResolvedScrollCompletionState(ctx, isStillScrollingTo);
      const canFinishAfterSilentNativeDispatch = Platform.OS === "android" && silentInitialDispatch && completionState.isAtResolvedTarget;
      const shouldRetrySilentInitialNativeScroll = canFinishAfterSilentNativeDispatch && !initialScrollCompletion.didRetrySilentInitialScroll(state);
      const shouldFinishAfterObservedScroll = state.hasScrolled && (!isStillScrollingTo.isInitialScroll || completionState.isAtResolvedTarget);
      const shouldRetryUnalignedInitialScroll = isStillScrollingTo.isInitialScroll && !completionState.isAtResolvedTarget;
      const shouldRetryUnalignedIndexScroll = Platform.OS !== "web" && !isStillScrollingTo.isInitialScroll && (isEndAlignedLastItemTarget(ctx, isStillScrollingTo) || isMeasuredIndexTarget(ctx, isStillScrollingTo) && (completionState.didTargetOffsetChange || Platform.OS === "ios" && !isStillScrollingTo.animated)) && !completionState.isAtResolvedTarget && numChecks <= maxChecks;
      const isAnimatedMaintain = !!(isStillScrollingTo.animated && isStillScrollingTo.isScrollToEnd && state.maintainingScrollAtEnd === "animated");
      const didMaintainProgress = isAnimatedMaintain && Math.abs(state.scrollPending - previousScroll) > 0.1;
      previousScroll = state.scrollPending;
      const isMovingNativeRequest = Platform.OS !== "web" && !isStillScrollingTo.isInitialScroll && isStillScrollingTo.animated && Date.now() - ((_c = state.lastNativeScrollTime) != null ? _c : 0) < USER_MOMENTUM_STALL_TIMEOUT_MS;
      if ((didMaintainProgress || isMovingNativeRequest) && (!completionState.isAtResolvedTarget || completionState.didTargetOffsetChange || state.scheduledWork.has("checkFinishedScrollFrame"))) {
        numChecks = 0;
        scheduleFallbackCheck(100);
      } else if (shouldRetrySilentInitialNativeScroll) {
        const targetOffset = getRetryTargetOffset(ctx, isStillScrollingTo);
        const jiggleOffset = targetOffset >= SILENT_INITIAL_SCROLL_TARGET_EPSILON ? targetOffset - SILENT_INITIAL_SCROLL_TARGET_EPSILON : targetOffset + SILENT_INITIAL_SCROLL_TARGET_EPSILON;
        initialScrollCompletion.markSilentInitialScrollRetry(state);
        scrollToFallbackOffset(ctx, jiggleOffset);
        state.scheduledWork.frame(
          () => scrollToFallbackOffset(ctx, getRetryTargetOffset(ctx, isStillScrollingTo)),
          "checkFinishedScrollRetryFrame"
        );
        scheduleFallbackCheck(SILENT_INITIAL_SCROLL_RETRY_DELAY_MS);
      } else if (isStillScrollingTo.androidMotion ? numChecks <= maxChecks && (state.scheduledWork.has("platformScrollCompletion") || completionState.didTargetOffsetChange) : shouldRetryUnalignedIndexScroll) {
        if (isStillScrollingTo.androidMotion) state.scheduledWork.cancel("platformScrollCompletion");
        isStillScrollingTo.targetOffset = completionState.clampedTargetOffset;
        const animated = !!isStillScrollingTo.animated && !isStillScrollingTo.androidMotion;
        scrollToFallbackOffset(ctx, completionState.clampedTargetOffset, animated);
        scheduleFallbackCheck(animated ? USER_MOMENTUM_STALL_TIMEOUT_MS : 100);
      } else if (shouldFinishZeroTarget || shouldFinishAfterObservedScroll || canFinishInitialScrollWithoutNativeProgress || canFinishAfterSilentNativeDispatch || numChecks > maxChecks) {
        if (Platform.OS !== "web" && !isStillScrollingTo.isInitialScroll && !(isStillScrollingTo.isScrollToEnd && state.maintainingScrollAtEnd) && !((_d = state.scrollRequest) == null ? void 0 : _d.waiting) && !completionState.isAtResolvedTarget) {
          cancelScroll(ctx, false);
        } else {
          finishScrollTo(ctx);
        }
      } else {
        if (isNativeInitialPending || shouldRetryUnalignedInitialScroll) {
          scrollToFallbackOffset(ctx, getRetryTargetOffset(ctx, isStillScrollingTo));
        }
        scheduleFallbackCheck(silentInitialDispatch ? SILENT_INITIAL_SCROLL_RETRY_DELAY_MS : 100);
      }
    }
  };
  scheduleFallbackCheck(initialDelay);
}

// src/core/stickyHeaders.ts
function haveStickyHeadersChanged(state) {
  var _a;
  const headers = state.props.stickyHeaderIndicesSet;
  return ((_a = state.stickyScrollRange) == null ? void 0 : _a.indices) !== ((headers == null ? void 0 : headers.size) ? headers : void 0);
}
function notifyStickyHeaderChange(state, index) {
  const { onStickyHeaderChange } = state.props;
  if (index >= 0 && onStickyHeaderChange) {
    const item = getDataItem(state, index);
    if (item !== void 0) onStickyHeaderChange({ index, item });
  }
}
function lastAtOrBefore(indices, value, layout) {
  let low = 0;
  let high = indices.length;
  while (low < high) {
    const mid = low + high >>> 1;
    const index = indices[mid];
    const position = layout ? getLayoutOffsetForStore(layout, index) : index;
    if (position !== void 0 && position <= value) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}
function getStickyHeaderPosition(state, index) {
  var _a;
  const indices = state.props.stickyHeaderIndicesArr;
  if (!((_a = state.stickyScrollRange) == null ? void 0 : _a.sorted) || state.stickyScrollRange.indices !== state.props.stickyHeaderIndicesSet) {
    return indices.indexOf(index);
  }
  const position = lastAtOrBefore(indices, index);
  return indices[position] === index ? position : -1;
}
function findCurrentStickyIndex(layout, indices, scroll, sorted, range) {
  if (!layout) return -1;
  if (sorted) {
    const position = lastAtOrBefore(indices, scroll, layout);
    const next = indices[position + 1];
    if (range && layout.hasIndex(next)) range.nextIndex = next;
    return position;
  }
  for (let i = indices.length - 1; i >= 0; i--) {
    const index = indices[i];
    const top = getLayoutOffsetForStore(layout, index);
    if (top !== void 0) {
      if (scroll >= top) return i;
      if (range && (range.nextIndex === void 0 || index < range.nextIndex)) range.nextIndex = index;
    }
  }
  return -1;
}

// src/core/doScrollTo.native.ts
var MAX_MOTION_FRAMES = 90;
var MIN_MOTION_FRAMES = 15;
var MOTION_LEAD_VIEWPORTS = 3;
function motionFrames(distance, length) {
  return Math.max(MIN_MOTION_FRAMES, Math.ceil(Math.PI * distance / (MOTION_LEAD_VIEWPORTS * length)));
}
function getScrollStart(ctx, offset) {
  var _a, _b;
  const { androidContentSize, scrollingTo, scrollLength } = ctx.state;
  if (androidContentSize === void 0 || !(scrollingTo == null ? void 0 : scrollingTo.animated) || scrollingTo.isInitialScroll || scrollingTo.androidMotion || scrollLength <= 0)
    return;
  const scroll = (_b = (_a = ctx.state.scrollRequest) == null ? void 0 : _a.motionOrigin) != null ? _b : ctx.state.scroll;
  const distance = Math.abs(offset - scroll);
  if (distance <= scrollLength) return;
  if (distance <= MAX_ANIMATED_SCROLL_VIEWPORTS * scrollLength) return scroll;
  if (motionFrames(distance, scrollLength) > MAX_MOTION_FRAMES)
    return offset - Math.sign(offset - scroll) * scrollLength;
}
function captureSource(ctx, start, end) {
  const { idCache, scroll } = ctx.state;
  const keys = /* @__PURE__ */ new Set();
  for (let i = start; i <= end; i++) keys.add(idCache[i]);
  const stickyIndex = peek$(ctx, "activeStickyIndex");
  if (stickyIndex >= 0) keys.add(idCache[stickyIndex]);
  return { keys, offset: scroll, stickyIndex };
}
function prepareScroll(ctx, target, dispatch) {
  var _a, _b;
  const state = ctx.state;
  const android = state.androidContentSize !== void 0;
  if (!android && (!IsNewArchitecture || target.animated || Math.abs(target.targetOffset - state.scroll) < state.scrollLength)) {
    return dispatch(false);
  }
  const issued = (_a = ctx.state.scrollRequest) == null ? void 0 : _a.motionOrigin;
  if (target.animated && issued !== void 0 && Math.abs(issued - state.scroll) > 1) {
    target.sourceViewport = captureSource(ctx, state.startBuffered, state.endBuffered);
    state.scroll = issued;
  }
  const { scroll, scrollLength } = state;
  const startOffset = target.targetOffset;
  const planMotion = () => {
    const distance = Math.abs(state.scroll - target.targetOffset);
    const length = state.scrollLength;
    const long2 = length > 0 && distance > MAX_ANIMATED_SCROLL_VIEWPORTS * length;
    target.androidMotion = void 0;
    if (length > 0 && distance > 2 && (long2 || ctx.syncStickyOffset)) {
      const frames = motionFrames(distance, length);
      if (frames <= MAX_MOTION_FRAMES)
        target.androidMotion = { frames, issued, lead: MOTION_LEAD_VIEWPORTS * length + 1 };
    }
    return long2;
  };
  const long = target.animated && planMotion();
  const send = (prepared = true) => {
    var _a2, _b2, _c, _d, _e;
    if (state.scrollingTo !== target || ((_a2 = state.scrollRequest) == null ? void 0 : _a2.waiting)) return;
    if (prepared) {
      if (!target.androidMotion || target.index !== void 0 || target.isScrollToEnd)
        target.targetOffset = getCurrentTargetOffset(ctx, target);
      if (target.animated && (target.targetOffset !== startOffset || scroll !== state.scroll || scrollLength !== state.scrollLength)) {
        planMotion();
        state.scrollForNextCalculateItemsInView = void 0;
        (_b2 = state.triggerCalculateItemsInView) == null ? void 0 : _b2.call(state);
        if (state.scrollingTo !== target) return;
      }
    }
    const { startNoBuffer, endNoBuffer } = state;
    if ((_c = target.sourceViewport) == null ? void 0 : _c.awaitingCommit) return dispatch(prepared);
    const distance = Math.abs(state.scroll - target.targetOffset);
    if (!target.animated && startNoBuffer !== null && endNoBuffer !== null && distance > 1) {
      const prior = (_d = ctx.state.scrollRequest) == null ? void 0 : _d.supersededOffsets;
      const source = captureSource(ctx, startNoBuffer, endNoBuffer);
      if (prior) source.origin = { offset: (_e = state.lastNativeScroll) != null ? _e : prior.origin, stickyIndex: -1 };
      source.awaitingCommit = (!android || !!ctx.syncStickyOffset) && distance >= state.scrollLength;
      target.sourceViewport = source;
    }
    dispatch(prepared);
  };
  const waitForExtent = needsAndroidExtent(ctx, target.targetOffset);
  if (!waitForExtent && !long) return send(false);
  (_b = state.triggerCalculateItemsInView) == null ? void 0 : _b.call(state);
  if (state.scrollingTo !== target) return;
  state.scheduledWork.timeout(send, USER_MOMENTUM_STALL_TIMEOUT_MS, "androidScroll");
  if (!waitForExtent && (ctx.pendingContainerIds === void 0 || !IsNewArchitecture)) scheduleAndroidScroll(ctx);
}
function doScrollTo(ctx, params) {
  var _a, _b, _c, _d;
  const state = ctx.state;
  const { animated, horizontal = state.props.horizontal, isInitialScroll, offset } = params;
  const isAnimated = !!animated;
  const { refScroller } = state;
  const scroller = refScroller.current;
  if (!scroller) {
    return;
  }
  const point = getNativeScrollPoint(ctx, offset, horizontal);
  const source = !params.isAdjustment && !isAnimated ? (_a = state.scrollingTo) == null ? void 0 : _a.sourceViewport : void 0;
  if (!params.isAdjustment) {
    state.userScrollContentSize = void 0;
    state.initialMountAdjusts = void 0;
    if (!isAnimated && !source) (_b = ctx.syncStickyOffset) == null ? void 0 : _b.call(ctx, horizontal ? point.x : point.y);
  }
  if (isAnimated && !params.isAdjustment) {
    const target = state.scrollingTo;
    const motion = target == null ? void 0 : target.androidMotion;
    if (target && motion) {
      let frame = 0;
      let progress = 0;
      let budget = MAX_MOTION_FRAMES;
      let lastFrame = Date.now();
      const tick = () => {
        var _a2, _b2, _c2, _d2, _e;
        const issued = (_a2 = motion.issued) != null ? _a2 : state.scroll;
        const end = target.index === void 0 ? offset : getCurrentTargetOffset(ctx, target);
        const previousEnd = (_b2 = target.targetOffset) != null ? _b2 : offset;
        if (Math.abs(end - previousEnd) > motion.lead / 2 || (end - issued) * (previousEnd - issued) < 0) {
          target.targetOffset = end;
          motion.frames = motionFrames(Math.abs(end - issued), state.scrollLength);
          frame = progress = 0;
          state.scrollForNextCalculateItemsInView = void 0;
          (_c2 = state.triggerCalculateItemsInView) == null ? void 0 : _c2.call(state);
          if (state.scrollingTo !== target) return;
          state.scheduledWork.frame(tick, "platformScrollCompletion");
          return;
        }
        const now = Date.now();
        const advance = motion.frames > MIN_MOTION_FRAMES ? Math.max(1, Math.round((now - lastFrame) * 60 / 1e3)) : 1;
        lastFrame = now;
        const skip = motion.frames - frame > budget;
        for (let i = Math.min(frame + advance, motion.frames); i > frame; i--) {
          const next = (1 - Math.cos(Math.PI * i / motion.frames)) / 2;
          const step = (end - issued) * ((next - progress) / (1 - progress));
          const last = skip || Math.abs(end - issued - step) < 2 || i === motion.frames;
          const position = last ? end : issued + step;
          if (!skip && Math.abs(position - state.scroll) > motion.lead) continue;
          budget--;
          frame = i;
          progress = next;
          target.targetOffset = end;
          if (last || Math.abs(position - issued) >= 1) {
            (_d2 = motion.from) != null ? _d2 : motion.from = issued;
            motion.issued = position;
            scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, position, horizontal) });
          }
          if (last || ((_e = state.scrollingTo) == null ? void 0 : _e.androidMotion) !== motion) return;
          break;
        }
        state.scheduledWork.frame(tick, "platformScrollCompletion");
      };
      state.scheduledWork.frame(tick, "platformScrollCompletion");
      checkFinishedScrollFallback(ctx);
      return;
    }
    const start = getScrollStart(ctx, offset);
    if (start !== void 0 && start !== state.scroll)
      scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, start, horizontal) });
  }
  const sticky = (source == null ? void 0 : source.awaitingCommit) ? (_d = (_c = state.stickyScrollRange) == null ? void 0 : _c.currentIndex) != null ? _d : -1 : void 0;
  if (source && sticky !== void 0 && (state.androidContentSize === void 0 || sticky >= 0 || source.stickyIndex >= 0)) {
    const refresh = () => {
      var _a2;
      return set$(ctx, "stickySettle", ((_a2 = peek$(ctx, "stickySettle")) != null ? _a2 : 0) + 1);
    };
    const project = (index) => {
      source.jump = {
        dispatch() {
          var _a2, _b2, _c2, _d2, _e, _f, _g;
          this.dispatch = void 0;
          if (ctx.syncStickyOffset && ((_a2 = state.stickyScrollRange) == null ? void 0 : _a2.indices) !== state.props.stickyHeaderIndicesSet) {
            (_b2 = state.triggerCalculateItemsInView) == null ? void 0 : _b2.call(state);
            if (((_d2 = (_c2 = state.scrollingTo) == null ? void 0 : _c2.sourceViewport) == null ? void 0 : _d2.jump) !== this) return;
          }
          const target = state.scrollingTo;
          if ((target == null ? void 0 : target.isScrollToEnd) && getCurrentTargetOffset(ctx, target) !== offset) {
            ctx.scrollToEnd({ animated: false, viewOffset: target.viewOffset });
            return;
          }
          const current = (_f = (_e = state.stickyScrollRange) == null ? void 0 : _e.currentIndex) != null ? _f : -1;
          if (current !== index && current >= 0) {
            project(current);
            return;
          }
          source.awaitingCommit = false;
          scroller.scrollTo({ animated: false, ...point });
          checkFinishedScrollFallback(ctx);
          if (((_g = state.scrollingTo) == null ? void 0 : _g.sourceViewport) === source && current !== source.stickyIndex) {
            set$(ctx, "activeStickyIndex", current);
            notifyStickyHeaderChange(state, current);
          }
        },
        index,
        offset,
        restore: () => {
          source.jump = void 0;
          refresh();
        }
      };
      refresh();
    };
    project(sticky);
    return;
  }
  if (source) source.awaitingCommit = false;
  scroller.scrollTo({ animated: isAnimated, ...point });
  if (isInitialScroll) {
    initialScrollCompletion.markInitialScrollNativeDispatch(state);
  }
  if (isAnimated && Math.abs(state.scroll - offset) <= 1) {
    checkFinishedScroll(ctx);
  }
  if (!isAnimated) {
    state.scroll = offset;
  }
  checkFinishedScrollFallback(ctx);
}

// src/core/scrollWindow.ts
function prepareEndScroll(ctx, request) {
  var _a;
  const store = (_a = ctx.state.layoutStoreRuntime) == null ? void 0 : _a.store;
  if ((store == null ? void 0 : store.length) && ctx.state.props.getFixedItemSize) {
    const target = store.length - 1;
    materializeFixedLayoutStoreIndex(ctx, target);
    syncLayoutStoreState(ctx);
    materializeScrollWindow(
      ctx,
      store,
      target,
      0,
      true,
      () => request ? getCurrentTargetOffset(ctx, request) : getScrollRangeEnd(ctx)
    );
  }
}
function resolveInitialScrollOffset(ctx, initialScroll) {
  var _a, _b, _c, _d, _e, _f;
  if (((_b = initialScroll.kind) != null ? _b : (_a = ctx.state.initialScroll) == null ? void 0 : _a.kind) === "offset") {
    return (_c = initialScroll.contentOffset) != null ? _c : 0;
  }
  const { dataSource, getFixedItemSize } = ctx.state.props;
  const store = (_d = ctx.state.layoutStoreRuntime) == null ? void 0 : _d.store;
  const length = (_e = store == null ? void 0 : store.length) != null ? _e : 0;
  const target = clampScrollIndex(initialScroll.kind === "end" ? length : (_f = initialScroll.index) != null ? _f : 0, length);
  if (getFixedItemSize && store && target >= 0) {
    const shouldSample = !dataSource && store.getMeasuredCount() === 0 && !peek$(ctx, "numContainers");
    const sampled = shouldSample ? Math.min(FIXED_SIZE_SAMPLE_COUNT, length) : 0;
    if (shouldSample) sampleFixedItemSizes(ctx);
    if (target >= sampled && materializeFixedLayoutStoreIndex(ctx, target) || shouldSample) {
      syncLayoutStoreState(ctx);
    }
    if (!dataSource || initialScroll.kind === "end")
      return materializeScrollWindow(
        ctx,
        store,
        target,
        sampled,
        initialScroll.kind === "end",
        () => getInitialScrollTargetOffset(ctx, initialScroll)
      );
  }
  return getInitialScrollTargetOffset(ctx, initialScroll);
}
function materializeScrollWindow(ctx, store, target, sampled, isEnd, getOffset) {
  var _a, _b;
  const { scrollLength } = ctx.state;
  const buffer = (isEnd ? ctx.state.props.drawDistance : getEffectiveDrawDistance(ctx)) * 1.5;
  const getEnd = (index) => store.getOffset(index) + store.getSize(index);
  let first = -1;
  let last = -1;
  for (; ; ) {
    const offset = getOffset();
    const start = offset - getStartOffsetAdjustment(ctx) - buffer;
    const end = start + scrollLength + buffer * 2;
    let shift = 0;
    let didChange = false;
    const resolve = (from, to) => {
      for (let index = store.findFirstUnmeasuredIndex(Math.max(from, sampled)); index !== void 0 && index <= to; index = store.findFirstUnmeasuredIndex(index + 1)) {
        const size = store.getSize(index);
        if (materializeFixedLayoutStoreIndex(ctx, index)) {
          didChange = true;
          if (isEnd || index < target) shift += store.getSize(index) - size;
        }
      }
    };
    if (first < 0) {
      first = last = isEnd && store.getOffset(target) <= end ? target : (_b = (_a = store.findIndexRangeAtOffsets(start + buffer, start + buffer)) == null ? void 0 : _a.start) != null ? _b : target;
      if (first !== target) resolve(first, first);
    }
    for (let step = 1; first > 0 && store.getOffset(first) >= start + shift; ) {
      const next = Math.max(0, first - step);
      resolve(next, first - 1);
      step = store.getOffset(first) > store.getOffset(next) ? 1 : step * 2;
      first = next;
    }
    for (let step = 1; last < store.length - 1 && getEnd(last) <= end + shift; ) {
      const next = Math.min(store.length - 1, last + step);
      resolve(last + 1, next);
      step = getEnd(next) > getEnd(last) ? 1 : step * 2;
      last = next;
    }
    if (!didChange) return offset;
    syncLayoutStoreState(ctx);
  }
}
function getInitialScrollTargetOffset(ctx, initialScroll) {
  if (initialScroll.kind === "end") return getScrollRangeEnd(ctx);
  const baseOffset = initialScroll.index !== void 0 ? calculateOffsetForIndex(ctx, initialScroll.index) : 0;
  const target = {
    ...initialScroll,
    clampToContentContainerMinSize: isEndOfContentTarget(initialScroll, getDataLength(ctx.state))
  };
  const resolvedOffset = calculateOffsetWithOffsetPosition(ctx, baseOffset, target);
  return clampScrollOffset(ctx, resolvedOffset, target);
}

// src/core/scrollTo.ts
function syncInitialScrollNativeWatchdog(state, options) {
  const { isInitialScroll, requestedOffset, targetOffset } = options;
  const existingWatchdog = initialScrollWatchdog.get(state);
  const shouldWatchInitialNativeScroll = !state.didFinishInitialScroll && (isInitialScroll || !!existingWatchdog) && initialScrollWatchdog.hasNonZeroTargetOffset(targetOffset);
  const shouldClearInitialNativeScrollWatchdog = !state.didFinishInitialScroll && !!existingWatchdog && initialScrollWatchdog.isAtZeroTargetOffset(requestedOffset);
  if (shouldWatchInitialNativeScroll) {
    state.hasScrolled = false;
    initialScrollWatchdog.set(state, {
      targetOffset
    });
    return;
  }
  if (shouldClearInitialNativeScrollWatchdog) {
    initialScrollWatchdog.clear(state);
  }
}
function findVisibleItemIndex(ctx, viewportStart, viewportEnd) {
  const store = getActiveLayoutStore(ctx);
  const range = store == null ? void 0 : store.findIndexRangeAtOffsets(viewportStart, viewportEnd);
  if (!range || !store) return void 0;
  for (let index = range.start; index <= range.end; index++) {
    const top = store.getOffset(index);
    if (top >= viewportEnd) break;
    const bottom = top + store.getSize(index) - ctx.scrollAxisGap;
    if (bottom > viewportStart && bottom > top) return index;
  }
  return void 0;
}
function getScrollTargetViewport(ctx, target, targetOffset) {
  var _a;
  const itemOffset = getItemSpaceOffset(ctx, targetOffset, target.index === void 0 ? void 0 : 0);
  const approach = ((_a = getScrollStart(ctx, targetOffset)) != null ? _a : targetOffset) - targetOffset ;
  const start = Math.max(0, itemOffset + Math.min(0, approach));
  return { end: Math.max(start, itemOffset + ctx.state.scrollLength + Math.max(0, approach)), itemOffset, start };
}
function pinScrollTargetRenderRange(ctx, target, targetOffset) {
  const { state } = ctx;
  const { end, itemOffset, start } = getScrollTargetViewport(ctx, target, targetOffset);
  const didChangePrefix = !target.animated && target.index === void 0 && target.clampToContentContainerMinSize && getDistanceFromStart(ctx, target.offset) <= EDGE_POSITION_EPSILON && materializeStartSeekPrefix(ctx, { itemOffset, targetOffset });
  const materialized = materializeFixedLayoutStoreRangeAtOffsets(ctx, start, end);
  if (target.isScrollToEnd) {
    prepareEndScroll(ctx, target);
  } else if (didChangePrefix || materialized.didChange) {
    syncLayoutStoreState(ctx);
  }
  if (target !== state.scrollingTo) return;
  state.scrollTargetPinnedRange = materialized.range;
  if (materialized.range) state.scrollForNextCalculateItemsInView = void 0;
}
function scrollTo(ctx, params) {
  var _a, _b, _c;
  const state = ctx.state;
  cancelNativeScrollToStart(ctx);
  const { noScrollingTo, forceScroll, ...scrollTarget } = params;
  const { animated, isInitialScroll, offset: scrollTargetOffset, precomputedWithViewOffset } = scrollTarget;
  const {
    props: { horizontal }
  } = state;
  cancelScrollCompletionChecks(state);
  const requestedOffset = precomputedWithViewOffset || scrollTarget.isScrollToEnd ? scrollTargetOffset : calculateOffsetWithOffsetPosition(ctx, scrollTargetOffset, scrollTarget);
  const shouldPreserveRawInitialOffsetRequest = !!isInitialScroll && ((_a = state.initialScroll) == null ? void 0 : _a.kind) === "offset";
  let targetOffset = precomputedWithViewOffset && !isInitialScroll ? requestedOffset : scrollTarget.isScrollToEnd ? getCurrentTargetOffset(ctx, scrollTarget) : (_b = getMaintainedWebEndOffset(ctx, scrollTarget)) != null ? _b : clampScrollOffset(ctx, requestedOffset, scrollTarget);
  state.scrollHistory.length = 0;
  state.lastScrollDelta = 0;
  const target = noScrollingTo ? void 0 : { ...scrollTarget, targetOffset };
  const prepareIndex = (target == null ? void 0 : target.index) !== void 0 && target.landingRetries === void 0 && !!state.props.getFixedItemSize;
  if (target) {
    state.pendingStartEdgeSeek = void 0;
    if (isInitialScroll) {
      initialScrollCompletion.resetFlags(state);
    }
    target.sourceViewport = (_c = state.scrollingTo) == null ? void 0 : _c.sourceViewport;
    state.scrollingTo = target;
    if (!isInitialScroll) {
      state.pendingNativeMVCPAdjust = void 0;
      const pinOffset = target.landingRetries !== void 0 && target.index !== void 0 ? getCurrentTargetOffset(ctx, target) : targetOffset;
      pinScrollTargetRenderRange(ctx, target, pinOffset);
      if (target !== state.scrollingTo) return;
      if (prepareIndex) {
        targetOffset = getCurrentTargetOffset(ctx, target);
        target.targetOffset = targetOffset;
        if (target !== state.scrollingTo) return;
      }
    }
  }
  if (target && !isInitialScroll) prepareScroll(ctx, target, dispatchScroll);
  else dispatchScroll(false);
  function dispatchScroll(prepared) {
    var _a2, _b2;
    if (target) targetOffset = target.targetOffset;
    let offset = shouldPreserveRawInitialOffsetRequest ? requestedOffset : targetOffset;
    if (!animated || isInitialScroll) {
      state.scrollPending = targetOffset;
    }
    syncInitialScrollNativeWatchdog(state, { isInitialScroll, requestedOffset: offset, targetOffset });
    if (!isInitialScroll && target && Math.abs(state.scroll - targetOffset) > 1) {
      if (animated) {
        if (!prepared && state.scrollTargetPinnedRange) (_a2 = state.triggerCalculateItemsInView) == null ? void 0 : _a2.call(state);
      } else {
        updateScroll(ctx, targetOffset, true, { markHasScrolled: false, preparingIndex: prepareIndex });
      }
      if (target !== state.scrollingTo) return;
      if (!prepared && animated && prepareIndex) {
        target.targetOffset = getCurrentTargetOffset(ctx, target);
        if (target !== state.scrollingTo) return;
      }
      offset = target.targetOffset;
    }
    if (forceScroll || !isInitialScroll || Platform.OS === "android") {
      if (scrollTarget.canSeekToStartEdge && target === state.scrollingTo && !((_b2 = state.scrollRequest) == null ? void 0 : _b2.waiting) && state.refScroller.current && Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON) {
        state.pendingStartEdgeSeek = {};
      }
      doScrollTo(ctx, { animated, horizontal, isInitialScroll, offset });
    } else {
      state.scroll = targetOffset;
    }
  }
}
function reconcileActiveScrollTarget(ctx) {
  var _a, _b;
  const { state } = ctx;
  const target = state.scrollingTo;
  if (!target || target.isInitialScroll) return;
  const count = getDataLength(state);
  const index = target.isScrollToEnd ? count - 1 : target.key === void 0 ? target.index : state.indexByKey.get(target.key);
  if (index === void 0 && target.key !== void 0 || index !== void 0 && (index < 0 || index >= count)) {
    if ((_a = state.scrollRequest) == null ? void 0 : _a.waiting) finishScrollTo(ctx);
    else cancelScroll(ctx);
  } else if (index !== void 0 && index !== target.index) {
    target.index = index;
    if (((_b = target.androidMotion) == null ? void 0 : _b.from) !== void 0) return true;
    state.scheduledWork.microtask(() => {
      if (state.scrollingTo !== target) return;
      scrollTo(ctx, {
        ...target,
        itemSize: getItemSizeAtIndex(ctx, index),
        offset: calculateOffsetForIndex(ctx, index),
        precomputedWithViewOffset: false
      });
    }, "scrollTargetRetarget");
    return true;
  }
}

// src/core/initialScroll.ts
function dispatchInitialScroll(ctx, params) {
  var _a;
  const { forceScroll, resolvedOffset, target, waitForCompletionFrame } = params;
  const requestedIndex = target.index;
  const index = requestedIndex !== void 0 ? clampScrollIndex(requestedIndex, getDataLength(ctx.state)) : void 0;
  const itemSize = getItemSizeAtIndex(ctx, index);
  scrollTo(ctx, {
    animated: false,
    clampToContentContainerMinSize: ((_a = ctx.state.initialScroll) == null ? void 0 : _a.kind) === "offset" || isEndOfContentTarget(target, getDataLength(ctx.state)),
    forceScroll,
    index: index !== void 0 && index >= 0 ? index : void 0,
    isInitialScroll: true,
    itemSize,
    kind: target.kind === "end" ? "end" : void 0,
    offset: resolvedOffset,
    precomputedWithViewOffset: true,
    viewOffset: target.viewOffset,
    viewPosition: target.viewPosition,
    viewPositionFallback: target.viewPositionFallback,
    waitForInitialScrollCompletionFrame: waitForCompletionFrame
  });
}
function setInitialScrollTarget(ctx, target, options) {
  const { state } = ctx;
  state.scheduledWork.cancel("initialScrollCompletion");
  clearInitialScrollAnchor(state);
  state.initialScroll = { kind: "index", ...state.initialScroll, ...target };
  if (options == null ? void 0 : options.resetDidFinish) {
    resetInitialRenderState(ctx, { resetInitialScroll: true });
  }
}
function advanceCurrentInitialScrollSession(ctx, options) {
  var _a, _b;
  const state = ctx.state;
  const { initialScroll, queuedInitialLayout, scrollingTo } = state;
  const isInitialScrollInProgress = !!(scrollingTo == null ? void 0 : scrollingTo.isInitialScroll);
  const isOffset = (initialScroll == null ? void 0 : initialScroll.kind) === "offset";
  if (!initialScroll || state.hasEstimatedInitialLayout || state.didFinishInitialScroll || scrollingTo && !isInitialScrollInProgress || !isOffset && !queuedInitialLayout && !isInitialScrollInProgress)
    return false;
  const resolvedOffset = resolveInitialScrollOffset(ctx, initialScroll);
  const activeOffset = scrollingTo ? (_a = scrollingTo.targetOffset) != null ? _a : scrollingTo.offset : void 0;
  const didOffsetChange = initialScroll.contentOffset === void 0 || Math.abs(initialScroll.contentOffset - resolvedOffset) > 1;
  if (!isOffset && (!(options == null ? void 0 : options.forceScroll) || Platform.OS !== "web") && !didOffsetChange && isInitialScrollInProgress && Math.abs(activeOffset - resolvedOffset) <= 1)
    return false;
  if ((options == null ? void 0 : options.forceScroll) && (isOffset || isInitialScrollInProgress) && Math.abs(state.scroll - resolvedOffset) <= 1 && Math.abs(state.scrollPending - resolvedOffset) <= 1 && Math.abs(getObservedScrollOffset(ctx) - resolvedOffset) <= 1) {
    if (isOffset && !scrollingTo) {
      finishInitialScroll(ctx, {
        preserveTarget: getDataLength(state) === 0,
        recalculateItems: true,
        syncObservedOffset: true
      });
    }
    return false;
  }
  if (!isOffset && didOffsetChange) {
    setInitialScrollTarget(ctx, { ...initialScroll, contentOffset: resolvedOffset });
  }
  const forceScroll = (_b = options == null ? void 0 : options.forceScroll) != null ? _b : !!queuedInitialLayout || (isOffset ? !!state.lastLayout && state.scrollLength > 0 : isInitialScrollInProgress && didOffsetChange);
  dispatchInitialScroll(ctx, { forceScroll, resolvedOffset, target: initialScroll });
  return true;
}

// src/core/initialScrollAnchor.ts
function retargetInitialScroll(target, dataLength, footerSize, padding, atEnd) {
  if (target.kind === "end")
    return { ...target, index: Math.max(0, dataLength - 1), viewOffset: -padding - footerSize };
  return {
    ...target,
    contentOffset: void 0,
    index: atEnd ? Math.max(0, dataLength - 1) : target.index,
    preserveForBottomPadding: true,
    viewOffset: -padding - (atEnd || isEndOfContentTarget(target, dataLength) || target.preserveForFooterLayout ? footerSize : 0),
    viewPosition: 1
  };
}
function canCorrectAnchor(ctx, anchor) {
  const { state } = ctx;
  const length = getDataLength(state);
  return !state.isUnmounted && !state.scrollingTo && !state.scrollRequest && !state.maintainingScrollAtEnd && !state.isDragging && length > 0 && (anchor.index === void 0 || anchor.index < length);
}
function schedulePreservedEndAnchorCorrection(ctx) {
  var _a;
  const { state } = ctx;
  const anchor = state.initialScrollAnchor;
  if (!anchor || state.scheduledWork.has("initialScrollAlignment") || !canCorrectAnchor(ctx, anchor)) return false;
  const correct = () => {
    var _a2, _b, _c;
    if (state.initialScrollAnchor !== anchor || !canCorrectAnchor(ctx, anchor)) return;
    const observed = Platform.OS !== "web" && typeof state.lastNativeScroll === "number" && Number.isFinite(state.lastNativeScroll) ? state.lastNativeScroll : getObservedScrollOffset(ctx, state.scrollPending);
    const offset = resolveInitialScrollOffset(ctx, anchor);
    if (Math.abs(offset - observed) <= 1) {
      anchor.lastRequestOffset = void 0;
      anchor.lastRequestTime = void 0;
      return;
    }
    const scroller = state.refScroller.current;
    if (!scroller) return;
    const maxOffset = Platform.OS === "web" ? (_a2 = scroller.getMaxScrollOffset) == null ? void 0 : _a2.call(scroller) : void 0;
    if ((maxOffset === void 0 || offset <= maxOffset + 1) && (anchor.lastRequestTime === void 0 || ((_b = state.lastNativeScrollTime) != null ? _b : 0) > anchor.lastRequestTime)) {
      anchor.lastRequestTime = Date.now();
      anchor.lastRequestOffset = observed;
      anchor.contentOffset = offset;
      state.scroll = offset;
      scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, offset) });
      (_c = state.triggerCalculateItemsInView) == null ? void 0 : _c.call(state);
    }
    if (state.initialScrollAnchor === anchor) state.scheduledWork.frame(correct, "initialScrollAlignment");
  };
  if (Platform.OS === "web" && ((_a = state.refScroller.current) == null ? void 0 : _a.getMaxScrollOffset)) {
    state.scheduledWork.microtask(correct, "initialScrollAlignment");
  } else {
    state.scheduledWork.frame(correct, "initialScrollAlignment");
  }
  return true;
}
function clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, observedOffset, nativeGeometryChanged) {
  var _a, _b;
  const { state } = ctx;
  const anchor = state.initialScrollAnchor;
  if (!anchor || state.scrollingTo) return;
  const observed = observedOffset != null ? observedOffset : getObservedScrollOffset(ctx, state.scrollPending);
  const target = (_a = anchor.contentOffset) != null ? _a : resolveInitialScrollOffset(ctx, anchor);
  if (state.scheduledWork.has("initialScrollAlignment")) {
    if (nativeGeometryChanged) return;
    const from = (_b = anchor.lastRequestOffset) != null ? _b : target;
    const to = resolveInitialScrollOffset(ctx, anchor);
    const overshoot = Platform.OS !== "web" && anchor.lastRequestOffset !== void 0 ? Math.max(0, from - to) : 0;
    if (observed >= Math.min(from, to) - overshoot - 1 && observed <= Math.max(from, to) + 1) return;
  }
  if (Math.abs(observed - target) <= 1) return;
  if ((anchor.preserveForBottomPadding || anchor.preserveForFooterLayout) && peek$(ctx, "isAtEnd")) return;
  clearInitialScrollAnchor(state);
}
function updateInitialScrollAnchor(ctx, options) {
  var _a, _b, _c;
  const { state } = ctx;
  const target = state.initialScrollAnchor;
  if (!target) return;
  const { dataLength, initialScrollAtEnd, stylePaddingEnd, didDataChange, footerSize } = options;
  if (didDataChange && !initialScrollAtEnd) {
    clearInitialScrollAnchor(state);
    return;
  }
  if (!dataLength || footerSize !== void 0 && target.kind !== "end" && !target.preserveForFooterLayout && !isEndOfContentTarget(target, dataLength))
    return;
  if (Math.abs(
    getObservedScrollOffset(ctx, state.scrollPending) - ((_a = target.contentOffset) != null ? _a : resolveInitialScrollOffset(ctx, target))
  ) > 1) {
    if (target.preserveForFooterLayout) {
      target.preserveForFooterLayout = void 0;
      target.preserveForBottomPadding = true;
    }
    return;
  }
  if (initialScrollAtEnd || target.preserveForBottomPadding) {
    const next = retargetInitialScroll(
      target,
      dataLength,
      (_b = footerSize != null ? footerSize : peek$(ctx, "footerSize")) != null ? _b : 0,
      stylePaddingEnd,
      initialScrollAtEnd
    );
    if (footerSize !== void 0 && next.index === target.index && next.viewOffset === target.viewOffset) {
      next.preserveForFooterLayout = void 0;
    }
    next.contentOffset = (_c = target.contentOffset) != null ? _c : getObservedScrollOffset(ctx, state.scrollPending);
    state.scheduledWork.cancel("initialScrollAlignment");
    state.initialScrollAnchor = next;
    schedulePreservedEndAnchorCorrection(ctx);
  }
}

// src/utils/checkAllSizesKnown.ts
function checkAllSizesKnown(state, start, end) {
  var _a;
  if (start == null || end == null || start < 0 || end < start) {
    return false;
  }
  let hasMountedIndex = false;
  for (const key of state.containerItemKeys.keys()) {
    const index = state.indexByKey.get(key);
    if (index !== void 0 && index >= start && index <= end) {
      hasMountedIndex = true;
      const id = (_a = state.idCache[index]) != null ? _a : getId(state, index);
      if (id === void 0 || !state.sizesKnown.has(id)) {
        return false;
      }
    }
  }
  return hasMountedIndex;
}

// src/core/bootstrapInitialScroll.ts
var DEFAULT_BOOTSTRAP_REVEAL_MAX_FRAMES = 8;
var DEFAULT_BOOTSTRAP_REVEAL_MAX_PASSES = 24;
var BOOTSTRAP_REVEAL_ABORT_WARNING = "LegendList bootstrap initial scroll aborted after exceeding convergence bounds.";
function getBootstrapInitialScrollSession(state) {
  var _a;
  return (_a = state.initialScroll) == null ? void 0 : _a.bootstrap;
}
function isOffsetInitialScrollSession(state) {
  var _a;
  return ((_a = state.initialScroll) == null ? void 0 : _a.kind) === "offset";
}
function doVisibleIndicesMatch(previous, next) {
  if (!previous || previous.length !== next.length) {
    return false;
  }
  for (let i = 0; i < previous.length; i++) {
    if (previous[i] !== next[i]) {
      return false;
    }
  }
  return true;
}
function getBootstrapRevealVisibleIndices(ctx, offset) {
  var _a;
  const viewportStart = offset - getStartOffsetAdjustment(ctx) + ((_a = peek$(ctx, "scrollAdjustPending")) != null ? _a : 0);
  const viewportEnd = viewportStart + ctx.state.scrollLength;
  const { didChange, range } = materializeFixedLayoutStoreRangeAtOffsets(ctx, viewportStart, viewportEnd);
  if (didChange) syncLayoutStoreState(ctx);
  const indices = [];
  if (range) {
    ctx.state.layoutStoreRuntime.store.forEachLayout(range.start, range.end, (index, top, size) => {
      if (top < viewportEnd && top + size > viewportStart) indices.push(index);
    });
  }
  return indices;
}
function abortBootstrapRevealIfNeeded(ctx, bootstrap) {
  if (!bootstrap || bootstrap.mountFrameCount < DEFAULT_BOOTSTRAP_REVEAL_MAX_FRAMES && bootstrap.passCount < DEFAULT_BOOTSTRAP_REVEAL_MAX_PASSES)
    return false;
  if (IS_DEV) {
    console.warn(BOOTSTRAP_REVEAL_ABORT_WARNING);
  }
  abortBootstrapInitialScroll(ctx);
  return true;
}
function clearBootstrapInitialScrollSession(state) {
  state.scheduledWork.cancel("initialScrollFrame");
  if (state.initialScroll) state.initialScroll.bootstrap = void 0;
}
function startBootstrapInitialScrollSession(state, options) {
  var _a, _b;
  const previousBootstrapInitialScroll = getBootstrapInitialScrollSession(state);
  if (state.initialScroll) {
    state.initialScroll.bootstrap = {
      // Re-arming during the initial mount should spend from the same watchdog budget.
      mountFrameCount: (_a = previousBootstrapInitialScroll == null ? void 0 : previousBootstrapInitialScroll.mountFrameCount) != null ? _a : 0,
      passCount: 0,
      scroll: options.scroll,
      seedContentOffset: (_b = options.seedContentOffset) != null ? _b : options.scroll,
      targetIndexSeed: options.targetIndexSeed,
      visibleIndices: void 0
    };
  }
}
function resetBootstrapInitialScrollSession(state, options) {
  var _a, _b, _c;
  const bootstrapInitialScroll = getBootstrapInitialScrollSession(state);
  if (!bootstrapInitialScroll) {
    if ((options == null ? void 0 : options.scroll) !== void 0) {
      startBootstrapInitialScrollSession(state, {
        scroll: options.scroll,
        seedContentOffset: options.seedContentOffset,
        targetIndexSeed: options.targetIndexSeed
      });
    }
  } else {
    bootstrapInitialScroll.passCount = 0;
    bootstrapInitialScroll.scroll = (_a = options == null ? void 0 : options.scroll) != null ? _a : bootstrapInitialScroll.scroll;
    bootstrapInitialScroll.seedContentOffset = (_b = options == null ? void 0 : options.seedContentOffset) != null ? _b : bootstrapInitialScroll.seedContentOffset;
    bootstrapInitialScroll.targetIndexSeed = (_c = options == null ? void 0 : options.targetIndexSeed) != null ? _c : bootstrapInitialScroll.targetIndexSeed;
    bootstrapInitialScroll.visibleIndices = void 0;
  }
}
function queueBootstrapInitialScrollReevaluation(ctx) {
  var _a;
  const bootstrap = (_a = ctx.state.initialScroll) == null ? void 0 : _a.bootstrap;
  if (bootstrap) {
    bootstrap.needsReevaluation = true;
    ensureBootstrapInitialScrollFrameTicker(ctx);
  }
}
function ensureBootstrapInitialScrollFrameTicker(ctx) {
  const state = ctx.state;
  const bootstrapInitialScroll = getBootstrapInitialScrollSession(state);
  if (state.hasEstimatedInitialLayout || !bootstrapInitialScroll || state.scheduledWork.has("initialScrollFrame")) {
    return;
  }
  const tick = () => {
    var _a;
    const activeBootstrapInitialScroll = getBootstrapInitialScrollSession(state);
    if (state.isUnmounted || !activeBootstrapInitialScroll) {
      return;
    }
    activeBootstrapInitialScroll.mountFrameCount += 1;
    if (abortBootstrapRevealIfNeeded(ctx, activeBootstrapInitialScroll)) {
      return;
    }
    if (activeBootstrapInitialScroll.needsReevaluation) {
      activeBootstrapInitialScroll.needsReevaluation = false;
      (_a = state.triggerCalculateItemsInView) == null ? void 0 : _a.call(state, { forceFullItemPositions: true });
    }
    ensureBootstrapInitialScrollFrameTicker(ctx);
  };
  state.scheduledWork.frame(tick, "initialScrollFrame");
}
function rearmBootstrapInitialScroll(ctx, options) {
  resetBootstrapInitialScrollSession(ctx.state, options);
  queueBootstrapInitialScrollReevaluation(ctx);
}
function startBootstrapInitialScrollOnMount(ctx, options) {
  var _a, _b, _c;
  const { initialScrollAtEnd, target } = options;
  const state = ctx.state;
  const offset = resolveInitialScrollOffset(ctx, target);
  const shouldFinishAtOrigin = offset === 0 && !initialScrollAtEnd && (isOffsetInitialScrollSession(state) ? Math.abs((_a = target.contentOffset) != null ? _a : 0) <= 1 : target.index === 0 && ((_b = target.viewPosition) != null ? _b : 0) === 0 && Math.abs((_c = target.viewOffset) != null ? _c : 0) <= 1);
  const shouldFinishWithPreservedTarget = getDataLength(state) === 0 && target.index !== void 0;
  if (shouldFinishAtOrigin || shouldFinishWithPreservedTarget) {
    clearBootstrapInitialScrollSession(state);
    finishInitialScroll(ctx, {
      // Empty data retains its target for the first non-empty layout; origin targets are complete.
      preserveTarget: !shouldFinishAtOrigin,
      resolvedOffset: offset
    });
  } else {
    startBootstrapInitialScrollSession(state, {
      scroll: offset,
      seedContentOffset: Platform.OS === "web" ? 0 : offset,
      targetIndexSeed: target.index
    });
    ensureBootstrapInitialScrollFrameTicker(ctx);
  }
}
function handleBootstrapInitialScrollDataChange(ctx, options) {
  const { state } = ctx;
  const { dataLength, didDataChange, initialScrollAtEnd, previousDataLength, stylePaddingEnd } = options;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
    return;
  }
  if (initial.kind === "offset") return;
  const replay = previousDataLength === 0 && dataLength > 0;
  const hadFinished = !!state.didFinishInitialScroll;
  const retarget = dataLength > 0 && (initialScrollAtEnd || initial.preserveForBottomPadding);
  if (!didDataChange && !replay && !retarget) return;
  const next = retarget ? retargetInitialScroll(initial, dataLength, peek$(ctx, "footerSize") || 0, stylePaddingEnd, initialScrollAtEnd) : initial;
  const changed = next.index !== initial.index || next.viewOffset !== initial.viewOffset;
  if (changed || initial.bootstrap || replay) {
    setInitialScrollTarget(ctx, next, { resetDidFinish: replay && hadFinished });
    rearmBootstrapInitialScroll(ctx, {
      scroll: resolveInitialScrollOffset(ctx, next),
      seedContentOffset: replay && hadFinished && !initial.bootstrap ? getObservedScrollOffset(ctx, state.scrollPending) : void 0,
      targetIndexSeed: next.index
    });
  }
}
function handleBootstrapInitialScrollFooterLayout(ctx, options) {
  var _a, _b, _c;
  const { state } = ctx;
  const target = (_a = state.initialScroll) != null ? _a : state.initialScrollAnchor;
  if (!options.dataLength || !options.initialScrollAtEnd && !isEndOfContentTarget(target, options.dataLength))
    return;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
  } else if (initial.kind !== "offset" && (initial.bootstrap || initial.preserveForFooterLayout || ((_b = state.scrollingTo) == null ? void 0 : _b.isInitialScroll))) {
    const next = retargetInitialScroll(
      initial,
      options.dataLength,
      options.footerSize,
      options.stylePaddingEnd,
      options.initialScrollAtEnd
    );
    if (!initial.bootstrap && ((_c = state.scrollingTo) == null ? void 0 : _c.isInitialScroll)) {
      setInitialScrollTarget(ctx, next);
      advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
    } else if (next.index !== initial.index || next.viewOffset !== initial.viewOffset) {
      setInitialScrollTarget(ctx, next);
      rearmBootstrapInitialScroll(ctx, {
        scroll: resolveInitialScrollOffset(ctx, next),
        targetIndexSeed: next.index
      });
    } else {
      initial.preserveForFooterLayout = void 0;
    }
  }
}
function handleBootstrapInitialScrollLayoutChange(ctx) {
  var _a, _b;
  const { state } = ctx;
  const initial = state.initialScroll;
  if (!initial) {
    schedulePreservedEndAnchorCorrection(ctx);
  } else if (initial.kind !== "offset" && getDataLength(state) > 0 && (initial.bootstrap || initial.viewPosition === 1)) {
    const offset = resolveInitialScrollOffset(ctx, initial);
    if (initial.bootstrap) {
      rearmBootstrapInitialScroll(ctx, { scroll: offset, targetIndexSeed: initial.index });
    } else if (((_a = state.scrollingTo) == null ? void 0 : _a.isInitialScroll) && Math.abs(offset - ((_b = state.scrollingTo.targetOffset) != null ? _b : state.scrollingTo.offset)) > 1) {
      initial.contentOffset = offset;
      dispatchInitialScroll(ctx, { forceScroll: true, resolvedOffset: offset, target: initial });
    }
  }
}
function evaluateBootstrapInitialScroll(ctx) {
  var _a;
  const state = ctx.state;
  const bootstrapInitialScroll = getBootstrapInitialScrollSession(state);
  const initialScroll = state.initialScroll;
  if (state.isUnmounted || !bootstrapInitialScroll || !initialScroll || ((_a = state.scrollingTo) == null ? void 0 : _a.isInitialScroll)) {
    return;
  }
  bootstrapInitialScroll.passCount += 1;
  if (abortBootstrapRevealIfNeeded(ctx, bootstrapInitialScroll)) {
    return;
  }
  if (initialScroll.index !== void 0 && state.startBuffered >= 0 && state.endBuffered >= 0 && initialScroll.index >= state.startBuffered && initialScroll.index <= state.endBuffered) {
    bootstrapInitialScroll.targetIndexSeed = void 0;
  }
  const resolvedOffset = resolveInitialScrollOffset(ctx, initialScroll);
  const areMountedBufferedIndicesMeasured = checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
  const didResolvedOffsetChange = Math.abs(bootstrapInitialScroll.scroll - resolvedOffset) > 1;
  const visibleIndices = getBootstrapRevealVisibleIndices(ctx, resolvedOffset);
  const areVisibleIndicesMeasured = visibleIndices.length > 0 && visibleIndices.every((index) => {
    var _a2;
    const id = (_a2 = state.idCache[index]) != null ? _a2 : getId(state, index);
    return state.sizesKnown.has(id);
  });
  const previousVisibleIndices = bootstrapInitialScroll.visibleIndices;
  bootstrapInitialScroll.visibleIndices = visibleIndices;
  if (didResolvedOffsetChange) {
    bootstrapInitialScroll.scroll = resolvedOffset;
    queueBootstrapInitialScrollReevaluation(ctx);
    return;
  }
  if (!areMountedBufferedIndicesMeasured || !areVisibleIndicesMeasured) {
    return;
  }
  const didRevealSettle = doVisibleIndicesMatch(previousVisibleIndices, visibleIndices);
  if (!didRevealSettle) {
    queueBootstrapInitialScrollReevaluation(ctx);
    return;
  }
  if (Platform.OS !== "web" && Platform.OS !== "android" && Math.abs(bootstrapInitialScroll.seedContentOffset - resolvedOffset) <= 1 && Math.abs(getObservedScrollOffset(ctx, state.scrollPending) - resolvedOffset) <= 1) {
    finishBootstrapInitialScrollWithoutScroll(ctx, resolvedOffset);
  } else {
    clearBootstrapInitialScrollSession(state);
    dispatchInitialScroll(ctx, {
      forceScroll: true,
      resolvedOffset,
      target: initialScroll,
      waitForCompletionFrame: Platform.OS === "web"
    });
  }
}
function finishBootstrapInitialScrollWithoutScroll(ctx, resolvedOffset) {
  var _a;
  const state = ctx.state;
  clearBootstrapInitialScrollSession(state);
  const shouldPreserveResizeTarget = getDataLength(state) > 0 && ((_a = state.initialScroll) == null ? void 0 : _a.viewPosition) === 1;
  finishInitialScroll(ctx, {
    preserveTarget: shouldPreserveResizeTarget,
    recalculateItems: true,
    resolvedOffset
  });
}
function abortBootstrapInitialScroll(ctx) {
  var _a;
  const state = ctx.state;
  const bootstrapInitialScroll = getBootstrapInitialScrollSession(state);
  const initialScroll = state.initialScroll;
  if (bootstrapInitialScroll && initialScroll && state.refScroller.current) {
    clearBootstrapInitialScrollSession(state);
    dispatchInitialScroll(ctx, {
      forceScroll: true,
      resolvedOffset: bootstrapInitialScroll.scroll,
      target: initialScroll,
      waitForCompletionFrame: Platform.OS === "web"
    });
  } else {
    finishBootstrapInitialScrollWithoutScroll(ctx, (_a = bootstrapInitialScroll == null ? void 0 : bootstrapInitialScroll.scroll) != null ? _a : state.scrollPending);
  }
}

// src/core/DataSourceMutationCoordinator.ts
function transformDataSourceIndex(index, operations) {
  let nextIndex = index;
  for (const operation of operations) {
    if (operation.type === "splice") {
      const deletedEnd = operation.index + operation.deleteCount;
      if (nextIndex >= deletedEnd) {
        nextIndex += operation.insertCount - operation.deleteCount;
      } else if (nextIndex >= operation.index) {
        const insertedOffset = Math.min(nextIndex - operation.index, Math.max(0, operation.insertCount - 1));
        nextIndex = operation.index + insertedOffset;
      }
    } else if (operation.type === "move") {
      nextIndex = transformMoveIndex(nextIndex, operation.from, operation.to, operation.count);
    }
  }
  return nextIndex;
}
function getDataSourcePrepend(batches) {
  let start = 0;
  let end = 0;
  let retainedSuffixStart = 0;
  let hasSeparateDeletion = false;
  for (const batch of batches != null ? batches : []) {
    for (const operation of batch.operations) {
      if (operation.type === "update") continue;
      if (operation.type !== "splice") return void 0;
      const { index, deleteCount, insertCount } = operation;
      hasSeparateDeletion || (hasSeparateDeletion = deleteCount > 0 && index > end);
      retainedSuffixStart -= Math.min(deleteCount, Math.max(0, retainedSuffixStart - index));
      if (deleteCount > 0 && (index < start || index + deleteCount > end)) {
        retainedSuffixStart = Math.max(retainedSuffixStart, index);
      }
      start -= Math.min(deleteCount, Math.max(0, start - index));
      end -= Math.min(deleteCount, Math.max(0, end - index));
      if (insertCount > 0) {
        if (start === end) start = end = index;
        if (index < start || index > end) return void 0;
        end += insertCount;
        if (index < retainedSuffixStart) retainedSuffixStart += insertCount;
      }
    }
  }
  if (start === 0 && end > 0 && (batches == null ? void 0 : batches.length)) {
    const finalLength = batches[batches.length - 1].length;
    return {
      count: end,
      isRetainedPrepend: !hasSeparateDeletion && retainedSuffixStart <= end && finalLength > end && finalLength > batches[0].previousLength
    };
  }
}
function collectMaterializedEntries(ctx) {
  const { idCache, indexByKey } = ctx.state;
  const byIndex = /* @__PURE__ */ new Map();
  for (const key of Object.keys(idCache)) {
    const index = Number(key);
    const itemKey = idCache[index];
    if (Number.isInteger(index) && itemKey !== void 0) {
      byIndex.set(index, { index, key: itemKey });
    }
  }
  for (const [itemKey, index] of indexByKey) {
    if (Number.isInteger(index) && !byIndex.has(index)) {
      byIndex.set(index, { index, key: itemKey });
    }
  }
  return byIndex;
}
function collectUpdatedEntries(ctx, operations) {
  let count = 0;
  for (const operation of operations) {
    if (operation.type !== "update") return void 0;
    count += operation.count;
  }
  if (count > ctx.state.indexByKey.size) return void 0;
  const entries = /* @__PURE__ */ new Map();
  for (const operation of operations) {
    if (operation.type !== "update") return void 0;
    for (let index = operation.index; index < operation.index + operation.count; index++) {
      const key = ctx.state.idCache[index];
      if (key === void 0 || ctx.state.indexByKey.get(key) !== index) return void 0;
      const previous = entries.get(index);
      entries.set(index, {
        index,
        invalidateLayout: (previous == null ? void 0 : previous.invalidateLayout) === true || operation.layout === "invalidate",
        key
      });
    }
  }
  return entries;
}
function snapshotAnchorPositions(ctx) {
  var _a, _b, _c;
  const state = ctx.state;
  const anchorKeys = new Set(state.idsInView);
  if (((_a = state.scrollingTo) == null ? void 0 : _a.index) !== void 0) {
    const scrollTargetKey = (_c = state.idCache[state.scrollingTo.index]) != null ? _c : (_b = Array.from(state.indexByKey).find((entry) => {
      var _a2;
      return entry[1] === ((_a2 = state.scrollingTo) == null ? void 0 : _a2.index);
    })) == null ? void 0 : _b[0];
    if (scrollTargetKey !== void 0) {
      anchorKeys.add(scrollTargetKey);
    }
  }
  const positions = /* @__PURE__ */ new Map();
  for (const key of anchorKeys) {
    const index = state.indexByKey.get(key);
    const offset = getLayoutOffset(ctx, index);
    if (offset !== void 0) {
      positions.set(key, offset);
    }
  }
  return positions;
}
function applyOperationToEntries(entries, operation, invalidatedKeys, changedKeys, removedKeys) {
  const nextEntries = /* @__PURE__ */ new Map();
  for (const entry of entries.values()) {
    let nextIndex = entry.index;
    let isRemoved = false;
    if (operation.type === "splice") {
      const deletedEnd = operation.index + operation.deleteCount;
      if (entry.index >= operation.index && entry.index < deletedEnd) {
        isRemoved = true;
      } else if (entry.index >= deletedEnd) {
        nextIndex += operation.insertCount - operation.deleteCount;
      }
    } else if (operation.type === "move") {
      nextIndex = transformMoveIndex(entry.index, operation.from, operation.to, operation.count);
    } else if (operation.type === "update" && entry.index >= operation.index && entry.index < operation.index + operation.count) {
      changedKeys.set(entry.key, "update");
      if (operation.layout === "invalidate") {
        invalidatedKeys.add(entry.key);
      }
    }
    if (isRemoved) {
      removedKeys.add(entry.key);
    } else {
      if (nextIndex !== entry.index && !changedKeys.has(entry.key)) {
        changedKeys.set(entry.key, "shift");
      }
      entry.index = nextIndex;
      nextEntries.set(nextIndex, entry);
    }
  }
  return nextEntries;
}
function updateViewabilityState(ctx, source, nextIndexByKey, operations) {
  var _a, _b, _c, _d, _e, _f, _g;
  const sourceLength = source.getLength();
  const transformViewabilityIndex = (index) => index < 0 || sourceLength === 0 ? -1 : Math.min(sourceLength - 1, Math.max(0, transformDataSourceIndex(index, operations)));
  for (const [configId, viewabilityState] of ctx.mapViewabilityConfigStates) {
    for (const key of (_b = (_a = viewabilityState.minimumViewTime) == null ? void 0 : _a.since.keys()) != null ? _b : []) {
      if (!nextIndexByKey.has(key)) viewabilityState.minimumViewTime.since.delete(key);
    }
    const changed = [];
    const viewableItems = [];
    for (const token of viewabilityState.viewableItems) {
      const index = nextIndexByKey.get(token.key);
      if (index === void 0) {
        const removedToken = { ...token, isViewable: false };
        changed.push(removedToken);
        const callbackKey = token.containerId + configId;
        ctx.mapViewabilityValues.set(callbackKey, removedToken);
        (_c = ctx.mapViewabilityCallbacks.get(callbackKey)) == null ? void 0 : _c(removedToken);
      } else {
        const item = source.getItem(index);
        const nextToken = { ...token, index, item };
        viewableItems.push(nextToken);
        if (index !== token.index || item !== token.item) {
          const callbackKey = token.containerId + configId;
          ctx.mapViewabilityValues.set(callbackKey, nextToken);
          (_d = ctx.mapViewabilityCallbacks.get(callbackKey)) == null ? void 0 : _d(nextToken);
        }
      }
    }
    if (changed.length > 0) {
      const pair = (_e = ctx.state.viewabilityConfigCallbackPairs) == null ? void 0 : _e.find(
        (candidate) => candidate.viewabilityConfig.id === configId
      );
      (_f = pair == null ? void 0 : pair.onViewableItemsChanged) == null ? void 0 : _f.call(pair, {
        changed,
        end: viewabilityState.end,
        endBuffered: viewabilityState.endBuffered,
        start: viewabilityState.start,
        startBuffered: viewabilityState.startBuffered,
        viewableItems
      });
    }
    viewabilityState.viewableItems = viewableItems;
    viewabilityState.start = transformViewabilityIndex(viewabilityState.start);
    viewabilityState.end = transformViewabilityIndex(viewabilityState.end);
    viewabilityState.startBuffered = transformViewabilityIndex(viewabilityState.startBuffered);
    viewabilityState.endBuffered = transformViewabilityIndex(viewabilityState.endBuffered);
  }
  for (const [containerId, token] of ctx.mapViewabilityAmountValues) {
    const index = nextIndexByKey.get(token.key);
    if (index === void 0) {
      const removedToken = { ...token, isViewable: false, sizeVisible: -1 };
      ctx.mapViewabilityAmountValues.set(containerId, removedToken);
      (_g = ctx.mapViewabilityAmountCallbacks.get(containerId)) == null ? void 0 : _g(removedToken);
    } else if (index !== token.index || source.getItem(index) !== token.item) {
      ctx.mapViewabilityAmountValues.delete(containerId);
    }
  }
}
function applyDataSourceMutationBatches(ctx, source, batches) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
  const state = ctx.state;
  const operations = batches.flatMap((batch) => batch.operations);
  const explicitReset = operations.some((operation) => operation.type === "reset");
  if (explicitReset) {
    return { applied: false, materializedCount: 0, resetReason: "the data source requested a reset" };
  }
  const updatedEntries = collectUpdatedEntries(ctx, operations);
  const isUpdateOnly = updatedEntries !== void 0;
  let entries = updatedEntries != null ? updatedEntries : collectMaterializedEntries(ctx);
  const anchorPositions = (_a = state.dataSourceAnchorPositions) != null ? _a : snapshotAnchorPositions(ctx);
  const invalidatedKeys = /* @__PURE__ */ new Set();
  const removedKeys = /* @__PURE__ */ new Set();
  const changedKeys = /* @__PURE__ */ new Map();
  if (updatedEntries) {
    for (const entry of updatedEntries.values()) {
      changedKeys.set(entry.key, "update");
      if (entry.invalidateLayout) invalidatedKeys.add(entry.key);
    }
  } else {
    for (const operation of operations) {
      entries = applyOperationToEntries(entries, operation, invalidatedKeys, changedKeys, removedKeys);
    }
  }
  let resetReason;
  const nextIndexByKey = isUpdateOnly ? state.indexByKey : /* @__PURE__ */ new Map();
  try {
    for (const entry of entries.values()) {
      const finalKey = source.getKey(entry.index);
      if (finalKey !== entry.key) {
        resetReason = `materialized key ${entry.key} changed at index ${entry.index}`;
        break;
      }
      if (!isUpdateOnly && nextIndexByKey.has(entry.key)) {
        resetReason = `materialized key ${entry.key} is duplicated`;
        break;
      }
      if (!isUpdateOnly) nextIndexByKey.set(entry.key, entry.index);
    }
  } catch (error) {
    resetReason = `reading a materialized key failed: ${error instanceof Error ? error.message : String(error)}`;
  }
  if (resetReason) {
    return { applied: false, materializedCount: entries.size, resetReason };
  }
  const layoutStore = (_b = state.layoutStoreRuntime) == null ? void 0 : _b.store;
  if (layoutStore) {
    for (const operation of operations) {
      if (operation.type === "splice") {
        layoutStore.splice(operation.index, operation.deleteCount, operation.insertCount);
      } else if (operation.type === "move") {
        layoutStore.move(operation.from, operation.to, operation.count);
      } else if (operation.type === "update" && operation.layout === "invalidate") {
        layoutStore.invalidateRange(operation.index, operation.count);
      }
    }
  }
  if (state.props.overrideItemLayout && state.props.numColumns > 1) {
    let spanInvalidationIndex = state.dataSourceSpanInvalidationIndex;
    for (const operation of operations) {
      let operationIndex;
      if (operation.type === "splice") {
        operationIndex = operation.index;
      } else if (operation.type === "move") {
        operationIndex = Math.min(operation.from, operation.to);
      } else if (operation.type === "update" && operation.layout === "invalidate") {
        operationIndex = operation.index;
      }
      if (operationIndex !== void 0) {
        spanInvalidationIndex = Math.min(spanInvalidationIndex != null ? spanInvalidationIndex : operationIndex, operationIndex);
      }
    }
    state.dataSourceSpanInvalidationIndex = spanInvalidationIndex;
    (_c = state.layoutStoreRuntime) == null ? void 0 : _c.transformCachedRowSpans(operations);
  }
  (_d = state.dataSourceAnchorPositions) != null ? _d : state.dataSourceAnchorPositions = anchorPositions;
  if (!isUpdateOnly) {
    state.idCache.length = 0;
    state.indexByKey.clear();
    for (const entry of entries.values()) {
      state.idCache[entry.index] = entry.key;
      state.indexByKey.set(entry.key, entry.index);
    }
  }
  for (const key of removedKeys) {
    state.sizes.delete(key);
    state.sizesKnown.delete(key);
    state.containerItemKeys.delete(key);
    (_e = state.userScrollAnchorReset) == null ? void 0 : _e.keys.delete(key);
    (_g = (_f = state.layoutStoreRuntime) == null ? void 0 : _f.positionListenerOffsets) == null ? void 0 : _g.delete(key);
    notifyPosition$(ctx, key, void 0);
  }
  for (const key of invalidatedKeys) {
    state.sizes.delete(key);
    state.sizesKnown.delete(key);
  }
  for (const [key, change] of changedKeys) {
    const containerId = state.containerItemKeys.get(key);
    const index = nextIndexByKey.get(key);
    if (containerId !== void 0 && index !== void 0) {
      const item = source.getItem(index);
      if (invalidatedKeys.has(key)) {
        state.containerItemGenerations[containerId] = ((_h = state.containerItemGenerations[containerId]) != null ? _h : 0) + 1;
        state.containerItemMetadata.delete(containerId);
      }
      updateContainerItemMetadata(state, containerId, index, item);
      if (change === "shift" && Object.is(peek$(ctx, `containerItemData${containerId}`), item)) {
        continue;
      }
      set$(ctx, `containerItemIndex${containerId}`, index);
      set$(ctx, `containerItemData${containerId}`, item);
      const versionKey = `containerDataVersion${containerId}`;
      set$(ctx, versionKey, ((_i = peek$(ctx, versionKey)) != null ? _i : 0) + 1);
      if (invalidatedKeys.has(key)) {
        (_j = ctx.containerLayoutTriggers.get(containerId)) == null ? void 0 : _j();
      }
    }
  }
  updateViewabilityState(ctx, source, nextIndexByKey, operations);
  state.idsInView = state.idsInView.filter((key) => nextIndexByKey.has(key));
  if (state.lastFirstVisibleItemCallback) {
    const index = nextIndexByKey.get(state.lastFirstVisibleItemCallback.key);
    state.lastFirstVisibleItemCallback = index === void 0 ? void 0 : { ...state.lastFirstVisibleItemCallback, index };
  }
  const finalLength = (_l = (_k = batches.at(-1)) == null ? void 0 : _k.length) != null ? _l : source.getLength();
  const transformClampedIndex = (index) => finalLength > 0 ? Math.min(finalLength - 1, Math.max(0, transformDataSourceIndex(index, operations))) : 0;
  const activeStickyIndex = peek$(ctx, "activeStickyIndex");
  if (activeStickyIndex >= 0) {
    set$(ctx, "activeStickyIndex", finalLength > 0 ? transformClampedIndex(activeStickyIndex) : -1);
  }
  if (!isUpdateOnly) state.scrollTargetPinnedRange = void 0;
  if (((_m = state.scrollingTo) == null ? void 0 : _m.index) !== void 0) {
    state.scrollingTo.index = transformClampedIndex(state.scrollingTo.index);
  }
  if (((_n = state.initialScroll) == null ? void 0 : _n.index) !== void 0) {
    state.initialScroll.index = transformClampedIndex(state.initialScroll.index);
  }
  const bootstrap = (_o = state.initialScroll) == null ? void 0 : _o.bootstrap;
  if ((bootstrap == null ? void 0 : bootstrap.targetIndexSeed) !== void 0) {
    bootstrap.targetIndexSeed = transformClampedIndex(bootstrap.targetIndexSeed);
  }
  if (bootstrap == null ? void 0 : bootstrap.visibleIndices) {
    bootstrap.visibleIndices = bootstrap.visibleIndices.map(transformClampedIndex);
  }
  state.startBuffered = finalLength > 0 ? transformClampedIndex(state.startBuffered) : -1;
  state.endBuffered = finalLength > 0 ? transformClampedIndex(state.endBuffered) : -1;
  state.startNoBuffer = state.startNoBuffer === null || finalLength === 0 ? null : transformClampedIndex(state.startNoBuffer);
  state.endNoBuffer = state.endNoBuffer === null || finalLength === 0 ? null : transformClampedIndex(state.endNoBuffer);
  state.firstFullyOnScreenIndex = state.firstFullyOnScreenIndex === void 0 ? void 0 : transformClampedIndex(state.firstFullyOnScreenIndex);
  state.scrollForNextCalculateItemsInView = void 0;
  return { applied: true, materializedCount: isUpdateOnly ? state.indexByKey.size : entries.size };
}

// src/core/resetLayoutCachesForDataChange.ts
function resetLayoutCachesForDataChange(state) {
  var _a;
  (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store.clearKnownSizes();
  resetLayoutIdentities(state);
}

// src/core/scheduleContainerLayout.ts
function getContainerLayoutEffectScope(ctx) {
  var _a;
  const scheduledIds = ctx.pendingContainerIds;
  ctx.pendingContainerIds = void 0;
  if (scheduledIds === void 0) {
    return void 0;
  }
  const state = ctx.state;
  let targetContainerIds = scheduledIds;
  if (targetContainerIds && ((_a = state.userScrollAnchorReset) == null ? void 0 : _a.keys.size)) {
    targetContainerIds = new Set(targetContainerIds);
    for (const itemKey of state.userScrollAnchorReset.keys) {
      const containerId = state.containerItemKeys.get(itemKey);
      if (containerId !== void 0) {
        targetContainerIds.add(containerId);
      }
    }
  }
  return targetContainerIds;
}
function scheduleContainerLayout(ctx, target) {
  var _a;
  const isAlreadyScheduled = ctx.pendingContainerIds !== void 0;
  const previousIds = ctx.pendingContainerIds;
  if (target === void 0) {
    ctx.pendingContainerIds = null;
  } else if (previousIds !== null) {
    let nextIds = previousIds;
    if (!nextIds) {
      nextIds = typeof target === "number" ? /* @__PURE__ */ new Set([target]) : new Set(target);
    } else if (typeof target === "number") {
      nextIds.add(target);
    } else {
      for (const containerId of target) {
        nextIds.add(containerId);
      }
    }
    ctx.pendingContainerIds = nextIds;
  }
  if (!isAlreadyScheduled) {
    const nextEpoch = ((_a = peek$(ctx, "containerLayoutEpoch")) != null ? _a : 0) + 1;
    set$(ctx, "containerLayoutEpoch", nextEpoch);
  }
}
function measureRowsSkippedWhileHidden(ctx) {
  const containerIds = ctx.hiddenRowContainerIds;
  if (containerIds) {
    ctx.hiddenRowContainerIds = void 0;
    scheduleContainerLayout(ctx, containerIds);
  }
}
function triggerMountedContainerLayouts(ctx) {
  if (IsNewArchitecture) {
    scheduleContainerLayout(ctx);
  } else {
    for (const triggerLayout of ctx.containerLayoutTriggers.values()) {
      triggerLayout();
    }
  }
}

// src/core/prepareDataLayout.ts
function prepareFreshLayoutStore(ctx) {
  var _a, _b;
  const state = ctx.state;
  const { sizesKnown, sizes, props } = state;
  const previous = resetLayoutIdentities(state);
  if (state.didColumnsChange) clearItemSizeHistory(state);
  for (const key of (_a = state.fixedItemSizeKeys) != null ? _a : []) {
    sizesKnown.delete(key);
    sizes.delete(key);
  }
  (_b = state.fixedItemSizeKeys) == null ? void 0 : _b.clear();
  const hasHistory = sizesKnown.size || sizes.size;
  const needsPrefix = state.initialScroll && state.initialScroll.kind !== "offset";
  if (hasHistory) {
    const data = getIndexedData(state);
    const length = data.getLength();
    if (props.hasReliableKeyExtractor) {
      const count = needsPrefix ? length : Math.min(
        length,
        Math.ceil(
          (state.scrollLength + 2 * props.drawDistance) / Math.max(1, getLayoutStorePropEstimatedSize(ctx))
        ) * props.numColumns
      );
      const restore = (index) => {
        const key = data.getKey(index);
        if (props.getFixedItemSize && sizesKnown.has(key) && getFixedItemLayoutSize(ctx, index, data.getItem(index)) !== void 0) {
          sizesKnown.delete(key);
          sizes.delete(key);
        }
        if (sizesKnown.has(key) || sizes.has(key)) {
          state.idCache[index] = key;
          state.indexByKey.set(key, index);
        }
      };
      for (let index = 0; index < count; index++) restore(index);
      if (count < length) {
        for (const slot of Object.keys(previous)) {
          const index = Number(slot);
          if (index >= count && index < length) restore(index);
        }
      }
    } else {
      for (const [key, size] of sizesKnown) {
        const index = Number(key);
        if (index < length) {
          sizes.set(key, size);
          state.idCache[index] = key;
          state.indexByKey.set(key, index);
        }
      }
      sizesKnown.clear();
    }
  }
  rebuildLayoutStoreExact(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  if (props.getFixedItemSize) sampleFixedItemSizes(ctx);
  state.layoutDataChangeEpoch = state.dataChangeEpoch;
  state.scrollForNextCalculateItemsInView = void 0;
  syncLayoutStoreState(ctx);
}
function prepareDataLayout(ctx) {
  var _a;
  const state = ctx.state;
  syncLayoutStoreStructure(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  state.layoutDataChangeEpoch = state.dataChangeEpoch;
  if (state.dataSourceMutationApplied && !state.dataSourceNeedsReset) return false;
  if (!state.dataSourceNeedsReset && reconcileLayoutStoreDataChange(ctx)) return true;
  clearItemSizeHistory(state);
  resetLayoutCachesForDataChange(state);
  (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store.setEstimatedSize(getLayoutStorePropEstimatedSize(ctx));
  triggerMountedContainerLayouts(ctx);
  return false;
}

// src/core/initialScrollLifecycle.ts
function retargetActiveInitialScrollAtEnd(ctx) {
  var _a;
  const state = ctx.state;
  const initialScroll = state.initialScroll;
  if (state.didFinishInitialScroll) {
    return schedulePreservedEndAnchorCorrection(ctx);
  }
  if (!initialScroll || ((_a = state.initialScroll) == null ? void 0 : _a.kind) === "offset" || initialScroll.viewPosition !== 1 || getDataLength(state) === 0) {
    return false;
  }
  return advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
}
function handleInitialScrollLayoutReady(ctx) {
  var _a;
  if (!ctx.state.initialScroll) {
    return;
  }
  const runScroll = () => advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
  runScroll();
  if (((_a = ctx.state.initialScroll) == null ? void 0 : _a.kind) !== "offset") {
    ctx.state.scheduledWork.frame(runScroll, "initialScrollLayout");
  }
  checkFinishedScroll(ctx, { onlyIfAligned: true });
}
function initializeInitialScrollOnMount(ctx, options) {
  var _a, _b;
  const {
    alwaysDispatchInitialScroll,
    dataLength,
    hasFooterComponent,
    initialContentOffset,
    initialScrollAtEnd,
    useBootstrapInitialScroll
  } = options;
  const state = ctx.state;
  const initialScroll = state.initialScroll;
  const resolvedInitialContentOffset = initialContentOffset != null ? initialContentOffset : 0;
  const preserveForFooterLayout = useBootstrapInitialScroll && initialScrollAtEnd && hasFooterComponent;
  if (initialScroll && (initialScroll.contentOffset === void 0 || !!initialScroll.preserveForFooterLayout !== preserveForFooterLayout && ((_a = state.initialScroll) == null ? void 0 : _a.kind) !== "offset")) {
    setInitialScrollTarget(ctx, {
      ...initialScroll,
      contentOffset: resolvedInitialContentOffset,
      preserveForFooterLayout
    });
  }
  if (useBootstrapInitialScroll && initialScroll && ((_b = state.initialScroll) == null ? void 0 : _b.kind) !== "offset") {
    startBootstrapInitialScrollOnMount(ctx, {
      initialScrollAtEnd,
      target: state.initialScroll
    });
    return;
  }
  const hasPendingDataDependentInitialScroll = !!initialScroll && dataLength === 0 && !(resolvedInitialContentOffset === 0 && !initialScrollAtEnd);
  if (!alwaysDispatchInitialScroll && !resolvedInitialContentOffset && !hasPendingDataDependentInitialScroll) {
    if (initialScroll && !initialScrollAtEnd) {
      finishInitialScroll(ctx, {
        resolvedOffset: resolvedInitialContentOffset
      });
    } else {
      setInitialRenderState(ctx, { didInitialScroll: true });
    }
  }
}
function handleInitialScrollDataChange(ctx, options) {
  var _a, _b, _c;
  const {
    dataLength,
    didDataChange,
    didStartFreshData,
    initialScrollAtEnd,
    latestInitialScroll,
    latestInitialScrollSessionKind,
    stylePaddingEnd,
    useBootstrapInitialScroll
  } = options;
  const state = ctx.state;
  const previousInitialScrollDataLength = (_b = (_a = state.initialScroll) == null ? void 0 : _a.previousDataLength) != null ? _b : 0;
  const shouldUseLatestInitialScroll = dataLength > 0 && (!state.hasHadNonEmptyData || didStartFreshData);
  if (didStartFreshData) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
    state.endFollowInterrupted = false;
    state.userScrollContentSize = void 0;
    state.visibleContentAnchor = void 0;
    state.pendingEndMeasurements = void 0;
    set$(ctx, "isFollowingEnd", false);
    state.maintainingScrollAtEnd = void 0;
    state.pendingMaintainScrollAtEnd = false;
  }
  if (dataLength > 0) {
    state.hasHadNonEmptyData = true;
  }
  if (shouldUseLatestInitialScroll) {
    if (latestInitialScroll) {
      setInitialScrollTarget(ctx, {
        ...latestInitialScroll,
        kind: latestInitialScrollSessionKind,
        previousDataLength: previousInitialScrollDataLength
      });
    } else {
      clearPreservedInitialScrollTarget(state);
    }
  }
  if (state.initialScroll) {
    state.initialScroll.previousDataLength = dataLength;
  }
  if (shouldUseLatestInitialScroll && !state.props.dataSource) {
    prepareFreshLayoutStore(ctx);
  }
  if (useBootstrapInitialScroll) {
    handleBootstrapInitialScrollDataChange(ctx, {
      dataLength,
      didDataChange,
      initialScrollAtEnd,
      // A new dataset reuses the empty-to-non-empty bootstrap handoff.
      previousDataLength: didStartFreshData ? 0 : previousInitialScrollDataLength,
      stylePaddingEnd
    });
    return;
  }
  const shouldReplayFinishedOffsetInitialScroll = previousInitialScrollDataLength === 0 && dataLength > 0 && !!state.initialScroll && ((_c = ctx.state.initialScroll) == null ? void 0 : _c.kind) === "offset" && !!state.didFinishInitialScroll;
  if (previousInitialScrollDataLength !== 0 || dataLength === 0 || !state.initialScroll || !state.queuedInitialLayout || state.didFinishInitialScroll && !shouldReplayFinishedOffsetInitialScroll) {
    return;
  }
  if (shouldReplayFinishedOffsetInitialScroll) {
    resetInitialRenderState(ctx, { resetInitialScroll: true });
  }
  advanceCurrentInitialScrollSession(ctx);
}

// src/core/syncMountedContainer.ts
function syncMountedContainer(ctx, containerIndex, itemIndex, options) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
  const state = ctx.state;
  const {
    props: { itemsAreEqual, keyExtractor }
  } = state;
  const assigned = (options == null ? void 0 : options.assigned) ? state.containerItemMetadata.get(containerIndex) : void 0;
  const indexedData = getIndexedData(state);
  const item = assigned ? assigned.itemData : indexedData.getItem(itemIndex);
  if (item === void 0 && indexedData.kind === "array") {
    return { didChangePosition: false, didRefreshData: false };
  }
  const metadata = assigned != null ? assigned : updateContainerItemMetadata(state, containerIndex, itemIndex, item);
  const itemKey = (_a = state.idCache[itemIndex]) != null ? _a : getId(state, itemIndex);
  const deferred = options == null ? void 0 : options.deferred;
  const updateLayout = (_b = options == null ? void 0 : options.updateLayout) != null ? _b : true;
  let didChangePosition = false;
  let didRefreshData = false;
  if (updateLayout) {
    const layout = (_d = options == null ? void 0 : options.layout) != null ? _d : (_c = state.layoutStoreRuntime) == null ? void 0 : _c.store;
    const positionValue = getLayoutOffsetForStore(layout, itemIndex);
    if (positionValue === void 0) {
      set$(ctx, `containerPosition${containerIndex}`, POSITION_OUT_OF_VIEW, deferred);
      return { didChangePosition: false, didRefreshData: false };
    }
    const logicalPosition = (positionValue || 0) - ((_e = options == null ? void 0 : options.scrollAdjustPending) != null ? _e : 0);
    const itemSize = (_f = getLayoutSizeForStore(layout, itemIndex)) != null ? _f : getItemSize(ctx, itemKey, itemIndex, item, void 0, metadata);
    const position = toPhysicalHorizontalItemPosition(state, logicalPosition, itemSize, peek$(ctx, "totalSize"));
    const column = getLayoutColumnForStore(layout, itemIndex) || 1;
    const span = getLayoutSpanForStore(layout, itemIndex) || 1;
    const prevPos = peek$(ctx, `containerPosition${containerIndex}`);
    const prevColumn = peek$(ctx, `containerColumn${containerIndex}`);
    const prevSpan = peek$(ctx, `containerSpan${containerIndex}`);
    if (position > POSITION_OUT_OF_VIEW && position !== prevPos) {
      set$(ctx, `containerPosition${containerIndex}`, position, deferred);
      didChangePosition = true;
    }
    if (column >= 0 && column !== prevColumn) {
      set$(ctx, `containerColumn${containerIndex}`, column, deferred);
    }
    if (span !== prevSpan) {
      set$(ctx, `containerSpan${containerIndex}`, span, deferred);
    }
  }
  if (assigned) return { didChangePosition, didRefreshData };
  const prevIndex = peek$(ctx, `containerItemIndex${containerIndex}`);
  if (prevIndex !== itemIndex) {
    set$(ctx, `containerItemIndex${containerIndex}`, itemIndex, deferred);
  }
  const prevData = peek$(ctx, `containerItemData${containerIndex}`);
  const updateData = () => {
    set$(ctx, `containerItemData${containerIndex}`, item, deferred);
    didRefreshData = true;
  };
  if (prevData !== item) {
    const data = indexedData.getLegacyData();
    const pendingDataComparison = ((_g = state.pendingDataComparison) == null ? void 0 : _g.previousData) === state.previousData && ((_h = state.pendingDataComparison) == null ? void 0 : _h.nextData) === data ? state.pendingDataComparison : void 0;
    const cachedComparison = (_i = pendingDataComparison == null ? void 0 : pendingDataComparison.byIndex[itemIndex]) != null ? _i : 0;
    if (indexedData.kind === "dataSource" || cachedComparison === 2) {
      updateData();
    } else if (cachedComparison !== 1) {
      const nextItemKey = (_j = peek$(ctx, `containerItemKey${containerIndex}`)) != null ? _j : itemKey;
      const prevKey = keyExtractor == null ? void 0 : keyExtractor(prevData, itemIndex);
      if (prevData === void 0 || !keyExtractor || prevKey !== nextItemKey) {
        updateData();
      } else if (!itemsAreEqual) {
        updateData();
      } else {
        const isEqual = itemsAreEqual(prevData, item, itemIndex, data);
        if (!state.pendingDataComparison || state.pendingDataComparison.previousData !== state.previousData || state.pendingDataComparison.nextData !== data) {
          if (state.previousData) {
            state.pendingDataComparison = {
              byIndex: [],
              nextData: data,
              previousData: state.previousData
            };
          }
        }
        if ((_k = state.pendingDataComparison) == null ? void 0 : _k.byIndex) {
          state.pendingDataComparison.byIndex[itemIndex] = isEqual ? 1 : 2;
        }
        if (!isEqual) {
          updateData();
        }
      }
    }
  }
  return { didChangePosition, didRefreshData };
}

// src/utils/findAvailableContainers.ts
function findAvailableContainers(ctx, needNewContainers, startBuffered, endBuffered, pendingRemoval, protectedKeys, reverseItemOrder = false) {
  var _a;
  const numNeeded = needNewContainers.length;
  if (numNeeded === 0) {
    return [];
  }
  const numContainers = peek$(ctx, "numContainers");
  const state = ctx.state;
  const { containerItemMetadata, stickyContainerPool } = state;
  const { getItemType } = state.props;
  const hasItemTypes = !!getItemType;
  const shouldAvoidAssignedContainerReuse = state.props.recycleItems && !!state.props.hasItemLayoutAnimationInternal;
  const focusedContainerIndex = Platform.OS === "web" ? getFocusedContainerIndex(ctx) : void 0;
  const data = getIndexedData(state);
  const allocations = new Array(numNeeded);
  const normalRequests = [];
  const stickyRequests = [];
  for (let order = 0; order < numNeeded; order++) {
    const itemIndex = needNewContainers[order];
    const itemData = data.getItem(itemIndex);
    const itemType = itemData !== void 0 ? getItemType == null ? void 0 : getItemType(itemData, itemIndex) : void 0;
    const request = {
      containerIndex: -1,
      itemData,
      itemIndex,
      itemType: hasItemTypes ? itemType !== void 0 ? String(itemType) : "" : void 0
    };
    allocations[order] = request;
    (state.props.stickyHeaderIndicesSet.has(itemIndex) ? stickyRequests : normalRequests).push(request);
  }
  const normalCandidates = [];
  const stickyCandidates = [];
  for (let containerIndex = 0; containerIndex < numContainers; containerIndex++) {
    const key = peek$(ctx, `containerItemKey${containerIndex}`);
    const isPendingRemoval = !!(pendingRemoval == null ? void 0 : pendingRemoval.has(containerIndex));
    const isProtected = key !== void 0 && (protectedKeys == null ? void 0 : protectedKeys.has(key)) && state.indexByKey.has(key) || containerIndex === focusedContainerIndex && !isPendingRemoval && key !== void 0 && state.indexByKey.has(key);
    if (isProtected) {
      continue;
    }
    if (stickyContainerPool.has(containerIndex)) {
      if (key === void 0 || isPendingRemoval) {
        stickyCandidates.push({ containerIndex, distance: Number.POSITIVE_INFINITY });
      }
    } else if (key === void 0 || isPendingRemoval) {
      normalCandidates.push({
        containerIndex,
        distance: isPendingRemoval || !state.props.recycleItems ? Number.POSITIVE_INFINITY : 0
      });
    } else if (!shouldAvoidAssignedContainerReuse) {
      const index = state.indexByKey.get(key);
      if (index !== void 0 && (index < startBuffered || index > endBuffered)) {
        const distance = index < startBuffered ? startBuffered - index : index - endBuffered;
        normalCandidates.push({ containerIndex, distance });
      }
    }
  }
  normalCandidates.sort(comparatorByDistance);
  let nextNewContainerIndex = numContainers;
  const assignFromPool = (pendingRequests, candidates, allowCrossType) => {
    if (!pendingRequests.length || !candidates.length) return;
    let first = 0;
    const assignMatching = (matches) => {
      var _a2;
      for (const request of pendingRequests) {
        if (first === candidates.length) break;
        if (request.containerIndex >= 0) continue;
        for (let i = first; i < candidates.length; i++) {
          const { containerIndex } = candidates[i];
          if (containerIndex < 0 || matches && !matches((_a2 = containerItemMetadata.get(containerIndex)) == null ? void 0 : _a2.itemType, request.itemType))
            continue;
          request.containerIndex = containerIndex;
          pendingRemoval == null ? void 0 : pendingRemoval.delete(containerIndex);
          candidates[i].containerIndex = -1;
          while (first < candidates.length && candidates[first].containerIndex < 0) first++;
          break;
        }
      }
    };
    if (hasItemTypes) {
      assignMatching((containerType, requestType) => requestType !== void 0 && containerType === requestType);
    }
    assignMatching((containerType) => containerType === void 0);
    if (allowCrossType) {
      assignMatching();
    }
  };
  assignFromPool(normalRequests, normalCandidates, true);
  assignFromPool(stickyRequests, stickyCandidates, false);
  for (const request of allocations) {
    if (request.containerIndex >= 0) continue;
    request.containerIndex = nextNewContainerIndex++;
    if (state.props.stickyHeaderIndicesSet.has(request.itemIndex)) {
      stickyContainerPool.add(request.containerIndex);
    }
  }
  if (normalRequests.length > 1 || stickyRequests.length > 1) {
    const containerIndices = [];
    const buffered = (index) => index >= startBuffered && index <= endBuffered;
    const compare = (a, b) => Number(buffered(b.itemIndex)) - Number(buffered(a.itemIndex)) || (reverseItemOrder ? b.itemIndex - a.itemIndex : a.itemIndex - b.itemIndex);
    const reorder = (group) => {
      if (group.length < 2) return;
      let slotsSorted = true;
      let itemsSorted = true;
      for (let i = 1; i < group.length; i++) {
        if (group[i - 1].containerIndex > group[i].containerIndex) slotsSorted = false;
        if (itemsSorted && compare(group[i - 1], group[i]) > 0) itemsSorted = false;
      }
      if (slotsSorted && itemsSorted) return;
      containerIndices.length = 0;
      for (const request of group) containerIndices.push(request.containerIndex);
      if (!slotsSorted) containerIndices.sort(comparatorByIndex);
      if (!itemsSorted) group.sort(compare);
      for (let i = 0; i < group.length; i++) group[i].containerIndex = containerIndices[i];
    };
    const reorderPool = (pool) => {
      if (pool.length < 2) return;
      if (!hasItemTypes) return reorder(pool);
      const groups = /* @__PURE__ */ new Map();
      for (const request of pool) {
        const group = groups.get(request.itemType);
        if (group) group.push(request);
        else groups.set(request.itemType, [request]);
      }
      for (const group of groups.values()) reorder(group);
    };
    reorderPool(normalRequests);
    reorderPool(stickyRequests);
  }
  if (IS_DEV && !isSparePoolPending(state)) {
    const numContainersPooled = (_a = peek$(ctx, "numContainersPooled")) != null ? _a : Number.POSITIVE_INFINITY;
    if (nextNewContainerIndex > numContainersPooled) {
      console.warn(
        "[legend-list] No unused container available, so creating one on demand. This can be a minor performance issue and is likely caused by the estimatedItemSize being too large. Consider decreasing estimatedItemSize.",
        {
          debugInfo: {
            numContainers,
            numContainersPooled,
            numNeeded,
            stillNeeded: nextNewContainerIndex - numContainers
          }
        }
      );
    }
  }
  return allocations;
}
function comparatorByDistance(a, b) {
  return b.distance - a.distance;
}
function comparatorByIndex(a, b) {
  return a - b;
}
function getFocusedContainerIndex(ctx) {
  var _a;
  let focused;
  for (const [containerIndex, viewRef] of ctx.viewRefs) {
    const element = viewRef.current;
    if (element) {
      if (focused === void 0) {
        focused = element.getRootNode().activeElement;
        if (!focused || !((_a = element.parentNode) == null ? void 0 : _a.contains(focused))) return void 0;
      }
      if (element.contains(focused)) return containerIndex;
    }
  }
}

// src/core/reconcileContainers.ts
function releaseInactiveContainers(ctx, range, remove, deferred) {
  var _a;
  const { currentStickyIdx, drawDistance, pinned, protectedContainerKeys, scroll } = range;
  const { state } = ctx;
  const layout = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  const stickyArray = state.props.stickyHeaderIndicesArr;
  for (const containerIndex of state.stickyContainerPool) {
    const itemKey = peek$(ctx, `containerItemKey${containerIndex}`);
    if (itemKey === void 0 || (protectedContainerKeys == null ? void 0 : protectedContainerKeys.has(itemKey))) continue;
    const itemIndex = state.indexByKey.get(itemKey);
    if (itemIndex === void 0 || pinned.has(itemIndex)) continue;
    const arrayIdx = getStickyHeaderPosition(state, itemIndex);
    if (arrayIdx === -1) {
      state.stickyContainerPool.delete(containerIndex);
      if (peek$(ctx, `containerSticky${containerIndex}`)) {
        set$(ctx, `containerSticky${containerIndex}`, false, deferred);
      }
      continue;
    }
    const isRecentSticky = arrayIdx >= currentStickyIdx - 1 && arrayIdx <= currentStickyIdx + 1;
    if (isRecentSticky || state.startBuffered !== null && itemIndex >= state.startBuffered && itemIndex <= state.endBuffered)
      continue;
    const nextPos = getLayoutOffsetForStore(layout, stickyArray[arrayIdx + 1]);
    if (nextPos !== void 0 && scroll > nextPos + drawDistance * 2) remove(containerIndex);
  }
}
function reconcileContainers(ctx, range) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const { state } = ctx;
  const {
    dataLength,
    didDataChange,
    pinned,
    prevNumContainers,
    protectedContainerKeys,
    scrollAdjustPending,
    stickyHeadersChanged
  } = range;
  const {
    containerItemKeys,
    idCache,
    indexByKey,
    props: { keyExtractor, stickyHeaderIndicesSet },
    startBuffered,
    endBuffered
  } = state;
  const layout = (_a = state.layoutStoreRuntime) == null ? void 0 : _a.store;
  let changedContainerIds;
  const markChanged = (slot) => {
    var _a2;
    changedContainerIds != null ? changedContainerIds : changedContainerIds = /* @__PURE__ */ new Set();
    changedContainerIds.add(slot);
    state.containerItemGenerations[slot] = ((_a2 = state.containerItemGenerations[slot]) != null ? _a2 : 0) + 1;
  };
  let numContainers = prevNumContainers;
  let pendingRemoval;
  const remove = (slot) => {
    pendingRemoval != null ? pendingRemoval : pendingRemoval = /* @__PURE__ */ new Set();
    pendingRemoval.add(slot);
  };
  if (didDataChange) {
    for (let i = 0; i < numContainers; i++) {
      const itemKey = peek$(ctx, `containerItemKey${i}`);
      if (!keyExtractor || itemKey !== void 0 && !indexByKey.has(itemKey)) {
        remove(i);
      }
    }
  }
  const deferred = /* @__PURE__ */ new Map();
  const syncSticky = (slot, index) => {
    const sticky = stickyHeaderIndicesSet.has(index);
    const signal = `containerSticky${slot}`;
    if (sticky || peek$(ctx, signal)) set$(ctx, signal, sticky, deferred);
    if (sticky || pinned.has(index)) state.stickyContainerPool.add(slot);
    else state.stickyContainerPool.delete(slot);
  };
  if ((stickyHeadersChanged || didDataChange && stickyHeaderIndicesSet.size > 0) && containerItemKeys.size) {
    for (const [key, slot] of containerItemKeys) {
      const index = indexByKey.get(key);
      if (index !== void 0) syncSticky(slot, index);
    }
    set$(ctx, "stickySettle", ((_b = peek$(ctx, "stickySettle")) != null ? _b : 0) + 1, deferred);
  }
  if (state.stickyContainerPool.size) {
    releaseInactiveContainers(ctx, range, remove, deferred);
  }
  if (startBuffered !== null || pinned.size) {
    const allocationStart = startBuffered != null ? startBuffered : 0;
    const allocationEnd = endBuffered != null ? endBuffered : -1;
    const needNewContainers = [];
    for (let i = allocationStart; i <= allocationEnd; i++) {
      const id = (_c = idCache[i]) != null ? _c : getId(state, i);
      if (!containerItemKeys.has(id)) needNewContainers.push(i);
    }
    for (const index of pinned) {
      if (index < 0 || index >= dataLength) continue;
      const id = (_d = idCache[index]) != null ? _d : getId(state, index);
      const slot = containerItemKeys.get(id);
      if (slot !== void 0) state.stickyContainerPool.add(slot);
      else if (id !== void 0 && (index < allocationStart || index > allocationEnd))
        needNewContainers.push(index);
    }
    if (needNewContainers.length > 0) {
      const availableContainerAllocations = findAvailableContainers(
        ctx,
        needNewContainers,
        allocationStart,
        allocationEnd,
        pendingRemoval,
        protectedContainerKeys,
        range.reverse
      );
      for (const allocation of availableContainerAllocations) {
        const { containerIndex, itemData, itemIndex: i, itemType } = allocation;
        const id = (_e = idCache[i]) != null ? _e : getId(state, i);
        const oldKey = peek$(ctx, `containerItemKey${containerIndex}`);
        state.containerItemMetadata.set(
          containerIndex,
          createContainerItemMetadata(state, i, itemData, itemType)
        );
        if (oldKey !== id) {
          if (oldKey !== void 0) containerItemKeys.delete(oldKey);
          markChanged(containerIndex);
          if (state.props.hideItemsUntilMeasured) {
            const isLayoutReady = state.sizesKnown.has(id) || resolveContainerItemMetadata(state, containerIndex, i, itemData).fixedItemSize !== void 0;
            set$(ctx, `containerLayoutReady${containerIndex}`, isLayoutReady, deferred);
          }
        }
        indexByKey.set(id, i);
        set$(ctx, `containerItemKey${containerIndex}`, id, deferred);
        set$(ctx, `containerItemIndex${containerIndex}`, i, deferred);
        set$(ctx, `containerItemData${containerIndex}`, itemData, deferred);
        containerItemKeys.set(id, containerIndex);
        (_f = state.userScrollAnchorReset) == null ? void 0 : _f.keys.add(id);
        syncSticky(containerIndex, i);
        if (containerIndex >= numContainers) {
          numContainers = containerIndex + 1;
        }
      }
      if (numContainers !== prevNumContainers) {
        set$(ctx, "numContainers", numContainers);
        if (numContainers > peek$(ctx, "numContainersPooled")) {
          set$(
            ctx,
            "numContainersPooled",
            isSparePoolPending(state) ? numContainers : getExpandedContainerPoolSize(dataLength, numContainers)
          );
        }
      }
    }
    if (((_g = state.userScrollAnchorReset) == null ? void 0 : _g.keys.size) === 0) {
      state.userScrollAnchorReset = void 0;
    }
  }
  let didChangePositions = false;
  let didChangeIndex = false;
  const canReuseContainerSync = peek$(ctx, "numColumns") === 1 && !isHorizontalRTL(state);
  const syncOnlyChanged = canReuseContainerSync && state.containerSyncAdjust === scrollAdjustPending && !didDataChange && !state.didDataChange && !range.forceFullItemPositions && !state.stickyContainerPool.size;
  state.containerSyncAdjust = canReuseContainerSync ? scrollAdjustPending : void 0;
  const syncCount = syncOnlyChanged && !changedContainerIds ? 0 : numContainers;
  for (let i = 0; i < syncCount; i++) {
    const assigned = changedContainerIds == null ? void 0 : changedContainerIds.has(i);
    if (syncOnlyChanged && !assigned) continue;
    const itemKey = peek$(ctx, `containerItemKey${i}`);
    if (pendingRemoval == null ? void 0 : pendingRemoval.has(i)) {
      if (itemKey !== void 0) {
        containerItemKeys.delete(itemKey);
        markChanged(i);
      }
      state.containerItemMetadata.delete(i);
      if (state.stickyContainerPool.delete(i)) {
        set$(ctx, `containerSticky${i}`, false, deferred);
      }
      set$(ctx, `containerItemKey${i}`, void 0, deferred);
      set$(ctx, `containerItemIndex${i}`, void 0, deferred);
      set$(ctx, `containerItemData${i}`, void 0, deferred);
      set$(ctx, `containerPosition${i}`, POSITION_OUT_OF_VIEW, deferred);
      set$(ctx, `containerColumn${i}`, -1, deferred);
      set$(ctx, `containerSpan${i}`, 1, deferred);
    } else {
      const itemIndex = indexByKey.get(itemKey);
      if (itemIndex !== void 0) {
        didChangeIndex || (didChangeIndex = peek$(ctx, `containerItemIndex${i}`) !== itemIndex);
        didChangePositions = syncMountedContainer(ctx, i, itemIndex, {
          assigned,
          deferred,
          layout,
          scrollAdjustPending
        }).didChangePosition || didChangePositions;
      }
    }
  }
  for (const [listener, value] of deferred) {
    listener(value);
  }
  if (changedContainerIds && (IsNewArchitecture || Platform.OS === "web")) {
    scheduleContainerLayout(ctx, changedContainerIds);
  } else if (Platform.OS === "web" && didChangeIndex) {
    set$(ctx, "containerLayoutEpoch", ((_h = peek$(ctx, "containerLayoutEpoch")) != null ? _h : 0) + 1);
  }
  if (Platform.OS === "web" && didChangePositions) {
    set$(ctx, "lastPositionUpdate", Date.now());
  }
}

// src/core/viewability.ts
function ensureViewabilityState(ctx, configId) {
  let map = ctx.mapViewabilityConfigStates;
  if (!map) {
    map = /* @__PURE__ */ new Map();
    ctx.mapViewabilityConfigStates = map;
  }
  let state = map.get(configId);
  if (!state) {
    state = {
      end: -1,
      endBuffered: -1,
      previousEnd: -1,
      previousStart: -1,
      start: -1,
      startBuffered: -1,
      viewableItems: []
    };
    map.set(configId, state);
  }
  return state;
}
function setupViewability(props, ctx) {
  const { viewabilityConfig, viewabilityConfigCallbackPairs, onViewableItemsChanged } = props;
  let missingPairIds = 0;
  const pairs = (viewabilityConfigCallbackPairs != null ? viewabilityConfigCallbackPairs : []).map((pair, index) => {
    if (pair.viewabilityConfig.id === void 0) missingPairIds++;
    const normalizedConfig = normalizeViewabilityConfig(pair.viewabilityConfig, `pair-${index}`);
    return normalizedConfig === pair.viewabilityConfig ? pair : { ...pair, viewabilityConfig: normalizedConfig };
  });
  pairs.push({
    onViewableItemsChanged,
    viewabilityConfig: normalizeViewabilityConfig(viewabilityConfig, "")
  });
  const configIds = new Set(pairs.map(({ viewabilityConfig: config }) => config.id));
  if (missingPairIds > 1 || configIds.size !== pairs.length) {
    warnDevOnce(
      "viewability-duplicate-config-id",
      "Each viewability config must have a unique id when using multiple configs."
    );
  }
  if (ctx) {
    for (const id of ctx.mapViewabilityConfigStates.keys()) {
      if (!configIds.has(id)) {
        ctx.state.scheduledWork.cancel(`viewability:${id}`);
        ctx.mapViewabilityConfigStates.delete(id);
      }
    }
  }
  return pairs;
}
function normalizeViewabilityConfig(config, defaultId) {
  var _a;
  const normalized = config != null ? config : {};
  const hasThreshold = normalized.itemVisiblePercentThreshold !== void 0 || normalized.viewAreaCoveragePercentThreshold !== void 0;
  if (normalized.id !== void 0 && hasThreshold) {
    return normalized;
  }
  return {
    ...normalized,
    id: (_a = normalized.id) != null ? _a : defaultId,
    ...hasThreshold ? void 0 : { viewAreaCoveragePercentThreshold: 0 }
  };
}
function getViewabilityStartOffset(config) {
  var _a;
  const startOffset = (_a = config == null ? void 0 : config.startOffset) != null ? _a : 0;
  return Number.isFinite(startOffset) && startOffset > 0 ? startOffset : 0;
}
function hasViewabilityConsumers(ctx, pairs = ((_a) => (_a = ctx.state) == null ? void 0 : _a.viewabilityConfigCallbackPairs)()) {
  var _a2, _b, _c, _d;
  return !!(pairs == null ? void 0 : pairs.some((pair) => !!pair.onViewableItemsChanged)) || ((_b = (_a2 = ctx.mapViewabilityCallbacks) == null ? void 0 : _a2.size) != null ? _b : 0) > 0 || ((_d = (_c = ctx.mapViewabilityAmountCallbacks) == null ? void 0 : _c.size) != null ? _d : 0) > 0;
}
function requestViewabilityRecalculation(ctx) {
  var _a;
  const state = ctx.state;
  if (state) {
    state.scrollForNextCalculateItemsInView = void 0;
    (_a = state.triggerCalculateItemsInView) == null ? void 0 : _a.call(state);
  }
}
function recordViewabilityInteraction(ctx) {
  if (!ctx.state.hasViewabilityInteraction) {
    ctx.state.hasViewabilityInteraction = true;
    requestViewabilityRecalculation(ctx);
  }
}
function updateViewableItems(ctx, viewabilityConfigCallbackPairs, scrollSize, start, end, startBuffered = start, endBuffered = end, layout) {
  const state = ctx.state;
  const indexedData = getIndexedData(state);
  for (let pairIndex = 0; pairIndex < viewabilityConfigCallbackPairs.length; pairIndex++) {
    const viewabilityConfigCallbackPair = viewabilityConfigCallbackPairs[pairIndex];
    if (viewabilityConfigCallbackPair.viewabilityConfig.waitForInteraction && !state.hasViewabilityInteraction) {
      state.scheduledWork.cancel(`viewability:${viewabilityConfigCallbackPair.viewabilityConfig.id}`);
      const configState = ctx.mapViewabilityConfigStates.get(viewabilityConfigCallbackPair.viewabilityConfig.id);
      if (configState) configState.minimumViewTime = void 0;
      continue;
    }
    const publishAmounts = pairIndex === viewabilityConfigCallbackPairs.length - 1;
    const viewabilityState = ensureViewabilityState(ctx, viewabilityConfigCallbackPair.viewabilityConfig.id);
    viewabilityState.start = start;
    viewabilityState.end = end;
    viewabilityState.startBuffered = startBuffered;
    viewabilityState.endBuffered = endBuffered;
    updateViewableItemsWithConfig(
      indexedData,
      viewabilityConfigCallbackPair,
      state,
      ctx,
      scrollSize,
      layout,
      publishAmounts
    );
  }
}
function updateViewableItemsWithConfig(data, viewabilityConfigCallbackPair, state, ctx, scrollSize, layout, publishAmounts = false) {
  const { viewabilityConfig, onViewableItemsChanged } = viewabilityConfigCallbackPair;
  const configId = viewabilityConfig.id;
  const viewabilityState = ensureViewabilityState(ctx, configId);
  const { viewableItems: previousViewableItems, start, end, startBuffered, endBuffered } = viewabilityState;
  const minimumViewTime = Math.max(0, Number(viewabilityConfig.minimumViewTime) || 0);
  const timerKey = `viewability:${configId}`;
  let timing = viewabilityState.minimumViewTime;
  if (minimumViewTime > 0) {
    if (!timing || timing.dataSource !== state.props.dataSource || timing.dataKey !== state.props.dataKey) {
      state.scheduledWork.cancel(timerKey);
      timing = viewabilityState.minimumViewTime = {
        dataKey: state.props.dataKey,
        dataSource: state.props.dataSource,
        since: /* @__PURE__ */ new Map()
      };
    }
  } else if (timing) {
    state.scheduledWork.cancel(timerKey);
    timing = viewabilityState.minimumViewTime = void 0;
  }
  const now = timing ? performance.now() : 0;
  const visibleKeys = timing ? /* @__PURE__ */ new Set() : void 0;
  let nextDeadline;
  let staleViewabilityAmountIds;
  for (const [containerId, value] of ctx.mapViewabilityAmountValues) {
    const nextValue = computeViewability(
      state,
      ctx,
      layout,
      viewabilityConfig,
      containerId,
      value.key,
      scrollSize,
      value.item,
      value.index,
      publishAmounts
    );
    if (nextValue.sizeVisible < 0) {
      staleViewabilityAmountIds != null ? staleViewabilityAmountIds : staleViewabilityAmountIds = [];
      staleViewabilityAmountIds.push(containerId);
    }
  }
  const changed = [];
  const previousViewableKeys = /* @__PURE__ */ new Set();
  if (previousViewableItems) {
    for (const viewToken of previousViewableItems) {
      previousViewableKeys.add(viewToken.key);
      const currentIndex = state.indexByKey.get(viewToken.key);
      const currentItem = currentIndex !== void 0 ? data.getItem(currentIndex) : void 0;
      const containerId = findContainerId(ctx, viewToken.key);
      let isStillViewable = false;
      if (currentIndex !== void 0 && (currentItem !== void 0 || data.kind === "dataSource")) {
        isStillViewable = checkIsViewable(
          state,
          ctx,
          layout,
          viewabilityConfig,
          containerId,
          viewToken.key,
          scrollSize,
          currentItem,
          currentIndex,
          publishAmounts
        );
      }
      const since = timing == null ? void 0 : timing.since.get(viewToken.key);
      if (timing && (since === void 0 || now - since < minimumViewTime)) {
        isStillViewable = false;
      }
      if (!isStillViewable) {
        changed.push({
          ...viewToken,
          index: currentIndex != null ? currentIndex : viewToken.index,
          isViewable: false,
          item: currentItem != null ? currentItem : viewToken.item
        });
      }
    }
  }
  const viewableItems = [];
  const startIndex = Math.max(0, start);
  const endIndex = Math.min(end, data.getLength() - 1);
  for (let i = startIndex; i <= endIndex; i++) {
    const item = data.getItem(i);
    if (item !== void 0 || data.kind === "dataSource") {
      const key = getId(state, i);
      const containerId = findContainerId(ctx, key);
      const amount = computeViewability(
        state,
        ctx,
        layout,
        viewabilityConfig,
        containerId,
        key,
        scrollSize,
        item,
        i,
        publishAmounts && !timing
      );
      if (amount.isViewable) {
        if (timing) {
          visibleKeys.add(key);
          let since = timing.since.get(key);
          if (since === void 0) {
            since = now;
            timing.since.set(key, since);
          }
          const deadline = since + minimumViewTime;
          if (now < deadline) {
            nextDeadline = Math.min(nextDeadline != null ? nextDeadline : deadline, deadline);
            continue;
          }
          if (publishAmounts) publishViewabilityAmount(ctx, amount);
        }
        const viewToken = {
          containerId,
          index: i,
          isViewable: true,
          item,
          key
        };
        viewableItems.push(viewToken);
        if (!previousViewableKeys.has(viewToken.key)) {
          changed.push(viewToken);
        }
      }
    }
  }
  if (timing) {
    for (const key of timing.since.keys()) {
      if (!visibleKeys.has(key)) timing.since.delete(key);
    }
    if (nextDeadline !== timing.deadline || nextDeadline !== void 0 && !state.scheduledWork.has(timerKey)) {
      state.scheduledWork.cancel(timerKey);
      timing.deadline = nextDeadline;
      if (nextDeadline !== void 0 && Number.isFinite(nextDeadline)) {
        const scheduledTiming = timing;
        state.scheduledWork.timeout(
          () => {
            if (viewabilityState.minimumViewTime !== scheduledTiming) return;
            scheduledTiming.deadline = void 0;
            const currentPairs = state.viewabilityConfigCallbackPairs;
            const currentPair = currentPairs ? currentPairs.find((pair) => pair.viewabilityConfig.id === configId) : viewabilityConfigCallbackPair;
            if (currentPair && hasViewabilityConsumers(ctx, currentPairs != null ? currentPairs : [currentPair])) {
              updateViewableItemsWithConfig(
                getIndexedData(state),
                currentPair,
                state,
                ctx,
                state.scrollLength,
                void 0,
                publishAmounts
              );
            }
          },
          Math.min(2147483647, Math.max(0, nextDeadline - now)),
          timerKey
        );
      }
    }
  }
  Object.assign(viewabilityState, {
    previousEnd: end,
    previousStart: start,
    viewableItems
  });
  if (changed.length > 0) {
    viewabilityState.viewableItems = viewableItems;
    for (let i = 0; i < changed.length; i++) {
      const change = changed[i];
      maybeUpdateViewabilityCallback(ctx, configId, change.containerId, change);
    }
    if (onViewableItemsChanged) {
      onViewableItemsChanged({ changed, end, endBuffered, start, startBuffered, viewableItems });
    }
  }
  if (staleViewabilityAmountIds) {
    for (const containerId of staleViewabilityAmountIds) {
      const value = ctx.mapViewabilityAmountValues.get(containerId);
      if (value && value.sizeVisible < 0) {
        ctx.mapViewabilityAmountValues.delete(containerId);
      }
    }
  }
}
function areViewabilityAmountTokensEqual(prev, next) {
  return !!prev && prev.containerId === next.containerId && prev.index === next.index && prev.isViewable === next.isViewable && prev.item === next.item && prev.key === next.key && prev.percentOfScroller === next.percentOfScroller && prev.percentVisible === next.percentVisible && prev.scrollSize === next.scrollSize && prev.size === next.size && prev.sizeVisible === next.sizeVisible;
}
function computeViewability(state, ctx, layout, viewabilityConfig, containerId, key, scrollSize, item, index, publishAmount) {
  var _a, _b, _c, _d;
  scrollSize = Math.max(0, scrollSize - ((_a = state.viewabilityInsetEnd) != null ? _a : 0));
  const { scroll: scrollState } = state;
  const topPad = getStartOffsetAdjustment(ctx);
  const { itemVisiblePercentThreshold, viewAreaCoveragePercentThreshold } = viewabilityConfig;
  const viewAreaMode = viewAreaCoveragePercentThreshold != null;
  const viewablePercentThreshold = viewAreaMode ? viewAreaCoveragePercentThreshold : itemVisiblePercentThreshold;
  const startOffset = getViewabilityStartOffset(viewabilityConfig);
  const effectiveScrollSize = Math.max(0, scrollSize - startOffset);
  const scroll = scrollState - topPad + startOffset;
  const store = layout != null ? layout : (_b = state.layoutStoreRuntime) == null ? void 0 : _b.store;
  const position = getLayoutOffsetForStore(store, index);
  const size = (_c = getLayoutSizeForStore(store, index)) != null ? _c : 0;
  if (position === void 0) {
    const value2 = {
      containerId,
      index,
      isViewable: false,
      item,
      key,
      percentOfScroller: 0,
      percentVisible: 0,
      scrollSize: effectiveScrollSize,
      size,
      sizeVisible: -1
    };
    if (publishAmount) {
      publishViewabilityAmount(ctx, value2);
    }
    return value2;
  }
  const top = position - scroll;
  const bottom = top + size;
  const isEntirelyVisible = top >= 0 && bottom <= effectiveScrollSize && bottom > top;
  const sizeVisible = isEntirelyVisible ? size : Math.min(bottom, effectiveScrollSize) - Math.max(top, 0);
  const percentVisible = size ? isEntirelyVisible ? 100 : 100 * (sizeVisible / size) : 0;
  const percentOfScroller = effectiveScrollSize > 0 ? 100 * (sizeVisible / effectiveScrollSize) : 0;
  const percent = isEntirelyVisible ? 100 : viewAreaMode ? percentOfScroller : percentVisible;
  const allowsZeroCoverage = !(((_d = viewabilityConfig.minimumViewTime) != null ? _d : 0) > 0) && startOffset === 0 && !state.viewabilityInsetEnd;
  const isViewable = effectiveScrollSize > 0 && (sizeVisible > 0 || sizeVisible === 0 && allowsZeroCoverage) && percent >= (viewablePercentThreshold != null ? viewablePercentThreshold : 0);
  const value = {
    containerId,
    index,
    isViewable,
    item,
    key,
    percentOfScroller,
    percentVisible,
    scrollSize: effectiveScrollSize,
    size,
    sizeVisible
  };
  if (publishAmount) {
    publishViewabilityAmount(ctx, value);
  }
  return value;
}
function publishViewabilityAmount(ctx, value) {
  var _a;
  const prev = ctx.mapViewabilityAmountValues.get(value.containerId);
  if (!areViewabilityAmountTokensEqual(prev, value)) {
    ctx.mapViewabilityAmountValues.set(value.containerId, value);
    (_a = ctx.mapViewabilityAmountCallbacks.get(value.containerId)) == null ? void 0 : _a(value);
  }
}
function checkIsViewable(state, ctx, layout, viewabilityConfig, containerId, key, scrollSize, item, index, publishAmount) {
  const value = computeViewability(
    state,
    ctx,
    layout,
    viewabilityConfig,
    containerId,
    key,
    scrollSize,
    item,
    index,
    publishAmount
  );
  return value.isViewable;
}
function maybeUpdateViewabilityCallback(ctx, configId, containerId, viewToken) {
  const key = containerId + configId;
  ctx.mapViewabilityValues.set(key, viewToken);
  const cb = ctx.mapViewabilityCallbacks.get(key);
  cb == null ? void 0 : cb(viewToken);
}
function areViewabilityConfigsEqual(a, b) {
  return (a == null ? void 0 : a.id) === (b == null ? void 0 : b.id) && (a == null ? void 0 : a.itemVisiblePercentThreshold) === (b == null ? void 0 : b.itemVisiblePercentThreshold) && (a == null ? void 0 : a.minimumViewTime) === (b == null ? void 0 : b.minimumViewTime) && (a == null ? void 0 : a.startOffset) === (b == null ? void 0 : b.startOffset) && (a == null ? void 0 : a.viewAreaCoveragePercentThreshold) === (b == null ? void 0 : b.viewAreaCoveragePercentThreshold) && (a == null ? void 0 : a.waitForInteraction) === (b == null ? void 0 : b.waitForInteraction);
}
function resetViewabilityTimers(ctx) {
  for (const [configId, value] of ctx.mapViewabilityConfigStates) {
    value.minimumViewTime = void 0;
    ctx.state.scheduledWork.cancel(`viewability:${configId}`);
  }
}
var unstableBatchedUpdates = ReactNative__namespace.unstable_batchedUpdates;
var batchedUpdates = typeof unstableBatchedUpdates === "function" ? unstableBatchedUpdates : (fn) => fn();

// src/utils/setDidLayout.ts
function setDidLayout(ctx) {
  const state = ctx.state;
  state.queuedInitialLayout = true;
  checkThresholds(ctx);
  setInitialRenderState(ctx, { didLayout: true });
  if (state.pendingMaintainScrollAtEnd) {
    doMaintainScrollAtEnd(ctx);
  }
}

// src/core/calculateItemsInView.ts
var RENDER_RANGE_PROJECTION_FULL_VELOCITY = 4;
var RENDER_RANGE_PROJECTION_SETTLE_DELAY = 100;
var EMPTY_INDEX_SET = /* @__PURE__ */ new Set();
function getProjectedBufferAdjustment(scrollVelocity, trailingBuffer) {
  if (trailingBuffer <= 0) {
    return 0;
  }
  const velocityProgress = Math.min(1, Math.abs(scrollVelocity) / RENDER_RANGE_PROJECTION_FULL_VELOCITY);
  return Math.sign(scrollVelocity) * trailingBuffer * velocityProgress;
}
function scheduleRenderRangeProjectionSettle(ctx) {
  const state = ctx.state;
  const key = "renderRangeProjection";
  state.renderRangeProjectionSettleAt = performance.now() + RENDER_RANGE_PROJECTION_SETTLE_DELAY;
  if (state.scheduledWork.has(key)) {
    return;
  }
  const settle = () => {
    var _a;
    const remaining = Math.ceil(state.renderRangeProjectionSettleAt - performance.now());
    if (remaining > 0) {
      state.scheduledWork.timeout(settle, remaining, key);
    } else {
      state.scrollHistory.length = 0;
      (_a = state.triggerCalculateItemsInView) == null ? void 0 : _a.call(state);
    }
  };
  state.scheduledWork.timeout(settle, RENDER_RANGE_PROJECTION_SETTLE_DELAY, key);
}
function getIdsInVisibleRange(state, range) {
  var _a, _b;
  const idsInView = [];
  const firstVisibleAnchorIndex = (_a = range.firstFullyOnScreenIndex) != null ? _a : range.startNoBuffer;
  if (firstVisibleAnchorIndex !== null && firstVisibleAnchorIndex !== void 0 && range.endNoBuffer !== null) {
    for (let i = firstVisibleAnchorIndex; i <= range.endNoBuffer; i++) {
      const id = (_b = state.idCache[i]) != null ? _b : getId(state, i);
      idsInView.push(id);
    }
  }
  return idsInView;
}
function getVisibleLoopItemSize(ctx, index, size, initial) {
  var _a;
  const { state } = ctx;
  if (initial || !state.didContainersLayout && state.props.getFixedItemSize) {
    return (_a = getKnownOrFixedItemSize(ctx, index, state.idCache[index])) != null ? _a : size;
  }
  return size;
}
function reconcileLayoutStorePinnedIndices(ctx, currentStickyIdx, renderedRange, destinationStickyIdx = -1, pinRows) {
  var _a;
  const { state } = ctx;
  const { alwaysRenderIndicesSet, stickyHeaderIndicesArr } = state.props;
  const pin = state.scrollTargetPinnedRange;
  const preparation = state.scrollPreparation ;
  if (!alwaysRenderIndicesSet.size && !pin && !preparation && currentStickyIdx < 0 && destinationStickyIdx < 0)
    return false;
  let didChange = false;
  const prepare = (start, end = start) => {
    if (renderedRange && start >= renderedRange.start && end <= renderedRange.end) return;
    didChange = materializeFixedLayoutStoreRange(ctx, start, end) || didChange;
    materializeLayoutStoreRange(ctx, start, end);
  };
  for (const index of alwaysRenderIndicesSet) prepare(index);
  if (pin) {
    pinRows == null ? void 0 : pinRows(pin.start, pin.end);
    prepare(pin.start, pin.end);
  }
  if (preparation && preparation.generation === state.dataChangeEpoch) {
    const store = getActiveLayoutStore(ctx);
    const adjustment = ((_a = peek$(ctx, "scrollAdjustPending")) != null ? _a : 0) - getStartOffsetAdjustment(ctx);
    const prepareViewport = (offset) => {
      const top = offset + adjustment;
      const start = Math.max(0, top);
      const range = store == null ? void 0 : store.findIndexRangeAtOffsets(start, Math.max(start, top + state.scrollLength));
      if (range) {
        pinRows == null ? void 0 : pinRows(range.start, range.end);
        prepare(range.start, range.end);
      }
    };
    prepareViewport(preparation.source);
    prepareViewport(preparation.destination);
  }
  const prepareSticky = (position, mount) => {
    for (let i = position; i >= 0 && i >= position - 1; i--) {
      const index = stickyHeaderIndicesArr[i];
      if (mount) pinRows == null ? void 0 : pinRows(index);
      prepare(index);
    }
  };
  prepareSticky(currentStickyIdx, true);
  if (destinationStickyIdx !== currentStickyIdx) prepareSticky(destinationStickyIdx, false);
  if (didChange) syncLayoutStoreState(ctx);
  return didChange;
}
function materializeLayoutStoreOffsetRange(ctx, startOffset, endOffset) {
  const materialized = materializeFixedLayoutStoreRangeAtOffsets(ctx, startOffset, endOffset);
  if (materialized.didChange) {
    syncLayoutStoreState(ctx);
  }
  let range;
  if (materialized.range) {
    range = materializeLayoutStoreRange(ctx, materialized.range.start, materialized.range.end);
  }
  return range;
}
function maybeEmitFirstVisibleItemChanged(state, index) {
  var _a;
  const onFirstVisibleItemChanged = state.props.onFirstVisibleItemChanged;
  if (!onFirstVisibleItemChanged || index === null || index < 0 || index >= getDataLength(state)) {
    return;
  }
  const key = (_a = state.idCache[index]) != null ? _a : getId(state, index);
  const previous = state.lastFirstVisibleItemCallback;
  if ((previous == null ? void 0 : previous.index) === index && previous.key === key) {
    return;
  }
  state.lastFirstVisibleItemCallback = { index, key };
  onFirstVisibleItemChanged({ index, item: getDataItem(state, index), key });
}
function readVisibleRange(ctx, layout, scroll, scrollBottom, buffer) {
  const { state } = ctx;
  const visible = {
    endNoBuffer: null,
    firstFullyOnScreenIndex: void 0,
    firstVisibleIndex: null,
    startNoBuffer: null
  };
  const offset = getViewabilityStartOffset(state.props.viewabilityConfig);
  const firstVisibleScroll = offset >= state.scrollLength ? null : offset > 0 ? scroll + offset : void 0;
  const track = (index, top, size) => {
    if (typeof firstVisibleScroll === "number" && visible.firstVisibleIndex === null && top + size > firstVisibleScroll) {
      visible.firstVisibleIndex = index;
    }
    if (top > scrollBottom) return;
    if (visible.startNoBuffer === null && top + size > scroll) visible.startNoBuffer = index;
    if (visible.startNoBuffer !== null) visible.endNoBuffer = index;
    if (visible.firstFullyOnScreenIndex === void 0 && top >= scroll - 10)
      visible.firstFullyOnScreenIndex = index;
  };
  if (buffer) {
    const { range, contentEnd } = buffer;
    let startBuffered = null;
    let endBuffered = null;
    let nextTop = null;
    let nextBottom = null;
    if (range && layout) {
      const { start, end } = range;
      const initial = hasActiveInitialScroll(state);
      if (end + 1 < layout.length && state.props.getFixedItemSize && (initial || !state.didContainersLayout)) {
        getKnownOrFixedItemSize(ctx, end + 1);
      }
      layout.forEachLayout(start, end, (index, top, layoutSize) => {
        if (top > buffer.bottom) return;
        const size = getVisibleLoopItemSize(ctx, index, layoutSize, initial);
        track(index, top, size);
        if (startBuffered === null && top + size > buffer.top) {
          startBuffered = index;
          if (buffer.top >= 0) nextTop = top;
        }
        if (startBuffered !== null) {
          endBuffered = index;
          if (buffer.bottom <= contentEnd) nextBottom = top + size;
        }
      });
    }
    Object.assign(state, {
      endBuffered,
      startBuffered,
      startBufferedId: startBuffered === null ? null : state.idCache[startBuffered]
    });
    if (startBuffered === null && state.props.hasExternalScroll) {
      if (buffer.bottom < 0) nextBottom = 0;
      else if (buffer.top > contentEnd) nextTop = contentEnd;
    }
    state.scrollForNextCalculateItemsInView = nextTop === null && nextBottom === null ? void 0 : { bottom: nextBottom, top: nextTop };
  } else {
    const { endBuffered, startBuffered } = state;
    if (startBuffered === null || endBuffered === null || startBuffered < 0 || endBuffered < startBuffered) return;
    if (!state.didContainersLayout && state.props.getFixedItemSize) {
      for (let i = startBuffered; i <= endBuffered; i++) {
        const top = getLayoutOffsetForStore(layout, i);
        if (top === void 0 || top > scrollBottom) break;
        track(i, top, getVisibleLoopItemSize(ctx, i, layout.getSize(i), false));
      }
    } else {
      layout == null ? void 0 : layout.forEachLayout(startBuffered, endBuffered, track, scrollBottom);
    }
  }
  state.startNoBuffer = visible.startNoBuffer;
  state.endNoBuffer = visible.endNoBuffer;
  state.firstFullyOnScreenIndex = visible.firstFullyOnScreenIndex;
  state.idsInView = getIdsInVisibleRange(state, visible);
  if (firstVisibleScroll === void 0) visible.firstVisibleIndex = visible.startNoBuffer;
  return visible;
}
function schedulePendingDataChangeLayout(ctx) {
  const state = ctx.state;
  state.scheduledWork.microtask(() => {
    if (!state.isUnmounted && state.didDataChange && state.layoutDataChangeEpoch !== state.dataChangeEpoch) {
      calculateItemsInView(ctx, { dataChanged: true, doMVCP: true });
    }
  }, "dataChangeLayout");
}
function calculateItemsInView(ctx, params = {}) {
  const state = ctx.state;
  const preparingTarget = params.preparingIndex ? state.scrollingTo : void 0;
  if (state.didDataChange && !state.isFirst && !params.dataChanged && state.layoutDataChangeEpoch !== state.dataChangeEpoch && !state.dataSourceMutationApplied) {
    const indexedData = getIndexedData(state);
    const count = indexedData.getLength();
    for (const key of state.containerItemKeys.keys()) {
      const index = state.indexByKey.get(key);
      if (index === void 0 || index >= count || indexedData.getKey(index) !== key) {
        schedulePendingDataChangeLayout(ctx);
        return;
      }
    }
    params = { ...params, dataChanged: true, doMVCP: true };
  }
  batchedUpdates(() => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n;
    const {
      indexByKey,
      props: { alwaysRenderIndicesSet },
      scrollLength,
      viewabilityConfigCallbackPairs: configuredViewabilityConfigCallbackPairs
    } = state;
    const viewabilityConfigCallbackPairs = hasViewabilityConsumers(ctx, configuredViewabilityConfigCallbackPairs) ? configuredViewabilityConfigCallbackPairs : void 0;
    const indexedData = getIndexedData(state);
    const legacyData = indexedData.getLegacyData();
    const stickyHeaderIndicesArr = state.props.stickyHeaderIndicesArr || [];
    const stickyHeaderIndicesSet = state.props.stickyHeaderIndicesSet || EMPTY_INDEX_SET;
    const preparation = Platform.OS === "macos" ? state.scrollPreparation : void 0;
    const preparingJump = preparation && Math.abs(preparation.destination - preparation.source) > scrollLength;
    const drawDistance = preparingJump ? 0 : getEffectiveDrawDistance(ctx, params.drawDistanceMode);
    const { didMeasureEstimatedLayout, forceFullItemPositions, initialLayout } = params;
    const didDataChange = !!params.dataChanged && !state.isFirst;
    const needsDataLayout = didDataChange && (!state.didDataChange || state.layoutDataChangeEpoch !== state.dataChangeEpoch);
    const { hasEstimatedInitialLayout } = state;
    const isInitialLayout = !!initialLayout;
    const bootstrapInitialScrollState = (_a = state.initialScroll) == null ? void 0 : _a.bootstrap;
    const suppressInitialScrollSideEffects = !!bootstrapInitialScrollState;
    const prevNumContainers = peek$(ctx, "numContainers");
    if (scrollLength === 0 || !prevNumContainers) {
      if (needsDataLayout) {
        prepareDataLayout(ctx);
        syncLayoutStoreState(ctx);
      }
      return;
    }
    const dataLength = indexedData.getLength();
    if (!didDataChange || !getActiveLayoutStore(ctx)) syncLayoutStoreStructure(ctx);
    if (isInitialLayout && state.isFirst) {
      syncLayoutStoreState(ctx);
    }
    if (!didDataChange && syncActiveRowLayoutStoreSpans(ctx)) {
      syncLayoutStoreState(ctx);
    }
    const includeContentContainerMinSize = Platform.OS === "web" || !isHorizontalRTL(state);
    let totalSize = getContentSize(ctx, includeContentContainerMinSize);
    const topPad = getStartOffsetAdjustment(ctx);
    const speed = (_b = params.scrollVelocity) != null ? _b : getScrollVelocity(state);
    const { initialScroll, queuedInitialLayout } = state;
    const scrollState = suppressInitialScrollSideEffects ? (
      // Measurements can move the end before the evaluator records it; render the
      // window there so this pass does not mount rows the landing never shows.
      (initialScroll == null ? void 0 : initialScroll.kind) === "end" && !didDataChange ? getScrollRangeEnd(ctx) : (_c = bootstrapInitialScrollState == null ? void 0 : bootstrapInitialScrollState.scroll) != null ? _c : state.scroll
    ) : !queuedInitialLayout && hasActiveInitialScroll(state) && initialScroll ? (
      // Before the initial layout settles, keep viewport math anchored to the
      // current initial-scroll target instead of transient native adjustments.
      resolveInitialScrollOffset(ctx, initialScroll)
    ) : state.scroll;
    let scrollAdjustPending = 0;
    let scroll = 0;
    let scrollTopBuffered = 0;
    let scrollBottom = 0;
    let scrollBottomBuffered = 0;
    let nativeScrollState = scrollState;
    const updateScroll2 = (nextScrollState) => {
      var _a2;
      nativeScrollState = nextScrollState;
      scrollAdjustPending = (_a2 = peek$(ctx, "scrollAdjustPending")) != null ? _a2 : 0;
      const itemOffset = getItemSpaceOffset(ctx, nextScrollState, scrollAdjustPending, topPad);
      scroll = getRenderScrollOffset(ctx, itemOffset, totalSize, topPad);
    };
    updateScroll2(scrollState);
    let layout = getActiveLayoutStore(ctx);
    const previousStickyIndex = peek$(ctx, "activeStickyIndex");
    const stickyHeadersChanged = haveStickyHeadersChanged(state);
    const sorted = ((_d = state.stickyScrollRange) == null ? void 0 : _d.indices) === stickyHeaderIndicesSet ? state.stickyScrollRange.sorted : stickyHeaderIndicesArr.every(
      (index, i) => Number.isInteger(index) && index >= 0 && (i === 0 || index > stickyHeaderIndicesArr[i - 1])
    );
    const currentSticky = (range) => findCurrentStickyIndex(layout, stickyHeaderIndicesArr, scroll, sorted, range);
    const publishSticky = (position, range) => {
      var _a2, _b2, _c2;
      const index = (_a2 = stickyHeaderIndicesArr[position]) != null ? _a2 : -1;
      state.stickyScrollRange = layout && stickyHeaderIndicesArr.length ? {
        currentIndex: index,
        indices: stickyHeaderIndicesSet,
        layoutLength: layout.length,
        sorted,
        ...range
      } : void 0;
      if (index !== previousStickyIndex) {
        if (((_c2 = (_b2 = state.scrollingTo) == null ? void 0 : _b2.sourceViewport) == null ? void 0 : _c2.awaitingCommit)) return -1;
        set$(ctx, "activeStickyIndex", index);
      }
      return index;
    };
    const publishVisibility = (visible, cached) => {
      var _a2, _b2;
      if (!visible) return;
      const { startBuffered, endBuffered } = state;
      maybeEmitFirstVisibleItemChanged(state, visible.firstVisibleIndex);
      if (!cached && !queuedInitialLayout && !state.didContainersLayout) {
        const isInitialLayoutReady = hasActiveInitialScroll(state) ? checkAllSizesKnown(state, state.startBuffered, state.endBuffered) : checkAllSizesKnown(state, state.startNoBuffer, state.endNoBuffer) || checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
        if (isInitialLayoutReady) {
          setDidLayout(ctx);
          handleInitialScrollLayoutReady(ctx);
        }
      }
      if (viewabilityConfigCallbackPairs) {
        updateViewableItems(
          ctx,
          viewabilityConfigCallbackPairs,
          scrollLength,
          (_a2 = visible.startNoBuffer) != null ? _a2 : -1,
          (_b2 = visible.endNoBuffer) != null ? _b2 : -1,
          startBuffered != null ? startBuffered : -1,
          endBuffered != null ? endBuffered : -1,
          layout
        );
      }
    };
    const notifySticky = (index) => {
      if (index !== previousStickyIndex || didMeasureEstimatedLayout) notifyStickyHeaderChange(state, index);
    };
    if (speed !== 0) {
      state.scrollBufferDirection = speed > 0 ? 1 : -1;
    }
    const bufferMultiplier = getRenderBufferMultiplier(state, scroll, drawDistance);
    let scrollBufferTop = drawDistance * (2 - bufferMultiplier);
    let scrollBufferBottom = drawDistance * bufferMultiplier;
    const { scrollingTo } = state;
    let secondFrameStart;
    if ((scrollingTo == null ? void 0 : scrollingTo.animated) && Platform.OS !== "web") {
      const remaining = ((_e = scrollingTo.targetOffset) != null ? _e : scrollingTo.offset) - scrollState;
      const distance = Math.abs(remaining);
      const step = state.lastScrollDelta;
      const limit = scrollLength * MAX_ANIMATED_SCROLL_VIEWPORTS;
      const ahead = scrollingTo.androidMotion ? Math.max(drawDistance * 1.5, Math.min(scrollingTo.androidMotion.lead, distance)) : drawDistance * 1.5 + Math.min(step, distance, limit);
      if (remaining > 0) scrollBufferBottom = ahead;
      if (remaining < 0) scrollBufferTop = ahead;
      if (Platform.OS === "ios" && distance > ahead) {
        const previous = scrollingTo.previousScrollDelta;
        const acceleration = previous ? step - previous : scrollLength;
        const travel = step ? Math.min(2 * step + 3 * acceleration, distance, 2 * limit) : distance / 32;
        if (travel > ahead && travel <= 2 * limit) {
          state.scrollForNextCalculateItemsInView = void 0;
          if (remaining > 0) {
            scrollBufferTop = drawDistance / 2;
            secondFrameStart = scroll + travel - scrollLength;
          } else {
            scrollBufferBottom = drawDistance / 2;
            secondFrameStart = scroll - travel;
          }
        }
      }
    }
    const shouldProjectRenderRange = !didDataChange && !stickyHeadersChanged && !forceFullItemPositions && !suppressInitialScrollSideEffects && !hasActiveInitialScroll(state) && !state.scrollingTo && !state.pendingNativeMVCPAdjust && !!peek$(ctx, "readyToRender");
    const projectedBufferAdjustment = shouldProjectRenderRange ? getProjectedBufferAdjustment(speed, Math.min(scrollBufferTop, scrollBufferBottom)) : 0;
    if (state.synchronousScrollActive && projectedBufferAdjustment !== 0 && !state.scrollPreparation) {
      const ahead = Math.min(Math.abs(speed) * 80, state.scrollLength * 1.5);
      if (speed > 0) scrollBufferBottom = Math.max(scrollBufferBottom, ahead - projectedBufferAdjustment);
      else scrollBufferTop = Math.max(scrollBufferTop, ahead + projectedBufferAdjustment);
    }
    const updateScrollRange = () => {
      const scrollStart = state.props.hasExternalScroll ? scroll : Math.max(0, scroll);
      scrollBottom = getRenderViewportEnd(state, scroll, scrollStart, nativeScrollState);
      scrollTopBuffered = scrollStart - scrollBufferTop + projectedBufferAdjustment;
      scrollBottomBuffered = getBufferedRenderEnd(
        state,
        scrollBottom,
        scrollStart,
        scrollBufferTop,
        scrollBufferBottom,
        projectedBufferAdjustment
      );
    };
    updateScrollRange();
    if (params.nativeStartEdgeJump && materializeStartSeekPrefix(ctx, scrollBottomBuffered)) {
      state.scrollForNextCalculateItemsInView = void 0;
      syncLayoutStoreState(ctx);
      totalSize = getContentSize(ctx, includeContentContainerMinSize);
      updateScroll2(nativeScrollState);
      updateScrollRange();
    }
    if (projectedBufferAdjustment !== 0) {
      scheduleRenderRangeProjectionSettle(ctx);
    }
    const { scrollForNextCalculateItemsInView } = state;
    if (!hasEstimatedInitialLayout && !suppressInitialScrollSideEffects && !didDataChange && !forceFullItemPositions && scrollForNextCalculateItemsInView) {
      const { top, bottom } = scrollForNextCalculateItemsInView;
      if (top === null && bottom === null) {
        state.scrollForNextCalculateItemsInView = void 0;
      } else if ((top === null || scrollTopBuffered > top) && (bottom === null || scrollBottomBuffered < bottom)) {
        const range = {};
        const position = currentSticky(range);
        if (((_f = stickyHeaderIndicesArr[position]) != null ? _f : -1) === previousStickyIndex && (Platform.OS !== "web" || !isInMVCPActiveMode(state))) {
          publishVisibility(readVisibleRange(ctx, layout, scroll, scrollBottom), true);
          notifySticky(publishSticky(position, range));
          return;
        }
      }
    }
    const shouldApplyDeferredMVCP = !hasEstimatedInitialLayout && !params.doMVCP && state.scheduledWork.has("mvcpRecalculate");
    if (shouldApplyDeferredMVCP) {
      state.scheduledWork.cancel("mvcpRecalculate");
    }
    const doMVCP = !hasEstimatedInitialLayout && (params.doMVCP || shouldApplyDeferredMVCP);
    const mvcpAdjustmentSource = shouldApplyDeferredMVCP ? "item-size" : params.mvcpAdjustmentSource;
    const didApplyDataSourceMutation = !!state.dataSourceMutationApplied && !state.dataSourceNeedsReset;
    const prepend = doMVCP && didDataChange && didApplyDataSourceMutation && !state.didColumnsChange && state.props.numColumns === 1 && (state.props.getItemType || Platform.OS !== "web" && state.props.alignItemsAtEnd && state.props.maintainScrollAtEnd) ? getDataSourcePrepend(state.pendingDataSourceBatches) : void 0;
    const checkMVCP = doMVCP && !suppressInitialScrollSideEffects ? prepareMVCP(ctx, didDataChange, mvcpAdjustmentSource, (prepend == null ? void 0 : prepend.isRetainedPrepend) ? prepend.count : 0) : void 0;
    const fixedSizeAnchorIds = [];
    const renderedRange = (_g = state.scrollInputRange) != null ? _g : state;
    if (layout && !checkMVCP && !suppressInitialScrollSideEffects && !hasEstimatedInitialLayout && !didDataChange && !params.refreshFixedSizes && !state.pendingNativeMVCPAdjust && state.props.getFixedItemSize && state.props.maintainVisibleContentPosition.size && renderedRange.startBuffered !== null && renderedRange.endBuffered !== null) {
      layout.forEachLayout(renderedRange.startBuffered, renderedRange.endBuffered, (index, top, size) => {
        var _a2;
        if (top < scrollBottom && top + size > scroll) {
          fixedSizeAnchorIds.push((_a2 = state.idCache[index]) != null ? _a2 : getId(state, index));
        }
      });
    }
    const checkFixedSizeMVCP = fixedSizeAnchorIds.length > 0 ? prepareMVCP(ctx, false, "item-size", 0, fixedSizeAnchorIds) : void 0;
    const measuredCountBeforeMVCP = checkFixedSizeMVCP ? layout == null ? void 0 : layout.getMeasuredCount() : void 0;
    const didReconcile = needsDataLayout && prepareDataLayout(ctx);
    if (params.refreshFixedSizes) {
      rebuildLayoutStoreExact(ctx);
      if (legacyData) materializeFixedLayoutStoreRange(ctx, 0, dataLength - 1);
    }
    layout = getActiveLayoutStore(ctx);
    if (didReconcile && state.didFinishInitialScroll && shouldMaintainScrollAtEndOnDataChange(state) && (peek$(ctx, "isFollowingEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))) {
      prepareEndScroll(ctx);
    }
    const secondFrame = secondFrameStart !== void 0 && !didReconcile ? materializeLayoutStoreOffsetRange(ctx, secondFrameStart, secondFrameStart + 2 * scrollLength) : void 0;
    let layoutStoreMaterializedRange = materializeLayoutStoreOffsetRange(
      ctx,
      scrollTopBuffered,
      scrollBottomBuffered
    );
    syncLayoutStoreState(ctx);
    const settleViewport = () => {
      totalSize = getContentSize(ctx, includeContentContainerMinSize);
      if (state.props.getFixedItemSize && getRenderScrollOffset(ctx, scroll, totalSize, topPad) < scroll) {
        prepareEndScroll(ctx);
        totalSize = getContentSize(ctx, includeContentContainerMinSize);
      }
      for (; ; ) {
        const previous = scroll;
        if (preparingTarget && preparingTarget === state.scrollingTo) {
          state.scroll = state.scrollPending = preparingTarget.targetOffset = getCurrentTargetOffset(ctx, preparingTarget);
          updateScroll2(state.scroll);
        } else {
          updateScroll2(nativeScrollState);
        }
        if (scroll === previous) break;
        updateScrollRange();
        layoutStoreMaterializedRange = materializeLayoutStoreOffsetRange(
          ctx,
          scrollTopBuffered,
          scrollBottomBuffered
        );
        totalSize = getContentSize(ctx, includeContentContainerMinSize);
      }
    };
    settleViewport();
    let protectedContainerKeys = (_h = scrollingTo == null ? void 0 : scrollingTo.sourceViewport) == null ? void 0 : _h.keys ;
    if (didDataChange && doMVCP && state.props.maintainVisibleContentPosition.data && state.didContainersLayout && state.idsInView.length > 0) {
      const shouldRestorePosition = state.props.maintainVisibleContentPosition.shouldRestorePosition;
      protectedContainerKeys = new Set(protectedContainerKeys);
      for (const id of state.idsInView) {
        const index = indexByKey.get(id);
        if (index === void 0) continue;
        if (shouldRestorePosition) {
          const item = indexedData.getItem(index);
          if (item === void 0 || !shouldRestorePosition(item, index, legacyData != null ? legacyData : [])) continue;
        }
        protectedContainerKeys.add(id);
      }
    }
    const scrollBeforeMVCP = state.scroll;
    const scrollAdjustPendingBeforeMVCP = (_i = peek$(ctx, "scrollAdjustPending")) != null ? _i : 0;
    const didRetargetScroll = didDataChange && reconcileActiveScrollTarget(ctx);
    const applyMVCP = checkMVCP != null ? checkMVCP : checkFixedSizeMVCP && (layout == null ? void 0 : layout.getMeasuredCount()) !== measuredCountBeforeMVCP ? checkFixedSizeMVCP : void 0;
    if (applyMVCP && !didRetargetScroll) {
      const prependedCount = state.props.getItemType ? (_j = prepend == null ? void 0 : prepend.count) != null ? _j : 0 : 0;
      applyMVCP(
        !state.scrollingTo && (state.props.getFixedItemSize || prependedCount > 0) ? (readAdjustment, anchorIndex) => {
          var _a2;
          if (prependedCount > 0 && anchorIndex === prependedCount && ((_a2 = state.dataSourceAnchorPositions) == null ? void 0 : _a2.has(state.idCache[anchorIndex])) && materializePrependedPredecessor(ctx, anchorIndex - 1)) {
            syncLayoutStoreState(ctx);
          }
          const scrollBeforeProjection = nativeScrollState;
          const projectViewport = () => {
            totalSize = getContentSize(ctx, includeContentContainerMinSize);
            updateScroll2(scrollBeforeMVCP + readAdjustment());
            updateScrollRange();
          };
          projectViewport();
          let needsMaterialization;
          do {
            const start = scrollTopBuffered;
            const end = scrollBottomBuffered;
            materializeLayoutStoreOffsetRange(ctx, start, end);
            projectViewport();
            const didChangePinnedSizes = reconcileLayoutStorePinnedIndices(ctx, currentSticky());
            if (didChangePinnedSizes) projectViewport();
            needsMaterialization = didChangePinnedSizes || start !== scrollTopBuffered || end !== scrollBottomBuffered;
          } while (needsMaterialization);
          updateScroll2(scrollBeforeProjection);
          updateScrollRange();
        } : void 0
      );
    }
    const didMVCPAdjustScroll = !!applyMVCP && (state.scroll !== scrollBeforeMVCP || ((_k = peek$(ctx, "scrollAdjustPending")) != null ? _k : 0) !== scrollAdjustPendingBeforeMVCP);
    if (didMVCPAdjustScroll) {
      updateScroll2(state.scroll);
      updateScrollRange();
    }
    const observedNativeScroll = Platform.OS !== "web" && mvcpAdjustmentSource === "item-size" && !state.scrollingTo && ((_l = state.refScroller.current) == null ? void 0 : _l.getCurrentScrollOffset) ? getObservedScrollOffset(ctx) : void 0;
    const observedItemOffset = observedNativeScroll === void 0 ? scroll : getItemSpaceOffset(ctx, observedNativeScroll, scrollAdjustPending, topPad);
    if (didMVCPAdjustScroll || observedNativeScroll !== void 0 && (observedItemOffset < scrollTopBuffered || observedItemOffset + scrollLength > scrollBottomBuffered)) {
      scrollTopBuffered = Math.min(scrollTopBuffered, observedItemOffset);
      scrollBottomBuffered = Math.max(scrollBottomBuffered, observedItemOffset + scrollLength);
      layoutStoreMaterializedRange = materializeLayoutStoreOffsetRange(
        ctx,
        scrollTopBuffered,
        scrollBottomBuffered
      );
      settleViewport();
    }
    let pinned = alwaysRenderIndicesSet;
    const pinRows = (start, end = start) => {
      const last = Math.min(dataLength - 1, end);
      if (pinned === alwaysRenderIndicesSet) pinned = new Set(pinned);
      for (let i = Math.max(0, start); i <= last; i++) pinned.add(i);
    };
    let stickyRange = {};
    let currentStickyIdx = currentSticky(stickyRange);
    while (layoutStoreMaterializedRange) {
      const target = state.scrollingTo;
      let destinationStickyIdx = -1;
      if (target && !target.isInitialScroll && (target.index !== void 0 || didDataChange || state.props.dataSource)) {
        const { start, end, itemOffset } = getScrollTargetViewport(
          ctx,
          target,
          getCurrentTargetOffset(ctx, target)
        );
        state.scrollTargetPinnedRange = layout == null ? void 0 : layout.findIndexRangeAtOffsets(start, end);
        if (target.animated && state.props.getFixedItemSize && stickyHeaderIndicesArr.length) {
          destinationStickyIdx = findCurrentStickyIndex(layout, stickyHeaderIndicesArr, itemOffset, sorted);
        }
      }
      if (!reconcileLayoutStorePinnedIndices(
        ctx,
        currentStickyIdx,
        layoutStoreMaterializedRange,
        destinationStickyIdx,
        pinRows
      ))
        break;
      layoutStoreMaterializedRange = materializeLayoutStoreOffsetRange(
        ctx,
        scrollTopBuffered,
        scrollBottomBuffered
      );
      settleViewport();
      pinned = alwaysRenderIndicesSet;
      stickyRange = {};
      currentStickyIdx = currentSticky(stickyRange);
    }
    if (!layoutStoreMaterializedRange && state.scrollTargetPinnedRange) {
      pinRows(state.scrollTargetPinnedRange.start, state.scrollTargetPinnedRange.end);
    }
    if (secondFrame) pinRows(secondFrame.start, secondFrame.end);
    const origin = (_m = scrollingTo == null ? void 0 : scrollingTo.sourceViewport) == null ? void 0 : _m.origin ;
    if (origin) {
      const top = getItemSpaceOffset(ctx, origin.offset, scrollAdjustPending, topPad);
      const range = layout == null ? void 0 : layout.findIndexRangeAtOffsets(top, top + scrollLength);
      if (range) pinRows(range.start, range.end);
      origin.stickyIndex = (_n = stickyHeaderIndicesArr[findCurrentStickyIndex(layout, stickyHeaderIndicesArr, top, sorted)]) != null ? _n : -1;
      if (origin.stickyIndex >= 0) pinRows(origin.stickyIndex);
    }
    const activeStickyIndex = publishSticky(currentStickyIdx, stickyRange);
    const visibleRange = readVisibleRange(ctx, layout, scroll, scrollBottom, {
      bottom: scrollBottomBuffered,
      contentEnd: totalSize - topPad,
      range: layoutStoreMaterializedRange,
      top: scrollTopBuffered
    });
    reconcileContainers(ctx, {
      currentStickyIdx,
      dataLength,
      didDataChange,
      drawDistance,
      forceFullItemPositions,
      pinned,
      prevNumContainers,
      protectedContainerKeys,
      // Initial end alignment has no velocity. After a pause use the last direction.
      reverse: hasActiveInitialScroll(state) ? (initialScroll == null ? void 0 : initialScroll.viewPosition) === 1 : speed < 0 || speed === 0 && state.scrollBufferDirection === -1,
      scroll,
      scrollAdjustPending,
      stickyHeadersChanged
    });
    if (hasEstimatedInitialLayout) {
      return;
    }
    if (suppressInitialScrollSideEffects) {
      evaluateBootstrapInitialScroll(ctx);
      return;
    }
    publishVisibility(visibleRange, false);
    notifySticky(activeStickyIndex);
  });
}

// src/core/updateAnchoredEndSpace.ts
function maybeUpdateAnchoredEndSpace(ctx) {
  var _a, _b;
  const state = ctx.state;
  const anchoredEndSpace = state.props.anchoredEndSpace;
  const previousSize = peek$(ctx, "anchoredEndSpaceSize");
  const previousReadyAnchorIndex = state.anchoredEndSpaceReadyAnchorIndex;
  const previousReadyAnchorKey = state.anchoredEndSpaceReadyAnchorKey;
  const nextAnchorIndex = anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorIndex;
  let nextAnchorKey;
  let isReady = true;
  let canUpdateSize = true;
  let nextSize = 0;
  if (anchoredEndSpace) {
    const { anchorIndex, anchorMaxSize, anchorOffset = 0 } = anchoredEndSpace;
    const dataLength = getDataLength(state);
    if (anchorIndex >= 0 && anchorIndex < dataLength && state.scrollLength > 0) {
      nextAnchorKey = getId(state, anchorIndex);
      let contentBelowAnchor = 0;
      let hasUnknownTailSize = false;
      for (let index = anchorIndex; index < dataLength; index++) {
        const size = getKnownOrFixedItemSize(ctx, index);
        const effectiveSize = index === anchorIndex && anchorMaxSize !== void 0 ? Math.min(size || 0, Math.max(0, anchorMaxSize)) : size;
        if (size === void 0) {
          hasUnknownTailSize = true;
        }
        if (effectiveSize !== null && effectiveSize !== void 0 && effectiveSize > 0) {
          contentBelowAnchor += effectiveSize;
        }
      }
      contentBelowAnchor = Math.max(0, contentBelowAnchor - ctx.scrollAxisGap);
      contentBelowAnchor += (ctx.values.get("footerSize") || 0) + getStylePaddingEnd(state.props);
      isReady = !hasUnknownTailSize;
      const externalEndInset = Platform.OS !== "web" && state.props.anchoredEndSpaceOwner === "list" && !isHorizontalRTL(state) ? getContentInsetEnd(ctx) - (previousSize || 0) : 0;
      const knownSizeBound = Math.max(
        0,
        state.scrollLength - contentBelowAnchor - anchorOffset - externalEndInset
      );
      nextSize = hasUnknownTailSize ? Math.min(previousSize || 0, knownSizeBound) : knownSizeBound;
    } else if (anchorIndex >= 0) {
      isReady = false;
      canUpdateSize = false;
    }
  }
  const didSizeChange = previousSize !== nextSize && (previousSize !== void 0 || anchoredEndSpace !== void 0);
  const didEffectiveSizeChange = (previousSize || 0) !== nextSize;
  const canApplySizeChange = canUpdateSize && (isReady || previousSize !== void 0);
  const didReadyAnchorChange = previousReadyAnchorIndex !== nextAnchorIndex || previousReadyAnchorKey !== nextAnchorKey;
  const didBecomeReady = isReady && state.anchoredEndSpacePendingReady;
  state.anchoredEndSpacePendingReady = !isReady;
  if (canApplySizeChange && didSizeChange) {
    set$(ctx, "anchoredEndSpaceSize", nextSize);
    (_a = anchoredEndSpace == null ? void 0 : anchoredEndSpace.onSizeChanged) == null ? void 0 : _a.call(anchoredEndSpace, nextSize);
  }
  if (canApplySizeChange && didEffectiveSizeChange) {
    updateContentMetricsState(ctx);
    updateScroll(ctx, state.scroll, true, { markHasScrolled: false });
  }
  if (isReady && (didSizeChange || didReadyAnchorChange || didBecomeReady)) {
    state.anchoredEndSpaceReadyAnchorIndex = nextAnchorIndex;
    state.anchoredEndSpaceReadyAnchorKey = nextAnchorKey;
    (_b = anchoredEndSpace == null ? void 0 : anchoredEndSpace.onReady) == null ? void 0 : _b.call(anchoredEndSpace, { anchorIndex: nextAnchorIndex, anchorKey: nextAnchorKey, size: nextSize });
  }
  return nextSize;
}

// src/core/updateItemSizes.ts
function runOrScheduleMVCPRecalculate(ctx, isFollowingEnd) {
  var _a;
  const state = ctx.state;
  if (state.userScrollAnchorReset !== void 0) {
    calculateItemsInView(ctx);
    if (((_a = state.userScrollAnchorReset) == null ? void 0 : _a.keys.size) === 0) {
      state.userScrollAnchorReset = void 0;
    }
  } else if (Platform.OS === "web" && state.mvcpAnchorLock && !isFollowingEnd) {
    if (!state.scheduledWork.has("mvcpRecalculate")) {
      state.scheduledWork.frame(
        () => calculateItemsInView(ctx, { doMVCP: true, mvcpAdjustmentSource: "item-size" }),
        "mvcpRecalculate"
      );
    }
  } else {
    if (Platform.OS === "web") state.scheduledWork.cancel("mvcpRecalculate");
    calculateItemsInView(ctx, { doMVCP: true, mvcpAdjustmentSource: "item-size" });
  }
}
function updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal) {
  const state = ctx.state;
  if (state.needsOtherAxisSize) {
    const otherAxisSize = horizontal ? sizeObj.height : sizeObj.width;
    const currentOtherAxisSize = peek$(ctx, "otherAxisSize");
    if (!currentOtherAxisSize || otherAxisSize > currentOtherAxisSize) {
      set$(ctx, "otherAxisSize", otherAxisSize);
    }
  }
}
var activeItemSizeBatches;
function batchItemSizeUpdates(runUpdates) {
  const isOuterBatch = activeItemSizeBatches === void 0;
  activeItemSizeBatches != null ? activeItemSizeBatches : activeItemSizeBatches = /* @__PURE__ */ new Map();
  try {
    runUpdates();
  } finally {
    if (isOuterBatch) {
      const batches = activeItemSizeBatches;
      activeItemSizeBatches = void 0;
      for (const [ctx, measurements] of batches) {
        updateItemSizesBatch(ctx, measurements);
      }
    }
  }
}
function flushItemSizeUpdates(ctx, result) {
  var _a, _b;
  const state = ctx.state;
  const pendingLayout = state.didDataChange && !state.isFirst && state.layoutDataChangeEpoch !== state.dataChangeEpoch;
  if (pendingLayout) schedulePendingDataChangeLayout(ctx);
  if (result.shouldMaintainScrollAtEnd && (pendingLayout || Platform.OS === "web")) {
    const epoch = state.dataChangeEpoch;
    state.scheduledWork.microtask(() => {
      if (epoch === state.dataChangeEpoch && !state.endFollowInterrupted) {
        doMaintainScrollAtEnd(ctx, { immediate: true });
      }
    }, "itemSizeFollow");
  }
  if (pendingLayout) return;
  if (result.didChange) {
    (_a = result.applyMVCPAdjustment) == null ? void 0 : _a.call(result);
  }
  if (result.needsRecalculate) {
    if (result.didChange) {
      schedulePreservedEndAnchorCorrection(ctx);
    }
    state.scrollForNextCalculateItemsInView = void 0;
    runOrScheduleMVCPRecalculate(
      ctx,
      result.shouldMaintainScrollAtEnd && (peek$(ctx, "isFollowingEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))
    );
  } else if (result.didMeasureUserScrollAnchorResetItem && ((_b = state.userScrollAnchorReset) == null ? void 0 : _b.keys.size) === 0) {
    state.userScrollAnchorReset = void 0;
  }
  if (result.didChange) {
    maybeUpdateAnchoredEndSpace(ctx);
    checkThresholds(ctx);
  }
  if (result.shouldMaintainScrollAtEnd && Platform.OS !== "web") {
    doMaintainScrollAtEnd(ctx, { immediate: true });
  }
  schedulePeriodicLayoutStoreEstimateFlush(ctx);
}
function updateItemSizes(ctx, measurement) {
  if (activeItemSizeBatches) {
    const measurements = activeItemSizeBatches.get(ctx);
    if (measurements) {
      measurements.push(measurement);
    } else {
      activeItemSizeBatches.set(ctx, [measurement]);
    }
  } else {
    updateItemSizesBatch(ctx, [measurement]);
  }
}
function isContainerItemCurrent(ctx, containerId, itemKey) {
  var _a;
  if (peek$(ctx, `containerItemKey${containerId}`) !== itemKey) return false;
  const state = ctx.state;
  const index = state.indexByKey.get(itemKey);
  if (index !== void 0 && index < getDataLength(state) && ((_a = state.idCache[index]) != null ? _a : getDataKey(state, index)) === itemKey && (!state.didDataChange || getDataKey(state, index) === itemKey))
    return true;
  state.scheduledWork.microtask(
    () => {
      var _a2;
      return (_a2 = ctx.containerLayoutTriggers.get(containerId)) == null ? void 0 : _a2();
    },
    `containerMeasurementRetry${containerId}`
  );
  return false;
}
function updateItemSizesBatch(ctx, measurements) {
  var _a;
  const state = ctx.state;
  const result = {};
  const previousTotalSize = state.totalSize;
  try {
    for (const measurement of measurements) {
      const { height, width } = measurement.size;
      if (measurement.containerId !== void 0 && (!Number.isFinite(height) || !Number.isFinite(width) || height === 0 && width === 0))
        continue;
      const ownsMeasuredItem = measurement.containerId === void 0 || isContainerItemCurrent(ctx, measurement.containerId, measurement.itemKey) && (measurement.generation === void 0 || ((_a = state.containerItemGenerations[measurement.containerId]) != null ? _a : 0) === measurement.generation);
      if (ownsMeasuredItem) {
        updateOneItemSize(ctx, measurement.itemKey, measurement.size, result, measurement.containerId);
      }
    }
    if (result.didMeasure && !state.didContainersLayout) {
      const ready = checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
      result.needsRecalculate || (result.needsRecalculate = ready);
      result.shouldMaintainScrollAtEnd && (result.shouldMaintainScrollAtEnd = ready);
    }
    if (maybeFlushInitialLayoutStoreEstimate(ctx, {
      adjustAnchor: !result.applyMVCPAdjustment,
      notifyTotalSize: false
    })) {
      result.didChange = true;
      result.needsRecalculate = true;
    }
  } finally {
    if (result.shouldMaintainScrollAtEnd && Platform.OS === "web") {
      doMaintainScrollAtEnd(ctx, { prepareOnly: true });
    }
    if (state.totalSize !== previousTotalSize) {
      set$(ctx, "totalSize", state.totalSize);
    }
  }
  flushItemSizeUpdates(ctx, result);
}
function updateOneItemSize(ctx, itemKey, sizeObj, batch, containerId) {
  var _a, _b, _c, _d, _e;
  const state = ctx.state;
  const { sizesKnown, props } = state;
  if (!props.dataSource && !props.data) return 0;
  let index = state.indexByKey.get(itemKey);
  if (index === void 0 && batch && containerId === void 0) {
    index = findIndexForKey(state, itemKey);
    if (index !== void 0) {
      state.indexByKey.set(itemKey, index);
      state.idCache[index] = itemKey;
    }
  }
  const itemData = index === void 0 ? void 0 : getDataItem(state, index);
  let resolved;
  if (itemData !== void 0 && index !== void 0) {
    if (containerId !== void 0) {
      resolved = resolveContainerItemMetadata(state, containerId, index, itemData);
    } else if (props.getFixedItemSize) {
      const itemType = (_b = (_a = props.getItemType) == null ? void 0 : _a.call(props, itemData, index)) != null ? _b : "";
      resolved = {
        didResolveFixedItemSize: true,
        fixedItemSize: props.getFixedItemSize(itemData, index, itemType),
        itemType
      };
    }
  }
  if (!batch) return writeItemSize(ctx, itemKey, index, itemData, sizeObj, resolved, true);
  const wasPendingEndMeasurement = !!((_c = state.pendingEndMeasurements) == null ? void 0 : _c.delete(itemKey));
  if ((_d = state.userScrollAnchorReset) == null ? void 0 : _d.keys.delete(itemKey)) batch.didMeasureUserScrollAnchorResetItem = true;
  const { horizontal, maintainScrollAtEnd } = props;
  if ((resolved == null ? void 0 : resolved.fixedItemSize) !== void 0 && resolved.fixedItemSize === sizesKnown.get(itemKey)) {
    updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal);
    return 0;
  }
  const prevSizeKnown = state.sizesKnown.get(itemKey);
  const didMeasurePendingEnd = prevSizeKnown === void 0 && !!state.pendingMaintainScrollAtEnd;
  if (!batch.didMeasure && state.props.maintainVisibleContentPosition.size) {
    batch.applyMVCPAdjustment = prepareMVCP(ctx, false, "item-size");
  }
  const diff = writeItemSize(ctx, itemKey, index, itemData, sizeObj, resolved, false);
  const size = sizesKnown.get(itemKey);
  if (diff !== 0 && size !== void 0) {
    const { startBuffered, endBuffered } = state;
    batch.didChange = true;
    if (state.didContainersLayout || state.props.showImmediately) {
      batch.needsRecalculate || (batch.needsRecalculate = index !== void 0 && index >= startBuffered && index <= endBuffered || state.containerItemKeys.has(itemKey));
    }
    (_e = props.onItemSizeChanged) == null ? void 0 : _e.call(props, {
      index,
      itemData,
      itemKey,
      previous: size - diff,
      size
    });
  }
  updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal);
  batch.didMeasure = true;
  batch.shouldMaintainScrollAtEnd || (batch.shouldMaintainScrollAtEnd = (diff !== 0 && prevSizeKnown !== size || didMeasurePendingEnd) && (!!(maintainScrollAtEnd == null ? void 0 : maintainScrollAtEnd.onItemLayout) || wasPendingEndMeasurement || !!state.pendingMaintainScrollAtEnd));
  return diff;
}
function writeItemSize(ctx, itemKey, index, itemData, sizeObj, resolved, notifyTotalSize) {
  var _a, _b, _c;
  const state = ctx.state;
  const {
    sizesKnown,
    averageSizes,
    props: { horizontal, getItemType }
  } = state;
  const layoutStore = getActiveLayoutStore(ctx);
  if (layoutStore && !layoutStore.hasIndex(index)) return 0;
  const fixedItemSize = resolved == null ? void 0 : resolved.fixedItemSize;
  let itemType = resolved == null ? void 0 : resolved.itemType;
  const prevSize = layoutStore && index !== void 0 ? layoutStore.getSize(index) : getItemSize(ctx, itemKey, index, itemData, notifyTotalSize, resolved);
  const rawSize = normalizeLayoutSize(horizontal ? sizeObj.width : sizeObj.height);
  if (fixedItemSize === void 0) {
    (_a = state.fixedItemSizeKeys) == null ? void 0 : _a.delete(itemKey);
  } else {
    (_b = state.fixedItemSizeKeys) != null ? _b : state.fixedItemSizeKeys = /* @__PURE__ */ new Set();
    state.fixedItemSizeKeys.add(itemKey);
  }
  const prevSizeKnown = sizesKnown.get(itemKey);
  const referenceSize = prevSizeKnown != null ? prevSizeKnown : Platform.OS === "android" && fixedItemSize !== void 0 ? fixedItemSize + ctx.scrollAxisGap : void 0;
  const size = getMeasuredItemSize(rawSize, referenceSize);
  if (Platform.OS !== "web" && size === prevSizeKnown && prevSize === size) {
    setLayoutStoreMeasuredSize(ctx, index, size, notifyTotalSize);
    return 0;
  }
  sizesKnown.set(itemKey, size);
  if (fixedItemSize === void 0 && size > 0) {
    itemType != null ? itemType : itemType = itemData !== void 0 && getItemType ? (_c = getItemType(itemData, index)) != null ? _c : "" : "";
    let averages = averageSizes[itemType];
    if (!averages) {
      averages = averageSizes[itemType] = { avg: 0, num: 0 };
    }
    if (averages.num === 0) {
      averages.avg = size;
      averages.num++;
    } else if (prevSizeKnown !== void 0 && prevSizeKnown > 0) {
      averages.avg += (size - prevSizeKnown) / averages.num;
    } else {
      averages.avg = (averages.avg * averages.num + size) / (averages.num + 1);
      averages.num++;
    }
  }
  const didSizeChange = !prevSize || Math.abs(prevSize - size) > 0.1;
  const didSetPrefixLayoutStoreSize = setLayoutStoreMeasuredSize(ctx, index, size, notifyTotalSize);
  if (didSizeChange || didSetPrefixLayoutStoreSize) {
    if (!didSetPrefixLayoutStoreSize) {
      setSize(ctx, itemKey, size, notifyTotalSize);
    }
    if (notifyTotalSize) maybeFlushInitialLayoutStoreEstimate(ctx);
    return didSizeChange ? size - prevSize : 0;
  }
  return 0;
}

// src/utils/isListHidden.ts
function isListHidden(ctx) {
  var _a, _b;
  let isHidden;
  (_b = (_a = ctx.state.refScroller.current) == null ? void 0 : _a.measure) == null ? void 0 : _b.call(_a, (_x, _y, width, height) => {
    isHidden = width === 0 && height === 0;
  });
  return isHidden;
}

// src/core/measureContainersInLayoutEffect.native.ts
function resolveSkippedAnchorReset(ctx, itemKey) {
  const state = ctx.state;
  const anchorReset = state.userScrollAnchorReset;
  if ((anchorReset == null ? void 0 : anchorReset.keys.delete(itemKey)) && anchorReset.keys.size === 0) {
    state.userScrollAnchorReset = void 0;
  }
}
function revealMeasuredGeneration(ctx, containerId, itemKey, generation) {
  var _a;
  if (!ctx.state.props.hideItemsUntilMeasured) {
    return;
  }
  const isCurrentGeneration = ((_a = ctx.state.containerItemGenerations[containerId]) != null ? _a : 0) === generation;
  const isCurrentAssignment = peek$(ctx, `containerItemKey${containerId}`) === itemKey;
  if (isCurrentGeneration && isCurrentAssignment) {
    set$(ctx, `containerLayoutReady${containerId}`, true);
  }
}
function measureContainersInLayoutEffect(ctx, targetContainerIds = null) {
  var _a, _b, _c, _d;
  const state = ctx.state;
  const measurements = [];
  const measuredGenerations = state.props.hideItemsUntilMeasured ? [] : void 0;
  let isCollectingSynchronousMeasurements = true;
  const containerIds = targetContainerIds != null ? targetContainerIds : ctx.viewRefs.keys();
  for (const containerId of containerIds) {
    const view = (_a = ctx.viewRefs.get(containerId)) == null ? void 0 : _a.current;
    const itemKey = peek$(ctx, `containerItemKey${containerId}`);
    if (itemKey !== void 0) {
      const generation = ((_b = state.containerItemGenerations[containerId]) != null ? _b : 0) + 1;
      state.containerItemGenerations[containerId] = generation;
      if (!isContainerItemCurrent(ctx, containerId, itemKey)) continue;
      const index = state.indexByKey.get(itemKey);
      const itemData = getDataItem(state, index);
      const fixedItemSize = state.props.getFixedItemSize && itemData !== void 0 ? (_c = resolveContainerItemMetadata(state, containerId, index, itemData)) == null ? void 0 : _c.fixedItemSize : void 0;
      const canSkipMeasurement = !state.needsOtherAxisSize && fixedItemSize !== void 0 && state.sizesKnown.get(itemKey) === fixedItemSize + ctx.scrollAxisGap;
      if (canSkipMeasurement) {
        resolveSkippedAnchorReset(ctx, itemKey);
        if (measuredGenerations) {
          revealMeasuredGeneration(ctx, containerId, itemKey, generation);
        }
      } else if (view == null ? void 0 : view.measure) {
        view.measure((_x, _y, width, height) => {
          var _a2;
          const isCurrentGeneration = ((_a2 = ctx.state.containerItemGenerations[containerId]) != null ? _a2 : 0) === generation;
          if (isCurrentGeneration) {
            const measurement = {
              containerId,
              generation,
              itemKey,
              size: { height, width }
            };
            if (isCollectingSynchronousMeasurements) {
              measurements.push(measurement);
              measuredGenerations == null ? void 0 : measuredGenerations.push({ containerId, generation, itemKey });
            } else {
              updateItemSizes(ctx, measurement);
              if (measuredGenerations) {
                revealMeasuredGeneration(ctx, containerId, itemKey, generation);
              }
            }
          }
        });
      } else if (measuredGenerations) {
        revealMeasuredGeneration(ctx, containerId, itemKey, generation);
      }
    }
  }
  isCollectingSynchronousMeasurements = false;
  if (measurements.length > 0) {
    let measured = measurements;
    if (measurements.some(isEmptySize) && isListHidden(ctx) !== false) {
      measured = [];
      for (const measurement of measurements) {
        if (isEmptySize(measurement)) {
          (_d = ctx.hiddenRowContainerIds) != null ? _d : ctx.hiddenRowContainerIds = /* @__PURE__ */ new Set();
          ctx.hiddenRowContainerIds.add(measurement.containerId);
        } else {
          measured.push(measurement);
        }
      }
    }
    updateItemSizesBatch(ctx, measured);
    if (measuredGenerations) {
      for (const { containerId, generation, itemKey } of measuredGenerations) {
        revealMeasuredGeneration(ctx, containerId, itemKey, generation);
      }
    }
  }
  scheduleAndroidScroll(ctx);
}
function isEmptySize({ size }) {
  return size.width === 0 && size.height === 0;
}
var typedForwardRef = React2__namespace.forwardRef;
var typedMemo = React2__namespace.memo;

// src/utils/reordering.ts
function sortContainerElements(ctx) {
  let parent = null;
  const indexByElement = /* @__PURE__ */ new Map();
  for (const [containerId, viewRef] of ctx.viewRefs) {
    const element = viewRef.current;
    const index = peek$(ctx, `containerItemIndex${containerId}`);
    if (element && index !== void 0) {
      parent != null ? parent : parent = element.parentElement;
      indexByElement.set(element, index);
    }
  }
  if (parent) {
    sortDOMElements(parent, indexByElement);
  }
}
function sortDOMElements(container, indexByElement) {
  const elements = Array.from(container.children);
  if (elements.length <= 1) return elements;
  const items = elements.map((element) => {
    var _a;
    return [element, (_a = indexByElement.get(element)) != null ? _a : null];
  });
  items.sort((a, b) => {
    const aKey = a[1];
    const bKey = b[1];
    if (aKey === null) {
      return 1;
    }
    if (bKey === null) {
      return -1;
    }
    return aKey - bKey;
  });
  const targetPositions = /* @__PURE__ */ new Map();
  items.forEach((item, index) => {
    targetPositions.set(item[0], index);
  });
  const currentPositions = elements.map((el) => targetPositions.get(el));
  const lis = findLIS(currentPositions);
  if (lis.length === elements.length) return;
  const stableElements = new Set(lis.map((index) => elements[index]));
  const focusRoot = container.getRootNode();
  const focused = focusRoot.activeElement;
  if (focused && focused !== container.ownerDocument.body) {
    const focusedIndex = elements.findIndex((element) => element.contains(focused));
    if (focusedIndex >= 0) {
      const focusedTarget = currentPositions[focusedIndex];
      for (const index of lis) {
        if (index < focusedIndex && currentPositions[index] > focusedTarget || index > focusedIndex && currentPositions[index] < focusedTarget) {
          stableElements.delete(elements[index]);
        }
      }
      stableElements.add(elements[focusedIndex]);
    }
  }
  for (let targetPos = 0; targetPos < items.length; targetPos++) {
    const element = items[targetPos][0];
    if (!stableElements.has(element)) {
      let nextStableElement = null;
      for (let i = targetPos + 1; i < items.length; i++) {
        const nextEl = items[i][0];
        if (stableElements.has(nextEl)) {
          nextStableElement = nextEl;
          break;
        }
      }
      if ("moveBefore" in container && typeof container.moveBefore === "function" && container.isConnected) {
        container.moveBefore(element, nextStableElement);
      } else if (nextStableElement) {
        container.insertBefore(element, nextStableElement);
      } else {
        container.appendChild(element);
      }
    }
  }
  if (focused && focused !== focusRoot.activeElement && focused.isConnected) {
    focused.focus({ preventScroll: true });
  }
}
function findLIS(arr) {
  const n = arr.length;
  const tails = [];
  const predecessors = new Array(n).fill(-1);
  const indices = [];
  for (let i = 0; i < n; i++) {
    const num = arr[i];
    let left = 0, right = tails.length;
    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      if (arr[indices[mid]] < num) {
        left = mid + 1;
      } else {
        right = mid;
      }
    }
    if (left === tails.length) {
      tails.push(num);
      indices.push(i);
    } else {
      tails[left] = num;
      indices[left] = i;
    }
    if (left > 0) {
      predecessors[i] = indices[left - 1];
    }
  }
  const result = [];
  let k = indices[indices.length - 1];
  while (k !== -1) {
    result.unshift(k);
    k = predecessors[k];
  }
  return result;
}

// src/components/ContainerLayoutCoordinator.tsx
var ContainerLayoutCoordinator = typedMemo(function ContainerLayoutCoordinatorComponent({
  children
}) {
  const ctx = useStateContext();
  const [containerLayoutEpoch] = useArr$(["containerLayoutEpoch"]);
  React2__namespace.useLayoutEffect(() => {
    if (Platform.OS === "web") {
      sortContainerElements(ctx);
    }
    if (IsNewArchitecture) {
      const targetContainerIds = getContainerLayoutEffectScope(ctx);
      if (targetContainerIds !== void 0) {
        measureContainersInLayoutEffect(ctx, targetContainerIds);
      }
    }
  }, [ctx, containerLayoutEpoch]);
  return children;
});
var GridCellStyle = React2.createContext(void 0);
function getGridOrder(indices, columns) {
  let first = Infinity;
  let last = -1;
  let count = 0;
  for (const index of indices) {
    if (index === void 0) continue;
    first = Math.min(first, index);
    last = Math.max(last, index);
    count++;
  }
  if (first % columns !== 0 || last - first + 1 !== count) return;
  const order = new Array(indices.length);
  for (let id = 0; id < indices.length; id++) {
    const index = indices[id];
    const slot = index === void 0 ? count++ : index - first;
    if (order[slot] !== void 0) return;
    order[slot] = id;
  }
  return order;
}

// src/components/stickyPositionUtils.ts
function getStickyPushLimit(ctx, index, itemKey) {
  const state = ctx.state;
  if (!itemKey) {
    return void 0;
  }
  const currentSize = getLayoutSize(ctx, index);
  if (!(currentSize && currentSize > 0)) {
    return void 0;
  }
  const stickyIndexInArray = getStickyHeaderPosition(state, index);
  if (stickyIndexInArray === -1) {
    return void 0;
  }
  const nextStickyIndex = state.props.stickyHeaderIndicesArr[stickyIndexInArray + 1];
  if (nextStickyIndex === void 0) {
    return void 0;
  }
  const nextStickyPosition = getLayoutOffset(ctx, nextStickyIndex);
  if (nextStickyPosition === void 0) {
    return void 0;
  }
  return nextStickyPosition - currentSize;
}
var useAnimatedValue = (initialValue) => {
  const [animAnimatedValue] = React2.useState(() => new ReactNative.Animated.Value(initialValue));
  return animAnimatedValue;
};

// src/hooks/useValue$.ts
function useValue$(key, params) {
  const { getValue } = params || {};
  const ctx = useStateContext();
  const getNewValue = () => {
    var _a;
    return (_a = getValue ? getValue(peek$(ctx, key)) : peek$(ctx, key)) != null ? _a : 0;
  };
  const initialValue = getNewValue();
  const animValue = useAnimatedValue(initialValue);
  const lastValue = React2.useRef(initialValue);
  React2.useLayoutEffect(() => {
    const syncCurrentValue = () => {
      const nextValue = getNewValue();
      if (lastValue.current !== nextValue) {
        lastValue.current = nextValue;
        animValue.setValue(nextValue);
      }
    };
    const unsubscribe = listen$(ctx, key, syncCurrentValue);
    syncCurrentValue();
    return unsubscribe;
  }, [animValue, ctx, key]);
  return animValue;
}
var getComponent = (Component) => {
  if (React2__namespace.isValidElement(Component)) {
    return Component;
  }
  if (Component) {
    return /* @__PURE__ */ React2__namespace.createElement(Component, null);
  }
  return null;
};

// src/components/PositionView.native.tsx
var PositionViewState = typedMemo(function PositionViewState2({
  id,
  horizontal,
  style,
  refView,
  ...rest
}) {
  const gridCell = React2__namespace.useContext(GridCellStyle);
  const [position = POSITION_OUT_OF_VIEW, _itemKey, layoutReady = true] = useArr$([
    `containerPosition${id}`,
    `containerItemKey${id}`,
    `containerLayoutReady${id}`
  ]);
  return /* @__PURE__ */ React2__namespace.createElement(
    ReactNative.View,
    {
      ref: refView,
      style: [
        style,
        gridCell != null ? gridCell : horizontal ? { left: position } : { top: position },
        !layoutReady && { opacity: 0 }
      ],
      ...rest,
      pointerEvents: layoutReady ? void 0 : "none"
    }
  );
});
var PositionViewAnimated = typedMemo(function PositionViewAnimated2({
  id,
  horizontal,
  style,
  refView,
  ...rest
}) {
  const position$ = useValue$(`containerPosition${id}`, {
    getValue: (v) => v != null ? v : POSITION_OUT_OF_VIEW
  });
  const position = horizontal ? { left: position$ } : { top: position$ };
  return /* @__PURE__ */ React2__namespace.createElement(ReactNative.Animated.View, { ref: refView, style: [style, position], ...rest });
});
var PositionViewSticky = typedMemo(function PositionViewSticky2({
  id,
  horizontal,
  style,
  refView,
  animatedScrollY,
  stickyHeaderConfig,
  children,
  nativeID,
  ...rest
}) {
  var _a, _b;
  const ctx = useStateContext();
  const [
    position = POSITION_OUT_OF_VIEW,
    alignItemsAtEndPadding = 0,
    headerSize = 0,
    stylePaddingTop = 0,
    itemKey,
    itemIndex
  ] = useArr$([
    `containerPosition${id}`,
    "alignItemsAtEndPadding",
    "headerSize",
    "stylePaddingTop",
    `containerItemKey${id}`,
    `containerItemIndex${id}`,
    "totalSize",
    // Re-render when a scroll settles so the commit carries the settled offset.
    "stickySettle"
  ]);
  const pushLimit = getStickyPushLimit(ctx, itemIndex, itemKey);
  const source = (_a = ctx.state.scrollingTo) == null ? void 0 : _a.sourceViewport;
  const jump = source == null ? void 0 : source.jump;
  let projectedOffset;
  if (jump) {
    const origin = ((_b = source.origin) == null ? void 0 : _b.offset) === source.offset ? void 0 : source.origin;
    if (itemIndex === jump.index) {
      if (itemIndex !== source.stickyIndex && itemIndex !== (origin == null ? void 0 : origin.stickyIndex)) projectedOffset = jump.offset;
    } else if (itemIndex === source.stickyIndex) {
      if (itemIndex !== (origin == null ? void 0 : origin.stickyIndex)) projectedOffset = source.offset;
    } else if (itemIndex === (origin == null ? void 0 : origin.stickyIndex)) projectedOffset = origin.offset;
  }
  const previous = React2__namespace.useRef(
    void 0
  );
  const motion = React2__namespace.useMemo(() => {
    var _a2, _b2, _c;
    if (animatedScrollY) {
      const stickyConfigOffset = (_a2 = stickyHeaderConfig == null ? void 0 : stickyHeaderConfig.offset) != null ? _a2 : 0;
      const stickyStart = position + headerSize + stylePaddingTop + alignItemsAtEndPadding - stickyConfigOffset;
      const at = (scroll) => Math.min(pushLimit != null ? pushLimit : Infinity, position + Math.max(0, scroll - stickyStart));
      let nextStickyPosition;
      if (projectedOffset !== void 0) {
        const scroll = horizontal ? getNativeScrollPoint(ctx, projectedOffset, true).x : projectedOffset;
        const fixed = at(scroll);
        nextStickyPosition = animatedScrollY.interpolate({ inputRange: [0, 1], outputRange: [fixed, fixed] });
      } else if (pushLimit !== void 0 && pushLimit <= position) {
        nextStickyPosition = pushLimit;
      } else {
        nextStickyPosition = animatedScrollY.interpolate({
          extrapolateLeft: "clamp",
          extrapolateRight: pushLimit === void 0 ? "extend" : "clamp",
          inputRange: [stickyStart, stickyStart + (pushLimit === void 0 ? 5e3 : pushLimit - position)],
          outputRange: [position, pushLimit != null ? pushLimit : position + 5e3]
        });
      }
      const { lastNativeScroll, isDragging, isMomentumScrolling, scrollingTo } = ctx.state;
      const prior = ((_b2 = previous.current) == null ? void 0 : _b2.horizontal) === horizontal ? previous.current : void 0;
      let shift = (_c = prior == null ? void 0 : prior.shift) != null ? _c : 0;
      if (prior && position !== POSITION_OUT_OF_VIEW && lastNativeScroll !== void 0 && !isDragging && !isMomentumScrolling && !scrollingTo) {
        const scroll = horizontal ? getNativeScrollPoint(ctx, lastNativeScroll, true).x : lastNativeScroll;
        shift += at(scroll) - prior.at(scroll);
      }
      const transform = [horizontal ? { translateX: nextStickyPosition } : { translateY: nextStickyPosition }];
      const layout = shift ? horizontal ? { left: shift } : { top: shift } : void 0;
      if (shift) transform.push(horizontal ? { translateX: -shift } : { translateY: -shift });
      return {
        geometry: IsNewArchitecture && position !== POSITION_OUT_OF_VIEW ? { at, horizontal, shift } : void 0,
        layout,
        transform
      };
    }
  }, [
    alignItemsAtEndPadding,
    animatedScrollY,
    ctx,
    headerSize,
    horizontal,
    position,
    projectedOffset,
    pushLimit,
    stylePaddingTop,
    stickyHeaderConfig == null ? void 0 : stickyHeaderConfig.offset
  ]);
  React2__namespace.useLayoutEffect(() => {
    previous.current = motion == null ? void 0 : motion.geometry;
  }, [motion]);
  const viewStyle = React2__namespace.useMemo(
    () => [style, { zIndex: itemIndex + 1e3, ...motion == null ? void 0 : motion.layout, transform: motion == null ? void 0 : motion.transform }],
    [style, itemIndex, motion]
  );
  const renderStickyHeaderBackdrop = React2__namespace.useMemo(() => {
    if (!(stickyHeaderConfig == null ? void 0 : stickyHeaderConfig.backdropComponent)) {
      return null;
    }
    return /* @__PURE__ */ React2__namespace.createElement(
      ReactNative.View,
      {
        style: {
          inset: 0,
          pointerEvents: "none",
          position: "absolute"
        }
      },
      getComponent(stickyHeaderConfig == null ? void 0 : stickyHeaderConfig.backdropComponent)
    );
  }, [stickyHeaderConfig == null ? void 0 : stickyHeaderConfig.backdropComponent]);
  return /* @__PURE__ */ React2__namespace.createElement(
    ReactNative.Animated.View,
    {
      nativeID: ReactNative.Platform.OS === "ios" && nativeID ? `${nativeID}:${position}` : nativeID,
      pointerEvents: "box-none",
      ref: refView,
      style: viewStyle,
      ...rest
    },
    renderStickyHeaderBackdrop,
    children
  );
});
var PositionView = IsNewArchitecture ? PositionViewState : PositionViewAnimated;
function useLatestRef(value) {
  const ref = React2__namespace.useRef(value);
  ref.current = value;
  return ref;
}

// src/state/ContextContainer.ts
var ContextContainer = React2.createContext(null);
var NO_CONTAINER_ID = -1;
function useContextContainer() {
  return React2.useContext(ContextContainer);
}
function useContainerItemSignals(containerContext) {
  var _a;
  const containerId = (_a = containerContext == null ? void 0 : containerContext.containerId) != null ? _a : NO_CONTAINER_ID;
  const [itemKey, itemIndex, item] = useArr$([
    `containerItemKey${containerId}`,
    `containerItemIndex${containerId}`,
    `containerItemData${containerId}`
  ]);
  return {
    hasItemInfo: !!containerContext && itemKey !== void 0 && itemIndex !== void 0,
    item,
    itemIndex,
    itemKey
  };
}
function scheduleViewabilityConfigWarning(ctx, hookName, configId) {
  let cancelled = false;
  Promise.resolve().then(() => {
    var _a;
    const viewabilityConfigCallbackPairs = (_a = ctx.state) == null ? void 0 : _a.viewabilityConfigCallbackPairs;
    if (!cancelled && ctx.state) {
      if (!(viewabilityConfigCallbackPairs == null ? void 0 : viewabilityConfigCallbackPairs.length)) {
        warnDevOnce(
          `${hookName}-missing-viewability-config`,
          `${hookName} requires viewability to be configured on the owning LegendList. Add viewabilityConfig with a visibility threshold.`
        );
      } else if (hookName === "useViewability" && !viewabilityConfigCallbackPairs.some((pair) => pair.viewabilityConfig.id === (configId != null ? configId : ""))) {
        const configDescription = configId ? ` for configId "${configId}"` : "";
        warnDevOnce(
          `${hookName}-missing-viewability-config-${configId != null ? configId : "default"}`,
          `${hookName}${configDescription} requires a matching viewabilityConfig.id on the owning LegendList. Add an id to viewabilityConfig and pass the same id to useViewability.`
        );
      }
    }
  });
  return () => {
    cancelled = true;
  };
}
function useAdaptiveRender() {
  const [mode] = useArr$(["adaptiveRender"]);
  return mode;
}
function useAdaptiveRenderChange(callback) {
  const ctx = useStateContext();
  const callbackRef = React2.useRef(callback);
  callbackRef.current = callback;
  React2.useLayoutEffect(() => {
    let mode = peek$(ctx, "adaptiveRender");
    return listen$(ctx, "adaptiveRender", (nextMode) => {
      if (mode !== nextMode) {
        mode = nextMode;
        callbackRef.current(nextMode);
      }
    });
  }, [ctx]);
}
function useViewability(callback, configId) {
  const ctx = useStateContext();
  const containerContext = useContextContainer();
  const callbackRef = useLatestRef(callback);
  const containerId = containerContext == null ? void 0 : containerContext.containerId;
  React2.useEffect(() => {
    if (containerId === void 0) {
      return;
    }
    const key = containerId + (configId != null ? configId : "");
    const hadConsumers = hasViewabilityConsumers(ctx);
    ctx.mapViewabilityCallbacks.set(key, (nextValue) => callbackRef.current(nextValue));
    const value = ctx.mapViewabilityValues.get(key);
    if (value) callbackRef.current(value);
    const cancelConfigWarning = IS_DEV ? scheduleViewabilityConfigWarning(ctx, "useViewability", configId) : void 0;
    if (!hadConsumers) {
      resetViewabilityTimers(ctx);
      requestViewabilityRecalculation(ctx);
    }
    return () => {
      cancelConfigWarning == null ? void 0 : cancelConfigWarning();
      ctx.mapViewabilityCallbacks.delete(key);
    };
  }, [ctx, callbackRef, configId, containerId]);
}
function useViewabilityAmount(callback) {
  const ctx = useStateContext();
  const containerContext = useContextContainer();
  const callbackRef = useLatestRef(callback);
  const containerId = containerContext == null ? void 0 : containerContext.containerId;
  React2.useEffect(() => {
    if (containerId === void 0) {
      return;
    }
    const hadConsumers = hasViewabilityConsumers(ctx);
    ctx.mapViewabilityAmountCallbacks.set(containerId, (nextValue) => callbackRef.current(nextValue));
    const value = ctx.mapViewabilityAmountValues.get(containerId);
    if (value) callbackRef.current(value);
    const cancelConfigWarning = IS_DEV ? scheduleViewabilityConfigWarning(ctx, "useViewabilityAmount") : void 0;
    if (!hadConsumers) {
      resetViewabilityTimers(ctx);
      requestViewabilityRecalculation(ctx);
    }
    return () => {
      cancelConfigWarning == null ? void 0 : cancelConfigWarning();
      ctx.mapViewabilityAmountCallbacks.delete(containerId);
    };
  }, [ctx, callbackRef, containerId]);
}
function useRecyclingEffect(effect) {
  const containerContext = useContextContainer();
  const { hasItemInfo, item, itemIndex, itemKey } = useContainerItemSignals(containerContext);
  const prevInfo = React2.useRef(void 0);
  React2.useEffect(() => {
    if (!hasItemInfo) {
      return;
    }
    let ret;
    if (prevInfo.current) {
      ret = effect({
        index: itemIndex,
        item,
        prevIndex: prevInfo.current.index,
        prevItem: prevInfo.current.item
      });
    }
    prevInfo.current = {
      index: itemIndex,
      item
    };
    return ret;
  }, [effect, hasItemInfo, itemIndex, item, itemKey]);
}
function useRecyclingState(valueOrFun) {
  const containerContext = useContextContainer();
  const { hasItemInfo, item, itemIndex, itemKey } = useContainerItemSignals(containerContext);
  const computeValue = () => {
    if (isFunction(valueOrFun)) {
      const initializer = valueOrFun;
      return hasItemInfo ? initializer({
        index: itemIndex,
        item,
        prevIndex: void 0,
        prevItem: void 0
      }) : initializer();
    }
    return valueOrFun;
  };
  const [stateValue, setStateValue] = React2.useState(() => {
    return computeValue();
  });
  const prevItemKeyRef = React2.useRef(hasItemInfo ? itemKey : null);
  if (hasItemInfo && prevItemKeyRef.current !== itemKey) {
    prevItemKeyRef.current = itemKey;
    setStateValue(computeValue());
  }
  const triggerLayout = containerContext == null ? void 0 : containerContext.triggerLayout;
  const setState = React2.useCallback(
    (newState) => {
      if (!triggerLayout) {
        return;
      }
      setStateValue((prevValue) => {
        return isFunction(newState) ? newState(prevValue) : newState;
      });
      triggerLayout();
    },
    [triggerLayout]
  );
  return [stateValue, setState];
}
function useIsLastItem() {
  var _a;
  const containerContext = useContextContainer();
  const containerId = (_a = containerContext == null ? void 0 : containerContext.containerId) != null ? _a : NO_CONTAINER_ID;
  const [itemKey] = useArr$([`containerItemKey${containerId}`]);
  const isLast = useSelector$("lastItemKeys", (lastItemKeys) => {
    if (containerContext && !isNullOrUndefined(itemKey)) {
      return (lastItemKeys == null ? void 0 : lastItemKeys.includes(itemKey)) || false;
    }
    return false;
  });
  return isLast;
}
function useListScrollSize() {
  const [scrollSize] = useArr$(["scrollSize"]);
  return scrollSize;
}
var noop = () => {
};
function useSyncLayout() {
  const containerContext = useContextContainer();
  return IsNewArchitecture && containerContext ? containerContext.triggerLayout : noop;
}

// src/components/Separator.tsx
function Separator({ ItemSeparatorComponent, leadingItem }) {
  const isLastItem = useIsLastItem();
  return isLastItem ? null : /* @__PURE__ */ React2__namespace.createElement(ItemSeparatorComponent, { leadingItem });
}

// src/core/containerLayoutBaseline.ts
function measureContainerLayoutSize(element) {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0 && element.getClientRects().length === 0) return void 0;
  if (Math.abs(rect.width - element.offsetWidth) >= 1 || Math.abs(rect.height - element.offsetHeight) >= 1) {
    const style = getComputedStyle(element);
    const height = Number.parseFloat(style.height);
    const width = Number.parseFloat(style.width);
    if (Number.isFinite(height) && Number.isFinite(width)) return { height, width };
  }
  return rect;
}
function useOnLayoutSync({
  ref,
  measureInLayoutEffect = true,
  onLayoutProp,
  onLayoutChange
}, deps = []) {
  const onLayout = React2.useCallback(
    (event) => {
      const { layout } = event.nativeEvent;
      onLayoutChange(layout, false);
      onLayoutProp == null ? void 0 : onLayoutProp(event);
    },
    [onLayoutChange, onLayoutProp]
  );
  if (IsNewArchitecture) {
    React2.useLayoutEffect(() => {
      if (measureInLayoutEffect && ref.current) {
        ref.current.measure((x, y, width, height) => {
          onLayoutChange({ height, width, x, y }, true);
        });
      }
    }, [measureInLayoutEffect, ...deps]);
  }
  return { onLayout };
}

// src/hooks/useContainerMeasurement.tsx
var pendingWebShrinkMeasurements = /* @__PURE__ */ new Map();
var pendingWebShrinkFrame;
function cancelWebShrinkMeasurement(state) {
  pendingWebShrinkMeasurements.delete(state);
}
function scheduleWebShrinkMeasurement(state, confirmMeasurement) {
  pendingWebShrinkMeasurements.set(state, confirmMeasurement);
  if (pendingWebShrinkFrame === void 0) {
    pendingWebShrinkFrame = requestAnimationFrame(() => {
      const callbacks = Array.from(pendingWebShrinkMeasurements.values());
      pendingWebShrinkMeasurements.clear();
      pendingWebShrinkFrame = void 0;
      batchItemSizeUpdates(() => {
        for (const callback of callbacks) {
          callback();
        }
      });
    });
  }
}
function processContainerLayout({ containerId, ctx, rectangle, ref, state }) {
  var _a, _b, _c;
  const listState = ctx.state;
  const currentItemKey = state.itemKey;
  const generation = (_a = listState.containerItemGenerations[containerId]) != null ? _a : 0;
  state.didLayout = true;
  measureRowsSkippedWhileHidden(ctx);
  let layout = rectangle;
  const axis = state.horizontal ? "width" : "height";
  const size = roundSize(rectangle[axis]);
  const localPreviousSize = state.lastSize ? roundSize(state.lastSize[axis]) : void 0;
  const coreKnownSize = listState.sizesKnown.get(currentItemKey);
  const previousSize = Platform.OS === "web" ? coreKnownSize : localPreviousSize;
  const applyLayout = () => {
    var _a2;
    if (state.itemKey !== currentItemKey || ((_a2 = listState.containerItemGenerations[containerId]) != null ? _a2 : 0) !== generation) {
      return;
    }
    state.lastSize = layout;
    updateItemSizes(ctx, {
      containerId,
      generation,
      itemKey: currentItemKey,
      size: layout
    });
  };
  const shouldDeferWebShrinkLayoutUpdate = Platform.OS === "web" && !isInMVCPActiveMode(listState) && previousSize !== void 0 && size + 1 < previousSize;
  if (shouldDeferWebShrinkLayoutUpdate) {
    scheduleWebShrinkMeasurement(state, () => {
      if (state.itemKey === currentItemKey) {
        const element = ref.current;
        if (element) {
          const measured = measureContainerLayoutSize(element);
          if (!measured) return;
          layout = measured;
        }
        applyLayout();
      }
    });
  } else {
    if (Platform.OS === "web") {
      cancelWebShrinkMeasurement(state);
    }
    if (IsNewArchitecture || size > 0) {
      applyLayout();
    } else {
      (_c = (_b = ref.current) == null ? void 0 : _b.measure) == null ? void 0 : _c.call(_b, (_x, _y, width, height) => {
        layout = { height, width };
        applyLayout();
      });
    }
  }
}
function useContainerMeasurement({
  containerId,
  ctx,
  horizontal,
  itemKey,
  ref
}) {
  const stateRef = React2.useRef({
    didLayout: false,
    horizontal,
    itemKey
  });
  stateRef.current.horizontal = horizontal;
  stateRef.current.itemKey = itemKey;
  const [layoutRenderCount, forceLayoutRender] = React2.useState(0);
  const onLayoutChange = React2.useCallback(
    (rectangle) => {
      processContainerLayout({ containerId, ctx, rectangle, ref, state: stateRef.current });
    },
    [containerId, ctx, ref]
  );
  const triggerLayout = React2.useCallback(() => {
    if (IsNewArchitecture) {
      scheduleContainerLayout(ctx, containerId);
    } else {
      forceLayoutRender((value) => value + 1);
    }
  }, [containerId, ctx]);
  React2.useLayoutEffect(() => {
    ctx.containerLayoutTriggers.set(containerId, triggerLayout);
    return () => {
      cancelWebShrinkMeasurement(stateRef.current);
      if (ctx.containerLayoutTriggers.get(containerId) === triggerLayout) {
        ctx.containerLayoutTriggers.delete(containerId);
      }
    };
  }, [containerId, ctx, triggerLayout]);
  React2.useLayoutEffect(() => {
    if (IsNewArchitecture) {
      scheduleContainerLayout(ctx, containerId);
    }
  });
  React2.useLayoutEffect(() => {
    if (!IsNewArchitecture && layoutRenderCount > 0) {
      onLayoutChange({ height: 0, width: 0, x: 0, y: 0 });
    }
  }, [layoutRenderCount, onLayoutChange]);
  const { onLayout } = useOnLayoutSync(
    {
      measureInLayoutEffect: !IsNewArchitecture,
      onLayoutChange,
      ref},
    [itemKey, layoutRenderCount]
  );
  React2.useEffect(() => {
    if (!IsNewArchitecture) {
      stateRef.current.didLayout = false;
      const timeout = setTimeout(() => {
        const state = stateRef.current;
        if (!state.didLayout && state.lastSize) {
          updateItemSizes(ctx, {
            containerId,
            itemKey: state.itemKey,
            size: state.lastSize
          });
          state.didLayout = true;
        }
      }, 16);
      return () => {
        clearTimeout(timeout);
      };
    }
  }, [containerId, ctx, itemKey]);
  return { onLayout, triggerLayout };
}

// src/components/Container.tsx
function getContainerPositionStyle({
  columnWrapperStyle,
  contentContainerAlignItems,
  horizontal,
  hasItemSeparator,
  isHorizontalRTLList,
  numColumns,
  otherAxisPos,
  otherAxisSize
}) {
  let paddingStyles;
  if (columnWrapperStyle) {
    const { columnGap, rowGap, gap } = columnWrapperStyle;
    if (horizontal) {
      paddingStyles = {
        paddingBottom: numColumns > 1 ? (rowGap || gap || 0) / 2 : void 0,
        paddingRight: columnGap || gap || void 0,
        paddingTop: numColumns > 1 ? (rowGap || gap || 0) / 2 : void 0
      };
    } else {
      paddingStyles = {
        paddingBottom: rowGap || gap || void 0,
        paddingLeft: numColumns > 1 ? (columnGap || gap || 0) / 2 : void 0,
        paddingRight: numColumns > 1 ? (columnGap || gap || 0) / 2 : void 0
      };
    }
  }
  return horizontal ? {
    bottom: contentContainerAlignItems === "flex-end" && numColumns === 1 ? 0 : void 0,
    boxSizing: paddingStyles ? "border-box" : void 0,
    direction: isHorizontalRTLList && Platform.OS === "web" ? "ltr" : void 0,
    flexDirection: hasItemSeparator ? "row" : void 0,
    height: otherAxisSize,
    left: 0,
    position: "absolute",
    top: contentContainerAlignItems === "flex-end" && numColumns === 1 ? void 0 : otherAxisPos,
    ...paddingStyles || {}
  } : {
    boxSizing: paddingStyles ? "border-box" : void 0,
    left: otherAxisPos,
    position: "absolute",
    right: numColumns > 1 ? null : 0,
    top: 0,
    width: otherAxisSize,
    ...paddingStyles || {}
  };
}
var Container = typedMemo(function Container2({
  id,
  itemKey,
  recycleItems,
  horizontal,
  getRenderedItem: getRenderedItem2,
  ItemSeparatorComponent,
  stickyHeaderConfig
}) {
  var _a;
  const ctx = useStateContext();
  const { columnWrapperStyle, animatedScrollY } = ctx;
  const isHorizontalRTLList = isHorizontalRTL(ctx.state);
  const positionComponentInternal = ctx.state.props.positionComponentInternal;
  const [column = 0, span = 1, data, dataVersion, numColumns = 1, extraData, itemIndex] = useArr$([
    `containerColumn${id}`,
    `containerSpan${id}`,
    `containerItemData${id}`,
    `containerDataVersion${id}`,
    "numColumns",
    "extraData",
    `containerItemIndex${id}`
  ]);
  const rows = React2__namespace.useContext(RowConfigContext);
  const isSticky = rows == null ? void 0 : rows.sticky.has(itemIndex);
  const ref = React2.useRef(null);
  const { onLayout, triggerLayout } = useContainerMeasurement({
    containerId: id,
    ctx,
    horizontal,
    itemKey,
    ref
  });
  const resolvedColumn = column > 0 ? column : 1;
  const resolvedSpan = Math.min(Math.max(span || 1, 1), numColumns);
  const otherAxisPos = numColumns > 1 ? `${(resolvedColumn - 1) / numColumns * 100}%` : 0;
  const otherAxisSize = numColumns > 1 ? `${resolvedSpan / numColumns * 100}%` : void 0;
  const style = React2.useMemo(
    () => getContainerPositionStyle({
      columnWrapperStyle,
      contentContainerAlignItems: ctx.state.props.contentContainerAlignItems,
      hasItemSeparator: !!ItemSeparatorComponent,
      horizontal,
      isHorizontalRTLList,
      numColumns,
      otherAxisPos,
      otherAxisSize
    }),
    [
      horizontal,
      isHorizontalRTLList,
      otherAxisPos,
      otherAxisSize,
      columnWrapperStyle,
      ctx.state.props.contentContainerAlignItems,
      numColumns,
      ItemSeparatorComponent
    ]
  );
  const renderCache = React2.useMemo(
    () => ({ readsIndex: false, value: void 0 }),
    [itemKey, data, dataVersion, extraData]
  );
  const cached = renderCache.value;
  const getItemType = ctx.state.props.getItemType;
  if (cached === void 0 || cached && cached.index !== itemIndex && (renderCache.readsIndex || !!getItemType && cached.type !== void 0 && itemIndex !== void 0 && ((_a = getItemType(cached.item, itemIndex)) != null ? _a : "") !== cached.type)) {
    renderCache.readsIndex = false;
    renderCache.value = itemKey !== void 0 ? getRenderedItem2(itemKey, id, () => {
      renderCache.readsIndex = true;
    }) : null;
  }
  const renderedItemInfo = renderCache.value;
  const { renderedItem } = renderedItemInfo || {};
  const contextValue = React2.useMemo(() => {
    ctx.viewRefs.set(id, ref);
    return {
      containerId: id,
      triggerLayout
    };
  }, [id, triggerLayout]);
  const PositionComponent = isSticky ? PositionViewSticky : positionComponentInternal != null ? positionComponentInternal : PositionView;
  return /* @__PURE__ */ React2__namespace.createElement(
    PositionComponent,
    {
      animatedScrollY: isSticky ? animatedScrollY : void 0,
      horizontal,
      id,
      key: recycleItems ? void 0 : itemKey,
      nativeID: (rows == null ? void 0 : rows.synchronous) && renderedItemInfo ? `legend-list-sync-row:${itemIndex}` : void 0,
      onLayout,
      refView: ref,
      stickyHeaderConfig,
      style
    },
    /* @__PURE__ */ React2__namespace.createElement(ContextContainer.Provider, { value: contextValue }, renderedItem, renderedItemInfo && ItemSeparatorComponent && /* @__PURE__ */ React2__namespace.createElement(Separator, { ItemSeparatorComponent, leadingItem: renderedItemInfo.item }))
  );
});

// src/components/ContainerSlot.tsx
function ContainerSlotBase({
  id,
  horizontal,
  recycleItems,
  ItemSeparatorComponent,
  getRenderedItem: getRenderedItem2,
  stickyHeaderConfig,
  ContainerComponent = Container
}) {
  const [itemKey] = useArr$([`containerItemKey${id}`]);
  if (itemKey === void 0) {
    return null;
  }
  return /* @__PURE__ */ React2__namespace.createElement(
    ContainerComponent,
    {
      getRenderedItem: getRenderedItem2,
      horizontal,
      ItemSeparatorComponent,
      id,
      itemKey,
      recycleItems,
      stickyHeaderConfig
    }
  );
}
var ContainerSlot = typedMemo(function ContainerSlot2(props) {
  return /* @__PURE__ */ React2__namespace.createElement(ContainerSlotBase, { ...props });
});
function useFreshDataTransitionVisibility(readyToRender, transitionEpoch) {
  const [completedTransitionEpoch, setCompletedTransitionEpoch] = React2.useState(transitionEpoch);
  const hasPresentedContent = React2.useRef(false);
  const isTransitionPending = completedTransitionEpoch !== transitionEpoch;
  React2.useLayoutEffect(() => {
    if (readyToRender) hasPresentedContent.current = true;
    setCompletedTransitionEpoch(transitionEpoch);
  }, [readyToRender, transitionEpoch]);
  return Platform.OS === "web" ? readyToRender || hasPresentedContent.current : readyToRender && !isTransitionPending;
}

// src/components/Containers.native.tsx
var isFabric = IsNewArchitecture;
var useCommittedMinSize = isFabric ? () => useArr$(["totalSize"])[0] : () => void 0;
var ContainersLayer = typedMemo(function ContainersLayer2({
  children,
  contentRowGap,
  footer,
  freshDataTransitionEpoch,
  gridStart,
  horizontal,
  renderRows
}) {
  var _a, _b;
  const ctx = useStateContext();
  const rows = React2__namespace.useContext(RowConfigContext);
  const columnWrapperStyle = ctx.columnWrapperStyle;
  const animatedSize = useValue$("totalSize");
  const minSize = useCommittedMinSize();
  const size = isFabric && !ctx.state.props.anchoredEndSpace ? minSize : animatedSize;
  const [readyToRender, numColumns, otherAxisSize = 0, footerSize = 0, , gridTop] = useArr$([
    "readyToRender",
    "numColumns",
    "otherAxisSize",
    "footerSize",
    "stickySettle",
    ...gridStart === void 0 ? [] : [`containerPosition${gridStart}`]
  ]);
  const jump = (_b = (_a = ctx.state.scrollingTo) == null ? void 0 : _a.sourceViewport) == null ? void 0 : _b.jump;
  React2__namespace.useLayoutEffect(() => {
    var _a2, _b2, _c;
    if (!(jump == null ? void 0 : jump.dispatch)) return;
    if (!ctx.syncStickyOffset) return jump.dispatch();
    ctx.animatedScrollY.stopAnimation(() => {
      var _a3, _b3, _c2;
      if (((_b3 = (_a3 = ctx.state.scrollingTo) == null ? void 0 : _a3.sourceViewport) == null ? void 0 : _b3.jump) === jump) (_c2 = jump.dispatch) == null ? void 0 : _c2.call(jump);
    });
    if ((_c = (_b2 = (_a2 = ctx.state.scrollingTo) == null ? void 0 : _a2.sourceViewport) == null ? void 0 : _b2.jump) == null ? void 0 : _c.dispatch) checkFinishedScrollFallback(ctx);
  }, [ctx, jump]);
  const showEstimatedItems = !!ctx.state.props.showImmediately && !hasActiveInitialScroll(ctx.state);
  const canShowItems = !!readyToRender || showEstimatedItems;
  const isVisible = useFreshDataTransitionVisibility(canShowItems, freshDataTransitionEpoch);
  const style = horizontal ? {
    height: otherAxisSize || "100%",
    minHeight: otherAxisSize,
    minWidth: minSize,
    opacity: isVisible ? 1 : 0,
    width: size
  } : { height: size, minHeight: minSize, minWidth: otherAxisSize, opacity: isVisible ? 1 : 0 };
  const wrap = gridTop !== void 0 && gridTop >= 0;
  const cellStyle = React2__namespace.useMemo(() => {
    if (!wrap) return;
    return {
      flexGrow: 1,
      left: 0,
      maxWidth: `${100 / numColumns}%`,
      position: "relative",
      top: 0,
      width: `${100 / (numColumns + 0.5)}%`
    };
  }, [wrap, numColumns]);
  if (wrap) {
    style.alignContent = "flex-start";
    style.alignItems = "flex-start";
    style.flexDirection = "row";
    style.flexWrap = "wrap";
    style.paddingTop = gridTop;
  }
  const gapY = (columnWrapperStyle == null ? void 0 : columnWrapperStyle.rowGap) || (columnWrapperStyle == null ? void 0 : columnWrapperStyle.gap) || 0;
  if (columnWrapperStyle) {
    const gapX = columnWrapperStyle.columnGap || columnWrapperStyle.gap || 0;
    if (horizontal) {
      if (gapY && numColumns > 1) {
        style.marginVertical = -gapY / 2;
      }
      if (gapX) {
        style.marginRight = -gapX;
      }
    } else {
      if (gapX && numColumns > 1) {
        style.marginHorizontal = -gapX;
      }
      if (gapY) {
        style.marginBottom = -gapY;
      }
    }
  }
  const onLayout = React2__namespace.useCallback(() => measureRowsSkippedWhileHidden(ctx), [ctx]);
  const layer = renderRows && /* @__PURE__ */ React2__namespace.createElement(
    ReactNative.Animated.View,
    {
      nativeID: (rows == null ? void 0 : rows.synchronous) && (ReactNative.Platform.OS === "ios" || ReactNative.Platform.OS === "macos") ? "legend-list-sync-row-layer" : void 0,
      onLayout: isFabric ? onLayout : void 0,
      pointerEvents: isVisible ? void 0 : "none",
      style
    },
    /* @__PURE__ */ React2__namespace.createElement(GridCellStyle.Provider, { value: cellStyle }, /* @__PURE__ */ React2__namespace.createElement(ContainerLayoutCoordinator, null, children))
  );
  const ContentExtent = isFabric && !horizontal ? ctx.state.props.contentExtentComponentInternal : void 0;
  if (ContentExtent) {
    const rowsExtent = renderRows ? Math.max(0, (minSize != null ? minSize : 0) - gapY) : 0;
    const footerExtent = footer ? footerSize + (renderRows ? contentRowGap != null ? contentRowGap : 0 : 0) : 0;
    return /* @__PURE__ */ React2__namespace.createElement(
      ContentExtent,
      {
        committedSize: rowsExtent + footerExtent,
        contentAlignItems: ctx.state.props.contentContainerAlignItems,
        contentRowGap,
        footer
      },
      layer
    );
  }
  return layer;
});
var Containers = typedMemo(function Containers2({
  contentRowGap,
  flowColumns,
  footer,
  freshDataTransitionEpoch,
  horizontal,
  recycleItems,
  renderRows = true,
  ItemSeparatorComponent,
  stickyHeaderConfig,
  getRenderedItem: getRenderedItem2
}) {
  var _a;
  const ctx = useStateContext();
  const slots = useArr$(
    flowColumns ? [
      "numContainersPooled",
      ...Array.from(
        { length: peek$(ctx, "numContainersPooled") },
        (_, id) => `containerItemIndex${id}`
      )
    ] : ["numContainersPooled"]
  );
  const numContainersPooled = slots[0];
  const order = flowColumns ? getGridOrder(slots.slice(1), flowColumns) : void 0;
  const containers = [];
  for (let i = 0; renderRows && i < numContainersPooled; i++) {
    const id = (_a = order == null ? void 0 : order[i]) != null ? _a : i;
    containers.push(
      /* @__PURE__ */ React2__namespace.createElement(
        ContainerSlot,
        {
          getRenderedItem: getRenderedItem2,
          horizontal,
          ItemSeparatorComponent,
          id,
          key: id,
          recycleItems,
          stickyHeaderConfig
        }
      )
    );
  }
  return /* @__PURE__ */ React2__namespace.createElement(
    ContainersLayer,
    {
      contentRowGap,
      footer,
      freshDataTransitionEpoch,
      gridStart: order == null ? void 0 : order[0],
      horizontal,
      renderRows
    },
    containers
  );
});
var ListComponentScrollView = ReactNative.Animated.ScrollView;

// src/components/listComponentStyles.ts
function getAutoOtherAxisStyle({
  horizontal,
  needsOtherAxisSize,
  otherAxisSize
}) {
  if (!needsOtherAxisSize || !otherAxisSize || otherAxisSize <= 0) {
    return void 0;
  }
  return horizontal ? { height: otherAxisSize } : { width: otherAxisSize };
}
function ScrollAdjust() {
  var _a;
  const ctx = useStateContext();
  const bias = 1e7;
  const [scrollAdjust, scrollAdjustUserOffset] = useArr$(["scrollAdjust", "scrollAdjustUserOffset"]);
  const scrollOffset = (scrollAdjust || 0) + (scrollAdjustUserOffset || 0);
  const useTranslation = Platform.OS === "ios";
  const layoutOffset = useTranslation ? bias : bias + scrollOffset;
  const horizontal = !!((_a = ctx.state) == null ? void 0 : _a.props.horizontal);
  return /* @__PURE__ */ React2__namespace.createElement(
    ReactNative.View,
    {
      style: {
        height: 0,
        left: horizontal ? layoutOffset : 0,
        position: "absolute",
        top: horizontal ? 0 : layoutOffset,
        transform: useTranslation ? [horizontal ? { translateX: scrollOffset } : { translateY: scrollOffset }] : void 0,
        width: 0
      }
    }
  );
}
var SnapWrapper = React2__namespace.forwardRef(function SnapWrapperInner({ ScrollComponent, ...props }, ref) {
  const [snapToOffsets] = useArr$(["snapToOffsets"]);
  return /* @__PURE__ */ React2__namespace.createElement(ScrollComponent, { ...props, ref, snapToOffsets });
});

// src/core/updateContentMetrics.ts
var SCROLL_ADJUST_EPSILON = 0.1;
function setContentLengthSignal(ctx, signalName, size) {
  const didChange = peek$(ctx, signalName) !== size;
  if (didChange) {
    set$(ctx, signalName, size);
    updateContentMetricsState(ctx);
  }
  return didChange;
}
function shouldAdjustForHeaderSizeChange(ctx, previousHeaderSize, nextHeaderSize) {
  const { didContainersLayout, didFinishInitialScroll, props, scroll, scrollingTo } = ctx.state;
  const sizeDiff = nextHeaderSize - previousHeaderSize;
  const leadingPadding = props.horizontal ? props.stylePaddingLeft : props.stylePaddingTop;
  const previousHeaderEnd = (leadingPadding || 0) + previousHeaderSize;
  return Platform.OS === "web" && props.maintainVisibleContentPosition.size && didContainersLayout && didFinishInitialScroll && !scrollingTo && scroll >= previousHeaderEnd - SCROLL_ADJUST_EPSILON && Math.abs(sizeDiff) > SCROLL_ADJUST_EPSILON;
}
function setHeaderSize(ctx, size) {
  const { state } = ctx;
  const previousHeaderSize = peek$(ctx, "headerSize") || 0;
  const didChange = previousHeaderSize !== size;
  const hasMeasuredOrEstimatedHeaderBaseline = state.didMeasureHeader || previousHeaderSize > SCROLL_ADJUST_EPSILON;
  if (didChange) {
    set$(ctx, "headerSize", size);
    updateContentMetricsState(ctx);
    if (hasMeasuredOrEstimatedHeaderBaseline && shouldAdjustForHeaderSizeChange(ctx, previousHeaderSize, size)) {
      requestAdjust(ctx, size - previousHeaderSize);
    }
  }
  state.didMeasureHeader = true;
  if (didChange) checkThresholds(ctx);
}
function setFooterSize(ctx, size) {
  const didChange = setContentLengthSignal(ctx, "footerSize", size);
  if (didChange) {
    maybeUpdateAnchoredEndSpace(ctx);
    checkThresholds(ctx);
  }
  return didChange;
}
function areInsetsEqual(left, right) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  return ((_a = left == null ? void 0 : left.top) != null ? _a : 0) === ((_b = right == null ? void 0 : right.top) != null ? _b : 0) && ((_c = left == null ? void 0 : left.bottom) != null ? _c : 0) === ((_d = right == null ? void 0 : right.bottom) != null ? _d : 0) && ((_e = left == null ? void 0 : left.left) != null ? _e : 0) === ((_f = right == null ? void 0 : right.left) != null ? _f : 0) && ((_g = left == null ? void 0 : left.right) != null ? _g : 0) === ((_h = right == null ? void 0 : right.right) != null ? _h : 0);
}
function setContentInsetOverride(ctx, inset) {
  const { state } = ctx;
  const previousInset = state.contentInsetOverride;
  const nextInset = inset != null ? inset : void 0;
  const didChange = !areInsetsEqual(previousInset, nextInset);
  state.contentInsetOverride = nextInset;
  if (didChange) {
    if (Platform.OS !== "web" && state.props.anchoredEndSpaceOwner === "list") {
      maybeUpdateAnchoredEndSpace(ctx);
    }
    updateContentMetricsState(ctx);
  }
  return didChange;
}
function useStableRenderComponent(renderComponent, mapProps) {
  const renderComponentRef = useLatestRef(renderComponent);
  const mapPropsRef = useLatestRef(mapProps);
  return React2__namespace.useMemo(
    () => React2__namespace.forwardRef(
      (props, ref) => {
        var _a, _b;
        return (_b = (_a = renderComponentRef.current) == null ? void 0 : _a.call(renderComponentRef, mapPropsRef.current(props, ref))) != null ? _b : null;
      }
    ),
    [mapPropsRef, renderComponentRef]
  );
}
var LayoutView = ({ onLayoutChange, refView, ...rest }) => {
  const localRef = React2.useRef(null);
  const ref = refView != null ? refView : localRef;
  const { onLayout } = useOnLayoutSync({ onLayoutChange, ref });
  return /* @__PURE__ */ React2__namespace.createElement(ReactNative.View, { ...rest, onLayout, ref });
};
var enabled = false;
var subscribers = 0;
var subscription;
var isScreenReaderEnabled = () => enabled;
function subscribeScreenReader() {
  if (subscribers++ === 0) {
    let changed = false;
    const current = ReactNative.AccessibilityInfo.addEventListener("screenReaderChanged", (value) => {
      changed = true;
      enabled = value;
    });
    subscription = current;
    void ReactNative.AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (subscription === current && !changed) enabled = value;
    });
  }
  return () => {
    if (--subscribers === 0) {
      subscription == null ? void 0 : subscription.remove();
      subscription = void 0;
      enabled = false;
    }
  };
}

// src/components/ListComponent.tsx
var AlignItemsAtEndSpacer = typedMemo(function AlignItemsAtEndSpacer2({ horizontal }) {
  const [alignItemsAtEndPadding = 0] = useArr$(["alignItemsAtEndPadding"]);
  if (alignItemsAtEndPadding <= 0) {
    return null;
  }
  return /* @__PURE__ */ React2__namespace.createElement(
    View,
    {
      style: horizontal ? { flexShrink: 0, width: alignItemsAtEndPadding } : { flexShrink: 0, height: alignItemsAtEndPadding }
    },
    null
  );
});
var ListComponent = typedMemo(function ListComponent2({
  autoscrollToTopThreshold,
  canRender,
  flowColumns,
  freshDataTransitionEpoch,
  style,
  contentContainerStyle,
  horizontal,
  initialContentOffset,
  recycleItems,
  ItemSeparatorComponent,
  alignItemsAtEnd: _alignItemsAtEnd,
  onScroll: onScroll2,
  onScrollToTop,
  onLayout,
  ListHeaderComponent,
  ListHeaderComponentStyle,
  ListFooterComponent,
  ListFooterComponentStyle,
  ListEmptyComponent,
  getRenderedItem: getRenderedItem2,
  refScrollView,
  renderScrollComponent,
  onLayoutFooter,
  onInternalScrollBeginDrag,
  onInternalScrollEndDrag,
  onInternalScrollEnd,
  scrollAdjustHandler,
  snapToIndices,
  stickyHeaderConfig,
  stickyHeaderIndices,
  useWindowScroll = false,
  scrollElement,
  ...rest
}) {
  var _a;
  const ctx = useStateContext();
  const maintainVisibleContentPosition = ctx.state.props.maintainVisibleContentPosition;
  const [anchoredEndSpaceSize = 0, otherAxisSize = 0] = useArr$(["anchoredEndSpaceSize", "otherAxisSize"]);
  const shouldRenderAlignItemsAtEndSpacer = ctx.state.props.alignItemsAtEndPaddingEnabled;
  const shouldMaterializeAnchoredEndSpace = !!ctx.state.props.anchoredEndSpace && ctx.state.props.anchoredEndSpaceOwner === "list" && anchoredEndSpaceSize > 0;
  let anchoredEndSpaceStyle;
  if (shouldMaterializeAnchoredEndSpace) {
    const paddingEnd = horizontal ? isHorizontalRTL(ctx.state) ? "Left" : "Right" : "Bottom";
    anchoredEndSpaceStyle = {
      [`padding${paddingEnd}`]: extractPadding({}, contentContainerStyle, paddingEnd) + anchoredEndSpaceSize
    };
  }
  const autoOtherAxisStyle = getAutoOtherAxisStyle({
    horizontal,
    needsOtherAxisSize: ctx.state.needsOtherAxisSize,
    otherAxisSize
  });
  const CustomScrollComponent = useStableRenderComponent(
    renderScrollComponent,
    (props, ref) => ({ ...props, ref })
  );
  const ScrollComponent = renderScrollComponent ? CustomScrollComponent : ListComponentScrollView;
  const SnapOrScroll = snapToIndices ? SnapWrapper : ScrollComponent;
  const updateFooterSize = React2.useCallback(
    (size, afterSizeUpdate) => {
      var _a2;
      const didFooterSizeChange = setFooterSize(ctx, size);
      afterSizeUpdate == null ? void 0 : afterSizeUpdate();
      if (didFooterSizeChange && ((_a2 = ctx.state.props.maintainScrollAtEnd) == null ? void 0 : _a2.onFooterLayout)) {
        doMaintainScrollAtEnd(ctx);
      }
    },
    [ctx]
  );
  React2.useLayoutEffect(() => {
    if (!ListHeaderComponent) {
      setHeaderSize(ctx, 0);
    }
    if (!ListFooterComponent) {
      updateFooterSize(0);
    }
  }, [ListHeaderComponent, ListFooterComponent, ctx, updateFooterSize]);
  const onScrollToTopInternal = React2.useCallback(
    (event) => {
      var _a2, _b;
      interruptUserScroll(ctx);
      const accessibility = ctx.state.accessibilityScrollEvent;
      const alreadyReported = isScreenReaderEnabled() && (accessibility == null ? void 0 : accessibility.time) !== void 0 && !accessibility.blocked && accessibility.direction === -1 && accessibility.scroll <= 1;
      if (accessibility) accessibility.time = void 0;
      if (!alreadyReported) (_b = (_a2 = ctx.state.props).onUserScroll) == null ? void 0 : _b.call(_a2);
      onScrollToTop == null ? void 0 : onScrollToTop(event);
    },
    [ctx, onScrollToTop]
  );
  const { onContentSizeChange } = rest;
  const onContentSizeChangeInternal = React2.useCallback(
    (width, height) => {
      reissueClampedNativeEndScroll(ctx, ctx.state.props.horizontal ? width : height);
      onContentSizeChange == null ? void 0 : onContentSizeChange(width, height);
    },
    [ctx, onContentSizeChange]
  );
  const onLayoutHeader = React2.useCallback(
    (rect) => {
      const size = rect[horizontal ? "width" : "height"];
      setHeaderSize(ctx, size);
    },
    [ctx, horizontal]
  );
  const onLayoutFooterInternal = React2.useCallback(
    (rect, fromLayoutEffect) => {
      const size = rect[horizontal ? "width" : "height"];
      updateFooterSize(size, () => {
        onLayoutFooter == null ? void 0 : onLayoutFooter(rect, fromLayoutEffect);
      });
    },
    [horizontal, onLayoutFooter, updateFooterSize]
  );
  const footer = ListFooterComponent && /* @__PURE__ */ React2__namespace.createElement(LayoutView, { onLayoutChange: onLayoutFooterInternal, style: ListFooterComponentStyle }, getComponent(ListFooterComponent));
  const renderRows = canRender && !ListEmptyComponent;
  const extentFooter = IsNewArchitecture && Platform.OS !== "web" && !horizontal && ctx.state.props.contentExtentComponentInternal ? footer : void 0;
  const rowGap = extentFooter && ((_a = contentContainerStyle.rowGap) != null ? _a : contentContainerStyle.gap);
  return /* @__PURE__ */ React2__namespace.createElement(
    SnapOrScroll,
    {
      ...rest,
      ...Platform.OS === "web" ? ScrollComponent === ListComponentScrollView ? { onInternalScrollEnd, scrollElement, useWindowScroll } : {} : {
        onContentSizeChange: onContentSizeChangeInternal,
        onScrollBeginDrag: onInternalScrollBeginDrag,
        onScrollEndDrag: onInternalScrollEndDrag,
        onScrollToTop: onScrollToTopInternal
      },
      contentContainerStyle: [
        horizontal ? { height: "100%" } : {},
        contentContainerStyle,
        anchoredEndSpaceStyle,
        Platform.OS === "web" ? { boxSizing: "border-box" } : void 0
      ],
      contentOffset: initialContentOffset !== void 0 ? horizontal ? { x: initialContentOffset, y: 0 } : { x: 0, y: initialContentOffset } : void 0,
      horizontal,
      maintainVisibleContentPosition: maintainVisibleContentPosition.size || maintainVisibleContentPosition.data ? Platform.OS !== "web" && autoscrollToTopThreshold !== void 0 ? { autoscrollToTopThreshold, minIndexForVisible: 0 } : { minIndexForVisible: 0 } : void 0,
      onLayout,
      onScroll: onScroll2,
      ref: refScrollView,
      ScrollComponent: snapToIndices ? ScrollComponent : void 0,
      style: autoOtherAxisStyle ? [autoOtherAxisStyle, style] : style
    },
    Platform.OS !== "web" && /* @__PURE__ */ React2__namespace.createElement(ScrollAdjust, null),
    ListHeaderComponent && /* @__PURE__ */ React2__namespace.createElement(LayoutView, { onLayoutChange: onLayoutHeader, style: ListHeaderComponentStyle }, getComponent(ListHeaderComponent)),
    ListEmptyComponent && getComponent(ListEmptyComponent),
    shouldRenderAlignItemsAtEndSpacer && /* @__PURE__ */ React2__namespace.createElement(AlignItemsAtEndSpacer, { horizontal }),
    (Platform.OS === "web" ? !ListEmptyComponent : renderRows || extentFooter) && /* @__PURE__ */ React2__namespace.createElement(
      Containers,
      {
        contentRowGap: typeof rowGap === "number" ? Math.max(0, rowGap) : void 0,
        flowColumns,
        footer: extentFooter,
        freshDataTransitionEpoch,
        getRenderedItem: getRenderedItem2,
        horizontal,
        ItemSeparatorComponent,
        recycleItems,
        renderRows,
        stickyHeaderConfig
      }
    ),
    !extentFooter && footer,
    Platform.OS === "web" && /* @__PURE__ */ React2__namespace.createElement(ScrollAdjust, null),
    ENABLE_DEVMODE
  );
});
var PIN_TIMEOUT_MS = 500;
function SynchronousScroll({
  Controller,
  ctx,
  generation
}) {
  const { state } = ctx;
  const active = React2__namespace.useRef(Controller);
  const onPrepare = React2__namespace.useMemo(() => {
    const refresh = () => {
      var _a;
      state.scrollForNextCalculateItemsInView = void 0;
      (_a = state.triggerCalculateItemsInView) == null ? void 0 : _a.call(state);
    };
    const release = (refreshRows = true) => {
      state.scheduledWork.cancel("scrollPreparation");
      state.scrollPreparation = void 0;
      if (refreshRows) refresh();
    };
    const finish = (offset) => {
      const current = state.scrollPreparation;
      if (!(current == null ? void 0 : current.holdEnd)) return;
      current.holdEnd = false;
      if (offset !== void 0 && offset < current.source - 1) interruptMaintainScrollAtEnd(ctx);
      else if (state.pendingMaintainScrollAtEnd) doMaintainScrollAtEnd(ctx);
    };
    return (offset, currentOffset) => {
      if (active.current !== Controller || state.isUnmounted || state.dataChangeEpoch !== generation) return;
      const current = state.scrollPreparation;
      if (offset === null) {
        if (!current) return;
        finish(currentOffset);
        if (state.scrollPreparation !== current) return;
        if (currentOffset !== void 0) {
          const direction = Math.sign(currentOffset - current.source);
          if ((state.scroll - currentOffset) * direction < -1) {
            current.landing = currentOffset;
            return;
          }
        }
        release();
        return;
      }
      const source = currentOffset != null ? currentOffset : state.scroll;
      const holdEnd = Platform.OS === "macos" && !!state.props.maintainScrollAtEnd && offset < source - 1;
      if (!holdEnd) finish();
      const preparation = { destination: offset, generation, holdEnd, release, source };
      state.scrollPreparation = preparation;
      state.scheduledWork.timeout(
        () => {
          finish();
          if (state.scrollPreparation === preparation) release();
        },
        PIN_TIMEOUT_MS,
        "scrollPreparation"
      );
      refresh();
    };
  }, [Controller, ctx, generation, state]);
  React2__namespace.useLayoutEffect(() => {
    active.current = Controller;
    state.synchronousScrollActive = Platform.OS === "macos";
    return () => {
      const current = state.scrollPreparation;
      if ((current == null ? void 0 : current.generation) === generation) {
        if (state.isUnmounted || state.dataChangeEpoch !== generation) current.release(false);
        else onPrepare(null);
      }
      state.synchronousScrollActive = false;
      active.current = void 0;
    };
  }, [state, generation, Controller, onPrepare]);
  return /* @__PURE__ */ React2__namespace.createElement(Controller, { generation, onPrepare, scrollViewRef: state.refScroller });
}
var WEB_UNBOUNDED_HEIGHT_MIN_DATA_LENGTH = 100;
var WEB_UNBOUNDED_HEIGHT_CONTAINER_RATIO = 0.9;
var WEB_UNBOUNDED_HEIGHT_VIEWPORT_RATIO = 0.9;
function useDevChecksImpl(props) {
  const ctx = useStateContext();
  const {
    anchoredEndSpace,
    childrenMode,
    keyExtractor,
    numColumns,
    renderScrollComponent,
    scrollElement,
    useWindowScroll
  } = props;
  const hasAnchoredEndSpace = !!anchoredEndSpace;
  const shouldWarnAboutIndexKeys = !keyExtractor && !ctx.state.props.dataSource && !ctx.state.isFirst && ctx.state.didDataChange && !childrenMode;
  React2.useEffect(() => {
    var _a;
    return (_a = globalThis.__LEGEND_LIST_DEV_HOOK__) == null ? void 0 : _a.call(globalThis, ctx);
  }, [ctx]);
  React2.useEffect(() => {
    if (hasAnchoredEndSpace && (numColumns != null ? numColumns : 1) > 1) {
      warnDevOnce(
        "anchoredEndSpaceNumColumns",
        "anchoredEndSpace is only supported when numColumns is 1. Using it with multiple columns may produce incorrect anchored spacing."
      );
    }
  }, [hasAnchoredEndSpace, numColumns]);
  React2.useEffect(() => {
    if ((useWindowScroll || scrollElement !== void 0) && renderScrollComponent) {
      warnDevOnce(
        "useWindowScrollRenderScrollComponent",
        "useWindowScroll and scrollElement are not supported when renderScrollComponent is provided."
      );
    }
  }, [renderScrollComponent, scrollElement, useWindowScroll]);
  React2.useEffect(() => {
    if (shouldWarnAboutIndexKeys) {
      warnDevOnce(
        "keyExtractor",
        "Without a keyExtractor, measured sizes stay with their index. Appends keep layout, but inserts, removals, and reorders move content to rows with the wrong size. Pass a keyExtractor that returns a stable unique id."
      );
    }
  }, [shouldWarnAboutIndexKeys]);
  React2.useEffect(() => {
    const state = ctx.state;
    const dataLength = getDataLength(state);
    const usesExternalScroll = state.props.hasExternalScroll;
    if (Platform.OS !== "web" || usesExternalScroll || dataLength < WEB_UNBOUNDED_HEIGHT_MIN_DATA_LENGTH) {
      return;
    }
    const warnIfUnboundedOuterSize = () => {
      const readyToRender = peek$(ctx, "readyToRender");
      const numContainers = peek$(ctx, "numContainers") || 0;
      const totalSize = peek$(ctx, "totalSize") || 0;
      const scrollLength = ctx.state.scrollLength || 0;
      if (!readyToRender || totalSize <= 0 || scrollLength <= 0) {
        return;
      }
      const rendersAlmostEverything = numContainers >= Math.ceil(dataLength * WEB_UNBOUNDED_HEIGHT_CONTAINER_RATIO);
      const viewportMatchesContent = scrollLength >= totalSize * WEB_UNBOUNDED_HEIGHT_VIEWPORT_RATIO;
      if (rendersAlmostEverything && viewportMatchesContent) {
        warnDevOnce(
          "webUnboundedOuterSize",
          "LegendList appears to have an unbounded outer height on web, so virtualization is effectively disabled. Set a bounded height or flex: 1 on the list container, or use useWindowScroll."
        );
      }
    };
    warnIfUnboundedOuterSize();
    const unsubscribe = [
      listen$(ctx, "numContainers", warnIfUnboundedOuterSize),
      listen$(ctx, "readyToRender", warnIfUnboundedOuterSize),
      listen$(ctx, "totalSize", warnIfUnboundedOuterSize)
    ];
    return () => {
      for (const unsub of unsubscribe) {
        unsub();
      }
    };
  }, [ctx]);
}
function useDevChecksNoop(_props) {
}
var useDevChecks = IS_DEV ? useDevChecksImpl : useDevChecksNoop;

// src/core/checkResetContainers.ts
function checkResetContainers(ctx, dataProp, { didColumnsChange = false } = {}) {
  var _a, _b;
  const state = ctx.state;
  const { previousData } = state;
  const { maintainScrollAtEnd } = state.props;
  if (didColumnsChange && (!state.didDataChange || state.layoutDataChangeEpoch !== state.dataChangeEpoch)) {
    clearItemSizeHistory(state);
    clearLayoutStoreKnownSizes(ctx);
    state.scrollForNextCalculateItemsInView = void 0;
  }
  if (state.props.maintainVisibleContentPosition.data) {
    state.userScrollAnchorReset = void 0;
  }
  calculateItemsInView(ctx, { dataChanged: true, doMVCP: true });
  if ((_a = state.pendingEndMeasurements) == null ? void 0 : _a.size) {
    const removedMeasurements = new Set(state.pendingEndMeasurements);
    for (let index = 0; index < dataProp.length && removedMeasurements.size; index++) {
      removedMeasurements.delete(getId(state, index));
    }
    for (const key of removedMeasurements) {
      state.pendingEndMeasurements.delete(key);
    }
  }
  const shouldMaintainScrollAtEnd = shouldMaintainScrollAtEndOnDataChange(state, didColumnsChange);
  if (shouldMaintainScrollAtEnd && !(maintainScrollAtEnd == null ? void 0 : maintainScrollAtEnd.onItemLayout) && previousData && dataProp.length > previousData.length) {
    (_b = state.pendingEndMeasurements) != null ? _b : state.pendingEndMeasurements = /* @__PURE__ */ new Set();
    for (let index = previousData.length; index < dataProp.length; index++) {
      const key = getId(state, index);
      if (!state.sizesKnown.has(key)) state.pendingEndMeasurements.add(key);
    }
  }
  const didMaintainScrollAtEnd = shouldMaintainScrollAtEnd && doMaintainScrollAtEnd(ctx);
  if (!didMaintainScrollAtEnd && !state.pendingMaintainScrollAtEnd) {
    state.pendingEndMeasurements = void 0;
  }
  if (!didMaintainScrollAtEnd) {
    checkThresholds(ctx);
  }
  delete state.previousData;
}

// src/core/checkStructuralDataChange.ts
function getMaterializedIdCacheIndices(idCache) {
  const indices = [];
  for (const key of Object.keys(idCache)) {
    const index = Number(key);
    if (Number.isInteger(index)) {
      indices.push(index);
    }
  }
  return indices;
}
function checkStructuralDataChange(state, dataProp, previousData) {
  var _a;
  state.pendingDataComparison = void 0;
  if (!previousData || !dataProp || dataProp.length !== previousData.length) {
    return true;
  }
  const {
    idCache,
    props: { itemsAreEqual, keyExtractor }
  } = state;
  let byIndex;
  const materializedIndices = getMaterializedIdCacheIndices(idCache);
  if (materializedIndices.length === 0) {
    return true;
  }
  for (const i of materializedIndices) {
    if (i >= dataProp.length) {
      continue;
    }
    if (dataProp[i] === previousData[i]) {
      continue;
    }
    if (!keyExtractor) {
      if (byIndex) {
        state.pendingDataComparison = { byIndex, nextData: dataProp, previousData };
      }
      return true;
    }
    const previousKey = (_a = idCache[i]) != null ? _a : keyExtractor(previousData[i], i);
    const nextKey = keyExtractor(dataProp[i], i);
    if (previousKey !== nextKey) {
      if (byIndex) {
        state.pendingDataComparison = { byIndex, nextData: dataProp, previousData };
      }
      return true;
    }
    if (!itemsAreEqual) {
      if (byIndex) {
        state.pendingDataComparison = { byIndex, nextData: dataProp, previousData };
      }
      return true;
    }
    const isEqual = itemsAreEqual(previousData[i], dataProp[i], i, dataProp);
    byIndex != null ? byIndex : byIndex = [];
    byIndex[i] = isEqual ? 1 : 2;
    if (!isEqual) {
      state.pendingDataComparison = { byIndex, nextData: dataProp, previousData };
      return true;
    }
  }
  return false;
}

// src/core/containerLayoutReady.ts
var CONTAINER_LAYOUT_READY_PREFIX = "containerLayoutReady";
function resetContainerLayoutReady(ctx) {
  for (const signalName of ctx.values.keys()) {
    if (signalName.startsWith(CONTAINER_LAYOUT_READY_PREFIX)) {
      set$(ctx, signalName, void 0);
    }
  }
}

// src/core/DataSourceObserver.ts
function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}
function validateOperation(operation, length) {
  let reason;
  if (operation.type === "splice") {
    if (!isNonNegativeInteger(operation.index) || !isNonNegativeInteger(operation.deleteCount) || !isNonNegativeInteger(operation.insertCount) || operation.index > length || operation.index + operation.deleteCount > length) {
      reason = "splice range is invalid";
    }
  } else if (operation.type === "move") {
    if (!isNonNegativeInteger(operation.from) || !isNonNegativeInteger(operation.to) || !isNonNegativeInteger(operation.count) || operation.from + operation.count > length || operation.to > length - operation.count) {
      reason = "move range is invalid";
    }
  } else if (operation.type === "update") {
    if (!isNonNegativeInteger(operation.index) || !isNonNegativeInteger(operation.count) || operation.index + operation.count > length) {
      reason = "update range is invalid";
    }
  }
  return reason;
}
function validateDataSourceMutationBatch(source, batch, expectedRevision, expectedLength) {
  let reason;
  let nextLength = expectedLength;
  if (batch.previousRevision !== expectedRevision || batch.revision <= batch.previousRevision) {
    reason = "revision sequence is invalid";
  } else if (batch.previousLength !== expectedLength) {
    reason = "previous length does not match the observed source";
  } else if (!isNonNegativeInteger(batch.length)) {
    reason = "next length is invalid";
  } else if (source.getRevision() !== batch.revision || source.getLength() !== batch.length) {
    reason = "batch does not match the readable source state";
  } else {
    const hasReset = batch.operations.some((operation) => operation.type === "reset");
    if (hasReset) {
      if (batch.operations.length !== 1) {
        reason = "reset must be the only operation in a batch";
      } else {
        nextLength = batch.length;
      }
    } else {
      for (const operation of batch.operations) {
        reason = validateOperation(operation, nextLength);
        if (reason) break;
        if (operation.type === "splice") {
          nextLength = nextLength - operation.deleteCount + operation.insertCount;
        }
      }
      if (!reason && nextLength !== batch.length) {
        reason = "operation lengths do not produce the declared next length";
      }
    }
  }
  return reason;
}
var DataSourceObserver = class {
  constructor(source, callbacks, snapshot) {
    this.source = source;
    this.callbacks = callbacks;
    var _a, _b;
    this.length = (_a = snapshot == null ? void 0 : snapshot.length) != null ? _a : source.getLength();
    this.revision = (_b = snapshot == null ? void 0 : snapshot.revision) != null ? _b : source.getRevision();
  }
  start() {
    if (!this.unsubscribe) {
      this.unsubscribe = this.source.subscribe((batch) => {
        const reason = validateDataSourceMutationBatch(this.source, batch, this.revision, this.length);
        this.length = this.source.getLength();
        this.revision = this.source.getRevision();
        if (reason) {
          this.callbacks.onReset({ batch, reason });
        } else {
          this.callbacks.onBatch(batch);
        }
      });
      const currentLength = this.source.getLength();
      const currentRevision = this.source.getRevision();
      if (currentLength !== this.length || currentRevision !== this.revision) {
        const batch = {
          length: currentLength,
          operations: [{ type: "reset" }],
          previousLength: this.length,
          previousRevision: this.revision,
          revision: currentRevision
        };
        this.length = currentLength;
        this.revision = currentRevision;
        this.callbacks.onReset({
          batch,
          reason: "source changed before its subscription became active"
        });
      }
    }
    return () => this.stop();
  }
  stop() {
    const unsubscribe = this.unsubscribe;
    this.unsubscribe = void 0;
    unsubscribe == null ? void 0 : unsubscribe();
  }
};

// src/core/doInitialAllocateContainers.ts
function doInitialAllocateContainers(ctx) {
  const state = ctx.state;
  const {
    scrollLength,
    props: { getFixedItemSize, numColumns, estimatedItemSize }
  } = state;
  const dataLength = getDataLength(state);
  const drawDistance = getEffectiveDrawDistance(ctx);
  const hasContainers = peek$(ctx, "numContainers");
  if (scrollLength > 0 && dataLength > 0 && !hasContainers) {
    let averageItemSize;
    if (getFixedItemSize) {
      averageItemSize = sampleFixedItemSizes(ctx);
      if (!state.props.dataSource) syncLayoutStoreState(ctx);
    } else {
      averageItemSize = estimatedItemSize + ctx.scrollAxisGap;
    }
    if (!(averageItemSize > 0)) {
      averageItemSize = (estimatedItemSize > 0 ? estimatedItemSize : 100) + ctx.scrollAxisGap;
    }
    const numContainers = Math.max(
      1,
      Math.ceil((scrollLength + drawDistance * 2) / averageItemSize * numColumns)
    );
    for (let i = 0; i < numContainers; i++) {
      set$(ctx, `containerPosition${i}`, POSITION_OUT_OF_VIEW);
      set$(ctx, `containerColumn${i}`, -1);
      set$(ctx, `containerSpan${i}`, 1);
    }
    set$(ctx, "numContainers", numContainers);
    set$(
      ctx,
      "numContainersPooled",
      isSparePoolPending(state) ? numContainers : getInitialContainerPoolSize(dataLength, numContainers)
    );
    if (!IsNewArchitecture || state.lastLayout || state.hasEstimatedInitialLayout) {
      if (state.initialScroll && !state.hasEstimatedInitialLayout) {
        requestAnimationFrame(() => {
          calculateItemsInView(ctx, { initialLayout: true });
        });
      } else {
        calculateItemsInView(ctx, {
          ...(state.didDataChange || state.didColumnsChange) && { dataChanged: true },
          initialLayout: true
        });
      }
    }
    return true;
  }
}

// src/core/scrollToIndex.ts
function scrollToIndex(ctx, {
  index,
  key,
  viewOffset = 0,
  animated = true,
  forceScroll,
  isInitialScroll,
  isScrollToEnd,
  clampToContentContainerMinSize,
  viewPosition,
  viewPositionFallback
}) {
  const state = ctx.state;
  const dataLength = getDataLength(state);
  index = clampScrollIndex(index, dataLength);
  const itemSize = getItemSizeAtIndex(ctx, index);
  if (isScrollToEnd ? !!state.props.getFixedItemSize : materializeFixedLayoutStorePrefix(ctx, index)) {
    syncLayoutStoreState(ctx);
  }
  const firstIndexOffset = calculateOffsetForIndex(ctx, index);
  const isLast = index === dataLength - 1;
  if (isLast && viewPosition === void 0) {
    viewPosition = 1;
  }
  state.scrollForNextCalculateItemsInView = void 0;
  scrollTo(ctx, {
    animated,
    clampToContentContainerMinSize,
    forceScroll,
    index,
    isInitialScroll,
    isScrollToEnd,
    itemSize,
    key,
    offset: firstIndexOffset,
    viewOffset,
    viewPosition: viewPosition != null ? viewPosition : 0,
    viewPositionFallback
  });
}
function getWindowSize() {
  const screenSize = ReactNative.Dimensions.get("window");
  return {
    height: screenSize.height,
    width: screenSize.width
  };
}

// src/core/handleLayout.ts
function handleLayout(ctx, layoutParam, setCanRender) {
  const state = ctx.state;
  invalidateHorizontalRTLScrollType(state);
  const { maintainScrollAtEnd, useWindowScroll } = state.props;
  const scrollAxis = state.props.horizontal ? "width" : "height";
  const otherAxis = state.props.horizontal ? "height" : "width";
  let layout = layoutParam;
  if (useWindowScroll) {
    const windowScrollAxisLength = getWindowSize()[scrollAxis];
    layout = windowScrollAxisLength > 0 ? { ...layoutParam, [scrollAxis]: windowScrollAxisLength } : layoutParam;
  }
  const measuredLength = layout[scrollAxis];
  const hadEstimatedInitialLayout = state.hasEstimatedInitialLayout;
  if (hadEstimatedInitialLayout && !(measuredLength > 0)) {
    return;
  }
  const previousLength = state.scrollLength;
  const scrollLength = measuredLength > 0 ? measuredLength : previousLength;
  const otherAxisSize = layout[otherAxis];
  const needsCalculate = !state.lastLayout || scrollLength > state.scrollLength || state.lastLayout.x !== layout.x || state.lastLayout.y !== layout.y;
  state.lastLayout = layout;
  if (hadEstimatedInitialLayout) state.hasEstimatedInitialLayout = false;
  const prevOtherAxisSize = state.otherAxisSize;
  const didChange = scrollLength !== state.scrollLength || otherAxisSize !== prevOtherAxisSize;
  if (didChange || hadEstimatedInitialLayout) {
    state.scrollLength = scrollLength;
    state.otherAxisSize = otherAxisSize;
    updateContentMetricsState(ctx);
    state.lastBatchingAction = Date.now();
    state.scrollForNextCalculateItemsInView = void 0;
    const didAllocate = scrollLength > 0 && doInitialAllocateContainers(ctx);
    if (needsCalculate && (!didAllocate || state.initialScroll)) {
      calculateItemsInView(ctx, {
        didMeasureEstimatedLayout: hadEstimatedInitialLayout,
        doMVCP: true,
        mvcpAdjustmentSource: "layout"
      });
    }
    const scrollTarget = state.scrollingTo;
    if (scrollLength !== previousLength && (scrollTarget == null ? void 0 : scrollTarget.viewPositionFallback) && !scrollTarget.isInitialScroll && scrollTarget.index !== void 0) {
      scrollToIndex(ctx, { ...scrollTarget, forceScroll: true, index: scrollTarget.index });
    }
    if (didChange || otherAxisSize !== prevOtherAxisSize) {
      set$(ctx, "scrollSize", { height: layout.height, width: layout.width });
    }
    if (maintainScrollAtEnd == null ? void 0 : maintainScrollAtEnd.onLayout) {
      doMaintainScrollAtEnd(ctx, { immediate: true });
    }
    checkThresholds(ctx);
    if (state) {
      const crossAxisPadding = state.props.horizontal ? (state.props.stylePaddingTop || 0) + (state.props.stylePaddingBottom || 0) : (state.props.stylePaddingLeft || 0) + (state.props.stylePaddingRight || 0);
      state.needsOtherAxisSize = otherAxisSize - crossAxisPadding < 10;
    }
    if (IS_DEV && measuredLength === 0) {
      warnDevOnce(
        "height0",
        `List ${state.props.horizontal ? "width" : "height"} is 0. You may need to set a style or \`flex: \` for the list, because children are absolutely positioned.`
      );
    }
  }
  setCanRender(true);
}

// src/core/itemSizeCache.ts
var MAX_CACHED_ITEM_SIZES = 1e3;
var itemSizesByOwner = /* @__PURE__ */ new WeakMap();
var itemSizesByContext = /* @__PURE__ */ new WeakMap();
function getInputs(ctx) {
  const { props } = ctx.state;
  return [
    props.dataKey,
    props.dataVersion,
    props.horizontal,
    props.numColumns,
    props.renderItem,
    props.getItemType,
    props.overrideItemLayout,
    peek$(ctx, "extraData"),
    ctx.scrollAxisGap,
    props.stylePaddingTop,
    props.stylePaddingBottom,
    props.stylePaddingLeft,
    props.stylePaddingRight
  ];
}
function restoreItemSizeEstimates(ctx, crossAxisSize, owner) {
  var _a;
  if (owner === void 0 || ctx.state.props.numColumns > 1) return;
  const cached = (_a = itemSizesByOwner.get(owner)) != null ? _a : itemSizesByOwner.get(ctx.state.props.data);
  if (!cached) return;
  itemSizesByContext.set(ctx, cached);
  itemSizesByOwner.set(ctx.state.props.data, cached);
  if (crossAxisSize === void 0) return;
  const inputs = getInputs(ctx);
  const { state } = ctx;
  for (const [key, entry] of cached) {
    if (!state.sizesKnown.has(key) && entry.crossAxisSize === crossAxisSize && state.props.data[entry.index] === entry.item && entry.isLast === (entry.index === state.props.data.length - 1) && getId(state, entry.index) === key && inputs.every((input, i) => Object.is(input, entry.inputs[i]))) {
      state.sizes.set(key, entry.size);
    }
  }
}
function clearItemSizeEstimates(ctx) {
  var _a, _b;
  (_b = (_a = itemSizesByContext.get(ctx)) != null ? _a : itemSizesByOwner.get(ctx.state.props.data)) == null ? void 0 : _b.clear();
}
function saveItemSizeEstimates(ctx, owner) {
  var _a, _b, _c;
  const { state } = ctx;
  if (owner === void 0 || state.props.numColumns > 1 || !state.sizesKnown.size) return;
  let cached = (_a = itemSizesByOwner.get(owner)) != null ? _a : itemSizesByOwner.get(state.props.data);
  if (!cached) {
    cached = /* @__PURE__ */ new Map();
  }
  itemSizesByOwner.set(owner, cached);
  itemSizesByOwner.set(state.props.data, cached);
  itemSizesByContext.set(ctx, cached);
  const crossAxisSize = (_b = state.lastLayout) == null ? void 0 : _b[state.props.horizontal ? "height" : "width"];
  const inputs = getInputs(ctx);
  for (const [key, size] of state.sizesKnown) {
    const index = state.indexByKey.get(key);
    if (index !== void 0 && !((_c = state.fixedItemSizeKeys) == null ? void 0 : _c.has(key))) {
      cached.delete(key);
      cached.set(key, {
        crossAxisSize,
        index,
        inputs,
        isLast: index === state.props.data.length - 1,
        item: state.props.data[index],
        size
      });
    }
  }
  while (cached.size > MAX_CACHED_ITEM_SIZES) cached.delete(cached.keys().next().value);
}

// src/core/onScroll.ts
function trackInitialScrollNativeProgress(state, newScroll) {
  const initialNativeScrollWatchdog = initialScrollWatchdog.get(state);
  const didInitialScrollReachTarget = !!initialNativeScrollWatchdog && initialScrollWatchdog.didReachTarget(newScroll, initialNativeScrollWatchdog);
  if (didInitialScrollReachTarget) {
    initialScrollWatchdog.clear(state);
    return;
  }
  if (initialNativeScrollWatchdog) {
    state.hasScrolled = false;
  }
}
function shouldDeferPublicOnScroll(state) {
  return Platform.OS === "web" && !!state.initialScroll && state.initialScroll.kind !== "offset" && !state.didFinishInitialScroll;
}
function cloneScrollEvent(event) {
  return {
    ...event,
    nativeEvent: {
      ...event.nativeEvent
    }
  };
}
function isSupersededScroll(ctx, target, offset) {
  var _a, _b, _c, _d;
  const prior = (_a = ctx.state.scrollRequest) == null ? void 0 : _a.supersededOffsets;
  const min = (_c = prior == null ? void 0 : prior.min) != null ? _c : (_b = target.sourceViewport) == null ? void 0 : _b.offset;
  if (min === void 0 || offset < min - 1 || offset > ((_d = prior == null ? void 0 : prior.max) != null ? _d : min) + 1) return false;
  const { nativeScrollGeometry: geometry, scrollPending } = ctx.state;
  const end = geometry ? Math.max(0, geometry.content - geometry.length) : Infinity;
  return Math.abs(offset - scrollPending) > 1 && Math.abs(offset - Math.min(getCurrentTargetOffset(ctx, target), end)) > 1;
}
function onScroll(ctx, event, notify = true) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x;
  const state = ctx.state;
  const { scrollProcessingEnabled } = state;
  if (scrollProcessingEnabled === false) {
    return;
  }
  if (((_b = (_a = event.nativeEvent) == null ? void 0 : _a.contentSize) == null ? void 0 : _b.height) === 0 && ((_c = event.nativeEvent.contentSize) == null ? void 0 : _c.width) === 0) {
    return;
  }
  const contentInset = (_d = event.nativeEvent) == null ? void 0 : _d.contentInset;
  const insetChanged = !!contentInset && !areInsetsEqual(state.nativeContentInset, contentInset);
  if (insetChanged) {
    state.nativeContentInset = contentInset;
    if (Platform.OS !== "web" && state.props.anchoredEndSpaceOwner === "list") {
      maybeUpdateAnchoredEndSpace(ctx);
    }
  }
  const nativeOffset = event.nativeEvent.contentOffset[state.props.horizontal ? "x" : "y"];
  const newScroll = state.props.horizontal ? toLogicalHorizontalOffset(state, nativeOffset, (_e = event.nativeEvent.contentSize) == null ? void 0 : _e.width) : nativeOffset;
  const isFinishedEndInitialScroll = state.didFinishInitialScroll && ((_f = state.initialScrollAnchor) == null ? void 0 : _f.viewPosition) === 1 && state.scroll > state.scrollLength;
  const shouldIgnoreNegativeInsetChange = Platform.OS !== "web" && insetChanged && newScroll < 0 && isFinishedEndInitialScroll;
  if (shouldIgnoreNegativeInsetChange) {
    return;
  }
  let nativeGeometryChanged = insetChanged;
  const nativeScreenReaderEnabled = Platform.OS !== "web" && isScreenReaderEnabled();
  if (Platform.OS !== "web") {
    const axis = state.props.horizontal ? "width" : "height";
    const content = (_g = event.nativeEvent.contentSize) == null ? void 0 : _g[axis];
    const length = (_h = event.nativeEvent.layoutMeasurement) == null ? void 0 : _h[axis];
    if (content !== void 0 && length !== void 0) {
      const previousGeometry = state.nativeScrollGeometry;
      if (!previousGeometry || content !== previousGeometry.content || length !== previousGeometry.length) {
        nativeGeometryChanged || (nativeGeometryChanged = !!previousGeometry);
        state.nativeScrollGeometry = { content, length };
      }
      if (nativeScreenReaderEnabled) {
        const adjust = state.scrollAdjustHandler.getAdjust();
        const previous = state.accessibilityScrollEvent;
        const time = Date.now();
        const blocked = !!(state.scrollingTo || state.scrollRequest || state.maintainingScrollAtEnd || state.pendingMaintainScrollAtEnd || ((_i = state.pendingEndMeasurements) == null ? void 0 : _i.size) || hasActiveInitialScroll(state) || state.scheduledWork.has("appScrollRearm") || state.isDragging || state.isMomentumScrolling || state.userScrollContentSize !== void 0 || state.pendingNativeMVCPAdjust || peek$(ctx, "scrollAdjustPending") || state.ignoreScrollFromMVCP || insetChanged);
        const direction = previous ? Math.sign(newScroll - previous.scroll) : 0;
        const accepted = previous && !blocked && !previous.blocked && content === previous.content && length === previous.length && adjust === previous.adjust && Math.abs(newScroll - previous.scroll) > 1;
        if (accepted) {
          if (direction < 0) interruptUserScroll(ctx);
          if (previous.time === void 0 || time - previous.time > 250 || direction !== previous.direction) {
            (_k = (_j = state.props).onUserScroll) == null ? void 0 : _k.call(_j);
          }
        }
        state.accessibilityScrollEvent = {
          adjust,
          blocked,
          content,
          direction: accepted ? direction : (_l = previous == null ? void 0 : previous.direction) != null ? _l : 0,
          length,
          scroll: newScroll,
          time: accepted ? time : previous == null ? void 0 : previous.time
        };
      }
    }
  }
  if (!nativeScreenReaderEnabled && state.accessibilityScrollEvent) {
    state.accessibilityScrollEvent = void 0;
  }
  const target = state.scrollingTo ;
  const superseded = target && !target.animated && (((_m = target.sourceViewport) == null ? void 0 : _m.awaitingCommit) || !nativeGeometryChanged && !nativeScreenReaderEnabled && !state.isDragging && isSupersededScroll(ctx, target, newScroll));
  const previousNativeScroll = state.lastNativeScroll;
  if (superseded && !target.sourceViewport) {
    target.rejectedNativeOffset = nativeOffset;
  } else {
    if (target == null ? void 0 : target.endRetry) target.endRetry = void 0;
    state.lastNativeScroll = newScroll;
    state.lastNativeScrollTime = Date.now();
    if (state.scheduledWork.has("appScrollRearm")) armAppScrollRearm(ctx);
    if (notify) (_n = ctx.onStickyScroll) == null ? void 0 : _n.call(ctx, nativeOffset);
  }
  if (superseded) {
    const source = target.sourceViewport;
    if ((source == null ? void 0 : source.origin) && source.origin.offset !== newScroll) {
      const previousHeader = source.origin.stickyIndex;
      source.origin.offset = newScroll;
      state.scrollForNextCalculateItemsInView = void 0;
      (_o = state.triggerCalculateItemsInView) == null ? void 0 : _o.call(state);
      const jump = source.jump;
      if (jump && (previousHeader !== jump.index || source.origin.stickyIndex !== jump.index)) {
        (_p = ctx.syncStickyOffset) == null ? void 0 : _p.call(ctx, nativeOffset);
      }
    }
    if (notify) (_r = (_q = state.props).onScroll) == null ? void 0 : _r.call(_q, event);
    return;
  }
  if (!state.props.hasExternalScroll && state.scrollingTo && !state.scrollingTo.animated && state.scrollingTo.offset >= newScroll) {
    const maxOffset = clampScrollOffset(ctx, newScroll, state.scrollingTo);
    if (newScroll !== maxOffset && Math.abs(newScroll - maxOffset) > 1) {
      if (state.scrollingTo.isInitialScroll || Math.abs(state.scroll - maxOffset) > 1) {
        scrollTo(ctx, {
          forceScroll: true,
          isInitialScroll: true,
          noScrollingTo: true,
          offset: maxOffset
        });
      }
      return;
    }
  }
  const didInteract = newScroll !== state.scroll && state.didFinishInitialScroll && !state.scrollingTo && !state.ignoreScrollFromMVCP;
  state.scrollPending = newScroll;
  const preparation = state.scrollPreparation ;
  if ((preparation == null ? void 0 : preparation.landing) !== void 0 && (newScroll - preparation.landing) * Math.sign(preparation.landing - preparation.source) >= -1) {
    preparation.release(false);
    state.scrollForNextCalculateItemsInView = void 0;
  }
  if (target == null ? void 0 : target.sourceViewport) {
    target.sourceViewport = void 0;
    (_s = ctx.syncStickyOffset) == null ? void 0 : _s.call(ctx, nativeOffset);
  }
  state.scrollInputRange = { endBuffered: state.endBuffered, startBuffered: state.startBuffered };
  updateScroll(ctx, newScroll, insetChanged, {
    fromNativeScrollEvent: true,
    nativeGeometryChanged,
    previousNativeScroll
  });
  if (didInteract) recordViewabilityInteraction(ctx);
  state.scrollInputRange = void 0;
  trackInitialScrollNativeProgress(state, newScroll);
  clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, newScroll, nativeGeometryChanged);
  if (state.scrollingTo) {
    checkFinishedScroll(ctx);
  }
  const motion = target == null ? void 0 : target.androidMotion;
  if (notify && (motion == null ? void 0 : motion.from) !== void 0 && state.scrollingTo === target && (state.props.onMomentumScrollBegin || state.props.onMomentumScrollEnd || state.props.onProgrammaticMomentumInternal) && (motion.event || Math.abs(newScroll - motion.from) > 0.5)) {
    const first = !motion.event;
    (_t = event.persist) == null ? void 0 : _t.call(event);
    motion.event = event;
    if (first) {
      (_v = (_u = state.props).onProgrammaticMomentumInternal) == null ? void 0 : _v.call(_u, "onMomentumScrollBegin", event.nativeEvent);
      (_x = (_w = state.props).onMomentumScrollBegin) == null ? void 0 : _x.call(_w, event);
    }
  }
  if (notify && state.props.onScroll) {
    if (shouldDeferPublicOnScroll(state)) {
      state.deferredPublicOnScrollEvent = cloneScrollEvent(event);
    } else {
      state.props.onScroll(event);
    }
  }
}

// src/core/ScheduledWork.ts
var ScheduledWork = class {
  constructor() {
    this.work = /* @__PURE__ */ new Map();
  }
  microtask(callback, key) {
    const pendingWork = this.work.get(key);
    if (pendingWork == null ? void 0 : pendingWork.callback) {
      pendingWork.callback = callback;
    } else {
      this.cancel(key);
      const work = { callback, cancel: () => {
      } };
      this.work.set(key, work);
      queueMicrotask(() => {
        var _a;
        if (this.work.get(key) === work) {
          this.work.delete(key);
          (_a = work.callback) == null ? void 0 : _a.call(work);
        }
      });
    }
  }
  timeout(callback, delay, key) {
    if (key) {
      this.cancel(key);
    }
    const work = { callback, cancel: () => clearTimeout(handle) };
    const handle = setTimeout(() => {
      const workKey = key != null ? key : handle;
      if (this.work.get(workKey) === work) {
        this.work.delete(workKey);
        callback();
      }
    }, delay);
    this.work.set(key != null ? key : handle, work);
  }
  frame(callback, key) {
    this.cancel(key);
    const work = { callback, cancel: () => cancelAnimationFrame(handle) };
    this.work.set(key, work);
    const handle = requestAnimationFrame(() => {
      if (this.work.get(key) === work) {
        this.work.delete(key);
        callback();
      }
    });
  }
  register(key, cancel) {
    this.cancel(key);
    this.work.set(key, { cancel });
  }
  cancel(key) {
    const work = this.work.get(key);
    if (work) {
      this.work.delete(key);
      work.cancel();
    }
  }
  /** Runs pending work now instead of when it was scheduled. */
  flush(key) {
    var _a;
    const callback = (_a = this.work.get(key)) == null ? void 0 : _a.callback;
    this.cancel(key);
    callback == null ? void 0 : callback();
  }
  has(key) {
    return this.work.has(key);
  }
  dispose() {
    for (const work of this.work.values()) {
      work.cancel();
    }
    this.work.clear();
  }
};

// src/core/ScrollAdjustHandler.ts
function doesPlatformAdjustBreakScroll() {
  return PlatformAdjustBreaksScroll || Platform.OS === "macos";
}
var ScrollAdjustHandler = class {
  constructor(ctx) {
    this.appliedAdjust = 0;
    this.pendingAdjust = 0;
    this.supersededAdjust = 0;
    this.ctx = ctx;
  }
  isRelativeWebAdjust(signal) {
    return signal === this.webAdjustSignal;
  }
  getWebAdjustRemainder(observed) {
    var _a;
    return ((_a = this.webAdjustment) == null ? void 0 : _a.observed) === observed ? this.webAdjustment.expected - observed : 0;
  }
  recordWebAdjust(expected, observed) {
    this.webAdjustment = { expected: Math.abs(expected - observed) < 1 ? expected : observed, observed };
  }
  requestAdjust(add) {
    const scrollingTo = this.ctx.state.scrollingTo;
    const shouldDeferAdjust = doesPlatformAdjustBreakScroll() && !!scrollingTo && !scrollingTo.isInitialScroll && (scrollingTo.animated || Platform.OS === "macos");
    if (shouldDeferAdjust) {
      this.pendingAdjust += add;
      set$(this.ctx, "scrollAdjustPending", this.pendingAdjust);
    } else {
      this.appliedAdjust += add;
      if (Platform.OS === "web") this.webAdjustSignal = this.appliedAdjust;
      set$(this.ctx, "scrollAdjust", this.appliedAdjust);
    }
    if (this.ctx.state.scrollingTo) {
      checkFinishedScroll(this.ctx);
    }
  }
  getAdjust() {
    return this.appliedAdjust;
  }
  /** Pending adjust the active animation's destination did not already account for. */
  getUnsupersededPendingAdjust() {
    return this.pendingAdjust - this.supersededAdjust;
  }
  /** Keeps the pending adjust of a superseded animation out of its replacement's offset target. */
  supersedePendingAdjust() {
    this.supersededAdjust = this.pendingAdjust;
  }
  commitPendingAdjust(scrollTarget) {
    if (doesPlatformAdjustBreakScroll()) {
      const state = this.ctx.state;
      const pending = this.pendingAdjust;
      const superseded = scrollTarget ? this.supersededAdjust : 0;
      this.pendingAdjust = 0;
      this.supersededAdjust = 0;
      if (pending !== 0) {
        const targetScroll = (scrollTarget == null ? void 0 : scrollTarget.index) !== void 0 ? getCurrentTargetOffset(this.ctx, scrollTarget) : clampScrollOffset(this.ctx, state.scroll + pending - superseded, {
          clampToContentContainerMinSize: !scrollTarget || scrollTarget.clampToContentContainerMinSize
        });
        const adjustment = targetScroll - state.scrollPending;
        if (Math.abs(adjustment) > 0.1 || Math.abs(pending) > 0.1) {
          this.appliedAdjust += adjustment;
          state.scroll = targetScroll;
          state.scrollForNextCalculateItemsInView = void 0;
          this.webAdjustSignal = void 0;
          set$(this.ctx, "scrollAdjust", this.appliedAdjust);
        }
        set$(this.ctx, "scrollAdjustPending", 0);
        calculateItemsInView(this.ctx);
      }
    }
  }
};

// src/core/scrollToEnd.ts
function scrollToEnd(ctx, options) {
  const index = getDataLength(ctx.state) - 1;
  if (index < 0) return false;
  scrollToIndex(ctx, {
    ...options,
    clampToContentContainerMinSize: true,
    index,
    isScrollToEnd: true,
    viewPosition: 1
  });
  return true;
}

// src/core/updateContentInsetEndAdjustment.ts
function updateContentInsetEndAdjustment(ctx, previousContentInsetEndAdjustment) {
  const state = ctx.state;
  const previousContentInsetEnd = getContentInsetEnd(ctx, previousContentInsetEndAdjustment);
  const nextContentInsetEnd = getContentInsetEnd(ctx);
  const insetDiff = nextContentInsetEnd - previousContentInsetEnd;
  if (insetDiff !== 0) {
    const wasWithinEndThreshold = !!peek$(ctx, "isWithinMaintainScrollAtEndThreshold");
    updateScroll(ctx, state.scroll, true, { markHasScrolled: false });
    const didRetargetInitialScroll = retargetActiveInitialScrollAtEnd(ctx);
    if (!didRetargetInitialScroll && wasWithinEndThreshold && (Platform.OS !== "web" || insetDiff > 0)) {
      requestAdjust(ctx, insetDiff);
    }
  }
}

// src/core/userMomentum.ts
function armUserScrollSettle(ctx) {
  ctx.state.scheduledWork.timeout(
    () => {
      var _a;
      const state = ctx.state;
      const quiet = state.isMomentumScrolling ? USER_MOMENTUM_STALL_TIMEOUT_MS : USER_MOMENTUM_WAIT_TIMEOUT_MS;
      if (Date.now() - ((_a = state.lastNativeScrollTime) != null ? _a : 0) < quiet) armUserScrollSettle(ctx);
      else settleUserScroll(ctx);
    },
    USER_MOMENTUM_WAIT_TIMEOUT_MS,
    "endFollowRearm"
  );
}
function settleUserScroll(ctx) {
  var _a;
  const state = ctx.state;
  if (state.isDragging) return;
  state.scheduledWork.cancel("endFollowRearm");
  state.isMomentumScrolling = false;
  syncScrollActive(ctx);
  const baseline = state.userScrollContentSize;
  state.userScrollContentSize = void 0;
  if (baseline === void 0) {
    rearmEndFollowIfSettled(ctx);
    return;
  }
  if (state.scrollingTo || state.scrollRequest || state.scheduledWork.has("appScrollRearm")) return;
  const contentSize = getContentSize(ctx);
  const distance = Math.max(0, contentSize - state.scroll - state.scrollLength);
  const credit = Math.max(0, contentSize - baseline);
  set$(
    ctx,
    "isWithinMaintainScrollAtEndThreshold",
    distance - credit <= Math.max(EDGE_POSITION_EPSILON, ((_a = state.props.maintainScrollAtEndThreshold) != null ? _a : 0) * state.scrollLength)
  );
  state.endFollowInterrupted = true;
  set$(ctx, "isFollowingEnd", false);
  rearmEndFollowIfSettled(ctx);
  if (peek$(ctx, "isFollowingEnd") && credit > 0 && distance > EDGE_POSITION_EPSILON) doMaintainScrollAtEnd(ctx);
}
function useWrapIfItem(fn) {
  return React2.useMemo(
    () => fn ? (arg1, arg2, arg3) => arg1 !== void 0 && arg2 !== void 0 ? fn(arg1, arg2, arg3) : void 0 : void 0,
    [fn]
  );
}
var useCombinedRef = (...refs) => {
  const callback = React2.useCallback((element) => {
    for (const ref of refs) {
      if (!ref) {
        continue;
      }
      if (isFunction(ref)) {
        ref(element);
      } else {
        ref.current = element;
      }
    }
  }, refs);
  return callback;
};
function useInit(cb) {
  React2.useState(() => cb());
}
var StyleSheet = ReactNative.StyleSheet;
var nativeAnimated = ReactNative.Animated;
function useStickyScrollHandler(stickyHeaderIndices, horizontal, ctx, onScroll2, refScrollView, customScrollView = false) {
  const viewRef = React2.useRef(null);
  const attachmentRef = React2.useRef(void 0);
  const targetRef = React2.useRef(void 0);
  const generationRef = React2.useRef(0);
  const isNativeSticky = stickyHeaderIndices == null ? void 0 : stickyHeaderIndices.some((index) => index >= 0 && index < getDataLength(ctx.state));
  const detach = React2.useCallback(() => {
    var _a;
    generationRef.current++;
    (_a = attachmentRef.current) == null ? void 0 : _a.detach();
    attachmentRef.current = void 0;
    targetRef.current = void 0;
  }, []);
  const attachRef = useLatestRef((target) => {
    var _a;
    detach();
    const nativeTarget = isNativeSticky ? target != null ? target : (_a = viewRef.current) == null ? void 0 : _a.getScrollableNode() : void 0;
    if (nativeTarget != null) {
      attachmentRef.current = nativeAnimated.attachNativeEvent(nativeTarget, "onScroll", [
        {
          nativeEvent: {
            contentOffset: { [horizontal ? "x" : "y"]: ctx.animatedScrollY }
          }
        }
      ]);
      targetRef.current = nativeTarget;
    }
  });
  const onRef = React2.useCallback(
    (view) => {
      detach();
      viewRef.current = view;
      if (view) {
        const generation = generationRef.current;
        queueMicrotask(() => {
          if (generation === generationRef.current) {
            attachRef.current();
          }
        });
      }
    },
    [attachRef, detach]
  );
  const ref = useCombinedRef(onRef, refScrollView);
  React2.useLayoutEffect(() => {
    attachRef.current();
    return detach;
  });
  const driver = React2.useMemo(() => {
    var _a;
    const state = ctx.state;
    const { lastNativeScroll } = state;
    if (!isNativeSticky || lastNativeScroll === void 0) return ctx.animatedScrollY;
    return createAnimatedValue(
      horizontal ? toNativeHorizontalOffset(state, lastNativeScroll, (_a = state.nativeScrollGeometry) == null ? void 0 : _a.content) : lastNativeScroll
    );
  }, [ctx, horizontal, isNativeSticky]);
  ctx.animatedScrollY = driver;
  React2.useEffect(() => {
    if (!isNativeSticky) return;
    const { scheduledWork } = ctx.state;
    const value = ctx.animatedScrollY;
    let pendingOffset;
    ctx.onStickyScroll = (offset) => {
      var _a;
      pendingOffset = offset;
      const target = (_a = viewRef.current) == null ? void 0 : _a.getScrollableNode();
      if (target != null && target !== targetRef.current) {
        attachRef.current(target);
        value.setValue(offset);
      }
    };
    const settle = (offset = pendingOffset) => {
      var _a;
      if (offset === void 0) return;
      pendingOffset = void 0;
      if (value.__onAnimatedValueUpdateReceived) value.__onAnimatedValueUpdateReceived(offset);
      else value.setValue(offset);
      set$(ctx, "stickySettle", ((_a = peek$(ctx, "stickySettle")) != null ? _a : 0) + 1);
    };
    if (value.__onAnimatedValueUpdateReceived) ctx.syncStickyOffset = settle;
    const unlisten = listen$(ctx, "isScrollActive", (active) => {
      if (active) scheduledWork.cancel("stickySettle");
      else scheduledWork.timeout(settle, USER_MOMENTUM_WAIT_TIMEOUT_MS, "stickySettle");
    });
    return () => {
      ctx.syncStickyOffset = void 0;
      unlisten();
      scheduledWork.cancel("stickySettle");
      ctx.onStickyScroll = void 0;
    };
  }, [attachRef, ctx, horizontal, isNativeSticky]);
  const scrollViewProps = React2.useMemo(() => {
    if (ReactNative.Platform.OS !== "android" || !isNativeSticky || customScrollView) return;
    const offset = driver;
    return { fadingEdgeLength: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 0] }) };
  }, [customScrollView, driver, isNativeSticky]);
  return { ...scrollViewProps, onScroll: onScroll2, refScrollView: ref };
}

// src/utils/createColumnWrapperStyle.ts
function createColumnWrapperStyle(contentContainerStyle) {
  const { gap, columnGap, rowGap } = contentContainerStyle;
  if (gap || columnGap || rowGap) {
    contentContainerStyle.gap = void 0;
    contentContainerStyle.columnGap = void 0;
    contentContainerStyle.rowGap = void 0;
    return {
      columnGap,
      gap,
      rowGap
    };
  }
}

// src/utils/createImperativeHandle.ts
var DEFAULT_AVERAGE_ITEM_SIZE_TYPE = "default";
function getAverageItemSizes(state) {
  const averageItemSizes = {};
  for (const itemType in state.averageSizes) {
    const averageSize = state.averageSizes[itemType];
    if (averageSize) {
      averageItemSizes[itemType || DEFAULT_AVERAGE_ITEM_SIZE_TYPE] = {
        average: averageSize.avg,
        count: averageSize.num
      };
    }
  }
  return averageItemSizes;
}
function createImperativeHandle(ctx, scheduleImperativeScrollCommit) {
  const state = ctx.state;
  const scrollRequestTracker = getScrollRequestTracker(ctx);
  const IMPERATIVE_SCROLL_SETTLE_MAX_WAIT_MS = 800;
  const IMPERATIVE_SCROLL_SETTLE_STABLE_FRAMES = 2;
  const isSettlingAfterDataChange = () => !!state.didDataChange || !!state.didColumnsChange || state.scheduledWork.has("mvcpRecalculate") || state.ignoreScrollFromMVCP !== void 0;
  const findItemIndex = (item) => {
    const data = getIndexedData(state);
    for (let index = 0; index < data.getLength(); index++) {
      if (data.getItem(index) === item) return index;
    }
    return -1;
  };
  const isScrollToIndexReady = (targetIndex, allowEmpty = false) => {
    var _a;
    const props = state.props;
    const dataLength = getDataLength(state);
    const anchorIndex = (_a = props.anchoredEndSpace) == null ? void 0 : _a.anchorIndex;
    if (targetIndex < 0) {
      return allowEmpty;
    }
    if (targetIndex >= dataLength) {
      return false;
    }
    if (anchorIndex === void 0 || anchorIndex < 0 || anchorIndex >= dataLength || targetIndex < anchorIndex) {
      return true;
    }
    return areKnownOrFixedItemSizesAvailable(ctx, anchorIndex, dataLength - 1);
  };
  const runScrollRequest = (request, run, isReady) => {
    if (state.scrollRequest !== request) return;
    const runNow = () => scrollRequestTracker.runNow(request, run);
    if (!isSettlingAfterDataChange() && isReady()) {
      runNow();
      return;
    }
    const startedAt = Date.now();
    let stableFrames = 0;
    const check = () => {
      if (state.scrollRequest !== request) {
        return;
      }
      if (isSettlingAfterDataChange() || !isReady()) {
        stableFrames = 0;
      } else {
        stableFrames += 1;
      }
      const timedOut = Date.now() - startedAt >= IMPERATIVE_SCROLL_SETTLE_MAX_WAIT_MS;
      if (stableFrames >= IMPERATIVE_SCROLL_SETTLE_STABLE_FRAMES || timedOut) {
        runNow();
        return;
      }
      if (state.scrollRequest === request) state.scheduledWork.frame(check, "imperativeScrollReady");
    };
    if (state.scrollRequest === request) state.scheduledWork.frame(check, "imperativeScrollReady");
  };
  const runScrollWithPromise = (run, isReady = () => true) => new Promise((resolve) => {
    if (state.isUnmounted) {
      resolve();
      return;
    }
    const request = scrollRequestTracker.start(resolve);
    if (request !== state.scrollRequest) return;
    supersedeInitialScroll(ctx);
    runScrollRequest(request, run, isReady);
  });
  state.runPendingScrollToEnd = () => {
    const request = state.scrollRequest;
    if (!(request == null ? void 0 : request.end)) return;
    const options = request.end;
    request.end = void 0;
    runScrollRequest(
      request,
      () => getDataLength(state) === 0 ? "unreachable" : scrollToEnd(ctx, options),
      () => isScrollToIndexReady(getDataLength(state) - 1, true)
    );
  };
  const scrollIndexIntoView = (options) => {
    var _a, _b, _c, _d, _e, _f, _g;
    const { index, itemOffset, itemLength, viewportMargin, ...rest } = options;
    if (index < 0 || index >= getDataLength(state)) return "unreachable";
    const hasRegion = itemOffset !== void 0 || itemLength !== void 0;
    const observed = getObservedScrollOffset(ctx);
    const position = calculateOffsetForIndex(ctx, index) + getStartOffsetAdjustment(ctx) + (itemOffset != null ? itemOffset : 0);
    const size = hasRegion ? itemLength != null ? itemLength : 0 : ((_a = getLayoutSize(ctx, index)) != null ? _a : 0) - ctx.scrollAxisGap;
    const insetTop = getContentInsetTop(ctx);
    const viewportLength = state.scrollLength - insetTop - getContentInsetEnd(ctx);
    const viewportStart = observed + insetTop + ((_b = viewportMargin == null ? void 0 : viewportMargin.start) != null ? _b : 0);
    const viewportEnd = observed + insetTop + viewportLength - ((_c = viewportMargin == null ? void 0 : viewportMargin.end) != null ? _c : 0);
    if (!hasRegion && position <= viewportStart && position + size >= viewportEnd) return false;
    const above = position < viewportStart;
    const below = position + size > viewportEnd;
    if (above || below) {
      const alignStart = above || size > viewportEnd - viewportStart;
      scrollToIndex(ctx, {
        ...rest,
        index,
        viewOffset: hasRegion ? (alignStart ? (_d = viewportMargin == null ? void 0 : viewportMargin.start) != null ? _d : 0 : viewportLength - ((_e = viewportMargin == null ? void 0 : viewportMargin.end) != null ? _e : 0) - size) - (itemOffset != null ? itemOffset : 0) : alignStart ? (_f = viewportMargin == null ? void 0 : viewportMargin.start) != null ? _f : 0 : -((_g = viewportMargin == null ? void 0 : viewportMargin.end) != null ? _g : 0),
        viewPosition: hasRegion || alignStart ? 0 : 1,
        viewPositionFallback: "start"
      });
      return true;
    }
    return false;
  };
  const refScroller = state.refScroller;
  const clearCaches = (options) => {
    var _a, _b, _c, _d;
    const mode = (_a = options == null ? void 0 : options.mode) != null ? _a : "sizes";
    const retainedEstimate = mode === "sizes" ? (_b = state.layoutStoreRuntime) == null ? void 0 : _b.store.getEstimatedSize() : void 0;
    if (mode === "sizes" && state.didContainersLayout && !peek$(ctx, "isFollowingEnd") && !state.scrollingTo && !((_c = state.scrollRequest) == null ? void 0 : _c.waiting)) {
      const viewportStart = state.scroll - getStartOffsetAdjustment(ctx);
      const index = findVisibleItemIndex(ctx, viewportStart, viewportStart + state.scrollLength);
      const position = getLayoutOffset(ctx, index);
      if (index !== void 0 && position !== void 0) {
        state.visibleContentAnchor = {
          key: getId(state, index),
          offset: state.scroll - position,
          sizeOnly: true
        };
      }
    }
    clearItemSizeEstimates(ctx);
    if (retainedEstimate !== void 0) {
      for (const [key, size] of state.sizesKnown) {
        state.sizes.set(key, size);
      }
    }
    state.sizesKnown.clear();
    invalidateFixedItemSizes(state);
    for (const key in state.averageSizes) {
      delete state.averageSizes[key];
    }
    clearLayoutStoreKnownSizes(ctx);
    state.scrollForNextCalculateItemsInView = void 0;
    state.pendingTotalSize = void 0;
    if (mode === "full") {
      state.visibleContentAnchor = void 0;
      state.sizes.clear();
      state.totalSize = 0;
      set$(ctx, "totalSize", 0);
      state.indexByKey.clear();
      state.idCache.length = 0;
    }
    if (retainedEstimate !== void 0 || state.props.getFixedItemSize !== void 0) {
      const store = rebuildLayoutStoreExact(ctx);
      if (retainedEstimate !== void 0) store == null ? void 0 : store.setEstimatedSize(retainedEstimate);
      syncLayoutStoreState(ctx);
    }
    triggerMountedContainerLayouts(ctx);
    (_d = state.triggerCalculateItemsInView) == null ? void 0 : _d.call(state, { doMVCP: mode === "sizes", forceFullItemPositions: true });
  };
  const reportContentInset = (inset, follow = true) => {
    const didChange = setContentInsetOverride(ctx, inset);
    updateScroll(ctx, state.scroll, true, { markHasScrolled: false });
    if (didChange && follow) {
      const didRetargetInitial = retargetActiveInitialScrollAtEnd(ctx);
      if (!didRetargetInitial) doMaintainScrollAtEnd(ctx);
    }
  };
  return {
    anchorVisibleContent: ({ key, hold = true } = {}) => {
      if (!state.didFinishInitialScroll || state.freshDataTransitionEpoch !== state.handledFreshDataTransitionEpoch)
        return void 0;
      const observed = getObservedScrollOffset(ctx);
      const viewportStart = observed - getStartOffsetAdjustment(ctx);
      const index = key === void 0 ? findVisibleItemIndex(ctx, viewportStart, viewportStart + state.scrollLength) : findIndexForKey(state, key);
      const position = getLayoutOffset(ctx, index);
      if (index === void 0 || position === void 0) return void 0;
      const id = getId(state, index);
      const offset = viewportStart - position;
      if (hold && !(peek$(ctx, "isFollowingEnd") && peek$(ctx, "isAtEnd"))) {
        updateScroll(ctx, observed, true, { markHasScrolled: false });
        interruptMaintainScrollAtEnd(ctx);
        state.visibleContentAnchor = { key: id, offset: state.scroll - position };
      }
      return { key: String(id), offset };
    },
    cancelScroll: () => {
      armAppScrollRearm(ctx);
      cancelScroll(ctx);
    },
    clearCaches,
    flashScrollIndicators: () => refScroller.current.flashScrollIndicators(),
    getAnimatableRef: () => {
      var _a, _b, _c;
      return (_c = (_b = (_a = refScroller.current).getNativeScrollRef) == null ? void 0 : _b.call(_a)) != null ? _c : refScroller.current;
    },
    getNativeScrollRef: () => refScroller.current,
    getScrollableNode: () => refScroller.current.getScrollableNode(),
    getScrollResponder: () => refScroller.current.getScrollResponder(),
    getState: () => {
      var _a;
      return {
        activeStickyIndex: peek$(ctx, "activeStickyIndex"),
        contentLength: getContentSize(ctx),
        data: (_a = getIndexedData(state).getLegacyData()) != null ? _a : [],
        dataKey: state.props.dataKey,
        distanceFromEnd: Math.max(0, getContentSize(ctx) - getObservedScrollOffset(ctx) - state.scrollLength),
        elementAtIndex: (index) => {
          var _a2;
          return (_a2 = ctx.viewRefs.get(findContainerId(ctx, getId(state, index)))) == null ? void 0 : _a2.current;
        },
        end: state.endNoBuffer,
        endBuffered: state.endBuffered,
        getAverageItemSizes: () => getAverageItemSizes(state),
        indexByKey: (key) => state.indexByKey.get(key),
        isAtEnd: peek$(ctx, "isAtEnd"),
        isAtStart: peek$(ctx, "isAtStart"),
        isEndReached: state.isEndReached,
        isFollowingEnd: !!peek$(ctx, "isFollowingEnd"),
        isNearEnd: peek$(ctx, "isNearEnd"),
        isNearStart: peek$(ctx, "isNearStart"),
        isStartReached: state.isStartReached,
        isWithinMaintainScrollAtEndThreshold: peek$(ctx, "isWithinMaintainScrollAtEndThreshold"),
        listen: (signalName, cb) => listen$(ctx, signalName, cb),
        listenToPosition: (key, cb) => listenPosition$(ctx, key, cb),
        positionAtIndex: (index) => getLayoutOffset(ctx, index),
        positionByKey: (key) => {
          const index = state.indexByKey.get(key);
          return getLayoutOffset(ctx, index);
        },
        scroll: state.scroll,
        scrollLength: state.scrollLength,
        scrollVelocity: getScrollVelocity(state),
        sizeAtIndex: (index) => state.sizesKnown.get(getId(state, index)),
        sizes: state.sizesKnown,
        start: state.startNoBuffer,
        startBuffered: state.startBuffered
      };
    },
    recordInteraction: () => recordViewabilityInteraction(ctx),
    reportContentInset,
    reportContentInsetForScrollInternal: (inset) => reportContentInset(inset, false),
    reportViewabilityInsetEndInternal: (inset) => {
      var _a;
      const next = Number.isFinite(inset) ? Math.max(0, inset) : 0;
      if (next === ((_a = state.viewabilityInsetEnd) != null ? _a : 0)) {
        return;
      }
      state.viewabilityInsetEnd = next;
      if (isScreenReaderEnabled()) armAppScrollRearm(ctx);
      if (state.viewabilityConfigCallbackPairs && state.startNoBuffer != null && state.endNoBuffer != null) {
        updateViewableItems(
          ctx,
          state.viewabilityConfigCallbackPairs,
          state.scrollLength,
          state.startNoBuffer,
          state.endNoBuffer,
          state.startBuffered,
          state.endBuffered
        );
      }
    },
    scrollIndexIntoView: (options) => runScrollWithPromise(() => scrollIndexIntoView(options)),
    scrollItemIntoView: ({ item, ...props }) => runScrollWithPromise(() => {
      const index = findItemIndex(item);
      if (index !== -1) {
        const result = scrollIndexIntoView({ index, ...props });
        if (result === true && state.scrollingTo && state.props.keyExtractor)
          state.scrollingTo.key = getId(state, index);
        return result;
      }
      return "unreachable";
    }),
    scrollToEnd: (options) => new Promise((resolve) => {
      var _a;
      if (state.isUnmounted) {
        resolve();
        return;
      }
      const request = scrollRequestTracker.start(resolve);
      if (request !== state.scrollRequest) return;
      request.end = options != null ? options : {};
      state.endFollowInterrupted = false;
      if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
      scheduleImperativeScrollCommit == null ? void 0 : scheduleImperativeScrollCommit();
      supersedeInitialScroll(ctx);
      if (!scheduleImperativeScrollCommit && state.scrollRequest === request) {
        (_a = state.runPendingScrollToEnd) == null ? void 0 : _a.call(state);
      }
    }),
    scrollToIndex: (params) => runScrollWithPromise(
      () => {
        if (getDataLength(state) === 0) return "unreachable";
        scrollToIndex(ctx, params);
        return true;
      },
      params.index >= 0 ? () => isScrollToIndexReady(params.index) : void 0
    ),
    scrollToItem: ({ item, ...props }) => runScrollWithPromise(() => {
      const index = findItemIndex(item);
      if (index !== -1) {
        scrollToIndex(ctx, { index, ...props });
        if (state.scrollingTo && state.props.keyExtractor) state.scrollingTo.key = getId(state, index);
        return true;
      }
      return "unreachable";
    }),
    scrollToKey: ({ key, ...params }) => {
      let scanned;
      let epoch;
      let version;
      let length;
      let cachedIndex;
      const lookup = () => {
        var _a, _b;
        const data = getIndexedData(state);
        const revision = (_b = (_a = state.props.dataSource) == null ? void 0 : _a.getRevision()) != null ? _b : state.props.dataVersion;
        if (data !== scanned || epoch !== state.dataChangeEpoch || version !== revision || length !== data.getLength() || cachedIndex === void 0 && data.kind === "dataSource" && state.indexByKey.has(key)) {
          scanned = data;
          epoch = state.dataChangeEpoch;
          version = revision;
          length = data.getLength();
          cachedIndex = findIndexForKey(state, key);
        }
        return cachedIndex;
      };
      return runScrollWithPromise(
        () => {
          const index = lookup();
          if (index === void 0) return "unreachable";
          scrollToIndex(ctx, { ...params, index });
          if (state.scrollingTo) state.scrollingTo.key = getId(state, index);
          return true;
        },
        () => {
          const index = lookup();
          return index !== void 0 && isScrollToIndexReady(index);
        }
      );
    },
    scrollToOffset: (params) => runScrollWithPromise(() => {
      const originDistance = getDistanceFromStart(ctx, getObservedScrollOffset(ctx));
      const threshold = state.props.onStartReachedThreshold * state.scrollLength;
      scrollTo(ctx, {
        ...params,
        canSeekToStartEdge: !params.animated && getDistanceFromStart(ctx, params.offset) <= EDGE_POSITION_EPSILON && originDistance > EDGE_POSITION_EPSILON && isOutsideThresholdHysteresis(originDistance, false, threshold),
        clampToContentContainerMinSize: true
      });
      return true;
    }),
    setItemSize: (itemKey, size) => {
      updateItemSizes(ctx, { itemKey, size });
    },
    setScrollProcessingEnabled: (enabled2) => {
      state.scrollProcessingEnabled = enabled2;
    },
    setVisibleContentAnchorOffset: (value) => {
      const val = isFunction(value) ? value(peek$(ctx, "scrollAdjustUserOffset") || 0) : value;
      set$(ctx, "scrollAdjustUserOffset", val);
    }
  };
}

// src/utils/getAlwaysRenderIndices.ts
var sortAsc = (a, b) => a - b;
var toCount = (value) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
var addIndex = (result, dataLength, index) => {
  if (index >= 0 && index < dataLength) {
    result.add(index);
  }
};
function getAlwaysRenderIndices(config, data, keyExtractor, anchoredEndSpaceAnchorIndex) {
  var _a, _b;
  const indexedData = Array.isArray(data) ? new ArrayDataAdapter(data, keyExtractor) : data;
  const dataLength = indexedData.getLength();
  if (dataLength === 0) {
    return [];
  }
  const result = /* @__PURE__ */ new Set();
  const topCount = toCount(config == null ? void 0 : config.top);
  if (topCount > 0) {
    for (let i = 0; i < Math.min(topCount, dataLength); i++) {
      addIndex(result, dataLength, i);
    }
  }
  const bottomCount = toCount(config == null ? void 0 : config.bottom);
  if (bottomCount > 0) {
    for (let i = Math.max(0, dataLength - bottomCount); i < dataLength; i++) {
      addIndex(result, dataLength, i);
    }
  }
  if ((_a = config == null ? void 0 : config.indices) == null ? void 0 : _a.length) {
    for (const index of config.indices) {
      if (!Number.isFinite(index)) continue;
      addIndex(result, dataLength, Math.floor(index));
    }
  }
  if ((_b = config == null ? void 0 : config.keys) == null ? void 0 : _b.length) {
    const keys = new Set(config.keys);
    for (let i = 0; i < dataLength && keys.size > 0; i++) {
      const key = indexedData.getKey(i);
      if (keys.has(key)) {
        addIndex(result, dataLength, i);
        keys.delete(key);
      }
    }
  }
  if (anchoredEndSpaceAnchorIndex !== void 0 && Number.isFinite(anchoredEndSpaceAnchorIndex)) {
    const anchorIndex = Math.floor(anchoredEndSpaceAnchorIndex);
    for (let i = anchorIndex >= 0 ? anchorIndex : dataLength; i < dataLength; i++) {
      addIndex(result, dataLength, i);
    }
  }
  const indices = Array.from(result);
  indices.sort(sortAsc);
  return indices;
}

// src/utils/getRenderedItem.ts
function getRenderedItem(ctx, key, containerId, onReadIndex) {
  var _a, _b, _c;
  const state = ctx.state;
  if (!state) {
    return null;
  }
  if (!state.props.dataSource && !state.props.data) {
    throw new TypeError("LegendList data is unavailable");
  }
  const metadata = state.containerItemMetadata.get(containerId);
  const useAssignedGeneration = metadata && metadata.dataChangeEpoch !== state.dataChangeEpoch;
  const {
    indexByKey,
    props: { data: currentData, dataSource: currentDataSource, getItemType, renderItem }
  } = state;
  const data = useAssignedGeneration ? metadata.data : currentData;
  const index = (_a = metadata == null ? void 0 : metadata.itemIndex) != null ? _a : indexByKey.get(key);
  if (index === void 0) {
    return null;
  }
  let renderedItem = null;
  const extraData = peek$(ctx, "extraData");
  const dataSource = useAssignedGeneration ? metadata.dataSource : currentDataSource;
  const item = useAssignedGeneration ? metadata.itemData : getDataItem(state, index);
  const shouldRender = !!dataSource || !isNullOrUndefined(item);
  if (renderItem && shouldRender) {
    const type = useAssignedGeneration ? (_b = metadata.itemType) != null ? _b : "" : item !== void 0 && getItemType ? (_c = getItemType(item, index)) != null ? _c : "" : "";
    let isRendering = true;
    const sharedItemProps = {
      extraData,
      // Reads after render, such as in event handlers, see the item's current index.
      get index() {
        var _a2;
        onReadIndex == null ? void 0 : onReadIndex();
        return isRendering ? index : (_a2 = state.indexByKey.get(key)) != null ? _a2 : index;
      },
      item,
      type
    };
    const itemProps = Object.assign(sharedItemProps, dataSource ? { dataSource } : { data });
    renderedItem = renderItem(itemProps);
    isRendering = false;
    return { index, item, renderedItem, type };
  }
  return { index, item, renderedItem };
}

// src/utils/normalizeMaintainScrollAtEnd.ts
function normalizeMaintainScrollAtEnd(value) {
  var _a, _b, _c, _d;
  if (!value) {
    return void 0;
  }
  const options = value === true ? void 0 : value;
  const on = options == null ? void 0 : options.on;
  const hasExplicitOn = !!options && "on" in options;
  return {
    animated: (_a = options == null ? void 0 : options.animated) != null ? _a : false,
    onDataChange: hasExplicitOn ? (on == null ? void 0 : on.dataChange) || ((on == null ? void 0 : on.dataAppend) ? "append" : false) : true,
    onFooterLayout: hasExplicitOn ? (_b = on == null ? void 0 : on.footerLayout) != null ? _b : false : true,
    onItemLayout: hasExplicitOn ? (_c = on == null ? void 0 : on.itemLayout) != null ? _c : false : true,
    onLayout: hasExplicitOn ? (_d = on == null ? void 0 : on.layout) != null ? _d : false : true
  };
}

// src/utils/normalizeMaintainVisibleContentPosition.ts
function normalizeMaintainVisibleContentPosition(value) {
  var _a, _b;
  if (value === true) {
    return { data: true, size: true };
  }
  if (value && typeof value === "object") {
    return {
      autoscrollToTopThreshold: value.autoscrollToTopThreshold,
      data: (_a = value.data) != null ? _a : false,
      shouldRestorePosition: value.shouldRestorePosition,
      size: (_b = value.size) != null ? _b : true
    };
  }
  if (value === false) {
    return { data: false, size: false };
  }
  return { data: false, size: true };
}

// src/utils/setPaddingTop.ts
function setPaddingTop(ctx, { stylePaddingTop }) {
  const state = ctx.state;
  if (stylePaddingTop !== void 0) {
    const prevStylePaddingTop = peek$(ctx, "stylePaddingTop") || 0;
    if (stylePaddingTop < prevStylePaddingTop) {
      let prevTotalSize = peek$(ctx, "totalSize") || 0;
      set$(ctx, "totalSize", prevTotalSize + prevStylePaddingTop);
      state.timeoutSetPaddingTop = setTimeout(() => {
        prevTotalSize = peek$(ctx, "totalSize") || 0;
        set$(ctx, "totalSize", prevTotalSize - prevStylePaddingTop);
      }, 16);
    }
    set$(ctx, "stylePaddingTop", stylePaddingTop);
  }
}
function useThrottledOnScroll(onScroll2, interval) {
  const lastCallTime = React2.useRef(0);
  const pending = React2.useRef(void 0);
  const enabled2 = !!onScroll2 && !!interval;
  React2.useLayoutEffect(() => {
    if (!enabled2) return;
    return () => {
      const call = pending.current;
      if (call) {
        clearTimeout(call.timer);
        pending.current = void 0;
      }
    };
  }, [enabled2]);
  if (!enabled2) return onScroll2;
  return ({ nativeEvent }) => {
    const now = Date.now();
    const remaining = interval - (now - lastCallTime.current);
    const previous = pending.current;
    if (remaining > 0 && (previous == null ? void 0 : previous.interval) === interval) {
      previous.callback = onScroll2;
      previous.nativeEvent = nativeEvent;
      return;
    }
    if (previous) {
      clearTimeout(previous.timer);
      pending.current = void 0;
    }
    if (remaining <= 0) {
      lastCallTime.current = now;
      onScroll2({ nativeEvent });
      return;
    }
    pending.current = {
      callback: onScroll2,
      interval,
      nativeEvent,
      timer: setTimeout(() => {
        const call = pending.current;
        pending.current = void 0;
        lastCallTime.current = Date.now();
        call.callback({ nativeEvent: call.nativeEvent });
      }, remaining)
    };
  };
}

// src/components/LegendList.tsx
var LegendList = typedMemo(
  // biome-ignore lint/nursery/noShadow: const function name shadowing is intentional
  typedForwardRef(function LegendList2(props, forwardedRef) {
    const { children, data: dataProp, dataSource, renderItem: renderItemProp, ...restProps } = props;
    const isChildrenMode = children !== void 0 && dataProp === void 0 && dataSource === void 0;
    const processedProps = isChildrenMode ? {
      ...restProps,
      childrenMode: true,
      data: (isArray(children) ? children : React2__namespace.Children.toArray(children)).flat(1),
      dataSource: void 0,
      renderItem: ({ item }) => item
    } : {
      ...restProps,
      data: dataProp || [],
      dataSource,
      renderItem: renderItemProp
    };
    return /* @__PURE__ */ React2__namespace.createElement(StateProvider, null, /* @__PURE__ */ React2__namespace.createElement(LegendListInner, { ...processedProps, ref: forwardedRef }));
  })
);
function areViewabilityConfigPairsEqual(a, b) {
  return (a == null ? void 0 : a.length) === (b == null ? void 0 : b.length) && (a === b || (a == null ? void 0 : a.every((pair, index) => areViewabilityConfigsEqual(pair.viewabilityConfig, b == null ? void 0 : b[index].viewabilityConfig))));
}
function shouldIgnoreTransientMacOSScrollMeasurement({
  horizontal,
  layout,
  usesBootstrapInitialScroll
}) {
  if (Platform.OS !== "macos" || !usesBootstrapInitialScroll) {
    return false;
  }
  const scrollAxis = horizontal ? "width" : "height";
  const otherAxis = horizontal ? "height" : "width";
  const measuredLength = layout[scrollAxis];
  const measuredOtherAxisLength = layout[otherAxis];
  const windowLength = getWindowSize()[scrollAxis];
  return Number.isFinite(measuredOtherAxisLength) && measuredOtherAxisLength <= 0 || Number.isFinite(measuredLength) && Number.isFinite(windowLength) && windowLength > 0 && measuredLength > windowLength + 1;
}
var LegendListInner = typedForwardRef(function LegendListInner2(props, forwardedRef) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r;
  React2.useEffect(subscribeScreenReader, []);
  if (props.recycleItems === void 0) {
    warnDevOnce(
      "recycleItems-omitted",
      "recycleItems was not provided, so it defaults to false. Set recycleItems explicitly to true for better performance with recycling-aware rows, or false to preserve remount-on-reuse behavior."
    );
  }
  const {
    alignItemsAtEnd = false,
    anchoredEndSpace,
    alwaysRender,
    columnWrapperStyle,
    contentContainerStyle: contentContainerStyleProp,
    contentInset,
    data: dataProp = [],
    dataSource,
    dataKey,
    dataVersion,
    drawDistance = 250,
    contentInsetEndAdjustment,
    estimatedItemSize: estimatedItemSizeProp = 100,
    estimatedListSize,
    extraData,
    getFixedItemSize,
    getItemType,
    horizontal,
    rtl,
    estimatedHeaderSize,
    initialScrollAtEnd = false,
    initialScrollIndex: initialScrollIndexProp,
    initialScrollOffset: initialScrollOffsetProp,
    experimental_adaptiveRender,
    experimental_hideItemsUntilMeasured,
    itemsAreEqual,
    keyExtractor: keyExtractorProp,
    ListEmptyComponent,
    ListFooterComponent,
    ListFooterComponentStyle,
    ListHeaderComponent,
    maintainScrollAtEnd = false,
    maintainScrollAtEndThreshold = 0.1,
    maintainVisibleContentPosition: maintainVisibleContentPositionProp,
    numColumns: numColumnsPropRaw = 1,
    overrideItemLayout,
    onEndReached,
    onEndReachedThreshold = 0.5,
    onItemSizeChanged,
    onMetricsChange,
    onUserScroll,
    onLayout: onLayoutProp,
    onLoad,
    onReady,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    onRefresh,
    onScroll: onScrollProp,
    onScrollBeginDrag,
    onScrollEndDrag,
    onStartReached,
    onStartReachedThreshold = 0.5,
    onStickyHeaderChange,
    onFirstVisibleItemChanged,
    onViewableItemsChanged,
    progressViewOffset,
    recycleItems = false,
    refreshControl,
    refreshing,
    showImmediately = false,
    refScrollView,
    renderScrollComponent,
    renderItem,
    scrollEventThrottle,
    snapToIndices,
    stickyHeaderIndices: stickyHeaderIndicesProp,
    style: styleProp,
    synchronous,
    useWindowScroll = false,
    scrollElement,
    viewabilityConfig,
    viewabilityConfigCallbackPairs,
    ...rest
  } = props;
  const numColumnsProp = normalizeNumColumnsProp(numColumnsPropRaw);
  const estimatedItemSize = normalizeLayoutSize(estimatedItemSizeProp, 100);
  const keyExtractor = React2.useMemo(
    () => dataSource ? (_item, index) => dataSource.getKey(index) : keyExtractorProp != null ? keyExtractorProp : ((_item, index) => index.toString()),
    [dataSource, keyExtractorProp]
  );
  const wrappedKeyExtractor = useWrapIfItem(keyExtractor);
  const indexedDataRef = React2.useRef(void 0);
  const indexedData = resolveIndexedData(indexedDataRef.current, dataProp, dataSource, wrappedKeyExtractor);
  indexedDataRef.current = indexedData;
  const dataLength = indexedData.getLength();
  const dataSourceRevision = dataSource == null ? void 0 : dataSource.getRevision();
  const animatedPropsInternal = props.animatedPropsInternal;
  const {
    anchoredEndSpaceOwnerInternal,
    contentExtentComponentInternal,
    hasItemLayoutAnimationInternal,
    nativeAnimatedScrollViewInternal,
    onProgrammaticMomentumInternal,
    positionComponentInternal,
    ...restProps
  } = rest;
  const anchoredEndSpaceOwner = anchoredEndSpaceOwnerInternal != null ? anchoredEndSpaceOwnerInternal : "list";
  const contentContainerStyleBase = StyleSheet.flatten(contentContainerStyleProp);
  const useAlignItemsAtEndPadding = alignItemsAtEnd && !horizontal && (contentContainerStyleBase == null ? void 0 : contentContainerStyleBase.minHeight) == null && dataLength > 0;
  const shouldFlexGrow = alignItemsAtEnd && !useAlignItemsAtEndPadding && (horizontal ? (contentContainerStyleBase == null ? void 0 : contentContainerStyleBase.minWidth) == null : (contentContainerStyleBase == null ? void 0 : contentContainerStyleBase.minHeight) == null);
  const contentContainerMinSizeStyle = horizontal ? contentContainerStyleBase == null ? void 0 : contentContainerStyleBase.minWidth : contentContainerStyleBase == null ? void 0 : contentContainerStyleBase.minHeight;
  const contentContainerMinSize = typeof contentContainerMinSizeStyle === "number" && Number.isFinite(contentContainerMinSizeStyle) ? contentContainerMinSizeStyle : void 0;
  const contentContainerStyle = {
    ...contentContainerStyleBase,
    ...alignItemsAtEnd && !useAlignItemsAtEndPadding ? {
      display: "flex",
      flexDirection: horizontal ? "row" : "column",
      ...shouldFlexGrow ? { flexGrow: 1 } : {},
      justifyContent: "flex-end"
    } : {}
  };
  const style = { ...StyleSheet.flatten(styleProp) };
  const stylePaddingTopState = extractPadding(style, contentContainerStyle, "Top");
  const stylePaddingBottomState = extractPadding(style, contentContainerStyle, "Bottom");
  const stylePaddingLeftState = extractPadding(style, contentContainerStyle, "Left");
  const stylePaddingRightState = extractPadding(style, contentContainerStyle, "Right");
  const stylePaddingEndState = getStylePaddingEnd({
    horizontal,
    rtl,
    stylePaddingBottom: stylePaddingBottomState,
    stylePaddingLeft: stylePaddingLeftState,
    stylePaddingRight: stylePaddingRightState
  });
  const maintainScrollAtEndConfig = normalizeMaintainScrollAtEnd(maintainScrollAtEnd);
  const maintainVisibleContentPositionConfig = normalizeMaintainVisibleContentPosition(
    maintainVisibleContentPositionProp
  );
  const hasInitialScrollIndex = initialScrollIndexProp !== void 0 && initialScrollIndexProp !== null;
  const hasInitialScrollOffset = initialScrollOffsetProp !== void 0 && initialScrollOffsetProp !== null;
  const shouldInitializeHorizontalRTL = !initialScrollAtEnd && !hasInitialScrollIndex && !hasInitialScrollOffset && isHorizontalRTLProps({ horizontal, rtl });
  const initialInsetTop = Platform.OS === "ios" && !horizontal ? Math.max(0, (_a = contentInset == null ? void 0 : contentInset.top) != null ? _a : 0) : 0;
  const initialScrollUsesOffsetOnly = !initialScrollAtEnd && !hasInitialScrollIndex && (hasInitialScrollOffset || shouldInitializeHorizontalRTL || initialInsetTop > 0);
  const usesBootstrapInitialScroll = initialScrollAtEnd || hasInitialScrollIndex;
  const shouldBottomAlignNumericInitialScrollIndex = typeof initialScrollIndexProp === "number" && !hasInitialScrollOffset && dataLength > 1 && initialScrollIndexProp >= dataLength - 1;
  const initialScrollProp = initialScrollAtEnd ? {
    index: Math.max(0, dataLength - 1),
    kind: "end",
    preserveForBottomPadding: true,
    viewOffset: getEndAlignedViewOffset(stylePaddingEndState),
    viewPosition: 1
  } : hasInitialScrollIndex ? typeof initialScrollIndexProp === "object" ? {
    index: (_b = initialScrollIndexProp.index) != null ? _b : 0,
    preserveForBottomPadding: initialScrollIndexProp.viewOffset === void 0 && initialScrollIndexProp.viewPosition === 1 && initialScrollIndexProp.viewPositionFallback === void 0 ? true : void 0,
    viewOffset: (_c = initialScrollIndexProp.viewOffset) != null ? _c : initialScrollIndexProp.viewPosition === 1 && initialScrollIndexProp.viewPositionFallback === void 0 ? getEndAlignedViewOffset(stylePaddingEndState) : 0,
    viewPosition: (_d = initialScrollIndexProp.viewPosition) != null ? _d : 0,
    viewPositionFallback: initialScrollIndexProp.viewPositionFallback
  } : {
    index: initialScrollIndexProp != null ? initialScrollIndexProp : 0,
    preserveForBottomPadding: shouldBottomAlignNumericInitialScrollIndex ? true : void 0,
    viewOffset: initialScrollOffsetProp != null ? initialScrollOffsetProp : shouldBottomAlignNumericInitialScrollIndex ? getEndAlignedViewOffset(stylePaddingEndState) : 0,
    viewPosition: shouldBottomAlignNumericInitialScrollIndex ? 1 : void 0
  } : initialScrollUsesOffsetOnly ? {
    contentOffset: initialScrollOffsetProp != null ? initialScrollOffsetProp : -initialInsetTop,
    index: 0,
    viewOffset: 0
  } : void 0;
  const [, scheduleImperativeScrollCommit] = React2__namespace.useReducer((value) => value + 1, 0);
  const [, scheduleDataSourceCommit] = React2__namespace.useReducer((value) => value + 1, 0);
  const ctx = useStateContext();
  ctx.columnWrapperStyle = columnWrapperStyle || (contentContainerStyle ? createColumnWrapperStyle(contentContainerStyle) : void 0);
  const scrollAxisGap = horizontal ? (_g = (_e = ctx.columnWrapperStyle) == null ? void 0 : _e.columnGap) != null ? _g : (_f = ctx.columnWrapperStyle) == null ? void 0 : _f.gap : (_j = (_h = ctx.columnWrapperStyle) == null ? void 0 : _h.rowGap) != null ? _j : (_i = ctx.columnWrapperStyle) == null ? void 0 : _i.gap;
  const nextScrollAxisGap = typeof scrollAxisGap === "number" && Number.isFinite(scrollAxisGap) ? scrollAxisGap : 0;
  const refScroller = React2.useRef(null);
  const combinedRef = useCombinedRef(refScroller, refScrollView);
  const stickyHeaderIndices = stickyHeaderIndicesProp;
  const contentInsetEndAdjustmentResolved = Platform.OS === "web" ? contentInsetEndAdjustment : void 0;
  const previousContentInsetEndAdjustmentRef = React2.useRef(contentInsetEndAdjustmentResolved);
  const alwaysRenderIndices = React2.useMemo(() => {
    const indices = getAlwaysRenderIndices(alwaysRender, indexedData, keyExtractor, anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorIndex);
    return { key: indices.join(","), set: new Set(indices) };
  }, [
    anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorIndex,
    alwaysRender == null ? void 0 : alwaysRender.top,
    alwaysRender == null ? void 0 : alwaysRender.bottom,
    (_k = alwaysRender == null ? void 0 : alwaysRender.indices) == null ? void 0 : _k.join(","),
    (_l = alwaysRender == null ? void 0 : alwaysRender.keys) == null ? void 0 : _l.join(","),
    dataProp,
    indexedData,
    dataLength,
    dataSourceRevision,
    dataKey,
    dataVersion,
    keyExtractor
  ]);
  const scrollElementResolved = Platform.OS === "web" && !renderScrollComponent ? scrollElement : void 0;
  const useWindowScrollResolved = Platform.OS === "web" && !!useWindowScroll && scrollElementResolved === void 0 && !renderScrollComponent;
  const hasExternalScroll = useWindowScrollResolved || scrollElementResolved !== void 0;
  const refState = React2.useRef(void 0);
  const sizeCacheOwnerRef = React2.useRef(void 0);
  sizeCacheOwnerRef.current = dataSource || props.ItemSeparatorComponent ? void 0 : keyExtractorProp != null ? keyExtractorProp : dataProp;
  const hasOverrideItemLayout = !!overrideItemLayout;
  const prevHasOverrideItemLayout = React2.useRef(hasOverrideItemLayout);
  if (!refState.current) {
    if (!ctx.state) {
      const shouldEstimateInitialLayout = IsNewArchitecture && showImmediately;
      const initialScrollLength = (estimatedListSize != null ? estimatedListSize : IsNewArchitecture && !shouldEstimateInitialLayout ? { height: 0, width: 0 } : getWindowSize())[horizontal ? "width" : "height"];
      const hasEstimatedInitialLayout = shouldEstimateInitialLayout && Number.isFinite(initialScrollLength) && initialScrollLength > 0;
      ctx.values.set("adaptiveRender", (_m = experimental_adaptiveRender == null ? void 0 : experimental_adaptiveRender.initialMode) != null ? _m : "normal");
      ctx.state = {
        averageSizes: {},
        committedDataKey: dataKey,
        committedDataLength: dataLength,
        containerItemGenerations: [],
        containerItemKeys: /* @__PURE__ */ new Map(),
        containerItemMetadata: /* @__PURE__ */ new Map(),
        contentInsetOverride: void 0,
        dataChangeEpoch: 0,
        dataChangeKeyExtractorChanged: false,
        dataChangeNeedsScrollUpdate: false,
        didColumnsChange: false,
        didDataChange: false,
        didLoad: false,
        endBuffered: -1,
        endNoBuffer: -1,
        endReachedSnapshot: void 0,
        firstFullyOnScreenIndex: -1,
        freshDataTransitionEpoch: 0,
        handledDataChangeEpoch: 0,
        handledFreshDataTransitionEpoch: 0,
        hasEstimatedInitialLayout,
        hasHadNonEmptyData: dataLength > 0,
        idCache: [],
        idsInView: [],
        indexByKey: /* @__PURE__ */ new Map(),
        indexedData,
        initialScroll: initialScrollProp ? {
          ...initialScrollProp,
          kind: initialScrollAtEnd ? "end" : initialScrollUsesOffsetOnly ? "offset" : "index",
          previousDataLength: dataLength
        } : void 0,
        isEndReached: null,
        isFirst: true,
        isStartReached: null,
        lastBatchingAction: Date.now(),
        lastLayout: void 0,
        lastScrollDelta: 0,
        loadStartTime: Date.now(),
        nativeContentInset: void 0,
        nativeMarginTop: 0,
        pendingDataComparison: void 0,
        pendingNativeMVCPAdjust: void 0,
        props: {},
        queuedCalculateItemsInView: 0,
        refScroller: { current: null },
        scheduledWork: new ScheduledWork(),
        scroll: 0,
        scrollAdjustHandler: new ScrollAdjustHandler(ctx),
        scrollForNextCalculateItemsInView: void 0,
        scrollHistory: [],
        scrollLength: shouldEstimateInitialLayout && !hasEstimatedInitialLayout ? 0 : initialScrollLength,
        scrollPending: 0,
        scrollProcessingEnabled: true,
        scrollTime: 0,
        sizes: /* @__PURE__ */ new Map(),
        sizesKnown: /* @__PURE__ */ new Map(),
        startBuffered: -1,
        startNoBuffer: -1,
        startReachedSnapshot: void 0,
        stickyContainerPool: /* @__PURE__ */ new Set(),
        stickyContainers: /* @__PURE__ */ new Map(),
        totalSize: 0,
        viewabilityConfigCallbackPairs: void 0
      };
      const internalState = ctx.state;
      ctx.doMaintainScrollAtEnd = () => doMaintainScrollAtEnd(ctx);
      ctx.doScrollTo = (params) => doScrollTo(ctx, params);
      ctx.interruptUserScroll = () => interruptUserScroll(ctx);
      ctx.scrollTo = (params) => scrollTo(ctx, params);
      ctx.scrollToEnd = (options) => scrollToEnd(ctx, options);
      internalState.triggerCalculateItemsInView = (params) => calculateItemsInView(ctx, params);
      internalState.reprocessCurrentScroll = () => updateScroll(ctx, internalState.scroll, true);
      set$(ctx, "maintainVisibleContentPosition", maintainVisibleContentPositionConfig);
      set$(ctx, "extraData", extraData);
      if (estimatedHeaderSize !== void 0) {
        set$(ctx, "headerSize", estimatedHeaderSize);
      }
    }
    refState.current = ctx.state;
  }
  const state = refState.current;
  const [canRender, setCanRender] = React2__namespace.useState(!IsNewArchitecture || !!state.hasEstimatedInitialLayout);
  const previousViewabilityConfigRef = React2.useRef(viewabilityConfig);
  const previousViewabilityConfigPairsRef = React2.useRef(viewabilityConfigCallbackPairs);
  const isFirstLocal = state.isFirst;
  const didDataSourceChangeLocal = state.props.dataSource !== dataSource;
  if (didDataSourceChangeLocal) {
    invalidateContainerMeasurements(state);
    resetViewabilityTimers(ctx);
    state.dataSourceNeedsReset = false;
    state.dataSourceAnchorPositions = void 0;
    state.dataSourceMutationApplied = false;
    state.dataSourceResetReason = void 0;
    state.dataSourceSpanInvalidationIndex = void 0;
    state.pendingDataSourceBatches = void 0;
  }
  const previousDataLength = state.committedDataLength;
  state.indexedData = indexedData;
  const previousAdaptiveRender = state.props.adaptiveRender;
  const previousHideItemsUntilMeasured = state.props.hideItemsUntilMeasured;
  const didScrollAxisChange = !isFirstLocal && state.props.horizontal !== !!horizontal;
  const committedNumColumns = peek$(ctx, "numColumns");
  const didScrollAxisGapChange = !isFirstLocal && ctx.scrollAxisGap !== nextScrollAxisGap;
  const wrappedGetFixedItemSize = useWrapIfItem(getFixedItemSize);
  const wrappedGetItemType = useWrapIfItem(getItemType);
  ctx.scrollAxisGap = nextScrollAxisGap;
  state.didColumnsChange = numColumnsProp !== committedNumColumns || didScrollAxisChange || didScrollAxisGapChange;
  const didDataReferenceChangeLocal = state.props.data !== dataProp;
  const didDataSourceMutationLocal = !!((_n = state.pendingDataSourceBatches) == null ? void 0 : _n.length) || !!state.dataSourceNeedsReset;
  const didDataKeyChangeLocal = state.props.dataKey !== dataKey;
  const didDataVersionChangeLocal = state.props.dataVersion !== dataVersion;
  const didKeyExtractorChange = state.props.hasReliableKeyExtractor !== (!!dataSource || !!keyExtractorProp) || !dataSource && !!keyExtractorProp && state.props.keyExtractor !== wrappedKeyExtractor;
  const didDataChangeLocal = didDataKeyChangeLocal || didDataSourceChangeLocal || didDataSourceMutationLocal || didDataVersionChangeLocal || didDataReferenceChangeLocal && checkStructuralDataChange(state, dataProp, state.props.data);
  if (IS_DEV && didKeyExtractorChange && !didDataChangeLocal && !!state.props.hasReliableKeyExtractor) {
    warnDevOnce(
      "keyExtractor-identity-changed",
      "keyExtractor changed identity without a data change. Pass a stable keyExtractor because item identity is only recomputed during data changes."
    );
  }
  if (didDataChangeLocal && !initialScrollAtEnd && state.didFinishInitialScroll && ((_o = state.initialScrollAnchor) == null ? void 0 : _o.viewPosition) === 1 && previousDataLength > 0) {
    clearPreservedInitialScrollTarget(state);
  }
  if (didDataChangeLocal) {
    state.dataChangeEpoch += 1;
    state.dataChangeKeyExtractorChanged = didKeyExtractorChange;
    state.dataChangeNeedsScrollUpdate = true;
    state.didDataChange = true;
    state.previousData = dataSource ? void 0 : state.props.data;
  }
  const dataChangeEpoch = state.dataChangeEpoch;
  const startsFreshData = !isFirstLocal && dataChangeEpoch !== state.handledDataChangeEpoch && dataLength > 0 && (previousDataLength === 0 || state.committedDataKey !== dataKey);
  const preparesFreshArray = startsFreshData && !dataSource;
  const freshDataTransitionEpoch = state.handledFreshDataTransitionEpoch + (startsFreshData && state.hasHadNonEmptyData ? 1 : 0);
  state.freshDataTransitionEpoch = freshDataTransitionEpoch;
  const throttleScrollFn = useThrottledOnScroll(onScrollProp, scrollEventThrottle != null ? scrollEventThrottle : 0);
  const didAnchoredEndSpaceAnchorIndexChange = !isFirstLocal && !didDataChangeLocal && ((_p = state.props.anchoredEndSpace) == null ? void 0 : _p.anchorIndex) !== (anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorIndex);
  const shouldExactSyncLayoutStore = !isFirstLocal && !didDataChangeLocal && (state.props.estimatedItemSize !== estimatedItemSize || !!state.props.hasReliableKeyExtractor !== (!!dataSource || !!keyExtractorProp) || didScrollAxisChange || didScrollAxisGapChange);
  if (didDataReferenceChangeLocal || state.props.getItemType !== wrappedGetItemType || state.props.itemsAreEqual !== itemsAreEqual || state.props.keyExtractor !== wrappedKeyExtractor) {
    state.containerSyncAdjust = void 0;
  }
  state.props = {
    adaptiveRender: experimental_adaptiveRender,
    alignItemsAtEnd,
    alignItemsAtEndPaddingEnabled: useAlignItemsAtEndPadding,
    alwaysRender,
    alwaysRenderIndicesSet: alwaysRenderIndices.set,
    anchoredEndSpace,
    anchoredEndSpaceOwner,
    animatedProps: animatedPropsInternal,
    contentContainerAlignItems: contentContainerStyle.alignItems,
    contentContainerMinSize,
    contentExtentComponentInternal,
    contentInset,
    contentInsetEndAdjustment: contentInsetEndAdjustmentResolved,
    data: dataProp,
    dataKey,
    dataSource,
    dataVersion,
    drawDistance,
    estimatedItemSize,
    getFixedItemSize: wrappedGetFixedItemSize,
    getItemType: wrappedGetItemType,
    hasExternalScroll,
    hasItemLayoutAnimationInternal,
    hasReliableKeyExtractor: !!dataSource || !!keyExtractorProp,
    hideItemsUntilMeasured: experimental_hideItemsUntilMeasured,
    horizontal: !!horizontal,
    itemsAreEqual,
    keyExtractor: wrappedKeyExtractor,
    maintainScrollAtEnd: maintainScrollAtEndConfig,
    maintainScrollAtEndThreshold,
    maintainVisibleContentPosition: maintainVisibleContentPositionConfig,
    numColumns: numColumnsProp,
    onEndReached,
    onEndReachedThreshold,
    onFirstVisibleItemChanged,
    onItemSizeChanged,
    onLoad,
    onMetricsChange,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    onProgrammaticMomentumInternal,
    onReady,
    onScroll: throttleScrollFn,
    onScrollBeginDrag,
    onScrollEndDrag,
    onStartReached,
    onStartReachedThreshold,
    onStickyHeaderChange,
    onUserScroll,
    overrideItemLayout,
    positionComponentInternal,
    recycleItems: !!recycleItems,
    renderItem,
    rtl,
    showImmediately: IsNewArchitecture && showImmediately,
    snapToIndices,
    stickyHeaderIndicesArr: stickyHeaderIndices != null ? stickyHeaderIndices : [],
    stickyHeaderIndicesSet: React2.useMemo(() => new Set(stickyHeaderIndices != null ? stickyHeaderIndices : []), [stickyHeaderIndices == null ? void 0 : stickyHeaderIndices.join(",")]),
    stylePaddingBottom: stylePaddingBottomState,
    stylePaddingLeft: stylePaddingLeftState,
    stylePaddingRight: stylePaddingRightState,
    stylePaddingTop: stylePaddingTopState,
    useWindowScroll: useWindowScrollResolved,
    viewabilityConfig
  };
  React2.useLayoutEffect(() => {
    if (!dataSource || dataSourceRevision === void 0) {
      return;
    }
    const observer = new DataSourceObserver(
      dataSource,
      {
        onBatch: (batch) => {
          var _a2, _b2;
          (_a2 = state.pendingDataSourceBatches) != null ? _a2 : state.pendingDataSourceBatches = [];
          state.pendingDataSourceBatches.push(batch);
          if (!state.dataSourceNeedsReset) {
            const result = applyDataSourceMutationBatches(ctx, dataSource, [batch]);
            state.dataSourceMutationApplied = state.dataSourceMutationApplied || result.applied;
            if (result.applied) {
              if (!state.layoutStoreRuntime) {
                syncLayoutStoreStructure(ctx);
              }
              if (state.dataSourceSpanInvalidationIndex === void 0) {
                syncLayoutStoreState(ctx);
              }
            }
            if (result.resetReason) {
              invalidateContainerMeasurements(state);
              resetViewabilityTimers(ctx);
              state.dataSourceNeedsReset = true;
              state.dataSourceResetReason = result.resetReason;
              state.dataSourceSpanInvalidationIndex = 0;
              (_b2 = state.layoutStoreRuntime) == null ? void 0 : _b2.clearRowSpanCache();
              if (result.resetReason !== "the data source requested a reset") {
                warnDevOnce(
                  "data-source-key-reset",
                  `Resetting data-source state because ${result.resetReason}.`
                );
              }
            }
          }
          scheduleDataSourceCommit();
        },
        onReset: ({ batch, reason }) => {
          var _a2, _b2;
          invalidateContainerMeasurements(state);
          resetViewabilityTimers(ctx);
          (_a2 = state.pendingDataSourceBatches) != null ? _a2 : state.pendingDataSourceBatches = [];
          state.pendingDataSourceBatches.push(batch);
          state.dataSourceNeedsReset = true;
          state.dataSourceResetReason = reason;
          state.dataSourceSpanInvalidationIndex = 0;
          (_b2 = state.layoutStoreRuntime) == null ? void 0 : _b2.clearRowSpanCache();
          warnDevOnce("data-source-safe-reset", `Resetting data-source state because ${reason}.`);
          scheduleDataSourceCommit();
        }
      },
      { length: dataLength, revision: dataSourceRevision }
    );
    return observer.start();
  }, [dataSource]);
  if (shouldExactSyncLayoutStore) {
    rebuildLayoutStoreExact(ctx);
    syncLayoutStoreState(ctx);
  } else if (isFirstLocal || state.props.dataSource || !state.didDataChange || !state.scrollLength) {
    syncLayoutStoreStructure(ctx);
  }
  state.refScroller = refScroller;
  if (!isFirstLocal && previousAdaptiveRender && !experimental_adaptiveRender) {
    resetAdaptiveRender(ctx);
  }
  if (!isFirstLocal && previousHideItemsUntilMeasured && !experimental_hideItemsUntilMeasured) {
    resetContainerLayoutReady(ctx);
  }
  const memoizedLastItemKeys = React2.useMemo(() => {
    if (!dataLength) return [];
    return Array.from(
      { length: Math.min(numColumnsProp, dataLength) },
      (_, i) => getDataKey(state, dataLength - 1 - i)
    );
  }, [dataLength, dataProp, dataKey, dataSource, dataSourceRevision, dataVersion, numColumnsProp]);
  const initializeStateVars = (shouldAdjustPadding) => {
    set$(ctx, "lastItemKeys", memoizedLastItemKeys);
    set$(ctx, "numColumns", numColumnsProp);
    const prevPaddingTop = peek$(ctx, "stylePaddingTop");
    setPaddingTop(ctx, { stylePaddingTop: stylePaddingTopState });
    refState.current.props.stylePaddingBottom = stylePaddingBottomState;
    updateContentMetricsState(ctx);
    let paddingDiff = stylePaddingTopState - prevPaddingTop;
    if (shouldAdjustPadding && maintainVisibleContentPositionConfig.size && paddingDiff && prevPaddingTop !== void 0 && Platform.OS === "ios") {
      const distanceFromStart = state.scroll + getContentInsetTop(ctx);
      if (distanceFromStart < 0) {
        paddingDiff += distanceFromStart;
      }
      requestAdjust(ctx, paddingDiff);
    }
  };
  if (isFirstLocal) {
    initializeStateVars(false);
    resetLayoutCachesForDataChange(state);
    restoreItemSizeEstimates(ctx, estimatedListSize == null ? void 0 : estimatedListSize[horizontal ? "height" : "width"], sizeCacheOwnerRef.current);
    if (state.sizes.size || state.initialScroll && state.initialScroll.kind !== "offset" || (snapToIndices == null ? void 0 : snapToIndices.length)) {
      rebuildLayoutStoreExact(ctx);
    }
    syncLayoutStoreState(ctx);
  }
  const initialContentOffset = React2.useMemo(() => {
    var _a2;
    const initialScroll = state.initialScroll;
    if (!initialScroll) {
      return void 0;
    }
    const resolvedOffset = (_a2 = initialScroll.contentOffset) != null ? _a2 : resolveInitialScrollOffset(ctx, initialScroll);
    return usesBootstrapInitialScroll && !!state.initialScroll && state.initialScroll.kind !== "offset" && Platform.OS === "web" ? void 0 : resolvedOffset;
  }, [usesBootstrapInitialScroll]);
  React2.useLayoutEffect(() => {
    state.isUnmounted = false;
    if (state.userScrollContentSize !== void 0 || state.isMomentumScrolling) armUserScrollSettle(ctx);
    return () => {
      saveItemSizeEstimates(ctx, sizeCacheOwnerRef.current);
      state.isUnmounted = true;
      state.maintainingScrollAtEnd = void 0;
      state.pendingMaintainScrollAtEnd = false;
      cancelImperativeScroll(state);
      syncScrollActive(ctx);
      resetViewabilityTimers(ctx);
      state.scheduledWork.dispose();
    };
  }, [ctx, state]);
  React2.useLayoutEffect(() => {
    initializeInitialScrollOnMount(ctx, {
      alwaysDispatchInitialScroll: shouldInitializeHorizontalRTL,
      dataLength,
      hasFooterComponent: !!ListFooterComponent,
      initialContentOffset,
      initialScrollAtEnd,
      useBootstrapInitialScroll: usesBootstrapInitialScroll
    });
  }, []);
  if (isFirstLocal || didDataChangeLocal || state.didColumnsChange) {
    refState.current.lastBatchingAction = Date.now();
    if (!dataSource && !keyExtractorProp && !isFirstLocal && didDataChangeLocal) {
      refState.current.sizes.clear();
    }
  }
  if (IS_DEV) {
    useDevChecks(props);
  }
  React2.useLayoutEffect(() => {
    var _a2, _b2;
    const didDataChange = state.handledDataChangeEpoch !== dataChangeEpoch;
    const didStartFreshData = state.handledFreshDataTransitionEpoch !== freshDataTransitionEpoch;
    state.committedDataKey = dataKey;
    state.committedDataLength = dataLength;
    state.handledDataChangeEpoch = dataChangeEpoch;
    state.handledFreshDataTransitionEpoch = freshDataTransitionEpoch;
    if (didStartFreshData) {
      resetInitialRenderState(ctx, {
        resetInitialScroll: !!initialScrollProp,
        resetLayout: true
      });
    }
    if (didDataChange) {
      if (preparesFreshArray) set$(ctx, "extraData", extraData);
      restoreItemSizeEstimates(
        ctx,
        (_b2 = (_a2 = state.lastLayout) == null ? void 0 : _a2[horizontal ? "height" : "width"]) != null ? _b2 : estimatedListSize == null ? void 0 : estimatedListSize[horizontal ? "height" : "width"],
        sizeCacheOwnerRef.current
      );
    }
    handleInitialScrollDataChange(ctx, {
      dataLength,
      didDataChange,
      didStartFreshData,
      initialScrollAtEnd,
      latestInitialScroll: initialScrollProp,
      latestInitialScrollSessionKind: initialScrollAtEnd ? "end" : initialScrollUsesOffsetOnly ? "offset" : "index",
      stylePaddingEnd: stylePaddingEndState,
      useBootstrapInitialScroll: usesBootstrapInitialScroll
    });
  }, [
    dataLength,
    dataKey,
    dataChangeEpoch,
    freshDataTransitionEpoch,
    initialScrollAtEnd,
    stylePaddingEndState,
    usesBootstrapInitialScroll
  ]);
  React2.useLayoutEffect(() => {
    var _a2;
    if (didAnchoredEndSpaceAnchorIndexChange) {
      state.scrollForNextCalculateItemsInView = void 0;
      (_a2 = state.triggerCalculateItemsInView) == null ? void 0 : _a2.call(state);
    }
    maybeUpdateAnchoredEndSpace(ctx);
  }, [
    ctx,
    dataProp,
    dataVersion,
    anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorIndex,
    anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorMaxSize,
    anchoredEndSpace == null ? void 0 : anchoredEndSpace.anchorOffset,
    anchoredEndSpaceOwner,
    contentInset == null ? void 0 : contentInset.bottom,
    contentInset == null ? void 0 : contentInset.left,
    contentInset == null ? void 0 : contentInset.right,
    didAnchoredEndSpaceAnchorIndexChange,
    horizontal,
    numColumnsProp,
    rtl,
    stylePaddingBottomState,
    stylePaddingLeftState,
    stylePaddingRightState
  ]);
  React2.useLayoutEffect(() => {
    const previousContentInsetEndAdjustment = previousContentInsetEndAdjustmentRef.current;
    previousContentInsetEndAdjustmentRef.current = contentInsetEndAdjustmentResolved;
    updateContentInsetEndAdjustment(ctx, previousContentInsetEndAdjustment);
  }, [ctx, contentInsetEndAdjustmentResolved]);
  const onLayoutFooter = React2.useCallback(
    (layout) => {
      if (!usesBootstrapInitialScroll) {
        return;
      }
      handleBootstrapInitialScrollFooterLayout(ctx, {
        dataLength,
        footerSize: layout[horizontal ? "width" : "height"],
        initialScrollAtEnd,
        stylePaddingEnd: stylePaddingEndState
      });
    },
    [dataLength, initialScrollAtEnd, horizontal, stylePaddingEndState, usesBootstrapInitialScroll]
  );
  const onLayoutChange = React2.useCallback(
    (layout, fromLayoutEffect) => {
      if (shouldIgnoreTransientMacOSScrollMeasurement({ horizontal, layout, usesBootstrapInitialScroll })) {
        return;
      }
      const previousScrollLength = state.scrollLength;
      const previousOtherAxisSize = state.otherAxisSize;
      const hadEstimatedInitialLayout = state.hasEstimatedInitialLayout;
      handleLayout(ctx, layout, setCanRender);
      maybeUpdateAnchoredEndSpace(ctx);
      const didLayoutAffectBootstrapTarget = previousScrollLength !== state.scrollLength || previousOtherAxisSize !== state.otherAxisSize;
      if (usesBootstrapInitialScroll && (hadEstimatedInitialLayout && !state.hasEstimatedInitialLayout || !fromLayoutEffect && didLayoutAffectBootstrapTarget)) {
        handleBootstrapInitialScrollLayoutChange(ctx);
      }
      if (usesBootstrapInitialScroll) {
        return;
      }
      advanceCurrentInitialScrollSession(ctx);
    },
    [dataLength, horizontal, initialScrollAtEnd, stylePaddingEndState, usesBootstrapInitialScroll]
  );
  const { onLayout } = useOnLayoutSync({
    onLayoutChange,
    onLayoutProp,
    ref: refScroller});
  React2.useLayoutEffect(() => {
    if (snapToIndices) {
      updateSnapToOffsets(ctx);
    }
  }, [snapToIndices]);
  React2.useLayoutEffect(
    () => initializeStateVars(true),
    [
      contentInset == null ? void 0 : contentInset.bottom,
      contentInset == null ? void 0 : contentInset.top,
      dataKey,
      dataVersion,
      horizontal,
      memoizedLastItemKeys,
      numColumnsProp,
      nextScrollAxisGap,
      stylePaddingBottomState,
      stylePaddingTopState,
      useAlignItemsAtEndPadding
    ]
  );
  const previousContentInsetTop = React2.useRef(contentInset == null ? void 0 : contentInset.top);
  React2.useLayoutEffect(() => {
    var _a2, _b2;
    const prevTop = Math.max(0, (_a2 = previousContentInsetTop.current) != null ? _a2 : 0);
    const didChange = previousContentInsetTop.current !== (contentInset == null ? void 0 : contentInset.top);
    previousContentInsetTop.current = contentInset == null ? void 0 : contentInset.top;
    if (didChange && Platform.OS === "ios" && !horizontal && !state.contentInsetOverride && !state.isDragging && !state.isMomentumScrolling) {
      const offset = -getContentInsetTop(ctx);
      if (!state.didFinishInitialScroll && !initialScrollAtEnd && !hasInitialScrollIndex && !hasInitialScrollOffset && ((_b2 = state.initialScroll) == null ? void 0 : _b2.kind) === "offset" && state.initialScroll && (!state.scrollingTo || state.scrollingTo.isInitialScroll)) {
        state.initialScroll.contentOffset = offset;
        advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
      } else if (state.didFinishInitialScroll && !state.scrollingTo && Math.abs(state.scroll + prevTop) < 1) {
        scrollTo(ctx, { animated: false, offset });
      }
    }
  }, [contentInset == null ? void 0 : contentInset.top]);
  React2.useLayoutEffect(() => {
    checkThresholds(ctx);
  }, [maintainScrollAtEndThreshold]);
  React2.useLayoutEffect(() => {
    if (!maintainScrollAtEndConfig) {
      finishMaintainScrollAtEnd(ctx);
    } else if (peek$(ctx, "isFollowingEnd")) {
      doMaintainScrollAtEnd(ctx);
    }
  }, [!!maintainScrollAtEndConfig]);
  const previousAlwaysRenderIndices = React2.useRef(alwaysRenderIndices.key);
  React2.useLayoutEffect(() => {
    const didPinsChange = previousAlwaysRenderIndices.current !== alwaysRenderIndices.key;
    previousAlwaysRenderIndices.current = alwaysRenderIndices.key;
    const {
      didColumnsChange,
      didDataChange,
      isFirst,
      props: { data }
    } = state;
    const didAllocateContainers = getDataLength(state) > 0 && doInitialAllocateContainers(ctx);
    if (!didAllocateContainers && !isFirst && (didDataChange || didColumnsChange)) {
      checkResetContainers(ctx, data, {
        didColumnsChange
      });
    }
    if ((didPinsChange || haveStickyHeadersChanged(state)) && !didDataChange && !didColumnsChange && !isFirst) {
      state.scrollForNextCalculateItemsInView = void 0;
      calculateItemsInView(ctx);
    }
    if (didDataChange) {
      state.dataChangeKeyExtractorChanged = false;
      state.dataSourceNeedsReset = false;
      state.dataSourceAnchorPositions = void 0;
      state.dataSourceMutationApplied = false;
      state.dataSourceResetReason = void 0;
      state.pendingDataComparison = void 0;
      state.pendingDataSourceBatches = void 0;
    }
    state.didColumnsChange = false;
    state.didDataChange = false;
    state.isFirst = false;
  }, [
    dataProp,
    dataKey,
    dataSource,
    dataSourceRevision,
    dataVersion,
    horizontal,
    numColumnsProp,
    nextScrollAxisGap,
    alwaysRenderIndices.key,
    state.props.stickyHeaderIndicesSet
  ]);
  const previousGetFixedItemSize = React2.useRef(getFixedItemSize);
  React2.useLayoutEffect(() => {
    var _a2, _b2;
    const hadFixedItemSize = !!previousGetFixedItemSize.current;
    previousGetFixedItemSize.current = getFixedItemSize;
    if (!isFirstLocal && !preparesFreshArray && (getFixedItemSize || hadFixedItemSize)) {
      invalidateFixedItemSizes(state);
      state.containerSyncAdjust = void 0;
      state.scrollForNextCalculateItemsInView = void 0;
      (_a2 = state.triggerCalculateItemsInView) == null ? void 0 : _a2.call(state, {
        doMVCP: true,
        forceFullItemPositions: true,
        refreshFixedSizes: true
      });
      if ((_b2 = state.props.maintainScrollAtEnd) == null ? void 0 : _b2.onItemLayout) doMaintainScrollAtEnd(ctx);
    }
  }, [!!getFixedItemSize, extraData]);
  React2.useLayoutEffect(() => {
    var _a2;
    set$(ctx, "extraData", extraData);
    const didToggleOverride = prevHasOverrideItemLayout.current !== hasOverrideItemLayout;
    prevHasOverrideItemLayout.current = hasOverrideItemLayout;
    if (!preparesFreshArray && (hasOverrideItemLayout || didToggleOverride) && numColumnsProp > 1) {
      (_a2 = state.triggerCalculateItemsInView) == null ? void 0 : _a2.call(state, { forceFullItemPositions: true });
    }
  }, [extraData, hasOverrideItemLayout, numColumnsProp]);
  React2.useEffect(() => {
    if (!onMetricsChange) {
      return;
    }
    let lastMetrics;
    const emitMetrics = () => {
      var _a2, _b2;
      const metrics = {
        footerSize: peek$(ctx, "footerSize") || 0,
        headerSize: peek$(ctx, "headerSize") || 0
      };
      if (!lastMetrics || metrics.headerSize !== lastMetrics.headerSize || metrics.footerSize !== lastMetrics.footerSize) {
        lastMetrics = metrics;
        (_b2 = (_a2 = state.props).onMetricsChange) == null ? void 0 : _b2.call(_a2, metrics);
      }
    };
    emitMetrics();
    const unsubscribe = [listen$(ctx, "headerSize", emitMetrics), listen$(ctx, "footerSize", emitMetrics)];
    return () => {
      for (const unsub of unsubscribe) {
        unsub();
      }
    };
  }, [ctx, !!onMetricsChange]);
  React2.useEffect(() => {
    const hadViewabilityConsumers = hasViewabilityConsumers(ctx);
    const didViewabilityConfigChange = !areViewabilityConfigsEqual(previousViewabilityConfigRef.current, viewabilityConfig) || !areViewabilityConfigPairsEqual(previousViewabilityConfigPairsRef.current, viewabilityConfigCallbackPairs);
    previousViewabilityConfigRef.current = viewabilityConfig;
    previousViewabilityConfigPairsRef.current = viewabilityConfigCallbackPairs;
    const viewability = setupViewability(
      { onViewableItemsChanged, viewabilityConfig, viewabilityConfigCallbackPairs },
      ctx
    );
    state.viewabilityConfigCallbackPairs = viewability;
    state.scrollForNextCalculateItemsInView = void 0;
    const hasViewabilityConsumersNow = hasViewabilityConsumers(ctx, viewability);
    if (!hadViewabilityConsumers && hasViewabilityConsumersNow) {
      resetViewabilityTimers(ctx);
    }
    if (!hadViewabilityConsumers && hasViewabilityConsumersNow || didViewabilityConfigChange && (onFirstVisibleItemChanged || hasViewabilityConsumersNow)) {
      requestViewabilityRecalculation(ctx);
    }
  }, [viewabilityConfig, viewabilityConfigCallbackPairs, onViewableItemsChanged]);
  useInit(() => {
    if (!IsNewArchitecture || state.hasEstimatedInitialLayout) {
      doInitialAllocateContainers(ctx);
    }
  });
  React2.useImperativeHandle(forwardedRef, () => createImperativeHandle(ctx, scheduleImperativeScrollCommit), []);
  React2.useEffect(() => {
    if (hasViewabilityConsumers(ctx)) requestViewabilityRecalculation(ctx);
  }, [ctx]);
  React2.useLayoutEffect(() => {
    var _a2;
    (_a2 = state.runPendingScrollToEnd) == null ? void 0 : _a2.call(state);
  });
  React2.useEffect(() => {
    if (Platform.OS !== "web" || usesBootstrapInitialScroll) {
      return;
    }
    advanceCurrentInitialScrollSession(ctx);
  }, [ctx, usesBootstrapInitialScroll]);
  const fns = React2.useMemo(
    () => ({
      getRenderedItem: (key, containerId, onReadIndex) => getRenderedItem(ctx, key, containerId, onReadIndex),
      onMomentumScrollBegin: (event) => {
        var _a2, _b2;
        state.isMomentumScrolling = true;
        set$(ctx, "isScrollActive", true);
        armUserScrollSettle(ctx);
        (_b2 = (_a2 = state.props).onMomentumScrollBegin) == null ? void 0 : _b2.call(_a2, event);
      },
      onMomentumScrollEnd: (event) => {
        var _a2, _b2;
        onScroll(ctx, event, false);
        settleUserScroll(ctx);
        checkFinishedScrollFallback(ctx);
        (_b2 = (_a2 = state.props).onMomentumScrollEnd) == null ? void 0 : _b2.call(_a2, event);
      },
      onScroll: (event) => onScroll(ctx, event),
      onScrollBeginDrag: (event) => {
        var _a2, _b2, _c2, _d2;
        state.isMomentumScrolling = false;
        state.userScrollContentSize = void 0;
        state.scheduledWork.cancel("endFollowRearm");
        state.isDragging = true;
        if (state.initialScrollAnchor) clearInitialScrollAnchor(state);
        recordViewabilityInteraction(ctx);
        interruptUserScroll(ctx);
        (_b2 = (_a2 = state.props).onUserScroll) == null ? void 0 : _b2.call(_a2);
        prepareReachedEdgeForNextUserScroll(ctx);
        (_d2 = (_c2 = state.props).onScrollBeginDrag) == null ? void 0 : _d2.call(_c2, event);
      },
      onScrollEnd: () => prepareReachedEdgeForNextUserScroll(ctx),
      onScrollEndDrag: (event) => {
        var _a2, _b2;
        onScroll(ctx, event, false);
        state.isDragging = false;
        syncScrollActive(ctx);
        state.userScrollContentSize = getContentSize(ctx);
        armUserScrollSettle(ctx);
        (_b2 = (_a2 = state.props).onScrollEndDrag) == null ? void 0 : _b2.call(_a2, event);
      }
    }),
    []
  );
  const scrollHandler = useStickyScrollHandler(
    stickyHeaderIndices,
    horizontal,
    ctx,
    fns.onScroll,
    combinedRef,
    !!renderScrollComponent && !nativeAnimatedScrollViewInternal
  );
  const refreshControlElement = refreshControl;
  const adapter = IsNewArchitecture && Platform.OS !== "web" && !horizontal && numColumnsProp === 1 ? synchronous : void 0;
  const Controller = React2.useMemo(() => adapter == null ? void 0 : adapter.getController(), [adapter]);
  const sticky = state.props.stickyHeaderIndicesSet;
  const rowConfig = React2.useMemo(() => ({ sticky, synchronous: !!Controller }), [sticky, Controller]);
  return /* @__PURE__ */ React2__namespace.createElement(RowConfigContext.Provider, { value: rowConfig }, /* @__PURE__ */ React2__namespace.createElement(
    ListComponent,
    {
      ...scrollHandler,
      ...restProps,
      ...Controller && (adapter == null ? void 0 : adapter.getScrollViewNativeID) ? { nativeID: adapter.getScrollViewNativeID(restProps.nativeID) } : void 0,
      alignItemsAtEnd,
      autoscrollToTopThreshold: typeof maintainVisibleContentPositionProp === "object" ? maintainVisibleContentPositionProp == null ? void 0 : maintainVisibleContentPositionProp.autoscrollToTopThreshold : void 0,
      canRender,
      contentContainerStyle,
      contentInset,
      flowColumns: IsNewArchitecture && !horizontal && numColumnsProp > 1 && !getFixedItemSize && !overrideItemLayout && !positionComponentInternal && !(stickyHeaderIndices == null ? void 0 : stickyHeaderIndices.length) ? numColumnsProp : void 0,
      freshDataTransitionEpoch: state.freshDataTransitionEpoch,
      getRenderedItem: fns.getRenderedItem,
      horizontal,
      initialContentOffset,
      ListEmptyComponent: dataLength === 0 ? ListEmptyComponent : void 0,
      ListFooterComponent,
      ListFooterComponentStyle,
      ListHeaderComponent,
      onInternalScrollBeginDrag: fns.onScrollBeginDrag,
      onInternalScrollEnd: fns.onScrollEnd,
      onInternalScrollEndDrag: fns.onScrollEndDrag,
      onLayout,
      onLayoutFooter,
      onMomentumScrollBegin: fns.onMomentumScrollBegin,
      onMomentumScrollEnd: fns.onMomentumScrollEnd,
      recycleItems,
      refreshControl: refreshControlElement ? stylePaddingTopState > 0 ? React2__namespace.cloneElement(refreshControlElement, {
        progressViewOffset: ((_q = refreshControlElement.props.progressViewOffset) != null ? _q : 0) + stylePaddingTopState
      }) : refreshControlElement : onRefresh && /* @__PURE__ */ React2__namespace.createElement(
        ReactNative.RefreshControl,
        {
          onRefresh,
          progressViewOffset: (progressViewOffset || 0) + stylePaddingTopState,
          refreshing: !!refreshing
        }
      ),
      renderScrollComponent,
      scrollAdjustHandler: (_r = refState.current) == null ? void 0 : _r.scrollAdjustHandler,
      scrollElement: scrollElementResolved,
      scrollEventThrottle: 0,
      snapToIndices,
      stickyHeaderIndices,
      style,
      useWindowScroll: useWindowScrollResolved
    }
  ), Controller && /* @__PURE__ */ React2__namespace.createElement(SynchronousScroll, { Controller, ctx, generation: dataChangeEpoch }), ENABLE_DEBUG_VIEW);
});
function normalizeNumColumnsProp(numColumns) {
  let normalizedNumColumns = numColumns != null ? numColumns : 1;
  if (!Number.isInteger(normalizedNumColumns) || normalizedNumColumns < 1) {
    warnDevOnce(
      "invalid-numColumns",
      `numColumns must be a positive integer. Received ${numColumns}; using 1 instead.`
    );
    normalizedNumColumns = 1;
  }
  return normalizedNumColumns;
}

// src/entrypoints/shared.ts
var LegendListRuntime = LegendList;
var internal = {
  getComponent,
  getStickyPushLimit,
  IsNewArchitecture,
  POSITION_OUT_OF_VIEW,
  peek$,
  typedForwardRef,
  typedMemo,
  useArr$,
  useCombinedRef,
  useLatestRef,
  useStableRenderComponent,
  useStateContext
};

// src/react-native.ts
var LegendList3 = LegendListRuntime;
var internal2 = internal;

exports.LegendList = LegendList3;
exports.internal = internal2;
exports.useAdaptiveRender = useAdaptiveRender;
exports.useAdaptiveRenderChange = useAdaptiveRenderChange;
exports.useIsLastItem = useIsLastItem;
exports.useListScrollSize = useListScrollSize;
exports.useRecyclingEffect = useRecyclingEffect;
exports.useRecyclingState = useRecyclingState;
exports.useSyncLayout = useSyncLayout;
exports.useViewability = useViewability;
exports.useViewabilityAmount = useViewabilityAmount;

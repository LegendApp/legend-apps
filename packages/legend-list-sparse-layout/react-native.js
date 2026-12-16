'use strict';

var React16 = require('react');
var ReactNative = require('react-native');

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

var React16__namespace = /*#__PURE__*/_interopNamespace(React16);
var ReactNative__namespace = /*#__PURE__*/_interopNamespace(ReactNative);

// src/components/LegendList.tsx

// src/core/IndexedData.ts
var ArrayDataAdapter = class {
  constructor(array, keyExtractor) {
    this.array = array;
    this.keyExtractor = keyExtractor;
  }
  getItem(index2) {
    return index2 >= 0 && index2 < this.array.length ? this.array[index2] : void 0;
  }
  getKey(index2) {
    return this.keyExtractor ? this.keyExtractor(this.array[index2], index2) : index2;
  }
  getLength() {
    return this.array.length;
  }
};
var DataSourceAdapter = class {
  constructor(source) {
    this.source = source;
  }
  getRevision() {
    return this.subscription?.revision ?? this.source.getRevision();
  }
  getIndex(key2, length) {
    const index2 = this.source.getIndex?.(key2);
    if (index2 !== void 0 && Number.isInteger(index2) && index2 >= 0 && index2 < length && this.getKey(index2) === key2) {
      return index2;
    }
  }
  getItem(index2) {
    return index2 >= 0 && index2 < this.getLength() ? this.source.getItem(index2) : void 0;
  }
  getKey(index2) {
    return this.source.getKey(index2);
  }
  getLength() {
    return this.subscription?.length ?? this.source.getLength();
  }
};
function resolveIndexedData(previous, data2, dataSource, keyExtractor) {
  if (dataSource) {
    return previous?.source === dataSource ? previous : new DataSourceAdapter(dataSource);
  }
  return previous?.array === data2 && previous.keyExtractor === keyExtractor ? previous : new ArrayDataAdapter(data2, keyExtractor);
}
function getDataItem(state, index2, containerId) {
  const data2 = state.indexedData;
  if (containerId !== void 0 && data2.source) {
    const item = state.T[containerId]?.item;
    if (item?.dataSource === data2.source && item.itemIndex === index2 && (item.g === state.g || state.U?.batches))
      return item.itemData;
  }
  return data2.getItem(index2);
}
function getDataKey(state, index2) {
  return state.indexedData.getKey(index2);
}
function getDataLength(state) {
  return state.indexedData.getLength();
}
function findIndexForKey(state, key2) {
  const data2 = state.indexedData;
  const length = data2.getLength();
  const prepared = state.indexByKey.get(key2);
  if (prepared !== void 0 && prepared < length && data2.getKey(prepared) === key2) {
    return prepared;
  }
  if (data2.source) return data2.getIndex(key2, length);
  if (!data2.keyExtractor) {
    const index2 = Number(key2);
    return Number.isInteger(index2) && String(index2) === key2 && index2 >= 0 && index2 < length ? index2 : void 0;
  }
  for (let index2 = 0; index2 < length; index2++) {
    if (data2.getKey(index2) === key2) return index2;
  }
}
var createAnimatedValue = (value) => new ReactNative.Animated.Value(value);

// src/state/state.tsx
var ContextState = /* @__PURE__ */ React16__namespace.createContext(null);
var ContainerStyleContext = /* @__PURE__ */ React16__namespace.createContext(void 0);
var SIGNAL_NAMES_SEPARATOR = "\0";
function StateProvider({ children }) {
  const [value] = React16__namespace.useState(() => ({
    animatedScrollY: createAnimatedValue(0),
    columnWrapperStyle: void 0,
    listeners: /* @__PURE__ */ new Map(),
    Sa: /* @__PURE__ */ new Map(),
    qa: /* @__PURE__ */ new Map(),
    Ta: /* @__PURE__ */ new Map(),
    da: /* @__PURE__ */ new Map(),
    ra: void 0,
    Ea: /* @__PURE__ */ new Map(),
    scrollAxisGap: 0,
    state: void 0,
    values: /* @__PURE__ */ new Map([
      ["a" /* alignItemsAtEndPadding */, 0],
      ["b" /* containerLayoutEpoch */, 0],
      ["k" /* stylePaddingTop */, 0],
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
      ["c" /* scrollAdjustPending */, 0]
    ]),
    viewRefs: /* @__PURE__ */ new Map()
  }));
  return /* @__PURE__ */ React16__namespace.createElement(ContextState.Provider, { value }, children);
}
function useStateContext() {
  return React16__namespace.useContext(ContextState);
}
function createSignalStore(ctx, names) {
  let snapshot = [];
  return {
    get: () => {
      if (!ctx) return snapshot;
      let next = snapshot;
      for (let i = 0; i < names.length; i++) {
        const value = peek$(ctx, names[i]);
        if (i >= snapshot.length || !Object.is(value, snapshot[i])) {
          if (next === snapshot) next = snapshot.slice();
          next[i] = value;
        }
      }
      snapshot = next;
      return snapshot;
    },
    subscribe: (cb) => {
      if (!ctx) return () => {
      };
      for (const name of names) addListener(ctx.listeners, name, cb);
      return () => {
        for (const name of names) ctx.listeners.get(name)?.delete(cb);
      };
    }
  };
}
function addListener(map, name, cb) {
  let subscribers2 = map.get(name);
  if (!subscribers2) {
    subscribers2 = /* @__PURE__ */ new Set();
    map.set(name, subscribers2);
  }
  subscribers2.add(cb);
  return subscribers2;
}
function listen$(ctx, signalName, cb) {
  const subscribers2 = addListener(ctx.listeners, signalName, cb);
  return () => subscribers2.delete(cb);
}
function peek$(ctx, signalName) {
  const { values } = ctx;
  return values.get(signalName);
}
function set$(ctx, signalName, value, deferred) {
  const { listeners, values } = ctx;
  if (!Object.is(values.get(signalName), value)) {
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
function subscribeToKey(map, key2, cb, onEmpty) {
  const listeners = addListener(map, key2, cb);
  return () => {
    if (listeners.delete(cb) && !listeners.size) {
      map.delete(key2);
      onEmpty?.();
    }
  };
}
function listenPosition$(ctx, key2, cb) {
  return subscribeToKey(ctx.Ea, key2, cb, () => ctx.state.layout?.Ua?.delete(key2));
}
function notifyPosition$(ctx, key2, offset) {
  var _a;
  const listeners = ctx.Ea.get(key2);
  if (!listeners) return;
  const layout = ctx.state.layout;
  if (layout) {
    if (offset === void 0) {
      layout.Ua?.delete(key2);
    } else {
      layout[_a = "Ua"] ?? (layout[_a] = /* @__PURE__ */ new Map());
      const offsets = layout.Ua;
      if (offsets.get(key2) === offset) return;
      offsets.set(key2, offset);
    }
  }
  for (const listener of listeners) listener(offset);
}
function useArr$(signalNames) {
  const ctx = React16__namespace.useContext(ContextState);
  const key2 = signalNames.join(SIGNAL_NAMES_SEPARATOR);
  const { subscribe, get } = React16__namespace.useMemo(
    () => createSignalStore(ctx, key2.split(SIGNAL_NAMES_SEPARATOR)),
    [ctx, key2]
  );
  return React16__namespace.useSyncExternalStore(subscribe, get, get);
}
function useSelector$(signalName, selector) {
  const ctx = React16__namespace.useContext(ContextState);
  const { get, subscribe } = React16__namespace.useMemo(
    () => ({
      get: () => ctx?.values.get(signalName),
      subscribe: (cb) => ctx ? listen$(ctx, signalName, cb) : () => {
      }
    }),
    [ctx, signalName]
  );
  const read = selector ? () => selector(get()) : get;
  return React16__namespace.useSyncExternalStore(subscribe, read, read);
}

// src/utils/devEnvironment.ts
var hasProcessEnv = typeof process !== "undefined" && typeof process.env === "object" && !!process.env;
function readMode() {
  try {
    return process.env.NODE_ENV ?? (hasProcessEnv ? process.env.MODE : void 0);
  } catch {
    return void 0;
  }
}
var mode = readMode();
var IS_DEV = typeof mode === "string" ? mode.toLowerCase() !== "production" : typeof __DEV__ !== "undefined" && __DEV__;

// src/state/slotSignals.ts
// @__NO_SIDE_EFFECTS__
function slotSignalName(prefix) {
  const names = [];
  return (slot) => {
    if (slot >= 512) return `${prefix}${slot}`;
    names[slot] ?? (names[slot] = `${prefix}${slot}`);
    return names[slot];
  };
}
var key = /* @__PURE__ */ slotSignalName("containerItemKey");
var data = /* @__PURE__ */ slotSignalName("l" /* slotData */);
var index = /* @__PURE__ */ slotSignalName("m" /* slotIndex */);
var position = /* @__PURE__ */ slotSignalName("containerPosition");
var column = /* @__PURE__ */ slotSignalName("n" /* slotColumn */);
var span = /* @__PURE__ */ slotSignalName("o" /* slotSpan */);
var layoutReady = /* @__PURE__ */ slotSignalName("containerLayoutReady");
var dataVersion = /* @__PURE__ */ slotSignalName("p" /* slotDataVersion */);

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
  const axisPadding = type === "Left" || type === "Right" ? s.paddingHorizontal : s.paddingVertical;
  return s[`padding${type}`] ?? axisPadding ?? s.padding ?? 0;
}
function extractPadding(style, contentContainerStyle, type) {
  return getPadding(style, type) + getPadding(contentContainerStyle, type);
}
function findContainerId(ctx, key2) {
  const directMatch = ctx.state?.M?.get(key2);
  if (directMatch !== void 0) {
    return directMatch;
  }
  const numContainers = peek$(ctx, "numContainers");
  for (let i = 0; i < numContainers; i++) {
    const itemKey = peek$(ctx, key(i));
    if (itemKey === key2) {
      return i;
    }
  }
  return -1;
}
function useDevChecks(ctx, props) {
  const { anchoredEndSpace, numColumns, renderScrollComponent, scrollElement, useWindowScroll } = props;
  if (props.recycleItems === void 0) {
    warnDevOnce(
      "recycleItems-omitted",
      "recycleItems was not provided, so it defaults to false. Set recycleItems explicitly to true for better performance with recycling-aware rows, or false to preserve remount-on-reuse behavior."
    );
  }
  const hasAnchoredEndSpace = !!anchoredEndSpace;
  React16.useEffect(() => globalThis.__LEGEND_LIST_DEV_HOOK__?.(ctx), [ctx]);
  React16.useEffect(() => {
    if (hasAnchoredEndSpace && (numColumns ?? 1) > 1) {
      warnDevOnce(
        "anchoredEndSpaceNumColumns",
        "anchoredEndSpace is only supported when numColumns is 1. Using it with multiple columns may produce incorrect anchored spacing."
      );
    }
    if ((useWindowScroll || scrollElement !== void 0) && renderScrollComponent) {
      warnDevOnce(
        "useWindowScrollRenderScrollComponent",
        "useWindowScroll and scrollElement are not supported when renderScrollComponent is provided."
      );
    }
  }, [hasAnchoredEndSpace, numColumns, renderScrollComponent, scrollElement, useWindowScroll]);
  React16.useEffect(() => {
    const { state } = ctx;
    return;
  }, [ctx]);
}
function scheduleViewabilityConfigWarning(ctx, configId) {
  let cancelled = false;
  Promise.resolve().then(() => {
    if (cancelled || !ctx.state) return;
    const pairs = ctx.state._;
    const name = configId === void 0 ? "useViewabilityAmount" : "useViewability";
    if (!pairs?.length) {
      warnDevOnce(
        `${name}-missing-viewability-config`,
        `${name} requires viewability to be configured on the owning LegendList. Add viewabilityConfig with a visibility threshold.`
      );
    } else if (configId !== void 0 && !pairs.some((pair) => pair.viewabilityConfig.id === configId)) {
      const description = configId ? ` for configId "${configId}"` : "";
      warnDevOnce(
        `useViewability-missing-viewability-config-${configId}`,
        `useViewability${description} requires a matching viewabilityConfig.id on the owning LegendList. Add an id to viewabilityConfig and pass the same id to useViewability.`
      );
    }
  });
  return () => {
    cancelled = true;
  };
}
var devChecks = IS_DEV && (hasProcessEnv ? process.env.NODE_ENV !== "production" : typeof __DEV__ !== "undefined" && __DEV__) ? {
  bootstrapAborted() {
    console.warn("LegendList bootstrap initial scroll aborted after exceeding convergence bounds.");
  },
  changedKeyExtractor() {
    warnDevOnce(
      "keyExtractor-identity-changed",
      "keyExtractor changed identity without a data change. Pass a stable keyExtractor because item identity is only recomputed during data changes."
    );
  },
  duplicateConfig() {
    warnDevOnce(
      "viewability-duplicate-config-id",
      "Each viewability config must have a unique id when using multiple configs."
    );
  },
  gapClasses(contentContainerClassName, scrollViewClassNameProp) {
    if (/(?:^|\s)(?:[a-z0-9_-]+:)*gap(?:-[xy])?-(?:\[[^\]]+\]|[^\s]+)/.test(
      `${contentContainerClassName ?? ""} ${scrollViewClassNameProp ?? ""}`
    )) {
      warnDevOnce(
        "className-gap",
        "className/contentContainerClassName gap classes are not supported in LegendList because it needs to use exact values internally. Use contentContainerStyle={{ gap: ... }} or columnWrapperStyle instead."
      );
    }
  },
  invalidColumns(numColumns) {
    warnDevOnce(
      "invalid-numColumns",
      `numColumns must be a positive integer. Received ${numColumns}; using 1 instead.`
    );
  },
  invalidLayoutSize(size, fallback) {
    warnDevOnce(
      "invalid-layout-size",
      `Item sizes must be finite non-negative numbers. Received ${size}; using ${fallback} instead.`
    );
  },
  missingKeyExtractor() {
    warnDevOnce(
      "keyExtractor",
      "Without a keyExtractor, measured sizes stay with their index. Appends keep layout, but inserts, removals, and reorders move content to rows with the wrong size. Pass a keyExtractor that returns a stable unique id."
    );
  },
  poolExhausted(numContainers, numContainersPooled, numNeeded, nextNewContainerIndex) {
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
  },
  resetDataSource(invalid, reset) {
    warnDevOnce(
      invalid ? "data-source-safe-reset" : "data-source-key-reset",
      `Resetting data-source state because ${reset}.`
    );
  },
  scheduleViewabilityConfigWarning,
  useDevChecks,
  zeroLength(horizontal) {
    warnDevOnce(
      "height0",
      `List ${horizontal ? "width" : "height"} is 0. You may need to set a style or \`flex: \` for the list, because children are absolutely positioned.`
    );
  }
} : void 0;
var PixelRatio = ReactNative.PixelRatio;
var Platform = { OS: ReactNative.Platform.OS };
var PlatformAdjustBreaksScroll = Platform.OS === "android" || Platform.OS === "macos";

// src/utils/layoutMeasurement.ts
var FLOATING_POINT_SLACK = 0.01;
function getMeasuredItemSize(size, known) {
  if (known !== void 0 && Math.abs(size - known) <= 1 / PixelRatio.get() + FLOATING_POINT_SLACK) return known;
  return Platform.OS === "android" ? size : roundSize(size);
}
function normalizeLayoutSize(size, fallback = 0) {
  if (!Number.isFinite(size) || size < 0) {
    devChecks?.invalidLayoutSize(size, fallback);
    return fallback;
  }
  return size;
}
function getLayoutStorePropEstimatedSize(ctx) {
  return (ctx.state.props.estimatedItemSize ?? 100) + ctx.scrollAxisGap;
}
function resolveFixedItemSize(state, index2, data2, resolved) {
  const { getFixedItemSize, getItemType } = state.props;
  if (resolved && resolved.getFixedItemSize === getFixedItemSize) return resolved.fixedItemSize;
  const size = data2 === void 0 ? void 0 : getFixedItemSize?.(data2, index2, resolved?.itemType ?? getItemType?.(data2, index2) ?? "");
  if (resolved) {
    resolved.getFixedItemSize = getFixedItemSize;
    resolved.fixedItemSize = size;
  }
  return size;
}
function recordItemSize(state, key2, size, fixed) {
  var _a;
  if (state.sizes.size) state.sizes.delete(key2);
  state.l.set(key2, size);
  if (fixed) {
    state[_a = "ja"] ?? (state[_a] = /* @__PURE__ */ new Set());
    state.ja.add(key2);
  } else state.ja?.delete(key2);
}
function forgetItemSize(state, key2) {
  state.l.delete(key2);
  state.sizes.delete(key2);
  state.ja?.delete(key2);
}
function resolveFixedItemLayoutSize(ctx, index2, data2, key2, resolved) {
  const size = resolveFixedItemSize(ctx.state, index2, data2, resolved);
  if (size === void 0) return;
  const layoutSize = normalizeLayoutSize(normalizeLayoutSize(size) + ctx.scrollAxisGap);
  if (key2 !== void 0) recordItemSize(ctx.state, key2, layoutSize, true);
  return layoutSize;
}

// src/core/containerItemMetadata.ts
function createContainerAllocation(state, itemIndex) {
  return createContainerItemMetadata(state, itemIndex, state.indexedData.getItem(itemIndex));
}
function getContainerSlot(state, id) {
  var _a;
  (_a = state.T)[id] ?? (_a[id] = { generation: 0 });
  return state.T[id];
}
function createContainerItemMetadata(state, itemIndex, itemData, itemType = itemData === void 0 ? void 0 : state.props.getItemType?.(itemData, itemIndex)) {
  const { data: data2, dataSource, getItemType } = state.props;
  return {
    containerIndex: -1,
    data: data2,
    g: state.g,
    dataSource,
    getItemType,
    itemData,
    itemIndex,
    itemType: getItemType ? itemType ?? "" : itemType
  };
}
function updateContainerItemMetadata(state, containerId, itemIndex, itemData) {
  const { getItemType } = state.props;
  const slot = getContainerSlot(state, containerId);
  const previousMetadata = slot.item;
  if (previousMetadata?.g === state.g && previousMetadata.getItemType === getItemType && previousMetadata.itemData === itemData && previousMetadata.itemIndex === itemIndex) {
    return previousMetadata;
  }
  slot.item = createContainerItemMetadata(state, itemIndex, itemData);
  return slot.item;
}
function resolveContainerItemMetadata(state, containerId, itemIndex, itemData) {
  const metadata = updateContainerItemMetadata(state, containerId, itemIndex, itemData);
  resolveFixedItemSize(state, itemIndex, itemData, metadata);
  return metadata;
}
function clearItemSizeHistory(state, mode2 = "full") {
  if (mode2 === "full") {
    state.sizes.clear();
    state.ja?.clear();
  } else if (state.layout) {
    for (const [key2, size] of state.l) state.sizes.set(key2, size);
  }
  state.l.clear();
  state.ya = {};
  invalidateFixedItemSizes(state);
}
function clearChangedFixedSizes(state, previous) {
  const keys = state.ja;
  if (!keys?.size) return;
  const data2 = state.props.data;
  for (const key2 of keys) {
    const i = state.indexByKey.get(key2);
    if (previous && i !== void 0 && i < data2.length && previous[i] === data2[i]) continue;
    forgetItemSize(state, key2);
  }
}
function invalidateFixedItemSizes(state) {
  clearChangedFixedSizes(state);
  if (state.props.getFixedItemSize) {
    const data2 = state.indexedData;
    for (const key2 of state.l.keys()) {
      const index2 = findIndexForKey(state, key2);
      if (index2 === void 0) continue;
      if (resolveFixedItemSize(state, index2, data2.getItem(index2)) !== void 0) forgetItemSize(state, key2);
    }
  }
  for (const slot of state.T) {
    const metadata = slot?.item;
    if (!metadata) continue;
    metadata.getFixedItemSize = void 0;
    metadata.fixedItemSize = void 0;
  }
}
function invalidateContainerMeasurements(state) {
  for (const slot of state.T) {
    if (!slot) continue;
    slot.generation++;
    slot.item = void 0;
  }
}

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
function getNativeHorizontalRTLScrollType(state) {
  return state?.za ?? ("inverted");
}
function isHorizontalRTL(state) {
  return isHorizontalRTLProps(state?.props);
}
function isHorizontalRTLProps(props) {
  return !!props?.horizontal && (props.rtl ?? !!ReactNative.I18nManager.isRTL);
}
function getStylePaddingEnd(props) {
  if (!props?.horizontal) {
    return props?.stylePaddingBottom || 0;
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
  return Math.max(0, listSize - logicalPosition - itemSize);
}
function toNativeHorizontalOffset(state, logicalOffset, contentWidth) {
  if (!state || !isHorizontalRTL(state)) {
    return logicalOffset;
  }
  const maxOffset = getHorizontalMaxOffset(state, contentWidth);
  const clampedLogicalOffset = clampHorizontalOffset(logicalOffset, maxOffset);
  const mode2 = getNativeHorizontalRTLScrollType(state);
  if (mode2 === "negative") {
    return clampedLogicalOffset === 0 ? 0 : -clampedLogicalOffset;
  }
  if (mode2 === "inverted") {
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
  let mode2 = getNativeHorizontalRTLScrollType(state);
  if (rawOffset < 0 && true) {
    mode2 = "negative";
  }
  if (mode2 === "negative") {
    return clampHorizontalOffset(-rawOffset, maxOffset);
  }
  if (mode2 === "inverted" && maxOffset !== void 0) {
    return clampHorizontalOffset(maxOffset - rawOffset, maxOffset);
  }
  return clampHorizontalOffset(rawOffset, maxOffset);
}
function toLogicalHorizontalOffset(state, rawOffset, contentWidth) {
  if (!isHorizontalRTL(state)) {
    state.za = void 0;
    return rawOffset;
  }
  const maxOffset = getHorizontalMaxOffset(state, contentWidth);
  const mode2 = getNativeHorizontalRTLScrollType(state);
  if (rawOffset < 0 || mode2 === "negative") {
    state.za = "negative";
    return clampHorizontalOffset(-rawOffset, maxOffset);
  }
  if (maxOffset === void 0) {
    return rawOffset;
  }
  const normalOffset = rawOffset;
  const invertedOffset = maxOffset - rawOffset;
  if (!Number.isFinite(invertedOffset)) {
    state.za = "normal";
    return normalOffset;
  }
  const previousMode = state.za;
  if (previousMode === "inverted") {
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  if (previousMode === "normal") {
    return clampHorizontalOffset(normalOffset, maxOffset);
  }
  if (!state.ka) {
    state.za = "inverted";
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  const referenceScroll = state.scroll;
  const distanceNormal = Math.abs(normalOffset - referenceScroll);
  const distanceInverted = Math.abs(invertedOffset - referenceScroll);
  const useInverted = distanceInverted + 0.5 < distanceNormal;
  state.za = useInverted ? "inverted" : "normal";
  return clampHorizontalOffset(useInverted ? invertedOffset : normalOffset, maxOffset);
}

// src/state/getContentInsetEnd.ts
function getContentInsetEnd(ctx, contentInsetEndAdjustmentOverride) {
  const state = ctx.state;
  const { props } = state;
  const horizontal = props.horizontal;
  const contentInset = Platform.OS === "ios" ? props.contentInset : void 0;
  const baseInset = contentInset ?? state.nativeContentInset;
  const contentInsetEndAdjustment = Math.max(
    0,
    contentInsetEndAdjustmentOverride ?? props.contentInsetEndAdjustment ?? 0
  );
  const anchoredEndInset = props.anchoredEndSpace ? peek$(ctx, "anchoredEndSpaceSize") || 0 : 0;
  const overrideInset = state.contentInsetOverride ?? void 0;
  const mergedInset = overrideInset ? { bottom: 0, left: 0, right: 0, ...baseInset, ...overrideInset } : baseInset;
  const endInset = ((horizontal ? getHorizontalInsetEnd(state, mergedInset) : mergedInset?.bottom) || 0) + contentInsetEndAdjustment;
  return props.anchoredEndSpaceOwner === "list" && !isHorizontalRTL(state) ? endInset + anchoredEndInset : Math.max(endInset, anchoredEndInset);
}

// src/state/getContentSize.ts
function getContentSize(ctx, includeContentContainerMinSize = true) {
  const { values, state } = ctx;
  const stylePaddingStart = state.props.horizontal ? state.props.stylePaddingLeft || 0 : values.get("k" /* stylePaddingTop */) || 0;
  const stylePaddingEnd = state.props.horizontal ? state.props.stylePaddingRight || 0 : state.props.stylePaddingBottom || 0;
  const alignItemsAtEndPadding = values.get("a" /* alignItemsAtEndPadding */) || 0;
  const headerSize = values.get("headerSize") || 0;
  const footerSize = values.get("footerSize") || 0;
  const contentInsetEnd = getContentInsetEnd(ctx);
  const totalSize = state.totalSize ?? values.get("totalSize");
  const layoutSize = Math.max(0, totalSize - (ctx.scrollAxisGap && getDataLength(state) > 0 ? ctx.scrollAxisGap : 0));
  const contentSize = headerSize + footerSize + layoutSize + stylePaddingStart + alignItemsAtEndPadding + stylePaddingEnd;
  const inContentInset = isHorizontalRTL(state) ? contentInsetEnd : state.props.anchoredEndSpace && state.props.anchoredEndSpaceOwner === "list" ? values.get("anchoredEndSpaceSize") || 0 : 0;
  const containerSize = contentSize + inContentInset;
  return (includeContentContainerMinSize ? Math.max(containerSize, state.props.contentContainerMinSize ?? 0) : containerSize) + contentInsetEnd - inContentInset;
}

// src/core/clampScrollOffset.ts
function androidPixel(state, offset, scale) {
  const point = toNativeHorizontalOffset(state, offset, state.Fa?.content);
  return Math.round(Math.fround(Math.fround(point) * scale));
}
function isAtTargetPixel(state, scroll, target) {
  if (scroll === target) return true;
  const scale = PixelRatio.get();
  return Platform.OS === "android" ? androidPixel(state, scroll, scale) === androidPixel(state, target, scale) : Math.abs(target - scroll) * scale < 0.5;
}
function getContentInsetTop(ctx) {
  const state = ctx.state;
  if (Platform.OS !== "ios" || state.props.horizontal) {
    return 0;
  }
  const baseInset = state.props.contentInset ?? state.nativeContentInset;
  return Math.max(0, state.contentInsetOverride?.top ?? baseInset?.top ?? 0);
}
function getScrollRangeEnd(ctx, contentSize = getContentSize(ctx)) {
  return Math.max(0 - getContentInsetTop(ctx), contentSize - ctx.state.scrollLength);
}
function getEndTargetOffset(ctx, viewOffset = 0) {
  return Math.max(0 - getContentInsetTop(ctx), getScrollRangeEnd(ctx) - viewOffset);
}
function clampScrollOffset(ctx, offset, scrollTarget) {
  const state = ctx.state;
  const minOffset = 0 - getContentInsetTop(ctx);
  const contentSize = getContentSize(ctx, !scrollTarget || !!scrollTarget.$);
  let clampedOffset = offset;
  if (Number.isFinite(contentSize) && Number.isFinite(state.scrollLength) && (Platform.OS !== "android" || state.ea)) {
    const baseMaxOffset = getScrollRangeEnd(ctx, contentSize);
    const viewOffset = scrollTarget?.viewOffset;
    const extraEndOffset = typeof viewOffset === "number" && viewOffset < 0 ? -viewOffset : 0;
    const isRawOffset = scrollTarget?.offset !== void 0 && (scrollTarget.index === void 0 || scrollTarget.c && state.initialScroll?.kind === "offset");
    const maxOffset = Math.max(isRawOffset ? 0 : minOffset, baseMaxOffset + extraEndOffset);
    clampedOffset = Math.min(offset, maxOffset);
  }
  return Math.max(minOffset, clampedOffset);
}

// src/core/getStartOffsetAdjustment.ts
function getStartOffsetAdjustment(ctx) {
  const { state } = ctx;
  const stylePaddingStart = state.props.horizontal ? (isHorizontalRTL(state) ? state.props.stylePaddingRight : state.props.stylePaddingLeft) || 0 : peek$(ctx, "k" /* stylePaddingTop */) || 0;
  return stylePaddingStart + (peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0) + (peek$(ctx, "headerSize") || 0);
}
function getItemSpaceOffset(ctx, scrollOffset, pending = peek$(ctx, "c" /* scrollAdjustPending */) ?? 0, startOffset = getStartOffsetAdjustment(ctx)) {
  return Math.round(scrollOffset + (pending - startOffset));
}

// src/core/layoutAccessors.ts
function getLayoutOffset(ctx, index2) {
  return getLayoutOffsetForStore(ctx.state.layout, index2);
}
function getLayoutSize(ctx, index2) {
  return getLayoutSizeForStore(ctx.state.layout, index2);
}
function getLayoutSizeForStore(store, index2) {
  return store?.hasIndex(index2) ? store.getSize(index2) : void 0;
}
function getLayoutOffsetForStore(store, index2) {
  return store?.hasIndex(index2) ? store.getOffset(index2) : void 0;
}

// src/core/calculateOffsetWithOffsetPosition.ts
function getViewPositionOffset(availableSpace, viewPosition, viewPositionFallback) {
  if (availableSpace < 0 && viewPositionFallback) return viewPositionFallback === "start" ? 0 : -availableSpace;
  return -viewPosition * availableSpace;
}
function calculateOffsetWithOffsetPosition(ctx, offset, params, index2 = params.index) {
  const { viewOffset = 0, viewPosition, viewPositionFallback } = params;
  offset -= viewOffset;
  if (index2 === void 0) return offset;
  const { state } = ctx;
  const leading = getContentInsetTop(ctx);
  offset += getStartOffsetAdjustment(ctx) - leading;
  if (viewPosition !== void 0) {
    const count = getDataLength(state);
    if (!count) return offset;
    const estimate = state.props.estimatedItemSize ?? 0;
    const size = index2 < 0 || index2 >= count ? estimate : (getLayoutSize(ctx, index2) ?? estimate) - ctx.scrollAxisGap;
    const space = state.scrollLength - leading - getContentInsetEnd(ctx) - Math.max(0, size);
    offset += getViewPositionOffset(space, viewPosition, viewPositionFallback);
  }
  if (params.$) offset += getContentSize(ctx) - getContentSize(ctx, false);
  return offset;
}

// src/utils/clampScrollIndex.ts
function clampScrollIndex(index2, dataLength) {
  if (dataLength <= 0) {
    return -1;
  }
  if (index2 >= dataLength) {
    return dataLength - 1;
  }
  if (index2 < 0) {
    return 0;
  }
  return index2;
}

// src/core/getCurrentTargetOffset.ts
function getIssuedOffset(target) {
  return target.targetOffset ?? target.offset;
}
function alignScrollTarget(ctx, target, position2, index2 = target.index) {
  return clampScrollOffset(ctx, calculateOffsetWithOffsetPosition(ctx, position2, target, index2), target);
}
function isEndAlignedLastItemTarget(ctx, scrollingTo) {
  return (scrollingTo.o || scrollingTo.index === getDataLength(ctx.state) - 1) && scrollingTo.viewPosition === 1;
}
function isIndexScrollTarget(ctx, scrollingTo) {
  return !scrollingTo.c || ctx.state.initialScroll !== void 0 && ctx.state.initialScroll.kind !== "offset";
}
function getCurrentTargetOffset(ctx, target, requested) {
  const { index: index2, viewOffset = 0, c: isInitialScroll, o: isScrollToEnd } = target;
  if (requested !== void 0 && target.precomputedWithViewOffset && !isInitialScroll) return requested;
  if (isScrollToEnd) return getEndTargetOffset(ctx, viewOffset);
  if (requested !== void 0) return clampScrollOffset(ctx, requested, target);
  if (target.kind === "end") return getScrollRangeEnd(ctx);
  const follows = isIndexScrollTarget(ctx, target);
  if (index2 !== void 0 && (follows || isEndAlignedLastItemTarget(ctx, target))) {
    const current = clampScrollIndex(index2, getDataLength(ctx.state));
    const position2 = getLayoutOffset(ctx, current);
    if (position2 !== void 0) return alignScrollTarget(ctx, target, position2, current);
  }
  return clampScrollOffset(ctx, target.targetOffset ?? target.offset - viewOffset, target);
}

// src/core/ScheduledWork.ts
var ScheduledWork = class {
  constructor() {
    this.work = /* @__PURE__ */ new Map();
  }
  microtask(callback, key2) {
    const pendingWork = this.work.get(key2);
    if (pendingWork?.callback) {
      pendingWork.callback = callback;
    } else {
      this.cancel(key2);
      const work = { callback, cancel: () => {
      } };
      this.work.set(key2, work);
      queueMicrotask(() => {
        if (this.work.get(key2) === work) {
          this.work.delete(key2);
          work.callback?.();
        }
      });
    }
  }
  timeout(callback, delay, key2) {
    if (key2) {
      this.cancel(key2);
    }
    const work = { callback, cancel: () => clearTimeout(handle) };
    const handle = setTimeout(() => {
      const workKey = key2 ?? handle;
      if (this.work.get(workKey) === work) {
        this.work.delete(workKey);
        callback();
      }
    }, delay);
    this.work.set(key2 ?? handle, work);
  }
  frame(callback, key2) {
    this.cancel(key2);
    const work = { callback, cancel: () => cancelAnimationFrame(handle) };
    this.work.set(key2, work);
    const handle = requestAnimationFrame(() => {
      if (this.work.get(key2) === work) {
        this.work.delete(key2);
        callback();
      }
    });
  }
  register(key2, cancel) {
    this.cancel(key2);
    this.work.set(key2, { cancel });
  }
  cancel(key2) {
    const work = this.work.get(key2);
    if (work) {
      this.work.delete(key2);
      work.cancel();
    }
  }
  /** Runs pending work now instead of when it was scheduled. */
  flush(key2) {
    const callback = this.work.get(key2)?.callback;
    this.cancel(key2);
    callback?.();
  }
  has(key2) {
    return this.work.has(key2);
  }
  dispose() {
    for (const work of this.work.values()) {
      work.cancel();
    }
    this.work.clear();
  }
};

// src/core/doScrollParams.ts
function needsAndroidExtent(ctx, offset) {
  const { Aa: androidContentSize, scrollLength, scrollingTo } = ctx.state;
  return androidContentSize !== void 0 && !!scrollingTo?.o && Math.min(offset + scrollLength, getContentSize(ctx)) > androidContentSize + 1;
}
function scheduleAndroidScroll(ctx) {
  const { a: scheduledWork } = ctx.state;
  if (!scheduledWork.has("b" /* androidScroll */)) return false;
  scheduledWork.frame(() => {
    const target = ctx.state.scrollingTo;
    if (target && !needsAndroidExtent(ctx, getCurrentTargetOffset(ctx, target))) {
      scheduledWork.flush("b" /* androidScroll */);
    }
  }, "x" /* platformScrollCompletion */);
  return true;
}
function getNativeScrollPoint(ctx, offset, horizontal = ctx.state.props.horizontal) {
  const { state } = ctx;
  return horizontal ? {
    x: toNativeHorizontalOffset(
      state,
      offset,
      Math.max(getContentSize(ctx), state.props.contentContainerMinSize ?? 0)
    ),
    y: 0
  } : { x: 0, y: offset };
}

// src/constants.ts
var POSITION_OUT_OF_VIEW = -1e7;
var EDGE_POSITION_EPSILON = 1;
var MAX_ANIMATED_SCROLL_VIEWPORTS = 6;
var USER_MOMENTUM_WAIT_TIMEOUT_MS = 100;
var USER_MOMENTUM_STALL_TIMEOUT_MS = 500;

// src/core/endOfContentTarget.ts
function getEndAlignedViewOffset(stylePaddingEnd, footerSize = 0) {
  return -stylePaddingEnd - footerSize;
}
function isEndOfContentTarget(target, dataLength) {
  return !!target && dataLength > 0 && target.viewPosition === 1 && !!target.sa && target.index !== void 0 && target.index >= dataLength - 1;
}

// src/core/cancelImperativeScroll.ts
function replaceScrollTarget(state, next) {
  const { a: scheduledWork, scrollingTo } = state;
  scheduledWork.cancel("g" /* checkFinishedScrollFrame */);
  scheduledWork.cancel("h" /* checkFinishedScrollRetryFrame */);
  scheduledWork.cancel("f" /* checkFinishedScrollFallback */);
  scheduledWork.cancel("x" /* platformScrollCompletion */);
  {
    scheduledWork.cancel("b" /* androidScroll */);
    scrollingTo?.j?.jump?.restore();
    if (scrollingTo?.r) {
      const { event, issued } = scrollingTo.r;
      scrollingTo.r = void 0;
      if (event && (state.props.onMomentumScrollEnd || state.props.onProgrammaticMomentumInternal)) {
        const pending = issued !== void 0 && !isAtTargetPixel(state, state.u ?? state.scroll, issued);
        queueMicrotask(() => {
          if (state.isUnmounted) return;
          const { onMomentumScrollEnd, onProgrammaticMomentumInternal } = state.props;
          const nativeEvent = onProgrammaticMomentumInternal?.(
            "onMomentumScrollEnd",
            event.nativeEvent,
            pending && !!onMomentumScrollEnd
          );
          onMomentumScrollEnd?.(
            nativeEvent ? Object.assign(Object.create(Object.getPrototypeOf(event)), event, { nativeEvent }) : event
          );
        });
      }
    }
  }
  if (next) {
    next.j = scrollingTo?.j;
  } else state.la = void 0;
  state.scrollingTo = next;
}
function syncScrollActive(ctx) {
  const { state } = ctx;
  set$(
    ctx,
    "isScrollActive",
    !!state.H || !!state.N || !!state.scrollingTo || !!state.b
  );
}
function detachScrollRequest(state, request) {
  if (!request || state.b !== request) return;
  if (request.waiting) state.a.cancel("m" /* imperativeScrollReady */);
  state.b = void 0;
  return request.resolve;
}
function cancelImperativeScroll(state) {
  replaceScrollTarget(state);
  state.ta = void 0;
  detachScrollRequest(state, state.b)?.();
}

// src/core/observedScroll.ts
function readScrollOffset(state, scroller, horizontal) {
  const observed = scroller.getCurrentScrollOffset?.() ?? Number.NaN;
  if (!Number.isFinite(observed) || observed === state.scrollingTo?.rejectedNativeOffset)
    return Number.NaN;
  return horizontal ? peekLogicalHorizontalOffset(state, observed, scroller.getMaxScrollOffset?.()) : observed;
}
function getObservedScrollOffset(ctx, fallbackOffset = ctx.state.scroll) {
  const { state } = ctx;
  const scroller = state.q.current;
  if (scroller) {
    const observed = readScrollOffset(state, scroller, !!state.props.horizontal);
    if (Number.isFinite(observed)) return observed;
  }
  return state.u ?? fallbackOffset;
}

// src/core/updateContentMetricsState.ts
function getRawContentLength(ctx) {
  const { state, values } = ctx;
  return (values.get("headerSize") || 0) + (values.get("footerSize") || 0) + (state.totalSize ?? values.get("totalSize") ?? 0) + (state.props.stylePaddingTop || 0) + (state.props.stylePaddingBottom || 0);
}
function getAlignItemsAtEndPadding(ctx) {
  const { state } = ctx;
  const shouldPad = !!state.props.alignItemsAtEndPaddingEnabled && !state.props.horizontal && getDataLength(state) > 0 && state.scrollLength > 0;
  return shouldPad ? Math.max(0, state.scrollLength - getRawContentLength(ctx) - getContentInsetTop(ctx) - getContentInsetEnd(ctx)) : 0;
}
function updateContentMetricsState(ctx) {
  const { state } = ctx;
  const previousPadding = peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0;
  const nextPadding = getAlignItemsAtEndPadding(ctx);
  if (previousPadding !== nextPadding) {
    const isAnimatedMaintainActive = state.i === "pending-animated" || state.i === "animated";
    const isMaintainExpected = state.v && state.props.maintainScrollAtEnd?.animated && (isAnimatedMaintainActive || previousPadding > nextPadding && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"));
    if (isMaintainExpected && !isAnimatedMaintainActive && !state.h) {
      state.a.microtask(() => {
        if (!state.i && !state.h) {
          set$(ctx, "a" /* alignItemsAtEndPadding */, getAlignItemsAtEndPadding(ctx));
        }
      }, "c" /* alignItemsAtEndPaddingFallback */);
    } else if (!isMaintainExpected) {
      set$(ctx, "a" /* alignItemsAtEndPadding */, nextPadding);
    }
  }
}

// src/utils/requestAdjust.ts
function preservesOffsetTarget(ctx, source) {
  const state = ctx.state;
  const target = state.scrollingTo;
  return source === "item-size" && target && target.index === void 0 && !target.o;
}
function requestAdjust(ctx, positionDiff, source) {
  const state = ctx.state;
  if (preservesOffsetTarget(ctx, source)) return;
  let scroll = state.scroll;
  let scrollCorrection = positionDiff;
  let modelCorrection = positionDiff;
  if (Math.abs(positionDiff) > 0.1) {
    state._la = (state._la ?? 0) + 1;
    const doit = () => {
      if (preservesOffsetTarget(ctx, source)) return;
      state.V.requestAdjust(scrollCorrection);
    };
    state.scroll = scroll + modelCorrection;
    if (state.G !== void 0) {
      state.G += positionDiff;
    }
    state.k = void 0;
    const readyToRender = peek$(ctx, "readyToRender");
    if (readyToRender) {
      doit();
      if (source !== "item-size") {
        const threshold = state.scroll - positionDiff / 2;
        if (!state.O) {
          state.O = {};
        }
        if (positionDiff > 0) {
          state.O.lt = threshold;
        } else {
          state.O.gt = threshold;
        }
        const delay = 100;
        state.a.timeout(
          () => {
            state.O = void 0;
            const shouldForceUpdate = state.db && state.eb !== false;
            if (shouldForceUpdate) {
              state.db = false;
              state.e = state.scroll;
              state.tb?.();
            }
          },
          delay,
          "l" /* clearMVCPScrollIgnore */
        );
      }
    } else {
      if (!state.Ga?.length) {
        state.Ga = [];
        requestAnimationFrame(() => flushInitialMountAdjusts(state));
      }
      state.Ga.push(doit);
    }
  }
}
function flushInitialMountAdjusts(state) {
  const adjusts = state.Ga;
  while (adjusts?.length) {
    adjusts[0]();
    adjusts.shift();
  }
}

// src/core/finishMaintainScrollAtEnd.ts
function interruptMaintainScrollAtEnd(ctx) {
  const { state } = ctx;
  const maintaining = state.i;
  state.W = true;
  set$(ctx, "isFollowingEnd", false);
  if (maintaining === "animated" || maintaining === "instant" || maintaining && state.scrollingTo?.o) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
  }
  if (maintaining || state.h) {
    finishMaintainScrollAtEnd(ctx);
  }
}
function armAppScrollRearm(ctx) {
  ctx.state.a.timeout(
    () => rearmEndFollowIfSettled(ctx),
    USER_MOMENTUM_STALL_TIMEOUT_MS,
    "d" /* appScrollRearm */
  );
}
function rearmEndFollowIfSettled(ctx) {
  const { state } = ctx;
  if (state.W && (!state.J || state.J.sizeOnly) && !state.H && state.G === void 0 && !state.a.has("d" /* appScrollRearm */) && !state.scrollingTo && !state.b && peek$(ctx, "isWithinMaintainScrollAtEndThreshold")) {
    state.W = false;
    if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
  }
}
function finishMaintainScrollAtEnd(ctx) {
  const { state } = ctx;
  const currentPadding = peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0;
  const nextPadding = getAlignItemsAtEndPadding(ctx);
  state.i = void 0;
  state.h = false;
  for (const key2 of state.P ?? []) {
    if (!state.M.has(key2)) state.P.delete(key2);
  }
  if (currentPadding !== nextPadding) {
    set$(ctx, "a" /* alignItemsAtEndPadding */, nextPadding);
    state.k = void 0;
    state.C?.({ forceFullItemPositions: true });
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
function thresholdSnapshotKey(edge) {
  return edge === "start" ? /* @__KEY__ */ "Va" : /* @__KEY__ */ "Wa";
}
function checkThreshold(ctx, edge, distance, threshold, allowedEdge, endContentSize, allowEmptyDataChange = false) {
  const { state } = ctx;
  const { props, scroll } = state;
  const start = edge === "start";
  const snapshotKey = thresholdSnapshotKey(edge);
  const reachedKey = start ? "isStartReached" : "isEndReached";
  const snapshot = state[snapshotKey];
  const short = endContentSize !== void 0 && endContentSize < state.scrollLength;
  const within = short || threshold > 0 && Math.abs(distance) <= threshold;
  const dataLength = snapshot || within ? getDataLength(state) : 0;
  const didScroll = snapshot && snapshot.scroll !== scroll;
  if (didScroll) snapshot.scroll = scroll;
  if (!within || !dataLength && !allowEmptyDataChange) {
    if (snapshot && (!dataLength || didScroll && isOutsideThresholdHysteresis(distance, short, threshold))) {
      state[snapshotKey] = void 0;
    }
    state[reachedKey] = false;
    return;
  }
  const reached = state[reachedKey];
  if (reached == null) state[reachedKey] = false;
  if (start ? !props.onStartReached || state.ta || state.b?.waiting : !props.onEndReached) {
    return;
  }
  const { dataSource } = props;
  const data2 = state.indexedData.array ?? dataSource;
  const blocked = reached || state.Q && allowedEdge !== "both" && allowedEdge !== edge;
  let changed = false;
  let contentSize = endContentSize;
  let dataRevision;
  if (snapshot && !snapshot.isRequestPending) {
    changed = snapshot.dataLength !== dataLength;
    if (!changed && (dataSource || snapshot.data !== data2)) {
      contentSize ?? (contentSize = getContentSize(ctx));
      if (contentSize !== snapshot.contentSize) {
        dataRevision = dataSource?.getRevision();
        changed = snapshot.data !== data2 || snapshot.dataRevision !== dataRevision;
      }
    }
  }
  if (blocked && !changed) return;
  const next = {
    contentSize: contentSize ?? getContentSize(ctx),
    data: data2,
    dataLength,
    dataRevision: dataRevision ?? dataSource?.getRevision(),
    didRearmForData: changed,
    scroll
  };
  state.Q = "closed";
  state.ub = scroll;
  state[reachedKey] = true;
  state[snapshotKey] = next;
  dispatchReachedEdge(ctx, edge, distance, next);
}
function dispatchReachedEdge(ctx, edge, distance, snapshot) {
  snapshot.isRequestPending = true;
  let result;
  try {
    const { props } = ctx.state;
    result = edge === "start" ? props.onStartReached({ distanceFromStart: distance }) : props.onEndReached({ distanceFromEnd: distance });
  } catch (error) {
    snapshot.isRequestPending = false;
    throw error;
  }
  if (typeof result?.then === "function") {
    const settle = () => {
      snapshot.isRequestPending = false;
      if (!ctx.state.isUnmounted) {
        ctx.state.a.frame(() => ctx.state.tb?.(), "B" /* reachedEdgeSettle */);
      }
    };
    result.then(settle, settle);
  } else {
    snapshot.isRequestPending = false;
  }
}

// src/utils/edgeReachedGate.ts
function getDistanceFromStart(ctx, offset = ctx.state.scroll) {
  return offset + getContentInsetTop(ctx);
}
function takeStartEdgeSeekAllowance(ctx) {
  const { state } = ctx;
  const offset = state.ta?.observedOffset;
  if (state.scrollingTo) return;
  if (offset === void 0 || !(Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON)) return;
  state.ta = void 0;
  if (!state.w && Math.abs(getDistanceFromStart(ctx)) <= EDGE_POSITION_EPSILON) {
    return "start";
  }
}
function resetSharedEdgeGateIfOutsideHysteresis(ctx, contentSize) {
  const state = ctx.state;
  if (!state.Q || state.ub === state.scroll) {
    return;
  }
  state.ub = state.scroll;
  contentSize ?? (contentSize = getContentSize(ctx));
  const endDistance = contentSize - state.scroll - state.scrollLength;
  const isContentLess = contentSize < state.scrollLength;
  const startThreshold = state.props.onStartReachedThreshold * state.scrollLength;
  const endThreshold = state.props.onEndReachedThreshold * state.scrollLength;
  const isOutsideStart = isOutsideThresholdHysteresis(getDistanceFromStart(ctx), false, startThreshold);
  const isOutsideEnd = isOutsideThresholdHysteresis(endDistance, isContentLess, endThreshold);
  if (isOutsideStart && isOutsideEnd) {
    state.Q = void 0;
  }
}
function prepareReachedEdgeForNextUserScroll(ctx) {
  if (ctx.state.Q) {
    ctx.state.Q = "prepared";
  }
}
function beginReachedEdgeUserScroll(ctx, scrollDelta) {
  const state = ctx.state;
  const allowedEdge = scrollDelta < 0 ? "start" : "end";
  if (state.Q !== "prepared" && state.Q !== (allowedEdge === "start" ? "consumed-end" : "consumed-start")) {
    return void 0;
  }
  const snapshotKey = thresholdSnapshotKey(allowedEdge);
  const snapshot = state[snapshotKey];
  if (snapshot?.didRearmForData && snapshot.data === (state.indexedData.array ?? state.props.dataSource) && snapshot.dataRevision === state.props.dataSource?.getRevision()) {
    snapshot.didRearmForData = false;
    state.Q = state.Q === "prepared" ? `consumed-${allowedEdge}` : "closed";
    return void 0;
  }
  state[allowedEdge === "start" ? "isStartReached" : "isEndReached"] = false;
  state[snapshotKey] = void 0;
  return allowedEdge;
}

// src/utils/hasActiveInitialScroll.ts
function hasActiveInitialScroll(state) {
  return !!state?.initialScroll && !state.p;
}

// src/utils/checkAtBottom.ts
function checkAtBottom(ctx, allowedEdge, contentSize) {
  const state = ctx.state;
  if (!state) {
    return;
  }
  const {
    ma: queuedInitialLayout,
    scrollLength,
    scroll,
    i: maintainingScrollAtEnd,
    props: { maintainScrollAtEndThreshold, onEndReachedThreshold }
  } = state;
  const dataLength = getDataLength(state);
  contentSize ?? (contentSize = getContentSize(ctx));
  const distanceFromEnd = contentSize - scroll - scrollLength;
  const allowEmptyDataChange = dataLength === 0 && !!state.Wa?.dataLength && contentSize - (peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0) > state.totalSize;
  resetSharedEdgeGateIfOutsideHysteresis(ctx, contentSize);
  if (dataLength === 0 && scrollLength > 0 && contentSize <= scrollLength && !allowEmptyDataChange) {
    set$(ctx, "isAtEnd", true);
    set$(ctx, "isNearEnd", true);
    set$(ctx, "isWithinMaintainScrollAtEndThreshold", true);
    return;
  }
  if (contentSize > 0 && queuedInitialLayout) {
    const isContentLess = contentSize < scrollLength;
    const isAtEnd = isContentLess || distanceFromEnd <= EDGE_POSITION_EPSILON;
    const deferEndExit = !isAtEnd && state.Kb && (maintainingScrollAtEnd === "pending-instant" || maintainingScrollAtEnd === "pending-animated") && !state.W && peek$(ctx, "isAtEnd");
    if (!deferEndExit) set$(ctx, "isAtEnd", isAtEnd);
    set$(ctx, "isNearEnd", isContentLess || distanceFromEnd <= onEndReachedThreshold * scrollLength);
    set$(
      ctx,
      "isWithinMaintainScrollAtEndThreshold",
      isContentLess || // A zero threshold still includes fractional offsets considered
      // at the end; otherwise following can stop after rounding/layout.
      distanceFromEnd <= Math.max(EDGE_POSITION_EPSILON, maintainScrollAtEndThreshold * scrollLength) || state.h || !!maintainingScrollAtEnd || !!peek$(ctx, "isFollowingEnd")
    );
    if (!hasActiveInitialScroll(state) && !maintainingScrollAtEnd) {
      checkThreshold(
        ctx,
        "end",
        distanceFromEnd,
        onEndReachedThreshold * scrollLength,
        allowedEdge,
        contentSize,
        allowEmptyDataChange
      );
    }
  }
}

// src/utils/checkAtTop.ts
function checkAtTop(ctx, allowedEdge) {
  const state = ctx?.state;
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
  if (state.ma && !hasActiveInitialScroll(state) && (!state.scrollingTo || state.Va && isOutsideThresholdHysteresis(distanceFromStart, false, threshold))) {
    checkThreshold(ctx, "start", distanceFromStart, threshold, allowedEdge);
  }
}

// src/utils/checkThresholds.ts
function isSettledAwayFromEdges(ctx, contentSize) {
  const { state } = ctx;
  const { props, scrollLength } = state;
  if (!state.ma || getDataLength(state) === 0 || state.Q || state.isEndReached || state.isStartReached || state.Wa || state.Va || state.i || state.h || peek$(ctx, "isFollowingEnd") || peek$(ctx, "isAtEnd") || peek$(ctx, "isNearEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold") || peek$(ctx, "isAtStart") || peek$(ctx, "isNearStart")) {
    return false;
  }
  const endThreshold = Math.max(props.onEndReachedThreshold, props.maintainScrollAtEndThreshold ?? 0);
  return contentSize >= scrollLength && getDistanceFromStart(ctx) > Math.max(EDGE_POSITION_EPSILON, props.onStartReachedThreshold * scrollLength) && contentSize - state.scroll - scrollLength > Math.max(EDGE_POSITION_EPSILON, endThreshold * scrollLength);
}
function checkThresholds(ctx, allowedEdge) {
  const contentSize = getContentSize(ctx);
  if (isSettledAwayFromEdges(ctx, contentSize)) return;
  const allowance = ctx.state.Q ? allowedEdge : "both";
  checkAtBottom(ctx, allowance, contentSize);
  checkAtTop(ctx, allowance);
  rearmEndFollowIfSettled(ctx);
}

// src/core/recalculateSettledScroll.ts
function recalculateSettledScroll(ctx) {
  const state = ctx.state;
  if (state.props?.data) {
    state.C?.({ forceFullItemPositions: true });
  }
  checkThresholds(ctx, takeStartEdgeSeekAllowance(ctx));
}

// src/core/adaptiveRender.ts
var DEFAULT_ADAPTIVE_RENDER_ENTER_VELOCITY = 3;
var DEFAULT_ADAPTIVE_RENDER_EXIT_VELOCITY = 1;
var DEFAULT_ADAPTIVE_RENDER_EXIT_DELAY = 250;
function clearAdaptiveRenderExitTimeout(ctx) {
  ctx.state.a.cancel("a" /* adaptiveRender */);
}
function scheduleAdaptiveRenderExit(ctx, exitDelay) {
  const state = ctx.state;
  clearAdaptiveRenderExitTimeout(ctx);
  if (exitDelay <= 0) {
    setAdaptiveRender(ctx, "normal", "scroll");
  } else {
    state.a.timeout(
      () => setAdaptiveRender(ctx, "normal", "scroll"),
      exitDelay,
      "a" /* adaptiveRender */
    );
  }
}
function setAdaptiveRender(ctx, mode2, reason) {
  const previousMode = peek$(ctx, "adaptiveRender");
  if (previousMode !== mode2) {
    set$(ctx, "adaptiveRender", mode2);
    ctx.state.props.adaptiveRender?.onChange?.(mode2, reason);
  }
}
function resetAdaptiveRender(ctx) {
  clearAdaptiveRenderExitTimeout(ctx);
  const mode2 = ctx.state.props.adaptiveRender?.initialMode ?? "normal";
  if (peek$(ctx, "adaptiveRender") !== mode2) {
    setAdaptiveRender(ctx, mode2, "initial");
  }
}
function updateAdaptiveRender(ctx, scrollVelocity, options) {
  const state = ctx.state;
  const adaptiveRender = state.props.adaptiveRender;
  if (!adaptiveRender || !peek$(ctx, "readyToRender")) {
    return;
  }
  const currentMode = peek$(ctx, "adaptiveRender");
  const enterVelocity = adaptiveRender.enterVelocity ?? (DEFAULT_ADAPTIVE_RENDER_ENTER_VELOCITY);
  const exitVelocity = adaptiveRender.exitVelocity ?? (DEFAULT_ADAPTIVE_RENDER_EXIT_VELOCITY);
  const exitDelay = adaptiveRender.exitDelay ?? (DEFAULT_ADAPTIVE_RENDER_EXIT_DELAY);
  const threshold = currentMode === "light" ? exitVelocity : enterVelocity;
  const nextMode = options?.forceLight || Math.abs(scrollVelocity) > threshold ? "light" : "normal";
  const previousMode = state.a.has("a" /* adaptiveRender */) ? "normal" : currentMode;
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
function getEffectiveDrawDistance(ctx, mode2) {
  const drawDistance = ctx.state.props.drawDistance;
  const initialScroll = ctx.state.initialScroll;
  const needsFullInitialDrawDistance = initialScroll !== void 0 && (initialScroll.viewPosition ?? 0) > 0;
  const shouldCapDrawDistance = mode2 === "visible-first" || !needsFullInitialDrawDistance && !peek$(ctx, "readyToRender");
  if (shouldCapDrawDistance) {
    return Math.min(drawDistance, INITIAL_DRAW_DISTANCE);
  }
  return needsFullInitialDrawDistance ? drawDistance : Math.min(drawDistance, ctx.state.Ha ?? drawDistance);
}
function isSparePoolPending(state) {
  return !state.fb && state.props.drawDistance > INITIAL_DRAW_DISTANCE;
}
function scheduleFullDrawDistancePrewarm(ctx) {
  const { state } = ctx;
  if (state.props.drawDistance <= INITIAL_DRAW_DISTANCE || state.a.has("k" /* fullDrawDistancePrewarm */)) {
    return;
  }
  const widen = () => {
    if (state.props.hasExternalScroll && !hasActiveInitialScroll(state) && !state.scrollingTo && !state.w) {
      const offset = state.q.current?.getRawScrollOffset?.();
      if (offset !== void 0) {
        state.scroll = state.e = state.props.horizontal ? toLogicalHorizontalOffset(state, offset, state.totalSize) : offset;
      }
    }
    if (isSparePoolPending(state)) {
      const pooled = getInitialContainerPoolSize(getDataLength(state), peek$(ctx, "numContainers"));
      if (pooled > peek$(ctx, "numContainersPooled")) {
        set$(ctx, "numContainersPooled", pooled);
      }
    }
    state.fb = peek$(ctx, "readyToRender");
    if (state.Ha !== void 0) {
      state.Ha += Math.max(1, state.scrollLength / 2);
      if (state.Ha >= state.props.drawDistance) {
        state.Ha = void 0;
      } else {
        state.a.timeout(widen, DRAW_DISTANCE_STEP_DELAY, "k" /* fullDrawDistancePrewarm */);
      }
    }
    state.C?.();
  };
  state.a.timeout(widen, FULL_DRAW_DISTANCE_PREWARM_DELAY, "k" /* fullDrawDistancePrewarm */);
}

// src/utils/setInitialRenderState.ts
function resetInitialRenderState(ctx, {
  resetLayout,
  resetInitialScroll
}) {
  const { state } = ctx;
  if (resetLayout) {
    state.v = false;
    state.ma = false;
    state.Ia = void 0;
    state.Ba.length = 0;
    state.a.cancel("C" /* renderRangeProjection */);
    state.Q = void 0;
    state.isStartReached = null;
    state.isEndReached = null;
    state.Va = void 0;
    state.Wa = void 0;
  }
  if (resetInitialScroll) {
    state.p = false;
  }
  state.fb = false;
  set$(ctx, "readyToRender", false);
  resetAdaptiveRender(ctx);
}
function setInitialRenderState(ctx, {
  didLayout,
  didInitialScroll
}) {
  const { state } = ctx;
  const {
    Bb: loadStartTime,
    props: { onLoad, onReady }
  } = state;
  if (didLayout) {
    state.v = true;
  }
  if (didInitialScroll) {
    state.p = true;
  }
  const isReadyToRender = Boolean(state.v && state.p);
  if (isReadyToRender && !peek$(ctx, "readyToRender")) {
    flushInitialMountAdjusts(state);
    set$(ctx, "readyToRender", true);
    setAdaptiveRender(ctx, "normal", "ready");
    if (state.props.drawDistance > INITIAL_DRAW_DISTANCE) {
      state.Ha = INITIAL_DRAW_DISTANCE;
      scheduleFullDrawDistancePrewarm(ctx);
    }
    if (!state.vb) {
      state.vb = true;
      if (onLoad) {
        onLoad({ elapsedTimeInMs: Date.now() - loadStartTime });
      }
    }
    onReady?.();
  }
}

// src/core/finishInitialScroll.ts
function syncInitialScrollOffset(state, offset) {
  state.scroll = offset;
  state.e = offset;
}
function clearInitialScrollAnchor(state) {
  state.a.cancel("A" /* preservedInitialScroll */);
  state.a.cancel("s" /* initialScrollAlignment */);
  state.R = void 0;
}
function preserveInitialScrollAnchor(state, target) {
  const { bootstrap: _, completion: __, ...anchor } = target;
  state.R = { ...anchor, contentOffset: state.e ?? state.scroll };
  state.a.timeout(() => clearInitialScrollAnchor(state), 2e3, "A" /* preservedInitialScroll */);
}
function clearPreservedInitialScrollTarget(state) {
  state.a.cancel("q" /* initialScrollCompletion */);
  clearInitialScrollAnchor(state);
  state.initialScroll = void 0;
}
function supersedeInitialScroll(ctx) {
  const state = ctx.state;
  if (state.initialScroll || state.R || state.scrollingTo?.c) {
    state.a.cancel("p" /* initialScrollFrame */);
    state.a.cancel("r" /* initialScrollLayout */);
    if (state.scrollingTo?.c) {
      replaceScrollTarget(state);
    }
    finishInitialScroll(ctx);
  }
}
function finishInitialScroll(ctx, options) {
  const state = ctx.state;
  const freshDataTransitionEpoch = state.X;
  const target = state.initialScroll;
  state.a.cancel("q" /* initialScrollCompletion */);
  if (options?.resolvedOffset !== void 0) {
    syncInitialScrollOffset(state, options.resolvedOffset);
  } else if (options?.syncObservedOffset && state.initialScroll?.kind === "offset") {
    const observedOffset = getObservedScrollOffset(ctx);
    if (Number.isFinite(observedOffset)) {
      syncInitialScrollOffset(state, observedOffset);
    }
  }
  const complete = () => {
    if (state.isUnmounted) {
      return;
    }
    if (freshDataTransitionEpoch !== state.X) {
      options?.onFinished?.();
      return;
    }
    if (state.initialScroll !== target) return;
    if (isEndOfContentTarget(state.initialScroll, getDataLength(state)) && state.props.maintainScrollAtEnd && !state.W) {
      set$(ctx, "isFollowingEnd", true);
    }
    options?.resolvedOffset ?? state.e ?? state.scroll ?? 0;
    if (options?.preserveTarget && state.initialScroll && getDataLength(state) === 0) {
      state.initialScroll.bootstrap = void 0;
      state.initialScroll.completion = void 0;
    } else {
      const preserved = options?.preserveTarget ? state.initialScroll : void 0;
      clearPreservedInitialScrollTarget(state);
      if (preserved) preserveInitialScrollAnchor(state, preserved);
    }
    if (options?.recalculateItems) {
      recalculateSettledScroll(ctx);
    }
    setInitialRenderState(ctx, { didInitialScroll: true });
    options?.onFinished?.();
  };
  if (options?.waitForCompletionFrame) {
    state.a.frame(complete, "q" /* initialScrollCompletion */);
    return;
  }
  complete();
}

// src/core/LayoutStore.ts
function createListLayout(store, propEstimatedSize = store.getEstimatedSize()) {
  return Object.assign(store, { fa: false, Ja: 0, gb: propEstimatedSize });
}
function sameSpanInputs(prev, next) {
  return !!prev && prev.data === next.data && Object.is(prev.dataKey, next.dataKey) && Object.is(prev.dataVersion, next.dataVersion) && Object.is(prev.extraData, next.extraData) && prev.numColumns === next.numColumns && prev.overrideItemLayout === next.overrideItemLayout;
}
function transformIndex(index2, op, dropInvalid) {
  if (op.type === "move") {
    const { from, to, count } = op;
    if (index2 >= from && index2 < from + count) return to + index2 - from;
    const afterRemoval = index2 >= from + count ? index2 - count : index2;
    return afterRemoval >= to ? afterRemoval + count : afterRemoval;
  }
  if (dropInvalid && op.type === "update" && op.layout === "invalidate" && index2 >= op.index && index2 < op.index + op.count)
    return -1;
  if (op.type !== "splice" || index2 < op.index) return index2;
  if (index2 >= op.index + op.deleteCount) return index2 + op.insertCount - op.deleteCount;
  return dropInvalid ? -1 : Math.min(index2, op.index + Math.max(0, op.insertCount - 1));
}
function assertMoveRange(length, from, to, count) {
  assertMutationRange(length, from, count, "move");
  if (!Number.isInteger(to) || to < 0 || to > length - count) {
    throw new RangeError(`LayoutStore move destination ${to} is invalid for length ${length} and count ${count}`);
  }
}
function assertMutationRange(length, index2, count, operation) {
  if (!Number.isInteger(index2) || !Number.isInteger(count) || index2 < 0 || count < 0 || index2 + count > length) {
    throw new RangeError(`LayoutStore ${operation} range ${index2}:${count} is invalid for length ${length}`);
  }
}
function normalizeLength(length) {
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`LayoutStore length must be a non-negative integer. Received ${length}`);
  }
  return length;
}
function normalizeSize(size) {
  if (!Number.isFinite(size) || size < 0) {
    throw new RangeError(`Layout size must be a finite non-negative number. Received ${size}`);
  }
  return size;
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
    this.z = 0;
    normalizeLength(length);
    this.f = normalizeSize(estimatedSize);
    this.root = createUnknownNode(length);
  }
  get length() {
    return getLogicalCount(this.root);
  }
  findIndexAtOffset(offset) {
    if (Number.isNaN(offset)) return;
    const estimate = this.f;
    let node = this.root;
    let logicalIndex = 0;
    let prefixSize = 0;
    while (node) {
      const { left, piece } = node;
      const leftEnd = prefixSize + getEffectiveSize(left, estimate);
      if (!isLessThanOrEqualOffset(leftEnd, offset)) {
        if (!left) return logicalIndex;
        node = left;
      } else {
        logicalIndex += getLogicalCount(left);
        prefixSize = leftEnd + getPieceEffectiveSize(piece, estimate);
        if (!isLessThanOrEqualOffset(prefixSize, offset)) {
          return logicalIndex + findIndexInPiece(piece, leftEnd, offset, estimate);
        }
        logicalIndex += piece.count;
        node = node.right;
      }
    }
  }
  findIndexRangeAtOffsets(startOffset, endOffset) {
    let range;
    if (this.length > 0) {
      const start = this.findIndexAtOffset(startOffset) ?? this.length - 1;
      const end = this.findIndexAtOffset(endOffset) ?? this.length - 1;
      range = { end: Math.max(start, end), start };
    }
    return range;
  }
  everyKnownIndex(matches) {
    const check = (node, start) => {
      if (!node?.knownCount) return true;
      if (!check(node.left, start)) return false;
      const first = start + getLogicalCount(node.left);
      const end = first + node.piece.count;
      if (node.piece.type === PIECE_KNOWN) {
        for (let i = first; i < end; i++) if (!matches(i)) return false;
      }
      return check(node.right, end);
    };
    return check(this.root, 0);
  }
  findFirstUnmeasuredIndex(fromIndex = 0) {
    return findFirstUnresolvedIndex(this.root, 0, fromIndex, true);
  }
  findFirstUnknownIndex(fromIndex = 0) {
    return findFirstUnresolvedIndex(this.root, 0, fromIndex, false);
  }
  clearKnownSizes() {
    this.z++;
    this.root = createUnknownNode(this.length);
  }
  clearKnownSize(index2) {
    this.K(index2);
    const size = readKnownSize(this.root, index2);
    if (size === void 0) return false;
    const didChange = size !== this.f;
    this.root = replaceRange(this.root, index2, 1, createUnknownNode(1));
    if (didChange) this.z++;
    return didChange;
  }
  setEstimatedSize(estimatedSize) {
    const size = normalizeSize(estimatedSize);
    if (size !== this.f) this.z++;
    this.f = size;
  }
  getEstimatedSize() {
    return this.f;
  }
  getMeasuredAverageSize() {
    const measuredCount = this.getMeasuredCount();
    return measuredCount > 0 ? this.root.A / measuredCount : void 0;
  }
  getPositiveMeasuredAverageSize() {
    const count = this.root?.D ?? 0;
    return count > 0 ? this.root.A / count : void 0;
  }
  getMeasuredCount() {
    return this.root?.s ?? 0;
  }
  hasIndex(index2) {
    return index2 !== void 0 && Number.isInteger(index2) && index2 >= 0 && index2 < this.length;
  }
  getOffset(index2) {
    this.K(index2);
    let node = this.root;
    let offset = 0;
    while (true) {
      const left = node.left;
      if (left) {
        if (index2 < left.aa) {
          node = left;
          continue;
        }
        offset += getEffectiveSize(left, this.f);
        index2 -= left.aa;
      }
      const piece = node.piece;
      if (index2 < piece.count) return offset + getPiecePrefixSize(piece, index2, this.f);
      offset += getPieceEffectiveSize(piece, this.f);
      index2 -= piece.count;
      node = node.right;
    }
  }
  getSize(index2) {
    this.K(index2);
    return readKnownSize(this.root, index2) ?? this.f;
  }
  getTotalSize() {
    return getEffectiveSize(this.root, this.f);
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    let after = Infinity;
    if (start <= end) {
      const visit = (node, baseIndex, base) => {
        if (!node) return false;
        const pieceStart = baseIndex + getLogicalCount(node.left);
        const pieceEnd = pieceStart + node.piece.count;
        if (start < pieceStart && visit(node.left, baseIndex, base)) return true;
        const first = Math.max(start, pieceStart);
        const last = Math.min(end, pieceEnd - 1);
        const pieceOffset = base + getEffectiveSize(node.left, this.f);
        let prefix = first > last ? 0 : getPiecePrefixSize(node.piece, first - pieceStart, this.f);
        for (let index2 = first; index2 <= last; index2++) {
          const offset = pieceOffset + prefix;
          if (maxOffset !== void 0 && offset > maxOffset) {
            after = offset;
            return true;
          }
          const size = node.piece.type === PIECE_KNOWN ? node.piece.sizes[index2 - pieceStart] : this.f;
          callback(index2, offset, size);
          prefix = node.piece.type === PIECE_UNKNOWN ? (index2 - pieceStart + 1) * this.f : prefix + size;
        }
        return end >= pieceEnd && visit(node.right, pieceEnd, pieceOffset + getPieceEffectiveSize(node.piece, this.f));
      };
      visit(this.root, 0, 0);
    }
    return after;
  }
  replaceKnownSizeEntries(entries, estimatedSize = this.f) {
    const normalizedEstimate = normalizeSize(estimatedSize);
    let ordered = true;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      this.K(entry.index);
      normalizeSize(entry.size);
      if (i && entries[i - 1].index >= entry.index) ordered = false;
    }
    if (!ordered) {
      const byIndex = /* @__PURE__ */ new Map();
      for (const entry of entries) {
        if (entry.type === "measured" || byIndex.get(entry.index)?.type !== "measured") {
          byIndex.set(entry.index, entry);
        }
      }
      entries = Array.from(byIndex.values()).sort((a, b) => a.index - b.index);
    }
    let root;
    let cursor = 0;
    for (let i = 0; i < entries.length; ) {
      const start = entries[i].index;
      if (start > cursor) root = mergeTreesRaw(root, createUnknownNode(start - cursor));
      let count = 1;
      while (count < KNOWN_BLOCK_CAPACITY && entries[i + count]?.index === start + count) count++;
      const sizes = new Float64Array(count);
      const kinds = new Uint8Array(count);
      for (let j = 0; j < count; j++) {
        const entry = entries[i++];
        sizes[j] = entry.size;
        kinds[j] = entry.type === "measured" ? SIZE_MEASURED : SIZE_CACHED;
      }
      root = mergeTreesRaw(root, createNode(createKnownPiece(sizes, kinds, count)));
      cursor = start + count;
    }
    if (cursor < this.length) root = mergeTreesRaw(root, createUnknownNode(this.length - cursor));
    this.f = normalizedEstimate;
    this.root = root;
    this.z++;
  }
  invalidateRange(index2, count) {
    assertMutationRange(this.length, index2, count, "invalidateRange");
    if (count > 0) {
      this.root = replaceRange(this.root, index2, count, createUnknownNode(count));
      this.z++;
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
      this.z++;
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
  splice(index2, deleteCount, insertCount) {
    assertMutationRange(this.length, index2, deleteCount, "splice");
    normalizeLength(insertCount);
    if (deleteCount > 0 || insertCount > 0) {
      this.root = replaceRange(this.root, index2, deleteCount, createUnknownNode(insertCount));
      this.z++;
    }
  }
  setCachedSize(index2, size) {
    return this.wb(index2, size, SIZE_CACHED);
  }
  setMeasuredSize(index2, size) {
    return this.wb(index2, size, SIZE_MEASURED);
  }
  wb(index2, size, kind) {
    this.K(index2);
    const normalizedSize = normalizeSize(size);
    const path = [];
    const { piece, offset } = findPieceAtIndex(this.root, index2, path);
    const previous = piece.type === PIECE_KNOWN ? piece.sizes[offset] : this.f;
    const changed = previous !== normalizedSize;
    if (piece.type === PIECE_KNOWN) {
      if (!changed && piece.kinds[offset] === kind) return false;
      const wasMeasured = piece.kinds[offset] === SIZE_MEASURED;
      const prior = wasMeasured ? previous : 0;
      const measured = kind === SIZE_MEASURED ? normalizedSize : 0;
      piece.sizes[offset] = normalizedSize;
      piece.kinds[offset] = kind;
      piece.Y += normalizedSize - previous;
      piece.s += Number(kind === SIZE_MEASURED) - Number(wasMeasured);
      piece.A += measured - prior;
      piece.D += Number(measured > 0) - Number(prior > 0);
      updatePath(path);
    } else if (piece.count > 1 && (offset === 0 && index2 > 0 && extendBlock(this.root, index2 - 1, normalizedSize, kind, false) || offset === piece.count - 1 && index2 + 1 < this.length && extendBlock(this.root, index2 + 1, normalizedSize, kind, true))) {
      piece.count--;
      updatePath(path);
    } else {
      const sizes = new Float64Array(1);
      const kinds = new Uint8Array(1);
      sizes[0] = normalizedSize;
      kinds[0] = kind;
      this.root = replaceRange(this.root, index2, 1, createNode(createKnownPiece(sizes, kinds, 1)));
    }
    if (changed) this.z++;
    return changed;
  }
  K(index2) {
    if (!this.hasIndex(index2)) {
      throw new RangeError(`PrefixLayoutStore index ${index2} is out of bounds for length ${this.length}`);
    }
  }
};
function extendBlock(root, index2, size, kind, prepend) {
  const path = [];
  const { piece } = findPieceAtIndex(root, index2, path);
  if (piece.type !== PIECE_KNOWN || piece.count === KNOWN_BLOCK_CAPACITY) return false;
  ensureKnownPieceCapacity(piece, piece.count + 1);
  if (prepend) {
    piece.sizes.copyWithin(1, 0, piece.count);
    piece.kinds.copyWithin(1, 0, piece.count);
  }
  const at = prepend ? 0 : piece.count;
  piece.sizes[at] = size;
  piece.kinds[at] = kind;
  piece.count++;
  piece.Y += size;
  if (kind === SIZE_MEASURED) {
    piece.s++;
    piece.D += Number(size > 0);
    piece.A += size;
  }
  updatePath(path);
  return true;
}
function findFirstUnresolvedIndex(node, index2, fromIndex, includeCached) {
  if (!node || index2 + node.aa <= fromIndex || (includeCached ? node.s : node.knownCount) === node.aa) {
    return void 0;
  }
  const left = findFirstUnresolvedIndex(node.left, index2, fromIndex, includeCached);
  if (left !== void 0) return left;
  index2 += getLogicalCount(node.left);
  const piece = node.piece;
  if (index2 + piece.count > fromIndex) {
    if (piece.type === PIECE_UNKNOWN) return Math.max(index2, fromIndex);
    if (includeCached && piece.s < piece.count) {
      for (let offset = Math.max(0, fromIndex - index2); offset < piece.count; offset++) {
        if (piece.kinds[offset] !== SIZE_MEASURED) return index2 + offset;
      }
    }
  }
  return findFirstUnresolvedIndex(node.right, index2 + piece.count, fromIndex, includeCached);
}
function createUnknownNode(count) {
  return count > 0 ? createNode({ count, type: PIECE_UNKNOWN }) : void 0;
}
var empty = {
  knownCount: 0,
  Y: 0,
  aa: 0,
  s: 0,
  A: 0,
  D: 0
};
function createNode(piece) {
  return updateNode({ ...empty, left: void 0, piece, priority: getNodePriority(nextNodeId++), right: void 0 });
}
function updateNode(node) {
  const { left = empty, piece, right = empty } = node;
  const known = piece.type === PIECE_KNOWN ? piece : empty;
  node.aa = left.aa + piece.count + right.aa;
  node.knownCount = left.knownCount + (piece.type === PIECE_KNOWN ? piece.count : 0) + right.knownCount;
  node.Y = left.Y + known.Y + right.Y;
  node.s = left.s + known.s + right.s;
  node.D = left.D + known.D + right.D;
  node.A = left.A + known.A + right.A;
  return node;
}
function getLogicalCount(node) {
  return node ? node.aa : 0;
}
function getEffectiveSize(node, estimatedSize) {
  return node ? node.Y + (node.aa - node.knownCount) * estimatedSize : 0;
}
function getPieceEffectiveSize(piece, estimatedSize) {
  return piece.type === PIECE_KNOWN ? piece.Y : piece.count * estimatedSize;
}
function getPiecePrefixSize(piece, count, estimatedSize) {
  if (piece.type === PIECE_UNKNOWN) return count * estimatedSize;
  let size = 0;
  const sizes = piece.sizes;
  for (let i = 0; i < count; i++) size += sizes[i];
  return size;
}
function readKnownSize(node, index2) {
  const { piece, offset } = findPieceAtIndex(node, index2);
  return piece.type === PIECE_KNOWN ? piece.sizes[offset] : void 0;
}
function findPieceAtIndex(root, index2, path) {
  let node = root;
  while (true) {
    if (path) path.push(node);
    const left = getLogicalCount(node.left);
    if (index2 < left) {
      node = node.left;
    } else if (index2 < left + node.piece.count) {
      return { offset: index2 - left, piece: node.piece };
    } else {
      index2 -= left + node.piece.count;
      node = node.right;
    }
  }
}
function updatePath(path) {
  for (let index2 = path.length - 1; index2 >= 0; index2--) {
    updateNode(path[index2]);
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
  let index2 = 0;
  if (piece.type === PIECE_KNOWN) {
    const { sizes, count } = piece;
    let end = 0;
    for (; index2 + 3 < count; index2 += 4) {
      const next = end + sizes[index2] + sizes[index2 + 1] + sizes[index2 + 2] + sizes[index2 + 3];
      if (prefixSize + next > offset) break;
      end = next;
    }
    for (; index2 < count; index2++) {
      end += sizes[index2];
      if (!isLessThanOrEqualOffset(prefixSize + end, offset)) return index2;
    }
    return count - 1;
  } else if (estimatedSize > 0) {
    index2 = Math.max(0, Math.min(piece.count - 1, Math.floor((offset - prefixSize) / estimatedSize)));
    while (index2 < piece.count - 1 && isLessThanOrEqualOffset(prefixSize + (index2 + 1) * estimatedSize, offset)) {
      index2++;
    }
    while (index2 > 0 && !isLessThanOrEqualOffset(prefixSize + index2 * estimatedSize, offset)) {
      index2--;
    }
  }
  return index2;
}
function replaceRange(root, index2, count, replacement) {
  const [before, fromIndex] = splitTree(root, index2);
  const [, after] = splitTree(fromIndex, count);
  return joinTrees(joinTrees(before, replacement), after);
}
function splitTree(root, leftLogicalCount) {
  if (!root || leftLogicalCount === 0) return [void 0, root];
  if (leftLogicalCount === root.aa) return [root, void 0];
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
  let first = right;
  while (first.left) first = first.left;
  if (mergeIntoLast(left, first.piece)) right = removeFirst(right);
  return mergeTreesRaw(left, right);
}
function removeFirst(node) {
  if (!node.left) return node.right;
  node.left = removeFirst(node.left);
  return updateNode(node);
}
function mergeIntoLast(node, right) {
  const left = node.piece;
  if (node.right) {
    if (!mergeIntoLast(node.right, right)) return false;
  } else if (left.type === PIECE_UNKNOWN && right.type === PIECE_UNKNOWN) {
    left.count += right.count;
  } else if (left.type === PIECE_KNOWN && right.type === PIECE_KNOWN && left.count + right.count <= KNOWN_BLOCK_CAPACITY) {
    ensureKnownPieceCapacity(left, left.count + right.count);
    left.sizes.set(right.sizes.subarray(0, right.count), left.count);
    left.kinds.set(right.kinds.subarray(0, right.count), left.count);
    left.count += right.count;
    left.Y += right.Y;
    left.s += right.s;
    left.A += right.A;
    left.D += right.D;
  } else {
    return false;
  }
  updateNode(node);
  return true;
}
function createKnownPiece(sizes, kinds, count) {
  let knownSizeTotal = 0;
  let measuredCount = 0;
  let positiveMeasuredCount = 0;
  let measuredSizeTotal = 0;
  for (let index2 = 0; index2 < count; index2++) {
    const size = sizes[index2];
    knownSizeTotal += size;
    if (kinds[index2] === SIZE_MEASURED) {
      measuredCount++;
      positiveMeasuredCount += Number(size > 0);
      measuredSizeTotal += size;
    }
  }
  return {
    count,
    kinds,
    Y: knownSizeTotal,
    s: measuredCount,
    A: measuredSizeTotal,
    D: positiveMeasuredCount,
    sizes,
    type: PIECE_KNOWN
  };
}
function mergeTreesRaw(left, right) {
  if (!left || !right) return left ?? right;
  if (left.priority < right.priority) {
    left.right = mergeTreesRaw(left.right, right);
    return updateNode(left);
  }
  right.left = mergeTreesRaw(left, right.left);
  return updateNode(right);
}
function getNodePriority(id) {
  let value = id + 2654435769 >>> 0;
  value = Math.imul(value ^ value >>> 16, 2246822507) >>> 0;
  value = Math.imul(value ^ value >>> 13, 3266489909) >>> 0;
  return (value ^ value >>> 16) >>> 0;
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
  return state.props.hasExternalScroll && scroll < 0 || state.Ia === 1 || state.Ia === void 0 && scroll < Math.max(50, drawDistance) ? 1.5 : 0.5;
}
function getRenderViewportEnd(state, scroll, scrollStart, nativeScroll) {
  const overscroll = state.props.hasExternalScroll ? 0 : Math.max(0, -nativeScroll);
  return Math.max(scrollStart, scroll + state.scrollLength + overscroll);
}
function getBufferedRenderEnd(state, viewportEnd, scrollStart, bufferTop, bufferBottom, projection = 0) {
  const end = viewportEnd + bufferBottom + projection;
  return scrollStart >= 0 && scrollStart - bufferTop + projection < 0 && state.fb ? Math.max(end, state.scrollLength + bufferTop + bufferBottom + (state.props.estimatedItemSize ?? 0)) : end;
}

// src/core/fixedLayoutMaterialization.ts
function materializeLayoutStoreItem(ctx, store, index2, averageSizeMode, prepared) {
  const { state } = ctx;
  const existingKey = state.d[index2];
  const knownSize = existingKey === void 0 ? void 0 : state.l.get(existingKey);
  if (knownSize !== void 0) return store.setMeasuredSize(index2, knownSize);
  const request = prepared && (prepared.get(index2) ?? createContainerAllocation(state, index2));
  const item = request ? request.itemData : getDataItem(state, index2);
  const itemType = averageSizeMode && item !== void 0 ? state.props.getItemType?.(item, index2) ?? "" : void 0;
  const fixedSize = resolveFixedItemLayoutSize(
    ctx,
    index2,
    item,
    existingKey,
    request ?? (itemType === void 0 ? void 0 : { itemType })
  );
  if (request && fixedSize !== 0) prepared.set(index2, request);
  if (fixedSize !== void 0) return store.setMeasuredSize(index2, fixedSize);
  if (itemType !== void 0 && store instanceof SparseSequenceLayoutStore) {
    const average = state.ya[itemType];
    if (average?.num > 0) {
      const size = roundSize(average.avg);
      if (averageSizeMode === "replace" || size > store.getSize(index2)) {
        return store.setCachedSize(index2, size);
      }
    } else if (averageSizeMode === "replace") {
      const size = getLayoutStorePropEstimatedSize(ctx);
      if (size > store.getSize(index2)) {
        return store.setCachedSize(index2, size);
      }
    }
  }
  return false;
}
function materializePrependedPredecessor(ctx, index2) {
  const { state } = ctx;
  const store = state.layout;
  const didChange = store instanceof SparseSequenceLayoutStore && store.findFirstUnknownIndex(index2) === index2 && materializeLayoutStoreItem(ctx, store, index2, "grow");
  return didChange;
}
function materializeFixedLayoutStoreRange(ctx, startIndex, endIndex, prepared) {
  const state = ctx.state;
  const store = state.layout;
  let didChange = false;
  if (store && state.props.getFixedItemSize) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(store.length - 1, Math.trunc(endIndex));
    let unresolved = -1;
    for (let index2 = start; index2 <= end; index2++) {
      const key2 = state.d[index2];
      if (key2 !== void 0 && state.l.has(key2)) {
        if (index2 > unresolved) unresolved = store.findFirstUnmeasuredIndex(index2) ?? store.length;
        if (index2 < unresolved) continue;
      }
      didChange = materializeLayoutStoreItem(ctx, store, index2, void 0, prepared) || didChange;
    }
  }
  return didChange;
}
function materializeFixedLayoutStorePrefix(ctx, index2) {
  if (ctx.state.props.dataSource) return materializeFixedLayoutStoreIndex(ctx, index2);
  const store = ctx.state.layout;
  let didChange = false;
  if (ctx.state.props.getFixedItemSize && store?.hasIndex(index2)) {
    for (let next = store.findFirstUnmeasuredIndex(); next !== void 0 && next <= index2; next = store.findFirstUnmeasuredIndex(next + 1)) {
      didChange = materializeLayoutStoreItem(ctx, store, next) || didChange;
    }
  }
  return didChange;
}
function materializeFixedLayoutStoreIndex(ctx, index2) {
  let didChange = false;
  if (index2 !== void 0 && Number.isInteger(index2)) {
    didChange = materializeFixedLayoutStoreRange(ctx, index2, index2);
  }
  return didChange;
}
function materializeFixedLayoutStoreRangeAtOffsets(ctx, startOffset, endOffset, prepared) {
  const store = ctx.state.layout;
  let range = store?.findIndexRangeAtOffsets(startOffset, endOffset);
  let didChange = false;
  if (store && range && ctx.state.props.getFixedItemSize) {
    let materializedEnd = range.start - 1;
    let nextEnd = range.end;
    while (nextEnd > materializedEnd) {
      if (!materializeFixedLayoutStoreRange(ctx, materializedEnd + 1, nextEnd, prepared)) break;
      didChange = true;
      materializedEnd = nextEnd;
      range = store.findIndexRangeAtOffsets(startOffset, endOffset);
      nextEnd = range?.end ?? materializedEnd;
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
  const totalSize = getContentSize(ctx, !isHorizontalRTL(state));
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
  const { state } = ctx;
  const store = state.layout;
  if (!state.props.dataSource || !state.props.getItemType || !(store instanceof SparseSequenceLayoutStore) || store.getEstimatedSize() === 0 || Object.keys(state.ya).length === 0) {
    return false;
  }
  const bufferedEnd = typeof range === "number" ? range : getPublicStartSeekBufferedEnd(ctx, range.targetOffset, range.itemOffset);
  if (bufferedEnd === void 0) return false;
  let didChange = false;
  for (let index2 = store.findFirstUnknownIndex(); index2 !== void 0 && store.getOffset(index2) <= bufferedEnd; index2 = store.findFirstUnknownIndex(index2 + 1)) {
    didChange = materializeLayoutStoreItem(ctx, store, index2, "replace") || didChange;
  }
  return didChange;
}
var FIXED_SIZE_SAMPLE_COUNT = 20;
function sampleFixedItemSizes(ctx) {
  const state = ctx.state;
  const store = !state.props.dataSource ? state.layout : void 0;
  const isFirstSample = store?.getMeasuredCount() === 0;
  let totalSize = 0;
  let areAllFixed = true;
  const num = Math.min(FIXED_SIZE_SAMPLE_COUNT, getDataLength(state));
  for (let i = 0; i < num; i++) {
    let fixedSize;
    if (store && i < store.length) {
      if (store.findFirstUnmeasuredIndex(i) === i) materializeFixedLayoutStoreIndex(ctx, i);
      if (store.findFirstUnmeasuredIndex(i) !== i) fixedSize = store.getSize(i);
    } else {
      fixedSize = resolveFixedItemLayoutSize(ctx, i, getDataItem(state, i));
    }
    areAllFixed && (areAllFixed = fixedSize !== void 0);
    totalSize += fixedSize ?? state.props.estimatedItemSize + ctx.scrollAxisGap;
  }
  const averageItemSize = totalSize / num;
  if (areAllFixed && isFirstSample && averageItemSize > 0) store.setEstimatedSize(averageItemSize);
  return averageItemSize;
}

// src/core/calculateOffsetForIndex.ts
function calculateOffsetForIndex(ctx, index2) {
  return getLayoutOffset(ctx, index2) ?? 0;
}

// src/core/checkStructuralDataChange.ts
function checkStructuralDataChange(state, dataProp, previousData) {
  var _a;
  state.ga = void 0;
  if (!previousData || !dataProp || dataProp.length !== previousData.length) {
    return true;
  }
  const {
    d: idCache,
    props: { itemsAreEqual, keyExtractor }
  } = state;
  const slots = Object.keys(idCache);
  if (!slots.length) return true;
  for (const key2 of slots) {
    const i = Number(key2);
    if (!Number.isInteger(i) || i >= dataProp.length || dataProp[i] === previousData[i]) continue;
    if (!keyExtractor || !itemsAreEqual || (idCache[i] ?? keyExtractor(previousData[i], i)) !== keyExtractor(dataProp[i], i))
      return true;
    const equal = itemsAreEqual(previousData[i], dataProp[i], i, dataProp);
    state[_a = "ga"] ?? (state[_a] = { byIndex: [], nextData: dataProp, ba: previousData });
    state.ga.byIndex[i] = equal ? 1 : 2;
    if (!equal) return true;
  }
  state.ga = void 0;
  const store = state.layout;
  return !!(state.props.getFixedItemSize && store && !store.everyKnownIndex((i) => previousData[i] === dataProp[i] || idCache[i] !== void 0));
}
function getDataComparison(state, data2) {
  const { ba: previousData, ga: existing } = state;
  if (!previousData) return;
  if (existing?.ba === previousData && existing.nextData === data2) return existing;
  state.ga = { byIndex: [], nextData: data2, ba: previousData };
  return state.ga;
}

// src/core/shouldMaintainScrollAtEndOnDataChange.ts
function shouldMaintainScrollAtEndOnDataChange(state, didColumnsChange = state.I) {
  const {
    ba: previousData,
    props: { data: data2, keyExtractor, maintainScrollAtEnd }
  } = state;
  const onDataChange = maintainScrollAtEnd?.onDataChange;
  if (didColumnsChange || !onDataChange) return false;
  if (onDataChange !== "append") return true;
  if (!previousData || data2.length <= previousData.length) return false;
  const comparison = getDataComparison(state, data2);
  comparison.isAppend ?? (comparison.isAppend = previousData.every(
    (item, index2) => item === data2[index2] || (keyExtractor?.(item, index2) ?? index2) === getDataKey(state, index2)
  ));
  return comparison.isAppend;
}

// src/core/scrollCorrection.ts
function canFollowEnd(state) {
  return state.p && !state.W && !state.b?.waiting && (!state.scrollingTo || state.scrollingTo.o);
}
function getScrollCorrectionMode(ctx, dataChanged, source) {
  const { state } = ctx;
  const follow = state.props.maintainScrollAtEnd;
  if ((state.i === "pending-animated" || state.i === "animated") && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))
    return "defer";
  if (!follow || !canFollowEnd(state) || !peek$(ctx, "isFollowingEnd")) return "anchor";
  if (follow.animated) {
    return "anchor";
  } else if (state.H || state.G !== void 0 || state.J || state.scrollingTo) {
    return "anchor";
  }
  const followsChange = dataChanged ? shouldMaintainScrollAtEndOnDataChange(state) : source === "item-size" ? follow.onItemLayout : source === "layout" && !follow.animated && follow.onLayout;
  if (!followsChange) return "anchor";
  return follow.animated || state.scrollPreparation?.holdEnd ? "defer" : "end";
}
function getEndCorrection(ctx) {
  const { state } = ctx;
  const end = getScrollRangeEnd(ctx);
  if (state.scroll > end) state.scroll = state.e = end;
  return end - state.scroll;
}

// src/utils/getId.ts
function getId(state, index2) {
  if (!state.props.dataSource && !state.props.data) {
    return "";
  }
  const data2 = state.indexedData;
  const id = index2 < data2.getLength() ? data2.getKey(index2) : null;
  state.d[index2] = id;
  return id;
}

// src/core/RowLayoutStore.ts
var RowLayoutStore = class {
  constructor(options) {
    this.z = 0;
    this.m = /* @__PURE__ */ new Map();
    this.s = 0;
    this.D = 0;
    this.A = 0;
    this.Ka = normalizeLength(options.length);
    this.f = normalizeSize(options.f);
    this.numColumns = normalizeNumColumns(options.numColumns);
    this.t = this.Xa(options.spans);
    this.B = new SparseSequenceLayoutStore(this.Ya(), this.f);
  }
  get spans() {
    return this.t?.spans;
  }
  get length() {
    return this.Ka;
  }
  clearKnownSizes() {
    this.replaceKnownSizeEntries([]);
  }
  findIndexRangeAtOffsets(startOffset, endOffset) {
    const rowRange = this.B.findIndexRangeAtOffsets(startOffset, endOffset);
    return rowRange ? {
      end: this.Za(rowRange.end),
      start: this.La(rowRange.start)
    } : void 0;
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    if (!(start <= end)) return Infinity;
    return this.B.forEachLayout(
      this.getRowIndex(start),
      this.getRowIndex(end),
      (row, offset) => {
        const last = Math.min(end, this.Za(row));
        for (let i = Math.max(start, this.La(row)); i <= last; i++) {
          callback(i, offset, this.m.get(i)?.size ?? this.f);
        }
      },
      maxOffset
    );
  }
  getColumn(index2) {
    this.K(index2);
    return this.t?.columns[index2] || index2 % this.numColumns + 1;
  }
  getOffset(index2) {
    this.K(index2);
    return this.B.getOffset(this.getRowIndex(index2));
  }
  getSize(index2) {
    this.K(index2);
    return this.m.get(index2)?.size ?? this.f;
  }
  getSpan(index2) {
    this.K(index2);
    return this.t?.spans[index2] || 1;
  }
  getTotalSize() {
    return this.B.getTotalSize();
  }
  getMeasuredAverageSize() {
    return this.s > 0 ? this.A / this.s : void 0;
  }
  getPositiveMeasuredAverageSize() {
    return this.D > 0 ? this.A / this.D : void 0;
  }
  everyKnownIndex(matches) {
    for (const index2 of this.m.keys()) if (!matches(index2)) return false;
    return true;
  }
  findFirstUnmeasuredIndex(fromIndex = 0) {
    if (fromIndex < this.length && this.s < this.length) {
      let row = this.B.findFirstUnmeasuredIndex(this.getRowIndex(fromIndex));
      while (row !== void 0) {
        for (let index2 = Math.max(fromIndex, this.La(row)); index2 <= this.Za(row); index2++) {
          if (this.m.get(index2)?.type !== "measured") return index2;
        }
        row = this.B.findFirstUnmeasuredIndex(row + 1);
      }
    }
    return void 0;
  }
  getMeasuredCount() {
    return this.s;
  }
  getEstimatedSize() {
    return this.f;
  }
  hasIndex(index2) {
    return index2 !== void 0 && Number.isInteger(index2) && index2 >= 0 && index2 < this.length;
  }
  replaceKnownSizeEntries(entries, estimatedSize = this.f) {
    const normalizedEstimate = normalizeSize(estimatedSize);
    const knownSizes = /* @__PURE__ */ new Map();
    let count = 0;
    let positive = 0;
    let total = 0;
    let ordered = true;
    for (const entry of entries) {
      const { index: index2, size } = entry;
      this.K(index2);
      normalizeSize(size);
      const measured = entry.type === "measured";
      if (index2 !== knownSizes.size) ordered = false;
      const previous = ordered ? void 0 : knownSizes.get(index2);
      if (previous?.type === "measured") {
        if (!measured) continue;
        count--;
        positive -= Number(previous.size > 0);
        total -= previous.size;
      }
      if (measured) {
        count++;
        positive += Number(size > 0);
        total += size;
      }
      knownSizes.set(index2, { size, type: entry.type });
    }
    this.f = normalizedEstimate;
    this.m = knownSizes;
    this.s = count;
    this.D = positive;
    this.A = total;
    this._a(ordered && entries.length === this.length ? entries : void 0);
  }
  invalidateRange(index2, count) {
    assertMutationRange(this.length, index2, count, "invalidateRange");
    this.applyMutations([{ count, index: index2, layout: "invalidate", type: "update" }]);
  }
  hb(index2, count, changedRows) {
    const end = index2 + count;
    const invalidate = (knownIndex) => {
      const entry = this.m.get(knownIndex);
      if (entry) {
        this.m.delete(knownIndex);
        this.xb(entry);
        changedRows?.add(this.getRowIndex(knownIndex));
      }
    };
    if (count < this.m.size) {
      for (let knownIndex = index2; knownIndex < end; knownIndex++) {
        invalidate(knownIndex);
      }
    } else {
      for (const knownIndex of this.m.keys()) {
        if (knownIndex >= index2 && knownIndex < end) {
          invalidate(knownIndex);
        }
      }
    }
  }
  xb(entry) {
    if (entry.type === "measured") {
      this.s--;
      this.D -= Number(entry.size > 0);
      this.A = this.D ? this.A - entry.size : 0;
    }
  }
  move(from, to, count) {
    assertMoveRange(this.length, from, to, count);
    this.applyMutations([{ count, from, to, type: "move" }]);
  }
  splice(index2, deleteCount, insertCount) {
    assertMutationRange(this.length, index2, deleteCount, "splice");
    normalizeLength(insertCount);
    this.applyMutations([{ deleteCount, index: index2, insertCount, type: "splice" }]);
  }
  // Operations are validated against successive lengths before reaching the store.
  applyMutations(operations) {
    let length = this.length;
    let spans = this.t?.spans;
    let first = Infinity;
    let retained = length;
    let remap = false;
    for (const op of operations) {
      if (op.type === "move" && op.count && op.from !== op.to) {
        const { from, to, count } = op;
        first = Math.min(first, from, to);
        remap = true;
        if (spans) {
          const moved = spans.slice(from, from + count);
          if (to < from) spans.copyWithin(to + count, to, from);
          else spans.copyWithin(from, from + count, to + count);
          spans.set(moved, to);
        }
      } else if (op.type === "splice" && (op.deleteCount || op.insertCount)) {
        const { index: index2, deleteCount, insertCount } = op;
        first = Math.min(first, index2);
        const end = index2 + deleteCount;
        remap || (remap = !!spans || end !== length);
        retained = Math.min(retained, index2);
        length += insertCount - deleteCount;
        if (spans) {
          if (deleteCount !== insertCount) {
            const Span = spanArrayType(this.numColumns);
            const next = new Span(length);
            next.set(spans.subarray(0, index2));
            next.set(spans.subarray(end), index2 + insertCount);
            spans = next;
          }
          spans.fill(1, index2, index2 + insertCount);
        }
      } else if (op.type === "update" && op.layout === "invalidate" && op.count) {
        first = Math.min(first, op.index);
      }
    }
    if (first === Infinity) return;
    if (remap) {
      const next = /* @__PURE__ */ new Map();
      this.m.forEach((entry, index2) => {
        let dest = index2;
        for (let i = 0; dest >= first && i < operations.length; i++) {
          dest = transformIndex(dest, operations[i], true);
        }
        if (dest < 0) this.xb(entry);
        else next.set(dest, entry);
      });
      this.m = next;
      this.Ka = length;
      if (spans) this.t = this.Xa(spans, spans === this.spans ? 0 : void 0, spans);
      this._a();
    } else {
      if (retained < this.length || length > retained) this.yb(retained, length);
      let rows;
      for (const op of operations) {
        if (op.type === "update" && op.layout === "invalidate") {
          rows ?? (rows = /* @__PURE__ */ new Set());
          this.hb(op.index, op.count, rows);
        }
      }
      if (rows) for (const row of rows) this.ua(row);
    }
    return first;
  }
  yb(retained, length) {
    if (retained < this.length) this.hb(retained, this.length - retained);
    this.Ka = length;
    const boundary = Math.ceil(retained / this.numColumns);
    this.B.splice(boundary, this.B.length - boundary, this.Ya() - boundary);
    if (retained % this.numColumns) this.ua(boundary - 1);
    this.z++;
  }
  resize(length, spans, numColumns = this.numColumns, topologyInvalidationIndex) {
    normalizeLength(length);
    normalizeNumColumns(numColumns);
    const before = this.length;
    const sameColumns = numColumns === this.numColumns;
    const sameGrid = sameColumns && length === before;
    if (sameGrid && spans === this.t?.input && topologyInvalidationIndex === void 0) return;
    if (sameColumns && !spans && !this.t) {
      this.yb(Math.min(before, length), length);
      return;
    }
    if (length < before) this.hb(length, before - length);
    this.Ka = length;
    this.numColumns = numColumns;
    if (sameGrid && spans && this.t && topologyInvalidationIndex !== void 0) {
      const at = Math.max(0, Math.min(length - 1, topologyInvalidationIndex));
      const row = Math.max(0, (this.t.itemRowIndexes[at] ?? 0) - 1);
      this.Xa(spans, row);
      if (length - this.La(row) < this.m.size) {
        this.B.resize(this.Ya());
        for (let i = row; i < this.B.length; i++) this.ua(i);
        this.z++;
        return;
      }
    } else {
      this.t = this.Xa(spans);
    }
    this._a();
  }
  setEstimatedSize(estimatedSize) {
    const normalizedSize = normalizeSize(estimatedSize);
    if (normalizedSize !== this.f) {
      this.f = normalizedSize;
      if (!this.m.size || this.m.size === this.length) {
        this.B.setEstimatedSize(normalizedSize);
        this.z++;
      } else this._a();
    }
  }
  setCachedSize(index2, size) {
    this.K(index2);
    const previous = this.m.get(index2);
    if (previous?.type === "measured" || previous?.size === size) return false;
    this.m.set(index2, { size: normalizeSize(size), type: "cached" });
    return this.ua(this.getRowIndex(index2));
  }
  setMeasuredSize(index2, size) {
    this.K(index2);
    const normalizedSize = normalizeSize(size);
    const previous = this.m.get(index2);
    if (previous?.type === "measured" && previous.size === normalizedSize) return false;
    const rowIndex = this.getRowIndex(index2);
    const oldSize = previous?.type === "measured" ? previous.size : 0;
    if (previous?.type !== "measured") this.s++;
    this.A += normalizedSize - oldSize;
    this.D += Number(normalizedSize > 0) - Number(oldSize > 0);
    this.m.set(index2, { size: normalizedSize, type: "measured" });
    return this.ua(rowIndex);
  }
  K(index2) {
    if (!this.hasIndex(index2)) {
      throw new RangeError(`RowLayoutStore index ${index2} is out of bounds for length ${this.length}`);
    }
  }
  Ya() {
    return this.t?.rowStartIndexes.length ?? Math.ceil(this.length / this.numColumns);
  }
  Za(rowIndex) {
    return this.t ? (this.t.rowStartIndexes[rowIndex + 1] ?? this.length) - 1 : Math.min(this.length, (rowIndex + 1) * this.numColumns) - 1;
  }
  getRowIndex(index2) {
    return this.t?.itemRowIndexes[index2] ?? Math.floor(index2 / this.numColumns);
  }
  La(rowIndex) {
    return this.t?.rowStartIndexes[rowIndex] ?? rowIndex * this.numColumns;
  }
  // Apply a staged override result only after every user callback has returned.
  applySpans(length, numColumns, start, values) {
    const current = this.t?.spans;
    if (current && length === this.length && numColumns === this.numColumns) {
      let changed = -1;
      for (let i = start; i < length; i++) {
        const span2 = normalizeSpan(values[i - start], numColumns);
        if (span2 !== current[i]) {
          if (changed < 0) changed = i;
          current[i] = span2;
        }
      }
      if (changed >= 0) this.resize(length, current, numColumns, changed);
    } else {
      this.resize(length, values, numColumns);
      this.t.input = this.t.spans;
    }
  }
  Xa(input, row, buffer) {
    if (!input) return;
    const { length, numColumns } = this;
    let topology = this.t;
    if (topology && row !== void 0) {
      topology.input = input;
    } else {
      const ArrayType = spanArrayType(numColumns);
      topology = {
        columns: new ArrayType(length),
        input,
        itemRowIndexes: new Uint32Array(length),
        rowStartIndexes: [],
        spans: buffer ?? new ArrayType(length)
      };
    }
    const { columns, itemRowIndexes, rowStartIndexes, spans } = topology;
    row ?? (row = 0);
    const start = rowStartIndexes[row] ?? 0;
    rowStartIndexes.length = row;
    let column2 = numColumns;
    for (let index2 = start; index2 < length; index2++) {
      const span2 = normalizeSpan(input[index2], numColumns);
      if (column2 + span2 > numColumns) {
        rowStartIndexes.push(index2);
        column2 = 0;
      }
      columns[index2] = column2 + 1;
      itemRowIndexes[index2] = rowStartIndexes.length - 1;
      spans[index2] = span2;
      column2 += span2;
    }
    return topology;
  }
  _a(dense) {
    this.z++;
    this.B = new SparseSequenceLayoutStore(this.Ya(), this.f);
    if (!this.m.size) return;
    const rows = [];
    if (this.m.size * 2 < this.length) {
      const sparseRows = /* @__PURE__ */ new Set();
      for (const index2 of this.m.keys()) sparseRows.add(this.getRowIndex(index2));
      for (const row of sparseRows) this.ua(row, rows);
    } else {
      for (let row = 0; row < this.B.length; row++) this.ua(row, rows, dense);
    }
    this.B.replaceKnownSizeEntries(rows);
  }
  ua(rowIndex, rows, dense) {
    const start = this.La(rowIndex);
    const end = this.Za(rowIndex);
    let knownCount = 0;
    let measuredCount = 0;
    let maxKnownSize = 0;
    for (let index2 = start; index2 <= end; index2++) {
      const entry = dense ? dense[index2] : this.m.get(index2);
      if (entry) {
        knownCount++;
        if (entry.type === "measured") measuredCount++;
        maxKnownSize = Math.max(maxKnownSize, entry.size);
      }
    }
    const count = end - start + 1;
    const measured = measuredCount === count;
    const known = knownCount === count || maxKnownSize > this.f;
    if (rows) {
      if (known) rows.push({ index: rowIndex, size: maxKnownSize, type: measured ? "measured" : "cached" });
      return false;
    }
    const changed = measured ? this.B.setMeasuredSize(rowIndex, maxKnownSize) : known ? this.B.setCachedSize(rowIndex, maxKnownSize) : this.B.clearKnownSize(rowIndex);
    if (changed) this.z++;
    return changed;
  }
};
function spanArrayType(numColumns) {
  return numColumns < 256 ? Uint8Array : numColumns < 65536 ? Uint16Array : Float64Array;
}
function normalizeNumColumns(numColumns) {
  if (!Number.isInteger(numColumns) || numColumns < 1) {
    throw new RangeError(`RowLayoutStore numColumns must be a positive integer. Received ${numColumns}`);
  }
  return numColumns;
}
function normalizeSpan(span2, numColumns) {
  let normalizedSpan = 1;
  if (span2 !== void 0 && Number.isFinite(span2)) {
    normalizedSpan = Math.max(1, Math.min(numColumns, Math.round(span2)));
  }
  return normalizedSpan;
}

// src/core/setTotalSize.ts
function setTotalSize(ctx, totalSize, notifyTotalSize = true) {
  const state = ctx.state;
  const prevTotalSize = state.totalSize;
  if (state.ib) {
    clearTimeout(state.ib);
    state.ib = void 0;
  }
  if (prevTotalSize !== totalSize) {
    state.totalSize = totalSize;
    if (notifyTotalSize) {
      set$(ctx, "totalSize", totalSize);
    }
    updateContentMetricsState(ctx);
  } else if (notifyTotalSize && ctx.values.get("totalSize") !== totalSize) {
    set$(ctx, "totalSize", totalSize);
  }
}

// src/utils/getScrollVelocity.ts
var MAX_SCROLL_VELOCITY_WINDOW_MS = 1e3;
var SCROLL_VELOCITY_HALF_LIFE_MS = 200;
var getScrollVelocity = (state) => {
  const { Ba: scrollHistory } = state;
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
  const lock = state.ha;
  if (!lock) {
    return false;
  }
  if (Date.now() > lock.expiresAt) {
    state.ha = void 0;
    return false;
  }
  return true;
}

// src/utils/updateSnapToOffsets.ts
function updateSnapToOffsets(ctx) {
  const state = ctx.state;
  const indices = state.props.snapToIndices;
  const store = state.layout;
  const { scrollLength } = state;
  const rtlMode = isHorizontalRTL(state) ? getNativeHorizontalRTLScrollType(state) : void 0;
  const contentSize = rtlMode ? getContentSize(ctx, false) : void 0;
  if (store) {
    const { snap } = store;
    if (snap && snap.indices === indices && snap.version === store.z && snap.contentSize === contentSize && snap.scrollLength === scrollLength && snap.rtlMode === rtlMode)
      return;
    store.snap = { contentSize, indices, rtlMode, scrollLength, version: store.z };
  }
  const snapToOffsets = Array(indices.length);
  for (let i = 0; i < indices.length; i++) {
    const index2 = indices[i];
    const logicalOffset = getLayoutOffset(ctx, index2);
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
  ctx.state.layout?.clearKnownSizes();
  resetLayoutTracking(ctx.state);
}
function resetLayoutIdentities(state) {
  const previous = state.d;
  state.d = [];
  state.indexByKey.clear();
  resetLayoutTracking(state);
  return previous;
}
function materializeLayoutStoreRange(ctx, startIndex, endIndex) {
  const state = ctx.state;
  const store = state.layout;
  if (!store) return;
  const start = Math.max(0, Math.trunc(startIndex));
  const end = Math.min(store.length - 1, Math.trunc(endIndex));
  if (!(start <= end)) return;
  for (let index2 = start; index2 <= end; index2++) {
    const id = state.d[index2] ?? getId(state, index2);
    state.indexByKey.set(id, index2);
    if (ctx.Ea.has(id)) notifyPosition$(ctx, id, store.getOffset(index2));
  }
  return { end, start };
}
function getMaterializeRange(state, fallbackStart, fallbackEnd) {
  const start = typeof state.startBuffered === "number" && state.startBuffered >= 0 ? state.startBuffered : fallbackStart;
  const end = typeof state.endBuffered === "number" && state.endBuffered >= start ? state.endBuffered : fallbackEnd;
  return { end, start };
}
function flushLayoutStoreEstimate(ctx, estimatedSize, anchorIndex, options) {
  const state = ctx.state;
  const store = state.layout;
  let didFlush = false;
  if (store && store.length > 0 && Math.abs(estimatedSize - store.getEstimatedSize()) > INITIAL_ESTIMATE_FLUSH_THRESHOLD) {
    const canCorrectAnchor2 = state.v && state.props.maintainVisibleContentPosition.size;
    if (!options?.requireAnchorCorrection || anchorIndex === 0 || canCorrectAnchor2) {
      const clampedAnchorIndex = Math.min(Math.max(anchorIndex, 0), store.length - 1);
      const adjust = canCorrectAnchor2 && options?.adjustAnchor !== false;
      const oldAnchorTop = adjust ? store.getOffset(clampedAnchorIndex) : 0;
      store.setEstimatedSize(estimatedSize);
      syncLayoutStoreState(ctx, options?.notifyTotalSize);
      if (adjust) {
        const mode2 = getScrollCorrectionMode(ctx, false, "item-size");
        if (mode2 !== "defer") {
          const delta = mode2 === "end" ? getEndCorrection(ctx) : store.getOffset(clampedAnchorIndex) - oldAnchorTop;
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
  const state = ctx.state;
  const store = state.layout;
  let didFlush = false;
  const startNoBuffer = state.E;
  const endNoBuffer = state.S;
  if (store && !store.fa && !state.scrollingTo && typeof startNoBuffer === "number" && typeof endNoBuffer === "number" && startNoBuffer >= 0 && endNoBuffer >= startNoBuffer) {
    let totalMeasuredSize = 0;
    let measuredCount = 0;
    let areAllVisibleSizesKnown = true;
    for (let index2 = startNoBuffer; index2 <= endNoBuffer; index2++) {
      const id = state.d[index2] ?? getId(state, index2);
      const size = state.l.get(id);
      if (size === void 0) {
        areAllVisibleSizesKnown = false;
        break;
      }
      if (size > 0 && !state.ja?.has(id)) {
        totalMeasuredSize += size;
        measuredCount++;
      }
    }
    if (areAllVisibleSizesKnown && measuredCount >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS) {
      const nextEstimate = totalMeasuredSize / measuredCount;
      store.fa = true;
      store.Ja = 0;
      didFlush = flushLayoutStoreEstimate(ctx, nextEstimate, startNoBuffer, options);
    }
  }
  return didFlush;
}
function hasEnoughNewMeasurementsForPeriodicFlush(store) {
  return store.Ja >= PERIODIC_ESTIMATE_FLUSH_MIN_NEW_MEASUREMENTS;
}
function shouldDeferPeriodicEstimateFlush(state) {
  const recentScrollAge = state.jb > 0 ? Date.now() - state.jb : Number.POSITIVE_INFINITY;
  return !state.v || hasActiveInitialScroll(state) || !!state.ma || !!state.scrollingTo || !!state.b || !!state.w || !!state.F?.keys.size || hasActiveMVCPAnchorLock(state) || recentScrollAge < PERIODIC_ESTIMATE_FLUSH_DELAY || Math.abs(getScrollVelocity(state)) > PERIODIC_ESTIMATE_FLUSH_MAX_VELOCITY;
}
function getEstimateFlushAnchorIndex(state) {
  const dataLength = getDataLength(state);
  let anchorIndex;
  if (typeof state.va === "number" && state.va >= 0) {
    anchorIndex = state.va;
  } else if (typeof state.E === "number" && state.E >= 0) {
    anchorIndex = state.E;
  } else if (typeof state.startBuffered === "number" && state.startBuffered >= 0) {
    anchorIndex = state.startBuffered;
  }
  return anchorIndex !== void 0 && dataLength > 0 ? Math.min(anchorIndex, dataLength - 1) : void 0;
}
function flushPeriodicLayoutStoreEstimate(ctx) {
  const state = ctx.state;
  const store = state.layout;
  let didFlush = false;
  if (store && hasEnoughNewMeasurementsForPeriodicFlush(store)) {
    if (shouldDeferPeriodicEstimateFlush(state)) {
      schedulePeriodicLayoutStoreEstimateFlush(ctx);
    } else {
      const measuredAverage = store.getPositiveMeasuredAverageSize();
      const anchorIndex = getEstimateFlushAnchorIndex(state);
      store.Ja = 0;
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
  const store = state.layout;
  let didSchedule = false;
  if (store && !state.a.has("o" /* layoutStoreEstimateFlush */) && hasEnoughNewMeasurementsForPeriodicFlush(store)) {
    state.a.timeout(
      () => flushPeriodicLayoutStoreEstimate(ctx),
      PERIODIC_ESTIMATE_FLUSH_DELAY,
      "o" /* layoutStoreEstimateFlush */
    );
    didSchedule = true;
  }
  return didSchedule;
}
function resetLayoutTracking(state) {
  state.a.cancel("o" /* layoutStoreEstimateFlush */);
  const store = state.layout;
  if (store) {
    store.fa = false;
    store.Ja = 0;
    store.Ua = void 0;
  }
}
function setLayoutStoreMeasuredSize(ctx, index2, size, notifyTotalSize = true, previousSize) {
  const store = ctx.state.layout;
  if (!store?.hasIndex(index2)) return;
  const previousCount = store.getMeasuredCount();
  previousSize ?? (previousSize = store.getSize(index2));
  const didChange = store.setMeasuredSize(index2, size);
  if (previousSize !== size || store.getMeasuredCount() !== previousCount) {
    store.Ja++;
  }
  if (didChange) {
    ctx.state.k = void 0;
    syncLayoutStoreState(ctx, notifyTotalSize);
  } else if (previousSize !== size && ctx.state.k) {
    ctx.state.k.containsVisibleRange = void 0;
  }
}
function reconcileLayoutStoreDataChange(ctx) {
  const state = ctx.state;
  const store = state.layout;
  if (!store) return false;
  const { ba: previousData, indexedData, d: idCache, props } = state;
  const { fa: didFlushInitialEstimate } = store;
  const data2 = indexedData.array;
  const slots = Object.keys(idCache);
  const previous = !state.I && previousData !== data2 ? previousData : void 0;
  const fixed = props.getFixedItemSize;
  let changes;
  let keysMatch = true;
  if (previous && data2 && (fixed || didFlushInitialEstimate && props.hasReliableKeyExtractor && store.getMeasuredCount())) {
    let aligned = true;
    for (const slot of slots) {
      const i = Number(slot);
      if (i >= data2.length || previous[i] !== data2[i]) {
        aligned = false;
        if (!state.Ma) break;
      } else if (state.Ma && indexedData.getKey(i) !== idCache[i]) {
        keysMatch = false;
        break;
      }
    }
    if (aligned && keysMatch && (!fixed || store.everyKnownIndex((i) => previous[i] === data2[i]))) return true;
    if (fixed && keysMatch) {
      const changed = [];
      if (store.everyKnownIndex((i) => previous[i] === data2[i] || changed.push(i) <= slots.length + 1)) {
        changes = changed;
        for (const i of changed) store.invalidateRange(i, 1);
      }
    }
  }
  clearChangedFixedSizes(state, keysMatch ? previous : void 0);
  if (!seedLayoutStore(ctx, slots, !!changes && store.getMeasuredCount() > 0)) return false;
  const start = state.E ?? 0;
  if (changes) {
    for (const i of changes) if (i < start) materializeFixedLayoutStoreRange(ctx, i, i);
  }
  return true;
}
function syncActiveRowLayoutStoreSpans(ctx) {
  const state = ctx.state;
  const store = state.layout;
  const { numColumns, overrideItemLayout } = state.props;
  if (store instanceof RowLayoutStore && overrideItemLayout && numColumns > 1) {
    const data2 = state.indexedData;
    const extraData = peek$(ctx, "f" /* extraData */);
    const cacheInput = getRowSpanCacheInput(state, extraData);
    const dataLength = data2.getLength();
    const cachedSpans = store.spans?.length === dataLength && sameSpanInputs(store.Na, cacheInput);
    const spanInvalidationIndex = state.Ca;
    if (!cachedSpans || spanInvalidationIndex !== void 0) {
      const layoutConfig = { span: 1 };
      const startIndex = cachedSpans ? Math.max(0, Math.min(spanInvalidationIndex ?? 0, dataLength)) : 0;
      const spans = new Array(dataLength - startIndex);
      for (let index2 = startIndex; index2 < dataLength; index2++) {
        layoutConfig.span = 1;
        const item = data2.getItem(index2);
        if (item !== void 0) {
          overrideItemLayout(layoutConfig, item, index2, numColumns, extraData);
        }
        spans[index2 - startIndex] = layoutConfig.span;
      }
      store.applySpans(dataLength, numColumns, startIndex, spans);
      store.Na = cacheInput;
      state.Ca = void 0;
      return true;
    }
  } else if (store) {
    store.Na = void 0;
  }
  return false;
}
function commitEstimateChange(ctx) {
  const store = ctx.state.layout;
  if (store && (store.fa || store.getMeasuredCount() >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS && store.getPositiveMeasuredAverageSize())) {
    store.gb = getLayoutStorePropEstimatedSize(ctx);
  } else if (ctx.state.scrollLength && peek$(ctx, "numContainers")) {
    return true;
  } else {
    syncLayoutStoreStructure(ctx);
    syncLayoutStoreState(ctx);
  }
  return false;
}
function syncLayoutStoreStructure(ctx) {
  const state = ctx.state;
  const estimatedSize = getLayoutStorePropEstimatedSize(ctx);
  const dataLength = getDataLength(state);
  const rows = state.props.numColumns > 1;
  let store = state.layout;
  if (store && store instanceof RowLayoutStore === rows) {
    if (store instanceof RowLayoutStore) {
      if (!state.U?.batches || state.I) {
        const reuse = store.length === dataLength && state.props.overrideItemLayout && sameSpanInputs(store.Na, getRowSpanCacheInput(state, peek$(ctx, "f" /* extraData */)));
        if (!reuse) store.Na = void 0;
        store.resize(dataLength, reuse ? store.spans : void 0, state.props.numColumns);
      }
    } else {
      store.resize(dataLength);
    }
    if (estimatedSize !== store.gb) {
      store.setEstimatedSize(estimatedSize);
    }
  } else {
    const geometry = rows ? new RowLayoutStore({
      f: estimatedSize,
      length: dataLength,
      numColumns: state.props.numColumns
    }) : new SparseSequenceLayoutStore(dataLength, estimatedSize);
    store = createListLayout(geometry, estimatedSize);
    state.layout = store;
    if (state.l.size || state.sizes.size) seedLayoutStore(ctx);
  }
  store.gb = estimatedSize;
  return state.layout;
}
function getRowSpanCacheInput(state, extraData) {
  const { dataKey, dataVersion: dataVersion2, numColumns, overrideItemLayout } = state.props;
  return {
    data: state.indexedData,
    dataKey,
    dataVersion: dataVersion2,
    extraData,
    numColumns,
    overrideItemLayout
  };
}
function rebuildLayoutStoreExact(ctx) {
  const state = ctx.state;
  const previousStore = state.layout;
  const store = syncLayoutStoreStructure(ctx);
  if (store && store === previousStore) seedLayoutStore(ctx);
  return state.layout;
}
function syncLayoutStoreState(ctx, notifyTotalSize = true) {
  const store = ctx.state.layout;
  if (!store) return false;
  setTotalSize(ctx, store.getTotalSize(), notifyTotalSize);
  if (notifyTotalSize && ctx.state.props.snapToIndices) updateSnapToOffsets(ctx);
  if (ctx.Ea.size) {
    for (const key2 of ctx.Ea.keys()) {
      const index2 = ctx.state.indexByKey.get(key2);
      if (store.hasIndex(index2)) notifyPosition$(ctx, key2, store.getOffset(index2));
    }
  }
  return true;
}
function locateRetainedKeys(state, ids, slots, previous) {
  const { indexedData } = state;
  const data2 = state.props.data;
  const retained = /* @__PURE__ */ new Map();
  for (const slot of slots) {
    const i = Number(slot);
    retained.set(ids[i], previous && i < data2.length && previous[i] === data2[i] ? i : -1);
  }
  for (let i = 0; i < data2.length; i++) {
    if (previous && i < previous.length && previous[i] === data2[i]) continue;
    const key2 = indexedData.getKey(i);
    const prior = retained.get(key2);
    if (prior === void 0) continue;
    if (prior >= 0) return;
    retained.set(key2, i);
  }
  return retained;
}
function seedLayoutStore(ctx, slots, patch = false) {
  const { state } = ctx;
  const store = state.layout;
  const didFlush = store.fa;
  const previousIds = slots && resetLayoutIdentities(state);
  const { ba: previousData, props, sizes, l: sizesKnown, indexByKey, d: idCache, ga: pendingDataComparison } = state;
  slots ?? (slots = sizesKnown.size || sizes.size ? Object.keys(idCache) : []);
  const length = getDataLength(state);
  const { data: data2 } = props;
  const previous = previousData !== data2 && !state.Ma ? previousData : void 0;
  const compared = pendingDataComparison?.ba === previous && pendingDataComparison?.nextData === data2 ? pendingDataComparison?.byIndex : void 0;
  const delta = previousData ? length - previousData.length : 0;
  const entries = [];
  let retained;
  let total = 0;
  let count = 0;
  for (const slot of slots) {
    const index2 = Number(slot);
    if (!Number.isInteger(index2) || index2 < 0) continue;
    const old = previousIds?.[index2];
    let target = index2;
    let key2;
    if (index2 < length) {
      key2 = previous && old !== void 0 && (previous[index2] === data2[index2] || compared?.[index2] !== void 0) ? old : getId(state, index2);
    } else if (!props.hasReliableKeyExtractor) continue;
    if (previousIds && old !== void 0 && key2 !== old && previousData) {
      const shifted = index2 + delta;
      if (delta && shifted >= 0 && shifted < length && (idCache[shifted] ?? getId(state, shifted)) === old) {
        target = shifted;
        key2 = old;
      } else {
        retained ?? (retained = locateRetainedKeys(state, previousIds, slots, previous));
        if (!retained) return false;
        const moved = retained.get(old);
        if (moved >= 0) {
          target = moved;
          key2 = old;
        } else if (delta) continue;
      }
    }
    if (key2 === void 0) continue;
    if (previousIds) {
      idCache[target] = key2;
      const current = indexByKey.get(key2);
      if (current === target) continue;
      if (current !== void 0) return false;
      indexByKey.set(key2, target);
    }
    if (patch && target === index2 && old === key2 && previousData?.[index2] === data2[index2]) continue;
    const measured = sizesKnown.size ? sizesKnown.get(key2) : void 0;
    const size = measured ?? (sizes.size ? sizes.get(key2) : void 0);
    if (size === void 0) continue;
    if (patch) {
      if (measured !== void 0) store.setMeasuredSize(target, size);
      else store.setCachedSize(target, size);
      continue;
    }
    entries.push({ index: target, size, type: measured === void 0 ? "cached" : "measured" });
    if (measured !== void 0 && measured > 0) {
      total += measured;
      count++;
    }
  }
  if (patch) {
    store.fa = didFlush;
    return true;
  }
  const fixed = previousIds && previous && !state.I && props.getFixedItemSize;
  const settled = didFlush && (entries.length > 0 || !!fixed);
  let estimate = settled ? void 0 : count >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS ? total / count : fixed ? void 0 : getLayoutStorePropEstimatedSize(ctx);
  const start = state.E;
  if (previousIds) store.fa = settled;
  if (fixed && start != null && start > slots.length && start < length && (store.findFirstUnmeasuredIndex() ?? length) >= start) {
    const rows = store instanceof RowLayoutStore ? store.getRowIndex(start) : start;
    const size = store.getOffset(start);
    if (rows && size > 0) {
      estimate = size / rows;
      store.fa = true;
    }
  }
  store.replaceKnownSizeEntries(entries, estimate);
  return true;
}

// src/utils/getItemSize.ts
function getKnownOrFixedItemSize(ctx, index2, key2) {
  const state = ctx.state;
  if (key2 === void 0 && state.props.dataSource && !state.L && !state.n) {
    key2 = state.d[index2];
  }
  key2 ?? (key2 = getId(state, index2));
  const known = state.l.get(key2);
  if (known !== void 0 || !state.props.getFixedItemSize) return known;
  const size = resolveFixedItemLayoutSize(ctx, index2, getDataItem(state, index2), key2);
  if (size !== void 0) setLayoutStoreMeasuredSize(ctx, index2, size);
  return size;
}
function areKnownOrFixedItemSizesAvailable(ctx, startIndex, endIndex) {
  for (let index2 = startIndex; index2 <= endIndex; index2++) {
    if (getKnownOrFixedItemSize(ctx, index2) === void 0) {
      return false;
    }
  }
  return true;
}
function getItemSizeAtIndex(ctx, index2) {
  if (index2 === void 0 || index2 < 0) return;
  const { state } = ctx;
  const key2 = getId(state, index2);
  const { estimatedItemSize, getFixedItemSize } = state.props;
  return state.l.get(key2) ?? (getFixedItemSize && resolveFixedItemLayoutSize(ctx, index2, getDataItem(state, index2), key2)) ?? state.sizes.get(key2) ?? (estimatedItemSize === void 0 ? void 0 : estimatedItemSize + ctx.scrollAxisGap);
}

// src/core/mvcp.ts
var MVCP_POSITION_EPSILON = 0.1;
var NATIVE_END_CLAMP_EPSILON = 1;
function shouldQueueNativeMVCPAdjust(dataChanged, state, positionDiff, prevTotalSize, prevScroll, scrollTarget) {
  if (!dataChanged || !state.props.maintainVisibleContentPosition.data || scrollTarget !== void 0 || positionDiff >= -MVCP_POSITION_EPSILON) {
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
  state.w = void 0;
  const remaining = remainingAfterManual - nativeDelta;
  if (Math.abs(remaining) > MVCP_POSITION_EPSILON) {
    requestAdjust(ctx, remaining, "data");
  }
}
function maybeApplyPredictedNativeMVCPAdjust(ctx) {
  const state = ctx.state;
  const pending = state.w;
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
  const pending = state.w;
  if (!pending) {
    return false;
  }
  const remainingAfterManual = pending.amount - pending.manualApplied;
  const nativeDelta = newScroll - (pending.startScroll + pending.manualApplied);
  const isWrongDirection = remainingAfterManual < 0 && nativeDelta > MVCP_POSITION_EPSILON || remainingAfterManual > 0 && nativeDelta < -MVCP_POSITION_EPSILON;
  const progressTowardAmount = getProgressTowardAmount(remainingAfterManual, nativeDelta);
  if (Math.abs(remainingAfterManual) <= MVCP_POSITION_EPSILON) {
    state.w = void 0;
    return true;
  }
  if (isWrongDirection) {
    state.w = void 0;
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
  if (state.h && peek$(ctx, "isWithinMaintainScrollAtEndThreshold") && progressTowardAmount > MVCP_POSITION_EPSILON) {
    settlePendingNativeMVCPAdjust(ctx, remainingAfterManual, nativeDelta);
    return true;
  }
  if (progressTowardAmount > pending.furthestProgressTowardAmount + MVCP_POSITION_EPSILON) {
    pending.furthestProgressTowardAmount = progressTowardAmount;
    return false;
  }
  if (pending.furthestProgressTowardAmount > MVCP_POSITION_EPSILON && progressTowardAmount < pending.furthestProgressTowardAmount - MVCP_POSITION_EPSILON) {
    state.w = void 0;
    return false;
  }
  return false;
}
function prepareMVCP(ctx, dataChanged, adjustmentSource, prependedCount = 0, idsInView = ctx.state.na) {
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
  const prefersTrailingAnchor = props.alignItemsAtEnd && props.maintainScrollAtEnd;
  const anchorsRetainedPrepend = prefersTrailingAnchor && !state.scrollingTo && prependedCount > 0;
  const anchorCandidateIds = prefersTrailingAnchor && !anchorsRetainedPrepend ? [...idsInView].reverse() : idsInView;
  const scrollingTo = state.scrollingTo;
  if (scrollingTo?.key !== void 0) {
    const nextIndex = state.indexByKey.get(scrollingTo.key);
    if (nextIndex !== void 0) scrollingTo.index = nextIndex;
  }
  const anchorLock = void 0;
  let prevPosition;
  let targetId;
  const idsInViewWithPositions = [];
  const scrollTarget = scrollingTo?.index;
  const scrollingToViewPosition = scrollingTo?.viewPosition;
  const isEndAnchoredScrollTarget = scrollTarget !== void 0 && getDataLength(state) > 0 && scrollTarget >= getDataLength(state) - 1 && (scrollingToViewPosition ?? 0) > 0;
  if (dataChanged && state.J?.sizeOnly) {
    state.J = void 0;
  }
  const explicitAnchor = state.J;
  const shouldMVCP = !!explicitAnchor || (dataChanged ? mvcpData : mvcpScroll);
  const indexByKey = state.indexByKey;
  const prevScroll = state.scroll;
  const prevTotalSize = getContentSize(ctx);
  if (shouldMVCP) {
    if (state.w && scrollTarget === void 0) {
      maybeApplyPredictedNativeMVCPAdjust(ctx);
      return void 0;
    }
    if (explicitAnchor && scrollTarget === void 0) {
      targetId = explicitAnchor.key;
      prevPosition = state.scroll - explicitAnchor.offset;
    } else if (scrollTarget !== void 0) {
      targetId = scrollingTo?.key ?? getId(state, scrollTarget);
    } else if (idsInView.length > 0 && state.v && !dataChanged) {
      targetId = anchorCandidateIds.find((id) => indexByKey.get(id) !== void 0);
    }
    if (dataChanged && idsInView.length > 0 && state.v) {
      for (const id of anchorCandidateIds) {
        const index2 = indexByKey.get(id);
        if (index2 !== void 0) {
          const previousSourcePosition = state.U?.anchors?.get(id);
          if (anchorsRetainedPrepend && (index2 < prependedCount || previousSourcePosition === void 0)) {
            continue;
          }
          const position2 = previousSourcePosition ?? getLayoutOffset(ctx, index2);
          if (position2 !== void 0) {
            idsInViewWithPositions.push({ id, position: position2 });
          }
        }
      }
    }
    if (targetId !== void 0 && prevPosition === void 0) {
      const targetIndex = indexByKey.get(targetId);
      if (targetIndex !== void 0) {
        prevPosition = state.U?.anchors?.get(targetId) ?? getLayoutOffset(ctx, targetIndex);
      }
    }
    return (materializeAnchorRange) => {
      if (scrollTarget !== void 0 && state.scrollingTo !== scrollingTo) {
        return;
      }
      let positionDiff = 0;
      let anchorIdForLock = anchorLock?.id;
      let anchorPositionForLock;
      let skipTargetAnchor = false;
      const data2 = state.indexedData.array ?? [];
      const shouldUseFallbackVisibleAnchor = dataChanged && mvcpData && scrollTarget === void 0 && (() => {
        if (targetId === void 0 || skipTargetAnchor) {
          return true;
        }
        const targetIndex = indexByKey.get(targetId);
        return targetIndex === void 0 || getLayoutOffset(ctx, targetIndex) === void 0;
      })();
      if (shouldUseFallbackVisibleAnchor) {
        for (let i = 0; i < idsInViewWithPositions.length; i++) {
          const { id, position: position2 } = idsInViewWithPositions[i];
          const index2 = indexByKey.get(id);
          if (index2 !== void 0 && shouldRestorePosition) {
            const item = getDataItem(state, index2);
            if (item === void 0 || !shouldRestorePosition(item, index2, data2)) {
              continue;
            }
          }
          const newPosition = getLayoutOffset(ctx, index2);
          if (newPosition !== void 0) {
            positionDiff = newPosition - position2;
            anchorIdForLock = id;
            anchorPositionForLock = newPosition;
            break;
          }
        }
      }
      if (targetId !== void 0 && prevPosition !== void 0) {
        const targetIndex = indexByKey.get(targetId);
        const newPosition = getLayoutOffset(ctx, targetIndex);
        if (newPosition !== void 0) {
          if (scrollingTo?.key === targetId) scrollingTo.index = targetIndex;
          const totalSize = getContentSize(ctx);
          let diff = newPosition - prevPosition;
          if (diff !== 0 && isEndAnchoredScrollTarget && state.scroll + state.scrollLength > totalSize) {
            if (diff > 0) {
              diff = Math.max(0, totalSize - state.scroll - state.scrollLength);
            } else {
              const maxScroll = getScrollRangeEnd(ctx, totalSize);
              state.scroll = maxScroll;
              state.e = maxScroll;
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
        const newSize = getItemSizeAtIndex(ctx, targetIndex);
        const prevSize = scrollingTo.itemSize;
        if (prevSize !== void 0 && newSize !== void 0 && newSize !== prevSize) {
          const fallback = scrollingTo.viewPositionFallback;
          if (fallback) {
            const viewport = state.scrollLength - getContentInsetTop(ctx) - getContentInsetEnd(ctx);
            const alignment = (size) => getViewPositionOffset(
              viewport - Math.max(0, size - ctx.scrollAxisGap),
              scrollingToViewPosition,
              fallback
            );
            positionDiff += alignment(newSize) - alignment(prevSize);
          } else positionDiff += (newSize - prevSize) * scrollingToViewPosition;
          scrollingTo.itemSize = newSize;
        }
      }
      if (materializeAnchorRange && anchorIdForLock !== void 0 && anchorPositionForLock !== void 0) {
        const anchorIndex = indexByKey.get(anchorIdForLock);
        const positionBefore = anchorPositionForLock;
        materializeAnchorRange(
          () => positionDiff + (getLayoutOffset(ctx, anchorIndex) ?? positionBefore) - positionBefore,
          anchorIndex
        );
        const position2 = getLayoutOffset(ctx, anchorIndex);
        if (position2 !== void 0) {
          positionDiff += position2 - anchorPositionForLock;
          anchorPositionForLock = position2;
        }
      }
      const mode2 = getScrollCorrectionMode(ctx, dataChanged, adjustmentSource);
      if (mode2 === "end") positionDiff = getEndCorrection(ctx);
      if (Platform.OS === "android" && !dataChanged && scrollTarget === void 0) {
        const maxScroll = getScrollRangeEnd(ctx);
        if (state.scroll > maxScroll + MVCP_POSITION_EPSILON) {
          const targetScroll = Math.max(0, Math.min(state.scroll + positionDiff, maxScroll));
          state.scroll = maxScroll;
          state.e = maxScroll;
          positionDiff = targetScroll - maxScroll;
        }
      }
      if (shouldQueueNativeMVCPAdjust(dataChanged, state, positionDiff, prevTotalSize, prevScroll, scrollTarget)) {
        state.w = {
          amount: positionDiff,
          furthestProgressTowardAmount: 0,
          manualApplied: 0,
          startScroll: prevScroll
        };
        maybeApplyPredictedNativeMVCPAdjust(ctx);
        return;
      }
      if (Math.abs(positionDiff) > MVCP_POSITION_EPSILON) {
        if (scrollingTo?.animated && adjustmentSource === "item-size" && (Platform.OS === "android" || state.scroll + positionDiff < -getContentInsetTop(ctx))) {
          return;
        }
        if (mode2 === "defer") return;
        const isDataAdjustment = dataChanged && mvcpData;
        requestAdjust(ctx, positionDiff, isDataAdjustment ? "data" : adjustmentSource);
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
  return state.kb;
}

// src/core/updateScroll.ts
function updateScroll(ctx, newScroll, forceUpdate, options) {
  const state = ctx.state;
  const { O: ignoreScrollFromMVCP, Cb: lastScrollAdjustForHistory, V: scrollAdjustHandler, Ba: scrollHistory, scrollingTo } = state;
  const prevScroll = state.scroll;
  if (options?.markHasScrolled !== false) {
    state.ka = true;
  }
  const currentTime = Date.now();
  const adjust = scrollAdjustHandler.getAdjust();
  const adjustChanged = lastScrollAdjustForHistory !== void 0 && Math.abs(adjust - lastScrollAdjustForHistory) > 0.1;
  if (adjustChanged || options?.nativeGeometryChanged) {
    scrollHistory.length = 0;
  }
  if (options?.nativeGeometryChanged) {
    state.k = void 0;
  }
  state.Cb = adjust;
  if (scrollingTo === void 0 && !(scrollHistory.length === 0 && newScroll === state.scroll)) {
    if (!adjustChanged && !options?.nativeGeometryChanged) {
      scrollHistory.push({ scroll: newScroll, time: currentTime });
    }
  }
  if (scrollHistory.length > 5) {
    scrollHistory.shift();
  }
  if (ignoreScrollFromMVCP && !scrollingTo) {
    const { lt, gt } = ignoreScrollFromMVCP;
    if (lt && newScroll < lt || gt && newScroll > gt) {
      state.db = true;
      return;
    }
  }
  state.scroll = newScroll;
  state.jb = currentTime;
  const scrollDelta = Math.abs(newScroll - prevScroll);
  const isUserScrollEvent = !!options?.fromNativeScrollEvent && scrollDelta > 0.1 && true && !adjustChanged && scrollingTo === void 0 && !state.w;
  if (isUserScrollEvent && !options?.nativeGeometryChanged) {
    state.Ia = newScroll > prevScroll ? 1 : -1;
  }
  const didCancelMaintainScrollAtEnd = !!(state.i || state.h || peek$(ctx, "isFollowingEnd")) && (isUserScrollEvent && !options?.nativeGeometryChanged && !state.i && !state.h && !state.H && state.G === void 0 && getContentSize(ctx) - newScroll - state.scrollLength > Math.max(
    EDGE_POSITION_EPSILON,
    (state.props.maintainScrollAtEndThreshold ?? 0) * state.scrollLength
  ));
  if (didCancelMaintainScrollAtEnd) {
    {
      interruptMaintainScrollAtEnd(ctx);
    }
  }
  if (isUserScrollEvent) {
    state.J = void 0;
    if (!state.H && !state.N && state.G === void 0 && newScroll > prevScroll && getContentSize(ctx) - newScroll - state.scrollLength <= 1) {
      state.W = false;
      if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
    }
  }
  const pendingStartEdgeSeek = state.ta;
  let allowedEdge;
  if (options?.fromNativeScrollEvent && pendingStartEdgeSeek) {
    pendingStartEdgeSeek.observedOffset = newScroll;
    allowedEdge = takeStartEdgeSeekAllowance(ctx);
  } else if (isUserScrollEvent) {
    allowedEdge = beginReachedEdgeUserScroll(ctx, newScroll - prevScroll);
  }
  const didResolvePendingNativeMVCPAdjust = resolvePendingNativeMVCPAdjust(ctx, newScroll);
  const scrollLength = state.scrollLength;
  const isLargeUserScrollJump = scrollLength > 0 && scrollingTo === void 0 && scrollDelta > scrollLength && !state.w;
  if (state.synchronousScrollActive && isLargeUserScrollJump) scrollHistory.length = 0;
  const shouldUpdate = isInMVCPActiveMode(state) || state.scroll !== state.Db || !!state.ca || state.props.stickyHeaderIndicesArr.length > 0 || didResolvePendingNativeMVCPAdjust || didCancelMaintainScrollAtEnd || allowedEdge !== void 0 || options?.nativeGeometryChanged || forceUpdate;
  const scrollVelocity = shouldUpdate || state.props.adaptiveRender ? getScrollVelocity(state) : 0;
  updateAdaptiveRender(ctx, scrollVelocity, { forceLight: isLargeUserScrollJump });
  if (shouldUpdate) {
    state.Db = state.scroll;
    state.db = false;
    if (scrollingTo?.animated && options?.fromNativeScrollEvent) {
      if (Platform.OS === "ios") scrollingTo.previousScrollDelta = state.$a;
      state.$a = scrollDelta;
    }
    const runCalculateItems = () => {
      const calculateItemsParams = {
        doMVCP: scrollingTo !== void 0,
        scrollVelocity
      };
      if (options?.preparingIndex) calculateItemsParams.preparingIndex = true;
      if (isLargeUserScrollJump) {
        calculateItemsParams.drawDistanceMode = "visible-first";
        const previousNativeScroll = options?.previousNativeScroll;
        if (isUserScrollEvent && true && state.p && !state.props.hasExternalScroll && !options?.nativeGeometryChanged && !ignoreScrollFromMVCP && !pendingStartEdgeSeek && (!state.n || state.wa === state.g) && previousNativeScroll !== void 0 && previousNativeScroll - newScroll > scrollLength && Math.abs(getDistanceFromStart(ctx, newScroll)) <= EDGE_POSITION_EPSILON && getDistanceFromStart(ctx, previousNativeScroll) > EDGE_POSITION_EPSILON) {
          calculateItemsParams.nativeStartEdgeJump = true;
          const firstPosition = getLayoutOffset(ctx, 0);
          if (state.props.maintainVisibleContentPosition.size && firstPosition !== void 0) {
            state.J = {
              key: getDataKey(state, 0),
              offset: newScroll - firstPosition,
              sizeOnly: true
            };
          }
        }
      }
      state.C?.(calculateItemsParams);
      checkThresholds(ctx, allowedEdge);
    };
    if (isLargeUserScrollJump) {
      state.ha = void 0;
      state.w = void 0;
      state.F = { keys: /* @__PURE__ */ new Set() };
      state.a.cancel("v" /* mvcpRecalculate */);
      if (options?.fromLayoutClamp) runCalculateItems();
      else flushSync(runCalculateItems);
      scheduleFullDrawDistancePrewarm(ctx);
    } else {
      runCalculateItems();
    }
    const shouldMaintainScrollAtEndAfterPendingSettle = !!state.h || !!state.props.maintainScrollAtEnd?.onDataChange;
    if (didResolvePendingNativeMVCPAdjust && shouldMaintainScrollAtEndAfterPendingSettle) {
      state.h = false;
      ctx.doMaintainScrollAtEnd();
    }
    state.kb = false;
  } else {
    checkThresholds(ctx, allowedEdge);
  }
}

// src/core/cancelScroll.ts
function cancelScroll(ctx, stopAnimation = true, commitAdjust = true, inputDelta = 0, cancelledOffset) {
  const { state } = ctx;
  const source = state.scrollingTo?.j ;
  const observed = cancelledOffset ?? getObservedScrollOffset(
    ctx,
    source?.origin?.offset ?? source?.offset ?? (peek$(ctx, "c" /* scrollAdjustPending */) ? state.e : void 0)
  );
  const wasAnimating = cancelledOffset !== void 0 || !!state.scrollingTo?.animated || !!state.b?.stopAnimation;
  const stopped = wasAnimating && stopAnimation;
  const stopOffset = stopped && inputDelta ? clampScrollOffset(ctx, observed + inputDelta) : observed;
  releaseScrollOwners(ctx, true);
  state.e = stopOffset;
  const ignoreScrollFromMVCP = state.O;
  if (peek$(ctx, "c" /* scrollAdjustPending */)) state.O = void 0;
  updateScroll(ctx, stopOffset, true, { markHasScrolled: false });
  state.O = ignoreScrollFromMVCP;
  if (stopped) stopScrollAnimation(ctx, observed, inputDelta);
  if (commitAdjust) state.V.commitPendingAdjust();
  else state.V.supersedePendingAdjust();
  return stopped;
}
function stopScrollAnimation(ctx, observed = getObservedScrollOffset(ctx), inputDelta = 0) {
  const { state } = ctx;
  const scroller = state.q.current;
  const offset = observed + inputDelta;
  const x = !state.props.horizontal ? 0 : inputDelta ? getNativeScrollPoint(ctx, offset).x : scroller?.getCurrentScrollOffset?.() ?? getNativeScrollPoint(ctx, observed).x;
  scroller?.scrollTo({ animated: false, x, y: state.props.horizontal ? 0 : offset });
}
function releaseScrollOwners(ctx, supersedeInitial) {
  const { state } = ctx;
  interruptMaintainScrollAtEnd(ctx);
  cancelImperativeScroll(state);
  state.P = void 0;
  state.J = void 0;
  if (supersedeInitial) supersedeInitialScroll(ctx);
  clearPreservedInitialScrollTarget(state);
  syncScrollActive(ctx);
}
function interruptUserScroll(ctx, inputDelta = 0, cancelledAnimationOffset) {
  if (ctx.state.scrollingTo || ctx.state.b?.waiting || ctx.state.initialScroll && !ctx.state.p) {
    return cancelScroll(ctx, false, true, inputDelta, cancelledAnimationOffset) && inputDelta !== 0;
  }
  releaseScrollOwners(ctx, false);
  return false;
}

// src/core/scrollRequestTracker.ts
function supersedeInstantScroll(ctx, request) {
  const { state } = ctx;
  const source = state.scrollingTo?.j;
  const prior = state.b?.xa;
  if (source?.oa) {
    cancelScroll(ctx, false, false, 0, source.offset);
    request.xa = prior;
  } else if (source) {
    const { scroll } = state;
    request.xa = {
      max: prior ? Math.max(prior.max, scroll) : scroll,
      min: prior ? Math.min(prior.min, scroll) : scroll,
      origin: prior?.origin ?? source.offset
    };
  }
}
function startScrollRequest(ctx, resolve, isInternal = false) {
  const { state } = ctx;
  const previous = state.b;
  const request = { resolve, waiting: true };
  if (!isInternal) {
    state.scrollPreparation?.release();
    state.ta = void 0;
    if (state.scrollingTo?.animated) {
      request.stopAnimation = true;
      const sent = state.scrollingTo?.r?.issued ;
      cancelScroll(ctx, false, false);
      if (sent !== void 0) {
        if (!state.q.current?.getCurrentScrollOffset) request.motionOrigin = sent;
        const origin = state.scroll;
        if (Math.abs(sent - origin) > 1) {
          request.xa = {
            max: Math.max(origin, sent),
            min: Math.min(origin, sent),
            origin
          };
        }
      }
    } else {
      if (previous?.stopAnimation) {
        request.stopAnimation = true;
        request.motionOrigin = previous.motionOrigin;
        request.xa = previous.xa;
      }
      supersedeInstantScroll(ctx, request);
    }
    state.a.cancel("d" /* appScrollRearm */);
    state.P = void 0;
    state.J = void 0;
    state.F = void 0;
    interruptMaintainScrollAtEnd(ctx);
  }
  if (state.b && state.b !== previous) {
    resolve();
    return request;
  }
  const settle = detachScrollRequest(state, previous);
  state.b = request;
  set$(ctx, "isScrollActive", true);
  settle?.();
  return request;
}
function dispatchScrollRequest(ctx, request, run) {
  const { state } = ctx;
  if (request !== state.b || !request.waiting) return;
  request.waiting = false;
  const started = run();
  if (request !== state.b) return;
  if (request.stopAnimation) {
    request.motionOrigin = void 0;
    request.stopAnimation = false;
    if (started !== true) {
      stopScrollAnimation(ctx);
      state.V.commitPendingAdjust();
      if (request !== state.b) return;
    }
  }
  if (started === "unreachable" || !started && state.scrollingTo) {
    cancelScroll(ctx);
  } else if (!started || !state.scrollingTo) {
    detachScrollRequest(state, request)?.();
    syncScrollActive(ctx);
    rearmEndFollowIfSettled(ctx);
  }
}
function runScrollIfIdle(ctx, run) {
  if (ctx.state.b || ctx.state.scrollingTo) return Promise.resolve();
  return new Promise((resolve) => {
    dispatchScrollRequest(ctx, startScrollRequest(ctx, resolve, true), run);
  });
}

// src/core/doMaintainScrollAtEnd.ts
function doMaintainScrollAtEnd(ctx, options) {
  const state = ctx.state;
  if (state.isUnmounted) return false;
  if (state.H || state.G !== void 0 || state.q.current?.isScrollInRange?.() === false) {
    finishMaintainScrollAtEnd(ctx);
    return false;
  }
  const {
    v: didContainersLayout,
    p: didFinishInitialScroll,
    w: pendingNativeMVCPAdjust,
    props: { maintainScrollAtEnd }
  } = state;
  const initialEndScrollOwnsViewport = state.scrollingTo?.c || false;
  if (initialEndScrollOwnsViewport && maintainScrollAtEnd && !state.W && !state.b?.waiting && isEndOfContentTarget(state.initialScroll, getDataLength(state))) {
    state.h = true;
    return false;
  }
  const immediate = options?.immediate && false;
  const isWithinMaintainScrollAtEndThreshold = peek$(ctx, "isWithinMaintainScrollAtEndThreshold");
  const isReplayingPendingMaintain = !!state.h;
  const shouldMaintainScrollAtEnd = !!(canFollowEnd(state) && (peek$(ctx, "isFollowingEnd") || isWithinMaintainScrollAtEndThreshold || isReplayingPendingMaintain || state.scrollingTo?.o) && maintainScrollAtEnd);
  if (!shouldMaintainScrollAtEnd) {
    if (pendingNativeMVCPAdjust) state.h = false;
    else finishMaintainScrollAtEnd(ctx);
    return false;
  }
  set$(ctx, "isFollowingEnd", true);
  if (!state.scrollingTo || false) {
    const scroller = state.q.current;
    const nativeMax = scroller?.getMaxScrollOffset?.();
    const observed = scroller?.getCurrentScrollOffset?.();
    if (nativeMax !== void 0 && observed !== void 0 && nativeMax < state.scroll - 1 && Math.abs(observed - nativeMax) <= 1) {
      state.h = true;
      state.e = observed;
      updateScroll(ctx, observed, true, { fromLayoutClamp: true, markHasScrolled: false });
    }
  }
  if (options?.prepareOnly) return true;
  const anchorIndex = state.props.anchoredEndSpace?.anchorIndex;
  const dataLength = getDataLength(state);
  if (state.scrollPreparation?.holdEnd || !didContainersLayout || // Wait for the anchored tail to be measured.
  anchorIndex !== void 0 && anchorIndex >= 0 && anchorIndex < dataLength && !areKnownOrFixedItemSizesAvailable(ctx, anchorIndex, dataLength - 1) || // Native MVCP must finish its clamp before end following takes ownership.
  pendingNativeMVCPAdjust) {
    state.h = true;
    return false;
  }
  if (state.scrollingTo || state.b) {
    if (options?.immediate && !maintainScrollAtEnd.animated && state.scrollingTo?.o && !state.scrollingTo.animated) {
      state.h = false;
      ctx.scrollToEnd({ animated: false, viewOffset: state.scrollingTo.viewOffset });
      return true;
    }
    state.h = true;
    return false;
  }
  state.h = false;
  const contentSize = getContentSize(ctx);
  if (contentSize < state.scrollLength) {
    state.scroll = clampScrollOffset(ctx, 0);
  }
  if (!state.i || immediate && (state.i === "pending-instant" || state.i === "instant")) {
    const pendingState = maintainScrollAtEnd.animated ? "pending-animated" : "pending-instant";
    const activeState = maintainScrollAtEnd.animated ? "animated" : "instant";
    state.scroll;
    state.i = pendingState;
    const run = () => {
      if (state.i !== pendingState) return;
      if (state.H || state.G !== void 0 || state.q.current?.isScrollInRange?.() === false || // Layout may move the end beyond the threshold. Only web offset changes
      // cancel here; native user input is canceled by its drag handler.
      !isReplayingPendingMaintain && !peek$(ctx, "isWithinMaintainScrollAtEndThreshold") && false) {
        finishMaintainScrollAtEnd(ctx);
      } else if (state.scrollPreparation?.holdEnd || state.scrollingTo || state.b) {
        state.h = true;
        state.i = void 0;
      } else if (state.O ? isAtTargetPixel(state, state.scroll, getEndTargetOffset(ctx, options?.viewOffset)) : options?.viewOffset !== void 0 && state.u !== void 0 && isAtTargetPixel(state, state.u, getEndTargetOffset(ctx, options.viewOffset))) {
        finishMaintainScrollAtEnd(ctx);
      } else {
        state.i = activeState;
        const scrollPromise = runScrollIfIdle(
          ctx,
          () => ctx.scrollToEnd({ animated: maintainScrollAtEnd.animated, viewOffset: options?.viewOffset })
        );
        void scrollPromise.then(() => {
          if (state.i === activeState && !state.scrollingTo && !state.b) {
            if (state.h) {
              state.i = void 0;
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
      state.a.frame(run, "t" /* maintainScrollAtEnd */);
    }
  } else if (state.i === "animated" || state.i === "instant" || // Only scrollers without size events lack the Android extent check before dispatch.
  Platform.OS === "android" && state.Aa === void 0 && state.i === "pending-instant") {
    state.h = true;
  }
  return true;
}

// src/core/finishScrollTo.ts
function finishScrollTo(ctx) {
  const state = ctx.state;
  const scrollingTo = state?.scrollingTo;
  if (scrollingTo) {
    state.a.flush("h" /* checkFinishedScrollRetryFrame */);
    if (state.scrollingTo !== scrollingTo) return;
    const request = state.b?.waiting ? void 0 : state.b;
    const finishesInitialScroll = scrollingTo.c || state.initialScroll !== void 0;
    const waitForCompletionFrame = finishesInitialScroll && !!scrollingTo.waitForInitialScrollCompletionFrame;
    const resolve = waitForCompletionFrame ? void 0 : detachScrollRequest(state, request);
    state.Ba.length = 0;
    replaceScrollTarget(state);
    syncScrollActive(ctx);
    if (PlatformAdjustBreaksScroll || Platform.OS === "macos") {
      state.V.commitPendingAdjust(scrollingTo);
    }
    const complete = () => {
      if (waitForCompletionFrame) {
        if (request && state.b !== request) return;
        detachScrollRequest(state, request)?.();
        syncScrollActive(ctx);
      } else {
        resolve?.();
      }
      if (state.h) {
        state.i = void 0;
        doMaintainScrollAtEnd(ctx, {
          immediate: !!scrollingTo.c,
          viewOffset: scrollingTo.o ? scrollingTo.viewOffset : void 0
        });
      }
    };
    if (finishesInitialScroll) {
      const isOffsetSession = state.initialScroll?.kind === "offset";
      const shouldPreserveResizeTarget = !!scrollingTo.c && getDataLength(state) > 0 && state.initialScroll?.viewPosition === 1;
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
var NATIVE_SCROLL_SETTLE_MS = 64;
var SILENT_INITIAL_SCROLL_RETRY_DELAY_MS = 16;
function isNativeOffsetBehind(observedOffset, targetOffset) {
  return observedOffset < targetOffset - 1;
}
function reissueClampedNativeEndScroll(ctx, size) {
  const state = ctx.state;
  const target = state.scrollingTo;
  if (Platform.OS === "android" && size !== void 0) {
    state.Aa = size;
    if (scheduleAndroidScroll(ctx) || target?.j?.oa) return;
  }
  if (!target?.o || target.animated) return;
  const retry = (waitForScroll) => {
    if (state.scrollingTo !== target || state.b?.waiting) return;
    const targetOffset = getCurrentTargetOffset(ctx, target);
    const needsRetry = state.u === void 0 ? targetOffset > 1 || Math.abs(targetOffset - state.scroll) > 1 : isNativeOffsetBehind(state.u, targetOffset);
    if (!needsRetry || target.endRetry?.offset === targetOffset && target.endRetry.size === size) return;
    if (waitForScroll && state.scroll === targetOffset) {
      state.a.frame(() => retry(false), "x" /* platformScrollCompletion */);
      return;
    }
    const scroller = state.q.current;
    if (!scroller) return;
    target.endRetry = { offset: targetOffset, size };
    scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, targetOffset) });
  };
  state.a.cancel("x" /* platformScrollCompletion */);
  retry(true);
}
function getLanding(ctx, target) {
  const { state } = ctx;
  const webInitial = false;
  const scroll = state.e;
  const offset = getCurrentTargetOffset(ctx, target);
  const indexed = isIndexScrollTarget(ctx, target) && state.layout?.hasIndex(target.index);
  const issued = getIssuedOffset(target);
  const adjusted = offset + state.V.getAdjust();
  const allowAdjust = !webInitial && !indexed && (!target.animated || Platform.OS === "ios");
  const waitingForEnd = target.o && !state.i && !target.c && !target.animated && state.u !== void 0 && isNativeOffsetBehind(state.u, Math.min(offset, adjusted));
  return {
    aligned: !waitingForEnd && (Math.abs(scroll - offset) < 1 || allowAdjust && Math.abs(scroll - adjusted) < 1) && Math.abs(scroll - clampScrollOffset(ctx, scroll, target)) < 1,
    indexed,
    issued,
    moved: Math.abs(offset - issued) > 1,
    offset
  };
}
function checkFinishedScroll(ctx, options) {
  const { scrollingTo: target, a: scheduledWork } = ctx.state;
  if (!target) return;
  if (options?.onlyIfAligned && (!target.c || target.animated || !getLanding(ctx, target).aligned))
    return;
  scheduledWork.frame(() => checkFinishedScrollFrame(ctx), "g" /* checkFinishedScrollFrame */);
}
function checkFinishedScrollFrame(ctx, settled = false) {
  const { state } = ctx;
  const { scrollingTo: target, a: scheduledWork, e: scrollPending } = state;
  if (!target || target.j) return;
  const { aligned, indexed, issued, moved, offset } = getLanding(ctx, target);
  const animated = target.animated && !target.c;
  if (moved && target.r && Math.abs(scrollPending - issued) < 1 && !scheduledWork.has("x" /* platformScrollCompletion */)) {
    retryScroll(ctx, target, offset);
    return;
  }
  if (animated && moved) {
    if (target.o && (target.viewOffset ?? 0) > 0 && offset < issued) {
      if (!target.r && !aligned) {
        scheduledWork.cancel("f" /* checkFinishedScrollFallback */);
        checkFinishedScrollFallback(ctx);
        retryScroll(ctx, target, offset, true);
      }
      return;
    }
    if (indexed && !isEndAlignedLastItemTarget(ctx, target)) return;
  }
  if (!aligned || target.c && !state.ka && offset > 1) return;
  if (animated && !settled && !isAtTargetPixel(state, scrollPending, offset)) {
    const quiet = state.N ? USER_MOMENTUM_STALL_TIMEOUT_MS : NATIVE_SCROLL_SETTLE_MS;
    const remaining = quiet - (Date.now() - (state.ab ?? 0));
    if (remaining > 0) {
      scheduledWork.timeout(
        () => checkFinishedScrollFrame(ctx, true),
        remaining,
        "g" /* checkFinishedScrollFrame */
      );
      return;
    }
  }
  finishScrollTo(ctx);
}
function retryScroll(ctx, target, offset, animated = false) {
  {
    ctx.state.Ga = void 0;
    if (target.r) target.r.issued = offset;
  }
  if (!target.c) target.targetOffset = offset;
  ctx.state.q.current?.scrollTo({ animated, ...getNativeScrollPoint(ctx, offset) });
}
function hasPendingInitialOffset(state) {
  return !state.p && (state.initialScroll?.completion?.pendingOffset ?? 0) > 1;
}
function canFinishInitial(ctx, target) {
  if (!target.c) return false;
  const { state } = ctx;
  if (state.e <= 1 && getDataLength(state) > 0 && getContentSize(ctx) <= state.scrollLength) return true;
  const initial = state.initialScroll;
  const offset = getIssuedOffset(target);
  return !target.animated && state.v && (!initial || initial.kind === "offset") && (state.ka || !initial?.completion?.Oa) && offset > 1 && Math.abs(state.scroll - offset) <= 1 && Math.abs(state.e - offset) <= 1 && (target.waitForInitialScrollCompletionFrame || hasPendingInitialOffset(state));
}
function initialRetryOffset(ctx, target, landing = getLanding(ctx, target)) {
  const { state } = ctx;
  const completion = state.initialScroll?.completion;
  const offset = landing.indexed ? landing.offset : completion?.pendingOffset ?? target.targetOffset ?? state.e;
  if (completion?.pendingOffset !== void 0) completion.pendingOffset = offset;
  return offset;
}
function checkFinishedScrollFallback(ctx) {
  const { state } = ctx;
  const { a: scheduledWork, scrollingTo: target, Fa: geometry } = state;
  if (!target || scheduledWork.has("f" /* checkFinishedScrollFallback */) || scheduledWork.has("b" /* androidScroll */)) {
    return;
  }
  const silent = target.c && state.initialScroll?.completion?.Oa && !state.ka;
  const waitForNative = target.j?.jump?.dispatch || state.i === "instant" && geometry && state.u !== void 0 && state.u + geometry.length >= geometry.content - 1 || target.animated;
  const nativeRequest = !target.c;
  let checks = 0;
  let previousScroll = state.e;
  const schedule = (delay) => {
    if (state.scrollingTo === target) scheduledWork.timeout(check, delay, "f" /* checkFinishedScrollFallback */);
  };
  const check = () => {
    if (state.scrollingTo !== target) return;
    if (target.j?.jump?.dispatch) return target.j.jump.dispatch();
    const landing = getLanding(ctx, target);
    const { aligned, indexed, moved, offset } = landing;
    const following = target.o && state.i;
    const progress = target.animated && following === "animated" && Math.abs(state.e - previousScroll) > 0.1;
    previousScroll = state.e;
    const moving = nativeRequest && target.animated && Date.now() - (state.ab ?? 0) < USER_MOMENTUM_STALL_TIMEOUT_MS;
    if ((progress || moving) && (!aligned || moved || scheduledWork.has("g" /* checkFinishedScrollFrame */))) {
      checks = 0;
      return schedule(100);
    }
    const pending = !state.ka && hasPendingInitialOffset(state);
    const exhausted = ++checks > (pending && !silent ? 20 : 5);
    const silentLanding = Platform.OS === "android" && silent && aligned;
    const completion = state.initialScroll?.completion;
    if (silentLanding && completion && completion.Oa !== "retried") {
      const end = initialRetryOffset(ctx, target, landing);
      completion.Oa = "retried";
      retryScroll(ctx, target, end >= 1 ? end - 1 : end + 1);
      if (state.scrollingTo !== target) return;
      scheduledWork.frame(
        () => retryScroll(ctx, target, initialRetryOffset(ctx, target)),
        "h" /* checkFinishedScrollRetryFrame */
      );
      return schedule(SILENT_INITIAL_SCROLL_RETRY_DELAY_MS);
    }
    const retry = !exhausted && (target.r ? scheduledWork.has("x" /* platformScrollCompletion */) || moved : nativeRequest && !aligned && (isEndAlignedLastItemTarget(ctx, target) || indexed && (moved || Platform.OS === "ios" && !target.animated)));
    const retryJump = Platform.OS === "ios" && checks === 1 && !target.o && target.j?.jump && !state.b?.waiting;
    if (retry || retryJump) {
      if (target.r) scheduledWork.cancel("x" /* platformScrollCompletion */);
      const animated = !!target.animated && !target.r;
      retryScroll(ctx, target, offset, animated);
      return schedule(animated ? USER_MOMENTUM_STALL_TIMEOUT_MS : 100);
    }
    if (exhausted || silentLanding || state.ka && (!target.c || aligned) || canFinishInitial(ctx, target)) {
      if (nativeRequest && !following && !state.b?.waiting && !aligned) {
        cancelScroll(ctx, false);
      } else {
        finishScrollTo(ctx);
      }
      return;
    }
    if (pending || target.c && !aligned) {
      retryScroll(ctx, target, initialRetryOffset(ctx, target, landing));
    }
    schedule(silent ? SILENT_INITIAL_SCROLL_RETRY_DELAY_MS : 100);
  };
  if (canFinishInitial(ctx, target)) return schedule(0);
  if (silent) return schedule(SILENT_INITIAL_SCROLL_RETRY_DELAY_MS);
  const slow = waitForNative || target.c || !state.v;
  schedule(slow ? USER_MOMENTUM_STALL_TIMEOUT_MS : 100);
}

// src/core/stickyHeaders.ts
function haveStickyHeadersChanged(state) {
  const headers = state.props.stickyHeaderIndicesSet;
  return state.ca?.indices !== (headers?.size ? headers : void 0);
}
function notifyStickyHeaderChange(state, index2) {
  const { onStickyHeaderChange } = state.props;
  if (index2 >= 0 && onStickyHeaderChange) {
    const item = getDataItem(state, index2, state.M.get(state.d[index2]));
    if (item !== void 0) onStickyHeaderChange({ index: index2, item });
  }
}
function lastAtOrBefore(indices, value, layout) {
  let low = 0;
  let high = indices.length;
  while (low < high) {
    const mid = low + high >>> 1;
    const index2 = indices[mid];
    const position2 = layout ? getLayoutOffsetForStore(layout, index2) : index2;
    if (position2 !== void 0 && position2 <= value) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}
function getStickyHeaderPosition(state, index2) {
  const indices = state.props.stickyHeaderIndicesArr;
  if (!state.ca?.sorted || state.ca.indices !== state.props.stickyHeaderIndicesSet) {
    return indices.indexOf(index2);
  }
  const position2 = lastAtOrBefore(indices, index2);
  return indices[position2] === index2 ? position2 : -1;
}
function findCurrentStickyIndex(layout, indices, scroll, sorted, previous) {
  if (!layout) return -1;
  if (sorted) {
    if (previous !== void 0 && (previous === -1 || (getLayoutOffsetForStore(layout, indices[previous]) ?? Infinity) <= scroll) && (getLayoutOffsetForStore(layout, indices[previous + 1]) ?? Infinity) > scroll)
      return previous;
    return lastAtOrBefore(indices, scroll, layout);
  }
  for (let i = indices.length - 1; i >= 0; i--) {
    const index2 = indices[i];
    const top = getLayoutOffsetForStore(layout, index2);
    if (top !== void 0 && scroll >= top) return i;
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
  const { Aa: androidContentSize, scrollingTo, scrollLength } = ctx.state;
  if (androidContentSize === void 0 || !scrollingTo?.animated || scrollingTo.c || scrollingTo.r || scrollLength <= 0)
    return;
  const scroll = ctx.state.b?.motionOrigin ?? ctx.state.scroll;
  const distance = Math.abs(offset - scroll);
  if (distance <= scrollLength) return;
  if (distance <= MAX_ANIMATED_SCROLL_VIEWPORTS * scrollLength) return scroll;
  if (motionFrames(distance, scrollLength) > MAX_MOTION_FRAMES)
    return offset - Math.sign(offset - scroll) * scrollLength;
}
function captureSource(ctx, start, end) {
  const { d: idCache, scroll } = ctx.state;
  const keys = /* @__PURE__ */ new Set();
  for (let i = start; i <= end; i++) keys.add(idCache[i]);
  const stickyIndex = peek$(ctx, "activeStickyIndex");
  if (stickyIndex >= 0) keys.add(idCache[stickyIndex]);
  return { keys, offset: scroll, stickyIndex };
}
function prepareScroll(ctx, target, dispatch) {
  const state = ctx.state;
  const android = state.Aa !== void 0;
  if (!android && (target.animated || Math.abs(target.targetOffset - state.scroll) < state.scrollLength)) {
    return dispatch(false);
  }
  const issued = ctx.state.b?.motionOrigin;
  if (target.animated && issued !== void 0 && Math.abs(issued - state.scroll) > 1) {
    target.j = captureSource(ctx, state.startBuffered, state.endBuffered);
    state.scroll = issued;
  }
  const { scroll, scrollLength } = state;
  const startOffset = target.targetOffset;
  const planMotion = () => {
    const distance = Math.abs(state.scroll - target.targetOffset);
    const length = state.scrollLength;
    const long2 = length > 0 && distance > MAX_ANIMATED_SCROLL_VIEWPORTS * length;
    target.r = void 0;
    if (length > 0 && distance > 2 && (long2 || ctx.syncStickyOffset)) {
      const frames = motionFrames(distance, length);
      if (frames <= MAX_MOTION_FRAMES)
        target.r = { frames, issued, lead: MOTION_LEAD_VIEWPORTS * length + 1 };
    }
    return long2;
  };
  const long = target.animated && planMotion();
  const send = (prepared = true) => {
    if (state.scrollingTo !== target || state.b?.waiting) return;
    if (prepared) {
      if (!target.r || target.index !== void 0 || target.o)
        target.targetOffset = getCurrentTargetOffset(ctx, target);
      if (target.animated && (target.targetOffset !== startOffset || scroll !== state.scroll || scrollLength !== state.scrollLength)) {
        planMotion();
        state.k = void 0;
        state.C?.();
        if (state.scrollingTo !== target) return;
      }
    }
    const { E: startNoBuffer, S: endNoBuffer } = state;
    if (target.j?.oa) return dispatch(prepared);
    const distance = Math.abs(state.scroll - target.targetOffset);
    if (!target.animated && startNoBuffer !== null && endNoBuffer !== null && distance > 1) {
      const prior = ctx.state.b?.xa;
      const source = captureSource(ctx, startNoBuffer, endNoBuffer);
      if (prior) source.origin = { offset: state.u ?? prior.origin, stickyIndex: -1 };
      source.oa = (!android || !!ctx.syncStickyOffset) && distance >= state.scrollLength;
      target.j = source;
    }
    dispatch(prepared);
  };
  const waitForExtent = needsAndroidExtent(ctx, target.targetOffset);
  if (!waitForExtent && !long) return send(false);
  state.C?.();
  if (state.scrollingTo !== target) return;
  state.a.timeout(send, USER_MOMENTUM_STALL_TIMEOUT_MS, "b" /* androidScroll */);
  if (!waitForExtent && ctx.ra === void 0) scheduleAndroidScroll(ctx);
}
function doScrollTo(ctx, params) {
  var _a, _b, _c;
  const state = ctx.state;
  const { animated, horizontal = state.props.horizontal, c: isInitialScroll, offset } = params;
  const isAnimated = !!animated;
  const { q: refScroller, scrollingTo: target } = state;
  const scroller = refScroller.current;
  if (!scroller) {
    return;
  }
  const point = getNativeScrollPoint(ctx, offset, horizontal);
  const source = !isAnimated ? target?.j : void 0;
  state.G = void 0;
  state.Ga = void 0;
  if (!isAnimated && !source) ctx.syncStickyOffset?.(horizontal ? point.x : point.y);
  if (isAnimated) {
    const motion = target?.r;
    if (target && motion) {
      let frame = 0;
      let progress = 0;
      let budget = MAX_MOTION_FRAMES;
      let lastFrame = Date.now();
      const tick = () => {
        const issued = motion.issued ?? state.scroll;
        const end = target.index === void 0 ? offset : getCurrentTargetOffset(ctx, target);
        const previousEnd = target.targetOffset ?? offset;
        if (Math.abs(end - previousEnd) > motion.lead / 2 || (end - issued) * (previousEnd - issued) < 0) {
          target.targetOffset = end;
          motion.frames = motionFrames(Math.abs(end - issued), state.scrollLength);
          frame = progress = 0;
          state.k = void 0;
          state.C?.();
          if (state.scrollingTo !== target) return;
          state.a.frame(tick, "x" /* platformScrollCompletion */);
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
          const position2 = last ? end : issued + step;
          if (!skip && Math.abs(position2 - state.scroll) > motion.lead) continue;
          budget--;
          frame = i;
          progress = next;
          target.targetOffset = end;
          if (last || Math.abs(position2 - issued) >= 1) {
            motion.from ?? (motion.from = issued);
            motion.issued = position2;
            scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, position2, horizontal) });
          }
          if (last || state.scrollingTo?.r !== motion) return;
          break;
        }
        state.a.frame(tick, "x" /* platformScrollCompletion */);
      };
      state.a.frame(tick, "x" /* platformScrollCompletion */);
      checkFinishedScrollFallback(ctx);
      return;
    }
    const start = getScrollStart(ctx, offset);
    if (start !== void 0 && start !== state.scroll) {
      scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, start, horizontal) });
      if (state.scrollingTo !== target) return;
    }
  }
  const sticky = source?.oa ? state.ca?.currentIndex ?? -1 : void 0;
  if (source && sticky !== void 0 && (state.Aa === void 0 || sticky >= 0 || source.stickyIndex >= 0)) {
    const refresh = () => set$(ctx, "e" /* stickySettle */, (peek$(ctx, "e" /* stickySettle */) ?? 0) + 1);
    const project = (index2) => {
      source.jump = {
        dispatch() {
          this.dispatch = void 0;
          if (ctx.syncStickyOffset && state.ca?.indices !== state.props.stickyHeaderIndicesSet) {
            state.C?.();
            if (state.scrollingTo?.j?.jump !== this) return;
          }
          if (target?.o && getCurrentTargetOffset(ctx, target) !== offset) {
            ctx.scrollToEnd({ animated: false, viewOffset: target.viewOffset });
            return;
          }
          const current = state.ca?.currentIndex ?? -1;
          if (current !== index2 && current >= 0) {
            project(current);
            return;
          }
          source.oa = false;
          scroller.scrollTo({ animated: false, ...point });
          if (state.scrollingTo === target) checkFinishedScrollFallback(ctx);
          if (state.scrollingTo?.j === source && current !== source.stickyIndex) {
            set$(ctx, "activeStickyIndex", current);
            notifyStickyHeaderChange(state, current);
          }
        },
        index: index2,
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
  if (source) source.oa = false;
  scroller.scrollTo({ animated: isAnimated, ...point });
  if (state.scrollingTo !== target) return;
  if (isInitialScroll && state.initialScroll) {
    (_a = state.initialScroll).completion ?? (_a.completion = {});
    (_b = state.initialScroll.completion)[_c = "Oa"] ?? (_b[_c] = "sent");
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
  const store = ctx.state.layout;
  if (store?.length && ctx.state.props.getFixedItemSize) {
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
  if ((initialScroll.kind ?? ctx.state.initialScroll?.kind) === "offset") {
    return initialScroll.contentOffset ?? 0;
  }
  const { dataSource, getFixedItemSize } = ctx.state.props;
  const store = ctx.state.layout;
  const length = store?.length ?? 0;
  const target = clampScrollIndex(initialScroll.kind === "end" ? length : initialScroll.index ?? 0, length);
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
  const { scrollLength } = ctx.state;
  const buffer = (isEnd ? ctx.state.props.drawDistance : getEffectiveDrawDistance(ctx)) * 1.5;
  const getEnd = (index2) => store.getOffset(index2) + store.getSize(index2);
  let first = -1;
  let last = -1;
  for (; ; ) {
    const offset = getOffset();
    const start = offset - getStartOffsetAdjustment(ctx) - buffer;
    const end = start + scrollLength + buffer * 2;
    let shift = 0;
    let didChange = false;
    const resolve = (from, to) => {
      for (let index2 = store.findFirstUnmeasuredIndex(Math.max(from, sampled)); index2 !== void 0 && index2 <= to; index2 = store.findFirstUnmeasuredIndex(index2 + 1)) {
        const size = store.getSize(index2);
        if (materializeFixedLayoutStoreIndex(ctx, index2)) {
          didChange = true;
          if (isEnd || index2 < target) shift += store.getSize(index2) - size;
        }
      }
    };
    if (first < 0) {
      first = last = isEnd && store.getOffset(target) <= end ? target : store.findIndexRangeAtOffsets(start + buffer, start + buffer)?.start ?? target;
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
  const baseOffset = calculateOffsetForIndex(ctx, initialScroll.index);
  const target = {
    ...initialScroll,
    $: isEndOfContentTarget(initialScroll, getDataLength(ctx.state))
  };
  return alignScrollTarget(ctx, target, baseOffset);
}

// src/core/scrollTo.ts
function findVisibleItemIndex(ctx, viewportStart, viewportEnd) {
  const store = ctx.state.layout;
  const range = store?.findIndexRangeAtOffsets(viewportStart, viewportEnd);
  if (!range || !store) return void 0;
  for (let index2 = range.start; index2 <= range.end; index2++) {
    const top = store.getOffset(index2);
    if (top >= viewportEnd) break;
    const bottom = top + store.getSize(index2) - ctx.scrollAxisGap;
    if (bottom > viewportStart && bottom > top) return index2;
  }
  return void 0;
}
function getScrollTargetViewport(ctx, target, targetOffset) {
  const itemOffset = getItemSpaceOffset(ctx, targetOffset, target.index === void 0 ? void 0 : 0);
  const approach = (getScrollStart(ctx, targetOffset) ?? targetOffset) - targetOffset ;
  const start = Math.max(0, itemOffset + Math.min(0, approach));
  return { end: Math.max(start, itemOffset + ctx.state.scrollLength + Math.max(0, approach)), itemOffset, start };
}
function pinScrollTargetRenderRange(ctx, target, targetOffset) {
  const { state } = ctx;
  const { end, itemOffset, start } = getScrollTargetViewport(ctx, target, targetOffset);
  const didChangePrefix = !target.animated && target.index === void 0 && target.$ && getDistanceFromStart(ctx, target.offset) <= EDGE_POSITION_EPSILON && materializeStartSeekPrefix(ctx, { itemOffset, targetOffset });
  const materialized = materializeFixedLayoutStoreRangeAtOffsets(ctx, start, end);
  if (target.o) {
    prepareEndScroll(ctx, target);
  } else if (didChangePrefix || materialized.didChange) {
    syncLayoutStoreState(ctx);
  }
  if (target !== state.scrollingTo) return;
  state.la = materialized.range;
  if (materialized.range) state.k = void 0;
}
function scrollTo(ctx, params) {
  const state = ctx.state;
  const { noScrollingTo, forceScroll, ...scrollTarget } = params;
  const { animated, c: isInitialScroll, offset: rawOffset, precomputedWithViewOffset } = scrollTarget;
  const { horizontal } = state.props;
  const requestedOffset = precomputedWithViewOffset || scrollTarget.o ? rawOffset : calculateOffsetWithOffsetPosition(ctx, rawOffset, scrollTarget);
  const shouldPreserveRawInitialOffsetRequest = !!isInitialScroll && state.initialScroll?.kind === "offset";
  const destination = getCurrentTargetOffset(ctx, scrollTarget, requestedOffset);
  state.Ba.length = 0;
  state.$a = 0;
  const target = noScrollingTo ? void 0 : Object.assign(scrollTarget, { targetOffset: destination });
  replaceScrollTarget(state, noScrollingTo ? state.scrollingTo : target);
  const prepareIndex = target?.index !== void 0 && target.landingRetries === void 0 && !!state.props.getFixedItemSize;
  if (target) {
    state.ta = void 0;
    if (isInitialScroll && state.initialScroll?.completion)
      state.initialScroll.completion.Oa = void 0;
    if (!isInitialScroll) {
      state.w = void 0;
      const pinOffset = target.landingRetries !== void 0 && target.index !== void 0 ? getCurrentTargetOffset(ctx, target) : destination;
      pinScrollTargetRenderRange(ctx, target, pinOffset);
      if (target !== state.scrollingTo) return;
      if (prepareIndex) {
        target.targetOffset = getCurrentTargetOffset(ctx, target);
        if (target !== state.scrollingTo) return;
      }
    }
  }
  if (target && !isInitialScroll) prepareScroll(ctx, target, dispatchScroll);
  else dispatchScroll(false);
  function dispatchScroll(prepared) {
    const targetOffset = target?.targetOffset ?? destination;
    let offset = shouldPreserveRawInitialOffsetRequest ? requestedOffset : targetOffset;
    if (!animated || isInitialScroll) {
      state.e = targetOffset;
    }
    const initial = state.initialScroll;
    if (!state.p && (isInitialScroll || initial?.completion?.pendingOffset !== void 0)) {
      if (targetOffset > 1) {
        state.ka = false;
        if (initial) {
          initial.completion ?? (initial.completion = {});
          initial.completion.pendingOffset = targetOffset;
        }
      } else if (offset <= 1 && initial?.completion) {
        initial.completion.pendingOffset = void 0;
      }
    }
    if (!isInitialScroll && target && Math.abs(state.scroll - targetOffset) > 1) {
      if (animated) {
        if (!prepared && state.la) state.C?.();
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
      if (scrollTarget.canSeekToStartEdge && target === state.scrollingTo && !state.b?.waiting && state.q.current && Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON) {
        state.ta = {};
      }
      doScrollTo(ctx, { animated, horizontal, c: isInitialScroll, offset });
    } else {
      state.scroll = targetOffset;
    }
  }
}
function reconcileActiveScrollTarget(ctx) {
  const { state } = ctx;
  const target = state.scrollingTo;
  if (!target || target.c) return;
  const count = getDataLength(state);
  const index2 = target.o ? count - 1 : target.key === void 0 ? target.index : state.indexByKey.get(target.key);
  if (index2 === void 0 && target.key !== void 0 || index2 !== void 0 && (index2 < 0 || index2 >= count)) {
    if (state.b?.waiting) finishScrollTo(ctx);
    else cancelScroll(ctx);
  } else if (index2 !== void 0 && index2 !== target.index) {
    target.index = index2;
    if (target.r?.from !== void 0) return true;
    state.a.microtask(() => {
      if (state.scrollingTo !== target) return;
      scrollTo(ctx, {
        ...target,
        itemSize: getItemSizeAtIndex(ctx, index2),
        offset: calculateOffsetForIndex(ctx, index2),
        precomputedWithViewOffset: false
      });
    }, "y" /* scrollTargetRetarget */);
    return true;
  }
}

// src/core/initialScroll.ts
function dispatchInitialScroll(ctx, params) {
  const { forceScroll, resolvedOffset, target, waitForCompletionFrame } = params;
  const requestedIndex = target.index;
  const index2 = requestedIndex !== void 0 ? clampScrollIndex(requestedIndex, getDataLength(ctx.state)) : void 0;
  const itemSize = getItemSizeAtIndex(ctx, index2);
  scrollTo(ctx, {
    animated: false,
    $: ctx.state.initialScroll?.kind === "offset" || isEndOfContentTarget(target, getDataLength(ctx.state)),
    forceScroll,
    index: index2 !== void 0 && index2 >= 0 ? index2 : void 0,
    c: true,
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
  state.a.cancel("q" /* initialScrollCompletion */);
  clearInitialScrollAnchor(state);
  state.initialScroll = { kind: "index", ...state.initialScroll, ...target };
  if (options?.resetDidFinish) {
    resetInitialRenderState(ctx, { resetInitialScroll: true });
  }
}
function advanceCurrentInitialScrollSession(ctx, options) {
  const state = ctx.state;
  const { initialScroll, ma: queuedInitialLayout, scrollingTo } = state;
  const isInitialScrollInProgress = !!scrollingTo?.c;
  const isOffset = initialScroll?.kind === "offset";
  if (!initialScroll || state.Z || state.p || scrollingTo && !isInitialScrollInProgress || !isOffset && !queuedInitialLayout && !isInitialScrollInProgress)
    return false;
  const resolvedOffset = resolveInitialScrollOffset(ctx, initialScroll);
  const didOffsetChange = initialScroll.contentOffset === void 0 || Math.abs(initialScroll.contentOffset - resolvedOffset) > 1;
  if (!isOffset && (!options?.forceScroll || true) && !didOffsetChange && scrollingTo?.c && Math.abs(getIssuedOffset(scrollingTo) - resolvedOffset) <= 1)
    return false;
  if (options?.forceScroll && (isOffset || isInitialScrollInProgress) && Math.abs(state.scroll - resolvedOffset) <= 1 && Math.abs(state.e - resolvedOffset) <= 1 && Math.abs(getObservedScrollOffset(ctx) - resolvedOffset) <= 1) {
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
  const forceScroll = options?.forceScroll ?? (!!queuedInitialLayout || (isOffset ? !!state.ea && state.scrollLength > 0 : isInitialScrollInProgress && didOffsetChange));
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
    sa: true,
    viewOffset: -padding - (atEnd || isEndOfContentTarget(target, dataLength) || target.ia ? footerSize : 0),
    viewPosition: 1
  };
}
function canCorrectAnchor(ctx, anchor) {
  const { state } = ctx;
  const length = getDataLength(state);
  return !state.isUnmounted && !state.scrollingTo && !state.b && !state.i && !state.H && length > 0 && (anchor.index === void 0 || anchor.index < length);
}
function schedulePreservedEndAnchorCorrection(ctx) {
  const { state } = ctx;
  const anchor = state.R;
  if (!anchor || state.a.has("s" /* initialScrollAlignment */) || !canCorrectAnchor(ctx, anchor))
    return false;
  const correct = () => {
    if (state.R !== anchor || !canCorrectAnchor(ctx, anchor)) return;
    const observed = typeof state.u === "number" && Number.isFinite(state.u) ? state.u : getObservedScrollOffset(ctx, state.e);
    const offset = resolveInitialScrollOffset(ctx, anchor);
    if (Math.abs(offset - observed) <= 1) {
      anchor.lastRequestOffset = void 0;
      anchor.lastRequestTime = void 0;
      return;
    }
    const scroller = state.q.current;
    if (!scroller) return;
    if ((anchor.lastRequestTime === void 0 || (state.ab ?? 0) > anchor.lastRequestTime)) {
      anchor.lastRequestTime = Date.now();
      anchor.lastRequestOffset = observed;
      anchor.contentOffset = offset;
      state.scroll = offset;
      scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, offset) });
      state.C?.();
    }
    if (state.R === anchor) state.a.frame(correct, "s" /* initialScrollAlignment */);
  };
  {
    state.a.frame(correct, "s" /* initialScrollAlignment */);
  }
  return true;
}
function clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, observedOffset, nativeGeometryChanged) {
  const { state } = ctx;
  const anchor = state.R;
  if (!anchor || state.scrollingTo) return;
  const observed = observedOffset ?? getObservedScrollOffset(ctx, state.e);
  const target = anchor.contentOffset ?? resolveInitialScrollOffset(ctx, anchor);
  if (state.a.has("s" /* initialScrollAlignment */)) {
    if (nativeGeometryChanged) return;
    const from = anchor.lastRequestOffset ?? target;
    const to = resolveInitialScrollOffset(ctx, anchor);
    const overshoot = anchor.lastRequestOffset !== void 0 ? Math.max(0, from - to) : 0;
    if (observed >= Math.min(from, to) - overshoot - 1 && observed <= Math.max(from, to) + 1) return;
  }
  if (Math.abs(observed - target) <= 1) return;
  if ((anchor.sa || anchor.ia) && peek$(ctx, "isAtEnd")) return;
  clearInitialScrollAnchor(state);
}
function updateInitialScrollAnchor(ctx, options) {
  const { state } = ctx;
  const target = state.R;
  if (!target) return;
  const { dataLength, initialScrollAtEnd, stylePaddingEnd, n: didDataChange, footerSize } = options;
  if (didDataChange && !initialScrollAtEnd) {
    clearInitialScrollAnchor(state);
    return;
  }
  if (!dataLength || footerSize !== void 0 && target.kind !== "end" && !target.ia && !isEndOfContentTarget(target, dataLength))
    return;
  if (Math.abs(
    getObservedScrollOffset(ctx, state.e) - (target.contentOffset ?? resolveInitialScrollOffset(ctx, target))
  ) > 1) {
    if (target.ia) {
      target.ia = void 0;
      target.sa = true;
    }
    return;
  }
  if (initialScrollAtEnd || target.sa) {
    const next = retargetInitialScroll(
      target,
      dataLength,
      footerSize ?? peek$(ctx, "footerSize") ?? 0,
      stylePaddingEnd,
      initialScrollAtEnd
    );
    if (footerSize !== void 0 && next.index === target.index && next.viewOffset === target.viewOffset) {
      next.ia = void 0;
    }
    next.contentOffset = target.contentOffset ?? getObservedScrollOffset(ctx, state.e);
    state.a.cancel("s" /* initialScrollAlignment */);
    state.R = next;
    schedulePreservedEndAnchorCorrection(ctx);
  }
}

// src/utils/checkAllSizesKnown.ts
function checkAllSizesKnown(state, start, end) {
  if (start == null || end == null || start < 0 || end < start) {
    return false;
  }
  let hasMountedIndex = false;
  for (const key2 of state.M.keys()) {
    const index2 = state.indexByKey.get(key2);
    if (index2 !== void 0 && index2 >= start && index2 <= end) {
      hasMountedIndex = true;
      const id = state.d[index2] ?? getId(state, index2);
      if (id === void 0 || !state.l.has(id)) {
        return false;
      }
    }
  }
  return hasMountedIndex;
}

// src/core/bootstrapInitialScroll.ts
var DEFAULT_BOOTSTRAP_REVEAL_MAX_FRAMES = 8;
var DEFAULT_BOOTSTRAP_REVEAL_MAX_PASSES = 24;
function getBootstrapRevealVisibleIndices(ctx, offset) {
  const viewportStart = offset - getStartOffsetAdjustment(ctx) + (peek$(ctx, "c" /* scrollAdjustPending */) ?? 0);
  const viewportEnd = viewportStart + ctx.state.scrollLength;
  const { didChange, range } = materializeFixedLayoutStoreRangeAtOffsets(ctx, viewportStart, viewportEnd);
  if (didChange) syncLayoutStoreState(ctx);
  const indices = [];
  if (range) {
    ctx.state.layout.forEachLayout(range.start, range.end, (index2, top, size) => {
      if (top < viewportEnd && top + size > viewportStart) indices.push(index2);
    });
  }
  return indices;
}
function abortBootstrapRevealIfNeeded(ctx, bootstrap) {
  if (bootstrap.mountFrameCount < DEFAULT_BOOTSTRAP_REVEAL_MAX_FRAMES && bootstrap.passCount < DEFAULT_BOOTSTRAP_REVEAL_MAX_PASSES)
    return false;
  devChecks?.bootstrapAborted();
  settleBootstrap(ctx, bootstrap.scroll, !!ctx.state.q.current);
  return true;
}
function ensureBootstrapInitialScrollFrameTicker(ctx) {
  const { state } = ctx;
  if (state.Z || !state.initialScroll?.bootstrap || state.a.has("p" /* initialScrollFrame */))
    return;
  state.a.frame(() => {
    const bootstrap = state.initialScroll?.bootstrap;
    if (state.isUnmounted || !bootstrap) return;
    bootstrap.mountFrameCount++;
    if (abortBootstrapRevealIfNeeded(ctx, bootstrap)) return;
    if (bootstrap.needsReevaluation) {
      bootstrap.needsReevaluation = false;
      state.C?.({ forceFullItemPositions: true });
    }
    ensureBootstrapInitialScrollFrameTicker(ctx);
  }, "p" /* initialScrollFrame */);
}
function armBootstrap(ctx, scroll, seedContentOffset, onMount = false) {
  const initial = ctx.state.initialScroll;
  const previous = initial.bootstrap;
  initial.bootstrap = {
    mountFrameCount: previous?.mountFrameCount ?? 0,
    needsReevaluation: !onMount,
    passCount: 0,
    scroll,
    seedContentOffset: seedContentOffset ?? previous?.seedContentOffset ?? scroll
  };
  ensureBootstrapInitialScrollFrameTicker(ctx);
}
function startBootstrapInitialScrollOnMount(ctx) {
  const { state } = ctx;
  const target = state.initialScroll;
  const offset = resolveInitialScrollOffset(ctx, target);
  const shouldFinishAtOrigin = offset === 0 && target.kind !== "end" && target.index === 0 && (target.viewPosition ?? 0) === 0 && Math.abs(target.viewOffset ?? 0) <= 1;
  const shouldFinishWithPreservedTarget = getDataLength(state) === 0 && target.index !== void 0;
  if (shouldFinishAtOrigin || shouldFinishWithPreservedTarget) {
    state.a.cancel("p" /* initialScrollFrame */);
    finishInitialScroll(ctx, {
      // Empty data retains its target for the first non-empty layout; origin targets are complete.
      preserveTarget: !shouldFinishAtOrigin,
      resolvedOffset: offset
    });
  } else {
    armBootstrap(ctx, offset, offset, true);
  }
}
function handleBootstrapInitialScrollDataChange(ctx, options) {
  const { state } = ctx;
  const { dataLength, n: didDataChange, initialScrollAtEnd, replay, stylePaddingEnd } = options;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
    return;
  }
  if (initial.kind === "offset") return;
  const hadFinished = !!state.p;
  const retarget = dataLength > 0 && (initialScrollAtEnd || initial.sa);
  if (!didDataChange && !replay && !retarget) return;
  const next = retarget ? retargetInitialScroll(initial, dataLength, peek$(ctx, "footerSize") || 0, stylePaddingEnd, initialScrollAtEnd) : initial;
  const changed = next.index !== initial.index || next.viewOffset !== initial.viewOffset;
  if (changed || initial.bootstrap || replay) {
    setInitialScrollTarget(ctx, next, { resetDidFinish: replay && hadFinished });
    armBootstrap(
      ctx,
      resolveInitialScrollOffset(ctx, next),
      replay && hadFinished && !initial.bootstrap ? getObservedScrollOffset(ctx, state.e) : void 0
    );
  }
}
function handleBootstrapInitialScrollFooterLayout(ctx, options) {
  const { state } = ctx;
  const target = state.initialScroll ?? state.R;
  if (!options.dataLength || !options.initialScrollAtEnd && !isEndOfContentTarget(target, options.dataLength))
    return;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
  } else if (initial.kind !== "offset" && (initial.bootstrap || initial.ia || state.scrollingTo?.c)) {
    const next = retargetInitialScroll(
      initial,
      options.dataLength,
      options.footerSize,
      options.stylePaddingEnd,
      options.initialScrollAtEnd
    );
    if (!initial.bootstrap && state.scrollingTo?.c) {
      setInitialScrollTarget(ctx, next);
      advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
    } else if (next.index !== initial.index || next.viewOffset !== initial.viewOffset) {
      setInitialScrollTarget(ctx, next);
      armBootstrap(ctx, resolveInitialScrollOffset(ctx, next));
    } else {
      initial.ia = void 0;
    }
  }
}
function handleBootstrapInitialScrollLayoutChange(ctx) {
  const { state } = ctx;
  const initial = state.initialScroll;
  if (!initial) {
    schedulePreservedEndAnchorCorrection(ctx);
  } else if (initial.kind !== "offset" && getDataLength(state) > 0 && (initial.bootstrap || initial.viewPosition === 1)) {
    const offset = resolveInitialScrollOffset(ctx, initial);
    if (initial.bootstrap) {
      armBootstrap(ctx, offset);
    } else if (state.scrollingTo?.c && Math.abs(offset - getIssuedOffset(state.scrollingTo)) > 1) {
      initial.contentOffset = offset;
      dispatchInitialScroll(ctx, { forceScroll: true, resolvedOffset: offset, target: initial });
    }
  }
}
function evaluateBootstrapInitialScroll(ctx) {
  const state = ctx.state;
  const initialScroll = state.initialScroll;
  const bootstrap = initialScroll?.bootstrap;
  if (state.isUnmounted || !bootstrap || state.scrollingTo?.c) return;
  bootstrap.passCount++;
  if (abortBootstrapRevealIfNeeded(ctx, bootstrap)) return;
  const resolvedOffset = resolveInitialScrollOffset(ctx, initialScroll);
  const buffered = checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
  const previous = bootstrap.visibleIndices;
  const visible = getBootstrapRevealVisibleIndices(ctx, resolvedOffset);
  bootstrap.visibleIndices = visible;
  if (Math.abs(bootstrap.scroll - resolvedOffset) > 1) {
    bootstrap.scroll = resolvedOffset;
  } else {
    if (!buffered || !visible.length || !visible.every((index2) => state.l.has(state.d[index2] ?? getId(state, index2))))
      return;
    if (previous?.length === visible.length && visible.every((index2, i) => previous[i] === index2)) {
      const landed = Platform.OS !== "android" && Math.abs(bootstrap.seedContentOffset - resolvedOffset) <= 1 && Math.abs(getObservedScrollOffset(ctx, state.e) - resolvedOffset) <= 1;
      settleBootstrap(ctx, resolvedOffset, !landed);
      return;
    }
  }
  bootstrap.needsReevaluation = true;
  ensureBootstrapInitialScrollFrameTicker(ctx);
}
function settleBootstrap(ctx, resolvedOffset, dispatch) {
  const { state } = ctx;
  const target = state.initialScroll;
  state.a.cancel("p" /* initialScrollFrame */);
  target.bootstrap = void 0;
  if (dispatch) {
    dispatchInitialScroll(ctx, {
      forceScroll: true,
      resolvedOffset,
      target,
      waitForCompletionFrame: false
    });
  } else {
    finishInitialScroll(ctx, {
      preserveTarget: getDataLength(state) > 0 && target.viewPosition === 1,
      recalculateItems: true,
      resolvedOffset
    });
  }
}

// src/core/syncMountedContainer.ts
function refreshContainerData(ctx, id, deferred) {
  const versionKey = dataVersion(id);
  set$(ctx, versionKey, (peek$(ctx, versionKey) ?? 0) + 1, deferred);
}
function syncMountedContainer(ctx, containerIndex, itemIndex, options) {
  const state = ctx.state;
  const {
    props: { itemsAreEqual, keyExtractor }
  } = state;
  const assigned = options?.assigned ? state.T[containerIndex]?.item : void 0;
  const indexedData = state.indexedData;
  const item = assigned ? assigned.itemData : getDataItem(state, itemIndex, containerIndex);
  if (item === void 0 && indexedData.array) {
    return { didChangePosition: false, didRefreshData: false };
  }
  if (!assigned) updateContainerItemMetadata(state, containerIndex, itemIndex, item);
  const itemKey = state.d[itemIndex] ?? getId(state, itemIndex);
  const deferred = options?.deferred;
  const updateLayout = options?.updateLayout ?? true;
  let didChangePosition = false;
  let didRefreshData = false;
  if (updateLayout) {
    const layout = options?.layout ?? state.layout;
    if (!layout?.hasIndex(itemIndex)) {
      set$(ctx, position(containerIndex), POSITION_OUT_OF_VIEW, deferred);
      return { didChangePosition: false, didRefreshData: false };
    }
    const logicalPosition = layout.getOffset(itemIndex) - (options?.scrollAdjustPending ?? 0);
    const position2 = isHorizontalRTL(state) ? toPhysicalHorizontalItemPosition(
      state,
      logicalPosition,
      layout.getSize(itemIndex),
      peek$(ctx, "totalSize")
    ) : logicalPosition;
    if (position2 > POSITION_OUT_OF_VIEW && position2 !== peek$(ctx, position(containerIndex))) {
      set$(ctx, position(containerIndex), position2, deferred);
      didChangePosition = true;
    }
    set$(ctx, column(containerIndex), layout.getColumn?.(itemIndex) ?? 1, deferred);
    set$(ctx, span(containerIndex), layout.getSpan?.(itemIndex) ?? 1, deferred);
  }
  if (assigned) return { didChangePosition, didRefreshData };
  set$(ctx, index(containerIndex), itemIndex, deferred);
  const prevData = peek$(ctx, data(containerIndex));
  if (state.U?.batches === null && Object.is(prevData, item)) {
    refreshContainerData(ctx, containerIndex, deferred);
    didRefreshData = true;
  } else if (prevData !== item) {
    const data2 = indexedData.array;
    const comparison = data2 && getDataComparison(state, data2);
    const cached = comparison?.byIndex[itemIndex];
    let equal = cached === 1;
    if (!cached && data2 && prevData !== void 0 && itemsAreEqual && keyExtractor && keyExtractor(prevData, itemIndex) === (peek$(ctx, key(containerIndex)) ?? itemKey)) {
      equal = itemsAreEqual(prevData, item, itemIndex, data2);
      if (comparison) comparison.byIndex[itemIndex] = equal ? 1 : 2;
    }
    if (!equal) {
      set$(ctx, data(containerIndex), item, deferred);
      didRefreshData = true;
    }
  }
  return { didChangePosition, didRefreshData };
}

// src/core/viewability.ts
function setupViewability(props, ctx) {
  const { viewabilityConfig, viewabilityConfigCallbackPairs, onViewableItemsChanged } = props;
  let missingPairIds = 0;
  const pairs = (viewabilityConfigCallbackPairs ?? []).map((pair, index2) => {
    if (pair.viewabilityConfig.id === void 0) missingPairIds++;
    const normalizedConfig = normalizeViewabilityConfig(pair.viewabilityConfig, `pair-${index2}`);
    return normalizedConfig === pair.viewabilityConfig ? pair : { ...pair, viewabilityConfig: normalizedConfig };
  });
  pairs.push({
    onViewableItemsChanged,
    viewabilityConfig: normalizeViewabilityConfig(viewabilityConfig, "")
  });
  const configIds = new Set(pairs.map(({ viewabilityConfig: config }) => config.id));
  if (missingPairIds > 1 || configIds.size !== pairs.length) {
    devChecks?.duplicateConfig();
  }
  if (ctx) {
    for (const id of ctx.da.keys()) {
      if (!configIds.has(id)) {
        ctx.state.a.cancel(`viewability:${id}`);
        ctx.da.delete(id);
      }
    }
  }
  return pairs;
}
function normalizeViewabilityConfig(config, defaultId) {
  const normalized = config ?? {};
  const hasThreshold = normalized.itemVisiblePercentThreshold !== void 0 || normalized.viewAreaCoveragePercentThreshold !== void 0;
  if (normalized.id !== void 0 && hasThreshold) {
    return normalized;
  }
  return {
    ...normalized,
    id: normalized.id ?? defaultId,
    ...hasThreshold ? void 0 : { viewAreaCoveragePercentThreshold: 0 }
  };
}
function getViewabilityStartOffset(config) {
  const startOffset = config?.startOffset ?? 0;
  return Number.isFinite(startOffset) && startOffset > 0 ? startOffset : 0;
}
function hasViewabilityConsumers(ctx, pairs = ctx.state?._) {
  return !!ctx.Ta?.size || !!ctx.Sa?.size || !!pairs?.some((pair) => pair.onViewableItemsChanged);
}
function requestViewabilityRecalculation(ctx) {
  const state = ctx.state;
  if (state) {
    state.k = void 0;
    state.C?.();
  }
}
function recordViewabilityInteraction(ctx) {
  if (!ctx.state.zb) {
    ctx.state.zb = true;
    requestViewabilityRecalculation(ctx);
  }
}
function readRows(ctx, start, end, keys) {
  const { state } = ctx;
  const data2 = state.indexedData;
  const scroll = state.scroll - getStartOffsetAdjustment(ctx);
  const rows = [];
  state.layout?.forEachLayout(
    Math.max(0, start),
    Math.min(end, data2.getLength() - 1),
    (index2, offset, size) => {
      const item = data2.array?.[index2];
      if (item === void 0 && data2.array) return;
      const key2 = keys?.[index2] ?? data2.getKey(index2);
      const containerId = findContainerId(ctx, key2);
      rows[index2 - start] = {
        containerId,
        entered: false,
        index: index2,
        item: data2.source ? getDataItem(state, index2, containerId) : item,
        key: key2,
        size,
        top: offset - scroll
      };
    },
    // Keep the same fractional offsets as individual store lookups.
    Infinity
  );
  return rows;
}
function updateViewableItems(ctx, pairs, scrollSize, start, end, startBuffered = start, endBuffered = end) {
  let rows;
  for (const pair of pairs) {
    const { id, waitForInteraction } = pair.viewabilityConfig;
    let current = ctx.da.get(id);
    if (waitForInteraction && !ctx.state.zb) {
      ctx.state.a.cancel(`viewability:${id}`);
      if (current) current.minimumViewTime = void 0;
      continue;
    }
    if (!current) {
      current = { byContainer: [], end, endBuffered, start, startBuffered, viewableItems: [] };
      ctx.da.set(id, current);
    } else {
      current.start = start;
      current.end = end;
      current.startBuffered = startBuffered;
      current.endBuffered = endBuffered;
    }
    rows ?? (rows = readRows(ctx, start, end, ctx.state.d));
    publishViewability(ctx, pair, current, rows, scrollSize, pair === pairs[pairs.length - 1]);
  }
}
function sameRow(row, token) {
  return !!token && row.index === token.index && row.containerId === token.containerId && row.item === token.item && row.key === token.key;
}
function publishViewability(ctx, pair, current, rows, scrollSize, publishAmounts) {
  const { state } = ctx;
  const { viewabilityConfig: config, onViewableItemsChanged } = pair;
  const configId = config.id;
  const { start } = current;
  const startOffset = getViewabilityStartOffset(config);
  scrollSize = Math.max(0, scrollSize - (state.lb ?? 0) - startOffset);
  const area = config.viewAreaCoveragePercentThreshold;
  const threshold = area ?? config.itemVisiblePercentThreshold ?? 0;
  const minimumViewTime = Math.max(0, Number(config.minimumViewTime) || 0);
  const allowsZeroCoverage = !minimumViewTime && !startOffset && !state.lb;
  const timerKey = `viewability:${configId}`;
  let timing = current.minimumViewTime;
  const { dataSource, dataKey } = state.props;
  if (timing && (!minimumViewTime || timing.dataSource !== dataSource || timing.dataKey !== dataKey)) {
    state.a.cancel(timerKey);
    timing = void 0;
    current.minimumViewTime = void 0;
  }
  if (minimumViewTime && !timing) {
    timing = { dataKey, dataSource, since: /* @__PURE__ */ new Map() };
    current.minimumViewTime = timing;
  }
  const now = timing ? performance.now() : 0;
  const since = timing ? /* @__PURE__ */ new Map() : void 0;
  let nextDeadline;
  const indexOf = (token) => rows[token.index - start]?.key === token.key ? token.index : state.indexByKey.get(token.key);
  const amounts = ctx.qa;
  if (publishAmounts) {
    for (const last of amounts.values()) {
      const index2 = indexOf(last);
      const row = index2 === void 0 ? void 0 : rows[index2 - start];
      if (row?.containerId !== last.containerId || row.key !== last.key) clearViewabilityAmount(ctx, last);
    }
  }
  const previous = current.viewableItems;
  let prefix = 0;
  let viewableItems;
  for (const row of rows) {
    if (!row) continue;
    const { containerId, index: index2, item, key: key2, size } = row;
    const top = row.top - startOffset;
    const bottom = top + size;
    const full = top >= 0 && bottom <= scrollSize && bottom > top;
    const sizeVisible = full ? size : Math.min(bottom, scrollSize) - Math.max(top, 0);
    const percentVisible = size ? full ? 100 : 100 * (sizeVisible / size) : 0;
    const percentOfScroller = scrollSize > 0 ? 100 * (sizeVisible / scrollSize) : 0;
    const percent = full ? 100 : area != null ? percentOfScroller : percentVisible;
    const isViewable = scrollSize > 0 && (sizeVisible > 0 || sizeVisible === 0 && allowsZeroCoverage) && percent >= threshold;
    row.entered = false;
    if (isViewable && timing) {
      const enteredAt = timing.since.get(key2) ?? now;
      since.set(key2, enteredAt);
      const deadline = enteredAt + minimumViewTime;
      if (now < deadline) {
        nextDeadline = Math.min(nextDeadline ?? deadline, deadline);
        continue;
      }
    }
    if (publishAmounts) {
      const last = amounts.get(containerId);
      if ((!timing || isViewable || last) && (!sameRow(row, last) || last.isViewable !== isViewable || last.sizeVisible !== sizeVisible || last.size !== size || last.scrollSize !== scrollSize)) {
        const amount = {
          containerId,
          index: index2,
          isViewable,
          item,
          key: key2,
          percentOfScroller,
          percentVisible,
          scrollSize,
          size,
          sizeVisible
        };
        publishViewabilityAmount(ctx, amount);
      }
    }
    if (isViewable) {
      if (!viewableItems && sameRow(row, previous[prefix])) {
        prefix++;
      } else {
        viewableItems ?? (viewableItems = previous.slice(0, prefix));
        row.entered = true;
        viewableItems.push({ containerId, index: index2, isViewable, item, key: key2 });
      }
    }
  }
  if (timing) {
    timing.since = since;
    if (nextDeadline !== timing.deadline || nextDeadline !== void 0 && !state.a.has(timerKey)) {
      state.a.cancel(timerKey);
      timing.deadline = nextDeadline;
      if (nextDeadline !== void 0 && Number.isFinite(nextDeadline)) {
        state.a.timeout(
          () => {
            if (current.minimumViewTime !== timing) return;
            timing.deadline = void 0;
            const pairs = state._;
            const latest = pairs ? pairs.find((p) => p.viewabilityConfig.id === configId) : pair;
            if (latest && hasViewabilityConsumers(ctx, pairs ?? [latest])) {
              publishViewability(
                ctx,
                latest,
                current,
                readRows(ctx, current.start, current.end),
                state.scrollLength,
                pairs ? latest === pairs[pairs.length - 1] : publishAmounts
              );
            }
          },
          Math.min(2147483647, Math.max(0, nextDeadline - now)),
          timerKey
        );
      }
    }
  }
  const sameSource = dataSource && current.g === state.g;
  current.g = state.g;
  if (!viewableItems && prefix === previous.length) return;
  viewableItems ?? (viewableItems = previous.slice(0, prefix));
  current.viewableItems = viewableItems;
  const changed = [];
  for (let i = prefix; i < previous.length; i++) {
    const token = previous[i];
    const index2 = indexOf(token);
    const row = index2 === void 0 ? void 0 : rows[index2 - start];
    if (row?.entered && row.key === token.key) {
      row.entered = false;
    } else {
      const item = sameSource || index2 === void 0 ? void 0 : getDataItem(state, index2, token.containerId);
      changed.push({ ...token, index: index2 ?? token.index, isViewable: false, item: item ?? token.item });
    }
  }
  for (const token of changed) publishViewabilityToken(ctx, configId, token);
  for (let i = prefix; i < viewableItems.length; i++) {
    const token = viewableItems[i];
    if (rows[token.index - start].entered) {
      changed.push(token);
      publishViewabilityToken(ctx, configId, token);
    } else current.byContainer[token.containerId] = token;
  }
  reportViewabilityChanges(current, changed, onViewableItemsChanged);
}
function updateViewabilityAfterMutation(ctx, sourceLength, transformClampedIndex, contentUpdates) {
  const { state } = ctx;
  const hasReset = () => state.L?.batches === null;
  const transformViewabilityIndex = (index2) => index2 < 0 || !sourceLength ? -1 : transformClampedIndex(index2);
  function refresh(token) {
    if (contentUpdates && !contentUpdates.has(token.key)) return token;
    const index2 = state.indexByKey.get(token.key);
    if (index2 === void 0) return;
    const item = getDataItem(state, index2, token.containerId);
    return index2 === token.index && item === token.item ? token : { ...token, index: index2, item };
  }
  for (const [configId, current] of ctx.da) {
    if (hasReset()) return;
    for (const key2 of current.minimumViewTime?.since.keys() ?? []) {
      if (!state.indexByKey.has(key2)) current.minimumViewTime.since.delete(key2);
    }
    const removed = [];
    const viewableItems = [];
    for (const token of current.viewableItems) {
      const next = refresh(token);
      if (next) viewableItems.push(next);
      else removed.push({ ...token, isViewable: false });
    }
    current.viewableItems = viewableItems;
    for (const token of removed) {
      publishViewabilityToken(ctx, configId, token);
      if (hasReset()) return;
    }
    for (let i = 0; i < current.viewableItems.length; i++) {
      const token = current.viewableItems[i];
      if (current.byContainer[token.containerId] !== token) {
        publishViewabilityToken(ctx, configId, token);
        if (hasReset()) return;
      }
    }
    if (removed.length) {
      const pair = state._?.find((p) => p.viewabilityConfig.id === configId);
      reportViewabilityChanges(current, removed, pair?.onViewableItemsChanged);
    }
    if (contentUpdates) continue;
    current.start = transformViewabilityIndex(current.start);
    current.end = transformViewabilityIndex(current.end);
    current.startBuffered = transformViewabilityIndex(current.startBuffered);
    current.endBuffered = transformViewabilityIndex(current.endBuffered);
  }
  for (const [containerId, token] of ctx.qa) {
    if (hasReset()) return;
    const next = refresh(token);
    if (!next) clearViewabilityAmount(ctx, token);
    else if (next !== token) {
      if (contentUpdates) publishViewabilityAmount(ctx, next);
      else ctx.qa.delete(containerId);
    }
  }
}
function reportViewabilityChanges(current, changed, callback) {
  if (changed.length && callback) {
    const { start, end, startBuffered, endBuffered, viewableItems } = current;
    callback({ changed, end, endBuffered, start, startBuffered, viewableItems });
  }
}
function publishViewabilityAmount(ctx, amount) {
  ctx.qa.set(amount.containerId, amount);
  notify(ctx.Sa, amount.containerId, amount);
}
function clearViewabilityAmount(ctx, token) {
  ctx.qa.delete(token.containerId);
  notify(ctx.Sa, token.containerId, {
    ...token,
    isViewable: false,
    percentOfScroller: 0,
    percentVisible: 0,
    sizeVisible: -1
  });
}
function notify(map, key2, value) {
  const listeners = map.get(key2);
  if (listeners) for (const callback of listeners) callback(value);
}
function viewabilityKey(id, configId) {
  return `${id}:${configId}`;
}
function publishViewabilityToken(ctx, configId, token) {
  const current = ctx.da.get(configId);
  if (current) current.byContainer[token.containerId] = token;
  if (ctx.Ta.size)
    notify(ctx.Ta, viewabilityKey(token.containerId, configId), token);
}
function areViewabilityConfigsEqual(a, b) {
  return a?.id === b?.id && a?.itemVisiblePercentThreshold === b?.itemVisiblePercentThreshold && a?.minimumViewTime === b?.minimumViewTime && a?.startOffset === b?.startOffset && a?.viewAreaCoveragePercentThreshold === b?.viewAreaCoveragePercentThreshold && a?.waitForInteraction === b?.waitForInteraction;
}
function resetViewabilityTimers(ctx) {
  for (const [configId, value] of ctx.da) {
    if (!value.minimumViewTime) continue;
    value.minimumViewTime = void 0;
    ctx.state.a.cancel(`viewability:${configId}`);
  }
}
function clearViewability(ctx) {
  resetViewabilityTimers(ctx);
  ctx.da.clear();
  ctx.qa.clear();
}

// src/core/DataSourceMutationCoordinator.ts
function transformDataSourceIndex(index2, operations) {
  for (const operation of operations) index2 = transformIndex(index2, operation, false);
  return index2;
}
function getDataSourcePrepend(batches) {
  let start = 0;
  let end = 0;
  let retainedSuffixStart = 0;
  let hasSeparateDeletion = false;
  for (const batch of batches ?? []) {
    for (const operation of batch.operations) {
      if (operation.type === "update") continue;
      if (operation.type !== "splice") return void 0;
      const { index: index2, deleteCount, insertCount } = operation;
      hasSeparateDeletion || (hasSeparateDeletion = deleteCount > 0 && index2 > end);
      retainedSuffixStart -= Math.min(deleteCount, Math.max(0, retainedSuffixStart - index2));
      if (deleteCount > 0 && (index2 < start || index2 + deleteCount > end)) {
        retainedSuffixStart = Math.max(retainedSuffixStart, index2);
      }
      start -= Math.min(deleteCount, Math.max(0, start - index2));
      end -= Math.min(deleteCount, Math.max(0, end - index2));
      if (insertCount > 0) {
        if (start === end) start = end = index2;
        if (index2 < start || index2 > end) return void 0;
        end += insertCount;
        if (index2 < retainedSuffixStart) retainedSuffixStart += insertCount;
      }
    }
  }
  if (start === 0 && end > 0 && batches?.length) {
    const finalLength = batches[batches.length - 1].length;
    return {
      count: end,
      isRetainedPrepend: !hasSeparateDeletion && retainedSuffixStart <= end && finalLength > end && finalLength > batches[0].previousLength
    };
  }
}
function collectUpdates(ctx, operations, updated, invalidated) {
  const { d: idCache, indexByKey } = ctx.state;
  let missing = false;
  let count = 0;
  for (const operation of operations) {
    if (operation.count > indexByKey.size) return false;
    count += operation.count;
    for (let index2 = operation.index; index2 < operation.index + operation.count; index2++) {
      const key2 = idCache[index2];
      if (key2 === void 0) {
        missing = true;
        continue;
      }
      if (indexByKey.get(key2) !== index2) return false;
      updated.set(key2, index2);
      if (operation.layout === "invalidate") invalidated.add(key2);
    }
  }
  if (missing || count > indexByKey.size) {
    if (Object.keys(idCache).length !== indexByKey.size) return false;
    for (const [key2, index2] of indexByKey) {
      if (idCache[index2] !== key2) return false;
    }
  }
  return true;
}
function snapshotAnchorPositions(ctx) {
  const { d: idCache, na: idsInView, indexByKey, scrollingTo } = ctx.state;
  const positions = /* @__PURE__ */ new Map();
  const snapshot = (key2, index2) => {
    const offset = getLayoutOffset(ctx, index2);
    if (offset !== void 0) positions.set(key2, offset);
  };
  for (const key2 of idsInView) snapshot(key2, indexByKey.get(key2));
  const target = scrollingTo?.index;
  if (target !== void 0) {
    const key2 = idCache[target];
    if (key2 === void 0) {
      for (const [id, index2] of indexByKey) {
        if (index2 !== target) continue;
        snapshot(id, index2);
        break;
      }
    } else if (!positions.has(key2)) snapshot(key2, target);
  }
  return positions;
}
function applyDataSourceMutationBatches(ctx, source, batches) {
  const state = ctx.state;
  const operations = batches.length === 1 ? batches[0].operations : batches.flatMap((batch) => batch.operations);
  if (operations.some((operation) => operation.type === "reset")) {
    return "the data source requested a reset";
  }
  const { d: idCache, indexByKey } = state;
  const updated = /* @__PURE__ */ new Map();
  const invalidatedKeys = /* @__PURE__ */ new Set();
  const removedKeys = /* @__PURE__ */ new Set();
  const updatesOnly = operations.every((op) => op.type === "update");
  const contentUpdates = updatesOnly && operations.every((op) => op.layout === "preserve") ? updated : void 0;
  const direct = updatesOnly && collectUpdates(ctx, operations, updated, invalidatedKeys);
  if (direct && contentUpdates?.size === 0) return;
  const nextIndexByKey = direct ? indexByKey : /* @__PURE__ */ new Map();
  let resetReason;
  if (!direct) {
    const visit = (key2, index2) => {
      let changed = false;
      for (const operation of operations) {
        if (operation.type === "update") {
          if (index2 >= operation.index && index2 < operation.index + operation.count) {
            changed = true;
            if (operation.layout === "invalidate") invalidatedKeys.add(key2);
          }
        } else {
          index2 = transformIndex(index2, operation, true);
          if (index2 < 0) {
            removedKeys.add(key2);
            return;
          }
        }
      }
      if (nextIndexByKey.has(key2)) resetReason = `materialized key ${key2} is duplicated`;
      nextIndexByKey.set(key2, index2);
      if (changed) updated.set(key2, index2);
    };
    for (const name of Object.keys(idCache)) {
      const index2 = Number(name);
      if (Number.isInteger(index2) && idCache[index2] !== void 0) visit(idCache[index2], index2);
    }
    for (const [key2, index2] of indexByKey) {
      if (Number.isInteger(index2) && idCache[index2] === void 0) visit(key2, index2);
    }
  }
  const entries = direct ? updated : nextIndexByKey;
  try {
    for (const [key2, index2] of entries) {
      if (source.getKey(index2) !== key2) {
        resetReason = `materialized key ${key2} changed at index ${index2}`;
        break;
      }
    }
  } catch (error) {
    resetReason = `reading a materialized key failed: ${error instanceof Error ? error.message : String(error)}`;
  }
  if (resetReason) return resetReason;
  if (!contentUpdates) {
    if (state.L?.batches) {
      for (const batch of batches) state.L.batches.push(batch);
    } else state.L = { anchors: snapshotAnchorPositions(ctx), batches: batches.slice() };
    const store = state.layout;
    if (!store || store instanceof RowLayoutStore) {
      const first = store ? store.applyMutations(operations) : 0;
      if (state.props.numColumns > 1 && state.props.overrideItemLayout && first !== void 0) {
        state.Ca = Math.min(state.Ca ?? first, first);
      }
    } else {
      for (const op of operations) {
        if (op.type === "splice") store.splice(op.index, op.deleteCount, op.insertCount);
        else if (op.type === "move") store.move(op.from, op.to, op.count);
        else if (op.type === "update" && op.layout === "invalidate") store.invalidateRange(op.index, op.count);
      }
    }
  }
  if (!direct) {
    state.d.length = 0;
    state.indexByKey = nextIndexByKey;
    for (const [key2, index2] of nextIndexByKey) state.d[index2] = key2;
  }
  for (const key2 of removedKeys) {
    forgetItemSize(state, key2);
    state.M.delete(key2);
    state.F?.keys.delete(key2);
    notifyPosition$(ctx, key2, void 0);
  }
  for (const key2 of invalidatedKeys) forgetItemSize(state, key2);
  for (const key2 of (updatesOnly ? updated : state.M).keys()) {
    const containerId = state.M.get(key2);
    const index2 = nextIndexByKey.get(key2);
    if (containerId !== void 0 && index2 !== void 0) {
      const changed = updatesOnly || updated.has(key2);
      if (!changed && index2 === indexByKey.get(key2)) continue;
      const item = source.getItem(index2);
      if (changed) {
        const slot = getContainerSlot(state, containerId);
        if (invalidatedKeys.has(key2)) slot.generation++;
        slot.item = void 0;
      }
      updateContainerItemMetadata(state, containerId, index2, item);
      if (!changed && Object.is(peek$(ctx, data(containerId)), item)) {
        continue;
      }
      set$(ctx, index(containerId), index2);
      set$(ctx, data(containerId), item);
      refreshContainerData(ctx, containerId);
      if (invalidatedKeys.has(key2)) {
        ctx.viewRefs.get(containerId)?.triggerLayout();
      }
    }
  }
  const finalLength = batches.at(-1)?.length ?? source.getLength();
  const transformClampedIndex = (index2) => finalLength > 0 ? Math.min(finalLength - 1, Math.max(0, transformDataSourceIndex(index2, operations))) : 0;
  if (!contentUpdates) state.k = void 0;
  if (!updatesOnly) {
    state.na = state.na.filter((key2) => nextIndexByKey.has(key2));
    if (state.Pa) {
      const index2 = nextIndexByKey.get(state.Pa.key);
      state.Pa = index2 === void 0 ? void 0 : { ...state.Pa, index: index2 };
    }
    const activeStickyIndex = peek$(ctx, "activeStickyIndex");
    if (activeStickyIndex >= 0) {
      set$(ctx, "activeStickyIndex", finalLength > 0 ? transformClampedIndex(activeStickyIndex) : -1);
    }
    state.la = void 0;
    const { scrollingTo, initialScroll } = state;
    if (scrollingTo?.index !== void 0) scrollingTo.index = transformClampedIndex(scrollingTo.index);
    if (initialScroll?.index !== void 0) initialScroll.index = transformClampedIndex(initialScroll.index);
    const bootstrap = initialScroll?.bootstrap;
    if (bootstrap?.visibleIndices) {
      bootstrap.visibleIndices = bootstrap.visibleIndices.map(transformClampedIndex);
    }
    state.startBuffered = finalLength > 0 ? transformClampedIndex(state.startBuffered) : -1;
    state.endBuffered = finalLength > 0 ? transformClampedIndex(state.endBuffered) : -1;
    state.E = state.E === null || finalLength === 0 ? null : transformClampedIndex(state.E);
    state.S = state.S === null || finalLength === 0 ? null : transformClampedIndex(state.S);
    state.va = state.va === void 0 ? void 0 : transformClampedIndex(state.va);
  }
  updateViewabilityAfterMutation(ctx, finalLength, transformClampedIndex, contentUpdates);
}

// src/core/resetLayoutCachesForDataChange.ts
function resetLayoutCachesForDataChange(state) {
  state.layout?.clearKnownSizes();
  resetLayoutIdentities(state);
}

// src/core/scheduleContainerLayout.ts
function getContainerLayoutEffectScope(ctx) {
  const scheduledIds = ctx.ra;
  ctx.ra = void 0;
  if (scheduledIds === void 0) {
    return void 0;
  }
  const state = ctx.state;
  let targetContainerIds = scheduledIds;
  if (targetContainerIds && state.F?.keys.size) {
    targetContainerIds = new Set(targetContainerIds);
    for (const itemKey of state.F.keys) {
      const containerId = state.M.get(itemKey);
      if (containerId !== void 0) {
        targetContainerIds.add(containerId);
      }
    }
  }
  return targetContainerIds;
}
function scheduleContainerLayout(ctx, target) {
  const isAlreadyScheduled = ctx.ra !== void 0;
  const previousIds = ctx.ra;
  if (target === void 0) {
    ctx.ra = null;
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
    ctx.ra = nextIds;
  }
  if (!isAlreadyScheduled) {
    const nextEpoch = (peek$(ctx, "b" /* containerLayoutEpoch */) ?? 0) + 1;
    set$(ctx, "b" /* containerLayoutEpoch */, nextEpoch);
  }
}
function measureRowsSkippedWhileHidden(ctx) {
  const containerIds = ctx.mb;
  if (containerIds) {
    ctx.mb = void 0;
    scheduleContainerLayout(ctx, containerIds);
  }
}
function triggerMountedContainerLayouts(ctx) {
  scheduleContainerLayout(ctx);
}

// src/core/prepareDataLayout.ts
function prepareFreshLayoutStore(ctx) {
  const state = ctx.state;
  const { l: sizesKnown, sizes, props } = state;
  const previous = resetLayoutIdentities(state);
  if (state.I) clearItemSizeHistory(state);
  else clearChangedFixedSizes(state);
  const hasHistory = sizesKnown.size || sizes.size;
  const needsPrefix = state.initialScroll && state.initialScroll.kind !== "offset";
  if (hasHistory) {
    const data2 = state.indexedData;
    const length = data2.getLength();
    if (props.hasReliableKeyExtractor) {
      const count = needsPrefix ? length : Math.min(
        length,
        Math.ceil(
          (state.scrollLength + 2 * props.drawDistance) / Math.max(1, getLayoutStorePropEstimatedSize(ctx))
        ) * props.numColumns
      );
      const restore = (index2) => {
        const key2 = data2.getKey(index2);
        if (props.getFixedItemSize && sizesKnown.has(key2) && resolveFixedItemLayoutSize(ctx, index2, data2.getItem(index2)) !== void 0) {
          forgetItemSize(state, key2);
          return;
        }
        if (sizesKnown.has(key2) || sizes.has(key2)) {
          state.d[index2] = key2;
          state.indexByKey.set(key2, index2);
        }
      };
      for (let index2 = 0; index2 < count; index2++) restore(index2);
      if (count < length) {
        for (const slot of Object.keys(previous)) {
          const index2 = Number(slot);
          if (index2 >= count && index2 < length) restore(index2);
        }
      }
    } else {
      for (const [key2, size] of sizesKnown) {
        const index2 = Number(key2);
        if (index2 < length) {
          sizes.set(key2, size);
          state.d[index2] = key2;
          state.indexByKey.set(key2, index2);
        }
      }
      sizesKnown.clear();
    }
  }
  rebuildLayoutStoreExact(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  if (props.getFixedItemSize) sampleFixedItemSizes(ctx);
  state.wa = state.g;
  state.k = void 0;
  syncLayoutStoreState(ctx);
}
function prepareDataLayout(ctx) {
  const state = ctx.state;
  syncLayoutStoreStructure(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  state.wa = state.g;
  if (state.U?.batches) return false;
  if (!state.U && reconcileLayoutStoreDataChange(ctx)) return true;
  clearItemSizeHistory(state);
  resetLayoutCachesForDataChange(state);
  state.layout?.setEstimatedSize(getLayoutStorePropEstimatedSize(ctx));
  triggerMountedContainerLayouts(ctx);
  return false;
}

// src/core/initialScrollLifecycle.ts
function retargetActiveInitialScrollAtEnd(ctx) {
  const state = ctx.state;
  const initialScroll = state.initialScroll;
  if (state.p) {
    return schedulePreservedEndAnchorCorrection(ctx);
  }
  if (!initialScroll || initialScroll.kind === "offset" || initialScroll.viewPosition !== 1 || getDataLength(state) === 0) {
    return false;
  }
  return advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
}
function handleInitialScrollLayoutReady(ctx) {
  if (!ctx.state.initialScroll) {
    return;
  }
  const runScroll = () => advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
  runScroll();
  if (ctx.state.initialScroll?.kind !== "offset") {
    ctx.state.a.frame(runScroll, "r" /* initialScrollLayout */);
  }
  checkFinishedScroll(ctx, { onlyIfAligned: true });
}
function initializeInitialScrollOnMount(ctx, options) {
  const target = ctx.state.initialScroll;
  const offset = options.initialContentOffset ?? 0;
  if (target && target.kind !== "offset") {
    const preserveForFooterLayout = target.kind === "end" && options.hasFooterComponent;
    if (target.contentOffset === void 0 || !!target.ia !== preserveForFooterLayout) {
      setInitialScrollTarget(ctx, { contentOffset: offset, index: target.index, ia: preserveForFooterLayout });
    }
    startBootstrapInitialScrollOnMount(ctx);
  } else if (!options.alwaysDispatchInitialScroll && !offset) {
    if (target) finishInitialScroll(ctx, { resolvedOffset: offset });
    else setInitialRenderState(ctx, { didInitialScroll: true });
  }
}
function handleInitialScrollDataChange(ctx, options) {
  const {
    dataLength,
    n: didDataChange,
    didStartFreshData,
    initialScrollAtEnd,
    latestInitialScroll,
    stylePaddingEnd,
    useBootstrapInitialScroll
  } = options;
  const state = ctx.state;
  const replay = dataLength > 0 && (!state.nb || !!didStartFreshData);
  if (didStartFreshData) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
    state.W = false;
    state.G = void 0;
    state.J = void 0;
    state.P = void 0;
    set$(ctx, "isFollowingEnd", false);
    state.i = void 0;
    state.h = false;
  }
  if (replay) {
    state.nb = true;
    state.a.cancel("p" /* initialScrollFrame */);
    state.a.cancel("r" /* initialScrollLayout */);
    clearPreservedInitialScrollTarget(state);
    state.initialScroll = latestInitialScroll;
    if (!state.props.dataSource) prepareFreshLayoutStore(ctx);
  }
  if (useBootstrapInitialScroll) {
    handleBootstrapInitialScrollDataChange(ctx, {
      dataLength,
      n: didDataChange,
      initialScrollAtEnd,
      replay,
      stylePaddingEnd
    });
  } else if (replay && !didStartFreshData && state.initialScroll && state.ma) {
    if (state.p) {
      if (state.initialScroll.kind !== "offset") return;
      resetInitialRenderState(ctx, { resetInitialScroll: true });
    }
    advanceCurrentInitialScrollSession(ctx);
  }
}

// src/utils/findAvailableContainers.ts
function findAvailableContainers(ctx, needNewContainers, startBuffered, endBuffered, pendingRemoval, protectedKeys, reverseItemOrder = false, pinned, prepared) {
  const numNeeded = needNewContainers.length;
  if (numNeeded === 0) {
    return [];
  }
  const numContainers = peek$(ctx, "numContainers");
  const state = ctx.state;
  const { T: containerSlots, ob: stickyContainerPool } = state;
  const { stickyHeaderIndicesSet, recycleItems } = state.props;
  const canReuseAssigned = !recycleItems || !state.props.hasItemLayoutAnimationInternal;
  const focusedContainerIndex = void 0;
  const allocations = new Array(numNeeded);
  const createPool = () => ({
    free: [],
    groups: /* @__PURE__ */ new Map(),
    next: 0
  });
  const normal = createPool();
  const sticky = stickyHeaderIndicesSet.size ? createPool() : void 0;
  const fallback = [];
  const forIndex = (index2) => sticky && stickyHeaderIndicesSet.has(index2) ? sticky : normal;
  for (let order = 0; order < numNeeded; order++) {
    const itemIndex = needNewContainers[order];
    const request = prepared?.get(itemIndex) ?? createContainerAllocation(state, itemIndex);
    if (request.itemType !== void 0) request.itemType = String(request.itemType);
    allocations[order] = request;
    const { groups } = forIndex(itemIndex);
    const group = groups.get(request.itemType);
    if (group) group.requests.push(request);
    else groups.set(request.itemType, { next: 0, requests: [request] });
  }
  const reserve = (pool, slot) => {
    const type = containerSlots[slot]?.item?.itemType;
    if (type === void 0) pool.free.push(slot);
    else {
      const group = pool.groups.get(type);
      if (group && group.next < group.requests.length) group.requests[group.next++].containerIndex = slot;
      else if (pool === normal) fallback.push(slot);
    }
  };
  const normalCandidates = [];
  for (let containerIndex = 0; containerIndex < numContainers; containerIndex++) {
    const key2 = peek$(ctx, key(containerIndex));
    const isPendingRemoval = !!pendingRemoval?.has(containerIndex);
    if (key2 !== void 0 && (protectedKeys?.has(key2) || containerIndex === focusedContainerIndex && !isPendingRemoval) && state.indexByKey.has(key2))
      continue;
    if (stickyContainerPool.has(containerIndex)) {
      if (sticky && (key2 === void 0 || isPendingRemoval)) reserve(sticky, containerIndex);
    } else if (key2 === void 0 || isPendingRemoval) {
      normalCandidates.push({
        containerIndex,
        distance: isPendingRemoval || !recycleItems ? Number.POSITIVE_INFINITY : 0
      });
    } else if (canReuseAssigned) {
      const index2 = state.indexByKey.get(key2);
      if (index2 !== void 0 && (index2 < startBuffered || index2 > endBuffered) && !pinned?.has(index2)) {
        const distance = index2 < startBuffered ? startBuffered - index2 : index2 - endBuffered;
        normalCandidates.push({ containerIndex, distance });
      }
    }
  }
  if (normal.groups.size) {
    normalCandidates.sort(comparatorByDistance);
    for (const { containerIndex } of normalCandidates) reserve(normal, containerIndex);
  }
  let nextNewContainerIndex = numContainers;
  let nextFallback = 0;
  for (const request of allocations) {
    if (request.containerIndex < 0) {
      const target = forIndex(request.itemIndex);
      const slot = target.free[target.next++] ?? (target === normal ? fallback[nextFallback++] : void 0);
      if (slot === void 0) {
        request.containerIndex = nextNewContainerIndex++;
        if (target === sticky) stickyContainerPool.add(request.containerIndex);
        continue;
      }
      request.containerIndex = slot;
    }
    pendingRemoval?.delete(request.containerIndex);
  }
  if (numNeeded > 1) {
    const containerIndices = [];
    const buffered = (index2) => index2 >= startBuffered && index2 <= endBuffered;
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
    for (const group of normal.groups.values()) reorder(group.requests);
    if (sticky) for (const group of sticky.groups.values()) reorder(group.requests);
  }
  if (devChecks && !isSparePoolPending(state)) {
    const numContainersPooled = peek$(ctx, "numContainersPooled") ?? Number.POSITIVE_INFINITY;
    if (nextNewContainerIndex > numContainersPooled) {
      devChecks?.poolExhausted(numContainers, numContainersPooled, numNeeded, nextNewContainerIndex);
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

// src/core/reconcileContainers.ts
function releaseDistantHeaders(ctx, range, remove) {
  const { currentStickyIdx, drawDistance, pinned, protectedContainerKeys, scroll } = range;
  const { state } = ctx;
  const layout = state.layout;
  const stickyArray = state.props.stickyHeaderIndicesArr;
  for (const containerIndex of state.ob) {
    const itemKey = peek$(ctx, key(containerIndex));
    if (itemKey === void 0 || protectedContainerKeys?.has(itemKey)) continue;
    const itemIndex = state.indexByKey.get(itemKey);
    if (itemIndex === void 0 || pinned.has(itemIndex)) continue;
    const arrayIdx = getStickyHeaderPosition(state, itemIndex);
    if (Math.abs(arrayIdx - currentStickyIdx) <= 1) continue;
    if (state.startBuffered !== null && itemIndex >= state.startBuffered && itemIndex <= state.endBuffered)
      continue;
    const ahead = arrayIdx > currentStickyIdx;
    const edge = getLayoutOffsetForStore(layout, ahead ? itemIndex : stickyArray[arrayIdx + 1]);
    if (edge === void 0) continue;
    const distance = ahead ? edge - scroll - state.scrollLength : scroll - edge;
    if (distance > drawDistance * 2) remove(containerIndex);
  }
}
function reconcileContainers(ctx, range) {
  const { state } = ctx;
  const {
    dataLength,
    n: didDataChange,
    pinned,
    prevNumContainers,
    protectedContainerKeys,
    scrollAdjustPending,
    stickyHeadersChanged
  } = range;
  const {
    M: containerItemKeys,
    d: idCache,
    indexByKey,
    props: { keyExtractor, stickyHeaderIndicesSet },
    ob: stickyContainerPool,
    startBuffered,
    endBuffered
  } = state;
  const layout = state.layout;
  let changedContainerIds;
  const markChanged = (slot) => {
    changedContainerIds ?? (changedContainerIds = /* @__PURE__ */ new Set());
    changedContainerIds.add(slot);
    getContainerSlot(state, slot).generation++;
  };
  let numContainers = prevNumContainers;
  let pendingRemoval;
  const remove = (slot) => {
    pendingRemoval ?? (pendingRemoval = /* @__PURE__ */ new Set());
    pendingRemoval.add(slot);
  };
  const deferred = /* @__PURE__ */ new Map();
  if (didDataChange || stickyHeadersChanged) {
    if (!stickyHeaderIndicesSet.size) stickyContainerPool.clear();
    for (let i = 0; i < numContainers; i++) {
      const key2 = peek$(ctx, key(i));
      if (key2 === void 0) continue;
      const index2 = indexByKey.get(key2);
      if (didDataChange && (!keyExtractor || index2 === void 0)) remove(i);
      else if (stickyHeaderIndicesSet.size) {
        if (index2 !== void 0 && stickyHeaderIndicesSet.has(index2)) stickyContainerPool.add(i);
        else stickyContainerPool.delete(i);
      }
    }
    if (containerItemKeys.size && (stickyHeadersChanged || stickyHeaderIndicesSet.size)) {
      set$(ctx, "e" /* stickySettle */, (peek$(ctx, "e" /* stickySettle */) ?? 0) + 1, deferred);
    }
  }
  if (stickyContainerPool.size) releaseDistantHeaders(ctx, range, remove);
  if (startBuffered !== null || pinned.size) {
    const allocationStart = startBuffered ?? 0;
    const allocationEnd = endBuffered ?? -1;
    const needNewContainers = [];
    for (let i = allocationStart; i <= allocationEnd; i++) {
      const id = idCache[i] ?? getId(state, i);
      if (!containerItemKeys.has(id)) needNewContainers.push(i);
    }
    for (const index2 of pinned) {
      if (index2 < 0 || index2 >= dataLength || index2 >= allocationStart && index2 <= allocationEnd) continue;
      const id = idCache[index2] ?? getId(state, index2);
      if (id !== void 0 && !containerItemKeys.has(id)) needNewContainers.push(index2);
    }
    if (needNewContainers.length > 0) {
      const availableContainerAllocations = findAvailableContainers(
        ctx,
        needNewContainers,
        allocationStart,
        allocationEnd,
        pendingRemoval,
        protectedContainerKeys,
        range.reverse,
        pinned,
        range.prepared
      );
      for (const allocation of availableContainerAllocations) {
        const { containerIndex, itemData, itemIndex: i } = allocation;
        const id = idCache[i] ?? getId(state, i);
        const oldKey = peek$(ctx, key(containerIndex));
        getContainerSlot(state, containerIndex).item = allocation;
        if (oldKey !== id) {
          if (oldKey !== void 0) containerItemKeys.delete(oldKey);
          markChanged(containerIndex);
          if (state.props.hideItemsUntilMeasured) {
            const isLayoutReady = state.l.has(id) || resolveFixedItemSize(state, i, itemData, allocation) !== void 0;
            set$(ctx, layoutReady(containerIndex), isLayoutReady, deferred);
          }
        }
        indexByKey.set(id, i);
        set$(ctx, key(containerIndex), id, deferred);
        set$(ctx, index(containerIndex), i, deferred);
        set$(ctx, data(containerIndex), itemData, deferred);
        containerItemKeys.set(id, containerIndex);
        state.F?.keys.add(id);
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
    if (state.F?.keys.size === 0) {
      state.F = void 0;
    }
  }
  let didChangePositions = false;
  let didChangeIndex = false;
  const canReuse = layout && !isHorizontalRTL(state);
  const syncOnlyChanged = canReuse && layout.Eb === layout.z && state.pb === scrollAdjustPending && !didDataChange && !state.n && !range.forceFullItemPositions;
  if (layout) layout.Eb = layout.z;
  state.pb = canReuse ? scrollAdjustPending : void 0;
  const syncSlot = (i) => {
    const key2 = peek$(ctx, key(i));
    if (key2 === void 0 || pendingRemoval?.has(i)) return;
    const itemIndex = indexByKey.get(key2);
    if (itemIndex === void 0) {
      remove(i);
      return;
    }
    didChangeIndex || (didChangeIndex = peek$(ctx, index(i)) !== itemIndex);
    didChangePositions = syncMountedContainer(ctx, i, itemIndex, {
      assigned: changedContainerIds?.has(i),
      deferred,
      layout,
      scrollAdjustPending
    }).didChangePosition || didChangePositions;
  };
  if (syncOnlyChanged) {
    if (changedContainerIds) for (const id of changedContainerIds) syncSlot(id);
  } else {
    for (let i = 0; i < numContainers; i++) syncSlot(i);
  }
  if (pendingRemoval) {
    for (const i of pendingRemoval) {
      const itemKey = peek$(ctx, key(i));
      if (itemKey !== void 0) {
        containerItemKeys.delete(itemKey);
        markChanged(i);
      }
      getContainerSlot(state, i).item = void 0;
      set$(ctx, key(i), void 0, deferred);
      set$(ctx, index(i), void 0, deferred);
      set$(ctx, data(i), void 0, deferred);
      set$(ctx, position(i), POSITION_OUT_OF_VIEW, deferred);
      set$(ctx, column(i), -1, deferred);
      set$(ctx, span(i), 1, deferred);
    }
  }
  deferred.forEach((value, listener) => listener(value));
  if (changedContainerIds) {
    scheduleContainerLayout(ctx, changedContainerIds);
  }
}
var unstableBatchedUpdates = ReactNative__namespace.unstable_batchedUpdates;
var batchedUpdates = typeof unstableBatchedUpdates === "function" ? unstableBatchedUpdates : (fn) => fn();

// src/utils/setDidLayout.ts
function setDidLayout(ctx) {
  const state = ctx.state;
  state.ma = true;
  checkThresholds(ctx);
  setInitialRenderState(ctx, { didLayout: true });
  if (state.h) {
    doMaintainScrollAtEnd(ctx);
  }
}

// src/core/calculateItemsInView.ts
var RENDER_RANGE_PROJECTION_FULL_VELOCITY = 4;
var RENDER_RANGE_PROJECTION_SETTLE_DELAY = 100;
var EMPTY_INDEX_SET = /* @__PURE__ */ new Set();
function scheduleRenderRangeProjectionSettle(ctx) {
  const state = ctx.state;
  const key2 = "C" /* renderRangeProjection */;
  state.Fb = performance.now() + RENDER_RANGE_PROJECTION_SETTLE_DELAY;
  if (state.a.has(key2)) {
    return;
  }
  const settle = () => {
    const remaining = Math.ceil(state.Fb - performance.now());
    if (remaining > 0) {
      state.a.timeout(settle, remaining, key2);
    } else {
      state.Ba.length = 0;
      state.C?.();
    }
  };
  state.a.timeout(settle, RENDER_RANGE_PROJECTION_SETTLE_DELAY, key2);
}
function reconcileLayoutStorePinnedIndices(ctx, currentStickyIdx, prepared, renderedRange, destinationStickyIdx = -1, pinRows) {
  const { state } = ctx;
  const { alwaysRenderIndicesSet, stickyHeaderIndicesArr } = state.props;
  const pin = state.la;
  const preparation = state.scrollPreparation ;
  if (!alwaysRenderIndicesSet.size && !pin && !preparation && currentStickyIdx < 0 && destinationStickyIdx < 0)
    return false;
  let didChange = false;
  const prepare = (start, end, mount = true) => {
    if (mount) pinRows?.(start, end);
    if (renderedRange && start >= renderedRange.start && end <= renderedRange.end) return;
    didChange = materializeFixedLayoutStoreRange(ctx, start, end, prepared) || didChange;
    materializeLayoutStoreRange(ctx, start, end);
  };
  for (const index2 of alwaysRenderIndicesSet) prepare(index2, index2, false);
  if (pin) prepare(pin.start, pin.end);
  if (preparation && preparation.generation === state.g) {
    const store = state.layout;
    const adjustment = (peek$(ctx, "c" /* scrollAdjustPending */) ?? 0) - getStartOffsetAdjustment(ctx);
    const prepareViewport = (offset) => {
      const top = offset + adjustment;
      const start = Math.max(0, top);
      const range = store?.findIndexRangeAtOffsets(start, Math.max(start, top + state.scrollLength));
      if (range) prepare(range.start, range.end);
    };
    prepareViewport(preparation.source);
    prepareViewport(preparation.destination);
  }
  const prepareSticky = (position2, mount) => {
    for (let i = position2; i >= 0 && i >= position2 - 1; i--) {
      const index2 = stickyHeaderIndicesArr[i];
      prepare(index2, index2, mount);
    }
  };
  prepareSticky(currentStickyIdx, true);
  if (destinationStickyIdx !== currentStickyIdx) prepareSticky(destinationStickyIdx, false);
  if (didChange) syncLayoutStoreState(ctx);
  return didChange;
}
function maybeEmitFirstVisibleItemChanged(state, index2) {
  const onFirstVisibleItemChanged = state.props.onFirstVisibleItemChanged;
  if (!onFirstVisibleItemChanged || index2 === null || index2 < 0 || index2 >= getDataLength(state)) {
    return;
  }
  const key2 = state.d[index2] ?? getId(state, index2);
  const previous = state.Pa;
  if (previous?.index === index2 && previous.key === key2) {
    return;
  }
  state.Pa = { index: index2, key: key2 };
  onFirstVisibleItemChanged({ index: index2, item: getDataItem(state, index2, state.M.get(key2)), key: key2 });
}
function readVisibleRange(ctx, layout, scroll, scrollBottom, buffer) {
  const { state } = ctx;
  let startNoBuffer = null;
  let endNoBuffer = null;
  let firstFullyOnScreenIndex;
  let firstVisibleIndex = null;
  const offset = getViewabilityStartOffset(state.props.viewabilityConfig);
  const firstVisibleScroll = offset >= state.scrollLength ? null : offset > 0 ? scroll + offset : void 0;
  const bounds = state.k;
  if (!buffer && firstVisibleScroll === void 0 && bounds?.containsVisibleRange?.(scroll, scrollBottom)) {
    return state.E;
  }
  const anchor = scroll - 10;
  let before = -Infinity, firstEnd = Infinity;
  let beforeAnchor = -Infinity, anchorTop = Infinity;
  let lastTop = -Infinity;
  const track = (index2, top, size) => {
    const end = top + size;
    if (typeof firstVisibleScroll === "number" && firstVisibleIndex === null && end > firstVisibleScroll)
      firstVisibleIndex = index2;
    if (top > scrollBottom) return;
    if (startNoBuffer === null) {
      if (end > scroll) {
        startNoBuffer = index2;
        firstEnd = end;
      } else before = Math.max(before, end);
    }
    if (startNoBuffer !== null) endNoBuffer = index2;
    lastTop = top;
    if (firstFullyOnScreenIndex === void 0) {
      if (top >= anchor) {
        firstFullyOnScreenIndex = index2;
        anchorTop = top;
      } else beforeAnchor = top;
    }
  };
  if (buffer) {
    const { range, contentEnd } = buffer;
    let startBuffered = null;
    let endBuffered = null;
    let nextTop = null;
    let nextBottom = null;
    if (range && layout) {
      const { start, end } = range;
      const resolveSizes = hasActiveInitialScroll(state) || !state.v && state.props.getFixedItemSize;
      if (resolveSizes && state.props.getFixedItemSize && end + 1 < layout.length) {
        getKnownOrFixedItemSize(ctx, end + 1);
      }
      layout.forEachLayout(start, end, (index2, top, layoutSize) => {
        if (top > buffer.bottom) return;
        const size = resolveSizes ? getKnownOrFixedItemSize(ctx, index2, state.d[index2]) ?? layoutSize : layoutSize;
        track(index2, top, size);
        if (startBuffered === null && top + size > buffer.top) {
          startBuffered = index2;
          if (buffer.top >= 0) nextTop = top;
        }
        if (startBuffered !== null) {
          endBuffered = index2;
          if (buffer.bottom <= contentEnd) nextBottom = top + size;
        }
      });
    }
    Object.assign(state, { endBuffered, startBuffered });
    if (startBuffered === null && state.props.hasExternalScroll) {
      if (buffer.bottom < 0) nextBottom = 0;
      else if (buffer.top > contentEnd) nextTop = contentEnd;
    }
    state.k = nextTop === null && nextBottom === null ? void 0 : { bottom: nextBottom, top: nextTop };
  } else {
    const { endBuffered, startBuffered } = state;
    if (startBuffered === null || endBuffered === null || startBuffered < 0 || endBuffered < startBuffered) return;
    if (bounds) bounds.containsVisibleRange = void 0;
    if (!state.v && state.props.getFixedItemSize) {
      for (let i = startBuffered; i <= endBuffered; i++) {
        const top = getLayoutOffsetForStore(layout, i);
        if (top === void 0 || top > scrollBottom) break;
        track(i, top, getKnownOrFixedItemSize(ctx, i, state.d[i]) ?? layout.getSize(i));
      }
    } else {
      const after = layout?.forEachLayout(startBuffered, endBuffered, track, scrollBottom);
      if (bounds && after !== void 0 && state.v && firstVisibleScroll === void 0 && endNoBuffer !== null) {
        bounds.containsVisibleRange = (top, bottom) => top >= before && top < firstEnd && top - 10 > beforeAnchor && top - 10 <= anchorTop && bottom >= lastTop && bottom < after;
      }
    }
  }
  const first = firstFullyOnScreenIndex ?? startNoBuffer ?? 0;
  const lastIndex = endNoBuffer ?? -1;
  if (buffer || endNoBuffer !== state.S || state.na.length !== lastIndex - first + 1) {
    const ids = [];
    for (let i = first; i <= lastIndex; i++) ids.push(state.d[i] ?? getId(state, i));
    state.na = ids;
  }
  state.E = startNoBuffer;
  state.S = endNoBuffer;
  state.va = firstFullyOnScreenIndex;
  return firstVisibleScroll === void 0 ? startNoBuffer : firstVisibleIndex;
}
function schedulePendingDataChangeLayout(ctx) {
  const state = ctx.state;
  state.a.microtask(() => {
    if (!state.isUnmounted && state.n && state.wa !== state.g) {
      calculateItemsInView(ctx, { dataChanged: true, doMVCP: true });
    }
  }, "i" /* dataChangeLayout */);
}
function calculateItemsInView(ctx, params = {}) {
  const state = ctx.state;
  const preparingTarget = params.preparingIndex ? state.scrollingTo : void 0;
  if (state.n && !state.pa && !params.dataChanged && state.wa !== state.g && !state.U?.batches) {
    const indexedData = state.indexedData;
    const count = indexedData.getLength();
    for (const key2 of state.M.keys()) {
      const index2 = state.indexByKey.get(key2);
      if (index2 === void 0 || index2 >= count || indexedData.getKey(index2) !== key2) {
        schedulePendingDataChangeLayout(ctx);
        return;
      }
    }
    params = { ...params, dataChanged: true, doMVCP: true };
  }
  batchedUpdates(() => {
    const {
      indexByKey,
      props: { alwaysRenderIndicesSet },
      scrollLength
    } = state;
    const indexedData = state.indexedData;
    const legacyData = indexedData.array;
    const stickyHeaderIndicesArr = state.props.stickyHeaderIndicesArr || [];
    const stickyHeaderIndicesSet = state.props.stickyHeaderIndicesSet || EMPTY_INDEX_SET;
    const macOS = Platform.OS === "macos";
    const preparation = macOS ? state.scrollPreparation : void 0;
    const preparingJump = preparation && Math.abs(preparation.destination - preparation.source) > scrollLength;
    const drawDistance = preparingJump || macOS && state.scrollbarDragging ? 0 : getEffectiveDrawDistance(ctx, params.drawDistanceMode);
    const { didMeasureEstimatedLayout, forceFullItemPositions, initialLayout } = params;
    const didDataChange = !!params.dataChanged && !state.pa;
    const needsDataLayout = didDataChange && (!state.n || state.wa !== state.g);
    const { Z: hasEstimatedInitialLayout } = state;
    const isInitialLayout = !!initialLayout;
    const bootstrapInitialScrollState = state.initialScroll?.bootstrap;
    const suppressInitialScrollSideEffects = !!bootstrapInitialScrollState;
    const prevNumContainers = peek$(ctx, "numContainers");
    if (scrollLength === 0 || !prevNumContainers) {
      if (needsDataLayout) prepareDataLayout(ctx);
      if (params.refreshFixedSizes) invalidateFixedItemSizes(state);
      if (needsDataLayout) syncLayoutStoreState(ctx);
      return;
    }
    const dataLength = indexedData.getLength();
    const deferGeometry = !didDataChange && forceFullItemPositions && params.doMVCP;
    let layout = ctx.state.layout;
    const sync = !didDataChange && !deferGeometry && (params.scrollVelocity === void 0 || layout?.length !== dataLength || state.props.overrideItemLayout);
    if (!layout || sync) layout = syncLayoutStoreStructure(ctx);
    if (sync && syncActiveRowLayoutStoreSpans(ctx) || isInitialLayout && state.pa)
      syncLayoutStoreState(ctx);
    const includeContentContainerMinSize = !isHorizontalRTL(state);
    let totalSize = getContentSize(ctx, includeContentContainerMinSize);
    const topPad = getStartOffsetAdjustment(ctx);
    const speed = params.scrollVelocity ?? getScrollVelocity(state);
    const { initialScroll, ma: queuedInitialLayout } = state;
    const scrollState = suppressInitialScrollSideEffects ? (
      // Measurements can move the end before the evaluator records it; render the
      // window there so this pass does not mount rows the landing never shows.
      initialScroll?.kind === "end" && !didDataChange ? getScrollRangeEnd(ctx) : bootstrapInitialScrollState?.scroll ?? state.scroll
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
      nativeScrollState = nextScrollState;
      scrollAdjustPending = peek$(ctx, "c" /* scrollAdjustPending */) ?? 0;
      const itemOffset = getItemSpaceOffset(ctx, nextScrollState, scrollAdjustPending, topPad);
      scroll = getRenderScrollOffset(ctx, itemOffset, totalSize, topPad);
    };
    updateScroll2(scrollState);
    const previousStickyIndex = peek$(ctx, "activeStickyIndex");
    const stickyHeadersChanged = haveStickyHeadersChanged(state);
    const sorted = !stickyHeaderIndicesArr.length || (!stickyHeadersChanged && state.ca ? state.ca.sorted : stickyHeaderIndicesArr.every(
      (index2, i) => Number.isInteger(index2) && index2 >= 0 && (i === 0 || index2 > stickyHeaderIndicesArr[i - 1])
    ));
    const currentSticky = () => stickyHeaderIndicesArr.length ? findCurrentStickyIndex(
      layout,
      stickyHeaderIndicesArr,
      scroll,
      sorted,
      state.ca?.position
    ) : -1;
    const publishSticky = (position2) => {
      const index2 = stickyHeaderIndicesArr[position2] ?? -1;
      state.ca = layout && stickyHeaderIndicesArr.length ? {
        currentIndex: index2,
        indices: stickyHeaderIndicesSet,
        position: position2,
        sorted
      } : void 0;
      if (index2 !== previousStickyIndex) {
        if (state.scrollingTo?.j?.oa) return -1;
        set$(ctx, "activeStickyIndex", index2);
      }
      return index2;
    };
    const publishVisibility = (firstVisible, cached) => {
      if (firstVisible === void 0) return;
      const { startBuffered, endBuffered, E: startNoBuffer, S: endNoBuffer } = state;
      maybeEmitFirstVisibleItemChanged(state, firstVisible);
      if (!cached && !queuedInitialLayout && !state.v) {
        const isInitialLayoutReady = !hasActiveInitialScroll(state) && checkAllSizesKnown(state, state.E, state.S) || checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
        if (isInitialLayoutReady) {
          setDidLayout(ctx);
          handleInitialScrollLayoutReady(ctx);
        }
      }
      const pairs = state._;
      if (pairs && hasViewabilityConsumers(ctx)) {
        updateViewableItems(
          ctx,
          pairs,
          scrollLength,
          startNoBuffer ?? -1,
          endNoBuffer ?? -1,
          startBuffered ?? -1,
          endBuffered ?? -1
        );
      }
    };
    const notifySticky = (index2) => {
      if (index2 !== previousStickyIndex || didMeasureEstimatedLayout) notifyStickyHeaderChange(state, index2);
    };
    if (speed !== 0) {
      state.Ia = speed > 0 ? 1 : -1;
    }
    const bufferMultiplier = getRenderBufferMultiplier(state, scroll, drawDistance);
    let scrollBufferTop = drawDistance * (2 - bufferMultiplier);
    let scrollBufferBottom = drawDistance * bufferMultiplier;
    const { scrollingTo } = state;
    let secondFrameStart;
    if (scrollingTo?.animated && true) {
      const remaining = getIssuedOffset(scrollingTo) - scrollState;
      const distance = Math.abs(remaining);
      const step = state.$a;
      const limit = scrollLength * MAX_ANIMATED_SCROLL_VIEWPORTS;
      const ahead = scrollingTo.r ? Math.max(drawDistance * 1.5, Math.min(scrollingTo.r.lead, distance)) : drawDistance * 1.5 + Math.min(step, distance, limit);
      if (remaining > 0) scrollBufferBottom = ahead;
      if (remaining < 0) scrollBufferTop = ahead;
      if (Platform.OS === "ios" && distance > ahead) {
        const previous = scrollingTo.previousScrollDelta;
        const acceleration = previous ? step - previous : scrollLength;
        const travel = step ? Math.min(2 * step + 3 * acceleration, distance, 2 * limit) : distance / 32;
        if (travel > ahead && travel <= 2 * limit) {
          state.k = void 0;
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
    const shouldProjectRenderRange = !didDataChange && !stickyHeadersChanged && !forceFullItemPositions && !suppressInitialScrollSideEffects && !hasActiveInitialScroll(state) && !state.scrollingTo && !state.w && !!peek$(ctx, "readyToRender");
    const projectedBufferAdjustment = shouldProjectRenderRange ? Math.max(-1, Math.min(1, speed / RENDER_RANGE_PROJECTION_FULL_VELOCITY)) * Math.max(0, Math.min(scrollBufferTop, scrollBufferBottom)) : 0;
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
      state.k = void 0;
      syncLayoutStoreState(ctx);
      totalSize = getContentSize(ctx, includeContentContainerMinSize);
      updateScroll2(nativeScrollState);
      updateScrollRange();
    }
    if (projectedBufferAdjustment !== 0) {
      scheduleRenderRangeProjectionSettle(ctx);
    }
    const bounds = state.k;
    if (bounds && !hasEstimatedInitialLayout && !suppressInitialScrollSideEffects && !didDataChange && !forceFullItemPositions && !stickyHeadersChanged && (bounds.top !== null || bounds.bottom !== null) && (bounds.top === null || scrollTopBuffered > bounds.top) && (bounds.bottom === null || scrollBottomBuffered < bounds.bottom) && true && (stickyHeaderIndicesArr[currentSticky()] ?? -1) === previousStickyIndex) {
      publishVisibility(readVisibleRange(ctx, layout, scroll, scrollBottom), true);
      if (didMeasureEstimatedLayout) notifyStickyHeaderChange(state, previousStickyIndex);
      return;
    }
    const shouldApplyDeferredMVCP = !hasEstimatedInitialLayout && !params.doMVCP && state.a.has("v" /* mvcpRecalculate */);
    if (shouldApplyDeferredMVCP) {
      state.a.cancel("v" /* mvcpRecalculate */);
    }
    const doMVCP = !hasEstimatedInitialLayout && (params.doMVCP || shouldApplyDeferredMVCP);
    const mvcpAdjustmentSource = shouldApplyDeferredMVCP ? "item-size" : params.mvcpAdjustmentSource;
    const sourceBatches = state.U?.batches;
    const prepend = doMVCP && didDataChange && sourceBatches && !state.I && state.props.numColumns === 1 && (state.props.getItemType || state.props.alignItemsAtEnd && state.props.maintainScrollAtEnd) ? getDataSourcePrepend(sourceBatches) : void 0;
    const checkMVCP = doMVCP && !suppressInitialScrollSideEffects ? prepareMVCP(ctx, didDataChange, mvcpAdjustmentSource, prepend?.isRetainedPrepend ? prepend.count : 0) : void 0;
    const fixedSizeAnchorIds = [];
    const renderedRange = state.Ab ?? state;
    if (layout && !checkMVCP && !suppressInitialScrollSideEffects && !hasEstimatedInitialLayout && !didDataChange && !params.refreshFixedSizes && !state.w && state.props.getFixedItemSize && state.props.maintainVisibleContentPosition.size && renderedRange.startBuffered !== null && renderedRange.endBuffered !== null) {
      layout.forEachLayout(renderedRange.startBuffered, renderedRange.endBuffered, (index2, top, size) => {
        if (top < scrollBottom && top + size > scroll) {
          fixedSizeAnchorIds.push(state.d[index2] ?? getId(state, index2));
        }
      });
    }
    const checkFixedSizeMVCP = fixedSizeAnchorIds.length > 0 ? prepareMVCP(ctx, false, "item-size", 0, fixedSizeAnchorIds) : void 0;
    const measuredCountBeforeMVCP = checkFixedSizeMVCP ? layout?.getMeasuredCount() : void 0;
    const didReconcile = needsDataLayout && prepareDataLayout(ctx);
    if (params.refreshFixedSizes) {
      invalidateFixedItemSizes(state);
      rebuildLayoutStoreExact(ctx);
    } else if (deferGeometry) syncLayoutStoreStructure(ctx);
    if (deferGeometry) syncActiveRowLayoutStoreSpans(ctx);
    if (params.refreshFixedSizes) {
      if (legacyData) materializeFixedLayoutStoreRange(ctx, 0, dataLength - 1);
    }
    layout = ctx.state.layout;
    if (didReconcile && state.p && shouldMaintainScrollAtEndOnDataChange(state) && (peek$(ctx, "isFollowingEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))) {
      prepareEndScroll(ctx);
    }
    const source = indexedData.source && state.props.getFixedItemSize ? indexedData : void 0;
    const prepared = source ? /* @__PURE__ */ new Map() : void 0;
    const revision = source?.getRevision();
    const prepareWindow = (start, end) => {
      const { didChange, range } = materializeFixedLayoutStoreRangeAtOffsets(ctx, start, end, prepared);
      if (didChange) syncLayoutStoreState(ctx);
      return range && materializeLayoutStoreRange(ctx, range.start, range.end);
    };
    const secondFrame = secondFrameStart !== void 0 && !didReconcile ? prepareWindow(secondFrameStart, secondFrameStart + 2 * scrollLength) : void 0;
    let layoutStoreMaterializedRange = prepareWindow(scrollTopBuffered, scrollBottomBuffered);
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
          state.scroll = state.e = preparingTarget.targetOffset = getCurrentTargetOffset(ctx, preparingTarget);
          updateScroll2(state.scroll);
        } else {
          updateScroll2(nativeScrollState);
        }
        if (scroll === previous) break;
        updateScrollRange();
        layoutStoreMaterializedRange = prepareWindow(scrollTopBuffered, scrollBottomBuffered);
        totalSize = getContentSize(ctx, includeContentContainerMinSize);
      }
    };
    settleViewport();
    let protectedContainerKeys = scrollingTo?.j?.keys ;
    if (didDataChange && doMVCP && state.props.maintainVisibleContentPosition.data && state.v && state.na.length > 0) {
      const shouldRestorePosition = state.props.maintainVisibleContentPosition.shouldRestorePosition;
      protectedContainerKeys = new Set(protectedContainerKeys);
      for (const id of state.na) {
        const index2 = indexByKey.get(id);
        if (index2 === void 0) continue;
        if (shouldRestorePosition) {
          const item = indexedData.getItem(index2);
          if (item === void 0 || !shouldRestorePosition(item, index2, legacyData ?? [])) continue;
        }
        protectedContainerKeys.add(id);
      }
    }
    const scrollBeforeMVCP = state.scroll;
    const scrollAdjustPendingBeforeMVCP = peek$(ctx, "c" /* scrollAdjustPending */) ?? 0;
    const didRetargetScroll = didDataChange && reconcileActiveScrollTarget(ctx);
    const applyMVCP = checkMVCP ?? (checkFixedSizeMVCP && layout?.getMeasuredCount() !== measuredCountBeforeMVCP ? checkFixedSizeMVCP : void 0);
    if (applyMVCP && !didRetargetScroll) {
      const prependedCount = state.props.getItemType ? prepend?.count ?? 0 : 0;
      applyMVCP(
        !state.scrollingTo && (state.props.getFixedItemSize || prependedCount > 0) ? (readAdjustment, anchorIndex) => {
          if (prependedCount > 0 && anchorIndex === prependedCount && state.U?.anchors?.has(state.d[anchorIndex]) && materializePrependedPredecessor(ctx, anchorIndex - 1)) {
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
            prepareWindow(start, end);
            projectViewport();
            const didChangePinnedSizes = reconcileLayoutStorePinnedIndices(
              ctx,
              currentSticky(),
              prepared
            );
            if (didChangePinnedSizes) projectViewport();
            needsMaterialization = didChangePinnedSizes || start !== scrollTopBuffered || end !== scrollBottomBuffered;
          } while (needsMaterialization);
          updateScroll2(scrollBeforeProjection);
          updateScrollRange();
        } : void 0
      );
    }
    const didMVCPAdjustScroll = !!applyMVCP && (state.scroll !== scrollBeforeMVCP || (peek$(ctx, "c" /* scrollAdjustPending */) ?? 0) !== scrollAdjustPendingBeforeMVCP);
    if (didMVCPAdjustScroll) {
      updateScroll2(state.scroll);
      updateScrollRange();
    }
    const observedNativeScroll = mvcpAdjustmentSource === "item-size" && !state.scrollingTo && state.q.current?.getCurrentScrollOffset ? getObservedScrollOffset(ctx) : void 0;
    const observedItemOffset = observedNativeScroll === void 0 ? scroll : getItemSpaceOffset(ctx, observedNativeScroll, scrollAdjustPending, topPad);
    if (didMVCPAdjustScroll || observedNativeScroll !== void 0 && (observedItemOffset < scrollTopBuffered || observedItemOffset + scrollLength > scrollBottomBuffered)) {
      scrollTopBuffered = Math.min(scrollTopBuffered, observedItemOffset);
      scrollBottomBuffered = Math.max(scrollBottomBuffered, observedItemOffset + scrollLength);
      layoutStoreMaterializedRange = prepareWindow(scrollTopBuffered, scrollBottomBuffered);
      settleViewport();
    }
    let pinned = alwaysRenderIndicesSet;
    const pinRows = (start, end = start) => {
      const last = Math.min(dataLength - 1, end);
      if (pinned === alwaysRenderIndicesSet) pinned = new Set(pinned);
      for (let i = Math.max(0, start); i <= last; i++) pinned.add(i);
    };
    let currentStickyIdx = currentSticky();
    while (layoutStoreMaterializedRange) {
      const target = state.scrollingTo;
      let destinationStickyIdx = -1;
      if (target && !target.c && (target.index !== void 0 || didDataChange || state.props.dataSource)) {
        const { start, end, itemOffset } = getScrollTargetViewport(
          ctx,
          target,
          getCurrentTargetOffset(ctx, target)
        );
        state.la = layout?.findIndexRangeAtOffsets(start, end);
        if (target.animated && state.props.getFixedItemSize && stickyHeaderIndicesArr.length) {
          destinationStickyIdx = findCurrentStickyIndex(layout, stickyHeaderIndicesArr, itemOffset, sorted);
        }
      }
      if (!reconcileLayoutStorePinnedIndices(
        ctx,
        currentStickyIdx,
        prepared,
        layoutStoreMaterializedRange,
        destinationStickyIdx,
        pinRows
      ))
        break;
      layoutStoreMaterializedRange = prepareWindow(scrollTopBuffered, scrollBottomBuffered);
      settleViewport();
      pinned = alwaysRenderIndicesSet;
      currentStickyIdx = currentSticky();
    }
    if (!layoutStoreMaterializedRange && state.la) {
      pinRows(state.la.start, state.la.end);
    }
    if (secondFrame) pinRows(secondFrame.start, secondFrame.end);
    const origin = scrollingTo?.j?.origin ;
    if (origin) {
      const top = getItemSpaceOffset(ctx, origin.offset, scrollAdjustPending, topPad);
      const range = layout?.findIndexRangeAtOffsets(top, top + scrollLength);
      if (range) pinRows(range.start, range.end);
      origin.stickyIndex = stickyHeaderIndicesArr[findCurrentStickyIndex(layout, stickyHeaderIndicesArr, top, sorted)] ?? -1;
      if (origin.stickyIndex >= 0) pinRows(origin.stickyIndex);
    }
    const activeStickyIndex = publishSticky(currentStickyIdx);
    if (state.L) return;
    const firstVisibleIndex = readVisibleRange(ctx, layout, scroll, scrollBottom, {
      bottom: scrollBottomBuffered,
      contentEnd: totalSize - topPad,
      range: layoutStoreMaterializedRange,
      top: scrollTopBuffered
    });
    reconcileContainers(ctx, {
      currentStickyIdx,
      dataLength,
      n: didDataChange,
      drawDistance,
      forceFullItemPositions,
      pinned,
      // A position or sticky-header listener can edit the source during this pass.
      prepared: source === state.indexedData && revision === source.getRevision() ? prepared : void 0,
      prevNumContainers,
      protectedContainerKeys,
      // Initial end alignment has no velocity. After a pause use the last direction.
      reverse: hasActiveInitialScroll(state) ? initialScroll?.viewPosition === 1 : speed < 0 || speed === 0 && state.Ia === -1,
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
    publishVisibility(firstVisibleIndex, false);
    notifySticky(activeStickyIndex);
  });
}

// src/core/updateAnchoredEndSpace.ts
function maybeUpdateAnchoredEndSpace(ctx) {
  const state = ctx.state;
  const anchoredEndSpace = state.props.anchoredEndSpace;
  const previousSize = peek$(ctx, "anchoredEndSpaceSize");
  const previousReadyAnchorIndex = state.Gb;
  const previousReadyAnchorKey = state.Hb;
  const nextAnchorIndex = anchoredEndSpace?.anchorIndex;
  let nextAnchorKey;
  let isReady = true;
  let canUpdateSize = true;
  let nextSize = 0;
  if (anchoredEndSpace) {
    const { anchorIndex, anchorMaxSize, anchorOffset = 0 } = anchoredEndSpace;
    const dataLength = getDataLength(state);
    if (anchorIndex >= 0 && anchorIndex < dataLength && state.scrollLength > 0) {
      nextAnchorKey = getId(state, anchorIndex);
      const anchorSize = getKnownOrFixedItemSize(ctx, anchorIndex, nextAnchorKey);
      let contentBelowAnchor = Math.min(anchorSize ?? 0, Math.max(0, anchorMaxSize ?? Infinity));
      isReady = anchorSize !== void 0;
      for (let index2 = anchorIndex + 1; index2 < dataLength; index2++) {
        const size = getKnownOrFixedItemSize(ctx, index2);
        if (size === void 0) isReady = false;
        else contentBelowAnchor += size;
      }
      contentBelowAnchor = Math.max(0, contentBelowAnchor - ctx.scrollAxisGap);
      contentBelowAnchor += (ctx.values.get("footerSize") || 0) + getStylePaddingEnd(state.props);
      const externalEndInset = state.props.anchoredEndSpaceOwner === "list" && !isHorizontalRTL(state) ? getContentInsetEnd(ctx) - (previousSize || 0) : 0;
      const knownSizeBound = Math.max(
        0,
        state.scrollLength - contentBelowAnchor - anchorOffset - externalEndInset
      );
      nextSize = isReady ? knownSizeBound : Math.min(previousSize || 0, knownSizeBound);
    } else if (anchorIndex >= 0) {
      isReady = false;
      canUpdateSize = false;
    }
  }
  const didSizeChange = previousSize !== nextSize && (previousSize !== void 0 || anchoredEndSpace !== void 0);
  const didEffectiveSizeChange = (previousSize || 0) !== nextSize;
  const canApplySizeChange = canUpdateSize && (isReady || previousSize !== void 0);
  const didReadyAnchorChange = previousReadyAnchorIndex !== nextAnchorIndex || previousReadyAnchorKey !== nextAnchorKey;
  const didBecomeReady = isReady && state.Ib;
  state.Ib = !isReady;
  if (canApplySizeChange && didSizeChange) {
    set$(ctx, "anchoredEndSpaceSize", nextSize);
    anchoredEndSpace?.onSizeChanged?.(nextSize);
  }
  if (canApplySizeChange && didEffectiveSizeChange) {
    updateContentMetricsState(ctx);
    updateScroll(ctx, state.scroll, true, { markHasScrolled: false });
  }
  if (isReady && (didSizeChange || didReadyAnchorChange || didBecomeReady)) {
    state.Gb = nextAnchorIndex;
    state.Hb = nextAnchorKey;
    anchoredEndSpace?.onReady?.({ anchorIndex: nextAnchorIndex, anchorKey: nextAnchorKey, size: nextSize });
  }
  return nextSize;
}

// src/core/updateItemSizes.ts
function runOrScheduleMVCPRecalculate(ctx, isFollowingEnd) {
  const state = ctx.state;
  if (state.F !== void 0) {
    calculateItemsInView(ctx);
    if (state.F?.keys.size === 0) {
      state.F = void 0;
    }
  } else {
    calculateItemsInView(ctx, { doMVCP: true, mvcpAdjustmentSource: "item-size" });
  }
}
function updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal) {
  const state = ctx.state;
  if (state.Qa) {
    const otherAxisSize = horizontal ? sizeObj.height : sizeObj.width;
    const currentOtherAxisSize = peek$(ctx, "otherAxisSize");
    if (!currentOtherAxisSize || otherAxisSize > currentOtherAxisSize) {
      set$(ctx, "otherAxisSize", otherAxisSize);
    }
  }
}
function flushItemSizeUpdates(ctx, result) {
  const state = ctx.state;
  const pendingLayout = state.n && !state.pa && state.wa !== state.g;
  if (pendingLayout) schedulePendingDataChangeLayout(ctx);
  if (result.shouldMaintainScrollAtEnd && (pendingLayout || false)) {
    const epoch = state.g;
    state.a.microtask(() => {
      if (epoch === state.g && !state.W) {
        doMaintainScrollAtEnd(ctx, { immediate: true });
      }
    }, "n" /* itemSizeFollow */);
  }
  if (pendingLayout) return;
  if (result.didChange) {
    result.applyMVCPAdjustment?.();
  }
  if (result.needsRecalculate) {
    if (result.didChange) {
      schedulePreservedEndAnchorCorrection(ctx);
    }
    state.k = void 0;
    runOrScheduleMVCPRecalculate(
      ctx,
      result.shouldMaintainScrollAtEnd && (peek$(ctx, "isFollowingEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))
    );
  } else if (result.didMeasureUserScrollAnchorResetItem && state.F?.keys.size === 0) {
    state.F = void 0;
  }
  if (result.didChange) {
    maybeUpdateAnchoredEndSpace(ctx);
    checkThresholds(ctx);
  }
  if (result.shouldMaintainScrollAtEnd && true) {
    doMaintainScrollAtEnd(ctx, { immediate: true });
  }
  schedulePeriodicLayoutStoreEstimateFlush(ctx);
}
function updateItemSizes(ctx, measurement) {
  {
    updateItemSizesBatch(ctx, [measurement]);
  }
}
function ownsContainer(ctx, containerId, itemKey, generation) {
  return (generation === void 0 || (ctx.state.T[containerId]?.generation ?? 0) === generation) && peek$(ctx, key(containerId)) === itemKey;
}
function hasCurrentIndex(state, itemKey) {
  const index2 = state.indexByKey.get(itemKey);
  if (index2 === void 0 || index2 >= getDataLength(state)) return false;
  const cached = state.d[index2];
  if (cached !== void 0 && cached !== itemKey) return false;
  return cached !== void 0 && !state.n || getDataKey(state, index2) === itemKey;
}
function isContainerItemCurrent(ctx, containerId, itemKey, generation) {
  if (!ownsContainer(ctx, containerId, itemKey, generation)) return false;
  const state = ctx.state;
  if (hasCurrentIndex(state, itemKey)) return true;
  state.a.microtask(() => {
    const key2 = peek$(ctx, key(containerId));
    if (key2 !== void 0 && hasCurrentIndex(state, key2)) ctx.viewRefs.get(containerId)?.triggerLayout();
  }, `containerMeasurementRetry${containerId}`);
  return false;
}
function updateItemSizesBatch(ctx, measurements) {
  const state = ctx.state;
  const result = {};
  const previousTotalSize = state.totalSize;
  try {
    for (const measurement of measurements) {
      const { height, width } = measurement.size;
      if (measurement.containerId !== void 0 && (!Number.isFinite(height) || !Number.isFinite(width) || height === 0 && width === 0))
        continue;
      const { containerId, itemKey, generation } = measurement;
      if (containerId === void 0 || isContainerItemCurrent(ctx, containerId, itemKey, generation))
        updateOneItemSize(ctx, itemKey, measurement.size, result, containerId);
    }
    if (result.didMeasure && !state.v) {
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
    if (state.props.snapToIndices && state.layout) updateSnapToOffsets(ctx);
    if (result.shouldMaintainScrollAtEnd && false) ;
    if (state.totalSize !== previousTotalSize) {
      set$(ctx, "totalSize", state.totalSize);
    }
  }
  flushItemSizeUpdates(ctx, result);
}
function updateOneItemSize(ctx, itemKey, sizeObj, batch, containerId) {
  const state = ctx.state;
  const { l: sizesKnown, props } = state;
  if (!props.dataSource && !props.data) return 0;
  let index2 = state.indexByKey.get(itemKey);
  if (index2 === void 0 && batch && containerId === void 0) {
    index2 = findIndexForKey(state, itemKey);
    if (index2 !== void 0) {
      state.indexByKey.set(itemKey, index2);
      state.d[index2] = itemKey;
    }
  }
  const itemData = index2 === void 0 ? void 0 : getDataItem(state, index2, containerId);
  let resolved;
  if (itemData !== void 0 && index2 !== void 0) {
    if (containerId !== void 0) {
      resolved = resolveContainerItemMetadata(state, containerId, index2, itemData);
    } else if (props.getFixedItemSize) {
      resolved = { itemType: props.getItemType?.(itemData, index2) ?? "" };
      resolveFixedItemSize(state, index2, itemData, resolved);
    }
  }
  if (!batch) return writeItemSize(ctx, itemKey, index2, itemData, sizeObj, resolved, true);
  const wasPendingEndMeasurement = !!state.P?.delete(itemKey);
  if (state.F?.keys.delete(itemKey)) batch.didMeasureUserScrollAnchorResetItem = true;
  const { horizontal, maintainScrollAtEnd } = props;
  const prevSizeKnown = sizesKnown.get(itemKey);
  if (resolved?.fixedItemSize !== void 0 && resolved.fixedItemSize === prevSizeKnown) {
    updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal);
    return 0;
  }
  const didMeasurePendingEnd = prevSizeKnown === void 0 && !!state.h;
  if (!batch.didMeasure && state.props.maintainVisibleContentPosition.size) {
    batch.applyMVCPAdjustment = prepareMVCP(ctx, false, "item-size");
  }
  const diff = writeItemSize(ctx, itemKey, index2, itemData, sizeObj, resolved, false);
  const size = sizesKnown.get(itemKey);
  if (diff !== 0 && size !== void 0) {
    const { startBuffered, endBuffered } = state;
    batch.didChange = true;
    if (state.v || state.props.showImmediately) {
      batch.needsRecalculate || (batch.needsRecalculate = index2 !== void 0 && index2 >= startBuffered && index2 <= endBuffered || state.M.has(itemKey));
    }
    props.onItemSizeChanged?.({
      index: index2,
      itemData,
      itemKey,
      previous: size - diff,
      size
    });
  }
  updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal);
  batch.didMeasure = true;
  batch.shouldMaintainScrollAtEnd || (batch.shouldMaintainScrollAtEnd = (diff !== 0 && prevSizeKnown !== size || didMeasurePendingEnd) && (!!maintainScrollAtEnd?.onItemLayout || wasPendingEndMeasurement || !!state.h));
  return diff;
}
function writeItemSize(ctx, itemKey, index2, itemData, sizeObj, resolved, notifyTotalSize) {
  const state = ctx.state;
  const {
    l: sizesKnown,
    ya: averageSizes,
    props: { horizontal, getItemType }
  } = state;
  const layoutStore = state.layout;
  if (layoutStore && !layoutStore.hasIndex(index2)) return 0;
  const fixedItemSize = resolved?.fixedItemSize;
  let itemType = resolved?.itemType;
  const prevSizeKnown = sizesKnown.get(itemKey);
  const previous = layoutStore ? layoutStore.getSize(index2) : prevSizeKnown ?? state.sizes.get(itemKey);
  const prevSize = previous ?? getLayoutStorePropEstimatedSize(ctx);
  const rawSize = normalizeLayoutSize(horizontal ? sizeObj.width : sizeObj.height);
  const referenceSize = prevSizeKnown ?? (Platform.OS === "android" && fixedItemSize !== void 0 ? fixedItemSize + ctx.scrollAxisGap : void 0);
  const size = getMeasuredItemSize(rawSize, referenceSize);
  const fixed = fixedItemSize !== void 0;
  if (size !== prevSizeKnown || fixed !== !!state.ja?.has(itemKey)) {
    recordItemSize(state, itemKey, size, fixed);
  }
  if (size === prevSizeKnown && prevSize === size) {
    setLayoutStoreMeasuredSize(ctx, index2, size, notifyTotalSize, prevSize);
    return 0;
  }
  if (!fixed && size > 0) {
    itemType ?? (itemType = itemData !== void 0 && getItemType ? getItemType(itemData, index2) ?? "" : "");
    const average = averageSizes[itemType];
    if (!average?.num) {
      averageSizes[itemType] = { avg: size, num: 1 };
    } else if (prevSizeKnown !== void 0 && prevSizeKnown > 0) {
      average.avg += (size - prevSizeKnown) / average.num;
    } else {
      average.avg = (average.avg * average.num + size) / (average.num + 1);
      average.num++;
    }
  }
  if (layoutStore) {
    setLayoutStoreMeasuredSize(ctx, index2, size, notifyTotalSize, prevSize);
    if (notifyTotalSize) maybeFlushInitialLayoutStoreEstimate(ctx);
  } else {
    setTotalSize(ctx, state.totalSize + (size - (previous ?? 0)), notifyTotalSize);
  }
  return !prevSize || Math.abs(prevSize - size) > 0.1 ? size - prevSize : 0;
}

// src/utils/isListHidden.ts
function isListHidden(ctx) {
  let isHidden;
  ctx.state.q.current?.measure?.((_x, _y, width, height) => {
    isHidden = width === 0 && height === 0;
  });
  return isHidden;
}

// src/core/measureContainersInLayoutEffect.native.ts
function resolveSkippedAnchorReset(ctx, itemKey) {
  const state = ctx.state;
  const anchorReset = state.F;
  if (anchorReset?.keys.delete(itemKey) && anchorReset.keys.size === 0) {
    state.F = void 0;
  }
}
function revealMeasuredGeneration(ctx, containerId, itemKey, generation) {
  if (ctx.state.props.hideItemsUntilMeasured && ownsContainer(ctx, containerId, itemKey, generation))
    set$(ctx, layoutReady(containerId), true);
}
function measureContainersInLayoutEffect(ctx, targetContainerIds = null) {
  var _a;
  const state = ctx.state;
  const measurements = [];
  let collecting = true;
  const containerIds = targetContainerIds ?? ctx.viewRefs.keys();
  for (const containerId of containerIds) {
    const view = ctx.viewRefs.get(containerId)?.current;
    const itemKey = peek$(ctx, key(containerId));
    if (itemKey !== void 0) {
      const slot = getContainerSlot(state, containerId);
      const generation = ++slot.generation;
      if (!isContainerItemCurrent(ctx, containerId, itemKey)) continue;
      const index2 = state.indexByKey.get(itemKey);
      const itemData = state.props.getFixedItemSize && getDataItem(state, index2, containerId);
      const fixedItemSize = itemData !== void 0 ? resolveContainerItemMetadata(state, containerId, index2, itemData)?.fixedItemSize : void 0;
      const canSkipMeasurement = !state.Qa && fixedItemSize !== void 0 && state.l.get(itemKey) === fixedItemSize + ctx.scrollAxisGap;
      if (canSkipMeasurement) {
        resolveSkippedAnchorReset(ctx, itemKey);
        revealMeasuredGeneration(ctx, containerId, itemKey, generation);
      } else if (view?.measure) {
        view.measure((_x, _y, width, height) => {
          if (slot.generation !== generation) return;
          const measurement = { containerId, generation, itemKey, size: { height, width } };
          if (collecting) measurements.push(measurement);
          else {
            updateItemSizes(ctx, measurement);
            revealMeasuredGeneration(ctx, containerId, itemKey, generation);
          }
        });
      } else {
        revealMeasuredGeneration(ctx, containerId, itemKey, generation);
      }
    }
  }
  collecting = false;
  if (measurements.length) {
    let measured = measurements;
    if (measurements.some(isEmptySize) && isListHidden(ctx) !== false) {
      measured = [];
      for (const measurement of measurements) {
        if (isEmptySize(measurement)) {
          ctx[_a = "mb"] ?? (ctx[_a] = /* @__PURE__ */ new Set());
          ctx.mb.add(measurement.containerId);
        } else {
          measured.push(measurement);
        }
      }
    }
    updateItemSizesBatch(ctx, measured);
    if (state.props.hideItemsUntilMeasured)
      for (const { containerId, generation, itemKey } of measurements)
        revealMeasuredGeneration(ctx, containerId, itemKey, generation);
  }
  scheduleAndroidScroll(ctx);
}
function isEmptySize({ size }) {
  return size.width === 0 && size.height === 0;
}
var typedForwardRef = React16__namespace.forwardRef;
var typedMemo = React16__namespace.memo;

// src/components/ContainerLayoutCoordinator.tsx
var ContainerLayoutCoordinator = /* @__PURE__ */ typedMemo(function ContainerLayoutCoordinatorComponent({
  children
}) {
  const ctx = useStateContext();
  const containerLayoutEpoch = useSelector$("b" /* containerLayoutEpoch */);
  React16__namespace.useLayoutEffect(() => {
    const targetContainerIds = getContainerLayoutEffectScope(ctx);
    if (targetContainerIds !== void 0) {
      measureContainersInLayoutEffect(ctx, targetContainerIds);
    }
  }, [ctx, containerLayoutEpoch]);
  return children;
});
var GridCellStyle = /* @__PURE__ */ React16.createContext(void 0);
function getGridOrder(indices, columns) {
  let first = Infinity;
  let last = -1;
  let count = 0;
  for (const index2 of indices) {
    if (index2 === void 0) continue;
    first = Math.min(first, index2);
    last = Math.max(last, index2);
    count++;
  }
  if (first % columns !== 0 || last - first + 1 !== count) return;
  const order = new Array(indices.length);
  for (let id = 0; id < indices.length; id++) {
    const index2 = indices[id];
    const slot = index2 === void 0 ? count++ : index2 - first;
    if (order[slot] !== void 0) return;
    order[slot] = id;
  }
  return order;
}

// src/components/stickyPositionUtils.ts
function getStickyPushLimit(ctx, index2, itemKey) {
  const state = ctx.state;
  if (!itemKey) {
    return void 0;
  }
  const currentSize = getLayoutSize(ctx, index2);
  if (!(currentSize && currentSize > 0)) {
    return void 0;
  }
  const stickyIndexInArray = getStickyHeaderPosition(state, index2);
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
var getComponent = (Component) => {
  if (React16__namespace.isValidElement(Component)) {
    return Component;
  }
  if (Component) {
    return /* @__PURE__ */ React16__namespace.createElement(Component, null);
  }
  return null;
};

// src/components/PositionView.native.tsx
var PositionViewState = /* @__PURE__ */ typedMemo(function PositionViewState2({
  id,
  horizontal,
  style,
  refView,
  ...rest
}) {
  const gridCell = React16__namespace.useContext(GridCellStyle);
  const [position2 = POSITION_OUT_OF_VIEW, _itemKey, layoutReady2 = true] = useArr$([
    position(id),
    key(id),
    layoutReady(id)
  ]);
  return /* @__PURE__ */ React16__namespace.createElement(
    ReactNative.View,
    {
      ref: refView,
      style: [
        style,
        gridCell ?? (horizontal ? { left: position2 } : { top: position2 }),
        !layoutReady2 && { opacity: 0 }
      ],
      ...rest,
      pointerEvents: layoutReady2 ? void 0 : "none"
    }
  );
});
var PositionViewSticky = /* @__PURE__ */ typedMemo(function PositionViewSticky2({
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
  const ctx = useStateContext();
  const [
    position2 = POSITION_OUT_OF_VIEW,
    alignItemsAtEndPadding = 0,
    headerSize = 0,
    stylePaddingTop = 0,
    itemKey,
    itemIndex
  ] = useArr$([
    position(id),
    "a" /* alignItemsAtEndPadding */,
    "headerSize",
    "k" /* stylePaddingTop */,
    key(id),
    index(id),
    "totalSize",
    // Re-render when a scroll settles so the commit carries the settled offset.
    "e" /* stickySettle */
  ]);
  const pushLimit = getStickyPushLimit(ctx, itemIndex, itemKey);
  const source = ctx.state.scrollingTo?.j;
  const jump = source?.jump;
  let projectedOffset;
  if (jump) {
    const origin = source.origin?.offset === source.offset ? void 0 : source.origin;
    if (itemIndex === jump.index) {
      if (itemIndex !== source.stickyIndex && itemIndex !== origin?.stickyIndex) projectedOffset = jump.offset;
    } else if (itemIndex === source.stickyIndex) {
      if (itemIndex !== origin?.stickyIndex) projectedOffset = source.offset;
    } else if (itemIndex === origin?.stickyIndex) projectedOffset = origin.offset;
  }
  const previous = React16__namespace.useRef(
    void 0
  );
  const motion = React16__namespace.useMemo(() => {
    if (animatedScrollY) {
      const stickyConfigOffset = stickyHeaderConfig?.offset ?? 0;
      const stickyStart = position2 + headerSize + stylePaddingTop + alignItemsAtEndPadding - stickyConfigOffset;
      const at = (scroll) => Math.min(pushLimit ?? Infinity, position2 + Math.max(0, scroll - stickyStart));
      let nextStickyPosition;
      if (projectedOffset !== void 0) {
        const scroll = horizontal ? getNativeScrollPoint(ctx, projectedOffset, true).x : projectedOffset;
        const fixed = at(scroll);
        nextStickyPosition = animatedScrollY.interpolate({ inputRange: [0, 1], outputRange: [fixed, fixed] });
      } else if (pushLimit !== void 0 && pushLimit <= position2) {
        nextStickyPosition = pushLimit;
      } else {
        nextStickyPosition = animatedScrollY.interpolate({
          extrapolateLeft: "clamp",
          extrapolateRight: pushLimit === void 0 ? "extend" : "clamp",
          inputRange: [stickyStart, stickyStart + (pushLimit === void 0 ? 5e3 : pushLimit - position2)],
          outputRange: [position2, pushLimit ?? position2 + 5e3]
        });
      }
      const { u: lastNativeScroll, H: isDragging, N: isMomentumScrolling, scrollingTo } = ctx.state;
      const prior = previous.current?.horizontal === horizontal ? previous.current : void 0;
      let shift = prior?.shift ?? 0;
      if (prior && position2 !== POSITION_OUT_OF_VIEW && lastNativeScroll !== void 0 && !isDragging && !isMomentumScrolling && !scrollingTo) {
        const scroll = horizontal ? getNativeScrollPoint(ctx, lastNativeScroll, true).x : lastNativeScroll;
        shift += at(scroll) - prior.at(scroll);
      }
      const transform = [horizontal ? { translateX: nextStickyPosition } : { translateY: nextStickyPosition }];
      const layout = shift ? horizontal ? { left: shift } : { top: shift } : void 0;
      if (shift) transform.push(horizontal ? { translateX: -shift } : { translateY: -shift });
      return {
        geometry: position2 !== POSITION_OUT_OF_VIEW ? { at, horizontal, shift } : void 0,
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
    position2,
    projectedOffset,
    pushLimit,
    stylePaddingTop,
    stickyHeaderConfig?.offset
  ]);
  React16__namespace.useLayoutEffect(() => {
    previous.current = motion?.geometry;
  }, [motion]);
  const viewStyle = React16__namespace.useMemo(
    () => [style, { zIndex: itemIndex + 1e3, ...motion?.layout, transform: motion?.transform }],
    [style, itemIndex, motion]
  );
  const renderStickyHeaderBackdrop = React16__namespace.useMemo(() => {
    if (!stickyHeaderConfig?.backdropComponent) {
      return null;
    }
    return /* @__PURE__ */ React16__namespace.createElement(
      ReactNative.View,
      {
        style: {
          inset: 0,
          pointerEvents: "none",
          position: "absolute"
        }
      },
      getComponent(stickyHeaderConfig?.backdropComponent)
    );
  }, [stickyHeaderConfig?.backdropComponent]);
  return /* @__PURE__ */ React16__namespace.createElement(
    ReactNative.Animated.View,
    {
      nativeID: nativeID ? `${nativeID}:${position2}` : nativeID,
      pointerEvents: "box-none",
      ref: refView,
      style: viewStyle,
      ...rest
    },
    renderStickyHeaderBackdrop,
    children
  );
});
function useLatestRef(value) {
  const ref = React16__namespace.useRef(value);
  React16__namespace.useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

// src/state/ContextContainer.ts
var ContextContainer = /* @__PURE__ */ React16.createContext(null);
var NO_CONTAINER_ID = -1;
function useContextContainer() {
  return React16.useContext(ContextContainer);
}
function useAdaptiveRender() {
  return useSelector$("adaptiveRender");
}
function useAdaptiveRenderChange(callback) {
  const ctx = useStateContext();
  const callbackRef = useLatestRef(callback);
  React16.useLayoutEffect(() => {
    let mode2 = peek$(ctx, "adaptiveRender");
    return listen$(ctx, "adaptiveRender", (nextMode) => {
      if (mode2 !== nextMode) {
        mode2 = nextMode;
        callbackRef.current(nextMode);
      }
    });
  }, [ctx]);
}
function useViewability(callback, configId = "") {
  useRowViewability(
    callback,
    (ctx, id, notify2) => [
      subscribeToKey(ctx.Ta, viewabilityKey(id, configId), notify2),
      ctx.da.get(configId)?.byContainer[id]
    ],
    configId
  );
}
function useViewabilityAmount(callback) {
  useRowViewability(callback, (ctx, id, notify2) => [
    subscribeToKey(ctx.Sa, id, notify2),
    ctx.qa.get(id)
  ]);
}
function useRowViewability(callback, listen, configId) {
  const ctx = useStateContext();
  const id = useContextContainer()?.containerId;
  const callbackRef = useLatestRef(callback);
  React16.useEffect(() => {
    if (id === void 0) return;
    const hadConsumers = hasViewabilityConsumers(ctx);
    const [unsubscribe, value] = listen(ctx, id, (next) => callbackRef.current(next));
    if (value && peek$(ctx, key(value.containerId)) === value.key) callbackRef.current(value);
    const cancel = devChecks?.scheduleViewabilityConfigWarning(ctx, configId);
    if (!hadConsumers) requestViewabilityRecalculation(ctx);
    return () => {
      cancel?.();
      unsubscribe();
      if (!hasViewabilityConsumers(ctx)) clearViewability(ctx);
    };
  }, [ctx, callbackRef, id, configId]);
}
function useRecyclingEffect(effect) {
  const container = useContextContainer();
  const id = container?.containerId ?? NO_CONTAINER_ID;
  const [key2, index2, item] = useArr$([key(id), index(id), data(id)]);
  const ready = !!container && key2 !== void 0 && index2 !== void 0;
  const previous = React16.useRef(void 0);
  React16.useEffect(() => {
    const prev = previous.current;
    if (ready && prev && prev.key !== key2) {
      return effect({ index: index2, item, prevIndex: prev.index, prevItem: prev.item });
    }
  }, [ready, key2]);
  React16.useEffect(() => {
    previous.current = ready ? { index: index2, item, key: key2 } : void 0;
  }, [ready, key2, index2, item]);
}
function useRecyclingState(valueOrFun) {
  const containerContext = useContextContainer();
  const ctx = useStateContext();
  const id = containerContext?.containerId ?? NO_CONTAINER_ID;
  const key2 = useSelector$(key(id));
  const owner = React16.useMemo(() => {
    if (!isFunction(valueOrFun)) return { value: valueOrFun };
    const index2 = containerContext && key2 !== void 0 ? peek$(ctx, index(id)) : void 0;
    const value = index2 === void 0 ? valueOrFun() : valueOrFun({
      index: index2,
      item: peek$(ctx, data(id)),
      prevIndex: void 0,
      prevItem: void 0
    });
    return { value };
  }, [ctx, id, key2]);
  const [edit, dispatch] = React16.useReducer((prev, update) => {
    if (!update) return null;
    if (update.owner !== owner) return prev;
    const current = prev?.owner === owner ? prev.value : owner.value;
    const next = isFunction(update.value) ? update.value(current) : update.value;
    return Object.is(current, next) ? prev : { owner, value: next };
  }, null);
  if (edit && edit.owner !== owner) dispatch(null);
  const triggerLayout = containerContext?.triggerLayout;
  const setState = React16.useCallback(
    (value) => {
      if (triggerLayout) {
        dispatch({ owner, value });
        triggerLayout();
      }
    },
    [owner, triggerLayout]
  );
  return [edit?.owner === owner ? edit.value : owner.value, setState];
}
function useIsLastItem() {
  const containerContext = useContextContainer();
  const containerId = containerContext?.containerId ?? NO_CONTAINER_ID;
  const itemKey = useSelector$(key(containerId));
  const isLast = useSelector$("lastItemKeys", (lastItemKeys) => {
    if (containerContext && !isNullOrUndefined(itemKey)) {
      return lastItemKeys?.includes(itemKey) || false;
    }
    return false;
  });
  return isLast;
}
function useListScrollSize() {
  const scrollSize = useSelector$("j" /* scrollSize */);
  return scrollSize;
}
var noop = () => {
};
function useSyncLayout() {
  const containerContext = useContextContainer();
  return containerContext ? containerContext.triggerLayout : noop;
}

// src/components/Separator.tsx
function Separator({ ItemSeparatorComponent, leadingItem }) {
  const isLastItem = useIsLastItem();
  return isLastItem ? null : /* @__PURE__ */ React16__namespace.createElement(ItemSeparatorComponent, { leadingItem });
}
function useOnLayoutSync({
  ref,
  measureInLayoutEffect = true,
  onLayoutProp,
  onLayoutChange
}) {
  const onLayout = React16.useCallback(
    (event) => {
      const { layout } = event.nativeEvent;
      onLayoutChange(layout, false);
      onLayoutProp?.(event);
    },
    [onLayoutChange, onLayoutProp]
  );
  React16.useLayoutEffect(() => {
    if (measureInLayoutEffect && ref.current) {
      ref.current.measure((x, y, width, height) => {
        onLayoutChange({ height, width, x, y }, true);
      });
    }
  }, [measureInLayoutEffect]);
  return { onLayout };
}
function cancelMeasurement(state) {
  if (state.pendingMeasure) {
    state.pendingMeasure = void 0;
  }
}
function processContainerLayout({ containerId, ctx, rectangle, ref, state }) {
  const listState = ctx.state;
  const itemKey = state.itemKey;
  const generation = listState.T[containerId]?.generation ?? 0;
  cancelMeasurement(state);
  measureRowsSkippedWhileHidden(ctx);
  function apply(size = rectangle) {
    if (state.itemKey !== itemKey || (listState.T[containerId]?.generation ?? 0) !== generation) {
      return;
    }
    const measurement = { containerId, generation, itemKey, size };
    if (ctx.pendingDragSizes) {
      ctx.pendingDragSizes.push(measurement);
    } else if (listState.scrollbarDragging) {
      const pending = [measurement];
      ctx.pendingDragSizes = pending;
      queueMicrotask(() => {
        ctx.pendingDragSizes = void 0;
        if (!listState.isUnmounted) updateItemSizesBatch(ctx, pending);
      });
    } else {
      updateItemSizes(ctx, measurement);
    }
  }
  state.horizontal ? "width" : "height";
  apply();
}
function useContainerMeasurement({
  containerId,
  ctx,
  horizontal,
  itemKey
}) {
  const ref = React16.useMemo(
    () => ({
      containerId,
      current: null,
      horizontal,
      itemKey,
      triggerLayout: () => scheduleContainerLayout(ctx, containerId)
    }),
    [containerId, ctx]
  );
  const onLayoutChange = React16.useCallback(
    (rectangle) => {
      processContainerLayout({ containerId, ctx, rectangle, ref, state: ref });
    },
    [containerId, ctx, ref]
  );
  React16.useLayoutEffect(() => {
    ctx.viewRefs.set(containerId, ref);
    return () => {
      cancelMeasurement(ref);
      if (ctx.viewRefs.get(containerId) === ref) ctx.viewRefs.delete(containerId);
    };
  }, [containerId, ctx, ref]);
  React16.useLayoutEffect(() => {
    ref.horizontal = horizontal;
    ref.itemKey = itemKey;
    scheduleContainerLayout(ctx, containerId);
  });
  const { onLayout } = useOnLayoutSync({
    measureInLayoutEffect: false,
    onLayoutChange,
    ref});
  return { onLayout, ref };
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
    direction: void 0,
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
var Container = /* @__PURE__ */ typedMemo(function Container2({
  id,
  itemKey,
  recycleItems,
  horizontal,
  getRenderedItem: getRenderedItem2,
  ItemSeparatorComponent,
  stickyHeaderConfig
}) {
  const ctx = useStateContext();
  const containerStyle = React16__namespace.useContext(ContainerStyleContext);
  const { columnWrapperStyle, animatedScrollY } = containerStyle ?? ctx;
  const { contentContainerAlignItems, positionComponentInternal, rtl } = containerStyle ?? ctx.state.props;
  const isHorizontalRTLList = isHorizontalRTLProps({ horizontal, rtl });
  const [column2 = 0, span2 = 1, data2, dataVersion2, numColumns = 1, extraData, itemIndex] = useArr$([
    column(id),
    span(id),
    data(id),
    dataVersion(id),
    "h" /* numColumns */,
    "f" /* extraData */,
    index(id)
  ]);
  const isSticky = containerStyle?.stickyHeaderIndicesSet.has(itemIndex);
  const { onLayout, ref } = useContainerMeasurement({
    containerId: id,
    ctx,
    horizontal,
    itemKey
  });
  const resolvedColumn = column2 > 0 ? column2 : 1;
  const resolvedSpan = Math.min(Math.max(span2 || 1, 1), numColumns);
  const otherAxisPos = numColumns > 1 ? `${(resolvedColumn - 1) / numColumns * 100}%` : 0;
  const otherAxisSize = numColumns > 1 ? `${resolvedSpan / numColumns * 100}%` : void 0;
  const style = React16.useMemo(
    () => getContainerPositionStyle({
      columnWrapperStyle,
      contentContainerAlignItems,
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
      contentContainerAlignItems,
      numColumns,
      ItemSeparatorComponent
    ]
  );
  const renderCache = React16.useMemo(
    () => ({ readsIndex: false, value: void 0 }),
    [itemKey, data2, dataVersion2, extraData]
  );
  const cached = renderCache.value;
  const getItemType = ctx.state.props.getItemType;
  if (cached === void 0 || cached && cached.index !== itemIndex && (renderCache.readsIndex || !!getItemType && cached.type !== void 0 && itemIndex !== void 0 && (getItemType(cached.item, itemIndex) ?? "") !== cached.type)) {
    renderCache.readsIndex = false;
    renderCache.value = itemKey !== void 0 ? getRenderedItem2(itemKey, id, () => {
      renderCache.readsIndex = true;
    }) : null;
  }
  const renderedItemInfo = renderCache.value;
  const { renderedItem } = renderedItemInfo || {};
  const PositionComponent = isSticky ? PositionViewSticky : positionComponentInternal ?? PositionViewState;
  return /* @__PURE__ */ React16__namespace.createElement(
    PositionComponent,
    {
      animatedScrollY: isSticky ? animatedScrollY : void 0,
      horizontal,
      id,
      key: recycleItems ? void 0 : itemKey,
      nativeID: containerStyle?.synchronous && renderedItemInfo ? `legend-list-sync-row:${itemIndex}` : void 0,
      onLayout,
      refView: ref,
      stickyHeaderConfig,
      style
    },
    /* @__PURE__ */ React16__namespace.createElement(ContextContainer.Provider, { value: ref }, renderedItem, renderedItemInfo && ItemSeparatorComponent && /* @__PURE__ */ React16__namespace.createElement(Separator, { ItemSeparatorComponent, leadingItem: renderedItemInfo.item }))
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
  const itemKey = useSelector$(key(id));
  if (itemKey === void 0) {
    return null;
  }
  return /* @__PURE__ */ React16__namespace.createElement(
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
var ContainerSlot = /* @__PURE__ */ typedMemo(function ContainerSlot2(props) {
  return /* @__PURE__ */ React16__namespace.createElement(ContainerSlotBase, { ...props });
});
function useFreshDataTransitionVisibility(readyToRender, transitionEpoch) {
  const [completedTransitionEpoch, setCompletedTransitionEpoch] = React16.useState(transitionEpoch);
  const hasPresentedContent = React16.useRef(false);
  const isTransitionPending = completedTransitionEpoch !== transitionEpoch;
  React16.useLayoutEffect(() => {
    if (readyToRender) hasPresentedContent.current = true;
    setCompletedTransitionEpoch(transitionEpoch);
  }, [readyToRender, transitionEpoch]);
  return readyToRender && !isTransitionPending;
}
var useAnimatedValue = (initialValue) => {
  const [animAnimatedValue] = React16.useState(() => new ReactNative.Animated.Value(initialValue));
  return animAnimatedValue;
};

// src/hooks/useValue$.ts
function useValue$(key2, params) {
  const { getValue } = {};
  const ctx = useStateContext();
  const getNewValue = () => (getValue ? getValue(peek$(ctx, key2)) : peek$(ctx, key2)) ?? 0;
  const initialValue = getNewValue();
  const animValue = useAnimatedValue(initialValue);
  const lastValue = React16.useRef(initialValue);
  React16.useLayoutEffect(() => {
    const syncCurrentValue = () => {
      const nextValue = getNewValue();
      if (lastValue.current !== nextValue) {
        lastValue.current = nextValue;
        animValue.setValue(nextValue);
      }
    };
    const unsubscribe = listen$(ctx, key2, syncCurrentValue);
    syncCurrentValue();
    return unsubscribe;
  }, [animValue, ctx, key2]);
  return animValue;
}

// src/components/Containers.native.tsx
var ContainersLayer = /* @__PURE__ */ typedMemo(function ContainersLayer2({
  children,
  contentRowGap,
  footer,
  X: freshDataTransitionEpoch,
  gridStart,
  horizontal,
  renderRows
}) {
  const ctx = useStateContext();
  const containerStyle = React16__namespace.useContext(ContainerStyleContext);
  const { columnWrapperStyle } = containerStyle ?? ctx;
  const props = containerStyle ?? ctx.state.props;
  const animatedSize = useValue$("totalSize");
  const minSize = useSelector$("totalSize");
  const size = !props.anchoredEndSpace ? minSize : animatedSize;
  const [readyToRender, numColumns, otherAxisSize = 0, footerSize = 0, , gridTop] = useArr$([
    "readyToRender",
    "h" /* numColumns */,
    "otherAxisSize",
    "footerSize",
    "e" /* stickySettle */,
    ...gridStart === void 0 ? [] : [position(gridStart)]
  ]);
  const jump = ctx.state.scrollingTo?.j?.jump;
  React16__namespace.useLayoutEffect(() => {
    if (!jump?.dispatch) return;
    if (!ctx.syncStickyOffset) return jump.dispatch();
    ctx.animatedScrollY.stopAnimation(() => {
      if (ctx.state.scrollingTo?.j?.jump === jump) jump.dispatch?.();
    });
    if (ctx.state.scrollingTo?.j?.jump?.dispatch) checkFinishedScrollFallback(ctx);
  }, [ctx, jump]);
  const showEstimatedItems = !!props.showImmediately && !hasActiveInitialScroll(ctx.state);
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
  const cellStyle = React16__namespace.useMemo(() => {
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
  const gapY = columnWrapperStyle?.rowGap || columnWrapperStyle?.gap || 0;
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
  const onLayout = React16__namespace.useCallback(() => measureRowsSkippedWhileHidden(ctx), [ctx]);
  const layer = renderRows && /* @__PURE__ */ React16__namespace.createElement(
    ReactNative.Animated.View,
    {
      nativeID: containerStyle?.synchronous && (ReactNative.Platform.OS === "ios" || ReactNative.Platform.OS === "macos") ? "legend-list-sync-row-layer" : void 0,
      onLayout,
      pointerEvents: isVisible ? void 0 : "none",
      style
    },
    /* @__PURE__ */ React16__namespace.createElement(GridCellStyle.Provider, { value: cellStyle }, /* @__PURE__ */ React16__namespace.createElement(ContainerLayoutCoordinator, null, children))
  );
  const ContentExtent = !horizontal ? props.contentExtentComponentInternal : void 0;
  if (ContentExtent) {
    const rowsExtent = renderRows ? Math.max(0, (minSize ?? 0) - gapY) : 0;
    const footerExtent = footer ? footerSize + (renderRows ? contentRowGap ?? 0 : 0) : 0;
    return /* @__PURE__ */ React16__namespace.createElement(
      ContentExtent,
      {
        committedSize: rowsExtent + footerExtent,
        contentAlignItems: props.contentContainerAlignItems,
        contentRowGap,
        footer
      },
      layer
    );
  }
  return layer;
});
var Containers = /* @__PURE__ */ typedMemo(function Containers2({
  contentRowGap,
  flowColumns,
  footer,
  X: freshDataTransitionEpoch,
  horizontal,
  recycleItems,
  renderRows = true,
  ItemSeparatorComponent,
  stickyHeaderConfig,
  getRenderedItem: getRenderedItem2
}) {
  const ctx = useStateContext();
  const slots = useArr$(
    flowColumns ? [
      "numContainersPooled",
      ...Array.from({ length: peek$(ctx, "numContainersPooled") }, (_, id) => index(id))
    ] : ["numContainersPooled"]
  );
  const numContainersPooled = slots[0];
  const order = flowColumns ? getGridOrder(slots.slice(1), flowColumns) : void 0;
  const containers = [];
  for (let i = 0; renderRows && i < numContainersPooled; i++) {
    const id = order?.[i] ?? i;
    containers.push(
      /* @__PURE__ */ React16__namespace.createElement(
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
  return /* @__PURE__ */ React16__namespace.createElement(
    ContainersLayer,
    {
      contentRowGap,
      footer,
      X: freshDataTransitionEpoch,
      gridStart: order?.[0],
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
  Qa: needsOtherAxisSize,
  otherAxisSize
}) {
  if (!needsOtherAxisSize || !otherAxisSize || otherAxisSize <= 0) {
    return void 0;
  }
  return horizontal ? { height: otherAxisSize } : { width: otherAxisSize };
}
function ScrollAdjust() {
  const ctx = useStateContext();
  const bias = 1e7;
  const [scrollAdjust, scrollAdjustUserOffset] = useArr$(["i" /* scrollAdjust */, "d" /* scrollAdjustUserOffset */]);
  const scrollOffset = (scrollAdjust || 0) + (scrollAdjustUserOffset || 0);
  const useTranslation = Platform.OS === "ios";
  const layoutOffset = useTranslation ? bias : bias + scrollOffset;
  const horizontal = !!ctx.state?.props.horizontal;
  return /* @__PURE__ */ React16__namespace.createElement(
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
var SnapWrapper = /* @__PURE__ */ React16__namespace.forwardRef(function SnapWrapperInner({ ScrollComponent, ...props }, ref) {
  const snapToOffsets = useSelector$("snapToOffsets");
  return /* @__PURE__ */ React16__namespace.createElement(ScrollComponent, { ...props, ref, snapToOffsets });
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
  const { v: didContainersLayout, p: didFinishInitialScroll, props, scroll, scrollingTo } = ctx.state;
  props.horizontal ? props.stylePaddingLeft : props.stylePaddingTop;
  return false;
}
function setHeaderSize(ctx, size) {
  const { state } = ctx;
  const previousHeaderSize = peek$(ctx, "headerSize") || 0;
  const didChange = previousHeaderSize !== size;
  const hasMeasuredOrEstimatedHeaderBaseline = state.Jb || previousHeaderSize > SCROLL_ADJUST_EPSILON;
  if (didChange) {
    set$(ctx, "headerSize", size);
    updateContentMetricsState(ctx);
    if (hasMeasuredOrEstimatedHeaderBaseline && shouldAdjustForHeaderSizeChange(ctx)) ;
  }
  state.Jb = true;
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
  return (left?.top ?? 0) === (right?.top ?? 0) && (left?.bottom ?? 0) === (right?.bottom ?? 0) && (left?.left ?? 0) === (right?.left ?? 0) && (left?.right ?? 0) === (right?.right ?? 0);
}
function setContentInsetOverride(ctx, inset) {
  const { state } = ctx;
  const previousInset = state.contentInsetOverride;
  const nextInset = inset ?? void 0;
  const didChange = !areInsetsEqual(previousInset, nextInset);
  state.contentInsetOverride = nextInset;
  if (didChange) {
    if (state.props.anchoredEndSpaceOwner === "list") {
      maybeUpdateAnchoredEndSpace(ctx);
    }
    updateContentMetricsState(ctx);
  }
  return didChange;
}
var LayoutView = ({ onLayoutChange, refView, ...rest }) => {
  const localRef = React16.useRef(null);
  const ref = refView ?? localRef;
  const { onLayout } = useOnLayoutSync({ onLayoutChange, ref });
  return /* @__PURE__ */ React16__namespace.createElement(ReactNative.View, { ...rest, onLayout, ref });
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
      subscription?.remove();
      subscription = void 0;
      enabled = false;
    }
  };
}
ReactNative.Animated.View;
var View4 = ReactNative.View;

// src/components/ListComponent.tsx
var CustomScrollComponent = /* @__PURE__ */ React16__namespace.forwardRef(({ renderScrollComponent, ...props }, ref) => renderScrollComponent({ ...props, ref }));
var AlignItemsAtEndSpacer = /* @__PURE__ */ typedMemo(function AlignItemsAtEndSpacer2({
  horizontal
}) {
  const alignItemsAtEndPadding = useSelector$("a" /* alignItemsAtEndPadding */) ?? 0;
  if (alignItemsAtEndPadding <= 0) {
    return null;
  }
  return /* @__PURE__ */ React16__namespace.createElement(
    View4,
    {
      style: horizontal ? { flexShrink: 0, width: alignItemsAtEndPadding } : { flexShrink: 0, height: alignItemsAtEndPadding }
    },
    null
  );
});
var ListComponent = /* @__PURE__ */ typedMemo(function ListComponent2({
  autoscrollToTopThreshold,
  canRender,
  flowColumns,
  X: freshDataTransitionEpoch,
  listProps,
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
  V: scrollAdjustHandler,
  snapToIndices,
  stickyHeaderConfig,
  stickyHeaderIndices,
  useWindowScroll = false,
  scrollElement,
  ...rest
}) {
  const ctx = useStateContext();
  const inputs = listProps ?? ctx.state.props;
  const { maintainVisibleContentPosition } = inputs;
  const [anchoredEndSpaceSize = 0, otherAxisSize = 0] = useArr$(["anchoredEndSpaceSize", "otherAxisSize"]);
  const shouldRenderAlignItemsAtEndSpacer = inputs.alignItemsAtEndPaddingEnabled;
  const shouldMaterializeAnchoredEndSpace = !!inputs.anchoredEndSpace && inputs.anchoredEndSpaceOwner === "list" && anchoredEndSpaceSize > 0;
  let anchoredEndSpaceStyle;
  if (shouldMaterializeAnchoredEndSpace) {
    const paddingEnd = horizontal ? isHorizontalRTLProps(inputs) ? "Left" : "Right" : "Bottom";
    anchoredEndSpaceStyle = {
      [`padding${paddingEnd}`]: extractPadding({}, contentContainerStyle, paddingEnd) + anchoredEndSpaceSize
    };
  }
  const autoOtherAxisStyle = getAutoOtherAxisStyle({
    horizontal,
    Qa: ctx.state.Qa,
    otherAxisSize
  });
  const ScrollComponent = renderScrollComponent ? CustomScrollComponent : ListComponentScrollView;
  const SnapOrScroll = snapToIndices ? SnapWrapper : ScrollComponent;
  const updateFooterSize = React16.useCallback(
    (size, afterSizeUpdate) => {
      const didFooterSizeChange = setFooterSize(ctx, size);
      afterSizeUpdate?.();
      if (didFooterSizeChange && ctx.state.props.maintainScrollAtEnd?.onFooterLayout) {
        doMaintainScrollAtEnd(ctx);
      }
    },
    [ctx]
  );
  React16.useLayoutEffect(() => {
    if (!ListHeaderComponent) {
      setHeaderSize(ctx, 0);
    }
    if (!ListFooterComponent) {
      updateFooterSize(0);
    }
  }, [ListHeaderComponent, ListFooterComponent, ctx, updateFooterSize]);
  const nativeCallbacks = useNativeScrollCallbacks(ctx, onScrollToTop, rest.onContentSizeChange);
  const onLayoutHeader = React16.useCallback(
    (rect) => {
      const size = rect[horizontal ? "width" : "height"];
      setHeaderSize(ctx, size);
    },
    [ctx, horizontal]
  );
  const onLayoutFooterInternal = React16.useCallback(
    (rect, fromLayoutEffect) => {
      const size = rect[horizontal ? "width" : "height"];
      updateFooterSize(size, () => {
        onLayoutFooter?.(rect, fromLayoutEffect);
      });
    },
    [horizontal, onLayoutFooter, updateFooterSize]
  );
  const footer = ListFooterComponent && /* @__PURE__ */ React16__namespace.createElement(LayoutView, { onLayoutChange: onLayoutFooterInternal, style: ListFooterComponentStyle }, getComponent(ListFooterComponent));
  const renderRows = canRender && !ListEmptyComponent;
  const extentFooter = !horizontal && inputs.contentExtentComponentInternal ? footer : void 0;
  const rowGap = extentFooter && (contentContainerStyle.rowGap ?? contentContainerStyle.gap);
  return /* @__PURE__ */ React16__namespace.createElement(
    SnapOrScroll,
    {
      ...rest,
      ...renderScrollComponent && { renderScrollComponent },
      ...{
        ...nativeCallbacks,
        onScrollBeginDrag: onInternalScrollBeginDrag,
        onScrollEndDrag: onInternalScrollEndDrag
      },
      contentContainerStyle: [
        horizontal ? { height: "100%" } : {},
        contentContainerStyle,
        anchoredEndSpaceStyle,
        void 0
      ],
      contentOffset: initialContentOffset !== void 0 ? horizontal ? { x: initialContentOffset, y: 0 } : { x: 0, y: initialContentOffset } : void 0,
      horizontal,
      maintainVisibleContentPosition: maintainVisibleContentPosition.size || maintainVisibleContentPosition.data ? autoscrollToTopThreshold !== void 0 ? { autoscrollToTopThreshold, minIndexForVisible: 0 } : { minIndexForVisible: 0 } : void 0,
      onLayout,
      onScroll: onScroll2,
      ref: refScrollView,
      ScrollComponent: snapToIndices ? ScrollComponent : void 0,
      style: autoOtherAxisStyle ? [autoOtherAxisStyle, style] : style
    },
    /* @__PURE__ */ React16__namespace.createElement(ScrollAdjust, null),
    ListHeaderComponent && /* @__PURE__ */ React16__namespace.createElement(LayoutView, { onLayoutChange: onLayoutHeader, style: ListHeaderComponentStyle }, getComponent(ListHeaderComponent)),
    ListEmptyComponent && getComponent(ListEmptyComponent),
    shouldRenderAlignItemsAtEndSpacer && /* @__PURE__ */ React16__namespace.createElement(AlignItemsAtEndSpacer, { horizontal }),
    (renderRows || extentFooter) && /* @__PURE__ */ React16__namespace.createElement(
      Containers,
      {
        contentRowGap: typeof rowGap === "number" ? Math.max(0, rowGap) : void 0,
        flowColumns,
        footer: extentFooter,
        X: freshDataTransitionEpoch,
        getRenderedItem: getRenderedItem2,
        horizontal,
        ItemSeparatorComponent,
        recycleItems,
        renderRows,
        stickyHeaderConfig
      }
    ),
    !extentFooter && footer,
    false
  );
});
var useNativeScrollCallbacks = function useScrollCallbacks(ctx, onScrollToTop, onContentSizeChange) {
  const onScrollToTopInternal = React16.useCallback(
    (event) => {
      interruptUserScroll(ctx);
      const accessibility = ctx.state.bb;
      const alreadyReported = isScreenReaderEnabled() && accessibility?.time !== void 0 && !accessibility.blocked && accessibility.direction === -1 && accessibility.scroll <= 1;
      if (accessibility) accessibility.time = void 0;
      if (!alreadyReported) ctx.state.props.onUserScroll?.();
      onScrollToTop?.(event);
    },
    [ctx, onScrollToTop]
  );
  const onContentSizeChangeInternal = React16.useCallback(
    (width, height) => {
      reissueClampedNativeEndScroll(ctx, ctx.state.props.horizontal ? width : height);
      onContentSizeChange?.(width, height);
    },
    [ctx, onContentSizeChange]
  );
  return { onContentSizeChange: onContentSizeChangeInternal, onScrollToTop: onScrollToTopInternal };
};
var PIN_TIMEOUT_MS = 500;
function SynchronousScroll({
  Controller,
  ctx
}) {
  const { state } = ctx;
  const [generation, setGeneration] = React16__namespace.useState(state.g);
  React16__namespace.useLayoutEffect(() => {
    if (generation !== state.g) setGeneration(state.g);
  });
  const listener = React16__namespace.useMemo(() => {
    const binding = { active: true, Controller, onPrepare, onScrollbarDrag };
    const refresh = () => {
      state.k = void 0;
      state.C?.();
    };
    const release = (refreshRows = true) => {
      state.a.cancel("D" /* scrollPreparation */);
      state.scrollPreparation = void 0;
      if (refreshRows) refresh();
    };
    const finish = (offset) => {
      const current = state.scrollPreparation;
      if (!current?.holdEnd) return;
      current.holdEnd = false;
      if (offset !== void 0 && offset < current.source - 1) interruptMaintainScrollAtEnd(ctx);
      else if (state.h) doMaintainScrollAtEnd(ctx);
    };
    function onScrollbarDrag(dragging) {
      if (!binding.active || state.isUnmounted || state.g !== generation) return;
      if (!!state.scrollbarDragging === dragging) return;
      state.scrollbarDragging = dragging;
      if (!dragging && !state.scrollPreparation) refresh();
    }
    function onPrepare(offset, currentOffset) {
      if (!binding.active || state.isUnmounted || state.g !== generation) return;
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
      const source = currentOffset ?? state.scroll;
      const holdEnd = Platform.OS === "macos" && !!state.props.maintainScrollAtEnd && offset < source - 1;
      if (!holdEnd) finish();
      const preparation = { destination: offset, generation, holdEnd, release, source };
      state.scrollPreparation = preparation;
      state.a.timeout(
        () => {
          finish();
          if (state.scrollPreparation === preparation) release();
        },
        PIN_TIMEOUT_MS,
        "D" /* scrollPreparation */
      );
      refresh();
    }
    return binding;
  }, [Controller, ctx, generation, state]);
  React16__namespace.useLayoutEffect(() => {
    listener.active = true;
    state.synchronousScrollActive = Platform.OS === "macos";
    return () => {
      state.scrollbarDragging = false;
      const current = state.scrollPreparation;
      if (current?.generation === generation) {
        if (state.isUnmounted || state.g !== generation) current.release(false);
        else listener.onPrepare(null);
      }
      state.synchronousScrollActive = false;
      listener.active = false;
    };
  }, [state, generation, listener]);
  return /* @__PURE__ */ React16__namespace.createElement(
    listener.Controller,
    {
      generation,
      onPrepare: listener.onPrepare,
      onScrollbarDrag: listener.onScrollbarDrag,
      scrollViewRef: state.q
    }
  );
}

// src/core/checkResetContainers.ts
function checkResetContainers(ctx, dataProp, { I: didColumnsChange = false, refreshFixedSizes } = {}) {
  var _a;
  const state = ctx.state;
  const { ba: previousData } = state;
  const { maintainScrollAtEnd } = state.props;
  if (didColumnsChange && (!state.n || state.wa !== state.g)) {
    clearItemSizeHistory(state);
    state.k = void 0;
  }
  if (state.props.maintainVisibleContentPosition.data) {
    state.F = void 0;
  }
  calculateItemsInView(ctx, {
    dataChanged: true,
    doMVCP: true,
    ...refreshFixedSizes && { refreshFixedSizes: true }
  });
  if (state.P?.size) {
    const removedMeasurements = new Set(state.P);
    for (let index2 = 0; index2 < dataProp.length && removedMeasurements.size; index2++) {
      removedMeasurements.delete(getId(state, index2));
    }
    for (const key2 of removedMeasurements) {
      state.P.delete(key2);
    }
  }
  const shouldMaintainScrollAtEnd = shouldMaintainScrollAtEndOnDataChange(state, didColumnsChange);
  if (shouldMaintainScrollAtEnd && !maintainScrollAtEnd?.onItemLayout && previousData && dataProp.length > previousData.length) {
    state[_a = "P"] ?? (state[_a] = /* @__PURE__ */ new Set());
    for (let index2 = previousData.length; index2 < dataProp.length; index2++) {
      const key2 = getId(state, index2);
      if (!state.l.has(key2)) state.P.add(key2);
    }
  }
  const didMaintainScrollAtEnd = shouldMaintainScrollAtEnd && doMaintainScrollAtEnd(ctx);
  if (!didMaintainScrollAtEnd && !state.h) {
    state.P = void 0;
  }
  if (!didMaintainScrollAtEnd) {
    checkThresholds(ctx);
  }
  delete state.ba;
}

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
      set$(ctx, position(i), POSITION_OUT_OF_VIEW);
      set$(ctx, column(i), -1);
      set$(ctx, span(i), 1);
    }
    set$(ctx, "numContainers", numContainers);
    set$(
      ctx,
      "numContainersPooled",
      isSparePoolPending(state) ? numContainers : getInitialContainerPoolSize(dataLength, numContainers)
    );
    if (state.ea || state.Z) {
      if (state.initialScroll && !state.Z) {
        requestAnimationFrame(() => {
          calculateItemsInView(ctx, { initialLayout: true });
        });
      } else {
        calculateItemsInView(ctx, {
          ...(state.n || state.I) && { dataChanged: true },
          initialLayout: true
        });
      }
    }
    return true;
  }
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
    if (!didRetargetInitialScroll && wasWithinEndThreshold && true) {
      requestAdjust(ctx, insetDiff);
    }
  }
}

// src/utils/setPaddingTop.ts
function setPaddingTop(ctx, { stylePaddingTop }) {
  const state = ctx.state;
  if (stylePaddingTop !== void 0) {
    const prevStylePaddingTop = peek$(ctx, "k" /* stylePaddingTop */) || 0;
    if (stylePaddingTop < prevStylePaddingTop) {
      let prevTotalSize = peek$(ctx, "totalSize") || 0;
      set$(ctx, "totalSize", prevTotalSize + prevStylePaddingTop);
      state.ib = setTimeout(() => {
        prevTotalSize = peek$(ctx, "totalSize") || 0;
        set$(ctx, "totalSize", prevTotalSize - prevStylePaddingTop);
      }, 16);
    }
    set$(ctx, "k" /* stylePaddingTop */, stylePaddingTop);
  }
}

// src/core/commitLayout.ts
function finishDataChange(state) {
  state.Ma = false;
  state.ga = void 0;
  state.U = void 0;
}
function publishViewport(ctx, lastItemKeys) {
  const { state } = ctx;
  const { numColumns, stylePaddingTop = 0, maintainVisibleContentPosition } = state.props;
  set$(ctx, "lastItemKeys", lastItemKeys);
  set$(ctx, "h" /* numColumns */, numColumns);
  const previous = peek$(ctx, "k" /* stylePaddingTop */);
  setPaddingTop(ctx, { stylePaddingTop });
  updateContentMetricsState(ctx);
  if (!state.pa && Platform.OS === "ios" && maintainVisibleContentPosition.size && previous !== void 0 && previous !== stylePaddingTop) {
    requestAdjust(ctx, stylePaddingTop - previous + Math.min(0, state.scroll + getContentInsetTop(ctx)));
  }
}
function commitLayout(ctx, previous, lastItemKeys, refreshFixedSizes, refreshGeometry, defaultStart) {
  const { state } = ctx;
  const nextProps = state.props;
  const {
    contentInset,
    horizontal,
    anchoredEndSpace,
    snapToIndices,
    maintainScrollAtEndThreshold,
    maintainScrollAtEnd: follow
  } = nextProps;
  const first = state.pa;
  const dataChanged = !!state.n;
  const columnsChanged = !!state.I;
  const inset = previous.contentInset;
  const topChanged = inset?.top !== contentInset?.top;
  const endChanged = previous.contentInsetEndAdjustment !== nextProps.contentInsetEndAdjustment;
  const paddingChanged = previous.stylePaddingTop !== nextProps.stylePaddingTop || previous.stylePaddingBottom !== nextProps.stylePaddingBottom;
  const viewportChanged = first || dataChanged || columnsChanged || paddingChanged || topChanged || inset?.bottom !== contentInset?.bottom || previous.alignItemsAtEndPaddingEnabled !== nextProps.alignItemsAtEndPaddingEnabled || previous.data !== nextProps.data;
  if (viewportChanged) publishViewport(ctx, lastItemKeys);
  if (endChanged && !first) updateContentInsetEndAdjustment(ctx, previous.contentInsetEndAdjustment);
  if (!first && topChanged && Platform.OS === "ios" && !horizontal && !state.contentInsetOverride && !state.H && !state.N) {
    const offset = -getContentInsetTop(ctx);
    if (!state.p && defaultStart && state.initialScroll?.kind === "offset" && (!state.scrollingTo || state.scrollingTo.c)) {
      state.initialScroll.contentOffset = offset;
      advanceCurrentInitialScrollSession(ctx, { forceScroll: true });
    } else if (state.p && !state.scrollingTo && Math.abs(state.scroll + Math.max(0, inset?.top ?? 0)) < 1) {
      scrollTo(ctx, { animated: false, offset });
    }
  }
  if (first || previous.maintainScrollAtEndThreshold !== maintainScrollAtEndThreshold) checkThresholds(ctx);
  if (first || !!previous.maintainScrollAtEnd !== !!follow) {
    if (!follow) finishMaintainScrollAtEnd(ctx);
    else if (peek$(ctx, "isFollowingEnd")) doMaintainScrollAtEnd(ctx);
  }
  if (!first && refreshFixedSizes) state.pb = void 0;
  const allocated = (first || dataChanged || columnsChanged) && doInitialAllocateContainers(ctx);
  if (!first && !allocated) {
    if (dataChanged || columnsChanged) {
      checkResetContainers(ctx, nextProps.data, { I: columnsChanged, refreshFixedSizes });
    } else if (refreshFixedSizes || refreshGeometry || previous.alwaysRenderIndicesSet !== nextProps.alwaysRenderIndicesSet || previous.anchoredEndSpace?.anchorIndex !== anchoredEndSpace?.anchorIndex || previous.stickyHeaderIndicesSet !== nextProps.stickyHeaderIndicesSet) {
      state.k = void 0;
      const geometry = refreshFixedSizes || refreshGeometry;
      state.C?.({
        doMVCP: geometry,
        forceFullItemPositions: geometry,
        refreshFixedSizes
      });
    }
    if (refreshFixedSizes && follow?.onItemLayout && !state.h) doMaintainScrollAtEnd(ctx);
  }
  if (snapToIndices && previous.snapToIndices !== snapToIndices) updateSnapToOffsets(ctx);
  if ((anchoredEndSpace || previous.anchoredEndSpace) && (viewportChanged || endChanged || previous.anchoredEndSpace !== anchoredEndSpace || previous.anchoredEndSpaceOwner !== nextProps.anchoredEndSpaceOwner || previous.contentInset !== contentInset || previous.rtl !== nextProps.rtl || previous.stylePaddingLeft !== nextProps.stylePaddingLeft || previous.stylePaddingRight !== nextProps.stylePaddingRight || refreshFixedSizes || refreshGeometry))
    maybeUpdateAnchoredEndSpace(ctx);
  if (dataChanged) finishDataChange(state);
  state.I = state.n = state.pa = false;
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
function isRangeValid(index2, count, length) {
  return isNonNegativeInteger(index2) && isNonNegativeInteger(count) && index2 + count <= length;
}
function validateDataSourceMutationBatch(revision, length, batch, previousRevision, previousLength) {
  if (batch.previousRevision !== previousRevision || batch.revision <= batch.previousRevision)
    return "revision sequence is invalid";
  if (batch.previousLength !== previousLength) return "previous length does not match the observed source";
  if (!isNonNegativeInteger(batch.length)) return "next length is invalid";
  if (revision !== batch.revision || length !== batch.length) return "batch does not match the readable source state";
  if (batch.operations.some((op) => op.type === "reset")) {
    return batch.operations.length === 1 ? void 0 : "reset must be the only operation in a batch";
  }
  let nextLength = previousLength;
  for (const op of batch.operations) {
    if (op.type === "splice") {
      if (!isRangeValid(op.index, op.deleteCount, nextLength) || !isNonNegativeInteger(op.insertCount))
        return "splice range is invalid";
      nextLength = nextLength - op.deleteCount + op.insertCount;
    } else if (op.type === "move") {
      if (!isRangeValid(op.from, op.count, nextLength) || !isNonNegativeInteger(op.to) || op.to > nextLength - op.count)
        return "move range is invalid";
    } else if (op.type === "update" && !isRangeValid(op.index, op.count, nextLength)) {
      return "update range is invalid";
    }
  }
  if (nextLength !== length) return "operation lengths do not produce the declared next length";
}
function observeDataSource(adapter, receive, initialLength, initialRevision) {
  if (adapter.subscription) return adapter.subscription.stop;
  const { source } = adapter;
  let unsubscribe;
  const current = {
    length: initialLength,
    revision: initialRevision,
    stop() {
      if (adapter.subscription === current) {
        adapter.subscription = void 0;
        unsubscribe?.();
      }
    }
  };
  const sync = (batch) => {
    if (adapter.subscription !== current) return;
    const { length: previousLength, revision: previousRevision } = current;
    const length = source.getLength();
    const revision = source.getRevision();
    current.length = length;
    current.revision = revision;
    if (batch) {
      receive(batch, validateDataSourceMutationBatch(revision, length, batch, previousRevision, previousLength));
    } else if (length !== previousLength || revision !== previousRevision) {
      receive(
        { length, operations: [{ type: "reset" }], previousLength, previousRevision, revision },
        "source changed before its subscription became active"
      );
    }
  };
  adapter.subscription = current;
  try {
    unsubscribe = source.subscribe(sync);
    if (adapter.subscription === current) sync();
    else unsubscribe();
    return current.stop;
  } catch (error) {
    current.stop();
    throw error;
  }
}

// src/core/scrollToIndex.ts
function scrollToIndex(ctx, {
  index: index2,
  key: key2,
  viewOffset = 0,
  animated = true,
  forceScroll,
  c: isInitialScroll,
  o: isScrollToEnd,
  $: clampToContentContainerMinSize,
  viewPosition,
  viewPositionFallback
}) {
  const state = ctx.state;
  const dataLength = getDataLength(state);
  index2 = clampScrollIndex(index2, dataLength);
  const itemSize = getItemSizeAtIndex(ctx, index2);
  if (isScrollToEnd ? !!state.props.getFixedItemSize : materializeFixedLayoutStorePrefix(ctx, index2)) {
    syncLayoutStoreState(ctx);
  }
  state.k = void 0;
  scrollTo(ctx, {
    animated,
    $: clampToContentContainerMinSize,
    forceScroll,
    index: index2,
    c: isInitialScroll,
    o: isScrollToEnd,
    itemSize,
    key: key2,
    offset: calculateOffsetForIndex(ctx, index2),
    viewOffset,
    viewPosition: viewPosition ?? (index2 === dataLength - 1 ? 1 : 0),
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
  const { maintainScrollAtEnd, useWindowScroll } = state.props;
  const scrollAxis = state.props.horizontal ? "width" : "height";
  const otherAxis = state.props.horizontal ? "height" : "width";
  let layout = layoutParam;
  if (useWindowScroll) {
    const windowScrollAxisLength = getWindowSize()[scrollAxis];
    layout = windowScrollAxisLength > 0 ? { ...layoutParam, [scrollAxis]: windowScrollAxisLength } : layoutParam;
  }
  const measuredLength = layout[scrollAxis];
  const hadEstimatedInitialLayout = state.Z;
  if (hadEstimatedInitialLayout && !(measuredLength > 0)) {
    return;
  }
  const previousLength = state.scrollLength;
  const scrollLength = measuredLength > 0 ? measuredLength : previousLength;
  const otherAxisSize = layout[otherAxis];
  const needsCalculate = !state.ea || scrollLength > state.scrollLength || state.ea.x !== layout.x || state.ea.y !== layout.y;
  state.ea = layout;
  if (hadEstimatedInitialLayout) state.Z = false;
  const prevOtherAxisSize = state.otherAxisSize;
  const didChange = scrollLength !== state.scrollLength || otherAxisSize !== prevOtherAxisSize;
  if (didChange || hadEstimatedInitialLayout) {
    state.scrollLength = scrollLength;
    state.otherAxisSize = otherAxisSize;
    updateContentMetricsState(ctx);
    state.k = void 0;
    const didAllocate = scrollLength > 0 && doInitialAllocateContainers(ctx);
    if (needsCalculate && (!didAllocate || state.initialScroll)) {
      calculateItemsInView(ctx, {
        didMeasureEstimatedLayout: hadEstimatedInitialLayout,
        doMVCP: true,
        mvcpAdjustmentSource: "layout"
      });
    }
    const scrollTarget = state.scrollingTo;
    if (scrollLength !== previousLength && scrollTarget?.viewPositionFallback && !scrollTarget.c && scrollTarget.index !== void 0) {
      scrollToIndex(ctx, { ...scrollTarget, forceScroll: true, index: scrollTarget.index });
    }
    if (didChange || otherAxisSize !== prevOtherAxisSize) {
      set$(ctx, "j" /* scrollSize */, { height: layout.height, width: layout.width });
    }
    if (maintainScrollAtEnd?.onLayout) {
      doMaintainScrollAtEnd(ctx, { immediate: true });
    }
    checkThresholds(ctx);
    if (state) {
      const crossAxisPadding = state.props.horizontal ? (state.props.stylePaddingTop || 0) + (state.props.stylePaddingBottom || 0) : (state.props.stylePaddingLeft || 0) + (state.props.stylePaddingRight || 0);
      state.Qa = otherAxisSize - crossAxisPadding < 10;
    }
    if (measuredLength === 0) {
      devChecks?.zeroLength(state.props.horizontal);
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
    peek$(ctx, "f" /* extraData */),
    ctx.scrollAxisGap,
    props.stylePaddingTop,
    props.stylePaddingBottom,
    props.stylePaddingLeft,
    props.stylePaddingRight
  ];
}
function restoreItemSizeEstimates(ctx, crossAxisSize, owner) {
  if (owner === void 0 || ctx.state.props.numColumns > 1) return;
  const cached = itemSizesByOwner.get(owner) ?? itemSizesByOwner.get(ctx.state.props.data);
  if (!cached) return;
  itemSizesByContext.set(ctx, cached);
  itemSizesByOwner.set(ctx.state.props.data, cached);
  if (crossAxisSize === void 0) return;
  const inputs = getInputs(ctx);
  const { state } = ctx;
  for (const [key2, entry] of cached) {
    if (!state.l.has(key2) && entry.crossAxisSize === crossAxisSize && state.props.data[entry.index] === entry.item && entry.isLast === (entry.index === state.props.data.length - 1) && getId(state, entry.index) === key2 && inputs.every((input, i) => Object.is(input, entry.inputs[i]))) {
      state.sizes.set(key2, entry.size);
    }
  }
}
function clearItemSizeEstimates(ctx) {
  (itemSizesByContext.get(ctx) ?? itemSizesByOwner.get(ctx.state.props.data))?.clear();
}
function saveItemSizeEstimates(ctx, owner) {
  const { state } = ctx;
  if (owner === void 0 || state.props.numColumns > 1 || !state.l.size) return;
  let cached = itemSizesByOwner.get(owner) ?? itemSizesByOwner.get(state.props.data);
  if (!cached) {
    cached = /* @__PURE__ */ new Map();
  }
  itemSizesByOwner.set(owner, cached);
  itemSizesByOwner.set(state.props.data, cached);
  itemSizesByContext.set(ctx, cached);
  const crossAxisSize = state.ea?.[state.props.horizontal ? "height" : "width"];
  const inputs = getInputs(ctx);
  for (const [key2, size] of state.l) {
    const index2 = state.indexByKey.get(key2);
    if (index2 !== void 0 && !state.ja?.has(key2)) {
      cached.delete(key2);
      cached.set(key2, {
        crossAxisSize,
        index: index2,
        inputs,
        isLast: index2 === state.props.data.length - 1,
        item: state.props.data[index2],
        size
      });
    }
  }
  while (cached.size > MAX_CACHED_ITEM_SIZES) cached.delete(cached.keys().next().value);
}

// src/core/onScroll.ts
function trackInitialScrollNativeProgress(state, newScroll) {
  const completion = state.initialScroll?.completion;
  if (completion?.pendingOffset === void 0) return;
  if (Math.abs(newScroll - completion.pendingOffset) <= 1) completion.pendingOffset = void 0;
  else state.ka = false;
}
function isSupersededScroll(ctx, target, offset) {
  const prior = ctx.state.b?.xa;
  const min = prior?.min ?? target.j?.offset;
  if (min === void 0 || offset < min - 1 || offset > (prior?.max ?? min) + 1) return false;
  const { Fa: geometry, e: scrollPending } = ctx.state;
  const end = geometry ? Math.max(0, geometry.content - geometry.length) : Infinity;
  return Math.abs(offset - scrollPending) > 1 && Math.abs(offset - Math.min(getCurrentTargetOffset(ctx, target), end)) > 1;
}
function onScroll(ctx, event, notify2 = true) {
  const state = ctx.state;
  const { eb: scrollProcessingEnabled } = state;
  if (scrollProcessingEnabled === false) {
    return;
  }
  if (event.nativeEvent?.contentSize?.height === 0 && event.nativeEvent.contentSize?.width === 0) {
    return;
  }
  const contentInset = event.nativeEvent?.contentInset;
  const insetChanged = !!contentInset && !areInsetsEqual(state.nativeContentInset, contentInset);
  if (insetChanged) {
    state.nativeContentInset = contentInset;
    if (state.props.anchoredEndSpaceOwner === "list") {
      maybeUpdateAnchoredEndSpace(ctx);
    }
  }
  const nativeOffset = event.nativeEvent.contentOffset[state.props.horizontal ? "x" : "y"];
  const newScroll = state.props.horizontal ? toLogicalHorizontalOffset(state, nativeOffset, event.nativeEvent.contentSize?.width) : nativeOffset;
  const isFinishedEndInitialScroll = state.p && state.R?.viewPosition === 1 && state.scroll > state.scrollLength;
  const shouldIgnoreNegativeInsetChange = insetChanged && newScroll < 0 && isFinishedEndInitialScroll;
  if (shouldIgnoreNegativeInsetChange) {
    return;
  }
  let nativeGeometryChanged = insetChanged;
  const nativeScreenReaderEnabled = isScreenReaderEnabled();
  {
    const axis = state.props.horizontal ? "width" : "height";
    const content = event.nativeEvent.contentSize?.[axis];
    const length = event.nativeEvent.layoutMeasurement?.[axis];
    if (content !== void 0 && length !== void 0) {
      const previousGeometry = state.Fa;
      if (!previousGeometry || content !== previousGeometry.content || length !== previousGeometry.length) {
        nativeGeometryChanged || (nativeGeometryChanged = !!previousGeometry);
        state.Fa = { content, length };
      }
      if (nativeScreenReaderEnabled) {
        const adjust = state.V.getAdjust();
        const previous = state.bb;
        const time = Date.now();
        const blocked = !!(state.scrollingTo || state.b || state.i || state.h || state.P?.size || hasActiveInitialScroll(state) || state.a.has("d" /* appScrollRearm */) || state.H || state.N || state.G !== void 0 || state.w || peek$(ctx, "c" /* scrollAdjustPending */) || state.O || insetChanged);
        const direction = previous ? Math.sign(newScroll - previous.scroll) : 0;
        const accepted = previous && !blocked && !previous.blocked && content === previous.content && length === previous.length && adjust === previous.adjust && Math.abs(newScroll - previous.scroll) > 1;
        if (accepted) {
          if (direction < 0) interruptUserScroll(ctx);
          if (previous.time === void 0 || time - previous.time > 250 || direction !== previous.direction) {
            state.props.onUserScroll?.();
          }
        }
        state.bb = {
          adjust,
          blocked,
          content,
          direction: accepted ? direction : previous?.direction ?? 0,
          length,
          scroll: newScroll,
          time: accepted ? time : previous?.time
        };
      }
    }
  }
  if (!nativeScreenReaderEnabled && state.bb) {
    state.bb = void 0;
  }
  if (!notify2 && !nativeGeometryChanged && state.scrollingTo && !state.scrollingTo.animated && newScroll === state.u && newScroll !== state.scroll)
    return;
  const target = state.scrollingTo ;
  const superseded = target && !target.animated && (target.j?.oa || !nativeGeometryChanged && !nativeScreenReaderEnabled && !state.H && isSupersededScroll(ctx, target, newScroll));
  const previousNativeScroll = state.u;
  if (superseded && !target.j) {
    target.rejectedNativeOffset = nativeOffset;
  } else {
    if (target?.endRetry) target.endRetry = void 0;
    state.u = newScroll;
    state.ab = Date.now();
    if (state.a.has("d" /* appScrollRearm */)) armAppScrollRearm(ctx);
    if (notify2) ctx.onStickyScroll?.(nativeOffset);
  }
  if (superseded) {
    const source = target.j;
    if (source?.origin && source.origin.offset !== newScroll) {
      const previousHeader = source.origin.stickyIndex;
      source.origin.offset = newScroll;
      state.k = void 0;
      state.C?.();
      const jump = source.jump;
      if (jump && (previousHeader !== jump.index || source.origin.stickyIndex !== jump.index)) {
        ctx.syncStickyOffset?.(nativeOffset);
      }
    }
    if (notify2) state.props.onScroll?.(event);
    return;
  }
  if (!state.props.hasExternalScroll && state.scrollingTo && !state.scrollingTo.animated && state.scrollingTo.offset >= newScroll) {
    const maxOffset = clampScrollOffset(ctx, newScroll, state.scrollingTo);
    if (newScroll !== maxOffset && Math.abs(newScroll - maxOffset) > 1) {
      if (state.scrollingTo.c || Math.abs(state.scroll - maxOffset) > 1) {
        scrollTo(ctx, {
          forceScroll: true,
          c: true,
          noScrollingTo: true,
          offset: maxOffset
        });
      }
      return;
    }
  }
  const didInteract = newScroll !== state.scroll && state.p && !state.scrollingTo && !state.O;
  state.e = newScroll;
  const preparation = state.scrollPreparation ;
  if (preparation?.landing !== void 0 && (newScroll - preparation.landing) * Math.sign(preparation.landing - preparation.source) >= -1) {
    preparation.release(false);
    state.k = void 0;
  }
  if (target?.j) {
    target.j = void 0;
    ctx.syncStickyOffset?.(nativeOffset);
  }
  state.Ab = { endBuffered: state.endBuffered, startBuffered: state.startBuffered };
  updateScroll(ctx, newScroll, insetChanged, {
    fromNativeScrollEvent: true,
    nativeGeometryChanged,
    previousNativeScroll
  });
  if (didInteract) recordViewabilityInteraction(ctx);
  state.Ab = void 0;
  trackInitialScrollNativeProgress(state, newScroll);
  clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, newScroll, nativeGeometryChanged);
  if (state.scrollingTo) {
    checkFinishedScroll(ctx);
  }
  const motion = target?.r;
  if (notify2 && motion?.from !== void 0 && state.scrollingTo === target && (state.props.onMomentumScrollBegin || state.props.onMomentumScrollEnd || state.props.onProgrammaticMomentumInternal) && (motion.event || Math.abs(newScroll - motion.from) > 0.5)) {
    const first = !motion.event;
    event.persist?.();
    motion.event = event;
    if (first) {
      state.props.onProgrammaticMomentumInternal?.("onMomentumScrollBegin", event.nativeEvent);
      state.props.onMomentumScrollBegin?.(event);
    }
  }
  if (notify2 && state.props.onScroll) {
    {
      state.props.onScroll(event);
    }
  }
}

// src/core/ScrollAdjustHandler.ts
function doesPlatformAdjustBreakScroll() {
  return PlatformAdjustBreaksScroll || Platform.OS === "macos";
}
var ScrollAdjustHandler = class {
  constructor(ctx) {
    this.Ra = 0;
    this.Da = 0;
    this.cb = 0;
    this.ctx = ctx;
  }
  requestAdjust(add) {
    const scrollingTo = this.ctx.state.scrollingTo;
    const shouldDeferAdjust = doesPlatformAdjustBreakScroll() && !!scrollingTo && !scrollingTo.c && (scrollingTo.animated || Platform.OS === "macos");
    if (shouldDeferAdjust) {
      this.Da += add;
      set$(this.ctx, "c" /* scrollAdjustPending */, this.Da);
    } else {
      this.Ra += add;
      set$(this.ctx, "i" /* scrollAdjust */, this.Ra);
    }
    if (this.ctx.state.scrollingTo) {
      checkFinishedScroll(this.ctx);
    }
  }
  getAdjust() {
    return this.Ra;
  }
  /** Pending adjust the active animation's destination did not already account for. */
  getUnsupersededPendingAdjust() {
    return this.Da - this.cb;
  }
  /** Keeps the pending adjust of a superseded animation out of its replacement's offset target. */
  supersedePendingAdjust() {
    this.cb = this.Da;
  }
  commitPendingAdjust(scrollTarget) {
    if (doesPlatformAdjustBreakScroll()) {
      const state = this.ctx.state;
      const pending = this.Da;
      const superseded = scrollTarget ? this.cb : 0;
      this.Da = 0;
      this.cb = 0;
      if (pending !== 0) {
        const targetScroll = scrollTarget?.index !== void 0 ? getCurrentTargetOffset(this.ctx, scrollTarget) : clampScrollOffset(this.ctx, state.scroll + pending - superseded, {
          $: !scrollTarget || scrollTarget.$
        });
        const adjustment = targetScroll - state.e;
        if (Math.abs(adjustment) > 0.1 || Math.abs(pending) > 0.1) {
          this.Ra += adjustment;
          state.scroll = targetScroll;
          state.k = void 0;
          set$(this.ctx, "i" /* scrollAdjust */, this.Ra);
        }
        set$(this.ctx, "c" /* scrollAdjustPending */, 0);
        calculateItemsInView(this.ctx);
      }
    }
  }
};

// src/core/scrollToEnd.ts
function scrollToEnd(ctx, options) {
  const index2 = getDataLength(ctx.state) - 1;
  if (index2 < 0) return false;
  scrollToIndex(ctx, {
    ...options,
    $: true,
    index: index2,
    o: true,
    viewPosition: 1
  });
  return true;
}

// src/core/userMomentum.ts
function armUserScrollSettle(ctx) {
  ctx.state.a.timeout(
    () => {
      const state = ctx.state;
      const quiet = state.N ? USER_MOMENTUM_STALL_TIMEOUT_MS : USER_MOMENTUM_WAIT_TIMEOUT_MS;
      if (Date.now() - (state.ab ?? 0) < quiet) armUserScrollSettle(ctx);
      else settleUserScroll(ctx);
    },
    USER_MOMENTUM_WAIT_TIMEOUT_MS,
    "j" /* endFollowRearm */
  );
}
function settleUserScroll(ctx) {
  const state = ctx.state;
  if (state.H) return;
  state.a.cancel("j" /* endFollowRearm */);
  state.N = false;
  syncScrollActive(ctx);
  const baseline = state.G;
  state.G = void 0;
  if (baseline === void 0) {
    rearmEndFollowIfSettled(ctx);
    return;
  }
  if (state.scrollingTo || state.b || state.a.has("d" /* appScrollRearm */)) return;
  const contentSize = getContentSize(ctx);
  const distance = Math.max(0, contentSize - state.scroll - state.scrollLength);
  const credit = Math.max(0, contentSize - baseline);
  set$(
    ctx,
    "isWithinMaintainScrollAtEndThreshold",
    distance - credit <= Math.max(EDGE_POSITION_EPSILON, (state.props.maintainScrollAtEndThreshold ?? 0) * state.scrollLength)
  );
  state.W = true;
  set$(ctx, "isFollowingEnd", false);
  rearmEndFollowIfSettled(ctx);
  if (peek$(ctx, "isFollowingEnd") && credit > 0 && distance > EDGE_POSITION_EPSILON) doMaintainScrollAtEnd(ctx);
}
function useWrapIfItem(fn) {
  return React16.useMemo(
    () => fn ? (arg1, arg2, arg3) => arg1 !== void 0 && arg2 !== void 0 ? fn(arg1, arg2, arg3) : void 0 : void 0,
    [fn]
  );
}
var useCombinedRef = (...refs) => {
  const callback = React16.useCallback((element) => {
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
  React16.useState(() => cb());
}
var StyleSheet = ReactNative.StyleSheet;
var nativeAnimated = ReactNative.Animated;
function useStickyScrollHandler(stickyHeaderIndices, horizontal, ctx, onScroll2, refScrollView, customScrollView = false, dataLength = getDataLength(ctx.state)) {
  const viewRef = React16.useRef(null);
  const attachmentRef = React16.useRef(void 0);
  const targetRef = React16.useRef(void 0);
  const generationRef = React16.useRef(0);
  const isNativeSticky = stickyHeaderIndices?.some((index2) => index2 >= 0 && index2 < dataLength);
  const detach = React16.useCallback(() => {
    generationRef.current++;
    attachmentRef.current?.detach();
    attachmentRef.current = void 0;
    targetRef.current = void 0;
  }, []);
  const driver = React16.useMemo(() => {
    const state = ctx.state;
    const { u: lastNativeScroll } = state;
    if (!isNativeSticky || lastNativeScroll === void 0) return ctx.animatedScrollY;
    return createAnimatedValue(
      horizontal ? toNativeHorizontalOffset(state, lastNativeScroll, state.Fa?.content) : lastNativeScroll
    );
  }, [ctx, horizontal, isNativeSticky]);
  const attachRef = useLatestRef((target) => {
    detach();
    const nativeTarget = isNativeSticky ? target ?? viewRef.current?.getScrollableNode() : void 0;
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
  const onRef = React16.useCallback(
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
  React16.useLayoutEffect(() => {
    ctx.animatedScrollY = driver;
    attachRef.current();
    return detach;
  });
  React16.useEffect(() => {
    if (!isNativeSticky) return;
    const { a: scheduledWork } = ctx.state;
    const value = ctx.animatedScrollY;
    let pendingOffset;
    ctx.onStickyScroll = (offset) => {
      pendingOffset = offset;
      const target = viewRef.current?.getScrollableNode();
      if (target != null && target !== targetRef.current) {
        attachRef.current(target);
        value.setValue(offset);
      }
    };
    const settle = (offset = pendingOffset) => {
      if (offset === void 0) return;
      pendingOffset = void 0;
      if (value.__onAnimatedValueUpdateReceived) value.__onAnimatedValueUpdateReceived(offset);
      else value.setValue(offset);
      set$(ctx, "e" /* stickySettle */, (peek$(ctx, "e" /* stickySettle */) ?? 0) + 1);
    };
    if (value.__onAnimatedValueUpdateReceived) ctx.syncStickyOffset = settle;
    const unlisten = listen$(ctx, "isScrollActive", (active) => {
      if (active) scheduledWork.cancel("z" /* stickySettle */);
      else scheduledWork.timeout(settle, USER_MOMENTUM_WAIT_TIMEOUT_MS, "z" /* stickySettle */);
    });
    return () => {
      ctx.syncStickyOffset = void 0;
      unlisten();
      scheduledWork.cancel("z" /* stickySettle */);
      ctx.onStickyScroll = void 0;
    };
  }, [attachRef, ctx, horizontal, isNativeSticky]);
  const scrollViewProps = React16.useMemo(() => {
    if (ReactNative.Platform.OS !== "android" || !isNativeSticky || customScrollView) return;
    const offset = driver;
    return { fadingEdgeLength: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 0] }) };
  }, [customScrollView, driver, isNativeSticky]);
  return { ...scrollViewProps, animatedScrollY: driver, onScroll: onScroll2, refScrollView: ref };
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
  for (const itemType in state.ya) {
    const averageSize = state.ya[itemType];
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
  const IMPERATIVE_SCROLL_SETTLE_MAX_WAIT_MS = 800;
  const IMPERATIVE_SCROLL_SETTLE_STABLE_FRAMES = 2;
  const isSettlingAfterDataChange = () => !!state.n || !!state.I || state.a.has("v" /* mvcpRecalculate */) || state.O !== void 0;
  const findItemIndex = (item) => {
    const data2 = state.indexedData;
    const items = data2.array;
    if (items && item !== void 0) return items.indexOf(item);
    const length = data2.getLength();
    for (let index2 = 0; index2 < length; index2++) {
      if (data2.getItem(index2) === item) return index2;
    }
    return -1;
  };
  const isScrollToIndexReady = (targetIndex, allowEmpty = false) => {
    const props = state.props;
    const dataLength = getDataLength(state);
    const anchorIndex = props.anchoredEndSpace?.anchorIndex;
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
  const runWhenReady = (request, run, isReady) => {
    if (state.b !== request) return;
    const waitForFling = request.stopAnimation && state.Aa !== void 0 && request.motionOrigin === void 0;
    if (!waitForFling && !isSettlingAfterDataChange() && (!isReady || isReady())) {
      dispatchScrollRequest(ctx, request, run);
      return;
    }
    const startedAt = Date.now();
    const queued = waitForFling && !state.N;
    let stableFrames = 0;
    const check = () => {
      if (state.b !== request) {
        return;
      }
      stableFrames = isSettlingAfterDataChange() || isReady && !isReady() ? 0 : stableFrames + 1;
      const elapsed = Date.now() - startedAt;
      const moving = waitForFling && (state.N || queued && elapsed < USER_MOMENTUM_WAIT_TIMEOUT_MS);
      if (!moving && stableFrames >= IMPERATIVE_SCROLL_SETTLE_STABLE_FRAMES || elapsed >= IMPERATIVE_SCROLL_SETTLE_MAX_WAIT_MS) {
        dispatchScrollRequest(ctx, request, run);
        return;
      }
      if (state.b === request) state.a.frame(check, "m" /* imperativeScrollReady */);
    };
    if (state.b === request) state.a.frame(check, "m" /* imperativeScrollReady */);
  };
  const runScrollWithPromise = (run, isReady, toEnd = false) => new Promise((resolve) => {
    if (state.isUnmounted) return resolve();
    const request = startScrollRequest(ctx, resolve);
    if (request !== state.b) return;
    if (toEnd) {
      request.pendingEnd = () => {
        request.pendingEnd = void 0;
        runWhenReady(request, run, isReady);
      };
      state.W = false;
      if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
      scheduleImperativeScrollCommit?.();
    }
    supersedeInitialScroll(ctx);
    if (!toEnd) runWhenReady(request, run, isReady);
    else if (!scheduleImperativeScrollCommit) request.pendingEnd?.();
  });
  const scrollIndexIntoView = (options) => {
    const { index: index2, itemOffset, itemLength, viewportMargin, ...rest } = options;
    if (index2 < 0 || index2 >= getDataLength(state)) return "unreachable";
    const hasRegion = itemOffset !== void 0 || itemLength !== void 0;
    const observed = getObservedScrollOffset(ctx);
    const position2 = calculateOffsetForIndex(ctx, index2) + getStartOffsetAdjustment(ctx) + (itemOffset ?? 0);
    const size = hasRegion ? itemLength ?? 0 : (getLayoutSize(ctx, index2) ?? 0) - ctx.scrollAxisGap;
    const insetTop = getContentInsetTop(ctx);
    const viewportLength = state.scrollLength - insetTop - getContentInsetEnd(ctx);
    const viewportStart = observed + insetTop + (viewportMargin?.start ?? 0);
    const viewportEnd = observed + insetTop + viewportLength - (viewportMargin?.end ?? 0);
    if (!hasRegion && position2 <= viewportStart && position2 + size >= viewportEnd) return false;
    const above = position2 < viewportStart;
    const below = position2 + size > viewportEnd;
    if (above || below) {
      const alignStart = above || size > viewportEnd - viewportStart;
      scrollToIndex(ctx, {
        ...rest,
        index: index2,
        viewOffset: hasRegion ? (alignStart ? viewportMargin?.start ?? 0 : viewportLength - (viewportMargin?.end ?? 0) - size) - (itemOffset ?? 0) : alignStart ? viewportMargin?.start ?? 0 : -(viewportMargin?.end ?? 0),
        viewPosition: hasRegion || alignStart ? 0 : 1,
        viewPositionFallback: "start"
      });
      return true;
    }
    return false;
  };
  const navigateToItem = ({ item, ...props }, intoView) => runScrollWithPromise(() => {
    const index2 = findItemIndex(item);
    if (index2 < 0) return "unreachable";
    const target = { ...props, index: index2, key: state.props.keyExtractor ? getId(state, index2) : void 0 };
    if (intoView) return scrollIndexIntoView(target);
    scrollToIndex(ctx, target);
    return true;
  });
  const refScroller = state.q;
  const clearCaches = (options) => {
    const mode2 = options?.mode ?? "sizes";
    const retainedEstimate = mode2 === "sizes" ? state.layout?.getEstimatedSize() : void 0;
    if (mode2 === "sizes" && state.v && !peek$(ctx, "isFollowingEnd") && !state.scrollingTo && !state.b?.waiting) {
      const viewportStart = state.scroll - getStartOffsetAdjustment(ctx);
      const index2 = findVisibleItemIndex(ctx, viewportStart, viewportStart + state.scrollLength);
      const position2 = getLayoutOffset(ctx, index2);
      if (index2 !== void 0 && position2 !== void 0) {
        state.J = {
          key: getId(state, index2),
          offset: state.scroll - position2,
          sizeOnly: true
        };
      }
    }
    clearItemSizeEstimates(ctx);
    clearItemSizeHistory(state, mode2);
    clearLayoutStoreKnownSizes(ctx);
    state.k = void 0;
    if (mode2 === "full") {
      state.J = void 0;
      state.totalSize = 0;
      set$(ctx, "totalSize", 0);
      state.indexByKey.clear();
      state.d.length = 0;
    }
    if (retainedEstimate !== void 0 || state.props.getFixedItemSize !== void 0) {
      const store = rebuildLayoutStoreExact(ctx);
      if (retainedEstimate !== void 0) store?.setEstimatedSize(retainedEstimate);
      syncLayoutStoreState(ctx);
    }
    triggerMountedContainerLayouts(ctx);
    state.C?.({ doMVCP: mode2 === "sizes", forceFullItemPositions: true });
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
    anchorVisibleContent: ({ key: key2, hold = true } = {}) => {
      if (!state.p || state.X !== state.qb)
        return void 0;
      const observed = getObservedScrollOffset(ctx);
      const viewportStart = observed - getStartOffsetAdjustment(ctx);
      const index2 = key2 === void 0 ? findVisibleItemIndex(ctx, viewportStart, viewportStart + state.scrollLength) : findIndexForKey(state, key2);
      const position2 = getLayoutOffset(ctx, index2);
      if (index2 === void 0 || position2 === void 0) return void 0;
      const id = getId(state, index2);
      const offset = viewportStart - position2;
      if (hold && !(peek$(ctx, "isFollowingEnd") && peek$(ctx, "isAtEnd"))) {
        updateScroll(ctx, observed, true, { markHasScrolled: false });
        interruptMaintainScrollAtEnd(ctx);
        state.J = { key: id, offset: state.scroll - position2 };
      }
      return { key: String(id), offset };
    },
    cancelScroll: () => {
      armAppScrollRearm(ctx);
      cancelScroll(ctx);
    },
    clearCaches,
    flashScrollIndicators: () => refScroller.current.flashScrollIndicators(),
    getAnimatableRef: () => refScroller.current.getNativeScrollRef?.() ?? refScroller.current,
    getNativeScrollRef: () => refScroller.current,
    getScrollableNode: () => refScroller.current.getScrollableNode(),
    getScrollResponder: () => refScroller.current.getScrollResponder(),
    getState: () => {
      const contentLength = getContentSize(ctx);
      return {
        activeStickyIndex: peek$(ctx, "activeStickyIndex"),
        contentLength,
        data: state.indexedData.array ?? [],
        dataKey: state.props.dataKey,
        distanceFromEnd: Math.max(0, contentLength - getObservedScrollOffset(ctx) - state.scrollLength),
        elementAtIndex: (index2) => ctx.viewRefs.get(findContainerId(ctx, getId(state, index2)))?.current,
        end: state.S,
        endBuffered: state.endBuffered,
        getAverageItemSizes: () => getAverageItemSizes(state),
        indexByKey: (key2) => state.indexByKey.get(key2),
        isAtEnd: peek$(ctx, "isAtEnd"),
        isAtStart: peek$(ctx, "isAtStart"),
        isEndReached: state.isEndReached,
        isFollowingEnd: !!peek$(ctx, "isFollowingEnd"),
        isNearEnd: peek$(ctx, "isNearEnd"),
        isNearStart: peek$(ctx, "isNearStart"),
        isStartReached: state.isStartReached,
        isWithinMaintainScrollAtEndThreshold: peek$(ctx, "isWithinMaintainScrollAtEndThreshold"),
        listen: (signalName, cb) => listen$(ctx, signalName, cb),
        listenToPosition: (key2, cb) => listenPosition$(ctx, key2, cb),
        positionAtIndex: (index2) => getLayoutOffset(ctx, index2),
        positionByKey: (key2) => {
          const index2 = state.indexByKey.get(key2);
          return getLayoutOffset(ctx, index2);
        },
        scroll: state.scroll,
        scrollLength: state.scrollLength,
        scrollVelocity: getScrollVelocity(state),
        sizeAtIndex: (index2) => state.l.get(getId(state, index2)),
        sizes: state.l,
        start: state.E,
        startBuffered: state.startBuffered
      };
    },
    recordInteraction: () => recordViewabilityInteraction(ctx),
    reportContentInset,
    reportContentInsetForScrollInternal: (inset) => reportContentInset(inset, false),
    reportViewabilityInsetEndInternal: (inset) => {
      const next = Number.isFinite(inset) ? Math.max(0, inset) : 0;
      if (next === (state.lb ?? 0)) {
        return;
      }
      state.lb = next;
      if (isScreenReaderEnabled()) armAppScrollRearm(ctx);
      if (state._ && state.E != null && state.S != null) {
        updateViewableItems(
          ctx,
          state._,
          state.scrollLength,
          state.E,
          state.S,
          state.startBuffered,
          state.endBuffered
        );
      }
    },
    scrollIndexIntoView: (options) => runScrollWithPromise(() => scrollIndexIntoView(options)),
    scrollItemIntoView: (options) => navigateToItem(options, true),
    scrollToEnd: (options) => runScrollWithPromise(
      () => scrollToEnd(ctx, options) || "unreachable",
      () => isScrollToIndexReady(getDataLength(state) - 1, true),
      true
    ),
    scrollToIndex: (params) => runScrollWithPromise(
      () => {
        if (getDataLength(state) === 0) return "unreachable";
        scrollToIndex(ctx, params);
        return true;
      },
      params.index >= 0 ? () => isScrollToIndexReady(params.index) : void 0
    ),
    scrollToItem: (options) => navigateToItem(options, false),
    scrollToKey: ({ key: key2, ...params }) => {
      let scanned;
      let epoch;
      let version;
      let length;
      let cachedIndex;
      const lookup = () => {
        const data2 = state.indexedData;
        const revision = state.props.dataSource?.getRevision() ?? state.props.dataVersion;
        if (data2 !== scanned || epoch !== state.g || version !== revision || length !== data2.getLength() || cachedIndex === void 0 && data2.source && state.indexByKey.has(key2)) {
          scanned = data2;
          epoch = state.g;
          version = revision;
          length = data2.getLength();
          cachedIndex = findIndexForKey(state, key2);
        }
        return cachedIndex;
      };
      return runScrollWithPromise(
        () => {
          const index2 = lookup();
          if (index2 === void 0) return "unreachable";
          scrollToIndex(ctx, { ...params, index: index2, key: getId(state, index2) });
          return true;
        },
        () => {
          const index2 = lookup();
          return index2 !== void 0 && isScrollToIndexReady(index2);
        }
      );
    },
    scrollToOffset: (params) => runScrollWithPromise(() => {
      const originDistance = getDistanceFromStart(ctx, getObservedScrollOffset(ctx));
      const threshold = state.props.onStartReachedThreshold * state.scrollLength;
      scrollTo(ctx, {
        ...params,
        canSeekToStartEdge: !params.animated && getDistanceFromStart(ctx, params.offset) <= EDGE_POSITION_EPSILON && originDistance > EDGE_POSITION_EPSILON && isOutsideThresholdHysteresis(originDistance, false, threshold),
        $: true
      });
      return true;
    }),
    setItemSize: (itemKey, size) => {
      updateItemSizes(ctx, { itemKey, size });
    },
    setScrollProcessingEnabled: (enabled2) => {
      state.eb = enabled2;
    },
    setVisibleContentAnchorOffset: (value) => {
      const val = isFunction(value) ? value(peek$(ctx, "d" /* scrollAdjustUserOffset */) || 0) : value;
      set$(ctx, "d" /* scrollAdjustUserOffset */, val);
    }
  };
}

// src/utils/getAlwaysRenderIndices.ts
var toCount = (value = 0) => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
function getAlwaysRenderIndices(config, data2, anchorIndex = -1) {
  if (!config && anchorIndex < 0) return [];
  const length = data2.getLength();
  if (!length) return [];
  const result = /* @__PURE__ */ new Set();
  const top = Math.min(length, toCount(config?.top));
  const bottom = length - toCount(config?.bottom);
  const tail = anchorIndex >= 0 ? Math.min(bottom, Math.floor(anchorIndex)) : bottom;
  for (let i = 0; i < top; i++) result.add(i);
  for (let i = Math.max(top, tail); i < length; i++) result.add(i);
  if (config?.indices) {
    for (const index2 of config.indices) {
      if (Number.isFinite(index2) && index2 >= 0 && index2 < length) result.add(Math.floor(index2));
    }
  }
  if (config?.keys?.length) {
    const keys = new Set(config.keys);
    if (data2.source?.getIndex) {
      for (const key2 of keys) {
        const index2 = data2.getIndex(key2, length);
        if (index2 !== void 0) result.add(index2);
      }
    } else {
      for (let i = 0; i < length && keys.size; i++) {
        const key2 = data2.getKey(i);
        if (keys.has(key2)) {
          result.add(i);
          keys.delete(key2);
        }
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

// src/utils/getRenderedItem.ts
function getRenderedItem(ctx, key2, containerId, onReadIndex) {
  const state = ctx.state;
  if (!state) {
    return null;
  }
  if (!state.props.dataSource && !state.props.data) {
    throw new TypeError("LegendList data is unavailable");
  }
  const { indexByKey, props } = state;
  const { getItemType, renderItem } = props;
  const metadata = state.T[containerId]?.item;
  const assigned = metadata && (metadata.dataSource || metadata.g !== state.g) ? metadata : void 0;
  const { data: data2, dataSource } = assigned ?? props;
  const index2 = metadata?.itemIndex ?? indexByKey.get(key2);
  if (index2 === void 0 || dataSource && (!assigned || indexByKey.get(key2) !== index2)) return null;
  let renderedItem = null;
  const extraData = peek$(ctx, "f" /* extraData */);
  const item = assigned ? assigned.itemData : getDataItem(state, index2);
  const shouldRender = !!dataSource || !isNullOrUndefined(item);
  if (renderItem && shouldRender) {
    const type = assigned ? assigned.itemType ?? "" : item !== void 0 && getItemType ? getItemType(item, index2) ?? "" : "";
    let isRendering = true;
    const sharedItemProps = {
      extraData,
      // Reads after render, such as in event handlers, see the item's current index.
      get index() {
        onReadIndex?.();
        return isRendering ? index2 : state.indexByKey.get(key2) ?? index2;
      },
      item,
      type
    };
    const itemProps = Object.assign(sharedItemProps, dataSource ? { dataSource } : { data: data2 });
    renderedItem = renderItem(itemProps);
    isRendering = false;
    return { index: index2, item, renderedItem, type };
  }
  return { index: index2, item, renderedItem };
}

// src/utils/normalizeMaintainScrollAtEnd.ts
function normalizeMaintainScrollAtEnd(value) {
  if (!value) {
    return void 0;
  }
  const options = value === true ? void 0 : value;
  const on = options?.on;
  const hasExplicitOn = !!options && "on" in options;
  return {
    animated: options?.animated ?? false,
    onDataChange: hasExplicitOn ? on?.dataChange || (on?.dataAppend ? "append" : false) : true,
    onFooterLayout: hasExplicitOn ? on?.footerLayout ?? false : true,
    onItemLayout: hasExplicitOn ? on?.itemLayout ?? false : true,
    onLayout: hasExplicitOn ? on?.layout ?? false : true
  };
}

// src/utils/normalizeMaintainVisibleContentPosition.ts
function normalizeMaintainVisibleContentPosition(value) {
  if (value === true) {
    return { data: true, size: true };
  }
  if (value && typeof value === "object") {
    return {
      autoscrollToTopThreshold: value.autoscrollToTopThreshold,
      data: value.data ?? false,
      shouldRestorePosition: value.shouldRestorePosition,
      size: value.size ?? true
    };
  }
  if (value === false) {
    return { data: false, size: false };
  }
  return { data: false, size: true };
}
function useThrottledOnScroll(onScroll2, interval) {
  const lastCallTime = React16.useRef(0);
  const pending = React16.useRef(void 0);
  const enabled2 = !!onScroll2 && !!interval;
  React16.useLayoutEffect(() => {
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
    if (remaining > 0 && previous?.interval === interval) {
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
var LegendList = /* @__PURE__ */ typedMemo(
  // biome-ignore lint/nursery/noShadow: const function name shadowing is intentional
  /* @__PURE__ */ typedForwardRef(function LegendList2(props, forwardedRef) {
    const { children, data: dataProp, dataSource, renderItem: renderItemProp, ...restProps } = props;
    const isChildrenMode = children !== void 0 && dataProp === void 0 && dataSource === void 0;
    const processedProps = isChildrenMode ? {
      ...restProps,
      childrenMode: true,
      data: (isArray(children) ? children : React16__namespace.Children.toArray(children)).flat(1),
      dataSource: void 0,
      renderItem: ({ item }) => item
    } : {
      ...restProps,
      data: dataProp || [],
      dataSource,
      renderItem: renderItemProp
    };
    return /* @__PURE__ */ React16__namespace.createElement(StateProvider, null, /* @__PURE__ */ React16__namespace.createElement(LegendListInner, { ...processedProps, ref: forwardedRef }));
  })
);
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
var LegendListInner = /* @__PURE__ */ typedForwardRef(function LegendListInner2(props, forwardedRef) {
  React16.useEffect(subscribeScreenReader, []);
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
    dataVersion: dataVersion2,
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
  let numColumnsProp = numColumnsPropRaw ?? 1;
  if (!Number.isInteger(numColumnsProp) || numColumnsProp < 1) {
    devChecks?.invalidColumns(numColumnsProp);
    numColumnsProp = 1;
  }
  const estimatedItemSize = normalizeLayoutSize(estimatedItemSizeProp, 100);
  const keyExtractor = React16.useMemo(
    () => dataSource ? (_item, index2) => dataSource.getKey(index2) : keyExtractorProp ?? ((_item, index2) => index2.toString()),
    [dataSource, keyExtractorProp]
  );
  const wrappedKeyExtractor = useWrapIfItem(keyExtractor);
  const ctx = useStateContext();
  const indexedData = resolveIndexedData(ctx.state?.indexedData, dataProp, dataSource, wrappedKeyExtractor);
  const dataLength = indexedData.getLength();
  const dataSourceRevision = dataSource?.getRevision();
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
  const anchoredEndSpaceOwner = anchoredEndSpaceOwnerInternal ?? "list";
  const contentContainerStyleBase = StyleSheet.flatten(contentContainerStyleProp);
  const useAlignItemsAtEndPadding = alignItemsAtEnd && !horizontal && contentContainerStyleBase?.minHeight == null && dataLength > 0;
  const shouldFlexGrow = alignItemsAtEnd && !useAlignItemsAtEndPadding && (horizontal ? contentContainerStyleBase?.minWidth == null : contentContainerStyleBase?.minHeight == null);
  const contentContainerMinSizeStyle = horizontal ? contentContainerStyleBase?.minWidth : contentContainerStyleBase?.minHeight;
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
  const initialInsetTop = Platform.OS === "ios" && !horizontal ? Math.max(0, contentInset?.top ?? 0) : 0;
  const usesBootstrapInitialScroll = initialScrollAtEnd || hasInitialScrollIndex;
  let initialScrollProp;
  if (initialScrollAtEnd) {
    initialScrollProp = {
      index: Math.max(0, dataLength - 1),
      kind: "end",
      sa: true,
      viewOffset: getEndAlignedViewOffset(stylePaddingEndState),
      viewPosition: 1
    };
  } else if (hasInitialScrollIndex) {
    const numeric = typeof initialScrollIndexProp === "number";
    const viewPosition = numeric ? !hasInitialScrollOffset && dataLength > 1 && initialScrollIndexProp >= dataLength - 1 ? 1 : void 0 : initialScrollIndexProp.viewPosition ?? 0;
    const viewPositionFallback = numeric ? void 0 : initialScrollIndexProp.viewPositionFallback;
    const viewOffset = numeric ? initialScrollOffsetProp : initialScrollIndexProp.viewOffset;
    const alignEnd = viewPosition === 1 && viewPositionFallback === void 0;
    initialScrollProp = {
      index: numeric ? initialScrollIndexProp : initialScrollIndexProp.index ?? 0,
      kind: "index",
      sa: alignEnd && viewOffset === void 0 ? true : void 0,
      viewOffset: viewOffset ?? (alignEnd ? getEndAlignedViewOffset(stylePaddingEndState) : 0),
      viewPosition,
      viewPositionFallback
    };
  } else if (hasInitialScrollOffset || shouldInitializeHorizontalRTL || initialInsetTop > 0) {
    initialScrollProp = {
      contentOffset: initialScrollOffsetProp ?? -initialInsetTop,
      index: 0,
      kind: "offset",
      viewOffset: 0
    };
  }
  const [, scheduleCommit] = React16__namespace.useReducer((value) => value + 1, 0);
  const columnStyle = columnWrapperStyle || createColumnWrapperStyle(contentContainerStyle);
  const scrollAxisGap = horizontal ? columnStyle?.columnGap ?? columnStyle?.gap : columnStyle?.rowGap ?? columnStyle?.gap;
  const nextScrollAxisGap = typeof scrollAxisGap === "number" && Number.isFinite(scrollAxisGap) ? scrollAxisGap : 0;
  const refScroller = React16.useRef(null);
  const combinedRef = useCombinedRef(refScroller, refScrollView);
  const stickyHeaderIndices = stickyHeaderIndicesProp;
  const contentInsetEndAdjustmentResolved = void 0;
  const alwaysRenderIndices = React16.useMemo(() => {
    const indices = getAlwaysRenderIndices(alwaysRender, indexedData, anchoredEndSpace?.anchorIndex);
    return { key: indices.join(","), set: new Set(indices) };
  }, [
    anchoredEndSpace?.anchorIndex,
    alwaysRender?.top,
    alwaysRender?.bottom,
    alwaysRender?.indices?.join(","),
    alwaysRender?.keys && JSON.stringify(alwaysRender.keys.slice().sort()),
    indexedData,
    dataLength,
    dataSourceRevision,
    dataKey,
    dataVersion2
  ]);
  const scrollElementResolved = void 0;
  const useWindowScrollResolved = false;
  const hasExternalScroll = scrollElementResolved !== void 0;
  const sizeCacheOwnerRef = React16.useRef(void 0);
  const sizeCacheOwner = dataSource || props.ItemSeparatorComponent ? void 0 : keyExtractorProp ?? dataProp;
  if (!ctx.state) {
    const initialScrollLength = (estimatedListSize ?? (!showImmediately ? { height: 0, width: 0 } : getWindowSize()))[horizontal ? "width" : "height"];
    const hasEstimatedInitialLayout = showImmediately && Number.isFinite(initialScrollLength) && initialScrollLength > 0;
    ctx.values.set("adaptiveRender", experimental_adaptiveRender?.initialMode ?? "normal");
    ctx.state = {
      ya: {},
      rb: dataLength,
      M: /* @__PURE__ */ new Map(),
      T: [],
      contentInsetOverride: void 0,
      g: 0,
      Ma: false,
      kb: false,
      I: false,
      n: false,
      vb: false,
      endBuffered: -1,
      S: -1,
      Wa: void 0,
      va: -1,
      X: 0,
      qb: 0,
      Z: hasEstimatedInitialLayout,
      nb: dataLength > 0,
      d: [],
      na: [],
      indexByKey: /* @__PURE__ */ new Map(),
      indexedData,
      initialScroll: initialScrollProp,
      isEndReached: null,
      pa: true,
      isStartReached: null,
      ea: void 0,
      $a: 0,
      Bb: Date.now(),
      nativeContentInset: void 0,
      ga: void 0,
      w: void 0,
      props: {},
      q: refScroller,
      a: new ScheduledWork(),
      scroll: 0,
      V: new ScrollAdjustHandler(ctx),
      k: void 0,
      Ba: [],
      scrollLength: showImmediately && !hasEstimatedInitialLayout ? 0 : initialScrollLength,
      e: 0,
      eb: true,
      jb: 0,
      sizes: /* @__PURE__ */ new Map(),
      l: /* @__PURE__ */ new Map(),
      startBuffered: -1,
      E: -1,
      Va: void 0,
      ob: /* @__PURE__ */ new Set(),
      totalSize: 0,
      _: void 0
    };
    const internalState = ctx.state;
    ctx.doMaintainScrollAtEnd = () => doMaintainScrollAtEnd(ctx);
    ctx.interruptUserScroll = () => interruptUserScroll(ctx);
    ctx.scrollTo = (params) => scrollTo(ctx, params);
    ctx.scrollToEnd = (options) => scrollToEnd(ctx, options);
    internalState.C = (params) => calculateItemsInView(ctx, params);
    internalState.tb = () => updateScroll(ctx, internalState.scroll, true);
    set$(ctx, "g" /* maintainVisibleContentPosition */, maintainVisibleContentPositionConfig);
    if (estimatedHeaderSize !== void 0) {
      set$(ctx, "headerSize", estimatedHeaderSize);
    }
  }
  const state = ctx.state;
  const [canRender, setCanRender] = React16__namespace.useState(!!state.Z);
  const isFirstLocal = state.pa;
  const wrappedGetFixedItemSize = useWrapIfItem(getFixedItemSize);
  const wrappedGetItemType = useWrapIfItem(getItemType);
  const throttleScrollFn = useThrottledOnScroll(onScrollProp, scrollEventThrottle ?? 0);
  const nextProps = {
    adaptiveRender: experimental_adaptiveRender,
    alignItemsAtEnd,
    alignItemsAtEndPaddingEnabled: useAlignItemsAtEndPadding,
    alwaysRenderIndicesSet: React16.useMemo(() => alwaysRenderIndices.set, [alwaysRenderIndices.key]),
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
    dataVersion: dataVersion2,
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
    showImmediately,
    snapToIndices,
    stickyHeaderIndicesArr: stickyHeaderIndices ?? [],
    stickyHeaderIndicesSet: React16.useMemo(() => new Set(stickyHeaderIndices ?? []), [stickyHeaderIndices?.join(",")]),
    stylePaddingBottom: stylePaddingBottomState,
    stylePaddingLeft: stylePaddingLeftState,
    stylePaddingRight: stylePaddingRightState,
    stylePaddingTop: stylePaddingTopState,
    useWindowScroll: useWindowScrollResolved,
    viewabilityConfig
  };
  let previousInputs;
  let refreshFixedSizes = false;
  let refreshGeometry = false;
  const startsFreshData = !isFirstLocal && dataLength > 0 && (state.rb === 0 || state.props.dataKey !== dataKey);
  const preparesFreshArray = startsFreshData && !dataSource;
  const freshDataTransitionEpoch = state.X + (startsFreshData && state.nb ? 1 : 0);
  const commitInputs = () => {
    const previous = state.props;
    if (previous === nextProps) return;
    const sourceChanged = previous.dataSource !== dataSource;
    if (sourceChanged) {
      invalidateContainerMeasurements(state);
      resetViewabilityTimers(ctx);
      finishDataChange(state);
      state.L = void 0;
      state.Ca = void 0;
    }
    const axisChanged = !isFirstLocal && (previous.horizontal !== !!horizontal || ctx.scrollAxisGap !== nextScrollAxisGap);
    const keysChanged = previous.hasReliableKeyExtractor !== nextProps.hasReliableKeyExtractor || !dataSource && !!keyExtractorProp && previous.keyExtractor !== wrappedKeyExtractor;
    const dataChanged = previous.dataKey !== dataKey || sourceChanged || !!state.L || previous.dataVersion !== dataVersion2 || previous.data !== dataProp && checkStructuralDataChange(state, dataProp, previous.data);
    if (devChecks && keysChanged && !dataChanged && previous.hasReliableKeyExtractor)
      devChecks.changedKeyExtractor();
    if (dataChanged) {
      if (!initialScrollAtEnd && state.p && state.R?.viewPosition === 1 && state.rb > 0) {
        clearPreservedInitialScrollTarget(state);
      }
      state.g++;
      state.Ma = keysChanged;
      state.kb = true;
      state.ba = dataSource ? void 0 : previous.data;
      if (!isFirstLocal && !nextProps.hasReliableKeyExtractor) {
        state.sizes.clear();
        if (!props.childrenMode) devChecks?.missingKeyExtractor();
      }
    }
    if (previous.data !== dataProp || previous.getItemType !== wrappedGetItemType || previous.itemsAreEqual !== itemsAreEqual || previous.keyExtractor !== wrappedKeyExtractor) {
      state.pb = void 0;
    }
    state.I = numColumnsProp !== previous.numColumns || axisChanged;
    state.n = dataChanged;
    state.U = state.L;
    state.L = void 0;
    state.X = freshDataTransitionEpoch;
    state.rb = dataLength;
    previousInputs = previous;
    const extraChanged = !Object.is(peek$(ctx, "f" /* extraData */), extraData);
    const fixed = !!nextProps.getFixedItemSize;
    refreshFixedSizes = !isFirstLocal && !preparesFreshArray && (fixed !== !!previous.getFixedItemSize || fixed && extraChanged);
    refreshGeometry = !isFirstLocal && !preparesFreshArray && numColumnsProp > 1 && (!!previous.overrideItemLayout !== !!overrideItemLayout || !!overrideItemLayout && extraChanged);
    state.props = nextProps;
    state.indexedData = indexedData;
    ctx.scrollAxisGap = nextScrollAxisGap;
    ctx.columnWrapperStyle = columnStyle;
    sizeCacheOwnerRef.current = sizeCacheOwner;
    set$(ctx, "f" /* extraData */, extraData);
    if (!isFirstLocal && !dataChanged && !state.I && !refreshGeometry && !refreshFixedSizes) {
      if (previous.hasReliableKeyExtractor !== nextProps.hasReliableKeyExtractor) {
        rebuildLayoutStoreExact(ctx);
        syncLayoutStoreState(ctx);
      } else if (previous.estimatedItemSize !== estimatedItemSize) {
        refreshGeometry = commitEstimateChange(ctx);
      }
    } else if (isFirstLocal || !state.scrollLength || !state.layout) {
      syncLayoutStoreStructure(ctx);
    }
    if (previous.adaptiveRender && !experimental_adaptiveRender) resetAdaptiveRender(ctx);
    if (previous.hideItemsUntilMeasured && !experimental_hideItemsUntilMeasured) resetContainerLayoutReady(ctx);
  };
  const memoizedLastItemKeys = React16.useMemo(() => {
    if (!dataLength) return [];
    return Array.from(
      { length: Math.min(numColumnsProp, dataLength) },
      (_, i) => indexedData.getKey(dataLength - 1 - i)
    );
  }, [dataLength, dataProp, dataKey, dataSource, dataSourceRevision, dataVersion2, numColumnsProp]);
  if (isFirstLocal) {
    commitInputs();
    publishViewport(ctx, memoizedLastItemKeys);
    resetLayoutCachesForDataChange(state);
    restoreItemSizeEstimates(ctx, estimatedListSize?.[horizontal ? "height" : "width"], sizeCacheOwnerRef.current);
    if (state.sizes.size || state.initialScroll && state.initialScroll.kind !== "offset" || snapToIndices?.length) {
      rebuildLayoutStoreExact(ctx);
    }
    syncLayoutStoreState(ctx);
  }
  const [initialContentOffset] = React16__namespace.useState(() => {
    const initialScroll = state.initialScroll;
    if (!initialScroll) {
      return void 0;
    }
    const resolvedOffset = initialScroll.contentOffset ?? resolveInitialScrollOffset(ctx, initialScroll);
    return usesBootstrapInitialScroll && initialScroll.kind !== "offset" && false ? void 0 : resolvedOffset;
  });
  React16.useLayoutEffect(() => {
    state.isUnmounted = false;
    if (state.G !== void 0 || state.N) armUserScrollSettle(ctx);
    return () => {
      saveItemSizeEstimates(ctx, sizeCacheOwnerRef.current);
      state.isUnmounted = true;
      state.i = void 0;
      state.h = false;
      cancelImperativeScroll(state);
      syncScrollActive(ctx);
      resetViewabilityTimers(ctx);
      state.a.dispose();
    };
  }, [ctx, state]);
  React16.useLayoutEffect(() => {
    initializeInitialScrollOnMount(ctx, {
      alwaysDispatchInitialScroll: shouldInitializeHorizontalRTL,
      hasFooterComponent: !!ListFooterComponent,
      initialContentOffset
    });
  }, []);
  devChecks?.useDevChecks(ctx, props);
  React16.useLayoutEffect(() => {
    const didDataChange = !!state.n;
    const didStartFreshData = state.qb !== freshDataTransitionEpoch;
    state.qb = freshDataTransitionEpoch;
    if (didStartFreshData) {
      resetInitialRenderState(ctx, {
        resetInitialScroll: !!initialScrollProp,
        resetLayout: true
      });
    }
    if (didDataChange) {
      restoreItemSizeEstimates(
        ctx,
        state.ea?.[horizontal ? "height" : "width"] ?? estimatedListSize?.[horizontal ? "height" : "width"],
        sizeCacheOwnerRef.current
      );
    }
    handleInitialScrollDataChange(ctx, {
      dataLength,
      n: didDataChange,
      didStartFreshData,
      initialScrollAtEnd,
      latestInitialScroll: initialScrollProp,
      stylePaddingEnd: stylePaddingEndState,
      useBootstrapInitialScroll: usesBootstrapInitialScroll
    });
  }, [
    dataLength,
    dataKey,
    dataProp,
    dataSource,
    dataSourceRevision,
    state.L,
    dataVersion2,
    freshDataTransitionEpoch,
    initialScrollAtEnd,
    stylePaddingEndState,
    usesBootstrapInitialScroll
  ]);
  const onLayoutFooter = React16.useCallback(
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
  const onLayoutChange = React16.useCallback(
    (layout, fromLayoutEffect) => {
      if (shouldIgnoreTransientMacOSScrollMeasurement({ horizontal, layout, usesBootstrapInitialScroll })) {
        return;
      }
      const previousScrollLength = state.scrollLength;
      const previousOtherAxisSize = state.otherAxisSize;
      const hadEstimatedInitialLayout = state.Z;
      handleLayout(ctx, layout, setCanRender);
      maybeUpdateAnchoredEndSpace(ctx);
      const didLayoutAffectBootstrapTarget = previousScrollLength !== state.scrollLength || previousOtherAxisSize !== state.otherAxisSize;
      if (usesBootstrapInitialScroll && (hadEstimatedInitialLayout && !state.Z || !fromLayoutEffect && didLayoutAffectBootstrapTarget)) {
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
  React16.useLayoutEffect(() => {
    const previous = previousInputs;
    if (!previous) return;
    previousInputs = void 0;
    commitLayout(
      ctx,
      previous,
      memoizedLastItemKeys,
      refreshFixedSizes,
      refreshGeometry,
      !usesBootstrapInitialScroll && !hasInitialScrollOffset
    );
  });
  React16.useLayoutEffect(() => {
    if (!indexedData.source || dataSourceRevision === void 0) {
      return;
    }
    const receive = (batch, invalid) => {
      if (state.L?.batches === null) return;
      const reset = invalid ?? applyDataSourceMutationBatches(ctx, indexedData.source, [batch]);
      if (reset) {
        invalidateContainerMeasurements(state);
        resetViewabilityTimers(ctx);
        state.L = { batches: null };
        state.Ca = 0;
        if (state.layout) state.layout.Na = void 0;
        if (reset !== "the data source requested a reset") devChecks?.resetDataSource(!!invalid, reset);
      } else {
        if (!state.L) return;
        if (!state.layout) syncLayoutStoreStructure(ctx);
        if (state.Ca === void 0) syncLayoutStoreState(ctx);
      }
      scheduleCommit();
    };
    return observeDataSource(indexedData, receive, dataLength, dataSourceRevision);
  }, [dataSource]);
  React16.useEffect(() => {
    if (!onMetricsChange) {
      return;
    }
    let lastMetrics;
    const emitMetrics = () => {
      const metrics = {
        footerSize: peek$(ctx, "footerSize") || 0,
        headerSize: peek$(ctx, "headerSize") || 0
      };
      if (!lastMetrics || metrics.headerSize !== lastMetrics.headerSize || metrics.footerSize !== lastMetrics.footerSize) {
        lastMetrics = metrics;
        state.props.onMetricsChange?.(metrics);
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
  React16.useEffect(() => {
    const previous = state._;
    const wasActive = hasViewabilityConsumers(ctx);
    const pairs = setupViewability(
      { onViewableItemsChanged, viewabilityConfig, viewabilityConfigCallbackPairs },
      ctx
    );
    state._ = pairs;
    const active = hasViewabilityConsumers(ctx);
    if (wasActive && !active) clearViewability(ctx);
    const changed = previous && (previous.length !== pairs.length || pairs.some(
      (pair, index2) => !areViewabilityConfigsEqual(previous[index2].viewabilityConfig, pair.viewabilityConfig)
    ));
    if (active && (!previous || !wasActive) || changed && (active || onFirstVisibleItemChanged)) {
      requestViewabilityRecalculation(ctx);
    }
  }, [viewabilityConfig, viewabilityConfigCallbackPairs, onViewableItemsChanged]);
  useInit(() => {
    if (state.Z) {
      doInitialAllocateContainers(ctx);
    }
  });
  React16.useImperativeHandle(forwardedRef, () => createImperativeHandle(ctx, scheduleCommit), []);
  React16.useEffect(() => {
    return () => {
      state._ = void 0;
    };
  }, [state]);
  React16.useLayoutEffect(() => {
    state.b?.pendingEnd?.();
  });
  React16.useEffect(() => {
    {
      return;
    }
  }, [ctx, usesBootstrapInitialScroll]);
  const fns = React16.useMemo(
    () => ({
      getRenderedItem: (key2, containerId, onReadIndex) => getRenderedItem(ctx, key2, containerId, onReadIndex),
      onMomentumScrollBegin: (event) => {
        state.N = true;
        set$(ctx, "isScrollActive", true);
        armUserScrollSettle(ctx);
        state.props.onMomentumScrollBegin?.(event);
      },
      onMomentumScrollEnd: (event) => {
        onScroll(ctx, event, false);
        settleUserScroll(ctx);
        checkFinishedScrollFallback(ctx);
        state.props.onMomentumScrollEnd?.(event);
      },
      onScroll: (event) => onScroll(ctx, event),
      onScrollBeginDrag: (event) => {
        state.N = false;
        state.G = void 0;
        state.a.cancel("j" /* endFollowRearm */);
        state.H = true;
        if (state.R) clearInitialScrollAnchor(state);
        recordViewabilityInteraction(ctx);
        interruptUserScroll(ctx);
        state.props.onUserScroll?.();
        prepareReachedEdgeForNextUserScroll(ctx);
        state.props.onScrollBeginDrag?.(event);
      },
      onScrollEnd: () => prepareReachedEdgeForNextUserScroll(ctx),
      onScrollEndDrag: (event) => {
        onScroll(ctx, event, false);
        state.H = false;
        syncScrollActive(ctx);
        state.G = getContentSize(ctx);
        armUserScrollSettle(ctx);
        state.props.onScrollEndDrag?.(event);
      }
    }),
    []
  );
  const { animatedScrollY, ...scrollHandler } = useStickyScrollHandler(
    stickyHeaderIndices,
    horizontal,
    ctx,
    fns.onScroll,
    combinedRef,
    !!renderScrollComponent && !nativeAnimatedScrollViewInternal,
    dataLength
  );
  const adapter = !horizontal && numColumnsProp === 1 ? synchronous : void 0;
  const Controller = React16.useMemo(() => adapter?.getController(), [adapter]);
  const containerStyle = React16.useMemo(
    () => ({
      anchoredEndSpace: !!anchoredEndSpace,
      animatedScrollY,
      columnWrapperStyle: columnStyle,
      contentContainerAlignItems: contentContainerStyle.alignItems,
      contentExtentComponentInternal,
      horizontal: !!horizontal,
      positionComponentInternal,
      rtl,
      showImmediately: nextProps.showImmediately,
      stickyHeaderIndicesSet: nextProps.stickyHeaderIndicesSet,
      synchronous: !!Controller
    }),
    [
      !!anchoredEndSpace,
      animatedScrollY,
      !!columnStyle,
      columnStyle?.rowGap,
      columnStyle?.columnGap,
      columnStyle?.gap,
      contentContainerStyle.alignItems,
      contentExtentComponentInternal,
      horizontal,
      positionComponentInternal,
      rtl,
      nextProps.showImmediately,
      nextProps.stickyHeaderIndicesSet,
      !!Controller
    ]
  );
  const refreshControlElement = refreshControl;
  return /* @__PURE__ */ React16__namespace.createElement(ContainerStyleContext.Provider, { value: containerStyle }, /* @__PURE__ */ React16__namespace.createElement(CommitListInputs, { commit: commitInputs }), /* @__PURE__ */ React16__namespace.createElement(
    ListComponent,
    {
      ...scrollHandler,
      ...restProps,
      ...Controller && adapter?.getScrollViewNativeID ? { nativeID: adapter.getScrollViewNativeID(restProps.nativeID) } : void 0,
      alignItemsAtEnd,
      autoscrollToTopThreshold: typeof maintainVisibleContentPositionProp === "object" ? maintainVisibleContentPositionProp?.autoscrollToTopThreshold : void 0,
      canRender,
      contentContainerStyle,
      contentInset,
      flowColumns: !horizontal && numColumnsProp > 1 && !getFixedItemSize && !overrideItemLayout && !positionComponentInternal && !stickyHeaderIndices?.length ? numColumnsProp : void 0,
      X: freshDataTransitionEpoch,
      getRenderedItem: fns.getRenderedItem,
      horizontal,
      initialContentOffset,
      ListEmptyComponent: dataLength === 0 ? ListEmptyComponent : void 0,
      ListFooterComponent,
      ListFooterComponentStyle,
      ListHeaderComponent,
      listProps: nextProps,
      onInternalScrollBeginDrag: fns.onScrollBeginDrag,
      onInternalScrollEnd: fns.onScrollEnd,
      onInternalScrollEndDrag: fns.onScrollEndDrag,
      onLayout,
      onLayoutFooter,
      onMomentumScrollBegin: fns.onMomentumScrollBegin,
      onMomentumScrollEnd: fns.onMomentumScrollEnd,
      recycleItems,
      refreshControl: refreshControlElement ? stylePaddingTopState > 0 ? React16__namespace.cloneElement(refreshControlElement, {
        progressViewOffset: (refreshControlElement.props.progressViewOffset ?? 0) + stylePaddingTopState
      }) : refreshControlElement : onRefresh && /* @__PURE__ */ React16__namespace.createElement(
        ReactNative.RefreshControl,
        {
          onRefresh,
          progressViewOffset: (progressViewOffset || 0) + stylePaddingTopState,
          refreshing: !!refreshing
        }
      ),
      renderScrollComponent,
      V: state.V,
      scrollElement: scrollElementResolved,
      scrollEventThrottle: 0,
      snapToIndices,
      stickyHeaderIndices,
      style,
      useWindowScroll: useWindowScrollResolved
    }
  ), Controller && /* @__PURE__ */ React16__namespace.createElement(SynchronousScroll, { Controller, ctx }));
});
function CommitListInputs({ commit }) {
  React16.useLayoutEffect(commit);
  return null;
}

// src/entrypoints/shared.ts
var LegendListRuntime = LegendList;
var internal = {
  POSITION_OUT_OF_VIEW,
  peek$,
  typedForwardRef,
  typedMemo,
  useArr$,
  useCombinedRef,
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

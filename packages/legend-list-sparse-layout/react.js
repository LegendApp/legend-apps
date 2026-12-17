'use strict';

var React17 = require('react');
var ReactDOM = require('react-dom');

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

var React17__namespace = /*#__PURE__*/_interopNamespace(React17);
var ReactDOM__namespace = /*#__PURE__*/_interopNamespace(ReactDOM);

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
    const item = state.H[containerId]?.item;
    if (item?.dataSource === data2.source && item.itemIndex === index2 && (item.d === state.d || state.N?.batches))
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

// src/platform/Animated.tsx
var createAnimatedValue = (value) => value;

// src/state/state.tsx
var ContextState = /* @__PURE__ */ React17__namespace.createContext(null);
var ContainerStyleContext = /* @__PURE__ */ React17__namespace.createContext(void 0);
var SIGNAL_NAMES_SEPARATOR = "\0";
function StateProvider({ children }) {
  const [value] = React17__namespace.useState(() => ({
    animatedScrollY: createAnimatedValue(0),
    columnWrapperStyle: void 0,
    listeners: /* @__PURE__ */ new Map(),
    Ha: /* @__PURE__ */ new Map(),
    ja: /* @__PURE__ */ new Map(),
    Ia: /* @__PURE__ */ new Map(),
    W: /* @__PURE__ */ new Map(),
    oa: void 0,
    xa: /* @__PURE__ */ new Map(),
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
  return /* @__PURE__ */ React17__namespace.createElement(ContextState.Provider, { value }, children);
}
function useStateContext() {
  return React17__namespace.useContext(ContextState);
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
  let subscribers = map.get(name);
  if (!subscribers) {
    subscribers = /* @__PURE__ */ new Set();
    map.set(name, subscribers);
  }
  subscribers.add(cb);
  return subscribers;
}
function listen$(ctx, signalName, cb) {
  const subscribers = addListener(ctx.listeners, signalName, cb);
  return () => subscribers.delete(cb);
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
  return subscribeToKey(ctx.xa, key2, cb, () => ctx.state.layout?.Ja?.delete(key2));
}
function notifyPosition$(ctx, key2, offset) {
  var _a;
  const listeners = ctx.xa.get(key2);
  if (!listeners) return;
  const layout = ctx.state.layout;
  if (layout) {
    if (offset === void 0) {
      layout.Ja?.delete(key2);
    } else {
      layout[_a = "Ja"] ?? (layout[_a] = /* @__PURE__ */ new Map());
      const offsets = layout.Ja;
      if (offsets.get(key2) === offset) return;
      offsets.set(key2, offset);
    }
  }
  for (const listener of listeners) listener(offset);
}
function useArr$(signalNames) {
  const ctx = React17__namespace.useContext(ContextState);
  const key2 = signalNames.join(SIGNAL_NAMES_SEPARATOR);
  const { subscribe, get } = React17__namespace.useMemo(
    () => createSignalStore(ctx, key2.split(SIGNAL_NAMES_SEPARATOR)),
    [ctx, key2]
  );
  return React17__namespace.useSyncExternalStore(subscribe, get, get);
}
function useSelector$(signalName, selector) {
  const ctx = React17__namespace.useContext(ContextState);
  const { get, subscribe } = React17__namespace.useMemo(
    () => ({
      get: () => ctx?.values.get(signalName),
      subscribe: (cb) => ctx ? listen$(ctx, signalName, cb) : () => {
      }
    }),
    [ctx, signalName]
  );
  const read = selector ? () => selector(get()) : get;
  return React17__namespace.useSyncExternalStore(subscribe, read, read);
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
var IS_DEV = typeof mode === "string" ? mode.toLowerCase() !== "production" : false;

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
  const directMatch = ctx.state?.F?.get(key2);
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

// src/components/useDevChecks.ts
var WEB_UNBOUNDED_HEIGHT_MIN_DATA_LENGTH = 100;
var WEB_UNBOUNDED_HEIGHT_RATIO = 0.9;
function useDevChecks(ctx, props) {
  const { anchoredEndSpace, numColumns, renderScrollComponent, scrollElement, useWindowScroll } = props;
  if (props.recycleItems === void 0) {
    warnDevOnce(
      "recycleItems-omitted",
      "recycleItems was not provided, so it defaults to false. Set recycleItems explicitly to true for better performance with recycling-aware rows, or false to preserve remount-on-reuse behavior."
    );
  }
  const hasAnchoredEndSpace = !!anchoredEndSpace;
  React17.useEffect(() => globalThis.__LEGEND_LIST_DEV_HOOK__?.(ctx), [ctx]);
  React17.useEffect(() => {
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
  React17.useEffect(() => {
    const { state } = ctx;
    if (state.props.hasExternalScroll) return;
    const dataLength = getDataLength(state);
    if (dataLength < WEB_UNBOUNDED_HEIGHT_MIN_DATA_LENGTH) return;
    const warnIfUnboundedOuterSize = () => {
      if (!peek$(ctx, "readyToRender")) return;
      const scrollLength = ctx.state.scrollLength;
      const totalSize = peek$(ctx, "totalSize") || 0;
      const numContainers = peek$(ctx, "numContainers") || 0;
      if (totalSize > 0 && scrollLength >= totalSize * WEB_UNBOUNDED_HEIGHT_RATIO && numContainers >= Math.ceil(dataLength * WEB_UNBOUNDED_HEIGHT_RATIO)) {
        warnDevOnce(
          "webUnboundedOuterSize",
          "LegendList appears to have an unbounded outer height on web, so virtualization is effectively disabled. Set a bounded height or flex: 1 on the list container, or use useWindowScroll."
        );
      }
    };
    warnIfUnboundedOuterSize();
    const unsubscribe = ["numContainers", "readyToRender", "totalSize"].map(
      (name) => listen$(ctx, name, warnIfUnboundedOuterSize)
    );
    return () => {
      for (const unsub of unsubscribe) unsub();
    };
  }, [ctx]);
}
function scheduleViewabilityConfigWarning(ctx, configId) {
  let cancelled = false;
  Promise.resolve().then(() => {
    if (cancelled || !ctx.state) return;
    const pairs = ctx.state.T;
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
var devChecks = IS_DEV && (process.env.NODE_ENV !== "production" ) ? {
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

// src/core/endOfContentTarget.ts
function getEndAlignedViewOffset(stylePaddingEnd, footerSize = 0) {
  return -stylePaddingEnd - footerSize;
}
function isEndOfContentTarget(target, dataLength) {
  return !!target && dataLength > 0 && target.viewPosition === 1 && !!target.ka && target.index !== void 0 && target.index >= dataLength - 1;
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
var webScrollTypes = /* @__PURE__ */ new WeakMap();
function getNativeHorizontalRTLScrollType(state) {
  {
    const owner = state?.h?.current?.getScrollableNode?.();
    if (owner && typeof getComputedStyle === "function") {
      let mode2 = webScrollTypes.get(owner);
      if (!mode2) {
        mode2 = getComputedStyle(owner).direction === "ltr" ? "normal" : "negative";
        webScrollTypes.set(owner, mode2);
      }
      return mode2;
    }
  }
  return state?.la ?? ("negative" );
}
function invalidateHorizontalRTLScrollType(state) {
  if (isHorizontalRTL(state)) {
    const owner = state.h?.current?.getScrollableNode?.();
    if (owner) webScrollTypes.delete(owner);
  }
}
function isHorizontalRTL(state) {
  return isHorizontalRTLProps(state?.props);
}
function isHorizontalRTLProps(props) {
  return !!props?.horizontal && (props.rtl ?? false);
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
  if (getNativeHorizontalRTLScrollType(state) === "normal") return logicalPosition;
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
  if (rawOffset < 0 && mode2 !== "normal") {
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
    state.la = void 0;
    return rawOffset;
  }
  const maxOffset = getHorizontalMaxOffset(state, contentWidth);
  const mode2 = getNativeHorizontalRTLScrollType(state);
  if (mode2 === "normal") {
    state.la = "normal";
    return clampHorizontalOffset(rawOffset, maxOffset);
  }
  if (rawOffset < 0 || mode2 === "negative") {
    state.la = "negative";
    return clampHorizontalOffset(-rawOffset, maxOffset);
  }
  if (maxOffset === void 0) {
    return rawOffset;
  }
  const normalOffset = rawOffset;
  const invertedOffset = maxOffset - rawOffset;
  if (!Number.isFinite(invertedOffset)) {
    state.la = "normal";
    return normalOffset;
  }
  const previousMode = state.la;
  if (previousMode === "inverted") {
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  if (previousMode === "normal") {
    return clampHorizontalOffset(normalOffset, maxOffset);
  }
  if (!state.ba) {
    state.la = "inverted";
    return clampHorizontalOffset(invertedOffset, maxOffset);
  }
  const referenceScroll = state.scroll;
  const distanceNormal = Math.abs(normalOffset - referenceScroll);
  const distanceInverted = Math.abs(invertedOffset - referenceScroll);
  const useInverted = distanceInverted + 0.5 < distanceNormal;
  state.la = useInverted ? "inverted" : "normal";
  return clampHorizontalOffset(useInverted ? invertedOffset : normalOffset, maxOffset);
}

// src/state/getContentInsetEnd.ts
function getContentInsetEnd(ctx, contentInsetEndAdjustmentOverride) {
  const state = ctx.state;
  const { props } = state;
  const horizontal = props.horizontal;
  const baseInset = state.nativeContentInset;
  const contentInsetEndAdjustment = Math.max(
    0,
    contentInsetEndAdjustmentOverride ?? props.contentInsetEndAdjustment ?? 0
  );
  const anchoredEndInset = props.anchoredEndSpace ? peek$(ctx, "anchoredEndSpaceSize") || 0 : 0;
  const overrideInset = state.contentInsetOverride ?? void 0;
  const mergedInset = overrideInset ? { bottom: 0, left: 0, right: 0, ...baseInset, ...overrideInset } : baseInset;
  const endInset = ((horizontal ? getHorizontalInsetEnd(state, mergedInset) : mergedInset?.bottom) || 0) + contentInsetEndAdjustment;
  return Math.max(endInset, anchoredEndInset);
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
  const inContentInset = contentInsetEnd ;
  const containerSize = contentSize + inContentInset;
  return (includeContentContainerMinSize ? Math.max(containerSize, state.props.contentContainerMinSize ?? 0) : containerSize) + contentInsetEnd - inContentInset;
}

// src/core/clampScrollOffset.ts
function getContentInsetTop(ctx) {
  ctx.state;
  {
    return 0;
  }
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
  const contentSize = getContentSize(ctx, !scrollTarget || !!scrollTarget.O);
  let clampedOffset = offset;
  if (Number.isFinite(contentSize) && Number.isFinite(state.scrollLength) && true) {
    const baseMaxOffset = getScrollRangeEnd(ctx, contentSize);
    const viewOffset = scrollTarget?.c ? void 0 : scrollTarget?.viewOffset;
    const extraEndOffset = typeof viewOffset === "number" && viewOffset < 0 ? -viewOffset : 0;
    const isRawOffset = scrollTarget?.offset !== void 0 && (scrollTarget.index === void 0 || scrollTarget.c && state.initialScroll?.kind === "offset");
    const maxOffset = Math.max(isRawOffset ? 0 : minOffset, baseMaxOffset + extraEndOffset);
    clampedOffset = Math.min(offset, maxOffset);
  }
  return Math.max(minOffset, clampedOffset);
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

// src/core/cancelImperativeScroll.ts
function replaceScrollTarget(state, next) {
  const { a: scheduledWork, scrollingTo } = state;
  scheduledWork.cancel("g" /* checkFinishedScrollFrame */);
  scheduledWork.cancel("h" /* checkFinishedScrollRetryFrame */);
  scheduledWork.cancel("f" /* checkFinishedScrollFallback */);
  scheduledWork.cancel("x" /* platformScrollCompletion */);
  if (next) ; else state.da = void 0;
  state.scrollingTo = next;
}
function syncScrollActive(ctx) {
  const { state } = ctx;
  set$(
    ctx,
    "isScrollActive",
    !!state.U || !!state.Y || !!state.scrollingTo || !!state.b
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
  state.Z = void 0;
  detachScrollRequest(state, state.b)?.();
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
  const state = ctx.state;
  const deferredEvent = state.ib;
  state.ib = void 0;
  if (deferredEvent) {
    state.props.onScroll?.(
      withResolvedContentOffset(
        state,
        deferredEvent,
        resolvedOffset ?? state.g ?? state.scroll ?? 0
      )
    );
  }
}

// src/core/observedScroll.ts
function readScrollOffset(state, scroller, horizontal) {
  const observed = scroller.getCurrentScrollOffset?.() ?? Number.NaN;
  if (!Number.isFinite(observed) || false)
    return Number.NaN;
  return horizontal ? peekLogicalHorizontalOffset(state, observed, scroller.getMaxScrollOffset?.()) : observed;
}
function getObservedScrollOffset(ctx, fallbackOffset = ctx.state.scroll) {
  const { state } = ctx;
  const scroller = state.h.current;
  if (scroller) {
    const observed = readScrollOffset(state, scroller, !!state.props.horizontal);
    if (Number.isFinite(observed)) return observed;
  }
  return state.ca ?? fallbackOffset;
}
function getWebAdjustRemainder(handler, observed) {
  return handler.webAdjustment?.observed === observed ? handler.webAdjustment.expected - observed : 0;
}
function recordWebAdjust(handler, expected, observed) {
  handler.webAdjustment = { expected: Math.abs(expected - observed) < 1 ? expected : observed, observed };
}

// src/constants.ts
var POSITION_OUT_OF_VIEW = -1e7;
var EDGE_POSITION_EPSILON = 1;
var USER_MOMENTUM_WAIT_TIMEOUT_MS = 100;
var USER_MOMENTUM_STALL_TIMEOUT_MS = 500;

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
    const isMaintainExpected = state.u && state.props.maintainScrollAtEnd?.animated && (isAnimatedMaintainActive || previousPadding > nextPadding && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"));
    if (isMaintainExpected && !isAnimatedMaintainActive && !state.e) {
      state.a.microtask(() => {
        if (!state.i && !state.e) {
          set$(ctx, "a" /* alignItemsAtEndPadding */, getAlignItemsAtEndPadding(ctx));
        }
      }, "c" /* alignItemsAtEndPaddingFallback */);
    } else if (!isMaintainExpected) {
      set$(ctx, "a" /* alignItemsAtEndPadding */, nextPadding);
    }
  }
}

// src/core/nativeScrollToStart.ts
var NATIVE_SCROLL_IDLE_MS = 200;
function hasNativeScrollToStart(ctx) {
  return ctx.state.a.has("w" /* nativeScrollToStart */);
}
function cancelNativeScrollToStart(ctx) {
  ctx.state.a.cancel("w" /* nativeScrollToStart */);
}
function beginNativeScrollToStart(ctx) {
  cancelNativeScrollToStart(ctx);
  const { state } = ctx;
  const scroller = state.h.current;
  const target = scroller?.getScrollEventTarget?.() ?? scroller?.getScrollableNode?.();
  if (!target || !("addEventListener" in target)) return;
  let active = true;
  let idle;
  let frame;
  const cancelFrame = () => {
    if (frame !== void 0) cancelAnimationFrame(frame);
    frame = void 0;
  };
  const settle = () => {
    if (!active) return;
    cancelFrame();
    const offset = getObservedScrollOffset(ctx);
    const totalSize = state.totalSize;
    const epoch = state._la;
    frame = requestAnimationFrame(() => {
      if (!active) return;
      frame = requestAnimationFrame(() => {
        if (!active) return;
        if (offset !== getObservedScrollOffset(ctx) || totalSize !== state.totalSize || epoch !== state._la) {
          onScroll2();
        } else {
          cancelNativeScrollToStart(ctx);
        }
      });
    });
  };
  const onScroll2 = () => {
    if (!active) return;
    clearTimeout(idle);
    cancelFrame();
    idle = setTimeout(settle, NATIVE_SCROLL_IDLE_MS);
  };
  const onScrollEnd = () => {
    onScroll2();
    if (getObservedScrollOffset(ctx) <= 1) settle();
  };
  state.a.register("w" /* nativeScrollToStart */, () => {
    active = false;
    clearTimeout(idle);
    cancelFrame();
    target.removeEventListener("scroll", onScroll2);
    target.removeEventListener("scrollend", onScrollEnd);
  });
  target.addEventListener("scroll", onScroll2);
  target.addEventListener("scrollend", onScrollEnd);
  onScroll2();
}

// src/utils/requestAdjust.ts
function preservesOffsetTarget(ctx, source) {
  const state = ctx.state;
  const target = state.scrollingTo;
  {
    if (hasNativeScrollToStart(ctx)) return true;
    if (source !== "data" && !target && !state.b && !state.U && !state.Y && state.m && peek$(ctx, "readyToRender") && state.h.current?.isScrollInRange?.() !== false && state.h.current?.getCurrentScrollOffset?.() === 0)
      return true;
  }
  return source === "item-size" && target && target.index === void 0 && !target.q;
}
function requestAdjust(ctx, positionDiff, source) {
  const state = ctx.state;
  if (preservesOffsetTarget(ctx, source)) return;
  let scroll = state.scroll;
  let scrollCorrection = positionDiff;
  let modelCorrection = positionDiff;
  if (Math.abs(positionDiff) > 0.1 && true) {
    const observed = getObservedScrollOffset(ctx);
    const remainder = getWebAdjustRemainder(state.w, observed);
    const max = state.h.current?.getMaxScrollOffset?.();
    if (max !== void 0 && observed !== state.scroll && observed === Math.max(0, Math.min(state.scroll, max))) {
      scrollCorrection -= observed + remainder - state.scroll;
    }
    if (state.h.current?.isScrollInRange?.() !== false && observed !== state.ca) {
      scroll = observed + remainder;
      modelCorrection = scrollCorrection;
    }
  }
  if (Math.abs(positionDiff) > 0.1) {
    state._la = (state._la ?? 0) + 1;
    const doit = () => {
      if (preservesOffsetTarget(ctx, source)) return;
      state.w.requestAdjust(scrollCorrection);
    };
    state.scroll = scroll + modelCorrection;
    if (state.I !== void 0) {
      state.I += positionDiff;
    }
    state.k = void 0;
    const readyToRender = peek$(ctx, "readyToRender");
    if (readyToRender) {
      doit();
    } else {
      if (!state.Ka?.length) {
        state.Ka = [];
        requestAnimationFrame(() => flushInitialMountAdjusts(state));
      }
      state.Ka.push(doit);
    }
  }
}
function flushInitialMountAdjusts(state) {
  const adjusts = state.Ka;
  while (adjusts?.length) {
    adjusts[0]();
    adjusts.shift();
  }
}

// src/core/finishMaintainScrollAtEnd.ts
function interruptMaintainScrollAtEnd(ctx) {
  const { state } = ctx;
  const maintaining = state.i;
  state.J = true;
  set$(ctx, "isFollowingEnd", false);
  if (maintaining === "animated" || maintaining === "instant" || maintaining && state.scrollingTo?.q) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
  }
  if (maintaining || state.e) {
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
  if (state.J && (!state.K || state.K.sizeOnly) && !state.U && state.I === void 0 && !state.a.has("d" /* appScrollRearm */) && !state.scrollingTo && !state.b && peek$(ctx, "isWithinMaintainScrollAtEndThreshold")) {
    state.J = false;
    if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
  }
}
function finishMaintainScrollAtEnd(ctx) {
  const { state } = ctx;
  const currentPadding = peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0;
  const nextPadding = getAlignItemsAtEndPadding(ctx);
  state.i = void 0;
  state.e = false;
  for (const key2 of state.P ?? []) {
    if (!state.F.has(key2)) state.P.delete(key2);
  }
  if (currentPadding !== nextPadding) {
    set$(ctx, "a" /* alignItemsAtEndPadding */, nextPadding);
    state.k = void 0;
    state.C?.({ forceFullItemPositions: true });
    const nextScroll = clampScrollOffset(ctx, state.scroll + nextPadding - currentPadding);
    const nativeScroll = state.scroll;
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
  return edge === "start" ? /* @__KEY__ */ "La" : /* @__KEY__ */ "Ma";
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
  if (start ? !props.onStartReached || state.Z || state.b?.waiting : !props.onEndReached) {
    return;
  }
  const { dataSource } = props;
  const data2 = state.indexedData.array ?? dataSource;
  const blocked = reached || state.L && allowedEdge !== "both" && allowedEdge !== edge;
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
  state.L = "closed";
  state.kb = scroll;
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
        ctx.state.a.frame(() => ctx.state.rb?.(), "B" /* reachedEdgeSettle */);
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
  const offset = state.Z?.observedOffset;
  if (state.scrollingTo) return;
  if (offset === void 0 || !(Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON)) return;
  state.Z = void 0;
  if (!state.r && Math.abs(getDistanceFromStart(ctx)) <= EDGE_POSITION_EPSILON) {
    return "start";
  }
}
function resetSharedEdgeGateIfOutsideHysteresis(ctx, contentSize) {
  const state = ctx.state;
  if (!state.L || state.kb === state.scroll) {
    return;
  }
  state.kb = state.scroll;
  contentSize ?? (contentSize = getContentSize(ctx));
  const endDistance = contentSize - state.scroll - state.scrollLength;
  const isContentLess = contentSize < state.scrollLength;
  const startThreshold = state.props.onStartReachedThreshold * state.scrollLength;
  const endThreshold = state.props.onEndReachedThreshold * state.scrollLength;
  const isOutsideStart = isOutsideThresholdHysteresis(getDistanceFromStart(ctx), false, startThreshold);
  const isOutsideEnd = isOutsideThresholdHysteresis(endDistance, isContentLess, endThreshold);
  if (isOutsideStart && isOutsideEnd) {
    state.L = void 0;
  }
}
function prepareReachedEdgeForNextUserScroll(ctx) {
  if (ctx.state.L) {
    ctx.state.L = "prepared";
  }
}
function beginReachedEdgeUserScroll(ctx, scrollDelta) {
  const state = ctx.state;
  const allowedEdge = scrollDelta < 0 ? "start" : "end";
  if (state.L !== "prepared" && state.L !== (allowedEdge === "start" ? "consumed-end" : "consumed-start")) {
    return void 0;
  }
  const snapshotKey = thresholdSnapshotKey(allowedEdge);
  const snapshot = state[snapshotKey];
  if (snapshot?.didRearmForData && snapshot.data === (state.indexedData.array ?? state.props.dataSource) && snapshot.dataRevision === state.props.dataSource?.getRevision()) {
    snapshot.didRearmForData = false;
    state.L = state.L === "prepared" ? `consumed-${allowedEdge}` : "closed";
    return void 0;
  }
  state[allowedEdge === "start" ? "isStartReached" : "isEndReached"] = false;
  state[snapshotKey] = void 0;
  return allowedEdge;
}

// src/utils/hasActiveInitialScroll.ts
function hasActiveInitialScroll(state) {
  return !!state?.initialScroll && !state.m;
}

// src/utils/checkAtBottom.ts
function checkAtBottom(ctx, allowedEdge, contentSize) {
  const state = ctx.state;
  if (!state) {
    return;
  }
  const {
    ea: queuedInitialLayout,
    scrollLength,
    scroll,
    i: maintainingScrollAtEnd,
    props: { maintainScrollAtEndThreshold, onEndReachedThreshold }
  } = state;
  const dataLength = getDataLength(state);
  contentSize ?? (contentSize = getContentSize(ctx));
  const distanceFromEnd = contentSize - scroll - scrollLength;
  const allowEmptyDataChange = dataLength === 0 && !!state.Ma?.dataLength && contentSize - (peek$(ctx, "a" /* alignItemsAtEndPadding */) || 0) > state.totalSize;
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
    const deferEndExit = !isAtEnd && state.Ua && (maintainingScrollAtEnd === "pending-instant" || maintainingScrollAtEnd === "pending-animated") && !state.J && peek$(ctx, "isAtEnd");
    if (!deferEndExit) set$(ctx, "isAtEnd", isAtEnd);
    set$(ctx, "isNearEnd", isContentLess || distanceFromEnd <= onEndReachedThreshold * scrollLength);
    set$(
      ctx,
      "isWithinMaintainScrollAtEndThreshold",
      isContentLess || // A zero threshold still includes fractional offsets considered
      // at the end; otherwise following can stop after rounding/layout.
      distanceFromEnd <= Math.max(EDGE_POSITION_EPSILON, maintainScrollAtEndThreshold * scrollLength) || state.e || !!maintainingScrollAtEnd || !!peek$(ctx, "isFollowingEnd")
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
  if (state.ea && !hasActiveInitialScroll(state) && (!state.scrollingTo || state.La && isOutsideThresholdHysteresis(distanceFromStart, false, threshold))) {
    checkThreshold(ctx, "start", distanceFromStart, threshold, allowedEdge);
  }
}

// src/utils/checkThresholds.ts
function isSettledAwayFromEdges(ctx, contentSize) {
  const { state } = ctx;
  const { props, scrollLength } = state;
  if (!state.ea || getDataLength(state) === 0 || state.L || state.isEndReached || state.isStartReached || state.Ma || state.La || state.i || state.e || peek$(ctx, "isFollowingEnd") || peek$(ctx, "isAtEnd") || peek$(ctx, "isNearEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold") || peek$(ctx, "isAtStart") || peek$(ctx, "isNearStart")) {
    return false;
  }
  const endThreshold = Math.max(props.onEndReachedThreshold, props.maintainScrollAtEndThreshold ?? 0);
  return contentSize >= scrollLength && getDistanceFromStart(ctx) > Math.max(EDGE_POSITION_EPSILON, props.onStartReachedThreshold * scrollLength) && contentSize - state.scroll - scrollLength > Math.max(EDGE_POSITION_EPSILON, endThreshold * scrollLength);
}
function checkThresholds(ctx, allowedEdge) {
  const contentSize = getContentSize(ctx);
  if (isSettledAwayFromEdges(ctx, contentSize)) return;
  const allowance = ctx.state.L ? allowedEdge : "both";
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
var DEFAULT_WEB_ADAPTIVE_RENDER_ENTER_VELOCITY = 6;
var DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_VELOCITY = 3;
var DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_DELAY = 250;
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
  const enterVelocity = adaptiveRender.enterVelocity ?? (DEFAULT_WEB_ADAPTIVE_RENDER_ENTER_VELOCITY );
  const exitVelocity = adaptiveRender.exitVelocity ?? (DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_VELOCITY );
  const exitDelay = adaptiveRender.exitDelay ?? (DEFAULT_WEB_ADAPTIVE_RENDER_EXIT_DELAY );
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
  return needsFullInitialDrawDistance ? drawDistance : Math.min(drawDistance, ctx.state.fa ?? drawDistance);
}
function isSparePoolPending(state) {
  return !state.Va && state.props.drawDistance > INITIAL_DRAW_DISTANCE;
}
function resumeJumpBuffer(state) {
  if (state.fa !== 0) return false;
  state.fa = void 0;
  state.k = void 0;
  return true;
}
function scheduleFullDrawDistancePrewarm(ctx, afterJump = false) {
  const { state } = ctx;
  if (state.props.drawDistance <= INITIAL_DRAW_DISTANCE || !afterJump && state.a.has("k" /* fullDrawDistancePrewarm */)) {
    return;
  }
  const widen = () => {
    if (state.props.hasExternalScroll && !hasActiveInitialScroll(state) && !state.scrollingTo && !state.r) {
      const offset = state.h.current?.getRawScrollOffset?.();
      if (offset !== void 0) {
        state.scroll = state.g = state.props.horizontal ? toLogicalHorizontalOffset(state, offset, state.totalSize) : offset;
      }
    }
    if (isSparePoolPending(state)) {
      const pooled = getInitialContainerPoolSize(getDataLength(state), peek$(ctx, "numContainers"));
      if (pooled > peek$(ctx, "numContainersPooled")) {
        set$(ctx, "numContainersPooled", pooled);
      }
    }
    state.Va = peek$(ctx, "readyToRender");
    if (afterJump) {
      if (!resumeJumpBuffer(state)) return;
    } else if (state.fa !== void 0) {
      state.fa += Math.max(1, state.scrollLength / 2);
      if (state.fa >= state.props.drawDistance) {
        state.fa = void 0;
      } else {
        state.a.timeout(widen, DRAW_DISTANCE_STEP_DELAY, "k" /* fullDrawDistancePrewarm */);
      }
    }
    state.C?.();
  };
  if (afterJump) state.a.frame(widen, "k" /* fullDrawDistancePrewarm */);
  else {
    const delay = state.didSeedViewport ? DRAW_DISTANCE_STEP_DELAY : FULL_DRAW_DISTANCE_PREWARM_DELAY;
    state.a.timeout(widen, delay, "k" /* fullDrawDistancePrewarm */);
  }
}

// src/utils/setInitialRenderState.ts
function resetInitialRenderState(ctx, {
  resetLayout,
  resetInitialScroll
}) {
  const { state } = ctx;
  if (resetLayout) {
    state.u = false;
    state.ea = false;
    state.Aa = void 0;
    state.pa.length = 0;
    state.a.cancel("C" /* renderRangeProjection */);
    state.L = void 0;
    state.isStartReached = null;
    state.isEndReached = null;
    state.La = void 0;
    state.Ma = void 0;
  }
  if (resetInitialScroll) {
    state.m = false;
  }
  state.didSeedViewport = false;
  state.Va = false;
  set$(ctx, "readyToRender", false);
  resetAdaptiveRender(ctx);
}
function setInitialRenderState(ctx, {
  didLayout,
  didInitialScroll
}) {
  const { state } = ctx;
  const {
    sb: loadStartTime,
    props: { onLoad, onReady }
  } = state;
  if (didLayout) {
    state.u = true;
  }
  if (didInitialScroll) {
    state.m = true;
  }
  const isReadyToRender = Boolean(state.u && state.m);
  if (isReadyToRender && !peek$(ctx, "readyToRender")) {
    flushInitialMountAdjusts(state);
    set$(ctx, "readyToRender", true);
    setAdaptiveRender(ctx, "normal", "ready");
    if (state.props.drawDistance > INITIAL_DRAW_DISTANCE) {
      state.fa = INITIAL_DRAW_DISTANCE;
      scheduleFullDrawDistancePrewarm(ctx);
    }
    if (!state.lb) {
      state.lb = true;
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
  state.g = offset;
}
function clearInitialScrollAnchor(state) {
  state.a.cancel("A" /* preservedInitialScroll */);
  state.a.cancel("s" /* initialScrollAlignment */);
  state.A = void 0;
}
function preserveInitialScrollAnchor(state, target) {
  const { bootstrap: _, completion: __, ...anchor } = target;
  state.A = { ...anchor, contentOffset: state.g ?? state.scroll };
  state.a.timeout(() => clearInitialScrollAnchor(state), 2e3, "A" /* preservedInitialScroll */);
}
function clearPreservedInitialScrollTarget(state) {
  state.a.cancel("q" /* initialScrollCompletion */);
  clearInitialScrollAnchor(state);
  state.initialScroll = void 0;
}
function supersedeInitialScroll(ctx) {
  const state = ctx.state;
  if (state.initialScroll || state.A || state.scrollingTo?.c) {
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
  const freshDataTransitionEpoch = state.Q;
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
    if (freshDataTransitionEpoch !== state.Q) {
      options?.onFinished?.();
      return;
    }
    if (state.initialScroll !== target) return;
    const shouldReleaseDeferredPublicOnScroll = !!state.initialScroll && state.initialScroll.kind !== "offset";
    if (isEndOfContentTarget(state.initialScroll, getDataLength(state)) && state.props.maintainScrollAtEnd && !state.J) {
      set$(ctx, "isFollowingEnd", true);
    }
    const finalScrollOffset = options?.resolvedOffset ?? state.g ?? state.scroll ?? 0;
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
    if (shouldReleaseDeferredPublicOnScroll) {
      releaseDeferredPublicOnScroll(ctx, finalScrollOffset);
    }
    options?.onFinished?.();
  };
  if (options?.waitForCompletionFrame) {
    state.a.frame(complete, "q" /* initialScrollCompletion */);
    return;
  }
  complete();
}
function getMeasuredItemSize(size, known) {
  return Math.round(size);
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
    state[_a = "ga"] ?? (state[_a] = /* @__PURE__ */ new Set());
    state.ga.add(key2);
  } else state.ga?.delete(key2);
}
function forgetItemSize(state, key2) {
  state.l.delete(key2);
  state.sizes.delete(key2);
  state.ga?.delete(key2);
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
  (_a = state.H)[id] ?? (_a[id] = { generation: 0 });
  return state.H[id];
}
function createContainerItemMetadata(state, itemIndex, itemData, itemType = itemData === void 0 ? void 0 : state.props.getItemType?.(itemData, itemIndex)) {
  const { data: data2, dataSource, getItemType } = state.props;
  return {
    containerIndex: -1,
    data: data2,
    d: state.d,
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
  if (previousMetadata?.d === state.d && previousMetadata.getItemType === getItemType && previousMetadata.itemData === itemData && previousMetadata.itemIndex === itemIndex) {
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
    state.ga?.clear();
  } else if (state.layout) {
    for (const [key2, size] of state.l) state.sizes.set(key2, size);
  }
  state.l.clear();
  state.qa = {};
  invalidateFixedItemSizes(state);
}
function clearChangedFixedSizes(state, previous) {
  const keys = state.ga;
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
  for (const slot of state.H) {
    const metadata = slot?.item;
    if (!metadata) continue;
    metadata.getFixedItemSize = void 0;
    metadata.fixedItemSize = void 0;
  }
}
function invalidateContainerMeasurements(state) {
  for (const slot of state.H) {
    if (!slot) continue;
    slot.generation++;
    slot.item = void 0;
  }
}

// src/core/LayoutStore.ts
function createListLayout(store, propEstimatedSize = store.getEstimatedSize()) {
  return Object.assign(store, { _: false, Ba: 0, Wa: propEstimatedSize });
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

// src/core/Samples.ts
function sampleSize(size, measured) {
  return measured ? Math.abs(size) : -Math.abs(size);
}
function isMeasured(value) {
  return value !== void 0 && (value > 0 || Object.is(value, 0));
}
var Samples = class {
  constructor() {
    this.count = 0;
    this.positive = 0;
    this.sum = 0;
    this.total = 0;
  }
  add(value, delta) {
    this.total += delta * Math.abs(value);
    if (isMeasured(value)) {
      this.count += delta;
      this.positive += value > 0 ? delta : 0;
      this.sum = this.positive ? this.sum + delta * value : 0;
    }
  }
};

// src/core/PrefixLayoutStore.ts
var CAPACITY = 128;
var seed = 1;
var Run = class extends Samples {
  constructor(n, cells) {
    super();
    this.n = n;
    this.cells = cells;
    this.local = new Samples();
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    this.priority = seed;
    this.length = n;
    this.gaps = cells ? 0 : n;
    if (cells) {
      for (let i = 0; i < n; i++) this.local.add(cells[i], 1);
      this.refresh();
    }
  }
  refresh() {
    const { left = empty, right = empty, local } = this;
    this.length = left.length + this.n + right.length;
    this.gaps = left.gaps + (this.cells ? 0 : this.n) + right.gaps;
    this.total = left.total + local.total + right.total;
    this.sum = left.sum + local.sum + right.sum;
    this.count = left.count + local.count + right.count;
    this.positive = left.positive + local.positive + right.positive;
    return this;
  }
  prefix(end, estimate) {
    if (!this.cells) return end * estimate;
    if (end === this.n) return this.local.total;
    let y = 0;
    for (let i = 0; i < end; i++) y += Math.abs(this.cells[i]);
    return y;
  }
  grow(size) {
    const cells = this.cells;
    if (size > cells.length) {
      this.cells = new Float64Array(Math.min(CAPACITY, Math.max(size, cells.length * 2)));
      this.cells.set(cells);
    }
    return this.cells;
  }
};
var empty = new Run(0);
function gap(n) {
  return n ? new Run(n) : void 0;
}
function extent(run, estimate) {
  return run ? run.total + run.gaps * estimate : 0;
}
function merge(a, b) {
  if (!a || !b) return a ?? b;
  if (a.priority < b.priority) {
    a.right = merge(a.right, b);
    return a.refresh();
  }
  b.left = merge(a, b.left);
  return b.refresh();
}
function split(root, index2) {
  if (!root || !index2) return [void 0, root];
  if (index2 === root.length) return [root, void 0];
  const at = index2 - (root.left?.length ?? 0);
  if (at <= 0) {
    const [a, b] = split(root.left, index2);
    root.left = void 0;
    return [a, merge(b, root.refresh())];
  }
  if (at >= root.n) {
    const [a, b] = split(root.right, at - root.n);
    root.right = void 0;
    return [merge(root.refresh(), a), b];
  }
  const tail = new Run(root.n - at, root.cells?.slice(at, root.n));
  const head = new Run(at, root.cells?.slice(0, at));
  return [merge(root.left, head), merge(tail, root.right)];
}
function join(a, b) {
  if (!a || !b) return a ?? b;
  let left = a;
  let right = b;
  while (left.right) left = left.right;
  while (right.left) right = right.left;
  const n = left.n + right.n;
  if (left.cells ? !right.cells || n > CAPACITY : !!right.cells) return merge(a, b);
  const [before] = split(a, a.length - left.n);
  const [, after] = split(b, right.n);
  if (left.cells) left.grow(n).set(right.cells.subarray(0, right.n), left.n);
  return merge(merge(before, new Run(n, left.cells)), after);
}
function replace(root, index2, count, withRun) {
  const [before, rest] = split(root, index2);
  const [, after] = split(rest, count);
  return join(join(before, withRun), after);
}
function nextMissing(run, start, from, includeCached) {
  if (!run || start + run.length <= from || (includeCached ? run.count === run.length : !run.gaps)) return;
  const left = nextMissing(run.left, start, from, includeCached);
  if (left !== void 0) return left;
  const first = start + (run.left?.length ?? 0);
  if (first + run.n > from) {
    if (!run.cells) return Math.max(first, from);
    if (includeCached && run.local.count < run.n) {
      for (let i = Math.max(0, from - first); i < run.n; i++) if (!isMeasured(run.cells[i])) return first + i;
    }
  }
  return nextMissing(run.right, first + run.n, from, includeCached);
}
function locate(run, index2, path) {
  for (; ; ) {
    path?.push(run);
    const local = index2 - (run.left?.length ?? 0);
    if (local < 0) run = run.left;
    else if (local < run.n) return [run, local];
    else {
      index2 = local - run.n;
      run = run.right;
    }
  }
}
function update(path) {
  for (let i = path.length - 1; i >= 0; i--) path[i].refresh();
}
function extend(root, index2, value, prepend) {
  const path = [];
  const [run] = locate(root, index2, path);
  if (!run.cells || run.n === CAPACITY) return false;
  const cells = run.grow(run.n + 1);
  if (prepend) cells.copyWithin(1, 0, run.n);
  cells[prepend ? 0 : run.n] = value;
  run.n++;
  run.local.add(value, 1);
  update(path);
  return true;
}
var PrefixLayoutStore = class {
  constructor(length, estimatedSize) {
    this.j = estimatedSize;
    this.v = 0;
    this.root = gap(normalizeLength(length));
    normalizeSize(estimatedSize);
  }
  get length() {
    return this.root?.length ?? 0;
  }
  getTotalSize() {
    return extent(this.root, this.j);
  }
  getEstimatedSize() {
    return this.j;
  }
  getMeasuredCount() {
    return this.root?.count ?? 0;
  }
  getMeasuredAverageSize() {
    return this.root?.count ? this.root.sum / this.root.count : void 0;
  }
  getPositiveMeasuredAverageSize() {
    return this.root?.positive ? this.root.sum / this.root.positive : void 0;
  }
  hasIndex(index2) {
    return index2 !== void 0 && Number.isInteger(index2) && index2 >= 0 && index2 < this.length;
  }
  M(index2) {
    if (!this.hasIndex(index2))
      throw new RangeError(`PrefixLayoutStore index ${index2} is out of bounds for length ${this.length}`);
  }
  findFirstUnmeasuredIndex(from = 0) {
    return nextMissing(this.root, 0, from, true);
  }
  findFirstUnknownIndex(from = 0) {
    return nextMissing(this.root, 0, from, false);
  }
  everyKnownIndex(matches) {
    const visit = (run, start) => {
      if (!run || run.gaps === run.length) return true;
      if (!visit(run.left, start)) return false;
      const first = start + (run.left?.length ?? 0);
      if (run.cells) {
        for (let i = first; i < first + run.n; i++) if (!matches(i)) return false;
      }
      return visit(run.right, first + run.n);
    };
    return visit(this.root, 0);
  }
  getSize(index2) {
    this.M(index2);
    const [run, i] = locate(this.root, index2);
    return run.cells ? Math.abs(run.cells[i]) : this.j;
  }
  getOffset(index2) {
    this.M(index2);
    let run = this.root;
    let top = 0;
    for (; ; ) {
      const i = index2 - (run.left?.length ?? 0);
      if (i < 0) run = run.left;
      else {
        top += extent(run.left, this.j);
        if (i < run.n) return top + run.prefix(i, this.j);
        top += run.prefix(run.n, this.j);
        index2 = i - run.n;
        run = run.right;
      }
    }
  }
  findIndexAtOffset(offset) {
    if (Number.isNaN(offset)) return;
    const estimate = this.j;
    let top = 0;
    let index2 = 0;
    let run = this.root;
    while (run) {
      const start = top + extent(run.left, estimate);
      if (!passed(start, offset)) {
        if (!run.left) return index2;
        run = run.left;
        continue;
      }
      index2 += run.left?.length ?? 0;
      top = start + run.prefix(run.n, estimate);
      if (!passed(top, offset)) {
        let i = 0;
        if (run.cells) {
          let y = 0;
          for (; i < run.n - 1; i++) {
            y += Math.abs(run.cells[i]);
            if (!passed(start + y, offset)) break;
          }
        } else if (estimate) {
          i = Math.min(run.n - 1, Math.max(0, Math.floor((offset - start) / estimate)));
          while (i + 1 < run.n && passed(start + (i + 1) * estimate, offset)) i++;
          while (i > 0 && !passed(start + i * estimate, offset)) i--;
        }
        return index2 + i;
      }
      index2 += run.n;
      run = run.right;
    }
  }
  findIndexRangeAtOffsets(top, bottom) {
    if (!this.length) return;
    const start = this.findIndexAtOffset(top) ?? this.length - 1;
    return { end: Math.max(start, this.findIndexAtOffset(bottom) ?? this.length - 1), start };
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset = Infinity) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    const estimate = this.j;
    const walk = (run, base, top) => {
      if (!run) return Infinity;
      const first = base + (run.left?.length ?? 0);
      if (start < first) {
        const after = walk(run.left, base, top);
        if (after !== Infinity) return after;
      }
      const y = top + extent(run.left, estimate);
      const last = Math.min(run.n - 1, end - first);
      let i = Math.max(0, start - first);
      if (i <= last) {
        let prefix = run.prefix(i, estimate);
        for (; i <= last; i++) {
          const pos = y + prefix;
          if (pos > maxOffset) return pos;
          const size = run.cells ? Math.abs(run.cells[i]) : estimate;
          callback(first + i, pos, size);
          prefix = run.cells ? prefix + size : (i + 1) * estimate;
        }
      }
      return end < first + run.n ? Infinity : walk(run.right, first + run.n, y + run.prefix(run.n, estimate));
    };
    return start <= end ? walk(this.root, 0, 0) : Infinity;
  }
  setEstimatedSize(size) {
    if (normalizeSize(size) !== this.j) this.v++;
    this.j = size;
  }
  clearKnownSizes() {
    this.root = gap(this.length);
    this.v++;
  }
  clearKnownSize(index2) {
    this.M(index2);
    const [run, i] = locate(this.root, index2);
    if (!run.cells) return false;
    const changed = Math.abs(run.cells[i]) !== this.j;
    this.root = replace(this.root, index2, 1, gap(1));
    if (changed) this.v++;
    return changed;
  }
  setCachedSize(index2, size) {
    return this.write(index2, sampleSize(normalizeSize(size), false));
  }
  setMeasuredSize(index2, size) {
    return this.write(index2, sampleSize(normalizeSize(size), true));
  }
  write(index2, value) {
    this.M(index2);
    const path = [];
    const root = this.root;
    const [run, i] = locate(root, index2, path);
    const old = run.cells?.[i] ?? this.j;
    const changed = Math.abs(old) !== Math.abs(value);
    if (run.cells) {
      if (Object.is(old, value)) return false;
      run.local.add(old, -1);
      run.local.add(value, 1);
      run.cells[i] = value;
      update(path);
    } else if (run.n > 1 && (i === 0 && index2 > 0 && extend(root, index2 - 1, value, false) || i === run.n - 1 && index2 + 1 < this.length && extend(root, index2 + 1, value, true))) {
      run.n--;
      update(path);
    } else this.root = replace(root, index2, 1, new Run(1, Float64Array.of(value)));
    if (changed) this.v++;
    return changed;
  }
  replaceKnownSizeEntries(entries, estimate = this.j) {
    normalizeSize(estimate);
    let ordered = true;
    for (let i = 0; i < entries.length; i++) {
      const { index: index2, size } = entries[i];
      this.M(index2);
      normalizeSize(size);
      if (i && entries[i - 1].index >= index2) ordered = false;
    }
    if (!ordered) {
      const unique = /* @__PURE__ */ new Map();
      for (const e of entries)
        if (e.type === "measured" || unique.get(e.index)?.type !== "measured") unique.set(e.index, e);
      entries = [...unique.values()].sort((a, b) => a.index - b.index);
    }
    let root;
    let cursor = 0;
    for (let i = 0; i < entries.length; ) {
      const first = entries[i].index;
      root = merge(root, gap(first - cursor));
      let count = 1;
      while (count < CAPACITY && entries[i + count]?.index === first + count) count++;
      const cells = new Float64Array(count);
      for (let j = 0; j < count; j++) {
        const e = entries[i++];
        cells[j] = sampleSize(e.size, e.type === "measured");
      }
      root = merge(root, new Run(count, cells));
      cursor = first + count;
    }
    this.root = merge(root, gap(this.length - cursor));
    this.j = estimate;
    this.v++;
  }
  resize(length) {
    normalizeLength(length);
    const at = Math.min(length, this.length);
    this.splice(at, this.length - at, length - at);
  }
  splice(index2, remove, insert) {
    assertMutationRange(this.length, index2, remove, "splice");
    normalizeLength(insert);
    if (remove || insert) {
      this.root = replace(this.root, index2, remove, gap(insert));
      this.v++;
    }
  }
  invalidateRange(index2, count) {
    assertMutationRange(this.length, index2, count, "invalidateRange");
    this.splice(index2, count, count);
  }
  move(from, to, count) {
    assertMoveRange(this.length, from, to, count);
    if (!count || from === to) return;
    const [left, rest] = split(this.root, from);
    const [moved, right] = split(rest, count);
    const [before, after] = split(join(left, right), to);
    this.root = join(join(before, moved), after);
    this.v++;
  }
};
function passed(prefixSize, offset) {
  return prefixSize <= offset || Number.isFinite(prefixSize) && Number.isFinite(offset) && Math.abs(prefixSize - offset) <= Number.EPSILON * Math.max(1, Math.abs(prefixSize), Math.abs(offset)) * 16;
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

// src/core/renderScrollRange.ts
function getRenderScrollOffset(ctx, itemOffset, totalSize, startOffset = getStartOffsetAdjustment(ctx)) {
  const { state } = ctx;
  if (state.props.hasExternalScroll) return itemOffset;
  const end = totalSize - state.scrollLength;
  return itemOffset + startOffset > end ? Math.max(0, end) - startOffset : itemOffset;
}
function getRenderBufferMultiplier(state, scroll, drawDistance) {
  return state.props.hasExternalScroll && scroll < 0 || state.Aa === 1 || state.Aa === void 0 && scroll < Math.max(50, drawDistance) ? 1.5 : 0.5;
}
function getRenderViewportEnd(state, scroll, scrollStart, nativeScroll) {
  const overscroll = state.props.hasExternalScroll ? 0 : Math.max(0, -nativeScroll);
  return Math.max(scrollStart, scroll + state.scrollLength + overscroll);
}
function getBufferedRenderEnd(state, viewportEnd, scrollStart, bufferTop, bufferBottom, projection = 0) {
  const end = viewportEnd + bufferBottom + projection;
  return scrollStart >= 0 && scrollStart - bufferTop + projection < 0 && state.Va ? Math.max(end, state.scrollLength + bufferTop + bufferBottom + (state.props.estimatedItemSize ?? 0)) : end;
}

// src/core/fixedLayoutMaterialization.ts
function materializeLayoutStoreItem(ctx, store, index2, averageSizeMode, prepared) {
  const { state } = ctx;
  const existingKey = state.f[index2];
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
  if (itemType !== void 0 && store instanceof PrefixLayoutStore) {
    const average = state.qa[itemType];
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
  const didChange = store instanceof PrefixLayoutStore && store.findFirstUnknownIndex(index2) === index2 && materializeLayoutStoreItem(ctx, store, index2, "grow");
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
      const key2 = state.f[index2];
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
  const totalSize = getContentSize(ctx, true);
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
  if (!state.props.dataSource || !state.props.getItemType || !(store instanceof PrefixLayoutStore) || store.getEstimatedSize() === 0 || Object.keys(state.qa).length === 0) {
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
  if (params.O) offset += getContentSize(ctx) - getContentSize(ctx, false);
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
  return (scrollingTo.q || scrollingTo.index === getDataLength(ctx.state) - 1) && scrollingTo.viewPosition === 1;
}
function isIndexScrollTarget(ctx, scrollingTo) {
  return !scrollingTo.c || ctx.state.initialScroll !== void 0 && ctx.state.initialScroll.kind !== "offset";
}
function getCommittedWebEndOffset(ctx) {
  ctx.clearTemporaryScrollAdjust?.();
  return ctx.state.h.current?.getMaxScrollOffset?.();
}
function getCurrentTargetOffset(ctx, target, requested) {
  const { index: index2, viewOffset = 0, c: isInitialScroll, q: isScrollToEnd } = target;
  if (requested !== void 0 && target.precomputedWithViewOffset && !isInitialScroll) return requested;
  if (ctx.state.i && !isInitialScroll && target.O && isEndAlignedLastItemTarget(ctx, target)) {
    const end = getCommittedWebEndOffset(ctx);
    if (end !== void 0) return requested !== void 0 && !isScrollToEnd ? end : Math.max(0, end - viewOffset);
  }
  if (isScrollToEnd) return getEndTargetOffset(ctx, viewOffset);
  if (requested !== void 0) return clampScrollOffset(ctx, requested, target);
  if (target.kind === "end") return getScrollRangeEnd(ctx);
  const follows = isIndexScrollTarget(ctx, target);
  if (index2 !== void 0 && (follows || isEndAlignedLastItemTarget(ctx, target))) {
    const current = clampScrollIndex(index2, getDataLength(ctx.state));
    const position2 = getLayoutOffset(ctx, current);
    if (position2 !== void 0) return alignScrollTarget(ctx, target, position2, current);
  }
  if (follows) return alignScrollTarget(ctx, target, target.offset);
  return clampScrollOffset(ctx, target.targetOffset ?? target.offset - viewOffset, target);
}

// src/core/calculateOffsetForIndex.ts
function calculateOffsetForIndex(ctx, index2) {
  return getLayoutOffset(ctx, index2) ?? 0;
}

// src/core/doScrollParams.ts
function getNativeScrollPoint(ctx, offset, horizontal = ctx.state.props.horizontal) {
  const { state } = ctx;
  const committedMax = horizontal && true && state.i ? getCommittedWebEndOffset(ctx) : void 0;
  return horizontal ? {
    x: toNativeHorizontalOffset(
      state,
      offset,
      committedMax !== void 0 ? committedMax + state.scrollLength : Math.max(getContentSize(ctx), state.props.contentContainerMinSize ?? 0)
    ),
    y: 0
  } : { x: 0, y: offset };
}

// src/core/checkStructuralDataChange.ts
function checkStructuralDataChange(state, dataProp, previousData) {
  var _a;
  state.$ = void 0;
  if (!previousData || !dataProp || dataProp.length !== previousData.length) {
    return true;
  }
  const {
    f: idCache,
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
    state[_a = "$"] ?? (state[_a] = { byIndex: [], nextData: dataProp, V: previousData });
    state.$.byIndex[i] = equal ? 1 : 2;
    if (!equal) return true;
  }
  state.$ = void 0;
  const store = state.layout;
  return !!(state.props.getFixedItemSize && store && !store.everyKnownIndex((i) => previousData[i] === dataProp[i] || idCache[i] !== void 0));
}
function getDataComparison(state, data2) {
  const { V: previousData, $: existing } = state;
  if (!previousData) return;
  if (existing?.V === previousData && existing.nextData === data2) return existing;
  state.$ = { byIndex: [], nextData: data2, V: previousData };
  return state.$;
}

// src/core/shouldMaintainScrollAtEndOnDataChange.ts
function shouldMaintainScrollAtEndOnDataChange(state, didColumnsChange = state.D) {
  const {
    V: previousData,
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
  return state.m && !state.J && !state.b?.waiting && (!state.scrollingTo || state.scrollingTo.q);
}
function getScrollCorrectionMode(ctx, dataChanged, source) {
  const { state } = ctx;
  const follow = state.props.maintainScrollAtEnd;
  if ((state.i === "pending-animated" || state.i === "animated") && peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))
    return "defer";
  if (!follow || !canFollowEnd(state) || !peek$(ctx, "isFollowingEnd")) return "anchor";
  if (follow.animated) {
    if (state.e) return "defer";
  } else if (state.U || state.I !== void 0 || state.K || state.scrollingTo) {
    return "anchor";
  }
  const followsChange = dataChanged ? shouldMaintainScrollAtEndOnDataChange(state) : source === "item-size" ? follow.onItemLayout : source === "layout" && !follow.animated && follow.onLayout;
  if (!followsChange) return "anchor";
  return follow.animated || false ? "defer" : "end";
}
function getEndCorrection(ctx) {
  const { state } = ctx;
  const end = getScrollRangeEnd(ctx);
  if (state.scroll > end) state.scroll = state.g = end;
  return end - state.scroll;
}

// src/utils/getId.ts
function getId(state, index2) {
  if (!state.props.dataSource && !state.props.data) {
    return "";
  }
  const data2 = state.indexedData;
  const id = index2 < data2.getLength() ? data2.getKey(index2) : null;
  state.f[index2] = id;
  return id;
}

// src/core/packRows.ts
function spanArrayType(columns) {
  return columns < 256 ? Uint8Array : columns < 65536 ? Uint16Array : Float64Array;
}
function normalizeSpan(span2, columns) {
  return span2 !== void 0 && Number.isFinite(span2) ? Math.max(1, Math.min(columns, Math.round(span2))) : 1;
}
var PackedRows = class {
  constructor(length, columns, buffer) {
    this.first = [];
    const Width = spanArrayType(columns);
    this.row = new Uint32Array(length);
    this.column = new Width(length);
    this.span = buffer ?? new Width(length);
  }
  pack(columns, input, from = 0) {
    const { first, row, column: column2, span: span2 } = this;
    const start = first[from] ?? 0;
    first.length = from;
    let used = columns;
    for (let i = start; i < row.length; i++) {
      const width = normalizeSpan(typeof input === "function" ? input(i) : input[i], columns);
      if (used + width > columns) {
        first.push(i);
        used = 0;
      }
      row[i] = first.length - 1;
      column2[i] = used;
      span2[i] = width;
      used += width;
    }
  }
};

// src/core/RowLayoutStore.ts
var RowLayoutStore = class {
  constructor(options) {
    this.v = 0;
    this.p = /* @__PURE__ */ new Map();
    this.samples = new Samples();
    this.Ca = normalizeLength(options.length);
    this.j = normalizeSize(options.j);
    this.numColumns = normalizeNumColumns(options.numColumns);
    this.t = this.Na(options.spans);
    this.s = new PrefixLayoutStore(this.Oa(), this.j);
  }
  get spans() {
    return this.t?.span;
  }
  get length() {
    return this.Ca;
  }
  clearKnownSizes() {
    this.replaceKnownSizeEntries([]);
  }
  findIndexRangeAtOffsets(startOffset, endOffset) {
    const rowRange = this.s.findIndexRangeAtOffsets(startOffset, endOffset);
    return rowRange ? {
      end: this.Pa(rowRange.end),
      start: this.Da(rowRange.start)
    } : void 0;
  }
  forEachLayout(startIndex, endIndex, callback, maxOffset) {
    const start = Math.max(0, Math.trunc(startIndex));
    const end = Math.min(this.length - 1, Math.trunc(endIndex));
    if (!(start <= end)) return Infinity;
    return this.s.forEachLayout(
      this.getRowIndex(start),
      this.getRowIndex(end),
      (row, offset) => {
        const last = Math.min(end, this.Pa(row));
        for (let i = Math.max(start, this.Da(row)); i <= last; i++) {
          callback(i, offset, Math.abs(this.p.get(i) ?? this.j));
        }
      },
      maxOffset
    );
  }
  getColumn(index2) {
    this.M(index2);
    return (this.t?.column[index2] ?? index2 % this.numColumns) + 1;
  }
  getOffset(index2) {
    this.M(index2);
    return this.s.getOffset(this.getRowIndex(index2));
  }
  getSize(index2) {
    this.M(index2);
    return Math.abs(this.p.get(index2) ?? this.j);
  }
  getSpan(index2) {
    this.M(index2);
    return this.t?.span[index2] || 1;
  }
  getTotalSize() {
    return this.s.getTotalSize();
  }
  getMeasuredAverageSize() {
    return this.samples.count > 0 ? this.samples.sum / this.samples.count : void 0;
  }
  getPositiveMeasuredAverageSize() {
    return this.samples.positive > 0 ? this.samples.sum / this.samples.positive : void 0;
  }
  everyKnownIndex(matches) {
    for (const index2 of this.p.keys()) if (!matches(index2)) return false;
    return true;
  }
  findFirstUnmeasuredIndex(fromIndex = 0) {
    if (fromIndex < this.length && this.samples.count < this.length) {
      let row = this.s.findFirstUnmeasuredIndex(this.getRowIndex(fromIndex));
      while (row !== void 0) {
        for (let index2 = Math.max(fromIndex, this.Da(row)); index2 <= this.Pa(row); index2++) {
          if (!isMeasured(this.p.get(index2))) return index2;
        }
        row = this.s.findFirstUnmeasuredIndex(row + 1);
      }
    }
    return void 0;
  }
  getMeasuredCount() {
    return this.samples.count;
  }
  getEstimatedSize() {
    return this.j;
  }
  hasIndex(index2) {
    return index2 !== void 0 && Number.isInteger(index2) && index2 >= 0 && index2 < this.length;
  }
  replaceKnownSizeEntries(entries, estimatedSize = this.j) {
    const normalizedEstimate = normalizeSize(estimatedSize);
    const knownSizes = /* @__PURE__ */ new Map();
    const samples = new Samples();
    let ordered = true;
    for (const entry of entries) {
      const { index: index2, size, type } = entry;
      this.M(index2);
      const value = sampleSize(normalizeSize(size), type === "measured");
      if (index2 !== knownSizes.size) ordered = false;
      const old = ordered ? void 0 : knownSizes.get(index2);
      if (old !== void 0) {
        if (isMeasured(old) && !isMeasured(value)) continue;
        samples.add(old, -1);
      }
      samples.add(value, 1);
      knownSizes.set(index2, value);
    }
    this.j = normalizedEstimate;
    this.p = knownSizes;
    this.samples = samples;
    this.Qa(ordered && entries.length === this.length ? entries : void 0);
  }
  invalidateRange(index2, count) {
    assertMutationRange(this.length, index2, count, "invalidateRange");
    this.applyMutations([{ count, index: index2, layout: "invalidate", type: "update" }]);
  }
  Xa(index2, count, changedRows) {
    const end = index2 + count;
    const invalidate = (knownIndex) => {
      const entry = this.p.get(knownIndex);
      if (entry !== void 0) {
        this.p.delete(knownIndex);
        this.samples.add(entry, -1);
        changedRows?.add(this.getRowIndex(knownIndex));
      }
    };
    if (count < this.p.size) {
      for (let knownIndex = index2; knownIndex < end; knownIndex++) {
        invalidate(knownIndex);
      }
    } else {
      for (const knownIndex of this.p.keys()) {
        if (knownIndex >= index2 && knownIndex < end) {
          invalidate(knownIndex);
        }
      }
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
    let spans = this.t?.span;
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
      this.p.forEach((entry, index2) => {
        let dest = index2;
        for (let i = 0; dest >= first && i < operations.length; i++) {
          dest = transformIndex(dest, operations[i], true);
        }
        if (dest < 0) this.samples.add(entry, -1);
        else next.set(dest, entry);
      });
      this.p = next;
      this.Ca = length;
      if (spans) this.t = this.Na(spans, spans === this.spans ? 0 : void 0, spans);
      this.Qa();
    } else {
      if (retained < this.length || length > retained) this.mb(retained, length);
      let rows;
      for (const op of operations) {
        if (op.type === "update" && op.layout === "invalidate") {
          rows ?? (rows = /* @__PURE__ */ new Set());
          this.Xa(op.index, op.count, rows);
        }
      }
      if (rows) for (const row of rows) this.ra(row);
    }
    return first;
  }
  mb(retained, length) {
    if (retained < this.length) this.Xa(retained, this.length - retained);
    this.Ca = length;
    const boundary = Math.ceil(retained / this.numColumns);
    this.s.splice(boundary, this.s.length - boundary, this.Oa() - boundary);
    if (retained % this.numColumns) this.ra(boundary - 1);
    this.v++;
  }
  resize(length, spans, numColumns = this.numColumns, topologyInvalidationIndex) {
    normalizeLength(length);
    normalizeNumColumns(numColumns);
    const before = this.length;
    const sameColumns = numColumns === this.numColumns;
    const sameGrid = sameColumns && length === before;
    if (sameGrid && spans === this.spanInput && topologyInvalidationIndex === void 0) return;
    if (sameColumns && !spans && !this.t) {
      this.mb(Math.min(before, length), length);
      return;
    }
    if (length < before) this.Xa(length, before - length);
    this.Ca = length;
    this.numColumns = numColumns;
    if (sameGrid && spans && this.t && topologyInvalidationIndex !== void 0) {
      const at = Math.max(0, Math.min(length - 1, topologyInvalidationIndex));
      const row = Math.max(0, (this.t.row[at] ?? 0) - 1);
      this.Na(spans, row);
      if (length - this.Da(row) < this.p.size) {
        this.s.resize(this.Oa());
        for (let i = row; i < this.s.length; i++) this.ra(i);
        this.v++;
        return;
      }
    } else {
      this.t = this.Na(spans);
    }
    this.Qa();
  }
  setEstimatedSize(estimatedSize) {
    const normalizedSize = normalizeSize(estimatedSize);
    if (normalizedSize !== this.j) {
      this.j = normalizedSize;
      if (!this.p.size || this.p.size === this.length) {
        this.s.setEstimatedSize(normalizedSize);
        this.v++;
      } else this.Qa();
    }
  }
  setCachedSize(index2, size) {
    return this.write(index2, size, false);
  }
  setMeasuredSize(index2, size) {
    return this.write(index2, size, true);
  }
  write(index2, size, measured) {
    this.M(index2);
    const old = this.p.get(index2);
    if (!measured && isMeasured(old)) return false;
    const value = sampleSize(normalizeSize(size), measured);
    if (Object.is(old, value)) return false;
    if (old !== void 0) this.samples.add(old, -1);
    this.samples.add(value, 1);
    this.p.set(index2, value);
    return this.ra(this.getRowIndex(index2));
  }
  M(index2) {
    if (!this.hasIndex(index2)) {
      throw new RangeError(`RowLayoutStore index ${index2} is out of bounds for length ${this.length}`);
    }
  }
  Oa() {
    return this.t?.first.length ?? Math.ceil(this.length / this.numColumns);
  }
  Pa(rowIndex) {
    return this.t ? (this.t.first[rowIndex + 1] ?? this.length) - 1 : Math.min(this.length, (rowIndex + 1) * this.numColumns) - 1;
  }
  getRowIndex(index2) {
    return this.t?.row[index2] ?? Math.floor(index2 / this.numColumns);
  }
  Da(rowIndex) {
    return this.t?.first[rowIndex] ?? rowIndex * this.numColumns;
  }
  // Apply a staged override result only after every user callback has returned.
  applySpans(length, numColumns, start, values) {
    const current = this.t?.span;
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
      this.spanInput = this.t.span;
    }
  }
  Na(input, row, buffer) {
    this.spanInput = input;
    if (!input) return;
    const rows = row === void 0 ? new PackedRows(this.length, this.numColumns, buffer) : this.t;
    rows.pack(this.numColumns, input, row);
    return rows;
  }
  Qa(dense) {
    this.v++;
    this.s = new PrefixLayoutStore(this.Oa(), this.j);
    if (!this.p.size) return;
    const rows = [];
    if (this.p.size * 2 < this.length) {
      const sparseRows = /* @__PURE__ */ new Set();
      for (const index2 of this.p.keys()) sparseRows.add(this.getRowIndex(index2));
      for (const row of sparseRows) this.ra(row, rows);
    } else {
      for (let row = 0; row < this.s.length; row++) this.ra(row, rows, dense);
    }
    this.s.replaceKnownSizeEntries(rows);
  }
  ra(rowIndex, rows, dense) {
    const start = this.Da(rowIndex);
    const end = this.Pa(rowIndex);
    let knownCount = 0;
    let measuredCount = 0;
    let maxKnownSize = 0;
    for (let index2 = start; index2 <= end; index2++) {
      const value = dense ? sampleSize(dense[index2].size, dense[index2].type === "measured") : this.p.get(index2);
      if (value !== void 0) {
        knownCount++;
        if (isMeasured(value)) measuredCount++;
        maxKnownSize = Math.max(maxKnownSize, Math.abs(value));
      }
    }
    const count = end - start + 1;
    const measured = measuredCount === count;
    const known = knownCount === count || maxKnownSize > this.j;
    if (rows) {
      if (known) rows.push({ index: rowIndex, size: maxKnownSize, type: measured ? "measured" : "cached" });
      return false;
    }
    const changed = measured ? this.s.setMeasuredSize(rowIndex, maxKnownSize) : known ? this.s.setCachedSize(rowIndex, maxKnownSize) : this.s.clearKnownSize(rowIndex);
    if (changed) this.v++;
    return changed;
  }
};
function normalizeNumColumns(numColumns) {
  if (!Number.isInteger(numColumns) || numColumns < 1) {
    throw new RangeError(`RowLayoutStore numColumns must be a positive integer. Received ${numColumns}`);
  }
  return numColumns;
}

// src/core/setTotalSize.ts
function setTotalSize(ctx, totalSize, notifyTotalSize = true) {
  const state = ctx.state;
  const prevTotalSize = state.totalSize;
  if (state.Ya) {
    clearTimeout(state.Ya);
    state.Ya = void 0;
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
  const { pa: scrollHistory } = state;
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
  const lock = state.E;
  if (!lock) {
    return false;
  }
  if (Date.now() > lock.expiresAt) {
    state.E = void 0;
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
    if (snap && snap.indices === indices && snap.version === store.v && snap.contentSize === contentSize && snap.scrollLength === scrollLength && snap.rtlMode === rtlMode)
      return;
    store.snap = { contentSize, indices, rtlMode, scrollLength, version: store.v };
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
  const previous = state.f;
  state.f = [];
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
    const id = state.f[index2] ?? getId(state, index2);
    state.indexByKey.set(id, index2);
    if (ctx.xa.has(id)) notifyPosition$(ctx, id, store.getOffset(index2));
  }
  return { end, start };
}
function getMaterializeRange(state, fallbackStart, fallbackEnd) {
  const start = typeof state.startBuffered === "number" && state.startBuffered >= 0 ? state.startBuffered : fallbackStart;
  const end = typeof state.endBuffered === "number" && state.endBuffered >= start ? state.endBuffered : fallbackEnd;
  return { end, start };
}
function canLearnEstimate(state, average) {
  return !state.scrollLength || average <= 2 * state.scrollLength;
}
function flushLayoutStoreEstimate(ctx, estimatedSize, anchorIndex, options) {
  const state = ctx.state;
  const store = state.layout;
  let didFlush = false;
  if (store && store.length > 0 && canLearnEstimate(state, estimatedSize) && Math.abs(estimatedSize - store.getEstimatedSize()) > INITIAL_ESTIMATE_FLUSH_THRESHOLD) {
    const canCorrectAnchor2 = state.u && state.props.maintainVisibleContentPosition.size;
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
  const startNoBuffer = state.z;
  const endNoBuffer = state.R;
  if (store && !store._ && !state.scrollingTo && typeof startNoBuffer === "number" && typeof endNoBuffer === "number" && startNoBuffer >= 0 && endNoBuffer >= startNoBuffer) {
    let totalMeasuredSize = 0;
    let measuredCount = 0;
    let areAllVisibleSizesKnown = true;
    for (let index2 = startNoBuffer; index2 <= endNoBuffer; index2++) {
      const id = state.f[index2] ?? getId(state, index2);
      const size = state.l.get(id);
      if (size === void 0) {
        areAllVisibleSizesKnown = false;
        break;
      }
      if (size > 0 && !state.ga?.has(id)) {
        totalMeasuredSize += size;
        measuredCount++;
      }
    }
    if (areAllVisibleSizesKnown && measuredCount >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS) {
      const nextEstimate = totalMeasuredSize / measuredCount;
      store._ = true;
      store.Ba = 0;
      didFlush = flushLayoutStoreEstimate(ctx, nextEstimate, startNoBuffer, options);
    }
  }
  return didFlush;
}
function hasEnoughNewMeasurementsForPeriodicFlush(store) {
  return store.Ba >= PERIODIC_ESTIMATE_FLUSH_MIN_NEW_MEASUREMENTS;
}
function shouldDeferPeriodicEstimateFlush(state) {
  const recentScrollAge = state.Za > 0 ? Date.now() - state.Za : Number.POSITIVE_INFINITY;
  return !state.u || hasActiveInitialScroll(state) || !!state.ea || !!state.scrollingTo || !!state.b || !!state.r || !!state.B?.keys.size || hasActiveMVCPAnchorLock(state) || recentScrollAge < PERIODIC_ESTIMATE_FLUSH_DELAY || Math.abs(getScrollVelocity(state)) > PERIODIC_ESTIMATE_FLUSH_MAX_VELOCITY;
}
function getEstimateFlushAnchorIndex(state) {
  const dataLength = getDataLength(state);
  let anchorIndex;
  if (typeof state.ma === "number" && state.ma >= 0) {
    anchorIndex = state.ma;
  } else if (typeof state.z === "number" && state.z >= 0) {
    anchorIndex = state.z;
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
      store.Ba = 0;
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
    store._ = false;
    store.Ba = 0;
    store.Ja = void 0;
  }
}
function setLayoutStoreMeasuredSize(ctx, index2, size, notifyTotalSize = true, previousSize) {
  const store = ctx.state.layout;
  if (!store?.hasIndex(index2)) return;
  const previousCount = store.getMeasuredCount();
  previousSize ?? (previousSize = store.getSize(index2));
  const didChange = store.setMeasuredSize(index2, size);
  if (previousSize !== size || store.getMeasuredCount() !== previousCount) {
    store.Ba++;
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
  const { V: previousData, indexedData, f: idCache, props } = state;
  const { _: didFlushInitialEstimate } = store;
  const data2 = indexedData.array;
  const slots = Object.keys(idCache);
  const previous = !state.D && previousData !== data2 ? previousData : void 0;
  const fixed = props.getFixedItemSize;
  let changes;
  let keysMatch = true;
  if (previous && data2 && (fixed || didFlushInitialEstimate && props.hasReliableKeyExtractor && store.getMeasuredCount())) {
    let aligned = true;
    for (const slot of slots) {
      const i = Number(slot);
      if (i >= data2.length || previous[i] !== data2[i]) {
        aligned = false;
        if (!state.Ea) break;
      } else if (state.Ea && indexedData.getKey(i) !== idCache[i]) {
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
  const start = state.z ?? 0;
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
    const cachedSpans = store.spans?.length === dataLength && sameSpanInputs(store.Fa, cacheInput);
    const spanInvalidationIndex = state.sa;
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
      store.Fa = cacheInput;
      state.sa = void 0;
      return true;
    }
  } else if (store) {
    store.Fa = void 0;
  }
  return false;
}
function commitEstimateChange(ctx) {
  const store = ctx.state.layout;
  if (store && (store._ || store.getMeasuredCount() >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS && store.getPositiveMeasuredAverageSize())) {
    store.Wa = getLayoutStorePropEstimatedSize(ctx);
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
      if (!state.N?.batches || state.D) {
        const reuse = store.length === dataLength && state.props.overrideItemLayout && sameSpanInputs(store.Fa, getRowSpanCacheInput(state, peek$(ctx, "f" /* extraData */)));
        if (!reuse) store.Fa = void 0;
        store.resize(dataLength, reuse ? store.spans : void 0, state.props.numColumns);
      }
    } else {
      store.resize(dataLength);
    }
    if (estimatedSize !== store.Wa) {
      store.setEstimatedSize(estimatedSize);
    }
  } else {
    const geometry = rows ? new RowLayoutStore({
      j: estimatedSize,
      length: dataLength,
      numColumns: state.props.numColumns
    }) : new PrefixLayoutStore(dataLength, estimatedSize);
    store = createListLayout(geometry, estimatedSize);
    state.layout = store;
    if (state.l.size || state.sizes.size) seedLayoutStore(ctx);
  }
  store.Wa = estimatedSize;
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
  if (ctx.xa.size) {
    for (const key2 of ctx.xa.keys()) {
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
  const didFlush = store._;
  const previousIds = slots && resetLayoutIdentities(state);
  const { V: previousData, props, sizes, l: sizesKnown, indexByKey, f: idCache, $: pendingDataComparison } = state;
  slots ?? (slots = sizesKnown.size || sizes.size ? Object.keys(idCache) : []);
  const length = getDataLength(state);
  const { data: data2 } = props;
  const previous = previousData !== data2 && !state.Ea ? previousData : void 0;
  const compared = pendingDataComparison?.V === previous && pendingDataComparison?.nextData === data2 ? pendingDataComparison?.byIndex : void 0;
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
    store._ = didFlush;
    return true;
  }
  const fixed = previousIds && previous && !state.D && props.getFixedItemSize;
  const settled = didFlush && (entries.length > 0 || !!fixed);
  let estimate = settled ? void 0 : count >= INITIAL_ESTIMATE_FLUSH_MIN_MEASUREMENTS && canLearnEstimate(state, total / count) ? total / count : fixed ? void 0 : getLayoutStorePropEstimatedSize(ctx);
  const start = state.z;
  if (previousIds) store._ = settled;
  if (fixed && start != null && start > slots.length && start < length && (store.findFirstUnmeasuredIndex() ?? length) >= start) {
    const rows = store instanceof RowLayoutStore ? store.getRowIndex(start) : start;
    const size = store.getOffset(start);
    if (rows && size > 0) {
      estimate = size / rows;
      store._ = true;
    }
  }
  store.replaceKnownSizeEntries(entries, estimate);
  return true;
}

// src/utils/getItemSize.ts
function getKnownOrFixedItemSize(ctx, index2, key2) {
  const state = ctx.state;
  if (key2 === void 0 && state.props.dataSource && !state.G && !state.o) {
    key2 = state.f[index2];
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
var MVCP_ANCHOR_LOCK_TTL_MS = 300;
var MVCP_ANCHOR_LOCK_QUIET_PASSES_TO_RELEASE = 2;
function resolveAnchorLock(state, enableMVCPAnchorLock, mvcpData, now) {
  if (!enableMVCPAnchorLock) {
    state.E = void 0;
    return void 0;
  }
  const lock = state.E;
  if (!lock) {
    return void 0;
  }
  const isExpired = now > lock.expiresAt;
  const isMissing = state.indexByKey.get(lock.id) === void 0;
  if (isExpired || isMissing || !mvcpData) {
    state.E = void 0;
    return void 0;
  }
  return lock;
}
function updateAnchorLock(state, params) {
  {
    const { anchorId, anchorPosition, dataChanged, now, positionDiff } = params;
    const enableMVCPAnchorLock = !!dataChanged || !!state.E;
    const mvcpData = state.props.maintainVisibleContentPosition.data;
    if (!enableMVCPAnchorLock || !mvcpData || state.scrollingTo || !anchorId || anchorPosition === void 0) {
      return;
    }
    const existingLock = state.E;
    const quietPasses = !dataChanged && Math.abs(positionDiff) <= MVCP_POSITION_EPSILON && existingLock?.id === anchorId ? existingLock.quietPasses + 1 : 0;
    if (!dataChanged && quietPasses >= MVCP_ANCHOR_LOCK_QUIET_PASSES_TO_RELEASE) {
      state.E = void 0;
      return;
    }
    state.E = {
      expiresAt: now + MVCP_ANCHOR_LOCK_TTL_MS,
      id: anchorId,
      position: anchorPosition,
      quietPasses
    };
  }
}
function prepareMVCP(ctx, dataChanged, adjustmentSource, prependedCount = 0, idsInView = ctx.state.ha) {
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
  const anchorCandidateIds = prefersTrailingAnchor && true ? [...idsInView].reverse() : idsInView;
  const now = Date.now();
  const enableMVCPAnchorLock = (!!dataChanged || !!state.E);
  const scrollingTo = state.scrollingTo;
  if (scrollingTo?.key !== void 0) {
    const nextIndex = state.indexByKey.get(scrollingTo.key);
    if (nextIndex !== void 0) scrollingTo.index = nextIndex;
  }
  if (dataChanged && state.b?.pendingEnd && scrollingTo === void 0) {
    state.E = void 0;
    return void 0;
  }
  const anchorLock = resolveAnchorLock(state, enableMVCPAnchorLock, mvcpData, now) ;
  let prevPosition;
  let targetId;
  const idsInViewWithPositions = [];
  const scrollTarget = scrollingTo?.index;
  const scrollingToViewPosition = scrollingTo?.viewPosition;
  const isEndAnchoredScrollTarget = scrollTarget !== void 0 && getDataLength(state) > 0 && scrollTarget >= getDataLength(state) - 1 && (scrollingToViewPosition ?? 0) > 0;
  if (dataChanged && state.K?.sizeOnly) {
    state.K = void 0;
  }
  const explicitAnchor = state.K;
  const shouldMVCP = !!explicitAnchor || (dataChanged ? mvcpData : mvcpScroll);
  const indexByKey = state.indexByKey;
  const prevScroll = state.scroll;
  getContentSize(ctx);
  if (shouldMVCP) {
    if (explicitAnchor && scrollTarget === void 0) {
      targetId = explicitAnchor.key;
      prevPosition = state.scroll - explicitAnchor.offset;
    } else if (anchorLock && scrollTarget === void 0) {
      targetId = anchorLock.id;
      prevPosition = anchorLock.position;
    } else if (scrollTarget !== void 0) {
      targetId = scrollingTo?.key ?? getId(state, scrollTarget);
    } else if (idsInView.length > 0 && state.u && !dataChanged) {
      targetId = anchorCandidateIds.find((id) => indexByKey.get(id) !== void 0);
    }
    if (dataChanged && idsInView.length > 0 && state.u) {
      for (const id of anchorCandidateIds) {
        const index2 = indexByKey.get(id);
        if (index2 !== void 0) {
          const previousSourcePosition = state.N?.anchors?.get(id);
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
        prevPosition = state.N?.anchors?.get(targetId) ?? getLayoutOffset(ctx, targetIndex);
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
      const shouldValidateLockedAnchor = dataChanged && mvcpData && scrollTarget === void 0 && targetId !== void 0 && anchorLock?.id === targetId && shouldRestorePosition !== void 0;
      if (shouldValidateLockedAnchor && targetId !== void 0) {
        const index2 = indexByKey.get(targetId);
        if (index2 !== void 0) {
          const item = getDataItem(state, index2);
          skipTargetAnchor = item === void 0 || !shouldRestorePosition(item, index2, data2);
          if (skipTargetAnchor && anchorLock?.id === targetId) {
            state.E = void 0;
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
      if (!skipTargetAnchor && targetId !== void 0 && prevPosition !== void 0) {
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
              state.g = maxScroll;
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
      updateAnchorLock(state, {
        anchorId: anchorIdForLock,
        anchorPosition: anchorPositionForLock,
        dataChanged,
        now,
        positionDiff
      });
      const mode2 = getScrollCorrectionMode(ctx, dataChanged, adjustmentSource);
      if (mode2 === "end") positionDiff = getEndCorrection(ctx);
      if (Math.abs(positionDiff) > MVCP_POSITION_EPSILON) {
        if (mode2 === "defer") return;
        const isDataAdjustment = dataChanged && mvcpData;
        const autoscrollToStart = isDataAdjustment && autoscrollToTopThreshold !== void 0 && mode2 !== "end" && !state.scrollingTo && !hasNativeScrollToStart(ctx) && state.h.current?.isScrollInRange?.() !== false && getObservedScrollOffset(ctx, prevScroll) <= autoscrollToTopThreshold;
        requestAdjust(ctx, positionDiff, isDataAdjustment ? "data" : adjustmentSource);
        if (autoscrollToStart) {
          state.a.frame(() => {
            if (!state.scrollingTo && !state.b?.pendingEnd && !hasNativeScrollToStart(ctx)) {
              state.E = void 0;
              ctx.scrollTo({ animated: true, offset: 0 });
            }
          }, "u" /* mvcpAutoscrollToStart */);
        }
      }
    };
  }
}

// src/utils/isInMVCPActiveMode.ts
function isInMVCPActiveMode(state) {
  return state._a || hasActiveMVCPAnchorLock(state);
}

// src/core/updateScroll.ts
function isWebScrollAwayFromEnd(ctx, newScroll, previousComparableScroll, previousNativeScroll) {
  const { state } = ctx;
  const { scrollingTo } = state;
  return newScroll < previousComparableScroll - 1 && !state.r && (!scrollingTo || (scrollingTo.c || scrollingTo.q) && newScroll < getIssuedOffset(scrollingTo) - 1) && (!hasActiveInitialScroll(state) && !scrollingTo || newScroll < (previousNativeScroll ?? newScroll) - 1);
}
function interruptIfScrolledAway(ctx, observed, maximum) {
  const { scroll, ca: lastNativeScroll } = ctx.state;
  const comparable = Math.min(scroll, lastNativeScroll ?? observed, maximum ?? scroll);
  if (!isWebScrollAwayFromEnd(ctx, observed, comparable, lastNativeScroll)) return false;
  ctx.interruptUserScroll();
  return true;
}
function updateScroll(ctx, newScroll, forceUpdate, options) {
  const state = ctx.state;
  const { za: ignoreScrollFromMVCP, tb: lastScrollAdjustForHistory, w: scrollAdjustHandler, pa: scrollHistory, scrollingTo } = state;
  const prevScroll = state.scroll;
  if (options?.markHasScrolled !== false) {
    state.ba = true;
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
  state.tb = adjust;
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
      state.qb = true;
      return;
    }
  }
  state.scroll = newScroll;
  state.Za = currentTime;
  const previousComparableScroll = options?.fromNativeScrollEvent && newScroll < prevScroll ? Math.min(prevScroll, state.h.current?.getMaxScrollOffset?.() ?? prevScroll) : prevScroll;
  const scrollDelta = Math.abs(newScroll - prevScroll);
  if (scrollDelta > 1) resumeJumpBuffer(state);
  const isUserScrollEvent = !!options?.fromNativeScrollEvent && scrollDelta > 0.1 && (!hasActiveInitialScroll(state) && Math.abs(newScroll - previousComparableScroll) > 0.1) && !adjustChanged && scrollingTo === void 0 && !state.r;
  if (isUserScrollEvent && !options?.nativeGeometryChanged) {
    state.Aa = newScroll > prevScroll ? 1 : -1;
  }
  const didCancelMaintainScrollAtEnd = !!(state.i || state.e || peek$(ctx, "isFollowingEnd")) && (!!options?.fromNativeScrollEvent && isWebScrollAwayFromEnd(ctx, newScroll, previousComparableScroll, options.previousNativeScroll) );
  if (didCancelMaintainScrollAtEnd) {
    {
      ctx.interruptUserScroll();
    }
  }
  if (isUserScrollEvent) {
    state.K = void 0;
    if (!state.U && !state.Y && state.I === void 0 && newScroll > prevScroll && getContentSize(ctx) - newScroll - state.scrollLength <= 1) {
      state.J = false;
      if (state.props.maintainScrollAtEnd) set$(ctx, "isFollowingEnd", true);
    }
  }
  const pendingStartEdgeSeek = state.Z;
  let allowedEdge;
  if (options?.fromNativeScrollEvent && pendingStartEdgeSeek) {
    pendingStartEdgeSeek.observedOffset = newScroll;
    allowedEdge = takeStartEdgeSeekAllowance(ctx);
  } else if (isUserScrollEvent) {
    allowedEdge = beginReachedEdgeUserScroll(ctx, newScroll - prevScroll);
  }
  const didResolvePendingNativeMVCPAdjust = false;
  const scrollLength = state.scrollLength;
  const isLargeUserScrollJump = scrollLength > 0 && scrollingTo === void 0 && scrollDelta > scrollLength && !state.r;
  const shouldUpdate = isInMVCPActiveMode(state) || state.scroll !== state.ub || !!state.na || state.props.stickyHeaderIndicesArr.length > 0 || didResolvePendingNativeMVCPAdjust || didCancelMaintainScrollAtEnd || allowedEdge !== void 0 || options?.nativeGeometryChanged || forceUpdate;
  const scrollVelocity = shouldUpdate || state.props.adaptiveRender ? getScrollVelocity(state) : 0;
  updateAdaptiveRender(ctx, scrollVelocity, { forceLight: isLargeUserScrollJump });
  if (shouldUpdate) {
    state.ub = state.scroll;
    state.qb = false;
    if (scrollingTo?.animated && options?.fromNativeScrollEvent) {
      state.nb = scrollDelta;
    }
    const runCalculateItems = () => {
      const calculateItemsParams = {
        doMVCP: scrollingTo !== void 0,
        scrollVelocity
      };
      if (options?.preparingIndex) calculateItemsParams.preparingIndex = true;
      if (isLargeUserScrollJump) {
        calculateItemsParams.drawDistanceMode = "visible-first";
        options?.previousNativeScroll;
      }
      state.C?.(calculateItemsParams);
      checkThresholds(ctx, allowedEdge);
    };
    if (isLargeUserScrollJump) {
      state.E = void 0;
      state.r = void 0;
      state.B = { keys: /* @__PURE__ */ new Set() };
      state.a.cancel("v" /* mvcpRecalculate */);
      if (options?.fromLayoutClamp) runCalculateItems();
      else ReactDOM.flushSync(runCalculateItems);
      scheduleFullDrawDistancePrewarm(ctx);
    } else {
      runCalculateItems();
    }
    !!state.e || !!state.props.maintainScrollAtEnd?.onDataChange;
    state._a = false;
  } else {
    checkThresholds(ctx, allowedEdge);
  }
}

// src/core/cancelScroll.ts
function cancelScroll(ctx, stopAnimation = true, commitAdjust = true, inputDelta = 0, cancelledOffset) {
  const { state } = ctx;
  const observed = cancelledOffset ?? getObservedScrollOffset(
    ctx,
    (peek$(ctx, "c" /* scrollAdjustPending */) ? state.g : void 0)
  );
  const wasAnimating = cancelledOffset !== void 0 || !!state.scrollingTo?.animated || !!state.b?.stopAnimation;
  const stopped = wasAnimating && stopAnimation;
  const stopOffset = stopped && inputDelta ? clampScrollOffset(ctx, observed + inputDelta) : observed;
  releaseScrollOwners(ctx, true);
  state.g = stopOffset;
  const ignoreScrollFromMVCP = state.za;
  if (peek$(ctx, "c" /* scrollAdjustPending */)) state.za = void 0;
  updateScroll(ctx, stopOffset, true, { markHasScrolled: false });
  state.za = ignoreScrollFromMVCP;
  if (stopped) stopScrollAnimation(ctx, observed, inputDelta);
  if (commitAdjust) state.w.commitPendingAdjust();
  else state.w.supersedePendingAdjust();
  return stopped;
}
function stopScrollAnimation(ctx, observed = getObservedScrollOffset(ctx), inputDelta = 0) {
  const { state } = ctx;
  const scroller = state.h.current;
  const offset = observed + inputDelta;
  const x = !state.props.horizontal ? 0 : inputDelta ? getNativeScrollPoint(ctx, offset).x : scroller?.getCurrentScrollOffset?.() ?? getNativeScrollPoint(ctx, observed).x;
  scroller?.scrollTo({ animated: false, x, y: state.props.horizontal ? 0 : offset });
}
function releaseScrollOwners(ctx, supersedeInitial) {
  const { state } = ctx;
  cancelNativeScrollToStart(ctx);
  interruptMaintainScrollAtEnd(ctx);
  cancelImperativeScroll(state);
  state.P = void 0;
  state.K = void 0;
  if (supersedeInitial) supersedeInitialScroll(ctx);
  clearPreservedInitialScrollTarget(state);
  syncScrollActive(ctx);
}
function interruptUserScroll(ctx, inputDelta = 0, cancelledAnimationOffset) {
  if (cancelledAnimationOffset !== void 0 || ctx.state.scrollingTo || ctx.state.b?.waiting || ctx.state.initialScroll && !ctx.state.m) {
    return cancelScroll(ctx, true, true, inputDelta, cancelledAnimationOffset) && inputDelta !== 0;
  }
  releaseScrollOwners(ctx, false);
  return false;
}

// src/core/scrollRequestTracker.ts
function startScrollRequest(ctx, resolve, isInternal = false) {
  const { state } = ctx;
  const previous = state.b;
  const request = { resolve, waiting: true };
  if (!isInternal) {
    state.Z = void 0;
    if (state.scrollingTo?.animated) {
      request.stopAnimation = true;
      cancelScroll(ctx, false, false);
    } else {
      if (previous?.stopAnimation) {
        request.stopAnimation = true;
        request.motionOrigin = previous.motionOrigin;
        request.ua = previous.ua;
      }
    }
    state.a.cancel("d" /* appScrollRearm */);
    state.P = void 0;
    state.K = void 0;
    state.B = void 0;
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
      state.w.commitPendingAdjust();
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
  if (hasNativeScrollToStart(ctx)) return false;
  if (interruptIfScrolledAway(ctx, getObservedScrollOffset(ctx), state.h.current?.getMaxScrollOffset?.()))
    return false;
  if (state.U || state.I !== void 0 || state.h.current?.isScrollInRange?.() === false) {
    finishMaintainScrollAtEnd(ctx);
    return false;
  }
  const {
    u: didContainersLayout,
    m: didFinishInitialScroll,
    r: pendingNativeMVCPAdjust,
    props: { maintainScrollAtEnd }
  } = state;
  const initialEndScrollOwnsViewport = state.scrollingTo?.c || !didFinishInitialScroll && !state.scrollingTo && didContainersLayout && state.initialScroll && state.initialScroll.kind !== "offset" && !state.initialScroll.bootstrap && state.initialScroll.completion;
  if (initialEndScrollOwnsViewport && maintainScrollAtEnd && !state.J && !state.b?.waiting && isEndOfContentTarget(state.initialScroll, getDataLength(state))) {
    state.e = true;
    return false;
  }
  const immediate = options?.immediate && true && !maintainScrollAtEnd?.animated;
  const isWithinMaintainScrollAtEndThreshold = peek$(ctx, "isWithinMaintainScrollAtEndThreshold");
  const isReplayingPendingMaintain = !!state.e;
  const shouldMaintainScrollAtEnd = !!(canFollowEnd(state) && (peek$(ctx, "isFollowingEnd") || isWithinMaintainScrollAtEndThreshold || isReplayingPendingMaintain || state.scrollingTo?.q) && maintainScrollAtEnd);
  if (!shouldMaintainScrollAtEnd) {
    if (pendingNativeMVCPAdjust) state.e = false;
    else finishMaintainScrollAtEnd(ctx);
    return false;
  }
  set$(ctx, "isFollowingEnd", true);
  if (!state.scrollingTo || true) {
    const scroller = state.h.current;
    const nativeMax = scroller?.getMaxScrollOffset?.();
    const observed = scroller?.getCurrentScrollOffset?.();
    if (nativeMax !== void 0 && observed !== void 0 && nativeMax < state.scroll - 1 && Math.abs(observed - nativeMax) <= 1) {
      state.e = true;
      state.g = observed;
      updateScroll(ctx, observed, true, { fromLayoutClamp: true, markHasScrolled: false });
    }
  }
  if (options?.prepareOnly) return true;
  const anchorIndex = state.props.anchoredEndSpace?.anchorIndex;
  const dataLength = getDataLength(state);
  if (!didContainersLayout || // Wait for the anchored tail to be measured.
  anchorIndex !== void 0 && anchorIndex >= 0 && anchorIndex < dataLength && !areKnownOrFixedItemSizesAvailable(ctx, anchorIndex, dataLength - 1) || // Native MVCP must finish its clamp before end following takes ownership.
  pendingNativeMVCPAdjust) {
    state.e = true;
    return false;
  }
  if (state.scrollingTo || state.b) {
    if (options?.immediate && !maintainScrollAtEnd.animated && state.scrollingTo?.q && !state.scrollingTo.animated) {
      state.e = false;
      ctx.scrollToEnd({ animated: false, viewOffset: state.scrollingTo.viewOffset });
      return true;
    }
    state.e = true;
    return false;
  }
  state.e = false;
  const contentSize = getContentSize(ctx);
  if (contentSize < state.scrollLength) {
    state.scroll = clampScrollOffset(ctx, 0);
  }
  if (!state.i || immediate && (state.i === "pending-instant" || state.i === "instant")) {
    const pendingState = maintainScrollAtEnd.animated ? "pending-animated" : "pending-instant";
    const activeState = maintainScrollAtEnd.animated ? "animated" : "instant";
    const scrollAtRequest = state.scroll;
    state.i = pendingState;
    const run = () => {
      if (state.i !== pendingState) return;
      if (state.U || state.I !== void 0 || state.h.current?.isScrollInRange?.() === false || // Layout may move the end beyond the threshold. Only web offset changes
      // cancel here; native user input is canceled by its drag handler.
      !isReplayingPendingMaintain && !peek$(ctx, "isWithinMaintainScrollAtEndThreshold") && true && state.scroll !== scrollAtRequest) {
        finishMaintainScrollAtEnd(ctx);
      } else if (state.scrollingTo || state.b) {
        state.e = true;
        state.i = void 0;
      } else {
        state.i = activeState;
        const scrollPromise = runScrollIfIdle(
          ctx,
          () => ctx.scrollToEnd({ animated: maintainScrollAtEnd.animated, viewOffset: options?.viewOffset })
        );
        void scrollPromise.then(() => {
          if (state.i === activeState && !state.scrollingTo && !state.b) {
            if (state.e) {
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
  false) {
    state.e = true;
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
    state.pa.length = 0;
    replaceScrollTarget(state);
    syncScrollActive(ctx);
    {
      state.w.commitPendingAdjust(scrollingTo);
    }
    const complete = () => {
      if (waitForCompletionFrame) {
        if (request && state.b !== request) return;
        detachScrollRequest(state, request)?.();
        syncScrollActive(ctx);
      } else {
        resolve?.();
      }
      if (state.e) {
        state.i = void 0;
        doMaintainScrollAtEnd(ctx, {
          immediate: !!scrollingTo.c,
          viewOffset: scrollingTo.q ? scrollingTo.viewOffset : void 0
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
    if (scrollingTo.deferJumpBuffer && state.props.drawDistance > INITIAL_DRAW_DISTANCE) {
      state.fa = 0;
      scheduleFullDrawDistancePrewarm(ctx, true);
    }
    recalculateSettledScroll(ctx);
    complete();
  }
}

// src/core/checkFinishedScroll.ts
var SILENT_INITIAL_SCROLL_RETRY_DELAY_MS = 16;
function getLanding(ctx, target) {
  const { state } = ctx;
  const webInitial = target.c;
  const scroll = webInitial ? getObservedScrollOffset(ctx, state.g) : state.g;
  const offset = getCurrentTargetOffset(ctx, target);
  const indexed = isIndexScrollTarget(ctx, target) && state.layout?.hasIndex(target.index);
  const issued = getIssuedOffset(target);
  const adjusted = offset + state.w.getAdjust();
  const allowAdjust = !webInitial && !indexed && (!target.animated || false);
  const waitingForEnd = false;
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
  if (target.animated && !target.c && Math.abs(ctx.state.g - getIssuedOffset(target)) >= 2)
    return;
  scheduledWork.frame(() => checkFinishedScrollFrame(ctx), "g" /* checkFinishedScrollFrame */);
}
function checkFinishedScrollFrame(ctx, settled = false) {
  const { state } = ctx;
  const { scrollingTo: target, a: scheduledWork, g: scrollPending } = state;
  if (!target || false) return;
  const { aligned, indexed, issued, moved, offset } = getLanding(ctx, target);
  const animated = target.animated && !target.c;
  if (animated && moved) {
    return;
  }
  if (!aligned || target.c && !state.ba && offset > 1) return;
  finishScrollTo(ctx);
}
function retryScroll(ctx, target, offset, animated = false) {
  if (!target.c) target.targetOffset = offset;
  ctx.state.h.current?.scrollTo({ animated, ...getNativeScrollPoint(ctx, offset) });
}
function hasPendingInitialOffset(state) {
  return !state.m && (state.initialScroll?.completion?.pendingOffset ?? 0) > 1;
}
function canFinishInitial(ctx, target) {
  if (!target.c) return false;
  const { state } = ctx;
  if (state.g <= 1 && getDataLength(state) > 0 && getContentSize(ctx) <= state.scrollLength) return true;
  const initial = state.initialScroll;
  const offset = getIssuedOffset(target);
  return !target.animated && state.u && (!initial || initial.kind === "offset") && (state.ba || !initial?.completion?.Ra) && offset > 1 && Math.abs(state.scroll - offset) <= 1 && Math.abs(state.g - offset) <= 1 && (target.waitForInitialScrollCompletionFrame || hasPendingInitialOffset(state));
}
function initialRetryOffset(ctx, target, landing = getLanding(ctx, target)) {
  const { state } = ctx;
  const completion = state.initialScroll?.completion;
  const offset = landing.offset ;
  if (completion?.pendingOffset !== void 0) completion.pendingOffset = offset;
  return offset;
}
function checkFinishedScrollFallback(ctx) {
  const { state } = ctx;
  const { a: scheduledWork, scrollingTo: target, gb: geometry } = state;
  if (!target || scheduledWork.has("f" /* checkFinishedScrollFallback */) || false) {
    return;
  }
  const silent = target.c && state.initialScroll?.completion?.Ra && !state.ba;
  const nativeRequest = false;
  let checks = 0;
  let previousScroll = state.g;
  const schedule = (delay) => {
    if (state.scrollingTo === target) scheduledWork.timeout(check, delay, "f" /* checkFinishedScrollFallback */);
  };
  const check = () => {
    if (state.scrollingTo !== target) return;
    const landing = getLanding(ctx, target);
    const { aligned, indexed, moved, offset } = landing;
    const following = target.q && state.i;
    const progress = target.animated && following === "animated" && Math.abs(state.g - previousScroll) > 0.1;
    previousScroll = state.g;
    const moving = nativeRequest;
    if ((progress || moving) && (!aligned || moved || scheduledWork.has("g" /* checkFinishedScrollFrame */))) {
      checks = 0;
      return schedule(100);
    }
    const pending = !state.ba && hasPendingInitialOffset(state);
    const exhausted = ++checks > (pending && !silent ? 20 : 5);
    const silentLanding = false;
    state.initialScroll?.completion;
    if (exhausted || silentLanding || state.ba && (!target.c || aligned) || canFinishInitial(ctx, target)) {
      {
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
  const slow = target.c || !state.u;
  schedule(slow ? USER_MOMENTUM_STALL_TIMEOUT_MS : 100);
}

// src/core/doScrollTo.ts
var SCROLL_END_IDLE_MS = 80;
var SCROLL_END_MAX_MS = 1500;
var SMOOTH_SCROLL_DURATION_MS = 320;
var SCROLL_LANDING_MAX_RETRIES = 3;
var SCROLL_LANDING_SNAP_DISTANCE = 50;
var prepareScroll = (_ctx, _target, dispatch) => dispatch(false);
function doScrollTo(ctx, params) {
  const { state } = ctx;
  const { scrollingTo: target, a: scheduledWork } = state;
  const { offset, horizontal = false } = params;
  const animated = !!params.animated;
  scheduledWork.cancel("x" /* platformScrollCompletion */);
  const scroller = state.h.current;
  if (!scroller?.getScrollableNode()) return;
  scroller.scrollTo({ animated, ...getNativeScrollPoint(ctx, offset, horizontal) });
  if (state.scrollingTo !== target) return;
  if (!animated) state.scroll = offset;
  if (!target) return;
  const readOffset = () => readScrollOffset(state, scroller, horizontal);
  const reachable = (value) => Math.max(0, Math.min(value, scroller.getMaxScrollOffset?.() ?? Infinity));
  const issued = animated ? reachable(offset) : offset;
  const afterWrite = readOffset();
  if (!animated && target.q && afterWrite < offset - EDGE_POSITION_EPSILON && Math.abs(afterWrite - reachable(offset)) <= EDGE_POSITION_EPSILON) {
    state.ca = afterWrite;
  }
  const smooth = animated && !(Math.abs(afterWrite - issued) <= EDGE_POSITION_EPSILON);
  const verify = (scrollEnd = false) => {
    if (state.scrollingTo !== target) return;
    const current = readOffset();
    if (!smooth && interruptIfScrolledAway(ctx, current, scroller.getMaxScrollOffset?.())) return;
    const resolved = getCurrentTargetOffset(ctx, target);
    if (target.c) {
      if (!smooth && Math.abs(current - resolved) > EDGE_POSITION_EPSILON)
        return checkFinishedScrollFallback(ctx);
    } else {
      const adjust = target.index === void 0 ? 0 : state.w.getUnsupersededPendingAdjust();
      const landing = reachable(resolved - adjust);
      const distance = Math.abs(current - landing);
      if (scrollEnd && distance > EDGE_POSITION_EPSILON && Math.abs(current - issued) > EDGE_POSITION_EPSILON)
        return;
      const landed = smooth ? distance <= EDGE_POSITION_EPSILON && Math.abs(issued - landing) <= EDGE_POSITION_EPSILON : !(distance > EDGE_POSITION_EPSILON);
      if (!landed) return retryLanding(ctx, target, current, landing, animated ? void 0 : afterWrite);
    }
    if (state.Z && Number.isFinite(current)) state.Z.observedOffset = current;
    finishScrollTo(ctx);
  };
  if (smooth) listenForScrollEnd(ctx, scroller, verify);
  else scheduledWork.frame(verify, "x" /* platformScrollCompletion */);
}
function retryLanding(ctx, scrollingTo, currentOffset, landingOffset, afterInstantWrite) {
  const retries = (scrollingTo.landingRetries ?? 0) + 1;
  const madeProgress = scrollingTo.landingRetryFrom === void 0 || Math.abs(currentOffset - scrollingTo.landingRetryFrom) > EDGE_POSITION_EPSILON;
  if (afterInstantWrite !== void 0 && !madeProgress && Math.abs(afterInstantWrite - landingOffset) > EDGE_POSITION_EPSILON && Math.abs(landingOffset - getIssuedOffset(scrollingTo)) <= EDGE_POSITION_EPSILON) {
    if (ctx.state.b?.waiting) finishScrollTo(ctx);
    else cancelScroll(ctx, false);
    return;
  }
  const isLastRetry = retries >= SCROLL_LANDING_MAX_RETRIES || !madeProgress;
  const index2 = scrollingTo.index === void 0 ? void 0 : clampScrollIndex(scrollingTo.index, getDataLength(ctx.state));
  ctx.scrollTo({
    ...scrollingTo,
    animated: !!scrollingTo.animated && !isLastRetry && Math.abs(landingOffset - currentOffset) > SCROLL_LANDING_SNAP_DISTANCE,
    landingRetries: retries,
    landingRetryFrom: currentOffset,
    ...index2 !== void 0 ? {
      index: index2,
      itemSize: getItemSizeAtIndex(ctx, index2),
      // The landing already accounts for the current extent, alignment and pending adjustment.
      offset: landingOffset,
      precomputedWithViewOffset: true
    } : {}
  });
}
function listenForScrollEnd(ctx, scroller, verify) {
  const node = scroller.getScrollEventTarget?.();
  if (!node) return finishScrollTo(ctx);
  const supportsScrollEnd = "onscrollend" in node;
  const maxTimeout = setTimeout(verify, SCROLL_END_MAX_MS);
  let idleTimeout = supportsScrollEnd ? void 0 : setTimeout(verify, SMOOTH_SCROLL_DURATION_MS);
  const onScroll2 = () => {
    clearTimeout(idleTimeout);
    idleTimeout = setTimeout(verify, SCROLL_END_IDLE_MS);
  };
  const onScrollEnd = () => verify(true);
  node.addEventListener("scroll", onScroll2);
  if (supportsScrollEnd) node.addEventListener("scrollend", onScrollEnd);
  ctx.state.a.register("x" /* platformScrollCompletion */, () => {
    node.removeEventListener("scroll", onScroll2);
    if (supportsScrollEnd) node.removeEventListener("scrollend", onScrollEnd);
    clearTimeout(idleTimeout);
    clearTimeout(maxTimeout);
  });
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
    O: isEndOfContentTarget(initialScroll, getDataLength(ctx.state))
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
  const approach = 0;
  const start = Math.max(0, itemOffset + Math.min(0, approach));
  return { end: Math.max(start, itemOffset + ctx.state.scrollLength + Math.max(0, approach)), itemOffset, start };
}
function pinScrollTargetRenderRange(ctx, target, targetOffset) {
  const { state } = ctx;
  const { end, itemOffset, start } = getScrollTargetViewport(ctx, target, targetOffset);
  const didChangePrefix = !target.animated && target.index === void 0 && target.O && getDistanceFromStart(ctx, target.offset) <= EDGE_POSITION_EPSILON && materializeStartSeekPrefix(ctx, { itemOffset, targetOffset });
  const materialized = materializeFixedLayoutStoreRangeAtOffsets(ctx, start, end);
  if (target.q) {
    prepareEndScroll(ctx, target);
  } else if (didChangePrefix || materialized.didChange) {
    syncLayoutStoreState(ctx);
  }
  if (target !== state.scrollingTo) return;
  state.da = materialized.range;
  if (materialized.range) state.k = void 0;
}
function scrollTo(ctx, params) {
  const state = ctx.state;
  cancelNativeScrollToStart(ctx);
  const { noScrollingTo, forceScroll, ...scrollTarget } = params;
  const { animated, c: isInitialScroll, offset: rawOffset, precomputedWithViewOffset } = scrollTarget;
  const { horizontal } = state.props;
  const requestedOffset = precomputedWithViewOffset || scrollTarget.q ? rawOffset : calculateOffsetWithOffsetPosition(ctx, rawOffset, scrollTarget);
  const shouldPreserveRawInitialOffsetRequest = !!isInitialScroll && state.initialScroll?.kind === "offset";
  const destination = getCurrentTargetOffset(ctx, scrollTarget, requestedOffset);
  state.pa.length = 0;
  state.nb = 0;
  const target = noScrollingTo ? void 0 : Object.assign(scrollTarget, { targetOffset: destination });
  replaceScrollTarget(state, noScrollingTo ? state.scrollingTo : target);
  const prepareIndex = target?.index !== void 0 && target.landingRetries === void 0 && !!state.props.getFixedItemSize;
  if (target) {
    state.Z = void 0;
    if (isInitialScroll && state.initialScroll?.completion)
      state.initialScroll.completion.Ra = void 0;
    if (!isInitialScroll) {
      state.r = void 0;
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
      state.g = targetOffset;
    }
    const initial = state.initialScroll;
    if (!state.m && (isInitialScroll || initial?.completion?.pendingOffset !== void 0)) {
      if (targetOffset > 1) {
        state.ba = false;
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
        if (resumeJumpBuffer(state) || !prepared && state.da)
          state.C?.();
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
    if (forceScroll || !isInitialScroll || false) {
      if (scrollTarget.canSeekToStartEdge && target === state.scrollingTo && !state.b?.waiting && state.h.current && Math.abs(getDistanceFromStart(ctx, offset)) <= EDGE_POSITION_EPSILON) {
        state.Z = {};
      }
      doScrollTo(ctx, { animated, horizontal, offset });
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
  const index2 = target.q ? count - 1 : target.key === void 0 ? target.index : state.indexByKey.get(target.key);
  if (index2 === void 0 && target.key !== void 0 || index2 !== void 0 && (index2 < 0 || index2 >= count)) {
    if (state.b?.waiting) finishScrollTo(ctx);
    else cancelScroll(ctx);
  } else if (index2 !== void 0 && index2 !== target.index) {
    target.index = index2;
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
    O: ctx.state.initialScroll?.kind === "offset" || isEndOfContentTarget(target, getDataLength(ctx.state)),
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
  const { initialScroll, ea: queuedInitialLayout, scrollingTo } = state;
  const isInitialScrollInProgress = !!scrollingTo?.c;
  const isOffset = initialScroll?.kind === "offset";
  if (!initialScroll || state.S || state.m || scrollingTo && !isInitialScrollInProgress || !isOffset && !queuedInitialLayout && !isInitialScrollInProgress)
    return false;
  const resolvedOffset = resolveInitialScrollOffset(ctx, initialScroll);
  const didOffsetChange = initialScroll.contentOffset === void 0 || Math.abs(initialScroll.contentOffset - resolvedOffset) > 1;
  if (!isOffset && (!options?.forceScroll || false) && !didOffsetChange && scrollingTo?.c && Math.abs(getIssuedOffset(scrollingTo) - resolvedOffset) <= 1)
    return false;
  if (options?.forceScroll && (isOffset || isInitialScrollInProgress) && Math.abs(state.scroll - resolvedOffset) <= 1 && Math.abs(state.g - resolvedOffset) <= 1 && Math.abs(getObservedScrollOffset(ctx) - resolvedOffset) <= 1) {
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
  const forceScroll = options?.forceScroll ?? (!!queuedInitialLayout || (isOffset ? !!state.X && state.scrollLength > 0 : isInitialScrollInProgress && didOffsetChange));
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
    ka: true,
    viewOffset: -padding - (atEnd || isEndOfContentTarget(target, dataLength) || target.aa ? footerSize : 0),
    viewPosition: 1
  };
}
function canCorrectAnchor(ctx, anchor) {
  const { state } = ctx;
  const length = getDataLength(state);
  return !state.isUnmounted && !state.scrollingTo && !state.b && !state.i && !state.U && length > 0 && (anchor.index === void 0 || anchor.index < length);
}
function schedulePreservedEndAnchorCorrection(ctx) {
  const { state } = ctx;
  const anchor = state.A;
  if (!anchor || state.a.has("s" /* initialScrollAlignment */) || !canCorrectAnchor(ctx, anchor))
    return false;
  const correct = () => {
    if (state.A !== anchor || !canCorrectAnchor(ctx, anchor)) return;
    const observed = getObservedScrollOffset(ctx, state.g);
    const offset = resolveInitialScrollOffset(ctx, anchor);
    if (Math.abs(offset - observed) <= 1) {
      anchor.lastRequestOffset = void 0;
      anchor.lastRequestTime = void 0;
      return;
    }
    const scroller = state.h.current;
    if (!scroller) return;
    const maxOffset = scroller.getMaxScrollOffset?.() ;
    if ((maxOffset === void 0 || offset <= maxOffset + 1) && (anchor.lastRequestTime === void 0 || (state.$a ?? 0) > anchor.lastRequestTime)) {
      anchor.lastRequestTime = Date.now();
      anchor.lastRequestOffset = observed;
      anchor.contentOffset = offset;
      state.scroll = offset;
      scroller.scrollTo({ animated: false, ...getNativeScrollPoint(ctx, offset) });
      state.C?.();
    }
    if (state.A === anchor) state.a.frame(correct, "s" /* initialScrollAlignment */);
  };
  if (state.h.current?.getMaxScrollOffset) {
    state.a.microtask(correct, "s" /* initialScrollAlignment */);
  } else {
    state.a.frame(correct, "s" /* initialScrollAlignment */);
  }
  return true;
}
function clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, observedOffset, nativeGeometryChanged) {
  const { state } = ctx;
  const anchor = state.A;
  if (!anchor || state.scrollingTo) return;
  const observed = observedOffset ?? getObservedScrollOffset(ctx, state.g);
  const target = anchor.contentOffset ?? resolveInitialScrollOffset(ctx, anchor);
  if (state.a.has("s" /* initialScrollAlignment */)) {
    if (nativeGeometryChanged) return;
    const from = anchor.lastRequestOffset ?? target;
    const to = resolveInitialScrollOffset(ctx, anchor);
    const overshoot = 0;
    if (observed >= Math.min(from, to) - overshoot - 1 && observed <= Math.max(from, to) + 1) return;
  }
  if (Math.abs(observed - target) <= 1) return;
  if ((anchor.ka || anchor.aa) && peek$(ctx, "isAtEnd")) return;
  clearInitialScrollAnchor(state);
}
function updateInitialScrollAnchor(ctx, options) {
  const { state } = ctx;
  const target = state.A;
  if (!target) return;
  const { dataLength, initialScrollAtEnd, stylePaddingEnd, o: didDataChange, footerSize } = options;
  if (didDataChange && !initialScrollAtEnd) {
    clearInitialScrollAnchor(state);
    return;
  }
  if (!dataLength || footerSize !== void 0 && target.kind !== "end" && !target.aa && !isEndOfContentTarget(target, dataLength))
    return;
  if (Math.abs(
    getObservedScrollOffset(ctx, state.g) - (target.contentOffset ?? resolveInitialScrollOffset(ctx, target))
  ) > 1) {
    if (target.aa) {
      target.aa = void 0;
      target.ka = true;
    }
    return;
  }
  if (initialScrollAtEnd || target.ka) {
    const next = retargetInitialScroll(
      target,
      dataLength,
      footerSize ?? peek$(ctx, "footerSize") ?? 0,
      stylePaddingEnd,
      initialScrollAtEnd
    );
    if (footerSize !== void 0 && next.index === target.index && next.viewOffset === target.viewOffset) {
      next.aa = void 0;
    }
    next.contentOffset = target.contentOffset ?? getObservedScrollOffset(ctx, state.g);
    state.a.cancel("s" /* initialScrollAlignment */);
    state.A = next;
    schedulePreservedEndAnchorCorrection(ctx);
  }
}

// src/utils/checkAllSizesKnown.ts
function checkAllSizesKnown(state, start, end) {
  if (start == null || end == null || start < 0 || end < start) {
    return false;
  }
  let hasMountedIndex = false;
  for (const key2 of state.F.keys()) {
    const index2 = state.indexByKey.get(key2);
    if (index2 !== void 0 && index2 >= start && index2 <= end) {
      hasMountedIndex = true;
      const id = state.f[index2] ?? getId(state, index2);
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
  settleBootstrap(ctx, bootstrap.scroll, !!ctx.state.h.current);
  return true;
}
function ensureBootstrapInitialScrollFrameTicker(ctx) {
  const { state } = ctx;
  if (state.S || !state.initialScroll?.bootstrap || state.a.has("p" /* initialScrollFrame */))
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
    armBootstrap(ctx, offset, 0 , true);
  }
}
function handleBootstrapInitialScrollDataChange(ctx, options) {
  const { state } = ctx;
  const { dataLength, o: didDataChange, initialScrollAtEnd, replay, stylePaddingEnd } = options;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
    return;
  }
  if (initial.kind === "offset") return;
  const hadFinished = !!state.m;
  const retarget = dataLength > 0 && (initialScrollAtEnd || initial.ka);
  if (!didDataChange && !replay && !retarget) return;
  const next = retarget ? retargetInitialScroll(initial, dataLength, peek$(ctx, "footerSize") || 0, stylePaddingEnd, initialScrollAtEnd) : initial;
  const changed = next.index !== initial.index || next.viewOffset !== initial.viewOffset;
  if (changed || initial.bootstrap || replay) {
    setInitialScrollTarget(ctx, next, { resetDidFinish: replay && hadFinished });
    armBootstrap(
      ctx,
      resolveInitialScrollOffset(ctx, next),
      replay && hadFinished && !initial.bootstrap ? getObservedScrollOffset(ctx, state.g) : void 0
    );
  }
}
function handleBootstrapInitialScrollFooterLayout(ctx, options) {
  const { state } = ctx;
  const target = state.initialScroll ?? state.A;
  if (!options.dataLength || !options.initialScrollAtEnd && !isEndOfContentTarget(target, options.dataLength))
    return;
  const initial = state.initialScroll;
  if (!initial) {
    updateInitialScrollAnchor(ctx, options);
  } else if (initial.kind !== "offset" && (initial.bootstrap || initial.aa || state.scrollingTo?.c)) {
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
      initial.aa = void 0;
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
    if (!buffered || !visible.length || !visible.every((index2) => state.l.has(state.f[index2] ?? getId(state, index2))))
      return;
    if (previous?.length === visible.length && visible.every((index2, i) => previous[i] === index2)) {
      settleBootstrap(ctx, resolvedOffset, true);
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
      waitForCompletionFrame: true
    });
  } else {
    finishInitialScroll(ctx, {
      preserveTarget: getDataLength(state) > 0 && target.viewPosition === 1,
      recalculateItems: true,
      resolvedOffset
    });
  }
}

// src/core/containerLayoutBaseline.ts
var observedBoxes = /* @__PURE__ */ new WeakMap();
function getObservedBox(element) {
  let baseline = observedBoxes.get(element);
  if (!baseline) {
    baseline = { callbacks: /* @__PURE__ */ new Set() };
    observedBoxes.set(element, baseline);
  }
  return baseline;
}
function updateLayoutBaseline(baseline, size) {
  const previous = baseline.size;
  if (previous?.height === size.height && previous.width === size.width) return false;
  baseline.size = size;
  return true;
}
function setContainerLayoutBaseline(element, size) {
  const baseline = getObservedBox(element);
  const { observer, size: previous } = baseline;
  if (updateLayoutBaseline(baseline, size) && previous && observer) {
    observer.unobserve(element);
    observer.observe(element, { box: "border-box" });
  }
}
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
  const assigned = options?.assigned ? state.H[containerIndex]?.item : void 0;
  const indexedData = state.indexedData;
  const item = assigned ? assigned.itemData : getDataItem(state, itemIndex, containerIndex);
  if (item === void 0 && indexedData.array) {
    return { didChangePosition: false, didRefreshData: false };
  }
  if (!assigned) updateContainerItemMetadata(state, containerIndex, itemIndex, item);
  const itemKey = state.f[itemIndex] ?? getId(state, itemIndex);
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
  if (state.N?.batches === null && Object.is(prevData, item)) {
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
    for (const id of ctx.W.keys()) {
      if (!configIds.has(id)) {
        ctx.state.a.cancel(`viewability:${id}`);
        ctx.W.delete(id);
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
function hasViewabilityConsumers(ctx, pairs = ctx.state?.T) {
  return !!ctx.Ia?.size || !!ctx.Ha?.size || !!pairs?.some((pair) => pair.onViewableItemsChanged);
}
function requestViewabilityRecalculation(ctx) {
  const state = ctx.state;
  if (state) {
    state.k = void 0;
    state.C?.();
  }
}
function recordViewabilityInteraction(ctx) {
  if (!ctx.state.ob) {
    ctx.state.ob = true;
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
    let current = ctx.W.get(id);
    if (waitForInteraction && !ctx.state.ob) {
      ctx.state.a.cancel(`viewability:${id}`);
      if (current) current.minimumViewTime = void 0;
      continue;
    }
    if (!current) {
      current = { byContainer: [], end, endBuffered, start, startBuffered, viewableItems: [] };
      ctx.W.set(id, current);
    } else {
      current.start = start;
      current.end = end;
      current.startBuffered = startBuffered;
      current.endBuffered = endBuffered;
    }
    rows ?? (rows = readRows(ctx, start, end, ctx.state.f));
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
  scrollSize = Math.max(0, scrollSize - (state.ab ?? 0) - startOffset);
  const area = config.viewAreaCoveragePercentThreshold;
  const threshold = area ?? config.itemVisiblePercentThreshold ?? 0;
  const minimumViewTime = Math.max(0, Number(config.minimumViewTime) || 0);
  const allowsZeroCoverage = !minimumViewTime && !startOffset && !state.ab;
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
  const amounts = ctx.ja;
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
            const pairs = state.T;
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
  const sameSource = dataSource && current.d === state.d;
  current.d = state.d;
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
  const hasReset = () => state.G?.batches === null;
  const transformViewabilityIndex = (index2) => index2 < 0 || !sourceLength ? -1 : transformClampedIndex(index2);
  function refresh(token) {
    if (contentUpdates && !contentUpdates.has(token.key)) return token;
    const index2 = state.indexByKey.get(token.key);
    if (index2 === void 0) return;
    const item = getDataItem(state, index2, token.containerId);
    return index2 === token.index && item === token.item ? token : { ...token, index: index2, item };
  }
  for (const [configId, current] of ctx.W) {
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
      const pair = state.T?.find((p) => p.viewabilityConfig.id === configId);
      reportViewabilityChanges(current, removed, pair?.onViewableItemsChanged);
    }
    if (contentUpdates) continue;
    current.start = transformViewabilityIndex(current.start);
    current.end = transformViewabilityIndex(current.end);
    current.startBuffered = transformViewabilityIndex(current.startBuffered);
    current.endBuffered = transformViewabilityIndex(current.endBuffered);
  }
  for (const [containerId, token] of ctx.ja) {
    if (hasReset()) return;
    const next = refresh(token);
    if (!next) clearViewabilityAmount(ctx, token);
    else if (next !== token) {
      if (contentUpdates) publishViewabilityAmount(ctx, next);
      else ctx.ja.delete(containerId);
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
  ctx.ja.set(amount.containerId, amount);
  notify(ctx.Ha, amount.containerId, amount);
}
function clearViewabilityAmount(ctx, token) {
  ctx.ja.delete(token.containerId);
  notify(ctx.Ha, token.containerId, {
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
  const current = ctx.W.get(configId);
  if (current) current.byContainer[token.containerId] = token;
  if (ctx.Ia.size)
    notify(ctx.Ia, viewabilityKey(token.containerId, configId), token);
}
function areViewabilityConfigsEqual(a, b) {
  return a?.id === b?.id && a?.itemVisiblePercentThreshold === b?.itemVisiblePercentThreshold && a?.minimumViewTime === b?.minimumViewTime && a?.startOffset === b?.startOffset && a?.viewAreaCoveragePercentThreshold === b?.viewAreaCoveragePercentThreshold && a?.waitForInteraction === b?.waitForInteraction;
}
function resetViewabilityTimers(ctx) {
  for (const [configId, value] of ctx.W) {
    if (!value.minimumViewTime) continue;
    value.minimumViewTime = void 0;
    ctx.state.a.cancel(`viewability:${configId}`);
  }
}
function clearViewability(ctx) {
  resetViewabilityTimers(ctx);
  ctx.W.clear();
  ctx.ja.clear();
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
  const { f: idCache, indexByKey } = ctx.state;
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
  const { f: idCache, ha: idsInView, indexByKey, scrollingTo } = ctx.state;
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
  const { f: idCache, indexByKey } = state;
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
    if (state.G?.batches) {
      for (const batch of batches) state.G.batches.push(batch);
    } else state.G = { anchors: snapshotAnchorPositions(ctx), batches: batches.slice() };
    const store = state.layout;
    if (!store || store instanceof RowLayoutStore) {
      const first = store ? store.applyMutations(operations) : 0;
      if (state.props.numColumns > 1 && state.props.overrideItemLayout && first !== void 0) {
        state.sa = Math.min(state.sa ?? first, first);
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
    state.f.length = 0;
    state.indexByKey = nextIndexByKey;
    for (const [key2, index2] of nextIndexByKey) state.f[index2] = key2;
  }
  for (const key2 of removedKeys) {
    forgetItemSize(state, key2);
    state.F.delete(key2);
    state.B?.keys.delete(key2);
    notifyPosition$(ctx, key2, void 0);
  }
  for (const key2 of invalidatedKeys) forgetItemSize(state, key2);
  for (const key2 of (updatesOnly ? updated : state.F).keys()) {
    const containerId = state.F.get(key2);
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
    state.ha = state.ha.filter((key2) => nextIndexByKey.has(key2));
    if (state.Ga) {
      const index2 = nextIndexByKey.get(state.Ga.key);
      state.Ga = index2 === void 0 ? void 0 : { ...state.Ga, index: index2 };
    }
    const activeStickyIndex = peek$(ctx, "activeStickyIndex");
    if (activeStickyIndex >= 0) {
      set$(ctx, "activeStickyIndex", finalLength > 0 ? transformClampedIndex(activeStickyIndex) : -1);
    }
    state.da = void 0;
    const { scrollingTo, initialScroll } = state;
    if (scrollingTo?.index !== void 0) scrollingTo.index = transformClampedIndex(scrollingTo.index);
    if (initialScroll?.index !== void 0) initialScroll.index = transformClampedIndex(initialScroll.index);
    const bootstrap = initialScroll?.bootstrap;
    if (bootstrap?.visibleIndices) {
      bootstrap.visibleIndices = bootstrap.visibleIndices.map(transformClampedIndex);
    }
    state.startBuffered = finalLength > 0 ? transformClampedIndex(state.startBuffered) : -1;
    state.endBuffered = finalLength > 0 ? transformClampedIndex(state.endBuffered) : -1;
    state.z = state.z === null || finalLength === 0 ? null : transformClampedIndex(state.z);
    state.R = state.R === null || finalLength === 0 ? null : transformClampedIndex(state.R);
    state.ma = state.ma === void 0 ? void 0 : transformClampedIndex(state.ma);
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
  const scheduledIds = ctx.oa;
  ctx.oa = void 0;
  if (scheduledIds === void 0) {
    return void 0;
  }
  const state = ctx.state;
  let targetContainerIds = scheduledIds;
  if (targetContainerIds && state.B?.keys.size) {
    targetContainerIds = new Set(targetContainerIds);
    for (const itemKey of state.B.keys) {
      const containerId = state.F.get(itemKey);
      if (containerId !== void 0) {
        targetContainerIds.add(containerId);
      }
    }
  }
  return targetContainerIds;
}
function scheduleContainerLayout(ctx, target) {
  const isAlreadyScheduled = ctx.oa !== void 0;
  const previousIds = ctx.oa;
  if (target === void 0) {
    ctx.oa = null;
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
    ctx.oa = nextIds;
  }
  if (!isAlreadyScheduled) {
    const nextEpoch = (peek$(ctx, "b" /* containerLayoutEpoch */) ?? 0) + 1;
    set$(ctx, "b" /* containerLayoutEpoch */, nextEpoch);
  }
}
function measureRowsSkippedWhileHidden(ctx) {
  const containerIds = ctx.wb;
  if (containerIds) {
    ctx.wb = void 0;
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
  if (state.D) clearItemSizeHistory(state);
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
          state.f[index2] = key2;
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
          state.f[index2] = key2;
          state.indexByKey.set(key2, index2);
        }
      }
      sizesKnown.clear();
    }
  }
  rebuildLayoutStoreExact(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  if (props.getFixedItemSize) sampleFixedItemSizes(ctx);
  state.ta = state.d;
  state.k = void 0;
  syncLayoutStoreState(ctx);
}
function prepareDataLayout(ctx) {
  const state = ctx.state;
  syncLayoutStoreStructure(ctx);
  syncActiveRowLayoutStoreSpans(ctx);
  state.ta = state.d;
  if (state.N?.batches) return false;
  if (!state.N && reconcileLayoutStoreDataChange(ctx)) return true;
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
  if (state.m) {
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
    if (target.contentOffset === void 0 || !!target.aa !== preserveForFooterLayout) {
      setInitialScrollTarget(ctx, { contentOffset: offset, index: target.index, aa: preserveForFooterLayout });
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
    o: didDataChange,
    didStartFreshData,
    initialScrollAtEnd,
    latestInitialScroll,
    stylePaddingEnd,
    useBootstrapInitialScroll
  } = options;
  const state = ctx.state;
  const replay = dataLength > 0 && (!state.bb || !!didStartFreshData);
  if (didStartFreshData) {
    cancelImperativeScroll(state);
    syncScrollActive(ctx);
    state.J = false;
    state.I = void 0;
    state.K = void 0;
    state.P = void 0;
    set$(ctx, "isFollowingEnd", false);
    state.i = void 0;
    state.e = false;
  }
  if (replay) {
    state.bb = true;
    state.a.cancel("p" /* initialScrollFrame */);
    state.a.cancel("r" /* initialScrollLayout */);
    clearPreservedInitialScrollTarget(state);
    state.initialScroll = latestInitialScroll;
    if (!state.props.dataSource) prepareFreshLayoutStore(ctx);
  }
  if (useBootstrapInitialScroll) {
    handleBootstrapInitialScrollDataChange(ctx, {
      dataLength,
      o: didDataChange,
      initialScrollAtEnd,
      replay,
      stylePaddingEnd
    });
  } else if (replay && !didStartFreshData && state.initialScroll && state.ea) {
    if (state.m) {
      if (state.initialScroll.kind !== "offset") return;
      resetInitialRenderState(ctx, { resetInitialScroll: true });
    }
    advanceCurrentInitialScrollSession(ctx);
  }
}

// src/core/stickyHeaders.ts
function haveStickyHeadersChanged(state) {
  const headers = state.props.stickyHeaderIndicesSet;
  return state.na?.indices !== (headers?.size ? headers : void 0);
}
function notifyStickyHeaderChange(state, index2) {
  const { onStickyHeaderChange } = state.props;
  if (index2 >= 0 && onStickyHeaderChange) {
    const item = getDataItem(state, index2, state.F.get(state.f[index2]));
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
  if (!state.na?.sorted || state.na.indices !== state.props.stickyHeaderIndicesSet) {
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

// src/utils/findAvailableContainers.ts
function pool() {
  return {
    cursor: 0,
    free: [],
    groups: /* @__PURE__ */ new Map()
  };
}
function findAvailableContainers(ctx, needNewContainers, startBuffered, endBuffered, pendingRemoval, protectedKeys, reverseItemOrder = false, pinned, prepared) {
  if (!needNewContainers.length) return [];
  const { state } = ctx;
  const { H: containerSlots, cb: stickyContainerPool, indexByKey, props } = state;
  const { stickyHeaderIndicesSet, recycleItems } = props;
  const normal = pool();
  const sticky = stickyHeaderIndicesSet.size ? pool() : void 0;
  const owner = (i) => sticky && stickyHeaderIndicesSet.has(i) ? sticky : normal;
  const allocations = needNewContainers.map((index2) => {
    const row = prepared?.get(index2) ?? createContainerAllocation(state, index2);
    if (row.itemType !== void 0) row.itemType = String(row.itemType);
    const { groups } = owner(index2);
    const group = groups.get(row.itemType);
    if (group) group.rows.push(row);
    else groups.set(row.itemType, { rows: [row], slots: [] });
    return row;
  });
  const numContainers = peek$(ctx, "numContainers");
  const focused = getFocusedContainerIndex(ctx) ;
  const candidates = [];
  const fallback = [];
  const reserve = (target, slot) => {
    const type = containerSlots[slot]?.item?.itemType;
    if (type === void 0) target.free.push(slot);
    else {
      const group = target.groups.get(type);
      if (group && group.slots.length < group.rows.length) group.slots.push(slot);
      else if (target === normal) fallback.push(slot);
    }
  };
  for (let slot = 0; slot < numContainers; slot++) {
    const key2 = peek$(ctx, key(slot));
    const removed = pendingRemoval?.has(slot);
    const index2 = key2 === void 0 ? void 0 : indexByKey.get(key2);
    if (index2 !== void 0 && (protectedKeys?.has(key2) || slot === focused && !removed)) continue;
    const free = removed || key2 === void 0;
    if (stickyContainerPool.has(slot)) {
      if (free && sticky) reserve(sticky, slot);
    } else if (free) {
      candidates.push({ distance: removed || !recycleItems ? Infinity : 0, slot });
    } else if (index2 !== void 0 && (!recycleItems || !props.hasItemLayoutAnimationInternal) && !pinned?.has(index2)) {
      const distance = Math.max(startBuffered - index2, index2 - endBuffered);
      if (distance > 0) candidates.push({ distance, slot });
    }
  }
  if (normal.groups.size) {
    candidates.sort((a, b) => b.distance - a.distance);
    for (const { slot } of candidates) reserve(normal, slot);
  }
  let next = numContainers;
  let spare = 0;
  for (const row of allocations) {
    const target = owner(row.itemIndex);
    const group = target.groups.get(row.itemType);
    if (group.rows[group.slots.length] !== row) continue;
    let slot = target.free[target.cursor++] ?? (target === normal ? fallback[spare++] : void 0);
    if (slot === void 0) {
      slot = next++;
      if (target === sticky) stickyContainerPool.add(slot);
    }
    group.slots.push(slot);
  }
  const buffered = (i) => i >= startBuffered && i <= endBuffered;
  const compare = (a, b) => Number(buffered(b.itemIndex)) - Number(buffered(a.itemIndex)) || (reverseItemOrder ? b.itemIndex - a.itemIndex : a.itemIndex - b.itemIndex);
  const pair = (target) => {
    for (const { rows, slots } of target.groups.values()) {
      if (rows.length > 1) {
        slots.sort((a, b) => a - b);
        rows.sort(compare);
      }
      for (let i = 0; i < rows.length; i++) {
        rows[i].containerIndex = slots[i];
        pendingRemoval?.delete(slots[i]);
      }
    }
  };
  pair(normal);
  if (sticky) pair(sticky);
  if (devChecks && !isSparePoolPending(state)) {
    const pooled = peek$(ctx, "numContainersPooled") ?? Infinity;
    if (next > pooled) devChecks.poolExhausted(numContainers, pooled, allocations.length, next);
  }
  return allocations;
}
function getFocusedContainerIndex(ctx) {
  let focused;
  for (const [containerIndex, viewRef] of ctx.viewRefs) {
    const element = viewRef.current;
    if (element) {
      if (focused === void 0) {
        focused = element.getRootNode().activeElement;
        if (!focused || !element.parentNode?.contains(focused)) return void 0;
      }
      if (element.contains(focused)) return containerIndex;
    }
  }
}

// src/core/reconcileContainers.ts
function releaseDistantHeaders(ctx, range, remove) {
  const { currentStickyIdx, drawDistance, pinned, protectedContainerKeys, scroll } = range;
  const { state } = ctx;
  const layout = state.layout;
  const stickyArray = state.props.stickyHeaderIndicesArr;
  for (const containerIndex of state.cb) {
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
    o: didDataChange,
    pinned,
    prevNumContainers,
    protectedContainerKeys,
    scrollAdjustPending,
    stickyHeadersChanged
  } = range;
  const {
    F: containerItemKeys,
    f: idCache,
    indexByKey,
    props: { keyExtractor, stickyHeaderIndicesSet },
    cb: stickyContainerPool,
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
        state.B?.keys.add(id);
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
    if (state.B?.keys.size === 0) {
      state.B = void 0;
    }
  }
  let didChangePositions = false;
  let didChangeIndex = false;
  const canReuse = layout && !isHorizontalRTL(state);
  const syncOnlyChanged = canReuse && layout.xb === layout.v && state.db === scrollAdjustPending && !didDataChange && !state.o && !range.forceFullItemPositions;
  if (layout) layout.xb = layout.v;
  state.db = canReuse ? scrollAdjustPending : void 0;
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
  } else if (didChangeIndex) {
    set$(ctx, "b" /* containerLayoutEpoch */, (peek$(ctx, "b" /* containerLayoutEpoch */) ?? 0) + 1);
  }
  if (didChangePositions) {
    set$(ctx, "lastPositionUpdate", Date.now());
  }
}

// src/core/Viewport.ts
var Viewport = class {
  constructor(ctx, offset, distance, speed, project) {
    this.ctx = ctx;
    this.offset = offset;
    this.pending = 0;
    this.scroll = 0;
    this.end = 0;
    this.top = 0;
    this.bottom = 0;
    const { state } = ctx;
    const { scrollLength: length, scrollingTo: target } = state;
    this.includeMinimum = true;
    this.total = this.contentSize();
    this.inset = getStartOffsetAdjustment(ctx);
    this.read(offset);
    if (speed) state.Aa = speed > 0 ? 1 : -1;
    const bias = getRenderBufferMultiplier(state, this.scroll, distance);
    let before = distance * (2 - bias);
    let after = distance * bias;
    const shift = project ? Math.max(-1, Math.min(1, speed / 4)) * Math.max(0, Math.min(before, after)) : 0;
    this.before = before;
    this.after = after;
    this.projection = shift;
    this.bounds();
  }
  contentSize() {
    return getContentSize(this.ctx, this.includeMinimum);
  }
  itemOffset(offset) {
    return getItemSpaceOffset(this.ctx, offset, this.pending, this.inset);
  }
  clamp(scroll) {
    return getRenderScrollOffset(this.ctx, scroll, this.total, this.inset);
  }
  read(offset) {
    this.offset = offset;
    this.pending = peek$(this.ctx, "c" /* scrollAdjustPending */) ?? 0;
    this.scroll = this.clamp(this.itemOffset(offset));
  }
  bounds() {
    const { state } = this.ctx;
    const start = state.props.hasExternalScroll ? this.scroll : Math.max(0, this.scroll);
    this.end = getRenderViewportEnd(state, this.scroll, start, this.offset);
    this.top = start - this.before + this.projection;
    this.bottom = getBufferedRenderEnd(state, this.end, start, this.before, this.after, this.projection);
  }
  move(offset, total = this.total) {
    this.total = total;
    this.read(offset);
    this.bounds();
  }
  // Keep any native coverage added by cover() until the model actually moves.
  settle(offset) {
    const previous = this.scroll;
    this.read(offset);
    if (previous === this.scroll) return false;
    this.bounds();
    return true;
  }
  cover(observed, adjusted) {
    const start = observed === void 0 ? this.scroll : this.itemOffset(observed);
    const end = start + this.ctx.state.scrollLength;
    if (!adjusted && (observed === void 0 || start >= this.top && end <= this.bottom)) return false;
    this.top = Math.min(this.top, start);
    this.bottom = Math.max(this.bottom, end);
    return true;
  }
  fits() {
    const bounds = this.ctx.state.k;
    return bounds && (bounds.top !== null || bounds.bottom !== null) && (bounds.top === null || this.top > bounds.top) && (bounds.bottom === null || this.bottom < bounds.bottom);
  }
  // Visibility, the anchor, and the mounted window have different edge rules.
  // Compute all three in one ordered pass. A scroll within an existing buffer
  // can stop after the last visible row, including all cells sharing its top.
  sample(layout, range, cached = false) {
    const { ctx, scroll, end, top, bottom } = this;
    const { state } = ctx;
    const { props, u: ready, k: bounds } = state;
    const offset = getViewabilityStartOffset(props.viewabilityConfig);
    const threshold = offset >= state.scrollLength ? Infinity : offset > 0 ? scroll + offset : void 0;
    let start = range?.start ?? 0;
    let last = range?.end ?? -1;
    if (cached) {
      if (threshold === void 0 && bounds?.containsVisibleRange?.(scroll, end)) return state.z;
      start = state.startBuffered ?? -1;
      last = state.endBuffered ?? -1;
      if (start < 0 || last < start) return;
      if (bounds) bounds.containsVisibleRange = void 0;
    }
    let visible = null;
    let through = null;
    let first = null;
    let anchor;
    let mount = null;
    let tail = null;
    let low = null;
    let high = null;
    let previousEnd = -Infinity, firstEnd = Infinity, previousRow = -Infinity, anchorTop = Infinity, lastTop = -Infinity;
    const contentEnd = this.total - this.inset;
    const fixed = !ready && props.getFixedItemSize;
    const resolve = fixed || !cached && hasActiveInitialScroll(state);
    const sample = (index2, y, estimate) => {
      if (!cached && y > bottom) return;
      const size = resolve ? getKnownOrFixedItemSize(ctx, index2, state.f[index2]) ?? estimate : estimate;
      const edge = y + size;
      if (!cached) {
        if (mount === null && edge > top) {
          mount = index2;
          if (top >= 0) low = y;
        }
        if (mount !== null) {
          tail = index2;
          if (bottom <= contentEnd) high = edge;
        }
      }
      if (threshold !== void 0 && first === null && edge > threshold) first = index2;
      if (y > end) return;
      if (visible === null) {
        if (edge > scroll) {
          visible = index2;
          firstEnd = edge;
        } else previousEnd = Math.max(previousEnd, edge);
      }
      if (visible !== null) through = index2;
      lastTop = y;
      if (anchor === void 0) {
        if (y >= scroll - 10) {
          anchor = index2;
          anchorTop = y;
        } else previousRow = y;
      }
    };
    if (layout && start <= last) {
      if (cached && fixed) {
        for (let i = start; i <= last && layout.hasIndex(i); i++) {
          const y = layout.getOffset(i);
          if (y > end) break;
          sample(i, y, layout.getSize(i));
        }
      } else {
        if (!cached && resolve && props.getFixedItemSize && last + 1 < layout.length)
          getKnownOrFixedItemSize(ctx, last + 1);
        const after = layout.forEachLayout(start, last, sample, cached ? end : void 0);
        if (cached && ready && bounds && threshold === void 0 && through !== null && after !== void 0) {
          bounds.containsVisibleRange = (a, b) => a >= previousEnd && a < firstEnd && a - 10 > previousRow && a - 10 <= anchorTop && b >= lastTop && b < after;
        }
      }
    }
    if (!cached) {
      Object.assign(state, { endBuffered: tail, startBuffered: mount });
      if (mount === null && props.hasExternalScroll) {
        if (bottom < 0) high = 0;
        else if (top > contentEnd) low = contentEnd;
      }
      state.k = low === null && high === null ? void 0 : { bottom: high, top: low };
    }
    const from = anchor ?? visible ?? 0;
    const to = through ?? -1;
    if (!cached || through !== state.R || state.ha.length !== to - from + 1) {
      const ids = [];
      for (let i = from; i <= to; i++) ids.push(state.f[i] ?? getId(state, i));
      state.ha = ids;
    }
    state.z = visible;
    state.R = through;
    state.ma = anchor;
    return threshold === void 0 ? visible : first;
  }
};
var unstableBatchedUpdates = ReactDOM__namespace.unstable_batchedUpdates;
var batchedUpdates = typeof unstableBatchedUpdates === "function" ? unstableBatchedUpdates : (fn) => fn();

// src/utils/setDidLayout.ts
function setDidLayout(ctx) {
  const state = ctx.state;
  state.ea = true;
  checkThresholds(ctx);
  setInitialRenderState(ctx, { didLayout: true });
  if (state.e) {
    doMaintainScrollAtEnd(ctx);
  }
}

// src/core/calculateItemsInView.ts
var RENDER_RANGE_PROJECTION_SETTLE_DELAY = 100;
var EMPTY_INDEX_SET = /* @__PURE__ */ new Set();
function scheduleRenderRangeProjectionSettle(ctx) {
  const state = ctx.state;
  const key2 = "C" /* renderRangeProjection */;
  state.yb = performance.now() + RENDER_RANGE_PROJECTION_SETTLE_DELAY;
  if (state.a.has(key2)) {
    return;
  }
  const settle = () => {
    const remaining = Math.ceil(state.yb - performance.now());
    if (remaining > 0) {
      state.a.timeout(settle, remaining, key2);
    } else {
      state.pa.length = 0;
      state.C?.();
    }
  };
  state.a.timeout(settle, RENDER_RANGE_PROJECTION_SETTLE_DELAY, key2);
}
function reconcileLayoutStorePinnedIndices(ctx, currentStickyIdx, prepared, renderedRange, destinationStickyIdx = -1, pinRows) {
  const { state } = ctx;
  const { alwaysRenderIndicesSet, stickyHeaderIndicesArr } = state.props;
  const pin = state.da;
  if (!alwaysRenderIndicesSet.size && !pin && true && currentStickyIdx < 0 && destinationStickyIdx < 0)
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
  const key2 = state.f[index2] ?? getId(state, index2);
  const previous = state.Ga;
  if (previous?.index === index2 && previous.key === key2) {
    return;
  }
  state.Ga = { index: index2, key: key2 };
  onFirstVisibleItemChanged({ index: index2, item: getDataItem(state, index2, state.F.get(key2)), key: key2 });
}
function schedulePendingDataChangeLayout(ctx) {
  const state = ctx.state;
  state.a.microtask(() => {
    if (!state.isUnmounted && state.o && state.ta !== state.d) {
      calculateItemsInView(ctx, { dataChanged: true, doMVCP: true });
    }
  }, "i" /* dataChangeLayout */);
}
function calculateItemsInView(ctx, params = {}) {
  const state = ctx.state;
  const preparingTarget = params.preparingIndex ? state.scrollingTo : void 0;
  if (state.o && !state.ia && !params.dataChanged && state.ta !== state.d && !state.N?.batches) {
    const indexedData = state.indexedData;
    const count = indexedData.getLength();
    for (const key2 of state.F.keys()) {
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
    const macOS = false;
    const preparation = void 0;
    const preparingJump = preparation;
    const drawDistance = state.scrollingTo?.deferJumpBuffer || preparingJump || macOS ? 0 : getEffectiveDrawDistance(ctx, params.drawDistanceMode);
    const { didMeasureEstimatedLayout, forceFullItemPositions, initialLayout } = params;
    const didDataChange = !!params.dataChanged && !state.ia;
    const needsDataLayout = didDataChange && (!state.o || state.ta !== state.d);
    const { S: hasEstimatedInitialLayout } = state;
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
    if (sync && syncActiveRowLayoutStoreSpans(ctx) || isInitialLayout && state.ia)
      syncLayoutStoreState(ctx);
    const speed = params.scrollVelocity ?? getScrollVelocity(state);
    const { initialScroll, ea: queuedInitialLayout } = state;
    const scrollState = suppressInitialScrollSideEffects ? (
      // Measurements can move the end before the evaluator records it; render the
      // window there so this pass does not mount rows the landing never shows.
      initialScroll?.kind === "end" && !didDataChange ? getScrollRangeEnd(ctx) : bootstrapInitialScrollState?.scroll ?? state.scroll
    ) : !queuedInitialLayout && hasActiveInitialScroll(state) && initialScroll ? (
      // Before the initial layout settles, keep viewport math anchored to the
      // current initial-scroll target instead of transient native adjustments.
      resolveInitialScrollOffset(ctx, initialScroll)
    ) : state.scroll;
    const previousStickyIndex = peek$(ctx, "activeStickyIndex");
    const stickyHeadersChanged = haveStickyHeadersChanged(state);
    const { scrollingTo } = state;
    const stable = !didDataChange && !stickyHeadersChanged && !forceFullItemPositions && !suppressInitialScrollSideEffects;
    const viewport = new Viewport(
      ctx,
      scrollState,
      drawDistance,
      speed,
      stable && !hasActiveInitialScroll(state) && !scrollingTo && !state.r && !!peek$(ctx, "readyToRender")
    );
    if (viewport.extra !== void 0) state.k = void 0;
    const sorted = !stickyHeaderIndicesArr.length || (!stickyHeadersChanged && state.na ? state.na.sorted : stickyHeaderIndicesArr.every(
      (index2, i) => Number.isInteger(index2) && index2 >= 0 && (i === 0 || index2 > stickyHeaderIndicesArr[i - 1])
    ));
    const currentSticky = () => stickyHeaderIndicesArr.length ? findCurrentStickyIndex(
      layout,
      stickyHeaderIndicesArr,
      viewport.scroll,
      sorted,
      state.na?.position
    ) : -1;
    const publishSticky = (position2) => {
      const index2 = stickyHeaderIndicesArr[position2] ?? -1;
      state.na = layout && stickyHeaderIndicesArr.length ? {
        currentIndex: index2,
        indices: stickyHeaderIndicesSet,
        position: position2,
        sorted
      } : void 0;
      if (index2 !== previousStickyIndex) {
        set$(ctx, "activeStickyIndex", index2);
      }
      return index2;
    };
    const publishVisibility = (firstVisible, cached) => {
      if (firstVisible === void 0) return;
      const { startBuffered, endBuffered, z: startNoBuffer, R: endNoBuffer } = state;
      maybeEmitFirstVisibleItemChanged(state, firstVisible);
      if (!cached && !queuedInitialLayout && !state.u) {
        const isInitialLayoutReady = !hasActiveInitialScroll(state) && checkAllSizesKnown(state, state.z, state.R) || checkAllSizesKnown(state, state.startBuffered, state.endBuffered);
        if (isInitialLayoutReady) {
          setDidLayout(ctx);
          handleInitialScrollLayoutReady(ctx);
        }
      }
      const pairs = state.T;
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
    if (params.nativeStartEdgeJump && materializeStartSeekPrefix(ctx, viewport.bottom)) {
      state.k = void 0;
      syncLayoutStoreState(ctx);
      viewport.move(viewport.offset, viewport.contentSize());
    }
    if (viewport.projection) scheduleRenderRangeProjectionSettle(ctx);
    if (stable && !hasEstimatedInitialLayout && viewport.fits() && !isInMVCPActiveMode(state) && (stickyHeaderIndicesArr[currentSticky()] ?? -1) === previousStickyIndex) {
      publishVisibility(viewport.sample(layout, void 0, true), true);
      if (didMeasureEstimatedLayout) notifyStickyHeaderChange(state, previousStickyIndex);
      return;
    }
    const shouldApplyDeferredMVCP = !hasEstimatedInitialLayout && !params.doMVCP && state.a.has("v" /* mvcpRecalculate */);
    if (shouldApplyDeferredMVCP) {
      state.a.cancel("v" /* mvcpRecalculate */);
    }
    const doMVCP = !hasEstimatedInitialLayout && (params.doMVCP || shouldApplyDeferredMVCP);
    const mvcpAdjustmentSource = shouldApplyDeferredMVCP ? "item-size" : params.mvcpAdjustmentSource;
    const sourceBatches = state.N?.batches;
    const prepend = doMVCP && didDataChange && sourceBatches && !state.D && state.props.numColumns === 1 && (state.props.getItemType || false) ? getDataSourcePrepend(sourceBatches) : void 0;
    const checkMVCP = doMVCP && !suppressInitialScrollSideEffects ? prepareMVCP(ctx, didDataChange, mvcpAdjustmentSource, prepend?.isRetainedPrepend ? prepend.count : 0) : void 0;
    const fixedSizeAnchorIds = [];
    const renderedRange = state.pb ?? state;
    if (layout && !checkMVCP && !suppressInitialScrollSideEffects && !hasEstimatedInitialLayout && !didDataChange && !params.refreshFixedSizes && !state.r && state.props.getFixedItemSize && state.props.maintainVisibleContentPosition.size && renderedRange.startBuffered !== null && renderedRange.endBuffered !== null) {
      layout.forEachLayout(renderedRange.startBuffered, renderedRange.endBuffered, (index2, top, size) => {
        if (top < viewport.end && top + size > viewport.scroll) {
          fixedSizeAnchorIds.push(state.f[index2] ?? getId(state, index2));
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
    if (didReconcile && state.m && shouldMaintainScrollAtEndOnDataChange(state) && (peek$(ctx, "isFollowingEnd") || peek$(ctx, "isWithinMaintainScrollAtEndThreshold"))) {
      prepareEndScroll(ctx);
    }
    const source = indexedData.source && state.props.getFixedItemSize ? indexedData : void 0;
    const prepared = source ? /* @__PURE__ */ new Map() : void 0;
    const revision = source?.getRevision();
    const prepareWindow = (start, end) => {
      const { didChange, range: fixed } = materializeFixedLayoutStoreRangeAtOffsets(ctx, start, end, prepared);
      if (didChange) syncLayoutStoreState(ctx);
      return fixed && materializeLayoutStoreRange(ctx, fixed.start, fixed.end);
    };
    const secondFrame = viewport.extra !== void 0 && !didReconcile ? prepareWindow(viewport.extra, viewport.extra + 2 * scrollLength) : void 0;
    const prepare = () => prepareWindow(viewport.top, viewport.bottom);
    let range = prepare();
    syncLayoutStoreState(ctx);
    const settleViewport = () => {
      viewport.total = viewport.contentSize();
      if (state.props.getFixedItemSize && viewport.clamp(viewport.scroll) < viewport.scroll) {
        prepareEndScroll(ctx);
        viewport.total = viewport.contentSize();
      }
      for (; ; ) {
        let offset = viewport.offset;
        if (preparingTarget && preparingTarget === state.scrollingTo) {
          offset = state.scroll = state.g = preparingTarget.targetOffset = getCurrentTargetOffset(ctx, preparingTarget);
        }
        if (!viewport.settle(offset)) break;
        range = prepare();
        viewport.total = viewport.contentSize();
      }
    };
    settleViewport();
    let protectedContainerKeys = void 0;
    if (didDataChange && doMVCP && state.props.maintainVisibleContentPosition.data && state.u && state.ha.length > 0) {
      const shouldRestorePosition = state.props.maintainVisibleContentPosition.shouldRestorePosition;
      protectedContainerKeys = new Set(protectedContainerKeys);
      for (const id of state.ha) {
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
          if (prependedCount > 0 && anchorIndex === prependedCount && state.N?.anchors?.has(state.f[anchorIndex]) && materializePrependedPredecessor(ctx, anchorIndex - 1)) {
            syncLayoutStoreState(ctx);
          }
          const saved = viewport.offset;
          const project = () => viewport.move(scrollBeforeMVCP + readAdjustment(), viewport.contentSize());
          project();
          for (; ; ) {
            const { top, bottom } = viewport;
            prepare();
            project();
            if (reconcileLayoutStorePinnedIndices(ctx, currentSticky(), prepared)) project();
            else if (viewport.top === top && viewport.bottom === bottom) break;
          }
          viewport.move(saved);
        } : void 0
      );
    }
    const didMVCPAdjustScroll = !!applyMVCP && (state.scroll !== scrollBeforeMVCP || (peek$(ctx, "c" /* scrollAdjustPending */) ?? 0) !== scrollAdjustPendingBeforeMVCP);
    if (didMVCPAdjustScroll) viewport.move(state.scroll);
    const observedNativeScroll = void 0;
    if (viewport.cover(observedNativeScroll, didMVCPAdjustScroll)) {
      range = prepare();
      settleViewport();
    }
    let pinned = alwaysRenderIndicesSet;
    const pinRows = (start, end = start) => {
      const last = Math.min(dataLength - 1, end);
      if (pinned === alwaysRenderIndicesSet) pinned = new Set(pinned);
      for (let i = Math.max(0, start); i <= last; i++) pinned.add(i);
    };
    let currentStickyIdx = currentSticky();
    while (range) {
      const target = state.scrollingTo;
      let destinationStickyIdx = -1;
      if (target && !target.c && (target.index !== void 0 || didDataChange || state.props.dataSource)) {
        const { start, end, itemOffset } = getScrollTargetViewport(
          ctx,
          target,
          getCurrentTargetOffset(ctx, target)
        );
        state.da = layout?.findIndexRangeAtOffsets(start, end);
        if (target.animated && state.props.getFixedItemSize && stickyHeaderIndicesArr.length) {
          destinationStickyIdx = findCurrentStickyIndex(layout, stickyHeaderIndicesArr, itemOffset, sorted);
        }
      }
      if (!reconcileLayoutStorePinnedIndices(
        ctx,
        currentStickyIdx,
        prepared,
        range,
        destinationStickyIdx,
        pinRows
      ))
        break;
      range = prepare();
      settleViewport();
      pinned = alwaysRenderIndicesSet;
      currentStickyIdx = currentSticky();
    }
    if (!range && state.da) {
      pinRows(state.da.start, state.da.end);
    }
    if (secondFrame) pinRows(secondFrame.start, secondFrame.end);
    const activeStickyIndex = publishSticky(currentStickyIdx);
    if (state.G) return;
    const firstVisibleIndex = viewport.sample(layout, range);
    reconcileContainers(ctx, {
      currentStickyIdx,
      dataLength,
      o: didDataChange,
      drawDistance,
      forceFullItemPositions,
      pinned,
      // A position or sticky-header listener can edit the source during this pass.
      prepared: source === state.indexedData && revision === source.getRevision() ? prepared : void 0,
      prevNumContainers,
      protectedContainerKeys,
      // Initial end alignment has no velocity. After a pause use the last direction.
      reverse: hasActiveInitialScroll(state) ? initialScroll?.viewPosition === 1 : speed < 0 || speed === 0 && state.Aa === -1,
      scroll: viewport.scroll,
      scrollAdjustPending: viewport.pending,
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
  const previousReadyAnchorIndex = state.zb;
  const previousReadyAnchorKey = state.Ab;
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
      const externalEndInset = 0;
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
  const didBecomeReady = isReady && state.Bb;
  state.Bb = !isReady;
  if (canApplySizeChange && didSizeChange) {
    set$(ctx, "anchoredEndSpaceSize", nextSize);
    anchoredEndSpace?.onSizeChanged?.(nextSize);
  }
  if (canApplySizeChange && didEffectiveSizeChange) {
    updateContentMetricsState(ctx);
    updateScroll(ctx, state.scroll, true, { markHasScrolled: false });
  }
  if (isReady && (didSizeChange || didReadyAnchorChange || didBecomeReady)) {
    state.zb = nextAnchorIndex;
    state.Ab = nextAnchorKey;
    anchoredEndSpace?.onReady?.({ anchorIndex: nextAnchorIndex, anchorKey: nextAnchorKey, size: nextSize });
  }
  return nextSize;
}

// src/core/updateItemSizes.ts
function runOrScheduleMVCPRecalculate(ctx, isFollowingEnd) {
  const state = ctx.state;
  if (state.B !== void 0) {
    calculateItemsInView(ctx);
    if (state.B?.keys.size === 0) {
      state.B = void 0;
    }
  } else if (state.E && !isFollowingEnd) {
    if (!state.a.has("v" /* mvcpRecalculate */)) {
      state.a.frame(
        () => calculateItemsInView(ctx, { doMVCP: true, mvcpAdjustmentSource: "item-size" }),
        "v" /* mvcpRecalculate */
      );
    }
  } else {
    state.a.cancel("v" /* mvcpRecalculate */);
    calculateItemsInView(ctx, { doMVCP: true, mvcpAdjustmentSource: "item-size" });
  }
}
function updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal) {
  const state = ctx.state;
  if (state.Sa) {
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
  activeItemSizeBatches ?? (activeItemSizeBatches = /* @__PURE__ */ new Map());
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
  const state = ctx.state;
  const pendingLayout = state.o && !state.ia && state.ta !== state.d;
  if (pendingLayout) schedulePendingDataChangeLayout(ctx);
  if (result.shouldMaintainScrollAtEnd && (pendingLayout || true)) {
    const epoch = state.d;
    state.a.microtask(() => {
      if (epoch === state.d && !state.J) {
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
  } else if (result.didMeasureUserScrollAnchorResetItem && state.B?.keys.size === 0) {
    state.B = void 0;
  }
  if (result.didChange) {
    maybeUpdateAnchoredEndSpace(ctx);
    checkThresholds(ctx);
  }
  if (result.shouldMaintainScrollAtEnd && false) ;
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
function ownsContainer(ctx, containerId, itemKey, generation) {
  return (generation === void 0 || (ctx.state.H[containerId]?.generation ?? 0) === generation) && peek$(ctx, key(containerId)) === itemKey;
}
function hasCurrentIndex(state, itemKey) {
  const index2 = state.indexByKey.get(itemKey);
  if (index2 === void 0 || index2 >= getDataLength(state)) return false;
  const cached = state.f[index2];
  if (cached !== void 0 && cached !== itemKey) return false;
  return cached !== void 0 && !state.o || getDataKey(state, index2) === itemKey;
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
      if (measurement.containerId !== void 0 && (!Number.isFinite(height) || !Number.isFinite(width)))
        continue;
      const { containerId, itemKey, generation } = measurement;
      if (containerId === void 0 || isContainerItemCurrent(ctx, containerId, itemKey, generation))
        updateOneItemSize(ctx, itemKey, measurement.size, result, containerId);
    }
    if (result.didMeasure && !state.u) {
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
    if (result.shouldMaintainScrollAtEnd && true) {
      doMaintainScrollAtEnd(ctx, { prepareOnly: true });
    }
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
      state.f[index2] = itemKey;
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
  if (state.B?.keys.delete(itemKey)) batch.didMeasureUserScrollAnchorResetItem = true;
  const { horizontal, maintainScrollAtEnd } = props;
  const prevSizeKnown = sizesKnown.get(itemKey);
  if (resolved?.fixedItemSize !== void 0 && resolved.fixedItemSize === prevSizeKnown) {
    updateOtherAxisSizeIfNeeded(ctx, sizeObj, horizontal);
    return 0;
  }
  const didMeasurePendingEnd = prevSizeKnown === void 0 && !!state.e;
  if (!batch.didMeasure && state.props.maintainVisibleContentPosition.size) {
    batch.applyMVCPAdjustment = prepareMVCP(ctx, false, "item-size");
  }
  const diff = writeItemSize(ctx, itemKey, index2, itemData, sizeObj, resolved, false);
  const size = sizesKnown.get(itemKey);
  if (diff !== 0 && size !== void 0) {
    const { startBuffered, endBuffered } = state;
    batch.didChange = true;
    if (state.u || state.props.showImmediately) {
      batch.needsRecalculate || (batch.needsRecalculate = index2 !== void 0 && index2 >= startBuffered && index2 <= endBuffered || state.F.has(itemKey));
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
  batch.shouldMaintainScrollAtEnd || (batch.shouldMaintainScrollAtEnd = (diff !== 0 && prevSizeKnown !== size || didMeasurePendingEnd) && (!!maintainScrollAtEnd?.onItemLayout || wasPendingEndMeasurement || !!state.e));
  return diff;
}
function writeItemSize(ctx, itemKey, index2, itemData, sizeObj, resolved, notifyTotalSize) {
  const state = ctx.state;
  const {
    l: sizesKnown,
    qa: averageSizes,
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
  const size = getMeasuredItemSize(rawSize);
  const fixed = fixedItemSize !== void 0;
  if (size !== prevSizeKnown || fixed !== !!state.ga?.has(itemKey)) {
    recordItemSize(state, itemKey, size, fixed);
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

// src/core/measureContainersInLayoutEffect.ts
function measureContainersInLayoutEffect(ctx, targetContainerIds = null) {
  const dataChangeEpoch = ctx.state.d;
  const measurements = [];
  const containerIds = ctx.state.initialScroll?.bootstrap ? ctx.viewRefs.keys() : targetContainerIds ?? ctx.viewRefs.keys();
  for (const containerId of containerIds) {
    const viewRef = ctx.viewRefs.get(containerId);
    const itemKey = peek$(ctx, key(containerId));
    const element = viewRef?.current;
    if (itemKey !== void 0 && element && isContainerItemCurrent(ctx, containerId, itemKey)) {
      const generation = ctx.state.H[containerId]?.generation ?? 0;
      const size = measureContainerLayoutSize(element);
      if (!size) continue;
      setContainerLayoutBaseline(element, size);
      measurements.push({
        containerId,
        generation,
        itemKey,
        size
      });
    }
  }
  if (measurements.length > 0) {
    const layoutState = ctx.state;
    const wasMeasuringInLayout = layoutState.Ua;
    layoutState.Ua = true;
    try {
      updateItemSizesBatch(ctx, measurements);
    } finally {
      layoutState.Ua = wasMeasuringInLayout;
    }
    if (!ctx.state.initialScroll?.bootstrap) return;
    ctx.state.a.microtask(() => {
      const state = ctx.state;
      const bootstrap = state.initialScroll?.bootstrap;
      if (bootstrap?.visibleIndices?.length && state.d === dataChangeEpoch) {
        const measuredKeys = /* @__PURE__ */ new Set();
        for (const { containerId, generation, itemKey } of measurements) {
          if (ownsContainer(ctx, containerId, itemKey, generation)) measuredKeys.add(itemKey);
        }
        const isCurrentViewportMeasured = bootstrap.visibleIndices.every(
          (index2) => measuredKeys.has(getId(state, index2))
        );
        const isCurrentBufferMeasured = Array.from(state.F.keys()).every((key2) => {
          const index2 = state.indexByKey.get(key2);
          return index2 === void 0 || index2 < state.startBuffered || index2 > state.endBuffered || measuredKeys.has(key2);
        });
        const physicalMax = state.h.current?.getMaxScrollOffset?.();
        const layoutMax = getScrollRangeEnd(ctx);
        if (isCurrentViewportMeasured && isCurrentBufferMeasured && physicalMax !== void 0 && Math.abs(physicalMax - layoutMax) <= 1) {
          evaluateBootstrapInitialScroll(ctx);
        }
      }
    }, "e" /* bootstrapMeasuredLayout */);
  }
}
var typedForwardRef = React17__namespace.forwardRef;
var typedMemo = React17__namespace.memo;

// src/utils/reordering.ts
function sortContainerElements(ctx) {
  let parent = null;
  const indexByElement = /* @__PURE__ */ new Map();
  for (const [containerId, viewRef] of ctx.viewRefs) {
    const element = viewRef.current;
    const index2 = peek$(ctx, index(containerId));
    if (element && index2 !== void 0) {
      parent ?? (parent = element.parentElement);
      indexByElement.set(element, index2);
    }
  }
  if (parent) {
    sortDOMElements(parent, indexByElement);
  }
}
function sortDOMElements(container, indexByElement) {
  const elements = Array.from(container.children);
  if (elements.length <= 1) return elements;
  const indices = elements.map((element) => indexByElement.get(element) ?? Infinity);
  if (indices.every((value, i) => i === 0 || indices[i - 1] <= value)) return;
  const focusRoot = container.getRootNode();
  const focused = focusRoot.activeElement;
  const anchor = focused && focused !== container.ownerDocument.body ? elements.findIndex((el) => el.contains(focused)) : -1;
  const tails = [];
  const previous = [];
  const order = [];
  for (let i = 0; i < elements.length; i++) {
    order.push(i);
    const index2 = indices[i];
    if (anchor >= 0 && (i < anchor ? index2 > indices[anchor] : index2 < indices[anchor])) continue;
    let low = 0, high = tails.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (indices[tails[mid]] <= index2) low = mid + 1;
      else high = mid;
    }
    previous[i] = tails[low - 1];
    tails[low] = i;
  }
  order.sort((a, b) => indices[a] - indices[b]);
  let stable = tails[tails.length - 1];
  let next = null;
  for (let i = order.length - 1; i >= 0; i--) {
    const slot = order[i];
    const element = elements[slot];
    if (slot === stable) stable = previous[slot];
    else if (container.isConnected && "moveBefore" in container && typeof container.moveBefore === "function") {
      container.moveBefore(element, next);
    } else container.insertBefore(element, next);
    next = element;
  }
  if (focused && focused !== focusRoot.activeElement && focused.isConnected) {
    focused.focus({ preventScroll: true });
  }
}

// src/components/ContainerLayoutCoordinator.tsx
var ContainerLayoutCoordinator = /* @__PURE__ */ typedMemo(function ContainerLayoutCoordinatorComponent({
  children
}) {
  const ctx = useStateContext();
  const containerLayoutEpoch = useSelector$("b" /* containerLayoutEpoch */);
  React17__namespace.useLayoutEffect(() => {
    {
      sortContainerElements(ctx);
    }
    const targetContainerIds = getContainerLayoutEffectScope(ctx);
    if (targetContainerIds !== void 0) {
      measureContainersInLayoutEffect(ctx, targetContainerIds);
    }
  }, [ctx, containerLayoutEpoch]);
  return children;
});
var getComponent = (Component) => {
  if (React17__namespace.isValidElement(Component)) {
    return Component;
  }
  if (Component) {
    return /* @__PURE__ */ React17__namespace.createElement(Component, null);
  }
  return null;
};

// src/components/PositionView.tsx
var isRNWeb = typeof document !== "undefined" && !!document.getElementById("react-native-stylesheet");
var baseCss = {
  contain: "paint layout style",
  ...isRNWeb ? {
    display: "flex",
    flexDirection: "column"
  } : {}
};
var PositionViewState = /* @__PURE__ */ typedMemo(function PositionViewState2({
  id,
  horizontal,
  style,
  refView,
  ...props
}) {
  const position2 = useSelector$(position(id)) ?? POSITION_OUT_OF_VIEW;
  const composed = isArray(style) ? Object.assign({}, ...style) : style;
  const combinedStyle = horizontal ? { ...baseCss, ...composed, left: position2 } : { ...baseCss, ...composed, top: position2 };
  const {
    animatedScrollY: _animatedScrollY,
    nativeID: _nativeID,
    onLayout: _onLayout,
    onLayoutChange: _onLayoutChange,
    stickyHeaderConfig: _stickyHeaderConfig,
    ...webProps
  } = props;
  return /* @__PURE__ */ React17__namespace.createElement("div", { ref: refView, ...webProps, style: combinedStyle });
});
var PositionViewSticky = /* @__PURE__ */ typedMemo(function PositionViewSticky2({
  id,
  horizontal,
  style,
  refView,
  animatedScrollY: _animatedScrollY,
  nativeID: _nativeID,
  stickyHeaderConfig,
  onLayout: _onLayout,
  onLayoutChange: _onLayoutChange,
  children,
  ...webProps
}) {
  const [position2 = POSITION_OUT_OF_VIEW, activeStickyIndex, itemIndex] = useArr$([
    position(id),
    "activeStickyIndex",
    index(id)
  ]);
  const composed = React17__namespace.useMemo(
    () => (isArray(style) ? Object.assign({}, ...style) : style) ?? {},
    [style]
  );
  const viewStyle = React17__namespace.useMemo(() => {
    const styleBase = { ...baseCss, ...composed };
    delete styleBase.transform;
    const offset = stickyHeaderConfig?.offset ?? 0;
    const isActive = activeStickyIndex === itemIndex;
    styleBase.position = isActive ? "sticky" : "absolute";
    styleBase.zIndex = itemIndex + 1e3;
    if (horizontal) {
      styleBase.left = isActive ? offset : position2;
    } else {
      styleBase.top = isActive ? offset : position2;
    }
    return styleBase;
  }, [composed, horizontal, position2, itemIndex, activeStickyIndex, stickyHeaderConfig?.offset]);
  const renderStickyHeaderBackdrop = React17__namespace.useMemo(
    () => stickyHeaderConfig?.backdropComponent ? /* @__PURE__ */ React17__namespace.createElement(
      "div",
      {
        style: {
          inset: 0,
          pointerEvents: "none",
          position: "absolute"
        }
      },
      getComponent(stickyHeaderConfig.backdropComponent)
    ) : null,
    [stickyHeaderConfig?.backdropComponent]
  );
  return /* @__PURE__ */ React17__namespace.createElement("div", { ref: refView, style: viewStyle, ...webProps }, renderStickyHeaderBackdrop, children);
});
var PositionView = PositionViewState;
function useLatestRef(value) {
  const ref = React17__namespace.useRef(value);
  React17__namespace.useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

// src/state/ContextContainer.ts
var ContextContainer = /* @__PURE__ */ React17.createContext(null);
var NO_CONTAINER_ID = -1;
function useContextContainer() {
  return React17.useContext(ContextContainer);
}
function useAdaptiveRender() {
  return useSelector$("adaptiveRender");
}
function useAdaptiveRenderChange(callback) {
  const ctx = useStateContext();
  const callbackRef = useLatestRef(callback);
  React17.useLayoutEffect(() => {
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
      subscribeToKey(ctx.Ia, viewabilityKey(id, configId), notify2),
      ctx.W.get(configId)?.byContainer[id]
    ],
    configId
  );
}
function useViewabilityAmount(callback) {
  useRowViewability(callback, (ctx, id, notify2) => [
    subscribeToKey(ctx.Ha, id, notify2),
    ctx.ja.get(id)
  ]);
}
function useRowViewability(callback, listen, configId) {
  const ctx = useStateContext();
  const id = useContextContainer()?.containerId;
  const callbackRef = useLatestRef(callback);
  React17.useEffect(() => {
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
  const previous = React17.useRef(void 0);
  React17.useEffect(() => {
    const prev = previous.current;
    if (ready && prev && prev.key !== key2) {
      return effect({ index: index2, item, prevIndex: prev.index, prevItem: prev.item });
    }
  }, [ready, key2]);
  React17.useEffect(() => {
    previous.current = ready ? { index: index2, item, key: key2 } : void 0;
  }, [ready, key2, index2, item]);
}
function useRecyclingState(valueOrFun) {
  const containerContext = useContextContainer();
  const ctx = useStateContext();
  const id = containerContext?.containerId ?? NO_CONTAINER_ID;
  const key2 = useSelector$(key(id));
  const owner = React17.useMemo(() => {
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
  const [edit, dispatch] = React17.useReducer((prev, update2) => {
    if (!update2) return null;
    if (update2.owner !== owner) return prev;
    const current = prev?.owner === owner ? prev.value : owner.value;
    const next = isFunction(update2.value) ? update2.value(current) : update2.value;
    return Object.is(current, next) ? prev : { owner, value: next };
  }, null);
  if (edit && edit.owner !== owner) dispatch(null);
  const triggerLayout = containerContext?.triggerLayout;
  const setState = React17.useCallback(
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
  return isLastItem ? null : /* @__PURE__ */ React17__namespace.createElement(ItemSeparatorComponent, { leadingItem });
}

// src/hooks/createResizeObserver.ts
var globalResizeObserver = null;
function getGlobalResizeObserver() {
  if (!globalResizeObserver) {
    globalResizeObserver = new ResizeObserver((entries) => {
      batchItemSizeUpdates(() => {
        for (const entry of entries) {
          const box = observedBoxes.get(entry.target);
          if (box) for (const callback of box.callbacks) callback(entry);
        }
      });
    });
  }
  return globalResizeObserver;
}
function createResizeObserver(element, callback) {
  if (typeof ResizeObserver === "undefined" || !element) {
    return () => {
    };
  }
  const box = getObservedBox(element);
  if (!box.observer) {
    box.observer = getGlobalResizeObserver();
    box.observer.observe(element, { box: "border-box" });
  }
  box.callbacks.add(callback);
  return () => {
    if (box.callbacks.delete(callback) && !box.callbacks.size) {
      observedBoxes.delete(element);
      box.observer?.unobserve(element);
    }
  };
}

// src/hooks/useOnLayoutSync.tsx
function useOnLayoutSync(options) {
  const { ref, measureInLayoutEffect = true, onLayoutChange, onLayoutProp, webExternalScroll = false } = options;
  const latest = React17.useRef(options);
  const onExternalLayout = React17.useCallback(
    (event) => {
      onLayoutChange(event.nativeEvent.layout, false);
      onLayoutProp?.(event);
    },
    [onLayoutChange, onLayoutProp]
  );
  const observed = React17.useRef(null);
  const stop = () => {
    observed.current?.stop?.();
    observed.current = null;
  };
  React17.useLayoutEffect(() => stop, [measureInLayoutEffect, webExternalScroll]);
  React17.useLayoutEffect(() => {
    const remeasure = latest.current.measureOnChange !== options.measureOnChange;
    latest.current = options;
    if (webExternalScroll) return;
    const current = ref.current;
    const element = current?.getScrollableNode?.() ?? current;
    if (observed.current?.element === element) {
      if (remeasure) observed.current.emit(element.getBoundingClientRect());
      return;
    }
    stop();
    if (!element) return;
    const baseline = measureInLayoutEffect ? {} : getObservedBox(element);
    const emit = (rect, initial = false) => {
      const callbacks = latest.current;
      const changed = updateLayoutBaseline(baseline, rect);
      if (!initial && !callbacks.webLayoutResync?.() && !changed) return;
      const { height, width, left: x, top: y } = rect;
      if (height === 0 && width === 0) return;
      const layout = { height, width, x, y };
      callbacks.onLayoutChange(layout, initial);
      callbacks.onLayoutProp?.({ nativeEvent: { layout } });
    };
    if (measureInLayoutEffect) emit(element.getBoundingClientRect(), true);
    const unsubscribe = createResizeObserver(element, ({ borderBoxSize, contentRect, target }) => {
      const box = Array.isArray(borderBoxSize) ? borderBoxSize[0] : borderBoxSize;
      if (box) {
        emit({ height: box.blockSize, left: contentRect.left, top: contentRect.top, width: box.inlineSize });
      } else if (target instanceof HTMLElement) emit(target.getBoundingClientRect());
      else if (contentRect) emit(contentRect);
    });
    observed.current = { element, emit, stop: unsubscribe };
  });
  return webExternalScroll ? { onLayout: onExternalLayout } : {};
}

// src/hooks/useContainerMeasurement.tsx
var pendingShrinks;
function scheduleWebShrink(confirm) {
  if (!pendingShrinks) {
    const batch = /* @__PURE__ */ new Set();
    pendingShrinks = batch;
    requestAnimationFrame(() => {
      pendingShrinks = void 0;
      batchItemSizeUpdates(() => {
        for (const measure of batch) measure();
      });
    });
  }
  pendingShrinks.add(confirm);
}
function cancelMeasurement(state) {
  if (state.pendingMeasure) {
    pendingShrinks?.delete(state.pendingMeasure);
    state.pendingMeasure = void 0;
  }
}
function processContainerLayout({ containerId, ctx, rectangle, ref, state }) {
  const listState = ctx.state;
  const itemKey = state.itemKey;
  const generation = listState.H[containerId]?.generation ?? 0;
  cancelMeasurement(state);
  measureRowsSkippedWhileHidden(ctx);
  function apply(size = rectangle) {
    if (state.itemKey !== itemKey || (listState.H[containerId]?.generation ?? 0) !== generation) {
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
  const axis = state.horizontal ? "width" : "height";
  {
    const previous = listState.l.get(itemKey);
    if (previous !== void 0 && roundSize(rectangle[axis]) + 1 < previous && !isInMVCPActiveMode(listState)) {
      const confirm = () => {
        if (state.pendingMeasure !== confirm) return;
        state.pendingMeasure = void 0;
        if (state.itemKey !== itemKey) return;
        const element = ref.current;
        const size = element ? measureContainerLayoutSize(element) : rectangle;
        if (size) apply(size);
      };
      state.pendingMeasure = confirm;
      scheduleWebShrink(confirm);
      return;
    }
  }
  apply();
}
function useContainerMeasurement({
  containerId,
  ctx,
  horizontal,
  itemKey
}) {
  const ref = React17.useMemo(() => {
    const row = {
      containerId,
      current: null,
      horizontal,
      itemKey,
      onLayoutChange: (rectangle) => processContainerLayout({ containerId, ctx, rectangle, ref: row, state: row }),
      triggerLayout: () => scheduleContainerLayout(ctx, containerId)
    };
    return row;
  }, [containerId, ctx]);
  React17.useLayoutEffect(() => {
    ctx.viewRefs.set(containerId, ref);
    return () => {
      cancelMeasurement(ref);
      if (ctx.viewRefs.get(containerId) === ref) ctx.viewRefs.delete(containerId);
    };
  }, [containerId, ctx, ref]);
  React17.useLayoutEffect(() => {
    ref.horizontal = horizontal;
    ref.itemKey = itemKey;
    ref.triggerLayout();
  });
  const { onLayout } = useOnLayoutSync({
    measureInLayoutEffect: false,
    onLayoutChange: ref.onLayoutChange,
    ref,
    webLayoutResync: () => isInMVCPActiveMode(ctx.state)
  });
  return { onLayout, ref };
}

// src/components/Container.tsx
var verticalItemStyle = { left: 0, position: "absolute", right: 0, top: 0 };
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
    const { columnGap, rowGap, gap: gap2 } = columnWrapperStyle;
    if (horizontal) {
      paddingStyles = {
        paddingBottom: numColumns > 1 ? (rowGap || gap2 || 0) / 2 : void 0,
        paddingRight: columnGap || gap2 || void 0,
        paddingTop: numColumns > 1 ? (rowGap || gap2 || 0) / 2 : void 0
      };
    } else {
      paddingStyles = {
        paddingBottom: rowGap || gap2 || void 0,
        paddingLeft: numColumns > 1 ? (columnGap || gap2 || 0) / 2 : void 0,
        paddingRight: numColumns > 1 ? (columnGap || gap2 || 0) / 2 : void 0
      };
    }
  }
  return horizontal ? {
    bottom: contentContainerAlignItems === "flex-end" && numColumns === 1 ? 0 : void 0,
    boxSizing: paddingStyles ? "border-box" : void 0,
    direction: isHorizontalRTLList && true ? "ltr" : void 0,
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
  const containerStyle = React17__namespace.useContext(ContainerStyleContext);
  const { columnWrapperStyle, animatedScrollY } = containerStyle ?? ctx;
  const { contentContainerAlignItems, positionComponentInternal, rtl } = containerStyle ?? ctx.state.props;
  const single = containerStyle?.numColumns === 1;
  const [data2, dataVersion2, extraData, itemIndex, column2 = 0, span2 = 1, columns = 1] = useArr$([
    data(id),
    dataVersion(id),
    "f" /* extraData */,
    index(id),
    ...single ? [] : [column(id), span(id), "h" /* numColumns */]
  ]);
  const numColumns = containerStyle?.numColumns ?? columns;
  const isSticky = containerStyle?.stickyHeaderIndicesSet.has(itemIndex);
  const { onLayout, ref } = useContainerMeasurement({
    containerId: id,
    ctx,
    horizontal,
    itemKey
  });
  const style = React17.useMemo(() => {
    if (!horizontal && numColumns === 1 && !columnWrapperStyle) return verticalItemStyle;
    return getContainerPositionStyle({
      columnWrapperStyle,
      contentContainerAlignItems,
      hasItemSeparator: !!ItemSeparatorComponent,
      horizontal,
      isHorizontalRTLList: isHorizontalRTLProps({ horizontal, rtl }),
      numColumns,
      otherAxisPos: numColumns > 1 ? `${((column2 > 0 ? column2 : 1) - 1) / numColumns * 100}%` : 0,
      otherAxisSize: numColumns > 1 ? `${Math.min(Math.max(span2 || 1, 1), numColumns) / numColumns * 100}%` : void 0
    });
  }, [
    horizontal,
    rtl,
    column2,
    span2,
    columnWrapperStyle,
    contentContainerAlignItems,
    numColumns,
    ItemSeparatorComponent
  ]);
  const renderCache = React17.useMemo(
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
  const PositionComponent = isSticky ? PositionViewSticky : positionComponentInternal ?? PositionView;
  return /* @__PURE__ */ React17__namespace.createElement(
    PositionComponent,
    {
      animatedScrollY: isSticky ? animatedScrollY : void 0,
      horizontal,
      id,
      key: recycleItems ? void 0 : itemKey,
      nativeID: void 0,
      onLayout,
      refView: ref,
      stickyHeaderConfig,
      style
    },
    /* @__PURE__ */ React17__namespace.createElement(ContextContainer.Provider, { value: ref }, renderedItem, renderedItemInfo && ItemSeparatorComponent && /* @__PURE__ */ React17__namespace.createElement(Separator, { ItemSeparatorComponent, leadingItem: renderedItemInfo.item }))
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
  return /* @__PURE__ */ React17__namespace.createElement(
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
var ContainerSlot = /* @__PURE__ */ typedMemo(ContainerSlotBase);
function useFreshDataTransitionVisibility(readyToRender, transitionEpoch) {
  const [completedTransitionEpoch, setCompletedTransitionEpoch] = React17.useState(transitionEpoch);
  const hasPresentedContent = React17.useRef(false);
  React17.useLayoutEffect(() => {
    if (readyToRender) hasPresentedContent.current = true;
    setCompletedTransitionEpoch(transitionEpoch);
  }, [readyToRender, transitionEpoch]);
  return readyToRender || hasPresentedContent.current ;
}

// src/components/Containers.tsx
var ContainersInner = /* @__PURE__ */ typedMemo(function ContainersInner2({
  Q: freshDataTransitionEpoch,
  horizontal,
  numColumns,
  children
}) {
  const ctx = useStateContext();
  const containerStyle = React17__namespace.useContext(ContainerStyleContext);
  const { columnWrapperStyle } = containerStyle ?? ctx;
  const props = containerStyle ?? ctx.state.props;
  const isHorizontalRTLList = isHorizontalRTLProps(props);
  const [otherAxisSize, readyToRender, totalSize] = useArr$(["otherAxisSize", "readyToRender", "totalSize"]);
  const showEstimatedItems = !!props.showImmediately && !hasActiveInitialScroll(ctx.state);
  const canShowItems = !!readyToRender || showEstimatedItems;
  const isVisible = useFreshDataTransitionVisibility(canShowItems, freshDataTransitionEpoch);
  const style = horizontal ? {
    direction: isHorizontalRTLList ? "ltr" : void 0,
    flexShrink: 0,
    minHeight: otherAxisSize,
    opacity: isVisible ? 1 : 0,
    position: "relative",
    width: totalSize
  } : { height: totalSize, minWidth: otherAxisSize, opacity: isVisible ? 1 : 0, position: "relative" };
  if (!canShowItems) {
    style.pointerEvents = "none";
  }
  if (columnWrapperStyle && numColumns > 1) {
    const { columnGap, rowGap, gap: gap2 } = columnWrapperStyle;
    const gapX = columnGap || gap2 || 0;
    const gapY = rowGap || gap2 || 0;
    if (horizontal) {
      if (gapY) {
        style.marginTop = style.marginBottom = -gapY / 2;
      }
      if (gapX) {
        style.marginRight = -gapX;
      }
    } else {
      if (gapY) {
        style.marginBottom = -gapY;
      }
    }
  }
  return /* @__PURE__ */ React17__namespace.createElement("div", { style }, /* @__PURE__ */ React17__namespace.createElement(ContainerLayoutCoordinator, null, children));
});
var Containers = /* @__PURE__ */ typedMemo(function Containers2({
  Q: freshDataTransitionEpoch,
  horizontal,
  recycleItems,
  renderRows = true,
  ItemSeparatorComponent,
  getRenderedItem: getRenderedItem2,
  stickyHeaderConfig
}) {
  const [numContainersPooled, numColumns] = useArr$(["numContainersPooled", "h" /* numColumns */]);
  const containers = [];
  for (let i = 0; renderRows && i < numContainersPooled; i++) {
    containers.push(
      /* @__PURE__ */ React17__namespace.createElement(
        ContainerSlot,
        {
          getRenderedItem: getRenderedItem2,
          horizontal,
          ItemSeparatorComponent,
          id: i,
          key: i,
          recycleItems,
          stickyHeaderConfig
        }
      )
    );
  }
  return /* @__PURE__ */ React17__namespace.createElement(
    ContainersInner,
    {
      Q: freshDataTransitionEpoch,
      horizontal,
      numColumns
    },
    containers
  );
});

// src/platform/StyleSheet.tsx
function flattenStyles(styles) {
  if (isArray(styles)) {
    return Object.assign({}, ...styles.filter(Boolean));
  }
  return styles;
}
var StyleSheet = {
  create: (styles) => styles,
  flatten: (style) => flattenStyles(style)
};
function useRafCoalescer(callback) {
  const callbackRef = useLatestRef(callback);
  const rafIdRef = React17.useRef(void 0);
  const coalescer = React17.useMemo(
    () => ({
      cancel() {
        if (rafIdRef.current !== void 0) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = void 0;
        }
      },
      flush() {
        coalescer.cancel();
        callbackRef.current();
      },
      schedule() {
        if (rafIdRef.current !== void 0) {
          return false;
        }
        const rafId = requestAnimationFrame(() => {
          if (rafIdRef.current !== rafId) {
            return;
          }
          rafIdRef.current = void 0;
          callbackRef.current();
        });
        rafIdRef.current = rafId;
        return true;
      }
    }),
    []
  );
  React17.useEffect(
    () => () => {
      coalescer.cancel();
    },
    [coalescer]
  );
  return coalescer;
}

// src/utils/wheelGesture.ts
var WHEEL_GESTURE_GAP_MS = 100;
function normalizeWheelDelta(delta, mode2, pageSize) {
  return delta * (mode2 === 1 ? 16 : mode2 === 2 && pageSize > 0 ? pageSize : 1);
}
function getWheelGesture(previous, delta, time, momentum) {
  const magnitude = Math.abs(delta);
  const isNew = momentum !== true && (!previous || time - previous.time > WHEEL_GESTURE_GAP_MS || Math.sign(delta) !== Math.sign(previous.delta) || momentum === false && previous.momentum === true || momentum === void 0 && previous.decaying && magnitude >= Math.max(10, previous.peak * 0.5) && magnitude > Math.abs(previous.delta) * 1.5);
  const peak = !previous || isNew ? magnitude : Math.max(previous.peak, magnitude);
  const decaying = !isNew && (!!previous?.decaying || magnitude < peak * 0.8);
  return { decaying, delta, isNew, momentum, peak, time };
}

// src/components/webScrollUtils.ts
function isWindowTarget(target) {
  return typeof window !== "undefined" && target === window;
}
function getScrollPosition(target) {
  if (isWindowTarget(target)) {
    return { x: target.scrollX ?? target.pageXOffset ?? 0, y: target.scrollY ?? target.pageYOffset ?? 0 };
  }
  return { x: target?.scrollLeft ?? 0, y: target?.scrollTop ?? 0 };
}
function getElementScrollPosition(element, target, rtlStart = false) {
  const rect = element?.getBoundingClientRect();
  const scroll = getScrollPosition(target);
  const parent = target && !isWindowTarget(target) ? target : null;
  const parentRect = parent?.getBoundingClientRect();
  const startAdjustment = rtlStart ? (rect?.width ?? 0) - (isWindowTarget(target) ? target.document.documentElement.clientWidth : parent?.clientWidth ?? 0) : 0;
  return {
    left: (rect?.left ?? 0) - (parentRect?.left ?? 0) - (parent?.clientLeft ?? 0) + scroll.x + startAdjustment,
    top: (rect?.top ?? 0) - (parentRect?.top ?? 0) - (parent?.clientTop ?? 0) + scroll.y
  };
}
function getContentSize2(content) {
  return { height: content?.scrollHeight ?? 0, width: content?.scrollWidth ?? 0 };
}
function getScrollContentSize(scrollElement, contentElement, externalTarget) {
  return getContentSize2(externalTarget !== void 0 ? contentElement : scrollElement);
}
function getLayoutMeasurement(scrollElement, externalTarget, horizontal) {
  if (externalTarget !== void 0) {
    const rect = scrollElement?.getBoundingClientRect();
    const viewport = isWindowTarget(externalTarget) ? { height: externalTarget.innerHeight, width: externalTarget.innerWidth } : { height: externalTarget?.clientHeight ?? 0, width: externalTarget?.clientWidth ?? 0 };
    return {
      height: horizontal ? rect?.height ?? scrollElement?.clientHeight ?? 0 : viewport.height,
      width: horizontal ? viewport.width : rect?.width ?? scrollElement?.clientWidth ?? 0
    };
  }
  return { height: scrollElement?.clientHeight ?? 0, width: scrollElement?.clientWidth ?? 0 };
}
function clampOffset(offset, maxOffset) {
  return Math.max(0, Math.min(offset, maxOffset));
}
function getMaxOffset(contentSize, layoutMeasurement, horizontal) {
  const axis = horizontal ? "width" : "height";
  return Math.max(0, contentSize[axis] - layoutMeasurement[axis]);
}
function resolveScrollableNode(scrollElement, externalTarget) {
  if (isWindowTarget(externalTarget)) {
    return document.scrollingElement || document.documentElement || document.body;
  }
  return externalTarget === void 0 ? scrollElement : externalTarget;
}
function resolveScrollEventTarget(scrollElement, externalTarget) {
  return externalTarget === void 0 ? scrollElement : externalTarget;
}
function getLayoutRectangle(element, externalTarget, horizontal) {
  if (externalTarget === void 0) {
    const rect = element.getBoundingClientRect();
    return { height: rect.height, width: rect.width, x: rect.left, y: rect.top };
  }
  const { left, top } = getElementScrollPosition(element, externalTarget);
  const { height, width } = getLayoutMeasurement(element, externalTarget, horizontal);
  return { height, width, x: left, y: top };
}
function resolveExternalScrollOffset({
  clampedOffset,
  horizontal,
  listPos,
  scroll
}) {
  return {
    left: horizontal ? listPos.left + clampedOffset : scroll.x,
    top: horizontal ? scroll.y : listPos.top + clampedOffset
  };
}
function ownsScrollInput(target, scroller, horizontal, direction = 0) {
  let element = target;
  if (element?.nodeType !== 1) element = element?.parentElement ?? null;
  while (element && element !== scroller) {
    const style = getComputedStyle(element);
    const overflow = horizontal ? style.overflowX : style.overflowY;
    if (/auto|scroll|overlay/.test(overflow)) {
      const overscroll = horizontal ? style.overscrollBehaviorX : style.overscrollBehaviorY;
      if (/contain|none/.test(overscroll || style.overscrollBehavior)) return false;
      const size = horizontal ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
      const offset = horizontal ? element.scrollLeft + (style.direction === "rtl" ? size : 0) : element.scrollTop;
      if (size > 1 && (direction === 0 || (direction > 0 ? offset < size - 1 : offset > 1))) return false;
    }
    element = element.parentElement;
  }
  return element === scroller;
}

// src/components/observeScrollLayout.ts
function observeScrollLayout(element, owner, onLayout) {
  if (owner === null) return;
  const resizeObserver = new ResizeObserver(onLayout);
  const mutationObserver = owner === void 0 ? void 0 : new MutationObserver(observe);
  function observe() {
    resizeObserver.disconnect();
    mutationObserver?.disconnect();
    resizeObserver.observe(element);
    if (owner !== void 0) {
      for (let node = element; node && node !== owner; node = node.parentElement) {
        const parent = node.parentElement;
        if (parent) {
          resizeObserver.observe(parent);
          mutationObserver?.observe(parent, { childList: true });
        }
        for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
          resizeObserver.observe(sibling);
        }
      }
    }
    onLayout();
  }
  observe();
  if (isWindowTarget(owner)) owner.addEventListener("resize", onLayout);
  return () => {
    resizeObserver.disconnect();
    mutationObserver?.disconnect();
    if (isWindowTarget(owner)) owner.removeEventListener("resize", onLayout);
  };
}

// src/components/webConstants.ts
var LEGEND_LIST_CONTENT_CONTAINER_CLASS = "legend-list-content-container";
var LEGEND_LIST_SCROLLBAR_X_HIDDEN_CLASS = "legend-list-scrollbar-x-hidden";
var LEGEND_LIST_SCROLLBAR_Y_HIDDEN_CLASS = "legend-list-scrollbar-y-hidden";

// src/components/ListComponentScrollView.tsx
var SCROLLBAR_HIDDEN_STYLE_ID = "legend-list-scrollbar-axis-hidden-style";
var SCROLL_END_FALLBACK_MS = 200;
var WHEEL_PASSIVE_RESTORE_MS = 1e3;
var SCROLLBAR_HIDDEN_STYLE = `.${LEGEND_LIST_SCROLLBAR_Y_HIDDEN_CLASS}::-webkit-scrollbar:vertical{width:0;display:none;}.${LEGEND_LIST_SCROLLBAR_X_HIDDEN_CLASS}::-webkit-scrollbar:horizontal{height:0;display:none;}`;
function ensureScrollbarHiddenStyle() {
  if (typeof document === "undefined" || document.getElementById(SCROLLBAR_HIDDEN_STYLE_ID)) {
    return;
  }
  const styleElement = document.createElement("style");
  styleElement.id = SCROLLBAR_HIDDEN_STYLE_ID;
  styleElement.textContent = SCROLLBAR_HIDDEN_STYLE;
  document.head.appendChild(styleElement);
}
function getFiniteSnapOffsets(snapToOffsets) {
  if (!snapToOffsets?.length) {
    return [];
  }
  const snapOffsets = [];
  const seen = /* @__PURE__ */ new Set();
  for (const offset of snapToOffsets) {
    if (Number.isFinite(offset) && !seen.has(offset)) {
      seen.add(offset);
      snapOffsets.push(offset);
    }
  }
  return snapOffsets;
}
function getSnapAnchorStyle(offset, horizontal) {
  return {
    height: horizontal ? "100%" : 1,
    left: horizontal ? offset : 0,
    pointerEvents: "none",
    position: "absolute",
    scrollSnapAlign: "start",
    top: horizontal ? 0 : offset,
    width: horizontal ? 1 : "100%"
  };
}
var ListComponentScrollView = /* @__PURE__ */ React17.forwardRef(function ListComponentScrollView2({
  children,
  style,
  contentContainerClassName,
  contentContainerStyle,
  horizontal = false,
  contentOffset,
  maintainVisibleContentPosition,
  listProps,
  onScroll: onScroll2,
  onInternalScrollEnd,
  onMomentumScrollBegin: _onMomentumScrollBegin,
  onMomentumScrollEnd: _onMomentumScrollEnd,
  showsHorizontalScrollIndicator = true,
  showsVerticalScrollIndicator = true,
  refreshControl,
  useWindowScroll = false,
  scrollElement: externalScrollElement,
  onLayout,
  ...props
}, ref) {
  const ctx = useStateContext();
  const anchoredEndSpaceSize = useSelector$("anchoredEndSpaceSize");
  const scrollRef = React17.useRef(null);
  const contentRef = React17.useRef(null);
  const externalTarget = externalScrollElement === void 0 && useWindowScroll ? typeof window === "undefined" ? null : window : externalScrollElement;
  const isWindowScroll = isWindowTarget(externalTarget);
  const isExternalScroll = externalTarget !== void 0;
  const getScrollTarget = React17.useCallback(
    () => resolveScrollEventTarget(scrollRef.current, externalTarget),
    [externalTarget]
  );
  const getMaxScrollOffset = React17.useCallback(() => {
    const scrollElement = scrollRef.current;
    const contentSize = getScrollContentSize(scrollElement, contentRef.current, externalTarget);
    const layoutMeasurement = getLayoutMeasurement(scrollElement, externalTarget, horizontal);
    return getMaxOffset(contentSize, layoutMeasurement, horizontal);
  }, [externalTarget, horizontal]);
  const getExternalListPosition = React17.useCallback(
    () => getElementScrollPosition(
      scrollRef.current,
      externalTarget,
      horizontal && isHorizontalRTL(ctx.state) && getNativeHorizontalRTLScrollType(ctx.state) === "negative"
    ),
    [ctx, externalTarget, horizontal]
  );
  const getRawScrollOffset = React17.useCallback(() => {
    const element = scrollRef.current;
    if (isExternalScroll) {
      const scroll = getScrollPosition(externalTarget);
      const listPos = getExternalListPosition();
      return horizontal ? scroll.x - listPos.left : scroll.y - listPos.top;
    }
    return (horizontal ? element?.scrollLeft : element?.scrollTop) ?? 0;
  }, [externalTarget, getExternalListPosition, horizontal, isExternalScroll]);
  const clampScrollOffset2 = React17.useCallback(
    (offset) => {
      const maxOffset = getMaxScrollOffset();
      return horizontal && isHorizontalRTL(ctx.state) && getNativeHorizontalRTLScrollType(ctx.state) === "negative" ? -clampOffset(-offset, maxOffset) : clampOffset(offset, maxOffset);
    },
    [ctx, getMaxScrollOffset, horizontal]
  );
  const isScrollInRange = React17.useCallback(() => {
    if (!isExternalScroll) return true;
    const offset = getRawScrollOffset();
    return Math.abs(offset - clampScrollOffset2(offset)) <= 1;
  }, [clampScrollOffset2, getRawScrollOffset, isExternalScroll]);
  const getCurrentScrollOffset = React17.useCallback(() => {
    const offset = getRawScrollOffset();
    return isExternalScroll ? clampScrollOffset2(offset) : offset;
  }, [clampScrollOffset2, getRawScrollOffset, isExternalScroll]);
  const scrollToLocalOffset = React17.useCallback(
    (offset, animated) => {
      const target = getScrollTarget();
      if (!target || typeof target.scrollTo !== "function") {
        return;
      }
      const behavior = animated ? "smooth" : "instant";
      const options = { behavior };
      if (isExternalScroll) {
        const scroll = getScrollPosition(externalTarget);
        const listPos = getExternalListPosition();
        const { left, top } = resolveExternalScrollOffset({
          clampedOffset: clampScrollOffset2(offset),
          horizontal,
          listPos,
          scroll
        });
        options.left = left;
        options.top = top;
      } else {
        const maxOffset = getMaxScrollOffset();
        if (horizontal) {
          options.left = offset < 0 ? -clampOffset(-offset, maxOffset) : clampOffset(offset, maxOffset);
        } else {
          options.top = clampOffset(offset, maxOffset);
        }
      }
      target.scrollTo(options);
    },
    [
      clampScrollOffset2,
      externalTarget,
      getExternalListPosition,
      getMaxScrollOffset,
      getScrollTarget,
      horizontal,
      isExternalScroll
    ]
  );
  React17.useImperativeHandle(ref, () => {
    const api = {
      getBoundingClientRect: () => scrollRef.current?.getBoundingClientRect(),
      getContentNode: () => contentRef.current,
      getCurrentScrollOffset,
      getMaxScrollOffset,
      getRawScrollOffset,
      getScrollableNode: () => resolveScrollableNode(scrollRef.current, externalTarget),
      getScrollEventTarget: getScrollTarget,
      getScrollResponder: () => resolveScrollableNode(scrollRef.current, externalTarget),
      isScrollInRange,
      isWindowScroll: () => isWindowScroll,
      scrollBy: (x, y) => {
        const target = getScrollTarget();
        if (!target || typeof target.scrollBy !== "function") {
          return;
        }
        target.scrollBy({ behavior: "auto", left: x, top: y });
      },
      scrollTo: (options) => {
        const { x = 0, y = 0, animated = true } = options;
        scrollToLocalOffset(horizontal ? x : y, animated);
      },
      scrollToEnd: (options = {}) => {
        const { animated = true } = options;
        const endOffset = getMaxScrollOffset();
        scrollToLocalOffset(endOffset, animated);
      },
      scrollToOffset: (params) => {
        const { offset, animated = true } = params;
        scrollToLocalOffset(offset, animated);
      }
    };
    return api;
  }, [
    externalTarget,
    getCurrentScrollOffset,
    getRawScrollOffset,
    getMaxScrollOffset,
    isScrollInRange,
    getScrollTarget,
    horizontal,
    isWindowScroll,
    scrollToLocalOffset
  ]);
  const emitScroll = React17.useCallback(() => {
    if (!onScroll2 || !scrollRef.current) {
      return;
    }
    const contentSize = getContentSize2(contentRef.current);
    const layoutMeasurement = getLayoutMeasurement(scrollRef.current, externalTarget, horizontal);
    const offset = getRawScrollOffset();
    const scrollEvent = {
      nativeEvent: {
        contentOffset: {
          x: horizontal ? offset : 0,
          y: horizontal ? 0 : offset
        },
        contentSize: {
          height: contentSize.height,
          width: contentSize.width
        },
        layoutMeasurement: {
          height: layoutMeasurement.height,
          width: layoutMeasurement.width
        }
      }
    };
    onScroll2(scrollEvent);
  }, [externalTarget, getRawScrollOffset, horizontal, onScroll2]);
  const scrollEventCoalescer = useRafCoalescer(emitScroll);
  const scrollEndFallbackRef = React17.useRef(void 0);
  const emitScrollEnd = React17.useCallback(() => {
    const timeout = scrollEndFallbackRef.current;
    if (timeout !== void 0) {
      clearTimeout(timeout);
      scrollEndFallbackRef.current = void 0;
    }
    scrollEventCoalescer.flush();
    onInternalScrollEnd?.();
  }, [onInternalScrollEnd, scrollEventCoalescer]);
  const handleScroll = React17.useCallback(
    (_event) => {
      if (!onScroll2) {
        return;
      }
      const state = ctx.state;
      if (!hasActiveInitialScroll(state) && !state.scrollingTo && (state.i || state.e)) {
        const maxOffset = getMaxScrollOffset();
        if (peekLogicalHorizontalOffset(state, getCurrentScrollOffset(), maxOffset) < clampOffset(state.scroll, maxOffset) - 1) {
          interruptUserScroll(ctx);
        }
      }
      const shouldFlushImmediately = !!state?.scrollingTo || !!state?.initialScroll && !state.m || !!state && isInMVCPActiveMode(state);
      if (shouldFlushImmediately) {
        scrollEventCoalescer.flush();
      } else {
        scrollEventCoalescer.schedule();
      }
      if (onInternalScrollEnd) {
        const timeout = scrollEndFallbackRef.current;
        if (timeout !== void 0) {
          clearTimeout(timeout);
        }
        scrollEndFallbackRef.current = setTimeout(emitScrollEnd, SCROLL_END_FALLBACK_MS);
      }
    },
    [
      ctx,
      emitScrollEnd,
      getCurrentScrollOffset,
      getMaxScrollOffset,
      onInternalScrollEnd,
      onScroll2,
      scrollEventCoalescer
    ]
  );
  React17.useLayoutEffect(() => {
    const target = getScrollTarget();
    if (!target) return;
    target.addEventListener("scroll", handleScroll, { passive: true });
    if ("onscrollend" in target) target.addEventListener("scrollend", emitScrollEnd);
    return () => {
      target.removeEventListener("scroll", handleScroll);
      target.removeEventListener("scrollend", emitScrollEnd);
      const timeout = scrollEndFallbackRef.current;
      if (timeout !== void 0) {
        clearTimeout(timeout);
        scrollEndFallbackRef.current = void 0;
      }
      scrollEventCoalescer.cancel();
    };
  }, [emitScrollEnd, getScrollTarget, handleScroll, scrollEventCoalescer]);
  React17.useEffect(() => {
    const target = getScrollTarget();
    if (!target) return;
    const isExplicitNavigation = () => {
      const state = ctx.state;
      const initial = state.initialScroll;
      if (hasActiveInitialScroll(state)) {
        return !(initial?.viewPosition === 1 && initial.index === getDataLength(state) - 1);
      }
      return !!(state.scrollingTo && !state.scrollingTo.c && (!state.scrollingTo.q || state.b && !state.i) || state.J && state.b);
    };
    const wheelAnimations = /* @__PURE__ */ new WeakMap();
    const captureWheel = (event) => {
      if (ctx.state.scrollingTo?.animated) {
        wheelAnimations.set(event, {
          explicit: isExplicitNavigation()
        });
      }
    };
    const acceptInput = (event, direction, isNew = true, keepsExplicitOwner = false, isWheel = false) => {
      const state = ctx.state;
      const isScrollToStart = !horizontal && event.key === "Home";
      const captured = isWheel ? wheelAnimations.get(event) : void 0;
      if (!captured && !state.props.onUserScroll && !state.props.maintainScrollAtEnd && !state.i && !state.e && !state.scrollingTo && !state.b && !state.A && !hasNativeScrollToStart(ctx) && !isScrollToStart && !hasActiveInitialScroll(state)) {
        return false;
      }
      const explicit = captured?.explicit ?? isExplicitNavigation();
      if (direction > 0 && !explicit && !state.A && !hasNativeScrollToStart(ctx) && !(isNew && state.props.onUserScroll))
        return false;
      const node = resolveScrollableNode(scrollRef.current, externalTarget);
      const maxOffset = getMaxScrollOffset();
      const offset = peekLogicalHorizontalOffset(state, getCurrentScrollOffset(), maxOffset);
      if (!event.defaultPrevented && node && maxOffset > 1 && (explicit || direction === 0 || (direction > 0 ? offset < maxOffset - 1 : offset > 1)) && isScrollInRange()) {
        if (!ownsScrollInput(event.target, node, horizontal, inputDirection(direction))) {
          if (isWheel && !wheelAccepted) wheelStartedNested = true;
          return false;
        }
        if (state.A) clearInitialScrollAnchor(state);
        if (explicit ? !keepsExplicitOwner : direction <= 0) {
          const delta = isWheel && event.cancelable ? direction : 0;
          const cancelledAnimationOffset = captured && !state.scrollingTo && !state.b?.waiting ? offset : void 0;
          const appliedDelta = cancelledAnimationOffset === void 0 ? interruptUserScroll(ctx, delta) : interruptUserScroll(ctx, delta, cancelledAnimationOffset);
          if (appliedDelta && event.cancelable) event.preventDefault();
        }
        if (isScrollToStart) beginNativeScrollToStart(ctx);
        else cancelNativeScrollToStart(ctx);
        if (isNew) state.props.onUserScroll?.();
        return true;
      }
      return false;
    };
    let wheelGesture;
    let wheelAccepted = false;
    let wheelStartedNested = false;
    const inputDirection = (delta) => isHorizontalRTL(ctx.state) && getNativeHorizontalRTLScrollType(ctx.state) !== "normal" ? -delta : delta;
    const onWheel = (nativeEvent) => {
      const event = nativeEvent;
      const delta = normalizeWheelDelta(
        horizontal ? event.deltaX || (event.shiftKey ? event.deltaY : 0) : event.deltaY,
        event.deltaMode,
        ctx.state.scrollLength
      );
      if (delta !== 0 && !event.ctrlKey && !event.defaultPrevented) {
        wheelGesture = getWheelGesture(
          wheelGesture,
          delta,
          event.timeStamp,
          event.momentum
        );
        if (wheelGesture.isNew) {
          wheelAccepted = false;
          wheelStartedNested = false;
        }
        wheelAccepted = acceptInput(
          event,
          inputDirection(delta),
          !wheelAccepted,
          !wheelGesture.isNew && (!wheelStartedNested || wheelAccepted),
          true
        ) || wheelAccepted;
      }
    };
    let lastTouch;
    let touchAccepted = false;
    const onTouchStart = (nativeEvent) => {
      const touch = nativeEvent.touches[0];
      lastTouch = touch ? horizontal ? touch.clientX : touch.clientY : void 0;
      touchAccepted = false;
      if (lastTouch !== void 0 && isExplicitNavigation()) acceptInput(nativeEvent, 0, false);
    };
    const onTouchMove = (nativeEvent) => {
      const touch = nativeEvent.touches[0];
      if (!touch) return;
      const position2 = horizontal ? touch.clientX : touch.clientY;
      if (lastTouch !== void 0 && position2 !== lastTouch)
        touchAccepted = acceptInput(nativeEvent, inputDirection(lastTouch - position2), !touchAccepted) || touchAccepted;
      lastTouch = position2;
    };
    const onKeyDown = (nativeEvent) => {
      const event = nativeEvent;
      const element = event.target;
      if (event.repeat || event.defaultPrevented || element?.isContentEditable || element?.closest?.(
        "input, textarea, select, button, a, summary, [role=button], [role=checkbox], [role=radio], [role=menu], [role=menuitem], [role=listbox], [role=combobox], [role=slider], [role=tab], [role=tree]"
      ))
        return;
      if (horizontal) {
        if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !event.altKey && !event.metaKey)
          acceptInput(event, inputDirection(event.key === "ArrowLeft" ? -1 : 1));
      } else if (event.key === "ArrowUp" || event.key === "PageUp" || event.key === "Home" || event.key === " " && event.shiftKey)
        acceptInput(event, -1);
      else if (event.key === "ArrowDown" || event.key === "PageDown" || event.key === "End" || event.key === " ")
        acceptInput(event, 1);
    };
    let scrollbarPressOffset;
    const onPointerDown = (nativeEvent) => {
      scrollbarPressOffset = void 0;
      const event = nativeEvent;
      const element = resolveScrollableNode(scrollRef.current, externalTarget);
      if (event.target !== element || !element || event.pointerType === "touch") return;
      const rect = element.getBoundingClientRect();
      const border = getComputedStyle(element);
      const inGutter = horizontal ? event.clientY >= rect.top + element.clientTop + element.clientHeight && event.clientY < rect.top + element.offsetHeight - (Number.parseFloat(border.borderBottomWidth) || 0) : event.clientX >= rect.left + (Number.parseFloat(border.borderLeftWidth) || 0) && event.clientX < rect.left + element.clientLeft || event.clientX >= rect.left + element.clientLeft + element.clientWidth && event.clientX < rect.left + element.offsetWidth - (Number.parseFloat(border.borderRightWidth) || 0);
      if (inGutter) {
        const explicit = isExplicitNavigation();
        const offset = getCurrentScrollOffset();
        if (acceptInput(event, 0) && !explicit) scrollbarPressOffset = offset;
      }
    };
    const onPointerRelease = () => {
      const offset = scrollbarPressOffset;
      scrollbarPressOffset = void 0;
      if (offset !== void 0 && getCurrentScrollOffset() === offset) rearmEndFollowIfSettled(ctx);
    };
    let wheelPassive;
    let resetWheelTimer;
    const setWheelPassive = (passive) => {
      if (passive === wheelPassive) return;
      if (wheelPassive !== void 0) target.removeEventListener("wheel", onWheel);
      target.addEventListener("wheel", onWheel, { passive });
      wheelPassive = passive;
    };
    target.addEventListener("wheel", captureWheel, { capture: true, passive: true });
    setWheelPassive(!peek$(ctx, "isScrollActive"));
    const unlistenScrollActive = listen$(ctx, "isScrollActive", (active) => {
      clearTimeout(resetWheelTimer);
      if (active) {
        setWheelPassive(false);
      } else if (!wheelPassive) {
        resetWheelTimer = setTimeout(() => setWheelPassive(true), WHEEL_PASSIVE_RESTORE_MS);
      }
    });
    target.addEventListener("touchstart", onTouchStart, { passive: true });
    target.addEventListener("touchmove", onTouchMove, { passive: true });
    target.addEventListener("keydown", onKeyDown);
    target.addEventListener("pointerdown", onPointerDown);
    target.addEventListener("pointerup", onPointerRelease);
    target.addEventListener("pointercancel", onPointerRelease);
    return () => {
      unlistenScrollActive();
      if (ctx.state) cancelNativeScrollToStart(ctx);
      clearTimeout(resetWheelTimer);
      target.removeEventListener("wheel", captureWheel, true);
      target.removeEventListener("wheel", onWheel);
      target.removeEventListener("touchstart", onTouchStart);
      target.removeEventListener("touchmove", onTouchMove);
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("pointerdown", onPointerDown);
      target.removeEventListener("pointerup", onPointerRelease);
      target.removeEventListener("pointercancel", onPointerRelease);
    };
  }, [ctx, externalTarget, getCurrentScrollOffset, getMaxScrollOffset, getScrollTarget, horizontal, isScrollInRange]);
  React17.useEffect(() => {
    const doScroll = () => {
      if (contentOffset) {
        scrollToLocalOffset(horizontal ? contentOffset.x || 0 : contentOffset.y || 0, false);
      }
    };
    doScroll();
    const frame = requestAnimationFrame(doScroll);
    return () => cancelAnimationFrame(frame);
  }, [contentOffset?.x, contentOffset?.y, horizontal, scrollToLocalOffset]);
  React17.useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!onLayout || !element) return;
    return observeScrollLayout(element, externalTarget, () => {
      if (isExternalScroll && !ctx.state.X && !ctx.state.initialScroll) {
        ctx.state.scroll = ctx.state.g = getRawScrollOffset();
      }
      onLayout({ nativeEvent: { layout: getLayoutRectangle(element, externalTarget, horizontal) } });
      if (isExternalScroll) emitScroll();
    });
  }, [ctx, emitScroll, externalTarget, getRawScrollOffset, horizontal, isExternalScroll, onLayout]);
  const hiddenScrollIndicatorClassName = !isExternalScroll && (horizontal ? !showsHorizontalScrollIndicator && LEGEND_LIST_SCROLLBAR_X_HIDDEN_CLASS : !showsVerticalScrollIndicator && LEGEND_LIST_SCROLLBAR_Y_HIDDEN_CLASS);
  React17.useLayoutEffect(() => {
    if (hiddenScrollIndicatorClassName) {
      ensureScrollbarHiddenStyle();
    }
  }, [hiddenScrollIndicatorClassName]);
  const scrollViewStyle = {
    ...isExternalScroll ? {} : {
      overflow: "auto",
      overflowX: horizontal ? "auto" : showsHorizontalScrollIndicator ? "auto" : "hidden",
      overflowY: horizontal ? showsVerticalScrollIndicator ? "auto" : "hidden" : "auto",
      WebkitOverflowScrolling: "touch"
      // iOS momentum scrolling
    },
    ...StyleSheet.flatten(style),
    ...maintainVisibleContentPosition ? {
      // Chrome's native scroll anchoring can apply after LegendList's MVCP adjustment,
      // causing the same header/item-size delta to be compensated twice.
      overflowAnchor: "none"
    } : {}
  };
  const inputs = listProps ?? ctx.state.props;
  const contentInsetEndAdjustment = Math.max(0, inputs.contentInsetEndAdjustment ?? 0);
  const anchoredEndInset = inputs.anchoredEndSpace && anchoredEndSpaceSize ? anchoredEndSpaceSize : 0;
  const renderedContentInsetEndAdjustment = Math.max(0, contentInsetEndAdjustment - anchoredEndInset);
  const contentInsetEndAdjustmentSpacerStyle = renderedContentInsetEndAdjustment ? horizontal ? { flexShrink: 0, width: renderedContentInsetEndAdjustment } : { height: renderedContentInsetEndAdjustment } : void 0;
  const contentStyle = {
    display: horizontal ? "flex" : "block",
    flexDirection: horizontal ? "row" : void 0,
    minHeight: horizontal ? void 0 : "100%",
    minWidth: horizontal ? "100%" : void 0,
    ...StyleSheet.flatten(contentContainerStyle),
    ...maintainVisibleContentPosition ? {
      overflowAnchor: "none"
    } : {}
  };
  const className = contentContainerClassName ? `${LEGEND_LIST_CONTENT_CONTAINER_CLASS} ${contentContainerClassName}` : LEGEND_LIST_CONTENT_CONTAINER_CLASS;
  const {
    contentContainerClassName: _contentContainerClassName,
    contentInset: _contentInset,
    scrollEventThrottle: _scrollEventThrottle,
    ScrollComponent: _ScrollComponent,
    snapToOffsets,
    className: scrollViewClassNameProp,
    ...webProps
  } = props;
  const snapOffsets = !isExternalScroll ? getFiniteSnapOffsets(snapToOffsets) : [];
  if (snapOffsets.length > 0) {
    scrollViewStyle.scrollSnapType = horizontal ? "x mandatory" : "y mandatory";
    contentStyle.position = contentStyle.position ?? "relative";
  }
  const scrollViewClassName = hiddenScrollIndicatorClassName ? scrollViewClassNameProp ? `${scrollViewClassNameProp} ${hiddenScrollIndicatorClassName}` : hiddenScrollIndicatorClassName : scrollViewClassNameProp;
  devChecks?.gapClasses(contentContainerClassName, scrollViewClassNameProp);
  return /* @__PURE__ */ React17__namespace.createElement(
    "div",
    {
      className: scrollViewClassName,
      ref: scrollRef,
      ...webProps,
      style: scrollViewStyle
    },
    refreshControl,
    /* @__PURE__ */ React17__namespace.createElement("div", { className, ref: contentRef, style: contentStyle }, snapOffsets.map((offset) => /* @__PURE__ */ React17__namespace.createElement(
      "div",
      {
        "aria-hidden": true,
        "data-legend-list-snap-anchor": offset,
        key: `snap-${offset}`,
        style: getSnapAnchorStyle(offset, horizontal)
      }
    )), children, contentInsetEndAdjustmentSpacerStyle ? /* @__PURE__ */ React17__namespace.createElement("div", { "aria-hidden": true, style: contentInsetEndAdjustmentSpacerStyle }) : null)
  );
});

// src/components/listComponentStyles.ts
function getAutoOtherAxisStyle({
  horizontal,
  Sa: needsOtherAxisSize,
  otherAxisSize
}) {
  if (!needsOtherAxisSize || !otherAxisSize || otherAxisSize <= 0) {
    return void 0;
  }
  return horizontal ? { height: otherAxisSize } : { width: otherAxisSize };
}
function useValueListener$(key2, callback) {
  const ctx = useStateContext();
  React17.useLayoutEffect(() => {
    const unsubscribe = listen$(ctx, key2, (value) => {
      callback(value);
    });
    return unsubscribe;
  }, [callback, ctx, key2]);
}

// src/components/ScrollAdjust.tsx
function getScrollAdjustAxis(horizontal) {
  return horizontal ? {
    contentSizeKey: "scrollWidth",
    sizeProp: "width",
    viewportSizeKey: "clientWidth",
    x: 1,
    y: 0
  } : {
    contentSizeKey: "scrollHeight",
    sizeProp: "height",
    viewportSizeKey: "clientHeight",
    x: 0,
    y: 1
  };
}
function getScrollAdjustTarget(ctx, contentNode) {
  const scrollView = ctx.state?.h.current;
  const scrollElement = scrollView?.getScrollableNode?.() ?? null;
  let resolvedContentNode = null;
  if (scrollElement) {
    resolvedContentNode = scrollView?.getContentNode?.() ?? (contentNode?.isConnected && contentNode.parentElement === scrollElement ? contentNode : scrollElement.querySelector(`:scope > .${LEGEND_LIST_CONTENT_CONTAINER_CLASS}`));
  }
  return scrollElement ? { contentNode: resolvedContentNode, scrollElement } : null;
}
function scrollAdjustBy(el, left, top) {
  el.scrollBy({ behavior: "auto", left, top });
}
function ScrollAdjust() {
  const ctx = useStateContext();
  const lastScrollOffsetRef = React17__namespace.useRef(0);
  const lastScrollAdjustUserOffsetRef = React17__namespace.useRef(0);
  const resetSpacerRafRef = React17__namespace.useRef(void 0);
  const spacerRef = React17__namespace.useRef(null);
  const contentNodeRef = React17__namespace.useRef(null);
  const clearTemporaryScrollAdjust = React17__namespace.useCallback(() => {
    if (resetSpacerRafRef.current !== void 0) cancelAnimationFrame(resetSpacerRafRef.current);
    resetSpacerRafRef.current = void 0;
    const spacer = spacerRef.current;
    spacer?.remove();
    spacerRef.current = null;
  }, []);
  const callback = React17__namespace.useCallback(() => {
    const scrollAdjust = peek$(ctx, "i" /* scrollAdjust */);
    const scrollAdjustUserOffset = peek$(ctx, "d" /* scrollAdjustUserOffset */);
    const scrollOffset = (scrollAdjust || 0) + (scrollAdjustUserOffset || 0);
    const signalScrollDelta = scrollOffset - lastScrollOffsetRef.current;
    if (signalScrollDelta !== 0) {
      const target = getScrollAdjustTarget(ctx, contentNodeRef.current);
      if (target) {
        const horizontal = !!ctx.state.props.horizontal;
        const axis = getScrollAdjustAxis(horizontal);
        const { contentNode, scrollElement: el } = target;
        const scroller = ctx.state.h.current;
        const parentScroll = horizontal ? el.scrollLeft : el.scrollTop;
        const isExternal = ctx.state.props.hasExternalScroll;
        const currentScroll = (isExternal ? scroller?.getCurrentScrollOffset?.() : void 0) ?? parentScroll;
        const isOutsideList = scroller?.isScrollInRange?.() === false;
        const userOffsetDelta = (scrollAdjustUserOffset || 0) - lastScrollAdjustUserOffsetRef.current;
        const isRelative = ctx.state.w.webAdjustSignal === (scrollAdjust || 0);
        const remainder = isRelative ? getWebAdjustRemainder(ctx.state.w, currentScroll) : 0;
        const intendedScroll = userOffsetDelta !== 0 || isRelative ? currentScroll + signalScrollDelta + remainder : ctx.state.scroll;
        const scrollDelta = intendedScroll - currentScroll;
        const shouldScroll = !isOutsideList && Math.abs(scrollDelta) > 0.01;
        const scrollBy = () => {
          scrollAdjustBy(el, axis.x * scrollDelta, axis.y * scrollDelta);
          const after = (isExternal ? scroller?.getCurrentScrollOffset?.() : void 0) ?? (horizontal ? el.scrollLeft : el.scrollTop);
          recordWebAdjust(ctx.state.w, intendedScroll, after);
        };
        contentNodeRef.current = contentNode;
        if (shouldScroll && contentNode) {
          const totalSize = isExternal ? el[axis.contentSizeKey] : contentNode[axis.contentSizeKey];
          const viewportSize = el[axis.viewportSizeKey];
          const nextScroll = parentScroll + scrollDelta;
          const needsTemporaryPadding = scrollDelta > 0 && !ctx.state.Ka?.length && totalSize < nextScroll + viewportSize;
          if (needsTemporaryPadding) {
            let spacer = spacerRef.current;
            if (!spacer || spacer.parentElement !== contentNode) {
              clearTemporaryScrollAdjust();
              spacer = contentNode.ownerDocument.createElement("div");
              spacer.setAttribute("aria-hidden", "true");
              Object.assign(spacer.style, {
                flexShrink: "0",
                height: "0px",
                overflowAnchor: "none",
                width: "0px"
              });
              contentNode.appendChild(spacer);
              spacerRef.current = spacer;
            }
            const pad = (nextScroll + viewportSize - totalSize) * 2;
            const currentSize = Number.parseFloat(spacer.style[axis.sizeProp]) || 0;
            spacer.style.display = "block";
            spacer.style[axis.sizeProp] = `${currentSize + pad}px`;
            void spacer.offsetHeight;
            scrollBy();
            if (resetSpacerRafRef.current !== void 0) {
              cancelAnimationFrame(resetSpacerRafRef.current);
            }
            resetSpacerRafRef.current = requestAnimationFrame(clearTemporaryScrollAdjust);
          } else {
            scrollBy();
          }
        } else if (shouldScroll) {
          scrollBy();
        } else if (isRelative && !isOutsideList) {
          recordWebAdjust(ctx.state.w, intendedScroll, currentScroll);
        }
      }
      lastScrollOffsetRef.current = scrollOffset;
      lastScrollAdjustUserOffsetRef.current = scrollAdjustUserOffset || 0;
    }
  }, [clearTemporaryScrollAdjust, ctx]);
  useValueListener$("i" /* scrollAdjust */, callback);
  useValueListener$("d" /* scrollAdjustUserOffset */, callback);
  React17__namespace.useLayoutEffect(() => {
    ctx.clearTemporaryScrollAdjust = clearTemporaryScrollAdjust;
    return () => {
      clearTemporaryScrollAdjust();
      ctx.clearTemporaryScrollAdjust = void 0;
    };
  }, [clearTemporaryScrollAdjust, ctx]);
  return null;
}
var SnapWrapper = /* @__PURE__ */ React17__namespace.forwardRef(function SnapWrapperInner({ ScrollComponent, ...props }, ref) {
  const snapToOffsets = useSelector$("snapToOffsets");
  return /* @__PURE__ */ React17__namespace.createElement(ScrollComponent, { ...props, ref, snapToOffsets });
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
  const { u: didContainersLayout, m: didFinishInitialScroll, props, scroll, scrollingTo } = ctx.state;
  const sizeDiff = nextHeaderSize - previousHeaderSize;
  const leadingPadding = props.horizontal ? props.stylePaddingLeft : props.stylePaddingTop;
  const previousHeaderEnd = (leadingPadding || 0) + previousHeaderSize;
  return props.maintainVisibleContentPosition.size && didContainersLayout && didFinishInitialScroll && !scrollingTo && scroll >= previousHeaderEnd - SCROLL_ADJUST_EPSILON && Math.abs(sizeDiff) > SCROLL_ADJUST_EPSILON;
}
function setHeaderSize(ctx, size) {
  const { state } = ctx;
  const previousHeaderSize = peek$(ctx, "headerSize") || 0;
  const didChange = previousHeaderSize !== size;
  const hasMeasuredOrEstimatedHeaderBaseline = state.Cb || previousHeaderSize > SCROLL_ADJUST_EPSILON;
  if (didChange) {
    set$(ctx, "headerSize", size);
    updateContentMetricsState(ctx);
    if (hasMeasuredOrEstimatedHeaderBaseline && shouldAdjustForHeaderSizeChange(ctx, previousHeaderSize, size)) {
      requestAdjust(ctx, size - previousHeaderSize);
    }
  }
  state.Cb = true;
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
    updateContentMetricsState(ctx);
  }
  return didChange;
}
var LayoutView = ({ onLayoutChange, refView, children, ...rest }) => {
  const localRef = React17.useRef(null);
  const ref = refView ?? localRef;
  useOnLayoutSync({ measureOnChange: children, onLayoutChange, ref });
  return /* @__PURE__ */ React17__namespace.createElement("div", { ...rest, ref }, children);
};
var subscribeScreenReader = () => () => {
};
var View = /* @__PURE__ */ React17.forwardRef(function View2(props, ref) {
  return /* @__PURE__ */ React17__namespace.createElement("div", { ref, ...props });
});

// src/components/ListComponent.tsx
var CustomScrollComponent = /* @__PURE__ */ React17__namespace.forwardRef(({ renderScrollComponent, ...props }, ref) => renderScrollComponent({ ...props, ref }));
var AlignItemsAtEndSpacer = /* @__PURE__ */ typedMemo(function AlignItemsAtEndSpacer2({
  horizontal
}) {
  const alignItemsAtEndPadding = useSelector$("a" /* alignItemsAtEndPadding */) ?? 0;
  if (alignItemsAtEndPadding <= 0) {
    return null;
  }
  return /* @__PURE__ */ React17__namespace.createElement(
    View,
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
  Q: freshDataTransitionEpoch,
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
  w: scrollAdjustHandler,
  scrollController,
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
    Sa: ctx.state.Sa,
    otherAxisSize
  });
  const ScrollComponent = renderScrollComponent ? CustomScrollComponent : ListComponentScrollView;
  const SnapOrScroll = snapToIndices ? SnapWrapper : ScrollComponent;
  const updateFooterSize = React17.useCallback(
    (size, afterSizeUpdate) => {
      const didFooterSizeChange = setFooterSize(ctx, size);
      afterSizeUpdate?.();
      if (didFooterSizeChange && ctx.state.props.maintainScrollAtEnd?.onFooterLayout) {
        doMaintainScrollAtEnd(ctx);
      }
    },
    [ctx]
  );
  React17.useLayoutEffect(() => {
    if (!ListHeaderComponent) {
      setHeaderSize(ctx, 0);
    }
    if (!ListFooterComponent) {
      updateFooterSize(0);
    }
  }, [ListHeaderComponent, ListFooterComponent, ctx, updateFooterSize]);
  useNativeScrollCallbacks(ctx, onScrollToTop, rest.onContentSizeChange);
  const onLayoutHeader = React17.useCallback(
    (rect) => {
      const size = rect[horizontal ? "width" : "height"];
      setHeaderSize(ctx, size);
    },
    [ctx, horizontal]
  );
  const onLayoutFooterInternal = React17.useCallback(
    (rect, fromLayoutEffect) => {
      const size = rect[horizontal ? "width" : "height"];
      updateFooterSize(size, () => {
        onLayoutFooter?.(rect, fromLayoutEffect);
      });
    },
    [horizontal, onLayoutFooter, updateFooterSize]
  );
  const footer = ListFooterComponent && /* @__PURE__ */ React17__namespace.createElement(LayoutView, { onLayoutChange: onLayoutFooterInternal, style: ListFooterComponentStyle }, getComponent(ListFooterComponent));
  const renderRows = canRender && !ListEmptyComponent;
  const extentFooter = void 0;
  return /* @__PURE__ */ React17__namespace.createElement(
    SnapOrScroll,
    {
      ...rest,
      ...renderScrollComponent && { renderScrollComponent },
      ...ScrollComponent === ListComponentScrollView ? { listProps: inputs, onInternalScrollEnd, scrollElement, useWindowScroll } : {} ,
      contentContainerStyle: [
        horizontal ? { height: "100%" } : {},
        contentContainerStyle,
        anchoredEndSpaceStyle,
        { boxSizing: "border-box" } 
      ],
      contentOffset: initialContentOffset !== void 0 ? horizontal ? { x: initialContentOffset, y: 0 } : { x: 0, y: initialContentOffset } : void 0,
      horizontal,
      maintainVisibleContentPosition: maintainVisibleContentPosition.size || maintainVisibleContentPosition.data ? { minIndexForVisible: 0 } : void 0,
      onLayout,
      onScroll: onScroll2,
      ref: refScrollView,
      ScrollComponent: snapToIndices ? ScrollComponent : void 0,
      style: autoOtherAxisStyle ? [autoOtherAxisStyle, style] : style
    },
    false,
    ListHeaderComponent && /* @__PURE__ */ React17__namespace.createElement(LayoutView, { onLayoutChange: onLayoutHeader, style: ListHeaderComponentStyle }, getComponent(ListHeaderComponent)),
    ListEmptyComponent && getComponent(ListEmptyComponent),
    shouldRenderAlignItemsAtEndSpacer && /* @__PURE__ */ React17__namespace.createElement(AlignItemsAtEndSpacer, { horizontal }),
    (!ListEmptyComponent ) && /* @__PURE__ */ React17__namespace.createElement(
      Containers,
      {
        contentRowGap: void 0,
        flowColumns,
        footer: extentFooter,
        Q: freshDataTransitionEpoch,
        getRenderedItem: getRenderedItem2,
        horizontal,
        ItemSeparatorComponent,
        recycleItems,
        renderRows,
        stickyHeaderConfig
      }
    ),
    footer,
    /* @__PURE__ */ React17__namespace.createElement(ScrollAdjust, null) 
  );
});
var useNativeScrollCallbacks = () => void 0 ;

// src/core/checkResetContainers.ts
function checkResetContainers(ctx, dataProp, { D: didColumnsChange = false, refreshFixedSizes } = {}) {
  var _a;
  const state = ctx.state;
  const { V: previousData } = state;
  const { maintainScrollAtEnd } = state.props;
  if (didColumnsChange && (!state.o || state.ta !== state.d)) {
    clearItemSizeHistory(state);
    state.k = void 0;
  }
  if (state.props.maintainVisibleContentPosition.data) {
    state.B = void 0;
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
  if (!didMaintainScrollAtEnd && !state.e) {
    state.P = void 0;
  }
  if (!didMaintainScrollAtEnd) {
    checkThresholds(ctx);
  }
  delete state.V;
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
    if (state.X || state.S) {
      if (state.initialScroll && !state.S) {
        requestAnimationFrame(() => {
          calculateItemsInView(ctx, { initialLayout: true });
        });
      } else {
        calculateItemsInView(ctx, {
          ...(state.o || state.D) && { dataChanged: true },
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
    if (!didRetargetInitialScroll && wasWithinEndThreshold && insetDiff > 0) {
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
      state.Ya = setTimeout(() => {
        prevTotalSize = peek$(ctx, "totalSize") || 0;
        set$(ctx, "totalSize", prevTotalSize - prevStylePaddingTop);
      }, 16);
    }
    set$(ctx, "k" /* stylePaddingTop */, stylePaddingTop);
  }
}

// src/core/commitLayout.ts
function finishDataChange(state) {
  state.Ea = false;
  state.$ = void 0;
  state.N = void 0;
}
function publishViewport(ctx, lastItemKeys) {
  const { state } = ctx;
  const { numColumns, stylePaddingTop = 0, maintainVisibleContentPosition } = state.props;
  set$(ctx, "lastItemKeys", lastItemKeys);
  set$(ctx, "h" /* numColumns */, numColumns);
  const previous = peek$(ctx, "k" /* stylePaddingTop */);
  setPaddingTop(ctx, { stylePaddingTop });
  updateContentMetricsState(ctx);
  if (!state.ia && false) {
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
  const first = state.ia;
  const dataChanged = !!state.o;
  const columnsChanged = !!state.D;
  const inset = previous.contentInset;
  const topChanged = inset?.top !== contentInset?.top;
  const endChanged = previous.contentInsetEndAdjustment !== nextProps.contentInsetEndAdjustment;
  const paddingChanged = previous.stylePaddingTop !== nextProps.stylePaddingTop || previous.stylePaddingBottom !== nextProps.stylePaddingBottom;
  const viewportChanged = first || dataChanged || columnsChanged || paddingChanged || topChanged || inset?.bottom !== contentInset?.bottom || previous.alignItemsAtEndPaddingEnabled !== nextProps.alignItemsAtEndPaddingEnabled || previous.data !== nextProps.data;
  if (viewportChanged) publishViewport(ctx, lastItemKeys);
  if (endChanged && !first) updateContentInsetEndAdjustment(ctx, previous.contentInsetEndAdjustment);
  if (first || previous.maintainScrollAtEndThreshold !== maintainScrollAtEndThreshold) checkThresholds(ctx);
  if (first || !!previous.maintainScrollAtEnd !== !!follow) {
    if (!follow) finishMaintainScrollAtEnd(ctx);
    else if (peek$(ctx, "isFollowingEnd")) doMaintainScrollAtEnd(ctx);
  }
  if (!first && refreshFixedSizes) state.db = void 0;
  const allocated = (first || dataChanged || columnsChanged) && doInitialAllocateContainers(ctx);
  if (!first && !allocated) {
    if (dataChanged || columnsChanged) {
      checkResetContainers(ctx, nextProps.data, { D: columnsChanged, refreshFixedSizes });
    } else if (refreshFixedSizes || refreshGeometry || previous.alwaysRenderIndicesSet !== nextProps.alwaysRenderIndicesSet || previous.anchoredEndSpace?.anchorIndex !== anchoredEndSpace?.anchorIndex || previous.stickyHeaderIndicesSet !== nextProps.stickyHeaderIndicesSet) {
      state.k = void 0;
      const geometry = refreshFixedSizes || refreshGeometry;
      state.C?.({
        doMVCP: geometry,
        forceFullItemPositions: geometry,
        refreshFixedSizes
      });
    }
    if (refreshFixedSizes && follow?.onItemLayout && !state.e) doMaintainScrollAtEnd(ctx);
  }
  if (snapToIndices && previous.snapToIndices !== snapToIndices) updateSnapToOffsets(ctx);
  if ((anchoredEndSpace || previous.anchoredEndSpace) && (viewportChanged || endChanged || previous.anchoredEndSpace !== anchoredEndSpace || previous.anchoredEndSpaceOwner !== nextProps.anchoredEndSpaceOwner || previous.contentInset !== contentInset || previous.rtl !== nextProps.rtl || previous.stylePaddingLeft !== nextProps.stylePaddingLeft || previous.stylePaddingRight !== nextProps.stylePaddingRight || refreshFixedSizes || refreshGeometry))
    maybeUpdateAnchoredEndSpace(ctx);
  if (dataChanged) finishDataChange(state);
  state.D = state.o = state.ia = false;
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
  q: isScrollToEnd,
  O: clampToContentContainerMinSize,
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
    O: clampToContentContainerMinSize,
    forceScroll,
    index: index2,
    c: isInitialScroll,
    q: isScrollToEnd,
    itemSize,
    key: key2,
    offset: calculateOffsetForIndex(ctx, index2),
    viewOffset,
    viewPosition: viewPosition ?? (index2 === dataLength - 1 ? 1 : 0),
    viewPositionFallback
  });
}

// src/platform/getWindowSize.ts
function getWindowSize() {
  if (typeof window === "undefined") {
    return { height: 0, width: 0 };
  }
  return {
    height: window.innerHeight,
    width: window.innerWidth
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
  const hadEstimatedInitialLayout = state.S;
  if (hadEstimatedInitialLayout && !(measuredLength > 0)) {
    return;
  }
  const previousLength = state.scrollLength;
  const scrollLength = measuredLength > 0 ? measuredLength : previousLength;
  const otherAxisSize = layout[otherAxis];
  const needsCalculate = !state.X || scrollLength > state.scrollLength || state.X.x !== layout.x || state.X.y !== layout.y;
  state.X = layout;
  if (hadEstimatedInitialLayout) state.S = false;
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
      state.Sa = otherAxisSize - crossAxisPadding < 10;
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
  const crossAxisSize = state.X?.[state.props.horizontal ? "height" : "width"];
  const inputs = getInputs(ctx);
  for (const [key2, size] of state.l) {
    const index2 = state.indexByKey.get(key2);
    if (index2 !== void 0 && !state.ga?.has(key2)) {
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
  else state.ba = false;
}
function shouldDeferPublicOnScroll(state) {
  return !!state.initialScroll && state.initialScroll.kind !== "offset" && !state.m;
}
function cloneScrollEvent(event) {
  return {
    ...event,
    nativeEvent: {
      ...event.nativeEvent
    }
  };
}
function onScroll(ctx, event, notify2 = true) {
  const state = ctx.state;
  const { jb: scrollProcessingEnabled } = state;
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
  }
  const nativeOffset = event.nativeEvent.contentOffset[state.props.horizontal ? "x" : "y"];
  const newScroll = state.props.horizontal ? toLogicalHorizontalOffset(state, nativeOffset, event.nativeEvent.contentSize?.width) : nativeOffset;
  state.m && state.A?.viewPosition === 1 && state.scroll > state.scrollLength;
  let nativeGeometryChanged = insetChanged;
  if (state.Db) {
    state.Db = void 0;
  }
  if (!notify2 && !nativeGeometryChanged && state.scrollingTo && !state.scrollingTo.animated && newScroll === state.ca && newScroll !== state.scroll)
    return;
  const previousNativeScroll = state.ca;
  {
    state.ca = newScroll;
    state.$a = Date.now();
    if (state.a.has("d" /* appScrollRearm */)) armAppScrollRearm(ctx);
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
  const didInteract = newScroll !== state.scroll && state.m && !state.scrollingTo && !state.za;
  state.g = newScroll;
  state.pb = { endBuffered: state.endBuffered, startBuffered: state.startBuffered };
  updateScroll(ctx, newScroll, insetChanged, {
    fromNativeScrollEvent: true,
    nativeGeometryChanged,
    previousNativeScroll
  });
  if (didInteract) recordViewabilityInteraction(ctx);
  state.pb = void 0;
  trackInitialScrollNativeProgress(state, newScroll);
  clearFinishedBootstrapInitialScrollTargetIfMovedAway(ctx, newScroll, nativeGeometryChanged);
  if (state.scrollingTo) {
    checkFinishedScroll(ctx);
  }
  if (notify2 && state.props.onScroll) {
    if (shouldDeferPublicOnScroll(state)) {
      state.ib = cloneScrollEvent(event);
    } else {
      state.props.onScroll(event);
    }
  }
}
var ScrollAdjustHandler = class {
  constructor(ctx) {
    this.va = 0;
    this.wa = 0;
    this.Ta = 0;
    this.ctx = ctx;
  }
  requestAdjust(add) {
    const scrollingTo = this.ctx.state.scrollingTo;
    const shouldDeferAdjust = !!scrollingTo && !scrollingTo.c && (scrollingTo.animated || false);
    if (shouldDeferAdjust) {
      this.wa += add;
      set$(this.ctx, "c" /* scrollAdjustPending */, this.wa);
    } else {
      this.va += add;
      this.webAdjustSignal = this.va;
      set$(this.ctx, "i" /* scrollAdjust */, this.va);
    }
    if (this.ctx.state.scrollingTo) {
      checkFinishedScroll(this.ctx);
    }
  }
  getAdjust() {
    return this.va;
  }
  /** Pending adjust the active animation's destination did not already account for. */
  getUnsupersededPendingAdjust() {
    return this.wa - this.Ta;
  }
  /** Keeps the pending adjust of a superseded animation out of its replacement's offset target. */
  supersedePendingAdjust() {
    this.Ta = this.wa;
  }
  commitPendingAdjust(scrollTarget) {
    {
      const state = this.ctx.state;
      const pending = this.wa;
      const superseded = scrollTarget ? this.Ta : 0;
      this.wa = 0;
      this.Ta = 0;
      if (pending !== 0) {
        const targetScroll = scrollTarget?.index !== void 0 ? getCurrentTargetOffset(this.ctx, scrollTarget) : clampScrollOffset(this.ctx, state.scroll + pending - superseded, {
          O: !scrollTarget || scrollTarget.O
        });
        const adjustment = targetScroll - state.g;
        if (Math.abs(adjustment) > 0.1 || Math.abs(pending) > 0.1) {
          this.va += adjustment;
          state.scroll = targetScroll;
          state.k = void 0;
          this.webAdjustSignal = void 0;
          set$(this.ctx, "i" /* scrollAdjust */, this.va);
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
    O: true,
    index: index2,
    q: true,
    viewPosition: 1
  });
  return true;
}

// src/core/userMomentum.ts
function armUserScrollSettle(ctx) {
  ctx.state.a.timeout(
    () => {
      const state = ctx.state;
      const quiet = state.Y ? USER_MOMENTUM_STALL_TIMEOUT_MS : USER_MOMENTUM_WAIT_TIMEOUT_MS;
      if (Date.now() - (state.$a ?? 0) < quiet) armUserScrollSettle(ctx);
      else settleUserScroll(ctx);
    },
    USER_MOMENTUM_WAIT_TIMEOUT_MS,
    "j" /* endFollowRearm */
  );
}
function settleUserScroll(ctx) {
  const state = ctx.state;
  if (state.U) return;
  state.a.cancel("j" /* endFollowRearm */);
  state.Y = false;
  syncScrollActive(ctx);
  const baseline = state.I;
  state.I = void 0;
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
  state.J = true;
  set$(ctx, "isFollowingEnd", false);
  rearmEndFollowIfSettled(ctx);
  if (peek$(ctx, "isFollowingEnd") && credit > 0 && distance > EDGE_POSITION_EPSILON) doMaintainScrollAtEnd(ctx);
}
function useWrapIfItem(fn) {
  return React17.useMemo(
    () => fn ? (arg1, arg2, arg3) => arg1 !== void 0 && arg2 !== void 0 ? fn(arg1, arg2, arg3) : void 0 : void 0,
    [fn]
  );
}
var useCombinedRef = (...refs) => {
  const callback = React17.useCallback((element) => {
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
  React17.useState(() => cb());
}

// src/platform/RefreshControl.tsx
function RefreshControl(_props) {
  return null;
}

// src/platform/useStickyScrollHandler.ts
function useStickyScrollHandler(_stickyHeaderIndices, _horizontal, _ctx, onScroll2, refScrollView, _customScrollView, _dataLength) {
  return { animatedScrollY: _ctx.animatedScrollY, onScroll: onScroll2, refScrollView };
}

// src/utils/createColumnWrapperStyle.ts
function createColumnWrapperStyle(contentContainerStyle) {
  const { gap: gap2, columnGap, rowGap } = contentContainerStyle;
  if (gap2 || columnGap || rowGap) {
    contentContainerStyle.gap = void 0;
    contentContainerStyle.columnGap = void 0;
    contentContainerStyle.rowGap = void 0;
    return {
      columnGap,
      gap: gap2,
      rowGap
    };
  }
}

// src/utils/createImperativeHandle.ts
var DEFAULT_AVERAGE_ITEM_SIZE_TYPE = "default";
function getAverageItemSizes(state) {
  const averageItemSizes = {};
  for (const itemType in state.qa) {
    const averageSize = state.qa[itemType];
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
  const isSettlingAfterDataChange = () => !!state.o || !!state.D || state.a.has("v" /* mvcpRecalculate */) || state.za !== void 0;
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
    if (!isSettlingAfterDataChange() && (!isReady || isReady())) {
      dispatchScrollRequest(ctx, request, run);
      return;
    }
    const startedAt = Date.now();
    let stableFrames = 0;
    const check = () => {
      if (state.b !== request) {
        return;
      }
      stableFrames = isSettlingAfterDataChange() || isReady && !isReady() ? 0 : stableFrames + 1;
      const elapsed = Date.now() - startedAt;
      if (stableFrames >= IMPERATIVE_SCROLL_SETTLE_STABLE_FRAMES || elapsed >= IMPERATIVE_SCROLL_SETTLE_MAX_WAIT_MS) {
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
      state.J = false;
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
  const refScroller = state.h;
  const clearCaches = (options) => {
    const mode2 = options?.mode ?? "sizes";
    const retainedEstimate = mode2 === "sizes" ? state.layout?.getEstimatedSize() : void 0;
    if (mode2 === "sizes" && state.u && !peek$(ctx, "isFollowingEnd") && !state.scrollingTo && !state.b?.waiting) {
      const viewportStart = state.scroll - getStartOffsetAdjustment(ctx);
      const index2 = findVisibleItemIndex(ctx, viewportStart, viewportStart + state.scrollLength);
      const position2 = getLayoutOffset(ctx, index2);
      if (index2 !== void 0 && position2 !== void 0) {
        state.K = {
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
      state.K = void 0;
      state.totalSize = 0;
      set$(ctx, "totalSize", 0);
      state.indexByKey.clear();
      state.f.length = 0;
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
      if (!state.m || state.Q !== state.eb)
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
        state.K = { key: id, offset: state.scroll - position2 };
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
        end: state.R,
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
        start: state.z,
        startBuffered: state.startBuffered
      };
    },
    recordInteraction: () => recordViewabilityInteraction(ctx),
    reportContentInset,
    reportContentInsetForScrollInternal: (inset) => reportContentInset(inset, false),
    reportViewabilityInsetEndInternal: (inset) => {
      const next = Number.isFinite(inset) ? Math.max(0, inset) : 0;
      if (next === (state.ab ?? 0)) {
        return;
      }
      state.ab = next;
      if (state.T && state.z != null && state.R != null) {
        updateViewableItems(
          ctx,
          state.T,
          state.scrollLength,
          state.z,
          state.R,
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
        if (data2 !== scanned || epoch !== state.d || version !== revision || length !== data2.getLength() || cachedIndex === void 0 && data2.source && state.indexByKey.has(key2)) {
          scanned = data2;
          epoch = state.d;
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
        O: true
      });
      return true;
    }),
    setItemSize: (itemKey, size) => {
      updateItemSizes(ctx, { itemKey, size });
    },
    setScrollProcessingEnabled: (enabled) => {
      state.jb = enabled;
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
  const metadata = state.H[containerId]?.item;
  const assigned = metadata && (metadata.dataSource || metadata.d !== state.d) ? metadata : void 0;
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
  const lastCallTime = React17.useRef(0);
  const pending = React17.useRef(void 0);
  const enabled = !!onScroll2 && !!interval;
  React17.useLayoutEffect(() => {
    if (!enabled) return;
    return () => {
      const call = pending.current;
      if (call) {
        clearTimeout(call.timer);
        pending.current = void 0;
      }
    };
  }, [enabled]);
  if (!enabled) return onScroll2;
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
      data: (isArray(children) ? children : React17__namespace.Children.toArray(children)).flat(1),
      dataSource: void 0,
      renderItem: ({ item }) => item
    } : {
      ...restProps,
      data: dataProp || [],
      dataSource,
      renderItem: renderItemProp
    };
    return /* @__PURE__ */ React17__namespace.createElement(StateProvider, null, /* @__PURE__ */ React17__namespace.createElement(LegendListInner, { ...processedProps, ref: forwardedRef }));
  })
);
function shouldIgnoreTransientMacOSScrollMeasurement({
  horizontal,
  layout,
  usesBootstrapInitialScroll
}) {
  {
    return false;
  }
}
var LegendListInner = /* @__PURE__ */ typedForwardRef(function LegendListInner2(props, forwardedRef) {
  React17.useEffect(subscribeScreenReader, []);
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
  const keyExtractor = React17.useMemo(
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
  const initialInsetTop = 0;
  const usesBootstrapInitialScroll = initialScrollAtEnd || hasInitialScrollIndex;
  let initialScrollProp;
  if (initialScrollAtEnd) {
    initialScrollProp = {
      index: Math.max(0, dataLength - 1),
      kind: "end",
      ka: true,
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
      ka: alignEnd && viewOffset === void 0 ? true : void 0,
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
  const [, scheduleCommit] = React17__namespace.useReducer((value) => value + 1, 0);
  const columnStyle = columnWrapperStyle || createColumnWrapperStyle(contentContainerStyle);
  const scrollAxisGap = horizontal ? columnStyle?.columnGap ?? columnStyle?.gap : columnStyle?.rowGap ?? columnStyle?.gap;
  const nextScrollAxisGap = typeof scrollAxisGap === "number" && Number.isFinite(scrollAxisGap) ? scrollAxisGap : 0;
  const refScroller = React17.useRef(null);
  const resolveScrollTagRef = React17.useRef(null);
  const combinedRef = useCombinedRef(refScroller, refScrollView);
  const stickyHeaderIndices = stickyHeaderIndicesProp;
  const contentInsetEndAdjustmentResolved = contentInsetEndAdjustment ;
  const alwaysRenderIndices = React17.useMemo(() => {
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
  const scrollElementResolved = !renderScrollComponent ? scrollElement : void 0;
  const useWindowScrollResolved = !!useWindowScroll && scrollElementResolved === void 0 && !renderScrollComponent;
  const hasExternalScroll = useWindowScrollResolved || scrollElementResolved !== void 0;
  const sizeCacheOwnerRef = React17.useRef(void 0);
  const sizeCacheOwner = dataSource || props.ItemSeparatorComponent ? void 0 : keyExtractorProp ?? dataProp;
  const adapter = void 0;
  const Controller = React17.useMemo(() => adapter?.getController(), [adapter]);
  const canSeedViewport = false;
  const viewportOwner = void 0;
  if (!ctx.state) {
    const cachedHeight = void 0;
    const initialScrollLength = (estimatedListSize ?? (!showImmediately ? { height: 0, width: 0 } : getWindowSize()))[horizontal ? "width" : "height"];
    const hasEstimatedInitialLayout = (showImmediately || cachedHeight !== void 0) && Number.isFinite(initialScrollLength) && initialScrollLength > 0;
    ctx.values.set("adaptiveRender", experimental_adaptiveRender?.initialMode ?? "normal");
    ctx.state = {
      qa: {},
      fb: dataLength,
      F: /* @__PURE__ */ new Map(),
      H: [],
      contentInsetOverride: void 0,
      d: 0,
      Ea: false,
      _a: false,
      D: false,
      o: false,
      lb: false,
      didSeedViewport: canSeedViewport,
      endBuffered: -1,
      R: -1,
      Ma: void 0,
      ma: -1,
      Q: 0,
      eb: 0,
      S: hasEstimatedInitialLayout,
      bb: dataLength > 0,
      f: [],
      ha: [],
      indexByKey: /* @__PURE__ */ new Map(),
      indexedData,
      initialScroll: initialScrollProp,
      isEndReached: null,
      ia: true,
      isStartReached: null,
      X: void 0,
      nb: 0,
      sb: Date.now(),
      nativeContentInset: void 0,
      $: void 0,
      r: void 0,
      props: {},
      h: refScroller,
      a: new ScheduledWork(),
      scroll: 0,
      w: new ScrollAdjustHandler(ctx),
      k: void 0,
      pa: [],
      scrollLength: showImmediately && !hasEstimatedInitialLayout ? 0 : initialScrollLength,
      g: 0,
      jb: true,
      Za: 0,
      sizes: /* @__PURE__ */ new Map(),
      l: /* @__PURE__ */ new Map(),
      startBuffered: -1,
      z: -1,
      La: void 0,
      cb: /* @__PURE__ */ new Set(),
      totalSize: 0,
      T: void 0
    };
    const internalState = ctx.state;
    ctx.doMaintainScrollAtEnd = () => doMaintainScrollAtEnd(ctx);
    ctx.interruptUserScroll = () => interruptUserScroll(ctx);
    ctx.scrollTo = (params) => scrollTo(ctx, params);
    ctx.scrollToEnd = (options) => scrollToEnd(ctx, options);
    internalState.C = (params) => calculateItemsInView(ctx, params);
    internalState.rb = () => updateScroll(ctx, internalState.scroll, true);
    set$(ctx, "g" /* maintainVisibleContentPosition */, maintainVisibleContentPositionConfig);
    if (estimatedHeaderSize !== void 0) {
      set$(ctx, "headerSize", estimatedHeaderSize);
    }
  }
  const state = ctx.state;
  const [canRender, setCanRender] = React17__namespace.useState(!!state.S);
  const isFirstLocal = state.ia;
  const wrappedGetFixedItemSize = useWrapIfItem(getFixedItemSize);
  const wrappedGetItemType = useWrapIfItem(getItemType);
  const throttleScrollFn = useThrottledOnScroll(onScrollProp, scrollEventThrottle ?? 0);
  const nextProps = {
    adaptiveRender: experimental_adaptiveRender,
    alignItemsAtEnd,
    alignItemsAtEndPaddingEnabled: useAlignItemsAtEndPadding,
    alwaysRenderIndicesSet: React17.useMemo(() => alwaysRenderIndices.set, [alwaysRenderIndices.key]),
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
    stickyHeaderIndicesSet: React17.useMemo(() => new Set(stickyHeaderIndices ?? []), [stickyHeaderIndices?.join(",")]),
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
  const startsFreshData = !isFirstLocal && dataLength > 0 && (state.fb === 0 || state.props.dataKey !== dataKey);
  const preparesFreshArray = startsFreshData && !dataSource;
  const freshDataTransitionEpoch = state.Q + (startsFreshData && state.bb ? 1 : 0);
  const commitInputs = () => {
    const previous = state.props;
    if (previous === nextProps) return;
    const sourceChanged = previous.dataSource !== dataSource;
    if (sourceChanged) {
      invalidateContainerMeasurements(state);
      resetViewabilityTimers(ctx);
      finishDataChange(state);
      state.G = void 0;
      state.sa = void 0;
    }
    const axisChanged = !isFirstLocal && (previous.horizontal !== !!horizontal || ctx.scrollAxisGap !== nextScrollAxisGap);
    const keysChanged = previous.hasReliableKeyExtractor !== nextProps.hasReliableKeyExtractor || !dataSource && !!keyExtractorProp && previous.keyExtractor !== wrappedKeyExtractor;
    const dataChanged = previous.dataKey !== dataKey || sourceChanged || !!state.G || previous.dataVersion !== dataVersion2 || previous.data !== dataProp && checkStructuralDataChange(state, dataProp, previous.data);
    if (devChecks && keysChanged && !dataChanged && previous.hasReliableKeyExtractor)
      devChecks.changedKeyExtractor();
    if (dataChanged) {
      if (!initialScrollAtEnd && state.m && state.A?.viewPosition === 1 && state.fb > 0) {
        clearPreservedInitialScrollTarget(state);
      }
      state.d++;
      state.Ea = keysChanged;
      state._a = true;
      state.V = dataSource ? void 0 : previous.data;
      if (!isFirstLocal && !nextProps.hasReliableKeyExtractor) {
        state.sizes.clear();
        if (!props.childrenMode) devChecks?.missingKeyExtractor();
      }
    }
    if (previous.data !== dataProp || previous.getItemType !== wrappedGetItemType || previous.itemsAreEqual !== itemsAreEqual || previous.keyExtractor !== wrappedKeyExtractor) {
      state.db = void 0;
    }
    state.D = numColumnsProp !== previous.numColumns || axisChanged;
    state.o = dataChanged;
    state.N = state.G;
    state.G = void 0;
    state.Q = freshDataTransitionEpoch;
    state.fb = dataLength;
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
    if (!isFirstLocal && !dataChanged && !state.D && !refreshGeometry && !refreshFixedSizes) {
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
  const memoizedLastItemKeys = React17.useMemo(() => {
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
  const [initialContentOffset] = React17__namespace.useState(() => {
    const initialScroll = state.initialScroll;
    if (!initialScroll) {
      return void 0;
    }
    const resolvedOffset = initialScroll.contentOffset ?? resolveInitialScrollOffset(ctx, initialScroll);
    return usesBootstrapInitialScroll && initialScroll.kind !== "offset" && true ? void 0 : resolvedOffset;
  });
  React17.useLayoutEffect(() => {
    state.isUnmounted = false;
    if (state.I !== void 0 || state.Y) armUserScrollSettle(ctx);
    return () => {
      saveItemSizeEstimates(ctx, sizeCacheOwnerRef.current);
      state.isUnmounted = true;
      state.i = void 0;
      state.e = false;
      cancelImperativeScroll(state);
      syncScrollActive(ctx);
      resetViewabilityTimers(ctx);
      state.a.dispose();
    };
  }, [ctx, state]);
  React17.useLayoutEffect(() => {
    initializeInitialScrollOnMount(ctx, {
      alwaysDispatchInitialScroll: shouldInitializeHorizontalRTL,
      hasFooterComponent: !!ListFooterComponent,
      initialContentOffset
    });
  }, []);
  devChecks?.useDevChecks(ctx, props);
  React17.useLayoutEffect(() => {
    resolveScrollTagRef.current?.();
    const didDataChange = !!state.o;
    const didStartFreshData = state.eb !== freshDataTransitionEpoch;
    state.eb = freshDataTransitionEpoch;
    if (didStartFreshData) {
      resetInitialRenderState(ctx, {
        resetInitialScroll: !!initialScrollProp,
        resetLayout: true
      });
    }
    if (didDataChange) {
      restoreItemSizeEstimates(
        ctx,
        state.X?.[horizontal ? "height" : "width"] ?? estimatedListSize?.[horizontal ? "height" : "width"],
        sizeCacheOwnerRef.current
      );
    }
    handleInitialScrollDataChange(ctx, {
      dataLength,
      o: didDataChange,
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
    state.G,
    dataVersion2,
    freshDataTransitionEpoch,
    initialScrollAtEnd,
    stylePaddingEndState,
    usesBootstrapInitialScroll
  ]);
  const onLayoutFooter = React17.useCallback(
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
  const onLayoutChange = React17.useCallback(
    (layout, fromLayoutEffect) => {
      if (shouldIgnoreTransientMacOSScrollMeasurement({ horizontal, layout, usesBootstrapInitialScroll })) {
        return;
      }
      const previousScrollLength = state.scrollLength;
      const previousOtherAxisSize = state.otherAxisSize;
      const hadEstimatedInitialLayout = state.S;
      handleLayout(ctx, layout, setCanRender);
      maybeUpdateAnchoredEndSpace(ctx);
      const didLayoutAffectBootstrapTarget = previousScrollLength !== state.scrollLength || previousOtherAxisSize !== state.otherAxisSize;
      if (usesBootstrapInitialScroll && (hadEstimatedInitialLayout && !state.S || !fromLayoutEffect && didLayoutAffectBootstrapTarget)) {
        handleBootstrapInitialScrollLayoutChange(ctx);
      }
      if (usesBootstrapInitialScroll) {
        return;
      }
      advanceCurrentInitialScrollSession(ctx);
    },
    [
      dataLength,
      dataKey,
      dataVersion2,
      viewportOwner,
      horizontal,
      initialScrollAtEnd,
      stylePaddingEndState,
      usesBootstrapInitialScroll
    ]
  );
  const { onLayout } = useOnLayoutSync({
    onLayoutChange,
    onLayoutProp,
    ref: refScroller,
    // the type of ScrollView doesn't include measure?
    webExternalScroll: hasExternalScroll
  });
  React17.useLayoutEffect(() => {
    const previous = previousInputs;
    if (!previous) return;
    previousInputs = void 0;
    commitLayout(
      ctx,
      previous,
      memoizedLastItemKeys,
      refreshFixedSizes,
      refreshGeometry);
  });
  React17.useLayoutEffect(() => {
    if (!indexedData.source || dataSourceRevision === void 0) {
      return;
    }
    const receive = (batch, invalid) => {
      if (state.G?.batches === null) return;
      const reset = invalid ?? applyDataSourceMutationBatches(ctx, indexedData.source, [batch]);
      if (reset) {
        invalidateContainerMeasurements(state);
        resetViewabilityTimers(ctx);
        state.G = { batches: null };
        state.sa = 0;
        if (state.layout) state.layout.Fa = void 0;
        if (reset !== "the data source requested a reset") devChecks?.resetDataSource(!!invalid, reset);
      } else {
        if (!state.G) return;
        if (!state.layout) syncLayoutStoreStructure(ctx);
        if (state.sa === void 0) syncLayoutStoreState(ctx);
      }
      scheduleCommit();
    };
    return observeDataSource(indexedData, receive, dataLength, dataSourceRevision);
  }, [dataSource]);
  React17.useEffect(() => {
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
  React17.useEffect(() => {
    const previous = state.T;
    const wasActive = hasViewabilityConsumers(ctx);
    const pairs = setupViewability(
      { onViewableItemsChanged, viewabilityConfig, viewabilityConfigCallbackPairs },
      ctx
    );
    state.T = pairs;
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
    if (state.S) {
      doInitialAllocateContainers(ctx);
    }
  });
  React17.useImperativeHandle(forwardedRef, () => createImperativeHandle(ctx, scheduleCommit), []);
  React17.useEffect(() => {
    return () => {
      state.T = void 0;
    };
  }, [state]);
  React17.useLayoutEffect(() => {
    state.b?.pendingEnd?.();
  });
  React17.useEffect(() => {
    if (usesBootstrapInitialScroll) {
      return;
    }
    advanceCurrentInitialScrollSession(ctx);
  }, [ctx, usesBootstrapInitialScroll]);
  const fns = React17.useMemo(
    () => ({
      getRenderedItem: (key2, containerId, onReadIndex) => getRenderedItem(ctx, key2, containerId, onReadIndex),
      onMomentumScrollBegin: (event) => {
        state.Y = true;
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
        state.Y = false;
        state.I = void 0;
        state.a.cancel("j" /* endFollowRearm */);
        state.U = true;
        if (resumeJumpBuffer(state)) state.C?.();
        if (state.A) clearInitialScrollAnchor(state);
        recordViewabilityInteraction(ctx);
        interruptUserScroll(ctx);
        state.props.onUserScroll?.();
        prepareReachedEdgeForNextUserScroll(ctx);
        state.props.onScrollBeginDrag?.(event);
      },
      onScrollEnd: () => prepareReachedEdgeForNextUserScroll(ctx),
      onScrollEndDrag: (event) => {
        onScroll(ctx, event, false);
        state.U = false;
        syncScrollActive(ctx);
        state.I = getContentSize(ctx);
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
    combinedRef);
  const containerStyle = React17.useMemo(
    () => ({
      anchoredEndSpace: !!anchoredEndSpace,
      animatedScrollY,
      columnWrapperStyle: columnStyle,
      contentContainerAlignItems: contentContainerStyle.alignItems,
      contentExtentComponentInternal,
      horizontal: !!horizontal,
      numColumns: numColumnsProp,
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
      numColumnsProp,
      positionComponentInternal,
      rtl,
      nextProps.showImmediately,
      nextProps.stickyHeaderIndicesSet,
      !!Controller
    ]
  );
  const refreshControlElement = refreshControl;
  return /* @__PURE__ */ React17__namespace.createElement(ContainerStyleContext.Provider, { value: containerStyle }, /* @__PURE__ */ React17__namespace.createElement(CommitListInputs, { commit: commitInputs }), /* @__PURE__ */ React17__namespace.createElement(
    ListComponent,
    {
      ...scrollHandler,
      ...restProps,
      ...void 0,
      alignItemsAtEnd,
      autoscrollToTopThreshold: typeof maintainVisibleContentPositionProp === "object" ? maintainVisibleContentPositionProp?.autoscrollToTopThreshold : void 0,
      canRender,
      contentContainerStyle,
      contentInset,
      flowColumns: void 0,
      Q: freshDataTransitionEpoch,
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
      refreshControl: refreshControlElement ? stylePaddingTopState > 0 ? React17__namespace.cloneElement(refreshControlElement, {
        progressViewOffset: (refreshControlElement.props.progressViewOffset ?? 0) + stylePaddingTopState
      }) : refreshControlElement : onRefresh && /* @__PURE__ */ React17__namespace.createElement(
        RefreshControl,
        {
          onRefresh,
          progressViewOffset: (progressViewOffset || 0) + stylePaddingTopState,
          refreshing: !!refreshing
        }
      ),
      renderScrollComponent,
      w: state.w,
      scrollController: null,
      scrollElement: scrollElementResolved,
      scrollEventThrottle: 0,
      snapToIndices,
      stickyHeaderIndices,
      style,
      useWindowScroll: useWindowScrollResolved
    }
  ));
});
function CommitListInputs({ commit }) {
  React17.useLayoutEffect(commit);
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

// src/react.ts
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

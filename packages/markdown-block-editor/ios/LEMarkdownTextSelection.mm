#import "LEMarkdownTextSelection.h"
#import <QuartzCore/QuartzCore.h>

@implementation LEMarkdownSelectionBlock
@end

@protocol LEDocumentSelectionDrawing <NSObject>
- (void)setEnrmDocumentSelectionRange:(NSRange)range;
@end

@protocol LECodePreviewGeometry <LEDocumentSelectionDrawing>
@property (nonatomic, readonly) NSAttributedString *attributedCode;
@property (nonatomic, readonly) NSPoint textOrigin;
@end

static NSView<LECodePreviewGeometry> *codePreview(NSView *view) {
  if (view.hidden) return nil;
  if ([view respondsToSelector:@selector(attributedCode)] && [view respondsToSelector:@selector(textOrigin)]) {
    return (NSView<LECodePreviewGeometry> *)view;
  }
  for (NSView *child in view.subviews) {
    NSView<LECodePreviewGeometry> *preview = codePreview(child);
    if (preview) return preview;
  }
  return nil;
}

static NSUInteger characterOffset(NSTextView *view, NSPoint point) {
  [view.layoutManager ensureLayoutForTextContainer:view.textContainer];
  CGFloat fraction = 0;
  NSUInteger offset = [view.layoutManager characterIndexForPoint:point inTextContainer:view.textContainer fractionOfDistanceBetweenInsertionPoints:&fraction];
  if (offset < view.string.length) {
    NSRange composed = [view.string rangeOfComposedCharacterSequenceAtIndex:offset];
    if (offset != composed.location || fraction >= 0.5) offset = fraction < 0.5 ? composed.location : NSMaxRange(composed);
  }
  return MIN(offset, view.string.length);
}

static NSUInteger textLength(LEMarkdownSelectionBlock *block) {
  NSUInteger length = 0;
  for (NSTextView *view in block.textViews) length += view.string.length;
  return length;
}
static NSString *fragment(LEMarkdownSelectionBlock *block, NSRange range) {
  NSUInteger length = textLength(block);
  range.location = MIN(range.location, length);
  range.length = MIN(range.length, length - range.location);
  if (!range.length) return @"";
  return block.markdownForRange(range);
}
static NSDictionary *endpoint(LEMarkdownSelectionBlock *block, NSUInteger offset) {
  offset = MIN(offset, textLength(block));
  return @{ @"blockId": block.blockId, @"index": @(block.index), @"offset": @(offset),
    @"beforeMarkdown": fragment(block, NSMakeRange(0, offset)),
    @"afterMarkdown": fragment(block, NSMakeRange(offset, textLength(block) - offset)) };
}
static NSUInteger wholeBlockLength(LEMarkdownSelectionBlock *block) {
  return block.textViews.count ? textLength(block) : codePreview(block.view).attributedCode.length;
}
static BOOL hasTextToHighlight(LEMarkdownSelectionBlock *block) {
  static NSCharacterSet *textCharacters;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSMutableCharacterSet *nonText = [NSCharacterSet.whitespaceAndNewlineCharacterSet mutableCopy];
    [nonText addCharactersInString:@"\uFFFC"];
    textCharacters = nonText.invertedSet;
  });
  for (NSTextView *view in block.textViews) {
    if ([view.string rangeOfCharacterFromSet:textCharacters].location != NSNotFound) return YES;
  }
  return NO;
}
static NSDictionary *blockEdge(LEMarkdownSelectionBlock *block, BOOL atEnd) {
  NSUInteger length = wholeBlockLength(block);
  NSString *markdown = block.textViews.count && length ? fragment(block, NSMakeRange(0, length)) : block.markdown;
  return @{ @"blockId": block.blockId, @"index": @(block.index), @"offset": @(atEnd ? length : 0), @"wholeBlockEnd": @(atEnd),
    @"beforeMarkdown": atEnd ? markdown : @"", @"afterMarkdown": atEnd ? @"" : markdown };
}
static NSPoint textOrigin(NSTextView *view) { return view.textContainerOrigin; }
static NSPoint pointForOffset(LEMarkdownSelectionBlock *block, NSUInteger offset) {
  NSTextView *view = block.textViews.lastObject;
  for (NSTextView *candidate in block.textViews) {
    if (offset <= candidate.string.length || candidate == block.textViews.lastObject) { view = candidate; break; }
    offset -= candidate.string.length;
  }
  [view.layoutManager ensureLayoutForTextContainer:view.textContainer];
  NSPoint point = view.textContainerOrigin;
  if (view.layoutManager.numberOfGlyphs) {
    NSUInteger character = MIN(offset, view.string.length - 1);
    NSUInteger glyph = [view.layoutManager glyphIndexForCharacterAtIndex:character];
    NSRect rect = [view.layoutManager boundingRectForGlyphRange:NSMakeRange(glyph, 1) inTextContainer:view.textContainer];
    point.x += offset >= view.string.length ? NSMaxX(rect) : NSMinX(rect);
    point.y += NSMidY(rect);
  }
  return [view convertPoint:point toView:nil];
}
static NSUInteger hitOffset(LEMarkdownSelectionBlock *block, NSPoint windowPoint) {
  NSUInteger base = 0, bestOffset = 0;
  CGFloat bestDistance = CGFLOAT_MAX;
  for (NSTextView *view in block.textViews) {
    NSPoint point = [view convertPoint:windowPoint fromView:nil];
    CGFloat distance = MAX(-point.y, MAX(point.y - NSHeight(view.bounds), 0));
    if (distance < bestDistance) {
      bestDistance = distance;
      NSPoint origin = textOrigin(view);
      point.x -= origin.x; point.y -= origin.y;
      bestOffset = base + characterOffset(view, point);
    }
    base += view.string.length;
  }
  return bestOffset;
}

static NSRange codeOpeningLineBreak(LEMarkdownSelectionBlock *block) {
  if (block.input || ![block.type isEqual:@"codeBlock"]) return NSMakeRange(NSNotFound, 0);
  NSRange newline = [block.markdown rangeOfString:@"\n"];
  if (newline.location == NSNotFound) return NSMakeRange(NSNotFound, 0);
  NSString *opening = [[block.markdown substringToIndex:newline.location] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
  if (![opening hasPrefix:@"```"] && ![opening hasPrefix:@"~~~"]) return NSMakeRange(NSNotFound, 0);
  return newline;
}
static NSValue *sourceCodeSelection(NSString *markdown, NSRange newline, NSRange range) {
  // The renderer normalizes CRLF to LF; the raw input keeps both characters.
  NSUInteger start = NSMaxRange(newline), end = start;
  for (NSUInteger index = 0; index < NSMaxRange(range) && end < markdown.length; index++) {
    if (index == range.location) start = end;
    if ([markdown characterAtIndex:end] == '\r' && end + 1 < markdown.length &&
        [markdown characterAtIndex:end + 1] == '\n') end++;
    end++;
  }
  if (range.length == 0) start = end;
  return [NSValue valueWithRange:NSMakeRange(start, end - start)];
}

static NSUInteger fenceMarkerStart(NSString *line) {
  NSUInteger start = 0;
  while (start < line.length && [line characterAtIndex:start] == ' ') start++;
  return start;
}
static NSUInteger fenceMarkerCount(NSString *line, NSUInteger start, unichar marker) {
  NSUInteger end = start;
  while (end < line.length && [line characterAtIndex:end] == marker) end++;
  return end - start;
}
static NSRange rawFencedBody(NSString *markdown) {
  NSCharacterSet *lineBreaks = [NSCharacterSet characterSetWithCharactersInString:@"\r\n"];
  NSRange openingBreak = [markdown rangeOfCharacterFromSet:lineBreaks];
  NSString *opening = [markdown substringToIndex:openingBreak.location == NSNotFound ? markdown.length : openingBreak.location];
  NSUInteger markerStart = fenceMarkerStart(opening);
  if (markerStart > 3 || markerStart == opening.length) return NSMakeRange(NSNotFound, 0);
  unichar marker = [opening characterAtIndex:markerStart];
  if (marker != '`' && marker != '~') return NSMakeRange(NSNotFound, 0);
  NSUInteger count = fenceMarkerCount(opening, markerStart, marker);
  if (count < 3 || (marker == '`' && [[opening substringFromIndex:markerStart + count] containsString:@"`"])) {
    return NSMakeRange(NSNotFound, 0);
  }

  NSUInteger start = openingBreak.location == NSNotFound ? markdown.length : NSMaxRange(openingBreak);
  if (start < markdown.length && [markdown characterAtIndex:start - 1] == '\r' && [markdown characterAtIndex:start] == '\n') start++;
  NSUInteger end = markdown.length;
  while (end > start && [lineBreaks characterIsMember:[markdown characterAtIndex:end - 1]]) end--;

  // The document parser ends a closed block on its closing fence.
  NSRange lastBreak = [markdown rangeOfCharacterFromSet:lineBreaks options:NSBackwardsSearch range:NSMakeRange(start, end - start)];
  NSUInteger lastStart = lastBreak.location == NSNotFound ? start : NSMaxRange(lastBreak);
  NSString *lastLine = [markdown substringWithRange:NSMakeRange(lastStart, end - lastStart)];
  NSUInteger closingStart = fenceMarkerStart(lastLine);
  NSUInteger closingCount = fenceMarkerCount(lastLine, closingStart, marker);
  if (closingStart <= 3 && closingCount >= count) {
    NSString *suffix = [lastLine substringFromIndex:closingStart + closingCount];
    NSCharacterSet *padding = [NSCharacterSet characterSetWithCharactersInString:@" \t"];
    if (![[suffix stringByTrimmingCharactersInSet:padding] length]) end = lastStart;
  }
  while (end > start && [lineBreaks characterIsMember:[markdown characterAtIndex:end - 1]]) end--;
  return NSMakeRange(start, end - start);
}

// Controller revisions must also differ across recycled Fabric hosts.
static NSUInteger selectionRevision;
static NSString *const LEPaneSelectionDidBeginNotification = @"LEPaneSelectionDidBeginNotification";

@implementation LEMarkdownTextSelection {
  __weak NSView *_host;
  __weak NSScrollView *_scroll;
  NSMapTable<NSView *, NSValue *> *_highlightedRanges;
  NSMapTable<NSView *, CALayer *> *_rowHighlights;
  BOOL _highlightEmphasized;
  NSDictionary *_passage;
  NSArray<CALayer *> *_passageLayers;
  BOOL _refreshingPassage;
  NSDictionary *_anchor, *_focus;
  NSDictionary *_dragOriginStart, *_dragOriginEnd;
  BOOL _selecting, _dragging, _moved, _anchorResolved, _extendsByBlock;
  BOOL _paintsSelectAll;
  NSUInteger _lastSelectAllVersion;
  NSPoint _pointer, _anchorPoint;
  NSTimer *_timer;
  id _monitor, _resignObserver, _keyObserver, _scrollObserver;
  id _peerSelectionObserver, _nativeSelectionObserver;
  __weak NSView *_nativeSelectionTarget;
  NSEvent *_nativeSelectionEvent;
  NSEvent *_pointerActivationEvent;
  BOOL _publishedSelection;
  NSInteger _pendingDirection;
  CGFloat _preferredWindowX;
}
- (instancetype)initWithHost:(NSView *)host {
  if ((self = [super init])) {
    _host = host;
    _revision = ++selectionRevision;
    _rowHighlights = [NSMapTable weakToStrongObjectsMapTable];
    _preferredWindowX = NAN;
    __weak LEMarkdownTextSelection *weakSelf = self;
    _monitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskLeftMouseDown | NSEventMaskLeftMouseDragged | NSEventMaskLeftMouseUp | NSEventMaskKeyDown handler:^NSEvent *(NSEvent *event) {
      return [weakSelf handleEvent:event] ?: (weakSelf ? nil : event);
    }];
    _peerSelectionObserver = [NSNotificationCenter.defaultCenter addObserverForName:LEPaneSelectionDidBeginNotification
        object:nil queue:nil usingBlock:^(NSNotification *note) {
      LEMarkdownTextSelection *self = weakSelf;
      LEMarkdownTextSelection *source = note.object;
      if (self && self != source && self->_host.window && self->_host.window == source->_host.window)
        [self clearForPeerSelection];
    }];
    _nativeSelectionObserver = [NSNotificationCenter.defaultCenter addObserverForName:NSTextViewDidChangeSelectionNotification
        object:nil queue:nil usingBlock:^(NSNotification *note) {
      [weakSelf nativeSelectionDidChange:note.object];
    }];
    _resignObserver = [NSNotificationCenter.defaultCenter addObserverForName:NSWindowDidResignKeyNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
      LEMarkdownTextSelection *self = weakSelf;
      if (self && note.object == self->_host.window) {
        self->_pointerActivationEvent = nil;
        self->_nativeSelectionTarget = nil; self->_nativeSelectionEvent = nil;
        BOOL wasDragging = self->_dragging;
        [self stopDrag];
        if (wasDragging && self->_selecting) [self publish];
        else [self refresh];
      }
    }];
    _keyObserver = [NSNotificationCenter.defaultCenter addObserverForName:NSWindowDidBecomeKeyNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
      LEMarkdownTextSelection *self = weakSelf;
      if (self && note.object == self->_host.window) [self refresh];
    }];
  }
  return self;
}
- (void)dealloc { [self invalidate]; }
- (void)invalidate {
  [self stopDrag];
  if (_monitor) { [NSEvent removeMonitor:_monitor]; _monitor = nil; }
  if (_peerSelectionObserver) { [NSNotificationCenter.defaultCenter removeObserver:_peerSelectionObserver]; _peerSelectionObserver = nil; }
  if (_nativeSelectionObserver) { [NSNotificationCenter.defaultCenter removeObserver:_nativeSelectionObserver]; _nativeSelectionObserver = nil; }
  _pointerActivationEvent = nil;
  _nativeSelectionTarget = nil; _nativeSelectionEvent = nil;
  if (_resignObserver) { [NSNotificationCenter.defaultCenter removeObserver:_resignObserver]; _resignObserver = nil; }
  if (_keyObserver) { [NSNotificationCenter.defaultCenter removeObserver:_keyObserver]; _keyObserver = nil; }
  if (_scrollObserver) { [NSNotificationCenter.defaultCenter removeObserver:_scrollObserver]; _scrollObserver = nil; }
  [self updateHighlightRanges:nil];
  [self showPassage:nil jump:NO];
}
- (void)beginPaneSelection {
  _pointerActivationEvent = nil;
  [NSNotificationCenter.defaultCenter postNotificationName:LEPaneSelectionDidBeginNotification object:self];
}
- (void)clearForPeerSelection {
  _pointerActivationEvent = nil;
  _nativeSelectionTarget = nil; _nativeSelectionEvent = nil;
  [self stopDrag];
  if (_selecting || _paintsSelectAll) {
    [self clearSelectionAndPublish];
  } else {
    _anchor = _focus = nil; _pendingDirection = 0; _preferredWindowX = NAN;
  }
  [self clearNativeSelectionInBlocks:[self currentBlocks]];
}
- (void)clearNativeSelectionInBlocks:(NSArray<LEMarkdownSelectionBlock *> *)blocks {
  for (LEMarkdownSelectionBlock *block in blocks) {
    for (NSTextView *view in block.textViews) {
      NSRange range = view.selectedRange;
      if (view.editable && range.length && !view.hasMarkedText) view.selectedRange = NSMakeRange(range.location, 0);
    }
  }
}
- (void)watchNativeSelectionIn:(NSView *)target event:(NSEvent *)event {
  _nativeSelectionTarget = target;
  _nativeSelectionEvent = event;
  // AppKit also posts selection changes for programmatic range setters.
  __weak LEMarkdownTextSelection *weakSelf = self;
  dispatch_block_t expire = ^{
    LEMarkdownTextSelection *self = weakSelf;
    if (self && self->_nativeSelectionEvent == event) {
      self->_nativeSelectionTarget = nil;
      self->_nativeSelectionEvent = nil;
    }
  };
  if (event.type == NSEventTypeLeftMouseDown) {
    // The main queue can run inside NSTextView's tracking loop before it commits the range.
    [NSRunLoop.mainRunLoop performInModes:@[NSDefaultRunLoopMode] block:expire];
  } else {
    dispatch_async(dispatch_get_main_queue(), expire);
  }
}
- (void)nativeSelectionDidChange:(NSTextView *)view {
  if (!_nativeSelectionTarget || view.window.firstResponder != view || !view.editable ||
      !view.selectedRange.length || view.hasMarkedText || ![view isDescendantOf:_nativeSelectionTarget]) return;
  NSEvent *event = _nativeSelectionEvent;
  if (event.type == NSEventTypeLeftMouseDown && event.clickCount == 1 &&
      !(event.modifierFlags & NSEventModifierFlagShift)) {
    NSEvent *current = NSApp.currentEvent;
    if (current.window != view.window ||
        (current.type != NSEventTypeLeftMouseDragged &&
         !(current.type == NSEventTypeLeftMouseUp && !NSEqualPoints(current.locationInWindow, event.locationInWindow)))) return;
  }
  _nativeSelectionTarget = nil; _nativeSelectionEvent = nil;
  [self beginPaneSelection];
}
- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event {
  if (_pointerActivationEvent != event || _selecting) return NO;
  _pointerActivationEvent = nil;
  _nativeSelectionTarget = nil; _nativeSelectionEvent = nil;
  return YES;
}
- (void)didApplyDeferredWordSelectionIn:(NSView *)input {
  NSResponder *responder = input.window.firstResponder;
  if (![responder isKindOfClass:NSTextView.class]) return;
  NSTextView *view = (NSTextView *)responder;
  NSRange range = view.selectedRange;
  if ([view isDescendantOf:input] && view.editable && !view.hasMarkedText &&
      range.length && range.location <= view.string.length && range.length <= view.string.length - range.location) {
    [self beginPaneSelection];
  }
}
- (NSArray<LEMarkdownSelectionBlock *> *)currentBlocks { return self.blocks ? self.blocks(_paintsSelectAll) : @[]; }
- (LEMarkdownSelectionBlock *)blockWithId:(NSString *)blockId {
  for (LEMarkdownSelectionBlock *block in [self currentBlocks]) if ([block.blockId isEqual:blockId]) return block;
  return nil;
}
- (LEMarkdownSelectionBlock *)blockAtPoint:(NSPoint)point {
  LEMarkdownSelectionBlock *nearest = nil;
  CGFloat distance = CGFLOAT_MAX;
  for (LEMarkdownSelectionBlock *block in [self currentBlocks]) {
    NSRect rect = [block.view convertRect:block.view.bounds toView:nil];
    CGFloat d = MAX(NSMinY(rect) - point.y, MAX(point.y - NSMaxY(rect), 0));
    if (d < distance) { nearest = block; distance = d; }
  }
  return nearest;
}
- (void)stopDrag {
  _dragging = NO; _dragOriginStart = _dragOriginEnd = nil;
  [_timer invalidate]; _timer = nil;
}
- (BOOL)hasSelection { return _selecting; }
- (NSUInteger)selectAllVersion { return _paintsSelectAll ? _lastSelectAllVersion : 0; }
- (void)observeScroll:(NSScrollView *)scroll {
  if (_scroll == scroll && _scrollObserver) return;
  if (_scrollObserver) [NSNotificationCenter.defaultCenter removeObserver:_scrollObserver];
  _scroll = scroll;
  _scrollObserver = nil;
  if (!scroll) return;
  scroll.contentView.postsBoundsChangedNotifications = YES;
  __weak LEMarkdownTextSelection *weakSelf = self;
  _scrollObserver = [NSNotificationCenter.defaultCenter addObserverForName:NSViewBoundsDidChangeNotification object:scroll.contentView queue:nil usingBlock:^(NSNotification *note) {
    [weakSelf refresh];
  }];
}
- (void)setSelectionJSON:(NSString *)json {
  if (_dragging) return;
  if (!json.length) {
    _paintsSelectAll = NO;
    _selecting = NO; _publishedSelection = NO; _anchor = _focus = nil; _pendingDirection = 0; _preferredWindowX = NAN;
  } else {
    NSDictionary *value = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    if ([value[@"anchor"] isKindOfClass:NSDictionary.class] && [value[@"focus"] isKindOfClass:NSDictionary.class]) {
      _paintsSelectAll = NO;
      _anchor = value[@"anchor"]; _focus = value[@"focus"]; _selecting = YES;
    }
  }
  [self refresh];
}
- (void)applySelectAllVersion:(NSUInteger)version replacingVersion:(NSUInteger)previousVersion {
  if (_dragging) return;
  if (!version) {
    if (_paintsSelectAll && previousVersion == _lastSelectAllVersion) [self setSelectionJSON:@""];
    return;
  }
  if (version <= _lastSelectAllVersion) return;
  _lastSelectAllVersion = version;
  _paintsSelectAll = YES; _selecting = NO; _publishedSelection = NO;
  _anchor = _focus = nil; _pendingDirection = 0; _preferredWindowX = NAN;
  [self beginPaneSelection];
  [self clearNativeSelectionInBlocks:[self currentBlocks]];
  [self refresh];
}
- (BOOL)canFocusSelectionForRevision:(double)revision {
  return _selecting && !_dragging && revision == _revision;
}
- (void)applySelectionJSON:(NSString *)json revision:(double)revision {
  // Only AppKit creates text ranges. React can clear the range it has observed.
  if (!json.length && [self canFocusSelectionForRevision:revision]) [self setSelectionJSON:@""];
}
- (void)emitSelectionJSON:(NSString *)json {
  _revision = ++selectionRevision;
  if (self.onChange) self.onChange(json, _dragging, 0);
}
- (void)clearSelectionAndPublish {
  NSUInteger version = self.selectAllVersion;
  [self setSelectionJSON:@""];
  _revision = ++selectionRevision;
  if (self.onChange) self.onChange(@"", NO, version);
}
- (NSDictionary *)currentEdge:(NSDictionary *)endpoint {
  NSNumber *atEnd = endpoint[@"wholeBlockEnd"];
  if (!atEnd) return endpoint;
  LEMarkdownSelectionBlock *block = [self blockWithId:endpoint[@"blockId"]];
  if (!block.textViews.count && !codePreview(block.view)) return endpoint;
  return blockEdge(block, atEnd.boolValue);
}
- (void)publish {
  if (!_anchor || !_focus) return;
  _anchor = [self currentEdge:_anchor];
  _focus = [self currentEdge:_focus];
  NSString *same = @"";
  if ([_anchor[@"blockId"] isEqual:_focus[@"blockId"]]) {
    LEMarkdownSelectionBlock *block = [self blockWithId:_anchor[@"blockId"]];
    NSUInteger a = [_anchor[@"offset"] unsignedIntegerValue], b = [_focus[@"offset"] unsignedIntegerValue];
    if (_anchor[@"wholeBlockEnd"] && _focus[@"wholeBlockEnd"]) {
      same = [_anchor[@"wholeBlockEnd"] boolValue] ? _anchor[@"beforeMarkdown"] : _focus[@"beforeMarkdown"];
    } else if (block) {
      same = fragment(block, NSMakeRange(MIN(a, b), MAX(a, b) - MIN(a, b)));
    }
  }
  if (!_publishedSelection && (![_anchor[@"blockId"] isEqual:_focus[@"blockId"]] ||
      ![_anchor[@"offset"] isEqual:_focus[@"offset"]])) {
    _publishedSelection = YES;
    [self beginPaneSelection];
  }
  NSDictionary *value = @{ @"anchor": _anchor, @"focus": _focus, @"sameBlockMarkdown": same };
  NSData *data = [NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
  [self emitSelectionJSON:[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]];
  [self refresh];
}
- (void)collapseToEndpoint:(NSDictionary *)position {
  LEMarkdownSelectionBlock *block = [self blockWithId:position[@"blockId"]];
  if (!block) return;
  NSUInteger offset = [[self currentEdge:position][@"offset"] unsignedIntegerValue];
  NSValue *codeSelection = nil;
  if (!block.textViews.count && codePreview(block.view)) {
    NSNumber *atEnd = position[@"wholeBlockEnd"];
    if (atEnd) {
      NSRange body = rawFencedBody(block.markdown);
      if (body.location != NSNotFound) {
        codeSelection = [NSValue valueWithRange:NSMakeRange(atEnd.boolValue ? NSMaxRange(body) : body.location, 0)];
      }
    }
    if (!codeSelection) {
      NSRange newline = codeOpeningLineBreak(block);
      if (newline.location != NSNotFound) codeSelection = sourceCodeSelection(block.markdown, newline, NSMakeRange(offset, 0));
    }
  }
  NSPoint point = codeSelection ? NSZeroPoint : pointForOffset(block, offset);
  [self clearSelectionAndPublish];
  if (self.onCollapse) self.onCollapse(block.blockId, point, codeSelection);
}
- (NSValue *)codeSelectionForBlock:(NSString *)blockId atPoint:(NSPoint)point clickCount:(NSInteger)clickCount {
  LEMarkdownSelectionBlock *block = [self blockWithId:blockId];
  NSRange newline = codeOpeningLineBreak(block);
  if (newline.location == NSNotFound) return nil;
  // Resolve against the preview before it is replaced by an editor with fences
  // and different padding. Window coordinates cannot survive that layout change.
  NSTextView *textView = block.textViews.count == 1 ? block.textViews.firstObject : nil;
  NSUInteger offset;
  if (textView) {
    offset = hitOffset(block, point);
  } else {
    // The code renderer draws into a custom view instead of an NSTextView.
    NSView<LECodePreviewGeometry> *preview = codePreview(block.view);
    if (!preview.attributedCode) return nil;
    textView = [[NSTextView alloc] initWithFrame:preview.bounds];
    textView.textContainer.widthTracksTextView = NO;
    textView.textContainer.containerSize = NSMakeSize(CGFLOAT_MAX, CGFLOAT_MAX);
    textView.textContainer.lineFragmentPadding = 0;
    textView.layoutManager.usesFontLeading = NO;
    [textView.textStorage setAttributedString:preview.attributedCode];
    NSPoint local = [preview convertPoint:point fromView:nil];
    NSPoint origin = preview.textOrigin;
    offset = characterOffset(textView, NSMakePoint(local.x - origin.x, local.y - origin.y));
  }
  NSRange range = NSMakeRange(offset, 0);
  if (clickCount > 1) {
    range = [textView selectionRangeForProposedRange:range granularity:NSSelectByWord];
  }
  return sourceCodeSelection(block.markdown, newline, range);
}
- (NSDictionary *)shiftClickAnchorForBlock:(LEMarkdownSelectionBlock *)target point:(NSPoint)point {
  NSResponder *responder = _host.window.firstResponder;
  if (![responder isKindOfClass:NSView.class] || ![(NSView *)responder isDescendantOf:_host]) return nil;
  if (_selecting) return _anchor;
  for (LEMarkdownSelectionBlock *block in [self currentBlocks]) {
    NSUInteger base = 0;
    for (NSTextView *view in block.textViews) {
      if (view == responder) {
        if (!view.editable || view.hasMarkedText) return nil;
        NSRange range = view.selectedRange;
        NSUInteger start = base + range.location, end = base + NSMaxRange(range);
        BOOL before = block.index == target.index ? hitOffset(target, point) < start : target.index < block.index;
        NSUInteger offset = before ? end : start;
        if ([_anchor[@"blockId"] isEqual:block.blockId]) {
          NSUInteger previous = [_anchor[@"offset"] unsignedIntegerValue];
          if (previous == start || previous == end) offset = previous;
        }
        return endpoint(block, offset);
      }
      base += view.string.length;
    }
  }
  return nil;
}
- (NSEvent *)handleEvent:(NSEvent *)event {
  NSWindow *hostWindow = _host.window;
  NSWindow *eventWindow = event.window ?: self.testEventWindow;
  if (!hostWindow || eventWindow != hostWindow) return event;
  if (event.type == NSEventTypeLeftMouseDown) {
    _pointerActivationEvent = nil;
    _nativeSelectionTarget = nil; _nativeSelectionEvent = nil;
    [self stopDrag];
    if (!NSPointInRect([_host convertPoint:event.locationInWindow fromView:nil], _host.bounds)) return event;
    LEMarkdownSelectionBlock *block = [self blockAtPoint:event.locationInWindow];
    if (!block) return event;
    // A floating toolbar may cover the row. Only start a document selection
    // when AppKit's actual hit target belongs to that row.
    NSView *root = _host.window.contentView;
    NSPoint rootPoint = root.superview ? [root.superview convertPoint:event.locationInWindow fromView:nil] : [root convertPoint:event.locationInWindow fromView:nil];
    NSView *target = [root hitTest:rootPoint];
    BOOL hitsRow = target == block.view || [target isDescendantOf:block.view];
    NSEventModifierFlags modifiers = event.modifierFlags & (NSEventModifierFlagShift | NSEventModifierFlagCommand | NSEventModifierFlagOption | NSEventModifierFlagControl);
    if (!block.nextBlockId.length && !modifiers && event.clickCount == 1 && self.onCollapse &&
        (hitsRow || (target && [block.view isDescendantOf:target] && [target isDescendantOf:_host]))) {
      // Window coordinates grow upwards. Include the final row's own bottom margin.
      NSRect row = [block.view convertRect:block.view.bounds toView:nil];
      if (event.locationInWindow.y < NSMinY(row) + block.bottomPadding) {
        if (_passage) [self showPassage:nil jump:NO];
        [self clearSelectionAndPublish];
        // The input clamps to its live text length, including edits not yet committed.
        NSRange body = [block.type isEqual:@"codeBlock"] ? rawFencedBody(block.markdown) : NSMakeRange(NSNotFound, 0);
        NSUInteger end = body.location == NSNotFound ? NSIntegerMax : NSMaxRange(body);
        self.onCollapse(block.blockId, NSZeroPoint, [NSValue valueWithRange:NSMakeRange(end, 0)]);
        return nil;
      }
    }
    if (!hitsRow || !NSPointInRect([block.view convertPoint:event.locationInWindow fromView:nil], block.view.bounds)) return event;
    if (_passage) [self showPassage:nil jump:NO];
    NSDictionary *shiftAnchor = nil;
    if (modifiers == NSEventModifierFlagShift && !_paintsSelectAll) {
      shiftAnchor = [self shiftClickAnchorForBlock:block point:event.locationInWindow];
      if (shiftAnchor && (_selecting || ![shiftAnchor[@"blockId"] isEqual:block.blockId])) {
        NSDictionary *focus = block.textViews.count
            ? endpoint(block, hitOffset(block, event.locationInWindow))
            : blockEdge(block, block.index > [shiftAnchor[@"index"] integerValue]);
        if ([shiftAnchor[@"blockId"] isEqual:focus[@"blockId"]] && [shiftAnchor[@"offset"] isEqual:focus[@"offset"]]) {
          [self collapseToEndpoint:focus];
        } else {
          _anchor = shiftAnchor; _focus = focus; _selecting = YES;
          _pendingDirection = 0; _preferredWindowX = NAN;
          [self observeScroll:block.view.enclosingScrollView];
          [self clearNativeSelectionInBlocks:[self currentBlocks]];
          [self publish];
        }
        return nil;
      }
    }
    BOOL hadSelection = _selecting || _paintsSelectAll;
    if (hadSelection) [self clearSelectionAndPublish];
    else [self setSelectionJSON:@""];
    if (!block.textViews.count && ![block.type isEqual:@"codeBlock"]) return event;
    _anchor = shiftAnchor ?: endpoint(block, hitOffset(block, event.locationInWindow)); _focus = _anchor;
    _selecting = NO; _dragging = YES; _moved = NO; _pendingDirection = 0; _preferredWindowX = NAN;
    [self observeScroll:block.view.enclosingScrollView]; _pointer = event.locationInWindow;
    _anchorPoint = [block.view convertPoint:event.locationInWindow fromView:nil];
    _pointerActivationEvent = event;
    [self watchNativeSelectionIn:block.view event:event];
    _anchorResolved = shiftAnchor != nil || block.input != nil;
    _extendsByBlock = event.clickCount == 2;
    if (_extendsByBlock) {
      _dragOriginStart = blockEdge(block, NO);
      _dragOriginEnd = blockEdge(block, YES);
    }
    __weak LEMarkdownTextSelection *weakSelf = self;
    _timer = [NSTimer timerWithTimeInterval:0.016 repeats:YES block:^(NSTimer *timer) { [weakSelf dragTick]; }];
    [NSRunLoop.mainRunLoop addTimer:_timer forMode:NSRunLoopCommonModes];
    [NSRunLoop.mainRunLoop addTimer:_timer forMode:NSEventTrackingRunLoopMode];
    [self refresh];
  } else if (event.type == NSEventTypeLeftMouseDragged && _dragging) {
    _moved = YES; _pointer = event.locationInWindow; [self updateDrag];
    if (_selecting) return nil;
  } else if (event.type == NSEventTypeLeftMouseUp && _dragging) {
    // AppKit needs the release to exit mouse tracking and resume dispatching keys.
    [self stopDrag];
    if (_selecting) [self publish];
  } else if (event.type == NSEventTypeKeyDown) {
    if (_paintsSelectAll) return event;
    NSResponder *responder = _host.window.firstResponder;
    if (![responder isKindOfClass:NSView.class] || ![(NSView *)responder isDescendantOf:_host]) return event;
    if (_passage) [self showPassage:nil jump:NO];
    if ([responder isKindOfClass:NSTextView.class] && !_selecting &&
        ((event.modifierFlags & NSEventModifierFlagShift) ||
         ((event.modifierFlags & NSEventModifierFlagCommand) &&
          [event.charactersIgnoringModifiers.lowercaseString isEqual:@"a"]))) {
      [self watchNativeSelectionIn:(NSView *)responder event:event];
    }
    if ((event.modifierFlags & (NSEventModifierFlagShift | NSEventModifierFlagCommand | NSEventModifierFlagOption | NSEventModifierFlagControl)) == NSEventModifierFlagShift && (event.keyCode == 125 || event.keyCode == 126)) {
      if ([self moveVertically:event.keyCode == 126 ? -1 : 1]) return nil;
    } else if (!_selecting) {
      _anchor = _focus = nil; _pendingDirection = 0; _preferredWindowX = NAN;
    }
    if (_selecting) {
      if (event.keyCode == 53) { [self collapseToEndpoint:_focus]; return nil; }
      if (event.keyCode >= 123 && event.keyCode <= 126 && !(event.modifierFlags & (NSEventModifierFlagShift | NSEventModifierFlagCommand | NSEventModifierFlagOption | NSEventModifierFlagControl))) {
        NSInteger a = [_anchor[@"index"] integerValue], b = [_focus[@"index"] integerValue];
        BOOL forward = a < b || (a == b && [_anchor[@"offset"] integerValue] <= [_focus[@"offset"] integerValue]);
        BOOL end = event.keyCode == 124 || event.keyCode == 125;
        NSDictionary *endpoint = end == forward ? _focus : _anchor;
        if (event.keyCode >= 125 && ![_anchor[@"blockId"] isEqual:_focus[@"blockId"]] && self.onVerticalCollapse) {
          NSString *blockId = endpoint[@"blockId"];
          LEMarkdownSelectionBlock *block = [self blockWithId:blockId];
          NSTextView *textView = block.textViews.firstObject;
          CGFloat preferredX = -1;
          if (textView) {
            NSUInteger offset = [[self currentEdge:endpoint][@"offset"] unsignedIntegerValue];
            preferredX = [textView convertPoint:pointForOffset(block, offset) fromView:nil].x;
          }
          self.onVerticalCollapse(blockId, !end, preferredX);
        } else {
          [self collapseToEndpoint:endpoint];
        }
        return nil;
      }
      if (event.modifierFlags & NSEventModifierFlagCommand) {
        NSString *key = event.charactersIgnoringModifiers.lowercaseString;
        if ([@[@"c", @"x", @"v"] containsObject:key]) { if (self.onAction) self.onAction(key); return nil; }
      }
      if (event.keyCode == 51 || event.keyCode == 117) { if (self.onAction) self.onAction(@"delete"); return nil; }
    }
  }
  return event;
}
- (void)dragTick {
  if (!_dragging || !_host.window) { [self stopDrag]; return; }
  if (!(NSEvent.pressedMouseButtons & 1)) { [self stopDrag]; if (_selecting) [self publish]; return; }
  NSPoint point = _host.window.mouseLocationOutsideOfEventStream;
  if (!NSEqualPoints(point, _pointer)) _moved = YES;
  _pointer = point;
  if (_moved) [self updateDrag];
}
- (void)updateDrag {
  if (!_anchorResolved) {
    // A click can mount the editable layout asynchronously. Keep the original
    // row-local point so scrolling cannot move the anchor to another line.
    LEMarkdownSelectionBlock *block = [self blockWithId:_anchor[@"blockId"]];
    if (block.input) {
      _anchor = endpoint(block, hitOffset(block, [block.view convertPoint:_anchorPoint toView:nil]));
      _anchorResolved = YES;
    }
  }
  NSClipView *clip = _scroll.contentView;
  NSPoint point = clip ? [clip convertPoint:_pointer fromView:nil] : _pointer;
  if (clip) {
    CGFloat outside = point.y < NSMinY(clip.bounds) ? point.y - NSMinY(clip.bounds) : point.y > NSMaxY(clip.bounds) ? point.y - NSMaxY(clip.bounds) : 0;
    if (outside) {
      NSRect bounds = clip.bounds;
      bounds.origin.y += copysign(MIN(32, MAX(2, fabs(outside) * 0.25)), outside);
      [clip scrollToPoint:[clip constrainBoundsRect:bounds].origin]; [_scroll reflectScrolledClipView:clip];
      point = [clip convertPoint:_pointer fromView:nil];
    }
    point.y = MIN(MAX(point.y, NSMinY(clip.bounds)), NSMaxY(clip.bounds) - 0.5);
    point = [clip convertPoint:point toView:nil];
  }
  LEMarkdownSelectionBlock *block = [self blockAtPoint:point];
  if (!block) return;
  if (!_selecting && [block.blockId isEqual:_anchor[@"blockId"]]) return;
  NSDictionary *previousAnchor = _anchor;
  NSDictionary *focus;
  if (_extendsByBlock) {
    _anchorResolved = YES;
    _dragOriginStart = [self currentEdge:_dragOriginStart];
    _dragOriginEnd = [self currentEdge:_dragOriginEnd];
    BOOL forward = block.index >= [_dragOriginStart[@"index"] integerValue];
    _anchor = forward ? _dragOriginStart : _dragOriginEnd;
    focus = blockEdge(block, forward);
  } else {
    focus = endpoint(block, hitOffset(block, point));
  }
  BOOL takesOver = !_selecting;
  _selecting = YES;
  if (takesOver) {
    NSString *originId = _anchor[@"blockId"];
    __weak LEMarkdownTextSelection *weakSelf = self;
    dispatch_block_t clearOriginSelection = ^{
      LEMarkdownTextSelection *self = weakSelf;
      if (!self || !self->_selecting || ![self->_anchor[@"blockId"] isEqual:originId]) return;
      LEMarkdownSelectionBlock *origin = [self blockWithId:originId];
      if (origin) [self clearNativeSelectionInBlocks:@[origin]];
    };
    clearOriginSelection();
    // AppKit can commit another range before its mouse tracking loop returns.
    [NSRunLoop.mainRunLoop performInModes:@[NSDefaultRunLoopMode] block:clearOriginSelection];
  }
  if (![_focus isEqual:focus] || ![_anchor isEqual:previousAnchor]) { _focus = focus; [self publish]; }
}
- (BOOL)moveVertically:(NSInteger)direction {
  NSArray<LEMarkdownSelectionBlock *> *blocks = [self currentBlocks];
  if (!_selecting && !_pendingDirection) {
    NSDictionary *previousAnchor = _anchor;
    _anchor = _focus = nil;
    for (LEMarkdownSelectionBlock *block in blocks) {
      NSUInteger base = 0;
      for (NSTextView *view in block.textViews) {
      if (_host.window.firstResponder != view) { base += view.string.length; continue; }
      NSRange range = view.selectedRange;
      NSUInteger anchor = direction > 0 ? range.location : NSMaxRange(range);
      NSUInteger focus = direction > 0 ? NSMaxRange(range) : range.location;
      if ([previousAnchor[@"blockId"] isEqual:block.blockId]) {
        NSUInteger previous = [previousAnchor[@"offset"] unsignedIntegerValue];
        if (previous == base + range.location || previous == base + NSMaxRange(range)) {
          anchor = previous - base;
          focus = anchor == range.location ? NSMaxRange(range) : range.location;
        }
      }
      _anchor = endpoint(block, base + anchor); _focus = endpoint(block, base + focus);
      [self observeScroll:block.view.enclosingScrollView];
      base += view.string.length;
      }
    }
    if (!_focus) return NO;
  }
  LEMarkdownSelectionBlock *current = [self blockWithId:_focus[@"blockId"]];
  if (!current || !current.textViews.count) return NO;
  NSUInteger offset = [_focus[@"offset"] unsignedIntegerValue];
  NSTextView *view = current.textViews.lastObject;
  for (NSTextView *candidate in current.textViews) {
    if (offset <= candidate.string.length || candidate == current.textViews.lastObject) { view = candidate; break; }
    offset -= candidate.string.length;
  }
  offset = MIN(offset, view.string.length);
  [view.layoutManager ensureLayoutForTextContainer:view.textContainer];
  NSRange glyphs = [view.layoutManager glyphRangeForCharacterRange:NSMakeRange(offset, 0) actualCharacterRange:nullptr];
  NSUInteger glyph = MIN(glyphs.location, MAX((NSInteger)view.layoutManager.numberOfGlyphs - 1, 0));
  NSRect line = view.layoutManager.numberOfGlyphs ? [view.layoutManager lineFragmentRectForGlyphAtIndex:glyph effectiveRange:nullptr] : NSMakeRect(0, 0, 1, view.font.pointSize * 1.4);
  NSPoint origin = textOrigin(view);
  NSPoint location = view.layoutManager.numberOfGlyphs ? [view.layoutManager locationForGlyphAtIndex:glyph] : NSZeroPoint;
  NSPoint windowPoint = [view convertPoint:NSMakePoint(NSMinX(line) + location.x + origin.x, NSMidY(line) + origin.y) toView:nil];
  if (isnan(_preferredWindowX)) _preferredWindowX = windowPoint.x;
  NSPoint targetLocal = NSMakePoint(0, NSMidY(line) + origin.y + direction * NSHeight(line));
  BOOL crosses = targetLocal.y < origin.y || targetLocal.y >= NSMaxY([view.layoutManager usedRectForTextContainer:view.textContainer]) + origin.y;
  if (!_selecting && !crosses) return NO;
  LEMarkdownSelectionBlock *target = current;
  if (crosses) {
    NSInteger segment = [current.textViews indexOfObject:view] + direction;
    if (segment >= 0 && segment < (NSInteger)current.textViews.count) {
      view = current.textViews[segment];
      targetLocal = NSMakePoint(0, direction < 0 ? NSMaxY([view.layoutManager usedRectForTextContainer:view.textContainer]) + textOrigin(view).y - 0.5 : textOrigin(view).y + 0.5);
      windowPoint = [view convertPoint:targetLocal toView:nil];
    } else {
      target = nil;
      for (LEMarkdownSelectionBlock *candidate in blocks) if (candidate.index == current.index + direction) target = candidate;
      if (!target) {
        NSString *neighbor = direction < 0 ? current.previousBlockId : current.nextBlockId;
        if (neighbor != nil && !neighbor.length) { _pendingDirection = 0; return YES; }
        if (current.index + direction >= 0 && self.onReveal) {
          _pendingDirection = direction; self.onReveal(current.index + direction, direction < 0);
        }
        return YES;
      }
      NSTextView *edge = direction < 0 ? target.textViews.lastObject : target.textViews.firstObject;
      [edge.layoutManager ensureLayoutForTextContainer:edge.textContainer];
      targetLocal = NSMakePoint(0, direction < 0 ? NSMaxY([edge.layoutManager usedRectForTextContainer:edge.textContainer]) + textOrigin(edge).y - 0.5 : textOrigin(edge).y + 0.5);
      windowPoint = [edge convertPoint:targetLocal toView:nil];
    }
  } else windowPoint = [view convertPoint:targetLocal toView:nil];
  windowPoint.x = _preferredWindowX;
  _selecting = YES; _focus = endpoint(target, hitOffset(target, windowPoint)); _pendingDirection = 0;
  [self publish];
  return YES;
}
- (NSUInteger)testHitOffset:(LEMarkdownSelectionBlock *)block windowPoint:(NSPoint)point {
  return hitOffset(block, point);
}
- (void)updateRowHighlightForView:(NSView *)view color:(NSColor *)color blank:(BOOL)blank {
  CALayer *layer = [_rowHighlights objectForKey:view];
  if (!color) {
    [layer removeFromSuperlayer];
    [_rowHighlights removeObjectForKey:view];
    return;
  }
  if (!layer) {
    layer = [CALayer layer];
    layer.zPosition = 1;
    [view.layer addSublayer:layer];
    [_rowHighlights setObject:layer forKey:view];
  }
  CGRect frame = view.bounds;
  if (blank) frame.size.width = MIN(frame.size.width, 6);
  [view.effectiveAppearance performAsCurrentDrawingAppearance:^{
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    layer.frame = frame;
    layer.autoresizingMask = blank ? kCALayerHeightSizable : kCALayerWidthSizable | kCALayerHeightSizable;
    layer.backgroundColor = [color colorWithAlphaComponent:0.25].CGColor;
    [CATransaction commit];
  }];
}
- (void)applyHighlight:(NSRange)range toView:(NSView *)view previous:(NSRange)previous color:(NSColor *)color {
  if (range.location == NSNotFound || previous.location == NSNotFound) {
    [self updateRowHighlightForView:view color:range.location == NSNotFound ? color : nil blank:range.length != 0];
    return;
  }
  NSTextView *textView = [view isKindOfClass:NSTextView.class] ? (NSTextView *)view : nil;
  id<LEDocumentSelectionDrawing> painter = (id)(textView ? textView.layoutManager : view);
  if ([painter respondsToSelector:@selector(setEnrmDocumentSelectionRange:)]) {
    [painter setEnrmDocumentSelectionRange:range];
    return;
  }
  previous = NSIntersectionRange(previous, NSMakeRange(0, textView.string.length));
  if (previous.length) [textView.layoutManager removeTemporaryAttribute:NSBackgroundColorAttributeName forCharacterRange:previous];
  if (range.length) [textView.layoutManager addTemporaryAttribute:NSBackgroundColorAttributeName value:color forCharacterRange:range];
}
- (void)updateHighlightRanges:(NSMapTable<NSView *, NSValue *> *)ranges {
  BOOL emphasized = _host.window.isKeyWindow;
  NSColor *color = emphasized ? NSColor.selectedTextBackgroundColor : NSColor.unemphasizedSelectedTextBackgroundColor;
  for (NSView *view in _highlightedRanges) {
    if (![ranges objectForKey:view]) {
      [self applyHighlight:NSMakeRange(0, 0) toView:view previous:[_highlightedRanges objectForKey:view].rangeValue color:color];
    }
  }
  for (NSView *view in ranges) {
    NSValue *range = [ranges objectForKey:view];
    NSValue *previous = [_highlightedRanges objectForKey:view];
    if (emphasized == _highlightEmphasized && [range isEqual:previous]) continue;
    [self applyHighlight:range.rangeValue toView:view previous:previous.rangeValue color:color];
  }
  _highlightedRanges = ranges;
  _highlightEmphasized = emphasized;
}
- (void)refreshAppearance {
  NSColor *color = _host.window.isKeyWindow ? NSColor.selectedTextBackgroundColor : NSColor.unemphasizedSelectedTextBackgroundColor;
  for (NSView *view in _highlightedRanges) {
    NSRange range = [_highlightedRanges objectForKey:view].rangeValue;
    if (range.location == NSNotFound) {
      [self updateRowHighlightForView:view color:color blank:range.length != 0];
    } else {
      view.needsDisplay = YES;
    }
  }
}
- (NSDictionary *)capturePassage {
  if (_paintsSelectAll || _dragging) return nil;
  LEMarkdownSelectionBlock *block = nil;
  NSRange range = NSMakeRange(NSNotFound, 0);
  if (_selecting) {
    if (![_anchor[@"blockId"] isEqual:_focus[@"blockId"]]) return nil;
    block = [self blockWithId:_anchor[@"blockId"]];
    NSUInteger a = [_anchor[@"offset"] unsignedIntegerValue], b = [_focus[@"offset"] unsignedIntegerValue];
    range = NSMakeRange(MIN(a, b), MAX(a, b) - MIN(a, b));
  } else {
    for (LEMarkdownSelectionBlock *candidate in [self currentBlocks]) {
      if (candidate.input) { block = candidate; break; }
    }
    range = block.textViews.firstObject.selectedRange;
  }
  if (block.textViews.count != 1) return nil;
  NSTextView *view = block.textViews.firstObject;
  if (view.hasMarkedText || !range.length ||
      range.location > view.string.length || range.length > view.string.length - range.location) return nil;
  return @{@"blockId": block.blockId, @"markdown": block.markdown, @"renderedText": view.string,
           @"start": @(range.location), @"end": @(NSMaxRange(range))};
}

- (BOOL)paintPassage:(NSDictionary *)passage jump:(BOOL)jump {
  for (CALayer *layer in _passageLayers) [layer removeFromSuperlayer];
  _passageLayers = nil;
  if (!passage) return YES;

  LEMarkdownSelectionBlock *block = [self blockWithId:passage[@"blockId"]];
  if (!block) return !jump;
  if (![block.markdown isEqualToString:passage[@"markdown"]] || block.textViews.count != 1) return NO;
  NSView *row = block.view;
  if (!row.layer) return !jump;
  NSScrollView *scroll = row.enclosingScrollView;
  if (scroll) [self observeScroll:scroll];
  NSTextView *view = block.textViews.firstObject;
  if (view.hasMarkedText) return NO;
  NSRange characters;
  NSString *sourceQuote = passage[@"sourceQuote"];
  if (sourceQuote) {
    if (!sourceQuote.length) return NO;
    characters = [view.string rangeOfString:sourceQuote options:NSLiteralSearch];
    if (characters.location == NSNotFound) return NO;
    NSUInteger next = characters.location + 1;
    if ([view.string rangeOfString:sourceQuote options:NSLiteralSearch
                            range:NSMakeRange(next, view.string.length - next)].location != NSNotFound) return NO;
    NSString *sourceFragment = fragment(block, characters);
    if (!sourceFragment || [sourceFragment rangeOfString:sourceQuote options:NSLiteralSearch].location == NSNotFound) return NO;
  } else {
    NSString *original = passage[@"renderedText"];
    NSUInteger start = [passage[@"start"] unsignedIntegerValue], end = [passage[@"end"] unsignedIntegerValue];
    if (start >= end || end > MIN(original.length, view.string.length)) return NO;
    if (![view.string isEqualToString:original]) {
      NSString *common = [original commonPrefixWithString:view.string options:NSLiteralSearch];
      NSCharacterSet *nonLineBreaks = NSCharacterSet.newlineCharacterSet.invertedSet;
      // Render and edit views can append a terminal newline without shifting text offsets.
      if (common.length < end ||
          [[original substringFromIndex:common.length] rangeOfCharacterFromSet:nonLineBreaks].location != NSNotFound ||
          [[view.string substringFromIndex:common.length] rangeOfCharacterFromSet:nonLineBreaks].location != NSNotFound) return NO;
    }
    characters = NSMakeRange(start, end - start);
  }

  NSLayoutManager *layout = view.layoutManager;
  NSTextContainer *container = view.textContainer;
  [layout ensureLayoutForTextContainer:container];
  NSRange glyphs = [layout glyphRangeForCharacterRange:characters actualCharacterRange:nil];
  NSMutableArray<NSValue *> *rects = [NSMutableArray new];
  NSPoint origin = textOrigin(view);
  [layout enumerateEnclosingRectsForGlyphRange:glyphs withinSelectedGlyphRange:NSMakeRange(NSNotFound, 0)
      inTextContainer:container usingBlock:^(NSRect rect, BOOL *stop) {
    [rects addObject:[NSValue valueWithRect:NSOffsetRect(rect, origin.x, origin.y)]];
  }];
  if (!rects.count) return NO;

  if (jump && !NSIntersectsRect(view.visibleRect, rects.firstObject.rectValue)) {
    [view scrollRectToVisible:rects.firstObject.rectValue];
  }
  NSRect visible = view.visibleRect;
  NSMutableArray<CALayer *> *layers = [NSMutableArray new];
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  for (NSValue *value in rects) {
    NSRect frame = NSIntersectionRect(visible, value.rectValue);
    if (NSIsEmptyRect(frame)) continue;
    frame = [row convertRect:frame fromView:view];
    if (row.isFlipped != row.layer.isGeometryFlipped)
      frame.origin.y = NSMinY(row.bounds) + NSMaxY(row.bounds) - NSMaxY(frame);
    CALayer *layer = [CALayer layer];
    layer.frame = frame;
    layer.zPosition = 1;
    layer.backgroundColor = [NSColor.systemOrangeColor colorWithAlphaComponent:0.25].CGColor;
    [row.layer addSublayer:layer];
    [layers addObject:layer];
  }
  [CATransaction commit];
  if (!layers.count) return !jump;
  _passageLayers = layers;
  return YES;
}

- (BOOL)showPassage:(NSDictionary *)passage jump:(BOOL)jump {
  _passage = nil;
  BOOL available = [self paintPassage:passage jump:jump];
  if (available || !jump) _passage = [passage copy];
  return available;
}

- (void)refresh {
  if (_passage && !_refreshingPassage) {
    _refreshingPassage = YES;
    [self paintPassage:_passage jump:NO];
    _refreshingPassage = NO;
  }
  if (_pendingDirection) {
    NSInteger targetIndex = [_focus[@"index"] integerValue] + _pendingDirection;
    for (LEMarkdownSelectionBlock *block in [self currentBlocks]) if (block.index == targetIndex) {
      [self moveVertically:_pendingDirection]; break;
    }
  }
  if (!_paintsSelectAll && (!_selecting || !_anchor || !_focus)) { [self updateHighlightRanges:nil]; return; }
  NSInteger a = [_anchor[@"index"] integerValue], b = [_focus[@"index"] integerValue];
  BOOL forward = a < b || (a == b && [_anchor[@"offset"] integerValue] <= [_focus[@"offset"] integerValue]);
  NSDictionary *start = forward ? _anchor : _focus, *end = forward ? _focus : _anchor;
  NSMapTable<NSView *, NSValue *> *ranges = [NSMapTable weakToStrongObjectsMapTable];
  for (LEMarkdownSelectionBlock *block in [self currentBlocks]) {
    if (!_paintsSelectAll && (block.index < MIN(a, b) || block.index > MAX(a, b))) continue;
    NSUInteger first = [block.blockId isEqual:start[@"blockId"]] ? [start[@"offset"] unsignedIntegerValue] : 0;
    BOOL endsHere = [block.blockId isEqual:end[@"blockId"]];
    NSUInteger last = endsHere && ![end[@"wholeBlockEnd"] boolValue]
        ? [end[@"offset"] unsignedIntegerValue] : wholeBlockLength(block);
    if (_paintsSelectAll && (last == 0 || (block.textViews.count && !hasTextToHighlight(block)))) {
      BOOL blank = block.markdown && [block.markdown stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].length == 0;
      // For row paint, the sentinel's length distinguishes a blank marker from non-text coverage.
      [ranges setObject:[NSValue valueWithRange:NSMakeRange(NSNotFound, blank ? 1 : 0)] forKey:block.view];
      continue;
    }
    if (!block.textViews.count && first == 0 && last > 0) {
      NSView *preview = codePreview(block.view);
      if ([preview respondsToSelector:@selector(setEnrmDocumentSelectionRange:)]) {
        [ranges setObject:[NSValue valueWithRange:NSMakeRange(0, last)] forKey:preview];
      }
    }
    NSUInteger base = 0;
    for (NSTextView *view in block.textViews) {
      NSRange range = NSIntersectionRange(NSMakeRange(first, last >= first ? last - first : 0), NSMakeRange(base, view.string.length));
      base += view.string.length;
      if (!range.length) continue;
      range.location -= base - view.string.length;
      [ranges setObject:[NSValue valueWithRange:range] forKey:view];
    }
  }
  [self updateHighlightRanges:ranges];
}
@end

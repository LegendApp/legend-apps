#import <AppKit/AppKit.h>
#import "../ios/LEMarkdownTextSelection.h"
#include <cassert>

@interface LEMarkdownTextSelection (Probe)
- (NSEvent *)handleEvent:(NSEvent *)event;
@end
@interface TestCanvas : NSView
@end
@implementation TestCanvas
- (BOOL)isFlipped { return YES; }
@end
static LEMarkdownSelectionBlock *row(NSView *host, NSInteger i, NSString *text) {
  NSTextView *view = [[NSTextView alloc] initWithFrame:NSMakeRect(10, 10 + i * 155, 220, 112)];
  view.font = [NSFont monospacedSystemFontOfSize:16 weight:NSFontWeightRegular];
  view.string = text;
  view.textContainerInset = NSZeroSize;
  view.textContainer.lineFragmentPadding = 0;
  [host addSubview:view];
  [view.layoutManager ensureLayoutForTextContainer:view.textContainer];
  LEMarkdownSelectionBlock *block = [LEMarkdownSelectionBlock new];
  block.blockId = [NSString stringWithFormat:@"b%ld", (long)i];
  block.index = i;
  block.view = view;
  block.input = view;
  block.markdown = text;
  block.type = @"paragraph";
  block.textViews = @[view];
  block.markdownForRange = ^NSString *(NSRange range) { return [text substringWithRange:range]; };
  return block;
}

static NSPoint at(LEMarkdownSelectionBlock *block, NSUInteger offset) {
  NSTextView *view = block.textViews[0];
  NSUInteger glyph = [view.layoutManager glyphIndexForCharacterAtIndex:offset];
  NSRect line = [view.layoutManager lineFragmentRectForGlyphAtIndex:glyph effectiveRange:NULL];
  NSPoint point = [view.layoutManager locationForGlyphAtIndex:glyph];
  return [view convertPoint:NSMakePoint(NSMinX(line) + point.x + 0.1, NSMidY(line)) toView:nil];
}

static NSEvent *event(NSWindow *window, NSEventType type, NSPoint point, NSInteger count) {
  return [NSEvent mouseEventWithType:type location:point modifierFlags:0 timestamp:NSProcessInfo.processInfo.systemUptime
                     windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:count pressure:1];
}

static void duringTracking(double delay, dispatch_block_t fn) {
  NSTimer *timer = [NSTimer timerWithTimeInterval:delay repeats:NO block:^(NSTimer *_) { fn(); }];
  [NSRunLoop.currentRunLoop addTimer:timer forMode:NSEventTrackingRunLoopMode];
}

static void testAppKitTrackingTakeover(BOOL superseded) {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 360, 340)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:YES];
  NSView *host = [[TestCanvas alloc] initWithFrame:window.contentView.bounds];
  window.contentView = host;
  LEMarkdownSelectionBlock *origin = row(host, 0, @"amber juniper willow cedar amber juniper willow cedar amber juniper willow cedar amber juniper willow cedar");
  LEMarkdownSelectionBlock *destination = row(host, 1, @"hazel iris juniper lilac");
  NSTextView *originText = origin.textViews.firstObject;
  NSPoint start = at(origin, 2), wrapped = at(origin, 48), outside = at(destination, 7);
  assert(fabs(wrapped.y - start.y) > 10);
  assert([window makeFirstResponder:originText]);

  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.testEventWindow = window;
  controller.blocks = ^NSArray *(BOOL includeNonText) { return @[origin, destination]; };
  __block NSDictionary *selection = nil;
  __block BOOL selectionIsDragging = NO;
  controller.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) {
    selection = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
    selectionIsDragging = dragging;
  };

  NSEvent *down = event(window, NSEventTypeLeftMouseDown, start, 2);
  [controller handleEvent:down];
  // Process-local events do not set the HID button bit. Sample the controller explicitly during Cocoa tracking.
  [[controller valueForKey:@"timer"] invalidate];
  duringTracking(0.08, ^{
    [NSApp postEvent:event(window, NSEventTypeLeftMouseDragged, wrapped, 2) atStart:NO];
  });
  duringTracking(0.18, ^{
    assert(originText.selectedRange.length > 0 && !controller.hasSelection);
    assert(![controller handleEvent:event(window, NSEventTypeLeftMouseDragged, outside, 2)]);
    assert(controller.hasSelection && originText.selectedRange.length == 0);
    assert(selectionIsDragging);
    [NSApp postEvent:event(window, NSEventTypeLeftMouseDragged, outside, 2) atStart:NO];
  });
  duringTracking(0.28, ^{
    NSEvent *release = event(window, NSEventTypeLeftMouseUp, outside, 2);
    assert([controller handleEvent:release] == release);
    assert(!selectionIsDragging);
    [NSApp postEvent:release atStart:NO];
  });
  [originText mouseDown:down];
  assert([selection[@"anchor"][@"blockId"] isEqual:origin.blockId]);
  assert([selection[@"anchor"][@"offset"] unsignedIntegerValue] == 0);
  assert([selection[@"focus"][@"blockId"] isEqual:destination.blockId]);
  assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == destination.markdown.length);
  NSUInteger releaseRevision = controller.revision;
  assert([controller canFocusSelectionForRevision:releaseRevision]);

  if (superseded) {
    [controller handleEvent:event(window, NSEventTypeLeftMouseDown, start, 1)];
    [[controller valueForKey:@"timer"] invalidate];
    [controller handleEvent:event(window, NSEventTypeLeftMouseUp, start, 1)];
    originText.selectedRange = NSMakeRange(3, 2);
  }
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.03]];
  if (superseded) {
    assert(NSEqualRanges(originText.selectedRange, NSMakeRange(3, 2)));
    assert(![controller canFocusSelectionForRevision:releaseRevision]);
  } else {
    assert(originText.selectedRange.length == 0);
    assert([controller canFocusSelectionForRevision:releaseRevision]);
  }
  [controller invalidate];
}

static void testClickBelowDocument() {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 360, 340)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:YES];
  NSView *host = [[TestCanvas alloc] initWithFrame:window.contentView.bounds];
  window.contentView = host;
  LEMarkdownSelectionBlock *last = row(host, 0, @"final words");
  last.bottomPadding = 20;
  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.testEventWindow = window;
  controller.blocks = ^NSArray *(BOOL includeNonText) { return @[last]; };
  __block NSInteger collapses = 0;
  controller.onCollapse = ^(NSString *blockId, NSPoint point, NSValue *selection) {
    assert([blockId isEqual:last.blockId]);
    assert(selection.rangeValue.location >= last.markdown.length && !selection.rangeValue.length);
    collapses++;
  };
  NSEvent *(^click)(CGFloat) = ^(CGFloat y) {
    return event(window, NSEventTypeLeftMouseDown, [host convertPoint:NSMakePoint(16, y) toView:nil], 1);
  };
  last.nextBlockId = @"offscreen";
  assert([controller handleEvent:click(200)] != nil);
  last.nextBlockId = nil;
  assert([controller handleEvent:click(110)] == nil);
  assert([controller handleEvent:click(200)] == nil);
  NSView *overlay = [[NSView alloc] initWithFrame:NSMakeRect(0, 180, 80, 50)];
  [host addSubview:overlay];
  assert([controller handleEvent:click(200)] != nil);
  assert(collapses == 2);
  [controller invalidate];
}

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];
    testClickBelowDocument();
    testAppKitTrackingTakeover(NO);
    testAppKitTrackingTakeover(YES);
  }
}

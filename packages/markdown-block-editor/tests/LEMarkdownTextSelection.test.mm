#import "../ios/LEMarkdownTextSelection.h"
#import <QuartzCore/QuartzCore.h>
#include <cassert>
#include <iostream>

@interface LEMarkdownTextSelection (Tests)
- (NSEvent *)handleEvent:(NSEvent *)event;
- (BOOL)moveVertically:(NSInteger)direction;
@end
@interface TestMarkdownCanvas : NSView
@end
@implementation TestMarkdownCanvas
- (BOOL)isFlipped { return YES; }
@end
@interface TestMarkdownCodePreview : TestMarkdownCanvas
@property (nonatomic, copy) NSAttributedString *attributedCode;
@property (nonatomic) NSPoint textOrigin;
@property (nonatomic) NSRange enrmDocumentSelectionRange;
@end
@implementation TestMarkdownCodePreview
@end

@interface TestMarkdownWindow : NSWindow
@property (nonatomic) BOOL selectionTestKey;
@end
@implementation TestMarkdownWindow
- (BOOL)isKeyWindow { return self.selectionTestKey; }
@end

static LEMarkdownSelectionBlock *makeBlock(NSView *host, NSInteger index, NSString *text, CGFloat y) {
  NSTextView *view = [[NSTextView alloc] initWithFrame:NSMakeRect(10, y, 220, 60)];
  view.font = [NSFont monospacedSystemFontOfSize:16 weight:NSFontWeightRegular];
  view.string = text;
  view.textContainerInset = NSMakeSize(0, 0);
  view.textContainer.lineFragmentPadding = 0;
  [host addSubview:view];
  [view.layoutManager ensureLayoutForTextContainer:view.textContainer];
  LEMarkdownSelectionBlock *block = [LEMarkdownSelectionBlock new];
  block.blockId = [NSString stringWithFormat:@"b%ld", index]; block.index = index;
  block.view = view; block.textViews = @[view]; block.markdown = text; block.type = @"paragraph";
  // Geometry tests use literal text; production supplies rich-text serialization.
  block.markdownForRange = ^NSString *(NSRange range) { return [view.string substringWithRange:range]; };
  return block;
}
static NSPoint pointAt(LEMarkdownSelectionBlock *block, NSUInteger offset) {
  NSTextView *view = block.textViews.firstObject;
  NSUInteger glyph = [view.layoutManager glyphIndexForCharacterAtIndex:offset];
  NSRect line = [view.layoutManager lineFragmentRectForGlyphAtIndex:glyph effectiveRange:nullptr];
  NSPoint point = [view.layoutManager locationForGlyphAtIndex:glyph];
  point.x += NSMinX(line) + view.textContainerOrigin.x + 0.1;
  point.y = NSMidY(line) + view.textContainerOrigin.y;
  return [view convertPoint:point toView:nil];
}
static NSEvent *mouse(NSWindow *window, NSEventType type, NSPoint point, NSInteger clickCount = 1, NSEventModifierFlags modifiers = 0) {
  return [NSEvent mouseEventWithType:type location:point modifierFlags:modifiers timestamp:0 windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:clickCount pressure:1];
}
static void testShiftClickSelection() {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 360)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  NSView *host = [[TestMarkdownCanvas alloc] initWithFrame:window.contentView.bounds];
  window.contentView = host;
  LEMarkdownSelectionBlock *above = makeBlock(host, 0, @"first words", 10);
  LEMarkdownSelectionBlock *origin = makeBlock(host, 1, @"anchor words", 100);
  LEMarkdownSelectionBlock *below = makeBlock(host, 2, @"last words", 190);
  NSTextView *editor = origin.textViews.firstObject;
  assert([window makeFirstResponder:editor]);
  editor.selectedRange = NSMakeRange(6, 0);

  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.testEventWindow = window;
  controller.blocks = ^NSArray *(BOOL includeNonText) { return @[above, origin, below]; };
  __block NSDictionary *selection = nil;
  controller.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) {
    assert(!dragging);
    selection = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
  };

  NSEvent *(^shiftDown)(LEMarkdownSelectionBlock *, NSUInteger) = ^NSEvent *(LEMarkdownSelectionBlock *block, NSUInteger offset) {
    return mouse(window, NSEventTypeLeftMouseDown, pointAt(block, offset), 1, NSEventModifierFlagShift);
  };
  NSEvent *sameRow = shiftDown(origin, 2);
  assert([controller handleEvent:sameRow] == sameRow && !selection);
  editor.selectedRange = NSMakeRange(2, 4);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, sameRow.locationInWindow)];

  void (^extend)(LEMarkdownSelectionBlock *, NSUInteger) = ^(LEMarkdownSelectionBlock *block, NSUInteger offset) {
    NSEvent *down = shiftDown(block, offset);
    assert([controller handleEvent:down] == nil);
    NSEvent *release = mouse(window, NSEventTypeLeftMouseUp, down.locationInWindow);
    assert([controller handleEvent:release] == release);
    assert([selection[@"anchor"][@"blockId"] isEqual:origin.blockId]);
    assert([selection[@"anchor"][@"offset"] unsignedIntegerValue] == 6);
    assert([selection[@"focus"][@"blockId"] isEqual:block.blockId]);
    assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == offset);
    assert([controller canFocusSelectionForRevision:controller.revision]);
  };
  extend(below, 5);
  extend(above, 2);
  extend(origin, 3);
  assert([selection[@"sameBlockMarkdown"] isEqual:@"hor"]);
  assert([controller handleEvent:shiftDown(origin, 6)] == nil);
  assert(!selection && !controller.hasSelection);
  [controller invalidate];
}
static void testRichDrag() {
  TestMarkdownWindow *window = [[TestMarkdownWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 360)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  window.selectionTestKey = YES;
  TestMarkdownCanvas *host = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 360)];
  window.contentView = host;
  LEMarkdownSelectionBlock *rich = makeBlock(host, 0, @"alpha code words omega", 10);
  rich.markdown = @"alpha `code words` omega";
  NSString *richMarkdown = rich.markdown;
  rich.markdownForRange = ^NSString *(NSRange range) { return richMarkdown; };
  LEMarkdownSelectionBlock *tail = makeBlock(host, 2, @"tail words remain", 220);
  NSString *body = @"let café = '🌍';";
  NSString *markdown = [NSString stringWithFormat:@"```js\n%@\n```", body];
  TestMarkdownCodePreview *preview = [[TestMarkdownCodePreview alloc] initWithFrame:NSMakeRect(10, 100, 220, 60)];
  preview.attributedCode = [[NSAttributedString alloc] initWithString:body];
  LEMarkdownSelectionBlock *code = [LEMarkdownSelectionBlock new];
  code.blockId = @"b1"; code.type = @"codeBlock"; code.index = 1; code.markdown = markdown;
  code.view = preview; code.textViews = @[];
  LEMarkdownSelectionBlock *input = makeBlock(host, 1, markdown, 100);
  input.type = @"codeBlock";
  input.input = input.textViews.firstObject;
  [input.view removeFromSuperview];
  [host addSubview:preview];
  __block NSArray *blocks = @[rich, code, tail];
  __block NSDictionary *selection = nil;
  __block BOOL dragging = NO;
  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.testEventWindow = window;
  controller.blocks = ^NSArray *(BOOL includeNonText) { return blocks; };
  controller.onChange = ^(NSString *json, BOOL active, NSUInteger clearedSelectAllVersion) {
    selection = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
    dragging = active;
  };

  NSPoint start = [preview convertPoint:NSMakePoint(32, 18) toView:nil];
  NSPoint upper = pointAt(rich, 4), lower = pointAt(tail, 4);
  void (^begin)(void) = ^{
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, start)];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, start)];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, start, 2)];
  };
  void (^reverse)(NSUInteger) = ^(NSUInteger end) {
    assert([selection[@"anchor"][@"blockId"] isEqual:code.blockId]);
    assert([selection[@"anchor"][@"offset"] unsignedIntegerValue] == end);
    assert([selection[@"anchor"][@"beforeMarkdown"] isEqual:markdown]);
    assert([selection[@"anchor"][@"afterMarkdown"] isEqual:@""]);
    assert([selection[@"focus"][@"blockId"] isEqual:rich.blockId]);
    assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == 0);
    assert([selection[@"focus"][@"afterMarkdown"] isEqual:richMarkdown]);
  };

  begin();
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, upper, 2)];
  assert(dragging);
  reverse(body.length);
  assert(NSEqualRanges(preview.enrmDocumentSelectionRange, NSMakeRange(0, body.length)));
  blocks = @[rich, tail];
  [preview removeFromSuperview];
  [controller refresh];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, upper, 2)];
  reverse(body.length);
  assert(preview.enrmDocumentSelectionRange.length == 0);
  [host addSubview:input.view];
  blocks = @[rich, input, tail];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, upper, 2)];
  assert(!dragging);
  reverse(markdown.length);

  [input.view removeFromSuperview];
  [host addSubview:preview];
  blocks = @[rich, code, tail];
  begin();
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, upper, 2)];
  [preview removeFromSuperview];
  [host addSubview:input.view];
  blocks = @[rich, input, tail];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, upper, 2)];
  reverse(markdown.length);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, start, 2)];
  assert(dragging && [selection[@"sameBlockMarkdown"] isEqual:markdown]);
  assert([selection[@"anchor"][@"blockId"] isEqual:code.blockId]);
  assert([selection[@"anchor"][@"offset"] unsignedIntegerValue] == 0);
  assert([selection[@"focus"][@"blockId"] isEqual:code.blockId]);
  assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == markdown.length);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, lower, 2)];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, lower, 2)];
  assert(!dragging && [selection[@"anchor"][@"afterMarkdown"] isEqual:markdown]);
  assert([selection[@"focus"][@"blockId"] isEqual:tail.blockId]);
  assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == tail.markdown.length);

  NSLayoutManager *layout = input.textViews.firstObject.layoutManager;
  auto highlight = ^NSColor *{
    return [layout temporaryAttribute:NSBackgroundColorAttributeName atCharacterIndex:0 effectiveRange:NULL];
  };
  NSDictionary *released = selection;
  NSUInteger releaseRevision = controller.revision;
  assert([controller canFocusSelectionForRevision:releaseRevision]);
  assert([highlight() isEqual:NSColor.selectedTextBackgroundColor]);
  window.selectionTestKey = NO;
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidResignKeyNotification object:window];
  assert([highlight() isEqual:NSColor.unemphasizedSelectedTextBackgroundColor] && [selection isEqual:released]);
  assert([controller canFocusSelectionForRevision:releaseRevision]);
  window.selectionTestKey = YES;
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidBecomeKeyNotification object:window];
  for (NSAppearanceName name in @[NSAppearanceNameAqua, NSAppearanceNameDarkAqua]) {
    window.appearance = [NSAppearance appearanceNamed:name];
    [window.appearance performAsCurrentDrawingAppearance:^{
      assert([[highlight() colorUsingColorSpace:NSColorSpace.sRGBColorSpace]
          isEqual:[NSColor.selectedTextBackgroundColor colorUsingColorSpace:NSColorSpace.sRGBColorSpace]]);
      assert([selection isEqual:released]);
    }];
  }
  [controller invalidate];
}


static void testPaneSelectionHandoff() {
  TestMarkdownWindow *window = [[TestMarkdownWindow alloc] initWithContentRect:NSMakeRect(0, 0, 600, 300)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  window.selectionTestKey = YES;
  TestMarkdownCanvas *root = [[TestMarkdownCanvas alloc] initWithFrame:window.contentView.bounds];
  window.contentView = root;
  TestMarkdownCanvas *left = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 300, 300)];
  TestMarkdownCanvas *right = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(300, 0, 300, 300)];
  [root addSubview:left];
  [root addSubview:right];
  LEMarkdownSelectionBlock *a = makeBlock(left, 0, @"left origin", 10);
  LEMarkdownSelectionBlock *b = makeBlock(left, 1, @"left destination", 100);
  LEMarkdownSelectionBlock *c = makeBlock(right, 0, @"right origin", 10);
  LEMarkdownSelectionBlock *d = makeBlock(right, 1, @"right destination", 100);
  LEMarkdownTextSelection *leftSelection = [[LEMarkdownTextSelection alloc] initWithHost:left];
  LEMarkdownTextSelection *rightSelection = [[LEMarkdownTextSelection alloc] initWithHost:right];
  leftSelection.testEventWindow = rightSelection.testEventWindow = window;
  leftSelection.blocks = ^NSArray *(BOOL includeNonText) { return @[a, b]; };
  rightSelection.blocks = ^NSArray *(BOOL includeNonText) { return @[c, d]; };
  __block NSString *leftJSON = @"";
  __block NSUInteger leftClearedSelectAllVersion = 0;
  __block NSString *rightJSON = @"";
  leftSelection.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) {
    leftJSON = json;
    leftClearedSelectAllVersion = clearedSelectAllVersion;
  };
  rightSelection.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) { rightJSON = json; };
  auto drag = ^(LEMarkdownTextSelection *controller, LEMarkdownSelectionBlock *from, LEMarkdownSelectionBlock *to) {
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, pointAt(from, 2))];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, pointAt(to, 4))];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, pointAt(to, 4))];
  };

  drag(leftSelection, a, b);
  NSString *leftRange = leftJSON;
  NSUInteger oldRevision = leftSelection.revision;
  assert(leftSelection.hasSelection && leftRange.length > 0);
  assert([leftSelection canFocusSelectionForRevision:oldRevision]);
  NSTextView *destination = c.textViews.firstObject;
  [window makeFirstResponder:destination];
  NSPoint start = pointAt(c, 2), end = pointAt(c, 5);
  NSEvent *down = mouse(window, NSEventTypeLeftMouseDown, start);
  NSEvent *move = mouse(window, NSEventTypeLeftMouseDragged, end);
  NSEvent *up = mouse(window, NSEventTypeLeftMouseUp, end);
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 150 * NSEC_PER_MSEC), dispatch_get_global_queue(QOS_CLASS_DEFAULT, 0), ^{
    [NSApp postEvent:move atStart:NO];
  });
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 300 * NSEC_PER_MSEC), dispatch_get_global_queue(QOS_CLASS_DEFAULT, 0), ^{
    [NSApp postEvent:up atStart:NO];
  });
  assert([rightSelection handleEvent:down] == down);
  [destination mouseDown:down];
  assert(NSEqualRanges(destination.selectedRange, NSMakeRange(2, 3)));
  assert(window.firstResponder == destination);
  assert(!leftSelection.hasSelection && !leftJSON.length);
  assert(![leftSelection canFocusSelectionForRevision:oldRevision]);
  drag(leftSelection, a, b);
  leftRange = leftJSON;
  oldRevision = leftSelection.revision;
  [rightSelection handleEvent:mouse(window, NSEventTypeLeftMouseDown, pointAt(c, 2))];
  [rightSelection handleEvent:mouse(window, NSEventTypeLeftMouseUp, pointAt(c, 2))];
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidResignKeyNotification object:window];
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidBecomeKeyNotification object:window];
  destination.selectedRange = NSMakeRange(1, 2);
  assert(leftSelection.hasSelection && [leftJSON isEqual:leftRange]);
  destination.selectedRange = NSMakeRange(2, 0);
  NSEvent *shiftRight = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint
      modifierFlags:NSEventModifierFlagShift timestamp:0 windowNumber:window.windowNumber
      context:nil characters:@"\uf703" charactersIgnoringModifiers:@"\uf703" isARepeat:NO keyCode:124];
  assert([rightSelection handleEvent:shiftRight] == shiftRight);
  [destination keyDown:shiftRight];
  assert(NSEqualRanges(destination.selectedRange, NSMakeRange(2, 1)));
  assert(!leftSelection.hasSelection && !leftJSON.length);
  NSUInteger peerClearRevision = leftSelection.revision;
  [leftSelection applySelectionJSON:leftRange revision:oldRevision];
  assert(!leftSelection.hasSelection);
  assert(![leftSelection canFocusSelectionForRevision:oldRevision]);
  assert(window.firstResponder == destination);
  [destination insertText:@"X" replacementRange:destination.selectedRange];
  assert([destination.string isEqual:@"riXht origin"]);

  drag(leftSelection, b, a);
  NSString *newLeftRange = leftJSON;
  assert(leftSelection.hasSelection && ![newLeftRange isEqual:leftRange]);
  NSUInteger newRevision = leftSelection.revision;
  assert([leftSelection canFocusSelectionForRevision:newRevision]);
  assert(![leftSelection canFocusSelectionForRevision:oldRevision]);
  [leftSelection applySelectionJSON:leftRange revision:oldRevision];
  NSDictionary *expected = [NSJSONSerialization JSONObjectWithData:[newLeftRange dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  BOOL restoredOldRange = ![[leftSelection valueForKey:@"anchor"] isEqual:expected[@"anchor"]];
  [leftSelection applySelectionJSON:@"" revision:peerClearRevision];
  assert(!restoredOldRange && leftSelection.hasSelection);
  [leftSelection applySelectionJSON:@"" revision:newRevision];
  assert(!leftSelection.hasSelection);
  assert(![leftSelection canFocusSelectionForRevision:newRevision]);

  destination.selectedRange = NSMakeRange(3, 2);
  drag(leftSelection, a, b);
  assert(leftSelection.hasSelection && leftJSON.length > 0);
  assert(NSEqualRanges(destination.selectedRange, NSMakeRange(3, 0)));
  drag(rightSelection, c, d);
  assert(rightSelection.hasSelection && rightJSON.length > 0);
  assert(!leftSelection.hasSelection && !leftJSON.length);

  [window makeFirstResponder:destination];
  [destination setMarkedText:@"仮名" selectedRange:NSMakeRange(0, 1) replacementRange:NSMakeRange(1, 0)];
  assert(destination.hasMarkedText && destination.selectedRange.length == 1);
  NSRange marked = destination.markedRange;
  NSRange selected = destination.selectedRange;
  drag(leftSelection, a, b);
  assert(!rightSelection.hasSelection && !rightJSON.length);
  assert(destination.hasMarkedText && NSEqualRanges(destination.markedRange, marked));
  assert(NSEqualRanges(destination.selectedRange, selected) && window.firstResponder == destination);
  [destination unmarkText];

  [leftSelection applySelectAllVersion:1 replacingVersion:0];
  assert(leftSelection.selectAllVersion == 1 && !leftSelection.hasSelection);
  [window makeFirstResponder:destination];
  assert(leftSelection.selectAllVersion == 1);
  drag(rightSelection, c, d);
  assert(rightSelection.hasSelection);
  assert(leftSelection.selectAllVersion == 0 && leftClearedSelectAllVersion == 1);
  [leftSelection applySelectAllVersion:1 replacingVersion:0];
  assert(leftSelection.selectAllVersion == 0 && rightSelection.hasSelection);
  [leftSelection applySelectAllVersion:2 replacingVersion:1];
  assert(leftSelection.selectAllVersion == 2 && !rightSelection.hasSelection);
  [leftSelection applySelectAllVersion:0 replacingVersion:1];
  assert(leftSelection.selectAllVersion == 2);
  [leftSelection applySelectAllVersion:0 replacingVersion:2];
  assert(leftSelection.selectAllVersion == 0);

  [leftSelection invalidate];
  [rightSelection invalidate];
}

static void testSelectAllPaint() {
  TestMarkdownWindow *window = [[TestMarkdownWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 360)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  window.selectionTestKey = YES;
  TestMarkdownCanvas *host = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 360)];
  window.contentView = host;
  LEMarkdownSelectionBlock *middle = makeBlock(host, 81, @"first mounted text", 10);
  LEMarkdownSelectionBlock *later = makeBlock(host, 130, @"later mounted text", 230);
  [later.view removeFromSuperview];
  TestMarkdownCodePreview *preview = [[TestMarkdownCodePreview alloc] initWithFrame:NSMakeRect(10, 90, 220, 60)];
  preview.attributedCode = [[NSAttributedString alloc] initWithString:@"const sample = 1;"];
  LEMarkdownSelectionBlock *code = [LEMarkdownSelectionBlock new];
  code.blockId = @"code"; code.type = @"codeBlock"; code.index = 82; code.view = preview; code.textViews = @[];
  [host addSubview:preview];
  NSView *nonTextView = [[NSView alloc] initWithFrame:NSMakeRect(10, 160, 220, 50)];
  nonTextView.wantsLayer = YES;
  NSTextView *attachmentView = [[NSTextView alloc] initWithFrame:NSMakeRect(0, 0, 220, 50)];
  [attachmentView.textStorage setAttributedString:[NSAttributedString attributedStringWithAttachment:[NSTextAttachment new]]];
  [nonTextView addSubview:attachmentView];
  LEMarkdownSelectionBlock *nonText = [LEMarkdownSelectionBlock new];
  nonText.blockId = @"image"; nonText.type = @"paragraph"; nonText.index = 83; nonText.view = nonTextView; nonText.textViews = @[];
  nonText.markdown = @"![Synthetic](./synthetic.png)";
  nonText.markdownForRange = ^NSString *(NSRange range) {
    return range.length ? @"![Synthetic](./synthetic.png)" : @"";
  };
  [host addSubview:nonTextView];
  NSUInteger attachmentLayers = nonTextView.layer.sublayers.count;
  LEMarkdownSelectionBlock *blank = makeBlock(host, 84, @"", 210);
  LEMarkdownSelectionBlock *whitespace = makeBlock(host, 85, @"   ", 270);
  blank.view.wantsLayer = YES;
  whitespace.view.wantsLayer = YES;
  __block NSArray *mounted = @[middle, code, nonText, blank, whitespace];
  NSMutableArray<NSString *> *events = [NSMutableArray new];
  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.testEventWindow = window;
  controller.blocks = ^NSArray *(BOOL includeNonText) {
    return includeNonText ? mounted : [mounted filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(LEMarkdownSelectionBlock *block, NSDictionary *bindings) {
      return block != nonText;
    }]];
  };
  controller.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) { [events addObject:json]; };
  NSColor *(^highlight)(LEMarkdownSelectionBlock *) = ^NSColor *(LEMarkdownSelectionBlock *block) {
    NSTextView *text = block.textViews.firstObject;
    return [text.layoutManager temporaryAttribute:NSBackgroundColorAttributeName atCharacterIndex:text.string.length - 1 effectiveRange:NULL];
  };
  [controller applySelectAllVersion:1 replacingVersion:0];
  assert(!controller.hasSelection && events.count == 0);
  assert([highlight(middle) isEqual:NSColor.selectedTextBackgroundColor]);
  assert(NSEqualRanges(preview.enrmDocumentSelectionRange, NSMakeRange(0, preview.attributedCode.length)));
  assert(nonTextView.layer.sublayers.count == attachmentLayers + 1 && nonTextView.layer.sublayers.lastObject.backgroundColor);
  assert(nonTextView.layer.sublayers.lastObject.zPosition > attachmentView.layer.zPosition);
  for (LEMarkdownSelectionBlock *empty in @[blank, whitespace]) {
    CALayer *marker = empty.view.layer.sublayers.lastObject;
    assert(marker.backgroundColor && CGRectGetWidth(marker.frame) == 6);
    assert(CGRectGetMinX(marker.frame) == CGRectGetMinX(empty.view.bounds));
  }
  [window makeFirstResponder:middle.textViews.firstObject];
  NSEvent *shiftUp = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint
      modifierFlags:NSEventModifierFlagShift timestamp:0 windowNumber:window.windowNumber context:nil
      characters:@"\uF700" charactersIgnoringModifiers:@"\uF700" isARepeat:NO keyCode:126];
  assert([controller handleEvent:shiftUp] == shiftUp && events.count == 0);
  window.selectionTestKey = NO;
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidResignKeyNotification object:window];
  assert([highlight(middle) isEqual:NSColor.unemphasizedSelectedTextBackgroundColor] && events.count == 0);
  window.selectionTestKey = YES;
  [NSNotificationCenter.defaultCenter postNotificationName:NSWindowDidBecomeKeyNotification object:window];

  [middle.view removeFromSuperview];
  [host addSubview:later.view];
  mounted = @[code, nonText, later];
  nonText.textViews = @[attachmentView];
  [controller refresh];
  assert(!highlight(middle) && [highlight(later) isEqual:NSColor.selectedTextBackgroundColor]);
  assert(nonTextView.layer.sublayers.count == attachmentLayers + 1 && !highlight(nonText));
  NSPoint imagePoint = [nonTextView convertPoint:NSMakePoint(5, 5) toView:nil];
  NSEvent *clear = mouse(window, NSEventTypeLeftMouseDown, imagePoint);
  assert([controller handleEvent:clear] == clear);
  assert(events.count == 1 && !events.lastObject.length);
  assert(!highlight(later) && !preview.enrmDocumentSelectionRange.length && nonTextView.layer.sublayers.count == attachmentLayers);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, imagePoint)];
  [controller applySelectAllVersion:1 replacingVersion:0];
  assert(!highlight(later) && !controller.hasSelection);
  [controller applySelectAllVersion:2 replacingVersion:0];
  assert(highlight(later) && !controller.hasSelection);
  [host addSubview:middle.view];
  mounted = @[middle, later];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, pointAt(middle, 3))];
  assert(events.count == 2 && !events.lastObject.length && !highlight(later));
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, pointAt(later, 5))];
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, pointAt(later, 5))];
  NSDictionary *selection = [NSJSONSerialization JSONObjectWithData:[events.lastObject dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  assert(controller.hasSelection && [selection[@"anchor"][@"offset"] unsignedIntegerValue] == 3);
  assert([selection[@"focus"][@"offset"] unsignedIntegerValue] == 5);
  [controller invalidate];
}

static void testMouseSelectionTakeover() {
  TestMarkdownWindow *window = [[TestMarkdownWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 360)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  window.selectionTestKey = YES;
  TestMarkdownCanvas *host = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 360)];
  window.contentView = host;
  LEMarkdownSelectionBlock *origin = makeBlock(host, 4, @"alpha amber birch cedar elm fir granite juniper maple olive", 10);
  LEMarkdownSelectionBlock *target = makeBlock(host, 5, @"target cedar fern", 180);
  NSTextView *originText = origin.textViews.firstObject;
  [window makeFirstResponder:originText];
  __block NSArray *mounted = @[origin, target];
  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.blocks = ^NSArray *(BOOL includeNonText) { return mounted; };
  controller.testEventWindow = window;
  __block NSRange nativeRangeAtPublish = NSMakeRange(0, 0);
  __block NSDictionary *range = nil;
  controller.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) {
    nativeRangeAtPublish = originText.selectedRange;
    range = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
  };

  NSPoint start = pointAt(origin, 2), wrapped = pointAt(origin, 30), end = pointAt(target, 5);
  assert(fabs(start.y - wrapped.y) > 5);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, start)];
  originText.selectedRange = NSMakeRange(2, 28);
  NSEvent *within = mouse(window, NSEventTypeLeftMouseDragged, wrapped);
  assert([controller handleEvent:within] == within && !controller.hasSelection && !range);
  assert(NSEqualRanges(originText.selectedRange, NSMakeRange(2, 28)));
  assert(![controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, end)]);
  assert(controller.hasSelection && range);
  assert(nativeRangeAtPublish.length == 0);
  assert([range[@"anchor"][@"blockId"] isEqual:origin.blockId]);
  assert([range[@"anchor"][@"offset"] unsignedIntegerValue] == 2);
  assert([range[@"focus"][@"blockId"] isEqual:target.blockId]);
  assert([range[@"focus"][@"offset"] unsignedIntegerValue] == 5);
  [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, end)];
  assert(nativeRangeAtPublish.length == 0);

  NSColor *(^paint)(NSUInteger) = ^NSColor *(NSUInteger offset) {
    return [originText.layoutManager temporaryAttribute:NSBackgroundColorAttributeName atCharacterIndex:offset effectiveRange:NULL];
  };
  assert(!paint(0) && paint(2));
  mounted = @[target];
  [controller refresh];
  assert(!paint(2));
  origin.blockId = @"recycled"; origin.index = 70;
  mounted = @[origin, target];
  [controller refresh];
  assert(!paint(2));
  origin.blockId = @"b4"; origin.index = 4;
  [controller refresh];
  assert(!paint(0) && paint(2));
  [controller invalidate];
}

static void testPassagePreviewRefresh() {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 120)
      styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  NSScrollView *scroll = [[NSScrollView alloc] initWithFrame:window.contentView.bounds];
  [window.contentView addSubview:scroll];
  TestMarkdownCanvas *host = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 380)];
  scroll.documentView = host;
  NSTextView *link = [[NSTextView alloc] initWithFrame:NSMakeRect(260, 25, 100, 40)];
  [window.contentView addSubview:link positioned:NSWindowAbove relativeTo:scroll];
  assert([window makeFirstResponder:link]);
  __block NSArray<LEMarkdownSelectionBlock *> *mounted = @[];
  LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
  controller.blocks = ^NSArray *(BOOL includeNonText) { return mounted; };

  NSString *markdown = @"Left needle with enough text to wrap in the row.";
  NSDictionary *passage = @{@"blockId": @"b0", @"markdown": markdown, @"sourceQuote": @"needle"};
  assert([controller showPassage:passage jump:NO]);
  assert(NSEqualPoints(scroll.contentView.bounds.origin, NSZeroPoint));

  LEMarkdownSelectionBlock *block = makeBlock(host, 0, markdown, 10);
  NSTextView *text = block.textViews.firstObject;
  text.wantsLayer = YES;
  text.selectedRange = NSMakeRange(2, 0);
  NSUInteger baseLayers = text.layer.sublayers.count;
  mounted = @[block];
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers + 1);
  CGRect quote = text.layer.sublayers.lastObject.frame;
  CGFloat left = [text convertPoint:pointAt(block, 0) fromView:nil].x;
  CGFloat needle = [text convertPoint:pointAt(block, 7) fromView:nil].x;
  assert(left < CGRectGetMinX(quote) && needle > CGRectGetMinX(quote) && needle < CGRectGetMaxX(quote));

  [scroll.contentView scrollToPoint:NSMakePoint(0, 45)];
  assert(!NSIsEmptyRect(text.visibleRect) && text.layer.sublayers.count == baseLayers);
  [scroll.contentView scrollToPoint:NSZeroPoint];
  assert(text.layer.sublayers.count == baseLayers + 1);
  assert(CGRectEqualToRect(text.layer.sublayers.lastObject.frame, quote));

  [text removeFromSuperview];
  mounted = @[];
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers);
  [host addSubview:text];
  mounted = @[block];
  block.blockId = @"recycled";
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers);
  block.blockId = @"b0";
  block.markdown = @"Changed source with the same needle.";
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers);
  block.markdown = markdown;
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers + 1);

  [controller showPassage:nil jump:NO];
  [controller refresh];
  assert(text.layer.sublayers.count == baseLayers);
  assert(NSEqualRanges(text.selectedRange, NSMakeRange(2, 0)) && window.firstResponder == link);
  [controller invalidate];
}

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];
    testShiftClickSelection();
    testSelectAllPaint();
    testPassagePreviewRefresh();
    testMouseSelectionTakeover();
    testRichDrag();
    testPaneSelectionHandoff();
    NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(100, 100, 400, 400) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    TestMarkdownCanvas *host = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 400)];
    window.contentView = host;
    [window makeKeyAndOrderFront:nil];
    [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    LEMarkdownSelectionBlock *a = makeBlock(host, 0, @"first paragraph", 10);
    LEMarkdownSelectionBlock *b = makeBlock(host, 1, @"second paragraph that wraps onto another visual line", 90);
    __block NSArray *blocks = @[a, b];
    __block NSDictionary *selection = nil;
    __block BOOL dragging = NO;
    LEMarkdownTextSelection *controller = [[LEMarkdownTextSelection alloc] initWithHost:host];
    controller.testEventWindow = window;
    controller.blocks = ^NSArray *(BOOL includeNonText) { return blocks; };
    controller.onChange = ^(NSString *json, BOOL activeDrag, NSUInteger clearedSelectAllVersion) {
      selection = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
      dragging = activeDrag;
    };
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, pointAt(a, 3))];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, pointAt(b, 5))];
    assert(controller.hasSelection && dragging);
    assert([selection[@"anchor"][@"offset"] integerValue] == 3);
    assert([selection[@"focus"][@"offset"] integerValue] == 5);
    assert([selection[@"anchor"][@"afterMarkdown"] isEqualToString:@"st paragraph"]);
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, pointAt(b, 5))];
    assert(!dragging);
    // Floating controls can overlap a row geometrically without targeting it.
    NSButton *toolbarButton = [[NSButton alloc] initWithFrame:a.view.frame];
    [host addSubview:toolbarButton positioned:NSWindowAbove relativeTo:nil];
    NSDictionary *selectionBeforeToolbar = selection;
    NSEvent *toolbarClick = mouse(window, NSEventTypeLeftMouseDown, pointAt(a, 3));
    assert([controller handleEvent:toolbarClick] == toolbarClick);
    assert(controller.hasSelection && [selection isEqual:selectionBeforeToolbar]);
    [toolbarButton removeFromSuperview];
    // Endpoint state survives virtualization; mounted rows only supply geometry.
    blocks = @[b]; [controller refresh]; assert(controller.hasSelection);
    blocks = @[a, b]; [controller refresh];
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, pointAt(b, 26))];
    assert(!selection);
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, pointAt(a, 2))];
    assert([selection[@"anchor"][@"offset"] integerValue] == 26);
    assert([selection[@"focus"][@"offset"] integerValue] == 2);
    [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, pointAt(a, 2))];
    const auto assertWholeRows = ^(LEMarkdownSelectionBlock *origin, LEMarkdownSelectionBlock *target) {
      NSPoint downPoint = pointAt(origin, 3);
      NSPoint across = pointAt(target, 5);
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, downPoint)];
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, downPoint)];
      NSEvent *secondDown = mouse(window, NSEventTypeLeftMouseDown, downPoint, 2);
      assert([controller handleEvent:secondDown] == secondDown);
      NSEvent *inside = mouse(window, NSEventTypeLeftMouseDragged, pointAt(origin, 8), 2);
      assert([controller handleEvent:inside] == inside && !controller.hasSelection);
      assert([controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, across, 2)] == nil);
      assert(controller.hasSelection && dragging);
      BOOL forward = origin.index < target.index;
      NSDictionary *first = selection[forward ? @"anchor" : @"focus"];
      NSDictionary *last = selection[forward ? @"focus" : @"anchor"];
      assert([first[@"blockId"] isEqual:(forward ? origin : target).blockId]);
      assert([last[@"blockId"] isEqual:(forward ? target : origin).blockId]);
      assert([first[@"offset"] unsignedIntegerValue] == 0);
      assert([last[@"offset"] unsignedIntegerValue] == (forward ? target : origin).markdown.length);
      assert([first[@"afterMarkdown"] isEqual:(forward ? origin : target).markdown]);
      assert([last[@"beforeMarkdown"] isEqual:(forward ? target : origin).markdown]);
      NSDictionary *heldSelection = selection;
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, across, 2)];
      assert(!dragging && [selection isEqual:heldSelection]);
    };
    assertWholeRows(a, b);
    assertWholeRows(b, a);
    __block NSString *verticalEdge = nil;
    __block BOOL verticalUp = NO;
    __block CGFloat verticalX = -1;
    controller.onVerticalCollapse = ^(NSString *blockId, BOOL upwards, CGFloat preferredX) {
      verticalEdge = blockId;
      verticalUp = upwards;
      verticalX = preferredX;
    };
    [window makeFirstResponder:a.textViews.firstObject];
    for (BOOL reversed : {NO, YES}) {
      LEMarkdownSelectionBlock *origin = reversed ? b : a;
      LEMarkdownSelectionBlock *destination = reversed ? a : b;
      NSPoint start = pointAt(origin, 3);
      NSPoint finish = pointAt(destination, 5);
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseDown, start)];
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseDragged, finish)];
      [controller handleEvent:mouse(window, NSEventTypeLeftMouseUp, finish)];
      for (unsigned short keyCode : {125, 126}) {
        NSEvent *key = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:0 timestamp:0
            windowNumber:window.windowNumber context:nil characters:@"" charactersIgnoringModifiers:@"" isARepeat:NO keyCode:keyCode];
        assert([controller handleEvent:key] == nil);
        assert(verticalUp == (keyCode == 126));
        LEMarkdownSelectionBlock *edge = verticalUp ? a : b;
        assert([verticalEdge isEqualToString:edge.blockId]);
        NSUInteger offset = edge == origin ? 3 : 5;
        CGFloat expectedX = [edge.textViews.firstObject convertPoint:pointAt(edge, offset) fromView:nil].x;
        assert(fabs(verticalX - expectedX) < 1);
        assert(controller.hasSelection);
      }
    }
    // Shift-down uses a visual row, not the entire next paragraph.
    [controller setSelectionJSON:@""];
    [window makeFirstResponder:a.textViews.firstObject];
    a.textViews.firstObject.selectedRange = NSMakeRange(4, 0);
    assert([controller moveVertically:1]);
    assert([selection[@"focus"][@"blockId"] isEqualToString:@"b1"]);
    assert([selection[@"focus"][@"offset"] integerValue] == 4);
    assert([controller moveVertically:1]);
    assert([selection[@"focus"][@"offset"] integerValue] > 4);
    assert([selection[@"focus"][@"offset"] integerValue] < b.markdown.length);
    __block NSString *collapsedBlock = nil;
    controller.onCollapse = ^(NSString *blockId, NSPoint point, NSValue *codeSelection) {
      assert(!codeSelection);
      collapsedBlock = blockId;
    };
    NSEvent *right = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:window.windowNumber context:nil characters:@"" charactersIgnoringModifiers:@"" isARepeat:NO keyCode:124];
    assert([controller handleEvent:right] == nil);
    assert(!controller.hasSelection && !selection);
    assert([collapsedBlock isEqualToString:@"b1"]);
    // A keyboard step into a not-yet-mounted row resumes once it registers.
    [controller setSelectionJSON:@""];
    blocks = @[a];
    __block NSInteger revealedIndex = -1;
    controller.onReveal = ^(NSInteger index, BOOL upwards) { revealedIndex = index; };
    a.textViews.firstObject.selectedRange = NSMakeRange(4, 0);
    assert([controller moveVertically:1]);
    assert(revealedIndex == 1 && !controller.hasSelection);
    blocks = @[a, b]; [controller refresh];
    assert(controller.hasSelection);
    assert([selection[@"anchor"][@"offset"] integerValue] == 4);
    assert([selection[@"focus"][@"blockId"] isEqualToString:@"b1"]);
    // A preview's code body has no fences and sits below a language header.
    // Resolve its click before an editor with different geometry replaces it.
    LEMarkdownSelectionBlock *code = makeBlock(host, 2, @"const café = '🌍';\nsecond line", 200);
    code.type = @"codeBlock";
    // Production code previews draw their attributed text without an NSTextView.
    TestMarkdownCodePreview *preview = [[TestMarkdownCodePreview alloc] initWithFrame:NSMakeRect(20, 200, 220, 90)];
    preview.attributedCode = [code.textViews.firstObject.textStorage copy];
    preview.textOrigin = NSMakePoint(17, 13);
    preview.bounds = NSMakeRect(8, 0, 80, 90);
    [host addSubview:preview];
    LEMarkdownSelectionBlock *drawnCode = [LEMarkdownSelectionBlock new];
    drawnCode.blockId = code.blockId; drawnCode.type = @"codeBlock";
    drawnCode.view = preview; drawnCode.textViews = @[];
    NSPoint (^codePoint)(NSUInteger, BOOL) = ^NSPoint(NSUInteger offset, BOOL drawn) {
      NSPoint point = pointAt(code, offset);
      if (!drawn) return point;
      point = [code.textViews.firstObject convertPoint:point fromView:nil];
      point.x += preview.textOrigin.x; point.y += preview.textOrigin.y;
      return [preview convertPoint:point toView:nil];
    };
    BOOL (^assertFenceCollapse)(NSString *, NSString *, NSString *, NSString *) =
        ^BOOL(NSString *opening, NSString *body, NSString *closing, NSString *rendered) {
      drawnCode.markdown = [NSString stringWithFormat:@"%@%@%@", opening, body, closing];
      preview.attributedCode = [[NSAttributedString alloc] initWithString:rendered];
      __block NSValue *collapsedRange = nil;
      controller.onCollapse = ^(NSString *blockId, NSPoint point, NSValue *codeSelection) {
        assert([blockId isEqual:drawnCode.blockId]);
        collapsedRange = codeSelection;
      };
      blocks = @[a, drawnCode];
      [window makeFirstResponder:a.textViews.firstObject];
      NSDictionary *start = @{@"blockId": drawnCode.blockId, @"index": @2, @"offset": @0, @"wholeBlockEnd": @NO};
      NSDictionary *end = @{@"blockId": drawnCode.blockId, @"index": @2,
                            @"offset": @(preview.attributedCode.length), @"wholeBlockEnd": @YES};
      NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"anchor": start, @"focus": end} options:0 error:nil];
      NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
      for (NSNumber *keyCode in @[@123, @124]) {
        [controller setSelectionJSON:json];
        collapsedRange = nil;
        NSEvent *key = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:0
            timestamp:0 windowNumber:window.windowNumber context:nil characters:@"" charactersIgnoringModifiers:@""
            isARepeat:NO keyCode:keyCode.unsignedShortValue];
        assert([controller handleEvent:key] == nil && !controller.hasSelection);
        NSUInteger expected = opening.length + (keyCode.unsignedShortValue == 124 ? body.length : 0);
        if (!collapsedRange || !NSEqualRanges(collapsedRange.rangeValue, NSMakeRange(expected, 0))) {
          std::cerr << opening.UTF8String << "  collapse " << keyCode.unsignedShortValue
                    << " delivered " << (collapsedRange ? NSStringFromRange(collapsedRange.rangeValue).UTF8String : "nil")
                    << ", expected " << expected << ":0\n";
          return NO;
        }
      }
      return YES;
    };
    for (NSString *opening in @[@"```ts\n", @"~~~~swift\n", @"  ```js\r\n"]) {
      BOOL crlf = [opening hasSuffix:@"\r\n"];
      NSString *body = [code.textViews.firstObject.string stringByReplacingOccurrencesOfString:@"\n" withString:crlf ? @"\r\n" : @"\n"];
      code.markdown = [NSString stringWithFormat:@"%@%@\n%@", opening, body, [opening hasPrefix:@"~"] ? @"~~~~" : @"```"];
      drawnCode.markdown = code.markdown;
      for (LEMarkdownSelectionBlock *rendered in @[code, drawnCode]) {
        blocks = @[rendered];
        for (NSNumber *offset in @[@0, @6, @21]) {
          NSValue *value = [controller codeSelectionForBlock:code.blockId atPoint:codePoint(offset.unsignedIntegerValue, rendered == drawnCode) clickCount:1];
          NSUInteger precedingCRs = crlf ? [[code.textViews.firstObject.string substringToIndex:offset.unsignedIntegerValue] componentsSeparatedByString:@"\n"].count - 1 : 0;
          assert(value && NSEqualRanges(value.rangeValue, NSMakeRange(opening.length + offset.unsignedIntegerValue + precedingCRs, 0)));
        }
        NSRange word = [controller codeSelectionForBlock:code.blockId atPoint:codePoint(7, rendered == drawnCode) clickCount:2].rangeValue;
        assert([[code.markdown substringWithRange:word] isEqual:@"café"]);
      }

    }
    BOOL correctFenceCollapse = YES;
    for (NSArray<NSString *> *fixture in @[
      @[@"```ts\n", @"const café = '🌍';\nsecond line", @"\n```", @"const café = '🌍';\nsecond line"],
      @[@"~~~js\n", @"\tamber words", @"\n~~~", @"    amber words"],
      @[@"  ~~~js\n", @"  amber words", @"\n  ~~~", @"amber words"],
      @[@"````\r\n", @"```\r\n~~~~\r\n    ````\r\n```` suffix\r\nlast 👩",
        @"\r\n\r\n   ````` \t\r\n", @"```\n~~~~\n    ````\n```` suffix\nlast 👩"],
      @[@"~~~\n", @"amber\n~~~ suffix", @"", @"amber\n~~~ suffix"],
      @[@"~~~\r\n", @"amber", @"\r\n\r\n", @"amber"],
      @[@"~~~\n", @"", @"~~~", @""],
      @[@"~~~\n", @"", @"", @""],
      @[@"~~~", @"", @"", @""],
      @[@"~~~\r", @"amber", @"\r~~~", @"amber"],
      @[@"~~~\n", @"line", @"\n\n~~~", @"line"],
      @[@"~~~\r\n", @"line", @"\r\n\r\n~~~", @"line"],
    ]) {
      if (!assertFenceCollapse(fixture[0], fixture[1], fixture[2], fixture[3])) correctFenceCollapse = NO;
    }
    assert(correctFenceCollapse);
    blocks = @[code];
    code.input = code.textViews.firstObject;
    assert(![controller codeSelectionForBlock:code.blockId atPoint:pointAt(code, 6) clickCount:1]);
    code.input = nil;
    code.type = @"paragraph";
    assert(![controller codeSelectionForBlock:code.blockId atPoint:pointAt(code, 6) clickCount:1]);
    [controller invalidate];

    // MARKDOWN-22: anchor insertion boundary when dragging from just after the last
    // character.  characterOffset must advance past the glyph when fraction >= 0.5.
    NSWindow *w22 = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 500) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    TestMarkdownCanvas *h22 = [[TestMarkdownCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 500)];
    w22.contentView = h22;
    LEMarkdownSelectionBlock *p0 = makeBlock(h22, 0, @"abc", 10);
    LEMarkdownSelectionBlock *p1 = makeBlock(h22, 1, @"xyz", 90);
    LEMarkdownSelectionBlock *p2 = makeBlock(h22, 2, @"sdf", 170);  // anchor block
    LEMarkdownSelectionBlock *p3 = makeBlock(h22, 3, @"ghi", 250);
    __block NSDictionary *sel22 = nil;
    LEMarkdownTextSelection *c22 = [[LEMarkdownTextSelection alloc] initWithHost:h22];
    c22.testEventWindow = w22;
    c22.blocks = ^NSArray *(BOOL includeNonText) { return @[p0, p1, p2, p3]; };
    c22.onChange = ^(NSString *json, BOOL d, NSUInteger clearedSelectAllVersion) {
      sel22 = json.length ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
    };

    // Helper: point in the right half of the glyph at charIndex (fraction > 0.5).
    NSPoint (^rightOf22)(LEMarkdownSelectionBlock *, NSUInteger) = ^NSPoint(LEMarkdownSelectionBlock *blk, NSUInteger ci) {
      NSTextView *v = blk.textViews.firstObject;
      NSUInteger g = [v.layoutManager glyphIndexForCharacterAtIndex:ci];
      NSRect r = [v.layoutManager boundingRectForGlyphRange:NSMakeRange(g, 1) inTextContainer:v.textContainer];
      NSPoint pt = NSMakePoint(NSMaxX(r) - 0.1 + v.textContainerOrigin.x, NSMidY(r) + v.textContainerOrigin.y);
      return [v convertPoint:pt toView:nil];
    };

    // Control: left of 'f' (char 2 in "sdf") → anchor before 'f', offset 2.
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDown, pointAt(p2, 2))];
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDragged, pointAt(p0, 0))];
    assert([sel22[@"anchor"][@"offset"] integerValue] == 2);
    assert([sel22[@"anchor"][@"afterMarkdown"] isEqualToString:@"f"]);
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseUp, pointAt(p0, 0))];

    // UP drag from right-of-last-char: anchor insertion point must be 3 (after 'f').
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDown, rightOf22(p2, 2))];
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDragged, pointAt(p0, 0))];
    assert([sel22[@"anchor"][@"offset"] integerValue] == 3);
    assert([sel22[@"anchor"][@"beforeMarkdown"] isEqualToString:@"sdf"]);
    assert([sel22[@"anchor"][@"afterMarkdown"] isEqualToString:@""]);
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseUp, pointAt(p0, 0))];

    // DOWN drag from right-of-last-char: anchor still at 3; 'f' must not be selected.
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDown, rightOf22(p2, 2))];
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseDragged, pointAt(p3, 1))];
    assert([sel22[@"anchor"][@"offset"] integerValue] == 3);
    assert([sel22[@"anchor"][@"beforeMarkdown"] isEqualToString:@"sdf"]);
    assert([sel22[@"anchor"][@"afterMarkdown"] isEqualToString:@""]);
    [c22 handleEvent:mouse(w22, NSEventTypeLeftMouseUp, pointAt(p3, 1))];

    [c22 invalidate];
    std::cout << "Markdown native selection tests passed\n";
  }
}

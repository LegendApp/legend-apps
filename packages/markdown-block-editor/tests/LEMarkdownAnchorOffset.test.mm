// MARKDOWN-22: anchor insertion boundary when dragging from just after the last character.
// characterOffset must advance past the glyph when fractionOfDistanceBetweenInsertionPoints >= 0.5.
// Fail-before: anchor offset = 2 (char index), 'f' left out of up-drag / wrongly in down-drag.
// Pass-after:  anchor offset = 3 (insertion point after 'f').

#import "../ios/LEMarkdownTextSelection.h"
#include <cassert>
#include <iostream>

@interface LEMarkdownTextSelection (AnchorOffsetTests)
- (NSUInteger)testHitOffset:(LEMarkdownSelectionBlock *)block windowPoint:(NSPoint)point;
@end

@interface TestAnchorCanvas : NSView
@end
@implementation TestAnchorCanvas
- (BOOL)isFlipped { return YES; }
@end

static LEMarkdownSelectionBlock *anchorBlock(NSView *host, NSInteger index, NSString *text, CGFloat y) {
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
  block.markdownForRange = ^NSString *(NSRange r) { return [text substringWithRange:r]; };
  return block;
}

// Point at the right edge - 0.1 of the glyph at charIndex → fractionOfDistanceBetweenInsertionPoints ≈ 1.
static NSPoint pointAtRightOf(NSTextView *view, NSUInteger charIndex) {
  NSUInteger glyph = [view.layoutManager glyphIndexForCharacterAtIndex:charIndex];
  NSRect bounds = [view.layoutManager boundingRectForGlyphRange:NSMakeRange(glyph, 1)
                                                inTextContainer:view.textContainer];
  NSPoint pt;
  pt.x = NSMaxX(bounds) - 0.1 + view.textContainerOrigin.x;
  pt.y = NSMidY(bounds) + view.textContainerOrigin.y;
  return [view convertPoint:pt toView:nil];
}

// Point at the left edge + 0.1 of the glyph at charIndex → fractionOfDistanceBetweenInsertionPoints ≈ 0.
static NSPoint pointAtLeftOf(NSTextView *view, NSUInteger charIndex) {
  NSUInteger glyph = [view.layoutManager glyphIndexForCharacterAtIndex:charIndex];
  NSRect line = [view.layoutManager lineFragmentRectForGlyphAtIndex:glyph effectiveRange:nullptr];
  NSPoint loc = [view.layoutManager locationForGlyphAtIndex:glyph];
  NSPoint pt;
  pt.x = NSMinX(line) + loc.x + view.textContainerOrigin.x + 0.1;
  pt.y = NSMidY(line) + view.textContainerOrigin.y;
  return [view convertPoint:pt toView:nil];
}

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];

    TestAnchorCanvas *host = [[TestAnchorCanvas alloc] initWithFrame:NSMakeRect(0, 0, 400, 500)];
    NSWindow *win = [[NSWindow alloc] initWithContentRect:NSMakeRect(100, 100, 400, 500)
                                                styleMask:NSWindowStyleMaskBorderless
                                                  backing:NSBackingStoreBuffered defer:NO];
    win.contentView = host;
    [win makeKeyAndOrderFront:nil];

    // "sdf" paragraph: anchor block for drag tests.
    LEMarkdownSelectionBlock *p2 = anchorBlock(host, 2, @"sdf", 170);
    LEMarkdownTextSelection *sel = [[LEMarkdownTextSelection alloc] initWithHost:host];

    NSTextView *view = p2.textViews.firstObject;
    NSUInteger lastChar = view.string.length - 1;  // index 2 = 'f'

    // ---- Control: left of 'f' (fraction ≈ 0) → insertion point BEFORE 'f', offset 2 ----
    NSPoint leftOfF = pointAtLeftOf(view, lastChar);
    NSUInteger offsetLeft = [sel testHitOffset:p2 windowPoint:leftOfF];
    assert(offsetLeft == 2);

    // ---- Right of 'f' (fraction ≈ 1) → insertion point AFTER 'f', offset 3 ----
    NSPoint rightOfF = pointAtRightOf(view, lastChar);
    NSUInteger offsetRight = [sel testHitOffset:p2 windowPoint:rightOfF];
    assert(offsetRight == 3);  // was 2 before fix

    // ---- Also verify mid-string: right of char 1 ('d') → offset 2 ----
    NSPoint rightOfD = pointAtRightOf(view, 1);
    NSUInteger offsetMidRight = [sel testHitOffset:p2 windowPoint:rightOfD];
    assert(offsetMidRight == 2);

    // ---- Left of char 0 ('s') → offset 0 (before 's') ----
    NSPoint leftOfS = pointAtLeftOf(view, 0);
    NSUInteger offsetFirst = [sel testHitOffset:p2 windowPoint:leftOfS];
    assert(offsetFirst == 0);

    [sel invalidate];
    std::cout << "MARKDOWN-22 anchor offset tests passed\n";
  }
}

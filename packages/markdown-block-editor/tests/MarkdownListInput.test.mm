#import <AppKit/AppKit.h>
#import <dlfcn.h>

@interface NSObject (MarkdownListInputTest)
- (void)setValue:(NSString *)markdown;
- (NSString *)currentMarkdown;
- (void)setBlockStyleMarkdown:(NSString *)markdown;
- (void)applyTextViewLayout;
- (void)textInputDidChangeSelection;
- (id)listBlockForCursorParagraph;
- (NSInteger)level;
- (void)setListStyleBulletSize:(CGFloat)size;
- (void)setListStyleGapWidth:(CGFloat)width;
- (void)setListStyleLineHeight:(CGFloat)height;
- (void)setListStyleItemSpacing:(CGFloat)spacing;
- (void)setListStyleBulletColor:(NSColor *)color;
@end

static NSTextView *findTextView(NSView *view) {
  if ([view isKindOfClass:NSTextView.class]) return (NSTextView *)view;
  for (NSView *child in view.subviews) {
    if (NSTextView *textView = findTextView(child)) return textView;
  }
  return nil;
}

// Pixel bounds of each visible bullet, in drawing order.
static NSArray<NSValue *> *visibleBullets(NSTextView *view) {
  NSBitmapImageRep *image = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:nullptr
      pixelsWide:420 pixelsHigh:210 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO
      colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
  [NSGraphicsContext saveGraphicsState];
  [NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:image]];
  [view drawRect:view.bounds];
  [NSGraphicsContext restoreGraphicsState];

  NSMutableArray<NSValue *> *bullets = [NSMutableArray array];
  BOOL previousRowHasMarker = NO;
  for (NSInteger y = 0; y < image.pixelsHigh; y++) {
    NSRect row = NSZeroRect;
    for (NSInteger x = 0; x < 40; x++) {
      NSColor *pixel = [image colorAtX:x y:y];
      if (pixel.alphaComponent > 0.5 && pixel.redComponent > 0.75 && pixel.greenComponent < 0.25) {
        row = NSUnionRect(row, NSMakeRect(x, y, 1, 1));
      }
    }
    const BOOL rowHasMarker = !NSIsEmptyRect(row);
    if (rowHasMarker && previousRowHasMarker) {
      bullets[bullets.count - 1] = [NSValue valueWithRect:NSUnionRect(bullets.lastObject.rectValue, row)];
    } else if (rowHasMarker) {
      [bullets addObject:[NSValue valueWithRect:row]];
    }
    previousRowHasMarker = rowHasMarker;
  }
  return bullets;
}

// Bullet centers must stay one line height plus item spacing apart.
static BOOL isEvenlySpaced(NSArray<NSValue *> *bullets, NSUInteger count, CGFloat pitch) {
  NSMutableArray<NSNumber *> *gaps = [NSMutableArray array];
  BOOL passed = bullets.count == count;
  for (NSUInteger index = 1; index < bullets.count; index++) {
    const CGFloat gap = fabs(NSMidY(bullets[index].rectValue) - NSMidY(bullets[index - 1].rectValue));
    [gaps addObject:@(gap)];
    passed = passed && fabs(gap - pitch) <= 0.5;
  }
  NSLog(@"bullet center gaps %@ (expected %g)", [gaps componentsJoinedByString:@","], pitch);
  return passed;
}

static CGFloat caretX(NSTextView *view) {
  NSUInteger count = 0;
  NSRect *rects = [view.layoutManager rectArrayForCharacterRange:view.selectedRange
                                    withinSelectedCharacterRange:view.selectedRange
                                                 inTextContainer:view.textContainer
                                                       rectCount:&count];
  return count > 0 ? rects[0].origin.x : -1;
}

int main(int argc, char **argv) {
  @autoreleasepool {
    // Load the Debug runtime in this headless process without launching the app.
    if (argc != 2 || !dlopen(argv[1], RTLD_NOW | RTLD_GLOBAL)) {
      NSLog(@"Provide the Markdown Debug runtime dylib: %s", dlerror());
      return 1;
    }
    [NSApplication sharedApplication];
    NSView *input = [[NSClassFromString(@"EnrichedMarkdownTextInput") alloc] initWithFrame:NSMakeRect(0, 0, 420, 210)];
    NSTextView *view = findTextView(input);
    if (view == nil) return 1;

    id style = [[input valueForKey:@"formatterStyle"] valueForKey:@"listStyleConfig"];
    [style setListStyleBulletSize:6];
    [style setListStyleGapWidth:8];
    [style setListStyleLineHeight:25];
    [style setListStyleBulletColor:NSColor.redColor];
    [[view.layoutManager valueForKey:@"listMarkerDrawer"] setValue:style forKey:@"listStyleConfig"];

    NSString *middle = @"Middle item continues across the available width before reaching the end "
        "continues across the available width before reaching the end continues across the available width before "
        "reaching the end continues across the available width before reaching the end";
    [input setValue:[NSString stringWithFormat:@"- First item\n- %@\n- Last item", middle]];
    [input applyTextViewLayout];
    const NSUInteger end = NSMaxRange([view.string rangeOfString:middle]);
    view.selectedRange = NSMakeRange(end, 0);
    [input textInputDidChangeSelection];
    [view doCommandBySelector:@selector(insertNewline:)];
    NSString *emptyList = [NSString stringWithFormat:@"- First item\n- %@\n\n- Last item", middle];
    const NSRange emptyCaret = NSMakeRange(end + 1, 0);

    // The document host refreshes this style with the new Markdown after Return.
    [input setBlockStyleMarkdown:[input currentMarkdown]];
    const NSInteger bullets = visibleBullets(view).count;
    BOOL returnPassed = NSEqualRanges(view.selectedRange, emptyCaret) && bullets == 4 &&
        [[input currentMarkdown] isEqualToString:emptyList];
    NSLog(@"%@: Return keeps a visible fourth marker after the style refresh (found %ld)",
          returnPassed ? @"PASS" : @"FAIL", (long)bullets);

    [view insertText:@"Sample" replacementRange:view.selectedRange];
    [view doCommandBySelector:@selector(insertTab:)];
    for (NSUInteger index = 0; index < @"Sample".length; index++) [view doCommandBySelector:@selector(deleteBackward:)];
    id emptyItem = [input listBlockForCursorParagraph];
    BOOL wasIndented = emptyItem != nil && [emptyItem level] == 1 && NSEqualRanges(view.selectedRange, emptyCaret);
    [view doCommandBySelector:@selector(deleteBackward:)];
    id outdentedItem = [input listBlockForCursorParagraph];
    BOOL backspacePassed = wasIndented && outdentedItem != nil && [outdentedItem level] == 0 &&
        NSEqualRanges(view.selectedRange, emptyCaret) && [[input currentMarkdown] isEqualToString:emptyList];
    NSLog(@"%@: Backspace outdents the empty item and retains the caret and all three neighbors",
          backspacePassed ? @"PASS" : @"FAIL");

    // An empty last line has no characters, so its caret and marker come from the typing attributes.
    [input setValue:@"- First item\n- Last item"];
    [input applyTextViewLayout];
    view.selectedRange = NSMakeRange(view.string.length, 0);
    [input textInputDidChangeSelection];
    const CGFloat textX = [view.layoutManager locationForGlyphAtIndex:0].x;
    BOOL (^isAligned)(void) = ^BOOL {
      NSArray<NSValue *> *bullets = visibleBullets(view);
      NSMutableSet<NSNumber *> *columns = [NSMutableSet set];
      for (NSValue *bullet in bullets) [columns addObject:@(bullet.rectValue.origin.x)];
      NSLog(@"caret %g, sibling text %g, bullet columns %@", caretX(view), textX, columns.allObjects);
      return fabs(caretX(view) - textX) < 0.5 && bullets.count == 3 && columns.count == 1;
    };
    [view doCommandBySelector:@selector(insertNewline:)];
    [input setBlockStyleMarkdown:[input currentMarkdown]];
    BOOL trailingPassed = isAligned();
    [view insertText:@"x" replacementRange:view.selectedRange];
    [view doCommandBySelector:@selector(deleteBackward:)];
    trailingPassed = isAligned() && trailingPassed;
    NSLog(@"%@: Empty last item aligns with its siblings after Return and after deleting its text",
          trailingPassed ? @"PASS" : @"FAIL");

    // An empty item takes the same vertical space as a typed one, in the middle and at the end.
    [style setListStyleItemSpacing:4];
    BOOL spacingPassed = YES;
    for (NSString *itemAbove in @[ @"Second item", @"Last item" ]) {
      [input setValue:@"- First item\n- Second item\n- Last item"];
      [input setBlockStyleMarkdown:[input currentMarkdown]];
      [input applyTextViewLayout];
      view.selectedRange = NSMakeRange(NSMaxRange([view.string rangeOfString:itemAbove]), 0);
      [input textInputDidChangeSelection];
      [view doCommandBySelector:@selector(insertNewline:)];
      [input setBlockStyleMarkdown:[input currentMarkdown]];
      NSArray<NSValue *> *empty = visibleBullets(view);
      const BOOL emptyPassed = isEvenlySpaced(empty, 4, 29);
      [view insertText:@"x" replacementRange:view.selectedRange];
      [input setBlockStyleMarkdown:[input currentMarkdown]];
      NSArray<NSValue *> *typed = visibleBullets(view);
      const BOOL typedPassed = isEvenlySpaced(typed, 4, 29);
      [view doCommandBySelector:@selector(deleteBackward:)];
      [input setBlockStyleMarkdown:[input currentMarkdown]];
      NSArray<NSValue *> *deleted = visibleBullets(view);
      const BOOL stationary = [empty isEqualToArray:typed] && [typed isEqualToArray:deleted];
      const BOOL passed = emptyPassed && typedPassed && stationary;
      NSLog(@"%@: Empty item after \"%@\" keeps bullet spacing through typing and deleting (%@)",
            passed ? @"PASS" : @"FAIL", itemAbove, stationary ? @"stationary" : @"bullets moved");
      spacingPassed = passed && spacingPassed;
    }

    // A list holding only an empty item has no glyphs or siblings at all.
    [input setValue:@"- x"];
    [input applyTextViewLayout];
    view.selectedRange = NSMakeRange(view.string.length, 0);
    [input textInputDidChangeSelection];
    NSArray<NSValue *> *typed = visibleBullets(view);
    [view doCommandBySelector:@selector(deleteBackward:)];
    NSArray<NSValue *> *empty = visibleBullets(view);
    const BOOL onlyPassed = typed.count == 1 && [typed isEqualToArray:empty];
    NSLog(@"%@: Only item keeps its bullet in place when emptied (%@ then %@)",
          onlyPassed ? @"PASS" : @"FAIL", typed, empty);
    return returnPassed && backspacePassed && trailingPassed && spacingPassed && onlyPassed ? 0 : 1;
  }
}

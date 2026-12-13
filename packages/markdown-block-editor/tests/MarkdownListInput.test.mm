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
- (void)setListStyleBulletColor:(NSColor *)color;
@end

static NSTextView *findTextView(NSView *view) {
  if ([view isKindOfClass:NSTextView.class]) return (NSTextView *)view;
  for (NSView *child in view.subviews) {
    if (NSTextView *textView = findTextView(child)) return textView;
  }
  return nil;
}

// Leftmost pixel column of each visible bullet, top to bottom.
static NSArray<NSNumber *> *visibleBulletColumns(NSTextView *view) {
  NSBitmapImageRep *image = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:nullptr
      pixelsWide:420 pixelsHigh:210 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO
      colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
  [NSGraphicsContext saveGraphicsState];
  [NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:image]];
  [view drawRect:view.bounds];
  [NSGraphicsContext restoreGraphicsState];

  NSMutableArray<NSNumber *> *columns = [NSMutableArray array];
  BOOL previousRowHasMarker = NO;
  for (NSInteger y = 0; y < image.pixelsHigh; y++) {
    BOOL rowHasMarker = NO;
    NSInteger x = 0;
    for (; x < 40; x++) {
      NSColor *pixel = [image colorAtX:x y:y];
      if (pixel.alphaComponent > 0.5 && pixel.redComponent > 0.75 && pixel.greenComponent < 0.25) {
        rowHasMarker = YES;
        break;
      }
    }
    if (rowHasMarker && !previousRowHasMarker) {
      [columns addObject:@(x)];
    } else if (rowHasMarker && x < columns.lastObject.integerValue) {
      columns[columns.count - 1] = @(x);
    }
    previousRowHasMarker = rowHasMarker;
  }
  return columns;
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
    const NSInteger bullets = visibleBulletColumns(view).count;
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
      NSArray<NSNumber *> *columns = visibleBulletColumns(view);
      NSLog(@"caret %g, sibling text %g, bullet columns %@", caretX(view), textX, [columns componentsJoinedByString:@","]);
      return fabs(caretX(view) - textX) < 0.5 && columns.count == 3 && [NSSet setWithArray:columns].count == 1;
    };
    [view doCommandBySelector:@selector(insertNewline:)];
    [input setBlockStyleMarkdown:[input currentMarkdown]];
    BOOL trailingPassed = isAligned();
    [view insertText:@"x" replacementRange:view.selectedRange];
    [view doCommandBySelector:@selector(deleteBackward:)];
    trailingPassed = isAligned() && trailingPassed;
    NSLog(@"%@: Empty last item aligns with its siblings after Return and after deleting its text",
          trailingPassed ? @"PASS" : @"FAIL");
    return returnPassed && backspacePassed && trailingPassed ? 0 : 1;
  }
}

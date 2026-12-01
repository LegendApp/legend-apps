#import <AppKit/AppKit.h>
#import <objc/message.h>
#include <cassert>

@interface TestBackedTextView : NSTextView
- (void)setSelectedTextRange:(NSRange)range notifyDelegate:(BOOL)notifyDelegate;
@end

@implementation TestBackedTextView
#include "ResponderLoss.inc"

- (void)setSelectedTextRange:(NSRange)range notifyDelegate:(BOOL)notifyDelegate
{
  assert(!notifyDelegate);
  [super setSelectedRange:range];
}
@end

@interface TestEnrichedTextView : TestBackedTextView
@property (nonatomic, weak) NSView *markdownTextInput;
@end

@implementation TestEnrichedTextView
#include "SelectedRange.inc"
@end

@interface TestMarkdownActivation : NSView
@property (nonatomic, weak) NSView *editorInput;
@end

@implementation TestMarkdownActivation
#include "SelectionRetentionOptIn.inc"
@end

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];
    NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 360)
        styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    TestMarkdownActivation *activation = [[TestMarkdownActivation alloc] initWithFrame:window.contentView.bounds];
    [window.contentView addSubview:activation];
    NSView *container = [[NSView alloc] initWithFrame:activation.bounds];
    [activation addSubview:container];
    NSView *input = [[NSView alloc] initWithFrame:container.bounds];
    [container addSubview:input];

    TestEnrichedTextView *left = [[TestEnrichedTextView alloc] initWithFrame:NSMakeRect(0, 0, 200, 50)];
    left.string = @"first pane";
    left.markdownTextInput = input;
    [input addSubview:left];

    NSTextView *right = [[NSTextView alloc] initWithFrame:NSMakeRect(200, 0, 200, 50)];
    right.string = @"second pane";
    [window.contentView addSubview:right];

    activation.editorInput = input;
    assert([window makeFirstResponder:left]);
    left.selectedRange = NSMakeRange(2, 3);
    assert([window makeFirstResponder:right]);
    assert(window.firstResponder == right);
    assert(NSEqualRanges(left.selectedRange, NSMakeRange(2, 3)));

    assert([window makeFirstResponder:left]);
    left.selectedRange = NSMakeRange(2, 0);
    assert([window makeFirstResponder:right]);
    assert(NSEqualRanges(left.selectedRange, NSMakeRange(left.string.length, 0)));

    activation.editorInput = nil;
    assert([window makeFirstResponder:left]);
    left.selectedRange = NSMakeRange(2, 3);
    assert([window makeFirstResponder:right]);
    assert(NSEqualRanges(left.selectedRange, NSMakeRange(left.string.length, 0)));
  }
}

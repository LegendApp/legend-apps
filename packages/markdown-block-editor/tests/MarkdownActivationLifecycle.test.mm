#import "../ios/LEMarkdownTextSelection.h"
#include <cassert>
#include <initializer_list>

@interface LEMarkdownTextSelection (ActivationTests)
- (NSEvent *)handleEvent:(NSEvent *)event;
@end

static void callFocus(NSTextView *input) {
  [input.window makeFirstResponder:input];
}

static void callSetSelectionForWindowPoint(NSTextView *input, NSPoint point, NSInteger clickCount) {
  NSRange caret = NSMakeRange(1, 0);
  input.selectedRange = clickCount > 1
      ? [input selectionRangeForProposedRange:caret granularity:NSSelectByWord] : caret;
}

@class RNMarkdownBlockActivationView;
@interface RNMarkdownEditorHost : NSView
@property NSMutableSet *registered;
@property NSUInteger registrations;
@property LEMarkdownTextSelection *selection;
- (void)applyPendingPasteSelection;
- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event forView:(RNMarkdownBlockActivationView *)view;
- (void)didApplyDeferredWordSelectionIn:(NSView *)input;
- (void)registerActivationView:(RNMarkdownBlockActivationView *)view;
- (void)unregisterActivationView:(RNMarkdownBlockActivationView *)view;
@end
@implementation RNMarkdownEditorHost
- (instancetype)init { if ((self = [super init])) _registered = [NSMutableSet new]; return self; }
- (void)registerActivationView:(RNMarkdownBlockActivationView *)view { [_registered addObject:view]; _registrations++; }
- (void)unregisterActivationView:(RNMarkdownBlockActivationView *)view { [_registered removeObject:view]; }
- (void)applyPendingPasteSelection {}
- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event forView:(RNMarkdownBlockActivationView *)view {
  return [_registered containsObject:view] && [_selection prepareDeferredPointerActivation:event];
}
- (void)didApplyDeferredWordSelectionIn:(NSView *)input { [_selection didApplyDeferredWordSelectionIn:input]; }
@end

@interface RNMarkdownBlockActivationView : NSView {
  NSString *_registeredBlockId;
  __weak RNMarkdownEditorHost *_registeredHost;
  NSTextView *_editorInput;
  NSEvent *_pendingActivationEvent;
  BOOL _focusesInWindow;
}
@property NSString *blockId;
@property BOOL preserveFocus;
@property NSValue *pendingCodeSelection;
- (void)mountTestInput:(NSTextView *)input;
- (void)activateEditorWithEvent:(NSEvent *)event;
- (void)configureEditorInput;
- (RNMarkdownEditorHost *)editorHost;
- (NSRect)contentBounds;
- (void)unregisterFromHost;
- (void)registerWithHostIfNeeded;
@end
@implementation RNMarkdownBlockActivationView
// Compile the production lifecycle methods against a minimal AppKit host.
#include "ActivationLifecycle.inc"
- (void)configureEditorInput {}
- (NSRect)contentBounds { return self.bounds; }
- (void)mountTestInput:(NSTextView *)input {
  [self addSubview:input];
  _editorInput = input;
  [self activateEditorWithEvent:nil];
}
@end

enum class Activation { Word, Caret, ProgrammaticRange, Find, Superseded };

static void testDeferredActivation(Activation activation) {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 400)
      styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
  NSView *root = window.contentView;
  RNMarkdownEditorHost *host = [[RNMarkdownEditorHost alloc] initWithFrame:NSMakeRect(200, 0, 200, 400)];
  host.registered = [NSMutableSet new];
  [root addSubview:host];
  RNMarkdownBlockActivationView *row = [[RNMarkdownBlockActivationView alloc] initWithFrame:NSMakeRect(0, 0, 180, 40)];
  row.blockId = @"paragraph";
  [host addSubview:row];
  LEMarkdownSelectionBlock *block = [LEMarkdownSelectionBlock new];
  block.view = row;
  block.blockId = row.blockId;
  block.markdown = @"right words";
  block.type = @"paragraph";
  NSTextView *preview = [[NSTextView alloc] initWithFrame:row.bounds];
  preview.editable = NO;
  preview.string = block.markdown;
  [row addSubview:preview];
  block.textViews = @[preview];
  block.markdownForRange = ^NSString *(NSRange range) { return [preview.string substringWithRange:range]; };
  host.selection = [[LEMarkdownTextSelection alloc] initWithHost:host];
  host.selection.testEventWindow = window;
  host.selection.blocks = ^NSArray *(BOOL includeNonText) { return @[block]; };

  NSView *peer = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 180, 400)];
  [root addSubview:peer];
  NSTextView *peerText = [[NSTextView alloc] initWithFrame:NSMakeRect(0, 0, 180, 40)];
  peerText.string = @"left words";
  [peer addSubview:peerText];
  LEMarkdownSelectionBlock *peerBlock = [LEMarkdownSelectionBlock new];
  peerBlock.view = peerText;
  peerBlock.textViews = @[peerText];
  LEMarkdownTextSelection *peerSelection = [[LEMarkdownTextSelection alloc] initWithHost:peer];
  peerSelection.blocks = ^NSArray *(BOOL includeNonText) { return @[peerBlock]; };
  peerText.selectedRange = NSMakeRange(0, 4);
  [window makeFirstResponder:peerText];

  NSPoint point = [row convertPoint:NSMakePoint(10, 10) toView:nil];
  NSInteger clickCount = activation == Activation::Word || activation == Activation::Superseded ? 2 : 1;
  NSEvent *down = [NSEvent mouseEventWithType:NSEventTypeLeftMouseDown location:point modifierFlags:0 timestamp:0
      windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:clickCount pressure:1];
  NSEvent *up = [NSEvent mouseEventWithType:NSEventTypeLeftMouseUp location:point modifierFlags:0 timestamp:0
      windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:clickCount pressure:0];
  row.preserveFocus = activation == Activation::Find;
  if (activation != Activation::ProgrammaticRange && !row.preserveFocus) {
    [host.selection handleEvent:down];
    assert([host.selection valueForKey:@"nativeSelectionEvent"] == down);
    [row activateEditorWithEvent:down];
    [host.selection handleEvent:up];
  }
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  assert([host.selection valueForKey:@"nativeSelectionEvent"] == nil);
  assert(peerText.selectedRange.length == 4 && window.firstResponder == peerText);
  if (activation == Activation::Superseded) {
    NSEvent *otherClick = [NSEvent mouseEventWithType:NSEventTypeLeftMouseDown
        location:[peer convertPoint:NSMakePoint(10, 10) toView:nil] modifierFlags:0 timestamp:0
        windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:1 pressure:1];
    [host.selection handleEvent:otherClick];
  }

  NSTextView *input = [[NSTextView alloc] initWithFrame:row.bounds];
  input.string = block.markdown;
  [row mountTestInput:input];
  if (activation == Activation::ProgrammaticRange || row.preserveFocus) input.selectedRange = NSMakeRange(0, 5);
  if (activation == Activation::Word) {
    assert(NSEqualRanges(input.selectedRange, NSMakeRange(0, 5)));
    assert(window.firstResponder == input);
    fprintf(stderr, "word applied after default-loop expiry, peer selection length: %lu\n", peerText.selectedRange.length);
    assert(!peerText.selectedRange.length);
    [input insertText:@"X" replacementRange:input.selectedRange];
    assert([input.string isEqual:@"X words"]);
  } else {
    assert(peerText.selectedRange.length == 4);
    assert(window.firstResponder == (activation == Activation::Superseded || row.preserveFocus ? peerText : input));
    if (activation == Activation::Caret) assert(NSEqualRanges(input.selectedRange, NSMakeRange(1, 0)));
  }

  [host.selection invalidate];
  [peerSelection invalidate];
}

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];
    for (auto activation : {Activation::Word, Activation::Caret, Activation::ProgrammaticRange, Activation::Find, Activation::Superseded})
      testDeferredActivation(activation);
    NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 400)
      styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
    RNMarkdownEditorHost *host = [RNMarkdownEditorHost new];
    window.contentView = host;
    NSView *wrapper = [NSView new];
    RNMarkdownBlockActivationView *row = [RNMarkdownBlockActivationView new];
    row.blockId = @"paragraph";
    [wrapper addSubview:row];
    assert(host.registered.count == 0);
    // Fabric builds a detached subtree before mounting its outer wrapper.
    [host addSubview:wrapper];
    assert([host.registered containsObject:row]);
    [row registerWithHostIfNeeded];
    assert(host.registrations == 1);
    [wrapper removeFromSuperview];
    assert(host.registered.count == 0);
    [host addSubview:wrapper];
    assert([host.registered containsObject:row]);
    RNMarkdownEditorHost *secondHost = [RNMarkdownEditorHost new];
    [host addSubview:secondHost];
    [secondHost addSubview:wrapper];
    assert(![host.registered containsObject:row]);
    assert([secondHost.registered containsObject:row]);
    [row removeFromSuperview];
    assert(secondHost.registered.count == 0);
    NSLog(@"PASS detached subtree mount, detach, remount, host transfer, idempotency, and direct row removal");
  }
}

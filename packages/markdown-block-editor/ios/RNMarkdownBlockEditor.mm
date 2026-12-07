#import "LEMarkdownKeyboardHandoff.h"
#import "LEMarkdownHistoryKey.h"
#import "LEMarkdownListExit.h"
#import "RNMarkdownBlockEditor.h"
#import "LEMarkdownTextSelection.h"

#import <react/renderer/components/RNMarkdownBlockEditorSpec/ComponentDescriptors.h>
#import <react/renderer/components/RNMarkdownBlockEditorSpec/EventEmitters.h>
#import <react/renderer/components/RNMarkdownBlockEditorSpec/Props.h>
#import <react/renderer/components/RNMarkdownBlockEditorSpec/RCTComponentViewHelpers.h>

#import <ReactNativeEnrichedMarkdown/EnrichedMarkdown.h>
#import <ReactNativeEnrichedMarkdown/EnrichedMarkdownText.h>
#import <ReactNativeEnrichedMarkdown/MarkdownExtractor.h>
#import <ReactNativeEnrichedMarkdown/ENRMInputParser.h>
#import <ReactNativeEnrichedMarkdown/ENRMBlockRange.h>

#include <RNMarkdownParser/MarkdownDocumentRegistry.hpp>

#include <cmath>

using namespace facebook::react;

// Existing enriched-input serialization, without changing its native selection.
@interface NSObject (LEMarkdownFragment)
- (NSString *)markdownForPlainTextRange:(NSRange)range;
- (ENRMBlockRange *)listBlockForCursorParagraph;
@end

static NSString *markdownFragment(LEMarkdownSelectionBlock *block, NSRange range) {
  if (block.input && [block.input respondsToSelector:@selector(markdownForPlainTextRange:)])
    return [block.input markdownForPlainTextRange:range];
  NSUInteger length = 0;
  for (NSTextView *view in block.textViews) length += view.string.length;
  if (range.location == 0 && range.length == length) return block.markdown;
  NSMutableString *result = [NSMutableString new];
  NSUInteger offset = 0;
  for (NSTextView *view in block.textViews) {
    NSRange local = NSIntersectionRange(range, NSMakeRange(offset, view.string.length));
    if (local.length) {
      local.location -= offset;
      if ([block.type isEqualToString:@"codeBlock"]) {
        NSString *opening = [[block.markdown componentsSeparatedByString:@"\n"] firstObject];
        NSUInteger fenceLength = 0;
        unichar marker = opening.length ? [opening characterAtIndex:0] : '`';
        while (fenceLength < opening.length && [opening characterAtIndex:fenceLength] == marker) fenceLength++;
        NSString *fence = fenceLength >= 3 ? [opening substringToIndex:fenceLength] : @"```";
        [result appendFormat:@"%@\n%@\n%@", fenceLength >= 3 ? opening : fence, [view.string substringWithRange:local], fence];
      } else {
        [result appendString:extractMarkdownFromAttributedString(view.textStorage, local) ?: @""];
      }
    }
    offset += view.string.length;
  }
  return result;
}

static SEL setValueSelector()
{
  return NSSelectorFromString(@"setValue:");
}

static SEL focusSelector()
{
  return NSSelectorFromString(@"focus");
}

static SEL setSelectionForWindowPointSelector()
{
  return NSSelectorFromString(@"setSelectionForWindowPointX:y:");
}

static SEL setSelectionForWindowPointClickCountSelector()
{
  return NSSelectorFromString(@"setSelectionForWindowPointX:y:clickCount:");
}

static SEL setHangingMarkdownPrefixLengthSelector()
{
  return NSSelectorFromString(@"setHangingMarkdownPrefixLength:");
}

static SEL setBlockStyleMarkdownSelector()
{
  return NSSelectorFromString(@"setBlockStyleMarkdown:");
}

static SEL selectedRangeSelector()
{
  return NSSelectorFromString(@"selectedRange");
}

static SEL markdownSplitAtSelectedRangeSelector()
{
  return NSSelectorFromString(@"markdownSplitAtSelectedRange");
}

static SEL measureSizeSelector()
{
  return NSSelectorFromString(@"measureSize:");
}

static SEL mouseDownSelector()
{
  return @selector(mouseDown:);
}

static NSString *const ENRMMarkdownTextInputContentSizeDidChangeNotification =
  @"ENRMMarkdownTextInputContentSizeDidChangeNotification";

static void callSetBlockStyleMarkdown(id target, NSString *markdown);

static NSRange hangingPrefixRangeForMarkdown(NSString *markdown)
{
  NSRange prefixRange = NSMakeRange(NSNotFound, 0);

  if (markdown.length > 0) {
    static NSRegularExpression *headingPrefixRegex = nil;
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
      headingPrefixRegex = [NSRegularExpression regularExpressionWithPattern:@"^[ \\t]{0,3}#{1,6}[ \\t]+"
                                                                      options:0
                                                                        error:nil];
    });

    NSTextCheckingResult *match = [headingPrefixRegex firstMatchInString:markdown
                                                                 options:0
                                                                   range:NSMakeRange(0, markdown.length)];
    if (match != nil) {
      prefixRange = match.range;
    }
  }

  return prefixRange;
}

static NSInteger hangingPrefixLengthForMarkdown(NSString *markdown)
{
  NSRange prefixRange = hangingPrefixRangeForMarkdown(markdown);
  return prefixRange.location != NSNotFound ? (NSInteger)NSMaxRange(prefixRange) : 0;
}

static BOOL markdownContainsLineBreak(NSString *markdown)
{
  return [markdown rangeOfCharacterFromSet:[NSCharacterSet newlineCharacterSet]].location != NSNotFound;
}

static BOOL isFencedCodeMarkdown(NSString *markdown)
{
  if (markdown.length == 0) {
    return NO;
  }

  static NSRegularExpression *fenceStartRegex = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    fenceStartRegex = [NSRegularExpression regularExpressionWithPattern:@"^\\s*(?:```|~~~)"
                                                                options:0
                                                                  error:nil];
  });

  return [fenceStartRegex firstMatchInString:markdown options:0 range:NSMakeRange(0, markdown.length)] != nil;
}

static BOOL shouldInterceptStructuralEnterForBlock(NSString *blockId, NSString *markdown)
{
  if (blockId.length == 0 || markdownContainsLineBreak(markdown) || isFencedCodeMarkdown(markdown)) {
    return NO;
  }

  const auto metadata =
      margelo::nitro::legendapps::markdownparser::metadataForRegisteredBlockId(std::string([blockId UTF8String]));
  return metadata.type != "codeBlock";
}

static void callFocus(id target)
{
  SEL selector = focusSelector();
  if (![target respondsToSelector:selector]) {
    return;
  }

  void (*send)(id, SEL) = (void (*)(id, SEL))[target methodForSelector:selector];
  send(target, selector);
}

static void callSetSelectionForWindowPoint(id target, NSPoint windowPoint, NSInteger clickCount)
{
  SEL clickCountSelector = setSelectionForWindowPointClickCountSelector();
  if ([target respondsToSelector:clickCountSelector]) {
    void (*send)(id, SEL, CGFloat, CGFloat, NSInteger) =
        (void (*)(id, SEL, CGFloat, CGFloat, NSInteger))[target methodForSelector:clickCountSelector];
    send(target, clickCountSelector, windowPoint.x, windowPoint.y, clickCount);
  } else {
    SEL selector = setSelectionForWindowPointSelector();
    if ([target respondsToSelector:selector]) {
      void (*send)(id, SEL, CGFloat, CGFloat) = (void (*)(id, SEL, CGFloat, CGFloat))[target methodForSelector:selector];
      send(target, selector, windowPoint.x, windowPoint.y);
    }
  }
}

static void callSetHangingMarkdownPrefixLength(id target, NSInteger prefixLength)
{
  SEL selector = setHangingMarkdownPrefixLengthSelector();
  if ([target respondsToSelector:selector]) {
    void (*send)(id, SEL, NSInteger) = (void (*)(id, SEL, NSInteger))[target methodForSelector:selector];
    send(target, selector, prefixLength);
  }
}

static void callSetBlockStyleMarkdown(id target, NSString *markdown)
{
  SEL selector = setBlockStyleMarkdownSelector();
  if ([target respondsToSelector:selector]) {
    void (*send)(id, SEL, NSString *) = (void (*)(id, SEL, NSString *))[target methodForSelector:selector];
    send(target, selector, markdown);
  }
}

static NSRange callSelectedRange(id target)
{
  SEL selector = selectedRangeSelector();
  if (![target respondsToSelector:selector]) {
    return NSMakeRange(NSNotFound, 0);
  }

  NSRange (*send)(id, SEL) = (NSRange (*)(id, SEL))[target methodForSelector:selector];
  return send(target, selector);
}

static NSArray<NSString *> *callMarkdownSplitAtSelectedRange(id target)
{
  SEL selector = markdownSplitAtSelectedRangeSelector();
  if (![target respondsToSelector:selector]) {
    return nil;
  }

  NSArray<NSString *> *(*send)(id, SEL) =
      (NSArray<NSString *> *(*)(id, SEL))[target methodForSelector:selector];
  NSArray<NSString *> *parts = send(target, selector);
  if (parts.count != 2 || ![parts[0] isKindOfClass:NSString.class] || ![parts[1] isKindOfClass:NSString.class]) {
    return nil;
  }
  return parts;
}

static CGFloat measuredInputHeight(id target, CGFloat width)
{
  SEL selector = measureSizeSelector();
  if (![target respondsToSelector:selector] || width <= 0) {
    return 0;
  }

  CGSize (*send)(id, SEL, CGFloat) = (CGSize (*)(id, SEL, CGFloat))[target methodForSelector:selector];
  CGSize measuredSize = send(target, selector, width);
  return std::isfinite(measuredSize.height) && measuredSize.height > 0 ? ceil(measuredSize.height) : 0;
}

static BOOL isEnrichedMarkdownInput(id view)
{
  return [view respondsToSelector:setValueSelector()] && [view respondsToSelector:mouseDownSelector()];
}

static NSString *nativeMarkdownForBlockId(NSString *blockId)
{
  if (blockId.length == 0) {
    return @"";
  }

  const std::string markdown =
      margelo::nitro::legendapps::markdownparser::markdownForRegisteredBlockId(std::string([blockId UTF8String]));
  return [[NSString alloc] initWithBytes:markdown.data()
                                  length:markdown.size()
                                encoding:NSUTF8StringEncoding] ?: @"";
}

struct MarkdownBlockSpacingConfig {
  CGFloat marginTop = 0;
  CGFloat marginBottom = 0;
};

struct MarkdownLayoutSpacingConfig {
  MarkdownBlockSpacingConfig blockquote;
  MarkdownBlockSpacingConfig codeBlock;
  MarkdownBlockSpacingConfig fallback;
  MarkdownBlockSpacingConfig heading[7];
  MarkdownBlockSpacingConfig list;
  MarkdownBlockSpacingConfig paragraph;
  MarkdownBlockSpacingConfig table;
  MarkdownBlockSpacingConfig thematicBreak;
};

static CGFloat numberValueForKey(NSDictionary *dictionary, NSString *key)
{
  id value = dictionary[key];
  return [value respondsToSelector:@selector(doubleValue)] ? (CGFloat)[value doubleValue] : 0;
}

static MarkdownBlockSpacingConfig blockSpacingConfigFromDictionary(id value)
{
  MarkdownBlockSpacingConfig spacing;
  if ([value isKindOfClass:NSDictionary.class]) {
    NSDictionary *dictionary = (NSDictionary *)value;
    spacing.marginTop = numberValueForKey(dictionary, @"marginTop");
    spacing.marginBottom = numberValueForKey(dictionary, @"marginBottom");
  }
  return spacing;
}

static MarkdownLayoutSpacingConfig layoutSpacingConfigFromJson(NSString *json)
{
  MarkdownLayoutSpacingConfig config;
  if (json.length == 0) {
    return config;
  }

  NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding];
  if (data == nil) {
    return config;
  }

  id parsed = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  if (![parsed isKindOfClass:NSDictionary.class]) {
    return config;
  }

  NSDictionary *root = (NSDictionary *)parsed;
  id blockSpacingValue = root[@"blockSpacing"];
  if (![blockSpacingValue isKindOfClass:NSDictionary.class]) {
    return config;
  }

  NSDictionary *blockSpacing = (NSDictionary *)blockSpacingValue;
  config.blockquote = blockSpacingConfigFromDictionary(blockSpacing[@"blockquote"]);
  config.codeBlock = blockSpacingConfigFromDictionary(blockSpacing[@"codeBlock"]);
  config.fallback = blockSpacingConfigFromDictionary(blockSpacing[@"fallback"]);
  config.list = blockSpacingConfigFromDictionary(blockSpacing[@"list"]);
  config.paragraph = blockSpacingConfigFromDictionary(blockSpacing[@"paragraph"]);
  config.table = blockSpacingConfigFromDictionary(blockSpacing[@"table"]);
  config.thematicBreak = blockSpacingConfigFromDictionary(blockSpacing[@"thematicBreak"]);

  id headingValue = blockSpacing[@"heading"];
  if ([headingValue isKindOfClass:NSDictionary.class]) {
    NSDictionary *heading = (NSDictionary *)headingValue;
    for (NSInteger level = 1; level <= 6; level += 1) {
      config.heading[level] = blockSpacingConfigFromDictionary(heading[[NSString stringWithFormat:@"%ld", (long)level]]);
    }
  }

  return config;
}

static std::string stringForNSString(NSString *value)
{
  return value.length == 0 ? std::string() : std::string([value UTF8String] ?: "");
}

static MarkdownBlockSpacingConfig spacingForBlockMetadata(
    const MarkdownLayoutSpacingConfig& config,
    const margelo::nitro::legendapps::markdownparser::RegisteredMarkdownBlockMetadata& metadata)
{
  if (metadata.id.empty()) {
    return config.fallback;
  }

  if (metadata.type == "heading") {
    NSInteger headingLevel = (NSInteger)metadata.headingLevel;
    return headingLevel >= 1 && headingLevel <= 6 ? config.heading[headingLevel] : config.fallback;
  }
  if (metadata.type == "paragraph") {
    return config.paragraph;
  }
  if (metadata.type == "codeBlock") {
    return config.codeBlock;
  }
  if (metadata.type == "quote") {
    return config.blockquote;
  }
  if (metadata.type == "unorderedList" || metadata.type == "orderedList" || metadata.type == "listItem") {
    return config.list;
  }
  if (metadata.type == "thematicBreak") {
    return config.thematicBreak;
  }
  if (
      metadata.type == "table" ||
      metadata.type == "tableHead" ||
      metadata.type == "tableBody" ||
      metadata.type == "tableRow" ||
      metadata.type == "tableHeaderCell" ||
      metadata.type == "tableCell") {
    return config.table;
  }

  return config.fallback;
}

static NSEdgeInsets rowPaddingForBlockIds(
    const MarkdownLayoutSpacingConfig& config,
    NSString *blockId,
    NSString *previousBlockId,
    NSString *nextBlockId)
{
  const auto metadata = margelo::nitro::legendapps::markdownparser::metadataForRegisteredBlockId(stringForNSString(blockId));
  const MarkdownBlockSpacingConfig spacing = spacingForBlockMetadata(config, metadata);
  CGFloat paddingTop = 0;
  if (previousBlockId.length > 0) {
    const auto previousMetadata = margelo::nitro::legendapps::markdownparser::metadataForRegisteredBlockId(stringForNSString(previousBlockId));
    const MarkdownBlockSpacingConfig previousSpacing = spacingForBlockMetadata(config, previousMetadata);
    paddingTop = MAX(previousSpacing.marginBottom, spacing.marginTop);
  }

  CGFloat paddingBottom = nextBlockId.length > 0 ? 0 : spacing.marginBottom;
  return NSEdgeInsetsMake(MAX(0, paddingTop), 0, MAX(0, paddingBottom), 0);
}

static void registerNativeMarkdownProvider()
{
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    ENRMSetNativeImageBaseURLProvider(^NSURL *(NSString *blockId) {
      const std::string path = margelo::nitro::legendapps::markdownparser::pathForRegisteredBlockId(blockId.UTF8String);
      if (path.empty()) return nil;
      NSString *filename = [NSString stringWithUTF8String:path.c_str()];
      return [NSURL fileURLWithPath:filename.stringByDeletingLastPathComponent isDirectory:YES];
    });
    ENRMSetNativeMarkdownProvider(^NSString *(NSString *blockId) {
      return nativeMarkdownForBlockId(blockId);
    });
  });
}

static void collectSelectionTextViews(NSView *view, NSMutableArray<NSTextView *> *result) {
  if (view.hidden) return;
  if ([view isKindOfClass:NSTextView.class]) { [result addObject:(NSTextView *)view]; return; }
  for (NSView *child in view.subviews) collectSelectionTextViews(child, result);
}

@interface RNMarkdownBlockActivationView () <RCTMarkdownBlockActivationViewViewProtocol>
@property (nonatomic, readonly, nullable) id editorInput;
@property (nonatomic, strong, nullable) NSValue *pendingCodeSelection;
- (void)activateEditorWithEvent:(nullable NSEvent *)event;
@end

@interface RNMarkdownEditorHost () <RCTMarkdownEditorHostViewProtocol>
- (void)editorFrameDidChangeForBlockView:(RNMarkdownBlockActivationView *)view;
- (void)installTextSelection;
- (void)setSelectionForMarkdownRange:(NSString *)blockId start:(double)start end:(double)end;

- (void)applyPendingPasteSelection;
- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event forView:(RNMarkdownBlockActivationView *)view;
- (void)didApplyDeferredWordSelectionIn:(NSView *)input;
- (NSUInteger)focusedSelectAllVersion;
- (void)copySelectAllWithVersion:(NSUInteger)version;
@end

static BOOL selectionInputOwnsEditor(NSView *view, NSResponder *editor, BOOL inSelectionInput) {
  if ([view isKindOfClass:RNMarkdownEditorHost.class]) return NO;
  if ([view isKindOfClass:RCTViewComponentView.class] &&
      [((RCTViewComponentView *)view).nativeId isEqual:@"markdown-block-selection-input"]) {
    inSelectionInput = YES;
  }
  if (inSelectionInput && [view isKindOfClass:NSTextField.class]) {
    return ((NSTextField *)view).currentEditor == editor;
  }
  for (NSView *child in view.subviews) {
    if (selectionInputOwnsEditor(child, editor, inSelectionInput)) return YES;
  }
  return NO;
}

static RNMarkdownEditorHost *focusedSelectAllHost(NSView *view) {
  if ([view isKindOfClass:RNMarkdownEditorHost.class]) {
    RNMarkdownEditorHost *host = (RNMarkdownEditorHost *)view;
    if ([host focusedSelectAllVersion]) return host;
  }
  for (NSView *child in view.subviews) {
    RNMarkdownEditorHost *host = focusedSelectAllHost(child);
    if (host) return host;
  }
  return nil;
}

#if DEBUG
static NSString *selectAllCopyTestFile(void) {
  NSDictionary *environment = NSProcessInfo.processInfo.environment;
  return [environment[@"IS_TESTING"] isEqual:@"1"] ? environment[@"LEGEND_MARKDOWN_TEST_COPY_FILE"] : nil;
}
#endif

@interface LEMarkdownCopyMenuTarget : NSObject <NSMenuItemValidation>
- (void)copySelection:(NSMenuItem *)item;
@end

@implementation LEMarkdownCopyMenuTarget
- (NSMenuItem *)nativeCopyItem:(NSMenuItem *)item {
  NSMenuItem *copyItem = [item copy];
  copyItem.action = @selector(copy:);
  copyItem.target = nil;
  return copyItem;
}

- (void)copySelection:(NSMenuItem *)item {
  RNMarkdownEditorHost *host = focusedSelectAllHost(NSApp.keyWindow.contentView);
  NSUInteger version = [host focusedSelectAllVersion];
  if (version) {
    [host copySelectAllWithVersion:version];
    return;
  }
#if DEBUG
  if (selectAllCopyTestFile()) return;
#endif
  [NSApp sendAction:@selector(copy:) to:nil from:[self nativeCopyItem:item]];
}

- (BOOL)validateMenuItem:(NSMenuItem *)item {
  if (focusedSelectAllHost(NSApp.keyWindow.contentView)) return YES;
  NSMenuItem *copyItem = [self nativeCopyItem:item];
  id target = [NSApp targetForAction:copyItem.action to:nil from:copyItem];
  if ([target respondsToSelector:@selector(validateMenuItem:)]) {
    return [target validateMenuItem:copyItem];
  }
  if ([target respondsToSelector:@selector(validateUserInterfaceItem:)]) {
    return [target validateUserInterfaceItem:copyItem];
  }
  return target != nil;
}
@end

static void installSelectAllCopyTarget(void) {
  static LEMarkdownCopyMenuTarget *target = [LEMarkdownCopyMenuTarget new];
  for (NSMenuItem *menu in NSApp.mainMenu.itemArray) {
    for (NSMenuItem *item in menu.submenu.itemArray) {
      if (item.action == @selector(copy:) && !item.target && [item.keyEquivalent isEqual:@"c"] &&
          item.keyEquivalentModifierMask == NSEventModifierFlagCommand) {
        item.action = @selector(copySelection:);
        item.target = target;
        return;
      }
    }
  }
}

@implementation RNMarkdownEditorHost {
  NSMapTable<NSString *, RNMarkdownBlockActivationView *> *_activationViews;
  NSString *_activeBlockId;
  NSString *_pasteSelectionBlockId;
  NSString *_pasteSelectionPrefix;
  NSUInteger _pasteSelectionSourceLength;
  NSString *_layoutConfigJson;
  MarkdownLayoutSpacingConfig _layoutSpacingConfig;
  NSScrollView *_observedScrollView;
  id _editorKeyDownMonitor;
  LEMarkdownKeyboardHandoff *_keyboardHandoff;
  LEMarkdownTextSelection *_textSelection;
  double _passageRequestId;
}

+ (void)load
{
  registerNativeMarkdownProvider();
  [NSNotificationCenter.defaultCenter addObserverForName:NSApplicationDidFinishLaunchingNotification
                                                 object:nil queue:nil usingBlock:^(NSNotification *notification) {
    if ([NSBundle.mainBundle.infoDictionary[@"LegendAppId"] isEqual:@"markdown"]) {
      NSMenuItem *formatMenu = [NSApp.mainMenu itemWithTitle:@"Format"];
      if (formatMenu) [NSApp.mainMenu removeItem:formatMenu];
    }
  }];
}

- (instancetype)init
{
  if (self = [super init]) {
    registerNativeMarkdownProvider();
    _props = std::make_shared<const MarkdownEditorHostProps>();
    _activationViews = [NSMapTable strongToWeakObjectsMapTable];
    _keyboardHandoff = [LEMarkdownKeyboardHandoff new];
    [self installEditorKeyDownMonitorIfNeeded];
    [self installTextSelection];
  }
  return self;
}

- (void)viewDidChangeEffectiveAppearance
{
  [super viewDidChangeEffectiveAppearance];
  [_textSelection refreshAppearance];
}

- (void)dealloc
{
  [_textSelection invalidate];
  [self stopObservingScrollView];
  if (_editorKeyDownMonitor != nil) {
    [NSEvent removeMonitor:_editorKeyDownMonitor];
    _editorKeyDownMonitor = nil;
  }
}

- (void)installTextSelection {
  _textSelection = [[LEMarkdownTextSelection alloc] initWithHost:self];
  __weak RNMarkdownEditorHost *weakSelf = self;
  _textSelection.blocks = ^NSArray<LEMarkdownSelectionBlock *> *(BOOL includeNonText) {
    RNMarkdownEditorHost *self = weakSelf;
    if (!self) return @[];
    NSMutableArray *blocks = [NSMutableArray new];
    for (RNMarkdownBlockActivationView *view in self->_activationViews.objectEnumerator) {
      NSMutableArray<NSTextView *> *textViews = [NSMutableArray new];
      collectSelectionTextViews(view, textViews);
      [textViews sortUsingComparator:^NSComparisonResult(NSTextView *left, NSTextView *right) {
        CGFloat a = [left convertRect:left.bounds toView:self].origin.y;
        CGFloat b = [right convertRect:right.bounds toView:self].origin.y;
        return a < b ? NSOrderedAscending : a > b ? NSOrderedDescending : NSOrderedSame;
      }];
      LEMarkdownSelectionBlock *block = [LEMarkdownSelectionBlock new];
      block.blockId = view.blockId; block.index = view.blockIndex; block.view = view;
      block.previousBlockId = view.previousBlockId; block.nextBlockId = view.nextBlockId;
      block.markdown = view.currentMarkdown; block.textViews = textViews;
      const auto metadata = margelo::nitro::legendapps::markdownparser::metadataForRegisteredBlockId(stringForNSString(view.blockId));
      block.type = [NSString stringWithUTF8String:metadata.type.c_str()];
      if (!includeNonText && !textViews.count && ![block.type isEqual:@"codeBlock"]) continue;
      if ([view.blockId isEqual:self->_activeBlockId]) block.input = view.editorInput;
      __weak LEMarkdownSelectionBlock *weakBlock = block;
      block.markdownForRange = ^NSString *(NSRange range) { return markdownFragment(weakBlock, range); };
      [blocks addObject:block];
    }
    return blocks;
  };
  _textSelection.onChange = ^(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion) {
    RNMarkdownEditorHost *self = weakSelf;
    if (self && self->_eventEmitter) std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(self->_eventEmitter)->onTextSelectionChange({.json = stringForNSString(json), .dragging = (bool)dragging, .revision = (double)self->_textSelection.revision, .clearedSelectAllVersion = (double)clearedSelectAllVersion});
  };
  _textSelection.onReveal = ^(NSInteger index, BOOL upwards) {
    RNMarkdownEditorHost *self = weakSelf;
    if (self && self->_eventEmitter) std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(self->_eventEmitter)->onTextSelectionReveal({.index = (double)index, .upwards = (bool)upwards});
  };
  _textSelection.onAction = ^(NSString *action) {
    RNMarkdownEditorHost *self = weakSelf;
    NSString *text = [action isEqual:@"v"] ? [NSPasteboard.generalPasteboard stringForType:NSPasteboardTypeString] ?: @"" : @"";
    if (self && self->_eventEmitter) std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(self->_eventEmitter)->onTextSelectionAction({.action = stringForNSString(action), .text = stringForNSString(text)});
  };
  _textSelection.onVerticalCollapse = ^(NSString *blockId, BOOL upwards, CGFloat preferredX) {
    RNMarkdownEditorHost *self = weakSelf;
    if (self && self->_eventEmitter) std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(self->_eventEmitter)->onTextSelectionVerticalCollapse({.blockId = stringForNSString(blockId), .upwards = (bool)upwards, .preferredX = preferredX});
  };
  _textSelection.onCollapse = ^(NSString *blockId, NSPoint point, NSValue *codeSelection) {
    RNMarkdownEditorHost *self = weakSelf;
    if (!self) return;
    RNMarkdownBlockActivationView *view = [self activationViewForBlockId:blockId];
    if (!view) return;
    NSEvent *event = [NSEvent mouseEventWithType:NSEventTypeLeftMouseDown location:point modifierFlags:0 timestamp:0 windowNumber:self.window.windowNumber context:nil eventNumber:0 clickCount:1 pressure:0];
    [self activateBlockView:view withEvent:event codeSelection:codeSelection];
  };
}

- (void)capturePassage:(double)requestId
{
  NSDictionary *passage = [_textSelection capturePassage];
  auto emitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (emitter) emitter->onPassageCapture({
    .requestId = requestId,
    .blockId = stringForNSString(passage[@"blockId"] ?: @""),
    .markdown = stringForNSString(passage[@"markdown"] ?: @""),
    .renderedText = stringForNSString(passage[@"renderedText"] ?: @""),
    .start = [passage[@"start"] doubleValue],
    .end = [passage[@"end"] doubleValue],
  });
}

- (void)showPassage:(NSString *)json jump:(BOOL)jump requestId:(double)requestId
{
  _passageRequestId = requestId;
  NSDictionary *passage = json.length
      ? [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil]
      : nil;
  if (![_textSelection showPassage:passage jump:jump]) {
    auto emitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
    if (emitter) emitter->onPassageUnavailable({.requestId = requestId});
    return;
  }
  if (!passage || !jump) return;
  __weak RNMarkdownEditorHost *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
    RNMarkdownEditorHost *self = weakSelf;
    if (self && self->_passageRequestId == requestId) [self->_textSelection showPassage:nil jump:NO];
  });
}

- (void)setSelectionAfterMarkdown:(NSString *)blockId markdownPrefix:(NSString *)markdownPrefix
{
  _pasteSelectionBlockId = [blockId copy];
  _pasteSelectionPrefix = [markdownPrefix copy];
  _pasteSelectionSourceLength = 0;
  [self applyPendingPasteSelection];
}

- (void)setSelectionForMarkdownRange:(NSString *)blockId start:(double)start end:(double)end
{
  NSString *markdown = nativeMarkdownForBlockId(blockId);
  NSUInteger last = MIN(markdown.length, MAX(0, end));
  NSUInteger first = MIN(last, MAX(0, start));
  _pasteSelectionBlockId = [blockId copy];
  _pasteSelectionPrefix = [markdown substringToIndex:last];
  _pasteSelectionSourceLength = last - first;
  [self applyPendingPasteSelection];
}

- (void)applyPendingPasteSelection
{
  if (_pasteSelectionBlockId == nil) return;
  id input = [self activationViewForBlockId:_pasteSelectionBlockId].editorInput;
  SEL selector = NSSelectorFromString(@"setSelection:end:");
  if (![input respondsToSelector:selector]) return;
  ENRMInputParser *parser = [ENRMInputParser new];
  NSString *markdown = nativeMarkdownForBlockId(_pasteSelectionBlockId);
  NSInteger selection = [parser parseToPlainTextAndRanges:markdown sourceSelection:_pasteSelectionPrefix.length].selectionOffset;
  NSInteger first = [parser parseToPlainTextAndRanges:markdown sourceSelection:_pasteSelectionPrefix.length - _pasteSelectionSourceLength].selectionOffset;
  _pasteSelectionBlockId = nil;
  _pasteSelectionPrefix = nil;
  _pasteSelectionSourceLength = 0;
  void (*send)(id, SEL, NSInteger, NSInteger) = (void (*)(id, SEL, NSInteger, NSInteger))[input methodForSelector:selector];
  send(input, selector, first, selection);
}

- (void)beginKeyboardHandoff {
  if ([self activeEditorContainsFirstResponder]) [_keyboardHandoff beginFromBlock:_activeBlockId];
}

- (void)cancelKeyboardHandoff {
  NSArray<NSEvent *> *events = [_keyboardHandoff cancel];
  for (NSEvent *event in events.reverseObjectEnumerator) [NSApp postEvent:event atStart:YES];
}

- (void)completeKeyboardHandoff:(NSString *)blockId {
  if (![_activeBlockId isEqualToString:blockId] || ![self activeEditorContainsFirstResponder]) return;
  NSArray<NSEvent *> *events = [_keyboardHandoff finishAtBlock:blockId];
  // Prepend in reverse so queued keys retain their order ahead of newer input.
  for (NSEvent *event in events.reverseObjectEnumerator) [NSApp postEvent:event atStart:YES];
}

- (void)focusTextSelection:(double)revision {
  if (![_textSelection canFocusSelectionForRevision:revision]) return;
  for (NSView *child in self.subviews) {
    if ([child isKindOfClass:RCTViewComponentView.class] &&
        [((RCTViewComponentView *)child).nativeId isEqualToString:@"markdown-block-selection-input"]) {
      callFocus(child);
      return;
    }
  }
}

- (void)writeSelectionClipboard:(NSString *)markdown {
  [NSPasteboard.generalPasteboard clearContents];
  [NSPasteboard.generalPasteboard setString:markdown forType:NSPasteboardTypeString];
}

- (NSUInteger)focusedSelectAllVersion {
  NSUInteger version = _textSelection.selectAllVersion;
  NSWindow *window = self.window;
  if (!version || window != NSApp.keyWindow || !window.firstResponder) return 0;
  for (NSView *child in self.subviews) {
    if (selectionInputOwnsEditor(child, window.firstResponder, NO)) return version;
  }
  return 0;
}

- (void)copySelectAllWithVersion:(NSUInteger)version {
  if (!_eventEmitter) return;
  std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter)->onTextSelectionAction({
    .action = "copySelectAll", .text = std::to_string(version),
  });
}

- (void)writeSelectAllClipboard:(double)version markdown:(NSString *)markdown {
  if (!version || version != [self focusedSelectAllVersion]) return;
#if DEBUG
  NSString *testFile = selectAllCopyTestFile();
  if (testFile) {
    [markdown writeToFile:testFile atomically:YES encoding:NSUTF8StringEncoding error:NULL];
    return;
  }
#endif
  [self writeSelectionClipboard:markdown];
}
- (void)synchronizeActiveBlock:(NSString *)blockId before:(NSString *)before after:(NSString *)after
{
  if (![_activeBlockId isEqualToString:blockId]) return;
  id input = [self activeEditorInput];
  auto emitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (input == nil || !emitter) return;

  NSMutableArray<NSTextView *> *textViews = [NSMutableArray new];
  collectSelectionTextViews(input, textViews);
  NSTextView *textView = textViews.firstObject;
  if (textView == nil || textView.hasMarkedText) return;

  SEL currentMarkdownSelector = NSSelectorFromString(@"currentMarkdown");
  SEL setValue = NSSelectorFromString(@"setValuePreservingSelection:");
  SEL setSelection = NSSelectorFromString(@"setSelection:end:");
  if (![input respondsToSelector:currentMarkdownSelector] ||
      ![input respondsToSelector:setValue] || ![input respondsToSelector:setSelection]) return;
  NSString *(*readMarkdown)(id, SEL) = (decltype(readMarkdown))[input methodForSelector:currentMarkdownSelector];
  if (![readMarkdown(input, currentMarkdownSelector) isEqualToString:before]) return;

  const NSRange selection = textView.selectedRange;
  NSString *previousText = [textView.string copy];
  NSClipView *clipView = _observedScrollView.contentView;
  const NSPoint scroll = clipView.bounds.origin;
  void (*writeMarkdown)(id, SEL, NSString *) = (decltype(writeMarkdown))[input methodForSelector:setValue];
  writeMarkdown(input, setValue, after);
  NSString *nextText = textView.string;
  NSUInteger start = 0;
  NSUInteger previousEnd = previousText.length;
  NSUInteger nextEnd = nextText.length;
  while (start < previousEnd && start < nextEnd &&
         [previousText characterAtIndex:start] == [nextText characterAtIndex:start]) start++;
  while (previousEnd > start && nextEnd > start &&
         [previousText characterAtIndex:previousEnd - 1] == [nextText characterAtIndex:nextEnd - 1]) {
    previousEnd--;
    nextEnd--;
  }
  const auto mapOffset = [=](NSUInteger offset) {
    if (offset < start) return offset;
    if (offset >= previousEnd) return MIN(nextText.length, nextEnd + offset - previousEnd);
    return MIN(offset, nextEnd);
  };
  const NSUInteger selectionStart = mapOffset(selection.location);
  const NSUInteger selectionEnd = mapOffset(NSMaxRange(selection));
  if (!NSEqualRanges(textView.selectedRange, NSMakeRange(selectionStart, selectionEnd - selectionStart))) {
    void (*writeSelection)(id, SEL, NSInteger, NSInteger) = (decltype(writeSelection))[input methodForSelector:setSelection];
    writeSelection(input, setSelection, selectionStart, selectionEnd);
  }
  if (clipView != nil) [clipView scrollToPoint:scroll];

  emitter->onActiveBlockSynchronized({
    .blockId = std::string(blockId.UTF8String ?: ""),
    .before = std::string(before.UTF8String ?: ""),
    .after = std::string(after.UTF8String ?: ""),
  });
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args {
  RCTMarkdownEditorHostHandleCommand(self, commandName, args);
}

- (void)registerActivationView:(RNMarkdownBlockActivationView *)view
{
  if (view.blockId.length == 0) {
    return;
  }
  [_activationViews setObject:view forKey:view.blockId];
  [_textSelection refresh];
  if (_activeBlockId != nil && [_activeBlockId isEqualToString:view.blockId]) {
    [self observeScrollViewForBlockView:view];
    [self setBlockView:view contentsHidden:YES];
    [view activateEditorWithEvent:nil];
    // JS already chose this block. A delayed begin event would look like a new
    // pointer activation and could undo a more recent navigation command.
    [self emitEditorFrameChangeForBlockView:view];
  }
}

- (void)unregisterActivationView:(RNMarkdownBlockActivationView *)view
{
  if (view.blockId.length == 0) {
    return;
  }
  RNMarkdownBlockActivationView *registered = [_activationViews objectForKey:view.blockId];
  if (registered == view) {
    [self setBlockView:view contentsHidden:NO];
    [_activationViews removeObjectForKey:view.blockId];
    [_textSelection refresh];
  }
}

- (nullable RNMarkdownBlockActivationView *)findActivationViewWithBlockId:(NSString *)blockId
                                                                    inView:(NSView *)view
{
  RNMarkdownBlockActivationView *matchedView = nil;
  if ([view isKindOfClass:RNMarkdownBlockActivationView.class]) {
    RNMarkdownBlockActivationView *activationView = (RNMarkdownBlockActivationView *)view;
    if ([activationView.blockId isEqualToString:blockId]) {
      matchedView = activationView;
    }
  }

  if (matchedView == nil) {
    for (NSView *subview in view.subviews) {
      matchedView = [self findActivationViewWithBlockId:blockId inView:subview];
      if (matchedView != nil) {
        break;
      }
    }
  }

  return matchedView;
}

- (nullable RNMarkdownBlockActivationView *)activationViewForBlockId:(NSString *)blockId
{
  if (blockId.length == 0) {
    return nil;
  }

  RNMarkdownBlockActivationView *view = [_activationViews objectForKey:blockId];
  if (view == nil) {
    // Activation views can mount before their blockId prop is applied, so registration
    // may be missing until a programmatic focus change asks for the target block.
    view = [self findActivationViewWithBlockId:blockId inView:self];
    if (view != nil) {
      [_activationViews setObject:view forKey:blockId];
    }
  }
  return view;
}

- (nullable RNMarkdownBlockActivationView *)activeBlockView
{
  if (_activeBlockId.length == 0) {
    return nil;
  }
  return [self activationViewForBlockId:_activeBlockId];
}

- (id)activeEditorInput
{
  return [self activeBlockView].editorInput;
}

- (nullable NSScrollView *)scrollViewForBlockView:(RNMarkdownBlockActivationView *)view
{
  NSView *ancestor = view.superview;
  while (ancestor != nil) {
    if ([ancestor isKindOfClass:NSScrollView.class]) {
      return (NSScrollView *)ancestor;
    }
    ancestor = ancestor.superview;
  }
  return nil;
}

- (void)stopObservingScrollView
{
  if (_observedScrollView == nil) {
    return;
  }
  [[NSNotificationCenter defaultCenter] removeObserver:self
                                                  name:NSViewBoundsDidChangeNotification
                                                object:_observedScrollView.contentView];
  _observedScrollView = nil;
}

- (void)observeScrollViewForBlockView:(RNMarkdownBlockActivationView *)view
{
  NSScrollView *scrollView = [self scrollViewForBlockView:view];
  if (_observedScrollView == scrollView) {
    return;
  }

  [self stopObservingScrollView];
  _observedScrollView = scrollView;
  if (_observedScrollView == nil) {
    return;
  }

  _observedScrollView.contentView.postsBoundsChangedNotifications = YES;
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(activeScrollViewBoundsDidChange:)
                                               name:NSViewBoundsDidChangeNotification
                                             object:_observedScrollView.contentView];
}

- (BOOL)activeEditorContainsFirstResponder
{
  id editorInput = [self activeEditorInput];
  if (editorInput == nil || ![editorInput isKindOfClass:NSView.class]) {
    return NO;
  }

  NSView *editorView = (NSView *)editorInput;
  if (editorView.hidden || editorView.window == nil) {
    return NO;
  }

  NSResponder *firstResponder = editorView.window.firstResponder;
  if (firstResponder == editorView) {
    return YES;
  }
  return [firstResponder isKindOfClass:NSView.class] && [(NSView *)firstResponder isDescendantOf:editorView];
}

- (void)emitBackspaceAtStart
{
  if (_activeBlockId.length == 0) {
    return;
  }

  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (!eventEmitter) {
    return;
  }

  eventEmitter->onBackspaceAtStart({
    .blockId = std::string([_activeBlockId UTF8String] ?: ""),
  });
}

- (void)emitDeleteAtEnd
{
  if (_activeBlockId.length == 0) {
    return;
  }

  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (!eventEmitter) {
    return;
  }

  eventEmitter->onDeleteAtEnd({
    .blockId = std::string([_activeBlockId UTF8String] ?: ""),
  });
}

- (void)emitEnterPressedWithMarkdownParts:(NSArray<NSString *> *)markdownParts
{
  if (_activeBlockId.length == 0 || markdownParts.count != 2) {
    return;
  }

  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (!eventEmitter) {
    return;
  }

  eventEmitter->onEnterPressed({
    .afterMarkdown = std::string([markdownParts[1] UTF8String] ?: ""),
    .blockId = std::string([_activeBlockId UTF8String] ?: ""),
    .beforeMarkdown = std::string([markdownParts[0] UTF8String] ?: ""),
  });
}

- (void)installEditorKeyDownMonitorIfNeeded
{
  if (_editorKeyDownMonitor != nil) {
    return;
  }

  __weak RNMarkdownEditorHost *weakSelf = self;
  _editorKeyDownMonitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskKeyDown
                                                                 handler:^NSEvent *_Nullable(NSEvent *event) {
    RNMarkdownEditorHost *strongSelf = weakSelf;
    if (strongSelf != nil && event.window == strongSelf.window && [strongSelf->_keyboardHandoff enqueue:event]) return nil;
    if (strongSelf == nil || ![strongSelf activeEditorContainsFirstResponder]) return event;
    if (strongSelf->_textSelection.hasSelection) {
      // AppKit can still have the drag's origin as first responder when the first key arrives.
      if ((event.window ?: NSApp.keyWindow) == strongSelf.window) {
        [strongSelf focusTextSelection:strongSelf->_textSelection.revision];
      }
      return event;
    }

    if (LEMarkdownMenuHandlesHistoryKey(NSApp.mainMenu, event)) {
      [strongSelf->_keyboardHandoff beginFromBlock:strongSelf->_activeBlockId];
      return event;
    }

    id editorInput = [strongSelf activeEditorInput];
    NSRange selection = callSelectedRange(editorInput);
    if (event.keyCode == 51) {
      NSInteger headingPrefixLength = hangingPrefixLengthForMarkdown([[strongSelf activeBlockView] currentMarkdown]);
      BOOL isAtStart = selection.length == 0 && (
        headingPrefixLength > 0
          ? selection.location <= (NSUInteger)headingPrefixLength
          : selection.location == 0
      );
      if (!isAtStart) {
        return event;
      }

      [strongSelf emitBackspaceAtStart];
      return nil;
    }

    if (event.keyCode == 117 && selection.length == 0) {
      NSArray<NSString *> *markdownParts = callMarkdownSplitAtSelectedRange(editorInput);
      BOOL isAtEnd = markdownParts != nil && [markdownParts[1] length] == 0;
      if (isAtEnd) {
        [strongSelf emitDeleteAtEnd];
        return nil;
      }
    }

    BOOL isPlainEnter = (event.keyCode == 36 || event.keyCode == 76) &&
      (event.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagOption | NSEventModifierFlagControl | NSEventModifierFlagShift)) == 0;
    RNMarkdownBlockActivationView *activeBlockView = [strongSelf activeBlockView];
    NSString *markdown = [activeBlockView currentMarkdown];
    if (isPlainEnter && selection.length == 0) {
      NSArray<NSString *> *markdownParts = callMarkdownSplitAtSelectedRange(editorInput);
      if (markdownParts != nil) {
        const auto metadata = margelo::nitro::legendapps::markdownparser::metadataForRegisteredBlockId(
          std::string([activeBlockView.blockId UTF8String] ?: ""));
        BOOL isList = metadata.type == "orderedList" || metadata.type == "unorderedList";
        BOOL isCodeBoundary = metadata.type == "codeBlock" &&
          ([markdownParts[0] length] == 0 || [markdownParts[1] length] == 0);
        ENRMBlockRange *cursorList = [editorInput respondsToSelector:@selector(listBlockForCursorParagraph)]
          ? [editorInput listBlockForCursorParagraph] : nil;
        NSString *retainedList = isList && cursorList != nil
          ? LEMarkdownListBeforeExit(markdownParts[0], markdownParts[1], cursorList.level) : nil;
        // The rich editor continues a newly typed list before the document has
        // multiple lines. Hand off only when its empty item is ready to exit.
        if (cursorList != nil && retainedList == nil) return event;
        if (retainedList != nil || isCodeBoundary || shouldInterceptStructuralEnterForBlock(activeBlockView.blockId, markdown)) {
          [strongSelf->_keyboardHandoff beginFromBlock:activeBlockView.blockId];
          [strongSelf emitEnterPressedWithMarkdownParts:retainedList != nil ? @[retainedList, @""] : markdownParts];
          return nil;
        }
      }
    }

    return event;
  }];
}

- (void)setBlockView:(nullable RNMarkdownBlockActivationView *)view contentsHidden:(BOOL)contentsHidden
{
  if (view == nil) {
    return;
  }
  [view setContentsHidden:contentsHidden];
}

- (NSEdgeInsets)rowPaddingForActivationView:(RNMarkdownBlockActivationView *)view
{
  if (view == nil) {
    return NSEdgeInsetsMake(0, 0, 0, 0);
  }
  return rowPaddingForBlockIds(_layoutSpacingConfig, view.blockId, view.previousBlockId, view.nextBlockId);
}

- (CGFloat)rowHeightForActivationView:(RNMarkdownBlockActivationView *)view contentHeight:(CGFloat)contentHeight
{
  NSEdgeInsets padding = [self rowPaddingForActivationView:view];
  return MAX(0, contentHeight) + MAX(0, padding.top) + MAX(0, padding.bottom);
}

- (void)showActiveBlockContents
{
  RNMarkdownBlockActivationView *view = [self activeBlockView];
  [self setBlockView:view contentsHidden:NO];
  if (view && _textSelection.selectAllVersion) [_textSelection refresh];
}

- (nullable NSView *)editorSuperviewForBlockView:(RNMarkdownBlockActivationView *)view
{
  return view.superview;
}

- (NSRect)editorFrameForBlockView:(RNMarkdownBlockActivationView *)view
                       inSuperview:(NSView *)editorSuperview
{
  if (editorSuperview == nil || view.window == nil) {
    return NSZeroRect;
  }

  NSRect frame = [view convertRect:view.contentBounds toView:editorSuperview];
  id editorInput = view.editorInput;
  if (editorInput != nil) {
    CGFloat measuredHeight = measuredInputHeight(editorInput, frame.size.width);
    frame.size.height = measuredHeight > 0 ? measuredHeight : frame.size.height;
  }
  return frame;
}

- (void)emitBeginEditingForBlockView:(RNMarkdownBlockActivationView *)view
{
  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (!eventEmitter) {
    return;
  }

  NSView *editorSuperview = [self editorSuperviewForBlockView:view];
  NSRect frame = editorSuperview == nil ? NSZeroRect : [self editorFrameForBlockView:view inSuperview:editorSuperview];
  eventEmitter->onBeginEditing({
    .blockId = std::string([view.blockId UTF8String] ?: ""),
    .height = frame.size.height,
    .markdown = std::string([[view currentMarkdown] UTF8String] ?: ""),
    .rowHeight = [self rowHeightForActivationView:view contentHeight:frame.size.height],
    .width = frame.size.width,
    .x = frame.origin.x,
    .y = frame.origin.y,
  });
}

- (void)emitEditorFrameChangeForBlockView:(RNMarkdownBlockActivationView *)view
{
  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  if (!eventEmitter) {
    return;
  }

  NSView *editorSuperview = [self editorSuperviewForBlockView:view];
  NSRect frame = editorSuperview == nil ? NSZeroRect : [self editorFrameForBlockView:view inSuperview:editorSuperview];
  eventEmitter->onEditorFrameChange({
    .blockId = std::string([view.blockId UTF8String] ?: ""),
    .height = frame.size.height,
    .markdown = std::string([[view currentMarkdown] UTF8String] ?: ""),
    .rowHeight = [self rowHeightForActivationView:view contentHeight:frame.size.height],
    .width = frame.size.width,
    .x = frame.origin.x,
    .y = frame.origin.y,
  });
}

- (void)editorFrameDidChangeForBlockView:(RNMarkdownBlockActivationView *)view
{
  [self applyPendingPasteSelection];
  [_textSelection refresh];
  if (view == nil || _activeBlockId.length == 0 || ![_activeBlockId isEqualToString:view.blockId]) {
    return;
  }
  [self emitEditorFrameChangeForBlockView:view];
}

- (void)activeScrollViewBoundsDidChange:(NSNotification *)notification
{
  [_textSelection refresh];
  RNMarkdownBlockActivationView *view = [self activeBlockView];
  if (view != nil) {
    [self emitEditorFrameChangeForBlockView:view];
  }
}

- (void)activateBlockView:(RNMarkdownBlockActivationView *)view withEvent:(NSEvent *)event codeSelection:(nullable NSValue *)codeSelection
{
  if (view.blockId.length == 0) {
    return;
  }

  if (_activeBlockId != nil && ![_activeBlockId isEqualToString:view.blockId]) {
    [self showActiveBlockContents];
  }

  view.pendingCodeSelection = codeSelection ?: [_textSelection codeSelectionForBlock:view.blockId atPoint:event.locationInWindow clickCount:event.clickCount];
  _activeBlockId = [view.blockId copy];
  [self setBlockView:view contentsHidden:YES];
  [self observeScrollViewForBlockView:view];
  [view activateEditorWithEvent:event];
  [self emitBeginEditingForBlockView:view];
}

- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event forView:(RNMarkdownBlockActivationView *)view
{
  return [self activeBlockView] == view && [_textSelection prepareDeferredPointerActivation:event];
}

- (void)didApplyDeferredWordSelectionIn:(NSView *)input
{
  [_textSelection didApplyDeferredWordSelectionIn:input];
}

- (BOOL)handleMarkdownPaste:(NSString *)markdown fromInput:(id)input
{
  if (input != [self activeEditorInput] || _eventEmitter == nullptr || !markdownContainsLineBreak(markdown)) {
    return NO;
  }
  NSArray<NSString *> *parts = callMarkdownSplitAtSelectedRange(input);
  if (parts.count != 2) {
    return NO;
  }
  auto eventEmitter = std::static_pointer_cast<const MarkdownEditorHostEventEmitter>(_eventEmitter);
  eventEmitter->onPasteMarkdown({
    .afterMarkdown = stringForNSString(parts[1]),
    .blockId = stringForNSString(_activeBlockId),
    .beforeMarkdown = stringForNSString(parts[0]),
    .text = stringForNSString(markdown),
  });
  return YES;
}

- (void)clearActiveEditor
{
  [_keyboardHandoff cancel];
  [self showActiveBlockContents];
  [self stopObservingScrollView];
  _activeBlockId = nil;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps = *std::static_pointer_cast<MarkdownEditorHostProps const>(_props);
  const auto &newViewProps = *std::static_pointer_cast<MarkdownEditorHostProps const>(props);
  if (oldViewProps.textSelectionJson != newViewProps.textSelectionJson ||
      oldViewProps.textSelectionRevision != newViewProps.textSelectionRevision) {
    [_textSelection applySelectionJSON:[NSString stringWithUTF8String:newViewProps.textSelectionJson.c_str()]
        revision:newViewProps.textSelectionRevision];
  }
  if (oldViewProps.selectAllPaintVersion != newViewProps.selectAllPaintVersion) {
    [_textSelection applySelectAllVersion:newViewProps.selectAllPaintVersion replacingVersion:oldViewProps.selectAllPaintVersion];
    if (_textSelection.selectAllVersion) installSelectAllCopyTarget();
  }

  NSString *nextLayoutConfigJson = [NSString stringWithUTF8String:newViewProps.markdownLayoutConfigJson.c_str()];
  if (_layoutConfigJson == nil || ![_layoutConfigJson isEqualToString:nextLayoutConfigJson]) {
    _layoutConfigJson = [nextLayoutConfigJson copy];
    _layoutSpacingConfig = layoutSpacingConfigFromJson(_layoutConfigJson);
  }

  NSString *nextActiveBlockId = [NSString stringWithUTF8String:newViewProps.activeBlockId.c_str()];
  NSString *nextActiveBlockMarkdown = [NSString stringWithUTF8String:newViewProps.activeBlockMarkdown.c_str()];
  BOOL activeBlockIdChanged = oldViewProps.activeBlockId != newViewProps.activeBlockId;
  if (nextActiveBlockId.length == 0) {
    if (_activeBlockId != nil) {
      [self clearActiveEditor];
    }
  } else if (_activeBlockId == nil || ![_activeBlockId isEqualToString:nextActiveBlockId]) {
    RNMarkdownBlockActivationView *view = [self activationViewForBlockId:nextActiveBlockId];
    if (view != nil) {
      [self showActiveBlockContents];
      _activeBlockId = [nextActiveBlockId copy];
      [self setBlockView:view contentsHidden:YES];
      [self observeScrollViewForBlockView:view];
      [view activateEditorWithEvent:nil];
      [self emitEditorFrameChangeForBlockView:view];
    } else {
      _activeBlockId = [nextActiveBlockId copy];
      [self stopObservingScrollView];
    }
  }

  if (activeBlockIdChanged && nextActiveBlockId.length == 0) {
    [self clearActiveEditor];
  }

  if (
    nextActiveBlockId.length > 0 &&
    oldViewProps.activeBlockMarkdown != newViewProps.activeBlockMarkdown &&
    (!activeBlockIdChanged || nextActiveBlockMarkdown.length > 0) &&
    (_activeBlockId == nil || [_activeBlockId isEqualToString:nextActiveBlockId])
  ) {
    id editorInput = [self activeEditorInput];
    if (editorInput != nil) {
      callSetBlockStyleMarkdown(editorInput, nextActiveBlockMarkdown);
      callSetHangingMarkdownPrefixLength(editorInput, hangingPrefixLengthForMarkdown(nextActiveBlockMarkdown));
    }
  }

  if (oldViewProps.markdownLayoutConfigJson != newViewProps.markdownLayoutConfigJson && _activeBlockId != nil) {
    RNMarkdownBlockActivationView *view = [self activeBlockView];
    if (view != nil) {
      [self emitEditorFrameChangeForBlockView:view];
    }
  }

  [super updateProps:props oldProps:oldProps];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  [_textSelection refresh];

  if (_activeBlockId != nil) {
    RNMarkdownBlockActivationView *view = [self activeBlockView];
    if (view != nil) {
      [self emitEditorFrameChangeForBlockView:view];
    }
  }
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_textSelection invalidate];
  _passageRequestId = 0;
  [self installTextSelection];
  for (RNMarkdownBlockActivationView *view in _activationViews.objectEnumerator) {
    [self setBlockView:view contentsHidden:NO];
  }
  [_activationViews removeAllObjects];
  [self stopObservingScrollView];
  _activeBlockId = nil;
  _pasteSelectionBlockId = nil;
  _pasteSelectionPrefix = nil;
  _pasteSelectionSourceLength = 0;
  _layoutConfigJson = nil;
  _layoutSpacingConfig = MarkdownLayoutSpacingConfig();
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<MarkdownEditorHostComponentDescriptor>();
}

@end

@implementation RNMarkdownBlockActivationView {
  NSString *_registeredBlockId;
  __weak RNMarkdownEditorHost *_registeredHost;
  BOOL _contentsHidden;
  BOOL _interactiveContents;
  RCTUIView<RCTComponentViewProtocol> *_editorInput;
  NSEvent *_pendingActivationEvent;
  BOOL _focusesInWindow;
}

- (instancetype)init
{
  if (self = [super init]) {
    registerNativeMarkdownProvider();
    _props = std::make_shared<const MarkdownBlockActivationViewProps>();
    _blockId = @"";
    _contentsHidden = NO;
    _nextBlockId = @"";
    _previousBlockId = @"";
  }
  return self;
}

- (NSRect)contentBounds
{
  NSRect bounds = self.bounds;
  RNMarkdownEditorHost *host = [self editorHost];
  NSEdgeInsets padding = host == nil ? NSEdgeInsetsMake(0, 0, 0, 0) : [host rowPaddingForActivationView:self];
  CGFloat topPadding = MAX(0, padding.top);
  CGFloat bottomPadding = MAX(0, padding.bottom);
  CGFloat verticalPadding = MIN(NSHeight(bounds), topPadding + bottomPadding);
  NSRect contentBounds = bounds;
  contentBounds.size.height = MAX(0, NSHeight(bounds) - verticalPadding);
  contentBounds.origin.y += self.isFlipped ? topPadding : bottomPadding;
  return contentBounds;
}

- (void)resetCursorRects
{
  [super resetCursorRects];
  [self addCursorRect:self.bounds cursor:NSCursor.IBeamCursor];
}

- (void)applyContentsHidden
{
  BOOL shouldHideContentSubviews = _contentsHidden && _editorInput != nil;
  for (NSView *subview in self.subviews) {
    BOOL isEditor = subview == _editorInput;
    subview.hidden = isEditor ? !_contentsHidden : shouldHideContentSubviews;
  }
}

- (void)setContentsHidden:(BOOL)contentsHidden
{
  if (_contentsHidden == contentsHidden) {
    return;
  }
  _contentsHidden = contentsHidden;
  [self applyContentsHidden];
}

- (NSString *)currentMarkdown
{
  if (_blockId.length == 0) {
    return @"";
  }

  return nativeMarkdownForBlockId(_blockId);
}

- (id)editorInput
{
  return _editorInput;
}

- (BOOL)preservesSelectionOnBlurForEnrichedInput:(NSView *)input
{
  return input == _editorInput;
}

- (void)configureEditorInput
{
  if (_editorInput == nil) {
    return;
  }

  NSString *markdown = [self currentMarkdown];
  callSetBlockStyleMarkdown(_editorInput, markdown);
  callSetHangingMarkdownPrefixLength(_editorInput, hangingPrefixLengthForMarkdown(markdown));
}

- (void)activateEditorWithEvent:(nullable NSEvent *)event
{
  if (_editorInput == nil) {
    if (event != nil) _pendingActivationEvent = event;
    return;
  }

  RNMarkdownEditorHost *host = [self editorHost];
  NSEvent *pointerEvent = event ?: _pendingActivationEvent;
  BOOL deferredWord = event == nil && pointerEvent.clickCount > 1;
  _pendingActivationEvent = nil;
  NSValue *codeSelection = self.pendingCodeSelection;
  self.pendingCodeSelection = nil;
  if (deferredWord && ![host prepareDeferredPointerActivation:pointerEvent forView:self]) return;

  [self configureEditorInput];
  _editorInput.hidden = NO;
  // An editor activated off-window, such as in a window's startup tree, focuses after it joins a window.
  if (self.window == nil || _focusesInWindow) _focusesInWindow = YES;
  else callFocus(_editorInput);
  [host applyPendingPasteSelection];

  if (pointerEvent == nil) return;
  if (codeSelection != nil) {
    SEL selector = NSSelectorFromString(@"setSelection:end:");
    void (*send)(id, SEL, NSInteger, NSInteger) = (void (*)(id, SEL, NSInteger, NSInteger))[_editorInput methodForSelector:selector];
    NSRange range = codeSelection.rangeValue;
    send(_editorInput, selector, range.location, NSMaxRange(range));
  } else {
    NSPoint selectionPoint = pointerEvent.locationInWindow;
    NSPoint localPoint = [self convertPoint:selectionPoint fromView:nil];
    NSRect contentBounds = self.contentBounds;
    if (NSHeight(contentBounds) > 0) {
      localPoint.y = MIN(MAX(localPoint.y, NSMinY(contentBounds)), NSMaxY(contentBounds));
      selectionPoint = [self convertPoint:localPoint toView:nil];
    }
    callSetSelectionForWindowPoint(_editorInput, selectionPoint, pointerEvent.clickCount);
  }
  if (deferredWord) [host didApplyDeferredWordSelectionIn:_editorInput];
}

- (void)mountChildComponentView:(RCTUIView<RCTComponentViewProtocol> *)childComponentView
                          index:(NSInteger)index
{
  [super mountChildComponentView:childComponentView index:index];
  if (isEnrichedMarkdownInput(childComponentView)) {
    _editorInput = childComponentView;
    [_editorInput setPostsFrameChangedNotifications:YES];
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(editorInputFrameDidChange:)
                                                 name:NSViewFrameDidChangeNotification
                                               object:_editorInput];
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(editorInputContentSizeDidChange:)
                                                 name:ENRMMarkdownTextInputContentSizeDidChangeNotification
                                               object:_editorInput];
    [self configureEditorInput];
    [self activateEditorWithEvent:nil];
  }
  [self applyContentsHidden];
}

- (void)unmountChildComponentView:(RCTUIView<RCTComponentViewProtocol> *)childComponentView
                            index:(NSInteger)index
{
  if (childComponentView == _editorInput) {
    [[NSNotificationCenter defaultCenter] removeObserver:self
                                                    name:NSViewFrameDidChangeNotification
                                                  object:_editorInput];
    [[NSNotificationCenter defaultCenter] removeObserver:self
                                                    name:ENRMMarkdownTextInputContentSizeDidChangeNotification
                                                  object:_editorInput];
    _editorInput = nil;
  }
  // We own the child's visibility while editing. Fabric can recycle that
  // child independently, so restore it before it leaves this activation view.
  childComponentView.hidden = NO;
  [super unmountChildComponentView:childComponentView index:index];
  [self applyContentsHidden];
}

- (void)dealloc
{
  if (_editorInput != nil) {
    [[NSNotificationCenter defaultCenter] removeObserver:self
                                                    name:NSViewFrameDidChangeNotification
                                                  object:_editorInput];
    [[NSNotificationCenter defaultCenter] removeObserver:self
                                                    name:ENRMMarkdownTextInputContentSizeDidChangeNotification
                                                  object:_editorInput];
  }
}

- (void)editorInputFrameDidChange:(NSNotification *)notification
{
  RNMarkdownEditorHost *host = [self editorHost];
  if (host != nil) {
    [host editorFrameDidChangeForBlockView:self];
  }
}

- (void)editorInputContentSizeDidChange:(NSNotification *)notification
{
  if (notification.object != _editorInput) {
    return;
  }

  RNMarkdownEditorHost *host = [self editorHost];
  if (host != nil) {
    [host editorFrameDidChangeForBlockView:self];
  }
}

- (nullable RNMarkdownEditorHost *)editorHost
{
  NSView *view = self.superview;
  while (view != nil) {
    if ([view isKindOfClass:RNMarkdownEditorHost.class]) {
      return (RNMarkdownEditorHost *)view;
    }
    view = view.superview;
  }
  return nil;
}

- (void)registerWithHostIfNeeded
{
  RNMarkdownEditorHost *host = [self editorHost];
  if (host == nil || self.blockId.length == 0) {
    return;
  }
  if (_registeredHost == host && [_registeredBlockId isEqualToString:self.blockId]) {
    return;
  }
  [self unregisterFromHost];
  _registeredHost = host;
  [host registerActivationView:self];
  _registeredBlockId = [self.blockId copy];
}

- (void)unregisterFromHost
{
  RNMarkdownEditorHost *host = _registeredHost;
  if (host != nil && _registeredBlockId.length > 0) {
    NSString *currentBlockId = self.blockId;
    self.blockId = _registeredBlockId;
    [host unregisterActivationView:self];
    self.blockId = currentBlockId;
  }
  _registeredBlockId = nil;
  _registeredHost = nil;
  _pendingActivationEvent = nil;
  self.pendingCodeSelection = nil;
}

- (void)viewWillMoveToSuperview:(nullable NSView *)newSuperview
{
  [super viewWillMoveToSuperview:newSuperview];
  if (newSuperview == nil) {
    [self unregisterFromHost];
  }
}

- (void)viewDidMoveToSuperview
{
  [super viewDidMoveToSuperview];
  [self registerWithHostIfNeeded];
}

- (void)viewDidMoveToWindow
{
  [super viewDidMoveToWindow];
  // Fabric can attach an already assembled subtree. Its rows do not receive
  // another superview callback when their ancestor finally reaches the host.
  if (self.window != nil) {
    [self registerWithHostIfNeeded];
    if (_focusesInWindow) {
      _focusesInWindow = NO;
      // After the call that attached the view, which may restore the window's previous responder.
      dispatch_async(dispatch_get_main_queue(), ^{
        if (self.window) callFocus(self->_editorInput);
      });
    }
  } else {
    [self unregisterFromHost];
  }
}

- (void)layout
{
  [super layout];
  // A recycled row can register before its rich-text descendants are mounted.
  // Retry pending keyboard navigation and selection geometry after layout.
  [[self editorHost] editorFrameDidChangeForBlockView:self];
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newViewProps = *std::static_pointer_cast<MarkdownBlockActivationViewProps const>(props);

  NSString *nextBlockId = [NSString stringWithUTF8String:newViewProps.blockId.c_str()];
  _interactiveContents = newViewProps.interactiveContents;
  self.blockIndex = (NSInteger)newViewProps.blockIndex;
  if (![_blockId isEqualToString:nextBlockId]) {
    [self setContentsHidden:NO];
    [self unregisterFromHost];
    _blockId = [nextBlockId copy];
    [self registerWithHostIfNeeded];
  }
  self.nextBlockId = [NSString stringWithUTF8String:newViewProps.nextBlockId.c_str()];
  self.previousBlockId = [NSString stringWithUTF8String:newViewProps.previousBlockId.c_str()];
  [self setContentsHidden:newViewProps.contentsHidden];
  if (_contentsHidden) {
    [self configureEditorInput];
  }

  [super updateProps:props oldProps:oldProps];

}

- (void)mouseDown:(NSEvent *)event
{
  if (_interactiveContents) {
    [super mouseDown:event];
    return;
  }
  RNMarkdownEditorHost *host = [self editorHost];
  // A click on a view drawn over this row, such as the floating toolbar, reaches
  // here through the responder chain; it must not activate the row underneath.
  NSView *hitView = [self.window.contentView.superview hitTest:event.locationInWindow];
  if (host == nil || (hitView != nil && ![hitView isDescendantOf:self])) {
    [super mouseDown:event];
    return;
  }

  [host activateBlockView:self withEvent:event codeSelection:nil];
}

- (nullable NSView *)hitTest:(NSPoint)point
{
  NSView *hitView = [super hitTest:point];
  if (hitView == nil) {
    return nil;
  }
  if (_interactiveContents || (_contentsHidden && _editorInput != nil && !_editorInput.hidden)) {
    return hitView;
  }
  for (NSView *view = hitView; view != nil && view != self; view = view.superview) {
    if ([view isKindOfClass:NSControl.class] ||
        [view isKindOfClass:NSClassFromString(@"ENRMVideoContainerView")]) {
      return hitView;
    }
    if ([view isKindOfClass:EnrichedMarkdown.class] || [view isKindOfClass:EnrichedMarkdownText.class]) {
      // Preserve the renderer's native ownership of links, tasks, spoilers and images.
      CGPoint rendererPoint = [view convertPoint:point fromView:self.superview];
      if ([(RCTViewComponentView *)view touchEventEmitterAtPoint:rendererPoint] == nullptr) {
        return hitView;
      }
    }
  }
  return self;
}

- (void)prepareForRecycle
{
  _interactiveContents = NO;
  [self unregisterFromHost];
  [super prepareForRecycle];
  [self setContentsHidden:NO];
  _blockId = @"";
  _blockIndex = 0;
  _nextBlockId = @"";
  _previousBlockId = @"";
  _editorInput = nil;
  _focusesInWindow = NO;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<MarkdownBlockActivationViewComponentDescriptor>();
}

@end

#import <AppKit/AppKit.h>

NS_ASSUME_NONNULL_BEGIN
@interface LEMarkdownSelectionBlock : NSObject
@property (nonatomic, copy) NSString *blockId;
@property (nonatomic) NSInteger index;
@property (nonatomic) CGFloat bottomPadding;
@property (nonatomic, copy) NSString *markdown;
@property (nonatomic, copy) NSString *type;
@property (nonatomic, copy, nullable) NSString *previousBlockId;
@property (nonatomic, copy, nullable) NSString *nextBlockId;
@property (nonatomic, copy) NSArray<NSTextView *> *textViews;
@property (nonatomic, weak, nullable) id input;
@property (nonatomic, weak) NSView *view;
/** Serialize a rendered UTF-16 range; geometry never indexes Markdown source. */
@property (nonatomic, copy) NSString *(^markdownForRange)(NSRange range);
@end

/** Document-owned endpoints and gesture lifetime, independent of recycled rows. */
@interface LEMarkdownTextSelection : NSObject
- (instancetype)initWithHost:(NSView *)host;
/** Set the host window to use when synthesised test events carry no window (windowNumber=0). */
@property (nonatomic, weak, nullable) NSWindow *testEventWindow;
@property (nonatomic, readonly) BOOL hasSelection;
@property (nonatomic, readonly) NSUInteger revision;
@property (nonatomic, readonly) NSUInteger selectAllVersion;
@property (nonatomic, copy) NSArray<LEMarkdownSelectionBlock *> *(^blocks)(BOOL includeNonText);
@property (nonatomic, copy) void (^onChange)(NSString *json, BOOL dragging, NSUInteger clearedSelectAllVersion);
@property (nonatomic, copy) void (^onReveal)(NSInteger index, BOOL upwards);
@property (nonatomic, copy) void (^onAction)(NSString *action);
@property (nonatomic, copy) void (^onVerticalCollapse)(NSString *blockId, BOOL upwards, CGFloat preferredX);
@property (nonatomic, copy) void (^onCollapse)(NSString *blockId, NSPoint windowPoint, NSValue *_Nullable codeSelection);
- (void)setSelectionJSON:(NSString *)json;
- (void)applySelectAllVersion:(NSUInteger)version replacingVersion:(NSUInteger)previousVersion;
- (void)applySelectionJSON:(NSString *)json revision:(double)revision;
- (BOOL)canFocusSelectionForRevision:(double)revision;
- (BOOL)prepareDeferredPointerActivation:(NSEvent *)event;
- (void)didApplyDeferredWordSelectionIn:(NSView *)input;
- (nullable NSValue *)codeSelectionForBlock:(NSString *)blockId atPoint:(NSPoint)point clickCount:(NSInteger)clickCount;
- (nullable NSDictionary *)capturePassage;
- (BOOL)showPassage:(nullable NSDictionary *)passage jump:(BOOL)jump;
- (void)refresh;
- (void)refreshAppearance;
- (void)invalidate;
@end
NS_ASSUME_NONNULL_END

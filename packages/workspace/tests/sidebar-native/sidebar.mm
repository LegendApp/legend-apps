// Drives the installed (patched) Spark RNSidebar, compiled unmodified against the stand-in headers here.
// Invariant: only the user's scrolling, or a changed inset, moves the rows. Clicking one never does.
#import "sidebar/RNSidebar.h"
#include <cstdio>
#include <memory>
#include <string>
using namespace facebook::react;
@implementation RCTViewComponentView
- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps { _props = props; }
- (void)updateLayoutMetrics:(const LayoutMetrics &)metrics oldLayoutMetrics:(const LayoutMetrics &)old { self.frame = metrics.frame; }
- (void)mountChildComponentView:(NSView<RCTComponentViewProtocol> *)child index:(NSInteger)index { [self addSubview:child]; }
- (void)unmountChildComponentView:(NSView<RCTComponentViewProtocol> *)child index:(NSInteger)index { [child removeFromSuperview]; }
- (void)layoutSubviews {}
- (void)prepareForRecycle {}
@end

static int failures = 0;
static NSOutlineView *Table(RNSidebar *sidebar) { return [sidebar valueForKey:@"tableView"]; }
static NSScrollView *Scroll(RNSidebar *sidebar) { return [sidebar valueForKey:@"scrollView"]; }
// Where a row is drawn inside the sidebar, which is what the user sees move.
static CGFloat RowY(RNSidebar *sidebar, NSInteger row) { return NSMinY([Table(sidebar) convertRect:[Table(sidebar) rectOfRow:row] toView:sidebar]); }
static void Layout(RNSidebar *sidebar) {
  [sidebar updateLayoutMetrics:LayoutMetrics{CGRectMake(0, 0, 240, 300), LayoutDirection::LeftToRight} oldLayoutMetrics:LayoutMetrics{}];
  [sidebar.window layoutIfNeeded];
}
static RNSidebarItem *Item(RNSidebar *sidebar, NSInteger index, std::shared_ptr<SidebarItemProps> props) {
  RNSidebarItem *item = [RNSidebarItem new];
  [item updateProps:props oldProps:nullptr];
  [sidebar mountChildComponentView:item index:index];
  return item;
}
static std::shared_ptr<SidebarItemProps> Row(NSInteger index) {
  auto props = std::make_shared<SidebarItemProps>();
  props->itemId = "row" + std::to_string(index); props->selectable = true; props->rowHeight = 24;
  return props;
}
static void Expect(RNSidebar *sidebar, CGFloat expected, const char *list, const char *step) {
  [sidebar.window layoutIfNeeded];
  CGFloat actual = RowY(sidebar, 25);
  if (actual == expected) return;
  std::fprintf(stderr, "FAIL %s list moved %+.1f pt after %s\n", list, actual - expected, step);
  failures++;
}

// A Markdown-style sidebar: inset list of React rows. `inset` is what AppKit sets after mount to fit the window.
static void Check(const char *list, CGFloat inset, CGFloat scrolled) {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 240, 300) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
  RNSidebar *sidebar = [RNSidebar new];
  auto props = std::make_shared<SidebarProps>();
  props->listStyle = SidebarListStyle::Inset; props->defaultRowHeight = 24; props->selectedIdsJson = R"(["row0"])";
  [sidebar updateProps:props oldProps:nullptr];
  for (NSInteger index = 0; index < 60; index++) Item(sidebar, index, Row(index));
  [window.contentView addSubview:sidebar];
  Layout(sidebar);
  Scroll(sidebar).contentInsets = NSEdgeInsetsMake(inset, 0, 0, 0);
  [Scroll(sidebar).contentView scrollToPoint:NSMakePoint(0, scrolled - inset)];
  [Scroll(sidebar) reflectScrolledClipView:Scroll(sidebar).contentView];
  [window layoutIfNeeded];
  const CGFloat start = RowY(sidebar, 25);

  auto update = [&](auto change, const char *step) {
    auto next = std::make_shared<SidebarProps>(*props);
    change(*next);
    [sidebar updateProps:next oldProps:props];
    props = next;
    Expect(sidebar, start, list, step);
  };
  // A click: AppKit selects the row, then React answers with the new selection.
  const NSInteger clicked = [Table(sidebar) rowsInRect:Table(sidebar).visibleRect].location + 2;
  [Table(sidebar) selectRowIndexes:[NSIndexSet indexSetWithIndex:clicked] byExtendingSelection:NO];
  Expect(sidebar, start, list, "the click");
  update([&](SidebarProps &p) { p.selectedIdsJson = "[\"row" + std::to_string(clicked) + "\"]"; p.selectionRevision++; }, "the controlled selection");
  update([](SidebarProps &p) { p.selectionRevision++; }, "a repeated selection");
  update([](SidebarProps &p) { p.contextHighlightEnabled = false; }, "an unrelated prop");
  // Opening the file can re-render, add and remove rows below.
  RNSidebarItem *added = Item(sidebar, 60, Row(60));
  Expect(sidebar, start, list, "a row mounting");
  [sidebar unmountChildComponentView:added index:60];
  Expect(sidebar, start, list, "a row unmounting");
  Layout(sidebar);
  Expect(sidebar, start, list, "another layout");

  // A view moved in the tree is re-inserted with null oldProps.
  [sidebar updateProps:props oldProps:nullptr];
  Expect(sidebar, start, list, "a re-insert");
}

// A caller's contentInsetTop (Spark Settings passes one) is fitted by AppKit on attach; updates keep that fit.
static void CheckExplicitInset() {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 240, 300) styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskFullSizeContentView backing:NSBackingStoreBuffered defer:NO];
  RNSidebar *sidebar = [RNSidebar new];
  auto props = std::make_shared<SidebarProps>();
  props->contentInsetTop = 66;
  [sidebar updateProps:props oldProps:nullptr];
  [window.contentView addSubview:sidebar];
  Layout(sidebar);
  const CGFloat fitted = Scroll(sidebar).contentInsets.top;
  auto next = std::make_shared<SidebarProps>(*props); next->selectionRevision++;
  [sidebar updateProps:next oldProps:props];
  if (fitted == 66 || Scroll(sidebar).contentInsets.top != fitted) { std::fprintf(stderr, "FAIL explicit inset: fitted %.1f, then %.1f\n", fitted, Scroll(sidebar).contentInsets.top); failures++; }
}

int main() { @autoreleasepool {
  [NSApplication sharedApplication];
  Check("unscrolled", 4, 0);
  Check("scrolled", 4, 400);
  CheckExplicitInset();
  if (failures) return 1;
  std::puts("Sidebar rows stay put through clicks and updates");
} }

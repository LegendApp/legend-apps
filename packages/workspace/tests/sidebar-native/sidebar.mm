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

static void Fail(const char *message, double actual) { std::fprintf(stderr, "FAIL %s (%.1f)\n", message, actual); failures++; }

// A Markdown-style file tree as `items`: the outline draws and recycles the rows itself, so a large folder makes only
// the visible cells. A SidebarItem draws its section header; a click on a folder row or its chevron reports a toggle;
// a right-click on an item row reports through the sidebar; the menu target is outlined.
static void CheckItemRows() {
  NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 240, 300) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
  RNSidebar *sidebar = [RNSidebar new];
  auto emitter = std::make_shared<SidebarEventEmitter>();
  sidebar->_eventEmitter = emitter;
  std::string json = R"([{"id":"/repo","title":"repo","selectable":false},)"
    R"({"id":"/repo/src","title":"src","selectable":false,"disclosure":"collapsed","disclosureColor":"#888888","indent":-6,"symbol":"folder","symbolColor":"#0a84ff"})";
  for (int index = 0; index < 1000; index++) {
    json += R"(,{"id":"/repo/f)" + std::to_string(index) + R"(.md","title":"f)" + std::to_string(index) + R"(.md","selectable":true,"color":"#112233","disclosure":"none","indent":10,"symbol":"doc.text"})";
  }
  json += "]";
  auto props = std::make_shared<SidebarProps>();
  props->listStyle = SidebarListStyle::Inset; props->defaultRowHeight = 24; props->itemsJson = json; props->selectedIdsJson = R"(["/repo/f3.md"])";
  [sidebar updateProps:props oldProps:nullptr];
  auto header = std::make_shared<SidebarItemProps>();
  header->itemId = "/repo"; header->rowHeight = 18;
  RNSidebarItem *headerView = Item(sidebar, 0, header);
  [window.contentView addSubview:sidebar];
  Layout(sidebar);
  NSOutlineView *table = Table(sidebar);

  if (table.numberOfRows != 1002) Fail("item rows", table.numberOfRows);
  if ([table rectOfRow:0].size.height != 18 || headerView.superview != [table viewAtColumn:0 row:0 makeIfNecessary:NO]) Fail("the SidebarItem draws its row", [table rectOfRow:0].size.height);
  if (table.selectedRow != 5) Fail("selected item row", table.selectedRow);
  __block NSInteger rowViews = 0;
  [table enumerateAvailableRowViewsUsingBlock:^(NSTableRowView *, NSInteger) { rowViews++; }];
  if (rowViews > 20) Fail("cells made for a 300 pt list of 1002 rows", rowViews);

  NSTableCellView *folder = [table viewAtColumn:0 row:1 makeIfNecessary:NO];
  NSImageView *chevron = [folder valueForKey:@"disclosureView"], *symbol = [folder valueForKey:@"symbolView"];
  // Chevron centered in a 16 pt column from the indent, symbol in the next 16 pt column, title 5 pt after it.
  if (NSMinX(chevron.frame) != -3 || chevron.hidden || NSWidth(chevron.frame) != 10) Fail("chevron x", NSMinX(chevron.frame));
  if (NSMinX(symbol.frame) != 11 || NSWidth(symbol.frame) != 14 || symbol.hidden) Fail("symbol x", NSMinX(symbol.frame));
  if (NSMinX(folder.textField.frame) != 31) Fail("title x", NSMinX(folder.textField.frame));
  NSTableCellView *file = [table viewAtColumn:0 row:2 makeIfNecessary:NO];
  if (!((NSImageView *)[file valueForKey:@"disclosureView"]).hidden || NSMinX(file.textField.frame) != 47) Fail("file title x", NSMinX(file.textField.frame));
  NSColor *color = [file.textField.textColor colorUsingColorSpace:NSColorSpace.sRGBColorSpace];
  if (fabs(color.redComponent - 0x11 / 255.0) > 0.001 || fabs(color.blueComponent - 0x33 / 255.0) > 0.001) Fail("label color", color.redComponent);
  if (![chevron.accessibilityLabel isEqualToString:@"Expand src"]) Fail("chevron accessibility label", 0);

  // VoiceOver's press on the chevron and a click on the row both report the other state; a file row reports none.
  [chevron accessibilityPerformPress];
  [table scrollRowToVisible:1];
  NSRect folderRect = [table convertRect:[table rectOfRow:1] toView:nil];
  NSPoint inFolder = NSMakePoint(NSMidX(folderRect), NSMidY(folderRect));
  auto click = [&](NSEventType type, NSPoint point) {
    return [NSEvent mouseEventWithType:type location:point modifierFlags:0 timestamp:0 windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:1 pressure:1];
  };
  // The table's action after a click; the app run (not this harness) checks that AppKit sends it.
  for (NSNumber *row in @[@1, @3]) {
    [table setValue:row forKey:@"clickedRow"];
    [NSApp sendAction:table.action to:table.target from:table];
  }
  if (emitter->expansions != std::vector<std::string>{"+/repo/src", "+/repo/src"}) Fail("folder toggles", emitter->expansions.size());

  // Right-clicks: item rows report through the sidebar, the SidebarItem row reports its own.
  [table rightMouseUp:click(NSEventTypeRightMouseUp, inFolder)];
  NSRect headerRect = [table convertRect:[table rectOfRow:0] toView:nil];
  [table rightMouseUp:click(NSEventTypeRightMouseUp, NSMakePoint(NSMidX(headerRect), NSMidY(headerRect)))];
  if (emitter->contextMenus != std::vector<std::string>{"/repo/src"}) Fail("item row context menus", emitter->contextMenus.size());
  if (table.selectedRow != 5) Fail("a right-click keeps the selection", table.selectedRow);

  auto next = std::make_shared<SidebarProps>(*props); next->contextMenuTargetId = "/repo/src";
  [sidebar updateProps:next oldProps:props];
  if (![[[table rowViewAtRow:1 makeIfNecessary:NO] valueForKey:@"menuTarget"] boolValue]) Fail("menu target outlined", 0);
  auto cleared = std::make_shared<SidebarProps>(*next); cleared->contextMenuTargetId = "";
  [sidebar updateProps:cleared oldProps:next];
  if ([[[table rowViewAtRow:1 makeIfNecessary:NO] valueForKey:@"menuTarget"] boolValue]) Fail("menu target cleared", 0);

  // Scrolling to the end reuses cells rather than making one per row.
  [table scrollRowToVisible:1001];
  [window layoutIfNeeded];
  rowViews = 0;
  [table enumerateAvailableRowViewsUsingBlock:^(NSTableRowView *, NSInteger) { rowViews++; }];
  if (rowViews > 30) Fail("cells after scrolling to the end", rowViews);
  NSTableCellView *last = [table viewAtColumn:0 row:1001 makeIfNecessary:NO];
  if (![last.textField.stringValue isEqualToString:@"f999.md"]) Fail("last row title", 0);
}

int main() { @autoreleasepool {
  [NSApplication sharedApplication];
  Check("unscrolled", 4, 0);
  Check("scrolled", 4, 400);
  CheckExplicitInset();
  CheckItemRows();
  if (failures) return 1;
  std::puts("Sidebar rows stay put through clicks and updates");
} }

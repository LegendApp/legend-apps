#if __has_include(<RNDesktopApp/SparkLifecycle.h>)
#import <RNDesktopApp/SparkLifecycle.h>

@interface RNMarkdownMenuStartup : NSObject <SparkStartupPlugin>
@end

@implementation RNMarkdownMenuStartup

- (void)prepareApplication
{
  for (NSMenuItem *root in NSApp.mainMenu.itemArray) {
    NSMenu *menu = root.submenu;
    if (!menu) continue;
    BOOL isViewMenu = [menu indexOfItemWithTarget:nil andAction:@selector(toggleFullScreen:)] >= 0;
    BOOL isEditMenu = [menu indexOfItemWithTarget:nil andAction:NSSelectorFromString(@"undo:")] >= 0;
    for (NSMenuItem *item in menu.itemArray) {
      SEL action = item.action;
      BOOL viewCommand = isViewMenu && (action == @selector(toggleToolbarShown:) ||
          action == @selector(runToolbarCustomizationPalette:) || action == @selector(toggleSidebar:) || item.isSeparatorItem);
      BOOL nativeFind = isEditMenu && item.submenu && [item.submenu indexOfItemWithTarget:nil andAction:@selector(performFindPanelAction:)] >= 0;
      if (viewCommand || nativeFind) [menu removeItem:item];
    }
  }
}

@end
#endif

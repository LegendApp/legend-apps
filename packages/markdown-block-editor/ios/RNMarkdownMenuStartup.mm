#if __has_include(<RNDesktopApp/SparkLifecycle.h>)
#import <RNDesktopApp/SparkLifecycle.h>

@interface RNMarkdownMenuStartup : NSObject <SparkStartupPlugin>
@end

@implementation RNMarkdownMenuStartup

- (void)prepareApplication
{
  for (NSMenuItem *root in NSApp.mainMenu.itemArray) {
    NSMenu *menu = root.submenu;
    if (!menu || [menu indexOfItemWithTarget:nil andAction:@selector(toggleFullScreen:)] < 0) continue;

    for (NSMenuItem *item in menu.itemArray) {
      SEL action = item.action;
      if (action == @selector(toggleToolbarShown:) ||
          action == @selector(runToolbarCustomizationPalette:) ||
          action == @selector(toggleSidebar:) ||
          item.isSeparatorItem) {
        [menu removeItem:item];
      }
    }
    break;
  }
}

@end
#endif

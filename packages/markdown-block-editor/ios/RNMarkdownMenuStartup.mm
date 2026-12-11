#if __has_include(<RNDesktopApp/SparkLifecycle.h>)
#import <RNDesktopApp/SparkLifecycle.h>
#import <React/RCTDefines.h>

@interface RNMarkdownMenuStartup : NSObject <SparkStartupPlugin>
@end

@implementation RNMarkdownMenuStartup

- (void)prepareApplication
{
#if RCT_DEV
  // AppKit's Debug popup consumes the right-mouse-up that opens file menus.
  NSUserDefaults *defaults = NSUserDefaults.standardUserDefaults;
  NSMutableDictionary *settings = [[defaults dictionaryForKey:@"RCTDevMenu"] mutableCopy] ?: [NSMutableDictionary new];
  settings[@"secondClickToShow"] = @NO;
  [defaults setObject:settings forKey:@"RCTDevMenu"];
#endif

  for (NSMenuItem *root in NSApp.mainMenu.itemArray) {
    NSMenu *menu = root.submenu;
    if (!menu) continue;
    // Spark's "format" menu fills the template's Format menu in place so the menu bar never lacks it.
    if ([root.title isEqual:@"Format"]) {
      root.identifier = @"format";
      [menu removeAllItems];
    }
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

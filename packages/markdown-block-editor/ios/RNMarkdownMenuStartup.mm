#if __has_include(<RNDesktopApp/SparkLifecycle.h>)
#import <RNDesktopApp/SparkDesktop.h>
#import <React/RCTDefines.h>

extern "C" NSURL *RNStorageApplicationSupportURL(void) __attribute__((weak_import));
extern "C" dispatch_block_t LegendPreparePrecreatedSplitWindow(NSString *, BOOL) __attribute__((weak_import));

@interface RNMarkdownMenuStartup : NSObject <SparkStartupPlugin>
@end

@implementation RNMarkdownMenuStartup {
  BOOL _didFinishLaunching;
  dispatch_block_t _presentEditor;
}

- (void)prepareRestoredEditor
{
  if (!LegendPreparePrecreatedSplitWindow || !RNStorageApplicationSupportURL ||
      SparkSafeMode() || ![SparkLaunchState()[@"instance"] isEqual:@"primary"]) return;
  for (NSString *argument in NSProcessInfo.processInfo.arguments) {
    if ([argument hasPrefix:@"--markdown-e2e="] || [argument isEqual:@"--markdown-new-document"]) return;
  }

  // stageMarkdownWindowSession writes the focused editor last. Read only the
  // session here, leaving document loading and window ownership to the app.
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    NSURL *url = [RNStorageApplicationSupportURL() URLByAppendingPathComponent:@"open-windows.json"];
    NSData *data = url ? [NSData dataWithContentsOfURL:url] : nil;
    id session = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    if (![session isKindOfClass:NSArray.class]) return;
    NSDictionary *front = [session lastObject];
    if (![front isKindOfClass:NSDictionary.class]) return;
    NSString *identifier = front[@"id"];
    if (![identifier isKindOfClass:NSString.class] || identifier.length > 100 ||
        [identifier rangeOfString:@"^markdown-editor(-[1-9][0-9]*)?$" options:NSRegularExpressionSearch].location == NSNotFound) return;
    BOOL collapsed = ![front[@"sidebarOpen"] isEqual:@YES];
    dispatch_async(dispatch_get_main_queue(), ^{
      dispatch_block_t present = LegendPreparePrecreatedSplitWindow(identifier, collapsed);
      if (!present) return;
      if (self->_didFinishLaunching) present();
      else self->_presentEditor = present;
    });
  });
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification
{
  _didFinishLaunching = YES;
  if (_presentEditor) {
    _presentEditor();
    _presentEditor = nil;
  }
}

- (void)prepareApplication
{
  // AppKit suppresses the opening animation during restoration. Only orderFront needs to wait.
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(applicationDidFinishLaunching:)
                                            name:NSApplicationDidFinishLaunchingNotification object:NSApp];
  [self prepareRestoredEditor];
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

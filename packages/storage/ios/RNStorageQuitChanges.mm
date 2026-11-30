#import "RNStorageQuitChanges.h"

BOOL RNStorageWriteText(NSURL *url, NSString *value)
{
  if (![NSFileManager.defaultManager createDirectoryAtURL:url.URLByDeletingLastPathComponent
                             withIntermediateDirectories:YES attributes:nil error:nil]) {
    return NO;
  }
  return [value writeToURL:url atomically:YES encoding:NSUTF8StringEncoding error:nil];
}

#if TARGET_OS_OSX
#import <AppKit/AppKit.h>

@implementation RNStorageQuitChanges {
  id _observer;
}

- (void)stageSnapshot:(NSString *)text atURL:(NSURL *)snapshot drafts:(NSArray<NSURL *> *)drafts
{
  NSParameterAssert(NSThread.isMainThread);
  [self clear];
  _observer = [NSNotificationCenter.defaultCenter addObserverForName:NSApplicationWillTerminateNotification
                                                             object:NSApp queue:nil usingBlock:^(NSNotification *note) {
    if (!RNStorageWriteText(snapshot, text)) {
      NSLog(@"Could not save the window session during termination.");
      return;
    }
    NSFileManager *files = NSFileManager.defaultManager;
    for (NSURL *draft in drafts) {
      BOOL directory = NO;
      if ([files fileExistsAtPath:draft.path isDirectory:&directory] && !directory &&
          ![files removeItemAtURL:draft error:nil]) {
        NSLog(@"Could not remove a draft during termination.");
      }
    }
  }];
}

- (void)clear
{
  NSParameterAssert(NSThread.isMainThread);
  if (_observer) {
    [NSNotificationCenter.defaultCenter removeObserver:_observer];
    _observer = nil;
  }
}

- (void)dealloc
{
  if (_observer) [NSNotificationCenter.defaultCenter removeObserver:_observer];
}
@end
#endif

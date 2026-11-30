#import <Foundation/Foundation.h>
#import <TargetConditionals.h>

BOOL RNStorageWriteText(NSURL *url, NSString *value);

#if TARGET_OS_OSX
@interface RNStorageQuitChanges : NSObject
- (void)stageSnapshot:(NSString *)text atURL:(NSURL *)snapshot drafts:(NSArray<NSURL *> *)drafts;
- (void)clear;
@end
#endif

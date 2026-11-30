#import <AppKit/AppKit.h>
#import "RNStorageQuitChanges.h"
#import "SparkQuitCoordinator.h"

static void Write(NSURL *url, NSString *text)
{
  NSCAssert(RNStorageWriteText(url, text), @"failed to seed test file");
}

static NSString *Read(NSURL *url)
{
  return [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil];
}

int main()
{
  @autoreleasepool {
    NSFileManager *files = NSFileManager.defaultManager;
    NSURL *folder = [files.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString];
    NSURL *session = [folder URLByAppendingPathComponent:@"open-windows.json"];
    NSURL *draft = [folder URLByAppendingPathComponent:@"Drafts/Untitled.md"];
    NSURL *unrelated = [folder URLByAppendingPathComponent:@"Drafts/Untitled 2.md"];
    Write(session, @"previous session");
    Write(draft, @"draft must survive a veto");
    Write(unrelated, @"unapproved draft");

    RNStorageQuitChanges *changes = [RNStorageQuitChanges new];
    __block NSNumber *decision;
    __block SparkQuitReply reply;
    SparkQuitCoordinator *coordinator = [[SparkQuitCoordinator alloc] initWithReply:^(BOOL allow) {
      decision = @(allow);
      if (allow) {
        [NSNotificationCenter.defaultCenter postNotificationName:NSApplicationWillTerminateNotification object:NSApp];
      }
    } timeout:0.03];
    [coordinator registerHandler:@"test" handler:^(SparkQuitReply pending) { reply = [pending copy]; }];

    NSCAssert([coordinator requestQuit] == NSTerminateLater, @"quit did not wait for approval");
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:2];
    while (!decision && deadline.timeIntervalSinceNow > 0) {
      [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.01]];
    }
    NSCAssert([decision isEqual:@NO] && reply, @"expected a native quit deadline veto");
    [changes stageSnapshot:@"late session" atURL:session drafts:@[draft]];
    reply(YES);
    NSCAssert([decision isEqual:@NO], @"late approval changed the native quit decision");
    NSCAssert([Read(session) isEqual:@"previous session"] && Read(draft), @"veto changed disk state");

    [changes clear];
    decision = nil;
    reply = nil;
    NSCAssert([coordinator requestQuit] == NSTerminateLater, @"second quit did not wait");
    while (!reply && deadline.timeIntervalSinceNow > 0) {
      [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.001]];
    }
    NSCAssert(reply, @"no second quit guard");
    [changes stageSnapshot:@"accepted session" atURL:session drafts:@[draft]];
    NSCAssert([Read(session) isEqual:@"previous session"] && Read(draft), @"staging changed disk state");
    reply(YES);
    NSCAssert([decision isEqual:@YES] && [Read(session) isEqual:@"accepted session"], @"accepted termination did not write the snapshot");
    NSCAssert(!Read(draft) && [Read(unrelated) isEqual:@"unapproved draft"], @"accepted termination removed the wrong drafts");

    [changes stageSnapshot:@"discarded stage" atURL:session drafts:@[unrelated]];
    [changes clear];
    [NSNotificationCenter.defaultCenter postNotificationName:NSApplicationWillTerminateNotification object:NSApp];
    NSCAssert([Read(session) isEqual:@"accepted session"] && Read(unrelated), @"a cleared stage changed disk state");

    NSURL *invalidSession = [session URLByAppendingPathComponent:@"child"];
    [changes stageSnapshot:@"cannot write under a file" atURL:invalidSession drafts:@[unrelated]];
    [NSNotificationCenter.defaultCenter postNotificationName:NSApplicationWillTerminateNotification object:NSApp];
    NSCAssert([Read(session) isEqual:@"accepted session"] && Read(unrelated), @"failed snapshot write removed data");

    [files removeItemAtURL:folder error:nil];
    NSLog(@"PASS native deadline, late approval, accepted commit, cleared stage and write-failure ordering");
  }
}

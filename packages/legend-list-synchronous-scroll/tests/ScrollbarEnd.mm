#import "../macos/PreparationSource.h"
#include <cassert>

int main() {
    @autoreleasepool {
        NSClipView *clip = [[NSClipView alloc] initWithFrame:NSMakeRect(0, 0, 600, 700)];
        NSView *document = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 600, 24000)];
        clip.documentView = document;
        NSRect target = NSMakeRect(0, 23300, 600, 700);
        legendlist::ScrollerRelease release;
        NSPoint pointer = NSMakePoint(590, 6);

        release.action(NSEventTypeLeftMouseDragged, pointer, 1);
        release.landed = true;
        // The last 24 rows measure 180 points instead of the estimated 60.
        document.frame = NSMakeRect(0, 0, 600, 26880);
        assert(!release.action(NSEventTypeLeftMouseUp, pointer, 1));
        assert(release.retargetEnd(clip, target));
        assert(NSMaxY(target) == 26880);
        assert(!release.retargetEnd(clip, target));

        document.frame = NSMakeRect(0, 0, 600, 27100);
        assert(release.retargetEnd(clip, target));
        assert(NSMaxY(target) == 27100);

        release.queue(NSMakePoint(0, 27900), target.origin);
        document.frame = NSMakeRect(0, 0, 600, 28600);
        assert(!release.retargetEnd(clip, target));
        release.action(NSEventTypeLeftMouseDragged, pointer, .999);
        release.landed = true;
        assert(release.action(NSEventTypeLeftMouseUp, pointer, .999));
        assert(!release.retargetEnd(clip, target));
        assert(NSMaxY(target) == 27100);
    }
}

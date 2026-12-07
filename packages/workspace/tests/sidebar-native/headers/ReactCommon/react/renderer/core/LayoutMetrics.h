#pragma once
#import <CoreGraphics/CoreGraphics.h>
namespace facebook::react {
enum class LayoutDirection { Undefined, LeftToRight, RightToLeft };
struct LayoutMetrics { CGRect frame; LayoutDirection layoutDirection = LayoutDirection::Undefined; };
}

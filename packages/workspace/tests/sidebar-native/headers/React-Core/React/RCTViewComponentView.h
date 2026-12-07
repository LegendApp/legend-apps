#pragma once
// A stand-in for React Native macOS's Fabric base view. sidebar.mm implements it.
#import <AppKit/AppKit.h>
#import <react/renderer/components/RNSparkUISpec/EventEmitters.h>
#import <react/renderer/components/RNSparkUISpec/Props.h>
#import <react/renderer/core/LayoutMetrics.h>
#define RCTUIView NSView
@protocol RCTComponentViewProtocol @end
// Mirrors RCTViewComponentView: it diffs against its own `_props`, never `oldProps`.
@interface RCTViewComponentView : NSView <RCTComponentViewProtocol> {
@public
  facebook::react::Props::Shared _props;
  facebook::react::EventEmitter::Shared _eventEmitter;
}
- (void)updateProps:(facebook::react::Props::Shared const &)props oldProps:(facebook::react::Props::Shared const &)oldProps;
- (void)updateLayoutMetrics:(const facebook::react::LayoutMetrics &)metrics oldLayoutMetrics:(const facebook::react::LayoutMetrics &)old;
- (void)mountChildComponentView:(NSView<RCTComponentViewProtocol> *)child index:(NSInteger)index;
- (void)unmountChildComponentView:(NSView<RCTComponentViewProtocol> *)child index:(NSInteger)index;
- (void)layoutSubviews;
- (void)prepareForRecycle;
@end

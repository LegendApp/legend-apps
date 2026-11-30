import React from 'react';
import { Animated, View } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { _AnimatedRectForTesting as AnimatedRect } from '../MarkdownPaneArea';

const rect = (width: number) => ({ x: 0, y: 0, width, height: 600 });

it("does not remount children when fixedWidth activates or clears", async () => {
  let everUnmounted = false;
  let releaseAnimation: (() => void) | null = null;
  const origParallel = Animated.parallel.bind(Animated);
  jest.spyOn(Animated, 'parallel').mockImplementation((...args: Parameters<typeof Animated.parallel>) => {
    const composite = origParallel(...args);
    const origStart = composite.start.bind(composite);
    composite.start = (cb) => {
      origStart((result) => { releaseAnimation = () => { cb?.(result); }; });
    };
    return composite;
  });
  const Child = () => {
    React.useEffect(() => { return () => { everUnmounted = true; }; }, []);
    return <View testID="child" />;
  };
  const view = await render(<AnimatedRect animate={false} rect={rect(400)}><Child /></AnimatedRect>);
  await act(async () => {});
  expect(everUnmounted).toBe(false);
  view.getByTestId("child");
  await view.rerender(<AnimatedRect animate={true} rect={rect(200)}><Child /></AnimatedRect>);
  await act(async () => {});
  expect(releaseAnimation).not.toBeNull();
  expect(everUnmounted).toBe(false);
  view.getByTestId("child");
  await act(async () => { releaseAnimation?.(); releaseAnimation = null; });
  expect(everUnmounted).toBe(false);
  view.getByTestId("child");
  jest.restoreAllMocks();
  await view.unmount();
});

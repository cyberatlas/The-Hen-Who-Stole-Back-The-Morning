/**
 * Stops Safari from zooming the page. One thumb walking while the other pecks looks
 * like a pinch to an iPad, which ignores the page's own request not to zoom.
 */
export function keepPageStill(target: Window): void {
  const stop = (event: Event) => {
    // If the page is zoomed already, a pinch is the only way back out, so let it through.
    if ((target.visualViewport?.scale ?? 1) > 1.01) return;
    if (event.cancelable) event.preventDefault();
  };
  // Browsers ignore preventDefault here unless told beforehand that it may come.
  const options = { passive: false, capture: true };
  // The gesture events exist only in Safari.
  for (const name of ['gesturestart', 'gesturechange']) target.addEventListener(name, stop, options);
  // Not touchstart: stopping that everywhere could swallow taps on the paper tags.
  target.addEventListener('touchmove', (event) => event.touches.length > 1 && stop(event), options);
  target.addEventListener('dblclick', stop, options);
}

/**
 * Keeps the page from zooming. One thumb walking while the other pecks looks like a
 * pinch to an iPad, which ignores the page's own request not to zoom.
 */
export function keepPageStill(target: Window, surface: HTMLElement): void {
  const stop = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };
  // Browsers ignore preventDefault here unless told beforehand that it may come.
  const options = { passive: false, capture: true };
  // The gesture events exist only in Safari.
  for (const name of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'touchmove']) target.addEventListener(name, stop, options);
  // From the very first finger: once Safari has begun a gesture, nothing can stop it.
  // So taps on the game itself make no `click`. Listen for `pointerup` instead.
  surface.addEventListener('touchstart', stop, options);
  target.addEventListener('touchstart', (event) => event.touches.length > 1 && stop(event), options);

  undoZoom(target);
}

/**
 * The safety net, for a zoom that starts anyway or that Safari remembers from last
 * time: shrink the page by as much as it was enlarged, and put it where the screen is.
 */
function undoZoom(target: Window): void {
  const view = target.visualViewport;
  const { body } = target.document;
  if (!view) return;
  const undo = () => {
    const zoomed = Math.abs(view.scale - 1) > 0.005;
    body.style.transformOrigin = '0 0';
    body.style.transform = zoomed ? `translate(${view.pageLeft}px, ${view.pageTop}px) scale(${1 / view.scale})` : '';
  };
  view.addEventListener('resize', undo);
  view.addEventListener('scroll', undo);
  undo();
}

/** Where a pointer is on the game's own page, whatever `undoZoom` has done to it. */
export function pointOnPage({ clientX, clientY }: { clientX: number; clientY: number }): { x: number; y: number } {
  const { body } = document;
  const { left, top, width } = body.getBoundingClientRect();
  const enlarge = body.offsetWidth / width;
  return { x: (clientX - left) * enlarge, y: (clientY - top) * enlarge };
}

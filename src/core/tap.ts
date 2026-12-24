import { pointOnPage } from './still';

/** A finger that moves further than this, in pixels, is walking and not tapping. */
const STILL = 10;

/** Calls back when a finger or the mouse taps `surface`. Touches there make no `click`: see still.ts. */
export function onTap(surface: HTMLElement, tapped: (at: { x: number; y: number }) => void): void {
  const down = new Map<number, { x: number; y: number }>();
  surface.addEventListener('pointerdown', (event) => down.set(event.pointerId, pointOnPage(event)));
  surface.addEventListener('pointercancel', (event) => down.delete(event.pointerId));
  surface.addEventListener('pointerup', (event) => {
    const from = down.get(event.pointerId);
    down.delete(event.pointerId);
    const at = pointOnPage(event);
    if (from && Math.hypot(at.x - from.x, at.y - from.y) <= STILL) tapped(at);
  });
}

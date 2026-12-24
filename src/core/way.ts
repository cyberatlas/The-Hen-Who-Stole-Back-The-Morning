import type { Way } from '../story/controls';

let way: Way = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
const listeners: ((way: Way) => void)[] = [];

function use(next: Way): void {
  if (next === way) return;
  way = next;
  for (const listener of listeners) listener(way);
}

window.addEventListener('keydown', () => use('keyboard'));
// A mouse says nothing either way: people with a mouse still walk with keys.
window.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse') use('touch');
});

/** Tells `listener` how the player last played, keys or touch: now, and each time it changes. */
export function followWay(listener: (way: Way) => void): void {
  listeners.push(listener);
  listener(way);
}

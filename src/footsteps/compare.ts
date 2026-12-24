import { frameSeconds } from '../core/loop';
import { Sound } from '../core/sound';
import { addSoundTag } from '../core/soundTag';
import { voice, type ReginaldSound } from '../puppet/reginaldVoice';
import { STRIDE } from '../puppet/poses';
import { WALK_SPEED } from '../puppet/walk';
import { Footfall } from './footfall';
import { styles, surfaces, type Style, type Surface } from './styles';
import { Takes } from './takes';
import { Track } from './track';
import { footstep, TAKES } from './voice';

/** The page at steps.html: the styles of footsteps she could have had, and the one she has: Cork band. */

interface Heard {
  style: Style['id'];
  surface: Surface;
  take: number;
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __steps?: { heard: Heard[]; walking(): boolean };
  }
}

const NAMES: Record<Surface, string> = { boards: 'Coop boards', straw: 'Straw', porch: 'Porch', snow: 'Snow' };
/** From her nest to the farmhouse. */
const WHOLE_WALK: Surface[] = ['straw', 'boards', 'snow', 'porch'];
const STEPS_EACH = 10;
/** A light push on the thumb stick. */
const CREEP = 0.5;

const sound = new Sound(window);
const track = new Track(document.querySelector<HTMLCanvasElement>('#track')!);
const status = document.querySelector<HTMLElement>('#status')!;
const controls = document.querySelector<HTMLElement>('#controls')!;
const footfall = new Footfall();
const heard: Heard[] = [];
const takes = new Map(surfaces.map((surface) => [surface, new Takes(TAKES)]));

let travelled = 0;
let creeping = false;
let walk: { style: Style; route: Surface[]; whole: boolean; steps: number; button: HTMLButtonElement } | null = null;

const step = (style: Style, surface: Surface, take: number): Parameters<Sound['playOver']> => [
  `step ${style.id} ${surface} ${take}`,
  (rate) => footstep(style, surface, take, rate),
];
const sing = (name: ReginaldSound): Parameters<Sound['play']> => [name, (rate) => voice(name, rate)];

function button(parent: HTMLElement, label: string, onPress: (button: HTMLButtonElement) => void): HTMLButtonElement {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = label;
  made.addEventListener('click', () => onPress(made));
  parent.append(made);
  return made;
}

function start(style: Style, route: Surface[], pressed: HTMLButtonElement): void {
  const again = walk?.button === pressed;
  stop();
  if (again) return;
  walk = { style, route, whole: route.length > 1, steps: 0, button: pressed };
  pressed.setAttribute('aria-pressed', 'true');
  stopButton.disabled = false;
  arrive(route[0]);
}

function stop(): void {
  walk?.button.setAttribute('aria-pressed', 'false');
  walk = null;
  stopButton.disabled = true;
  status.textContent = 'Tap a ground to hear her walk on it. Tap another at any time to compare.';
}

function arrive(surface: Surface): void {
  track.enter(travelled + STRIDE / 4, surface);
  status.textContent = `${walk!.style.name}: ${NAMES[surface].toLowerCase()}. The numbers show which of the ${TAKES} takes you hear.`;
}

const stopButton = button(controls, 'Stop', stop);
stopButton.disabled = true;
button(controls, 'Walk slowly', (slow) => {
  creeping = !creeping;
  slow.setAttribute('aria-pressed', String(creeping));
}).setAttribute('aria-pressed', 'false');
button(controls, 'Reginald crows', () => {
  sound.answer(...sing('crow')).catch(() => {});
});
addSoundTag(controls, sound, () => {
  sound.answer(...sing('cluck')).catch(() => {});
});

for (const [i, style] of styles.entries()) {
  const section = document.createElement('section');
  const title = document.createElement('h2');
  title.textContent = `${i + 1}. ${style.name}`;
  const motto = document.createElement('p');
  motto.textContent = style.motto;
  const grounds = document.createElement('div');
  grounds.className = 'grounds';
  section.append(title, motto, grounds);
  document.querySelector('#styles')!.append(section);
  for (const surface of surfaces) {
    const made = button(grounds, NAMES[surface], (pressed) => start(style, [surface], pressed));
    made.setAttribute('aria-pressed', 'false');
    made.setAttribute('aria-label', `${style.name}, ${NAMES[surface].toLowerCase()}`);
  }
  const whole = button(grounds, 'Nest to porch', (pressed) => start(style, WHOLE_WALK, pressed));
  whole.setAttribute('aria-pressed', 'false');
  whole.setAttribute('aria-label', `${style.name}, from the nest to the porch`);
}

// Made after the page is drawn, one at a time, so it opens at once and no step is late.
const toMake: (() => void)[] = styles.flatMap((style) =>
  surfaces.flatMap((surface) => Array.from({ length: TAKES }, (_, take) => () => sound.prepare(...step(style, surface, take)))),
);
for (const name of ['cluck', 'crow'] as const) toMake.push(() => sound.prepare(...sing(name)));

let previous = performance.now();
function frame(now: number): void {
  const seconds = frameSeconds(now, previous);
  previous = now;
  const until = performance.now() + 5;
  while (toMake.length && performance.now() < until) toMake.shift()!();

  // She waits for the sound to wake up, so the first step is heard too.
  if (walk && sound.awake) {
    travelled += WALK_SPEED * (creeping ? CREEP : 1) * seconds;
    const foot = footfall.update(travelled);
    if (foot) {
      const { style, route } = walk;
      const surface = route[Math.floor(walk.steps / STEPS_EACH) % route.length];
      const take = takes.get(surface)!.next();
      // One moment for both: the sound, and the print.
      if (sound.playOver(...step(style, surface, take))) heard.push({ style: style.id, surface, take });
      track.step(travelled, foot, surface, take);
      walk.steps += 1;
      if (walk.whole && walk.steps === route.length * STEPS_EACH) stop();
      else {
        const next = route[Math.floor(walk.steps / STEPS_EACH) % route.length];
        if (next !== surface) arrive(next);
      }
    }
  }
  track.draw(travelled);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('test')) {
  window.__steps = { heard, walking: () => walk !== null };
}

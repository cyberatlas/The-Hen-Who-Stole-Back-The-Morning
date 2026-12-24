import type { Random } from '../core/random';
import type { Loop } from './instruments';
import type { Drum } from './tunes';

/** Lets only the middle of a noise through, between two pitches in hertz. */
function between(low: number, high: number, rate: number): (value: number) => number {
  const up = 1 - Math.exp((-2 * Math.PI * high) / rate);
  const down = 1 - Math.exp((-2 * Math.PI * low) / rate);
  let [one, two, floor] = [0, 0, 0];
  return (value) => {
    one += (value - one) * up;
    two += (one - two) * up;
    floor += (two - floor) * down;
    return two - floor;
  };
}

/** Seeds: many tiny ticks, thick at first and then thinning out. */
function seeds(rand: Random, rate: number, perSecond: number, fade: number): (time: number) => number {
  let tick = 0;
  return (time) => {
    if (rand() < (perSecond / rate) * Math.exp(-time / fade)) tick = (0.4 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1);
    tick *= 0.72;
    return tick;
  };
}

/** A full feed sack, slapped: a deep thump, the cloth, and the grain settling. */
function sack(rate: number, rand: Random): (time: number) => number {
  const deep = 78 + rand() * 8;
  const cloth = between(180, 900, rate);
  const grain = seeds(rand, rate, 900, 0.07);
  let turn = 0;
  return (time) => {
    const hertz = deep * (1 + 1.1 * Math.exp(-time / 0.022));
    turn += (2 * Math.PI * hertz) / rate;
    const thump = (Math.sin(turn) + 0.55 * Math.sin(turn * 2.1)) * Math.exp(-time / 0.1);
    return thump + cloth(rand() * 2 - 1) * 3 * Math.exp(-time / 0.022) + (time > 0.02 ? grain(time) * 0.12 : 0);
  };
}

/** A tin scoop, stuck into the seed bin: a short clank and a rush of seeds. */
function scoop(rate: number, rand: Random): (time: number) => number {
  const bend = 1 + (rand() - 0.5) * 0.03;
  const tin = [[840, 0.05, 0.5], [1390, 0.045, 0.45], [2210, 0.035, 0.3], [3480, 0.025, 0.2]].map(
    ([hertz, fade, loud]) => ({ turn: (2 * Math.PI * hertz * bend) / rate, fade, loud: loud * (0.7 + rand() * 0.6), at: rand() * 6 }),
  );
  const rush = between(900, 5200, rate);
  const grain = seeds(rand, rate, 2600, 0.06);
  return (time) => {
    let sound = 0;
    for (const part of tin) sound += Math.sin((part.at += part.turn)) * part.loud * Math.exp(-time / part.fade);
    return sound * 0.6 + rush(rand() * 2 - 1) * 1.6 * Math.exp(-time / 0.045) + grain(time) * 0.5;
  };
}

/** A broom on boards: it swells, flutters as the bristles catch, and is gone. */
function broom(rate: number, rand: Random, seconds: number): (time: number) => number {
  const length = Math.min(0.32, seconds * 0.8);
  const bristles = between(1700, 5200, rate);
  const flutter = 55 + rand() * 30;
  return (time) => {
    const through = time / length;
    const swell = Math.min(1, through / 0.18) * Math.exp(-3.5 * Math.max(0, through - 0.18));
    return bristles(rand() * 2 - 1) * swell * (0.75 + 0.25 * Math.sin(time * flutter * 6.28));
  };
}

const LASTS = 0.45;

/** One hit. No two are alike, because the randomness runs on from one to the next. */
export function beat(drum: Drum, out: Loop, rate: number, at: number, seconds: number, loud: number, rand: Random): void {
  const sound = drum === 'sack' ? sack(rate, rand) : drum === 'scoop' ? scoop(rate, rand) : broom(rate, rand, seconds);
  const start = Math.round(at * rate);
  const count = Math.round(LASTS * rate);
  for (let i = 0; i < count; i++) {
    const edges = Math.min(1, i / (rate * 0.001)) * Math.min(1, (count - i) / 400);
    out[(start + i) % out.length] += sound(i / rate) * loud * edges;
  }
}

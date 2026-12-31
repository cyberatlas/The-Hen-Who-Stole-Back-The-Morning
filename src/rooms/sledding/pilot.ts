import { middle, obstacles, sizes, things } from './course';
import type { Run } from './run';

/** Plays the game by itself, for tests: it steers for the next thing, and hops when it has to. */
export function pilot(run: Run): { push: number; hop: boolean } {
  const next = things.findIndex(({ s }, i) => run.lies(i) && s > run.s);
  const aim = next < 0 ? { s: run.s + 10, x: 0 } : things[next];
  let x = middle(aim.s) + aim.x;
  let hop = false;
  for (const { s, x: at, wide, tall } of obstacles) {
    const away = s - run.s;
    if (away < -0.5 || away > 9 || s > aim.s + 1) continue;
    const from = middle(s) + at;
    const clear = wide + 0.75;
    if (wide > 1) hop ||= away < run.speed * 0.3 && away > 1 && Math.abs(run.x - from) < clear && tall < 1;
    else if (Math.abs(run.x - from) < clear || Math.abs(x - from) < clear) x = from + Math.sign(x - from || 1) * clear;
  }
  const thing = things[next];
  // Hung up out of reach: be at the top of the hop when passing under it.
  if (thing?.high !== undefined && 0.9 + run.tall < thing.high + 0.1) hop ||= thing.s - run.s < run.speed * 0.32 && Math.abs(run.x - x) < sizes[thing.kind].wide + 0.5;
  return { push: Math.max(-1, Math.min(1, (x - run.x) * 1.1 - run.aside * 0.08)), hop: hop && !run.airborne };
}

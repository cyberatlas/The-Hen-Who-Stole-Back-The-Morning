import { MathUtils } from 'three/webgpu';

/**
 * The sledding slope, as data. `s` is how far down the slope something is, and `x` how far to
 * the right of the middle of the track, which winds a little. Down the slope is -z in the world.
 */

/** From the top to the front of the snow heap at the bottom. */
export const LENGTH = 336;
/** Half the width of the track. Beyond it the snow banks up and pushes her back. */
export const HALF = 3.3;
/** Where the scoop waits. */
export const START = 3;

export type Kind =
  | 'potato' | 'boot' | 'cabbage' | 'doorknob' | 'bucket' | 'sock' | 'pumpkin'
  | 'snowman' | 'teapot' | 'reel' | 'pearl' | 'pie' | 'tire' | 'book';

/** Something to scoop up. `high` is how far up it hangs, for what is pegged to a line. */
export interface Thing {
  kind: Kind;
  s: number;
  x: number;
  high?: number;
}

/** Something to steer round or hop over. `wide` is half its width. */
export interface Obstacle {
  kind: 'stump' | 'log' | 'post';
  s: number;
  x: number;
  wide: number;
  tall: number;
}

/** A ramp of packed snow, `s` being its lip. */
export interface Ramp {
  s: number;
  x: number;
  wide: number;
  tall: number;
}

/** How much of the tower each thing takes up, and how far to the side she can still reach it. */
export const sizes: Record<Kind, { tall: number; wide: number }> = {
  potato: { tall: 0.4, wide: 0.36 }, boot: { tall: 0.42, wide: 0.3 }, cabbage: { tall: 0.36, wide: 0.28 }, doorknob: { tall: 0.24, wide: 0.24 },
  bucket: { tall: 0.4, wide: 0.28 }, sock: { tall: 0.16, wide: 0.25 }, pumpkin: { tall: 0.42, wide: 0.32 }, snowman: { tall: 0.6, wide: 0.4 },
  teapot: { tall: 0.36, wide: 0.3 }, reel: { tall: 0.36, wide: 0.24 }, pearl: { tall: 0.74, wide: 0.4 }, pie: { tall: 0.14, wide: 0.32 },
  tire: { tall: 0.22, wide: 0.42 }, book: { tall: 0.13, wide: 0.3 },
};

export const things: readonly Thing[] = [
  { kind: 'potato', s: 20, x: 0 },
  { kind: 'boot', s: 32, x: -1.3 },
  { kind: 'cabbage', s: 44, x: 1.4 },
  { kind: 'doorknob', s: 66, x: 0.6 },
  { kind: 'bucket', s: 94, x: -1 },
  { kind: 'sock', s: 108, x: 0.4, high: 1.35 },
  { kind: 'pumpkin', s: 120, x: 1.7 },
  { kind: 'snowman', s: 131, x: -0.2 },
  { kind: 'sock', s: 147, x: -1, high: 1.75 },
  { kind: 'teapot', s: 162, x: 0.3 },
  { kind: 'reel', s: 179, x: -1.8 },
  { kind: 'pearl', s: 192, x: 1.6 },
  { kind: 'boot', s: 209, x: 1.2 },
  { kind: 'pie', s: 219, x: -1.1 },
  { kind: 'tire', s: 249, x: 0.4 },
  { kind: 'sock', s: 262, x: -0.8, high: 1.35 },
  { kind: 'book', s: 276, x: 1.7 },
  { kind: 'potato', s: 302, x: -0.6 },
];

const stump = (s: number, x: number): Obstacle => ({ kind: 'stump', s, x, wide: 0.42, tall: 0.5 });
const post = (s: number, x: number): Obstacle => ({ kind: 'post', s, x, wide: 0.13, tall: 1.5 });
export const obstacles: readonly Obstacle[] = [
  { kind: 'log', s: 56, x: 0, wide: 2.1, tall: 0.36 },
  stump(85, 1.5),
  stump(113, -0.4),
  stump(155, -2), stump(155, 1.9),
  { kind: 'log', s: 171, x: 1, wide: 2.1, tall: 0.36 },
  post(204, -0.9), post(214, 1), post(224, -0.9),
  stump(269, 0.2),
  { kind: 'log', s: 290, x: -0.8, wide: 2.2, tall: 0.36 },
];

export const ramps: readonly Ramp[] = [
  { s: 77, x: 0, wide: 1.5, tall: 0.75 },
  { s: 142, x: -1, wide: 1.4, tall: 0.8 },
  // The big one, right across.
  { s: 236, x: 0, wide: 3, tall: 1.15 },
];
/** How long a ramp climbs before its lip. */
const CLIMB = 3.6;

/** Where the middle of the track is, sideways, in the world. */
export function middle(s: number): number {
  const winds = MathUtils.smoothstep(s, 10, 50) * (1 - MathUtils.smoothstep(s, LENGTH - 60, LENGTH - 22));
  return winds * (2.6 * Math.sin(s * 0.032) + 1.2 * Math.sin(s * 0.071 + 1));
}

const STEEP = 0.2;
const RUN_OUT = 40;
/** The height of the slope itself, without anything on it. It starts and ends level. */
function fall(s: number): number {
  if (s <= 0) return 0;
  if (s < 8) return (-STEEP * s * s) / 16;
  const level = Math.max(0, Math.min(RUN_OUT, s - (LENGTH - RUN_OUT)));
  return -STEEP * (Math.min(s, LENGTH - RUN_OUT) - 4 + level - (level * level) / (RUN_OUT * 2));
}

/** The height of the snow, `x` being in the world. */
export function ground(x: number, s: number): number {
  const across = x - middle(s);
  const out = Math.max(0, Math.abs(across) - HALF);
  const calm = MathUtils.smoothstep(s, 6, 24) * (1 - MathUtils.smoothstep(s, LENGTH - 30, LENGTH - 12));
  let height = fall(s) + calm * 0.16 * Math.sin(s * 0.21 + across * 0.2) + Math.min(1.5, 0.34 * out ** 1.4) * (0.35 + 0.65 * calm);
  for (const ramp of ramps) {
    const along = s - (ramp.s - CLIMB);
    if (along <= 0 || along > CLIMB + 0.3) continue;
    const up = along < CLIMB ? (along / CLIMB) ** 1.7 : 1 - (along - CLIMB) / 0.3;
    height += ramp.tall * up * (1 - MathUtils.smoothstep(Math.abs(across - ramp.x), ramp.wide, ramp.wide + 0.6));
  }
  return height;
}

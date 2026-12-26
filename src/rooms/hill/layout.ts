import type { Spot } from '../../core/collide';

/** Everybody who climbs the hill. Those drawn as plain shapes have no puppet yet. */
export type GuestName = 'dot' | 'fern' | 'pearl' | 'soot' | 'reginald' | 'june' | 'pockets' | 'brant' | 'owl' | 'tallow';

export interface Seat extends Spot {
  name: GuestName;
  /** How tall, in hens. */
  tall: number;
}

export interface Party {
  /** Seconds of keeping still before they set off. */
  at: number;
  /** Seconds of climbing. */
  climb: number;
  /** How much nearer they come once their candle is out. */
  closer?: number;
  /** The first one carries the candle. */
  seats: Seat[];
}

/** The egg lies on the very top, at 0, 0. Maude comes up from +z, where the camera is. */
export const hill = {
  start: { x: 0.3, z: 7.4, heading: Math.PI },
  bounds: { minX: -3, maxX: 3, minZ: -3, maxZ: 8.4 },
  egg: { radius: 0.36, standing: 0.6, sitting: 0.46, leap: 1.05 },
  /** How near the egg the lantern has to stand before she can put it out. */
  near: 1.9,
  /** Where the lantern is shoved to, out of everybody's way. */
  lampRest: { x: 0.85, z: 1.35 },
  /** How far down the slope they come from. */
  from: 8,
  parties: [
    { at: 9, climb: 4.5, seats: [{ name: 'dot', x: -1.65, z: -0.4, tall: 0.95 }, { name: 'fern', x: -1.75, z: -1.5, tall: 1.4 }, { name: 'pearl', x: -1.85, z: 0.8, tall: 0.95 }] },
    { at: 22, climb: 4.5, seats: [{ name: 'soot', x: 1.7, z: 0.6, tall: 0.95 }] },
    { at: 34, climb: 4.5, seats: [{ name: 'reginald', x: 0.45, z: -1.6, tall: 1.75 }] },
    { at: 46, climb: 4.5, seats: [{ name: 'june', x: 1.02, z: -0.6, tall: 0.85 }, { name: 'pockets', x: 2.2, z: -0.45, tall: 1 }] },
    { at: 58, climb: 4.5, seats: [{ name: 'brant', x: -0.75, z: -1.75, tall: 1.6 }, { name: 'owl', x: 1.55, z: -1.9, tall: 1.5 }] },
    { at: 78, climb: 6.5, closer: 0.3, seats: [{ name: 'tallow', x: -0.88, z: 0.2, tall: 0.86 }] },
  ] satisfies Party[] as Party[],
} as const;

/** How high the ground is: a round top that falls away on every side into the dark. */
export function rise(x: number, z: number): number {
  const away = Math.hypot(x, z);
  const t = Math.min(1, Math.max(0, (away - 1.2) / 19));
  return -5.2 * (1 - (1 - t) ** 2) * t ** 0.35;
}

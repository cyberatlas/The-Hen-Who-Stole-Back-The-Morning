import type { Spot } from '../../core/collide';

/** The rough field. Maude starts at 0, 0 and crosses it towards -z. */
export const field = {
  start: { x: 0, z: 0, heading: Math.PI },
  halfWidth: 6.4,
  /** The first and last ground she can reach. */
  from: 1.6,
  to: -54,
  /** Bundles of corn stalks. Behind one, no light shows. */
  bundles: [{ x: -2.4, z: -11 }, { x: 2.6, z: -21.5 }, { x: -2.8, z: -32 }, { x: 1.8, z: -43 }] satisfies Spot[],
  bundle: { radius: 0.55, hides: 1.75 },
  /** The scarecrow, the end of the crossing. */
  goal: { x: -1.9, z: -52, radius: 2.4 },
  perch: { x: 1.8, z: -53.6, height: 1.7 },
} as const;

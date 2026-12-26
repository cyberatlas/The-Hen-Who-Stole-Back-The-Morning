import type { Spot } from '../../core/collide';
import { ditchPlan } from './ditchLayout';

const [ice] = ditchPlan.course;

/** The field. Maude starts at 0, 0 and crosses it towards -z. */
export const field = {
  start: { x: 0, z: 0, heading: Math.PI },
  halfWidth: 6.4,
  /** The first and last ground she can reach. */
  from: 1.6,
  to: -65,
  /** Bundles of corn stalks. Behind one, no light shows. */
  bundles: [{ x: -2.4, z: -11 }, { x: 2.6, z: -21.5 }, { x: -2.8, z: -32 }, { x: 1.8, z: -43 }] satisfies Spot[],
  bundle: { radius: 0.55, hides: 1.75 },
  /** Near side of the ice, where the crossing ends. Beyond it the field is too open: there the Owl even takes a light that hangs still from a beak. */
  open: ice.z - 1.4,
  ice: { x: ice.x + 0.3, z: ice.z + 1 },
  /** Where the way under the fence is. */
  fence: { x: 0, z: 1.95 },
  /** Stretches of the thief's handprints. Between them the wind has covered the trail. */
  prints: [[[0.2, 1.2], [-0.6, -5], [-1.2, -10]], [[-0.4, -13], [1.2, -20]], [[1, -23.5], [-1.4, -31]], [[-1, -34.5], [0.6, -42]], [[2.6, -49], [2.5, -56]], [[2.3, -58.4], [1.5, -60.7]]],
} as const;

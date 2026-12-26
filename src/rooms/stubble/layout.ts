import type { Spot } from '../../core/collide';
import { ditchPlan } from './ditchLayout';

const [ice] = ditchPlan.course;

/** The field. Maude starts at 0, 0 and crosses it towards -z. */
export const field = {
  start: { x: 0, z: 0, heading: Math.PI },
  halfWidth: 6.4,
  /** The first and last ground she can reach. */
  from: 1.6,
  to: -75.7,
  /** Bundles of corn stalks. Behind one, no light shows. */
  bundles: [{ x: -2.4, z: -11 }, { x: 2.6, z: -21.5 }, { x: -2.8, z: -32 }, { x: 1.8, z: -43 }] satisfies Spot[],
  bundle: { radius: 0.55, hides: 1.75 },
  /** Near side of the ice, where the crossing ends. Beyond it the field is too open: there the Owl even takes a light that hangs still from a beak. */
  open: ice.z - 1.4,
  ice: { x: ice.x + 0.3, z: ice.z + 1 },
  /** Where the way under the fence is. */
  fence: { x: 0, z: 1.95 },
  /** Stretches of the thief's handprints. The wind has covered the ones with a name, until she scratches there. */
  prints: [
    { path: [[0.2, 1.2], [-0.6, -5], [-0.3, -11.3]] },
    { path: [[-0.2, -12.5], [1.2, -20], [0.5, -25.2]], under: 'first' },
    { path: [[0.4, -26.2], [-1.4, -31], [-0.9, -32.6]], under: 'bank' },
    { path: [[-0.8, -33.8], [0.6, -42]], under: 'second' },
    { path: [[2.6, -49], [2.5, -56]] },
    { path: [[2.3, -58.4], [1.9, -60]] },
    { path: [[2.4, -62.6], [0.6, -66], [-0.7, -70.5], [0.2, -75.4]] },
  ] satisfies Stretch[] as Stretch[],
  /** Where to scratch for the trail, out of reach of any bundle. */
  buried: [
    { name: 'first', x: -0.2, z: -12.5 },
    { name: 'bank', x: 0.4, z: -26.5 },
    { name: 'second', x: -0.8, z: -33.8 },
  ] satisfies Buried[] as Buried[],
  /** Snow blown up into a bank, from corn to corn. The trail goes in on one side, and on the other it has to come out. */
  bank: { z: -26.5, half: 1.1, high: 0.6, gap: 0.86 },
  /** The near bank of the frozen creek, where the trail ends. */
  creek: { z: -76, wide: 7.5, near: 3.4 },
};

/** Part of the trail. `under` is the place that hides it. */
export interface Stretch {
  path: [x: number, z: number][];
  under?: BuriedName;
}
export type BuriedName = 'first' | 'bank' | 'second';
export interface Buried extends Spot {
  name: BuriedName;
}

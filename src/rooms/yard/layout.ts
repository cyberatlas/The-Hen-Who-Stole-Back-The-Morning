/**
 * The farm as seen from the coop door, as data. Positions are [x, z] from the middle
 * of the doorway: x runs right, z is negative going away. Far things are built small
 * and close, like a stage set. The yard you can walk in comes in Stage 2.
 */
export type FarPlace = [x: number, z: number];

export const farm = {
  /** The ground rises towards the back, so the far places show above the near ones. */
  rake: { from: 7, to: 46, height: 2.4 },
  /** Where morning rests. Bare tonight. */
  hill: { at: [-4.2, -54] as FarPlace, height: 6.6, spread: 7.5 },
  step: { width: 1.3, depth: 2.75 },
  fence: { z: -12.5, from: -13, to: 14, gate: [-1.3, 1.1] as [number, number], height: 1.05 },
  woodpile: { at: [-3.7, -9.4] as FarPlace, turn: 0.35 },
  truck: { at: [4.1, -10.6] as FarPlace, turn: -0.42 },
  house: { at: [-6.1, -20] as FarPlace, turn: 0.22 },
  barn: { at: [8.2, -29] as FarPlace, turn: -0.2 },
  /** Mr. Tallow's. The only light left burning. */
  elevator: { at: [3.1, -45] as FarPlace, turn: -0.12 },
  stubble: { x: [-2.6, 5] as [number, number], z: [-25, -16] as [number, number], rows: 11, each: 26 },
  scarecrow: { at: [0.5, -19] as FarPlace },
  trees: [
    { at: [7.4, -15] as FarPlace, height: 4.4, seed: 5 },
    { at: [-1.6, -31] as FarPlace, height: 3.4, seed: 11 },
    { at: [-12, -26] as FarPlace, height: 5, seed: 23 },
  ],
  moon: { at: [-4.6, 20] as [x: number, y: number], radius: 2.1 },
  stars: 90,
  sky: { distance: 74, width: 260, height: 70 },
};

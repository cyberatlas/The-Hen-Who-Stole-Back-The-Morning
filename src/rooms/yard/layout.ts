/**
 * The farm outside the coop door, as data. Positions are [x, z] from the middle of the
 * doorway: x runs right, z is negative going away. Maude can walk in the yard, as far as
 * the fence. Beyond it, far things are built small and close, like a stage set.
 */
export type FarPlace = [x: number, z: number];

/** A soft heap of snow. It fades to nothing `wide` and `deep` from its middle. */
export interface Heap {
  at: FarPlace;
  wide: number;
  deep: number;
  high: number;
}

export const farm = {
  /** The ground rises towards the back, so the far places show above the near ones. */
  rake: { from: 8, to: 50, height: 2.4 },
  /** Where morning rests. Bare tonight. */
  hill: { at: [-4.2, -58] as FarPlace, height: 6.6, spread: 7.5 },
  step: { width: 1.3, depth: 2.75 },
  /** The snow shovelled up against the coop, corner by corner. Its funnel shape leads her home to the door. */
  banks: {
    left: [[-0.62, -2.8], [-2.6, -4.1], [-12.4, -5.9]] as FarPlace[],
    right: [[0.62, -2.8], [2.6, -4.1], [11.6, -5.7]] as FarPlace[],
  },
  fence: {
    height: 1.05,
    /** About how far apart the posts stand. */
    gap: 1.35,
    runs: [
      [[-12.2, -4.6], [-12.2, -19.5]],
      [[-4.2, -20.7], [-1, -20.7]],
      [[1.1, -20.7], [11.4, -20.7]],
      [[11.4, -4.6], [11.4, -20.7]],
    ] as [FarPlace, FarPlace][],
    /** Shut, and snowed in. It leads to the stubble, in Chapter 2. */
    gate: { from: [-1, -20.7] as FarPlace, to: [1.1, -20.7] as FarPlace },
  },
  /** Snow the wind has piled against the gate: where each heap is, how far it reaches and how high it stands. */
  gateDrift: [
    { at: [-1.75, -20.7], wide: 1.1, deep: 0.65, high: 0.16 },
    { at: [-0.75, -20.6], wide: 1.15, deep: 0.95, high: 0.36 },
    { at: [0.3, -20.75], wide: 1.25, deep: 1.1, high: 0.48 },
    { at: [1.25, -20.65], wide: 1.1, deep: 0.85, high: 0.3 },
    { at: [2.3, -20.7], wide: 1.2, deep: 0.6, high: 0.14 },
  ] as Heap[],
  /** Room behind it for a hen, and for the jar of oil. */
  woodpile: { at: [-4.8, -11] as FarPlace, turn: 0.35, halfWidth: 1.25, halfDepth: 0.6, height: 1.4 },
  truck: { at: [5.3, -15.9] as FarPlace, turn: 0.4, halfWidth: 2.4, halfDepth: 0.88, height: 2.1 },
  /** Snow blown in behind the truck, so there is no way round the back of it. */
  truckDrift: { x: [3.3, 11.7] as [number, number], z: [-20.8, -16.9] as [number, number] },
  house: {
    at: [-7.6, -21.4] as FarPlace, turn: 0.22, sunk: 0.1, wide: 5.6, deep: 3.6,
    porch: { floor: 0.3, deep: 1.5, posts: [-2.6, -1, 1, 2.6], postsOut: 1.4, step: { width: 1.7, height: 0.16, out: 2 } },
  },
  /** The coop from outside: where its front wall stands, and heights from the snow. */
  coop: {
    at: [-1.818, 0] as FarPlace, wide: 8.7, deep: 8.4, eaves: 2.2, ridge: 4.7, window: 3.25,
    trees: [{ at: [-10.5, 4] as FarPlace, height: 4.6, seed: 31 }, { at: [7.5, 8] as FarPlace, height: 5.2, seed: 37 }, { at: [-6, 17] as FarPlace, height: 5, seed: 43 }],
  },
  barn: { at: [8.6, -32.6] as FarPlace, turn: -0.2 },
  /** Mr. Tallow's. The only light left burning. */
  elevator: { at: [3.1, -49] as FarPlace, turn: -0.12 },
  stubble: { x: [-2.6, 5] as [number, number], z: [-31.6, -22.2] as [number, number], rows: 11, each: 26 },
  scarecrow: { at: [0.5, -24.6] as FarPlace },
  trees: [
    { at: [8.4, -19.2] as FarPlace, height: 4.4, seed: 5 },
    { at: [-1.6, -34.6] as FarPlace, height: 3.4, seed: 11 },
    { at: [-14, -29.6] as FarPlace, height: 5, seed: 23 },
  ],
  /** What the camera can neither stand in nor see over: the house with its porch and eaves, the coop, the tree by the truck and the scarecrow. */
  tooTall: [
    { at: [-7.75, -22.1] as FarPlace, turn: 0.22, halfWidth: 3.2, halfDepth: 2.7 },
    { at: [-1.818, 4.3] as FarPlace, turn: 0, halfWidth: 4.9, halfDepth: 4.6 },
    { at: [8.4, -19.2] as FarPlace, turn: 0, halfWidth: 0.3, halfDepth: 0.3 },
    { at: [0.5, -24.6] as FarPlace, turn: 0, halfWidth: 0.7, halfDepth: 0.4 },
  ],
  moon: { at: [-4.6, 20] as [x: number, y: number], radius: 2.1 },
  stars: 90,
  sky: { distance: 78, width: 260, height: 70 },
};

/** What there is to do in the yard: measured from the doorway, except where it says otherwise. */
export const errand = {
  /**
   * The washing line, turned to face the coop door. The rest is in its own measurements: x along
   * the line, z towards the door. The rake stands between the sheet and whoever brings a light.
   */
  washing: {
    at: [6.2, -10.4] as FarPlace, turn: -0.7, halfWidth: 1.85, line: 2.05,
    sheet: { x: -0.35, width: 2.5, height: 1.62 },
    /** `gone` is where the pegs hang that held the other one. */
    sock: { x: 1.2, gone: [1.5, 1.62] },
    rake: { x: -0.35, z: 1.1 },
  },
  /** The oil for the porch lamp. Measured from the middle of the woodpile, in its own directions: behind its left end, so the logs never hide it from the camera when she is there. */
  jar: { behindWoodpile: { x: -1.75, z: -1.2 }, turn: 0.5 },
  /** The woodpile's own shadow, where the jar stands: its middle, and half its size. */
  gloom: { x: -0.75, z: -1.1, halfWidth: 2.5, halfDepth: 1.35 },
  soot: {
    height: 1.1,
    /** On the top of the porch steps, in the house's own measurements. Nobody gets past. */
    steps: { x: 0, z: 1.2, radius: 0.62 },
    /** From the steps towards the truck. */
    path: [[-6.3, -18.5], [-2.8, -16.9], [0.6, -15.7]] as FarPlace[],
    /** Where he could jump from, in the truck's own measurements: at its nose, or beside it. */
    takeOffs: [{ x: -3.3, z: 0.1 }, { x: -1.5, z: 1.9 }],
  },
  /** The top of the truck's hood, in its own measurements, and how close a lantern has to be to warm it. */
  hood: { x: -1.42, y: 1.36, z: 0, warmedWithin: 1.95 },
  /** The porch lamp, in the house's own measurements. `y` is where the oil jar hangs, a flap above her head. */
  lamp: { x: 0.72, y: 1.42, z: 0.72, chain: 2.36 },
  /** Small handprints, from the porch to the field. Over the gate they stop: he climbed it. */
  prints: {
    path: [[-5.65, -18.35], [-4.2, -19.1], [-2, -19.5], [-0.3, -20.1], [0.3, -21.8], [1.3, -24], [1.2, -27.6], [2.2, -31.6]] as FarPlace[],
    gate: { from: -20, to: -21.35 },
    apart: 0.4,
  },
  /** Beside the first one. */
  stub: [-5.4, -17.8] as FarPlace,
  /** The hens' water, on its heater: the first warm spot on the way across. */
  waterer: { at: [-0.8, -12] as FarPlace, radius: 0.34 },
  /**
   * Things left lying about since the autumn, to hop onto. The round ones are for sitting on. None of
   * them is near the steps or the logs, so no hop saves her an errand.
   */
  oddments: {
    pumpkin: { at: [-8.7, -8.3] as FarPlace, radius: 0.34, height: 0.47 },
    tire: { at: [1.8, -18.1] as FarPlace, radius: 0.5, height: 0.3 },
    log: { at: [-10.5, -14.2] as FarPlace, long: 2.3, radius: 0.24 },
  },
  /** How close she has to be to feel each warm thing. The hood's is measured from its middle, with the truck in between. */
  warmWithin: { waterer: 1.7, hood: 2.3, lamp: 3.4, lantern: 1.5 },
};

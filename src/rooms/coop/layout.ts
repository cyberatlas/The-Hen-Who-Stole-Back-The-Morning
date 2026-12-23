/**
 * Where everything in the coop stands, as data. One unit is about one hen tall.
 * Positions are [x, y, z]; x runs right along the back wall, z towards the camera.
 */
export interface Roosts {
  position: [number, number, number];
  width: number;
  /** Height and distance from the wall of each pole, lowest first. */
  poles: { height: number; out: number }[];
}

export interface NestBoxes {
  position: [number, number, number];
  count: number;
  /** Size of one box. */
  width: number;
  height: number;
  depth: number;
}

export interface Nest {
  position: [number, number, number];
  radius: number;
}

export const layout = {
  floor: 8,
  lamp: [0.5, 2.35, 0.5] as [number, number, number],
  /** Against the back wall, in the corner. */
  roosts: {
    position: [-2.15, 0, -3.95],
    width: 2.7,
    poles: [
      { height: 0.55, out: 1.5 },
      { height: 1.0, out: 0.95 },
      { height: 1.45, out: 0.4 },
    ],
  } satisfies Roosts as Roosts,
  /** Along the side wall, open towards the room. */
  nestBoxes: { position: [-3.95, 0, 1.0], count: 3, width: 1.15, height: 1.0, depth: 1.05 } satisfies NestBoxes as NestBoxes,
  /** Maude's own nest, with the potato in it. */
  nest: { position: [-1.2, 0.07, 0.75], radius: 0.6 } satisfies Nest as Nest,
};

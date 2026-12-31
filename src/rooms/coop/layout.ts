import type { AuntieName } from '../../story/auntieLines';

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

export interface AuntiePlace {
  name: AuntieName;
  /** How far along the top roost from its middle. */
  along: number;
  /** Which way she sits. Zero is straight out from the wall. */
  turn: number;
  /** How tall she would be standing up. */
  size: number;
}

export interface NestBoxes {
  position: [number, number, number];
  count: number;
  /** Which of them was Maude's, counted from the camera's end. */
  hers: number;
  /** Size of one box. */
  width: number;
  height: number;
  depth: number;
}

export interface Nest {
  position: [number, number, number];
  radius: number;
}

export interface DoorPlace {
  position: [number, number, number];
  width: number;
  height: number;
  /** Within reach of a hen's beak. */
  latchHeight: number;
}

export interface RoosterPlace {
  position: [number, number, number];
  /** Which way he faces: zero is towards the camera's side, a quarter turn is right. */
  turn: number;
  /** To the top of his comb, standing on the reel. */
  height: number;
  /** The cotton reel he stands on. */
  reel: { height: number; radius: number };
}

export interface SeatPlace {
  /** Which way she faces on it, and jumps. */
  heading: number;
  /** Her feet above the floor: tucked in as she sits, and standing on top. */
  sitting: number;
  standing: number;
  /** How far ahead she lands, clear of the nest. */
  leap: number;
}

/** A wooden box standing upside down. */
export interface CratePlace {
  position: [number, number, number];
  width: number;
  height: number;
  depth: number;
}

/** A pail or a doorknob: something round, seen from above. */
export interface RoundPlace {
  position: [number, number, number];
  height: number;
  radius: number;
}

/** The little house on the wall for the remembered mornings. Its position is the middle of its sill. */
export interface EggShelfPlace {
  position: [number, number, number];
  width: number;
  /** Up to the eaves, and from there to the top of the roof. */
  height: number;
  gable: number;
  depth: number;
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
  /** On the top roost, from the corner towards the door. */
  aunties: [
    { name: 'pearl', along: -0.93, turn: 0.95, size: 1.08 },
    { name: 'dot', along: -0.08, turn: 0.35, size: 1.12 },
    { name: 'fern', along: 0.74, turn: -0.15, size: 1.34 },
  ] as AuntiePlace[],
  /** Along the side wall, open towards the room. */
  nestBoxes: { position: [-3.95, 0, 1.0], count: 3, hers: 2, width: 1.15, height: 1.0, depth: 1.05 } satisfies NestBoxes as NestBoxes,
  /** In the back wall. It replaces the two wall boards behind it. */
  door: { position: [1.818, 0, -4.09], width: 1.2, height: 1.62, latchHeight: 0.8 } satisfies DoorPlace as DoorPlace,
  /** On the back wall between the roost and the door, over Reginald's tail as the player sees it. */
  eggShelf: { position: [0.1, 0.9, -3.99], width: 1.6, height: 0.74, gable: 0.4, depth: 0.17 } satisfies EggShelfPlace as EggShelfPlace,
  /** The peg by the door that the lantern hangs on, within reach of a beak. */
  lanternPeg: [3.12, 1.2, -4] as [number, number, number],
  /** Where Maude stands when a test skips the opening, and which way she faces (0 is towards +z). */
  maude: { x: 0.55, z: 1.75, heading: 1.35 },
  /** And where she stands when she has come home from another chapter: just inside, in front of the roost. */
  homecoming: { x: 0.1, z: -0.9, heading: -2.3 },
  /** How far from the middle the camera may look, so it never stares at empty night. */
  view: { minX: -1.9, maxX: 1.9, minZ: -2.3, maxZ: 1.7 },
  /** Maude in her old box: how far out from the wall, and her feet above the floor as she sits in it and as she gets in. */
  oldNest: { out: 0.74, sitting: 0.27, standing: 0.38 },
  /** Maude's own nest, with the potato in it. */
  nest: { position: [-1.2, 0.07, 0.75], radius: 0.6 } satisfies Nest as Nest,
  /** Where straw lies thick enough to rustle underfoot, as circles on the floor: round the nest, and in the back corner. */
  strewn: [
    { at: [-1.2, 0.75], radius: 1.4 },
    { at: [-4, -4], radius: 3.1 },
  ] as { at: [number, number]; radius: number }[],
  /** Maude on the potato in it, side on to the player. */
  seat: { heading: 1.35, sitting: 0.36, standing: 0.47, leap: 1.05 } satisfies SeatPlace as SeatPlace,
  /** Things to hop onto, in the empty front of the room, out of the way to the door. */
  crate: { position: [2.2, 0.07, 2.75], width: 1.15, height: 0.4, depth: 0.85 } satisfies CratePlace as CratePlace,
  /** Upside down, a hop from the crate. */
  pail: { position: [3.35, 0.07, 2.05], height: 0.56, radius: 0.32 } satisfies RoundPlace as RoundPlace,
  /** Off some door or other. Maude is not giving it back. */
  doorknob: { position: [-0.75, 0.07, 2.75], height: 0.32, radius: 0.19 } satisfies RoundPlace as RoundPlace,
  /** Reginald, side on to the player, crowing towards the dark beyond the open side. */
  reginald: { position: [0.7, 0.07, -2.3], turn: 1.6, height: 1.55, reel: { height: 0.4, radius: 0.42 } } satisfies RoosterPlace as RoosterPlace,
};

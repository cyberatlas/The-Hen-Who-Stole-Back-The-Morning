import type { Spot } from '../../core/collide';

/**
 * Where the frozen ditch runs and what lies on it. Measures along the ditch count from its
 * first point. To put the ditch somewhere else, change `course`; everything else follows.
 */
export interface DitchPlan {
  /** Points it runs through, on flat snow. The lantern is meant for the first, the scarecrow stands near the last. */
  course: Spot[];
  /** Stretches buried by the wind: from and to. */
  drifts: [from: number, to: number][];
  /** Where a bundle of straw is frozen in. */
  plug: number;
  /** Where a frog went to sleep. */
  frog: number;
  /** The mat of straw that says "something stands here", as seen from the first point. Clear of the snow round the ice, which would bury it. */
  mat: Spot;
}

export const ditchPlan: DitchPlan = {
  course: [{ x: -1.2, z: -47.2 }, { x: -0.7, z: -49.4 }, { x: 0.8, z: -51.4 }, { x: 0.9, z: -53.6 }, { x: -0.7, z: -55.5 }, { x: -1.3, z: -57.6 }, { x: -0.5, z: -59.9 }],
  drifts: [[1.7, 3.3], [4.5, 6.9], [9.6, 12]],
  plug: 8.2,
  frog: 3.9,
  mat: { x: -0.1, z: 1.5 },
};

/** A pie tin on its string, as seen from the scarecrow, who faces +z. */
export interface TinPlan {
  x: number;
  z: number;
  /** How high its middle hangs, and what it is tied to. */
  y: number;
  knot: [x: number, y: number, z: number];
  /** Quarter turns of light away from where it has to be. Each peck takes one off, and four make a full round. */
  off: number;
}

/** The tins round the scarecrow, in the order the light should meet them. */
export const tinsPlan = {
  /** Where the light leaves the ice, as seen from the scarecrow. */
  from: { x: -1.6, z: 2 },
  tins: [
    { x: -0.98, z: 0.46, y: 0.6, knot: [-0.98, 1.36, 0.46], off: 2 },
    { x: 1.02, z: 0.5, y: 0.6, knot: [1.02, 1.42, 0.5], off: 1 },
    // Out of her reach from the snow, even with a flap.
    { x: 2.1, z: 1.5, y: 1.52, knot: [2.1, 1.98, 1.5], off: 3 },
  ] satisfies TinPlan[] as TinPlan[],
  /** The pole that holds the high one, and the bucket to hop on. */
  pole: { x: 2.55, z: 1.25 },
  bucket: { x: 1.62, z: 2.05, radius: 0.23, height: 0.42 },
  /** The Owl's branch. */
  perch: { x: 3.6, y: 2, z: -1.5 },
  /**
   * The middle of it all. From near by the camera should look here, and show this much to either side,
   * so that the tins and the perch are in one picture.
   */
  stage: { x: 0.95, z: 0.2, halfWidth: 3.9, from: 3.4, to: 4.6 },
};
export type TinsPlan = typeof tinsPlan;

/** What somebody cold left in front of the scarecrow, as seen from him. */
export const campPlan = {
  /** The stub in his lantern, and the circle it has kept melted. */
  stub: { x: -0.25, z: 0.9, melted: 0.62 },
  /** As round as a hen. */
  dent: { x: 0.55, z: 1.72, radius: 0.62, deep: 0.3 },
};

const end = ditchPlan.course[ditchPlan.course.length - 1];
/** The scarecrow stands so that the light leaves the ice where his tins expect it. */
export const scarecrowAt: Spot = { x: end.x - tinsPlan.from.x, z: end.z - tinsPlan.from.z };

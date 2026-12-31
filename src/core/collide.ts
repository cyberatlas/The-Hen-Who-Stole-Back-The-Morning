import type { Surface } from '../footsteps/styles';

/** Something Maude cannot walk through, seen from above. */
export type Solid =
  | { kind: 'circle'; x: number; z: number; radius: number }
  | { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number }
  /** A box standing at an angle, `x` and `z` being its middle. `turn` is its rotation about the upright. */
  | { kind: 'turned'; x: number; z: number; halfWidth: number; halfDepth: number; turn: number };

export interface Ground {
  /** The edges of the floor. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  solids: Solid[];
  /** How high the ground is at a spot. Without it, it is a flat floor. */
  height?(spot: Spot): number;
  /** How much higher or lower it is where somebody has dug. Out of doors `height` counts it in. */
  dug?(spot: Spot): number;
  /** 0 indoors, 1 out under the sky. Without it, everywhere is indoors. */
  outdoors?(spot: Spot): number;
  /** What she may hop onto. Without it, nothing. */
  perches?: Perch[];
  /** What becomes of her when she jumps off a high place. Without it, she only hops down. */
  air?: Air;
}

/** The air around the high places. */
export interface Air {
  /** Asked as she jumps, facing `way`: she flutters, drops because she is too heavy, or thinks better of it. `pushed` is false if the player only pressed Hop. */
  leaves(from: Spot, way: number, pushed: boolean): { how: 'flutters' | 'drops' | 'stays'; way: number };
  /** Runs when she has thought better of it. */
  stays?(): void;
  /** Runs as her feet touch down, before she can walk on. */
  lands(spot: Spot): void;
}

/** Something low that would hold a hen. */
export interface Perch {
  name: string;
  /** Its middle. */
  x: number;
  z: number;
  /** How far above the floor her feet are on it. */
  height: number;
  /** How far from its middle hers may go. Nothing, on something small. */
  top: { halfWidth: number; halfDepth: number };
  /** Something round, with her feet this far above the floor as she sits on it. */
  sitting?: number;
  /** It has a roof: she goes in low, sits at once, and faces this way, out of its open side. */
  facesOut?: number;
  /** She can flutter from here. */
  high?: boolean;
  /** Only within reach from something at least this high. Without it, she can hop up from the floor. */
  least?: number;
  /** What her feet sound like on it. */
  surface: Surface;
  /** What keeps her out at floor level. The same object as in `solids`. */
  solid: Solid;
}

export interface Spot {
  x: number;
  z: number;
}

/** A spot as seen from a thing at `foot` that has been turned: x along its width, z towards its front. */
export function seenFrom({ x, z }: Spot, foot: Spot, turn: number): Spot {
  const [dx, dz, cos, sin] = [x - foot.x, z - foot.z, Math.cos(turn), Math.sin(turn)];
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

/** The other way round: from the thing's own measurements to the ground's. */
export function placedAt({ x, z }: Spot, foot: Spot, turn: number): Spot {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: foot.x + x * cos + z * sin, z: foot.z - x * sin + z * cos };
}

type Box = Pick<Extract<Solid, { kind: 'box' }>, 'minX' | 'maxX' | 'minZ' | 'maxZ'>;

function leaveBox({ x, z }: Spot, radius: number, box: Box): Spot {
  const nearX = Math.min(box.maxX, Math.max(box.minX, x));
  const nearZ = Math.min(box.maxZ, Math.max(box.minZ, z));
  const away = Math.hypot(x - nearX, z - nearZ);
  if (away >= radius) return { x, z };
  if (away > 1e-6) return { x: nearX + ((x - nearX) / away) * radius, z: nearZ + ((z - nearZ) / away) * radius };
  // Her middle is inside: leave by the closest side.
  const exits = [
    { gap: x - box.minX, x: box.minX - radius, z },
    { gap: box.maxX - x, x: box.maxX + radius, z },
    { gap: z - box.minZ, x, z: box.minZ - radius },
    { gap: box.maxZ - z, x, z: box.maxZ + radius },
  ];
  return exits.reduce((best, exit) => (exit.gap < best.gap ? exit : best));
}

/** The nearest free spot for a round body. Pushing straight out is what lets her slide along things. */
export function settle(spot: Spot, radius: number, { bounds, solids }: Ground): Spot {
  let { x, z } = spot;
  // Twice, because leaving one thing can push her into its neighbour.
  for (let pass = 0; pass < 2; pass++) {
    for (const solid of solids) {
      if (solid.kind === 'circle') {
        const away = Math.hypot(x - solid.x, z - solid.z);
        const reach = radius + solid.radius;
        if (away >= reach) continue;
        const [nx, nz] = away > 1e-6 ? [(x - solid.x) / away, (z - solid.z) / away] : [0, 1];
        x = solid.x + nx * reach;
        z = solid.z + nz * reach;
        continue;
      }
      if (solid.kind === 'box') {
        ({ x, z } = leaveBox({ x, z }, radius, solid));
        continue;
      }
      const { halfWidth, halfDepth, turn } = solid;
      const free = leaveBox(seenFrom({ x, z }, solid, turn), radius, { minX: -halfWidth, maxX: halfWidth, minZ: -halfDepth, maxZ: halfDepth });
      ({ x, z } = placedAt(free, solid, turn));
    }
    x = Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, x));
    z = Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, z));
  }
  return { x, z };
}

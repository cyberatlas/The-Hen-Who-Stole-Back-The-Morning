/** Something Maude cannot walk through, seen from above. */
export type Solid =
  | { kind: 'circle'; x: number; z: number; radius: number }
  | { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number };

export interface Ground {
  /** The edges of the floor. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  solids: Solid[];
  /** What she may hop onto. Without it, nothing. */
  perches?: Perch[];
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
  /** What keeps her out at floor level. The same object as in `solids`. */
  solid: Solid;
}

export interface Spot {
  x: number;
  z: number;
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
      const nearX = Math.min(solid.maxX, Math.max(solid.minX, x));
      const nearZ = Math.min(solid.maxZ, Math.max(solid.minZ, z));
      const away = Math.hypot(x - nearX, z - nearZ);
      if (away >= radius) continue;
      if (away > 1e-6) {
        x = nearX + ((x - nearX) / away) * radius;
        z = nearZ + ((z - nearZ) / away) * radius;
        continue;
      }
      // Her middle is inside: leave by the closest side.
      const exits = [
        { gap: x - solid.minX, x: solid.minX - radius, z },
        { gap: solid.maxX - x, x: solid.maxX + radius, z },
        { gap: z - solid.minZ, x, z: solid.minZ - radius },
        { gap: solid.maxZ - z, x, z: solid.maxZ + radius },
      ];
      ({ x, z } = exits.reduce((best, exit) => (exit.gap < best.gap ? exit : best)));
    }
    x = Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, x));
    z = Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, z));
  }
  return { x, z };
}

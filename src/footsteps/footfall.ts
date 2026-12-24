import type { Spot } from '../core/collide';
import { STRIDE } from '../puppet/poses';

export type Foot = 'right' | 'left';

/** How far to each side of her middle a foot lands. */
const ASIDE = 0.1;
/** How far ahead of her: halfway between this foot's landing and the next one's. */
const REACH = STRIDE / 4;

/** Where a foot lands, when she stands at a spot and faces this way. */
export function footAt({ x, z }: Spot, heading: number, foot: Foot): Spot {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  // The puppet is built facing +z, with the leg it calls right towards +x.
  const side = foot === 'right' ? ASIDE : -ASIDE;
  return { x: x + sin * REACH + cos * side, z: z + cos * REACH - sin * side };
}

/** Tells when each of her feet lands, from the ground she has covered. The one moment for a step's sound and its print. */
export class Footfall {
  private landed: number;

  constructor(travelled = 0) {
    this.landed = Math.floor(travelled / (STRIDE / 2));
  }

  /** The foot that has just landed, or null. */
  update(travelled: number): Foot | null {
    const count = Math.floor(travelled / (STRIDE / 2) + 1e-9);
    if (count === this.landed) return null;
    this.landed = count;
    // As in `maudePose`: the right foot is furthest forward at every whole stride.
    return count % 2 ? 'left' : 'right';
  }
}

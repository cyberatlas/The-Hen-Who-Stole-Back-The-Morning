import { STRIDE } from '../puppet/poses';

export type Foot = 'right' | 'left';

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

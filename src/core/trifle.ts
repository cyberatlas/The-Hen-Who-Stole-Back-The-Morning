import type { Fixture, Thing } from './beak';
import { placedAt, seenFrom, type Solid, type Spot } from './collide';

/** Something that does nothing for the story, and answers a peck all the same. */
export interface TrifleBuild {
  name: string;
  solid: Solid;
  /** Where her beak meets it, above the ground or floor she stands on. */
  gripHeight: number;
}

/** From the edge of a thing, not from its middle: she has to be right up against it. */
const REACH = 0.85;

export class Trifle implements Fixture {
  readonly trifle = true;
  readonly name: string;
  readonly gripHeight: number;
  readonly reach = REACH;
  /** The closest part of it to her. */
  readonly spot: Spot;
  private under = false;

  constructor(private readonly build: TrifleBuild, private readonly pecked: (name: string) => void) {
    this.name = build.name;
    this.gripHeight = build.gripHeight;
    this.spot = middleOf(build.solid);
  }

  update(maude: Spot): void {
    Object.assign(this.spot, nearestOn(this.build.solid, maude));
    // While she stands on it, main.ts answers for it.
    this.under = Math.hypot(this.spot.x - maude.x, this.spot.z - maude.z) < 1e-6;
  }

  answers(holding: Thing | null): boolean {
    return holding === null && !this.under;
  }

  peck(): boolean {
    this.pecked(this.name);
    return false;
  }
}

function middleOf(solid: Solid): Spot {
  return solid.kind === 'box' ? { x: (solid.minX + solid.maxX) / 2, z: (solid.minZ + solid.maxZ) / 2 } : { x: solid.x, z: solid.z };
}

const clamp = (value: number, half: number) => Math.min(half, Math.max(-half, value));

/** The closest spot to `from` that is part of something. From on top of it, that is `from` itself. */
export function nearestOn(solid: Solid, from: Spot): Spot {
  const middle = middleOf(solid);
  if (solid.kind === 'circle') {
    const away = Math.hypot(from.x - middle.x, from.z - middle.z);
    const share = away <= solid.radius ? 1 : solid.radius / away;
    return { x: middle.x + (from.x - middle.x) * share, z: middle.z + (from.z - middle.z) * share };
  }
  if (solid.kind === 'box') return { x: Math.min(solid.maxX, Math.max(solid.minX, from.x)), z: Math.min(solid.maxZ, Math.max(solid.minZ, from.z)) };
  const { x, z } = seenFrom(from, middle, solid.turn);
  return placedAt({ x: clamp(x, solid.halfWidth), z: clamp(z, solid.halfDepth) }, middle, solid.turn);
}

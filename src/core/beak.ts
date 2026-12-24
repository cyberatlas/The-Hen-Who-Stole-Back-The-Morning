import { settle, type Ground, type Spot } from './collide';

/** Something small enough to carry. */
export interface Thing {
  readonly name: string;
  /** Where it stands, hangs or is carried, seen from above. */
  readonly spot: Spot;
  /** How high the part she grips is. */
  readonly gripHeight: number;
  /** How much floor it needs. */
  readonly radius: number;
}

/**
 * Something in the world that answers a peck: a latch, a lamp to light, someone to
 * talk to. It decides for itself whether it cares about what she is holding.
 */
export interface Fixture {
  readonly spot: Spot;
  readonly gripHeight: number;
  /** How close she has to be, from her middle. */
  readonly reach: number;
  /** `holding` is null when her beak is empty. */
  answers(holding: Thing | null): boolean;
  /** Returns true if it keeps what she was holding. */
  peck(holding: Thing | null): boolean;
}

/** What one peck will do. Decided when the player presses, done when her beak lands. */
export type Peck =
  | { kind: 'use'; fixture: Fixture }
  | { kind: 'pickUp'; thing: Thing }
  | { kind: 'putDown'; thing: Thing; spot: Spot }
  | { kind: 'nothing' };

/** How close a thing has to be to pick it up, from her middle. Generous, as she lunges the last bit. */
export const REACH = 1.2;
/** How far in front of her middle a carried thing hangs, and where she puts it down. */
export const AHEAD = 0.66;

const between = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function nearest<T extends { spot: Spot }>(from: Spot, all: T[]): T | null {
  return all.reduce<T | null>((best, one) => (best && between(from, best.spot) <= between(from, one.spot) ? best : one), null);
}

/** Rule one: one beak. She holds one thing at a time. */
export class Beak {
  holding: Thing | null = null;

  constructor(
    private readonly things: Thing[],
    private readonly fixtures: Fixture[] = [],
  ) {}

  /** The thing she could pick up from here. Nothing, when her beak is full. */
  inReach(from: Spot, reach = REACH): Thing | null {
    if (this.holding) return null;
    return nearest(from, this.things.filter(({ spot }) => between(from, spot) <= reach));
  }

  /** With a full beak she uses what she holds if something nearby answers to it, and otherwise puts it down. */
  choose(from: Spot, heading: number, ground: Ground): Peck {
    const fixture = nearest(from, this.fixtures.filter((one) => between(from, one.spot) <= one.reach && one.answers(this.holding)));
    if (this.holding) {
      if (fixture) return { kind: 'use', fixture };
      const spot = placeToPutDown(from, heading, this.holding.radius, ground);
      return spot ? { kind: 'putDown', thing: this.holding, spot } : { kind: 'nothing' };
    }
    const thing = this.inReach(from);
    if (fixture && (!thing || between(from, fixture.spot) <= between(from, thing.spot))) return { kind: 'use', fixture };
    return thing ? { kind: 'pickUp', thing } : { kind: 'nothing' };
  }

  /** Carries out what was chosen. */
  finish(peck: Peck): void {
    if (peck.kind === 'pickUp') this.holding = peck.thing;
    else if (peck.kind === 'putDown') this.holding = null;
    else if (peck.kind === 'use' && peck.fixture.peck(this.holding)) this.holding = null;
  }
}

/** Free floor in front of her, or the closest free floor to either side. Never inside furniture. */
export function placeToPutDown(from: Spot, heading: number, radius: number, ground: Ground): Spot | null {
  for (let turn = 0; turn <= 12; turn++) {
    const angle = heading + (turn % 2 ? 1 : -1) * Math.ceil(turn / 2) * (Math.PI / 6);
    const spot = { x: from.x + Math.sin(angle) * AHEAD, z: from.z + Math.cos(angle) * AHEAD };
    if (between(spot, settle(spot, radius, ground)) < 1e-6) return spot;
  }
  return null;
}

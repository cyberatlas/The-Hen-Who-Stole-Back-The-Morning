import type { Spot } from '../../core/collide';
import { boat, landAt, lands, reeds, SIDES, type Land } from './layout';

/** How a lantern goes over the ice, in units and seconds. It knows nothing about drawing. */
const PUSH = 5.6;
const SLOWS = 1.45;
/** How much speed is left after the boat. */
const BOUNCE = 0.92;
const RADIUS = 0.15;
/** A shot this close to something worth hitting goes straight for it, in radians. */
const HELPS = 0.24;

/** What a player is likely to aim at from each place. */
const aims: Record<Land['name'], Spot[]> = {
  bank: [{ x: 0.25, z: -6.4 }],
  lodge: [{ x: boat.x - 0.6, z: boat.z }],
  'duck house': [],
  'far bank': [],
};

const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Seen from the boat: `out` across it and `along` its length. */
function byTheBoat({ x, z }: Spot) {
  const [dx, dz, cos, sin] = [x - boat.x, z - boat.z, Math.cos(boat.turn), Math.sin(boat.turn)];
  return { out: dx * cos - dz * sin, along: dx * sin + dz * cos };
}

export class Slide {
  spot: Spot;
  heading: number;
  speed = PUSH;
  bounces = 0;

  constructor(from: Spot, heading: number) {
    this.spot = from;
    const land = lands.reduce((best, one) => (away(one, from) < away(best, from) ? one : best));
    const ways = aims[land.name].map((aim) => Math.atan2(aim.x - from.x, aim.z - from.z));
    this.heading = ways.find((way) => Math.abs(turned(heading, way)) < HELPS) ?? heading;
  }

  get over(): boolean {
    return this.speed <= 0;
  }

  update(seconds: number): void {
    // In short steps, so that it never jumps through a thin thing.
    for (let left = seconds; left > 0 && !this.over; left -= 1 / 120) this.step(Math.min(left, 1 / 120));
  }

  private step(seconds: number): void {
    this.speed = Math.max(0, this.speed - SLOWS * seconds);
    const { spot, heading, speed } = this;
    const next = { x: spot.x + Math.sin(heading) * speed * seconds, z: spot.z + Math.cos(heading) * speed * seconds };
    // Snow and reeds are soft.
    if ((landAt(next, RADIUS) && !landAt(spot, RADIUS)) || Math.abs(next.x) > SIDES - 0.3
      || reeds.some(({ x, z, radius }) => Math.hypot(next.x - x, next.z - z) < radius + RADIUS)) {
      this.speed = 0;
      return;
    }
    const [now, then] = [byTheBoat(spot), byTheBoat(next)];
    const [side, end] = [boat.wide / 2 + RADIUS, boat.long / 2 + RADIUS];
    if (Math.abs(then.out) >= side || Math.abs(then.along) >= end) {
      this.spot = next;
      return;
    }
    // Off its side, or off one end.
    const offSide = Math.abs(now.out) >= side;
    const normal = offSide ? boat.turn + (now.out > 0 ? Math.PI / 2 : -Math.PI / 2) : boat.turn + (now.along > 0 ? 0 : Math.PI);
    this.heading = 2 * normal - heading + Math.PI;
    this.speed *= BOUNCE;
    this.bounces += 1;
  }
}

function away({ edges: { minX, maxX, minZ, maxZ } }: Land, { x, z }: Spot): number {
  return Math.hypot(x - Math.min(maxX, Math.max(minX, x)), z - Math.min(maxZ, Math.max(minZ, z)));
}

/** She jumps only towards a light that is out there already: this far, and this close to where she points. */
const LIGHT = { from: 1.4, to: 9.5, aside: 0.75, anyway: 1.4 };

/** The way to the light if it is out ahead of her, or null if it is dark that way. Without a push she looks round for it herself. */
export function towardsLight(from: Spot, way: number, light: Spot | null, pushed = true): number | null {
  if (!light) return null;
  const far = Math.hypot(light.x - from.x, light.z - from.z);
  const there = Math.atan2(light.x - from.x, light.z - from.z);
  return far > LIGHT.from && far < LIGHT.to && Math.abs(turned(way, there)) < (pushed ? LIGHT.aside : LIGHT.anyway) ? there : null;
}

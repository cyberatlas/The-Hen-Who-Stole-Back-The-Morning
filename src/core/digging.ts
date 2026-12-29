import { settle, type Ground, type Spot } from './collide';

/** Under this much snow lies the ground. Nobody digs deeper, and nobody sinks further. */
export const EARTH = 0.15;
/** A hollow she makes wherever she likes. Her own width, and a bit. */
const HOLLOW = { radius: 0.64, depth: 0.215, kicks: 6 };
/** So close to the middle of the last one, she goes on with it. */
const SAME = 0.34;
/** How far she stays from anything standing in the snow, or it would seem to float. */
const CLEAR = 0.5;
/** So many hollows at once. After that the oldest fill with snow, as footprints do. */
const COUNT = 40;
/** Where a bank has been dug away, this much of the flat snow has gone with it. */
const SCRAPED = 0.05;
/** What came out of it: a low ring, and a heap where her feet throw it. */
const RING = { high: 0.045, wide: 0.4 };
const HEAP = { high: 0.1, radius: 0.42, back: 1.12 };
/** Seconds for her to settle into what she has dug. Snow goes a kick at a time; she sinks smoothly. */
const SINKS = 0.16;

/** Somewhere in the story that is meant to be dug. */
export interface DigPlace {
  name: string;
  spot: Spot;
  /** From how far away her scratching counts for it, measured from her middle. */
  reach: number;
  radius: number;
  depth: number;
  kicks: number;
  /** Which way the snow is thrown, as a heading. Without it, away from her. */
  throws?: number;
  /** A bank of snow on top of the flat: digging takes it away and leaves the flat, instead of a pit. */
  clears?: boolean;
  /** False while it can't be dug yet. Without it, it always can. */
  open?(): boolean;
  /** Runs once, with the last kick. */
  dug?(): void;
}

export interface Hollow {
  spot: Spot;
  radius: number;
  /** How deep it is, and how deep her feet have got so far. */
  depth: number;
  felt: number;
  deepest: number;
  kicks: number;
  needs: number;
  /** Where its heap lies. */
  heap: Spot;
  place: DigPlace | null;
}

/** What one kick did. */
export interface Scratched {
  hollow: Hollow;
  /** True with the kick that finishes it. */
  finished: boolean;
}

const between = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = (t: number) => {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
};

/**
 * Where the snow has been dug, and how deep. It knows nothing of how that looks: `dugSnow.ts`
 * shapes a sheet of snow after it, and a `Ground` takes `standing` as its `dug`.
 */
export class Digging {
  readonly hollows: Hollow[] = [];
  private readonly places: DigPlace[] = [];
  private readonly touched = new Set<Hollow>();

  /**
   * `loose` says where the snow can be dug at all. A place in the story always can.
   * `above` is how far the snow is heaped up over the flat.
   */
  constructor(
    private readonly ground: Ground,
    private readonly loose: (spot: Spot) => boolean = () => true,
    private readonly above: (spot: Spot) => number = () => 0,
  ) {}

  /** Adds somewhere that is meant to be dug. */
  add(place: DigPlace): void {
    this.places.push(place);
  }

  /** The place that scratching from here would work on, or null. */
  placeNear(from: Spot): DigPlace | null {
    const near = this.places.filter((place) => between(from, place.spot) <= place.reach && !this.isDug(place.name) && (place.open?.() ?? true));
    return near.sort((a, b) => between(from, a.spot) - between(from, b.spot))[0] ?? null;
  }

  isDug(name: string): boolean {
    const hollow = this.hollows.find(({ place }) => place?.name === name);
    return hollow !== undefined && hollow.kicks >= hollow.needs;
  }

  /** Digs a place out at once, as when a saved game is opened. Its `dug` does not run. */
  clear(name: string): void {
    const place = this.places.find((one) => one.name === name);
    if (!place || this.isDug(name)) return;
    const hollow = this.hollowOf(place, 0);
    hollow.kicks = hollow.needs;
    hollow.depth = hollow.felt = hollow.deepest;
    this.touched.add(hollow);
  }

  /** One kick at a spot, by somebody at `from` facing `heading`. Null where there is nothing to dig. */
  scratch(at: Spot, heading: number, from: Spot = at): Scratched | null {
    const place = this.placeNear(from);
    const hollow = place ? this.hollowOf(place, heading) : this.hollowAt(at, heading);
    if (!hollow || hollow.kicks >= hollow.needs) return null;
    hollow.kicks += 1;
    // The first kick shows the most, so that she is seen to get somewhere at once.
    hollow.depth = hollow.deepest * (hollow.kicks / hollow.needs) ** 0.75;
    this.touched.add(hollow);
    const finished = hollow.kicks >= hollow.needs;
    if (finished) place?.dug?.();
    return { hollow, finished };
  }

  /** Lets her sink into what she has dug. */
  update(seconds: number): void {
    const share = 1 - Math.exp(-seconds / SINKS);
    for (const hollow of this.hollows) hollow.felt += (hollow.depth - hollow.felt) * share;
  }

  /** The hollows that have changed since the last time, for whoever draws the snow. */
  takeTouched(): Hollow[] {
    const touched = [...this.touched];
    this.touched.clear();
    return touched;
  }

  /** How much higher or lower the snow is at a spot than before anybody dug. */
  shape(spot: Spot): number {
    return this.measure(spot, 'depth');
  }

  /** How far below the flat it has been dug: digging into a bank makes no pit. */
  pit(spot: Spot): number {
    return Math.min(0, this.shape(spot) + this.above(spot));
  }

  /** The same for her feet: they never go below the ground under the snow. */
  standing(spot: Spot): number {
    return Math.max(-EARTH - this.above(spot), this.measure(spot, 'felt'));
  }

  private measure({ x, z }: Spot, which: 'depth' | 'felt'): number {
    let [deep, high] = [0, 0];
    for (const hollow of this.hollows) {
      const { spot, radius, deepest, heap } = hollow;
      const depth = hollow[which];
      const away = Math.hypot(x - spot.x, z - spot.z);
      if (depth <= 0 || away > radius + HEAP.radius * 2.2) continue;
      // Not quite round, and flat at the bottom.
      const angle = Math.atan2(x - spot.x, z - spot.z);
      const edge = radius * (1 + 0.07 * Math.sin(angle * 3 + spot.x * 5) + 0.05 * Math.sin(angle * 5 + spot.z * 7));
      const down = depth * smooth((edge - away) / (edge * 0.62));
      deep = Math.max(deep, hollow.place?.clears ? Math.min(down, this.above({ x, z }) + SCRAPED) : down);
      const done = depth / deepest;
      const ring = Math.max(0, 1 - Math.abs(away - edge - RING.wide * 0.35) / RING.wide);
      const heaped = Math.max(0, 1 - (Math.hypot(x - heap.x, z - heap.z) / HEAP.radius) ** 2);
      high = Math.max(high, done * RING.high * smooth(ring), done * HEAP.high * heaped ** 2);
    }
    // What is thrown out of one hollow doesn't pile up in the next.
    return high * (1 - smooth(deep / 0.06)) - deep;
  }

  private hollowOf(place: DigPlace, heading: number): Hollow {
    return this.hollows.find((one) => one.place === place)
      ?? this.begin({ ...place, depth: place.depth, needs: place.kicks, place }, place.throws ?? heading + Math.PI);
  }

  private hollowAt(at: Spot, heading: number): Hollow | null {
    const old = this.hollows.filter(({ spot }) => between(spot, at) < SAME).sort((a, b) => between(a.spot, at) - between(b.spot, at))[0];
    if (old) return old;
    const spot = settle(at, CLEAR, this.ground);
    if (between(spot, at) > SAME || !this.loose(spot)) return null;
    return this.begin({ spot, radius: HOLLOW.radius, depth: HOLLOW.depth, needs: HOLLOW.kicks, place: null }, heading + Math.PI);
  }

  private begin({ spot, radius, depth, needs, place }: Pick<Hollow, 'spot' | 'radius' | 'depth' | 'needs' | 'place'>, thrown: number): Hollow {
    const free = this.hollows.filter((one) => !one.place);
    if (free.length >= COUNT) {
      const [oldest] = free;
      this.hollows.splice(this.hollows.indexOf(oldest), 1);
      this.touched.add(oldest);
    }
    const back = radius * HEAP.back + HEAP.radius * 0.35;
    const hollow: Hollow = {
      spot: { ...spot }, radius, depth: 0, felt: 0, deepest: depth, kicks: 0, needs, place,
      heap: { x: spot.x + Math.sin(thrown) * back, z: spot.z + Math.cos(thrown) * back },
    };
    this.hollows.push(hollow);
    return hollow;
  }
}

/** How far from the middle of a hollow the snow is any different. */
export const reachOf = ({ radius }: Hollow): number => radius * (HEAP.back + 0.2) + HEAP.radius * 1.4;

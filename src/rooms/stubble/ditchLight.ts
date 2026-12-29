import type { Spot } from '../../core/collide';
import { seeded } from '../../core/random';

/** The rules of the ditch: where it runs, how deep the snow on it is, and how far the light gets. Nothing here is drawn. */

/** Half the width of the ice. */
export const HALF_WIDTH = 0.46;
/** Snow is kept in squares this long, and this many lie side by side. */
export const CELL = 0.1;
export const LANES = 5;
/** Light passes under a dusting, but not under more than this on average. */
const DUSTING = 0.42;
/** How far around her feet she scratches, and how much of the depth goes in a second right under them. */
const RAKE = { reach: 0.62, speed: 2.3 };
/** Units a second. Quick enough to be a treat, slow enough to watch it go. */
const RUNS = 5.5;
/** Seconds for the ice to go dark after the lantern leaves. */
const FADES = 0.45;
/** A lantern this close to clear ice shines into it. */
const SHINES_IN = 1.25;
/** At either end it shines straight in, so there it may stand further off. */
const SHINES_IN_AT_AN_END = 2.4;

/** This much of the ice is bare at each end from the start. The rest lies under thin snow, until light has come this near. */
const BARE = 1.1;
const AHEAD = 1.1;

/** A smooth line over the snow, measured along its length. */
export class Course {
  readonly long: number;
  private readonly spots: Spot[] = [];
  private readonly step: number;

  constructor(points: Spot[]) {
    const fine: Spot[] = [];
    const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
    for (let i = 0; i < points.length - 1; i++) {
      for (let k = 0; k < 40; k++) fine.push(between(at(i - 1), at(i), at(i + 1), at(i + 2), k / 40));
    }
    fine.push(at(points.length - 1));
    const ends = [0];
    for (let i = 1; i < fine.length; i++) ends.push(ends[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].z - fine[i - 1].z));
    this.long = ends[ends.length - 1];
    // Laid out again at even distances.
    const count = Math.round(this.long / 0.05);
    this.step = this.long / count;
    let i = 1;
    for (let k = 0; k <= count; k++) {
      const wanted = k * this.step;
      while (i < fine.length - 1 && ends[i] < wanted) i++;
      const share = Math.min(1, (wanted - ends[i - 1]) / (ends[i] - ends[i - 1]));
      this.spots.push({ x: fine[i - 1].x + (fine[i].x - fine[i - 1].x) * share, z: fine[i - 1].z + (fine[i].z - fine[i - 1].z) * share });
    }
  }

  /** A place along it, and the way it runs there. Beyond its ends it goes straight on. */
  at(along: number): { x: number; z: number; way: Spot } {
    const { spots, step } = this;
    const i = Math.min(spots.length - 2, Math.max(0, Math.floor(along / step)));
    const [a, b] = [spots[i], spots[i + 1]];
    const share = along / step - i;
    // Taken over a longer piece, so its edges are smooth.
    const [c, d] = [spots[Math.max(0, i - 3)], spots[Math.min(spots.length - 1, i + 4)]];
    const long = Math.hypot(d.x - c.x, d.z - c.z);
    return { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share, way: { x: (d.x - c.x) / long, z: (d.z - c.z) / long } };
  }

  /** A place beside it: `aside` is to the right of the way it runs, seen from above with z towards the viewer. */
  beside(along: number, aside: number): Spot {
    const { x, z, way } = this.at(along);
    return { x: x - way.z * aside, z: z + way.x * aside };
  }

  /** The nearest point along it, and how far off that is. */
  nearest({ x, z }: Spot): { along: number; away: number } {
    let best = { along: 0, away: Infinity };
    this.spots.forEach((spot, i) => {
      const away = Math.hypot(spot.x - x, spot.z - z);
      if (away < best.away) best = { along: i * this.step, away };
    });
    return best;
  }
}

/** Runs smoothly through b and c, on the way from a to d. */
function between(a: Spot, b: Spot, c: Spot, d: Spot, t: number): Spot {
  const one = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  return { x: one(a.x, b.x, c.x, d.x), z: one(a.z, b.z, c.z, d.z) };
}

/** The snow on the ice, and the light under it. */
export class DitchLight {
  readonly count: number;
  /** How deep each square is buried, from 0 to 1, lane by lane. */
  readonly snow: Float32Array;
  /** How far the light has run each way from the lantern, and how strong it is. */
  from = 0;
  to = 0;
  glow = 0;
  /** The ice can be seen for what it is up to the first, and from the second on. Between them, the field looks like any other snow. */
  shown = BARE;
  shownFrom: number;
  /** Goes up whenever the snow has changed. */
  changes = 0;

  constructor(readonly course: Course, drifts: [number, number][]) {
    this.count = Math.ceil(course.long / CELL);
    this.shownFrom = course.long - BARE;
    this.snow = new Float32Array(this.count * LANES);
    const rand = seeded(311);
    for (let i = 0; i < this.count; i++) {
      const along = (i + 0.5) * CELL;
      for (let lane = 0; lane < LANES; lane++) {
        // A ragged edge, as the wind left it.
        const ragged = (rand() - 0.5) * 0.25;
        const deep = Math.max(0, ...drifts.map(([start, end]) => Math.min(1, (Math.min(along - start, end - along) + ragged) / 0.25)));
        this.snow[i * LANES + lane] = deep;
      }
    }
  }

  /** The snow left on the ice, a character for each square, for saving. */
  get left(): string {
    return Array.from(this.snow, (deep) => Math.round(deep * 35).toString(36)).join('');
  }

  /** Puts back what an earlier visit left. Snow only ever goes, so nothing gets deeper. */
  resume(left: string, shown: number, shownFrom: number): void {
    for (let i = 0; i < this.snow.length; i++) {
      const deep = parseInt(left[i] ?? '', 36) / 35;
      if (deep < this.snow[i]) this.snow[i] = deep;
    }
    this.shown = Math.max(this.shown, shown);
    this.shownFrom = Math.min(this.shownFrom, shownFrom);
    this.changes += 1;
  }

  isShown(along: number): boolean {
    return along < this.shown || along > this.shownFrom;
  }

  private depth(i: number): number {
    let sum = 0;
    for (let lane = 0; lane < LANES; lane++) sum += this.snow[i * LANES + lane];
    return sum / LANES;
  }

  /** Whether light can't get past this place. */
  private buried(i: number): boolean {
    return this.depth(i) > DUSTING;
  }

  /** How deep the snow lies across the whole width here, from 0 to 1. Nothing beyond the ends. */
  deepAt(along: number): number {
    return along < 0 || along >= this.course.long ? 0 : this.depth(Math.floor(along / CELL));
  }

  /** She scratches here for this long. True if any snow went. */
  scratch(spot: Spot, seconds: number): boolean {
    const near = this.course.nearest(spot);
    if (near.away > HALF_WIDTH + RAKE.reach) return false;
    let went = 0;
    const [first, last] = [near.along - RAKE.reach - 0.3, near.along + RAKE.reach + 0.3].map((along) => Math.min(this.count - 1, Math.max(0, Math.floor(along / CELL))));
    for (let i = first; i <= last; i++) {
      if (!this.isShown(i * CELL)) continue;
      for (let lane = 0; lane < LANES; lane++) {
        const deep = this.snow[i * LANES + lane];
        if (deep === 0) continue;
        const at = this.course.beside((i + 0.5) * CELL, ((lane + 0.5) / LANES - 0.5) * 2 * HALF_WIDTH);
        const away = Math.hypot(at.x - spot.x, at.z - spot.z) / RAKE.reach;
        if (away >= 1) continue;
        const left = Math.max(0, deep - RAKE.speed * seconds * Math.min(1, 1.6 * (1 - away)));
        went += deep - left;
        this.snow[i * LANES + lane] = left < 0.03 ? 0 : left;
      }
    }
    if (went > 0) this.changes += 1;
    return went > 1e-6;
  }

  /** `lantern` is where one stands, or null while it is carried. `plugs` are places where something solid is stuck. */
  update(lantern: Spot | null, plugs: number[], seconds: number): void {
    const source = lantern ? this.enters(lantern) : null;
    if (source === null) {
      this.glow = Math.max(0, this.glow - seconds / FADES);
      return;
    }
    // A lantern that has moved starts again from its new place.
    if (this.glow === 0 || source < this.from - 0.3 || source > this.to + 0.3) this.from = this.to = source;
    this.glow = Math.min(1, this.glow + seconds / 0.2);
    const [low, high] = this.clear(source, plugs);
    this.to = this.to > high ? high : Math.min(high, this.to + RUNS * seconds);
    this.from = this.from < low ? low : Math.max(low, this.from - RUNS * seconds);
    // Never past the drift that stops it, whichever way it has run.
    if (source <= this.shown) this.shown = Math.max(this.shown, this.to + AHEAD);
    if (source >= this.shownFrom) this.shownFrom = Math.min(this.shownFrom, this.from - AHEAD);
  }

  /** Where a lantern would shine in from here, even while she carries it. */
  glimmers(lantern: Spot): number | null {
    const at = this.glow > 0 ? null : this.enters(lantern);
    return at !== null && this.isShown(at) ? at : null;
  }

  /** Where a lantern shines in, or null if there is no clear ice beside it. */
  private enters(lantern: Spot): number | null {
    const { along, away } = this.course.nearest(lantern);
    if (away > (along < 0.3 || along > this.course.long - 0.3 ? SHINES_IN_AT_AN_END : SHINES_IN) || !this.isShown(along)) return null;
    return this.buried(Math.min(this.count - 1, Math.floor(along / CELL))) ? null : along;
  }

  /** The clear stretch around a place. */
  private clear(source: number, plugs: number[]): [low: number, high: number] {
    const start = Math.min(this.count - 1, Math.floor(source / CELL));
    let [low, high] = [start, start];
    while (low > 0 && !this.buried(low - 1)) low--;
    while (high < this.count - 1 && !this.buried(high + 1)) high++;
    let [from, to] = [low * CELL, high === this.count - 1 ? this.course.long : (high + 1) * CELL];
    for (const plug of plugs) {
      if (plug >= source) to = Math.min(to, Math.max(source, plug - 0.2));
      else from = Math.max(from, Math.min(source, plug + 0.2));
    }
    return [from, to];
  }

  /** True while the light comes out at the far end. */
  get through(): boolean {
    return this.glow > 0 && this.to >= this.course.long - 1e-3;
  }

  /** Whether the ice at this place is lit. */
  isLit(along: number): boolean {
    return this.glow > 0 && along >= this.from && along <= this.to;
  }
}

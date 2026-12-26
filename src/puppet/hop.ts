import { settle, type Ground, type Perch, type Spot } from '../core/collide';
import type { Push } from '../core/input';
import { seated, type Posture } from './broody';
import { BODY_RADIUS, turnBetween, type Walker } from './walk';

/** How far from her middle something may start for her to hop onto it. Enough with a lantern held out in front. */
const REACH = 1.05;
/** How far to either side she will still take it, in radians: from the way the player pushes, or, standing still, from the way she faces. */
const AIM = { pushed: 1.25, facing: 1.9 };

/** Seconds: a short crouch, then the flight. */
const CROUCH = 0.07;
const FLIGHT = 0.42;
const SMALL_FLIGHT = 0.32;
/** How high a hop goes above a straight line from start to end. */
const ARC = 0.34;
const SMALL_ARC = 0.27;
/** In or out under a roof: just enough to clear the lip. */
const LOW_ARC = 0.16;
/** Seconds the landing shows. She can walk on through it. */
const LANDING = 0.17;

/** Seconds of pushing at the edge before she jumps down, so a hop on the run doesn't throw her straight off. */
const EDGE = 0.3;
/** A press this long before she can hop still counts. */
const REMEMBERS = 0.18;

/** Seconds of keeping still before she sits, of making herself comfortable, and until she nods off. */
const STILL = 1;
const SETTLING = 0.75;
const NODS_OFF = 5;
const RISING = 0.09;

const NOWHERE: Ground['bounds'] = { minX: -Infinity, maxX: Infinity, minZ: -Infinity, maxZ: Infinity };
const between = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

interface Flight {
  from: Spot;
  /** Null for a hop on the spot, where she steers as usual. */
  to: Spot | null;
  /** What she lands on, or null for the floor. */
  onto: Perch | null;
  /** How far her feet are above the floor at each end. */
  start: number;
  end: number;
  /** How high it goes above a straight line. */
  arc: number;
  /** Something roofed at either end. */
  low: boolean;
  heading: number;
  age: number;
}

/** Takes Maude up onto things, down again, and lets her sit on the round ones. */
export class Hopper {
  /** What she stands or sits on, or null on the floor. */
  perch: Perch | null = null;
  private flight: Flight | null = null;
  private wanted = 0;
  private leaning = 0;
  private still = 0;
  private touchedDown = false;
  private sinceLanding = Infinity;
  private sinceRising = Infinity;

  constructor(
    private readonly walker: Walker,
    private readonly ground: Ground,
    /** Runs as she jumps off something. */
    private readonly left: (perch: Perch) => void,
  ) {}

  /** True once for each landing. */
  takeLanding(): boolean {
    const landed = this.touchedDown;
    this.touchedDown = false;
    return landed;
  }

  /** Puts her on the floor at once. */
  drop(): void {
    this.perch = this.flight = null;
    this.still = 0;
    this.wanted = 0;
    this.touchedDown = false;
    this.walker.standOn(null);
  }

  get airborne(): boolean {
    return this.flight !== null;
  }

  /** True while the flight decides where she goes, and the player doesn't. */
  get carried(): boolean {
    return this.flight?.to != null;
  }

  get sitting(): boolean {
    return this.perch?.sitting !== undefined && this.still >= STILL;
  }

  /** What a hop from here would take her onto. */
  inReach(push: Push): Perch | null {
    if (this.flight) return null;
    const { spot } = this.walker;
    const way = this.walker.wayOf(push);
    const heading = way ?? this.walker.heading;
    const aim = way === null ? AIM.facing : AIM.pushed;
    let best: Perch | null = null;
    let closest = Infinity;
    for (const perch of this.ground.perches ?? []) {
      if (perch === this.perch) continue;
      // Pushing her out to arm's length tells how close the edge is, whatever its shape.
      const away = REACH - between(spot, settle(spot, REACH, { bounds: NOWHERE, solids: [perch.solid] }));
      if (away >= REACH - 1e-6) continue;
      const to = landingOn(perch, spot);
      const aside = Math.abs(turnBetween(heading, Math.atan2(to.x - spot.x, to.z - spot.z)));
      // Straight ahead counts for more than a little closer.
      const cost = away + aside * 0.4;
      if (aside > aim || cost >= closest || !this.clear(spot, to, perch)) continue;
      best = perch;
      closest = cost;
    }
    return best;
  }

  /** The player pressed Hop. */
  ask(): void {
    this.wanted = REMEMBERS;
  }

  /** `busy` is true while a peck has her feet planted. True means that a hop began. */
  update(push: Push, busy: boolean, seconds: number): boolean {
    this.sinceLanding += seconds;
    this.sinceRising += seconds;
    if (this.flight) this.fly(this.flight, seconds);
    let began = false;
    if (this.wanted > 0 && !this.flight && !busy) {
      this.hop(push);
      began = true;
    }
    this.wanted = Math.max(0, this.wanted - seconds);
    if (!this.perch || this.flight) return began;

    const way = this.walker.wayOf(push);
    if (way === null && !busy) {
      this.still += seconds;
      this.leaning = 0;
      return began;
    }
    this.getUp();
    if (way === null) return began;
    const { spot } = this.walker;
    const next = { x: spot.x + Math.sin(way) * 0.05, z: spot.z + Math.cos(way) * 0.05 };
    this.leaning = between(next, onTop(this.perch, next)) > 0.03 ? this.leaning + seconds : 0;
    if (this.leaning < EDGE) return began;
    this.jumpDown(way);
    return true;
  }

  /** How far her feet are above the floor. */
  get level(): number {
    const { flight } = this;
    if (!flight) return this.perch?.height ?? 0;
    const t = this.progress(flight);
    return flight.start + (flight.end - flight.start) * t + flight.arc * 4 * t * (1 - t);
  }

  /** What hopping and sitting add to her pose, and how far she sinks onto her seat. */
  posture(pose: number, carrying: boolean): { posture: Partial<Posture>; sink: number } | null {
    const flip = pose % 2 ? 1 : -1;
    if (this.flight) {
      const t = this.progress(this.flight);
      if (t <= 0) return { posture: { fold: 0.45, body: 0.14, neck: 0.08, head: -0.1, wings: 0.25 }, sink: 0 };
      if (this.flight.low) return { posture: { fold: 0.85, body: 0.1, neck: 0.5, head: -0.35, wings: 0.2, tail: 0.1 }, sink: 0 };
      // Up with her chest, down with her feet out, flapping all the way.
      const pitch = t < 0.5 ? -0.14 : 0.06;
      return { posture: { fold: t < 0.75 ? 0.42 : 0.12, body: pitch, neck: -pitch, wings: flip > 0 ? 0.85 : 0.35, raise: flip > 0 ? 0.7 : 0, tail: -0.12 }, sink: 0 };
    }
    if (this.sinceLanding < LANDING && !this.sitting) return { posture: { fold: 0.5, body: 0.13, neck: 0.08, head: -0.1, wings: 0.45 }, sink: 0 };
    if (this.sinceRising < RISING) return { posture: { fold: 0.5, wings: 0.25 }, sink: 0.5 * this.deep };
    if (!this.sitting) return null;

    const sat = this.still - STILL;
    if (sat < SETTLING) {
      // She lowers herself with a wriggle to each side.
      const fold = Math.min(1, 0.25 + sat / (SETTLING * 0.6));
      return { posture: { fold, roll: Math.floor(pose / 2) % 2 ? 0.12 : -0.12, wings: 0.32, neck: -0.06, tail: flip * 0.06 }, sink: fold * this.deep };
    }
    const breath = Math.sin((pose / 24) * Math.PI * 2) * 0.014;
    // With a lantern in her beak she stays awake, or it would go out in the straw.
    const { body, ...rest } = sat > NODS_OFF && !carrying && this.perch?.facesOut === undefined ? seated.dozing : seated.sitting;
    return { posture: { ...rest, body: body + breath }, sink: this.deep };
  }

  /** Which way she has to face where she sits, if it matters. */
  get facesOut(): number | undefined {
    return this.sitting ? this.perch?.facesOut : undefined;
  }

  private get deep(): number {
    return this.perch?.sitting === undefined ? 0 : this.perch.height - this.perch.sitting;
  }

  private getUp(): void {
    if (this.sitting) this.sinceRising = 0;
    this.still = 0;
  }

  private progress({ age, to }: Flight): number {
    return Math.min(1, Math.max(0, (age - CROUCH) / (to ? FLIGHT : SMALL_FLIGHT)));
  }

  private hop(push: Push): void {
    this.wanted = 0;
    const onto = this.inReach(push);
    if (onto) this.leave(landingOn(onto, this.walker.spot), onto);
    else if (this.perch) this.jumpDown(this.walker.wayOf(push) ?? this.walker.heading);
    else this.flight = { from: this.walker.spot, to: null, onto: null, start: 0, end: 0, arc: SMALL_ARC, low: false, heading: 0, age: 0 };
  }

  private jumpDown(way: number): void {
    const to = this.wayDown(way);
    // Hemmed in on every side, she stays up and flaps.
    if (to) this.leave(to, null);
    else this.flight = { from: this.walker.spot, to: this.walker.spot, onto: this.perch, start: this.level, end: this.level, arc: this.perch?.facesOut === undefined ? ARC : LOW_ARC, low: this.perch?.facesOut !== undefined, heading: way, age: 0 };
    this.leaning = 0;
  }

  private leave(to: Spot, onto: Perch | null): void {
    const { spot } = this.walker;
    const low = onto?.facesOut !== undefined || this.perch?.facesOut !== undefined;
    this.flight = {
      from: spot, to, onto, start: this.level, end: onto?.height ?? 0, arc: low ? LOW_ARC : ARC, low,
      heading: Math.atan2(to.x - spot.x, to.z - spot.z), age: 0,
    };
    if (this.perch) this.left(this.perch);
    this.perch = null;
    this.still = 0;
  }

  private fly(flight: Flight, seconds: number): void {
    flight.age += seconds;
    const t = this.progress(flight);
    if (flight.to) {
      const { from, to, heading } = flight;
      this.walker.glide({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }, heading, seconds);
    }
    if (t < 1) return;
    this.flight = null;
    this.sinceLanding = 0;
    this.touchedDown = true;
    // After a hop on the spot she walks on without a hitch.
    if (!flight.to) return;
    this.perch = flight.onto;
    this.still = this.perch?.facesOut === undefined ? 0 : STILL;
    // Up here only the top of the thing is floor.
    this.walker.standOn(this.perch ? topOf(this.perch) : null);
  }

  /** The nearest clear floor beside the thing she is on, as close as possible to where she wants to go. */
  private wayDown(way: number): Spot | null {
    const { spot } = this.walker;
    for (let turn = 0; turn <= 12; turn++) {
      const angle = way + (turn % 2 ? 1 : -1) * Math.ceil(turn / 2) * (Math.PI / 6);
      for (let away = BODY_RADIUS; away < 2; away += 0.05) {
        const to = { x: spot.x + Math.sin(angle) * away, z: spot.z + Math.cos(angle) * away };
        if (between(to, settle(to, BODY_RADIUS, this.ground)) > 1e-6) continue;
        if (this.clear(spot, to, null)) return to;
        break;
      }
    }
    return null;
  }

  /** Whether nothing stands between two spots but the things she leaves and lands on. A hop goes over nothing else. */
  private clear(from: Spot, to: Spot, onto: Perch | null): boolean {
    const own = [this.perch?.solid, onto?.solid];
    const ground = { ...this.ground, solids: this.ground.solids.filter((solid) => !own.includes(solid)) };
    const steps = Math.ceil(between(from, to) / 0.1);
    for (let i = 1; i <= steps; i++) {
      const spot = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
      if (between(spot, settle(spot, BODY_RADIUS * 0.8, ground)) > 1e-6) return false;
    }
    return true;
  }
}

/** The closest place for her middle on top of something. */
function onTop({ x, z, top }: Perch, spot: Spot): Spot {
  return {
    x: Math.min(x + top.halfWidth, Math.max(x - top.halfWidth, spot.x)),
    z: Math.min(z + top.halfDepth, Math.max(z - top.halfDepth, spot.z)),
  };
}

/** Between the near edge and the middle, so there is room left to walk on. */
function landingOn(perch: Perch, from: Spot): Spot {
  const near = onTop(perch, from);
  return { x: (near.x + perch.x) / 2, z: (near.z + perch.z) / 2 };
}

/** The top of something as ground to walk on. */
function topOf({ x, z, top }: Perch): Ground {
  const [w, d] = [top.halfWidth + BODY_RADIUS, top.halfDepth + BODY_RADIUS];
  return { bounds: { minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d }, solids: [] };
}

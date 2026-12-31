import { MathUtils } from 'three/webgpu';
import { ground, HALF, LENGTH, middle, obstacles, sizes, START, things } from './course';

/** The rules of the sledding game. It knows nothing about drawing, so tests can play it. */

/** Units a second at the top and at the bottom. */
const SPEED = { top: 7.5, bottom: 11.5 };
const GRAVITY = 14;
const HOP = 5.3;
/** Sideways, at full push. */
const STEER = 6.2;
/** How long after leaving the snow, or before touching it, a press on Hop still counts, in seconds. */
const GRACE = 0.13;
/** A bump costs this many things. */
export const LOSES = 3;
/** How far the tower may lean before its top falls off. */
export const TOPPLES = 0.55;
const SPINS = 0.9;
const STEP = 1 / 90;

export type News =
  | { what: 'takes' | 'spills'; thing: number }
  | { what: 'bumps'; into: number; loses: number[] }
  | { what: 'lands'; hard: number }
  | { what: 'hops' | 'flies' | 'arrives' };

export class Run {
  s = START;
  x = middle(START);
  y = ground(this.x, START);
  /** Down the slope, sideways and up. */
  speed = 0;
  aside = 0;
  rises = 0;
  going = false;
  airborne = false;
  over = false;
  /** What is on her head, from the bottom up, as places in the list of things. */
  readonly load: number[] = [];
  /** How far the tower leans, to the right if positive. */
  lean = 0;
  /** Seconds left of a spin, after a bump with nothing to lose. */
  spin = 0;
  time = 0;
  private leaning = 0;
  private sinceSpill = 1;
  private wantsHop = 0;
  private offGround = 0;
  private readonly gone = new Set<number>();
  private readonly hit = new Set<number>();
  private news: News[] = [];

  /** How tall the tower is. */
  get tall(): number {
    return this.load.reduce((sum, thing) => sum + sizes[things[thing].kind].tall, 0);
  }

  get height(): number {
    return this.y - ground(this.x, this.s);
  }

  /** Whether a thing is still lying where it was. */
  lies(thing: number): boolean {
    return !this.gone.has(thing);
  }

  go(): void {
    this.going = true;
  }

  /** `push` is from -1, left, to 1. Returns what has happened since the last time. */
  update(push: number, hop: boolean, seconds: number): News[] {
    this.news = [];
    if (hop) this.wantsHop = GRACE;
    const steps = Math.max(1, Math.ceil(seconds / STEP));
    if (this.going) for (let i = 0; i < steps && !this.over; i++) this.move(push, seconds / steps);
    return this.news;
  }

  private move(push: number, seconds: number): void {
    this.time += seconds;
    this.wantsHop -= seconds;
    this.sinceSpill += seconds;
    this.spin = Math.max(0, this.spin - seconds);

    const wanted = MathUtils.lerp(SPEED.top, SPEED.bottom, this.s / LENGTH);
    this.speed += (wanted - this.speed) * (1 - Math.exp(-0.95 * seconds));
    const before = this.aside;
    this.aside += (push * STEER - this.aside) * (1 - Math.exp(-(this.airborne ? 2.5 : 6.5) * seconds));
    const out = this.x - middle(this.s);
    const beyond = Math.abs(out) - HALF;
    if (beyond > 0) {
      this.aside -= Math.sign(out) * beyond * 60 * seconds;
      this.speed -= this.speed * Math.min(1, beyond) * 0.5 * seconds;
    }
    this.s += this.speed * seconds;
    this.x = MathUtils.clamp(this.x + this.aside * seconds, middle(this.s) - HALF - 1.5, middle(this.s) + HALF + 1.5);

    this.fly(seconds);
    this.sway(this.aside - before, seconds);
    this.meet();
    if (this.s >= LENGTH) {
      this.s = LENGTH;
      this.over = true;
      this.news.push({ what: 'arrives' });
    }
  }

  private fly(seconds: number): void {
    const floor = ground(this.x, this.s);
    if (this.airborne) {
      this.offGround += seconds;
      this.rises -= GRAVITY * seconds;
      this.y += this.rises * seconds;
      if (this.wantsHop > 0 && this.offGround < GRACE && this.rises < HOP * 0.6) this.hop();
      if (this.y > floor) return;
      const hard = -this.rises - this.speed * 0.2;
      this.airborne = false;
      this.y = floor;
      // On along the snow, or she would skip down the slope like a stone.
      const soon = 0.02;
      this.rises = (ground(this.x + this.aside * soon, this.s + this.speed * soon) - floor) / soon;
      this.leaning += Math.sign(this.lean || 1) * Math.min(1, hard * 0.05) * Math.min(1, this.load.length / 8);
      this.news.push({ what: 'lands', hard });
      return;
    }
    const falls = this.y + (this.rises - GRAVITY * seconds) * seconds;
    if (falls > floor + 0.012) {
      this.airborne = true;
      this.offGround = 0;
      this.y = falls;
      this.news.push({ what: 'flies' });
    } else {
      this.rises = MathUtils.clamp((floor - this.y) / seconds, -6, 6);
      this.y = floor;
    }
    if (this.wantsHop > 0) this.hop();
  }

  private hop(): void {
    this.wantsHop = 0;
    this.offGround = GRACE;
    this.airborne = true;
    // Off the lip of a ramp a hop adds to the jump.
    this.rises = HOP + this.rises * 0.6;
    this.news.push({ what: 'hops' });
  }

  /** The tower is thrown the other way when she steers, and swings back. A tall one is thrown further. */
  private sway(turned: number, seconds: number): void {
    const { load } = this;
    this.leaning -= turned * 0.036 * load.length;
    this.leaning -= (this.lean * 30 + this.leaning * 3.4) * seconds;
    this.lean += this.leaning * seconds;
    if (load.length === 0) this.lean = this.leaning = 0;
    if (Math.abs(this.lean) < TOPPLES || this.sinceSpill < 0.35) return;
    this.sinceSpill = 0;
    this.leaning *= 0.35;
    this.news.push({ what: 'spills', thing: load.pop()! });
  }

  private meet(): void {
    const height = this.height;
    things.forEach(({ kind, s, x, high }, i) => {
      if (this.gone.has(i) || Math.abs(this.s - s) > 0.55) return;
      if (Math.abs(this.x - middle(s) - x) > sizes[kind].wide + 0.55) return;
      // What hangs up can be caught with whatever is on her head already.
      if (high === undefined ? height > 0.6 : height + 0.9 + this.tall < high) return;
      this.gone.add(i);
      this.load.push(i);
      if (kind === 'snowman') this.speed *= 0.6;
      this.news.push({ what: 'takes', thing: i });
    });
    obstacles.forEach(({ s, x, wide, tall }, i) => {
      if (this.hit.has(i) || Math.abs(this.s - s) > 0.4 || height > tall * 0.75) return;
      const out = this.x - middle(s) - x;
      if (Math.abs(out) > wide + 0.32) return;
      this.hit.add(i);
      this.speed *= 0.3;
      this.aside = Math.sign(out || 1) * 2.6;
      const loses = this.load.splice(Math.max(0, this.load.length - LOSES));
      if (loses.length === 0) this.spin = SPINS;
      this.news.push({ what: 'bumps', into: i, loses });
    });
  }
}

export const SPIN_SECONDS = SPINS;

import type { Push } from '../core/input';
import { settle, type Ground, type Spot } from '../core/collide';

/** Units a second at full push. About two of her own lengths: a busy shuffle. */
export const WALK_SPEED = 1.9;
/** How much floor she needs around her. */
export const BODY_RADIUS = 0.36;
/** How quickly she reaches full speed and stops. High, so she answers at once. */
const GRIP = 14;
const TURN = 13;
const LUNGE = 20;
/** Units a second. Faster than she walks, so walking on never wins. */
const BACK_OFF = 3.2;

/** The shortest way round from one heading to another. */
export function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Where Maude is and how fast she is going. It moves smoothly, on every frame. */
export class Walker {
  /** What she holds out in front, which must not go through walls either. */
  front: { ahead: number; radius: number } | null = null;
  /** Ground covered since the start, which drives her legs. */
  travelled = 0;
  speed = 0;
  velocity: Spot = { x: 0, z: 0 };
  private readonly floor: Ground;

  constructor(
    public spot: Spot,
    /** 0 faces +z, a quarter turn faces +x. */
    public heading: number,
    private ground: Ground,
    /** The ground direction that points up the screen. */
    private readonly up: Spot,
  ) {
    this.spot = settle(spot, BODY_RADIUS, ground);
    this.floor = ground;
  }

  /** The heading a push points to, or null without one. */
  wayOf(push: Push): number | null {
    if (Math.hypot(push.x, push.y) <= 0.01) return null;
    const { up } = this;
    return Math.atan2(up.x * push.y - up.z * push.x, up.z * push.y + up.x * push.x);
  }

  /** Makes the top of something her whole ground, or, with null, puts her back on the floor. */
  standOn(top: Ground | null): void {
    this.ground = top ?? this.floor;
    this.velocity = { x: 0, z: 0 };
  }

  /** Moves her through the air, over whatever is below. Her legs don't count it as walking. */
  glide(spot: Spot, heading: number, seconds: number): void {
    if (seconds <= 0) return;
    this.velocity = { x: (spot.x - this.spot.x) / seconds, z: (spot.z - this.spot.z) / seconds };
    this.speed = 0;
    this.spot = spot;
    this.heading += turnBetween(this.heading, heading) * (1 - Math.exp(-TURN * seconds));
  }

  move(push: Push, seconds: number): void {
    if (seconds <= 0) return;
    const { up } = this;
    const wanted = {
      x: (up.x * push.y - up.z * push.x) * WALK_SPEED,
      z: (up.z * push.y + up.x * push.x) * WALK_SPEED,
    };
    const ease = 1 - Math.exp(-GRIP * seconds);
    this.velocity.x += (wanted.x - this.velocity.x) * ease;
    this.velocity.z += (wanted.z - this.velocity.z) * ease;
    if (Math.hypot(push.x, push.y) > 0.01) {
      this.heading += turnBetween(this.heading, Math.atan2(wanted.x, wanted.z)) * (1 - Math.exp(-TURN * seconds));
    }
    const before = this.spot;
    this.spot = settle({ x: before.x + this.velocity.x * seconds, z: before.z + this.velocity.z * seconds }, BODY_RADIUS, this.ground);
    this.keepFrontClear(seconds);
    // What she really covered, so her legs slow down when she pushes against a wall.
    this.cover(before, seconds);
    if (this.speed < 0.02 && Math.hypot(push.x, push.y) < 0.01) this.speed = 0;
  }

  /** Turns to face a spot and shuffles to `ahead` away from it, in about a tenth of a second. */
  lunge(target: Spot, ahead: number, seconds: number): void {
    if (seconds <= 0) return;
    this.velocity = { x: 0, z: 0 };
    const before = this.spot;
    const [dx, dz] = [target.x - before.x, target.z - before.z];
    const away = Math.hypot(dx, dz);
    if (away > 1e-3) {
      const ease = 1 - Math.exp(-LUNGE * seconds);
      this.heading += turnBetween(this.heading, Math.atan2(dx, dz)) * ease;
      const step = ((away - ahead) / away) * ease;
      this.spot = settle({ x: before.x + dx * step, z: before.z + dz * step }, BODY_RADIUS, this.ground);
    }
    this.cover(before, seconds);
  }

  /** Turns on the spot. */
  turnTo(heading: number, seconds: number): void {
    this.heading += turnBetween(this.heading, heading) * (1 - Math.exp(-TURN * seconds));
    this.keepFrontClear(seconds);
  }

  private cover(before: Spot, seconds: number): void {
    const covered = Math.hypot(this.spot.x - before.x, this.spot.z - before.z);
    this.travelled += covered;
    this.speed = covered / seconds;
  }

  /** Backs her off when what she holds would go into something. A little at a time, so turning at a wall is no jolt. */
  private keepFrontClear(seconds: number): void {
    if (!this.front) return;
    const { ahead, radius } = this.front;
    const front = { x: this.spot.x + Math.sin(this.heading) * ahead, z: this.spot.z + Math.cos(this.heading) * ahead };
    const free = settle(front, radius, this.ground);
    const [dx, dz] = [free.x - front.x, free.z - front.z];
    const inside = Math.hypot(dx, dz);
    if (inside < 1e-6) return;
    const share = Math.min(1, (BACK_OFF * seconds) / inside);
    this.spot = settle({ x: this.spot.x + dx * share, z: this.spot.z + dz * share }, BODY_RADIUS, this.ground);
  }
}

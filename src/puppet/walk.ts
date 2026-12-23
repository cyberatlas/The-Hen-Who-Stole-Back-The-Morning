import type { Push } from '../core/input';
import { settle, type Ground, type Spot } from '../core/collide';

/** Units a second at full push. About two of her own lengths: a busy shuffle. */
export const WALK_SPEED = 1.9;
/** How much floor she needs around her. */
export const BODY_RADIUS = 0.36;
/** How quickly she reaches full speed and stops. High, so she answers at once. */
const GRIP = 14;
const TURN = 13;

/** The shortest way round from one heading to another. */
export function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Where Maude is and how fast she is going. It moves smoothly, on every frame. */
export class Walker {
  /** Ground covered since the start, which drives her legs. */
  travelled = 0;
  speed = 0;
  private velocity: Spot = { x: 0, z: 0 };

  constructor(
    public spot: Spot,
    /** 0 faces +z, a quarter turn faces +x. */
    public heading: number,
    private readonly ground: Ground,
    /** The ground direction that points up the screen. */
    private readonly up: Spot,
  ) {
    this.spot = settle(spot, BODY_RADIUS, ground);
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
    // What she really covered, so her legs slow down when she pushes against a wall.
    const covered = Math.hypot(this.spot.x - before.x, this.spot.z - before.z);
    this.travelled += covered;
    this.speed = covered / seconds;
    if (this.speed < 0.02 && Math.hypot(push.x, push.y) < 0.01) this.speed = 0;
  }
}

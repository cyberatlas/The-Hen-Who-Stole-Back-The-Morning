import { MathUtils, Vector3 } from 'three/webgpu';
import type { Spot } from './collide';
import { homeward, type Shot } from './outlook';

/** Seconds from the snow outside, round the coop and in under its lifted roof. */
const ARRIVES = 3.4;
/** Seconds for the letters to get out of the way first. */
const WAITS = 0.35;
/** Measured from the doorway: out in the snow at hen height, a little to one side, looking up at the sky over the roof. */
const FROM = new Vector3(2.4, 1.45, -15.8);
const AT = new Vector3(-1.75, 4.8, 0);
const FOV = 42;
/** A narrow screen still shows this much to each side: the tangent of half the angle. The whole coop. */
const HALF_WIDE = 0.31;

/** The first picture of the game: the coop from outside, with its door shut and one window lit. */
export class TitleShot {
  readonly position: Vector3;
  readonly target: Vector3;
  private since: number | null = null;

  constructor(doorway: Spot) {
    const foot = new Vector3(doorway.x, 0, doorway.z);
    this.position = FROM.clone().add(foot);
    this.target = AT.clone().add(foot);
  }

  /** The player has tapped. */
  enter(): void {
    this.since ??= 0;
  }

  /** Straight inside, for tests. */
  skip(): void {
    this.since = WAITS + ARRIVES;
  }

  update(seconds: number): void {
    if (this.since !== null) this.since += seconds;
  }

  /** 1 is outside, 0 is the usual view of the room. */
  get amount(): number {
    return this.since === null ? 1 : 1 - MathUtils.smootherstep(this.since, WAITS, WAITS + ARRIVES);
  }

  get over(): boolean {
    return this.since !== null && this.since >= WAITS + ARRIVES;
  }

  blend(usual: Shot, aspect: number): Shot {
    if (this.over) return usual;
    const fov = Math.max(FOV, MathUtils.radToDeg(2 * Math.atan(HALF_WIDE / aspect)));
    return homeward(usual, this, fov, this.amount);
  }
}

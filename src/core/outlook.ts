import { Color, MathUtils, Vector3 } from 'three/webgpu';
import { palette } from '../light/palette';
import type { Spot } from './collide';

/** Where the camera stands, what it looks at, and how far the fog lets it see. */
export interface Shot {
  position: Vector3;
  target: Vector3;
  /** Vertical field of view, in degrees. */
  fov: number;
  fog: { near: number; far: number; color: Color };
}

/** Seconds to come down to the doorway, and to go back. */
const DOWN = 2.6;
const BACK = 1.5;
/** Looking home, it goes in a little ahead of her, or the wall would hide her. */
const HOME = { back: 1.2, ahead: 0.75, over: 1.5 };
/** A narrow screen still shows this much of the farm to each side: the tangent of half the angle. */
const HALF_WIDE = 0.205;
const FOV = 40;
/** Out of doors the far things fade to a paler blue than the night above them. */
const HAZE = new Color(palette.nightHaze);

/** The doorway, seen from above. Outside is towards -z. */
export interface Doorway {
  x: number;
  z: number;
}

/** Brings the camera down to hen height to look out of a door, and takes it back up when she comes in. */
export class Outlook {
  private progress = 0;
  /** True from the door's first opening until she walks away from it. */
  private revealing = false;
  private outside = false;

  constructor(private readonly doorway: Doorway) {}

  /** The door has just been opened, so show what is behind it. */
  reveal(): void {
    this.revealing = true;
  }

  update(maude: Spot, seconds: number, looksHome = false): void {
    const { x, z } = this.doorway;
    const within = Math.abs(maude.x - x) < 1.1 && maude.z < z + 1.45;
    this.revealing &&= within;
    // Two lines a little apart, so the camera can't dither on the threshold.
    this.outside = maude.z < z + (looksHome ? -HOME.ahead : this.outside ? 0.3 : 0.05);
    const looking = this.revealing || this.outside;
    this.progress = MathUtils.clamp(this.progress + (looking ? seconds / DOWN : -seconds / (looksHome ? HOME.back : BACK)), 0, 1);
  }

  /** True while she is over the threshold. */
  get isOutside(): boolean {
    return this.outside;
  }

  /** 0 is the usual view, 1 is looking out. */
  get amount(): number {
    return MathUtils.smootherstep(this.progress, 0, 1);
  }

  /** The shot for this moment, somewhere between the usual one and `outside`, the one out of doors. */
  blend(usual: Shot, outside: Pick<Shot, 'position' | 'target'> & { looksHome: boolean }, aspect: number): Shot {
    const { amount } = this;
    if (amount === 0) return usual;
    const fov = Math.max(FOV, MathUtils.radToDeg(2 * Math.atan(HALF_WIDE / aspect)));
    const target = usual.target.clone().lerp(outside.target, amount);
    return {
      // Looking home, the two cameras face each other: go round her, not through her.
      position: outside.looksHome ? around(usual, outside, target, amount) : usual.position.clone().lerp(outside.position, amount),
      target,
      fov: MathUtils.lerp(usual.fov, fov, amount),
      fog: {
        near: MathUtils.lerp(usual.fog.near, 9, amount), far: MathUtils.lerp(usual.fog.far, 95, amount),
        color: usual.fog.color.clone().lerp(HAZE, amount),
      },
    };
  }
}

/** Part of the way from one shot to another on a curve about what they look at, over the open side of the room. */
function around(from: Pick<Shot, 'position' | 'target'>, to: Pick<Shot, 'position' | 'target'>, target: Vector3, amount: number): Vector3 {
  const [a, b] = [from, to].map((shot) => shot.position.clone().sub(shot.target));
  const start = Math.atan2(a.x, a.z);
  let sweep = Math.atan2(b.x, b.z) - start;
  // The room is open towards the usual camera, so stay on its side.
  if (sweep < 0) sweep += Math.PI * 2;
  if (start < 0) sweep -= Math.PI * 2;
  const turn = start + sweep * amount;
  const back = MathUtils.lerp(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), amount);
  return new Vector3(Math.sin(turn) * back, MathUtils.lerp(a.y, b.y, amount) + HOME.over * Math.sin(amount * Math.PI), Math.cos(turn) * back).add(target);
}

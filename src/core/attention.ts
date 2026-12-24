import { MathUtils } from 'three/webgpu';

interface Spot {
  x: number;
  z: number;
}

/** Seconds to turn from Maude to someone else, or back. Slow, like a hand on a tripod. */
const TURN = 1.4;
/** How far towards the other one the camera looks. Half, so that neither is cut off on an upright screen. */
const SHARE = 0.5;
/** Closer than `near` they both fit on screen. Beyond `far` the camera stays with Maude. */
const REACH = { near: 4.4, far: 6 };

/** Lets the camera take in someone else while they have something to say. */
export class Attention {
  constructor(private amount = 0) {}

  turn(watching: boolean, seconds: number): void {
    this.amount = MathUtils.clamp(this.amount + ((watching ? 1 : -1) * seconds) / TURN, 0, 1);
  }

  /** The place to look at. It lets go of the other one as Maude walks away. */
  between(maude: Spot, other: Spot): Spot {
    const away = Math.hypot(other.x - maude.x, other.z - maude.z);
    const share = SHARE * MathUtils.smoothstep(this.amount, 0, 1) * (1 - MathUtils.smoothstep(away, REACH.near, REACH.far));
    return { x: MathUtils.lerp(maude.x, other.x, share), z: MathUtils.lerp(maude.z, other.z, share) };
  }
}

import { Vector3 } from 'three/webgpu';

/** How long the camera takes to catch up, in seconds. Long enough to glide, short enough to keep her in view. */
const LAG = 0.38;
/** It looks this many seconds ahead of her, so the player sees where she is going. */
const LEAD = 0.45;

export interface Limits {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The point the camera looks at. It glides after Maude and stops short of the walls. */
export class Follow {
  readonly target: Vector3;
  private readonly velocity = new Vector3();

  constructor(
    spot: { x: number; z: number },
    private readonly height: number,
    private readonly limits: Limits,
  ) {
    this.target = this.goal(spot, { x: 0, z: 0 });
  }

  /** A critically damped spring: it speeds up and slows down softly and never swings past. */
  update(spot: { x: number; z: number }, velocity: { x: number; z: number }, seconds: number): void {
    const goal = this.goal(spot, velocity);
    const pull = 2 / LAG;
    // Exact for any frame length, so a slow frame cannot throw the camera off.
    const fade = Math.exp(-pull * seconds);
    const gap = this.target.clone().sub(goal);
    const push = this.velocity.clone().addScaledVector(gap, pull).multiplyScalar(seconds);
    this.velocity.addScaledVector(push, -pull).multiplyScalar(fade);
    this.target.copy(goal).add(gap.add(push).multiplyScalar(fade));
  }

  private goal(spot: { x: number; z: number }, velocity: { x: number; z: number }): Vector3 {
    const { minX, maxX, minZ, maxZ } = this.limits;
    return new Vector3(
      Math.min(maxX, Math.max(minX, spot.x + velocity.x * LEAD)),
      this.height,
      Math.min(maxZ, Math.max(minZ, spot.z + velocity.z * LEAD)),
    );
  }
}

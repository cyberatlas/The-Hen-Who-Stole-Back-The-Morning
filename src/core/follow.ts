import { Vector3 } from 'three/webgpu';
import { Spring } from './spring';

/** How long the camera takes to catch up, in seconds. Long enough to glide, short enough to keep her in view. */
export const LAG = 0.38;
/** It looks this many seconds ahead of her, so the player sees where she is going. */
export const LEAD = 0.45;

export interface Limits {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The point the camera looks at. It glides after Maude and stops short of the walls. */
export class Follow {
  readonly target: Vector3;
  private readonly spring: Spring;

  constructor(
    spot: { x: number; z: number },
    private readonly height: number,
    private readonly limits: Limits,
  ) {
    this.target = this.goal(spot, { x: 0, z: 0 });
    this.spring = new Spring(this.target, LAG);
  }

  /** `lift` raises its gaze, for somebody up high. */
  update(spot: { x: number; z: number }, velocity: { x: number; z: number }, seconds: number, lift = 0): void {
    const goal = this.goal(spot, velocity);
    goal.y += lift;
    this.spring.update(goal, seconds);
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

import type { Vector3 } from 'three/webgpu';

/** Moves a point after a goal: a critically damped spring speeds up and slows down softly and never swings past. */
export class Spring {
  private readonly velocity: Vector3;

  /** `lag` is how long it takes to catch up, in seconds. */
  constructor(
    readonly point: Vector3,
    private readonly lag: number,
  ) {
    this.velocity = point.clone().set(0, 0, 0);
  }

  update(goal: Vector3, seconds: number): void {
    const pull = 2 / this.lag;
    // Exact for any frame length, so a slow frame cannot throw the camera off.
    const fade = Math.exp(-pull * seconds);
    const gap = this.point.clone().sub(goal);
    const push = this.velocity.clone().addScaledVector(gap, pull).multiplyScalar(seconds);
    this.velocity.addScaledVector(push, -pull).multiplyScalar(fade);
    this.point.copy(goal).add(gap.add(push).multiplyScalar(fade));
  }
}

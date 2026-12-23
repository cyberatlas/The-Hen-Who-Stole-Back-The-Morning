/** Puppets change pose this many times a second. The camera, fog and flames do not wait for it. */
export const POSES_PER_SECOND = 12;

/** Counts poses. Everything a puppet does is worked out from the pose number, not from the time. */
export class Stepper {
  /** The number of the pose on show. */
  pose = 0;
  private waiting = 0;

  /** Shows the next pose at the very next tick, so a press is answered at once. */
  hurry(): void {
    this.waiting = 1;
  }

  /** Moves time on. True when a new pose is due. */
  tick(seconds: number): boolean {
    this.waiting += seconds * POSES_PER_SECOND;
    // The small allowance keeps rounding from holding a pose one frame too long.
    const due = Math.floor(this.waiting + 1e-6);
    this.waiting -= due;
    this.pose += due;
    return due > 0;
  }
}

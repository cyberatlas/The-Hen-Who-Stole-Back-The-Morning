/** How lively it swings: turns per second times 2π, and how fast it calms down. */
const PULL = 8.5;
const CALM = 2.6;
/** How strongly a change of speed throws it. */
const THROW = 1.1;
const LIMIT = 0.5;
const STEP = 1 / 120;

/**
 * Something hanging from a point, like a lantern from a beak. It lags when the
 * point sets off and swings past when it stops. It moves on every frame.
 */
export class Swing {
  /** How far it leans towards +x and +z, in radians. */
  x = 0;
  z = 0;
  private speedX = 0;
  private speedZ = 0;

  /** The point it hangs from changed speed by this much. */
  jolt(x: number, z: number): void {
    this.speedX -= x * THROW;
    this.speedZ -= z * THROW;
  }

  update(seconds: number): void {
    for (let left = seconds; left > 1e-9; left -= STEP) {
      const step = Math.min(left, STEP);
      this.speedX += (-PULL * PULL * Math.sin(this.x) - CALM * this.speedX) * step;
      this.speedZ += (-PULL * PULL * Math.sin(this.z) - CALM * this.speedZ) * step;
      this.x += this.speedX * step;
      this.z += this.speedZ * step;
    }
    const lean = Math.hypot(this.x, this.z);
    if (lean > LIMIT) {
      // The handle has caught on the beak.
      this.x *= LIMIT / lean;
      this.z *= LIMIT / lean;
      this.speedX *= 0.5;
      this.speedZ *= 0.5;
    }
  }

  /** Standing on something: it stops swinging at once, but not in one jump. */
  rest(seconds: number): void {
    const fade = Math.exp(-22 * seconds);
    this.x *= fade;
    this.z *= fade;
    this.speedX = this.speedZ = 0;
  }
}

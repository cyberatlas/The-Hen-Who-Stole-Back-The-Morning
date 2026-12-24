import type { Spot } from './collide';
import type { Push } from './input';

/** How far the thumb may wander from where it was before the push gets its plain meaning back: the cosine of the angle. */
const SAME = 0.35;

export interface Steering {
  push: Push;
  /** The ground direction that this push calls up. */
  up: Spot;
}

/**
 * Keeps Maude going the way she was going while the camera swings round her. Without it, the
 * push that made the camera turn would suddenly mean the other way. As soon as the player lets
 * go or pushes somewhere else, up is up the screen again.
 */
export class Steer {
  private held: { stick: Push; push: Push; up: Spot } | null = null;
  private last: Steering = { push: { x: 0, y: 0 }, up: { x: 0, z: -1 } };

  /** `up` is what will be up the screen once the camera has turned. */
  hold(stick: Push, up: Spot): void {
    if (Math.hypot(stick.x, stick.y) < 0.1) return;
    const { push, up: was } = this.last;
    const [x, z] = [was.x * push.y - was.z * push.x, was.z * push.y + was.x * push.x];
    this.held = { stick: { ...stick }, push: { x: z * up.x - x * up.z, y: x * up.x + z * up.z }, up };
  }

  /** True while a push still means what it meant before the camera turned. */
  get holding(): boolean {
    return this.held !== null;
  }

  /** What the push means now. `up` is up the screen at this moment. */
  read(stick: Push, up: Spot): Steering {
    const { held } = this;
    const long = Math.hypot(stick.x, stick.y);
    if (held) {
      const was = Math.hypot(held.stick.x, held.stick.y);
      const same = long > 0.05 && (stick.x * held.stick.x + stick.y * held.stick.y) / (long * was) > SAME;
      if (!same) this.held = null;
      else {
        // Leaning the thumb to the right still takes her to the right of the screen.
        const x = held.push.x + stick.x - held.stick.x;
        const y = held.push.y * (long / was);
        const over = Math.max(1, Math.hypot(x, y));
        return (this.last = { push: { x: x / over, y: y / over }, up: held.up });
      }
    }
    return (this.last = { push: stick, up: { ...up } });
  }
}

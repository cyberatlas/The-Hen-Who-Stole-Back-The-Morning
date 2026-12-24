import type { Spot } from './collide';
import type { Push } from './input';

/** The thumb trembles. Only what goes beyond this many radians is a change of mind. */
const TREMBLE = 0.16;
/** A push that jumps this far at once is a new one: another key, or a thumb thrown across. */
const NEW_PUSH = 1.9;
/** How quickly a moving thumb gets its plain meaning back. At 2, a thumb slid from down to up, as the camera comes round, never changes her way. */
const CATCHES_UP = 2;

/**
 * Keeps Maude going the way she was going while the camera comes round after her. A push that is
 * held still means the same direction on the ground. As the thumb moves, up becomes up the screen
 * again, bit by bit, and when the player lets go it is so at once.
 */
export class Steer {
  /** How far the push's meaning is from the plain one, in radians clockwise. */
  private offset = 0;
  private last: { thumb: number; camera: number } | null = null;
  private anchor = 0;

  /** What the push means, given what is up the screen at this moment. */
  read(stick: Push, up: Spot): Push {
    const long = Math.hypot(stick.x, stick.y);
    if (long < 0.1) {
      this.last = null;
      this.offset = 0;
      return stick;
    }
    const thumb = Math.atan2(stick.x, stick.y);
    const camera = Math.atan2(up.x, -up.z);
    if (this.last === null || Math.abs(wrap(thumb - this.last.thumb)) > NEW_PUSH) {
      this.offset = 0;
      this.anchor = thumb;
    } else {
      this.offset = wrap(this.offset - wrap(camera - this.last.camera));
      this.catchUp(thumb);
    }
    this.last = { thumb, camera };
    const way = thumb + this.offset;
    return { x: Math.sin(way) * long, y: Math.cos(way) * long };
  }

  private catchUp(thumb: number): void {
    const moved = wrap(thumb - this.anchor);
    const beyond = Math.max(0, Math.abs(moved) - TREMBLE) * Math.sign(moved);
    if (beyond === 0) return;
    this.anchor = wrap(this.anchor + beyond);
    // Nearly opposite, both ways round are as near. Take the one that suits the thumb.
    if (Math.abs(this.offset) > 1.75 && Math.sign(this.offset) !== Math.sign(beyond)) this.offset -= Math.sign(this.offset) * Math.PI * 2;
    const left = Math.max(0, Math.abs(this.offset) - Math.abs(beyond) * CATCHES_UP);
    this.offset = Math.sign(this.offset) * left;
  }
}

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

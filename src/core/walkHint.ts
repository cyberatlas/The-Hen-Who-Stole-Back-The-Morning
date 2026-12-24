import { paperBehind } from './paper';
import { followWay } from './way';

/** Seconds to let the player find out alone, and how far she walks before the slip has done its job. */
const WAIT = 0.7;
const ENOUGH = 0.5;

/** A slip of paper that says how to walk, from when Maude is first free to until she does. */
export class WalkHint {
  private readonly slip = document.createElement('p');
  private waited = 0;
  private from: number | null = null;
  private learned = false;

  constructor(parent: HTMLElement) {
    this.slip.className = 'walk-hint';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    followWay((way) => {
      this.slip.textContent = way === 'touch' ? 'Drag here to walk' : 'WASD or arrow keys to walk';
      // On touch it lies where the thumb goes.
      this.slip.classList.toggle('left', way === 'touch');
    });
  }

  /** `travelled` is the ground she has covered on her own feet. */
  update(free: boolean, travelled: number, seconds: number): void {
    if (this.learned || !free) return;
    this.from ??= travelled;
    this.waited += seconds;
    this.learned = travelled - this.from > ENOUGH;
    this.slip.hidden = this.learned || this.waited < WAIT;
  }
}

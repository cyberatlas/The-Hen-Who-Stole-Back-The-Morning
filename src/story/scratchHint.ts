import { paperBehind } from '../core/paper';
import { followWay } from '../core/way';

/** Seconds beside something buried before a slip says how to scratch. */
const LEARNS = 5;

/** A slip of paper with nothing on it yet, or with these words. */
export function slipOf(parent: HTMLElement, look: string, words = ''): HTMLElement {
  const slip = document.createElement('p');
  slip.className = look;
  slip.setAttribute('role', 'status');
  slip.hidden = true;
  slip.textContent = words;
  parent.append(slip);
  paperBehind(slip, 'slip');
  return slip;
}

/** Says how to scratch, to a player who stands beside something buried and has not found out alone. */
export class ScratchHint {
  learned = false;
  private readonly slip: HTMLElement;
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip = slipOf(parent, 'walk-hint');
    followWay((way) => (this.slip.textContent = way === 'touch' ? 'Hold Peck to scratch' : 'Hold E to scratch'));
  }

  update(here: boolean, seconds: number): void {
    if (here) this.waited += seconds;
    this.slip.hidden = this.learned || !here || this.waited < LEARNS;
  }

  /** Beside a covered part of the trail. */
  say(): void {
    this.slip.hidden = this.learned;
  }
}

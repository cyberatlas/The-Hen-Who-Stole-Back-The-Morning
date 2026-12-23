import { paperBehind } from './paper';
import { followWay } from './way';

/** The round paper button under the right thumb. Players with a keyboard never see it. */
export class PeckButton {
  private readonly button = document.createElement('button');

  constructor(parent: HTMLElement, press: () => void) {
    this.button.type = 'button';
    this.button.className = 'peck';
    this.button.append('Peck');
    parent.append(this.button);
    paperBehind(this.button, 'round');
    followWay((way) => (this.button.hidden = way !== 'touch'));

    // On touching, not on letting go, so she answers at once.
    this.button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      press();
    });
    // Keeps Safari from taking quick pecks, or a peck while walking, for a zoom.
    this.button.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    // A press from a screen reader or a focused button comes without a pointer.
    this.button.addEventListener('click', (event) => {
      if (event.detail === 0) press();
    });
  }

  /** Stirs the paper while there is something to pick up. */
  invite(ready: boolean): void {
    this.button.classList.toggle('ready', ready);
  }
}

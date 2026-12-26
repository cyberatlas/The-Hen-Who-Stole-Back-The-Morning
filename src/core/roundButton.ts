import { paperBehind } from './paper';
import { followWay } from './way';

/** A round paper button for the right thumb, placed by its name in style.css. Players with a keyboard never see it. */
export class RoundButton {
  private readonly button = document.createElement('button');

  constructor(parent: HTMLElement, name: 'Peck' | 'Hop', press: () => void, letGo: () => void = () => {}) {
    this.button.type = 'button';
    this.button.className = `round ${name.toLowerCase()}`;
    this.button.append(name);
    parent.append(this.button);
    paperBehind(this.button, 'round');
    followWay((way) => (this.button.hidden = way !== 'touch'));

    // On touching, not on letting go, so she answers at once.
    this.button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      press();
      // The thumb may slide off the paper before it comes up.
      const { pointerId } = event;
      const up = (end: PointerEvent): void => {
        if (end.pointerId !== pointerId) return;
        for (const name of ['pointerup', 'pointercancel'] as const) window.removeEventListener(name, up);
        letGo();
      };
      for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, up);
    });
    // Keeps Safari from taking quick pecks, or a peck while walking, for a zoom.
    this.button.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    // A press from a screen reader or a focused button comes without a pointer.
    this.button.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      press();
      letGo();
    });
  }

  /** Stirs the paper while there is something to do it to. */
  invite(ready: boolean): void {
    this.button.classList.toggle('ready', ready);
  }
}

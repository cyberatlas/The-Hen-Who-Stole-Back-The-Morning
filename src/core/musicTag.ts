import type { Place } from '../music/places';
import { paperBehind } from './paper';
import type { Programme } from './programme';

const NAMES: Record<Place, string> = { coop: 'Coop', yard: 'Yard', porch: 'Porch' };

/** A tag for choosing each place's tune by ear, while standing in it. Only for comparing. */
export class MusicTag {
  private readonly button = document.createElement('button');

  constructor(parent: HTMLElement, private readonly programme: Programme) {
    this.button.type = 'button';
    this.button.className = 'tag';
    this.button.addEventListener('click', () => {
      programme.next();
      this.update();
      // Let go, so later keys go to Maude and not to this button.
      this.button.blur();
    });
    this.update();
    parent.append(this.button);
    paperBehind(this.button, 'slip');
  }

  update(): void {
    const words = `${NAMES[this.programme.place]} music: ${this.programme.tune?.name ?? 'off'}`;
    if (this.button.textContent !== words) this.button.textContent = words;
  }
}

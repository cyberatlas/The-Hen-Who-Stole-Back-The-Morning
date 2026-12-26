import { paperBehind } from './paper';
import type { Programme } from './programme';

/** A slip of paper with the song's name on it. Each tap picks another song, and after the last the game chooses again. */
export class MusicTag {
  private readonly button = document.createElement('button');

  constructor(parent: HTMLElement, private readonly programme: Programme, tapped: () => void = () => {}) {
    this.button.type = 'button';
    this.button.className = 'tag';
    this.button.addEventListener('click', (event) => {
      programme.next();
      tapped();
      this.update();
      // Let go, so later keys go to Maude and not to this button.
      if (event.detail > 0) this.button.blur();
    });
    this.update();
    parent.append(this.button);
    paperBehind(this.button, 'slip');
  }

  update(): void {
    const { automatic, song } = this.programme;
    const words = `${automatic ? 'Auto music' : 'Your pick'}: ${song.name}`;
    if (this.button.textContent !== words) this.button.textContent = words;
  }
}

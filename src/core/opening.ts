import { paperBehind } from './paper';
import type { Sound } from './sound';
import { onTap } from './tap';
import { followWay } from './way';

/** A slip of paper that asks for the first tap. Dragging to walk does not count: Safari stays silent after a drag. */
export class Invitation {
  private readonly slip = document.createElement('p');
  /** Whether the player has yet to answer. */
  waiting = true;

  constructor(private readonly sound: Pick<Sound, 'awake'>, private readonly answered: () => void, again = false) {
    this.slip.className = 'invitation';
    this.slip.setAttribute('role', 'status');
    document.body.append(this.slip);
    paperBehind(this.slip, 'slip');
    const to = again ? 'carry on' : 'begin';
    followWay((way) => (this.slip.textContent = way === 'touch' ? `Tap to ${to}` : `Click or press a key to ${to}`));
    onTap(document.body, () => this.answer());
    // Tab is only on its way to a button.
    window.addEventListener('keydown', ({ key }) => {
      if (key !== 'Tab' && key !== 'Shift') this.answer();
    });
  }

  /** Something else may wake the sound first. */
  update(): void {
    if (this.sound.awake) this.answer();
  }

  private answer(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.slip.remove();
    this.answered();
  }
}

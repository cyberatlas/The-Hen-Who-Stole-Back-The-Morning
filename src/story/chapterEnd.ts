import { paperBehind } from '../core/paper';

/** The way on: she has no light with her, the snow is still in the way, or she has been under before. */
const HINTS = {
  dark: 'It’s dark out there. She’ll want her lantern.',
  buried: 'It’s only snow under the gate. Hold Peck to scratch.',
  open: 'There’s room under the gate. Try a peck.',
};

/** Seconds at the gate before it shows. */
const AFTER = 0.8;

/** The last page of the chapter: a slip of paper, once Maude has followed the prints as far as she can. */
export class ChapterEnd {
  private readonly slip = document.createElement('div');
  private readonly next = document.createElement('small');
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    const title = document.createElement('strong');
    title.textContent = 'End of Chapter 1';
    const words = document.createElement('span');
    words.textContent = 'The prints go on, into the corn.';
    this.slip.append(title, words, this.next);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
  }

  get showing(): boolean {
    return !this.slip.hidden;
  }

  /** It folds itself away when she leaves the gate, and is there again when she comes back. */
  update(atTheGate: boolean, way: keyof typeof HINTS, seconds: number): void {
    if (this.next.textContent !== HINTS[way]) this.next.textContent = HINTS[way];
    this.waited = atTheGate ? this.waited + seconds : 0;
    this.slip.hidden = this.waited < AFTER;
  }
}

import { paperBehind } from '../core/paper';

/** Seconds at the gate before it shows. */
const AFTER = 0.8;

/** The last page of the chapter: a slip of paper, once Maude has followed the prints as far as she can. */
export class ChapterEnd {
  private readonly slip = document.createElement('div');
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    const title = document.createElement('strong');
    title.textContent = 'End of Chapter 1';
    const words = document.createElement('span');
    words.textContent = 'The prints go on, into the corn.';
    const next = document.createElement('small');
    next.textContent = 'Chapter 2 is still on the craft table.';
    this.slip.append(title, words, next);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
  }

  get showing(): boolean {
    return !this.slip.hidden;
  }

  /** It folds itself away when she leaves the gate, and is there again when she comes back. */
  update(atTheGate: boolean, seconds: number): void {
    this.waited = atTheGate ? this.waited + seconds : 0;
    this.slip.hidden = this.waited < AFTER;
  }
}

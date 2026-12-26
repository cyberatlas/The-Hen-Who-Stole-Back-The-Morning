import { paperBehind } from '../core/paper';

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

  /** The way on is a peck at the gate, with her lantern. */
  private say(withLantern: boolean): void {
    const hint = withLantern ? 'There’s room under the gate. Try a peck.' : 'It’s dark out there. She’ll want her lantern.';
    if (this.next.textContent !== hint) this.next.textContent = hint;
  }

  /** It folds itself away when she leaves the gate, and is there again when she comes back. */
  update(atTheGate: boolean, withLantern: boolean, seconds: number): void {
    this.say(withLantern);
    this.waited = atTheGate ? this.waited + seconds : 0;
    this.slip.hidden = this.waited < AFTER;
  }
}

import type { CardText } from './performance';

/** How far along its bottom edge the card points at whoever speaks. The same as in style.css. */
const POINTER = 0.78;

/** The paper card that carries a character's words. It hangs just above whoever is speaking. */
export class PaperCard {
  private readonly element = document.createElement('p');
  private text: CardText | null = null;

  constructor(parent: HTMLElement) {
    this.element.className = 'card';
    this.element.setAttribute('role', 'status');
    this.element.hidden = true;
    parent.append(this.element);
  }

  show(text: CardText | null): void {
    if (text === this.text) return;
    this.text = text;
    this.element.hidden = text === null;
    this.element.classList.toggle('loud', text?.loud ?? false);
    this.element.replaceChildren(
      ...(text?.lines ?? []).map((line) => {
        const row = document.createElement('span');
        row.textContent = line;
        return row;
      }),
    );
  }

  /** Points the card's corner at a place on screen, but keeps the whole card in view. */
  place(x: number, y: number, tilt: number): void {
    if (!this.text) return;
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const edge = 14;
    // With no room above, it moves to one side rather than cover the speaker's face.
    const aside = Math.max(0, height + edge - y) * 1.5;
    const left = Math.min(Math.max(x - width * POINTER - aside, edge), document.body.offsetWidth - width - edge);
    const top = Math.max(y - height, edge);
    this.element.style.transform = `translate(${left}px, ${top}px) rotate(${tilt}rad)`;
  }
}

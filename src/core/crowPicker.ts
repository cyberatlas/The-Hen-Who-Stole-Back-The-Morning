import { throats, type Throat } from '../puppet/reginaldVoice';
import { paperBehind } from './paper';

/** Shown in previews only: tap a number to hear that crow, and Reginald keeps it. */
export function addCrowPicker(parent: HTMLElement, choose: (throat: Throat) => void): void {
  const slip = document.createElement('div');
  slip.className = 'tag crows';
  slip.append('Crow:');
  const buttons = throats.map((throat, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(i + 1);
    button.setAttribute('aria-label', `Crow ${i + 1}, ${throat.name}`);
    button.setAttribute('aria-pressed', String(i === 0));
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      choose(throat);
      button.blur();
    });
    return button;
  });
  slip.append(...buttons);
  parent.append(slip);
  paperBehind(slip, 'slip');
}

import { paperBehind } from '../core/paper';
import type { Steps } from './steps';
import { styles, type Style } from './styles';

/** The ones still in the running, first the one the game starts with. */
export const running: Style[] = (['cork', 'band', 'mix'] as const).map((id) => styles.find((style) => style.id === id)!);

/** A tag for changing how her feet sound while she walks. Only for comparing. */
export function addStepsTag(parent: HTMLElement, steps: Steps): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag';
  const label = () => (button.textContent = `Steps: ${steps.style.name}`);
  button.addEventListener('click', () => {
    steps.style = running[(running.indexOf(steps.style) + 1) % running.length];
    label();
    // Let go, so later keys go to Maude and not to this button.
    button.blur();
  });
  label();
  parent.append(button);
  paperBehind(button, 'slip');
}

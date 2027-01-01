import { paperBehind } from './paper';

/** Seconds the second tap has before the tag goes back to asking. */
const SURE_WITHIN = 4;

/**
 * A paper tag on the title, for a player with a saved game who wants the story from
 * the beginning. It takes two taps, since what it forgets can't be brought back.
 */
export function addStartAgain(parent: HTMLElement, forget: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'luggage start-again';
  let sure = false;
  let timer = 0;
  const ask = (second: boolean) => {
    sure = second;
    button.textContent = second ? 'Tap again to forget' : 'Start again';
  };
  // A tap here is not the tap that begins the game, nor the one that wakes the sound.
  for (const name of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
    button.addEventListener(name, (event) => event.stopPropagation());
  }
  button.addEventListener('click', () => {
    window.clearTimeout(timer);
    if (sure) {
      forget();
      return;
    }
    ask(true);
    timer = window.setTimeout(() => ask(false), SURE_WITHIN * 1000);
  });
  ask(false);
  parent.append(button);
  paperBehind(button, 'tag');
  return button;
}

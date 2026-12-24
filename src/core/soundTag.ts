import { paperBehind } from './paper';
import type { Sound } from './sound';

/**
 * A paper tag that lets the player hear the game even in silent mode. The page
 * can't tell whether silent mode is on, so the tag only says what the game does.
 * `onAloud` plays something short, so a tap is answered with a sound.
 */
export function addSoundTag(parent: HTMLElement, sound: Sound, onAloud: () => void): void {
  // Only Safari lets a page choose. Everywhere else there is nothing to offer.
  if (!navigator.audioSession) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'luggage';
  const label = () => (button.textContent = sound.aloud ? 'Sound: always on' : 'Sound: follows the bell');
  button.addEventListener('click', (event) => {
    sound.aloud = !sound.aloud;
    label();
    if (sound.aloud) onAloud();
    // Let go, so later keys go to Maude and not to this button.
    if (event.detail > 0) button.blur();
  });
  label();
  parent.append(button);
  paperBehind(button, 'tag');
}

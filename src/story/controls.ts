/** The controls reminder's words. Only what works today: a new control adds one entry here. */

export type Way = 'keyboard' | 'touch';

/** A little drawing beside the words. */
export type ControlPicture =
  /** Paper key caps, one group after another. */
  | { kind: 'keys'; groups: string[][] }
  /** A small screen with its left half shaded and a thumb on it. */
  | { kind: 'leftHalf' }
  /** A small screen with the Peck button in its corner. */
  | { kind: 'peckButton' };

export interface Control {
  action: string;
  keyboard: { words: string; picture?: ControlPicture };
  touch: { words: string; picture?: ControlPicture };
}

export const CONTROLS: Control[] = [
  {
    action: 'Walk',
    keyboard: {
      words: 'WASD or arrow keys',
      picture: { kind: 'keys', groups: [['W', 'A', 'S', 'D'], ['↑', '←', '↓', '→']] },
    },
    touch: { words: 'Drag anywhere on the left half', picture: { kind: 'leftHalf' } },
  },
  {
    action: 'Peck: pick up, put down, talk, use',
    keyboard: { words: 'E or Enter', picture: { kind: 'keys', groups: [['E'], ['Enter']] } },
    touch: { words: 'The round Peck button', picture: { kind: 'peckButton' } },
  },
  {
    action: 'Hear Reginald again',
    keyboard: { words: 'Click Reginald' },
    touch: { words: 'Tap Reginald' },
  },
];

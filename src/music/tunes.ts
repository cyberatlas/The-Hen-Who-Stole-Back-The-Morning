/**
 * The tunes, as data. A bar ends with "|". Each word is what to play and for how
 * many beats: `D4:1.5`, a strummed `A3+D4+F4:1`, `x` for a knock on the strings
 * or a hit on a drum, `o` for a soft one, `.` for a rest. Beats in a bar must add up, and a test checks that they do.
 */
const DRUMS = ['sack', 'scoop', 'broom'] as const;
export type Drum = (typeof DRUMS)[number];
export type Player = 'bass' | 'strings' | 'box' | Drum;

export const isDrum = (player: Player): player is Drum => (DRUMS as readonly Player[]).includes(player);

export interface Part {
  player: Player;
  /** How loud, next to the others. */
  volume: number;
  score: string;
}

export interface Tune {
  name: string;
  beatsPerMinute: number;
  beatsPerBar: number;
  /** Every second note of this many beats comes late. 0.5 is even, 0.67 a full shuffle. */
  swing: { beats: number; lean: number };
  parts: Part[];
  /**
   * Who plays in each four bars, for a tune whose players come and go. The list may
   * go on past the end of the tune, which then starts again under it. Without a
   * list everyone plays all the time.
   */
  sections?: Player[][];
}

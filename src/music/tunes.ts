/**
 * The tunes, as data. A bar ends with "|". Each word is what to play and for how
 * many beats: `D4:1.5`, a strummed `A3+D4+F4:1`, `x` for a knock on the strings,
 * `.` for a rest. Beats in a bar must add up, and a test checks that they do.
 */
export type Player = 'bass' | 'strings' | 'box';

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
}

/** The farm's tune. Slow and funky. The bass has the good part, and the music box answers it. */
export const barnGroove: Tune = {
  name: 'Barn groove',
  beatsPerMinute: 88,
  beatsPerBar: 4,
  swing: { beats: 0.25, lean: 0.59 },
  parts: [
    {
      player: 'bass',
      volume: 1,
      score: `
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.5 F#3:.5 .:.25 A2:.25 .:.5 C3:.5 G#2:.5 |
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.5 A2:.5 .:1 C3:.25 C#3:.25 D3:.25 G#2:.25 |
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.5 F#3:.5 .:.25 A2:.25 .:.5 C3:.5 G#2:.5 |
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.25 F#3:.25 A3:.5 .:.5 F#3:.25 E3:.25 D3:.5 F#2:.5 |
        F2:.75 F2:.25 .:.5 A2:.5 .:.25 C3:.25 .:.5 E3:.5 F2:.5 |
        E2:.75 E2:.25 .:.5 G2:.5 .:.25 B2:.25 .:.5 D3:.5 E2:.5 |
        D3:.75 D3:.25 .:.5 A2:.5 .:.25 C3:.25 .:.5 A2:.5 D3:.5 |
        E2:1 .:.5 G#2:.5 B2:.5 .:.5 D3:.5 G#2:.5 |
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.5 F#3:.5 .:.25 A2:.25 .:.5 C3:.5 G#2:.5 |
        A2:.75 A2:.25 .:.5 C3:.5 .:.25 D3:.25 .:.5 E3:.5 G2:.5 |
        D3:.75 D3:.25 .:.25 F#3:.25 A3:.5 .:.5 E3:.25 D3:.25 C3:.25 B2:.25 G#2:.5 |`,
    },
    {
      player: 'strings',
      volume: 0.62,
      score: `
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 F#3+C4+E4:.25 x:.25 .:.25 F#3+C4+E4:.25 .:.5 x:.5 F#3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 F#3+C4+E4:.25 x:.25 .:.25 F#3+C4+E4:.25 .:.5 x:.5 F#3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 F#3+C4+E4:.25 x:.25 .:.25 F#3+C4+E4:.25 .:.5 x:.5 F#3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:1 F#3+C4+E4:.5 x:.5 .:1 F#3+C4+E4:.25 x:.25 x:.5 |
        A3+C4+E4:1.5 x:.5 A3+C4+E4:.5 .:.5 x:.5 x:.5 |
        G3+B3+D4:1.5 x:.5 G3+B3+D4:.5 .:.5 x:.5 x:.5 |
        A3+C4+F4:1.5 x:.5 A3+C4+F4:.5 .:.5 x:.5 x:.5 |
        G#3+B3+D4:1 .:.5 x:.5 G#3+B3+D4:.5 x:.25 x:.25 G#3+D4+E4:1 |
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 F#3+C4+E4:.25 x:.25 .:.25 F#3+C4+E4:.25 .:.5 x:.5 F#3+C4+E4:.5 x:.5 |
        .:.5 x:.25 x:.25 G3+C4+E4:.25 x:.25 .:.25 G3+C4+E4:.25 .:.5 x:.5 G3+C4+E4:.5 x:.5 |
        .:1 F#3+C4+E4:.5 x:.5 .:1 F#3+C4+E4:.25 x:.25 x:.5 |`,
    },
    {
      player: 'box',
      volume: 0.7,
      score: `
        .:.5 E5:.5 G5:.5 A5:1 .:1.5 |
        .:.5 A5:.25 G5:.25 E5:.5 D5:.5 E5:1 .:1 |
        .:.5 E5:.5 G5:.5 A5:.5 C6:1 .:1 |
        B5:.5 A5:.5 F#5:1 .:2 |
        .:.5 E5:.5 G5:.5 A5:1 .:1.5 |
        .:.5 C6:.25 A5:.25 F#5:.5 E5:.5 D5:1 .:1 |
        E5:.75 D5:.25 C5:.5 D5:.5 E5:1 .:1 |
        .:4 |
        A5:1.5 G5:.5 E5:1 .:1 |
        G5:1.5 E5:.5 D5:1 .:1 |
        F5:.5 E5:.5 D5:.5 A4:.5 C5:1 .:1 |
        B4:.5 D5:.5 E5:.5 G#5:1 .:1.5 |
        .:.5 E5:.5 G5:.5 A5:1 .:1.5 |
        .:.5 A5:.25 G5:.25 E5:.5 D5:.5 E5:1 .:1 |
        .:.5 C5:.5 D5:.5 E5:.5 A5:1 .:1 |
        .:4 |`,
    },
  ],
};

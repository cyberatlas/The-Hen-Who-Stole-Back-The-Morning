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

/** Slow and funky. The bass has the good part, and the music box answers it. */
const barnGroove: Tune = {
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

/** A hen creeping about at night, and sure that nobody can hear her. */
const tiptoe: Tune = {
  name: 'Tiptoe',
  beatsPerMinute: 108,
  beatsPerBar: 4,
  swing: { beats: 0.5, lean: 0.64 },
  parts: [
    {
      player: 'bass',
      volume: 0.9,
      score: `
        D3:1 .:.5 D3:.5 A2:1 .:1 |
        D3:1 .:1 F3:.5 E3:.5 D3:1 |
        G2:1 .:1 D3:1 .:.5 G2:.5 |
        A2:1 .:1 C#3:1 E3:1 |
        D3:1 .:.5 D3:.5 A2:1 .:1 |
        Bb2:1 .:1 F3:1 D3:1 |
        A2:1 .:1 C#3:.5 E3:.5 A2:1 |
        D3:1 A2:1 D3:1 .:1 |
        G2:1 .:1 Bb2:1 D3:1 |
        D3:1 .:1 A2:1 F2:1 |
        C3:1 .:1 E3:1 G2:1 |
        F2:1 .:1 A2:1 C3:1 |
        Bb2:1 .:1 D3:1 F3:1 |
        E3:1 .:1 Bb2:1 G2:1 |
        A2:1 .:1 C#3:1 E3:1 |
        A2:1 G2:.5 F2:.5 E2:1 A2:1 |`,
    },
    {
      player: 'strings',
      volume: 0.55,
      score: `
        .:1 A3+D4+F4:.5 .:1.5 A3+D4+F4:.5 x:.5 |
        .:1 A3+D4+F4:.5 .:1.5 A3+D4+F4:.5 x:.5 |
        .:1 Bb3+D4+G4:.5 .:1.5 Bb3+D4+G4:.5 x:.5 |
        .:1 A3+C#4+G4:.5 .:1.5 A3+C#4+G4:.5 x:.5 |
        .:1 A3+D4+F4:.5 .:1.5 A3+D4+F4:.5 x:.5 |
        .:1 Ab3+D4+F4:.5 .:1.5 Ab3+D4+F4:.5 x:.5 |
        .:1 A3+C#4+G4:.5 .:1.5 A3+C#4+G4:.5 x:.5 |
        .:1 A3+D4+F4:.5 .:.5 x:.5 x:.5 A3+D4+F4:1 |
        .:1 Bb3+D4+G4:.5 .:1.5 Bb3+D4+G4:.5 x:.5 |
        .:1 A3+D4+F4:.5 .:1.5 A3+D4+F4:.5 x:.5 |
        .:1 Bb3+E4+G4:.5 .:1.5 Bb3+E4+G4:.5 x:.5 |
        .:1 A3+C4+F4:.5 .:1.5 A3+C4+F4:.5 x:.5 |
        .:1 Bb3+D4+F4:.5 .:1.5 Bb3+D4+F4:.5 x:.5 |
        .:1 Bb3+D4+G4:.5 .:1.5 Bb3+D4+G4:.5 x:.5 |
        .:1 A3+C#4+G4:.5 .:1.5 A3+C#4+G4:.5 x:.5 |
        A3+C#4+G4:.5 .:2.5 x:.5 x:.5 |`,
    },
    {
      player: 'box',
      volume: 0.7,
      score: `
        D5:.5 F5:.5 A5:1 .:.5 G#5:.5 A5:1 |
        .:1 F5:.5 E5:.5 D5:1 .:1 |
        Bb5:1 .:.5 A5:.5 G5:1 .:1 |
        .:.5 E5:.5 G5:.5 F5:.5 E5:1 C#5:1 |
        D5:.5 F5:.5 A5:1 .:.5 G#5:.5 A5:1 |
        .:1 D6:.5 C6:.5 Ab5:1 .:1 |
        G5:.5 .:.5 E5:.5 .:.5 C#5:.5 E5:.5 .:1 |
        D5:1.5 .:2.5 |
        D5:1 G5:1 Bb5:2 |
        A5:1 F5:1 D5:2 |
        E5:1 G5:1 Bb5:1.5 A5:.5 |
        A5:2 F5:1 .:1 |
        D5:.5 F5:.5 Bb5:1 .:.5 A5:.5 F5:1 |
        .:1 G5:1 E5:1 Bb4:1 |
        C#5:.5 E5:.5 G5:1 .:.5 F5:.5 E5:1 |
        .:4 |`,
    },
  ],
};

/** A lullaby waltz. It stops one note before its ending, every time, like the night. */
const windingDown: Tune = {
  name: 'Winding down',
  beatsPerMinute: 88,
  beatsPerBar: 3,
  swing: { beats: 0.5, lean: 0.53 },
  parts: [
    {
      player: 'bass',
      volume: 0.6,
      score: `
        C3:2.5 .:.5 | B2:2.5 .:.5 | A2:2.5 .:.5 | Ab2:2.5 .:.5 |
        G2:2.5 .:.5 | A2:2.5 .:.5 | D3:2.5 .:.5 | G2:2.5 .:.5 |
        F2:2.5 .:.5 | G2:2.5 .:.5 | E2:2.5 .:.5 | A2:2.5 .:.5 |
        F2:2.5 .:.5 | Ab2:2.5 .:.5 | G2:2.5 .:.5 | G2:2 .:1 |`,
    },
    {
      player: 'strings',
      volume: 0.5,
      score: `
        .:1 G3:.5 C4:.5 E4:.5 C4:.5 | .:1 G3:.5 B3:.5 E4:.5 B3:.5 |
        .:1 A3:.5 C4:.5 F4:.5 C4:.5 | .:1 Ab3:.5 C4:.5 F4:.5 C4:.5 |
        .:1 G3:.5 C4:.5 E4:.5 C4:.5 | .:1 G3:.5 C#4:.5 E4:.5 C#4:.5 |
        .:1 A3:.5 D4:.5 F4:.5 D4:.5 | .:1 B3:.5 D4:.5 F4:.5 D4:.5 |
        .:1 A3:.5 C4:.5 F4:.5 C4:.5 | .:1 B3:.5 D4:.5 G4:.5 D4:.5 |
        .:1 G3:.5 B3:.5 E4:.5 B3:.5 | .:1 A3:.5 C4:.5 E4:.5 C4:.5 |
        .:1 A3:.5 C4:.5 F4:.5 C4:.5 | .:1 Ab3:.5 C4:.5 F4:.5 C4:.5 |
        .:1 G3:.5 C4:.5 E4:.5 C4:.5 | .:1 G3+B3+F4:2 |`,
    },
    {
      player: 'box',
      volume: 1,
      score: `
        E5:1.5 G5:.5 C6:1 | B5:2 G5:1 | A5:1.5 G5:.5 F5:1 | C6:2 Ab5:1 |
        G5:1.5 E5:.5 G5:1 | E5:2 C#5:1 | D5:1 F5:1 A5:1 | G5:2 .:1 |
        A5:1.5 C6:.5 A5:1 | B5:1.5 A5:.5 G5:1 | G5:1.5 B5:.5 G5:1 | E5:2 C5:1 |
        F5:1 A5:1 C6:1 | C6:1 Ab5:1 F5:1 | E5:2 D5:1 | B4:2 .:1 |`,
    },
  ],
};

export const tunes: Tune[] = [barnGroove, tiptoe, windingDown];

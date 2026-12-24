import { barnGroove, type Tune } from './tunes';

// Finished tunes that no place plays yet, kept for later chapters and to build on.
// To use one, give it to `band.choose`. Until then it adds nothing to the game's size.

/** A hen creeping about at night, and sure that nobody can hear her. */
export const tiptoe: Tune = {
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
export const windingDown: Tune = {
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

/** Every tune there is. The tests check them all, so a saved one still works when it is wanted. */
export const songbook: Tune[] = [barnGroove, tiptoe, windingDown];

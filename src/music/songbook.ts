import type { Tune } from './tunes';

// Finished tunes besides Barn groove. src/music/places.ts says which can play where.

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

/** Barn groove gone out alone at night: slower, thinner, and stopping to listen. */
export const afterDark: Tune = {
  name: 'After dark',
  beatsPerMinute: 72,
  beatsPerBar: 4,
  swing: { beats: 0.25, lean: 0.56 },
  parts: [
    {
      player: 'bass',
      volume: 0.9,
      score: `
        A2:1.5 .:1 C3:.5 D3:.5 E3:.5 |
        A2:1.5 .:1.5 G2:.5 F#2:.5 |
        F2:1.5 .:1 A2:.5 C3:1 |
        E2:1.5 .:1 G#2:.5 B2:.5 G#2:.5 |
        A2:1.5 .:1 C3:.5 D3:.5 E3:.5 |
        D3:1.5 .:1 A2:.5 F2:1 |
        F2:1.5 .:1 A2:.5 C3:.5 A2:.5 |
        E2:1.5 .:1 B2:.5 D3:.5 G#2:.5 |
        C3:1.5 .:1 G2:.5 E2:1 |
        B2:1.5 .:1 F2:.5 D3:1 |
        F2:1.5 .:.5 E2:1 G#2:1 |
        A2:2 .:2 |`,
    },
    {
      player: 'strings',
      volume: 0.45,
      score: `
        .:2 A3+C4+E4:1 .:.5 x:.5 |
        .:2 A3+C4+E4:1 .:1 |
        .:2 A3+C4+E4:1 .:.5 x:.5 |
        .:2 G#3+D4+E4:1 .:1 |
        .:2 A3+C4+E4:1 .:.5 x:.5 |
        .:2 A3+D4+F4:1 .:.5 x:.5 |
        .:2 A3+C4+E4:1 .:1 |
        .:2 G#3+D4+E4:1 .:.5 x:.5 |
        .:2 G3+C4+E4:1 .:1 |
        .:2 F3+B3+D4:1 .:.5 x:.5 |
        .:1 A3+C4+F4:1 .:1 G#3+D4+E4:1 |
        .:2 A3+C4+E4:1 .:1 |`,
    },
    {
      player: 'box',
      volume: 0.8,
      score: `
        .:.5 E5:.5 G5:.5 A5:2 .:.5 |
        .:4 |
        .:.5 A5:.25 G5:.25 E5:.5 C5:1.5 .:1 |
        .:1 B4:.5 D5:.5 G#4:1 .:1 |
        .:.5 E5:.5 G5:.5 A5:.5 C6:1.5 .:.5 |
        A5:.5 F5:.5 D5:1.5 .:1.5 |
        .:.5 A5:.25 G5:.25 E5:.5 D5:.5 C5:1 .:1 |
        B4:1.5 .:2.5 |
        G5:1 E5:.5 D5:.5 C5:1 .:1 |
        F5:1 D5:.5 C5:.5 B4:1 .:1 |
        A4:.5 C5:.5 E5:1 D5:.5 B4:.5 G#4:1 |
        A4:2 .:2 |`,
    },
    {
      player: 'broom',
      volume: 0.16,
      score: `
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:1 x:.5 o:.5 |
        .:1 x:1 .:2 |`,
    },
  ],
};

/** A twelve-bar blues for stamping through snow in boots that are too big. */
export const snowBoots: Tune = {
  name: 'Snow boots',
  beatsPerMinute: 92,
  beatsPerBar: 4,
  swing: { beats: 0.5, lean: 0.66 },
  parts: [
    {
      player: 'bass',
      volume: 1,
      score: `
        E2:1 .:.5 E2:.5 G2:.5 A2:.5 B2:1 |
        E2:1 .:.5 D3:.5 B2:.5 A2:.5 G2:1 |
        E2:1 .:.5 E2:.5 G2:.5 A2:.5 B2:1 |
        E2:1 .:.5 E2:.5 G2:.5 G#2:.5 B2:1 |
        A2:1 .:.5 A2:.5 C3:.5 D3:.5 E3:1 |
        A2:1 .:.5 G3:.5 E3:.5 D3:.5 C3:1 |
        E2:1 .:.5 E2:.5 G2:.5 A2:.5 B2:1 |
        E2:1 .:.5 D3:.5 B2:.5 A2:.5 A#2:1 |
        B2:1 .:.5 B2:.5 D#3:.5 F#3:.5 A#2:1 |
        A2:1 .:.5 A2:.5 C3:.5 D3:.5 E3:1 |
        E2:1 .:.5 G2:.5 A2:.5 A#2:.5 B2:1 |
        B2:1 .:1 B2:.5 A2:.5 F#2:1 |`,
    },
    {
      player: 'strings',
      volume: 0.55,
      score: `
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 G3+C4+E4:.5 x:.5 .:1 G3+C4+E4:.5 x:.5 |
        .:1 G3+C4+E4:.5 x:.5 .:1 G3+C4+E4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 A3+D#4+F#4:.5 x:.5 .:1 A3+D#4+F#4:.5 x:.5 |
        .:1 G3+C4+E4:.5 x:.5 .:1 G3+C4+E4:.5 x:.5 |
        .:1 G3+B3+D4:.5 x:.5 .:1 G3+B3+D4:.5 x:.5 |
        .:1 A3+D#4+F#4:.5 x:.5 .:1 x:.5 x:.5 |`,
    },
    {
      player: 'box',
      volume: 0.75,
      score: `
        .:.5 B5:.5 A5:.5 G5:.5 E5:1 .:1 |
        .:4 |
        .:.5 B5:.5 A5:.5 A#5:.5 B5:1 .:1 |
        .:1 D6:.5 B5:.5 A5:.5 G5:.5 .:1 |
        .:.5 C6:.5 A5:.5 G5:.5 E5:1 .:1 |
        .:4 |
        .:.5 B5:.5 A5:.5 G5:.5 E5:1 .:1 |
        .:1 G5:.5 E5:.5 D5:.5 E5:.5 .:1 |
        D#5:.5 F#5:.5 A5:1 .:.5 F#5:.5 D#5:1 |
        C5:.5 E5:.5 G5:1 .:.5 E5:.5 C5:1 |
        B4:.5 D5:.5 E5:1.5 .:1.5 |
        .:2 F#5:.5 A5:.5 B5:1 |`,
    },
    {
      player: 'sack',
      volume: 0.5,
      score: `
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:1 x:.5 x:.5 |`,
    },
    {
      player: 'scoop',
      volume: 0.26,
      score: `
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:1 |
        .:1 o:1 .:1 x:.5 x:.5 |`,
    },
  ],
};

/** Barn groove come home: the same few notes in a happier key, slow and soulful. */
export const porchLight: Tune = {
  name: 'Porch light',
  beatsPerMinute: 70,
  beatsPerBar: 4,
  swing: { beats: 0.5, lean: 0.6 },
  parts: [
    {
      player: 'bass',
      volume: 0.8,
      score: `
        C3:1.5 G2:.5 C3:1 B2:1 |
        A2:1.5 E2:.5 A2:1 G2:1 |
        F2:1.5 C3:.5 F2:1 F#2:1 |
        G2:1.5 D3:.5 G2:1 B2:1 |
        C3:1.5 G2:.5 C3:1 D3:1 |
        E2:1.5 B2:.5 E2:1 G#2:1 |
        F2:1.5 C3:.5 F2:1 C3:1 |
        Ab2:1.5 C3:.5 F2:1 F#2:1 |
        G2:1.5 C3:.5 E3:1 C3:1 |
        A2:1.5 E2:.5 A2:1 G2:1 |
        F2:1.5 A2:.5 C3:1 F2:1 |
        G2:1.5 D3:.5 G2:1 B2:1 |`,
    },
    {
      player: 'strings',
      volume: 0.55,
      score: `
        G3+C4+E4:1 C4:.5 E4:.5 G3+C4+E4:1 E4:.5 C4:.5 |
        A3+C4+E4:1 C4:.5 E4:.5 A3+C4+E4:1 E4:.5 C4:.5 |
        A3+C4+F4:1 C4:.5 F4:.5 A3+C4+F4:1 F4:.5 C4:.5 |
        G3+B3+D4:1 B3:.5 D4:.5 G3+B3+D4:1 D4:.5 B3:.5 |
        G3+C4+E4:1 C4:.5 E4:.5 G3+C4+E4:1 E4:.5 C4:.5 |
        G#3+B3+E4:1 B3:.5 E4:.5 G#3+B3+E4:1 E4:.5 B3:.5 |
        A3+C4+F4:1 C4:.5 F4:.5 A3+C4+F4:1 F4:.5 C4:.5 |
        Ab3+C4+F4:1 C4:.5 F4:.5 Ab3+C4+F4:1 F4:.5 C4:.5 |
        G3+C4+E4:1 C4:.5 E4:.5 G3+C4+E4:1 E4:.5 C4:.5 |
        A3+C4+E4:1 C4:.5 E4:.5 A3+C4+E4:1 E4:.5 C4:.5 |
        A3+C4+F4:1 C4:.5 F4:.5 A3+C4+F4:1 F4:.5 C4:.5 |
        G3+B3+F4:1 B3:.5 F4:.5 G3+B3+F4:1 F4:.5 B3:.5 |`,
    },
    {
      player: 'box',
      volume: 0.9,
      score: `
        .:.5 E5:.5 G5:.5 A5:.5 G5:2 |
        .:.5 E5:.5 G5:.5 A5:.5 C6:2 |
        A5:1 C6:.5 A5:.5 G5:1 F5:1 |
        D5:1 G5:2 .:1 |
        .:.5 E5:.5 G5:.5 A5:.5 G5:2 |
        .:.5 G#5:.5 B5:.5 G#5:.5 E5:2 |
        A5:1 C6:1 A5:2 |
        Ab5:1 C6:1 F5:2 |
        E5:1.5 G5:.5 C6:2 |
        B5:.5 A5:.5 G5:1 E5:2 |
        F5:1 A5:.5 G5:.5 F5:1 D5:1 |
        D5:1 B4:1 .:2 |`,
    },
    {
      player: 'sack',
      volume: 0.3,
      score: `
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |
        x:1.5 o:.5 x:2 |`,
    },
    {
      player: 'broom',
      volume: 0.14,
      score: `
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |`,
    },
  ],
};

/** Small prints appear in the snow, one after another, and lead away. */
export const handprints: Tune = {
  name: 'Handprints',
  beatsPerMinute: 100,
  beatsPerBar: 4,
  swing: { beats: 0.5, lean: 0.5 },
  parts: [
    {
      player: 'bass',
      volume: 0.6,
      score: `
        C3:3 .:1 |
        C3:2 G2:2 |
        D3:3 .:1 |
        D3:2 A2:2 |
        B2:3 .:1 |
        B2:2 F#2:2 |
        E3:3 .:1 |
        E3:2 B2:2 |
        C3:3 .:1 |
        C3:2 G2:2 |
        D3:3 .:1 |
        D3:2 A2:2 |
        A2:3.5 .:.5 |
        D3:3.5 .:.5 |
        G2:3 .:1 |
        G2:2 B2:2 |`,
    },
    {
      player: 'strings',
      volume: 0.42,
      score: `
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 A3+D4+F#4:1 .:1.5 |
        .:1.5 A3+D4+F#4:1 .:1.5 |
        .:1.5 F#3+B3+D4:1 .:1.5 |
        .:1.5 F#3+B3+D4:1 .:1.5 |
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 G3+B3+E4:1 .:1.5 |
        .:1.5 A3+D4+F#4:1 .:1.5 |
        .:1.5 A3+D4+F#4:1 .:1.5 |
        .:1.5 G3+C4+E4:1 .:1.5 |
        .:1.5 F#3+C4+D4:1 .:1.5 |
        .:1.5 G3+B3+D4:1 .:1.5 |
        .:1.5 G3+B3+D4:1 .:1.5 |`,
    },
    {
      player: 'box',
      volume: 1,
      score: `
        E5:.5 G5:.5 B5:1 G5:.5 B5:.5 E5:1 |
        E5:.5 G5:.5 B5:1 D6:1 .:1 |
        F#5:.5 A5:.5 D6:1 A5:.5 D6:.5 F#5:1 |
        F#5:.5 A5:.5 D6:1 B5:1 .:1 |
        D5:.5 F#5:.5 B5:1 F#5:.5 B5:.5 D5:1 |
        D5:.5 F#5:.5 A5:1 F#5:1 .:1 |
        E5:.5 G5:.5 B5:1 G5:.5 B5:.5 E5:1 |
        G5:1 E5:1 B4:1 .:1 |
        C5:.5 E5:.5 G5:1 E5:.5 G5:.5 B5:1 |
        A5:.5 G5:.5 E5:1 C5:1 .:1 |
        D5:.5 F#5:.5 A5:1 F#5:.5 A5:.5 D6:1 |
        B5:.5 A5:.5 F#5:1 D5:1 .:1 |
        C5:.5 E5:.5 A5:1 E5:.5 G5:.5 C5:1 |
        D5:.5 F#5:.5 A5:1 C6:.5 A5:.5 F#5:1 |
        G5:2 D5:1 B4:1 |
        D5:3 .:1 |`,
    },
  ],
};

import { isDrum, type Part, type Player, type Tune } from './tunes';

/** The farm's tune: slow and funky. The bass has the good part, and the music box answers it. */
const asItWas: Tune = {
  name: 'Barn groove A',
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

/** A kick, a backbeat and a brush, all found lying about the coop. */
const coopDrums: Part[] = [
  {
    player: 'sack',
    volume: 0.6,
    score: `
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 o:.25 .:1.25 x:.25 .:.5 x:.5 x:.5 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 .:.75 o:.75 x:.5 .:1.25 |
        x:.75 o:.25 .:1.25 x:.25 .:1.5 |
        x:.75 o:.25 .:1.25 x:.25 .:.5 x:.5 x:.5 |`,
  },
  {
    player: 'scoop',
    volume: 0.34,
    score: `
        .:1 x:1 .:1 x:1 |
        .:1 x:.75 o:.25 .:1 x:.75 o:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:.75 o:.25 .:1 x:.75 o:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:.75 o:.25 .:1 x:.75 o:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:.5 o:.25 o:.25 x:.5 x:.25 x:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:1 x:1 |
        .:1 x:.75 o:.25 .:1 x:.75 o:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:.75 o:.25 .:1 x:.75 o:.25 |
        .:1 x:1 .:1 x:1 |
        .:1 x:1 .:.5 o:.25 o:.25 x:.5 x:.25 x:.25 |`,
  },
  {
    player: 'broom',
    volume: 0.26,
    score: `
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:1 o:1 x:1 o:1 |
        x:1 o:1 x:1 o:1 |
        x:1 o:1 x:1 o:1 |
        x:1 o:1 x:1 o:1 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |
        x:.5 o:.5 x:.5 o:.25 o:.25 x:.5 o:.5 x:.5 o:.5 |`,
  },
];

/** Who plays in each section. Three times through the tune before it repeats. */
const comeAndGo: Player[][] = [
  ['bass', 'broom'],
  ['bass', 'strings', 'sack', 'broom'],
  ['bass', 'strings', 'box', 'sack', 'scoop', 'broom'],
  ['bass', 'strings', 'box', 'sack', 'scoop', 'broom'],

  ['box', 'sack', 'scoop', 'broom'],
  ['bass', 'box', 'sack', 'scoop', 'broom'],
  ['bass', 'strings', 'box'],
  ['bass', 'strings', 'sack', 'scoop', 'broom'],

  ['bass', 'strings', 'box', 'sack', 'scoop', 'broom'],
  ['bass', 'box', 'broom'],
  ['strings', 'box'],
  ['bass', 'strings', 'box', 'sack', 'scoop', 'broom'],
];

/** The same tune played four ways, to choose between by ear: as it was, with drums, coming and going, and both. */
export const barnGrooves: Tune[] = [
  asItWas,
  { ...asItWas, name: 'Barn groove B', parts: [...asItWas.parts, ...coopDrums] },
  { ...asItWas, name: 'Barn groove C', sections: comeAndGo.map((section) => section.filter((player) => !isDrum(player))) },
  { ...asItWas, name: 'Barn groove D', parts: [...asItWas.parts, ...coopDrums], sections: comeAndGo },
];

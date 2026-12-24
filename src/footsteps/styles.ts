/** What Maude can walk on. */
export const surfaces = ['boards', 'straw', 'porch', 'snow'] as const;
export type Surface = (typeof surfaces)[number];

/** Something hollow or hard that rings when tapped: its notes, as [hertz, seconds to fade, strength]. */
export interface Knock {
  kind: 'knock';
  at: number;
  notes: [number, number, number][];
  /** Milliseconds the tap takes to land. A claw is under 1, felt is 3 or more. */
  soft: number;
}

/** A rub, as of felt on wood: smooth noise between two pitches. */
export interface Brush {
  kind: 'brush';
  at: number;
  seconds: number;
  band: [number, number];
  strength: number;
  /** How far through it is loudest, from 0 to 1. */
  swell: number;
}

/** A scatter of tiny snaps, as of straw bending or snow packing down. */
export interface Crumbs {
  kind: 'crumbs';
  at: number;
  seconds: number;
  count: number;
  band: [number, number];
  strength: number;
}

export type Layer = Knock | Brush | Crumbs;

export interface Recipe {
  layers: Layer[];
  /** How far a take may stray in pitch: 0.05 is a twentieth up or down. */
  stray: number;
  /** Tunes the knocks: each take is one of these, in half steps up from what is written. */
  tune?: number[];
}

export interface Style {
  id: 'cork' | 'claws' | 'band' | 'mix';
  name: string;
  motto: string;
  steps: Record<Surface, Recipe>;
}

/** One note for each take, all from the scale of the farm's tune, Barn groove: E, then A, C, D, E, G, A, C. */
const SCALE = [-5, 0, 3, 5, 7, 10, 12, 15];

export const styles: Style[] = [
  {
    id: 'cork',
    name: 'Cork and felt',
    motto: 'A toy hen on a craft table. Soft, round taps.',
    steps: {
      boards: {
        stray: 0.07,
        layers: [
          { kind: 'knock', at: 0, soft: 1.6, notes: [[620, 0.075, 1], [1180, 0.045, 0.45], [330, 0.09, 0.5]] },
          { kind: 'brush', at: 0, seconds: 0.03, band: [500, 2200], strength: 0.35, swell: 0.15 },
        ],
      },
      straw: {
        stray: 0.09,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.12, band: [1100, 3600], strength: 0.8, swell: 0.25 },
          { kind: 'crumbs', at: 0.01, seconds: 0.1, count: 7, band: [1600, 3800], strength: 0.5 },
          { kind: 'knock', at: 0, soft: 4, notes: [[340, 0.05, 0.35]] },
        ],
      },
      porch: {
        stray: 0.06,
        layers: [
          { kind: 'knock', at: 0, soft: 2, notes: [[410, 0.14, 1], [245, 0.17, 0.45], [815, 0.07, 0.5]] },
          { kind: 'knock', at: 0.048, soft: 2, notes: [[450, 0.07, 0.3]] },
          { kind: 'brush', at: 0, seconds: 0.03, band: [400, 1800], strength: 0.3, swell: 0.15 },
        ],
      },
      snow: {
        stray: 0.08,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.1, band: [450, 1500], strength: 0.75, swell: 0.3 },
          { kind: 'crumbs', at: 0.005, seconds: 0.1, count: 18, band: [700, 2300], strength: 0.75 },
          { kind: 'knock', at: 0, soft: 5, notes: [[270, 0.06, 0.4]] },
        ],
      },
    },
  },
  {
    id: 'claws',
    name: 'Real little feet',
    motto: 'A real hen, close up. Claws tick, straw rustles, snow crunches.',
    steps: {
      boards: {
        stray: 0.08,
        layers: [
          { kind: 'knock', at: 0, soft: 0.4, notes: [[2350, 0.02, 0.7], [3900, 0.013, 0.45]] },
          { kind: 'knock', at: 0.011, soft: 0.4, notes: [[2750, 0.018, 0.55], [4400, 0.012, 0.35]] },
          { kind: 'knock', at: 0.026, soft: 0.5, notes: [[2050, 0.02, 0.35]] },
          { kind: 'knock', at: 0.004, soft: 1.5, notes: [[460, 0.06, 0.6], [880, 0.04, 0.35]] },
          { kind: 'brush', at: 0.03, seconds: 0.05, band: [2500, 6500], strength: 0.1, swell: 0.2 },
        ],
      },
      straw: {
        stray: 0.1,
        layers: [
          { kind: 'crumbs', at: 0, seconds: 0.17, count: 34, band: [1800, 7500], strength: 1 },
          { kind: 'brush', at: 0, seconds: 0.15, band: [1600, 6000], strength: 0.22, swell: 0.3 },
        ],
      },
      porch: {
        stray: 0.07,
        layers: [
          { kind: 'knock', at: 0, soft: 0.5, notes: [[1900, 0.022, 0.5], [3200, 0.014, 0.3]] },
          { kind: 'knock', at: 0.013, soft: 0.5, notes: [[2250, 0.02, 0.4]] },
          { kind: 'knock', at: 0.003, soft: 1.8, notes: [[310, 0.16, 0.6], [590, 0.11, 0.75], [1180, 0.05, 0.45]] },
          // One board is loose, and answers.
          { kind: 'knock', at: 0.055, soft: 1, notes: [[640, 0.05, 0.25], [1450, 0.025, 0.15]] },
        ],
      },
      snow: {
        stray: 0.09,
        layers: [
          { kind: 'crumbs', at: 0, seconds: 0.15, count: 80, band: [900, 5200], strength: 1 },
          { kind: 'brush', at: 0, seconds: 0.13, band: [500, 2600], strength: 0.4, swell: 0.35 },
          // The second crunch, as the snow under her toes gives way.
          { kind: 'crumbs', at: 0.075, seconds: 0.06, count: 26, band: [600, 2400], strength: 0.8 },
        ],
      },
    },
  },
  {
    id: 'band',
    name: 'The little band',
    motto: 'Every step is a small instrument, in tune with the farm’s music.',
    steps: {
      // A wood block.
      boards: {
        stray: 0.006,
        tune: SCALE,
        layers: [
          { kind: 'knock', at: 0, soft: 1, notes: [[440, 0.11, 1], [1214, 0.05, 0.4], [2350, 0.02, 0.15]] },
          { kind: 'brush', at: 0, seconds: 0.012, band: [1500, 5000], strength: 0.3, swell: 0.1 },
        ],
      },
      // A shaker: forward, and a little back.
      straw: {
        stray: 0.05,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.055, band: [3800, 8500], strength: 1, swell: 0.55 },
          { kind: 'brush', at: 0.07, seconds: 0.04, band: [4500, 9000], strength: 0.4, swell: 0.3 },
          { kind: 'crumbs', at: 0, seconds: 0.06, count: 12, band: [3500, 8000], strength: 0.5 },
        ],
      },
      // A thumb piano with a deep box.
      porch: {
        stray: 0.006,
        tune: SCALE,
        layers: [
          { kind: 'knock', at: 0, soft: 1.5, notes: [[220, 0.3, 0.4], [440, 0.26, 0.85], [1388, 0.06, 0.3]] },
          { kind: 'brush', at: 0, seconds: 0.02, band: [600, 2500], strength: 0.25, swell: 0.1 },
        ],
      },
      // One tooth of a cold music box, and a soft brush on a drum.
      snow: {
        stray: 0.004,
        tune: SCALE,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.09, band: [1200, 4200], strength: 0.7, swell: 0.2 },
          { kind: 'knock', at: 0.004, soft: 1, notes: [[1760, 0.24, 0.4], [4850, 0.06, 0.12]] },
        ],
      },
    },
  },
  {
    id: 'mix',
    name: 'Cork band',
    motto: 'Styles 1 and 3 together: cork and felt, softly in tune with the farm’s music.',
    steps: {
      boards: {
        stray: 0.008,
        tune: SCALE,
        layers: [
          { kind: 'knock', at: 0, soft: 1.6, notes: [[440, 0.09, 1], [1040, 0.045, 0.45]] },
          { kind: 'brush', at: 0, seconds: 0.03, band: [500, 2200], strength: 0.4, swell: 0.15 },
        ],
      },
      // Felt on straw, with the shaker's lift at the end.
      straw: {
        stray: 0.08,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.09, band: [1300, 4200], strength: 0.8, swell: 0.35 },
          { kind: 'crumbs', at: 0.01, seconds: 0.08, count: 8, band: [1800, 4600], strength: 0.5 },
          { kind: 'brush', at: 0.075, seconds: 0.04, band: [3000, 6500], strength: 0.35, swell: 0.3 },
        ],
      },
      porch: {
        stray: 0.008,
        tune: SCALE,
        layers: [
          { kind: 'knock', at: 0, soft: 2, notes: [[220, 0.22, 0.45], [440, 0.18, 0.9], [880, 0.07, 0.35]] },
          { kind: 'knock', at: 0.048, soft: 2, notes: [[440, 0.06, 0.22]] },
          { kind: 'brush', at: 0, seconds: 0.03, band: [400, 1800], strength: 0.35, swell: 0.15 },
        ],
      },
      // The snow packs down as in style 1, with only a hint of the music box.
      snow: {
        stray: 0.006,
        tune: SCALE,
        layers: [
          { kind: 'brush', at: 0, seconds: 0.1, band: [450, 1500], strength: 0.7, swell: 0.3 },
          { kind: 'crumbs', at: 0.005, seconds: 0.1, count: 16, band: [700, 2300], strength: 0.7 },
          { kind: 'knock', at: 0.006, soft: 2, notes: [[880, 0.16, 0.14], [1760, 0.12, 0.06]] },
        ],
      },
    },
  },
];

/** What the game plays. The others can still be heard at steps.html. */
export const chosenSteps = styles.find(({ id }) => id === 'mix')!;

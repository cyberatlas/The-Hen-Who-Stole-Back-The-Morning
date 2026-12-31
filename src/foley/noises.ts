import type { Recipe } from '../footsteps/styles';

/**
 * The small sounds of the table, made of the same knocks, brushes and crumbs as Maude's
 * footsteps, and most of them in tune with the farm's music. Data only: foley.ts plays them.
 */
export interface Noise extends Recipe {
  /** How loud, next to 0.0375 for a footstep. The music is about 0.15. */
  volume: number;
}

/** A, C, D, E, G: whatever is tapped, it fits the tune. */
const SCALE = [0, 3, 5, 7, 10, 12, -2, -5];
/** The logs are the farm's xylophone, so they go lower and higher. */
const LOGS = [-12, -9, -7, -5, -2, 0, 3, 5];

export const noises = {
  // Paper.
  /** A speech card is held up. */
  card: {
    volume: 0.014, stray: 0.12,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.07, band: [1500, 5200], strength: 0.8, swell: 0.3 },
      { kind: 'crumbs', at: 0.01, seconds: 0.07, count: 6, band: [1800, 5200], strength: 0.5 },
    ],
  },
  /** A slip is picked up, or a tag is tapped. */
  slip: {
    volume: 0.022, stray: 0.1,
    layers: [
      { kind: 'crumbs', at: 0, seconds: 0.09, count: 14, band: [1500, 5600], strength: 0.8 },
      { kind: 'brush', at: 0.02, seconds: 0.1, band: [1200, 4300], strength: 0.6, swell: 0.6 },
    ],
  },
  /** The controls reminder unfolds, once for each fold. */
  unfold: {
    volume: 0.026, stray: 0.08,
    layers: [0, 0.08, 0.17].flatMap((at) => [
      { kind: 'brush' as const, at, seconds: 0.09, band: [1100, 4600] as [number, number], strength: 0.7, swell: 0.2 },
      { kind: 'crumbs' as const, at, seconds: 0.05, count: 12, band: [1700, 6000] as [number, number], strength: 0.9 },
    ]),
  },
  /** The title is pulled up on its yarn: a lot of card, all at once, and a squeaky pulley. */
  hoist: {
    volume: 0.05, stray: 0.03,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.75, band: [900, 4200], strength: 0.7, swell: 0.55 },
      { kind: 'crumbs', at: 0.03, seconds: 0.7, count: 70, band: [1300, 5600], strength: 0.9 },
      ...[0.05, 0.18, 0.3, 0.41].map((at, i) => ({ kind: 'knock' as const, at, soft: 6, notes: [[1175 * 2 ** (i / 12), 0.09, 0.18]] as [number, number, number][] })),
    ],
  },

  // Maude.
  /** A beak on nothing much. */
  peck: {
    volume: 0.03, stray: 0.01, tune: SCALE,
    layers: [
      { kind: 'knock', at: 0, soft: 0.8, notes: [[587, 0.05, 1], [1480, 0.025, 0.5]] },
      { kind: 'brush', at: 0, seconds: 0.02, band: [900, 3200], strength: 0.4, swell: 0.1 },
    ],
  },
  /** The same in snow: it only goes in. */
  peckSnow: {
    volume: 0.024, stray: 0.08,
    layers: [
      { kind: 'crumbs', at: 0, seconds: 0.07, count: 14, band: [900, 3000], strength: 0.9 },
      { kind: 'brush', at: 0, seconds: 0.05, band: [600, 2000], strength: 0.5, swell: 0.2 },
    ],
  },
  /** Two felt wings, flapping. */
  flap: {
    volume: 0.03, stray: 0.07,
    layers: [0.02, 0.13, 0.24].flatMap((at, i) => [
      { kind: 'brush' as const, at, seconds: 0.085, band: [350, 1700] as [number, number], strength: 1 - i * 0.22, swell: 0.4 },
      { kind: 'crumbs' as const, at: at + 0.02, seconds: 0.04, count: 4, band: [1500, 3600] as [number, number], strength: 0.25 },
    ]),
  },
  /** She settles down on something, with a wriggle to each side. */
  settle: {
    volume: 0.022, stray: 0.06,
    layers: [0, 0.17, 0.36].map((at) => ({ kind: 'brush' as const, at, seconds: 0.14, band: [500, 2300] as [number, number], strength: 0.8, swell: 0.4 })),
  },

  // What she carries.
  /** The lantern's wire handle lifts. */
  lantern: {
    volume: 0.034, stray: 0.006, tune: SCALE.slice(0, 5),
    layers: [
      { kind: 'knock', at: 0, soft: 0.6, notes: [[880, 0.16, 0.7], [2310, 0.09, 0.4], [3730, 0.05, 0.2]] },
      { kind: 'knock', at: 0.075, soft: 0.6, notes: [[1175, 0.12, 0.4], [2960, 0.06, 0.2]] },
    ],
  },
  /** And stands again: tin first, then the handle falls over. */
  lanternDown: {
    volume: 0.042, stray: 0.006, tune: SCALE.slice(0, 5),
    layers: [
      { kind: 'knock', at: 0, soft: 1.2, notes: [[294, 0.1, 0.8], [587, 0.12, 0.7], [1420, 0.06, 0.4]] },
      { kind: 'knock', at: 0.11, soft: 0.6, notes: [[1175, 0.12, 0.35], [2900, 0.05, 0.2]] },
    ],
  },
  /** The jar: thick glass, and oil in it. */
  jar: {
    volume: 0.036, stray: 0.006, tune: [0, 3, 5],
    layers: [
      { kind: 'knock', at: 0, soft: 0.8, notes: [[1047, 0.2, 0.8], [2640, 0.1, 0.3]] },
      { kind: 'knock', at: 0.09, soft: 5, notes: [[392, 0.09, 0.4]] },
      { kind: 'knock', at: 0.17, soft: 5, notes: [[466, 0.09, 0.3]] },
    ],
  },
  /** Tin against the latch, with a full beak. */
  clonk: {
    volume: 0.09, stray: 0.01,
    layers: [
      { kind: 'knock', at: 0, soft: 0.7, notes: [[392, 0.3, 1], [1047, 0.2, 0.6], [1660, 0.12, 0.4], [2790, 0.06, 0.2]] },
      { kind: 'knock', at: 0.13, soft: 0.8, notes: [[440, 0.16, 0.35], [1175, 0.1, 0.25]] },
      { kind: 'knock', at: 0.22, soft: 0.8, notes: [[466, 0.1, 0.18]] },
    ],
  },

  // The door.
  /** The bar jumps out of its keeper. */
  latch: {
    volume: 0.07, stray: 0.01,
    layers: [
      { kind: 'knock', at: 0, soft: 0.8, notes: [[494, 0.06, 0.8], [1244, 0.04, 0.5]] },
      { kind: 'knock', at: 0.09, soft: 1.2, notes: [[294, 0.14, 1], [740, 0.07, 0.5]] },
    ],
  },
  /** Old hinges: a groan that goes up as it swings, and the snow behind it giving way. */
  hinge: {
    volume: 0.06, stray: 0.01,
    layers: [
      { kind: 'brush', at: 0.1, seconds: 0.5, band: [500, 2100], strength: 0.5, swell: 0.5 },
      { kind: 'crumbs', at: 0.12, seconds: 0.45, count: 46, band: [700, 2600], strength: 0.5 },
      ...Array.from({ length: 26 }, (_, i) => ({
        kind: 'knock' as const, at: 0.32 + i * (0.044 - i * 0.0004), soft: 3,
        notes: [[330 + i * 9 + (i % 5) * 7, 0.06, 0.5], [990 + i * 26, 0.04, 0.35]] as [number, number, number][],
      })),
    ],
  },

  // The yard.
  /** The empty ring of the porch lamp swings on its chain. */
  creak: {
    volume: 0.05, stray: 0.05,
    layers: [0, 0.42].flatMap((from, swing) => Array.from({ length: 9 }, (_, i) => ({
      kind: 'knock' as const, at: from + i * 0.026, soft: 3,
      notes: [[(swing ? 520 : 610) + i * 16, 0.05, 0.5], [(swing ? 1560 : 1830) + i * 40, 0.035, 0.35]] as [number, number, number][],
    }))),
  },
  /** The jar drops into its ring. */
  hang: {
    volume: 0.06, stray: 0.01,
    layers: [
      { kind: 'knock', at: 0, soft: 0.8, notes: [[880, 0.24, 0.8], [2210, 0.12, 0.4]] },
      { kind: 'knock', at: 0.12, soft: 0.8, notes: [[659, 0.2, 0.5], [1760, 0.1, 0.3]] },
    ],
  },
  /** The wick catches: a breath in, and a soft whoomp. */
  light: {
    volume: 0.075, stray: 0.01,
    layers: [
      { kind: 'crumbs', at: 0, seconds: 0.1, count: 9, band: [1800, 4800], strength: 0.4 },
      { kind: 'brush', at: 0.1, seconds: 0.55, band: [280, 1100], strength: 1, swell: 0.18 },
      { kind: 'knock', at: 0.14, soft: 14, notes: [[220, 0.4, 0.8], [440, 0.3, 0.4]] },
    ],
  },
  /** The handprints come out, one after another: a music box, winding up. */
  prints: {
    volume: 0.05, stray: 0.002,
    layers: [440, 523, 587, 659, 784, 880, 1047, 1175].map((note, i) => ({
      kind: 'knock' as const, at: 0.02 + i * 0.13, soft: 1, notes: [[note * 2, 0.7, 0.6], [note * 5.4, 0.12, 0.12]] as [number, number, number][],
    })),
  },
  /** A moth meets a lantern. */
  tink: {
    volume: 0.045, stray: 0.01,
    layers: [{ kind: 'knock', at: 0, soft: 0.4, notes: [[2093, 0.22, 0.8], [5230, 0.08, 0.25]] }],
  },
  /** The monster falls over: a wooden clatter, and a sack in the snow. */
  rake: {
    volume: 0.08, stray: 0.02,
    layers: [
      { kind: 'brush', at: 0.1, seconds: 0.5, band: [400, 1800], strength: 0.35, swell: 0.8 },
      { kind: 'knock', at: 0.72, soft: 2, notes: [[330, 0.12, 0.9], [784, 0.08, 0.5]] },
      { kind: 'crumbs', at: 0.72, seconds: 0.2, count: 40, band: [600, 2400], strength: 0.9 },
      { kind: 'knock', at: 0.86, soft: 1.5, notes: [[392, 0.07, 0.4], [880, 0.05, 0.3]] },
    ],
  },
  /** Snow slides off something in a lump. */
  slump: {
    volume: 0.045, stray: 0.05,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.4, band: [400, 1500], strength: 0.6, swell: 0.7 },
      { kind: 'crumbs', at: 0.3, seconds: 0.22, count: 44, band: [500, 2200], strength: 1 },
      { kind: 'knock', at: 0.33, soft: 8, notes: [[196, 0.12, 0.6]] },
    ],
  },

  // What answers when she pecks at it.
  potato: { volume: 0.04, stray: 0.05, layers: [{ kind: 'knock', at: 0, soft: 4, notes: [[262, 0.09, 1], [523, 0.05, 0.5]] }, { kind: 'brush', at: 0, seconds: 0.04, band: [400, 1400], strength: 0.4, swell: 0.2 }] },
  glass: { volume: 0.04, stray: 0.006, tune: SCALE, layers: [{ kind: 'knock', at: 0, soft: 0.5, notes: [[1175, 0.3, 0.9], [2990, 0.14, 0.35]] }, { kind: 'knock', at: 0.2, soft: 2, notes: [[440, 0.07, 0.3]] }] },
  hollow: { volume: 0.045, stray: 0.008, tune: SCALE, layers: [{ kind: 'knock', at: 0, soft: 1, notes: [[294, 0.16, 0.9], [740, 0.08, 0.6]] }] },
  tin: { volume: 0.05, stray: 0.006, tune: SCALE.slice(0, 5), layers: [{ kind: 'knock', at: 0, soft: 0.7, notes: [[440, 0.7, 0.9], [1210, 0.4, 0.45], [2140, 0.2, 0.25]] }] },
  straw: { volume: 0.03, stray: 0.08, layers: [{ kind: 'crumbs', at: 0, seconds: 0.14, count: 22, band: [1800, 6000], strength: 0.8 }, { kind: 'brush', at: 0, seconds: 0.13, band: [1300, 4200], strength: 0.5, swell: 0.3 }] },
  log: { volume: 0.05, stray: 0.003, tune: LOGS, layers: [{ kind: 'knock', at: 0, soft: 1.2, notes: [[880, 0.13, 1], [2420, 0.05, 0.35]] }] },
  metal: { volume: 0.055, stray: 0.008, tune: [0, -2, 3], layers: [{ kind: 'knock', at: 0, soft: 1.5, notes: [[196, 0.35, 0.8], [523, 0.25, 0.7], [1370, 0.1, 0.35]] }] },
  rattle: {
    volume: 0.045, stray: 0.04,
    layers: [0, 0.07, 0.13, 0.22, 0.29].map((at, i) => ({ kind: 'knock' as const, at, soft: 1.2, notes: [[i % 2 ? 392 : 330, 0.06, 0.9 - i * 0.14], [i % 2 ? 990 : 880, 0.04, 0.5 - i * 0.08]] as [number, number, number][] })),
  },
  stiff: { volume: 0.04, stray: 0.05, layers: [{ kind: 'knock', at: 0, soft: 2, notes: [[330, 0.09, 0.9], [620, 0.07, 0.6]] }, { kind: 'crumbs', at: 0.01, seconds: 0.12, count: 16, band: [2000, 5200], strength: 0.5 }] },
  pumpkin: { volume: 0.05, stray: 0.02, tune: [0, 3, -2], layers: [{ kind: 'knock', at: 0, soft: 3, notes: [[196, 0.18, 0.9], [392, 0.14, 0.8], [588, 0.06, 0.3]] }] },
  rubber: { volume: 0.045, stray: 0.03, layers: [{ kind: 'knock', at: 0, soft: 5, notes: [[220, 0.14, 0.9], [440, 0.1, 0.7]] }, { kind: 'knock', at: 0.11, soft: 5, notes: [[247, 0.08, 0.4], [494, 0.06, 0.3]] }] },
  /** Two knocks at somebody's front door. */
  door: { volume: 0.055, stray: 0.02, layers: [0, 0.2].map((at) => ({ kind: 'knock' as const, at, soft: 1.5, notes: [[262, 0.13, 1], [560, 0.08, 0.6]] as [number, number, number][] })) },

  // The remembered mornings.
  /** A wooden egg rocks against something. */
  egg: { volume: 0.036, stray: 0.006, tune: SCALE, layers: [{ kind: 'knock', at: 0, soft: 1, notes: [[587, 0.07, 0.9], [1610, 0.035, 0.4]] }, { kind: 'knock', at: 0.13, soft: 1.4, notes: [[523, 0.05, 0.45]] }, { kind: 'knock', at: 0.23, soft: 1.8, notes: [[494, 0.04, 0.2]] }] },
  /** It comes apart at the middle, paper stands up in it, and a music box remembers five notes. */
  eggOpens: {
    volume: 0.05, stray: 0.002,
    layers: [
      { kind: 'knock', at: 0.02, soft: 1, notes: [[440, 0.08, 0.9], [1210, 0.04, 0.5]] },
      { kind: 'crumbs', at: 0.2, seconds: 0.4, count: 30, band: [1500, 5200], strength: 0.45 },
      { kind: 'brush', at: 0.2, seconds: 0.4, band: [1100, 4200], strength: 0.4, swell: 0.4 },
      ...[523, 659, 784, 659, 880].map((note, i) => ({ kind: 'knock' as const, at: 0.7 + i * 0.2, soft: 1, notes: [[note * 2, 0.45, 0.55], [note * 5.4, 0.12, 0.08]] as [number, number, number][] })),
    ],
  },
  eggShuts: { volume: 0.045, stray: 0.01, layers: [{ kind: 'brush', at: 0, seconds: 0.1, band: [1100, 4200], strength: 0.4, swell: 0.6 }, { kind: 'knock', at: 0.1, soft: 1, notes: [[392, 0.09, 1], [1080, 0.04, 0.5]] }] },
  /** One small window on the shelf lights up. */
  windowLit: {
    volume: 0.05, stray: 0.003, tune: [0, 3, 5, 7, 10, 12],
    layers: [
      { kind: 'knock', at: 0, soft: 1, notes: [[494, 0.06, 0.6]] },
      { kind: 'brush', at: 0.05, seconds: 0.3, band: [300, 1100], strength: 0.6, swell: 0.2 },
      { kind: 'knock', at: 0.12, soft: 1, notes: [[880, 0.8, 0.6], [2376, 0.14, 0.12]] },
    ],
  },

  // Her claws at work, one sound to a kick.
  /** Through cotton snow: a scoop, and then the scoop landing behind her. */
  scratchSnow: {
    volume: 0.034, stray: 0.09,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.13, band: [600, 2400], strength: 0.8, swell: 0.7 },
      { kind: 'crumbs', at: 0.03, seconds: 0.11, count: 30, band: [800, 3000], strength: 0.8 },
      { kind: 'crumbs', at: 0.26, seconds: 0.14, count: 14, band: [600, 2000], strength: 0.4 },
    ],
  },
  /** Felt earth: lower, with a claw in it. */
  scratchEarth: {
    volume: 0.036, stray: 0.08,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.12, band: [350, 1500], strength: 0.9, swell: 0.6 },
      { kind: 'knock', at: 0.02, soft: 4, notes: [[262, 0.05, 0.5], [523, 0.03, 0.3]] },
      { kind: 'crumbs', at: 0.2, seconds: 0.12, count: 9, band: [700, 2000], strength: 0.4 },
    ],
  },
  /** Boards: three claws, dragged. */
  scratchBoards: {
    volume: 0.034, stray: 0.06,
    layers: [
      { kind: 'brush', at: 0, seconds: 0.12, band: [900, 3600], strength: 0.7, swell: 0.6 },
      ...[0, 0.03, 0.062, 0.095].map((at, i) => ({ kind: 'knock' as const, at, soft: 0.9, notes: [[587 + i * 40, 0.03, 0.5], [1480 + i * 90, 0.02, 0.3]] as [number, number, number][] })),
    ],
  },
} as const satisfies Record<string, Noise>;

export type NoiseName = keyof typeof noises;

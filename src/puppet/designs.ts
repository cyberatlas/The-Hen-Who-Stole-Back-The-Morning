import type { Slice } from './craft';

/**
 * Maude's colours, taken from a photo of a real hen. Pale parts lean pink or
 * grey rather than yellow, because lamplight turns yellow into gold and gold
 * belongs to the morning.
 */
export const henColors = {
  chestnut: 0x9a5a36,
  belly: 0xb9845f,
  neck: 0x64301f,
  tailTip: 0xdcdbe4,
  white: 0xeeedf4,
  red: 0xb8182c,
  beak: 0xa08c86,
  beakTip: 0x67564f,
  leg: 0xc4ae9e,
  eye: 0xf1e8de,
  pupil: 0x17121a,
  thread: 0xcdbfc0,
};

export type HenColors = typeof henColors & {
  /** The colour of the odd feather out, and how many of them there are, from 0 to 1. */
  speckle?: { color: number; share: number };
};

/** Points are [forward, up] or [side, up, forward]; the hen faces +z and stands on y = 0. */
export interface MaudeDesign {
  id: string;
  name: string;
  motto: string;
  /** Without them, she is as red as Maude. */
  colors?: HenColors;
  body: Slice[];
  /** What the body is made of. */
  skin: 'feathers' | 'card' | 'felt';
  feather: { length: number; width: number };
  /** How far forward the feathers go over the front of her chest, from 0 to 1. Only for a hen who is seen head on. */
  chest?: number;
  neck: { at: [number, number]; slices: Slice[]; ruff?: boolean };
  head: { at: [number, number]; size: number; pitch: number };
  comb: { points: [number, number][]; lean: number; twist: number };
  eye: { radius: number; at: [number, number, number]; turn: number; pupil: number; look: [number, number] };
  /** How much of each eye the lid covers (0 to 1) and how far it scowls. Right eye, then left. */
  lids: [{ cover: number; scowl: number }, { cover: number; scowl: number }];
  beak: { length: number; width: number; droop: number };
  wattle: number;
  wing: { at: [number, number, number]; length: number; height: number; droop: number; splay: number };
  tail: { at: [number, number]; count: number; length: number; width: number; raise: number; fan: number };
  leg: { at: [number, number, number]; thigh: number; foot: number; toesOut: number };
}

/** The one in the game, chosen from the three on December 23, 2026. */
export const CHOSEN = 'loaf';

export const designs: MaudeDesign[] = [
  {
    id: 'loaf',
    name: 'The Loaf',
    motto: 'Will not be moved.',
    body: [
      { z: -0.66, y: 0.82, w: 0.12, h: 0.13 },
      { z: -0.42, y: 0.68, w: 0.29, h: 0.27 },
      { z: -0.08, y: 0.6, w: 0.39, h: 0.35 },
      { z: 0.26, y: 0.6, w: 0.37, h: 0.35 },
      { z: 0.52, y: 0.66, w: 0.25, h: 0.27 },
    ],
    skin: 'feathers',
    feather: { length: 0.17, width: 0.135 },
    neck: {
      at: [0.34, 0.72],
      slices: [
        { z: 0, y: -0.04, w: 0.26, h: 0.25 },
        { z: 0.08, y: 0.16, w: 0.19, h: 0.19 },
        { z: 0.12, y: 0.34, w: 0.135, h: 0.14 },
        { z: 0.13, y: 0.46, w: 0.11, h: 0.11 },
      ],
    },
    head: { at: [0.14, 0.42], size: 1, pitch: 0.06 },
    comb: {
      points: [[-0.12, 0], [-0.17, 0.1], [-0.1, 0.09], [-0.08, 0.17], [-0.02, 0.1], [0.02, 0.18], [0.06, 0.09], [0.12, 0.12], [0.13, 0.0], [0, -0.05]],
      lean: 0.16,
      twist: 0.1,
    },
    eye: { radius: 0.052, at: [0.112, 0.03, 0.055], turn: 0.62, pupil: 0.5, look: [0.14, -0.2] },
    lids: [{ cover: 0.45, scowl: 0.12 }, { cover: 0.45, scowl: 0.12 }],
    beak: { length: 0.15, width: 0.062, droop: 0.2 },
    wattle: 1,
    wing: { at: [0.385, 0.72, 0.24], length: 0.72, height: 0.2, droop: 0.04, splay: 0.02 },
    tail: { at: [-0.56, 0.84], count: 7, length: 0.42, width: 0.15, raise: 0.72, fan: 0.55 },
    leg: { at: [0.16, 0.36, 0.02], thigh: 0.12, foot: 1, toesOut: 0.2 },
  },
  {
    id: 'errand',
    name: 'The Errand',
    motto: 'Has somewhere to be.',
    body: [
      { z: -0.44, y: 0.74, w: 0.13, h: 0.13 },
      { z: -0.24, y: 0.76, w: 0.23, h: 0.25 },
      { z: 0.0, y: 0.84, w: 0.29, h: 0.32 },
      { z: 0.2, y: 0.97, w: 0.28, h: 0.31 },
      { z: 0.32, y: 1.12, w: 0.19, h: 0.21 },
    ],
    skin: 'card',
    feather: { length: 0.17, width: 0.12 },
    neck: {
      at: [0.17, 1.1],
      slices: [
        { z: 0, y: -0.06, w: 0.2, h: 0.2 },
        { z: 0.05, y: 0.16, w: 0.125, h: 0.13 },
        { z: 0.1, y: 0.38, w: 0.09, h: 0.095 },
        { z: 0.15, y: 0.56, w: 0.085, h: 0.09 },
      ],
    },
    head: { at: [0.17, 0.54], size: 0.94, pitch: 0.12 },
    comb: {
      points: [[-0.13, -0.02], [-0.25, 0.08], [-0.13, 0.09], [-0.16, 0.2], [-0.05, 0.13], [-0.03, 0.26], [0.03, 0.13], [0.1, 0.2], [0.12, 0.02], [0, -0.05]],
      lean: 0.08,
      twist: -0.12,
    },
    eye: { radius: 0.06, at: [0.106, 0.035, 0.05], turn: 0.7, pupil: 0.42, look: [0.2, 0] },
    lids: [{ cover: 0.36, scowl: 0.5 }, { cover: 0.36, scowl: 0.5 }],
    beak: { length: 0.21, width: 0.058, droop: 0.1 },
    wattle: 0.9,
    wing: { at: [0.285, 1.0, 0.14], length: 0.56, height: 0.16, droop: 0.42, splay: 0.04 },
    tail: { at: [-0.36, 0.84], count: 7, length: 0.5, width: 0.13, raise: 1.18, fan: 0.5 },
    leg: { at: [0.14, 0.62, -0.02], thigh: 0.2, foot: 1.3, toesOut: 0.12 },
  },
  {
    id: 'grudge',
    name: 'The Grudge',
    motto: 'Remembers what you did.',
    body: [
      { z: -0.5, y: 0.66, w: 0.34, h: 0.32 },
      { z: -0.24, y: 0.6, w: 0.49, h: 0.45 },
      { z: 0.04, y: 0.58, w: 0.53, h: 0.48 },
      { z: 0.3, y: 0.6, w: 0.48, h: 0.44 },
      { z: 0.52, y: 0.64, w: 0.34, h: 0.32 },
    ],
    skin: 'felt',
    feather: { length: 0.22, width: 0.17 },
    neck: {
      at: [0.2, 0.9],
      ruff: true,
      slices: [
        { z: 0, y: -0.04, w: 0.32, h: 0.31 },
        { z: 0.04, y: 0.08, w: 0.27, h: 0.26 },
        { z: 0.07, y: 0.2, w: 0.18, h: 0.18 },
      ],
    },
    head: { at: [0.12, 0.25], size: 1.28, pitch: 0.2 },
    comb: {
      points: [[-0.12, -0.02], [-0.16, 0.14], [-0.08, 0.13], [-0.06, 0.26], [0.0, 0.17], [0.05, 0.27], [0.09, 0.14], [0.15, 0.17], [0.13, 0.0], [0, -0.05]],
      lean: 0.62,
      twist: 0.12,
    },
    eye: { radius: 0.062, at: [0.112, 0.02, 0.06], turn: 0.55, pupil: 0.46, look: [0.36, -0.22] },
    lids: [{ cover: 0.5, scowl: 0.08 }, { cover: 0.34, scowl: 0.38 }],
    beak: { length: 0.11, width: 0.066, droop: 0.34 },
    wattle: 1.15,
    wing: { at: [0.53, 0.7, 0.16], length: 0.5, height: 0.17, droop: 0.24, splay: 0.02 },
    tail: { at: [-0.5, 0.86], count: 5, length: 0.28, width: 0.15, raise: 0.95, fan: 0.6 },
    leg: { at: [0.2, 0.24, 0.1], thigh: 0.05, foot: 1.1, toesOut: 0.42 },
  },
];

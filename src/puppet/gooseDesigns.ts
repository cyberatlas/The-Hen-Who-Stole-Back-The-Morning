import type { Slice } from './craft';

/** Whites lean lilac and the bill leans red, because lamplight pushes both of them towards gold. */
export interface GooseColors {
  back: number;
  backDark: number;
  /** Breast and belly. */
  chest: number;
  neck: number;
  /** The stripe down the back of the neck, and the top of the head. */
  neckDark: number;
  /** Cheeks and chin. */
  face: number;
  wing: number;
  /** The pale edges of the back feathers. */
  edge: number;
  bill: number;
  billTip: number;
  leg: number;
  eye: number;
  pupil: number;
  /** Whatever it wears. */
  cloth: number;
  trim: number;
}

/** He faces +z with his feet on y = 0. Maude is 1 unit tall. */
export interface GooseDesign {
  id: string;
  name: string;
  motto: string;
  colors: GooseColors;
  /** From his tail to his breast. */
  body: Slice[];
  /** Where the neck is pinned on, its thickness at both ends, and the length of each of its three pieces. */
  neck: { at: [up: number, forward: number]; low: number; high: number; piece: number };
  head: { wide: number; high: number; deep: number };
  bill: { long: number; wide: number; high: number; knob: boolean };
  eye: number;
  wing: { arm: number; hand: number; feather: number };
  /** What he is dressed in. */
  uniform: 'hat' | 'moustache' | 'satchel';
}

/** Three ways Colonel Brant could look. */
export const gooseDesigns: GooseDesign[] = [
  {
    id: 'regular',
    name: 'The Regular',
    motto: 'Hat by the Sunday paper.',
    colors: {
      back: 0x8c7480, backDark: 0x5d4b5e, chest: 0xcfc3cf, neck: 0x5a5270, neckDark: 0x453f5c, face: 0xe9e4f0, wing: 0x81697a, edge: 0xb8a6b4,
      bill: 0x4e4a62, billTip: 0x3a364a, leg: 0x6a6480, eye: 0xf3eff7, pupil: 0x17121a, cloth: 0xd9d3dc, trim: 0xb03038,
    },
    body: [
      { z: -0.84, y: 1.0, w: 0.1, h: 0.09 },
      { z: -0.48, y: 0.9, w: 0.26, h: 0.23 },
      { z: -0.05, y: 0.83, w: 0.35, h: 0.31 },
      { z: 0.32, y: 0.87, w: 0.32, h: 0.31 },
      { z: 0.6, y: 0.97, w: 0.2, h: 0.21 },
    ],
    neck: { at: [1.03, 0.42], low: 0.165, high: 0.105, piece: 0.29 },
    head: { wide: 0.165, high: 0.165, deep: 0.22 },
    bill: { long: 0.27, wide: 0.085, high: 0.095, knob: false },
    eye: 0.086,
    wing: { arm: 0.56, hand: 0.42, feather: 0.66 },
    uniform: 'hat',
  },
  {
    id: 'campaigner',
    name: 'The Old Campaigner',
    motto: 'Not relieved since autumn.',
    colors: {
      back: 0xdcd6e6, backDark: 0xa9a1ba, chest: 0xe9e5f0, neck: 0xe4dfec, neckDark: 0xcfc8da, face: 0xefebf5, wing: 0xd3cbdf, edge: 0xf2eff7,
      bill: 0xc0624a, billTip: 0xd9a596, leg: 0xb85a48, eye: 0xf6f3fa, pupil: 0x232a4a, cloth: 0xa82f38, trim: 0x4f74a8,
    },
    body: [
      { z: -0.8, y: 0.97, w: 0.12, h: 0.1 },
      { z: -0.46, y: 0.83, w: 0.33, h: 0.29 },
      { z: -0.02, y: 0.74, w: 0.43, h: 0.38 },
      { z: 0.36, y: 0.8, w: 0.4, h: 0.38 },
      { z: 0.68, y: 0.92, w: 0.25, h: 0.26 },
    ],
    neck: { at: [1.02, 0.44], low: 0.21, high: 0.125, piece: 0.25 },
    head: { wide: 0.19, high: 0.18, deep: 0.23 },
    bill: { long: 0.27, wide: 0.105, high: 0.115, knob: false },
    eye: 0.086,
    wing: { arm: 0.56, hand: 0.42, feather: 0.66 },
    uniform: 'moustache',
  },
  {
    id: 'clerk',
    name: 'The Clerk of the Ice',
    motto: 'Sign here. And here. And here.',
    colors: {
      back: 0x9a8f9e, backDark: 0x6c6277, chest: 0xddd2d8, neck: 0xcfc2ca, neckDark: 0x77606a, face: 0xdccfd6, wing: 0x8b7f92, edge: 0xcabfcc,
      bill: 0xa8574a, billTip: 0x7c4440, leg: 0xad6250, eye: 0xf3eff7, pupil: 0x17121a, cloth: 0x7a4a3c, trim: 0x5f7f86,
    },
    body: [
      { z: -0.74, y: 1.08, w: 0.09, h: 0.08 },
      { z: -0.42, y: 0.94, w: 0.23, h: 0.22 },
      { z: -0.06, y: 0.86, w: 0.31, h: 0.3 },
      { z: 0.26, y: 0.92, w: 0.29, h: 0.31 },
      { z: 0.48, y: 1.04, w: 0.18, h: 0.21 },
    ],
    neck: { at: [1.1, 0.34], low: 0.135, high: 0.085, piece: 0.31 },
    head: { wide: 0.15, high: 0.155, deep: 0.21 },
    bill: { long: 0.3, wide: 0.08, high: 0.09, knob: true },
    eye: 0.08,
    wing: { arm: 0.54, hand: 0.42, feather: 0.62 },
    uniform: 'satchel',
  },
];

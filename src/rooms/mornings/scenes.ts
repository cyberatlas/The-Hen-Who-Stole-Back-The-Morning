import type { MorningName } from '../../story/mornings';
import type { Cutter, Patch, Point } from './paperCuts';

/** Where a piece that moves is, and which of its cards shows. Counted in poses, 12 a second, from when the paper stands. */
export interface Placed {
  x?: number;
  y?: number;
  turn?: number;
  card?: number;
}

export interface Layer {
  /** How deep in the egg it stands: 0 is the opening. */
  deep: number;
  /** One drawing, or a card for each face it makes. */
  draw: ((cutter: Cutter) => void) | ((cutter: Cutter) => void)[];
  /** Only for pieces that move. */
  moves?: (pose: number) => Placed;
  /** What a small piece covers, so that its paper needn't be as big as the egg. */
  patch?: Patch;
  /** How much of the morning falls on it. 1 if left out. */
  lit?: number;
}

export interface Scene {
  /** Where the hole is that the light comes in by. */
  sun: Point;
  /** From the back to the front. */
  layers: Layer[];
}

const turns = (count: number, draw: (i: number) => void) => {
  for (let i = 0; i < count; i++) draw(i);
};

/** Strips of sky, darkest at the top, with a hole where the sun was. Peach and rose and lilac, and never gold. */
function dawn(cutter: Cutter, sunAt: Point, tall = 0.44): void {
  cutter.box(0, 0, 2.2, 2.5, '#7f89b8', 0, 0);
  cutter.land((x) => 0.72 + Math.sin(x * 4 + 1) * 0.05, '#9a8fbe');
  cutter.land((x) => 0.5 + Math.sin(x * 5) * 0.045, '#b794b8');
  cutter.land((x) => 0.29 + Math.sin(x * 4 + 2) * 0.05, '#d094a8');
  cutter.land((x) => 0.1 + Math.sin(x * 5 + 4) * 0.035, '#e09a98');
  cutter.land((x) => -0.06 + Math.sin(x * 6 + 1) * 0.03, '#e9a287');
  cutter.shine(...sunAt, 0.85, '255 214 196');
  cutter.sun(...sunAt, tall);
}

const cloud = (cutter: Cutter, x: number, y: number, size: number) => {
  const at = (points: readonly Point[]): Point[] => points.map(([a, b]) => [x + a * size, y + b * size]);
  cutter.curved(at([[-0.3, -0.03], [-0.25, 0.05], [-0.14, 0.05], [-0.08, 0.13], [0.05, 0.14], [0.11, 0.07], [0.2, 0.08], [0.29, 0.01], [0.24, -0.05], [0, -0.06], [-0.22, -0.06]]), '#c9adc0', 0.8);
  cutter.curved(at([[-0.18, -0.04], [-0.12, 0.03], [-0.02, 0.03], [0.05, 0.07], [0.15, 0.02], [0.22, -0.02], [0.1, -0.05], [-0.08, -0.055]]), '#e0c6c8', 0.5);
};

const fur = { coat: '#504d6c', light: '#625f82', dark: '#3a3751', belly: '#857f9f', ear: '#a87f92' };

/** His face, with the middle of it at x, y. */
function catFace(cutter: Cutter, x: number, y: number, asleep: boolean): void {
  for (const side of [-1, 1]) {
    cutter.curved([[x + side * 0.025, y + 0.065], [x + side * 0.05, y + 0.11], [x + side * 0.088, y + 0.15], [x + side * 0.1, y + 0.1], [x + side * 0.1, y + 0.03]], fur.coat, 0.5);
    cutter.curved([[x + side * 0.05, y + 0.07], [x + side * 0.08, y + 0.122], [x + side * 0.088, y + 0.055]], fur.ear, 0);
  }
  cutter.curved([[x - 0.115, y + 0.01], [x - 0.09, y + 0.07], [x, y + 0.09], [x + 0.09, y + 0.07], [x + 0.115, y + 0.01], [x + 0.075, y - 0.062], [x, y - 0.082], [x - 0.075, y - 0.062]], fur.coat, 0.8);
  for (const side of [-1, 1]) cutter.round(x + side * 0.026, y - 0.037, 0.035, 0.027, fur.belly, 0, 0.3);
  cutter.curved([[x - 0.017, y - 0.008], [x + 0.017, y - 0.008], [x, y - 0.03]], '#c98a86', 0.2);
  for (const side of [-1, 1]) {
    if (asleep) cutter.line([[x + side * 0.08, y + 0.022], [x + side * 0.055, y + 0.004], [x + side * 0.027, y + 0.016]], 0.009, '#ddd2e4');
    else {
      cutter.round(x + side * 0.05, y + 0.02, 0.024, 0.021, '#c8dcc4', side * 0.2, 0.2);
      cutter.round(x + side * 0.048, y + 0.02, 0.008, 0.018, '#231d30', 0, 0);
    }
    turns(2, (i) => cutter.line([[x + side * 0.05, y - 0.034 - i * 0.01], [x + side * 0.15, y - 0.022 - i * 0.03]], 0.0035, '#b5adc6'));
  }
}

/** Curled up like a bun, with his tail round his toes. */
function catAsleep(cutter: Cutter): void {
  cutter.curved([[-0.22, -0.09], [-0.24, 0], [-0.15, 0.1], [0, 0.155], [0.15, 0.13], [0.255, 0.04], [0.265, -0.06], [0.2, -0.105], [0, -0.115]], fur.coat);
  cutter.curved([[0.04, -0.09], [0.03, 0], [0.09, 0.07], [0.18, 0.06], [0.235, -0.01], [0.22, -0.085]], fur.light, 0.5);
  // The light comes in from behind him, along his back.
  cutter.line([[-0.1, 0.122], [0.01, 0.147], [0.14, 0.122], [0.235, 0.045]], 0.011, '#b996a8');
  cutter.line([[0.245, -0.045], [0.2, -0.1], [0.06, -0.115], [-0.07, -0.1]], 0.058, fur.dark, 0.5);
  cutter.round(-0.075, -0.1, 0.035, 0.028, fur.belly, 0.2, 0.3);
  catFace(cutter, -0.15, -0.012, true);
}

/** Up, and after it. He doesn't hurry. */
function catWalks(cutter: Cutter): void {
  cutter.line([[0.2, 0.06], [0.29, 0.1], [0.3, 0.2], [0.25, 0.26]], 0.042, fur.dark, 0.6);
  for (const x of [-0.05, 0.19]) cutter.line([[x, 0], [x + 0.012, -0.11]], 0.05, fur.dark, 0.4);
  cutter.curved([[-0.16, 0.02], [-0.12, 0.11], [0.02, 0.125], [0.16, 0.13], [0.24, 0.06], [0.22, -0.03], [0.05, -0.05], [-0.12, -0.04]], fur.coat);
  cutter.line([[-0.06, 0.115], [0.05, 0.116], [0.16, 0.12], [0.22, 0.07]], 0.01, '#b996a8');
  for (const x of [-0.11, 0.13]) {
    cutter.line([[x, 0], [x - 0.012, -0.115]], 0.054, fur.coat, 0.5);
    cutter.round(x - 0.022, -0.125, 0.036, 0.02, fur.belly, 0, 0.3);
  }
  catFace(cutter, -0.17, 0.1, false);
}

const straw = ['#b9a68c', '#a8927c', '#c9b6a4', '#94806f'];
function bale(cutter: Cutter, x: number, y: number, wide: number, high: number, turn = 0): void {
  const at = (a: number, b: number): Point => [x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn)];
  cutter.box(x, y, wide, high, straw[1], turn);
  turns(46, (i) => {
    const [a, b] = [(((i * 37) % 46) / 46 - 0.5) * wide * 0.86, (((i * 17) % 46) / 46 - 0.5) * high * 0.88];
    cutter.line([at(a - 0.05, b), at(a + 0.05, b + ((i % 5) - 2) * 0.006)], 0.007, straw[i % 4]);
  });
  // Ends that stick out.
  turns(9, (i) => cutter.line([at((i / 8 - 0.5) * wide * 0.9, high * 0.46), at((i / 8 - 0.5) * wide * 0.95 + 0.012, high * 0.5 + 0.02 + (i % 3) * 0.008)], 0.006, straw[i % 3]));
  for (const side of [-1, 1]) cutter.line([at(side * wide * 0.22, -high * 0.51), at(side * wide * 0.2, 0), at(side * wide * 0.22, high * 0.51)], 0.014, '#a5443c', 0.4);
}

/** How far the square of sun has gone, and Soot after it, a few poses behind. It rests in between, and so does he. */
const creep = (pose: number) => {
  const t = Math.max(0, pose) / 44;
  return Math.min(4, Math.floor(t) + Math.min(1, (t % 1) * 8)) * 0.13 - 0.3;
};
const LAGS = 11;

function rooster(cutter: Cutter, crows: boolean): void {
  for (const [i, color] of ['#3f5f6e', '#57708c', '#3f6b5c', '#7e3f58', '#4c8370', '#5b5f92'].entries()) cutter.feather(-0.1, 0.2 + i * 0.012, 0.25 + (i % 3) * 0.035, 0.062, 2.75 - i * 0.23, 0.95 - i * 0.06, color, 0.5);
  for (const x of [-0.035, 0.045]) {
    cutter.line([[x, 0.13], [x + 0.004, 0.005]], 0.016, '#8c7a7c', 0.3);
    for (const toe of [-0.035, 0.05]) cutter.line([[x + 0.004, 0.008], [x + toe, 0.0]], 0.012, '#8c7a7c');
  }
  cutter.curved([[-0.17, 0.25], [-0.14, 0.15], [-0.03, 0.09], [0.09, 0.12], [0.16, 0.21], [0.15, 0.3], [0.06, 0.32], [-0.06, 0.27]], '#a9a7b8');
  turns(3, (i) => cutter.feather(0.05 - i * 0.02, 0.235 - i * 0.032, 0.19 - i * 0.025, 0.06, Math.PI - 0.12 + i * 0.06, -0.3, ['#6f7590', '#858aa4', '#5d6380'][i], 0.4));
  const [hx, hy] = crows ? [0.15, 0.5] : [0.13, 0.455];
  // Hackles.
  cutter.curved([[-0.01, 0.25], [0.06, 0.18], [0.16, 0.19], [0.175, 0.28], [hx + 0.055, hy], [hx - 0.05, hy + 0.02], [0.03, 0.36]], '#cfcad6', 0.6);
  turns(6, (i) => cutter.feather(hx - 0.045 + i * 0.018, hy - 0.05 - (i % 2) * 0.03, 0.17, 0.034, -1.95 + i * 0.16, 0.1, i % 2 ? '#dcd7e2' : '#bdb6c9', 0.3));
  const back = crows ? -0.025 : 0;
  for (const [dx, dy, r] of [[-0.055, 0.06, 0.026], [-0.018, 0.088, 0.033], [0.025, 0.09, 0.033], [0.058, 0.068, 0.022]]) cutter.round(hx + dx + back, hy + dy, r * 0.8, r * 1.35, '#b8322a', -dx * 5, 0.3);
  cutter.round(hx, hy, 0.071, 0.066, '#dcd7e2', 0, 0.5);
  if (crows) {
    cutter.curved([[hx + 0.045, hy + 0.045], [hx + 0.1, hy + 0.1], [hx + 0.15, hy + 0.125], [hx + 0.12, hy + 0.06], [hx + 0.07, hy + 0.01]], '#8c7a7c', 0.3);
    cutter.curved([[hx + 0.06, hy + 0.012], [hx + 0.12, hy + 0.045], [hx + 0.16, hy + 0.05], [hx + 0.11, hy], [hx + 0.052, hy - 0.022]], '#75656a', 0.3);
    cutter.line([[hx - 0.005, hy + 0.01], [hx + 0.012, hy + 0.024], [hx + 0.032, hy + 0.02]], 0.01, '#2b2030');
  } else {
    cutter.curved([[hx + 0.055, hy + 0.026], [hx + 0.1, hy + 0.018], [hx + 0.14, hy - 0.006], [hx + 0.09, hy - 0.018], [hx + 0.055, hy - 0.022]], '#8c7a7c', 0.3);
    cutter.round(hx + 0.02, hy + 0.012, 0.014, 0.014, '#2b2030', 0, 0);
    cutter.round(hx + 0.024, hy + 0.017, 0.004, 0.004, '#f3eff7', 0, 0);
  }
  for (const dx of [0.03, 0.055]) cutter.round(hx + dx, hy - 0.075, 0.018, 0.037, '#b8322a', 0, 0.3);
}

interface Plumage {
  back: string;
  wing: string;
  tail: string;
}
/** A hen from behind, who has come out to look. */
function hen(cutter: Cutter, size: number, { back, wing, tail }: Plumage): void {
  const at = (points: readonly Point[]): Point[] => points.map(([x, y]) => [x * size, y * size]);
  for (const dx of [-0.032, -0.004, 0.024]) cutter.round((0.02 + dx) * size, (0.232 - Math.abs(dx + 0.004) * 0.3) * size, 0.015 * size, 0.026 * size, '#b8322a', -dx * 6, 0.2);
  // Her neck and back in one piece.
  cutter.curved(at([[-0.15, -0.03], [-0.125, 0.06], [-0.055, 0.11], [-0.035, 0.17], [-0.015, 0.215], [0.03, 0.222], [0.065, 0.19], [0.07, 0.12], [0.125, 0.06], [0.15, -0.03], [0.1, -0.13], [-0.1, -0.13]]), back);
  turns(5, (i) => cutter.feather((-0.03 + i * 0.022) * size, (0.15 - (i % 2) * 0.02) * size, 0.07 * size, 0.024 * size, -Math.PI / 2 - 0.3 + i * 0.15, 0, i % 2 ? wing : back, 0.3));
  for (const side of [-1, 1]) turns(3, (i) => cutter.feather(side * (0.115 - i * 0.012) * size, (0.05 - i * 0.035) * size, 0.15 * size, 0.06 * size, -Math.PI / 2 - side * (0.3 - i * 0.06), 0, i % 2 ? back : wing, 0.4));
  turns(5, (i) => cutter.feather((i - 2) * 0.014 * size, -0.07 * size, (0.15 - Math.abs(i - 2) * 0.016) * size, 0.05 * size, Math.PI / 2 - (i - 2) * 0.27, 0, i % 2 ? tail : wing, 0.5));
}

const owlPaper = { back: '#94707f', dark: '#5e4660', mid: '#7b5b70', chest: '#d6cddd', face: '#c4afc2', eye: '#f3eff7' };
/** The Gentleman. `lids` is how far his eyes are shut, from 0 to 2. */
function owl(cutter: Cutter, lids: number): void {
  for (const x of [-0.03, 0, 0.03]) cutter.feather(x, 0.06, 0.16, 0.06, -Math.PI / 2 + x * 3, 0, owlPaper.dark, 0.4);
  cutter.curved([[-0.19, 0.2], [-0.17, 0.38], [0, 0.48], [0.17, 0.38], [0.19, 0.2], [0.12, 0.02], [0, -0.03], [-0.12, 0.02]], owlPaper.back);
  cutter.curved([[-0.125, 0.18], [-0.1, 0.31], [0, 0.35], [0.1, 0.31], [0.125, 0.18], [0.075, 0.04], [0, 0.01], [-0.075, 0.04]], owlPaper.chest, 0.4);
  turns(5, (row) => turns(row % 2 ? 4 : 3, (i) => {
    const [x, y] = [(i - (row % 2 ? 1.5 : 1)) * 0.052, 0.265 - row * 0.046];
    cutter.line([[x - 0.019, y + 0.008], [x, y - 0.009], [x + 0.019, y + 0.008]], 0.0075, '#8a7090');
  }));
  for (const side of [-1, 1]) {
    // Folded wings, feather over feather.
    turns(4, (i) => cutter.feather(side * (0.175 - i * 0.008), 0.3 - i * 0.055, 0.27 - i * 0.03, 0.095 - i * 0.008, -Math.PI / 2 + side * (0.1 - i * 0.05), side * -0.3, [owlPaper.dark, owlPaper.mid][i % 2], 0.5));
    for (const x of [0.035, 0.06, 0.085]) cutter.round(side * x, -0.005, 0.014, 0.024, '#8c7a7c', 0, 0.3);
    turns(2, (i) => cutter.feather(side * (0.09 + i * 0.02), 0.53 - i * 0.015, 0.17 - i * 0.05, 0.065, Math.PI / 2 - side * 0.5, side * 0.35, i ? owlPaper.back : owlPaper.dark, 0.4));
  }
  cutter.curved([[-0.2, 0.46], [-0.16, 0.57], [0, 0.6], [0.16, 0.57], [0.2, 0.46], [0.14, 0.34], [0, 0.315], [-0.14, 0.34]], owlPaper.back, 0.6);
  for (const side of [-1, 1]) {
    cutter.round(side * 0.084, 0.457, 0.097, 0.1, owlPaper.face, side * -0.2, 0.4);
    turns(14, (i) => {
      const angle = (i / 14) * Math.PI * 2;
      cutter.line([[side * 0.08 + Math.cos(angle) * 0.066, 0.46 + Math.sin(angle) * 0.066], [side * 0.082 + Math.cos(angle) * 0.085, 0.458 + Math.sin(angle) * 0.087]], 0.006, '#a78ba6');
    });
    cutter.round(side * 0.078, 0.46, 0.058, 0.058, owlPaper.eye, 0, 0.3);
    if (lids < 2) {
      cutter.round(side * 0.074, 0.455, 0.032, 0.032, '#17121a', 0, 0);
      cutter.round(side * 0.074 + 0.011, 0.467, 0.008, 0.008, '#f3eff7', 0, 0);
    }
    if (lids > 0) {
      const low = lids === 2 ? 0.41 : 0.458;
      cutter.curved([[side * 0.078 - 0.062, 0.47], [side * 0.078 - 0.045, 0.514], [side * 0.078, 0.53], [side * 0.078 + 0.045, 0.514], [side * 0.078 + 0.062, 0.47], [side * 0.078 + 0.04, low + 0.008], [side * 0.078, low], [side * 0.078 - 0.04, low + 0.008]], owlPaper.mid, 0.3);
      cutter.line([[side * 0.078 - 0.05, low + 0.02], [side * 0.078, low + 0.004], [side * 0.078 + 0.05, low + 0.02]], 0.008, '#46324a');
    }
    // Eyebrows, for a gentleman.
    cutter.feather(side * 0.012, 0.505, 0.17, 0.034, side > 0 ? 0.42 : Math.PI - 0.42, side * -0.2, '#d6cddd', 0.3);
  }
  cutter.curved([[-0.024, 0.445], [0, 0.455], [0.024, 0.445], [0.012, 0.4], [0, 0.375], [-0.012, 0.4]], '#4a4354', 0.3);
  // Bow tie.
  for (const side of [-1, 1]) cutter.curved([[0, 0.325], [side * 0.05, 0.352], [side * 0.082, 0.358], [side * 0.076, 0.322], [side * 0.082, 0.286], [side * 0.05, 0.296]], '#e0dbe6', 0.4);
  cutter.round(0, 0.324, 0.016, 0.02, '#c9c1d4', 0, 0.3);
  // And a nightcap, for the occasion.
  if (lids === 2) {
    cutter.curved([[-0.14, 0.575], [-0.09, 0.69], [0.03, 0.775], [0.15, 0.765], [0.25, 0.67], [0.17, 0.69], [0.13, 0.66], [0.14, 0.58], [0, 0.565]], '#5f6f9c', 0.7);
    for (const [x, y] of [[-0.06, 0.65], [0.03, 0.7], [0.06, 0.63], [0.14, 0.72]]) cutter.round(x, y, 0.013, 0.013, '#a9b3d6', 0, 0);
    cutter.round(0.255, 0.655, 0.032, 0.032, '#d9d4e6', 0, 0.4);
    cutter.line([[-0.145, 0.572], [0, 0.588], [0.145, 0.576]], 0.045, '#d9d4e6', 0.4);
  }
}

function crow(cutter: Cutter, way: 1 | -1, eats = false): void {
  const body = '#413f5a';
  turns(3, (i) => cutter.feather(-way * 0.055, 0.055, 0.15, 0.03, (way > 0 ? Math.PI : 0) + way * (0.12 + i * 0.1), 0, '#302e46', 0.3));
  for (const x of [-0.012, 0.025]) cutter.line([[x * way, 0.02], [x * way + way * 0.006, -0.022]], 0.008, '#6b6678');
  cutter.curved([[-way * 0.1, 0.05], [-way * 0.05, 0.11], [way * 0.03, 0.125], [way * 0.09, 0.1], [way * 0.085, 0.04], [way * 0.02, 0.008], [-way * 0.05, 0.016]], body, 0.7);
  turns(3, (i) => cutter.feather(way * (0.045 - i * 0.012), 0.088 - i * 0.02, 0.135 - i * 0.02, 0.042, (way > 0 ? Math.PI : 0) + way * 0.22, 0, ['#33314a', '#55537a', '#3a3853'][i], 0.3));
  const [hx, hy] = eats ? [way * 0.1, 0.07] : [way * 0.075, 0.145];
  cutter.curved([[hx + way * 0.03, hy + 0.018], [hx + way * 0.08, hy + (eats ? -0.012 : 0.016)], [hx + way * 0.118, hy - (eats ? 0.045 : 0.01)], [hx + way * 0.07, hy - 0.018], [hx + way * 0.03, hy - 0.02]], '#77728a', 0.3);
  cutter.round(hx, hy, 0.05, 0.045, body, 0, 0.4);
  cutter.round(hx + way * 0.014, hy + 0.01, 0.011, 0.011, '#e6dfe8', 0, 0);
  cutter.round(hx + way * 0.017, hy + 0.01, 0.005, 0.005, '#1c1926', 0, 0);
}
const CROW: Patch = [-0.27, -0.06, 0.27, 0.24];

/** A stalk of corn with its leaves hanging, standing at x, y. */
function corn(cutter: Cutter, x: number, y: number, tall: number, seed: number, leaves: readonly string[]): void {
  const lean = Math.sin(seed * 3) * 0.04;
  cutter.line([[x, y], [x + lean * 0.4, y + tall * 0.5], [x + lean, y + tall]], 0.015, leaves[0], 0.3);
  turns(4, (i) => {
    const side = (i + seed) % 2 ? 1 : -1;
    const up = 0.25 + i * 0.19;
    cutter.feather(x + lean * up, y + tall * up, tall * 0.42, 0.03, Math.PI / 2 - side * 0.75, side * -1.5, leaves[(i + seed) % leaves.length], 0.3);
  });
  turns(3, (i) => cutter.feather(x + lean, y + tall * 0.97, 0.08, 0.014, Math.PI / 2 + (i - 1) * 0.45, 0, straw[i], 0.2));
}

const flap = (pose: number, every: number, from: number, long = 5) => ((pose + from) % every < long ? 1 : 0);

function barn(cutter: Cutter, x: number, y: number, size: number): void {
  const at = (points: readonly Point[]): Point[] => points.map(([a, b]) => [x + a * size, y + b * size]);
  cutter.cut(at([[-0.13, -0.12], [0.13, -0.12], [0.13, 0.06], [0.08, 0.14], [0, 0.18], [-0.08, 0.14], [-0.13, 0.06]]), '#a4523f', 0.6);
  for (const a of [-0.08, 0.08]) cutter.line(at([[a, -0.12], [a, 0.1]]), 0.005, '#8a4038');
  cutter.line(at([[-0.15, 0.045], [-0.085, 0.145], [0, 0.19]]), 0.02, '#6f6b8c', 0.3);
  cutter.line(at([[0.15, 0.045], [0.085, 0.145], [0, 0.19]]), 0.02, '#6f6b8c', 0.3);
  cutter.cut(at([[-0.045, -0.12], [0.045, -0.12], [0.045, -0.01], [-0.045, -0.01]]), '#6b3a3c', 0);
  cutter.line(at([[-0.045, -0.12], [0.045, -0.01]]), 0.006, '#c6b5bb');
  cutter.line(at([[0.045, -0.12], [-0.045, -0.01]]), 0.006, '#c6b5bb');
}

function tree(cutter: Cutter, x: number, y: number, size: number, leaf: string): void {
  cutter.line([[x, y], [x, y + 0.1 * size]], 0.018 * size, '#6d5a68', 0.3);
  cutter.curved([[x - 0.09 * size, y + 0.1 * size], [x - 0.08 * size, y + 0.2 * size], [x, y + 0.27 * size], [x + 0.08 * size, y + 0.19 * size], [x + 0.09 * size, y + 0.1 * size], [x, y + 0.065 * size]], leaf, 0.5);
}

/** What is in each egg. */
export const scenes: Record<MorningName, Scene> = {
  // Inside the barn, with the door open.
  soot: { sun: [0.16, 0.26], layers: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [0.16, 0.26], 0.42);
      cutter.land((x) => 0.02 + Math.sin(x * 3 + 1) * 0.05, '#a796a4');
      for (const [x, size] of [[-0.14, 0.75], [-0.05, 0.55], [0.4, 0.7]]) tree(cutter, x, 0.02, size, '#8d8a9c');
      cutter.land((x) => -0.1 + Math.sin(x * 4 + 3) * 0.03, '#8b9a8c');
      turns(4, (i) => cutter.line([[-0.3, -0.16 - i * 0.05], [0.1, -0.14 - i * 0.055], [0.5, -0.11 - i * 0.065]], 0.01, '#7e8f81'));
    } },
    { deep: 0.33, lit: 0.55, draw: (cutter) => {
      cutter.box(0, 0.1, 2.2, 2.5, '#6b4547', 0, 0);
      turns(15, (i) => cutter.box(-1.02 + i * 0.145, 0.3, 0.136, 2, ['#80524c', '#764a48', '#8a5a50'][(i * 2) % 3], (i % 3 - 1) * 0.004, 0.5));
      turns(15, (i) => cutter.line([[-1.03 + i * 0.145, 0.1 + (i % 4) * 0.15], [-1.02 + i * 0.145, 0.45 + (i % 3) * 0.1]], 0.004, '#5b3a40'));
      // The frame, and the door on its rail above it.
      cutter.box(0.12, 0.69, 1.4, 0.045, '#55425a', 0.006, 0.8);
      cutter.box(-0.5, 0.15, 0.42, 1.03, '#94584e', 0.01, 1);
      cutter.line([[-0.69, -0.3], [-0.31, 0.6]], 0.035, '#ab7468', 0.4);
      for (const y of [-0.28, 0.6]) cutter.box(-0.5, y, 0.42, 0.06, '#ab7468', 0.01, 0.5);
      cutter.box(0.12, 0.15, 0.82, 1.06, '#a5776a', 0, 0.8);
      cutter.hole([[-0.22, -0.5], [0.46, -0.5], [0.46, 0.61], [-0.22, 0.61]]);
    } },
    { deep: 0.27, lit: 0.6, draw: (cutter) => {
      cutter.land(() => -0.34, '#7d6058');
      turns(14, (i) => {
        const [a, b] = [-0.9 + i * 0.13, -1.9 + i * 0.28];
        cutter.cut([[a, -0.345], [a + 0.124, -0.345], [b + 0.268, -1.15], [b, -1.15]], ['#8f7064', '#86685e', '#99796c'][(i * 2) % 3], 0.3);
      });
      cutter.shine(0.12, -0.34, 0.5, '255 200 180');
    } },
    { deep: 0.2, lit: 0.3, patch: [-0.3, -0.72, 0.42, -0.3], draw: (cutter) => {
      cutter.cut([[-0.2, -0.68], [0.32, -0.68], [0.25, -0.4], [-0.13, -0.4]], '#f6cbb6', 0);
      cutter.line([[0.06, -0.68], [0.06, -0.4]], 0.014, '#b98f82');
      cutter.line([[-0.165, -0.55], [0.285, -0.55]], 0.011, '#b98f82');
    }, moves: (pose) => ({ x: creep(pose) }) },
    { deep: 0.15, lit: 0.35, patch: [-0.36, -0.18, 0.36, 0.32], draw: [(cutter) => catWalks(cutter), (cutter) => catAsleep(cutter)], moves: (pose) => {
      const [at, before] = [creep(pose - LAGS), creep(pose - LAGS - 1)];
      return { x: at + 0.06, y: -0.5 + (at !== before && pose % 2 ? 0.02 : 0), card: at !== before || creep(pose) - at > 0.02 ? 0 : 1 };
    } },
    { deep: 0.04, lit: 0.25, draw: (cutter) => {
      // A beam, and a fork nobody has put away.
      cutter.cut([[-1, 0.95], [1, 0.93], [1, 0.77], [-1, 0.79]], '#5d424c', 1.2);
      cutter.line([[-0.56, -0.5], [-0.5, 0.28]], 0.022, '#8f7468', 0.7);
      for (const x of [-0.045, 0, 0.045]) cutter.line([[-0.498 + x, 0.27], [-0.49 + x * 1.1, 0.36], [-0.48 + x, 0.43]], 0.01, '#6e6a86', 0.4);
      cutter.line([[-0.545, 0.285], [-0.498, 0.27], [-0.45, 0.28]], 0.012, '#6e6a86', 0.3);
      bale(cutter, -0.66, -0.37, 0.4, 0.27, -0.05);
      bale(cutter, -0.6, -0.66, 0.52, 0.32, 0.04);
      bale(cutter, 0.68, -0.68, 0.42, 0.3, -0.04);
      cutter.land((x) => -0.82 + Math.abs(Math.sin(x * 23)) * 0.03, straw[1]);
      turns(70, (i) => {
        const x = -0.8 + i * 0.023;
        cutter.feather(x, -0.84 + (i % 4) * 0.012, 0.09 + (i % 5) * 0.012, 0.012, Math.PI / 2 + Math.sin(i * 7) * 1.1, 0.4, straw[i % 4], 0.25);
      });
    } },
  ] },

  // The farm from behind the flock, with him on his reel.
  reginald: { sun: [0.33, 0.24], layers: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [0.33, 0.24], 0.46);
      cloud(cutter, -0.22, 0.58, 0.95);
      cloud(cutter, 0.14, 0.76, 0.6);
    } },
    { deep: 0.36, draw: (cutter) => {
      cutter.land((x) => 0.08 + Math.sin(x * 2.4 + 1.9) * 0.1, '#a397ae');
      cutter.land((x) => 0.0 + Math.sin(x * 2.1 + 4) * 0.06, '#8f94a4');
      for (const [x, size] of [[0.12, 0.5], [0.19, 0.65], [0.55, 0.5]]) tree(cutter, x, -0.03, size, '#7f8c93');
    } },
    { deep: 0.27, draw: (cutter) => {
      cutter.land((x) => -0.1 + Math.sin(x * 2.2 + 0.4) * 0.06, '#8fa694');
      turns(5, (i) => cutter.line([[-1, -0.2 - i * 0.055], [0, -0.17 - i * 0.06], [1, -0.13 - i * 0.075]], 0.012, '#819a88'));
      // The farmhouse, awake.
      cutter.box(-0.35, 0.26, 0.05, 0.16, '#8f6c70', 0, 0.5);
      cutter.cut([[-0.63, -0.13], [-0.29, -0.13], [-0.29, 0.15], [-0.46, 0.3], [-0.63, 0.15]], '#b3b6c8', 0.9);
      turns(5, (i) => cutter.line([[-0.62, -0.08 + i * 0.048], [-0.3, -0.08 + i * 0.048]], 0.0035, '#9a9db3'));
      cutter.cut([[-0.67, 0.12], [-0.46, 0.31], [-0.25, 0.12], [-0.27, 0.095], [-0.46, 0.26], [-0.65, 0.095]], '#6f6b8c', 0.6);
      for (const [x, y] of [[-0.54, 0.055], [-0.38, 0.055]]) {
        cutter.box(x, y, 0.08, 0.1, '#dcd6df', 0, 0.3);
        cutter.box(x, y, 0.06, 0.08, '#eebb9f', 0, 0);
        cutter.line([[x, y - 0.04], [x, y + 0.04]], 0.006, '#dcd6df');
      }
      cutter.box(-0.46, -0.07, 0.07, 0.12, '#66788c', 0, 0.3);
      tree(cutter, -0.17, -0.13, 1, '#7c9684');
      turns(8, (i) => cutter.cut([[0.08 + i * 0.1, -0.2], [0.105 + i * 0.1, -0.2], [0.105 + i * 0.1, -0.07], [0.0925 + i * 0.1, -0.05], [0.08 + i * 0.1, -0.07]], '#cfc0c6', 0.5));
      for (const y of [-0.1, -0.16]) cutter.line([[0.04, y], [0.5, y + 0.006], [0.95, y]], 0.016, '#cfc0c6', 0.4);
    } },
    { deep: 0.18, patch: [-0.45, -0.05, 0.4, 0.7], lit: 0.6, draw: [(cutter) => rooster(cutter, false), (cutter) => rooster(cutter, true)], moves: (pose) => {
      const crows = pose % 74 < 30 && pose > 6;
      return { x: -0.1, y: -0.25, turn: crows ? 0.12 + (pose % 2) * 0.03 : 0, card: crows ? 1 : 0 };
    } },
    { deep: 0.13, lit: 0.5, draw: (cutter) => {
      cutter.land((x) => -0.47 + Math.sin(x * 3 + 2) * 0.035, '#74937c');
      turns(44, (i) => cutter.feather(-0.85 + i * 0.039, -0.5 + Math.sin(-2.55 + i * 0.117 + 2) * 0.03, 0.05 + (i % 4) * 0.012, 0.012, Math.PI / 2 + Math.sin(i * 5) * 0.5, 0.3, i % 2 ? '#86a48c' : '#67866f', 0.2));
      // His reel, with the yarn still on it.
      cutter.curved([[-0.2, -0.3], [0, -0.3], [0.005, -0.38], [0, -0.46], [-0.2, -0.46], [-0.205, -0.38]], '#a82e28');
      turns(7, (i) => cutter.line([[-0.198, -0.316 - i * 0.022], [-0.1, -0.326 - i * 0.022], [-0.002, -0.314 - i * 0.022]], 0.008, i % 2 ? '#8f2620' : '#c9473c'));
      for (const y of [-0.27, -0.48]) cutter.curved([[-0.27, y], [-0.26, y + 0.02], [-0.1, y + 0.026], [0.06, y + 0.02], [0.07, y], [0.06, y - 0.02], [-0.1, y - 0.024], [-0.26, y - 0.02]], '#cdb8a4', 0.8);
    } },
    ...([[-0.34, -0.66, 1.2, { back: '#8f8fa6', wing: '#7b7b96', tail: '#a5a5ba' }, 0], [0.02, -0.74, 1.35, { back: '#a3583a', wing: '#8a4631', tail: '#b87254' }, 9], [0.37, -0.67, 1.15, { back: '#d6cddb', wing: '#beb3c8', tail: '#e6e0ea' }, 21]] as const).map(([x, y, size, plumage, from]): Layer => ({
      deep: 0.05, lit: 0.3, patch: [-0.24, -0.22, 0.24, 0.37], draw: (cutter) => hen(cutter, size, plumage), moves: (pose) => ({ x, y: y + flap(pose, 31, from) * 0.02, turn: flap(pose, 47, from * 2, 12) * 0.07 }),
    })),
    { deep: 0.02, lit: 0.2, draw: (cutter) => turns(60, (i) => cutter.feather(-0.7 + i * 0.024, -0.96 + Math.abs(i - 29) * 0.0035, 0.12 + (i % 5) * 0.018, 0.018, Math.PI / 2 + Math.sin(i * 5) * 0.45, 0.35, ['#5f8071', '#74937c', '#6b8a72'][i % 3], 0.35)) },
  ] },

  // Up in his tree. The curtains are leaves.
  owl: { sun: [-0.32, 0.12], layers: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [-0.32, 0.12], 0.46);
      cloud(cutter, 0.05, 0.66, 0.8);
      cutter.land((x) => -0.2 + Math.sin(x * 3) * 0.05, '#a397ae');
    } },
    { deep: 0.38, draw: (cutter) => {
      // The fields, from up here.
      cutter.land((x) => -0.33 + Math.sin(x * 2 + 2) * 0.04, '#9299a8');
      barn(cutter, 0.3, -0.25, 0.75);
      for (const [x, size] of [[0.14, 0.45], [0.44, 0.5], [-0.5, 0.5], [-0.43, 0.4]]) tree(cutter, x, -0.35, size, '#7f8c93');
      cutter.land((x) => -0.48 + Math.sin(x * 3) * 0.03, '#93a696');
      turns(9, (i) => cutter.line([[-0.1 + i * 0.03, -0.47], [-0.7 + i * 0.19, -1.1]], 0.012, '#839a8a'));
    } },
    // The last star, on its string, on its way up.
    { deep: 0.34, lit: 0.2, patch: [-0.14, -0.14, 0.14, 0.75], draw: [(cutter) => {
      cutter.line([[0, 0.05], [0, 0.74]], 0.006, '#5c5672');
      cutter.cut(Array.from({ length: 10 }, (_, i): Point => {
        const [angle, out] = [(i / 10) * Math.PI * 2, i % 2 ? 0.045 : 0.1];
        return [Math.sin(angle) * out, Math.cos(angle) * out];
      }), '#ebe7f5', 0.8);
      turns(5, (i) => cutter.line([[0, 0], [Math.sin(i * 1.2566) * 0.08, Math.cos(i * 1.2566) * 0.08]], 0.004, '#bdb6d2'));
    }, () => {}], moves: (pose) => ({ x: 0.3, y: 0.34 + Math.max(0, Math.min(11, pose - 16)) * 0.07, turn: pose < 16 ? (pose % 12 < 6 ? 0.06 : -0.06) : 0, card: pose < 26 ? 0 : 1 }) },
    { deep: 0.28, lit: 0.6, draw: (cutter) => {
      cutter.curved([[0.62, -1.2], [0.5, -0.8], [0.5, -0.45], [0.54, 0.1], [0.5, 0.6], [0.56, 1.2], [1.1, 1.2], [1.1, -1.2]], '#6d5a68');
      turns(16, (i) => cutter.line([[0.55 + (i % 4) * 0.08, -1 + i * 0.12], [0.57 + (i % 4) * 0.08, -0.9 + i * 0.12], [0.55 + (i % 4) * 0.08, -0.78 + i * 0.12]], 0.008, i % 2 ? '#57475a' : '#836f7c'));
      cutter.curved([[0.66, -0.3], [0.45, -0.385], [0.1, -0.395], [-0.3, -0.37], [-0.6, -0.27], [-0.78, -0.17], [-0.6, -0.33], [-0.3, -0.45], [0.1, -0.49], [0.45, -0.5], [0.66, -0.58]], '#6d5a68');
      turns(7, (i) => cutter.line([[-0.45 + i * 0.15, -0.395 - (i % 3) * 0.02], [-0.37 + i * 0.15, -0.41 - (i % 3) * 0.02], [-0.3 + i * 0.15, -0.415 - (i % 3) * 0.02]], 0.007, i % 2 ? '#57475a' : '#836f7c'));
      for (const [x, y, turn] of [[-0.4, -0.34, 1.9], [-0.44, -0.34, 2.8], [-0.62, -0.25, 1.4], [-0.66, -0.24, 2.6]]) cutter.feather(x, y, 0.15, 0.07, turn, 0.3, '#7f9a86', 0.6);
    } },
    { deep: 0.17, lit: 0.55, patch: [-0.33, -0.14, 0.33, 0.84], draw: [(cutter) => owl(cutter, 0), (cutter) => owl(cutter, 1), (cutter) => owl(cutter, 2)], moves: (pose) => {
      const card = pose < 24 ? 0 : pose < 36 ? 1 : 2;
      // Asleep he breathes, and leans.
      return { x: 0.02, y: -0.385 + (card === 2 ? flap(pose, 28, 0, 14) * 0.012 : 0), turn: card === 2 ? 0.1 : card === 1 && pose % 8 < 4 ? 0.03 : 0, card };
    } },
    { deep: 0.04, lit: 0.3, draw: (cutter) => {
      const leaves = ['#5f8071', '#7f9a86', '#6b8d78', '#a3583a', '#54736a'];
      for (const side of [-1, 1]) {
        turns(3, (row) => turns(16, (i) => {
          const y = 0.98 - i * 0.125 - row * 0.04;
          // The leaves keep to the edge of the egg, which is narrower at the top.
          const edge = 0.7 * Math.sqrt(Math.max(0.02, 1 - y * y)) * (1 - 0.2 * y);
          const [x, turn] = [side * (edge + 0.1 - row * 0.055), Math.PI / 2 + side * (1.7 + Math.sin(i * 2 + row) * 0.45)];
          const color = leaves[(i * 3 + row * 2) % 11 === 4 ? 3 : (i + row) % 3 === 2 ? 4 : (i + row) % 3];
          cutter.feather(x, y, 0.21, 0.095, turn, side * 0.3, color, 0.8);
          cutter.line([[x + Math.cos(turn) * 0.03, y + Math.sin(turn) * 0.03], [x + Math.cos(turn + side * 0.1) * 0.15, y + Math.sin(turn + side * 0.1) * 0.15]], 0.005, 'rgb(40 50 60 / 35%)');
        }));
      }
    } },
  ] },

  // Out in the corn, while it still stood.
  scarecrow: { sun: [-0.3, 0.32], layers: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [-0.3, 0.32], 0.44);
      cloud(cutter, 0.26, 0.56, 0.8);
      cloud(cutter, -0.06, 0.8, 0.5);
    } },
    { deep: 0.36, draw: (cutter) => {
      cutter.land((x) => 0.0 + Math.sin(x * 2 + 1) * 0.05, '#a99cb2');
      cutter.land((x) => -0.1 + Math.sin(x * 2.6 + 4) * 0.03, '#9a9aa8');
      barn(cutter, 0.45, 0.01, 0.95);
      for (const [x, size] of [[0.27, 0.6], [-0.56, 0.65], [-0.47, 0.5]]) tree(cutter, x, -0.1, size, '#838f93');
    } },
    { deep: 0.28, draw: (cutter) => {
      turns(26, (i) => corn(cutter, -0.88 + i * 0.07, -0.42, 0.34 + Math.sin(i * 5) * 0.05, i, ['#8b9a84', '#9aa68c', '#a89f8a']));
      cutter.land((x) => -0.36 + Math.sin(x * 3) * 0.02, '#9d8b7f');
    } },
    { deep: 0.22, lit: 0.7, draw: (cutter) => {
      for (const i of [0, 1, 2, 3, 9, 10, 11, 12]) corn(cutter, -0.76 + i * 0.125, -0.6, 0.55 + Math.sin(i * 4) * 0.06, i, ['#74876f', '#87987c', '#9c9178']);
      cutter.land((x) => -0.5 + Math.sin(x * 3 + 2) * 0.02, '#8f7c72');
    } },
    { deep: 0.17, lit: 0.45, draw: (cutter) => {
      cutter.line([[0.04, -1], [0.045, -0.5], [0.04, 0.1]], 0.05, '#7a6058', 0.8);
      cutter.line([[-0.5, 0.02], [0, 0.035], [0.57, 0.03]], 0.04, '#7a6058', 0.6);
      for (const side of [-1, 1]) turns(9, (i) => cutter.feather(0.04 + side * 0.43, 0.025 + (i - 4) * 0.007, 0.13 + (i % 3) * 0.02, 0.013, (side > 0 ? 0 : Math.PI) + (i - 4) * 0.14, side * -0.3, straw[i % 3], 0.3));
      turns(13, (i) => cutter.feather(-0.14 + i * 0.03, -0.42, 0.12 + (i % 3) * 0.02, 0.014, -Math.PI / 2 + (i - 6) * 0.05, 0, straw[i % 4], 0.3));
      // His coat, which was somebody's good one once.
      cutter.curved([[-0.43, 0.095], [-0.2, 0.115], [0.04, 0.15], [0.28, 0.115], [0.51, 0.1], [0.53, 0.02], [0.5, -0.06], [0.33, -0.05], [0.22, -0.07], [0.235, -0.25], [0.28, -0.44], [0.12, -0.465], [0.04, -0.445], [-0.06, -0.47], [-0.2, -0.44], [-0.155, -0.25], [-0.14, -0.07], [-0.25, -0.05], [-0.42, -0.065], [-0.45, 0.02]], '#a4433c');
      cutter.line([[0.045, 0.1], [0.05, -0.15], [0.04, -0.44]], 0.008, '#7e2f30');
      for (const side of [-1, 1]) {
        cutter.curved([[0.04, 0.0], [0.04 + side * 0.05, 0.08], [0.04 + side * 0.13, 0.13], [0.04 + side * 0.12, 0.05]], '#b9584c', 0.5);
        cutter.line([[0.04 + side * 0.42, 0.08], [0.04 + side * 0.43, 0.02], [0.04 + side * 0.42, -0.045]], 0.01, '#7e2f30');
        cutter.line([[0.04 + side * 0.1, -0.1], [0.04 + side * 0.115, -0.25], [0.04 + side * 0.14, -0.4]], 0.005, '#8c3634');
      }
      turns(3, (i) => cutter.round(0.072, -0.07 - i * 0.11, 0.015, 0.015, '#d6cddb', 0, 0.3));
      for (const [x, y, color, turn] of [[-0.065, -0.2, '#7f86a8', 0.12], [0.165, -0.33, '#8b9a84', -0.15]] as const) {
        cutter.box(x, y, 0.11, 0.1, color, turn, 0.5);
        for (const [dx, dy] of [[-0.055, 0.02], [-0.055, -0.025], [0.055, 0.02], [0.055, -0.025]]) cutter.line([[x + dx - 0.012, y + dy], [x + dx + 0.012, y + dy]], 0.005, '#ddd0cc');
      }
      turns(11, (i) => cutter.feather(0.04, 0.12, 0.1 + (i % 2) * 0.025, 0.018, -Math.PI / 2 + (i - 5) * 0.24, 0, straw[i % 3], 0.3));
      // A sack for a head, tied at the neck.
      cutter.curved([[-0.035, 0.11], [-0.1, 0.19], [-0.105, 0.3], [-0.04, 0.38], [0.04, 0.395], [0.125, 0.38], [0.185, 0.3], [0.18, 0.19], [0.115, 0.11], [0.04, 0.095]], '#cbb2a4');
      cutter.line([[-0.03, 0.118], [0.04, 0.108], [0.11, 0.118]], 0.014, '#8a6a64', 0.3);
      for (const x of [-0.05, 0.13]) cutter.round(x, 0.212, 0.026, 0.02, '#c98a86', 0, 0);
      for (const x of [-0.018, 0.098]) {
        cutter.round(x, 0.265, 0.02, 0.022, '#3b2a36', 0, 0.3);
        cutter.round(x + 0.006, 0.272, 0.005, 0.005, '#e6dfe8', 0, 0);
      }
      cutter.cut([[0.025, 0.238], [0.055, 0.238], [0.04, 0.208]], '#a4523f', 0.3);
      cutter.line([[-0.03, 0.185], [0.005, 0.165], [0.04, 0.16], [0.075, 0.165], [0.11, 0.187]], 0.008, '#3b2a36');
      turns(5, (i) => cutter.line([[-0.015 + i * 0.028, 0.183 - Math.sin((i + 0.5) * 0.63) * 0.006], [-0.012 + i * 0.028, 0.155 + Math.abs(i - 2) * 0.006]], 0.005, '#3b2a36'));
      for (const side of [-1, 1]) turns(4, (i) => cutter.feather(0.04 + side * 0.12, 0.345, 0.09, 0.015, -Math.PI / 2 + side * (0.15 + i * 0.28), 0, straw[i % 3], 0.3));
      cutter.curved([[-0.2, 0.345], [-0.1, 0.375], [0.04, 0.385], [0.18, 0.38], [0.29, 0.355], [0.18, 0.335], [0.04, 0.33], [-0.1, 0.33]], '#6b5a72', 0.7);
      cutter.curved([[-0.095, 0.37], [-0.075, 0.45], [-0.05, 0.535], [0.03, 0.525], [0.12, 0.54], [0.15, 0.45], [0.175, 0.375], [0.04, 0.36]], '#6b5a72', 0.5);
      cutter.line([[-0.09, 0.4], [0.04, 0.392], [0.165, 0.405]], 0.03, '#a4523f', 0.3);
      cutter.feather(0.14, 0.4, 0.15, 0.035, 1.1, 0.4, '#3a3850', 0.4);
    } },
    ...([[-0.3, 0.135, 1, 0], [0.36, 0.135, -1, 17], [0.03, 0.56, 1, 33]] as const).map(([x, y, way, from]): Layer => ({
      deep: 0.13, lit: 0.4, patch: CROW, draw: [(cutter) => crow(cutter, way), (cutter) => crow(cutter, way, true)],
      moves: (pose) => ({ x, y: y + flap(pose, 53, from, 3) * 0.02, card: flap(pose, 41, from, 9) }),
    })),
    // And one with his mouth full, on the ground.
    { deep: 0.08, lit: 0.3, patch: CROW, draw: [(cutter) => crow(cutter, -1), (cutter) => crow(cutter, -1, true)], moves: (pose) => ({ x: 0.33, y: -0.62, card: flap(pose, 14, 0, 7) }) },
    { deep: 0.04, lit: 0.25, draw: (cutter) => {
      cutter.land((x) => -0.72 + Math.sin(x * 4) * 0.025, '#857067');
      turns(5, (i) => cutter.curved([[-0.42 + i * 0.2, -0.775], [-0.39 + i * 0.2, -0.76], [-0.36 + i * 0.2, -0.775], [-0.39 + i * 0.2, -0.79]], '#d0b9a6', 0.3));
      for (const [x, tall, i] of [[-0.66, 0.75, 1], [-0.53, 0.5, 2], [0.68, 0.7, 4], [0.56, 0.4, 7]]) corn(cutter, x, -0.95, tall, i, ['#62775f', '#74876f', '#8d8268']);
      turns(34, (i) => cutter.feather(-0.7 + i * 0.042, -0.97 + Math.abs(i - 17) * 0.006, 0.09 + (i % 4) * 0.02, 0.018, Math.PI / 2 + Math.sin(i * 5) * 0.5, 0.3, straw[i % 4], 0.3));
    } },
  ] },
};

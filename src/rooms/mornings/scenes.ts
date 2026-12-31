import type { MorningName } from '../../story/mornings';
import type { Cutter, Point } from './paperCuts';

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
  /** Only for pieces that move. The others are cut to fit the egg. */
  moves?: (pose: number) => Placed;
}

/** The light of a morning, from the back. Peach and rose and lilac, and never gold. */
const sky = { high: '#8d93bd', mid: '#c59aae', low: '#e3a994', cloud: '#d9b9bd' };

/** Strips of sky, darkest at the top, with a hole where the sun was. */
function dawn(cutter: Cutter, sunAt: Point, tall = 0.44): void {
  cutter.box(0, 0, 1.9, 2.4, sky.high, 0, 0);
  cutter.land((x) => 0.52 + Math.sin(x * 5) * 0.04, '#a996b8');
  cutter.land((x) => 0.24 + Math.sin(x * 4 + 2) * 0.05, sky.mid);
  cutter.land((x) => -0.02 + Math.sin(x * 6 + 1) * 0.03, sky.low);
  cutter.sun(...sunAt, tall);
}

const cloud = (cutter: Cutter, x: number, y: number, size: number) => {
  for (const [dx, dy, r] of [[-0.14, 0, 0.08], [0, 0.03, 0.11], [0.14, 0, 0.075]]) cutter.round(x + dx * size, y + dy * size, r * size * 1.3, r * size, sky.cloud, 0, 0.6);
};

const fur = { coat: '#4b4964', dark: '#36344c', belly: '#77738f' };

/** Soot, as seen from above his own importance. `asleep` shuts his eyes. */
function cat(cutter: Cutter, asleep: boolean): void {
  cutter.line([[0.2, -0.05], [0.31, -0.06], [0.33, 0.02], [0.27, 0.05]], 0.045, fur.dark);
  cutter.round(0.02, 0.02, 0.23, 0.12, fur.coat);
  cutter.round(0.02, -0.045, 0.19, 0.05, fur.belly, 0, 0);
  for (const side of [-1, 1]) cutter.cut([[-0.17 + side * 0.085, 0.13], [-0.17 + side * 0.1, 0.26], [-0.17 + side * 0.02, 0.19]], fur.coat, 0.4);
  cutter.round(-0.17, 0.1, 0.115, 0.1, fur.coat);
  for (const side of [-1, 1]) {
    if (asleep) cutter.line([[-0.17 + side * 0.07, 0.1], [-0.17 + side * 0.045, 0.085], [-0.17 + side * 0.02, 0.1]], 0.012, '#d9cfe0');
    else cutter.round(-0.17 + side * 0.045, 0.1, 0.019, 0.022, '#c8dcc4', 0, 0);
  }
  cutter.cut([[-0.185, 0.07], [-0.155, 0.07], [-0.17, 0.052]], '#c98a86', 0);
}

const straw = ['#b5a284', '#a8927c', '#c2ae98'];
function bale(cutter: Cutter, x: number, y: number, wide: number, high: number, turn = 0): void {
  cutter.box(x, y, wide, high, straw[1], turn);
  for (let i = 0; i < 9; i++) cutter.line([[x - wide * 0.45, y - high * 0.4 + i * high * 0.1], [x + wide * 0.45, y - high * 0.38 + i * high * 0.1]], 0.008, straw[i % 2 ? 0 : 2]);
  for (const side of [-1, 1]) cutter.box(x + side * wide * 0.22, y, 0.018, high * 1.02, '#a5443c', turn, 0.4);
}

/** How far the square of sun has gone, and Soot after it, a few poses behind. It rests in between, and so does he. */
const creep = (pose: number) => {
  const t = Math.max(0, pose) / 26;
  return Math.min(4, Math.floor(t) + Math.min(1, (t % 1) * 5)) * 0.13 - 0.3;
};
const LAGS = 11;

function rooster(cutter: Cutter, crows: boolean): void {
  const tail = ['#3f6b5c', '#57708c', '#7e3f58', '#4c8370'];
  tail.forEach((color, i) => cutter.round(-0.23 - i * 0.012, 0.23 + i * 0.045, 0.17, 0.04, color, 2.75 - i * 0.28, 0.5));
  for (const x of [-0.03, 0.05]) cutter.line([[x, 0.12], [x, 0], [x + 0.05, 0]], 0.018, '#8c7a7c');
  cutter.round(0, 0.2, 0.16, 0.115, '#a9a7b8', 0.35);
  cutter.round(-0.03, 0.2, 0.1, 0.06, '#6f7590', 0.2, 0.5);
  const [hx, hy] = crows ? [0.15, 0.5] : [0.14, 0.45];
  cutter.cut([[0.02, 0.24], [0.15, 0.2], [hx + 0.06, hy], [hx - 0.07, hy]], '#cfcad6', 0.5);
  for (const [dx, dy, r] of [[-0.05, 0.075, 0.03], [0, 0.095, 0.036], [0.045, 0.08, 0.03]]) cutter.round(hx + dx - (crows ? 0.03 : 0), hy + dy, r * 0.8, r * 1.3, '#b8322a', 0, 0.3);
  cutter.round(hx, hy, 0.072, 0.066, '#cfcad6', 0, 0.5);
  if (crows) {
    cutter.cut([[hx + 0.05, hy + 0.045], [hx + 0.15, hy + 0.13], [hx + 0.075, hy + 0.01]], '#8c7a7c', 0.3);
    cutter.cut([[hx + 0.065, hy + 0.01], [hx + 0.17, hy + 0.055], [hx + 0.055, hy - 0.025]], '#75656a', 0.3);
    cutter.line([[hx, hy + 0.01], [hx + 0.03, hy + 0.025]], 0.012, '#2b2030');
  } else {
    cutter.cut([[hx + 0.055, hy + 0.025], [hx + 0.14, hy], [hx + 0.055, hy - 0.025]], '#8c7a7c', 0.3);
    cutter.round(hx + 0.02, hy + 0.012, 0.013, 0.013, '#2b2030', 0, 0);
  }
  cutter.round(hx + 0.045, hy - 0.07, 0.022, 0.04, '#b8322a', 0, 0.3);
}

/** A hen from behind, who has come out to look. */
function hen(cutter: Cutter, x: number, y: number, size: number, color: string): void {
  // Neck first, so that only her back shows an edge.
  cutter.cut([[x - 0.075 * size, y + 0.05 * size], [x - 0.02 * size, y + 0.18 * size], [x + 0.06 * size, y + 0.18 * size], [x + 0.095 * size, y + 0.05 * size]], color, 0.5);
  cutter.round(x, y, 0.13 * size, 0.12 * size, color, 0, 0.6);
  for (const lean of [-0.5, 0, 0.5]) cutter.round(x + lean * 0.09 * size, y + 0.02 * size, 0.026 * size, 0.075 * size, color, -lean * 0.8, 0.5);
  cutter.round(x + 0.02 * size, y + 0.17 * size, 0.05 * size, 0.05 * size, color, 0, 0.5);
  for (const dx of [-0.03, 0, 0.03]) cutter.round(x + 0.02 * size + dx * size, y + 0.225 * size, 0.017 * size, 0.026 * size, '#b8322a', 0, 0);
}

const owlPaper = { back: '#94707f', dark: '#5e4660', chest: '#d6cddd', face: '#c4afc2', eye: '#f3eff7' };
/** The Gentleman. `lids` is how far his eyes are shut, from 0 to 2. */
function owl(cutter: Cutter, lids: number): void {
  cutter.round(0, 0.24, 0.2, 0.27, owlPaper.back);
  cutter.round(0, 0.17, 0.13, 0.17, owlPaper.chest, 0, 0.4);
  for (let row = 0; row < 4; row++) for (const x of [-0.06, 0, 0.06]) cutter.line([[x - 0.02, 0.27 - row * 0.055], [x, 0.258 - row * 0.055], [x + 0.02, 0.27 - row * 0.055]], 0.009, '#6b5270');
  for (const side of [-1, 1]) {
    cutter.round(side * 0.17, 0.2, 0.06, 0.19, owlPaper.dark, side * -0.14, 0.6);
    cutter.cut([[side * 0.06, 0.55], [side * 0.2, 0.69], [side * 0.17, 0.48]], owlPaper.dark, 0.5);
  }
  cutter.round(0, 0.46, 0.2, 0.155, owlPaper.back, 0, 0.6);
  for (const side of [-1, 1]) {
    cutter.round(side * 0.082, 0.46, 0.095, 0.1, owlPaper.face, 0, 0.4);
    cutter.round(side * 0.078, 0.46, 0.058, 0.058, owlPaper.eye, 0, 0.3);
    if (lids < 2) cutter.round(side * 0.074, 0.455, 0.031, 0.031, '#17121a', 0, 0);
    if (lids > 0) {
      const low = lids === 2 ? 0.4 : 0.462;
      cutter.cut([[side * 0.078 - 0.064, 0.525], [side * 0.078 + 0.064, 0.525], [side * 0.078 + 0.06, low + 0.02], [side * 0.078, low], [side * 0.078 - 0.06, low + 0.02]], owlPaper.back, 0.3);
    }
  }
  cutter.cut([[-0.024, 0.44], [0.024, 0.44], [0, 0.375]], '#4a4354', 0.3);
  // Bow tie.
  for (const side of [-1, 1]) cutter.cut([[0, 0.325], [side * 0.075, 0.36], [side * 0.075, 0.29]], '#e0dbe6', 0.4);
  // And a nightcap, for the occasion.
  if (lids === 2) {
    cutter.cut([[-0.13, 0.575], [0.13, 0.585], [0.1, 0.72], [0.25, 0.68], [0.05, 0.8]], '#5f6f9c', 0.7);
    cutter.round(0.255, 0.67, 0.03, 0.03, '#d9d4e6', 0, 0.4);
    cutter.box(0, 0.58, 0.29, 0.045, '#d9d4e6', 0.03, 0.4);
  }
}

function crow(cutter: Cutter, x: number, y: number, way: 1 | -1, eats = false): void {
  const body = '#3a3850';
  cutter.cut([[x - way * 0.09, y + 0.05], [x - way * 0.21, y + 0.015], [x - way * 0.08, y + 0.015]], '#2c2a40', 0.4);
  cutter.round(x, y + 0.065, 0.1, 0.062, body, way * 0.25, 0.7);
  const [hx, hy] = eats ? [x + way * 0.1, y + 0.07] : [x + way * 0.075, y + 0.145];
  cutter.round(hx, hy, 0.048, 0.044, body, 0, 0.4);
  cutter.cut([[hx + way * 0.035, hy + 0.018], [hx + way * 0.115, hy - (eats ? 0.045 : 0.008)], [hx + way * 0.035, hy - 0.02]], '#6b6678', 0.3);
  cutter.round(hx + way * 0.012, hy + 0.01, 0.01, 0.01, '#e6dfe8', 0, 0);
}

const flap = (pose: number, every: number, from: number, long = 5) => ((pose + from) % every < long ? 1 : 0);

/** What is painted in each egg, from the back to the front. */
export const scenes: Record<MorningName, Layer[]> = {
  // Inside the barn, with the door open.
  soot: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [0.2, 0.22], 0.46);
      cutter.land((x) => -0.05 + Math.sin(x * 3 + 1) * 0.05, '#8f8a86');
    } },
    { deep: 0.32, draw: (cutter) => {
      cutter.box(0, 0.1, 1.9, 2.2, '#8a5a50', 0, 0);
      for (let i = 0; i < 12; i++) cutter.line([[-0.86 + i * 0.155, 1.1], [-0.85 + i * 0.155, -0.4]], 0.012, '#6d4544');
      cutter.box(0.12, 0.17, 0.82, 1.0, '#a5776a', 0, 0.8);
      cutter.hole([[-0.23, -0.4], [0.47, -0.4], [0.47, 0.61], [-0.23, 0.61]]);
    } },
    { deep: 0.26, draw: (cutter) => {
      cutter.land(() => -0.33, '#94786a');
      for (let i = 0; i < 9; i++) cutter.line([[-1 + i * 0.25, -1.1], [-0.45 + i * 0.115, -0.34]], 0.01, '#775c55');
    } },
    { deep: 0.2, draw: (cutter) => {
      cutter.cut([[-0.2, -0.68], [0.3, -0.68], [0.24, -0.42], [-0.14, -0.42]], '#eebb9f', 0);
      cutter.line([[0.05, -0.68], [0.05, -0.42]], 0.016, '#a8806f');
    }, moves: (pose) => ({ x: creep(pose) }) },
    { deep: 0.15, draw: [(cutter) => cat(cutter, false), (cutter) => cat(cutter, true)], moves: (pose) => {
      const [at, before] = [creep(pose - LAGS), creep(pose - LAGS - 1)];
      return { x: at + 0.05, y: -0.52 + (at !== before && pose % 2 ? 0.02 : 0), card: at !== before || creep(pose) - at > 0.02 ? 0 : 1 };
    } },
    { deep: 0.04, draw: (cutter) => {
      bale(cutter, -0.62, -0.62, 0.5, 0.34, 0.05);
      bale(cutter, -0.68, -0.29, 0.42, 0.3, -0.06);
      bale(cutter, 0.66, -0.7, 0.42, 0.32, -0.04);
      cutter.land((x) => -0.8 + Math.abs(Math.sin(x * 23)) * 0.05, straw[0]);
    } },
  ],

  // The farm from behind the flock, with him on his reel.
  reginald: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [0.36, 0.26], 0.5);
      cloud(cutter, -0.3, 0.55, 1);
      cloud(cutter, 0.15, 0.76, 0.7);
    } },
    { deep: 0.36, draw: (cutter) => {
      cutter.land((x) => 0.06 + Math.sin(x * 2.4 + 1.9) * 0.12, '#8b8fa0');
    } },
    { deep: 0.27, draw: (cutter) => {
      cutter.land((x) => -0.13 + Math.sin(x * 2.2 + 0.4) * 0.07, '#7f9a86');
      // The farmhouse, awake.
      cutter.box(-0.46, 0.04, 0.34, 0.3, '#b3b6c8');
      cutter.cut([[-0.68, 0.18], [-0.24, 0.18], [-0.46, 0.38]], '#6f6b8c');
      for (const x of [-0.54, -0.38]) cutter.box(x, 0.07, 0.07, 0.09, '#eebb9f', 0, 0);
      for (let i = 0; i < 6; i++) cutter.box(0.18 + i * 0.12, -0.12, 0.022, 0.13, '#c6b5bb', 0, 0.4);
      cutter.box(0.5, -0.1, 0.8, 0.02, '#c6b5bb', 0.01, 0.4);
    } },
    { deep: 0.18, draw: [(cutter) => rooster(cutter, false), (cutter) => rooster(cutter, true)], moves: (pose) => {
      const crows = pose % 74 < 30 && pose > 6;
      return { x: -0.12, y: -0.27, turn: crows ? 0.12 + (pose % 2) * 0.03 : 0, card: crows ? 1 : 0 };
    } },
    { deep: 0.13, draw: (cutter) => {
      cutter.land((x) => -0.5 + Math.sin(x * 3 + 2) * 0.04, '#6b8a72');
      cutter.box(-0.12, -0.38, 0.2, 0.2, '#b8322a');
      for (const y of [-0.28, -0.49]) cutter.box(-0.12, y, 0.32, 0.045, '#cdb8a4', 0, 0.8);
      for (let i = 0; i < 4; i++) cutter.line([[-0.22, -0.34 - i * 0.032], [-0.02, -0.345 - i * 0.032]], 0.007, '#8f2620');
    } },
    ...([[-0.35, -0.66, 1.25, '#8f8fa6', 0], [0.02, -0.75, 1.4, '#a3583a', 9], [0.38, -0.66, 1.2, '#dcd3e0', 21]] as const).map(([x, y, size, color, from]): Layer => ({
      deep: 0.05, draw: (cutter) => hen(cutter, 0, 0, size, color), moves: (pose) => ({ x, y: y + flap(pose, 31, from) * 0.02, turn: flap(pose, 47, from * 2, 12) * 0.07 }),
    })),
  ],

  // Up in his tree. The curtains are leaves.
  owl: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [-0.4, 0.1], 0.46);
      cutter.land((x) => -0.28 + Math.sin(x * 3) * 0.06, '#8b8fa0');
    } },
    // The last star, on its string, on its way up.
    { deep: 0.36, draw: [(cutter) => {
      cutter.line([[0, 0.05], [0, 0.42]], 0.007, '#5c5672');
      cutter.cut(Array.from({ length: 10 }, (_, i): Point => {
        const [angle, out] = [(i / 10) * Math.PI * 2, i % 2 ? 0.04 : 0.095];
        return [Math.sin(angle) * out, Math.cos(angle) * out];
      }), '#e8e4f2');
    }, () => {}], moves: (pose) => ({ x: 0.34, y: 0.4 + Math.max(0, Math.min(9, pose - 16)) * 0.07, turn: pose < 16 ? (pose % 12 < 6 ? 0.06 : -0.06) : 0, card: pose < 21 ? 0 : 1 }) },
    { deep: 0.28, draw: (cutter) => {
      cutter.cut([[0.52, -1.1], [0.95, -1.1], [0.95, 1.1], [0.62, 1.1], [0.55, 0.3], [0.5, -0.35]], '#6d5a68');
      cutter.cut([[0.62, -0.34], [0.2, -0.4], [-0.5, -0.36], [-0.72, -0.27], [-0.5, -0.44], [0.2, -0.52], [0.6, -0.54]], '#6d5a68');
      for (const [x, y] of [[-0.45, -0.32], [-0.62, -0.24]]) cutter.round(x, y, 0.07, 0.035, '#7f9a86', 0.6, 0.6);
    } },
    { deep: 0.17, draw: [(cutter) => owl(cutter, 0), (cutter) => owl(cutter, 1), (cutter) => owl(cutter, 2)], moves: (pose) => {
      const card = pose < 24 ? 0 : pose < 36 ? 1 : 2;
      // Asleep he breathes, and leans.
      return { x: -0.06, y: -0.42 + (card === 2 ? flap(pose, 28, 0, 14) * 0.012 : 0), turn: card === 2 ? 0.1 : card === 1 && pose % 8 < 4 ? 0.03 : 0, card };
    } },
    { deep: 0.04, draw: (cutter) => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 13; i++) {
          const y = 0.86 - i * 0.145;
          for (let row = 0; row < 2; row++) cutter.round(side * (0.68 - row * 0.13 + Math.sin(i * 1.7) * 0.03), y - row * 0.05, 0.13, 0.065, ['#5f8071', '#7f9a86', '#a3583a'][(i + row * 2) % 5 === 4 ? 2 : (i + row) % 2], side * (0.7 + Math.sin(i) * 0.3), 0.8);
        }
      }
    } },
  ],

  // Out in the corn, while it still stood.
  scarecrow: [
    { deep: 0.44, draw: (cutter) => {
      dawn(cutter, [-0.34, 0.36], 0.44);
      cloud(cutter, 0.3, 0.62, 0.9);
    } },
    { deep: 0.35, draw: (cutter) => {
      cutter.land((x) => -0.08 + Math.sin(x * 2 + 1) * 0.05, '#9a92a4');
      cutter.box(0.55, 0.04, 0.24, 0.2, '#a4523f');
      cutter.cut([[0.4, 0.13], [0.7, 0.13], [0.65, 0.22], [0.55, 0.27], [0.45, 0.22]], '#6f6b8c');
    } },
    { deep: 0.25, draw: (cutter) => {
      cutter.land((x) => -0.34 + Math.sin(x * 3) * 0.02, '#a08f7c');
      for (let i = 0; i < 24; i++) {
        const x = -0.86 + i * 0.075;
        cutter.line([[x, -0.42], [x + Math.sin(i * 3) * 0.03, -0.14 + Math.sin(i * 5) * 0.05]], 0.018, i % 2 ? '#8a9a78' : '#a3a184');
      }
    } },
    { deep: 0.17, draw: (cutter) => {
      cutter.box(0.04, -0.4, 0.05, 1.1, '#7a6058');
      cutter.box(0.04, 0.03, 1.02, 0.045, '#7a6058', 0.02);
      cutter.cut([[-0.42, 0.1], [0.5, 0.12], [0.5, -0.05], [0.24, -0.07], [0.27, -0.45], [-0.17, -0.45], [-0.14, -0.07], [-0.42, -0.07]], '#a4433c');
      for (const [x, y] of [[-0.03, -0.17], [0.13, -0.3]]) cutter.box(x, y, 0.11, 0.1, '#7f86a8', 0.12, 0.5);
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) cutter.line([[0.04 + side * 0.44, 0.03], [0.04 + side * 0.55, 0.09 - i * 0.03]], 0.012, straw[i % 3]);
      cutter.round(0.04, 0.24, 0.145, 0.15, '#cbb2a4');
      for (const x of [-0.015, 0.095]) cutter.round(x, 0.265, 0.017, 0.02, '#3b2a36', 0, 0);
      cutter.line([[-0.04, 0.19], [0, 0.17], [0.08, 0.17], [0.12, 0.195]], 0.012, '#3b2a36');
      cutter.box(0.04, 0.36, 0.42, 0.04, '#6b5a72', 0.03);
      cutter.cut([[-0.09, 0.37], [0.17, 0.38], [0.13, 0.53], [-0.04, 0.52]], '#6b5a72', 0.5);
    } },
    ...([[-0.31, 0.105, 1, 0], [0.38, 0.12, -1, 17], [0.05, 0.525, 1, 33]] as const).map(([x, y, way, from]): Layer => ({
      deep: 0.13, draw: [(cutter) => crow(cutter, 0, 0, way), (cutter) => crow(cutter, 0, 0, way, true)],
      moves: (pose) => ({ x, y: y + flap(pose, 53, from, 3) * 0.02, card: flap(pose, 41, from, 9) }),
    })),
    // And one with his mouth full, on the ground.
    { deep: 0.08, draw: [(cutter) => crow(cutter, 0, 0, -1), (cutter) => crow(cutter, 0, 0, -1, true)], moves: (pose) => ({ x: 0.36, y: -0.66, card: flap(pose, 14, 0, 7) }) },
    { deep: 0.04, draw: (cutter) => {
      cutter.land((x) => -0.68 + Math.sin(x * 4) * 0.03, '#8f7d70');
      for (let i = 0; i < 18; i++) {
        const x = -0.8 + i * 0.094;
        cutter.line([[x, -0.8], [x + Math.sin(i * 7) * 0.04, -0.6 + Math.sin(i * 4) * 0.03]], 0.02, straw[i % 3]);
      }
    } },
  ],
};

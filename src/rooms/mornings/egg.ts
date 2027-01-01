import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import type { MorningName } from '../../story/mornings';

/** The widest an egg one unit tall is from its middle. */
export const WIDE = 0.375;
/** How much narrower it gets towards the top. */
export const TAPER = 0.2;

/** An egg's outline, `up` running from -1 at its foot to 1 at its tip: how far out, and how high above its middle. */
export const outline = (up: number, tall = 1): [out: number, y: number] => [Math.sqrt(Math.max(0, 1 - up * up)) * (1 - TAPER * up) * WIDE * tall, (up * tall) / 2];

/** The right half of the outline, from the foot to the tip. */
export const halfOutline = (tall: number, steps = 28): THREE.Vector2[] =>
  Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector2(...outline(-Math.cos((i / steps) * Math.PI), tall)));

/** All the way round, for cutting egg-shaped holes. */
export function eggPath(tall: number, x = 0, y = 0): THREE.Vector2[] {
  const right = halfOutline(tall, 40);
  const left = right.slice(1, -1).reverse().map((point) => new THREE.Vector2(-point.x, point.y));
  return [...right, ...left].map((point) => point.add(new THREE.Vector2(x, y)));
}

/** Tempera on wood. None of it is gold, nor yellow enough to be taken for it. */
interface Coat {
  ground: string;
  band: string;
  line: string;
  dot: string;
  paint(brush: Brush, coat: Coat): void;
}

/** Paints round an egg: `around` goes from 0 to 1 and joins up, `up` from 0 at the foot to 1. */
class Brush {
  constructor(private readonly ink: CanvasRenderingContext2D, private readonly wide: number, private readonly high: number, private readonly rand: () => number) {}

  private shaky = (size: number) => (this.rand() - 0.5) * size;

  band(from: number, to: number, color: string): void {
    const { ink, wide, high } = this;
    ink.fillStyle = color;
    ink.beginPath();
    const [low, top] = [high * (1 - from), high * (1 - to)];
    // The same at both ends, or the join would show.
    const wave = (x: number, k: number) => Math.sin((x / wide) * Math.PI * 2 * k + from * 40) * 2.2;
    for (let x = 0; x <= wide; x += 8) ink.lineTo(x, top + wave(x, 3));
    for (let x = wide; x >= 0; x -= 8) ink.lineTo(x, low + wave(x, 4));
    ink.fill();
  }

  /** `count` marks round the egg at one height. */
  row(count: number, up: number, mark: (x: number, y: number, i: number) => void, shift = 0): void {
    for (let i = 0; i < count; i++) mark(((i + 0.5 + shift) / count) * this.wide + this.shaky(3), this.high * (1 - up) + this.shaky(3), i);
  }

  dots(count: number, up: number, size: number, color: string, shift = 0): void {
    this.row(count, up, (x, y) => {
      this.ink.fillStyle = color;
      this.ink.beginPath();
      this.ink.ellipse(x, y, size * (1 + this.shaky(0.2)), size * (1 + this.shaky(0.2)), 0, 0, Math.PI * 2);
      this.ink.fill();
    }, shift);
  }

  zigzag(count: number, from: number, to: number, thick: number, color: string): void {
    const { ink, wide, high } = this;
    ink.strokeStyle = color;
    ink.lineWidth = thick;
    ink.lineJoin = 'round';
    ink.beginPath();
    for (let i = -1; i <= count * 2 + 1; i++) ink.lineTo((i / (count * 2)) * wide, high * (1 - (i % 2 ? to : from)));
    ink.stroke();
  }

  /** Petals or feathers: half rounds that hang from a line. */
  scallops(count: number, up: number, size: number, color: string, shift = 0): void {
    const across = this.wide / count;
    for (let i = -1; i <= count; i++) {
      this.ink.fillStyle = color;
      this.ink.beginPath();
      this.ink.ellipse((i + 0.5 + shift) * across, this.high * (1 - up), across * 0.46, size, 0, 0, Math.PI);
      this.ink.fill();
    }
  }

  petals(count: number, up: number, size: number, color: string): void {
    this.row(count, up, (x, y) => {
      this.ink.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        this.ink.beginPath();
        this.ink.ellipse(x + Math.sin(angle) * size, y - Math.cos(angle) * size * 0.8, size * 0.52, size * 0.62, angle, 0, Math.PI * 2);
        this.ink.fill();
      }
    });
  }
}

const coats: Record<MorningName, Coat> = {
  soot: {
    ground: '#8fb0b8', band: '#4c5f7a', line: '#e4d6da', dot: '#b9604e',
    paint(brush, { band, line, dot }) {
      brush.band(0, 0.16, band);
      brush.band(0.4, 0.62, line);
      brush.zigzag(9, 0.43, 0.59, 9, dot);
      brush.dots(14, 0.31, 6, line);
      brush.dots(14, 0.71, 6, line);
      brush.band(0.82, 1, band);
    },
  },
  reginald: {
    ground: '#4f7a68', band: '#a9483f', line: '#ddd3d6', dot: '#c8b9c6',
    paint(brush, { band, line, dot }) {
      brush.scallops(10, 0.8, 34, line);
      brush.scallops(10, 0.86, 30, band, 0.5);
      brush.band(0.84, 1, band);
      brush.petals(5, 0.48, 17, line);
      brush.dots(5, 0.48, 8, band);
      brush.band(0.22, 0.25, line);
      brush.band(0, 0.18, band);
      brush.dots(16, 0.1, 5, dot);
    },
  },
  owl: {
    ground: '#6d6fa8', band: '#3f416e', line: '#d9d4e6', dot: '#b08596',
    paint(brush, { band, line, dot }) {
      for (const [i, up] of [0.44, 0.36, 0.28, 0.2, 0.12].entries()) brush.scallops(12, up, 26, i % 2 ? dot : line, i % 2 ? 0.5 : 0);
      brush.band(0, 0.08, band);
      brush.band(0.46, 0.5, band);
      brush.dots(9, 0.62, 7, line);
      brush.dots(9, 0.74, 5, line, 0.5);
      brush.dots(9, 0.86, 7, line);
    },
  },
  scarecrow: {
    ground: '#c9b6ac', band: '#a4523f', line: '#6c5a78', dot: '#7f9a86',
    paint(brush, { band, line, dot }) {
      brush.band(0, 0.14, band);
      brush.band(0.36, 0.64, band);
      brush.band(0.48, 0.52, line);
      brush.dots(12, 0.42, 6, '#ddd0cc');
      brush.dots(12, 0.58, 6, '#ddd0cc', 0.5);
      brush.zigzag(12, 0.2, 0.31, 7, dot);
      brush.zigzag(12, 0.8, 0.69, 7, dot);
      brush.band(0.87, 1, line);
    },
  },
};

const painted = new Map<MorningName, THREE.CanvasTexture>();

/** What a coat is painted on, in strokes. `fine` is how many dots there are to a stroke. */
const COAT = { wide: 512, high: 384 };

export function paintCoat(name: MorningName, fine: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [COAT.wide * fine, COAT.high * fine];
  const ink = canvas.getContext('2d')!;
  ink.scale(fine, fine);
  const rand = seeded(name.length * 97 + 5);
  const coat = coats[name];
  ink.fillStyle = coat.ground;
  ink.fillRect(0, 0, COAT.wide, COAT.high);
  coat.paint(new Brush(ink, COAT.wide, COAT.high, rand), coat);
  // The grain comes through, and the paint has worn.
  for (let i = 0; i < 260; i++) {
    ink.fillStyle = rand() < 0.5 ? 'rgb(40 28 36 / 7%)' : 'rgb(235 215 205 / 8%)';
    ink.fillRect(rand() * COAT.wide, rand() * COAT.high, 2 + rand() * 3, 20 + rand() * 90);
  }
  // Close to, there are the hairs of the brush, and chips where it has knocked about.
  if (fine > 1) {
    for (let i = 0; i < 2600; i++) {
      ink.fillStyle = rand() < 0.5 ? 'rgb(40 28 36 / 9%)' : 'rgb(245 230 225 / 10%)';
      ink.fillRect(rand() * COAT.wide, rand() * COAT.high, 6 + rand() * 26, 0.4 + rand() * 0.5);
    }
    for (let i = 0; i < 46; i++) {
      ink.fillStyle = '#8d766c';
      ink.beginPath();
      const [x, y, size] = [rand() * COAT.wide, rand() * COAT.high, 0.7 + rand() * 1.9];
      for (let k = 0; k < 6; k++) ink.lineTo(x + Math.cos(k) * size * (0.5 + rand()), y + Math.sin(k) * size * (0.5 + rand()));
      ink.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The coat as it looks from across the room, painted once. */
function coatOf(name: MorningName): THREE.CanvasTexture {
  const coat = painted.get(name) ?? paintCoat(name, 1);
  painted.set(name, coat);
  return coat;
}

/** The painted skin of an egg around its middle: all of it, or only the front or the back half, which are seen from close to. */
export function eggSkin(name: MorningName, tall: number, half: 'front' | 'back' | 'whole' = 'whole', round = 40, coat = coatOf(name)): THREE.Mesh {
  const long = half === 'whole' ? Math.PI * 2 : Math.PI;
  const from = half === 'front' ? -Math.PI / 2 : Math.PI / 2;
  const shape = new THREE.LatheGeometry(halfOutline(tall, half === 'whole' ? 18 : 48), half === 'whole' ? round : 40, from, long);
  if (half !== 'whole') {
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (half === 'back' ? 0.5 : 0));
  }
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: coat, roughness: 0.72, metalness: 0 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** One egg, standing on its foot. */
export function buildEgg(name: MorningName, tall: number): THREE.Group {
  const group = new THREE.Group();
  const skin = eggSkin(name, tall, 'whole', 24);
  skin.position.y = tall / 2;
  group.add(skin);
  return group;
}

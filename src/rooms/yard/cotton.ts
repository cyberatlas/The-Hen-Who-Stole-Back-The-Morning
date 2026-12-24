import * as THREE from 'three/webgpu';
import { palette } from '../../light/palette';
import { random } from '../craft';

/** One square of torn cotton is this wide, in units, and this many dots across. */
const PATCH = 3.4;
const SIZE = 1024;

/** Soft bumps, `cells` to a side, that meet themselves at the edges. From -1 to 1. */
function bumps(cells: number, rand: () => number): Float32Array {
  const knots = Float32Array.from({ length: cells * cells }, () => rand() * 2 - 1);
  const out = new Float32Array(SIZE * SIZE);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < SIZE; y++) {
    const down = (y / SIZE) * cells;
    const [top, v] = [Math.floor(down), ease(down % 1)];
    const [above, below] = [top * cells, ((top + 1) % cells) * cells];
    for (let x = 0; x < SIZE; x++) {
      const along = (x / SIZE) * cells;
      const left = Math.floor(along);
      const right = (left + 1) % cells;
      const u = ease(along - left);
      const a = knots[above + left] + (knots[above + right] - knots[above + left]) * u;
      const b = knots[below + left] + (knots[below + right] - knots[below + left]) * u;
      out[y * SIZE + x] = a + (b - a) * v;
    }
  }
  return out;
}

/** Rounded tufts, `cells` to a side, packed against each other. 1 on top, near 0 in the creases. */
function tufts(cells: number, ragged: Float32Array, rand: () => number): Float32Array {
  const middles = Array.from({ length: cells * cells }, () => [rand(), rand(), 0.6 + rand() * 0.6]);
  const out = new Float32Array(SIZE * SIZE);
  const SOFT = 0.36;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const [across, down] = [(x / SIZE) * cells + ragged[i] * 0.3, (y / SIZE) * cells - ragged[i] * 0.3];
      const [column, row] = [Math.floor(across), Math.floor(down)];
      let highest = 0;
      for (let r = row - 1; r <= row + 1; r++) {
        for (let c = column - 1; c <= column + 1; c++) {
          const [mx, my, size] = middles[((r + cells) % cells) * cells + ((c + cells) % cells)];
          const here = size - (c + mx - across) ** 2 - (r + my - down) ** 2;
          // Where two meet they blend a little, so the crease is soft.
          const blend = Math.max(0, SOFT - Math.abs(highest - here)) ** 2 / (4 * SOFT);
          highest = Math.max(highest, here) + blend;
        }
      }
      out[i] = highest;
    }
  }
  return out;
}

interface Cotton {
  /** How high it stands at each dot. */
  high: Float32Array;
  /** How pale it is, from about -1 in a crease to 1 on a loose fibre. */
  pale: Float32Array;
}

/** Tufts big and small, thin sheets with torn edges, and loose fibres. */
function pulledCotton(): Cotton {
  const rand = random(41);
  const [broad, middling, small, fuzz] = [4, 12, 36, 150].map((cells) => bumps(cells, rand));
  const [large, little] = [tufts(7, middling, rand), tufts(19, small, rand)];
  const high = new Float32Array(SIZE * SIZE);
  const pale = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < high.length; i++) {
    // A sheet ends where the broad bumps cross a line, and the smaller ones fray that line.
    const edge = broad[i] + middling[i] * 0.4 + small[i] * 0.2 + fuzz[i] * 0.03;
    const sheet = THREE.MathUtils.smoothstep(edge, 0, 0.3);
    high[i] = large[i] * 1.9 + little[i] * 0.28 + sheet * 0.14 + fuzz[i] * 0.006;
    // Thin and see-through at the torn edge, with the hollow under it just beyond.
    const torn = sheet * (1 - sheet) * 4;
    pale[i] = (large[i] - 0.95) * 0.6 + (little[i] - 0.95) * 0.4 + torn * 0.3 - (edge < 0 ? Math.max(0, 1 + edge * 9) * 0.35 : 0) + fuzz[i] * 0.12;
  }
  // Fibres pulled loose. Neighbours were pulled the same way, so they lie in wisps.
  for (let i = 0; i < 2100; i++) {
    const [middleX, middleY] = [rand() * SIZE, rand() * SIZE];
    const pull = middling[Math.floor(middleY) * SIZE + Math.floor(middleX)] * 5 + rand();
    const curl = (rand() - 0.5) * 0.05;
    const strands = 5 + rand() * 9;
    for (let strand = 0; strand < strands; strand++) {
      let [x, y, angle] = [middleX + (rand() - 0.5) * 46, middleY + (rand() - 0.5) * 46, pull + (rand() - 0.5) * 0.7];
      const lift = 0.25 + rand() * 0.75;
      const length = 40 + rand() * 110;
      for (let step = 0; step < length; step++) {
        const dot = (Math.floor(y) & (SIZE - 1)) * SIZE + (Math.floor(x) & (SIZE - 1));
        const strength = lift * Math.sin((step / length) * Math.PI);
        high[dot] += strength * 0.026;
        pale[dot] += strength * 0.6;
        angle += curl + (rand() - 0.5) * 0.12;
        x += Math.cos(angle);
        y += Math.sin(angle);
      }
    }
  }
  return { high, pale };
}

function texture(data: Uint8Array, colorSpace: THREE.ColorSpace): THREE.DataTexture {
  const made = new THREE.DataTexture(data, SIZE, SIZE);
  made.colorSpace = colorSpace;
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.magFilter = THREE.LinearFilter;
  made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  // Snow is nearly always seen at a slant, where it would blur without this.
  made.anisotropy = 8;
  made.needsUpdate = true;
  return made;
}

function cottonTextures(): { map: THREE.DataTexture; normalMap: THREE.DataTexture } {
  const { high, pale } = pulledCotton();
  const shade = new Uint8Array(SIZE * SIZE * 4);
  const slope = new Uint8Array(SIZE * SIZE * 4);
  const at = (x: number, y: number) => high[(y & (SIZE - 1)) * SIZE + (x & (SIZE - 1))];
  const STEEP = 9;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const [dx, dy] = [(at(x - 1, y) - at(x + 1, y)) * STEEP, (at(x, y - 1) - at(x, y + 1)) * STEEP];
      const length = Math.hypot(dx, dy, 1);
      slope[i] = (dx / length) * 127 + 128;
      slope[i + 1] = (dy / length) * 127 + 128;
      slope[i + 2] = 127 / length + 128;
      const tone = THREE.MathUtils.clamp(222 + pale[y * SIZE + x] * 48, 150, 255);
      shade[i] = shade[i + 1] = shade[i + 2] = tone;
      shade[i + 3] = slope[i + 3] = 255;
    }
  }
  return { map: texture(shade, THREE.SRGBColorSpace), normalMap: texture(slope, THREE.NoColorSpace) };
}

const cotton = cottonTextures();

/** Snow: torn cotton. The shape's own colours make it lighter or darker. */
export function cottonSnow(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: palette.farSnow, ...cotton, roughness: 1, metalness: 0, vertexColors: true });
}

/** Lays cotton over a shape from above, so neighbouring pieces share one sheet of it. */
export function layCotton(shape: THREE.BufferGeometry): void {
  const points = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < points.count; i++) uv.setXY(i, points.getX(i) / PATCH, -points.getZ(i) / PATCH);
}

/** Lays cotton along a bent shape: `spots` says how far along and across each point is. */
export function layCottonAlong(shape: THREE.BufferGeometry, spots: Float32Array, start: number): void {
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, spots[i * 2] / PATCH + start * 0.37, -spots[i * 2 + 1] / PATCH + start * 0.61);
}

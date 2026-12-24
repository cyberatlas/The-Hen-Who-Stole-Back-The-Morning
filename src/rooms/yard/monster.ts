import * as THREE from 'three/webgpu';
import { felt } from '../../puppet/craft';
import { palette } from '../../light/palette';
import { card } from '../craft';

/**
 * The monster: a rake standing on its handle, with work gloves on the ends of its head and
 * a feed sack hung below. One set of outlines makes both the thing and its shadow, so the
 * shadow is never anything but the truth.
 */
type Outline = [x: number, y: number][];

const mirrored = (points: Outline): Outline => points.map(([x, y]): [number, number] => [-x, y]).reverse();

const handle: Outline = [[-0.022, -0.1], [0.022, -0.1], [0.02, 1.02], [-0.02, 1.02]];
const bar: Outline = [[-0.47, 1], [0.47, 1.01], [0.47, 1.055], [-0.47, 1.05]];
const tines: Outline[] = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((x) => [[x - 0.016, 1.04], [x + 0.016, 1.04], [x * 1.12 + 0.005, 1.21 - Math.abs(x) * 0.12], [x * 1.12 - 0.005, 1.21 - Math.abs(x) * 0.12]]);
const sack: Outline = [
  [-0.27, 1.03], [0.28, 1.03], [0.33, 0.8], [0.37, 0.52], [0.33, 0.27], [0.25, 0.35], [0.19, 0.22], [0.09, 0.33],
  [0.01, 0.2], [-0.08, 0.31], [-0.17, 0.21], [-0.24, 0.34], [-0.34, 0.26], [-0.36, 0.55], [-0.32, 0.82],
];
/** Where something has been nibbling. */
const eye: Outline = [[0.06, 0.8], [0.1, 0.76], [0.16, 0.77], [0.215, 0.82], [0.22, 0.88], [0.16, 0.87], [0.1, 0.845]];
const mouth: Outline = [[-0.17, 0.6], [-0.11, 0.62], [-0.06, 0.58], [0, 0.62], [0.06, 0.58], [0.11, 0.62], [0.18, 0.61], [0.13, 0.52], [0.08, 0.55], [0.03, 0.49], [-0.03, 0.54], [-0.08, 0.49], [-0.13, 0.54]];
const holes = [eye, mirrored(eye), mouth];
/** Fingers up, the thumb towards the middle. */
const glove: Outline = [
  [0.42, 0.93], [0.55, 0.92], [0.575, 1.08], [0.65, 1.2], [0.625, 1.225], [0.57, 1.16], [0.61, 1.3], [0.575, 1.315], [0.525, 1.18],
  [0.525, 1.345], [0.485, 1.345], [0.475, 1.18], [0.435, 1.3], [0.4, 1.285], [0.425, 1.13], [0.36, 1.17], [0.34, 1.14], [0.41, 1.05],
];
const gloves = [glove, mirrored(glove)];

function cut(outlines: Outline[], depth: number, material: THREE.Material, z: number, gaps: Outline[] = []): THREE.Mesh {
  const toPath = (points: Outline) => points.map(([x, y]) => new THREE.Vector2(x, y));
  const shapes = outlines.map((points) => new THREE.Shape(toPath(points)));
  for (const gap of gaps) shapes[0].holes.push(new THREE.Path(toPath(gap)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 }), material);
  mesh.position.z = z;
  return mesh;
}

/** The thing itself, standing at its own origin and facing +z. */
export function buildMonster(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    cut([handle, bar], 0.035, card(palette.balsa), -0.02),
    cut(tines, 0.012, card(palette.pin), -0.01),
    cut([sack], 0.012, card(palette.straw), 0.024, holes),
    cut(gloves, 0.05, felt(palette.barnRed), -0.028),
  );
  return group;
}

function contains(points: Outline, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [[ax, ay], [bx, by]] = [points[i], points[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** The part of the rake's own plane that the shadow's picture covers. */
export const picture = { width: 1.6, height: 1.6, bottom: -0.08 };

/** White where light gets past the monster and black where it doesn't, so it can be laid over a glow. */
export function monsterShadow(): THREE.DataTexture {
  const size = 144;
  const parts = [handle, bar, ...tines, ...gloves];
  const dark = (x: number, y: number) => (contains(sack, x, y) && !holes.some((hole) => contains(hole, x, y))) || parts.some((part) => contains(part, x, y));
  const cover = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const x = ((column + dx) / size - 0.5) * picture.width;
        const y = ((row + dy) / size) * picture.height + picture.bottom;
        if (dark(x, y)) cover[row * size + column] += 0.25;
      }
    }
  }
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let row = 1; row < size - 1; row++) {
    for (let column = 1; column < size - 1; column++) {
      // A flame is not a point, so the edge is a little soft.
      let sum = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) sum += cover[(row + i) * size + column + j];
      const at = (row * size + column) * 4;
      data.fill(Math.round(255 * (1 - sum / 9)), at, at + 3);
    }
  }
  // Below the picture the handle goes on into the snow, but outside it there must be nothing.
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.matrixAutoUpdate = false;
  texture.needsUpdate = true;
  return texture;
}

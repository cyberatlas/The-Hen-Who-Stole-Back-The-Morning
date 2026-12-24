import * as THREE from 'three/webgpu';
import { layCottonAlong } from './cotton';

/** Snow lying on something, seen from the side: the line it lies on, from left to right. */
export type Line = [x: number, y: number][];

export interface Blanket {
  /** How far it reaches along z, centred on 0. */
  depth: number;
  thick: number;
  /** How far in from the edge it has reached its full height. */
  round?: number;
  /** How far apart its corners are. Small things near by need small ones. */
  fine?: number;
  /** Lumps are different for each number. */
  seed?: number;
}

/** Soft lumps about one unit wide, from -1 to 1. */
function lumps(x: number, y: number, seed: number): number {
  const knot = (i: number, j: number) => {
    const wild = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return (wild - Math.floor(wild)) * 2 - 1;
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [THREE.MathUtils.smoothstep(x - i, 0, 1), THREE.MathUtils.smoothstep(y - j, 0, 1)];
  const { lerp } = THREE.MathUtils;
  return lerp(lerp(knot(i, j), knot(i + 1, j), u), lerp(knot(i, j + 1), knot(i + 1, j + 1), u), v);
}

/** Turns a line of corners into evenly spaced spots on a line with the corners rounded off. */
function follow(line: Line, softness: number): { long: number; at(along: number): { x: number; y: number; upX: number; upY: number } } {
  const ends = [0];
  for (let i = 1; i < line.length; i++) ends.push(ends[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const long = ends[ends.length - 1];
  const sharp = (along: number): [number, number] => {
    let i = 1;
    while (i < line.length - 1 && ends[i] < along) i++;
    const share = (along - ends[i - 1]) / (ends[i] - ends[i - 1]);
    return [THREE.MathUtils.lerp(line[i - 1][0], line[i][0], share), THREE.MathUtils.lerp(line[i - 1][1], line[i][1], share)];
  };
  const soft = (along: number): [number, number] => {
    let [x, y] = [0, 0];
    for (let i = -3; i <= 3; i++) {
      const spot = sharp(along + (i / 3) * softness);
      x += spot[0] / 7;
      y += spot[1] / 7;
    }
    return [x, y];
  };
  return {
    long,
    at(along) {
      const [x, y] = soft(along);
      const [before, after] = [soft(along - 0.02), soft(along + 0.02)];
      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const length = Math.hypot(dx, dy);
      return { x, y, upX: -dy / length, upY: dx / length };
    },
  };
}

/** A thick, lumpy blanket of snow with a rounded lip that hangs a little over the edge. */
export function blanket(line: Line, { depth, thick, round = thick * 1.6, fine = 0.09, seed = 1 }: Blanket): THREE.BufferGeometry {
  const path = follow(line, thick * 0.6);
  // Close lines at the edges, where it curves over, and even ones between.
  const lines = (long: number): number[] => {
    const rim = Math.min(round, long / 2);
    const edge = [0, 0.04, 0.12, 0.24, 0.4, 0.62].map((share) => share * rim);
    const middle = Math.max(1, Math.round((long - rim * 2) / fine));
    const inside = Array.from({ length: middle + 1 }, (_, i) => rim + ((long - rim * 2) * i) / middle);
    return [...edge, ...inside, ...edge.map((e) => long - e).reverse()];
  };
  const [along, across] = [lines(path.long), lines(depth)];
  const shape = new THREE.PlaneGeometry(1, 1, along.length - 1, across.length - 1);
  const points = shape.getAttribute('position');
  const spots = new Float32Array(points.count * 2);
  const size = Math.max(0.16, thick * 2.2);

  for (let i = 0; i < points.count; i++) {
    const [s, z] = [along[i % along.length], across[Math.floor(i / along.length)]];
    /** How far this is into the curved rim, along and across. Corners are pulled in, so they are round. */
    const into = (at: number, long: number) => {
      const rim = Math.min(round, long / 2);
      return at < rim ? (at - rim) / rim : at > long - rim ? (at - long + rim) / rim : 0;
    };
    const [a, b] = [into(s, path.long), into(z, depth)];
    const out = Math.hypot(a, b);
    const pull = out > 1 ? 1 / out - 1 : 0;
    const edge = Math.min(1, out);
    const [rimS, rimZ] = [Math.min(round, path.long / 2), Math.min(round, depth / 2)];
    const lump = lumps(s / size, z / size, seed) * 0.6 + lumps((s / size) * 2.3, (z / size) * 2.3, seed + 9) * 0.25;
    // Up over the lip and level on top, like the crust of a loaf.
    const angle = THREE.MathUtils.lerp(Math.PI / 2, -0.55 - lump * 0.45, edge ** 2);
    const high = thick * Math.sin(angle) * (1 + lump * 0.55);
    const over = edge > 0 ? (thick * 0.45 * (1 + lump * 0.7) * Math.max(0, Math.cos(angle)) * edge) / Math.max(out, 1e-6) : 0;
    const spotS = THREE.MathUtils.clamp(s + a * pull * rimS, 0, path.long);
    const { x, y, upX, upY } = path.at(spotS);
    points.setXYZ(i, x + upX * high + upY * a * over, y + upY * high - upX * a * over, z - depth / 2 + b * pull * rimZ + b * over);
    spots.set([s, z], i * 2);
  }
  // Rows run towards the viewer, so the top faces up.
  shape.computeVertexNormals();
  layCottonAlong(shape, spots, seed);
  return shape;
}

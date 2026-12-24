import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { box, card, random, uneven } from '../craft';
import { blanket, type Blanket, type Line } from './blanket';
import { contactShadows } from './contact';
import { cottonSnow, layCotton } from './cotton';
import { snowHeight } from './ground';
import { farm, type FarPlace } from './layout';

/** How high up the grain elevator somebody is still awake. */
const ELEVATOR_WINDOW = 7.95;
/** Collects pieces of card by colour and glues each colour into one mesh, to spare the iPad. */
class Pile {
  private readonly parts = new Map<number, THREE.BufferGeometry[]>();
  private readonly snow: THREE.BufferGeometry[] = [];

  add(color: number, shape: THREE.BufferGeometry, place: THREE.Matrix4): void {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    flat.applyMatrix4(place);
    this.parts.set(color, [...(this.parts.get(color) ?? []), flat]);
  }

  /** A set of tools for gluing pieces onto one thing, measured from its foot. Big things sit a little down in the snow. */
  at([x, z]: FarPlace, turn = 0, sunk = 0) {
    const foot = new THREE.Matrix4().makeRotationY(turn).setPosition(x, snowHeight(x, z) - sunk, z);
    const glue = (color: number, shape: THREE.BufferGeometry, [px, py, pz]: number[], [rx, ry, rz]: number[] = [0, 0, 0]) => {
      const piece = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(px, py, pz);
      this.add(color, shape, piece.premultiply(foot));
    };
    return {
      /** Snow lying along a line seen from the side, and centred on z. Turned a quarter, the line runs towards the viewer. */
      snow: (line: Line, blanketed: Blanket, z = 0, quarter = false) => {
        const piece = quarter ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : new THREE.Matrix4().setPosition(0, 0, z);
        this.snow.push(blanket(line, blanketed).applyMatrix4(piece.premultiply(foot)));
      },
      box: (color: number, [w, h, d]: number[], at: number[], turned?: number[]) => glue(color, cardBox(w, h, d), at, turned),
      rod: (color: number, length: number, radius: number, at: number[], turned?: number[], sides = 7) =>
        glue(color, new THREE.CylinderGeometry(radius * (sides > 7 ? 0.96 : 0.8), radius, length, sides), at, turned),
      /** Thick card with rounded edges, `depth` wide in all and centred on z. */
      bend: (color: number, outline: THREE.Shape, depth: number, round: number, z = 0) =>
        glue(color, new THREE.ExtrudeGeometry(outline, { depth: depth - round * 2 + 0.001, bevelThickness: round, bevelSize: round, bevelSegments: 3, curveSegments: 14 }), [0, 0, z - depth / 2 + round]),
      cut: (color: number, points: [number, number][], depth: number, at: number[], turned?: number[]) =>
        glue(color, new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }), at, turned),
    };
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [color, shapes] of this.parts) group.add(new THREE.Mesh(mergeGeometries(shapes), card(color)));
    const lying = mergeGeometries(this.snow);
    // As pale as the snow on the ground.
    lying.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lying.getAttribute('position').count * 3).fill(1.4), 3));
    group.add(new THREE.Mesh(lying, cottonSnow()));
    return group;
  }
}

/** A box whose paper grain keeps its size, however big the box is. */
function cardBox(w: number, h: number, d: number): THREE.BufferGeometry {
  const shape = new THREE.BoxGeometry(w, h, d);
  const uv = shape.getAttribute('uv');
  // Four corners to a side: right, left, top, bottom, front, back.
  const sides = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [across, up] = sides[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * Math.max(1, across / 1.5), uv.getY(i) * Math.max(1, up / 1.5));
  }
  return shape;
}

type Glue = ReturnType<Pile['at']>;

function fence(pile: Pile, rand: () => number): void {
  const { runs, gate, height } = farm.fence;
  const post = (at: FarPlace, turn: number) => {
    const foot = pile.at(at, turn + (rand() - 0.5) * 0.3);
    const tall = height + rand() * 0.15;
    foot.box(palette.farWood, [0.13, tall, 0.13], [0, height / 2, 0], [0, 0, (rand() - 0.5) * 0.1]);
    const top = (height + tall) / 2;
    foot.snow([[-0.08, top], [0.08, top]], { depth: 0.16, thick: 0.085, round: 0.08, seed: at[0] + at[1] });
  };
  for (const [from, to] of runs) {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const gaps = Math.round(Math.hypot(dx, dz) / farm.fence.gap);
    const gap = Math.hypot(dx, dz) / gaps;
    const turn = -Math.atan2(dz, dx);
    for (let i = 0; i <= gaps; i++) {
      const at: FarPlace = [from[0] + (dx * i) / gaps, from[1] + (dz * i) / gaps];
      post(at, turn);
      if (i === gaps) continue;
      for (const y of [0.38, 0.8]) pile.at(at, turn).box(palette.farWood, [gap + 0.1, 0.09, 0.05], [gap / 2, y, 0.08], [0, 0, (rand() - 0.5) * 0.07]);
    }
  }
  const wide = gate.to[0] - gate.from[0];
  const leaf = pile.at([(gate.from[0] + gate.to[0]) / 2, gate.from[1]]);
  for (const y of [0.3, 0.6, 0.9]) leaf.box(palette.farWood, [wide - 0.16, 0.09, 0.05], [0, y, 0]);
  leaf.box(palette.farWood, [wide - 0.1, 0.08, 0.04], [0, 0.6, 0.05], [0, 0, 0.29]);
}

function woodpile({ rod, snow }: Glue, rand: () => number): void {
  const [radius, rows] = [0.17, 4];
  const logs: { x: number; y: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < 7 - row; i++) {
      const color = rand() < 0.5 ? palette.farBark : palette.farWood;
      const [x, y] = [(i - (6 - row) / 2) * 0.33, 0.16 + row * 0.28];
      logs.push({ x, y });
      rod(color, 1.0 + rand() * 0.15, radius, [x, y, (rand() - 0.5) * 0.12], [Math.PI / 2, 0, 0], 12);
    }
  }
  /** The top of the pile at x, log by log. */
  const top = (x: number) => Math.max(...logs.map((log) => (Math.abs(x - log.x) < radius ? log.y + Math.sqrt(radius ** 2 - (x - log.x) ** 2) : 0)));
  // It lies over the top logs and sags onto the shoulders of the next ones.
  const over = Array.from({ length: 27 }, (_, i): [number, number] => [-0.78 + i * 0.06, top(-0.78 + i * 0.06)]);
  snow(over, { depth: 1.3, thick: 0.18, round: 0.17, fine: 0.06, seed: 4 });
  // And what is left on the ends of the lower rows.
  for (const side of [-1, 1]) {
    for (const [row, seed] of [[1, 11], [0, 17]]) {
      const log = { x: side * ((6 - row) / 2) * 0.33, y: 0.16 + row * 0.28 };
      const lying = [0, 0.3, 0.6, 0.9].map((lean): [number, number] => [log.x + side * Math.sin(lean) * radius, log.y + Math.cos(lean) * radius]);
      snow(side > 0 ? lying : lying.reverse(), { depth: 0.94, thick: 0.07, round: 0.08, fine: 0.05, seed: seed + side });
    }
  }
}

/** A round-shouldered old pickup, side on, nose to the left. Card bent over ribs, so no edge is quite sharp. */
function truck({ box: piece, rod, cut, bend, snow }: Glue): void {
  const paint = palette.truckTeal;
  const nose = new THREE.Shape().moveTo(-2.05, 0.5).lineTo(-2.12, 0.92).quadraticCurveTo(-2.12, 1.24, -1.72, 1.29).quadraticCurveTo(-1.1, 1.36, -0.6, 1.36).lineTo(-0.6, 0.5);
  bend(paint, nose, 0.86, 0.11);
  const cab = new THREE.Shape().moveTo(-0.72, 0.5).lineTo(-0.72, 1.3).quadraticCurveTo(-0.62, 2.02, -0.16, 2.06).lineTo(0.3, 2.06).quadraticCurveTo(0.68, 2.03, 0.68, 1.66).lineTo(0.68, 0.5);
  bend(paint, cab, 1.24, 0.09);
  const pane = new THREE.Shape().moveTo(-0.48, 1.34).quadraticCurveTo(-0.42, 1.86, -0.14, 1.88).lineTo(0.28, 1.88).quadraticCurveTo(0.48, 1.86, 0.48, 1.64).lineTo(0.48, 1.34);
  bend(palette.darkWindow, pane, 1.44, 0.012);
  // The windscreen, in two halves.
  for (const z of [-0.29, 0.29]) piece(palette.darkWindow, [0.03, 0.46, 0.46], [-0.77, 1.62, z], [0, 0, -0.24]);
  // The door's edges and handle.
  for (const x of [-0.55, 0.55]) piece(palette.farRoof, [0.022, 0.72, 0.01], [x, 0.92, 0.715]);
  rod(palette.pin, 0.17, 0.022, [0.38, 1.16, 0.735], [0, 0, Math.PI / 2]);

  // Slatted sides on the bed.
  piece(palette.farWood, [1.62, 0.1, 1.4], [1.53, 0.6, 0]);
  for (const z of [-0.7, 0.7]) {
    for (const y of [0.76, 0.96, 1.16]) piece(palette.farWood, [1.6, 0.15, 0.05], [1.53, y, z]);
    for (const x of [0.82, 1.52, 2.24]) piece(palette.farRoof, [0.08, 0.66, 0.06], [x, 0.94, z * 1.05]);
  }
  for (const y of [0.76, 0.96, 1.16]) piece(palette.farWood, [0.05, 0.15, 1.4], [2.3, y, 0]);

  for (const side of [-1, 1]) {
    for (const x of [-1.42, 1.5]) {
      const arch = new THREE.Shape().absarc(x, 0.42, 0.66, -0.15, Math.PI + 0.15, false).absarc(x, 0.42, 0.5, Math.PI + 0.15, -0.15, true);
      bend(paint, arch, 0.3, 0.05, side * 0.68);
      rod(palette.shade, 0.24, 0.45, [x, 0.4, side * 0.7], [Math.PI / 2, 0, 0], 28);
      rod(palette.pin, 0.26, 0.2, [x, 0.4, side * 0.71], [Math.PI / 2, 0, 0], 20);
      rod(palette.farRoof, 0.28, 0.07, [x, 0.4, side * 0.72], [Math.PI / 2, 0, 0], 14);
    }
    piece(paint, [1.7, 0.07, 0.26], [0.03, 0.42, side * 0.7]);
    // Headlights like round eyes, both out.
    rod(paint, 0.3, 0.16, [-1.96, 1.05, side * 0.6], [0, 0, Math.PI / 2], 20);
    rod(palette.paperMoon, 0.04, 0.13, [-2.12, 1.05, side * 0.6], [0, 0, Math.PI / 2], 20);
  }
  // A grille with a mouthful of slats, and a bumper.
  piece(palette.darkWindow, [0.04, 0.5, 0.62], [-2.22, 0.88, 0]);
  for (let i = 0; i < 6; i++) piece(palette.pin, [0.05, 0.5, 0.035], [-2.25, 0.88, (i - 2.5) * 0.11]);
  rod(palette.pin, 1.65, 0.075, [-2.32, 0.5, 0], [Math.PI / 2, 0, 0], 12);

  // Snow has settled in soft heaps: on the roof, the hood and what is left in the bed.
  snow([[-0.44, 2.05], [-0.16, 2.14], [0.3, 2.14], [0.6, 2.03]], { depth: 1.25, thick: 0.15, round: 0.2, seed: 21 });
  snow([[-1.95, 1.31], [-1.7, 1.38], [-1.1, 1.45], [-0.8, 1.46]], { depth: 0.86, thick: 0.13, round: 0.18, seed: 22 });
  snow([[0.86, 0.86], [1.15, 1.08], [1.6, 1.2], [2, 1.12], [2.24, 0.9]], { depth: 1.34, thick: 0.18, round: 0.24, seed: 23 });
  cut(palette.farWood, [[1.2, 1.2], [1.28, 1.18], [1.7, 1.85], [1.62, 1.9]], 0.06, [0, 0, 0.2]);
}

function house({ box: piece, cut, rod, snow }: Glue): void {
  const { wide, deep, porch } = farm.house;
  const tall = 2.9;
  cut(palette.farWall, [[-wide / 2, 0], [wide / 2, 0], [wide / 2, tall], [0, tall + 2.2], [-wide / 2, tall]], deep, [0, 0, -deep]);
  for (const side of [-1, 1]) {
    const slope = Math.atan2(2.2, wide / 2);
    const long = Math.hypot(2.2, wide / 2) + 0.3;
    piece(palette.farRoof, [long, 0.1, deep + 0.4], [side * (wide / 4 + 0.07), tall + 1.07, -deep / 2], [0, 0, -side * slope]);
  }
  snow([[-3.06, tall - 0.16], [0, tall + 2.28], [3.06, tall - 0.16]], { depth: deep + 0.55, thick: 0.24, round: 0.3, fine: 0.13, seed: 31 }, -deep / 2);
  piece(palette.farWood, [0.6, 1.7, 0.6], [1.5, tall + 1.9, -deep * 0.6]);
  snow([[1.18, tall + 2.74], [1.82, tall + 2.74]], { depth: 0.64, thick: 0.2, seed: 32 }, -deep * 0.6);
  const window = (x: number, y: number) => {
    piece(palette.farRoof, [0.9, 1.05, 0.06], [x, y, 0.02]);
    piece(palette.darkWindow, [0.72, 0.87, 0.06], [x, y, 0.05]);
    piece(palette.farRoof, [0.05, 0.87, 0.06], [x, y, 0.07]);
    piece(palette.farRoof, [0.72, 0.05, 0.06], [x, y, 0.07]);
  };
  window(0, tall + 0.75);
  window(-1.75, 1.45);
  window(1.75, 1.45);
  piece(palette.darkWindow, [0.85, 1.7, 0.06], [0, 1.15, 0.05]);
  // The porch, and its lamp that has gone out.
  piece(palette.farWood, [wide, porch.floor, porch.deep], [0, porch.floor / 2, porch.deep / 2]);
  const { step, postsOut } = porch;
  piece(palette.farWood, [step.width, step.height, step.out - porch.deep], [0, step.height / 2, (step.out + porch.deep) / 2]);
  piece(palette.farRoof, [wide + 0.12, 0.1, 1.68], [0, 2.4, 0.78], [0.14, 0, 0]);
  snow([[-0.05, 2.57], [1.67, 2.33]], { depth: wide + 0.36, thick: 0.19, round: 0.26, fine: 0.11, seed: 33 }, 0, true);
  for (const x of porch.posts) piece(palette.farRoof, [0.13, 2.1, 0.13], [x, 1.3, postsOut]);
  // Rails, everywhere but above the steps.
  const [left, , , right] = porch.posts;
  for (const y of [0.62, 0.92]) {
    for (const side of [-1, 1]) {
      piece(palette.farRoof, [right - porch.posts[2], 0.07, 0.05], [side * (right + porch.posts[2]) / 2, y, postsOut]);
      piece(palette.farRoof, [0.05, 0.07, postsOut], [side > 0 ? right : left, y, postsOut / 2]);
    }
  }
  rod(palette.tin, 0.3, 0.13, [0.55, 1.95, 1.4]);
}

function barn({ box: piece, cut, snow }: Glue): void {
  const deep = 7;
  const wall: [number, number][] = [[-3.2, 0], [3.2, 0], [3.2, 3.2], [2.1, 5.1], [0, 6.2], [-2.1, 5.1], [-3.2, 3.2]];
  cut(palette.farRed, wall, deep, [0, 0, -deep]);
  const roof = (from: [number, number], to: [number, number], over: number) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    piece(palette.farRoof, [Math.hypot(dx, dy) + over * 0.5, 0.12, deep + 0.4], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.08, -deep / 2], [0, 0, Math.atan2(dy, dx)]);
  };
  roof([-3.3, 3.1], [-2.1, 5.1], 0.2);
  roof([-2.1, 5.1], [0, 6.25], 0.1);
  roof([0, 6.25], [2.1, 5.1], 0.1);
  roof([2.1, 5.1], [3.3, 3.1], 0.2);
  snow([[-3.32, 3.16], [-2.13, 5.2], [0, 6.38], [2.13, 5.2], [3.32, 3.16]], { depth: deep + 0.65, thick: 0.3, round: 0.36, fine: 0.24, seed: 41 }, -deep / 2);
  // Big doors with crossed boards, and the loft.
  piece(palette.farRoof, [2.9, 2.7, 0.06], [0, 1.35, 0.03]);
  for (const x of [-0.72, 0.72]) {
    for (const lean of [-1, 1]) piece(palette.doorTrim, [2.75, 0.13, 0.05], [x, 1.35, 0.09], [0, 0, lean * 1.1]);
  }
  piece(palette.darkWindow, [1.1, 1.1, 0.06], [0, 4.2, 0.03]);
  piece(palette.farWood, [0.2, 0.2, 1.1], [0, 5.6, 0.4]);
}

function elevator({ box: piece, cut, snow }: Glue): void {
  piece(palette.farRoof, [3.4, 6.6, 3], [0, 3.3, 0]);
  cut(palette.farRoof, [[-1.7, 6.6], [1.7, 6.6], [0.85, 7.6], [-0.85, 7.6]], 3, [0, 0, -1.5]);
  piece(palette.farRoof, [1.7, 2, 1.8], [0, 8.5, 0]);
  cut(palette.farRoof, [[-1.05, 9.5], [1.05, 9.5], [0, 10.3]], 2, [0, 0, -1]);
  snow([[-1.05, 9.52], [0, 10.32], [1.05, 9.52]], { depth: 2, thick: 0.24, fine: 0.2, seed: 51 });
  snow([[-1.72, 6.66], [-0.9, 7.6]], { depth: 3.05, thick: 0.2, fine: 0.2, seed: 52 });
  snow([[0.9, 7.6], [1.72, 6.66]], { depth: 3.05, thick: 0.2, fine: 0.2, seed: 53 });
  // The drive shed at its foot, and the long chute.
  piece(palette.farWood, [2.6, 3.8, 2.4], [2.9, 0.5, 0.3]);
  piece(palette.farRoof, [2.7, 0.1, 2.5], [2.9, 2.5, 0.3], [0, 0, -0.12]);
  snow([[1.48, 2.73], [4.32, 2.39]], { depth: 2.66, thick: 0.24, fine: 0.2, seed: 54 }, 0.3);
  piece(palette.farWood, [0.28, 6.4, 0.28], [-2.5, 4.7, 0.4], [0, 0, -0.38]);
}

function scarecrow({ rod, box: piece, cut }: Glue): void {
  rod(palette.farBark, 1.9, 0.05, [0, 0.95, 0], [0, 0, 0.05]);
  rod(palette.farBark, 1.5, 0.04, [0, 1.35, 0], [0, 0, Math.PI / 2 + 0.1]);
  cut(palette.farRoof, [[-0.62, 1.42], [0.62, 1.3], [0.6, 1.08], [0.24, 1.12], [0.3, 0.55], [-0.28, 0.5], [-0.22, 1.12], [-0.62, 1.18]], 0.05, [0, 0, 0.05]);
  piece(palette.straw, [0.3, 0.32, 0.12], [-0.04, 1.68, 0.05], [0, 0, 0.12]);
  piece(palette.shade, [0.62, 0.06, 0.3], [-0.06, 1.85, 0.05], [0, 0, 0.12]);
  piece(palette.shade, [0.3, 0.24, 0.2], [-0.08, 1.98, 0.05], [0, 0, 0.12]);
}

/** Rolled paper: each branch splits into thinner ones. */
function tree(pile: Pile, at: FarPlace, height: number, rand: () => number): void {
  const [x, z] = at;
  const grow = (from: THREE.Vector3, way: THREE.Vector3, length: number, radius: number, splits: number) => {
    const to = from.clone().addScaledVector(way, length);
    const place = new THREE.Matrix4().compose(
      from.clone().lerp(to, 0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way),
      new THREE.Vector3(1, 1, 1),
    );
    pile.add(palette.farBark, new THREE.CylinderGeometry(radius * 0.65, radius, length, 6), place);
    if (splits === 0) return;
    const count = splits > 2 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const lean = new THREE.Vector3((i - (count - 1) / 2) * 1.1 + (rand() - 0.5) * 0.5, 0.35 + rand() * 0.3, (rand() - 0.5) * 0.8);
      grow(to, way.clone().multiplyScalar(0.75).add(lean).normalize(), length * (0.62 + rand() * 0.16), radius * 0.62, splits - 1);
    }
  };
  grow(new THREE.Vector3(x, snowHeight(x, z) - 0.1, z), new THREE.Vector3(0.08, 1, 0).normalize(), height * 0.36, height * 0.04, 4);
}

/** Cut corn, in rows that run away from the coop. */
function stubble(rand: () => number): THREE.InstancedMesh {
  const { x: [left, right], z: [far, near], rows, each } = farm.stubble;
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 5), card(palette.straw), rows * each);
  const stalk = new THREE.Object3D();
  for (let i = 0; i < rows * each; i++) {
    const row = i % rows;
    const x = THREE.MathUtils.lerp(left, right, row / (rows - 1)) + (rand() - 0.5) * 0.14;
    const z = THREE.MathUtils.lerp(near, far, Math.floor(i / rows) / each) + (rand() - 0.5) * 0.2;
    stalk.position.set(x, snowHeight(x, z) + 0.12, z);
    stalk.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
    stalk.scale.setScalar(0.7 + rand() * 0.6);
    stalk.updateMatrix();
    mesh.setMatrixAt(i, stalk.matrix);
  }
  return mesh;
}

/** Evenly spaced lines from one place to another, without the last. */
const spread = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / count);

/** One sheet of cotton snow, out to the hill. */
function snowfield(): THREE.Mesh {
  const { width } = farm.sky;
  // Fine squares in the yard, where she walks, and wide ones beyond it.
  const across = [...spread(-width / 2, -12, 24), ...spread(-12, 12, 110), ...spread(12, width / 2, 24), width / 2];
  const away = [...spread(-76, -20, 40), ...spread(-20, 0, 90), 0];
  const shape = new THREE.PlaneGeometry(1, 1, across.length - 1, away.length - 1);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [across[i % across.length], away[Math.floor(i / across.length)]];
    points.setXYZ(i, x, snowHeight(x, z), z);
  }
  layCotton(shape);
  shape.computeVertexNormals();
  // Darker beside the coop, where it meets the snow round the other sides.
  const shade = new Float32Array(points.count * 3);
  for (let i = 0; i < points.count; i++) shade.fill(THREE.MathUtils.lerp(0.53, 1.5, THREE.MathUtils.smoothstep(-points.getZ(i), 2, 14)), i * 3, i * 3 + 3);
  shape.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  // No shadows, like the snow round the other sides: at this slant their edges come out ragged.
  return new THREE.Mesh(shape, cottonSnow());
}

/** Sugar on the cotton. */
function sparkle(rand: () => number): THREE.InstancedMesh {
  const count = 260;
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.009, 5), new THREE.MeshBasicMaterial({ color: palette.farSnow }), count);
  const grain = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const z = -1.5 - rand() ** 1.5 * 20;
    const x = (rand() - 0.5) * (6 - z * 1.3);
    grain.position.set(x, snowHeight(x, z) + 0.015, z);
    // Tilted towards the door, or they would be too thin to see.
    grain.rotation.x = -0.6;
    grain.scale.setScalar((0.6 + rand() * 0.9) * (1 - z * 0.06));
    grain.updateMatrix();
    mesh.setMatrixAt(i, grain.matrix);
  }
  return mesh;
}

/** Heaps of torn cotton: beside the step, along the coop, at the gate and behind the truck. */
function drifts(rand: () => number): THREE.Group {
  const heaps: { shape: THREE.BufferGeometry; shade: number }[] = [];
  const heap = (x: number, z: number, w: number, h: number, d: number, shade = 0.7) => {
    const shape = new THREE.SphereGeometry(1, 32, 20);
    const points = shape.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const [px, py, pz] = [points.getX(i), points.getY(i), points.getZ(i)];
      const lump = 1 + 0.09 * Math.sin(px * 5 + x * 3) * Math.cos(pz * 6 + z) + 0.05 * Math.sin(py * 9 + px * 7);
      points.setXYZ(i, px * lump, py * lump, pz * lump);
    }
    shape.scale(w, h, d).translate(x, snowHeight(x, z) - 0.02, z);
    shape.computeVertexNormals();
    heaps.push({ shape, shade });
  };
  const { step, banks, fence, truckDrift } = farm;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) heap(side * (step.width / 2 + 0.3 + rand() * 0.2), -0.35 - i * 0.55, 0.42 + rand() * 0.15, 0.2 + rand() * 0.14, 0.45);
  }
  // Their fronts lie along the banks, which are what stops her.
  for (const corners of [banks.left, banks.right]) {
    corners.slice(1).forEach((to, corner) => {
      const from = corners[corner];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // At a right angle to the front, towards the coop.
      const [backX, backZ] = [(to[1] - from[1]) / long * Math.sign(to[0]), Math.abs(to[0] - from[0]) / long];
      const count = Math.round(long / 0.8);
      for (let i = 0; i < count; i++) {
        const along = (i + 0.6) / count;
        const [w, d] = [0.62 + rand() * 0.2, 0.5 + rand() * 0.12];
        const x = THREE.MathUtils.lerp(from[0], to[0], along) - backX * d;
        heap(x, THREE.MathUtils.lerp(from[1], to[1], along) + backZ * d, w, 0.34 + rand() * 0.2, d);
      }
    });
  }
  // The gate is snowed in.
  const [gateLeft, gateZ] = fence.gate.from;
  for (let i = 0; i < 4; i++) heap(gateLeft + 0.1 + i * 0.63, gateZ - 0.12 + rand() * 0.1, 0.55, 0.32 + rand() * 0.16, 0.34, 1);
  // And so is the back of the truck.
  const { x: [left, right], z: [, front] } = truckDrift;
  for (let i = 0; i < 7; i++) heap(left + 0.7 + (i / 6) * (right - left - 0.9), front - 0.75 - rand() * 0.2, 1.05, 0.62 + rand() * 0.3, 0.8, 1);

  const colors = heaps.map(({ shape, shade }) => {
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3).fill(shade), 3));
    return shape;
  });
  const cotton = card(palette.farSnow);
  cotton.vertexColors = true;
  const mesh = new THREE.Mesh(mergeGeometries(colors), cotton);
  mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}

/** Lamplight that falls out of the open door, so she can see from the yard where home is. */
function doorlight(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const [near, far, reach, columns, rows] = [0.5, 1.7, 7.5, 10, 16];
  const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 4);
  const amber = new THREE.Color(palette.haze);
  for (let i = 0; i < points.count; i++) {
    const [across, along] = [points.getX(i) * 2, 0.5 - points.getY(i)];
    const x = across * THREE.MathUtils.lerp(near, far, along);
    const z = -farm.step.depth - along * reach;
    points.setXYZ(i, x, snowHeight(x, z) + 0.02, z);
    const strength = (1 - along) ** 1.5 * (1 - THREE.MathUtils.smoothstep(Math.abs(across), 0.35, 1));
    colors.set([amber.r, amber.g, amber.b, strength], i * 4);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  const light = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  return new THREE.Mesh(shape, light);
}

function step(rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const { width, depth } = farm.step;
  const planks = 6;
  for (let i = 0; i < planks; i++) {
    const plank = box(width + rand() * 0.06, 0.1, depth / planks - 0.03, uneven(palette.balsa, rand));
    plank.position.set(0, 0.018, -0.12 - (depth / planks) * (i + 0.5));
    plank.rotation.y = (rand() - 0.5) * 0.02;
    group.add(plank);
  }
  return group;
}

/** The backdrop: painted card, with paper stars and a paper moon hung in front of it. */
function sky(rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const { distance, width, height } = farm.sky;
  const shape = new THREE.PlaneGeometry(width, height, 1, 24);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 3);
  const [low, high, color] = [new THREE.Color(palette.nightLow), new THREE.Color(palette.nightHigh), new THREE.Color()];
  for (let i = 0; i < points.count; i++) {
    const up = THREE.MathUtils.clamp((points.getY(i) + height / 2 - 8) / 32, 0, 1);
    color.lerpColors(low, high, up ** 0.65).toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const backdrop = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  backdrop.position.set(0, height / 2 - 8, -distance);
  group.add(backdrop);

  const paper = new THREE.MeshBasicMaterial({ color: palette.paperMoon, fog: false });
  const outline = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const [angle, reach] = [(i / 10) * Math.PI * 2, i % 2 ? 0.42 : 1];
    return new THREE.Vector2(Math.sin(angle) * reach, Math.cos(angle) * reach);
  }));
  const stars = new THREE.InstancedMesh(new THREE.ShapeGeometry(outline), paper, farm.stars);
  const star = new THREE.Object3D();
  const [moonX, moonY] = farm.moon.at;
  for (let i = 0; i < farm.stars; i++) {
    let [x, y] = [0, 0];
    // None so low that the hill cuts it off.
    do [x, y] = [(rand() - 0.5) * 110, 13 + rand() * 28];
    while (Math.hypot(x - moonX, y - moonY) < farm.moon.radius + 2.5);
    star.position.set(x, y, -distance + 1);
    star.rotation.z = rand() * Math.PI;
    star.scale.setScalar(0.09 + rand() ** 3 * 0.3);
    star.updateMatrix();
    stars.setMatrixAt(i, star.matrix);
  }
  group.add(stars);

  // A crescent cut with scissors, on a thread.
  const { radius } = farm.moon;
  const crescent = new THREE.Shape();
  // Where the two circles meet, seen from the middle of each: the tips of the crescent.
  const bite = { x: 0.52, y: 0.1, radius: 0.8 };
  const gap = Math.hypot(bite.x, bite.y);
  const lean = Math.atan2(bite.y, bite.x);
  const outer = Math.acos((1 - bite.radius ** 2 + gap ** 2) / (2 * gap));
  const inner = Math.PI - Math.acos((bite.radius ** 2 - 1 + gap ** 2) / (2 * gap * bite.radius));
  crescent.absarc(0, 0, radius, lean + outer, lean - outer + Math.PI * 2, false);
  crescent.absarc(radius * bite.x, radius * bite.y, radius * bite.radius, lean - inner + Math.PI * 2, lean + inner, true);
  const moon = new THREE.Mesh(new THREE.ShapeGeometry(crescent, 26), paper);
  moon.position.set(moonX, moonY, -distance + 2);
  const thread = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 40), new THREE.MeshBasicMaterial({ color: palette.moonBlue, fog: false }));
  thread.position.set(moonX - radius * 0.35, moonY + radius * 0.92 + 20, -distance + 1.9);
  group.add(moon, thread);
  return group;
}

export interface Farm {
  /** Its origin is the middle of the doorway. */
  group: THREE.Group;
  /** Lets the coop's light out over the snow. 0 is a shut door, 1 a wide open one. */
  openDoor(amount: number): void;
}

/** Everything beyond the coop door. Nothing here casts a shadow but the step. */
export function buildFarmView(): Farm {
  const rand = random(83);
  const group = new THREE.Group();
  const pile = new Pile();
  fence(pile, rand);
  woodpile(pile.at(farm.woodpile.at, farm.woodpile.turn, 0.05), rand);
  truck(pile.at(farm.truck.at, farm.truck.turn, 0.05));
  house(pile.at(farm.house.at, farm.house.turn, farm.house.sunk));
  barn(pile.at(farm.barn.at, farm.barn.turn, 0.35));
  elevator(pile.at(farm.elevator.at, farm.elevator.turn, 0.6));
  scarecrow(pile.at(farm.scarecrow.at));
  for (const { at, height, seed } of farm.trees) tree(pile, at, height, random(seed));
  group.add(pile.build(), snowfield(), contactShadows(), stubble(rand), sparkle(rand), step(rand), drifts(rand), sky(rand));
  const spill = doorlight();
  group.add(spill);

  // One small window, far off. Somebody is still up.
  const [x, z] = farm.elevator.at;
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false }));
  lit.position.set(x, snowHeight(x, z) + ELEVATOR_WINDOW, z + 0.95);
  const haze = halo(3.2, 0.5);
  haze.position.copy(lit.position);
  haze.position.z += 0.3;
  group.add(lit, haze);
  return { group, openDoor: (amount) => (spill.material.opacity = 0.42 * amount) };
}

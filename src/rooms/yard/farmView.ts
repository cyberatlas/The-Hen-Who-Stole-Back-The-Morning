import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { box, card, random, uneven } from '../craft';
import { farm, type FarPlace } from './layout';

/** How high up the grain elevator somebody is still awake. */
const ELEVATOR_WINDOW = 7.95;
/** The snow's height beside the coop. */
const SNOW = -0.12;

/** How high the snow lies. Flat beside the coop, rising to the back, with the hill at the edge. */
export function snowHeight(x: number, z: number): number {
  const { rake, hill } = farm;
  const rise = THREE.MathUtils.smoothstep(-z, rake.from, rake.to);
  const rolls = 0.16 * Math.sin(x * 0.33 + 1) * Math.sin(z * 0.27) * THREE.MathUtils.smoothstep(-z, 7, 13);
  const [hx, hz] = hill.at;
  const mound = hill.height * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * hill.spread ** 2));
  return SNOW + rise * rake.height + rolls + mound;
}

/** Collects pieces of card by colour and glues each colour into one mesh, to spare the iPad. */
class Pile {
  private readonly parts = new Map<number, THREE.BufferGeometry[]>();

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
      box: (color: number, [w, h, d]: number[], at: number[], turned?: number[]) => glue(color, cardBox(w, h, d), at, turned),
      rod: (color: number, length: number, radius: number, at: number[], turned?: number[]) =>
        glue(color, new THREE.CylinderGeometry(radius * 0.8, radius, length, 7), at, turned),
      cut: (color: number, points: [number, number][], depth: number, at: number[], turned?: number[]) =>
        glue(color, new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }), at, turned),
    };
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [color, shapes] of this.parts) group.add(new THREE.Mesh(mergeGeometries(shapes), card(color)));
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
  const { z, from, to, gate, height } = farm.fence;
  const gap = 1.35;
  for (let x = from; x <= to; x += gap) {
    if (x > gate[0] && x < gate[1]) continue;
    const post = pile.at([x, z], (rand() - 0.5) * 0.3);
    post.box(palette.farWood, [0.13, height + rand() * 0.15, 0.13], [0, height / 2, 0], [0, 0, (rand() - 0.5) * 0.1]);
    post.box(palette.farSnow, [0.17, 0.05, 0.17], [0, height + 0.08, 0]);
    if (x + gap > to || (x + gap > gate[0] && x < gate[1])) continue;
    for (const y of [0.38, 0.8]) post.box(palette.farWood, [gap + 0.1, 0.09, 0.05], [gap / 2, y, 0.08], [0, 0, (rand() - 0.5) * 0.07]);
  }
  // The gate has been left open.
  const hinge = pile.at([gate[1] + 0.05, z], -1.15);
  for (const y of [0.3, 0.6, 0.9]) hinge.box(palette.farWood, [1.5, 0.09, 0.05], [-0.8, y, 0]);
  hinge.box(palette.farWood, [1.5, 0.08, 0.04], [-0.8, 0.6, 0.05], [0, 0, 0.4]);
}

function woodpile({ rod, box: piece }: Glue, rand: () => number): void {
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 7 - row; i++) {
      const color = rand() < 0.5 ? palette.farBark : palette.farWood;
      rod(color, 1.0 + rand() * 0.15, 0.17, [(i - (6 - row) / 2) * 0.33, 0.16 + row * 0.28, (rand() - 0.5) * 0.12], [Math.PI / 2, 0, 0]);
    }
  }
  piece(palette.farSnow, [1.5, 0.1, 0.95], [0, 1.24, 0], [0, 0, 0.03]);
}

function truck({ box: piece, rod, cut }: Glue): void {
  // Side on, nose to the left, sunk to its axles.
  cut(palette.truckTeal, [
    [-2.1, 0.45], [-2.15, 1.1], [-0.95, 1.25], [-0.62, 2.0], [0.55, 2.02], [0.62, 1.2], [2.2, 1.2], [2.2, 0.45],
  ], 1.5, [0, 0, -0.75]);
  piece(palette.darkWindow, [0.85, 0.52, 0.03], [-0.02, 1.62, 0.76]);
  piece(palette.farWood, [1.6, 0.42, 0.04], [1.4, 0.92, 0.77]);
  for (const x of [-1.35, 1.35]) {
    rod(palette.shade, 0.3, 0.46, [x, 0.36, 0.66], [Math.PI / 2, 0, 0]);
    rod(palette.pin, 0.32, 0.17, [x, 0.36, 0.67], [Math.PI / 2, 0, 0]);
  }
  rod(palette.paperMoon, 0.08, 0.15, [-2.15, 0.88, 0.5], [0, 0, Math.PI / 2]);
  piece(palette.pin, [0.1, 0.13, 1.6], [-2.2, 0.55, 0]);
  piece(palette.farSnow, [1.2, 0.1, 1.5], [-0.03, 2.05, 0], [0, 0, 0.02]);
  piece(palette.farSnow, [1.5, 0.12, 1.3], [1.4, 1.24, 0]);
  piece(palette.farSnow, [1.05, 0.09, 1.4], [-1.55, 1.21, 0], [0, 0, 0.12]);
}

function house({ box: piece, cut, rod }: Glue): void {
  const [wide, tall, deep] = [5.6, 2.9, 3.6];
  cut(palette.farWall, [[-wide / 2, 0], [wide / 2, 0], [wide / 2, tall], [0, tall + 2.2], [-wide / 2, tall]], deep, [0, 0, -deep]);
  for (const side of [-1, 1]) {
    const slope = Math.atan2(2.2, wide / 2);
    const long = Math.hypot(2.2, wide / 2) + 0.45;
    piece(palette.farSnow, [long, 0.2, deep + 0.6], [side * (wide / 4 + 0.13), tall + 1.02, -deep / 2], [0, 0, -side * slope]);
  }
  piece(palette.farWood, [0.6, 1.7, 0.6], [1.5, tall + 1.9, -deep * 0.6]);
  piece(palette.farSnow, [0.7, 0.1, 0.7], [1.5, tall + 2.8, -deep * 0.6]);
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
  piece(palette.farWood, [wide, 0.3, 1.5], [0, 0.15, 0.75]);
  piece(palette.farWood, [1.4, 0.14, 0.5], [0, 0.08, 1.7]);
  piece(palette.farSnow, [wide + 0.4, 0.16, 1.8], [0, 2.42, 0.8], [0.14, 0, 0]);
  for (const x of [-2.6, -1, 1, 2.6]) piece(palette.farRoof, [0.13, 2.1, 0.13], [x, 1.3, 1.4]);
  rod(palette.tin, 0.3, 0.13, [0.55, 1.95, 1.4]);
}

function barn({ box: piece, cut }: Glue): void {
  const deep = 7;
  const wall: [number, number][] = [[-3.2, 0], [3.2, 0], [3.2, 3.2], [2.1, 5.1], [0, 6.2], [-2.1, 5.1], [-3.2, 3.2]];
  cut(palette.farRed, wall, deep, [0, 0, -deep]);
  const roof = (from: [number, number], to: [number, number], over: number) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    piece(palette.farSnow, [Math.hypot(dx, dy) + over, 0.22, deep + 0.7], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.08, -deep / 2], [0, 0, Math.atan2(dy, dx)]);
  };
  roof([-3.3, 3.1], [-2.1, 5.1], 0.2);
  roof([-2.1, 5.1], [0, 6.25], 0.1);
  roof([0, 6.25], [2.1, 5.1], 0.1);
  roof([2.1, 5.1], [3.3, 3.1], 0.2);
  // Big doors with crossed boards, and the loft.
  piece(palette.farRoof, [2.9, 2.7, 0.06], [0, 1.35, 0.03]);
  for (const x of [-0.72, 0.72]) {
    for (const lean of [-1, 1]) piece(palette.doorTrim, [2.75, 0.13, 0.05], [x, 1.35, 0.09], [0, 0, lean * 1.1]);
  }
  piece(palette.darkWindow, [1.1, 1.1, 0.06], [0, 4.2, 0.03]);
  piece(palette.farWood, [0.2, 0.2, 1.1], [0, 5.6, 0.4]);
}

function elevator({ box: piece, cut }: Glue): void {
  piece(palette.farRoof, [3.4, 6.6, 3], [0, 3.3, 0]);
  cut(palette.farRoof, [[-1.7, 6.6], [1.7, 6.6], [0.85, 7.6], [-0.85, 7.6]], 3, [0, 0, -1.5]);
  piece(palette.farRoof, [1.7, 2, 1.8], [0, 8.5, 0]);
  cut(palette.farSnow, [[-1.05, 9.5], [1.05, 9.5], [0, 10.3]], 2, [0, 0, -1]);
  for (const side of [-1, 1]) piece(palette.farSnow, [1.35, 0.14, 3.1], [side * 1.3, 7.2, 0], [0, 0, -side * 0.87]);
  // The drive shed at its foot, and the long chute.
  piece(palette.farWood, [2.6, 2.4, 2.4], [2.9, 1.2, 0.3]);
  piece(palette.farSnow, [2.9, 0.16, 2.7], [2.9, 2.5, 0.3], [0, 0, -0.12]);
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

/** One sheet of cotton snow, out to the hill. */
function snowfield(): THREE.Mesh {
  const { width } = farm.sky;
  const shape = new THREE.PlaneGeometry(width, 76, 130, 76).rotateX(-Math.PI / 2).translate(0, 0, -38);
  const points = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < points.count; i++) {
    points.setY(i, snowHeight(points.getX(i), points.getZ(i)));
    // The paper's fibres run away from the door. Across, they would look like waves.
    uv.setXY(i, points.getZ(i) / 70, points.getX(i) / 60);
  }
  shape.computeVertexNormals();
  // Darker beside the coop, where it meets the snow round the other sides.
  const shade = new Float32Array(points.count * 3);
  for (let i = 0; i < points.count; i++) shade.fill(THREE.MathUtils.lerp(0.53, 1.5, THREE.MathUtils.smoothstep(-points.getZ(i), 2, 14)), i * 3, i * 3 + 3);
  shape.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const cotton = card(palette.farSnow);
  cotton.vertexColors = true;
  // No shadows, like the snow round the other sides: at this slant their edges come out ragged.
  return new THREE.Mesh(shape, cotton);
}

/** Sugar on the cotton. */
function sparkle(rand: () => number): THREE.InstancedMesh {
  const count = 170;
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

/** Heaps of torn cotton beside the step and across the end of it. */
function drifts(rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const cotton = card(palette.farSnow);
  cotton.color.multiplyScalar(0.7);
  const { width, depth } = farm.step;
  const heap = (x: number, z: number, w: number, h: number, d: number) => {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), cotton);
    const points = mesh.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const [px, py, pz] = [points.getX(i), points.getY(i), points.getZ(i)];
      const lump = 1 + 0.09 * Math.sin(px * 5 + x * 3) * Math.cos(pz * 6 + z) + 0.05 * Math.sin(py * 9 + px * 7);
      points.setXYZ(i, px * lump, py * lump, pz * lump);
    }
    mesh.geometry.computeVertexNormals();
    mesh.scale.set(w, h, d);
    mesh.position.set(x, SNOW - 0.02, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) heap(side * (width / 2 + 0.3 + rand() * 0.2), -0.35 - i * 0.55, 0.42 + rand() * 0.15, 0.2 + rand() * 0.14, 0.45);
  }
  heap(-0.4, -depth - 0.3, 0.75, 0.34, 0.36);
  heap(0.45, -depth - 0.38, 0.8, 0.28, 0.4);
  return group;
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

/** Everything beyond the coop door, with the middle of the doorway as its origin. Nothing here casts a shadow but the step. */
export function buildFarmView(): THREE.Group {
  const rand = random(83);
  const group = new THREE.Group();
  const pile = new Pile();
  fence(pile, rand);
  woodpile(pile.at(farm.woodpile.at, farm.woodpile.turn), rand);
  truck(pile.at(farm.truck.at, farm.truck.turn));
  house(pile.at(farm.house.at, farm.house.turn, 0.1));
  barn(pile.at(farm.barn.at, farm.barn.turn, 0.35));
  elevator(pile.at(farm.elevator.at, farm.elevator.turn, 0.6));
  scarecrow(pile.at(farm.scarecrow.at));
  for (const { at, height, seed } of farm.trees) tree(pile, at, height, random(seed));
  group.add(pile.build(), snowfield(), stubble(rand), sparkle(rand), step(rand), drifts(rand), sky(rand));

  // One small window, far off. Somebody is still up.
  const [x, z] = farm.elevator.at;
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false }));
  lit.position.set(x, snowHeight(x, z) + ELEVATOR_WINDOW, z + 0.95);
  const haze = halo(3.2, 0.5);
  haze.position.copy(lit.position);
  haze.position.z += 0.3;
  group.add(lit, haze);
  return group;
}

import * as THREE from 'three/webgpu';
import { palette } from '../../light/palette';
import { stillFelt } from '../../puppet/craft';
import { Stepper } from '../../puppet/stepper';
import { box, card, random, rod, uneven } from '../craft';
import type { CratePlace, Nest, NestBoxes, Roosts, RoundPlace } from './layout';

export const POLE_RADIUS = 0.062;

/** Three poles climbing towards the wall, on two leaning cardboard rails. */
export function buildRoosts({ position, width, poles }: Roosts): THREE.Group {
  const rand = random(31);
  const group = new THREE.Group();
  group.position.set(...position);

  const low = poles[0];
  const high = poles[poles.length - 1];
  const rise = high.height - low.height;
  const run = low.out - high.out;
  const lean = Math.atan2(run, rise);
  // The rails carry on past the lowest pole to the floor, and a little past the top.
  const foot = low.height / Math.cos(lean);
  const railLength = foot + Math.hypot(rise, run) + 0.16;
  for (const end of [-1, 1]) {
    const rail = box(0.09, railLength, 0.17, uneven(palette.cardboard, rand));
    const middle = railLength / 2 - foot;
    rail.position.set(
      end * (width / 2 - 0.22),
      low.height + Math.cos(lean) * middle,
      low.out - Math.sin(lean) * middle,
    );
    rail.rotation.x = -lean;
    group.add(rail);
  }

  for (const { height, out } of poles) {
    const pole = rod(width + (rand() - 0.5) * 0.16, POLE_RADIUS, uneven(palette.bark, rand));
    pole.position.set((rand() - 0.5) * 0.06, height + 0.08, out + 0.06);
    pole.rotation.set(0, (rand() - 0.5) * 0.03, Math.PI / 2 + (rand() - 0.5) * 0.03);
    group.add(pole);
  }
  return group;
}

/** A row of open boxes under one sloping lid, each with straw and a front lip. */
export function buildNestBoxes({ position, count, hers, width, height, depth }: NestBoxes): THREE.Group {
  const rand = random(47);
  const group = new THREE.Group();
  group.position.set(...position);
  // Built facing +z, then turned to face into the room.
  group.rotation.y = Math.PI / 2;

  const wood = () => uneven(palette.cardboard, rand);
  const lift = 0.22;
  const total = count * width;
  const front = height * 0.86;

  const base = box(total + 0.1, 0.07, depth, wood());
  base.position.set(0, lift, depth / 2);
  const back = box(total, height, 0.05, card(palette.shade));
  back.position.set(0, lift + height / 2, 0.04);
  group.add(base, back);

  for (let i = 0; i <= count; i++) {
    const x = -total / 2 + i * width;
    const wall = box(0.07, front, depth - 0.06, wood());
    wall.position.set(x, lift + front / 2, depth / 2);
    const leg = box(0.12, lift, 0.12, wood());
    leg.position.set(x * 0.97, lift / 2, depth - 0.12);
    group.add(wall, leg);
  }

  for (let i = 0; i < count; i++) {
    const x = -total / 2 + (i + 0.5) * width;
    const lip = box(width - 0.05, 0.24 + rand() * 0.04, 0.06, uneven(palette.balsa, rand));
    lip.position.set(x, lift + 0.14, depth + 0.01);
    lip.rotation.z = (rand() - 0.5) * 0.05;
    // Two are heaped with fresh straw. In the other a round dent is left, the size of a hen.
    const bed = i === hers ? strawRing(0.38, 150, rand) : strawHeap(0.4, 110, rand);
    bed.position.set(x, lift + 0.12, depth * 0.55);
    group.add(lip, bed);
  }

  // Two lid boards that don't quite line up.
  const slope = Math.atan2(height - front, depth);
  for (const [z, w] of [[0.27, total + 0.2], [0.82, total + 0.26]] as const) {
    const lid = box(w, 0.06, 0.6, uneven(palette.barnRed, rand));
    lid.position.set((rand() - 0.5) * 0.05, lift + height - Math.tan(slope) * z + 0.05 + (z > 0.5 ? 0.03 : 0), z);
    lid.rotation.set(slope, (rand() - 0.5) * 0.02, 0);
    group.add(lid);
  }
  return group;
}

/** Loose straw heaped in a ring with a hollow in the middle. */
function strawRing(radius: number, count: number, rand: () => number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.012, 0.022), card(palette.straw), count);
  const piece = new THREE.Object3D();
  piece.rotation.order = 'YXZ';
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const across = rand();
    const heap = Math.sin(across * Math.PI);
    const r = radius * (0.5 + across * 0.6);
    piece.position.set(Math.cos(angle) * r, 0.01 + rand() * heap * radius * 0.42, Math.sin(angle) * r);
    // Mostly wound round the ring, with some sticking out.
    piece.rotation.set((rand() - 0.5) * 0.5, Math.PI / 2 - angle + (rand() - 0.5) * 1.1, (rand() - 0.5) * 0.5);
    piece.scale.setScalar(0.7 + rand() * 0.6);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Fresh straw nobody has sat in: a low heap, highest in the middle. */
function strawHeap(radius: number, count: number, rand: () => number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.012, 0.022), card(palette.straw), count);
  const piece = new THREE.Object3D();
  piece.rotation.order = 'YXZ';
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const away = Math.sqrt(rand());
    piece.position.set(Math.cos(angle) * away * radius, 0.02 + rand() * (1 - away * away) * 0.16, Math.sin(angle) * away * radius);
    piece.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI, (rand() - 0.5) * 0.5);
    piece.scale.setScalar(0.7 + rand() * 0.6);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Maude's nest: straw, a few of her feathers, and the potato she is hatching. */
export function buildNest({ position, radius }: Nest): { group: THREE.Group; potato: Wobble } {
  const rand = random(83);
  const group = new THREE.Group();
  group.position.set(...position);
  group.add(strawRing(radius, 260, rand));

  const potato = buildPotato();
  potato.position.y = 0.2;
  potato.rotation.set(0.1, 0.5, 0.12);
  group.add(potato);

  const feather = featherShape();
  for (const [angle, distance] of [[0.5, 1.5], [2.3, 1.25], [5.3, 1.45]] as const) {
    const paper = uneven(palette.russet, rand);
    paper.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(feather, paper);
    mesh.position.set(Math.cos(angle) * radius * distance, 0.05, Math.sin(angle) * radius * distance);
    mesh.rotation.set(-Math.PI / 2 + 0.12, 0, rand() * Math.PI * 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, potato: new Wobble(potato) };
}

/** Something round that rocks when she jumps off it, in steps like a puppet, and comes to rest. */
export class Wobble {
  private readonly rest: THREE.Euler;
  private readonly stepper = new Stepper();
  private since: number | null = null;

  constructor(private readonly object: THREE.Object3D) {
    this.rest = object.rotation.clone();
  }

  rock(): void {
    this.since = 0;
  }

  update(seconds: number): void {
    if (this.since === null) return;
    this.since += seconds;
    if (!this.stepper.tick(seconds)) return;
    const lean = 0.24 * Math.exp(-2.4 * this.since) * Math.cos(this.since * 9);
    this.object.rotation.z = this.rest.z + lean;
    if (this.since > 2.5) {
      this.object.rotation.copy(this.rest);
      this.since = null;
    }
  }
}

/** A fruit crate upside down: slats with gaps between them, and dark inside. */
export function buildCrate({ position, width, height, depth }: CratePlace): THREE.Group {
  const rand = random(59);
  const group = new THREE.Group();
  group.position.set(...position);
  const thick = 0.045;
  const inside = box(width - thick * 3, height - thick * 2, depth - thick * 3, card(palette.shade));
  inside.position.y = height / 2;
  group.add(inside);

  const slat = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const board = box(w, h, d, uneven(palette.balsa, rand, 0.1));
    board.position.set(x, y, z);
    board.rotation.set((rand() - 0.5) * 0.012, (rand() - 0.5) * 0.02, (rand() - 0.5) * 0.012);
    group.add(board);
  };
  const across = 4;
  for (let i = 0; i < across; i++) {
    slat(width, thick, depth / across - 0.028, 0, height - thick / 2, -depth / 2 + (depth / across) * (i + 0.5));
  }
  const rows = 2;
  const tall = (height - thick) / rows;
  for (let row = 0; row < rows; row++) {
    const y = tall * (row + 0.5);
    for (const side of [-1, 1]) {
      slat(width - 0.02, tall - 0.04, thick, 0, y, side * (depth / 2 - thick / 2));
      slat(thick, tall - 0.04, depth - 0.12, side * (width / 2 - thick / 2), y, 0);
    }
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const post = box(0.09, height - thick, 0.09, uneven(palette.cardboard, rand));
      post.position.set(x * (width / 2 - 0.035), (height - thick) / 2, z * (depth / 2 - 0.035));
      group.add(post);
    }
  }
  return group;
}

/** A feed pail upside down, with its handle fallen to the floor. */
export function buildPail({ position, height, radius }: RoundPlace): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  const tin = card(palette.doorTrim);
  const wall = (top: number, bottom: number, tall: number, y: number, material = tin) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, tall, 28), material);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  const narrow = radius * 0.8;
  wall(narrow, radius * 0.97, height - 0.03, height / 2 - 0.015);
  // The base is let in a little, so its rim stands up.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(narrow, 0.018, 6, 28), tin);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height - 0.018;
  rim.castShadow = true;
  group.add(rim);
  const dark = card(palette.pin);
  for (const up of [0.28, 0.72]) {
    const at = radius * (0.97 - 0.17 * up) + 0.006;
    wall(at, at, 0.022, height * up, dark);
  }
  wall(radius, radius * 1.02, 0.05, 0.025);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.06, 0.014, 6, 24, Math.PI), card(palette.tin));
  handle.rotation.set(Math.PI / 2 - 0.12, 0, 0.5);
  handle.position.y = 0.07;
  handle.castShadow = true;
  group.add(handle);
  group.rotation.y = 0.6;
  return group;
}

/** A doorknob folded from card, eight-sided like the old glass ones, still on its plate with the keyhole. */
export function buildDoorknob({ position, height, radius }: RoundPlace): { group: THREE.Group; knob: Wobble } {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.y = 0.75;

  const knob = new THREE.Group();
  const add = (mesh: THREE.Mesh, y: number, x = 0) => {
    mesh.position.set(x, y, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    knob.add(mesh);
  };
  const plate = 0.045;
  const metal = card(palette.pin);
  const dark = card(palette.shade);
  add(box(radius * 4.2, plate, radius * 1.9, metal), plate / 2, radius * 0.9);
  // The keyhole and the screws at the two ends.
  add(rod(0.012, 0.036, dark), plate + 0.002, radius * 1.75);
  add(box(0.085, 0.012, 0.03, dark), plate + 0.002, radius * 1.75 + 0.05);
  for (const x of [-0.98, 2.75]) add(rod(0.02, 0.024, card(palette.tin)), plate + 0.005, radius * x);

  // From the plate up: collar, thin neck, and the knob's flat facets.
  add(rod(0.03, radius * 0.6, metal), plate + 0.015);
  const outline = [[0.36, 0.06], [0.36, 0.36], [0.72, 0.42], [1, 0.62], [1, 0.76], [0.62, 1], [0, 1]]
    .map(([out, up]) => new THREE.Vector2(out * radius, plate + up * (height - plate)));
  const glass = card(palette.truckTeal);
  glass.flatShading = true;
  glass.side = THREE.DoubleSide;
  add(new THREE.Mesh(new THREE.LatheGeometry(outline, 8), glass), 0);
  group.add(knob);
  return { group, knob: new Wobble(knob) };
}

/** A lumpy felt potato with eyes and two hopeful sprouts. */
export function buildPotato(): THREE.Group {
  const potato = new THREE.Group();
  const shape = new THREE.SphereGeometry(1, 40, 28);
  const points = shape.getAttribute('position') as THREE.BufferAttribute;
  const point = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    point.fromBufferAttribute(points, i);
    const lump = 1 + 0.07 * Math.sin(point.x * 3.1 + 1) * Math.cos(point.z * 2.7) + 0.05 * Math.sin(point.y * 4.3 + point.x * 2);
    point.multiplyScalar(lump);
    points.setXYZ(i, point.x * 0.4, point.y * 0.29, point.z * 0.3);
  }
  shape.computeVertexNormals();
  // One piece of felt laid over it from the front and above. Wrapped round it like a globe, it would close into rings at the top.
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, points.getX(i) * 2.2, (points.getY(i) - points.getZ(i)) * 1.55);
  const body = new THREE.Mesh(shape, stillFelt(palette.potato));
  body.castShadow = true;
  body.receiveShadow = true;
  potato.add(body);

  const dark = card(palette.shade);
  for (const [x, y, z] of [[0.18, 0.14, 0.2], [-0.15, 0.19, 0.14], [0.02, 0.04, 0.3], [0.31, 0.07, 0.12]] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), dark);
    eye.position.set(x, y, z);
    eye.scale.set(1.4, 0.7, 1);
    potato.add(eye);
  }
  for (const [x, tilt] of [[-0.05, 0.35], [0.06, -0.4]] as const) {
    const sprout = rod(0.15, 0.016, card(palette.sprout));
    sprout.position.set(x, 0.34, 0);
    sprout.rotation.z = tilt;
    potato.add(sprout);
  }
  return potato;
}

function featherShape(): THREE.ShapeGeometry {
  const outline = new THREE.Shape();
  outline.moveTo(0, -0.16);
  outline.quadraticCurveTo(0.09, -0.02, 0, 0.17);
  outline.quadraticCurveTo(-0.08, 0, 0, -0.16);
  return new THREE.ShapeGeometry(outline, 6);
}

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../../core/random';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { box, card } from '../craft';
import { cottonSnow, layCotton } from '../yard/cotton';
import { softShadow } from '../yard/tracks';
import { ground, HALF, LENGTH, middle, obstacles, things } from './course';
import { buildLine, buildLog, buildPost, buildSnowman, buildStump, lump } from './shapes';

const NIGHT = new THREE.Color(palette.inkBlue).lerp(new THREE.Color(palette.nightHaze), 0.55);
/** The heap at the bottom: half its width, its height, and how far it reaches towards her. */
export const HEAP = { wide: 2.5, tall: 2.1, deep: 1.7 };
/** The posts of a washing line, on either side of the middle. */
const LINE_HALF = HALF + 0.55;
export const lineTop = (high: number): number => high + 0.62;

/** Where `s` and `x` from the middle of the track are in the world. */
export function place(s: number, x: number, up = 0): THREE.Vector3 {
  const across = middle(s) + x;
  return new THREE.Vector3(across, ground(across, s) + up, -s);
}

/** The slope at night, with everything on it that stays where it is. */
export class Slope {
  readonly scene = new THREE.Scene();
  /** Follows her down, as the sky does. */
  private readonly sky = new THREE.Group();
  readonly heap = new THREE.Group();
  private readonly hole: THREE.Mesh;
  /** By their places in the course. */
  readonly obstacles: THREE.Object3D[];
  readonly snowmen = new Map<number, THREE.Object3D>();

  constructor() {
    const { scene } = this;
    scene.background = NIGHT.clone();
    scene.fog = new THREE.Fog(NIGHT.getHex(), 16, 62);
    const moon = new THREE.DirectionalLight(palette.moonBlue, 1.15);
    moon.position.set(-5, 8, 4);
    scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.15), moon);
    this.addSnow();
    this.addTrees();
    this.addSky();

    this.obstacles = obstacles.map(({ kind, s, x, wide, tall }) => {
      const thing = kind === 'stump' ? buildStump() : kind === 'log' ? buildLog(wide) : buildPost(tall);
      thing.position.copy(place(s, x));
      thing.rotation.y = kind === 'log' ? 0 : s;
      this.shade(s, x, kind === 'log' ? wide + 0.25 : wide + 0.4, kind === 'log' ? 0.55 : wide + 0.4);
      scene.add(thing);
      return thing;
    });
    things.forEach(({ kind, s, x, high }, i) => {
      if (kind === 'snowman') {
        const body = buildSnowman();
        body.position.copy(place(s, x));
        this.shade(s, x, 0.8, 0.8);
        this.snowmen.set(i, body);
        scene.add(body);
      }
      if (high === undefined) return;
      const line = buildLine(LINE_HALF, high);
      line.position.set(middle(s), ground(middle(s) + x, s), -s);
      scene.add(line);
    });

    const heap = lump(HEAP.wide, HEAP.tall, HEAP.deep, 1);
    this.hole = henHole();
    this.heap.position.copy(place(LENGTH + HEAP.deep, 0, -0.1));
    this.heap.add(heap, this.hole);
    this.shade(LENGTH + HEAP.deep, 0, HEAP.wide + 0.8, HEAP.deep + 0.7);
    scene.add(this.heap, coop());
    this.reset();
  }

  /** What hangs from a line: the yarn sags a little. */
  static peg(s: number, x: number, high: number): THREE.Vector3 {
    return place(s, x, lineTop(high) - 0.17 * (1 - (x / LINE_HALF) ** 2));
  }

  /** She has gone in, and left her outline. */
  puncture(x: number): void {
    this.hole.visible = true;
    this.hole.position.x = THREE.MathUtils.clamp(x, -0.9, 0.9) * 0.4;
  }

  reset(): void {
    this.hole.visible = false;
    for (const body of this.snowmen.values()) body.scale.setScalar(1);
  }

  update(camera: THREE.Vector3): void {
    this.sky.position.copy(camera);
  }

  private shade(s: number, x: number, wide: number, deep: number): void {
    const shadow = softShadow();
    shadow.position.copy(place(s, x, 0.025));
    shadow.rotation.x = -0.2;
    shadow.scale.set(wide, 1, deep);
    this.scene.add(shadow);
  }

  /** One sheet of cotton, in lengths, so that only those in view are drawn. */
  private addSnow(): void {
    const [from, to, pieces] = [-14, LENGTH + 46, 11];
    // Fine squares on the track, wide ones beyond it.
    const across = [-60, -40, -26, -17, -11, -7.5, ...Array.from({ length: 23 }, (_, i) => -5.5 + i * 0.5), 7.5, 11, 17, 26, 40, 60];
    const material = cottonSnow();
    for (let piece = 0; piece < pieces; piece++) {
      const long = (to - from) / pieces;
      const rows = Math.round(long / 0.42);
      const shape = new THREE.PlaneGeometry(1, 1, across.length - 1, rows);
      const points = shape.getAttribute('position');
      const normals = shape.getAttribute('normal');
      const height = (x: number, s: number) => {
        const out = Math.abs(x - middle(s));
        return ground(x, s) + 0.7 * THREE.MathUtils.smoothstep(out, 6, 16) + 0.5 * Math.sin(x * 0.21 + s * 0.13) * THREE.MathUtils.smoothstep(out, 5, 12);
      };
      for (let i = 0; i < points.count; i++) {
        const s = from + long * (piece + Math.floor(i / across.length) / rows);
        const x = middle(s) + across[i % across.length];
        points.setXYZ(i, x, height(x, s), -s);
        // Worked out from the slope, so that the lengths meet without a seam.
        const lean = new THREE.Vector3(height(x - 0.1, s) - height(x + 0.1, s), 0.2, height(x, s + 0.1) - height(x, s - 0.1)).normalize();
        normals.setXYZ(i, lean.x, lean.y, lean.z);
      }
      // The rows run away from the camera, so every triangle has to be turned over.
      const index = shape.getIndex()!;
      for (let i = 0; i < index.count; i += 3) {
        const second = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, second);
      }
      layCotton(shape);
      shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(points.count * 3).fill(0.84), 3));
      this.scene.add(new THREE.Mesh(shape, material));
    }
  }

  private addTrees(): void {
    const rand = seeded(733);
    const white = new THREE.Color(palette.farSnow);
    const pieces: THREE.BufferGeometry[] = [];
    const add = (shape: THREE.BufferGeometry, paint: (y: number) => THREE.Color) => {
      const flat = shape.toNonIndexed();
      const points = flat.getAttribute('position');
      const colors = new Float32Array(points.count * 3);
      for (let i = 0; i < points.count; i++) paint(points.getY(i)).toArray(colors, i * 3);
      flat.computeVertexNormals();
      pieces.push(flat.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
    };
    const bark = new THREE.Color(palette.farBark);
    add(new THREE.CylinderGeometry(0.13, 0.17, 1, 7).translate(0, 0.5, 0), () => bark);
    // Rolled paper cones, one in another, snowed on from above.
    for (const [y, wide, tall] of [[0.6, 1.15, 1.5], [1.4, 0.9, 1.3], [2.1, 0.62, 1.15]]) {
      const green = new THREE.Color(0x4d6a72);
      add(new THREE.ConeGeometry(wide, tall, 9, 3, false).translate(0, y + tall / 2, 0), (at) => green.clone().lerp(white, THREE.MathUtils.smoothstep((at - y) / tall, 0.25, 0.75) * 0.65));
    }
    const shape = mergeGeometries(pieces);
    const material = card(0xffffff);
    material.vertexColors = true;
    material.flatShading = true;
    const count = 150;
    const trees = new THREE.InstancedMesh(shape, material, count);
    const tree = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = -8 + (i / count) * (LENGTH + 40) + rand() * 4;
      const side = i % 2 ? 1 : -1;
      // None in front of the coop.
      const near = s > LENGTH - 14 ? 9 : HALF + 2.9;
      const out = near + rand() ** 1.7 * 13;
      tree.position.copy(place(s, side * out, -0.15));
      tree.position.y += out > 6 ? 0.3 : 0;
      tree.rotation.set((rand() - 0.5) * 0.08, rand() * 6, (rand() - 0.5) * 0.08);
      tree.scale.setScalar(0.75 + rand() * 0.85);
      tree.updateMatrix();
      trees.setMatrixAt(i, tree.matrix);
    }
    trees.frustumCulled = false;
    // Short posts beside the track. They say how fast she is going.
    const each = 64;
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), card(palette.farWood), each * 2);
    for (let i = 0; i < each * 2; i++) {
      tree.position.copy(place(8 + Math.floor(i / 2) * 5, (i % 2 ? 1 : -1) * (HALF + 1.7), 0.3));
      tree.rotation.set((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2);
      tree.scale.setScalar(1);
      tree.updateMatrix();
      posts.setMatrixAt(i, tree.matrix);
    }
    posts.frustumCulled = false;
    this.scene.add(trees, posts);
  }

  private addSky(): void {
    const rand = seeded(331);
    const spots = Array.from({ length: 150 }, () => {
      const [angle, high] = [(rand() - 0.5) * 2.6, 0.02 + rand() * 0.6];
      return [Math.sin(angle) * 90, high * 75, -Math.cos(angle) * 90];
    }).flat();
    const dots = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    const stars = new THREE.Points(dots, new THREE.PointsMaterial({ color: palette.paperMoon, size: 2, sizeAttenuation: false, transparent: true, fog: false }));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(4, 30), new THREE.MeshBasicMaterial({ color: palette.paperMoon, fog: false }));
    moon.position.set(-27, 22, -80);
    this.sky.add(stars, moon);
    for (const object of [stars, moon]) object.frustumCulled = false;
    this.scene.add(this.sky);
  }
}

/** Home, with somebody's lamp in the window. */
function coop(): THREE.Group {
  const group = new THREE.Group();
  const [w, h, d] = [4.6, 2.5, 3.4];
  const wall = card(palette.farRed);
  const boards = 11;
  for (let i = 0; i < boards; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / boards;
    const peak = h + (1 - Math.abs(x) / (w / 2)) * 1.5;
    const board = box(w / boards - 0.03, peak, 0.09, wall);
    board.position.set(x, peak / 2, d / 2 + (i % 2) * 0.02);
    group.add(board);
  }
  const back = box(w - 0.1, h, d - 0.1, card(palette.barnRed));
  back.position.y = h / 2;
  group.add(back);
  for (const side of [-1, 1]) {
    const roof = new THREE.Group();
    const slab = box(3.1, 0.12, d + 0.7, card(palette.farRoof));
    const snow = lump(1.62, 0.17, d / 2 + 0.42, 1);
    snow.position.y = 0.12;
    roof.add(slab, snow);
    roof.position.set(side * 1.28, h + 0.72, 0.05);
    roof.rotation.z = -side * 0.58;
    group.add(roof);
  }
  const egg = (size: number) => new THREE.Shape(Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2;
    return new THREE.Vector2(Math.sin(angle) * size * (0.76 - 0.1 * Math.cos(angle)), Math.cos(angle) * size);
  }));
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(egg(0.42)), new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false }));
  pane.position.set(0, 2.55, d / 2 + 0.09);
  const rim = egg(0.52);
  rim.holes.push(egg(0.42));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: 0.07, bevelEnabled: false }), card(palette.farRoof));
  frame.position.set(0, 2.55, d / 2 + 0.07);
  const shine = halo(3, 0.45);
  shine.position.set(0, 2.55, d / 2 + 0.3);
  group.add(pane, frame, shine);
  group.position.copy(place(LENGTH + 11, -2.6, -0.1));
  group.rotation.y = 0.22;
  return group;
}

/** A hole in the shape of a hen in a hurry: a sheet laid over the front of the heap. */
function henHole(): THREE.Mesh {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d')!;
  pen.scale(size, size);
  pen.fillStyle = '#fff';
  const blob = (x: number, y: number, w: number, h: number, turn = 0) => {
    pen.beginPath();
    pen.ellipse(x, y, w, h, turn, 0, Math.PI * 2);
    pen.fill();
  };
  // Her body, neck and head, three points of comb, and a beak that turned aside just in time.
  blob(0.5, 0.6, 0.17, 0.19);
  blob(0.5, 0.36, 0.085, 0.16);
  blob(0.5, 0.25, 0.09, 0.085);
  for (const [x, y] of [[0.44, 0.165], [0.5, 0.135], [0.56, 0.165]]) blob(x, y, 0.032, 0.055);
  pen.beginPath();
  pen.moveTo(0.57, 0.22);
  pen.lineTo(0.68, 0.265);
  pen.lineTo(0.57, 0.3);
  pen.fill();
  // Both wings flung out, three feathers to each.
  for (const side of [-1, 1]) {
    for (const [reach, turn] of [[0.3, -0.75], [0.33, -0.42], [0.28, -0.1]]) blob(0.5 + side * (0.1 + reach * 0.5 * Math.cos(turn)), 0.55 + reach * 0.55 * Math.sin(turn), reach * 0.55, 0.045, side * turn);
    // And both feet, toes and all.
    pen.save();
    pen.translate(0.5 + side * 0.1, 0.76);
    pen.rotate(-side * 0.35);
    pen.fillRect(-0.017, 0, 0.034, 0.12);
    for (const toe of [-0.7, 0, 0.7]) {
      pen.save();
      pen.translate(0, 0.11);
      pen.rotate(toe);
      pen.fillRect(-0.014, 0, 0.028, 0.085);
      pen.restore();
    }
    pen.restore();
  }
  const cutOut = new THREE.CanvasTexture(canvas);
  const [wide, up] = [2.1, 1.02];
  const shape = new THREE.PlaneGeometry(wide, wide, 20, 20);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [points.getX(i), points.getY(i) + up];
    const inside = Math.max(0.02, 1 - (x / HEAP.wide) ** 2 - (y / HEAP.tall) ** 2);
    points.setXYZ(i, x, y, HEAP.deep * Math.sqrt(inside) + 0.17 + 0.12 * (y / HEAP.tall) ** 2);
  }
  const hole = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0x1c2450, alphaMap: cutOut, alphaTest: 0.5 }));
  return hole;
}

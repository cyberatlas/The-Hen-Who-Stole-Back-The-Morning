import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette } from '../light/palette';
import { felt } from '../puppet/craft';
import { random } from './craft';
import { blanket, type Line } from './yard/blanket';
import { cottonSnow } from './yard/cotton';

/**
 * The scarecrow: old clothes stuffed with straw and hung on two sticks. He belongs to the
 * field, but is seen from the yard first, so he stands by himself at his own origin, facing +z.
 * One mesh for all of him and one for his snow, to spare the iPad.
 */

type Point = [x: number, y: number, z: number];

/** One slice through stuffed cloth: its middle, half its width and half its depth. */
interface Slice {
  at: Point;
  w: number;
  d: number;
}

interface Cloth {
  color: number;
  /** How deep its folds are. */
  folds: number;
  /** Folds run across it, bunched up like a sleeve, or along it, gathered like a sack at its string. */
  gathered?: boolean;
  /** Darker checks woven in: how many go round it, and how long each one is. */
  checks?: { around: number; long: number };
  /** Ragged at the last slice, by up to this much. */
  ragged?: number;
  seed: number;
  rows?: number;
  sides?: number;
}

const FRONT = new THREE.Vector3(0, 0, 1);

/** Gives a shape one colour, times how light each corner is. */
function dye(shape: THREE.BufferGeometry, color: number, light: (i: number) => number = () => 1): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const count = shape.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b].map((part) => part * light(i)), i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

/** Follows the slices smoothly. The slices all lie in or near the upright plane that faces the front. */
function follow(slices: Slice[]): (along: number, around: number, swell?: number) => THREE.Vector3 {
  const spine = new THREE.CatmullRomCurve3(slices.map(({ at }) => new THREE.Vector3(...at)));
  const girth = new THREE.CatmullRomCurve3(slices.map(({ w, d }) => new THREE.Vector3(w, d, 0)));
  return (along, around, swell = 0) => {
    const way = spine.getTangent(along);
    const side = way.clone().cross(FRONT).normalize();
    const out = side.clone().cross(way);
    const { x: w, y: d } = girth.getPoint(along);
    return spine.getPoint(along).addScaledVector(side, Math.sin(around) * (w + swell)).addScaledVector(out, Math.cos(around) * (d + swell));
  };
}

/** Cloth stuffed with straw: a soft tube with lumps and folds, darker down in the creases. */
function stuffed(slices: Slice[], { color, folds, gathered = false, checks, ragged = 0, seed, rows = 30, sides = 36 }: Cloth): THREE.BufferGeometry {
  const skin = follow(slices);
  const long = new THREE.CatmullRomCurve3(slices.map(({ at }) => new THREE.Vector3(...at))).getLength();
  const shape = new THREE.PlaneGeometry(1, 1, sides, rows);
  const points = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  const light: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const [row, column] = [Math.floor(i / (sides + 1)), i % (sides + 1)];
    const along = row / rows;
    const around = (column / sides) * Math.PI * 2;
    const inches = along * long * 10;
    // Whole numbers of waves go round, so the seam closes.
    const lump = Math.sin(around * 2 + inches * 1.1 + seed) * 0.5 + Math.sin(around * 3 - inches * 1.7 + seed * 2.3) * 0.5;
    const bunch = Math.sin(inches * 5.2 + Math.sin(around + seed) * 1.9 + Math.sin(around * 2 + seed * 1.7) * 1.1);
    const pleat = Math.sin(around * 9 + Math.sin(inches * 1.3 + seed) * 0.8);
    const crease = gathered ? pleat * (1 - THREE.MathUtils.smoothstep(Math.min(along, 1 - along), 0, 0.42)) : bunch;
    const spot = skin(along, around, folds * (crease * 0.55 + lump * 0.75));
    if (row === rows) spot.y += ragged * Math.sin(around * 5 + seed) * Math.sin(around * 3);
    points.setXYZ(i, spot.x, spot.y, spot.z);
    uv.setXY(i, (column / sides) * 2, along * long * 3);
    let shade = 0.86 + crease * 0.2 + lump * 0.06;
    if (checks) {
      const [across, down] = [(column / sides) * checks.around, (along * long) / checks.long].map((at) => at % 1 < 0.42);
      shade *= 1 - (across ? 0.26 : 0) - (down ? 0.26 : 0);
    }
    light.push(shade);
  }
  shape.computeVertexNormals();
  // The two edges of the seam are lit as one.
  const normals = shape.getAttribute('normal');
  for (let row = 0; row <= rows; row++) {
    const [first, last] = [row * (sides + 1), row * (sides + 1) + sides];
    const both = new THREE.Vector3().fromBufferAttribute(normals, first).add(new THREE.Vector3().fromBufferAttribute(normals, last)).normalize();
    for (const i of [first, last]) normals.setXYZ(i, both.x, both.y, both.z);
  }
  return dye(shape, color, (i) => light[i]);
}

/** A stick, a straw or a stitch between two places. */
function stick(color: number, from: THREE.Vector3, to: THREE.Vector3, thick: number, thin = thick, sides = 7): THREE.BufferGeometry {
  const line = to.clone().sub(from);
  const shape = new THREE.CylinderGeometry(thin, thick, line.length(), sides, 1, sides < 6);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.clone().normalize()));
  return dye(shape.translate(...from.clone().addScaledVector(line, 0.5).toArray()), color);
}

/** Straw that pokes out of an opening. */
function straw(at: Point, way: Point, { count, long, wide, open = 0.05 }: { count: number; long: number; wide: number; open?: number }, rand: () => number): THREE.BufferGeometry[] {
  const out = new THREE.Vector3(...way).normalize();
  const loose = () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
  return Array.from({ length: count }, () => {
    const from = new THREE.Vector3(...at).add(loose().multiplyScalar(open * 2)).addScaledVector(out, -0.05);
    const reach = out.clone().add(loose().multiplyScalar(wide * 2)).normalize().multiplyScalar(long * (0.6 + rand() * 0.6));
    const bend = from.clone().addScaledVector(reach, 0.55);
    const tip = from.clone().add(reach).add(new THREE.Vector3(0, -0.16 * long, 0));
    const shade = new THREE.Color(palette.straw).multiplyScalar(0.72 + rand() * 0.5).getHex();
    return mergeGeometries([stick(shade, from, bend, 0.0075, 0.0065, 4), stick(shade, bend, tip, 0.0065, 0.002, 4)]);
  });
}

/** A felt hat that has been rained on for years: a dented crown and a brim that droops. */
function hat(): THREE.BufferGeometry {
  // From the inside of the crown's top, down it, and out along the brim and back under.
  const outline: [number, number][] = [[0, 0.205], [0.06, 0.212], [0.105, 0.2], [0.128, 0.165], [0.138, 0.1], [0.15, 0.03], [0.165, 0.008], [0.23, 0], [0.3, -0.012], [0.325, -0.02], [0.322, -0.034], [0.23, -0.018], [0.13, -0.012]];
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const shape = new THREE.LatheGeometry(curve.getPoints(44).map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y)), 40);
  const points = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  const light: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const out = Math.hypot(x, z);
    const around = Math.atan2(x, z);
    const brim = THREE.MathUtils.smoothstep(out, 0.16, 0.32);
    const tall = THREE.MathUtils.smoothstep(y, 0.04, 0.2);
    // Pinched at the front, and dented from front to back along the top.
    const pinch = tall * 0.24 * Math.exp(-((Math.abs(around) - 0.6) ** 2) * 9);
    const dent = tall * 0.045 * Math.exp(-((x / 0.05) ** 2)) * (out < 0.12 ? 1 : 0.4);
    const droop = brim * (0.028 * Math.sin(around * 2 + 0.6) + 0.018 * Math.sin(around * 3 + 2) - 0.02);
    points.setXYZ(i, x * (1 - pinch) + tall * 0.02, y - dent + droop, z * (1 - pinch) - tall * 0.012);
    uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2);
    // Pale and worn at the rim.
    light.push(0.92 + brim * 0.35 - dent * 4 + Math.sin(around * 5) * 0.05);
  }
  shape.computeVertexNormals();
  const band = new THREE.CylinderGeometry(0.149, 0.162, 0.048, 32, 1, true).translate(0.003, 0.046, 0);
  return mergeGeometries([dye(shape, HAT, (i) => light[i]), dye(band, palette.farRed)]);
}

const HAT = 0x5a4c5c;
const DENIM = 0x6d7ea6;
const SACK = 0xc4b09c;
const THREAD = 0x2f2530;

/** His head, a feed sack tied off at the neck, and everything sewn to it. */
function head(rand: () => number): THREE.BufferGeometry {
  const slices: Slice[] = [
    { at: [0, -0.05, 0], w: 0.1, d: 0.095 }, { at: [0, 0, 0], w: 0.062, d: 0.06 }, { at: [0, 0.05, 0.005], w: 0.12, d: 0.11 }, { at: [0, 0.13, 0.012], w: 0.17, d: 0.155 },
    { at: [0.004, 0.22, 0.008], w: 0.172, d: 0.158 }, { at: [0.006, 0.31, 0], w: 0.14, d: 0.13 }, { at: [0.008, 0.37, 0], w: 0.07, d: 0.07 },
  ];
  const skin = follow(slices);
  /** A place on his face: how far round to the side, and how far up from his chin. */
  const face = (side: number, up: number) => skin(up, side, 0.009);
  const stitch = (from: [number, number], to: [number, number], thick = 0.0085) => stick(THREAD, face(...from), face(...to), thick, thick, 5);
  const pieces = [stuffed(slices, { color: SACK, folds: 0.009, gathered: true, seed: 2, rows: 26, sides: 32 })];
  // Two crosses for eyes, one a little bigger, and a smile sewn on by somebody in a hurry.
  for (const [x, y, size] of [[-0.42, 0.6, 0.095], [0.42, 0.61, 0.11]]) {
    pieces.push(stitch([x - size, y - size * 0.42], [x + size, y + size * 0.42]), stitch([x - size, y + size * 0.42], [x + size, y - size * 0.42]));
  }
  const smile = (t: number): [number, number] => [t * 0.62, 0.385 + t * t * 0.07 + t * 0.012];
  for (let i = 0; i < 8; i++) pieces.push(stitch(smile(i / 4 - 1), smile((i + 1) / 4 - 1), 0.0075));
  for (const t of [-0.8, -0.4, 0, 0.4, 0.8]) pieces.push(stitch([smile(t)[0], smile(t)[1] - 0.022], [smile(t)[0] + 0.02, smile(t)[1] + 0.022], 0.006));
  // A nose cut from red felt, and a cheek that has been mended.
  const nose = new THREE.ConeGeometry(0.034, 0.05, 3, 1).scale(1, 1, 0.45).translate(...face(0, 0.51).toArray());
  pieces.push(dye(nose, palette.farRed));
  pieces.push(...patch((x, y) => face(0.86 + x * 1.5, 0.45 + y * 0.62), 0.11, palette.farWall, 0.8));
  // The string round his neck.
  pieces.push(dye(new THREE.TorusGeometry(0.068, 0.013, 7, 24).rotateX(Math.PI / 2 + 0.06), palette.farWood), dye(new THREE.TorusGeometry(0.066, 0.011, 7, 24).rotateX(Math.PI / 2 - 0.08).translate(0, 0.02, 0), palette.farWood));
  // Straw hair under the hat.
  for (const side of [-1, 1]) pieces.push(...straw([side * 0.14, 0.27, 0.03], [side * 0.8, -0.75, 0.25], { count: 13, long: 0.17, wide: 0.42 }, rand));
  pieces.push(...straw([0.03, 0.31, 0.1], [0.1, -0.55, 0.9], { count: 6, long: 0.09, wide: 0.5, open: 0.045 }, rand));
  pieces.push(hat().rotateX(-0.1).rotateZ(0.1).translate(0, 0.295, -0.005));
  return glue(pieces);
}

/** A square of other cloth, laid on a surface, with stitches over its edges. */
function patch(on: (x: number, y: number) => THREE.Vector3, size: number, color: number, light = 1): THREE.BufferGeometry[] {
  const shape = new THREE.PlaneGeometry(size, size, 6, 6);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [points.getX(i), points.getY(i)];
    points.setXYZ(i, ...on(x + y * 0.1, y - x * 0.06).toArray());
  }
  shape.computeVertexNormals();
  const half = size / 2;
  const stitches = [-0.6, 0, 0.6].flatMap((t) => [[t * half, half, 0, 1], [t * half, -half, 0, 1], [half, t * half, 1, 0], [-half, t * half, 1, 0]]
    .map(([x, y, dx, dy]) => stick(THREAD, on(x - dx * 0.016, y - dy * 0.016), on(x + dx * 0.016, y + dy * 0.016), 0.005, 0.005, 4)));
  return [dye(shape, color, () => light), ...stitches];
}

const glue = (pieces: THREE.BufferGeometry[]) => mergeGeometries(pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece)));

/** The clothes, measured with both arms out along the stick. */
const TORSO: Slice[] = [
  { at: [0, 0.8, 0], w: 0.035, d: 0.035 }, { at: [0, 0.95, 0.012], w: 0.2, d: 0.155 }, { at: [0.004, 1.12, 0.022], w: 0.212, d: 0.17 },
  { at: [0, 1.28, 0.012], w: 0.222, d: 0.155 }, { at: [0, 1.39, 0], w: 0.185, d: 0.125 }, { at: [0, 1.47, 0], w: 0.085, d: 0.085 },
];
const TROUSERS: Slice[] = [
  { at: [0, 0.76, 0], w: 0.05, d: 0.05 }, { at: [0, 0.86, 0], w: 0.205, d: 0.15 }, { at: [0, 0.96, 0.012], w: 0.228, d: 0.182 }, { at: [0.002, 1.02, 0.016], w: 0.224, d: 0.18 },
];

function clothes(rand: () => number): THREE.BufferGeometry[] {
  const pieces = [
    stuffed(TORSO, { color: palette.farRed, folds: 0.014, checks: { around: 12, long: 0.1 }, seed: 1, rows: 36, sides: 48 }),
    stuffed(TROUSERS, { color: DENIM, folds: 0.007, seed: 5, rows: 14 }),
  ];
  // The bib of his dungarees, its straps and its buttons, laid on the shirt.
  const chest = follow(TORSO);
  const front = (x: number, y: number, off: number) => chest((y - 0.8) / 0.67, x / 0.21, off);
  const bib = new THREE.PlaneGeometry(1, 1, 10, 10);
  const points = bib.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, up] = [points.getX(i), points.getY(i) + 0.5];
    points.setXYZ(i, ...front(x * (0.27 - up * 0.06), 0.98 + up * 0.235, 0.024).toArray());
  }
  bib.computeVertexNormals();
  pieces.push(dye(bib, DENIM, (i) => (points.getY(i) > 1.185 ? 0.72 : 0.95)));
  for (const side of [-1, 1]) {
    const strap = [[0.085, 1.19, 0.03], [0.1, 1.28, 0.03], [0.115, 1.36, 0.026]].map(([x, y, off]) => front(side * x, y, off));
    strap.push(new THREE.Vector3(side * 0.125, 1.44, 0), new THREE.Vector3(side * 0.1, 1.38, -0.12));
    const belt = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strap), 16, 0.017, 6);
    pieces.push(dye(belt, DENIM, () => 0.8));
    pieces.push(dye(new THREE.SphereGeometry(0.019, 10, 7).scale(1, 1, 0.6).translate(...front(side * 0.085, 1.185, 0.045).toArray()), palette.pin));
  }
  pieces.push(...patch((x, y) => front(x + 0.035, 1.09 + y, 0.031), 0.095, palette.farRed));

  // Sleeves pushed onto the stick. They sag between the shoulder and the string at the wrist.
  for (const side of [-1, 1]) {
    const drop = side > 0 ? 0 : 0.035;
    const sleeve: Slice[] = [
      { at: [side * 0.1, 1.37, 0], w: 0.095, d: 0.1 }, { at: [side * 0.22, 1.345, 0.005], w: 0.112, d: 0.108 }, { at: [side * 0.36, 1.31 - drop, 0.008], w: 0.105, d: 0.095 },
      { at: [side * 0.5, 1.3 - drop, 0.006], w: 0.104, d: 0.09 }, { at: [side * 0.62, 1.335 - drop, 0], w: 0.058, d: 0.056 }, { at: [side * 0.7, 1.33 - drop, 0], w: 0.088, d: 0.082 },
    ];
    pieces.push(stuffed(sleeve, { color: palette.farRed, folds: 0.013, checks: { around: 6, long: 0.1 }, ragged: 0.012, seed: 7 + side, rows: 26, sides: 24 }));
    pieces.push(dye(new THREE.TorusGeometry(0.059, 0.012, 7, 20).rotateY(Math.PI / 2).translate(side * 0.62, 1.335 - drop, 0), palette.farWood));
    pieces.push(...straw([side * 0.7, 1.33 - drop, 0], [side, -0.22, 0.12], { count: 26, long: 0.23, wide: 0.3 }, rand));
    // An elbow worn through and mended.
    if (side > 0) pieces.push(...patch((x, y) => follow(sleeve)(0.6 + x * 1.5, 0.25 + y * 10, 0.017), 0.1, DENIM));

    // Trouser legs, hanging clear of the snow, one shorter than the other.
    const short = side > 0 ? 0.07 : 0;
    const leg: Slice[] = [
      { at: [side * 0.085, 0.94, 0.004], w: 0.1, d: 0.13 }, { at: [side * 0.1, 0.82, 0.008], w: 0.123, d: 0.148 }, { at: [side * 0.108, 0.68, 0.012], w: 0.12, d: 0.13 }, { at: [side * 0.118, 0.5, 0.022], w: 0.106, d: 0.11 },
      { at: [side * 0.124, 0.37 + short, 0.008], w: 0.112, d: 0.108 }, { at: [side * 0.13, 0.27 + short, 0], w: 0.118, d: 0.112 },
    ];
    pieces.push(stuffed(leg, { color: DENIM, folds: 0.012, ragged: 0.03, seed: 11 + side * 2, rows: 22, sides: 24 }));
    pieces.push(...straw([side * 0.13, 0.29 + short, 0], [side * 0.12, -1, 0.05], { count: 20, long: 0.19, wide: 0.28 }, rand));
    if (side < 0) pieces.push(...patch((x, y) => follow(leg)(0.66 - y * 1.5, x * 9, 0.017), 0.11, palette.farRed));
  }
  // More straw at his collar, and between his buttons.
  for (const x of [-0.07, 0, 0.08]) pieces.push(...straw([x, 1.46, 0.05], [x * 9, 0.1, 0.9], { count: 6, long: 0.13, wide: 0.5, open: 0.03 }, rand));
  return pieces;
}

/** Snow that has settled along his arms. */
function snow(): THREE.Mesh {
  const lying = (line: Line, depth: number, thick: number, seed: number) => blanket(line, { depth, thick, round: thick * 1.4, fine: 0.03, seed });
  const pieces = [
    lying([[-0.55, 1.362], [-0.36, 1.375], [-0.2, 1.45]], 0.15, 0.04, 61),
    lying([[0.2, 1.45], [0.36, 1.411], [0.56, 1.398]], 0.15, 0.04, 62),
  ];
  const all = mergeGeometries(pieces);
  all.setAttribute('color', new THREE.BufferAttribute(new Float32Array(all.getAttribute('position').count * 3).fill(1.4), 3));
  return new THREE.Mesh(all, cottonSnow());
}

/** `pale` lifts his colours, for where only the moon reaches him and his face would be lost. */
export function buildScarecrow(pale = 1): THREE.Group {
  const rand = random(47);
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const cloth = felt(0xffffff);
  cloth.color.multiplyScalar(pale);
  cloth.vertexColors = true;
  cloth.side = THREE.DoubleSide;
  const body = glue([
    // Two sticks, tied together behind him.
    stick(palette.farBark, at(0.02, -0.25, -0.04), at(-0.01, 1.5, -0.03), 0.045, 0.036),
    stick(palette.farBark, at(-0.86, 1.29, 0), at(0.86, 1.345, 0), 0.03, 0.026),
    ...clothes(rand),
    // His head has tipped to one side.
    head(rand).rotateX(-0.09).rotateZ(-0.13).rotateY(0.12).translate(0.005, 1.475, 0.01),
  ]);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(body, cloth), snow());
  // Years of wind have pushed him over a little.
  group.children.forEach((piece) => (piece.rotation.z = 0.045));
  return group;
}

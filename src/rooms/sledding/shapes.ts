import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette } from '../../light/palette';
import { stillPaper } from '../../puppet/craft';
import { box, card, rod } from '../craft';
import { buildDoorknob, buildPail, buildPotato } from '../coop/furniture';
import { buildPumpkin, buildTire } from '../yard/oddments';
import { cottonSnow } from '../yard/cotton';
import { sizes, type Kind } from './course';

type At = [x: number, y: number, z: number];

/** Glues a thing's pieces into one, each keeping its colour, so that a tall tower stays light to draw. */
export function glued(thing: THREE.Object3D): THREE.Mesh {
  thing.updateMatrixWorld(true);
  const home = thing.matrixWorld.clone().invert();
  const pieces: THREE.BufferGeometry[] = [];
  const add = (shape: THREE.BufferGeometry, { color }: THREE.MeshStandardMaterial, place: THREE.Matrix4) => {
    const piece = shape.index ? shape.toNonIndexed() : shape.clone();
    for (const name of Object.keys(piece.attributes)) if (!['position', 'normal', 'uv'].includes(name)) piece.deleteAttribute(name);
    piece.applyMatrix4(place);
    const count = piece.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    pieces.push(piece.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
  };
  thing.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const place = home.clone().multiply(object.matrixWorld);
    if (object instanceof THREE.InstancedMesh) {
      const own = new THREE.Matrix4();
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, own);
        add(object.geometry, object.material, place.clone().multiply(own));
      }
    } else add(object.geometry, object.material, place);
  });
  const material = new THREE.MeshStandardMaterial({ map: stillPaper(), roughness: 0.92, vertexColors: true, side: THREE.DoubleSide });
  return new THREE.Mesh(mergeGeometries(pieces), material);
}

const put = (group: THREE.Object3D, mesh: THREE.Object3D, at: At, turned: At = [0, 0, 0]) => {
  mesh.position.set(...at);
  mesh.rotation.set(...turned);
  group.add(mesh);
  return mesh;
};
const ball = (radius: number, color: number, squash = 1) => new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14).scale(1, squash, 1), card(color));
const turned = (outline: [number, number][], color: number, sides = 24) => new THREE.Mesh(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), sides), card(color));
/** A shape cut from thick card and lying flat, or standing if it is not laid down. */
const cut = (points: [number, number][], thick: number, color: number, smooth = false) => {
  const shape = new THREE.Shape();
  if (smooth) shape.setFromPoints(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(points.length * 5).map(({ x, y }) => new THREE.Vector2(x, y)));
  else shape.setFromPoints(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelThickness: thick * 0.2, bevelSize: thick * 0.2, bevelSegments: 2 }).translate(0, 0, -thick / 2), card(color));
};

/** A lump of torn cotton, for the top of something. */
export function lump(wide: number, tall: number, deep: number, pale = 1.05): THREE.Mesh {
  const shape = new THREE.SphereGeometry(1, 22, 14);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const lumps = 1 + 0.06 * Math.sin(x * 4 + z * 3) + 0.05 * Math.sin(z * 6 - y * 4);
    points.setXYZ(i, x * wide * lumps, y * tall * lumps, z * deep * lumps);
  }
  shape.computeVertexNormals();
  shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(points.count * 3).fill(pale), 3));
  return new THREE.Mesh(shape, cottonSnow());
}

function boot(): THREE.Group {
  const group = new THREE.Group();
  const side: [number, number][] = [[-0.13, 0.04], [0.27, 0.04], [0.3, 0.1], [0.24, 0.17], [0.09, 0.2], [0.075, 0.42], [-0.12, 0.42]];
  put(group, cut(side, 0.17, palette.russet, true), [0, 0, 0]);
  put(group, box(0.44, 0.045, 0.2, card(palette.shade)), [0.07, 0.025, 0]);
  put(group, box(0.24, 0.05, 0.23, card(palette.tyre)), [-0.02, 0.4, 0]);
  for (const y of [0.22, 0.28, 0.34]) put(group, rod(0.13, 0.011, card(palette.yarn)), [0.095, y, 0], [Math.PI / 2, 0, y * 3]);
  return group;
}

function cabbage(): THREE.Group {
  const group = new THREE.Group();
  put(group, ball(0.19, 0x8fa888, 0.94), [0, 0.18, 0]);
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 8, 0, 1.7, 0.35, 1.7), card(i % 2 ? 0x6f8d72 : 0x86a27c));
    put(group, leaf, [Math.cos(angle) * 0.015, 0.175 - (i % 3) * 0.012, Math.sin(angle) * 0.015], [0.12, angle, 0.1]);
  }
  put(group, rod(0.06, 0.045, card(palette.sprout)), [0, 0.02, 0]);
  return group;
}

function sock(): THREE.Group {
  const group = new THREE.Group();
  // Drawn hanging by its cuff, with the toe out to one side.
  const shape: [number, number][] = [[-0.075, 0], [0.075, 0], [0.08, -0.26], [0.23, -0.33], [0.24, -0.42], [0.16, -0.46], [-0.02, -0.42], [-0.08, -0.33]];
  put(group, cut(shape, 0.07, palette.yarn, true), [0, 0, 0]);
  put(group, box(0.17, 0.07, 0.095, card(palette.paleWood)), [0, -0.035, 0]);
  put(group, box(0.17, 0.035, 0.09, card(palette.paleWood)), [0, -0.13, 0]);
  put(group, ball(0.065, palette.paleWood), [0.195, -0.385, 0]).scale.z = 0.8;
  return group;
}

/** A sock in the tower lies down. */
function sockLying(): THREE.Group {
  const group = new THREE.Group();
  put(group, sock(), [-0.06, 0.08, -0.22], [Math.PI / 2, 0, 0]);
  return group;
}

function snowmansHead(): THREE.Group {
  const group = new THREE.Group();
  put(group, ball(0.24, palette.farSnow, 0.94), [0, 0.22, 0]);
  const coal = palette.shade;
  for (const x of [-0.085, 0.085]) put(group, ball(0.028, coal), [x, 0.28, 0.215]);
  put(group, new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 7), card(palette.pumpkin)), [0, 0.22, 0.33], [Math.PI / 2 + 0.1, 0, 0]);
  for (let i = -2; i <= 2; i++) put(group, ball(0.016, coal), [i * 0.042, 0.115 + i * i * 0.011, 0.215]);
  // Somebody's flowerpot.
  put(group, turned([[0, 0.17], [0.12, 0.17], [0.125, 0.165], [0.16, 0.02], [0.185, 0.02], [0.185, -0.03], [0.15, -0.03]], palette.farRed), [0.01, 0.43, -0.02], [-0.08, 0, 0.1]);
  return group;
}

/** The two balls that stay behind. */
export function buildSnowman(): THREE.Group {
  const group = new THREE.Group();
  put(group, lump(0.46, 0.4, 0.44), [0, 0.3, 0]);
  put(group, lump(0.34, 0.3, 0.33), [0, 0.8, 0]);
  const bark = card(palette.farBark);
  for (const side of [-1, 1]) {
    put(group, rod(0.62, 0.02, bark), [side * 0.5, 1, 0], [0, 0, -side * 1.05]);
    for (const fork of [-0.4, 0.5]) put(group, rod(0.17, 0.014, bark), [side * 0.78, 1.16 + fork * 0.04, 0], [0, 0, -side * (1.05 + fork)]);
  }
  for (const y of [0.72, 0.86]) put(group, ball(0.03, palette.shade), [0, y, 0.33]);
  return group;
}

function teapot(): THREE.Group {
  const group = new THREE.Group();
  const blue = palette.doorBlue;
  put(group, turned([[0, 0.01], [0.1, 0.01], [0.17, 0.07], [0.19, 0.14], [0.15, 0.22], [0.09, 0.25], [0, 0.25]], blue), [0, 0, 0]);
  put(group, turned([[0.1, 0], [0.09, 0.03], [0.03, 0.055], [0, 0.055]], palette.doorTrim), [0, 0.245, 0]);
  put(group, ball(0.026, palette.yarn), [0, 0.32, 0]);
  put(group, new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.14, 0.1, 0), new THREE.Vector3(0.27, 0.1, 0), new THREE.Vector3(0.3, 0.25, 0)), 10, 0.032, 8), card(blue)), [0, 0, 0]);
  put(group, new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 7, 16), card(blue)), [-0.2, 0.15, 0]);
  return group;
}

function reel(): THREE.Group {
  const group = new THREE.Group();
  const wood = card(palette.balsa);
  for (const y of [0.025, 0.335]) put(group, new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 24), wood), [0, y, 0]);
  const thread = turned(Array.from({ length: 23 }, (_, i) => [0.135 + (i % 2) * 0.012, 0.05 + i * 0.0118]), palette.nightLow, 20);
  put(group, thread, [0, 0, 0]);
  return group;
}

function pie(): THREE.Group {
  const group = new THREE.Group();
  put(group, turned([[0, 0], [0.22, 0], [0.3, 0.075], [0.325, 0.075]], palette.pin), [0, 0, 0]);
  put(group, turned([[0.3, 0.075], [0.27, 0.105], [0.1, 0.13], [0, 0.13]], palette.balsa), [0, 0, 0]);
  for (const angle of [0, 1.05, 2.1]) put(group, box(0.52, 0.018, 0.045, card(palette.cardboard)), [0, 0.128, 0], [0, angle, 0]);
  return group;
}

function book(): THREE.Group {
  const group = new THREE.Group();
  put(group, box(0.42, 0.018, 0.32, card(palette.barnRed)), [0, 0.01, 0]);
  put(group, box(0.39, 0.09, 0.29, card(palette.tagPaper)), [0.006, 0.062, 0]);
  put(group, box(0.42, 0.018, 0.32, card(palette.barnRed)), [0, 0.115, 0]);
  put(group, box(0.018, 0.12, 0.32, card(palette.barnRed)), [-0.205, 0.062, 0]);
  put(group, box(0.17, 0.006, 0.09, card(palette.paleWood)), [0.02, 0.127, 0.02]);
  return group;
}

const builds: Record<Exclude<Kind, 'pearl'>, () => THREE.Object3D> = {
  potato: () => {
    const group = new THREE.Group();
    put(group, buildPotato(), [0, 0.2, 0], [0.1, 0.5, 0.08]).scale.setScalar(0.8);
    return group;
  },
  boot, cabbage, teapot, reel, pie, book,
  sock: sockLying,
  snowman: snowmansHead,
  doorknob: () => buildDoorknob({ position: [0, 0, 0], height: 0.24, radius: 0.13 }).group,
  bucket: () => buildPail({ position: [0, 0, 0], height: 0.42, radius: 0.24 }),
  pumpkin: () => buildPumpkin(0.29, 0.42),
  tire: () => buildTire(0.4, 0.22),
};

/** One thing, its foot at the origin. Pearl is a puppet and comes from elsewhere. */
export const buildThing = (kind: Exclude<Kind, 'pearl'>): THREE.Mesh => paler(glued(builds[kind]()));
export const buildHangingSock = (): THREE.Mesh => paler(glued(sock()));
/** What can be taken stands out from what can only be run into. */
function paler(thing: THREE.Mesh): THREE.Mesh {
  (thing.material as THREE.MeshStandardMaterial).color.setScalar(1.75);
  return thing;
}

export function buildStump(): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(0.36, 0.44, 0.62, 18, 4);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const angle = Math.atan2(points.getZ(i), points.getX(i));
    const bulge = 1 + 0.05 * Math.sin(angle * 9) + (points.getY(i) < -0.2 ? 0.16 * Math.max(0, Math.sin(angle * 4)) : 0);
    points.setXYZ(i, points.getX(i) * bulge, points.getY(i), points.getZ(i) * bulge);
  }
  shape.computeVertexNormals();
  put(group, new THREE.Mesh(shape, card(palette.farBark)), [0, 0.2, 0]);
  for (const [size, color, up] of [[0.34, palette.balsa, 0], [0.24, palette.farBark, 0.004], [0.21, palette.balsa, 0.008], [0.11, palette.farBark, 0.012], [0.08, palette.balsa, 0.016]]) {
    put(group, new THREE.Mesh(new THREE.CylinderGeometry(size, size, 0.02, 20), card(color)), [0.01, 0.51 + up, 0]);
  }
  const wood = glued(group);
  const all = new THREE.Group();
  all.add(wood);
  put(all, lump(0.27, 0.1, 0.22), [-0.12, 0.53, -0.08]);
  return all;
}

export function buildLog(half: number): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.21;
  const shape = new THREE.CylinderGeometry(radius * 0.92, radius, half * 2, 18, 12);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const bump = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 9 + y * 2) + 0.05 * Math.sin(y * 4);
    points.setXYZ(i, x * bump, y, z * bump);
  }
  shape.computeVertexNormals();
  put(group, new THREE.Mesh(shape, card(palette.farBark)), [0, 0.16, 0], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) put(group, new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.02, 18), card(palette.balsa)), [side * half, 0.16, 0], [0, 0, Math.PI / 2]);
  put(group, rod(0.3, 0.05, card(palette.farBark)), [half * 0.45, 0.4, 0], [0.3, 0, -0.5]);
  const all = new THREE.Group();
  all.add(glued(group));
  put(all, lump(half * 0.42, 0.075, 0.15), [-half * 0.4, 0.35, 0]);
  put(all, lump(half * 0.16, 0.06, 0.13), [half * 0.75, 0.34, 0]);
  return all;
}

export function buildPost(tall: number): THREE.Group {
  const group = new THREE.Group();
  put(group, box(0.17, tall + 0.3, 0.17, card(palette.farWood)), [0, tall / 2 - 0.15, 0], [0, 0.2, 0.03]);
  // A strip of red cloth, so that nobody runs into it who is looking.
  put(group, box(0.21, 0.09, 0.21, card(palette.yarn)), [0, tall * 0.78, 0], [0, 0.2, 0.03]);
  put(group, box(0.05, 0.3, 0.02, card(palette.yarn)), [0.11, tall * 0.66, 0.08], [0.2, 0, 0.25]);
  const all = new THREE.Group();
  all.add(glued(group));
  put(all, lump(0.13, 0.08, 0.13), [0, tall + 0.02, 0]);
  return all;
}

/** A washing line right across the track, `high` being where a sock hangs from it at `x`. */
export function buildLine(half: number, high: number): THREE.Mesh {
  const group = new THREE.Group();
  const top = high + 0.62;
  for (const side of [-1, 1]) {
    put(group, rod(top + 0.8, 0.055, card(palette.farWood)), [side * half, top / 2 - 0.2, 0], [0, 0, side * 0.05]);
    put(group, box(0.42, 0.06, 0.06, card(palette.farWood)), [side * half, top - 0.03, 0]);
  }
  const yarn = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-half, top, 0), new THREE.Vector3(0, top - 0.34, 0), new THREE.Vector3(half, top, 0)), 24, 0.014, 5);
  put(group, new THREE.Mesh(yarn, card(palette.paleWood)), [0, 0, 0]);
  return glued(group);
}

/** How far below the top the yarn hangs at `x`. */
export const sags = (x: number, half: number): number => 0.17 * (1 - (x / half) ** 2);

/** How far the scoop's grip is from the middle of the pan, forward and up. */
export const GRIP = { ahead: 1.32, up: 0.86 };
/**
 * The grain scoop, sat in and ridden handle first, as everybody does. It points along +z.
 * One sheet of tin, bent up at the sides and at the front.
 */
export function buildScoop(): THREE.Group {
  const pan = new THREE.PlaneGeometry(1, 1, 24, 24);
  const points = pan.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [across, along] = [points.getX(i) * 2, points.getY(i) + 0.5];
    const narrow = 1 - 0.2 * THREE.MathUtils.smoothstep(along, 0.6, 1);
    const front = THREE.MathUtils.smoothstep(along, 0.68, 1);
    const ridge = 0.006 * Math.cos(across * 12) * (1 - front);
    points.setXYZ(i, across * 0.44 * narrow, 0.035 + 0.22 * Math.abs(across) ** 4 * (0.6 + 0.4 * along) + 0.24 * front ** 1.6 + ridge, -0.52 + along * 1.1);
  }
  pan.computeVertexNormals();
  const tin = new THREE.MeshStandardMaterial({ color: 0x77758c, map: stillPaper(), roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(pan, tin));
  const handle = new THREE.Group();
  const [from, to] = [new THREE.Vector3(0, 0.2, 0.5), new THREE.Vector3(0, GRIP.up - 0.06, GRIP.ahead - 0.1)];
  const way = to.clone().sub(from);
  const shaft = rod(way.length(), 0.034, card(palette.balsa));
  shaft.position.copy(from).addScaledVector(way, 0.5);
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  const socket = rod(0.24, 0.05, card(palette.pin));
  socket.position.copy(from).addScaledVector(way, 0.08);
  socket.quaternion.copy(shaft.quaternion);
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 7, 18, Math.PI), card(palette.pin));
  grip.position.copy(to);
  grip.quaternion.copy(shaft.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI)));
  grip.position.addScaledVector(way.clone().normalize(), 0.1);
  handle.add(shaft, socket, grip);
  put(handle, rod(0.24, 0.026, card(palette.yarn)), [0, GRIP.up + 0.005, GRIP.ahead - 0.015], [0, 0, Math.PI / 2]);
  group.add(glued(handle));
  return group;
}

export const tallOf = (kind: Kind): number => sizes[kind].tall;

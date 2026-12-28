import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { palette } from '../../light/palette';
import { card } from '../craft';
import { cottonSnow, layCotton } from '../yard/cotton';
import { CELL, HALF_WIDTH, LANES, type Course, type DitchLight } from './ditchLight';

/** What the ditch is made of: blue card under plastic wrap, with torn cotton heaped along it and on top. */

/** Above the flat snow: the ice, the light painted under it, and the top of the banks. */
const ICE = 0.02;
const LIT = 0.046;
const BANK = 0.15;
/** How far out the banks reach, and how far their crest is from the middle. */
const REACH = 1.15;
const CREST = 0.68;
/** Light shows through the snow this far past where it is stopped. That is where to scratch. */
const SEEPS = 1;

/** A strip laid along the ditch. `across` are its lines, from left to right, and it goes on past both ends by `past`. */
function strip(course: Course, across: number[], past: number, fine: number): { shape: THREE.BufferGeometry; alongs: number[]; } {
  const count = Math.round((course.long + past * 2) / fine);
  const alongs = Array.from({ length: count + 1 }, (_, i) => -past + ((course.long + past * 2) * i) / count);
  const points = new Float32Array(alongs.length * across.length * 3);
  const index: number[] = [];
  alongs.forEach((along, i) => across.forEach((aside, j) => {
    const { x, z } = course.beside(along, aside);
    const here = i * across.length + j;
    points.set([x, 0, z], here * 3);
    if (i && j) index.push(here - across.length - 1, here - across.length, here, here - across.length - 1, here, here - 1);
  }));
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  shape.setIndex(index);
  return { shape, alongs };
}

const lines = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

/** How far a place is past the end of the ice, so that both ends are round. */
const pastEnd = (along: number, long: number) => Math.max(0, -along, along - long);

const waves = (x: number, z: number) => Math.sin(x * 5.1 + z * 2.3) * Math.sin(z * 4.3 - x * 1.9 + 1) * 0.6 + Math.sin(x * 11.3 - z * 7.7) * Math.sin(z * 12.1 + x * 3) * 0.4;

/** The ice, crumpled a little, as plastic wrap always is. */
export function buildIce(course: Course): THREE.Mesh {
  const across = lines(-HALF_WIDTH - 0.14, HALF_WIDTH + 0.14, 13);
  const { shape } = strip(course, across, 0.3, 0.09);
  const points = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  const colors = new Float32Array(points.count * 3);
  const [deep, pale] = [new THREE.Color(0x5f86cf), new THREE.Color(0xc4dcff)];
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [points.getX(i), points.getZ(i)];
    const crumple = Math.abs(Math.sin(x * 7 + z * 3.1 + Math.sin(z * 5) * 1.4)) * Math.abs(Math.sin(z * 8.3 - x * 4));
    points.setY(i, ICE + crumple * 0.014);
    uv.setXY(i, x * 0.8, z * 0.8);
    // Brushed on, paler towards the edges.
    const edge = Math.abs(across[i % across.length]) / HALF_WIDTH;
    color.lerpColors(deep, pale, THREE.MathUtils.clamp(0.2 + 0.45 * edge ** 3 + waves(x * 0.6, z * 0.6) * 0.4 + crumple * 0.35, 0, 1)).toArray(colors, i * 3);
  }
  shape.computeVertexNormals();
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const wrap = card(0xffffff);
  wrap.vertexColors = true;
  wrap.roughness = 0.24;
  const mesh = new THREE.Mesh(shape, wrap);
  mesh.receiveShadow = true;
  return mesh;
}

/** The light in the ice: a painted glow, not a lamp. */
export class IceGlow {
  readonly mesh: THREE.Mesh;
  private readonly alongs: number[];
  private readonly across = lines(-HALF_WIDTH - 0.12, HALF_WIDTH + 0.12, 15);
  private shown = '';

  constructor(course: Course) {
    const { shape, alongs } = strip(course, this.across, 0.28, 0.09);
    this.alongs = alongs;
    const points = shape.getAttribute('position');
    const colors = new Float32Array(points.count * 4);
    const [core, amber] = [new THREE.Color(0xffa873), new THREE.Color(0xf07a3c)];
    const color = new THREE.Color();
    for (let i = 0; i < points.count; i++) {
      points.setY(i, LIT);
      const [x, z] = [points.getX(i), points.getZ(i)];
      const edge = Math.abs(this.across[i % this.across.length]) / HALF_WIDTH;
      color.lerpColors(core, amber, THREE.MathUtils.smoothstep(edge + waves(x, z) * 0.22, 0.02, 0.42));
      // Creases in the wrap, some bright and some dull.
      const crease = Math.abs(Math.sin(x * 9 + z * 4.1 + Math.sin(z * 6) * 1.7));
      color.multiplyScalar(0.84 + 0.3 * crease ** 6 + waves(z * 1.3, x * 1.3) * 0.12).toArray(colors, i * 4);
    }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    this.mesh.renderOrder = 1;
  }

  /** `level` is the flame's, so the ice flickers with it. */
  update({ from, to, glow, course: { long } }: Pick<DitchLight, 'from' | 'to' | 'glow' | 'course'>, level: number): void {
    // Where nothing stops it, it fills the ice to the very end.
    if (from < 0.05) from = -1;
    if (to > long - 0.05) to = long + 1;
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = glow * (0.8 + (level - 1) * 0.5);
    this.mesh.visible = glow > 0;
    const now = `${from.toFixed(3)} ${to.toFixed(3)}`;
    if (now === this.shown) return;
    this.shown = now;
    const color = this.mesh.geometry.getAttribute('color');
    this.alongs.forEach((along, i) => {
      const inside = THREE.MathUtils.smoothstep(Math.min(along - from + 0.25, to + 0.12 - along), 0, 0.3);
      this.across.forEach((aside, j) => {
        const edge = Math.abs(aside) / HALF_WIDTH;
        color.setW(i * this.across.length + j, inside * (1 - 0.35 * edge ** 4));
      });
    });
    color.needsUpdate = true;
  }
}

/** The banks along the ditch and the snow that lies on it, in one sheet of cotton that sinks where she scratches. */
export class DitchSnow {
  readonly mesh: THREE.Mesh;
  private readonly alongs: number[];
  private readonly across = lines(-REACH, REACH, 31);
  private readonly rest: Float32Array;
  private changes = -1;
  private seen = NaN;
  private shown = '';

  constructor(private readonly course: Course) {
    const { shape, alongs } = strip(course, this.across, REACH, 0.09);
    this.alongs = alongs;
    layCotton(shape);
    const points = shape.getAttribute('position');
    this.rest = new Float32Array(points.count);
    for (let i = 0; i < points.count; i++) this.rest[i] = waves(points.getX(i), points.getZ(i));
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(points.count * 3).fill(1), 3));
    this.mesh = new THREE.Mesh(shape, cottonSnow());
    this.mesh.receiveShadow = true;
  }

  /** How deep the snow lies here, evened out between the squares. */
  private depth({ snow, count }: DitchLight, along: number, aside: number): number {
    const at = (i: number, lane: number) => snow[Math.min(count - 1, Math.max(0, i)) * LANES + Math.min(LANES - 1, Math.max(0, lane))];
    const [u, v] = [along / CELL - 0.5, (aside / HALF_WIDTH / 2 + 0.5) * LANES - 0.5];
    const [i, lane] = [Math.floor(u), Math.floor(v)];
    const { lerp } = THREE.MathUtils;
    return lerp(lerp(at(i, lane), at(i, lane + 1), v - lane), lerp(at(i + 1, lane), at(i + 1, lane + 1), v - lane), u - i);
  }

  update(light: DitchLight): void {
    const { shape, long } = { shape: this.mesh.geometry, long: this.course.long };
    if (light.changes !== this.changes || light.shown - light.shownFrom !== this.seen) {
      this.changes = light.changes;
      this.seen = light.shown - light.shownFrom;
      const points = shape.getAttribute('position');
      this.alongs.forEach((along, i) => {
        const past = pastEnd(along, long);
        const thin = veil(light, along);
        this.across.forEach((aside, j) => {
          const here = i * this.across.length + j;
          const out = Math.hypot(past, aside);
          // Down to the flat snow outside, and to under the ice inside.
          const outside = THREE.MathUtils.smoothstep(REACH - out, 0, REACH - CREST);
          const inside = THREE.MathUtils.smoothstep(out, HALF_WIDTH - 0.08, CREST);
          const bank = BANK * (1 + this.rest[here] * 0.35) * outside;
          const open = THREE.MathUtils.lerp(-0.05, bank, inside);
          const deep = this.depth(light, along, aside);
          const buried = (BANK + 0.05) * (1 + this.rest[here] * 0.3) * outside;
          // Past its banks the sheet dives out of the way, in case the snow has melted there.
          if (out > REACH && along > long) points.setY(here, -0.4);
          else {
            const bare = THREE.MathUtils.lerp(open, buried, THREE.MathUtils.smoothstep(deep, 0, 1)) - 0.012 * (1 - outside);
            // Under thin snow nothing shows but snow.
            const hidden = 0.075 * THREE.MathUtils.smoothstep(REACH - out, 0, 0.7) - 0.012 * (1 - outside);
            points.setY(here, THREE.MathUtils.lerp(bare, hidden, thin));
          }
        });
      });
      points.needsUpdate = true;
      shape.computeVertexNormals();
      this.shown = '';
    }
    const now = `${light.from.toFixed(2)} ${light.to.toFixed(2)} ${light.glow.toFixed(2)}`;
    if (now === this.shown) return;
    this.shown = now;
    // Lit from below: along the banks, and a little way in under the drift that stops it.
    const color = shape.getAttribute('color');
    this.alongs.forEach((along, i) => {
      const beyond = Math.max(0, light.from - along, along - light.to);
      const near = light.glow * (1 - THREE.MathUtils.smoothstep(beyond, 0, SEEPS));
      const pale = THREE.MathUtils.lerp(0.86, 0.8, veil(light, along));
      this.across.forEach((aside, j) => {
        const lit = near * (1 - THREE.MathUtils.smoothstep(Math.abs(aside), 0.3, 1.05));
        color.setXYZ(i * this.across.length + j, pale + lit * 1.5, pale + lit * 0.42, pale - lit * 0.3);
      });
    });
    color.needsUpdate = true;
  }
}

/** How much of the thin snow is still there: 1 where nobody can tell that there is a ditch. */
const veil = ({ shown, shownFrom }: DitchLight, along: number) => THREE.MathUtils.smoothstep(along - shown, -0.45, 0.35) * THREE.MathUtils.smoothstep(shownFrom - along, -0.45, 0.35);

/** How high Maude stands beside or on the ditch, above the flat snow. */
export function standing(light: DitchLight, spot: { x: number; z: number }): number {
  const { along, away } = light.course.nearest(spot);
  const thin = veil(light, along);
  if (thin > 0.99) return 0.06 * THREE.MathUtils.smoothstep(REACH - away, 0, 0.7);
  return away >= REACH ? 0 : THREE.MathUtils.smoothstep(REACH - away, 0, 0.5) * 0.09 * THREE.MathUtils.smoothstep(away, 0.2, CREST);
}

/** The straw that blocks the ditch, tied in the middle. Its origin is the point she grips. */
export const STRAW_HEIGHT = 0.5;
export function buildStraw(): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(57);
  const count = 70;
  const straws = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.012, 1, 5), card(palette.straw), count);
  const one = new THREE.Object3D();
  const [from, to, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [way, out] = [rand() * Math.PI * 2, Math.sqrt(rand())];
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    // Spread at both ends, gathered where the yarn is.
    const [low, high] = [0.05 + out * 0.17, 0.02 + out * 0.13];
    from.set(sin * low, -STRAW_HEIGHT, cos * low);
    to.set(-sin * high + (rand() - 0.5) * 0.06, 0.02 + rand() * 0.13, -cos * high);
    one.position.copy(from).add(to).multiplyScalar(0.5);
    one.scale.set(1, from.distanceTo(to), 1);
    one.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
    one.updateMatrix();
    straws.setMatrixAt(i, one.matrix);
    straws.setColorAt(i, color.setScalar(1.05 + rand() * 0.6));
  }
  const yarn = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.017, 7, 18).rotateX(Math.PI / 2), card(palette.yarn));
  yarn.position.y = -0.17;
  group.add(straws, yarn);
  return group;
}

/** A ring of plaited straw, the size of a lantern, where the ditch begins. */
export function buildMat(): THREE.Group {
  const group = new THREE.Group();
  for (const [radius, thick, turn] of [[0.27, 0.03, 0], [0.215, 0.026, 0.4], [0.16, 0.026, 1]]) {
    const shape = new THREE.TorusGeometry(radius, thick, 7, 34).rotateX(-Math.PI / 2);
    const points = shape.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const around = Math.atan2(points.getX(i), points.getZ(i));
      const plait = 1 + 0.035 * Math.sin(around * 14 + turn * 9);
      points.setXYZ(i, points.getX(i) * plait, points.getY(i) * (0.7 + 0.3 * Math.sin(around * 14 + turn)), points.getZ(i) * plait);
    }
    shape.computeVertexNormals();
    group.add(new THREE.Mesh(shape, card(palette.straw)));
  }
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2), card(palette.cardboard));
  group.add(base);
  group.position.y = 0.05;
  return group;
}

/** A frog of green felt, asleep in the middle of a stroke. He opens his eyes when it gets light. */
export function buildFrog(): { group: THREE.Group; look(open: boolean): void } {
  const group = new THREE.Group();
  const skin = card(0xa9bd8c);
  const dark = card(palette.shade);
  const white = card(palette.tagPaper);
  const lay = (points: [number, number][], y: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    mesh.renderOrder = 2;
    group.add(mesh);
  };
  // Seen from above, swimming towards +z.
  for (const side of [-1, 1]) {
    lay([[side * 0.03, -0.09], [side * 0.15, -0.17], [side * 0.09, -0.24], [side * 0.17, -0.34], [side * 0.12, -0.35], [side * 0.045, -0.25], [side * 0.09, -0.18], [side * 0.02, -0.13]], 0, skin);
    lay([[side * 0.06, 0.03], [side * 0.15, 0.08], [side * 0.19, 0.03], [side * 0.17, 0.12], [side * 0.05, 0.08]], 0, skin);
  }
  lay([[0, -0.14], [0.07, -0.1], [0.085, 0], [0.075, 0.09], [0.045, 0.15], [0, 0.165], [-0.045, 0.15], [-0.075, 0.09], [-0.085, 0], [-0.07, -0.1]], 0.001, skin);
  const eyes = [-1, 1].map((side) => {
    const [open, shut] = [new THREE.Group(), new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.01).rotateX(-Math.PI / 2), dark)];
    const ball = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14).rotateX(-Math.PI / 2), white);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.014, 10).rotateX(-Math.PI / 2), dark);
    pupil.position.y = 0.001;
    open.add(ball, pupil);
    for (const eye of [open, shut]) {
      eye.position.set(side * 0.055, 0.003, 0.09);
      eye.traverse((piece) => (piece.renderOrder = 3));
      group.add(eye);
    }
    return { open, shut };
  });
  const look = (wide: boolean) => {
    for (const { open, shut } of eyes) [open.visible, shut.visible] = [wide, !wide];
  };
  look(false);
  return { group, look };
}


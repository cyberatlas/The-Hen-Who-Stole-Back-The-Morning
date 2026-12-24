import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import { placedAt, seenFrom, type Ground, type Solid, type Spot } from '../../core/collide';
import { palette } from '../../light/palette';
import { felt } from '../../puppet/craft';
import type { Prop } from '../../puppet/prop';
import { POSES_PER_SECOND } from '../../puppet/stepper';
import { card, rod } from '../craft';
import { snowTop } from './ground';
import { errand } from './layout';
import { buildMonster, monsterShadow, picture } from './monster';

/** A shadow this many times the monster's own size is more than any hen would walk up to. */
export const TOO_BIG = 1.7;
const BIGGEST = 5;
/** How far a lantern lights the sheet: fully, and not at all. */
const LIGHTS = { fully: 2.5, never: 8.5 };
/** Below this the sheet is too dark to make anything out. */
const DIM = 0.22;
/** Seconds for the rake to fall over, and how far. */
const FALLS = 0.75;
const LIES = 1.5;

/** How a flame at some spot throws the monster on the sheet. All in the washing line's own measurements. */
export interface Throw {
  /** How brightly the sheet is lit, from 0 to 1. */
  light: number;
  /** How many times bigger than itself it looks. 0 when no shadow falls on the sheet. */
  size: number;
}

export function thrownFrom(flame: Spot): Throw {
  const { sheet, rake } = errand.washing;
  const away = Math.hypot(flame.x - sheet.x, flame.z);
  // Behind the sheet it lights the wrong side.
  const light = flame.z <= 0.05 ? 0 : 1 - THREE.MathUtils.smoothstep(away, LIGHTS.fully, LIGHTS.never);
  const before = flame.z - rake.z;
  if (light === 0 || before <= 0.02) return { light, size: 0 };
  const size = Math.min(BIGGEST, flame.z / before);
  // From far to one side it falls past the sheet's edge.
  const middle = flame.x + (rake.x - flame.x) * size;
  return { light, size: Math.abs(middle - sheet.x) > sheet.width / 2 + 0.6 * size ? 0 : size };
}

/**
 * The washing line: a frozen bedsheet, a sock, and a monster's shadow. The closer the
 * lantern comes to the rake, the bigger the monster. From further back it is only a rake.
 */
export class Washing implements Fixture {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  readonly gripHeight: number;
  readonly reach = 1.25;
  /** What the lantern makes of it at the moment. */
  thrown: Throw = { light: 0, size: 0 };
  /** True once she has pecked it over. */
  unmasked = false;
  /** How often she has reached for it while it was too big. */
  scares = 0;
  /** The mouth of the sock, in the world. */
  readonly sock: THREE.Vector3;
  private readonly at: Spot;
  private readonly monster = buildMonster();
  private readonly shadow = monsterShadow();
  private readonly glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly body: Solid;
  private sinceTouched = 100;
  private readonly map = new THREE.Matrix3();
  private readonly lean = new THREE.Matrix3();

  constructor(doorway: Spot, private readonly ground: Ground) {
    const { at: [x, z], turn, sheet, sock, rake, halfWidth, line } = errand.washing;
    this.at = { x: doorway.x + x, z: doorway.z + z };
    const foot = snowTop(x, z);
    this.group.position.set(this.at.x, foot, this.at.z);
    this.group.rotation.y = turn;

    const wood = card(palette.farWood);
    for (const side of [-1, 1]) {
      const here = placedAt({ x: side * halfWidth, z: 0 }, { x, z }, turn);
      const post = rod(line + 0.4, 0.05, wood);
      post.position.set(side * halfWidth, snowTop(here.x, here.z) - foot + line / 2 - 0.1, 0);
      post.rotation.z = side * -0.035;
      const arm = rod(0.5, 0.032, wood);
      arm.position.set(side * halfWidth, line - 0.02, 0);
      arm.rotation.x = Math.PI / 2;
      this.group.add(post, arm);
    }
    const sag = (across: number) => line - 0.07 * (1 - (across / halfWidth) ** 2);
    const string = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
      const across = ((i / 8) * 2 - 1) * halfWidth;
      return new THREE.Vector3(across, sag(across), 0);
    }));
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(string, 24, 0.012, 5), card(palette.paleWood)));

    const cloth = linen(sag);
    const linenCard = card(palette.farSnow);
    linenCard.side = THREE.DoubleSide;
    this.group.add(new THREE.Mesh(cloth, linenCard));
    // The lantern's light on the sheet is painted on, with the monster left out of it.
    const lit = cloth.clone().translate(0, 0, 0.012);
    lit.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lit.getAttribute('position').count * 3), 3));
    this.glow = new THREE.Mesh(lit, new THREE.MeshBasicMaterial({ map: this.shadow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.group.add(this.glow);

    const peg = card(palette.balsa);
    for (const across of [sheet.x - sheet.width / 2 + 0.1, sheet.x, sheet.x + sheet.width / 2 - 0.1, sock.x - 0.055, sock.x + 0.055, ...sock.gone]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.05), peg);
      mesh.position.set(across, sag(across) - 0.015, 0);
      mesh.rotation.z = Math.sin(across * 9) * 0.08;
      this.group.add(mesh);
    }
    const woollen = knittedSock();
    woollen.position.set(sock.x, sag(sock.x) - 0.04, 0);
    this.group.add(woollen);
    this.sock = this.toWorld({ x: sock.x, z: 0.05 }, foot + sag(sock.x) + 0.02);

    this.spot = placedAt(rake, this.at, turn);
    this.monster.position.set(rake.x, snowTop(this.spot.x - doorway.x, this.spot.z - doorway.z) - foot, rake.z);
    this.group.add(this.monster);
    this.gripHeight = foot + this.monster.position.y + 0.6;

    this.body = { kind: 'circle', ...this.spot, radius: 0.16 };
    ground.solids.push(this.body, { kind: 'turned', ...this.at, halfWidth: halfWidth + 0.05, halfDepth: 0.07, turn });
    this.show();
  }

  /** In the dark nobody would find it. With a full beak, a peck still means putting down what is in it. */
  answers(holding: Thing | null): boolean {
    return !this.unmasked && holding === null && this.thrown.light > DIM && this.sinceTouched > 1;
  }

  /** She won't, while it fills the sheet. */
  refuses(): boolean {
    return this.thrown.size > TOO_BIG;
  }

  peck(): boolean {
    this.sinceTouched = 0;
    if (this.refuses()) this.scares += 1;
    else {
      this.unmasked = true;
      const { solids } = this.ground;
      solids.splice(solids.indexOf(this.body), 1);
    }
    return false;
  }

  /** The middle of the sheet, in the world. */
  get middle(): Spot {
    return placedAt({ x: errand.washing.sheet.x, z: 0 }, this.at, errand.washing.turn);
  }

  /** True while the monster is up and she is on the side where it shows. */
  worthALook(from: Spot): boolean {
    return !this.unmasked && this.seen && seenFrom(from, this.at, errand.washing.turn).z > 0;
  }

  /** Whether anything can be made out by the light there is. */
  get seen(): boolean {
    return this.thrown.light > DIM;
  }

  update(lantern: Prop, seconds: number, level: number): void {
    this.sinceTouched += seconds;
    const flame = seenFrom(lantern.spot, this.at, errand.washing.turn);
    this.thrown = thrownFrom(flame);
    this.show(flame, lantern.gripHeight - 0.35 - this.group.position.y, level);
  }

  private show(flame: Spot = { x: 0, z: 0 }, height = 0.2, level = 1): void {
    const { sheet, rake, line } = errand.washing;
    // It falls and trembles in poses, like everything else on the table.
    const time = Math.floor(this.sinceTouched * POSES_PER_SECOND) / POSES_PER_SECOND;
    const pitch = this.unmasked ? -LIES * Math.min(1, time / FALLS) ** 2 : 0;
    const roll = this.unmasked ? 0 : 0.13 * Math.exp(-time * 2.6) * Math.sin(time * 17);
    this.monster.rotation.set(pitch, 0, roll);

    const { light, size } = this.thrown;
    const flameY = THREE.MathUtils.clamp(height, 0.1, 0.42);
    const shrink = size === 0 ? 1 : 1 / size;
    // From a place on the sheet, back along the light to the rake's own plane, and from there to the picture.
    const bottom = line - sheet.height;
    const left = sheet.x - sheet.width / 2;
    const [px, py] = [flame.x + (left - flame.x) * shrink - rake.x, flameY + (bottom - flameY) * shrink - this.monster.position.y];
    this.map.set(sheet.width * shrink, 0, px, 0, sheet.height * shrink, py, 0, 0, 1);
    const [cos, sin] = [Math.cos(roll), Math.sin(roll)];
    const flat = Math.max(0.02, Math.cos(pitch));
    this.map.premultiply(this.lean.set(cos, sin, 0, -sin, cos, 0, 0, 0, 1));
    // With no shadow it looks at a corner of the picture, where there is only light.
    if (size === 0) this.map.set(0, 0, -picture.width, 0, 0, 0, 0, 0, 1);
    this.map.premultiply(this.lean.set(1 / picture.width, 0, 0.5, 0, 1 / (picture.height * flat), -picture.bottom / picture.height, 0, 0, 1));
    this.shadow.matrix.copy(this.map);

    const points = this.glow.geometry.getAttribute('position');
    const colors = this.glow.geometry.getAttribute('color') as THREE.BufferAttribute;
    const warm = GLOW;
    for (let i = 0; i < points.count; i++) {
      const off = Math.hypot(points.getX(i) - flame.x, points.getY(i) - flameY, flame.z);
      const strength = (light * level * 1.15) / (1 + (off / 3.4) ** 2);
      colors.setXYZ(i, warm.r * strength, warm.g * strength, warm.b * strength);
    }
    colors.needsUpdate = true;
  }

  private toWorld(spot: Spot, y: number): THREE.Vector3 {
    const { x, z } = placedAt(spot, this.at, errand.washing.turn);
    return new THREE.Vector3(x, y, z);
  }
}

const GLOW = new THREE.Color(palette.amber);

/** A bedsheet, frozen in the shape the wind last gave it. */
function linen(sag: (across: number) => number): THREE.BufferGeometry {
  const { sheet } = errand.washing;
  const shape = new THREE.PlaneGeometry(sheet.width, sheet.height, 32, 18);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [points.getX(i), points.getY(i)];
    const down = 0.5 - y / sheet.height;
    const fold = Math.sin(x * 5.2 + 0.6) * 0.035 + Math.sin(x * 11 + down * 2) * 0.014;
    const hem = down > 0.98 ? Math.sin(x * 7) * 0.018 : 0;
    points.setXYZ(i, x + sheet.x, sag(x + sheet.x) - down * sheet.height + hem, fold * (0.25 + down));
  }
  shape.computeVertexNormals();
  return shape;
}

/** A striped sock hung by its top. Big enough for a moth to hide in. */
function knittedSock(): THREE.Group {
  const group = new THREE.Group();
  const [wool, stripe] = [felt(palette.yarn), felt(palette.tagPaper)];
  const leg = (top: number, bottom: number, height: number, y: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 14, 1, true), material);
    material.side = THREE.DoubleSide;
    mesh.position.y = y;
    mesh.scale.z = 0.7;
    group.add(mesh);
  };
  leg(0.088, 0.084, 0.07, -0.035, stripe);
  leg(0.08, 0.077, 0.09, -0.115, wool);
  leg(0.077, 0.074, 0.05, -0.185, stripe);
  leg(0.074, 0.07, 0.09, -0.255, wool);
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 5, 12), wool);
  foot.scale.z = 0.8;
  foot.rotation.z = 1.25;
  foot.position.set(-0.055, -0.325, 0);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), stripe);
  toe.position.set(-0.135, -0.35, 0);
  group.add(foot, toe);
  return group;
}

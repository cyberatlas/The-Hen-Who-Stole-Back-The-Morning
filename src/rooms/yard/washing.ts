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
import { buildMonster, henShadow, monsterShadow, picture } from './monster';

/** A shadow this many times the monster's own size is more than any hen would walk up to. */
export const TOO_BIG = 1.7;
/** And Maude's own shadow this many times her size is what Wick has been hoping for. */
export const GIANT = 3;
const BIGGEST = 6;
/** Seconds she has to stand for it, so nobody does it by running past. */
const STANDS = 0.9;
/** How far a lantern lights the sheet: fully, and not at all. */
const LIGHTS = { fully: 3, never: 11 };
/** Below this the sheet is too dark to make anything out. */
const DIM = 0.22;
/** Seconds for the rake to fall over, and how far. */
const FALLS = 0.75;
const LIES = 1.5;

/**
 * Where the camera keeps looking at the sheet: from its front this far out and to each side, and a
 * little further once it does. The puzzle goes back and forth, and it would turn round each time.
 */
const STAGE = { deep: 6.2, wide: 4, more: 0.8, aside: 0.2 };

/** How a flame at some spot throws a thing on the sheet: the monster, or a hen. All in the washing line's own measurements. */
export interface Throw {
  /** How brightly the sheet is lit, from 0 to 1. */
  light: number;
  /** How many times bigger than itself it looks. 0 when no shadow falls on the sheet. */
  size: number;
}

export function thrownFrom(flame: Spot, thing: Spot = errand.washing.rake): Throw {
  const { sheet } = errand.washing;
  const away = Math.hypot(flame.x - sheet.x, flame.z);
  // Behind the sheet it lights the wrong side.
  const light = flame.z <= 0.05 ? 0 : 1 - THREE.MathUtils.smoothstep(away, LIGHTS.fully, LIGHTS.never);
  const before = flame.z - thing.z;
  if (light === 0 || before <= 0.02 || thing.z < 0.1) return { light, size: 0 };
  const size = Math.min(BIGGEST, flame.z / before);
  // From far to one side it falls past the sheet's edge.
  const middle = flame.x + (thing.x - flame.x) * size;
  return { light, size: Math.abs(middle - sheet.x) > sheet.width / 2 + 0.6 * size ? 0 : size };
}

/**
 * The washing line: a frozen bedsheet, a sock, and a monster's shadow. The closer the
 * lantern comes to the rake, the bigger the monster. From further back it is only a rake.
 * Once it lies in the snow, the same trick makes a giant of Maude.
 */
export class Washing implements Fixture {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  readonly gripHeight: number;
  readonly reach = 1.25;
  /** What the lantern makes of it at the moment. */
  thrown: Throw = { light: 0, size: 0 };
  /** The same for Maude herself. */
  hers: Throw = { light: 0, size: 0 };
  /** True once Maude has stood there as a giant. */
  giant = false;
  /** True while the camera should keep looking at the sheet. */
  onStage = false;
  /** True once she has pecked it over. */
  unmasked = false;
  /** How often she has reached for it while it was too big. */
  scares = 0;
  /** The mouth of the sock, in the world. */
  readonly sock: THREE.Vector3;
  private readonly at: Spot;
  private readonly monster = buildMonster();
  private readonly shadow = monsterShadow();
  private readonly henShadow = henShadow();
  private stood = 0;
  private dark = false;
  private readonly glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly body: Solid;
  private sinceTouched = 100;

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
    this.glow = new THREE.Mesh(lit, new THREE.MeshBasicMaterial({ map: this.shadow, alphaMap: this.henShadow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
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

  /** The rake lies where it fell on an earlier visit. */
  resume(giant: boolean): void {
    this.unmasked = true;
    this.giant = giant;
    this.sinceTouched = 100;
    const { solids } = this.ground;
    solids.splice(solids.indexOf(this.body), 1);
    this.show();
  }

  /** Whether anything can be made out by the light there is. */
  get seen(): boolean {
    return this.thrown.light > DIM;
  }

  /** The way the camera looks at the sheet, as a turn about her. */
  get view(): number {
    return errand.washing.turn + STAGE.aside;
  }

  /** True close by, in the lee of the sheet. */
  shelters(spot: Spot): boolean {
    const { x, z } = seenFrom(spot, this.at, errand.washing.turn);
    return z > 0 && z < 4 && Math.abs(x) < 2.4;
  }

  /** `over` is true once there is nothing more to see here. */
  update(maude: Spot, heading: number, lantern: Prop, seconds: number, level: number, over: boolean): void {
    this.sinceTouched += seconds;
    const { turn } = errand.washing;
    const flame = seenFrom(lantern.spot, this.at, turn);
    const her = seenFrom(maude, this.at, turn);
    this.thrown = thrownFrom(flame);
    this.hers = thrownFrom(flame, her);
    const isGiant = this.unmasked && this.sinceTouched > 1.5 && this.seen && this.hers.size >= GIANT;
    this.stood = isGiant ? this.stood + seconds : 0;
    this.giant ||= this.stood > STANDS;
    const more = this.onStage ? STAGE.more : 0;
    this.onStage = !over && this.seen && her.z > 0.2 - more && her.z < STAGE.deep + more && Math.abs(her.x) < STAGE.wide + more;
    this.show(flame, lantern.gripHeight - 0.35 - this.group.position.y, level, her, heading - turn);
  }

  private show(flame: Spot = { x: 0, z: 0 }, height = 0.2, level = 1, her: Spot = { x: 0, z: 0 }, heading = 0): void {
    const { rake } = errand.washing;
    // It falls and trembles in poses, like everything else on the table.
    const time = Math.floor(this.sinceTouched * POSES_PER_SECOND) / POSES_PER_SECOND;
    const pitch = this.unmasked ? -LIES * Math.min(1, time / FALLS) ** 2 : 0;
    const roll = this.unmasked ? 0 : 0.13 * Math.exp(-time * 2.6) * Math.sin(time * 17);
    this.monster.rotation.set(pitch, 0, roll);

    const { light } = this.thrown;
    // In the dark there is nothing to paint, once the last of the light is off it.
    if (light === 0 && this.dark) return;
    this.dark = light === 0;
    const flameY = THREE.MathUtils.clamp(height, 0.1, 0.42);
    const from = { x: flame.x, y: flameY };
    cast(this.shadow, from, this.thrown.size, { x: rake.x, y: this.monster.position.y }, { roll, tall: Math.max(0.02, Math.cos(pitch)) });
    // Seen from the side she is longest. Facing the sheet, she is mostly round.
    const side = Math.sin(heading);
    cast(this.henShadow, from, inFrame(this.hers.size), { x: her.x, y: 0 }, { wide: (side < 0 ? -1 : 1) * Math.max(0.6, Math.abs(side)) });

    const points = this.glow.geometry.getAttribute('position');
    const colors = this.glow.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < points.count; i++) {
      const off = Math.hypot(points.getX(i) - flame.x, points.getY(i) - flameY, flame.z);
      const strength = (light * level * 1.15) / (1 + (off / 3.8) ** 2);
      colors.setXYZ(i, GLOW.r * strength, GLOW.g * strength, GLOW.b * strength);
    }
    colors.needsUpdate = true;
  }

  private toWorld(spot: Spot, y: number): THREE.Vector3 {
    const { x, z } = placedAt(spot, this.at, errand.washing.turn);
    return new THREE.Vector3(x, y, z);
  }
}

/**
 * The one place where a shadow cheats. True to size, Maude close to the light would be a dark
 * sheet and nothing else. It grows more slowly instead, until she just fills it.
 */
function inFrame(size: number): number {
  return size <= 1.3 ? size : Math.min(2, 1.3 + (size - 1.3) * 0.35);
}

const step = new THREE.Matrix3();

/**
 * Lays a shadow's picture over the sheet: from a place on the sheet, back along the light to the
 * upright plane the thing stands in, and from there to its picture.
 */
function cast(
  { matrix }: THREE.Texture, flame: { x: number; y: number }, size: number, foot: { x: number; y: number },
  { roll = 0, tall = 1, wide = 1 }: { roll?: number; tall?: number; wide?: number } = {},
): void {
  const { sheet, line } = errand.washing;
  if (size === 0) {
    // With no shadow it looks at a corner of the picture, where there is only light.
    matrix.set(0, 0, 0, 0, 0, 0, 0, 0, 1);
    return;
  }
  const shrink = 1 / size;
  const [left, bottom] = [sheet.x - sheet.width / 2, line - sheet.height];
  matrix.set(
    sheet.width * shrink, 0, flame.x + (left - flame.x) * shrink - foot.x,
    0, sheet.height * shrink, flame.y + (bottom - flame.y) * shrink - foot.y,
    0, 0, 1,
  );
  const [cos, sin] = [Math.cos(roll), Math.sin(roll)];
  matrix.premultiply(step.set(cos, sin, 0, -sin, cos, 0, 0, 0, 1));
  matrix.premultiply(step.set(1 / (picture.width * wide), 0, 0.5, 0, 1 / (picture.height * tall), -picture.bottom / picture.height, 0, 0, 1));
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

import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import { settle, type Ground, type Solid, type Spot } from '../../core/collide';
import type { NoiseName } from '../../foley/noises';
import { palette } from '../../light/palette';
import { stillFelt } from '../../puppet/craft';
import type { Kicked } from '../../puppet/hen';
import { Stepper } from '../../puppet/stepper';
import { Wobble } from '../coop/furniture';
import { box, card, random } from '../craft';

/** Poses from her foot to the snow, how high it flies, and how far to her side and ahead of her it lands. */
const FLIGHT = { poses: 7, high: 0.75, ahead: 0.12, aside: 0.92 };
/** How much snow it needs around it, and how close she has to be to peck at it. */
const ROOM = 0.24;
const REACH = 0.95;

export type FindName = 'worm' | 'clock' | 'nose' | 'button';

/** In the order in which they turn up, wherever she digs. Nobody needs any of them. */
export const FINDS: { name: FindName; noise: NoiseName; build: () => THREE.Group }[] = [
  { name: 'worm', noise: 'straw', build: buildWorm },
  { name: 'clock', noise: 'tin', build: buildClock },
  { name: 'nose', noise: 'hollow', build: buildNose },
  { name: 'button', noise: 'glass', build: buildButton },
];

/** One silly thing out of the snow. It answers a peck, and that is all it does. */
class Find implements Fixture {
  readonly trifle = true;
  readonly gripHeight = 0.12;
  readonly reach = REACH;
  spot: Spot = { x: 0, z: 0 };
  readonly wobble: Wobble;
  /** Poses since it flew, or null while it is still under the snow. */
  flown: number | null = null;
  from = new THREE.Vector3();
  to = new THREE.Vector3();
  solid: Solid | null = null;
  readonly stand = new THREE.Group();

  constructor(readonly name: FindName, body: THREE.Group, private readonly knock: (name: FindName) => void) {
    this.stand.add(body);
    this.stand.visible = false;
    this.wobble = new Wobble(body);
  }

  get lies(): boolean {
    return this.flown !== null && this.flown >= FLIGHT.poses;
  }

  answers(holding: Thing | null): boolean {
    return holding === null && this.lies;
  }

  peck(): boolean {
    this.wobble.rock();
    this.knock(this.name);
    return false;
  }
}

/** What the snow has been hiding. Every other hollow has something in it, until there is nothing left. */
export class Finds {
  readonly group = new THREE.Group();
  readonly fixtures: Find[];
  private readonly stepper = new Stepper();
  private dug = 0;

  /** `knock` runs when she pecks at one that lies there. */
  constructor(private readonly ground: Ground, private readonly height: (spot: Spot) => number, knock: (name: FindName) => void = () => {}) {
    this.fixtures = FINDS.map(({ name, build }) => new Find(name, build(), knock));
    this.group.add(...this.fixtures.map(({ stand }) => stand));
  }

  /** The names of what has turned up so far. */
  get found(): FindName[] {
    return this.fixtures.filter(({ flown }) => flown !== null).map(({ name }) => name);
  }

  /** She has dug a hollow right out. Returns what flew from it with that last kick, if anything did. */
  turnUp({ spot, heading, foot }: Kicked): FindName | null {
    this.dug += 1;
    const find = this.dug % 2 ? this.fixtures.find(({ flown }) => flown === null) : undefined;
    if (!find) return null;
    // Beside her, where the camera sees it: what lies behind her is below the picture.
    const side = foot === 'right' ? 1 : -1;
    const wanted = (way: number) => ({
      x: spot.x + Math.sin(heading) * FLIGHT.ahead + Math.cos(heading) * FLIGHT.aside * way,
      z: spot.z + Math.cos(heading) * FLIGHT.ahead - Math.sin(heading) * FLIGHT.aside * way,
    });
    const free = [side, -side].map(wanted).find((at) => {
      const { x, z } = settle(at, ROOM, this.ground);
      return Math.hypot(x - at.x, z - at.z) < 1e-6;
    });
    find.spot = free ?? settle(wanted(side), ROOM, this.ground);
    find.from.set(spot.x, this.height(spot), spot.z);
    find.to.set(find.spot.x, this.height(find.spot) - 0.012, find.spot.z);
    find.flown = 0;
    find.stand.visible = true;
    // Its best side is towards her, and so towards the player behind her.
    find.stand.rotation.y = heading + Math.PI - 0.35 * side;
    this.place(find);
    return find.name;
  }

  update(seconds: number): void {
    for (const { wobble } of this.fixtures) wobble.update(seconds);
    if (!this.stepper.tick(seconds)) return;
    for (const find of this.fixtures) {
      if (find.flown === null || find.lies) continue;
      find.flown += 1;
      this.place(find);
      if (!find.lies) continue;
      find.wobble.rock();
      find.solid = { kind: 'circle', ...find.spot, radius: 0.1 };
      this.ground.solids.push(find.solid);
    }
  }

  private place({ stand, from, to, flown }: Find): void {
    const t = Math.min(1, flown! / FLIGHT.poses);
    stand.position.lerpVectors(from, to, t);
    stand.position.y += 4 * t * (1 - t) * FLIGHT.high;
    // Once head over heels, and it lands the right way up.
    stand.rotation.x = (1 - t) * Math.PI * 2;
  }
}

function put(group: THREE.Group, shape: THREE.BufferGeometry, material: THREE.Material, [x, y, z]: number[], [rx, ry, rz]: number[] = [0, 0, 0]): THREE.Mesh {
  const piece = new THREE.Mesh(shape, material);
  piece.position.set(x, y, z);
  piece.rotation.set(rx, ry, rz);
  group.add(piece);
  return piece;
}

/** A worm, tucked up in a matchbox, in a nightcap. He does not wake. */
function buildWorm(): THREE.Group {
  const group = new THREE.Group();
  const bed = card(palette.paleWood);
  for (const [size, at] of [
    [[0.24, 0.02, 0.42], [0, 0.02, 0]], [[0.016, 0.1, 0.42], [-0.12, 0.055, 0]], [[0.016, 0.1, 0.42], [0.12, 0.055, 0]],
    [[0.24, 0.1, 0.016], [0, 0.055, 0.21]], [[0.24, 0.15, 0.016], [0, 0.08, -0.21]],
  ]) {
    const side = box(size[0], size[1], size[2], bed);
    side.position.set(at[0], at[1], at[2]);
    group.add(side);
  }
  const pillow = put(group, new THREE.SphereGeometry(0.1, 14, 10), stillFelt(palette.farSnow), [0, 0.085, -0.13]);
  pillow.scale.set(0.95, 0.4, 0.6);
  const skin = stillFelt(palette.worm);
  const body = new THREE.CatmullRomCurve3([[0, 0.1, 0.12], [0.03, 0.105, 0.04], [-0.02, 0.115, -0.05], [0, 0.15, -0.13]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  put(group, new THREE.TubeGeometry(body, 18, 0.036, 10), skin, [0, 0, 0]);
  put(group, new THREE.SphereGeometry(0.045, 14, 12), skin, [0, 0.155, -0.135]);
  // Shut eyes: two short lines, a little pleased with themselves.
  for (const side of [-1, 1]) put(group, new THREE.TorusGeometry(0.01, 0.0035, 5, 8, Math.PI), card(palette.shade), [side * 0.018, 0.158, -0.092], [0, 0, Math.PI]);
  const blanket = put(group, new THREE.SphereGeometry(0.115, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), stillFelt(palette.doorBlue), [0, 0.07, 0.085]);
  blanket.scale.set(0.95, 0.75, 1.05);
  const cap = put(group, new THREE.ConeGeometry(0.047, 0.13, 12), stillFelt(palette.yarn), [0.018, 0.225, -0.15], [-0.25, 0, -0.45]);
  cap.scale.z = 0.9;
  put(group, new THREE.SphereGeometry(0.018, 10, 8), stillFelt(palette.farSnow), [0.052, 0.285, -0.167]);
  return group;
}

/** An alarm clock that has given up, at nearly five. */
function buildClock(): THREE.Group {
  const group = new THREE.Group();
  const tin = card(palette.truckTeal);
  const dark = card(palette.shade);
  const flat = [Math.PI / 2, 0, 0];
  put(group, new THREE.CylinderGeometry(0.135, 0.13, 0.1, 26), tin, [0, 0.165, 0], flat);
  put(group, new THREE.TorusGeometry(0.128, 0.014, 8, 28), card(palette.pin), [0, 0.165, 0.052]);
  put(group, new THREE.CircleGeometry(0.117, 26), card(palette.tagPaper), [0, 0.165, 0.054]);
  for (let hour = 0; hour < 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2;
    put(group, new THREE.BoxGeometry(0.008, hour % 3 ? 0.014 : 0.026, 0.004), dark, [Math.sin(angle) * 0.095, 0.165 + Math.cos(angle) * 0.095, 0.056], [0, 0, -angle]);
  }
  // Two minutes to five.
  for (const [angle, long, wide] of [[(4.97 / 12) * Math.PI * 2, 0.055, 0.014], [(58 / 60) * Math.PI * 2, 0.082, 0.009]]) {
    put(group, new THREE.BoxGeometry(wide, long, 0.004), dark, [Math.sin(angle) * long * 0.45, 0.165 + Math.cos(angle) * long * 0.45, 0.06], [0, 0, -angle]);
  }
  put(group, new THREE.SphereGeometry(0.012, 10, 8), card(palette.yarn), [0, 0.165, 0.062]);
  for (const side of [-1, 1]) {
    put(group, new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), card(palette.pin), [side * 0.078, 0.282, 0], [0, 0, -side * 0.5]);
    put(group, new THREE.CylinderGeometry(0.012, 0.009, 0.07, 8), card(palette.pin), [side * 0.08, 0.035, 0], [0, 0, side * 0.4]);
  }
  put(group, new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), dark, [0, 0.315, 0], [0, 0, 0.3]);
  group.rotation.set(-0.1, 0, 0.09);
  return group;
}

/** A carrot. Somebody who stood here in the last thaw will be missing it. */
function buildNose(): THREE.Group {
  const group = new THREE.Group();
  const rand = random(907);
  const lying = new THREE.Group();
  const orange = stillFelt(palette.pumpkin);
  put(lying, new THREE.ConeGeometry(0.062, 0.36, 12, 5), orange, [0, 0, 0]);
  put(lying, new THREE.SphereGeometry(0.061, 12, 8), orange, [0, -0.18, 0]).scale.y = 0.45;
  for (const at of [-0.1, -0.02, 0.07]) put(lying, new THREE.TorusGeometry(0.062 * (0.5 - at / 0.36) + 0.001, 0.004, 5, 14, 2), card(palette.russet), [0, at, 0], [Math.PI / 2, 0, rand() * 6]);
  for (let i = 0; i < 4; i++) put(lying, new THREE.ConeGeometry(0.013, 0.11, 5), stillFelt(palette.sprout), [(rand() - 0.5) * 0.04, -0.24, (rand() - 0.5) * 0.04], [Math.PI + (rand() - 0.5) * 0.8, 0, (rand() - 0.5) * 0.8]);
  lying.rotation.set(0, 0.5, -1.45, 'YXZ');
  lying.position.y = 0.06;
  group.add(lying);
  return group;
}

/** A coat button, as big as her head. The thread is still in it. */
function buildButton(): THREE.Group {
  const group = new THREE.Group();
  const leaning = new THREE.Group();
  const [red, thread] = [card(palette.barnRed), stillFelt(palette.farSnow)];
  const flat = [Math.PI / 2, 0, 0];
  put(leaning, new THREE.CylinderGeometry(0.15, 0.15, 0.03, 28), red, [0, 0, 0], flat);
  put(leaning, new THREE.TorusGeometry(0.138, 0.018, 8, 30), red, [0, 0, 0.014]);
  for (const x of [-1, 1]) for (const y of [-1, 1]) put(leaning, new THREE.CircleGeometry(0.017, 12), card(palette.shade), [x * 0.036, y * 0.036, 0.017]);
  for (const lean of [-1, 1]) put(leaning, new THREE.CapsuleGeometry(0.009, 0.1, 3, 6), thread, [0, 0, 0.022], [0, 0, (lean * Math.PI) / 4]);
  leaning.position.set(0, 0.125, 0);
  leaning.rotation.set(-0.5, 0, 0.15);
  group.add(leaning);
  return group;
}

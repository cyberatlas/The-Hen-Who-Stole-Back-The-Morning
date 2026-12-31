import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { buildAuntie, poseAuntie, type Auntie } from '../../puppet/aunties';
import { Stepper } from '../../puppet/stepper';
import { ground, LENGTH, sizes, things } from './course';
import { buildHangingSock, buildThing } from './shapes';
import { HEAP, place, Slope } from './slope';

/** Seconds from the snow to the top of the tower. */
const UP = 0.26;
/** Seconds between one thing and the next, as the tower comes down at the bottom, and how long each is in the air. */
const EACH = 0.17;
const FALLS = 0.55;
const PEARL_TALL = 0.86;

type State =
  | { is: 'lying' }
  | { is: 'riding'; from: THREE.Vector3; since: number }
  | { is: 'tumbling'; way: THREE.Vector3; turn: THREE.Vector3; rests: boolean }
  | { is: 'counted'; from: THREE.Vector3; to: THREE.Vector3; at: number; done: boolean };

interface Piece {
  object: THREE.Object3D;
  home: THREE.Vector3;
  yaw: number;
  state: State;
}

/** Everything that can be scooped up, wherever it has got to. */
export class Tower {
  readonly group = new THREE.Group();
  private readonly pieces: Piece[];
  private readonly pegged = new Map<number, THREE.Object3D>();
  private readonly pearl: Auntie;
  private readonly stepper = new Stepper();
  private readonly rand = seeded(4127);
  /** How far the things fly apart in the air, and how they shake when they come together again. */
  private apart = 0;
  private rattle = 0;
  private counting: number | null = null;
  private pearlTalks = false;

  constructor() {
    const rand = seeded(551);
    this.pearl = buildAuntie('pearl', PEARL_TALL, 0.05);
    this.pieces = things.map(({ kind, s, x, high }, i) => {
      let object: THREE.Object3D;
      if (kind === 'pearl') {
        object = new THREE.Group();
        this.pearl.root.position.y = 0.05;
        object.add(this.pearl.root);
      } else object = buildThing(kind);
      const home = place(s, x, kind === 'snowman' ? 0.98 : -0.015);
      if (high !== undefined) {
        // On the line it hangs by its cuff. It lies down once it is on the pile.
        const hanging = buildHangingSock();
        hanging.position.copy(Slope.peg(s, x, high));
        home.copy(hanging.position).add(new THREE.Vector3(0, -0.3, 0));
        this.pegged.set(i, hanging);
        this.group.add(hanging);
      }
      this.group.add(object);
      // Faces look up the slope, at whoever is coming.
      const yaw = kind === 'pearl' ? 0.35 : kind === 'snowman' ? 0.1 : (rand() - 0.5) * 1.6;
      return { object, home, yaw, state: { is: 'lying' } };
    });
    this.reset();
  }

  reset(): void {
    this.apart = this.rattle = 0;
    this.counting = null;
    this.pieces.forEach((piece, i) => {
      piece.state = { is: 'lying' };
      piece.object.position.copy(piece.home);
      piece.object.rotation.set(0, piece.yaw, 0);
      const pegged = this.pegged.get(i);
      if (pegged) pegged.visible = true;
      piece.object.visible = !pegged;
    });
  }

  take(i: number): void {
    const piece = this.pieces[i];
    const pegged = this.pegged.get(i);
    if (pegged) pegged.visible = false;
    piece.object.visible = true;
    piece.state = { is: 'riding', from: piece.object.position.clone(), since: 0 };
    this.rattle = Math.max(this.rattle, 0.4);
  }

  /** It falls off, `aside` being which way. */
  drop(i: number, speed: number, aside: number): void {
    const { rand } = this;
    this.pieces[i].state = {
      is: 'tumbling', rests: false,
      way: new THREE.Vector3(aside + (rand() - 0.5) * 2.5, 2.4 + rand() * 2, -speed * (0.45 + rand() * 0.3)),
      turn: new THREE.Vector3(rand() * 8 - 4, rand() * 6 - 3, rand() * 8 - 4),
    };
  }

  landed(hard: number): void {
    this.rattle = Math.min(1, hard / 6);
    this.stepper.hurry();
  }

  /** At the bottom all of it comes down in front of the heap, one thing at a time. */
  count(load: readonly number[]): void {
    this.counting = 0;
    const middle = place(LENGTH, 0);
    const row = 7;
    // From the bottom of the tower up, back row first, so that the front row covers no one.
    load.forEach((i, n) => {
      const line = Math.floor(n / row);
      const inLine = Math.min(row, load.length - line * row);
      const x = middle.x + ((n % row) - (inLine - 1) / 2) * 0.86 + (line % 2 ? 0.18 : 0);
      const z = middle.z + 0.7 + line * 0.68;
      const { object } = this.pieces[i];
      this.pieces[i].state = { is: 'counted', from: object.position.clone(), to: new THREE.Vector3(x, ground(x, -z) - 0.02, z), at: 0.35 + n * EACH, done: false };
    });
  }

  /** Seconds until the last thing lies still. */
  countSeconds(load: number): number {
    return 0.35 + load * EACH + FALLS;
  }

  set talking(on: boolean) {
    this.pearlTalks = on;
  }

  /** Where Pearl's words come from. */
  get beak(): THREE.Vector3 {
    return this.pieces[things.findIndex(({ kind }) => kind === 'pearl')].object.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, PEARL_TALL, 0));
  }

  /** How many have been put down in this moment. `base` is the top of Maude's head. */
  update(load: readonly number[], base: THREE.Vector3, lean: number, airborne: boolean, seconds: number): number {
    this.apart += ((airborne ? 1 : 0) - this.apart) * (1 - Math.exp(-seconds * (airborne ? 5 : 30)));
    this.rattle = Math.max(0, this.rattle - seconds * 2.6);
    const stepped = this.stepper.tick(seconds);
    const { pose } = this.stepper;
    let down = 0;

    let height = -0.05;
    let tall = 0;
    load.forEach((i, n) => {
      const { object, state, yaw } = this.pieces[i];
      if (state.is !== 'riding') return;
      state.since += seconds;
      // A bent line, straight at the bottom, as a tower of bricks leans.
      const bend = lean * (0.35 + tall * 0.16);
      const jitter = seeded(pose * 31 + n * 977 + 5);
      jitter();
      const shake = this.rattle * 0.12;
      const slot = new THREE.Vector3(
        base.x + bend * tall * 0.75 + (jitter() - 0.5) * shake,
        base.y + height + this.apart * 0.045 * (n + 1),
        base.z + (jitter() - 0.5) * shake,
      );
      const t = Math.min(1, state.since / UP);
      if (t < 1) {
        object.position.lerpVectors(state.from, slot, t);
        object.position.y += Math.sin(t * Math.PI) * 0.7;
        // Everything else has moved on meanwhile, so what is on its way comes along.
        state.from.z = THREE.MathUtils.lerp(state.from.z, base.z, 1 - Math.exp(-seconds * 6));
      } else object.position.copy(slot);
      if (stepped || t < 1) object.rotation.set((jitter() - 0.5) * (0.05 + shake), yaw * 0.7 + (jitter() - 0.5) * shake, -bend + (jitter() - 0.5) * (0.05 + shake * 1.6));
      height += sizes[things[i].kind].tall;
      tall += sizes[things[i].kind].tall;
    });

    for (const { object, state } of this.pieces) {
      if (state.is === 'tumbling' && !state.rests) {
        state.way.y -= 13 * seconds;
        object.position.addScaledVector(state.way, seconds);
        object.rotation.x += state.turn.x * seconds;
        object.rotation.z += state.turn.z * seconds;
        const floor = ground(object.position.x, -object.position.z) + 0.05;
        if (object.position.y < floor) {
          object.position.y = floor;
          state.rests = Math.abs(state.way.y) < 1.6;
          state.way.set(state.way.x * 0.5, Math.abs(state.way.y) * 0.35, state.way.z * 0.5);
          state.turn.multiplyScalar(0.5);
        }
      }
    }

    if (this.counting !== null) {
      this.counting += seconds;
      for (const { object, state, yaw } of this.pieces) {
        if (state.is !== 'counted' || state.done) continue;
        // Until its turn comes, it hangs where it was, as things do in cartoons.
        const t = THREE.MathUtils.clamp((this.counting - state.at) / FALLS, 0, 1);
        object.position.lerpVectors(state.from, state.to, t);
        object.position.y = THREE.MathUtils.lerp(state.from.y, state.to.y, t * t) + Math.sin(t * Math.PI) * 0.5;
        object.rotation.set(0, yaw * 0.5 + (1 - t) * 3 * Math.sign(yaw), 0);
        if (t < 1) continue;
        state.done = true;
        down += 1;
      }
    }

    if (stepped) {
      const riding = this.pieces.some(({ state }, i) => things[i].kind === 'pearl' && state.is === 'riding');
      poseAuntie(this.pearl, 'pearl', pose, { look: 0, tip: 0, tilt: 0, talking: this.pearlTalks, shaken: riding && airborne ? pose % 4 : null, braced: this.rattle > 0.6 });
    }
    return down;
  }
}

/** Where the top of the heap is. */
export const heapTop = (): THREE.Vector3 => place(LENGTH + HEAP.deep, 0, HEAP.tall - 0.1);

import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { seeded } from '../../core/random';
import { MORNING_GOLD } from '../../light/morning';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { hand } from '../yard/handprints';
import { warmed } from './camp';
import { field, type BuriedName } from './layout';

/** Between one print and the next, along the trail, and in seconds as they come to light. */
const APART = 0.42;
/** Whole at both ends of a stretch, where she looks for the way on. Between them only a few are left, with gaps. */
const WHOLE = { first: 4, last: 5 };
const LEFT = { of: 10, stay: 2 };
const NEXT = 0.075;
const FLECKS = 4;
/** What the wind has left on top of each buried one. */
const GLINTS = 9;

interface Print extends Spot {
  turn: number;
  size: number;
  under: BuriedName | null;
  /** Seconds after its place has been dug before it shows. */
  after: number;
  /** Somebody has scratched it away. */
  gone: boolean;
}

/** Every handprint of the field, in the order the thief left them. */
function prints(): Print[] {
  const all: Print[] = [];
  let side = 1;
  for (const { path, under } of field.prints) {
    const stretch: Print[] = [];
    for (let i = 1; i < path.length; i++) {
      const [[x0, z0], [x1, z1]] = [path[i - 1], path[i]];
      const long = Math.hypot(x1 - x0, z1 - z0);
      for (let on = 0; on < long; on += APART) {
        side = -side;
        stretch.push({
          x: x0 + ((x1 - x0) * on) / long + side * 0.1, z: z0 + ((z1 - z0) * on) / long,
          turn: Math.atan2(x0 - x1, z0 - z1) - side * 0.12, size: 1.25, under: under ?? null, after: 0, gone: false,
        });
      }
    }
    const left = stretch.filter((_, i) => i < WHOLE.first || i >= stretch.length - WHOLE.last || i % LEFT.of < LEFT.stay);
    left.forEach((one, i) => (one.after = i * NEXT * 2));
    all.push(...left);
  }
  for (const { x, z, turn } of warmed) all.push({ x, z, turn, size: 1.1, under: null, after: 0, gone: false });
  return all;
}

/**
 * The trail over the field: small handprints with the same gold in them as in the yard. The wind
 * has covered parts of it. A few flecks still show where, and scratching there brings the next part out.
 */
export class Trail {
  readonly group = new THREE.Group();
  private readonly prints = prints();
  private readonly hands: THREE.InstancedMesh;
  private readonly flecks: THREE.InstancedMesh;
  private readonly specks: { on: Print | null; mark: BuriedName | null; dx: number; dz: number; size: number; beat: number }[] = [];
  /** Seconds since each place was dug. */
  private readonly found = new Map<BuriedName, number>();
  private readonly stepper = new Stepper();
  private readonly piece = new THREE.Object3D();
  private stale = true;

  /** `height` is the snow's, dug or not. */
  constructor(private readonly height: (spot: Spot) => number) {
    const rand = seeded(877);
    for (const on of this.prints) {
      for (let i = 0; i < FLECKS; i++) this.specks.push({ on, mark: null, dx: (rand() - 0.5) * 0.22, dz: (rand() - 0.5) * 0.22, size: 0.008 + rand() * 0.012, beat: Math.floor(rand() * 40) });
    }
    for (const { name } of field.buried) {
      for (let i = 0; i < GLINTS; i++) {
        const [angle, off] = [rand() * Math.PI * 2, Math.sqrt(rand()) * 0.42];
        this.specks.push({ on: null, mark: name, dx: Math.sin(angle) * off, dz: Math.cos(angle) * off + (name === 'bank' ? 0.4 : 0), size: 0.014 + rand() * 0.014, beat: Math.floor(rand() * 40) });
      }
    }
    const ink = new THREE.MeshBasicMaterial({ color: palette.inkBlue, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    const gold = new THREE.MeshBasicMaterial({ color: MORNING_GOLD, fog: false });
    this.hands = new THREE.InstancedMesh(hand(), ink, this.prints.length);
    this.flecks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), gold, this.specks.length);
    for (const mesh of [this.hands, this.flecks]) mesh.frustumCulled = false;
    this.group.add(this.hands, this.flecks);
    this.show();
  }

  /** How many can be seen. */
  get count(): number {
    return this.prints.filter((one) => this.isOut(one)).length;
  }

  /** She has dug here, and the next stretch comes to light. */
  find(name: BuriedName): void {
    this.found.set(name, 0);
  }

  /** Whatever was printed here went with the snow. */
  sweep(from: Spot, radius: number): void {
    for (const one of this.prints) if (this.isOut(one) && Math.hypot(one.x - from.x, one.z - from.z) < radius) one.gone = true;
    this.stale = true;
  }

  update(seconds: number): void {
    for (const [name, since] of this.found) this.found.set(name, since + seconds);
    if (this.stepper.tick(seconds) || this.stale) this.show();
  }

  private isOut({ under, after, gone }: Print): boolean {
    return !gone && (under === null || (this.found.get(under) ?? -1) >= after);
  }

  private show(): void {
    const { piece, height, stepper: { pose } } = this;
    this.stale = false;
    this.prints.forEach((one, i) => {
      piece.position.set(one.x, height(one) + 0.035, one.z);
      piece.rotation.y = one.turn;
      piece.scale.setScalar(this.isOut(one) ? one.size : 0);
      piece.updateMatrix();
      this.hands.setMatrixAt(i, piece.matrix);
    });
    this.specks.forEach(({ on, mark, dx, dz, size, beat }, i) => {
      const { x, z } = on ?? field.buried.find(({ name }) => name === mark)!;
      const spot = { x: x + dx, z: z + dz };
      const out = on ? this.isOut(on) : !this.found.has(mark!);
      // Those on top of the snow catch the light in turns, so that they are noticed.
      const glint = mark && (pose + beat) % 40 < 4 ? 1.9 : 1;
      piece.position.set(spot.x, height(spot) + (mark ? 0.03 : 0.05), spot.z);
      piece.rotation.y = beat;
      piece.scale.setScalar(out ? size * glint : 0);
      piece.updateMatrix();
      this.flecks.setMatrixAt(i, piece.matrix);
    });
    this.hands.instanceMatrix.needsUpdate = true;
    this.flecks.instanceMatrix.needsUpdate = true;
  }
}

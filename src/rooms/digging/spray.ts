import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { seeded } from '../../core/random';
import { palette } from '../../light/palette';
import type { Kicked } from '../../puppet/hen';
import { POSES_PER_SECOND, Stepper } from '../../puppet/stepper';
import { card } from '../craft';

/** What flies: tufts of cotton snow, crumbs of felt earth, or bits of straw. */
export type Stuff = 'snow' | 'earth' | 'straw';

const TUFTS = 72;
/** Pieces to a kick. */
const HANDFUL: Record<Stuff, number> = { snow: 9, earth: 5, straw: 6 };
/** Units a second, and how hard the table pulls. */
const THROW = { back: 1.7, up: 2.3, aside: 1.1 };
const PULL = 9;
/** Seconds they lie about before they sink into the rest of the snow, and how long that takes. */
const LIES = 7;
const SINKS = 1.2;

interface Tuft {
  at: THREE.Vector3;
  velocity: THREE.Vector3;
  size: THREE.Vector3;
  turn: THREE.Euler;
  /** Seconds since it was thrown. */
  age: number;
  landed: boolean;
}

/** The snow that flies from under her feet. Every tuft is a puppet too, so it moves in steps. */
export class Spray {
  readonly group = new THREE.Group();
  private readonly tufts: Tuft[];
  private readonly mesh: THREE.InstancedMesh;
  private readonly stepper = new Stepper();
  private readonly rand = seeded(389);
  private readonly piece = new THREE.Object3D();
  private next = 0;

  constructor(private readonly height: (spot: Spot) => number) {
    // A ball that somebody pinched.
    const shape = new THREE.SphereGeometry(1, 9, 7);
    const points = shape.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
      const lump = 1 + 0.16 * Math.sin(x * 4 + y * 3) * Math.sin(z * 5 - y * 2);
      points.setXYZ(i, x * lump, y * lump, z * lump);
    }
    shape.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(shape, card(0xffffff), TUFTS);
    this.mesh.frustumCulled = false;
    const white = new THREE.Color(1, 1, 1);
    this.tufts = Array.from({ length: TUFTS }, (_, i) => {
      this.mesh.setColorAt(i, white);
      return { at: new THREE.Vector3(), velocity: new THREE.Vector3(), size: new THREE.Vector3(), turn: new THREE.Euler(), age: Infinity, landed: true };
    });
    this.group.add(this.mesh);
    this.show();
  }

  /** How many pieces can be seen. */
  get count(): number {
    return this.tufts.filter(({ age }) => age < LIES + SINKS).length;
  }

  throw({ spot, heading, foot }: Kicked, stuff: Stuff): void {
    const { rand } = this;
    const color = new THREE.Color({ snow: palette.farSnow, earth: palette.soil, straw: palette.straw }[stuff]);
    // As pale as the snow it came from.
    if (stuff === 'snow') color.multiplyScalar(1.35);
    const [ahead, aside] = [new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading))];
    const side = foot === 'right' ? 1 : -1;
    for (let i = 0; i < HANDFUL[stuff]; i++) {
      const tuft = this.tufts[this.next];
      tuft.at.set(spot.x, this.height(spot) + 0.05, spot.z).addScaledVector(aside, side * 0.1 + (rand() - 0.5) * 0.12).addScaledVector(ahead, -0.18);
      const speed = 0.55 + rand() * 0.75;
      tuft.velocity.set(0, THROW.up * (0.55 + rand() * 0.6), 0)
        .addScaledVector(ahead, -THROW.back * speed)
        .addScaledVector(aside, side * THROW.aside * (rand() * 0.9 - 0.15));
      const size = 0.018 + rand() ** 2 * 0.042;
      if (stuff === 'straw') tuft.size.set(0.008, 0.008, 0.07 + rand() * 0.06);
      else tuft.size.set(size, size * (0.7 + rand() * 0.3), size * (0.8 + rand() * 0.4));
      tuft.turn.set(rand() * 3, rand() * 6, rand() * 3);
      tuft.age = 0;
      tuft.landed = false;
      this.mesh.setColorAt(this.next, color);
      this.next = (this.next + 1) % TUFTS;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(seconds: number): void {
    if (this.count === 0) return;
    for (const tuft of this.tufts) tuft.age += seconds;
    if (!this.stepper.tick(seconds)) return;
    const step = 1 / POSES_PER_SECOND;
    for (const { at, velocity, turn, size, landed } of this.tufts) {
      if (landed) continue;
      velocity.y -= PULL * step;
      at.addScaledVector(velocity, step);
      turn.x += 1.1;
      turn.z += 0.7;
      const floor = this.height({ x: at.x, z: at.z }) + size.y * 0.6;
      if (at.y > floor || velocity.y > 0) continue;
      at.y = floor;
      velocity.set(0, 0, 0);
    }
    for (const tuft of this.tufts) tuft.landed ||= tuft.velocity.lengthSq() === 0;
    this.show();
  }

  private show(): void {
    const { piece } = this;
    this.tufts.forEach(({ at, size, turn, age }, i) => {
      const left = THREE.MathUtils.clamp((LIES + SINKS - age) / SINKS, 0, 1);
      piece.position.copy(at);
      piece.rotation.copy(turn);
      piece.scale.copy(size).multiplyScalar(left);
      piece.updateMatrix();
      this.mesh.setMatrixAt(i, piece.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

import * as THREE from 'three/webgpu';
import type { Perch, Solid, Spot } from '../../core/collide';
import { seeded } from '../../core/random';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { stillFelt } from '../../puppet/craft';
import { Stepper } from '../../puppet/stepper';
import { card } from '../craft';
import { candleStub } from '../yard/handprints';
import { campPlan, scarecrowAt } from './ditchLayout';

const at = ({ x, z }: Spot): Spot => ({ x: scarecrowAt.x + x, z: scarecrowAt.z + z });
export const stubAt = at(campPlan.stub);
export const dentAt = at(campPlan.dent);

/** Hands held out to the warmth, all round it: how far round, and how far off. */
export const warmed = [-2.5, -1.95, -1.4, -0.85, -0.3, 1.6, 2.05, 2.6].map((angle, i) => {
  const off = campPlan.stub.melted + 0.17 + (i % 2) * 0.05;
  return { x: stubAt.x + Math.sin(angle) * off, z: stubAt.z + Math.cos(angle) * off, turn: angle };
});

/**
 * Where somebody cold has stopped. A stub burns in the scarecrow's lantern, and beside it the
 * snow has melted, round and deep. Nobody ever says a word about it, and nor does the code.
 */
export class Camp {
  readonly group = new THREE.Group();
  readonly solids: Solid[] = [{ kind: 'circle', ...stubAt, radius: 0.15 }];
  /** She can walk through it. To sit, she hops in. It is only solid for telling how near it is. */
  readonly dent: Perch = {
    name: 'dent', ...dentAt, height: 0.001, sitting: -0.1, top: { halfWidth: 0, halfDepth: 0 }, surface: 'snow',
    solid: { kind: 'circle', ...dentAt, radius: 0.2 },
  };
  private readonly flame = new THREE.Group();
  private readonly haze = halo(1.15, 0.6);
  private readonly stepper = new Stepper();
  private readonly rand = seeded(77);

  constructor() {
    const { x, z } = stubAt;
    // Bare earth, where the snow has gone.
    const earth = new THREE.Mesh(new THREE.CircleGeometry(campPlan.stub.melted, 26).rotateX(-Math.PI / 2), stillFelt(palette.soil));
    earth.position.set(x, -0.13, z);
    earth.receiveShadow = true;

    // An old tin with its front cut away. The bail lies over the back.
    const lantern = new THREE.Group();
    const tin = card(palette.tin);
    tin.side = THREE.DoubleSide;
    const [open, round] = [0.85, Math.PI * 2];
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 22, 1, true, open, round - open * 2), tin);
    wall.position.y = 0.19;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.04, 20), tin);
    foot.position.y = 0.02;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.12, 20, 1, true), tin);
    roof.position.y = 0.41;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 18), tin);
    ring.position.y = 0.52;
    const stub = candleStub();
    stub.rotation.set(0, 0.5, 0);
    stub.scale.setScalar(0.85);
    stub.position.y = 0.12;
    const drop = (size: number, color: number, y: number) => {
      const piece = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8).scale(0.62, 1.45, 0.62), new THREE.MeshBasicMaterial({ color, fog: false }));
      piece.position.y = y;
      return piece;
    };
    this.flame.add(drop(0.042, palette.lampFar, 0.05), drop(0.024, 0xffc89a, 0.04));
    this.flame.position.set(0.012, 0.25, 0);
    lantern.add(wall, foot, roof, ring, stub, this.flame);
    lantern.traverse((piece) => (piece.castShadow = false));
    lantern.position.set(x, -0.13, z);
    lantern.rotation.set(0, 0.12, 0.03);
    this.haze.position.set(x, 0.16, z + 0.1);
    this.group.add(earth, lantern, this.haze);
  }

  /** It burns low, and it has burned for a long time. */
  update(seconds: number, still: boolean): void {
    if (still || !this.stepper.tick(seconds)) return;
    const { rand, flame } = this;
    flame.scale.set(1, 0.88 + rand() * 0.26, 1);
    flame.rotation.z = (rand() - 0.5) * 0.16;
    this.haze.material.opacity = 0.55 + rand() * 0.08;
  }
}

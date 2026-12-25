import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { card } from '../craft';
import { DIVE, type Owl } from './owl';

type Point = [x: number, y: number];

/** One wing seen from above, from its shoulder outwards. y points the way it flies. */
const WING: Point[] = [[0, 0.5], [1.1, 0.72], [2.1, 0.42], [2.9, -0.2], [2.3, -0.12], [2.2, -0.42], [1.65, -0.24], [1.5, -0.55], [0.95, -0.36], [0.7, -0.62], [0, -0.5]];
const BODY: Point[] = [[-0.3, 0.75], [-0.26, 1.02], [-0.12, 0.88], [0.12, 0.88], [0.26, 1.02], [0.3, 0.75], [0.36, 0.55], [0.36, -0.5], [0.22, -0.65], [0.42, -1.15], [0, -1.05], [-0.42, -1.15], [-0.22, -0.65], [-0.36, -0.5], [-0.36, 0.55]];

const cut = (points: Point[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** How far the wings are out in each pose, when it flaps: 1 is flat. */
const FLAP = [1, 0.94, 0.8, 0.66, 0.74, 0.9];

/** A wing shadow cut from ink-blue card that slides over the snow. Painted, so it costs no second light. */
export class OwlShadow {
  readonly group = new THREE.Group();
  private readonly wings: THREE.Mesh[];
  private readonly ink = new THREE.MeshBasicMaterial({ color: 0x070b1c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  private readonly stepper = new Stepper();

  constructor(private readonly ground: number) {
    // Lying flat, with its beak towards +z.
    const flat = (points: Point[]) => new THREE.Mesh(new THREE.ShapeGeometry(cut(points)).rotateX(Math.PI / 2), this.ink);
    // The wings begin at the shoulders, so that nothing is painted twice.
    this.wings = [flat(WING), flat(WING.map(([x, y]): Point => [-x, y]))];
    this.wings.forEach((wing, i) => (wing.position.x = i ? -0.36 : 0.36));
    this.group.add(flat(BODY), ...this.wings);
    this.group.scale.setScalar(1.25);
  }

  update({ state, at, heading, into }: Owl, seconds: number): void {
    const newPose = this.stepper.tick(seconds);
    const gone = state === 'away';
    this.group.visible = !gone;
    if (gone) {
      this.ink.opacity = 0;
      return;
    }
    // It glides: like Maude's, its place moves smoothly and only its pose steps.
    this.group.position.set(at.x, this.ground + 0.05, at.z);
    this.group.rotation.y = heading;
    this.ink.opacity = Math.min(0.82, this.ink.opacity + seconds * 1.6);
    // The closer to the ground, the smaller and darker.
    this.group.scale.setScalar(state === 'diving' ? THREE.MathUtils.lerp(1.25, 0.8, Math.min(1, into / DIVE)) : 1.25);
    if (!newPose) return;
    // A few beats, then a long glide.
    const beat = this.stepper.pose % 22;
    for (const wing of this.wings) wing.scale.x = beat < 12 ? FLAP[beat % FLAP.length] : 1;
  }
}

/** The Owl itself, in plain shapes. Its real puppet is a task of its own. */
export class PlainOwl {
  readonly group = new THREE.Group();
  private readonly wings: THREE.Group[];
  private readonly stepper = new Stepper();

  constructor(private readonly perch: { x: number; y: number; z: number }) {
    const add = (shape: THREE.BufferGeometry, color: number, [x, y, z]: number[], parent: THREE.Object3D = this.group) => {
      const mesh = new THREE.Mesh(shape, card(color));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    add(new THREE.SphereGeometry(0.42, 14, 10), palette.farRoof, [0, 0.55, 0]).scale.set(1, 1.35, 0.85);
    add(new THREE.SphereGeometry(0.33, 12, 9), palette.farWall, [0, 0.46, 0.13]).scale.set(1, 1.2, 0.8);
    for (const side of [-1, 1]) {
      add(new THREE.ConeGeometry(0.1, 0.26, 4), palette.farRoof, [side * 0.26, 1.13, 0]).rotation.z = -side * 0.35;
      add(new THREE.CylinderGeometry(0.185, 0.185, 0.04, 18).rotateX(Math.PI / 2), palette.farSnow, [side * 0.17, 0.83, 0.32]);
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14).rotateX(Math.PI / 2), palette.inkBlue, [side * 0.16, 0.83, 0.345]);
    }
    add(new THREE.ConeGeometry(0.06, 0.18, 4).rotateX(Math.PI), palette.shade, [0, 0.7, 0.38]);
    this.wings = [-1, 1].map((side) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.34, 0.75, 0);
      const shape = new THREE.ExtrudeGeometry(cut(WING.map(([x, y]): Point => [x * side * 0.62, y * 0.75])), { depth: 0.03, bevelEnabled: false });
      const feathers = add(shape, palette.farRoof, [0, 0, 0], wing);
      (feathers.material as THREE.Material).side = THREE.DoubleSide;
      this.group.add(wing);
      return wing;
    });
  }

  /** On its perch while it waits, out of sight while only its shadow shows, and coming down with its wings out. */
  update({ state, into }: Owl, light: Spot, seconds: number): void {
    this.group.visible = state === 'away' || state === 'diving';
    if (!this.stepper.tick(seconds)) return;
    const { pose } = this.stepper;
    if (state === 'diving') {
      const through = Math.min(1, into / DIVE);
      this.group.position.set(light.x, THREE.MathUtils.lerp(5.5, 0.8, through ** 0.6), light.z - THREE.MathUtils.lerp(4.5, 1.1, through));
      this.group.rotation.set(0.35, 0, 0);
      this.wings.forEach((wing, i) => wing.rotation.set(0, 0, (i ? 1 : -1) * (pose % 2 ? 0.5 : 0.28)));
      return;
    }
    const { x, y, z } = this.perch;
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, Math.atan2(light.x - x, light.z - z), pose % 40 < 4 ? 0.09 : 0);
    // Folded down its sides.
    this.wings.forEach((wing, i) => wing.rotation.set(0, (i ? 1 : -1) * 0.5, (i ? -1 : 1) * 1.45));
  }
}

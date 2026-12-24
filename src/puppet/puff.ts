import * as THREE from 'three/webgpu';
import type { Puppet } from './maude';
import { Stepper } from './stepper';

/** How much rounder she gets in the cold: sideways, up and lengthways. */
const FLUFFED = new THREE.Vector3(1.24, 1.14, 1.1);
/** Her wings sit on top of the feathers, so they are pushed out with them. */
const WINGS_OUT = 1.2;
const SHIVER = 0.011;

/** Maude puffs up when she is cold, a pose at a time, and then she shivers. It never touches her pose. */
export class Puff {
  /** Her body's own pieces, without the neck, wings and tail pinned to it. */
  private readonly fluff = new THREE.Group();
  private readonly middle: THREE.Vector3;
  private readonly wings: { joint: THREE.Object3D; x: number }[];
  private readonly stepper = new Stepper();
  private amount = 0;

  constructor({ joints }: Puppet) {
    const { body } = joints;
    const pinned = new Set<THREE.Object3D>(Object.values(joints));
    const pieces = body.children.filter((piece) => !pinned.has(piece));
    const size = new THREE.Box3();
    for (const piece of pieces) if (piece instanceof THREE.Mesh) {
      piece.geometry.computeBoundingBox();
      // Feathers are drawn many times from one shape, which says nothing about where they are.
      if (!(piece instanceof THREE.InstancedMesh)) size.union(piece.geometry.boundingBox!);
    }
    this.middle = size.getCenter(new THREE.Vector3());
    for (const piece of pieces) {
      piece.position.sub(this.middle);
      this.fluff.add(piece);
    }
    this.fluff.position.copy(this.middle);
    body.add(this.fluff);
    this.wings = [joints.wingRight, joints.wingLeft].map((joint) => ({ joint, x: joint.position.x }));
  }

  /** `chill` from 0, warm, to 1. */
  update(chill: number, seconds: number): void {
    if (!this.stepper.tick(seconds)) return;
    // A little each pose, up or down.
    this.amount += THREE.MathUtils.clamp(chill - this.amount, -0.08, 0.05);
    const { amount, stepper: { pose } } = this;
    this.fluff.scale.lerpVectors(new THREE.Vector3(1, 1, 1), FLUFFED, amount);
    for (const { joint, x } of this.wings) joint.position.x = x * THREE.MathUtils.lerp(1, WINGS_OUT, amount);
    // In bursts, because nobody shivers all the time.
    const shivers = amount > 0.55 && pose % 30 < 16;
    this.fluff.position.x = this.middle.x + (shivers ? (pose % 2 ? SHIVER : -SHIVER) : 0);
  }
}

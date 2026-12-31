import * as THREE from 'three/webgpu';
import type { Thing } from '../core/beak';
import type { Spot } from '../core/collide';
import { Swing } from '../core/swing';

/** Seconds to pass from the floor to her beak, or back. */
const HAND_OVER = 0.11;
/** Seconds for the glow to catch up with the pose. Hides the 12 jumps a second, but not the swing. */
const GLOW_LAG = 0.07;

/** The point a carried thing hangs from. */
export interface Holder {
  /** Between the halves of her beak, which steps with her poses. */
  grip: THREE.Vector3;
  /** Her real spot, which glides. */
  spot: Spot;
  heading: number;
}

interface Build {
  name: string;
  /** Its origin is the point she grips. */
  group: THREE.Group;
  /** Lies beside the group in the scene, not in it, and glides while the group steps. */
  glow?: { object: THREE.Object3D; below: number };
  /** From the grip to the base. */
  height: number;
  radius: number;
}

/** A thing Maude can carry, as it looks: hanging where it was built, in her beak, or standing on the floor. */
export class Prop implements Thing {
  readonly name: string;
  readonly radius: number;
  spot: Spot;
  gripHeight: number;
  /** Whether she can take it now. */
  takeable = (): boolean => true;
  private place: 'hanging' | 'held' | 'standing' = 'hanging';
  private readonly swing = new Swing();
  private readonly home: THREE.Vector3;
  private readonly cameFrom = new THREE.Vector3();
  private sinceMoved = HAND_OVER;
  private yaw: number;
  /** The gliding grip, measured from whatever carries it, so walking adds no lag. */
  private readonly soft = new THREE.Vector3();
  private readonly base = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();

  constructor(private readonly build: Build) {
    const { group, name, radius } = build;
    this.name = name;
    this.radius = radius;
    this.yaw = group.rotation.y;
    this.home = group.position.clone();
    this.base.copy(this.home);
    this.spot = { x: this.home.x, z: this.home.z };
    this.gripHeight = this.home.y;
    this.draw();
    this.drawGlow();
  }

  /** True while it stands on the ground, where she left it. */
  get left(): boolean {
    return this.place === 'standing';
  }

  /** `by` is the spot of whoever takes it. */
  pickUp(by: Spot): void {
    this.moveTo('held', new THREE.Vector3(by.x, 0, by.z));
  }

  putDown(spot: Spot, floor: number): void {
    this.home.set(spot.x, floor + this.build.height, spot.z);
    this.spot = { ...spot };
    this.gripHeight = this.home.y;
    this.moveTo('standing', this.home);
  }

  /** Moves it along while it stands, over ice for one. */
  slideTo(spot: Spot): void {
    if (this.place !== 'standing') return;
    this.home.set(spot.x, this.home.y, spot.z);
    this.base.copy(this.home);
    this.spot = { ...spot };
  }

  /** Hangs it from a hook, whoever has it. */
  hang(hook: THREE.Vector3): void {
    this.home.copy(hook);
    this.spot = { x: hook.x, z: hook.z };
    this.gripHeight = hook.y;
    this.moveTo('hanging', this.home);
  }

  /** A small push, as if a draught had caught it. */
  nudge(strength: number): void {
    if (this.place === 'hanging') this.swing.jolt(strength, strength * 0.3);
  }

  /** It has hit something while she carried it, and bounces back the way it came. */
  knock(heading: number, strength: number): void {
    if (this.place === 'held') this.swing.jolt(Math.sin(heading) * strength, Math.cos(heading) * strength);
  }

  /** `newPose` is true when the puppets change pose, which is when it may be seen to swing. */
  update(seconds: number, newPose: boolean, holder: Holder): void {
    const { group } = this.build;
    const held = this.place === 'held';
    const target = held ? holder.grip : this.home;
    this.sinceMoved = Math.min(HAND_OVER, this.sinceMoved + seconds);
    group.position.lerpVectors(this.cameFrom, target, THREE.MathUtils.smoothstep(this.sinceMoved / HAND_OVER, 0, 1));

    const before = this.base.clone().add(this.soft);
    if (held) {
      this.base.set(holder.spot.x, 0, holder.spot.z);
      this.spot = { x: target.x, z: target.z };
      this.gripHeight = target.y;
    }
    this.soft.lerp(group.position.clone().sub(this.base), 1 - Math.exp(-seconds / GLOW_LAG));

    if (seconds > 0) {
      const velocity = this.base.clone().add(this.soft).sub(before).divideScalar(seconds);
      if (held) this.swing.jolt(velocity.x - this.velocity.x, velocity.z - this.velocity.z);
      this.velocity.copy(velocity);
    }
    if (this.place === 'standing') this.swing.rest(seconds);
    else this.swing.update(seconds);

    if (newPose) {
      // The handle lies across her beak.
      if (held) this.yaw = holder.heading;
      this.draw();
    }
    this.drawGlow();
  }

  private moveTo(place: 'held' | 'standing' | 'hanging', base: THREE.Vector3): void {
    this.place = place;
    this.cameFrom.copy(this.build.group.position);
    this.sinceMoved = 0;
    // Measure the glide from the new place, without moving the glow.
    this.soft.add(this.base).sub(base);
    this.base.copy(base);
  }

  private draw(): void {
    this.build.group.rotation.set(-this.swing.z, 0, this.swing.x);
    this.build.group.rotateY(this.yaw);
  }

  private drawGlow(): void {
    const { glow } = this.build;
    if (!glow) return;
    const { x, z } = this.swing;
    glow.object.position.copy(this.base).add(this.soft);
    glow.object.position.x += Math.sin(x) * glow.below;
    glow.object.position.y -= Math.cos(x) * Math.cos(z) * glow.below;
    glow.object.position.z += Math.sin(z) * glow.below;
  }
}

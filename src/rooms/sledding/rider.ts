import * as THREE from 'three/webgpu';
import { buildMaudeForRoom, type Puppet } from '../../puppet/maude';
import { CHOSEN, designs } from '../../puppet/designs';
import { maudePose, Poser } from '../../puppet/poses';
import { seeded, shiftGrain } from '../../puppet/craft';
import { Stepper } from '../../puppet/stepper';
import { GRIP, buildScoop, lump } from './shapes';
import { ground } from './course';
import { SPIN_SECONDS, type Run } from './run';

/** She sits towards the back of the pan. */
const SEAT = { x: 0, y: 0.06, z: -0.12 };
/** How far round she turns her head to look at the player, who is behind her. */
const OVER_SHOULDER = -2.45;

/** Maude in the scoop. The scoop glides, and she changes pose 12 times a second. */
export class Rider {
  readonly group = new THREE.Group();
  /** Where the lantern hangs. */
  readonly grip = new THREE.Object3D();
  readonly puppet: Puppet;
  private readonly poser: Poser;
  private readonly stepper = new Stepper();
  private readonly grain = seeded(97);
  private readonly scoop = buildScoop();
  private readonly hat: THREE.Mesh;
  private pitch = 0;
  private roll = 0;
  private sinceLanding = 9;
  /** Seconds since something happened that she would like the player to know about. */
  private sinceShame = 9;
  private inAir = 0;
  private readonly head = new THREE.Vector3();

  constructor() {
    this.puppet = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!);
    this.poser = new Poser(this.puppet);
    this.group.rotation.order = 'YXZ';
    this.grip.position.set(0, GRIP.up, GRIP.ahead);
    this.scoop.add(this.grip);
    this.hat = lump(0.15, 0.09, 0.16, 1.1);
    this.hat.position.set(0, 0.17, 0);
    this.puppet.joints.head.add(this.hat);
    this.reset();
  }

  reset(): void {
    this.group.add(this.scoop, this.puppet.root);
    this.scoop.visible = true;
    this.puppet.root.visible = true;
    this.puppet.root.position.set(SEAT.x, SEAT.y, SEAT.z);
    this.puppet.root.rotation.set(0, 0, 0);
    this.hat.visible = false;
    this.pitch = this.roll = this.inAir = 0;
    this.sinceLanding = this.sinceShame = 9;
    this.stepper.hurry();
  }

  landed(): void {
    this.sinceLanding = 0;
    this.stepper.hurry();
  }

  ashamed(): void {
    this.sinceShame = 0;
  }

  /** The top of her head, in the world. */
  get crown(): THREE.Vector3 {
    this.puppet.joints.comb.updateWorldMatrix(true, false);
    return this.puppet.joints.comb.getWorldPosition(this.head).add(new THREE.Vector3(0, 0.07, 0));
  }

  /** True when she has just changed pose. */
  update(run: Run, seconds: number): boolean {
    this.sinceLanding += seconds;
    this.sinceShame += seconds;
    this.inAir = run.airborne ? this.inAir + seconds : 0;
    const { x, y, s, speed, aside } = run;
    const ahead = 0.5;
    const slope = run.airborne ? THREE.MathUtils.clamp(run.rises / Math.max(5, speed), -0.55, 0.45) : (ground(x, s + ahead) - ground(x, s - ahead)) / (ahead * 2);
    const quick = 1 - Math.exp(-seconds * (run.airborne ? 5 : 14));
    this.pitch += (-Math.atan(slope) - this.pitch) * quick;
    this.roll += (aside * 0.045 - this.roll) * (1 - Math.exp(-seconds * 9));
    const spun = run.spin > 0 ? 1 - run.spin / SPIN_SECONDS : 1;
    const spin = THREE.MathUtils.smootherstep(spun, 0, 1) * Math.PI * 2;
    this.group.position.set(x, y, -s);
    this.group.rotation.set(this.pitch, Math.atan2(aside, -Math.max(3, speed)) + spin, this.roll);

    if (!this.stepper.tick(seconds)) return false;
    this.pose(run);
    return true;
  }

  private pose(run: Run): void {
    const { pose } = this.stepper;
    const flip = pose % 2 ? 1 : -1;
    const lean = THREE.MathUtils.clamp(this.roll, -0.3, 0.3);
    let posture = { fold: 1, body: 0.06, neck: 0.06, head: -0.06, roll: lean * 0.7, wings: 0.22 + Math.abs(lean) * 0.8, raise: 0, tail: 0, shut: false };
    // In the air she flies, as far as she is concerned.
    if (this.inAir > 0.1) posture = { ...posture, body: -0.12, neck: -0.12, wings: flip > 0 ? 1 : 0.4, raise: flip > 0 ? 0.7 : 0.1, tail: -0.15 };
    else if (this.sinceLanding < 0.3) posture = { ...posture, body: 0.2, neck: 0.22, wings: 0.55, tail: 0.15, shut: true };
    // Braced, on the way into a bump that has already happened.
    else if (this.sinceShame < 0.4) posture = { ...posture, body: -0.18, neck: -0.25, wings: 0.8, shut: true };
    const looks = this.sinceShame > 0.8 && this.sinceShame < 2.4 ? OVER_SHOULDER : !run.going && pose % 70 > 26 && pose % 70 < 52 ? OVER_SHOULDER : -lean * 1.2;
    const shown = maudePose(pose, 0, 0, { carrying: false, noticing: looks, peck: null, posture });
    this.poser.show(shown);
    shiftGrain(this.grain);
  }

  /** Into the heap: both of them are gone. */
  hide(): void {
    this.scoop.visible = false;
    this.puppet.root.visible = false;
  }

  /** Her head comes up out of the snow, at `from` going by, with some of it still on her. */
  emerge(scene: THREE.Object3D, top: THREE.Vector3, since: number, seconds: number): void {
    const { root } = this.puppet;
    if (root.parent !== scene) {
      scene.add(root);
      root.rotation.set(0, 0, 0);
      this.hat.visible = true;
      this.stepper.hurry();
    }
    root.visible = true;
    if (!this.stepper.tick(seconds)) return;
    const { pose } = this.stepper;
    const up = since < 0.12 ? 0.35 : since < 0.25 ? 1.12 : since < 0.36 ? 0.93 : 1;
    root.position.copy(top).add(new THREE.Vector3(0, -0.36 - 0.6 * (1 - up), 0));
    // One way, the other way, and then at the player, for as long as it takes.
    const looks = since < 0.6 ? 0 : since < 1.2 ? 0.9 : since < 1.8 ? -0.9 : 0;
    this.poser.show(maudePose(pose, 0, 0, { carrying: false, noticing: looks, peck: null, posture: { fold: 1, neck: -0.05, shut: since < 0.4 || (since > 2.4 && since < 2.6) } }));
    shiftGrain(this.grain);
  }
}

import * as THREE from 'three/webgpu';
import { buildOwl, type OwlPuppet } from './owl';
import type { OwlDesign } from './owlDesigns';
import { betweenPoses, owlPose, setOwlPose, type OwlAct, type OwlPose } from './owlPoses';
import { Stepper } from './stepper';

/** How tall the Owl is in the field, where Maude is 1. */
export const OWL_TALL = 1.9;
/** Units a second on the wing. Maude walks 1.9. */
const SPEED = 4.2;
/** Seconds to get ready to leave, to change from one pose to another, and to put the brakes on. */
const CROUCH = 0.3;
const CHANGE = 0.25;
const BRAKE = 0.75;
/** How far its head turns before its feet have to follow. */
const NECK = 2.9;
/** Radians a pose. It doesn't hurry. */
const HEAD_SPEED = 0.35;

const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

interface Flight {
  /** Seconds since it left. */
  gone: number;
  path: THREE.CatmullRomCurve3;
  seconds: number;
  /** Which way it faces when it has landed. */
  facing: number;
  done?: () => void;
}

/**
 * The Owl, alive: it perches, talks, flies from place to place and comes down on things.
 * It knows nothing about lanterns or rules. Whoever does can tell it what to do with `act`,
 * `flyTo` and `swoop`, or carry it along by hand with `place`.
 */
export class OwlBird {
  readonly group = new THREE.Group();
  readonly puppet: OwlPuppet;
  /** Where a card with its words can hang, above its head. */
  readonly speech = new THREE.Vector3();
  private doing: OwlAct = 'perched';
  private into = 0;
  private watched: THREE.Vector3 | null = null;
  private look = 0;
  private flight: Flight | null = null;
  private roll = 0;
  private from: OwlPose;
  private shown: OwlPose;
  private readonly stepper = new Stepper();
  private paleness = 1;
  /** Its materials, which are nobody else's, and their true colours. */
  private readonly colors = new Map<THREE.MeshStandardMaterial, THREE.Color>();

  constructor(design: OwlDesign, readonly tall = OWL_TALL) {
    this.puppet = buildOwl(design);
    this.puppet.root.scale.setScalar(tall / this.puppet.height);
    this.group.add(this.puppet.root);
    this.puppet.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.MeshStandardMaterial;
      if (!this.colors.has(material)) this.colors.set(material, material.color.clone());
    });
    this.shown = this.from = owlPose('perched', 0, 0);
    this.show();
  }

  /**
   * How pale it is, next to its true colours. About 2 where only the moon reaches it, or it
   * is a black shape on a branch; 1 beside a lantern. It can change as it flies from one to the other.
   */
  set pale(amount: number) {
    if (amount === this.paleness) return;
    this.paleness = amount;
    for (const [material, color] of this.colors) material.color.copy(color).multiplyScalar(amount);
  }

  get pale(): number {
    return this.paleness;
  }

  get act(): OwlAct {
    return this.doing;
  }

  get flying(): boolean {
    return this.flight !== null;
  }

  /** Which way it faces, as a heading: 0 is +z. */
  get heading(): number {
    return this.group.rotation.y;
  }

  /** Starts something new at the next pose. Doing the same thing again starts it over only if `again`. */
  do(act: OwlAct, again = false): void {
    if (act === this.doing && !again) return;
    this.from = this.shown;
    this.doing = act;
    this.into = 0;
    this.stepper.hurry();
  }

  /** Follows something with its head, or, with null, stops caring. */
  watch(point: THREE.Vector3 | null): void {
    this.watched = point;
  }

  /** Puts it somewhere at once, for whoever moves it by hand. */
  place(position: THREE.Vector3, heading: number): void {
    this.flight = null;
    this.group.position.copy(position);
    this.group.rotation.y = heading;
  }

  /** Takes off, flies past every point in turn, and lands on the last. */
  flyTo(points: THREE.Vector3[], facing: number, done?: () => void): void {
    this.set(new THREE.CatmullRomCurve3([this.group.position.clone(), ...points.map((point) => point.clone())], false, 'centripetal'), SPEED, facing, done);
    this.do('crouching', true);
  }

  /** Drops on something from above, feet first. `done` runs as it gets there. */
  swoop(target: THREE.Vector3, seconds: number, done?: () => void): void {
    const start = this.group.position.clone();
    const facing = Math.atan2(target.x - start.x, target.z - start.z);
    // Down first and then along, so it comes in under the branches.
    const middle = start.clone().lerp(target, 0.55).setY(THREE.MathUtils.lerp(start.y, target.y, 0.72));
    this.flight = { gone: 0, path: new THREE.CatmullRomCurve3([start, middle, target.clone()], false, 'centripetal'), seconds, facing, done };
    this.do('swooping', true);
  }

  private set(path: THREE.CatmullRomCurve3, speed: number, facing: number, done?: () => void): void {
    // Slow at both ends, so it needs a little longer than the distance says.
    this.flight = { gone: 0, path, seconds: Math.max(1.6, path.getLength() / speed + 0.8), facing, done };
  }

  update(seconds: number): void {
    this.into += seconds;
    if (this.flight) this.fly(this.flight, seconds);
    else if (this.doing === 'landing' && this.into > 0.2) this.do('perched');
    this.speech.copy(this.group.position);
    this.speech.y += this.tall + 0.5;
    // Its place glides. Only its pose steps.
    if (this.stepper.tick(seconds)) this.show();
  }

  private fly(flight: Flight, seconds: number): void {
    const swooping = this.doing === 'swooping';
    if (this.doing === 'crouching') {
      if (this.into < CROUCH) return;
      this.do('flying');
    }
    flight.gone += seconds;
    const t = Math.min(1, flight.gone / flight.seconds);
    // A stoop only gets faster. A flight eases away and eases in.
    const along = swooping ? t ** 1.5 : THREE.MathUtils.lerp(t, THREE.MathUtils.smoothstep(t, 0, 1), 0.75);
    const { path } = flight;
    this.group.position.copy(path.getPointAt(along));
    const ahead = path.getTangentAt(along);
    const left = flight.seconds - flight.gone;
    if (!swooping) {
      if (left < BRAKE) this.do('landing');
      // It beats its wings to climb, and otherwise mostly doesn't bother.
      else if (this.doing !== 'landing') this.do(ahead.y > 0.12 || flight.gone < 1 ? 'flying' : 'gliding');
    }
    const level = Math.hypot(ahead.x, ahead.z);
    const wanted = left < BRAKE || level < 0.2 ? flight.facing : Math.atan2(ahead.x, ahead.z);
    const turn = turnBetween(this.group.rotation.y, wanted) * (1 - Math.exp(-seconds * 6));
    this.group.rotation.y += turn;
    this.roll = THREE.MathUtils.damp(this.roll, THREE.MathUtils.clamp((-turn / Math.max(seconds, 1e-3)) * 0.22, -0.5, 0.5), 5, seconds);
    if (t < 1) return;
    this.flight = null;
    this.group.rotation.y = flight.facing;
    flight.done?.();
  }

  private show(): void {
    const { pose } = this.stepper;
    const target = owlPose(this.doing, this.into, pose, this.glance());
    this.shown = this.into < CHANGE ? betweenPoses(this.from, target, this.into / CHANGE) : target;
    this.shown = { ...this.shown, roll: this.flight ? this.roll : 0 };
    setOwlPose(this.puppet, this.shown, pose);
  }

  /** Where its head points to follow what it watches, a bit further round with each pose. */
  private glance(): number | null {
    if (!this.watched) {
      this.look = 0;
      return null;
    }
    const { x, z } = this.group.position;
    const wanted = turnBetween(this.group.rotation.y, Math.atan2(this.watched.x - x, this.watched.z - z));
    // Straight behind, it goes back the long way round the front rather than unscrew itself.
    const reach = THREE.MathUtils.clamp(wanted, -NECK, NECK);
    this.look += THREE.MathUtils.clamp(reach - this.look, -HEAD_SPEED, HEAD_SPEED);
    return this.look;
  }
}

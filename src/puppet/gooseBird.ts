import * as THREE from 'three/webgpu';
import { buildGoose, type GoosePuppet } from './goose';
import type { GooseDesign } from './gooseDesigns';
import { betweenGoosePoses, gooseActEnds, goosePose, setGoosePose, type GooseAct, type GoosePose } from './goosePoses';
import { Paleness } from './plumage';
import { Stepper } from './stepper';

/** Units a second over the ice. Maude walks 1.9. */
const SPEED = 1.5;
/** Seconds to change from one pose to another. */
const CHANGE = 0.2;
/** Seconds with his wings out, at both ends of a slide. */
const BALANCE = 0.75;
/** How far his head turns before his feet have to follow. */
const NECK = 2.6;
/** Radians a pose. */
const HEAD_SPEED = 0.28;

const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

interface Slide {
  gone: number;
  seconds: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** Headings: where he started, along the way, and at the end. */
  turned: [number, number, number];
  /** What he keeps doing on the way, instead of standing to attention. */
  as: GooseAct | null;
  done?: () => void;
}

/**
 * Colonel Brant, alive: he guards, talks, honks, does paperwork, and slides over the ice without
 * moving his feet. He knows nothing about creeks or rules. Whoever does can tell him what to do
 * with `do` and `slideTo`, or carry him along by hand with `place`.
 */
export class GooseBird {
  readonly group = new THREE.Group();
  readonly puppet: GoosePuppet;
  /** Where a card with his words can hang, above his head. */
  readonly speech = new THREE.Vector3();
  private doing: GooseAct = 'guarding';
  private into = 0;
  private watched: THREE.Vector3 | null = null;
  private look = 0;
  private slide: Slide | null = null;
  private from: GoosePose;
  private shown: GoosePose;
  private readonly stepper = new Stepper();
  private readonly paleness: Paleness;

  constructor(design: GooseDesign) {
    this.puppet = buildGoose(design);
    this.group.add(this.puppet.root);
    this.paleness = new Paleness(this.puppet.root);
    this.shown = this.from = goosePose('guarding', 0, 0);
    this.show();
  }

  /** How pale he is, next to his true colours: 1 beside a lantern, about 2 where only the moon reaches him. */
  set pale(amount: number) {
    this.paleness.value = amount;
  }

  get pale(): number {
    return this.paleness.value;
  }

  get act(): GooseAct {
    return this.doing;
  }

  get sliding(): boolean {
    return this.slide !== null;
  }

  /** Which way he faces, as a heading: 0 is +z. */
  get heading(): number {
    return this.group.rotation.y;
  }

  /** The flat of his back. Whoever sits on him can be added to it, and then moves with him. */
  get seat(): THREE.Object3D {
    return this.puppet.seat;
  }

  /** The end of his bill. Whatever he carries hangs from it. */
  get beakTip(): THREE.Object3D {
    return this.puppet.joints.beakTip;
  }

  /** Starts something new at the next pose. Doing the same thing again starts it over only if `again`. */
  do(act: GooseAct, again = false): void {
    if (act === this.doing && !again) return;
    this.from = this.shown;
    this.doing = act;
    this.into = 0;
    this.stepper.hurry();
  }

  /** Follows something with his head, or, with null, stops caring. */
  watch(point: THREE.Vector3 | null): void {
    this.watched = point;
  }

  /** Puts him somewhere at once, for whoever moves him by hand. */
  place(position: THREE.Vector3, heading: number): void {
    this.slide = null;
    this.group.position.copy(position);
    this.group.rotation.y = heading;
  }

  /**
   * Crosses the ice standing to attention, with a wing out at both ends. `as` is something to keep
   * doing on the way instead, such as carrying somebody.
   */
  slideTo(target: THREE.Vector3, facing: number, done?: () => void, as: GooseAct | null = null): void {
    const from = this.group.position.clone();
    const far = Math.hypot(target.x - from.x, target.z - from.z);
    const way = far < 0.05 ? facing : Math.atan2(target.x - from.x, target.z - from.z);
    // He eases away and eases in, so it takes longer than the distance says.
    this.slide = { gone: 0, seconds: Math.max(BALANCE * 2, (far / SPEED) * 1.35 + 0.4), from, to: target.clone(), turned: [this.heading, way, facing], as, done };
    this.do(as ?? 'balancing', as === null);
  }

  update(seconds: number): void {
    this.into += seconds;
    if (this.slide) this.glide(this.slide, seconds);
    else if (this.into >= (gooseActEnds[this.doing] ?? Infinity)) this.do('guarding');
    this.speech.copy(this.group.position);
    // It comes down with him when he sits.
    this.speech.y += this.puppet.height + 0.35 - this.shown.sit * 1.05;
    // His place glides. Only his pose steps.
    if (this.stepper.tick(seconds)) this.show();
  }

  private glide(slide: Slide, seconds: number): void {
    slide.gone += seconds;
    const t = Math.min(1, slide.gone / slide.seconds);
    this.group.position.lerpVectors(slide.from, slide.to, THREE.MathUtils.smootherstep(t, 0, 1));
    const [start, way, end] = slide.turned;
    const first = THREE.MathUtils.smoothstep(slide.gone, 0, BALANCE);
    const last = THREE.MathUtils.smoothstep(slide.gone, slide.seconds - BALANCE, slide.seconds);
    const along = start + turnBetween(start, way) * first;
    this.group.rotation.y = along + turnBetween(along, end) * last;
    if (!slide.as) this.do(slide.gone < BALANCE || slide.seconds - slide.gone < BALANCE ? 'balancing' : 'sliding');
    if (t < 1) return;
    this.slide = null;
    this.group.rotation.y = end;
    if (!slide.as) this.do('guarding');
    slide.done?.();
  }

  private show(): void {
    const { pose } = this.stepper;
    const target = goosePose(this.doing, this.into, pose, this.glance());
    this.shown = this.into < CHANGE ? betweenGoosePoses(this.from, target, this.into / CHANGE) : target;
    setGoosePose(this.puppet, this.shown, pose);
  }

  /** Where his head points to follow what he watches, a bit further round with each pose. */
  private glance(): number | null {
    if (!this.watched) {
      this.look = 0;
      return null;
    }
    const { x, z } = this.group.position;
    const reach = THREE.MathUtils.clamp(turnBetween(this.heading, Math.atan2(this.watched.x - x, this.watched.z - z)), -NECK, NECK);
    this.look += THREE.MathUtils.clamp(reach - this.look, -HEAD_SPEED, HEAD_SPEED);
    return this.look;
  }
}

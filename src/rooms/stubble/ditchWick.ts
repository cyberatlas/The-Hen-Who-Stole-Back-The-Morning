import * as THREE from 'three/webgpu';
import type { Prop } from '../../puppet/prop';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import { buildWick } from '../../puppet/wick';
import { ditchLines, type DitchTopic } from '../../story/ditchLines';
import type { CardText } from '../../story/performance';
import { Talk } from '../../story/talk';
import { trailLines, type TrailTopic } from '../../story/trailLines';
import type { Spot } from '../../core/collide';
import type { Ditch } from './ditch';

/** How near Maude has to be to hear him, and how near the ice the lantern has to be for him to say so. */
const HEARS = 5.5;
const BY_THE_ICE = 3.2;
/** Seconds of getting nowhere before he says something, and before he says it again. */
const FIRST: Record<'snow' | 'nowhere', number> = { snow: 20, nowhere: 14 };
const AGAIN = 120;
/** The same for a peck at the dark ice, which always deserves an answer. */
const DARK_AGAIN = 12;
/** How far from the lantern he circles, how far off he goes to look at what stops the light, and how near that has to be. */
const CIRCLE = 0.27;
const DRIFTS = 1.7;
const SEES = 4.5;

/** Wick at the ditch: he stays with the lantern, and drifts off towards the snow that stops its light. */
export class DitchWick {
  readonly group: THREE.Group;
  private readonly moth = buildWick();
  private readonly stepper = new Stepper();
  private readonly talk: Talk;
  private readonly told = new Set<DitchTopic>();
  private readonly at = new THREE.Vector3();
  private readonly mouth = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private facing = 0;
  private seconds = 0;
  /** What is wrong, and for how long it has been. */
  private trouble: keyof typeof FIRST | null = null;
  private lasted = 0;
  private known = 0;
  /** She has tried the dark ice, and he hasn't answered yet. */
  private tried = false;
  private sinceDark = Infinity;

  constructor(lantern: Prop, mumble: () => void) {
    this.group = this.moth.root;
    this.talk = new Talk(mumble);
    this.at.set(lantern.spot.x, 0.7, lantern.spot.z);
    this.strike();
  }

  get words(): CardText | null {
    return this.talk.words;
  }

  get speech(): THREE.Vector3 {
    return this.mouth.copy(this.at).add(UP);
  }

  /** Something about the trail or the Owl, whenever the field thinks it is time. */
  remark(topic: TrailTopic): void {
    if (!this.talk.talking) this.talk.say(trailLines[topic]);
  }

  /** She pecks at the dark ice, or stands on it. He answers as soon as he is near enough. */
  darkIce(): void {
    if (this.sinceDark > DARK_AGAIN) this.tried = true;
  }

  hush(): void {
    this.talk.hush();
  }

  /** `fetches` while she should come and get the lantern: then he leaves it, and hovers beside her. */
  update(maude: Spot, lantern: Prop, ditch: Ditch, fetches: boolean, seconds: number): void {
    this.seconds += seconds;
    this.talk.update(seconds);
    const hears = Math.hypot(maude.x - this.at.x, maude.z - this.at.z) < HEARS;
    const { away } = ditch.course.nearest(lantern.spot);
    const lit = ditch.light.glow > 0;
    if (hears && away < BY_THE_ICE && !lit) this.once('arrive');
    if (hears && lit) this.once('minding');
    this.sinceDark += seconds;
    if (lit || !lantern.left) this.tried = false;
    if (this.tried && hears && !this.talk.talking) {
      this.talk.say(ditchLines.dark);
      [this.tried, this.sinceDark] = [false, 0];
    }
    // Every kick is progress, so the clock starts again.
    const trouble = lit ? (ditch.stoppedBy === 'snow' ? 'snow' : null) : lantern.left && !fetches && this.told.has('arrive') ? 'nowhere' : null;
    if (trouble !== this.trouble || ditch.light.changes !== this.known) this.lasted = 0;
    [this.trouble, this.known] = [trouble, ditch.light.changes];
    this.lasted += seconds;
    if (trouble && hears && !this.talk.talking && this.lasted > (this.told.has(trouble) ? AGAIN : FIRST[trouble])) {
      this.told.add(trouble);
      this.talk.say(ditchLines[trouble]);
      this.lasted = 0;
    }
    this.fly(maude, lantern, ditch, fetches, seconds);
    if (this.stepper.tick(seconds)) this.strike();
    this.group.position.copy(this.at);
  }

  private once(topic: DitchTopic): void {
    if (this.told.has(topic)) return;
    this.told.add(topic);
    this.talk.say(ditchLines[topic]);
  }

  private fly(maude: Spot, { spot, gripHeight }: Prop, ditch: Ditch, fetches: boolean, seconds: number): void {
    const { at, target } = this;
    const [dx, dz] = [ditch.reached.x - spot.x, ditch.reached.z - spot.z];
    const far = Math.hypot(dx, dz);
    // He goes to look at what stops it, again and again, and never stays away from the lamp for long.
    const looks = ditch.stoppedBy === 'snow' && far < SEES ? 0.5 - 0.5 * Math.cos(this.seconds * 1.1) : 0;
    const lean = (looks * Math.min(DRIFTS, far)) / Math.max(far, 0.01);
    const round = this.seconds * 2.3;
    target.set(
      spot.x + Math.sin(round) * CIRCLE + dx * lean,
      THREE.MathUtils.lerp(gripHeight + 0.14, 0.42, looks) + 0.07 * Math.sin(this.seconds * 3.7) + 0.03 * Math.sin(this.seconds * 9),
      spot.z + Math.cos(round) * CIRCLE + dz * lean,
    );
    if (fetches) {
      // Between her and the lamp, so that he shows the way back.
      const [lx, lz] = [spot.x - maude.x, spot.z - maude.z];
      const off = 0.85 / Math.max(0.85, Math.hypot(lx, lz));
      target.set(maude.x + lx * off + Math.sin(round) * 0.16, 0.95 + 0.07 * Math.sin(this.seconds * 3.7), maude.z + lz * off + Math.cos(round) * 0.16);
    }
    const before = at.clone();
    // From far away he comes in at the edge of the picture.
    if (at.distanceTo(target) > 6) at.sub(target).setLength(4).add(target);
    else at.lerp(target, 1 - Math.exp(-3.2 * seconds));
    const wanted = this.words ? Math.atan2(maude.x - at.x, maude.z - at.z) : Math.atan2(at.x - before.x, at.z - before.z);
    this.facing += turnBetween(this.facing, wanted) * (1 - Math.exp(-6 * seconds));
  }

  private strike(): void {
    const { moth } = this;
    const { pose } = this.stepper;
    const flap = [0.95, 0.25, -0.35, 0.3][pose % 4];
    for (const [i, wing] of moth.wings.entries()) wing.rotation.z = (i ? 1 : -1) * flap;
    moth.root.rotation.set(-0.35, this.facing, Math.sin(pose * 0.9) * 0.12, 'YXZ');
    moth.head.rotation.set(0.25 + (this.words !== null && pose % 4 < 2 ? -0.2 : 0), 0, 0);
  }
}

const UP = new THREE.Vector3(0, 0.2, 0);

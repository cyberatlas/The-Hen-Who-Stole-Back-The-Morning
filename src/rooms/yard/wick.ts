import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import type { Prop } from '../../puppet/prop';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import { buildWick } from '../../puppet/wick';
import type { CardText } from '../../story/performance';
import { Talk } from '../../story/talk';
import { wickLines, type WickTopic } from '../../story/wickLines';
import { errand as places } from './layout';
import { TOO_BIG, type Washing } from './washing';

/** How near Maude comes before he whispers to her, and how near she must be for the rest. */
const WHISPERS = 8.5;
const HEARS = 5;
/** Seconds without getting anywhere before he helps. */
const STUCK = 16;
const IDEA = 15;
/** Seconds before he says the same thing again to a player who is still looking. */
const AGAIN = 120;
/** How near the truck she is, or the lantern she left a little too far off, before he hints. And after how many seconds there. */
const BY_THE_TRUCK = { here: 3, almost: 4.5, hintsAfter: { stay: 18, closer: 10, melting: 0 } };
/** How far from the lantern he flies, and how far he leans towards what matters. */
const CIRCLE = 0.27;
const LEANS = 0.9;
/** And while he says where to go. */
const POINTS = 1.15;
/** Seconds of being stunned by the glass. */
const TINK = 0.8;

/** What there is to do next, and where. */
export interface Errand {
  id: 'porch' | 'soot' | 'oil' | 'lamp' | 'light' | 'prints';
  spot: Spot;
}

export interface Surroundings {
  maude: Spot;
  lantern: Prop;
  washing: Washing;
  errand: Errand;
  /** Somebody else is talking. */
  quiet: boolean;
  outdoors: boolean;
  /** What she has just pecked at for fun, and what she sits on. */
  pecked?: string | null;
  seat?: string | null;
  /** What she has just dug up. */
  found?: string | null;
  /** How warm the truck's hood is, from 0 to 1. */
  hood?: number;
}

/** What he says about each errand, once, and after how many seconds of quiet. */
const remarks: Record<Errand['id'], [topic: WickTopic, after: number][]> = {
  porch: [['holes', 7], ['sock', 9]],
  soot: [],
  oil: [],
  lamp: [['hidden', 1]],
  light: [],
  prints: [['prints', 4]],
};

/** A hint at what comes next, and how many seconds into the errand he first gives it. He says what is wanted, never how to do it. */
const nudges: Partial<Record<Errand['id'], [topic: WickTopic, after: number]>> = {
  porch: ['nudgePorch', 30],
  soot: ['nudgeSoot', 16],
  oil: ['nudgeOil', 32],
  light: ['nudgeLight', 16],
};
const pointing = new Set<CardText>([...Object.values(nudges).flatMap(([topic]) => [...wickLines[topic]]), wickLines.wants[0]]);

/** And about what she gets up to on the way, once each. */
const asides: Record<string, WickTopic> = {
  'peck pumpkin': 'pumpkinPecked', 'peck woodpile': 'woodpilePecked', 'peck gate': 'gatePecked', 'peck sheet': 'sheetPecked', 'peck door': 'doorPecked',
  'sit pumpkin': 'pumpkinSat', 'sit tire': 'tireSat', 'sit log': 'logSat',
  'find worm': 'wormFound', 'find clock': 'clockFound', 'find nose': 'noseFound', 'find button': 'buttonFound',
};

/** Wick the moth. He hides in a sock until the monster is unmasked, and lives by the lantern ever after. */
export class Wick {
  readonly group: THREE.Group;
  /** In the sock, with her as he introduces himself, or at home by the lantern. */
  state: 'hiding' | 'greeting' | 'free' = 'hiding';
  private readonly moth = buildWick();
  private readonly stepper = new Stepper();
  private readonly talk: Talk;
  private readonly begun = new Set<WickTopic>();
  private readonly told = new Set<WickTopic>();
  private readonly home: THREE.Vector3;
  private readonly at = new THREE.Vector3();
  private readonly mouth = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly heading: number;
  /** How high the top of the sock is. */
  private readonly rim: number;
  private facing: number;
  private seconds = 0;
  /** Since he last had something new to go on. */
  private waited = 0;
  /** Since this errand began, or since he last said where to go. */
  private lost = 0;
  /** What he could say at the truck, and for how long that has been so. */
  private atTruck: keyof typeof BY_THE_TRUCK.hintsAfter | null = null;
  private lingers = 0;
  private scares = 0;
  private errand: Errand['id'] | null = null;
  private sinceTink = 100;
  private wasUnmasked = false;

  constructor(sock: THREE.Vector3, facing: number, mumble: () => void = () => {}) {
    this.home = sock.clone();
    this.rim = sock.y;
    this.facing = facing;
    this.heading = facing;
    this.at.copy(sock);
    this.group = this.moth.root;
    this.talk = new Talk(mumble);
    this.strike();
  }

  /** What he has said already, apart from what he has still to get out. */
  get heard(): WickTopic[] {
    return [...this.told];
  }

  /** He came along on an earlier visit, and has said these things. */
  resume(told: string[]): void {
    this.state = 'free';
    this.wasUnmasked = true;
    this.begun.add('hello');
    for (const topic of told) if (topic in wickLines) this.told.add(topic as WickTopic);
    this.strike();
  }

  get words(): CardText | null {
    return this.talk.words;
  }

  get talking(): boolean {
    return this.talk.talking;
  }

  get pose(): number {
    return this.stepper.pose;
  }

  /** True once he has said who he is, and the two of them can go. */
  get settled(): boolean {
    return this.state === 'free' && (!this.talking || this.sinceTink > 1.5);
  }

  /** Where his card hangs. */
  get speech(): THREE.Vector3 {
    return this.mouth.copy(this.at).add(UP);
  }

  /** True for a moment after he has flown into the glass. */
  get tinking(): boolean {
    return this.sinceTink < TINK;
  }

  update(around: Surroundings, seconds: number): void {
    this.seconds += seconds;
    this.waited += seconds;
    this.sinceTink += seconds;
    this.talk.update(seconds);
    // The sight of the flame is too much for him.
    if (this.state === 'greeting' && (this.words === wickLines.tink[0] || this.words === wickLines.tinkLit[0])) {
      this.state = 'free';
      this.sinceTink = 0;
    }
    if (this.state === 'hiding') this.hide(around);
    else if (this.state === 'free') this.help(around, seconds);
    this.fly(around, seconds);
    if (this.stepper.tick(seconds)) this.strike();
    this.group.position.copy(this.at);
  }

  /** True once the first card of a topic has come up, while its talk goes on. */
  private said(topic: WickTopic): boolean {
    if (this.words === wickLines[topic][0]) this.begun.add(topic);
    return this.begun.has(topic);
  }

  /** He has begun to say who he is, and is out of the sock. */
  private get introduced(): boolean {
    return this.said('hello') || this.said('helloLit');
  }

  private say(...topics: WickTopic[]): void {
    for (const topic of topics) {
      this.told.add(topic);
      this.talk.say(wickLines[topic]);
    }
    this.waited = 0;
  }

  private hide({ maude, lantern, washing, errand, quiet }: Surroundings): void {
    if (washing.giant) {
      this.state = 'greeting';
      this.talk.hush();
      if (errand.id === 'prints') this.say('giant', 'helloLit', 'tinkLit');
      else if (errand.id === 'porch') this.say('giant', 'hello', 'tink', 'wants');
      // She has been to the porch already, so he goes straight on to what comes next.
      else this.say('giant', 'hello', 'tink');
      // Nor was he there when she found the jar.
      if (errand.id === 'lamp') this.told.add('hidden');
      return;
    }
    const away = Math.hypot(maude.x - washing.spot.x, maude.z - washing.spot.z);
    if (quiet || away > WHISPERS) return;
    const { told } = this;
    const { size } = washing.thrown;
    if (washing.unmasked) {
      if (!this.wasUnmasked) {
        this.wasUnmasked = true;
        this.talk.hush();
        this.say('unmasked');
      } else if (!this.talking && washing.seen && this.waited > (told.has('bigIdea') ? STUCK : IDEA)) this.say('bigIdea');
      return;
    }
    if (washing.scares > this.scares) {
      this.scares = washing.scares;
      this.talk.hush();
      this.say('scared');
    } else if (!told.has('psst')) {
      if (washing.seen) this.say('psst');
    } else if (this.talking) return;
    else if (size > TOO_BIG + 0.2 && !told.has('bigger')) this.say('bigger');
    else if (washing.seen && size <= TOO_BIG && lantern.left && away < 3 && (!told.has('ready') || this.waited > STUCK)) this.say('ready');
    else if (washing.seen && size <= TOO_BIG && told.has('bigger') && !told.has('smaller')) this.say('smaller');
    else if (!washing.seen && away < 3 && !told.has('dark')) this.say('dark');
    else if (washing.seen && size > TOO_BIG && this.waited > STUCK) this.say('stuck');
  }

  private help(around: Surroundings, seconds: number): void {
    const { maude, errand, quiet, outdoors, pecked, seat, found } = around;
    const atTruck = errand.id === 'soot' ? this.byTheTruck(around) : null;
    this.lingers = atTruck === this.atTruck ? this.lingers + seconds : 0;
    this.atTruck = atTruck;
    if (errand.id !== this.errand) {
      this.errand = errand.id;
      this.waited = this.lost = 0;
    }
    if (!quiet) this.lost += seconds;
    const near = Math.hypot(maude.x - this.at.x, maude.z - this.at.z) < HEARS;
    if (this.talking || quiet || !near || !outdoors) return;
    const aside = asides[`peck ${pecked}`] ?? asides[`sit ${seat}`] ?? asides[`find ${found}`];
    if (aside && !this.told.has(aside)) {
      this.say(aside);
      return;
    }
    if (atTruck) {
      if (this.told.has(atTruck) ? this.lost > AGAIN : this.lingers >= BY_THE_TRUCK.hintsAfter[atTruck]) this.point(atTruck);
      return;
    }
    const nudge = nudges[errand.id];
    if (nudge && this.lost > (this.told.has(nudge[0]) ? AGAIN : nudge[1])) {
      this.point(nudge[0]);
      return;
    }
    const next = remarks[errand.id].find(([topic, after]) => !this.told.has(topic) && this.waited > after);
    if (next) this.say(next[0]);
  }

  private point(topic: WickTopic): void {
    this.say(topic);
    this.lost = 0;
  }

  /** The one errand where the light has to stay behind. Nobody would guess, so he drops a hint once she has tried. */
  private byTheTruck({ maude, lantern, errand, hood = 0 }: Surroundings): typeof this.atTruck {
    const from = ({ x, z }: Spot) => Math.hypot(x - errand.spot.x, z - errand.spot.z);
    if (!lantern.left) return from(maude) < BY_THE_TRUCK.here ? 'stay' : null;
    if (from(lantern.spot) < places.hood.warmedWithin) return hood > 0.12 ? 'melting' : null;
    return from(lantern.spot) < BY_THE_TRUCK.almost ? 'closer' : null;
  }

  private fly({ maude, lantern, washing, errand }: Surroundings, seconds: number): void {
    const { at, target } = this;
    // He takes a good look at her first.
    if (this.state === 'hiding' || (this.state === 'greeting' && !this.introduced)) {
      at.copy(this.home);
      this.facing = this.heading;
      return;
    }
    const { spot, gripHeight } = lantern;
    const [dx, dz] = [errand.spot.x - spot.x, errand.spot.z - spot.z];
    const far = Math.hypot(dx, dz);
    // He flies that way and comes back, again and again. While he says where to go, he stays out there.
    const points = this.words !== null && pointing.has(this.words);
    const lean = far < 0.5 ? 0 : Math.min(1, (points ? POINTS : LEANS * (0.5 + 0.5 * Math.sin(this.seconds * 1.6))) / far);
    const round = this.seconds * 2.3;
    target.set(
      spot.x + Math.sin(round) * CIRCLE + dx * lean,
      gripHeight + 0.14 + 0.07 * Math.sin(this.seconds * 3.7) + 0.03 * Math.sin(this.seconds * 9),
      spot.z + Math.cos(round) * CIRCLE + dz * lean,
    );
    // Beside her head, on the right of the picture, where the player is looking.
    if (this.state === 'greeting') {
      const out = 0.62 + 0.05 * Math.sin(round);
      target.set(maude.x + Math.cos(washing.view) * out, this.rim - 0.85 + 0.06 * Math.sin(this.seconds * 3.7), maude.z - Math.sin(washing.view) * out);
    }
    // Straight into the glass, and off it again.
    if (this.sinceTink < 0.18) target.set(spot.x, gripHeight - 0.3, spot.z);
    const before = at.clone();
    // The lantern can be carried off faster than he flies, by a rooster in a hurry.
    if (at.distanceTo(target) > 7) at.copy(target);
    else at.lerp(target, 1 - Math.exp(-seconds * (this.sinceTink < 0.18 ? 16 : 3.2)));
    const [mx, mz] = [at.x - before.x, at.z - before.z];
    const talks = this.words !== null;
    const wanted = talks ? Math.atan2(maude.x - at.x, maude.z - at.z) : Math.atan2(mx, mz);
    if (talks || Math.hypot(mx, mz) > 0.2 * seconds) this.facing += turnBetween(this.facing, wanted) * (1 - Math.exp(-6 * seconds));
  }

  private strike(): void {
    const { moth, state } = this;
    const { pose } = this.stepper;
    const talks = this.words !== null && pose % 4 < 2;
    if (state === 'hiding' || (state === 'greeting' && !this.introduced)) {
      // Only his face shows, and it goes down whenever he remembers the monster.
      const ducks = pose % 46 < 7;
      moth.root.rotation.set(-1.15, this.heading, 0, 'YXZ');
      for (const [i, wing] of moth.wings.entries()) wing.rotation.z = (i ? 1 : -1) * 1.45;
      moth.head.rotation.set(1.05 + (talks ? -0.18 : 0), pose % 60 < 30 ? 0.12 : -0.12, 0);
      this.home.y = this.rim + (ducks && this.words === null ? -0.05 : 0.015);
      return;
    }
    const flap = this.tinking ? -0.5 : [0.95, 0.25, -0.35, 0.3][pose % 4];
    for (const [i, wing] of moth.wings.entries()) wing.rotation.z = (i ? 1 : -1) * flap;
    moth.root.rotation.set(-0.35 + (this.tinking ? 0.9 : 0), this.facing, Math.sin(pose * 0.9) * 0.12, 'YXZ');
    moth.head.rotation.set(0.25 + (talks ? -0.2 : 0), 0, 0);
  }
}

const UP = new THREE.Vector3(0, 0.2, 0);

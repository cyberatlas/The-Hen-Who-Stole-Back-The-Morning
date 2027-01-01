import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import { placedAt, type Ground, type Solid, type Spot } from '../../core/collide';
import { buildSoot, wear, type Cat } from '../../puppet/soot';
import { seeded } from '../../puppet/craft';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import type { CardText } from '../../story/performance';
import { sootLines, type SootTopic } from '../../story/sootLines';
import { Talk } from '../../story/talk';
import { footing } from './ground';
import { errand, farm } from './layout';
import { softShadow } from './tracks';

/** Units a second. He is retired, but the hood is warm. */
const TROT = 1.9;
const STRIDE = 0.62;
const LEAP = 0.55;
/** Seconds between noticing the hood and getting up for it. */
const THINKS = 1.3;
/** How near she comes before he says something first, and how far she goes before he will repeat himself. */
const SPEAKS_WITHIN = 3.6;
const FORGETS = 2.8;
/** How near she must be to hear the news from the truck. He saves it until then. */
const HEARS_WITHIN = 4.5;
/** From further away than this the camera doesn't turn to him. */
const SEEN_WITHIN = 5;

/** What Soot can see of the evening so far. */
export interface Evening {
  hoodWarm: boolean;
  oilFound: boolean;
  lampLit: boolean;
}

/** The cat on the porch steps. He moves for a warm truck and for nothing else. */
export class Soot implements Fixture {
  readonly group: THREE.Group;
  readonly gripHeight = 0.5;
  state: 'steps' | 'thinking' | 'trotting' | 'leaping' | 'hood' = 'steps';
  readonly spot: Spot;
  private readonly cat: Cat = buildSoot();
  private readonly shadow = softShadow();
  private readonly stepper = new Stepper();
  private readonly talk: Talk;
  private readonly body: Solid;
  private heading: number;
  private height: number;
  private readonly path: Spot[];
  private since = 0;
  private covered = 0;
  private leapFrom = new THREE.Vector3();
  private maude: Spot = { x: 0, z: 0 };
  /** True once he has spoken to her. */
  met = false;
  private toldPrints = false;
  /** He is comfortable, and has yet to say so. */
  private news = false;
  /** What he has already answered to since she came near, so a full beak can be put down beside him. */
  private readonly told = new Set<string>();
  private evening: Evening = { hoodWarm: false, oilFound: false, lampLit: false };
  private readonly at = new THREE.Vector3();

  constructor(
    private readonly doorway: Spot,
    private readonly ground: Ground,
    private readonly hood: THREE.Vector3,
    mumble: () => void = () => {},
  ) {
    const { steps, path, height } = errand.soot;
    const { house } = farm;
    const seat = placedAt(steps, { x: house.at[0], z: house.at[1] }, house.turn);
    this.spot = this.toWorld(seat);
    this.heading = house.turn;
    this.height = footing(seat) + 0.02;
    this.path = path.map(([x, z]) => this.toWorld({ x, z }));
    this.group = new THREE.Group();
    this.cat.root.scale.setScalar(height);
    this.shadow.scale.set(0.3, 1, 0.46);
    this.group.add(this.cat.root, this.shadow);
    this.body = { kind: 'circle', ...this.spot, radius: steps.radius };
    ground.solids.push(this.body);
    this.talk = new Talk(mumble);
    this.strike();
    this.place();
  }

  /** Puts him as he was on an earlier visit. `onHood` if he has moved to the truck. */
  resume(met: boolean, onHood: boolean, oilFound: boolean): void {
    this.met = met || onHood;
    if (!onHood) return;
    const { solids } = this.ground;
    solids.splice(solids.indexOf(this.body), 1);
    this.spot.x = this.hood.x;
    this.spot.z = this.hood.z;
    this.settle();
    // If she never found the oil, he says again where it is.
    this.news = !oilFound;
    this.strike();
    this.place();
  }

  /** Further off on the hood, because the truck is in between. */
  get reach(): number {
    return this.state === 'hood' ? 1.9 : 1.45;
  }

  /** With a full beak she only talks to him when he has something new to say to it. */
  answers(holding: Thing | null): boolean {
    if (this.talk.talking || (this.state !== 'steps' && this.state !== 'hood')) return false;
    return holding === null || !this.told.has(this.topic(holding));
  }

  peck(holding: Thing | null): boolean {
    const topic = this.topic(holding);
    this.told.add(topic);
    this.met = true;
    this.talk.say(sootLines[topic]);
    return false;
  }

  /** Somebody has knocked on his truck. */
  disturb(): void {
    if (this.state !== 'hood' || this.talk.talking || this.told.has('truck')) return;
    this.told.add('truck');
    this.talk.say(sootLines.truck);
  }

  get words(): CardText | null {
    return this.talk.words;
  }

  get talking(): boolean {
    return this.talk.talking;
  }

  /**
   * The turn the camera needs to have him in a narrow picture, or null if it may look where it likes.
   * No further round than that: `within` is how far off the middle he may be.
   */
  view(maude: Spot, from: number, within = 0.22): number | null {
    if (this.state !== 'hood' || !this.talking || Math.hypot(maude.x - this.spot.x, maude.z - this.spot.z) > SEEN_WITHIN) return null;
    const off = turnBetween(from, Math.atan2(maude.x - this.spot.x, maude.z - this.spot.z));
    return from + Math.sign(off) * Math.max(0, Math.abs(off) - within);
  }

  /** Where his card hangs. */
  get speech(): THREE.Vector3 {
    return this.at.set(this.group.position.x, this.group.position.y + (this.state === 'hood' ? 0.95 : 1.4), this.group.position.z);
  }

  /** The number of the pose on show. */
  get pose(): number {
    return this.stepper.pose;
  }

  update(maude: Spot, evening: Evening, seconds: number): void {
    this.maude = maude;
    this.evening = evening;
    this.talk.update(seconds);
    this.since += seconds;
    const away = Math.hypot(maude.x - this.spot.x, maude.z - this.spot.z);
    if (away > FORGETS) this.told.clear();
    if (this.state === 'steps' && !this.met && away < SPEAKS_WITHIN) {
      this.met = true;
      this.talk.say(sootLines.greeting);
    }
    if (this.state === 'steps' && evening.hoodWarm) {
      this.go('thinking');
      this.talk.hush();
      this.talk.say(sootLines.smellsIt);
    } else if (this.state === 'thinking' && this.since > THINKS) this.setOff();
    else if (this.state === 'trotting') this.trot(seconds);
    else if (this.state === 'leaping') this.leap();
    else if (this.state === 'hood' && this.news && away < HEARS_WITHIN) this.tell();
    else if (this.state === 'hood' && evening.lampLit && !this.toldPrints && away < SPEAKS_WITHIN && !this.talking) {
      this.toldPrints = true;
      this.talk.say(sootLines.prints);
    }
    if (this.stepper.tick(seconds)) this.strike();
    this.place();
  }

  /** The steps are free, and where the oil is. She always comes back for her lantern, so she always hears it. */
  private tell(): void {
    this.news = false;
    this.talk.say(sootLines.settled);
    if (!this.evening.oilFound) this.talk.say(sootLines.oil);
  }

  private topic(holding: Thing | null): SootTopic {
    const { oilFound, lampLit } = this.evening;
    if (this.state === 'steps') return holding?.name === 'lantern' ? 'stepsWithLantern' : holding ? 'stepsWithOil' : 'steps';
    if (lampLit) return this.toldPrints ? 'dinner' : 'prints';
    return !oilFound ? 'oil' : holding ? 'lamp' : 'dinner';
  }

  private go(state: Soot['state']): void {
    this.state = state;
    this.since = 0;
  }

  private setOff(): void {
    const { solids } = this.ground;
    solids.splice(solids.indexOf(this.body), 1);
    wear(this.cat, 'walking');
    // He takes the side of the truck that she has left free.
    const { at, turn } = farm.truck;
    const takeOffs = errand.soot.takeOffs.map((spot) => this.toWorld(placedAt(spot, { x: at[0], z: at[1] }, turn)));
    const room = (spot: Spot) => Math.hypot(spot.x - this.maude.x, spot.z - this.maude.z);
    this.path.push(takeOffs.reduce((best, spot) => (room(spot) > room(best) ? spot : best)));
    this.go('trotting');
  }

  private trot(seconds: number): void {
    const [next] = this.path;
    const [dx, dz] = [next.x - this.spot.x, next.z - this.spot.z];
    const left = Math.hypot(dx, dz);
    const step = Math.min(left, TROT * seconds);
    this.covered += step;
    if (left > 1e-6) {
      this.spot.x += (dx / left) * step;
      this.spot.z += (dz / left) * step;
      this.heading += turnBetween(this.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-9 * seconds));
    }
    // He goes round her, not through her.
    const [mx, mz] = [this.spot.x - this.maude.x, this.spot.z - this.maude.z];
    const near = Math.hypot(mx, mz);
    if (near < 0.8 && near > 1e-6) {
      this.spot.x += (mx / near) * (0.8 - near);
      this.spot.z += (mz / near) * (0.8 - near);
    }
    this.height = footing({ x: this.spot.x - this.doorway.x, z: this.spot.z - this.doorway.z });
    // Close is close enough, or she could keep him from ever getting there.
    if (left < (this.path.length > 1 ? 0.7 : 0.3)) this.path.shift();
    if (this.path.length > 0 && this.since < 14) return;
    this.leapFrom.set(this.spot.x, this.height, this.spot.z);
    this.go('leaping');
  }

  private leap(): void {
    const through = Math.min(1, this.since / LEAP);
    const at = this.leapFrom.clone().lerp(this.hood, through);
    this.spot.x = at.x;
    this.spot.z = at.z;
    this.height = at.y + 0.75 * Math.sin(through * Math.PI);
    this.heading += turnBetween(this.heading, Math.atan2(this.hood.x - this.leapFrom.x, this.hood.z - this.leapFrom.z)) * 0.2;
    if (through < 1) return;
    this.settle();
    this.news = true;
  }

  private settle(): void {
    wear(this.cat, 'loaf');
    this.heading = farm.truck.turn - 0.45;
    this.height = this.hood.y + 0.03;
    this.go('hood');
  }

  private strike(): void {
    const { cat, state } = this;
    const { pose } = this.stepper;
    const rand = seeded(1301 + (pose % 100_000) * 7919);
    for (let i = 0; i < 3; i++) rand();
    const touch = (size: number) => (rand() - 0.5) * 2 * size;
    const trotting = state === 'trotting';
    const cycle = (this.covered / STRIDE) * Math.PI * 2;

    // Diagonal pairs, as cats do.
    cat.legs.forEach((leg, i) => {
      const swing = Math.sin(cycle + (i === 0 || i === 3 ? 0 : Math.PI));
      leg.rotation.x = state === 'leaping' ? (i < 2 ? -1.1 : 1.1) : -swing * 0.55;
    });
    cat.bodies.walking.group.position.y = trotting ? Math.abs(Math.sin(cycle)) * 0.02 : 0;
    cat.bodies.walking.group.rotation.x = state === 'leaping' ? 0.5 * (this.since / LEAP) * 2 - 0.5 : touch(0.01);
    cat.bodies.walking.tail.rotation.z = Math.sin(cycle / 2) * 0.14;
    cat.bodies.sitting.tail.rotation.y = touch(0.02);
    // Only the tip of his mood shows: a slow thump now and then.
    const thump = pose % 40;
    cat.bodies.loaf.tail.rotation.x = thump === 0 ? -0.12 : thump === 1 ? -0.05 : 0;

    const words = this.words;
    // He looks at her out of the side of his eyes, and turns his head as little as he can.
    const wanted = turnBetween(this.heading, Math.atan2(this.maude.x - this.spot.x, this.maude.z - this.spot.z));
    const away = Math.hypot(this.maude.x - this.spot.x, this.maude.z - this.spot.z);
    const looks = !trotting && away < 6 ? Math.max(-0.75, Math.min(0.75, wanted)) * 0.8 : 0;
    const thinking = state === 'thinking' ? -0.22 : 0;
    cat.head.rotation.set((away < 1.6 && looks !== 0 ? 0.16 : 0.04) + thinking + touch(0.012), looks + touch(0.012), touch(0.018));
    cat.jaw.rotation.x = words && pose % 4 < 2 ? 0.32 : 0;
    const blink = pose % 53 < 2 || (state === 'hood' && !words && pose % 90 > 40);
    for (const lid of cat.lids) lid.visible = blink;
    const flick = pose % 37 === 5 || pose % 37 === 7;
    cat.ears[0].rotation.set(thinking * -0.6, 0.28 + (flick ? 0.4 : 0), -0.1 + touch(0.02));
    cat.ears[1].rotation.set(thinking * -0.6, -0.28, 0.1 + touch(0.02));
  }

  private place(): void {
    this.group.position.set(this.spot.x, this.height, this.spot.z);
    this.group.rotation.y = this.heading;
    // It stays down on the ground while he jumps. The truck's hood is too steep for it.
    const ground = this.state === 'leaping' ? footing({ x: this.spot.x - this.doorway.x, z: this.spot.z - this.doorway.z }) : this.height;
    this.shadow.position.y = ground - this.height + 0.04;
    this.shadow.visible = this.state !== 'hood';
  }

  private toWorld({ x, z }: Spot): Spot {
    return { x: this.doorway.x + x, z: this.doorway.z + z };
  }
}

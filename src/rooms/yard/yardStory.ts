import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import { seenFrom, type Ground, type Spot } from '../../core/collide';
import type { Air } from '../../light/warmth';
import type { ChapterOne } from '../../story/chapterOne';
import type { Prop } from '../../puppet/prop';
import { Handprints } from './handprints';
import { Hood } from './hood';
import { errand, farm } from './layout';
import { Oddments } from './oddments';
import { OilJar } from './oilJar';
import { PorchLamp } from './porchLamp';
import { Soot } from './soot';
import { Washing } from './washing';
import { Waterer } from './waterer';
import { Wick, type Errand } from './wick';

/** What the yard needs to know about Maude and her lantern. */
export interface Visit {
  maude: Spot;
  heading?: number;
  holding: string | null;
  lantern: Prop;
  /** What she has just pecked at for no good reason, and what she sits on. */
  pecked?: string | null;
  seat?: string | null;
  /** What she has just dug up. */
  found?: string | null;
  /** She is being carried home, and nobody else should talk. */
  away?: boolean;
}

/** Everything that happens in the yard in Chapter 1. */
export class YardStory {
  /** Goes into the scene as it is: everything in it knows its own place. */
  readonly group = new THREE.Group();
  readonly jar: OilJar;
  readonly hood: Hood;
  readonly soot: Soot;
  readonly lamp: PorchLamp;
  readonly prints: Handprints;
  /** She has followed the prints to the gate, which is as far as this chapter goes. */
  atTheGate = false;
  readonly waterer: Waterer;
  readonly washing: Washing;
  readonly wick: Wick;
  readonly oddments: Oddments;
  /** What the air is like where she is, and the last place that was properly warm. */
  air: Air = { heated: true, lantern: false, sheltered: true };
  lastWarm: { spot: Spot; heading: number };
  /** Inside the coop, near the lantern's peg. Any closer to the door the camera would look out of it, and past her. */
  readonly home: { spot: Spot; heading: number };
  readonly props: Prop[];
  readonly fixtures: Fixture[];
  private oilFound = false;

  constructor(private readonly doorway: Spot, ground: Ground, mumble?: () => void, squeak?: () => void) {
    this.jar = new OilJar(doorway);
    this.hood = new Hood(doorway);
    this.soot = new Soot(doorway, ground, this.hood.top, mumble);
    this.lamp = new PorchLamp(doorway, this.jar);
    this.prints = new Handprints(doorway);
    this.waterer = new Waterer(doorway, ground);
    this.washing = new Washing(doorway, ground);
    this.wick = new Wick(this.washing.sock, errand.washing.turn, squeak);
    this.oddments = new Oddments(doorway, ground);
    this.lastWarm = this.home = { spot: { x: doorway.x, z: doorway.z + 1.75 }, heading: Math.PI };
    this.group.add(this.waterer.group, this.jar.group, this.jar.scenery, this.hood.group, this.soot.group, this.lamp.group, this.prints.group, this.washing.group, this.wick.group, this.oddments.group);
    this.props = [this.jar.prop];
    this.fixtures = [this.soot, this.lamp, this.washing];
  }

  /** What has been done out here, for saving. */
  get progress() {
    return {
      rake: this.washing.unmasked,
      wick: this.wick.state === 'free',
      wickTold: this.wick.heard,
      metSoot: this.soot.met,
      // A warm hood is enough: he is on his way.
      soot: this.hood.warm,
      oil: this.oilFound,
      jarInLamp: this.lamp.filled,
      lampLit: this.lamp.lit,
    };
  }

  /** Puts the yard back as it was left. Only once, before the first update. */
  resume(saved: ChapterOne): void {
    if (saved.rake) this.washing.resume(saved.wick);
    if (saved.wick) this.wick.resume(saved.wickTold);
    if (saved.soot) this.hood.keepWarm();
    this.soot.resume(saved.metSoot, saved.soot, saved.oil);
    this.oilFound = saved.oil;
    if (saved.oil) this.jar.remember();
    if (saved.jarInLamp) this.lamp.resume(saved.lampLit);
    if (saved.lampLit) this.prints.showAll();
  }

  /** `flicker` is how bright a flame is at this moment. */
  update({ maude, heading = 0, holding, lantern, pecked, seat, found, away = false }: Visit, seconds: number, flicker = 1): void {
    const hasJar = holding === this.jar.prop.name;
    this.oilFound ||= hasJar;
    this.jar.update(lantern.spot, hasJar, seconds);
    this.hood.update(lantern, seconds);
    if (pecked === 'truck') this.soot.disturb();
    this.soot.update(maude, { hoodWarm: this.hood.warm, oilFound: this.oilFound, lampLit: this.lamp.lit }, seconds);
    this.oddments.update(seconds);
    this.lamp.update(seconds, flicker);
    this.prints.update(this.lamp.lit, seconds);
    const [left, right] = [farm.fence.gate.from, farm.fence.gate.to];
    const [x, z] = [maude.x - this.doorway.x, maude.z - this.doorway.z];
    this.atTheGate = this.lamp.lit && Math.abs(x - (left[0] + right[0]) / 2) < 1.8 && z < left[1] + 1.7;
    this.waterer.update(flicker);
    this.washing.update(maude, heading, lantern, seconds, flicker, this.wick.settled);
    this.wick.update({ maude, lantern, washing: this.washing, errand: this.next(), quiet: this.soot.talking || away, outdoors: maude.z < this.doorway.z, pecked, seat, found, hood: this.hood.warmth }, seconds);
    this.feel(maude, lantern);
  }

  /** What is left to do, for Wick to drift towards. */
  private next(): Errand {
    const { doorway, soot, lamp } = this;
    if (lamp.lit) {
      const { from, to } = farm.fence.gate;
      return { id: 'prints', spot: { x: doorway.x + (from[0] + to[0]) / 2, z: doorway.z + from[1] } };
    }
    // First to the lamp itself, where the cat turns out to be in the way.
    if (soot.state === 'steps' && !soot.met) return { id: 'porch', spot: lamp.spot };
    if (soot.state === 'steps') return { id: 'soot', spot: { x: this.hood.top.x, z: this.hood.top.z } };
    if (!this.oilFound) return { id: 'oil', spot: this.jar.prop.spot };
    return { id: lamp.filled ? 'light' : 'lamp', spot: lamp.spot };
  }

  /** `she` in the world's measurements. */
  private feel(she: Spot, lantern: Prop): void {
    const { doorway } = this;
    const { warmWithin } = errand;
    const { house } = farm;
    const from = (spot: Spot) => Math.hypot(she.x - spot.x, she.z - spot.z);
    const onHouse = seenFrom({ x: she.x - doorway.x, z: she.z - doorway.z }, { x: house.at[0], z: house.at[1] }, house.turn);
    const onPorch = Math.abs(onHouse.x) < house.wide / 2 && onHouse.z < house.porch.deep;
    const inside = she.z > doorway.z;
    const outdoors = !inside && (
      from(this.waterer.spot) < warmWithin.waterer
      || (this.hood.warm && from(this.hood.top) < warmWithin.hood)
      || (this.lamp.lit && from(this.lamp.spot) < warmWithin.lamp)
    );
    this.air = { heated: inside || outdoors, lantern: from(lantern.spot) < warmWithin.lantern, sheltered: onPorch || this.washing.shelters(she) };
    if (inside) this.lastWarm = this.home;
    // Where she stood, so it is certainly a place where she can.
    else if (outdoors) this.lastWarm = { spot: { ...she }, heading: Math.PI };
  }
}

import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import { seenFrom, type Ground, type Spot } from '../../core/collide';
import type { Air } from '../../light/warmth';
import type { Prop } from '../../puppet/prop';
import { Handprints } from './handprints';
import { Hood } from './hood';
import { errand, farm } from './layout';
import { OilJar } from './oilJar';
import { PorchLamp } from './porchLamp';
import { Soot } from './soot';
import { Waterer } from './waterer';

/** What the yard needs to know about Maude and her lantern. */
export interface Visit {
  maude: Spot;
  holding: string | null;
  lantern: Prop;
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
  /** What the air is like where she is, and the last place that was properly warm. */
  air: Air = { heated: true, lantern: false, sheltered: true };
  lastWarm: { spot: Spot; heading: number };
  readonly props: Prop[];
  readonly fixtures: Fixture[];
  private oilFound = false;

  constructor(private readonly doorway: Spot, ground: Ground, mumble?: () => void) {
    this.jar = new OilJar(doorway);
    this.hood = new Hood(doorway);
    this.soot = new Soot(doorway, ground, this.hood.top, mumble);
    this.lamp = new PorchLamp(doorway, this.jar);
    this.prints = new Handprints(doorway);
    this.waterer = new Waterer(doorway, ground);
    this.lastWarm = { spot: { x: doorway.x, z: doorway.z + 1.3 }, heading: Math.PI };
    this.group.add(this.waterer.group, this.jar.group, this.jar.scenery, this.hood.group, this.soot.group, this.lamp.group, this.prints.group);
    this.props = [this.jar.prop];
    this.fixtures = [this.soot, this.lamp];
  }

  /** `flicker` is how bright a flame is at this moment. */
  update({ maude, holding, lantern }: Visit, seconds: number, flicker = 1): void {
    const hasJar = holding === this.jar.prop.name;
    this.oilFound ||= hasJar;
    this.jar.update(lantern.spot, hasJar, seconds);
    this.hood.update(lantern, seconds);
    this.soot.update(maude, { hoodWarm: this.hood.warm, oilFound: this.oilFound, lampLit: this.lamp.lit }, seconds);
    this.lamp.update(seconds, flicker);
    this.prints.update(this.lamp.lit, seconds);
    const [left, right] = [farm.fence.gate.from, farm.fence.gate.to];
    const [x, z] = [maude.x - this.doorway.x, maude.z - this.doorway.z];
    this.atTheGate = this.lamp.lit && Math.abs(x - (left[0] + right[0]) / 2) < 1.8 && z < left[1] + 1.7;
    this.waterer.update(flicker);
    this.feel(maude, lantern);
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
    this.air = { heated: inside || outdoors, lantern: from(lantern.spot) < warmWithin.lantern, sheltered: onPorch };
    if (inside) this.lastWarm = { spot: { x: doorway.x, z: doorway.z + 1.3 }, heading: Math.PI };
    // Where she stood, so it is certainly a place where she can.
    else if (outdoors) this.lastWarm = { spot: { ...she }, heading: Math.PI };
  }
}

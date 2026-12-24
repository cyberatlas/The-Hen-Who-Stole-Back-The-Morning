import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import type { Ground, Spot } from '../../core/collide';
import type { Prop } from '../../puppet/prop';
import { Handprints } from './handprints';
import { Hood } from './hood';
import { farm } from './layout';
import { OilJar } from './oilJar';
import { PorchLamp } from './porchLamp';
import { Soot } from './soot';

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
  readonly props: Prop[];
  readonly fixtures: Fixture[];
  private oilFound = false;

  constructor(private readonly doorway: Spot, ground: Ground, mumble?: () => void) {
    this.jar = new OilJar(doorway);
    this.hood = new Hood(doorway);
    this.soot = new Soot(doorway, ground, this.hood.top, mumble);
    this.lamp = new PorchLamp(doorway, this.jar);
    this.prints = new Handprints(doorway);
    this.group.add(this.jar.group, this.jar.scenery, this.hood.group, this.soot.group, this.lamp.group, this.prints.group);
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
  }
}

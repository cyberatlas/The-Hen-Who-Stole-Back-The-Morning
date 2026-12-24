import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import type { Ground, Spot } from '../../core/collide';
import type { Prop } from '../../puppet/prop';
import { Hood } from './hood';
import { OilJar } from './oilJar';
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
  readonly props: Prop[];
  readonly fixtures: Fixture[];
  private oilFound = false;

  constructor(doorway: Spot, ground: Ground, mumble?: () => void) {
    this.jar = new OilJar(doorway);
    this.hood = new Hood(doorway);
    this.soot = new Soot(doorway, ground, this.hood.top, mumble);
    this.group.add(this.jar.group, this.jar.scenery, this.hood.group, this.soot.group);
    this.props = [this.jar.prop];
    this.fixtures = [this.soot];
  }

  update({ maude, holding, lantern }: Visit, seconds: number): void {
    const hasJar = holding === this.jar.prop.name;
    this.oilFound ||= hasJar;
    this.jar.update(lantern.spot, hasJar, seconds);
    this.hood.update(lantern, seconds);
    this.soot.update(maude, { hoodWarm: this.hood.warm, oilFound: this.oilFound, lampLit: false }, seconds);
  }
}

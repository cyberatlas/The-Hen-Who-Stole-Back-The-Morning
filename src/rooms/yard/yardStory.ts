import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import type { Spot } from '../../core/collide';
import type { Prop } from '../../puppet/prop';
import { OilJar } from './oilJar';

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
  readonly props: Prop[];
  readonly fixtures: Fixture[] = [];

  constructor(doorway: Spot) {
    this.jar = new OilJar(doorway);
    this.group.add(this.jar.group, this.jar.scenery);
    this.props = [this.jar.prop];
  }

  update({ holding, lantern }: Visit, seconds: number): void {
    this.jar.update(lantern.spot, holding === this.jar.prop.name, seconds);
  }
}

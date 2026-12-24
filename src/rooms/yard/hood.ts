import * as THREE from 'three/webgpu';
import { placedAt, type Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import type { Prop } from '../../puppet/prop';
import { card } from '../craft';
import { snowHeight } from './ground';
import { errand, farm } from './layout';

/** Seconds of lantern to warm it through. It cools again if the lantern leaves too soon, but slowly. */
const WARMS = 4.5;
const COOLS = 14;

/** The truck's hood. Cold, with snow on it, until Maude leaves her lantern there. Then it stays warm. */
export class Hood {
  readonly group = new THREE.Group();
  /** The middle of its top, in the world. */
  readonly top: THREE.Vector3;
  private heat = 0;
  private readonly snow: THREE.Mesh;
  private readonly glow = halo(1.9, 0);
  private readonly steam = [0, 1, 2].map(() => halo(0.5, 0));
  private seconds = 0;

  constructor(doorway: Spot) {
    const { at, turn } = farm.truck;
    const { x, y, z } = errand.hood;
    const spot = placedAt({ x, z }, { x: at[0], z: at[1] }, turn);
    this.top = new THREE.Vector3(doorway.x + spot.x, snowHeight(...at) + y, doorway.z + spot.z);
    this.group.position.copy(this.top);
    this.group.rotation.y = turn;
    this.snow = heap();
    this.glow.scale.set(2, 0.9, 1);
    this.glow.position.y = 0.05;
    for (const wisp of this.steam) wisp.material.color.set(palette.farSnow);
    this.group.add(this.snow, this.glow, ...this.steam);
    this.show();
  }

  /** Warm for good. */
  get warm(): boolean {
    return this.heat === 1;
  }

  /** From 0, cold, to 1. */
  get warmth(): number {
    return this.heat;
  }

  /** Only a lantern left standing warms it. In her beak it is gone again too soon. */
  update(lantern: Prop, seconds: number): void {
    this.seconds += seconds;
    if (!this.warm) {
      const { x, z } = lantern.spot;
      const beside = lantern.left && Math.hypot(x - this.top.x, z - this.top.z) < errand.hood.warmedWithin;
      this.heat = THREE.MathUtils.clamp(this.heat + (beside ? seconds / WARMS : -seconds / COOLS), 0, 1);
    }
    this.show();
  }

  private show(): void {
    const { heat } = this;
    // The snow slumps before it goes.
    this.snow.visible = heat < 0.98;
    this.snow.scale.set(1 - heat * 0.25, Math.max(0.02, 1 - heat), 1 - heat * 0.3);
    this.glow.material.opacity = 0.34 * heat;
    this.steam.forEach((wisp, i) => {
      const through = (this.seconds * 0.35 + i / 3) % 1;
      wisp.position.set((i - 1) * 0.36 + Math.sin(this.seconds * 0.9 + i * 2) * 0.06, 0.1 + through * 0.75, 0);
      wisp.scale.setScalar(0.3 + through * 0.45);
      wisp.material.opacity = 0.2 * Math.sin(through * Math.PI) * THREE.MathUtils.smoothstep(heat, 0.15, 0.6);
    });
  }
}

/** Soft snow, the shape of a loaf that hasn't risen. */
function heap(): THREE.Mesh {
  const shape = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const lump = 1 + 0.07 * Math.sin(x * 6 + 1) * Math.cos(z * 5) + 0.05 * Math.sin(z * 9 + x * 4);
    points.setXYZ(i, x * lump * 0.62, y * lump * 0.17, z * lump * 0.42);
  }
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, card(palette.farSnow));
}

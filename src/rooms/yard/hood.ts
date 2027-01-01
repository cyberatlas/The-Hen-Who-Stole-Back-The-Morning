import * as THREE from 'three/webgpu';
import { placedAt, type Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import type { Prop } from '../../puppet/prop';
import { blanket, type Line } from './blanket';
import { cottonSnow } from './cotton';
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

  /** It was warmed on an earlier visit. */
  keepWarm(): void {
    this.heat = 1;
    this.show();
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

/** Laid like the rest of the truck's snow, measured from the middle of the hood so it can melt towards it. */
function heap(): THREE.Mesh {
  const { x, y } = errand.hood;
  const line: Line = [[-1.95, 1.31], [-1.7, 1.38], [-1.1, 1.45], [-0.8, 1.46]];
  const shape = blanket(line, { depth: 0.86, thick: 0.13, round: 0.18, seed: 22 }).translate(-x, -y, 0);
  // As pale as the rest of the snow that lies on things.
  shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3).fill(1.4), 3));
  return new THREE.Mesh(shape, cottonSnow());
}

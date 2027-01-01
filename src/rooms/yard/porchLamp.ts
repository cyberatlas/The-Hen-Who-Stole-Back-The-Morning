import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import { placedAt, type Spot } from '../../core/collide';
import { Flame, halo, litPaper } from '../../light/glow';
import { palette } from '../../light/palette';
import { card, rod } from '../craft';
import { snowHeight } from './ground';
import { errand, farm } from './layout';
import { JAR_HEIGHT, oilLabel, type OilJar } from './oilJar';

/** Seconds for the flame to climb once it has caught. */
const CATCHES = 1.8;
/** Swings after an empty peck, in radians, one a pose. */
const SWAY = 0.22;

/**
 * The lamp on the porch. There is an empty ring where its oil should be: Maude hangs
 * the jar in it, and lights it from her lantern.
 */
export class PorchLamp implements Fixture {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  readonly gripHeight: number;
  readonly reach = 1.25;
  filled = false;
  lit = false;
  private readonly hook: THREE.Vector3;
  private readonly swinging = new THREE.Group();
  private readonly flame: Flame;
  private readonly light: THREE.PointLight;
  private readonly darkPaper: THREE.Mesh;
  private readonly litPaper: THREE.Object3D;
  private burning = 0;
  private tapped = 10;

  constructor(doorway: Spot, private readonly jar: OilJar) {
    const { house } = farm;
    const { x, y, z, chain } = errand.lamp;
    const at = placedAt({ x, z }, { x: house.at[0], z: house.at[1] }, house.turn);
    const foot = snowHeight(...house.at) - house.sunk;
    this.spot = { x: doorway.x + at.x, z: doorway.z + at.z };
    this.hook = new THREE.Vector3(this.spot.x, foot + y, this.spot.z);
    this.gripHeight = this.hook.y;

    // Everything hangs from the top of the chain, so it swings from there.
    const drop = chain - y;
    this.group.position.set(this.spot.x, foot + chain, this.spot.z);
    this.group.rotation.y = house.turn;
    this.group.add(this.swinging);
    const lamp = new THREE.Group();
    lamp.position.y = -drop;
    this.swinging.add(lamp);

    const tin = card(palette.lanternTin);
    const add = (mesh: THREE.Mesh, py: number) => {
      mesh.position.y = py;
      mesh.castShadow = false;
      lamp.add(mesh);
      return mesh;
    };
    add(rod(drop - 0.62, 0.012, tin), 0.62 + (drop - 0.62) / 2);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.16, 14), tin), 0.56);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.07, 14), tin), 0.07);
    this.darkPaper = add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.38, 12), card(palette.farRoof)), 0.29);
    this.litPaper = add(litPaper(0.115, 0.38, 12), 0.29);
    for (let i = 0; i < 3; i++) {
      const angle = ((i + 0.5) / 3) * Math.PI * 2;
      const wire = add(rod(JAR_HEIGHT + 0.52, 0.009, tin), 0.04);
      wire.position.x = Math.sin(angle) * 0.16;
      wire.position.z = Math.cos(angle) * 0.16;
    }
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.013, 6, 24), tin), -JAR_HEIGHT + 0.03);
    ring.rotation.x = Math.PI / 2;
    // The same label as on the jar, hung from the hat, where the player looks up at it.
    const label = oilLabel(card(palette.tagPaper), card(palette.lampOil));
    label.scale.setScalar(1.25);
    label.position.set(0.2, 0.36, 0.14);
    label.rotation.set(0, 0.2, -0.1);
    lamp.add(label);

    // Turned off until it is lit, not added then: a new light makes the game stop to prepare everything again.
    this.light = new THREE.PointLight(palette.amber, 0, 12, 1.35);
    this.light.position.set(0, 0.3, 0.35);
    const haze = halo(3.6, 0.55);
    haze.position.y = 0.3;
    lamp.add(this.light, haze);
    this.flame = new Flame(this.light, 15, haze);
    this.update(0, 1);
  }

  /** An empty beak only sets it swinging, which shows the empty ring. */
  answers(holding: Thing | null): boolean {
    if (this.lit) return false;
    if (holding === null) return this.tapped > 1.2;
    return holding.name === (this.filled ? 'lantern' : this.jar.prop.name);
  }

  peck(holding: Thing | null): boolean {
    this.tapped = 0;
    if (holding === null) return false;
    if (this.filled) {
      this.lit = true;
      return false;
    }
    this.fill();
    return true;
  }

  /** Puts it back as it was left on an earlier visit. */
  resume(lit: boolean): void {
    this.fill();
    this.lit = lit;
    this.burning = lit ? 1 : 0;
    this.update(0, 1);
  }

  private fill(): void {
    this.filled = true;
    this.jar.used = true;
    this.jar.prop.hang(this.hook);
  }

  /** True for a moment after a peck with nothing in her beak. */
  get creaking(): boolean {
    return !this.filled && this.tapped < 0.9;
  }

  /** Just above it, for the noise it makes. */
  get above(): THREE.Vector3 {
    return this.hook.clone().add(new THREE.Vector3(0, 0.85, 0));
  }

  /** How brightly it burns, from 0 to 1. */
  get glow(): number {
    return this.burning;
  }

  /** `level` is the flicker of the moment. */
  update(seconds: number, level: number): void {
    this.tapped += seconds;
    if (this.lit) this.burning = Math.min(1, this.burning + seconds / CATCHES);
    const { burning } = this;
    this.darkPaper.visible = burning < 0.12;
    this.litPaper.visible = !this.darkPaper.visible;
    // It catches, sinks, and then climbs.
    const climb = burning * (1 - 0.45 * Math.sin(Math.min(1, burning * 2.2) * Math.PI) ** 2);
    this.flame.boost = climb;
    this.flame.setLevel(level);
    const step = Math.floor(this.tapped * 12) / 12;
    this.swinging.rotation.z = SWAY * Math.exp(-step * 1.8) * Math.sin(step * 6.5);
  }
}

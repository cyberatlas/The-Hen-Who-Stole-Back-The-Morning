import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { MORNING_GOLD } from '../../light/morning';
import { palette } from '../../light/palette';
import { seeded } from '../../puppet/craft';
import { Stepper } from '../../puppet/stepper';
import { card, rod } from '../craft';
import { snowTop } from './ground';
import { errand } from './layout';

/** Seconds after the lamp catches before the first print shows, and between one and the next. */
const FIRST = 1.4;
const NEXT = 0.085;
const FLECKS = 5;

/** A small hand: a round palm and five thin fingers, pressed into the snow. Fingers point to -z. */
export function hand(): THREE.BufferGeometry {
  const points: number[] = [];
  const triangle = (...corners: [number, number][]) => corners.forEach(([x, z]) => points.push(x, 0, z));
  const sides = 12;
  for (let i = 0; i < sides; i++) {
    const at = (step: number): [number, number] => [Math.sin((step / sides) * Math.PI * 2) * 0.052, Math.cos((step / sides) * Math.PI * 2) * 0.045];
    triangle([0, 0], at(i), at(i + 1));
  }
  for (const [angle, long] of [[-1.05, 0.105], [-0.48, 0.14], [0, 0.155], [0.48, 0.14], [1.15, 0.1]]) {
    const at = (reach: number, across: number): [number, number] => [
      Math.sin(angle) * reach + Math.cos(angle) * across, -Math.cos(angle) * reach + Math.sin(angle) * across,
    ];
    triangle(at(0.04, -0.013), at(0.04, 0.013), at(long, 0.008));
    triangle(at(0.04, -0.013), at(long, 0.008), at(long, -0.008));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return shape;
}

interface Print {
  at: THREE.Vector3;
  turn: number;
}

function trail(): Print[] {
  const { path, gate, apart } = errand.prints;
  const prints: Print[] = [];
  let side = 1;
  let left = 0;
  for (let i = 1; i < path.length; i++) {
    const [[x0, z0], [x1, z1]] = [path[i - 1], path[i]];
    const [dx, dz] = [x1 - x0, z1 - z0];
    const long = Math.hypot(dx, dz);
    for (; left < long; left += apart) {
      const [x, z] = [x0 + (dx * left) / long - (dz / long) * 0.1 * side, z0 + (dz * left) / long + (dx / long) * 0.1 * side];
      side = -side;
      if (z < gate.from && z > gate.to) continue;
      prints.push({ at: new THREE.Vector3(x, snowTop(x, z) + 0.04, z), turn: Math.atan2(-dx, -dz) + side * 0.12 });
    }
    left -= long;
  }
  return prints;
}

/**
 * Small handprints with flecks of the morning in them, and a dropped candle stub with the
 * same gold in its wax. They are there all along, but only lamplight brings them out.
 */
export class Handprints {
  /** Measured from the doorway. */
  readonly group = new THREE.Group();
  private readonly prints = trail();
  private readonly hands: THREE.InstancedMesh;
  private readonly flecks: THREE.InstancedMesh;
  private readonly spots: { print: number; at: THREE.Vector3; size: number; beat: number }[] = [];
  private readonly stub = candleStub();
  private readonly stepper = new Stepper();
  private readonly piece = new THREE.Object3D();
  private seconds = 0;

  constructor(doorway: Spot) {
    this.group.position.set(doorway.x, 0, doorway.z);
    const ink = new THREE.MeshBasicMaterial({ color: palette.inkBlue, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    this.hands = new THREE.InstancedMesh(hand(), ink, this.prints.length);
    const rand = seeded(619);
    this.prints.forEach(({ at }, print) => {
      for (let i = 0; i < FLECKS; i++) {
        const [angle, reach] = [rand() * Math.PI * 2, 0.02 + rand() * 0.12];
        this.spots.push({
          print, size: 0.007 + rand() * 0.011, beat: Math.floor(rand() * 40),
          at: at.clone().add(new THREE.Vector3(Math.sin(angle) * reach, 0.012, Math.cos(angle) * reach)),
        });
      }
    });
    const gold = new THREE.MeshBasicMaterial({ color: MORNING_GOLD, fog: false, side: THREE.DoubleSide });
    // Torn by hand: four corners, none of them square.
    const scrap = new THREE.ShapeGeometry(new THREE.Shape([[-1, -0.6], [0.7, -0.9], [1, 0.5], [-0.5, 0.95]].map(([x, y]) => new THREE.Vector2(x, y))));
    this.flecks = new THREE.InstancedMesh(scrap, gold, this.spots.length);
    for (const mesh of [this.hands, this.flecks]) mesh.frustumCulled = false;
    const [x, z] = errand.stub;
    this.stub.position.set(x, snowTop(x, z) + 0.05, z);
    this.stub.scale.setScalar(0.001);
    this.group.add(this.hands, this.flecks, this.stub);
    this.show();
  }

  get count(): number {
    return Math.max(0, Math.min(this.prints.length, Math.floor((this.seconds - FIRST) / NEXT) + 1));
  }

  /** They came out on an earlier visit. */
  showAll(): void {
    this.seconds = 1000;
    this.show();
  }

  update(lampLit: boolean, seconds: number): void {
    if (!lampLit) return;
    this.seconds += seconds;
    if (this.stepper.tick(seconds)) this.show();
  }

  private show(): void {
    const { piece, count, stepper: { pose } } = this;
    this.prints.forEach(({ at, turn }, i) => {
      piece.position.copy(at);
      piece.rotation.set(0, turn, 0);
      piece.scale.setScalar(i < count ? 1.25 : 0);
      piece.updateMatrix();
      this.hands.setMatrixAt(i, piece.matrix);
    });
    this.spots.forEach(({ print, at, size, beat }, i) => {
      piece.position.copy(at);
      // They catch the light in turns, and a print glints as it is found.
      const glint = (pose + beat) % 40 < 3 ? 1.9 : 1;
      const fresh = count - print < 5 ? 1.7 : 1;
      piece.rotation.set(-0.75, beat, beat * 1.7);
      piece.scale.setScalar(print < count ? size * glint * fresh : 0);
      piece.updateMatrix();
      this.flecks.setMatrixAt(i, piece.matrix);
    });
    this.hands.instanceMatrix.needsUpdate = true;
    this.flecks.instanceMatrix.needsUpdate = true;
    this.stub.visible = count > 0;
    if (count > 0) this.stub.scale.setScalar(1.35);
  }
}

/** The end of a candle on its side: pale wax with a thumbprint's dent, a burnt wick, and gold where it broke. */
export function candleStub(): THREE.Group {
  const stub = new THREE.Group();
  const wax = card(palette.candleWax);
  wax.roughness = 0.55;
  // Light goes a little way into wax.
  wax.emissive.set(palette.candleWax);
  wax.emissiveIntensity = 0.5;
  const body = rod(0.2, 0.062, wax);
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), wax);
  drip.scale.set(0.8, 2, 0.8);
  drip.position.set(0.05, 0.05, 0.03);
  const wick = rod(0.08, 0.011, card(palette.shade));
  wick.position.y = 0.13;
  wick.rotation.z = 0.35;
  stub.add(body, drip, wick);
  const gold = new THREE.MeshBasicMaterial({ color: MORNING_GOLD, fog: false });
  for (const [x, y, z, size] of [[0.02, 0.03, 0.06, 0.012], [-0.03, -0.04, 0.055, 0.009], [0.045, -0.02, 0.043, 0.008], [-0.01, 0.07, 0.06, 0.007]]) {
    const fleck = new THREE.Mesh(new THREE.OctahedronGeometry(size), gold);
    fleck.position.set(x, y, z);
    stub.add(fleck);
  }
  // Lying down, with its broken side up, where the lamp and the player can both see it.
  stub.rotation.set(-0.95, 0, 1.15, 'ZXY');
  stub.traverse((object) => (object.castShadow = false));
  return stub;
}

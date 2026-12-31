import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import { palette } from '../../light/palette';
import { box, card, rod } from '../craft';
import { softShadow } from '../yard/tracks';
import { goosePath, ICE, lands, type Land } from './layout';

/** Units a second. He doesn't walk: he stands to attention, and slides. */
const SLIDES = 2.6;

/** Colonel Brant in plain shapes: a stand-in, until his look is chosen. */
export class Goose {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  /** Where his words come from. */
  readonly bill = new THREE.Vector3();
  private readonly neck = new THREE.Group();
  private readonly stepper = new Stepper();
  private heading = -0.5;
  private route: Spot[] = [];

  constructor() {
    this.spot = { ...lands[0].goose };
    const [grey, pale, dark, bill] = [card(0x8f8a9c), card(0xc9c4d6), card(palette.shade), card(palette.pumpkin)];
    const lump = (r: number, scale: [number, number, number], at: [number, number, number], material: THREE.Material, into: THREE.Object3D = this.group) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material);
      mesh.scale.set(...scale);
      mesh.position.set(...at);
      mesh.castShadow = true;
      into.add(mesh);
    };
    lump(0.36, [0.9, 0.85, 1.3], [0, 0.62, -0.05], grey);
    lump(0.27, [0.95, 0.95, 0.8], [0, 0.58, 0.27], pale);
    lump(0.15, [1, 0.6, 1.5], [0, 0.74, -0.5], pale);
    for (const side of [-1, 1]) {
      lump(0.27, [0.3, 0.75, 1.35], [side * 0.3, 0.66, -0.1], card(0x77728a));
      const leg = rod(0.34, 0.028, bill);
      leg.position.set(side * 0.12, 0.17, 0.02);
      const foot = box(0.17, 0.025, 0.24, bill);
      foot.position.set(side * 0.12, 0.015, 0.08);
      this.group.add(leg, foot);
    }
    this.neck.position.set(0, 0.75, 0.32);
    const neck = rod(0.72, 0.085, dark);
    neck.position.y = 0.33;
    this.neck.add(neck);
    lump(0.13, [0.9, 0.9, 1.15], [0, 0.74, 0.03], dark, this.neck);
    lump(0.075, [0.6, 1.1, 1], [0.085, 0.7, 0.04], pale, this.neck);
    lump(0.075, [0.6, 1.1, 1], [-0.085, 0.7, 0.04], pale, this.neck);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8).rotateX(Math.PI / 2), bill);
    beak.position.set(0, 0.72, 0.23);
    this.neck.add(beak);
    for (const side of [-1, 1]) lump(0.022, [1, 1, 1], [side * 0.1, 0.785, 0.09], card(0xe8e2ee), this.neck);
    // His papers, always to hand.
    const papers = box(0.03, 0.34, 0.26, card(palette.tagPaper));
    papers.position.set(-0.4, 0.6, 0.12);
    papers.rotation.set(0.1, 0, 0.12);
    const shadow = softShadow();
    shadow.position.y = 0.03;
    shadow.scale.setScalar(0.55);
    this.group.add(this.neck, papers, shadow);
    this.group.position.set(this.spot.x, ICE, this.spot.z);
  }

  /** Off to where he can keep an eye on her. */
  goTo(land: Land): void {
    this.route = [...goosePath[land.name], land.goose];
  }

  /** There at once. */
  stand(land: Land): void {
    this.route = [];
    Object.assign(this.spot, land.goose);
  }

  update(watches: Spot, talks: boolean, seconds: number): void {
    const next = this.route[0];
    if (next) {
      const away = Math.hypot(next.x - this.spot.x, next.z - this.spot.z);
      const step = Math.min(away, SLIDES * seconds);
      if (away > 0) {
        this.spot.x += ((next.x - this.spot.x) / away) * step;
        this.spot.z += ((next.z - this.spot.z) / away) * step;
      }
      if (away - step < 1e-3) this.route.shift();
    }
    this.group.position.set(this.spot.x, ICE, this.spot.z);
    this.bill.set(this.spot.x, 1.75, this.spot.z);
    if (!this.stepper.tick(seconds)) return;
    const { pose } = this.stepper;
    this.heading += turnBetween(this.heading, Math.atan2(watches.x - this.spot.x, watches.z - this.spot.z)) * 0.3;
    this.group.rotation.y = this.heading;
    this.group.rotation.z = next ? Math.sin(pose * 0.8) * 0.035 : 0;
    this.neck.rotation.x = talks ? (pose % 4 < 2 ? 0.16 : 0.02) : 0.04 * Math.sin(pose * 0.13);
  }
}

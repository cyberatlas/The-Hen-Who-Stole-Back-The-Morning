import * as THREE from 'three/webgpu';
import type { Ground, Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { card } from '../craft';
import { LIES_OVER, snowTop } from './ground';
import { errand } from './layout';

/** The hens' water stands on a little heater so it won't freeze. It is the first warm spot in the yard. */
export class Waterer {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  private readonly haze = halo(1.7, 0.4);
  private readonly pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(doorway: Spot, ground: Ground) {
    const { at: [x, z], radius } = errand.waterer;
    this.spot = { x: doorway.x + x, z: doorway.z + z };
    ground.solids.push({ kind: 'circle', ...this.spot, radius });
    const tub = new THREE.Group();
    tub.position.set(x, snowTop(x, z), z);
    const part = (top: number, bottom: number, height: number, y: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 22), material);
      mesh.position.y = y;
      tub.add(mesh);
      return mesh;
    };
    const tin = card(palette.pin);
    const dark = card(palette.lanternTin);
    part(0.27, 0.29, 0.13, 0.05, dark);
    // Slots in the heater, with embers behind them.
    const ember = new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false });
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.012), ember);
      slot.position.set(Math.sin(angle) * 0.283, 0.055, Math.cos(angle) * 0.283);
      slot.rotation.y = angle;
      tub.add(slot);
    }
    part(0.35, 0.31, 0.07, 0.15, tin);
    part(0.32, 0.32, 0.012, 0.183, card(palette.darkWindow));
    part(0.2, 0.225, 0.3, 0.33, tin);
    for (const y of [0.24, 0.42]) part(0.229, 0.229, 0.022, y, dark);
    part(0.05, 0.205, 0.1, 0.53, tin);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.011, 6, 16), dark);
    handle.position.y = 0.61;
    tub.add(handle);
    this.haze.position.set(x, tub.position.y + 0.16, z + 0.25);
    this.pool = warmPool(errand.waterer.at, 2);
    this.group.position.set(doorway.x, 0, doorway.z);
    this.group.add(tub, this.haze, this.pool);
  }

  /** `level` is the glow of the moment, 1 at rest. */
  update(level: number): void {
    this.haze.material.opacity = 0.4 * level;
    this.pool.material.opacity = 0.5 * level;
  }
}

/** A round of warm light lying on the snow. Painted on, as only a few lights can be real. */
function warmPool([x, z]: [number, number], radius: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const shape = new THREE.RingGeometry(0.001, radius, 30, 7);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 4);
  const warm = new THREE.Color(palette.lampFar);
  for (let i = 0; i < points.count; i++) {
    const [px, pz] = [x + points.getX(i), z - points.getY(i)];
    // The rim can come out a hair beyond the radius. Without the floor below, that is no number at all, and an iPad paints it black.
    const away = Math.hypot(points.getX(i), points.getY(i)) / radius;
    points.setXYZ(i, px, snowTop(px, pz) + LIES_OVER, pz);
    colors.set([warm.r, warm.g, warm.b, Math.max(0, 1 - away) ** 1.7], i * 4);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  shape.computeBoundingSphere();
  return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
}

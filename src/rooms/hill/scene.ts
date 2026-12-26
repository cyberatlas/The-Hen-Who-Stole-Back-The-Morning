import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { halo } from '../../light/glow';
import { MORNING_GOLD } from '../../light/morning';
import { palette } from '../../light/palette';
import { box, card, rod } from '../craft';
import { cottonSnow, layCotton } from '../yard/cotton';
import { rise } from './layout';

const NIGHT = new THREE.Color(palette.inkBlue).lerp(new THREE.Color(palette.nightHaze), 0.45);
const DAWN = new THREE.Color(0xe7a596);
const DAY = new THREE.Color(0xa9cfe8);
const [NIGHT_ABOVE, DAY_ABOVE] = [new THREE.Color(palette.moonBlue), new THREE.Color(0xdcecff)];
const [NIGHT_BELOW, DAY_BELOW] = [new THREE.Color(palette.inkBlue), new THREE.Color(0xc9b7ae)];

/** Where the morning goes: out from under her, past her face and up over the farm. */
const flight = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.1, 0.3, 0.6), new THREE.Vector3(0.35, 0.95, 0.85), new THREE.Vector3(0.1, 1.9, 0.3),
  new THREE.Vector3(1.6, 3.6, -9), new THREE.Vector3(10, 8.5, -44),
]);
/** Seconds after the first crack: the light leaves the shell, and has arrived. */
export const SETS_OFF = 2.6;
const ARRIVES = 11;

/** The hill, the farm far below it, and the sky, from the darkest hour to full daylight. */
export class HillScene {
  readonly scene = new THREE.Scene();
  /** The morning itself, once it is out. */
  readonly sun = new THREE.Vector3();
  private readonly sky = new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1);
  private readonly moon = new THREE.DirectionalLight(palette.moonBlue, 0.9);
  private readonly sunshine = new THREE.DirectionalLight(0xffe2b8, 0);
  private readonly morning = new THREE.Group();
  private readonly rays = halo(1, 0.65);
  private readonly stars: THREE.Points;
  private readonly paperMoon: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const { scene } = this;
    scene.background = NIGHT.clone();
    scene.fog = new THREE.Fog(NIGHT.getHex(), 10, 34);
    this.moon.position.set(-5, 8, 6);
    this.sunshine.position.set(6, 9, -3);
    scene.add(this.sky, this.moon, this.sunshine);

    // Finer near the top, where the player looks.
    const shape = new THREE.PlaneGeometry(150, 150, 90, 90).rotateX(-Math.PI / 2);
    const at = shape.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)].map((v) => Math.sign(v) * (Math.abs(v) / 75) ** 1.8 * 75);
      at.setXYZ(i, x, rise(x, z), z);
    }
    shape.computeVertexNormals();
    layCotton(shape);
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(at.count * 3).fill(0.82), 3));
    scene.add(new THREE.Mesh(shape, cottonSnow()), farm());

    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: MORNING_GOLD, fog: false }));
    this.rays.material.color.set(MORNING_GOLD);
    // Its glow would be cut off where it meets the snow.
    this.rays.material.depthTest = false;
    this.morning.add(disc, this.rays);
    scene.add(this.morning);

    const rand = seeded(331);
    const spots = Array.from({ length: 130 }, () => {
      const [angle, high] = [(rand() - 0.5) * 2.2, 0.03 + rand() * 0.6];
      return [Math.sin(angle) * 90, high * 75, -Math.cos(angle) * 90];
    }).flat();
    const dots = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    this.stars = new THREE.Points(dots, new THREE.PointsMaterial({ color: palette.paperMoon, size: 2, sizeAttenuation: false, transparent: true, fog: false }));
    this.paperMoon = new THREE.Mesh(new THREE.CircleGeometry(3.6, 30), new THREE.MeshBasicMaterial({ color: palette.paperMoon, transparent: true, fog: false }));
    this.paperMoon.position.set(-17, 20, -80);
    scene.add(this.stars, this.paperMoon);
    this.update(null, 0);
  }

  /** `since` is seconds since the shell cracked, or null. `dark` is how many candles have gone out. Returns how far the day has come. */
  update(since: number | null, dark: number): number {
    const day = since === null ? 0 : THREE.MathUtils.smoothstep(since, SETS_OFF + 0.6, ARRIVES + 1);
    const { sky, moon, sunshine, scene } = this;
    const sinks = 1 - 0.105 * dark;
    const color = day < 0.45 ? NIGHT.clone().lerp(DAWN, day / 0.45) : DAWN.clone().lerp(DAY, (day - 0.45) / 0.55);
    if (day === 0) color.multiplyScalar(0.55 + 0.45 * sinks);
    (scene.background as THREE.Color).copy(color);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(color);
    fog.near = 10 + day * 26;
    fog.far = 34 + day * 90;
    sky.color.lerpColors(NIGHT_ABOVE, DAY_ABOVE, day);
    sky.groundColor.lerpColors(NIGHT_BELOW, DAY_BELOW, day);
    sky.intensity = THREE.MathUtils.lerp(1.05 * sinks, 2.3, day);
    moon.intensity = 0.85 * sinks * (1 - day);
    sunshine.intensity = 3.4 * day;
    for (const { material } of [this.stars, this.paperMoon] as { material: THREE.Material }[]) material.opacity = Math.max(0, 1 - day * 2.2);

    this.morning.visible = since !== null && since > SETS_OFF;
    if (since !== null && this.morning.visible) {
      const t = Math.min(1, (since - SETS_OFF) / (ARRIVES - SETS_OFF));
      flight.getPoint(t ** 1.35, this.sun);
      this.morning.position.copy(this.sun);
      const far = Math.max(1, (0.9 - this.sun.z) / 6);
      this.morning.scale.setScalar(far ** 0.95 * (0.6 + 0.6 * Math.min(1, t * 3)));
      this.rays.scale.setScalar(3 + 1.4 * day);
    }
    return day;
  }
}

/** Low and far away. At night there is one lit window, and in the morning all of it. */
function farm(): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(83);
  const house = (x: number, z: number, [w, h, d]: [number, number, number], wall: number, roof: number, turn: number) => {
    const building = new THREE.Group();
    building.position.set(x, rise(x, z), z);
    building.rotation.y = turn;
    const walls = box(w, h, d, card(wall));
    walls.position.y = h / 2;
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, w * 0.34]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false });
    const loft = new THREE.Mesh(gable, card(wall));
    loft.position.set(0, h, -d / 2);
    building.add(walls, loft);
    for (const side of [-1, 1]) {
      const slab = box(w * 0.64, 0.16, d + 0.4, card(roof));
      slab.position.set(side * w * 0.26, h + w * 0.17, 0);
      slab.rotation.z = -side * 0.62;
      building.add(slab);
    }
    group.add(building);
    return building;
  };
  const coop = house(-7.5, -21, [2.2, 1.5, 1.8], palette.farRed, palette.farSnow, 0.3);
  const window = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16).scale(0.8, 1.1, 1), new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false }));
  window.position.set(0, 0.8, 0.95);
  const shine = halo(1.8, 0.35);
  shine.position.copy(window.position);
  coop.add(window, shine);
  house(9.5, -26, [4.2, 3.2, 5], palette.farRed, palette.farSnow, -0.35);
  house(-1.5, -31, [2.8, 2.6, 2.6], palette.farWall, palette.farSnow, 0.15);
  house(19, -42, [3, 8, 3], palette.farWood, palette.farRoof, 0.2);
  const bark = card(palette.farBark);
  for (let i = 0; i < 26; i++) {
    const [x, z] = [(rand() - 0.5) * 56, -24 - rand() * 26];
    const tall = 1.6 + rand() * 2;
    const trunk = rod(tall, 0.09, bark);
    trunk.position.set(x, rise(x, z) + tall / 2, z);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.75 + rand() * 0.4, tall * 0.9, 7), card(rand() < 0.5 ? 0x5f7f86 : 0x6f8d8c));
    top.position.set(x, rise(x, z) + tall * 0.95, z);
    group.add(trunk, top);
  }
  // The fence at the foot of the hill, following it down.
  for (let i = -14; i <= 14; i++) {
    const [x, z] = [i * 1.5, -14.5 - Math.abs(i) * 0.12];
    const post = rod(0.75, 0.06, bark);
    post.position.set(x, rise(x, z) + 0.3, z);
    group.add(post);
  }
  return group;
}

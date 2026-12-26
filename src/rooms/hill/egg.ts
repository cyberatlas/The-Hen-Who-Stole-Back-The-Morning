import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { halo } from '../../light/glow';
import { MORNING_GOLD } from '../../light/morning';
import { palette } from '../../light/palette';
import { stillPaper } from '../../puppet/craft';
import { card } from '../craft';
import { hill } from './layout';

/** From its middle down to the snow. The rest is buried. */
const MIDDLE = 0.24;
const TALL = 0.42;
const SHELL = new THREE.Color(0xa7abd0);
const CUT = new THREE.Color(0x5d6394);
const GOLD = new THREE.Color(MORNING_GOLD);
/** Seen through the shell its light is redder, as through an ear or a finger. */
const THROUGH = new THREE.Color(0xff8a1c);
/** How far in a slice goes. */
const SLICED = 0.91;

/** Where Tallow shaved it, one flat place for each fleck that can come home. Mostly on the side the player sees. */
const slices = [[0.35, 0.25, 1], [-0.75, 0.1, 0.8], [0.95, 0, 0.55], [-0.2, -0.25, 1], [0.6, 0.65, 0.6], [-0.65, 0.6, 0.35], [-1, -0.05, 0.1]]
  .map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

/** The morning: a cold egg with flat places where the gold was shaved off, until the flecks come home. */
export class Egg {
  readonly group = new THREE.Group();
  /** Lights whoever leans in. It stands in front of the egg, or Maude would be a dark lump on top of it. */
  readonly light = new THREE.PointLight(0xffb866, 0, 9, 1.5);
  private readonly shell: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private readonly round: Float32Array;
  private readonly haze = halo(2.4, 0);
  private readonly pool: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly broken = new THREE.Group();
  private readonly straw: THREE.InstancedMesh;
  /** How far each slice has filled in, 0 to 1. */
  private readonly mended = slices.map(() => 0);
  private readonly target = slices.map(() => 0);
  private flash = 0;

  constructor() {
    const { radius } = hill.egg;
    const shape = new THREE.SphereGeometry(1, 40, 30);
    const at = shape.getAttribute('position');
    const rand = seeded(19);
    for (let i = 0; i < at.count; i++) {
      const y = at.getY(i);
      // Narrower towards the top, as eggs are.
      const wide = radius * (1 - 0.16 * y) * (1 + (rand() - 0.5) * 0.012);
      at.setXYZ(i, at.getX(i) * wide, y * TALL, at.getZ(i) * wide);
    }
    this.round = Float32Array.from(at.array);
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(at.count * 3), 3));
    this.shell = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, map: stillPaper(), roughness: 0.7, emissive: THROUGH, emissiveIntensity: 0 }));
    this.shell.position.y = MIDDLE;
    this.cut();

    this.haze.material.color.set(MORNING_GOLD);
    this.haze.position.set(0, 0.3, 0.1);
    this.light.position.set(0.1, 0.5, 0.95);
    const { map } = this.haze.material;
    this.pool = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map, color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    this.pool.position.y = 0.05;

    this.straw = strawRing();
    this.breakUp();
    this.group.add(this.shell, this.haze, this.pool, this.broken, this.straw);
    this.reset();
  }

  reset(): void {
    this.mended.fill(0);
    this.target.fill(0);
    this.flash = 0;
    this.shell.visible = true;
    this.broken.visible = this.straw.visible = false;
    this.cut();
  }

  /** A fleck has come home. */
  mend(which: number): void {
    this.target[which] = 1;
    this.flash = 1;
  }

  tuckIn(): void {
    this.straw.visible = true;
  }

  /** `glow` from 0 to 1. `knock` is 1 at each knock from inside, and fades. `open` once it has hatched. */
  update(glow: number, knock: number, open: boolean, daylight: number, seconds: number): void {
    this.flash = Math.max(0, this.flash - seconds / 1.2);
    let changed = false;
    this.target.forEach((target, i) => {
      if (this.mended[i] === target) return;
      this.mended[i] = Math.min(target, this.mended[i] + seconds / 0.7);
      changed = true;
    });
    if (changed) this.cut();
    this.shell.visible = !open;
    this.broken.visible = open;
    const shine = (glow * (1 + knock * 0.35) + this.flash * 0.12) * (1 - daylight);
    this.shell.material.emissiveIntensity = shine * 0.8;
    this.shell.rotation.z = knock * 0.025;
    this.light.intensity = shine * 7;
    this.haze.material.opacity = Math.min(0.85, shine * 0.75);
    this.haze.scale.setScalar(1.7 + glow * 1.5 + knock * 0.12);
    this.pool.material.opacity = shine * 0.5;
  }

  /** Works out the shell again from how much of each slice is back. */
  private cut(): void {
    const { geometry } = this.shell;
    const [at, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
    const point = new THREE.Vector3();
    const color = new THREE.Color();
    const { radius } = hill.egg;
    for (let i = 0; i < at.count; i++) {
      point.fromArray(this.round, i * 3);
      color.copy(SHELL);
      slices.forEach((way, n) => {
        // Measured on a ball, so that the slices are the same size all over.
        const out = (point.x * way.x) / radius + (point.y * way.y) / TALL + (point.z * way.z) / radius;
        if (out <= SLICED) return;
        const back = this.mended[n];
        const depth = (out - SLICED) * (1 - back);
        point.x -= way.x * depth * radius;
        point.y -= way.y * depth * TALL;
        point.z -= way.z * depth * radius;
        const inside = THREE.MathUtils.smoothstep(out, SLICED, SLICED + 0.025);
        color.lerp(CUT, inside * (1 - back)).lerp(GOLD, inside * back * 0.85);
      });
      at.setXYZ(i, point.x, point.y, point.z);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    at.needsUpdate = colors.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  /** What is left in the snow afterwards: a cup with a torn rim, and its lid beside it. */
  private breakUp(): void {
    const paper = new THREE.MeshStandardMaterial({ color: 0xe9dfe6, map: stillPaper(), roughness: 0.8, side: THREE.DoubleSide });
    const half = (from: number) => {
      const shape = new THREE.SphereGeometry(1, 26, 7, 0, Math.PI * 2, from, Math.PI / 2 - 0.1);
      const at = shape.getAttribute('position');
      const { radius } = hill.egg;
      for (let i = 0; i < at.count; i++) {
        const rim = from > 0 ? i < 27 : i >= at.count - 27;
        const tooth = rim ? (i % 27 % 2 ? 0.17 : -0.05) * (from > 0 ? 1 : -1) : 0;
        at.setXYZ(i, at.getX(i) * radius * 1.12, (at.getY(i) + tooth) * TALL, at.getZ(i) * radius * 1.12);
      }
      shape.computeVertexNormals();
      return new THREE.Mesh(shape, paper);
    };
    const cup = half(Math.PI / 2 + 0.1);
    cup.position.y = 0.26;
    const lid = half(0);
    lid.position.set(0.72, 0.16, 0.62);
    lid.rotation.set(2.2, 0.4, 0.5);
    this.broken.add(cup, lid);
  }
}

/** A little straw from a box in the coop. Nobody says which. */
function strawRing(): THREE.InstancedMesh {
  const rand = seeded(53);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.014, 0.024), card(palette.straw), 90);
  const piece = new THREE.Object3D();
  piece.rotation.order = 'YXZ';
  for (let i = 0; i < mesh.count; i++) {
    const angle = rand() * Math.PI * 2;
    const reach = 0.36 + rand() * 0.2;
    piece.position.set(Math.sin(angle) * reach, 0.05 + (0.56 - reach) * 0.5 * rand() + 0.02, Math.cos(angle) * reach);
    piece.rotation.set(0, angle + (rand() - 0.5) * 1.1, (rand() - 0.5) * 0.45);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

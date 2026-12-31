import * as THREE from 'three/webgpu';
import { Stepper } from '../../puppet/stepper';
import type { TaleScene } from '../../story/auntieLines';
import { random } from '../craft';
import { rooster, henSide, owlFront, flame, type Outline } from './taleShapes';
import type { Roosts } from './layout';

/** Poses for the sack to come down, and for the light behind it to come up. */
const UNROLLS = 7;
const LIGHTS = 3;
/** Where the puppets stand on the sack, and how far in front of it things lie. */
const HEM = 0.1;
const LAYER = 0.004;

interface Actor {
  mesh: THREE.Object3D;
  /** Puts it in one pose. `into` counts poses since the light came on. */
  pose(into: number): void;
}

/**
 * The Aunties' theatre: a feed sack let down over the roost, with paper puppets on sticks
 * behind it. Only what the light throws on the sack is there, so all of it is flat.
 */
export class TallTale {
  readonly group = new THREE.Group();
  /** Rolls down from the top. */
  private readonly roll = new THREE.Group();
  private readonly sack: THREE.MeshBasicMaterial;
  private readonly scenes: Record<TaleScene, { group: THREE.Group; actors: Actor[] }>;
  private readonly dark: THREE.MeshBasicMaterial;
  private readonly bright: THREE.MeshBasicMaterial;
  private readonly stepper = new Stepper();
  private readonly width: number;
  private readonly tall: number;
  private down = 0;
  private light = 0;
  private scene: TaleScene | null = null;
  private into = 0;

  constructor({ position: [x, , z], width, poles }: Roosts) {
    const [low, top] = [poles[0], poles[poles.length - 1]];
    const slope = new THREE.Vector3(0, top.height - low.height, top.out - low.out);
    this.width = width - 0.34;
    this.tall = slope.length() + 0.06;
    const up = slope.normalize();
    const side = new THREE.Vector3(1, 0, 0);
    const out = side.clone().cross(up);
    this.group.matrixAutoUpdate = true;
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, out));
    // It hangs over the poles, just under the Aunties' toes.
    this.group.position.set(x, top.height, z + top.out).addScaledVector(out, 0.23).addScaledVector(up, -0.1);
    this.group.add(this.roll);

    const flat = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false });
    this.dark = flat(0x2a121c);
    this.bright = flat(0xff5a24);
    this.sack = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
    this.roll.add(new THREE.Mesh(this.cloth(), this.sack));
    this.scenes = { owls: this.owls(), river: this.river(), crow: this.crow(false), doubt: this.crow(true) };
    for (const { group } of Object.values(this.scenes)) this.roll.add(group);
    this.group.visible = false;
  }

  /** `telling` while the sack hangs there, and `scene` is what the light shows, or null in the dark between two of them. */
  update(telling: boolean, scene: TaleScene | null, seconds: number): void {
    if (!telling && this.down === 0) return;
    if (!this.stepper.tick(seconds)) return;
    this.down = Math.min(UNROLLS, Math.max(0, this.down + (telling ? 1 : -1)));
    if (scene !== this.scene) {
      this.scene = scene;
      this.into = 0;
      if (scene) this.light = 0;
    }
    this.into += 1;
    this.light = Math.min(LIGHTS, Math.max(0, this.light + (scene ? 1 : -1)));
    this.show();
  }

  private show(): void {
    this.group.visible = this.down > 0;
    this.roll.scale.y = Math.max(0.05, this.down / UNROLLS);
    const lit = this.light / LIGHTS;
    // The flame behind it is never quite still.
    this.sack.color.setScalar(0.3 + lit * (0.7 + (this.into % 3) * 0.02));
    this.dark.opacity = lit;
    this.bright.opacity = 0.85 * lit;
    for (const [name, { group, actors }] of Object.entries(this.scenes)) {
      group.visible = name === this.scene && this.down === UNROLLS;
      if (group.visible) for (const { pose } of actors) pose(this.into);
    }
  }

  /** Feed sacking, a bit crooked, and brightest in the middle where the flame is. */
  private cloth(): THREE.BufferGeometry {
    const shape = new THREE.PlaneGeometry(this.width, this.tall, 36, 20).translate(0, -this.tall / 2, 0);
    const points = shape.getAttribute('position');
    const colors = new Float32Array(points.count * 3);
    const rand = random(31);
    const [middle, edge, color] = [new THREE.Color(0xd9805c), new THREE.Color(0x5e2f30), new THREE.Color()];
    for (let i = 0; i < points.count; i++) {
      const [x, y] = [points.getX(i), points.getY(i)];
      const off = Math.hypot(x / (this.width * 0.56), (y + this.tall * 0.55) / (this.tall * 0.72));
      color.copy(middle).lerp(edge, THREE.MathUtils.smoothstep(off, 0.15, 1)).multiplyScalar(0.95 + rand() * 0.1);
      color.toArray(colors, i * 3);
      const [out, below] = [Math.abs(x) > this.width / 2 - 0.01, y < -this.tall + 0.01];
      points.setXY(i, x + (out ? (rand() - 0.5) * 0.035 : 0), y + (below ? (rand() - 0.5) * 0.04 : 0));
    }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return shape;
  }

  private cut(outlines: Outline[], material: THREE.Material, layer = 1): THREE.Mesh {
    const shapes = outlines.map((points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapes), material);
    mesh.position.z = layer * LAYER;
    mesh.renderOrder = layer;
    return mesh;
  }

  /** A puppet on its stick. `at` is where its feet are, from the middle of the hem. */
  private puppet(outlines: Outline[], size: number, [x, y]: [number, number], stick = true): THREE.Group {
    const group = new THREE.Group();
    const foot = y + HEM;
    // Down to the hem, where somebody holds it.
    const long = (foot - 0.02) / size;
    group.add(this.cut(stick && long > 0 ? [...outlines, [[-0.012 / size, -long], [0.012 / size, -long], [0.012 / size, 0.3], [-0.012 / size, 0.3]]] : outlines, this.dark, 2));
    group.scale.setScalar(size);
    group.position.set(x, foot - this.tall, 0);
    return group;
  }

  private stage(actors: Actor[]): { group: THREE.Group; actors: Actor[] } {
    const group = new THREE.Group();
    group.add(...actors.map(({ mesh }) => mesh));
    return { group, actors };
  }

  /** Dot: far more owls than there were, and one very small hen. */
  private owls() {
    const rand = random(40);
    const all: Actor[] = [];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 9 - row; i++) {
        const x = (i - (8 - row) / 2) * 0.255;
        // Room for the hen.
        if (row === 0 && Math.abs(x) < 0.3) continue;
        const mesh = this.puppet(owlFront, 0.27 - row * 0.015, [x, 0.02 + row * 0.37], false);
        const [beat, y] = [Math.floor(rand() * 8), mesh.position.y];
        all.push({ mesh, pose: (into) => {
          mesh.position.y = y + ((into + beat) % 8 < 4 ? 0.02 : 0);
          mesh.rotation.z = (into + beat) % 16 < 8 ? 0.06 : -0.06;
        } });
      }
    }
    const hen = this.puppet(henSide, 0.26, [0, 0.03], false);
    all.push({ mesh: hen, pose: (into) => (hen.rotation.z = into % 6 < 3 ? 0.05 : -0.03) });
    return this.stage(all);
  }

  /** Fern: it was ice, and it was only lit. */
  private river() {
    const all: Actor[] = [];
    for (let i = 0; i < 11; i++) {
      const mesh = this.cut([flame], this.bright);
      mesh.position.set((i - 5) * 0.21, -this.tall + 0.05, LAYER);
      all.push({ mesh, pose: (into) => {
        mesh.scale.set(0.3 * ((into + i) % 4 < 2 ? 1 : -1), 0.3 + 0.12 * Math.sin((into + i * 5) * 1.7), 1);
      } });
    }
    const hen = this.puppet(henSide, 0.92, [-0.5, 0.16]);
    const owl = this.puppet(owlFront, 0.66, [0.62, 0.3]);
    // They go for each other, over and over.
    all.push(
      { mesh: hen, pose: (into) => { const lunge = into % 10 < 4 ? 1 : 0; hen.position.x = -0.5 + lunge * 0.16; hen.rotation.z = lunge ? -0.16 : 0.1; } },
      { mesh: owl, pose: (into) => { const hit = into % 10 < 4 ? 1 : 0; owl.position.x = 0.62 + hit * 0.12; owl.rotation.z = hit ? -0.3 : 0.08; } },
    );
    return this.stage(all);
  }

  /** Pearl: the one true thing in it. With `doubt`, what Dot thinks of that. */
  private crow(doubt: boolean) {
    const all: Actor[] = [];
    const mouth: [number, number] = [0.2, 0.98];
    if (!doubt) {
      for (let i = 0; i < 8; i++) {
        const angle = -0.9 + i * 0.27;
        const [a, b] = [angle - 0.07, angle + 0.07];
        const ray = this.cut([[[Math.cos(a) * 0.12, Math.sin(a) * 0.12], [Math.cos(a) * 0.42, Math.sin(a) * 0.42], [Math.cos(b) * 0.42, Math.sin(b) * 0.42], [Math.cos(b) * 0.12, Math.sin(b) * 0.12]]], this.bright);
        ray.position.set(mouth[0], mouth[1] - this.tall, LAYER);
        all.push({ mesh: ray, pose: (into) => ray.scale.setScalar((into + i) % 4 < 2 ? 1.15 : 0.95) });
      }
    }
    const cock = this.puppet(rooster, doubt ? 0.74 : 0.98, doubt ? [0.1, 0.5] : [-0.1, 0.1]);
    const owl = this.puppet(owlFront, 0.42, [0.66, doubt ? 0.06 : 0.16], false);
    all.push(
      { mesh: cock, pose: (into) => { cock.rotation.z = doubt ? Math.min(1.3, into * 0.1) : into % 12 < 6 ? 0.12 : 0; } },
      // Out like a light.
      { mesh: owl, pose: (into) => { owl.rotation.z = doubt ? 0 : -Math.min(1.45, Math.max(0, into - 10) * 0.25); } },
    );
    return this.stage(all);
  }
}

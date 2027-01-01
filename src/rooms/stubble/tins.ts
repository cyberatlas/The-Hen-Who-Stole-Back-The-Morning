import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import { placedAt, type Perch, type Solid, type Spot } from '../../core/collide';
import { seeded } from '../../core/random';
import { Swing } from '../../core/swing';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { card, rod } from '../craft';
import { softShadow } from '../yard/tracks';
import type { TinPlan, TinsPlan } from './ditchLayout';
import { facing, follow, STRAYS, type Beam } from './tinsBeam';

/** Each peck turns a tin by an eighth, and so the light by a quarter. */
const TURN = Math.PI / 4;
/** How stiffly the string brings a tin to rest, and how soon it stops twisting. */
const TWIST = { pull: 11, calm: 5 };
/** Seconds the light has to rest on the perch before it counts. */
const RESTS = 0.7;
/** Seconds without a turn before the tin that needs it stirs in the wind, and between one stir and the next. */
const STIRS = { first: 20, again: 25 };
/** How near she has to be, and how high up for the tin that hangs out of reach. */
const REACH = 1.3;
const HIGH = 1.2;

/** The old pie tins that hang round the scarecrow. Place him first, and give this the same foot and turn. */
export class Tins {
  readonly group = new THREE.Group();
  readonly fixtures: Fixture[];
  readonly solids: Solid[] = [];
  readonly perches: Perch[] = [];
  /** Where the light has to come out of the ice, on the ground. */
  readonly from: Spot;
  /** Where it has to go. */
  readonly perch: THREE.Vector3;
  beams: Beam[] = [];
  /** True once the light rests on the Owl's branch. It stays true. */
  arrived = false;
  /** Goes up each time the wind points out a tin. */
  stirred = 0;
  /** The tin she last turned, for its sound. */
  turned: number | null = null;
  private readonly stage: Spot;
  private readonly tins: Tin[];
  private readonly rays: Ray[];
  private readonly pool: THREE.Mesh;
  private readonly branch = halo(2, 0);
  private rested = 0;
  private waited = 0;
  private lit = 0;

  /** `level` tells how far Maude's feet are above the ground. */
  constructor(private readonly plan: TinsPlan, foot: Spot, turn: number, private readonly level: () => number) {
    const place = (spot: Spot) => placedAt(spot, foot, turn);
    this.from = place(plan.from);
    const perch = place(plan.perch);
    this.perch = new THREE.Vector3(perch.x, plan.perch.y, perch.z);
    this.stage = place(plan.stage);
    const spots = plan.tins.map(place);
    this.tins = plan.tins.map((tin, i) => {
      const right = facing(i ? spots[i - 1] : this.from, spots[i], spots[i + 1] ?? perch);
      return new Tin(tin, spots[i], right - tin.off * TURN);
    });
    const dark = () => !this.beams.length;
    this.fixtures = this.tins.map((tin, i) => ({
      // In the dark they only rattle, so whatever she can carry goes first.
      get trifle() {
        return dark();
      },
      spot: tin.spot,
      gripHeight: tin.plan.y,
      reach: REACH,
      answers: (holding) => holding === null && (tin.plan.y < HIGH || this.level() > 0.2),
      peck: () => {
        tin.turn();
        this.turned = i;
        this.waited = 0;
        return false;
      },
    }));
    this.addBucket(place(plan.bucket));
    this.addPole(place(plan.pole), foot, turn);
    this.rays = Array.from({ length: plan.tins.length + 2 }, () => new Ray());
    this.pool = pool();
    this.branch.position.copy(this.perch);
    this.group.add(...this.tins.map((tin) => tin.group), ...this.rays.map((ray) => ray.group), this.pool, this.branch);
    this.update(false, 0);
  }

  /** How often each has been turned, for saving. Eight turns are a full round. */
  get turns(): number[] {
    return this.tins.map((tin) => tin.pecks % 8);
  }

  /** Turns them as they were left, and remembers if the light has been where it had to go. */
  resume(turns: number[], arrived: boolean): void {
    this.tins.forEach((tin, i) => tin.set(turns[i] ?? 0));
    this.arrived = arrived;
  }

  /** Whether she is at a lit tin that she could turn, and closer to it than to `other`. */
  closerThan(other: Spot, maude: Spot): boolean {
    if (!this.beams.length || this.arrived) return false;
    const far = (spot: Spot) => Math.hypot(spot.x - maude.x, spot.z - maude.z);
    return this.fixtures.some((tin) => far(tin.spot) < Math.min(tin.reach, far(other)) && tin.answers(null));
  }

  /** Where the camera should look with her here, and how much, from 0 to 1. */
  view(maude: Spot): { at: Spot; amount: number } {
    const { from, to } = this.plan.stage;
    return { at: this.stage, amount: 1 - THREE.MathUtils.smoothstep(this.away(maude), from, to) };
  }

  /** How far she is from the middle of it all. */
  away({ x, z }: Spot): number {
    return Math.hypot(x - this.stage.x, z - this.stage.z);
  }

  /** What tells the tins apart in tests: how many pecks each still needs. */
  get off(): number[] {
    return this.tins.map((tin) => (((tin.plan.off - tin.pecks) % 4) + 4) % 4);
  }

  /** The tin the light has got to, and which sends it astray. Null once it arrives, or in the dark. */
  get wrong(): number | null {
    const last = this.beams.at(-1);
    const before = this.beams.at(-2)?.hits;
    return last?.hits === null && typeof before === 'number' ? before : null;
  }

  /** `lit` is true while light comes out of the ice. */
  update(lit: boolean, seconds: number, level = 1): void {
    for (const tin of this.tins) tin.update(seconds);
    this.lit = THREE.MathUtils.clamp(this.lit + (lit ? seconds / 0.3 : -seconds / 0.3), 0, 1);
    this.beams = this.lit > 0 ? follow(this.from, this.tins.map(({ spot }) => spot), this.tins.map(({ angle }) => angle), this.perch) : [];
    const home = this.beams.at(-1)?.hits === 'perch';
    this.rested = home ? this.rested + seconds : 0;
    if (this.rested > RESTS) this.arrived = true;
    this.waited = this.beams.length && !home ? this.waited + seconds : 0;
    if (this.waited > STIRS.first && this.wrong !== null) {
      this.tins[this.wrong].stir();
      this.stirred += 1;
      this.waited = STIRS.first - STIRS.again;
    }
    this.show(level);
  }

  private show(level: number): void {
    const bright = this.lit * level;
    let height = 0.05;
    this.pool.visible = false;
    this.rays.forEach((ray, i) => {
      const beam = this.beams[i];
      ray.group.visible = beam !== undefined;
      if (!beam) return;
      const from = new THREE.Vector3(beam.from.x, height, beam.from.z);
      height = beam.hits === null ? 0.05 : beam.hits === 'perch' ? this.plan.perch.y : this.tins[beam.hits].plan.y;
      ray.lay(from, new THREE.Vector3(beam.to.x, height, beam.to.z), bright);
      if (beam.hits !== null) return;
      this.pool.visible = true;
      this.pool.position.set(beam.to.x, 0.04, beam.to.z);
      this.pool.rotation.y = Math.atan2(beam.to.x - beam.from.x, beam.to.z - beam.from.z);
      (this.pool.material as THREE.MeshBasicMaterial).opacity = 0.85 * bright;
    });
    this.tins.forEach((tin, i) => tin.shine(this.beams.some(({ hits }) => hits === i) ? bright : 0));
    this.branch.material.opacity = this.beams.at(-1)?.hits === 'perch' ? 0.6 * bright : 0;
  }

  /** Upside down in the snow, and just the right height. */
  private addBucket({ x, z }: Spot): void {
    const { radius, height } = this.plan.bucket;
    const bucket = new THREE.Group();
    const tin = card(palette.pin);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.76, radius, height, 22), tin);
    side.position.y = height / 2 - 0.02;
    side.castShadow = true;
    bucket.add(side);
    for (const [at, size] of [[0.02, radius], [height * 0.62, radius * 0.86], [height - 0.02, radius * 0.77]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(size, 0.011, 6, 26).rotateX(Math.PI / 2), tin);
      rim.position.y = at;
      bucket.add(rim);
    }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.009, 6, 22, Math.PI).rotateX(-1.45), card(palette.farRoof));
    handle.position.set(0, 0.06, 0.02);
    const shadow = softShadow();
    shadow.position.y = 0.02;
    shadow.scale.setScalar(radius * 1.9);
    bucket.add(handle, shadow);
    bucket.position.set(x, 0, z);
    bucket.rotation.set(0.03, 0.5, -0.04);
    this.group.add(bucket);
    const solid: Solid = { kind: 'circle', x, z, radius };
    this.solids.push(solid);
    this.perches.push({ name: 'bucket', x, z, height, top: { halfWidth: 0, halfDepth: 0 }, surface: 'porch', solid });
  }

  /** The bean pole with a nail in it, and the twigs that hold the strings clear of him. */
  private addPole(foot: Spot, scarecrow: Spot, turn: number): void {
    const wood = card(palette.farWood);
    const between = (from: THREE.Vector3, to: THREE.Vector3, thick: number) => {
      const way = to.clone().sub(from);
      const stick = rod(way.length(), thick, wood);
      stick.position.copy(from).addScaledVector(way, 0.5);
      stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      this.group.add(stick);
    };
    const at = ([x, y, z]: [number, number, number]) => {
      const spot = placedAt({ x, z }, scarecrow, turn);
      return new THREE.Vector3(spot.x, y, spot.z);
    };
    const [left, right, high] = this.plan.tins.map(({ knot }) => at(knot));
    between(at([-0.62, 1.31, -0.05]), left.clone().add(new THREE.Vector3(0, 0.015, 0)), 0.02);
    between(at([0.62, 1.36, -0.05]), right.clone().add(new THREE.Vector3(0, 0.015, 0)), 0.02);
    const base = new THREE.Vector3(foot.x, -0.2, foot.z);
    const top = new THREE.Vector3(foot.x + (high.x - foot.x) * 0.25, high.y + 0.12, foot.z + (high.z - foot.z) * 0.25);
    between(base, top, 0.036);
    between(top.clone().add(new THREE.Vector3(0, -0.1, 0)), high.clone().add(new THREE.Vector3(0, 0.012, 0)), 0.019);
    const shadow = softShadow();
    shadow.position.set(foot.x, 0.02, foot.z);
    shadow.scale.setScalar(0.3);
    this.group.add(shadow);
    this.solids.push({ kind: 'circle', x: foot.x, z: foot.z, radius: 0.06 });
  }
}

/** One pie tin on a string. It twists past where it is going and comes back, and the light goes with it. */
class Tin {
  readonly group = new THREE.Group();
  pecks = 0;
  angle: number;
  private spin = 0;
  private readonly swing = new Swing();
  private readonly dish = new THREE.Group();
  private readonly haze = halo(0.95, 0);
  private readonly shines: THREE.MeshBasicMaterial;

  constructor(readonly plan: TinPlan, readonly spot: Spot, private readonly start: number) {
    this.angle = start;
    const long = plan.knot[1] - plan.y;
    this.group.position.set(spot.x, plan.knot[1], spot.z);
    const string = rod(long, 0.007, card(palette.farSnow));
    string.position.y = -long / 2;
    const { mesh, shines } = pieTin();
    this.shines = shines;
    this.dish.position.y = -long;
    this.dish.add(mesh, this.haze);
    this.group.add(string, this.dish);
    this.show();
  }

  set(pecks: number): void {
    this.pecks = pecks;
    this.angle = this.start + pecks * TURN;
    this.show();
  }

  turn(): void {
    this.pecks += 1;
    this.swing.jolt(1.1, 0.7);
  }

  /** The wind catches it. It twists a little and comes back. */
  stir(): void {
    this.spin += 2.6;
    this.swing.jolt(1.6, 1);
  }

  update(seconds: number): void {
    const goal = this.start + this.pecks * TURN;
    for (let left = seconds; left > 1e-9; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.spin += (TWIST.pull ** 2 * (goal - this.angle) - TWIST.calm * 2 * this.spin) * step;
      this.angle += this.spin * step;
    }
    this.swing.update(seconds);
    this.show();
  }

  shine(bright: number): void {
    this.haze.material.opacity = 0.6 * bright;
    this.shines.opacity = bright;
  }

  private show(): void {
    this.group.rotation.set(-this.swing.z * 0.5, 0, this.swing.x * 0.5);
    this.dish.rotation.y = this.angle;
  }
}

/** A dish with a crimped rim, shiny on both sides. It faces +z. */
function pieTin(): { mesh: THREE.Group; shines: THREE.MeshBasicMaterial } {
  const outline = [[0, -0.03], [0.125, -0.03], [0.165, 0.02], [0.205, 0.026], [0.214, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.LatheGeometry(outline, 40).rotateX(Math.PI / 2);
  const points = shape.getAttribute('position');
  const rand = seeded(19);
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [points.getX(i), points.getY(i)];
    const out = Math.hypot(x, y);
    const crimp = out > 0.185 ? Math.sin(Math.atan2(y, x) * 20) * 0.008 : (rand() - 0.5) * 0.003;
    points.setZ(i, points.getZ(i) + crimp);
  }
  shape.computeVertexNormals();
  const metal = card(0xd9dcea);
  metal.side = THREE.DoubleSide;
  metal.roughness = 0.38;
  const tin = new THREE.Mesh(shape, metal);
  // The light on it, painted on both sides.
  const shines = new THREE.MeshBasicMaterial({ color: 0xff8a4c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const spots = [-0.036, -0.02].map((z) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.123, 24), shines);
    disc.position.z = z;
    return disc;
  });
  const mesh = new THREE.Group();
  mesh.add(tin, ...spots);
  return { mesh, shines };
}

const thread = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0);

/** One straight piece of light, as thick as a finger, with a softer one around it. */
class Ray {
  readonly group = new THREE.Group();
  private readonly core: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly soft: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const light = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.core = new THREE.Mesh(thread, light(0xffa060));
    this.soft = new THREE.Mesh(thread, light(palette.amber));
    this.group.add(this.soft, this.core);
    this.group.traverse((piece) => (piece.frustumCulled = false));
  }

  lay(from: THREE.Vector3, to: THREE.Vector3, bright: number): void {
    const way = to.clone().sub(from);
    const long = way.length();
    this.group.position.copy(from);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    this.core.scale.set(0.017, long, 0.017);
    this.soft.scale.set(0.055, long, 0.055);
    this.core.material.opacity = 0.85 * bright;
    this.soft.material.opacity = 0.22 * bright;
  }
}

/** Where stray light lands: a long soft patch on the snow. */
function pool(): THREE.Mesh {
  const { map, color, blending } = halo(1, 1).material;
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, STRAYS * 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, color, blending, transparent: true, depthWrite: false, fog: false }),
  );
  return patch;
}

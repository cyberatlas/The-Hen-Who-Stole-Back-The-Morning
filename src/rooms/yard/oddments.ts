import * as THREE from 'three/webgpu';
import type { Ground, Perch, Solid } from '../../core/collide';
import { palette } from '../../light/palette';
import { Wobble } from '../coop/furniture';
import { card, random, uneven } from '../craft';
import { snowTop } from './ground';
import { errand } from './layout';

/** What nobody put away in the autumn: last year's pumpkin, a tire and a log. Maude has plans for all of them. */
export class Oddments {
  /** In the world's own measurements. */
  readonly group = new THREE.Group();
  readonly wobbles: Record<string, Wobble>;
  readonly solids: Record<'pumpkin' | 'tire' | 'log', Solid>;

  constructor(doorway: { x: number; z: number }, ground: Ground) {
    const { pumpkin, tire, log } = errand.oddments;
    const place = (object: THREE.Object3D, [x, z]: [number, number], sunk = 0) => {
      const stand = new THREE.Group();
      stand.position.set(doorway.x + x, snowTop(x, z) - sunk, doorway.z + z);
      stand.add(object);
      this.group.add(stand);
      return { x: stand.position.x, z: stand.position.z };
    };
    const [gourd, wheel, trunk] = [buildPumpkin(pumpkin.radius, pumpkin.height), buildTire(tire.radius, tire.height), buildLog(log.long, log.radius)];
    const [onGourd, onWheel, onTrunk] = [place(gourd, pumpkin.at, 0.03), place(wheel, tire.at, 0.03), place(trunk, log.at, 0.05)];
    this.wobbles = { pumpkin: new Wobble(gourd), tire: new Wobble(wheel) };

    this.solids = {
      pumpkin: { kind: 'circle', ...onGourd, radius: pumpkin.radius },
      tire: { kind: 'circle', ...onWheel, radius: tire.radius },
      log: { kind: 'box', minX: onTrunk.x - log.radius, maxX: onTrunk.x + log.radius, minZ: onTrunk.z - log.long / 2, maxZ: onTrunk.z + log.long / 2 },
    };
    const small = { halfWidth: 0, halfDepth: 0 };
    const logTop = log.radius * 2 - 0.05;
    const perches: Perch[] = [
      { name: 'pumpkin', ...onGourd, height: pumpkin.height - 0.03, sitting: pumpkin.height - 0.12, top: small, surface: 'porch', solid: this.solids.pumpkin },
      // Her feet stand on the rim, and she sinks into the middle.
      { name: 'tire', ...onWheel, height: tire.height, sitting: tire.height - 0.17, top: small, surface: 'snow', solid: this.solids.tire },
      { name: 'log', ...onTrunk, height: logTop, sitting: logTop - 0.1, top: { halfWidth: 0, halfDepth: log.long / 2 - 0.3 }, surface: 'boards', solid: this.solids.log },
    ];
    ground.solids.push(...Object.values(this.solids));
    ground.perches = [...(ground.perches ?? []), ...perches];
  }

  update(seconds: number): void {
    for (const wobble of Object.values(this.wobbles)) wobble.update(seconds);
  }
}

/** How far a pumpkin's skin is from its core, all the way round: ten ribs. */
const rib = (around: number) => 1 - 0.11 * Math.abs(Math.sin(around * 5)) ** 3 - 0.02 * Math.sin(around * 3 + 1);

/** A jack-o'-lantern with nothing in it, gone a little soft on one side. */
function buildPumpkin(radius: number, height: number): THREE.Group {
  const pumpkin = new THREE.Group();
  const half = height / 2;
  /** A spot on the skin, `up` from -1 to 1. */
  const skin = (around: number, up: number, out = 0): THREE.Vector3 => {
    const wide = Math.sqrt(Math.max(0, 1 - Math.abs(up) ** 2.6)) * radius * rib(around) + out;
    const dimple = Math.max(0, Math.abs(up) - 0.72) * 0.35 * height * Math.sign(up);
    const slump = 1 - 0.07 * Math.max(0, Math.sin(around + 0.6)) * (up + 1);
    return new THREE.Vector3(Math.sin(around) * wide, (half + up * half) * slump - dimple, Math.cos(around) * wide);
  };
  const shape = new THREE.PlaneGeometry(1, 1, 80, 22);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const at = skin(points.getX(i) * Math.PI * 2, Math.sin(points.getY(i) * Math.PI));
    points.setXYZ(i, at.x, at.y, at.z);
  }
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i));
  shape.computeVertexNormals();
  pumpkin.add(new THREE.Mesh(shape, card(palette.pumpkin)));

  // The face, cut by somebody who was in a hurry. Each piece is a strip that follows the skin.
  const dark = card(palette.shade);
  dark.side = THREE.DoubleSide;
  const strip = (from: number, to: number, low: (t: number) => number, high: (t: number) => number) => {
    const steps = 24;
    const across: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const around = THREE.MathUtils.lerp(from, to, t);
      for (const up of [low(t), (low(t) + high(t)) / 2, high(t)]) across.push(...skin(around, up, 0.006).toArray());
      if (i === 0) continue;
      const at = i * 3;
      for (const row of [0, 1]) index.push(at - 3 + row, at + row, at + row + 1, at - 3 + row, at + row + 1, at - 2 + row);
    }
    const cut = new THREE.BufferGeometry();
    cut.setAttribute('position', new THREE.Float32BufferAttribute(across, 3));
    cut.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((across.length / 3) * 2).fill(0.5), 2));
    cut.setIndex(index);
    cut.computeVertexNormals();
    pumpkin.add(new THREE.Mesh(cut, dark));
  };
  const peak = (t: number) => 1 - Math.abs(t * 2 - 1);
  strip(-0.62, -0.2, () => 0.12, (t) => 0.13 + peak(t) * 0.42);
  strip(0.2, 0.6, () => 0.16, (t) => 0.17 + peak(t) * 0.36);
  const smile = (t: number) => -0.42 + (t * 2 - 1) ** 2 * 0.3;
  const tooth = (t: number, at: number) => (Math.abs(t - at) < 0.07 ? 1 : 0);
  strip(-0.78, 0.74, (t) => smile(t) - 0.17 * Math.sqrt(peak(t)) + 0.13 * tooth(t, 0.62), (t) => smile(t) + 0.08 * Math.sqrt(peak(t)) - 0.13 * tooth(t, 0.33));

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 0.12, 7), card(palette.sprout));
  stem.position.set(0.02, height - 0.02, -0.02);
  stem.rotation.set(0.12, 0.3, -0.35);
  pumpkin.add(stem);
  // Grinning towards the coop door.
  pumpkin.rotation.set(0.04, 0.75, 0.07);
  return pumpkin;
}

/** Off the truck, by the look of it. Flat in the snow, which has filled the middle. */
function buildTire(radius: number, height: number): THREE.Group {
  const tire = new THREE.Group();
  const rubber = card(palette.lanternTin);
  const thick = height / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius - thick * 0.86, thick, 12, 40), rubber);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = thick;
  ring.scale.set(1, 1, 0.94);
  tire.add(ring);
  // Tread: blocks of thick felt glued round the outside, not quite evenly.
  const rand = random(131);
  const blocks = 26;
  const tread = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, height * 0.62, 0.035), uneven(palette.lanternTin, rand), blocks);
  const block = new THREE.Object3D();
  for (let i = 0; i < blocks; i++) {
    const angle = (i / blocks) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    block.position.set(Math.sin(angle) * (radius + 0.012), thick, Math.cos(angle) * (radius + 0.012));
    block.rotation.set(0, angle, (i % 2 ? 0.3 : -0.3) + (rand() - 0.5) * 0.1);
    block.updateMatrix();
    tread.setMatrixAt(i, block.matrix);
  }
  tire.add(tread);
  const filling = new THREE.Mesh(new THREE.SphereGeometry(radius - thick * 1.1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), card(palette.farSnow));
  filling.scale.y = 0.35;
  filling.position.y = height * 0.28;
  tire.add(filling);
  tire.rotation.set(0.05, 0.4, -0.04);
  return tire;
}

/** Too long for the stove, so it was left for another day. Rolled corrugated card, with its rings drawn on the ends. */
function buildLog(long: number, radius: number): THREE.Group {
  const log = new THREE.Group();
  const rand = random(57);
  const sides = 22;
  const shape = new THREE.CylinderGeometry(radius * 0.94, radius, long, sides, 9, true);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const angle = Math.atan2(z, x);
    const lump = 1 + 0.035 * Math.sin(angle * 11) + 0.04 * Math.sin(y * 3.1 + angle * 2);
    points.setXYZ(i, x * lump, y, z * lump);
  }
  shape.computeVertexNormals();
  log.add(new THREE.Mesh(shape, card(palette.farBark)));
  for (const end of [-1, 1]) {
    for (const [size, color, out] of [[0.985, palette.balsa, 0], [0.7, palette.farBark, 0.004], [0.64, palette.balsa, 0.008], [0.36, palette.farBark, 0.012], [0.3, palette.balsa, 0.016]] as const) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius * size, radius * size, 0.01, sides), uneven(color, rand, 0.04));
      ring.position.set((1 - size) * 0.03, end * (long / 2 + out), (1 - size) * 0.02);
      log.add(ring);
    }
  }
  // Two sawn-off branches.
  for (const [at, angle] of [[0.62, 0.9], [-0.35, 2.5]]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.2, 9), card(palette.farBark));
    branch.position.set(Math.cos(angle) * radius * 1.1, at, Math.sin(angle) * radius * 1.1);
    branch.rotation.set(0.35, 0, angle - Math.PI / 2, 'ZXY');
    log.add(branch);
  }
  const lying = new THREE.Group();
  log.rotation.x = Math.PI / 2;
  log.position.y = radius;
  lying.add(log);
  return lying;
}

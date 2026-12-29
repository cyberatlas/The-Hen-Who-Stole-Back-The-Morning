import { MathUtils } from 'three/webgpu';
import { placedAt, seenFrom, type Ground, type Solid, type Spot } from '../../core/collide';
import { random } from '../craft';
import { errand, farm, type FarPlace, type Heap } from './layout';

/** The snow's height beside the coop. */
export const SNOW = -0.12;
/** Painted light hangs this far above the snow, so that what Maude digs up never sticks out through it. */
export const LIES_OVER = 0.12;
/** The top of the boards in the coop and on the step. */
const BOARDS = 0.07;

/** How high the snow lies where the wind has not piled it up. Flat beside the coop, rising to the back, with the hill at the edge. */
export function snowHeight(x: number, z: number): number {
  const { rake, hill } = farm;
  const rise = MathUtils.smoothstep(-z, rake.from, rake.to);
  const rolls = 0.16 * Math.sin(x * 0.33 + 1) * Math.sin(z * 0.27) * MathUtils.smoothstep(-z, 7, 13);
  const [hx, hz] = hill.at;
  const mound = hill.height * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * hill.spread ** 2));
  return SNOW + rise * rake.height + rolls + mound;
}

/** Every place where snow is piled up: beside the step, along the coop, at the gate and behind the truck. */
function heaps(): Heap[] {
  const rand = random(83);
  const { step, banks, truckDrift, gateDrift } = farm;
  const all = [...gateDrift];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) all.push({ at: [side * (step.width / 2 + 0.36 + rand() * 0.14), -0.35 - i * 0.6], wide: 0.58, deep: 0.7, high: 0.2 + rand() * 0.14 });
  }
  // Their fronts lie along the banks, which are what stops her.
  for (const corners of [banks.left, banks.right]) {
    corners.slice(1).forEach((to, corner) => {
      const from = corners[corner];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // At a right angle to the front, towards the coop.
      const [backX, backZ] = [(to[1] - from[1]) / long * Math.sign(to[0]), Math.abs(to[0] - from[0]) / long];
      const count = Math.round(long / 0.8);
      for (let i = 0; i < count; i++) {
        const along = (i + 0.6) / count;
        const back = 0.5 + rand() * 0.12;
        const x = MathUtils.lerp(from[0], to[0], along) - backX * back;
        all.push({ at: [x, MathUtils.lerp(from[1], to[1], along) + backZ * back], wide: 1 + rand() * 0.25, deep: 0.85 + rand() * 0.15, high: 0.36 + rand() * 0.2 });
      }
    });
  }
  const { x: [left, right], z: [, front] } = truckDrift;
  for (let i = 0; i < 7; i++) all.push({ at: [left + 0.7 + (i / 6) * (right - left - 0.9), front - 0.85 - rand() * 0.2], wide: 1.5, deep: 1.15, high: 0.6 + rand() * 0.3 });
  return all;
}

const piled = heaps();

/** How high the snow lies, drifts and all. The heaps melt into each other and into the ground. */
export function snowTop(x: number, z: number): number {
  let sum = 0;
  for (const { at, wide, deep, high } of piled) {
    const out = ((x - at[0]) / wide) ** 2 + ((z - at[1]) / deep) ** 2;
    if (out < 1) sum += (high * (1 - out) ** 2) ** 3;
  }
  const lumps = 1 + 0.12 * Math.sin(x * 4.1 + z * 1.7) * Math.sin(z * 4.7 - x * 1.3 + 2);
  return snowHeight(x, z) + Math.cbrt(sum) * lumps;
}

const spot = ([x, z]: FarPlace): Spot => ({ x, z });

/** How high Maude stands: on the step, in the snow or up on the porch. She sinks in a little. */
export function footing({ x, z }: Spot): number {
  const { step, house } = farm;
  const { porch } = house;
  const snow = snowTop(x, z) - 0.02;
  if (z > -step.depth - 0.4) return MathUtils.lerp(BOARDS, snow, MathUtils.smoothstep(-z, step.depth, step.depth + 0.4));
  const onHouse = seenFrom({ x, z }, spot(house.at), house.turn);
  if (Math.abs(onHouse.x) > house.wide / 2 || onHouse.z > porch.step.out + 0.2) return snow;
  const boards = snowHeight(...house.at) - house.sunk + porch.floor;
  // One slope over both steps, so her position glides and her legs do the climbing.
  return MathUtils.lerp(boards, snow, MathUtils.smoothstep(onHouse.z, porch.deep - 0.2, porch.step.out + 0.2));
}

/** How far from the small handprints she can't dig. The snow is trodden hard there, and they are not hers to spoil. */
const TRODDEN = 0.95;

/** Whether the snow here is loose enough to dig: anywhere but on boards, in the dark behind the logs and where somebody else has walked. */
export function isLoose({ x, z }: Spot): boolean {
  if (footing({ x, z }) >= snowTop(x, z)) return false;
  const { gloom } = errand;
  const { woodpile } = farm;
  const behind = seenFrom({ x, z }, spot(woodpile.at), woodpile.turn);
  if (Math.abs(behind.x - gloom.x) < gloom.halfWidth && Math.abs(behind.z - gloom.z) < gloom.halfDepth) return false;
  const { path } = errand.prints;
  return path.slice(1).every(([toX, toZ], i) => {
    const [fromX, fromZ] = path[i];
    const [dx, dz] = [toX - fromX, toZ - fromZ];
    const along = MathUtils.clamp(((x - fromX) * dx + (z - fromZ) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(fromX + dx * along - x, fromZ + dz * along - z) > TRODDEN;
  });
}

/** A solid bank whose front edge runs between two points, reaching `depth` back towards the coop. */
function bank(from: FarPlace, to: FarPlace, depth: number): Solid {
  const [left, right] = from[0] < to[0] ? [from, to] : [to, from];
  const turn = -Math.atan2(right[1] - left[1], right[0] - left[0]);
  const middle = { x: (left[0] + right[0]) / 2, z: (left[1] + right[1]) / 2 };
  return { kind: 'turned', ...placedAt({ x: 0, z: depth / 2 }, middle, turn), halfWidth: Math.hypot(right[0] - left[0], right[1] - left[1]) / 2, halfDepth: depth / 2, turn };
}

/** What is solid in the yard, measured from the doorway. */
export function yardSolids(): Solid[] {
  const { banks, fence, woodpile, truck, truckDrift, house } = farm;
  const { porch, wide, deep } = house;
  const back = fence.gate.from[1];
  /** Something on the house, in the house's own measurements. */
  const onHouse = (x: [number, number], z: [number, number]): Solid => ({
    kind: 'turned', ...placedAt({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 }, spot(house.at), house.turn),
    halfWidth: (x[1] - x[0]) / 2, halfDepth: (z[1] - z[0]) / 2, turn: house.turn,
  });
  const opening = porch.posts[2] - 0.05;
  return [
    ...[banks.left, banks.right].flatMap((corners) => corners.slice(1).map((corner, i) => bank(corners[i], corner, 2))),
    { kind: 'turned', ...spot(woodpile.at), halfWidth: woodpile.halfWidth, halfDepth: woodpile.halfDepth, turn: woodpile.turn },
    { kind: 'turned', ...spot(truck.at), halfWidth: truck.halfWidth, halfDepth: truck.halfDepth, turn: truck.turn },
    { kind: 'box', minX: truckDrift.x[0], maxX: truckDrift.x[1], minZ: truckDrift.z[0], maxZ: truckDrift.z[1] },
    // The fence and its gate, up to the house.
    { kind: 'box', minX: fence.runs[1][0][0] - 0.4, maxX: fence.runs[3][0][0] + 3, minZ: back - 4, maxZ: back + 0.1 },
    onHouse([-wide / 2, wide / 2], [-deep, 0.1]),
    // The porch is open only where the steps are.
    onHouse([-wide / 2 - 4, -opening], [porch.postsOut - 0.05, porch.deep]),
    onHouse([opening, wide / 2], [porch.postsOut - 0.05, porch.deep]),
    onHouse([-wide / 2 - 0.1, -wide / 2 + 0.05], [0, porch.deep]),
    onHouse([wide / 2 - 0.05, wide / 2 + 0.1], [0, porch.deep]),
  ];
}

function moved(solid: Solid, { x, z }: Spot): Solid {
  if (solid.kind !== 'box') return { ...solid, x: solid.x + x, z: solid.z + z };
  return { ...solid, minX: solid.minX + x, maxX: solid.maxX + x, minZ: solid.minZ + z, maxZ: solid.maxZ + z };
}

/** Lets her out through a doorway in the back wall of a room, onto the step and into the yard. */
export function openYard(ground: Ground, { position, width }: { position: [number, number, number]; width: number }): void {
  const { bounds, solids } = ground;
  const room = { ...bounds };
  const doorway = { x: position[0], z: position[2] };
  const [[left], [right]] = [farm.fence.runs[0][0], farm.fence.runs[3][0]];
  const FAR = 40;
  solids.push(
    // The room's walls, now that its floor is no longer the whole world.
    { kind: 'box', minX: -FAR, maxX: room.minX, minZ: room.minZ, maxZ: FAR },
    { kind: 'box', minX: room.maxX, maxX: FAR, minZ: room.minZ, maxZ: FAR },
    // The wall with the door in it, and the snow beside the step.
    { kind: 'box', minX: -FAR, maxX: doorway.x - width / 2, minZ: doorway.z - farm.step.depth, maxZ: room.minZ },
    { kind: 'box', minX: doorway.x + width / 2, maxX: FAR, minZ: doorway.z - farm.step.depth, maxZ: room.minZ },
    ...yardSolids().map((solid) => moved(solid, doorway)),
  );
  bounds.minX = Math.min(bounds.minX, doorway.x + left + 0.1);
  bounds.maxX = Math.max(bounds.maxX, doorway.x + right - 0.1);
  bounds.minZ = doorway.z + farm.house.at[1] - 1;
  ground.outdoors = ({ z }) => MathUtils.smoothstep(doorway.z - z, 0.5, farm.step.depth);
  ground.height = ({ x, z }) => footing({ x: x - doorway.x, z: z - doorway.z }) + (ground.dug?.({ x, z }) ?? 0);
}

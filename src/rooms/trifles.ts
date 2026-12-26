import { placedAt, type Ground, type Solid, type Spot } from '../core/collide';
import type { TrifleBuild } from '../core/trifle';
import type { NoiseName } from '../foley/noises';
import { layout } from './coop/layout';
import { errand, farm, type FarPlace } from './yard/layout';

/** Something to peck at for fun, and what that sounds like. */
export interface Peckable extends TrifleBuild {
  noise: NoiseName;
}

/** Everything in the coop that doesn't already answer for a better reason. */
export function coopTrifles(ground: Ground): Peckable[] {
  const { nestBoxes, seat, crate, pail, doorknob } = layout;
  const solidOf = (name: string) => ground.perches!.find((perch) => perch.name === name)!.solid;
  const boxes = Array.from({ length: nestBoxes.count }, (_, i): Solid => {
    const from = nestBoxes.position[2] + (nestBoxes.count / 2 - i - 1) * nestBoxes.width;
    const front = nestBoxes.position[0] + nestBoxes.depth;
    return { kind: 'box', minX: front - 0.1, maxX: front, minZ: from, maxZ: from + nestBoxes.width };
  });
  return [
    { name: 'potato', solid: { ...solidOf('potato'), radius: 0.3 } as Solid, gripHeight: seat.sitting, noise: 'potato' },
    { name: 'doorknob', solid: solidOf('doorknob'), gripHeight: doorknob.height * 0.7, noise: 'glass' },
    { name: 'crate', solid: solidOf('crate'), gripHeight: crate.height * 0.8, noise: 'hollow' },
    { name: 'pail', solid: solidOf('pail'), gripHeight: pail.height * 0.8, noise: 'tin' },
    // Her old one only rustles. Nobody says a word about it.
    ...boxes.map((solid, i): Peckable => ({ name: i === nestBoxes.hers ? 'oldNest' : 'nest', solid, gripHeight: 0.45, noise: 'straw' })),
  ];
}

/** The same for the yard. `oddments` are the things left lying about in it. */
export function yardTrifles(doorway: Spot, oddments: Record<'pumpkin' | 'tire' | 'log', Solid>): Peckable[] {
  const at = ([x, z]: FarPlace): Spot => ({ x: doorway.x + x, z: doorway.z + z });
  const { woodpile, truck, fence, house } = farm;
  const { washing, waterer } = errand;
  const front = placedAt({ x: 0, z: 0.05 }, at(house.at), house.turn);
  const rail = ([from, to]: [FarPlace, FarPlace]): Solid => {
    const [a, b] = [at(from), at(to)];
    return { kind: 'box', minX: Math.min(a.x, b.x) - 0.06, maxX: Math.max(a.x, b.x) + 0.06, minZ: Math.min(a.z, b.z) - 0.06, maxZ: Math.max(a.z, b.z) + 0.06 };
  };
  return [
    { name: 'pumpkin', solid: oddments.pumpkin, gripHeight: 0.3, noise: 'pumpkin' },
    { name: 'tire', solid: oddments.tire, gripHeight: 0.24, noise: 'rubber' },
    { name: 'log', solid: oddments.log, gripHeight: 0.35, noise: 'log' },
    { name: 'woodpile', solid: { kind: 'turned', ...at(woodpile.at), turn: woodpile.turn, halfWidth: woodpile.halfWidth, halfDepth: woodpile.halfDepth }, gripHeight: 0.5, noise: 'log' },
    { name: 'truck', solid: { kind: 'turned', ...at(truck.at), turn: truck.turn, halfWidth: truck.halfWidth, halfDepth: truck.halfDepth }, gripHeight: 0.6, noise: 'metal' },
    { name: 'waterer', solid: { kind: 'circle', ...at(waterer.at), radius: waterer.radius }, gripHeight: 0.35, noise: 'tin' },
    { name: 'sheet', solid: { kind: 'turned', ...at(washing.at), turn: washing.turn, halfWidth: washing.sheet.width / 2, halfDepth: 0.05 }, gripHeight: 0.6, noise: 'stiff' },
    { name: 'door', solid: { kind: 'turned', ...front, turn: house.turn, halfWidth: 0.42, halfDepth: 0.05 }, gripHeight: 0.5, noise: 'door' },
    { name: 'gate', solid: rail([fence.gate.from, fence.gate.to]), gripHeight: 0.6, noise: 'rattle' },
    ...fence.runs.map((run): Peckable => ({ name: 'fence', solid: rail(run), gripHeight: 0.4, noise: 'hollow' })),
  ];
}

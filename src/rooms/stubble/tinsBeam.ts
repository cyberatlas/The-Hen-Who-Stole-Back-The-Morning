import type { Spot } from '../../core/collide';

/** The rules of the pie tins: light goes straight until a tin turns it. Seen from above, as each tin only turns on its string. */

/** How close to a tin's middle light has to pass to catch it. */
const CATCHES = 0.17;
/** Light that meets nothing lands on the snow this far away. */
export const STRAYS = 3;
/** With a tin this nearly edge on, light goes past it. */
const EDGE = 0.12;

/** One straight piece of light. `hits` is a tin's number, 'perch', or null where it only lands on the snow. */
export interface Beam {
  from: Spot;
  to: Spot;
  hits: number | 'perch' | null;
}

const wayTo = (a: Spot, b: Spot): Spot => {
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.x - a.x) / long, z: (b.z - a.z) / long };
};

/** Which way a tin has to face to send light from one place on to another. 0 faces +z, a quarter turn +x. */
export function facing(from: Spot, tin: Spot, to: Spot): number {
  const [back, on] = [wayTo(tin, from), wayTo(tin, to)];
  return Math.atan2(back.x + on.x, back.z + on.z);
}

/** Follows the light from the end of the ice, by way of whatever tins it meets. `turns` is how each tin faces now. */
export function follow(start: Spot, tins: Spot[], turns: number[], perch: Spot): Beam[] {
  const beams: Beam[] = [{ from: start, to: tins[0], hits: 0 }];
  let way = wayTo(start, tins[0]);
  let at = 0;
  // Two tins could throw it back and forth for ever.
  while (beams.length <= tins.length + 1) {
    const from = tins[at];
    const [nx, nz] = [Math.sin(turns[at]), Math.cos(turns[at])];
    const into = way.x * nx + way.z * nz;
    if (Math.abs(into) > EDGE) way = { x: way.x - 2 * into * nx, z: way.z - 2 * into * nz };
    let next: Beam = { from, to: { x: from.x + way.x * STRAYS, z: from.z + way.z * STRAYS }, hits: null };
    let nearest = Infinity;
    [...tins, perch].forEach((goal, i) => {
      if (i === at) return;
      const [dx, dz] = [goal.x - from.x, goal.z - from.z];
      const ahead = dx * way.x + dz * way.z;
      if (ahead < 0.2 || ahead > nearest || Math.abs(dx * way.z - dz * way.x) > CATCHES) return;
      nearest = ahead;
      next = { from, to: { x: goal.x, z: goal.z }, hits: i === tins.length ? 'perch' : i };
    });
    beams.push(next);
    if (typeof next.hits !== 'number') break;
    way = wayTo(from, next.to);
    at = next.hits;
  }
  return beams;
}

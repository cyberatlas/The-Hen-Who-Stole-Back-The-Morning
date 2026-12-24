import * as THREE from 'three/webgpu';
import { palette } from '../../light/palette';
import { box, card, random, rod, uneven } from '../craft';
import type { DoorPlace } from './layout';

export interface Door {
  group: THREE.Group;
  /** Turns about the hinges. Zero is closed. */
  leaf: THREE.Group;
  /** Turns about its pin. Zero rests in the keeper, holding the door shut. */
  latch: THREE.Group;
  /** The yarn loop that hangs from the latch. Turns about its knot. */
  pull: THREE.Group;
}

const FRAME = 0.13;

/** A plank door in a cardboard frame, held by a wooden bar with a yarn pull. */
export function buildDoor({ position, width, height, latchHeight }: DoorPlace): Door {
  const rand = random(59);
  const group = new THREE.Group();
  group.position.set(...position);

  for (const end of [-1, 1]) {
    const post = box(FRAME, height + 0.08, 0.28, uneven(palette.cardboard, rand));
    post.position.set(end * (width / 2 + FRAME / 2), (height + 0.08) / 2, 0);
    group.add(post);
  }
  const lintel = box(width + FRAME * 2 + 0.16, 0.24, 0.32, uneven(palette.cardboard, rand));
  lintel.position.set(0, height + 0.18, 0);
  lintel.rotation.z = 0.012;
  const sill = box(width + 0.04, 0.05, 0.3, uneven(palette.cardboard, rand));
  // Level with the floorboards, so she can walk over it.
  sill.position.y = 0.048;
  group.add(lintel, sill);

  // The leaf hangs from its left edge.
  const leaf = new THREE.Group();
  leaf.position.x = -width / 2;
  group.add(leaf);
  const planks = 4;
  const plank = (width - 0.04) / planks;
  for (let i = 0; i < planks; i++) {
    const tall = height - 0.16 - rand() * 0.03;
    const board = box(plank - 0.018, tall, 0.07 + rand() * 0.015, uneven(palette.doorBlue, rand));
    board.position.set(0.02 + plank * (i + 0.5), 0.12 + tall / 2, 0);
    leaf.add(board);
  }

  const low = 0.42;
  const high = height - 0.34;
  for (const y of [low, high]) {
    const ledge = box(width - 0.12, 0.15, 0.045, uneven(palette.doorTrim, rand));
    ledge.position.set(width / 2, y, 0.06);
    const strap = box(0.34, 0.075, 0.02, card(palette.tin));
    strap.position.set(0.15, y, 0.095);
    leaf.add(ledge, strap);
    for (const x of [0.06, 0.25]) leaf.add(pin(x, y, 0.108, 0.018));
  }
  const rise = high - low - 0.15;
  const run = width - 0.3;
  const brace = box(Math.hypot(rise, run) - 0.06, 0.13, 0.04, uneven(palette.doorTrim, rand));
  brace.position.set(width / 2, (low + high) / 2, 0.058);
  brace.rotation.z = Math.atan2(rise, run);
  leaf.add(brace);

  // The bar turns on a pin in the door and rests in a keeper on the frame.
  const latch = new THREE.Group();
  latch.position.set(width - 0.36, latchHeight, 0.15);
  const bar = box(0.56, 0.085, 0.05, uneven(palette.paleWood, rand));
  bar.position.x = 0.2;
  latch.add(bar, pin(0, 0, 0.03, 0.03));
  const yarn = card(palette.yarn);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 20), yarn);
  loop.position.y = -0.12;
  loop.scale.y = 1.25;
  loop.castShadow = true;
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 16), yarn);
  knot.position.set(0.17, 0, 0);
  knot.rotation.y = Math.PI / 2;
  const pull = new THREE.Group();
  pull.position.set(0.17, 0, 0.035);
  pull.add(loop);
  latch.add(pull, knot);
  const mount = box(0.1, 0.14, 0.07, uneven(palette.doorTrim, rand));
  mount.position.set(width - 0.36, latchHeight, 0.09);
  leaf.add(latch, mount);

  // An open-topped hook, so lifting the bar frees it.
  const tin = card(palette.tin);
  const shelf = box(0.09, 0.035, 0.13, tin);
  shelf.position.set(width / 2 + 0.05, latchHeight - 0.062, 0.19);
  const front = box(0.09, 0.13, 0.025, tin);
  front.position.set(width / 2 + 0.05, latchHeight - 0.02, 0.245);
  group.add(shelf, front);

  return { group, leaf, latch, pull };
}

/** The round head of a paper fastener, facing the room. */
function pin(x: number, y: number, z: number, radius: number): THREE.Mesh {
  const head = rod(0.02, radius, card(palette.pin));
  head.rotation.x = Math.PI / 2;
  head.position.set(x, y, z);
  return head;
}

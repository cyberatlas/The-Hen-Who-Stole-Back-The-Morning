import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import type { Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { CHAPTERS, EACH, mornings, type MorningName, type Remembered } from '../../story/mornings';
import { box, card, random } from '../craft';
import { buildEgg, eggPath } from '../mornings/egg';
import type { EggShelfPlace } from './layout';

/** Poses between one egg and the next, for the egg to hop up into its window, and then for the light to come on. */
const EVERY = 13;
const HOPS = 4;
const CATCHES = [0, 0.7, 0.35, 1.15, 0.9, 1];

interface Window {
  name: MorningName | null;
  egg: THREE.Group | null;
  back: THREE.MeshBasicMaterial;
  haze: THREE.Sprite;
  /** Poses since its egg was put up, or null while it is empty. */
  since: number | null;
}

const DARK = new THREE.Color(0x1b2146);
const LIT = new THREE.Color(0.62, 0.115, 0.05);

/**
 * The egg shelf: a little cardboard house on the wall, with an egg-shaped window for every
 * remembered morning, a column for each chapter. The one in the gable is for an egg that nobody
 * has said anything about, and it stays dark.
 */
export class EggShelf implements Fixture {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  readonly reach = 1.15;
  readonly gripHeight: number;
  private readonly windows: Window[] = [];
  private readonly stepper = new Stepper();
  private busy = 0;
  private looked = 0;

  /** `lit` runs as each window lights up, `look` opens an egg again, and `empty` runs when there is nothing to look at. */
  constructor(private readonly place: EggShelfPlace, private readonly remembered: Remembered, private readonly does: { lit(): void; look(name: MorningName): void; empty(): void }) {
    const { position: [x, y, z], width, height, depth, gable } = place;
    this.group.position.set(x, y, z);
    this.spot = { x, z: z + depth };
    this.gripHeight = y - 0.02;
    const rand = random(271);

    const across = (width - 0.12) / CHAPTERS;
    const up = (height - 0.08) / EACH;
    const tall = Math.min(up * 0.8, across * 1.18);
    const face = new THREE.Shape([[-width / 2, 0], [width / 2, 0], [width / 2, height], [0, height + gable], [-width / 2, height]].map(([a, b]) => new THREE.Vector2(a + (rand() - 0.5) * 0.012, b + (rand() - 0.5) * 0.012)));
    const add = (name: MorningName | null, at: number, high: number, size: number) => {
      face.holes.push(new THREE.Path(eggPath(size, at + (rand() - 0.5) * 0.012, high)));
      const back = new THREE.MeshBasicMaterial({ color: DARK.clone(), fog: false });
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.02, size * 1.2), back);
      paper.position.set(at, high, depth * 0.3);
      const haze = halo(size * 2.5, 0);
      haze.position.set(at, high, depth + 0.03);
      this.group.add(paper, haze);
      let egg: THREE.Group | null = null;
      if (name) {
        egg = buildEgg(name, size * 0.66);
        egg.position.set(at, high - size * 0.42, depth * 0.72);
        egg.visible = false;
        this.group.add(egg);
      }
      this.windows.push({ name, egg, back, haze, since: null });
    };
    for (let chapter = 1; chapter <= CHAPTERS; chapter++) {
      const eggs = mornings.filter((one) => one.chapter === chapter);
      // The first of a chapter at the bottom.
      for (let row = 0; row < EACH; row++) add(eggs[row]?.name ?? null, (chapter - (CHAPTERS + 1) / 2) * across, 0.05 + (row + 0.5) * up, tall);
    }
    // In the gable, and a little bigger than the rest.
    add(null, 0, height + gable * 0.36, tall * 1.12);

    const wood = card(palette.farWood);
    const front = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: 0.03, bevelEnabled: false, curveSegments: 6 }), wood);
    // The paper grain lies on it in units, so it has to be made bigger.
    const uv = front.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.7, uv.getY(i) * 0.7);
    front.position.z = depth - 0.03;
    front.castShadow = front.receiveShadow = true;
    const behind = box(width, height, 0.02, card(palette.shade));
    behind.position.set(0, height / 2, 0.01);
    const sill = box(width + 0.16, 0.05, depth + 0.1, card(palette.balsa));
    sill.position.set(0, -0.02, (depth + 0.1) / 2);
    this.group.add(front, behind, sill);
    for (const side of [-1, 1]) {
      const wall = box(0.03, height, depth - 0.03, card(palette.cardboard));
      wall.position.set(side * (width / 2 - 0.015), height / 2, (depth - 0.03) / 2);
      const slope = Math.atan2(gable, width / 2);
      const roof = box(Math.hypot(gable, width / 2) + 0.1, 0.035, depth + 0.1, card(palette.barnRed));
      roof.position.set(side * (width / 4 + 0.02), height + gable / 2 + 0.015, (depth + 0.1) / 2);
      roof.rotation.z = -side * slope;
      const bracket = box(0.05, 0.16, 0.14, card(palette.cardboard));
      bracket.position.set(side * width * 0.36, -0.12, 0.08);
      this.group.add(wall, roof, bracket);
    }
    // Whatever stood there before this visit needs no ceremony.
    this.settle();
  }

  /** Puts up at once what is on the shelf already, as when a saved game is opened. */
  settle(): void {
    for (const name of this.remembered.shelved) {
      const window = this.windows.find((one) => one.name === name)!;
      window.since ??= 1000;
    }
    this.strike();
  }

  /** Only funny, unless she has an egg for it. */
  get trifle(): boolean {
    return this.remembered.tucked.length === 0;
  }

  /** How many windows shine. */
  get lit(): number {
    return this.windows.filter(({ since }) => since !== null && since > HOPS).length;
  }

  /** While eggs are still going up. */
  get filling(): boolean {
    return this.busy > 0;
  }

  /** The eggs are under her, so for that her beak may be full. */
  answers(holding: Thing | null): boolean {
    return !this.filling && (!this.trifle || holding === null);
  }

  peck(): boolean {
    const { shelved, tucked } = this.remembered;
    if (tucked.length) this.busy = 1;
    // Round and round, so that she can look at all of them again.
    else if (shelved.length) this.does.look(shelved[this.looked++ % shelved.length]);
    else this.does.empty();
    return false;
  }

  update(maude: Spot, seconds: number): void {
    const { position: [x], width } = this.place;
    this.spot.x = Math.min(x + width / 2, Math.max(x - width / 2, maude.x));
    if (!this.stepper.tick(seconds)) return;
    if (this.busy > 0 && --this.busy === 0) {
      const next = this.remembered.shelve();
      if (next) {
        this.windows.find(({ name }) => name === next)!.since = -1;
        this.busy = EVERY;
      }
    }
    for (const window of this.windows) {
      if (window.since === null) continue;
      window.since += 1;
      if (window.since === HOPS + 1) this.does.lit();
    }
    this.strike();
  }

  private strike(): void {
    for (const { egg, back, haze, since } of this.windows) {
      if (since === null || !egg) continue;
      egg.visible = true;
      // Up from under the sill, a little too far, and down.
      const hop = Math.min(1, since / HOPS);
      egg.scale.setScalar(0.4 + 0.6 * hop);
      egg.rotation.z = since < HOPS ? (since % 2 ? 0.25 : -0.2) : 0;
      const light = since <= HOPS ? 0 : CATCHES[Math.min(CATCHES.length - 1, since - HOPS)];
      back.color.copy(DARK).lerp(LIT, light);
      haze.material.opacity = 0.2 * light;
    }
  }
}

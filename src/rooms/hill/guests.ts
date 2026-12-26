import * as THREE from 'three/webgpu';
import type { Solid, Spot } from '../../core/collide';
import { flicker } from '../../light/flicker';
import { halo } from '../../light/glow';
import { MORNING_GOLD } from '../../light/morning';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import { softShadow } from '../yard/tracks';
import { buildFigure, type Figure } from './figures';
import { hill, rise, type GuestName, type Party, type Seat } from './layout';

/** Seconds from arriving to speaking, and from the last word to the candle going out. */
const BREATHER = 0.5;
const THEN_OUT = 0.9;
/** Seconds a fleck of gold needs to get home. */
const HOMEWARD = 2.4;
/** How far they lean in once their candle is out, in radians, and how much closer they come unless the layout says otherwise. */
const LEAN = 0.1;
const CLOSER = 0.16;

interface Guest {
  seat: Seat;
  figure: Figure;
  shadow: THREE.Mesh;
  solid: Solid & { kind: 'circle' };
  heading: number;
}

/** Some friends who come up together with one candle between them. */
class Climbers {
  readonly group = new THREE.Group();
  readonly guests: Guest[];
  readonly flame = new THREE.Vector3();
  private readonly candle = new THREE.Group();
  private readonly fire = new THREE.Group();
  private readonly glow = halo(1.1, 0.55);
  /** Seconds since they set off, or null. */
  since: number | null = null;
  spoken: 'not yet' | 'talking' | 'done' = 'not yet';
  /** Seconds since their candle went out, or null while it burns. */
  out: number | null = null;
  home = false;
  private quiet = 0;

  constructor(readonly party: Party) {
    this.guests = party.seats.map((seat) => {
      const figure = buildFigure(seat.name, seat.tall);
      const shadow = softShadow();
      shadow.scale.set(0.42 * seat.tall, 1, 0.42 * seat.tall);
      this.group.add(figure.group, shadow);
      return { seat, figure, shadow, heading: Math.atan2(-seat.x, -seat.z), solid: { kind: 'circle', x: 0, z: 999, radius: 0.3 } };
    });
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.2, 10), new THREE.MeshStandardMaterial({ color: palette.candleWax, roughness: 0.5 }));
    wax.position.y = -0.12;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8).scale(1, 1.9, 1), new THREE.MeshBasicMaterial({ color: 0xffb070, fog: false }));
    tip.position.y = 0.03;
    this.fire.add(tip, this.glow);
    this.candle.add(wax, this.fire);
    this.group.add(this.candle);
    this.reset();
  }

  reset(): void {
    this.since = this.out = null;
    this.spoken = 'not yet';
    this.home = false;
    this.quiet = 0;
    this.group.visible = false;
    for (const { solid } of this.guests) solid.z = 999;
  }

  get arrived(): boolean {
    return this.since !== null && this.since >= this.party.climb;
  }

  get burning(): boolean {
    return this.since !== null && this.out === null;
  }

  /** True on the moment something new happens to them. */
  update(held: number, talking: boolean, seconds: number): 'speaks' | 'puts it out' | 'comes home' | null {
    if (this.since === null) {
      if (held < this.party.at) return null;
      this.since = 0;
      this.group.visible = true;
    }
    this.since += seconds;
    if (this.out !== null) {
      this.out += seconds;
      if (this.home || this.out < HOMEWARD) return null;
      this.home = true;
      return 'comes home';
    }
    if (!this.arrived) return null;
    if (this.spoken === 'not yet') {
      if (this.since < this.party.climb + BREATHER) return null;
      this.spoken = 'talking';
      return 'speaks';
    }
    this.quiet = talking ? 0 : this.quiet + seconds;
    if (this.quiet < THEN_OUT) return null;
    this.spoken = 'done';
    this.out = 0;
    return 'puts it out';
  }

  place(time: number, dawn: number): void {
    if (this.since === null) return;
    const through = Math.min(1, this.since / this.party.climb);
    // They slow down as they get there.
    const left = (1 - through) ** 1.5 * hill.from;
    const leant = this.out === null ? 0 : THREE.MathUtils.smoothstep(this.out, 0.4, 1.6);
    this.guests.forEach((guest, i) => {
      const { seat, figure: { group }, shadow, solid, heading } = guest;
      const far = Math.hypot(seat.x, seat.z);
      const reach = (far + left - (this.party.closer ?? CLOSER) * leant) / far;
      const [x, z] = [seat.x * reach, seat.z * reach];
      const step = Math.floor(time * 12);
      const hop = left > 0.02 ? Math.abs(Math.sin(step * 0.95 + i * 1.7)) * 0.06 : 0;
      group.position.set(x, rise(x, z) + hop, z);
      group.rotation.set(LEAN * leant * (1 - dawn), heading, left > 0.02 ? Math.sin(step * 0.95 + i * 1.7) * 0.05 : 0, 'YXZ');
      shadow.position.set(x, rise(x, z) + 0.04, z);
      if (this.arrived) Object.assign(solid, { x, z });
    });
    const [{ figure: { group, hold: [height, out] } }] = this.guests;
    this.candle.position.set(0, height, out).applyEuler(group.rotation).add(group.position);
    // Out, it stands in the snow where they put it.
    if (this.out !== null) this.candle.position.y = Math.max(rise(group.position.x, group.position.z) + 0.2, this.candle.position.y - this.out * 1.6);
    this.fire.visible = this.out === null;
    this.fire.scale.setScalar(flicker(time * 1.4 + this.party.at));
    if (this.out === null) this.flame.copy(this.candle.position);
  }
}

/** A fleck of the morning on its way home. */
export class Fleck {
  readonly group = new THREE.Group();
  private readonly speck = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: MORNING_GOLD, fog: false }));
  private readonly glow = halo(0.5, 0.8);

  constructor() {
    this.glow.material.color.set(MORNING_GOLD);
    this.group.add(this.speck, this.glow);
    this.group.visible = false;
  }

  /** `through` from 0 to 1. Anything else hides it. */
  fly(from: THREE.Vector3, through: number): void {
    this.group.visible = through > 0 && through < 1;
    if (!this.group.visible) return;
    const t = through * through * (3 - 2 * through);
    this.group.position.lerpVectors(from, new THREE.Vector3(from.x * 0.1, 0.3, from.z * 0.1 + 0.2), t);
    this.group.position.y += Math.sin(through * Math.PI) * 0.45;
    this.speck.rotation.set(through * 9, through * 7, 0);
  }
}

export interface Arrival {
  what: 'speaks' | 'puts it out' | 'comes home';
  /** Which party. */
  index: number;
}

/** Everyone who comes up the hill. */
export class Guests {
  readonly group = new THREE.Group();
  /** The newest candle's light. There is never more than one burning, so one lamp does for all. */
  readonly light = new THREE.PointLight(palette.amber, 0, 5, 1.5);
  readonly solids: Solid[];
  private readonly parties = hill.parties.map((party) => new Climbers(party));
  private readonly flecks = hill.parties.map(() => new Fleck());
  private readonly stepper = new Stepper();
  private time = 0;

  constructor() {
    this.solids = this.parties.flatMap(({ guests }) => guests.map(({ solid }) => solid));
    this.group.add(...this.parties.map(({ group }) => group), ...this.flecks.map(({ group }) => group), this.light);
    this.strike(null, new THREE.Vector3());
  }

  reset(): void {
    for (const party of this.parties) party.reset();
    for (const fleck of this.flecks) fleck.group.visible = false;
    this.light.intensity = 0;
  }

  /** Candles put out so far, the last one a little at a time. */
  get dark(): number {
    return this.parties.reduce((sum, { out }) => sum + (out === null ? 0 : Math.min(1, out / 1.2)), 0);
  }

  get here(): number {
    return this.parties.filter(({ since }) => since !== null).length;
  }

  /** The one who is still climbing or has just come, for Maude to look at. */
  get newest(): Spot | null {
    const party = this.parties.find(({ since, out }) => since !== null && since > 1.2 && (out === null || out < 1));
    if (!party) return null;
    const { x, z } = party.guests[0].figure.group.position;
    return { x, z };
  }

  /** Seconds since Tallow put out the last candle, or null. */
  get last(): number | null {
    return this.parties[this.parties.length - 1].out;
  }

  /** Just above somebody's head. */
  speech(name: GuestName): THREE.Vector3 {
    const guest = this.find(name);
    return guest.figure.group.position.clone().setY(guest.figure.group.position.y + guest.seat.tall * 0.95 + 0.1);
  }

  /** `watching` is what they all look at. `dawn` from 0 to 1. */
  update(held: number, speaker: GuestName | null, watching: THREE.Vector3, dawn: number, seconds: number): Arrival | null {
    this.time += seconds;
    let news: Arrival | null = null;
    this.parties.forEach((party, index) => {
      const what = party.update(held, speaker !== null, seconds);
      if (what) news = { what, index };
      party.place(this.time, dawn);
      this.flecks[index].fly(party.flame, party.out === null ? 0 : party.out / HOMEWARD);
    });
    const lit = this.parties.find(({ burning }) => burning);
    if (lit) this.light.position.copy(lit.flame).add(new THREE.Vector3(0, 0.12, 0));
    const wanted = lit ? 2.4 * flicker(this.time * 1.3) : 0;
    this.light.intensity = lit ? wanted : Math.max(0, this.light.intensity - seconds * 6);
    if (this.stepper.tick(seconds)) this.strike(speaker, watching);
    return news;
  }

  private find(name: GuestName): Guest {
    return this.parties.flatMap(({ guests }) => guests).find(({ seat }) => seat.name === name)!;
  }

  private strike(speaker: GuestName | null, watching: THREE.Vector3): void {
    this.parties.forEach((party, index) => party.guests.forEach(({ seat, figure, heading }, i) => {
      if (party.since === null && this.stepper.pose > 0) return;
      const { x, y, z } = figure.group.position;
      const pose = this.stepper.pose + index * 31 + i * 13;
      const wanted = turnBetween(heading, Math.atan2(watching.x - x, watching.z - z));
      // Now and then somebody glances at a neighbour.
      const glance = pose % 97 < 14 && watching.y < 1.2 ? 0.5 : 0;
      const up = Math.atan2(watching.y - y - seat.tall * 0.8, Math.hypot(watching.x - x, watching.z - z));
      figure.strike({
        pose, walking: !party.arrived, talking: speaker === seat.name,
        look: THREE.MathUtils.clamp(wanted, -1, 1) + glance, up: THREE.MathUtils.clamp(up, 0, 0.7),
      });
    }));
  }
}

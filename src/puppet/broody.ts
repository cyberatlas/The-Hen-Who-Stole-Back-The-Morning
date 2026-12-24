import { MathUtils } from 'three/webgpu';
import type { Spot } from '../core/collide';
import { gettingUp, type RiseBeat } from '../story/gettingUp';
import { Performance, type Moment } from '../story/performance';
import { seeded } from './craft';
import type { Pose } from './poses';
import { POSES_PER_SECOND } from './stepper';
import { turnBetween } from './walk';

/** Something round to sit on. */
export interface Seat {
  spot: Spot;
  heading: number;
  /** Where her feet are, above the floor: tucked in as she sits, and standing on top. */
  sitting: number;
  standing: number;
  /** How far ahead she lands when she jumps down. */
  leap: number;
}

/** Someone worth looking up at. Loud ones blow her feathers back. */
export interface Attraction {
  spot: Spot;
  loud: boolean;
}

/** Seconds a player has to insist before she gets up without waiting for the end. */
const PATIENCE = 1.2;
/** Seconds one push or peck keeps her shuffling on her seat. */
const FIDGET = 0.35;
/** How far she can turn her head, in radians. Hens can look behind them. */
const FURTHEST = 2.3;
/** How high the jump carries her above a straight line down. */
const ARC = 0.26;

/** One held position. Pitches tip forward; zero is how she stands. */
export interface Posture {
  /** 0 standing, 1 legs folded away under her. */
  fold: number;
  body: number;
  roll: number;
  neck: number;
  head: number;
  /** Which way her head is turned, and how far it is tipped to one side. */
  look: number;
  tilt: number;
  wings: number;
  /** How far the wing tips are thrown up behind her, so the feathers face the player. */
  raise: number;
  tail: number;
  shut: boolean;
}

const standing: Posture = { fold: 0, body: 0, roll: 0, neck: 0, head: 0, look: 0, tilt: 0, wings: 0, raise: 0, tail: 0, shut: false };
/** Wings a little out, to keep the potato warm. */
const sitting: Posture = { ...standing, fold: 1, body: -0.03, neck: -0.02, wings: 0.14 };
const dozing: Posture = { ...sitting, neck: 0.3, head: 0.3, shut: true };
/** For sitting on anything else. */
export const seated = { sitting, dozing };
const crouched: Posture = { ...sitting, body: 0.16, neck: 0.2, head: -0.2, wings: 0.3, tail: 0.15 };
const landed: Posture = { ...standing, fold: 0.6, body: 0.16, neck: 0.1, head: -0.1, wings: 0.5 };

function between(from: Posture, to: Posture, amount: number): Posture {
  const t = MathUtils.smoothstep(amount, 0, 1);
  const frame = { ...to };
  for (const key of Object.keys(to) as (keyof Posture)[]) {
    if (key !== 'shut') frame[key] = MathUtils.lerp(from[key], to[key], t);
  }
  return frame;
}

/** Maude on her potato: dozing, listening, being stubborn about it, and at last getting up. */
export class Broody {
  private readonly scene: Performance<RiseBeat>;
  private watching: Attraction | null = null;
  /** Who she looked at last, for the long stare once they have finished. */
  private seen: Spot | undefined;
  /** The show has begun, so there is something to be impatient about. */
  private woken = false;
  private insisted = 0;
  private fidget = 0;
  private held: number | null = null;
  /** True once she has got up and has finished with it. */
  over = false;

  constructor(private readonly seat: Seat, leapt: () => void) {
    this.scene = new Performance(gettingUp, ({ id }) => {
      if (id === 'leap') leapt();
    });
  }

  /** Someone has something to say, or, with null, has stopped. */
  watch(who: Attraction | null): void {
    this.watching = who;
    this.seen = who?.spot ?? this.seen;
    this.woken ||= who !== null;
  }

  /** Time to go. Does nothing if she is already on her way. */
  rise(): void {
    if (!this.over) this.scene.start(() => (this.over = true));
  }

  /** `wanted` is true while the player pushes or pecks. */
  update(wanted: boolean, seconds: number): void {
    if (this.held !== null || this.over) return;
    this.fidget = wanted ? FIDGET : Math.max(0, this.fidget - seconds);
    this.insisted = wanted && this.woken ? this.insisted + seconds : 0;
    const beat = this.scene.now()?.beat.id;
    if (beat ? wanted && ['stare', 'dark', 'potato'].includes(beat) : this.insisted >= PATIENCE) {
      this.rise();
      this.scene.skipTo('gather');
    }
    // Walking off is the best way to end it.
    if (wanted && this.free) this.over = true;
    this.scene.advance(seconds);
  }

  /** Freezes her at a time after she starts getting up, for screenshots. Below zero she is still sitting. */
  hold(seconds: number): void {
    this.held = seconds;
  }

  /** True once her feet are on the floor and the player may walk. */
  get free(): boolean {
    const beat = this.moment()?.beat.id;
    return this.over || beat === 'shake' || beat === 'lookBack';
  }

  get beat(): RiseBeat | 'sitting' | null {
    return this.over ? null : (this.moment()?.beat.id ?? 'sitting');
  }

  /** Where she is, seen from above. It glides, whatever her body does. */
  get spot(): Spot {
    const { spot, heading, leap } = this.seat;
    const gone = leap * this.leapt;
    return { x: spot.x + Math.sin(heading) * gone, z: spot.z + Math.cos(heading) * gone };
  }

  get heading(): number {
    return this.seat.heading;
  }

  /** How much of the jump is behind her, from 0 to 1. */
  private get leapt(): number {
    if (this.free) return 1;
    const moment = this.moment();
    return moment?.beat.id === 'leap' ? moment.into / moment.beat.seconds : 0;
  }

  private moment(): Moment<RiseBeat> | null {
    if (this.held === null) return this.scene.now();
    return this.held < 0 ? null : this.scene.at(this.held);
  }

  pose(stepped: number): Pose {
    const poseNumber = this.held === null || this.held < 0 ? stepped : Math.floor(this.held * POSES_PER_SECOND);
    const { fold, body, roll, neck, head, look, tilt, wings, raise, tail, shut } = this.frame(poseNumber);
    const rand = seeded(poseNumber * 7919 + 211);
    for (let i = 0; i < 3; i++) rand();
    const touch = (size: number) => (rand() - 0.5) * 2 * size;
    const turned = MathUtils.clamp(look, -FURTHEST, FURTHEST);
    return {
      spread: 0,
      fold,
      lift: touch(0.003),
      hop: this.height(fold),
      eyesShut: shut,
      turns: {
        body: [body + touch(0.006), 0, roll + touch(0.006)],
        neck: [neck + touch(0.01), turned * 0.45, 0],
        head: [head + touch(0.01), turned * 0.55, tilt + touch(0.01)],
        comb: [0, 0, -roll * 1.5 + touch(0.03)],
        wattleRight: [touch(0.04), 0, -roll], wattleLeft: [touch(0.04), 0, -roll],
        wingRight: [raise + touch(0.01), -wings * 0.3, wings], wingLeft: [raise + touch(0.01), wings * 0.3, -wings],
        tail: [tail + touch(0.015), roll, 0],
      },
    };
  }

  /** How far her feet are above the floor. */
  private height(fold: number): number {
    const { leapt, seat } = this;
    if (leapt === 0) return MathUtils.lerp(seat.standing, seat.sitting, fold);
    return seat.standing * (1 - leapt) + ARC * 4 * leapt * (1 - leapt);
  }

  private frame(poseNumber: number): Posture {
    const moment = this.moment();
    const blink = poseNumber % 41 < 2;
    if (!moment) return this.free ? standing : this.onSeat(poseNumber, blink);
    const { beat, into } = moment;
    const flip = poseNumber % 2 ? 1 : -1;
    switch (beat.id) {
      case 'stare':
        // One slow blink says enough.
        return { ...sitting, look: this.turnTo(this.seen), shut: into > 0.35 && into < 0.52 };
      case 'dark':
        return { ...sitting, neck: -0.16, look: into < 0.12 ? 0 : -0.5, tilt: into > 0.35 ? 0.22 : 0 };
      case 'potato':
        // It is right under her, so she looks past her own chest.
        return { ...sitting, neck: 0.5, head: 0.75, look: 0.5, tilt: into > 0.3 ? -0.3 : 0.1, shut: into > 0.45 && into < 0.55 };
      case 'gather':
        return { ...between(sitting, crouched, into / 0.2), roll: into > 0.15 ? flip * 0.1 : 0 };
      case 'stand':
        return { ...between(crouched, { ...standing, neck: -0.14, wings: 0.1 }, into / 0.35), roll: into < 0.35 ? flip * 0.05 : 0 };
      case 'leap': {
        if (into < 0.09) return { ...standing, fold: 0.35, body: 0.2, neck: 0.1, head: -0.1, wings: 0.3 };
        return { ...standing, fold: 0.3, body: -0.08, neck: 0.16, head: -0.12, wings: flip > 0 ? 0.7 : 0.4, raise: flip > 0 ? 1.0 : 0.1, tail: -0.15 };
      }
      case 'shake': {
        if (into < 0.17) return landed;
        const loose = 1 - MathUtils.smoothstep(into, 0.5, 0.75);
        return { ...standing, roll: flip * 0.16 * loose, wings: 0.38 * loose, raise: 0.25 * loose, tilt: -flip * 0.2 * loose, shut: loose > 0.4 };
      }
      case 'lookBack':
        // Over her shoulder, to see that it is still there.
        return into < 0.9 ? { ...standing, neck: 0.02, head: 0.1, look: -FURTHEST, shut: blink } : standing;
    }
  }

  private onSeat(poseNumber: number, blink: boolean): Posture {
    const breath = Math.sin((poseNumber / 24) * Math.PI * 2) * 0.014;
    // Pushed about, she only settles herself deeper.
    if (this.fidget > 0) return { ...sitting, roll: Math.floor(poseNumber / 2) % 2 ? 0.09 : -0.09, wings: 0.32, neck: -0.12, shut: false };
    if (!this.woken) return { ...dozing, body: dozing.body + breath };
    const look = this.turnTo(this.watching?.spot);
    if (this.watching?.loud) {
      return { ...sitting, body: -0.12, neck: -0.24, head: 0.1, look, wings: poseNumber % 2 ? 0.34 : 0.22, tail: 0.2, shut: true };
    }
    return { ...sitting, body: sitting.body + breath, look, shut: blink };
  }

  private turnTo(spot: Spot | undefined): number {
    if (!spot) return 0;
    const from = this.seat.spot;
    return turnBetween(this.seat.heading, Math.atan2(spot.x - from.x, spot.z - from.z));
  }
}

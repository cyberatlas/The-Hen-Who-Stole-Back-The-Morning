import type { Spot } from '../../core/collide';
import type { Random } from '../../core/random';

/** How keen the Owl is. All that there is to tune, so that moods can be compared on the iPad. */
export interface Mood {
  name: string;
  /** Seconds of moving light in the open before it sets off. */
  summon: number;
  /** Units a second. Maude walks 1.9. */
  speed: number;
  /** Seconds a light may still move with the Owl right above it. */
  grace: number;
  /** Every so many visits, once she has passed the first bundle, it comes back for a second look. 0 is never. */
  secondLook: number;
}

export const moods: Mood[] = [
  { name: 'peckish', summon: 3.8, speed: 5.6, grace: 0.22, secondLook: 3 },
  { name: 'hungry', summon: 2.8, speed: 7, grace: 0.15, secondLook: 2 },
  { name: 'patient', summon: 4.8, speed: 4.6, grace: 0.35, secondLook: 0 },
];

/** Where it first shows, and how close it has to be to strike. */
const FAR = 15;
const STRIKE = 2.3;
/** Flying off, it still notices a light this close behind it. Any further and she may walk. */
const LOOKS_BACK = 6;
/** Its shadow leaves for good here. */
const GONE = 16;
/** Seconds to drop on her, and to rest after a visit. */
export const DIVE = 0.55;
const REST = 1.2;
/** How sharply it turns, in radians a second, and how much sharper each second, so it can never circle a light for ever. */
const TURN = 2.2;
const SHARPER = 1.6;

export interface Light {
  spot: Spot;
  /** It is being carried along. */
  moving: boolean;
  /** Behind a bundle, where nothing shows. */
  hidden: boolean;
  /** It hangs from a beak out in the open. The Owl takes it then, moving or not. */
  exposed?: boolean;
}

export type OwlState = 'away' | 'coming' | 'leaving' | 'diving';
export type OwlEvent = 'sets off' | 'passes' | 'looks again' | 'caught';

/**
 * The Owl's one rule: it comes for light that moves. It flies at the last place where it saw
 * the light move. If the light keeps still, it goes straight on over it. If the light moves
 * right under it, it drops.
 */
export class Owl {
  state: OwlState = 'away';
  /** Where its shadow is on the snow. */
  at: Spot = { x: 0, z: -FAR };
  heading = 0;
  visits = 0;
  private target: Spot = { x: 0, z: 0 };
  /** 1 brings it. */
  private interest = 0;
  private rest = 0;
  private noticed = 0;
  private since = 0;
  private closest = Infinity;
  private looksAgain = false;

  constructor(public mood: Mood, private readonly rand: Random) {}

  /** While true, moving light is in danger. The music and the moon say so. */
  get near(): boolean {
    return this.state === 'coming' || this.state === 'diving' || (this.state === 'leaving' && (this.looksAgain || this.away < LOOKS_BACK));
  }

  /** Seconds since it last changed its mind. */
  get into(): number {
    return this.since;
  }

  /** How far its shadow is from where the light was last seen. */
  private get away(): number {
    return Math.hypot(this.at.x - this.target.x, this.at.z - this.target.z);
  }

  reset(): void {
    this.turnTo('away');
    this.interest = 0;
    this.noticed = 0;
    this.rest = REST;
    this.looksAgain = false;
  }

  /** `deep` is true once she has passed the first bundle. */
  update(light: Light, deep: boolean, seconds: number): OwlEvent | null {
    this.since += seconds;
    const seen = light.moving && !light.hidden;
    // It drains slowly, so stuttering along buys nothing.
    this.noticed = seen ? this.noticed + seconds : Math.max(0, this.noticed - seconds * 0.5);
    if (seen) this.target = { ...light.spot };

    if (this.state === 'away') return this.wait(seen, light.spot, deep, seconds);
    if (this.state === 'diving') {
      if (this.since < DIVE) return null;
      this.reset();
      return 'caught';
    }

    if (this.state === 'coming') this.steer(seconds);
    this.at = {
      x: this.at.x + Math.sin(this.heading) * this.mood.speed * seconds,
      z: this.at.z + Math.cos(this.heading) * this.mood.speed * seconds,
    };

    const toLight = Math.hypot(this.at.x - light.spot.x, this.at.z - light.spot.z);
    if (toLight < STRIKE && (light.exposed || (seen && this.noticed > this.mood.grace))) {
      this.turnTo('diving');
      this.target = { ...light.spot };
      return null;
    }

    if (this.state === 'coming') {
      const { away } = this;
      this.closest = Math.min(this.closest, away);
      // Over it, or past the closest it will get.
      if (away < 0.4 || (this.closest < 3 && away > this.closest + 0.2)) {
        this.turnTo('leaving');
        return this.looksAgain ? null : 'passes';
      }
      return null;
    }

    if (seen && toLight < LOOKS_BACK && this.noticed > this.mood.grace) {
      this.turnTo('coming');
      return null;
    }
    if (this.looksAgain && this.away > LOOKS_BACK + 1) {
      this.looksAgain = false;
      this.turnTo('coming');
      return 'looks again';
    }
    if (this.away > GONE) {
      this.reset();
    }
    return null;
  }

  private wait(seen: boolean, spot: Spot, deep: boolean, seconds: number): OwlEvent | null {
    this.rest = Math.max(0, this.rest - seconds);
    this.interest = Math.max(0, this.interest + (seen ? seconds : -seconds / 2) / this.mood.summon);
    if (this.interest < 1 || this.rest > 0) return null;
    // From ahead, a little to one side, so she sees it coming.
    const side = (this.rand() - 0.5) * 0.7;
    this.at = { x: spot.x + Math.sin(side) * FAR, z: spot.z - Math.cos(side) * FAR };
    this.target = { ...spot };
    this.heading = Math.atan2(spot.x - this.at.x, spot.z - this.at.z);
    this.visits += 1;
    this.looksAgain = deep && this.mood.secondLook > 0 && this.visits % this.mood.secondLook === 0;
    this.interest = 0;
    this.turnTo('coming');
    return 'sets off';
  }

  private steer(seconds: number): void {
    const wanted = Math.atan2(this.target.x - this.at.x, this.target.z - this.at.z);
    const off = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
    const most = (TURN + SHARPER * this.since) * seconds;
    this.heading += Math.max(-most, Math.min(most, off));
  }

  private turnTo(state: OwlState): void {
    this.state = state;
    this.since = 0;
    this.closest = Infinity;
  }
}

import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import type { Spot } from '../../core/collide';
import type { Sound } from '../../core/sound';
import { buildAuntie, poseAuntie, SHAKE_POSES, type Auntie } from '../../puppet/aunties';
import { auntieVoice } from '../../puppet/auntieVoice';
import { Stepper } from '../../puppet/stepper';
import { turnBetween } from '../../puppet/walk';
import type { AuntieCard, AuntieName } from '../../story/auntieLines';
import { Gossip, type News } from '../../story/gossip';
import { POLE_RADIUS } from './furniture';
import type { AuntiePlace, Roosts } from './layout';
import { TallTale } from './tallTale';

interface Sitter {
  place: AuntiePlace;
  auntie: Auntie;
  /** Where her card hangs. */
  speech: THREE.Vector3;
  /** Where her head is turned, in steps. */
  look: number;
}

/** The furthest any of them can turn her head. */
const NECK_TURN = 1.35;
/** Anywhere but at Maude, when she sits in her old nest box. */
const AWAY = [0.5, 0.9, 1.1];
/** Poses between one of them feeling the shake and the next along. */
const DOMINO = 2;

/** Dot, Fern and Pearl on the top roost. Maude talks to them by pecking the roost they sit on. */
export class Aunties implements Fixture {
  readonly group = new THREE.Group();
  readonly spot: Spot;
  readonly reach = 1.15;
  readonly gripHeight: number;
  private readonly sitters: Sitter[];
  private readonly gossip: Gossip;
  private readonly tale: TallTale;
  private readonly stepper = new Stepper();
  private shakenAt = -1000;
  private maude: Spot = { x: 0, z: 0 };
  private news: News = {
    holding: null, clonk: false, doorOpen: false, on: null, sitting: false, outside: false, warmth: 1, lampLit: false, busy: false, rescued: false,
  };

  /** `stage` is where Reginald stands. */
  constructor(places: AuntiePlace[], private readonly roosts: Roosts, private readonly stage: Spot, sound: Sound) {
    const low = roosts.poles[0];
    const top = roosts.poles[roosts.poles.length - 1];
    this.gripHeight = low.height;
    this.spot = { x: roosts.position[0], z: roosts.position[2] + low.out + 0.06 };
    this.sitters = places.map((place) => {
      const auntie = buildAuntie(place.name, place.size, POLE_RADIUS);
      auntie.root.position.set(roosts.position[0] + place.along, top.height + 0.08 + POLE_RADIUS, roosts.position[2] + top.out + 0.06);
      auntie.puppet.root.rotation.y = place.turn;
      this.group.add(auntie.root);
      const speech = auntie.root.position.clone().add(new THREE.Vector3(0.1, place.size * 0.72 + 0.12, 0));
      return { place, auntie, speech, look: 0 };
    });
    for (const name of ['dot', 'fern', 'pearl', 'flutter'] as const) sound.prepare(`auntie-${name}`, auntieVoice(name));
    this.gossip = new Gossip(({ by }) => sound.play(`auntie-${by}`, auntieVoice(by)));
    this.flutter = () => sound.play('auntie-flutter', auntieVoice('flutter'));
    this.tale = new TallTale(roosts);
    this.group.add(this.tale.group);
    this.strike();
  }

  private readonly flutter: () => void;

  /** Maude is on her feet: they tell her what is the matter. */
  greet(): void {
    this.gossip.greet();
  }

  get greeted(): boolean {
    return this.gossip.greeted;
  }

  get remarked(): string[] {
    return this.gossip.remarked;
  }

  /** They met her on an earlier visit. */
  resume(remarked: string[]): void {
    this.gossip.resume(remarked);
  }

  /** The tale was told on an earlier visit. */
  resumeTale(): void {
    this.gossip.resumeTale();
  }

  get words(): AuntieCard | null {
    return this.gossip.words;
  }

  /** Whose words those are. */
  get speaker(): AuntieName | null {
    return this.words?.by ?? null;
  }

  /** True while Maude sits in her old nest box, when even the band stops. */
  get hushed(): boolean {
    return this.gossip.hushed;
  }

  /** True while they talk to her, and not just about her. */
  get addressing(): boolean {
    return this.gossip.addressing;
  }

  /** True while they tell her own adventure back to her, and once they have. */
  get telling(): boolean {
    return this.gossip.telling;
  }

  get told(): boolean {
    return this.gossip.told;
  }

  /** True while one of them calls after her through the open door. */
  get calling(): boolean {
    return this.gossip.calling;
  }

  get speech(): THREE.Vector3 {
    return (this.sitters.find(({ place }) => place.name === this.speaker) ?? this.sitters[0]).speech;
  }

  get pose(): number {
    return this.stepper.pose;
  }

  /** The middle of the roost, for the camera. */
  get middle(): Spot {
    const [x, , z] = this.roosts.position;
    return { x, z: z + this.roosts.poles[this.roosts.poles.length - 1].out };
  }

  answers(holding: Thing | null): boolean {
    return this.gossip.answers({ ...this.news, holding: holding?.name ?? null });
  }

  peck(holding: Thing | null): boolean {
    this.shakenAt = this.stepper.pose;
    if (!this.gossip.talking) this.flutter();
    this.gossip.poke({ ...this.news, holding: holding?.name ?? null });
    return false;
  }

  update(maude: Spot, news: News, seconds: number): void {
    this.maude = maude;
    this.news = news;
    // She pecks at whichever part of the roost is in front of her.
    const [x] = this.roosts.position;
    const half = this.roosts.width / 2 - 0.1;
    this.spot.x = Math.min(x + half, Math.max(x - half, maude.x));
    this.gossip.update(news, seconds);
    this.tale.update(this.telling, this.words?.shows ?? null, seconds);
    if (this.stepper.tick(seconds)) this.strike();
  }

  private strike(): void {
    const { pose } = this.stepper;
    const { words, speaker } = this;
    for (const [i, sitter] of this.sitters.entries()) {
      const { auntie, place } = sitter;
      const { name } = place;
      const talking = speaker === name;
      const from = auntie.root.position;
      const towards = ({ x, z }: Spot) => {
        const turn = turnBetween(place.turn, Math.atan2(x - from.x, z - from.z));
        return Math.max(-NECK_TURN, Math.min(NECK_TURN, turn));
      };
      const other = this.sitters.find((one) => one.place.name === speaker);
      // Whoever talks looks at Maude, and the others look at whoever talks. Fern keeps an eye on the dark.
      const wanted = this.news.busy ? towards(this.stage)
        : this.hushed ? AWAY[i]
        : words?.stare || talking || !other ? (words || pose % 180 < 110 ? towards(this.maude) : idly(pose, i))
          : towards(other.auntie.root.position);
      // Snapping round takes a pose or two.
      sitter.look += Math.max(-0.55, Math.min(0.55, wanted - sitter.look));
      const near = Math.hypot(this.maude.x - from.x, this.maude.z - from.z);
      const down = this.hushed ? 0.12 : wanted === towards(this.maude) ? Math.min(0.22, 0.45 / Math.max(1, near - 0.6)) : 0;
      const shaken = pose - this.shakenAt - i * DOMINO;
      poseAuntie(auntie, name, pose, {
        look: sitter.look,
        tip: down,
        tilt: words?.stare ? [0.3, -0.25, 0.35][i] : 0,
        talking,
        shaken: shaken < SHAKE_POSES ? shaken : null,
        braced: this.news.busy && this.news.loud === true,
      });
    }
  }
}

/** A slow look about, at a time of her own. */
function idly(pose: number, which: number): number {
  return [0, 0.7, -0.5, 0.3][Math.floor((pose + which * 23) / 40) % 4];
}

import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import type { Spot } from '../../core/collide';
import type { Sound } from '../../core/sound';
import { palette } from '../../light/palette';
import { buildReginald, ROOSTER_HEIGHT, type Rooster } from '../../puppet/reginald';
import { reginaldPose, setPose } from '../../puppet/reginaldPoses';
import { POSES_PER_SECOND, Stepper } from '../../puppet/stepper';
import { voice, type ReginaldSound } from '../../puppet/reginaldVoice';
import { failedCrow, type CrowBeat } from '../../story/failedCrow';
import { Performance, type CardText } from '../../story/performance';
import { reginaldLines } from '../../story/reginaldLines';
import { Talk } from '../../story/talk';
import { card, random, rod, uneven } from '../craft';
import type { RoosterPlace } from './layout';

const sounds: Partial<Record<CrowBeat, ReginaldSound>> = { crow: 'crow', crowLouder: 'crowLouder', mutter: 'mutter' };

/** Reginald on his cotton reel, and the morning he fails to make. */
export class Reginald implements Fixture {
  readonly group = new THREE.Group();
  /** Nobody needs to talk to him. That doesn't stop him. */
  readonly trifle = true;
  readonly spot: Spot;
  readonly gripHeight: number;
  readonly reach: number;
  /** True once the porch lamp burns, for which he takes the credit. */
  lampLit = false;
  private readonly talk = new Talk(() => this.sound.play(...this.sing('cluck')));
  private asked = 0;
  private boasted = false;
  private readonly rooster: Rooster;
  private readonly scene: Performance<CrowBeat>;
  private readonly speechPoint = new THREE.Vector3();
  private readonly stepper = new Stepper();
  private failed = false;
  private held: number | null = null;
  /** Crows that could be heard, for tests. */
  heard = 0;

  constructor(place: RoosterPlace, private readonly sound: Sound) {
    this.group.position.set(...place.position);
    this.spot = { x: place.position[0], z: place.position[2] };
    this.gripHeight = place.reel.height;
    this.reach = place.reel.radius + 0.75;
    this.group.add(cottonReel(place.reel));
    this.rooster = buildReginald();
    this.rooster.root.scale.setScalar(place.height / ROOSTER_HEIGHT);
    this.rooster.root.position.y = place.reel.height;
    this.rooster.root.rotation.y = place.turn;
    this.group.add(this.rooster.root);
    this.speechPoint.set(...place.position);
    this.speechPoint.y += place.reel.height + place.height + 0.6;
    this.scene = new Performance(failedCrow, ({ id }) => {
      const name = sounds[id];
      if (name && sound.play(...this.sing(name))) this.heard += 1;
    });
    for (const name of ['crow', 'crowLouder', 'mutter', 'cluck'] as const) sound.prepare(...this.sing(name));
    this.show();
  }

  /**
   * Crow at the dark, twice. Returns false if he is already at it. `done` runs
   * after his last line, which is the moment for Maude to get off her potato.
   */
  crow(done?: () => void): boolean {
    this.talk.hush();
    this.again = false;
    this.held = null;
    return this.scene.start(() => {
      this.failed = true;
      done?.();
    });
  }

  answers(holding: Thing | null): boolean {
    return holding === null && !this.performing && !this.talk.talking;
  }

  /** She pecks at his stage. He has a few things to say about himself, and then he does it again. */
  peck(): boolean {
    if (this.lampLit && !this.boasted) {
      this.boasted = true;
      this.talk.say(reginaldLines.lampLit);
      return false;
    }
    const { chats, encore } = reginaldLines;
    const turn = this.asked % (chats.length + 1);
    this.asked += 1;
    this.talk.say(turn < chats.length ? chats[turn] : encore);
    this.again = turn === chats.length;
    return false;
  }

  private again = false;

  /** True while he says something on his own account. */
  get talking(): boolean {
    return this.talk.talking;
  }

  /** Makes one sound in reply to a tap, without the scene. */
  answer(name: ReginaldSound): void {
    this.sound.answer(...this.sing(name)).catch(() => {});
  }

  private sing(name: ReginaldSound): Parameters<Sound['play']> {
    return [name, (rate) => voice(name, rate)];
  }

  /** Freezes the scene at a time, so a screenshot can be taken of it. */
  hold(seconds: number): void {
    this.held = seconds;
    this.show();
  }

  update(seconds: number): void {
    if (this.held !== null) return;
    this.talk.update(seconds);
    if (this.again && !this.talk.talking) this.crow();
    this.scene.advance(seconds);
    if (this.stepper.tick(seconds)) this.show();
  }

  get beat(): CrowBeat | null {
    return this.moment()?.beat.id ?? null;
  }

  /** True from winding up to his last word. */
  get performing(): boolean {
    return this.moment() !== null;
  }

  get words(): CardText | null {
    return this.moment()?.beat.card ?? this.talk.words;
  }

  /** The number of the pose on show. */
  get pose(): number {
    return this.held === null ? this.stepper.pose : Math.floor(this.held * POSES_PER_SECOND);
  }

  /** Where his card hangs, in the room. It stays put while he moves. */
  get speech(): THREE.Vector3 {
    return this.speechPoint;
  }

  isUnder(ray: THREE.Raycaster): boolean {
    return ray.intersectObject(this.group, true).length > 0;
  }

  private moment() {
    return this.held === null ? this.scene.now() : this.scene.at(this.held);
  }

  private show(): void {
    setPose(this.rooster, reginaldPose(this.moment(), this.pose, this.failed, this.talk.words !== null), this.pose);
  }
}

/** An empty-ish cotton reel, which he thinks of as a stage. */
function cottonReel({ height, radius }: RoosterPlace['reel']): THREE.Group {
  const rand = random(91);
  const group = new THREE.Group();
  const rim = 0.075;
  for (const y of [rim / 2, height - rim / 2]) {
    const disc = rod(rim, radius, uneven(palette.paleWood, rand));
    disc.geometry = new THREE.CylinderGeometry(radius * 0.98, radius, rim, 32);
    disc.position.y = y;
    group.add(disc);
  }
  const thread = card(palette.doorBlue);
  const turns = 9;
  const gap = (height - rim * 2) / turns;
  for (let i = 0; i < turns; i++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72 + rand() * 0.012, gap * 0.62, 6, 32), thread);
    loop.rotation.set(Math.PI / 2 + (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.04, 0);
    loop.position.y = rim + gap * (i + 0.5);
    loop.castShadow = loop.receiveShadow = true;
    group.add(loop);
  }
  return group;
}

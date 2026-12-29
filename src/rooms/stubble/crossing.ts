import * as THREE from 'three/webgpu';
import type { Band } from '../../core/band';
import type { Fixture } from '../../core/beak';
import { Beckon } from '../../core/beckon';
import { framingDistance } from '../../core/camera';
import type { Ground, Spot } from '../../core/collide';
import { Digging } from '../../core/digging';
import { Follow } from '../../core/follow';
import type { Frost } from '../../core/frost';
import type { Input } from '../../core/input';
import type { MusicTag } from '../../core/musicTag';
import { paperBehind } from '../../core/paper';
import type { Programme } from '../../core/programme';
import { seeded } from '../../core/random';
import type { RoundButton } from '../../core/roundButton';
import type { Sound } from '../../core/sound';
import { Trifle } from '../../core/trifle';
import { followWay } from '../../core/way';
import { Ear } from '../../foley/ear';
import type { Foley } from '../../foley/foley';
import { Footfall, footAt, type Foot } from '../../footsteps/footfall';
import type { Steps } from '../../footsteps/steps';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { palette } from '../../light/palette';
import { Warmth } from '../../light/warmth';
import { gooseHonk } from '../../puppet/gooseVoice';
import { Hen } from '../../puppet/hen';
import { owlCall, owlCallNames, type OwlCall } from '../../puppet/owlCalls';
import { CHOSEN_OWL, owlDesigns } from '../../puppet/owlDesigns';
import { Puff } from '../../puppet/puff';
import { wickMumble } from '../../puppet/wickVoice';
import { PaperCard } from '../../story/card';
import { bedtime, openLines, warning } from '../../story/ditchLines';
import { NoiseCard } from '../../story/noiseCard';
import { owlLines } from '../../story/owlLines';
import type { Crossed } from '../../story/chapterTwo';
import type { CardText } from '../../story/performance';
import { Rescue } from '../../story/rescue';
import { goodbye, NEEDS_LIGHT, paperwork } from '../../story/trailLines';
import { card } from '../craft';
import { DugSnow } from '../digging/dugSnow';
import { Spray } from '../digging/spray';
import { Tracks } from '../yard/tracks';
import { Camp } from './camp';
import { gooseAt } from './creek';
import { Ditch } from './ditch';
import { ditchPlan, scarecrowAt, tinsPlan } from './ditchLayout';
import { DitchWick } from './ditchWick';
import { buildField, isHidden, OWL_SITS, SNOW, stubbleGround } from './field';
import { field, type BuriedName } from './layout';
import { moods, Owl } from './owl';
import { OwlInTheField, OwlShadow, WAKES } from './owlShapes';
import { bankAt, bankSolids, isLoose, lie } from './snow';
import { Tins } from './tins';
import { Trail } from './trail';

const FOV = 34;
/** From behind her and above, low enough to see the shadow a long way off. It never turns. */
const VIEW = new THREE.Vector3(0, 0.52, 1).normalize();
/** How much around Maude stays on screen, and how far ahead of her the camera looks. */
const CLOSE = { halfWidth: 2.9, halfHeight: 2.9 };
const AHEAD = 2.1;
/** How high the banks of the ice are, for the Owl's shadow to clear them. */
const BANKS = 0.24;
/** Slower than this her lantern counts as still, in units a second. */
const STILL = 0.3;
/** How long the Owl's card hangs in the air. */
const READ = 2.7;
/** The Owl who lives here: the Gentleman, chosen from three. */
const GENTLEMAN = owlDesigns.find(({ id }) => id === CHOSEN_OWL)!;
/** Seconds between the Owl's two last remarks, until it snores, and until Wick comes over to ask. */
const BEDTIME = { yawns: 3, sleeps: 6.2, quiet: 8.4 };
/** Seconds near a covered part of the trail before Wick wonders, before a slip says how, and before he wonders again. */
const LOST = { wonders: 14, how: 24, again: 120 };
/** How near that is. */
const NEAR = 2.6;
/** Coming this close to the middle of the tins with her lantern wakes the Owl. */
const WAKENS = 3.9;
/** Seconds by the creek between the honk, what comes after it, and the last slip. */
const CREEK = { first: 1.3, second: 4.3, slip: 7.6 };
/** Seconds beside buried ice before a slip says how to scratch. */
const LEARNS = 5;
/** Seconds on the dark ice without her lamp before Wick takes it for a question. */
const PUZZLED = 2.5;
/** The Owl on its branch, with her at the scarecrow: seconds before it says when it stops work, and before it says so again. */
const HOURS = { near: 4, first: 2, again: 50, tins: 14 };
/** The moon while the Owl is near. A second warning, for whoever plays without sound. */
const DIM = 0.35;

export interface CrossingState {
  maude: { x: number; z: number; holding: string | null };
  /** Where Maude is on screen: 0, 0 is the middle and 1 is an edge. */
  onScreen: { x: number; y: number };
  owl: { state: string; near: boolean; visits: number; x: number; z: number; mood: string };
  words: string[];
  caught: number;
  frozen: number;
  warmth: number;
  hidden: boolean;
  /** The Owl sleeps, and nothing hunts her any more. */
  asleep: boolean;
  /** How far light has run along the ice, how long the ditch is, and what stops it. */
  light: { to: number; long: number; stoppedBy: string | null };
  /** Pecks each tin still needs, and which one sends the light astray. */
  tins: { off: number[]; wrong: number | null; stirred: number };
  wick: string[];
  /** What she stands on, if she has hopped up. */
  on: string | null;
  /** How bright the moon is, next to its usual. */
  moon: number;
  /** Which covered parts of the trail she has found, and how many prints show. */
  trail: { found: string[]; prints: number };
  /** She has sat down in something. */
  sitting: boolean;
  /** The Owl has woken in a good mood, and she has come to the creek. */
  friend: boolean;
  done: boolean;
}

/** What the field shares with the farm. */
interface Shared {
  sound: Sound;
  input: Input;
  foley: Foley;
  steps: Steps;
  frost: Frost;
  peckButton: RoundButton;
  hopButton: RoundButton;
  band: Band;
  programme: Programme;
  musicTag: MusicTag;
  /** Where the tags hang. */
  corner: HTMLElement;
  /** Width divided by height of the screen. */
  aspect: () => number;
  test: boolean;
  /** Adds a tag that changes the Owl's temper, for comparing. */
  moods: boolean;
  /** True once Wick has come out of his sock. */
  wick: () => boolean;
  /** Far away, a rooster. */
  crow: () => void;
  /** Takes her back to the farm, or to the fence for another go. */
  leave: () => void;
  again: () => void;
}

/**
 * Chapter 2's field: past the Owl, along the ice and round the pie tins. A scene of its own with a Maude of its own.
 * The farm stands still while she is here, just as she left it.
 */
export class Crossing {
  readonly scene: THREE.Scene;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  private readonly ui = document.createElement('div');
  private readonly moon: THREE.DirectionalLight;
  private readonly moonlight: number;
  private readonly lantern = buildLantern({ position: [0, SNOW + LANTERN_HEIGHT, 0], turn: 0.35 });
  private readonly maude: Hen;
  private readonly ditch = new Ditch(ditchPlan);
  private readonly tins: Tins;
  private readonly ground: Ground;
  private readonly digging: Digging;
  private readonly dugSnow: DugSnow;
  private readonly trail: Trail;
  private readonly camp = new Camp();
  private readonly trifles: Trifle[];
  private readonly wick: DitchWick;
  private readonly wickCard: PaperCard;
  private readonly scratchHint: ScratchHint;
  private readonly opensBank: () => void;
  private readonly zz: NoiseCard;
  private readonly honk: NoiseCard;
  private readonly dark: HTMLElement;
  private readonly ear: Ear;
  private readonly spray: Spray;
  private readonly tracks: Tracks;
  private readonly puff: Puff;
  private readonly warmth = new Warmth();
  private readonly footfall: Footfall;
  private readonly beckon: Beckon;
  private readonly owl = new Owl(moods[0], seeded(271_828_182));
  private readonly shadow = new OwlShadow(({ z }) => SNOW + Math.max(
    BANKS * THREE.MathUtils.smoothstep(field.ice.z + 5 - z, 0, 3),
    // Its wings reach this far to either side.
    field.bank.high * 1.2 * (1 - THREE.MathUtils.smoothstep(Math.abs(z - field.bank.z), 3, 5)),
  ));
  private readonly bird: OwlInTheField;
  private readonly feathers = new Feathers();
  private readonly voice: PaperCard;
  private readonly caught: Rescue;
  private readonly frozen: Rescue;
  private readonly end: End;
  /** Only in previews. */
  private readonly choices: HTMLElement[];
  private readonly follow = new Follow(field.start, 0.5, { minX: -3, maxX: 3, minZ: field.creek.z + 0.4 + AHEAD, maxZ: 0 });
  /** How much of the way it is to standing still for the tins, like a camera at a stage. */
  private staged = 0;
  /** Where she wakes: the last place that hid her. */
  private safe: Spot = field.start;
  /** Seconds since light reached the Owl's branch, or null. */
  private bed: number | null = null;
  /** Seconds since it woke again, and since she came to the creek with her lantern. */
  private woke: number | null = null;
  private arrived: number | null = null;
  /** Seconds she has been near a covered part of the trail, and which. */
  private lost: { name: BuriedName; time: number; next: number } | null = null;
  /** Seconds until Wick asks for the lamp again. */
  private asks = 0;
  private asked = false;
  private onDarkIce = 0;
  /** Seconds at the scarecrow since the Owl last spoke of its hours, how often it has, and seconds since it spoke of the tins. */
  private hours = HOURS.again - HOURS.first;
  private spoke = 0;
  private sinceTins = Infinity;
  /** How far the light had run when it was last stopped, and how often the wind has pointed out a tin. */
  private ran = 0;
  private stirred = 0;
  private said: { text: CardText; left: number; from: 'owl' | 'goose' } | null = null;
  private passes = 0;
  /** She is carrying on after the Owl fell asleep, so she starts past the ice and not behind a bundle. */
  private pastTheIce = false;
  private ice = { changes: -1, left: '' };
  private lectures = 0;
  private seconds = 0;

  constructor(private readonly shared: Shared) {
    const { sound, foley, corner } = shared;
    this.ui.className = 'field-ui';
    this.ui.hidden = true;
    document.body.append(this.ui);
    this.tins = new Tins(tinsPlan, scarecrowAt, 0, () => this.maude.state().y - SNOW);
    const { ditch, tins } = this;
    const { scene, moon, loose } = buildField(tins.perch);
    this.scene = scene;
    this.moon = moon;
    this.moonlight = moon.intensity;
    for (const name of owlCallNames) sound.prepare(`owl ${name}`, (rate) => owlCall(name, rate));
    sound.prepare('gooseHonk', gooseHonk);

    const { lantern } = this;
    const { light: lamp } = lantern.flame;
    // Out here it is the one lamp, so it reaches further and casts the shadows.
    lamp.distance = 7;
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.camera.near = 0.05;
    lamp.shadow.bias = -0.004;
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.radius = 3;

    // Back under the fence, the way she came.
    const fence: Fixture = {
      spot: field.fence, gripHeight: 0.3, reach: 1.3,
      answers: (holding) => holding === lantern.prop,
      peck: () => {
        this.leave();
        return false;
      },
    };
    this.ground = stubbleGround();
    const { ground, camp } = this;
    const bank = bankSolids(false);
    ground.solids.push(...ditch.solids, ...tins.solids, ...camp.solids, ...bank);
    const digging = (this.digging = new Digging(ground, isLoose, bankAt));
    ground.dug = (spot) => digging.standing(spot);
    const height = (spot: Spot) => SNOW + ditch.height(spot) + lie(spot) + digging.standing(spot);
    ground.height = height;
    ground.perches = [...tins.perches, camp.dent];
    this.dugSnow = new DugSnow(loose, digging, { x: 0, z: 0 }, () => 0);
    this.trail = new Trail((spot) => SNOW + lie(spot) + digging.shape(spot));
    for (const { name, x, z } of field.buried) {
      const through = name === 'bank';
      digging.add({
        name, spot: { x, z }, reach: through ? 1.75 : 1.3, throws: 0,
        ...(through ? { radius: 1.4, depth: 0.86, kicks: 11, clears: true } : { radius: 0.78, depth: 0.12, kicks: 5 }),
        dug: () => {
          this.trail.find(name);
          shared.foley.play('prints');
          if (through) this.opensBank();
        },
      });
    }
    this.opensBank = () => {
      for (const solid of bank) ground.solids.splice(ground.solids.indexOf(solid), 1);
      ground.solids.push(...bankSolids(true));
    };
    const post = this.ground.solids.find((one) => one.kind === 'circle' && one.x === scarecrowAt.x)!;
    this.trifles = [
      new Trifle({ name: 'bucket', gripHeight: 0.3, solid: tins.solids[0] }, () => foley.play('hollow')),
      new Trifle({ name: 'scarecrow', gripHeight: 0.6, solid: post }, () => foley.play('straw')),
      new Trifle({ name: 'old lantern', gripHeight: 0.35, solid: camp.solids[0] }, () => {
        foley.play('hollow');
        if (this.wick.group.visible) this.wick.remark('stuck');
      }),
    ];
    this.maude = new Hen(field.start, this.ground, { x: 0, z: -1 }, [lantern.prop, ditch.straw], [fence, ...tins.fixtures, ...this.trifles]);
    // Her lamp may stand right beside the tin she is turning.
    lantern.prop.takeable = () => !tins.closerThan(lantern.prop.spot, this.maude.motion.spot);
    this.maude.digsAt = (from) => ditch.digsAt(from) ?? digging.placeNear(from)?.spot ?? null;
    this.tracks = new Tracks(height, (spot) => !this.onIce(spot));
    this.spray = new Spray(height);
    this.wick = new DitchWick(lantern.prop, () => sound.play('wickMumble', wickMumble));
    this.wick.group.visible = shared.wick();
    this.ear = new Ear((name) => foley.play(name));
    this.puff = new Puff(this.maude.puppet);
    this.footfall = new Footfall(this.maude.travelled);
    this.beckon = new Beckon(this.ui, lantern);
    this.bird = new OwlInTheField(GENTLEMAN, tins.perch.clone().add(new THREE.Vector3(0, -OWL_SITS, 0)));
    scene.add(lantern.group, lantern.glow, this.maude.puppet.root, this.maude.bounce, this.tracks.group, this.shadow.group, this.bird.group, this.feathers.mesh,
      ditch.group, ditch.strawGroup, tins.group, this.wick.group, this.spray.group, this.dugSnow.earth, this.trail.group, camp.group);

    this.voice = new PaperCard(this.ui);
    this.wickCard = new PaperCard(this.ui);
    this.scratchHint = new ScratchHint(this.ui);
    this.zz = new NoiseCard(this.ui, 'z z');
    this.honk = new NoiseCard(this.ui, 'HONK');
    this.dark = slipOf(this.ui, 'walk-hint', NEEDS_LIGHT);
    this.caught = new Rescue(this.ui, () => this.wake(), owlLines.caught);
    this.frozen = new Rescue(this.ui, () => this.wake(), owlLines.cold);
    this.end = new End(this.ui, () => this.shared.again(), () => this.leave());
    this.choices = !shared.moods ? [] : [
      addChoice(corner, moods.map(({ name }) => `Owl: ${name}`), 0, (i) => (this.owl.mood = moods[i])),
    ];
  }

  /** At the fence, with the lantern in her beak. What she has done here stays done. */
  enter(): void {
    this.said = null;
    this.safe = field.start;
    this.maude.give(this.lantern.prop);
    this.wake();
    this.wick.group.visible = this.shared.wick();
    this.ui.hidden = false;
    for (const tag of this.choices) tag.hidden = false;
    if (!this.pastTheIce) return;
    this.pastTheIce = false;
    this.bird.goToBed('asleep');
    this.stand(this.tins.from);
  }

  /** What she has done on this crossing, for saving. */
  progress(): Crossed {
    const { ditch, tins, digging } = this;
    const { light, straw } = ditch;
    if (this.ice.changes !== light.changes) this.ice = { changes: light.changes, left: light.left };
    const round = ({ x, z }: Spot): Spot => ({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
    return {
      safe: field.bundles.indexOf(this.safe),
      found: field.buried.filter(({ name }) => digging.isDug(name)).map(({ name }) => name),
      straw: ditch.freed ? round(straw.left ? straw.spot : ditch.strawAside) : null,
      ice: this.ice.left,
      shown: light.shown,
      shownFrom: light.shownFrom,
      tins: tins.turns,
      asleep: this.bed !== null,
      caught: this.caught.times,
    };
  }

  /** Puts the field back as it was left. Only once, before she first enters. */
  resume(saved: Crossed): void {
    const { ditch, digging, ground } = this;
    this.safe = field.bundles[saved.safe] ?? field.start;
    for (const { name } of field.buried) {
      if (!saved.found.includes(name)) continue;
      digging.clear(name);
      this.trail.find(name);
      if (name === 'bank') this.opensBank();
    }
    this.dugSnow.update();
    if (saved.straw) {
      const stuck = ditch.solids[0];
      ground.solids.splice(ground.solids.indexOf(stuck), 1);
      ditch.free();
      this.maude.setDown(ditch.straw, saved.straw);
    }
    ditch.light.resume(saved.ice, saved.shown, saved.shownFrom);
    this.tins.resume(saved.tins, saved.asleep);
    this.caught.times = saved.caught;
    if (!saved.asleep) return;
    // Long past the last thing it said.
    this.bed = 1.4 + BEDTIME.quiet;
    this.pastTheIce = true;
  }

  /** There is nothing left to do here but to begin again. */
  get over(): boolean {
    return this.arrived !== null;
  }

  /** Before another one takes its place. */
  remove(): void {
    this.ui.remove();
    for (const tag of this.choices) tag.remove();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.lantern.flame.light.shadow?.dispose();
  }

  exit(): void {
    this.said = null;
    this.ui.hidden = true;
    for (const tag of this.choices) tag.hidden = true;
  }

  /** Draws everything once, seen or not. Otherwise the game stops to build the Owl as it strikes. */
  warmUp(renderer: THREE.WebGPURenderer): void {
    const unseen: THREE.Object3D[] = [];
    this.placeCamera();
    this.scene.traverse((object) => {
      if (object.frustumCulled) unseen.push(object);
      object.frustumCulled = false;
    });
    for (const { group } of [this.shadow, this.bird]) group.visible = true;
    renderer.render(this.scene, this.camera);
    for (const object of unseen) object.frustumCulled = true;
  }

  /** Stands her somewhere at once, with the camera already there. */
  stand(spot: Spot): void {
    this.maude.stand(spot, Math.PI);
    this.follow.update(spot, { x: 0, z: 0 }, 60);
  }

  /** Moves everything on by a moment, without drawing it. `held` while the picture opens or closes. */
  play(step: number, held: boolean): void {
    const { maude, owl, lantern, ditch, tins, warmth, shared, caught, frozen, moonlight, wick } = this;
    const { input } = shared;
    this.seconds += step;
    const asleep = caught.busy || frozen.busy;
    const busy = held || asleep;
    const stuck = busy || owl.state === 'diving';
    const [peck, hop] = [input.takePeck(), input.takeHop()];
    for (const trifle of this.trifles) trifle.update(maude.motion.spot);
    const push = stuck ? { x: 0, y: 0 } : input.push();
    tins.turned = null;
    maude.update(push, step, peck && !stuck, hop && !stuck, input.peckHeld && !stuck);
    const { spot, velocity, heading } = maude.motion;
    const { holding } = maude;
    const carrying = holding === lantern.prop.name;
    const hidden = isHidden(spot);
    if (hidden && !asleep) this.safe = field.bundles.find((one) => Math.hypot(one.x - spot.x, one.z - spot.z) < field.bundle.hides)!;

    const level = shared.test ? 1 : flicker(this.seconds * 1.3 + 40);
    this.scratch();
    const stuckStraw = ditch.solids[0];
    ditch.update(lantern.prop, holding, step, level);
    if (stuckStraw && !ditch.solids.length) this.ground.solids.splice(this.ground.solids.indexOf(stuckStraw), 1);
    tins.update(ditch.light.through, step, level);
    this.digging.update(step);
    this.trail.update(step);
    this.camp.update(step, shared.test);
    const alone = this.bed !== null && this.bed > 1.4 + BEDTIME.quiet && lantern.prop.left && this.woke === null;
    const fetches = alone && Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) > 2;
    // On the dark ice without her lamp, he comes to her, wherever she left it.
    const puzzled = lantern.prop.left && ditch.light.glow === 0 && this.onIce(spot);
    this.onDarkIce = puzzled ? this.onDarkIce + step : 0;
    if (this.onDarkIce > PUZZLED) wick.darkIce();
    const comes = this.onDarkIce > PUZZLED && Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) > 2;
    if (wick.group.visible) wick.update(spot, lantern.prop, ditch, fetches || comes, step);
    // In the round dent there is no music and not a word, and nobody says why.
    const inTheDent = maude.perch === this.camp.dent && maude.state().sitting;
    if (inTheDent && wick.words) {
      wick.hush();
      // He starts again later.
      this.asked = false;
      this.asks = 0;
    }
    if (!busy && !inTheDent) this.wonder(spot, fetches, step);

    if (tins.arrived) this.sleep(step);
    // Scratching with a lantern in her beak shakes it about as much as walking does.
    else if (!busy) this.hunt(spot, carrying, Math.hypot(velocity.x, velocity.z) > STILL || maude.scratching !== null, hidden, step);
    if (this.bed === null && !busy) this.keepHours(step);
    if (this.bed !== null && !busy) this.leaveBy(spot, carrying, step);
    const byLight = Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) < 2.2 || ditch.warms(spot) || Math.hypot(spot.x - scarecrowAt.x, spot.z - scarecrowAt.z) < 3.5;
    if (!busy) warmth.update({ heated: this.bed !== null, lantern: byLight, sheltered: hidden }, step);
    if (warmth.frozen && !held) {
      wick.hush();
      frozen.start();
    }
    caught.update(step);
    frozen.update(step);

    shared.programme.update('stubble', step);
    shared.musicTag.update();
    shared.band.update(busy || inTheDent, owl.near ? 0 : warmth.value);
    this.moon.intensity = THREE.MathUtils.damp(this.moon.intensity, owl.near ? moonlight * DIM : moonlight, 4, step);
    this.shadow.update(owl, step);
    this.bird.update(owl, spot, this.said !== null, step);
    this.spray.update(step);
    this.puff.update(warmth.chill, step);
    shared.frost.update(warmth.chill);
    // Near the scarecrow it stands still, so that the tins and the Owl are in one picture.
    const { at, amount } = tins.view(spot);
    this.staged = THREE.MathUtils.damp(this.staged, amount, 3, step);
    const looks = { x: THREE.MathUtils.lerp(spot.x, at.x, amount), z: THREE.MathUtils.lerp(spot.z, at.z + AHEAD, amount) };
    this.follow.update(looks, { x: velocity.x * (1 - amount), z: velocity.z * (1 - amount) }, step);
    this.placeCamera();
    this.tracks.update(spot, heading);
    this.land();
    lantern.flame.setLevel(level);
    this.scratchHint.update(ditch.light.glow > 0 && holding === null && ditch.digsAt(spot) !== null, step);
    if (this.lost && this.lost.time > LOST.how) this.scratchHint.say();
    shared.peckButton.invite(maude.inReach !== null || maude.atFixture);
    shared.hopButton.invite(maude.hopInReach(push) !== null);
    this.beckon.update(maude, this.camera, step);
    if (this.said && !held && (this.said.left -= step) <= 0) this.said = null;
    this.makeNoises();
    this.showCards(busy);
  }

  state(): CrossingState {
    const { maude, owl, caught, frozen, ditch, tins } = this;
    const { x, y } = maude.puppet.root.position.clone().add(new THREE.Vector3(0, 0.45, 0)).project(this.camera);
    return {
      maude: { ...maude.motion.spot, holding: maude.holding },
      onScreen: { x, y },
      owl: { state: owl.state, near: owl.near, visits: owl.visits, ...owl.at, mood: owl.mood.name },
      words: this.said?.text.lines.slice() ?? [],
      caught: caught.times, frozen: frozen.times, warmth: this.warmth.value,
      hidden: isHidden(maude.motion.spot), asleep: this.bed !== null, moon: this.moon.intensity / this.moonlight,
      light: { to: ditch.light.glow > 0 ? ditch.light.to : 0, long: ditch.course.long, stoppedBy: ditch.stoppedBy },
      tins: { off: tins.off, wrong: tins.wrong, stirred: tins.stirred },
      wick: this.wick.words?.lines.slice() ?? [],
      on: maude.state().on,
      trail: { found: field.buried.filter(({ name }) => this.digging.isDug(name)).map(({ name }) => name), prints: this.trail.count },
      sitting: maude.state().sitting, friend: this.woke !== null, done: this.arrived !== null,
    };
  }

  /** The Owl looks for her, and she may be caught. */
  private hunt(spot: Spot, carrying: boolean, walking: boolean, hidden: boolean, step: number): void {
    const { owl } = this;
    const open = spot.z < field.open;
    const event = owl.update({ spot, moving: carrying && walking, hidden, exposed: open && carrying }, spot.z < field.bundles[0].z, step);
    if (event === 'sets off' && open) this.say(warning, 'hello');
    else if (event === 'sets off' && owl.visits === 1) this.say(owlLines.hello, 'hello');
    if (event === 'looks again') this.say(owlLines.again, 'ask');
    if (event === 'passes') this.say(hidden ? owlLines.lost : owlLines.star[this.passes++ % owlLines.star.length]);
    if (event !== 'caught') return;
    this.said = null;
    this.wick.hush();
    this.feathers.drop(spot);
    this.caught.start(open ? openLines[this.lectures++ % openLines.length] : null);
    this.call('sorry');
  }

  /** It can't help telling her what would stop it. */
  private keepHours(step: number): void {
    const { tins } = this;
    this.sinceTins += step;
    if (!this.watches) return;
    if (tins.turned !== null && !tins.beams.length && this.sinceTins > HOURS.tins) {
      this.sinceTins = 0;
      this.say(owlLines.tins, 'ask');
      return;
    }
    if (this.said || tins.wrong !== null) return;
    this.hours += step;
    if (this.hours < HOURS.again) return;
    this.hours = 0;
    this.say(owlLines.hours[this.spoke++ % owlLines.hours.length], 'hello');
  }

  /** On its branch, with her close enough to be spoken to. */
  private get watches(): boolean {
    return this.owl.state === 'away' && this.tins.away(this.maude.motion.spot) < HOURS.near;
  }

  /** Light on its branch. It says what time it is, and falls asleep in the middle of a threat. */
  private sleep(step: number): void {
    const { bird, shared } = this;
    const before = this.bed ?? -1;
    this.bed = Math.max(0, before) + step;
    const past = (moment: number) => before < moment && this.bed! >= moment;
    if (this.woke !== null) return;
    if (before < 0) {
      this.owl.reset();
      this.said = null;
      shared.crow();
    }
    if (past(1.4)) {
      // Wide eyes and ears up: it had no idea.
      bird.goToBed('waking');
      this.say(bedtime[0], 'startled');
    }
    if (past(1.4 + BEDTIME.yawns)) {
      bird.goToBed('dozing');
      this.say(bedtime[1], 'doze');
    }
    if (past(1.4 + BEDTIME.sleeps)) {
      bird.goToBed('asleep');
      this.call('snore');
    }
  }

  /** With her lantern back, past the Owl, who wakes, and on to the creek. Nothing hunts her any more. */
  private leaveBy(spot: Spot, carrying: boolean, step: number): void {
    const { shared, tins, bird } = this;
    const passes = tins.away(spot) < WAKENS || spot.z < scarecrowAt.z;
    if (this.woke === null && this.bed! > 1.4 + BEDTIME.sleeps + 1 && carrying && passes) {
      this.woke = 0;
      bird.wakeUp();
      this.call('startled');
    } else if (this.woke !== null) {
      const before = this.woke;
      this.woke += step;
      const past = (moment: number) => before < moment && this.woke! >= moment;
      if (past(WAKES)) this.say(goodbye[0], 'hello');
      if (past(WAKES + READ + 0.3)) this.say(goodbye[1], 'hoot');
      if (past(WAKES + READ * 2 + 1.2) && this.arrived === null) this.wick.remark('friend');
    }

    const here = spot.z < field.creek.z + field.creek.near;
    this.dark.hidden = !(here && !carrying && this.arrived === null);
    // The Owl finishes its sentence first.
    if (this.arrived === null && (!here || !carrying || this.said || this.woke === null || this.woke < WAKES + READ * 2 + 0.4)) return;
    const before = this.arrived ?? -1;
    this.arrived = Math.max(0, before) + step;
    const past = (moment: number) => before < moment && this.arrived! >= moment;
    if (before < 0) {
      this.wick.hush();
      shared.sound.play('gooseHonk', gooseHonk);
    }
    if (past(CREEK.first)) this.said = { text: paperwork[0], left: READ, from: 'goose' };
    if (past(CREEK.second)) {
      shared.sound.play('gooseHonk', gooseHonk);
      this.said = { text: paperwork[1], left: READ, from: 'goose' };
    }
    if (past(CREEK.slip)) {
      this.end.show(this.caught.times);
      shared.foley.play('slip');
    }
  }

  /** Wick thinks aloud where the trail has gone under, and comes to fetch her when the Owl sleeps. */
  private wonder(spot: Spot, fetches: boolean, step: number): void {
    const { digging, wick, lost } = this;
    const near = field.buried.find(({ name, x, z }) => !digging.isDug(name) && Math.hypot(spot.x - x, spot.z - z) < NEAR);
    if (!near) this.lost = null;
    else if (lost?.name !== near.name) this.lost = { name: near.name, time: 0, next: LOST.wonders };
    else if (this.maude.scratching === null && !this.owl.near) {
      lost.time += step;
      if (lost.time > lost.next && !wick.words) {
        if (wick.group.visible) wick.remark(near.name);
        lost.next += LOST.again;
      }
    }
    if (!fetches || !wick.group.visible || wick.words || (this.asks -= step) > 0) return;
    wick.remark(this.asked ? 'lamp' : 'asleep');
    this.asked = true;
    this.asks = 45;
  }

  /** One kick: snow off the ice, or only out of the way. */
  private scratch(): void {
    const kick = this.maude.takeKick();
    if (!kick) return;
    const snowy = this.ditch.kick(kick.spot);
    const bare = !snowy && this.onIce(kick.spot);
    const scratched = snowy || bare ? null : this.digging.scratch(kick.spot, kick.heading, this.maude.motion.spot);
    if (snowy || scratched?.hollow.place) this.scratchHint.learned = true;
    if (scratched) {
      const { hollow: { spot, radius } } = scratched;
      this.tracks.sweep(spot, radius);
      this.trail.sweep(spot, radius * 0.8);
      this.dugSnow.update();
    }
    this.shared.foley.play(bare ? 'scratchBoards' : 'scratchSnow');
    if (!bare) this.spray.throw(kick, 'snow');
  }

  /** Clear ice takes no print, and rings a little. */
  private onIce(spot: Spot): boolean {
    return this.ditch.isBare(spot);
  }

  private land(): void {
    const { maude, shared: { steps } } = this;
    const one = this.footfall.update(maude.travelled);
    const both = maude.takeLanding();
    if (maude.airborne || (!one && !both)) return;
    const { spot, heading } = maude.motion;
    const surface = maude.perch?.surface ?? (this.onIce(spot) ? 'porch' : 'snow');
    if (both) steps.touchDown(surface);
    else steps.land(surface);
    if (maude.perch) return;
    for (const foot of (both ? ['right', 'left'] : [one!]) as Foot[]) {
      const at = footAt(spot, heading, foot);
      if (!this.onIce(at)) this.tracks.press(at, heading, foot);
    }
  }

  private makeNoises(): void {
    const { maude, tins, ditch, ear, lantern, wick, shared: { foley } } = this;
    const did = maude.takePeck();
    // Pecking at it gets an answer at once.
    if (did === 'nothing' && this.onDarkIce > 0) this.onDarkIce = Math.max(this.onDarkIce, PUZZLED + 0.01);
    if (did === 'nothing') foley.play(this.onIce(maude.motion.spot) ? 'glass' : 'peckSnow');
    if (did === 'pickUp' || did === 'putDown') {
      const lamp = (did === 'pickUp' ? maude.holding : maude.lastHeld) === lantern.prop.name;
      foley.play(lamp ? (did === 'pickUp' ? 'lantern' : 'lanternDown') : 'straw');
    }
    if (tins.turned !== null || tins.stirred !== this.stirred) foley.play('tin');
    this.stirred = tins.stirred;
    ear.starts('flap', maude.airborne);
    ear.starts('prints', tins.arrived);
    // The light sets off again after having been stopped.
    const { to, glow } = ditch.light;
    if (glow > 0 && to > this.ran + 1.2) {
      foley.play('light');
      this.ran = ditch.course.long;
    }
    if (ditch.stoppedBy !== null) this.ran = Math.min(this.ran, to);
    if (glow === 0) this.ran = 0;
    if (ear.changes('wick', wick.words) && wick.words) foley.play('card');
  }

  private showCards(busy: boolean): void {
    const { voice, wickCard, wick, bird, camera } = this;
    const [width, height] = [document.body.offsetWidth, document.body.offsetHeight];
    const onPicture = (at: THREE.Vector3) => {
      const { x, y } = at.project(camera);
      return [((x + 1) / 2) * width, ((1 - y) / 2) * height] as const;
    };
    voice.show(busy ? null : this.said?.text ?? null);
    // From above, because that is where it is, unless it sits there to be seen.
    const [x, y] = this.said?.from === 'goose' ? onPicture(gooseAt.clone())
      : this.bed === null && !this.watches ? [width * 0.62, height * 0.19] : onPicture(bird.speech.clone().add(new THREE.Vector3(-0.5, -0.4, 0)));
    // Beside its face, where there is no room above it.
    const low = height * 0.16 - y;
    voice.place(THREE.MathUtils.clamp(low > 0 ? x - width * 0.1 : x, width * 0.2, width * 0.8), y + Math.max(0, low), -0.012);
    wickCard.show(busy || this.said || !wick.group.visible ? null : wick.words);
    wickCard.place(...onPicture(wick.speech.clone()), -0.012);
    this.honk.update(this.arrived !== null && this.arrived < CREEK.first, gooseAt, camera);
    this.zz.update(this.woke === null && this.bed !== null && this.bed > 1.4 + BEDTIME.sleeps, bird.speech.clone().add(new THREE.Vector3(0.5, -0.9, 0)), camera);
  }

  private say(text: CardText, call: OwlCall = 'hoot'): void {
    this.said = { text, left: READ, from: 'owl' };
    this.call(call);
  }

  private call(name: OwlCall): void {
    this.shared.sound.play(`owl ${name}`, (rate) => owlCall(name, rate));
  }

  private wake(): void {
    const { safe, maude, lantern, ditch } = this;
    this.warmth.value = 1;
    this.owl.reset();
    this.bird.settle();
    // Her lamp still shines along the ice. She wakes beside it, and it stays where it is.
    if (ditch.light.glow > 0 && lantern.prop.left) {
      const { x, z } = lantern.prop.spot;
      this.stand({ x: x + 0.9, z: z + 0.7 });
      return;
    }
    // Beside a bundle, with the way on open in front of her.
    this.stand(safe === field.start ? safe : { x: safe.x - Math.sign(safe.x) * 1.15, z: safe.z });
    // It comes too, so nobody gets stuck.
    if (maude.holding === null) maude.bring(lantern.prop);
  }

  private leave(): void {
    this.end.hide();
    this.shared.leave();
  }

  private placeCamera(): void {
    const { camera, scene } = this;
    const aspect = this.shared.aspect();
    const near = framingDistance({ ...CLOSE, fov: FOV, aspect });
    const far = Math.max(near, framingDistance({ halfWidth: tinsPlan.stage.halfWidth, halfHeight: 3.3, fov: FOV, aspect }));
    const distance = THREE.MathUtils.lerp(near, far, this.staged);
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    Object.assign(scene.fog as THREE.Fog, { near: distance + 5, far: distance + 34 });
    const target = this.follow.target.clone();
    target.z -= AHEAD;
    camera.position.copy(target).addScaledVector(VIEW, distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
}

/** Tail feathers left on the snow, where the Owl caught her. */
class Feathers {
  readonly mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 8).scale(0.45, 1.7, 1).rotateX(-Math.PI / 2), card(palette.russet), 45);
  private readonly rand = seeded(88);
  private dropped = 0;

  constructor() {
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  drop(spot: Spot): void {
    const one = new THREE.Object3D();
    for (let i = 0; i < 3; i++) {
      one.position.set(spot.x + (this.rand() - 0.5) * 0.9, SNOW + 0.06, spot.z + (this.rand() - 0.5) * 0.9);
      one.rotation.y = this.rand() * Math.PI * 2;
      one.updateMatrix();
      this.mesh.setMatrixAt(this.dropped++ % this.mesh.instanceMatrix.count, one.matrix);
    }
    this.mesh.count = Math.min(this.dropped, this.mesh.instanceMatrix.count);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function slipOf(parent: HTMLElement, look: string, words = ''): HTMLElement {
  const slip = document.createElement('p');
  slip.className = look;
  slip.setAttribute('role', 'status');
  slip.hidden = true;
  slip.textContent = words;
  parent.append(slip);
  paperBehind(slip, 'slip');
  return slip;
}

/** Says how to scratch, to a player who stands beside buried ice and has not found out alone. */
class ScratchHint {
  learned = false;
  private readonly slip: HTMLElement;
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip = slipOf(parent, 'walk-hint');
    followWay((way) => (this.slip.textContent = way === 'touch' ? 'Hold Peck to scratch' : 'Hold E to scratch'));
  }

  update(here: boolean, seconds: number): void {
    if (here) this.waited += seconds;
    this.slip.hidden = this.learned || !here || this.waited < LEARNS;
  }

  /** Beside a covered part of the trail. */
  say(): void {
    this.slip.hidden = this.learned;
  }
}

/** The slip at the far side, with a way to go again and a way home. */
class End {
  private readonly slip = document.createElement('div');
  private readonly score = document.createElement('span');

  constructor(parent: HTMLElement, again: () => void, home: () => void) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'End of Chapter 2';
    const more = ['The Aunties will want to hear about this.', 'Chapter 3 is still on the craft table.'].map((words) => {
      const line = document.createElement('small');
      line.textContent = words;
      return line;
    });
    const buttons = document.createElement('div');
    buttons.className = 'choices';
    buttons.append(choice('Cross again', again), choice('Back to the farm', home));
    this.slip.append(title, this.score, ...more, buttons);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    this.hide();
  }

  show(caught: number): void {
    this.score.textContent = caught === 0 ? 'Every tail feather still in place.' : `The Owl got hold of her ${caught === 1 ? 'once' : `${caught} times`}.`;
    this.slip.hidden = false;
  }

  hide(): void {
    this.slip.hidden = true;
  }
}

function choice(words: string, chosen: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag';
  button.textContent = words;
  button.addEventListener('click', () => {
    button.blur();
    chosen();
  });
  paperBehind(button, 'slip');
  return button;
}

/** Things to compare on one tag. Each tap takes the next. */
function addChoice(parent: HTMLElement, names: string[], first: number, choose: (i: number) => void): HTMLElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag';
  button.hidden = true;
  button.textContent = names[first];
  let chosen = first;
  button.addEventListener('click', () => {
    chosen = (chosen + 1) % names.length;
    button.textContent = names[chosen];
    choose(chosen);
    // Otherwise Enter would press it again.
    button.blur();
  });
  parent.append(button);
  paperBehind(button, 'slip');
  return button;
}

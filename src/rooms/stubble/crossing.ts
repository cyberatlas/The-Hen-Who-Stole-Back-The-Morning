import * as THREE from 'three/webgpu';
import type { Band } from '../../core/band';
import type { Fixture } from '../../core/beak';
import { Beckon } from '../../core/beckon';
import { framingDistance } from '../../core/camera';
import type { Spot } from '../../core/collide';
import { Follow } from '../../core/follow';
import type { Frost } from '../../core/frost';
import type { Input } from '../../core/input';
import type { MusicTag } from '../../core/musicTag';
import { paperBehind } from '../../core/paper';
import type { Programme } from '../../core/programme';
import { seeded } from '../../core/random';
import type { RoundButton } from '../../core/roundButton';
import type { Sound } from '../../core/sound';
import type { Foley } from '../../foley/foley';
import { Footfall, footAt } from '../../footsteps/footfall';
import type { Steps } from '../../footsteps/steps';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { palette } from '../../light/palette';
import { Warmth } from '../../light/warmth';
import { Hen } from '../../puppet/hen';
import { owlCall, owlCallNames, type OwlCall } from '../../puppet/owlCalls';
import { owlDesigns } from '../../puppet/owlDesigns';
import { Puff } from '../../puppet/puff';
import { PaperCard } from '../../story/card';
import { owlLines } from '../../story/owlLines';
import type { CardText } from '../../story/performance';
import { Rescue } from '../../story/rescue';
import { card } from '../craft';
import { Tracks } from '../yard/tracks';
import { buildField, isAcross, isHidden, SNOW, stubbleGround } from './field';
import { field } from './layout';
import { moods, Owl } from './owl';
import { OwlInTheField, OwlShadow } from './owlShapes';

const FOV = 34;
/** From behind her and above, low enough to see the shadow a long way off. It never turns. */
const VIEW = new THREE.Vector3(0, 0.52, 1).normalize();
/** How much around Maude stays on screen, and how far ahead of her the camera looks. */
const CLOSE = { halfWidth: 2.9, halfHeight: 2.9 };
const AHEAD = 2.1;
/** Slower than this her lantern counts as still, in units a second. */
const STILL = 0.3;
/** How long the Owl's card hangs in the air. */
const READ = 2.7;
/** Which of the three Owls lives here, until the person has chosen. */
const OWL_LOOK = 2;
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
  across: boolean;
  /** How bright the moon is, next to its usual. */
  moon: number;
}

/** What the field shares with the farm. */
interface Shared {
  sound: Sound;
  input: Input;
  foley: Foley;
  steps: Steps;
  frost: Frost;
  peckButton: RoundButton;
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
  /** Takes her back to the farm. */
  leave: () => void;
}

/**
 * Chapter 2's Owl crossing, still in plain shapes: a scene of its own with a Maude of its own.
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
  private readonly tracks = new Tracks(() => SNOW, () => true);
  private readonly puff: Puff;
  private readonly warmth = new Warmth();
  private readonly footfall: Footfall;
  private readonly beckon: Beckon;
  private readonly owl = new Owl(moods[0], seeded(271_828_182));
  private readonly shadow = new OwlShadow(SNOW);
  private readonly bird: OwlInTheField;
  private readonly feathers = new Feathers();
  private readonly voice: PaperCard;
  private readonly caught: Rescue;
  private readonly frozen: Rescue;
  private readonly end: End;
  /** Only in previews. */
  private readonly choices: HTMLElement[];
  private readonly follow = new Follow(field.start, 0.5, { minX: -3, maxX: 3, minZ: field.goal.z + 1, maxZ: 0 });
  /** Where she wakes: the last place that hid her. */
  private safe: Spot = field.start;
  private across = false;
  private said: { text: CardText; left: number } | null = null;
  private passes = 0;
  private seconds = 0;

  constructor(private readonly shared: Shared) {
    const { sound, corner } = shared;
    this.ui.className = 'field-ui';
    this.ui.hidden = true;
    document.body.append(this.ui);
    const { scene, moon } = buildField();
    this.scene = scene;
    this.moon = moon;
    this.moonlight = moon.intensity;
    for (const name of owlCallNames) sound.prepare(`owl ${name}`, (rate) => owlCall(name, rate));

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
    this.maude = new Hen(field.start, stubbleGround(), { x: 0, z: -1 }, [lantern.prop], [fence]);
    this.puff = new Puff(this.maude.puppet);
    this.footfall = new Footfall(this.maude.travelled);
    this.beckon = new Beckon(this.ui, lantern);
    const { x, height, z } = field.perch;
    this.bird = new OwlInTheField(owlDesigns[OWL_LOOK], new THREE.Vector3(x, SNOW + height, z));
    scene.add(lantern.group, lantern.glow, this.maude.puppet.root, this.maude.bounce, this.tracks.group, this.shadow.group, this.bird.group, this.feathers.mesh);

    this.voice = new PaperCard(this.ui);
    this.caught = new Rescue(this.ui, () => this.wake(), owlLines.caught);
    this.frozen = new Rescue(this.ui, () => this.wake(), owlLines.cold);
    this.end = new End(this.ui, () => this.restart(), () => this.leave());
    this.choices = !shared.moods ? [] : [
      addChoice(corner, moods.map(({ name }) => `Owl: ${name}`), 0, (i) => (this.owl.mood = moods[i])),
      addChoice(corner, owlDesigns.map(({ name }) => `Look: ${name}`), OWL_LOOK, (i) => this.bird.dress(owlDesigns[i])),
    ];
  }

  /** From the first step again, with the lantern in her beak. */
  enter(): void {
    this.restart();
    this.ui.hidden = false;
    for (const tag of this.choices) tag.hidden = false;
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
    const { maude, owl, lantern, warmth, shared, caught, frozen, moonlight } = this;
    const { input, foley, steps } = shared;
    this.seconds += step;
    const asleep = caught.busy || frozen.busy;
    const busy = held || asleep;
    const stuck = busy || owl.state === 'diving';
    const peck = input.takePeck();
    // There is nothing to hop onto here yet.
    input.takeHop();
    maude.update(stuck ? { x: 0, y: 0 } : input.push(), step, peck && !stuck);
    const did = maude.takePeck();
    if (did === 'nothing') foley.play('peckSnow');
    if (did === 'pickUp') foley.play('lantern');
    if (did === 'putDown') foley.play('lanternDown');
    const { spot, velocity, heading } = maude.motion;
    const carrying = maude.holding === lantern.prop.name;
    const hidden = isHidden(spot);
    if (hidden && !asleep) this.safe = field.bundles.find((one) => Math.hypot(one.x - spot.x, one.z - spot.z) < field.bundle.hides)!;

    if (!busy && !this.across) this.hunt(spot, carrying && Math.hypot(velocity.x, velocity.z) > STILL, hidden, step);
    if (!busy) warmth.update({ heated: this.across, lantern: Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) < 2.2, sheltered: hidden }, step);
    if (warmth.frozen) frozen.start();
    caught.update(step);
    frozen.update(step);
    this.end.remind(isAcross(spot) && !carrying && !this.across);

    shared.programme.update('stubble', step);
    shared.musicTag.update();
    shared.band.update(busy, owl.near ? 0 : warmth.value);
    this.moon.intensity = THREE.MathUtils.damp(this.moon.intensity, owl.near ? moonlight * DIM : moonlight, 4, step);
    this.shadow.update(owl, step);
    this.bird.update(owl, spot, this.said !== null, step);
    this.puff.update(warmth.chill, step);
    shared.frost.update(warmth.chill);
    this.follow.update(spot, velocity, step);
    this.placeCamera();
    this.tracks.update(spot, heading);
    const foot = this.footfall.update(maude.travelled);
    if (foot) {
      steps.land('snow');
      this.tracks.press(footAt(spot, heading, foot), heading, foot);
    }
    lantern.flame.setLevel(shared.test ? 1 : flicker(this.seconds * 1.3 + 40));
    shared.peckButton.invite(maude.inReach !== null || maude.atFixture);
    this.beckon.update(maude, this.camera, step);

    if (this.said && !held && (this.said.left -= step) <= 0) {
      this.said = null;
      // The Owl has the last word first.
      if (this.across) {
        this.end.show(caught.times);
        foley.play('slip');
      }
    }
    this.voice.show(busy ? null : this.said?.text ?? null);
    // From above, because that is where it is.
    this.voice.place(document.body.offsetWidth * 0.62, document.body.offsetHeight * 0.19, -0.012);
  }

  state(): CrossingState {
    const { maude, owl, caught, frozen } = this;
    const { x, y } = maude.puppet.root.position.clone().add(new THREE.Vector3(0, 0.45, 0)).project(this.camera);
    return {
      maude: { ...maude.motion.spot, holding: maude.holding },
      onScreen: { x, y },
      owl: { state: owl.state, near: owl.near, visits: owl.visits, ...owl.at, mood: owl.mood.name },
      words: this.said?.text.lines.slice() ?? [],
      caught: caught.times, frozen: frozen.times, warmth: this.warmth.value,
      hidden: isHidden(maude.motion.spot), across: this.across, moon: this.moon.intensity / this.moonlight,
    };
  }

  /** The Owl looks for her, and she may arrive. */
  private hunt(spot: Spot, moving: boolean, hidden: boolean, step: number): void {
    const { owl, maude, lantern } = this;
    const event = owl.update({ spot, moving, hidden }, spot.z < field.bundles[0].z, step);
    if (event === 'sets off' && owl.visits === 1) this.say(owlLines.hello, 'hello');
    if (event === 'looks again') this.say(owlLines.again, 'ask');
    if (event === 'passes') this.say(hidden ? owlLines.lost : owlLines.star[this.passes++ % owlLines.star.length]);
    if (event === 'caught') {
      this.said = null;
      this.feathers.drop(spot);
      this.caught.start();
      this.call('sorry');
      return;
    }
    if (!isAcross(spot) || maude.holding !== lantern.prop.name || owl.state === 'diving') return;
    this.across = true;
    owl.reset();
    this.say(owlLines.across);
  }

  private say(text: CardText, call: OwlCall = 'hoot'): void {
    this.said = { text, left: READ };
    this.call(call);
  }

  private call(name: OwlCall): void {
    this.shared.sound.play(`owl ${name}`, (rate) => owlCall(name, rate));
  }

  private wake(): void {
    const { safe, maude, lantern } = this;
    // Beside a bundle, with the way on open in front of her.
    this.stand(safe === field.start ? safe : { x: safe.x - Math.sign(safe.x) * 1.15, z: safe.z });
    // It comes too, so nobody gets stuck.
    if (maude.holding === null) maude.bring(lantern.prop);
    this.warmth.value = 1;
    this.bird.settle();
    this.owl.reset();
  }

  private restart(): void {
    this.across = false;
    this.said = null;
    this.safe = field.start;
    this.caught.times = this.frozen.times = this.owl.visits = this.passes = 0;
    this.maude.give(this.lantern.prop);
    this.wake();
    this.end.hide();
  }

  private leave(): void {
    this.end.hide();
    this.shared.leave();
  }

  private placeCamera(): void {
    const { camera, scene } = this;
    const aspect = this.shared.aspect();
    const distance = framingDistance({ ...CLOSE, fov: FOV, aspect });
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

/** The slip at the far side, with a way to go again and a way home. */
class End {
  private readonly slip = document.createElement('div');
  private readonly score = document.createElement('span');
  private readonly reminder = document.createElement('p');

  constructor(parent: HTMLElement, again: () => void, home: () => void) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'Across!';
    const more = document.createElement('small');
    more.textContent = 'The rest of Chapter 2 is still on the craft table.';
    const buttons = document.createElement('div');
    buttons.className = 'choices';
    buttons.append(choice('Cross again', again), choice('Back to the farm', home));
    this.slip.append(title, this.score, more, buttons);
    this.reminder.className = 'walk-hint';
    this.reminder.textContent = 'The lantern is still out there';
    parent.append(this.slip, this.reminder);
    paperBehind(this.slip, 'slip');
    paperBehind(this.reminder, 'slip');
    this.hide();
    this.remind(false);
  }

  show(caught: number): void {
    this.score.textContent = caught === 0 ? 'Every tail feather still in place.' : `The Owl got hold of her ${caught === 1 ? 'once' : `${caught} times`}.`;
    this.slip.hidden = false;
  }

  hide(): void {
    this.slip.hidden = true;
  }

  remind(needed: boolean): void {
    this.reminder.hidden = !needed;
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

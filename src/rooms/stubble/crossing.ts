import * as THREE from 'three/webgpu';
import { Band } from '../../core/band';
import { Beckon } from '../../core/beckon';
import { framingDistance } from '../../core/camera';
import type { Spot } from '../../core/collide';
import { Follow } from '../../core/follow';
import { Frost } from '../../core/frost';
import { Input } from '../../core/input';
import { frameSeconds } from '../../core/loop';
import { paperBehind } from '../../core/paper';
import { readParams } from '../../core/params';
import { seeded } from '../../core/random';
import { RoundButton } from '../../core/roundButton';
import { Sound } from '../../core/sound';
import { addSoundTag } from '../../core/soundTag';
import { keepPageStill } from '../../core/still';
import { WalkHint } from '../../core/walkHint';
import { Footfall, footAt } from '../../footsteps/footfall';
import { Steps } from '../../footsteps/steps';
import { chosenSteps } from '../../footsteps/styles';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { palette } from '../../light/palette';
import { Warmth } from '../../light/warmth';
import { tiptoe } from '../../music/songbook';
import { Hen } from '../../puppet/hen';
import { owlHoot } from '../../puppet/owlVoice';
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
import { OwlShadow, PlainOwl } from './owlShapes';

/**
 * A rough try of Chapter 2's Owl crossing, on a page of its own. It answers one question:
 * is stopping and starting fun? The field, the Owl and this page are to be replaced.
 */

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
/** The moon while the Owl is near. A second warning, for whoever plays without sound. */
const DIM = 0.35;
/** Test machines draw slowly, so tests draw only some of the ticks. As in main.ts. */
const TEST_DRAW_EVERY = 5;

export interface CrossingState {
  frame: number;
  maude: { x: number; z: number; holding: string | null };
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

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __crossing?: { state(): CrossingState; skip(seconds: number): void; stand(x: number, z: number): void; pause(on: boolean): void };
  }
}

async function start(): Promise<void> {
  const params = readParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const { scene, moon } = buildField();
  const moonlight = moon.intensity;
  const sound = new Sound(window);
  sound.prepare('owlHoot', owlHoot);
  const hoot = () => sound.play('owlHoot', owlHoot);
  const band = new Band(sound);
  band.learn([tiptoe]);
  band.play(tiptoe);

  const lantern = buildLantern({ position: [0, SNOW + LANTERN_HEIGHT, 0], turn: 0.35 });
  const { light: lamp } = lantern.flame;
  // Out here it is the one lamp, so it reaches further and casts the shadows.
  lamp.distance = 7;
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.camera.near = 0.05;
  lamp.shadow.bias = -0.004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 3;
  scene.add(lantern.group, lantern.glow);

  const frost = new Frost(document.body);
  const voice = new PaperCard(document.body);
  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const maude = new Hen(field.start, stubbleGround(), { x: 0, z: -1 }, [lantern.prop]);
  // It waits on the snow in front of her.
  maude.bring(lantern.prop);
  scene.add(maude.puppet.root, maude.bounce);
  const tracks = new Tracks(() => SNOW, () => true);
  scene.add(tracks.group);
  const puff = new Puff(maude.puppet);
  const warmth = new Warmth();
  const steps = new Steps(sound, chosenSteps);
  const footfall = new Footfall(maude.travelled);
  const peckButton = new RoundButton(document.body, 'Peck', () => input.peck());
  const beckon = new Beckon(document.body, lantern);
  const walkHint = new WalkHint(document.body);

  const owl = new Owl(moods[0], seeded(271_828_182));
  const shadow = new OwlShadow(SNOW);
  const { perch } = field;
  const bird = new PlainOwl({ x: perch.x, y: SNOW + perch.height, z: perch.z });
  const feathers = new Feathers();
  scene.add(shadow.group, bird.group, feathers.mesh);

  /** Where she wakes: the last place that hid her. */
  let safe: Spot = field.start;
  const wake = () => {
    settleAt(safe);
    // It comes too, so nobody gets stuck.
    if (maude.holding === null) maude.bring(lantern.prop);
    warmth.value = 1;
    owl.reset();
  };
  const caught = new Rescue(document.body, wake, owlLines.caught);
  const frozen = new Rescue(document.body, wake, owlLines.cold);

  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, hoot);
  addMoodTag(corner, owl);

  let across = false;
  const end = new End(document.body, () => {
    across = false;
    safe = field.start;
    caught.times = frozen.times = 0;
    owl.visits = passes = 0;
    wake();
    end.hide();
  });

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  const follow = new Follow(field.start, 0.5, { minX: -3, maxX: 3, minZ: field.goal.z + 1, maxZ: 0 });
  let distance = 1;
  function resize(): void {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    distance = framingDistance({ ...CLOSE, fov: FOV, aspect: camera.aspect });
    camera.updateProjectionMatrix();
    Object.assign(scene.fog as THREE.Fog, { near: distance + 5, far: distance + 34 });
  }
  function placeCamera(): void {
    const target = follow.target.clone();
    target.z -= AHEAD;
    camera.position.copy(target).addScaledVector(VIEW, distance);
    camera.lookAt(target);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  function settleAt(spot: Spot): void {
    // Beside a bundle, with the way on open in front of her.
    const beside = spot === field.start ? spot : { x: spot.x - Math.sign(spot.x) * 1.15, z: spot.z };
    maude.stand(beside, Math.PI);
    follow.update(beside, { x: 0, z: 0 }, 60);
  }

  let said: { text: CardText; left: number } | null = null;
  const say = (text: CardText) => {
    said = { text, left: READ };
    hoot();
  };
  let passes = 0;
  let seconds = 0;
  let frame = 0;
  let tick = 0;
  /** Tests may stop the clock, to photograph a moment. */
  let paused = false;

  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    seconds += step;
    const busy = caught.busy || frozen.busy;
    const held = busy || owl.state === 'diving';
    const peck = input.takePeck();
    maude.update(held ? { x: 0, y: 0 } : input.push(), step, peck && !held);
    const { spot, velocity, heading } = maude.motion;
    const carrying = maude.holding === lantern.prop.name;
    const hidden = isHidden(spot);
    if (hidden) safe = field.bundles.find((one) => Math.hypot(one.x - spot.x, one.z - spot.z) < field.bundle.hides)!;

    if (!busy && !across) {
      const moving = carrying && Math.hypot(velocity.x, velocity.z) > STILL;
      const event = owl.update({ spot, moving, hidden }, spot.z < field.bundles[0].z, step);
      if (event === 'sets off' && owl.visits === 1) say(owlLines.hello);
      if (event === 'looks again') say(owlLines.again);
      if (event === 'passes') say(hidden ? owlLines.lost : owlLines.star[passes++ % owlLines.star.length]);
      if (event === 'caught') {
        said = null;
        feathers.drop(spot);
        caught.start();
        hoot();
      }
      if (isAcross(spot) && carrying && owl.state !== 'diving') {
        across = true;
        owl.reset();
        say(owlLines.across);
      }
    }
    if (!busy) warmth.update({ heated: across, lantern: Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) < 2.2, sheltered: hidden }, step);
    if (warmth.frozen) frozen.start();
    caught.update(step);
    frozen.update(step);
    end.remind(isAcross(spot) && !carrying && !across);

    band.update(busy, owl.near ? 0 : warmth.value);
    moon.intensity = THREE.MathUtils.damp(moon.intensity, owl.near ? moonlight * DIM : moonlight, 4, step);
    shadow.update(owl, step);
    bird.update(owl, spot, step);
    puff.update(warmth.chill, step);
    frost.update(warmth.chill);
    follow.update(spot, velocity, step);
    placeCamera();
    tracks.update(spot, heading);
    const foot = footfall.update(maude.travelled);
    if (foot) {
      steps.land('snow');
      tracks.press(footAt(spot, heading, foot), heading, foot);
    }
    lantern.flame.setLevel(params.test ? 1 : flicker(seconds * 1.3 + 40));
    walkHint.update(true, maude.travelled, step);
    peckButton.invite(maude.inReach !== null);
    beckon.update(maude, camera, step);

    if (said && (said.left -= step) <= 0) {
      said = null;
      // The Owl has the last word first.
      if (across) end.show(caught.times);
    }
    voice.show(busy ? null : said?.text ?? null);
    // From above, because that is where it is.
    voice.place(canvas.clientWidth * 0.62, canvas.clientHeight * 0.19, -0.012);
  }

  // Draw everything once, seen or not. Otherwise the game stops to build the Owl as it strikes.
  placeCamera();
  const unseen: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (object.frustumCulled) unseen.push(object);
    object.frustumCulled = false;
  });
  renderer.render(scene, camera);
  for (const object of unseen) object.frustumCulled = true;

  let previous = performance.now();
  renderer.setAnimationLoop((now: number) => {
    if (!paused) play(frameSeconds(now, previous));
    previous = now;
    tick += 1;
    if (params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    renderer.render(scene, camera);
    frame += 1;
  });

  if (!params.test) return;
  window.__crossing = {
    state: () => ({
      frame,
      maude: { ...maude.motion.spot, holding: maude.holding },
      owl: { state: owl.state, near: owl.near, visits: owl.visits, ...owl.at, mood: owl.mood.name },
      words: said?.text.lines.slice() ?? [],
      caught: caught.times, frozen: frozen.times, warmth: warmth.value,
      hidden: isHidden(maude.motion.spot), across, moon: moon.intensity / moonlight,
    }),
    skip: (time) => {
      for (let left = time; left > 1e-6; left -= 1 / 60) play(1 / 60);
    },
    pause: (on) => {
      paused = on;
    },
    stand: (x, z) => {
      maude.stand({ x, z }, Math.PI);
      follow.update({ x, z }, { x: 0, z: 0 }, 60);
    },
  };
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

/** The slip at the far side, with a way to go again. */
class End {
  private readonly slip = document.createElement('div');
  private readonly score = document.createElement('span');
  private readonly reminder = document.createElement('p');

  constructor(parent: HTMLElement, again: () => void) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'Across!';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag again';
    button.textContent = 'Cross again';
    button.addEventListener('click', () => {
      button.blur();
      again();
    });
    this.slip.append(title, this.score, button);
    this.reminder.className = 'walk-hint';
    this.reminder.textContent = 'The lantern is still out there';
    parent.append(this.slip, this.reminder);
    paperBehind(this.slip, 'slip');
    paperBehind(button, 'slip');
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

/** Three tempers to compare. Each tap takes the next. */
function addMoodTag(parent: HTMLElement, owl: Owl): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag';
  const label = () => (button.textContent = `Owl: ${owl.mood.name}`);
  button.addEventListener('click', () => {
    owl.mood = moods[(moods.indexOf(owl.mood) + 1) % moods.length];
    label();
    // Otherwise Enter would press it again.
    button.blur();
  });
  label();
  parent.append(button);
  paperBehind(button, 'slip');
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

import * as THREE from 'three/webgpu';
import { Band } from '../../core/band';
import { Beckon } from '../../core/beckon';
import { framingDistance } from '../../core/camera';
import type { Ground, Spot } from '../../core/collide';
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
import { Trifle } from '../../core/trifle';
import { WalkHint } from '../../core/walkHint';
import { followWay } from '../../core/way';
import { Ear } from '../../foley/ear';
import { Foley } from '../../foley/foley';
import { Footfall, footAt, type Foot } from '../../footsteps/footfall';
import { Steps } from '../../footsteps/steps';
import { chosenSteps } from '../../footsteps/styles';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { palette } from '../../light/palette';
import { Warmth } from '../../light/warmth';
import { tiptoe } from '../../music/songbook';
import { Hen } from '../../puppet/hen';
import { Puff } from '../../puppet/puff';
import { wickMumble } from '../../puppet/wickVoice';
import { PaperCard } from '../../story/card';
import { bedtime, caughtLines, warning } from '../../story/ditchLines';
import { NoiseCard } from '../../story/noiseCard';
import { Rescue } from '../../story/rescue';
import { card, rod } from '../craft';
import { buildScarecrow } from '../scarecrow';
import { Spray } from '../digging/spray';
import { cottonSnow, layCotton } from '../yard/cotton';
import { softShadow, Tracks } from '../yard/tracks';
import { Ditch } from './ditch';
import { ditchPlan, tinsPlan } from './ditchLayout';
import { Course } from './ditchLight';
import { DitchWick } from './ditchWick';
import { Tins } from './tins';

/**
 * Light in the ice and the pie tins, on a page of their own until the field is ready for them.
 * `Ditch` and `Tins` are meant to stay. The snow around them, the stand-in for the Owl and this page are not.
 */

const FOV = 34;
/** The same view as in the rough field, so that what works here works there. */
const VIEW = new THREE.Vector3(0, 0.56, 1).normalize();
const CLOSE = { halfWidth: 2.9, halfHeight: 2.9 };
const AHEAD = 1.9;
const START: Spot & { heading: number } = { x: 0, z: 0, heading: Math.PI };
const BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -21, maxZ: 1.6 };
/** Beyond this the middle of the field is too open for a light that moves, and after this many seconds the Owl has seen enough. */
const OPEN = { from: -6, sees: 1.8 };
/** Seconds beside buried ice before a slip says how to scratch. */
const LEARNS = 5;
/** And that the Owl's last words hang in the air. */
const READS = 2.8;
/** Test machines draw slowly, so tests draw only some of the ticks. As in main.ts. */
const TEST_DRAW_EVERY = 5;

export interface IceState {
  frame: number;
  maude: { x: number; z: number; holding: string | null; on: string | null; scratching: boolean };
  /** How far the light has run, how long the ditch is, and what stops it. */
  light: { to: number; long: number; stoppedBy: string | null };
  /** Pecks each tin still needs, which one is wrong, and how often the wind has pointed one out. */
  tins: { off: number[]; wrong: number | null; stirred: number; arrived: boolean };
  wick: string[];
  caught: number;
  warmth: number;
  noises: string[];
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __ice?: { state(): IceState; skip(seconds: number): void; stand(x: number, z: number, heading?: number): void; pause(on: boolean): void };
  }
}

function buildScene(scarecrow: Spot): { scene: THREE.Scene; moon: THREE.DirectionalLight } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.nightHaze);
  scene.fog = new THREE.Fog(palette.nightHaze, 12, 40);
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.2));
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.35);
  moon.position.set(5, 8, 8);
  scene.add(moon);
  const shape = new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, 0, -20);
  layCotton(shape);
  shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3).fill(0.86), 3));
  scene.add(new THREE.Mesh(shape, cottonSnow()));

  const rand = seeded(733);
  const course = new Course(ditchPlan.course);
  const stubs: { x: number; z: number; tall: number }[] = [];
  for (let z = 1.2; z > -26; z -= 1.5) for (let x = -11; x < 11; x += 0.42) {
    const spot = { x: x + (rand() - 0.5) * 0.2, z: z + (rand() - 0.5) * 0.25 };
    const inTheWay = course.nearest(spot).away < 1.5 || Math.hypot(spot.x - scarecrow.x - 0.6, spot.z - scarecrow.z - 0.8) < 3.4 || Math.hypot(spot.x, spot.z) < 0.8;
    if (rand() > 0.2 && !inTheWay) stubs.push({ ...spot, tall: 0.16 + rand() * 0.22 });
  }
  const corn = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.028, 1, 6).translate(0, 0.5, 0), card(palette.farWood), stubs.length);
  const stick = new THREE.Object3D();
  stubs.forEach(({ x, z, tall }, i) => {
    stick.position.set(x, -0.04, z);
    stick.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
    stick.scale.set(1, tall, 1);
    stick.updateMatrix();
    corn.setMatrixAt(i, stick.matrix);
  });
  corn.frustumCulled = false;
  scene.add(corn);
  return { scene, moon };
}

/** Cut from card in a minute, to hold the branch until the real Owl arrives. `sleep` shuts its eyes. */
function standInOwl(perch: THREE.Vector3): { group: THREE.Group; sleep(): void } {
  const group = new THREE.Group();
  const cut = (points: [number, number][], color: number, z: number) => {
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.02, bevelEnabled: false });
    const mesh = new THREE.Mesh(shape, card(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  cut([[-0.24, 0], [0.24, 0], [0.33, 0.3], [0.29, 0.66], [0.3, 0.92], [0.15, 0.8], [-0.15, 0.8], [-0.3, 0.92], [-0.29, 0.66], [-0.33, 0.3]], palette.farWood, 0);
  cut([[-0.14, 0.03], [0.14, 0.03], [0.17, 0.3], [0, 0.42], [-0.17, 0.3]], palette.farSnow, 0.025);
  cut([[-0.05, 0.57], [0.05, 0.57], [0, 0.45]], palette.pumpkin, 0.05);
  const eyes = [-1, 1].map((side) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), card(palette.farSnow));
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.05, 18), card(palette.shade));
    const lid = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 18, 1, Math.PI * 1.1, Math.PI * 0.8), card(palette.shade));
    for (const [i, piece] of [disc, pupil, lid].entries()) {
      piece.position.set(side * 0.125, 0.62 + (piece === lid ? 0.05 : 0), 0.03 + i * 0.006);
      group.add(piece);
    }
    lid.visible = false;
    return { pupil, lid };
  });
  group.position.copy(perch).add(new THREE.Vector3(0, -0.35, 0.1));
  group.rotation.y = -0.25;
  return { group, sleep: () => {
    for (const { pupil, lid } of eyes) [pupil.visible, lid.visible] = [false, true];
    group.rotation.z = 0.09;
  } };
}

/** A dead tree with one branch fit for an Owl. */
function perchTree(perch: THREE.Vector3): THREE.Group {
  const tree = new THREE.Group();
  const bark = card(palette.farWood);
  const limb = (long: number, thick: number, at: [number, number, number], lean: number) => {
    const piece = rod(long, thick, bark);
    piece.position.set(...at);
    piece.rotation.z = lean;
    tree.add(piece);
  };
  limb(perch.y + 0.5, 0.13, [0.85, perch.y / 2 + 0.1, 0], 0.07);
  limb(1.5, 0.07, [0.1, perch.y - 0.42, 0], Math.PI / 2 - 0.08);
  limb(1.2, 0.07, [1.2, perch.y + 0.55, 0], -0.5);
  const shadow = softShadow();
  shadow.position.set(0.93, 0.02, 0);
  shadow.scale.setScalar(0.5);
  tree.add(shadow);
  tree.position.set(perch.x, 0, perch.z);
  return tree;
}

async function start(): Promise<void> {
  const params = readParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const sound = new Sound(window);
  const foley = new Foley(sound);
  const ear = new Ear((name) => foley.play(name));
  const mumble = () => sound.play('wickMumble', wickMumble);
  sound.prepare('wickMumble', wickMumble);
  const band = new Band(sound);
  band.learn([tiptoe]);
  band.play(tiptoe);

  const ditch = new Ditch(ditchPlan);
  const end = ditchPlan.course.at(-1)!;
  // He stands so that the light leaves the ice where his tins expect it.
  const foot: Spot = { x: end.x - tinsPlan.from.x, z: end.z - tinsPlan.from.z };
  const { scene, moon } = buildScene(foot);
  const moonlight = moon.intensity;
  const tins: Tins = new Tins(tinsPlan, foot, 0, () => maude.state().y);
  const owl = standInOwl(tins.perch);
  const scarecrow = buildScarecrow(1.7);
  scarecrow.position.set(foot.x, 0, foot.z);
  const under = softShadow();
  under.position.set(foot.x, 0.02, foot.z);
  under.scale.setScalar(0.6);
  scene.add(ditch.group, ditch.strawGroup, tins.group, scarecrow, under, perchTree(tins.perch), owl.group);

  const post = { kind: 'circle' as const, ...foot, radius: 0.3 };
  const ground: Ground = {
    bounds: BOUNDS,
    solids: [...ditch.solids, post, ...tins.solids],
    height: (spot) => ditch.height(spot),
    outdoors: () => 1,
    perches: tins.perches,
  };
  const lantern = buildLantern({ position: [0, LANTERN_HEIGHT, 0], turn: 0.35 });
  scene.add(lantern.group, lantern.glow);

  const frost = new Frost(document.body);
  const wickCard = new PaperCard(document.body);
  const owlCard = new PaperCard(document.body);
  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const trifles = [
    new Trifle({ name: 'bucket', gripHeight: 0.3, solid: tins.solids[0] }, () => foley.play('hollow')),
    new Trifle({ name: 'scarecrow', gripHeight: 0.6, solid: post }, () => foley.play('straw')),
  ];
  const maude: Hen = new Hen(START, ground, { x: 0, z: -1 }, [lantern.prop, ditch.straw], [...tins.fixtures, ...trifles]);
  maude.digsAt = ditch.digsAt;
  maude.bring(lantern.prop);
  scene.add(maude.puppet.root, maude.bounce);
  const wick = new DitchWick(lantern.prop, mumble);
  scene.add(wick.group);
  /** Clear ice takes no print, and rings a little. */
  const onIce = (spot: Spot) => {
    const { along, away } = ditch.course.nearest(spot);
    return away < 0.42 && ditch.light.deepAt(along) < 0.3;
  };
  const tracks = new Tracks((spot) => ditch.height(spot), (spot) => !onIce(spot));
  scene.add(tracks.group);
  const spray = new Spray((spot) => ditch.height(spot));
  scene.add(spray.group);
  const puff = new Puff(maude.puppet);
  const warmth = new Warmth();
  const steps = new Steps(sound, chosenSteps);
  const footfall = new Footfall(maude.travelled);
  const peckButton = new RoundButton(document.body, 'Peck', () => input.pressPeck(true), () => input.pressPeck(false));
  const hopButton = new RoundButton(document.body, 'Hop', () => input.hop());
  const beckon = new Beckon(document.body, lantern);
  const walkHint = new WalkHint(document.body);
  const scratchHint = new ScratchHint(document.body);
  const finish = new Finish(document.body);
  const zz = new NoiseCard(document.body, 'z z');
  const above = tins.perch.clone().add(new THREE.Vector3(0.45, 0.65, 0));

  /** Back to the near end, with the lantern. */
  const wake = () => {
    maude.stand(START, START.heading);
    if (maude.holding === null) maude.bring(lantern.prop);
    warmth.value = 1;
    seen = 0;
    follow.update(START, { x: 0, z: 0 }, 60);
  };
  const caught = new Rescue(document.body, wake, caughtLines);
  const frozen = new Rescue(document.body, wake);

  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, mumble);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  const follow = new Follow(START, 0.6, { minX: -2, maxX: foot.x + 1.5, minZ: foot.z + 0.2 + AHEAD, maxZ: 0 });
  let distance = 1;
  /** How far back it stands for all of the tins, and how much of the way there it is. */
  let stageDistance = 1;
  let staged = 0;
  function resize(): void {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    distance = framingDistance({ ...CLOSE, fov: FOV, aspect: camera.aspect });
    stageDistance = Math.max(distance, framingDistance({ halfWidth: tinsPlan.stage.halfWidth, halfHeight: CLOSE.halfHeight, fov: FOV, aspect: camera.aspect }));
    camera.updateProjectionMatrix();
    Object.assign(scene.fog as THREE.Fog, { near: stageDistance + 5, far: stageDistance + 30 });
  }
  function placeCamera(): void {
    const target = follow.target.clone();
    target.z -= AHEAD;
    camera.position.copy(target).addScaledVector(VIEW, THREE.MathUtils.lerp(distance, stageDistance, staged));
    camera.lookAt(target);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  const speech = new THREE.Vector3();
  let seconds = 0;
  /** How long the Owl has watched a light on the move out there. */
  let seen = 0;
  let ran = 0;
  let stirred = 0;
  let frame = 0;
  let tick = 0;
  let paused = false;

  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    seconds += step;
    const busy = caught.busy || frozen.busy;
    const [peck, hop] = [input.takePeck(), input.takeHop()];
    for (const trifle of trifles) trifle.update(maude.motion.spot);
    const push = busy ? { x: 0, y: 0 } : input.push();
    tins.turned = null;
    maude.update(push, step, peck && !busy, hop && !busy, input.peckHeld && !busy);
    const { spot, velocity, heading } = maude.motion;
    const { holding } = maude;
    const carrying = holding === lantern.prop.name;

    const kick = maude.takeKick();
    if (kick) {
      const snowy = ditch.kick(kick.spot);
      if (snowy) scratchHint.learned = true;
      const bare = !snowy && onIce(kick.spot);
      foley.play(bare ? 'scratchBoards' : 'scratchSnow');
      if (!bare) spray.throw(kick, 'snow');
    }
    const pulled = ditch.solids.length > 0;
    const level = params.test ? 1 : flicker(seconds * 1.3 + 40);
    ditch.update(lantern.prop, holding, step, level);
    if (pulled && ditch.solids.length === 0) ground.solids.splice(ground.solids.findIndex((one) => one.kind === 'circle' && one.radius === ditch.straw.radius), 1);
    tins.update(ditch.light.through, step, level);
    wick.update(spot, lantern.prop, ditch, step);

    // A stand-in for the Owl, for as long as it takes to put the light down.
    const exposed = carrying && spot.z < OPEN.from && Math.hypot(velocity.x, velocity.z) > 0.3;
    if (!busy) seen = Math.max(0, seen + (exposed ? step : -step * 0.6));
    if (seen > OPEN.sees && !busy) {
      wick.hush();
      caught.start();
    }
    if (!busy) warmth.update({ heated: false, lantern: Math.hypot(spot.x - lantern.prop.spot.x, spot.z - lantern.prop.spot.z) < 2.2 || ditch.warms(spot) || (tins.beams.length > 0 && Math.hypot(spot.x - foot.x, spot.z - foot.z) < 3.5), sheltered: false }, step);
    if (warmth.frozen) frozen.start();
    caught.update(step);
    frozen.update(step);

    band.update(busy, seen > 0.2 ? 0 : warmth.value);
    moon.intensity = THREE.MathUtils.damp(moon.intensity, seen > 0.2 ? moonlight * 0.35 : moonlight, 4, step);
    spray.update(step);
    puff.update(warmth.chill, step);
    frost.update(warmth.chill);
    // Near the scarecrow it stands still, like a camera at a stage.
    const { at, amount } = tins.view(spot);
    staged = THREE.MathUtils.damp(staged, amount, 3, step);
    const looks = { x: THREE.MathUtils.lerp(spot.x, at.x, amount), z: THREE.MathUtils.lerp(spot.z, at.z + AHEAD, amount) };
    follow.update(looks, { x: velocity.x * (1 - amount), z: velocity.z * (1 - amount) }, step);
    placeCamera();
    tracks.update(spot, heading);
    land();
    lantern.flame.setLevel(level);
    walkHint.update(true, maude.travelled, step);
    scratchHint.update(ditch.light.glow > 0 && holding === null && ditch.digsAt(spot) !== null, step);
    peckButton.invite(maude.inReach !== null || maude.atFixture);
    hopButton.invite(maude.hopInReach(push) !== null);
    beckon.update(maude, camera, step);
    makeNoises();
    if (tins.arrived) {
      owl.sleep();
      finish.update(step);
    }
    zz.update(finish.asleep, above, camera);

    wickCard.show(busy ? null : wick.words);
    speech.copy(wick.speech).project(camera);
    wickCard.place(((speech.x + 1) / 2) * canvas.clientWidth, ((1 - speech.y) / 2) * canvas.clientHeight, -0.012);
    owlCard.show(finish.yawning ? bedtime : !busy && seen > 0.2 ? warning : null);
    // From above, unless it is sitting there.
    speech.copy(tins.perch).add(new THREE.Vector3(-0.3, 0.55, 0)).project(camera);
    const [x, y] = finish.yawning ? [(speech.x + 1) / 2, (1 - speech.y) / 2] : [0.62, 0.19];
    owlCard.place(canvas.clientWidth * x, canvas.clientHeight * y, -0.012);
  }

  function land(): void {
    const one = footfall.update(maude.travelled);
    const both = maude.takeLanding();
    if (maude.airborne || (!one && !both)) return;
    const { spot, heading } = maude.motion;
    const feet: Foot[] = both ? ['right', 'left'] : [one!];
    const surface = maude.perch?.surface ?? (onIce(spot) ? 'porch' : 'snow');
    if (both) steps.touchDown(surface);
    else steps.land(surface);
    if (maude.perch) return;
    for (const foot of feet) {
      const at = footAt(spot, heading, foot);
      if (!onIce(at)) tracks.press(at, heading, foot);
    }
  }

  function makeNoises(): void {
    foley.practise();
    const did = maude.takePeck();
    if (did === 'nothing') foley.play(onIce(maude.motion.spot) ? 'glass' : 'peckSnow');
    if (did === 'pickUp' || did === 'putDown') {
      const lamp = (did === 'pickUp' ? maude.holding : maude.lastHeld) === lantern.prop.name;
      foley.play(lamp ? (did === 'pickUp' ? 'lantern' : 'lanternDown') : 'straw');
    }
    if (tins.turned !== null) foley.play('tin');
    if (tins.stirred !== stirred) {
      stirred = tins.stirred;
      foley.play('tin');
    }
    ear.starts('flap', maude.airborne);
    ear.starts('prints', tins.arrived);
    // The light sets off again after having been stopped.
    const { to, glow } = ditch.light;
    if (glow > 0 && to > ran + 1.2) {
      foley.play('light');
      ran = ditch.course.long;
    }
    if (ditch.stoppedBy !== null) ran = Math.min(ran, to);
    if (glow === 0) ran = 0;
    if (ear.changes('wick', wick.words) && wick.words) foley.play('card');
  }

  // Draw everything once, seen or not, so the game never stops to build something that comes into view.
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
  window.__ice = {
    state: () => {
      const { x, z, holding, on, scratching } = maude.state();
      return {
        frame,
        maude: { x, z, holding, on, scratching },
        light: { to: ditch.light.glow > 0 ? ditch.light.to : 0, long: ditch.course.long, stoppedBy: ditch.stoppedBy },
        tins: { off: tins.off, wrong: tins.wrong, stirred: tins.stirred, arrived: tins.arrived },
        wick: wick.words?.lines.slice() ?? [],
        caught: caught.times,
        warmth: warmth.value,
        noises: [...foley.heard],
      };
    },
    skip: (time) => {
      for (let left = time; left > 1e-6; left -= 1 / 60) play(1 / 60);
    },
    pause: (on) => {
      paused = on;
    },
    stand: (x, z, heading = Math.PI) => {
      maude.stand({ x, z }, heading);
      follow.update({ x, z }, { x: 0, z: 0 }, 60);
    },
  };
}

/** Says how to scratch, to a player who stands beside buried ice and has not found out alone. */
class ScratchHint {
  learned = false;
  private readonly slip = document.createElement('p');
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip.className = 'walk-hint';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    followWay((way) => (this.slip.textContent = way === 'touch' ? 'Hold Peck to scratch' : 'Hold E to scratch'));
  }

  update(here: boolean, seconds: number): void {
    if (here) this.waited += seconds;
    this.slip.hidden = this.learned || !here || this.waited < LEARNS;
  }
}

/** The slip at the end, with a way to go again. */
class Finish {
  private readonly slip = document.createElement('div');
  private waited = 0;

  constructor(parent: HTMLElement) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'Fast asleep.';
    const small = document.createElement('small');
    small.textContent = 'This Owl is a stand-in. The real one comes later.';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag';
    button.style.cssText = 'display: block; margin: 12px auto 0; font-size: 20px';
    button.textContent = 'Play again';
    button.addEventListener('click', () => location.reload());
    this.slip.append(title, small, button);
    this.slip.hidden = true;
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    paperBehind(button, 'slip');
  }

  update(seconds: number): void {
    this.waited += seconds;
    this.slip.hidden = this.waited < READS + 1.4;
  }

  /** The Owl has noticed the time, and then it is gone. */
  get yawning(): boolean {
    return this.waited > 0 && this.waited < READS;
  }

  get asleep(): boolean {
    return this.waited >= READS;
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

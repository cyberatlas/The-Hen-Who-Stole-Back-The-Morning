import * as THREE from 'three/webgpu';
import { Band } from '../../core/band';
import type { Fixture } from '../../core/beak';
import { framingDistance } from '../../core/camera';
import type { Ground } from '../../core/collide';
import { Follow } from '../../core/follow';
import { Input } from '../../core/input';
import { frameSeconds } from '../../core/loop';
import { paperBehind } from '../../core/paper';
import { readParams } from '../../core/params';
import { RoundButton } from '../../core/roundButton';
import { Sound } from '../../core/sound';
import { addSoundTag } from '../../core/soundTag';
import { keepPageStill } from '../../core/still';
import { WalkHint } from '../../core/walkHint';
import { followWay } from '../../core/way';
import { Foley } from '../../foley/foley';
import { Footfall, footAt, type Foot } from '../../footsteps/footfall';
import { Steps } from '../../footsteps/steps';
import { chosenSteps } from '../../footsteps/styles';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { tiptoe } from '../../music/songbook';
import { gooseHonk } from '../../puppet/gooseVoice';
import { Hen } from '../../puppet/hen';
import { brantCarries, brantLines, brantLuggage } from '../../story/brantLines';
import { PaperCard } from '../../story/card';
import type { CardText } from '../../story/performance';
import { Rescue } from '../../story/rescue';
import { Talk } from '../../story/talk';
import { Tracks } from '../yard/tracks';
import { Goose } from './goose';
import { heightAt, ICE, landAt, lands, perches, SNOW, start, under, type Land } from './layout';
import { buildCreekScene } from './scene';
import { Slide, towardsLight } from './slide';

/**
 * A rough try of the frozen creek, on a page of its own. It answers one question: is it
 * fun to send the light over the ice and then flutter to it? The shapes and this page are
 * to be replaced. The rules are in slide.ts and in puppet/hop.ts.
 */

const FOV = 34;
const VIEW = new THREE.Vector3(0, 0.52, 1).normalize();
/** How much stays in view and how far ahead the camera looks: on foot, and up high with a jump to judge. */
const SHOTS = { foot: { size: 2.9, ahead: 1.9 }, high: { size: 3.7, ahead: 3.1 } };
/** How far in front of her the lantern meets the ice as she sends it off. */
const SENDS = 1;
/** Test machines draw slowly, so tests draw only some of the ticks. As in main.ts. */
const TEST_DRAW_EVERY = 5;
/** Seconds that the slip about the dark stays, and until it is clear that the lantern won't be coming back by itself. */
const DARK = 3.2;
const LOST = 4;
/** A look down through the ice: how near, and how much of the glide is slowed. */
const LOOKS = { near: 2.6, slow: 0.5 };

export interface CreekState {
  frame: number;
  maude: { x: number; y: number; z: number; holding: string | null; on: string | null; fluttering: boolean };
  land: string | null;
  lantern: { x: number; z: number; sliding: boolean; bounces: number };
  caught: number;
  words: string[];
  slip: string;
  done: boolean;
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __creek?: { state(): CreekState; skip(seconds: number): void; stand(x: number, z: number): void; pause(on: boolean): void; draw(): void };
  }
}

async function begin(): Promise<void> {
  const params = readParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;

  const scene = buildCreekScene();
  const goose = new Goose();
  const lantern = buildLantern({ position: [start.x, SNOW + LANTERN_HEIGHT, start.z - 1], turn: 0.35 });
  const lamp = lantern.flame.light;
  lamp.distance = 7;
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.camera.near = 0.05;
  lamp.shadow.bias = -0.004;
  lamp.shadow.normalBias = 0.03;
  scene.add(goose.group, lantern.group, lantern.glow);

  const sound = new Sound(window);
  const foley = new Foley(sound);
  const steps = new Steps(sound, chosenSteps);
  const band = new Band(sound);
  band.learn([tiptoe]);
  band.play(tiptoe);
  sound.prepare('gooseHonk', gooseHonk);

  let land: Land = lands[0];
  let slide: Slide | null = null;
  /** What has been said and done in this go. */
  const once = new Set<string>();
  let dark = 0;
  let stranded = 0;
  let arrived: number | null = null;

  const talk = new Talk(() => foley.play('card'));
  const say = (cards: readonly CardText[]) => {
    talk.hush();
    talk.say(cards);
    sound.playOver('gooseHonk', gooseHonk);
  };
  const first = (what: keyof typeof brantLines) => {
    if (once.has(what)) return false;
    once.add(what);
    say(brantLines[what]);
    return true;
  };

  const ground: Ground = {
    bounds: { ...lands[0].edges },
    solids: perches.map(({ solid }) => solid),
    height: heightAt,
    outdoors: () => 1,
    perches,
    air: {
      leaves: (from, way, pushed) => {
        if (maude.holding) return { how: 'drops', way };
        const there = towardsLight(from, way, prop.left && !slide ? prop.spot : null, pushed);
        if (there === null) return { how: 'stays', way };
        foley.play('flap');
        // Only pressing Hop takes her to the light. Pushing as well lets the player choose the line.
        return { how: 'flutters', way: pushed ? way : there };
      },
      stays: () => (dark = DARK),
      lands: (spot) => {
        const next = landAt(spot, 0.12);
        // Wide enough that she stays where she fell until he comes for her.
        Object.assign(ground.bounds, next?.edges ?? { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
        if (!next) {
          caught.start(maude.holding ? brantLuggage : null);
          sound.playOver('gooseHonk', gooseHonk);
        } else if (next !== land) {
          land = next;
          goose.goTo(land);
          stranded = 0;
          if (land.name === 'lodge') first('air');
          else if (land.name === 'duck house') first('again');
        }
      },
    },
  };

  const { prop } = lantern;
  /** The edge of the ice, wherever she is about to put the lantern on it. */
  const edge = { spot: { x: 0, z: 0 }, ready: false };
  const sends: Fixture = {
    spot: edge.spot, gripHeight: 0, reach: SENDS + 0.1,
    answers: (holding) => holding === prop && edge.ready,
    peck: () => {
      prop.putDown(edge.spot, ICE);
      slide = new Slide(edge.spot, maude.motion.heading);
      once.add('sent');
      stranded = 0;
      foley.play('glass');
      return true;
    },
  };
  const colonel: Fixture = {
    spot: goose.spot, gripHeight: 0.7, reach: 1.75,
    answers: (holding) => holding === null && land.name !== 'far bank',
    peck: () => {
      if (reachable() || slide) say([brantLines.nothing[once.has('told') ? 1 : 0]]);
      else fetch();
      if (once.has('told')) once.delete('told');
      else once.add('told');
      return false;
    },
  };
  /** She can walk up to the lantern from where she is, or has it. */
  const reachable = () => !prop.left || landAt(prop.spot, 0.5) === land;
  /** Out ahead, where it may still be meant to be. */
  const ahead = () => prop.spot.z < land.edges.minZ - 0.5;
  const fetch = () => {
    slide = null;
    maude.bring(prop);
    say(brantLines.lost);
  };

  const maude: Hen = new Hen(start, ground, { x: 0, z: -1 }, [prop], [sends, colonel]);
  prop.takeable = () => !slide;
  scene.add(maude.puppet.root, maude.bounce);
  const tracks = new Tracks(heightAt, (spot) => landAt(spot) !== null);
  scene.add(tracks.group);
  const footfall = new Footfall(maude.travelled);
  maude.bring(prop);

  const card = new PaperCard(document.body);
  const slip = new Slip(document.body);
  const walkHint = new WalkHint(document.body);
  const caught = new Rescue(document.body, () => {
    maude.stand(land.safe, Math.PI);
    Object.assign(ground.bounds, land.edges);
    goose.stand(land);
    camera.settle();
  }, brantCarries);

  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const peckButton = new RoundButton(document.body, 'Peck', () => input.pressPeck(true), () => input.pressPeck(false));
  const hopButton = new RoundButton(document.body, 'Hop', () => input.pressHop(true), () => input.pressHop(false));
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => sound.play('gooseHonk', gooseHonk));

  const end = new End(document.body, () => {
    once.clear();
    talk.hush();
    slide = arrived = null;
    dark = stranded = 0;
    land = lands[0];
    Object.assign(ground.bounds, land.edges);
    maude.stand(start, start.heading);
    if (!maude.holding) maude.bring(prop);
    goose.stand(land);
    camera.settle();
    end.hide();
  });

  const camera = new Camera(() => maude);
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.lens.aspect = width / height;
    camera.lens.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(canvas);
  camera.settle();

  let time = 0;
  /** Moves everything on by a moment, without drawing it. */
  function play(real: number): void {
    // Over the lantern in the ice, time takes a breath with her.
    const over = maude.fluttering && Math.hypot(maude.motion.spot.x - under.x, maude.motion.spot.z - under.z) < LOOKS.near;
    const step = over ? real * LOOKS.slow : real;
    time += real;
    foley.practise();
    const busy = caught.busy;
    const [peck, hop] = [input.takePeck(), input.takeHop()];
    const push = busy ? { x: 0, y: 0 } : input.push();
    if (!maude.state().pecking) {
      const { spot, heading } = maude.motion;
      Object.assign(edge.spot, { x: spot.x + Math.sin(heading) * SENDS, z: spot.z + Math.cos(heading) * SENDS });
      edge.ready = !maude.perch && !maude.airborne && !landAt(edge.spot);
    }
    maude.update(push, step, peck && !busy, hop && !busy, false, input.hopHeld);
    caught.update(real);

    if (slide) {
      const { bounces } = slide;
      slide.update(step);
      prop.slideTo(slide.spot);
      if (slide.bounces > bounces) foley.play('hollow');
      if (slide.over) {
        slide = null;
        foley.play('lanternDown');
      } else if (Math.hypot(slide.spot.x - goose.spot.x, slide.spot.z - goose.spot.z) < 4 && slide.speed < 5) first('lamp');
    }

    const { spot, heading, velocity } = maude.motion;
    // He has the first word, once she comes near his ice.
    if (land === lands[0] && spot.z < -0.7) first('hello');
    stranded = !busy && !slide && !maude.airborne && !reachable() ? stranded + real : 0;
    // Behind her it is no use to anybody, so he brings it.
    if (stranded > 1.5 && !ahead() && land.name !== 'far bank') fetch();
    if (land.name === 'far bank' && !maude.airborne && !busy) {
      if (arrived === null) say(brantLines.far);
      const before = arrived ?? 0;
      arrived = before + real;
      if (before < 7.6 && arrived >= 7.6) end.show(caught.times);
    }
    talk.update(real);
    goose.update(spot, talk.words !== null, real);
    band.update(busy, 1);
    lantern.flame.setLevel(params.test ? 1 : flicker(time * 1.3 + 40));
    camera.update(real);

    tracks.update(spot, heading);
    const one = footfall.update(maude.travelled);
    const both = maude.takeLanding();
    if (!maude.airborne && (one || both)) {
      const surface = maude.perch?.surface ?? (landAt(spot) ? 'snow' : 'porch');
      if (both) steps.touchDown(surface);
      else steps.land(surface);
      if (!maude.perch) for (const foot of (both ? ['right', 'left'] : [one!]) as Foot[]) tracks.press(footAt(spot, heading, foot), heading, foot);
    }
    const did = maude.takePeck();
    if (did === 'pickUp') foley.play('lantern');
    else if (did === 'putDown') foley.play('lanternDown');
    else if (did === 'nothing') foley.play('peckSnow');

    dark = Math.max(0, dark - real);
    const high = maude.perch?.high ?? false;
    const still = Math.hypot(velocity.x, velocity.z) < 0.3;
    const lit = high && towardsLight(spot, Math.PI, prop.left && !slide ? prop.spot : null) !== null;
    walkHint.update(true, maude.travelled, real);
    slip.show(busy || arrived !== null || maude.travelled < 0.5 || maude.airborne ? null
      : dark > 0 ? 'dark'
        : high && maude.holding ? 'full'
          : lit && !once.has('again') ? 'flutter'
            : maude.holding && edge.ready && !once.has('sent') ? 'send'
              : !maude.holding && maude.inReach && still && !once.has('sent') ? 'lantern'
                : stranded > LOST && !high && !lights() ? 'lost' : null);
    peckButton.invite(maude.inReach !== null || maude.atFixture);
    hopButton.invite(maude.hopInReach(push) !== null || lit);

    card.show(busy ? null : talk.words);
    const at = goose.bill.clone().project(camera.lens);
    card.place(((at.x + 1) / 2) * canvas.clientWidth, ((1 - at.y) / 2) * canvas.clientHeight, -0.012);
  }
  /** The lantern shows some way on from where she is. */
  const lights = () => perches.some(({ x, z, high }) => high && landAt({ x, z }, 0.4) === land && towardsLight({ x, z }, Math.PI, prop.spot) !== null);

  // Draw everything once, seen or not, or the game stops as she first looks that way.
  const unseen: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (object.frustumCulled) unseen.push(object);
    object.frustumCulled = false;
  });
  renderer.render(scene, camera.lens);
  for (const object of unseen) object.frustumCulled = true;

  let [previous, frame, tick, paused] = [performance.now(), 0, 0, false];
  const draw = () => {
    renderer.render(scene, camera.lens);
    frame += 1;
  };
  renderer.setAnimationLoop((now: number) => {
    const step = frameSeconds(now, previous);
    previous = now;
    if (paused) return;
    play(step);
    tick += 1;
    if (params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    draw();
  });

  if (!params.test) return;
  window.__creek = {
    state: () => {
      const { x, y, z, holding, on } = maude.state();
      return {
        frame, maude: { x, y, z, holding, on, fluttering: maude.fluttering }, land: landAt(maude.motion.spot)?.name ?? null,
        lantern: { ...prop.spot, sliding: slide !== null, bounces: slide?.bounces ?? 0 },
        caught: caught.times, words: talk.words?.lines.slice() ?? [], slip: slip.text, done: end.showing,
      };
    },
    skip: (seconds) => {
      for (let left = seconds; left > 1e-6; left -= 1 / 60) play(1 / 60);
    },
    pause: (on) => {
      paused = on;
    },
    draw,
    stand: (x, z) => {
      maude.stand({ x, z }, Math.PI);
      camera.settle();
    },
  };
}

/** Behind her and above, as in the field. Up high it steps back, so that the light she aims for is in the picture. */
class Camera {
  readonly lens = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  private readonly follow = new Follow(start, 0.5, { minX: -2.6, maxX: 2.6, minZ: -26, maxZ: 0 });
  private wide = 0;

  constructor(private readonly maude: () => Hen) {}

  update(seconds: number): void {
    const maude = this.maude();
    const { spot, velocity } = maude.motion;
    const wanted = maude.fluttering || maude.perch?.high ? 1 : 0;
    this.wide = seconds > 10 ? wanted : THREE.MathUtils.damp(this.wide, wanted, 2.6, seconds);
    const size = THREE.MathUtils.lerp(SHOTS.foot.size, SHOTS.high.size, this.wide);
    const ahead = THREE.MathUtils.lerp(SHOTS.foot.ahead, SHOTS.high.ahead, this.wide);
    // She flies faster than she walks, and it would run on ahead of her.
    const lead = maude.airborne ? 0.4 : 1;
    this.follow.update({ x: spot.x, z: spot.z - ahead }, { x: velocity.x * lead, z: velocity.z * lead }, seconds, (maude.state().y - SNOW) * 0.35);
    const distance = framingDistance({ halfWidth: size, halfHeight: size, fov: FOV, aspect: this.lens.aspect });
    this.lens.position.copy(this.follow.target).addScaledVector(VIEW, distance);
    this.lens.lookAt(this.follow.target);
    this.lens.updateMatrixWorld();
  }

  settle(): void {
    this.update(60);
  }
}

/** Plain words for a rough try: the game itself would leave most of this to Wick. */
const SLIPS = {
  lantern: { touch: 'Peck to pick up the lantern', keyboard: 'E to pick up the lantern' },
  send: { touch: 'Peck to put it on the ice', keyboard: 'E to put it on the ice' },
  flutter: { touch: 'Hop, and hold it to flutter', keyboard: 'Space, and hold it to flutter' },
  dark: { touch: 'Too dark to jump. She wants a light out there.', keyboard: 'Too dark to jump. She wants a light out there.' },
  full: { touch: 'No hen flies with a full beak.', keyboard: 'No hen flies with a full beak.' },
  lost: { touch: 'The goose keeps lost property. Peck him.', keyboard: 'The goose keeps lost property. Peck him.' },
};

class Slip {
  private readonly element = document.createElement('p');
  private what: keyof typeof SLIPS | null = null;
  private by: 'touch' | 'keyboard' = 'touch';

  constructor(parent: HTMLElement) {
    this.element.className = 'walk-hint';
    this.element.setAttribute('role', 'status');
    this.element.hidden = true;
    parent.append(this.element);
    paperBehind(this.element, 'slip');
    followWay((way) => {
      this.by = way === 'touch' ? 'touch' : 'keyboard';
      this.write();
    });
  }

  get text(): string {
    return this.what ? SLIPS[this.what][this.by] : '';
  }

  show(what: keyof typeof SLIPS | null): void {
    if (what === this.what) return;
    this.what = what;
    this.write();
  }

  private write(): void {
    this.element.hidden = this.what === null;
    if (this.what) this.element.textContent = this.text;
  }
}

/** The slip on the far bank, with a way to go again. */
class End {
  private readonly slip = document.createElement('div');
  private readonly score = document.createElement('span');

  constructor(parent: HTMLElement, again: () => void) {
    this.slip.className = 'chapter-end';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'The far bank';
    const buttons = document.createElement('div');
    buttons.className = 'choices';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag';
    button.textContent = 'Cross again';
    button.addEventListener('click', () => {
      button.blur();
      again();
    });
    buttons.append(button);
    this.slip.append(title, this.score, buttons);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    paperBehind(button, 'slip');
    this.hide();
  }

  get showing(): boolean {
    return !this.slip.hidden;
  }

  show(caught: number): void {
    this.score.textContent = caught === 0 ? 'She never once touched the ice.' : `The Colonel carried her back ${caught === 1 ? 'once' : `${caught} times`}.`;
    this.slip.hidden = false;
  }

  hide(): void {
    this.slip.hidden = true;
  }
}

begin().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

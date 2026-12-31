import * as THREE from 'three/webgpu';
import { Band } from '../../core/band';
import { Input } from '../../core/input';
import { frameSeconds } from '../../core/loop';
import { paperBehind } from '../../core/paper';
import { readParams } from '../../core/params';
import { RoundButton } from '../../core/roundButton';
import { Sound } from '../../core/sound';
import { addSoundTag } from '../../core/soundTag';
import { keepPageStill } from '../../core/still';
import { addTestTag } from '../../core/testTag';
import { followWay } from '../../core/way';
import { Foley } from '../../foley/foley';
import type { NoiseName } from '../../foley/noises';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { snowBoots } from '../../music/songbook';
import { auntieVoice } from '../../puppet/auntieVoice';
import { buildReginald, ROOSTER_HEIGHT } from '../../puppet/reginald';
import { reginaldPose, setPose } from '../../puppet/reginaldPoses';
import { voice as reginaldVoice } from '../../puppet/reginaldVoice';
import { Stepper } from '../../puppet/stepper';
import { PaperCard } from '../../story/card';
import { howMany, inventory, sledLines, verdict, type SledCard } from '../../story/sledLines';
import { Talk } from '../../story/talk';
import { softShadow } from '../yard/tracks';
import { ground, LENGTH, middle, obstacles, things, type Kind } from './course';
import { Hiss, notes, thunked, whumped } from './noises';
import { pilot } from './pilot';
import { Groove, Powder } from './powder';
import { Rider } from './rider';
import { Run } from './run';
import { place, Slope } from './slope';
import { heapTop, Tower } from './tower';

/**
 * A rough try of the first minigame, on a page of its own: Maude goes down a slope on a
 * grain scoop, which scoops. The rules are in run.ts, and the slope itself is in course.ts.
 */

const REGINALD_TALL = 1.55;
/** Test machines draw slowly, so tests draw only some of the ticks. As in main.ts. */
const TEST_DRAW_EVERY = 5;
/** What each thing sounds like as it lands on the others. */
const lands: Partial<Record<Kind, NoiseName>> = {
  potato: 'potato', boot: 'rubber', cabbage: 'straw', doorknob: 'glass', bucket: 'tin', sock: 'settle', pumpkin: 'pumpkin', snowman: 'slump',
  teapot: 'glass', reel: 'hollow', pearl: 'flap', pie: 'tin', tire: 'rubber', book: 'hollow',
};

export interface SledState {
  frame: number;
  s: number;
  x: number;
  height: number;
  speed: number;
  going: boolean;
  over: boolean;
  load: string[];
  spinning: boolean;
  ended: boolean;
  words: string[];
  slip: string;
  /** What the last picture took to draw. */
  drawn: { calls: number; triangles: number };
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __sled?: { state(): SledState; skip(seconds: number): void; pause(on: boolean): void; draw(): void; steer(byItself: boolean): void };
  }
}

async function start(): Promise<void> {
  const params = readParams(location.search, location.pathname);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const slope = new Slope();
  const { scene } = slope;
  const sound = new Sound(window);
  const foley = new Foley(sound);
  const hiss = new Hiss(sound);
  const band = new Band(sound);
  band.learn([snowBoots]);
  band.play(snowBoots);

  let run = new Run();
  const rider = new Rider();
  const tower = new Tower();
  const powder = new Powder();
  const groove = new Groove(ground);
  const shadow = softShadow();
  scene.add(rider.group, tower.group, powder.group, groove.mesh, shadow);
  // Her lantern goes first, on the handle, and lights the way.
  const lantern = buildLantern({ position: [0, 0, 0], turn: 0 });
  lantern.flame.light.distance = 9;
  lantern.flame.light.decay = 1.3;
  scene.add(lantern.group, lantern.glow);
  const bounce = new THREE.PointLight(0xffb794, 1.1, 3.4, 1.4);
  scene.add(bounce);

  const rooster = buildReginald();
  rooster.root.scale.setScalar(REGINALD_TALL / ROOSTER_HEIGHT);
  const perch = place(LENGTH + 0.5, 3.35, -0.03);
  rooster.root.position.copy(perch);
  rooster.root.rotation.y = -0.45;
  const under = softShadow();
  under.position.copy(perch).add(new THREE.Vector3(0, 0.05, 0));
  under.scale.set(0.6, 1, 0.5);
  scene.add(rooster.root, under);

  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const card = new PaperCard(document.body);
  const slip = new Slip(document.body);
  const hopButton = new RoundButton(document.body, 'Hop', () => input.hop());
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => sound.play('auntie-pearl', auntieVoice('pearl')));
  if (params.preview) addTestTag(corner, import.meta.env.VITE_BUILD ?? 'none');
  const voices: Record<SledCard['by'], [string, (rate: number) => Float32Array<ArrayBuffer>]> = {
    pearl: ['auntie-pearl', auntieVoice('pearl')], reginald: ['reginald-cluck', (rate) => reginaldVoice('cluck', rate)],
  };
  const talk = new Talk<SledCard>(() => {
    foley.play('card');
    sound.play(...voices[talk.words!.by]);
  });
  const unmade: [string, (rate: number) => Float32Array<ArrayBuffer>][] = [
    ['whump', whumped], ['thunk', thunked], ...notes.map((make, i): [string, typeof make] => [`note-${i}`, make]), ...Object.values(voices),
  ];
  const note = (n: number) => {
    const i = Math.min(n, notes.length - 1);
    sound.playOver(`note-${i}`, notes[i]);
  };

  let best = 0;
  let byItself = false;
  /** Seconds since she went into the heap, or null. */
  let ended: number | null = null;
  let counted = 0;
  let hopped = false;
  let shaken = 0;
  /** What she has run into, still trembling. */
  const wobbles = new Map<THREE.Object3D, number>();
  const said = new Set<string>();
  const once = (what: string, now: boolean, act: () => void) => {
    if (!now || said.has(what)) return;
    said.add(what);
    act();
  };
  const end = new End(document.body, again);

  function again(): void {
    run = new Run();
    rider.reset();
    tower.reset();
    groove.reset();
    slope.reset();
    talk.hush();
    said.clear();
    wobbles.clear();
    ended = null;
    counted = 0;
    lantern.group.visible = lantern.glow.visible = shadow.visible = true;
    end.hide();
    input.takeHop();
    view.tall = 0;
    aim(1000);
  }

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 160);
  const view = { x: 0, y: 0, z: 0, tall: 0, turn: 0, close: 0 };
  function resize(): void {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Held upright there is height to spare and width to find.
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.lerp(60, 44, (camera.aspect - 0.6) / 0.8), 40, 62);
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  /** Behind her and a little to the right, so that the tower never hides what is straight ahead. */
  function aim(seconds: number): void {
    const ease = (rate: number) => 1 - Math.exp(-seconds * rate);
    const { s, x, y } = run;
    view.tall += (run.tall - view.tall) * ease(1.6);
    view.close += ((ended === null ? 0 : 1) - view.close) * ease(1.7);
    view.x += (x * 0.85 + middle(s) * 0.15 - view.x) * ease(9);
    // Over a jump it follows her only partly, or the ground would seem to drop.
    const wanted = THREE.MathUtils.lerp(y, ground(x, s), 0.55);
    view.y += (wanted - view.y) * ease(11);
    view.z = -s;
    view.turn += ((middle(s + 7) - middle(s)) / 7 - view.turn) * ease(2.5);

    const upright = THREE.MathUtils.smoothstep(1.2 - camera.aspect, 0, 0.5);
    const back = 5 + upright * 1.1 + view.tall * 0.95;
    const angle = 0.3 - view.turn * 0.75;
    const looks = new THREE.Vector3(view.x + view.turn * 2.4, view.y + 0.85 + view.tall * 0.5, view.z - 2.4);
    const from = new THREE.Vector3(view.x + Math.sin(angle) * back, view.y + 1.95 + view.tall * 0.62, view.z + Math.cos(angle) * back);
    if (view.close > 0.001) {
      const tangent = Math.tan((camera.fov * Math.PI) / 360);
      const away = Math.max(4.1 / (tangent * camera.aspect), 3.25 / tangent);
      const foot = place(LENGTH, 0.35);
      const tilt = 0.2;
      // The slip lies along the top, so the picture sits low.
      const at = foot.clone().add(new THREE.Vector3(0, 1.05 + 0.85 * (1 - upright * 0.4), 0));
      const t = THREE.MathUtils.smoothstep(view.close, 0, 1);
      looks.lerp(at, t);
      from.lerp(at.clone().add(new THREE.Vector3(0.3, Math.sin(tilt) * away, Math.cos(tilt) * away)), t);
    }
    shaken = Math.max(0, shaken - seconds * 3);
    camera.position.copy(from);
    if (!params.test) camera.position.y += Math.sin(time * 70) * 0.035 * shaken;
    camera.lookAt(looks);
  }

  const swing = { at: 0, way: 0 };
  const hook = new THREE.Vector3();
  const roosterSteps = new Stepper();
  const steer = () => (byItself ? pilot(run) : { push: input.push().x, hop: input.takeHop() });
  let time = 0;
  let frame = 0;
  let tick = 0;
  let paused = false;

  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    time += step;
    const next = unmade.shift();
    if (next) sound.prepare(...next);
    else foley.practise();

    const { push, hop } = steer();
    if (ended !== null) {
      ended += step;
      if (hop && end.showing) {
        again();
        return;
      }
    }
    if (!run.going && (hop || Math.abs(push) > 0.3)) run.go();
    if (run.going && hop) hopped = true;
    const aside = run.aside;
    for (const news of run.update(push, hop, step)) tell(news);

    rider.update(run, step);
    // Lantern: it swings from the grip against every turn.
    rider.grip.getWorldPosition(hook);
    swing.way += (-swing.at * 60 - swing.way * 2.6 - (run.aside - aside) * 14) * step;
    swing.at = THREE.MathUtils.clamp(swing.at + swing.way * step, -0.9, 0.9);
    lantern.group.position.copy(hook);
    lantern.group.rotation.set(0, Math.PI, swing.at);
    const drop = LANTERN_HEIGHT - 0.155;
    lantern.glow.position.set(hook.x + Math.sin(swing.at) * drop, hook.y - Math.cos(swing.at) * drop, hook.z);
    lantern.flame.setLevel(params.test ? 1 : flicker(time * 1.3 + 40));

    const down = tower.update(run.load, rider.crown, run.lean, run.airborne, step);
    for (let i = 0; i < down; i++) {
      note(counted);
      foley.play(lands[things[run.load[counted]].kind] ?? 'hollow');
      counted += 1;
    }

    const floor = ground(run.x, run.s);
    shadow.position.set(run.x, floor + 0.035, -run.s);
    shadow.rotation.x = -0.2;
    // Smaller and fainter the higher she is, which says where she will land.
    const near = 1 / (1 + run.height * 0.55);
    shadow.scale.set(0.72 * near, 1, 0.95 * near);
    const moving = run.going && !run.over;
    groove.update(run.x, run.s, moving ? !run.airborne : false);
    const behind = new THREE.Vector3(run.x, floor, -run.s + 0.35);
    if (moving && !run.airborne && tick % 2 === 0) {
      const scrape = Math.abs(run.aside) / 6;
      powder.throw(behind.clone().add(new THREE.Vector3(Math.sign(run.aside) * 0.42 * Math.min(1, scrape * 4), 0, 0)), new THREE.Vector3(run.aside * 0.55, 0.7 + scrape * 1.3, -run.speed * 0.35), 0.5, scrape > 0.35 ? 2 : 1, 0.7 + scrape * 0.7);
    }
    const speed = THREE.MathUtils.clamp(run.speed / 11, 0, 1);
    hiss.update(moving && !run.airborne ? speed : 0, Math.min(1, Math.abs(run.aside) / 6));

    for (const [object, left] of wobbles) {
      wobbles.set(object, left - step);
      object.rotation.z = left > 0 ? Math.sin(left * 38) * 0.16 * left : 0;
      if (left <= 0) wobbles.delete(object);
    }

    if (ended !== null) finish(ended, step);
    bounce.position.set(run.x + 0.6, run.y + 1.25, -run.s + 1.5);
    if (ended !== null && ended > 1) bounce.position.copy(heapTop()).add(new THREE.Vector3(0.3, 0.9, 1.6));

    talk.update(step);
    const words = talk.words;
    tower.talking = words?.by === 'pearl';
    if (roosterSteps.tick(step) && run.s > LENGTH - 70) setPose(rooster, reginaldPose(null, roosterSteps.pose, false, words?.by === 'reginald'), roosterSteps.pose);
    band.update(ended !== null && ended < 0.7, 0.9);

    aim(step);
    slope.update(camera.position);
    powder.update(camera.position, step);

    const log = obstacles[0].s;
    slip.show(!run.going ? 'go' : run.s < 26 ? 'steer' : !hopped && run.s > log - 15 && run.s < log ? 'hop' : null);
    hopButton.invite(!run.going || end.showing || (!hopped && run.s > log - 9 && run.s < log));
    card.show(words);
    if (words) {
      const at = (words.by === 'pearl' ? tower.beak : perch.clone().add(new THREE.Vector3(0, REGINALD_TALL + 0.1, 0))).project(camera);
      card.place(((at.x + 1) / 2) * canvas.clientWidth, ((1 - at.y) / 2) * canvas.clientHeight, -0.012);
    }
  }

  function tell(news: ReturnType<Run['update']>[number]): void {
    const at = new THREE.Vector3(run.x, run.y + 0.1, -run.s);
    const aboard = (thing: number) => things[thing].kind === 'pearl';
    const lose = (loses: number[]) => {
      for (const thing of loses) tower.drop(thing, run.speed + 4, run.aside * 0.4 + run.lean * 4);
      if (loses.some(aboard)) {
        talk.hush();
        talk.say(sledLines.overboard);
      }
    };
    switch (news.what) {
      case 'takes': {
        const { kind } = things[news.thing];
        tower.take(news.thing);
        note(run.load.length - 1);
        foley.play(lands[kind] ?? 'hollow');
        if (kind === 'pearl') talk.say(sledLines.aboard);
        if (kind === 'snowman') {
          slope.snowmen.get(news.thing)!.scale.set(1.2, 0.3, 1.2);
          powder.throw(at.clone().add(new THREE.Vector3(0, 0.5, -0.5)), new THREE.Vector3(0, 2, -5), 3, 60, 1.7);
          shaken = 0.8;
        }
        break;
      }
      case 'spills':
        lose([news.thing]);
        foley.play('rattle');
        break;
      case 'bumps':
        lose(news.loses);
        rider.ashamed();
        sound.playOver('thunk', thunked);
        if (news.loses.length) foley.play('rattle');
        else foley.play('flap');
        wobbles.set(slope.obstacles[news.into], 0.8);
        powder.throw(at, new THREE.Vector3(0, 1.5, -3), 2, 26, 1.2);
        shaken = 1;
        break;
      case 'hops':
        foley.play('flap');
        break;
      case 'lands':
        if (news.hard < 2) break;
        rider.landed();
        tower.landed(news.hard);
        foley.play('peckSnow');
        if (run.load.length > 1) foley.play('rattle');
        powder.throw(at, new THREE.Vector3(0, 0.8, -run.speed * 0.5), 1.8, 14 + Math.round(news.hard * 2), 1.1);
        shaken = Math.min(0.8, news.hard / 10);
        break;
      case 'arrives':
        ended = 0;
        sound.playOver('whump', whumped);
        slope.puncture(run.x - middle(LENGTH));
        rider.hide();
        tower.count(run.load);
        lantern.group.visible = lantern.glow.visible = shadow.visible = false;
        powder.throw(at.clone().add(new THREE.Vector3(0, 0.8, 0.3)), new THREE.Vector3(0, 2.5, 4), 4, 120, 2);
        shaken = 1;
        break;
    }
  }

  /** The heap keeps still for a moment. Then things come down, then a head comes up. */
  function finish(since: number, step: number): void {
    const up = tower.countSeconds(run.load.length) + 0.45;
    once('up', since > up, () => {
      foley.play('flap');
      powder.throw(heapTop(), new THREE.Vector3(0, 2.4, 0.5), 1.8, 40, 1.3);
    });
    if (since > up) rider.emerge(scene, heapTop(), since - up, step);
    const kinds = run.load.map((thing) => things[thing].kind);
    once('verdict', since > up + 1.9, () => talk.say(verdict(kinds)));
    once('slip', since > up + 3.2, () => {
      end.show(kinds, best);
      best = Math.max(best, kinds.length);
      foley.play('slip');
    });
  }

  aim(1000);
  // Draw everything once, seen or not, or the game stops the first time something comes into view.
  const [hidden, unseen]: THREE.Object3D[][] = [[], []];
  scene.traverse((object) => {
    if (!object.visible) hidden.push(object);
    if (object.frustumCulled) unseen.push(object);
    object.visible = true;
    object.frustumCulled = false;
  });
  renderer.render(scene, camera);
  for (const object of hidden) object.visible = false;
  for (const object of unseen) object.frustumCulled = true;

  let previous = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const step = frameSeconds(now, previous);
    previous = now;
    // Drawing is slow on a test machine, so a stopped clock draws only when it is asked to.
    if (paused) return;
    play(step);
    tick += 1;
    if (params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    renderer.render(scene, camera);
    frame += 1;
  });

  if (!params.test) return;
  let drawn = { calls: 0, triangles: 0 };
  window.__sled = {
    state: () => ({
      frame, s: run.s, x: run.x - middle(run.s), height: run.height, speed: run.speed, going: run.going, over: run.over, spinning: run.spin > 0,
      load: run.load.map((thing) => things[thing].kind), ended: end.showing, words: talk.words?.lines.slice() ?? [], slip: slip.text,
      drawn,
    }),
    skip: (seconds) => {
      for (let left = seconds; left > 1e-6; left -= 1 / 60) {
        play(1 / 60);
        tick += 1;
      }
    },
    pause: (on) => {
      paused = on;
    },
    draw: () => {
      renderer.info.reset();
      renderer.render(scene, camera);
      drawn = { calls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles };
      frame += 1;
    },
    steer: (on) => {
      byItself = on;
    },
  };
}

const SLIPS = {
  go: { touch: 'Hop to set off', keyboard: 'Space to set off' },
  steer: { touch: 'Drag here to steer', keyboard: 'Left and right to steer' },
  hop: { touch: 'Hop!', keyboard: 'Space to hop!' },
};

/** A slip of paper that says what to do, while it needs saying. */
class Slip {
  private readonly element = document.createElement('p');
  private what: keyof typeof SLIPS | null = null;
  private by: 'touch' | 'keyboard' = 'touch';

  constructor(parent: HTMLElement) {
    this.element.className = 'walk-hint sled-slip gone';
    this.element.setAttribute('role', 'status');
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
    this.element.classList.toggle('gone', what === null);
    this.write();
  }

  private write(): void {
    if (!this.what) return;
    this.element.textContent = this.text;
    // On touch it lies where the thumb goes.
    this.element.classList.toggle('left', this.by === 'touch' && this.what === 'steer');
  }
}

/** The slip at the end: what she brought, and a way to go again. */
class End {
  private readonly slip = document.createElement('div');
  private readonly title = document.createElement('strong');
  private readonly list = document.createElement('span');
  private readonly record = document.createElement('small');

  constructor(parent: HTMLElement, again: () => void) {
    this.slip.className = 'chapter-end sled-end';
    this.slip.setAttribute('role', 'status');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag again';
    button.textContent = 'Again';
    button.addEventListener('click', () => {
      button.blur();
      again();
    });
    this.slip.append(this.title, this.list, this.record, button);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    paperBehind(button, 'slip');
    this.hide();
  }

  get showing(): boolean {
    return !this.slip.hidden;
  }

  /** `best` is the most she had brought before, or 0. */
  show(kinds: readonly Kind[], best: number): void {
    this.title.textContent = howMany(kinds.length);
    this.list.textContent = inventory(kinds);
    this.record.textContent = kinds.length === things.length ? 'There is nothing left up there.' : best === 0 ? '' : kinds.length > best ? 'More than ever.' : `The most so far: ${best}.`;
    this.record.hidden = this.record.textContent === '';
    this.slip.hidden = false;
  }

  hide(): void {
    this.slip.hidden = true;
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The slope would not load: ${error instanceof Error ? error.message : String(error)}`;
});

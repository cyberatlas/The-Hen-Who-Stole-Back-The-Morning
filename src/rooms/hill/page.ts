import * as THREE from 'three/webgpu';
import type { Fixture } from '../../core/beak';
import { Band } from '../../core/band';
import { framingDistance } from '../../core/camera';
import type { Ground, Solid, Spot } from '../../core/collide';
import { Input } from '../../core/input';
import { frameSeconds } from '../../core/loop';
import { paperBehind } from '../../core/paper';
import { readParams } from '../../core/params';
import { RoundButton } from '../../core/roundButton';
import { Sound } from '../../core/sound';
import { addSoundTag } from '../../core/soundTag';
import { Spring } from '../../core/spring';
import { keepPageStill } from '../../core/still';
import { WalkHint } from '../../core/walkHint';
import { followWay } from '../../core/way';
import { Footfall, footAt } from '../../footsteps/footfall';
import { Steps } from '../../footsteps/steps';
import { chosenSteps } from '../../footsteps/styles';
import { Foley } from '../../foley/foley';
import { flicker } from '../../light/flicker';
import { buildLantern, LANTERN_HEIGHT } from '../../light/lantern';
import { windingDown } from '../../music/songbook';
import { auntieVoice } from '../../puppet/auntieVoice';
import type { Seat } from '../../puppet/broody';
import { Hen } from '../../puppet/hen';
import { voice as reginaldVoice } from '../../puppet/reginaldVoice';
import { sootMumble } from '../../puppet/sootVoice';
import { Stepper } from '../../puppet/stepper';
import { buildWick } from '../../puppet/wick';
import { wickMumble } from '../../puppet/wickVoice';
import { PaperCard } from '../../story/card';
import { hillLines, type HillCard } from '../../story/hillLines';
import { Talk } from '../../story/talk';
import { Tracks } from '../yard/tracks';
import { Egg } from './egg';
import { Fleck, Guests } from './guests';
import { hill, rise } from './layout';
import { birdsong, crack, homes, knock, lastNote, puff } from './noises';
import { HillScene, SETS_OFF } from './scene';
import { LENGTH, Vigil, ways } from './vigil';
import { Wind } from './wind';

/**
 * A rough try of the Hill, the end of the game, on a page of its own. It answers one
 * question: does holding still feel good? The hill, the guests drawn as plain shapes and
 * this page are to be replaced. The rule itself is in vigil.ts.
 */

const FOV = 34;
/** What stays on screen: walking up, keeping still, and once it is light. */
const SHOTS = {
  walk: { halfWidth: 2.5, halfHeight: 2.1, height: 0.75, tilt: 0.3 },
  sit: { halfWidth: 2.45, halfHeight: 1.75, height: 0.72, tilt: 0.2 },
  close: { halfWidth: 2.2, halfHeight: 1.5, height: 0.7, tilt: 0.17 },
  dawn: { halfWidth: 3.1, halfHeight: 3.1, height: 1.75, tilt: 0.13 },
};
/** Seconds on the egg before the sitting takes over from the hop. */
const SETTLED = 0.8;
/** Seconds a fleck from the lantern needs to get home. */
const HOMEWARD = 2.4;
/** Seconds after the first crack. */
const DAYBREAK = { cracks: [0.2, 1.1, 1.8], birds: 6.2, note: 9.6, dinner: 13, end: 16.5 };
/** She faces the player, a little to one side, so that Tallow gets the near wing. */
const FACING = 0.45;
/** Pixels a resting finger may wander. */
const WANDERS = 12;
/** Test machines draw slowly, so tests draw only some of the ticks. As in main.ts. */
const TEST_DRAW_EVERY = 5;

export interface HillState {
  frame: number;
  maude: { x: number; z: number; holding: string | null; sitting: boolean };
  lampOut: boolean;
  held: number;
  calm: number;
  glow: number;
  wind: number;
  fidgets: number;
  here: number;
  dark: number;
  morning: number | null;
  day: number;
  way: string;
  words: string[];
  slip: string;
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __hill?: { state(): HillState; skip(seconds: number): void; stand(x: number, z: number): void; pause(on: boolean): void; draw(): void };
  }
}

async function start(): Promise<void> {
  const params = readParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const place = new HillScene();
  const { scene } = place;
  const sound = new Sound(window);
  const foley = new Foley(sound);
  const band = new Band(sound);
  band.learn([windingDown]);
  const vigil = new Vigil(hill.parties.map(({ at }) => at));
  const guests = new Guests();
  const egg = new Egg();
  const wind = new Wind(sound);
  const lampFleck = new Fleck();
  scene.add(guests.group, egg.group, egg.light, wind.flakes, lampFleck.group);

  const [x, z] = [hill.start.x, hill.start.z];
  const lantern = buildLantern({ position: [x, rise(x, z) + LANTERN_HEIGHT, z], turn: 0.35 });
  lantern.flame.light.distance = 6;
  scene.add(lantern.group, lantern.glow);
  const paperLamp = shadeOf(lantern.group);

  const eggSide: Solid = { kind: 'circle', x: 0, z: 0, radius: hill.egg.radius };
  const eggTop = { name: 'egg', x: 0, z: 0, height: hill.egg.standing, sitting: hill.egg.sitting, top: { halfWidth: 0, halfDepth: 0 }, surface: 'straw' as const, solid: eggSide };
  const ground: Ground = {
    bounds: hill.bounds,
    solids: [eggSide, ...guests.solids],
    height: (spot) => rise(spot.x, spot.z),
    outdoors: () => 1,
    perches: [],
  };

  /** Seconds since she put the lantern out, or null. */
  let lampOut: number | null = null;
  const flame = new THREE.Vector3();
  const nearEgg = (spot: Spot) => Math.hypot(spot.x, spot.z) < hill.near;
  const lampStands = () => lantern.prop.left && nearEgg(lantern.prop.spot);
  // Beside the egg it is no longer something to carry, but something to put out.
  lantern.prop.takeable = () => lampOut === null && !lampStands();
  const wick: Fixture = {
    get spot() { return lantern.prop.spot; },
    gripHeight: 0.35,
    reach: 1.5,
    answers: (holding) => holding === null && lampOut === null && lampStands(),
    peck: () => {
      putOut();
      return false;
    },
  };

  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const hand = new Hand(canvas);
  const maude = new Hen(hill.start, ground, { x: 0, z: -1 }, [lantern.prop], [wick]);
  scene.add(maude.puppet.root, maude.bounce);
  const wing = maude.puppet.joints.wingLeft;
  const wingRest = wing.rotation.clone();
  const tracks = new Tracks((spot) => rise(spot.x, spot.z), () => true);
  scene.add(tracks.group);
  const steps = new Steps(sound, chosenSteps);
  const footfall = new Footfall(maude.travelled);
  const moth = buildWick();
  scene.add(moth.root);

  const voices: Partial<Record<HillCard['by'], [string, (rate: number) => Float32Array<ArrayBuffer>]>> = {
    dot: ['auntie-dot', auntieVoice('dot')], fern: ['auntie-fern', auntieVoice('fern')], pearl: ['auntie-pearl', auntieVoice('pearl')],
    soot: ['soot', sootMumble], wick: ['wick', wickMumble], reginald: ['reginald-mutter', (rate) => reginaldVoice('mutter', rate)],
  };
  const talk: Talk<HillCard> = new Talk<HillCard>(() => {
    const by = voices[talk.words!.by];
    foley.play('card');
    if (by) sound.play(...by);
  });
  const card = new PaperCard(document.body);
  const slip = new Slip(document.body);
  const walkHint = new WalkHint(document.body);
  const peckButton = new RoundButton(document.body, 'Peck', () => input.peck());
  const hopButton = new RoundButton(document.body, 'Hop', () => input.hop());
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => sound.play('wick', wickMumble));
  addWayTag(corner, vigil);

  // Everything that would stop the game for a moment is made now.
  const unmade: [string, (rate: number) => Float32Array<ArrayBuffer>][] = [
    ['knock', knock], ['puff', puff], ['last-note', lastNote], ['birdsong', birdsong],
    ...DAYBREAK.cracks.map((_, i): [string, ReturnType<typeof crack>] => [`crack-${i}`, crack(i)]),
    ...homes.map((make, i): [string, typeof make] => [`home-${i}`, make]),
    ...Object.values(voices),
  ];

  let seat: Seat | null = null;
  let onEgg = 0;
  let saidCold = false;
  let flecksHome = 0;
  let sinceKnock = 0;
  let knocked = 0;
  let stillFor = 0;
  const said = new Set<string>();
  /** Runs something once in each go. */
  const once = (what: string, now: boolean, run: () => void) => {
    if (!now || said.has(what)) return;
    said.add(what);
    run();
  };
  let light: WakeLockSentinel | null = null;
  const stayAwake = () => {
    // Nobody touches the screen for a minute and a half, and it must not go dark meanwhile.
    navigator.wakeLock?.request('screen').then((lock) => (light = lock)).catch(() => {});
  };

  function comeHome(): void {
    egg.mend(flecksHome);
    sound.playOver(`home-${flecksHome}`, homes[flecksHome]);
    flecksHome += 1;
  }

  function putOut(): void {
    lampOut = 0;
    lantern.group.getWorldPosition(flame);
    flame.y -= LANTERN_HEIGHT - 0.15;
    sound.playOver('puff', puff);
    talk.say(hillLines.out);
    // She shoves it aside, out of her own way and everybody else's.
    const { spot, radius } = lantern.prop;
    const standing = ground.solids.find((solid) => solid.kind === 'circle' && solid.x === spot.x && solid.z === spot.z && solid.radius === radius);
    if (!standing || standing.kind !== 'circle') return;
    const { lampRest } = hill;
    if (Math.hypot(lampRest.x - spot.x, lampRest.z - spot.z) < 1.7) lantern.prop.putDown(lampRest, rise(lampRest.x, lampRest.z));
    Object.assign(standing, { ...lantern.prop.spot, radius: 0.08 });
  }

  function again(): void {
    vigil.reset();
    guests.reset();
    egg.reset();
    talk.hush();
    said.clear();
    lampOut = seat = null;
    onEgg = flecksHome = sinceKnock = knocked = stillFor = 0;
    saidCold = false;
    ground.perches!.length = 0;
    if (!ground.solids.includes(eggSide)) ground.solids.push(eggSide);
    maude.stand(hill.start, hill.start.heading);
    if (maude.holding === null) maude.bring(lantern.prop);
    aim(1000);
    end.hide();
    light?.release().catch(() => {});
    light = null;
  }
  const end = new End(document.body, again);
  // It waits on the snow in front of her.
  maude.bring(lantern.prop);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 220);
  const shot = { ...SHOTS.walk };
  const gaze = new Spring(new THREE.Vector3(x * 0.5, rise(x, z) + SHOTS.walk.height, z - 1), 0.5);
  function resize(): void {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  /** Moves the camera on. A very long time puts it where it wants to be at once. */
  function aim(seconds: number): void {
    const { spot } = maude.motion;
    const dawning = vigil.morning !== null && vigil.morning > SETS_OFF - 0.6;
    const wanted = { ...SHOTS.walk };
    if (dawning) Object.assign(wanted, SHOTS.dawn);
    else if (seat) {
      // So slowly that nobody sees it move.
      const through = vigil.held / LENGTH;
      for (const key of Object.keys(wanted) as (keyof typeof wanted)[]) wanted[key] = THREE.MathUtils.lerp(SHOTS.sit[key], SHOTS.close[key], through);
    }
    const quick = 1 - Math.exp(-seconds * (dawning ? 0.55 : 0.9));
    for (const key of Object.keys(shot) as (keyof typeof shot)[]) shot[key] += (wanted[key] - shot[key]) * quick;
    // The top of the hill draws it on as she gets there.
    const close = seat || vigil.morning !== null ? 1 : THREE.MathUtils.smoothstep(4 - Math.hypot(spot.x, spot.z), 0, 3);
    const middle = { x: spot.x * 0.5 * (1 - close), z: (spot.z - 1) * (1 - close) };
    const target = new THREE.Vector3(middle.x, rise(middle.x, middle.z) + shot.height, middle.z);
    if (seconds > 60) gaze.point.copy(target);
    gaze.update(target, Math.min(seconds, 0.1));
    const distance = framingDistance({ halfWidth: shot.halfWidth, halfHeight: shot.halfHeight, fov: FOV, aspect: camera.aspect });
    camera.position.copy(gaze.point).add(new THREE.Vector3(0, Math.sin(shot.tilt), Math.cos(shot.tilt)).multiplyScalar(distance));
    camera.lookAt(gaze.point);
  }

  const mothSteps = new Stepper();
  const mothAt = new THREE.Vector3(x, 1, z);
  let time = 0;
  let day = 0;
  let frame = 0;
  let tick = 0;
  /** Tests may stop the clock, to photograph a moment. */
  let paused = false;

  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    time += step;
    const next = unmade.shift();
    if (next) sound.prepare(...next);
    else foley.practise();

    const pushed = input.push();
    const pushing = Math.hypot(pushed.x, pushed.y) > 0.01;
    const peck = input.takePeck();
    let hop = input.takeHop();
    const sat = seat !== null && maude.state().rising === 'sitting';
    // Holding the space bar is how a keyboard rests its hand, so there it isn't a hop.
    if (vigil.way === 'resting' && seat) hop = false;
    const restless = pushing || peck || hop || hand.takeDrag();
    // Once it hatches, nothing she does can go wrong any more, and nobody should walk out of the picture.
    const hatching = vigil.morning !== null && vigil.morning < DAYBREAK.end;
    if (hatching) maude.update({ x: 0, y: 0 }, step);
    else maude.update(pushed, step, peck, hop);

    // From the hop to the sitting that can last.
    if (!seat && maude.state().on === 'egg' && maude.state().sitting) {
      onEgg += step;
      if (onEgg > SETTLED) {
        const { heading } = maude.motion;
        seat = { spot: { x: 0, z: 0 }, heading, sitting: hill.egg.sitting, standing: hill.egg.standing, leap: hill.egg.leap };
        maude.stand(seat.spot, heading);
        maude.sitOn(seat);
        stayAwake();
      }
    } else if (seat && maude.state().rising === null) {
      seat = null;
      onEgg = 0;
    } else if (!seat) onEgg = 0;

    if (lampOut !== null) lampOut += step;
    vigil.update({ sitting: sat && lampOut !== null, restless: sat && restless, resting: hand.resting }, step);
    const { morning } = vigil;
    talk.update(step);
    const speaker = talk.words?.by ?? null;

    lampFleck.fly(flame, lampOut === null ? 0 : lampOut / HOMEWARD);
    once('lamp fleck', lampOut !== null && lampOut >= HOMEWARD, () => {
      comeHome();
      ground.perches!.push(eggTop);
    });
    const news = guests.update(vigil.held, speaker === 'wick' ? null : speaker, watched(), day, step);
    if (news?.what === 'speaks') talk.say(hillLines.arrivals[news.index]);
    if (news?.what === 'puts it out') sound.playOver('puff', puff);
    if (news?.what === 'puts it out' && news.index === 0) {
      egg.tuckIn();
      foley.play('straw');
    }
    if (news?.what === 'comes home') comeHome();

    // Who she looks at. A gust shuts her eyes and blows her feathers back.
    const { gust } = vigil;
    if (seat) {
      seat.heading += (FACING - seat.heading) * (1 - Math.exp(-step * 2.5));
      const camera2d = { x: 1.2, z: 5 };
      maude.watch(gust > 0.45 ? { spot: { x: -5, z: 1 }, loud: true } : { spot: morning !== null && morning < DAYBREAK.dinner ? place.sun : guests.newest ?? camera2d, loud: false });
    }
    // She lifts a wing for the one who comes last.
    const { last } = guests;
    const lifts = seat && last !== null ? THREE.MathUtils.smoothstep(last, 0.9, 2.2) - 0.55 * THREE.MathUtils.smoothstep(last, 5, 6.5) : 0;
    if (lifts > 0) {
      const stepped = Math.round(lifts * 9) / 9;
      // Out to the side, with the tip up and over him.
      wing.rotation.set(wingRest.x + 0.5 * stepped, wingRest.y + 1.15 * stepped, wingRest.z - 0.35 * stepped);
    }

    // The knocking.
    const every = vigil.knocks;
    sinceKnock += step;
    if (every !== null && sinceKnock > every) {
      sinceKnock = 0;
      knocked = 1;
      sound.playOver('knock', knock);
    }
    knocked = Math.max(0, knocked - step / 0.55);

    // Daybreak.
    if (morning !== null) {
      DAYBREAK.cracks.forEach((at, i) => once(`crack ${i}`, morning > at, () => {
        knocked = 1;
        sound.playOver(`crack-${i}`, crack(i));
      }));
      if (seat) seat.sitting = THREE.MathUtils.lerp(hill.egg.sitting, 0.12, THREE.MathUtils.smoothstep(morning, SETS_OFF, SETS_OFF + 0.7));
      once('open', morning > SETS_OFF, () => {
        ground.perches!.length = 0;
        ground.solids.splice(ground.solids.indexOf(eggSide), 1);
      });
      once('birds', morning > DAYBREAK.birds, () => sound.playOver('birdsong', birdsong));
      once('note', morning > DAYBREAK.note, () => sound.playOver('last-note', lastNote));
      once('dinner', morning > DAYBREAK.dinner, () => talk.say(hillLines.after));
      once('end', morning > DAYBREAK.end, () => {
        if (seat) seat.standing = 0.12;
        end.show(vigil.fidgets);
      });
    }
    day = place.update(morning, guests.dark);
    const open = morning !== null && morning > SETS_OFF;
    egg.update(open ? Math.max(0, 1 - (morning - SETS_OFF) / 1.5) : vigil.glow, knocked, open, day, step);
    wind.update(vigil.wind, day, maude.motion.spot, step);

    const { spot, heading, velocity } = maude.motion;
    const lit = lampOut === null ? 1 : Math.max(0, 1 - lampOut / 0.5);
    lantern.flame.boost = lit;
    lantern.flame.setLevel(params.test ? 1 : flicker(time * 1.3 + 40));
    paperLamp.color.setScalar(0.012 + 0.988 * lit);
    // The card that brightens her at night would make her glow in the dark, so it dims with the candles.
    maude.bounce.intensity *= THREE.MathUtils.lerp(0.75 - 0.08 * guests.dark - (lampOut === null ? 0 : 0.15), 0.25, day);
    band.update(vigil.hush > 0.02 || morning !== null, lampOut === null ? 0.36 : 0.03 + 0.09 * guests.here);

    aim(step);
    tracks.update(spot, heading);
    const foot = footfall.update(maude.travelled);
    if (foot) {
      steps.land('snow');
      tracks.press(footAt(spot, heading, foot), heading, foot);
    }
    if (!saidCold && lampOut === null && Math.hypot(spot.x, spot.z) < 2.4) {
      saidCold = true;
      talk.say(hillLines.cold);
    }

    // Wick lives by the light, wherever that is.
    const home = lampOut !== null && lampOut > 1 ? new THREE.Vector3(0.62, 0.62, 0.62) : lantern.glow.position.clone().add(new THREE.Vector3(0, 0.35, 0));
    home.add(new THREE.Vector3(Math.sin(time * 1.9) * 0.2, Math.sin(time * 2.7) * 0.07, Math.cos(time * 1.9) * 0.16));
    mothAt.lerp(home, 1 - Math.exp(-step * 3.5));
    if (mothSteps.tick(step)) {
      const { pose } = mothSteps;
      moth.root.position.copy(mothAt);
      moth.root.rotation.set(-0.3, Math.PI * 0.2 + Math.sin(time * 1.9) * 0.6, 0);
      const flap = pose % 2 ? 0.9 : -0.1;
      moth.wings[0].rotation.z = -flap;
      moth.wings[1].rotation.z = flap;
    }

    // What the player is told, and what gets out of the way.
    stillFor = sat && !restless ? stillFor + step : 0;
    const keeping = (sat && stillFor > 1.5 && vigil.held > 0) || hatching;
    document.body.classList.toggle('keeping-still', keeping);
    peckButton.invite(maude.inReach !== null || maude.atFixture);
    hopButton.invite(maude.hopInReach(pushed) !== null);
    const moving = Math.hypot(velocity.x, velocity.z) > 0.2;
    walkHint.update(true, maude.travelled, step);
    slip.show(morning !== null || maude.travelled < 0.5 ? null
      : seat ? (vigil.way === 'resting' ? (hand.resting ? null : 'rest') : stillFor < 5 && vigil.held < 6 ? 'still' : null)
        : maude.state().on === 'egg' ? null
        : lampOut !== null ? (lampOut <= HOMEWARD ? null : maude.hopInReach(pushed) ? 'hop' : 'closer')
          : lampStands() ? 'out'
            : maude.holding && nearEgg(lantern.prop.spot) && !moving ? 'down'
              : maude.holding ? null : 'lantern');

    card.show(talk.words);
    // Somebody may have begun to speak a moment ago.
    const by = talk.words?.by;
    if (by) {
      const at = by === 'wick' ? mothAt.clone().add(new THREE.Vector3(0, 0.15, 0)) : guests.speech(by);
      at.project(camera);
      card.place(((at.x + 1) / 2) * canvas.clientWidth, ((1 - at.y) / 2) * canvas.clientHeight, -0.012);
    }
  }

  /** What the crowd looks at: the egg, then what came out of it, and in the end Maude. */
  function watched(): THREE.Vector3 {
    return vigil.morning !== null && vigil.morning > SETS_OFF && vigil.morning < DAYBREAK.dinner ? place.sun : new THREE.Vector3(0, 0.55, 0.1);
  }

  aim(1000);
  // Draw everything once, seen or not, or the game stops as the first friends come up.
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
  window.__hill = {
    state: () => ({
      frame,
      maude: { ...maude.motion.spot, holding: maude.holding, sitting: seat !== null && maude.state().rising === 'sitting' },
      lampOut: lampOut !== null, held: vigil.held, calm: vigil.calm, glow: vigil.glow, wind: vigil.wind, fidgets: vigil.fidgets,
      here: guests.here, dark: guests.dark, morning: vigil.morning, day, way: vigil.way, words: talk.words?.lines.slice() ?? [], slip: slip.text,
    }),
    skip: (seconds) => {
      for (let left = seconds; left > 1e-6; left -= 1 / 60) play(1 / 60);
    },
    pause: (on) => {
      paused = on;
    },
    draw: () => {
      renderer.render(scene, camera);
      frame += 1;
    },
    stand: (atX, atZ) => {
      maude.stand({ x: atX, z: atZ }, Math.PI);
      aim(1000);
    },
  };
}

/** The lantern's lit paper, so that it can go dark. */
function shadeOf(group: THREE.Group): THREE.MeshBasicMaterial {
  let found: THREE.MeshBasicMaterial | null = null;
  group.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial && object.material.vertexColors) found = object.material;
  });
  if (!found) throw new Error('The lantern has no lit paper');
  return found;
}

/** Whether a finger rests on the screen, or the space bar is held, and whether a finger has wandered. */
class Hand {
  private readonly fingers = new Map<number, Spot>();
  private space = false;
  private dragged = false;

  constructor(surface: HTMLElement) {
    surface.addEventListener('pointerdown', ({ pointerId, clientX, clientY }) => this.fingers.set(pointerId, { x: clientX, z: clientY }));
    surface.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
      const from = this.fingers.get(pointerId);
      if (!from || Math.hypot(clientX - from.x, clientY - from.z) < WANDERS) return;
      this.dragged = true;
      // From here it may rest again.
      this.fingers.set(pointerId, { x: clientX, z: clientY });
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      surface.addEventListener(name, ({ pointerId }) => this.fingers.delete(pointerId));
    }
    // A finger that lifts off somewhere else still lifts off.
    window.addEventListener('pointerup', ({ pointerId }) => this.fingers.delete(pointerId));
    window.addEventListener('keydown', ({ code }) => (this.space ||= code === 'Space'));
    window.addEventListener('keyup', ({ code }) => (this.space &&= code !== 'Space'));
    window.addEventListener('blur', () => {
      this.fingers.clear();
      this.space = false;
    });
  }

  get resting(): boolean {
    return this.space || this.fingers.size > 0;
  }

  /** True once after a finger has wandered. */
  takeDrag(): boolean {
    const { dragged } = this;
    this.dragged = false;
    return dragged;
  }
}

/** Plain words for a rough try: the game itself would never say so much. */
const SLIPS = {
  lantern: { touch: 'Peck to pick up the lantern', keyboard: 'E to pick up the lantern' },
  down: { touch: 'Peck to put the lantern down', keyboard: 'E to put the lantern down' },
  out: { touch: 'Peck to put it out', keyboard: 'E to put it out' },
  hop: { touch: 'Hop onto the egg', keyboard: 'Space to hop onto the egg' },
  closer: { touch: 'Right up to the egg', keyboard: 'Right up to the egg' },
  still: { touch: 'Hands off. Keep still.', keyboard: 'Hands off. Keep still.' },
  rest: { touch: 'Rest a finger on the screen, and keep it still', keyboard: 'Hold the space bar' },
};

class Slip {
  private readonly element = document.createElement('p');
  private what: keyof typeof SLIPS | null = null;
  private by: 'touch' | 'keyboard' = 'touch';

  constructor(parent: HTMLElement) {
    this.element.className = 'walk-hint hill-slip gone';
    this.element.setAttribute('role', 'status');
    parent.append(this.element);
    paperBehind(this.element, 'slip');
    followWay((way) => {
      this.by = way === 'touch' ? 'touch' : 'keyboard';
      if (this.what) this.element.textContent = SLIPS[this.what][this.by];
    });
  }

  get text(): string {
    return this.what ? SLIPS[this.what][this.by] : '';
  }

  show(what: keyof typeof SLIPS | null): void {
    if (what === this.what) return;
    this.what = what;
    this.element.classList.toggle('gone', what === null);
    if (what) this.element.textContent = SLIPS[what][this.by];
  }
}

/** The slip at the end, with a way to go again. */
class End {
  private readonly slip = document.createElement('div');
  private readonly score = document.createElement('span');

  constructor(parent: HTMLElement, again: () => void) {
    this.slip.className = 'chapter-end in-daylight';
    this.slip.setAttribute('role', 'status');
    const title = document.createElement('strong');
    title.textContent = 'Morning';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag again';
    button.textContent = 'Sit again';
    button.addEventListener('click', () => {
      button.blur();
      again();
    });
    this.slip.append(title, this.score, button);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    paperBehind(button, 'slip');
    this.hide();
  }

  show(fidgets: number): void {
    this.score.textContent = fidgets === 0 ? 'She never moved.' : fidgets === 1 ? 'She fidgeted once.' : `She fidgeted ${fidgets} times.`;
    this.slip.hidden = false;
  }

  hide(): void {
    this.slip.hidden = true;
  }
}

/** Two ways to hold still, to compare. */
function addWayTag(parent: HTMLElement, vigil: Vigil): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'luggage';
  const label = () => (button.textContent = `Keeping still: ${ways.find(({ id }) => id === vigil.way)!.name}`);
  button.addEventListener('click', () => {
    vigil.way = vigil.way === 'off' ? 'resting' : 'off';
    label();
    // Otherwise the space bar would press it again.
    button.blur();
  });
  label();
  parent.append(button);
  paperBehind(button, 'tag');
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

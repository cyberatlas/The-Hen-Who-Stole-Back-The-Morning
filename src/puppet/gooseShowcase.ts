import * as THREE from 'three/webgpu';
import { framingDistance } from '../core/camera';
import { frameSeconds } from '../core/loop';
import { paperBehind } from '../core/paper';
import { readParams } from '../core/params';
import { Sound } from '../core/sound';
import { addSoundTag } from '../core/soundTag';
import { flicker } from '../light/flicker';
import { palette } from '../light/palette';
import { PaperCard } from '../story/card';
import type { CardText } from '../story/performance';
import { seated } from './broody';
import { solid, stillPaper } from './craft';
import { craftTable, nameCard, tableLamp, Turntable } from './craftTable';
import { CHOSEN, designs } from './designs';
import { GooseBird } from './gooseBird';
import { gooseDesigns } from './gooseDesigns';
import { BELLOW_AT, HONK_AT, STAMP_AT } from './goosePoses';
import { gooseCall, gooseCallNames, type GooseCall } from './gooseVoice';
import { buildMaudeForRoom } from './maude';
import { maudePose, Poser } from './poses';
import { Stepper } from './stepper';

/** The page at goose-looks.html: three Colonels to choose one from, doing what he will do at the creek. */

const FOV = 26;
const SPACING = 2.35;
/** From the side, a goose is mostly goose. From the front he is mostly a neck. */
const START_TURN = 0.62;
const VIEW = new THREE.Vector3(0, 0.42, 1).normalize();
/** Where Maude stands beside each one, to show how large it is. */
const MAUDE = new THREE.Vector3(0.62, 0, 0.98);

/** Test machines need seconds for every picture, so tests get this many after each change and then a rest. */
const TEST_DRAWS = 2;

/** What she looks like on the ground, on his back, and in his bill, which she has decided not to notice. */
const POSTURES = { standing: null, sitting: seated.sitting, hanging: { fold: 0.45, body: 0.12, neck: -0.1, head: 0.05, wings: 0.05, tail: 0.3 } };

const acts = ['Guard', 'Talk', 'Honk', 'Slide', 'Paperwork', 'Sit on him', 'Carry her', 'Salute', 'Sleep'] as const;
type Act = (typeof acts)[number];

export interface GeeseState {
  frame: number;
  triangles: number;
  geese: { id: string; act: string; sliding: boolean; x: number; z: number }[];
  closeUp: string | null;
  night: boolean;
  words: string[];
}

declare global {
  interface Window {
    /** Present only with `?test=1`, which also stops the clock: `skip` moves it. */
    __geese?: { state(): GeeseState; skip(seconds: number): void };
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.inkBlue);
  const fog = new THREE.Fog(palette.inkBlue, 12, 26);
  scene.fog = fog;
  const sky = new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.6);
  scene.add(sky, craftTable());
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.1);
  scene.add(moon);
  const lamp = tableLamp(0);
  scene.add(lamp);

  const sound = new Sound(window);
  const say = (name: GooseCall) => sound.play(`goose-${name}`, (rate) => gooseCall(name, rate));
  for (const name of gooseCallNames) sound.prepare(`goose-${name}`, (rate) => gooseCall(name, rate));
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => say('honk'));

  const ice = new THREE.MeshStandardMaterial({ color: palette.jarGlass, map: stillPaper(), roughness: 0.6 });
  const birds = gooseDesigns.map((design, i) => {
    const x = (i - (gooseDesigns.length - 1) / 2) * SPACING;
    // Everything of one goose's turns together under the player's finger.
    const stand = new THREE.Group();
    stand.position.x = x;
    const pond = solid(new THREE.CylinderGeometry(1.12, 1.14, 0.02, 48), ice);
    pond.position.y = 0.002;
    stand.add(pond);
    const bird = new GooseBird(design);
    stand.add(bird.group);
    const puppet = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!);
    const maude = { root: puppet.root, poser: new Poser(puppet), doing: 'standing' as 'standing' | 'sitting' | 'hanging' };
    stand.add(maude.root);
    const card = nameCard(`${i + 1}. ${design.name}`, design.motto);
    card.position.set(x, 0, 1.95);
    scene.add(stand, card);
    return { design, bird, maude, stand, card };
  });
  type One = (typeof birds)[number];

  /** What is still to happen, and in how many seconds. */
  let later: { left: number; run: () => void }[] = [];
  const after = (left: number, run: () => void) => later.push({ left, run });
  const voice = new PaperCard(document.body);
  let words: { text: CardText; left: number } | null = null;
  const speak = (call: GooseCall, seconds: number, ...lines: CardText['lines']) => {
    words = { text: { lines }, left: seconds };
    say(call);
  };

  const ground = new THREE.Vector3(0, 0.012, 0);
  const home = ({ bird, maude, stand }: One) => {
    bird.place(ground, 0);
    bird.watch(null);
    bird.do('guarding');
    maude.doing = 'standing';
    stand.add(maude.root);
    maude.root.position.copy(MAUDE);
    maude.root.rotation.set(0, -2.5, 0);
  };
  birds.forEach(home);

  /** One goose's part. The words and noises belong to `begin`, because they all speak at once. */
  function perform(act: Act, one: One): void {
    const { bird, maude } = one;
    switch (act) {
      case 'Guard':
        bird.watch(MAUDE);
        after(3, () => bird.watch(null));
        return;
      case 'Talk':
        bird.watch(MAUDE);
        bird.do('talking');
        after(3.4, () => bird.do('guarding'));
        return;
      case 'Honk':
        bird.do('honking');
        after(2, () => bird.do('bellowing'));
        return;
      case 'Slide':
        bird.place(new THREE.Vector3(-0.25, ground.y, -1.9), 0);
        bird.slideTo(ground, 0);
        return;
      case 'Paperwork':
        bird.do('offering');
        after(3, () => bird.do('reading'));
        after(6.4, () => bird.do('stamping'));
        return;
      case 'Sit on him':
        bird.do('satOn');
        maude.doing = 'sitting';
        bird.seat.add(maude.root);
        maude.root.position.set(0, 0.02, 0);
        maude.root.rotation.set(0, 0.25, 0);
        return;
      case 'Carry her':
        maude.doing = 'hanging';
        bird.beakTip.add(maude.root);
        // By the scruff of her neck, facing the way he does.
        maude.root.position.set(0, -0.72, 0.06);
        maude.root.rotation.set(0, 0, 0);
        bird.place(new THREE.Vector3(-0.25, ground.y, -1.9), 0);
        bird.slideTo(ground, 0, undefined, 'carrying');
        return;
      case 'Salute':
        bird.do('saluting');
        return;
      case 'Sleep':
        bird.do('dozing');
        after(4.4, () => bird.do('asleep'));
        return;
    }
  }

  let wide = false;
  function begin(act: Act): void {
    later = [];
    words = null;
    birds.forEach(home);
    wide = act === 'Slide' || act === 'Carry her' || act === 'Honk';
    aim();
    for (const one of birds) perform(act, one);
    if (act === 'Talk') speak('papers', 3.2, 'Halt! Who goes there,', 'and in how many copies?');
    if (act === 'Honk') {
      after(HONK_AT, () => say('honk'));
      after(2 + BELLOW_AT, () => say('bellow'));
    }
    if (act === 'Paperwork') {
      speak('papers', 2.8, 'Form nine. Crossing of ice,', 'by hens, at night.');
      after(3.4, () => say('mutter'));
      after(6.4 + STAMP_AT, () => speak('honk', 2, 'Approved.'));
    }
    if (act === 'Sit on him') after(1.6, () => speak('well', 3.4, 'Madam.', 'I am a colonel.'));
    if (act === 'Sleep') {
      speak('mutter', 2.6, 'Not asleep. Resting', 'one eye. And the other.');
      for (let i = 0; i < 4; i++) after(5.4 + i * 3.7, () => say('snore'));
    }
  }

  let night = false;
  const row = document.querySelector<HTMLElement>('#acts')!;
  const slip = (label: string, press: (button: HTMLButtonElement) => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag';
    button.textContent = label;
    button.addEventListener('click', () => press(button));
    row.append(button);
    paperBehind(button, 'slip');
  };
  for (const act of acts) slip(act, () => begin(act));
  slip('Out at night', (button) => {
    night = !night;
    button.textContent = night ? 'By the lamp' : 'Out at night';
    light();
  });

  let lampRest = 0;
  /** By the lamp, to see every feather; or with the moon and Maude's lantern, which is how the player will meet it. */
  function light(): void {
    lampRest = night ? 9 : 70;
    lamp.position.set(night ? 0.5 : -1.1, night ? 1.1 : 4.2, night ? 2.6 : 3.4);
    sky.intensity = night ? 1.1 : 1.6;
    moon.position.set(5, night ? 8 : 5, night ? 8 : -6);
    // As the creek will have to, or he is a black shape in the moonlight.
    for (const { bird } of birds) bird.pale = night ? 1.5 : 1;
    scene.background = fog.color = new THREE.Color(night ? palette.nightHaze : palette.inkBlue);
  }
  light();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const goal = { focus: new THREE.Vector3(), distance: 1 };
  const now = { focus: new THREE.Vector3(), distance: 0 };
  const hand = new Turntable(canvas, camera, { count: birds.length, spacing: SPACING }, START_TURN, aim);

  function aim(): void {
    const { closeUp } = hand;
    const all = closeUp === null;
    birds.forEach(({ stand, card }, i) => (stand.visible = card.visible = all || i === closeUp));
    // With all of them, a little to the side, where the last hen stands.
    goal.focus.set(all ? 0.28 : birds[closeUp].stand.position.x, (all ? 0.95 : 0.7) + (wide ? 0.1 : 0), 0.2);
    goal.distance = framingDistance({
      halfWidth: (all ? SPACING + 1.62 : 1.3) + (wide ? 0.3 : 0), halfHeight: (all ? 1.75 : 2.2) + (wide ? 0.15 : 0), fov: FOV, aspect: camera.aspect,
    });
  }

  function resize(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    aim();
    now.focus.copy(goal.focus);
    now.distance = goal.distance;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  const hint = document.querySelector<HTMLElement>('#debug')!;
  hint.textContent = 'Drag to turn them. Tap one to look closer, tap again to go back.';

  const stepper = new Stepper();
  function play(step: number): void {
    const due = later.filter((one) => (one.left -= step) <= 0);
    later = later.filter((one) => one.left > 0);
    for (const { run } of due) run();
    for (const { bird } of birds) bird.update(step);
    if (stepper.tick(step)) for (const { maude: { poser, doing } } of birds) poser.show(maudePose(stepper.pose, 0, 0, { carrying: false, noticing: null, peck: null, posture: POSTURES[doing] }));
    if (words && (words.left -= step) <= 0) words = null;
    voice.show(words?.text ?? null);
    voice.place(canvas.clientWidth / 2, canvas.clientHeight * 0.15, -0.012);
  }

  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  renderer.setAnimationLoop((time: number) => {
    const step = frameSeconds(time, previous);
    seconds += step;
    previous = time;
    if (!params.test) play(step);
    else if (frame >= TEST_DRAWS) return;
    const ease = params.test ? 1 : 1 - Math.exp(-step * 5);
    now.focus.lerp(goal.focus, ease);
    now.distance += (goal.distance - now.distance) * ease;
    camera.position.copy(VIEW).multiplyScalar(now.distance).add(now.focus);
    camera.lookAt(now.focus);
    fog.near = now.distance + 1;
    fog.far = now.distance + 11;
    for (const { stand } of birds) stand.rotation.y = hand.turn;
    lamp.intensity = lampRest * (params.test ? 1 : flicker(seconds));
    renderer.render(scene, camera);
    frame += 1;
  });

  if (!params.test) return;
  window.__geese = {
    state: () => ({
      frame, night, triangles: renderer.info.render.triangles,
      geese: birds.map(({ design: { id }, bird }) => ({ id, act: bird.act, sliding: bird.sliding, x: bird.group.position.x, z: bird.group.position.z })),
      closeUp: hand.closeUp === null ? null : birds[hand.closeUp].design.id,
      words: words?.text.lines.slice() ?? [],
    }),
    skip: (time) => {
      for (let left = time; left > 1e-6; left -= 1 / 60) play(1 / 60);
      frame = 0;
    },
  };
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The Colonel would not come: ${error instanceof Error ? error.message : String(error)}`;
});

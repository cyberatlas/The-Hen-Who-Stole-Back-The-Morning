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
import { paper, solid } from './craft';
import { craftTable, nameCard, tableLamp, Turntable } from './craftTable';
import { CHOSEN, designs } from './designs';
import { buildMaudeForRoom } from './maude';
import { OwlBird } from './owlBird';
import { owlCall, owlCallNames, type OwlCall } from './owlCalls';
import { owlDesigns } from './owlDesigns';

/** The page at owl-looks.html: three Owls to choose one from, doing what the Owl will do. */

const FOV = 26;
const SPACING = 2.1;
const VIEW = new THREE.Vector3(0, 0.42, 1).normalize();
/** The top of the log each of them sits on. */
const PERCH = 0.34;
/** Where Maude stands beside each one, to show how large it is. */
const MAUDE = new THREE.Vector3(0.78, 0, 0.72);

/** Test machines need seconds for every picture, so tests get this many after each change and then a rest. */
const TEST_DRAWS = 2;

const acts = ['Sit', 'Talk', 'Fly', 'Swoop', 'Sleep'] as const;
type Act = (typeof acts)[number];

export interface OwlsState {
  frame: number;
  triangles: number;
  owls: { id: string; act: string; flying: boolean; x: number; y: number; z: number }[];
  closeUp: string | null;
  night: boolean;
  words: string[];
}

declare global {
  interface Window {
    /** Present only with `?test=1`, which also stops the clock: `skip` moves it. */
    __owls?: { state(): OwlsState; skip(seconds: number): void };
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
  const say = (name: OwlCall) => sound.play(`owl-${name}`, (rate) => owlCall(name, rate));
  for (const name of owlCallNames) sound.prepare(`owl-${name}`, (rate) => owlCall(name, rate));
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => say('hoot'));

  const birds = owlDesigns.map((design, i) => {
    const x = (i - (owlDesigns.length - 1) / 2) * SPACING;
    // Everything of one Owl's turns together under the player's finger, flights and all.
    const stand = new THREE.Group();
    stand.position.x = x;
    const log = solid(new THREE.CylinderGeometry(0.15, 0.16, 1.15, 14).rotateZ(Math.PI / 2), paper(palette.bark));
    log.position.y = PERCH - 0.15;
    stand.add(log);
    for (const side of [-1, 1]) {
      const foot = solid(new THREE.BoxGeometry(0.1, PERCH - 0.12, 0.44), paper(palette.balsa));
      foot.position.set(side * 0.42, (PERCH - 0.12) / 2, 0);
      stand.add(foot);
    }
    const bird = new OwlBird(design);
    bird.place(new THREE.Vector3(0, PERCH, 0), 0);
    stand.add(bird.group);
    const maude = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!).root;
    maude.position.copy(MAUDE);
    maude.rotation.y = -0.9;
    stand.add(maude);
    const card = nameCard(`${i + 1}. ${design.name}`, design.motto);
    card.position.set(x, 0, 1.75);
    scene.add(stand, card);
    return { design, bird, stand, card };
  });

  /** What is still to happen, and in how many seconds. */
  let later: { left: number; run: () => void }[] = [];
  const after = (left: number, run: () => void) => later.push({ left, run });
  const voice = new PaperCard(document.body);
  let words: { text: CardText; left: number } | null = null;
  const speak = (call: OwlCall, seconds: number, ...lines: CardText['lines']) => {
    words = { text: { lines }, left: seconds };
    say(call);
  };

  const home = (bird: OwlBird) => {
    bird.place(new THREE.Vector3(0, PERCH, 0), 0);
    bird.watch(null);
    bird.do('perched');
  };
  /** One Owl's turn. */
  function perform(act: Act, bird: OwlBird): void {
    const perch = new THREE.Vector3(0, PERCH, 0);
    switch (act) {
      case 'Sit': return;
      case 'Talk':
        bird.do('talking');
        after(3.6, () => bird.do('perched'));
        return;
      case 'Fly':
        bird.flyTo([
          // Up and forward first, clear of the neighbours, then round behind them all.
          new THREE.Vector3(0.3, 1.15, 0.9), new THREE.Vector3(1.2, 2.1, 0.2), new THREE.Vector3(1.4, 2.4, -1.2),
          new THREE.Vector3(0, 2.3, -2.4), new THREE.Vector3(-0.9, 1.7, -1.9), new THREE.Vector3(-0.1, 0.95, -0.95), perch,
        ], 0);
        return;
      case 'Swoop':
        bird.place(new THREE.Vector3(-0.6, 3.3, -3.4), 0);
        bird.watch(MAUDE);
        // It stops short of her. This is only a rehearsal.
        bird.swoop(new THREE.Vector3(0.05, 0, 0.62), 0.9, () => {
          bird.do('sorry');
          speak('sorry', 2.6, 'I do beg your pardon.', 'You moved.');
          after(2.8, () => {
            bird.watch(null);
            bird.flyTo([new THREE.Vector3(-0.5, 0.75, 0.2), perch], 0);
          });
        });
        return;
      case 'Sleep':
        bird.do('dozing');
        after(3.4, () => bird.do('asleep'));
        return;
    }
  }

  let wide = false;
  function begin(act: Act): void {
    later = [];
    words = null;
    const chosen = birds.filter((_, i) => hand.closeUp === null || hand.closeUp === i);
    for (const { bird } of birds) home(bird);
    wide = act === 'Fly' || act === 'Swoop';
    aim();
    // In the air they need the room, so they go one by one.
    const turn = act === 'Fly' ? 5 : act === 'Swoop' ? 6.2 : 0;
    chosen.forEach(({ bird }, i) => (i * turn === 0 ? perform(act, bird) : after(i * turn, () => perform(act, bird))));
    if (act === 'Talk') speak('hello', 3.2, 'Good evening, little light.', 'Do keep moving.');
    if (act === 'Fly') say('hoot');
    if (act === 'Sleep') {
      speak('doze', 2.4, 'I shall be eating you', 'in just a mo\u2026');
      for (let i = 0; i < 4; i++) after(4 + i * 3.5, () => say('snore'));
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
    scene.background = fog.color = new THREE.Color(night ? palette.nightHaze : palette.inkBlue);
  }
  light();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const goal = { focus: new THREE.Vector3(), distance: 1 };
  const now = { focus: new THREE.Vector3(), distance: 0 };
  const hand = new Turntable(canvas, camera, { count: birds.length, spacing: SPACING }, 0.12, aim);

  function aim(): void {
    const { closeUp } = hand;
    const all = closeUp === null;
    birds.forEach(({ stand, card }, i) => (stand.visible = card.visible = all || i === closeUp));
    goal.focus.set(all ? 0 : birds[closeUp].stand.position.x, (all ? 0.95 : 0.88) + (wide ? 0.5 : 0), 0.3);
    goal.distance = framingDistance({
      halfWidth: (all ? SPACING + 1.6 : 1.35) + (wide ? 0.9 : 0), halfHeight: (all ? 1.8 : 2.02) + (wide ? 0.7 : 0), fov: FOV, aspect: camera.aspect,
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

  function play(step: number): void {
    const due = later.filter((one) => (one.left -= step) <= 0);
    later = later.filter((one) => one.left > 0);
    for (const { run } of due) run();
    for (const { bird } of birds) bird.update(step);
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
  window.__owls = {
    state: () => ({
      frame, night, triangles: renderer.info.render.triangles,
      owls: birds.map(({ design: { id }, bird }) => {
        const { x, y, z } = bird.group.position;
        return { id, act: bird.act, flying: bird.flying, x, y, z };
      }),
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
  message.textContent = `The Owl would not come: ${error instanceof Error ? error.message : String(error)}`;
});

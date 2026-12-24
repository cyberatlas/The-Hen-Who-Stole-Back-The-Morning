import * as THREE from 'three/webgpu';
import { Attention } from './core/attention';
import { framingDistance } from './core/camera';
import { Follow } from './core/follow';
import { ControlsTag } from './core/controlsTag';
import { Input } from './core/input';
import { frameSeconds } from './core/loop';
import { readParams } from './core/params';
import { keepPageStill } from './core/still';
import { Cue } from './core/cue';
import { Invitation } from './core/opening';
import { onTap } from './core/tap';
import { paperBehind } from './core/paper';
import { PeckButton } from './core/peckButton';
import { Beckon } from './core/beckon';
import { Sound } from './core/sound';
import { addSoundTag } from './core/soundTag';
import { WalkHint } from './core/walkHint';
import { exposeGame, type GameState } from './core/testMode';
import { flicker } from './light/flicker';
import { Hen } from './puppet/hen';
import { coopGround } from './rooms/coop/ground';
import { layout } from './rooms/coop/layout';
import { buildRoom } from './rooms/coop/room';
import { PaperCard } from './story/card';

const FOV = 30;
/** Three-quarter view: turned to one side and looking down. */
const VIEW = new THREE.Vector3(0.62, 0.72, 1).normalize();

/** How much around Maude stays on screen, in units: about two hens each way. */
const CLOSE = { halfWidth: 2.7, halfHeight: 2.3 };

/**
 * Test machines draw in software, about a second a picture. If every tick drew
 * one, clicks would queue behind the drawing until the test ran out of time.
 */
const TEST_DRAW_EVERY = 5;

async function start(): Promise<void> {
  const params = readParams(location.search, location.pathname);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;

  // Uses WebGPU where the browser has it, and WebGL 2 everywhere else.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const backend = 'isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl2';

  const sound = new Sound(window);
  const room = buildRoom(sound);
  const { reginald } = room;
  const card = new PaperCard(document.body);
  keepPageStill(window, canvas);
  const input = new Input(canvas);
  new ControlsTag(document.body);
  // Up the screen is away from the camera.
  const away = new THREE.Vector2(-VIEW.x, -VIEW.z).normalize();
  const maude = new Hen(layout.maude, coopGround(), { x: away.x, z: away.y }, [room.lantern.prop]);
  room.scene.add(maude.puppet.root, maude.bounce);
  const peckButton = new PeckButton(document.body, () => input.peck());
  const beckon = new Beckon(document.body, room.lantern);
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => reginald.answer('cluck'));
  if (params.compare) addCompareButton(corner, maude);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  if (params.opening) {
    const [x, , z] = layout.nest.position;
    maude.sitOn({ ...layout.seat, spot: { x, z } }, () => room.potato.rock());
  }
  const walkHint = params.opening ? new WalkHint(document.body) : null;

  // The game opens on both of them, because he is about to crow. Tests start on Maude.
  const attention = new Attention(params.opening ? 1 : 0);
  const stage = { x: layout.reginald.position[0], z: layout.reginald.position[2] };
  const follow = new Follow(attention.between(maude.motion.spot, stage), 0.55, layout.view);
  let distance = 1;

  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    distance = framingDistance({ ...CLOSE, fov: FOV, aspect: camera.aspect });
    // Fog starts past Maude, so the far walls soften and the night behind them goes blue.
    const fog = room.scene.fog as THREE.Fog;
    fog.near = distance + 1.5;
    fog.far = distance + 16;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  const cue = new Cue(sound, () => reginald.crow(() => maude.getUp()));
  // Tests start him themselves, unless they ask for the opening.
  const invitation = !params.opening ? null : new Invitation(sound, () => cue.ask());
  // Tap him to see it again. Talking to him with a peck will replace this.
  onTap(canvas, ({ x, y }) => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera);
    if (reginald.isUnder(ray)) cue.ask();
  });

  const speech = new THREE.Vector3();
  function placeCard(): void {
    card.show(reginald.words);
    speech.copy(reginald.speech).project(camera);
    // Shouting makes the card shake, in steps like everything else he does.
    const shake = reginald.words?.loud ? (reginald.pose % 2 ? 0.012 : -0.012) : 0;
    card.place(((speech.x + 1) / 2) * canvas.clientWidth, ((1 - speech.y) / 2) * canvas.clientHeight, shake - 0.012);
  }

  let tick = 0;
  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    seconds += step;
    maude.watch(reginald.performing ? { spot: stage, loud: reginald.words?.loud ?? false } : null);
    maude.update(input.push(), step, input.takePeck());
    invitation?.update();
    cue.update(step);
    attention.turn(reginald.performing || cue.waiting || (invitation?.waiting ?? false), step);
    follow.update(attention.between(maude.motion.spot, stage), maude.motion.velocity, step);
    camera.position.copy(VIEW).multiplyScalar(distance).add(follow.target);
    camera.lookAt(follow.target);
    // Test mode holds the flame still, so screenshots can be compared.
    room.lamp.setLevel(params.test ? 1 : flicker(seconds));
    // The lantern has its own flame, so it never flickers in step with the lamp.
    room.lantern.flame.setLevel(params.test ? 1 : flicker(seconds * 1.3 + 40));
    reginald.update(step);
    room.potato.update(step);
    walkHint?.update(maude.free, maude.travelled, step);
    placeCard();
    peckButton.invite(maude.inReach !== null);
    beckon.update(maude, camera, step);
  }
  renderer.setAnimationLoop((now: number) => {
    play(frameSeconds(now, previous));
    previous = now;
    tick += 1;
    if (params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    renderer.render(room.scene, camera);
    frame += 1;
  });

  if (params.debug) {
    const debug = document.querySelector<HTMLElement>('#debug')!;
    debug.hidden = false;
    const report = () => (debug.textContent = `Drawing with ${backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'}. ${sound.report}`);
    report();
    setInterval(report, 500);
  }

  if (params.test) {
    const state = (): GameState => {
      const fog = room.scene.fog as THREE.Fog;
      const { x, y, z } = camera.position;
      const onScreen = maude.puppet.root.position.clone().setY(0.5).project(camera);
      const { light } = room.lamp;
      const lantern = room.lantern.group.position;
      return {
        ready: frame > 0,
        room: 'coop',
        backend,
        frame,
        camera: { x, y, z },
        maudeOnScreen: { x: onScreen.x, y: onScreen.y },
        lamp: { x: light.position.x, y: light.position.y, z: light.position.z, intensity: light.intensity },
        lantern: { x: lantern.x, y: lantern.y, z: lantern.z, intensity: room.lantern.flame.light.intensity },
        maude: maude.state(),
        fog: { near: fog.near, far: fog.far },
        reginald: { beat: reginald.beat, pose: reginald.pose, words: reginald.words?.lines.slice() ?? [], heard: reginald.heard },
      };
    };
    const holdCrow = (at: number): void => {
      reginald.hold(at);
      // Long enough for the camera to be there already, so a slow machine need not wait.
      attention.turn(true, 60);
      follow.update(attention.between(maude.motion.spot, stage), maude.motion.velocity, 60);
    };
    const skip = (time: number): void => {
      for (let left = time; left > 0; left -= 1 / 60) play(1 / 60);
    };
    const holdRise = (at: number): void => {
      maude.holdRise(at);
      attention.turn(false, 60);
      follow.update(maude.motion.spot, maude.motion.velocity, 60);
    };
    exposeGame({ state, crow: () => reginald.crow(() => maude.getUp()), holdCrow, holdRise, skip });
  }
}

/** For choosing between the two versions of art rule 2 on a real device. */
function addCompareButton(parent: HTMLElement, maude: Hen): void {
  const button = document.createElement('button');
  button.className = 'tag';
  const label = () => (button.textContent = maude.stepsPosition ? 'Movement: stepped' : 'Movement: smooth');
  button.addEventListener('click', () => {
    maude.stepsPosition = !maude.stepsPosition;
    label();
    // Otherwise the space bar would press it again.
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

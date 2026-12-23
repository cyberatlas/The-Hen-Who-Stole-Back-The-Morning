import * as THREE from 'three/webgpu';
import { framingDistance } from './core/camera';
import { Follow } from './core/follow';
import { ControlsTag } from './core/controlsTag';
import { frameSeconds } from './core/loop';
import { readParams } from './core/params';
import { Input } from './core/input';
import { keepPageStill } from './core/still';
import { paperBehind } from './core/paper';
import { PeckButton } from './core/peckButton';
import { Beckon } from './core/beckon';
import { exposeState } from './core/testMode';
import { flicker } from './light/flicker';
import { Hen } from './puppet/hen';
import { coopGround } from './rooms/coop/ground';
import { layout } from './rooms/coop/layout';
import { buildRoom } from './rooms/coop/room';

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

  const room = buildRoom();
  keepPageStill(window, canvas);
  const input = new Input(canvas);
  new ControlsTag(document.body);
  // Up the screen is away from the camera.
  const away = new THREE.Vector2(-VIEW.x, -VIEW.z).normalize();
  const maude = new Hen(layout.maude, coopGround(), { x: away.x, z: away.y }, [room.lantern.prop]);
  room.scene.add(maude.puppet.root, maude.bounce);
  const peckButton = new PeckButton(document.body, () => input.peck());
  const beckon = new Beckon(document.body, room.lantern);
  if (params.compare) addCompareButton(maude);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  const follow = new Follow(maude.motion.spot, 0.55, layout.view);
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

  let tick = 0;
  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const step = frameSeconds(now, previous);
    seconds += step;
    previous = now;
    maude.update(input.push(), step, input.takePeck());
    follow.update(maude.motion.spot, maude.motion.velocity, step);
    camera.position.copy(VIEW).multiplyScalar(distance).add(follow.target);
    camera.lookAt(follow.target);
    // Test mode holds the flame still, so screenshots can be compared.
    room.lamp.setLevel(params.test ? 1 : flicker(seconds));
    // The lantern has its own flame, so it never flickers in step with the lamp.
    room.lantern.flame.setLevel(params.test ? 1 : flicker(seconds * 1.3 + 40));
    peckButton.invite(maude.inReach !== null);
    beckon.update(maude, camera, step);
    tick += 1;
    if (params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    renderer.render(room.scene, camera);
    frame += 1;
  });

  if (params.debug) {
    const debug = document.querySelector<HTMLElement>('#debug')!;
    debug.hidden = false;
    debug.textContent = `Drawing with ${backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'}`;
  }

  if (params.test) {
    exposeState(() => {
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
      };
    });
  }
}

/** For choosing between the two versions of art rule 2 on a real device. */
function addCompareButton(maude: Hen): void {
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
  document.body.append(button);
  paperBehind(button, 'slip');
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

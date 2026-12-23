import * as THREE from 'three/webgpu';
import { frameCorners } from './core/camera';
import { frameSeconds } from './core/loop';
import { readParams } from './core/params';
import { Sound } from './core/sound';
import { exposeGame, type GameState } from './core/testMode';
import { flicker } from './light/flicker';
import { buildRoom } from './rooms/coop/room';
import { PaperCard } from './story/card';

const FOV = 30;
/** Three-quarter view: turned to one side and looking down. */
const VIEW = new THREE.Vector3(0.62, 0.72, 1).normalize();

/** How long Reginald gathers himself after the room appears. */
const CROW_AFTER = 2;

async function start(): Promise<void> {
  const params = readParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;

  // Uses WebGPU where the browser has it, and WebGL 2 everywhere else.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const backend = 'isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl2';

  const room = buildRoom(new Sound(window));
  const { reginald } = room;
  const card = new PaperCard(document.body);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const { target, distance } = frameCorners(room.corners, { view: VIEW, fov: FOV, aspect: camera.aspect, margin: 0.06 });
    camera.position.copy(VIEW).multiplyScalar(distance).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    // Fog starts just past the room, however far back the camera has to stand.
    const fog = room.scene.fog as THREE.Fog;
    fog.near = distance - 1;
    fog.far = distance + 14;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  // Tap him to see it again. Talking to him with a peck will replace this.
  canvas.addEventListener('click', ({ clientX, clientY }) => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((clientX / canvas.clientWidth) * 2 - 1, 1 - (clientY / canvas.clientHeight) * 2), camera);
    if (reginald.isUnder(ray)) reginald.crow();
  });

  const speech = new THREE.Vector3();
  function placeCard(): void {
    card.show(reginald.words);
    speech.copy(reginald.speech).project(camera);
    // Shouting makes the card shake, in steps like everything else he does.
    const shake = reginald.words?.loud ? (reginald.pose % 2 ? 0.012 : -0.012) : 0;
    card.place(((speech.x + 1) / 2) * canvas.clientWidth, ((1 - speech.y) / 2) * canvas.clientHeight, shake - 0.012);
  }

  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const step = frameSeconds(now, previous);
    // Tests start him themselves.
    if (!params.test && seconds < CROW_AFTER && seconds + step >= CROW_AFTER) reginald.crow();
    seconds += step;
    previous = now;
    // Test mode holds the flame still, so screenshots can be compared.
    room.lamp.setLevel(params.test ? 1 : flicker(seconds));
    // The lantern has its own flame, so it never flickers in step with the lamp.
    room.lantern.flame.setLevel(params.test ? 1 : flicker(seconds * 1.3 + 40));
    reginald.update(step);
    placeCard();
    renderer.render(room.scene, camera);
    frame += 1;
  });

  if (params.debug) {
    const debug = document.querySelector<HTMLElement>('#debug')!;
    debug.hidden = false;
    debug.textContent = `Drawing with ${backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'}`;
  }

  if (params.test) {
    const state = (): GameState => {
      const fog = room.scene.fog as THREE.Fog;
      const { x, y, z } = camera.position;
      const { light } = room.lamp;
      const lantern = room.lantern.group.position;
      return {
        ready: frame > 0,
        room: 'coop',
        backend,
        frame,
        camera: { x, y, z },
        lamp: { x: light.position.x, y: light.position.y, z: light.position.z, intensity: light.intensity },
        lantern: { x: lantern.x, y: lantern.y, z: lantern.z, intensity: room.lantern.flame.light.intensity },
        fog: { near: fog.near, far: fog.far },
        reginald: { beat: reginald.beat, pose: reginald.pose, words: reginald.words?.lines.slice() ?? [], heard: reginald.heard },
      };
    };
    exposeGame({ state, crow: () => reginald.crow(), holdCrow: (at) => reginald.hold(at) });
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

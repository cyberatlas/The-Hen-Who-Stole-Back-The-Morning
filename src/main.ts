import * as THREE from 'three/webgpu';
import { framingDistance } from './core/camera';
import { frameSeconds } from './core/loop';
import { readParams } from './core/params';
import { exposeState } from './core/testMode';
import { flicker } from './light/flicker';
import { buildRoom } from './rooms/coop/room';

const FOV = 30;
/** Three-quarter view: turned to one side and looking down. */
const VIEW = new THREE.Vector3(0.62, 0.72, 1).normalize();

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

  const room = buildRoom();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = framingDistance({ halfWidth: room.halfWidth, halfHeight: room.halfHeight, fov: FOV, aspect: camera.aspect });
    camera.position.copy(VIEW).multiplyScalar(distance).add(room.focus);
    camera.lookAt(room.focus);
    camera.updateProjectionMatrix();
    // Fog starts just past the room, however far back the camera has to stand.
    const fog = room.scene.fog as THREE.Fog;
    fog.near = distance - 1;
    fog.far = distance + 14;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  renderer.setAnimationLoop((now: number) => {
    seconds += frameSeconds(now, previous);
    previous = now;
    // Test mode holds the flame still, so screenshots can be compared.
    room.lamp.intensity = room.lampRest * (params.test ? 1 : flicker(seconds));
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
      const lamp = room.lamp.position;
      return {
        ready: frame > 0,
        room: 'coop',
        backend,
        frame,
        camera: { x, y, z },
        lamp: { x: lamp.x, y: lamp.y, z: lamp.z, intensity: room.lamp.intensity },
        fog: { near: fog.near, far: fog.far },
      };
    });
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});

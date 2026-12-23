import * as THREE from 'three/webgpu';
import { framingDistance } from '../core/camera';
import { frameSeconds } from '../core/loop';
import { readParams } from '../core/params';
import { flicker } from '../light/flicker';
import { palette } from '../light/palette';
import { paper, seeded, solid } from './craft';
import { designs, type MaudeDesign } from './designs';
import { buildMaude } from './maude';

/** The page at maude.html: three hens on a craft table, to choose one from. */

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __showcase?: { state(): { frame: number; triangles: number; hens: string[]; turn: number; closeUp: string | null } };
  }
}

const FOV = 26;
const SPACING = 1.75;
/** The same downward tilt as the game's camera, so she is judged from the angle she is played at. */
const VIEW = new THREE.Vector3(0, 0.61, 1).normalize();
const START_TURN = 0.85;

function nameCard(design: MaudeDesign, number: number): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 320;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#e2d8d0';
  pen.fillRect(0, 0, 768, 320);
  pen.fillStyle = '#2b2030';
  pen.textAlign = 'center';
  pen.font = 'bold 104px Georgia, serif';
  pen.fillText(`${number}. ${design.name}`, 384, 150);
  pen.font = 'italic 62px Georgia, serif';
  pen.fillText(design.motto, 384, 248);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const group = new THREE.Group();
  const front = solid(new THREE.BoxGeometry(1.3, 0.54, 0.014), paper(0xffffff));
  (front.material as THREE.MeshStandardMaterial).map = texture;
  front.rotation.x = -0.5;
  front.position.y = 0.24;
  const back = solid(new THREE.BoxGeometry(1.3, 0.54, 0.014), paper(0xcfc4bc));
  back.rotation.x = 0.5;
  back.position.set(0, 0.24, -0.26);
  group.add(front, back);
  group.rotation.y = (number - 2) * -0.05;
  return group;
}

function table(): THREE.Group {
  const rand = seeded(5);
  const group = new THREE.Group();
  for (let i = 0; i < 42; i++) {
    const color = new THREE.Color(palette.cardboard).offsetHSL((rand() - 0.5) * 0.02, -0.08, (rand() - 0.5) * 0.06);
    const plank = solid(new THREE.BoxGeometry(60, 0.1, 0.68), paper(color.getHex()));
    plank.position.set((rand() - 0.5) * 3, -0.05 - rand() * 0.012, 14 - i * 0.7);
    group.add(plank);
  }
  return group;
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
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.6), table());
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.1);
  moon.position.set(5, 5, -6);
  scene.add(moon);

  const lampRest = 62;
  const lamp = new THREE.PointLight(palette.amber, lampRest, 16, 1.5);
  lamp.position.set(-1.1, 4.2, 3.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 0.5;
  lamp.shadow.bias = -0.001;
  lamp.shadow.normalBias = 0.012;
  lamp.shadow.radius = 3;
  scene.add(lamp);

  const stands = designs.map((design, i) => {
    const x = (i - 1) * SPACING;
    const stand = new THREE.Group();
    stand.position.x = x;
    const plate = solid(new THREE.CylinderGeometry(0.76, 0.78, 0.05, 48), paper(palette.tin));
    plate.position.y = 0.025;
    const hen = buildMaude(design).root;
    hen.position.y = 0.05;
    stand.add(plate, hen);
    const card = nameCard(design, i + 1);
    card.position.set(x, 0, 1.22);
    scene.add(stand, card);
    return stand;
  });

  let turn = START_TURN;
  let closeUp: number | null = null;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const goal = { focus: new THREE.Vector3(), distance: 1 };
  const now = { focus: new THREE.Vector3(), distance: 0 };

  function aim(): void {
    const all = closeUp === null;
    goal.focus.set(all ? 0 : (closeUp! - 1) * SPACING, all ? 0.62 : 0.72, all ? 0.25 : 0.2);
    goal.distance = framingDistance({
      halfWidth: all ? SPACING + 0.98 : 0.95, halfHeight: all ? 1.5 : 1.4, fov: FOV, aspect: camera.aspect,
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

  // Drag to turn all three together; tap one to come closer, tap again to go back.
  let drag: { x: number; turn: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, turn, moved: false };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const distance = event.clientX - drag.x;
    if (Math.abs(distance) > 8) drag.moved = true;
    if (drag.moved) turn = drag.turn + distance * 0.008;
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('pointerup', (event) => {
    if (drag && !drag.moved) {
      if (closeUp === null) {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(
          new THREE.Vector2((event.clientX / canvas.clientWidth) * 2 - 1, 1 - (event.clientY / canvas.clientHeight) * 2),
          camera,
        );
        // Where the tap crosses the upright plane the hens stand in.
        const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
        if (hit) closeUp = THREE.MathUtils.clamp(Math.round(hit.x / SPACING) + 1, 0, designs.length - 1);
      } else {
        closeUp = null;
      }
      aim();
    }
    drag = null;
  });

  const hint = document.querySelector<HTMLElement>('#debug')!;
  hint.textContent = 'Drag to turn them. Tap one to look closer, tap again to go back.';

  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  renderer.setAnimationLoop((time: number) => {
    const step = frameSeconds(time, previous);
    seconds += step;
    previous = time;
    const ease = params.test ? 1 : 1 - Math.exp(-step * 6);
    now.focus.lerp(goal.focus, ease);
    now.distance += (goal.distance - now.distance) * ease;
    camera.position.copy(VIEW).multiplyScalar(now.distance).add(now.focus);
    camera.lookAt(now.focus);
    fog.near = now.distance + 1;
    fog.far = now.distance + 9;
    for (const stand of stands) stand.rotation.y = turn;
    lamp.intensity = lampRest * (params.test ? 1 : flicker(seconds));
    renderer.render(scene, camera);
    frame += 1;
  });

  if (params.test) {
    window.__showcase = {
      state: () => ({ frame, triangles: renderer.info.render.triangles, hens: designs.map(({ id }) => id), turn, closeUp: closeUp === null ? null : designs[closeUp].id }),
    };
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The hens would not load: ${error instanceof Error ? error.message : String(error)}`;
});

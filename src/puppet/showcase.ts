import * as THREE from 'three/webgpu';
import { framingDistance } from '../core/camera';
import { frameSeconds } from '../core/loop';
import { readParams } from '../core/params';
import { flicker } from '../light/flicker';
import { palette } from '../light/palette';
import { paper, solid } from './craft';
import { craftTable, nameCard, tableLamp, Turntable } from './craftTable';
import { designs } from './designs';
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
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.6), craftTable());
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.1);
  moon.position.set(5, 5, -6);
  scene.add(moon);

  const lampRest = 62;
  const lamp = tableLamp(lampRest);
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
    const card = nameCard(`${i + 1}. ${design.name}`, design.motto);
    card.rotation.y = (i - 1) * -0.05;
    card.position.set(x, 0, 1.22);
    scene.add(stand, card);
    return stand;
  });

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const goal = { focus: new THREE.Vector3(), distance: 1 };
  const now = { focus: new THREE.Vector3(), distance: 0 };
  const hand = new Turntable(canvas, camera, { count: designs.length, spacing: SPACING }, START_TURN, aim);

  function aim(): void {
    const { closeUp } = hand;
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
    for (const stand of stands) stand.rotation.y = hand.turn;
    lamp.intensity = lampRest * (params.test ? 1 : flicker(seconds));
    renderer.render(scene, camera);
    frame += 1;
  });

  if (params.test) {
    window.__showcase = {
      state: () => ({ frame, triangles: renderer.info.render.triangles, hens: designs.map(({ id }) => id), turn: hand.turn, closeUp: hand.closeUp === null ? null : designs[hand.closeUp].id }),
    };
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The hens would not load: ${error instanceof Error ? error.message : String(error)}`;
});

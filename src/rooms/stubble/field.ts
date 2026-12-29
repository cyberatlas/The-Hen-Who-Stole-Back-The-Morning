import * as THREE from 'three/webgpu';
import type { Ground, Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { seeded } from '../../core/random';
import { box, card, rod } from '../craft';
import { buildScarecrow } from '../scarecrow';
import { softShadow } from '../yard/tracks';
import { ditchPlan, scarecrowAt } from './ditchLayout';
import { Course } from './ditchLight';
import { buildCreek } from './creek';
import { field } from './layout';
import { buildSnow, inTheBank, lie, onTheFlat } from './snow';

/** The top of the snow. */
export const SNOW = 0;
/** How far above its branch the middle of the Owl is, which is where the light has to land. */
export const OWL_SITS = 0.75;

const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export const isHidden = (spot: Spot) => field.bundles.some((bundle) => away(spot, bundle) < field.bundle.hides);
/** She has come as far as the ice. */
export const isAcross = (spot: Spot) => spot.z < field.ice.z + 0.6;

export function stubbleGround(): Ground {
  const { halfWidth, from, to, bundles, bundle } = field;
  return {
    bounds: { minX: -halfWidth, maxX: halfWidth, minZ: to, maxZ: from },
    solids: [...bundles.map((spot) => ({ kind: 'circle' as const, ...spot, radius: bundle.radius })), { kind: 'circle', ...scarecrowAt, radius: 0.3 }],
    height: () => SNOW,
    outdoors: () => 1,
  };
}

/** How far a stalk goes down, so that it still stands when she digs beside it. */
const ROOTS = 0.24;

/** Many copies of one stick, each leaning its own way: `way` as a heading, `lean` in radians. */
export function sticks(spots: { x: number; z: number; tall: number; lean: number; way: number }[], thick: number, color: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(thick * 0.8, thick, 1, 6).translate(0, 0.5, 0), card(color), spots.length);
  const stick = new THREE.Object3D();
  const axis = new THREE.Vector3();
  spots.forEach(({ x, z, tall, lean, way }, i) => {
    stick.position.set(x, SNOW - ROOTS, z);
    stick.quaternion.setFromAxisAngle(axis.set(Math.cos(way), 0, -Math.sin(way)), lean);
    stick.scale.set(1, tall + ROOTS, 1);
    stick.updateMatrix();
    mesh.setMatrixAt(i, stick.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // They reach right across the field, so there is no use in checking whether they are in view.
  mesh.frustumCulled = false;
  return mesh;
}

/** Corn stalks tied together at the waist, on a ring of trampled straw that shows how far it hides her. */
function bundle({ x, z }: Spot, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(seed);
  group.position.set(x, SNOW, z);
  const { radius, hides } = field.bundle;
  const stalks = new THREE.Mesh(new THREE.CylinderGeometry(0.2, radius, 1.25, 11), card(palette.straw));
  stalks.position.y = 0.6;
  const tops = sticks(Array.from({ length: 26 }, () => {
    const [way, out] = [rand() * Math.PI * 2, rand()];
    return { x: Math.sin(way) * out * 0.17, z: Math.cos(way) * out * 0.17, tall: 0.5 + rand() * 0.35, lean: 0.1 + out * 0.4, way };
  }), 0.04, palette.straw);
  tops.position.y = 1.38;
  const string = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 18).rotateX(Math.PI / 2), card(palette.yarn));
  string.position.y = 1.21;
  group.add(stalks, tops, string);
  stalks.castShadow = true;
  const straw = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.01, 0.022), card(palette.straw), 210);
  const piece = new THREE.Object3D();
  for (let i = 0; i < straw.count; i++) {
    const [angle, reach] = [rand() * Math.PI * 2, radius + (hides - radius) * rand() ** 0.75];
    piece.position.set(Math.sin(angle) * reach, 0.03 + rand() * 0.02, Math.cos(angle) * reach);
    piece.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.2);
    piece.updateMatrix();
    straw.setMatrixAt(i, piece.matrix);
  }
  const shadow = softShadow();
  shadow.position.y = 0.02;
  shadow.scale.setScalar(1.2);
  group.add(straw, shadow);
  return group;
}

/** A dead tree with one branch fit for an Owl, whose middle is at `perch`. */
function perchTree(perch: THREE.Vector3): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(perch.x, SNOW, perch.z);
  const bark = card(palette.farWood);
  const limb = (long: number, thick: number, at: [number, number, number], lean: number) => {
    const piece = rod(long, thick, bark);
    piece.position.set(...at);
    piece.rotation.z = lean;
    tree.add(piece);
  };
  const branch = perch.y - OWL_SITS;
  limb(perch.y + 0.5, 0.13, [0.85, perch.y / 2 + 0.1, 0], 0.07);
  limb(1.5, 0.07, [0.1, branch - 0.06, 0], Math.PI / 2 - 0.08);
  limb(1.2, 0.07, [1.2, perch.y + 0.55, 0], -0.5);
  const shadow = softShadow();
  shadow.position.set(0.93, 0.02, 0);
  shadow.scale.setScalar(0.5);
  tree.add(shadow);
  return tree;
}

export interface Field {
  scene: THREE.Scene;
  moon: THREE.DirectionalLight;
  /** The sheet of snow that can be dug. */
  loose: THREE.Mesh;
}

/** The Stubble: snow, rows of cut corn, bundles, the scarecrow at the far side and the Owl's tree. */
export function buildField(perch: THREE.Vector3): Field {
  const course = new Course(ditchPlan.course);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.nightHaze);
  scene.fog = new THREE.Fog(palette.nightHaze, 12, 40);
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.1));
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.1);
  moon.position.set(5, 8, 8);
  scene.add(moon);

  const { halfWidth, from, to, bundles } = field;
  const foot = scarecrowAt;
  const { group: snow, loose } = buildSnow();
  scene.add(snow, buildCreek());

  const rand = seeded(733);
  const lean = () => ({ lean: (rand() - 0.5) * 0.5, way: rand() * Math.PI * 2 });
  const mat = { x: ditchPlan.course[0].x + ditchPlan.mat.x, z: ditchPlan.course[0].z + ditchPlan.mat.z };
  const stubs = [];
  for (let z = -2.6; z > to; z -= 1.5) {
    for (let x = -halfWidth; x < halfWidth; x += 0.42) {
      const spot = { x: x + (rand() - 0.5) * 0.2, z: z + (rand() - 0.5) * 0.25 };
      if (rand() < 0.2 || inTheBank(spot) || !onTheFlat(spot) || course.nearest(spot).away < 0.95 || away(spot, mat) < 0.6 || away(spot, { x: foot.x + 0.6, z: foot.z + 0.8 }) < 3.4 || bundles.some((one) => away(spot, one) < field.bundle.hides)) continue;
      stubs.push({ ...spot, tall: 0.16 + rand() * 0.22, ...lean() });
    }
  }
  // Corn nobody cut, thick enough to say that the field ends here.
  const tall = [];
  for (let z = from + 1; z > to - 0.2; z -= 0.42) {
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
      tall.push({ x: side * (halfWidth + 0.25 + row * 0.5 + rand() * 0.3), z: z + rand() * 0.4, tall: 1 + rand() * 0.7, ...lean() });
    }
  }
  scene.add(sticks(stubs, 0.028, palette.bark), sticks(tall, 0.035, palette.straw));

  // The way she came: two rails, low enough to see over.
  for (const y of [0.35, 0.7]) {
    const rail = box(halfWidth * 2 + 1, 0.09, 0.06, card(palette.farWood));
    rail.position.set(0, y, field.fence.z);
    scene.add(rail);
  }

  bundles.forEach((spot, i) => scene.add(bundle(spot, 901 + i * 31)));
  const scarecrow = buildScarecrow(1.7);
  scarecrow.position.set(foot.x, SNOW, foot.z);
  const under = softShadow();
  under.position.set(foot.x, SNOW + 0.02, foot.z);
  under.scale.setScalar(0.6);
  // A painted glow at his feet: the lantern stays the only lamp.
  const glow = halo(1.9, 0.4);
  glow.position.set(foot.x, 1, foot.z + 0.4);
  // The same patch of light, lying on the snow.
  const { map, color, blending } = glow.material;
  const patch = new THREE.PlaneGeometry(6.4, 6.4, 80, 80).rotateX(-Math.PI / 2).translate(foot.x, 0, foot.z + 0.3);
  const spots = patch.getAttribute('position');
  for (let i = 0; i < spots.count; i++) spots.setY(i, lie({ x: spots.getX(i), z: spots.getZ(i) }) + 0.03);
  const pool = new THREE.Mesh(patch, new THREE.MeshBasicMaterial({ map, color, blending, transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
  scene.add(scarecrow, under, glow, pool, perchTree(perch));
  return { scene, moon, loose };
}

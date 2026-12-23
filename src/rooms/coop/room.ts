import * as THREE from 'three/webgpu';
import { palette } from '../../light/palette';

/** The empty room: floor, two walls, one hanging lamp and fog. */
export interface Room {
  scene: THREE.Scene;
  lamp: THREE.PointLight;
  lampRest: number;
  /** The point the camera looks at, and how much around it must stay on screen. */
  focus: THREE.Vector3;
  halfWidth: number;
  halfHeight: number;
}

const FLOOR = 8;

/** A repeatable random number, so the room looks the same on every load. */
function random(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Speckles and fibres, so flat colour reads as card and felt, not plastic. */
function paperGrain(): THREE.DataTexture {
  const size = 128;
  const rand = random(7);
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    let fibre = 0;
    for (let x = 0; x < size; x++) {
      fibre = fibre * 0.8 + (rand() - 0.5) * 0.2;
      const shade = Math.min(255, Math.round(226 + fibre * 150 + (rand() - 0.5) * 46));
      data.fill(shade, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const grain = paperGrain();

function card(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: grain, roughness: 0.95, metalness: 0 });
}

function box(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Slightly uneven boards, like balsa glued down by hand. */
function boards(count: number, length: number, base: number, rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const width = FLOOR / count;
  for (let i = 0; i < count; i++) {
    const color = new THREE.Color(base).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.09);
    const board = box(width - 0.04, 0.12 + rand() * 0.025, length, card(color.getHex()));
    board.position.x = -FLOOR / 2 + width * (i + 0.5);
    board.rotation.y = (rand() - 0.5) * 0.004;
    group.add(board);
  }
  return group;
}

function straw(rand: () => number): THREE.InstancedMesh {
  const count = 420;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.008, 0.018), card(palette.straw), count);
  const piece = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    // More straw drifts into the back corner than lies in the middle.
    const corner = i % 2 === 0;
    const spread = corner ? 2.6 : FLOOR - 0.6;
    piece.position.set(
      -FLOOR / 2 + 0.3 + rand() ** (corner ? 2 : 1) * spread,
      0.082 + rand() * 0.02,
      -FLOOR / 2 + 0.3 + rand() ** (corner ? 2 : 1) * spread,
    );
    piece.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI, (rand() - 0.5) * 0.15);
    piece.scale.setScalar(0.5 + rand() * 0.8);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.receiveShadow = true;
  return mesh;
}

/** A paper lantern on a string. Its own parts cast no shadow, so it can glow. */
function hangingLamp(): THREE.Group {
  const group = new THREE.Group();
  const tin = card(palette.tin);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 14, 6), tin);
  string.position.y = 7.35;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 8), tin);
  cap.position.y = 0.33;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.07, 8), tin);
  foot.position.y = -0.27;
  const paper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.46, 8),
    new THREE.MeshBasicMaterial({ color: palette.amberCore, fog: false }),
  );
  group.add(string, cap, paper, foot);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.018), tin);
    rib.position.set(Math.sin(angle) * 0.2, 0, Math.cos(angle) * 0.2);
    group.add(rib);
  }
  return group;
}

export function buildRoom(): Room {
  const rand = random(12);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.inkBlue);
  scene.fog = new THREE.Fog(palette.inkBlue, 12, 26);

  // The night around the room: blue, dim, and casting no shadows.
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.1));
  const moon = new THREE.DirectionalLight(palette.moonBlue, 0.7);
  moon.position.set(6, 9, 3);
  scene.add(moon);

  // Snow outside the walls, fading into the fog.
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), card(palette.lilacSnow));
  snow.rotation.x = -Math.PI / 2;
  snow.position.y = -0.12;
  snow.receiveShadow = false;
  scene.add(snow);

  scene.add(boards(14, FLOOR, palette.balsa, rand), straw(rand));

  const back = boards(11, 0.18, palette.barnRed, rand);
  const side = boards(11, 0.18, palette.barnRed, rand);
  for (const wall of [back, side]) {
    for (const board of wall.children) {
      const height = 1.9 + rand() * 0.25;
      board.scale.y = height / 0.13;
      board.position.y = height / 2;
    }
  }
  back.position.z = -FLOOR / 2 - 0.09;
  side.position.x = -FLOOR / 2 - 0.09;
  side.rotation.y = Math.PI / 2;
  scene.add(back, side);

  const post = card(palette.cardboard);
  for (const [x, z] of [[-4.05, -4.05], [4.05, -4.05], [-4.05, 4.05]] as const) {
    const corner = box(0.3, 2.5, 0.3, post);
    corner.position.set(x, 1.25, z);
    scene.add(corner);
  }

  const lantern = hangingLamp();
  lantern.position.set(-0.7, 1.9, -0.9);
  scene.add(lantern);

  // The one main lamp, and the only light that casts shadows.
  const lampRest = 26;
  const lamp = new THREE.PointLight(palette.amber, lampRest, 10.5, 1.5);
  lamp.position.copy(lantern.position);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.1;
  lamp.shadow.bias = -0.002;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 4;
  scene.add(lamp);

  return { scene, lamp, lampRest, focus: new THREE.Vector3(0, 0.7, 0), halfWidth: 6.1, halfHeight: 4.6 };
}

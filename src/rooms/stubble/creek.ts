import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { palette } from '../../light/palette';
import { box, card, rod } from '../craft';
import { softShadow } from '../yard/tracks';
import { field } from './layout';

const { creek } = field;
/** Under the edge of the snow. */
const ICE = -0.2;

/** Where the goose is, who can be heard and not seen. */
export const gooseAt = new THREE.Vector3(1.4, 0.9, creek.z - creek.wide - 0.6);

/** Blue card under plastic wrap, wide enough to need permission. */
function ice(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(36, creek.wide + 2, 300, 100).rotateX(-Math.PI / 2).translate(0, ICE, creek.z - creek.wide / 2);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 3);
  const [deep, pale, color] = [new THREE.Color(0x4a6cb4), new THREE.Color(0xb4ccf6), new THREE.Color()];
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [points.getX(i), points.getZ(i)];
    const crumple = Math.abs(Math.sin(x * 2.1 + z * 1.7 + Math.sin(z * 1.9 + x * 0.6) * 1.5)) * Math.abs(Math.sin(z * 2.6 - x * 1.5 + Math.sin(x * 1.7)));
    points.setY(i, ICE + crumple * 0.035);
    color.lerpColors(deep, pale, THREE.MathUtils.clamp(0.2 + crumple * 0.55 + 0.18 * Math.sin(x * 0.7 + z * 0.9), 0, 1)).toArray(colors, i * 3);
  }
  shape.computeVertexNormals();
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const wrap = card(0xffffff);
  wrap.vertexColors = true;
  wrap.roughness = 0.24;
  return new THREE.Mesh(shape, wrap);
}

/** A post with far too many notices pinned to it. None can be read, which is the point of them. */
function notices(x: number, z: number): THREE.Group {
  const post = new THREE.Group();
  const rand = seeded(1207);
  const stake = rod(1.5, 0.045, card(palette.farWood));
  stake.position.y = 0.5;
  const board = box(0.74, 0.62, 0.035, card(palette.farWood));
  board.position.set(0, 0.92, 0.05);
  post.add(stake, board);
  const [ink, paper, pin] = [card(palette.shade), card(palette.tagPaper), card(palette.yarn)];
  paper.side = THREE.DoubleSide;
  for (const [px, py, wide, tall] of [[-0.2, 0.98, 0.26, 0.36], [0.17, 1.03, 0.29, 0.25], [0.14, 0.75, 0.24, 0.24], [-0.24, 0.7, 0.2, 0.17], [0.34, 0.82, 0.16, 0.26]]) {
    const sheet = new THREE.Group();
    sheet.add(new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), paper));
    for (let row = 0; row < tall / 0.045 - 2; row++) {
      const long = wide * (row === 0 ? 0.5 : 0.55 + rand() * 0.25);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(long, row === 0 ? 0.02 : 0.009), ink);
      line.position.set(row === 0 ? 0 : (long - wide * 0.8) / 2, tall / 2 - 0.05 - row * 0.042, 0.002);
      sheet.add(line);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), pin);
    head.position.set(0, tall / 2 - 0.02, 0.008);
    sheet.add(head);
    sheet.position.set(px, py, 0.072 + rand() * 0.012);
    sheet.rotation.z = (rand() - 0.5) * 0.2;
    post.add(sheet);
  }
  const shadow = softShadow();
  shadow.position.y = 0.05;
  shadow.scale.setScalar(0.35);
  post.add(shadow);
  post.position.set(x, 0, z);
  post.rotation.set(-0.12, 0.16, 0.05);
  post.traverse((piece) => (piece.castShadow = true));
  shadow.castShadow = false;
  return post;
}

/** Dry reeds with felt heads, along both banks. */
function reeds(): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(53);
  const count = 90;
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.017, 1, 5).translate(0, 0.5, 0), card(palette.straw), count);
  const heads = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.036, 0.13, 4, 8), card(palette.bark), count);
  const one = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const far = i % 3 !== 0;
    const x = far ? (rand() - 0.5) * 24 : (rand() < 0.5 ? -1 : 1) * (2.9 + rand() * 7);
    const tall = 0.7 + rand() * 0.7;
    one.position.set(x, far ? -0.1 : -0.25, far ? creek.z - creek.wide + 0.1 - rand() * 0.6 : creek.z - 0.1 - rand() * 0.3);
    one.rotation.set((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3);
    one.scale.set(1, tall, 1);
    one.updateMatrix();
    stems.setMatrixAt(i, one.matrix);
    one.position.add(new THREE.Vector3(0, tall, 0).applyEuler(one.rotation));
    one.scale.setScalar(1);
    one.updateMatrix();
    heads.setMatrixAt(i, one.matrix);
  }
  for (const mesh of [stems, heads]) mesh.frustumCulled = false;
  group.add(stems, heads);
  return group;
}

/** The end of the field: Chapter 3 begins on the other side. */
export function buildCreek(): THREE.Group {
  const group = new THREE.Group();
  group.add(ice(), reeds(), notices(-1.75, creek.z + 0.55));
  return group;
}

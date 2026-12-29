import * as THREE from 'three/webgpu';
import type { Solid, Spot } from '../../core/collide';
import { cottonSnow, layCotton } from '../yard/cotton';
import { campPlan, scarecrowAt } from './ditchLayout';
import { field } from './layout';

/** How the snow of the field lies: flat, but for one bank, what the scarecrow's stub has melted, and the creek. */

const { smoothstep } = THREE.MathUtils;
const { bank, creek } = field;
const from = (spot: Spot, at: Spot) => Math.hypot(spot.x - scarecrowAt.x - at.x, spot.z - scarecrowAt.z - at.z);

/** How high the bank stands here. It sags where somebody small went in. */
export function bankAt({ x, z }: Spot): number {
  const out = Math.abs(z - bank.z + 0.12 * Math.sin(x * 1.1)) / bank.half;
  if (out >= 1) return 0;
  const way = field.buried.find(({ name }) => name === 'bank')!;
  const sag = 0.24 * Math.exp(-(((x - way.x) / 0.75) ** 2));
  return bank.high * (1 + 0.14 * Math.sin(x * 1.7 + 1) + 0.06 * Math.sin(x * 4.3)) * (1 - sag) * smoothstep(1 - out, 0, 0.85);
}

export const inTheBank = ({ z }: Spot): boolean => Math.abs(z - bank.z) < bank.half + 0.3;

/** How much lower it is in front of the scarecrow. */
function melted(spot: Spot): number {
  const { stub, dent } = campPlan;
  const round = from(spot, dent) / dent.radius;
  const circle = from(spot, stub) / (stub.melted * (1 + 0.06 * Math.sin(spot.x * 9) * Math.cos(spot.z * 8)));
  return Math.max(round < 1 ? dent.deep * smoothstep(1 - round, 0, 0.5) : 0, circle < 1 ? 0.17 * smoothstep(1 - circle, 0, 0.3) : 0);
}

/** The edge of the creek, where the snow stops. */
const shore = (x: number) => creek.z + 0.16 * Math.sin(x * 1.3) + 0.09 * Math.sin(x * 3.1 + 1);

/** How high the snow lies, before anybody digs. */
export const lie = (spot: Spot): number => bankAt(spot) - melted(spot);

/** Nothing has moved the snow here, so things may stand in it. */
export const onTheFlat = (spot: Spot): boolean => lie(spot) === 0 && spot.z > creek.z + 0.3;

/** What keeps her out of the bank: all of it, or with a way through. */
export function bankSolids(open: boolean): Solid[] {
  const { x } = field.buried.find(({ name }) => name === 'bank')!;
  const piece = (minX: number, maxX: number): Solid => ({ kind: 'box', minX, maxX, minZ: bank.z - 0.3, maxZ: bank.z + 0.3 });
  return open ? [piece(-20, x - bank.gap), piece(x + bank.gap, 20)] : [piece(-20, 20)];
}

/** Where she may dig wherever she likes: not at the edges of the sheet, nor in the bank or the straw. */
export const isLoose = (spot: Spot): boolean =>
  Math.abs(spot.x) < field.halfWidth - 0.4 && spot.z < 0.4 && spot.z > LOOSE.far + 1.6 && !inTheBank(spot)
  && field.bundles.every((one) => Math.hypot(one.x - spot.x, one.z - spot.z) > field.bundle.hides);

interface Patch {
  left: number;
  right: number;
  near: number;
  far: number;
}
/** The sheet she can dig in, and the one round the scarecrow's lantern. */
const LOOSE: Patch = { left: -7, right: 7, near: 2.4, far: -45.8 };
const CAMP: Patch = { left: scarecrowAt.x - 1.5, right: scarecrowAt.x + 1.4, near: scarecrowAt.z + 2.6, far: scarecrowAt.z + 0.1 };
const WIDE = 65;

/** A sheet of cotton, in squares of about `fine`, or in one piece. */
function sheet({ left, right, near, far }: Patch, material: THREE.Material, fine = Infinity, height: (spot: Spot) => number = () => 0, shade = false): THREE.Mesh {
  const [wide, deep] = [right - left, near - far];
  const shape = new THREE.PlaneGeometry(wide, deep, Math.max(1, Math.ceil(wide / fine)), Math.max(1, Math.ceil(deep / fine)))
    .rotateX(-Math.PI / 2).translate((left + right) / 2, 0, (near + far) / 2);
  layCotton(shape);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 3).fill(0.8);
  if (fine < Infinity) {
    for (let i = 0; i < points.count; i++) {
      const y = height({ x: points.getX(i), z: points.getZ(i) });
      points.setY(i, y);
      // Less of the sky gets into a hollow, and more onto a bank.
      if (shade) colors.fill(0.8 * (1 + (y < 0 ? y * 2.7 : y * 0.3)), i * 3, i * 3 + 3);
    }
    shape.computeVertexNormals();
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(shape, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** All of it, in sheets that meet without a seam. `loose` is the one that can be dug. */
export function buildSnow(): { group: THREE.Group; loose: THREE.Mesh } {
  const cotton = cottonSnow();
  const group = new THREE.Group();
  const loose = sheet(LOOSE, cotton, 0.165, lie, true);
  const edge = creek.z + 1;
  const plain: Patch[] = [
    { left: -WIDE, right: WIDE, near: 25, far: LOOSE.near },
    { left: -WIDE, right: LOOSE.left, near: LOOSE.near, far: LOOSE.far },
    { left: LOOSE.right, right: WIDE, near: LOOSE.near, far: LOOSE.far },
    { left: -WIDE, right: WIDE, near: LOOSE.far, far: CAMP.near },
    { left: -WIDE, right: CAMP.left, near: CAMP.near, far: CAMP.far },
    { left: CAMP.right, right: WIDE, near: CAMP.near, far: CAMP.far },
    { left: -WIDE, right: WIDE, near: CAMP.far, far: edge },
  ];
  // The snow hangs over the edge of the ice on this side, and is heaped up a little on the other.
  const over = ({ x, z }: Spot) => 0.07 * smoothstep(edge - z, 0, 0.6) - 0.5 * smoothstep(shore(x) - z, -0.12, 0.28);
  const beyond = ({ x, z }: Spot) => 0.2 - 0.55 * smoothstep(z - shore(x + 5) + creek.wide, -0.3, 0.3);
  group.add(
    loose, sheet(CAMP, cotton, 0.07, lie, true), ...plain.map((one) => sheet(one, cotton)),
    sheet({ left: -16, right: 16, near: edge, far: edge - 1.8 }, cotton, 0.12, over),
    sheet({ left: -16, right: 16, near: creek.z - creek.wide + 0.8, far: creek.z - creek.wide - 1.2 }, cotton, 0.2, beyond),
    ...[-1, 1].map((side) => sheet({ left: side < 0 ? -WIDE : 16, right: side < 0 ? -16 : WIDE, near: edge, far: edge - 1.4 }, cotton)),
  );
  const far = sheet({ left: -WIDE, right: WIDE, near: creek.z - creek.wide - 1.2, far: -135 }, cotton);
  far.position.y = 0.2;
  group.add(far);
  return { group, loose };
}

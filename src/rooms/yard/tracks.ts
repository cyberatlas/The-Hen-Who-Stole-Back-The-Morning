import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import type { Foot } from '../../footsteps/footfall';
import { palette } from '../../light/palette';

/** Each foot points a little outwards, in radians. */
const TOES_OUT = 0.1;
/** Enough to lead back to the door from the far fence. After that the oldest fill with snow. */
const COUNT = 260;

/** Three toes and a spur, pressed into the snow. */
function print(): THREE.BufferGeometry {
  const toe = (angle: number, length: number) => {
    const at = (reach: number, across: number): [number, number] => [
      Math.sin(angle) * reach + Math.cos(angle) * across, Math.cos(angle) * reach - Math.sin(angle) * across,
    ];
    return [at(-0.01, -0.012), at(length, -0.007), at(length, 0.007), at(-0.01, 0.012)];
  };
  const points = [toe(-0.55, 0.1), toe(0, 0.125), toe(0.55, 0.1), toe(Math.PI, 0.045)]
    .flatMap(([a, b, c, d]) => [a, c, b, a, d, c])
    .flatMap(([x, z]) => [x, 0, z]);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return shape;
}

/** A round soft shadow, darkest in the middle. */
export function softShadow(): THREE.Mesh {
  const shape = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const points = shape.getAttribute('position');
  const color = new THREE.Color(palette.inkBlue);
  const colors = new Float32Array(points.count * 4);
  for (let i = 0; i < points.count; i++) colors.set([color.r, color.g, color.b, i === 0 ? 0.75 : 0], i * 4);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}

/** What Maude leaves on the snow: her shadow, and a line of footprints that leads back to the door. */
export class Tracks {
  readonly group = new THREE.Group();
  private readonly prints: THREE.InstancedMesh;
  private readonly shadow = softShadow();
  private readonly foot = new THREE.Object3D();
  private made = 0;
  private readonly spots: Spot[] = [];

  /** `height` is the ground's, and `isSnow` says where it takes a print. */
  constructor(
    private readonly height: (spot: Spot) => number,
    private readonly isSnow: (spot: Spot) => boolean,
  ) {
    const ink = new THREE.MeshBasicMaterial({ color: palette.inkBlue, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    this.prints = new THREE.InstancedMesh(print(), ink, COUNT);
    this.foot.scale.setScalar(0);
    this.foot.updateMatrix();
    for (let i = 0; i < COUNT; i++) this.prints.setMatrixAt(i, this.foot.matrix);
    this.foot.scale.setScalar(1);
    // They spread all over the yard, so there is no use in checking whether they are in view.
    this.prints.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
    this.shadow.scale.set(0.42, 1, 0.5);
    this.group.add(this.prints, this.shadow);
  }

  get count(): number {
    return this.made;
  }

  update(spot: Spot, heading: number): void {
    const snow = this.isSnow(spot);
    this.shadow.visible = snow;
    this.shadow.position.set(spot.x, this.height(spot) + 0.045, spot.z);
    this.shadow.rotation.y = heading;
  }

  /** Somebody has dug here, and the prints went with the snow. */
  sweep(from: Spot, radius: number): void {
    this.foot.scale.setScalar(0);
    this.foot.updateMatrix();
    this.spots.forEach(({ x, z }, i) => {
      if (Math.hypot(x - from.x, z - from.z) < radius) this.prints.setMatrixAt(i, this.foot.matrix);
    });
    this.foot.scale.setScalar(1);
    this.prints.instanceMatrix.needsUpdate = true;
  }

  /** Leaves the print of a foot that has just landed. */
  press(at: Spot, heading: number, foot: Foot): void {
    this.foot.position.set(at.x, this.height(at) + 0.035, at.z);
    this.foot.rotation.y = heading + (foot === 'left' ? -TOES_OUT : TOES_OUT);
    this.foot.updateMatrix();
    this.prints.setMatrixAt(this.made % COUNT, this.foot.matrix);
    this.prints.instanceMatrix.needsUpdate = true;
    this.spots[this.made % COUNT] = { ...at };
    this.made += 1;
  }
}

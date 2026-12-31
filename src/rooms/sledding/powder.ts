import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';

const BITS = 170;
const FLAKES = 230;
const ROOM = { wide: 15, high: 7, deep: 18 };

interface Bit {
  at: THREE.Vector3;
  way: THREE.Vector3;
  left: number;
  size: number;
}

const paper = (opacity: number) => new THREE.MeshBasicMaterial({ color: 0xc8c6ea, side: THREE.DoubleSide, transparent: opacity < 1, opacity });

/** Snow as torn paper: what the scoop throws up, and what falls from the sky. */
export class Powder {
  readonly group = new THREE.Group();
  private readonly bits = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 5), paper(1), BITS);
  private readonly flakes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.017, 6), paper(0.75), FLAKES);
  private readonly flying: Bit[];
  private readonly falling: THREE.Vector3[];
  private readonly rand = seeded(907);
  private readonly piece = new THREE.Object3D();
  private next = 0;

  constructor() {
    const { rand } = this;
    this.flying = Array.from({ length: BITS }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), left: 0, size: 1 }));
    this.falling = Array.from({ length: FLAKES }, () => new THREE.Vector3(rand() * ROOM.wide, rand() * ROOM.high, rand() * ROOM.deep));
    this.bits.frustumCulled = this.flakes.frustumCulled = false;
    this.group.add(this.bits, this.flakes);
  }

  /** Throws `count` bits from a place, spread by `wild` around `way`. */
  throw(from: THREE.Vector3, way: THREE.Vector3, wild: number, count: number, size = 1): void {
    const { rand } = this;
    for (let i = 0; i < count; i++) {
      const bit = this.flying[this.next];
      this.next = (this.next + 1) % BITS;
      bit.at.copy(from).add(new THREE.Vector3((rand() - 0.5) * 0.3, rand() * 0.1, (rand() - 0.5) * 0.3));
      bit.way.copy(way).add(new THREE.Vector3((rand() - 0.5) * 2, rand() * 1.4, (rand() - 0.5) * 2).multiplyScalar(wild));
      bit.left = 0.45 + rand() * 0.4;
      bit.size = size * (0.6 + rand() * 0.9);
    }
  }

  update(camera: THREE.Vector3, seconds: number): void {
    const { piece } = this;
    this.flying.forEach((bit, i) => {
      bit.left -= seconds;
      bit.way.y -= 9 * seconds;
      bit.at.addScaledVector(bit.way, seconds);
      piece.position.copy(bit.at);
      piece.rotation.set(bit.left * 9 + i, i, bit.left * 7);
      piece.scale.setScalar(Math.max(0, Math.min(1, bit.left * 5)) * bit.size);
      piece.updateMatrix();
      this.bits.setMatrixAt(i, piece.matrix);
    });
    this.bits.instanceMatrix.needsUpdate = true;
    const wrap = (value: number, size: number) => ((value % size) + size) % size;
    this.falling.forEach((flake, i) => {
      flake.y -= 0.7 * seconds;
      // They hang where they are while she rushes past, and come round again from the other side of the box.
      const x = wrap(flake.x - camera.x, ROOM.wide) - ROOM.wide / 2;
      const y = wrap(flake.y - camera.y, ROOM.high) - ROOM.high / 2;
      const z = -wrap(-(flake.z - camera.z), ROOM.deep) - 1.5;
      piece.position.set(camera.x + x, camera.y + y, camera.z + z);
      piece.rotation.set(0, 0, i);
      piece.scale.setScalar(THREE.MathUtils.smoothstep(-z, 1.5, 3.5));
      piece.updateMatrix();
      this.flakes.setMatrixAt(i, piece.matrix);
    });
    this.flakes.instanceMatrix.needsUpdate = true;
  }
}

/** The groove the scoop leaves behind it, as long as she can still see it. */
export class Groove {
  readonly mesh: THREE.Mesh;
  private readonly points: THREE.BufferAttribute;
  private readonly marks: { x: number; z: number; drawn: boolean }[] = [];
  private static readonly LONG = 60;

  constructor(private readonly height: (x: number, s: number) => number) {
    const shape = new THREE.BufferGeometry();
    this.points = new THREE.BufferAttribute(new Float32Array(Groove.LONG * 4 * 3), 3);
    const index: number[] = [];
    for (let i = 0; i + 1 < Groove.LONG; i++) for (const side of [0, 2]) {
      const a = i * 4 + side;
      index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
    shape.setAttribute('position', this.points);
    shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0x232c62, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }

  reset(): void {
    this.marks.length = 0;
    this.points.array.fill(0);
    this.points.needsUpdate = true;
  }

  /** `down` is false while she is in the air, which leaves a gap. */
  update(x: number, s: number, down: boolean): void {
    const last = this.marks.at(-1);
    if (last && Math.hypot(last.x - x, last.z + s) < 0.22) return;
    this.marks.push({ x, z: -s, drawn: down });
    if (this.marks.length > Groove.LONG) this.marks.shift();
    this.marks.forEach((mark, i) => {
      [-0.4, -0.31, 0.31, 0.4].forEach((side, n) => {
        // In a gap both edges of a line fall together.
        const across = mark.x + (mark.drawn ? side : Math.sign(side) * 0.36);
        this.points.setXYZ(i * 4 + n, across, this.height(across, -mark.z) + 0.03, mark.z);
      });
    });
    const end = (this.marks.length - 1) * 4;
    for (let i = end + 4; i < Groove.LONG * 4; i++) this.points.setXYZ(i, this.points.getX(end + (i % 4)), this.points.getY(end + (i % 4)), this.points.getZ(end + (i % 4)));
    this.points.needsUpdate = true;
  }
}

import * as THREE from 'three/webgpu';
import { seeded, type Random } from '../core/random';

export { seeded, type Random };

/** Grey fibres around white: long and soft for felt, short and fine for paper. */
function fibres(count: number, length: number, strength: number, seed: number): THREE.DataTexture {
  const size = 256;
  const rand = seeded(seed);
  const shade = new Float32Array(size * size).fill(0.88);
  for (let i = 0; i < count; i++) {
    let x = rand() * size;
    let y = rand() * size;
    let angle = rand() * Math.PI * 2;
    const tone = (rand() - 0.55) * strength;
    for (let step = 0; step < length; step++) {
      shade[(Math.floor(y) & (size - 1)) * size + (Math.floor(x) & (size - 1))] += tone;
      angle += (rand() - 0.5) * 0.5;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
  }
  const data = new Uint8Array(size * size * 4).fill(255);
  shade.forEach((value, i) => data.fill(Math.round(Math.min(1, Math.max(0.35, value)) * 255), i * 4, i * 4 + 3));
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const feltTexture = fibres(5200, 26, 0.16, 11);
const paperTexture = fibres(5000, 7, 0.09, 23);

/** Slides the grain a little, so a puppet looks handled between poses. */
export function shiftGrain(rand: Random): void {
  for (const texture of [feltTexture, paperTexture]) texture.offset.set(rand() * 0.05, rand() * 0.05);
}

/** Gives a puppet its own copy of each shared texture, so shifting it moves nobody else's. */
export function ownGrain(root: THREE.Object3D): THREE.Texture[] {
  const textures = new Map<THREE.Texture, THREE.Texture>();
  const materials = new Map<THREE.Material, THREE.Material>();
  const copy = (texture: THREE.Texture | null): THREE.Texture | null => {
    if (!texture) return null;
    let own = textures.get(texture);
    if (!own) {
      own = texture.clone();
      own.needsUpdate = true;
      textures.set(texture, own);
    }
    return own;
  };
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const shared = object.material as THREE.MeshStandardMaterial;
    if (!materials.has(shared)) {
      const own = shared.clone();
      own.map = copy(shared.map);
      own.bumpMap = copy(shared.bumpMap);
      materials.set(shared, own);
    }
    object.material = materials.get(shared)!;
  });
  return [...textures.values()];
}

export function felt(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: feltTexture, bumpMap: feltTexture, bumpScale: 0.5, roughness: 1 });
}

/** The puppets' materials for things that nobody poses: their grain keeps still. */
export const stillPaper = (): THREE.Texture => paperTexture.clone();
export function stillFelt(color: number): THREE.MeshStandardMaterial {
  const material = felt(color);
  material.map = material.bumpMap = feltTexture.clone();
  return material;
}

export function paper(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: paperTexture, roughness: 0.9 });
}

/** Card scored and folded along straight lines, so every face is flat. */
export function foldedCard(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: paperTexture, roughness: 0.85, flatShading: true });
}

/** Loose paper feathers: seen from both sides, and tinted one by one. */
export function featherPaper(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: paperTexture, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
}

export function solid(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** One slice through a stuffed piece: its centre, half width and half height. */
export interface Slice {
  z: number;
  y: number;
  w: number;
  h: number;
}

export interface SurfacePoint {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  /** Points back along the piece, from its last slice to its first. */
  back: THREE.Vector3;
}

/**
 * A rigid stuffed shape, described by slices from back to front (or bottom to
 * top). `along` runs 0 to 1 through the slices. `around` is an angle: 0 is the
 * top, a quarter turn is the +x side.
 */
export class Form {
  private readonly centre: THREE.CatmullRomCurve3;
  private readonly girth: THREE.CatmullRomCurve3;

  constructor(slices: Slice[], private readonly blunt = 5) {
    this.centre = new THREE.CatmullRomCurve3(slices.map(({ y, z }) => new THREE.Vector3(0, y, z)));
    this.girth = new THREE.CatmullRomCurve3(slices.map(({ w, h }) => new THREE.Vector3(w, h, 0)));
  }

  point(along: number, around: number): THREE.Vector3 {
    const t = Math.min(1, Math.max(0, along));
    const centre = this.centre.getPoint(t);
    const tangent = this.centre.getTangent(t);
    const girth = this.girth.getPoint(t);
    // Rounds off both ends, so the slices only describe the middle.
    const cap = Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** this.blunt));
    const side = girth.x * cap * Math.sin(around);
    const up = girth.y * cap * Math.cos(around);
    return centre.add(new THREE.Vector3(side, up * tangent.z, -up * tangent.y));
  }

  surface(along: number, around: number): SurfacePoint {
    const position = this.point(along, around);
    const back = this.point(along - 0.01, around).sub(this.point(along + 0.01, around)).normalize();
    const sideways = this.point(along, around + 0.02).sub(this.point(along, around - 0.02)).normalize();
    return { position, normal: sideways.cross(back).normalize(), back };
  }

  mesh(material: THREE.Material, rand: Random, { segments = 22, sides = 24, wobble = 0.006 } = {}): THREE.Mesh {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const along = (1 - Math.cos((i / segments) * Math.PI)) / 2;
      const first = positions.length;
      for (let j = 0; j <= sides; j++) {
        const p = this.point(along, (j / sides) * Math.PI * 2);
        if (j === sides) p.fromArray(positions, first);
        else p.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(wobble * 2));
        positions.push(p.x, p.y, p.z);
        uvs.push((j / sides) * 3, along * 3);
        if (i < segments && j < sides) {
          const a = i * (sides + 1) + j;
          const b = a + sides + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return solid(geometry, material);
  }
}

/**
 * One paper feather, root at the origin, tip at y = 1, facing +z. It is creased
 * down the middle and paler at the rim. `tip` recolours the last part. Fewer `rows`
 * are lighter to draw, for somebody with a great many feathers.
 */
export function featherGeometry(tip?: { color: THREE.Color; from: number }, rows = 10): THREE.BufferGeometry {
  const columns = 4;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    // Closer together near the tip, so it curves instead of ending in a corner.
    const s = Math.sin((i / rows) * (Math.PI / 2));
    const half = 0.5 * Math.min(1, 0.5 + s * 1.1) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.55) / 0.45) ** 2));
    for (let j = 0; j <= columns; j++) {
      const x = (j / columns) * 2 - 1;
      positions.push(x * half, s, -0.22 * Math.abs(x) * half + 0.06 * s);
      uvs.push(x * 0.12 + 0.5, s * 0.3);
      const rim = Math.max(Math.abs(x) ** 4, Math.max(0, (s - 0.8) / 0.2));
      color.setScalar(j === columns / 2 ? 0.72 : 0.86 + rim * 0.34);
      if (tip) color.lerp(tip.color, THREE.MathUtils.smoothstep(s + (j % 2) * 0.05, tip.from, tip.from + 0.16));
      colors.push(color.r, color.g, color.b);
      if (i < rows && j < columns) {
        const a = i * (columns + 1) + j;
        const b = a + columns + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export interface Shingles {
  length: number;
  width: number;
  /** Where the rows start and end along the form. */
  along: [number, number];
  /** Which part of the way around is covered, as angles. */
  around: [number, number];
  /** How far tips stand off the surface, as a slope. */
  lift: number;
  color(along: number, around: number, rand: Random): THREE.Color;
  /** The shape of each feather, if it isn't the usual one. */
  feather?: THREE.BufferGeometry;
}

const plainFeather = featherGeometry();
const feathers = featherPaper();

/** Glues overlapping rows of paper feathers onto a form, like shingles on a roof. */
export function shingle(form: Form, options: Shingles, rand: Random): THREE.InstancedMesh {
  const { length, width, along, around, lift } = options;
  const matrices: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  const span = form.point(along[0], around[0]).distanceTo(form.point(along[1], around[0]));
  const middle = form.point((along[0] + along[1]) / 2, (around[0] + around[1]) / 2);
  const reach = Math.max(span, form.point(along[0], (around[0] + around[1]) / 2).distanceTo(middle) * 2);
  const rows = Math.max(1, Math.round(reach / (length * 0.42)));
  for (let row = 0; row <= rows; row++) {
    const t = along[0] + ((along[1] - along[0]) * row) / rows;
    let girth = 0;
    for (let i = 0; i < 12; i++) {
      const step = (around[1] - around[0]) / 12;
      girth += form.point(t, around[0] + step * i).distanceTo(form.point(t, around[0] + step * (i + 1)));
    }
    const count = Math.max(1, Math.round(girth / (width * 0.74)));
    for (let i = 0; i < count; i++) {
      const angle = around[0] + ((around[1] - around[0]) * (i + (row % 2 ? 0.75 : 0.25))) / count;
      const { position, normal, back } = form.surface(t, angle);
      const tipward = back.clone().addScaledVector(normal, lift + rand() * 0.07).normalize();
      tipward.applyAxisAngle(normal, (rand() - 0.5) * 0.22);
      const across = tipward.clone().cross(normal).normalize();
      const facing = across.clone().cross(tipward);
      const size = 0.9 + rand() * 0.2;
      matrices.push(
        new THREE.Matrix4()
          .makeBasis(across.multiplyScalar(width * size), tipward.multiplyScalar(length * size), facing.multiplyScalar(width))
          .setPosition(position.addScaledVector(normal, 0.004)),
      );
      colors.push(options.color(t, angle, rand));
    }
  }
  const mesh = new THREE.InstancedMesh(options.feather ?? plainFeather, feathers, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  colors.forEach((color, i) => mesh.setColorAt(i, color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A flat shape cut from sheet felt or card. Points are [forward, up]; the piece
 * stands upright in the puppet's side view.
 */
export function cutout(points: [number, number][], thickness: number, material: THREE.Material, smooth = true): THREE.Mesh {
  const shape = new THREE.Shape();
  if (smooth) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
    shape.setFromPoints(curve.getPoints(points.length * 5).map(({ x, y }) => new THREE.Vector2(x, y)));
  } else {
    shape.setFromPoints(points.map(([x, y]) => new THREE.Vector2(x, y)));
  }
  const bevel = thickness * 0.25;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  geometry.translate(0, 0, bevel - thickness / 2);
  geometry.rotateY(-Math.PI / 2);
  // Extruded shapes carry coordinates in world size, far too large for the grain.
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
  return solid(geometry, material);
}

const tin = new THREE.MeshStandardMaterial({ color: 0x8b8794, roughness: 0.45, metalness: 0.35 });

/** The round head of a split pin, pushed through from the +x side. */
export function pin(radius: number): THREE.Mesh {
  const mesh = solid(new THREE.SphereGeometry(radius, 14, 8), tin);
  mesh.scale.x = 0.45;
  return mesh;
}

/** A length of wrapped wire between two points. */
export function wire(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material): THREE.Mesh {
  const line = to.clone().sub(from);
  const mesh = solid(new THREE.CapsuleGeometry(radius, line.length(), 3, 8), material);
  mesh.position.copy(from).addScaledVector(line, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.normalize());
  return mesh;
}

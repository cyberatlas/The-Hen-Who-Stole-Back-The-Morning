import * as THREE from 'three/webgpu';

/** The craft drawer: materials and shapes every room is built from. */

/** A repeatable random number, so the room looks the same on every load. */
export function random(seed: number): () => number {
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

export function card(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: grain, roughness: 0.95, metalness: 0 });
}

/** One sheet of paper grain on a board, in units. Pulled out along the board, or it looks like tweed and not like balsa. */
const GRAIN = { along: 4, over: 1.1 };

/**
 * Lays the paper grain on a box at one size, however big the box is, with its fibres
 * running along each side as they would in a board. `offset` slides the sheet, so that
 * boards side by side don't match.
 */
export function layGrain(shape: THREE.BufferGeometry, [w, h, d]: [number, number, number], offset = 0): void {
  const uv = shape.getAttribute('uv');
  // Four corners to a side: right, left, top, bottom, front, back.
  const sides = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) {
    const [across, up] = sides[Math.floor(i / 4)];
    // The corners by their order, not by their old places on the sheet, so this can be done twice.
    const [x, y] = [(i % 2) * across, i % 4 < 2 ? up : 0];
    const [along, over] = across >= up ? [x, y] : [y, x];
    uv.setXY(i, along / GRAIN.along + offset, over / GRAIN.over + offset * 0.61);
  }
  wrapEdges(shape);
}

/** How a piece is cut: corners off by up to `share` of its size, and never more than `most` units. Edges are sanded `trim` units wide. */
const CUT = { share: 0.03, most: 0.045, trim: 0.026, trimShare: 0.2 };
const cuts = random(41);

/**
 * A block cut by hand: no corner is quite where it should be, and the edges are sanded, so they
 * catch a thin line of light. The first 24 corners are in the order of three's own box.
 */
export function cutBlock(w: number, h: number, d: number): THREE.BufferGeometry {
  const size = [w, h, d];
  const trim = Math.min(CUT.trim, Math.min(w, h, d) * CUT.trimShare);
  const slips = Array.from({ length: 8 }, () => size.map((long) => (cuts() - 0.5) * 2 * Math.min(long * CUT.share, CUT.most)));
  const plain = new THREE.BoxGeometry(w, h, d);
  const [at, out] = [plain.getAttribute('position'), plain.getAttribute('normal')];
  const corners: THREE.Vector3[] = [];
  /** Which of the 24 lies on the side facing along `axis`, at the corner with these signs. */
  const find = new Map<string, number>();
  for (let i = 0; i < 24; i++) {
    const signs = [at.getX(i), at.getY(i), at.getZ(i)].map(Math.sign);
    const axis = [out.getX(i), out.getY(i), out.getZ(i)].findIndex((n) => Math.abs(n) > 0.5);
    const slip = slips[signs.reduce((sum, sign, n) => sum + (sign > 0 ? 1 << n : 0), 0)];
    corners.push(new THREE.Vector3(...signs.map((sign, n) => (sign * size[n]) / 2 + slip[n] - (n === axis ? 0 : sign * trim))));
    find.set(`${axis} ${signs}`, i);
  }

  const [points, normals, borrowed, index]: number[][] = [[], [], [], []];
  /** Adds a flat piece through these corners, taken in a ring, and turns it to face away from the middle. */
  const face = (ring: number[]) => {
    const [a, b, c, d] = ring.map((i) => corners[i]);
    const normal = (d ? c.clone().sub(a).cross(d.clone().sub(b)) : b.clone().sub(a).cross(c.clone().sub(a))).normalize();
    const outward = ring.reduce((sum, i) => sum + corners[i].dot(normal), 0) > 0;
    if (!outward) normal.negate();
    const turned = outward ? ring : [...ring].reverse();
    // Laid down in three's order, whichever way round the ring goes.
    const order = [...ring].sort((one, other) => one - other);
    const place = turned.map((i) => points.length / 3 + order.indexOf(i));
    for (const i of order) {
      points.push(...corners[i].toArray());
      normals.push(...normal.toArray());
      borrowed.push(i);
    }
    for (let i = 1; i + 1 < place.length; i++) index.push(place[0], place[i], place[i + 1]);
  };
  // The six sides. Three's order goes left to right and then down, so the ring is 0, 1, 3, 2.
  for (let first = 0; first < 24; first += 4) face([first, first + 1, first + 3, first + 2]);
  // The twelve sanded edges between them, and the eight corners.
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const [signA, signB] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const end = (axis: number, signC: number) => {
        const signs = [0, 0, 0];
        [signs[a], signs[b], signs[c]] = [signA, signB, signC];
        return find.get(`${axis} ${signs}`)!;
      };
      face([end(a, -1), end(a, 1), end(b, 1), end(b, -1)]);
    }
  }
  for (let corner = 0; corner < 8; corner++) {
    const signs = [0, 1, 2].map((n) => (corner & (1 << n) ? 1 : -1));
    face([0, 1, 2].map((axis) => find.get(`${axis} ${signs}`)!));
  }

  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(borrowed.flatMap((i) => [i % 2, i % 4 < 2 ? 1 : 0]), 2));
  shape.setIndex(index);
  shape.userData.borrowed = borrowed;
  return shape;
}

/** Carries the paper on the six sides on round the sanded edges. Call it after changing the first 24 corners. */
export function wrapEdges(shape: THREE.BufferGeometry): void {
  const borrowed: number[] = shape.userData.borrowed ?? [];
  const uv = shape.getAttribute('uv');
  for (let i = 24; i < borrowed.length; i++) uv.setXY(i, uv.getX(borrowed[i]), uv.getY(borrowed[i]));
}

export function box(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  const shape = cutBlock(w, h, d);
  layGrain(shape, [w, h, d]);
  const mesh = new THREE.Mesh(shape, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A rod of rolled paper, a little thicker at one end. */
export function rod(length: number, radius: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.93, radius, length, 10), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The same material, nudged lighter or darker, so no two pieces match exactly. */
export function uneven(color: number, rand: () => number, amount = 0.07): THREE.MeshStandardMaterial {
  return card(new THREE.Color(color).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * amount).getHex());
}

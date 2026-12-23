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

export function box(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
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

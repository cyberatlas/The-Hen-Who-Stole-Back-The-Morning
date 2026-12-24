import * as THREE from 'three/webgpu';
import { palette } from './palette';

/** A soft round patch of light, bright in the middle and gone at the edge. */
function haloTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const away = Math.min(1, Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2));
      const strength = (1 - away) ** 2.6;
      // A little noise hides the rings a smooth fade leaves on a dark screen.
      const noise = ((x * 73 + y * 151) % 17) / 17 - 0.5;
      data.set([255, 255, 255, Math.max(0, Math.round(strength * 255 + (strength > 0.004 ? noise * 2 : 0)))], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const softRound = haloTexture();

/** The haze around a flame. It always faces the camera and adds to what is behind it. */
export function halo(size: number, strength: number): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softRound,
      color: palette.haze,
      opacity: strength,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

/**
 * Oiled paper or glass with a flame behind it: palest beside the flame, deep amber
 * towards the ends. Painted on, so it glows without looking like a white hole.
 */
export function litPaper(radius: number, height: number, sides: number): THREE.Mesh {
  const shape = new THREE.CylinderGeometry(radius, radius, height, sides, 12, true);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 3);
  const core = new THREE.Color(palette.flame);
  const edge = new THREE.Color(palette.ember);
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const fromFlame = Math.min(1, Math.abs(points.getY(i) / height + 0.12) / 0.6);
    color.lerpColors(core, edge, fromFlame ** 1.2).toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
}

/** Something burning: its light and its haze, brightened and dimmed together. */
export class Flame {
  /** Turned up a little when it wants to be noticed. 1 is normal. */
  boost = 1;
  private readonly hazeRest: number;

  constructor(
    readonly light: THREE.PointLight,
    readonly rest: number,
    private readonly haze: THREE.Sprite,
  ) {
    this.hazeRest = haze.material.opacity;
    this.setLevel(1);
  }

  /** 1 is the resting brightness. */
  setLevel(level: number): void {
    this.light.intensity = this.rest * level * this.boost;
    // The eye sees the haze change more than the light it casts.
    this.haze.material.opacity = this.hazeRest * (1 + (level - 1) * 2) * this.boost;
  }
}

import { Vector3 } from 'three/webgpu';

export interface Framing {
  /** Unit vector from the target towards the camera. */
  view: Vector3;
  /** Vertical field of view, in degrees. */
  fov: number;
  /** Width divided by height of the screen. */
  aspect: number;
  /** Part of the screen to keep empty along each edge, from 0 to 1. */
  margin: number;
}

/**
 * Where to look, and from how far, so that every corner stays on screen with the
 * room centred. Near corners spread wider than far ones, so this measures each
 * corner at its own depth. It holds when the iPad is turned upright.
 */
export function frameCorners(corners: Vector3[], { view, fov, aspect, margin }: Framing): { target: Vector3; distance: number } {
  const right = new Vector3(0, 1, 0).cross(view).normalize();
  const up = view.clone().cross(right);
  const tall = Math.tan((fov * Math.PI) / 360) * (1 - margin);

  /** The distance one direction needs, and how far to slide sideways to centre it. */
  function fit(axis: Vector3, slope: number): { distance: number; shift: number } {
    const plus = Math.max(...corners.map((corner) => corner.dot(axis) / slope + corner.dot(view)));
    const minus = Math.max(...corners.map((corner) => -corner.dot(axis) / slope + corner.dot(view)));
    return { distance: (plus + minus) / 2, shift: ((plus - minus) / 2) * slope };
  }

  const across = fit(right, tall * aspect);
  const upright = fit(up, tall);
  return {
    target: right.multiplyScalar(across.shift).add(up.multiplyScalar(upright.shift)),
    distance: Math.max(across.distance, upright.distance),
  };
}

export interface FlatFraming {
  /** Half the width and height, around the target, that must stay on screen. */
  halfWidth: number;
  halfHeight: number;
  /** Vertical field of view, in degrees. */
  fov: number;
  /** Width divided by height of the screen. */
  aspect: number;
}

/**
 * How far the camera must be for a small subject to fit, when its depth hardly
 * matters. Whole rooms need `frameCorners`.
 */
export function framingDistance({ halfWidth, halfHeight, fov, aspect }: FlatFraming): number {
  const tangent = Math.tan((fov * Math.PI) / 360);
  return Math.max(halfHeight / tangent, halfWidth / (tangent * aspect));
}

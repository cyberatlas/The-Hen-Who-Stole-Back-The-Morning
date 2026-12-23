export interface Framing {
  /** Half the width and height, around the target, that must stay on screen. */
  halfWidth: number;
  halfHeight: number;
  /** Vertical field of view, in degrees. */
  fov: number;
  /** Width divided by height of the screen. */
  aspect: number;
}

/**
 * How far the camera must be for the room to fit, so it stays on screen when the
 * iPad is turned upright.
 */
export function framingDistance({ halfWidth, halfHeight, fov, aspect }: Framing): number {
  const tangent = Math.tan((fov * Math.PI) / 360);
  return Math.max(halfHeight / tangent, halfWidth / (tangent * aspect));
}

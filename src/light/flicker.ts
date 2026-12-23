/**
 * Lamp brightness as a multiple of its resting level. The sum of a few sines
 * that never line up reads as a flame, and runs at full frame rate.
 */
export function flicker(seconds: number): number {
  return 1 + 0.035 * Math.sin(seconds * 7.3) + 0.022 * Math.sin(seconds * 13.1) + 0.012 * Math.sin(seconds * 23.7);
}

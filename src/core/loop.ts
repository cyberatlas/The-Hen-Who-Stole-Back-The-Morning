/** The longest jump the game takes in one frame, for example after a hidden tab. */
export const MAX_FRAME_SECONDS = 0.1;

/** Seconds since the previous frame, never negative and never a huge jump. */
export function frameSeconds(nowMs: number, previousMs: number): number {
  return Math.min(Math.max((nowMs - previousMs) / 1000, 0), MAX_FRAME_SECONDS);
}

/** A repeatable random number from 0 to 1, so a puppet looks the same on every load. */
export type Random = () => number;

export function seeded(seed: number): Random {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

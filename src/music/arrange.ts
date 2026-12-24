import type { Player, Tune } from './tunes';

/** Bars in a section. */
const SECTION_BARS = 4;

/** Whether someone plays at a number of seconds from the start. */
export function playsAt({ sections, beatsPerBar, beatsPerMinute }: Tune, player: Player, seconds: number): boolean {
  if (!sections) return true;
  const section = Math.floor(seconds / ((SECTION_BARS * beatsPerBar * 60) / beatsPerMinute));
  return sections[section % sections.length].includes(player);
}

/** Where each player gives up as it gets colder, and where they are back at full strength. */
const COMFORT: Record<Exclude<Player, 'box'>, [gone: number, full: number]> = {
  sack: [0.6, 0.9],
  scoop: [0.6, 0.9],
  broom: [0.6, 0.9],
  strings: [0.35, 0.65],
  bass: [0.08, 0.4],
};

function rise(value: number, [from, to]: [number, number]): number {
  const through = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return through * through * (3 - 2 * through);
}

/**
 * How loud a player is, from 0 to 1. Warmth goes from 0, where only the music box
 * is left, to 1, the full band. The box sits out sections too, but never in the
 * cold, or there would be nothing left to hear.
 */
export function level(player: Player, playing: boolean, warmth: number): number {
  if (player !== 'box') return playing ? rise(warmth, COMFORT[player]) : 0;
  return playing ? 1 : 1 - rise(warmth, [0.1, 0.5]);
}

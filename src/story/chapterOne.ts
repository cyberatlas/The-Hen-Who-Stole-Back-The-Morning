/**
 * How far Chapter 1 has got: only what has been done for good. Where she stood, how
 * cold she was and where she left things are not kept.
 */
export interface ChapterOne {
  /** She is off her potato, so the opening is over. */
  up: boolean;
  /** The Aunties have said why to go out, and what they have remarked on since. */
  told: boolean;
  noticed: string[];
  door: boolean;
  lantern: boolean;
  /** The rake is down, she has been a giant, and Wick has come along. */
  rake: boolean;
  wick: boolean;
  wickTold: string[];
  /** Soot has spoken to her, and has moved to the truck. */
  metSoot: boolean;
  soot: boolean;
  oil: boolean;
  jarInLamp: boolean;
  lampLit: boolean;
}

export const NOTHING_YET: ChapterOne = {
  up: false, told: false, noticed: [], door: false, lantern: false, rake: false, wick: false, wickTold: [],
  metSoot: false, soot: false, oil: false, jarInLamp: false, lampLit: false,
};

/** Reads whatever was saved, keeping only what makes sense. */
export function chapterOneFrom(saved: unknown): ChapterOne {
  const from = (typeof saved === 'object' && saved ? saved : {}) as Record<string, unknown>;
  const names = (value: unknown) => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : []);
  return Object.fromEntries(Object.entries(NOTHING_YET).map(([key, empty]) => (
    [key, Array.isArray(empty) ? names(from[key]) : from[key] === true]
  ))) as unknown as ChapterOne;
}

/** Nothing done is ever undone, so what was true stays true. */
export function further(before: ChapterOne, now: ChapterOne): ChapterOne {
  return Object.fromEntries(Object.entries(before).map(([key, old]) => {
    const value = now[key as keyof ChapterOne];
    return [key, Array.isArray(old) ? [...new Set([...old, ...(value as string[])])] : old || value];
  })) as unknown as ChapterOne;
}

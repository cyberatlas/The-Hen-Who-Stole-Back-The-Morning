import type { Spot } from '../core/collide';

/** What has been done on one crossing of the field. A fresh field starts with none of it. */
export interface Crossed {
  /** The bundle she last hid behind, or -1 for the fence. */
  safe: number;
  /** The covered parts of the trail she has scratched out. */
  found: string[];
  /** Where the straw from the ice stands, or null while it is still frozen in. */
  straw: Spot | null;
  /** The snow left on the ice, a character for each square, and how far the ice can be seen from each end. */
  ice: string;
  shown: number;
  shownFrom: number;
  /** How often each pie tin has been turned. */
  tins: number[];
  /** Light has reached the Owl's branch. */
  asleep: boolean;
  caught: number;
}

export interface ChapterTwo {
  /** She is out in the field, so that is where to carry on. */
  there: boolean;
  /** She has dug the way under the yard gate. */
  gate: boolean;
  /** She has reached the creek, and so has finished the chapter. */
  finished: boolean;
  /** The Aunties have told it back to her. Nothing sets this until their tall tale is in the game. */
  taleTold: boolean;
  /** The field as she left it, or null if the next visit starts fresh. */
  crossing: Crossed | null;
}

/** Reads whatever was saved, keeping only what makes sense. */
export function chapterTwoFrom(saved: unknown): ChapterTwo {
  const from = object(saved) ?? {};
  return {
    there: from.there === true,
    gate: from.gate === true,
    finished: from.finished === true,
    taleTold: from.taleTold === true,
    crossing: crossedFrom(from.crossing),
  };
}

function crossedFrom(saved: unknown): Crossed | null {
  const from = object(saved);
  if (!from) return null;
  const number = (value: unknown, otherwise: number) => (typeof value === 'number' && Number.isFinite(value) ? value : otherwise);
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  const straw = object(from.straw);
  return {
    safe: number(from.safe, -1),
    found: list(from.found).filter((one): one is string => typeof one === 'string'),
    straw: straw && typeof straw.x === 'number' && typeof straw.z === 'number' ? { x: straw.x, z: straw.z } : null,
    ice: typeof from.ice === 'string' ? from.ice : '',
    shown: number(from.shown, 0),
    shownFrom: number(from.shownFrom, Infinity),
    tins: list(from.tins).map((turns) => number(turns, 0)),
    asleep: from.asleep === true,
    caught: number(from.caught, 0),
  };
}

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value ? (value as Record<string, unknown>) : null;
}

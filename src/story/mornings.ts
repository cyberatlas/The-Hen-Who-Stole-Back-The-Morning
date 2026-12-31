/**
 * The remembered mornings: painted wooden eggs, two to a chapter, each with a morning in it that
 * somebody misses. Adding one here puts it on the shelf; `src/rooms/mornings/scenes.ts` paints what
 * is inside, and `places.ts` hides it. Tallow's own egg is not one of them: his window stays dark.
 */
export const mornings = [
  { name: 'soot', chapter: 1, whose: 'Soot’s morning', lines: ['A square of sun came in at the door.', 'He followed it round till supper.'] },
  { name: 'reginald', chapter: 1, whose: 'Reginald’s morning', lines: ['He crowed, and up it came.', 'He didn’t even have to shout.'] },
  { name: 'owl', chapter: 2, whose: 'The Owl’s morning', lines: ['The last star went out,', 'and so did the Owl.'] },
  { name: 'scarecrow', chapter: 2, whose: 'The scarecrow’s morning', lines: ['The crows all came for breakfast.', 'He never did tell them to go.'] },
] as const satisfies readonly Morning[];

export interface Morning {
  name: string;
  chapter: number;
  whose: string;
  lines: readonly [string, string];
}
export type MorningName = (typeof mornings)[number]['name'];

/** Chapters with eggs in them, and how many each. The shelf has a window for every one from the start. */
export const CHAPTERS = 6;
export const EACH = 2;

const isMorning = (name: unknown): name is MorningName => mornings.some((one) => one.name === name);

/** The eggs Maude has found, and those that stand on the shelf at home. The others are under her, where a hen keeps an egg. */
export class Remembered {
  private readonly all = new Set<MorningName>();
  private readonly home = new Set<MorningName>();

  /** In the order in which she found them. */
  get found(): MorningName[] {
    return [...this.all];
  }

  get shelved(): MorningName[] {
    return [...this.home];
  }

  /** With her, and not on the shelf yet. */
  get tucked(): MorningName[] {
    return this.found.filter((name) => !this.home.has(name));
  }

  has(name: MorningName): boolean {
    return this.all.has(name);
  }

  find(name: MorningName): void {
    this.all.add(name);
  }

  /** Puts the next one on the shelf, and says which. */
  shelve(): MorningName | null {
    const [next = null] = this.tucked;
    if (next) this.home.add(next);
    return next;
  }

  /** For the save. */
  get progress(): { found: MorningName[]; shelved: MorningName[] } {
    return { found: this.found, shelved: this.shelved };
  }

  /** Takes up whatever was saved, keeping only what makes sense. */
  resume(saved: unknown): void {
    const { found, shelved } = (typeof saved === 'object' && saved ? saved : {}) as Record<string, unknown>;
    const named = (list: unknown) => (Array.isArray(list) ? list.filter(isMorning) : []);
    for (const name of named(found)) this.all.add(name);
    for (const name of named(shelved)) if (this.all.has(name)) this.home.add(name);
  }
}

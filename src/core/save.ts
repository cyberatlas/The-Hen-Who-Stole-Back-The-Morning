/** The part of the browser's local storage that a save needs. */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const VERSION = 1;

/**
 * Progress kept in the browser between visits. Each chapter keeps its own part under
 * its own name, so a new chapter adds one without knowing about the others.
 *
 * Storage can be switched off or full. Then the game plays as before, and forgets.
 */
export class SaveFile {
  constructor(private readonly key: string, private readonly store: Store | null) {}

  /** What was last written under this name. Check its shape: it may be old or damaged. */
  read(part: string): unknown {
    return this.parts()[part];
  }

  write(part: string, progress: unknown): void {
    const parts = this.parts();
    if (JSON.stringify(parts[part]) === JSON.stringify(progress)) return;
    try {
      this.store?.setItem(this.key, JSON.stringify({ version: VERSION, parts: { ...parts, [part]: progress } }));
    } catch {
      // Full, or private. Nothing to do about it.
    }
  }

  /** Forgets every chapter. */
  clear(): void {
    try {
      this.store?.removeItem(this.key);
    } catch {
      // As above.
    }
  }

  /** Read afresh each time, so another page of the game is not written over. */
  private parts(): Record<string, unknown> {
    try {
      const saved = JSON.parse(this.store?.getItem(this.key) ?? 'null');
      return saved?.version === VERSION && typeof saved.parts === 'object' && saved.parts ? saved.parts : {};
    } catch {
      return {};
    }
  }
}

/**
 * The save for the game at this address. The public game and each preview share one
 * web origin, so the folder in the address keeps their saves apart.
 */
export function openSave(): SaveFile {
  let store: Store | null = null;
  try {
    store = window.localStorage;
  } catch {
    // Storage is blocked.
  }
  return new SaveFile(`hen-save:${location.pathname.replace(/[^/]*$/, '')}`, store);
}

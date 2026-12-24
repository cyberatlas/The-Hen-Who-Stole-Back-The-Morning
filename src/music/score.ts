import type { Tune } from './tunes';

export interface Note {
  /** Seconds from the start of the tune. */
  at: number;
  seconds: number;
  /** In hertz. More than one is a strum. None is a knock on the strings, or a drum. */
  pitches: number[];
  soft: boolean;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" is 440 hertz, "Bb3" and "C#5" work too. */
export function hertz(name: string): number {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`No such note: ${name}`);
  const [, letter, sign, octave] = match;
  const step = STEPS[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
  return 440 * 2 ** (Number(octave) - 4 + (step - 9) / 12);
}

/** Every second short note leans late, and the beat itself stays where it is. */
function swung(beat: number, { beats, lean }: Tune['swing']): number {
  const pair = beats * 2;
  const start = Math.floor(beat / pair + 1e-9) * pair;
  const through = (beat - start) / pair;
  return start + pair * (through < 0.5 ? through * 2 * lean : lean + (through - 0.5) * 2 * (1 - lean));
}

function bars(score: string): string[][] {
  return score.split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean)).filter((bar) => bar.length > 0);
}

/** Seconds in one time through. */
export function tuneSeconds(tune: Tune): number {
  return (bars(tune.parts[0].score).length * tune.beatsPerBar * 60) / tune.beatsPerMinute;
}

export function readScore(score: string, tune: Tune): Note[] {
  const beat = 60 / tune.beatsPerMinute;
  const notes: Note[] = [];
  bars(score).forEach((bar, index) => {
    const start = index * tune.beatsPerBar;
    let now = start;
    for (const word of bar) {
      const [what, length] = word.split(':');
      const from = swung(now, tune.swing);
      now += Number(length);
      if (what === '.') continue;
      const pitches = what === 'x' || what === 'o' ? [] : what.split('+').map(hertz);
      notes.push({ at: from * beat, seconds: (swung(now, tune.swing) - from) * beat, pitches, soft: what === 'o' });
    }
    if (Math.abs(now - start - tune.beatsPerBar) > 1e-6) {
      throw new Error(`${tune.name}: bar ${index + 1} has ${now - start} beats, not ${tune.beatsPerBar}`);
    }
  });
  return notes;
}

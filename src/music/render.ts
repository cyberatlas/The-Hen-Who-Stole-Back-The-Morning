import { seeded } from '../core/random';
import { beat } from './drums';
import { pluck, tine, woodenBody, type Loop, type StringSound } from './instruments';
import { readScore, tuneSeconds, type Note } from './score';
import { isDrum, type Drum, type Part, type Player, type Tune } from './tunes';

/** Average loudness of a whole tune, so that no tune wins by being louder. */
const LOUDNESS = 0.075;
/** Nobody in this band is quite in tune. In cents, a hundredth of a semitone. */
const SOUR: Record<Exclude<Player, Drum>, number> = { bass: 5, strings: 9, box: 11 };
/** Seconds between the strings of a strum. */
const STRUM = 0.013;

const BASS: StringSound = { ring: 2.6, scrape: 0.16, dull: 0.28, stop: 0.07 };
const STRING: StringSound = { ring: 1.7, scrape: 0.3, dull: 0.2, stop: 0.05 };
const KNOCK: StringSound = { ring: 0.09, scrape: 0.7, dull: 0.45, stop: 0.02 };

/** Always the same amount out for the same note, like a real string nobody has tuned. */
function sour(pitch: number, player: Exclude<Player, Drum>): number {
  const rand = seeded(Math.round(pitch * 10) + player.length * 977);
  rand();
  return pitch * 2 ** (((rand() * 2 - 1) * SOUR[player]) / 1200);
}

function perform(notes: Note[], player: Player, length: number, rate: number): Loop {
  const loop = new Float32Array(length);
  const rand = seeded(player.length * 7919 + notes.length);
  for (const note of notes) {
    // Hands are never exactly on time, nor equally strong.
    const at = note.at + rand() * 0.012;
    const loud = (0.8 + rand() * 0.35) * (note.soft ? 0.45 : 1);
    if (isDrum(player)) {
      beat(player, loop, rate, at, note.seconds, loud, rand);
      continue;
    }
    if (note.pitches.length === 0) {
      pluck(loop, rate, at, 170 + rand() * 25, 0.05, loud * 0.75, KNOCK, rand);
      continue;
    }
    note.pitches.forEach((pitch, i) => {
      const when = at + i * STRUM;
      const tuned = sour(pitch, player);
      if (player === 'box') tine(loop, rate, when, tuned, note.seconds, loud);
      else if (player === 'bass') pluck(loop, rate, when, tuned, note.seconds, loud, BASS, rand);
      else {
        // Strings come in pairs, and no two agree.
        for (const cents of [-4, 5]) pluck(loop, rate, when, tuned * 2 ** (cents / 1200), note.seconds, loud * 0.5, STRING, rand);
      }
    });
  }
  if (player === 'bass') woodenBody(loop, rate, [{ hertz: 118, width: 40, loud: 0.7 }, { hertz: 235, width: 70, loud: 0.9 }]);
  if (player === 'strings') woodenBody(loop, rate, [{ hertz: 390, width: 80, loud: 0.8 }, { hertz: 720, width: 140, loud: 0.5 }]);
  return loop;
}

const loudness = (loop: Loop) => Math.sqrt(loop.reduce((sum, value) => sum + value * value, 0) / loop.length);

export interface Line {
  player: Player;
  samples: Loop;
}

/**
 * Plays a tune once through, one line for each player, so each can fade by itself.
 * Drums join in on top, and leave the others as loud as they were.
 */
export function render(tune: Tune, rate: number): Line[] {
  const length = Math.round(tuneSeconds(tune) * rate);
  const lines = tune.parts.map(({ player, volume, score }: Part) => {
    const samples = perform(readScore(score, tune), player, length, rate);
    const gain = volume / loudness(samples);
    return { player, samples: samples.map((value) => value * gain) };
  });
  const together = Math.sqrt(tune.parts.reduce((sum, { player, volume }) => sum + (isDrum(player) ? 0 : volume ** 2), 0));
  for (const { samples } of lines) for (let i = 0; i < length; i++) samples[i] *= LOUDNESS / together;
  return lines;
}

import { render, type Line } from './render';
import type { Tune } from './tunes';

export interface Order {
  tune: Tune;
  rate: number;
}

export interface Recording {
  name: string;
  rate: number;
  lines: Line[];
}

// Making a tune takes about a second, and here the game doesn't have to wait for it.
self.addEventListener('message', ({ data: { tune, rate } }: MessageEvent<Order>) => {
  const recording: Recording = { name: tune.name, rate, lines: render(tune, rate) };
  self.postMessage(recording, { transfer: recording.lines.map(({ samples }) => samples.buffer) });
});

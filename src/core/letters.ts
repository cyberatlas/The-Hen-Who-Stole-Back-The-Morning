import type { Random } from './random';

type Point = [x: number, y: number];

/** One cut of the scissors along a line, `thick` wide. */
interface Bar {
  thick: number;
  line: Point[];
}

/** Letters cut freehand from card. Each is 1 tall, with x from the left and y from the top. */
interface Letter {
  wide: number;
  bars: Bar[];
}

const STEM = 0.23;
const THIN = 0.17;
const stem = (...line: Point[]): Bar => ({ thick: STEM, line });
const thin = (...line: Point[]): Bar => ({ thick: THIN, line });

/** Only the letters that the title needs. */
const letters: Record<string, Letter> = {
  A: { wide: 0.8, bars: [stem([0.12, 1], [0.4, 0]), stem([0.68, 1], [0.4, 0]), thin([0.2, 0.68], [0.6, 0.66])] },
  B: { wide: 0.7, bars: [stem([0.13, 0], [0.13, 1]), thin([0.1, 0.08], [0.42, 0.09], [0.55, 0.2], [0.53, 0.36], [0.38, 0.47], [0.12, 0.47]), thin([0.36, 0.47], [0.57, 0.58], [0.6, 0.76], [0.48, 0.9], [0.1, 0.92])] },
  C: { wide: 0.74, bars: [stem([0.68, 0.2], [0.52, 0.1], [0.32, 0.11], [0.16, 0.28], [0.12, 0.52], [0.18, 0.76], [0.34, 0.9], [0.54, 0.89], [0.69, 0.78])] },
  E: { wide: 0.63, bars: [stem([0.13, 0], [0.13, 1]), thin([0.1, 0.09], [0.6, 0.08]), thin([0.1, 0.49], [0.5, 0.48]), thin([0.1, 0.91], [0.63, 0.92])] },
  G: { wide: 0.8, bars: [stem([0.7, 0.21], [0.54, 0.1], [0.33, 0.11], [0.17, 0.28], [0.12, 0.52], [0.18, 0.76], [0.35, 0.9], [0.55, 0.88], [0.68, 0.76]), stem([0.67, 0.95], [0.66, 0.52]), thin([0.42, 0.58], [0.77, 0.57])] },
  H: { wide: 0.77, bars: [stem([0.13, 0], [0.13, 1]), stem([0.64, 0], [0.64, 1]), thin([0.1, 0.5], [0.66, 0.48])] },
  I: { wide: 0.3, bars: [stem([0.15, 0], [0.15, 1])] },
  K: { wide: 0.76, bars: [stem([0.13, 0], [0.13, 1]), thin([0.15, 0.6], [0.66, 0.04]), stem([0.3, 0.42], [0.66, 0.97])] },
  L: { wide: 0.6, bars: [stem([0.13, 0], [0.13, 1]), thin([0.1, 0.91], [0.6, 0.9])] },
  M: { wide: 0.98, bars: [stem([0.12, 1], [0.17, 0]), thin([0.18, 0.06], [0.49, 0.66], [0.8, 0.06]), stem([0.81, 0], [0.86, 1])] },
  N: { wide: 0.79, bars: [stem([0.13, 1], [0.13, 0]), stem([0.16, 0.06], [0.64, 0.94]), stem([0.66, 1], [0.66, 0])] },
  O: { wide: 0.82, bars: [stem([0.41, 0.1], [0.22, 0.2], [0.12, 0.46], [0.18, 0.76], [0.38, 0.9], [0.58, 0.83], [0.7, 0.56], [0.65, 0.25], [0.44, 0.1], [0.3, 0.14])] },
  R: { wide: 0.74, bars: [stem([0.13, 0], [0.13, 1]), thin([0.1, 0.08], [0.44, 0.09], [0.58, 0.21], [0.57, 0.4], [0.42, 0.52], [0.12, 0.53]), stem([0.34, 0.5], [0.64, 0.98])] },
  S: { wide: 0.68, bars: [stem([0.6, 0.2], [0.46, 0.1], [0.27, 0.11], [0.15, 0.24], [0.2, 0.4], [0.46, 0.55], [0.56, 0.7], [0.48, 0.86], [0.27, 0.91], [0.08, 0.8])] },
  T: { wide: 0.7, bars: [stem([0.35, 0.02], [0.35, 1]), thin([0, 0.09], [0.7, 0.08])] },
  W: { wide: 1.04, bars: [stem([0.1, 0], [0.28, 0.97]), thin([0.29, 0.92], [0.52, 0.2]), stem([0.52, 0.16], [0.73, 0.97]), thin([0.75, 0.92], [0.94, 0])] },
};

/** How wide a letter is, next to its height of 1. */
export const widthOf = (letter: string): number => letters[letter].wide;

/** Draws a letter with its top left corner at 0, 0. No two come out alike. */
export function cutLetter(pen: CanvasRenderingContext2D, letter: string, height: number, rand: Random): void {
  const slip = () => (rand() - 0.5) * 0.035;
  pen.lineCap = 'butt';
  pen.lineJoin = 'bevel';
  for (const { thick, line } of letters[letter].bars) {
    pen.beginPath();
    for (const [i, [x, y]] of line.entries()) pen[i === 0 ? 'moveTo' : 'lineTo']((x + slip()) * height, (y + slip()) * height);
    pen.lineWidth = (thick + slip() * 0.5) * height;
    pen.stroke();
  }
}

export const canCut = (letter: string): boolean => letter in letters;

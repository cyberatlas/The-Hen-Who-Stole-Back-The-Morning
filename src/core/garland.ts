import { Stepper } from '../puppet/stepper';
import { cutLetter, widthOf } from './letters';
import { seeded, type Random } from './random';

/**
 * The game's name, hung across the night on three pieces of yarn. The last word has been cut
 * out and taken: only the cards with its holes are left.
 */
const ROWS = [
  { words: 'THE HEN WHO', size: 1, taken: false },
  { words: 'STOLE BACK THE', size: 1, taken: false },
  { words: 'MORNING', size: 1.42, taken: true },
];

/** All in letter heights. */
const GAP = 0.12;
const SPACE = 0.42;
const SAG = 0.34;
/** From one row's string to the next. */
const DROP = 1.42;
const BORDER = 0.17;
/** How far the letters hang below their yarn, and how far the peg stands above it. */
const BELOW = 0.02;
/** Pixels to a letter's height in its picture. */
const SHARP = 190;
/** Room round each picture for its shadow. */
const ROOM = 0.14;
/** Seconds to pull it all up out of the picture. */
const HOIST = 0.75;

interface Hung {
  element: HTMLElement;
  lean: number;
  beat: number;
}

export class Garland {
  private readonly holder = document.createElement('h1');
  private readonly hung: Hung[] = [];
  private readonly stepper = new Stepper();
  private pulled: number | null = null;

  constructor(parent: HTMLElement) {
    this.holder.className = 'garland';
    this.holder.setAttribute('aria-label', 'The Hen Who Stole Back the Morning');
    const rand = seeded(2027);
    let down = 0;
    for (const { words, size, taken } of ROWS) {
      this.hang(words, size, taken, down, rand);
      down += DROP * size;
    }
    parent.append(this.holder);
    this.sway();
  }

  /** Pulls it up out of the picture. */
  hoist(): void {
    this.pulled ??= 0;
  }

  /** Takes it down at once, for tests. */
  remove(): void {
    this.pulled = HOIST;
    this.holder.remove();
  }

  get gone(): boolean {
    return this.pulled !== null && this.pulled >= HOIST;
  }

  update(seconds: number): void {
    if (this.gone) return;
    if (this.pulled !== null) this.pulled += seconds;
    if (this.gone) this.remove();
    else if (this.stepper.tick(seconds)) this.sway();
  }

  private hang(words: string, size: number, taken: boolean, down: number, rand: Random): void {
    const wide = (letter: string) => (letter === ' ' ? SPACE : (widthOf(letter) + (taken ? BORDER * 2 : 0)) * size);
    const gap = GAP * size;
    const total = [...words].reduce((sum, letter) => sum + wide(letter) + gap, -gap);
    const half = total / 2;
    const yarn = (x: number) => down + SAG * (1 - (x / half) ** 2);

    const row = document.createElement('div');
    row.setAttribute('aria-hidden', 'true');
    row.append(drawYarn(yarn, half));
    let x = -half;
    for (const letter of words) {
      const across = wide(letter);
      if (letter !== ' ') {
        const middle = x + across / 2;
        const element = document.createElement('i');
        const tall = (1 + (taken ? BORDER * 2 : 0)) * size;
        element.style.width = `${across + ROOM * 2}em`;
        element.style.height = `${tall + ROOM * 2}em`;
        element.style.left = `${middle - across / 2 - ROOM}em`;
        element.style.top = `${yarn(middle) + BELOW - ROOM}em`;
        element.style.backgroundImage = `url(${drawCard(letter, size, taken, across, tall, rand)})`;
        row.append(element);
        // It hangs square to the yarn, more or less.
        const slope = Math.atan((-2 * SAG * middle) / half ** 2);
        this.hung.push({ element, lean: slope * 0.6 + (rand() - 0.5) * 0.09, beat: rand() * Math.PI * 2 });
      }
      x += across + gap;
    }
    this.holder.append(row);
  }

  /** A breath of wind, in poses like everything else that hangs. */
  private sway(): void {
    const { pose } = this.stepper;
    for (const { element, lean, beat } of this.hung) {
      const wind = Math.sin(pose * 0.21 + beat) * 0.018 + Math.sin(pose * 0.083 + beat * 0.3) * 0.022;
      element.style.transform = `rotate(${(lean + wind).toFixed(4)}rad)`;
    }
    const up = this.pulled === null ? 0 : (this.pulled / HOIST) ** 2;
    this.holder.style.transform = `translateY(${-up * 75}vh)`;
  }
}

/** One length of red yarn, on past both ends of its row and out of the picture. */
function drawYarn(yarn: (x: number) => number, half: number): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 1 1');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const reach = half * 4;
  // Past the last letter it runs on straight.
  const slope = (2 * SAG) / half;
  const at = (x: number) => (Math.abs(x) <= half ? yarn(x) : yarn(half) - (Math.abs(x) - half) * slope);
  const points = Array.from({ length: 97 }, (_, i) => ((i / 96) * 2 - 1) * reach);
  path.setAttribute('d', points.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(3)} ${at(x).toFixed(3)}`).join(''));
  svg.append(path);
  return svg;
}

/** A letter cut from card, or a card that a letter has been cut out of, with the peg that holds it. */
function drawCard(letter: string, size: number, taken: boolean, wide: number, tall: number, rand: Random): string {
  const scale = SHARP;
  const canvas = sheet((wide + ROOM * 2) * scale, (tall + ROOM * 2) * scale);
  const pen = canvas.getContext('2d')!;
  const cut = sheet(canvas.width, canvas.height);
  const scissors = cut.getContext('2d')!;
  scissors.translate(ROOM * scale, ROOM * scale);
  if (taken) {
    const slip = () => (rand() - 0.5) * 0.05 * scale;
    scissors.beginPath();
    for (const [x, y] of [[0, 0], [wide, 0], [wide, tall], [0, tall]]) scissors.lineTo(x * scale + slip(), y * scale + slip());
    scissors.fill();
    scissors.translate(BORDER * size * scale, BORDER * size * scale);
    scissors.globalCompositeOperation = 'destination-out';
  }
  cutLetter(scissors, letter, size * scale, rand);

  pen.shadowColor = 'rgb(4 4 18 / 75%)';
  pen.shadowBlur = 0.05 * scale;
  pen.shadowOffsetX = 0.02 * scale;
  pen.shadowOffsetY = 0.045 * scale;
  pen.drawImage(cut, 0, 0);
  pen.shadowColor = 'transparent';

  // The cut edge catches the light from below, where the coop is, and the card itself is a little darker.
  const face = sheet(canvas.width, canvas.height);
  const brush = face.getContext('2d')!;
  brush.drawImage(cut, 0, -0.012 * scale);
  brush.globalCompositeOperation = 'source-in';
  const tone = (pale: number) => (taken ? `rgb(${128 + pale} ${128 + pale} ${176 + pale})` : `rgb(${196 + pale} ${172 + pale} ${170 + pale})`);
  const fall = brush.createLinearGradient(0, 0, 0, canvas.height);
  fall.addColorStop(0, tone(-16));
  fall.addColorStop(1, tone(10));
  brush.fillStyle = fall;
  brush.fillRect(0, 0, canvas.width, canvas.height);
  brush.globalCompositeOperation = 'source-atop';
  fibres(brush, canvas.width, canvas.height, rand);

  pen.globalCompositeOperation = 'source-atop';
  pen.fillStyle = taken ? 'rgb(188 188 226)' : 'rgb(243 219 206)';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(face, 0, 0);
  pen.globalCompositeOperation = 'source-over';
  peg(pen, canvas.width / 2 + (rand() - 0.5) * 0.06 * scale, ROOM * scale, scale, rand);
  return canvas.toDataURL();
}

function sheet(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

function fibres(pen: CanvasRenderingContext2D, width: number, height: number, rand: Random): void {
  pen.lineCap = 'round';
  for (let i = 0; i < (width * height) / 95; i++) {
    const [x, y, angle, long] = [rand() * width, rand() * height, rand() * Math.PI * 2, 3 + rand() ** 3 * 26];
    pen.strokeStyle = rand() < 0.5 ? `rgb(255 246 240 / ${0.05 + rand() * 0.16})` : `rgb(52 32 50 / ${0.04 + rand() * 0.14})`;
    pen.lineWidth = 0.8 + rand() * 1.6;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    pen.stroke();
  }
}

/** A little wooden clothes peg, straddling the yarn. */
function peg(pen: CanvasRenderingContext2D, x: number, y: number, scale: number, rand: Random): void {
  const [wide, tall] = [0.062 * scale, 0.2 * scale];
  pen.save();
  pen.translate(x, y);
  pen.rotate((rand() - 0.5) * 0.16);
  pen.shadowColor = 'rgb(4 4 18 / 60%)';
  pen.shadowBlur = 0.02 * scale;
  pen.shadowOffsetY = 0.015 * scale;
  pen.fillStyle = '#9b7a62';
  pen.fillRect(-wide / 2, -tall * 0.42, wide, tall);
  pen.shadowColor = 'transparent';
  pen.fillStyle = '#c4a58c';
  pen.fillRect(-wide / 2, -tall * 0.42, wide * 0.3, tall);
  pen.fillStyle = '#4b3a3a';
  pen.fillRect(-wide * 0.08, tall * 0.08, wide * 0.16, tall * 0.5);
  pen.restore();
}

import { seeded } from '../core/random';
import type { Foot } from './footfall';
import type { Surface } from './styles';

const GROUND: Record<Surface, { base: string; mark: string; print: string }> = {
  boards: { base: '#6b5044', mark: '#4a362f', print: '#1f1520' },
  straw: { base: '#8a7c62', mark: '#b0a285', print: '#2b2030' },
  porch: { base: '#5a6478', mark: '#3c4457', print: '#161a2c' },
  snow: { base: '#b9bcd8', mark: '#e4e6f4', print: '#2a3158' },
};
/** Pixels for each unit of ground. */
const SCALE = 190;
/** Where she is on the strip, from left to right. */
const HER_PLACE = 0.82;

/** A strip of ground sliding by, with a print and its take's number for every step heard. */
export class Track {
  private readonly pen: CanvasRenderingContext2D;
  private readonly grounds: { from: number; surface: Surface }[] = [];
  private prints: { at: number; foot: Foot; surface: Surface; take: number }[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext('2d')!;
  }

  step(at: number, foot: Foot, surface: Surface, take: number): void {
    this.prints.push({ at, foot, surface, take });
    this.prints = this.prints.slice(-40);
  }

  enter(at: number, surface: Surface): void {
    if (this.grounds.at(-1)?.surface === surface) return;
    this.grounds.push({ from: this.grounds.length ? at : -Infinity, surface });
    if (this.grounds.length > 40) this.grounds.shift();
  }

  draw(travelled: number): void {
    const { canvas, pen } = this;
    const { clientWidth: width, clientHeight: height } = canvas;
    const sharp = Math.min(window.devicePixelRatio, 2);
    if (canvas.width !== Math.round(width * sharp)) canvas.width = Math.round(width * sharp);
    if (canvas.height !== Math.round(height * sharp)) canvas.height = Math.round(height * sharp);
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.fillStyle = '#1b2446';
    pen.fillRect(0, 0, width, height);
    const across = (at: number) => (at - travelled) * SCALE + width * HER_PLACE;

    this.grounds.forEach(({ from, surface }, i) => {
      const left = Math.max(0, across(from));
      const right = Math.min(width, across(this.grounds[i + 1]?.from ?? Infinity));
      if (right > left) this.lay(surface, left, right, height, travelled * SCALE - width * HER_PLACE);
    });
    pen.textAlign = 'center';
    pen.font = `bold ${Math.round(height * 0.17)}px Georgia, serif`;
    for (const { at, foot, surface, take } of this.prints) {
      const x = across(at);
      if (x < -40) continue;
      pen.strokeStyle = pen.fillStyle = GROUND[surface].print;
      this.print(x, height * (foot === 'left' ? 0.27 : 0.55), height * 0.17);
      pen.fillText(String(take + 1), x, height * 0.92);
    }
  }

  /** Marks stay on their own piece of ground as it slides by. `slid` is how far it has gone. */
  private lay(surface: Surface, left: number, right: number, height: number, slid: number): void {
    const { pen } = this;
    const { base, mark } = GROUND[surface];
    pen.save();
    pen.beginPath();
    pen.rect(left, 0, right - left, height);
    pen.clip();
    pen.fillStyle = base;
    pen.fillRect(left, 0, right - left, height);
    pen.strokeStyle = pen.fillStyle = mark;
    pen.lineWidth = 2;
    const tile = 60;
    for (let n = Math.floor((left + slid) / tile) - 1; n * tile - slid < right; n++) {
      const x = n * tile - slid;
      const rand = seeded(((n % 5000) + 5001) * 7919);
      for (let i = 0; i < 4; i++) rand();
      pen.beginPath();
      if (surface === 'boards' || surface === 'porch') {
        // The coop's boards run across her way, the porch's along it.
        if (surface === 'boards') pen.rect(x, 0, 2, height);
        else for (const y of [0.25, 0.5, 0.75]) pen.rect(x, height * y, tile + 1, 2);
        pen.fill();
      } else if (surface === 'straw') {
        for (let i = 0; i < 14; i++) {
          const [sx, sy, turn, long] = [x + rand() * tile, rand() * height, rand() * Math.PI, 8 + rand() * 16];
          pen.moveTo(sx, sy);
          pen.lineTo(sx + Math.cos(turn) * long, sy + Math.sin(turn) * long * 0.6);
        }
        pen.stroke();
      } else {
        for (let i = 0; i < 12; i++) {
          const [sx, sy] = [x + rand() * tile, rand() * height];
          pen.moveTo(sx, sy);
          pen.arc(sx, sy, 0.8 + rand() * 1.6, 0, Math.PI * 2);
        }
        pen.fill();
      }
    }
    pen.restore();
  }

  /** Three toes and a spur. */
  private print(x: number, y: number, size: number): void {
    const { pen } = this;
    pen.lineWidth = size * 0.17;
    pen.lineCap = 'round';
    pen.beginPath();
    for (const [turn, long] of [[-0.6, 0.85], [0, 1], [0.6, 0.85], [Math.PI, 0.4]]) {
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(turn) * long * size, y + Math.sin(turn) * long * size);
    }
    pen.stroke();
  }
}

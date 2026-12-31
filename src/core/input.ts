import { pointOnPage } from './still';

/** Which way the player pushes. x is screen right, y is up the screen, never longer than 1. */
export interface Push {
  x: number;
  y: number;
}

const KEYS: Record<string, Push> = {
  KeyW: { x: 0, y: 1 }, ArrowUp: { x: 0, y: 1 },
  KeyS: { x: 0, y: -1 }, ArrowDown: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

const PECK_KEYS = new Set(['KeyE', 'Enter', 'NumpadEnter']);

/** How far the thumb travels for full speed, and how far it may rest without moving her, in pixels. */
export const STICK_REACH = 52;
const STICK_REST = 7;

/** Held keys as a push. Two keys at once go diagonally, no faster. */
export function keysToPush(held: Iterable<string>): Push {
  let x = 0;
  let y = 0;
  // W and the up arrow together still count once.
  const directions = new Set([...held].map((code) => KEYS[code]).filter(Boolean).map((push) => `${push.x},${push.y}`));
  for (const direction of directions) {
    const [dx, dy] = direction.split(',').map(Number);
    x += dx;
    y += dy;
  }
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}

/** A thumb's drag, in pixels from where it landed (y down the screen), as a push. */
export function dragToPush(dx: number, dy: number): Push {
  const length = Math.hypot(dx, dy);
  if (length < STICK_REST) return { x: 0, y: 0 };
  const strength = Math.min(1, (length - STICK_REST) / (STICK_REACH - STICK_REST));
  return { x: (dx / length) * strength, y: (-dy / length) * strength };
}

/** Listens to the keyboard, and to a thumb anywhere on the left half of the screen. */
export class Input {
  private readonly held = new Set<string>();
  private thumb: { id: number; x: number; y: number; push: Push } | null = null;
  private wantsPeck = false;
  /** The peck keys that are down, and the button if a thumb is on it. */
  private readonly pecking = new Set<string>();
  private wantsHop = false;
  /** The same for Hop. */
  private readonly hopping = new Set<string>();
  private readonly ring = document.createElement('div');
  private readonly button = document.createElement('div');

  constructor(surface: HTMLElement) {
    this.ring.className = 'stick';
    this.ring.hidden = true;
    this.ring.append(this.button);
    document.body.append(this.ring);

    window.addEventListener('keydown', (event) => {
      if (PECK_KEYS.has(event.code) && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
        // Enter on a button presses that button instead.
        if (event.code !== 'KeyE' && event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        this.peck();
        this.pecking.add(event.code);
      }
      if (event.code === 'Space' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
        // On a button, the space bar presses that button instead.
        if (event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        this.hop();
        this.hopping.add(event.code);
      }
      if (!(event.code in KEYS) || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
      this.pecking.delete(event.code);
      this.hopping.delete(event.code);
    });
    // A key let go while another app is in front is never reported.
    window.addEventListener('blur', () => this.letGo());
    document.addEventListener('visibilitychange', () => this.letGo());

    surface.addEventListener('pointerdown', (event) => {
      const { x, y } = pointOnPage(event);
      if (this.thumb || x > document.body.offsetWidth / 2) return;
      surface.setPointerCapture(event.pointerId);
      this.thumb = { id: event.pointerId, x, y, push: { x: 0, y: 0 } };
      this.ring.style.left = `${x}px`;
      this.ring.style.top = `${y}px`;
      this.button.style.transform = '';
      this.ring.hidden = false;
    });
    surface.addEventListener('pointermove', (event) => {
      if (this.thumb?.id !== event.pointerId) return;
      const { x, y } = pointOnPage(event);
      const dx = x - this.thumb.x;
      const dy = y - this.thumb.y;
      this.thumb.push = dragToPush(dx, dy);
      const shorten = Math.min(1, STICK_REACH / Math.max(1, Math.hypot(dx, dy)));
      this.button.style.transform = `translate(${dx * shorten}px, ${dy * shorten}px)`;
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      surface.addEventListener(end, (event) => {
        if (this.thumb?.id === event.pointerId) this.dropThumb();
      });
    }
  }

  push(): Push {
    return this.thumb ? this.thumb.push : keysToPush(this.held);
  }

  peck(): void {
    this.wantsPeck = true;
  }

  /** The Peck button goes down, or comes up again. */
  pressPeck(down: boolean): void {
    if (down) {
      this.peck();
      this.pecking.add('button');
    } else this.pecking.delete('button');
  }

  /** True while the player keeps it pressed. A tap may be over before anybody asks. */
  get peckHeld(): boolean {
    return this.pecking.size > 0;
  }

  /** True once for each press. */
  takePeck(): boolean {
    const wanted = this.wantsPeck;
    this.wantsPeck = false;
    return wanted;
  }

  hop(): void {
    this.wantsHop = true;
  }

  /** The Hop button goes down, or comes up again. */
  pressHop(down: boolean): void {
    if (down) {
      this.hop();
      this.hopping.add('button');
    } else this.hopping.delete('button');
  }

  get hopHeld(): boolean {
    return this.hopping.size > 0;
  }

  /** True once for each press. */
  takeHop(): boolean {
    const wanted = this.wantsHop;
    this.wantsHop = false;
    return wanted;
  }

  private dropThumb(): void {
    this.thumb = null;
    this.ring.hidden = true;
  }

  private letGo(): void {
    this.held.clear();
    this.pecking.clear();
    this.hopping.clear();
    this.wantsPeck = false;
    this.wantsHop = false;
    this.dropThumb();
  }
}

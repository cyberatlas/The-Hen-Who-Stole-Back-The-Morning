declare global {
  interface Navigator {
    /** Safari only: what kind of sound this page makes. */
    audioSession?: { type: string };
  }
}

/** Samples a second. The browser fits them to whatever the device uses. */
const RATE = 44100;

/**
 * Sound made in code. Browsers keep a page silent until the first tap or key
 * press, so nothing here makes a noise, or any error, before that.
 */
export class Sound {
  private context: AudioContext | null = null;
  private playing: AudioBufferSourceNode | null = null;
  private heardAnyway = false;
  private played = 0;
  /** How many of those were somebody's voice. */
  private spoken = 0;
  private readonly made = new Map<string, AudioBuffer>();

  constructor(target: Window) {
    // Lifting a finger counts as a tap. Putting one down does not, on a touch screen.
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    for (const event of events) target.addEventListener(event, () => this.wake(), { passive: true });
    // Nobody wants a tune from a page they have put away.
    target.document.addEventListener('visibilitychange', () => {
      if (target.document.hidden) this.context?.suspend().catch(() => {});
      else if (this.context) this.wake();
    });
    this.askSession();
  }

  /** Where the band plays, once sound is awake. Turning `aloud` on or off makes a new one. */
  get live(): AudioContext | null {
    return this.awake ? this.context : null;
  }

  /** Off, the game goes quiet in silent mode, like the bell. On, the player has asked to hear it anyway. */
  get aloud(): boolean {
    return this.heardAnyway;
  }

  /** Change it only when the player asks, from inside their tap. */
  set aloud(on: boolean) {
    this.heardAnyway = on;
    this.askSession();
    // Starts the sound afresh, so the change holds from the very next note.
    this.context?.close().catch(() => {});
    this.context = null;
    this.wake();
  }

  private askSession(): void {
    // "ambient" obeys silent mode and leaves the player's own music alone. "playback" does neither.
    if (navigator.audioSession) navigator.audioSession.type = this.heardAnyway ? 'playback' : 'ambient';
  }

  private wake(): void {
    this.context ??= new AudioContext();
    // An iPad pauses sound after a call or a locked screen, so keep listening.
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  get awake(): boolean {
    return this.context?.state === 'running';
  }

  /** One line for `?debug=1`, to see on a device why it might be quiet. */
  get report(): string {
    if (!this.context) return 'Sound waits for a tap';
    return `Sound ${this.context.state}, ${navigator.audioSession?.type ?? 'no session'}, ${this.spoken} spoken, ${this.played} played`;
  }

  /** For an answer to a tap: plays as soon as that tap has woken the sound up. */
  async answer(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): Promise<void> {
    await this.context?.resume();
    this.play(name, make);
  }

  /** Makes a sound ahead of time, so that nothing has to load when it is wanted. */
  prepare(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): AudioBuffer {
    let buffer = this.made.get(name);
    if (!buffer) {
      const samples = make(RATE);
      buffer = new AudioBuffer({ length: samples.length, sampleRate: RATE });
      buffer.copyToChannel(samples, 0);
      this.made.set(name, buffer);
    }
    return buffer;
  }

  /** Plays a sound in the one speaking voice: a new one cuts off the last. Says whether it could be heard. */
  play(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): boolean {
    const source = this.begin(name, make);
    if (!source) return false;
    this.playing?.stop();
    this.playing = source;
    this.spoken += 1;
    return true;
  }

  /** Plays a small sound, such as a footstep, over whatever is sounding. It stops nothing. */
  playOver(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): boolean {
    return this.begin(name, make) !== null;
  }

  private begin(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): AudioBufferSourceNode | null {
    const { context } = this;
    if (!context || !this.awake) return null;
    const source = context.createBufferSource();
    source.buffer = this.prepare(name, make);
    source.connect(context.destination);
    source.start();
    this.played += 1;
    return source;
  }
}

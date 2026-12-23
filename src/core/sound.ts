declare global {
  interface Navigator {
    /** Safari only: what kind of sound this page makes. */
    audioSession?: { type: string };
  }
}

/**
 * Sound made in code. Browsers keep a page silent until the first tap or key
 * press, so nothing here makes a noise, or any error, before that.
 */
export class Sound {
  private context: AudioContext | null = null;
  private played = 0;
  private readonly made = new Map<string, AudioBuffer>();

  constructor(target: Window) {
    // Lifting a finger counts as a tap. Putting one down does not, on a touch screen.
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    const wake = () => {
      // Without this, an iPad in silent mode mutes sound made in code, though it still plays videos.
      if (!this.context && navigator.audioSession) navigator.audioSession.type = 'playback';
      this.context ??= new AudioContext();
      // An iPad pauses sound after a call or a locked screen, so keep listening.
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    };
    for (const event of events) target.addEventListener(event, wake, { passive: true });
  }

  get awake(): boolean {
    return this.context?.state === 'running';
  }

  /** One line for `?debug=1`, to see on a device why it might be quiet. */
  get report(): string {
    if (!this.context) return 'Sound waits for a tap';
    return `Sound ${this.context.state}, ${navigator.audioSession?.type ?? 'no session'}, ${this.played} played`;
  }

  /** Plays a sound, making its samples the first time. Says whether it could be heard. */
  play(name: string, make: (rate: number) => Float32Array<ArrayBuffer>): boolean {
    const { context } = this;
    if (!context || !this.awake) return false;
    let buffer = this.made.get(name);
    if (!buffer) {
      const samples = make(context.sampleRate);
      buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.made.set(name, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    this.played += 1;
    return true;
  }
}

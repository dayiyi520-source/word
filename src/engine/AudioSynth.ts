export type SoundName =
  | 'tap'
  | 'grab'
  | 'shred'
  | 'tear_tape'
  | 'mutate'
  | 'slot'
  | 'fire_normal'
  | 'fire_formula'
  | 'fire_ultimate'
  | 'hit_player'
  | 'shield_block'
  | 'heal'
  | 'phase_shift'
  | 'victory'
  | 'gameover'
  | 'unlock';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public play(name: SoundName): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (name) {
      case 'tap':
        this.tone(ctx, now, 'triangle', 520, 320, 0.055, 0.12);
        break;
      case 'grab':
        this.tone(ctx, now, 'sine', 340, 520, 0.07, 0.14);
        break;
      case 'slot':
        this.tone(ctx, now, 'triangle', 680, 920, 0.065, 0.14);
        break;
      case 'shred':
        this.noiseBurst(ctx, now, 0.16, 1600, 0.22);
        this.tone(ctx, now, 'sawtooth', 260, 95, 0.15, 0.16);
        break;
      case 'tear_tape':
        this.noiseBurst(ctx, now, 0.18, 2800, 0.24);
        this.tone(ctx, now, 'square', 420, 760, 0.11, 0.1);
        break;
      case 'mutate':
        this.tone(ctx, now, 'square', 440, 880, 0.09, 0.14);
        this.tone(ctx, now + 0.07, 'triangle', 660, 1180, 0.12, 0.16);
        break;
      case 'fire_normal':
        this.tone(ctx, now, 'sawtooth', 420, 140, 0.16, 0.18);
        this.noiseBurst(ctx, now, 0.1, 1100, 0.14);
        break;
      case 'fire_formula':
        this.tone(ctx, now, 'sawtooth', 330, 660, 0.12, 0.18);
        this.tone(ctx, now + 0.05, 'triangle', 523.25, 783.99, 0.2, 0.2);
        this.noiseBurst(ctx, now + 0.08, 0.15, 1400, 0.2);
        break;
      case 'fire_ultimate':
        this.tone(ctx, now, 'sawtooth', 180, 920, 0.22, 0.24);
        this.tone(ctx, now + 0.12, 'square', 523.25, 1046.5, 0.26, 0.22);
        this.tone(ctx, now + 0.18, 'triangle', 140, 48, 0.35, 0.3);
        this.noiseBurst(ctx, now + 0.16, 0.28, 2200, 0.26);
        break;
      case 'hit_player':
        this.tone(ctx, now, 'sawtooth', 165, 72, 0.2, 0.22);
        break;
      case 'shield_block':
        this.tone(ctx, now, 'sine', 780, 1040, 0.12, 0.18);
        this.tone(ctx, now + 0.04, 'triangle', 520, 640, 0.12, 0.12);
        break;
      case 'heal':
        this.tone(ctx, now, 'sine', 523.25, 659.25, 0.11, 0.15);
        this.tone(ctx, now + 0.08, 'sine', 659.25, 987.77, 0.16, 0.16);
        break;
      case 'phase_shift':
        this.tone(ctx, now, 'sawtooth', 220, 440, 0.18, 0.2);
        this.tone(ctx, now + 0.16, 'sawtooth', 260, 520, 0.22, 0.2);
        break;
      case 'unlock':
        this.tone(ctx, now, 'triangle', 587.33, 880, 0.1, 0.15);
        this.tone(ctx, now + 0.08, 'triangle', 880, 1174.66, 0.16, 0.16);
        break;
      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => {
          this.tone(ctx, now + i * 0.09, 'triangle', n, n * 1.02, 0.18, 0.18);
        });
        break;
      }
      case 'gameover': {
        const notes = [392.0, 349.23, 311.13, 246.94];
        notes.forEach((n, i) => {
          this.tone(ctx, now + i * 0.12, 'sawtooth', n, n * 0.92, 0.2, 0.16);
        });
        break;
      }
    }
  }

  private tone(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    cutoffHz: number,
    gainPeak: number
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.Q.setValueAtTime(1.2, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }
}

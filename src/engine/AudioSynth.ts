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

export type BgmTrack =
  | 'silent'
  | 'lobby'
  | 'battle_calm'
  | 'battle_intense'
  | 'settlement_win'
  | 'settlement_lose';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackSpec {
  bpm: number;
  bassRootBars: number[]; // 4 bars (MIDI notes)
  chordBars: number[][]; // 4 bars of triads/sevenths (MIDI notes)
  leadA: (number | null)[]; // 64 steps
  leadB: (number | null)[]; // 64 steps
  arpPattern: number[]; // 16-step chord tone indices
}

const LOBBY_SPEC: TrackSpec = {
  bpm: 102,
  // Fmaj7 -> Em7 -> Dm7 -> Cmaj7/G
  bassRootBars: [41, 40, 38, 36],
  chordBars: [
    [65, 69, 72, 76], // Fmaj7
    [64, 67, 71, 74], // Em7
    [62, 65, 69, 72], // Dm7
    [60, 64, 67, 71], // Cmaj7
  ],
  leadA: [
    76, null, null, 72, null, null, 74, null, 76, null, 79, null, 76, null, null, null,
    74, null, null, 71, null, null, 72, null, 74, null, 76, null, 74, null, null, null,
    72, null, null, 69, null, null, 72, null, 74, null, 76, null, 72, null, null, null,
    71, null, 72, null, 74, null, null, 79, null, null, 76, null, 74, null, null, null,
  ],
  leadB: [
    81, null, null, 79, null, null, 76, null, 74, null, 76, null, 79, null, null, null,
    79, null, null, 76, null, null, 74, null, 72, null, 74, null, 76, null, null, null,
    74, null, null, 72, null, null, 69, null, 72, null, 74, null, 76, null, null, null,
    79, null, null, 76, null, 74, null, 72, null, null, 74, null, 72, null, null, null,
  ],
  arpPattern: [0, -1, 2, -1, 1, -1, 3, -1, 0, -1, 2, -1, 3, -1, 1, -1],
};

const BATTLE_CALM_SPEC: TrackSpec = {
  bpm: 126,
  // D Dorian: Dm9 -> Gm7 -> Bbmaj7 -> A7
  bassRootBars: [38, 43, 46, 45],
  chordBars: [
    [62, 65, 69, 72], // Dm7
    [67, 70, 74, 77], // Gm7
    [58, 62, 65, 69], // Bbmaj7
    [57, 61, 64, 67], // A7
  ],
  leadA: [
    74, null, 74, null, 77, null, 76, null, 74, null, 72, null, 74, null, null, null,
    79, null, 79, null, 77, null, 74, null, 72, null, 74, null, 72, null, null, null,
    70, null, 74, null, 77, null, 74, null, 72, null, 70, null, 69, null, null, null,
    69, null, 72, null, 76, null, 79, null, 76, null, 74, null, 73, null, null, null,
  ],
  leadB: [
    81, null, 79, null, 77, null, 74, null, 76, null, 77, null, 79, null, null, null,
    82, null, 81, null, 79, null, 77, null, 74, null, 77, null, 79, null, null, null,
    77, null, 74, null, 70, null, 74, null, 77, null, 79, null, 81, null, null, null,
    79, null, 76, null, 73, null, 76, null, 81, null, 79, null, 76, null, null, null,
  ],
  arpPattern: [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 0, 1, 2, 3, 1],
};

const BATTLE_INTENSE_SPEC: TrackSpec = {
  bpm: 142,
  // Em -> C -> D -> B7
  bassRootBars: [40, 36, 38, 35],
  chordBars: [
    [64, 67, 71, 76], // Em
    [60, 64, 67, 72], // C
    [62, 66, 69, 74], // D
    [59, 63, 66, 71], // B7
  ],
  leadA: [
    76, null, 79, 76, 83, null, 81, null, 79, null, 78, 76, 79, null, 76, null,
    72, null, 76, 79, 84, null, 83, null, 79, null, 76, null, 79, null, null, null,
    74, null, 78, 81, 86, null, 84, null, 81, null, 79, null, 78, null, null, null,
    79, null, 78, 76, 75, null, 78, null, 83, null, 79, null, 78, null, 75, null,
  ],
  leadB: [
    88, null, 86, 83, 84, null, 83, null, 79, null, 81, 83, 79, null, 76, null,
    84, null, 83, 79, 84, null, 86, null, 88, null, 84, null, 79, null, null, null,
    86, null, 84, 81, 83, null, 81, null, 78, null, 79, 81, 83, null, null, null,
    83, null, 81, 79, 78, null, 75, null, 78, null, 81, null, 83, null, 87, null,
  ],
  arpPattern: [0, 2, 1, 3, 0, 2, 3, 1, 0, 1, 2, 3, 2, 1, 3, 2],
};

const SETTLEMENT_WIN_SPEC: TrackSpec = {
  bpm: 94,
  // Cmaj7 -> Am7 -> Fmaj7 -> G6
  bassRootBars: [36, 45, 41, 43],
  chordBars: [
    [60, 64, 67, 71],
    [57, 60, 64, 67],
    [65, 69, 72, 76],
    [67, 71, 74, 76],
  ],
  leadA: [
    72, null, null, null, 76, null, null, null, 79, null, null, null, 76, null, null, null,
    72, null, null, null, 74, null, null, null, 76, null, null, null, null, null, null, null,
    77, null, null, null, 76, null, null, null, 72, null, null, null, 69, null, null, null,
    71, null, null, null, 74, null, null, null, 79, null, null, null, null, null, null, null,
  ],
  leadB: [
    84, null, null, null, 83, null, null, null, 79, null, null, null, 76, null, null, null,
    79, null, null, null, 76, null, null, null, 72, null, null, null, null, null, null, null,
    77, null, null, null, 81, null, null, null, 79, null, null, null, 76, null, null, null,
    74, null, null, null, 76, null, null, null, 79, null, null, null, null, null, null, null,
  ],
  arpPattern: [0, -1, 1, -1, 2, -1, 3, -1, 0, -1, 2, -1, 3, -1, -1, -1],
};

const SETTLEMENT_LOSE_SPEC: TrackSpec = {
  bpm: 82,
  // Am -> Fmaj7 -> Dm7 -> E7
  bassRootBars: [45, 41, 38, 40],
  chordBars: [
    [57, 60, 64, 67],
    [65, 69, 72, 76],
    [62, 65, 69, 72],
    [64, 68, 71, 74],
  ],
  leadA: [
    76, null, null, null, 72, null, null, null, 69, null, null, null, null, null, null, null,
    72, null, null, null, 69, null, null, null, 65, null, null, null, null, null, null, null,
    69, null, null, null, 65, null, null, null, 62, null, null, null, null, null, null, null,
    64, null, null, null, 68, null, null, null, 71, null, null, null, null, null, null, null,
  ],
  leadB: [
    72, null, null, null, 71, null, null, null, 69, null, null, null, null, null, null, null,
    69, null, null, null, 67, null, null, null, 65, null, null, null, null, null, null, null,
    65, null, null, null, 64, null, null, null, 62, null, null, null, null, null, null, null,
    64, null, null, null, 62, null, null, null, 59, null, null, null, null, null, null, null,
  ],
  arpPattern: [0, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1, -1, -1],
};

const TRACK_SPECS: Record<Exclude<BgmTrack, 'silent'>, TrackSpec> = {
  lobby: LOBBY_SPEC,
  battle_calm: BATTLE_CALM_SPEC,
  battle_intense: BATTLE_INTENSE_SPEC,
  settlement_win: SETTLEMENT_WIN_SPEC,
  settlement_lose: SETTLEMENT_LOSE_SPEC,
};

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  // BGM Graph & Sequencer state
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelay: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private bgmTrack: BgmTrack = 'silent';
  private bgmMuffled = false;
  private bgmTimerId: number | null = null;
  private bgmStep = 0;
  private bgmBarSet = 0;
  private bgmNextStepTime = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateBgmBusMix();
    if (muted) {
      this.stopBgmScheduler();
    } else if (this.bgmTrack !== 'silent') {
      this.ensureBgmScheduler();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBgm(track: BgmTrack, muffled = false): void {
    const trackChanged = this.bgmTrack !== track;
    const muffleChanged = this.bgmMuffled !== muffled;
    this.bgmTrack = track;
    this.bgmMuffled = muffled;

    if (track === 'silent') {
      this.stopBgmScheduler();
      this.updateBgmBusMix();
      return;
    }

    if (trackChanged) {
      this.bgmStep = 0;
      this.bgmBarSet = 0;
      if (this.ctx) {
        this.bgmNextStepTime = this.ctx.currentTime + 0.04;
      }
    }

    if (trackChanged || muffleChanged) {
      this.updateBgmBusMix();
    }

    if (!this.muted && this.ctx && this.ctx.state === 'running') {
      this.ensureBgmScheduler();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.initBgmGraph(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.updateBgmBusMix();
          if (!this.muted && this.bgmTrack !== 'silent') {
            this.ensureBgmScheduler();
          }
        })
        .catch(() => {});
    } else if (!this.muted && this.bgmTrack !== 'silent') {
      this.ensureBgmScheduler();
    }
  }

  public destroy(): void {
    this.stopBgmScheduler();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.bgmBus = null;
    this.bgmFilter = null;
    this.bgmDelay = null;
    this.noiseBuffer = null;
  }

  private initBgmGraph(ctx: AudioContext): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.bgmMuffled ? 480 : 7200, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(this.computeTargetBgmGain(), ctx.currentTime);

    // Subtle stereo/mono slapback echo for melodic warmth
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.24, ctx.currentTime);

    const delayLpf = ctx.createBiquadFilter();
    delayLpf.type = 'lowpass';
    delayLpf.frequency.setValueAtTime(1750, ctx.currentTime);

    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, ctx.currentTime);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.22, ctx.currentTime);

    delay.connect(delayLpf);
    delayLpf.connect(feedback);
    feedback.connect(delay);
    delayLpf.connect(wet);
    wet.connect(bus);

    bus.connect(filter);
    filter.connect(ctx.destination);

    this.bgmFilter = filter;
    this.bgmBus = bus;
    this.bgmDelay = delay;

    // Reusable 0.25s white noise buffer for percussion
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private computeTargetBgmGain(): number {
    if (this.muted || this.bgmTrack === 'silent') return 0.0001;
    const base =
      this.bgmTrack === 'battle_intense'
        ? 0.22
        : this.bgmTrack === 'battle_calm'
        ? 0.19
        : this.bgmTrack === 'lobby'
        ? 0.16
        : 0.14;
    return this.bgmMuffled ? base * 0.42 : base;
  }

  private updateBgmBusMix(): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus || !this.bgmFilter) return;
    const now = ctx.currentTime;
    const targetGain = this.computeTargetBgmGain();
    const targetCutoff = this.bgmMuffled ? 480 : 7200;

    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(targetGain, now, 0.09);

    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.09);
  }

  private ensureBgmScheduler(): void {
    if (typeof window === 'undefined') return;
    if (this.bgmTimerId !== null) return;
    if (!this.ctx || this.bgmTrack === 'silent' || this.muted) return;

    this.bgmNextStepTime = Math.max(this.bgmNextStepTime, this.ctx.currentTime + 0.03);
    this.bgmTimerId = window.setInterval(() => {
      this.scheduleBgmLookahead();
    }, 55);
  }

  private stopBgmScheduler(): void {
    if (typeof window !== 'undefined' && this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private scheduleBgmLookahead(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.bgmTrack === 'silent') return;

    const spec = TRACK_SPECS[this.bgmTrack];
    const stepDur = 60 / spec.bpm / 4; // 16th note duration
    const now = ctx.currentTime;

    // Prevent runaway burst if tab paused/stalled
    if (this.bgmNextStepTime < now - 0.25) {
      this.bgmNextStepTime = now + 0.03;
    }

    const horizon = now + 0.18;
    while (this.bgmNextStepTime < horizon) {
      this.triggerBgmStep(ctx, this.bgmTrack, spec, this.bgmStep, this.bgmBarSet, this.bgmNextStepTime, stepDur);
      this.bgmNextStepTime += stepDur;
      this.bgmStep += 1;
      if (this.bgmStep >= 64) {
        this.bgmStep = 0;
        this.bgmBarSet = (this.bgmBarSet + 1) % 2;
      }
    }
  }

  private triggerBgmStep(
    ctx: AudioContext,
    track: Exclude<BgmTrack, 'silent'>,
    spec: TrackSpec,
    step: number,
    barSet: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.bgmBus) return;
    const bar = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;
    const rootMidi = spec.bassRootBars[bar];
    const chord = spec.chordBars[bar];

    // 1. Drums
    if (track === 'lobby') {
      if (stepInBar === 0 || stepInBar === 10) {
        this.bgmKick(ctx, time, 0.28, 105, 44);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.bgmSnare(ctx, time, 0.09, 1400);
      }
      if (stepInBar % 2 === 0 || stepInBar === 15) {
        this.bgmHat(ctx, time, stepInBar % 4 === 2 ? 0.055 : 0.03, false);
      }
    } else if (track === 'battle_calm') {
      if (stepInBar === 0 || stepInBar === 8 || (bar === 3 && stepInBar === 14)) {
        this.bgmKick(ctx, time, 0.42, 132, 42);
      }
      if (stepInBar === 4 || stepInBar === 12 || (bar === 3 && stepInBar === 15)) {
        this.bgmSnare(ctx, time, 0.16, 1900);
      }
      if (stepInBar % 2 === 0 || stepInBar === 7 || stepInBar === 15) {
        this.bgmHat(ctx, time, stepInBar % 4 === 2 ? 0.075 : 0.04, stepInBar === 14);
      }
    } else if (track === 'battle_intense') {
      if (stepInBar % 4 === 0 || (bar === 3 && (stepInBar === 10 || stepInBar === 14))) {
        this.bgmKick(ctx, time, 0.48, 148, 40);
      }
      if (stepInBar === 4 || stepInBar === 12 || (bar === 3 && stepInBar >= 13)) {
        this.bgmSnare(ctx, time, 0.2, 2200);
      }
      this.bgmHat(ctx, time, stepInBar % 2 === 0 ? 0.075 : 0.045, stepInBar === 14);
    }

    // 2. Bassline
    if (track === 'lobby') {
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        const midi = stepInBar === 6 ? rootMidi + 7 : rootMidi;
        this.bgmVoice(ctx, time, 'triangle', midiToHz(midi), stepDur * 3.2, 0.26, false, 640);
      }
    } else if (track === 'battle_calm') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10 || stepInBar === 14) {
        const octaveBoost = stepInBar === 6 || stepInBar === 14 ? 12 : 0;
        this.bgmVoice(ctx, time, 'sawtooth', midiToHz(rootMidi + octaveBoost), stepDur * 1.65, 0.2, false, 680);
      }
    } else if (track === 'battle_intense') {
      const octaveBoost = stepInBar % 2 === 1 ? 12 : 0;
      this.bgmVoice(ctx, time, 'sawtooth', midiToHz(rootMidi + octaveBoost), stepDur * 0.85, 0.21, false, 820);
    } else {
      // settlement_win / settlement_lose
      if (stepInBar === 0 || stepInBar === 8) {
        const midi = stepInBar === 8 ? rootMidi + 7 : rootMidi;
        this.bgmVoice(ctx, time, 'sine', midiToHz(midi), stepDur * 6.5, 0.22, false);
      }
    }

    // 3. Chord Pad / Comping
    if (track === 'lobby') {
      if (stepInBar === 0 || stepInBar === 6) {
        const chordDur = stepDur * 4.5;
        for (const note of chord) {
          this.bgmVoice(ctx, time, 'triangle', midiToHz(note), chordDur, 0.055, true, 2400);
        }
      }
    } else if (track === 'settlement_win' || track === 'settlement_lose') {
      if (stepInBar === 0) {
        const chordDur = stepDur * 14.5;
        for (const note of chord) {
          this.bgmVoice(ctx, time, 'triangle', midiToHz(note), chordDur, 0.065, true, 1800);
        }
      }
    } else if (track === 'battle_intense' && (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)) {
      const stabDur = stepDur * 1.8;
      for (const note of chord.slice(0, 3)) {
        this.bgmVoice(ctx, time, 'sawtooth', midiToHz(note), stabDur, 0.045, false, 2000);
      }
    }

    // 4. Arpeggio Pluck
    const arpIdx = spec.arpPattern[stepInBar];
    if (arpIdx >= 0 && arpIdx < chord.length) {
      const arpNote = chord[arpIdx] + (track === 'battle_intense' ? 12 : 0);
      const arpGain = track === 'battle_intense' ? 0.07 : track === 'battle_calm' ? 0.068 : 0.05;
      const arpType: OscillatorType = track === 'battle_intense' ? 'square' : 'triangle';
      this.bgmVoice(ctx, time, arpType, midiToHz(arpNote), stepDur * 1.25, arpGain, true, 2800);
    }

    // 5. Lead Melody (A/B 8-bar phrasing)
    const leadSeq = barSet === 0 ? spec.leadA : spec.leadB;
    const leadNote = leadSeq[step];
    if (leadNote !== null && leadNote !== undefined) {
      // Measure sustained length until next non-null note (capped at 4 steps)
      let sustainSteps = 1;
      for (let look = 1; look < 4 && step + look < 64; look++) {
        if (leadSeq[step + look] !== null) break;
        sustainSteps += 1;
      }
      const leadDur = stepDur * Math.max(1.2, sustainSteps * 0.92);
      if (track === 'lobby' || track === 'settlement_win' || track === 'settlement_lose') {
        this.bgmVoice(ctx, time, 'sine', midiToHz(leadNote), leadDur, 0.14, true);
        this.bgmVoice(ctx, time, 'triangle', midiToHz(leadNote), leadDur * 0.65, 0.055, true);
      } else if (track === 'battle_calm') {
        this.bgmVoice(ctx, time, 'triangle', midiToHz(leadNote), leadDur, 0.13, true, 3600);
        this.bgmVoice(ctx, time, 'square', midiToHz(leadNote + 0.03), leadDur * 0.7, 0.042, true, 2200);
      } else {
        this.bgmVoice(ctx, time, 'square', midiToHz(leadNote), leadDur, 0.09, true, 3200);
        this.bgmVoice(ctx, time, 'triangle', midiToHz(leadNote - 12), leadDur * 0.8, 0.08, false, 2400);
      }
    }
  }

  private bgmVoice(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    freq: number,
    duration: number,
    peakGain: number,
    sendDelay: boolean,
    cutoffHz?: number
  ): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (cutoffHz) {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(cutoffHz, startTime);
      osc.connect(lpf);
      lpf.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.bgmBus);
    if (sendDelay && this.bgmDelay) {
      gain.connect(this.bgmDelay);
    }

    osc.start(startTime);
    osc.stop(startTime + duration + 0.025);
  }

  private bgmKick(ctx: AudioContext, startTime: number, peakGain: number, startHz: number, endHz: number): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, startTime);
    osc.frequency.exponentialRampToValueAtTime(endHz, startTime + 0.09);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);

    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startTime);
    osc.stop(startTime + 0.14);
  }

  private bgmSnare(ctx: AudioContext, startTime: number, peakGain: number, cutoffHz: number): void {
    if (!this.bgmBus || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(cutoffHz, startTime);
    bpf.Q.setValueAtTime(0.9, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.09);

    src.connect(bpf);
    bpf.connect(gain);
    gain.connect(this.bgmBus);
    src.start(startTime);
    src.stop(startTime + 0.11);
  }

  private bgmHat(ctx: AudioContext, startTime: number, peakGain: number, open: boolean): void {
    if (!this.bgmBus || !this.noiseBuffer) return;
    const dur = open ? 0.08 : 0.028;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(6500, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(hpf);
    hpf.connect(gain);
    gain.connect(this.bgmBus);
    src.start(startTime);
    src.stop(startTime + dur + 0.015);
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

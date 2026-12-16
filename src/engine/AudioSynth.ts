export type SoundName =
  | 'tap'
  | 'grab'
  | 'slash_whoosh'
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
  | 'unlock'
  | 'countdown_tick'
  | 'countdown_go'
  | 'garbled_shred'
  | 'weakness_reveal'
  | 'slot_locked';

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
  swing: number; // 0..0.2 delays odd 16th steps for sleek electro-funk pocket
  bassBars: (number | null)[][]; // 4 bars x 16 steps (MIDI note)
  chordBars: number[][]; // 4 bars of synth chord voicings (MIDI notes)
  arpBars: (number | null)[][]; // 4 bars x 16 steps shimmering cyber arpeggio
  leadA: (number | null)[]; // 64 steps (4 bars)
  leadB: (number | null)[]; // 64 steps (4 bars)
  compHits: number[]; // step indices inside a 16-step bar where cyber pad/stab hits
  keyTicks: number[]; // mechanical keyboard switch click steps inside a 16-step bar
}

// =========================================================================
// 1. LOBBY: "赛博工位待机 · Midnight Desk_OS" (106 BPM, A Minor Cyber Chill)
//    Sleek neon-lit late-night terminal synthwave + mechanical keyboard clicks
// =========================================================================
const LOBBY_SPEC: TrackSpec = {
  bpm: 106,
  swing: 0.04,
  bassBars: [
    // Am9 driving synthwave pulse
    [33, null, 33, null, 45, null, 33, null, 33, null, 33, null, 45, null, 40, null],
    // Fmaj7 warm sub pulse
    [29, null, 29, null, 41, null, 29, null, 29, null, 29, null, 41, null, 36, null],
    // Dm9 groove
    [38, null, 38, null, 50, null, 38, null, 38, null, 38, null, 50, null, 45, null],
    // E7sus4 -> E7 tension turnaround
    [40, null, 40, null, 52, null, 40, null, 40, null, 43, null, 44, null, 47, null],
  ],
  chordBars: [
    [57, 60, 64, 71], // Am9
    [53, 57, 60, 64], // Fmaj7
    [50, 57, 60, 64], // Dm9
    [52, 56, 59, 64], // E7
  ],
  arpBars: [
    [69, 72, 76, 72, 69, 72, 76, 83, 69, 72, 76, 72, 79, 76, 72, 69],
    [65, 69, 72, 69, 65, 69, 72, 76, 65, 69, 72, 69, 76, 72, 69, 65],
    [62, 65, 69, 65, 62, 65, 69, 76, 62, 65, 69, 65, 72, 69, 65, 62],
    [64, 68, 71, 68, 64, 68, 71, 76, 64, 68, 71, 74, 76, 74, 71, 68],
  ],
  compHits: [0, 6, 12],
  keyTicks: [2, 5, 10, 14, 15],
  leadA: [
    // Cool, understated neon synth melody over terminal glow
    76, null, null, 79, 81, null, null, null, 79, null, 76, null, 72, null, null, null,
    72, null, null, 74, 76, null, null, null, 74, null, 72, null, 69, null, null, null,
    74, null, null, 76, 77, null, null, null, 76, null, 74, null, 72, null, null, null,
    71, null, 74, null, 76, null, null, null, 74, null, 71, null, 68, null, null, null,
  ],
  leadB: [
    81, null, null, 83, 84, null, null, null, 83, null, 81, null, 76, null, null, null,
    79, null, null, 81, 84, null, null, null, 81, null, 79, null, 76, null, null, null,
    77, null, null, 79, 81, null, null, null, 79, null, 77, null, 74, null, null, null,
    76, null, 79, null, 80, null, null, null, 76, null, 74, null, 71, null, null, null,
  ],
};

// =========================================================================
// 2. BATTLE CALM: "键盘侠反杀 · Cyber Slice Hustle" (124 BPM, E Minor)
//    Razor-sharp electro-funk + arcade cyber synth — crisp, punchy, addictive
// =========================================================================
const BATTLE_CALM_SPEC: TrackSpec = {
  bpm: 124,
  swing: 0.08,
  bassBars: [
    // Em slap-synth octave groove
    [40, null, 52, null, 40, null, 52, 40, 40, null, 52, null, 43, null, 47, null],
    // Cmaj7 driving electro bass
    [36, null, 48, null, 36, null, 48, 36, 36, null, 48, null, 40, null, 43, null],
    // D6/9 bounce
    [38, null, 50, null, 38, null, 50, 38, 38, null, 50, null, 42, null, 45, null],
    // Bm7 -> B7 sharp turnaround
    [35, null, 47, null, 35, null, 47, 35, 35, 38, 42, null, 47, null, 45, 42],
  ],
  chordBars: [
    [64, 67, 71, 74], // Em7
    [60, 64, 67, 71], // Cmaj7
    [62, 66, 69, 74], // Dsus2 / D6
    [59, 62, 66, 69], // Bm7
  ],
  arpBars: [
    [64, 67, 71, 76, 71, 67, 64, 71, 64, 67, 71, 76, 74, 71, 67, 64],
    [60, 64, 67, 72, 67, 64, 60, 67, 60, 64, 67, 72, 71, 67, 64, 60],
    [62, 66, 69, 74, 69, 66, 62, 69, 62, 66, 69, 74, 72, 69, 66, 62],
    [59, 62, 66, 71, 66, 62, 59, 66, 59, 63, 66, 71, 69, 66, 63, 59],
  ],
  compHits: [0, 3, 6, 10, 14],
  keyTicks: [2, 7, 11, 13, 15],
  leadA: [
    // Cheeky, energetic cyber-blade slicer hook
    76, null, 79, null, 83, null, 79, null, 76, null, 74, 72, 74, null, 76, null,
    79, null, 76, null, 74, null, 72, null, 71, null, 72, null, 74, null, null, null,
    74, null, 78, null, 81, null, 78, null, 74, null, 72, 71, 72, null, 74, null,
    76, null, 74, null, 71, null, 69, null, 71, null, 74, null, 76, null, null, null,
  ],
  leadB: [
    83, null, 86, null, 88, null, 86, null, 83, null, 81, 79, 81, null, 83, null,
    84, null, 83, null, 79, null, 76, null, 79, null, 81, null, 83, null, null, null,
    81, null, 83, null, 86, null, 83, null, 81, null, 78, 76, 78, null, 81, null,
    83, null, 81, null, 79, null, 76, null, 74, null, 78, null, 79, null, 83, null,
  ],
};

// =========================================================================
// 3. BATTLE INTENSE: "破防终局冲刺 · Deadline Overdrive" (136 BPM, F# Minor)
//    High-speed Cyberpunk boss showdown & word-slashing rush
// =========================================================================
const BATTLE_INTENSE_SPEC: TrackSpec = {
  bpm: 136,
  swing: 0.03,
  bassBars: [
    // Relentless 16th-note driving synthwave F#m bassline
    [42, 42, 54, 42, 42, 42, 54, 42, 42, 42, 54, 42, 45, 42, 49, 42],
    // D major drive
    [38, 38, 50, 38, 38, 38, 50, 38, 38, 38, 50, 38, 42, 38, 45, 38],
    // E major lift
    [40, 40, 52, 40, 40, 40, 52, 40, 40, 40, 52, 40, 44, 40, 47, 40],
    // C#7 -> G#dim cyber climax turnaround
    [37, 37, 49, 37, 37, 37, 49, 37, 41, 41, 53, 41, 44, 47, 49, 53],
  ],
  chordBars: [
    [66, 69, 73, 78], // F#m
    [62, 66, 69, 74], // D
    [64, 68, 71, 76], // E
    [61, 65, 68, 73], // C#7
  ],
  arpBars: [
    [78, 81, 85, 81, 78, 81, 85, 90, 78, 81, 85, 81, 85, 81, 78, 73],
    [74, 78, 81, 78, 74, 78, 81, 86, 74, 78, 81, 78, 81, 78, 74, 69],
    [76, 80, 83, 80, 76, 80, 83, 88, 76, 80, 83, 80, 83, 80, 76, 71],
    [73, 77, 80, 77, 73, 77, 80, 85, 73, 77, 80, 83, 85, 83, 80, 77],
  ],
  compHits: [0, 3, 6, 10, 12, 15],
  keyTicks: [1, 5, 9, 13, 15],
  leadA: [
    // Urgent razor-sharp cyber showdown motif
    85, null, 85, 88, 86, null, 85, null, 81, null, 78, null, 81, null, 85, null,
    86, null, 85, 83, 81, null, 78, null, 74, null, 78, null, 81, null, 86, null,
    88, null, 86, 85, 83, null, 80, null, 76, null, 80, null, 83, null, 88, null,
    85, null, 83, null, 80, null, 77, null, 73, null, 77, null, 80, null, 85, null,
  ],
  leadB: [
    90, null, 88, 86, 85, null, 81, null, 85, null, 88, null, 90, null, null, null,
    86, null, 85, 81, 83, null, 86, null, 90, null, 86, null, 81, null, null, null,
    88, null, 86, 83, 80, null, 83, null, 88, null, 92, null, 88, null, null, null,
    85, null, 83, null, 80, null, 77, null, 80, null, 83, null, 85, null, 89, null,
  ],
};

// =========================================================================
// 4. SETTLEMENT WIN: "准时打卡下班 · Neon Off-Work Groove" (120 BPM, C Major / A Minor Future-Funk)
// =========================================================================
const SETTLEMENT_WIN_SPEC: TrackSpec = {
  bpm: 120,
  swing: 0.1,
  bassBars: [
    [41, null, 53, null, 41, null, 53, null, 41, null, 48, null, 45, null, 48, null],
    [43, null, 55, null, 43, null, 55, null, 43, null, 50, null, 47, null, 50, null],
    [40, null, 52, null, 40, null, 52, null, 45, null, 57, null, 52, null, 48, null],
    [38, null, 50, null, 43, null, 55, null, 36, null, 48, null, 43, null, 48, null],
  ],
  chordBars: [
    [65, 69, 72, 76], // Fmaj7
    [67, 71, 74, 79], // G6/9
    [64, 67, 71, 76], // Em7
    [60, 64, 67, 74], // Cmaj9
  ],
  arpBars: [
    [72, 76, 79, 84, 79, 76, 72, 76, 72, 76, 79, 84, 81, 79, 76, 72],
    [74, 79, 83, 86, 83, 79, 74, 79, 74, 79, 83, 86, 83, 79, 74, 71],
    [71, 76, 79, 83, 79, 76, 71, 76, 72, 76, 81, 84, 81, 76, 72, 69],
    [72, 76, 79, 84, 79, 76, 72, 79, 74, 76, 79, 84, 86, 84, 79, 76],
  ],
  compHits: [0, 3, 6, 10, 14],
  keyTicks: [2, 6, 10, 14],
  leadA: [
    76, null, 79, null, 84, null, 81, null, 79, null, null, 76, 74, null, null, null,
    74, null, 76, null, 79, null, 76, null, 74, null, null, 71, 72, null, null, null,
    76, null, 79, null, 83, null, 81, null, 79, null, null, 76, 74, null, null, null,
    77, null, 76, null, 74, null, 79, null, 84, null, null, null, null, null, null, null,
  ],
  leadB: [
    84, null, 83, null, 81, null, 79, null, 81, null, null, 76, 79, null, null, null,
    79, null, 77, null, 76, null, 74, null, 76, null, null, 79, 81, null, null, null,
    83, null, 81, null, 79, null, 76, null, 81, null, null, 79, 76, null, null, null,
    74, null, 76, null, 79, null, 83, null, 84, null, null, null, null, null, null, null,
  ],
};

// =========================================================================
// 5. SETTLEMENT LOSE: "404 留堂加班 · Glitch Overtime Blues" (92 BPM, D Minor)
// =========================================================================
const SETTLEMENT_LOSE_SPEC: TrackSpec = {
  bpm: 92,
  swing: 0.14,
  bassBars: [
    [38, null, null, null, 41, null, null, null, 45, null, null, null, 43, null, 41, null],
    [31, null, null, null, 34, null, null, null, 38, null, null, null, 36, null, 34, null],
    [33, null, null, null, 37, null, null, null, 40, null, null, null, 38, null, 37, null],
    [38, null, null, null, 36, null, null, null, 34, null, null, null, 33, null, 38, null],
  ],
  chordBars: [
    [62, 65, 69, 72], // Dm7
    [55, 58, 62, 65], // Gm7
    [57, 61, 64, 67], // A7
    [62, 65, 69, 72], // Dm7
  ],
  arpBars: [
    [69, null, 72, null, 74, null, 72, null, 69, null, 65, null, 69, null, null, null],
    [67, null, 70, null, 74, null, 70, null, 67, null, 62, null, 67, null, null, null],
    [69, null, 73, null, 76, null, 73, null, 69, null, 64, null, 67, null, null, null],
    [69, null, 65, null, 62, null, 65, null, 69, null, null, null, null, null, null, null],
  ],
  compHits: [0, 6, 12],
  keyTicks: [4, 12],
  leadA: [
    74, null, 73, null, 72, null, 69, null, 65, null, null, null, null, null, null, null,
    74, null, 73, null, 70, null, 67, null, 62, null, null, null, null, null, null, null,
    73, null, 72, null, 69, null, 67, null, 64, null, null, null, 67, null, 69, null,
    69, null, null, null, 65, null, null, null, 62, null, null, null, null, null, null, null,
  ],
  leadB: [
    77, null, 76, null, 74, null, 72, null, 69, null, null, null, null, null, null, null,
    74, null, 73, null, 70, null, 67, null, 65, null, null, null, null, null, null, null,
    76, null, 74, null, 73, null, 69, null, 67, null, null, null, 64, null, 67, null,
    65, null, null, null, 64, null, null, null, 62, null, null, null, null, null, null, null,
  ],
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
  private createContextFn?: () => AudioContext | null;
  private muted = false;
  private pausedForBackground = false;

  // BGM Graph & Sequencer state
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelay: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private bgmTrack: BgmTrack = 'silent';
  private bgmMuffled = false;
  private bgmTimerId: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmBarSet = 0;
  private bgmNextStepTime = 0;

  constructor(createContext?: () => AudioContext | null) {
    this.createContextFn = createContext;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateBgmBusMix();
    if (muted) {
      this.stopBgmScheduler();
    } else if (!this.pausedForBackground && this.bgmTrack !== 'silent') {
      this.ensureBgmScheduler();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public pauseForBackground(): void {
    this.pausedForBackground = true;
    this.stopBgmScheduler();
    if (this.ctx && typeof this.ctx.suspend === 'function' && this.ctx.state === 'running') {
      try {
        const res = this.ctx.suspend();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore suspend errors on restricted runtimes
      }
    }
  }

  public resumeFromBackground(): void {
    this.pausedForBackground = false;
    if (this.muted) return;
    if (this.ctx && typeof this.ctx.resume === 'function' && this.ctx.state === 'suspended') {
      try {
        const res = this.ctx.resume();
        if (res && typeof res.then === 'function') {
          res
            .then(() => {
              if (!this.pausedForBackground && !this.muted && this.bgmTrack !== 'silent') {
                this.updateBgmBusMix();
                this.ensureBgmScheduler();
              }
            })
            .catch(() => {});
        }
      } catch {
        // Ignore resume errors
      }
    } else if (this.ctx && this.bgmTrack !== 'silent') {
      this.updateBgmBusMix();
      this.ensureBgmScheduler();
    }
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

    if (!this.muted && !this.pausedForBackground && this.ctx && this.ctx.state === 'running') {
      this.ensureBgmScheduler();
    }
  }

  public playShieldBreakBgmFill(): void {
    if (this.muted || this.pausedForBackground) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus) return;

    const now = ctx.currentTime;
    // Temporarily brighten the BGM master filter for 1.5s climax lift
    if (this.bgmFilter && !this.bgmMuffled) {
      this.bgmFilter.frequency.cancelScheduledValues(now);
      this.bgmFilter.frequency.setValueAtTime(14500, now);
      this.bgmFilter.frequency.setTargetAtTime(10500, now + 1.1, 0.25);
    }

    // Crisp 6-note rising synth arpeggio variation + snare roll + climax power chord
    const riserNotes = [64, 67, 71, 76, 79, 83, 88]; // Em -> E6 pentatonic rocket
    riserNotes.forEach((midi, idx) => {
      const t = now + idx * 0.068;
      this.bgmNeonPluck(ctx, t, midiToHz(midi), 0.14, 0.14);
      if (idx >= 3 && idx % 2 === 1) {
        this.bgmCyberSnare(ctx, t, 0.15, 3400);
      }
    });

    // Peak hit at +0.48s: octave cyber brass chord + bright kick
    const dropTime = now + 0.48;
    this.bgmElectroKick(ctx, dropTime, 0.46, 160, 42);
    [64, 71, 76, 83].forEach((midi) => {
      this.bgmCyberStab(ctx, dropTime, midiToHz(midi), 0.42, 0.065, false);
    });
  }

  public unlock(): void {
    if (!this.ctx) {
      if (!this.createContextFn) return;
      try {
        this.ctx = this.createContextFn();
      } catch {
        this.ctx = null;
      }
      if (!this.ctx) return;
      try {
        this.initBgmGraph(this.ctx);
      } catch {
        // Ignore graph init failures on limited runtimes
      }
    }

    if (this.pausedForBackground) return;

    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try {
        const res = this.ctx.resume();
        if (res && typeof res.then === 'function') {
          res
            .then(() => {
              this.updateBgmBusMix();
              if (!this.muted && !this.pausedForBackground && this.bgmTrack !== 'silent') {
                this.ensureBgmScheduler();
              }
            })
            .catch(() => {});
        }
      } catch {
        // Ignore resume errors
      }
    } else if (!this.muted && this.bgmTrack !== 'silent') {
      this.ensureBgmScheduler();
    }
  }

  public destroy(): void {
    this.stopBgmScheduler();
    if (this.ctx) {
      try {
        const res = this.ctx.close?.();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore close errors
      }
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
    filter.frequency.setValueAtTime(this.bgmMuffled ? 520 : 10500, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(this.computeTargetBgmGain(), ctx.currentTime);

    // Wide cyber slapback echo for arpeggio & lead sparkle (guarded for older runtimes)
    let delay: DelayNode | null = null;
    if (typeof ctx.createDelay === 'function') {
      delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.21, ctx.currentTime);

      const delayLpf = ctx.createBiquadFilter();
      delayLpf.type = 'lowpass';
      delayLpf.frequency.setValueAtTime(2800, ctx.currentTime);

      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.24, ctx.currentTime);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.22, ctx.currentTime);

      delay.connect(delayLpf);
      delayLpf.connect(feedback);
      feedback.connect(delay);
      delayLpf.connect(wet);
      wet.connect(bus);
    }

    bus.connect(filter);
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, ctx.currentTime);
      comp.knee.setValueAtTime(14, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.14, ctx.currentTime);
      filter.connect(comp);
      comp.connect(ctx.destination);
    } else {
      filter.connect(ctx.destination);
    }

    this.bgmFilter = filter;
    this.bgmBus = bus;
    this.bgmDelay = delay;

    const sampleRate = ctx.sampleRate || 44100;
    const len = Math.max(1, Math.floor(sampleRate * 0.25));
    const buf = ctx.createBuffer(1, len, sampleRate);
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
        ? 0.24
        : this.bgmTrack === 'battle_calm'
        ? 0.21
        : this.bgmTrack === 'lobby'
        ? 0.18
        : 0.18;
    return this.bgmMuffled ? base * 0.42 : base;
  }

  private updateBgmBusMix(): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus || !this.bgmFilter) return;
    const now = ctx.currentTime;
    const targetGain = this.computeTargetBgmGain();
    const targetCutoff = this.bgmMuffled ? 520 : 10500;

    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(targetGain, now, 0.09);

    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.09);
  }

  private ensureBgmScheduler(): void {
    if (typeof setInterval !== 'function') return;
    if (this.bgmTimerId !== null) return;
    if (!this.ctx || this.bgmTrack === 'silent' || this.muted || this.pausedForBackground) return;

    this.bgmNextStepTime = Math.max(this.bgmNextStepTime, this.ctx.currentTime + 0.03);
    this.bgmTimerId = setInterval(() => {
      this.scheduleBgmLookahead();
    }, 50);
  }

  private stopBgmScheduler(): void {
    if (this.bgmTimerId !== null) {
      clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private scheduleBgmLookahead(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.bgmTrack === 'silent') return;

    const spec = TRACK_SPECS[this.bgmTrack];
    const stepDur = 60 / spec.bpm / 4; // 16th note
    const now = ctx.currentTime;

    if (this.bgmNextStepTime < now - 0.25) {
      this.bgmNextStepTime = now + 0.03;
    }

    const horizon = now + 0.18;
    while (this.bgmNextStepTime < horizon) {
      const swingOffset = this.bgmStep % 2 === 1 ? stepDur * spec.swing : 0;
      this.triggerBgmStep(
        ctx,
        this.bgmTrack,
        spec,
        this.bgmStep,
        this.bgmBarSet,
        this.bgmNextStepTime + swingOffset,
        stepDur
      );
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
    const chord = spec.chordBars[bar];

    // 1. Cyber Workstation Electronic Drums & Mechanical Keyboard Percussion
    if (track === 'lobby') {
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        this.bgmElectroKick(ctx, time, 0.28, 108, 44);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.bgmCyberSnare(ctx, time, 0.11, 2400);
        this.bgmRimClick(ctx, time, 0.09, 1700);
      }
      if (stepInBar % 2 === 0) {
        this.bgmHat(ctx, time, stepInBar % 4 === 2 ? 0.048 : 0.025, false);
      }
    } else if (track === 'battle_calm') {
      if (stepInBar % 4 === 0 || stepInBar === 10 || (bar === 3 && stepInBar === 14)) {
        this.bgmElectroKick(ctx, time, 0.38, 128, 44);
      }
      if (stepInBar === 4 || stepInBar === 12 || (bar === 3 && stepInBar === 15)) {
        this.bgmCyberSnare(ctx, time, 0.16, 2600);
        this.bgmRimClick(ctx, time, 0.09, 1950);
      }
      if (stepInBar % 2 === 0 || stepInBar === 15) {
        this.bgmHat(ctx, time, stepInBar % 4 === 2 ? 0.065 : 0.034, stepInBar === 14);
      }
    } else if (track === 'battle_intense') {
      if (stepInBar % 4 === 0 || stepInBar === 10 || (bar === 3 && stepInBar === 14)) {
        this.bgmElectroKick(ctx, time, 0.44, 146, 40);
      }
      if (stepInBar === 4 || stepInBar === 12 || (bar === 3 && stepInBar === 14) || (bar === 3 && stepInBar === 15)) {
        this.bgmCyberSnare(ctx, time, 0.2, 2900);
        this.bgmRimClick(ctx, time, 0.11, 2200);
      }
      this.bgmHat(ctx, time, stepInBar % 2 === 0 ? 0.07 : 0.038, stepInBar === 14);
    } else if (track === 'settlement_win') {
      if (stepInBar % 4 === 0 || stepInBar === 10) {
        this.bgmElectroKick(ctx, time, 0.32, 122, 44);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.bgmCyberSnare(ctx, time, 0.13, 2500);
      }
      if (stepInBar % 2 === 0) {
        this.bgmHat(ctx, time, stepInBar % 4 === 2 ? 0.055 : 0.03, stepInBar === 14);
      }
    } else {
      // settlement_lose: sparse glitch overtime pulse
      if (stepInBar === 0 || stepInBar === 8) {
        this.bgmElectroKick(ctx, time, 0.22, 92, 42);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.bgmRimClick(ctx, time, 0.09, 1300);
      }
      if (stepInBar % 2 === 0) {
        this.bgmHat(ctx, time, 0.028, false);
      }
    }

    // Tactile Mechanical Keyboard Click accents (Cyber Desk signature!)
    if (spec.keyTicks.includes(stepInBar)) {
      const pitch = stepInBar % 4 === 2 ? 2350 : 1850;
      this.bgmMechKeyTick(ctx, time, pitch, track === 'battle_intense' ? 0.065 : 0.048);
    }

    // 2. Driving Analog Cyber Bassline
    const bassMidi = spec.bassBars[bar][stepInBar];
    if (bassMidi !== null && bassMidi !== undefined) {
      const bassGain =
        track === 'battle_intense'
          ? 0.25
          : track === 'battle_calm'
          ? 0.22
          : track === 'lobby'
          ? 0.18
          : 0.18;
      const bassDur = track === 'battle_intense' ? stepDur * 1.15 : stepDur * 1.6;
      this.bgmCyberBass(ctx, time, midiToHz(bassMidi), bassDur, bassGain);
    }

    // 3. Shimmering Cyber Arpeggio Layer
    const arpMidi = spec.arpBars[bar][stepInBar];
    if (arpMidi !== null && arpMidi !== undefined) {
      const arpGain =
        track === 'lobby'
          ? 0.042
          : track === 'battle_intense'
          ? 0.048
          : track === 'battle_calm'
          ? 0.04
          : 0.036;
      this.bgmNeonPluck(ctx, time, midiToHz(arpMidi), stepDur * 0.92, arpGain);
    }

    // 4. Warm Synthwave Poly-Chord Stabs
    if (spec.compHits.includes(stepInBar)) {
      const isShort = track === 'battle_calm' || track === 'battle_intense';
      const chordDur = isShort ? stepDur * 1.65 : stepDur * 3.1;
      const chordGain = track === 'battle_intense' ? 0.036 : 0.034;
      for (const note of chord) {
        this.bgmCyberStab(ctx, time, midiToHz(note), chordDur, chordGain, isShort);
      }
    }

    // 5. Cyber Synth Lead Melody
    const leadSeq = barSet === 0 ? spec.leadA : spec.leadB;
    const leadNote = leadSeq[step];
    if (leadNote !== null && leadNote !== undefined) {
      let sustainSteps = 1;
      for (let look = 1; look < 4 && step + look < 64; look++) {
        if (leadSeq[step + look] !== null) break;
        sustainSteps += 1;
      }
      const leadDur = stepDur * Math.max(1.05, sustainSteps * 0.88);

      if (track === 'lobby' || track === 'settlement_win') {
        this.bgmNeonPluck(ctx, time, midiToHz(leadNote), leadDur, 0.13);
      } else if (track === 'battle_calm') {
        this.bgmCyberLead(ctx, time, midiToHz(leadNote), leadDur, 0.115, false);
      } else if (track === 'battle_intense') {
        this.bgmCyberLead(ctx, time, midiToHz(leadNote), leadDur, 0.125, true);
        this.bgmNeonPluck(ctx, time, midiToHz(leadNote + 12), stepDur * 0.85, 0.042);
      } else {
        this.bgmWahLead(ctx, time, midiToHz(leadNote), leadDur, 0.115);
      }
    }
  }

  private bgmCyberBass(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.bgmBus) return;
    const sub = ctx.createOscillator();
    const sawA = ctx.createOscillator();
    const sawB = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, startTime);

    sawA.type = 'sawtooth';
    sawA.frequency.setValueAtTime(freq * 0.996, startTime);

    sawB.type = 'sawtooth';
    sawB.frequency.setValueAtTime(freq * 1.004, startTime);

    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(3.2, startTime);
    lpf.frequency.setValueAtTime(1650, startTime);
    lpf.frequency.exponentialRampToValueAtTime(240, startTime + Math.min(0.13, duration * 0.85));

    const sawMix = ctx.createGain();
    sawMix.gain.setValueAtTime(0.38, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    sub.connect(lpf);
    sawA.connect(sawMix);
    sawB.connect(sawMix);
    sawMix.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.bgmBus);

    sub.start(startTime);
    sawA.start(startTime);
    sawB.start(startTime);
    sub.stop(startTime + duration + 0.02);
    sawA.stop(startTime + duration + 0.02);
    sawB.stop(startTime + duration + 0.02);
  }

  private bgmCyberStab(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number,
    staccato: boolean
  ): void {
    if (!this.bgmBus) return;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq * 0.997, startTime);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.003, startTime);

    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(1.6, startTime);
    lpf.frequency.setValueAtTime(staccato ? 3200 : 2100, startTime);
    lpf.frequency.exponentialRampToValueAtTime(750, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscA.connect(lpf);
    oscB.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.bgmBus);
    if (this.bgmDelay) gain.connect(this.bgmDelay);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(startTime + duration + 0.02);
    oscB.stop(startTime + duration + 0.02);
  }

  private bgmNeonPluck(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.bgmBus) return;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'square';
    oscA.frequency.setValueAtTime(freq, startTime);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 2, startTime);

    const harmonicMix = ctx.createGain();
    harmonicMix.gain.setValueAtTime(0.28, startTime);

    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(2.4, startTime);
    lpf.frequency.setValueAtTime(5200, startTime);
    lpf.frequency.exponentialRampToValueAtTime(980, startTime + Math.min(0.14, duration));

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscA.connect(lpf);
    oscB.connect(harmonicMix);
    harmonicMix.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.bgmBus);
    if (this.bgmDelay) gain.connect(this.bgmDelay);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(startTime + duration + 0.02);
    oscB.stop(startTime + duration + 0.02);
  }

  private bgmCyberLead(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number,
    intense: boolean
  ): void {
    if (!this.bgmBus) return;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'square';
    oscA.frequency.setValueAtTime(freq * 0.985, startTime);
    oscA.frequency.exponentialRampToValueAtTime(freq, startTime + 0.018);
    oscB.frequency.setValueAtTime(freq * 1.005, startTime);

    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(2.2, startTime);
    lpf.frequency.setValueAtTime(intense ? 4800 : 3800, startTime);
    lpf.frequency.exponentialRampToValueAtTime(intense ? 2100 : 1550, startTime + duration);

    const mixB = ctx.createGain();
    mixB.gain.setValueAtTime(0.42, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscA.connect(lpf);
    oscB.connect(mixB);
    mixB.connect(lpf);
    lpf.connect(gain);

    gain.connect(this.bgmBus);
    if (this.bgmDelay) gain.connect(this.bgmDelay);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(startTime + duration + 0.02);
    oscB.stop(startTime + duration + 0.02);
  }

  private bgmWahLead(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const bpf = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.linearRampToValueAtTime(freq * 0.96, startTime + duration);

    bpf.type = 'bandpass';
    bpf.Q.setValueAtTime(2.6, startTime);
    bpf.frequency.setValueAtTime(1750, startTime);
    bpf.frequency.exponentialRampToValueAtTime(520, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(bpf);
    bpf.connect(gain);
    gain.connect(this.bgmBus);
    if (this.bgmDelay) gain.connect(this.bgmDelay);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private bgmMechKeyTick(ctx: AudioContext, startTime: number, freq: number, peakGain: number): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, startTime + 0.016);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.022);

    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startTime);
    osc.stop(startTime + 0.032);
  }

  private bgmRimClick(ctx: AudioContext, startTime: number, peakGain: number, freq: number): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startTime + 0.022);

    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032);

    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startTime);
    osc.stop(startTime + 0.045);
  }

  private bgmElectroKick(ctx: AudioContext, startTime: number, peakGain: number, startHz: number, endHz: number): void {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, startTime);
    osc.frequency.exponentialRampToValueAtTime(endHz, startTime + 0.085);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.115);

    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startTime);
    osc.stop(startTime + 0.135);
  }

  private bgmCyberSnare(ctx: AudioContext, startTime: number, peakGain: number, cutoffHz: number): void {
    if (!this.bgmBus || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(cutoffHz, startTime);
    bpf.Q.setValueAtTime(1.1, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.095);

    src.connect(bpf);
    bpf.connect(gain);
    gain.connect(this.bgmBus);
    src.start(startTime);
    src.stop(startTime + 0.11);
  }

  private bgmHat(ctx: AudioContext, startTime: number, peakGain: number, open: boolean): void {
    if (!this.bgmBus || !this.noiseBuffer) return;
    const dur = open ? 0.075 : 0.025;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(7200, startTime);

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
      case 'slash_whoosh':
        this.noiseBurst(ctx, now, 0.11, 2400, 0.16);
        this.tone(ctx, now, 'sine', 680, 260, 0.085, 0.09);
        break;
      case 'shred':
        // Crisp razor snap + clean paper rip transient
        this.noiseBurst(ctx, now, 0.08, 3400, 0.25);
        this.tone(ctx, now, 'triangle', 980, 390, 0.055, 0.16);
        this.tone(ctx, now + 0.015, 'sine', 1650, 720, 0.045, 0.09);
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
      case 'countdown_tick':
        this.tone(ctx, now, 'triangle', 740, 620, 0.1, 0.16);
        this.tone(ctx, now, 'sine', 1480, 1240, 0.06, 0.07);
        break;
      case 'countdown_go':
        this.tone(ctx, now, 'triangle', 587.33, 880, 0.14, 0.2);
        this.tone(ctx, now + 0.06, 'sine', 880, 1174.66, 0.22, 0.18);
        break;
      case 'garbled_shred':
        // Glitch digital zap + crisp shred snap for clearing interference tiles
        this.noiseBurst(ctx, now, 0.09, 4600, 0.22);
        this.tone(ctx, now, 'square', 1120, 320, 0.065, 0.14);
        this.tone(ctx, now + 0.03, 'sawtooth', 760, 1420, 0.055, 0.1);
        break;
      case 'weakness_reveal':
        // Bright 3-note neon discovery chime when hidden Boss weakness is uncovered
        this.tone(ctx, now, 'triangle', 587.33, 620, 0.09, 0.17);
        this.tone(ctx, now + 0.065, 'triangle', 880, 910, 0.1, 0.18);
        this.tone(ctx, now + 0.13, 'sine', 1174.66, 1318.5, 0.2, 0.2);
        break;
      case 'slot_locked':
        // Crisp metallic padlock clank when tapping a locked slot or invalid garbled tile
        this.tone(ctx, now, 'triangle', 260, 130, 0.08, 0.2);
        this.tone(ctx, now + 0.012, 'square', 890, 540, 0.045, 0.08);
        break;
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

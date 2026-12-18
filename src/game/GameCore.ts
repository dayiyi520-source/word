import { BgmTrack, SoundName } from '../engine/AudioSynth';
import {
  BOSS_ARCHETYPES,
  BOSS_DISPATCH_QUOTES,
  BOSS_FLUSTERED_QUOTES,
  BOSS_HIT_QUOTES,
  BOSS_MIRROR_REVERSAL_QUOTES,
  BOSS_PRESSING_QUOTES,
  BOSS_SELF_ABASEMENT_QUOTES,
  BOSS_WAVES,
  HOTWORD_CODEX_SPECS,
  MENTION_ALL_SENTENCES,
  RECALL_BOMB_SENTENCES,
  RUN_PERK_POOL,
  TUTORIAL_SENTENCE,
  TUTORIAL_WAVE2_SENTENCE,
  WEAKNESS_BLUFF_QUOTES,
  WEAKNESS_TELL_QUOTES,
  SPEAKER_SIDE_TILES,
  WORKPLACE_LONG_SENTENCES,
  checkShieldWeakness,
  classifyCharPos,
  classifySpeakerSide,
  classifyTokenFunc,
  evaluateCompoundResonance,
  evaluateSentenceCombo,
  evaluateSpearheadPersona,
  getWeaknessApproachShort,
  mapComboToWeaknessKind,
  mergeCompoundTokens,
} from './LexiconData';
import {
  BannerSpecialKind,
  BannerToken,
  BossArchiveEntry,
  BossMood,
  BossVisualId,
  BossWaveSpec,
  DynamicComboMatch,
  FiredQuoteRecord,
  FloatingCallout,
  FlyingTileAnim,
  GameState,
  HotwordCollectionEntry,
  LayoutMetrics,
  LongSentenceSpec,
  MatchOutcome,
  Particle,
  Projectile,
  QuoteWallTab,
  Rect,
  RewardedAdPlacement,
  RewardedAdResult,
  RivalReportRecord,
  RunPerkId,
  RunPerkSpec,
  SentenceBanner,
  SentenceLengthTier,
  SettlementSummary,
  ShieldWeaknessKind,
  SlashFlash,
  SlashTrailPoint,
  SlotTile,
  SplitScrap,
  SyntaxRuleMode,
  TopicId,
  VectorIconKind,
  WordPosTag,
} from './types';

export interface PlatformBridge {
  saveData: (key: string, value: unknown) => void;
  loadData: <T>(key: string, fallback: T) => T;
  playSound: (name: SoundName) => void;
  setBgm: (track: BgmTrack, muffled?: boolean) => void;
  playShieldBreakBgmFill: () => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  vibrate: (level?: 'light' | 'medium' | 'heavy') => void;
  exportSnapshot: (crop?: Rect) => string | null;
  exportSnapshotAsync?: (crop?: Rect) => Promise<string | null>;
  downloadSnapshot: (dataUrl: string, filename?: string) => boolean;
  setupShareConfig?: (title: string, imageUrl?: string) => void;
  copyText?: (text: string) => Promise<boolean>;
  readClipboardText?: () => Promise<string | null>;
  getSafeAreaInsets?: () => {
    top: number;
    bottom: number;
    left: number;
    right: number;
    capsuleTop?: number;
    capsuleBottom?: number;
    capsuleLeft?: number;
  };
  showRewardedAd?: (placement: RewardedAdPlacement) => Promise<RewardedAdResult>;
}

export interface UIButton {
  id: string;
  rect: Rect;
  action: () => void;
}

interface StoredMeta {
  bestScore: number;
  muted: boolean;
  tutorialDone?: boolean;
  easyTutorialDone?: boolean;
  easyCleared?: boolean;
  easyBestStars?: number;
  normalCleared?: boolean;
  normalBestStars?: number;
  hardCleared?: boolean;
  hardBestStars?: number;
  firstInvertedAhaDone?: boolean;
  quoteWall?: FiredQuoteRecord[];
  rivalReports?: RivalReportRecord[];
  dailyBestDate?: string;
  dailyBestScore?: number;
  dailyCleared?: boolean;
  dailyStreak?: number;
  lastDailyClearedDate?: string;
  bossArchive?: Partial<Record<BossVisualId, BossArchiveEntry>>;
  hotwordCodex?: Record<string, HotwordCollectionEntry>;
  totalMatches?: number;
  totalShieldsBroken?: number;
  perkPickCounts?: Partial<Record<RunPerkId, number>>;
}

interface PointerSession {
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  maxDist: number;
  mode: 'undecided' | 'slice';
  startedOnUiOrSlot: boolean;
  slicedTokenIds: Set<number>;
}

const SAVE_KEY = 'literal_meaning_slice_v3';
const MATCH_DURATION_SEC = 60;
const SLOT_COUNT = 5;
const MAX_ACTIVE_BANNERS = 4;
const SLICE_THRESHOLD_PX = 8;
const PRONOUN_CHARS = new Set(['你', '我', '他', '她', '大', '家', '谁', '们']);
const MAX_PARTICLES = 120;
const MAX_SCRAPS = 28;
const MAX_CALLOUTS = 8;
const MAX_SLASH_FLASHES = 16;
const MAX_SLASH_TRAIL = 22;

export const DEMO_SYSTEM_QUOTES: FiredQuoteRecord[] = [
  {
    id: 'demo_1',
    text: '你发大红包！',
    sourceSentence: '大家辛苦顶一下，年底发大红包！',
    comboTitle: '主谓宾·正装句',
    damage: 138,
    grade: 'SSS',
    hitWeakness: true,
    pinned: false,
    bossVisualId: 'director_pie',
    bossName: '画饼总监',
    topicTitle: '画饼大会',
    difficultyLabel: '标准',
    createdAt: Date.now() - 3600000,
    isDemo: true,
  },
  {
    id: 'demo_2',
    text: '不搞定！',
    sourceSentence: '这个需求不难吧，今晚搞定发我！',
    comboTitle: '短打突刺',
    damage: 102,
    grade: 'S',
    hitWeakness: true,
    pinned: false,
    bossVisualId: 'supervisor_cui',
    bossName: '催命主管',
    topicTitle: '夺命连环催',
    difficultyLabel: '标准',
    createdAt: Date.now() - 7200000,
    isDemo: true,
  },
  {
    id: 'demo_3',
    text: '谁没防住？！',
    sourceSentence: '当初我早就提醒过，怎么还是没防住？',
    comboTitle: '反诘倒装',
    damage: 74,
    grade: 'A',
    hitWeakness: false,
    pinned: false,
    bossVisualId: 'vp_blame',
    bossName: '甩锅副总',
    topicTitle: '甩锅现场',
    difficultyLabel: '标准',
    createdAt: Date.now() - 10800000,
    isDemo: true,
  },
];

function pointInRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: Rect,
  pad = 6
): boolean {
  const minX = r.x - pad;
  const maxX = r.x + r.w + pad;
  const minY = r.y - pad;
  const maxY = r.y + r.h + pad;
  const steps = Math.max(2, Math.ceil(dist(x1, y1, x2, y2) / 8));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
      return true;
    }
  }
  return false;
}

function hashSeedStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameCore {
  public bridge: PlatformBridge;
  public layout: LayoutMetrics;

  public state: GameState = 'INIT';
  public totalTime = 0;

  // Top Zone: Player Endurance & Boss Shield
  public endurance = 100;
  public maxEndurance = 100;
  public enduranceTrail = 100;
  public enduranceHitFlash = 0;

  public bossWaveIndex = 0;
  public targetBossCount = 3;
  public bossVisualId: BossVisualId = BOSS_WAVES[0].visualId;
  public bossName = BOSS_WAVES[0].bossName;
  public bossStatusHint = BOSS_WAVES[0].statusHint;
  public bossWeaknessKind: ShieldWeaknessKind = BOSS_WAVES[0].weaknessKind;
  public bossWeaknessTag = BOSS_WAVES[0].weaknessTag;
  public bossQuotePool: string[] = BOSS_DISPATCH_QUOTES;
  public bossQuote = BOSS_DISPATCH_QUOTES[0];
  public bossShield = BOSS_WAVES[0].maxShield;
  public bossMaxShield = BOSS_WAVES[0].maxShield;
  public bossShieldTrail = BOSS_WAVES[0].maxShield;
  public bossHitTimer = 0;
  public bossKnockback = 0;
  public deskShakeTimer = 0;
  public cyberGlitchTimer = 0;
  public bossMood: BossMood = 'angry';

  public matchDurationSec = MATCH_DURATION_SEC;
  public timeLeft = MATCH_DURATION_SEC;
  public elapsedSec = 0;
  public difficultyTier = 1;
  public shieldsBroken = 0;
  public totalCounters = 0;
  public score = 0;
  public comboCount = 0;
  public maxCombo = 0;
  public reviveUsed = false;
  public bossGrudge = 0;
  public grudgeCount = 0;
  public formedWeaknessHitCount = 0;
  private easyAccelAnnounced = false;
  private normalAccelAnnounced = false;
  public trackScrollOffset = 0;
  public speedGaugePulse = 0;
  private lastAnnouncedSpeedStep = 10;
  public bossFlusteredTimer = 0;
  public bossStutterTimer = 0;
  public consecutiveWeaknessHits = 0;
  public hardAssistUsed = false;
  public hardSlotLockImmune = false;
  public settlementDoubleUsed = false;
  public adSession: {
    placement: RewardedAdPlacement;
    title: string;
    subtitle: string;
    rewardLabel: string;
    timer: number;
    duration: number;
    returnState: GameState;
    phase: 'prompt' | 'playing';
  } | null = null;
  private adAwaitingExternal = false;
  private matchBossQueue: BossWaveSpec[] = [...BOSS_WAVES];

  // Rebel Energy & 3s Overdrive ("摸鱼爆发态")
  public rebelEnergy = 0;
  public overdriveTimer = 0;
  public overdriveCount = 0;

  // 1.5s Shield break celebration, 3-2-1 pre-match countdown, Easy tutorial & Victory Boss Blowout
  public countdownTimer = 0;
  private lastCountdownDigit = 0;
  public prePauseState: 'COUNTDOWN' | 'PLAYING' = 'PLAYING';
  public isTutorialMatch = false;
  public tutorialStep: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0;
  public shieldBreakTimer = 0;
  private shieldBreakSparkAccum = 0;
  public blowoutTimer = 0;
  private blowoutPhaseTriggered = 0;
  public ahaSession: {
    timer: number;
    duration: number;
    sourceSentence: string;
    counterSentence: string;
    counterTokens: { text: string; posTag: WordPosTag; isKeyword: boolean }[];
    bossName: string;
    bossVisualId: BossVisualId;
    phaseTriggered: number;
    pendingProjectile: Projectile;
  } | null = null;
  public fridayClockAdvanceSec = 0;
  public fridayFloodAnnounced = false;
  public offWorkCelebrationTimer = 0;

  // Middle Zone: Falling Long-Sentence Banners
  public banners: SentenceBanner[] = [];
  private spawnTimer = 0.8;
  private nextEntityId = 1;
  private sentenceDeckIndex = 0;
  private shuffledDeck: LongSentenceSpec[] = [];
  private bannersSinceGold = 0;
  private firedQuotesLog: FiredQuoteRecord[] = [];

  // Bottom Zone: Counter-Sentence Tray & live Dynamic Word-Order Combo
  public sentenceSlots: (SlotTile | null)[] = [null, null, null, null, null];
  public activeSlotCount = 5;
  public lockedSlotIndex = -1;
  public lockedSlotShakeTimer = 0;
  public bossWeaknessRevealed = true;
  public weaknessRevealTimer = 0;
  public probedMissWeaknesses: ShieldWeaknessKind[] = [];
  public syntaxRuleMode: SyntaxRuleMode = 'normal_three';
  public activeResonanceLabels: string[] = [];
  public activeComboMatch: DynamicComboMatch | null = null;
  private dailyDeckGen = 0;

  // Effects, Trails & Feedback
  public slashTrail: SlashTrailPoint[] = [];
  public slashFlashes: SlashFlash[] = [];
  public splitScraps: SplitScrap[] = [];
  public flyingTiles: FlyingTileAnim[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public callouts: FloatingCallout[] = [];
  public cameraShake = 0;
  public hitStopTimer = 0;
  public hitStopType: 'weakness' | 'big_poster' | 'combo' | 'none' = 'none';
  public hitStopPos: { x: number; y: number } | null = null;
  public hitStopQuote = '';
  public hitStopBossLine = '';
  public hitStopSourceLine = '';
  private lastShredSoundTime = -1;

  // Lightweight non-blocking toast
  public toastText = '';
  public toastIcon: VectorIconKind | null = null;
  public toastTimer = 0;
  public toastColor = '#FDE047';

  // Pointer Session (disambiguating >10px slice vs <=10px tap)
  private pointer: PointerSession | null = null;

  // UI buttons registered each render frame
  public uiButtons: UIButton[] = [];
  public hoveredButtonId: string | null = null;
  public pressedButtonId: string | null = null;
  public buttonRipple: { x: number; y: number; timer: number; duration: number } | null = null;

  // Settlement & Meta
  public settlement: SettlementSummary | null = null;
  public meta: StoredMeta = { bestScore: 0, muted: false };
  private currentBgm: BgmTrack = 'silent';
  private currentBgmMuffled = false;

  // Home / Lobby configuration options + Daily Fixed Topic default
  public difficulty: 'easy' | 'normal' | 'hell' = 'normal';
  public lobbyMode: 'topic' | 'practice' = 'topic';
  public topicMode: 'random' | 'daily' = 'daily';
  public dailyDateKey = '';
  public dailyTopicIndex = 0;
  public currentTopicIndex = 0;
  public lobbyQuoteIndex = 0;
  public lobbyQuoteTimer = 0;
  public lobbyQuotePop = 0;
  public workplaceTopics: {
    id: TopicId;
    title: string;
    subtitle: string;
    bossVisualId: BossVisualId;
    minDifficulty: 'easy' | 'normal' | 'hell';
    dropMult: number;
    goldRule?: boolean;
    stopOnCounter?: boolean;
    slicePronounBonus?: boolean;
    retortBoost?: boolean;
    fridayRush?: boolean;
    maxEnduranceCap?: number;
    shieldDmgMult?: number;
    weaknessBoost?: number;
    extraEnergyOnCounter?: number;
    isSeasonal?: boolean;
    seasonalTag?: string;
  }[] = [
    {
      id: 'pie',
      title: '画饼大会',
      subtitle: '金词暴涨 · 摘金词破盾先锋 · 困难谨防虚假大饼',
      bossVisualId: 'director_pie',
      minDifficulty: 'easy',
      goldRule: true,
      dropMult: 1.0,
    },
    {
      id: 'rush',
      title: '夺命连环催',
      subtitle: '催命密集 · 命中全场停顿换喘息 · 困难连击享1.2s深冻',
      bossVisualId: 'supervisor_cui',
      minDifficulty: 'easy',
      stopOnCounter: true,
      dropMult: 1.08,
    },
    {
      id: 'blame',
      title: '甩锅现场',
      subtitle: '拆穿代词+50分 · 反问更猛 · 困难代词切下必占槽',
      bossVisualId: 'vp_blame',
      minDifficulty: 'easy',
      slicePronounBonus: true,
      retortBoost: true,
      dropMult: 1.0,
    },
    {
      id: 'friday',
      title: '周五五点半',
      subtitle: '下班冲刺 · 时钟跳快破盾 · 困难末段标点大爆发',
      bossVisualId: 'ceo_friday',
      minDifficulty: 'easy',
      fridayRush: true,
      dropMult: 1.0,
    },
    {
      id: 'layoff',
      title: '裁员谈话',
      subtitle: '特别话题 · 忍耐上限75% · 高爆发破盾×1.32',
      bossVisualId: 'hr_layoff',
      minDifficulty: 'normal',
      maxEnduranceCap: 75,
      shieldDmgMult: 1.32,
      dropMult: 1.04,
    },
  ];

  constructor(bridge: PlatformBridge, width: number, height: number) {
    this.bridge = bridge;
    const saved = this.bridge.loadData<Partial<StoredMeta>>(SAVE_KEY, {});
    this.meta = {
      bestScore: typeof saved.bestScore === 'number' ? saved.bestScore : 0,
      muted: Boolean(saved.muted),
      tutorialDone: Boolean(saved.tutorialDone),
      easyTutorialDone: Boolean(saved.easyTutorialDone),
      easyCleared: Boolean(saved.easyCleared),
      easyBestStars: typeof saved.easyBestStars === 'number' ? Math.max(0, Math.min(3, Math.floor(saved.easyBestStars))) : (saved.easyCleared ? 1 : 0),
      normalCleared: Boolean(saved.normalCleared),
      normalBestStars: typeof saved.normalBestStars === 'number' ? Math.max(0, Math.min(3, Math.floor(saved.normalBestStars))) : (saved.normalCleared ? 1 : 0),
      hardCleared: Boolean(saved.hardCleared),
      hardBestStars: typeof saved.hardBestStars === 'number' ? Math.max(0, Math.min(3, Math.floor(saved.hardBestStars))) : (saved.hardCleared ? 1 : 0),
      firstInvertedAhaDone: Boolean(saved.firstInvertedAhaDone),
      quoteWall: Array.isArray(saved.quoteWall)
        ? saved.quoteWall.map((q, idx) => ({
            ...q,
            id: q.id ?? `legacy_${idx}_${q.text}`,
            createdAt: q.createdAt ?? 0,
          }))
        : [],
      rivalReports: Array.isArray(saved.rivalReports) ? saved.rivalReports.slice(0, 10) : [],
      dailyBestDate: typeof saved.dailyBestDate === 'string' ? saved.dailyBestDate : '',
      dailyBestScore: typeof saved.dailyBestScore === 'number' ? saved.dailyBestScore : 0,
      dailyCleared: Boolean(saved.dailyCleared),
      dailyStreak: typeof saved.dailyStreak === 'number' ? saved.dailyStreak : 0,
      lastDailyClearedDate: typeof saved.lastDailyClearedDate === 'string' ? saved.lastDailyClearedDate : '',
      bossArchive: saved.bossArchive && typeof saved.bossArchive === 'object' ? { ...saved.bossArchive } : {},
      hotwordCodex: saved.hotwordCodex && typeof saved.hotwordCodex === 'object' ? { ...saved.hotwordCodex } : {},
      totalMatches: typeof saved.totalMatches === 'number' ? saved.totalMatches : 0,
      totalShieldsBroken: typeof saved.totalShieldsBroken === 'number' ? saved.totalShieldsBroken : 0,
      perkPickCounts: saved.perkPickCounts && typeof saved.perkPickCounts === 'object' ? { ...saved.perkPickCounts } : {},
    };
    this.bridge.setMuted(this.meta.muted);
    this.initDailyTopicHook();
    this.topicMode = 'daily';
    this.currentTopicIndex = this.dailyTopicIndex;
    this.lobbyQuoteIndex = Math.floor(Math.random() * 4);
    this.layout = this.computeLayout(width, height);
  }

  public showQuoteWallModal = false;
  public showComparisonShareModal = false;
  public quoteWallSort: QuoteWallTab = 'damage';
  public quoteWallPage = 0;
  public selectedPosterQuote: FiredQuoteRecord | null = null;
  private quoteWallReopenGuardTimer = 0;

  // Phase 3: In-match sticky-note perk micro-build (3-choice draft between Boss waves)
  public activeRunPerks: RunPerkSpec[] = [];
  public perkDraftChoices: RunPerkSpec[] = [];
  public perkDraftAnim = 0;

  // Phase 4: Per-match newly lit Boss & Hotword Almanac unlocks
  private runNewBossUnlocks: string[] = [];
  private runNewHotwordUnlocks: string[] = [];

  public hasRunPerk(id: RunPerkId): boolean {
    return this.activeRunPerks.some((p) => p.id === id);
  }

  private openPerkDraft(): void {
    const owned = new Set(this.activeRunPerks.map((p) => p.id));
    const remaining = RUN_PERK_POOL.filter((p) => !owned.has(p.id));
    if (remaining.length === 0) {
      this.advanceBossWave();
      this.state = 'PLAYING';
      return;
    }

    const picked: RunPerkSpec[] = [];
    const pool = [...remaining];
    // Smart empathy: if player's endurance is under 65%, guarantee 1 survival/heal option if available
    if (this.endurance / Math.max(1, this.maxEndurance) < 0.65) {
      const survivalCandidates = pool.filter((p) => p.id === 'thick_skin' || p.id === 'taichi_zen');
      if (survivalCandidates.length > 0) {
        const chosen = survivalCandidates[Math.floor(Math.random() * survivalCandidates.length)];
        picked.push(chosen);
        const idx = pool.findIndex((p) => p.id === chosen.id);
        if (idx >= 0) pool.splice(idx, 1);
      }
    }
    // Fisher-Yates shuffle remaining candidates
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    while (picked.length < 3 && pool.length > 0) {
      picked.push(pool.shift()!);
    }

    this.perkDraftChoices = picked;
    this.perkDraftAnim = 0;
    this.pointer = null;
    this.state = 'PERK_DRAFT';
    this.bridge.playSound('unlock');
    this.syncBgm();
  }

  public selectRunPerk(perkId: RunPerkId): void {
    if (this.state !== 'PERK_DRAFT') return;
    const chosen = this.perkDraftChoices.find((p) => p.id === perkId);
    if (!chosen) return;

    this.activeRunPerks.push(chosen);
    if (!this.meta.perkPickCounts) this.meta.perkPickCounts = {};
    this.meta.perkPickCounts[chosen.id] = (this.meta.perkPickCounts[chosen.id] ?? 0) + 1;
    this.perkDraftChoices = [];
    this.bridge.playSound('unlock');
    this.bridge.vibrate('light');

    // Immediate on-pick effects
    if (chosen.id === 'thick_skin') {
      const prev = this.endurance;
      this.endurance = Math.min(this.maxEndurance, this.endurance + 20);
      const gained = Math.max(0, this.endurance - prev);
      this.bridge.playSound('heal');
      if (gained > 0) {
        this.spawnCallout(
          this.layout.enduranceRect.x + this.layout.enduranceRect.w * 0.5,
          this.layout.enduranceRect.y - 14 * this.layout.scale,
          `+${gained} 忍耐度`,
          '职场厚脸皮生效！',
          '#10B981',
          false,
          'shield'
        );
      }
    } else if (chosen.id === 'fast_gild') {
      for (const b of this.banners) {
        b.gildThreshold = 2;
      }
    }

    this.advanceBossWave();
    this.state = 'PLAYING';
    this.syncBgm();
    this.showToast(`已贴手账词条【${chosen.title}】· ${chosen.shortTag}`, chosen.accentColor, 2.4, 'sparkle');
  }

  public getBossArchiveProgress(): { unlocked: number; total: number } {
    const archive = this.meta.bossArchive ?? {};
    let unlocked = 0;
    for (const w of BOSS_WAVES) {
      if ((archive[w.visualId]?.breaks ?? 0) > 0) unlocked += 1;
    }
    return { unlocked, total: BOSS_WAVES.length };
  }

  public getHotwordCodexProgress(): { unlocked: number; total: number } {
    const codex = this.meta.hotwordCodex ?? {};
    let unlocked = 0;
    for (const spec of HOTWORD_CODEX_SPECS) {
      if ((codex[spec.word]?.count ?? 0) > 0) unlocked += 1;
    }
    return { unlocked, total: HOTWORD_CODEX_SPECS.length };
  }

  public getFavoritePerkTitle(): string | null {
    const counts = this.meta.perkPickCounts;
    if (!counts) return null;
    let bestId: RunPerkId | null = null;
    let bestCount = 0;
    for (const p of RUN_PERK_POOL) {
      const c = counts[p.id] ?? 0;
      if (c > bestCount) {
        bestCount = c;
        bestId = p.id;
      }
    }
    if (!bestId) return null;
    return RUN_PERK_POOL.find((p) => p.id === bestId)?.title ?? null;
  }

  public executeNextTierChallenge(): void {
    const challenge = this.settlement?.nextTierChallenge;
    if (!challenge) {
      this.startNewMatch();
      return;
    }
    this.bridge.playSound('unlock');
    if (challenge.actionKind === 'next_diff' && challenge.targetDiff) {
      this.lobbyMode = 'topic';
      this.topicMode = 'daily';
      this.currentTopicIndex = this.dailyTopicIndex;
      this.difficulty = challenge.targetDiff;
      this.activeSlotCount = this.getActiveSlotCount();
      this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);
      this.startNewMatch();
      return;
    }
    if (challenge.actionKind === 'switch_topic') {
      this.lobbyMode = 'topic';
      this.topicMode = 'random';
      const total = this.workplaceTopics.length;
      for (let step = 1; step <= total; step++) {
        const cand = (this.currentTopicIndex + step) % total;
        if (this.isTopicAllowedForDifficulty(cand, this.difficulty)) {
          this.currentTopicIndex = cand;
          break;
        }
      }
      this.startNewMatch();
      return;
    }
    this.startNewMatch();
  }

  public closeQuoteWall(): void {
    if (!this.showQuoteWallModal && !this.selectedPosterQuote) return;
    this.showQuoteWallModal = false;
    this.selectedPosterQuote = null;
    this.quoteWallReopenGuardTimer = 0.28;
    this.bridge.playSound('tap');
  }

  public toggleQuoteWall(initialTab?: QuoteWallTab): void {
    if (this.showQuoteWallModal && (!initialTab || this.quoteWallSort === initialTab)) {
      this.closeQuoteWall();
      return;
    }
    if (!this.showQuoteWallModal && this.quoteWallReopenGuardTimer > 0) {
      return;
    }
    this.showQuoteWallModal = true;
    if (initialTab) {
      this.quoteWallSort = initialTab;
    }
    this.quoteWallPage = 0;
    this.bridge.playSound('tap');
  }

  public setQuoteWallSort(mode: QuoteWallTab): void {
    if (this.quoteWallSort === mode) return;
    this.quoteWallSort = mode;
    this.quoteWallPage = 0;
    this.bridge.playSound('tap');
  }

  public getQuoteWallTotalPages(): number {
    if (this.quoteWallSort === 'bosses') {
      return Math.max(1, Math.ceil(BOSS_WAVES.length / 3));
    }
    if (this.quoteWallSort === 'hotwords') {
      return Math.max(1, Math.ceil(HOTWORD_CODEX_SPECS.length / 8));
    }
    if (this.quoteWallSort === 'rivals') {
      return Math.max(1, Math.ceil((this.meta.rivalReports?.length ?? 0) / 3));
    }
    const total = Math.max(this.meta.quoteWall?.length ?? 0, DEMO_SYSTEM_QUOTES.length);
    return Math.max(1, Math.ceil(total / 4));
  }

  public setQuoteWallPage(delta: number, _pageSize?: number): void {
    const maxPage = Math.max(0, this.getQuoteWallTotalPages() - 1);
    const next = Math.max(0, Math.min(maxPage, this.quoteWallPage + delta));
    if (next !== this.quoteWallPage) {
      this.quoteWallPage = next;
      this.bridge.playSound('tap');
    }
  }

  public getSortedQuoteWall(): FiredQuoteRecord[] {
    const wall = this.meta.quoteWall ?? [];
    const list = wall.length > 0 ? [...wall] : [...DEMO_SYSTEM_QUOTES];
    list.sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return b.damage - a.damage;
    });
    return list;
  }

  public toggleQuotePin(target: FiredQuoteRecord): void {
    if (target.isDemo) {
      this.bridge.playSound('tap');
      this.showToast('去局内反杀老板，收藏属于你自己的工位金句！', '#38BDF8', 2.0, 'sparkle');
      return;
    }
    const wall = this.meta.quoteWall ?? [];
    const found = wall.find((q) => (target.id ? q.id === target.id : q === target));
    if (!found) return;
    found.pinned = !found.pinned;
    this.saveMeta();
    this.bridge.playSound(found.pinned ? 'unlock' : 'tap');
    this.showToast(
      found.pinned ? '已置顶收藏到语录墙顶部！' : '已取消置顶收藏',
      found.pinned ? '#FDE047' : '#94A3B8',
      1.6,
      found.pinned ? 'sparkle' : null
    );
  }

  public openQuotePoster(target: FiredQuoteRecord): void {
    this.selectedPosterQuote = target;
    this.bridge.playSound('tap');
    const bossTag = target.bossName ?? '老板';
    this.bridge.setupShareConfig?.(`工位反杀实录：今天我用『${target.text}』把${bossTag}当场噎住！`);
  }

  public closeQuotePoster(): void {
    this.selectedPosterQuote = null;
    this.bridge.playSound('tap');
  }

  public openComparisonShare(): void {
    if (!this.settlement) return;
    this.selectedPosterQuote = null;
    this.showComparisonShareModal = true;
    this.bridge.playSound('tap');
    const bestQ = this.settlement.bestQuote;
    if (bestQ) {
      const bossTag = bestQ.bossName ?? this.settlement.bossName ?? '老板';
      this.bridge.setupShareConfig?.(
        `《就是字面意思》原话vs反杀对照：${bossTag}说「${bestQ.sourceSentence}」，我直接甩回『${bestQ.text}』！`
      );
    } else {
      this.bridge.setupShareConfig?.(
        `《就是字面意思》${this.settlement.topicTitle}战报：${this.settlement.score}分[${this.settlement.damageGrade}]，来挑战！`
      );
    }
  }

  public closeComparisonShare(): void {
    this.showComparisonShareModal = false;
    this.bridge.playSound('tap');
  }

  public getLobbyBossDisplay(): { visualId: BossVisualId; bossName: string; quote: string } {
    if (this.lobbyMode === 'practice') {
      const archetype = BOSS_ARCHETYPES.supervisor_cui;
      const quotes = archetype.quotes;
      const quote = quotes[this.lobbyQuoteIndex % quotes.length] ?? BOSS_DISPATCH_QUOTES[0];
      return {
        visualId: archetype.visualId,
        bossName: archetype.bossName,
        quote,
      };
    }
    const topic = this.workplaceTopics[this.currentTopicIndex] ?? this.workplaceTopics[0];
    const archetype = BOSS_ARCHETYPES[topic.bossVisualId] ?? BOSS_ARCHETYPES.supervisor_cui;
    const quotes = archetype.quotes;
    const quote = quotes[this.lobbyQuoteIndex % quotes.length] ?? BOSS_DISPATCH_QUOTES[0];
    return {
      visualId: archetype.visualId,
      bossName: archetype.bossName,
      quote,
    };
  }

  private rotateLobbyQuote(): void {
    const quotesLen = 4;
    const nextOffset = 1 + Math.floor(Math.random() * (quotesLen - 1));
    this.lobbyQuoteIndex = (this.lobbyQuoteIndex + nextOffset) % quotesLen;
    this.lobbyQuoteTimer = 0;
    this.lobbyQuotePop = 1.0;
  }

  private getPreviousDateKey(dateKey: string): string {
    const parts = dateKey.split('-').map((n) => Number(n));
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
    const dt = new Date(parts[0], parts[1] - 1, parts[2] - 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  public getActiveDailyStreak(): number {
    const last = this.meta.lastDailyClearedDate ?? '';
    if (!last) return 0;
    const prev = this.getPreviousDateKey(this.dailyDateKey);
    if (last === this.dailyDateKey || last === prev) {
      return Math.max(0, this.meta.dailyStreak ?? 0);
    }
    return 0;
  }

  public getStreakHonorBadge(): { title: string; desc: string; color: string } {
    const streak = this.getActiveDailyStreak();
    if (streak >= 14) return { title: '反骨永动机', desc: '连续14天准时反杀', color: '#F43F5E' };
    if (streak >= 7) return { title: '抗压大宗师', desc: '连续7天击破派活', color: '#FACC15' };
    if (streak >= 3) return { title: '反卷急先锋', desc: '连续3天打卡同题', color: '#38BDF8' };
    if (streak >= 1) return { title: '初露反骨', desc: '今日已完成同题挑战', color: '#34D399' };
    return { title: '今日待挑战', desc: '完成今日同题开启连胜', color: '#94A3B8' };
  }

  public isDifficultyCleared(diff: 'easy' | 'normal' | 'hell'): boolean {
    if (diff === 'easy') return Boolean(this.meta.easyCleared);
    if (diff === 'normal') return Boolean(this.meta.normalCleared);
    return Boolean(this.meta.hardCleared);
  }

  public getCareerRankTitle(): { title: string; color: string } {
    if (this.meta.hardCleared || this.meta.bestScore >= 12000) {
      return { title: '断章大宗师', color: '#F43F5E' };
    }
    if (this.meta.normalCleared || this.meta.bestScore >= 6000) {
      return { title: '职场剪刀手', color: '#FACC15' };
    }
    if (this.meta.easyCleared || this.meta.bestScore >= 2500) {
      return { title: '反卷急先锋', color: '#38BDF8' };
    }
    if (this.meta.bestScore >= 800) {
      return { title: '工位小刺头', color: '#34D399' };
    }
    return { title: '入职实习生', color: '#94A3B8' };
  }

  public copyBattleReportCode(): void {
    const code = this.settlement?.battleReportCode;
    if (!code) return;
    if (!this.bridge.copyText) {
      this.bridge.playSound('tap');
      this.showToast('当前环境暂不支持自动复制', '#F59E0B', 2.0);
      return;
    }
    void this.bridge.copyText(code).then((ok) => {
      if (ok) {
        this.bridge.playSound('unlock');
        this.showToast('战绩口令已复制！快发给同事对暗号', '#10B981', 2.6, 'sparkle');
      } else {
        this.bridge.playSound('tap');
        this.showToast('复制失败，可先保存战报海报分享', '#F59E0B', 2.2);
      }
    });
  }

  public parseBattleReportCode(raw: string): RivalReportRecord | null {
    const trimmed = raw.trim();
    const match = trimmed.match(
      /【(?:就是)?字面意思\|([^】]+)】\s*([^\s(]+)\(([^)]+)\)\s*(\d+)分\[(SSS|S|A|B|C)\]·破(\d+)盾(?:·连胜(\d+)天)?(?:·最佳金句「([^」]+)」)?(?:\s*·\s*段位\[([^\]]+)\])?/
    );
    if (!match) return null;
    const [, modeLabel, topicTitle, difficultyLabel, scoreStr, grade, shieldsStr, streakStr, bestQuote, careerRankTitle] =
      match;
    const score = Number(scoreStr);
    const shieldsBroken = Number(shieldsStr);
    if (!Number.isFinite(score) || !Number.isFinite(shieldsBroken)) return null;
    return {
      id: `rival_${Date.now()}_${score}`,
      rawCode: trimmed,
      modeLabel: modeLabel.trim(),
      topicTitle: topicTitle.trim(),
      difficultyLabel: difficultyLabel.trim(),
      score,
      grade: grade as RivalReportRecord['grade'],
      shieldsBroken,
      dailyStreak: streakStr ? Number(streakStr) : undefined,
      bestQuote: bestQuote?.trim() || undefined,
      careerRankTitle: careerRankTitle?.trim() || undefined,
      importedAt: Date.now(),
    };
  }

  public getComparableSelfScore(r: RivalReportRecord): number {
    const isTodayRival =
      r.modeLabel.includes('今日同题') &&
      (this.dailyDateKey ? r.modeLabel.includes(this.dailyDateKey.slice(5)) : true);
    if (isTodayRival && (this.meta.dailyBestScore ?? 0) > 0) {
      return this.meta.dailyBestScore ?? 0;
    }
    return this.meta.bestScore;
  }

  public importRivalBattleCode(): void {
    if (!this.bridge.readClipboardText) {
      this.bridge.playSound('tap');
      this.showToast('当前环境暂不支持自动读取剪贴板', '#F59E0B', 2.2);
      return;
    }
    void this.bridge.readClipboardText().then((raw) => {
      if (!raw) {
        this.bridge.playSound('tap');
        this.showToast('未读到剪贴板口令：请先复制同事战报后再点比一比', '#F59E0B', 2.6);
        return;
      }
      const parsed = this.parseBattleReportCode(raw);
      if (!parsed) {
        this.bridge.playSound('tap');
        this.showToast('剪贴板内容不是《就是字面意思》战绩口令，请检查格式', '#F43F5E', 2.4);
        return;
      }
      const prev = this.meta.rivalReports ?? [];
      const filtered = prev.filter((item) => item.rawCode !== parsed.rawCode);
      this.meta.rivalReports = [parsed, ...filtered].slice(0, 10);
      this.saveMeta();
      this.quoteWallSort = 'rivals';
      this.quoteWallPage = 0;
      const myScore = this.getComparableSelfScore(parsed);
      const diff = myScore - parsed.score;
      this.bridge.playSound('unlock');
      this.showToast(
        diff >= 0
          ? `PK录入成功！${parsed.topicTitle} ${parsed.score}分（你领先 +${diff}分）`
          : `PK录入成功！对方 ${parsed.score}分（还差 ${Math.abs(diff)}分反超！）`,
        diff >= 0 ? '#10B981' : '#F43F5E',
        2.8,
        diff >= 0 ? 'sparkle' : 'flame'
      );
    });
  }

  public challengeRivalTopic(r: RivalReportRecord): void {
    const targetDiff: 'easy' | 'normal' | 'hell' =
      r.difficultyLabel === '轻松' || r.difficultyLabel === '新手'
        ? 'easy'
        : r.difficultyLabel === '困难' || r.difficultyLabel === '挑战'
        ? 'hell'
        : 'normal';
    if (!this.meta.tutorialDone) {
      this.meta.tutorialDone = true;
      this.meta.easyTutorialDone = true;
      this.saveMeta();
    }
    this.difficulty = targetDiff;
    const topicIdx = this.workplaceTopics.findIndex((tp) => tp.title === r.topicTitle);
    if (topicIdx >= 0 && this.isTopicAllowedForDifficulty(topicIdx, targetDiff)) {
      this.currentTopicIndex = topicIdx;
      this.topicMode =
        r.modeLabel.includes('今日同题') && topicIdx === this.dailyTopicIndex ? 'daily' : 'random';
    } else if (this.isTopicAllowedForDifficulty(this.dailyTopicIndex, targetDiff)) {
      this.currentTopicIndex = this.dailyTopicIndex;
      this.topicMode = 'daily';
    } else {
      this.currentTopicIndex = 0;
      this.topicMode = 'random';
    }
    this.showQuoteWallModal = false;
    this.showComparisonShareModal = false;
    this.selectedPosterQuote = null;
    this.startNewMatch();
  }

  private buildBossQuotePool(wave: BossWaveSpec, revealed: boolean): string[] {
    const base = wave.quotes && wave.quotes.length > 0 ? wave.quotes : BOSS_DISPATCH_QUOTES;
    if (revealed) return base;
    const tells = WEAKNESS_TELL_QUOTES[wave.weaknessKind] ?? [];
    const merged: string[] = [];
    const maxLen = Math.max(tells.length, base.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < tells.length) merged.push(tells[i]);
      if (i < base.length) merged.push(base[i]);
    }
    return merged.length > 0 ? merged : base;
  }

  private initDailyTopicHook(): void {
    const now = new Date();
    const y = now.getFullYear();
    const monthIdx = now.getMonth() + 1;
    const dayNum = now.getDate();
    const m = String(monthIdx).padStart(2, '0');
    const d = String(dayNum).padStart(2, '0');
    this.dailyDateKey = `${y}-${m}-${d}`;

    let metaChanged = false;
    // Reset daily challenge stats cleanly when calendar day rolls over
    if (this.meta.dailyBestDate !== this.dailyDateKey) {
      this.meta.dailyBestDate = this.dailyDateKey;
      this.meta.dailyBestScore = 0;
      this.meta.dailyCleared = false;
      metaChanged = true;
    }
    const prevKey = this.getPreviousDateKey(this.dailyDateKey);
    if (
      this.meta.lastDailyClearedDate &&
      this.meta.lastDailyClearedDate !== this.dailyDateKey &&
      this.meta.lastDailyClearedDate !== prevKey &&
      (this.meta.dailyStreak ?? 0) > 0
    ) {
      this.meta.dailyStreak = 0;
      metaChanged = true;
    }
    if (metaChanged) {
      this.saveMeta();
    }

    // Rotate 1 active domestic seasonal topic based on domestic calendar month & day
    let seasonalDef: {
      id: TopicId;
      title: string;
      subtitle: string;
      bossVisualId: BossVisualId;
      minDifficulty: 'easy' | 'normal' | 'hell';
      dropMult: number;
      isSeasonal: boolean;
      seasonalTag: string;
      weaknessBoost?: number;
      shieldDmgMult?: number;
      extraEnergyOnCounter?: number;
    } = {
      id: 'kpi_season',
      title: '绩效大考周',
      subtitle: '考评高压 · 弱点命中伤害再×1.35',
      bossVisualId: 'hr_layoff',
      minDifficulty: 'normal',
      weaknessBoost: 1.35,
      dropMult: 1.06,
      isSeasonal: true,
      seasonalTag: '国内限定',
    };
    if (monthIdx === 5 || monthIdx === 6) {
      seasonalDef =
        dayNum <= 15
          ? {
              id: 'graduation_job_hunt' as TopicId,
              title: '毕业季求职',
              subtitle: '校招内卷 · 反击命中额外+10反骨能量',
              bossVisualId: 'supervisor_cui' as BossVisualId,
              minDifficulty: 'normal' as const,
              extraEnergyOnCounter: 10,
              dropMult: 1.07,
              isSeasonal: true,
              seasonalTag: '国内限定',
            }
          : {
              id: 'mid_year_review' as TopicId,
              title: '年中述职季',
              subtitle: 'PPT汇报高压 · 稀有金字暴击加成×1.4',
              bossVisualId: 'director_pie' as BossVisualId,
              minDifficulty: 'normal' as const,
              weaknessBoost: 1.4,
              dropMult: 1.08,
              isSeasonal: true,
              seasonalTag: '国内限定',
            };
    } else if (monthIdx === 10 || monthIdx === 11) {
      seasonalDef = {
        id: 'eleven_eleven_rush' as TopicId,
        title: '双十一大促',
        subtitle: '零点秒杀夜 · 破盾伤害翻倍×1.5',
        bossVisualId: 'ceo_friday' as BossVisualId,
        minDifficulty: 'normal' as const,
        shieldDmgMult: 1.5,
        dropMult: 1.1,
        isSeasonal: true,
        seasonalTag: '国内限定',
      };
    } else if (monthIdx === 12 || monthIdx === 1) {
      seasonalDef = {
        id: 'annual_bonus_negotiation' as TopicId,
        title: '年终奖博弈',
        subtitle: '画饼冲刺期 · 弱点命中伤害再×1.45',
        bossVisualId: 'director_pie' as BossVisualId,
        minDifficulty: 'normal' as const,
        weaknessBoost: 1.45,
        dropMult: 1.12,
        isSeasonal: true,
        seasonalTag: '国内限定',
      };
    }

    const baseTopics = this.workplaceTopics.filter((tp) => !tp.isSeasonal);
    this.workplaceTopics = [...baseTopics, seasonalDef];

    let hash = 0;
    for (let i = 0; i < this.dailyDateKey.length; i++) {
      hash = (hash * 31 + this.dailyDateKey.charCodeAt(i)) >>> 0;
    }
    const normalEligible = this.workplaceTopics
      .map((tp, idx) => ({ tp, idx }))
      .filter(({ tp }) => tp.minDifficulty !== 'hell');
    const chosen = normalEligible[hash % Math.max(1, normalEligible.length)];
    this.dailyTopicIndex = chosen ? chosen.idx : 0;
  }

  private saveMeta(): void {
    this.bridge.saveData(SAVE_KEY, this.meta);
  }

  public onAssetsReady(): void {
    if (this.state === 'INIT') {
      this.clearMatchEntities();
      this.state = 'LOBBY';
      this.syncBgm();
    }
  }

  private clearMatchEntities(): void {
    this.banners = [];
    this.flyingTiles = [];
    this.projectiles = [];
    this.splitScraps = [];
    this.particles = [];
    this.callouts = [];
    this.slashTrail = [];
    this.slashFlashes = [];
    this.sentenceSlots = [null, null, null, null, null];
    this.activeComboMatch = null;
    this.pointer = null;
    this.cameraShake = 0;
    this.enduranceHitFlash = 0;
    this.bossHitTimer = 0;
    this.bossKnockback = 0;
    this.deskShakeTimer = 0;
    this.cyberGlitchTimer = 0;
    this.probedMissWeaknesses = [];
    this.fridayClockAdvanceSec = 0;
    this.fridayFloodAnnounced = false;
    this.offWorkCelebrationTimer = 0;
    this.showComparisonShareModal = false;
    this.selectedPosterQuote = null;
    this.settlement = null;
    this.adSession = null;
    this.adAwaitingExternal = false;
    this.ahaSession = null;
    this.bossStutterTimer = 0;
    this.hitStopQuote = '';
    this.hitStopBossLine = '';
    this.hitStopSourceLine = '';
    this.trackScrollOffset = 0;
    this.speedGaugePulse = 0;
    this.lastAnnouncedSpeedStep = 10;
    this.activeRunPerks = [];
    this.perkDraftChoices = [];
    this.perkDraftAnim = 0;
    this.runNewBossUnlocks = [];
    this.runNewHotwordUnlocks = [];
  }

  public getActiveSlotCount(): number {
    return this.isTutorialMatch || this.difficulty === 'easy' ? 3 : SLOT_COUNT;
  }

  public isTopicAllowedForDifficulty(
    topicIndex: number,
    diff: 'easy' | 'normal' | 'hell' = this.difficulty
  ): boolean {
    const topic = this.workplaceTopics[topicIndex];
    if (!topic) return false;
    if (topic.id === 'layoff') {
      // 裁员谈话：标准档通关后作为特别话题解锁（标准 / 困难均可游玩）
      return (diff === 'normal' || diff === 'hell') && Boolean(this.meta.normalCleared);
    }
    const rank: Record<'easy' | 'normal' | 'hell', number> = { easy: 0, normal: 1, hell: 2 };
    return rank[diff] >= rank[topic.minDifficulty];
  }

  public setDifficulty(nextDiff: 'easy' | 'normal' | 'hell'): void {
    this.difficulty = nextDiff;
    this.activeSlotCount = this.getActiveSlotCount();
    this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);
    this.bridge.playSound('tap');

    if (this.lobbyMode === 'practice') {
      if (nextDiff === 'easy') {
        this.showToast('练习模式（轻松）：新手教学 · 2波进阶关', '#38BDF8', 2.0, 'sparkle');
      } else if (nextDiff === 'normal') {
        this.showToast('练习模式（标准）：解锁【我/老板】矛头双系 · 4波特训', '#F59E0B', 2.0, 'sparkle');
      } else {
        this.showToast('练习模式（困难）：矛头双系 + 锁槽暗语 · 5波高压', '#F43F5E', 2.0, 'flame');
      }
      return;
    }

    // In topic mode, always locked to daily topic
    this.topicMode = 'daily';
    this.currentTopicIndex = this.isTopicAllowedForDifficulty(this.dailyTopicIndex, nextDiff)
      ? this.dailyTopicIndex
      : 0;
    const topic = this.workplaceTopics[this.currentTopicIndex];
    if (nextDiff === 'easy') {
      this.showToast(`今日话题（轻松）：60s·3槽教学·三星(破2盾+零话柄+弱点命中)`, '#38BDF8', 2.2, 'sparkle');
    } else if (nextDiff === 'normal') {
      this.showToast(`今日话题（标准）：120s·4盾连战·第2波起隐藏弱点 · ${topic.title}`, '#F59E0B', 2.2, 'sparkle');
    } else {
      this.showToast(`今日话题（困难）：150s·5盾高压·全波隐藏弱点 · ${topic.title}`, '#F43F5E', 2.2, 'flame');
    }
  }

  private getDifficultyConfig(): {
    durationSec: number;
    bossCount: number;
    shieldMult: number;
    startSpeed: number;
    endSpeed: number;
    speedCurveExp: number;
    startInterval: number;
    endInterval: number;
    startDmg: number;
    endDmg: number;
    lengthTier: SentenceLengthTier;
    syntaxRuleMode: SyntaxRuleMode;
    slotCount: number;
    allowMentionAll: boolean;
    allowRecall: boolean;
    allowGarbled: boolean;
    weaknessAlwaysVisible: boolean;
    resetComboOnBottomHit: boolean;
    scoreMult: number;
  } {
    if (this.difficulty === 'easy') {
      return {
        durationSec: 60,
        bossCount: 2,
        shieldMult: 1.0,
        startSpeed: 18,
        endSpeed: 23.4, // 后40秒微加速到 1.3 倍 (18 * 1.3 = 23.4)
        speedCurveExp: 1.0,
        startInterval: 5.2,
        endInterval: 4.0, // 刷句频率同步微加速至 1.3 倍 (5.2 / 1.3 = 4.0)
        startDmg: 14,
        endDmg: 14,
        lengthTier: 'short',
        syntaxRuleMode: 'easy_formal',
        slotCount: 3,
        allowMentionAll: false,
        allowRecall: false,
        allowGarbled: false,
        weaknessAlwaysVisible: true,
        resetComboOnBottomHit: false,
        scoreMult: 0.85,
      };
    }
    if (this.difficulty === 'hell') {
      return {
        // [PLACEHOLDER] H1: 困难档总时长 180s -> 150s，缩短拖沓提高信息压力
        durationSec: 150,
        bossCount: 5,
        shieldMult: 1.0,
        startSpeed: 30,
        endSpeed: 56,
        speedCurveExp: 1.0,
        startInterval: 4.0,
        endInterval: 2.0,
        startDmg: 28,
        endDmg: 42,
        lengthTier: 'long',
        syntaxRuleMode: 'hard_all',
        slotCount: 5,
        allowMentionAll: true,
        allowRecall: true,
        allowGarbled: true,
        weaknessAlwaysVisible: false,
        resetComboOnBottomHit: true,
        scoreMult: 1.35,
      };
    }
    return {
      durationSec: 120,
      bossCount: 4,
      shieldMult: 1.0,
      startSpeed: 21,
      endSpeed: 46,
      speedCurveExp: 1.0,
      startInterval: 5.5,
      endInterval: 2.5,
      startDmg: 17,
      // [PLACEHOLDER] N4: 标准档末段底伤 32 -> 38
      endDmg: 38,
      lengthTier: 'medium',
      syntaxRuleMode: 'normal_three',
      slotCount: 5,
      allowMentionAll: true,
      allowRecall: false,
      allowGarbled: false,
      // [PLACEHOLDER] N2: 标准档首波常显，第2波起隐藏并在命中后限时重显3秒
      weaknessAlwaysVisible: false,
      resetComboOnBottomHit: true,
      scoreMult: 1.0,
    };
  }

  private getDifficultyShieldMult(): number {
    return this.getDifficultyConfig().shieldMult;
  }

  private addMatchScore(rawPoints: number): number {
    const mult = this.getDifficultyConfig().scoreMult;
    const pts = Math.round(rawPoints * mult);
    this.score += pts;
    return pts;
  }

  public setLobbyMode(mode: 'topic' | 'practice'): void {
    if (this.lobbyMode === mode) return;
    this.lobbyMode = mode;
    this.bridge.playSound('tap');
    if (mode === 'topic') {
      this.topicMode = 'daily';
      this.currentTopicIndex = this.dailyTopicIndex;
      this.rotateLobbyQuote();
      const topic = this.workplaceTopics[this.currentTopicIndex];
      this.showToast(`已切至今日话题模式：${topic?.title ?? '今日话题'}`, '#10B981', 1.8, 'sparkle');
    } else {
      this.topicMode = 'random';
      this.rotateLobbyQuote();
      this.showToast('已切至专项练习模式（独立关卡）', '#38BDF8', 1.8, 'sparkle');
    }
  }

  public unlockTopicsFromLobby(): void {
    this.meta.tutorialDone = true;
    this.meta.easyTutorialDone = true;
    this.lobbyMode = 'practice';
    this.difficulty = 'easy';
    this.topicMode = 'random';
    this.activeSlotCount = this.getActiveSlotCount();
    this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);
    this.saveMeta();
    this.bridge.playSound('unlock');
    this.showToast('已跳过教学 · 进入专项练习模式（轻松难度）！', '#10B981', 2.8, 'sparkle');
  }

  public skipTutorial(): void {
    this.meta.tutorialDone = true;
    this.meta.easyTutorialDone = true;
    this.lobbyMode = 'practice';
    this.difficulty = 'easy';
    this.topicMode = 'random';
    this.saveMeta();
    this.bridge.playSound('tap');
    if (this.isTutorialMatch) {
      this.clearMatchEntities();
      this.isTutorialMatch = false;
      this.tutorialStep = 0;
      this.activeSlotCount = this.getActiveSlotCount();
      this.lockedSlotIndex = -1;
      this.bossWeaknessRevealed = true;
      this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);
      this.overdriveTimer = 0;
      this.rebelEnergy = 0;
      this.shieldBreakTimer = 0;
      this.countdownTimer = 0;
      this.bossMood = 'angry';
      this.bossQuote = BOSS_DISPATCH_QUOTES[0];
      this.state = 'LOBBY';
      this.syncBgm();
      this.showToast('已跳过教学 · 已进入练习模式（轻松难度）！', '#38BDF8', 2.6, 'sparkle');
      return;
    }
    this.tutorialStep = 0;
    this.spawnTimer = 1.6;
    this.refreshActiveCombo();
    this.showToast('已跳过教学 · 自由反击老板吧！', '#38BDF8', 2.2, 'sparkle');
  }

  public startTutorialMatch(): void {
    this.startMatchInternal(true);
  }

  public startDailyChallengeFromTutorial(): void {
    this.initDailyTopicHook();
    this.topicMode = 'daily';
    if (!this.isTopicAllowedForDifficulty(this.dailyTopicIndex, this.difficulty)) {
      this.difficulty = 'normal';
    }
    this.currentTopicIndex = this.isTopicAllowedForDifficulty(this.dailyTopicIndex, this.difficulty)
      ? this.dailyTopicIndex
      : 0;
    this.startMatchInternal(false);
  }

  public returnToLobby(): void {
    const wasTutorial = this.isTutorialMatch;
    this.clearMatchEntities();
    this.showQuoteWallModal = false;
    this.showComparisonShareModal = false;
    this.selectedPosterQuote = null;
    this.isTutorialMatch = false;
    this.tutorialStep = 0;
    if (wasTutorial) {
      this.lobbyMode = 'practice';
      this.difficulty = 'easy';
      this.topicMode = 'random';
    }
    this.activeSlotCount = this.getActiveSlotCount();
    this.lockedSlotIndex = -1;
    this.bossWeaknessRevealed = true;
    this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);
    this.overdriveTimer = 0;
    this.rebelEnergy = 0;
    this.shieldBreakTimer = 0;
    this.blowoutTimer = 0;
    this.countdownTimer = 0;
    this.bossMood = 'angry';
    this.bossQuote = BOSS_DISPATCH_QUOTES[0];
    this.toastTimer = 0;
    this.toastText = '';
    this.state = 'LOBBY';
    this.bridge.playSound('tap');
    this.syncBgm();
  }

  public resize(width: number, height: number): void {
    this.layout = this.computeLayout(width, height);
    this.relayoutActiveBanners();
  }

  public onWindowBlur(): void {
    this.pointer = null;
    this.pressedButtonId = null;
    if (this.state === 'PLAYING' || this.state === 'COUNTDOWN') {
      this.prePauseState = this.state;
      this.state = 'PAUSED';
      this.syncBgm();
    }
  }

  public toggleMute(): void {
    this.meta.muted = !this.meta.muted;
    this.bridge.setMuted(this.meta.muted);
    this.saveMeta();
    if (!this.meta.muted) {
      this.bridge.playSound('tap');
      this.syncBgm();
    }
  }

  public togglePause(): void {
    this.pointer = null;
    this.bridge.playSound('tap');
    if (this.state === 'PLAYING' || this.state === 'COUNTDOWN') {
      this.prePauseState = this.state;
      this.state = 'PAUSED';
    } else if (this.state === 'PAUSED') {
      this.state = this.prePauseState;
    }
    this.syncBgm();
  }

  private syncBgm(): void {
    let target: BgmTrack = 'battle_calm';
    if (this.state === 'INIT') {
      target = 'silent';
    } else if (this.state === 'LOBBY') {
      target = 'lobby';
    } else if (this.state === 'SETTLEMENT') {
      target = this.settlement?.victory ? 'settlement_win' : 'settlement_lose';
    } else if (this.state === 'BOSS_BLOWOUT' || this.state === 'AHA_REVERSAL') {
      target = 'battle_intense';
    } else if (
      this.difficultyTier >= 3 ||
      (!this.isTutorialMatch && this.timeLeft <= 15) ||
      this.endurance <= 35 ||
      this.overdriveTimer > 0
    ) {
      target = 'battle_intense';
    } else {
      target = 'battle_calm';
    }
    const muffled =
      this.state === 'PAUSED' ||
      this.state === 'COUNTDOWN' ||
      this.state === 'PERK_DRAFT' ||
      Boolean(this.adSession) ||
      this.adAwaitingExternal;
    if (target !== this.currentBgm || muffled !== this.currentBgmMuffled) {
      this.currentBgm = target;
      this.currentBgmMuffled = muffled;
      this.bridge.setBgm(target, muffled);
    }
  }

  public computeLayout(canvasW: number, canvasH: number): LayoutMetrics {
    const isWideDesktop = canvasW > canvasH * 0.72;
    let stageW = canvasW;
    let stageH = canvasH;
    let stageX = 0;
    let stageY = 0;

    if (isWideDesktop) {
      stageH = Math.max(520, canvasH - 16);
      stageW = Math.min(430, canvasW - 24, Math.max(360, Math.round((stageH * 9) / 16)));
      stageX = Math.round((canvasW - stageW) * 0.5);
      stageY = Math.round((canvasH - stageH) * 0.5);
    }

    const stage: Rect = { x: stageX, y: stageY, w: stageW, h: stageH };
    const scale = Math.min(Math.max(Math.min(stageW / 390, stageH / 693), 0.72), 1.45);
    const pad = Math.round(10 * scale);
    const insets = this.bridge.getSafeAreaInsets?.();
    const insetTop = insets ? Math.min(96, Math.max(0, insets.top)) : 0;
    const capsuleClearance =
      !isWideDesktop && insets?.capsuleBottom && insets.capsuleBottom > 0
        ? Math.min(112, Math.round(insets.capsuleBottom + 4 * scale))
        : 0;
    const insetBot = insets ? Math.min(44, Math.max(0, insets.bottom)) : 0;
    const safeTop = isWideDesktop
      ? Math.round(6 * scale)
      : Math.max(insetTop, capsuleClearance, Math.round(Math.min(20, stageH * 0.025)));

    // Structured Top Zone: Row 1 Utility Header -> Row 2 Boss Shield Bar -> Row 3 Office Stage (Boss + Speech Bubble)
    const row1Y = stageY + safeTop;
    const row1H = Math.round(22 * scale);
    const row2Y = row1Y + row1H + Math.round(5 * scale);
    const row2H = Math.round(22 * scale);
    const hudBandBot = row2Y + row2H + Math.round(6 * scale);

    const deskApronH = Math.round(16 * scale);
    const minTopZoneH = hudBandBot - stageY + Math.round(76 * scale) + deskApronH;
    const topZoneH = Math.max(Math.round(stageH * 0.21), minTopZoneH);
    const safeBottom = isWideDesktop
      ? 0
      : Math.max(
          insetBot,
          stageH / Math.max(1, stageW) >= 1.85
            ? Math.round(Math.min(16 * scale, stageH * 0.02))
            : Math.round(4 * scale)
        );
    const showSpeakerTray = this.isSpeakerSideEnabled();
    const playerHudTopPad = Math.round(4 * scale);
    const playerHudH = Math.round(20 * scale);
    const speakerTrayGap = showSpeakerTray ? Math.round(4 * scale) : 0;
    const speakerTrayH = showSpeakerTray ? Math.round(27 * scale) : 0;
    const trayTopGap = Math.round(4 * scale);
    const trayH = Math.round(52 * scale);
    const fireGap = Math.round(6 * scale);
    const fireBtnH = Math.round(42 * scale);
    const stripBotPad = Math.round(4 * scale);
    // Combo/weakness memo ribbon removed entirely (redundant with boss shield hint);
    // reclaim its height so the deck tightens and endurance/rebel bars move down.
    const bottomZoneH =
      playerHudTopPad +
      playerHudH +
      speakerTrayGap +
      speakerTrayH +
      trayTopGap +
      trayH +
      fireGap +
      fireBtnH +
      stripBotPad +
      safeBottom;
    const arenaH = stageH - topZoneH - bottomZoneH;

    const topZoneRect: Rect = { x: stageX, y: stageY, w: stageW, h: topZoneH };
    const arenaRect: Rect = { x: stageX, y: stageY + topZoneH, w: stageW, h: arenaH };
    const bottomZoneRect: Rect = { x: stageX, y: stageY + topZoneH + arenaH, w: stageW, h: bottomZoneH };

    const usableW = stageW - pad * 2;
    const btnSize = row1H;
    const timerW = Math.min(
      Math.round(236 * scale),
      Math.max(120, usableW - btnSize * 2 - Math.round(16 * scale))
    );
    const timerStripRect: Rect = {
      x: Math.round(stageX + stageW * 0.5 - timerW * 0.5),
      y: row1Y,
      w: timerW,
      h: row1H,
    };

    // Row 2 of Top Zone: Full-width Boss Shield Bar
    const bossShieldBarRect: Rect = {
      x: stageX + pad,
      y: row2Y,
      w: usableW,
      h: row2H,
    };

    const deskTopY = topZoneRect.y + topZoneRect.h - deskApronH;
    const sceneTopY = hudBandBot;
    const sceneH = Math.max(70, deskTopY - sceneTopY);

    const bossW = Math.round(usableW * 0.35);
    const bossRect: Rect = {
      x: stageX + pad + Math.round(12 * scale),
      y: sceneTopY,
      w: bossW,
      h: sceneH,
    };

    const bubbleGap = Math.round(12 * scale);
    const shieldBubbleX = bossRect.x + bossRect.w + bubbleGap;
    const shieldBubbleW = Math.max(120, stageX + stageW - pad - shieldBubbleX);
    const shieldBubbleH = Math.max(
      70,
      Math.min(Math.round(98 * scale), sceneH - Math.round(4 * scale))
    );
    const shieldBubbleRect: Rect = {
      x: shieldBubbleX,
      y: deskTopY - Math.round(3 * scale) - shieldBubbleH,
      w: shieldBubbleW,
      h: shieldBubbleH,
    };

    // Bottom Zone: Player Endurance + Rebel Meters along top defense border -> combo strip -> slot tray -> 甩回去！ -> rule strip
    const botPadX = Math.round(12 * scale);
    const playerHudY = bottomZoneRect.y + playerHudTopPad;
    const meterGap = Math.round(8 * scale);
    const endW = Math.round((usableW - meterGap) * 0.52);
    const enduranceRect: Rect = {
      x: stageX + pad,
      y: playerHudY,
      w: endW,
      h: playerHudH,
    };
    const energyRect: Rect = {
      x: enduranceRect.x + endW + meterGap,
      y: playerHudY,
      w: usableW - endW - meterGap,
      h: playerHudH,
    };

    const speakerTrayY = playerHudY + playerHudH + speakerTrayGap;
    const speakerTileRects: Rect[] = [];
    if (showSpeakerTray) {
      const speakerTilesCount = SPEAKER_SIDE_TILES.length;
      const speakerGap = Math.round(6 * scale);
      const speakerTileW = Math.floor((usableW - speakerGap * (speakerTilesCount - 1)) / speakerTilesCount);
      const speakerRowW = speakerTileW * speakerTilesCount + speakerGap * Math.max(0, speakerTilesCount - 1);
      const speakerStartX = Math.round(stageX + pad + (usableW - speakerRowW) * 0.5);
      for (let i = 0; i < speakerTilesCount; i++) {
        speakerTileRects.push({
          x: speakerStartX + i * (speakerTileW + speakerGap),
          y: speakerTrayY,
          w: speakerTileW,
          h: speakerTrayH,
        });
      }
    }

    const sentenceFrameY = showSpeakerTray
      ? speakerTrayY + speakerTrayH + trayTopGap
      : playerHudY + playerHudH + trayTopGap;
    const sentenceFrameRect: Rect = {
      x: stageX + botPadX,
      y: sentenceFrameY,
      w: stageW - botPadX * 2,
      h: trayH,
    };

    const activeSlots = this.getActiveSlotCount();
    const slotInnerPad = Math.round(12 * scale);
    const plusGap = Math.round(11 * scale);
    const totalSlotsW = sentenceFrameRect.w - slotInnerPad * 2 - plusGap * (activeSlots - 1);
    const maxSingleSlotW = activeSlots <= 3 ? Math.round(66 * scale) : Math.floor(totalSlotsW / activeSlots);
    const slotW = Math.min(maxSingleSlotW, Math.floor(totalSlotsW / activeSlots));
    const slotH = Math.round(sentenceFrameRect.h - 10 * scale);
    const slotY = Math.round(sentenceFrameRect.y + (sentenceFrameRect.h - slotH) * 0.5);
    const usedRowW = activeSlots * slotW + Math.max(0, activeSlots - 1) * plusGap;
    const rowStartX = Math.round(sentenceFrameRect.x + (sentenceFrameRect.w - usedRowW) * 0.5);
    const sentenceSlotRects: Rect[] = [];
    for (let i = 0; i < activeSlots; i++) {
      sentenceSlotRects.push({
        x: rowStartX + i * (slotW + plusGap),
        y: slotY,
        w: slotW,
        h: slotH,
      });
    }

    const fireBtnW = Math.round(Math.min(stageW - botPadX * 2, 300 * scale));
    const fireBtnRect: Rect = {
      x: Math.round(stageX + stageW * 0.5 - fireBtnW * 0.5),
      y: sentenceFrameRect.y + sentenceFrameRect.h + fireGap,
      w: fireBtnW,
      h: fireBtnH,
    };

    return {
      canvasW,
      canvasH,
      stage,
      scale,
      safeTop,
      isWideDesktop,
      topZoneRect,
      bossShieldBarRect,
      enduranceRect,
      energyRect,
      bossRect,
      shieldBubbleRect,
      timerStripRect,
      arenaRect,
      bottomZoneRect,
      speakerTileRects,
      sentenceFrameRect,
      sentenceSlotRects,
      fireBtnRect,
    };
  }

  public isSpeakerSideEnabled(): boolean {
    return true;
  }

  public toggleLobbyMode(): void {
    this.lobbyMode = this.lobbyMode === 'topic' ? 'practice' : 'topic';
    this.bridge.playSound('tap');
    if (this.lobbyMode === 'topic') {
      this.topicMode = 'daily';
      this.currentTopicIndex = this.dailyTopicIndex;
      this.rotateLobbyQuote();
      const topic = this.workplaceTopics[this.currentTopicIndex];
      this.showToast(`已切至今日话题：${topic?.title ?? '今日话题'}`, '#10B981', 1.8, 'sparkle');
    } else {
      this.topicMode = 'random';
      this.rotateLobbyQuote();
      this.showToast('已切至专项练习模式（无话题干扰）', '#38BDF8', 1.8, 'sparkle');
    }
  }

  private getActiveTopic() {
    if (this.isTutorialMatch && this.tutorialStep > 0) return null;
    if (this.lobbyMode === 'practice') return null;
    return this.workplaceTopics[this.currentTopicIndex] ?? null;
  }

  public startNewMatch(): void {
    if (this.lobbyMode === 'topic') {
      this.topicMode = 'daily';
      this.currentTopicIndex = this.dailyTopicIndex;
      this.startMatchInternal(false);
    } else {
      this.topicMode = 'random';
      const isEasyTut = this.difficulty === 'easy';
      this.startMatchInternal(isEasyTut);
    }
  }

  private startMatchInternal(runTutorial: boolean): void {
    this.clearMatchEntities();
    this.isTutorialMatch = runTutorial;
    this.tutorialStep = runTutorial ? 1 : 0;

    if (runTutorial) {
      this.difficulty = 'easy';
      this.topicMode = 'random';
    }

    const diffCfg = this.getDifficultyConfig();
    const activeTopic = this.getActiveTopic();
    const enduranceCap = !runTutorial && activeTopic?.maxEnduranceCap ? activeTopic.maxEnduranceCap : 100;
    this.maxEndurance = enduranceCap;
    this.endurance = enduranceCap;
    this.enduranceTrail = enduranceCap;

    this.activeSlotCount = runTutorial ? 3 : diffCfg.slotCount;
    this.syntaxRuleMode = runTutorial ? 'easy_formal' : diffCfg.syntaxRuleMode;
    // [PLACEHOLDER] H3: 困难档第1~5波全隐藏弱点（除非新手教学）；轻松与标准首波保持明牌
    this.lockedSlotIndex = -1;
    this.bossWeaknessRevealed = runTutorial || this.difficulty !== 'hell';
    this.weaknessRevealTimer = 0;
    this.activeResonanceLabels = [];
    this.layout = this.computeLayout(this.layout.canvasW, this.layout.canvasH);

    const primaryVisual: BossVisualId = runTutorial
      ? 'supervisor_cui'
      : activeTopic?.bossVisualId ?? 'supervisor_cui';

    // Build Boss wave queue starting with the selected topic's signature Boss!
    const allVisuals: BossVisualId[] = [
      'supervisor_cui',
      'director_pie',
      'vp_blame',
      'ceo_friday',
      'hr_layoff',
    ];
    const orderedVisuals: BossVisualId[] = [
      primaryVisual,
      ...allVisuals.filter((v) => v !== primaryVisual),
    ];
    const baseShieldSteps =
      this.difficulty === 'hell'
        ? // [PLACEHOLDER] H2: 困难档5波护盾上调约10%
          [160, 220, 280, 340, 400]
        : this.difficulty === 'easy'
        ? [95, 130, 165, 200, 235]
        : [135, 185, 235, 285, 330];
    // Standard mode progressive 1-decision-per-wave order:
    // Wave 1: 怕甩锅(formal) -> Wave 2: 怕反问(inverted retort!) -> Wave 3: 怕发疯(madness) -> Wave 4: 怕反问/怕甩锅
    const normalWeaknesses: { kind: ShieldWeaknessKind; tag: string }[] = [
      { kind: 'blame', tag: '怕甩锅' },
      { kind: 'retort', tag: '怕反问' },
      { kind: 'madness', tag: '怕发疯' },
      activeTopic?.id === 'blame'
        ? { kind: 'retort', tag: '怕反问' }
        : { kind: 'blame', tag: '怕甩锅' },
    ];
    const hellWeaknesses: { kind: ShieldWeaknessKind; tag: string }[] = [
      { kind: 'blame', tag: '怕甩锅' },
      { kind: 'retort', tag: '怕反问' },
      { kind: 'madness', tag: '怕发疯' },
      { kind: 'slacker', tag: '怕摸鱼' },
    ];

    this.matchBossQueue = orderedVisuals.map((vid, idx) => {
      const arch = BOSS_ARCHETYPES[vid];
      if (runTutorial || this.difficulty === 'easy') {
        return {
          ...arch,
          weaknessKind: 'blame',
          weaknessTag: '怕甩锅',
          maxShield: baseShieldSteps[idx] ?? 160,
        };
      }
      if (this.difficulty === 'normal') {
        const w = normalWeaknesses[idx % normalWeaknesses.length];
        return {
          ...arch,
          weaknessKind: w.kind,
          weaknessTag: w.tag,
          maxShield: baseShieldSteps[idx] ?? 186,
        };
      }
      const hw = hellWeaknesses[idx % hellWeaknesses.length];
      return {
        ...arch,
        weaknessKind: idx === 0 ? arch.weaknessKind : hw.kind,
        weaknessTag: idx === 0 ? arch.weaknessTag : hw.tag,
        maxShield: baseShieldSteps[idx] ?? 188,
      };
    });

    this.bossWaveIndex = 0;
    this.targetBossCount = diffCfg.bossCount;
    const wave0 = this.matchBossQueue[0];
    const scaledShield = runTutorial
      ? 80
      : Math.round(wave0.maxShield * diffCfg.shieldMult);
    this.bossVisualId = wave0.visualId;
    this.bossName = wave0.bossName;
    this.bossStatusHint = runTutorial ? '第1波教学 · 矛头反杀' : wave0.statusHint;
    this.bossWeaknessKind = wave0.weaknessKind;
    this.bossWeaknessTag = wave0.weaknessTag;
    this.probedMissWeaknesses = [];
    this.bossQuotePool = this.buildBossQuotePool(wave0, this.bossWeaknessRevealed);
    this.bossQuote = this.bossQuotePool[0];
    this.bossShield = scaledShield;
    this.bossMaxShield = scaledShield;
    this.bossShieldTrail = scaledShield;
    this.bossMood = 'angry';

    this.matchDurationSec = diffCfg.durationSec;
    this.timeLeft = this.matchDurationSec;
    this.elapsedSec = 0;
    this.difficultyTier = 1;
    this.shieldsBroken = 0;
    this.totalCounters = 0;
    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.reviveUsed = false;
    this.bossGrudge = 0;
    this.grudgeCount = 0;
    this.formedWeaknessHitCount = 0;
    this.easyAccelAnnounced = false;
    this.normalAccelAnnounced = false;
    this.trackScrollOffset = 0;
    this.speedGaugePulse = 0;
    this.lastAnnouncedSpeedStep = 10;
    this.bossFlusteredTimer = 0;
    this.bossStutterTimer = 0;
    this.hitStopQuote = '';
    this.hitStopBossLine = '';
    this.hitStopSourceLine = '';
    this.consecutiveWeaknessHits = 0;
    this.hardAssistUsed = false;
    this.hardSlotLockImmune = false;
    this.settlementDoubleUsed = false;
    this.rebelEnergy = 0;
    this.overdriveTimer = 0;
    this.overdriveCount = 0;
    this.shieldBreakTimer = 0;
    this.shieldBreakSparkAccum = 0;
    this.blowoutTimer = 0;
    this.blowoutPhaseTriggered = 0;

    this.spawnTimer = 1.6;
    this.dailyDeckGen = 0;
    this.lockedSlotShakeTimer = 0;
    this.shuffledDeck = this.buildShuffledDeck();
    this.sentenceDeckIndex = 0;
    this.bannersSinceGold = 1;
    this.firedQuotesLog = [];

    this.lastShredSoundTime = -1;
    this.toastText = '';
    this.toastIcon = null;
    this.toastTimer = 0;

    // [PLACEHOLDER] P0 三秒定律：压缩开局倒计时至 <1s，确保点“开怼”后 1.5s 内切出第一刀
    this.countdownTimer = runTutorial ? 0.9 : 0.85;
    this.lastCountdownDigit = 1;
    this.prePauseState = 'COUNTDOWN';
    this.state = 'COUNTDOWN';
    this.bridge.playSound('countdown_tick');
    this.emitRing(
      this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
      this.layout.arenaRect.y + this.layout.arenaRect.h * 0.46,
      '#38BDF8',
      90 * this.layout.scale
    );
    this.syncBgm();
  }

  private buildShuffledDeck(): LongSentenceSpec[] {
    const cfg = this.getDifficultyConfig();
    const activeTopic = this.getActiveTopic();
    const tierPool = WORKPLACE_LONG_SENTENCES.filter((s) => (s.lengthTier ?? 'medium') === cfg.lengthTier);
    const basePool = tierPool.length > 0 ? tierPool : WORKPLACE_LONG_SENTENCES;

    // Weight sentences matching current topic (fixed骨架 + random血肉)
    const weighted: LongSentenceSpec[] = [];
    for (const item of basePool) {
      weighted.push(item);
      if (activeTopic && item.topicTags?.includes(activeTopic.id)) {
        weighted.push(item);
      }
    }

    const useDailySeed = !this.isTutorialMatch && this.topicMode === 'daily';
    const rng = useDailySeed
      ? mulberry32(hashSeedStr(`${this.dailyDateKey}:${this.difficulty}:${activeTopic?.id ?? 'base'}:${this.dailyDeckGen++}`))
      : Math.random;

    for (let i = weighted.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = weighted[i];
      weighted[i] = weighted[j];
      weighted[j] = tmp;
    }
    return weighted;
  }

  private nextSentenceSpec(): LongSentenceSpec {
    if (this.sentenceDeckIndex >= this.shuffledDeck.length) {
      this.shuffledDeck = this.buildShuffledDeck();
      this.sentenceDeckIndex = 0;
    }
    return this.shuffledDeck[this.sentenceDeckIndex++];
  }

  public promptHardIntelAd(): void {
    if (this.difficulty !== 'hell' || this.isTutorialMatch || this.hardAssistUsed) return;
    if (this.adSession || this.adAwaitingExternal) return;
    this.pointer = null;
    this.pressedButtonId = null;
    this.bridge.playSound('tap');
    const hasLockedSlot = this.lockedSlotIndex >= 0;
    this.adSession = {
      placement: 'hard_intel_unlock',
      title: hasLockedSlot ? '战术特权 · 破锁识破' : '战术特权 · 全波识破',
      subtitle: hasLockedSlot
        ? '看一段激励视频，本局永久破除封锁格并识破全部Boss弱点！'
        : '看一段激励视频，本局永久识破全部Boss弱点并免疫外格封锁！',
      rewardLabel: '永久识破全波弱点 + 解锁5槽',
      timer: 0,
      duration: 2.4,
      returnState: this.state === 'PAUSED' ? this.prePauseState : this.state,
      phase: 'prompt',
    };
    this.syncBgm();
  }

  public triggerRewardedAd(placement: RewardedAdPlacement): void {
    if (this.adAwaitingExternal) return;
    if (placement === 'revive_overtime' && (this.reviveUsed || this.state !== 'SETTLEMENT')) return;
    if (
      placement === 'hard_intel_unlock' &&
      (this.difficulty !== 'hell' || this.isTutorialMatch || this.hardAssistUsed)
    ) {
      return;
    }
    if (
      placement === 'settlement_double' &&
      (this.state !== 'SETTLEMENT' || this.settlementDoubleUsed || this.score <= 0)
    ) {
      return;
    }

    const isOvertimeRevive = this.settlement?.outcome === 'overtime_fail';
    const metaByPlacement: Record<
      RewardedAdPlacement,
      { title: string; subtitle: string; rewardLabel: string }
    > = {
      revive_overtime: isOvertimeRevive
        ? {
            title: '加班续时审批中…',
            subtitle: '观看完整激励即可获 +30 秒加时并清理压顶话术',
            rewardLabel: '加时 +30s + 清场反杀',
          }
        : {
            title: '冰美式续命投放中…',
            subtitle: '观看完整激励即可恢复 60% 忍耐度并清理压顶话术',
            rewardLabel: '忍耐恢复 60% + 清场续命',
          },
      hard_intel_unlock: {
        title: '战术外挂加载中…',
        subtitle: '观看完整激励即可永久识破全波Boss弱点并免疫封锁',
        rewardLabel: '永久识破弱点 + 解锁5槽',
      },
      settlement_double: {
        title: '摸鱼双倍奖金核算中…',
        subtitle: '观看完整激励即可让本局全部积分直接翻倍 (×2)',
        rewardLabel: '本局积分 ×2 翻倍冲榜',
      },
    };
    const info = metaByPlacement[placement];
    const returnState: GameState =
      this.adSession?.returnState ??
      (this.state === 'PAUSED' ? this.prePauseState : this.state);

    this.pointer = null;
    this.pressedButtonId = null;
    this.bridge.playSound('tap');

    if (this.bridge.showRewardedAd) {
      this.adAwaitingExternal = true;
      this.syncBgm();
      void this.bridge.showRewardedAd(placement).then((res) => {
        this.adAwaitingExternal = false;
        if (res.rewarded) {
          this.adSession = null;
          this.applyRewardedAdGrant(placement, returnState);
          return;
        }
        if (res.reason === 'simulate_in_canvas') {
          this.adSession = {
            placement,
            title: info.title,
            subtitle: info.subtitle,
            rewardLabel: info.rewardLabel,
            timer: 0,
            duration: 2.4,
            returnState,
            phase: 'playing',
          };
          this.syncBgm();
          return;
        }
        this.adSession = null;
        this.syncBgm();
        this.showToast(
          res.cancelled ? '未看完激励视频，暂未发放奖励' : '激励视频加载失败，请稍后再试',
          '#F59E0B',
          2.2
        );
      });
      return;
    }

    this.adSession = {
      placement,
      title: info.title,
      subtitle: info.subtitle,
      rewardLabel: info.rewardLabel,
      timer: 0,
      duration: 2.4,
      returnState,
      phase: 'playing',
    };
    this.syncBgm();
  }

  public cancelAdSession(): void {
    if (!this.adSession) return;
    const wasPlaying = this.adSession.phase === 'playing';
    this.adSession = null;
    this.bridge.playSound('tap');
    this.syncBgm();
    if (wasPlaying) {
      this.showToast('已关闭激励视频，暂未领取奖励', '#94A3B8', 1.8);
    }
  }

  private applyRewardedAdGrant(placement: RewardedAdPlacement, returnState: GameState): void {
    if (placement === 'revive_overtime') {
      this.reviveOvertime();
      return;
    }
    if (placement === 'hard_intel_unlock') {
      this.hardAssistUsed = true;
      this.hardSlotLockImmune = true;
      this.lockedSlotIndex = -1;
      this.bossWeaknessRevealed = true;
      this.weaknessRevealTimer = 0;
      this.probedMissWeaknesses = [];
      const curWave = this.matchBossQueue[this.bossWaveIndex % this.matchBossQueue.length] ?? BOSS_WAVES[0];
      this.bossQuotePool = this.buildBossQuotePool(curWave, true);
      this.refreshActiveCombo();
      for (const b of this.banners) {
        b.freezeTimer = Math.max(b.freezeTimer, 1.0);
      }
      if (this.state === 'PAUSED' && returnState !== 'PAUSED') {
        this.state = returnState;
      }
      this.bridge.playSound('unlock');
      this.bridge.playSound('weakness_reveal');
      this.showToast(`破锁成功！全格解锁且识破[${this.bossWeaknessTag}]`, '#10B981', 2.8, 'burst');
      this.syncBgm();
      return;
    }
    if (placement === 'settlement_double') {
      this.applySettlementDoubleScore();
    }
  }

  private applySettlementDoubleScore(): void {
    if (!this.settlement || this.settlementDoubleUsed) return;
    this.settlementDoubleUsed = true;
    const added = this.score;
    this.score += added;

    const isNewBest = this.score > this.meta.bestScore;
    if (isNewBest) {
      this.meta.bestScore = this.score;
    }
    let isNewDailyBest = this.settlement.isNewDailyBest;
    if (this.topicMode === 'daily') {
      const prevDailyBest =
        this.meta.dailyBestDate === this.dailyDateKey ? this.meta.dailyBestScore ?? 0 : 0;
      if (this.score > prevDailyBest) {
        isNewDailyBest = true;
        this.meta.dailyBestDate = this.dailyDateKey;
        this.meta.dailyBestScore = this.score;
      }
    }
    this.saveMeta();

    const careerRankTitle = this.getCareerRankTitle().title;
    const activeStreak = this.getActiveDailyStreak();
    const modeCode =
      this.topicMode === 'daily' ? `今日同题(${this.dailyDateKey.slice(5)})` : '自由切磋';
    const quoteFrag = this.settlement.bestQuote ? `·最佳金句「${this.settlement.bestQuote.text}」` : '';
    const streakFrag = activeStreak > 0 ? `·连胜${activeStreak}天` : '';
    const personaFrag = this.settlement.spearheadPersona ? `·人设[${this.settlement.spearheadPersona.title}]` : '';
    const battleReportCode = `【就是字面意思|${modeCode}】${this.settlement.topicTitle}(${this.settlement.difficultyLabel}) ${this.score}分[${this.settlement.damageGrade}]·破${this.settlement.shieldsBroken}盾${streakFrag}${personaFrag}${quoteFrag} · 段位[${careerRankTitle}]`;

    this.settlement = {
      ...this.settlement,
      score: this.score,
      bestScore: this.meta.bestScore,
      isNewBest: this.settlement.isNewBest || isNewBest,
      isNewDailyBest,
      careerRankTitle,
      battleReportCode,
      doubleScoreAvailable: false,
      doubleScoreUsed: true,
    };
    this.bridge.playSound('victory');
    this.showToast(`激励翻倍成功！本局积分 +${added} → ${this.score}分`, '#FACC15', 2.8, 'sparkle');
  }

  public reviveOvertime(): void {
    if (this.reviveUsed || this.state !== 'SETTLEMENT') return;
    const prevOutcome = this.settlement?.outcome;
    this.reviveUsed = true;
    this.settlement = null;

    if (this.bossShield <= 0 && this.shieldsBroken < this.targetBossCount) {
      this.advanceBossWave();
    }

    if (prevOutcome === 'overtime_fail') {
      // [PLACEHOLDER] IAA: 超时失败看广告续时 +30 秒，并保底恢复 40% 忍耐度
      this.timeLeft = Math.max(this.timeLeft, 30);
      const minEndurance = Math.round(this.maxEndurance * 0.4);
      if (this.endurance < minEndurance) {
        this.endurance = minEndurance;
      }
      this.enduranceTrail = this.endurance;
      this.bossQuote = '“什么？！你居然主动申请加班加时？！”';
    } else {
      const targetEndurance = Math.round(this.maxEndurance * 0.6);
      this.endurance = Math.max(this.endurance, targetEndurance);
      this.enduranceTrail = this.endurance;
      if (this.timeLeft < 15) {
        this.timeLeft = 15;
      }
      this.bossQuote = '“什么？！你居然喝了冰美式续命？！”';
    }

    const safeLineY = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.62;
    this.banners = this.banners.filter((b) => b.y + b.h < safeLineY);
    for (const b of this.banners) {
      b.freezeTimer = Math.max(b.freezeTimer, 1.2);
    }
    this.state = 'PLAYING';
    this.bridge.playSound('heal');
    this.showToast(
      prevOutcome === 'overtime_fail'
        ? '加班续时成功！获得 +30 秒反杀时间！'
        : '加班续命成功！忍耐度恢复至 60%',
      '#16A34A',
      2.8,
      'coffee'
    );
    this.syncBgm();
  }

  public exportSnapshotCard(crop?: Rect, filename = '工位反杀战报.png'): void {
    const handleResult = (dataUrl: string | null) => {
      if (!dataUrl) {
        this.showToast('生成海报图片失败，请重试', '#F87171', 2.0);
        return;
      }
      const ok = this.bridge.downloadSnapshot(dataUrl, filename);
      if (ok) {
        this.bridge.playSound('unlock');
        this.showToast('竖版海报已生成，可保存或直接分享！', '#10B981', 2.5, 'sparkle');
      } else {
        this.showToast('海报分享/保存失败', '#F87171', 2.0);
      }
    };

    const syncUrl = this.bridge.exportSnapshot(crop);
    if (syncUrl) {
      handleResult(syncUrl);
      return;
    }

    if (this.bridge.exportSnapshotAsync) {
      void this.bridge.exportSnapshotAsync(crop).then(handleResult);
      return;
    }

    this.showToast('生成战报截图失败', '#F87171', 2.0);
  }

  private pickRandomBossQuote(pool: string[], exclude?: string): string {
    const candidates = pool.filter((q) => q !== exclude);
    const list = candidates.length > 0 ? candidates : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  private getTierParams(): { dropSpeed: number; spawnInterval: number; bottomDamage: number } {
    const topic = this.getActiveTopic();
    const cfg = this.getDifficultyConfig();
    const inWave1Tut = this.tutorialStep >= 1 && this.tutorialStep <= 3;
    const progress = this.tutorialStep > 0
      ? 0
      : Math.max(0, Math.min(1, this.elapsedSec / Math.max(1, this.matchDurationSec)));

    const isEasy = this.difficulty === 'easy';
    const isNormal = this.difficulty === 'normal';

    // 新手档保持纯净节拍（前20s恒速、后40s微加速至1.3倍）；标准/困难档周五 1/3 时长起开启 1.25× 下落提速
    const fridayLateMult = topic?.fridayRush && !isEasy && this.elapsedSec >= this.matchDurationSec / 3 ? 1.25 : 1.0;
    const baseTopicMult = isEasy ? 1.0 : (topic?.dropMult ?? 1.0);
    const topicMult = baseTopicMult * fridayLateMult;

    const flusteredMult = this.bossFlusteredTimer > 0 ? 0.6 : 1.0;
    const pressingMult = this.endurance / this.maxEndurance < 0.4 ? (isNormal ? 1.1 : 1.2) : 1.0;
    // [PLACEHOLDER] N1: 标准档话柄提速 1.1×（困难档保持 1.15×）
    const grudgeSpeedMult = this.bossGrudge > 0 ? (isNormal ? 1.1 : 1.15) : 1.0;

    let rawSpeed: number;
    let rawInterval: number;
    let rawDmg: number;

    if (inWave1Tut) {
      rawSpeed = 12.5;
      rawInterval = 5.0;
      rawDmg = 8;
    } else if (isEasy) {
      // 新手档：前 20 秒恒速恒间隔，后 40 秒平滑微加速到 1.3 倍（18 -> 23.4，间隔 5.2s -> 4.0s）
      const easyRamp =
        this.tutorialStep > 0 || this.elapsedSec <= 20
          ? 0
          : Math.min(1, (this.elapsedSec - 20) / Math.max(1, this.matchDurationSec - 20));
      rawSpeed = cfg.startSpeed + (cfg.endSpeed - cfg.startSpeed) * easyRamp;
      rawInterval = cfg.startInterval + (cfg.endInterval - cfg.startInterval) * easyRamp;
      rawDmg = cfg.startDmg + (cfg.endDmg - cfg.startDmg) * easyRamp;
    } else if (isNormal) {
      // [PLACEHOLDER] N3+N4: 标准档前15秒暖机坡（速 21->30，间隔 5.5->4.6，伤 17->22），15秒后平滑进中后段加速坡（末段底伤 38）
      const warmupSec = 15;
      const midSpeed = 30;
      const midInterval = 4.6;
      const midDmg = 22;
      if (this.elapsedSec <= warmupSec) {
        const warmU = Math.max(0, Math.min(1, this.elapsedSec / warmupSec));
        rawSpeed = cfg.startSpeed + (midSpeed - cfg.startSpeed) * warmU;
        rawInterval = cfg.startInterval + (midInterval - cfg.startInterval) * warmU;
        rawDmg = cfg.startDmg + (midDmg - cfg.startDmg) * warmU;
      } else {
        const accelU = Math.max(
          0,
          Math.min(1, (this.elapsedSec - warmupSec) / Math.max(1, this.matchDurationSec - warmupSec))
        );
        const easedAccel = Math.pow(accelU, 1.15);
        rawSpeed = midSpeed + (cfg.endSpeed - midSpeed) * easedAccel;
        rawInterval = midInterval + (cfg.endInterval - midInterval) * easedAccel;
        rawDmg = midDmg + (cfg.endDmg - midDmg) * easedAccel;
      }
    } else {
      // 困难档三幕节奏：0-20% 预热，20-75% 稳定高压，75-100% 终极冲刺
      let easedProgress: number;
      if (progress < 0.2) {
        easedProgress = (progress / 0.2) * 0.14;
      } else if (progress < 0.75) {
        easedProgress = 0.14 + ((progress - 0.2) / 0.55) * 0.41;
      } else {
        easedProgress = 0.55 + ((progress - 0.75) / 0.25) * 0.45;
      }
      rawSpeed = cfg.startSpeed + (cfg.endSpeed - cfg.startSpeed) * easedProgress;
      rawInterval = cfg.startInterval + (cfg.endInterval - cfg.startInterval) * easedProgress;
      rawDmg = cfg.startDmg + (cfg.endDmg - cfg.startDmg) * easedProgress;
    }

    return {
      dropSpeed: Math.round(rawSpeed * topicMult * flusteredMult * grudgeSpeedMult * 10) / 10,
      spawnInterval: Math.max(1.5, Math.round((rawInterval / Math.max(1.0, topicMult * 0.95)) * (this.bossFlusteredTimer > 0 ? 1.8 : 1.0) * 10) / 10),
      bottomDamage: Math.round(rawDmg * pressingMult),
    };
  }

  public getSpeedTelemetry(): {
    multiplier: number;
    maxMultiplier: number;
    dropSpeed: number;
    heatRatio: number;
    dangerRatio: number;
    lowestBottomY: number;
    isSlowed: boolean;
    isBoosted: boolean;
    isSprint: boolean;
  } {
    const cfg = this.getDifficultyConfig();
    const { dropSpeed } = this.getTierParams();
    const baseStart = Math.max(1, cfg.startSpeed);
    const rawMult = Math.max(0.5, dropSpeed / baseStart);
    const multiplier = Math.round(rawMult * 10) / 10;
    const maxRaw = Math.max(1.2, cfg.endSpeed / baseStart);
    const maxMultiplier = Math.round(maxRaw * 10) / 10;
    const heatRatio =
      this.tutorialStep > 0
        ? 0
        : Math.max(0, Math.min(1, (rawMult - 1.0) / Math.max(0.28, maxRaw - 1.0)));

    const { arenaRect } = this.layout;
    let lowestBottomY = arenaRect.y;
    for (const b of this.banners) {
      if (b.y + b.h > lowestBottomY) {
        lowestBottomY = b.y + b.h;
      }
    }
    const yProg =
      this.banners.length > 0 && arenaRect.h > 1
        ? (lowestBottomY - arenaRect.y) / arenaRect.h
        : 0;
    const dangerRatio =
      this.state === 'PLAYING' &&
      this.overdriveTimer <= 0 &&
      this.tutorialStep === 0 &&
      this.banners.length > 0 &&
      yProg > 0.58
        ? Math.max(0, Math.min(1, (yProg - 0.58) / 0.36))
        : 0;

    const isSlowed = this.bossFlusteredTimer > 0 || this.overdriveTimer > 0;
    const isBoosted = this.bossGrudge > 0;
    const isSprint =
      this.state === 'PLAYING' &&
      !this.isTutorialMatch &&
      this.tutorialStep === 0 &&
      (this.timeLeft <= 15 || (this.difficulty !== 'easy' && this.difficultyTier >= 4));

    return {
      multiplier,
      maxMultiplier,
      dropSpeed,
      heatRatio,
      dangerRatio,
      lowestBottomY,
      isSlowed,
      isBoosted,
      isSprint,
    };
  }

  public getBestStars(diff: 'easy' | 'normal' | 'hell'): number {
    if (diff === 'easy') return this.meta.easyBestStars ?? (this.meta.easyCleared ? 1 : 0);
    if (diff === 'hell') return this.meta.hardBestStars ?? (this.meta.hardCleared ? 1 : 0);
    return this.meta.normalBestStars ?? (this.meta.normalCleared ? 1 : 0);
  }

  public hasSGradeShot(): boolean {
    return this.firedQuotesLog.some((q) => q.grade === 'S' || q.grade === 'SSS');
  }

  public getLiveMatchGoalHud(): {
    litStars: [boolean, boolean, boolean];
    summaryText: string;
    highlightGold: boolean;
  } {
    const targetBosses = this.targetBossCount;
    if (this.difficulty === 'easy') {
      const zeroGrudge = this.grudgeCount === 0;
      const hasWeaknessHit = this.formedWeaknessHitCount >= 1;
      const lit1 = this.shieldsBroken >= 1;
      const lit2 = this.shieldsBroken >= targetBosses && hasWeaknessHit;
      const lit3 = zeroGrudge;
      const grudgeTag = zeroGrudge ? '零话柄' : `话柄${this.grudgeCount}`;
      const wkTag = hasWeaknessHit ? '弱点已中' : '差1弱点';
      return {
        litStars: [lit1, lit2, lit3],
        summaryText: `破${this.shieldsBroken}/${targetBosses}盾 · ${grudgeTag} · ${wkTag}`,
        highlightGold: zeroGrudge && hasWeaknessHit,
      };
    }

    const targetCombo = this.difficulty === 'hell' ? 5 : 4;
    const hasS = this.hasSGradeShot();
    const comboMet = this.maxCombo >= targetCombo;
    const shieldsMet = this.shieldsBroken >= targetBosses;
    const sTag = hasS ? '已拿S' : '冲S';
    const comboTag = comboMet ? `达${targetCombo}连` : `${this.maxCombo}/${targetCombo}连`;
    return {
      litStars: [shieldsMet, hasS, comboMet],
      summaryText: `破${this.shieldsBroken}/${targetBosses}盾 · ${sTag} · ${comboTag}`,
      highlightGold: hasS && comboMet,
    };
  }

  private spawnBanner(customSpec?: LongSentenceSpec, yRatio = 0.03): void {
    if (this.banners.length >= MAX_ACTIVE_BANNERS || this.bossFlusteredTimer > 0) return;

    const cfg = this.getDifficultyConfig();
    let spec: LongSentenceSpec | undefined = customSpec;
    if (!spec) {
      const hasMention = this.banners.some((b) => b.specialKind === 'mention_all');
      const hasRecall = this.banners.some((b) => b.specialKind === 'recalling');
      const hasSpecialBanner = hasMention || hasRecall;
      const mentionUnlockSec = this.difficulty === 'hell' ? 35 : 30;
      const recallUnlockSec = 65;
      const roll = Math.random();
      if (
        cfg.allowMentionAll &&
        this.elapsedSec >= mentionUnlockSec &&
        !hasSpecialBanner &&
        roll < 0.18
      ) {
        spec = MENTION_ALL_SENTENCES[Math.floor(Math.random() * MENTION_ALL_SENTENCES.length)];
      } else if (
        cfg.allowRecall &&
        this.elapsedSec >= recallUnlockSec &&
        !hasSpecialBanner &&
        roll < 0.34
      ) {
        spec = RECALL_BOMB_SENTENCES[Math.floor(Math.random() * RECALL_BOMB_SENTENCES.length)];
      } else {
        spec = this.nextSentenceSpec();
      }
      const isPressing = this.endurance / this.maxEndurance < 0.4;
      const quotePool = isPressing
        ? BOSS_PRESSING_QUOTES
        : this.bossFlusteredTimer > 0 || this.bossStutterTimer > 0
        ? BOSS_FLUSTERED_QUOTES
        : this.bossQuotePool.length > 0
        ? this.bossQuotePool
        : BOSS_DISPATCH_QUOTES;
      this.bossQuote = this.pickRandomBossQuote(quotePool, this.bossQuote);
    }

    const specialKind: BannerSpecialKind = spec.specialKind ?? 'normal';
    const { arenaRect, scale } = this.layout;
    const { dropSpeed, bottomDamage } = this.getTierParams();
    const topic = this.getActiveTopic();
    const isEasy = this.difficulty === 'easy';
    const inFridayLate = Boolean(topic?.fridayRush && !isEasy && this.elapsedSec >= this.matchDurationSec / 3);
    const inFridayAct3 = Boolean(topic?.fridayRush && !isEasy && this.elapsedSec >= (this.matchDurationSec * 2) / 3);
    const inFridayEasyLate = Boolean(topic?.fridayRush && isEasy && this.elapsedSec >= this.matchDurationSec * 0.5);
    const fridayPunctOpenSec = Math.round(this.matchDurationSec * 0.75);
    const fridayRushWindowSec = Math.max(15, this.matchDurationSec - fridayPunctOpenSec);

    // 周五五点半：困难档前75%时长无标点(末25%大爆发)；标准档第3幕(后1/3时长)标点翻倍；新手档后半程小增1个标点
    let rawTokens = [...spec.tokens];
    if (this.tutorialStep === 0) {
      if (this.difficulty === 'hell' && topic?.fridayRush) {
        if (this.elapsedSec < fridayPunctOpenSec) {
          rawTokens = rawTokens.filter((t) => !['，', '。', '！', '？'].includes(t));
        } else {
          if (!this.fridayFloodAnnounced) {
            this.fridayFloodAnnounced = true;
            this.showToast(`最后${fridayRushWindowSec}秒下班冲刺！标点全线涌入！`, '#F59E0B', 2.8, 'bolt');
            this.spawnCallout(
              this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
              this.layout.arenaRect.y + 50 * this.layout.scale,
              '标点大爆发！',
              `最后${fridayRushWindowSec}秒冲刺`,
              '#F59E0B',
              true,
              'bolt'
            );
          }
          const punctCount = rawTokens.filter((t) => ['，', '。', '！', '？'].includes(t)).length;
          const extraPunct = Math.max(3, 4 - punctCount);
          for (let p = 0; p < extraPunct; p++) {
            rawTokens.push(Math.random() < 0.65 ? '！' : '？');
          }
        }
      } else if (inFridayAct3) {
        const punctCount = rawTokens.filter((t) => ['，', '。', '！', '？'].includes(t)).length;
        const extraTotal = Math.max(2, punctCount);
        for (let p = 0; p < extraTotal; p++) {
          rawTokens.push(Math.random() < 0.72 ? '！' : '？');
        }
      } else if (inFridayEasyLate) {
        rawTokens.push(Math.random() < 0.72 ? '！' : '？');
      }
    }

    // Merge curated 2-character workplace hotwords (e.g. 加班 / 画饼 / 背锅 / 搞定 / 裁员) into wider compound tiles!
    const mergedSpecs = mergeCompoundTokens(rawTokens, spec!.keywords);

    // Gold tile ("金字") rule: 画饼大会 dramatically boosts gold tile appearance (up to 2 gold tiles)
    const chosenGoldSet = new Set<number>();
    const goldCandidates: number[] = [];
    const fallbackCandidates: number[] = [];
    mergedSpecs.forEach((item, idx) => {
      const isPunct = ['，', '。', '！', '？'].includes(item.text);
      if (!isPunct) {
        fallbackCandidates.push(idx);
        if (item.isKeywordHint) {
          goldCandidates.push(idx);
        }
      }
    });

    const goldPool = goldCandidates.length > 0 ? goldCandidates : fallbackCandidates;
    const goldChance = topic?.goldRule ? 0.85 : inFridayLate ? 0.45 : 0.28;
    const minInterval = topic?.goldRule ? 0 : inFridayLate ? 1 : 2;
    const canTriggerGold = this.bannersSinceGold >= minInterval && goldPool.length > 0;
    const shouldTriggerGold =
      canTriggerGold && (this.bannersSinceGold >= 4 || Math.random() < goldChance);

    if (this.isTutorialMatch && this.tutorialStep >= 4) {
      mergedSpecs.forEach((item, idx) => {
        const isPunct = ['，', '。', '！', '？'].includes(item.text);
        if (!isPunct && item.isKeywordHint) {
          chosenGoldSet.add(idx);
        }
      });
    } else if (shouldTriggerGold) {
      const pick1 = goldPool[Math.floor(Math.random() * goldPool.length)];
      chosenGoldSet.add(pick1);
      if (topic?.goldRule && fallbackCandidates.length > 1 && Math.random() < 0.55) {
        const extraPool = fallbackCandidates.filter((idx) => idx !== pick1);
        if (extraPool.length > 0) {
          chosenGoldSet.add(extraPool[Math.floor(Math.random() * extraPool.length)]);
        }
      }
      this.bannersSinceGold = 0;
    } else {
      this.bannersSinceGold += 1;
    }

    // 画饼大会 (Hell mode): 1 gold token is a fake pie (假饼) with backfire potential!
    const fakeGoldSet = new Set<number>();
    if (topic?.id === 'pie' && this.difficulty === 'hell' && this.tutorialStep === 0) {
      if (chosenGoldSet.size > 0) {
        const arr = Array.from(chosenGoldSet);
        const fakeIdx = arr[Math.floor(Math.random() * arr.length)];
        fakeGoldSet.add(fakeIdx);
      } else if (goldPool.length > 0) {
        const fakeIdx = goldPool[Math.floor(Math.random() * goldPool.length)];
        chosenGoldSet.add(fakeIdx);
        fakeGoldSet.add(fakeIdx);
      }
    }

    const inOverdrive = this.overdriveTimer > 0;
    // Streamlined garbled interference (Hard mode Wave 4+ or >=75s only, max 1 tile at 45% chance; never garble compound hotwords)
    const garbledSet = new Set<number>();
    const garbledActive = this.bossWaveIndex >= 3 || this.elapsedSec >= 75;
    if (cfg.allowGarbled && garbledActive && !inOverdrive && this.tutorialStep === 0 && specialKind === 'normal') {
      const garbleCandidates = mergedSpecs
        .map((item, idx) => ({ item, idx }))
        .filter(
          ({ item, idx }) =>
            !item.isCompound &&
            !['，', '。', '！', '？', '不'].includes(item.text) &&
            !chosenGoldSet.has(idx) &&
            !item.isKeywordHint
        );
      if (garbleCandidates.length > 0 && Math.random() < 0.45) {
        const g1 = garbleCandidates[Math.floor(Math.random() * garbleCandidates.length)];
        garbledSet.add(g1.idx);
      }
    }

    const tokens: BannerToken[] = mergedSpecs.map((item, idx) => {
      const text = item.text;
      const isPunct = ['，', '。', '！', '？'].includes(text);
      const isGarbled = garbledSet.has(idx);
      const isFakeGold = fakeGoldSet.has(idx);
      const isKeyword = !isGarbled && ((inOverdrive && !isPunct) || chosenGoldSet.has(idx));
      return {
        id: this.nextEntityId++,
        text,
        posTag: classifyCharPos(text),
        specialFunc: classifyTokenFunc(text),
        isPunct,
        isKeyword,
        isFakeGold,
        isGarbled,
        isCompound: item.isCompound,
        removed: false,
        picked: false,
        row: 0,
        col: idx,
        localX: 0,
        localY: 0,
        w: 36 * scale,
        h: 36 * scale,
        shakeTimer: 0,
        gildedAnim: 0,
        sourceSentence: spec!.fullText,
      };
    });

    const nonPureVerbCount = tokens.filter(
      (t) => !(t.posTag === 'VERB' && classifySpeakerSide(t.text) === 'neutral')
    ).length;
    const baseThreshold = nonPureVerbCount >= 3 ? 3 : Math.max(2, nonPureVerbCount);
    const gildThreshold = this.hasRunPerk('fast_gild') ? 2 : baseThreshold;

    const isRecalling = specialKind === 'recalling';
    const slideFromDesk = !customSpec && this.tutorialStep === 0 && yRatio <= 0.05;
    const initialY = slideFromDesk
      ? Math.round(arenaRect.y - 24 * scale)
      : Math.round(arenaRect.y + arenaRect.h * yRatio);
    const banner: SentenceBanner = {
      id: this.nextEntityId++,
      fullText: spec.fullText,
      chatTag: spec.chatTag ?? `${this.bossName} · 工作大群`,
      specialKind,
      tokens,
      x: arenaRect.x + 10 * scale,
      y: initialY,
      w: arenaRect.w - 20 * scale,
      h: 96 * scale,
      headerH: Math.round(22 * scale),
      rowCount: 2,
      rowHeights: [],
      rowWidths: [],
      vx: 0,
      // Brisk launch out from under Boss's desk apron eases smoothly into steady looming descent
      vy:
        dropSpeed *
        scale *
        (specialKind === 'mention_all'
          ? 2.4
          : isRecalling
          ? 1.5
          : slideFromDesk
          ? 3.1
          : 1.9),
      splitSlowFactor: 1.0,
      freezeTimer: 0,
      recallTimer: isRecalling ? 4.0 : 0,
      maxRecallTimer: isRecalling ? 4.0 : 0,
      baseDamage: specialKind === 'mention_all' ? bottomDamage + 6 : bottomDamage,
      slicedCount: 0,
      pickedCount: 0,
      hitFlash: 0,
      slowTimer: 0,
      spawnAnim: 1.0,
      swayPhase: Math.random() * Math.PI * 2,
      gildThreshold,
      gildProgress: 0,
      gildedBySlice: false,
    };

    this.layoutBannerTokens(banner);

    // Avoid overlapping top of another recently spawned chat message
    let highestTop = Infinity;
    for (const other of this.banners) {
      highestTop = Math.min(highestTop, other.y);
    }
    if (highestTop < banner.y + banner.h + 14 * scale) {
      const shiftedY = highestTop - banner.h - 14 * scale;
      if (shiftedY < arenaRect.y - 28 * scale && !customSpec && this.banners.length > 0) {
        return;
      }
      banner.y = Math.max(arenaRect.y - 28 * scale, shiftedY);
    }

    this.banners.push(banner);

    // Top-desk dispatch micro-dust linking top Boss desk -> falling sentence card
    const dispatchCx = banner.x + banner.w * 0.5;
    const dispatchColor =
      specialKind === 'mention_all' ? '#FB7185' : specialKind === 'recalling' ? '#FBBF24' : '#38BDF8';
    for (let m = 0; m < 5; m++) {
      this.emitMote(
        dispatchCx + (Math.random() - 0.5) * 44 * scale,
        arenaRect.y + 4 * scale,
        (Math.random() - 0.5) * 48 * scale,
        (48 + Math.random() * 52) * scale,
        dispatchColor,
        (2.4 + Math.random() * 1.8) * scale,
        0.34 + Math.random() * 0.14
      );
    }

    if (specialKind === 'mention_all') {
      this.bridge.playSound('phase_shift');
      this.spawnCallout(
        arenaRect.x + arenaRect.w * 0.5,
        Math.max(arenaRect.y + 28 * scale, banner.y + banner.h * 0.5),
        '@全体成员 急催来袭！',
        '极速坠落 · 优先切碎！',
        '#EF4444',
        false,
        'siren'
      );
    } else if (specialKind === 'recalling') {
      this.bridge.playSound('phase_shift');
      this.spawnCallout(
        arenaRect.x + arenaRect.w * 0.5,
        Math.max(arenaRect.y + 28 * scale, banner.y + banner.h * 0.5),
        '老板正在撤回！4s 倒计时',
        '快抢在自爆前切光或提取！',
        '#F59E0B',
        false,
        'warning'
      );
    }
  }

  private layoutBannerTokens(banner: SentenceBanner, targetCenterX?: number): void {
    const { arenaRect, scale } = this.layout;
    const maxCardW = arenaRect.w - 18 * scale;
    const headerH = Math.round(22 * scale);
    const padX = Math.round(10 * scale);
    const padTop = Math.round(8 * scale);
    const padBot = Math.round(10 * scale);
    const gapX = Math.round(3.5 * scale);
    const gapY = Math.round(6 * scale);

    // Prefer splitting cleanly at clause comma '，' into 2 crisp work-chat rows
    const commaIdx = banner.tokens.findIndex((t) => t.text === '，');
    let rows: number[][] = [];
    if (commaIdx > 0 && commaIdx < banner.tokens.length - 1) {
      const r1: number[] = [];
      const r2: number[] = [];
      for (let i = 0; i < banner.tokens.length; i++) {
        if (i <= commaIdx) r1.push(i);
        else r2.push(i);
      }
      if (r1.length <= 10 && r2.length <= 10) {
        rows = [r1, r2];
      }
    }

    // Fallback: balanced split across 2 rows (max 10 tiles per row)
    if (rows.length === 0) {
      if (banner.tokens.length <= 7) {
        rows = [banner.tokens.map((_, i) => i)];
      } else {
        const splitAt = Math.ceil(banner.tokens.length / 2);
        rows = [
          banner.tokens.slice(0, splitAt).map((_, i) => i),
          banner.tokens.slice(splitAt).map((_, i) => splitAt + i),
        ].filter((r) => r.length > 0);
      }
    }

    const tokenWeight = (idx: number): number =>
      banner.tokens[idx].text.length >= 2 ? 1.62 : 1.0;
    let unitW = Math.round(31 * scale);
    for (let r = 0; r < rows.length; r++) {
      const idxs = rows[r];
      const totalUnits = idxs.reduce((acc, idx) => acc + tokenWeight(idx), 0);
      const avail = maxCardW - padX * 2 - Math.max(0, idxs.length - 1) * gapX;
      const fit = Math.floor(avail / Math.max(1, totalUnits));
      if (fit < unitW) unitW = fit;
    }
    unitW = Math.max(Math.round(21 * scale), unitW);
    const tileH = Math.round(Math.max(36 * scale, unitW * 1.24));

    const tokenWidths = banner.tokens.map((tok) =>
      Math.round(unitW * (tok.text.length >= 2 ? 1.62 : 1.0))
    );
    const rowWidths = rows.map(
      (r) =>
        r.reduce((acc, idx) => acc + tokenWidths[idx], 0) +
        Math.max(0, r.length - 1) * gapX
    );
    const maxRowContentW = Math.max(...rowWidths, Math.round(92 * scale));
    const minCardW = banner.tokens.length <= 7 ? Math.round(128 * scale) : Math.round(236 * scale);
    const cardW = Math.min(maxCardW, Math.max(maxRowContentW + padX * 2, minCardW));
    const bodyH = padTop + rows.length * tileH + Math.max(0, rows.length - 1) * gapY + padBot;

    banner.headerH = headerH;
    banner.rowCount = rows.length;
    banner.rowWidths = rowWidths;
    banner.rowHeights = rows.map(() => tileH);
    banner.w = Math.round(cardW);
    banner.h = Math.round(headerH + bodyH);

    // Position cleanly inside arena (respecting split fragment target center if provided)
    const desiredCenter = targetCenterX ?? arenaRect.x + arenaRect.w * 0.5;
    const minX = arenaRect.x + 6 * scale;
    const maxX = Math.max(minX, arenaRect.x + arenaRect.w - banner.w - 6 * scale);
    banner.x = Math.round(Math.max(minX, Math.min(maxX, desiredCenter - banner.w * 0.5)));

    let yCursor = headerH + padTop;
    for (let r = 0; r < rows.length; r++) {
      const idxs = rows[r];
      const rw = rowWidths[r];
      let xCursor = Math.round((banner.w - rw) * 0.5);
      for (let c = 0; c < idxs.length; c++) {
        const idx = idxs[c];
        const tok = banner.tokens[idx];
        const tw = tokenWidths[idx];
        tok.row = r;
        tok.col = c;
        tok.w = tw;
        tok.h = tileH;
        tok.localX = xCursor;
        tok.localY = yCursor;
        xCursor += tw + gapX;
      }
      yCursor += tileH + gapY;
    }
  }

  private relayoutActiveBanners(): void {
    for (const b of this.banners) {
      this.layoutBannerTokens(b, b.x + b.w * 0.5);
    }
  }

  public showToast(
    text: string,
    color = '#1E293B',
    duration = 2.0,
    icon: VectorIconKind | null = null
  ): void {
    this.toastText = text;
    this.toastIcon = icon;
    this.toastColor = color;
    this.toastTimer = duration;
  }

  public update(rawDt: number): void {
    const dt = Math.max(0, Math.min(0.05, rawDt));

    if (this.adAwaitingExternal) {
      return;
    }

    if (this.adSession) {
      this.totalTime += dt;
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.buttonRipple) {
        this.buttonRipple.timer += dt;
        if (this.buttonRipple.timer >= this.buttonRipple.duration) {
          this.buttonRipple = null;
        }
      }
      if (this.adSession.phase === 'playing') {
        this.adSession.timer += dt;
        if (this.adSession.timer >= this.adSession.duration) {
          const { placement, returnState } = this.adSession;
          this.adSession = null;
          this.applyRewardedAdGrant(placement, returnState);
        }
      }
      return;
    }

    // Strictly freeze ALL gameplay, falling words, timers, and animations when paused
    if (this.state === 'PAUSED') {
      if (this.buttonRipple) {
        this.buttonRipple.timer += dt;
        if (this.buttonRipple.timer >= this.buttonRipple.duration) {
          this.buttonRipple = null;
        }
      }
      return;
    }

    // Strictly halt falling-word updates and match logic while in INIT or LOBBY
    if (this.state === 'INIT' || this.state === 'LOBBY') {
      this.totalTime += dt;
      if (this.state === 'LOBBY') {
        if (this.quoteWallReopenGuardTimer > 0) {
          this.quoteWallReopenGuardTimer = Math.max(0, this.quoteWallReopenGuardTimer - dt);
        }
        this.lobbyQuoteTimer += dt;
        if (this.lobbyQuotePop > 0) {
          this.lobbyQuotePop = Math.max(0, this.lobbyQuotePop - dt * 4);
        }
        if (this.lobbyQuoteTimer >= 3.6) {
          this.rotateLobbyQuote();
        }
      }
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.buttonRipple) {
        this.buttonRipple.timer += dt;
        if (this.buttonRipple.timer >= this.buttonRipple.duration) {
          this.buttonRipple = null;
        }
      }
      return;
    }

    this.totalTime += dt;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      // Freeze falling banners and projectiles during hitstop for comic impact
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      return;
    }

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 26);
    if (this.enduranceHitFlash > 0) this.enduranceHitFlash = Math.max(0, this.enduranceHitFlash - dt * 3.5);
    if (this.bossKnockback > 0) this.bossKnockback = Math.max(0, this.bossKnockback - dt * 2.4);
    if (this.deskShakeTimer > 0) this.deskShakeTimer = Math.max(0, this.deskShakeTimer - dt);
    if (this.cyberGlitchTimer > 0) this.cyberGlitchTimer = Math.max(0, this.cyberGlitchTimer - dt);
    if (this.lockedSlotShakeTimer > 0) this.lockedSlotShakeTimer = Math.max(0, this.lockedSlotShakeTimer - dt);
    if (this.bossHitTimer > 0) {
      this.bossHitTimer = Math.max(0, this.bossHitTimer - dt);
      if (this.bossHitTimer === 0 && this.state === 'PLAYING') {
        this.bossMood = 'angry';
      }
    }

    if (this.buttonRipple) {
      this.buttonRipple.timer += dt;
      if (this.buttonRipple.timer >= this.buttonRipple.duration) {
        this.buttonRipple = null;
      }
    }

    this.updateVisualEffects(dt);

    if (this.state === 'SETTLEMENT') {
      return;
    }

    if (this.state === 'PERK_DRAFT') {
      this.perkDraftAnim = Math.min(1, this.perkDraftAnim + dt * 4.2);
      return;
    }

    if (this.state === 'COUNTDOWN') {
      this.countdownTimer = Math.max(0, this.countdownTimer - dt);
      const digit = Math.ceil(this.countdownTimer);
      const acx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
      const acy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.46;
      if (digit >= 1 && digit < this.lastCountdownDigit) {
        this.lastCountdownDigit = digit;
        this.bridge.playSound('countdown_tick');
        this.emitRing(
          acx,
          acy,
          digit === 2 ? '#FACC15' : '#FF2A85',
          95 * this.layout.scale
        );
      }
      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.prePauseState = 'PLAYING';
        this.state = 'PLAYING';
        this.bridge.playSound('countdown_go');
        this.syncBgm();
        this.spawnBanner(this.tutorialStep > 0 ? TUTORIAL_SENTENCE : this.nextSentenceSpec(), 0.14);
        this.emitRing(acx, acy, '#00F5D4', 135 * this.layout.scale);
        this.spawnCallout(
          acx,
          acy,
          this.tutorialStep > 0 ? '轻松教学 · 第1波！' : '开撕！！',
          this.tutorialStep > 0 ? '3步学会拆词破盾' : '反击老板正式开始',
          '#00F5D4',
          true,
          'burst'
        );
        if (this.tutorialStep === 0) {
          const modeTip =
            this.difficulty === 'easy'
              ? '轻松档：前20s稳起、后40s提速至1.3× · 三星：破2盾+零话柄+弱点命中'
              : this.difficulty === 'hell'
              ? '困难档：全5波隐藏弱点（命中限时显形2s），第3波起外格锁/乱码上阵！'
              : '标准档：首波明牌 · 第2波起隐藏弱点，15s后进加速坡，未成句回血提速！';
          this.showToast(modeTip, '#1E293B', 3.2);
        }
      }
      return;
    }

    this.enduranceTrail += (this.endurance - this.enduranceTrail) * Math.min(1, dt * 8);
    this.bossShieldTrail += (this.bossShield - this.bossShieldTrail) * Math.min(1, dt * 9);
    if (this.offWorkCelebrationTimer > 0) {
      this.offWorkCelebrationTimer = Math.max(0, this.offWorkCelebrationTimer - dt);
    }

    // 1.5s Shield Break Celebration (ongoing cyberpunk crackling arcs & glitch sparks)
    if (this.state === 'SHIELD_BREAK') {
      this.shieldBreakTimer -= dt;
      this.shieldBreakSparkAccum += dt;
      if (this.shieldBreakSparkAccum >= 0.16) {
        this.shieldBreakSparkAccum = 0;
        const sx = this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * (0.2 + Math.random() * 0.6);
        const sy = this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h * (0.2 + Math.random() * 0.6);
        const bx = this.layout.bossRect.x + this.layout.bossRect.w * (0.25 + Math.random() * 0.5);
        const by = this.layout.bossRect.y + this.layout.bossRect.h * (0.25 + Math.random() * 0.5);
        this.emitCyberBurst(sx, sy, 'hit');
        this.emitRing(bx, by, Math.random() < 0.5 ? '#00F5D4' : '#FF2A85', 52 * this.layout.scale);
      }
      if (this.shieldBreakTimer <= 0) {
        if (this.timeLeft <= 0) {
          if (this.shieldsBroken >= this.targetBossCount) {
            this.startBossBlowout();
          } else {
            this.finishMatch('overtime_fail');
          }
        } else if (!this.isTutorialMatch && this.bossWaveIndex + 1 < this.targetBossCount) {
          this.openPerkDraft();
        } else {
          this.advanceBossWave();
          this.state = 'PLAYING';
        }
      }
      return;
    }

    // 2.05s Full-Screen Aha Moment: First Inverted Retort hitting Boss weakness ("原来顺序就是武器！")
    if (this.state === 'AHA_REVERSAL' && this.ahaSession) {
      const aha = this.ahaSession;
      aha.timer += dt;

      if (aha.timer >= 0.62 && aha.phaseTriggered < 2) {
        aha.phaseTriggered = 2;
        this.cameraShake = 11;
        this.cyberGlitchTimer = 0.42;
        this.bridge.playSound('weakness_reveal');
        this.bridge.playSound('fire_ultimate');
        this.bridge.vibrate('medium');
        const cx = this.layout.stage.x + this.layout.stage.w * 0.5;
        const cy = this.layout.stage.y + this.layout.stage.h * 0.36;
        this.emitRing(cx, cy, '#00F5D4', 110 * this.layout.scale);
        this.emitParticles(cx, cy, '#FDE047', 18, 'spark');
      }

      if (aha.timer >= 1.28 && aha.phaseTriggered < 3) {
        aha.phaseTriggered = 3;
        this.bossMood = 'shocked';
        this.bossKnockback = 0.9;
        this.deskShakeTimer = 0.6;
        this.cameraShake = 15;
        this.cyberGlitchTimer = 0.55;
        this.bridge.playSound('shield_block');
        this.bridge.vibrate('heavy');
        const cx = this.layout.stage.x + this.layout.stage.w * 0.5;
        const cy = this.layout.stage.y + this.layout.stage.h * 0.65;
        this.emitCyberBurst(cx, cy, 'heavy');
      }

      if (aha.timer >= aha.duration) {
        const pending = aha.pendingProjectile;
        this.ahaSession = null;
        this.state = 'PLAYING';
        this.bossFlusteredTimer = Math.max(this.bossFlusteredTimer, 2.5);
        this.bossStutterTimer = Math.max(this.bossStutterTimer, 2.8);
        this.resolveProjectileHit(pending, true);
        if (this.state === 'PLAYING') {
          this.bossQuote = '“你、你别过来…怎么话反过来了？！”';
        }
        this.syncBgm();
      }
      return;
    }

    // Boss Defeat Climax Dialogue ("你什么意思？" -> "字面意思。" -> Boss Anger Explosion -> Settlement)
    if (this.state === 'BOSS_BLOWOUT') {
      this.blowoutTimer += dt;
      if (this.blowoutTimer < 1.45) {
        this.bossMood = 'angry';
      } else if (this.blowoutTimer < 2.85) {
        this.bossMood = 'shocked';
        if (this.blowoutPhaseTriggered < 2) {
          this.blowoutPhaseTriggered = 2;
          this.cameraShake = 11;
          this.bossKnockback = 0.7;
          this.deskShakeTimer = 0.45;
          this.cyberGlitchTimer = 0.55;
          this.bridge.playSound('fire_ultimate');
          this.bridge.vibrate('medium');
          const cx = this.layout.bossRect.x + this.layout.bossRect.w * 0.5;
          const cy = this.layout.bossRect.y + this.layout.bossRect.h * 0.55;
          this.emitCyberBurst(cx, cy, 'heavy');
          this.emitParticles(cx, cy, '#FACC15', 16, 'spark');
        }
      } else if (this.blowoutTimer < 4.45) {
        this.bossMood = 'dizzy';
        if (this.blowoutPhaseTriggered < 3) {
          this.blowoutPhaseTriggered = 3;
          this.cameraShake = 22;
          this.bossKnockback = 1.0;
          this.deskShakeTimer = 0.85;
          this.cyberGlitchTimer = 1.1;
          this.bossHitTimer = 0.6;
          this.bridge.playSound('victory');
          this.bridge.playSound('shield_block');
          this.bridge.vibrate('heavy');
          const cx = this.layout.bossRect.x + this.layout.bossRect.w * 0.5;
          const cy = this.layout.bossRect.y + this.layout.bossRect.h * 0.45;
          this.emitCyberBurst(cx, cy, 'shield_break');
          this.emitParticles(cx, cy, '#EF4444', 24, 'spark');
          this.emitParticles(cx, cy, '#FDE047', 18, 'shard');
          this.emitParticles(cx, cy, '#FFFFFF', 14, 'spark');
        }
      } else {
        this.finishMatch('victory');
      }
      return;
    }

    // Overdrive ("摸鱼爆发态") slow-motion pause state
    const inOverdrive = this.overdriveTimer > 0;
    if (inOverdrive) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      this.rebelEnergy = (this.overdriveTimer / 3.0) * 100;
      if (this.overdriveTimer <= 0) {
        this.rebelEnergy = 0;
        this.syncBgm();
        this.showToast('摸鱼时刻结束 · 继续迎战！', '#475569', 1.6);
      }
    }

    if (this.bossFlusteredTimer > 0) {
      this.bossFlusteredTimer = Math.max(0, this.bossFlusteredTimer - dt);
    }
    if (this.bossStutterTimer > 0) {
      this.bossStutterTimer = Math.max(0, this.bossStutterTimer - dt);
    }
    if (this.weaknessRevealTimer > 0) {
      this.weaknessRevealTimer = Math.max(0, this.weaknessRevealTimer - dt);
      const shouldRehideWeakness =
        this.difficulty === 'hell' ||
        (this.difficulty === 'normal' && this.bossWaveIndex >= 1);
      if (
        this.weaknessRevealTimer <= 0 &&
        !this.hardAssistUsed &&
        this.bossShield > 0 &&
        shouldRehideWeakness
      ) {
        this.bossWeaknessRevealed = false;
        const curWave =
          this.matchBossQueue[this.bossWaveIndex % Math.max(1, this.matchBossQueue.length)] ??
          BOSS_WAVES[0];
        this.bossQuotePool = this.buildBossQuotePool(curWave, false);
      }
    }

    // Match clock & 4-tier pacing (paused during Easy tutorial, 0.25x during Overdrive)
    const inTutorial = this.tutorialStep > 0;
    const clockDt = inTutorial ? 0 : inOverdrive ? dt * 0.25 : dt;
    this.elapsedSec += clockDt;
    this.timeLeft = Math.max(0, this.timeLeft - clockDt);
    const newTier = Math.min(
      4,
      Math.floor((this.elapsedSec / Math.max(1, this.matchDurationSec)) * 4) + 1
    );
    if (this.speedGaugePulse > 0) {
      this.speedGaugePulse = Math.max(0, this.speedGaugePulse - dt * 2.2);
    }

    if (
      this.difficulty === 'easy' &&
      !inTutorial &&
      !this.easyAccelAnnounced &&
      this.elapsedSec >= 20
    ) {
      this.easyAccelAnnounced = true;
      this.speedGaugePulse = 1;
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + 38 * this.layout.scale,
        '后程微提速：顶住别压底！',
        '最后 40 秒节奏加快至 ×1.3',
        '#FDE047',
        false,
        'bolt'
      );
      this.bridge.playSound('phase_shift');
    }
    if (
      this.difficulty === 'normal' &&
      !inTutorial &&
      !this.normalAccelAnnounced &&
      this.elapsedSec >= 30
    ) {
      this.normalAccelAnnounced = true;
      this.speedGaugePulse = 1;
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + 38 * this.layout.scale,
        '加速坡开启 · 节奏攀升！',
        '下落速度与投放密度同步提速 → ×1.9',
        '#FB923C',
        false,
        'bolt'
      );
      this.bridge.playSound('phase_shift');
    }
    if (newTier > this.difficultyTier) {
      this.difficultyTier = newTier;
      this.syncBgm();
      if (this.difficulty !== 'easy') {
        this.speedGaugePulse = 1;
        const tierMsgs: { text: string; icon?: VectorIconKind }[] = [
          { text: '' },
          { text: '' },
          { text: '派活提速：消息掉落加速！', icon: 'bolt' },
          { text: '高压催命：投放密集升级！', icon: 'flame' },
          { text: '终极冲刺：全速反杀！', icon: 'siren' },
        ];
        const msg = tierMsgs[newTier];
        this.spawnCallout(
          this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
          this.layout.arenaRect.y + 38 * this.layout.scale,
          msg.text,
          undefined,
          '#FDE047',
          false,
          msg.icon
        );
        this.bridge.playSound('phase_shift');
      }
    }

    // Spawner (paused during Overdrive or Easy tutorial, with anti-overlap upper-lane check)
    const { arenaRect, scale } = this.layout;
    const { spawnInterval, dropSpeed } = this.getTierParams();
    this.trackScrollOffset += dt * (inOverdrive ? dropSpeed * 0.18 : dropSpeed) * 1.45 * scale;
    if (!inTutorial) {
      const cfgStart = Math.max(1, this.getDifficultyConfig().startSpeed);
      const speedTenths = Math.floor((dropSpeed / cfgStart) * 10);
      if (speedTenths >= this.lastAnnouncedSpeedStep + 2) {
        this.lastAnnouncedSpeedStep = speedTenths;
        this.speedGaugePulse = 1;
      }
    }
    const waitWave1Flight = this.isTutorialMatch && this.bossWaveIndex === 0 && this.projectiles.length > 0;
    if (!inOverdrive && !inTutorial && !waitWave1Flight) {
      this.spawnTimer -= dt;
      if (this.banners.length === 0) {
        this.spawnBanner(undefined, 0.03);
        this.spawnTimer = spawnInterval;
      } else if (this.spawnTimer <= 0) {
        const highestTop = this.banners.reduce((minY, b) => Math.min(minY, b.y), Infinity);
        const requiredClearY = arenaRect.y + Math.round(118 * scale);
        if (highestTop >= requiredClearY) {
          this.spawnBanner(undefined, 0.03);
          this.spawnTimer = spawnInterval;
        } else {
          this.spawnTimer = 0.35;
        }
      }
    } else if (inTutorial && this.banners.length === 0 && this.projectiles.length === 0) {
      this.spawnBanner(this.tutorialStep >= 4 ? TUTORIAL_WAVE2_SENTENCE : TUTORIAL_SENTENCE, 0.08);
    } else if (
      inTutorial &&
      (this.tutorialStep === 2 || this.tutorialStep === 4 || this.tutorialStep === 5) &&
      this.banners.length > 0 &&
      this.projectiles.length === 0
    ) {
      const b0 = this.banners[0];
      const slotHasPureVerb =
        this.sentenceSlots.some((s) => s !== null && s.posTag === 'VERB' && s.speakerSide !== 'boss' && s.speakerSide !== 'self') ||
        this.flyingTiles.some((f) => f.tileData.posTag === 'VERB' && f.tileData.speakerSide !== 'boss' && f.tileData.speakerSide !== 'self');
      const hasAnyPureVerb =
        slotHasPureVerb ||
        b0.tokens.some(
          (tk) => !tk.removed && tk.posTag === 'VERB' && classifySpeakerSide(tk.text) === 'neutral'
        );
      const hasFreezeRequired =
        this.tutorialStep !== 4 || b0.tokens.some((tk) => !tk.removed && (tk.specialFunc === 'freeze' || tk.text === '不'));
      if (!hasAnyPureVerb || !hasFreezeRequired) {
        const tutSpec = this.tutorialStep >= 4 ? TUTORIAL_WAVE2_SENTENCE : TUTORIAL_SENTENCE;
        this.banners = [];
        this.spawnBanner(tutSpec, 0.08);
        this.showToast('教学关键动词缺漏啦，已为你重新派发！', '#38BDF8', 1.8);
      }
    }

    // Update falling sentence banners (frozen during Overdrive, gentle hover/slow-drop during Tutorial!)
    const floorY = arenaRect.y + arenaRect.h - 4;
    const tutorialHoverY = arenaRect.y + Math.max(60 * scale, arenaRect.h * 0.24);
    const wave2TutorialFloorClampY = arenaRect.y + Math.max(120 * scale, arenaRect.h * 0.5);
    const minBannerX = arenaRect.x + 6 * scale;
    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.spawnAnim && b.spawnAnim > 0) {
        b.spawnAnim = Math.max(0, b.spawnAnim - dt * 3.8);
      }
      for (const tok of b.tokens) {
        if (tok.shakeTimer > 0) tok.shakeTimer = Math.max(0, tok.shakeTimer - dt);
        if (tok.cutAnim && tok.cutAnim > 0) tok.cutAnim = Math.max(0, tok.cutAnim - dt * 5.2);
        if (tok.popImpulse && tok.popImpulse > 0) tok.popImpulse = Math.max(0, tok.popImpulse - dt * 6.5);
        if (tok.gildedAnim && tok.gildedAnim > 0) tok.gildedAnim = Math.max(0, tok.gildedAnim - dt * 1.75);
      }

      if (inOverdrive) {
        b.vy = 0;
        b.vx = 0;
        continue;
      }

      if (b.slowTimer > 0) b.slowTimer = Math.max(0, b.slowTimer - dt);
      if (b.freezeTimer > 0) b.freezeTimer = Math.max(0, b.freezeTimer - dt);

      // Horizontal drift after physical chain split
      if (Math.abs(b.vx) > 0.5) {
        b.x += b.vx * dt;
        b.vx *= Math.pow(0.06, dt);
        const maxBannerX = Math.max(minBannerX, arenaRect.x + arenaRect.w - b.w - 6 * scale);
        if (b.x < minBannerX) {
          b.x = minBannerX;
          b.vx = 0;
        } else if (b.x > maxBannerX) {
          b.x = maxBannerX;
          b.vx = 0;
        }
      }

      if (inTutorial) {
        if (this.tutorialStep >= 4) {
          // Wave 2 tutorial: banner actively falls so player experiences frost slow, clamping safely above bottom
          const activeSlow = b.slowTimer > 0 ? 0.55 : 1.0;
          const frostMult = b.freezeTimer > 0 ? 0.28 : 1.0;
          const targetVy = dropSpeed * scale * 0.85 * activeSlow * frostMult * b.splitSlowFactor;
          b.vy += (targetVy - b.vy) * Math.min(1, dt * 7.5);
          const maxSafeY = Math.max(tutorialHoverY, wave2TutorialFloorClampY - b.h);
          if (b.y < maxSafeY) {
            b.y = Math.min(maxSafeY, b.y + Math.max(0, b.vy) * dt);
          } else {
            b.vy = 0;
            b.y = maxSafeY;
          }
        } else {
          if (b.y < tutorialHoverY) {
            b.vy = dropSpeed * scale * 1.1;
            b.y = Math.min(tutorialHoverY, b.y + b.vy * dt);
          } else {
            b.vy = 0;
            b.y = tutorialHoverY;
          }
        }
        continue;
      }

      // 撤回中... 4s countdown bomb
      if (b.specialKind === 'recalling' && b.recallTimer > 0) {
        b.recallTimer = Math.max(0, b.recallTimer - dt);
        if (b.recallTimer <= 0) {
          this.handleRecallBombExplode(b);
          this.banners.splice(i, 1);
          continue;
        }
      }

      // Cutting junk tokens + physical split (-30%) + 【不】 frost slow + subtle looming momentum
      const trimBonus = Math.min(0.32, b.slicedCount * 0.045);
      const activeSlow = b.slowTimer > 0 ? 0.55 : 1.0;
      const frostMult = b.freezeTimer > 0 ? 0.28 : 1.0;
      const specialSpeedMult =
        b.specialKind === 'mention_all' ? 1.72 : b.specialKind === 'recalling' ? 0.85 : 1.0;
      const approachFrac = Math.max(0, Math.min(1, (b.y + b.h - arenaRect.y) / Math.max(1, arenaRect.h)));
      const loomWeightMult = 0.93 + approachFrac * 0.16;
      const targetVy =
        dropSpeed * scale * (1 - trimBonus) * activeSlow * frostMult * b.splitSlowFactor * specialSpeedMult * loomWeightMult;
      const accelRate = b.vy < 0 ? 5.2 : 6.4;
      b.vy += (targetVy - b.vy) * Math.min(1, dt * accelRate);
      b.y += b.vy * dt;
      if (b.vy < 0 && b.y < arenaRect.y + 2 * scale) {
        b.y = arenaRect.y + 2 * scale;
        b.vy = 0;
      }

      // Subtle wake motes trailing behind falling banners
      if (Math.random() < dt * 5.2 && this.particles.length < MAX_PARTICLES - 12) {
        const dropFrac = (b.y + b.h - arenaRect.y) / Math.max(1, arenaRect.h);
        const wakeColor =
          b.freezeTimer > 0
            ? '#BAE6FD'
            : b.specialKind === 'mention_all' || dropFrac >= 0.55
            ? '#FB7185'
            : '#E7CFA0';
        this.emitMote(
          b.x + (0.1 + Math.random() * 0.8) * b.w,
          b.y + 3 * scale,
          (Math.random() - 0.5) * 18 * scale,
          -(14 + Math.random() * 20) * scale,
          wakeColor,
          (1.8 + Math.random() * 1.4) * scale,
          0.36 + Math.random() * 0.16
        );
      }

      if (b.y + b.h >= floorY) {
        this.handleBannerHitBottom(b);
        this.banners.splice(i, 1);
      }
    }

    // Soft anti-overlap spring separation between active falling banners
    if (!inOverdrive && !inTutorial && this.banners.length > 1) {
      const sorted = [...this.banners].sort((a, b) => a.y - b.y);
      const minGap = 12 * scale;
      for (let k = 0; k < sorted.length - 1; k++) {
        const upper = sorted[k];
        const lower = sorted[k + 1];
        const overlap = upper.y + upper.h + minGap - lower.y;
        if (overlap > 0) {
          const pushDown = Math.min(overlap * 0.45, 34 * scale * dt);
          lower.y = Math.min(floorY - lower.h - 2, lower.y + pushDown);
          upper.vy *= Math.max(0.75, 1 - dt * 2.5);
        }
      }
    }

    // Update flying picked tokens (~0.44s expressive Bezier arc across middle stage; never blocks rapid taps)
    for (let i = this.flyingTiles.length - 1; i >= 0; i--) {
      const f = this.flyingTiles[i];
      const prevStep = Math.floor(f.progress * 10);
      f.progress += dt * 2.28;
      const curStep = Math.floor(f.progress * 10);
      if (f.progress < 1 && curStep > prevStep && this.particles.length < MAX_PARTICLES - 6) {
        const t = Math.min(1, f.progress);
        const u = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const cx = f.ctrlX ?? f.hoverX ?? (f.fromX + f.toX) * 0.5;
        const cy = f.ctrlY ?? f.hoverY ?? (f.fromY + f.toY) * 0.5;
        const inv = 1 - u;
        const bx = inv * inv * f.fromX + 2 * inv * u * cx + u * u * f.toX;
        const by = inv * inv * f.fromY + 2 * inv * u * cy + u * u * f.toY;
        this.emitMote(
          bx + (Math.random() - 0.5) * 5 * scale,
          by + (Math.random() - 0.5) * 5 * scale,
          (Math.random() - 0.5) * 24 * scale,
          (Math.random() - 0.5) * 24 * scale,
          f.isKeyword ? '#FDE047' : '#38BDF8',
          (2.2 + Math.random() * 1.4) * scale,
          0.22
        );
      }
      if (f.progress >= 1) {
        this.commitTileToSlot(f.tileData, f.targetSlotIndex);
        this.flyingTiles.splice(i, 1);
      }
    }

    // Update counter-attack projectiles toward Boss
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt * (p.isBigPoster ? 3.5 : 4.5);
      if (p.progress >= 1) {
        this.projectiles.splice(i, 1);
        this.resolveProjectileHit(p);
        if (this.state !== 'PLAYING') {
          break;
        }
      }
    }

    if (this.state !== 'PLAYING') return;

    // End conditions
    if (this.endurance <= 0) {
      this.endurance = 0;
      this.finishMatch('collapse_fail');
    } else if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      if (this.shieldsBroken >= this.targetBossCount) {
        this.startBossBlowout();
      } else {
        this.finishMatch('overtime_fail');
      }
    }
  }

  private updateVisualEffects(dt: number): void {
    for (let i = this.slashTrail.length - 1; i >= 0; i--) {
      this.slashTrail[i].age += dt;
      if (this.slashTrail[i].age >= 0.2) {
        this.slashTrail.splice(i, 1);
      }
    }

    for (let i = this.slashFlashes.length - 1; i >= 0; i--) {
      this.slashFlashes[i].age += dt;
      if (this.slashFlashes[i].age >= this.slashFlashes[i].maxAge) {
        this.slashFlashes.splice(i, 1);
      }
    }

    for (let i = this.splitScraps.length - 1; i >= 0; i--) {
      const s = this.splitScraps[i];
      s.age += dt;
      s.vy += 420 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vRot * dt;
      if (s.age >= s.maxAge) {
        this.splitScraps.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.kind === 'mote') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.18, dt);
        pt.vy = pt.vy * Math.pow(0.18, dt) - 12 * dt;
      } else if (pt.kind === 'glitch_bar' || pt.kind === 'cyber_arc' || pt.kind === 'text') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.25, dt);
        pt.vy *= Math.pow(0.25, dt);
      } else if (pt.kind === 'hex_shard') {
        pt.vy += 110 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
      } else if (pt.kind !== 'ring') {
        pt.vy += 260 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
      }
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      c.x += (c.vx ?? 0) * dt;
      c.y += c.vy * dt;
      c.vy *= 0.94;
      if (c.life >= c.maxLife) {
        this.callouts.splice(i, 1);
      }
    }

    for (const t of this.sentenceSlots) {
      if (!t) continue;
      if (t.popAnim > 0) {
        t.popAnim = Math.max(0, t.popAnim - dt * 5.2);
      }
      if (t.slideOffsetX && Math.abs(t.slideOffsetX) > 0.3) {
        t.slideOffsetX *= Math.pow(0.0004, dt);
      } else if (t.slideOffsetX) {
        t.slideOffsetX = 0;
      }
    }
  }

  private handleBannerHitBottom(b: SentenceBanner): void {
    const remaining = b.tokens.filter((t) => !t.removed).length;
    const ratio = b.tokens.length > 0 ? remaining / b.tokens.length : 1;
    let dmg = Math.max(5, Math.round(b.baseDamage * Math.max(0.28, ratio)));
    if (this.hasRunPerk('thick_skin')) {
      dmg = Math.max(4, Math.round(dmg * 0.75));
    }

    this.endurance = Math.max(0, this.endurance - dmg);
    this.enduranceHitFlash = 1.0;
    if (this.getDifficultyConfig().resetComboOnBottomHit) {
      this.comboCount = 0;
    }
    this.cameraShake = Math.max(this.cameraShake, 7);
    this.bridge.playSound('hit_player');
    this.bridge.vibrate('medium');
    this.syncBgm();

    const cx = b.x + b.w * 0.5;
    const cy = this.layout.arenaRect.y + this.layout.arenaRect.h - 16;
    this.emitParticles(cx, cy, '#EF4444', 12, 'spark');
    this.spawnCallout(cx, cy - 14, `-${dmg} 忍耐度`, '老板话术压顶！', '#EF4444');
    if (this.endurance > 0 && this.endurance / this.maxEndurance < 0.4) {
      this.bossQuote = this.pickRandomBossQuote(BOSS_PRESSING_QUOTES, this.bossQuote);
    }
  }

  private handleRecallBombExplode(b: SentenceBanner): void {
    const dmg = this.hasRunPerk('thick_skin') ? 15 : 20;
    this.endurance = Math.max(0, this.endurance - dmg);
    this.enduranceHitFlash = 1.0;
    this.comboCount = 0;
    this.cameraShake = Math.max(this.cameraShake, 12);
    this.bridge.playSound('hit_player');
    this.bridge.vibrate('heavy');
    this.syncBgm();

    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    this.emitRing(cx, cy, '#EF4444', 90 * this.layout.scale);
    this.emitParticles(cx, cy, '#EF4444', 18, 'spark');
    this.emitParticles(cx, cy, '#FCA5A5', 10, 'shard');
    this.spawnCallout(cx, cy - 10, `-${dmg} 忍耐度`, '消息撤回自爆！', '#EF4444', true, 'siren');
    if (this.endurance > 0 && this.endurance / this.maxEndurance < 0.4) {
      this.bossQuote = this.pickRandomBossQuote(BOSS_PRESSING_QUOTES, this.bossQuote);
    }
  }

  private addRebelEnergy(amount: number): void {
    if (this.overdriveTimer > 0) return;
    const scaledAmount = this.hasRunPerk('rebel_surge') ? Math.round(amount * 1.3) : amount;
    this.rebelEnergy = Math.min(100, this.rebelEnergy + scaledAmount);
    if (this.rebelEnergy >= 100) {
      this.triggerOverdrive();
    }
  }

  private triggerOverdrive(): void {
    this.overdriveTimer = 3.0;
    this.overdriveCount += 1;
    this.rebelEnergy = 100;
    this.cameraShake = Math.max(this.cameraShake, 10);
    this.bridge.playSound('phase_shift');
    this.bridge.playSound('fire_ultimate');
    this.bridge.vibrate('heavy');
    this.syncBgm();

    for (const b of this.banners) {
      b.vy = 0;
      b.vx = 0;
      for (const tok of b.tokens) {
        if (!tok.removed && !tok.isPunct) {
          tok.isKeyword = true;
        }
      }
    }

    const { arenaRect, scale } = this.layout;
    const cx = arenaRect.x + arenaRect.w * 0.5;
    const cy = arenaRect.y + arenaRect.h * 0.35;
    this.emitRing(cx, cy, '#FACC15', 130 * scale);
    this.spawnCallout(cx, cy, '反骨爆发 · 摸鱼时刻！', '全屏暂停 3s · 任意狂切提金词！', '#FDE047', true, 'bolt');
  }

  private advanceBossWave(): void {
    this.bossWaveIndex += 1;
    const queue = this.matchBossQueue.length > 0 ? this.matchBossQueue : BOSS_WAVES;
    const wave = queue[this.bossWaveIndex % queue.length];
    const loopExtra = Math.floor(this.bossWaveIndex / queue.length) * 45;
    const scaledShield = Math.round((wave.maxShield + loopExtra) * this.getDifficultyShieldMult());
    const isTutorialWave2 = this.isTutorialMatch && this.bossWaveIndex === 1;
    const finalMaxShield = isTutorialWave2 ? 165 : scaledShield;
    this.bossVisualId = wave.visualId;
    this.bossName = wave.bossName;
    this.bossStatusHint = isTutorialWave2 ? '第2波教学 · 冰冻与苟住' : wave.statusHint;
    this.bossWeaknessKind = wave.weaknessKind;
    this.bossWeaknessTag = wave.weaknessTag;
    this.probedMissWeaknesses = [];
    this.bossMaxShield = finalMaxShield;
    this.bossShield = this.bossMaxShield;
    this.bossShieldTrail = this.bossMaxShield;
    this.bossMood = 'angry';
    this.bossGrudge = 0;
    this.consecutiveWeaknessHits = 0;
    this.bossFlusteredTimer = 0;
    this.weaknessRevealTimer = 0;

    if (isTutorialWave2) {
      this.banners = [];
      this.flyingTiles = [];
      this.sentenceSlots = [null, null, null, null, null];
      this.activeComboMatch = null;
      this.tutorialStep = 4;
      // Scripted Boss ambush lowers endurance to ~62% so the player visibly experiences 「我·苟住」 healing!
      const ambushTarget = Math.round(this.maxEndurance * 0.62);
      if (this.endurance > ambushTarget) {
        this.enduranceTrail = this.endurance;
        this.endurance = ambushTarget;
        this.enduranceHitFlash = 0.78;
      }
      this.bossQuotePool = this.buildBossQuotePool(wave, this.bossWeaknessRevealed);
      this.bossQuote = this.bossQuotePool[0];
      this.bridge.playSound('phase_shift');
      this.spawnBanner(TUTORIAL_WAVE2_SENTENCE, 0.04);
      this.spawnCallout(
        this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.5,
        this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h + 14,
        `第2波 · ${this.bossName}先手画饼！`,
        '忍耐被压低！先切「不」冰冻，再用【我·苟住】回血！',
        '#38BDF8',
        true,
        'coffee'
      );
      return;
    }

    // Push back / slow low banners on Boss wave swap so Wave 2 never opens with an unfair instant floor hit
    const { arenaRect, scale } = this.layout;
    const safeCapY = arenaRect.y + arenaRect.h * 0.48;
    for (const b of this.banners) {
      if (b.y + b.h > safeCapY) {
        b.y = Math.max(arenaRect.y + 6 * scale, safeCapY - b.h);
      }
      b.slowTimer = Math.max(b.slowTimer, 1.3);
      b.vy = Math.min(b.vy, 12 * scale);
    }
    if (this.difficulty === 'hell') {
      // [PLACEHOLDER] H3: 困难档全5波默认隐藏弱点（广告解锁后永久显形），外格封锁仍按第3/5波推进
      const waveIdx = this.bossWaveIndex;
      const shouldLockOuterSlot = !this.hardSlotLockImmune && (waveIdx === 2 || waveIdx >= 4);
      this.bossWeaknessRevealed = this.hardAssistUsed;
      this.weaknessRevealTimer = 0;
      if (!shouldLockOuterSlot) {
        this.lockedSlotIndex = -1;
      } else {
        const candidates = waveIdx === 2 ? [4] : [3, 4];
        const emptyCandidates = candidates.filter((idx) => !this.sentenceSlots[idx]);
        const pool = emptyCandidates.length > 0 ? emptyCandidates : candidates;
        this.lockedSlotIndex = pool[Math.floor(Math.random() * pool.length)];
        const displaced = this.sentenceSlots[this.lockedSlotIndex];
        if (displaced) {
          this.sentenceSlots[this.lockedSlotIndex] = null;
          const altIdx = this.findFreeSlotIndex();
          if (altIdx !== -1) {
            this.sentenceSlots[altIdx] = displaced;
          }
        }
      }
      this.refreshActiveCombo();
    } else if (this.difficulty === 'normal') {
      // [PLACEHOLDER] N2: 标准档首波常显，第2波起隐藏弱点（命中后重显3秒）
      this.bossWeaknessRevealed = false;
      this.weaknessRevealTimer = 0;
    }
    this.bossQuotePool = this.buildBossQuotePool(wave, this.bossWeaknessRevealed);
    this.bossQuote = this.bossQuotePool[0];
    this.bridge.playSound('phase_shift');
    const waveTag = this.bossWeaknessRevealed ? `[${this.bossWeaknessTag}]` : '[暗语试探]';
    let waveSub = wave.statusHint;
    if (this.difficulty === 'hell') {
      if (this.bossWaveIndex === 1) {
        waveSub = this.hardAssistUsed
          ? '已识破弱点 · 全5格开放'
          : '暗语试探 · 观察口癖试弱点（命中显形 2 秒）';
      } else if (this.bossWaveIndex === 2) {
        waveSub = this.lockedSlotIndex >= 0
          ? `第${this.lockedSlotIndex + 1}格封锁 + 暗语试探（命中显形 2 秒）`
          : '全格已解锁 · 暗语试探（命中显形 2 秒）';
      } else if (this.bossWaveIndex === 3) {
        waveSub = this.hardAssistUsed
          ? '单字乱码登场 · 弱点已识破'
          : '单字乱码登场 + 暗语试探（命中显形 2 秒）';
      } else {
        waveSub = this.lockedSlotIndex >= 0
          ? `终局全开 · 第${this.lockedSlotIndex + 1}格封锁 + 暗语试探`
          : '终局冲刺 · 全格解锁 + 暗语试探';
      }
    } else if (this.difficulty === 'normal') {
      if (this.bossWaveIndex === 1) {
        waveSub = '新规则 · 隐藏弱点（试「动+主+？」倒装，打中重显3秒）';
      } else if (this.bossWaveIndex === 2) {
        waveSub = '弱点已隐藏 · 用叠词或双标点试探（打中重显3秒）';
      } else {
        waveSub = '弱点已隐藏 · 命中弱点即可识破 3 秒';
      }
    }
    this.spawnCallout(
      this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.5,
      this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h + 14,
      `${this.bossName}登场 ${waveTag}`,
      waveSub,
      '#38BDF8',
      false,
      'shield'
    );
  }

  private spawnScrapDebris(
    banner: SentenceBanner,
    tok: BannerToken,
    scrapKind: 'paper' | 'wood' | 'ice',
    slashDx = 1,
    slashDy = 0
  ): void {
    const absX = banner.x + tok.localX;
    const absY = banner.y + tok.localY;
    const leftColor = scrapKind === 'ice' ? '#BAE6FD' : scrapKind === 'wood' ? '#D69F68' : '#F5E0B7';
    const rightColor = scrapKind === 'ice' ? '#7DD3FC' : scrapKind === 'wood' ? '#A46D3A' : '#E6CA98';
    if (this.splitScraps.length > MAX_SCRAPS - 2) {
      this.splitScraps.splice(0, this.splitScraps.length - (MAX_SCRAPS - 2));
    }
    // Split perpendicular to swipe vector + crisp upward pop so torn halves stand out cleanly
    const nx = -slashDy;
    const ny = slashDx;
    const sep = 148 + Math.random() * 52;
    const carry = 44;
    this.splitScraps.push(
      {
        x: absX,
        y: absY,
        w: tok.w * 0.58,
        h: tok.h * 0.9,
        text: tok.text,
        vx: -Math.abs(nx) * sep * 0.72 - 74 + slashDx * carry,
        vy: -Math.abs(ny) * sep * 0.45 - 124 + slashDy * carry * 0.4,
        rot: -0.18,
        vRot: -5.8,
        age: 0,
        maxAge: 0.78,
        color: leftColor,
        kind: scrapKind,
        half: 'left',
      },
      {
        x: absX + tok.w * 0.42,
        y: absY,
        w: tok.w * 0.58,
        h: tok.h * 0.9,
        text: tok.text,
        vx: Math.abs(nx) * sep * 0.72 + 74 + slashDx * carry,
        vy: Math.abs(ny) * sep * 0.28 - 104 + slashDy * carry * 0.4,
        rot: 0.18,
        vRot: 6.0,
        age: 0,
        maxAge: 0.78,
        color: rightColor,
        kind: scrapKind,
        half: 'right',
      }
    );
  }

  private isTutorialProtectedToken(banner: SentenceBanner, tok: BannerToken): boolean {
    if (this.tutorialStep === 4 && (tok.specialFunc === 'freeze' || tok.text === '不')) {
      return true;
    }
    if (
      this.tutorialStep === 1 ||
      this.tutorialStep === 2 ||
      this.tutorialStep === 4 ||
      this.tutorialStep === 5
    ) {
      const isPureVerb = tok.posTag === 'VERB' && classifySpeakerSide(tok.text) === 'neutral';
      if (!isPureVerb) return false;
      const hasVerbInSlot =
        this.sentenceSlots.some((s) => s !== null && s.posTag === 'VERB' && s.speakerSide !== 'boss' && s.speakerSide !== 'self') ||
        this.flyingTiles.some((f) => f.tileData.posTag === 'VERB' && f.tileData.speakerSide !== 'boss' && f.tileData.speakerSide !== 'self');
      const otherPureVerb = banner.tokens.some(
        (other) =>
          other !== tok &&
          !other.removed &&
          other.posTag === 'VERB' &&
          classifySpeakerSide(other.text) === 'neutral'
      );
      if (!hasVerbInSlot && !otherPureVerb) {
        return true;
      }
      if (this.tutorialStep >= 4 && tok.isKeyword) {
        const hasGoldVerbInSlot =
          this.sentenceSlots.some(
            (s) => s !== null && s.posTag === 'VERB' && s.isKeyword && s.speakerSide !== 'boss' && s.speakerSide !== 'self'
          ) ||
          this.flyingTiles.some(
            (f) => f.tileData.posTag === 'VERB' && f.tileData.isKeyword && f.tileData.speakerSide !== 'boss' && f.tileData.speakerSide !== 'self'
          );
        const otherGoldVerb = banner.tokens.some(
          (other) =>
            other !== tok &&
            !other.removed &&
            other.posTag === 'VERB' &&
            other.isKeyword &&
            classifySpeakerSide(other.text) === 'neutral'
        );
        if (!hasGoldVerbInSlot && !otherGoldVerb) {
          return true;
        }
      }
    }
    return false;
  }

  private checkSliceGildTrigger(banner: SentenceBanner): void {
    if (this.tutorialStep > 0 || banner.gildedBySlice) return;
    const threshold = banner.gildThreshold ?? 3;
    const progress = banner.gildProgress ?? 0;
    if (progress < threshold) return;

    const candidates = banner.tokens
      .filter(
        (t) =>
          !t.removed &&
          !t.picked &&
          !t.isGarbled &&
          !t.isKeyword &&
          t.posTag === 'VERB' &&
          classifySpeakerSide(t.text) === 'neutral'
      )
      .sort((a, b) => (b.isCompound ? 1 : 0) - (a.isCompound ? 1 : 0));

    banner.gildedBySlice = true;
    if (candidates.length === 0) return;

    const targets = candidates.slice(0, 2);
    const { scale } = this.layout;
    for (const t of targets) {
      t.isKeyword = true;
      t.isFakeGold = false;
      t.gildedAnim = 1.0;
      t.popImpulse = 1.0;
      const gx = banner.x + t.localX + t.w * 0.5;
      const gy = banner.y + t.localY + t.h * 0.5;
      this.emitRing(gx, gy, '#F59E0B', 42 * scale, 0.34);
      this.emitParticles(gx, gy, '#FDE047', 12, 'spark');
    }
    this.bridge.playSound('unlock');
    this.addMatchScore(45);
    this.addRebelEnergy(8);
    const labelTarget = targets.map((t) => `「${t.text}」`).join('');
    this.spawnCallout(
      banner.x + banner.w * 0.5,
      Math.max(this.layout.arenaRect.y + 22 * scale, banner.y - 6 * scale),
      '精炼镀金！动词升金',
      `${labelTarget} 升级金词 · 暴击大增！`,
      '#F59E0B',
      false,
      'sparkle'
    );
  }

  private shatterNeighborToken(banner: SentenceBanner, tok: BannerToken): void {
    if (tok.removed) return;
    if (this.tutorialStep > 0 && this.isTutorialProtectedToken(banner, tok)) {
      return;
    }
    tok.removed = true;
    tok.picked = false;
    banner.slicedCount += 1;
    banner.gildProgress = (banner.gildProgress ?? 0) + 1;
    this.addMatchScore(24);
    this.addRebelEnergy(4);
    const cx = banner.x + tok.localX + tok.w * 0.5;
    const cy = banner.y + tok.localY + tok.h * 0.5;
    this.spawnScrapDebris(banner, tok, 'wood');
    this.emitParticles(cx, cy, '#FB923C', 6, 'shard');
    this.emitParticles(cx, cy, '#FDE047', 6, 'spark');
  }

  private sliceToken(
    banner: SentenceBanner,
    tok: BannerToken,
    segX1?: number,
    segY1?: number,
    segX2?: number,
    segY2?: number
  ): void {
    // Protect required tutorial tokens during active tutorial steps (allow slicing '不' in Step 4!)
    const isStep4FreezeSlice =
      this.tutorialStep === 4 && (tok.specialFunc === 'freeze' || tok.text === '不');
    if (
      !isStep4FreezeSlice &&
      (this.tutorialStep === 1 || this.tutorialStep === 2 || this.tutorialStep === 4 || this.tutorialStep === 5)
    ) {
      if (this.isTutorialProtectedToken(banner, tok)) {
        tok.shakeTimer = 0.25;
        return;
      }
    }

    const cutIdx = banner.tokens.indexOf(tok);
    tok.removed = true;
    tok.picked = false;
    tok.cutAnim = 1.0;
    banner.slicedCount += 1;
    banner.gildProgress = (banner.gildProgress ?? 0) + 1;
    banner.hitFlash = 1.0;
    banner.slowTimer = Math.max(banner.slowTimer, this.hasRunPerk('fast_gild') ? 1.45 : 0.9);
    // Physical recoil impulse on neighboring surviving tokens
    if (cutIdx > 0 && !banner.tokens[cutIdx - 1].removed) {
      banner.tokens[cutIdx - 1].popImpulse = 1.0;
    }
    if (cutIdx < banner.tokens.length - 1 && !banner.tokens[cutIdx + 1].removed) {
      banner.tokens[cutIdx + 1].popImpulse = 1.0;
    }
    this.addMatchScore(20);
    this.cameraShake = Math.max(this.cameraShake, 2.2);
    this.addRebelEnergy(6);

    if (this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.bridge.playSound('unlock');
      this.refreshActiveCombo();
      this.showToast('废字切碎！点【老板·反杀】+ 橙色【动】字 +【！】反杀！', '#E11D48', 2.4, 'sparkle');
    } else if (isStep4FreezeSlice) {
      this.tutorialStep = 5;
      this.bridge.playSound('unlock');
      this.refreshActiveCombo();
      if (this.activeComboMatch?.kind === 'self_abasement') {
        this.showToast('冰冻生效且太极已就位！快点【甩回去！】回血！', '#0284C7', 2.4, 'sparkle');
      } else {
        this.showToast('冰冻减速生效！点蓝色【我·苟住】+ 金色【干】+【！】回血蓄怒！', '#0284C7', 2.6, 'sparkle');
      }
    }

    if (this.totalTime - this.lastShredSoundTime >= 0.045) {
      this.lastShredSoundTime = this.totalTime;
      this.bridge.playSound('shred');
    }
    this.bridge.vibrate('light');

    const absX = banner.x + tok.localX;
    const absY = banner.y + tok.localY;
    const cx = absX + tok.w * 0.5;
    const cy = absY + tok.h * 0.5;
    const { scale } = this.layout;

    // Razor slash flash across cut token aligned to swipe vector
    let dx = (segX2 ?? cx + 1) - (segX1 ?? cx - 1);
    let dy = (segY2 ?? cy - 1) - (segY1 ?? cy + 1);
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const halfSpan = Math.max(tok.w, tok.h) * 1.15;
    if (this.slashFlashes.length >= MAX_SLASH_FLASHES) {
      this.slashFlashes.shift();
    }
    this.slashFlashes.push({
      x1: cx - dx * halfSpan,
      y1: cy - dy * halfSpan,
      x2: cx + dx * halfSpan,
      y2: cy + dy * halfSpan,
      age: 0,
      maxAge: 0.28,
    });

    const scrapKind: 'paper' | 'wood' | 'ice' =
      tok.specialFunc === 'freeze' ? 'ice' : tok.specialFunc === 'connector' ? 'wood' : 'paper';
    this.spawnScrapDebris(banner, tok, scrapKind, dx, dy);
    this.emitRing(cx, cy, tok.specialFunc === 'freeze' ? '#0284C7' : '#E83E4C', 28 * scale, 0.22);
    this.emitParticles(cx, cy, '#FFFDF7', 8, 'shard');
    this.emitParticles(cx, cy, tok.specialFunc === 'freeze' ? '#38BDF8' : '#E83E4C', 7, 'spark');
    // Directional blade micro-motes along slash vector
    for (let m = 0; m < 5; m++) {
      const sign = m % 2 === 0 ? 1 : -1;
      const spd = (80 + Math.random() * 140) * scale * sign;
      this.emitMote(
        cx + dx * sign * 4 * scale,
        cy + dy * sign * 4 * scale,
        dx * spd + (Math.random() - 0.5) * 32 * scale,
        dy * spd + (Math.random() - 0.5) * 32 * scale,
        tok.specialFunc === 'freeze' ? '#7DD3FC' : '#38BDF8',
        (2.4 + Math.random() * 1.4) * scale,
        0.26 + Math.random() * 0.1,
        '#FFFFFF'
      );
    }

    if (tok.isGarbled && this.tutorialStep === 0) {
      this.addMatchScore(15);
      this.addRebelEnergy(4);
      this.bridge.playSound('garbled_shred');
      this.emitParticles(cx, cy, '#FF2A85', 8, 'spark');
      this.spawnCallout(cx, cy - 14 * scale, '清理乱码 +15', undefined, '#FF2A85', false, 'scissors');
    }

    // 甩锅现场 Topic Rule: slicing pronouns
    const activeTopic = this.getActiveTopic();
    if (activeTopic?.slicePronounBonus && PRONOUN_CHARS.has(tok.text) && this.tutorialStep === 0) {
      if (this.difficulty === 'hell') {
        // 困难档：切下的代词必须入句，否则占槽！
        const targetSlot = this.findFreeSlotIndex(false);
        if (targetSlot !== -1) {
          const r = this.layout.sentenceSlotRects[targetSlot];
          const toX = r ? r.x + r.w * 0.5 : cx;
          const toY = r ? r.y + r.h * 0.5 : cy;
          const { arenaRect } = this.layout;
          const hoverX = cx * 0.45 + toX * 0.55;
          const hoverY = Math.max(cy + 20 * scale, Math.min(arenaRect.y + arenaRect.h - 22 * scale, arenaRect.y + arenaRect.h * 0.68));
          const ctrlX = (cx + toX) * 0.5;
          const ctrlY = Math.min(toY - 30 * scale, Math.max(cy + 26 * scale, (cy + toY) * 0.48));
          this.flyingTiles.push({
            text: tok.text,
            posTag: tok.posTag,
            isKeyword: tok.isKeyword,
            isFakeGold: tok.isFakeGold,
            isPunct: tok.isPunct,
            fromX: cx,
            fromY: cy,
            hoverX,
            hoverY,
            ctrlX,
            ctrlY,
            toX,
            toY,
            progress: 0,
            targetSlotIndex: targetSlot,
            sourceSentence: tok.sourceSentence ?? banner.fullText,
            tileData: {
              id: this.nextEntityId++,
              text: tok.text,
              posTag: tok.posTag,
              isPunct: tok.isPunct,
              isKeyword: tok.isKeyword,
              isFakeGold: tok.isFakeGold,
              popAnim: 1.0,
              slideOffsetX: 0,
              sourceSentence: tok.sourceSentence ?? banner.fullText,
              speakerSide: classifySpeakerSide(tok.text),
            },
          });
          tok.picked = true;
          this.addMatchScore(30);
          this.bridge.playSound('grab');
          this.refreshActiveCombo();
          this.spawnCallout(cx, cy - 20 * scale, `代词占槽「${tok.text}」`, '必须甩出去！', '#C084FC', false, 'bolt');
        } else {
          this.addMatchScore(20);
          this.spawnCallout(cx, cy - 20 * scale, '代词占槽！槽位已满', '必须甩出去！', '#F43F5E', false, 'warning');
        }
      } else {
        this.addMatchScore(50);
        this.addRebelEnergy(8);
        this.emitParticles(cx, cy, '#A855F7', 10, 'spark');
        this.spawnCallout(cx, cy - 18 * scale, `甩锅拆穿「${tok.text}」+50`, '+8 反骨能量', '#C084FC', false, 'bolt');
      }
    }

    // 画饼大会 (Hell mode): 切破假饼反噬扣忍耐度！
    if (tok.isFakeGold && this.difficulty === 'hell') {
      this.endurance = Math.max(0, this.endurance - 8);
      this.bossQuote = '我画的虚饼你也敢乱切？反噬了吧！';
      this.bridge.playSound('garbled_shred');
      this.bridge.vibrate('heavy');
      this.emitParticles(cx, cy, '#EF4444', 16, 'spark');
      this.spawnCallout(cx, cy - 18 * scale, '假饼反噬！-8 忍耐度', '虚饼反咬一口！', '#EF4444', false, 'burst');
    }

    // 画饼大会 Novice mode bonus: slicing real gold keyword tokens teaches "gold is good"
    if (tok.isKeyword && !tok.isFakeGold && this.difficulty === 'easy') {
      this.addMatchScore(60);
      this.addRebelEnergy(10);
      this.emitParticles(cx, cy, '#FDE047', 16, 'spark');
      this.spawnCallout(cx, cy - 14 * scale, '摘金词 +60！', '+10 反骨能量', '#FDE047', false, 'sparkle');
    }

    // Special Functional Token 1: 【！】 Micro-blast + high-energy spark shower
    if (tok.specialFunc === 'blast' || tok.text === '！') {
      this.cameraShake = Math.max(this.cameraShake, 8);
      this.bridge.playSound('fire_formula');
      this.bridge.vibrate('medium');
      this.emitRing(cx, cy, '#FB923C', 68 * scale);
      this.emitRing(cx, cy, '#FDE047', 42 * scale);
      this.emitParticles(cx, cy, '#F97316', 16, 'spark');
      this.emitParticles(cx, cy, '#FDE047', 14, 'spark');
      this.emitParticles(cx, cy, '#FFFFFF', 8, 'spark');
      let blastedCount = 0;
      for (let j = Math.max(0, cutIdx - 2); j <= Math.min(banner.tokens.length - 1, cutIdx + 2); j++) {
        if (j === cutIdx) continue;
        const neighbor = banner.tokens[j];
        if (!neighbor.removed) {
          this.shatterNeighborToken(banner, neighbor);
          blastedCount += 1;
        }
      }
      if (blastedCount > 0) {
        this.spawnCallout(cx, cy - 14 * scale, `爆破震碎 ×${blastedCount}`, undefined, '#FB923C', false, 'burst');
      }
    }

    // Special Functional Token 2: 【不】 Frost ripple slowing banner for 1.5s
    if (tok.specialFunc === 'freeze') {
      banner.freezeTimer = Math.max(banner.freezeTimer, 1.5);
      this.emitRing(cx, cy, '#38BDF8', 76 * scale);
      this.emitParticles(cx, cy, '#BAE6FD', 12, 'spark');
      this.spawnCallout(cx, cy - 14 * scale, '冰冻减速 1.5s', undefined, '#38BDF8', false, 'sparkle');
    }

    // Check if banner is now completely cleared
    if (banner.tokens.every((t) => t.removed)) {
      this.handleBannerCleared(banner, cx, cy, true);
      return;
    }

    // Slice-to-Gild alchemy: slicing waste words refines & gilds surviving pure verbs on this card!
    this.checkSliceGildTrigger(banner);

    // Physical Chain Splitting: slicing punctuation or connector with active tokens on BOTH sides splits banner!
    const canSplit =
      cutIdx > 0 &&
      cutIdx < banner.tokens.length - 1 &&
      (tok.specialFunc === 'connector' || tok.isPunct || tok.specialFunc === 'blast');

    if (canSplit) {
      const leftSlice = banner.tokens.slice(0, cutIdx);
      const rightSlice = banner.tokens.slice(cutIdx + 1);
      const hasLeftActive = leftSlice.some((t) => !t.removed);
      const hasRightActive = rightSlice.some((t) => !t.removed);
      if (hasLeftActive && hasRightActive) {
        this.performPhysicalBannerSplit(banner, leftSlice, rightSlice, cx, cy);
      }
    }
  }

  private performPhysicalBannerSplit(
    banner: SentenceBanner,
    leftSlice: BannerToken[],
    rightSlice: BannerToken[],
    cutX: number,
    cutY: number
  ): void {
    const { scale } = this.layout;
    const origCenterX = banner.x + banner.w * 0.5;
    const newSlowFactor = Math.max(0.35, banner.splitSlowFactor * 0.7);
    const leftTokens = leftSlice.map((t) => ({ ...t }));
    const rightTokens = rightSlice.map((t) => ({ ...t }));

    const leftBanner: SentenceBanner = {
      ...banner,
      tokens: leftTokens,
      vx: -68 * scale,
      vy: Math.min(banner.vy * 0.4, -24 * scale),
      splitSlowFactor: newSlowFactor,
      hitFlash: 1.0,
      spawnAnim: 0.45,
    };

    const rightBanner: SentenceBanner = {
      ...banner,
      id: this.nextEntityId++,
      tokens: rightTokens,
      vx: 68 * scale,
      vy: Math.min(banner.vy * 0.4, -24 * scale),
      splitSlowFactor: newSlowFactor,
      hitFlash: 1.0,
      spawnAnim: 0.45,
    };

    this.layoutBannerTokens(leftBanner, origCenterX - 58 * scale);
    this.layoutBannerTokens(rightBanner, origCenterX + 58 * scale);

    const idx = this.banners.indexOf(banner);
    if (idx !== -1) {
      this.banners.splice(idx, 1, leftBanner, rightBanner);
    }

    this.addMatchScore(35);
    this.addRebelEnergy(8);
    this.emitRing(cutX, cutY, '#FACC15', 56 * scale);
    for (let m = 0; m < 8; m++) {
      const ang = (Math.PI * 2 * m) / 8 + (Math.random() - 0.5) * 0.35;
      const spd = (75 + Math.random() * 110) * scale;
      this.emitMote(
        cutX,
        cutY,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        m % 2 === 0 ? '#FDE047' : '#F59E0B',
        (2.8 + Math.random() * 1.4) * scale,
        0.34,
        '#FFFFFF'
      );
    }
    this.spawnCallout(cutX, cutY - 10 * scale, '物理断开！速度-30%', undefined, '#FDE047', false, 'scissors');
  }

  private handleBannerCleared(banner: SentenceBanner, cx: number, cy: number, bySlice: boolean): void {
    const { scale } = this.layout;
    this.banners = this.banners.filter((b) => b.id !== banner.id);
    this.addRebelEnergy(8);
    // Paper shatter burst so cleared cards visibly dissolve instead of vanishing in 1 frame
    this.emitRing(
      banner.x + banner.w * 0.5,
      banner.y + banner.h * 0.5,
      bySlice ? '#38BDF8' : '#F59E0B',
      46 * scale,
      0.28
    );
    for (let k = 0; k < 14; k++) {
      const px = banner.x + (0.12 + Math.random() * 0.76) * banner.w;
      const py = banner.y + (0.2 + Math.random() * 0.6) * banner.h;
      this.emitMote(
        px,
        py,
        (Math.random() - 0.5) * 165 * scale,
        -(40 + Math.random() * 95) * scale,
        k % 2 === 0 ? '#FDE68A' : '#E2C9A2',
        (3.6 + Math.random() * 2.4) * scale,
        0.46
      );
    }
    if (banner.specialKind === 'recalling') {
      const pts = this.addMatchScore(120);
      this.addRebelEnergy(15);
      this.bridge.playSound('tear_tape');
      this.spawnCallout(cx, cy - 12, `抢先截胡！+${pts}`, '成功阻止撤回自爆！', '#4ADE80', true, 'burst');
    } else if (bySlice) {
      const pts = this.addMatchScore(50);
      this.bridge.playSound('tear_tape');
      this.spawnCallout(cx, cy - 12, `废话撕碎！+${pts}`, undefined, '#BAE6FD', false, 'scissors');
    }
  }

  private findFreeSlotIndex(allowBonusSlots = true): number {
    const limit = this.activeSlotCount;
    const coreLimit = Math.min(3, limit);
    for (let i = 0; i < coreLimit; i++) {
      if (i === this.lockedSlotIndex) continue;
      const reserved = this.flyingTiles.some((f) => f.targetSlotIndex === i);
      if (!this.sentenceSlots[i] && !reserved) return i;
    }
    if (allowBonusSlots && limit > 3) {
      for (let i = 3; i < limit; i++) {
        if (i === this.lockedSlotIndex) continue;
        const reserved = this.flyingTiles.some((f) => f.targetSlotIndex === i);
        if (!this.sentenceSlots[i] && !reserved) return i;
      }
    }
    return -1;
  }

  private refreshActiveCombo(): void {
    const limit = this.activeSlotCount;
    const previewSlots: (SlotTile | null)[] = this.sentenceSlots.slice(0, limit);
    for (const f of this.flyingTiles) {
      if (
        f.targetSlotIndex >= 0 &&
        f.targetSlotIndex < limit &&
        f.targetSlotIndex !== this.lockedSlotIndex &&
        !previewSlots[f.targetSlotIndex]
      ) {
        previewSlots[f.targetSlotIndex] = f.tileData;
      }
    }
    const mode = this.tutorialStep > 0 ? 'easy_formal' : this.syntaxRuleMode;
    this.activeComboMatch = evaluateSentenceCombo(previewSlots, mode);
    this.activeResonanceLabels =
      mode === 'hard_all' && this.tutorialStep === 0
        ? evaluateCompoundResonance(previewSlots, this.activeComboMatch).labels
        : [];
    if (this.tutorialStep === 2 && this.activeComboMatch?.kind === 'mirror_reversal') {
      this.tutorialStep = 3;
      this.bridge.playSound('unlock');
    } else if (this.tutorialStep === 3 && this.activeComboMatch?.kind !== 'mirror_reversal') {
      this.tutorialStep = 2;
    } else if (this.tutorialStep === 5 && this.activeComboMatch?.kind === 'self_abasement') {
      this.tutorialStep = 6;
      this.bridge.playSound('unlock');
    } else if (this.tutorialStep === 6 && this.activeComboMatch?.kind !== 'self_abasement') {
      this.tutorialStep = 5;
    }
  }

  /**
   * During tutorial Steps 2 & 5, detects if any committed slot tile is conflicting
   * (e.g. both 'self' and 'boss') or occupying space needed to finish the 3-piece
   * tutorial combo, returning the highest-priority committed slot index to delete.
   */
  public getTutorialSlotToRemove(): number {
    if (!this.isTutorialMatch) return -1;
    if (this.tutorialStep !== 2 && this.tutorialStep !== 5) return -1;

    const desiredSide: 'boss' | 'self' = this.tutorialStep === 2 ? 'boss' : 'self';
    const oppositeSide: 'boss' | 'self' = desiredSide === 'boss' ? 'self' : 'boss';
    const limit = this.activeSlotCount;

    const entries: { idx: number; tile: SlotTile; committed: boolean }[] = [];
    for (let i = 0; i < limit; i++) {
      const committed = this.sentenceSlots[i];
      if (committed) {
        entries.push({ idx: i, tile: committed, committed: true });
      }
    }
    for (const f of this.flyingTiles) {
      if (
        f.targetSlotIndex >= 0 &&
        f.targetSlotIndex < limit &&
        !this.sentenceSlots[f.targetSlotIndex]
      ) {
        entries.push({ idx: f.targetSlotIndex, tile: f.tileData, committed: false });
      }
    }
    if (entries.length === 0) return -1;

    const desiredEntries = entries.filter((e) => e.tile.speakerSide === desiredSide);
    const oppositeEntries = entries.filter((e) => e.tile.speakerSide === oppositeSide);
    const pureVerbEntries = entries.filter(
      (e) => e.tile.posTag === 'VERB' && e.tile.speakerSide !== 'boss' && e.tile.speakerSide !== 'self'
    );
    const punctEntries = entries.filter((e) => e.tile.posTag === 'PUNCT');
    const fillerEntries = entries.filter(
      (e) =>
        e.tile.speakerSide !== 'boss' &&
        e.tile.speakerSide !== 'self' &&
        e.tile.posTag !== 'VERB' &&
        e.tile.posTag !== 'PUNCT'
    );

    // 1. Conflicting sides (both 'boss' & 'self') or duplicate opposite-side tiles block combo formation
    if ((desiredEntries.length > 0 && oppositeEntries.length > 0) || oppositeEntries.length >= 2) {
      const committedOpp = oppositeEntries.find((e) => e.committed);
      return committedOpp ? committedOpp.idx : -1;
    }

    // 2. Check if free slots are fewer than required missing pieces
    //    (If opposite side is present alone, tapping target spearhead swaps it in-place for 0 extra slots.)
    const hasAnySpearhead = desiredEntries.length > 0 || oppositeEntries.length > 0;
    const neededFreeSlots =
      (hasAnySpearhead ? 0 : 1) +
      (pureVerbEntries.length > 0 ? 0 : 1) +
      (punctEntries.length > 0 ? 0 : 1);
    const freeSlots = Math.max(0, limit - entries.length);
    if (freeSlots >= neededFreeSlots) return -1;

    // 3. Pick highest-priority committed redundant tile to guide deletion
    const committedFiller = fillerEntries.find((e) => e.committed);
    if (committedFiller) return committedFiller.idx;

    if (pureVerbEntries.length >= 2) {
      const nonGoldVerb = pureVerbEntries.find((e) => e.committed && !e.tile.isKeyword);
      if (nonGoldVerb) return nonGoldVerb.idx;
      const committedVerbs = pureVerbEntries.filter((e) => e.committed);
      if (committedVerbs.length > 0) return committedVerbs[committedVerbs.length - 1].idx;
    }

    if (punctEntries.length >= 2) {
      const comma = punctEntries.find((e) => e.committed && e.tile.text === '，');
      if (comma) return comma.idx;
      const committedPuncts = punctEntries.filter((e) => e.committed);
      if (committedPuncts.length > 0) return committedPuncts[committedPuncts.length - 1].idx;
    }

    if (desiredEntries.length >= 2) {
      const nonPrimary = desiredEntries.find(
        (e) => e.committed && e.tile.text !== '老板' && e.tile.text !== '我'
      );
      if (nonPrimary) return nonPrimary.idx;
      const committedDesired = desiredEntries.filter((e) => e.committed);
      if (committedDesired.length > 0) return committedDesired[committedDesired.length - 1].idx;
    }

    const lastCommitted = entries.filter((e) => e.committed);
    return lastCommitted.length > 0 ? lastCommitted[lastCommitted.length - 1].idx : -1;
  }

  public isTutorialSlotCapacityBlocked(): boolean {
    if (!this.isTutorialMatch || (this.tutorialStep !== 2 && this.tutorialStep !== 5)) return false;
    if (this.getTutorialSlotToRemove() >= 0) return true;
    const limit = this.activeSlotCount;
    const activeTiles: SlotTile[] = [
      ...this.sentenceSlots.slice(0, limit).filter((t): t is SlotTile => t !== null),
      ...this.flyingTiles
        .filter((f) => f.targetSlotIndex >= 0 && f.targetSlotIndex < limit && !this.sentenceSlots[f.targetSlotIndex])
        .map((f) => f.tileData),
    ];
    const hasAnySpearhead = activeTiles.some((t) => t.speakerSide === 'boss' || t.speakerSide === 'self');
    const hasPureVerb = activeTiles.some(
      (t) => t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self'
    );
    const hasPunct = activeTiles.some((t) => t.posTag === 'PUNCT');
    const needed = (hasAnySpearhead ? 0 : 1) + (hasPureVerb ? 0 : 1) + (hasPunct ? 0 : 1);
    return Math.max(0, limit - activeTiles.length) < needed;
  }

  private hintTutorialSlotRemoval(slotIndex: number): void {
    const tile = this.sentenceSlots[slotIndex];
    const sr = this.layout.sentenceSlotRects[slotIndex];
    if (tile) tile.popAnim = 1.0;
    if (sr) {
      this.emitRing(sr.x + sr.w * 0.5, sr.y + sr.h * 0.5, '#DC2626', 38 * this.layout.scale, 0.32);
    }
    this.bridge.playSound('tap');
    this.bridge.vibrate('light');
    this.showToast(
      `句槽占满/冲突啦！先点一下下方红框【${tile?.text ?? '多余字'}】删掉腾位`,
      '#DC2626',
      2.2
    );
  }

  private emitSlotSeatFeedback(slotIndex: number, isKeyword: boolean, prevComboKind: string | null): void {
    const { sentenceSlotRects, scale } = this.layout;
    const r = sentenceSlotRects[slotIndex];
    if (!r) return;
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    const color = isKeyword ? '#FDE047' : '#00F5D4';
    this.emitRing(cx, cy, color, 34 * scale, 0.24);
    for (let m = 0; m < 6; m++) {
      const ang = (Math.PI * 2 * m) / 6 + (Math.random() - 0.5) * 0.35;
      const spd = (55 + Math.random() * 85) * scale;
      this.emitMote(
        cx,
        cy,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        color,
        (2.4 + Math.random() * 1.4) * scale,
        0.26,
        '#FFFFFF'
      );
    }

    const curCombo = this.activeComboMatch;
    if (curCombo && curCombo.kind !== 'normal_counter' && curCombo.kind !== prevComboKind) {
      for (let i = 0; i < sentenceSlotRects.length - 1; i++) {
        if (this.sentenceSlots[i] && this.sentenceSlots[i + 1]) {
          const rA = sentenceSlotRects[i];
          const rB = sentenceSlotRects[i + 1];
          const midX = (rA.x + rA.w + rB.x) * 0.5;
          const midY = rA.y + rA.h * 0.5;
          for (let k = 0; k < 3; k++) {
            this.emitMote(
              midX,
              midY,
              (Math.random() - 0.5) * 44 * scale,
              (-30 - Math.random() * 45) * scale,
              curCombo.accentColor || '#00F5D4',
              (2.6 + Math.random() * 1.2) * scale,
              0.32,
              '#FFFFFF'
            );
          }
        }
      }
    }
  }

  private commitTileToSlot(tile: SlotTile, preferredIndex: number): void {
    const limit = this.activeSlotCount;
    const allowBonus = tile.isPunct || tile.isKeyword;
    const prevComboKind = this.activeComboMatch?.kind ?? null;
    const notifyIfMultiSpearhead = () => {
      if (!this.isSpeakerSideEnabled()) return;
      if (tile.speakerSide !== 'self' && tile.speakerSide !== 'boss') return;
      const uniqueSides = new Set(
        this.sentenceSlots
          .filter((t) => t !== null && (t.speakerSide === 'self' || t.speakerSide === 'boss'))
          .map((t) => t!.speakerSide)
      );
      if (uniqueSides.size > 1) {
        this.showToast('「我」和「老板」矛头冲突（已切回词性兜底）', '#D97706', 1.8);
      }
    };
    if (
      preferredIndex >= 0 &&
      preferredIndex < limit &&
      preferredIndex !== this.lockedSlotIndex &&
      (preferredIndex < 3 || allowBonus) &&
      !this.sentenceSlots[preferredIndex]
    ) {
      this.sentenceSlots[preferredIndex] = { ...tile, popAnim: 1.0, slideOffsetX: 0 };
      this.bridge.playSound('slot');
      this.refreshActiveCombo();
      this.emitSlotSeatFeedback(preferredIndex, tile.isKeyword, prevComboKind);
      notifyIfMultiSpearhead();
      return;
    }
    const maxSlot = allowBonus ? limit : Math.min(3, limit);
    for (let i = 0; i < maxSlot; i++) {
      if (i !== this.lockedSlotIndex && !this.sentenceSlots[i]) {
        this.sentenceSlots[i] = { ...tile, popAnim: 1.0, slideOffsetX: 0 };
        this.bridge.playSound('slot');
        this.refreshActiveCombo();
        this.emitSlotSeatFeedback(i, tile.isKeyword, prevComboKind);
        notifyIfMultiSpearhead();
        return;
      }
    }
  }

  private pickTokenToSlot(banner: SentenceBanner, tok: BannerToken): void {
    if (this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.bridge.playSound('unlock');
    }
    if (this.tutorialStep === 4) {
      tok.shakeTimer = 0.28;
      this.bridge.playSound('tap');
      this.bridge.vibrate('light');
      this.showToast('请先用手指横划切碎蓝边【不】字，触发冰冻减速！', '#38BDF8', 2.0);
      return;
    }
    if (tok.isGarbled) {
      tok.shakeTimer = 0.28;
      this.bridge.playSound('slot_locked');
      this.bridge.vibrate('light');
      this.showToast('乱码干扰字无法入槽！请直接划切粉碎！', '#F43F5E', 1.8);
      return;
    }

    const isBonusCapable = tok.isPunct || tok.isKeyword;
    const targetSlot = this.findFreeSlotIndex(isBonusCapable);
    if (targetSlot === -1) {
      tok.shakeTimer = 0.28;
      const tutRemoveIdx = this.getTutorialSlotToRemove();
      if (tutRemoveIdx >= 0) {
        this.hintTutorialSlotRemoval(tutRemoveIdx);
        return;
      }
      this.bridge.playSound('tap');
      const hasOpenBonusSlot =
        this.activeSlotCount > 3 &&
        [3, 4].some(
          (idx) =>
            idx < this.activeSlotCount &&
            idx !== this.lockedSlotIndex &&
            !this.sentenceSlots[idx] &&
            !this.flyingTiles.some((f) => f.targetSlotIndex === idx)
        );
      if (!isBonusCapable && hasOpenBonusSlot) {
        this.showToast('后两格为加成槽，仅限标点或稀有金词！', '#38BDF8', 1.9);
      } else {
        const usableCount = this.lockedSlotIndex >= 0 ? this.activeSlotCount - 1 : this.activeSlotCount;
        this.showToast(`反击句槽已满（${usableCount}/${usableCount}）！点已装字退回或点「甩回去！」`, '#D97706', 1.8);
      }
      return;
    }

    tok.removed = true;
    tok.picked = true;
    tok.cutAnim = 1.0;
    const tokIdx = banner.tokens.indexOf(tok);
    if (tokIdx > 0 && !banner.tokens[tokIdx - 1].removed) {
      banner.tokens[tokIdx - 1].popImpulse = 0.85;
    }
    if (tokIdx < banner.tokens.length - 1 && !banner.tokens[tokIdx + 1].removed) {
      banner.tokens[tokIdx + 1].popImpulse = 0.85;
    }
    banner.pickedCount += 1;
    banner.slowTimer = Math.max(banner.slowTimer, 0.55);
    this.addMatchScore(tok.isKeyword ? 60 : 25);
    this.bridge.playSound('grab');
    this.bridge.vibrate('light');

    const cx = banner.x + tok.localX + tok.w * 0.5;
    const cy = banner.y + tok.localY + tok.h * 0.5;
    const r = this.layout.sentenceSlotRects[targetSlot];
    const toX = r.x + r.w * 0.5;
    const toY = r.y + r.h * 0.5;
    const sourceSentence = tok.sourceSentence ?? banner.fullText;

    this.emitRing(
      cx,
      cy,
      tok.isKeyword ? '#F59E0B' : tok.posTag === 'VERB' ? '#D97706' : '#0284C7',
      28 * this.layout.scale,
      0.24
    );
    this.emitParticles(cx, cy, tok.isKeyword ? '#FDE047' : tok.posTag === 'VERB' ? '#F59E0B' : '#38BDF8', tok.isKeyword ? 11 : 7, 'spark');
    if (tok.isKeyword) {
      this.spawnCallout(cx, cy - 12, `稀有金字「${tok.text}」`, '反击暴击加成!', '#FDE047', false, 'sparkle');
    }
    const { arenaRect, scale } = this.layout;
    const arenaMidX = arenaRect.x + arenaRect.w * 0.5;
    const hoverX = Math.max(
      arenaRect.x + 28 * scale,
      Math.min(arenaRect.x + arenaRect.w - 28 * scale, cx * 0.45 + toX * 0.55)
    );
    const openLowerY = arenaRect.y + arenaRect.h * 0.68;
    const hoverY = Math.max(cy + 20 * scale, Math.min(arenaRect.y + arenaRect.h - 22 * scale, openLowerY));
    const ctrlX = Math.max(
      arenaRect.x + 24 * scale,
      Math.min(arenaRect.x + arenaRect.w - 24 * scale, arenaMidX * 0.34 + (cx + toX) * 0.33)
    );
    const ctrlY = Math.min(toY - 30 * scale, Math.max(cy + 26 * scale, (cy + toY) * 0.48));

    // Launch sparks directed toward slot trajectory
    const ldx = ctrlX - cx;
    const ldy = ctrlY - cy;
    const lLen = Math.hypot(ldx, ldy) || 1;
    for (let m = 0; m < 4; m++) {
      const spd = (75 + Math.random() * 85) * scale;
      this.emitMote(
        cx,
        cy,
        (ldx / lLen) * spd + (Math.random() - 0.5) * 40 * scale,
        (ldy / lLen) * spd + (Math.random() - 0.5) * 35 * scale,
        tok.isKeyword ? '#FDE047' : '#00F5D4',
        (2.4 + Math.random() * 1.4) * scale,
        0.26,
        '#FFFFFF'
      );
    }

    this.flyingTiles.push({
      text: tok.text,
      posTag: tok.posTag,
      isKeyword: tok.isKeyword,
      isFakeGold: tok.isFakeGold,
      isPunct: tok.isPunct,
      isCompound: tok.isCompound,
      fromX: cx,
      fromY: cy,
      hoverX,
      hoverY,
      ctrlX,
      ctrlY,
      toX,
      toY,
      progress: 0,
      targetSlotIndex: targetSlot,
      sourceSentence,
      tileData: {
        id: this.nextEntityId++,
        text: tok.text,
        posTag: tok.posTag,
        isPunct: tok.isPunct,
        isKeyword: tok.isKeyword,
        isFakeGold: tok.isFakeGold,
        isCompound: tok.isCompound,
        popAnim: 1.0,
        slideOffsetX: 0,
        sourceSentence,
        speakerSide: classifySpeakerSide(tok.text),
      },
    });
    this.refreshActiveCombo();

    if (banner.tokens.every((t) => t.removed)) {
      this.handleBannerCleared(banner, cx, cy, false);
    }
  }

  private removeSlotAt(index: number): void {
    if (index === this.lockedSlotIndex || index < 0 || index >= this.activeSlotCount) return;
    if (!this.sentenceSlots[index]) return;
    const r = this.layout.sentenceSlotRects[index];
    this.sentenceSlots[index] = null;
    // Compact remaining tiles to the left across unlocked slots with smooth slide offset
    const keptTiles: { tile: SlotTile; oldX: number }[] = [];
    for (let i = 0; i < this.activeSlotCount; i++) {
      const t = this.sentenceSlots[i];
      if (t) {
        const sr = this.layout.sentenceSlotRects[i];
        keptTiles.push({ tile: t, oldX: sr ? sr.x + (t.slideOffsetX ?? 0) : 0 });
      }
    }
    this.sentenceSlots = [null, null, null, null, null];
    const allowedIndices: number[] = [];
    for (let i = 0; i < this.activeSlotCount; i++) {
      if (i !== this.lockedSlotIndex) allowedIndices.push(i);
    }
    for (let k = 0; k < keptTiles.length && k < allowedIndices.length; k++) {
      const destIdx = allowedIndices[k];
      const destRect = this.layout.sentenceSlotRects[destIdx];
      const moved = keptTiles[k].tile;
      moved.slideOffsetX = destRect ? keptTiles[k].oldX - destRect.x : 0;
      this.sentenceSlots[destIdx] = moved;
    }
    this.refreshActiveCombo();
    this.bridge.playSound('tap');
    this.emitParticles(r.x + r.w * 0.5, r.y + r.h * 0.5, '#94A3B8', 6, 'spark');
  }

  private flushFlyingTilesImmediate(): void {
    for (const f of this.flyingTiles) {
      this.commitTileToSlot(f.tileData, f.targetSlotIndex);
    }
    this.flyingTiles = [];
  }

  public tapSpeakerSideTile(tileInfo: typeof SPEAKER_SIDE_TILES[number]): void {
    if (this.state !== 'PLAYING' && this.state !== 'SHIELD_BREAK') return;
    if (!this.isSpeakerSideEnabled()) return;

    if (this.isTutorialMatch && this.tutorialStep === 4) {
      this.bridge.playSound('tap');
      this.bridge.vibrate('light');
      this.showToast('先横划切碎句子里的蓝边【不】字冰冻减速，再点下方按钮！', '#38BDF8', 2.0);
      return;
    }
    if (this.isTutorialMatch && this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.bridge.playSound('unlock');
    }

    const isSpearhead = tileInfo.speakerSide === 'self' || tileInfo.speakerSide === 'boss';
    if (this.isTutorialMatch && this.tutorialStep === 2 && tileInfo.speakerSide === 'self') {
      this.showToast('第1波先试红色【老板·反杀】把加班甩回去！第2波再学【我·苟住】', '#E11D48', 2.2);
    } else if (this.isTutorialMatch && this.tutorialStep === 5 && tileInfo.speakerSide === 'boss') {
      this.showToast('忍耐被压低啦！第2波点蓝色【我·苟住】体验太极回血+蓄怒！', '#0284C7', 2.2);
    }
    if (isSpearhead) {
      this.flushFlyingTilesImmediate();
      const existingIdx = this.sentenceSlots.findIndex(
        (t) => t !== null && (t.speakerSide === 'self' || t.speakerSide === 'boss')
      );
      if (existingIdx !== -1) {
        const existing = this.sentenceSlots[existingIdx]!;
        const slotRect = this.layout.sentenceSlotRects[existingIdx];
        if (existing.speakerSide === tileInfo.speakerSide && existing.text === tileInfo.text) {
          const tutRemoveIdx = this.getTutorialSlotToRemove();
          if (tutRemoveIdx >= 0) {
            this.hintTutorialSlotRemoval(tutRemoveIdx);
            return;
          }
          existing.popAnim = 1.0;
          this.bridge.playSound('tap');
          this.showToast(
            tileInfo.speakerSide === 'boss'
              ? '「老板」矛头已就位！再补动作+语气即可反杀'
              : '「我」已就位！再补动作+语气即可苟住蓄怒',
            tileInfo.speakerSide === 'boss' ? '#E11D48' : '#0284C7',
            1.6
          );
          return;
        }
        // Smart 1-tap spearhead flip (我 <-> 老板) OR same-side upgrade (e.g. 你 -> 老板) in-place!
        const isSameSideUpgrade = existing.speakerSide === tileInfo.speakerSide;
        const prevComboKind = this.activeComboMatch?.kind ?? null;
        this.sentenceSlots[existingIdx] = {
          ...existing,
          id: this.nextEntityId++,
          text: tileInfo.text,
          posTag: tileInfo.posTag,
          isPunct: false,
          isKeyword: false,
          isFakeGold: false,
          popAnim: 1.0,
          slideOffsetX: 0,
          speakerSide: tileInfo.speakerSide,
        };
        this.bridge.playSound('slot');
        this.bridge.vibrate('light');
        this.refreshActiveCombo();
        this.emitSlotSeatFeedback(existingIdx, false, prevComboKind);
        if (slotRect) {
          const sx = slotRect.x + slotRect.w * 0.5;
          const sy = slotRect.y + slotRect.h * 0.5;
          const fxColor = tileInfo.speakerSide === 'boss' ? '#F43F5E' : '#0EA5E9';
          this.emitRing(sx, sy, fxColor, 38 * this.layout.scale, 0.26);
          this.spawnCallout(
            sx,
            slotRect.y - 10 * this.layout.scale,
            isSameSideUpgrade
              ? `换装矛头→${tileInfo.text}`
              : tileInfo.speakerSide === 'boss'
              ? '矛头反转→老板！'
              : '太极苟住→我',
            tileInfo.speakerSide === 'boss' ? '硬刚反杀准备' : '以退为进准备',
            fxColor,
            false,
            tileInfo.speakerSide === 'boss' ? 'bolt' : 'coffee'
          );
        }
        return;
      }
    }

    const isBonusCapable = Boolean(tileInfo.isPunct);
    const targetSlot = this.findFreeSlotIndex(isBonusCapable);
    if (targetSlot === -1) {
      const tutRemoveIdx = this.getTutorialSlotToRemove();
      if (tutRemoveIdx >= 0) {
        this.hintTutorialSlotRemoval(tutRemoveIdx);
        return;
      }
      this.bridge.playSound('tap');
      const usableCount = this.lockedSlotIndex >= 0 ? this.activeSlotCount - 1 : this.activeSlotCount;
      this.showToast(`反击句槽已满（${usableCount}/${usableCount}）！点已装字退回或直接「甩回去！」`, '#D97706', 1.8);
      return;
    }

    const slotTile: SlotTile = {
      id: this.nextEntityId++,
      text: tileInfo.text,
      posTag: tileInfo.posTag,
      isPunct: Boolean(tileInfo.isPunct),
      isKeyword: false,
      popAnim: 1.0,
      slideOffsetX: 0,
      speakerSide: tileInfo.speakerSide,
    };
    this.commitTileToSlot(slotTile, targetSlot);
    this.bridge.vibrate('light');
  }

  public fireSentence(): void {
    if (this.state !== 'PLAYING') return;
    this.flushFlyingTilesImmediate();

    const filled = this.sentenceSlots.filter((t): t is SlotTile => t !== null);
    if (filled.length === 0) {
      this.showToast('句槽还是空的！先点选好字放进「反击句槽」', '#D97706', 1.8);
      this.bridge.playSound('tap');
      return;
    }

    const activeRuleMode = this.tutorialStep > 0 ? 'easy_formal' : this.syntaxRuleMode;
    const comboMatch = evaluateSentenceCombo(this.sentenceSlots, activeRuleMode);
    if (
      this.isTutorialMatch &&
      ((this.tutorialStep === 2 && comboMatch?.kind === 'mirror_reversal') ||
        (this.tutorialStep === 5 && comboMatch?.kind === 'self_abasement'))
    ) {
      this.tutorialStep = this.tutorialStep === 2 ? 3 : 6;
    }
    const wasTutorial = this.tutorialStep > 0;
    const prevTutorialStep = this.tutorialStep;
    if (this.isTutorialMatch && ((this.tutorialStep > 0 && this.tutorialStep < 3) || (this.tutorialStep >= 4 && this.tutorialStep < 6))) {
      const tutRemoveIdx = this.getTutorialSlotToRemove();
      if (tutRemoveIdx >= 0) {
        this.hintTutorialSlotRemoval(tutRemoveIdx);
        return;
      }
      this.showToast(
        this.tutorialStep >= 4
          ? '先切【不】冰冻，再点蓝色【我·苟住】+ 金色【动】字 +【！】回血！'
          : '先点红色【老板·反杀】+ 橙色【动】字 +【！】凑成反杀句再甩回去！',
        this.tutorialStep >= 4 ? '#0284C7' : '#E11D48',
        2.2
      );
      this.bridge.playSound('tap');
      return;
    }
    const wordCount = filled.filter((t) => !t.isPunct).length;
    if (wordCount === 0) {
      this.showToast('不能只甩标点！至少选 1 个字词再反击', '#DC2626', 1.8);
      this.bridge.playSound('tap');
      return;
    }

    const isFormedCombo = Boolean(comboMatch && comboMatch.kind !== 'normal_counter');
    const resonance =
      activeRuleMode === 'hard_all' && !wasTutorial
        ? evaluateCompoundResonance(this.sentenceSlots, comboMatch)
        : { labels: [], damageMult: 1.0, bonusDamage: 0 };
    const sentenceStr = filled.map((t) => t.text).join('');
    const keywordCount = filled.filter((t) => t.isKeyword).length;

    // Resolve dominant original Boss sentence for Settlement "原句 vs 反杀句" comparison
    const srcCounts = new Map<string, number>();
    let dominantSource = WORKPLACE_LONG_SENTENCES[0].fullText;
    let bestSrcCount = 0;
    for (const t of filled) {
      const src = t.sourceSentence;
      if (!src) continue;
      const c = (srcCounts.get(src) ?? 0) + 1;
      srcCounts.set(src, c);
      if (c > bestSrcCount) {
        bestSrcCount = c;
        dominantSource = src;
      }
    }

    // Balanced damage: 3-word formed combo deals ~55-68 (weakness ~90-105), 5-word gold combo ~95-145; unformed mashes chip lightly
    const compoundCount = filled.filter((t) => t.isCompound).length;
    const hasExclaimTone = filled.some((t) => t.text === '！' || t.text === '！！！');
    let rawDmg = 0;
    if (isFormedCombo && comboMatch) {
      rawDmg =
        10 +
        filled.length * 5 +
        keywordCount * 11 +
        compoundCount * (this.hasRunPerk('hotword_crit') ? 24 : 8);
      for (const t of filled) {
        if (t.text === '！') rawDmg += 6;
        else if (t.isPunct) rawDmg += 4;
      }
      const scaledMult = 1 + (comboMatch.damageMult - 1) * 0.65;
      rawDmg = Math.round(
        (rawDmg + comboMatch.bonusDamage * 0.42 + comboMatch.shieldBonusDamage * 0.36) * scaledMult
      );
      if (resonance.labels.length > 0) {
        rawDmg = Math.round((rawDmg + resonance.bonusDamage * 0.6) * (1 + (resonance.damageMult - 1) * 0.7));
      }
      if (this.hasRunPerk('boss_overkill') && comboMatch.kind === 'mirror_reversal') {
        rawDmg = Math.round(rawDmg * 1.22);
      }
      if (this.hasRunPerk('tone_master') && hasExclaimTone) {
        rawDmg = Math.round(rawDmg * 1.18);
      }
    } else {
      this.grudgeCount += 1;
      if (this.difficulty === 'hell') {
        rawDmg = 0;
        this.bossGrudge = 1;
        const healShield = Math.max(1, Math.round(this.bossMaxShield * 0.05));
        this.bossShield = Math.min(this.bossMaxShield, this.bossShield + healShield);
        this.bossQuote = `“${sentenceStr}？好，那就再加两小时！”`;
        this.bridge.playSound('slot_locked');
        this.bridge.vibrate('medium');
        this.showToast(`话柄被抓！Boss 护盾回血 +${healShield} 且下句提速 15%！`, '#F43F5E', 2.6);
        this.spawnCallout(
          this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
          this.layout.bossRect.y + this.layout.bossRect.h * 0.5,
          `话柄 +1！护盾 +${healShield}`,
          `Boss：“${sentenceStr}？就这？”`,
          '#F43F5E',
          true,
          'warning'
        );
      } else if (this.difficulty === 'normal') {
        // [PLACEHOLDER] N1+N6: 标准档未成句代价（伤害0 + 清连击 + 护盾回血2% + 下句提速1.1× + 轻振动）
        rawDmg = 0;
        this.comboCount = 0;
        this.bossGrudge = 1;
        const healShield = Math.max(1, Math.round(this.bossMaxShield * 0.02));
        this.bossShield = Math.min(this.bossMaxShield, this.bossShield + healShield);
        this.bossQuote = `“${sentenceStr}？逻辑没闭环，回去重改！”`;
        this.bridge.playSound('slot_locked');
        this.bridge.vibrate('light');
        this.showToast(`未成句无效！护盾回血 +${healShield} 且下落提速 10%！`, '#F59E0B', 2.4);
        this.spawnCallout(
          this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
          this.layout.bossRect.y + this.layout.bossRect.h * 0.5,
          `未成句反噬！护盾 +${healShield}`,
          '打出成句反击可洗掉提速',
          '#F59E0B',
          true,
          'warning'
        );
      } else {
        // E1: 轻松档未成句给轻代价（保留6伤与话柄+1，补齐可感知音效/轻振动/Boss气泡反馈）
        rawDmg = 6;
        this.bossQuote = `“${sentenceStr}？话没说全，先记你一次话柄！”`;
        this.bridge.playSound('slot_locked');
        this.bridge.vibrate('light');
        this.showToast(
          this.grudgeCount === 1
            ? '未成句留话柄(1次) · 轻松档三星需全程零话柄！'
            : `未成句刮痧 · 本局已留 ${this.grudgeCount} 次话柄`,
          '#F59E0B',
          2.2
        );
        this.spawnCallout(
          this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
          this.layout.bossRect.y + this.layout.bossRect.h * 0.5,
          `未成句 · 话柄 +1 (${this.grudgeCount})`,
          '按【老板+动+！】成句即可零话柄',
          '#F59E0B',
          false,
          'warning'
        );
      }
    }

    const hasFakeGold = filled.some((t) => t.isFakeGold);
    if (hasFakeGold && this.difficulty === 'hell') {
      rawDmg = 0;
      this.bossQuote = '“虚饼怎么可能兑现？反击无效！”';
      this.bridge.playSound('slot_locked');
      this.bridge.vibrate('medium');
      this.showToast('虚假大饼无法兑现！伤害归零！', '#F43F5E', 2.4);
      this.spawnCallout(
        this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
        this.layout.bossRect.y + this.layout.bossRect.h * 0.5,
        '虚假大饼！伤害归0',
        'Boss：“虚饼你也信？”',
        '#F43F5E',
        true,
        'warning'
      );
    }

    const isFakePieShot = hasFakeGold && this.difficulty === 'hell';
    const hitWeakness = isFakePieShot ? false : checkShieldWeakness(this.bossWeaknessKind, comboMatch, filled);
    if (hitWeakness) {
      const weakMult = (isFormedCombo ? 1.55 : 1.25) * (this.hasRunPerk('weakness_snipe') ? 1.2 : 1.0);
      rawDmg = Math.round(rawDmg * weakMult);
    }
    const topic = this.getActiveTopic();
    if (!isFakePieShot) {
      if (topic?.goldRule && keywordCount > 0) {
        rawDmg = Math.round(rawDmg * (1.12 + Math.min(0.22, keywordCount * 0.07)));
      }
      if (topic?.retortBoost && (comboMatch?.kind === 'inverted_retort' || filled.some((t) => ['你', '他', '谁', '？'].includes(t.text)))) {
        rawDmg = Math.round(rawDmg * 1.15);
      }
      if (topic?.shieldDmgMult && topic.shieldDmgMult !== 1) {
        rawDmg = Math.round(rawDmg * topic.shieldDmgMult);
      }
      if (topic?.weaknessBoost && hitWeakness) {
        rawDmg = Math.round(rawDmg * topic.weaknessBoost);
      }
    }
    const inOverdrive = this.overdriveTimer > 0;
    if (inOverdrive && !isFakePieShot) {
      rawDmg = Math.round(rawDmg * 1.35);
    }

    this.totalCounters += 1;
    if (isFakePieShot || (!isFormedCombo && (this.difficulty === 'normal' || this.difficulty === 'hell'))) {
      this.comboCount = 0;
    } else {
      this.comboCount += 1;
      this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    }
    const comboMult = this.comboCount > 0 ? 1 + Math.min(0.55, (this.comboCount - 1) * 0.11) : 1;
    let finalDmg = rawDmg > 0 ? Math.round(rawDmg * comboMult) : 0;
    if (wasTutorial && this.isTutorialMatch && prevTutorialStep === 3) {
      finalDmg = Math.max(finalDmg, this.bossShield);
    }
    // [PLACEHOLDER] G1+N5: 相对护盾大字报门槛(45%) + 收口单发普通成句，不再一成句就大字报与顿帧
    const bigPosterDmgThreshold = Math.round(Math.max(1, this.bossMaxShield) * 0.45);
    const isBigPoster =
      !isFakePieShot &&
      (hitWeakness ||
        inOverdrive ||
        finalDmg >= bigPosterDmgThreshold ||
        (isFormedCombo && this.comboCount >= 2));
    const isCrit =
      !isFakePieShot &&
      (isBigPoster || (isFormedCombo && (filled.length >= 3 || keywordCount >= 1)));

    if (!isFakePieShot && isFormedCombo && (this.comboCount === 3 || this.comboCount === 5 || this.comboCount === 8)) {
      const { arenaRect, scale } = this.layout;
      const cx = arenaRect.x + arenaRect.w * 0.5;
      const cy = arenaRect.y + arenaRect.h * 0.25;
      const tierLabel =
        this.comboCount >= 8 ? '8连彻底压制！' : this.comboCount >= 5 ? '5连狂怼暴走！' : '3连反杀节奏！';
      this.emitRing(cx, cy, '#FDE047', 105 * scale);
      this.spawnCallout(
        cx,
        cy,
        tierLabel,
        `连击加成 ×${comboMult.toFixed(2)}`,
        '#FDE047',
        true,
        'flame'
      );
      this.bridge.playSound('unlock');
    }

    const resonanceSuffix = resonance.labels.length > 0 ? `+${resonance.labels[0]}` : '';
    const fullComboTitle = `${comboMatch ? comboMatch.title : '未成句·刮痧'}${resonanceSuffix}`;

    const quoteGrade: FiredQuoteRecord['grade'] =
      finalDmg >= 115
        ? 'SSS'
        : finalDmg >= 82
        ? 'S'
        : finalDmg >= 55
        ? 'A'
        : finalDmg >= 30
        ? 'B'
        : 'C';
    const activeDifficultyLabel =
      this.difficulty === 'easy'
        ? '轻松'
        : this.difficulty === 'hell'
        ? '困难'
        : '标准';
    const isPractice = this.lobbyMode === 'practice' || this.isTutorialMatch;
    const resolvedTopic = isPractice ? null : (topic ?? null);
    this.firedQuotesLog.push({
      id: `q_${Date.now()}_${this.nextEntityId}`,
      text: sentenceStr,
      sourceSentence: dominantSource,
      comboTitle: fullComboTitle,
      damage: finalDmg,
      hitWeakness,
      grade: quoteGrade,
      pinned: false,
      createdAt: Date.now() + this.firedQuotesLog.length,
      topicTitle: resolvedTopic ? resolvedTopic.title : (this.isTutorialMatch ? '新手教学' : '专项练习'),
      difficultyLabel: activeDifficultyLabel,
      bossVisualId: this.bossVisualId,
      bossName: this.bossName,
      dailyStreak: !this.isTutorialMatch && this.topicMode === 'daily' ? Math.max(1, this.getActiveDailyStreak()) : undefined,
      speakerSide: comboMatch?.speakerSide,
    });

    // Phase 4: Record any 2-char workplace compound hotwords fired into the Hotword Codex
    const compoundTokensFired = filled.filter((t) => t.isCompound);
    if (compoundTokensFired.length > 0) {
      if (!this.meta.hotwordCodex) this.meta.hotwordCodex = {};
      const codex = this.meta.hotwordCodex;
      for (const ct of compoundTokensFired) {
        const prev = codex[ct.text];
        const isFirstUnlock = !prev || prev.count === 0;
        const nextEntry: HotwordCollectionEntry = {
          count: (prev?.count ?? 0) + 1,
          bestQuote: !prev || finalDmg >= (prev.bestDamage ?? 0) ? sentenceStr : prev.bestQuote,
          bestDamage: Math.max(prev?.bestDamage ?? 0, finalDmg),
          unlockedAt: prev?.unlockedAt ?? Date.now(),
        };
        codex[ct.text] = nextEntry;
        if (
          isFirstUnlock &&
          HOTWORD_CODEX_SPECS.some((spec) => spec.word === ct.text) &&
          !this.runNewHotwordUnlocks.includes(ct.text)
        ) {
          this.runNewHotwordUnlocks.push(ct.text);
          if (!wasTutorial) {
            this.showToast(`热词图鉴新点亮：【${ct.text}】！`, '#F59E0B', 2.0, 'sparkle');
          }
        }
      }
    }

    if (!inOverdrive && !isFakePieShot) {
      const baseEnergy = hitWeakness || isFormedCombo ? 22 : 6;
      const perkEnergyBonus =
        (this.hasRunPerk('taichi_zen') && comboMatch?.kind === 'self_abasement' ? 6 : 0) +
        (this.hasRunPerk('hotword_crit') && compoundCount > 0 ? compoundCount * 8 : 0);
      this.addRebelEnergy(
        baseEnergy +
          (topic?.extraEnergyOnCounter ?? 0) +
          (comboMatch?.rebelEnergyBonus ?? 0) +
          perkEnergyBonus
      );
    }

    if (wasTutorial && prevTutorialStep === 3) {
      this.spawnTimer = 2.2;
      this.showToast('解释权反转！矛头指老板=硬刚反杀，第2波学【我·苟住】回血！', '#10B981', 2.8, 'sparkle');
    } else if (wasTutorial && prevTutorialStep === 6) {
      this.tutorialStep = 0;
      this.spawnTimer = 0.7;
      this.showToast('太极苟住回血成功！自由切换【老板反杀 / 我苟住】破盾吧！', '#10B981', 2.8, 'sparkle');
    }

    // Clear slots cleanly
    this.sentenceSlots = [null, null, null, null, null];
    this.activeComboMatch = null;
    this.activeResonanceLabels = [];

    const startX = this.layout.sentenceFrameRect.x + this.layout.sentenceFrameRect.w * 0.5;
    const startY = this.layout.sentenceFrameRect.y;
    const targetX = this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.4;
    const targetY = this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h * 0.55;

    this.projectiles.push({
      id: this.nextEntityId++,
      text: sentenceStr,
      formulaTitle: isFakePieShot ? '虚饼哑火' : comboMatch ? comboMatch.title : '未成句·刮痧',
      x: startX,
      y: startY,
      targetX,
      targetY,
      progress: 0,
      color: isFakePieShot
        ? '#F43F5E'
        : hitWeakness
        ? '#DC2626'
        : isFormedCombo && comboMatch
        ? comboMatch.color
        : '#64748B',
      isUltimate: isBigPoster,
      isCrit,
      comboChainCount: this.comboCount,
      damage: finalDmg,
      pierceShield: !isFakePieShot && comboMatch?.kind === 'formal_pierce',
      trueDamage: false,
      radius: isBigPoster ? 40 : 25,
      comboMatch: isFakePieShot ? undefined : comboMatch ?? undefined,
      isBigPoster,
      hitWeakness,
      sourceSentence: dominantSource,
      counterTokens: filled.map((t) => ({
        text: t.text,
        posTag: t.posTag,
        isKeyword: t.isKeyword,
      })),
    });

    this.bridge.playSound(isBigPoster ? 'fire_ultimate' : isFormedCombo ? 'fire_formula' : 'fire_normal');
  }

  private resolveProjectileHit(p: Projectile, skipAhaCheck = false): void {
    const prevShield = this.bossShield;
    const combo = p.comboMatch;
    if (p.damage <= 0) {
      this.bossMood = 'angry';
      this.emitParticles(p.targetX, p.targetY, '#94A3B8', 8, 'spark');
      return;
    }

    // Career-first Aha Moment: 2s full-screen reversal cutscene when first landing inverted retort or mirror reversal on Boss weakness!
    if (
      !skipAhaCheck &&
      !this.meta.firstInvertedAhaDone &&
      (combo?.kind === 'inverted_retort' || combo?.kind === 'mirror_reversal') &&
      p.hitWeakness &&
      this.state === 'PLAYING'
    ) {
      this.meta.firstInvertedAhaDone = true;
      this.saveMeta();
      this.pointer = null;
      this.pressedButtonId = null;
      this.hitStopTimer = 0;
      this.bossMood = 'shocked';
      this.cameraShake = 8;
      this.cyberGlitchTimer = 0.35;
      this.ahaSession = {
        timer: 0,
        duration: 2.05,
        sourceSentence: p.sourceSentence || WORKPLACE_LONG_SENTENCES[0].fullText,
        counterSentence: p.text,
        counterTokens:
          p.counterTokens && p.counterTokens.length > 0
            ? p.counterTokens
            : [...p.text].map((ch) => ({
                text: ch,
                posTag: classifyCharPos(ch),
                isKeyword: false,
              })),
        bossName: this.bossName,
        bossVisualId: this.bossVisualId,
        phaseTriggered: 1,
        pendingProjectile: p,
      };
      this.state = 'AHA_REVERSAL';
      this.bridge.playSound('phase_shift');
      this.bridge.vibrate('medium');
      this.syncBgm();
      return;
    }
    this.bossShield = Math.max(0, this.bossShield - p.damage);
    this.addMatchScore(p.damage * 10);
    if (p.hitWeakness && combo && combo.kind !== 'normal_counter') {
      this.formedWeaknessHitCount += 1;
    }
    this.bossHitTimer = p.isBigPoster || combo?.interruptBanner ? 0.78 : 0.45;
    this.bossMood = p.isBigPoster || combo?.interruptBanner ? 'shocked' : 'hit';

    // Wash away Boss grudge upon landing a formed counter-attack!
    if (this.bossGrudge > 0 && combo && combo.kind !== 'normal_counter') {
      this.bossGrudge = 0;
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + 36 * this.layout.scale,
        '漂亮反击！洗掉话柄',
        '下落速度恢复正常',
        '#10B981',
        true,
        'sparkle'
      );
      this.showToast('漂亮反击！成功洗掉话柄，下落速度恢复正常！', '#10B981', 2.2);
    }

    const shouldTriggerStutter =
      p.hitWeakness || combo?.kind === 'inverted_retort' || combo?.kind === 'mirror_reversal';
    let appliedFlusteredQuote = false;
    // [PLACEHOLDER] N2+H4: 标准档第2波起命中显形3秒；困难档全波未破锁时命中显形2秒
    const timedRevealSec =
      this.difficulty === 'hell' && !this.hardAssistUsed
        ? 2.0
        : this.difficulty === 'normal' && this.bossWaveIndex >= 1
        ? 3.0
        : 0;
    const usesTimedReveal = timedRevealSec > 0;

    if (p.hitWeakness && !this.bossWeaknessRevealed) {
      this.consecutiveWeaknessHits += 1;
      this.bossWeaknessRevealed = true;
      if (usesTimedReveal) {
        this.weaknessRevealTimer = timedRevealSec;
      }
      this.probedMissWeaknesses = [];
      this.bossQuotePool = this.buildBossQuotePool(
        this.matchBossQueue[this.bossWaveIndex % this.matchBossQueue.length] ?? BOSS_WAVES[0],
        true
      );
      this.bossStutterTimer = Math.max(this.bossStutterTimer, 2.2);
      this.bossQuote = this.pickRandomBossQuote(BOSS_FLUSTERED_QUOTES, this.bossQuote);
      appliedFlusteredQuote = true;
      this.bridge.playSound('weakness_reveal');
      this.spawnCallout(
        this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.5,
        this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h + 12 * this.layout.scale,
        `识破弱点！[${this.bossWeaknessTag}]`,
        usesTimedReveal ? `限时显形 ${timedRevealSec} 秒 · 乘胜追击 ×1.55` : '后续命中均享 ×1.55 破盾暴击',
        '#00F5D4',
        true,
        'burst'
      );
    } else {
      if (p.hitWeakness) {
        if (usesTimedReveal) {
          this.weaknessRevealTimer = timedRevealSec;
        }
        this.consecutiveWeaknessHits += 1;
        if (
          (this.difficulty === 'hell' || this.difficulty === 'normal') &&
          (this.consecutiveWeaknessHits >= 2 || this.comboCount >= 5)
        ) {
          this.bossFlusteredTimer = this.difficulty === 'hell' ? 3.0 : 1.5;
          this.bossStutterTimer = Math.max(this.bossStutterTimer, 2.4);
          this.bossQuote = this.pickRandomBossQuote(BOSS_FLUSTERED_QUOTES, this.bossQuote);
          appliedFlusteredQuote = true;
          this.spawnCallout(
            this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
            this.layout.bossRect.y + 10 * this.layout.scale,
            'Boss 怯场结巴！',
            '下落速度减缓 & 暂时停发新话术',
            '#38BDF8',
            true,
            'dizzy'
          );
          this.bridge.playSound('weakness_reveal');
        }
      } else {
        this.consecutiveWeaknessHits = 0;
      }

      if (shouldTriggerStutter && !appliedFlusteredQuote) {
        this.bossStutterTimer = Math.max(this.bossStutterTimer, 2.2);
        const stutterPool =
          combo?.kind === 'mirror_reversal' ? BOSS_MIRROR_REVERSAL_QUOTES : BOSS_FLUSTERED_QUOTES;
        this.bossQuote = this.pickRandomBossQuote(stutterPool, this.bossQuote);
        appliedFlusteredQuote = true;
      }

      if (!appliedFlusteredQuote && !this.bossWeaknessRevealed && !p.hitWeakness) {
        const probedKind = combo ? mapComboToWeaknessKind(combo.kind) : null;
        if (probedKind && probedKind !== this.bossWeaknessKind) {
          if (!this.probedMissWeaknesses.includes(probedKind)) {
            this.probedMissWeaknesses.push(probedKind);
          }
          const tells = WEAKNESS_TELL_QUOTES[this.bossWeaknessKind] ?? [];
          const hintPool = tells.length > 0 ? [...WEAKNESS_BLUFF_QUOTES, ...tells] : WEAKNESS_BLUFF_QUOTES;
          this.bossQuote = this.pickRandomBossQuote(hintPool, this.bossQuote);
          this.spawnCallout(
            this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.5,
            this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h + 10 * this.layout.scale,
            `非弱点 · 排除【${getWeaknessApproachShort(probedKind)}】`,
            '看老板口癖，换句式试探！',
            '#F59E0B',
            false,
            'warning'
          );
        } else if (combo?.kind === 'mirror_reversal') {
          this.bossStutterTimer = Math.max(this.bossStutterTimer, 1.35);
          this.bossQuote = this.pickRandomBossQuote(BOSS_MIRROR_REVERSAL_QUOTES, this.bossQuote);
        } else if (combo?.kind === 'self_abasement') {
          this.bossQuote = this.pickRandomBossQuote(BOSS_SELF_ABASEMENT_QUOTES, this.bossQuote);
        } else {
          this.bossQuote = this.pickRandomBossQuote(BOSS_HIT_QUOTES, this.bossQuote);
        }
      } else if (!appliedFlusteredQuote) {
        if (combo?.kind === 'mirror_reversal') {
          this.bossStutterTimer = Math.max(this.bossStutterTimer, 1.35);
          this.bossQuote = this.pickRandomBossQuote(BOSS_MIRROR_REVERSAL_QUOTES, this.bossQuote);
        } else if (combo?.kind === 'self_abasement') {
          this.bossQuote = this.pickRandomBossQuote(BOSS_SELF_ABASEMENT_QUOTES, this.bossQuote);
        } else {
          this.bossQuote = this.pickRandomBossQuote(BOSS_HIT_QUOTES, this.bossQuote);
        }
      }
    }

    if (p.isBigPoster) {
      this.bossKnockback = 1.0;
      this.deskShakeTimer = 0.55;
    }

    const activeTopic = this.getActiveTopic();
    if (activeTopic?.stopOnCounter && this.banners.length > 0) {
      const isHell = this.difficulty === 'hell';
      const isChainedCombo = isHell && (this.comboCount >= 2 || (p.comboChainCount ?? 0) >= 2);
      const freezeSec = isHell ? (isChainedCombo ? 1.2 : 0.4) : 0.8;
      for (const b of this.banners) {
        b.freezeTimer = Math.max(b.freezeTimer, freezeSec);
      }
      const title = isHell
        ? (isChainedCombo ? '连击深冻 1.2s！' : '命中停顿 0.4s')
        : '命中停顿 0.8s！';
      const sub = isHell
        ? (isChainedCombo ? '连击打乱节奏！' : '困难档单发停顿缩短')
        : '打中能喘口气';
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + 44 * this.layout.scale,
        title,
        sub,
        isChainedCombo ? '#38BDF8' : '#67E8F9',
        false,
        'clock'
      );
    }
    if (activeTopic?.fridayRush && this.difficulty !== 'easy' && this.elapsedSec >= this.matchDurationSec / 3) {
      // 独立推进视觉下班时钟（不扣除真实倒计时 timeLeft）
      const clockStep = Math.max(5, Math.round(this.matchDurationSec / 12));
      this.fridayClockAdvanceSec += clockStep;
      this.spawnCallout(
        this.layout.bossRect.x + this.layout.bossRect.w * 0.5,
        this.layout.bossRect.y - 12 * this.layout.scale,
        `下班时钟跳快 ${clockStep}s！`,
        '周五下班冲刺',
        '#10B981',
        false,
        'clock'
      );
    }
    if (activeTopic?.retortBoost && (combo?.kind === 'inverted_retort' || p.hitWeakness)) {
      this.bossKnockback = 1.15;
      this.deskShakeTimer = Math.max(this.deskShakeTimer, 0.65);
    }

    const shake = p.isBigPoster
      ? Math.max(16, combo?.shakePower ?? 16)
      : combo
      ? Math.max(9, combo.shakePower)
      : p.isCrit
      ? 11
      : 7;
    this.cameraShake = Math.max(this.cameraShake, shake);
    this.deskShakeTimer = Math.max(this.deskShakeTimer, p.isBigPoster ? 0.58 : 0.24);
    this.cyberGlitchTimer = Math.max(this.cyberGlitchTimer, p.isBigPoster ? 0.48 : 0.24);
    // [PLACEHOLDER] N5: 仅命中弱点或大字报（过载 / >=45%护盾单发 / 2+连击成句）触发漫画顿帧，普通单发成句不顿帧
    if (p.hitWeakness || p.isBigPoster) {
      this.hitStopTimer = 0.15;
      this.hitStopType = p.hitWeakness ? 'weakness' : 'big_poster';
      this.hitStopPos = { x: p.targetX, y: p.targetY };
      this.hitStopQuote = p.text;
      this.hitStopBossLine = this.bossQuote.replace(/^[“"]|[”"]$/g, '');
      this.hitStopSourceLine = (p.sourceSentence ?? '').replace(/^[“"]|[”"]$/g, '');
    }
    this.bridge.playSound('shield_block');
    this.bridge.vibrate(p.isBigPoster ? 'heavy' : p.isCrit ? 'medium' : 'light');

    // Cyberpunk neon hit burst on Boss / Shield
    const bossHitCx = this.layout.bossRect.x + this.layout.bossRect.w * 0.5;
    const bossHitCy = this.layout.bossRect.y + this.layout.bossRect.h * 0.5;
    this.emitCyberBurst(p.targetX, p.targetY, p.isBigPoster ? 'heavy' : 'hit');
    if (p.isBigPoster) {
      this.emitCyberBurst(bossHitCx, bossHitCy, 'hit');
    }

    // Trigger dynamic POS combo special effects
    if (combo && combo.kind !== 'normal_counter') {
      const { arenaRect, scale } = this.layout;
      const extraQuestionSlow =
        this.hasRunPerk('tone_master') && (p.text.includes('？') || combo.interruptBanner) ? 1.2 : 0;
      if (combo.interruptBanner) {
        // 反诘倒装弹: physical upward knockback impulse (no instant teleport!) + slow all falling messages
        this.spawnTimer = Math.max(this.spawnTimer, 1.8);
        for (const b of this.banners) {
          b.vy = -Math.max(135 * scale, Math.abs(b.vy) * 1.45);
          b.slowTimer = Math.max(b.slowTimer, combo.slowArenaSec + extraQuestionSlow);
          b.hitFlash = 0.85;
          this.emitRing(b.x + b.w * 0.5, b.y + b.h, '#38BDF8', 36 * scale, 0.24);
        }
      } else if (combo.slowArenaSec + extraQuestionSlow > 0) {
        // 摆烂养生句: calm & slow down all falling messages + shield shockwave
        for (const b of this.banners) {
          b.slowTimer = Math.max(b.slowTimer, combo.slowArenaSec + extraQuestionSlow);
        }
      }

      const taichiExtraHeal =
        this.hasRunPerk('taichi_zen') && combo.kind === 'self_abasement' ? 8 : 0;
      const totalComboHeal = combo.healEndurance + taichiExtraHeal;
      if (totalComboHeal > 0) {
        this.endurance = Math.min(this.maxEndurance, this.endurance + totalComboHeal);
        this.bridge.playSound('heal');
        const isSelfFamily = combo.kind === 'self_abasement';
        this.spawnCallout(
          this.layout.enduranceRect.x + this.layout.enduranceRect.w * 0.5,
          this.layout.enduranceRect.y - 16 * scale,
          `+${totalComboHeal} 忍耐度`,
          isSelfFamily ? '以退为进 · 苟血蓄反骨' : '摆烂回血 · 全场降速',
          isSelfFamily ? '#38BDF8' : '#4ADE80',
          false,
          'coffee'
        );
      }

      if (p.hitWeakness && this.hasRunPerk('weakness_snipe')) {
        this.endurance = Math.min(this.maxEndurance, this.endurance + 5);
        this.spawnCallout(
          this.layout.enduranceRect.x + this.layout.enduranceRect.w * 0.72,
          this.layout.enduranceRect.y - 14 * scale,
          '+5 忍耐',
          '专戳痛处回血',
          '#F59E0B',
          false,
          'sparkle'
        );
      }

      if (combo.kind === 'madness_repeat') {
        this.emitParticles(p.targetX, p.targetY, '#EC4899', 24, 'spark');
        this.emitParticles(p.targetX, p.targetY, '#FDE047', 14, 'shard');
      } else if (combo.kind === 'mirror_reversal') {
        this.emitRing(p.targetX, p.targetY, '#E83E4C', 96 * scale);
        this.emitParticles(p.targetX, p.targetY, '#E83E4C', 20, 'spark');
        this.emitParticles(p.targetX, p.targetY, '#FDE047', 10, 'shard');
      } else if (combo.kind === 'self_abasement') {
        this.emitRing(p.targetX, p.targetY, '#38BDF8', 86 * scale);
        this.emitParticles(p.targetX, p.targetY, '#38BDF8', 16, 'spark');
      }
    }

    if (p.isBigPoster) {
      this.emitRing(p.targetX, p.targetY, p.hitWeakness ? '#EF4444' : '#FDE047', 110 * this.layout.scale);
    }
    this.emitParticles(p.targetX, p.targetY, p.color, p.isBigPoster ? 22 : 16, 'spark');

    const isUnformed = !combo || combo.kind === 'normal_counter';
    const quoteHeadline = `「${p.text}」`;
    const semanticSub = p.hitWeakness
      ? combo?.kind === 'inverted_retort'
        ? `倒装反杀 · 戳中[${this.bossWeaknessTag}]`
        : combo?.kind === 'mirror_reversal'
        ? `矛头反杀 · 戳中[${this.bossWeaknessTag}]`
        : combo?.kind === 'self_abasement'
        ? `太极反制 · 戳中[${this.bossWeaknessTag}]`
        : `戳中[${this.bossWeaknessTag}] · 解释权反转`
      : !isUnformed && combo
      ? combo.kind === 'mirror_reversal'
        ? `${combo.title} · 老板当场破防`
        : combo.kind === 'self_abasement'
        ? `${combo.title} · 苟住降速蓄怒`
        : `${combo.title} · 解释权反转`
      : '未成句 · 老板没听懂';
    const subtleDmgBadge = p.hitWeakness
      ? `-${p.damage} 弱点`
      : isUnformed
      ? `-${p.damage} 刮痧`
      : `-${p.damage}`;
    const calloutAccentColor = p.hitWeakness
      ? '#FEF08A'
      : combo?.kind === 'self_abasement'
      ? '#7DD3FC'
      : !isUnformed && combo
      ? '#FDE047'
      : '#CBD5E1';
    this.spawnCallout(
      this.layout.stage.x + this.layout.stage.w * 0.5,
      this.layout.bossRect.y + this.layout.bossRect.h * 0.56,
      quoteHeadline,
      semanticSub,
      calloutAccentColor,
      Boolean(p.isBigPoster || p.hitWeakness),
      p.hitWeakness ? 'burst' : !isUnformed && combo ? combo.icon : undefined,
      subtleDmgBadge
    );

    if (prevShield > 0 && this.bossShield <= 0) {
      this.shieldsBroken += 1;
      // Phase 4: Record Boss Defeat Archive entry & detect first-time Boss break
      if (!this.meta.bossArchive) this.meta.bossArchive = {};
      const prevArch = this.meta.bossArchive[this.bossVisualId];
      const isFirstBossBreak = !prevArch || prevArch.breaks === 0;
      this.meta.bossArchive[this.bossVisualId] = {
        breaks: (prevArch?.breaks ?? 0) + 1,
        bestQuote: !prevArch || p.damage >= (prevArch.bestDamage ?? 0) ? p.text : prevArch.bestQuote,
        bestDamage: Math.max(prevArch?.bestDamage ?? 0, p.damage),
        firstBrokenAt: prevArch?.firstBrokenAt ?? Date.now(),
      };
      if (isFirstBossBreak && !this.runNewBossUnlocks.includes(this.bossName)) {
        this.runNewBossUnlocks.push(this.bossName);
      }
      const breakPts = this.addMatchScore(500);
      this.bossMood = 'shocked';
      this.bossKnockback = 1.0;
      this.deskShakeTimer = 0.85;
      this.cyberGlitchTimer = 1.05;
      this.cameraShake = 22;
      this.bridge.playSound('fire_ultimate');
      this.bridge.playSound('victory');
      this.bridge.playShieldBreakBgmFill();
      this.bridge.vibrate('heavy');

      const sx = this.layout.shieldBubbleRect.x + this.layout.shieldBubbleRect.w * 0.5;
      const sy = this.layout.shieldBubbleRect.y + this.layout.shieldBubbleRect.h * 0.5;
      this.emitCyberBurst(sx, sy, 'shield_break');
      this.emitCyberBurst(bossHitCx, bossHitCy, 'heavy');
      this.emitRing(sx, sy, '#38BDF8', 115 * this.layout.scale);
      this.emitParticles(sx, sy, '#38BDF8', 22, 'shard');
      this.emitParticles(sx, sy, '#FDE047', 16, 'spark');

      const isFridayOffWorkFinish =
        Boolean(activeTopic?.fridayRush) &&
        (this.timeLeft <= Math.max(10, Math.round(this.matchDurationSec * 0.16)) ||
          this.elapsedSec + this.fridayClockAdvanceSec >= this.matchDurationSec);
      if (isFridayOffWorkFinish) {
        this.offWorkCelebrationTimer = 2.4;
        this.emitParticles(sx, sy, '#10B981', 28, 'spark');
      }

      if (this.shieldsBroken >= this.targetBossCount || this.bossWaveIndex >= this.targetBossCount - 1) {
        // Target waves cleared -> award early-off-work hype callout & trigger boss anger blowout!
        const earlySec = Math.floor(this.timeLeft);
        const earlyPreviewPts = Math.round(earlySec * 30 * this.getDifficultyConfig().scoreMult);
        if (earlySec > 0) {
          this.spawnCallout(
            this.layout.stage.x + this.layout.stage.w * 0.5,
            this.layout.topZoneRect.y + this.layout.topZoneRect.h * 0.65,
            `早退打卡！+${earlyPreviewPts}摸鱼奖`,
            `提前 ${earlySec}s 搞定全部话术 · 准时下班！`,
            '#10B981',
            true,
            'confetti'
          );
        }
        this.startBossBlowout();
      } else {
        this.shieldBreakTimer = 1.5;
        this.shieldBreakSparkAccum = 0;
        this.state = 'SHIELD_BREAK';
        const isTutWave1Aha = this.isTutorialMatch && this.bossWaveIndex === 0;
        if (isTutWave1Aha) {
          this.hitStopTimer = Math.max(this.hitStopTimer, 0.2);
        }
        this.spawnCallout(
          this.layout.stage.x + this.layout.stage.w * 0.5,
          this.layout.topZoneRect.y + this.layout.topZoneRect.h * 0.65,
          isTutWave1Aha
            ? '解释权反转！老板自己加班！'
            : isFridayOffWorkFinish
            ? `打卡下班！+${breakPts}`
            : `话术护盾击破！+${breakPts}`,
          isTutWave1Aha
            ? '同一动词换矛头 · 老板直接破防！'
            : isFridayOffWorkFinish
            ? '18:00 准时跑路，周末愉快！'
            : '老板当场哑口无言！',
          isFridayOffWorkFinish ? '#10B981' : '#FDE047',
          true,
          'burst'
        );
      }
    }
  }

  public startBossBlowout(): void {
    if (this.state === 'BOSS_BLOWOUT' || this.state === 'SETTLEMENT') return;
    this.pointer = null;
    this.banners = [];
    this.flyingTiles = [];
    this.projectiles = [];
    this.toastTimer = 0;
    this.blowoutTimer = 0;
    this.blowoutPhaseTriggered = 1;
    this.bossMood = 'angry';
    this.cameraShake = 6;
    this.state = 'BOSS_BLOWOUT';
    this.bridge.playSound('phase_shift');
    this.syncBgm();
  }

  private finishMatch(outcome: MatchOutcome): void {
    const victory = outcome === 'victory';
    this.pointer = null;
    this.bossMood = victory ? 'dizzy' : 'angry';
    this.state = 'SETTLEMENT';

    if (this.isTutorialMatch) {
      this.difficulty = 'easy';
      this.topicMode = 'random';
      if (victory || this.tutorialStep === 0) {
        this.meta.tutorialDone = true;
        this.meta.easyTutorialDone = true;
      }
    }

    const earlyLeaveSec = victory ? Math.floor(Math.max(0, this.timeLeft)) : 0;
    const earlyLeaveBonus =
      earlyLeaveSec > 0 ? this.addMatchScore(earlyLeaveSec * 30) : 0;

    const isNewBest = this.score > this.meta.bestScore;
    if (isNewBest) {
      this.meta.bestScore = this.score;
    }

    const isDailyMatch = !this.isTutorialMatch && this.topicMode === 'daily';
    let isNewDailyBest = false;
    if (isDailyMatch) {
      const prevDailyBest =
        this.meta.dailyBestDate === this.dailyDateKey ? this.meta.dailyBestScore ?? 0 : 0;
      isNewDailyBest = this.score > prevDailyBest;
      this.meta.dailyBestDate = this.dailyDateKey;
      this.meta.dailyBestScore = Math.max(prevDailyBest, this.score);
      if (victory) {
        this.meta.dailyCleared = true;
        const prevDate = this.getPreviousDateKey(this.dailyDateKey);
        if (this.meta.lastDailyClearedDate === this.dailyDateKey) {
          this.meta.dailyStreak = Math.max(1, this.meta.dailyStreak ?? 1);
        } else if (this.meta.lastDailyClearedDate === prevDate) {
          this.meta.dailyStreak = (this.meta.dailyStreak ?? 0) + 1;
        } else {
          this.meta.dailyStreak = 1;
        }
        this.meta.lastDailyClearedDate = this.dailyDateKey;
      }
    }

    const isEasyMatch = this.difficulty === 'easy';
    const isHardMatch = this.difficulty === 'hell';
    const targetShields = this.targetBossCount;
    const allShieldsBroken = victory && this.shieldsBroken >= targetShields;
    const zeroGrudge = this.grudgeCount === 0;
    const hasEasyWeaknessHit = this.formedWeaknessHitCount >= 1;
    const hasSShot = this.hasSGradeShot();
    const targetCombo = isHardMatch ? 5 : 4;
    const comboGoalMet = this.maxCombo >= targetCombo;

    // [PLACEHOLDER] E3: 轻松档三星 = 破完2盾 + 零话柄 + 至少1次成句弱点命中
    const easyStars: number | undefined = isEasyMatch
      ? !victory
        ? 0
        : allShieldsBroken
        ? 1 + (zeroGrudge ? 1 : 0) + (hasEasyWeaknessHit ? 1 : 0)
        : 1
      : undefined;

    const matchStars: number = isEasyMatch
      ? (easyStars ?? 0)
      : !victory
      ? 0
      : 1 + (hasSShot ? 1 : 0) + (comboGoalMet ? 1 : 0);

    const starGoals = isEasyMatch
      ? [
          {
            label: `破完${targetShields}盾`,
            met: allShieldsBroken,
            progressText: allShieldsBroken ? `破完${targetShields}盾` : `破${this.shieldsBroken}/${targetShields}盾`,
          },
          {
            label: '零话柄',
            met: zeroGrudge,
            progressText: zeroGrudge ? '零话柄' : `话柄${this.grudgeCount}次`,
          },
          {
            label: '弱点命中',
            met: hasEasyWeaknessHit,
            progressText: hasEasyWeaknessHit ? `弱点×${this.formedWeaknessHitCount}` : '未中弱点',
          },
        ]
      : [
          {
            label: `破完${targetShields}盾`,
            met: allShieldsBroken,
            progressText: allShieldsBroken ? `破完${targetShields}盾` : `破${this.shieldsBroken}/${targetShields}盾`,
          },
          {
            label: 'S级金句',
            met: hasSShot,
            progressText: hasSShot ? '拿S级' : '未出S级',
          },
          {
            label: `${targetCombo}连击`,
            met: comboGoalMet,
            progressText: comboGoalMet ? `${targetCombo}连击` : `${this.maxCombo}/${targetCombo}连`,
          },
        ];

    // High-leverage "差一点就三星" / next-tier hook directly above the Replay / Ad button
    const canReviveNow = outcome !== 'victory' && !this.reviveUsed;
    const shieldsLeft = Math.max(0, targetShields - this.shieldsBroken);
    let nearMissHook = '';
    let nearMissUrgent = true;
    if (!victory) {
      if (shieldsLeft === 1) {
        nearMissHook = canReviveNow
          ? outcome === 'overtime_fail'
            ? `就差 1 盾通关！看广告续时 +30s 直接拿下第 ${targetShields} 盾！`
            : `就差 1 盾通关！喝杯冰美式续命直接拿下第 ${targetShields} 盾！`
          : `就差 1 盾通关！已破 ${this.shieldsBroken}/${targetShields} 盾，再来一局直接拿下！`;
      } else if (this.shieldsBroken > 0) {
        nearMissHook = canReviveNow
          ? outcome === 'overtime_fail'
            ? `还差 ${shieldsLeft} 盾通关！看广告续时 +30s 继续抢破防线！`
            : `还差 ${shieldsLeft} 盾通关！看广告恢复 60% 忍耐继续反击！`
          : `还差 ${shieldsLeft} 盾通关！趁手感正热，再切一局冲破防线！`;
      } else {
        nearMissHook = canReviveNow
          ? outcome === 'overtime_fail'
            ? '还差一点破盾！看广告加时 30s，点「老板」+【动】+「！」抢破首盾！'
            : '差点顶住！看广告续命 60% 忍耐，优先点「老板」+【动】+「！」破首盾！'
          : '差一点破盾！优先点「老板」+ 橙色【动】字 +「！」抢破第 1 盾！';
      }
    } else if (matchStars === 3) {
      nearMissUrgent = false;
      nearMissHook = isEasyMatch
        ? '轻松三星全达成！去标准档（120s · 4盾）继续冲三星！'
        : !isHardMatch
        ? '标准三星全达成！去困难档（150s · 5盾）挑战满星！'
        : '困难三星全满达成！你是真正的职场断章大宗师！';
    } else if (isEasyMatch) {
      if (zeroGrudge && !hasEasyWeaknessHit) {
        nearMissHook = '差一点就三星！本局零话柄但未命中弱点，下局看准弱点戳一发直冲满星！';
      } else if (!zeroGrudge && hasEasyWeaknessHit) {
        nearMissHook =
          this.grudgeCount === 1
            ? '差一点就三星！已命中弱点、仅 1 次话柄，下局零失误直接满星！'
            : `差一点就三星！已命中弱点但有 ${this.grudgeCount} 次话柄，下局句句成句冲满星！`;
      } else {
        nearMissHook = '差 2 项冲三星！下局保持零话柄 + 至少戳中 1 次弱点！';
      }
    } else if (matchStars === 2) {
      if (!comboGoalMet) {
        const comboGap = Math.max(1, targetCombo - this.maxCombo);
        nearMissHook = `差一点就三星！最高 ${this.maxCombo} 连击（只差 ${comboGap} 连击冲 ${targetCombo}x），再来一局！`;
      } else {
        nearMissHook = '差一点就三星！只差 1 发弱点/倒装 S 级金句即可满星！';
      }
    } else {
      nearMissHook = `差 2 项冲三星！下局凑 ${targetCombo} 连击 + 弱点 S 级金句直冲满星！`;
    }

    if (victory) {
      if (isEasyMatch) {
        this.meta.easyCleared = true;
        if (typeof easyStars === 'number') {
          this.meta.easyBestStars = Math.max(this.meta.easyBestStars ?? 0, easyStars);
        }
      } else if (!this.isTutorialMatch && isHardMatch) {
        this.meta.hardCleared = true;
        this.meta.hardBestStars = Math.max(this.meta.hardBestStars ?? 0, matchStars);
      } else if (!this.isTutorialMatch) {
        this.meta.normalBestStars = Math.max(this.meta.normalBestStars ?? 0, matchStars);
      }
    }
    const unlockedHardNow = victory && !this.isTutorialMatch && this.difficulty === 'normal' && !this.meta.normalCleared;
    if (unlockedHardNow) {
      this.meta.normalCleared = true;
    }
    if (this.firedQuotesLog.length > 0) {
      if (!this.meta.quoteWall) this.meta.quoteWall = [];
      for (const q of this.firedQuotesLog) {
        this.meta.quoteWall.push(q);
      }
      const pinnedItems = this.meta.quoteWall.filter((q) => q.pinned);
      const unpinnedItems = this.meta.quoteWall
        .filter((q) => !q.pinned)
        .sort((a, b) => b.damage - a.damage);
      const maxUnpinned = Math.max(0, 30 - pinnedItems.length);
      this.meta.quoteWall = [...pinnedItems.slice(0, 30), ...unpinnedItems.slice(0, maxUnpinned)];
    }
    this.meta.totalMatches = (this.meta.totalMatches ?? 0) + 1;
    this.meta.totalShieldsBroken = (this.meta.totalShieldsBroken ?? 0) + this.shieldsBroken;
    this.saveMeta();
    if (unlockedHardNow) {
      this.showToast('标准模式通关！已解锁特别话题「裁员谈话」！', '#FACC15', 3.4, 'sparkle');
    }

    const timeSurvived = Math.round(this.elapsedSec);
    let rankTitle = '清醒打工人';
    let verdict = '“断章取义小试牛刀，老板话术没能把你PUA住！”';
    if (this.isTutorialMatch && victory) {
      rankTitle = earlyLeaveSec >= 15 ? '反骨特训王' : '轻松反杀手';
      verdict = '“2波矛头特训通关！已掌握【老板反杀 / 我苟住】与冰冻金词，去标准档继续反杀！”';
    } else if (outcome === 'collapse_fail') {
      if (this.totalCounters === 0) {
        rankTitle = '工位隐身人';
        verdict = '“一刀没切、一句没怼，全靠硬扛老板话术，忍耐度直接归零！”';
      } else {
        rankTitle = '被长篇大饼压垮的牛马';
        verdict = '“忍耐度归零！快点击「加班续命」把老板的废话切个稀碎！”';
      }
    } else if (outcome === 'overtime_fail') {
      if (this.totalCounters === 0) {
        rankTitle = '工位隐身人';
        verdict = '“一刀没切、一句没怼，工位摸鱼到下班点还是被老板抓包加班！”';
      } else if (this.shieldsBroken >= 1) {
        rankTitle = '差一点准时下班';
        verdict = `“已击破 ${this.shieldsBroken}/${this.targetBossCount} 波护盾，就差临门一脚！加快切字把剩余老板也抬走！”`;
      } else {
        rankTitle = '加班留守打工人';
        verdict = '“下班点到了还没打穿老板防线！优先点「老板」+ 动作 +「！」抢破第一波护盾！”';
      }
    } else if (isEasyMatch && easyStars === 3) {
      rankTitle = '轻松满星反杀王';
      verdict =
        earlyLeaveBonus > 0
          ? `“零话柄 + 弱点命中 + 破完${targetShields}盾三星达成！提前 ${earlyLeaveSec} 秒下班，去标准档继续冲！”`
          : `“零话柄 + 弱点命中 + 破完${targetShields}盾三星达成！句句精准成句，老板全程没脾气！”`;
    } else if (!isEasyMatch && !isHardMatch && matchStars === 3) {
      rankTitle = '标准满星反杀王';
      verdict = `“破完${targetShields}盾 + S级金句 + ${targetCombo}连击三星全满！老板话术被你按在地上摩擦！”`;
    } else if (isHardMatch && matchStars === 3) {
      rankTitle = '困难满星大宗师';
      verdict = `“全波暗语试探 + 破完${targetShields}盾 + S级${targetCombo}连击三星全满！老板彻底词穷！”`;
    } else if (earlyLeaveSec >= 10) {
      rankTitle = '提前打卡反杀王';
      verdict = `“提前 ${earlyLeaveSec} 秒打穿老板防线，早退摸鱼奖 +${earlyLeaveBonus} 分，今天最先冲出电梯！”`;
    } else if (this.shieldsBroken >= 3 || this.totalCounters >= 8) {
      rankTitle = '断章取义大宗师';
      verdict = '“句句精准摘字反杀，把主管的派活原封不动甩回他脸上！”';
    } else if (this.shieldsBroken >= 1) {
      rankTitle = '职场剪刀手';
      verdict =
        earlyLeaveBonus > 0
          ? `“废话全切掉！提前 ${earlyLeaveSec} 秒准时下班，摸鱼奖 +${earlyLeaveBonus} 分！”`
          : '“废话全切掉，只留一句「你搞定！」，今天准时下班！”';
    }

    const sortedQuotes = [...this.firedQuotesLog].sort((a, b) => b.damage - a.damage);
    const bestQuote = sortedQuotes[0] ?? null;
    const seen = new Set<string>();
    const topQuotes: FiredQuoteRecord[] = [];
    for (const q of sortedQuotes) {
      if (!seen.has(q.text)) {
        seen.add(q.text);
        topQuotes.push(q);
        if (topQuotes.length >= 3) break;
      }
    }
    const maxShotDmg = bestQuote?.damage ?? 0;
    const damageGrade: SettlementSummary['damageGrade'] =
      this.totalCounters === 0
        ? 'C'
        : victory && (maxShotDmg >= 120 || (this.shieldsBroken >= 2 && earlyLeaveSec >= 12))
        ? 'SSS'
        : victory && (maxShotDmg >= 85 || this.shieldsBroken >= 2)
        ? 'S'
        : maxShotDmg >= 55 || this.totalCounters >= 3 || this.shieldsBroken >= 1
        ? 'A'
        : !victory && this.shieldsBroken === 0 && maxShotDmg < 40
        ? 'C'
        : 'B';

    const isPracticeMatch = this.lobbyMode === 'practice' || this.isTutorialMatch;
    const activeTopic = isPracticeMatch ? null : this.getActiveTopic();
    const difficultyLabel =
      this.difficulty === 'easy'
        ? '轻松'
        : this.difficulty === 'hell'
        ? '困难'
        : '标准';
    if (victory && !this.isTutorialMatch && this.difficulty === 'hell') {
      rankTitle = earlyLeaveSec >= 6 ? '反骨修罗·满级打工人' : '地狱话术粉碎机';
      verdict = `“锁槽、乱码、暗语全破！${this.targetBossCount}波高压老板被你迎面切碎${earlyLeaveBonus > 0 ? `，还抢下 +${earlyLeaveBonus} 早退奖` : ''}！”`;
    }
    const careerRankTitle = this.getCareerRankTitle().title;
    const activeStreak = this.getActiveDailyStreak();
    const modeCode =
      !this.isTutorialMatch && this.topicMode === 'daily'
        ? `今日同题(${this.dailyDateKey.slice(5)})`
        : '专项练习';
    const quoteFrag = bestQuote ? `·最佳金句「${bestQuote.text}」` : '';
    const streakFrag = activeStreak > 0 ? `·连胜${activeStreak}天` : '';
    const spearheadPersona = this.isSpeakerSideEnabled()
      ? evaluateSpearheadPersona(this.firedQuotesLog)
      : undefined;
    const personaFrag = spearheadPersona ? `·人设[${spearheadPersona.title}]` : '';
    const topicLabel = activeTopic ? activeTopic.title : (this.isTutorialMatch ? '新手教学' : '专项练习');
    const battleReportCode = `【就是字面意思|${modeCode}】${topicLabel}(${difficultyLabel}) ${this.score}分[${damageGrade}]·破${this.shieldsBroken}盾${streakFrag}${personaFrag}${quoteFrag} · 段位[${careerRankTitle}]`;

    const runPerkSummaries = this.activeRunPerks.map((p) => ({
      id: p.id,
      title: p.title,
      archetype: p.archetype,
      accentColor: p.accentColor,
    }));
    const buildTitle =
      runPerkSummaries.length >= 2
        ? `${runPerkSummaries[0].archetype} × ${runPerkSummaries[1].archetype}`
        : runPerkSummaries.length === 1
        ? `${runPerkSummaries[0].archetype} · ${runPerkSummaries[0].title}`
        : undefined;

    let nextTierChallenge: SettlementSummary['nextTierChallenge'];
    if (this.isTutorialMatch && victory) {
      nextTierChallenge = { label: '冲标准档', actionKind: 'next_diff', targetDiff: 'normal' };
    } else if (victory && this.difficulty === 'easy') {
      nextTierChallenge = { label: '升标准档', actionKind: 'next_diff', targetDiff: 'normal' };
    } else if (victory && this.difficulty === 'normal') {
      nextTierChallenge = { label: '冲困难档', actionKind: 'next_diff', targetDiff: 'hell' };
    } else if (victory && this.difficulty === 'hell') {
      nextTierChallenge = { label: '换题再撕', actionKind: 'switch_topic' };
    } else if (!this.isTutorialMatch && this.lobbyMode === 'topic') {
      nextTierChallenge = { label: '换个话题', actionKind: 'switch_topic' };
    }

    this.settlement = {
      victory,
      outcome,
      isTutorial: this.isTutorialMatch,
      timeSurvived,
      earlyLeaveSec,
      earlyLeaveBonus,
      shieldsBroken: this.shieldsBroken,
      totalCounters: this.totalCounters,
      maxCombo: this.maxCombo,
      score: this.score,
      bestScore: this.meta.bestScore,
      isNewBest,
      canRevive: canReviveNow,
      doubleScoreAvailable:
        !this.settlementDoubleUsed &&
        this.score > 0 &&
        (outcome === 'victory' || this.reviveUsed),
      doubleScoreUsed: this.settlementDoubleUsed,
      doubleScoreCtaLabel: (() => {
        const doubled = this.score * 2;
        if (!this.isTutorialMatch && this.meta.bestScore > 0 && this.score <= this.meta.bestScore && doubled > this.meta.bestScore) {
          return '看广告积分翻倍 ×2 (破个人新高!)';
        }
        const rankStep =
          this.meta.bestScore < 800 && doubled >= 800
            ? '升工位小刺头!'
            : this.meta.bestScore < 2500 && doubled >= 2500
            ? '升反卷急先锋!'
            : this.meta.bestScore < 6000 && doubled >= 6000
            ? '升职场剪刀手!'
            : this.meta.bestScore < 12000 && doubled >= 12000
            ? '冲断章大宗师!'
            : '';
        if (rankStep) {
          return `看广告积分翻倍 ×2 (${rankStep})`;
        }
        return this.score >= 1000
          ? `看广告积分翻倍 (+${this.score}分)`
          : '看广告本局积分翻倍 (×2)';
      })(),
      rankTitle,
      verdict,
      damageGrade,
      bestQuote,
      topQuotes,
      difficultyLabel,
      topicTitle: topicLabel,
      topicMode: this.topicMode,
      dailyDateKey: this.dailyDateKey,
      isNewDailyBest,
      isSeasonalTopic: Boolean(activeTopic?.isSeasonal),
      dailyStreak: activeStreak,
      careerRankTitle,
      battleReportCode,
      bossVisualId: this.bossVisualId,
      bossName: this.bossName,
      bossQuote: this.bossQuote,
      matchStars,
      starGoals,
      nearMissHook,
      nearMissUrgent,
      easyStars,
      easyStarDetails: isEasyMatch
        ? {
            shieldsBroken: this.shieldsBroken,
            targetShields,
            grudgeCount: this.grudgeCount,
            zeroGrudge,
            allShieldsBroken,
          }
        : undefined,
      spearheadPersona,
      runPerks: runPerkSummaries.length > 0 ? runPerkSummaries : undefined,
      buildTitle,
      newBossUnlocks: this.runNewBossUnlocks.length > 0 ? [...this.runNewBossUnlocks] : undefined,
      newHotwordUnlocks: this.runNewHotwordUnlocks.length > 0 ? [...this.runNewHotwordUnlocks] : undefined,
      nextTierChallenge,
    };

    const dynamicShareTitle = bestQuote
      ? `今天我用『${bestQuote.text}』把${bestQuote.bossName ?? '老板'}噎住了！(${bestQuote.damage}伤${bestQuote.grade}级)`
      : victory
      ? `我在《就是字面意思》「${topicLabel}」拆碎了老板全部话术，准时下班！`
      : outcome === 'overtime_fail'
      ? `差点准时下班！《就是字面意思》「${topicLabel}」还差一步反杀老板！`
      : `老板的话术太能PUA了，快来帮我断章反杀！`;
    this.bridge.setupShareConfig?.(dynamicShareTitle);

    this.bridge.playSound(victory ? 'victory' : 'gameover');
    this.syncBgm();
  }

  private pushParticle(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      const dropIdx = this.particles.findIndex((item) => item.kind !== 'ring' && item.kind !== 'text');
      if (dropIdx >= 0) {
        this.particles.splice(dropIdx, 1);
      } else {
        this.particles.shift();
      }
    }
    this.particles.push(p);
  }

  private emitRing(x: number, y: number, color: string, maxRadius: number, maxLife = 0.36): void {
    this.pushParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 10 * this.layout.scale,
      color,
      life: 0,
      maxLife,
      rotation: 0,
      vRot: 0,
      kind: 'ring',
      maxRadius,
    });
  }

  private emitMote(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size: number,
    maxLife: number,
    secondaryColor?: string
  ): void {
    this.pushParticle({
      x,
      y,
      vx,
      vy,
      size,
      color,
      secondaryColor,
      life: 0,
      maxLife,
      rotation: 0,
      vRot: 0,
      kind: 'mote',
    });
  }

  private emitCyberBurst(x: number, y: number, intensity: 'hit' | 'heavy' | 'shield_break'): void {
    const { scale } = this.layout;
    const neonCyan = '#00F5D4';
    const neonMagenta = '#FF2A85';
    const neonViolet = '#A855F7';
    const neonYellow = '#FDE047';

    // 1. Chromatic shockwave rings
    if (intensity === 'hit') {
      this.emitRing(x, y, neonCyan, 68 * scale);
    } else if (intensity === 'heavy') {
      this.emitRing(x - 4 * scale, y, neonCyan, 96 * scale);
      this.emitRing(x + 4 * scale, y, neonMagenta, 82 * scale);
    } else {
      this.emitRing(x - 5 * scale, y, neonCyan, 145 * scale);
      this.emitRing(x + 5 * scale, y, neonMagenta, 122 * scale);
      this.emitRing(x, y, neonYellow, 96 * scale);
    }

    // 2. Horizontal neon glitch tear bars
    const glitchCount = intensity === 'shield_break' ? 16 : intensity === 'heavy' ? 10 : 5;
    for (let i = 0; i < glitchCount; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const spd = (140 + Math.random() * 240) * scale;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 34 * scale,
        y: y + (Math.random() - 0.5) * 42 * scale,
        vx: dir * spd,
        vy: (Math.random() - 0.5) * 44 * scale,
        size: (5 + Math.random() * 6) * scale,
        color: i % 3 === 0 ? neonMagenta : i % 3 === 1 ? neonCyan : neonYellow,
        secondaryColor: i % 2 === 0 ? neonCyan : neonMagenta,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.2,
        rotation: 0,
        vRot: 0,
        kind: 'glitch_bar',
      });
    }

    // 3. Holographic hexagonal shield fragments
    const hexCount = intensity === 'shield_break' ? 16 : intensity === 'heavy' ? 11 : 6;
    for (let i = 0; i < hexCount; i++) {
      const ang = (Math.PI * 2 * i) / hexCount + (Math.random() - 0.5) * 0.4;
      const spd = (95 + Math.random() * 210) * scale;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40 * scale,
        size: (6 + Math.random() * 5) * scale,
        color: i % 2 === 0 ? neonCyan : neonViolet,
        secondaryColor: neonMagenta,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.28,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
        kind: 'hex_shard',
      });
    }

    // 4. Jagged cyberpunk electric arcs
    const arcCount = intensity === 'shield_break' ? 12 : intensity === 'heavy' ? 8 : 4;
    for (let i = 0; i < arcCount; i++) {
      const ang = (Math.PI * 2 * i) / arcCount + (Math.random() - 0.5) * 0.5;
      const spd = (120 + Math.random() * 190) * scale;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (11 + Math.random() * 9) * scale,
        color: i % 2 === 0 ? neonCyan : neonMagenta,
        secondaryColor: '#FFFFFF',
        life: 0,
        maxLife: 0.22 + Math.random() * 0.16,
        rotation: ang,
        vRot: (Math.random() - 0.5) * 8,
        kind: 'cyber_arc',
      });
    }

    // 5. Floating digital glitch code tokens on heavy hit / shield break
    if (intensity === 'heavy' || intensity === 'shield_break') {
      const codes =
        intensity === 'shield_break'
          ? ['SHIELD_0', 'SYS_ERR', 'BREAK!', '0x00', 'CRITICAL']
          : ['0xFF', 'ERR!', 'PUA_0', 'CRIT'];
      const codeCount = intensity === 'shield_break' ? 6 : 3;
      for (let i = 0; i < codeCount; i++) {
        const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
        const spd = (65 + Math.random() * 105) * scale;
        this.pushParticle({
          x: x + (Math.random() - 0.5) * 28 * scale,
          y: y + (Math.random() - 0.5) * 24 * scale,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 24 * scale,
          size: (10 + Math.random() * 3) * scale,
          color: i % 2 === 0 ? neonCyan : neonMagenta,
          secondaryColor: '#FFFFFF',
          text: codes[i % codes.length],
          life: 0,
          maxLife: 0.48 + Math.random() * 0.2,
          rotation: 0,
          vRot: 0,
          kind: 'text',
        });
      }
    }
  }

  private emitParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: Particle['kind']
  ): void {
    const cappedCount = this.particles.length > MAX_PARTICLES * 0.75 ? Math.min(count, 6) : count;
    for (let i = 0; i < cappedCount; i++) {
      const ang = (Math.PI * 2 * i) / cappedCount + (Math.random() - 0.5) * 0.5;
      const spd = 70 + Math.random() * 190;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: kind === 'shard' ? 6 + Math.random() * 5 : 4 + Math.random() * 4,
        color,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.28,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        kind,
      });
    }
  }

  private spawnCallout(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string,
    isCrit = false,
    icon?: VectorIconKind,
    badgeText?: string
  ): void {
    if (this.callouts.length >= MAX_CALLOUTS) {
      const nonCritIdx = this.callouts.findIndex((c) => !c.isCrit);
      if (nonCritIdx >= 0) {
        this.callouts.splice(nonCritIdx, 1);
      } else {
        this.callouts.shift();
      }
    }
    this.callouts.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 16,
      vy: -46 * this.layout.scale,
      icon,
      text,
      subtext,
      badgeText,
      color,
      life: 0,
      maxLife: isCrit ? 1.25 : 0.95,
      scale: 1,
      isCrit,
    });
  }

  private findUiButtonAt(x: number, y: number): UIButton | null {
    // 1. Exact inside-bounds hit takes strict priority so tightly spaced segmented buttons never cross-trigger
    for (let i = this.uiButtons.length - 1; i >= 0; i--) {
      if (pointInRect(x, y, this.uiButtons[i].rect, 0)) {
        return this.uiButtons[i];
      }
    }
    // 2. Small edge forgiveness outside button bounds: pick closest button center within 6px
    let best: UIButton | null = null;
    let bestDist = Infinity;
    for (let i = this.uiButtons.length - 1; i >= 0; i--) {
      const btn = this.uiButtons[i];
      if (pointInRect(x, y, btn.rect, 6)) {
        const cx = btn.rect.x + btn.rect.w * 0.5;
        const cy = btn.rect.y + btn.rect.h * 0.5;
        const d = dist(x, y, cx, cy);
        if (d < bestDist) {
          bestDist = d;
          best = btn;
        }
      }
    }
    return best;
  }

  private sliceSegmentAcrossBanners(x1: number, y1: number, x2: number, y2: number, slicedSet: Set<number>): void {
    const pad = 6 * this.layout.scale;
    const bannerSnapshot = [...this.banners];
    for (let i = bannerSnapshot.length - 1; i >= 0; i--) {
      const b = bannerSnapshot[i];
      if (!this.banners.includes(b)) continue;
      // Broad check against banner bbox first
      if (!segmentIntersectsRect(x1, y1, x2, y2, b, pad + 6)) continue;
      const tokenSnapshot = [...b.tokens];
      for (const tok of tokenSnapshot) {
        if (!this.banners.includes(b)) break;
        if (tok.removed || slicedSet.has(tok.id)) continue;
        const absRect: Rect = {
          x: b.x + tok.localX,
          y: b.y + tok.localY,
          w: tok.w,
          h: tok.h,
        };
        if (segmentIntersectsRect(x1, y1, x2, y2, absRect, pad)) {
          slicedSet.add(tok.id);
          this.sliceToken(b, tok, x1, y1, x2, y2);
        }
      }
    }
  }

  // Unified Touch & Mouse Input Handlers
  public handleTouchStart(x: number, y: number): void {
    if (this.adAwaitingExternal) return;
    const hitBtn = this.findUiButtonAt(x, y);
    this.pressedButtonId = hitBtn ? hitBtn.id : null;

    if (this.adSession || this.state !== 'PLAYING') {
      return;
    }

    const hitSlot = this.layout.sentenceSlotRects.some((r) => pointInRect(x, y, r, 6));
    this.pointer = {
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      maxDist: 0,
      mode: 'undecided',
      startedOnUiOrSlot: Boolean(hitBtn) || hitSlot,
      slicedTokenIds: new Set(),
    };
  }

  public handleTouchMove(x: number, y: number): void {
    if (this.adAwaitingExternal) return;
    const hoverBtn = this.findUiButtonAt(x, y);
    this.hoveredButtonId = hoverBtn ? hoverBtn.id : null;

    if (this.adSession || this.state !== 'PLAYING' || !this.pointer) {
      return;
    }

    const p = this.pointer;
    p.maxDist = Math.max(p.maxDist, dist(p.startX, p.startY, x, y));

    if (!p.startedOnUiOrSlot && p.maxDist > SLICE_THRESHOLD_PX) {
      if (p.mode === 'undecided') {
        p.mode = 'slice';
        this.bridge.playSound('slash_whoosh');
        if (this.slashTrail.length >= MAX_SLASH_TRAIL) this.slashTrail.shift();
        this.slashTrail.push({ x: p.startX, y: p.startY, age: 0 });
        this.sliceSegmentAcrossBanners(p.startX, p.startY, x, y, p.slicedTokenIds);
      } else {
        this.sliceSegmentAcrossBanners(p.lastX, p.lastY, x, y, p.slicedTokenIds);
      }
      const segDx = x - p.lastX;
      const segDy = y - p.lastY;
      const segLen = Math.hypot(segDx, segDy);
      if (segLen >= 9 * this.layout.scale && this.particles.length < MAX_PARTICLES - 4) {
        const nx = -segDy / segLen;
        const ny = segDx / segLen;
        const side = Math.random() < 0.5 ? 1 : -1;
        this.emitMote(
          (p.lastX + x) * 0.5,
          (p.lastY + y) * 0.5,
          nx * side * (28 + Math.random() * 44) * this.layout.scale,
          ny * side * (28 + Math.random() * 44) * this.layout.scale,
          '#7DD3FC',
          (2.1 + Math.random() * 1.1) * this.layout.scale,
          0.2,
          '#FFFFFF'
        );
      }
      if (this.slashTrail.length >= MAX_SLASH_TRAIL) this.slashTrail.shift();
      this.slashTrail.push({ x, y, age: 0 });
    }

    p.lastX = x;
    p.lastY = y;
  }

  public handleTouchEnd(x: number, y: number): void {
    if (this.adAwaitingExternal) return;
    const pressedId = this.pressedButtonId;
    this.pressedButtonId = null;

    const p = this.pointer;
    this.pointer = null;

    // If ad overlay, modal or paused, allow standard UI button tap only
    const hitBtn = this.findUiButtonAt(x, y);
    if (this.adSession || this.state !== 'PLAYING') {
      if (hitBtn && (!pressedId || hitBtn.id === pressedId)) {
        this.buttonRipple = { x, y, timer: 0, duration: 0.25 };
        hitBtn.action();
      }
      return;
    }

    // Gesture > 10px was a SLICE -> do not trigger tap!
    if (p && (p.mode === 'slice' || p.maxDist > SLICE_THRESHOLD_PX)) {
      return;
    }

    // Clean TAP (displacement <= 10px)
    if (hitBtn && (!pressedId || hitBtn.id === pressedId)) {
      this.buttonRipple = { x, y, timer: 0, duration: 0.25 };
      hitBtn.action();
      return;
    }

    // 1. Tap on bottom 「反击句槽」 slot -> remove/return token (or prompt IAA unlock / shake if locked)
    for (let i = 0; i < this.layout.sentenceSlotRects.length; i++) {
      if (pointInRect(x, y, this.layout.sentenceSlotRects[i], 7)) {
        if (i === this.lockedSlotIndex) {
          this.lockedSlotShakeTimer = 0.28;
          this.bridge.playSound('slot_locked');
          this.bridge.vibrate('light');
          if (this.difficulty === 'hell' && !this.hardAssistUsed && !this.isTutorialMatch) {
            this.promptHardIntelAd();
          } else {
            this.showToast(`第${i + 1}格本波已被锁定！`, '#F43F5E', 1.6);
          }
          return;
        }
        this.removeSlotAt(i);
        return;
      }
    }

    // 2. Tap on a token inside a falling work-chat message -> pick closest matching tile into 「反击句槽」
    const tapPad = 6 * this.layout.scale;
    let bestHit: { banner: SentenceBanner; tok: BannerToken; d: number } | null = null;
    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      for (const tok of b.tokens) {
        if (tok.removed) continue;
        const absRect: Rect = {
          x: b.x + tok.localX,
          y: b.y + tok.localY,
          w: tok.w,
          h: tok.h,
        };
        if (pointInRect(x, y, absRect, tapPad)) {
          const d = dist(x, y, absRect.x + absRect.w * 0.5, absRect.y + absRect.h * 0.5);
          if (!bestHit || d < bestHit.d) {
            bestHit = { banner: b, tok, d };
          }
        }
      }
    }
    if (bestHit) {
      this.pickTokenToSlot(bestHit.banner, bestHit.tok);
    }
  }

  public handleWheel(_deltaY: number): void {
    // Direct 9:16 single-screen play
  }

  public handleKeyDown(key: string): void {
    if (key === 'Escape') {
      if (this.selectedPosterQuote) {
        this.closeQuotePoster();
        return;
      }
      if (this.showQuoteWallModal) {
        this.closeQuoteWall();
        return;
      }
      if (this.showComparisonShareModal) {
        this.closeComparisonShare();
        return;
      }
    }
    if (this.state === 'PLAYING') {
      if (key === 'Enter' || key === ' ') {
        this.fireSentence();
      } else if (key === 'Escape' || key === 'p' || key === 'P') {
        this.togglePause();
      }
    } else if (
      (this.state === 'COUNTDOWN' || this.state === 'PAUSED') &&
      (key === 'Escape' || key === 'p' || key === 'P')
    ) {
      this.togglePause();
    }
  }
}

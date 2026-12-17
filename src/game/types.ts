export type GameState =
  | 'INIT'
  | 'LOBBY'
  | 'STAGE_SELECT'
  | 'TALENTS'
  | 'CODEX'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'SHIELD_BREAK'
  | 'PERK_DRAFT'
  | 'SLACKER_EVENT'
  | 'WAVE_TRANSITION'
  | 'BOSS_PHASE_SHIFT'
  | 'BOSS_BLOWOUT'
  | 'AHA_REVERSAL'
  | 'HITSTOP_OR_OVERDRIVE'
  | 'PAUSED'
  | 'SETTLEMENT';

export type RunPerkId =
  | 'boss_overkill'
  | 'taichi_zen'
  | 'fast_gild'
  | 'hotword_crit'
  | 'tone_master'
  | 'rebel_surge'
  | 'thick_skin'
  | 'weakness_snipe';

export interface RunPerkSpec {
  id: RunPerkId;
  title: string;
  archetype: string;
  desc: string;
  shortTag: string;
  icon: VectorIconKind;
  paperBg: string;
  accentColor: string;
  inkColor: string;
}

export type QuoteWallTab = 'damage' | 'bosses' | 'hotwords' | 'rivals';

export interface BossArchiveEntry {
  breaks: number;
  bestQuote?: string;
  bestDamage?: number;
  firstBrokenAt?: number;
}

export interface HotwordCollectionEntry {
  count: number;
  bestQuote?: string;
  bestDamage?: number;
  unlockedAt?: number;
}

export interface HotwordCodexSpec {
  word: string;
  category: '反卷' | '搞钱' | '黑话' | '反画饼';
  flavor: string;
  accentColor: string;
}

export interface WorkstationEvent {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  description: string;
  effectType:
    | 'coffee_speed'
    | 'noise_cancelling'
    | 'delay_meeting'
    | 'toilet_haven'
    | 'pass_the_buck'
    | 'ai_copilot'
    | 'salary_day';
  color: string;
}

export type WordTileKind =
  | 'normal'
  | 'high_risk'
  | 'pie_shield'
  | 'glue'
  | 'mirror'
  | 'encrypted'
  | 'chained';

export type TileRole = 'word' | 'punct';

export type GrammarRole = 'subject' | 'verb' | 'particle' | 'punct';

export type SemanticTone = 'slacker' | 'pierce' | 'jargon' | 'madness';

export interface SyntaxBadge {
  id: string;
  label: string;
  detail: string;
  color: string;
}

export interface EnemyTile {
  id: number;
  text: string;
  originalText: string;
  mutatedText?: string;
  kind: WordTileKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rotation: number;
  damage: number;
  shieldValue: number;
  hp: number;
  maxHp: number;
  glueProgress: number; // 0..1
  tapeRipped: boolean;
  mutated: boolean;
  revealed: boolean;
  isShieldSource?: boolean;
  rewardAmmo: string[];
  hitFlash: number;
  attackTimer: number;
  maxAttackTimer: number;
  lane: number;
}

export interface AmmoTile {
  id: number;
  text: string;
  role: TileRole;
  grammarRole?: GrammarRole;
  semanticTone?: SemanticTone;
  baseDamage: number;
  punctBonus: number;
  isSystemFallback?: boolean;
  popAnim: number;
  isFakeGold?: boolean;
  speakerSide?: SpeakerSide;
}

export type Block = AmmoTile;

export interface EditorSlot {
  index: number;
  tile: AmmoTile | null;
}

export interface Projectile {
  id: number;
  text: string;
  formulaTitle: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  color: string;
  isUltimate: boolean;
  isCrit?: boolean;
  critTier?: 'normal' | 'formula' | 'crit' | 'ultimate';
  comboChainCount?: number;
  syntaxBadges?: string[];
  damage: number;
  pierceShield: boolean;
  trueDamage: boolean;
  radius: number;
  damageApplied?: boolean;
  comboMatch?: DynamicComboMatch;
  isBigPoster?: boolean;
  hitWeakness?: boolean;
  sourceSentence?: string;
  counterTokens?: { text: string; posTag: WordPosTag; isKeyword: boolean }[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  secondaryColor?: string;
  life: number;
  maxLife: number;
  text?: string;
  rotation: number;
  vRot: number;
  kind: 'shard' | 'spark' | 'text' | 'ring' | 'glitch_bar' | 'hex_shard' | 'cyber_arc' | 'mote';
  maxRadius?: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  vx?: number;
  gravity?: number;
  rotation?: number;
  icon?: VectorIconKind;
  text: string;
  subtext?: string;
  badgeText?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  fontScale?: number;
  isCrit?: boolean;
  critTier?: 'normal' | 'formula' | 'crit' | 'ultimate';
}

export type FormulaCategory = 'ultimate' | 'formula' | 'egg' | 'fallback';

export interface FormulaDefinition {
  id: string;
  category: FormulaCategory;
  name: string;
  recipeText: string;
  requiredGroups: string[][];
  minMatches?: number;
  description: string;
  battleEffectText: string;
  multiplier: number;
  color: string;
  unlockHint: string;
  replayQuip: string;
}

export type SemanticVisualFx =
  | 'none'
  | 'glitch_screen'
  | 'reflect_shield'
  | 'time_slow'
  | 'armor_shatter'
  | 'madness_overdrive'
  | 'backlash_burst';

export type WordOrderType =
  | 'canonical'
  | 'inverted'
  | 'madness_repeat'
  | 'slacker_heal'
  | 'particle_shield'
  | 'repeat_confuse'
  | 'partial'
  | 'clutter';

export interface FormulaMatchResult {
  definition: FormulaDefinition;
  matchedFormulas: FormulaDefinition[];
  matchedRulesCount: number;
  matchedWords: string[];
  syntaxTags: SyntaxBadge[];
  wordOrderType?: WordOrderType;
  comboMultiplier: number;
  sentenceTitle: string;
  isFreeSyntax: boolean;
  chainBonusRate: number;
  totalDamage: number;
  punctBonus: number;
  pierceShield: boolean;
  trueDamage: boolean;
  clearScreen: boolean;
  bounceFallingWords?: boolean;
  confuseSec: number;
  slowSec: number;
  shieldSec: number;
  reflectShieldSec: number;
  healAmount: number;
  reflectDamage: number;
  revealEncrypted: boolean;
  visualFx: SemanticVisualFx;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  bossName: string;
  bossTitle: string;
  bossImage: 'boss_pua' | 'boss_pie';
  durationSec: number;
  spawnIntervalSec: number;
  climaxIntervalSec?: number;
  volleyIntervalSec?: number;
  shield: number;
  hp: number;
  phases?: {
    name: string;
    subtitle: string;
    shield: number;
    hp: number;
    editorSlots: number;
    spawnIntervalSec: number;
  }[];
  mechanics: WordTileKind[];
  tutorialHint: string;
  rewardShards: number;
}

export type TalentBranchId = 'slacker' | 'crit_bomb' | 'reflect_shield';

export interface TalentNode {
  id: string;
  branch: TalentBranchId;
  level: 1 | 2 | 3;
  name: string;
  description: string;
  cost: number;
}

export interface SaveProfile {
  shards: number;
  unlockedStage: number; // 1..6
  stageStars: Record<number, number>;
  talents: Record<string, boolean>;
  unlockedCodex: string[];
  muted: boolean;
  totalShredded: number;
  totalMutated: number;
  totalFormulasFired: number;
  endlessBestScore: number;
}

export interface DiagnosisReport {
  victory: boolean;
  stageId: number;
  stageName: string;
  title: string;
  verdict: string;
  stars: number;
  shardsEarned: number;
  timeUsedSec: number;
  shredCount: number;
  mutateCount: number;
  formulaCount: number;
  eggCount: number;
  ultimateCount: number;
  maxCombo: number;
  newlyUnlockedCodex: string[];
  mvpQuote?: string;
  mvpDamage?: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BossMood = 'angry' | 'hit' | 'shocked' | 'dizzy';

export type VectorIconKind =
  | 'clock'
  | 'warning'
  | 'anger_vein'
  | 'sparkle'
  | 'burst'
  | 'pause'
  | 'confetti'
  | 'dizzy'
  | 'coffee'
  | 'replay'
  | 'bolt'
  | 'flame'
  | 'siren'
  | 'shield'
  | 'scissors'
  | 'ad_video';

export type WordPosTag = 'SUB' | 'VERB' | 'PUNCT';

export type SpeakerSide = 'self' | 'boss' | 'neutral';

export type DynamicComboKind =
  | 'formal_pierce'
  | 'inverted_retort'
  | 'madness_repeat'
  | 'slacker_chill'
  | 'flexible_retort'
  | 'mirror_reversal'
  | 'self_abasement'
  | 'normal_counter';

export interface DynamicComboMatch {
  kind: DynamicComboKind;
  title: string;
  effectLabel: string;
  color: string;
  accentColor: string;
  icon: VectorIconKind;
  bonusDamage: number;
  damageMult: number;
  shieldBonusDamage: number;
  repeatCount: number;
  interruptBanner: boolean;
  slowArenaSec: number;
  healEndurance: number;
  shakePower: number;
  speakerSide?: SpeakerSide;
  rebelEnergyBonus?: number;
}

export type ShieldWeaknessKind = 'retort' | 'blame' | 'madness' | 'slacker';

export type BannerSpecialKind = 'normal' | 'mention_all' | 'recalling';

export type BannerTokenFunc = 'blast' | 'freeze' | 'connector';

export type TopicId =
  | 'pie'
  | 'rush'
  | 'blame'
  | 'friday'
  | 'layoff'
  | 'kpi_season'
  | 'holiday_shift'
  | 'mid_year_review'
  | 'eleven_eleven_rush'
  | 'graduation_job_hunt'
  | 'annual_bonus_negotiation';

export type SentenceLengthTier = 'short' | 'medium' | 'long';

export type SyntaxRuleMode = 'easy_formal' | 'normal_three' | 'hard_all';

export interface BannerToken {
  id: number;
  text: string;
  posTag: WordPosTag;
  specialFunc?: BannerTokenFunc;
  isPunct: boolean;
  isKeyword: boolean;
  isFakeGold?: boolean;
  isGarbled?: boolean;
  removed: boolean;
  picked: boolean;
  row: number;
  col: number;
  localX: number;
  localY: number;
  w: number;
  h: number;
  shakeTimer: number;
  cutAnim?: number;
  popImpulse?: number;
  gildedAnim?: number;
  isCompound?: boolean;
  sourceSentence?: string;
  speakerSide?: SpeakerSide;
}

export interface SentenceBanner {
  id: number;
  fullText: string;
  chatTag: string;
  specialKind: BannerSpecialKind;
  tokens: BannerToken[];
  x: number;
  y: number;
  w: number;
  h: number;
  headerH: number;
  rowCount: number;
  rowHeights: number[];
  rowWidths: number[];
  vx: number;
  vy: number;
  splitSlowFactor: number;
  freezeTimer: number;
  recallTimer: number;
  maxRecallTimer: number;
  baseDamage: number;
  slicedCount: number;
  pickedCount: number;
  hitFlash: number;
  slowTimer: number;
  spawnAnim?: number;
  swayPhase?: number;
  gildThreshold?: number;
  gildProgress?: number;
  gildedBySlice?: boolean;
}

export interface LongSentenceSpec {
  fullText: string;
  tokens: string[];
  keywords: string[];
  chatTag?: string;
  specialKind?: BannerSpecialKind;
  lengthTier?: SentenceLengthTier;
  topicTags?: TopicId[];
}

export interface SlotTile {
  id: number;
  text: string;
  posTag: WordPosTag;
  isPunct: boolean;
  isKeyword: boolean;
  isFakeGold?: boolean;
  isCompound?: boolean;
  popAnim: number;
  slideOffsetX?: number;
  sourceSentence?: string;
  speakerSide?: SpeakerSide;
}

export interface SplitScrap {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  age: number;
  maxAge: number;
  color: string;
  kind?: 'paper' | 'wood' | 'ice';
  half?: 'left' | 'right';
}

export interface FlyingTileAnim {
  text: string;
  posTag: WordPosTag;
  isKeyword: boolean;
  isFakeGold?: boolean;
  isPunct: boolean;
  isCompound?: boolean;
  fromX: number;
  fromY: number;
  hoverX?: number;
  hoverY?: number;
  ctrlX?: number;
  ctrlY?: number;
  toX: number;
  toY: number;
  progress: number;
  targetSlotIndex: number;
  tileData: SlotTile;
  sourceSentence?: string;
}

export interface SlashTrailPoint {
  x: number;
  y: number;
  age: number;
}

export interface SlashFlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  maxAge: number;
}

export type BossVisualId = 'supervisor_cui' | 'director_pie' | 'vp_blame' | 'ceo_friday' | 'hr_layoff';

export interface BossWaveSpec {
  visualId: BossVisualId;
  bossName: string;
  statusHint: string;
  maxShield: number;
  weaknessKind: ShieldWeaknessKind;
  weaknessTag: string;
  quotes?: string[];
}

export interface FiredQuoteRecord {
  id?: string;
  text: string;
  sourceSentence: string;
  comboTitle: string;
  damage: number;
  hitWeakness: boolean;
  grade: 'SSS' | 'S' | 'A' | 'B' | 'C';
  pinned?: boolean;
  createdAt?: number;
  topicTitle?: string;
  difficultyLabel?: string;
  bossVisualId?: BossVisualId;
  bossName?: string;
  dailyStreak?: number;
  isDemo?: boolean;
  speakerSide?: SpeakerSide;
}

export interface RivalReportRecord {
  id: string;
  rawCode: string;
  modeLabel: string;
  topicTitle: string;
  difficultyLabel: string;
  score: number;
  grade: 'SSS' | 'S' | 'A' | 'B' | 'C';
  shieldsBroken: number;
  dailyStreak?: number;
  bestQuote?: string;
  careerRankTitle?: string;
  importedAt: number;
}

export type MatchOutcome = 'victory' | 'overtime_fail' | 'collapse_fail';

export type RewardedAdPlacement = 'revive_overtime' | 'hard_intel_unlock' | 'settlement_double';

export interface RewardedAdResult {
  rewarded: boolean;
  cancelled?: boolean;
  reason?: string;
}

export interface MatchStarGoalItem {
  label: string;
  met: boolean;
  progressText: string;
}

export interface SpearheadPersonaSummary {
  bossCount: number;
  selfCount: number;
  title: string;
  tagline: string;
  dominant: 'boss' | 'self' | 'balanced';
}

export interface SettlementSummary {
  victory: boolean;
  outcome: MatchOutcome;
  isTutorial?: boolean;
  timeSurvived: number;
  earlyLeaveSec?: number;
  earlyLeaveBonus?: number;
  shieldsBroken: number;
  totalCounters: number;
  maxCombo: number;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  canRevive: boolean;
  doubleScoreAvailable?: boolean;
  doubleScoreUsed?: boolean;
  doubleScoreCtaLabel?: string;
  rankTitle: string;
  verdict: string;
  damageGrade: 'SSS' | 'S' | 'A' | 'B' | 'C';
  bestQuote: FiredQuoteRecord | null;
  topQuotes: FiredQuoteRecord[];
  difficultyLabel: string;
  topicTitle: string;
  topicMode: 'daily' | 'random';
  dailyDateKey: string;
  isNewDailyBest: boolean;
  isSeasonalTopic?: boolean;
  dailyStreak?: number;
  careerRankTitle: string;
  battleReportCode: string;
  bossVisualId?: BossVisualId;
  bossName?: string;
  bossQuote?: string;
  matchStars: number;
  starGoals: MatchStarGoalItem[];
  nearMissHook: string;
  nearMissUrgent: boolean;
  easyStars?: number;
  easyStarDetails?: {
    shieldsBroken: number;
    targetShields: number;
    grudgeCount: number;
    zeroGrudge: boolean;
    allShieldsBroken: boolean;
  };
  spearheadPersona?: SpearheadPersonaSummary;
  runPerks?: { id: RunPerkId; title: string; archetype: string; accentColor: string }[];
  buildTitle?: string;
  newBossUnlocks?: string[];
  newHotwordUnlocks?: string[];
  nextTierChallenge?: {
    label: string;
    actionKind: 'next_diff' | 'switch_topic';
    targetDiff?: 'easy' | 'normal' | 'hell';
  };
}

export interface LayoutMetrics {
  canvasW: number;
  canvasH: number;
  stage: Rect;
  scale: number;
  safeTop: number;
  isWideDesktop: boolean;
  topZoneRect: Rect;
  bossShieldBarRect: Rect;
  enduranceRect: Rect;
  energyRect: Rect;
  bossRect: Rect;
  shieldBubbleRect: Rect;
  timerStripRect: Rect;
  arenaRect: Rect;
  bottomZoneRect: Rect;
  speakerTileRects: Rect[];
  sentenceFrameRect: Rect;
  sentenceSlotRects: Rect[];
  fireBtnRect: Rect;
}



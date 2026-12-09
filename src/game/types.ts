export type GameState =
  | 'INIT'
  | 'LOBBY'
  | 'STAGE_SELECT'
  | 'TALENTS'
  | 'CODEX'
  | 'PLAYING'
  | 'SLACKER_EVENT'
  | 'WAVE_TRANSITION'
  | 'BOSS_PHASE_SHIFT'
  | 'BOSS_BLOWOUT'
  | 'HITSTOP_OR_OVERDRIVE'
  | 'PAUSED'
  | 'SETTLEMENT';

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
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  text?: string;
  rotation: number;
  vRot: number;
  kind: 'shard' | 'spark' | 'text' | 'ring';
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  vx?: number;
  gravity?: number;
  rotation?: number;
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

export interface LayoutMetrics {
  canvasW: number;
  canvasH: number;
  stage: Rect;
  scale: number;
  safeTop: number;
  isWideDesktop: boolean;
  topHudRect: Rect;
  bossZoneRect: Rect;
  arenaRect: Rect;
  shredderRect: Rect;
  clipRect: Rect;
  editorRect: Rect;
  fireBtnRect: Rect;
  hpBarRect: Rect;
}

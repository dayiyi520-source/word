import { SoundName } from '../engine/AudioSynth';
import {
  ALL_CODEX_FORMULAS,
  CORE_FORMULAS,
  EASTER_EGG_FORMULAS,
  FALLBACK_DEFINITION,
  matchFormula,
} from './FormulaData';
import { LEVELS } from './LevelData';
import {
  AMMO_SPECS,
  ENEMY_WORD_POOL,
  FALLBACK_BASIC_AMMO,
  FALLBACK_QUIPS,
  GARBLED_GLYPHS,
  getAmmoSpec,
  MUTATION_MAP,
  STAGE_AMMO_DECK,
} from './LexiconData';
import { TALENT_NODES } from './TalentData';
import {
  AmmoTile,
  Block,
  DiagnosisReport,
  EditorSlot,
  EnemyTile,
  FloatingCallout,
  FormulaDefinition,
  FormulaMatchResult,
  GameState,
  LayoutMetrics,
  LevelConfig,
  Particle,
  Projectile,
  Rect,
  SaveProfile,
  WordTileKind,
  WorkstationEvent,
} from './types';

export type { Block };

export interface PlatformBridge {
  saveData: (key: string, value: unknown) => void;
  loadData: <T>(key: string, fallback: T) => T;
  playSound: (name: SoundName) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  vibrate: (level?: 'light' | 'medium' | 'heavy') => void;
  exportSnapshot: (crop?: Rect) => string | null;
  downloadSnapshot: (dataUrl: string, filename?: string) => boolean;
}

export interface PointerDragState {
  kind: 'enemy' | 'clip' | 'editor';
  tileId: number;
  sourceSlot?: number;
  originX: number;
  originY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  holdTime: number;
  movedDist: number;
  tapeRippedThisDrag: boolean;
}

export interface DragSpringEvent {
  kind: 'enemy' | 'clip' | 'editor';
  tileId: number;
  slotIndex?: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  ammoTile?: AmmoTile;
}

export enum SemanticEffectType {
  NONE = 'NONE',
  GLITCH_CONFUSE = 'GLITCH_CONFUSE',
  SHIELD_HEAL = 'SHIELD_HEAL',
  ARMOR_PIERCE = 'ARMOR_PIERCE',
  TIME_SLOW = 'TIME_SLOW',
  REFLECT_SHIELD = 'REFLECT_SHIELD',
  OVERDRIVE_NUKE = 'OVERDRIVE_NUKE',
  EASTER_EGG_BURST = 'EASTER_EGG_BURST',
}

/**
 * 语义公式特殊效果枚举（震动、减速、语义反转/反伤、乱码困惑、护盾回血、破甲、清屏超脱）
 */
export enum SemanticSpecialEffect {
  SHAKE = 'SHAKE',
  SLOW = 'SLOW',
  REVERSE = 'REVERSE',
  REFLECT_DAMAGE = 'REFLECT_DAMAGE',
  GLITCH_CONFUSE = 'GLITCH_CONFUSE',
  SHIELD_HEAL = 'SHIELD_HEAL',
  ARMOR_PIERCE = 'ARMOR_PIERCE',
  OVERDRIVE_CLEAR = 'OVERDRIVE_CLEAR',
}

export enum SemanticRenderCommandType {
  GLITCH_SCREEN = 'GLITCH_SCREEN',
  SHIELD_HIT = 'SHIELD_HIT',
  SHIELD_SHATTER = 'SHIELD_SHATTER',
  REFLECT_SHIELD = 'REFLECT_SHIELD',
  REFLECT_BOUNCE = 'REFLECT_BOUNCE',
  SHIELD_HEAL = 'SHIELD_HEAL',
  TIME_SLOW = 'TIME_SLOW',
  OVERDRIVE_NUKE = 'OVERDRIVE_NUKE',
  BACKLASH_BURST = 'BACKLASH_BURST',
}

export interface SemanticRenderCommand {
  type: SemanticRenderCommandType;
  color: string;
  label: string;
  durationSec: number;
  intensity: number;
  origin?: 'boss' | 'arena' | 'shield';
  x?: number;
  y?: number;
}

export interface SemanticFormulaRule {
  comboKey: string;
  formulaId: string;
  /** 必须同时包含的匹配关键词（如 ['已读', '乱回', '？']） */
  keywords: string[];
  /** 可选多选一关键词组（每组至少命中一个词） */
  keywordGroups?: string[][];
  /** 可选词池最低命中数（如黑话连击） */
  keywordPool?: { pool: string[]; minCount: number };
  damageMultiplier: number;
  specialEffects: SemanticSpecialEffect[];
  effectType: SemanticEffectType;
  feedbackText: string;
  trigger?: (tokens: string[]) => boolean;
}

/**
 * 逻辑匹配函数（多重连击版）：检索语义公式映射表，返回所有命中的公式规则
 */
export function matchAllSemanticFormulaMappings(tokens: string[]): SemanticFormulaRule[] {
  if (tokens.length === 0) return [];

  const matched: SemanticFormulaRule[] = [];
  for (const rule of Object.values(SPELL_FORMULAS)) {
    const hasRequired = rule.keywords.every((kw) => tokens.includes(kw));
    if (!hasRequired) continue;

    if (
      rule.keywordGroups &&
      !rule.keywordGroups.every((group) => group.some((kw) => tokens.includes(kw)))
    ) {
      continue;
    }

    if (rule.keywordPool) {
      const count = tokens.filter((t) => rule.keywordPool!.pool.includes(t)).length;
      if (count < rule.keywordPool.minCount) continue;
    }

    if (rule.trigger && !rule.trigger(tokens)) {
      continue;
    }

    matched.push(rule);
  }

  return matched;
}

/**
 * 逻辑匹配函数：根据发送指令解析出的字块列表，检索语义公式映射表并返回主命中规则
 */
export function matchSemanticFormulaMapping(tokens: string[]): SemanticFormulaRule | null {
  return matchAllSemanticFormulaMappings(tokens)[0] ?? null;
}

/**
 * 语义公式映射表（SPELL_FORMULAS）：定义触发关键词、伤害倍率与特殊效果枚举（SHAKE、SLOW、REVERSE 等）
 */
export const SPELL_FORMULAS: Record<string, SemanticFormulaRule> = {
  '离职/发疯/不干了+！！！': {
    comboKey: '离职/发疯/不干了+！！！',
    formulaId: 'ult_madness',
    keywords: ['！！！'],
    keywordGroups: [['离职', '发疯', '不干了']],
    damageMultiplier: 3.2,
    specialEffects: [
      SemanticSpecialEffect.OVERDRIVE_CLEAR,
      SemanticSpecialEffect.SHAKE,
      SemanticSpecialEffect.ARMOR_PIERCE,
    ],
    effectType: SemanticEffectType.OVERDRIVE_NUKE,
    feedbackText: '精神超脱一击 · 无视护盾清屏',
  },
  '已读+乱回+？': {
    comboKey: '已读+乱回+？',
    formulaId: 'std_read_nonsense',
    keywords: ['已读', '乱回', '？'],
    damageMultiplier: 1.5,
    specialEffects: [SemanticSpecialEffect.GLITCH_CONFUSE, SemanticSpecialEffect.SHAKE],
    effectType: SemanticEffectType.GLITCH_CONFUSE,
    feedbackText: '乱码屏干扰 · 困惑3s并震出真身',
  },
  '带薪+拉屎+中': {
    comboKey: '带薪+拉屎+中',
    formulaId: 'std_paid_poop',
    keywords: ['带薪', '拉屎', '中'],
    damageMultiplier: 1.1,
    specialEffects: [SemanticSpecialEffect.SHIELD_HEAL],
    effectType: SemanticEffectType.SHIELD_HEAL,
    feedbackText: '免死护盾展开 · 恢复忍耐度',
  },
  '收到+不改+。': {
    comboKey: '收到+不改+。',
    formulaId: 'std_ok_nochange',
    keywords: ['收到', '不改', '。'],
    damageMultiplier: 2.2,
    specialEffects: [SemanticSpecialEffect.ARMOR_PIERCE, SemanticSpecialEffect.SHAKE],
    effectType: SemanticEffectType.ARMOR_PIERCE,
    feedbackText: '敷衍钝击 · 2.2x 重度破甲',
  },
  '明天+再说+吧': {
    comboKey: '明天+再说+吧',
    formulaId: 'std_tomorrow',
    keywords: ['明天', '再说', '吧'],
    damageMultiplier: 1.4,
    specialEffects: [SemanticSpecialEffect.SLOW],
    effectType: SemanticEffectType.TIME_SLOW,
    feedbackText: '拖延结界 · 敌方减速 70%',
  },
  '甩锅+归你+！': {
    comboKey: '甩锅+归你+！',
    formulaId: 'std_blame_back',
    keywords: ['甩锅', '归你', '！'],
    damageMultiplier: 2.1,
    specialEffects: [SemanticSpecialEffect.REVERSE, SemanticSpecialEffect.SHAKE],
    effectType: SemanticEffectType.REFLECT_SHIELD,
    feedbackText: '反弹盾展开 · 弹回压迫红词',
  },
  '大饼+打嗝/咖啡': {
    comboKey: '大饼+打嗝/咖啡',
    formulaId: 'egg_burp',
    keywords: [],
    keywordGroups: [
      ['大饼', '好饱'],
      ['打嗝', '拉屎', '咖啡'],
    ],
    damageMultiplier: 1.75,
    specialEffects: [SemanticSpecialEffect.SHAKE, SemanticSpecialEffect.SHIELD_HEAL],
    effectType: SemanticEffectType.EASTER_EGG_BURST,
    feedbackText: '彩蛋【撑到打嗝】· 震荡回血',
  },
  '黑话+标点': {
    comboKey: '黑话+标点',
    formulaId: 'egg_chanting',
    keywords: [],
    keywordGroups: [['。', '？', '！', '！！！']],
    keywordPool: { pool: ['赋能', '抓手', '念经', '大饼'], minCount: 2 },
    damageMultiplier: 1.85,
    specialEffects: [SemanticSpecialEffect.GLITCH_CONFUSE, SemanticSpecialEffect.ARMOR_PIERCE],
    effectType: SemanticEffectType.GLITCH_CONFUSE,
    feedbackText: '彩蛋【黑话念经机】· 乱码破盾',
  },
  '下班/明天+摸鱼/摆烂': {
    comboKey: '下班/明天+摸鱼/摆烂',
    formulaId: 'egg_time_master',
    keywords: [],
    keywordGroups: [
      ['明天', '下班'],
      ['摸鱼', '摆烂', '再说'],
    ],
    damageMultiplier: 1.65,
    specialEffects: [SemanticSpecialEffect.SLOW],
    effectType: SemanticEffectType.TIME_SLOW,
    feedbackText: '彩蛋【时间管理大师】· 迟缓反击',
  },
  '工牌+起飞/！': {
    comboKey: '工牌+起飞/！',
    formulaId: 'egg_badge_fly',
    keywords: [],
    keywordGroups: [
      ['工牌', '牛马', '离职'],
      ['起飞', '！', '！！！'],
    ],
    damageMultiplier: 1.9,
    specialEffects: [SemanticSpecialEffect.ARMOR_PIERCE, SemanticSpecialEffect.SHAKE],
    effectType: SemanticEffectType.EASTER_EGG_BURST,
    feedbackText: '彩蛋【工牌起飞】· 暴击穿甲',
  },
  '收到+闭嘴/不改': {
    comboKey: '收到+闭嘴/不改',
    formulaId: 'egg_polite_quit',
    keywords: ['闭嘴'],
    keywordGroups: [['收到', '不改', '？']],
    damageMultiplier: 1.7,
    specialEffects: [SemanticSpecialEffect.REVERSE, SemanticSpecialEffect.SHIELD_HEAL],
    effectType: SemanticEffectType.EASTER_EGG_BURST,
    feedbackText: '彩蛋【礼貌性绝交】· 穿甲回血',
  },
  '咖啡+摸鱼/摆烂': {
    comboKey: '咖啡+摸鱼/摆烂',
    formulaId: 'egg_coffee_life',
    keywords: ['咖啡'],
    keywordGroups: [['摸鱼', '摆烂', '中', '吧']],
    damageMultiplier: 1.5,
    specialEffects: [SemanticSpecialEffect.SHIELD_HEAL],
    effectType: SemanticEffectType.EASTER_EGG_BURST,
    feedbackText: '彩蛋【冰美式续命】· 精神回血',
  },
};

export const SEMANTIC_FORMULA_TABLE = SPELL_FORMULAS;

export interface ReplayShowcaseState {
  formula: FormulaDefinition;
  timer: number;
  duration: number;
}

const SAVE_KEY = 'workplace_yanling_save_v1';

const DEFAULT_PROFILE: SaveProfile = {
  shards: 30,
  unlockedStage: 1,
  stageStars: {},
  talents: {},
  unlockedCodex: [],
  muted: false,
  totalShredded: 0,
  totalMutated: 0,
  totalFormulasFired: 0,
};

function pointInRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

export class GameCore {
  public state: GameState = 'INIT';
  public profile: SaveProfile;
  public layout: LayoutMetrics;

  // Loading state
  public loadProgress = 0;

  // Navigation / Meta UI state
  public selectedStageId = 1;
  public codexTab: 'formula' | 'egg' = 'formula';
  public codexScrollY = 0;
  public stageScrollY = 0;
  public replayShowcase: ReplayShowcaseState | null = null;
  public sharePreviewToast = '';
  public sharePreviewTimer = 0;
  public unlockToast = '';
  public unlockToastTimer = 0;

  // Active Match State
  public currentLevel: LevelConfig = LEVELS[0];
  public phaseIndex = 0;
  public bossHp = 70;
  public bossMaxHp = 70;
  public bossHpTrail = 70;
  public bossShield = 30;
  public bossMaxShield = 30;
  public bossShieldTrail = 30;
  public bossHitFlash = 0;
  public bossShieldHitTimer = 0;
  public bossSquash = 0;
  public bossConfuseTimer = 0;
  public bossSlowTimer = 0;
  public bossTypingDoubtTimer = 0;
  public bossBlameAllyTimer = 0;
  public blameSelfHarmTimer = 0;
  public toiletKnockAnim = 0;
  public toiletKnockTickTimer = 0;

  public playerHp = 100;
  public playerMaxHp = 100;
  public playerHpTrail = 100;
  public playerShieldTimer = 0;
  public reflectShieldTimer = 0;
  public glitchScreenTimer = 0;
  public timeSlowScreenTimer = 0;
  public backlashFlashTimer = 0;
  public backlashFlashColor = '#EC4899';
  public backlashLabel = '';
  public playerHitFlash = 0;
  public desperateTriggered = false;
  public desperateTimer = 0;
  public settlementAnimTimer = 0;

  public matchTimeLeft = 55;
  public matchElapsed = 0;
  public spawnTimer = 1.2;
  public volleyTimer = 15;
  public volleyWarningTimer = 0;
  public waveBannerText = '';
  public waveBannerSub = '';
  public transitionTimer = 0;
  public climaxTriggered = false;

  public hitstopTimer = 0;
  public overdriveTimer = 0;
  public cameraShake = 0;
  public totalTime = 0;

  // Entities
  private nextEntityId = 1;
  public enemyTiles: EnemyTile[] = [];
  public ammoClip: (AmmoTile | null)[] = [null, null, null, null, null, null];
  public editorSlots: EditorSlot[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public callouts: FloatingCallout[] = [];
  public previewMatch: FormulaMatchResult | null = null;
  public activeSemanticRule: SemanticFormulaRule | null = null;
  public activeSemanticRules: SemanticFormulaRule[] = [];
  private lastPreviewFormulaKey = '';
  private pendingSendQueue: AmmoTile[][] = [];
  public renderCommandQueue: SemanticRenderCommand[] = [];
  public dragSpringQueue: DragSpringEvent[] = [];

  // Workstation Roguelike Event state
  public activeSlackerEvent: WorkstationEvent | null = null;
  public pendingSlackerEvents: WorkstationEvent[] = [];
  public slackerEventTimer = 22;
  public slackerPulseTimer = 15;
  public shredCount = 0;
  public mutateCount = 0;
  public formulaCount = 0;
  public eggCount = 0;
  public ultimateCount = 0;
  public comboCount = 0;
  public maxCombo = 0;
  public newlyUnlockedThisRun: string[] = [];
  public lastQuipBanner = '';
  public lastQuipTimer = 0;
  public bestMvpQuote = '';
  public bestMvpDamage = 0;
  public diagnosisReport: DiagnosisReport | null = null;

  // Pointer, Drag & Interactive UI Feedback
  public dragState: PointerDragState | null = null;
  public hoveredButtonId: string | null = null;
  public pressedButtonId: string | null = null;
  public hoveredEditorSlotIndex = -1;
  public shredderHoverActive = false;
  public buttonRipple: { x: number; y: number; color: string; timer: number; duration: number } | null = null;
  private scrollDragLastY: number | null = null;
  private scrollMoved = false;

  // Hitboxes registered by renderer/layout per frame
  public uiButtons: { id: string; rect: Rect; action: () => void }[] = [];
  public clipSlotRects: Rect[] = [];
  public editorSlotRects: Rect[] = [];

  private bridge: PlatformBridge;

  constructor(bridge: PlatformBridge, width: number, height: number) {
    this.bridge = bridge;
    this.profile = this.loadProfile();
    this.bridge.setMuted(this.profile.muted);
    this.layout = this.computeLayout(width, height);
  }

  private loadProfile(): SaveProfile {
    const saved = this.bridge.loadData<Partial<SaveProfile>>(SAVE_KEY, {});
    return {
      ...DEFAULT_PROFILE,
      ...saved,
      stageStars: saved.stageStars ?? {},
      talents: saved.talents ?? {},
      unlockedCodex: saved.unlockedCodex ?? [],
    };
  }

  private saveProfile(): void {
    this.bridge.saveData(SAVE_KEY, this.profile);
  }

  public setLoadingProgress(progress: number): void {
    this.loadProgress = Math.max(0, Math.min(1, progress));
  }

  public onAssetsReady(): void {
    if (this.state === 'INIT') {
      this.state = 'LOBBY';
    }
  }

  public resize(width: number, height: number): void {
    this.layout = this.computeLayout(width, height);
  }

  public computeLayout(canvasW: number, canvasH: number): LayoutMetrics {
    const aspect = canvasW / Math.max(1, canvasH);
    const isWideDesktop = aspect > 0.68;

    let stageW = canvasW;
    let stageH = canvasH;
    let stageX = 0;
    let stageY = 0;

    if (isWideDesktop) {
      // Adaptive portrait stage centered on wide desktop screens (never hardcoded 375x667)
      const targetRatio = 0.54;
      stageH = Math.max(480, canvasH);
      stageW = Math.min(canvasW - 24, Math.max(380, Math.round(stageH * targetRatio)));
      stageX = Math.round((canvasW - stageW) * 0.5);
      stageY = 0;
    }

    const stage: Rect = { x: stageX, y: stageY, w: stageW, h: stageH };
    const scale = Math.min(Math.max(Math.min(stageW / 400, stageH / 740), 0.72), 1.45);
    const pad = Math.round(12 * scale);

    const topH = Math.round(stageH * 0.085);
    const bossH = Math.round(stageH * 0.165);
    const clipH = Math.round(stageH * 0.115);
    const editorH = Math.round(stageH * 0.13);
    const bottomH = Math.round(stageH * 0.095);
    const arenaH = Math.max(140, stageH - topH - bossH - clipH - editorH - bottomH - pad * 2);

    const topHudRect: Rect = { x: stageX + pad, y: stageY + Math.round(8 * scale), w: stageW - pad * 2, h: topH - Math.round(8 * scale) };
    const bossZoneRect: Rect = { x: stageX + pad, y: topHudRect.y + topHudRect.h + 4, w: stageW - pad * 2, h: bossH - 4 };
    const arenaRect: Rect = { x: stageX + pad, y: bossZoneRect.y + bossZoneRect.h + 6, w: stageW - pad * 2, h: arenaH };

    const shredW = Math.round(Math.min(92 * scale, stageW * 0.23));
    const shredH = Math.round(78 * scale);
    const shredderRect: Rect = {
      x: arenaRect.x + 6,
      y: arenaRect.y + arenaRect.h - shredH - 6,
      w: shredW,
      h: shredH,
    };

    const clipRect: Rect = { x: stageX + pad, y: arenaRect.y + arenaRect.h + 6, w: stageW - pad * 2, h: clipH - 4 };
    const editorRect: Rect = { x: stageX + pad, y: clipRect.y + clipRect.h + 6, w: stageW - pad * 2, h: editorH - 4 };

    const bottomY = editorRect.y + editorRect.h + 6;
    const fireW = Math.round((stageW - pad * 2) * 0.44);
    const fireBtnRect: Rect = {
      x: stageX + stageW - pad - fireW,
      y: bottomY,
      w: fireW,
      h: bottomH - Math.round(10 * scale),
    };
    const hpBarRect: Rect = {
      x: stageX + pad,
      y: bottomY,
      w: stageW - pad * 2 - fireW - Math.round(10 * scale),
      h: bottomH - Math.round(10 * scale),
    };

    return {
      canvasW,
      canvasH,
      stage,
      scale,
      isWideDesktop,
      topHudRect,
      bossZoneRect,
      arenaRect,
      shredderRect,
      clipRect,
      editorRect,
      fireBtnRect,
      hpBarRect,
    };
  }

  // Talent helpers
  public hasTalent(id: string): boolean {
    return Boolean(this.profile.talents[id]);
  }

  private getMaxPlayerHp(): number {
    return 100 + (this.hasTalent('slacker_1') ? 25 : 0);
  }

  private getExtraHeal(): number {
    return this.hasTalent('slacker_2') ? 12 : 0;
  }

  private getIncomingDamageScale(): number {
    return this.hasTalent('slacker_3') ? 0.75 : 1.0;
  }

  private getPunctBonusAdd(): number {
    return this.hasTalent('crit_bomb_1') ? 15 : 0;
  }

  private getCritChanceBonus(): number {
    return this.hasTalent('crit_bomb_2') ? 0.2 : 0;
  }

  private getCritDamageMultiplier(): number {
    return this.hasTalent('crit_bomb_3') ? 1.6 : 1.0;
  }

  private getStartingShieldBonus(): number {
    return this.hasTalent('reflect_shield_1') ? 20 : 0;
  }

  private getReflectDurationBonus(): number {
    return this.hasTalent('reflect_shield_2') ? 3.0 : 0;
  }

  private getReflectDamageMultiplier(): number {
    return this.hasTalent('reflect_shield_2') ? 2.0 : 1.0;
  }

  private getGlueHoldThreshold(): number {
    return this.hasTalent('reflect_shield_1') ? 0.12 : 0.25;
  }

  private getDesperateDuration(): number {
    return this.hasTalent('crit_bomb_3') ? 3.0 : 1.5;
  }

  private getMutateDamageMultiplier(): number {
    return this.hasTalent('crit_bomb_3') ? 1.4 : 1.0;
  }

  private getShieldDamageMultiplier(): number {
    return this.hasTalent('crit_bomb_3') ? 1.3 : 1.0;
  }

  // Navigation Actions
  public toggleMute(): void {
    const next = !this.bridge.isMuted();
    this.bridge.setMuted(next);
    this.profile.muted = next;
    this.saveProfile();
    if (!next) this.bridge.playSound('tap');
  }

  public goToLobby(): void {
    this.bridge.playSound('tap');
    this.replayShowcase = null;
    this.state = 'LOBBY';
  }

  public goToStageSelect(): void {
    this.bridge.playSound('tap');
    this.stageScrollY = 0;
    this.state = 'STAGE_SELECT';
  }

  public goToTalents(): void {
    this.bridge.playSound('tap');
    this.state = 'TALENTS';
  }

  public goToCodex(): void {
    this.bridge.playSound('tap');
    this.codexScrollY = 0;
    this.replayShowcase = null;
    this.state = 'CODEX';
  }

  public setCodexTab(tab: 'formula' | 'egg'): void {
    this.bridge.playSound('tap');
    this.codexTab = tab;
    this.codexScrollY = 0;
  }

  public replayCodexEntry(def: FormulaDefinition): void {
    if (!this.profile.unlockedCodex.includes(def.id)) {
      this.bridge.playSound('tap');
      return;
    }
    this.bridge.playSound(def.category === 'ultimate' ? 'fire_ultimate' : 'fire_formula');
    this.replayShowcase = {
      formula: def,
      timer: 0,
      duration: 2.6,
    };
  }

  public canUnlockTalent(nodeId: string): boolean {
    const node = TALENT_NODES.find((t) => t.id === nodeId);
    if (!node) return false;
    if (this.hasTalent(node.id)) return false;
    if (this.profile.shards < node.cost) return false;
    if (node.level > 1) {
      const prev = TALENT_NODES.find(
        (t) => t.branch === node.branch && t.level === node.level - 1
      );
      if (prev && !this.hasTalent(prev.id)) return false;
    }
    return true;
  }

  public buyTalent(nodeId: string): void {
    const node = TALENT_NODES.find((t) => t.id === nodeId);
    if (!node || !this.canUnlockTalent(nodeId)) {
      this.bridge.playSound('tap');
      return;
    }
    this.profile.shards -= node.cost;
    this.profile.talents[node.id] = true;
    this.saveProfile();
    this.bridge.playSound('unlock');
    this.bridge.vibrate('light');
  }

  public resetTalents(): void {
    let refund = 0;
    for (const node of TALENT_NODES) {
      if (this.profile.talents[node.id]) {
        refund += node.cost;
      }
    }
    if (refund === 0) {
      this.bridge.playSound('tap');
      return;
    }
    this.profile.shards += refund;
    this.profile.talents = {};
    this.saveProfile();
    this.bridge.playSound('mutate');
  }

  public startStage(stageId: number): void {
    if (stageId > this.profile.unlockedStage) {
      this.bridge.playSound('tap');
      return;
    }
    const level = LEVELS.find((l) => l.id === stageId) ?? LEVELS[0];
    this.selectedStageId = level.id;
    this.currentLevel = level;
    this.phaseIndex = 0;

    if (level.phases && level.phases.length > 0) {
      const p0 = level.phases[0];
      this.bossShield = p0.shield;
      this.bossMaxShield = p0.shield;
      this.bossShieldTrail = p0.shield;
      this.bossHp = p0.hp;
      this.bossMaxHp = p0.hp;
      this.bossHpTrail = p0.hp;
      this.initEditorSlots(Math.max(6, p0.editorSlots));
    } else {
      this.bossShield = level.shield;
      this.bossMaxShield = level.shield;
      this.bossShieldTrail = level.shield;
      this.bossHp = level.hp;
      this.bossMaxHp = level.hp;
      this.bossHpTrail = level.hp;
      this.initEditorSlots(6);
    }

    this.playerMaxHp = this.getMaxPlayerHp();
    this.playerHp = this.playerMaxHp;
    this.playerHpTrail = this.playerMaxHp;
    this.playerShieldTimer = 0;
    this.reflectShieldTimer = this.getStartingShieldBonus() > 0 ? 6.0 + this.getReflectDurationBonus() : 0;
    this.slackerPulseTimer = 15.0;
    this.glitchScreenTimer = 0;
    this.timeSlowScreenTimer = 0;
    this.backlashFlashTimer = 0;
    this.backlashFlashColor = '#EC4899';
    this.backlashLabel = '';
    this.playerHitFlash = 0;
    this.desperateTriggered = false;
    this.desperateTimer = 0;
    this.settlementAnimTimer = 0;
    this.hoveredEditorSlotIndex = -1;
    this.shredderHoverActive = false;

    this.bossHitFlash = 0;
    this.bossShieldHitTimer = 0;
    this.bossSquash = 0;
    this.bossConfuseTimer = 0;
    this.bossSlowTimer = 0;
    this.bossTypingDoubtTimer = 0;
    this.bossBlameAllyTimer = 0;
    this.blameSelfHarmTimer = 0;
    this.toiletKnockAnim = 0;
    this.toiletKnockTickTimer = 0;

    this.matchTimeLeft = level.durationSec;
    this.matchElapsed = 0;
    this.spawnTimer = 0.7;
    this.volleyTimer = level.volleyIntervalSec ?? 999;
    this.volleyWarningTimer = 0;
    this.climaxTriggered = false;
    this.hitstopTimer = 0;
    this.overdriveTimer = 0;
    this.cameraShake = 0;

    this.enemyTiles = [];
    this.ammoClip = [null, null, null, null, null, null];
    this.projectiles = [];
    this.particles = [];
    this.callouts = [];
    this.dragState = null;
    this.pendingSendQueue = [];
    this.renderCommandQueue = [];
    this.dragSpringQueue = [];

    this.activeSlackerEvent = null;
    this.pendingSlackerEvents = [];
    this.slackerEventTimer = 22;
    this.shredCount = 0;
    this.mutateCount = 0;
    this.formulaCount = 0;
    this.eggCount = 0;
    this.ultimateCount = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.newlyUnlockedThisRun = [];
    this.lastQuipBanner = level.tutorialHint;
    this.lastQuipTimer = 5.5;
    this.diagnosisReport = null;
    this.bestMvpQuote = '';
    this.bestMvpDamage = 0;
    this.sharePreviewToast = '';

    // Starter hand tailored to stage so first 3 seconds feel snappy
    this.lastPreviewFormulaKey = '';
    this.activeSemanticRule = null;
    this.activeSemanticRules = [];
    this.seedStarterHand(level.id);
    this.recomputePreview(false);

    this.waveBannerText = `第 ${level.id} 关 · ${level.name}`;
    this.waveBannerSub = level.phases ? level.phases[0].name : level.bossTitle;
    this.transitionTimer = 1.4;
    this.state = 'WAVE_TRANSITION';
    this.bridge.playSound('phase_shift');

    // Pre-spawn 2 opener words
    this.spawnEnemyWord(0);
    this.spawnEnemyWord(2);
  }

  private initEditorSlots(count: number): void {
    this.editorSlots = [];
    for (let i = 0; i < count; i++) {
      this.editorSlots.push({ index: i, tile: null });
    }
  }

  private seedStarterHand(stageId: number): void {
    const starterByStage: Record<number, string[]> = {
      1: ['收到', '不改', '。', '明天', '再说', '吧'],
      2: ['带薪', '拉屎', '中', '打嗝', '大饼', '！'],
      3: ['甩锅', '归你', '！', '离职', '！！！', '明天'],
      4: ['收到', '不改', '。', '已读', '乱回', '？'],
      5: ['已读', '乱回', '？', '离职', '发疯', '！！！'],
      6: ['已读', '乱回', '？', '带薪', '拉屎', '中'],
    };
    const starter = starterByStage[stageId] ?? starterByStage[1];
    for (let i = 0; i < 6; i++) {
      if (starter[i]) {
        this.ammoClip[i] = this.createAmmoTile(starter[i]);
      }
    }
  }

  private createAmmoTile(text: string, isSystemFallback = false): AmmoTile {
    const spec = getAmmoSpec(text);
    return {
      id: this.nextEntityId++,
      text: spec.text,
      role: spec.role,
      grammarRole: spec.grammarRole,
      semanticTone: spec.semanticTone,
      baseDamage: spec.baseDamage,
      punctBonus: spec.punctBonus,
      isSystemFallback,
      popAnim: 1,
    };
  }

  private addAmmoToClip(text: string, isFallback = false): boolean {
    const emptyIdx = this.ammoClip.findIndex((t) => t === null);
    if (emptyIdx === -1) return false;
    this.ammoClip[emptyIdx] = this.createAmmoTile(text, isFallback);
    return true;
  }

  private ensureFallbackAmmo(): void {
    const clipCount = this.ammoClip.filter(Boolean).length;
    const editorCount = this.editorSlots.filter((s) => s.tile !== null).length;
    if (clipCount + editorCount >= 3) return;

    const deck = STAGE_AMMO_DECK[this.currentLevel.id] ?? FALLBACK_BASIC_AMMO;
    let attempts = 0;
    while (this.ammoClip.filter(Boolean).length < 4 && attempts < 12) {
      attempts++;
      const pick = deck[Math.floor(Math.random() * deck.length)];
      this.addAmmoToClip(pick, true);
    }
  }

  public togglePause(): void {
    if (this.state === 'PLAYING' || this.state === 'WAVE_TRANSITION') {
      this.state = 'PAUSED';
      this.dragState = null;
      this.bridge.playSound('tap');
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.bridge.playSound('tap');
    }
  }

  public onWindowBlur(): void {
    this.dragState = null;
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    }
  }

  public handleKeyDown(key: string): void {
    if (key === 'Escape') {
      if (
        this.state === 'PLAYING' ||
        this.state === 'PAUSED'
      ) {
        this.togglePause();
      } else if (this.state === 'STAGE_SELECT' || this.state === 'TALENTS' || this.state === 'CODEX') {
        this.goToLobby();
      }
      return;
    }

    if (key === 'Enter' || key === ' ') {
      if (this.state === 'LOBBY') {
        this.goToStageSelect();
      } else if (this.state === 'PLAYING') {
        this.fireMadness();
      } else if (this.state === 'SETTLEMENT') {
        this.startStage(this.currentLevel.id);
      }
    }
  }

  // Main Simulation Step (fixed/clamped dt <= 0.05)
  public update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.totalTime += dt;

    if (this.sharePreviewTimer > 0) {
      this.sharePreviewTimer = Math.max(0, this.sharePreviewTimer - dt);
    }
    if (this.unlockToastTimer > 0) {
      this.unlockToastTimer = Math.max(0, this.unlockToastTimer - dt);
    }

    if (this.state === 'CODEX' && this.replayShowcase) {
      this.replayShowcase.timer += dt;
      if (this.replayShowcase.timer >= this.replayShowcase.duration) {
        this.replayShowcase = null;
      }
    }

    this.updateParticles(dt);
    this.updateCallouts(dt);

    if (this.buttonRipple) {
      this.buttonRipple.timer += dt;
      if (this.buttonRipple.timer >= this.buttonRipple.duration) {
        this.buttonRipple = null;
      }
    }

    if (this.state === 'SETTLEMENT') {
      this.settlementAnimTimer += dt;
    }

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 28);
    }

    if (this.state === 'WAVE_TRANSITION' || this.state === 'BOSS_PHASE_SHIFT') {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        this.state = 'PLAYING';
      }
      return;
    }

    if (this.state === 'HITSTOP_OR_OVERDRIVE') {
      this.hitstopTimer -= dt;
      if (this.hitstopTimer <= 0) {
        this.state = 'PLAYING';
      }
      return;
    }

    if (this.state !== 'PLAYING') return;

    // 战斗结算逻辑：在 update 主循环中消费玩家发送请求，解析词组 → 查表计算伤害 → 向 Renderer 派发语义特效指令
    this.processPendingCombatSettlement();

    // Smooth delayed damage trails for Boss Shield/HP & Player Endurance
    this.bossHpTrail =
      this.bossHpTrail > this.bossHp
        ? Math.max(this.bossHp, this.bossHpTrail - Math.max(12, (this.bossHpTrail - this.bossHp) * 5) * dt)
        : this.bossHp;
    this.bossShieldTrail =
      this.bossShieldTrail > this.bossShield
        ? Math.max(this.bossShield, this.bossShieldTrail - Math.max(12, (this.bossShieldTrail - this.bossShield) * 5) * dt)
        : this.bossShield;
    this.playerHpTrail =
      this.playerHpTrail > this.playerHp
        ? Math.max(this.playerHp, this.playerHpTrail - Math.max(14, (this.playerHpTrail - this.playerHp) * 5) * dt)
        : this.playerHp;

    // Active combat simulation
    this.matchElapsed += dt;
    this.matchTimeLeft = Math.max(0, this.matchTimeLeft - dt);
    this.slackerEventTimer -= dt;
    if (this.slackerEventTimer <= 0 && this.state === 'PLAYING' && !this.activeSlackerEvent && this.pendingSlackerEvents.length === 0) {
      this.slackerEventTimer = 25;
      this.triggerSlackerEventPopup();
    }

    if (this.lastQuipTimer > 0) {
      this.lastQuipTimer = Math.max(0, this.lastQuipTimer - dt);
    }
    if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - dt * 5);
    if (this.bossShieldHitTimer > 0) this.bossShieldHitTimer = Math.max(0, this.bossShieldHitTimer - dt);
    if (this.bossSquash > 0) this.bossSquash = Math.max(0, this.bossSquash - dt * 6);
    if (this.playerHitFlash > 0) this.playerHitFlash = Math.max(0, this.playerHitFlash - dt * 4);
    if (this.bossConfuseTimer > 0) this.bossConfuseTimer = Math.max(0, this.bossConfuseTimer - dt);
    if (this.bossSlowTimer > 0) this.bossSlowTimer = Math.max(0, this.bossSlowTimer - dt);
    if (this.bossTypingDoubtTimer > 0) this.bossTypingDoubtTimer = Math.max(0, this.bossTypingDoubtTimer - dt);
    if (this.bossBlameAllyTimer > 0) {
      this.bossBlameAllyTimer = Math.max(0, this.bossBlameAllyTimer - dt);
      this.blameSelfHarmTimer -= dt;
      if (this.blameSelfHarmTimer <= 0) {
        this.blameSelfHarmTimer = 1.45;
        this.damageBoss(8, true, false);
        const bx = this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.55;
        const by = this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.45;
        this.spawnCallout(bx, by, '🍳 踢锅内讧 -8!', '隔壁部门弹回', '#EF4444');
      }
    }
    if (this.toiletKnockAnim > 0) {
      this.toiletKnockAnim = Math.max(0, this.toiletKnockAnim - dt * 2.6);
    }
    if (this.playerShieldTimer > 0) {
      this.playerShieldTimer = Math.max(0, this.playerShieldTimer - dt);
      this.toiletKnockTickTimer -= dt;
      if (this.toiletKnockTickTimer <= 0) {
        this.toiletKnockTickTimer = 1.1;
        this.toiletKnockAnim = 1;
        this.bridge.playSound('tap');
        const doorX = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
        const doorY = this.layout.arenaRect.y + 8;
        this.emitParticles(doorX, doorY, '#FEF08A', 5, 'spark');
      }
    }
    if (this.reflectShieldTimer > 0) this.reflectShieldTimer = Math.max(0, this.reflectShieldTimer - dt);
    if (this.glitchScreenTimer > 0) this.glitchScreenTimer = Math.max(0, this.glitchScreenTimer - dt);
    if (this.timeSlowScreenTimer > 0) this.timeSlowScreenTimer = Math.max(0, this.timeSlowScreenTimer - dt);
    if (this.backlashFlashTimer > 0) this.backlashFlashTimer = Math.max(0, this.backlashFlashTimer - dt);
    if (this.desperateTimer > 0) this.desperateTimer = Math.max(0, this.desperateTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);

    // Slacker talent 2: 茶水间脉冲 - 每隔 15 秒自动恢复 8 点忍耐度
    if (this.hasTalent('slacker_2')) {
      this.slackerPulseTimer -= dt;
      if (this.slackerPulseTimer <= 0) {
        this.slackerPulseTimer = 15.0;
        const healAmt = 8 + this.getExtraHeal();
        const prevHp = this.playerHp;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + healAmt);
        const actual = this.playerHp - prevHp;
        if (actual > 0) {
          const cx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
          const cy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.7;
          this.spawnCallout(cx, cy, `☕ 茶水间脉冲 +${actual} 忍耐度`, '摸鱼圣体自动回血', '#84CC16');
          this.emitParticles(cx, cy, '#84CC16', 12, 'spark');
          this.bridge.playSound('unlock');
        }
      }
    }

    // Pop animations on clip & editor ammo tiles
    for (const t of this.ammoClip) {
      if (t && t.popAnim > 0) {
        t.popAnim = Math.max(0, t.popAnim - dt * 5);
      }
    }
    for (const s of this.editorSlots) {
      if (s.tile && s.tile.popAnim > 0) {
        s.tile.popAnim = Math.max(0, s.tile.popAnim - dt * 5);
      }
    }

    // Hold timer for glue tape tearing
    if (this.dragState && this.dragState.kind === 'enemy') {
      this.dragState.holdTime += dt;
      const tile = this.enemyTiles.find((e) => e.id === this.dragState?.tileId);
      if (tile && tile.kind === 'glue' && !tile.tapeRipped) {
        const threshold = this.getGlueHoldThreshold();
        const holdRatio = Math.min(1, this.dragState.holdTime / threshold);
        const dragRatio = Math.min(1, this.dragState.movedDist / 40);
        tile.glueProgress = Math.max(tile.glueProgress, holdRatio * 0.5 + dragRatio * 0.5);
        if (this.dragState.holdTime >= threshold && this.dragState.movedDist >= 40) {
          this.ripGlueTape(tile);
        }
      }
    }

    // Spawner
    const currentPhase = this.currentLevel.phases?.[this.phaseIndex];
    let spawnInterval = currentPhase
      ? currentPhase.spawnIntervalSec
      : this.currentLevel.spawnIntervalSec;

    if (
      this.currentLevel.climaxIntervalSec &&
      this.matchTimeLeft <= this.currentLevel.durationSec * 0.35
    ) {
      spawnInterval = this.currentLevel.climaxIntervalSec;
      if (!this.climaxTriggered) {
        this.climaxTriggered = true;
        this.spawnCallout(
          this.layout.stage.x + this.layout.stage.w * 0.5,
          this.layout.arenaRect.y + 40,
          '⚡ 深夜需求高潮期！',
          '出词速度加快',
          '#EC4899'
        );
      }
    }

    // Boss cannot spawn or volley while trapped in "对方正在输入中..." self-doubt!
    const bossSpawnFactor =
      this.bossTypingDoubtTimer > 0 ? 0 : this.bossConfuseTimer > 0 ? 0.1 : this.bossSlowTimer > 0 ? 0.3 : 1.0;
    const bossFreezeFactor =
      this.bossTypingDoubtTimer > 0 ? 0.08 : this.bossConfuseTimer > 0 ? 0.1 : this.bossSlowTimer > 0 ? 0.3 : 1.0;

    this.spawnTimer -= dt * bossSpawnFactor;
    if (this.spawnTimer <= 0 && this.enemyTiles.length < 7) {
      this.spawnEnemyWord();
      this.spawnTimer = spawnInterval;
    }

    // Volley (Level 5 & 6)
    if (this.currentLevel.volleyIntervalSec) {
      this.volleyTimer -= dt * bossSpawnFactor;
      if (this.volleyTimer <= 3.0 && this.volleyTimer > 0) {
        this.volleyWarningTimer = this.volleyTimer;
      } else {
        this.volleyWarningTimer = 0;
      }
      if (this.volleyTimer <= 0) {
        this.triggerVolley();
        this.volleyTimer = this.currentLevel.volleyIntervalSec;
      }
    }

    // Update enemy tiles
    const arena = this.layout.arenaRect;
    for (let i = this.enemyTiles.length - 1; i >= 0; i--) {
      const tile = this.enemyTiles[i];
      if (tile.hitFlash > 0) tile.hitFlash = Math.max(0, tile.hitFlash - dt * 5);

      const isDragged = this.dragState?.kind === 'enemy' && this.dragState.tileId === tile.id;
      if (!isDragged) {
        tile.y += tile.vy * dt * bossFreezeFactor;
        tile.attackTimer -= dt * bossFreezeFactor;

        // Clamp within arena X
        tile.x = Math.max(
          arena.x + 8,
          Math.min(arena.x + arena.w - tile.w - 8, tile.x + tile.vx * dt)
        );
      }

      const hitBottom = tile.y + tile.h >= arena.y + arena.h - 4;
      if (tile.attackTimer <= 0 || hitBottom) {
        this.applyEnemyHit(tile);
        this.enemyTiles.splice(i, 1);
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.progress += dt * 4.2;
      if (proj.progress >= 1) {
        this.resolveProjectileImpact(proj);
        this.projectiles.splice(i, 1);
      }
    }

    this.ensureFallbackAmmo();

    // Check match end conditions
    if (this.playerHp <= 0) {
      this.finishMatch(false);
    } else if (this.matchTimeLeft <= 0 && this.bossHp > 0) {
      // Overtime sudden pressure if time ran out
      this.finishMatch(false);
    }
  }

  public triggerSlackerEventPopup(): void {
    const allEvents: WorkstationEvent[] = [
      {
        id: 'coffee',
        title: '☕ 偷喝老板冰美式',
        subtitle: '提神醒脑 · 爆发心率',
        icon: '☕',
        description: '接下来 10 秒内，所有字块掉落与出招速度翻倍 (2x 速度)！',
        effectType: 'coffee_speed',
        color: '#FBBF24',
      },
      {
        id: 'earphones',
        title: '🎧 戴上 ANC 降噪耳机',
        subtitle: '物理隔绝 · 赛博防护',
        icon: '🎧',
        description: '免疫下一枚红词压迫伤害 1 次，并直接转化为强力【离职！！！】反骨弹药！',
        effectType: 'noise_cancelling',
        color: '#22D3EE',
      },
      {
        id: 'meeting',
        title: '📅 临时拉会拖延战术',
        subtitle: '职场太极 · 全场定身',
        icon: '📅',
        description: '用虚假会议打断敌方思维，全场敌方词块与 Boss 瞬间冻结 4 秒！',
        effectType: 'delay_meeting',
        color: '#A855F7',
      },
    ];

    // Pick 3 distinct events randomly
    const shuffled = [...allEvents].sort(() => Math.random() - 0.5);
    this.pendingSlackerEvents = shuffled.slice(0, 3);
    this.state = 'SLACKER_EVENT';
    this.dragState = null;
    this.bridge.playSound('unlock');
  }

  public selectSlackerEvent(event: WorkstationEvent): void {
    this.activeSlackerEvent = event;
    this.pendingSlackerEvents = [];
    this.state = 'PLAYING';
    this.bridge.playSound('mutate');

    const cx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
    const cy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.5;

    if (event.effectType === 'coffee_speed') {
      this.overdriveTimer = Math.max(this.overdriveTimer, 10.0);
      this.spawnCallout(cx, cy, '☕ 冰美式入魂！(10s 2x狂暴)', '双倍输出', '#FBBF24');
      this.emitParticles(cx, cy, '#FBBF24', 22, 'ring');
    } else if (event.effectType === 'noise_cancelling') {
      this.playerShieldTimer = Math.max(this.playerShieldTimer, 12.0);
      this.addAmmoToClip('离职', true);
      this.addAmmoToClip('！！！', true);
      this.spawnCallout(cx, cy, '🎧 降噪耳机开启！免疫高危词+空投离职', '强力反骨', '#22D3EE');
      this.emitParticles(cx, cy, '#22D3EE', 22, 'ring');
    } else if (event.effectType === 'delay_meeting') {
      this.bossConfuseTimer = Math.max(this.bossConfuseTimer, 4.0);
      for (const tile of this.enemyTiles) {
        tile.vy = -12; // bounce upward slightly
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#A855F7', 6, 'spark');
      }
      this.spawnCallout(cx, cy, '📅 虚假会议拖延！全场冻结 4s', '打断出招', '#A855F7');
      this.emitParticles(cx, cy, '#A855F7', 22, 'ring');
    }
  }
  private spawnEnemyWord(forcedLane?: number): void {
    const arena = this.layout.arenaRect;
    const scale = this.layout.scale;
    const mechanics = this.currentLevel.mechanics || ['normal', 'high_risk'];
    let kind: WordTileKind = mechanics[Math.floor(Math.random() * mechanics.length)] ?? 'normal';
    const deck = STAGE_AMMO_DECK[this.currentLevel.id] || STAGE_AMMO_DECK[1];
    const ammoText = deck[Math.floor(Math.random() * deck.length)] || '尽快';
    const poolItem = ENEMY_WORD_POOL.find(p => p.text === ammoText) || {
      text: ammoText,
      kind: kind,
      damage: 15,
      shieldValue: 0,
      rewardAmmo: [ammoText],
      mutatedText: MUTATION_MAP[ammoText]
    };
    const template = {
      text: poolItem.text,
      damage: poolItem.damage,
      shieldValue: poolItem.shieldValue,
      rewardAmmo: poolItem.rewardAmmo,
      mutatedText: poolItem.mutatedText ?? MUTATION_MAP[poolItem.text]
    };

    const roll = Math.random();
    if (this.currentLevel.id === 4) {
      if (roll < 0.35) kind = 'glue';
      else if (roll < 0.55) kind = 'mirror';
    } else if (this.currentLevel.id === 5) {
      if (roll < 0.4) kind = 'encrypted';
      else if (roll < 0.6) kind = 'chained';
    } else if (this.currentLevel.id === 6) {
      if (this.phaseIndex === 0) {
        kind = roll < 0.55 ? 'pie_shield' : 'high_risk';
      } else if (this.phaseIndex === 1) {
        if (roll < 0.32) kind = 'glue';
        else if (roll < 0.62) kind = 'encrypted';
        else kind = 'chained';
      } else {
        const allKinds: WordTileKind[] = ['pie_shield', 'glue', 'encrypted', 'chained', 'mirror', 'high_risk'];
        kind = allKinds[Math.floor(Math.random() * allKinds.length)];
      }
    } else if (!mechanics.includes(kind)) {
      kind = mechanics[Math.floor(Math.random() * mechanics.length)] ?? 'normal';
    }

    const lane = forcedLane ?? Math.floor(Math.random() * 3);
    const laneWidth = (arena.w - 24) / 3;
    const tileW = Math.round(Math.min(laneWidth - 10, Math.max(82 * scale, template.text.length * 22 * scale + 30 * scale)));
    const tileH = Math.round(44 * scale);

    const spawnX = Math.round(arena.x + 12 + lane * laneWidth + (laneWidth - tileW) * 0.5);
    const spawnY = arena.y + 8 + Math.random() * 14;

    const mutatedText = template.mutatedText ?? MUTATION_MAP[template.text];
    const isEncrypted = kind === 'encrypted';
    const garbled = GARBLED_GLYPHS[Math.floor(Math.random() * GARBLED_GLYPHS.length)];

    const tile: EnemyTile = {
      id: this.nextEntityId++,
      text: isEncrypted ? garbled : template.text,
      originalText: template.text,
      mutatedText,
      kind,
      x: spawnX,
      y: spawnY,
      w: tileW,
      h: tileH,
      vx: (Math.random() - 0.5) * 10,
      vy: (14 + this.currentLevel.id * 2.2) * scale,
      rotation: (Math.random() - 0.5) * 0.08,
      damage: template.damage + this.currentLevel.id,
      shieldValue: kind === 'pie_shield' ? Math.max(12, template.shieldValue) : template.shieldValue,
      hp: kind === 'chained' ? (this.hasTalent('reflect_shield_1') ? 1 : 2) : 1,
      maxHp: kind === 'chained' ? (this.hasTalent('reflect_shield_1') ? 1 : 2) : 1,
      glueProgress: 0,
      tapeRipped: kind !== 'glue',
      mutated: false,
      revealed: !isEncrypted,
      rewardAmmo: template.rewardAmmo,
      hitFlash: 0,
      attackTimer: Math.max(6.5, 10.5 - this.currentLevel.id * 0.55),
      maxAttackTimer: Math.max(6.5, 10.5 - this.currentLevel.id * 0.55),
      lane,
    };

    // If pie_shield spawned without mutatedText, give it a funny fallback
    if (tile.kind === 'pie_shield' && !tile.mutatedText) {
      tile.mutatedText = '大霉';
    }

    this.enemyTiles.push(tile);
  }

  private triggerVolley(): void {
    this.bridge.playSound('phase_shift');
    this.spawnCallout(
      this.layout.stage.x + this.layout.stage.w * 0.5,
      this.layout.arenaRect.y + 32,
      '📢 @所有人 深夜连环齐射！',
      '快撕碎高危词！',
      '#EF4444'
    );
    this.spawnEnemyWord(0);
    this.spawnEnemyWord(1);
    this.spawnEnemyWord(2);
  }

  private applyEnemyHit(tile: EnemyTile): void {
    if (this.desperateTimer > 0) {
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '回光返照免疫！', undefined, '#EC4899');
      this.bridge.playSound('shield_block');
      return;
    }

    // Active Reflective Counter-Shield: bounce enemy oppression word back at Boss!
    if (this.reflectShieldTimer > 0) {
      const reflectMul = this.getReflectDamageMultiplier();
      const counterDmg = Math.round(tile.damage * reflectMul);
      const startX = tile.x + tile.w * 0.5;
      const startY = tile.y + tile.h * 0.5;
      const targetX = this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5;
      const targetY = this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.55;

      this.projectiles.push({
        id: this.nextEntityId++,
        text: `反弹：${tile.originalText}`,
        formulaTitle: '反弹盾反噬',
        x: startX,
        y: startY,
        targetX,
        targetY,
        progress: 0,
        color: '#22D3EE',
        isUltimate: false,
        isCrit: true,
        critTier: 'crit',
        damage: counterDmg,
        pierceShield: true,
        trueDamage: false,
        radius: 18,
      });

      if (this.hasTalent('reflect_shield_3')) {
        this.bossConfuseTimer = Math.max(this.bossConfuseTimer, 1.5);
        this.damageBoss(Math.round(tile.damage * 0.8), true, true);
        this.spawnCallout(targetX, targetY, '⚡ 完美弹反反噬！Boss眩晕 1.5s', '真实反伤', '#22D3EE');
        this.emitParticles(targetX, targetY, '#22D3EE', 16, 'ring');
      }

      this.backlashFlashTimer = 0.45;
      this.backlashFlashColor = '#22D3EE';
      this.backlashLabel = `🛡️ 反弹盾弹回【${tile.originalText}】`;
      this.cameraShake = 6;
      this.bridge.playSound('shield_block');
      this.bridge.playSound('mutate');
      this.emitParticles(startX, startY, '#22D3EE', 14, 'ring');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.REFLECT_BOUNCE,
        color: '#22D3EE',
        label: `↩️ 弹回【${tile.originalText}】`,
        durationSec: 0.65,
        intensity: 1.15,
        origin: 'shield',
        x: startX,
        y: this.layout.arenaRect.y + this.layout.arenaRect.h - 14,
      });
      this.spawnCallout(startX, startY - 10, `🛡️ 反弹回敬！-${counterDmg}`, tile.originalText, '#22D3EE', {
        critTier: 'crit',
        badgeText: reflectMul >= 2 ? '↩️ 双倍反弹!' : '↩️ 甩锅反弹!',
        vy: -78,
        gravity: 110,
        rotation: -0.06,
      });
      return;
    }

    if (this.playerShieldTimer > 0) {
      this.toiletKnockAnim = 1;
      this.cameraShake = Math.max(this.cameraShake, 4.5);
      this.bridge.playSound('shield_block');
      const sx = tile.x + tile.w * 0.5;
      const doorY = this.layout.arenaRect.y + 10;
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.REFLECT_BOUNCE,
        color: '#84CC16',
        label: '🚪 门已反锁 · 敲不进来!',
        durationSec: 0.65,
        intensity: 1.0,
        origin: 'shield',
        x: sx,
        y: this.layout.arenaRect.y + this.layout.arenaRect.h - 14,
      });
      this.spawnCallout(
        sx,
        tile.y,
        '🚪 卫生间已反锁！',
        'Boss 敲门无效 · 信号0格',
        '#84CC16'
      );
      this.emitParticles(sx, doorY, '#84CC16', 10, 'spark');
      return;
    }

    const dmg = Math.max(4, Math.round(tile.damage * this.getIncomingDamageScale()));
    const nextHp = this.playerHp - dmg;

    // 1.5s Dying Desperation trigger when first hitting <= 1 HP
    if (nextHp <= 1 && !this.desperateTriggered) {
      this.desperateTriggered = true;
      this.playerHp = 1;
      this.desperateTimer = this.getDesperateDuration();
      this.overdriveTimer = this.desperateTimer;
      this.cameraShake = 12;
      this.bridge.playSound('fire_ultimate');
      this.bridge.vibrate('heavy');
      this.spawnCallout(
        this.layout.stage.x + this.layout.stage.w * 0.5,
        this.layout.arenaRect.y + this.layout.arenaRect.h * 0.55,
        '🔥 濒死回光返照！',
        `无敌 ${this.desperateTimer.toFixed(1)}s · 紧急空投【离职！！！】`,
        '#EC4899'
      );
      this.addAmmoToClip('离职', true);
      this.addAmmoToClip('！！！', true);
      return;
    }

    this.playerHp = Math.max(0, nextHp);
    this.playerHitFlash = 1;
    this.cameraShake = 8;
    this.comboCount = 0;
    this.bridge.playSound('hit_player');
    this.bridge.vibrate('medium');
    this.spawnCallout(tile.x + tile.w * 0.5, tile.y, `-${dmg} 忍耐度`, tile.originalText, '#EF4444');
    this.emitParticles(tile.x + tile.w * 0.5, tile.y, '#EF4444', 10, 'spark');
  }

  private ripGlueTape(tile: EnemyTile): void {
    tile.tapeRipped = true;
    tile.glueProgress = 1;
    tile.kind = tile.mutatedText ? 'pie_shield' : 'high_risk';
    tile.hitFlash = 1;
    this.cameraShake = 5;
    this.bridge.playSound('tear_tape');
    this.bridge.vibrate('light');
    this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 14, 'shard');
    this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '⚡ 撕断胶带！', undefined, '#FEF08A');
  }

  private shredEnemyTile(tile: EnemyTile): boolean {
    const idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
    if (idx === -1) return false;

    if (tile.kind === 'encrypted' && !tile.revealed) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '🔒 加密乱码无法直接撕碎',
        '用【已读+乱回+？】震出真身',
        '#22D3EE'
      );
      return false;
    }

    if (tile.kind === 'glue' && !tile.tapeRipped) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '⚠️ 胶水粘连！',
        '按住并滑动撕开胶带',
        '#FEF08A'
      );
      return false;
    }

    if (tile.kind === 'chained' && tile.hp > 1) {
      tile.hp -= 1;
      tile.hitFlash = 1;
      this.cameraShake = 4;
      this.bridge.playSound('shield_block');
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '⛓️ 锁链裂开！再撕一次', undefined, '#94A3B8');
      this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#CBD5E1', 10, 'spark');
      return false;
    }

    this.enemyTiles.splice(idx, 1);
    this.shredCount += 1;
    this.profile.totalShredded += 1;
    this.cameraShake = 5;
    this.bridge.playSound('shred');
    this.bridge.vibrate('light');

    const sx = this.layout.shredderRect.x + this.layout.shredderRect.w * 0.5;
    const sy = this.layout.shredderRect.y + this.layout.shredderRect.h * 0.35;
    this.emitParticles(sx, sy, '#FEF08A', 16, 'shard');
    this.emitParticles(sx, sy, '#EC4899', 8, 'spark');

    // Grant ammo from dismantled word
    const rewards = tile.rewardAmmo;
    let granted = false;
    for (let i = 0; i < rewards.length; i++) {
      if (i === 0 || this.hasTalent('crit_bomb_1') || Math.random() < 0.55) {
        if (this.addAmmoToClip(rewards[i])) {
          granted = true;
        }
      }
    }

    this.spawnCallout(
      sx,
      sy - 18,
      `碎字成功！+${rewards[0]}`,
      granted ? '已装填弹匣' : '弹匣已满',
      '#84CC16'
    );
    return true;
  }

  private tapEnemyTile(tile: EnemyTile): void {
    if (tile.kind === 'encrypted' && !tile.revealed) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '🔒 加密乱码！',
        '打出【已读+乱回+？】破解',
        '#22D3EE'
      );
      return;
    }

    if (tile.kind === 'glue' && !tile.tapeRipped) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '⚠️ 按住 0.25s 并滑动撕胶带',
        undefined,
        '#FEF08A'
      );
      return;
    }

    if (tile.kind === 'chained' && tile.hp > 1) {
      tile.hp -= 1;
      tile.hitFlash = 1;
      this.bridge.playSound('shield_block');
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '⛓️ 震断锁链！', undefined, '#CBD5E1');
      return;
    }

    if (tile.kind === 'mirror') {
      tile.kind = 'normal';
      tile.hitFlash = 1;
      this.bridge.playSound('mutate');
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '🪞 镜像翻正！', '拖入碎字篓销毁', '#22D3EE');
      return;
    }

    // Semantic Mutation (大饼 -> 大屎 / 祸报 etc.)
    if ((tile.kind === 'pie_shield' || tile.mutatedText) && !tile.mutated) {
      tile.mutated = true;
      const newText = tile.mutatedText ?? '大霉';
      const oldText = tile.text;
      tile.text = newText;
      tile.hitFlash = 1;
      this.mutateCount += 1;
      this.profile.totalMutated += 1;

      const reflectDmg = Math.round((18 + tile.shieldValue) * this.getMutateDamageMultiplier());
      this.damageBoss(reflectDmg, true, false);
      this.backlashFlashTimer = 0.45;
      this.backlashFlashColor = '#EC4899';
      this.backlashLabel = `✨ 语义篡改反噬：${oldText} → ${newText}`;
      this.bridge.playSound('mutate');
      this.bridge.vibrate('medium');

      this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 16, 'spark');
      this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 4, 'ring');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y - 10,
        `-${reflectDmg}`,
        `${oldText} → ${newText} 反噬`,
        '#EC4899',
        {
          critTier: 'crit',
          badgeText: '✨ 篡改暴击!',
          vy: -88,
          gravity: 120,
          rotation: (Math.random() - 0.5) * 0.14,
          fontScale: 1.18,
        }
      );

      // Remove mutated word and reward ammo
      const idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
      if (idx !== -1) this.enemyTiles.splice(idx, 1);
      if (tile.rewardAmmo[0]) this.addAmmoToClip(tile.rewardAmmo[0]);
      return;
    }

    // High-risk / normal quick tap hint
    this.bridge.playSound('tap');
    this.spawnCallout(
      tile.x + tile.w * 0.5,
      tile.y,
      '👈 拖进左下角碎字篓！',
      undefined,
      '#FEF08A'
    );
  }

  public parseEditorTiles(): AmmoTile[] {
    return this.editorSlots
      .map((s) => s.tile)
      .filter((t): t is AmmoTile => t !== null);
  }

  public matchSemanticCombo(tokens: string[]): SemanticFormulaRule | null {
    return matchSemanticFormulaMapping(tokens);
  }

  public matchSemanticCombos(tokens: string[]): SemanticFormulaRule[] {
    return matchAllSemanticFormulaMappings(tokens);
  }

  public lookupSemanticFormula(equipped: AmmoTile[]): SemanticFormulaRule | null {
    const tokens = equipped.map((t) => t.text);
    return this.matchSemanticCombo(tokens);
  }

  public recomputePreview(emitComboFeedback = true): void {
    const equipped = this.parseEditorTiles();
    if (equipped.length === 0) {
      this.previewMatch = null;
      this.activeSemanticRule = null;
      this.activeSemanticRules = [];
      this.lastPreviewFormulaKey = '';
      return;
    }

    const tokens = equipped.map((t) => t.text);
    const rules = this.matchSemanticCombos(tokens);
    this.activeSemanticRules = rules;
    this.activeSemanticRule = rules[0] ?? null;

    const previewResult = matchFormula(equipped, {
      punctBonusAdd: this.getPunctBonusAdd(),
      overDriveMultiplier: this.overdriveTimer > 0 ? 1.45 : 1.0,
      extraHeal: this.getExtraHeal(),
      shieldMultiplier: this.getShieldDamageMultiplier(),
      activeCombo: this.comboCount,
    });

    this.previewMatch = previewResult;

    // Live word-combo & free-syntax assembly feedback
    const newKey =
      rules.length > 0
        ? rules.map((r) => r.comboKey).join('+') + `|${previewResult.syntaxTags.map((t) => t.id).join(',')}`
        : previewResult.isFreeSyntax
          ? `free:${previewResult.syntaxTags.map((t) => t.id).join(',')}`
          : '';

    if (emitComboFeedback && newKey && newKey !== this.lastPreviewFormulaKey) {
      if (rules.length >= 2) {
        this.bridge.playSound('unlock');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 16,
          `🔥 ${rules.length}连套娃！×${previewResult.comboMultiplier}`,
          rules.map((r) => r.comboKey).join(' + '),
          '#EC4899'
        );
      } else if (rules.length === 1) {
        this.bridge.playSound('unlock');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 14,
          `⚡ ${previewResult.sentenceTitle} ×${previewResult.comboMultiplier}`,
          rules[0].feedbackText,
          previewResult.definition.color
        );
      } else if (previewResult.isFreeSyntax) {
        this.bridge.playSound('slot');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 14,
          `✍️ ${previewResult.sentenceTitle} ×${previewResult.comboMultiplier}`,
          previewResult.syntaxTags.map((t) => t.label).slice(0, 2).join(' · '),
          previewResult.syntaxTags[0]?.color ?? '#84CC16'
        );
      }
    }
    this.lastPreviewFormulaKey = newKey;
  }

  public moveClipToEditor(clipIndex: number, targetSlotIndex?: number): boolean {
    const tile = this.ammoClip[clipIndex];
    if (!tile) return false;

    const slotIdx =
      targetSlotIndex !== undefined
        ? targetSlotIndex
        : this.editorSlots.findIndex((s) => s.tile === null);

    if (slotIdx < 0 || slotIdx >= this.editorSlots.length) {
      this.bridge.playSound('tap');
      return false;
    }

    const existing = this.editorSlots[slotIdx].tile;
    tile.popAnim = 1;
    if (existing) existing.popAnim = 1;
    this.editorSlots[slotIdx].tile = tile;
    this.ammoClip[clipIndex] = existing ?? null;
    this.bridge.playSound('slot');
    this.recomputePreview(true);
    return true;
  }

  public swapEditorSlots(fromSlot: number, toSlot: number): boolean {
    if (
      fromSlot === toSlot ||
      fromSlot < 0 ||
      toSlot < 0 ||
      fromSlot >= this.editorSlots.length ||
      toSlot >= this.editorSlots.length
    ) {
      return false;
    }
    const a = this.editorSlots[fromSlot].tile;
    if (!a) return false;
    const b = this.editorSlots[toSlot].tile;
    a.popAnim = 1;
    if (b) b.popAnim = 1;
    this.editorSlots[toSlot].tile = a;
    this.editorSlots[fromSlot].tile = b ?? null;
    this.bridge.playSound('slot');
    this.recomputePreview(true);
    return true;
  }

  public returnEditorToClip(slotIndex: number): boolean {
    const slot = this.editorSlots[slotIndex];
    if (!slot || !slot.tile) return false;
    const emptyClip = this.ammoClip.findIndex((t) => t === null);
    if (emptyClip === -1) {
      this.bridge.playSound('tap');
      return false;
    }
    slot.tile.popAnim = 1;
    this.ammoClip[emptyClip] = slot.tile;
    slot.tile = null;
    this.bridge.playSound('tap');
    this.recomputePreview(true);
    return true;
  }

  public clearEditorToClip(): void {
    let moved = false;
    for (let i = 0; i < this.editorSlots.length; i++) {
      if (this.editorSlots[i].tile) {
        const empty = this.ammoClip.findIndex((t) => t === null);
        if (empty !== -1) {
          this.ammoClip[empty] = this.editorSlots[i].tile;
          this.editorSlots[i].tile = null;
          moved = true;
        }
      }
    }
    if (moved) {
      this.bridge.playSound('tap');
      this.recomputePreview(false);
    }
  }

  public consumeRenderCommands(): SemanticRenderCommand[] {
    if (this.renderCommandQueue.length === 0) return [];
    const commands = this.renderCommandQueue;
    this.renderCommandQueue = [];
    return commands;
  }

  public consumeDragSpringEvents(): DragSpringEvent[] {
    if (this.dragSpringQueue.length === 0) return [];
    const events = this.dragSpringQueue;
    this.dragSpringQueue = [];
    return events;
  }

  public dispatchRenderCommand(command: SemanticRenderCommand): void {
    this.renderCommandQueue.push(command);
  }

  public fireMadness(): void {
    if (this.state !== 'PLAYING') return;
    const equipped = this.parseEditorTiles();

    if (equipped.length === 0) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
        this.layout.editorRect.y - 10,
        '先点选或拖入字块再发射！',
        undefined,
        '#FEF08A'
      );
      return;
    }

    // Enqueue parsed tiles to be settled in GameCore.update()
    this.pendingSendQueue.push([...equipped]);

    // Clear editor slots immediately for responsive tactile feedback
    for (const s of this.editorSlots) s.tile = null;
    this.previewMatch = null;
    this.activeSemanticRule = null;
    this.activeSemanticRules = [];
    this.lastPreviewFormulaKey = '';
  }

  private processPendingCombatSettlement(): void {
    while (this.pendingSendQueue.length > 0) {
      const equipped = this.pendingSendQueue.shift();
      if (!equipped || equipped.length === 0) continue;

      const result = this.processSpellcast(equipped);

      if (result.definition.category !== 'fallback' && this.hasTalent('crit_bomb_2') && Math.random() < 0.45) {
        const puncts = ['！', '？', '。', '！！！'];
        this.addAmmoToClip(puncts[Math.floor(Math.random() * puncts.length)]);
      }

      this.ensureFallbackAmmo();
    }
  }

  public resolveSemanticBacklash(equipped: AmmoTile[]): FormulaMatchResult {
    return this.processSpellcast(equipped);
  }

  /**
   * 施放言灵核心流程：
   * 1. 读取编辑栏字块组合（若未传入 `blocks` 则直接从 `editorSlots` 解析）
   * 2. 调用公式匹配查找表（SPELL_FORMULAS）匹配语义公式或触发兜底乱语
   * 3. 执行敌方护盾与生命值扣减（damageBoss）并处理阶段/胜利/顿帧超脱状态切换
   */
  public processSpellcast(blocks?: Block[]): FormulaMatchResult {
    const readFromEditor = blocks === undefined;
    const rawBlocks = readFromEditor ? this.parseEditorTiles() : blocks;
    const validBlocks = rawBlocks.filter((b): b is Block => Boolean(b && b.text));

    if (readFromEditor && validBlocks.length > 0) {
      for (const s of this.editorSlots) s.tile = null;
      this.previewMatch = null;
      this.activeSemanticRule = null;
      this.activeSemanticRules = [];
      this.lastPreviewFormulaKey = '';
    }

    if (validBlocks.length === 0) {
      return {
        definition: FALLBACK_DEFINITION,
        matchedFormulas: [],
        matchedRulesCount: 0,
        matchedWords: [],
        syntaxTags: [],
        comboMultiplier: 1.0,
        sentenceTitle: FALLBACK_DEFINITION.name,
        isFreeSyntax: false,
        chainBonusRate: 0,
        totalDamage: 0,
        punctBonus: 0,
        pierceShield: false,
        trueDamage: false,
        clearScreen: false,
        confuseSec: 0,
        slowSec: 0,
        shieldSec: 0,
        reflectShieldSec: 0,
        healAmount: 0,
        reflectDamage: 0,
        revealEncrypted: false,
        visualFx: 'none',
      };
    }

    const tokens = validBlocks.map((t) => t.text);
    const matchedRules = this.matchSemanticCombos(tokens);
    const result = matchFormula(validBlocks, {
      punctBonusAdd: this.getPunctBonusAdd(),
      overDriveMultiplier: this.overdriveTimer > 0 ? 1.45 : 1.0,
      extraHeal: this.getExtraHeal(),
      shieldMultiplier: this.getShieldDamageMultiplier(),
      activeCombo: this.comboCount,
    });

    const sentence = tokens.join(' ');
    const startX = this.layout.editorRect.x + this.layout.editorRect.w * 0.5;
    const startY = this.layout.editorRect.y;
    const targetX = this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5;
    const targetY = this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.55;

    this.profile.totalFormulasFired += 1;

    if (result.matchedFormulas.length > 0 || result.isFreeSyntax) {
      // 匹配成功（单公式 / 多公式套娃 / 自由句式构筑）：叠加伤害、解锁全部触发图鉴并派发多重视觉反馈
      const hadWeakness = this.bossTypingDoubtTimer > 0 || this.bossBlameAllyTimer > 0;
      const weaknessMul = hadWeakness ? 1.25 : 1.0;

      // 1. 纯正摸鱼流专精：slacker_3 摸鱼系语义伤害 +35%
      const isSlackerTone = validBlocks.some((b) => b.semanticTone === 'slacker') ||
        result.matchedFormulas.some((mf) => mf.id === 'std_paid_poop' || mf.id === 'std_delay_tomorrow');
      const slackerMul = (this.hasTalent('slacker_3') && isSlackerTone) ? 1.35 : 1.0;

      // 2. 暴击核爆流专精：crit_bomb_2 (连击翻倍积累) & crit_bomb_3 (赛博核爆暴击 +60%伤害)
      const comboInc = this.hasTalent('crit_bomb_2') ? 2 : 1;
      this.comboCount += comboInc;
      this.maxCombo = Math.max(this.maxCombo, this.comboCount);

      const isUlt = result.matchedFormulas.some((f) => f.category === 'ultimate');
      const isMulti = result.matchedFormulas.length >= 2;
      const critRoll = Math.random() < (0.22 + this.getCritChanceBonus());
      const isCritHit = isUlt || isMulti || hadWeakness || result.comboMultiplier >= 1.7 || result.pierceShield || this.comboCount >= 3 || critRoll;
      const critMul = (isCritHit || isUlt) && this.hasTalent('crit_bomb_3') ? this.getCritDamageMultiplier() : 1.0;

      const settledDamage = Math.round((result.totalDamage + result.reflectDamage) * weaknessMul * slackerMul * critMul);
      const def = result.definition;

      if (critMul > 1.0) {
        this.cameraShake = Math.max(this.cameraShake, 14);
        this.emitParticles(targetX, targetY, '#EC4899', 24, 'ring');
        this.emitParticles(targetX, targetY, '#FBBF24', 20, 'spark');
      }

      if (result.matchedFormulas.length > 0) {
        let profileUpdated = false;
        for (const mf of result.matchedFormulas) {
          if (mf.category === 'ultimate') this.ultimateCount += 1;
          else if (mf.category === 'formula') this.formulaCount += 1;
          else if (mf.category === 'egg') this.eggCount += 1;

          if (mf.category !== 'fallback' && !this.profile.unlockedCodex.includes(mf.id)) {
            this.profile.unlockedCodex.push(mf.id);
            this.newlyUnlockedThisRun.push(mf.name);
            this.unlockToast = `📖 解锁新言灵：【${mf.name}】`;
            this.unlockToastTimer = 3.0;
            profileUpdated = true;
          }
        }
        if (profileUpdated) this.saveProfile();
      } else {
        // 自由成句也算有效出招计数
        this.formulaCount += 1;
      }

      const tagSummary = result.syntaxTags
        .slice(0, 2)
        .map((t) => t.label)
        .join(' · ');
      this.lastQuipBanner = `${result.sentenceTitle} (×${result.comboMultiplier})${hadWeakness ? ' · 🎯 破绽+25%' : tagSummary ? ` · ${tagSummary}` : ''}`;
      this.lastQuipTimer = 3.5;

      // 先派发多重语义/自由句式特效，再结算敌方扣血（若击破阶段/击败Boss则切换至 BOSS_PHASE_SHIFT / SETTLEMENT）
      if (matchedRules.length > 0) {
        this.dispatchMultiSemanticEffects(matchedRules, result);
      } else {
        this.dispatchFreeSyntaxEffect(result);
      }
      this.damageBoss(settledDamage, result.pierceShield || hadWeakness, result.trueDamage);

      if (settledDamage > this.bestMvpDamage) {
        this.bestMvpDamage = settledDamage;
        this.bestMvpQuote = `${sentence} [${result.sentenceTitle}]`;
      }

      // Trigger signature Boss Comedy Performances & Weaknesses
      for (const mf of result.matchedFormulas) {
        if (mf.id === 'std_read_nonsense') {
          this.bossTypingDoubtTimer = Math.max(this.bossTypingDoubtTimer, 3.0);
        } else if (mf.id === 'std_blame_back') {
          this.bossBlameAllyTimer = Math.max(this.bossBlameAllyTimer, 6.0);
          this.blameSelfHarmTimer = 1.1;
          this.spawnCallout(
            targetX + 46,
            targetY - 12,
            '🏃 隔壁背锅侠参战!',
            'Boss忙着踢锅露出破绽',
            '#EF4444'
          );
        } else if (mf.id === 'std_paid_poop') {
          this.toiletKnockAnim = 1;
          this.toiletKnockTickTimer = 0.85;
          this.spawnCallout(
            this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
            this.layout.arenaRect.y + 34,
            '🔒 卫生间反锁 · 信号0格！',
            'Boss气急败坏敲门中',
            '#84CC16'
          );
        }
      }

      const critTier: Projectile['critTier'] = isUlt
        ? 'ultimate'
        : isCritHit
          ? 'crit'
          : 'formula';
      const projColor = isMulti
        ? '#EC4899'
        : result.isFreeSyntax
          ? result.syntaxTags[0]?.color ?? '#84CC16'
          : def.color;

      this.projectiles.push({
        id: this.nextEntityId++,
        text: sentence,
        formulaTitle: hadWeakness ? `${result.sentenceTitle} · 破绽暴击` : result.sentenceTitle,
        x: startX,
        y: startY,
        targetX,
        targetY,
        progress: 0,
        color: projColor,
        isUltimate: isUlt,
        isCrit: isCritHit,
        critTier,
        comboChainCount: result.matchedFormulas.length,
        syntaxBadges: result.syntaxTags.slice(0, 3).map((t) => t.label),
        damage: settledDamage,
        pierceShield: result.pierceShield || hadWeakness,
        trueDamage: result.trueDamage,
        radius: isUlt || isMulti ? 32 : 20,
        damageApplied: true,
      });
    } else {
      // 未形成有效句式或公式：重置连击并触发兜底“乱语”判定
      this.comboCount = 0;
      this.executeFallbackGibberish(validBlocks, result, sentence, startX, startY, targetX, targetY);
    }

    // Apply stacked tactical status & backlash settlement
    if (result.confuseSec > 0) {
      this.bossConfuseTimer = Math.max(this.bossConfuseTimer, result.confuseSec);
      this.spawnCallout(targetX, targetY + 26, `😵 乱码困惑 ${result.confuseSec.toFixed(1)}s！`, '出招打断', '#22D3EE');
    }
    if (result.slowSec > 0) {
      this.bossSlowTimer = Math.max(this.bossSlowTimer, result.slowSec);
      this.spawnCallout(targetX, targetY + 26, `🐌 迟缓 ${result.slowSec.toFixed(1)}s (-70%攻速)`, undefined, '#A855F7');
    }
    if (result.shieldSec > 0) {
      this.playerShieldTimer = Math.max(this.playerShieldTimer, result.shieldSec);
    }
    if (result.reflectShieldSec > 0) {
      const dur = result.reflectShieldSec + this.getReflectDurationBonus();
      this.reflectShieldTimer = Math.max(this.reflectShieldTimer, dur);
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + this.layout.arenaRect.h - 36,
        `🛡️ 反弹盾展开 ${dur.toFixed(0)}s！`,
        '触碰红词自动反弹 Boss',
        '#22D3EE'
      );
    }
    if (result.healAmount > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + result.healAmount);
      this.bridge.playSound('heal');
      this.spawnCallout(
        this.layout.hpBarRect.x + this.layout.hpBarRect.w * 0.5,
        this.layout.hpBarRect.y - 16,
        `💚 +${result.healAmount} 忍耐度`,
        result.shieldSec > 0 ? '免死护盾展开' : undefined,
        '#84CC16'
      );
    }
    if (result.revealEncrypted) {
      let revealedCount = 0;
      for (const tile of this.enemyTiles) {
        if (tile.kind === 'encrypted' && !tile.revealed) {
          tile.revealed = true;
          tile.text = tile.originalText;
          tile.kind = tile.mutatedText ? 'pie_shield' : 'high_risk';
          tile.hitFlash = 1;
          revealedCount++;
          this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#22D3EE', 10, 'spark');
        }
      }
      if (revealedCount > 0) {
        this.spawnCallout(
          this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
          this.layout.arenaRect.y + 52,
          `👁️ 震出 ${revealedCount} 个乱码真身！`,
          undefined,
          '#22D3EE'
        );
      }
    }
    if (result.clearScreen) {
      for (const tile of this.enemyTiles) {
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 14, 'shard');
        this.shredCount += 1;
      }
      this.enemyTiles = [];
      this.spawnCallout(
        this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5,
        this.layout.arenaRect.y + this.layout.arenaRect.h * 0.45,
        '💥 精神超脱 · 全场压迫清空！',
        undefined,
        '#EC4899'
      );
    }

    return result;
  }

  /**
   * 兜底“乱语”逻辑：未能匹配标准/彩蛋/终极言灵公式时，
   * 释放工位碎碎念噪声弹，造成基础伤害并触发轻量反馈。
   */
  private executeFallbackGibberish(
    equipped: AmmoTile[],
    result: FormulaMatchResult,
    sentence: string,
    startX: number,
    startY: number,
    targetX: number,
    targetY: number
  ): void {
    const rawBase = equipped.reduce((sum, t) => sum + t.baseDamage, 0);
    const rawPunct = equipped.reduce(
      (sum, t) => sum + (t.punctBonus > 0 ? t.punctBonus + this.getPunctBonusAdd() : 0),
      0
    );
    const overdriveMul = this.overdriveTimer > 0 ? 1.45 : 1.0;

    result.definition = FALLBACK_DEFINITION;
    result.totalDamage = Math.round(Math.max(10, rawBase + rawPunct) * overdriveMul);

    const quip = FALLBACK_QUIPS[Math.floor(Math.random() * FALLBACK_QUIPS.length)];
    this.lastQuipBanner = quip;
    this.lastQuipTimer = 3.2;

    this.backlashFlashTimer = 0.4;
    this.backlashFlashColor = FALLBACK_DEFINITION.color;
    this.backlashLabel = '🤪 胡言乱语 · 精神噪声';

    this.bridge.playSound('fire_normal');
    this.bridge.vibrate('light');
    this.cameraShake = Math.max(this.cameraShake, 4);
    this.emitParticles(startX, startY, FALLBACK_DEFINITION.color, 10, 'spark');

    this.dispatchRenderCommand({
      type: SemanticRenderCommandType.BACKLASH_BURST,
      color: FALLBACK_DEFINITION.color,
      label: '胡言乱语兜底',
      durationSec: 0.45,
      intensity: 0.55,
    });

    this.spawnCallout(
      startX,
      startY - 12,
      `🤪 乱语发射：${sentence}`,
      `噪声伤害 ${result.totalDamage}`,
      '#CBD5E1'
    );

    this.damageBoss(result.totalDamage, false, false);

    this.projectiles.push({
      id: this.nextEntityId++,
      text: sentence,
      formulaTitle: FALLBACK_DEFINITION.name,
      x: startX,
      y: startY,
      targetX,
      targetY,
      progress: 0,
      color: FALLBACK_DEFINITION.color,
      isUltimate: false,
      isCrit: false,
      critTier: 'normal',
      damage: result.totalDamage,
      pierceShield: false,
      trueDamage: false,
      radius: 15,
      damageApplied: true,
    });
  }

  private dispatchMultiSemanticEffects(
    rules: SemanticFormulaRule[],
    result: FormulaMatchResult
  ): void {
    const primary = rules[0] ?? null;
    if (rules.length > 1) {
      this.backlashFlashTimer = 0.85;
      this.backlashFlashColor = '#EC4899';
      this.backlashLabel = `🔥 ${rules.length}连言灵 · ×${result.comboMultiplier}`;
    }

    const dispatchedTypes = new Set<SemanticEffectType>();
    for (const rule of rules) {
      if (!dispatchedTypes.has(rule.effectType)) {
        dispatchedTypes.add(rule.effectType);
        this.dispatchSemanticEffect(rule.effectType, result, rule, false);
      }
    }

    const hasOverdrive = rules.some((r) => r.effectType === SemanticEffectType.OVERDRIVE_NUKE);
    if (hasOverdrive || rules.length >= 2) {
      this.bridge.playSound(hasOverdrive ? 'fire_ultimate' : 'fire_formula');
      this.bridge.vibrate('heavy');
      this.hitstopTimer = hasOverdrive ? 0.07 : 0.05;
      this.cameraShake = Math.max(this.cameraShake, hasOverdrive ? 17 : 13);
      this.state = 'HITSTOP_OR_OVERDRIVE';
    } else if (primary && primary.effectType !== SemanticEffectType.NONE) {
      this.bridge.playSound('fire_formula');
      this.bridge.vibrate('medium');
      this.hitstopTimer = 0.04;
      this.cameraShake = Math.max(this.cameraShake, 9);
      this.state = 'HITSTOP_OR_OVERDRIVE';
    }
  }

  private dispatchFreeSyntaxEffect(result: FormulaMatchResult): void {
    const cx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
    const cy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.5;
    const topTag = result.syntaxTags[0];
    const fxColor = topTag?.color ?? '#84CC16';

    this.backlashFlashTimer = 0.65;
    this.backlashFlashColor = fxColor;
    this.backlashLabel = `✍️ ${result.sentenceTitle} · ×${result.comboMultiplier}`;
    this.emitParticles(cx, cy, fxColor, 18, 'spark');

    if (result.confuseSec > 0) {
      this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 1.5);
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.GLITCH_SCREEN,
        color: '#22D3EE',
        label: topTag?.label ?? '阴阳乱码',
        durationSec: 1.5,
        intensity: 0.85,
      });
    }
    if (result.pierceShield) {
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_SHATTER,
        color: '#F59E0B',
        label: topTag?.label ?? '自由破甲',
        durationSec: 0.8,
        intensity: 1.0,
        origin: 'boss',
      });
    }
    if (result.healAmount > 0) {
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_HEAL,
        color: '#84CC16',
        label: topTag?.label ?? '摸鱼养生',
        durationSec: 1.1,
        intensity: 0.85,
        origin: 'shield',
      });
    }
    if (!result.confuseSec && !result.pierceShield && !result.healAmount) {
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.BACKLASH_BURST,
        color: fxColor,
        label: result.sentenceTitle,
        durationSec: 0.75,
        intensity: 1.0,
      });
    }

    this.bridge.playSound('fire_formula');
    this.bridge.vibrate('medium');
    this.hitstopTimer = 0.032;
    this.cameraShake = Math.max(this.cameraShake, 8);
    this.state = 'HITSTOP_OR_OVERDRIVE';
  }

  private dispatchSemanticEffect(
    effectType: SemanticEffectType,
    result: FormulaMatchResult,
    rule: SemanticFormulaRule | null,
    applyStateTransition = true
  ): void {
    const def = result.definition;
    const cx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
    const cy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.5;

    if (rule && result.matchedRulesCount <= 1) {
      this.backlashFlashTimer = 0.7;
      this.backlashFlashColor = def.color;
      this.backlashLabel = `⚡ ${rule.comboKey} · ${result.comboMultiplier}x`;
    }

    switch (effectType) {
      case SemanticEffectType.GLITCH_CONFUSE:
        this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 2.4);
        this.emitParticles(cx, cy, '#22D3EE', 18, 'spark');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.GLITCH_SCREEN,
          color: '#22D3EE',
          label: rule ? `乱码屏：${rule.comboKey}` : '乱码屏干扰',
          durationSec: 2.4,
          intensity: 1,
        });
        break;
      case SemanticEffectType.SHIELD_HEAL:
        this.emitParticles(cx, this.layout.arenaRect.y + this.layout.arenaRect.h - 24, def.color, 18, 'ring');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HEAL,
          color: def.color,
          label: rule ? rule.comboKey : def.name,
          durationSec: 1.4,
          intensity: 1,
          origin: 'shield',
        });
        break;
      case SemanticEffectType.REFLECT_SHIELD:
        this.emitParticles(cx, this.layout.arenaRect.y + this.layout.arenaRect.h - 24, def.color, 18, 'ring');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.REFLECT_SHIELD,
          color: def.color,
          label: rule ? rule.comboKey : def.name,
          durationSec: result.reflectShieldSec || result.shieldSec || 6,
          intensity: 1,
          origin: 'shield',
        });
        break;
      case SemanticEffectType.TIME_SLOW:
        this.timeSlowScreenTimer = Math.max(this.timeSlowScreenTimer, result.slowSec || 3.0);
        this.emitParticles(cx, cy, '#A855F7', 16, 'ring');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.TIME_SLOW,
          color: '#A855F7',
          label: rule ? rule.comboKey : def.name,
          durationSec: result.slowSec || 3.0,
          intensity: 1,
        });
        break;
      case SemanticEffectType.ARMOR_PIERCE:
        this.emitParticles(
          this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5,
          this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.5,
          '#F59E0B',
          22,
          'shard'
        );
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_SHATTER,
          color: '#F59E0B',
          label: '护盾震碎 · 敷衍破甲',
          durationSec: 0.95,
          intensity: 1.15,
          origin: 'boss',
        });
        break;
      case SemanticEffectType.OVERDRIVE_NUKE:
        this.overdriveTimer = Math.max(this.overdriveTimer, 1.4);
        this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 0.9);
        this.emitParticles(cx, cy, '#EC4899', 26, 'ring');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.OVERDRIVE_NUKE,
          color: '#EC4899',
          label: '精神超脱 · 护盾粉碎',
          durationSec: 1.4,
          intensity: 1.3,
        });
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_SHATTER,
          color: '#EC4899',
          label: '💥 超脱破盾粉碎!',
          durationSec: 1.05,
          intensity: 1.35,
          origin: 'boss',
        });
        break;
      case SemanticEffectType.EASTER_EGG_BURST:
        this.emitParticles(cx, cy, def.color, 16, 'spark');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.BACKLASH_BURST,
          color: def.color,
          label: rule ? rule.comboKey : def.name,
          durationSec: 0.85,
          intensity: 1.1,
        });
        break;
      case SemanticEffectType.NONE:
        break;
    }

    if (applyStateTransition) {
      if (effectType === SemanticEffectType.OVERDRIVE_NUKE) {
        this.bridge.playSound('fire_ultimate');
        this.bridge.vibrate('heavy');
        this.hitstopTimer = 0.065;
        this.cameraShake = 16;
        this.state = 'HITSTOP_OR_OVERDRIVE';
      } else if (effectType !== SemanticEffectType.NONE) {
        this.bridge.playSound('fire_formula');
        this.bridge.vibrate('medium');
        this.hitstopTimer = 0.04;
        this.cameraShake = 9;
        this.state = 'HITSTOP_OR_OVERDRIVE';
      } else {
        this.bridge.playSound('fire_normal');
        this.cameraShake = 4;
      }
    }

    // Apply explicit SemanticSpecialEffect flags from the SPELL_FORMULAS rule
    if (rule) {
      for (const fx of rule.specialEffects) {
        if (fx === SemanticSpecialEffect.SHAKE) {
          this.cameraShake = Math.max(this.cameraShake, 12);
          this.bridge.vibrate('heavy');
        } else if (fx === SemanticSpecialEffect.SLOW) {
          this.bossSlowTimer = Math.max(this.bossSlowTimer, result.slowSec || 4.0);
          this.timeSlowScreenTimer = Math.max(this.timeSlowScreenTimer, 2.5);
        } else if (
          fx === SemanticSpecialEffect.REVERSE ||
          fx === SemanticSpecialEffect.REFLECT_DAMAGE
        ) {
          this.reflectShieldTimer = Math.max(this.reflectShieldTimer, result.reflectShieldSec || 5.0);
          for (const tile of this.enemyTiles) {
            tile.y = Math.max(this.layout.arenaRect.y + 8, tile.y - 26);
            this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EF4444', 6, 'spark');
          }
          if (effectType !== SemanticEffectType.REFLECT_SHIELD) {
            this.dispatchRenderCommand({
              type: SemanticRenderCommandType.REFLECT_SHIELD,
              color: def.color,
              label: '↩️ 语义反转 · 压迫击退',
              durationSec: 2.2,
              intensity: 0.9,
            });
          }
        }
      }
    }
  }

  private resolveProjectileImpact(proj: Projectile): void {
    if (!proj.damageApplied) {
      this.damageBoss(proj.damage, proj.pierceShield, proj.trueDamage);
    } else if (this.bossShield > 0 && !proj.trueDamage) {
      this.bossShieldHitTimer = Math.max(this.bossShieldHitTimer, 0.38);
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_HIT,
        color: proj.pierceShield ? '#F59E0B' : proj.color,
        label: proj.pierceShield ? '破甲震荡!' : '护盾受击',
        durationSec: 0.42,
        intensity: proj.pierceShield ? 1.25 : 0.9,
        origin: 'boss',
      });
    }
    this.emitParticles(
      proj.targetX,
      proj.targetY,
      proj.color,
      proj.isUltimate ? 28 : proj.isCrit ? 22 : 14,
      proj.isUltimate ? 'ring' : 'spark'
    );

    const critTier = proj.critTier ?? (proj.isUltimate ? 'ultimate' : proj.isCrit ? 'crit' : 'normal');
    const chainCount = proj.comboChainCount ?? 0;
    const badgeText =
      critTier === 'ultimate'
        ? chainCount >= 2
          ? `💥 ${chainCount}连超脱核爆!!`
          : '💥 超脱暴击!!'
        : chainCount >= 2
          ? `🔥 ${chainCount}连套娃暴击!`
          : critTier === 'crit'
            ? proj.pierceShield
              ? '🔨 破甲暴击!'
              : '⚡ 暴击!'
            : critTier === 'formula'
              ? '✨ 言灵命中'
              : undefined;

    this.spawnCallout(
      proj.targetX + (Math.random() - 0.5) * 44,
      proj.targetY + 8,
      critTier === 'ultimate' || critTier === 'crit' ? `-${proj.damage}!` : `-${proj.damage}`,
      proj.formulaTitle,
      proj.color,
      {
        critTier,
        isCrit: critTier === 'crit' || critTier === 'ultimate',
        badgeText,
        vx: (Math.random() - 0.5) * 38,
        vy: critTier === 'ultimate' ? -115 : critTier === 'crit' ? -96 : -54,
        gravity: critTier === 'normal' ? 40 : 128,
        rotation: (Math.random() - 0.5) * (critTier === 'ultimate' ? 0.16 : 0.1),
        fontScale: critTier === 'ultimate' ? 1.45 : critTier === 'crit' ? 1.24 : critTier === 'formula' ? 1.08 : 0.95,
        maxLife: critTier === 'ultimate' ? 1.55 : critTier === 'crit' ? 1.4 : 1.25,
      }
    );
  }

  private damageBoss(amount: number, pierceShield: boolean, trueDamage: boolean): void {
    this.bossHitFlash = 1;
    this.bossSquash = 1;

    let remaining = amount;
    const prevShield = this.bossShield;
    if (!trueDamage && this.bossShield > 0) {
      this.bossShieldHitTimer = Math.max(this.bossShieldHitTimer, 0.45);
      const shieldDmg = pierceShield ? Math.round(remaining * 1.4) : remaining;
      if (this.bossShield >= shieldDmg) {
        this.bossShield -= shieldDmg;
        remaining = 0;
      } else {
        const overflowRatio = 1 - this.bossShield / Math.max(1, shieldDmg);
        this.bossShield = 0;
        remaining = Math.round(remaining * overflowRatio);
      }
      if (this.bossShield > 0) {
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HIT,
          color: pierceShield ? '#F59E0B' : '#FEF08A',
          label: pierceShield ? '重击破盾' : '护盾抵挡',
          durationSec: 0.42,
          intensity: pierceShield ? 1.25 : 0.95,
          origin: 'boss',
        });
      }
    }

    if (prevShield > 0 && this.bossShield <= 0) {
      this.bossShieldHitTimer = Math.max(this.bossShieldHitTimer, 0.55);
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_SHATTER,
        color: '#FEF08A',
        label: '💥 脸皮护盾碎裂！',
        durationSec: 1.0,
        intensity: 1.3,
        origin: 'boss',
      });
    }

    if (remaining > 0) {
      this.bossHp = Math.max(0, this.bossHp - remaining);
    }

    if (this.bossHp <= 0) {
      // Check Boss Phase Shift (Level 6)
      if (this.currentLevel.phases && this.phaseIndex < this.currentLevel.phases.length - 1) {
        this.phaseIndex += 1;
        const nextPhase = this.currentLevel.phases[this.phaseIndex];
        this.bossShield = nextPhase.shield;
        this.bossMaxShield = nextPhase.shield;
        this.bossShieldTrail = nextPhase.shield;
        this.bossHp = nextPhase.hp;
        this.bossMaxHp = nextPhase.hp;
        this.bossHpTrail = nextPhase.hp;
        this.enemyTiles = [];
        this.initEditorSlots(nextPhase.editorSlots);
        this.recomputePreview();

        this.waveBannerText = nextPhase.name;
        this.waveBannerSub = nextPhase.subtitle;
        this.transitionTimer = 1.8;
        this.state = 'BOSS_PHASE_SHIFT';
        this.cameraShake = 14;
        this.bridge.playSound('phase_shift');
        return;
      }

      this.finishMatch(true);
    }
  }

  private finishMatch(victory: boolean): void {
    this.dragState = null;
    this.pressedButtonId = null;
    this.hoveredEditorSlotIndex = -1;
    this.shredderHoverActive = false;
    this.settlementAnimTimer = 0;
    this.state = 'SETTLEMENT';
    this.bridge.playSound(victory ? 'victory' : 'gameover');

    const timeUsedSec = Math.max(1, Math.round(this.currentLevel.durationSec - this.matchTimeLeft));
    let stars = 0;
    if (victory) {
      const hpRatio = this.playerHp / this.playerMaxHp;
      stars = hpRatio >= 0.7 ? 3 : hpRatio >= 0.35 ? 2 : 1;
      const prevStars = this.profile.stageStars[this.currentLevel.id] ?? 0;
      this.profile.stageStars[this.currentLevel.id] = Math.max(prevStars, stars);
      if (this.currentLevel.id >= this.profile.unlockedStage && this.currentLevel.id < LEVELS.length) {
        this.profile.unlockedStage = this.currentLevel.id + 1;
      }
    }

    const shardsEarned = victory
      ? this.currentLevel.rewardShards + stars * 10 + this.newlyUnlockedThisRun.length * 8
      : Math.max(8, Math.round(this.shredCount * 1.5 + this.formulaCount * 2));

    this.profile.shards += shardsEarned;
    this.saveProfile();

    const { title, verdict } = this.generateDiagnosisText(victory, stars);
    this.diagnosisReport = {
      victory,
      stageId: this.currentLevel.id,
      stageName: this.currentLevel.name,
      title,
      verdict,
      stars,
      shardsEarned,
      timeUsedSec,
      shredCount: this.shredCount,
      mutateCount: this.mutateCount,
      formulaCount: this.formulaCount,
      eggCount: this.eggCount,
      ultimateCount: this.ultimateCount,
      maxCombo: this.maxCombo,
      newlyUnlockedCodex: [...this.newlyUnlockedThisRun],
      mvpQuote: this.bestMvpQuote,
      mvpDamage: this.bestMvpDamage,
    };
  }

  private generateDiagnosisText(victory: boolean, stars: number): { title: string; verdict: string } {
    if (!victory) {
      return {
        title: '被画饼噎住的赛博牛马',
        verdict: '“忍耐度在需求海洋里彻底耗尽……建议先去天赋树点满摸鱼护体，明早再战！”',
      };
    }
    if (this.bestMvpDamage >= 300 || this.ultimateCount >= 2) {
      return {
        title: '董事长最怕的已读不回侠',
        verdict: `“凭一己之力用高能金句【${this.bestMvpQuote || '离职！！！'}】轰出 ${this.bestMvpDamage} 点精神暴击，老板群内连发三个问号后当场退群！”`,
      };
    }
    if (this.comboCount >= 4 || this.formulaCount >= 5) {
      return {
        title: '太极宗师级摸鱼圣体',
        verdict: '“字句连击如行云流水，把无理催促当成摇篮曲，摸鱼境界已登峰造极。”',
      };
    }
    if (this.mutateCount >= 3 || this.shredCount >= 8) {
      return {
        title: '拆字狂魔 · 语义刺客',
        verdict: '“手撕红词如切菜，把老板画的大饼当场篡改成大屎，堪称语言学恐怖分子。”',
      };
    }
    if (this.eggCount >= 2) {
      return {
        title: '工位梗王 · 黑话克星',
        verdict: '“用黑话念经超度甲方，顺便打了个饱嗝，精神防线坚如工位隔板。”',
      };
    }
    if (stars === 3) {
      return {
        title: '带薪摸鱼天花板',
        verdict: '“全程游刃有余，喝着冰美式准时把全员群压迫轰成赛博烟花，建议全公司背诵！”',
      };
    }
    return {
      title: '反骨初级认证打工人',
      verdict: '“成功顶住本轮职场施压，虽然血压略高，但工牌依然握在自己手里。”',
    };
  }

  public exportDiagnosisCard(): void {
    const dataUrl = this.bridge.exportSnapshot(this.layout.stage);
    if (!dataUrl) {
      this.sharePreviewToast = '卡片生成受限，请直接截图保存诊断书';
      this.sharePreviewTimer = 2.5;
      return;
    }
    const ok = this.bridge.downloadSnapshot(dataUrl, `字面意思诊断书_第${this.currentLevel.id}关.png`);
    this.bridge.playSound('unlock');
    this.sharePreviewToast = ok ? '✅ 已生成诊断分享卡片并保存图片！' : '✅ 诊断卡片已就绪，可长按或截图分享！';
    this.sharePreviewTimer = 3.0;
  }

  // Particles & Callouts
  private emitParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: Particle['kind']
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = kind === 'ring' ? 30 : 60 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'shard' ? 40 : 0),
        size: kind === 'ring' ? 14 : 4 + Math.random() * 6,
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.3,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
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
    opts?: {
      vx?: number;
      vy?: number;
      gravity?: number;
      rotation?: number;
      fontScale?: number;
      maxLife?: number;
      isCrit?: boolean;
      critTier?: FloatingCallout['critTier'];
      badgeText?: string;
    }
  ): void {
    this.callouts.push({
      x,
      y,
      vx: opts?.vx ?? 0,
      vy: opts?.vy ?? -36,
      gravity: opts?.gravity ?? 0,
      rotation: opts?.rotation ?? 0,
      text,
      subtext,
      badgeText: opts?.badgeText,
      color,
      life: 0,
      maxLife: opts?.maxLife ?? 1.35,
      scale: 1,
      fontScale: opts?.fontScale ?? 1,
      isCrit: opts?.isCrit ?? (opts?.critTier === 'crit' || opts?.critTier === 'ultimate'),
      critTier: opts?.critTier ?? 'normal',
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += dt * 190;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.rotation += p.vRot * dt;
      }
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      if (c.vx) {
        c.x += c.vx * dt;
        c.vx *= 0.96;
      }
      if (c.gravity) {
        c.vy += c.gravity * dt;
      } else {
        c.vy *= 0.94;
      }
      c.y += c.vy * dt;

      if (c.critTier === 'ultimate' || c.critTier === 'crit') {
        const popT = Math.min(1, c.life / 0.16);
        c.scale = popT < 0.55 ? 0.65 + (popT / 0.55) * 0.92 : 1.57 - ((popT - 0.55) / 0.45) * 0.52;
      } else {
        c.scale = c.life < 0.14 ? 1.32 - (c.life / 0.14) * 0.32 : 1.0;
      }

      if (c.life >= c.maxLife) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private findUiButtonAt(x: number, y: number): { id: string; rect: Rect; action: () => void } | null {
    for (let i = this.uiButtons.length - 1; i >= 0; i--) {
      const btn = this.uiButtons[i];
      if (pointInRect(x, y, btn.rect, 4)) {
        return btn;
      }
    }
    return null;
  }

  // Unified Touch / Mouse Input Handlers
  public handleTouchStart(x: number, y: number): void {
    if (this.state === 'STAGE_SELECT' || this.state === 'CODEX') {
      this.scrollDragLastY = y;
      this.scrollMoved = false;
    }

    const hitBtn = this.findUiButtonAt(x, y);
    this.pressedButtonId = hitBtn ? hitBtn.id : null;

    if (this.state !== 'PLAYING') {
      return;
    }

    // Prioritize UI buttons inside HUD/Editor/Fire so press visual feedback triggers immediately
    if (hitBtn) {
      return;
    }

    // Check interactive enemy tiles (15% enlarged hitbox!)
    for (let i = this.enemyTiles.length - 1; i >= 0; i--) {
      const tile = this.enemyTiles[i];
      const padX = tile.w * 0.075 + 4;
      const padY = tile.h * 0.075 + 4;
      if (
        x >= tile.x - padX &&
        x <= tile.x + tile.w + padX &&
        y >= tile.y - padY &&
        y <= tile.y + tile.h + padY
      ) {
        this.dragState = {
          kind: 'enemy',
          tileId: tile.id,
          originX: tile.x,
          originY: tile.y,
          startX: x,
          startY: y,
          x,
          y,
          holdTime: 0,
          movedDist: 0,
          tapeRippedThisDrag: false,
        };
        this.bridge.playSound('grab');
        return;
      }
    }

    // Check Ammo Clip slots
    for (let i = 0; i < this.clipSlotRects.length; i++) {
      const r = this.clipSlotRects[i];
      const tile = this.ammoClip[i];
      if (tile && pointInRect(x, y, r, 6)) {
        this.dragState = {
          kind: 'clip',
          tileId: tile.id,
          sourceSlot: i,
          originX: r.x,
          originY: r.y,
          startX: x,
          startY: y,
          x,
          y,
          holdTime: 0,
          movedDist: 0,
          tapeRippedThisDrag: false,
        };
        this.bridge.playSound('grab');
        return;
      }
    }

    // Check Editor slots
    for (let i = 0; i < this.editorSlotRects.length; i++) {
      const r = this.editorSlotRects[i];
      const slot = this.editorSlots[i];
      if (slot?.tile && pointInRect(x, y, r, 6)) {
        this.dragState = {
          kind: 'editor',
          tileId: slot.tile.id,
          sourceSlot: i,
          originX: r.x,
          originY: r.y,
          startX: x,
          startY: y,
          x,
          y,
          holdTime: 0,
          movedDist: 0,
          tapeRippedThisDrag: false,
        };
        this.bridge.playSound('grab');
        return;
      }
    }
  }

  public handleTouchMove(x: number, y: number): void {
    const hoverBtn = this.findUiButtonAt(x, y);
    this.hoveredButtonId = hoverBtn ? hoverBtn.id : null;

    if ((this.state === 'STAGE_SELECT' || this.state === 'CODEX') && this.scrollDragLastY !== null) {
      const dy = y - this.scrollDragLastY;
      if (Math.abs(dy) > 4) {
        this.scrollMoved = true;
        this.pressedButtonId = null;
      }
      this.scrollDragLastY = y;
      if (this.state === 'STAGE_SELECT') {
        this.stageScrollY = Math.max(0, Math.min(480, this.stageScrollY - dy));
      } else {
        this.codexScrollY = Math.max(0, Math.min(540, this.codexScrollY - dy));
      }
      return;
    }

    if (!this.dragState) return;
    const d = dist(x, y, this.dragState.startX, this.dragState.startY);
    this.dragState.movedDist = Math.max(this.dragState.movedDist, d);
    this.dragState.x = x;
    this.dragState.y = y;

    if (this.dragState.kind === 'enemy') {
      const tile = this.enemyTiles.find((e) => e.id === this.dragState?.tileId);
      if (tile) {
        // Keep glued tile slightly resistant until tape rips
        if (tile.kind === 'glue' && !tile.tapeRipped) {
          tile.x += (x - tile.w * 0.5 - tile.x) * 0.12;
          tile.y += (y - tile.h * 0.5 - tile.y) * 0.12;
          const threshold = this.getGlueHoldThreshold();
          if (this.dragState.holdTime >= threshold && this.dragState.movedDist >= 40) {
            this.ripGlueTape(tile);
            this.dragState.tapeRippedThisDrag = true;
          }
        } else {
          tile.x = x - tile.w * 0.5;
          tile.y = y - tile.h * 0.5;
        }
        const shred = this.layout.shredderRect;
        this.shredderHoverActive =
          pointInRect(x, y, shred, 30) ||
          pointInRect(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, shred, 30);
      }
      this.hoveredEditorSlotIndex = -1;
    } else if (this.dragState.kind === 'clip' || this.dragState.kind === 'editor') {
      this.shredderHoverActive = false;
      let bestSlot = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.editorSlotRects.length; i++) {
        if (this.dragState.kind === 'editor' && i === this.dragState.sourceSlot) continue;
        const r = this.editorSlotRects[i];
        if (pointInRect(x, y, r, 28)) {
          const dSlot = dist(x, y, r.x + r.w * 0.5, r.y + r.h * 0.5);
          if (dSlot < bestDist) {
            bestDist = dSlot;
            bestSlot = i;
          }
        }
      }
      this.hoveredEditorSlotIndex = bestSlot;
    }
  }

  public handleTouchEnd(x: number, y: number): void {
    const wasScrollMoved = this.scrollMoved;
    this.scrollDragLastY = null;
    this.scrollMoved = false;
    this.pressedButtonId = null;
    this.shredderHoverActive = false;
    this.hoveredEditorSlotIndex = -1;

    if (this.state !== 'PLAYING') {
      if (!wasScrollMoved) {
        this.triggerUiButtonAt(x, y);
      }
      this.dragState = null;
      return;
    }

    if (!this.dragState) {
      this.triggerUiButtonAt(x, y);
      return;
    }

    const drag = this.dragState;
    this.dragState = null;
    const isTap = drag.movedDist < 14;

    if (drag.kind === 'enemy') {
      const tile = this.enemyTiles.find((e) => e.id === drag.tileId);
      if (!tile) return;

      const arena = this.layout.arenaRect;
      const clampedOriginX = Math.max(arena.x + 8, Math.min(arena.x + arena.w - tile.w - 8, drag.originX));
      const clampedOriginY = Math.max(arena.y + 8, Math.min(arena.y + arena.h - tile.h - 12, drag.originY));

      // Magnetic 30px drop into Shredder
      const shred = this.layout.shredderRect;
      if (pointInRect(x, y, shred, 30) || pointInRect(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, shred, 30)) {
        const shredded = this.shredEnemyTile(tile);
        if (!shredded) {
          const fromX = tile.x;
          const fromY = tile.y;
          tile.x = clampedOriginX;
          tile.y = clampedOriginY;
          this.dragSpringQueue.push({
            kind: 'enemy',
            tileId: tile.id,
            fromX,
            fromY,
            toX: tile.x,
            toY: tile.y,
            w: tile.w,
            h: tile.h,
          });
        }
        return;
      }

      if (isTap && !drag.tapeRippedThisDrag) {
        tile.x = Math.max(arena.x + 8, Math.min(arena.x + arena.w - tile.w - 8, tile.x));
        tile.y = Math.max(arena.y + 8, Math.min(arena.y + arena.h - tile.h - 12, tile.y));
        this.tapEnemyTile(tile);
        return;
      }

      // Invalid drop region: spring back smoothly to original position before drag
      const fromX = tile.x;
      const fromY = tile.y;
      tile.x = clampedOriginX;
      tile.y = clampedOriginY;
      this.dragSpringQueue.push({
        kind: 'enemy',
        tileId: tile.id,
        fromX,
        fromY,
        toX: tile.x,
        toY: tile.y,
        w: tile.w,
        h: tile.h,
      });
      if (!drag.tapeRippedThisDrag) {
        this.bridge.playSound('tap');
      }
      return;
    }

    if (drag.kind === 'clip' && drag.sourceSlot !== undefined) {
      const tile = this.ammoClip[drag.sourceSlot];
      const slotRect = this.clipSlotRects[drag.sourceSlot];
      if (isTap) {
        this.moveClipToEditor(drag.sourceSlot);
        return;
      }
      // Magnetic 30px snap to editor slot
      let bestSlot = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.editorSlotRects.length; i++) {
        const r = this.editorSlotRects[i];
        const cx = r.x + r.w * 0.5;
        const cy = r.y + r.h * 0.5;
        if (pointInRect(x, y, r, 30)) {
          const d = dist(x, y, cx, cy);
          if (d < bestDist) {
            bestDist = d;
            bestSlot = i;
          }
        }
      }
      let moved = false;
      if (bestSlot !== -1) {
        moved = this.moveClipToEditor(drag.sourceSlot, bestSlot);
      } else if (pointInRect(x, y, this.layout.editorRect, 20)) {
        moved = this.moveClipToEditor(drag.sourceSlot);
      }
      if (!moved && tile && slotRect) {
        this.dragSpringQueue.push({
          kind: 'clip',
          tileId: tile.id,
          slotIndex: drag.sourceSlot,
          fromX: drag.x - slotRect.w * 0.5,
          fromY: drag.y - slotRect.h * 0.5,
          toX: slotRect.x,
          toY: slotRect.y,
          w: slotRect.w,
          h: slotRect.h,
          ammoTile: tile,
        });
        this.bridge.playSound('tap');
      }
      return;
    }

    if (drag.kind === 'editor' && drag.sourceSlot !== undefined) {
      const tile = this.editorSlots[drag.sourceSlot]?.tile;
      const slotRect = this.editorSlotRects[drag.sourceSlot];
      if (isTap) {
        this.returnEditorToClip(drag.sourceSlot);
        return;
      }
      let moved = false;
      // Allow dragging editor tile onto another editor slot to swap word order!
      let targetEditorSlot = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.editorSlotRects.length; i++) {
        if (i === drag.sourceSlot) continue;
        const r = this.editorSlotRects[i];
        if (pointInRect(x, y, r, 16)) {
          const d = dist(x, y, r.x + r.w * 0.5, r.y + r.h * 0.5);
          if (d < bestDist) {
            bestDist = d;
            targetEditorSlot = i;
          }
        }
      }
      if (targetEditorSlot !== -1) {
        moved = this.swapEditorSlots(drag.sourceSlot, targetEditorSlot);
      } else if (pointInRect(x, y, this.layout.clipRect, 24)) {
        moved = this.returnEditorToClip(drag.sourceSlot);
      }
      if (!moved && tile && slotRect) {
        this.dragSpringQueue.push({
          kind: 'editor',
          tileId: tile.id,
          slotIndex: drag.sourceSlot,
          fromX: drag.x - slotRect.w * 0.5,
          fromY: drag.y - slotRect.h * 0.5,
          toX: slotRect.x,
          toY: slotRect.y,
          w: slotRect.w,
          h: slotRect.h,
          ammoTile: tile,
        });
        this.bridge.playSound('tap');
      }
    }
  }

  private triggerUiButtonAt(x: number, y: number): void {
    const btn = this.findUiButtonAt(x, y);
    if (btn) {
      this.buttonRipple = {
        x,
        y,
        color: btn.id === 'btn_fire' || btn.id === 'lobby_start' ? '#EC4899' : '#22D3EE',
        timer: 0,
        duration: 0.28,
      };
      btn.action();
    }
  }

  public getStageStars(stageId: number): number {
    return this.profile.stageStars[stageId] ?? 0;
  }

  public getCodexList(): FormulaDefinition[] {
    return this.codexTab === 'formula' ? CORE_FORMULAS : EASTER_EGG_FORMULAS;
  }

  public getAllCodexCount(): number {
    return ALL_CODEX_FORMULAS.length;
  }
}

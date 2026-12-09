import { BgmTrack, SoundName } from '../engine/AudioSynth';
import {
  ALL_CODEX_FORMULAS,
  CORE_FORMULAS,
  EASTER_EGG_FORMULAS,
  FALLBACK_DEFINITION,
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
  GrammarRole,
  LayoutMetrics,
  LevelConfig,
  Particle,
  Projectile,
  Rect,
  SaveProfile,
  SemanticTone,
  SemanticVisualFx,
  SyntaxBadge,
  WordOrderType,
  WordTileKind,
  WorkstationEvent,
} from './types';

export type { Block };

export interface PlatformBridge {
  saveData: (key: string, value: unknown) => void;
  loadData: <T>(key: string, fallback: T) => T;
  playSound: (name: SoundName) => void;
  setBgm: (track: BgmTrack, muffled?: boolean) => void;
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

// Dynamic word-order parsing replaces predefined word-combination tables.

export interface ReplayShowcaseState {
  formula: FormulaDefinition;
  timer: number;
  duration: number;
}

const SAVE_KEY = 'workplace_yanling_save_v1';

const DEFAULT_PROFILE: SaveProfile = {
  shards: 30,
  unlockedStage: 12,
  endlessBestScore: 0,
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
  public isEndlessMode = false;
  public endlessElapsedSec = 0;
  public endlessScore = 0;
  public endlessSpeedMul = 1.0;
  public endlessSlackerTimer = 32;

  public currentLevel: LevelConfig = LEVELS[0];
  public stage1Step: 0 | 1 | 2 | 3 = 0;
  public stageMechanicTutorial: 'none' | 'stage4_mirror' | 'stage5_encrypted' | 'stage6_glue' = 'none';
  public stage2ShieldSourceWord = '';
  public stage3ToneLock: '？' | '！' | null = null;
  public stage4OrderLock: 'canonical' | 'inverted' | null = null;
  public phaseIndex = 0;
  public bossHp = 70;
  public bossMaxHp = 70;
  public bossHpTrail = 70;
  public bossBpBase = 90;
  public bossBpTarget = 180;
  public bossBlowoutTimer = 0;
  public bossBlowoutMax = 2.0;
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
  public editorFeedbackText = '';
  public editorFeedbackColor = '#1E1B18';
  public editorFeedbackTimer = 0;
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
  private lastBgmTrack: BgmTrack = 'silent';
  private lastBgmMuffled = false;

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
      unlockedStage: Math.max(saved.unlockedStage ?? 1, 12),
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
      this.syncBgm();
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
    const scale = Math.min(Math.max(Math.min(stageW / 400, stageH / 740), 0.75), 1.45);
    const pad = Math.round(10 * scale);

    // Reserve top safe area for WeChat Mini Game menu capsule & mobile status bar
    const safeTop = isWideDesktop
      ? Math.round(32 * scale)
      : stageH >= 760
        ? Math.max(76, Math.round(stageH * 0.095))
        : Math.max(58, Math.round(stageH * 0.086));
    const availH = Math.max(400, stageH - safeTop);

    const gap = Math.max(4, Math.round(4.5 * scale));
    const topH = Math.round(38 * scale);
    const bossH = Math.round(Math.min(availH * 0.146, 96 * scale));
    const clipH = Math.round(Math.min(availH * 0.098, 64 * scale));
    const editorH = Math.round(Math.min(availH * 0.136, 90 * scale));
    const bottomH = Math.round(Math.min(availH * 0.078, 52 * scale));
    const arenaH = Math.max(170, availH - topH - bossH - clipH - editorH - bottomH - gap * 5 - Math.round(4 * scale));

    const topHudRect: Rect = { x: stageX + pad, y: stageY + safeTop + Math.round(2 * scale), w: stageW - pad * 2, h: topH };
    const bossZoneRect: Rect = { x: stageX + pad, y: topHudRect.y + topHudRect.h + gap, w: stageW - pad * 2, h: bossH };
    const arenaRect: Rect = { x: stageX + pad, y: bossZoneRect.y + bossZoneRect.h + gap, w: stageW - pad * 2, h: arenaH };

    const shredW = Math.round(Math.min(86 * scale, stageW * 0.22));
    const shredH = Math.round(Math.min(72 * scale, arenaH * 0.25));
    const shredderRect: Rect = {
      x: arenaRect.x + 6,
      y: arenaRect.y + arenaRect.h - shredH - 6,
      w: shredW,
      h: shredH,
    };

    const clipRect: Rect = { x: stageX + pad, y: arenaRect.y + arenaRect.h + gap, w: stageW - pad * 2, h: clipH };
    const editorRect: Rect = { x: stageX + pad, y: clipRect.y + clipRect.h + gap, w: stageW - pad * 2, h: editorH };

    const bottomY = editorRect.y + editorRect.h + gap;
    const fireW = Math.round((stageW - pad * 2) * 0.44);
    const fireBtnRect: Rect = {
      x: stageX + stageW - pad - fireW,
      y: bottomY,
      w: fireW,
      h: bottomH,
    };
    const hpBarRect: Rect = {
      x: stageX + pad,
      y: bottomY,
      w: stageW - pad * 2 - fireW - Math.round(8 * scale),
      h: bottomH,
    };

    return {
      canvasW,
      canvasH,
      stage,
      scale,
      safeTop,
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

  public exportCodexShareCard(formula: FormulaDefinition): void {
    this.bridge.playSound('mutate');
    const dataUrl = this.bridge.exportSnapshot(this.layout.stage);
    if (!dataUrl) {
      this.sharePreviewToast = '卡片生成受限，请直接截图保存金句图鉴';
      this.sharePreviewTimer = 2.5;
      return;
    }
    const ok = this.bridge.downloadSnapshot(dataUrl, `字面意思金句图鉴_${formula.name}.png`);
    this.sharePreviewToast = ok ? `✅ 已生成【${formula.name}】金句分享卡片！` : '✅ 金句卡片已就绪，可截图分享！';
    this.sharePreviewTimer = 3.0;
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

  public startEndlessMode(): void {
    this.isEndlessMode = true;
    this.endlessElapsedSec = 0;
    this.endlessScore = 0;
    this.endlessSpeedMul = 1.0;
    this.endlessSlackerTimer = 22;

    const endlessLevel: LevelConfig = {
      id: 999,
      name: '无尽加班模式',
      subtitle: '无限压迫与疯狂碎字',
      bossName: '全勤考勤考官 · 无尽加班AI',
      bossTitle: '“KPI 无上限，加班无极限！”',
      bossImage: 'boss_pie',
      durationSec: 99999,
      spawnIntervalSec: 3.2,
      shield: 160,
      hp: 320,
      mechanics: ['pie_shield', 'high_risk'],
      tutorialHint: '🔥 无尽加班：开局节奏平缓，随时间推移加速狂暴！随机职场摸鱼事件破局！',
      rewardShards: 100,
    };

    this.selectedStageId = 999;
    this.currentLevel = endlessLevel;
    this.phaseIndex = 0;

    this.playerHp = this.playerMaxHp;
    this.playerHpTrail = this.playerMaxHp;
    this.playerShieldTimer = 0;
    this.bossShield = 160;
    this.bossMaxShield = 160;
    this.bossShieldTrail = 160;
    this.bossHp = 320;
    this.bossMaxHp = 320;
    this.bossHpTrail = 320;
    this.bossBpBase = 90;
    this.bossBpTarget = 550;

    this.matchTimeLeft = 99999;
    this.matchElapsed = 0;
    this.spawnTimer = 2.0; // Comfortable 2-second grace period before first word spawns
    this.volleyTimer = 999;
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
    this.shredCount = 0;
    this.mutateCount = 0;
    this.formulaCount = 0;
    this.eggCount = 0;
    this.ultimateCount = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.newlyUnlockedThisRun = [];
    this.stage2ShieldSourceWord = '';
    this.stage3ToneLock = null;
    this.stage4OrderLock = null;
    this.stage1Step = 0;
    this.stageMechanicTutorial = 'none';

    this.lastQuipBanner = '🔥 无尽加班：开局节奏平缓舒适，随时间推移加速！善用摸鱼事件破局！';
    this.lastQuipTimer = 6.0;

    this.initEditorSlots(8);
    // Seed high-tactical starter hand
    this.addAmmoToClip('已读', false);
    this.addAmmoToClip('乱回', false);
    this.addAmmoToClip('？', false);
    this.addAmmoToClip('收到', false);
    this.addAmmoToClip('不改', false);
    this.addAmmoToClip('。', false);
    this.recomputePreview(false);

    this.waveBannerText = '🔥 无尽加班模式开启';
    this.waveBannerSub = '开局节奏舒适 · 随时间推移加速狂暴！';
    this.transitionTimer = 1.6;
    this.state = 'WAVE_TRANSITION';
    this.bridge.playSound('phase_shift');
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

    this.bossBpBase = 90;
    this.bossBpTarget = 90 + Math.max(90, Math.round(this.bossMaxHp * 1.5));
    this.bossBlowoutTimer = 0;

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
    this.stage2ShieldSourceWord = '';
    this.stage3ToneLock = null;
    this.stage4OrderLock = null;
    this.lastQuipBanner = level.tutorialHint;
    this.lastQuipTimer = 5.5;
    this.editorFeedbackText = '';
    this.editorFeedbackColor = '#1E1B18';
    this.editorFeedbackTimer = 0;
    this.diagnosisReport = null;
    this.bestMvpQuote = '';
    this.bestMvpDamage = 0;
    this.sharePreviewToast = '';

    // Starter hand tailored to stage so first 3 seconds feel snappy
    this.lastPreviewFormulaKey = '';
    this.seedStarterHand(level.id);
    this.recomputePreview(false);

    this.waveBannerText = `第 ${level.id} 关 · ${level.name}`;
    this.waveBannerSub = level.phases ? level.phases[0].name : level.bossTitle;
    this.transitionTimer = 1.4;
    this.state = 'WAVE_TRANSITION';
    this.bridge.playSound('phase_shift');

    // Pre-spawn opener word
    if (level.id === 1) {
      this.stage1Step = 1;
      this.stageMechanicTutorial = 'none';
      this.bossShield = 999;
      this.bossMaxShield = 999;
      this.bossShieldTrail = 999;
      this.bossHp = 60;
      this.bossMaxHp = 60;
      this.bossHpTrail = 60;
      this.bossBpBase = 90;
      this.bossBpTarget = 180;
      this.lastQuipBanner = '👇 第1步：拖拽红色【顺便】到左下碎字机，回收标点【。】与【不改】！';
      this.lastQuipTimer = 999;
      this.spawnEnemyWord(0, '顺便', 'high_risk', false);
    } else if (level.id === 2) {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'none';
      this.lastQuipBanner = '第2关【撕→改→拼】：拖红词拿标点，点连线【⚡护盾源】破盾！';
      this.lastQuipTimer = 8.0;
      this.spawnEnemyWord(0, '福报', 'pie_shield', false);
      this.spawnEnemyWord(2, '大饼', 'pie_shield', true);
      this.spawnEnemyWord(1, '顺便', 'high_risk', false);
    } else if (level.id === 3) {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'none';
      this.stage3ToneLock = '？';
      this.lastQuipBanner = '🔑 第3关：护盾只吃「？」！拖拽红词进碎字机抢标点破盾！';
      this.lastQuipTimer = 8.0;
      this.spawnEnemyWord(0, '五分钟', 'high_risk', false);
      this.spawnEnemyWord(2, '马上', 'high_risk', false);
    } else if (level.id === 4) {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'stage4_mirror';
      this.stage4OrderLock = 'canonical';
      this.lastQuipBanner = '🪞 第4关新机制：点击镜像颠倒的【对齐】翻正！护盾弱点：【主+谓+标】！';
      this.lastQuipTimer = 999;
      this.spawnEnemyWord(1, '对齐', 'mirror', false);
    } else if (level.id === 5) {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'stage5_encrypted';
      this.lastQuipBanner = '🔒 第5关新机制：乱码【通宵】无法直接撕碎！打出含「？」的句子震出真身！';
      this.lastQuipTimer = 999;
      this.spawnEnemyWord(1, '通宵', 'encrypted', false);
    } else if (level.id === 6 || level.id === 12) {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'stage6_glue';
      this.lastQuipBanner = '🩹 一阶段：按住胶水词【甩锅】0.25s并滑动撕开胶带！';
      this.lastQuipTimer = 999;
      this.spawnEnemyWord(1, '甩锅', 'glue', false);
    } else {
      this.stage1Step = 0;
      this.stageMechanicTutorial = 'none';
      this.spawnEnemyWord(0);
      this.spawnEnemyWord(2);
    }
  }

  private initEditorSlots(count: number): void {
    this.editorSlots = [];
    for (let i = 0; i < count; i++) {
      this.editorSlots.push({ index: i, tile: null });
    }
  }

  private seedStarterHand(stageId: number): void {
    const starterByStage: Record<number, string[]> = {
      1: ['收到'],
      2: ['带薪', '收到'],
      3: ['已读', '乱回', '甩锅'],
      4: ['收到', '不改', '。', '已读'],
      5: ['已读', '乱回', '？', '发疯'],
      6: ['已读', '乱回', '？', '离职'],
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
    if (this.currentLevel.id === 1) {
      const total = this.ammoClip.filter(Boolean).length + this.editorSlots.filter((s) => s.tile !== null).length;
      if (total === 0) {
        this.addAmmoToClip('收到', true);
      }
      return;
    }

    const clipCount = this.ammoClip.filter(Boolean).length;
    const editorCount = this.editorSlots.filter((s) => s.tile !== null).length;
    if (clipCount + editorCount >= 3) return;

    const fallbackByStage: Record<number, string[]> = {
      2: ['带薪', '明天', '收到', '不改'],
      3: ['已读', '乱回', '甩锅', '再说', '不改'],
      4: ['收到', '不改', '。', '已读', '乱回', '？', '带薪', '拉屎'],
      5: ['已读', '乱回', '？', '发疯', '甩锅', '归你', '！', '！！！'],
      6: FALLBACK_BASIC_AMMO,
    };
    const fallbackWords = fallbackByStage[this.currentLevel.id] ?? FALLBACK_BASIC_AMMO;
    let attempts = 0;
    while (this.ammoClip.filter(Boolean).length < 4 && attempts < 12) {
      attempts++;
      const pick = fallbackWords[Math.floor(Math.random() * fallbackWords.length)];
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
      this.syncBgm();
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

  private syncBgm(): void {
    let targetTrack: BgmTrack = 'lobby';
    let targetMuffled = false;

    if (this.state === 'INIT' || this.state === 'BOSS_BLOWOUT') {
      targetTrack = 'silent';
    } else if (
      this.state === 'LOBBY' ||
      this.state === 'STAGE_SELECT' ||
      this.state === 'TALENTS' ||
      this.state === 'CODEX'
    ) {
      targetTrack = 'lobby';
    } else if (this.state === 'SETTLEMENT') {
      targetTrack = this.diagnosisReport?.victory ? 'settlement_win' : 'settlement_lose';
    } else {
      const isIntense =
        this.state === 'BOSS_PHASE_SHIFT' ||
        ((this.currentLevel.id === 6 || this.currentLevel.id === 12) && this.phaseIndex >= 1) ||
        (this.currentLevel.id === 5 && this.matchTimeLeft <= 35) ||
        this.playerHp <= this.playerMaxHp * 0.35 ||
        (this.bossShield <= 0 && this.bossHp <= this.bossMaxHp * 0.45);
      targetTrack = isIntense ? 'battle_intense' : 'battle_calm';
      targetMuffled = this.state === 'PAUSED' || this.state === 'SLACKER_EVENT';
    }

    if (targetTrack !== this.lastBgmTrack || targetMuffled !== this.lastBgmMuffled) {
      this.lastBgmTrack = targetTrack;
      this.lastBgmMuffled = targetMuffled;
      this.bridge.setBgm(targetTrack, targetMuffled);
    }
  }

  // Main Simulation Step (fixed/clamped dt <= 0.05)
  public update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.totalTime += dt;
    this.syncBgm();

    if (this.sharePreviewTimer > 0) {
      this.sharePreviewTimer = Math.max(0, this.sharePreviewTimer - dt);
    }
    if (this.unlockToastTimer > 0) {
      this.unlockToastTimer = Math.max(0, this.unlockToastTimer - dt);
    }
    if (this.editorFeedbackTimer > 0) {
      this.editorFeedbackTimer = Math.max(0, this.editorFeedbackTimer - dt);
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

    if (this.state === 'BOSS_BLOWOUT') {
      this.bossBlowoutTimer -= dt;
      if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - dt * 1.8);
      if (this.bossSquash > 0) this.bossSquash = Math.max(0, this.bossSquash - dt * 2.5);
      // Update any in-flight finishing projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        proj.progress += dt * 7.5;
        if (proj.progress >= 1) {
          this.projectiles.splice(i, 1);
        }
      }
      // Emit continuous crimson/gold blowout sparks & steam rings during peak explosion
      const progress = 1 - Math.max(0, this.bossBlowoutTimer / Math.max(0.1, this.bossBlowoutMax));
      if (progress < 0.72) {
        this.cameraShake = Math.max(this.cameraShake, 10 * (1 - progress));
        if (Math.random() < 0.55) {
          const bx = this.layout.bossZoneRect.x + 28 + Math.random() * (this.layout.bossZoneRect.w - 56);
          const by = this.layout.bossZoneRect.y + 16 + Math.random() * (this.layout.bossZoneRect.h - 24);
          const colors = ['#EF4444', '#FEF08A', '#EC4899', '#F97316'];
          this.emitParticles(bx, by, colors[Math.floor(Math.random() * colors.length)], 5, Math.random() < 0.35 ? 'ring' : 'spark');
        }
      }
      if (this.bossBlowoutTimer <= 0) {
        this.finishMatch(true);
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
    if (this.isEndlessMode) {
      this.endlessElapsedSec += dt;
      this.endlessScore += Math.round(dt * 12 * this.endlessSpeedMul);
      this.endlessSpeedMul = Math.min(2.5, 1.0 + (this.endlessElapsedSec / 45) * 0.4);

      // Check milestones for overtime callout & sound!
      const prevSec = this.endlessElapsedSec - dt;
      if (prevSec < 30 && this.endlessElapsedSec >= 30) {
        this.spawnCallout(
          this.layout.stage.x + this.layout.stage.w * 0.5,
          this.layout.arenaRect.y + 40,
          '🔥 加班节奏提升 · 下午三点摸鱼抓包！',
          '词块掉落加速 1.3x',
          '#FBBF24'
        );
        this.cameraShake = Math.max(this.cameraShake, 6);
        this.bridge.playSound('unlock');
      } else if (prevSec < 60 && this.endlessElapsedSec >= 60) {
        this.spawnCallout(
          this.layout.stage.x + this.layout.stage.w * 0.5,
          this.layout.arenaRect.y + 40,
          '🔥 加班节奏提升 · 23:50 突发连环需求！',
          '下落加速 1.6x · 机制升级',
          '#EC4899'
        );
        this.cameraShake = Math.max(this.cameraShake, 8);
        this.bridge.playSound('phase_shift');
      } else if (prevSec < 120 && this.endlessElapsedSec >= 120) {
        this.spawnCallout(
          this.layout.stage.x + this.layout.stage.w * 0.5,
          this.layout.arenaRect.y + 40,
          '🔥 加班节奏提升 · 凌晨两点通宵修仙！',
          '全员发疯 · 连击积分暴增',
          '#EF4444'
        );
        this.cameraShake = Math.max(this.cameraShake, 12);
        this.bridge.playSound('fire_ultimate');
      }

      this.endlessSlackerTimer -= dt;
      if (
        this.endlessSlackerTimer <= 0 &&
        this.state === 'PLAYING' &&
        !this.activeSlackerEvent &&
        this.pendingSlackerEvents.length === 0
      ) {
        this.endlessSlackerTimer = 26 + Math.random() * 8;
        this.triggerSlackerEventPopup();
      }
    } else if (this.currentLevel.id >= 4) {
      this.slackerEventTimer -= dt;
      if (this.slackerEventTimer <= 0 && this.state === 'PLAYING' && !this.activeSlackerEvent && this.pendingSlackerEvents.length === 0) {
        this.slackerEventTimer = 25;
        this.triggerSlackerEventPopup();
      }
    }

    // Dynamic tutorial banners for Stage 1 / 4 / 5 / 6
    if (this.currentLevel.id === 1 && this.state === 'PLAYING') {
      if (this.stage1Step === 1) {
        this.lastQuipBanner = '👇 第1步：将红色【顺便】拖入左下碎字机，回收标点【。】与【不改】！';
        this.lastQuipTimer = 999;
      } else if (this.stage1Step === 2) {
        this.lastQuipBanner = '👉 第2步：点击金色【大饼】篡改为【大屎】，震碎Boss画饼护盾！';
        this.lastQuipTimer = 999;
      } else if (this.stage1Step === 3) {
        const editorCount = this.editorSlots.filter((s) => s.tile !== null).length;
        if (editorCount < 3) {
          this.lastQuipBanner = '👇 第3步：按【主+谓+标】破盾 或【标+主+谓】反弹，排入3词！';
        } else {
          this.lastQuipBanner = '👉 点击右下角【发射言灵】！（可拖拽调换词序触发不同招式）';
        }
        this.lastQuipTimer = 999;
      }
    } else if (this.stageMechanicTutorial === 'stage4_mirror' && this.state === 'PLAYING') {
      this.lastQuipBanner = '🪞 第4关新机制：Boss把【对齐】说反了！点击镜像词翻正后再拖入碎字机！';
      this.lastQuipTimer = 999;
    } else if (this.stageMechanicTutorial === 'stage5_encrypted' && this.state === 'PLAYING') {
      this.lastQuipBanner = '🔒 第5关新机制：打出含「？」的句子（如【已读 乱回 ？】）震出乱码真身！';
      this.lastQuipTimer = 999;
    } else if (this.stageMechanicTutorial === 'stage6_glue' && this.state === 'PLAYING') {
      this.lastQuipBanner = '🩹 第6关新机制：按住胶水词【甩锅】0.25s 并滑动撕开胶带！';
      this.lastQuipTimer = 999;
    } else if (this.lastQuipTimer > 0) {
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

    if (this.isEndlessMode) {
      spawnInterval = Math.max(1.3, 3.2 - (this.endlessElapsedSec / 45) * 0.6);
    } else if (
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

    const isInTutorialFreeze =
      (this.currentLevel.id === 1 && this.stage1Step > 0) || this.stageMechanicTutorial !== 'none';

    if (isInTutorialFreeze) {
      this.spawnTimer = 999;
    } else {
      if (
        (this.currentLevel.id === 2 || (((this.currentLevel.id === 6 || this.currentLevel.id === 12) && this.phaseIndex === 0))) &&
        this.bossShield > 0 &&
        !this.enemyTiles.some((t) => t.isShieldSource)
      ) {
        this.stage2ShieldSourceWord = '';
        this.spawnTimer = Math.min(this.spawnTimer, 0.35);
      }
      this.spawnTimer -= dt * bossSpawnFactor;
      if (this.spawnTimer <= 0 && this.enemyTiles.length < 7) {
        this.spawnEnemyWord();
        this.spawnTimer = spawnInterval;
      }
    }

    // Volley (Level 5 & 6) — paused during opener mechanic tutorial
    if (!isInTutorialFreeze && this.currentLevel.volleyIntervalSec) {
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
    } else {
      this.volleyWarningTimer = 0;
    }

    // Update enemy tiles
    const arena = this.layout.arenaRect;
    for (let i = this.enemyTiles.length - 1; i >= 0; i--) {
      const tile = this.enemyTiles[i];
      if (tile.hitFlash > 0) tile.hitFlash = Math.max(0, tile.hitFlash - dt * 5);

      const isDragged = this.dragState?.kind === 'enemy' && this.dragState.tileId === tile.id;
      if (!isDragged) {
        if (isInTutorialFreeze) {
          if (this.stage1Step === 1 && tile.kind === 'high_risk') {
            if (tile.y >= arena.y + arena.h - tile.h - 18) {
              tile.y = arena.y + arena.h - tile.h - 18;
              tile.vy = 0;
            } else {
              tile.y += Math.min(tile.vy, 36) * dt;
            }
            tile.attackTimer = 999;
          } else if (
            (this.stage1Step === 2 && tile.kind === 'pie_shield') ||
            (this.stageMechanicTutorial === 'stage4_mirror' && tile.kind === 'mirror') ||
            (this.stageMechanicTutorial === 'stage5_encrypted' && tile.kind === 'encrypted') ||
            (this.stageMechanicTutorial === 'stage6_glue' && tile.kind === 'glue')
          ) {
            if (tile.y >= arena.y + arena.h * 0.42) {
              tile.y = arena.y + arena.h * 0.42;
              tile.vy = 0;
            } else {
              tile.y += Math.min(tile.vy, 36) * dt;
            }
            tile.attackTimer = 999;
          } else {
            tile.y += tile.vy * dt * bossFreezeFactor;
            tile.attackTimer -= dt * bossFreezeFactor;
          }
        } else {
          tile.y += tile.vy * dt * bossFreezeFactor;
          tile.attackTimer -= dt * bossFreezeFactor;
        }

        // Clamp within arena X
        tile.x = Math.max(
          arena.x + 8,
          Math.min(arena.x + arena.w - tile.w - 8, tile.x + tile.vx * dt)
        );
      }

      const hitBottom = tile.y + tile.h >= arena.y + arena.h - 4;
      if (tile.attackTimer <= 0 || hitBottom) {
        if (isInTutorialFreeze) {
          tile.y = arena.y + arena.h - tile.h - 18;
          tile.vy = 0;
          tile.attackTimer = 999;
        } else {
          this.applyEnemyHit(tile);
          this.enemyTiles.splice(i, 1);
        }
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
        description: '接下来 10 秒内爆发 2 倍狂暴伤害，且敌方词块掉落减速！',
        effectType: 'coffee_speed',
        color: '#FBBF24',
      },
      {
        id: 'earphones',
        title: '🎧 戴上 ANC 降噪耳机',
        subtitle: '物理隔绝 · 赛博防护',
        icon: '🎧',
        description: '免疫压迫伤害 10 秒，并直接空投【离职】与【！！！】强力弹药！',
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
      {
        id: 'toilet',
        title: '🚽 躲进厕所带薪拉屎',
        subtitle: '反锁结界 · 养生回血',
        icon: '🚽',
        description: '立即恢复 35 点忍耐度，并在工位构筑 6 秒免死抗压护盾！',
        effectType: 'toilet_haven',
        color: '#22C55E',
      },
      {
        id: 'pass_the_buck',
        title: '🦆 微信群疯狂装死',
        subtitle: '已读装瞎 · 危机转化',
        icon: '🦆',
        description: '把场上所有下落红词全部转化为金色【大饼】，直接化解压迫！',
        effectType: 'pass_the_buck',
        color: '#F97316',
      },
      {
        id: 'ai_copilot',
        title: '🤖 偷开 AI 大模型代写',
        subtitle: '赛博发疯 · 灵感爆发',
        icon: '🤖',
        description: '弹匣与编辑栏瞬间装填【已读】【乱回】【不改】【！！！】豪华组合！',
        effectType: 'ai_copilot',
        color: '#EC4899',
      },
      {
        id: 'salary_day',
        title: '💰 假装收到发薪短信',
        subtitle: '精神焕发 · 连击暴增',
        icon: '💰',
        description: '立即获得 40 精神碎片，无尽积分 +2000，且连击数直接加 3！',
        effectType: 'salary_day',
        color: '#EAB308',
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
      this.bossSlowTimer = Math.max(this.bossSlowTimer, 5.0);
      this.spawnCallout(cx, cy, '☕ 冰美式入魂！(10s 2x狂暴+敌方减速)', '双倍输出', '#FBBF24');
      this.emitParticles(cx, cy, '#FBBF24', 22, 'ring');
    } else if (event.effectType === 'noise_cancelling') {
      this.playerShieldTimer = Math.max(this.playerShieldTimer, 10.0);
      this.addAmmoToClip('离职', true);
      this.addAmmoToClip('！！！', true);
      this.spawnCallout(cx, cy, '🎧 降噪耳机开启！10s免死+空投离职', '强力反骨', '#22D3EE');
      this.emitParticles(cx, cy, '#22D3EE', 22, 'ring');
    } else if (event.effectType === 'delay_meeting') {
      this.bossConfuseTimer = Math.max(this.bossConfuseTimer, 4.0);
      for (const tile of this.enemyTiles) {
        tile.vy = -10; // bounce upward slightly
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#A855F7', 6, 'spark');
      }
      this.spawnCallout(cx, cy, '📅 虚假会议拖延！全场冻结 4s', '打断出招', '#A855F7');
      this.emitParticles(cx, cy, '#A855F7', 22, 'ring');
    } else if (event.effectType === 'toilet_haven') {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 35);
      this.playerHpTrail = this.playerHp;
      this.playerShieldTimer = Math.max(this.playerShieldTimer, 6.0);
      this.spawnCallout(cx, cy, '🚽 躲进厕所带薪回血！+35忍耐+6s护盾', '安全结界', '#22C55E');
      this.emitParticles(cx, cy, '#22C55E', 25, 'ring');
      this.bridge.playSound('shield_block');
    } else if (event.effectType === 'pass_the_buck') {
      for (const tile of this.enemyTiles) {
        tile.kind = 'pie_shield';
        tile.text = '大饼';
        tile.originalText = '大饼';
        tile.mutatedText = '大屎';
        tile.isShieldSource = true;
        tile.tapeRipped = true;
        tile.revealed = true;
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#F97316', 8, 'spark');
      }
      this.spawnCallout(cx, cy, '🦆 群内装死！全场压迫词化为金色大饼！', '危机转化', '#F97316');
      this.emitParticles(cx, cy, '#F97316', 25, 'ring');
      this.bridge.playSound('mutate');
    } else if (event.effectType === 'ai_copilot') {
      this.addAmmoToClip('已读', true);
      this.addAmmoToClip('乱回', true);
      this.addAmmoToClip('不改', true);
      this.addAmmoToClip('！！！', true);
      this.spawnCallout(cx, cy, '🤖 AI 代写就绪！豪华高能词空投装填！', '一键发疯', '#EC4899');
      this.emitParticles(cx, cy, '#EC4899', 25, 'ring');
      this.bridge.playSound('fire_ultimate');
    } else if (event.effectType === 'salary_day') {
      this.profile.shards += 40;
      this.saveProfile();
      if (this.isEndlessMode) {
        this.endlessScore += 2000;
      }
      this.comboCount += 3;
      this.maxCombo = Math.max(this.maxCombo, this.comboCount);
      this.spawnCallout(cx, cy, '💰 发薪短信！碎片+40 · 积分+2000 · 连击+3', '精神拉满', '#EAB308');
      this.emitParticles(cx, cy, '#EAB308', 25, 'spark');
      this.bridge.playSound('victory');
    }
  }
  private spawnEnemyWord(
    forcedLane?: number,
    forcedText?: string,
    forcedKind?: WordTileKind,
    forcedIsShieldSource?: boolean
  ): void {
    const arena = this.layout.arenaRect;
    const scale = this.layout.scale;
    const mechanics = this.currentLevel.mechanics || ['high_risk', 'pie_shield'];
    let kind: WordTileKind = forcedKind ?? mechanics[Math.floor(Math.random() * mechanics.length)] ?? 'high_risk';
    const deck = STAGE_AMMO_DECK[this.currentLevel.id] || STAGE_AMMO_DECK[1];
    let ammoText = forcedText ?? (deck[Math.floor(Math.random() * deck.length)] || '顺便');
    let isShieldSource = forcedIsShieldSource ?? false;

    const roll = Math.random();
    if (!forcedKind) {
      if (this.currentLevel.id === 2) {
        const hasShieldSourceOnBoard = this.enemyTiles.some((t) => t.isShieldSource);
        if (this.bossShield > 0 && !hasShieldSourceOnBoard) {
          kind = 'pie_shield';
          isShieldSource = true;
        } else if (this.bossShield <= 0) {
          kind = roll < 0.75 ? 'high_risk' : 'pie_shield';
        } else {
          kind = roll < 0.52 ? 'high_risk' : 'pie_shield';
        }
        if (!forcedText) {
          const goldWords = ['画大饼', '福报', '大饼', '赋能', '抓手'];
          const redWords = ['顺便', '五分钟', '加急', '马上'];
          ammoText =
            kind === 'pie_shield'
              ? goldWords[Math.floor(Math.random() * goldWords.length)]
              : redWords[Math.floor(Math.random() * redWords.length)];
        }
      } else if (this.currentLevel.id === 3) {
        kind = roll < 0.72 ? 'high_risk' : 'pie_shield';
        if (!forcedText) {
          if (kind === 'high_risk') {
            const needQ = this.stage3ToneLock === '？';
            const needE = this.stage3ToneLock === '！';
            const qWords = ['五分钟', '务必'];
            const eWords = ['马上', '全责'];
            const otherRed = ['顺便', '今晚'];
            if (needQ && Math.random() < 0.65) {
              ammoText = qWords[Math.floor(Math.random() * qWords.length)];
            } else if (needE && Math.random() < 0.65) {
              ammoText = eWords[Math.floor(Math.random() * eWords.length)];
            } else {
              const allRed = [...qWords, ...eWords, ...otherRed];
              ammoText = allRed[Math.floor(Math.random() * allRed.length)];
            }
          } else {
            const goldWords = ['大饼', '闭环'];
            ammoText = goldWords[Math.floor(Math.random() * goldWords.length)];
          }
        }
      } else if (this.currentLevel.id === 4) {
        kind = roll < 0.36 ? 'mirror' : roll < 0.78 ? 'high_risk' : 'pie_shield';
        if (!forcedText) {
          const mirrorWords = ['对齐', '闭环', '狼性'];
          const redWords = ['顺便', '五分钟', '马上'];
          const goldWords = ['大饼', '福报'];
          ammoText =
            kind === 'mirror'
              ? mirrorWords[Math.floor(Math.random() * mirrorWords.length)]
              : kind === 'high_risk'
                ? redWords[Math.floor(Math.random() * redWords.length)]
                : goldWords[Math.floor(Math.random() * goldWords.length)];
        }
      } else if (this.currentLevel.id === 5) {
        kind = roll < 0.42 ? 'encrypted' : roll < 0.78 ? 'high_risk' : 'pie_shield';
        if (!forcedText) {
          const encWords = ['通宵', '凌晨', 'OKR'];
          const redWords = ['务必', '马上', '全责', '五分钟'];
          const goldWords = ['画大饼', '周报'];
          ammoText =
            kind === 'encrypted'
              ? encWords[Math.floor(Math.random() * encWords.length)]
              : kind === 'high_risk'
                ? redWords[Math.floor(Math.random() * redWords.length)]
                : goldWords[Math.floor(Math.random() * goldWords.length)];
        }
      } else if (this.currentLevel.id === 6 || this.currentLevel.id === 12) {
        if (this.phaseIndex === 0) {
          const hasShieldSourceOnBoard = this.enemyTiles.some((t) => t.isShieldSource);
          if (this.bossShield > 0 && !hasShieldSourceOnBoard) {
            kind = 'pie_shield';
            isShieldSource = true;
          } else {
            kind = roll < 0.42 ? 'glue' : roll < 0.72 ? 'pie_shield' : 'high_risk';
          }
          if (!forcedText) {
            const glueWords = ['甩锅', '闭环'];
            const goldWords = ['大饼', '画大饼', '福报'];
            const redWords = ['顺便', '五分钟', '马上'];
            ammoText =
              kind === 'glue'
                ? glueWords[Math.floor(Math.random() * glueWords.length)]
                : kind === 'pie_shield'
                  ? goldWords[Math.floor(Math.random() * goldWords.length)]
                  : redWords[Math.floor(Math.random() * redWords.length)];
          }
        } else if (this.phaseIndex === 1) {
          if (roll < 0.36) kind = 'chained';
          else if (roll < 0.72) kind = 'encrypted';
          else kind = 'high_risk';
          if (!forcedText) {
            const chainWords = ['全责', 'OKR', '甩锅'];
            const encWords = ['通宵', '凌晨'];
            const redWords = ['务必', '马上', '@所有人'];
            ammoText =
              kind === 'chained'
                ? chainWords[Math.floor(Math.random() * chainWords.length)]
                : kind === 'encrypted'
                  ? encWords[Math.floor(Math.random() * encWords.length)]
                  : redWords[Math.floor(Math.random() * redWords.length)];
          }
        } else {
          const allKinds: WordTileKind[] = ['pie_shield', 'glue', 'encrypted', 'chained', 'mirror', 'high_risk'];
          kind = allKinds[Math.floor(Math.random() * allKinds.length)];
        }
      } else if (this.isEndlessMode) {
        const hasShieldSourceOnBoard = this.enemyTiles.some((t) => t.isShieldSource);
        if (this.bossShield > 0 && !hasShieldSourceOnBoard) {
          kind = 'pie_shield';
          isShieldSource = true;
        } else if (this.endlessElapsedSec < 35) {
          kind = roll < 0.6 ? 'high_risk' : 'pie_shield';
        } else if (this.endlessElapsedSec < 75) {
          if (roll < 0.35) kind = 'high_risk';
          else if (roll < 0.6) kind = 'pie_shield';
          else if (roll < 0.8) kind = 'mirror';
          else kind = 'chained';
        } else {
          const allKinds: WordTileKind[] = ['high_risk', 'pie_shield', 'glue', 'encrypted', 'chained', 'mirror'];
          kind = allKinds[Math.floor(Math.random() * allKinds.length)];
        }
        if (!forcedText) {
          if (kind === 'pie_shield') {
            const goldWords = ['大饼', '画大饼', '福报', '闭环', '赋能'];
            ammoText = goldWords[Math.floor(Math.random() * goldWords.length)];
          } else if (kind === 'glue') {
            const glueWords = ['甩锅', '闭环', '颗粒度'];
            ammoText = glueWords[Math.floor(Math.random() * glueWords.length)];
          } else if (kind === 'encrypted') {
            const encWords = ['通宵', '凌晨', 'OKR'];
            ammoText = encWords[Math.floor(Math.random() * encWords.length)];
          } else if (kind === 'chained') {
            const chainWords = ['全责', '甩锅', '周报'];
            ammoText = chainWords[Math.floor(Math.random() * chainWords.length)];
          } else if (kind === 'mirror') {
            const mirrorWords = ['对齐', '狼性', '复盘'];
            ammoText = mirrorWords[Math.floor(Math.random() * mirrorWords.length)];
          } else {
            const redWords = ['顺便', '五分钟', '加急', '马上', '务必', '@所有人', '催'];
            ammoText = redWords[Math.floor(Math.random() * redWords.length)];
          }
        }
      }
    }

    const poolItem = ENEMY_WORD_POOL.find((p) => p.text === ammoText) || {
      text: ammoText,
      kind: kind,
      damage: 15,
      shieldValue: 0,
      rewardAmmo: [ammoText],
      mutatedText: MUTATION_MAP[ammoText],
    };
    if (!forcedKind && (this.currentLevel.id === 6 || this.currentLevel.id === 12) && this.phaseIndex === 2 && poolItem.kind && !['mirror', 'glue', 'encrypted', 'chained'].includes(kind)) {
      kind = poolItem.kind;
    }
    if (!forcedKind && !this.isEndlessMode && this.currentLevel.id > 3 && !mechanics.includes(kind)) {
      kind = mechanics[Math.floor(Math.random() * mechanics.length)] ?? 'high_risk';
    }

    const template = {
      text: poolItem.text,
      damage: poolItem.damage,
      shieldValue: poolItem.shieldValue,
      rewardAmmo: poolItem.rewardAmmo,
      mutatedText: poolItem.mutatedText ?? MUTATION_MAP[poolItem.text],
    };

    const lane = forcedLane ?? Math.floor(Math.random() * 3);
    const laneWidth = (arena.w - 20) / 3;
    const tileW = Math.round(Math.min(laneWidth - 8, Math.max(84 * scale, template.text.length * 22 * scale + 32 * scale)));
    const tileH = Math.round(45 * scale);

    const spawnX = Math.round(arena.x + 10 + lane * laneWidth + (laneWidth - tileW) * 0.5);
    const spawnY = arena.y + 8 + Math.random() * 14;

    const mutatedText = template.mutatedText ?? MUTATION_MAP[template.text];
    const isEncrypted = kind === 'encrypted';
    const garbled = GARBLED_GLYPHS[Math.floor(Math.random() * GARBLED_GLYPHS.length)];

    const effectiveStage = this.isEndlessMode
      ? Math.min(12, 2 + Math.floor(this.endlessElapsedSec / 25))
      : Math.min(12, this.currentLevel.id);

    const calculatedVy = this.isEndlessMode
      ? (16 + Math.min(36, (this.endlessElapsedSec / 20) * 4)) * scale
      : (14 + effectiveStage * 2.2) * scale;

    const calculatedDamage = this.isEndlessMode
      ? template.damage + Math.min(20, Math.floor(this.endlessElapsedSec / 25) * 3)
      : template.damage + effectiveStage;

    const calculatedAttackTimer = this.isEndlessMode
      ? Math.max(5.0, 9.5 - (this.endlessElapsedSec / 45) * 1.5)
      : Math.max(6.5, 10.5 - effectiveStage * 0.55);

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
      vy: calculatedVy,
      rotation: (Math.random() - 0.5) * 0.08,
      damage: calculatedDamage,
      shieldValue: kind === 'pie_shield' ? Math.max(12, template.shieldValue) : template.shieldValue,
      hp: kind === 'chained' ? (this.hasTalent('reflect_shield_1') ? 1 : 2) : 1,
      maxHp: kind === 'chained' ? (this.hasTalent('reflect_shield_1') ? 1 : 2) : 1,
      glueProgress: 0,
      tapeRipped: kind !== 'glue',
      mutated: false,
      revealed: !isEncrypted,
      isShieldSource: kind === 'pie_shield' ? isShieldSource : false,
      rewardAmmo: template.rewardAmmo,
      hitFlash: 0,
      attackTimer: calculatedAttackTimer,
      maxAttackTimer: calculatedAttackTimer,
      lane,
    };

    if (tile.isShieldSource) {
      this.stage2ShieldSourceWord = tile.originalText;
    }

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
    if (tile.isShieldSource) {
      this.stage2ShieldSourceWord = '';
      if (this.currentLevel.id === 2 && this.bossShield > 0) {
        this.spawnTimer = Math.min(this.spawnTimer, 0.45);
      }
    }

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
    if (this.stageMechanicTutorial === 'stage6_glue') {
      this.stageMechanicTutorial = 'none';
      this.spawnTimer = 0.6;
      this.spawnEnemyWord(0, '赋能', 'pie_shield', false);
      this.spawnEnemyWord(2, '大饼', 'pie_shield', true);
      this.lastQuipBanner = '⚡ 撕断胶带！点击连线【⚡护盾源】金词击破一阶段金身！';
      this.lastQuipTimer = 5.0;
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '⚡ 撕断胶带！', '可拖入碎字机或改字！', '#84CC16');
    } else {
      this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '⚡ 撕断胶带！', undefined, '#FEF08A');
    }
  }

  private shredEnemyTile(tile: EnemyTile): boolean {
    const idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
    if (idx === -1) return false;

    if (this.currentLevel.id === 2 && tile.isShieldSource && this.bossShield > 0) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '⚡ 这是护盾源！直接点击篡改破盾！',
        '不用拖进碎字机，点它改字！',
        '#FEF08A'
      );
      return false;
    }

    if (tile.kind === 'mirror') {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '🪞 镜像词反了，先点击翻正！',
        '翻正后才能拖入碎字机',
        '#A855F7'
      );
      return false;
    }

    if (tile.kind === 'encrypted' && !tile.revealed) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '🔒 加密乱码无法直接撕碎',
        '用含【？】的句子或【黑话词】震出真身',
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

    if (this.currentLevel.id === 1 && this.stage1Step === 2) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y - 15,
        '👉 请直接点击金色【大饼】篡改！',
        '无需拖入碎字机',
        '#FEF08A'
      );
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
    const grantedList: string[] = [];
    for (const r of rewards) {
      if (this.addAmmoToClip(r)) {
        grantedList.push(r);
      }
    }

    if (this.currentLevel.id === 1 && this.stage1Step === 1) {
      this.stage1Step = 2;
      this.bossShield = 80;
      this.bossMaxShield = 80;
      this.bossShieldTrail = 80;
      this.spawnEnemyWord(1, '大饼', 'pie_shield');
      this.lastQuipBanner = '👉 第2步：点击金色【大饼】篡改为【大屎】，震碎Boss画饼护盾！';
      this.lastQuipTimer = 999;
      this.bridge.playSound('shield_block');
      this.spawnCallout(
        this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5,
        this.layout.bossZoneRect.y + 40,
        '🛡️ Boss画饼金身开启！',
        '普通攻击无效，点击大饼篡改破盾',
        '#FEF08A'
      );
      this.spawnCallout(
        sx,
        sy - 18,
        `🎉 碎字成功！夺得标点【。】与【不改】！`,
        '已装入弹匣，第二步解锁',
        '#84CC16'
      );
      return true;
    }

    if (this.currentLevel.id === 2 && this.shredCount === 1) {
      this.setEditorFeedback(
        `✂️ 撕字缴获【${grantedList.join(' ')}】！再改【⚡护盾源】破盾并拼词序！`,
        '#16A34A',
        3.8
      );
    }

    this.spawnCallout(
      sx,
      sy - 18,
      `碎字缴获：${grantedList.join(' ')}`,
      grantedList.length > 0 ? '已装入弹匣' : '弹匣已满',
      '#84CC16'
    );
    return true;
  }

  private tapEnemyTile(tile: EnemyTile): void {
    if (this.currentLevel.id === 1 && this.stage1Step === 1) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y - 15,
        '👇 请按住【顺便】拖入左下碎字机！',
        '直接点击无法撕碎，必须拖拽入篓',
        '#EF4444'
      );
      return;
    }

    if (tile.kind === 'encrypted' && !tile.revealed) {
      this.bridge.playSound('tap');
      this.spawnCallout(
        tile.x + tile.w * 0.5,
        tile.y,
        '🔒 加密乱码！',
        '打出含【？】的句子或【黑话词】破解',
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
      tile.kind = tile.mutatedText ? 'pie_shield' : 'normal';
      tile.hitFlash = 1;
      this.bridge.playSound('mutate');
      if (this.stageMechanicTutorial === 'stage4_mirror') {
        this.stageMechanicTutorial = 'none';
        this.spawnTimer = 0.6;
        this.spawnEnemyWord(0, '顺便', 'high_risk', false);
        this.lastQuipBanner = '🎉 镜像翻正成功！请用【主+谓+标】正装句击穿 Boss 弱点！';
        this.lastQuipTimer = 5.0;
        this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '🪞 镜像翻正！', '教学完成，正式开战！', '#22D3EE');
      } else {
        this.spawnCallout(tile.x + tile.w * 0.5, tile.y, '🪞 镜像翻正！', '可撕碎或点击篡改', '#22D3EE');
      }
      return;
    }

    // Semantic Mutation (大饼 -> 大屎 / 祸报 etc.)
    if ((tile.kind === 'pie_shield' || tile.mutatedText) && !tile.mutated) {
      tile.mutated = true;
      const newText = tile.mutatedText ?? '大屎';
      const oldText = tile.text;
      tile.text = newText;
      tile.hitFlash = 1;
      this.mutateCount += 1;
      this.profile.totalMutated += 1;

      // Stage 2: Shield-Source Selection mechanic (Mutating gold words breaks shield & yields ammo ONLY — never kills Boss!)
      if (this.currentLevel.id === 2) {
        if (this.bossShield <= 0) {
          this.addAmmoToClip(newText, true);
          const postIdx = this.enemyTiles.findIndex((t) => t.id === tile.id);
          if (postIdx !== -1) this.enemyTiles.splice(postIdx, 1);

          this.bridge.playSound('mutate');
          this.bridge.vibrate('light');
          this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 14, 'spark');
          this.setEditorFeedback(
            `✨ ${oldText}→${newText} 入弹匣 · 护盾已破，快拖入拼词序发射！`,
            '#EC4899',
            3.5
          );
          return;
        }

        if (!tile.isShieldSource) {
          this.addAmmoToClip(newText, true);
          const decoyIdx = this.enemyTiles.findIndex((t) => t.id === tile.id);
          if (decoyIdx !== -1) this.enemyTiles.splice(decoyIdx, 1);

          this.bridge.playSound('shield_block');
          this.bridge.vibrate('light');
          this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 12, 'spark');
          this.lastQuipBanner = '💬 改这个没用！找带金线的【⚡护盾源】金词！';
          this.lastQuipTimer = 4.2;
          this.setEditorFeedback(`✨ ${oldText}→${newText} 已进弹匣 · 护盾未破`, '#EA580C', 3.4);
          return;
        }

        // Correct shield source mutated: break shield ONLY (no Boss HP drain — player must finish Boss with word-order sentences!)
        const shieldBreak = Math.min(this.bossShield, 30);
        this.bossShield -= shieldBreak;
        this.bossShieldHitTimer = 0.65;
        this.bossHitFlash = 0.7;
        this.bossSquash = 0.8;
        this.stage2ShieldSourceWord = '';
        this.cameraShake = Math.max(this.cameraShake, 11);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_SHATTER,
          color: '#FEF08A',
          label: '',
          durationSec: 1.0,
          intensity: 1.3,
          origin: 'boss',
        });

        this.spawnCallout(
          this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.58,
          this.layout.bossZoneRect.y + 38,
          `护盾-${shieldBreak}`,
          '护盾源篡改',
          '#FEF08A',
          { critTier: 'crit', fontScale: 1.12 }
        );

        this.backlashFlashTimer = 0.4;
        this.backlashFlashColor = '#EC4899';
        this.backlashLabel = '';
        this.bridge.playSound('mutate');
        this.bridge.vibrate('medium');
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 18, 'spark');
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 6, 'ring');
        this.addAmmoToClip(newText, true);

        const hitIdx = this.enemyTiles.findIndex((t) => t.id === tile.id);
        if (hitIdx !== -1) this.enemyTiles.splice(hitIdx, 1);

        if (this.bossShield > 0 && this.enemyTiles.length < 5) {
          this.spawnEnemyWord(0, '赋能', 'pie_shield', false);
          this.spawnEnemyWord(2, '画大饼', 'pie_shield', true);
          this.lastQuipBanner =
            this.shredCount === 0
              ? '⚡ 护盾裂开一半！顺手拖红词拿标点，再改连线【⚡护盾源】！'
              : '⚡ 护盾裂开一半！再改下一个连线【⚡护盾源】！';
          this.lastQuipTimer = 5.0;
          this.setEditorFeedback(`⚡ 选对护盾源：${oldText}→${newText} (护盾-${shieldBreak})`, '#EC4899', 3.6);
        } else if (this.bossShield <= 0) {
          if (this.shredCount === 0 && !this.enemyTiles.some((t) => t.kind === 'high_risk')) {
            this.spawnEnemyWord(1, '五分钟', 'high_risk', false);
          }
          this.lastQuipBanner = '💥 护盾已破！下一步【拼词序】：排【主+谓+标】或【标+主+谓】击败老板！';
          this.lastQuipTimer = 6.5;
          this.setEditorFeedback('🧩 护盾击穿！按【主+谓+标】或【标+主+谓】拼词序猛击！', '#EC4899', 4.6);
        }
        return;
      }

      // Stage 3: Tone-Lock shield cannot be bypassed by gold mutation alone
      if (this.currentLevel.id === 3 && this.bossShield > 0 && this.stage3ToneLock) {
        this.addAmmoToClip(newText, true);
        const s3Idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
        if (s3Idx !== -1) this.enemyTiles.splice(s3Idx, 1);

        this.bridge.playSound('mutate');
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 14, 'spark');
        this.setEditorFeedback(
          `✨ ${oldText}→${newText} 入弹匣 · 破盾需含「${this.stage3ToneLock}」`,
          '#EA580C',
          3.4
        );
        return;
      }

      // Stage 4: Word-Order Lock shield cannot be bypassed by gold mutation alone
      if (this.currentLevel.id === 4 && this.bossShield > 0 && this.stage4OrderLock) {
        this.addAmmoToClip(newText, true);
        const s4Idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
        if (s4Idx !== -1) this.enemyTiles.splice(s4Idx, 1);

        this.bridge.playSound('mutate');
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 14, 'spark');
        const lockText = this.stage4OrderLock === 'canonical' ? '主+谓+标' : '标+主+谓';
        this.setEditorFeedback(
          `✨ ${oldText}→${newText} 入弹匣 · 破盾需组【${lockText}】`,
          '#EA580C',
          3.4
        );
        return;
      }

      // Stage 6 Phase 1: Shield-Source breaks heavy shield; decoys still grant ammo & chip shield
      if ((this.currentLevel.id === 6 || this.currentLevel.id === 12) && this.phaseIndex === 0 && this.bossShield > 0 && !tile.isShieldSource) {
        this.addAmmoToClip(newText, true);
        const decoy6Idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
        if (decoy6Idx !== -1) this.enemyTiles.splice(decoy6Idx, 1);

        this.bossShield = Math.max(1, this.bossShield - 15);
        this.bossShieldHitTimer = 0.45;
        this.bridge.playSound('mutate');
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 12, 'spark');
        this.setEditorFeedback(`✨ ${oldText}→${newText} 进弹匣 · 护盾-15（找连线护盾源）`, '#EA580C', 3.4);
        return;
      }

      // Standard Stages (1, 5, 6): Shatter Boss Shield heavily/immediately!
      if (this.bossShield > 0) {
        const isStage6P1Source = (this.currentLevel.id === 6 || this.currentLevel.id === 12) && this.phaseIndex === 0 && tile.isShieldSource;
        const brokenShield = isStage6P1Source ? Math.min(this.bossShield, 50) : this.bossShield;
        this.bossShield = Math.max(0, this.bossShield - brokenShield);
        if (isStage6P1Source) this.stage2ShieldSourceWord = '';
        this.bossShieldHitTimer = 0.65;
        this.cameraShake = Math.max(this.cameraShake, 11);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_SHATTER,
          color: '#FEF08A',
          label: '',
          durationSec: 1.0,
          intensity: 1.3,
          origin: 'boss',
        });
      }

      const baseReflect = this.currentLevel.id === 3 || this.currentLevel.id === 4 ? 10 : 24 + tile.shieldValue;
      const reflectDmg = Math.round(baseReflect * this.getMutateDamageMultiplier());
      this.damageBoss(reflectDmg, true, false, true);
      this.backlashFlashTimer = 0.4;
      this.backlashFlashColor = '#EC4899';
      this.backlashLabel = '';
      this.setEditorFeedback(`✨ 语义篡改：${oldText} → ${newText} (破盾反噬)`, '#EC4899', 3.4);
      this.bridge.playSound('mutate');
      this.bridge.vibrate('medium');

      this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 18, 'spark');
      this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#FEF08A', 6, 'ring');
      this.spawnCallout(
        this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.58,
        this.layout.bossZoneRect.y + 38,
        `-${reflectDmg}`,
        '语义篡改',
        '#EC4899',
        {
          critTier: 'crit',
          vy: -80,
          gravity: 120,
          rotation: (Math.random() - 0.5) * 0.1,
          fontScale: 1.18,
        }
      );

      // Add mutated word directly to ammo clip
      this.addAmmoToClip(newText, true);

      // Remove mutated word from arena
      const idx = this.enemyTiles.findIndex((t) => t.id === tile.id);
      if (idx !== -1) this.enemyTiles.splice(idx, 1);

      if (this.currentLevel.id === 1 && this.stage1Step === 2) {
        this.stage1Step = 3;
        this.bossHp = Math.min(this.bossHp, 40);
        this.lastQuipBanner = '👉 第3步：拼3词发射！【主+谓+标】破盾 /【标+主+谓】反弹压迫词！';
        this.lastQuipTimer = 999;
        this.setEditorFeedback('🔓 发疯编辑栏已解锁！拼出三词点击发射反击！', '#16A34A', 5.0);
      }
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

  /**
   * 纯词序动态语义解析引擎：
   * 完全不依赖固定词汇组合，而是基于词性序列（主/谓/助/标）、动词叠用、标点情感与语调流派动态推导招式效果：
   *  - 重复谓语 + 叹号（发疯叠词）：高额范围清屏
   *  - 标点 + 主 + 谓（反诘倒装）：反弹当前下落压迫词
   *  - 主 + 谓 + 标点（正装句）：正常破盾直伤
   *  - 谓 + 主 + 标点（摆烂养生）：回复忍耐度 + 迟缓
   *  - 主 + 谓 + 助词（助词摸鱼）：免死护盾 + 忍耐回复
   *  - 重复谓语（无叹号）：洗脑困惑 + 破隐
   */
  public parseSemanticOrder(
    tiles: AmmoTile[],
    options: {
      punctBonusAdd: number;
      overDriveMultiplier: number;
      extraHeal: number;
      shieldMultiplier: number;
      activeCombo?: number;
    }
  ): FormulaMatchResult {
    const tokens = tiles.map((t) => t.text);
    const rawBase = tiles.reduce((sum, t) => sum + t.baseDamage, 0);
    const rawPunct = tiles.reduce(
      (sum, t) => sum + (t.punctBonus > 0 ? t.punctBonus + options.punctBonusAdd : 0),
      0
    );

    const roles: GrammarRole[] = [];
    const toneCounts: Record<SemanticTone, number> = {
      slacker: 0,
      pierce: 0,
      jargon: 0,
      madness: 0,
    };
    const verbFreq: Record<string, number> = {};
    const uniqueWords = new Set<string>();

    let subjectCount = 0;
    let verbCount = 0;
    let particleCount = 0;
    let punctCount = 0;
    let firstSubjectIdx = -1;
    let firstVerbIdx = -1;
    let lastPunctIdx = -1;
    let lastParticleIdx = -1;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const spec = getAmmoSpec(tile.text);
      const gRole = tile.grammarRole ?? spec.grammarRole;
      const tone = tile.semanticTone ?? spec.semanticTone;
      roles.push(gRole);
      toneCounts[tone] = (toneCounts[tone] ?? 0) + 1;

      if (gRole === 'subject') {
        subjectCount++;
        if (firstSubjectIdx === -1) firstSubjectIdx = i;
        uniqueWords.add(tile.text);
      } else if (gRole === 'verb') {
        verbCount++;
        if (firstVerbIdx === -1) firstVerbIdx = i;
        verbFreq[tile.text] = (verbFreq[tile.text] ?? 0) + 1;
        uniqueWords.add(tile.text);
      } else if (gRole === 'particle') {
        particleCount++;
        lastParticleIdx = i;
        uniqueWords.add(tile.text);
      } else if (gRole === 'punct') {
        punctCount++;
        lastPunctIdx = i;
      }
    }

    const maxSameVerbRepeat = Math.max(0, ...Object.values(verbFreq));
    const hasConsecutiveVerbs = roles.some((r, idx) => r === 'verb' && roles[idx + 1] === 'verb');
    const isRepeatedPredicate = maxSameVerbRepeat >= 2 || (verbCount >= 2 && hasConsecutiveVerbs);

    const hasPeriod = tokens.includes('。');
    const hasQuestion = tokens.includes('？');
    const hasSingleExclaim = tokens.includes('！');
    const hasHeavyExclaim = tokens.includes('！！！');
    const hasExclamation = hasSingleExclaim || hasHeavyExclaim;

    let wordOrderType: WordOrderType = 'clutter';
    let matchedCodexId: string | null = null;
    let baseMultiplier = 0.95;
    let extraPunctDmg = 0;
    let pierceShield = false;
    let trueDamage = false;
    let clearScreen = false;
    let bounceFallingWords = false;
    let confuseSec = 0;
    let slowSec = 0;
    let shieldSec = 0;
    let reflectShieldSec = 0;
    let healAmount = 0;
    let reflectDamage = 0;
    let revealEncrypted = false;
    let visualFx: SemanticVisualFx = 'none';

    const syntaxTags: SyntaxBadge[] = [];
    const matchedFormulas: FormulaDefinition[] = [];
    const pushArchetype = (id: string) => {
      const def = ALL_CODEX_FORMULAS.find((f) => f.id === id);
      if (def && !matchedFormulas.some((m) => m.id === id)) {
        matchedFormulas.push(def);
      }
    };

    // 1. Word Order Move Classification (词序决定招式)
    if (isRepeatedPredicate && hasExclamation) {
      // 重复谓语 + 叹号（发疯叠词）：高额范围清屏
      wordOrderType = 'madness_repeat';
      matchedCodexId = 'syntax_madness_repeat';
      baseMultiplier = 2.35 + (maxSameVerbRepeat >= 2 ? 0.35 : 0) + (hasHeavyExclaim ? 0.45 : 0);
      clearScreen = true;
      trueDamage = true;
      pierceShield = true;
      if (toneCounts.jargon >= 1 || toneCounts.madness >= 1) {
        revealEncrypted = true;
      }
      visualFx = 'madness_overdrive';
      syntaxTags.push({
        id: 'order_madness_repeat',
        label: '🤯 发疯叠词·范围清屏',
        detail: `×${baseMultiplier.toFixed(2)}真伤清屏`,
        color: '#EC4899',
      });
    } else if (
      roles[0] === 'punct' &&
      firstSubjectIdx > 0 &&
      firstVerbIdx > firstSubjectIdx
    ) {
      // 标点 + 主 + 谓（反诘倒装）：反弹当前下落压迫词
      wordOrderType = 'inverted';
      matchedCodexId = 'syntax_inverted';
      baseMultiplier = 1.65 + (hasQuestion || hasExclamation ? 0.2 : 0);
      bounceFallingWords = true;
      pierceShield = true;
      reflectShieldSec = 6.0;
      reflectDamage = Math.round(rawBase * 1.15);
      if (tokens[0] === '？') {
        confuseSec = 2.5;
        revealEncrypted = true;
      }
      visualFx = 'reflect_shield';
      syntaxTags.push({
        id: 'order_inverted',
        label: '↩️ 反诘倒装·反弹压迫词',
        detail: '反弹下落词+展开反弹盾',
        color: '#22D3EE',
      });
    } else if (
      roles[0] !== 'punct' &&
      firstSubjectIdx !== -1 &&
      firstVerbIdx > firstSubjectIdx &&
      lastPunctIdx > firstVerbIdx
    ) {
      // 主 + 谓 + 标点（正装句）：正常破盾直伤
      wordOrderType = 'canonical';
      matchedCodexId = 'syntax_canonical';
      baseMultiplier =
        1.75 +
        (hasPeriod ? 0.25 : 0) +
        (hasHeavyExclaim ? 0.4 : hasSingleExclaim ? 0.2 : 0);
      pierceShield = true;
      if (hasQuestion) {
        confuseSec = 2.2;
        revealEncrypted = true;
      }
      visualFx = 'armor_shatter';
      syntaxTags.push({
        id: 'order_canonical',
        label: '🎯 正装句·破盾直伤',
        detail: `×${baseMultiplier.toFixed(2)}无视护盾壁垒`,
        color: '#F59E0B',
      });
    } else if (
      roles[0] !== 'punct' &&
      firstVerbIdx !== -1 &&
      firstSubjectIdx > firstVerbIdx &&
      punctCount >= 1
    ) {
      // 谓 + 主 + 标点（摆烂倒装）：回复忍耐度 + 迟缓控场
      wordOrderType = 'slacker_heal';
      matchedCodexId = 'syntax_slacker_heal';
      baseMultiplier = 1.4;
      healAmount += 20 + options.extraHeal;
      slowSec = Math.max(slowSec, 4.0);
      if (hasQuestion) revealEncrypted = true;
      visualFx = 'time_slow';
      syntaxTags.push({
        id: 'order_slacker_heal',
        label: '💚 倒装养生·回血缓速',
        detail: `+${20 + options.extraHeal}忍耐+缓速4s`,
        color: '#84CC16',
      });
    } else if (
      firstSubjectIdx !== -1 &&
      firstVerbIdx > firstSubjectIdx &&
      lastParticleIdx > firstVerbIdx
    ) {
      // 主 + 谓 + 助词（助词结界）：免死护盾 + 忍耐回复
      wordOrderType = 'particle_shield';
      matchedCodexId = 'syntax_particle_shield';
      baseMultiplier = 1.35;
      shieldSec = Math.max(shieldSec, 6.0);
      healAmount += 16 + options.extraHeal;
      slowSec = Math.max(slowSec, 2.5);
      visualFx = 'reflect_shield';
      syntaxTags.push({
        id: 'order_particle_shield',
        label: '🚽 助词结界·护盾回血',
        detail: `免死6s + ${16 + options.extraHeal}忍耐`,
        color: '#84CC16',
      });
    } else if (isRepeatedPredicate) {
      // 重复谓语（无叹号）：复读洗脑困惑
      wordOrderType = 'repeat_confuse';
      matchedCodexId = 'syntax_repeat_confuse';
      baseMultiplier = 1.6 + (maxSameVerbRepeat >= 2 ? 0.2 : 0);
      confuseSec = Math.max(confuseSec, 3.0);
      revealEncrypted = true;
      pierceShield = true;
      visualFx = 'glitch_screen';
      syntaxTags.push({
        id: 'order_repeat_confuse',
        label: '🌀 复读洗脑·困惑破隐',
        detail: '困惑3s+破隐（加！清屏）',
        color: '#A855F7',
      });
    } else if (
      (subjectCount >= 1 && verbCount >= 1) ||
      (punctCount >= 1 && subjectCount + verbCount >= 2)
    ) {
      // 半成句（有组合意图但缺标点闭合或非典型序列）
      wordOrderType = 'partial';
      baseMultiplier = 1.18;
      if (hasQuestion) revealEncrypted = true;
      visualFx = 'backlash_burst';
      syntaxTags.push({
        id: 'order_partial',
        label: '✍️ 半成句·调序/补标点爆发',
        detail: '试试 主+谓+标 或 标+主+谓',
        color: '#38BDF8',
      });
    }

    if (matchedCodexId) {
      pushArchetype(matchedCodexId);
    }

    // 2. Dynamic Semantic Tone & Punctuation Modifiers
    let resonanceMultiplier = 0;

    if (toneCounts.slacker >= 2) {
      const bonusHeal = (toneCounts.slacker >= 3 ? 16 : 10) + Math.floor(options.extraHeal * 0.4);
      healAmount += bonusHeal;
      slowSec = Math.max(slowSec, 1.8);
      pushArchetype('res_slacker_tone');
      syntaxTags.push({
        id: 'tone_slacker',
        label: '🐟 摸鱼回血',
        detail: `+${bonusHeal}忍耐`,
        color: '#4ADE80',
      });
    }
    if (toneCounts.pierce >= 2) {
      pierceShield = true;
      resonanceMultiplier += 0.22;
      pushArchetype('res_pierce_tone');
      syntaxTags.push({
        id: 'tone_pierce',
        label: '🔨 硬刚破甲',
        detail: '破盾+22%',
        color: '#F59E0B',
      });
    }
    if (toneCounts.jargon >= 2) {
      revealEncrypted = true;
      resonanceMultiplier += 0.18;
      pushArchetype('res_jargon_tone');
      syntaxTags.push({
        id: 'tone_jargon',
        label: '🌀 黑话破隐',
        detail: '震出乱码+18%',
        color: '#A855F7',
      });
    }
    if (toneCounts.madness >= 2) {
      resonanceMultiplier += 0.32;
      pushArchetype('res_madness_tone');
      syntaxTags.push({
        id: 'tone_madness',
        label: '🤯 疯感暴走',
        detail: '+32%狂暴',
        color: '#EC4899',
      });
    }

    if (hasQuestion && hasExclamation) {
      pierceShield = true;
      revealEncrypted = true;
      confuseSec = Math.max(confuseSec, 2.0);
      resonanceMultiplier += 0.25;
      pushArchetype('res_qa_punct');
      syntaxTags.push({
        id: 'punct_qa',
        label: '❓❗ 阴阳反问',
        detail: '困惑+破盾+25%',
        color: '#22D3EE',
      });
    } else if (punctCount >= 2) {
      resonanceMultiplier += 0.18;
      extraPunctDmg += 10 * (punctCount - 1);
      syntaxTags.push({
        id: 'punct_roar',
        label: `📢 ${punctCount}重标点`,
        detail: '+18%音量爆',
        color: '#FB7185',
      });
    }

    if (uniqueWords.size >= 4 && wordOrderType !== 'clutter') {
      const longBonus = Math.min(0.45, (uniqueWords.size - 3) * 0.15);
      resonanceMultiplier += longBonus;
      pushArchetype('res_long_rant');
      syntaxTags.push({
        id: 'long_chain',
        label: `📜 ${uniqueWords.size}词长句`,
        detail: `+${Math.round(longBonus * 100)}%气势`,
        color: '#38BDF8',
      });
    }

    // Extra question-mark reveal for Stage 5 encrypted words
    if (hasQuestion && wordOrderType !== 'clutter') {
      revealEncrypted = true;
    }

    // 3. Combo momentum & final damage calculation
    const activeCombo = Math.max(0, options.activeCombo ?? 0);
    const isEffectiveSyntax = wordOrderType !== 'clutter' || syntaxTags.length > 0;
    const chainBonusRate = isEffectiveSyntax ? Math.min(0.48, activeCombo * 0.08) : 0;
    if (isEffectiveSyntax && activeCombo >= 2) {
      syntaxTags.push({
        id: 'combo_chain',
        label: `⚡ ${activeCombo}连怼`,
        detail: `+${Math.round(chainBonusRate * 100)}%`,
        color: '#FEF08A',
      });
    }

    const baseSum = Math.max(10, rawBase + rawPunct + extraPunctDmg);
    const comboMultiplier = Number(
      ((baseMultiplier + resonanceMultiplier) * (1 + chainBonusRate)).toFixed(2)
    );
    const rawTotal = Math.round(baseSum * comboMultiplier * options.overDriveMultiplier);
    const totalDamage = pierceShield
      ? Math.round(rawTotal * options.shieldMultiplier)
      : rawTotal;

    const leadDef = matchedFormulas[0] ?? FALLBACK_DEFINITION;
    const isFreeSyntax = wordOrderType === 'partial' || (matchedFormulas.length === 0 && syntaxTags.length > 0);
    const orderPrefixMap: Record<WordOrderType, string> = {
      madness_repeat: '【发疯叠词】',
      inverted: '【反诘倒装】',
      canonical: '【正装破盾】',
      slacker_heal: '【摆烂养生】',
      particle_shield: '【助词护体】',
      repeat_confuse: '【复读洗脑】',
      partial: '【自由半句】',
      clutter: '',
    };
    const prefix = orderPrefixMap[wordOrderType];
    const sentenceTitle =
      matchedFormulas.length > 0
        ? `${prefix}${leadDef.name}`
        : isFreeSyntax
          ? `${prefix}${tokens.join('')}`
          : FALLBACK_DEFINITION.name;

    return {
      definition: leadDef,
      matchedFormulas,
      matchedRulesCount: matchedFormulas.length,
      matchedWords: tokens,
      syntaxTags,
      wordOrderType,
      comboMultiplier,
      sentenceTitle,
      isFreeSyntax,
      chainBonusRate,
      totalDamage,
      punctBonus: rawPunct + extraPunctDmg,
      pierceShield,
      trueDamage,
      clearScreen,
      bounceFallingWords,
      confuseSec,
      slowSec,
      shieldSec,
      reflectShieldSec,
      healAmount,
      reflectDamage,
      revealEncrypted,
      visualFx,
    };
  }

  public recomputePreview(emitComboFeedback = true): void {
    const equipped = this.parseEditorTiles();
    if (equipped.length === 0) {
      this.previewMatch = null;
      this.lastPreviewFormulaKey = '';
      return;
    }

    const previewResult = this.parseSemanticOrder(equipped, {
      punctBonusAdd: this.getPunctBonusAdd(),
      overDriveMultiplier: this.overdriveTimer > 0 ? 1.45 : 1.0,
      extraHeal: this.getExtraHeal(),
      shieldMultiplier: this.getShieldDamageMultiplier(),
      activeCombo: this.comboCount,
    });

    this.previewMatch = previewResult;

    const newKey = `${previewResult.wordOrderType}|${previewResult.syntaxTags.map((t) => t.id).join(',')}`;

    if (
      emitComboFeedback &&
      previewResult.wordOrderType !== 'clutter' &&
      newKey !== this.lastPreviewFormulaKey
    ) {
      this.bridge.playSound(previewResult.matchedRulesCount > 0 ? 'unlock' : 'slot');
      this.spawnCallout(
        this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
        this.layout.editorRect.y - 16,
        `⚡ ${previewResult.sentenceTitle} ×${previewResult.comboMultiplier}`,
        previewResult.syntaxTags.map((t) => t.label).slice(0, 2).join(' · '),
        previewResult.definition.color
      );
    }
    this.lastPreviewFormulaKey = newKey;
  }

  public moveClipToEditor(clipIndex: number, targetSlotIndex?: number): boolean {
    const tile = this.ammoClip[clipIndex];
    if (!tile) return false;

    if (this.currentLevel.id === 1 && this.stage1Step < 3) {
      this.bridge.playSound('tap');
      if (this.stage1Step === 1) {
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 12,
          '👇 教学第1步：先将【顺便】拖入碎字机！',
          '回收标点后才能解锁编辑',
          '#EF4444'
        );
      } else if (this.stage1Step === 2) {
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 12,
          '👇 教学第2步：先点击金色【大饼】篡改破盾！',
          undefined,
          '#FEF08A'
        );
      }
      return false;
    }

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

    if (this.currentLevel.id === 1) {
      if (this.stage1Step === 1) {
        this.bridge.playSound('tap');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 12,
          '👇 教学第1步：必须先将红色【顺便】拖入碎字机！',
          '回收标点后才能解锁发射',
          '#EF4444'
        );
        return;
      }
      if (this.stage1Step === 2) {
        this.bridge.playSound('tap');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 12,
          '⚠️ Boss有【画饼护盾】免疫伤害！',
          '先点击金色【大饼】篡改破盾！',
          '#FEF08A'
        );
        return;
      }
      if (this.stage1Step === 3 && equipped.length < 3) {
        this.bridge.playSound('tap');
        this.spawnCallout(
          this.layout.editorRect.x + this.layout.editorRect.w * 0.5,
          this.layout.editorRect.y - 12,
          '请至少拼入3个词！',
          '试试【。 收到 不改】倒装或正装',
          '#FEF08A'
        );
        return;
      }
    }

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
    this.lastPreviewFormulaKey = '';
  }

  private processPendingCombatSettlement(): void {
    while (this.pendingSendQueue.length > 0) {
      const equipped = this.pendingSendQueue.shift();
      if (!equipped || equipped.length === 0) continue;

      const result = this.processSpellcast(equipped);

      if (
        this.currentLevel.id >= 4 &&
        result.definition.category !== 'fallback' &&
        this.hasTalent('crit_bomb_2') &&
        Math.random() < 0.45
      ) {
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
   * 1. 读取编辑栏字块序列
   * 2. 调用纯词序语义解析器（parseSemanticOrder）动态判定招式、伤害、回血与特技
   * 3. 执行反弹下落词、范围清屏与Boss扣血结算
   */
  public processSpellcast(blocks?: Block[]): FormulaMatchResult {
    const readFromEditor = blocks === undefined;
    const rawBlocks = readFromEditor ? this.parseEditorTiles() : blocks;
    const validBlocks = rawBlocks.filter((b): b is Block => Boolean(b && b.text));

    if (readFromEditor && validBlocks.length > 0) {
      for (const s of this.editorSlots) s.tile = null;
      this.previewMatch = null;
      this.lastPreviewFormulaKey = '';
    }

    if (validBlocks.length === 0) {
      return {
        definition: FALLBACK_DEFINITION,
        matchedFormulas: [],
        matchedRulesCount: 0,
        matchedWords: [],
        syntaxTags: [],
        wordOrderType: 'clutter',
        comboMultiplier: 1.0,
        sentenceTitle: FALLBACK_DEFINITION.name,
        isFreeSyntax: false,
        chainBonusRate: 0,
        totalDamage: 0,
        punctBonus: 0,
        pierceShield: false,
        trueDamage: false,
        clearScreen: false,
        bounceFallingWords: false,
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
    const result = this.parseSemanticOrder(validBlocks, {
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

    const stage3ToneMatched =
      this.currentLevel.id === 3 &&
      this.bossShield > 0 &&
      this.stage3ToneLock !== null &&
      tokens.includes(this.stage3ToneLock) &&
      validBlocks.some((b) => b.role === 'word');

    const stage4OrderMatched =
      this.currentLevel.id === 4 &&
      this.bossShield > 0 &&
      this.stage4OrderLock !== null &&
      (result.wordOrderType === this.stage4OrderLock || result.wordOrderType === 'madness_repeat');

    const hasUnrevealedEncrypted = this.enemyTiles.some((t) => t.kind === 'encrypted' && !t.revealed);
    const stage5CounterMatched =
      this.currentLevel.id === 5 &&
      this.bossShield > 0 &&
      (result.revealEncrypted ||
        result.wordOrderType === 'madness_repeat' ||
        result.wordOrderType === 'repeat_confuse' ||
        tokens.includes('？') ||
        tokens.includes('！！！') ||
        !hasUnrevealedEncrypted);

    if (stage3ToneMatched || result.wordOrderType !== 'clutter' || result.matchedFormulas.length > 0 || result.isFreeSyntax) {
      const hadWeakness = this.bossTypingDoubtTimer > 0 || this.bossBlameAllyTimer > 0;
      const weaknessMul = hadWeakness ? 1.25 : 1.0;

      // 1. 纯正摸鱼流专精：slacker_3 摸鱼系语义或回血句式伤害 +35%
      const isSlackerTone =
        validBlocks.some((b) => b.semanticTone === 'slacker') ||
        result.wordOrderType === 'slacker_heal' ||
        result.wordOrderType === 'particle_shield';
      const slackerMul = this.hasTalent('slacker_3') && isSlackerTone ? 1.35 : 1.0;

      // 2. 暴击核爆流专精
      const comboInc = this.hasTalent('crit_bomb_2') ? 2 : 1;
      this.comboCount += comboInc;
      this.maxCombo = Math.max(this.maxCombo, this.comboCount);

      const isUlt = result.wordOrderType === 'madness_repeat';
      const isMulti = result.matchedFormulas.length >= 2;
      const critRoll = Math.random() < 0.22 + this.getCritChanceBonus();
      const isCritHit =
        stage3ToneMatched ||
        stage4OrderMatched ||
        isUlt ||
        isMulti ||
        hadWeakness ||
        result.comboMultiplier >= 1.75 ||
        result.pierceShield ||
        this.comboCount >= 3 ||
        critRoll;
      const critMul =
        (isCritHit || isUlt) && this.hasTalent('crit_bomb_3')
          ? this.getCritDamageMultiplier()
          : 1.0;

      // Screen-clear AoE bonus for 发疯叠词 (重复谓语 + 叹号)
      let clearBonusDmg = 0;
      if (result.clearScreen && this.stageMechanicTutorial === 'none') {
        clearBonusDmg = this.enemyTiles.length * 14;
      }

      let settledDamage = Math.round(
        (result.totalDamage + result.reflectDamage + clearBonusDmg) *
          weaknessMul *
          slackerMul *
          critMul
      );
      if (stage3ToneMatched || stage4OrderMatched) {
        settledDamage = Math.max(38, Math.round(settledDamage * 1.45));
      } else if (
        this.currentLevel.id === 5 &&
        this.bossShield > 0 &&
        (result.revealEncrypted || result.wordOrderType === 'madness_repeat')
      ) {
        settledDamage = Math.round(settledDamage * 1.4);
      }
      const def = result.definition;

      if (critMul > 1.0 || stage3ToneMatched || stage4OrderMatched) {
        this.cameraShake = Math.max(this.cameraShake, 14);
        this.emitParticles(targetX, targetY, '#EC4899', 24, 'ring');
        this.emitParticles(targetX, targetY, '#FBBF24', 20, 'spark');
      }

      // Unlock Codex word-order & tone resonance entries dynamically (shown inside Editor bar, not floating toast!)
      const newlyUnlockedNames: string[] = [];
      if (result.matchedFormulas.length > 0) {
        let profileUpdated = false;
        for (const mf of result.matchedFormulas) {
          if (mf.category === 'ultimate') this.ultimateCount += 1;
          else if (mf.category === 'formula') this.formulaCount += 1;
          else if (mf.category === 'egg') this.eggCount += 1;

          if (mf.category !== 'fallback' && !this.profile.unlockedCodex.includes(mf.id)) {
            this.profile.unlockedCodex.push(mf.id);
            this.newlyUnlockedThisRun.push(mf.name);
            newlyUnlockedNames.push(mf.name);
            profileUpdated = true;
          }
        }
        if (profileUpdated) this.saveProfile();
      } else {
        this.formulaCount += 1;
      }

      // Route rich formula tags, buffs & unlock alerts into Editor bar instead of cluttering Arena
      const effectNotes: string[] = [];
      if (newlyUnlockedNames.length > 0) effectNotes.push(`📖解锁【${newlyUnlockedNames[0]}】`);
      if (hadWeakness) effectNotes.push('破绽+25%');
      if (result.healAmount > 0) effectNotes.push(`💚回血+${result.healAmount}`);
      if (result.shieldSec > 0) effectNotes.push(`🚽护盾${result.shieldSec.toFixed(0)}s`);
      if (result.reflectShieldSec > 0) effectNotes.push(`🛡️反弹${result.reflectShieldSec.toFixed(0)}s`);
      if (result.confuseSec > 0) effectNotes.push(`😵困惑${result.confuseSec.toFixed(1)}s`);
      if (result.slowSec > 0) effectNotes.push(`🐌迟缓${result.slowSec.toFixed(1)}s`);
      if (effectNotes.length === 0 && result.syntaxTags.length > 0) {
        effectNotes.push(...result.syntaxTags.slice(0, 2).map((t) => t.label));
      }
      this.setEditorFeedback(
        `⚡ ${result.sentenceTitle} ×${result.comboMultiplier}${effectNotes.length > 0 ? ` · ${effectNotes.join(' · ')}` : ''}`,
        result.definition.color,
        3.5
      );

      if (stage3ToneMatched) {
        this.lastQuipBanner = `🔑 语气钥匙命中「${this.stage3ToneLock}」！`;
        this.lastQuipTimer = 2.6;
      }

      // Dispatch dynamic visual effects & feedback based purely on parsed effects
      this.dispatchDynamicSyntaxEffect(result);

      if (this.currentLevel.id === 1 && this.stage1Step === 3) {
        settledDamage = Math.max(settledDamage, this.bossHp + 25);
        this.stage1Step = 0;
      }

      // Trigger signature Boss comedy reactions based on dynamic semantic flags
      if (result.confuseSec >= 2.2) {
        this.bossTypingDoubtTimer = Math.max(this.bossTypingDoubtTimer, result.confuseSec);
      }
      if (result.bounceFallingWords) {
        this.bossBlameAllyTimer = Math.max(this.bossBlameAllyTimer, 5.0);
        this.blameSelfHarmTimer = 1.1;
      }
      if (result.shieldSec > 0) {
        this.toiletKnockAnim = 1;
        this.toiletKnockTickTimer = 0.85;
      }

      const stage2ProperOrder =
        this.currentLevel.id === 2 &&
        this.bossShield <= 0 &&
        result.wordOrderType !== 'clutter' &&
        result.wordOrderType !== 'partial';
      const stage2PartialRejected =
        this.currentLevel.id === 2 &&
        this.bossShield <= 0 &&
        result.wordOrderType === 'partial';

      if (stage2PartialRejected) {
        settledDamage = Math.min(8, settledDamage);
        this.lastQuipBanner = '✍️ 差标点或词序没排对！按【主+谓+标】或【标+主+谓】才出真伤！';
        this.lastQuipTimer = 4.5;
        this.setEditorFeedback('✍️ 半成句仅8伤 · 补标点排【主+谓+标】或【标+主+谓】！', '#EA580C', 4.2);
      } else if (stage2ProperOrder) {
        settledDamage = Math.max(46, Math.round(settledDamage * 1.35));
      }

      const bypassStageLock = stage3ToneMatched || stage4OrderMatched || stage5CounterMatched;
      this.damageBoss(
        settledDamage,
        result.pierceShield || hadWeakness || bypassStageLock,
        result.trueDamage,
        bypassStageLock
      );

      if (stage3ToneMatched) {
        this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 0.7);
        this.bossConfuseTimer = Math.max(this.bossConfuseTimer, 1.8);
        this.cameraShake = Math.max(this.cameraShake, 15);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_SHATTER,
          color: '#22D3EE',
          label: '',
          durationSec: 1.0,
          intensity: 1.35,
          origin: 'boss',
        });
        if (this.bossShield > 0 && this.bossShield <= 35 && this.stage3ToneLock === '？') {
          this.stage3ToneLock = '！';
          this.lastQuipBanner = '🔒 语气锁切换：现在只吃「！」！快撕红词【马上/全责】！';
          this.lastQuipTimer = 5.5;
        } else if (this.bossShield <= 0) {
          this.stage3ToneLock = null;
          this.lastQuipBanner = '💥 语气锁彻底粉碎！Boss全面破防，趁胜追击！';
          this.lastQuipTimer = 4.0;
        }
      }

      if (stage4OrderMatched) {
        if (this.bossShield > 0 && this.bossShield <= 38 && this.stage4OrderLock === 'canonical') {
          this.stage4OrderLock = 'inverted';
          this.lastQuipBanner = '↩️ 弱点切换：请组【标点 + 主 + 谓】倒装句，把下落词全部弹回去！';
          this.lastQuipTimer = 6.0;
          this.spawnEnemyWord(0, '五分钟', 'high_risk', false);
          this.spawnEnemyWord(2, '马上', 'high_risk', false);
        } else if (this.bossShield <= 0) {
          this.stage4OrderLock = null;
          this.lastQuipBanner = '💥 词序破盾成功！Boss语言逻辑已全面崩溃！';
          this.lastQuipTimer = 4.0;
        }
      }

      if (settledDamage > this.bestMvpDamage) {
        this.bestMvpDamage = settledDamage;
        this.bestMvpQuote = `${sentence} [${stage3ToneMatched ? '语气钥匙破盾' : result.sentenceTitle}]`;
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
        formulaTitle: result.sentenceTitle,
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
      this.comboCount = 0;
      this.executeFallbackGibberish(validBlocks, result, sentence, startX, startY, targetX, targetY);
    }

    // Apply stacked tactical status & special word-order effects (visuals + editor bar summary only, no extra arena text spam)
    if (result.confuseSec > 0) {
      this.bossConfuseTimer = Math.max(this.bossConfuseTimer, result.confuseSec);
    }
    if (result.slowSec > 0) {
      this.bossSlowTimer = Math.max(this.bossSlowTimer, result.slowSec);
    }
    if (result.shieldSec > 0) {
      this.playerShieldTimer = Math.max(this.playerShieldTimer, result.shieldSec);
    }
    if (result.reflectShieldSec > 0) {
      const dur = result.reflectShieldSec + this.getReflectDurationBonus();
      this.reflectShieldTimer = Math.max(this.reflectShieldTimer, dur);
    }
    if (result.healAmount > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + result.healAmount);
      this.bridge.playSound('heal');
    }
    if (result.revealEncrypted || (this.stageMechanicTutorial === 'stage5_encrypted' && tokens.includes('？'))) {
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
      if (this.stageMechanicTutorial === 'stage5_encrypted' && revealedCount > 0) {
        this.stageMechanicTutorial = 'none';
        this.spawnTimer = 0.6;
        this.lastQuipBanner = '🎉 乱码破隐成功！用【？】破隐与【叠词+！】清屏迎战深夜齐射！';
        this.lastQuipTimer = 5.0;
        this.setEditorFeedback('👁️ 乱码真身已震出！教学完成，正式迎战！', '#0284C7', 4.0);
      } else if (revealedCount > 0) {
        this.setEditorFeedback(`👁️ 震出 ${revealedCount} 个乱码真身！`, '#0284C7', 3.0);
      }
    }

    // 标点 + 主 + 谓（反诘倒装）：反弹当前所有下落压迫词砸向 Boss
    if (result.bounceFallingWords && this.stageMechanicTutorial === 'none' && this.enemyTiles.length > 0) {
      const bounced = [...this.enemyTiles];
      this.enemyTiles = [];
      const reflectMul = this.getReflectDamageMultiplier();
      for (const et of bounced) {
        const sx = et.x + et.w * 0.5;
        const sy = et.y + et.h * 0.5;
        const counterDmg = Math.round(et.damage * 1.45 * reflectMul);
        this.shredCount += 1;
        this.emitParticles(sx, sy, '#22D3EE', 12, 'ring');
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.REFLECT_BOUNCE,
          color: '#22D3EE',
          label: '',
          durationSec: 0.65,
          intensity: 1.15,
          origin: 'shield',
          x: sx,
          y: sy,
        });
        this.projectiles.push({
          id: this.nextEntityId++,
          text: `↩️${et.originalText}`,
          formulaTitle: '反诘倒装弹',
          x: sx,
          y: sy,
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
          radius: 19,
          damageApplied: false,
        });
      }
      this.bridge.playSound('shield_block');
      this.setEditorFeedback(`↩️ 反诘倒装！弹飞 ${bounced.length} 个压迫词砸回 Boss！`, '#0284C7', 3.5);
    }

    // 重复谓语 + 叹号（发疯叠词）：高额范围清屏
    if (result.clearScreen && this.stageMechanicTutorial === 'none') {
      const clearedCount = this.enemyTiles.length;
      for (const tile of this.enemyTiles) {
        this.emitParticles(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, '#EC4899', 16, 'shard');
        this.shredCount += 1;
      }
      this.enemyTiles = [];
      this.setEditorFeedback(
        clearedCount > 0 ? `💥 发疯叠词爆 · 清屏 ${clearedCount} 词！` : '💥 发疯叠词爆 · 精神清场！',
        '#EC4899',
        3.5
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
    this.setEditorFeedback(`🤪 ${FALLBACK_DEFINITION.name} · ${quip}`, '#64748B', 3.0);

    this.backlashFlashTimer = 0.35;
    this.backlashFlashColor = FALLBACK_DEFINITION.color;
    this.backlashLabel = '';

    this.bridge.playSound('fire_normal');
    this.bridge.vibrate('light');
    this.cameraShake = Math.max(this.cameraShake, 4);
    this.emitParticles(startX, startY, FALLBACK_DEFINITION.color, 10, 'spark');

    this.dispatchRenderCommand({
      type: SemanticRenderCommandType.BACKLASH_BURST,
      color: FALLBACK_DEFINITION.color,
      label: '',
      durationSec: 0.45,
      intensity: 0.55,
    });

    if (this.currentLevel.id === 1 && this.stage1Step === 3) {
      result.totalDamage = Math.max(result.totalDamage, this.bossHp + 25);
      this.stage1Step = 0;
      if (result.totalDamage > this.bestMvpDamage) {
        this.bestMvpDamage = result.totalDamage;
        this.bestMvpQuote = `${sentence} [初出茅庐反击]`;
      }
    }

    if (this.currentLevel.id === 2 && this.bossShield <= 0) {
      result.totalDamage = Math.min(4, result.totalDamage);
      this.lastQuipBanner = '🧩 没按词序伤害极低！拖字块排成【主+谓+标】或【标+主+谓】！';
      this.lastQuipTimer = 4.5;
      this.setEditorFeedback('⚠️ 散装乱语仅4伤！排【主+谓+标】或【标+主+谓】破防！', '#EA580C', 4.2);
    }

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

  private setEditorFeedback(text: string, color = '#1E1B18', duration = 3.2): void {
    this.editorFeedbackText = text;
    this.editorFeedbackColor = color;
    this.editorFeedbackTimer = duration;
  }

  private dispatchDynamicSyntaxEffect(result: FormulaMatchResult): void {
    const cx = this.layout.arenaRect.x + this.layout.arenaRect.w * 0.5;
    const cy = this.layout.arenaRect.y + this.layout.arenaRect.h * 0.5;
    const fxColor = result.definition.color ?? result.syntaxTags[0]?.color ?? '#84CC16';

    this.backlashFlashTimer = result.wordOrderType === 'madness_repeat' ? 0.75 : 0.5;
    this.backlashFlashColor = fxColor;
    this.backlashLabel = '';

    if (result.clearScreen || result.wordOrderType === 'madness_repeat') {
      this.overdriveTimer = Math.max(this.overdriveTimer, 1.4);
      this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 0.9);
      this.emitParticles(cx, cy, '#EC4899', 26, 'ring');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.OVERDRIVE_NUKE,
        color: '#EC4899',
        label: '',
        durationSec: 1.4,
        intensity: 1.3,
      });
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_SHATTER,
        color: '#EC4899',
        label: '',
        durationSec: 1.0,
        intensity: 1.3,
        origin: 'boss',
      });
      this.bridge.playSound('fire_ultimate');
      this.bridge.vibrate('heavy');
      this.hitstopTimer = 0.065;
      this.cameraShake = Math.max(this.cameraShake, 16);
      this.state = 'HITSTOP_OR_OVERDRIVE';
      return;
    }

    if (result.bounceFallingWords || result.reflectShieldSec > 0) {
      this.emitParticles(cx, this.layout.arenaRect.y + this.layout.arenaRect.h - 24, '#22D3EE', 18, 'ring');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.REFLECT_SHIELD,
        color: '#22D3EE',
        label: result.sentenceTitle,
        durationSec: result.reflectShieldSec || 6,
        intensity: 1.1,
        origin: 'shield',
      });
    }

    if (result.confuseSec > 0) {
      this.glitchScreenTimer = Math.max(this.glitchScreenTimer, 1.8);
      this.emitParticles(cx, cy, '#22D3EE', 16, 'spark');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.GLITCH_SCREEN,
        color: '#22D3EE',
        label: result.sentenceTitle,
        durationSec: 1.8,
        intensity: 0.95,
      });
    }

    if (result.slowSec > 0) {
      this.timeSlowScreenTimer = Math.max(this.timeSlowScreenTimer, result.slowSec);
      this.emitParticles(cx, cy, '#A855F7', 14, 'ring');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.TIME_SLOW,
        color: '#A855F7',
        label: result.sentenceTitle,
        durationSec: result.slowSec,
        intensity: 0.95,
      });
    }

    if (result.pierceShield && !result.bounceFallingWords) {
      this.emitParticles(
        this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5,
        this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.5,
        '#F59E0B',
        18,
        'shard'
      );
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_SHATTER,
        color: '#F59E0B',
        label: '正装破盾直伤!',
        durationSec: 0.85,
        intensity: 1.15,
        origin: 'boss',
      });
    }

    if (result.healAmount > 0 || result.shieldSec > 0) {
      this.emitParticles(cx, this.layout.arenaRect.y + this.layout.arenaRect.h - 24, '#84CC16', 16, 'ring');
      this.dispatchRenderCommand({
        type: SemanticRenderCommandType.SHIELD_HEAL,
        color: '#84CC16',
        label: result.sentenceTitle,
        durationSec: 1.2,
        intensity: 0.95,
        origin: 'shield',
      });
    }

    if (
      !result.bounceFallingWords &&
      !result.confuseSec &&
      !result.slowSec &&
      !result.pierceShield &&
      !result.healAmount &&
      !result.shieldSec
    ) {
      this.emitParticles(cx, cy, fxColor, 16, 'spark');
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
    this.hitstopTimer = 0.036;
    this.cameraShake = Math.max(this.cameraShake, 9);
    this.state = 'HITSTOP_OR_OVERDRIVE';
  }

  private resolveProjectileImpact(proj: Projectile): void {
    if (!proj.damageApplied) {
      this.damageBoss(proj.damage, proj.pierceShield, proj.trueDamage, proj.formulaTitle.includes('反诘倒装'));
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
    // Combat feedback strictly keeps ONLY Damage Number + One Formula Name
    this.spawnCallout(
      proj.targetX + (Math.random() - 0.5) * 36,
      proj.targetY + 6,
      critTier === 'ultimate' || critTier === 'crit' ? `-${proj.damage}!` : `-${proj.damage}`,
      proj.formulaTitle,
      proj.color,
      {
        critTier,
        isCrit: critTier === 'crit' || critTier === 'ultimate',
        vx: (Math.random() - 0.5) * 32,
        vy: critTier === 'ultimate' ? -105 : critTier === 'crit' ? -88 : -52,
        gravity: critTier === 'normal' ? 38 : 118,
        rotation: (Math.random() - 0.5) * (critTier === 'ultimate' ? 0.14 : 0.08),
        fontScale: critTier === 'ultimate' ? 1.4 : critTier === 'crit' ? 1.22 : critTier === 'formula' ? 1.08 : 0.98,
        maxLife: critTier === 'ultimate' ? 1.5 : critTier === 'crit' ? 1.35 : 1.2,
      }
    );
  }

  private damageBoss(
    amount: number,
    pierceShield: boolean,
    trueDamage: boolean,
    bypassStageShieldLock = false
  ): void {
    this.bossHitFlash = 1;
    this.bossSquash = 1;

    let remaining = amount;
    const prevShield = this.bossShield;
    if (!trueDamage && this.bossShield > 0) {
      this.bossShieldHitTimer = Math.max(this.bossShieldHitTimer, 0.45);

      // Stage 2 shield gate: normal sentences deal tiny chip; must mutate the linked Shield-Source gold word
      if (this.currentLevel.id === 2 && !bypassStageShieldLock) {
        const chip = Math.min(4, Math.max(1, Math.round(remaining * 0.12)));
        this.bossShield = Math.max(1, this.bossShield - chip);
        remaining = 0;
        this.lastQuipBanner = '🛡️ 护盾未破！请先点击带金线的【⚡护盾源】金词篡改！';
        this.lastQuipTimer = 3.5;
        this.spawnCallout(
          this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5,
          this.layout.bossZoneRect.y + 42,
          '🛡️ 护盾源未破！',
          '点改连线的金词才能破盾',
          '#FEF08A'
        );
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HIT,
          color: '#FEF08A',
          label: '护盾源未破',
          durationSec: 0.42,
          intensity: 0.7,
          origin: 'boss',
        });
        return;
      }

      // Stage 3 shield gate: sentences missing/mismatching the Tone Lock punctuation deal suppressed chip
      if (this.currentLevel.id === 3 && this.stage3ToneLock && !bypassStageShieldLock) {
        const chip = Math.min(5, Math.max(2, Math.round(remaining * 0.25)));
        this.bossShield = Math.max(1, this.bossShield - chip);
        remaining = 0;
        const taunt =
          this.stage3ToneLock === '？'
            ? '不够反问，需要「？」'
            : '语气太软，需要「！」';
        this.lastQuipBanner = `🔒 语气锁未破：${taunt}（撕红词拿标点）`;
        this.lastQuipTimer = 4.2;
        this.setEditorFeedback(`🛡️ 护盾减伤 · 破盾需含「${this.stage3ToneLock}」`, '#EA580C', 3.4);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HIT,
          color: '#FEF08A',
          label: '',
          durationSec: 0.42,
          intensity: 0.7,
          origin: 'boss',
        });
        return;
      }

      // Stage 4 shield gate: sentences must match active Word-Order Lock (canonical -> inverted)
      if (this.currentLevel.id === 4 && this.stage4OrderLock && !bypassStageShieldLock) {
        const chip = Math.min(5, Math.max(2, Math.round(remaining * 0.2)));
        this.bossShield = Math.max(1, this.bossShield - chip);
        remaining = 0;
        const lockTaunt =
          this.stage4OrderLock === 'canonical'
            ? '需要【主+谓+标】正装句'
            : '需要【标+主+谓】倒装句';
        this.lastQuipBanner = `🎯 词序不对：${lockTaunt}`;
        this.lastQuipTimer = 4.2;
        this.setEditorFeedback(`🛡️ 词序不对 · ${lockTaunt}`, '#EA580C', 3.4);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HIT,
          color: '#FEF08A',
          label: '',
          durationSec: 0.42,
          intensity: 0.75,
          origin: 'boss',
        });
        return;
      }

      // Stage 5 shield gate: unrevealed encrypted tiles shield Boss until broken by 【？】 / repeat verbs / madness
      if (this.currentLevel.id === 5 && !bypassStageShieldLock) {
        const chip = Math.min(10, Math.max(3, Math.round(remaining * 0.35)));
        this.bossShield = Math.max(1, this.bossShield - chip);
        remaining = 0;
        this.lastQuipBanner = '🔒 乱码遮蔽护盾！先打【？】或【复读谓语】震出真身！';
        this.lastQuipTimer = 4.2;
        this.setEditorFeedback('🔒 乱码护盾减伤 · 用含【？】句或【叠词+！】击穿', '#0284C7', 3.4);
        this.dispatchRenderCommand({
          type: SemanticRenderCommandType.SHIELD_HIT,
          color: '#22D3EE',
          label: '',
          durationSec: 0.42,
          intensity: 0.75,
          origin: 'boss',
        });
        return;
      }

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
          label: '',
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
        label: '',
        durationSec: 1.0,
        intensity: 1.3,
        origin: 'boss',
      });
    }

    if (remaining > 0) {
      this.bossHp = Math.max(0, this.bossHp - remaining);
    }

    if (this.bossHp <= 0) {
      if (this.isEndlessMode) {
        this.bossHp = this.bossMaxHp;
        this.bossShield = this.bossMaxShield;
        this.endlessScore += 3500;
        this.spawnCallout(
          this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5,
          this.layout.bossZoneRect.y + 40,
          '🔥 无尽加班狂热加剧！',
          '积分 +3500 · 速度提升',
          '#EC4899'
        );
        this.bridge.playSound('phase_shift');
        return;
      }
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
        this.bossBpTarget = 90 + Math.max(90, Math.round(nextPhase.hp * 1.5));
        this.stage2ShieldSourceWord = '';
        this.stageMechanicTutorial = 'none';
        this.enemyTiles = [];
        this.initEditorSlots(nextPhase.editorSlots);
        this.recomputePreview();

        if (this.phaseIndex === 1) {
          this.spawnEnemyWord(0, '全责', 'chained', false);
          this.spawnEnemyWord(2, '通宵', 'encrypted', false);
          this.lastQuipBanner = '⛓️ 二阶段开启：连点两下震断锁链，用【？】震出乱码并倒装反弹！';
          this.lastQuipTimer = 5.5;
        } else if (this.phaseIndex === 2) {
          this.addAmmoToClip('！！！', true);
          this.spawnEnemyWord(0, '大饼', 'pie_shield', false);
          this.spawnEnemyWord(1, '甩锅', 'glue', false);
          this.spawnEnemyWord(2, '通宵', 'encrypted', false);
          this.lastQuipBanner = this.currentLevel.id === 12 ? '🪞 三阶段：镜像语序与倒装反弹全开！' : '🌋 三阶段 · 8 格发疯槽全开！空投【！！！】，叠加叠词轰爆大饼怪！';
          this.lastQuipTimer = 6.0;
        } else if (this.phaseIndex === 3) {
          this.addAmmoToClip('！！！', true);
          this.spawnEnemyWord(0, '对齐', 'mirror', false);
          this.spawnEnemyWord(1, '甩锅', 'glue', false);
          this.spawnEnemyWord(2, '通宵', 'encrypted', false);
          this.lastQuipBanner = '🌋 四阶段 · 8 格发疯超脱终局！终极言灵核爆轰碎赛博董事长！';
          this.lastQuipTimer = 6.0;
        }

        this.waveBannerText = nextPhase.name;
        this.waveBannerSub = nextPhase.subtitle;
        this.transitionTimer = 1.8;
        this.state = 'BOSS_PHASE_SHIFT';
        this.cameraShake = 14;
        this.bridge.playSound('phase_shift');
        return;
      }

      this.triggerBossBlowout();
    }
  }

  public getBossBloodPressure(): {
    current: number;
    trail: number;
    target: number;
    heatRatio: number;
    trailHeatRatio: number;
  } {
    const maxHp = Math.max(1, this.bossMaxHp);
    const heatRatio = Math.max(0, Math.min(1, (maxHp - this.bossHp) / maxHp));
    const trailHeatRatio = Math.max(0, Math.min(1, (maxHp - this.bossHpTrail) / maxHp));
    const span = Math.max(10, this.bossBpTarget - this.bossBpBase);
    return {
      current: Math.round(this.bossBpBase + heatRatio * span),
      trail: Math.round(this.bossBpBase + trailHeatRatio * span),
      target: this.bossBpTarget,
      heatRatio,
      trailHeatRatio,
    };
  }

  private triggerBossBlowout(): void {
    this.stage1Step = 0;
    this.dragState = null;
    this.pressedButtonId = null;
    this.hoveredEditorSlotIndex = -1;
    this.shredderHoverActive = false;

    this.bossHp = 0;
    this.bossHpTrail = 0;
    this.bossBlowoutMax = 2.0;
    this.bossBlowoutTimer = 2.0;
    this.state = 'BOSS_BLOWOUT';
    this.cameraShake = 18;
    this.bossHitFlash = 1.0;
    this.bossSquash = 1.0;
    this.lastQuipBanner = `💥 老板血压飙升至 ${this.bossBpTarget} mmHg！彻底破防爆表！`;
    this.lastQuipTimer = 3.0;

    // Pop remaining enemy words into confetti
    for (const et of this.enemyTiles) {
      this.emitParticles(et.x + et.w * 0.5, et.y + et.h * 0.5, '#FEF08A', 10, 'shard');
    }
    this.enemyTiles = [];

    const bx = this.layout.bossZoneRect.x + this.layout.bossZoneRect.w * 0.5;
    const by = this.layout.bossZoneRect.y + this.layout.bossZoneRect.h * 0.5;
    this.emitParticles(bx, by, '#EF4444', 32, 'spark');
    this.emitParticles(bx, by, '#FEF08A', 24, 'shard');
    this.emitParticles(bx, by, '#EC4899', 10, 'ring');

    this.dispatchRenderCommand({
      type: SemanticRenderCommandType.SHIELD_SHATTER,
      color: '#EF4444',
      label: `💥 血压爆表 ${this.bossBpTarget}/${this.bossBpTarget} mmHg!`,
      durationSec: 1.5,
      intensity: 1.6,
      origin: 'boss',
    });

    this.spawnCallout(
      bx,
      by + 16,
      `💥 血压爆表 ${this.bossBpTarget} mmHg!!`,
      'Boss 当场红温飞升，精神防线彻底击溃！',
      '#EF4444',
      { critTier: 'ultimate', badgeText: '🌋 红温爆表 K.O.!', fontScale: 1.32, maxLife: 1.9 }
    );

    this.bridge.playSound('fire_ultimate');
    this.bridge.vibrate('heavy');
  }

  private finishMatch(victory: boolean): void {
    this.stage1Step = 0;
    this.stageMechanicTutorial = 'none';
    this.bossBlowoutTimer = 0;
    this.dragState = null;
    this.pressedButtonId = null;
    this.hoveredEditorSlotIndex = -1;
    this.shredderHoverActive = false;
    this.settlementAnimTimer = 0;
    this.state = 'SETTLEMENT';
    this.bridge.playSound(victory ? 'victory' : 'gameover');

    const timeUsedSec = this.isEndlessMode
      ? Math.max(1, Math.floor(this.endlessElapsedSec))
      : Math.max(1, Math.round(this.currentLevel.durationSec - this.matchTimeLeft));
    let stars = 0;
    if (this.isEndlessMode) {
      if (this.endlessScore > (this.profile.endlessBestScore ?? 0)) {
        this.profile.endlessBestScore = this.endlessScore;
      }
      stars = this.endlessScore >= 12000 ? 3 : this.endlessScore >= 5000 ? 2 : 1;
    } else if (victory) {
      const hpRatio = this.playerHp / this.playerMaxHp;
      stars = hpRatio >= 0.7 ? 3 : hpRatio >= 0.35 ? 2 : 1;
      const prevStars = this.profile.stageStars[this.currentLevel.id] ?? 0;
      this.profile.stageStars[this.currentLevel.id] = Math.max(prevStars, stars);
      if (this.currentLevel.id >= this.profile.unlockedStage && this.currentLevel.id < LEVELS.length) {
        this.profile.unlockedStage = this.currentLevel.id + 1;
      }
      if (this.currentLevel.id === 3) {
        this.unlockToast = '🎉 第3关通关！第4关起解锁【词序进阶 / 摸鱼事件 / 天赋树】！';
        this.unlockToastTimer = 5.5;
      }
    }

    const shardsEarned = this.isEndlessMode
      ? Math.max(15, Math.round(this.endlessScore / 100))
      : victory
        ? this.currentLevel.rewardShards + stars * 10 + this.newlyUnlockedThisRun.length * 8
        : Math.max(8, Math.round(this.shredCount * 1.5 + this.formulaCount * 2));

    this.profile.shards += shardsEarned;
    this.saveProfile();

    const { title, verdict } = this.generateDiagnosisText(victory, stars);
    this.diagnosisReport = {
      victory: this.isEndlessMode ? true : victory,
      stageId: this.currentLevel.id,
      stageName: this.isEndlessMode ? `无尽加班（积分: ${this.endlessScore}）` : this.currentLevel.name,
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
    if (this.isEndlessMode) {
      return {
        title: this.endlessScore >= 10000 ? '极限加班之神 · 工位不朽传说' : '超时加班生存大师',
        verdict: `“在无限字块狂暴轰炸中坚挺生存了 ${Math.floor(this.endlessElapsedSec)} 秒，狂揽 ${this.endlessScore} 积分！工位反骨与摸鱼造句技巧已登峰造极。”`,
      };
    }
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
        if (this.currentLevel.id === 1 && this.stage1Step < 3) {
          this.bridge.playSound('tap');
          if (this.stage1Step === 1) {
            this.spawnCallout(r.x + r.w * 0.5, r.y - 15, '👇 先把红色【顺便】拖入碎字机！', undefined, '#EF4444');
          } else {
            this.spawnCallout(r.x + r.w * 0.5, r.y - 15, '👇 先点击金色【大饼】篡改破盾！', undefined, '#FEF08A');
          }
          return;
        }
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
      if (pointInRect(x, y, r, 6)) {
        if (this.currentLevel.id === 1 && this.stage1Step < 3) {
          this.bridge.playSound('tap');
          if (this.stage1Step === 1) {
            this.spawnCallout(r.x + r.w * 0.5, r.y - 15, '👇 锁定中：先拖红词入篓！', undefined, '#EF4444');
          } else {
            this.spawnCallout(r.x + r.w * 0.5, r.y - 15, '👇 锁定中：先点金色词篡改！', undefined, '#FEF08A');
          }
          return;
        }
        if (slot?.tile) {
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
  }

  public handleWheel(deltaY: number): void {
    if (this.state === 'STAGE_SELECT') {
      const maxScroll = Math.max(0, LEVELS.length * 122 - 380);
      this.stageScrollY = Math.max(0, Math.min(maxScroll, this.stageScrollY + deltaY * 0.6));
    } else if (this.state === 'CODEX') {
      const maxScroll = Math.max(0, 650);
      this.codexScrollY = Math.max(0, Math.min(maxScroll, this.codexScrollY + deltaY * 0.6));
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
        const maxStageScroll = Math.max(0, LEVELS.length * 122 - 380);
        this.stageScrollY = Math.max(0, Math.min(maxStageScroll, this.stageScrollY - dy));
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

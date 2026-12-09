import { DragSpringEvent, GameCore, SemanticRenderCommandType } from '../game/GameCore';
import { LEVELS } from '../game/LevelData';
import { TALENT_BRANCHES, TALENT_NODES } from '../game/TalentData';
import { AmmoTile, EnemyTile, Rect } from '../game/types';
import { ResourceManager } from './ResourceManager';

const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * 阳光暴躁漫画 × 复古打工人便签墙撞色风调色板
 */
const PALETTE = {
  bgDesk: '#F6E7C1',
  bgCream: '#FFF9EA',
  bgPaper: '#FFFDF7',
  bgPanel: '#FFFFFF',
  bgCard: '#FFFBEB',
  ink: '#1E1B18',
  textPrimary: '#1E1B18',
  textMuted: '#57534E',
  stickyYellow: '#FFE600',
  stickyInk: '#1E1B18',
  coral: '#FF3D7F',
  crimson: '#EF4444',
  mint: '#22C55E',
  sky: '#0EA5E9',
  orange: '#F97316',
  grape: '#8B5CF6',
};

interface ShieldShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  color: string;
  pts: { x: number; y: number }[];
}

interface ShieldShatterEffect {
  x: number;
  y: number;
  color: string;
  label: string;
  age: number;
  duration: number;
  intensity: number;
  shards: ShieldShard[];
  cracks: number[];
}

interface ReflectBounceEffect {
  x: number;
  y: number;
  color: string;
  label: string;
  age: number;
  duration: number;
}

interface OverdriveBurstEffect {
  color: string;
  label: string;
  age: number;
  duration: number;
  intensity: number;
}

interface HealAuraEffect {
  age: number;
  duration: number;
  color: string;
}

interface ShieldHitEffect {
  x: number;
  y: number;
  color: string;
  age: number;
  duration: number;
  intensity: number;
}

interface DragSpringAnim {
  kind: 'enemy' | 'clip' | 'editor';
  tileId: number;
  slotIndex?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  w: number;
  h: number;
  age: number;
  maxAge: number;
  ammoTile?: AmmoTile;
}

export class CanvasRenderer {
  private lastTotalTime = 0;
  private shatters: ShieldShatterEffect[] = [];
  private shieldHits: ShieldHitEffect[] = [];
  private rebounds: ReflectBounceEffect[] = [];
  private overdriveBursts: OverdriveBurstEffect[] = [];
  private healAuras: HealAuraEffect[] = [];
  private dragSprings: DragSpringAnim[] = [];

  private fs(base: number, scale: number, minPx = 12): number {
    return Math.max(minPx, Math.round(base * scale));
  }

  public render(ctx: CanvasRenderingContext2D, core: GameCore, resources: ResourceManager): void {
    const { canvasW, canvasH, stage, scale, isWideDesktop } = core.layout;
    core.uiButtons = [];

    const dt = Math.max(0, Math.min(0.05, core.totalTime - this.lastTotalTime));
    this.lastTotalTime = core.totalTime;
    if (
      core.state !== 'PLAYING' &&
      core.state !== 'HITSTOP_OR_OVERDRIVE' &&
      core.state !== 'BOSS_PHASE_SHIFT' &&
      core.state !== 'BOSS_BLOWOUT' &&
      core.state !== 'PAUSED'
    ) {
      this.shatters = [];
      this.shieldHits = [];
      this.rebounds = [];
      this.overdriveBursts = [];
      this.healAuras = [];
      this.dragSprings = [];
    } else if (core.state !== 'PAUSED') {
      this.updateVisualFeedbackEffects(dt, core);
    }

    for (const cmd of core.consumeRenderCommands()) {
      this.enqueueSemanticCommandEffect(cmd, core);
    }
    for (const sp of core.consumeDragSpringEvents()) {
      this.enqueueDragSpring(sp);
    }

    // 1. Full-viewport sunny comic desk background
    ctx.save();
    ctx.fillStyle = PALETTE.bgDesk;
    ctx.fillRect(0, 0, canvasW, canvasH);

    this.drawBackdropDesk(ctx, canvasW, canvasH, isWideDesktop, stage);

    const shakeMag = core.cameraShake;
    const shakeX = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag : 0;
    const shakeY = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag : 0;

    // Comic frame & side sticky notes on wide desktop
    if (isWideDesktop) {
      ctx.save();
      // Hard comic offset shadow behind stage board
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(stage.x + 8, stage.y + 8, stage.w, stage.h);
      ctx.fillStyle = PALETTE.bgCream;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(stage.x, stage.y, stage.w, stage.h);
      this.drawDesktopSideNotes(ctx, core);
      ctx.restore();
    }

    // Clip rendering to stage
    ctx.save();
    ctx.beginPath();
    ctx.rect(stage.x, stage.y, stage.w, stage.h);
    ctx.clip();
    ctx.translate(shakeX, shakeY);

    // Default cream paper inside stage
    ctx.fillStyle = PALETTE.bgCream;
    ctx.fillRect(stage.x - 16, stage.y - 16, stage.w + 32, stage.h + 32);

    switch (core.state) {
      case 'INIT':
        this.renderLoading(ctx, core, stage, scale);
        break;
      case 'LOBBY':
        this.renderLobby(ctx, core, resources, stage, scale);
        break;
      case 'STAGE_SELECT':
        this.renderStageSelect(ctx, core, resources, stage, scale);
        break;
      case 'TALENTS':
        this.renderTalents(ctx, core, stage, scale);
        break;
      case 'CODEX':
        this.renderCodex(ctx, core, stage, scale);
        break;
      case 'PLAYING':
      case 'WAVE_TRANSITION':
      case 'BOSS_PHASE_SHIFT':
      case 'BOSS_BLOWOUT':
      case 'HITSTOP_OR_OVERDRIVE':
      case 'PAUSED':
        this.renderGameplay(ctx, core, resources, scale);
        if (core.state === 'WAVE_TRANSITION' || core.state === 'BOSS_PHASE_SHIFT') {
          this.renderTransitionBanner(ctx, core, stage, scale);
        } else if (core.state === 'BOSS_BLOWOUT') {
          this.renderBossBlowoutOverlay(ctx, core, stage, scale);
        } else if (core.state === 'PAUSED') {
          this.renderPauseModal(ctx, core, stage, scale);
        }
        break;
      case 'SLACKER_EVENT':
        this.renderGameplay(ctx, core, resources, scale);
        this.renderSlackerEventModal(ctx, core, stage, scale);
        break;
      case 'SETTLEMENT':
        this.renderSettlement(ctx, core, resources, stage, scale);
        break;
    }

    // Global unlock toast (only shown outside active gameplay; during combat unlocks render inside Editor bar)
    if (
      core.unlockToastTimer > 0 &&
      core.unlockToast &&
      core.state !== 'PLAYING' &&
      core.state !== 'HITSTOP_OR_OVERDRIVE'
    ) {
      this.drawToast(ctx, stage, core.unlockToast, PALETTE.stickyYellow, scale, 0.13);
    }

    if (core.sharePreviewTimer > 0 && core.sharePreviewToast) {
      this.drawToast(ctx, stage, core.sharePreviewToast, PALETTE.mint, scale, 0.5);
    }

    // Tactile click ripple overlay
    if (core.buttonRipple) {
      const rp = core.buttonRipple;
      const p = Math.min(1, rp.timer / rp.duration);
      ctx.save();
      ctx.strokeStyle = rp.color === '#22D3EE' ? PALETTE.sky : PALETTE.coral;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.lineWidth = 3 * (1 - p * 0.4);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, (8 + p * 34) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawBackdropDesk(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isWide: boolean,
    stage: Rect
  ): void {
    ctx.save();
    // Playful notebook / corkboard dot pattern
    ctx.fillStyle = isWide ? 'rgba(30, 27, 24, 0.09)' : 'rgba(30, 27, 24, 0.05)';
    const step = 28;
    for (let x = 14; x < w; x += step) {
      for (let y = 14; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (isWide) {
      // Warm sunlit desk wash around the comic board
      const sunGrad = ctx.createRadialGradient(
        stage.x + stage.w * 0.5,
        h * 0.3,
        stage.w * 0.3,
        stage.x + stage.w * 0.5,
        h * 0.4,
        w * 0.65
      );
      sunGrad.addColorStop(0, 'rgba(255, 230, 0, 0.25)');
      sunGrad.addColorStop(1, 'rgba(246, 231, 193, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  private drawDesktopSideNotes(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, canvasW, canvasH } = core.layout;
    const leftSpace = stage.x;
    if (leftSpace < 190) return;

    // Left sticky note: Funny survival guide
    ctx.save();
    const noteW = Math.min(188, leftSpace - 36);
    const noteX = Math.round((leftSpace - noteW) * 0.5);
    const noteY = Math.round(canvasH * 0.26);

    ctx.translate(noteX + noteW * 0.5, noteY + 75);
    ctx.rotate(-0.05);
    ctx.fillStyle = PALETTE.ink;
    this.fillRoundRect(ctx, -noteW * 0.5 + 4, -75 + 5, noteW, 150, 6);
    ctx.fillStyle = PALETTE.stickyYellow;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    this.fillRoundRect(ctx, -noteW * 0.5, -75, noteW, 150, 6);
    this.strokeRoundRect(ctx, -noteW * 0.5, -75, noteW, 150, 6);

    // Red pushpin
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.arc(0, -64, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 13px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText('📌 打工人反杀便签', -noteW * 0.5 + 14, -40);
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.fillText('1. 拖红词喂碎字怪兽', -noteW * 0.5 + 14, -14);
    ctx.fillText('2. 狂点【大饼】变大屎', -noteW * 0.5 + 14, 10);
    ctx.fillText('3. 按住滑动撕开胶带', -noteW * 0.5 + 14, 34);
    ctx.fillText('4. 空格/回车一键发疯', -noteW * 0.5 + 14, 58);
    ctx.restore();

    // Right sticky note: Hot comedy combos
    const rightSpace = canvasW - (stage.x + stage.w);
    if (rightSpace >= 190) {
      const rNoteW = Math.min(188, rightSpace - 36);
      const rNoteX = stage.x + stage.w + Math.round((rightSpace - rNoteW) * 0.5);
      const rNoteY = Math.round(canvasH * 0.48);
      ctx.save();
      ctx.translate(rNoteX + rNoteW * 0.5, rNoteY + 70);
      ctx.rotate(0.045);
      ctx.fillStyle = PALETTE.ink;
      this.fillRoundRect(ctx, -rNoteW * 0.5 + 4, -70 + 5, rNoteW, 140, 6);
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      this.fillRoundRect(ctx, -rNoteW * 0.5, -70, rNoteW, 140, 6);
      this.strokeRoundRect(ctx, -rNoteW * 0.5, -70, rNoteW, 140, 6);

      ctx.fillStyle = PALETTE.sky;
      ctx.beginPath();
      ctx.arc(0, -59, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.coral;
      ctx.font = `900 13px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillText('🤪 词序决定招式！', -rNoteW * 0.5 + 14, -36);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText('• 主+谓+标 → 破盾直伤', -rNoteW * 0.5 + 14, -10);
      ctx.fillText('• 标+主+谓 → 反弹压迫词', -rNoteW * 0.5 + 14, 14);
      ctx.fillText('• 叠谓+叹号 → 范围清屏', -rNoteW * 0.5 + 14, 38);
      ctx.restore();
    }
  }

  private renderLoading(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.48;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(28 * scale)}px ${FONT_STACK}`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText('字面意思', cx, cy - 30);
    ctx.fillStyle = PALETTE.stickyYellow;
    ctx.fillText('字面意思', cx, cy - 30);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = `700 ${Math.round(13 * scale)}px ${FONT_STACK}`;
    ctx.fillText('正在泡冰美式 & 搬运工位便签…', cx, cy + 6);

    const barW = Math.round(stage.w * 0.65);
    const barH = Math.round(16 * scale);
    ctx.fillStyle = PALETTE.bgPanel;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    this.fillRoundRect(ctx, cx - barW * 0.5, cy + 28, barW, barH, 8);
    this.strokeRoundRect(ctx, cx - barW * 0.5, cy + 28, barW, barH, 8);
    ctx.fillStyle = PALETTE.coral;
    this.fillRoundRect(
      ctx,
      cx - barW * 0.5 + 3,
      cy + 31,
      Math.max(10, (barW - 6) * core.loadProgress),
      barH - 6,
      5
    );
  }

  private renderLobby(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    stage: Rect,
    scale: number
  ): void {
    // Sunny cartoon cubicle key art with warm cream readability fades
    const deskImg = resources.getImage('lobby_desk');
    if (deskImg) {
      this.drawCoverImage(ctx, deskImg, stage);
      const topScrim = ctx.createLinearGradient(0, stage.y, 0, stage.y + stage.h * 0.45);
      topScrim.addColorStop(0, 'rgba(255, 249, 234, 0.92)');
      topScrim.addColorStop(0.65, 'rgba(255, 249, 234, 0.58)');
      topScrim.addColorStop(1, 'rgba(255, 249, 234, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h * 0.45);

      const botScrim = ctx.createLinearGradient(0, stage.y + stage.h * 0.55, 0, stage.y + stage.h);
      botScrim.addColorStop(0, 'rgba(255, 249, 234, 0)');
      botScrim.addColorStop(0.45, 'rgba(255, 249, 234, 0.78)');
      botScrim.addColorStop(1, 'rgba(255, 249, 234, 0.96)');
      ctx.fillStyle = botScrim;
      ctx.fillRect(stage.x, stage.y + stage.h * 0.55, stage.w, stage.h * 0.45);
    }

    const cx = stage.x + stage.w * 0.5;
    const pad = Math.round(16 * scale);
    const topRowY = stage.y + core.layout.safeTop + Math.round(6 * scale);

    // Top utility row: Spirit Shards sticker + Mute button
    const chipW = Math.round(142 * scale);
    const chipH = Math.round(36 * scale);
    this.drawComicCard(ctx, stage.x + pad, topRowY, chipW, chipH, 9, PALETTE.stickyYellow, PALETTE.ink, 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(13 * scale)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✨ 精神碎片 ${core.profile.shards}`, stage.x + pad + chipW * 0.5, topRowY + chipH * 0.5);

    const muteBtn: Rect = {
      x: stage.x + stage.w - pad - Math.round(86 * scale),
      y: topRowY,
      w: Math.round(86 * scale),
      h: chipH,
    };
    this.drawButton(
      ctx,
      core,
      'lobby_mute',
      muteBtn,
      core.profile.muted ? '🔇 静音' : '🔊 声音',
      PALETTE.bgPanel,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.toggleMute()
    );

    // Title Lockup (shifted down with top capsule safe area clearance)
    const titleY = topRowY + chipH + Math.round(stage.h * 0.125);
    const bobY = Math.sin(core.totalTime * 2.4) * 2.5 * scale;
    ctx.save();
    ctx.translate(cx, titleY + bobY);
    ctx.rotate(-0.03 + Math.sin(core.totalTime * 1.5) * 0.01);
    const tagW = Math.round(196 * scale);
    const tagH = Math.round(30 * scale);
    this.drawComicCard(ctx, -tagW * 0.5, -Math.round(54 * scale), tagW, tagH, 6, PALETTE.stickyYellow, PALETTE.ink, 2.5);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(12 * scale)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🤪 打工人爆笑拆字反杀！', 0, -Math.round(39 * scale));
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // "字面意思" with thick white & black comic double outline
    ctx.font = `900 ${Math.round(44 * scale)}px ${FONT_STACK}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText('字面意思', cx + 2, titleY + Math.round(20 * scale));
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText('字面意思', cx, titleY + Math.round(18 * scale));
    ctx.fillStyle = PALETTE.coral;
    ctx.fillText('字面意思', cx, titleY + Math.round(18 * scale));

    // Subtitle pill card
    const subW = Math.min(stage.w - pad * 2, Math.round(310 * scale));
    const subH = Math.round(28 * scale);
    this.drawComicCard(
      ctx,
      cx - subW * 0.5,
      titleY + Math.round(52 * scale),
      subW,
      subH,
      8,
      'rgba(255, 255, 255, 0.94)',
      PALETTE.ink,
      2
    );
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 ${Math.round(12 * scale)}px ${FONT_STACK}`;
    ctx.fillText('撕碎画饼 · 篡改大屎 · 拼词怼翻老板', cx, titleY + Math.round(66 * scale));

    const btnW = stage.w - pad * 2;
    const primaryH = Math.round(48 * scale);
    const secondaryH = Math.round(44 * scale);
    const bottomAnchor = stage.y + stage.h - pad - Math.round(10 * scale);

    const secondaryW = Math.round((btnW - Math.round(12 * scale)) * 0.5);
    const codexRect: Rect = {
      x: stage.x + pad,
      y: bottomAnchor - secondaryH,
      w: secondaryW,
      h: secondaryH,
    };
    const talentRect: Rect = {
      x: stage.x + pad + secondaryW + Math.round(12 * scale),
      y: bottomAnchor - secondaryH,
      w: secondaryW,
      h: secondaryH,
    };

    const startRect: Rect = {
      x: stage.x + pad,
      y: codexRect.y - primaryH - Math.round(10 * scale),
      w: btnW,
      h: primaryH,
    };

    const endlessRect: Rect = {
      x: stage.x + pad,
      y: startRect.y - primaryH - Math.round(10 * scale),
      w: btnW,
      h: primaryH,
    };

    this.drawButton(
      ctx,
      core,
      'lobby_endless',
      endlessRect,
      `∞ 无尽加班模式 (最高: ${core.profile.endlessBestScore ?? 0}分)`,
      '#8B5CF6',
      '#FFFFFF',
      PALETTE.ink,
      scale * 1.05,
      () => core.startEndlessMode()
    );

    this.drawButton(
      ctx,
      core,
      'lobby_start',
      startRect,
      '▶ 打卡上班（12关副本选择）',
      PALETTE.coral,
      '#FFFFFF',
      PALETTE.ink,
      scale * 1.05,
      () => core.goToStageSelect()
    );

    this.drawButton(
      ctx,
      core,
      'lobby_codex',
      codexRect,
      `📖 奇葩图鉴 (${core.profile.unlockedCodex.length}/${core.getAllCodexCount()})`,
      '#E0F2FE',
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.goToCodex()
    );

    this.drawButton(
      ctx,
      core,
      'lobby_talents',
      talentRect,
      '⚡ 摸鱼天赋树',
      PALETTE.stickyYellow,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.goToTalents()
    );
  }

  private renderStageSelect(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    stage: Rect,
    scale: number
  ): void {
    const pad = Math.round(14 * scale);
    const headerH = core.layout.safeTop + Math.round(52 * scale);

    this.drawSubpageHeader(ctx, core, stage, scale, `选择职场副本（共 ${LEVELS.length} 关）`, () => core.goToLobby());

    const listArea: Rect = {
      x: stage.x + pad,
      y: stage.y + headerH + 6,
      w: stage.w - pad * 2,
      h: stage.h - headerH - pad - 6,
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(listArea.x - 4, listArea.y - 4, listArea.w + 10, listArea.h + 10);
    ctx.clip();

    const cardH = Math.round(108 * scale);
    const gap = Math.round(14 * scale);

    for (let i = 0; i < LEVELS.length; i++) {
      const lvl = LEVELS[i];
      const y = listArea.y + i * (cardH + gap) - core.stageScrollY;
      if (y + cardH < listArea.y - 8 || y > listArea.y + listArea.h + 8) continue;

      const unlocked = lvl.id <= core.profile.unlockedStage;
      const stars = core.getStageStars(lvl.id);
      const btnId = `stage_${lvl.id}`;
      const isHovered = unlocked && core.hoveredButtonId === btnId;
      const isPressed = unlocked && core.pressedButtonId === btnId;
      const cardRect: Rect = {
        x: listArea.x,
        y: y + (isPressed ? 2 : isHovered ? -1 : 0),
        w: listArea.w - 4,
        h: cardH,
      };

      const bg = !unlocked
        ? '#E7E5E4'
        : lvl.id === 6
          ? '#FFE4E6'
          : isHovered
            ? '#FEF9C3'
            : PALETTE.bgPanel;

      this.drawComicCard(
        ctx,
        cardRect.x,
        cardRect.y,
        cardRect.w,
        cardRect.h,
        10,
        bg,
        unlocked ? PALETTE.ink : '#A8A29E',
        unlocked ? 3 : 2
      );

      // Boss thumbnail
      const thumbSize = Math.round(68 * scale);
      const thumbRect: Rect = {
        x: cardRect.x + Math.round(12 * scale),
        y: cardRect.y + Math.round((cardH - thumbSize) * 0.5),
        w: thumbSize,
        h: thumbSize,
      };
      const img = resources.getImage(lvl.bossImage);
      ctx.save();
      this.clipRoundRect(ctx, thumbRect.x, thumbRect.y, thumbRect.w, thumbRect.h, 8);
      if (img) {
        this.drawCoverImage(ctx, img, thumbRect);
      } else {
        ctx.fillStyle = PALETTE.stickyYellow;
        ctx.fillRect(thumbRect.x, thumbRect.y, thumbRect.w, thumbRect.h);
      }
      if (!unlocked) {
        ctx.fillStyle = 'rgba(231, 229, 228, 0.72)';
        ctx.fillRect(thumbRect.x, thumbRect.y, thumbRect.w, thumbRect.h);
      }
      ctx.restore();
      ctx.strokeStyle = unlocked ? PALETTE.ink : '#A8A29E';
      ctx.lineWidth = 2;
      this.strokeRoundRect(ctx, thumbRect.x, thumbRect.y, thumbRect.w, thumbRect.h, 8);

      // Text info
      const tx = thumbRect.x + thumbSize + Math.round(12 * scale);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = unlocked ? PALETTE.coral : '#78716C';
      ctx.font = `800 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.fillText(lvl.subtitle, tx, cardRect.y + Math.round(11 * scale));

      ctx.fillStyle = unlocked ? PALETTE.ink : '#78716C';
      ctx.font = `900 ${this.fs(16, scale, 15)}px ${FONT_STACK}`;
      ctx.fillText(lvl.name, tx, cardRect.y + Math.round(30 * scale));

      const baseHp = lvl.phases && lvl.phases.length > 0 ? lvl.phases[0].hp : lvl.hp;
      const bpTarget = 90 + Math.max(90, Math.round(baseHp * 1.5));
      ctx.fillStyle = unlocked ? PALETTE.textMuted : '#78716C';
      ctx.font = `700 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
      ctx.fillText(
        `护盾 ${lvl.shield} · 目标血压 ${bpTarget}mmHg · ${lvl.durationSec}s`,
        tx,
        cardRect.y + Math.round(54 * scale)
      );

      // Stars & Reward
      const starStr = unlocked
        ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  · 奖励 ${lvl.rewardShards} 碎片`
        : '🔒 通关前一关解锁';
      ctx.fillStyle = unlocked ? PALETTE.sky : '#78716C';
      ctx.font = `800 ${this.fs(12, scale, 11)}px ${MONO_STACK}`;
      ctx.fillText(starStr, tx, cardRect.y + Math.round(76 * scale));

      if (unlocked) {
        core.uiButtons.push({
          id: btnId,
          rect: cardRect,
          action: () => core.startStage(lvl.id),
        });
      }
    }

    ctx.restore();
  }

  private renderTalents(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    const pad = Math.round(14 * scale);
    const headerH = core.layout.safeTop + Math.round(52 * scale);
    this.drawSubpageHeader(ctx, core, stage, scale, '工位摸鱼天赋树', () => core.goToLobby());

    // Shards + Reset bar
    const barY = stage.y + headerH + 6;
    const barH = Math.round(44 * scale);
    this.drawComicCard(ctx, stage.x + pad, barY, stage.w - pad * 2, barH, 9, PALETTE.stickyYellow, PALETTE.ink, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(14 * scale)}px ${MONO_STACK}`;
    ctx.fillText(`✨ 可用碎片: ${core.profile.shards}`, stage.x + pad + 12, barY + barH * 0.5);

    const resetRect: Rect = {
      x: stage.x + stage.w - pad - Math.round(102 * scale),
      y: barY + 6,
      w: Math.round(92 * scale),
      h: barH - 12,
    };
    this.drawButton(
      ctx,
      core,
      'talent_reset',
      resetRect,
      '↺ 一键洗点',
      PALETTE.bgPanel,
      PALETTE.crimson,
      PALETTE.ink,
      scale * 0.9,
      () => core.resetTalents()
    );

    // 3 Columns for the 3 branches
    const colTop = barY + barH + 14;
    const colH = stage.h - (colTop - stage.y) - pad;
    const colGap = Math.round(8 * scale);
    const colW = Math.floor((stage.w - pad * 2 - colGap * 2) / 3);

    TALENT_BRANCHES.forEach((branch, bIdx) => {
      const cx = stage.x + pad + bIdx * (colW + colGap);
      this.drawComicCard(ctx, cx, colTop, colW, colH, 10, PALETTE.bgPanel, PALETTE.ink, 2);

      const branchColor =
        branch.id === 'slacker'
          ? PALETTE.mint
          : branch.id === 'crit_bomb'
            ? PALETTE.coral
            : PALETTE.sky;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = branchColor;
      ctx.font = `900 ${this.fs(13, scale, 12)}px ${FONT_STACK}`;
      ctx.fillText(branch.name, cx + colW * 0.5, colTop + 10);

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = `700 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.fillText(this.truncateText(ctx, branch.tagline, colW - 8), cx + colW * 0.5, colTop + 28);

      const nodes = TALENT_NODES.filter((n) => n.branch === branch.id);
      const nodeStartY = colTop + Math.round(52 * scale);
      const nodeH = Math.floor((colH - Math.round(68 * scale)) / 3) - 10;

      nodes.forEach((node, nIdx) => {
        const ny = nodeStartY + nIdx * (nodeH + 10);
        const nodeRect: Rect = { x: cx + 6, y: ny, w: colW - 12, h: nodeH };
        const owned = core.hasTalent(node.id);
        const canBuy = core.canUnlockTalent(node.id);

        const bg = owned ? '#DCFCE7' : canBuy ? '#FEF9C3' : '#F5F5F4';
        const border = owned ? PALETTE.mint : canBuy ? PALETTE.ink : '#A8A29E';
        this.drawComicCard(ctx, nodeRect.x, nodeRect.y, nodeRect.w, nodeRect.h, 8, bg, border, owned || canBuy ? 2 : 1.5);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
        ctx.fillText(`Lv.${node.level} ${node.name}`, nodeRect.x + nodeRect.w * 0.5, nodeRect.y + 8);

        ctx.fillStyle = PALETTE.textMuted;
        ctx.font = `600 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
        this.drawWrappedText(
          ctx,
          node.description,
          nodeRect.x + nodeRect.w * 0.5,
          nodeRect.y + Math.round(28 * scale),
          nodeRect.w - 10,
          Math.round(14 * scale),
          'center'
        );

        ctx.textBaseline = 'bottom';
        ctx.fillStyle = owned ? '#15803D' : canBuy ? PALETTE.coral : '#78716C';
        ctx.font = `800 ${this.fs(11.5, scale, 11)}px ${MONO_STACK}`;
        ctx.fillText(
          owned ? '✓ 已激活' : `⚡ ${node.cost} 碎片`,
          nodeRect.x + nodeRect.w * 0.5,
          nodeRect.y + nodeRect.h - 8
        );

        core.uiButtons.push({
          id: `talent_${node.id}`,
          rect: nodeRect,
          action: () => core.buyTalent(node.id),
        });
      });
    });
  }

  private renderCodex(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    const pad = Math.round(14 * scale);
    const headerH = core.layout.safeTop + Math.round(52 * scale);
    this.drawSubpageHeader(ctx, core, stage, scale, '奇葩图鉴', () => core.goToLobby());

    // Two Tabs: 核心公式 | 奇葩彩蛋
    const tabY = stage.y + headerH + 6;
    const tabH = Math.round(40 * scale);
    const tabW = Math.round((stage.w - pad * 2 - 10) * 0.5);

    this.drawButton(
      ctx,
      core,
      'tab_formula',
      { x: stage.x + pad, y: tabY, w: tabW, h: tabH },
      '⚡ 词序招式',
      core.codexTab === 'formula' ? PALETTE.coral : PALETTE.bgPanel,
      core.codexTab === 'formula' ? '#FFFFFF' : PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.setCodexTab('formula')
    );

    this.drawButton(
      ctx,
      core,
      'tab_egg',
      { x: stage.x + pad + tabW + 10, y: tabY, w: tabW, h: tabH },
      '✨ 词性共鸣',
      core.codexTab === 'egg' ? PALETTE.stickyYellow : PALETTE.bgPanel,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.setCodexTab('egg')
    );

    const listArea: Rect = {
      x: stage.x + pad,
      y: tabY + tabH + 12,
      w: stage.w - pad * 2,
      h: stage.h - (tabY + tabH + 12 - stage.y) - pad,
    };

    const items = core.getCodexList();
    const cardH = Math.round(112 * scale);
    const gap = Math.round(12 * scale);

    ctx.save();
    ctx.beginPath();
    ctx.rect(listArea.x - 4, listArea.y - 4, listArea.w + 10, listArea.h + 10);
    ctx.clip();

    for (let i = 0; i < items.length; i++) {
      const def = items[i];
      const y = listArea.y + i * (cardH + gap) - core.codexScrollY;
      if (y + cardH < listArea.y - 8 || y > listArea.y + listArea.h + 8) continue;

      const unlocked = core.profile.unlockedCodex.includes(def.id);
      const isHovered = unlocked && core.hoveredButtonId === `codex_${def.id}`;
      const isPressed = unlocked && core.pressedButtonId === `codex_${def.id}`;
      const cardRect: Rect = {
        x: listArea.x,
        y: y + (isPressed ? 2 : isHovered ? -1 : 0),
        w: listArea.w - 4,
        h: cardH,
      };

      const cardBg = !unlocked ? '#E7E5E4' : isHovered ? '#FEF9C3' : PALETTE.bgPanel;
      this.drawComicCard(
        ctx,
        cardRect.x,
        cardRect.y,
        cardRect.w,
        cardRect.h,
        10,
        cardBg,
        unlocked ? PALETTE.ink : '#A8A29E',
        unlocked ? 2.5 : 1.5
      );

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = unlocked ? PALETTE.coral : '#78716C';
      ctx.font = `900 ${Math.round(15 * scale)}px ${FONT_STACK}`;
      ctx.fillText(
        unlocked ? `${def.name} · ${def.recipeText}` : `🔒 未解锁 · ${def.name}`,
        cardRect.x + 12,
        cardRect.y + 10
      );

      ctx.fillStyle = unlocked ? PALETTE.ink : '#78716C';
      ctx.font = `600 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      this.drawWrappedText(
        ctx,
        unlocked ? def.battleEffectText : `解锁线索：${def.unlockHint}`,
        cardRect.x + 12,
        cardRect.y + Math.round(36 * scale),
        cardRect.w - 24,
        Math.round(16 * scale),
        'left'
      );

      ctx.fillStyle = unlocked ? PALETTE.sky : '#78716C';
      ctx.font = `800 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.fillText(
        unlocked ? `▶ 点击重播吐槽：${def.replayQuip}` : '在战斗中拼出对应组合即可解锁',
        cardRect.x + 12,
        cardRect.y + cardRect.h - Math.round(24 * scale)
      );

      if (unlocked) {
        core.uiButtons.push({
          id: `codex_${def.id}`,
          rect: cardRect,
          action: () => core.replayCodexEntry(def),
        });
      }
    }
    ctx.restore();

    // Replay showcase modal overlay
    if (core.replayShowcase) {
      const { formula, timer } = core.replayShowcase;
      ctx.fillStyle = 'rgba(30, 27, 24, 0.55)';
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

      core.uiButtons.push({
        id: 'codex_replay_dismiss',
        rect: stage,
        action: () => {
          core.replayShowcase = null;
        },
      });

      const cx = stage.x + stage.w * 0.5;
      const cy = stage.y + stage.h * 0.46;
      const pulse = 1 + Math.sin(timer * 14) * 0.05;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      const boxW = stage.w - pad * 3;
      const boxH = Math.round(230 * scale);
      this.drawComicCard(ctx, -boxW * 0.5, -boxH * 0.5, boxW, boxH, 14, PALETTE.stickyYellow, PALETTE.ink, 3);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = PALETTE.coral;
      ctx.font = `900 ${Math.round(24 * scale)}px ${FONT_STACK}`;
      ctx.fillText(`⚡ ${formula.name}！`, 0, -Math.round(68 * scale));

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${Math.round(15 * scale)}px ${FONT_STACK}`;
      ctx.fillText(formula.recipeText, 0, -Math.round(32 * scale));

      ctx.fillStyle = PALETTE.textPrimary;
      ctx.font = `700 ${Math.round(13 * scale)}px ${FONT_STACK}`;
      this.drawWrappedText(ctx, formula.replayQuip, 0, Math.round(4 * scale), boxW - 36, Math.round(18 * scale), 'center');
      ctx.restore();

      const shareBtnRect: Rect = {
        x: cx - Math.round(120 * scale),
        y: cy + Math.round(62 * scale),
        w: Math.round(240 * scale),
        h: Math.round(42 * scale),
      };
      this.drawButton(
        ctx,
        core,
        'codex_share_card',
        shareBtnRect,
        '📤 生成金句分享卡片',
        PALETTE.coral,
        '#FFFFFF',
        PALETTE.ink,
        scale,
        () => core.exportCodexShareCard(formula)
      );
    }
  }

  private renderGameplay(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    scale: number
  ): void {
    const {
      topHudRect,
      bossZoneRect,
      arenaRect,
      shredderRect,
      clipRect,
      editorRect,
      fireBtnRect,
      hpBarRect,
      stage,
    } = core.layout;

    // Top HUD Cluster
    this.renderTopHud(ctx, core, topHudRect, scale);

    // Boss Zone
    this.renderBossZone(ctx, core, resources, bossZoneRect, scale);

    // Arena Background (Office Notebook / Whiteboard comic surface)
    this.drawComicCard(
      ctx,
      arenaRect.x,
      arenaRect.y,
      arenaRect.w,
      arenaRect.h,
      12,
      PALETTE.bgPaper,
      core.desperateTimer > 0 ? PALETTE.coral : PALETTE.ink,
      core.desperateTimer > 0 ? 3 : 2.2
    );

    // Notebook ruled lines + left coral margin line
    ctx.save();
    this.clipRoundRect(ctx, arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4, 10);
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.lineWidth = 1;
    for (let y = arenaRect.y + 28; y < arenaRect.y + arenaRect.h - 10; y += 26) {
      ctx.beginPath();
      ctx.moveTo(arenaRect.x + 8, y);
      ctx.lineTo(arenaRect.x + arenaRect.w - 8, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 61, 127, 0.16)';
    ctx.beginPath();
    ctx.moveTo(arenaRect.x + 28, arenaRect.y + 4);
    ctx.lineTo(arenaRect.x + 28, arenaRect.y + arenaRect.h - 4);
    ctx.stroke();

    // Subtle 3-lane vertical dashed guides
    const laneW = (arenaRect.w - 24) / 3;
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.08)';
    ctx.setLineDash([4, 6]);
    for (let l = 1; l <= 2; l++) {
      const lx = arenaRect.x + 12 + l * laneW;
      ctx.beginPath();
      ctx.moveTo(lx, arenaRect.y + 10);
      ctx.lineTo(lx, arenaRect.y + arenaRect.h - 14);
      ctx.stroke();
    }
    ctx.restore();

    // Volley telegraph banner
    if (core.volleyWarningTimer > 0) {
      const vh = Math.max(26, Math.round(26 * scale));
      this.drawComicCard(
        ctx,
        arenaRect.x + 10,
        arenaRect.y + 6,
        arenaRect.w - 20,
        vh,
        6,
        '#FEE2E2',
        PALETTE.crimson,
        2
      );
      ctx.fillStyle = '#991B1B';
      ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `📢 老板连环 @所有人 预警 ${core.volleyWarningTimer.toFixed(1)}s！`,
        arenaRect.x + arenaRect.w * 0.5,
        arenaRect.y + 6 + vh * 0.5
      );
    }

    // Low-HP danger edge vignette inside Arena
    if (core.playerHp > 0 && core.playerHp / core.playerMaxHp <= 0.3) {
      const dangerAlpha = 0.25 + Math.sin(core.totalTime * 8) * 0.15;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${dangerAlpha})`;
      ctx.lineWidth = 6;
      this.strokeRoundRect(ctx, arenaRect.x + 3, arenaRect.y + 3, arenaRect.w - 6, arenaRect.h - 6, 10);
      ctx.restore();
    }

    // Shredder Dropzone
    this.renderShredder(ctx, core, resources, shredderRect, scale);

    // Subtle dashed guide line when dragging an enemy tile toward shredder
    if (core.dragState?.kind === 'enemy') {
      ctx.save();
      ctx.strokeStyle = core.shredderHoverActive ? PALETTE.mint : PALETTE.coral;
      ctx.lineWidth = core.shredderHoverActive ? 3 : 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(core.dragState.x, core.dragState.y);
      ctx.lineTo(shredderRect.x + shredderRect.w * 0.5, shredderRect.y + shredderRect.h * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Stage 2 & Stage 6 Phase 1: Glowing golden tether connecting Shield-Source gold word to Boss shield bar
    if ((core.currentLevel.id === 2 || (core.currentLevel.id === 6 && core.phaseIndex === 0)) && core.bossShield > 0) {
      const portSize = Math.round(bossZoneRect.h - 12);
      const shieldBarCenterX = bossZoneRect.x + 8 + portSize + 10 + (bossZoneRect.w - portSize - 28) * 0.42;
      const shieldBarBottomY = bossZoneRect.y + Math.round(57 * scale);
      for (const tile of core.enemyTiles) {
        if (!tile.isShieldSource) continue;
        const sx = tile.x + tile.w * 0.5;
        const sy = tile.y + 4;
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.lineWidth = 7 * scale;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + shieldBarCenterX) * 0.5, (sy + shieldBarBottomY) * 0.5 - 14 * scale, shieldBarCenterX, shieldBarBottomY);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.orange;
        ctx.lineWidth = 2.6 * scale;
        ctx.setLineDash([8 * scale, 6 * scale]);
        ctx.lineDashOffset = -core.totalTime * 48;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + shieldBarCenterX) * 0.5, (sy + shieldBarBottomY) * 0.5 - 14 * scale, shieldBarCenterX, shieldBarBottomY);
        ctx.stroke();

        // Anchor dot at shield bar
        ctx.setLineDash([]);
        ctx.fillStyle = PALETTE.stickyYellow;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(shieldBarCenterX, shieldBarBottomY, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Enemy Word Tiles (skip tiles currently springing back from failed/invalid drag)
    for (const tile of core.enemyTiles) {
      const isSpringing = this.dragSprings.some((s) => s.kind === 'enemy' && s.tileId === tile.id);
      if (isSpringing) continue;
      const isDragging = core.dragState?.kind === 'enemy' && core.dragState.tileId === tile.id;
      this.renderEnemyTile(ctx, tile, isDragging, core.totalTime, scale, core.currentLevel.id);
    }

    // Projectiles with comic parabolic arc & motion afterimages
    for (const proj of core.projectiles) {
      const arc = Math.sin(proj.progress * Math.PI) * 24 * scale;
      const px = proj.x + (proj.targetX - proj.x) * proj.progress;
      const py = proj.y + (proj.targetY - proj.y) * proj.progress - arc;
      const w = Math.max(88, proj.text.length * 14 * scale);
      const h = Math.round(30 * scale);
      const pColor = this.mapFunnyColor(proj.color);

      for (let t = 3; t >= 1; t--) {
        const tp = Math.max(0, proj.progress - t * 0.065);
        const tArc = Math.sin(tp * Math.PI) * 24 * scale;
        const tx = proj.x + (proj.targetX - proj.x) * tp;
        const ty = proj.y + (proj.targetY - proj.y) * tp - tArc;
        ctx.save();
        ctx.globalAlpha = 0.22 * (4 - t);
        ctx.fillStyle = pColor;
        this.fillRoundRect(ctx, tx - w * 0.45, ty - h * 0.42, w * 0.9, h * 0.84, 8);
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = PALETTE.ink;
      this.fillRoundRect(ctx, px - w * 0.5 + 2, py - h * 0.5 + 3, w, h, 8);
      ctx.fillStyle = pColor;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = (proj.comboChainCount ?? 0) >= 2 ? 2.8 : 2.2;
      this.fillRoundRect(ctx, px - w * 0.5, py - h * 0.5, w, h, 8);
      this.strokeRoundRect(ctx, px - w * 0.5, py - h * 0.5, w, h, 8);

      ctx.fillStyle = proj.isUltimate || (proj.comboChainCount ?? 0) >= 2 ? '#FFFFFF' : PALETTE.ink;
      ctx.font = `900 ${this.fs(14, scale, 12)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(proj.text, px, py);
      ctx.restore();
    }

    // Single sleek Tutorial / Mechanic Lock Strip at top of Arena (never used for formula/cast spam)
    if (core.lastQuipTimer > 0 && core.lastQuipBanner && core.volleyWarningTimer <= 0) {
      const qh = Math.max(26, Math.round(26 * scale));
      this.drawComicCard(ctx, arenaRect.x + 10, arenaRect.y + 6, arenaRect.w - 20, qh, 7, PALETTE.stickyYellow, PALETTE.ink, 1.8);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        this.truncateText(ctx, core.lastQuipBanner, arenaRect.w - 34),
        arenaRect.x + arenaRect.w * 0.5,
        arenaRect.y + 6 + qh * 0.5
      );
    }

    // 6-slot Ammo Clip
    this.renderAmmoClip(ctx, core, clipRect, scale);

    // Madness Editor
    this.renderEditor(ctx, core, editorRect, scale);

    // Bottom Bar: Player HP & Fire Button
    this.renderBottomControls(ctx, core, hpBarRect, fireBtnRect, scale);

    // Stage 1 3-step Forced Tutorial Spotlight & Animated Guide
    if (core.currentLevel.id === 1 && core.stage1Step > 0 && core.state === 'PLAYING') {
      this.renderStage1TutorialOverlay(ctx, core, scale);
    }

    // Stage 2 (shield source cue) & Stage 4/5/6 New Mechanic Tutorial Spotlight
    if ((core.stageMechanicTutorial !== 'none' || core.currentLevel.id === 2) && core.state === 'PLAYING') {
      this.renderStageMechanicTutorialOverlay(ctx, core, scale);
    }

    // Drag Ghost for Clip / Editor tiles
    if (core.dragState && (core.dragState.kind === 'clip' || core.dragState.kind === 'editor')) {
      const tile =
        core.dragState.kind === 'clip'
          ? core.ammoClip[core.dragState.sourceSlot ?? -1]
          : core.editorSlots[core.dragState.sourceSlot ?? -1]?.tile ?? null;
      if (tile) {
        this.drawAmmoTileCard(
          ctx,
          tile,
          {
            x: core.dragState.x - Math.round(30 * scale),
            y: core.dragState.y - Math.round(22 * scale),
            w: Math.round(60 * scale),
            h: Math.round(44 * scale),
          },
          scale,
          true
        );
      }
    }

    // Smooth Physical Spring-Back Animations for Failed/Invalid Drag Releases
    this.renderDragSpringReturns(ctx, core, scale);

    // Funny Comic Semantic Visual Feedback Layer (Glitch, Shield Shatter, Rebound, Time Slow, Overdrive)
    this.renderSemanticFeedbackLayer(ctx, core, arenaRect, bossZoneRect, stage, scale);

    // Particles & Floating Crit Damage Callouts (always crisp & legible above overlays)
    this.renderParticlesAndCallouts(ctx, core, scale);

    // Overdrive cheerful comic border
    if (core.overdriveTimer > 0) {
      ctx.strokeStyle = PALETTE.coral;
      ctx.lineWidth = 5;
      ctx.strokeRect(stage.x + 2, stage.y + 2, stage.w - 4, stage.h - 4);
    }
  }

  private enqueueSemanticCommandEffect(
    cmd: {
      type: SemanticRenderCommandType;
      color: string;
      label: string;
      durationSec: number;
      intensity: number;
      origin?: 'boss' | 'arena' | 'shield';
      x?: number;
      y?: number;
    },
    core: GameCore
  ): void {
    const { bossZoneRect, arenaRect } = core.layout;
    const fColor = this.mapFunnyColor(cmd.color);

    if (cmd.type === SemanticRenderCommandType.SHIELD_SHATTER) {
      const cx =
        cmd.x ??
        (cmd.origin === 'shield'
          ? arenaRect.x + arenaRect.w * 0.5
          : bossZoneRect.x + bossZoneRect.w * 0.5);
      const cy =
        cmd.y ??
        (cmd.origin === 'shield'
          ? arenaRect.y + arenaRect.h - 14
          : bossZoneRect.y + bossZoneRect.h * 0.52);

      const shardCount = cmd.intensity > 1.2 ? 16 : 12;
      const shards: ShieldShard[] = [];
      for (let i = 0; i < shardCount; i++) {
        const ang = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.45;
        const speed = (110 + Math.random() * 190) * Math.max(0.9, cmd.intensity);
        const sSize = 7 + Math.random() * 9;
        shards.push({
          x: cx + Math.cos(ang) * 8,
          y: cy + Math.sin(ang) * 8,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 65,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 16,
          size: sSize,
          color: i % 3 === 0 ? PALETTE.stickyYellow : i % 3 === 1 ? fColor : '#FFFFFF',
          pts: [
            { x: -sSize * 0.6, y: -sSize * 0.4 },
            { x: sSize * 0.5, y: -sSize * 0.55 },
            { x: sSize * 0.7, y: sSize * 0.35 },
            { x: -sSize * 0.3, y: sSize * 0.6 },
          ],
        });
      }
      const cracks = Array.from({ length: 7 }, (_, i) => (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.3);
      this.shatters.push({
        x: cx,
        y: cy,
        color: fColor,
        label: cmd.label,
        age: 0,
        duration: Math.max(0.75, cmd.durationSec),
        intensity: cmd.intensity,
        shards,
        cracks,
      });
    } else if (cmd.type === SemanticRenderCommandType.SHIELD_HIT) {
      this.shieldHits.push({
        x: cmd.x ?? bossZoneRect.x + bossZoneRect.w * 0.62,
        y: cmd.y ?? bossZoneRect.y + bossZoneRect.h * 0.54,
        color: fColor,
        age: 0,
        duration: Math.max(0.32, cmd.durationSec),
        intensity: cmd.intensity,
      });
    } else if (cmd.type === SemanticRenderCommandType.REFLECT_BOUNCE) {
      this.rebounds.push({
        x: cmd.x ?? arenaRect.x + arenaRect.w * 0.5,
        y: cmd.y ?? arenaRect.y + arenaRect.h - 14,
        color: fColor,
        label: cmd.label,
        age: 0,
        duration: Math.max(0.55, cmd.durationSec),
      });
    } else if (
      cmd.type === SemanticRenderCommandType.OVERDRIVE_NUKE ||
      cmd.type === SemanticRenderCommandType.BACKLASH_BURST
    ) {
      this.overdriveBursts.push({
        color: fColor,
        label: cmd.label,
        age: 0,
        duration: Math.max(0.65, cmd.durationSec),
        intensity: cmd.intensity,
      });
    } else if (cmd.type === SemanticRenderCommandType.SHIELD_HEAL) {
      this.healAuras.push({
        age: 0,
        duration: Math.max(1.1, cmd.durationSec),
        color: PALETTE.mint,
      });
    }
  }

  private enqueueDragSpring(ev: DragSpringEvent): void {
    // Replace any existing spring for the same tile
    this.dragSprings = this.dragSprings.filter(
      (s) => !(s.kind === ev.kind && s.tileId === ev.tileId)
    );
    this.dragSprings.push({
      kind: ev.kind,
      tileId: ev.tileId,
      slotIndex: ev.slotIndex,
      x: ev.fromX,
      y: ev.fromY,
      vx: 0,
      vy: 0,
      targetX: ev.toX,
      targetY: ev.toY,
      w: ev.w,
      h: ev.h,
      age: 0,
      maxAge: 0.65,
      ammoTile: ev.ammoTile,
    });
  }

  private updateVisualFeedbackEffects(dt: number, core: GameCore): void {
    // Sub-stepped damped harmonic spring physics for failed/invalid drag releases
    const steps = 2;
    const subDt = dt / steps;
    const stiffness = 440;
    const damping = 22;

    for (let i = this.dragSprings.length - 1; i >= 0; i--) {
      const sp = this.dragSprings[i];
      if (sp.kind === 'enemy') {
        const liveTile = core.enemyTiles.find((t) => t.id === sp.tileId);
        if (!liveTile) {
          this.dragSprings.splice(i, 1);
          continue;
        }
        sp.targetX = liveTile.x;
        sp.targetY = liveTile.y;
      } else if (sp.kind === 'clip' && sp.slotIndex !== undefined) {
        const sr = core.clipSlotRects[sp.slotIndex];
        if (sr) {
          sp.targetX = sr.x;
          sp.targetY = sr.y;
          sp.w = sr.w;
          sp.h = sr.h;
        }
      } else if (sp.kind === 'editor' && sp.slotIndex !== undefined) {
        const sr = core.editorSlotRects[sp.slotIndex];
        if (sr) {
          sp.targetX = sr.x;
          sp.targetY = sr.y;
          sp.w = sr.w;
          sp.h = sr.h;
        }
      }

      for (let s = 0; s < steps; s++) {
        const dx = sp.targetX - sp.x;
        const dy = sp.targetY - sp.y;
        const ax = dx * stiffness - sp.vx * damping;
        const ay = dy * stiffness - sp.vy * damping;
        sp.vx += ax * subDt;
        sp.vy += ay * subDt;
        sp.x += sp.vx * subDt;
        sp.y += sp.vy * subDt;
      }
      sp.age += dt;

      const distRemaining = Math.hypot(sp.targetX - sp.x, sp.targetY - sp.y);
      const speed = Math.hypot(sp.vx, sp.vy);
      if (sp.age >= sp.maxAge || (distRemaining < 0.8 && speed < 18)) {
        if (sp.kind === 'clip' && sp.slotIndex !== undefined) {
          const t = core.ammoClip[sp.slotIndex];
          if (t && t.id === sp.tileId) t.popAnim = Math.max(t.popAnim, 0.45);
        } else if (sp.kind === 'editor' && sp.slotIndex !== undefined) {
          const t = core.editorSlots[sp.slotIndex]?.tile;
          if (t && t.id === sp.tileId) t.popAnim = Math.max(t.popAnim, 0.45);
        }
        this.dragSprings.splice(i, 1);
      }
    }

    for (let i = this.shatters.length - 1; i >= 0; i--) {
      const sh = this.shatters[i];
      sh.age += dt;
      for (const s of sh.shards) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 380 * dt;
        s.rot += s.vRot * dt;
      }
      if (sh.age >= sh.duration) {
        this.shatters.splice(i, 1);
      }
    }

    for (let i = this.shieldHits.length - 1; i >= 0; i--) {
      this.shieldHits[i].age += dt;
      if (this.shieldHits[i].age >= this.shieldHits[i].duration) {
        this.shieldHits.splice(i, 1);
      }
    }

    for (let i = this.rebounds.length - 1; i >= 0; i--) {
      this.rebounds[i].age += dt;
      if (this.rebounds[i].age >= this.rebounds[i].duration) {
        this.rebounds.splice(i, 1);
      }
    }

    for (let i = this.overdriveBursts.length - 1; i >= 0; i--) {
      this.overdriveBursts[i].age += dt;
      if (this.overdriveBursts[i].age >= this.overdriveBursts[i].duration) {
        this.overdriveBursts.splice(i, 1);
      }
    }

    for (let i = this.healAuras.length - 1; i >= 0; i--) {
      this.healAuras[i].age += dt;
      if (this.healAuras[i].age >= this.healAuras[i].duration) {
        this.healAuras.splice(i, 1);
      }
    }
  }

  private renderDragSpringReturns(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    scale: number
  ): void {
    for (const sp of this.dragSprings) {
      const dist = Math.hypot(sp.targetX - sp.x, sp.targetY - sp.y);
      const tilt = Math.max(-0.18, Math.min(0.18, sp.vx * 0.00032));
      const popScale = 1 + Math.min(0.12, dist / 240);

      // Subtle elastic snap-back guide tether
      if (dist > 6) {
        ctx.save();
        ctx.strokeStyle = PALETTE.coral;
        ctx.globalAlpha = Math.min(0.55, dist / 140);
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sp.x + sp.w * 0.5, sp.y + sp.h * 0.5);
        ctx.lineTo(sp.targetX + sp.w * 0.5, sp.targetY + sp.h * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      if (sp.kind === 'enemy') {
        const liveTile = core.enemyTiles.find((t) => t.id === sp.tileId);
        if (!liveTile) continue;
        const springTile: EnemyTile = {
          ...liveTile,
          x: sp.x,
          y: sp.y,
          rotation: liveTile.rotation + tilt,
        };
        ctx.save();
        ctx.translate(sp.x + sp.w * 0.5, sp.y + sp.h * 0.5);
        ctx.scale(popScale, popScale);
        ctx.translate(-(sp.x + sp.w * 0.5), -(sp.y + sp.h * 0.5));
        this.renderEnemyTile(ctx, springTile, false, core.totalTime, scale);
        ctx.restore();
      } else if (sp.ammoTile) {
        ctx.save();
        ctx.translate(sp.x + sp.w * 0.5, sp.y + sp.h * 0.5);
        ctx.rotate(tilt);
        ctx.scale(popScale, popScale);
        this.drawAmmoTileCard(
          ctx,
          sp.ammoTile,
          { x: -sp.w * 0.5, y: -sp.h * 0.5, w: sp.w, h: sp.h },
          scale * (sp.kind === 'editor' && core.editorSlots.length >= 7 ? 0.88 : 1),
          true
        );
        ctx.restore();
      }
    }
  }

  private renderSemanticFeedbackLayer(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    arenaRect: Rect,
    bossZoneRect: Rect,
    stage: Rect,
    scale: number
  ): void {
    // 1. Time-Slow Field (Playful purple snail/clock ripples)
    if (core.timeSlowScreenTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(139, 92, 246, 0.1)';
      ctx.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);

      const cx = arenaRect.x + arenaRect.w * 0.5;
      const cy = arenaRect.y + arenaRect.h * 0.5;
      for (let r = 0; r < 2; r++) {
        const ringP = ((core.totalTime * 0.55 + r * 0.5) % 1);
        ctx.strokeStyle = `rgba(139, 92, 246, ${(1 - ringP) * 0.35})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, (20 + ringP * 130) * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = `900 ${Math.round(13 * scale)}px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(109, 40, 217, 0.52)';
      ctx.textAlign = 'center';
      for (let i = 0; i < 4; i++) {
        const bx = arenaRect.x + 42 + ((i * 85 + core.totalTime * 16) % (arenaRect.w - 84));
        const by = arenaRect.y + 34 + ((i * 52) % (arenaRect.h - 70));
        ctx.fillText(i % 2 === 0 ? '🐌 摸鱼减速' : '💤 明天再说', bx, by);
      }
      ctx.restore();
    }

    // 2. Cozy Shield Heal Aura (带薪拉屎 / 冰美式续命)
    for (const aura of this.healAuras) {
      const p = aura.age / aura.duration;
      const alpha = Math.max(0, 1 - p);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = PALETTE.mint;
      ctx.lineWidth = 4;
      this.strokeRoundRect(ctx, arenaRect.x + 4, arenaRect.y + 4, arenaRect.w - 8, arenaRect.h - 8, 12);

      ctx.font = `900 ${Math.round(14 * scale)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 5; i++) {
        const hx = arenaRect.x + 36 + ((i * 78) % (arenaRect.w - 72));
        const hy = arenaRect.y + arenaRect.h - 24 - p * (90 + (i % 3) * 28);
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.ink;
        ctx.strokeText('💚 +HP', hx, hy);
        ctx.fillStyle = PALETTE.mint;
        ctx.fillText('💚 +HP', hx, hy);
      }
      ctx.restore();
    }

    // 3. Bouncy Comic Shield / Reflect Barrier + Vibration on Hit/Bounce
    if (core.reflectShieldTimer > 0 || core.playerShieldTimer > 0) {
      const isReflect = core.reflectShieldTimer > 0;
      const barrierVibe = this.rebounds.length > 0 ? Math.sin(core.totalTime * 72) * 3.5 : 0;
      const shieldColor = this.rebounds.length > 0 ? PALETTE.stickyYellow : isReflect ? PALETTE.coral : PALETTE.mint;
      const yLine = arenaRect.y + arenaRect.h - 10 + barrierVibe;
      const pulse = 0.78 + Math.sin(core.totalTime * 11) * 0.18;

      ctx.save();
      // Soft comic dome fill under barrier
      const domeGrad = ctx.createLinearGradient(0, yLine - 28 * scale, 0, yLine + 6);
      domeGrad.addColorStop(0, isReflect ? 'rgba(255, 61, 127, 0)' : 'rgba(34, 197, 94, 0)');
      domeGrad.addColorStop(1, isReflect ? 'rgba(255, 61, 127, 0.24)' : 'rgba(34, 197, 94, 0.22)');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.moveTo(arenaRect.x + 12, yLine);
      ctx.quadraticCurveTo(
        arenaRect.x + arenaRect.w * 0.5,
        yLine - Math.round(28 * scale),
        arenaRect.x + arenaRect.w - 12,
        yLine
      );
      ctx.lineTo(arenaRect.x + arenaRect.w - 12, arenaRect.y + arenaRect.h);
      ctx.lineTo(arenaRect.x + 12, arenaRect.y + arenaRect.h);
      ctx.closePath();
      ctx.fill();

      // Bold comic ink + glowing spring arc
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 6.5;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.moveTo(arenaRect.x + 12, yLine);
      ctx.quadraticCurveTo(
        arenaRect.x + arenaRect.w * 0.5,
        yLine - Math.round(24 * scale),
        arenaRect.x + arenaRect.w - 12,
        yLine
      );
      ctx.stroke();

      ctx.strokeStyle = shieldColor;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Segmented energy notches along arc
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -core.totalTime * 36;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 1;
      const badgeW = Math.round(178 * scale);
      const badgeH = Math.round(22 * scale);
      const bx = arenaRect.x + arenaRect.w - badgeW - 10;
      const by = arenaRect.y + arenaRect.h - badgeH - 14 + barrierVibe * 0.6;
      this.drawComicCard(ctx, bx, by, badgeW, badgeH, 7, shieldColor, PALETTE.ink, 2);

      ctx.fillStyle = this.rebounds.length > 0 ? PALETTE.ink : '#FFFFFF';
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shieldText = isReflect
        ? `🛡️ 反弹盾 ${core.reflectShieldTimer.toFixed(1)}s`
        : `🚽 带薪护盾 ${core.playerShieldTimer.toFixed(1)}s`;
      ctx.fillText(shieldText, bx + badgeW * 0.5, by + badgeH * 0.5);
      ctx.restore();
    }

    // Shield hit shockwaves & vibrating energy arcs on Boss shield bar impact
    for (const hit of this.shieldHits) {
      const p = hit.age / hit.duration;
      const alpha = Math.max(0, 1 - p);
      const vibeX = Math.sin(core.totalTime * 90 + hit.x) * 4.5 * (1 - p) * hit.intensity;
      const vibeY = Math.cos(core.totalTime * 76 + hit.y) * 2.5 * (1 - p) * hit.intensity;
      const hx = hit.x + vibeX;
      const hy = hit.y + vibeY;
      ctx.save();
      ctx.globalAlpha = alpha;

      // Primary impact ring
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(hx, hy, (10 + p * 44 * hit.intensity) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p < 0.25 ? '#FFFFFF' : hit.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Secondary vibrating shield crackle arcs
      for (let a = 0; a < 3; a++) {
        const startA = a * ((Math.PI * 2) / 3) + p * 1.2;
        const rArc = (16 + p * 26 * hit.intensity) * scale;
        ctx.strokeStyle = a % 2 === 0 ? PALETTE.stickyYellow : hit.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, rArc, startA, startA + 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rebound shockwaves when reflect shield bounces an oppression word (visual arcs only, no stacked text)
    for (const rb of this.rebounds) {
      const p = rb.age / rb.duration;
      const alpha = Math.max(0, 1 - p);
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let ring = 0; ring < 2; ring++) {
        const rp = Math.max(0, p - ring * 0.14);
        ctx.strokeStyle = ring === 0 ? PALETTE.ink : rb.color;
        ctx.lineWidth = ring === 0 ? 5 : 3;
        ctx.beginPath();
        ctx.arc(rb.x, rb.y, (14 + rp * 78) * scale, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Physics-Driven Comic Shield Shatter Animation (SHIELD_SHATTER)
    for (const sh of this.shatters) {
      const p = Math.min(1, sh.age / sh.duration);
      const alpha = Math.max(0, 1 - Math.pow(p, 1.5));

      ctx.save();
      ctx.globalAlpha = alpha;

      // Spiky starburst shockwave
      this.drawStarburstPolygon(
        ctx,
        sh.x,
        sh.y,
        (22 + p * 74) * scale,
        (12 + p * 42) * scale,
        10,
        p * 0.4,
        p < 0.28 ? '#FFFFFF' : sh.color,
        PALETTE.ink,
        2.5
      );

      // Zigzag comic crack lines radiating from shatter center
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.6;
      for (const ang of sh.cracks) {
        const len = (24 + p * 52) * scale;
        const midR = len * 0.52;
        const mx = sh.x + Math.cos(ang + 0.16) * midR;
        const my = sh.y + Math.sin(ang + 0.16) * midR;
        const ex = sh.x + Math.cos(ang) * len;
        const ey = sh.y + Math.sin(ang) * len;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }

      // Flying rotating polygonal shield shards
      for (const s of sh.shards) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        s.pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x * scale, pt.y * scale);
          else ctx.lineTo(pt.x * scale, pt.y * scale);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Only show shatter headline during final Boss blowout, never during regular combat hits
      if (sh.label && core.state === 'BOSS_BLOWOUT') {
        const popS = p < 0.18 ? 0.7 + (p / 0.18) * 0.5 : 1.2 - p * 0.15;
        ctx.save();
        ctx.translate(sh.x, sh.y - Math.round(16 * scale) - p * 22);
        ctx.scale(popS, popS);
        ctx.font = `900 ${this.fs(16, scale, 14)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = PALETTE.ink;
        ctx.strokeText(sh.label, 0, 0);
        ctx.fillStyle = PALETTE.stickyYellow;
        ctx.fillText(sh.label, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Full-Screen Pop-Art Comic Glitch Layer (已读+乱回+？ / 黑话+标点 / 阴阳反问)
    if (core.glitchScreenTimer > 0) {
      ctx.save();
      const intensity = Math.min(1, core.glitchScreenTimer / 0.9);
      const t = core.totalTime * 26;
      const glyphs = ['已读乱回!', '啊对对对', '▓▒░404', '啥维度?', '※§╬', '底层逻辑?!'];

      ctx.beginPath();
      ctx.rect(stage.x, stage.y, stage.w, stage.h);
      ctx.clip();

      // Full-screen faint CRT scanline sweep
      ctx.fillStyle = `rgba(14, 165, 233, ${0.06 * intensity})`;
      for (let sy = stage.y; sy < stage.y + stage.h; sy += Math.round(12 * scale)) {
        const scanOffset = ((sy + Math.floor(t * 8)) % 24) < 12 ? 0 : 1;
        if (scanOffset === 0) {
          ctx.fillRect(stage.x, sy, stage.w, 2);
        }
      }

      // Full-screen chromatic RGB/CMY horizontal tear bands
      for (let i = 0; i < 11; i++) {
        const gy = stage.y + ((Math.sin(t * 0.85 + i * 2.3) * 0.5 + 0.5) * (stage.h - 14));
        const gh = 3 + ((i * 5) % 10);
        const gxOffset = Math.sin(t * 1.15 + i * 2.1) * 24;
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(14, 165, 233, ${0.24 * intensity})`
            : i % 3 === 1
              ? `rgba(255, 61, 127, ${0.22 * intensity})`
              : `rgba(255, 230, 0, ${0.26 * intensity})`;
        ctx.fillRect(stage.x + gxOffset, gy, stage.w, gh);
      }

      // Full-screen RGB chromatic edge flicker
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(14, 165, 233, ${0.55 * intensity})`;
      ctx.strokeRect(stage.x + 2, stage.y + 2, stage.w - 4, stage.h - 4);
      ctx.strokeStyle = `rgba(255, 61, 127, ${0.48 * intensity})`;
      ctx.strokeRect(stage.x + 5, stage.y + 4, stage.w - 10, stage.h - 8);

      // Pixelated static glitch corruption blocks across stage
      for (let k = 0; k < 14; k++) {
        const px = stage.x + ((Math.sin(t * 1.3 + k * 4.3) * 0.5 + 0.5) * (stage.w - 22));
        const py = stage.y + ((Math.cos(t * 1.7 + k * 3.9) * 0.5 + 0.5) * (stage.h - 14));
        ctx.fillStyle =
          k % 3 === 0
            ? `rgba(30, 27, 24, ${0.3 * intensity})`
            : k % 3 === 1
              ? `rgba(14, 165, 233, ${0.42 * intensity})`
              : `rgba(255, 61, 127, ${0.38 * intensity})`;
        ctx.fillRect(px, py, 12 + (k % 4) * 7, 4 + (k % 2) * 3);
      }

      // Dual chromatic aberration meme glyphs inside Boss & Arena zones
      const glitchZones = [bossZoneRect, arenaRect];
      ctx.font = `900 ${Math.round(13 * scale)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const zone of glitchZones) {
        for (let j = 0; j < 4; j++) {
          const tx = zone.x + 42 + ((Math.cos(t * 0.35 + j * 2.1) * 0.5 + 0.5) * (zone.w - 84));
          const ty = zone.y + 20 + ((Math.sin(t * 0.45 + j * 1.7) * 0.5 + 0.5) * (zone.h - 40));
          const label = glyphs[(Math.floor(t * 0.5) + j) % glyphs.length];
          const shift = Math.sin(t * 2 + j) * 4;

          ctx.fillStyle = `rgba(14, 165, 233, ${0.88 * intensity})`;
          ctx.fillText(label, tx - shift, ty);
          ctx.fillStyle = `rgba(255, 61, 127, ${0.88 * intensity})`;
          ctx.fillText(label, tx + shift, ty + 1);

          ctx.lineWidth = 3;
          ctx.strokeStyle = PALETTE.ink;
          ctx.strokeText(label, tx, ty);
          ctx.fillStyle = j % 2 === 0 ? PALETTE.stickyYellow : '#FFFFFF';
          ctx.fillText(label, tx, ty);
        }
      }

      // Corner 404 Signal Loss Stamp inside Boss Zone
      const stampW = Math.max(156, Math.round(158 * scale));
      const stampH = Math.max(22, Math.round(22 * scale));
      const sx = bossZoneRect.x + bossZoneRect.w - stampW - 8 + Math.sin(t * 3) * 2.5;
      const sy = bossZoneRect.y + 6;
      this.drawComicCard(ctx, sx, sy, stampW, stampH, 5, PALETTE.ink, PALETTE.sky, 1.8);
      ctx.fillStyle = PALETTE.stickyYellow;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📡 SIGNAL 404 · 全屏乱码', sx + stampW * 0.5, sy + stampH * 0.5);

      ctx.restore();
    }

    // 6. Overdrive & Easter Egg Radial Comic Speed-Lines
    for (const ob of this.overdriveBursts) {
      const p = ob.age / ob.duration;
      const alpha = Math.max(0, 1 - p);
      const cx = stage.x + stage.w * 0.5;
      const cy = arenaRect.y + arenaRect.h * 0.35;
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      const rays = ob.intensity > 1.15 ? 18 : 12;
      for (let i = 0; i < rays; i++) {
        const ang = (Math.PI * 2 * i) / rays + p * 0.35;
        const rIn = (45 + p * 60) * scale;
        const rOut = (190 + p * 120) * scale;
        ctx.strokeStyle = i % 2 === 0 ? ob.color : PALETTE.stickyYellow;
        ctx.lineWidth = (ob.intensity > 1.15 ? 4 : 2.5) * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. Semantic Backlash Edge Flash (clean border pulse without overlapping center text banners)
    if (core.backlashFlashTimer > 0) {
      const alpha = Math.min(1, core.backlashFlashTimer / 0.45);
      const flashColor = this.mapFunnyColor(core.backlashFlashColor);
      ctx.save();
      ctx.strokeStyle = flashColor;
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = 4.5;
      this.strokeRoundRect(ctx, arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4, 12);
      ctx.restore();
    }

    // 8. Boss Signature Comedy Performances & Weakness Visuals
    this.renderBossComedyPerformances(ctx, core, bossZoneRect, arenaRect, stage, scale);
  }

  private renderBossComedyPerformances(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    bossZoneRect: Rect,
    arenaRect: Rect,
    stage: Rect,
    scale: number
  ): void {
    const portSize = Math.round(bossZoneRect.h - 14);
    const bossCx = bossZoneRect.x + 8 + portSize * 0.5;
    const bossCy = bossZoneRect.y + 7 + portSize * 0.5;

    // A. 带薪如厕盾：屏幕边缘“卫生间反锁 / 信号格归零”遮罩 + Boss 气急败坏敲门演出
    if (core.playerShieldTimer > 0) {
      const knock = core.toiletKnockAnim;
      const doorShakeX = knock > 0 ? Math.sin(core.totalTime * 92) * 5.5 * knock : 0;
      const doorShakeY = knock > 0 ? Math.cos(core.totalTime * 74) * 3.0 * knock : 0;

      ctx.save();
      // Ceramic bathroom tile frame border around arena edges (center remains clear)
      const tileBand = Math.round(10 * scale);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3.2;
      ctx.strokeRect(
        arenaRect.x + tileBand * 0.5,
        arenaRect.y + tileBand * 0.5,
        arenaRect.w - tileBand,
        arenaRect.h - tileBand
      );
      ctx.strokeStyle = 'rgba(132, 204, 22, 0.72)';
      ctx.lineWidth = tileBand;
      ctx.strokeRect(
        arenaRect.x + tileBand * 0.5,
        arenaRect.y + tileBand * 0.5,
        arenaRect.w - tileBand,
        arenaRect.h - tileBand
      );

      // Subtle grout notches along top/bottom stall edges
      ctx.strokeStyle = 'rgba(30, 27, 24, 0.28)';
      ctx.lineWidth = 1.2;
      for (let gx = arenaRect.x + 20; gx < arenaRect.x + arenaRect.w - 16; gx += Math.round(22 * scale)) {
        ctx.beginPath();
        ctx.moveTo(gx, arenaRect.y);
        ctx.lineTo(gx, arenaRect.y + tileBand);
        ctx.moveTo(gx, arenaRect.y + arenaRect.h - tileBand);
        ctx.lineTo(gx, arenaRect.y + arenaRect.h);
        ctx.stroke();
      }

      // Top-left edge badge: 信号格归零 (0 bars)
      const sigW = Math.max(114, Math.round(114 * scale));
      const sigH = Math.max(24, Math.round(24 * scale));
      const sigX = arenaRect.x + 10;
      const sigY = arenaRect.y + 8;
      this.drawComicCard(ctx, sigX, sigY, sigW, sigH, 5, PALETTE.ink, PALETTE.stickyYellow, 1.8);
      // Draw 4 empty signal bars + red slash
      for (let b = 0; b < 4; b++) {
        const bx = sigX + 7 + b * Math.round(4.5 * scale);
        const bh = Math.round((4 + b * 2.5) * scale);
        const by = sigY + sigH - 5 - bh;
        ctx.fillStyle = '#57534E';
        ctx.fillRect(bx, by, Math.round(3 * scale), bh);
      }
      ctx.strokeStyle = PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sigX + 6, sigY + sigH - 4);
      ctx.lineTo(sigX + 24, sigY + 5);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${MONO_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('0格 无服务', sigX + Math.round(29 * scale), sigY + sigH * 0.5 + 0.5);

      // Top-center locked stall bolt & "有人 IN USE" plaque (shakes when Boss knocks!)
      const lockW = Math.max(176, Math.round(176 * scale));
      const lockH = Math.max(26, Math.round(26 * scale));
      const lockX = arenaRect.x + (arenaRect.w - lockW) * 0.5 + doorShakeX;
      const lockY = arenaRect.y - Math.round(6 * scale) + doorShakeY;
      this.drawComicCard(
        ctx,
        lockX,
        lockY,
        lockW,
        lockH,
        6,
        knock > 0.35 ? PALETTE.stickyYellow : '#FEF2F2',
        PALETTE.ink,
        2.2
      );
      ctx.fillStyle = PALETTE.crimson;
      ctx.beginPath();
      ctx.arc(lockX + 12, lockY + lockH * 0.5, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(
        `🔒 门已反锁 · 有人 (${core.playerShieldTimer.toFixed(1)}s)`,
        lockX + lockW * 0.5 + 5,
        lockY + lockH * 0.5 + 0.5
      );

      // Boss furiously knocking on the locked stall door!
      if (knock > 0.08) {
        const kx = arenaRect.x + arenaRect.w * 0.5 + doorShakeX;
        const ky = arenaRect.y + Math.round(26 * scale);
        this.drawStarburstPolygon(
          ctx,
          kx,
          ky,
          (22 + knock * 10) * scale,
          (12 + knock * 5) * scale,
          7,
          knock * 0.5,
          PALETTE.stickyYellow,
          PALETTE.ink,
          2
        );
        ctx.font = `900 ${Math.round(12 * scale)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = PALETTE.ink;
        const knockLine = '👊 咚咚咚！快出来开会!!';
        ctx.strokeText(knockLine, kx, ky);
        ctx.fillStyle = PALETTE.coral;
        ctx.fillText(knockLine, kx, ky);
      }
      ctx.restore();
    }

    // B. 甩锅归你弹：隔壁部门背锅侠登场 + 虚空踢黑锅演出 + Boss 露破绽
    if (core.bossBlameAllyTimer > 0) {
      const allyW = Math.max(126, Math.round(126 * scale));
      const allyH = Math.max(58, Math.round(58 * scale));
      const allyX = arenaRect.x + arenaRect.w - allyW - 10;
      const allyY = arenaRect.y + (core.playerShieldTimer > 0 ? Math.round(34 * scale) : Math.round(8 * scale));
      const allyCx = allyX + allyW * 0.5;
      const allyCy = allyY + allyH * 0.5;

      const t = core.totalTime * 4.2;
      const ping = Math.sin(t); // -1..1 oscillating between Boss and Ally
      const u = ping * 0.5 + 0.5; // 0 = Boss, 1 = Ally
      const potX = bossCx + (allyCx - bossCx) * u;
      const potY = bossCy + (allyCy - bossCy) * u - Math.sin(u * Math.PI) * 34 * scale;

      ctx.save();
      // Dashed kick trajectory arc
      ctx.strokeStyle = PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(bossCx + 12, bossCy + 8);
      ctx.quadraticCurveTo((bossCx + allyCx) * 0.5, bossCy - 24 * scale, allyCx - 12, allyCy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scapegoat Ally Sticky Card ("隔壁部门背锅侠")
      const allyBob = Math.sin(t * 2) * 2.5;
      this.drawComicCard(ctx, allyX, allyY + allyBob, allyW, allyH, 8, '#FEE2E2', PALETTE.ink, 2.2);

      // Cute mini doodle face with pot helmet on left of ally card
      const faceX = allyX + Math.round(18 * scale);
      const faceY = allyY + allyBob + allyH * 0.5 + 3;
      ctx.fillStyle = PALETTE.stickyYellow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(faceX, faceY, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Panicked eyes & open mouth
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(faceX - 3.5, faceY - 2, 1.6, 0, Math.PI * 2);
      ctx.arc(faceX + 3.5, faceY - 2, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(faceX, faceY + 4, 2.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.crimson;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.fillText('隔壁背锅侠', allyX + Math.round(33 * scale), allyY + allyBob + 6);

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      const banter = u > 0.5 ? '“不是我! 弹回!”' : '“这锅归你们!”';
      ctx.fillText(banter, allyX + Math.round(33 * scale), allyY + allyBob + Math.round(22 * scale));

      ctx.fillStyle = PALETTE.orange;
      ctx.font = `900 ${this.fs(10.5, scale, 11)}px ${MONO_STACK}`;
      ctx.fillText(`内讧 ${core.bossBlameAllyTimer.toFixed(1)}s`, allyX + Math.round(33 * scale), allyY + allyBob + Math.round(39 * scale));

      // Flying Black Pot ("🍳 黑锅") bouncing back & forth
      ctx.save();
      ctx.translate(potX, potY);
      ctx.rotate(t * 2.4);
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(13, 13 * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.stickyYellow;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('黑锅', 0, 0.5);
      ctx.restore();

      // Boss Weakness Exposed Tag
      const wTagW = Math.max(110, Math.round(112 * scale));
      const wTagH = Math.max(20, Math.round(20 * scale));
      const wTagX = bossZoneRect.x + 8;
      const wTagY = bossZoneRect.y + bossZoneRect.h - wTagH - 4;
      this.drawComicCard(ctx, wTagX, wTagY, wTagW, wTagH, 4, PALETTE.crimson, PALETTE.ink, 1.6);
      ctx.fillStyle = PALETTE.stickyYellow;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎯 露破绽 +25%伤', wTagX + wTagW * 0.5, wTagY + wTagH * 0.5);
      ctx.restore();
    }

    // C. 已读乱回术：Boss 头顶巨大“对方正在输入中…”反复闪断气泡（3秒自我怀疑无法出招）
    if (core.bossTypingDoubtTimer > 0) {
      const flickerSlot = Math.floor(core.totalTime * 6.5) % 6;
      const isCutOff = flickerSlot === 3;
      const isRetracting = flickerSlot === 4;
      const dotCount = (Math.floor(core.totalTime * 4.5) % 3) + 1;
      const dots = '.'.repeat(dotCount);

      const mainMsg = isCutOff
        ? '💬 对方正在输入'
        : isRetracting
          ? '💬 对方又全删了…'
          : `💬 对方正在输入中${dots}`;

      const bw = Math.min(stage.w - 28, Math.round(244 * scale));
      const bh = Math.round(44 * scale);
      const bx = Math.min(
        stage.x + stage.w - bw - 10,
        Math.max(stage.x + 10, bossCx + Math.round(12 * scale))
      );
      const by = Math.max(stage.y + 4, bossZoneRect.y - Math.round(10 * scale));
      const jitterX = isCutOff ? (Math.random() - 0.5) * 6 : 0;

      ctx.save();
      ctx.globalAlpha = isCutOff ? 0.55 : 0.98;

      // Speech pointer pointing down-left toward Boss portrait
      ctx.fillStyle = isCutOff ? '#E0F2FE' : PALETTE.stickyYellow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx + 18 + jitterX, by + bh - 2);
      ctx.lineTo(bossCx + 6, bossCy - Math.round(8 * scale));
      ctx.lineTo(bx + 36 + jitterX, by + bh - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      this.drawComicCard(
        ctx,
        bx + jitterX,
        by,
        bw,
        bh,
        10,
        isCutOff ? '#BAE6FD' : PALETTE.stickyYellow,
        isCutOff ? PALETTE.coral : PALETTE.ink,
        2.6
      );

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${Math.round(15 * scale)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mainMsg, bx + jitterX + bw * 0.5, by + Math.round(16 * scale));

      ctx.fillStyle = PALETTE.coral;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.fillText(
        `😵 自我怀疑停止出招 ${core.bossTypingDoubtTimer.toFixed(1)}s · 破绽+25%`,
        bx + jitterX + bw * 0.5,
        by + Math.round(33 * scale)
      );
      ctx.restore();
    }
  }

  private renderTopHud(ctx: CanvasRenderingContext2D, core: GameCore, r: Rect, scale: number): void {
    this.drawComicCard(ctx, r.x, r.y, r.w, r.h, 9, PALETTE.bgPanel, PALETTE.ink, 2);

    if (core.isEndlessMode) {
      ctx.fillStyle = PALETTE.grape;
      ctx.font = `900 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
      ctx.fillText(`∞ 加班 ${core.endlessSpeedMul.toFixed(1)}x`, r.x + 10, r.y + r.h * 0.5);

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${this.fs(13, scale, 12)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${Math.floor(core.endlessElapsedSec)}s | 🏆 ${core.endlessScore}`, r.x + r.w * 0.44, r.y + r.h * 0.5);

      if (core.comboCount >= 2) {
        ctx.fillStyle = PALETTE.sky;
        ctx.font = `900 ${this.fs(12, scale, 11)}px ${MONO_STACK}`;
        ctx.fillText(`${core.comboCount}连击`, r.x + r.w * 0.65, r.y + r.h * 0.5);
      }
    } else {
      ctx.fillStyle = PALETTE.coral;
      ctx.font = `900 ${this.fs(14, scale, 13)}px ${FONT_STACK}`;
      ctx.fillText(`第${core.currentLevel.id}关`, r.x + 12, r.y + r.h * 0.5);

      ctx.fillStyle = core.matchTimeLeft <= 12 ? PALETTE.crimson : PALETTE.ink;
      ctx.font = `900 ${this.fs(15, scale, 14)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${Math.ceil(core.matchTimeLeft)}s`, r.x + r.w * 0.44, r.y + r.h * 0.5);

      if (core.comboCount >= 2) {
        ctx.fillStyle = PALETTE.sky;
        ctx.font = `900 ${this.fs(13, scale, 12)}px ${MONO_STACK}`;
        ctx.fillText(`${core.comboCount}连击`, r.x + r.w * 0.64, r.y + r.h * 0.5);
      }
    }

    const btnSize = Math.round(r.h - 6);
    const pauseRect: Rect = { x: r.x + r.w - btnSize - 5, y: r.y + 3, w: btnSize, h: btnSize };
    const muteRect: Rect = { x: pauseRect.x - btnSize - 6, y: r.y + 3, w: btnSize, h: btnSize };

    this.drawButton(
      ctx,
      core,
      'hud_mute',
      muteRect,
      core.profile.muted ? '🔇' : '🔊',
      PALETTE.bgCard,
      PALETTE.ink,
      PALETTE.ink,
      scale * 0.95,
      () => core.toggleMute()
    );
    this.drawButton(
      ctx,
      core,
      'hud_pause',
      pauseRect,
      '⏸',
      PALETTE.stickyYellow,
      PALETTE.ink,
      PALETTE.ink,
      scale * 0.95,
      () => core.togglePause()
    );
  }

  private renderBossZone(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    r: Rect,
    scale: number
  ): void {
    const bp = core.getBossBloodPressure();
    const isBlowout = core.state === 'BOSS_BLOWOUT';
    const blowoutProgress = isBlowout
      ? 1 - Math.max(0, core.bossBlowoutTimer / Math.max(0.1, core.bossBlowoutMax))
      : 0;

    const cardBg = isBlowout
      ? '#FEE2E2'
      : core.bossHitFlash > 0.25
        ? '#FEF08A'
        : bp.heatRatio > 0.72
          ? '#FFF1F2'
          : PALETTE.bgPanel;
    const cardBorder = isBlowout || bp.heatRatio > 0.75
      ? PALETTE.crimson
      : core.bossHitFlash > 0.2
        ? PALETTE.coral
        : PALETTE.ink;

    this.drawComicCard(
      ctx,
      r.x,
      r.y,
      r.w,
      r.h,
      10,
      cardBg,
      cardBorder,
      isBlowout ? 3.4 : 2.5
    );

    // Boss Cartoon Portrait with squash-and-stretch + progressive red-temp heat & steam
    const portSize = Math.round(r.h - 12);
    const portX = r.x + 7;
    const portY = r.y + 6;
    const swellScale = isBlowout ? 1 + Math.sin(blowoutProgress * Math.PI) * 0.14 : 1;
    const sqX = (1 + core.bossSquash * 0.16) * swellScale;
    const sqY = (1 - core.bossSquash * 0.14) * swellScale;
    const heatTremble =
      isBlowout || bp.heatRatio > 0.55
        ? Math.sin(core.totalTime * 54) * (isBlowout ? 4.2 : (bp.heatRatio - 0.5) * 4.5)
        : 0;
    const glitchJitter =
      (core.bossConfuseTimer > 0 || core.glitchScreenTimer > 0
        ? Math.sin(core.totalTime * 48) * 3.5
        : 0) + heatTremble;

    ctx.save();
    ctx.translate(portX + portSize * 0.5 + glitchJitter, portY + portSize * 0.5);
    ctx.scale(sqX, sqY);
    const pRect = { x: -portSize * 0.5, y: -portSize * 0.5, w: portSize, h: portSize };
    this.clipRoundRect(ctx, pRect.x, pRect.y, pRect.w, pRect.h, 8);
    const bossImg = resources.getImage(core.currentLevel.bossImage);
    if (bossImg) {
      this.drawCoverImage(ctx, bossImg, pRect);
      if (core.bossConfuseTimer > 0 || core.glitchScreenTimer > 0) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = PALETTE.sky;
        ctx.fillRect(pRect.x - 4, pRect.y, pRect.w, pRect.h * 0.45);
        ctx.fillStyle = PALETTE.coral;
        ctx.fillRect(pRect.x + 4, pRect.y + pRect.h * 0.5, pRect.w, pRect.h * 0.5);
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = PALETTE.stickyYellow;
      ctx.fillRect(pRect.x, pRect.y, pRect.w, pRect.h);
    }

    // Progressive Red-Temp blush tint as Boss blood pressure climbs
    if (bp.heatRatio > 0.08 || isBlowout) {
      const redAlpha = isBlowout ? 0.56 : Math.min(0.48, bp.heatRatio * 0.48);
      ctx.fillStyle = `rgba(239, 68, 68, ${redAlpha})`;
      ctx.fillRect(pRect.x, pRect.y, pRect.w, pRect.h);
    }

    if (core.bossHitFlash > 0.05) {
      ctx.fillStyle = `rgba(255, 255, 255, ${core.bossHitFlash * 0.55})`;
      ctx.fillRect(pRect.x, pRect.y, pRect.w, pRect.h);
    }
    ctx.restore();

    ctx.strokeStyle = bp.heatRatio > 0.65 || isBlowout ? PALETTE.crimson : PALETTE.ink;
    ctx.lineWidth = bp.heatRatio > 0.65 || isBlowout ? 2.6 : 2;
    this.strokeRoundRect(ctx, portX, portY, portSize, portSize, 8);

    // Rising comic anger vein / steam puff on Boss portrait when heating up
    if (bp.heatRatio >= 0.38 || isBlowout) {
      ctx.save();
      ctx.font = `900 ${this.fs(isBlowout ? 18 : 14, scale, 13)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const bob = Math.sin(core.totalTime * 12) * 2.5;
      ctx.fillText(isBlowout ? '🌋' : bp.heatRatio >= 0.72 ? '😤💢' : '💢', portX + portSize - 6, portY + 6 + bob);
      ctx.restore();
    }

    // Boss Name + Comic Status Bubble
    const infoX = portX + portSize + 9;
    const infoW = r.x + r.w - infoX - 9;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${this.fs(14, scale, 13)}px ${FONT_STACK}`;
    const phaseSuffix = core.currentLevel.phases ? ` [${core.phaseIndex + 1}/3]` : '';
    ctx.fillText(this.truncateText(ctx, core.currentLevel.bossName + phaseSuffix, infoW), infoX, r.y + 6);

    let statusLabel = '💬 “在吗？五分钟改一下”';
    let statusColor = PALETTE.textMuted;
    if (isBlowout) {
      statusLabel = '🤯 “血压爆表!! 救护车!! 120!!”';
      statusColor = PALETTE.crimson;
    } else if (core.bossTypingDoubtTimer > 0) {
      statusLabel = `😵 “正在输入…” 自我怀疑 (${core.bossTypingDoubtTimer.toFixed(1)}s)`;
      statusColor = PALETTE.sky;
    } else if (core.bossBlameAllyTimer > 0) {
      statusLabel = `🍳 “这锅归隔壁!” 内讧露破绽 (${core.bossBlameAllyTimer.toFixed(1)}s)`;
      statusColor = PALETTE.crimson;
    } else if (core.playerShieldTimer > 0) {
      statusLabel = `💢 “开门! 卫生间信号怎么是0格?!”`;
      statusColor = PALETTE.orange;
    } else if (core.bossHitFlash > 0.25) {
      statusLabel = '💢 “嗷！谁准你这么说话的！”';
      statusColor = PALETTE.coral;
    } else if (core.bossConfuseTimer > 0) {
      statusLabel = `😵 懵圈 ${core.bossConfuseTimer.toFixed(1)}s · “啥维度?”`;
      statusColor = PALETTE.sky;
    } else if (core.bossSlowTimer > 0) {
      statusLabel = `🐌 摸鱼 ${core.bossSlowTimer.toFixed(1)}s · “明天再说…”`;
      statusColor = PALETTE.grape;
    } else if (bp.heatRatio >= 0.7) {
      statusLabel = '🤬 “气死我了!! 再顶嘴我就要炸了!!”';
      statusColor = PALETTE.crimson;
    } else if (bp.heatRatio >= 0.35) {
      statusLabel = '😤 “少啰嗦！我血压都给你气高了！”';
      statusColor = PALETTE.orange;
    }
    ctx.fillStyle = statusColor;
    ctx.font = `800 ${this.fs(12, scale, 11.5)}px ${FONT_STACK}`;
    ctx.fillText(this.truncateText(ctx, statusLabel, infoW), infoX, r.y + Math.round(23 * scale));

    // Shield Bar + delayed damage trail + shield hit vibration & fracture flash
    const barH = Math.max(16, Math.round(16 * scale));
    const shieldHitAmt = Math.min(1, core.bossShieldHitTimer / 0.45);
    const shieldShakeX = shieldHitAmt > 0 ? Math.sin(core.totalTime * 82) * 5.2 * shieldHitAmt : 0;
    const shieldShakeY = shieldHitAmt > 0 ? Math.cos(core.totalTime * 64) * 2.8 * shieldHitAmt : 0;
    const shieldX = infoX + shieldShakeX;
    const shieldY = r.y + Math.round(41 * scale) + shieldShakeY;

    ctx.fillStyle = shieldHitAmt > 0.35 ? '#FEF08A' : '#E7E5E4';
    ctx.strokeStyle = shieldHitAmt > 0.15 ? PALETTE.coral : PALETTE.ink;
    ctx.lineWidth = shieldHitAmt > 0.15 ? 2.6 : 1.6;
    this.fillRoundRect(ctx, shieldX, shieldY, infoW, barH, 5);
    const shieldTrailRatio = core.bossMaxShield > 0 ? core.bossShieldTrail / core.bossMaxShield : 0;
    if (shieldTrailRatio > 0) {
      ctx.fillStyle = PALETTE.stickyYellow;
      this.fillRoundRect(ctx, shieldX, shieldY, infoW * Math.max(0, Math.min(1, shieldTrailRatio)), barH, 5);
    }
    const shieldRatio = core.bossMaxShield > 0 ? core.bossShield / core.bossMaxShield : 0;
    ctx.fillStyle = shieldHitAmt > 0.45 ? '#FFFFFF' : PALETTE.orange;
    this.fillRoundRect(ctx, shieldX, shieldY, infoW * Math.max(0, Math.min(1, shieldRatio)), barH, 5);
    this.strokeRoundRect(ctx, shieldX, shieldY, infoW, barH, 5);

    // Shield fracture crack lines when vibrating from impact or low shield
    if ((shieldHitAmt > 0.1 || (core.bossShield > 0 && shieldRatio < 0.45)) && core.bossShield > 0) {
      ctx.save();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.8;
      const crackX = shieldX + infoW * Math.max(0.15, shieldRatio * 0.7);
      ctx.beginPath();
      ctx.moveTo(crackX - 4, shieldY + 1);
      ctx.lineTo(crackX + 2, shieldY + barH * 0.45);
      ctx.lineTo(crackX - 3, shieldY + barH * 0.72);
      ctx.lineTo(crackX + 3, shieldY + barH - 1);
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = `800 ${this.fs(11.5, scale, 11)}px ${MONO_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = PALETTE.ink;
    let shieldStr =
      shieldHitAmt > 0.35
        ? `⚡ 护盾震颤 ${core.bossShield}/${core.bossMaxShield}`
        : `🛡️ 脸皮护盾 ${core.bossShield}/${core.bossMaxShield}`;
    if (core.bossShield > 0) {
      if (core.currentLevel.id === 2 && core.stage2ShieldSourceWord) {
        shieldStr = `⚡ 护盾源:【${core.stage2ShieldSourceWord}】 (${core.bossShield}/${core.bossMaxShield})`;
      } else if (core.currentLevel.id === 3 && core.stage3ToneLock) {
        shieldStr = `🔑 语气锁:只吃「${core.stage3ToneLock}」 (${core.bossShield}/${core.bossMaxShield})`;
      } else if (core.currentLevel.id === 4 && core.stage4OrderLock) {
        const orderHint = core.stage4OrderLock === 'canonical' ? '【主+谓+标】正装' : '【标+主+谓】倒装';
        shieldStr = `🎯 词序锁:${orderHint} (${core.bossShield}/${core.bossMaxShield})`;
      } else if (core.currentLevel.id === 5) {
        const hasEnc = core.enemyTiles.some((t) => t.kind === 'encrypted' && !t.revealed);
        shieldStr = hasEnc
          ? `🔒 乱码护盾:用「？」破隐 (${core.bossShield}/${core.bossMaxShield})`
          : `🤯 齐射破盾:【叠词+！】清屏 (${core.bossShield}/${core.bossMaxShield})`;
      } else if (core.currentLevel.id === 6) {
        const pLabels = [
          core.stage2ShieldSourceWord ? `⚡ 一阶金身:改【${core.stage2ShieldSourceWord}】` : '⚡ 一阶金身·改护盾源',
          '⛓️ 二阶黑洞·断链+「？」破隐',
          '🌋 三阶终局·8格叠词核爆',
        ];
        shieldStr = `${pLabels[core.phaseIndex] ?? '🛡️ 脸皮护盾'} (${core.bossShield}/${core.bossMaxShield})`;
      }
    } else if (core.currentLevel.id === 2) {
      shieldStr = '💥 护盾已破! 拼词序【主+谓+标】击杀';
    }
    const fittedShield = this.truncateText(ctx, shieldStr, infoW - 10);
    ctx.strokeText(fittedShield, shieldX + 6, shieldY + barH * 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(fittedShield, shieldX + 6, shieldY + barH * 0.5);

    // Blood Pressure Gauge: starts with a base resting floor (22% = 90 mmHg) & heats up to target blowout!
    const hpY = r.y + Math.round(41 * scale) + barH + 4;
    const bpFloor = 0.22;
    const bpFillRatio = bpFloor + (1 - bpFloor) * bp.heatRatio;
    const bpTrailFillRatio = bpFloor + (1 - bpFloor) * bp.trailHeatRatio;
    const bpShakeX = isBlowout || bp.heatRatio >= 0.75 ? Math.sin(core.totalTime * 68) * (isBlowout ? 3.2 : 1.4) : 0;
    const bpBarX = infoX + bpShakeX;

    ctx.fillStyle = '#E7E5E4';
    this.fillRoundRect(ctx, bpBarX, hpY, infoW, barH, 5);

    // Highlight newly surged blood pressure gain (between trail & current) in bright yellow
    if (bpFillRatio > bpTrailFillRatio + 0.005) {
      ctx.fillStyle = PALETTE.stickyYellow;
      this.fillRoundRect(ctx, bpBarX, hpY, infoW * Math.max(0, Math.min(1, bpFillRatio)), barH, 5);
    }

    // Progressive red-temp color gradient by heatRatio
    const bpColor =
      isBlowout || bp.heatRatio >= 0.72
        ? Math.sin(core.totalTime * 22) > 0 && (bp.heatRatio >= 0.85 || isBlowout)
          ? '#DC2626'
          : PALETTE.crimson
        : bp.heatRatio >= 0.42
          ? PALETTE.orange
          : bp.heatRatio >= 0.18
            ? '#F59E0B'
            : '#84CC16';

    ctx.fillStyle = bpColor;
    this.fillRoundRect(ctx, bpBarX, hpY, infoW * Math.max(bpFloor, Math.min(1, bpTrailFillRatio)), barH, 5);

    // Subtle baseline & danger threshold gauge ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.28)';
    ctx.lineWidth = 1.2;
    const baseTickX = bpBarX + infoW * bpFloor;
    const dangerTickX = bpBarX + infoW * 0.76;
    ctx.beginPath();
    ctx.moveTo(baseTickX, hpY + 2);
    ctx.lineTo(baseTickX, hpY + barH - 2);
    ctx.moveTo(dangerTickX, hpY + 2);
    ctx.lineTo(dangerTickX, hpY + barH - 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = bp.heatRatio >= 0.75 || isBlowout ? PALETTE.crimson : PALETTE.ink;
    ctx.lineWidth = bp.heatRatio >= 0.75 || isBlowout ? 2.2 : 1.6;
    this.strokeRoundRect(ctx, bpBarX, hpY, infoW, barH, 5);

    const hpStr =
      bp.heatRatio >= 1 || isBlowout
        ? `💥 血压爆表 ${bp.target}/${bp.target} MAX!!`
        : bp.heatRatio >= 0.68
          ? `🔥 濒临爆表 ${bp.current}/${bp.target} mmHg`
          : bp.heatRatio >= 0.32
            ? `🌡️ 老板红温 ${bp.current}/${bp.target} mmHg`
            : `💓 老板血压 ${bp.current}/${bp.target} mmHg`;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(hpStr, bpBarX + 6, hpY + barH * 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(hpStr, bpBarX + 6, hpY + barH * 0.5);
  }

  private renderShredder(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    r: Rect,
    scale: number
  ): void {
    const draggingEnemy = core.dragState?.kind === 'enemy';
    const hot = core.shredderHoverActive;
    const pulse = hot ? 1.07 + Math.sin(core.totalTime * 18) * 0.03 : 1;

    ctx.save();
    ctx.translate(r.x + r.w * 0.5, r.y + r.h * 0.5);
    ctx.scale(pulse, pulse);
    const lx = -r.w * 0.5;
    const ly = -r.h * 0.5;

    const bg = hot ? PALETTE.stickyYellow : draggingEnemy ? '#DCFCE7' : PALETTE.bgPanel;
    this.drawComicCard(ctx, lx, ly, r.w, r.h, 10, bg, PALETTE.ink, hot ? 3 : 2);

    const imgSize = Math.round(r.h * 0.58);
    const imgRect: Rect = {
      x: Math.round(-imgSize * 0.5),
      y: ly + 4,
      w: imgSize,
      h: imgSize,
    };
    const shredImg = resources.getImage('shredder');
    if (shredImg) {
      ctx.save();
      this.clipRoundRect(ctx, imgRect.x, imgRect.y, imgRect.w, imgRect.h, 6);
      this.drawCoverImage(ctx, shredImg, imgRect);
      ctx.restore();
    }

    ctx.fillStyle = hot ? PALETTE.coral : PALETTE.ink;
    ctx.font = `900 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(hot ? '😋 张嘴开吃!' : '碎字怪(拖入)', 0, ly + r.h - 3);
    ctx.restore();
  }

  private renderEnemyTile(
    ctx: CanvasRenderingContext2D,
    tile: EnemyTile,
    isDragging: boolean,
    totalTime: number,
    scale: number,
    stageId = 1
  ): void {
    ctx.save();
    const fuseRatio = Math.max(0, Math.min(1, tile.attackTimer / tile.maxAttackTimer));
    const urgent = fuseRatio < 0.32 && !isDragging;
    const jitterX = urgent ? Math.sin(totalTime * 42 + tile.id) * 1.8 : 0;

    const cx = tile.x + tile.w * 0.5 + jitterX;
    const cy = tile.y + tile.h * 0.5;
    ctx.translate(cx, cy);
    ctx.rotate(isDragging ? 0.04 : tile.rotation);
    if (isDragging) ctx.scale(1.1, 1.1);

    const isMirrored = tile.kind === 'mirror';

    let bg = '#FFFFFF';
    let fg = PALETTE.ink;
    let border = PALETTE.ink;
    let tagBg = '#E2E8F0';
    let tag = '';

    if (tile.kind === 'high_risk') {
      bg = '#FFE4E6';
      fg = '#9F1239';
      tagBg = PALETTE.crimson;
      tag = '高危';
    } else if (tile.kind === 'pie_shield') {
      bg = PALETTE.stickyYellow;
      fg = PALETTE.ink;
      tagBg = tile.isShieldSource ? '#EA580C' : PALETTE.orange;
      tag = tile.isShieldSource ? '⚡护盾源' : '点改义';
      if (tile.isShieldSource) border = '#EA580C';
    } else if (tile.kind === 'glue') {
      bg = '#FEF3C7';
      fg = '#78350F';
      tagBg = PALETTE.orange;
      tag = '胶水';
    } else if (tile.kind === 'encrypted') {
      bg = '#E0F2FE';
      fg = '#0369A1';
      tagBg = PALETTE.sky;
      tag = '乱码';
    } else if (tile.kind === 'chained') {
      bg = '#F1F5F9';
      fg = '#1E293B';
      tagBg = '#64748B';
      tag = `链×${tile.hp}`;
    } else if (tile.kind === 'mirror') {
      bg = '#EDE9FE';
      fg = '#5B21B6';
      tagBg = PALETTE.grape;
      tag = '镜像';
    }

    const hw = tile.w * 0.5;
    const hh = tile.h * 0.5;

    // Glowing aura for Stage 2 Shield-Source gold tile
    if (tile.isShieldSource) {
      const glowAlpha = 0.35 + Math.sin(totalTime * 9) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(249, 115, 22, ${glowAlpha})`;
      ctx.lineWidth = 6 * scale;
      this.strokeRoundRect(ctx, -hw - 3, -hh - 3, tile.w + 6, tile.h + 6, 10);
      ctx.restore();
    }

    // Hard comic offset shadow
    ctx.fillStyle = PALETTE.ink;
    this.fillRoundRect(ctx, -hw + (isDragging ? 4 : 2.5), -hh + (isDragging ? 5 : 3), tile.w, tile.h, 8);

    ctx.fillStyle = tile.hitFlash > 0.2 ? '#FFFFFF' : bg;
    ctx.strokeStyle = urgent ? PALETTE.crimson : border;
    ctx.lineWidth = tile.isShieldSource || urgent ? 2.8 : 2.2;
    this.fillRoundRect(ctx, -hw, -hh, tile.w, tile.h, 8);
    this.strokeRoundRect(ctx, -hw, -hh, tile.w, tile.h, 8);

    // Sticky-note corner fold
    if (tile.kind === 'pie_shield' || tile.kind === 'glue' || tile.kind === 'high_risk') {
      ctx.fillStyle = 'rgba(30, 27, 24, 0.14)';
      ctx.beginPath();
      ctx.moveTo(hw - 10, -hh);
      ctx.lineTo(hw, -hh + 10);
      ctx.lineTo(hw - 10, -hh + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Word text (flipped horizontally if mirror)
    ctx.save();
    if (isMirrored) ctx.scale(-1, 1);
    ctx.fillStyle = fg;
    ctx.font = `900 ${this.fs(17, scale, 15)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.text, 0, 2);
    ctx.restore();

    // Glue caution tape overlay
    if (tile.kind === 'glue' && !tile.tapeRipped) {
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.5;
      const tapeW = (tile.w - 6) * (1 - tile.glueProgress * 0.8);
      ctx.fillRect(-hw + 3, -7, tapeW, 14);
      ctx.strokeRect(-hw + 3, -7, tapeW, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${this.fs(10.5, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('按住滑动撕开', 0, 0);
    }

    // Chained cartoon bars
    if (tile.kind === 'chained' && tile.hp > 1) {
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, -hh + 6);
      ctx.lineTo(hw - 6, hh - 6);
      ctx.moveTo(hw - 6, -hh + 6);
      ctx.lineTo(-hw + 6, hh - 6);
      ctx.stroke();
    }

    // Small comic tag top-left
    if (tag) {
      ctx.font = `900 ${this.fs(10.5, scale, 11)}px ${FONT_STACK}`;
      const tw = Math.round(Math.max(40 * scale, ctx.measureText(tag).width + 10 * scale));
      const th = Math.max(16, Math.round(16 * scale));
      ctx.fillStyle = tagBg;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.5;
      this.fillRoundRect(ctx, -hw + 2, -hh - 8, tw, th, 4);
      this.strokeRoundRect(ctx, -hw + 2, -hh - 8, tw, th, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, -hw + 2 + tw * 0.5, -hh);
    }

    // Dropped punctuation badge on top-right for shreddable red words (crucial in Stage 3!)
    const punctReward = tile.rewardAmmo.find((r) => ['？', '！', '。', '！！！'].includes(r));
    if (punctReward && (tile.kind === 'high_risk' || stageId === 3)) {
      const pLabel = `掉${punctReward}`;
      ctx.font = `900 ${this.fs(10.5, scale, 11)}px ${FONT_STACK}`;
      const pw = Math.round(ctx.measureText(pLabel).width + 9 * scale);
      const ph = Math.max(16, Math.round(16 * scale));
      const px = hw - pw - 2;
      const py = -hh - 8;
      ctx.fillStyle = punctReward === '？' ? '#0EA5E9' : punctReward === '！' || punctReward === '！！！' ? '#EC4899' : '#10B981';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.4;
      this.fillRoundRect(ctx, px, py, pw, ph, 4);
      this.strokeRoundRect(ctx, px, py, pw, ph, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pLabel, px + pw * 0.5, py + ph * 0.5);
    }

    // Attack countdown fuse along bottom edge
    ctx.fillStyle = fuseRatio < 0.3 ? PALETTE.crimson : PALETTE.mint;
    ctx.fillRect(-hw + 4, hh - 5, (tile.w - 8) * fuseRatio, 3.5);

    ctx.restore();
  }

  private renderAmmoClip(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    r: Rect,
    scale: number
  ): void {
    this.drawComicCard(ctx, r.x, r.y, r.w, r.h, 10, PALETTE.bgPanel, PALETTE.ink, 2);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = `800 ${this.fs(11.5, scale, 11.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('言灵弹匣（点击或拖拽装填）', r.x + 10, r.y + 4);

    const slotCount = 6;
    const gap = 6;
    const padX = 8;
    const slotW = Math.floor((r.w - padX * 2 - gap * (slotCount - 1)) / slotCount);
    const slotY = r.y + Math.round(20 * scale);
    const slotH = r.h - Math.round(25 * scale);

    core.clipSlotRects = [];
    for (let i = 0; i < slotCount; i++) {
      const sr: Rect = {
        x: r.x + padX + i * (slotW + gap),
        y: slotY,
        w: slotW,
        h: slotH,
      };
      core.clipSlotRects.push(sr);

      const tile = core.ammoClip[i];
      const isDragged = core.dragState?.kind === 'clip' && core.dragState.sourceSlot === i;
      const isSpringing =
        tile !== null &&
        this.dragSprings.some((s) => s.kind === 'clip' && s.slotIndex === i && s.tileId === tile.id);
      if (tile && !isDragged && !isSpringing) {
        this.drawAmmoTileCard(ctx, tile, sr, scale, false);
      } else {
        ctx.fillStyle = '#F5F5F4';
        ctx.strokeStyle = '#D6D3D1';
        ctx.lineWidth = 1.5;
        this.fillRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 6);
        this.strokeRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 6);
      }
    }

    if (core.currentLevel.id === 1 && core.stage1Step > 0 && core.stage1Step < 3) {
      ctx.save();
      ctx.fillStyle = 'rgba(28, 25, 23, 0.56)';
      this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = PALETTE.stickyYellow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.8;
      const pw = Math.min(r.w - 20, Math.round(230 * scale));
      const ph = Math.max(24, Math.round(24 * scale));
      const px = r.x + (r.w - pw) * 0.5;
      const py = r.y + (r.h - ph) * 0.5;
      this.fillRoundRect(ctx, px, py, pw, ph, 6);
      this.strokeRoundRect(ctx, px, py, pw, ph, 6);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${this.fs(12, scale, 11.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        core.stage1Step === 1 ? '🔒 第1步：先拖红色词进碎字怪' : '🔒 第2步：先点金色词篡改破盾',
        r.x + r.w * 0.5,
        r.y + r.h * 0.5
      );
      ctx.restore();
    }
  }

  private renderEditor(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    r: Rect,
    scale: number
  ): void {
    const preview = core.previewMatch;
    const hasFormula = Boolean(preview && preview.matchedRulesCount > 0);
    const isMulti = Boolean(preview && preview.matchedRulesCount >= 2);
    const isFree = Boolean(preview && preview.isFreeSyntax);
    const hasSynergy = hasFormula || isFree;
    const matchColor = isMulti
      ? PALETTE.coral
      : hasFormula && preview
        ? this.mapFunnyColor(preview.definition.color)
        : isFree && preview?.syntaxTags[0]
          ? this.mapFunnyColor(preview.syntaxTags[0].color)
          : PALETTE.ink;

    this.drawComicCard(
      ctx,
      r.x,
      r.y,
      r.w,
      r.h,
      10,
      isMulti ? '#FCE7F3' : hasSynergy ? '#FEF9C3' : PALETTE.bgPanel,
      hasSynergy ? matchColor : PALETTE.ink,
      isMulti ? 3.2 : hasSynergy ? 2.6 : 2
    );

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    if (preview) {
      ctx.fillStyle = isMulti || hasFormula ? PALETTE.coral : PALETTE.ink;
      ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      const label = isMulti
        ? `🔥 ${preview.sentenceTitle} · ${preview.totalDamage}伤 (×${preview.comboMultiplier})`
        : hasFormula
          ? `⚡ ${preview.sentenceTitle} · ${preview.totalDamage}伤 (×${preview.comboMultiplier})`
          : isFree
            ? `✍️ ${preview.sentenceTitle} · ${preview.totalDamage}伤 (×${preview.comboMultiplier})`
            : `发疯编辑栏（散装 ${preview.totalDamage} · 调词序成招）`;
      ctx.fillText(this.truncateText(ctx, label, r.w - 64), r.x + 10, r.y + 4);
    } else {
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = `800 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.fillText(`发疯编辑栏 (${core.editorSlots.length}格)`, r.x + 10, r.y + 4);
    }

    // Clear button
    const clearRect: Rect = {
      x: r.x + r.w - Math.round(52 * scale),
      y: r.y + 3,
      w: Math.round(46 * scale),
      h: Math.max(19, Math.round(19 * scale)),
    };
    this.drawButton(
      ctx,
      core,
      'editor_clear',
      clearRect,
      '清空',
      '#F5F5F4',
      PALETTE.ink,
      PALETTE.ink,
      scale * 0.88,
      () => core.clearEditorToClip()
    );

    // Row 2 inside Editor: Houses syntax tags, post-cast status summary, and Codex unlocks (kept out of Battle Arena!)
    const tags = preview?.syntaxTags ?? [];
    const stripY = r.y + Math.round(21 * scale);
    const stripH = Math.max(16, Math.round(16 * scale));
    if (tags.length > 0) {
      let tagX = r.x + 8;
      const maxTagRight = r.x + r.w - 8;
      ctx.font = `900 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      for (const tag of tags.slice(0, 4)) {
        const tw = Math.round(ctx.measureText(tag.label).width + 10 * scale);
        if (tagX + tw > maxTagRight) break;
        const tCol = this.mapFunnyColor(tag.color);
        ctx.fillStyle = tCol;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.3;
        this.fillRoundRect(ctx, tagX, stripY, tw, stripH, 4);
        this.strokeRoundRect(ctx, tagX, stripY, tw, stripH, 4);
        ctx.fillStyle = tCol === PALETTE.coral || tCol === PALETTE.grape ? '#FFFFFF' : PALETTE.ink;
        ctx.fillText(tag.label, tagX + tw * 0.5, stripY + stripH * 0.5);
        tagX += tw + 4;
      }
    } else if (core.editorFeedbackTimer > 0 && core.editorFeedbackText) {
      const fbCol = this.mapFunnyColor(core.editorFeedbackColor);
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = fbCol;
      ctx.lineWidth = 1.3;
      this.fillRoundRect(ctx, r.x + 8, stripY, r.w - 16, stripH, 4);
      this.strokeRoundRect(ctx, r.x + 8, stripY, r.w - 16, stripH, 4);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        this.truncateText(ctx, core.editorFeedbackText, r.w - 28),
        r.x + 14,
        stripY + stripH * 0.5
      );
    } else {
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = `700 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const idleHint =
        core.currentLevel.id === 2
          ? core.bossShield > 0
            ? '💡 ①拖红词拿标点 ②点连线【⚡护盾源】破盾'
            : '🧩 拼词序：【主+谓+标】破防 · 【标+主+谓】反弹！'
          : '主+谓+标 破盾 · 标+主+谓 反弹 · 叠谓+！清屏';
      ctx.fillText(
        this.truncateText(ctx, idleHint, r.w - 20),
        r.x + 10,
        stripY + stripH * 0.5
      );
    }

    const slotCount = core.editorSlots.length;
    const gap = Math.max(4, Math.round(6 * (6 / Math.max(5, slotCount))));
    const padX = 8;
    const slotW = Math.floor((r.w - padX * 2 - gap * (slotCount - 1)) / slotCount);
    const slotY = stripY + stripH + 3;
    const slotH = Math.max(24, r.y + r.h - slotY - 4);

    core.editorSlotRects = [];
    for (let i = 0; i < slotCount; i++) {
      const sr: Rect = {
        x: r.x + padX + i * (slotW + gap),
        y: slotY,
        w: slotW,
        h: slotH,
      };
      core.editorSlotRects.push(sr);

      const tile = core.editorSlots[i]?.tile;
      const isDragged = core.dragState?.kind === 'editor' && core.dragState.sourceSlot === i;
      const isSpringing =
        Boolean(tile) &&
        this.dragSprings.some((s) => s.kind === 'editor' && s.slotIndex === i && s.tileId === tile?.id);
      const isSnapTarget =
        (core.dragState?.kind === 'clip' || core.dragState?.kind === 'editor') &&
        core.hoveredEditorSlotIndex === i;

      if (tile && !isDragged && !isSpringing) {
        this.drawAmmoTileCard(ctx, tile, sr, scale * (slotCount >= 7 ? 0.88 : 0.96), false);
        if (isSnapTarget) {
          ctx.save();
          ctx.strokeStyle = PALETTE.sky;
          ctx.lineWidth = 2.6;
          this.strokeRoundRect(ctx, sr.x - 1, sr.y - 1, sr.w + 2, sr.h + 2, 8);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = isSnapTarget ? '#BAE6FD' : '#FFFBEB';
        ctx.strokeStyle = isSnapTarget ? PALETTE.sky : '#CBD5E1';
        ctx.lineWidth = isSnapTarget ? 2.4 : 1.5;
        this.fillRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 6);
        this.strokeRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 6);

        ctx.fillStyle = isSnapTarget ? PALETTE.ink : '#A8A29E';
        ctx.font = `800 ${this.fs(12, scale, 11)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const hint = isSnapTarget ? (core.dragState?.kind === 'editor' ? '互换' : '松手') : `${i + 1}`;
        ctx.fillText(hint, sr.x + sr.w * 0.5, sr.y + sr.h * 0.5);
      }
    }

    if (core.currentLevel.id === 1 && core.stage1Step > 0 && core.stage1Step < 3) {
      ctx.save();
      ctx.fillStyle = 'rgba(28, 25, 23, 0.56)';
      this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = '#E7E5E4';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.8;
      const pw = Math.min(r.w - 20, Math.round(240 * scale));
      const ph = Math.max(24, Math.round(24 * scale));
      const px = r.x + (r.w - pw) * 0.5;
      const py = r.y + (r.h - ph) * 0.5;
      this.fillRoundRect(ctx, px, py, pw, ph, 6);
      this.strokeRoundRect(ctx, px, py, pw, ph, 6);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${this.fs(12, scale, 11.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        core.stage1Step === 1 ? '🔒 完成第1~2步后解锁拼句栏' : '🔒 篡改【大饼】破盾后解锁拼句栏',
        r.x + r.w * 0.5,
        r.y + r.h * 0.5
      );
      ctx.restore();
    }
  }

  private drawAmmoTileCard(
    ctx: CanvasRenderingContext2D,
    tile: AmmoTile,
    r: Rect,
    scale: number,
    elevated: boolean
  ): void {
    const isPunct = tile.role === 'punct';
    const isUlt = ['离职', '发疯', '不干了', '！！！'].includes(tile.text);
    const bg = isUlt ? PALETTE.coral : isPunct ? '#7DD3FC' : PALETTE.stickyYellow;
    const fg = isUlt ? '#FFFFFF' : PALETTE.ink;

    const toneColor =
      tile.semanticTone === 'slacker'
        ? PALETTE.mint
        : tile.semanticTone === 'pierce'
          ? PALETTE.orange
          : tile.semanticTone === 'jargon'
            ? PALETTE.grape
            : tile.semanticTone === 'madness'
              ? PALETTE.coral
              : undefined;

    const grammarLabel =
      tile.grammarRole === 'subject'
        ? '主'
        : tile.grammarRole === 'verb'
          ? '谓'
          : tile.grammarRole === 'particle'
            ? '助'
            : tile.grammarRole === 'punct'
              ? '标'
              : '';

    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    const popScale = elevated ? 1.08 : 1 + tile.popAnim * 0.16;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    const lx = -r.w * 0.5;
    const ly = -r.h * 0.5;

    // Comic offset shadow lip
    ctx.fillStyle = PALETTE.ink;
    this.fillRoundRect(ctx, lx + 1.5, ly + (elevated ? 4 : 2.5), r.w, r.h, 7);

    ctx.fillStyle = tile.popAnim > 0.45 ? '#FFFFFF' : bg;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    this.fillRoundRect(ctx, lx, ly, r.w, r.h, 7);
    this.strokeRoundRect(ctx, lx, ly, r.w, r.h, 7);

    // Semantic tone bottom accent stripe
    if (toneColor && r.h >= 26) {
      ctx.fillStyle = toneColor;
      ctx.fillRect(lx + 4, ly + r.h - 4.5, r.w - 8, 2.8);
    }

    // Grammar role micro-pip top-left
    if (grammarLabel && r.w >= 32 && r.h >= 28) {
      ctx.fillStyle = isUlt ? 'rgba(255,255,255,0.28)' : 'rgba(30,27,24,0.14)';
      const pw = Math.max(12, Math.round(12 * scale));
      const ph = Math.max(12, Math.round(12 * scale));
      this.fillRoundRect(ctx, lx + 2, ly + 2, pw, ph, 3);
      ctx.fillStyle = isUlt ? '#FFFFFF' : PALETTE.ink;
      ctx.font = `900 ${this.fs(9.5, scale, 10)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(grammarLabel, lx + 2 + pw * 0.5, ly + 2 + ph * 0.5 + 0.5);
    }

    ctx.fillStyle = fg;
    const fontSize = this.fs(tile.text.length >= 3 ? 12.5 : 14.5, scale, 12);
    ctx.font = `900 ${fontSize}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.text, 0, 1);
    ctx.restore();
  }

  private renderBottomControls(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    hpRect: Rect,
    fireRect: Rect,
    scale: number
  ): void {
    this.drawComicCard(
      ctx,
      hpRect.x,
      hpRect.y,
      hpRect.w,
      hpRect.h,
      10,
      PALETTE.bgPanel,
      core.desperateTimer > 0
        ? PALETTE.coral
        : core.reflectShieldTimer > 0
          ? PALETTE.crimson
          : core.playerShieldTimer > 0
            ? PALETTE.mint
            : PALETTE.ink,
      2.2
    );

    const ratio = core.playerMaxHp > 0 ? core.playerHp / core.playerMaxHp : 0;
    const trailRatio = core.playerMaxHp > 0 ? core.playerHpTrail / core.playerMaxHp : 0;
    const innerPad = 5;
    ctx.fillStyle = '#E7E5E4';
    this.fillRoundRect(ctx, hpRect.x + innerPad, hpRect.y + innerPad, hpRect.w - innerPad * 2, hpRect.h - innerPad * 2, 6);

    if (trailRatio > ratio) {
      ctx.fillStyle = PALETTE.stickyYellow;
      this.fillRoundRect(
        ctx,
        hpRect.x + innerPad,
        hpRect.y + innerPad,
        (hpRect.w - innerPad * 2) * Math.max(0, Math.min(1, trailRatio)),
        hpRect.h - innerPad * 2,
        6
      );
    }

    ctx.fillStyle =
      core.desperateTimer > 0
        ? PALETTE.coral
        : ratio <= 0.3
          ? PALETTE.crimson
          : PALETTE.mint;
    this.fillRoundRect(
      ctx,
      hpRect.x + innerPad,
      hpRect.y + innerPad,
      (hpRect.w - innerPad * 2) * Math.max(0, Math.min(1, ratio)),
      hpRect.h - innerPad * 2,
      6
    );

    ctx.font = `900 ${this.fs(12.5, scale, 12)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hpStatus =
      core.desperateTimer > 0
        ? `🔥 回光返照 ${core.desperateTimer.toFixed(1)}s`
        : core.reflectShieldTimer > 0
          ? `🛡️ 反弹 ${core.playerHp}/${core.playerMaxHp}`
          : core.playerShieldTimer > 0
            ? `🚽 护盾 ${core.playerHp}/${core.playerMaxHp}`
            : `忍耐 ${core.playerHp}/${core.playerMaxHp}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(hpStatus, hpRect.x + hpRect.w * 0.5, hpRect.y + hpRect.h * 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(hpStatus, hpRect.x + hpRect.w * 0.5, hpRect.y + hpRect.h * 0.5);

    // Fire Button
    const hasTiles = core.editorSlots.some((s) => s.tile !== null);
    const preview = core.previewMatch;
    const hasFormula = Boolean(preview && preview.matchedRulesCount > 0);
    const isMulti = Boolean(preview && preview.matchedRulesCount >= 2);
    const isFree = Boolean(preview && preview.isFreeSyntax);
    const isUlt = Boolean(preview?.matchedFormulas?.some((f) => f.category === 'ultimate'));
    const btnBg = !hasTiles
      ? '#E7E5E4'
      : isUlt || isMulti
        ? PALETTE.coral
        : hasFormula
          ? PALETTE.stickyYellow
          : isFree
            ? '#BEF264'
            : '#FEF08A';
    const btnFg = !hasTiles ? '#78716C' : isUlt || isMulti ? '#FFFFFF' : PALETTE.ink;

    if (hasFormula || isFree) {
      ctx.save();
      ctx.strokeStyle = isMulti || isUlt ? PALETTE.coral : isFree ? PALETTE.mint : PALETTE.orange;
      ctx.globalAlpha = 0.55 + Math.sin(core.totalTime * 10) * 0.3;
      ctx.lineWidth = isMulti ? 4 : 3;
      this.strokeRoundRect(ctx, fireRect.x - 3, fireRect.y - 3, fireRect.w + 6, fireRect.h + 6, 11);
      ctx.restore();
    }

    const tutorialLocked = core.currentLevel.id === 1 && core.stage1Step > 0 && core.stage1Step < 3;
    const orderType = preview?.wordOrderType;
    const fireLabel = tutorialLocked
      ? '🔒 待解锁'
      : orderType === 'madness_repeat'
        ? `💥 叠词清屏 (${preview!.totalDamage})`
        : orderType === 'inverted'
          ? `↩️ 倒装反弹 (${preview!.totalDamage})`
          : orderType === 'canonical'
            ? `🎯 正装破盾 (${preview!.totalDamage})`
            : orderType === 'slacker_heal'
              ? `💚 养生回血 (${preview!.totalDamage})`
              : orderType === 'particle_shield'
                ? `🚽 助词结界 (${preview!.totalDamage})`
                : orderType === 'repeat_confuse'
                  ? `🌀 复读困惑 (${preview!.totalDamage})`
                  : isFree
                    ? `✍️ 自由成句 (${preview!.totalDamage})`
                    : hasTiles
                      ? `⚡ 散装发射 (${preview?.totalDamage ?? 10})`
                      : '⚡ 发送言灵';

    this.drawButton(
      ctx,
      core,
      'btn_fire',
      fireRect,
      fireLabel,
      tutorialLocked ? '#D6D3D1' : btnBg,
      tutorialLocked ? '#57534E' : btnFg,
      PALETTE.ink,
      scale * (fireLabel.length > 8 ? 0.92 : 1.02),
      () => core.fireMadness()
    );
  }

  private renderStage1TutorialOverlay(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    scale: number
  ): void {
    const pulse = 0.55 + Math.sin(core.totalTime * 7) * 0.35;
    const bob = Math.sin(core.totalTime * 6) * 4 * scale;

    if (core.stage1Step === 1) {
      const redTile = core.enemyTiles.find((t) => t.kind === 'high_risk');
      const shred = core.layout.shredderRect;

      // Highlight shredder dropzone
      ctx.save();
      ctx.strokeStyle = PALETTE.coral;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = pulse;
      this.strokeRoundRect(ctx, shred.x - 4, shred.y - 4, shred.w + 8, shred.h + 8, 12);
      ctx.restore();

      if (redTile) {
        // Highlight red tile
        ctx.save();
        ctx.strokeStyle = PALETTE.crimson;
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = pulse;
        this.strokeRoundRect(ctx, redTile.x - 4, redTile.y - 4, redTile.w + 8, redTile.h + 8, 10);

        // Animated dashed guide arrow from red tile to shredder
        const sx = redTile.x + redTile.w * 0.5;
        const sy = redTile.y + redTile.h * 0.5;
        const tx = shred.x + shred.w * 0.5;
        const ty = shred.y + shred.h * 0.45;
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = PALETTE.crimson;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -core.totalTime * 36;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Floating guide tag above red tile
        const label = '👇 第1步：按住拖进碎字怪';
        ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
        const bw = Math.round(ctx.measureText(label).width + 16 * scale);
        const bh = Math.max(24, Math.round(24 * scale));
        const bx = Math.max(core.layout.arenaRect.x + 6, Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5));
        const by = redTile.y - bh - 10 + bob;
        ctx.fillStyle = PALETTE.crimson;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        this.fillRoundRect(ctx, bx, by, bw, bh, 6);
        this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
        ctx.restore();
      }
      return;
    }

    if (core.stage1Step === 2) {
      const goldTile = core.enemyTiles.find((t) => t.kind === 'pie_shield' && !t.mutated);
      if (goldTile) {
        ctx.save();
        ctx.strokeStyle = PALETTE.orange;
        ctx.lineWidth = 4;
        ctx.globalAlpha = pulse;
        this.strokeRoundRect(ctx, goldTile.x - 5, goldTile.y - 5, goldTile.w + 10, goldTile.h + 10, 11);

        const sx = goldTile.x + goldTile.w * 0.5;
        const label = '👆 第2步：点击篡改【大饼】破盾！';
        ctx.globalAlpha = 1;
        ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
        const bw = Math.round(ctx.measureText(label).width + 18 * scale);
        const bh = Math.max(24, Math.round(24 * scale));
        const bx = Math.max(core.layout.arenaRect.x + 6, Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5));
        const by = goldTile.y - bh - 10 + bob;
        ctx.fillStyle = PALETTE.stickyYellow;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2.2;
        this.fillRoundRect(ctx, bx, by, bw, bh, 6);
        this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
        ctx.fillStyle = PALETTE.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
        ctx.restore();
      }
      return;
    }

    if (core.stage1Step === 3) {
      const editorCount = core.editorSlots.filter((s) => s.tile !== null).length;
      ctx.save();
      if (editorCount < 3) {
        const cr = core.layout.clipRect;
        ctx.strokeStyle = PALETTE.mint;
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = pulse;
        this.strokeRoundRect(ctx, cr.x - 3, cr.y - 3, cr.w + 6, cr.h + 6, 12);

        const label = `👇 第3步：点击弹匣字块排满3格 (${editorCount}/3)`;
        ctx.globalAlpha = 1;
        ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
        const bw = Math.round(ctx.measureText(label).width + 18 * scale);
        const bh = Math.max(24, Math.round(24 * scale));
        const bx = cr.x + (cr.w - bw) * 0.5;
        const by = cr.y - bh - 6 + bob * 0.6;
        ctx.fillStyle = PALETTE.mint;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        this.fillRoundRect(ctx, bx, by, bw, bh, 6);
        this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
        ctx.fillStyle = PALETTE.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
      } else {
        const fr = core.layout.fireBtnRect;
        ctx.strokeStyle = PALETTE.coral;
        ctx.lineWidth = 4;
        ctx.globalAlpha = pulse;
        this.strokeRoundRect(ctx, fr.x - 4, fr.y - 4, fr.w + 8, fr.h + 8, 12);

        const label = '👇 点击发射一击反杀！';
        ctx.globalAlpha = 1;
        ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
        const bw = Math.round(ctx.measureText(label).width + 16 * scale);
        const bh = Math.max(24, Math.round(24 * scale));
        const bx = Math.min(core.layout.stage.x + core.layout.stage.w - bw - 8, fr.x + (fr.w - bw) * 0.5);
        const by = fr.y - bh - 8 + bob * 0.6;
        ctx.fillStyle = PALETTE.coral;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        this.fillRoundRect(ctx, bx, by, bw, bh, 6);
        this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
      }
      ctx.restore();
    }
  }

  private renderStageMechanicTutorialOverlay(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    scale: number
  ): void {
    const pulse = 0.55 + Math.sin(core.totalTime * 7) * 0.35;
    const bob = Math.sin(core.totalTime * 6) * 4 * scale;

    if (core.currentLevel.id === 2 && core.bossShield === core.bossMaxShield && !core.dragState) {
      const sourceTile = core.enemyTiles.find((t) => t.kind === 'pie_shield' && t.isShieldSource && !t.mutated);
      if (sourceTile) {
        ctx.save();
        ctx.strokeStyle = PALETTE.orange;
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = pulse;
        this.strokeRoundRect(ctx, sourceTile.x - 4, sourceTile.y - 4, sourceTile.w + 8, sourceTile.h + 8, 10);

        const sx = sourceTile.x + sourceTile.w * 0.5;
        const label = '👆 只点连线护盾源破盾';
        ctx.globalAlpha = 1;
        ctx.font = `900 ${this.fs(11.5, scale, 11)}px ${FONT_STACK}`;
        const bw = Math.round(ctx.measureText(label).width + 14 * scale);
        const bh = Math.max(22, Math.round(22 * scale));
        const bx = Math.max(
          core.layout.arenaRect.x + 6,
          Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5)
        );
        const by = Math.max(core.layout.arenaRect.y + 34, sourceTile.y - bh - 10 + bob * 0.6);
        ctx.fillStyle = PALETTE.stickyYellow;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        this.fillRoundRect(ctx, bx, by, bw, bh, 6);
        this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
        ctx.fillStyle = PALETTE.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
        ctx.restore();
      }
      if (core.stageMechanicTutorial === 'none') return;
    }

    if (core.stageMechanicTutorial === 'stage4_mirror') {
      const mirrorTile = core.enemyTiles.find((t) => t.kind === 'mirror');
      if (!mirrorTile) return;

      ctx.save();
      ctx.strokeStyle = PALETTE.grape;
      ctx.lineWidth = 4;
      ctx.globalAlpha = pulse;
      this.strokeRoundRect(ctx, mirrorTile.x - 5, mirrorTile.y - 5, mirrorTile.w + 10, mirrorTile.h + 10, 11);

      const sx = mirrorTile.x + mirrorTile.w * 0.5;
      const label = '👆 第4关新机制：点击镜像词翻正！';
      ctx.globalAlpha = 1;
      ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      const bw = Math.round(ctx.measureText(label).width + 18 * scale);
      const bh = Math.max(24, Math.round(24 * scale));
      const bx = Math.max(
        core.layout.arenaRect.x + 6,
        Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5)
      );
      const by = mirrorTile.y - bh - 10 + bob;
      ctx.fillStyle = '#F3E8FF';
      ctx.strokeStyle = PALETTE.grape;
      ctx.lineWidth = 2.4;
      this.fillRoundRect(ctx, bx, by, bw, bh, 6);
      this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
      ctx.restore();
      return;
    }

    if (core.stageMechanicTutorial === 'stage5_encrypted') {
      const encTile = core.enemyTiles.find((t) => t.kind === 'encrypted' && !t.revealed);
      if (!encTile) return;

      ctx.save();
      ctx.strokeStyle = PALETTE.sky;
      ctx.lineWidth = 4;
      ctx.globalAlpha = pulse;
      this.strokeRoundRect(ctx, encTile.x - 5, encTile.y - 5, encTile.w + 10, encTile.h + 10, 11);

      const sx = encTile.x + encTile.w * 0.5;
      const label = '🔒 第5关新机制：用含「？」的句子震出乱码真身！';
      ctx.globalAlpha = 1;
      ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      const bw = Math.round(ctx.measureText(label).width + 18 * scale);
      const bh = Math.max(24, Math.round(24 * scale));
      const bx = Math.max(
        core.layout.arenaRect.x + 6,
        Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5)
      );
      const by = encTile.y - bh - 10 + bob;
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = PALETTE.sky;
      ctx.lineWidth = 2.4;
      this.fillRoundRect(ctx, bx, by, bw, bh, 6);
      this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
      ctx.restore();
      return;
    }

    if (core.stageMechanicTutorial === 'stage6_glue') {
      const glueTile = core.enemyTiles.find((t) => t.kind === 'glue' && !t.tapeRipped);
      if (!glueTile) return;

      ctx.save();
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 4;
      ctx.globalAlpha = pulse;
      this.strokeRoundRect(ctx, glueTile.x - 5, glueTile.y - 5, glueTile.w + 10, glueTile.h + 10, 11);

      const sx = glueTile.x + glueTile.w * 0.5;
      const label = '🩹 第6关新机制：按住 0.25s 并滑动撕开胶带！';
      ctx.globalAlpha = 1;
      ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      const bw = Math.round(ctx.measureText(label).width + 18 * scale);
      const bh = Math.max(24, Math.round(24 * scale));
      const bx = Math.max(
        core.layout.arenaRect.x + 6,
        Math.min(core.layout.arenaRect.x + core.layout.arenaRect.w - bw - 6, sx - bw * 0.5)
      );
      const by = glueTile.y - bh - 10 + bob;
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 2.4;
      this.fillRoundRect(ctx, bx, by, bw, bh, 6);
      this.strokeRoundRect(ctx, bx, by, bw, bh, 6);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5);
      ctx.restore();
    }
  }

  private renderParticlesAndCallouts(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    scale: number
  ): void {
    for (const p of core.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      const pCol = this.mapFunnyColor(p.color);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.75);
        ctx.strokeRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.75);
      }
      ctx.restore();
    }

    for (const c of core.callouts) {
      const p = Math.min(1, c.life / c.maxLife);
      const alpha = p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
      const tier = c.critTier ?? (c.isCrit ? 'crit' : 'normal');
      const fColor = this.mapFunnyColor(c.color);
      const fontMul = c.fontScale ?? (tier === 'ultimate' ? 1.42 : tier === 'crit' ? 1.22 : tier === 'formula' ? 1.08 : 1);
      const popOvershoot =
        tier === 'ultimate' || tier === 'crit'
          ? p < 0.14
            ? 0.58 + (p / 0.14) * 0.72
            : p < 0.28
              ? 1.3 - ((p - 0.14) / 0.14) * 0.3
              : 1
          : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      if (c.rotation) ctx.rotate(c.rotation);
      ctx.scale(c.scale * popOvershoot, c.scale * popOvershoot);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Spiky comic starburst backdrop for crit & ultimate damage popups
      if (tier === 'ultimate' || tier === 'crit') {
        const spikes = tier === 'ultimate' ? 12 : 8;
        const outerR = (tier === 'ultimate' ? 38 : 28) * scale;
        const innerR = (tier === 'ultimate' ? 23 : 17) * scale;
        this.drawStarburstPolygon(
          ctx,
          0,
          0,
          outerR,
          innerR,
          spikes,
          c.life * 1.4,
          p < 0.12 ? '#FFFFFF' : tier === 'ultimate' ? PALETTE.coral : PALETTE.stickyYellow,
          PALETTE.ink,
          2.2
        );
      }

      // Floating combat popup strictly keeps ONLY Damage Number + One Formula Name
      const mainSize = this.fs(16 * fontMul, scale, 15);
      ctx.font = `900 ${mainSize}px ${FONT_STACK}`;
      if (tier === 'ultimate' || tier === 'crit') {
        ctx.fillStyle = PALETTE.ink;
        ctx.fillText(c.text, 2.5, 3);
      }
      ctx.lineWidth = tier === 'ultimate' ? 5.5 : tier === 'crit' ? 4.8 : 4;
      ctx.strokeStyle = PALETTE.ink;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle =
        tier === 'ultimate'
          ? '#FFFFFF'
          : tier === 'crit'
            ? PALETTE.stickyYellow
            : fColor;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = `900 ${this.fs(12.5, scale, 12)}px ${FONT_STACK}`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = PALETTE.ink;
        const sy = Math.round((tier === 'ultimate' ? 22 : 18) * scale);
        ctx.strokeText(c.subtext, 0, sy);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.subtext, 0, sy);
      }
      ctx.restore();
    }
  }

  private drawStarburstPolygon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    points: number,
    rot: number,
    fill: string,
    stroke: string,
    lineWidth: number
  ): void {
    ctx.save();
    ctx.beginPath();
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const ang = rot + (Math.PI * 2 * i) / total;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.restore();
  }

  private renderTransitionBanner(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    ctx.fillStyle = 'rgba(30, 27, 24, 0.45)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.45;
    const bh = Math.round(124 * scale);
    this.drawComicCard(ctx, stage.x + 20, cy - bh * 0.5, stage.w - 40, bh, 12, PALETTE.stickyYellow, PALETTE.ink, 3);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.coral;
    ctx.font = `900 ${Math.round(22 * scale)}px ${FONT_STACK}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(core.waveBannerText, cx, cy - Math.round(16 * scale));
    ctx.fillText(core.waveBannerText, cx, cy - Math.round(16 * scale));

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 ${Math.round(13 * scale)}px ${FONT_STACK}`;
    this.drawWrappedText(ctx, core.waveBannerSub, cx, cy + Math.round(18 * scale), stage.w - 72, Math.round(18 * scale), 'center');
  }

  private renderBossBlowoutOverlay(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    const p = 1 - Math.max(0, core.bossBlowoutTimer / Math.max(0.1, core.bossBlowoutMax));
    const { bossZoneRect } = core.layout;
    const bx = bossZoneRect.x + bossZoneRect.w * 0.25;
    const by = bossZoneRect.y + bossZoneRect.h * 0.5;
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.48;

    ctx.save();
    // Initial impact white-crimson strobe flash
    if (p < 0.22) {
      const flashAlpha = (1 - p / 0.22) * 0.55;
      ctx.fillStyle = `rgba(239, 68, 68, ${flashAlpha})`;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    } else {
      ctx.fillStyle = `rgba(30, 27, 24, ${Math.min(0.46, (p - 0.2) * 0.65)})`;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    }

    // Radiating comic speedlines from Boss explosion center
    ctx.strokeStyle = p < 0.35 ? '#FEF08A' : 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = 2.5 * scale;
    const rays = 18;
    for (let i = 0; i < rays; i++) {
      const ang = (Math.PI * 2 * i) / rays + p * 0.8;
      const r0 = (26 + p * 120) * scale;
      const r1 = (110 + p * 340) * scale;
      ctx.globalAlpha = Math.max(0, 0.85 - p * 0.75);
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ang) * r0, by + Math.sin(ang) * r0);
      ctx.lineTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1);
      ctx.stroke();
    }

    // Expanding double shockwave rings from Boss portrait
    ctx.globalAlpha = Math.max(0, 1 - p * 1.15);
    ctx.strokeStyle = PALETTE.crimson;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.arc(bx, by, (18 + p * 260) * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.stickyYellow;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(bx, by, (10 + p * 190) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Slamming Comic Victory Stamp across arena after 0.25s
    if (p >= 0.2) {
      const slamP = Math.min(1, (p - 0.2) / 0.24);
      const stampScale = slamP < 1 ? 1.85 - 0.85 * slamP : 1 + Math.sin(core.totalTime * 16) * 0.025;
      const bw = stage.w - Math.round(36 * scale);
      const bh = Math.round(122 * scale);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.045);
      ctx.scale(stampScale, stampScale);

      this.drawComicCard(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 14, PALETTE.crimson, PALETTE.ink, 3.5);
      this.drawComicCard(ctx, -bw * 0.5 + 6, -bh * 0.5 + 6, bw - 12, bh - 12, 10, PALETTE.stickyYellow, PALETTE.ink, 2);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = PALETTE.crimson;
      ctx.font = `900 ${Math.round(23 * scale)}px ${FONT_STACK}`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = PALETTE.ink;
      const titleTxt = '💥 老板血压爆表！';
      ctx.strokeText(titleTxt, 0, -Math.round(16 * scale));
      ctx.fillStyle = PALETTE.coral;
      ctx.fillText(titleTxt, 0, -Math.round(16 * scale));

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${Math.round(13.5 * scale)}px ${FONT_STACK}`;
      ctx.fillText(
        `🌡️ ${core.bossBpTarget}/${core.bossBpTarget} mmHg · 破防飞升，过关结算！`,
        0,
        Math.round(20 * scale)
      );
      ctx.restore();
    }

    // Smooth bright transition veil right before SETTLEMENT
    if (p > 0.84) {
      const veilAlpha = ((p - 0.84) / 0.16) * 0.65;
      ctx.fillStyle = `rgba(255, 248, 231, ${veilAlpha})`;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    }
    ctx.restore();
  }

  private renderPauseModal(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    ctx.fillStyle = 'rgba(30, 27, 24, 0.55)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const w = stage.w - Math.round(56 * scale);
    const h = Math.round(244 * scale);
    const x = stage.x + (stage.w - w) * 0.5;
    const y = stage.y + (stage.h - h) * 0.5;

    this.drawComicCard(ctx, x, y, w, h, 14, PALETTE.bgCream, PALETTE.ink, 3);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(22 * scale)}px ${FONT_STACK}`;
    ctx.fillText('☕ 暂停摸鱼中', x + w * 0.5, y + Math.round(38 * scale));

    const bw = w - 36;
    const bh = Math.round(44 * scale);
    this.drawButton(
      ctx,
      core,
      'pause_resume',
      { x: x + 18, y: y + Math.round(72 * scale), w: bw, h: bh },
      '▶ 继续挨骂（战斗）',
      PALETTE.coral,
      '#FFFFFF',
      PALETTE.ink,
      scale,
      () => core.togglePause()
    );
    this.drawButton(
      ctx,
      core,
      'pause_restart',
      { x: x + 18, y: y + Math.round(126 * scale), w: bw, h: bh },
      '↻ 重开本关',
      PALETTE.stickyYellow,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.startStage(core.currentLevel.id)
    );
    this.drawButton(
      ctx,
      core,
      'pause_quit',
      { x: x + 18, y: y + Math.round(180 * scale), w: bw, h: bh },
      '⌂ 返回工位大厅',
      PALETTE.bgPanel,
      PALETTE.textMuted,
      PALETTE.ink,
      scale,
      () => core.goToLobby()
    );
  }

  private renderSlackerEventModal(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number
  ): void {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const w = stage.w - Math.round(32 * scale);
    const h = Math.round(410 * scale);
    const x = stage.x + (stage.w - w) * 0.5;
    const y = stage.y + (stage.h - h) * 0.5;

    this.drawComicCard(ctx, x, y, w, h, 16, PALETTE.bgCream, PALETTE.ink, 4);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.coral;
    ctx.font = `900 ${Math.round(20 * scale)}px ${FONT_STACK}`;
    ctx.fillText('⚡ 突发工位摸鱼事件！', x + w * 0.5, y + Math.round(34 * scale));

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = `700 ${Math.round(12 * scale)}px ${FONT_STACK}`;
    ctx.fillText('请选择一种职场应变策略（三选一）：', x + w * 0.5, y + Math.round(62 * scale));

    const events = core.pendingSlackerEvents;
    let cardY = y + Math.round(82 * scale);
    const cardH = Math.round(92 * scale);
    const cardGap = Math.round(10 * scale);

    events.forEach((ev, idx) => {
      const btnRect = { x: x + Math.round(16 * scale), y: cardY, w: w - Math.round(32 * scale), h: cardH };
      
      this.drawButton(
        ctx,
        core,
        `slacker_event_${ev.id}_${idx}`,
        btnRect,
        '',
        PALETTE.bgPanel,
        PALETTE.ink,
        ev.color,
        scale,
        () => core.selectSlackerEvent(ev)
      );

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${Math.round(14 * scale)}px ${FONT_STACK}`;
      ctx.fillText(ev.title, btnRect.x + Math.round(14 * scale), btnRect.y + Math.round(10 * scale));

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = `700 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
      ctx.fillText(ev.subtitle, btnRect.x + Math.round(14 * scale), btnRect.y + Math.round(30 * scale));

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `600 ${this.fs(11.5, scale, 11)}px ${FONT_STACK}`;
      this.drawWrappedText(ctx, ev.description, btnRect.x + Math.round(14 * scale), btnRect.y + Math.round(48 * scale), btnRect.w - Math.round(28 * scale), Math.round(14 * scale), 'left');
      ctx.restore();

      cardY += cardH + cardGap;
    });
  }

  private renderSettlement(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    resources: ResourceManager,
    stage: Rect,
    scale: number
  ): void {
    const report = core.diagnosisReport;
    if (!report) return;

    const pad = Math.round(14 * scale);
    const topSafe = core.layout.safeTop + Math.round(4 * scale);
    const card: Rect = {
      x: stage.x + pad,
      y: stage.y + topSafe,
      w: stage.w - pad * 2,
      h: stage.h - topSafe - pad,
    };
    const cs = Math.min(scale, Math.max(0.68, card.h / 590));

    // Cheerful Cream Certificate Poster Frame
    this.drawComicCard(
      ctx,
      card.x,
      card.y,
      card.w,
      card.h,
      14,
      PALETTE.bgPaper,
      PALETTE.ink,
      3
    );

    // Header Stamp Image with Slam Animation
    const stampSize = Math.round(70 * cs);
    const stampRect: Rect = {
      x: card.x + card.w - stampSize - Math.round(16 * cs),
      y: card.y + Math.round(12 * cs),
      w: stampSize,
      h: stampSize,
    };
    const stampImg = resources.getImage('stamp_badge');
    if (stampImg) {
      const slamProgress = Math.min(1, core.settlementAnimTimer / 0.28);
      const stampScale = slamProgress < 1 ? 2.1 - slamProgress * 1.1 : 1.0;
      ctx.save();
      ctx.translate(stampRect.x + stampRect.w * 0.5, stampRect.y + stampRect.h * 0.5);
      ctx.scale(stampScale, stampScale);
      ctx.rotate(-0.08 * (1 - slamProgress));
      const lr = {
        x: -stampRect.w * 0.5,
        y: -stampRect.h * 0.5,
        w: stampRect.w,
        h: stampRect.h,
      };
      this.clipRoundRect(ctx, lr.x, lr.y, lr.w, lr.h, 10);
      this.drawCoverImage(ctx, stampImg, lr);
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = report.victory ? PALETTE.mint : PALETTE.crimson;
    ctx.font = `900 ${Math.round(12 * cs)}px ${FONT_STACK}`;
    ctx.fillText(
      report.victory ? `✅ 职场反杀诊断书 · 第${report.stageId}关` : `💀 工位电量耗尽 · 第${report.stageId}关`,
      card.x + 16,
      card.y + Math.round(14 * cs)
    );

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(22 * cs)}px ${FONT_STACK}`;
    ctx.fillText(report.title, card.x + 16, card.y + Math.round(34 * cs));

    const starsStr = report.victory
      ? `${'★'.repeat(report.stars)}${'☆'.repeat(3 - report.stars)}`
      : '☆☆☆';
    ctx.fillStyle = PALETTE.orange;
    ctx.font = `900 ${Math.round(18 * cs)}px ${MONO_STACK}`;
    ctx.fillText(starsStr, card.x + 16, card.y + Math.round(64 * cs));

    // Verdict Box
    const verdictY = card.y + Math.round(96 * cs);
    const verdictH = Math.round(72 * cs);
    this.drawComicCard(ctx, card.x + 14, verdictY, card.w - 28, verdictH, 10, '#FEF9C3', PALETTE.ink, 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 ${Math.round(12 * cs)}px ${FONT_STACK}`;
    this.drawWrappedText(
      ctx,
      report.verdict,
      card.x + 22,
      verdictY + Math.round(10 * cs),
      card.w - 44,
      Math.round(17 * cs),
      'left'
    );

    // MVP Crazy Quotation Card (Social Sharing Highlight)
    const mvpY = verdictY + verdictH + Math.round(8 * cs);
    const mvpH = Math.round(50 * cs);
    this.drawComicCard(ctx, card.x + 14, mvpY, card.w - 28, mvpH, 8, '#FCE7F3', PALETTE.coral, 2);
    ctx.fillStyle = PALETTE.coral;
    ctx.font = `900 ${Math.max(11, Math.round(11 * cs))}px ${FONT_STACK}`;
    ctx.fillText('🏆 朋友圈晒单卡 · MVP 发疯金句（精神暴击）：', card.x + 22, mvpY + Math.round(6 * cs));
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 ${Math.round(12 * cs)}px ${MONO_STACK}`;
    const quoteStr = report.mvpQuote ? `“${report.mvpQuote}” (💥 ${report.mvpDamage || 0}pt)` : '“暂无高能金句，建议多发发疯！”';
    this.drawWrappedText(ctx, quoteStr, card.x + 22, mvpY + Math.round(20 * cs), card.w - 44, Math.round(15 * cs), 'left');

    // Metrics Grid (2x3)
    const gridY = mvpY + mvpH + Math.round(8 * cs);
    const metrics = [
      ['用时', `${report.timeUsedSec} 秒`],
      ['碎字数', `${report.shredCount} 词`],
      ['篡改反噬', `${report.mutateCount} 次`],
      ['言灵/彩蛋', `${report.formulaCount + report.ultimateCount} / ${report.eggCount}`],
      ['最高连击', `${report.maxCombo} 连`],
      ['获得碎片', `+${report.shardsEarned}`],
    ];
    const cellW = Math.floor((card.w - 36) / 2);
    const cellH = Math.round(48 * cs);

    metrics.forEach(([label, val], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const mx = card.x + 14 + col * (cellW + 8);
      const my = gridY + row * (cellH + Math.round(7 * cs));
      this.drawComicCard(ctx, mx, my, cellW, cellH, 8, PALETTE.bgPanel, PALETTE.ink, 1.8);
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = `700 ${Math.round(11 * cs)}px ${FONT_STACK}`;
      ctx.fillText(label, mx + 10, my + Math.round(7 * cs));
      ctx.fillStyle = idx === 5 ? PALETTE.coral : PALETTE.sky;
      ctx.font = `900 ${Math.round(14 * cs)}px ${MONO_STACK}`;
      ctx.fillText(val, mx + 10, my + Math.round(25 * cs));
    });

    // Newly unlocked codex line
    const unlockY = gridY + 3 * (cellH + Math.round(7 * cs)) + Math.round(4 * cs);
    if (report.newlyUnlockedCodex.length > 0) {
      ctx.fillStyle = PALETTE.coral;
      ctx.font = `800 ${Math.round(12 * cs)}px ${FONT_STACK}`;
      ctx.fillText(
        `📖 新解锁图鉴：${report.newlyUnlockedCodex.join('、')}`,
        card.x + 16,
        unlockY
      );
    }

    // Bottom Actions
    const btnH = Math.round(44 * cs);
    const shareY = card.y + card.h - btnH * 2 - Math.round(22 * cs);
    this.drawButton(
      ctx,
      core,
      'settle_share',
      { x: card.x + 14, y: shareY, w: card.w - 28, h: btnH },
      '📤 保存搞笑诊断分享卡',
      PALETTE.stickyYellow,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.exportDiagnosisCard()
    );

    const halfW = Math.floor((card.w - 36) / 2);
    const rowY = card.y + card.h - btnH - Math.round(12 * cs);

    if (report.victory && report.stageId < LEVELS.length) {
      this.drawButton(
        ctx,
        core,
        'settle_next',
        { x: card.x + 14, y: rowY, w: halfW, h: btnH },
        `▶ 下一关 (第${report.stageId + 1}关)`,
        PALETTE.coral,
        '#FFFFFF',
        PALETTE.ink,
        scale,
        () => core.startStage(report.stageId + 1)
      );
    } else {
      this.drawButton(
        ctx,
        core,
        'settle_replay',
        { x: card.x + 14, y: rowY, w: halfW, h: btnH },
        '↻ 再战本关',
        PALETTE.coral,
        '#FFFFFF',
        PALETTE.ink,
        scale,
        () => core.startStage(report.stageId)
      );
    }

    this.drawButton(
      ctx,
      core,
      'settle_lobby',
      { x: card.x + 22 + halfW, y: rowY, w: halfW, h: btnH },
      '⌂ 返回大厅',
      PALETTE.bgPanel,
      PALETTE.ink,
      PALETTE.ink,
      scale,
      () => core.goToLobby()
    );

    if (core.sharePreviewTimer > 0 && core.sharePreviewToast) {
      this.drawToast(ctx, stage, core.sharePreviewToast, PALETTE.mint, scale, 0.5);
    }
  }

  // UI Helper Primitives
  private mapFunnyColor(c: string): string {
    if (c === '#EC4899') return PALETTE.coral;
    if (c === '#22D3EE') return PALETTE.sky;
    if (c === '#84CC16') return PALETTE.mint;
    if (c === '#FEF08A') return PALETTE.stickyYellow;
    if (c === '#F59E0B') return PALETTE.orange;
    if (c === '#A855F7') return PALETTE.grape;
    if (c === '#94A3B8' || c === '#CBD5E1') return '#E2E8F0';
    return c;
  }

  private drawComicCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
    stroke: string,
    lineWidth = 2
  ): void {
    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    this.fillRoundRect(ctx, x + 2.5, y + 3.5, w, h, r);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    this.fillRoundRect(ctx, x, y, w, h, r);
    this.strokeRoundRect(ctx, x, y, w, h, r);
    ctx.restore();
  }

  private drawSubpageHeader(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    stage: Rect,
    scale: number,
    title: string,
    onBack: () => void
  ): void {
    const pad = Math.round(14 * scale);
    const topY = stage.y + core.layout.safeTop + Math.round(8 * scale);
    const backRect: Rect = {
      x: stage.x + pad,
      y: topY,
      w: Math.round(76 * scale),
      h: Math.round(36 * scale),
    };
    this.drawButton(
      ctx,
      core,
      'sub_back',
      backRect,
      '← 返回',
      PALETTE.bgPanel,
      PALETTE.ink,
      PALETTE.ink,
      scale * 0.92,
      onBack
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(17 * scale)}px ${FONT_STACK}`;
    ctx.fillText(title, stage.x + stage.w * 0.5 + Math.round(18 * scale), backRect.y + backRect.h * 0.5);
  }

  private drawButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    id: string,
    rect: Rect,
    label: string,
    bg: string,
    fg: string,
    border: string,
    scale: number,
    action: () => void
  ): void {
    const isPressed = core.pressedButtonId === id;
    const isHovered = core.hoveredButtonId === id;
    const pressOffset = isPressed ? 2.5 : 0;
    const lip = isPressed ? 1 : 3.5;

    ctx.save();
    // Hard comic ink shadow lip
    ctx.fillStyle = PALETTE.ink;
    this.fillRoundRect(ctx, rect.x + 1, rect.y + lip + pressOffset, rect.w, rect.h, 9);

    const drawY = rect.y + pressOffset;
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = isHovered ? 2.6 : 2;
    this.fillRoundRect(ctx, rect.x, drawY, rect.w, rect.h, 9);
    this.strokeRoundRect(ctx, rect.x, drawY, rect.w, rect.h, 9);

    if (isHovered && !isPressed) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      this.fillRoundRect(ctx, rect.x, drawY, rect.w, rect.h, 9);
    }

    ctx.fillStyle = fg;
    ctx.font = `900 ${this.fs(14, scale, 12)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.truncateText(ctx, label, rect.w - 14), rect.x + rect.w * 0.5, drawY + rect.h * 0.5);
    ctx.restore();

    core.uiButtons.push({ id, rect, action });
  }

  private drawToast(
    ctx: CanvasRenderingContext2D,
    stage: Rect,
    text: string,
    color: string,
    scale: number,
    yFrac: number
  ): void {
    const w = stage.w - 40;
    const h = Math.max(36, Math.round(36 * scale));
    const x = stage.x + 20;
    const y = stage.y + Math.round(stage.h * yFrac);
    this.drawComicCard(ctx, x, y, w, h, 9, color, PALETTE.ink, 2.5);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${this.fs(12, scale, 12)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w * 0.5, y + h * 0.5);
  }

  private drawCoverImage(ctx: CanvasRenderingContext2D, img: CanvasImageSource, rect: Rect): void {
    const iw = (img as HTMLImageElement).width || 1;
    const ih = (img as HTMLImageElement).height || 1;
    const scale = Math.max(rect.w / iw, rect.h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = rect.x + (rect.w - dw) * 0.5;
    const dy = rect.y + (rect.h - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    align: CanvasTextAlign
  ): void {
    ctx.textAlign = align;
    let line = '';
    let curY = y;
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, curY);
        line = ch;
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line.length > 0) {
      ctx.fillText(line, x, curY);
    }
  }

  private truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out + '…';
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  private fillRoundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    this.roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  }

  private strokeRoundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    this.roundRectPath(ctx, x, y, w, h, r);
    ctx.stroke();
  }

  private clipRoundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    this.roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();
  }
}

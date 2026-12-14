import { GameCore } from '../game/GameCore';
import { computeQuoteCutRuns } from '../game/QuoteDiff';
import {
  checkShieldWeakness,
  getCompoundResonanceNextHint,
  getShieldWeaknessCondition,
  getWeaknessApproachShort,
  getWeaknessProgressHint,
  getWeaknessRiddle,
  mapComboToWeaknessKind,
} from '../game/LexiconData';
import {
  BannerToken,
  BossMood,
  BossVisualId,
  FiredQuoteRecord,
  Rect,
  SentenceBanner,
  SlotTile,
  VectorIconKind,
  WordPosTag,
} from '../game/types';

const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const COLORS = {
  outerBg: '#090E19',
  stageBg: '#0F172A',
  stageBgDeep: '#0B111E',
  ink: '#1E293B',
  inkDark: '#141923',
  officeWall: '#1E2B42',
  officeWallShadow: '#152033',
  arenaTop: '#101829',
  arenaBot: '#101829',
  kraftStripTop: '#EFE0C1',
  kraftStripBot: '#D7BE92',
  kraftTileTop: '#F3E5C8',
  kraftTileBot: '#DFC79C',
  kraftTileLip: '#B08B55',
  deskTop: '#C9935B',
  deskShadow: '#A7723F',
  deskFront: '#7D4E24',
  coralTop: '#C93B2B',
  coralBot: '#9E261B',
  coralLip: '#6B150E',
  bottomBgTop: '#162035',
  bottomBgBot: '#162035',
  neonCyan: '#00F5D4',
  neonMagenta: '#FF2A85',
};

const OUTER_STROKE_W = 3;

export class CanvasRenderer {
  private fs(base: number, scale: number, minPx = 11): number {
    return Math.max(minPx, Math.round(base * scale));
  }

  private drawKraftGrain(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    seed: number,
    scale: number
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 74, 34, 0.16)';
    ctx.lineWidth = Math.max(1, 1.1 * scale);
    ctx.lineCap = 'round';
    const count = 4;
    for (let i = 0; i < count; i++) {
      const rx = 0.14 + (((seed * 37 + i * 53) % 72) / 100);
      const ry = 0.18 + (((seed * 29 + i * 41) % 64) / 100);
      const len = (4 + ((seed + i * 7) % 5)) * scale;
      const fx = x + w * rx;
      const fy = y + h * ry;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + len, fy + (i % 2 === 0 ? 0.6 : -0.6) * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAdOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const ad = core.adSession;
    if (!ad) return;
    const { stage, scale } = core.layout;

    // Clear underlying buttons while IAA modal is active so clicks never bleed through
    core.uiButtons = [];

    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 16, 0.88)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const isPlaying = ad.phase === 'playing';
    const cardW = Math.min(stage.w - 30 * scale, 316 * scale);
    const cardH = (isPlaying ? 286 : 244) * scale;
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    this.roundRectPath(ctx, cx + 3 * scale, cy + 4 * scale, cardW, cardH, 14 * scale);
    ctx.fillStyle = '#03060C';
    ctx.fill();

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 14 * scale);
    ctx.fillStyle = '#141E33';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = isPlaying ? '#FACC15' : '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Header strip
    const headH = 42 * scale;
    this.roundRectPath(ctx, cx + 2, cy + 2, cardW - 4, headH, 11 * scale);
    ctx.fillStyle = isPlaying ? '#0F172A' : '#14695A';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(15, scale, 13)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'ad_video',
      ad.title,
      cx + cardW * 0.5,
      cy + headH * 0.5 + 1,
      8 * scale,
      6 * scale,
      '#FEF9C3',
      '#FACC15',
      COLORS.inkDark,
      2.6
    );

    if (isPlaying) {
      // Canvas simulated rewarded video viewport
      const screenX = cx + 16 * scale;
      const screenY = cy + headH + 12 * scale;
      const screenW = cardW - 32 * scale;
      const screenH = 114 * scale;
      const progress = Math.max(0, Math.min(1, ad.timer / Math.max(0.1, ad.duration)));
      const remain = Math.max(0, ad.duration - ad.timer);

      this.roundRectPath(ctx, screenX, screenY, screenW, screenH, 10 * scale);
      ctx.fillStyle = '#090E1A';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Animated sponsor wave bars inside video canvas
      const barCount = 9;
      const barGap = 6 * scale;
      const barW = 10 * scale;
      const barsStartX = screenX + screenW * 0.5 - ((barCount * barW + (barCount - 1) * barGap) * 0.5);
      const baseLineY = screenY + 62 * scale;
      for (let i = 0; i < barCount; i++) {
        const wave = 0.35 + 0.65 * Math.abs(Math.sin(core.totalTime * 6.5 + i * 0.72));
        const bh = (12 + 28 * wave) * scale;
        this.roundRectPath(ctx, barsStartX + i * (barW + barGap), baseLineY - bh * 0.5, barW, bh, 3 * scale);
        ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#FACC15';
        ctx.fill();
      }

      // Countdown badge
      const badgeW = 92 * scale;
      const badgeH = 20 * scale;
      this.roundRectPath(ctx, screenX + screenW - badgeW - 8 * scale, screenY + 8 * scale, badgeW, badgeH, 6 * scale);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`倒计时 ${remain.toFixed(1)}s`, screenX + screenW - badgeW * 0.5 - 8 * scale, screenY + 18 * scale);

      // Reward strip + progress bar
      ctx.fillStyle = '#A7F3D0';
      ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`激励奖励：${ad.rewardLabel}`, cx + cardW * 0.5, screenY + screenH - 22 * scale);

      const pBarX = screenX + 14 * scale;
      const pBarY = screenY + screenH - 11 * scale;
      const pBarW = screenW - 28 * scale;
      const pBarH = 5 * scale;
      this.roundRectPath(ctx, pBarX, pBarY, pBarW, pBarH, pBarH * 0.5);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      if (progress > 0) {
        this.roundRectPath(ctx, pBarX, pBarY, Math.max(pBarH, pBarW * progress), pBarH, pBarH * 0.5);
        ctx.fillStyle = '#10B981';
        ctx.fill();
      }

      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${this.fs(9.6, scale, 8.2)}px ${FONT_STACK}`;
      const subLine = this.wrapText(ctx, ad.subtitle, cardW - 36 * scale, 2);
      subLine.forEach((ln, idx) => {
        ctx.fillText(ln, cx + cardW * 0.5, screenY + screenH + 18 * scale + idx * 14 * scale);
      });

      const cancelRect: Rect = {
        x: cx + 22 * scale,
        y: cy + cardH - 54 * scale,
        w: cardW - 44 * scale,
        h: 40 * scale,
      };
      this.drawModalButton(
        ctx,
        core,
        cancelRect,
        'ad_cancel_playing',
        '放弃奖励并关闭',
        '#1E293B',
        '#CBD5E1',
        () => core.cancelAdSession()
      );
    } else {
      // Prompt confirmation card before playing rewarded video
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `700 ${this.fs(11.5, scale, 9.5)}px ${FONT_STACK}`;
      const lines = this.wrapText(ctx, ad.subtitle, cardW - 36 * scale, 2);
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, cx + cardW * 0.5, cy + headH + 26 * scale + idx * 16 * scale);
      });

      // Reward highlight card
      const rewX = cx + 18 * scale;
      const rewY = cy + headH + 64 * scale;
      const rewW = cardW - 36 * scale;
      const rewH = 34 * scale;
      this.roundRectPath(ctx, rewX, rewY, rewW, rewH, 8 * scale);
      ctx.fillStyle = '#0B111E';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
      this.drawIconTextRow(
        ctx,
        'sparkle',
        ad.rewardLabel,
        cx + cardW * 0.5,
        rewY + rewH * 0.5 + 0.5,
        5.5 * scale,
        5 * scale,
        '#FDE047',
        '#38BDF8',
        COLORS.inkDark
      );

      const btnW = cardW - 36 * scale;
      const watchRect: Rect = { x: cx + 18 * scale, y: cy + cardH - 96 * scale, w: btnW, h: 40 * scale };
      const skipRect: Rect = { x: cx + 18 * scale, y: cy + cardH - 50 * scale, w: btnW, h: 36 * scale };

      this.drawModalButton(
        ctx,
        core,
        watchRect,
        'ad_watch_confirm',
        '观看激励解锁',
        '#14695A',
        '#FEF9C3',
        () => core.triggerRewardedAd(ad.placement),
        'ad_video'
      );
      this.drawModalButton(
        ctx,
        core,
        skipRect,
        'ad_prompt_cancel',
        '继续战斗',
        '#1E293B',
        '#CBD5E1',
        () => core.cancelAdSession()
      );
    }

    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { canvasW, canvasH, stage, scale, isWideDesktop } = core.layout;
    core.uiButtons = [];

    this.drawOuterBackdrop(ctx, canvasW, canvasH, stage, isWideDesktop);

    ctx.save();
    this.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, isWideDesktop ? 16 : 0);
    ctx.clip();

    if (core.cameraShake > 0.2 || core.cyberGlitchTimer > 0.02) {
      const shakeMag = Math.max(core.cameraShake, core.cyberGlitchTimer * 10);
      const sx = (Math.random() - 0.5) * shakeMag * 1.5;
      const sy = (Math.random() - 0.5) * shakeMag * 1.5;
      const rot = Math.sin(core.totalTime * 96) * Math.min(22, core.cameraShake) * 0.0022;
      const stageCx = stage.x + stage.w * 0.5;
      const stageCy = stage.y + stage.h * 0.5;
      ctx.translate(stageCx + sx, stageCy + sy);
      ctx.rotate(rot);
      ctx.translate(-stageCx, -stageCy);
    }

    if (core.state === 'INIT') {
      this.drawLoadingScreen(ctx, core);
      ctx.restore();
      return;
    }

    if (core.state === 'LOBBY') {
      this.drawLobbyScreen(ctx, core);
      if (core.showQuoteWallModal) {
        if (core.selectedPosterQuote) {
          this.drawSingleQuotePosterModal(ctx, core, core.selectedPosterQuote);
        } else {
          this.drawQuoteWallModal(ctx, core);
        }
      }
      this.drawToast(ctx, core);
      if (core.buttonRipple) {
        const p = core.buttonRipple.timer / core.buttonRipple.duration;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.35;
        ctx.strokeStyle = '#00F5D4';
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.arc(core.buttonRipple.x, core.buttonRipple.y, 10 + p * 34 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 3-zone portrait stage: Top 22% / Middle 53% / Bottom 25%
    this.drawTopZone(ctx, core);
    this.drawArenaZone(ctx, core);
    this.drawBottomZone(ctx, core);

    // Cross-zone flying picked tiles & counter-attack projectiles
    this.drawFlyingTiles(ctx, core);
    this.drawProjectiles(ctx, core);

    // Particles, callouts, shield break celebration & toast
    this.drawParticles(ctx, core);
    this.drawCallouts(ctx, core);
    if (core.hitStopTimer > 0) {
      this.drawHitStopComicFreeze(ctx, core);
    }
    if (core.cyberGlitchTimer > 0.02 || core.state === 'SHIELD_BREAK') {
      this.drawCyberGlitchOverlay(ctx, core);
    }
    if (core.state === 'COUNTDOWN') {
      this.drawCountdownOverlay(ctx, core);
    } else if (core.offWorkCelebrationTimer > 0 && core.state === 'SHIELD_BREAK') {
      this.drawFridayOffWorkBanner(ctx, core);
    } else if (core.state === 'SHIELD_BREAK') {
      this.drawShieldBreakBanner(ctx, core);
    } else if (core.state === 'AHA_REVERSAL') {
      this.drawAhaReversalScene(ctx, core);
    } else if (core.state === 'BOSS_BLOWOUT') {
      this.drawBossBlowoutScene(ctx, core);
      if (core.offWorkCelebrationTimer > 0) {
        this.drawFridayOffWorkBanner(ctx, core);
      }
    }
    this.drawToast(ctx, core);

    if (core.buttonRipple) {
      const p = core.buttonRipple.timer / core.buttonRipple.duration;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.35;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.arc(core.buttonRipple.x, core.buttonRipple.y, 10 + p * 34 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (core.state === 'PAUSED') {
      this.drawPauseOverlay(ctx, core);
      this.drawToast(ctx, core);
    } else if (core.state === 'SETTLEMENT') {
      this.drawSettlementModal(ctx, core);
      if (core.showComparisonShareModal) {
        this.drawComparisonShareModal(ctx, core);
      }
      if (core.selectedPosterQuote) {
        this.drawSingleQuotePosterModal(ctx, core, core.selectedPosterQuote);
      }
      this.drawToast(ctx, core);
    }

    if (core.adSession) {
      this.drawAdOverlay(ctx, core);
      this.drawToast(ctx, core);
    }

    ctx.restore();

    if (isWideDesktop) {
      ctx.save();
      this.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, 16);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      this.roundRectPath(ctx, stage.x + 2, stage.y + 2, stage.w - 4, stage.h - 4, 14);
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawOuterBackdrop(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    stage: Rect,
    isWideDesktop: boolean
  ): void {
    ctx.fillStyle = COLORS.outerBg;
    ctx.fillRect(0, 0, canvasW, canvasH);
    if (!isWideDesktop) return;

    // Flat crisp shadow offset block (no blur halos)
    ctx.save();
    ctx.fillStyle = '#050810';
    this.roundRectPath(ctx, stage.x + 6, stage.y + 8, stage.w, stage.h, 16);
    ctx.fill();
    ctx.fillStyle = COLORS.stageBg;
    this.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, 16);
    ctx.fill();
    ctx.restore();
  }

  private drawLoadingScreen(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.fillStyle = COLORS.stageBg;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.46;

    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.font = `900 ${this.fs(32, scale, 24)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('《字面意思》', cx, cy - 26 * scale);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `700 ${this.fs(13, scale)}px ${FONT_STACK}`;
    ctx.fillText('工位就绪中… 准备断章取义反杀老板', cx, cy + 12 * scale);

    const barW = stage.w * 0.56;
    const barH = 12 * scale;
    const bx = cx - barW * 0.5;
    const by = cy + 38 * scale;
    this.roundRectPath(ctx, bx, by, barW, barH, barH * 0.5);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    const fillW = barW;
    this.roundRectPath(ctx, bx + 2, by + 2, fillW - 4, barH - 4, (barH - 4) * 0.5);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
  }

  // =========================================================================
  // TOP ZONE (22%): Flat Matte Office, 2.5D Desk, Chibi Boss & Oversized Props
  // =========================================================================
  private drawTopZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { topZoneRect, bossShieldBarRect, bossRect, shieldBubbleRect, timerStripRect, scale } = core.layout;
    const deskTopY = topZoneRect.y + topZoneRect.h - Math.round(20 * scale);
    const hudDividerY = bossRect.y - Math.round(3 * scale);
    const sceneTopY = hudDividerY;
    const sceneH = Math.max(40, deskTopY - sceneTopY);
    const inOverdrive = core.overdriveTimer > 0;

    // 1. Flat Matte Office Wall + Single Shadow Band (below HUD header band)
    ctx.fillStyle = inOverdrive ? '#27272A' : COLORS.officeWall;
    ctx.fillRect(topZoneRect.x, topZoneRect.y, topZoneRect.w, topZoneRect.h);
    ctx.fillStyle = inOverdrive ? '#18181B' : COLORS.officeWallShadow;
    ctx.fillRect(topZoneRect.x, sceneTopY + sceneH * 0.56, topZoneRect.w, topZoneRect.y + topZoneRect.h - (sceneTopY + sceneH * 0.56));

    // Dedicated dark slate HUD header band (clean separation from the comic office stage)
    const headerH = Math.max(0, hudDividerY - topZoneRect.y);
    if (headerH > 0) {
      ctx.fillStyle = '#0C1322';
      ctx.fillRect(topZoneRect.x, topZoneRect.y, topZoneRect.w, headerH);
      ctx.fillStyle = COLORS.inkDark;
      ctx.fillRect(topZoneRect.x, hudDividerY - 2, topZoneRect.w, 2);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(topZoneRect.x, hudDividerY, topZoneRect.w, 1);
    }

    // Left window behind Boss with matte dark pane + blinds + 3px #141923 outer frame
    const winW = topZoneRect.w * 0.13;
    const winY = sceneTopY + 5 * scale;
    const winH = Math.max(24, sceneH * 0.66);
    ctx.fillStyle = inOverdrive ? '#3F3F46' : '#16253C';
    ctx.fillRect(topZoneRect.x, winY, winW, winH);
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.22)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 3; i++) {
      const ly = winY + (winH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(topZoneRect.x, ly);
      ctx.lineTo(topZoneRect.x + winW, ly);
      ctx.stroke();
    }
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(topZoneRect.x - 1, winY, winW + 1, winH);

    // Background cubicle partition + subtle monitors behind Boss & bubble
    const cubH = Math.min(24 * scale, sceneH * 0.34);
    const cubY = deskTopY - cubH;
    ctx.fillStyle = inOverdrive ? '#3F3F46' : '#26354F';
    ctx.fillRect(topZoneRect.x + winW, cubY, topZoneRect.w - winW + 2, cubH);
    ctx.fillStyle = inOverdrive ? '#27272A' : '#1A263B';
    ctx.fillRect(topZoneRect.x + winW, cubY + cubH * 0.54, topZoneRect.w - winW + 2, cubH * 0.46);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(topZoneRect.x + winW, cubY, topZoneRect.w - winW + 2, cubH);

    // Subtle background monitor peeking left-of-Boss
    const mx = topZoneRect.x + topZoneRect.w * 0.35;
    const my = cubY - 14 * scale;
    const mw = 28 * scale;
    const mh = 18 * scale;
    ctx.fillStyle = '#334155';
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = inOverdrive ? '#52525B' : '#0F2A3E';
    ctx.fillRect(mx + 3 * scale, my + 3 * scale, mw - 6 * scale, mh - 6 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(mx, my, mw, mh);

    // 2. Boss Character (Q-version 3-head-tall, head = 40%) behind 2.5D desk
    this.drawComicBoss(ctx, core, bossRect, deskTopY);

    // 3. 2.5D Tilted Matte Oak Desk (斜俯视 trapezoid) + Oversized Office Props
    const deskAmp = core.deskShakeTimer > 0 ? Math.min(1, core.deskShakeTimer * 2.2) : 0;
    const deskShakeX = deskAmp > 0 ? Math.sin(core.totalTime * 75) * 3.5 * scale * deskAmp : 0;
    const deskShakeY = deskAmp > 0 ? Math.cos(core.totalTime * 62) * 3.0 * scale * deskAmp : 0;

    ctx.save();
    ctx.translate(deskShakeX, deskShakeY);
    const deskH = topZoneRect.y + topZoneRect.h - deskTopY;
    const topSurfaceH = Math.round(deskH * 0.58);
    const leftEdge = topZoneRect.x - 4;
    const rightEdge = topZoneRect.x + topZoneRect.w + 4;
    const inset = 10 * scale;

    // 2.5D tilted top surface trapezoid
    ctx.beginPath();
    ctx.moveTo(leftEdge + inset, deskTopY);
    ctx.lineTo(rightEdge - inset, deskTopY);
    ctx.lineTo(rightEdge, deskTopY + topSurfaceH);
    ctx.lineTo(leftEdge, deskTopY + topSurfaceH);
    ctx.closePath();
    ctx.fillStyle = inOverdrive ? '#71717A' : COLORS.deskTop;
    ctx.fill();

    // Single flat shadow band along front edge of desktop
    ctx.fillStyle = inOverdrive ? '#52525B' : COLORS.deskShadow;
    ctx.fillRect(leftEdge, deskTopY + topSurfaceH - 5 * scale, rightEdge - leftEdge, 5 * scale);

    // Desk front apron
    ctx.fillStyle = inOverdrive ? '#3F3F46' : COLORS.deskFront;
    ctx.fillRect(leftEdge, deskTopY + topSurfaceH, rightEdge - leftEdge, deskH - topSurfaceH + 4);

    // Unified 3px #141923 outer contour lines on 2.5D desk
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.beginPath();
    ctx.moveTo(leftEdge, deskTopY);
    ctx.lineTo(rightEdge, deskTopY);
    ctx.moveTo(leftEdge, deskTopY + topSurfaceH);
    ctx.lineTo(rightEdge, deskTopY + topSurfaceH);
    ctx.moveTo(leftEdge, topZoneRect.y + topZoneRect.h);
    ctx.lineTo(rightEdge, topZoneRect.y + topZoneRect.h);
    ctx.stroke();

    // Oversized Office Props (giant pencil mug, kraft sticky notes, stacked folders)
    this.drawDeskProps(ctx, topZoneRect, deskTopY, scale, inOverdrive);

    // 4. Oversized Boss Coffee Cup & Splayed Hand on top of desk
    this.drawBossDeskHands(ctx, core, bossRect, deskTopY);
    ctx.restore();

    // 5. Boss Shield Bar in Top HUD Row 2 + Kraft Memo Speech Bubble + Top Strip
    this.drawBossShieldBar(ctx, core, bossShieldBarRect);
    this.drawShieldBubble(ctx, core, shieldBubbleRect);
    this.drawTopStrip(ctx, core, timerStripRect);
  }

  private drawDeskProps(
    ctx: CanvasRenderingContext2D,
    topZoneRect: Rect,
    deskTopY: number,
    scale: number,
    inOverdrive = false
  ): void {
    ctx.save();
    ctx.lineJoin = 'round';

    // Oversized Pencil Mug on far left (cleanly left of Boss)
    const cupX = topZoneRect.x + 8 * scale;
    const cupY = deskTopY - 10 * scale;
    const cupW = 16 * scale;
    const cupH = 17 * scale;

    // Giant yellow pencil + cyan marker sticking out
    ctx.fillStyle = inOverdrive ? '#A1A1AA' : '#F59E0B';
    ctx.fillRect(cupX + 2.5 * scale, cupY - 10 * scale, 4.5 * scale, 11 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(cupX + 2.5 * scale, cupY - 10 * scale, 4.5 * scale, 11 * scale);

    ctx.fillStyle = inOverdrive ? '#D4D4D8' : COLORS.neonCyan;
    ctx.fillRect(cupX + 8.5 * scale, cupY - 12 * scale, 4.5 * scale, 13 * scale);
    ctx.strokeRect(cupX + 8.5 * scale, cupY - 12 * scale, 4.5 * scale, 13 * scale);

    // Mug body (matte slate + single right shadow block + 3px ink)
    ctx.fillStyle = '#475569';
    ctx.fillRect(cupX, cupY, cupW, cupH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cupX + cupW * 0.62, cupY, cupW * 0.38, cupH);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(cupX, cupY, cupW, cupH);

    // Kraft sticky note / tilted memo sheet in the open desk area right of Boss
    const p1X = topZoneRect.x + topZoneRect.w * 0.48;
    const p1Y = deskTopY + 2 * scale;
    ctx.fillStyle = inOverdrive ? '#D4D4D8' : COLORS.kraftTileTop;
    ctx.beginPath();
    ctx.moveTo(p1X, p1Y);
    ctx.lineTo(p1X + 36 * scale, p1Y - 1 * scale);
    ctx.lineTo(p1X + 41 * scale, p1Y + 8 * scale);
    ctx.lineTo(p1X + 5 * scale, p1Y + 9 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Oversized Stacked Folders + Kraft Memo Pad on far right
    const bkX = topZoneRect.x + topZoneRect.w - 46 * scale;
    const bkY = deskTopY - 4 * scale;
    ctx.fillStyle = inOverdrive ? '#52525B' : COLORS.coralTop;
    ctx.fillRect(bkX, bkY + 4 * scale, 38 * scale, 7 * scale);
    ctx.fillStyle = inOverdrive ? '#3F3F46' : COLORS.coralBot;
    ctx.fillRect(bkX + 24 * scale, bkY + 4 * scale, 14 * scale, 7 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.strokeRect(bkX, bkY + 4 * scale, 38 * scale, 7 * scale);

    ctx.fillStyle = inOverdrive ? '#D4D4D8' : COLORS.kraftTileTop;
    ctx.fillRect(bkX + 3 * scale, bkY - 3 * scale, 33 * scale, 7 * scale);
    ctx.fillStyle = inOverdrive ? '#A1A1AA' : COLORS.kraftTileBot;
    ctx.fillRect(bkX + 22 * scale, bkY - 3 * scale, 14 * scale, 7 * scale);
    ctx.strokeRect(bkX + 3 * scale, bkY - 3 * scale, 33 * scale, 7 * scale);

    ctx.restore();
  }

  private drawTopStrip(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { topZoneRect, scale } = core.layout;
    const pad = Math.round(10 * scale);
    const inTut = core.isTutorialMatch;
    const isUrgent = !inTut && core.timeLeft <= 12;

    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.h * 0.5);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Thin neon emphasis border inside 3px dark outline
    this.roundRectPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, Math.max(4, rect.h * 0.5 - 1.5));
    ctx.strokeStyle = inTut ? COLORS.neonCyan : isUrgent ? COLORS.neonMagenta : '#334155';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const isFriday =
      !inTut &&
      core.lobbyMode === 'topic' &&
      Boolean(core.workplaceTopics[core.currentTopicIndex]?.fridayRush);
    const clockProgress = Math.min(
      1,
      (core.elapsedSec + core.fridayClockAdvanceSec) / Math.max(1, core.matchDurationSec)
    );
    const clockMin = Math.min(60, Math.round(30 + clockProgress * 30));
    const clockStr = clockMin >= 60 ? '18:00' : `17:${String(clockMin).padStart(2, '0')}`;
    const fridayClockLabel = clockMin >= 60 ? '18:00·打卡!' : `周五 ${clockStr}`;

    const secStr = `${Math.ceil(core.timeLeft)}s`;
    const targetBosses = core.targetBossCount;
    const isLiveGoalStrip = !(inTut && core.tutorialStep > 0);
    const goalHud = core.getLiveMatchGoalHud();
    const timeTail = isFriday ? `${fridayClockLabel} · 剩${secStr}` : `剩${secStr}`;
    const stripText = !isLiveGoalStrip
      ? `轻松教学: 破${targetBosses}波(${core.shieldsBroken}/${targetBosses}) · 引导暂停计时`
      : `${goalHud.summaryText} · ${timeTail}`;
    const stripColor = inTut
      ? '#6EE7B7'
      : isFriday && clockMin >= 60
      ? '#6EE7B7'
      : isUrgent && Math.floor(core.totalTime * 4) % 2 === 0
      ? '#FCA5A5'
      : goalHud.highlightGold
      ? '#FEF08A'
      : '#F8FAFC';

    ctx.font = `800 ${this.fs(inTut ? 9.8 : 9.8, scale, 8.2)}px ${MONO_STACK}`;
    const textW = ctx.measureText(stripText).width;
    const availW = Math.max(80 * scale, rect.w - 14 * scale);

    if (isLiveGoalStrip) {
      // 3 live mini procedural stars + compact goal & timer string
      const starR = 4.1 * scale;
      const starGap = 9.5 * scale;
      const starsBlockW = starGap * 2 + starR * 2;
      const blockGap = 6 * scale;
      const totalRowW = starsBlockW + blockGap + textW;
      const stripFit = totalRowW > availW ? availW / totalRowW : 1;

      ctx.save();
      ctx.translate(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      if (stripFit < 1) ctx.scale(stripFit, 1);
      const startX = -totalRowW * 0.5;
      for (let s = 0; s < 3; s++) {
        this.drawStarIcon(
          ctx,
          startX + starR + s * starGap,
          -0.5,
          starR,
          goalHud.litStars[s],
          '#FACC15',
          '#475569'
        );
      }
      ctx.fillStyle = stripColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(stripText, startX + starsBlockW + blockGap, 0);
      ctx.restore();
    } else {
      const iconR = 5.2 * scale;
      const iconGap = 4.5 * scale;
      const rowW = iconR * 2 + iconGap + textW;
      const stripFit = rowW > availW ? availW / rowW : 1;
      ctx.save();
      ctx.translate(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      if (stripFit < 1) ctx.scale(stripFit, 1);
      this.drawIconTextRow(
        ctx,
        'clock',
        stripText,
        0,
        0,
        iconR,
        iconGap,
        stripColor,
        COLORS.neonCyan,
        COLORS.inkDark
      );
      ctx.restore();
    }
    ctx.restore();

    const btnSize = Math.round(rect.h);
    const muteRect: Rect = {
      x: topZoneRect.x + pad,
      y: rect.y,
      w: btnSize,
      h: btnSize,
    };
    this.drawMiniCircleButton(ctx, core, muteRect, 'mute', core.meta.muted ? 'muted' : 'sound', () =>
      core.toggleMute()
    );

    const pauseRect: Rect = {
      x: topZoneRect.x + topZoneRect.w - pad - btnSize,
      y: rect.y,
      w: btnSize,
      h: btnSize,
    };
    this.drawMiniCircleButton(ctx, core, pauseRect, 'pause', 'pause', () => core.togglePause());
  }

  private drawMiniCircleButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    id: string,
    iconKind: 'sound' | 'muted' | 'pause' | 'sparkle' | 'quote',
    action: () => void
  ): void {
    core.uiButtons.push({ id, rect, action });
    const pressed = core.pressedButtonId === id;
    const hovered = core.hoveredButtonId === id;
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5 + (pressed ? 1 : 0);
    const r = rect.w * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = hovered ? '#24324D' : '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, r - 1.6), 0, Math.PI * 2);
    ctx.strokeStyle = hovered ? COLORS.neonCyan : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = '#F8FAFC';
    ctx.fillStyle = '#F8FAFC';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (iconKind === 'pause') {
      const barW = Math.max(2, r * 0.24);
      const barH = r * 0.88;
      ctx.fillRect(cx - r * 0.34, cy - barH * 0.5, barW, barH);
      ctx.fillRect(cx + r * 0.1, cy - barH * 0.5, barW, barH);
    } else if (iconKind === 'sparkle' || iconKind === 'quote') {
      this.drawVectorIcon(ctx, 'sparkle', cx, cy, r * 0.52, '#F59E0B', '#FDE047');
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.44, cy - r * 0.2);
      ctx.lineTo(cx - r * 0.18, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.12, cy - r * 0.46);
      ctx.lineTo(cx + r * 0.12, cy + r * 0.46);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.2);
      ctx.lineTo(cx - r * 0.44, cy + r * 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 1.5;
      if (iconKind === 'sound') {
        ctx.beginPath();
        ctx.arc(cx + r * 0.14, cy, r * 0.26, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + r * 0.14, cy, r * 0.44, -0.7, 0.7);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#F87171';
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.24, cy - r * 0.24);
        ctx.lineTo(cx + r * 0.52, cy + r * 0.24);
        ctx.moveTo(cx + r * 0.52, cy - r * 0.24);
        ctx.lineTo(cx + r * 0.24, cy + r * 0.24);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBossShieldBar(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const pct = core.bossMaxShield > 0 ? Math.max(0, Math.min(1, core.bossShield / core.bossMaxShield)) : 0;
    const trailPct =
      core.bossMaxShield > 0 ? Math.max(pct, Math.min(1, core.bossShieldTrail / core.bossMaxShield)) : 0;
    const isShieldBreak = core.state === 'SHIELD_BREAK';

    ctx.save();
    if (core.bossHitTimer > 0.1) {
      ctx.translate((Math.random() - 0.5) * 3.5 * core.bossHitTimer, 0);
    }

    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7 * scale);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    this.roundRectPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, 5.5 * scale);
    ctx.strokeStyle = isShieldBreak || core.bossHitTimer > 0.1 ? COLORS.neonCyan : COLORS.coralTop;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Embedded crimson Shield icon inside left padding
    const sbX = rect.x + 12 * scale;
    const sbY = rect.y + rect.h * 0.5;
    const sbR = 6.5 * scale;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sbX, sbY - sbR);
    ctx.lineTo(sbX + sbR * 0.88, sbY - sbR * 0.6);
    ctx.quadraticCurveTo(sbX + sbR * 0.82, sbY + sbR * 0.55, sbX, sbY + sbR);
    ctx.quadraticCurveTo(sbX - sbR * 0.82, sbY + sbR * 0.55, sbX - sbR * 0.88, sbY - sbR * 0.6);
    ctx.closePath();
    ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : COLORS.coralTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const barX = rect.x + 24 * scale;
    const barW = Math.max(60 * scale, rect.x + rect.w - barX - 6 * scale);
    const barH = Math.max(9, Math.round(rect.h - 7 * scale));
    const barY = sbY - barH * 0.5;

    this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
    ctx.fillStyle = '#0B111E';
    ctx.fill();

    if (trailPct > pct + 0.01) {
      this.roundRectPath(
        ctx,
        barX + 1,
        barY + 1,
        Math.max(4, (barW - 2) * trailPct),
        barH - 2,
        (barH - 2) * 0.5
      );
      ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : '#FFFFFF';
      ctx.fill();
    }

    if (pct > 0) {
      const fillW = Math.max(barH, barW * pct);
      ctx.save();
      this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
      ctx.clip();
      ctx.fillStyle = core.bossHitTimer > 0 ? COLORS.neonCyan : COLORS.coralTop;
      ctx.fillRect(barX, barY, fillW, barH);
      ctx.fillStyle = core.bossHitTimer > 0 ? '#0D9488' : COLORS.coralBot;
      ctx.fillRect(barX, barY + barH * 0.55, fillW, barH * 0.45);
      ctx.restore();
    }

    const bossStepTag = `第${core.bossWaveIndex + 1}/${core.targetBossCount}位`;
    const shieldLabel = isShieldBreak
      ? `${core.bossName}护盾 · 已击破！`
      : `${core.bossName}护盾 · ${bossStepTag} (${Math.ceil(core.bossShield)}/${core.bossMaxShield})`;
    ctx.font = `900 ${this.fs(9.2, scale, 8)}px ${FONT_STACK}`;
    const textW = ctx.measureText(shieldLabel).width;
    const availW = Math.max(40 * scale, barW - 8 * scale);
    const fitScale = textW > availW ? availW / textW : 1;

    ctx.save();
    ctx.translate(barX + barW * 0.5, sbY + 0.5);
    if (fitScale < 1) ctx.scale(fitScale, 1);
    ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.3;
    ctx.strokeText(shieldLabel, 0, 0);
    ctx.fillText(shieldLabel, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  private drawEnduranceHud(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const pct = Math.max(0, Math.min(1, core.endurance / core.maxEndurance));
    const trailPct = Math.max(pct, Math.min(1, core.enduranceTrail / core.maxEndurance));
    const lowEndurance = pct <= 0.35;

    ctx.save();
    if (core.enduranceHitFlash > 0) {
      ctx.translate((Math.random() - 0.5) * 4 * core.enduranceHitFlash, 0);
    }

    // Twin horizontal matte slate meter matching Rebel Energy bar (zero overlap/overflow)
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7 * scale);
    ctx.fillStyle = lowEndurance && Math.floor(core.totalTime * 6) % 2 === 0 ? '#3B1822' : '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    this.roundRectPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, 5.5 * scale);
    ctx.strokeStyle = core.enduranceHitFlash > 0.15 || lowEndurance ? COLORS.neonMagenta : '#0284C7';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Embedded broken heart icon cleanly inside left padding
    const hx = rect.x + 12 * scale;
    const hy = rect.y + rect.h * 0.5;
    const hs = 6.5 * scale;
    ctx.save();
    ctx.fillStyle = lowEndurance && Math.floor(core.totalTime * 6) % 2 === 0 ? '#EF4444' : '#E11D48';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy + hs * 0.9);
    ctx.bezierCurveTo(hx - hs * 1.4, hy + hs * 0.05, hx - hs * 1.1, hy - hs * 0.95, hx, hy - hs * 0.28);
    ctx.bezierCurveTo(hx + hs * 1.1, hy - hs * 0.95, hx + hs * 1.4, hy + hs * 0.05, hx, hy + hs * 0.9);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(hx - 0.5 * scale, hy - hs * 0.26);
    ctx.lineTo(hx + 1.8 * scale, hy);
    ctx.lineTo(hx - 1.2 * scale, hy + hs * 0.26);
    ctx.lineTo(hx + 0.8 * scale, hy + hs * 0.65);
    ctx.stroke();
    ctx.restore();

    const barX = rect.x + 23 * scale;
    const barW = Math.max(36 * scale, rect.x + rect.w - barX - 6 * scale);
    const barH = Math.max(9, Math.round(rect.h - 7 * scale));
    const barY = hy - barH * 0.5;

    this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
    ctx.fillStyle = '#0B111E';
    ctx.fill();

    if (trailPct > pct + 0.01) {
      this.roundRectPath(
        ctx,
        barX + 1,
        barY + 1,
        Math.max(4, (barW - 2) * trailPct),
        barH - 2,
        (barH - 2) * 0.5
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    if (pct > 0) {
      const fillW = Math.max(barH, barW * pct);
      const fillCol = pct <= 0.35 ? '#E11D48' : pct <= 0.6 ? '#D97706' : '#10B981';
      const shadeCol = pct <= 0.35 ? '#9F1239' : pct <= 0.6 ? '#92400E' : '#047857';
      ctx.save();
      this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
      ctx.clip();
      ctx.fillStyle = fillCol;
      ctx.fillRect(barX, barY, fillW, barH);
      ctx.fillStyle = shadeCol;
      ctx.fillRect(barX, barY + barH * 0.55, fillW, barH * 0.45);
      ctx.restore();
    }

    const labelStr = lowEndurance
      ? `即将破防 ${Math.ceil(core.endurance)}%`
      : `忍耐度 ${Math.ceil(core.endurance)}%`;
    ctx.font = `900 ${this.fs(8.8, scale, 7.6)}px ${FONT_STACK}`;
    const textW = ctx.measureText(labelStr).width;
    const availW = Math.max(24 * scale, barW - 6 * scale);
    const fitScale = textW > availW ? availW / textW : 1;

    ctx.save();
    ctx.translate(barX + barW * 0.5, hy + 0.5);
    if (fitScale < 1) ctx.scale(fitScale, 1);
    ctx.fillStyle = lowEndurance ? '#FDA4AF' : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.2;
    ctx.strokeText(labelStr, 0, 0);
    ctx.fillText(labelStr, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  private drawRebelEnergyBar(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    const pct = Math.max(0, Math.min(1, core.rebelEnergy / 100));

    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7 * scale);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    this.roundRectPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, 5.5 * scale);
    ctx.strokeStyle = inOverdrive ? '#FACC15' : pct >= 0.78 ? COLORS.neonCyan : '#334155';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const iconR = 5 * scale;
    const labelX = rect.x + 11 * scale;
    const midY = rect.y + rect.h * 0.5;
    this.drawVectorIcon(
      ctx,
      'bolt',
      labelX,
      midY,
      iconR,
      inOverdrive ? '#FDE047' : '#F59E0B',
      '#FFFFFF'
    );

    const barX = labelX + iconR + 5 * scale;
    const barW = Math.max(32 * scale, rect.x + rect.w - barX - 6 * scale);
    const barH = Math.max(9, Math.round(rect.h - 7 * scale));
    const barY = midY - barH * 0.5;

    this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
    ctx.fillStyle = '#0B111E';
    ctx.fill();

    if (pct > 0) {
      const fillW = Math.max(barH, barW * pct);
      ctx.save();
      this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
      ctx.clip();
      ctx.fillStyle = inOverdrive ? '#F59E0B' : '#D97706';
      ctx.fillRect(barX, barY, fillW, barH);
      ctx.fillStyle = inOverdrive ? '#B45309' : '#92400E';
      ctx.fillRect(barX, barY + barH * 0.55, fillW, barH * 0.45);
      ctx.restore();
    }

    const rawText = inOverdrive
      ? `超频 ${core.overdriveTimer.toFixed(1)}s · ×1.4`
      : core.rebelEnergy >= 78
      ? `反骨 ${Math.round(core.rebelEnergy)}% · 差1招!`
      : core.rebelEnergy >= 56
      ? `反骨 ${Math.round(core.rebelEnergy)}% · 蓄力中`
      : `反骨 ${Math.round(core.rebelEnergy)}% · 满槽暂停`;
    ctx.font = `900 ${this.fs(8.6, scale, 7.4)}px ${FONT_STACK}`;
    const textW = ctx.measureText(rawText).width;
    const availW = Math.max(20 * scale, barW - 6 * scale);
    const fitScale = textW > availW ? availW / textW : 1;

    ctx.save();
    ctx.translate(barX + barW * 0.5, midY + 0.5);
    if (fitScale < 1) ctx.scale(fitScale, 1);
    ctx.fillStyle = inOverdrive ? '#FEF08A' : pct >= 0.78 ? '#FEF9C3' : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.2;
    ctx.strokeText(rawText, 0, 0);
    ctx.fillText(rawText, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  private getBossPoseMetrics(
    core: GameCore,
    bossRect: Rect,
    deskTopY: number,
    overrideMood?: BossMood
  ) {
    const { scale } = core.layout;
    const t = core.totalTime;
    const mood = overrideMood ?? core.bossMood;
    const isHit = overrideMood ? overrideMood === 'hit' : core.bossHitTimer > 0 || mood === 'hit';
    const isShocked = overrideMood ? overrideMood === 'shocked' : mood === 'shocked' || core.state === 'SHIELD_BREAK';
    const isDizzy = overrideMood ? overrideMood === 'dizzy' : mood === 'dizzy';
    const kb = overrideMood ? 0 : core.bossKnockback;

    const bounceY = isHit
      ? -3.5 * scale + kb * 6 * scale
      : isShocked
      ? Math.sin(t * 36) * 2.5 * scale + kb * 6 * scale
      : Math.sin(t * 5.2) * 1.6 * scale;
    const leanX = (isHit ? Math.sin(t * 60) * 3.5 * scale : 0) - kb * 9 * scale;

    const cx = bossRect.x + bossRect.w * 0.5 + leanX;
    const bodyBotY = deskTopY + 2 * scale;
    // Chibi 3-head-tall ratio: oversized expressive head occupies ~42% of visible figure height
    const headR = Math.round(Math.min(bossRect.w * 0.18, bossRect.h * 0.22));
    const headY = bodyBotY - headR * 2.36 + bounceY;
    const shoulderW = headR * 2.95;
    const elbowSpan = headR * 2.35;
    const handSpan = headR * 1.82;

    return {
      scale,
      t,
      mood,
      isHit,
      isShocked,
      isDizzy,
      kb,
      cx,
      bodyBotY,
      headR,
      headY,
      shoulderW,
      elbowSpan,
      handSpan,
    };
  }

  private drawComicBoss(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    bossRect: Rect,
    deskTopY: number,
    overrideVisualId?: BossVisualId,
    overrideMood?: BossMood
  ): void {
    const visualId: BossVisualId = overrideVisualId ?? core.bossVisualId;
    const bossThemes: Record<
      BossVisualId,
      {
        chairTop: string;
        chairShadow: string;
        suitTop: string;
        suitShadow: string;
        lapel: string;
        shirt: string;
        tie: string;
        hair: string;
      }
    > = {
      supervisor_cui: {
        chairTop: '#6B442E',
        chairShadow: '#4A2D1D',
        suitTop: '#4B5565',
        suitShadow: '#313947',
        lapel: '#3B4454',
        shirt: '#F1F5F9',
        tie: '#88292F',
        hair: '#3E2B23',
      },
      director_pie: {
        chairTop: '#1E3A5F',
        chairShadow: '#172554',
        suitTop: '#581C87',
        suitShadow: '#3B0764',
        lapel: '#4C1D95',
        shirt: '#FEF3C7',
        tie: '#F59E0B',
        hair: '#1E293B',
      },
      vp_blame: {
        chairTop: '#365314',
        chairShadow: '#1A2E05',
        suitTop: '#3F4E4F',
        suitShadow: '#2C3639',
        lapel: '#2F3E46',
        shirt: '#E0F2FE',
        tie: '#7C3AED',
        hair: '#64748B',
      },
      ceo_friday: {
        chairTop: '#7F1D1D',
        chairShadow: '#450A0A',
        suitTop: '#1E293B',
        suitShadow: '#0F172A',
        lapel: '#0F172A',
        shirt: '#F8FAFC',
        tie: '#DC2626',
        hair: '#CBD5E1',
      },
      hr_layoff: {
        chairTop: '#0F3D4C',
        chairShadow: '#082530',
        suitTop: '#27272A',
        suitShadow: '#18181B',
        lapel: '#1F2937',
        shirt: '#E2E8F0',
        tie: '#94A3B8',
        hair: '#0F172A',
      },
    };
    const bt = bossThemes[visualId] ?? bossThemes.supervisor_cui;

    const m = this.getBossPoseMetrics(core, bossRect, deskTopY, overrideMood);
    const {
      scale,
      t,
      mood,
      isHit,
      isShocked,
      isDizzy,
      kb,
      cx,
      bodyBotY,
      headR,
      headY,
      shoulderW,
      elbowSpan,
      handSpan,
    } = m;
    const outerInk = OUTER_STROKE_W;
    const innerInk = Math.max(1.2, 1.5 * scale);

    ctx.save();
    if (kb > 0.02) {
      ctx.translate(cx, bodyBotY);
      ctx.rotate(-kb * 0.2);
      ctx.translate(-cx, -bodyBotY);
    }

    // Executive chair back behind Boss
    const chairW = headR * 2.45;
    const chairTopY = headY - headR * 0.62;
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.fillStyle = bt.chairTop;
    ctx.fill();
    ctx.save();
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.clip();
    ctx.fillStyle = bt.chairShadow;
    ctx.fillRect(cx + chairW * 0.14, chairTopY, chairW * 0.4, bodyBotY - chairTopY);
    ctx.restore();
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = outerInk;
    ctx.stroke();

    // Comic exclamation sparks (! and !!) around Boss head
    if (mood === 'angry' || isShocked) {
      ctx.font = `900 ${this.fs(18, scale, 14)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(cx - headR * 1.4, headY - headR * 0.65);
      ctx.rotate(-0.22);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#FACC15';
      ctx.fillText('!', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(cx + headR * 1.38, headY - headR * 0.72);
      ctx.rotate(0.18);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('!!', 0, 0);
      ctx.fillStyle = '#E11D48';
      ctx.fillText('!!', 0, 0);
      ctx.restore();
    }

    // Unified Suit Torso & Arms: Flat matte slate + single right-side shadow block (zero gradients)
    const rElbowY = headY + headR * 1.18;
    const wristY = bodyBotY - 1 * scale;

    const traceSuit = () => {
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.52, headY + headR * 0.72);
      ctx.lineTo(cx - shoulderW * 0.54, headY + headR * 0.9);
      ctx.quadraticCurveTo(cx - elbowSpan * 0.88, headY + headR * 1.3, cx - handSpan * 0.78, wristY - 2 * scale);
      ctx.lineTo(cx - handSpan * 0.38, wristY - 4 * scale);
      ctx.lineTo(cx - shoulderW * 0.36, headY + headR * 1.42);
      ctx.lineTo(cx - shoulderW * 0.38, bodyBotY);
      ctx.lineTo(cx + shoulderW * 0.38, bodyBotY);
      ctx.lineTo(cx + shoulderW * 0.36, headY + headR * 1.42);
      ctx.lineTo(cx + elbowSpan * 0.72, rElbowY + headR * 0.16);
      ctx.lineTo(cx + handSpan - 8 * scale, wristY - 3 * scale);
      ctx.lineTo(cx + handSpan + 8 * scale, wristY - 5 * scale);
      ctx.lineTo(cx + elbowSpan, rElbowY);
      ctx.quadraticCurveTo(cx + elbowSpan + 4 * scale, headY + headR * 0.96, cx + shoulderW * 0.56, headY + headR * 0.88);
      ctx.lineTo(cx + headR * 0.54, headY + headR * 0.72);
      ctx.closePath();
    };

    traceSuit();
    ctx.fillStyle = bt.suitTop;
    ctx.fill();

    // Single flat shadow block on right sleeve & lower torso (plus subtle pinstripe for CEO)
    ctx.save();
    traceSuit();
    ctx.clip();
    if (visualId === 'ceo_friday') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      for (let sx = -shoulderW * 0.5; sx <= shoulderW * 0.5; sx += 5 * scale) {
        ctx.beginPath();
        ctx.moveTo(cx + sx, headY + headR * 0.72);
        ctx.lineTo(cx + sx, bodyBotY);
        ctx.stroke();
      }
    }
    ctx.fillStyle = bt.suitShadow;
    ctx.fillRect(cx + shoulderW * 0.18, headY + headR * 0.72, shoulderW, bodyBotY - headY);
    ctx.fillRect(cx - shoulderW, bodyBotY - headR * 0.42, shoulderW * 2, headR * 0.5);
    ctx.restore();

    traceSuit();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = outerInk;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner armpit crease lines (thin inner line)
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = innerInk;
    for (const dir of [-1, 1]) {
      const ax = cx + dir * shoulderW * 0.36;
      const ay = headY + headR * 1.42;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax - dir * 3 * scale, ay - headR * 0.2, ax + dir * 2 * scale, ay - headR * 0.34);
      ctx.stroke();
    }

    // Shirt V-front, collar & themed tie/bow-tie
    ctx.fillStyle = bt.shirt;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = innerInk;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.48, headY + headR * 0.74);
    ctx.lineTo(cx + headR * 0.48, headY + headR * 0.74);
    ctx.lineTo(cx + headR * 0.24, bodyBotY);
    ctx.lineTo(cx - headR * 0.24, bodyBotY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck shadow block
    ctx.fillStyle = '#D18B6E';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.34, headY + headR * 0.62);
    ctx.lineTo(cx + headR * 0.34, headY + headR * 0.62);
    ctx.lineTo(cx + headR * 0.38, headY + headR * 0.92);
    ctx.lineTo(cx, headY + headR * 1.0);
    ctx.lineTo(cx - headR * 0.38, headY + headR * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shirt collar flaps
    ctx.fillStyle = '#FFFFFF';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * headR * 0.4, headY + headR * 0.72);
      ctx.lineTo(cx + dir * headR * 0.1, headY + headR * 0.94);
      ctx.lineTo(cx + dir * headR * 0.3, headY + headR * 1.18);
      ctx.lineTo(cx + dir * headR * 0.46, headY + headR * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (visualId === 'vp_blame') {
      // Purple Bow-Tie for VP Blame
      ctx.fillStyle = bt.tie;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, headY + headR * 1.02);
        ctx.lineTo(cx + dir * headR * 0.28, headY + headR * 0.88);
        ctx.lineTo(cx + dir * headR * 0.28, headY + headR * 1.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, headY + headR * 1.02, headR * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = bt.tie;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.11, headY + headR * 1.08);
      ctx.lineTo(cx + headR * 0.11, headY + headR * 1.08);
      ctx.lineTo(cx + headR * 0.17, bodyBotY);
      ctx.lineTo(cx - headR * 0.17, bodyBotY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.14, headY + headR * 0.92);
      ctx.lineTo(cx + headR * 0.14, headY + headR * 0.92);
      ctx.lineTo(cx + headR * 0.1, headY + headR * 1.1);
      ctx.lineTo(cx - headR * 0.1, headY + headR * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Suit jacket lapels (plus gold pocket square for CEO / Director Pie)
    ctx.fillStyle = bt.lapel;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * headR * 0.48, headY + headR * 0.74);
      ctx.lineTo(cx + dir * headR * 0.68, headY + headR * 1.0);
      ctx.lineTo(cx + dir * headR * 0.56, headY + headR * 1.1);
      ctx.lineTo(cx + dir * headR * 0.65, headY + headR * 1.2);
      ctx.lineTo(cx + dir * headR * 0.24, bodyBotY);
      ctx.lineTo(cx + dir * headR * 0.44, headY + headR * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (visualId === 'ceo_friday' || visualId === 'director_pie') {
      ctx.fillStyle = visualId === 'ceo_friday' ? '#FDE047' : '#F472B6';
      ctx.beginPath();
      ctx.moveTo(cx + shoulderW * 0.23, headY + headR * 1.32);
      ctx.lineTo(cx + shoulderW * 0.31, headY + headR * 1.15);
      ctx.lineTo(cx + shoulderW * 0.38, headY + headR * 1.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ears (3px #141923 outer contour)
    for (const dir of [-1, 1]) {
      const ex = cx + dir * (headR * 0.92);
      const ey = headY + headR * 0.06;
      ctx.fillStyle = dir > 0 ? '#D98E70' : '#F2B496';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      ctx.beginPath();
      ctx.ellipse(ex, ey, headR * 0.19, headR * 0.28, dir * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head: Flat matte skin + single flat jaw/right shadow block (ZERO radial gradients!)
    const isExplodingRage = core.state === 'BOSS_BLOWOUT' && core.blowoutTimer >= 2.85;
    const traceHead = () => {
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.88, headY - headR * 0.26);
      ctx.quadraticCurveTo(cx - headR * 0.9, headY - headR * 1.04, cx, headY - headR * 1.02);
      ctx.quadraticCurveTo(cx + headR * 0.9, headY - headR * 1.04, cx + headR * 0.88, headY - headR * 0.26);
      ctx.quadraticCurveTo(cx + headR * 0.96, headY + headR * 0.25, cx + headR * 0.7, headY + headR * 0.7);
      ctx.quadraticCurveTo(cx + headR * 0.34, headY + headR * 1.0, cx, headY + headR * 1.0);
      ctx.quadraticCurveTo(cx - headR * 0.34, headY + headR * 1.0, cx - headR * 0.7, headY + headR * 0.7);
      ctx.quadraticCurveTo(cx - headR * 0.96, headY + headR * 0.25, cx - headR * 0.88, headY - headR * 0.26);
      ctx.closePath();
    };

    traceHead();
    ctx.fillStyle = isExplodingRage ? '#EF4444' : isHit ? '#FDBA74' : '#F4BA9B';
    ctx.fill();

    // Single flat shadow crescent on right/chin of Boss face
    ctx.save();
    traceHead();
    ctx.clip();
    ctx.fillStyle = isExplodingRage ? '#B91C1C' : '#DC9274';
    ctx.beginPath();
    ctx.ellipse(cx + headR * 0.48, headY + headR * 0.36, headR * 0.75, headR * 0.92, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceHead();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = outerInk;
    ctx.stroke();

    // Distinct Boss Hairstyle by Archetype
    if (visualId === 'vp_blame') {
      // Shiny balding executive crown highlight + grey side hair tufts
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx - headR * 0.25, headY - headR * 0.72, headR * 0.24, headR * 0.1, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = bt.hair;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * headR * 0.76, headY - headR * 0.55);
        ctx.quadraticCurveTo(cx + dir * headR * 1.08, headY - headR * 0.42, cx + dir * headR * 0.96, headY - headR * 0.08);
        ctx.lineTo(cx + dir * headR * 0.82, headY - headR * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (visualId === 'director_pie') {
      // Slicked-back glossy pomade hair with front wave
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.88, headY - headR * 0.2);
      ctx.quadraticCurveTo(cx - headR * 0.95, headY - headR * 1.12, cx - headR * 0.2, headY - headR * 1.22);
      ctx.quadraticCurveTo(cx + headR * 0.55, headY - headR * 1.28, cx + headR * 0.9, headY - headR * 0.88);
      ctx.quadraticCurveTo(cx + headR * 0.95, headY - headR * 0.45, cx + headR * 0.84, headY - headR * 0.22);
      ctx.quadraticCurveTo(cx + headR * 0.4, headY - headR * 0.76, cx - headR * 0.18, headY - headR * 0.62);
      ctx.quadraticCurveTo(cx - headR * 0.55, headY - headR * 0.54, cx - headR * 0.78, headY - headR * 0.24);
      ctx.closePath();
      ctx.fillStyle = bt.hair;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      ctx.stroke();

      // Glossy hair highlight arc
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.45, headY - headR * 0.98);
      ctx.quadraticCurveTo(cx, headY - headR * 1.08, cx + headR * 0.45, headY - headR * 0.95);
      ctx.stroke();
    } else if (visualId === 'ceo_friday') {
      // Sharp swept silver-white CEO pompadour
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.88, headY - headR * 0.2);
      ctx.lineTo(cx - headR * 1.0, headY - headR * 0.72);
      ctx.lineTo(cx - headR * 0.62, headY - headR * 1.22);
      ctx.lineTo(cx - headR * 0.1, headY - headR * 1.15);
      ctx.lineTo(cx + headR * 0.22, headY - headR * 1.28);
      ctx.lineTo(cx + headR * 0.78, headY - headR * 1.08);
      ctx.lineTo(cx + headR * 0.94, headY - headR * 0.22);
      ctx.lineTo(cx + headR * 0.78, headY - headR * 0.26);
      ctx.quadraticCurveTo(cx + headR * 0.45, headY - headR * 0.72, cx, headY - headR * 0.68);
      ctx.quadraticCurveTo(cx - headR * 0.52, headY - headR * 0.72, cx - headR * 0.78, headY - headR * 0.24);
      ctx.closePath();
      ctx.fillStyle = bt.hair;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      ctx.stroke();
    } else if (visualId === 'hr_layoff') {
      // Sleek parted cold-executive cut
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.9, headY - headR * 0.12);
      ctx.quadraticCurveTo(cx - headR * 0.95, headY - headR * 1.06, cx - headR * 0.08, headY - headR * 1.14);
      ctx.quadraticCurveTo(cx + headR * 0.88, headY - headR * 1.1, cx + headR * 0.92, headY - headR * 0.14);
      ctx.lineTo(cx + headR * 0.78, headY - headR * 0.24);
      ctx.quadraticCurveTo(cx + headR * 0.42, headY - headR * 0.78, cx - headR * 0.22, headY - headR * 0.62);
      ctx.lineTo(cx - headR * 0.34, headY - headR * 0.8);
      ctx.quadraticCurveTo(cx - headR * 0.68, headY - headR * 0.62, cx - headR * 0.78, headY - headR * 0.18);
      ctx.closePath();
      ctx.fillStyle = bt.hair;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      ctx.stroke();
    } else {
      // Messy brown-black Cui hair
      const traceHair = () => {
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.88, headY - headR * 0.18);
        ctx.quadraticCurveTo(cx - headR * 0.95, headY - headR * 0.95, cx - headR * 0.42, headY - headR * 1.12);
        ctx.quadraticCurveTo(cx, headY - headR * 1.2, cx + headR * 0.46, headY - headR * 1.12);
        ctx.quadraticCurveTo(cx + headR * 0.95, headY - headR * 0.95, cx + headR * 0.88, headY - headR * 0.18);
        ctx.lineTo(cx + headR * 0.78, headY - headR * 0.22);
        ctx.quadraticCurveTo(cx + headR * 0.68, headY - headR * 0.65, cx + headR * 0.25, headY - headR * 0.68);
        ctx.lineTo(cx + headR * 0.05, headY - headR * 0.56);
        ctx.lineTo(cx - headR * 0.15, headY - headR * 0.68);
        ctx.quadraticCurveTo(cx - headR * 0.68, headY - headR * 0.65, cx - headR * 0.78, headY - headR * 0.22);
        ctx.closePath();
      };
      traceHair();
      ctx.fillStyle = bt.hair;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk;
      ctx.stroke();
    }

    // Forehead frown crease (inner thin line)
    ctx.strokeStyle = '#7C3A26';
    ctx.lineWidth = innerInk;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.24, headY - headR * 0.44);
    ctx.quadraticCurveTo(cx, headY - headR * 0.4, cx + headR * 0.24, headY - headR * 0.44);
    ctx.stroke();

    // Eyes & Brows
    const eyeY = headY - headR * 0.08;
    const eyeOffX = headR * 0.35;
    if (isHit) {
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = Math.max(2, 2.2 * scale);
      for (const dir of [-1, 1]) {
        const ex = cx + dir * eyeOffX;
        ctx.beginPath();
        ctx.moveTo(ex + dir * headR * 0.15, eyeY - headR * 0.13);
        ctx.lineTo(ex - dir * headR * 0.11, eyeY);
        ctx.lineTo(ex + dir * headR * 0.15, eyeY + headR * 0.13);
        ctx.stroke();
      }
    } else if (isDizzy) {
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      for (const dir of [-1, 1]) {
        const ex = cx + dir * eyeOffX;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, eyeY, headR * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.5; a += 0.35) {
          const r = (a / (Math.PI * 3.5)) * headR * 0.15;
          const px = ex + Math.cos(a + t * 8) * r;
          const py = eyeY + Math.sin(a + t * 8) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    } else if (visualId === 'ceo_friday' && !isShocked) {
      // Cool CEO dark sunglasses with white comic glare
      const sgW = headR * 0.56;
      const sgH = headR * 0.34;
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      for (const dir of [-1, 1]) {
        const sx = cx + dir * eyeOffX - sgW * 0.5;
        this.roundRectPath(ctx, sx, eyeY - sgH * 0.5, sgW, sgH, 3 * scale);
        ctx.fill();
        ctx.stroke();
        // Diagonal comic shine
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.4 * scale;
        ctx.beginPath();
        ctx.moveTo(sx + sgW * 0.2, eyeY + sgH * 0.3);
        ctx.lineTo(sx + sgW * 0.45, eyeY - sgH * 0.3);
        ctx.stroke();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = innerInk;
      }
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.1, eyeY - sgH * 0.15);
      ctx.lineTo(cx + headR * 0.1, eyeY - sgH * 0.15);
      ctx.stroke();
    } else {
      const eyeW = isShocked ? headR * 0.22 : headR * 0.19;
      const eyeH = isShocked ? headR * 0.23 : headR * 0.17;
      for (const dir of [-1, 1]) {
        const ex = cx + dir * eyeOffX;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = innerInk;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const pupilR = isShocked ? eyeW * 0.25 : eyeW * 0.36;
        ctx.fillStyle = COLORS.inkDark;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.6 * scale, pupilR, 0, Math.PI * 2);
        ctx.fill();
      }
      if (visualId === 'director_pie') {
        // Gold-rimmed round spectacles
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.7 * scale;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(cx + dir * eyeOffX, eyeY, headR * 0.26, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.09, eyeY);
        ctx.lineTo(cx + headR * 0.09, eyeY);
        ctx.stroke();
      } else if (visualId === 'vp_blame') {
        // Half-rim shrewd executive glasses
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6 * scale;
        for (const dir of [-1, 1]) {
          const gx = cx + dir * eyeOffX;
          ctx.beginPath();
          ctx.arc(gx, eyeY + 2 * scale, headR * 0.25, 0, Math.PI, false);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.1, eyeY + 2 * scale);
        ctx.lineTo(cx + headR * 0.1, eyeY + 2 * scale);
        ctx.stroke();
      } else if (visualId === 'hr_layoff') {
        // Sharp rectangular cold-silver HR frames
        const rgW = headR * 0.54;
        const rgH = headR * 0.3;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.8 * scale;
        for (const dir of [-1, 1]) {
          this.roundRectPath(ctx, cx + dir * eyeOffX - rgW * 0.5, eyeY - rgH * 0.5, rgW, rgH, 2 * scale);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.08, eyeY);
        ctx.lineTo(cx + headR * 0.08, eyeY);
        ctx.stroke();
      }
    }

    // Thick furrowed brows (inner line)
    ctx.fillStyle = visualId === 'ceo_friday' ? '#94A3B8' : visualId === 'vp_blame' ? '#475569' : '#241813';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = innerInk;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      const bx1 = cx + dir * headR * 0.62;
      const by1 = isShocked ? eyeY - headR * 0.34 : eyeY - headR * 0.26;
      const bx2 = cx + dir * headR * 0.1;
      const by2 = isShocked ? eyeY - headR * 0.42 : eyeY - headR * 0.11;
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.lineTo(bx2 - dir * headR * 0.02, by2 + headR * 0.1);
      ctx.lineTo(bx1 - dir * headR * 0.02, by1 + headR * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Nose (thin inner line)
    const noseY = headY + headR * 0.16;
    ctx.fillStyle = '#D98E70';
    ctx.strokeStyle = '#6B3423';
    ctx.lineWidth = innerInk;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.07, headY - headR * 0.02);
    ctx.lineTo(cx - headR * 0.13, noseY + headR * 0.06);
    ctx.quadraticCurveTo(cx, noseY + headR * 0.14, cx + headR * 0.13, noseY + headR * 0.06);
    ctx.lineTo(cx + headR * 0.07, headY - headR * 0.02);
    ctx.fill();
    ctx.stroke();

    // Bushy grey mustache for VP Blame
    if (visualId === 'vp_blame') {
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      ctx.beginPath();
      ctx.moveTo(cx, headY + headR * 0.32);
      ctx.quadraticCurveTo(cx - headR * 0.35, headY + headR * 0.25, cx - headR * 0.42, headY + headR * 0.48);
      ctx.quadraticCurveTo(cx - headR * 0.16, headY + headR * 0.44, cx, headY + headR * 0.39);
      ctx.quadraticCurveTo(cx + headR * 0.16, headY + headR * 0.44, cx + headR * 0.42, headY + headR * 0.48);
      ctx.quadraticCurveTo(cx + headR * 0.35, headY + headR * 0.25, cx, headY + headR * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Roaring / Shocked / Dizzy Mouth
    const mouthY = headY + headR * (visualId === 'vp_blame' ? 0.56 : 0.5);
    if (isShocked || isHit) {
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk * 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + 2 * scale, headR * 0.28, headR * 0.23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isDizzy) {
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.28, mouthY);
      ctx.quadraticCurveTo(cx, mouthY + 5 * scale, cx + headR * 0.28, mouthY);
      ctx.stroke();
    } else if (visualId === 'hr_layoff') {
      // Cold tight-lipped HR half-smirk
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = outerInk * 0.78;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.28, mouthY + 2 * scale);
      ctx.quadraticCurveTo(cx + headR * 0.05, mouthY + 4 * scale, cx + headR * 0.3, mouthY - 2 * scale);
      ctx.stroke();
    } else {
      const mw = headR * 0.42;
      const mh = headR * 0.24;
      const traceMouth = () => {
        ctx.beginPath();
        ctx.moveTo(cx - mw, mouthY - mh * 0.35);
        ctx.quadraticCurveTo(cx, mouthY - mh * 0.7, cx + mw, mouthY - mh * 0.35);
        ctx.quadraticCurveTo(cx + mw * 1.02, mouthY + mh * 0.85, cx, mouthY + mh * 0.92);
        ctx.quadraticCurveTo(cx - mw * 1.02, mouthY + mh * 0.85, cx - mw, mouthY - mh * 0.35);
        ctx.closePath();
      };
      traceMouth();
      ctx.fillStyle = '#450A0A';
      ctx.fill();

      ctx.save();
      traceMouth();
      ctx.clip();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + mh * 0.55, mw * 0.56, mh * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - mw, mouthY - mh * 0.78, mw * 2, mh * 0.5);
      ctx.fillRect(cx - mw * 0.85, mouthY + mh * 0.55, mw * 1.7, mh * 0.45);
      if (visualId === 'director_pie') {
        // Golden tooth glint!
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(cx + mw * 0.18, mouthY - mh * 0.68, mw * 0.22, mh * 0.42);
      }
      ctx.restore();

      traceMouth();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      ctx.stroke();
    }

    // Sweat drops & low-shield panic stress vein
    const shieldPct = core.bossMaxShield > 0 ? core.bossShield / core.bossMaxShield : 1;
    const isLowShield = !overrideMood && shieldPct > 0 && shieldPct <= 0.35 && core.state !== 'LOBBY';
    const isFlustered = !overrideMood && (core.bossFlusteredTimer > 0 || core.bossStutterTimer > 0);
    const sweatCount = kb > 0.15 || isShocked || isLowShield || isFlustered ? 4 : 1;
    for (let s = 0; s < sweatCount; s++) {
      const dir = s % 2 === 0 ? -1 : 1;
      const swX = cx + dir * headR * (1.04 + s * 0.14);
      const swY = headY - headR * (0.25 - s * 0.12) + ((t * (16 + s * 8)) % 7) * scale * 0.4;
      ctx.fillStyle = isFlustered ? '#38BDF8' : '#BAE6FD';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      ctx.beginPath();
      ctx.moveTo(swX, swY - 5 * scale);
      ctx.quadraticCurveTo(swX + 4.5 * scale, swY + 2 * scale, swX, swY + 5 * scale);
      ctx.quadraticCurveTo(swX - 4.5 * scale, swY + 2 * scale, swX, swY - 5 * scale);
      ctx.fill();
      ctx.stroke();
    }
    if ((isLowShield || core.bossGrudge > 0) && !isDizzy && !isHit) {
      const veinPulse = 1 + Math.sin(t * 16) * 0.12;
      this.drawVectorIcon(
        ctx,
        'anger_vein',
        cx + headR * 0.64,
        headY - headR * 0.62,
        5.2 * scale * veinPulse,
        core.bossGrudge > 0 ? '#F43F5E' : '#EF4444',
        '#FFFFFF'
      );
    }

    // Thin neon target reticle ONLY (never obscures Boss face with solid bars)
    if (!overrideMood && (core.bossHitTimer > 0 || core.cyberGlitchTimer > 0.05 || core.state === 'SHIELD_BREAK')) {
      const cyberStrength = Math.min(
        1,
        Math.max(
          core.bossHitTimer * 2.2,
          core.cyberGlitchTimer * 1.4,
          core.state === 'SHIELD_BREAK' ? 0.85 : 0
        )
      );
      ctx.save();
      const retR = headR * (1.28 + Math.sin(t * 42) * 0.07);
      ctx.globalAlpha = 0.82 * cyberStrength;
      ctx.strokeStyle = Math.floor(t * 24) % 2 === 0 ? COLORS.neonCyan : COLORS.neonMagenta;
      ctx.lineWidth = 1.6 * scale;
      for (let q = 0; q < 4; q++) {
        const a0 = q * (Math.PI * 0.5) + t * 6.5;
        ctx.beginPath();
        ctx.arc(cx, headY, retR, a0 + 0.18, a0 + 0.68);
        ctx.stroke();
      }
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * (retR - 4 * scale), headY);
        ctx.lineTo(cx + dir * (retR + 6 * scale), headY);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!overrideMood && core.state === 'BOSS_BLOWOUT' && core.blowoutTimer >= 2.85) {
      const puffT = (core.blowoutTimer - 2.85) * 2.2;
      for (const dir of [-1, 1]) {
        const px = cx + dir * (headR * 1.25 + ((puffT * 18) % 16) * scale);
        const py = headY - headR * 0.15 - ((puffT * 12) % 12) * scale;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = outerInk;
        ctx.beginPath();
        ctx.arc(px, py, 7 * scale, 0, Math.PI * 2);
        ctx.arc(px + dir * 6 * scale, py - 4 * scale, 5.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const veinScale = 1 + Math.sin(t * 24) * 0.14;
      this.drawVectorIcon(ctx, 'anger_vein', cx + headR * 0.72, headY - headR * 0.78, 7 * scale * veinScale, '#EF4444', '#FFFFFF');
      this.drawVectorIcon(ctx, 'anger_vein', cx - headR * 0.78, headY - headR * 0.72, 6.2 * scale * veinScale, '#EF4444', '#FFFFFF');
    }

    ctx.restore();
  }

  private drawBossDeskHands(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    bossRect: Rect,
    deskTopY: number
  ): void {
    const { scale, cx, handSpan } = this.getBossPoseMetrics(core, bossRect, deskTopY);
    const y = deskTopY + 2 * scale;

    ctx.save();
    ctx.lineJoin = 'round';

    // 1. Oversized Left-Hand Takeaway Coffee Cup (exaggerated prop scale + 3px #141923)
    const cupX = cx - handSpan * 0.58;
    const cupY = y - 14 * scale;
    const cupW = 18 * scale;
    const cupH = 23 * scale;

    // White paper cup + right shadow strip
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(cupX - cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.38, cupY + cupH);
    ctx.lineTo(cupX - cupW * 0.38, cupY + cupH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(cupX + cupW * 0.14, cupY);
    ctx.lineTo(cupX + cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.38, cupY + cupH);
    ctx.lineTo(cupX + cupW * 0.08, cupY + cupH);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.beginPath();
    ctx.moveTo(cupX - cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.38, cupY + cupH);
    ctx.lineTo(cupX - cupW * 0.38, cupY + cupH);
    ctx.closePath();
    ctx.stroke();

    // Kraft sleeve (matte kraft + inner line)
    ctx.fillStyle = '#B08B55';
    ctx.fillRect(cupX - cupW * 0.45, cupY + cupH * 0.32, cupW * 0.9, cupH * 0.38);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = Math.max(1.4, 1.5 * scale);
    ctx.strokeRect(cupX - cupW * 0.45, cupY + cupH * 0.32, cupW * 0.9, cupH * 0.38);

    // Oversized lid (3px #141923)
    ctx.fillStyle = '#E2E8F0';
    this.roundRectPath(ctx, cupX - cupW * 0.58, cupY - 5 * scale, cupW * 1.16, 6 * scale, 2.5);
    ctx.fill();
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Oversized fingers gripping coffee cup
    ctx.fillStyle = '#F4BA9B';
    ctx.lineWidth = Math.max(1.8, 2 * scale);
    for (let f = 0; f < 3; f++) {
      this.roundRectPath(ctx, cupX - cupW * 0.58, cupY + 5 * scale + f * 4.5 * scale, 8 * scale, 4 * scale, 1.5);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Oversized Right Hand splayed onto 2.5D oak desk
    const hx = cx + handSpan;
    ctx.fillStyle = 'rgba(20, 25, 35, 0.32)';
    ctx.beginPath();
    ctx.ellipse(hx, y + 4 * scale, 14 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4BA9B';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.beginPath();
    ctx.moveTo(hx - 9 * scale, y - 5 * scale);
    ctx.lineTo(hx + 9 * scale, y - 5 * scale);
    ctx.quadraticCurveTo(hx + 14 * scale, y + 1 * scale, hx + 10 * scale, y + 6 * scale);
    ctx.lineTo(hx - 8 * scale, y + 6 * scale);
    ctx.quadraticCurveTo(hx - 14 * scale, y + 4 * scale, hx - 11 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#8C4630';
    ctx.lineWidth = 1.2 * scale;
    for (const fx of [-4, 0.5, 5]) {
      ctx.beginPath();
      ctx.moveTo(hx + fx * scale, y + 0.5 * scale);
      ctx.lineTo(hx + (fx + 0.5) * scale, y + 5.2 * scale);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawShieldBubble(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const pct = core.bossMaxShield > 0 ? Math.max(0, Math.min(1, core.bossShield / core.bossMaxShield)) : 0;
    const trailPct =
      core.bossMaxShield > 0 ? Math.max(pct, Math.min(1, core.bossShieldTrail / core.bossMaxShield)) : 0;
    const isShieldBreak = core.state === 'SHIELD_BREAK';
    const isStuttering =
      !isShieldBreak &&
      core.state !== 'LOBBY' &&
      (core.bossStutterTimer > 0 || core.bossFlusteredTimer > 0);
    const isCyberActive = isShieldBreak || core.bossHitTimer > 0 || core.cyberGlitchTimer > 0.05 || pct <= 0.5;

    ctx.save();
    if (isStuttering && (core.bossStutterTimer > 1.1 || core.bossFlusteredTimer > 0.4)) {
      const trembleAmp = core.bossStutterTimer > 1.6 ? 1.8 : 1.0;
      ctx.translate(
        Math.sin(core.totalTime * 52) * trembleAmp * scale,
        Math.cos(core.totalTime * 41) * trembleAmp * 0.55 * scale
      );
    }
    const r = 12 * scale;
    const { x, y, w, h } = rect;

    const traceBubble = () => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + h * 0.52);
      ctx.lineTo(x - 10 * scale, y + h * 0.42);
      ctx.lineTo(x, y + h * 0.32);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Warm kraft sticky-note memo speech bubble pointing toward Boss
    traceBubble();
    ctx.fillStyle = isShieldBreak ? '#141D30' : COLORS.kraftTileTop;
    ctx.fill();

    // Single flat shadow edge + subtle kraft paper grain clipped inside bubble
    ctx.save();
    traceBubble();
    ctx.clip();
    if (!isShieldBreak) {
      ctx.fillStyle = COLORS.kraftTileBot;
      ctx.fillRect(x, y + h - 8 * scale, w, 8 * scale);
      ctx.fillRect(x + w - 7 * scale, y, 7 * scale, h);
      this.drawKraftGrain(ctx, x, y, w, h, core.bossWaveIndex + 11, scale);
    } else {
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + h * 0.15);
      ctx.lineTo(x + w * 0.42, y + h * 0.45);
      ctx.lineTo(x + w * 0.68, y + h * 0.32);
      ctx.lineTo(x + w * 0.92, y + h * 0.72);
      ctx.stroke();

      ctx.strokeStyle = COLORS.neonMagenta;
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.25, y + h * 0.82);
      ctx.lineTo(x + w * 0.48, y + h * 0.48);
      ctx.lineTo(x + w * 0.76, y + h * 0.14);
      ctx.stroke();
    }
    ctx.restore();

    const previewFilled = this.getPreviewFilledSlots(core);
    const isRevealed = core.bossWeaknessRevealed;
    const willHitWeakness =
      isRevealed &&
      !isShieldBreak &&
      previewFilled.length > 0 &&
      checkShieldWeakness(core.bossWeaknessKind, core.activeComboMatch, previewFilled);

    traceBubble();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Thin neon emphasis line ONLY on border when weakness locked / hit / stutter / break
    if (isShieldBreak || willHitWeakness || isStuttering || core.bossHitTimer > 0.15 || core.cyberGlitchTimer > 0.05) {
      ctx.save();
      traceBubble();
      ctx.clip();
      traceBubble();
      ctx.strokeStyle = isShieldBreak
        ? Math.floor(core.totalTime * 22) % 2 === 0
          ? COLORS.neonCyan
          : COLORS.neonMagenta
        : willHitWeakness
        ? '#10B981'
        : isStuttering
        ? '#F43F5E'
        : core.bossHitTimer > 0.15
        ? COLORS.neonCyan
        : COLORS.neonMagenta;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Row 1: Left Boss Name + Right Shield Weakness Tag (riddle badge if unrevealed in Hard mode)
    ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : '#881337';
    ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const row1Y = y + 12.5 * scale;
    ctx.fillText(core.bossName, x + 10 * scale, row1Y);

    const isPressing = core.endurance / core.maxEndurance < 0.4 && core.state !== 'LOBBY';
    const isFlustered = core.bossFlusteredTimer > 0;
    const isGrudge = core.bossGrudge > 0;

    const weakTag = isGrudge
      ? '[话柄+1·提速15%]'
      : isFlustered
      ? `[怯场 ${core.bossFlusteredTimer.toFixed(1)}s]`
      : isPressing
      ? '[乘胜追击]'
      : isRevealed
      ? `[${core.bossWeaknessTag}]`
      : '[暗语试探]';
    const weakBg = isGrudge
      ? '#DC2626'
      : isFlustered
      ? '#0284C7'
      : isPressing
      ? '#D97706'
      : !isRevealed
      ? '#4C1D95'
      : core.bossWeaknessKind === 'retort'
      ? '#6D28D9'
      : core.bossWeaknessKind === 'blame'
      ? '#0369A1'
      : core.bossWeaknessKind === 'madness'
      ? '#BE185D'
      : '#15803D';
    ctx.font = `900 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
    const tagW = Math.min(w * 0.46, ctx.measureText(weakTag).width + 12 * scale);
    const tagH = 14.5 * scale;
    const tagX = x + w - 9 * scale - tagW;
    const tagY = row1Y - tagH * 0.5;
    this.roundRectPath(ctx, tagX, tagY, tagW, tagH, 4 * scale);
    ctx.fillStyle = weakBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(weakTag, tagX + tagW * 0.5, row1Y + 0.5);

    // Row 2: Boss quote (bold crimson-tinted emphasis when Boss is stuttering!)
    const condStripH = 16 * scale;
    const quoteTopY = y + 23 * scale;
    const quoteAvailH = Math.max(20 * scale, h - 23 * scale - condStripH - 8 * scale);
    ctx.fillStyle = isShieldBreak ? '#F8FAFC' : isStuttering ? '#9F1239' : COLORS.inkDark;
    ctx.font = `${isStuttering ? 900 : 800} ${this.fs(isStuttering ? 11.2 : 10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxQuoteLines = quoteAvailH >= 24 * scale ? 2 : 1;
    const qLines = this.wrapText(ctx, core.bossQuote, w - 20 * scale, maxQuoteLines);
    const lineStep = 12.5 * scale;
    const startQuoteY = quoteTopY + quoteAvailH * 0.5 - ((qLines.length - 1) * lineStep) * 0.5;
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, x + w * 0.5, startQuoteY + idx * lineStep);
    });

    // Row 3 (bottom of bubble): Actionable weakness condition strip or Hard-mode deduction riddle
    const condY = y + h - 13 * scale;
    const missedLabels =
      !isRevealed && core.probedMissWeaknesses.length > 0
        ? core.probedMissWeaknesses.map((wk) => getWeaknessApproachShort(wk).split('(')[0]).join('/')
        : '';
    const condText = isShieldBreak
      ? '✓ 护盾已击破！准备迎接下一波话术'
      : isGrudge
      ? '对方抓住了你错句的话柄！下落加速15% · 漂亮成句反击即可洗掉'
      : isFlustered
      ? '连续弱点暴击！Boss怯场中 · 减速40%且停发话术'
      : isPressing
      ? '忍耐度低！Boss乘胜追击(落地伤害+20%) · 拼成句反击破局'
      : willHitWeakness
      ? `✓ 已锁定[${core.bossWeaknessTag}] ×1.55`
      : isRevealed
      ? `破盾条件：${getShieldWeaknessCondition(core.bossWeaknessKind)}`
      : missedLabels
      ? `已排除[${missedLabels}] · 看口癖换招试探`
      : getWeaknessRiddle(core.bossWeaknessKind);
    ctx.font = `800 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
    const condAvailW = Math.max(40 * scale, w - 18 * scale);
    const condW = ctx.measureText(condText).width;
    const condFit = condW > condAvailW ? condAvailW / condW : 1;
    ctx.save();
    ctx.translate(x + w * 0.5, condY);
    if (condFit < 1) ctx.scale(condFit, 1);
    ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : willHitWeakness ? '#047857' : weakBg;
    ctx.textAlign = 'center';
    ctx.fillText(condText, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  // =========================================================================
  // MIDDLE ZONE (53%): Slate-Blue Arena + Falling Kraft Long Sentence Banners
  // =========================================================================
  private drawArenaZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    const speedInfo = core.getSpeedTelemetry();

    // Flat matte deep slate arena backdrop (zero gradient lighting)
    ctx.fillStyle = inOverdrive ? '#0D1322' : COLORS.arenaTop;
    ctx.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);
    ctx.clip();

    // Speed-synced subtle blueprint conveyor stripes (drift faster as drop speed accelerates)
    const stripeStep = 56 * scale;
    const stripeDrift = (core.trackScrollOffset * 0.35) % stripeStep;
    const stripeAlpha = inOverdrive
      ? 0.06
      : 0.03 + speedInfo.heatRatio * 0.032 + speedInfo.dangerRatio * 0.03;
    ctx.strokeStyle = inOverdrive
      ? `rgba(0, 245, 212, ${stripeAlpha.toFixed(3)})`
      : speedInfo.dangerRatio > 0.25
      ? `rgba(244, 63, 94, ${stripeAlpha.toFixed(3)})`
      : speedInfo.heatRatio > 0.35
      ? `rgba(251, 191, 36, ${stripeAlpha.toFixed(3)})`
      : `rgba(255, 255, 255, ${stripeAlpha.toFixed(3)})`;
    ctx.lineWidth = 1;
    for (let i = -3; i < 9; i++) {
      const y = arenaRect.y + i * stripeStep + stripeDrift;
      ctx.beginPath();
      ctx.moveTo(arenaRect.x, y);
      ctx.lineTo(arenaRect.x + arenaRect.w, y - 36 * scale);
      ctx.stroke();
    }

    const dangerY = arenaRect.y + arenaRect.h - 3 * scale;

    // Full-mode bottom-proximity crimson breathing alert (including Easy mode's 1.3x ramp!)
    if (speedInfo.dangerRatio > 0.02) {
      const breathFreq = 7.5 + speedInfo.dangerRatio * 8.5;
      const breath = 0.5 + 0.5 * Math.sin(core.totalTime * breathFreq);
      const intensity = speedInfo.dangerRatio * (0.45 + 0.55 * breath);
      const bandMaxH = (26 + 38 * speedInfo.dangerRatio) * scale;

      ctx.save();
      // 3 crisp stepped translucent crimson bands rising from bottom hazard line
      ctx.fillStyle = `rgba(244, 63, 94, ${(intensity * 0.14).toFixed(3)})`;
      ctx.fillRect(arenaRect.x, dangerY - bandMaxH, arenaRect.w, bandMaxH);
      ctx.fillStyle = `rgba(244, 63, 94, ${(intensity * 0.18).toFixed(3)})`;
      ctx.fillRect(arenaRect.x, dangerY - bandMaxH * 0.58, arenaRect.w, bandMaxH * 0.58);
      ctx.fillStyle = `rgba(225, 29, 72, ${(intensity * 0.24).toFixed(3)})`;
      ctx.fillRect(arenaRect.x, dangerY - bandMaxH * 0.28, arenaRect.w, bandMaxH * 0.28);

      // Breathing crimson border around arena frame
      ctx.strokeStyle = `rgba(244, 63, 94, ${(0.28 + intensity * 0.62).toFixed(3)})`;
      ctx.lineWidth = (2 + speedInfo.dangerRatio * 2.2) * scale;
      ctx.strokeRect(arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4);
      ctx.restore();
    } else if (inOverdrive) {
      // Crisp thin neon Overdrive frame border + matte badge
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 2;
      ctx.strokeRect(arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4);

      const pillW = Math.min(arenaRect.w - 28 * scale, 260 * scale);
      const pillH = 24 * scale;
      const px = arenaRect.x + (arenaRect.w - pillW) * 0.5;
      const py = arenaRect.y + 8 * scale;
      this.roundRectPath(ctx, px, py, pillW, pillH, 6 * scale);
      ctx.fillStyle = '#141D30';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      this.drawIconTextRow(
        ctx,
        'bolt',
        `摸鱼爆发态 · 长句暂停 ${core.overdriveTimer.toFixed(1)}s · 狂切提金词！`,
        px + pillW * 0.5,
        py + pillH * 0.5 + 0.5,
        5.5 * scale,
        4 * scale,
        '#FEF08A',
        '#FACC15',
        COLORS.inkDark
      );
    } else if (speedInfo.isSprint) {
      // Final-15s urgent crimson/magenta pulsing arena rim (now across ALL difficulties!)
      const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 10);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 42, 133, ${(0.32 + pulse * 0.42).toFixed(2)})`;
      ctx.lineWidth = 2.4 * scale;
      ctx.strokeRect(arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4);
      ctx.restore();
    }

    // Crisp dashed bottom warning line (thickens & accelerates dash scroll when near bottom)
    ctx.save();
    ctx.strokeStyle = inOverdrive
      ? COLORS.neonCyan
      : speedInfo.dangerRatio > 0.25
      ? '#FB7185'
      : COLORS.neonMagenta;
    ctx.lineWidth = 2 + speedInfo.dangerRatio * 1.8 * scale;
    ctx.setLineDash([8 * scale, 6 * scale]);
    if (speedInfo.dangerRatio > 0.1) {
      ctx.lineDashOffset = -(core.totalTime * (36 + speedInfo.dangerRatio * 60) * scale);
    }
    ctx.beginPath();
    ctx.moveTo(arenaRect.x + 6 * scale, dangerY);
    ctx.lineTo(arenaRect.x + arenaRect.w - 6 * scale, dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Boss dispatch track & downward capture funnel bridging top stage -> banner -> slot tray
    this.drawArenaDispatchTrack(ctx, core, inOverdrive, dangerY);

    // Draw falling long sentence banners with clear threat hierarchy
    let primaryThreatId = -1;
    let lowestBottom = -Infinity;
    for (const b of core.banners) {
      if (b.y + b.h > lowestBottom) {
        lowestBottom = b.y + b.h;
        primaryThreatId = b.id;
      }
    }
    for (const banner of core.banners) {
      const isPrimaryThreat = core.banners.length <= 1 || banner.id === primaryThreatId;
      this.drawSentenceBanner(ctx, core, banner, isPrimaryThreat);
    }

    // Sliced debris scraps & crisp blade cut flashes
    this.drawSplitScraps(ctx, core);
    this.drawSlashFlashes(ctx, core);

    // Crisp tapered razor slash ribbon
    this.drawSlashTrail(ctx, core);

    // Compact bottom-proximity alert badge right above hazard line when banner is about to crush
    if (speedInfo.dangerRatio >= 0.42) {
      const alertPulse = 0.5 + 0.5 * Math.sin(core.totalTime * 16);
      const alertText = speedInfo.dangerRatio >= 0.78 ? '即将压底！快切词反击' : '快压底了！顶住！';
      ctx.save();
      ctx.font = `900 ${this.fs(9.5, scale, 8.2)}px ${FONT_STACK}`;
      const aw = ctx.measureText(alertText).width + 28 * scale;
      const ah = 19 * scale;
      const ax = arenaRect.x + (arenaRect.w - aw) * 0.5;
      const ay = dangerY - ah - 4 * scale;
      this.roundRectPath(ctx, ax, ay, aw, ah, 5 * scale);
      ctx.fillStyle = alertPulse > 0.45 ? 'rgba(159, 18, 57, 0.94)' : 'rgba(20, 29, 48, 0.92)';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      this.drawIconTextRow(
        ctx,
        'warning',
        alertText,
        ax + aw * 0.5,
        ay + ah * 0.5 + 0.5,
        4.6 * scale,
        4 * scale,
        '#FFF1F2',
        '#FDE047',
        COLORS.inkDark
      );
      ctx.restore();
    }

    // Visible Live Speed Multiplier Gauge in Arena top-left (Tetris-style visible tempo curve!)
    if (core.state === 'PLAYING' && !inOverdrive && core.tutorialStep === 0) {
      const multStr = speedInfo.multiplier.toFixed(1);
      const speedLabel = speedInfo.isSlowed
        ? `怯场 ×${multStr}`
        : speedInfo.isBoosted
        ? `话柄 ×${multStr}`
        : speedInfo.isSprint
        ? `冲刺 ×${multStr}`
        : `速度 ×${multStr}`;
      const speedIcon: VectorIconKind = speedInfo.isSlowed
        ? 'sparkle'
        : speedInfo.isSprint || speedInfo.isBoosted
        ? 'siren'
        : speedInfo.heatRatio >= 0.65
        ? 'flame'
        : 'bolt';
      const pulsePhase = 0.5 + 0.5 * Math.sin(core.totalTime * 10);
      const bgFill = speedInfo.isSlowed
        ? '#0C4A6E'
        : speedInfo.isSprint
        ? pulsePhase > 0.5
          ? '#7F1D1D'
          : '#3F1124'
        : speedInfo.isBoosted
        ? '#7C2D12'
        : '#141D30';
      const borderCol = speedInfo.isSlowed
        ? '#38BDF8'
        : speedInfo.isSprint || speedInfo.isBoosted || speedInfo.heatRatio >= 0.72
        ? COLORS.neonMagenta
        : speedInfo.heatRatio >= 0.25
        ? '#F59E0B'
        : '#475569';
      const textCol = speedInfo.isSlowed
        ? '#BAE6FD'
        : speedInfo.isSprint || speedInfo.isBoosted
        ? '#FECACA'
        : speedInfo.heatRatio >= 0.65
        ? '#FDBA74'
        : speedInfo.heatRatio >= 0.2
        ? '#FEF08A'
        : '#E2E8F0';

      ctx.save();
      ctx.font = `900 ${this.fs(9.4, scale, 8)}px ${MONO_STACK}`;
      const segCount = 4;
      const segW = 4.2 * scale;
      const segGap = 2 * scale;
      const segTotalW = segCount * segW + (segCount - 1) * segGap;
      const labelW = ctx.measureText(speedLabel).width;
      const sw = labelW + 24 * scale + segTotalW + 8 * scale;
      const sh = 21 * scale;
      const sx = arenaRect.x + 8 * scale;
      const sy = arenaRect.y + 8 * scale;
      const pop = 1 + core.speedGaugePulse * 0.13;

      ctx.translate(sx + sw * 0.5, sy + sh * 0.5);
      if (pop > 1.001) ctx.scale(pop, pop);
      const lx = -sw * 0.5;
      const ly = -sh * 0.5;

      this.roundRectPath(ctx, lx, ly, sw, sh, 6 * scale);
      ctx.fillStyle = bgFill;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      const textCenterX = lx + 12 * scale + labelW * 0.5 + 3 * scale;
      this.drawIconTextRow(
        ctx,
        speedIcon,
        speedLabel,
        textCenterX,
        0.5,
        4.6 * scale,
        3.5 * scale,
        textCol,
        borderCol === '#475569' ? '#38BDF8' : borderCol,
        COLORS.inkDark
      );

      // 4-segment micro tempo bar showing progress along current mode's speed curve
      const barStartX = lx + sw - segTotalW - 6 * scale;
      const filledSegs = speedInfo.isSlowed
        ? 0
        : Math.max(1, Math.min(segCount, Math.ceil(0.01 + speedInfo.heatRatio * segCount)));
      for (let i = 0; i < segCount; i++) {
        const bx = barStartX + i * (segW + segGap);
        const bh = (6.5 + i * 1.4) * scale;
        const by = sh * 0.5 - 4.5 * scale - bh;
        ctx.fillStyle =
          i < filledSegs
            ? i === 3
              ? '#F43F5E'
              : i === 2
              ? '#FB923C'
              : i === 1
              ? '#FACC15'
              : '#38BDF8'
            : 'rgba(148, 163, 184, 0.22)';
        this.roundRectPath(ctx, bx, by, segW, bh, 1.4 * scale);
        ctx.fill();
      }
      ctx.restore();
    }

    // Live Combo Badge in Arena top-right when comboCount >= 2
    if (core.state === 'PLAYING' && core.tutorialStep === 0 && core.comboCount >= 2) {
      const bonusPct = Math.min(60, (core.comboCount - 1) * 12);
      const comboLabel = `连击 ×${core.comboCount} · +${bonusPct}%伤`;
      ctx.save();
      ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${MONO_STACK}`;
      const cw = ctx.measureText(comboLabel).width + 18 * scale;
      const ch = 21 * scale;
      const cx = arenaRect.x + arenaRect.w - cw - 8 * scale;
      const cy = arenaRect.y + 8 * scale;
      this.roundRectPath(ctx, cx, cy, cw, ch, 6 * scale);
      ctx.fillStyle = core.comboCount >= 4 ? '#9E261B' : '#141D30';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = core.comboCount >= 4 ? COLORS.neonMagenta : COLORS.neonCyan;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(comboLabel, cx + cw * 0.5, cy + ch * 0.5 + 0.5);
      ctx.restore();
    }

    if (core.state === 'PLAYING' && core.tutorialStep > 0) {
      this.drawTutorialOverlay(ctx, core);
    }

    ctx.restore();
  }

  private getPreviewFilledSlots(core: GameCore): SlotTile[] {
    const slots: (SlotTile | null)[] = [...core.sentenceSlots];
    for (const f of core.flyingTiles) {
      if (f.targetSlotIndex >= 0 && f.targetSlotIndex < slots.length && !slots[f.targetSlotIndex]) {
        slots[f.targetSlotIndex] = f.tileData;
      }
    }
    return slots.filter((t): t is SlotTile => t !== null);
  }

  private drawTutorialOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const step = core.tutorialStep;
    const t = core.totalTime;
    const previewFilled = this.getPreviewFilledSlots(core);
    const posSeq = previewFilled.map((s) => s.posTag);
    const isWave2 = step >= 4;
    const displayStep = isWave2 ? step - 3 : step;

    let neededPos: WordPosTag | null = null;
    let promptText = '按住划切左半句废字或「，」，拆碎长句！';
    const slotsFullInvalid =
      previewFilled.length >= core.activeSlotCount && core.activeComboMatch?.kind !== 'formal_pierce';
    let highlightReturnSlotIdx = -1;
    if (step === 2) {
      if (slotsFullInvalid) {
        promptText = '句槽已满！点下方句槽字块退回，改按【主+动+标】选词！';
        highlightReturnSlotIdx = Math.max(0, previewFilled.length - 1);
      } else if (posSeq.length === 0 || posSeq[0] !== 'SUB') {
        if (posSeq.length > 0) {
          promptText = '先点下方句槽退回，再先选蓝色【主】字（如「你」）';
          highlightReturnSlotIdx = 0;
        } else {
          neededPos = 'SUB';
          promptText = '点选蓝色【主】字（如「你」）放进第1格';
        }
      } else if (!posSeq.includes('VERB')) {
        if (posSeq.length >= 2 && posSeq[1] !== 'VERB') {
          promptText = '第2格需要橙色【动】字！点下方句槽退回错字';
          highlightReturnSlotIdx = 1;
        } else {
          neededPos = 'VERB';
          promptText = '再点橙色【动】字（如「搞」「定」）';
        }
      } else {
        neededPos = 'PUNCT';
        promptText = '最后点紫色【标】「！」组成【正装怼人】！';
      }
    } else if (step === 3) {
      promptText =
        core.projectiles.length > 0
          ? '反击命中中！即将击破第1波护盾…'
          : '已触发弱点「正装怼人」！快点击底部【甩回去！】破盾！';
    } else if (step === 4) {
      promptText = '第2波实战：话术下落中！划切蓝边【不】字冰冻减速！';
    } else if (step === 5) {
      if (slotsFullInvalid) {
        promptText = '句槽已满！点下方句槽字块退回，改按【主+动+标】选词！';
        highlightReturnSlotIdx = Math.max(0, previewFilled.length - 1);
      } else if (posSeq.length === 0 || posSeq[0] !== 'SUB') {
        if (posSeq.length > 0) {
          promptText = '点下方句槽退回错字，再点发光金色【主】字（如「你」「饼」）';
          highlightReturnSlotIdx = 0;
        } else {
          neededPos = 'SUB';
          promptText = '点选发光金色【主】字（如「你」「饼」），金词暴击+充能！';
        }
      } else if (!posSeq.includes('VERB')) {
        if (posSeq.length >= 2 && posSeq[1] !== 'VERB') {
          promptText = '第2格需要金色【动】字！点下方句槽退回错字';
          highlightReturnSlotIdx = 1;
        } else {
          neededPos = 'VERB';
          promptText = '再点发光金色【动】字「干」（或「画」「谈」）！';
        }
      } else {
        neededPos = 'PUNCT';
        promptText = '最后点「！」凑齐金词【正装怼人】！';
      }
    } else if (step === 6) {
      promptText =
        core.projectiles.length > 0
          ? '金词重击飞行中…准备自由拆词收尾！'
          : '金词成句！点底部【甩回去！】重创Boss并进入自由收尾！';
    }

    // 1. Top tutorial instruction banner + skip button (matte + uniform 3px dark outline)
    const barX = arenaRect.x + 10 * scale;
    const barY = arenaRect.y + 8 * scale;
    const barW = arenaRect.w - 20 * scale;
    const barH = 44 * scale;

    ctx.save();
    this.roundRectPath(ctx, barX, barY, barW, barH, 10 * scale);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = isWave2 ? '#FACC15' : COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Step badge
    const badgeW = 54 * scale;
    const badgeH = 20 * scale;
    this.roundRectPath(ctx, barX + 8 * scale, barY + (barH - badgeH) * 0.5, badgeW, badgeH, 5 * scale);
    ctx.fillStyle = step === 3 || step === 6 ? '#0F766E' : isWave2 ? '#B45309' : '#1D4ED8';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${isWave2 ? '二波' : '教学'} ${displayStep}/3`, barX + 8 * scale + badgeW * 0.5, barY + barH * 0.5 + 0.5);

    // Skip button
    const skipW = 46 * scale;
    const skipH = 22 * scale;
    const skipRect: Rect = {
      x: barX + barW - skipW - 8 * scale,
      y: barY + (barH - skipH) * 0.5,
      w: skipW,
      h: skipH,
    };
    core.uiButtons.push({
      id: 'tut_skip',
      rect: skipRect,
      action: () => core.skipTutorial(),
    });
    this.roundRectPath(ctx, skipRect.x, skipRect.y, skipRect.w, skipRect.h, 6 * scale);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `800 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
    ctx.fillText('跳过', skipRect.x + skipRect.w * 0.5, skipRect.y + skipRect.h * 0.5 + 0.5);

    // Instruction text
    const textLeft = barX + 8 * scale + badgeW + 8 * scale;
    const textMaxW = skipRect.x - textLeft - 6 * scale;
    ctx.fillStyle = '#FEF9C3';
    ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    const lines = this.wrapText(ctx, promptText, textMaxW, 2);
    const lStep = 13 * scale;
    const sy = barY + barH * 0.5 - ((lines.length - 1) * lStep) * 0.5;
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, textLeft, sy + idx * lStep);
    });

    // 2. Interactive visual target highlights on the banner
    const banner = core.banners[0];
    if (banner) {
      if (step === 1) {
        const activeFirstRow = banner.tokens.filter((tk) => !tk.removed && tk.row === 0);
        const spanTokens = activeFirstRow.length > 0 ? activeFirstRow : banner.tokens.filter((tk) => !tk.removed).slice(0, 5);
        if (spanTokens.length > 0) {
          const first = spanTokens[0];
          const last = spanTokens[spanTokens.length - 1];
          const sx1 = banner.x + first.localX - 4 * scale;
          const sy1 = banner.y + first.localY + first.h * 0.5;
          const sx2 = banner.x + last.localX + last.w + 4 * scale;
          const sy2 = banner.y + last.localY + last.h * 0.5;
          const prog = (t * 1.15) % 1;
          const curX = sx1 + (sx2 - sx1) * prog;
          const curY = sy1 + (sy2 - sy1) * prog;

          ctx.setLineDash([6 * scale, 4 * scale]);
          ctx.strokeStyle = '#00F5D4';
          ctx.lineWidth = 2.6 * scale;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(curX, curY, 10 * scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0, 245, 212, 0.28)';
          ctx.fill();
          this.drawVectorIcon(ctx, 'scissors', curX, curY, 7 * scale, '#FFFFFF', '#00F5D4');
        }
      } else if (step === 4) {
        const freezeTok = banner.tokens.find((tk) => !tk.removed && (tk.specialFunc === 'freeze' || tk.text === '不'));
        if (freezeTok) {
          const tx = banner.x + freezeTok.localX;
          const ty = banner.y + freezeTok.localY;
          const pulse = 0.5 + 0.5 * Math.sin(t * 10);
          ctx.strokeStyle = pulse > 0.5 ? '#38BDF8' : '#00F5D4';
          ctx.lineWidth = 2.8 * scale;
          this.roundRectPath(ctx, tx - 4 * scale, ty - 4 * scale, freezeTok.w + 8 * scale, freezeTok.h + 8 * scale, 8 * scale);
          ctx.stroke();

          const sx1 = tx - 14 * scale;
          const sy1 = ty + freezeTok.h + 4 * scale;
          const sx2 = tx + freezeTok.w + 14 * scale;
          const sy2 = ty - 4 * scale;
          const prog = (t * 1.35) % 1;
          const curX = sx1 + (sx2 - sx1) * prog;
          const curY = sy1 + (sy2 - sy1) * prog;

          ctx.setLineDash([5 * scale, 3 * scale]);
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.4 * scale;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(curX, curY, 9 * scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
          ctx.fill();
          this.drawVectorIcon(ctx, 'scissors', curX, curY, 6.5 * scale, '#FFFFFF', '#38BDF8');

          ctx.fillStyle = '#7DD3FC';
          ctx.font = `900 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText('划切冰冻', tx + freezeTok.w * 0.5, ty - 11 * scale);
        }
      } else if ((step === 2 || step === 5) && neededPos) {
        const candidates = banner.tokens.filter((tk) => !tk.removed && tk.posTag === neededPos);
        const preferred =
          step === 5
            ? candidates.find((tk) => tk.isKeyword) ??
              (neededPos === 'PUNCT' ? candidates.find((tk) => tk.text === '！') ?? candidates[0] : candidates[0])
            : neededPos === 'SUB'
            ? candidates.find((tk) => tk.text === '你') ?? candidates[0]
            : neededPos === 'VERB'
            ? candidates.find((tk) => tk.text === '搞' || tk.text === '定') ?? candidates[0]
            : candidates.find((tk) => tk.text === '！') ?? candidates[0];

        if (preferred) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 9);
          const tx = banner.x + preferred.localX;
          const ty = banner.y + preferred.localY;
          ctx.strokeStyle = preferred.isKeyword ? (pulse > 0.5 ? '#FDE047' : '#F59E0B') : pulse > 0.5 ? '#00F5D4' : '#FDE047';
          ctx.lineWidth = 2.8 * scale;
          this.roundRectPath(ctx, tx - 3 * scale, ty - 3 * scale, preferred.w + 6 * scale, preferred.h + 6 * scale, 8 * scale);
          ctx.stroke();

          ctx.fillStyle = preferred.isKeyword ? '#FDE047' : '#00F5D4';
          ctx.font = `900 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText(preferred.isKeyword ? '点金词' : '点这里', tx + preferred.w * 0.5, ty - 9 * scale);
        }
      } else if (highlightReturnSlotIdx >= 0) {
        const sr = core.layout.sentenceSlotRects[highlightReturnSlotIdx];
        if (sr) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 10);
          ctx.strokeStyle = pulse > 0.5 ? '#FB7185' : '#FDE047';
          ctx.lineWidth = 2.6 * scale;
          this.roundRectPath(ctx, sr.x - 3 * scale, sr.y - 3 * scale, sr.w + 6 * scale, sr.h + 6 * scale, 8 * scale);
          ctx.stroke();

          ctx.fillStyle = '#FB7185';
          ctx.font = `900 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText('点此退回', sr.x + sr.w * 0.5, sr.y - 10 * scale);
        }
      } else if ((step === 3 || step === 6) && core.projectiles.length === 0) {
        const bob = Math.sin(t * 8) * 4 * scale;
        const ax = core.layout.fireBtnRect.x + core.layout.fireBtnRect.w * 0.5;
        const ay = arenaRect.y + arenaRect.h - 18 * scale + bob;
        ctx.fillStyle = step === 6 ? '#FDE047' : '#00F5D4';
        ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          step === 6 ? '点击下方【甩回去！】重创第2波Boss ↓' : '点击下方【甩回去！】发射破盾 ↓',
          ax,
          ay
        );
      }
    }

    ctx.restore();
  }

  private drawSentenceBanner(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    banner: SentenceBanner,
    isPrimaryThreat = true
  ): void {
    const { arenaRect, scale } = core.layout;
    const { x, y, w, h, headerH } = banner;
    const rad = Math.round(12 * scale);
    const remainingCount = banner.tokens.filter((t) => !t.removed).length;
    const isMentionAll =
      banner.specialKind === 'mention_all' || banner.chatTag.includes('@') || banner.chatTag.includes('全员');
    const isRecalling = banner.specialKind === 'recalling';
    const isFrozen = banner.freezeTimer > 0;
    const inOverdrive = core.overdriveTimer > 0;

    // Flash warning once message drops past halfway down the arena or is @全体成员 / urgent recall!
    const dropProgress = Math.max(0, (y + h - arenaRect.y) / Math.max(1, arenaRect.h));
    const isPastHalf = dropProgress >= 0.5 || banner.specialKind === 'mention_all' || (isRecalling && banner.recallTimer <= 2.0);
    const flashPulse = isPastHalf ? 0.5 + 0.5 * Math.sin(core.totalTime * 16) : 0;

    ctx.save();
    const spawnAmt = banner.spawnAnim ?? 0;
    const dropOffset = spawnAmt > 0 ? -14 * scale * spawnAmt * spawnAmt : 0;
    const sx = spawnAmt > 0 ? 1 + spawnAmt * 0.05 : 1;
    const sy = spawnAmt > 0 ? 1 - spawnAmt * 0.06 : 1;
    const tilt = Math.max(-0.045, Math.min(0.045, banner.vx * 0.00045));
    if (dropOffset !== 0 || sx !== 1 || sy !== 1 || tilt !== 0) {
      const bCx = x + w * 0.5;
      const bCy = y + h * 0.5;
      ctx.translate(bCx, bCy + dropOffset);
      if (tilt !== 0) ctx.rotate(tilt);
      if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
      ctx.translate(-bCx, -bCy);
    }

    if (!isPrimaryThreat && !isMentionAll && !isRecalling) {
      ctx.globalAlpha = 0.86;
    }

    // Thin neon urgency rim when primary threat is past halfway or @全体成员 / urgent recall (never covers text)
    if (isPastHalf && !inOverdrive && (isPrimaryThreat || isMentionAll || isRecalling)) {
      ctx.save();
      ctx.globalAlpha = 0.55 + flashPulse * 0.45;
      ctx.strokeStyle = isRecalling && banner.recallTimer > 1.5 ? '#F59E0B' : COLORS.neonMagenta;
      ctx.lineWidth = 2;
      this.roundRectPath(ctx, x - 3 * scale, y - 3 * scale, w + 6 * scale, h + 6 * scale, rad + 2 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp flat offset drop shadow behind kraft card
    ctx.fillStyle = '#0B111E';
    this.roundRectPath(ctx, x + 3 * scale, y + 4 * scale, w, h, rad);
    ctx.fill();

    // Comic kraft-paper speech-bubble card pointing slightly up toward Boss
    const tailX = x + Math.min(w * 0.28, 64 * scale);
    const tailH = 7 * scale;
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(tailX - 6 * scale, y);
    ctx.lineTo(tailX - 2 * scale, y - tailH);
    ctx.lineTo(tailX + 7 * scale, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();

    const baseFill = inOverdrive
      ? '#CBD5E1'
      : isFrozen
      ? '#DCEEFB'
      : banner.hitFlash > 0.25
      ? '#F7ECC7'
      : isPastHalf && flashPulse > 0.55
      ? '#F6D5D1'
      : isRecalling
      ? '#EFE0A8'
      : isMentionAll
      ? '#EEDBC8'
      : COLORS.kraftStripTop;
    const shadowFill = inOverdrive
      ? '#94A3B8'
      : isFrozen
      ? '#BAE0F7'
      : isPastHalf && flashPulse > 0.55
      ? '#E5B4AE'
      : isRecalling
      ? '#DBC682'
      : COLORS.kraftStripBot;

    ctx.fillStyle = baseFill;
    ctx.fill();

    // Clipped single cel-shadow band, kraft fiber grain & header tint
    ctx.save();
    ctx.clip();
    // Single bottom-right shadow band
    ctx.fillStyle = shadowFill;
    ctx.fillRect(x, y + h - 7 * scale, w, 7 * scale);
    this.drawKraftGrain(ctx, x, y + headerH, w, h - headerH, Math.round(banner.id * 13 + 5), scale);

    ctx.fillStyle = inOverdrive
      ? '#94A3B8'
      : isFrozen
      ? '#BAE6FD'
      : banner.hitFlash > 0.25
      ? '#FDE68A'
      : isPastHalf && flashPulse > 0.55
      ? '#FCA5A5'
      : isRecalling
      ? '#FCD34D'
      : isMentionAll
      ? '#F7C9BD'
      : '#DFC79C';
    ctx.fillRect(x, y, w, headerH);

    // 撤回中 live countdown progress bar along bottom edge of header
    if (isRecalling && banner.maxRecallTimer > 0) {
      const rp = Math.max(0, Math.min(1, banner.recallTimer / banner.maxRecallTimer));
      ctx.fillStyle = rp <= 0.45 ? '#C93B2B' : '#D97706';
      ctx.fillRect(x, y + headerH - 3 * scale, w * rp, 3 * scale);
    }

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + headerH);
    ctx.lineTo(x + w, y + headerH);
    ctx.stroke();
    ctx.restore();

    // Unified 3px outer comic ink outline (#141923) + thin neon rim if frozen/urgent
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    if (isFrozen) {
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Header Left: Chat indicator dot / siren + sender/group tag
    const dotR = (isMentionAll ? 4.2 : 3.6) * scale;
    const dotX = x + 12 * scale;
    const headerMidY = y + headerH * 0.5 + 0.5;
    if (isMentionAll && !inOverdrive) {
      this.drawVectorIcon(ctx, 'siren', dotX + 1 * scale, headerMidY, 5.2 * scale, '#EF4444', '#FACC15');
    } else {
      ctx.fillStyle = inOverdrive
        ? '#52525B'
        : isFrozen
        ? '#0284C7'
        : isRecalling || isPastHalf
        ? '#EF4444'
        : '#22C55E';
      ctx.beginPath();
      ctx.arc(dotX, headerMidY, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isMentionAll || isPastHalf ? '#7F1D1D' : '#14532D';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textStartX = dotX + 9 * scale;
    if (isMentionAll) {
      const atIdx = banner.chatTag.indexOf('@');
      if (atIdx !== -1) {
        const prefix = banner.chatTag.slice(0, atIdx);
        const mention = banner.chatTag.slice(atIdx);
        let curX = textStartX;
        if (prefix) {
          ctx.fillStyle = inOverdrive ? '#27272A' : '#7C2D12';
          ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
          ctx.fillText(prefix, curX, headerMidY);
          curX += ctx.measureText(prefix).width;
        }
        ctx.fillStyle = inOverdrive ? '#18181B' : '#DC2626';
        ctx.font = `900 ${this.fs(13, scale, 11)}px ${FONT_STACK}`;
        ctx.fillText(mention, curX, headerMidY);
      } else {
        ctx.fillStyle = inOverdrive ? '#18181B' : '#DC2626';
        ctx.font = `900 ${this.fs(13, scale, 11)}px ${FONT_STACK}`;
        ctx.fillText(banner.chatTag, textStartX, headerMidY);
      }
    } else {
      ctx.fillStyle = inOverdrive ? '#27272A' : '#7C2D12';
      ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.fillText(banner.chatTag, textStartX, headerMidY);
    }

    // Header Right: Live recall timer / frost / split speed tag / remaining count
    const countLabel = isRecalling
      ? `撤回 ${banner.recallTimer.toFixed(1)}s`
      : isFrozen
      ? `冰冻 ${banner.freezeTimer.toFixed(1)}s`
      : banner.splitSlowFactor < 0.95
      ? `断链余${remainingCount}字`
      : `余 ${remainingCount} 字`;
    ctx.fillStyle = inOverdrive
      ? '#27272A'
      : isRecalling
      ? '#B91C1C'
      : isFrozen
      ? '#0369A1'
      : isPastHalf
      ? flashPulse > 0.5
        ? '#DC2626'
        : '#991B1B'
      : isMentionAll
      ? '#991B1B'
      : '#475569';
    ctx.font = `900 ${this.fs(10, scale, 8.5)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    const countX = x + w - 10 * scale;
    ctx.fillText(countLabel, countX, headerMidY);
    if ((isPastHalf || isRecalling) && !inOverdrive) {
      const tw = ctx.measureText(countLabel).width;
      const warnR = 5 * scale;
      this.drawVectorIcon(ctx, 'warning', countX - tw - warnR - 4 * scale, headerMidY - 0.5, warnR, '#FACC15', '#DC2626');
    }

    // Physical Chain Links connecting adjacent active tokens inside each row!
    this.drawBannerChainLinks(ctx, core, banner);

    // Individual single-character tiles in clean centered layout
    for (const tok of banner.tokens) {
      this.drawBannerToken(ctx, core, banner, tok);
    }

    ctx.restore();
  }

  private drawBannerChainLinks(ctx: CanvasRenderingContext2D, core: GameCore, banner: SentenceBanner): void {
    const { scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    ctx.save();
    for (let i = 0; i < banner.tokens.length - 1; i++) {
      const a = banner.tokens[i];
      const b = banner.tokens[i + 1];
      if (a.removed || b.removed || a.row !== b.row) continue;

      const x1 = banner.x + a.localX + a.w - 1;
      const x2 = banner.x + b.localX + 1;
      const midY = banner.y + a.localY + a.h * 0.48;
      ctx.strokeStyle = inOverdrive ? '#52525B' : '#78350F';
      ctx.lineWidth = 3.2 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, midY);
      ctx.lineTo(x2, midY);
      ctx.stroke();

      ctx.strokeStyle = inOverdrive ? '#E4E4E7' : '#F59E0B';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(x1, midY);
      ctx.lineTo(x2, midY);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBannerToken(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    banner: SentenceBanner,
    tok: BannerToken
  ): void {
    const { scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    const shakeX = tok.shakeTimer > 0 ? Math.sin(core.totalTime * 55) * 3.5 * scale : 0;
    const imp = tok.popImpulse ?? 0;
    const bounceY = imp > 0 ? -Math.sin(imp * Math.PI) * 3.5 * scale : 0;
    const x = banner.x + tok.localX + shakeX;
    const y = banner.y + tok.localY + bounceY;
    const w = tok.w;
    const h = tok.h;

    if (tok.removed) {
      ctx.save();
      this.roundRectPath(ctx, x + 1, y + 1, w - 2, h - 2, 5 * scale);
      ctx.fillStyle = tok.picked ? 'rgba(250, 204, 21, 0.2)' : 'rgba(148, 163, 184, 0.18)';
      ctx.fill();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = tok.picked ? '#D97706' : 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);

      const cutAmt = tok.cutAnim ?? 0;
      if (cutAmt > 0.02) {
        const snapScale = 0.88 + cutAmt * 0.22;
        const tcx = x + w * 0.5;
        const tcy = y + h * 0.5;
        ctx.translate(tcx, tcy);
        ctx.scale(snapScale, snapScale);
        ctx.globalAlpha = Math.min(1, cutAmt * 0.95);
        this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 5 * scale);
        ctx.strokeStyle = tok.picked ? '#FDE047' : '#38BDF8';
        ctx.lineWidth = 2.0 * scale;
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    ctx.save();
    if (imp > 0.02) {
      const tcx = x + w * 0.5;
      const tcy = y + h * 0.5;
      const bScale = 1 + imp * 0.07;
      ctx.translate(tcx, tcy);
      ctx.scale(bScale, bScale);
      ctx.translate(-tcx, -tcy);
    }
    const lip = 3 * scale;
    const rad = 6 * scale;
    const isFrozen = banner.freezeTimer > 0;
    const isGarbled = Boolean(tok.isGarbled);
    const isFakeGold = Boolean(tok.isFakeGold);

    // 3D bottom lip
    this.roundRectPath(ctx, x, y + lip, w, h - lip * 0.35, rad);
    ctx.fillStyle = isGarbled
      ? '#831843'
      : isFakeGold
      ? '#92400E'
      : tok.isKeyword
      ? '#B45309'
      : inOverdrive
      ? '#475569'
      : isFrozen
      ? '#0369A1'
      : COLORS.kraftTileLip;
    ctx.fill();

    // Matte flat kraft tile face + single bottom-right shadow band + kraft fiber grain (or glitch static for garbled)
    this.roundRectPath(ctx, x, y, w, h - lip, rad);
    const faceBase = isGarbled
      ? '#2E1065'
      : isFakeGold
      ? '#FCD34D'
      : tok.isKeyword
      ? '#FDE047'
      : inOverdrive
      ? '#E2E8F0'
      : isFrozen
      ? '#E0F2FE'
      : COLORS.kraftTileTop;
    const faceShadow = isGarbled
      ? '#1E1B4B'
      : isFakeGold
      ? '#D97706'
      : tok.isKeyword
      ? '#EAB308'
      : inOverdrive
      ? '#CBD5E1'
      : isFrozen
      ? '#BAE6FD'
      : COLORS.kraftTileBot;
    ctx.fillStyle = faceBase;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = faceShadow;
    ctx.fillRect(x, y + (h - lip) * 0.72, w, (h - lip) * 0.28);
    ctx.fillRect(x + w - 4 * scale, y, 4 * scale, h - lip);
    if (isGarbled) {
      const scanOff = ((core.totalTime * 28 + tok.id * 7) % (h - lip));
      // Diagonal hazard band so garbled interference reads unmistakably as slice-only
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.24)';
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(x - 2 * scale, y + (h - lip) * 0.72);
      ctx.lineTo(x + w + 2 * scale, y + (h - lip) * 0.14);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 42, 133, 0.35)';
      ctx.fillRect(x, y + scanOff, w, 3 * scale);
      ctx.fillStyle = 'rgba(0, 245, 212, 0.28)';
      ctx.fillRect(x + 2 * scale, y + ((scanOff + 10 * scale) % (h - lip)), w * 0.7, 2 * scale);
    } else if (isFakeGold) {
      // Counterfeit crack lines across fake pie tile so observant players can spot the trap
      ctx.strokeStyle = 'rgba(159, 18, 57, 0.65)';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.68, y + 1 * scale);
      ctx.lineTo(x + w * 0.56, y + (h - lip) * 0.26);
      ctx.lineTo(x + w * 0.72, y + (h - lip) * 0.44);
      ctx.lineTo(x + w * 0.58, y + (h - lip) * 0.66);
      ctx.stroke();
      ctx.fillStyle = 'rgba(190, 18, 60, 0.14)';
      ctx.fillRect(x, y, w, (h - lip) * 0.22);
    } else if (!inOverdrive && !isFrozen) {
      this.drawKraftGrain(ctx, x, y, w, h - lip, Math.round(tok.id * 11 + 3), scale);
    }
    ctx.restore();

    const isBlameHighlight =
      !core.isTutorialMatch &&
      Boolean(core.workplaceTopics[core.currentTopicIndex]?.slicePronounBonus) &&
      (['你', '我', '他', '她', '大', '家', '谁', '们'].includes(tok.text) || tok.text === '？');

    // Unified 3px dark outline (#141923) + thin neon/accent inner highlight on special tokens
    this.roundRectPath(ctx, x, y, w, h - lip, rad);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    if (isGarbled || tok.isKeyword || tok.specialFunc === 'blast' || tok.specialFunc === 'freeze' || isBlameHighlight) {
      const fakePulse = isFakeGold ? 0.5 + 0.5 * Math.sin(core.totalTime * 11 + tok.id) : 0;
      ctx.strokeStyle = isGarbled
        ? COLORS.neonMagenta
        : isFakeGold
        ? (fakePulse > 0.45 ? '#E11D48' : '#D97706')
        : tok.isKeyword
        ? '#F59E0B'
        : tok.specialFunc === 'blast'
        ? COLORS.neonMagenta
        : tok.specialFunc === 'freeze'
        ? COLORS.neonCyan
        : '#A855F7';
      ctx.lineWidth = isFakeGold ? 1.7 : 1.4;
      ctx.stroke();
    }

    // Functional token micro-cue on top edge
    if (isGarbled) {
      this.drawVectorIcon(ctx, 'warning', x + 5.5 * scale, y + 5.5 * scale, 3.8 * scale, '#F43F5E', '#FDE047');
      this.drawVectorIcon(ctx, 'scissors', x + w - 5.5 * scale, y + 5.5 * scale, 3.4 * scale, '#E2E8F0', '#F43F5E');
    } else if (tok.specialFunc === 'blast') {
      this.drawVectorIcon(ctx, 'burst', x + 5.5 * scale, y + 5.5 * scale, 4 * scale, '#EF4444', '#FDE047');
    } else if (tok.specialFunc === 'freeze') {
      this.drawVectorIcon(ctx, 'sparkle', x + 5.5 * scale, y + 5.5 * scale, 3.8 * scale, '#0284C7', '#E0F2FE');
    } else if (isBlameHighlight && !tok.isKeyword) {
      this.drawVectorIcon(ctx, 'bolt', x + 5.5 * scale, y + 5.5 * scale, 3.6 * scale, '#A855F7', '#F3E8FF');
    } else if (tok.specialFunc === 'connector') {
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5 - 3 * scale, y);
      ctx.lineTo(x + w * 0.5 + 3 * scale, y);
      ctx.lineTo(x + w * 0.5, y + 3.8 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Single character / punctuation text
    const isMentionAll = banner.chatTag.includes('@') || banner.chatTag.includes('全员');
    const fontScaleRatio = isMentionAll ? 0.62 : 0.54;
    const fontPx = Math.max(11, Math.round(Math.min(w * fontScaleRatio, (h - lip) * (isMentionAll ? 0.54 : 0.46))));
    const glitchJitter = isGarbled ? Math.sin(core.totalTime * 42 + tok.id) * 0.8 * scale : 0;
    ctx.fillStyle = isGarbled ? '#FDF2F8' : isFakeGold ? '#7F1D1D' : tok.isKeyword ? '#451A03' : '#1E1B18';
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tok.text, x + w * 0.5 + glitchJitter, y + (h - lip) * 0.39);

    if (isGarbled) {
      // Diagonal glitch slash across character + high-contrast "禁点" micro tag
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.78)';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(x + 5 * scale, y + (h - lip) * 0.52);
      ctx.lineTo(x + w - 5 * scale, y + (h - lip) * 0.22);
      ctx.stroke();

      const tagW = Math.min(w - 3 * scale, 22 * scale);
      const tagH = 9.5 * scale;
      const tagY = y + h - lip - 1.5 * scale - tagH;
      this.roundRectPath(ctx, x + w * 0.5 - tagW * 0.5, tagY, tagW, tagH, 3 * scale);
      ctx.fillStyle = '#E11D48';
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.max(7, Math.round(6.6 * scale))}px ${FONT_STACK}`;
      ctx.fillText('禁点', x + w * 0.5, tagY + tagH * 0.5 + 0.5);
    } else {
      // Lightweight POS tag pill (SUB / VERB / PUNCT) at bottom edge of tile
      this.drawPosMicroTag(ctx, tok.posTag, x + w * 0.5, y + h - lip - 1.5 * scale, w - 3 * scale, scale);
    }

    // Corner sparkle on rare gold token (or warning flicker on counterfeit fake pie)
    if (isFakeGold) {
      const spAlpha = 0.6 + 0.4 * Math.sin(core.totalTime * 12 + tok.id);
      ctx.save();
      ctx.globalAlpha = spAlpha;
      this.drawVectorIcon(ctx, 'warning', x + w - 6.5 * scale, y + 6.5 * scale, 4.0 * scale, '#E11D48', '#FEF08A');
      ctx.restore();
    } else if (tok.isKeyword) {
      const spAlpha = 0.55 + 0.45 * Math.sin(core.totalTime * 7 + tok.id);
      ctx.save();
      ctx.globalAlpha = spAlpha;
      this.drawVectorIcon(ctx, 'sparkle', x + w - 6.5 * scale, y + 6.5 * scale, 4.2 * scale, '#FFFFFF', '#FDE047');
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSplitScraps(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const s of core.splitScraps) {
      const alpha = Math.max(0, 1 - s.age / s.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
      ctx.rotate(s.rot);
      this.roundRectPath(ctx, -s.w * 0.5, -s.h * 0.5, s.w, s.h, 4 * scale);
      ctx.fillStyle = s.color;
      ctx.fill();

      if (s.kind === 'wood') {
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.35, -s.h * 0.2);
        ctx.lineTo(s.w * 0.35, -s.h * 0.15);
        ctx.moveTo(-s.w * 0.3, s.h * 0.2);
        ctx.lineTo(s.w * 0.3, s.h * 0.12);
        ctx.stroke();
      } else if (s.kind === 'ice') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.3, -s.h * 0.3);
        ctx.lineTo(s.w * 0.2, s.h * 0.25);
        ctx.stroke();
      }

      ctx.strokeStyle = s.kind === 'ice' ? '#0284C7' : '#3B2820';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (s.text) {
        ctx.fillStyle = '#1E1B18';
        ctx.font = `900 ${this.fs(12, scale, 10)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.text, 0, 0);
      }
      ctx.restore();
    }
  }

  private drawSlashFlashes(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const sf of core.slashFlashes) {
      const p = sf.age / sf.maxAge;
      const alpha = Math.max(0, 1 - p);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      // Outer electric cyan flash
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = (9 * (1 - p * 0.6)) * scale;
      ctx.beginPath();
      ctx.moveTo(sf.x1, sf.y1);
      ctx.lineTo(sf.x2, sf.y2);
      ctx.stroke();

      // Bright crisp white razor cut core
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = (3.5 * (1 - p * 0.5)) * scale;
      ctx.beginPath();
      ctx.moveTo(sf.x1, sf.y1);
      ctx.lineTo(sf.x2, sf.y2);
      ctx.stroke();

      // Center impact glint star
      const mx = (sf.x1 + sf.x2) * 0.5;
      const my = (sf.y1 + sf.y2) * 0.5;
      const r = 8 * (1 - p * 0.5) * scale;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.lineTo(mx + r * 0.28, my - r * 0.28);
      ctx.lineTo(mx + r, my);
      ctx.lineTo(mx + r * 0.28, my + r * 0.28);
      ctx.lineTo(mx, my + r);
      ctx.lineTo(mx - r * 0.28, my + r * 0.28);
      ctx.lineTo(mx - r, my);
      ctx.lineTo(mx - r * 0.28, my - r * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  private drawSlashTrail(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const pts = core.slashTrail;
    if (pts.length < 2) return;
    const { scale } = core.layout;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const ageAlpha = Math.max(0, 1 - p1.age / 0.18);
      if (ageAlpha <= 0) continue;
      const taper = i / pts.length;

      // 1. Wide luminous electric-blue blade aura
      ctx.globalAlpha = ageAlpha * 0.42;
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = (2 + taper * 12) * scale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // 2. Crisp bright cyan mid-edge
      ctx.globalAlpha = ageAlpha * 0.78;
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = (1.5 + taper * 7.5) * scale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // 3. Razor-sharp pure white inner core
      ctx.globalAlpha = ageAlpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = (1 + taper * 3.6) * scale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Glowing blade tip spark at leading pointer
    const tip = pts[pts.length - 1];
    const tipAlpha = Math.max(0, 1 - tip.age / 0.18);
    if (tipAlpha > 0.1) {
      ctx.globalAlpha = tipAlpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // =========================================================================
  // BOTTOM ZONE (25%): Dark Matte Console Deck, 【反击句槽】 & 「甩回去！」 Button
  // (Kept in deeper luminance tier so bright kraft word tiles pop crisply)
  // =========================================================================
  private drawBottomZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const {
      bottomZoneRect,
      enduranceRect,
      energyRect,
      sentenceFrameRect,
      sentenceSlotRects,
      fireBtnRect,
      scale,
    } = core.layout;

    // Deep matte slate-navy deck (zero light-gray washout, luminance separated from kraft tiles)
    ctx.fillStyle = COLORS.bottomBgTop;
    ctx.fillRect(bottomZoneRect.x, bottomZoneRect.y, bottomZoneRect.w, bottomZoneRect.h);

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.beginPath();
    ctx.moveTo(bottomZoneRect.x, bottomZoneRect.y);
    ctx.lineTo(bottomZoneRect.x + bottomZoneRect.w, bottomZoneRect.y);
    ctx.stroke();

    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bottomZoneRect.x, bottomZoneRect.y + 1.5);
    ctx.lineTo(bottomZoneRect.x + bottomZoneRect.w, bottomZoneRect.y + 1.5);
    ctx.stroke();

    // Player Endurance & Rebel Energy meters anchored right along the player defense boundary
    this.drawEnduranceHud(ctx, core, enduranceRect);
    this.drawRebelEnergyBar(ctx, core, energyRect);

    // Live Combo + Shield Weakness Match Strip above 【反击句槽】
    const headerCenterY = Math.round((enduranceRect.y + enduranceRect.h + sentenceFrameRect.y) * 0.5);
    const centerX = bottomZoneRect.x + bottomZoneRect.w * 0.5;
    const combo = core.activeComboMatch;
    const previewFilled = this.getPreviewFilledSlots(core);
    const isRevealed = core.bossWeaknessRevealed;
    const weakStatus = getWeaknessProgressHint(core.bossWeaknessKind, combo, previewFilled, isRevealed);
    const showHitHighlight = isRevealed && weakStatus.hit;
    const nextResHint =
      core.syntaxRuleMode === 'hard_all' && core.tutorialStep === 0 && core.activeResonanceLabels.length === 0
        ? getCompoundResonanceNextHint(core.sentenceSlots, combo)
        : null;
    const resonanceText =
      core.activeResonanceLabels.length > 0
        ? ` · ${core.activeResonanceLabels[0]}`
        : nextResHint
        ? ` · ${nextResHint}`
        : '';

    const missedStr =
      !isRevealed && core.probedMissWeaknesses.length > 0
        ? core.probedMissWeaknesses.map((wk) => getWeaknessApproachShort(wk).split('(')[0]).join('/')
        : '';

    if (combo && previewFilled.length > 0) {
      const isFormed = combo.kind !== 'normal_counter';
      const probedKind = !isRevealed && isFormed ? mapComboToWeaknessKind(combo.kind) : null;
      const alreadyEliminated = Boolean(probedKind && core.probedMissWeaknesses.includes(probedKind));
      const isHighlight = showHitHighlight || (isFormed && !alreadyEliminated);
      const pulse = isHighlight ? 1 + Math.sin(core.totalTime * 8) * 0.025 : 1;
      const badgeStr = showHitHighlight
        ? isFormed
          ? `✓ 命中[${core.bossWeaknessTag}] ×1.55 · ${combo.title}${resonanceText}`
          : `✓ 命中[${core.bossWeaknessTag}] · 凑成句伤更高`
        : alreadyEliminated && probedKind
        ? `${combo.title} · 已排除[${getWeaknessApproachShort(probedKind).split('(')[0]}]非弱点，建议换招`
        : isFormed
        ? `${combo.title}${resonanceText} · ${weakStatus.hint}`
        : `${combo.title} · ${combo.effectLabel}`;

      ctx.save();
      ctx.translate(centerX, headerCenterY);
      ctx.scale(pulse, pulse);
      ctx.font = `900 ${this.fs(10.4, scale, 8.8)}px ${FONT_STACK}`;
      const iconR = 5 * scale;
      const gap = 5 * scale;
      const maxBadgeW = bottomZoneRect.w - 14 * scale;
      const rawTextW = ctx.measureText(badgeStr).width;
      const pillW = Math.min(maxBadgeW, rawTextW + iconR * 2 + gap + 18 * scale);
      const pillH = Math.round(20 * scale);

      this.roundRectPath(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, 6 * scale);
      ctx.fillStyle = showHitHighlight
        ? '#0E5A4F'
        : alreadyEliminated
        ? '#2B1F16'
        : isFormed
        ? combo.color
        : '#141D30';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = showHitHighlight
        ? COLORS.neonCyan
        : alreadyEliminated
        ? '#F59E0B'
        : isFormed
        ? '#FDE047'
        : '#334155';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      const availTextW = pillW - (iconR * 2 + gap + 14 * scale);
      const fitScale = rawTextW > availTextW && rawTextW > 0 ? availTextW / rawTextW : 1;
      const contentW = iconR * 2 + gap + rawTextW * fitScale;
      const startX = -contentW * 0.5;
      this.drawVectorIcon(
        ctx,
        showHitHighlight ? 'burst' : alreadyEliminated ? 'warning' : combo.icon,
        startX + iconR,
        0,
        iconR,
        '#FFFFFF',
        alreadyEliminated ? '#F59E0B' : isHighlight ? '#FDE047' : COLORS.neonCyan
      );

      ctx.save();
      ctx.translate(startX + iconR * 2 + gap, 0.5);
      if (fitScale < 1) ctx.scale(fitScale, 1);
      ctx.fillStyle = alreadyEliminated ? '#FDE68A' : isHighlight ? '#FFFFFF' : '#E2E8F0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeStr, 0, 0);
      ctx.restore();

      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `900 ${this.fs(10.8, scale, 9)}px ${FONT_STACK}`;
      const promptStr = isRevealed
        ? `【反击句槽】[${core.bossWeaknessTag}]：${getShieldWeaknessCondition(core.bossWeaknessKind)}`
        : missedStr
        ? `【反击句槽】[暗语] 已排除[${missedStr}] · 换句式试探老板`
        : `【反击句槽】[暗语]：${getWeaknessRiddle(core.bossWeaknessKind).replace('暗语：', '')}`;
      const promptAvailW = bottomZoneRect.w - 20 * scale;
      const promptW = ctx.measureText(promptStr).width;
      const promptFit = promptW > promptAvailW ? promptAvailW / promptW : 1;
      ctx.translate(centerX, headerCenterY);
      if (promptFit < 1) ctx.scale(promptFit, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(promptStr, 0, 0);
      ctx.restore();
    }

    // Recessed Dark Tray (high contrast backdrop for bright kraft tiles)
    ctx.save();
    const trayRadius = 12 * scale;
    this.roundRectPath(ctx, sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, sentenceFrameRect.h, trayRadius);
    ctx.fillStyle = COLORS.stageBgDeep;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#283652';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 3 or 5 Slots + animated "+" / locked "×" synergy connectors
    const comboReady = Boolean(core.activeComboMatch && core.activeComboMatch.kind !== 'normal_counter');
    for (let i = 0; i < sentenceSlotRects.length; i++) {
      const r = sentenceSlotRects[i];
      const isLocked = i === core.lockedSlotIndex;
      const tile = core.sentenceSlots[i];
      this.drawSentenceSlot(ctx, core, r, tile, isLocked, i);

      if (i < sentenceSlotRects.length - 1) {
        const nextR = sentenceSlotRects[i + 1];
        const plusX = (r.x + r.w + nextR.x) * 0.5;
        const plusY = r.y + r.h * 0.5;
        const adjLocked = isLocked || i + 1 === core.lockedSlotIndex;
        const showPlus = !adjLocked && Boolean(tile && core.sentenceSlots[i + 1]);
        ctx.save();
        if (showPlus && comboReady) {
          const bridgeAlpha = 0.45 + 0.35 * Math.sin(core.totalTime * 10 + i * 1.1);
          ctx.strokeStyle = `rgba(0, 245, 212, ${bridgeAlpha})`;
          ctx.lineWidth = 2.2 * scale;
          ctx.beginPath();
          ctx.moveTo(r.x + r.w - 1, plusY);
          ctx.lineTo(nextR.x + 1, plusY);
          ctx.stroke();
        }
        ctx.fillStyle = adjLocked ? '#64748B' : showPlus ? COLORS.neonCyan : '#475569';
        ctx.font = `900 ${this.fs(15, scale, 12)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(adjLocked ? '×' : '+', plusX, plusY);
        ctx.restore();
      }
    }

    // Subtle energy bridge connecting slot tray -> fire button when sentence is ready
    if (comboReady) {
      const midX = sentenceFrameRect.x + sentenceFrameRect.w * 0.5;
      const bridgeTop = sentenceFrameRect.y + sentenceFrameRect.h + 1;
      const bridgeBot = fireBtnRect.y - 1;
      if (bridgeBot - bridgeTop >= 4 * scale) {
        const pulse = 0.45 + 0.45 * Math.sin(core.totalTime * 11);
        ctx.save();
        ctx.strokeStyle = `rgba(0, 245, 212, ${pulse * 0.75})`;
        ctx.lineWidth = 1.8 * scale;
        const cy = (bridgeTop + bridgeBot) * 0.5;
        ctx.beginPath();
        ctx.moveTo(midX - 18 * scale, cy - 1.5 * scale);
        ctx.lineTo(midX - 13 * scale, cy + 2 * scale);
        ctx.lineTo(midX - 8 * scale, cy - 1.5 * scale);
        ctx.moveTo(midX + 8 * scale, cy - 1.5 * scale);
        ctx.lineTo(midX + 13 * scale, cy + 2 * scale);
        ctx.lineTo(midX + 18 * scale, cy - 1.5 * scale);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Prominent Matte Crimson "甩回去！" Button
    this.drawFireButton(ctx, core, fireBtnRect);

    // Compact bottom topic & syntax quick-reference strip
    const stripTop = fireBtnRect.y + fireBtnRect.h + Math.round(5 * scale);
    const stripMaxBot = bottomZoneRect.y + bottomZoneRect.h - Math.round(4 * scale);
    const stripAvailH = stripMaxBot - stripTop;
    if (stripAvailH >= 19 * scale) {
      this.drawBottomRuleStrip(ctx, core, {
        x: sentenceFrameRect.x,
        y: stripTop,
        w: sentenceFrameRect.w,
        h: Math.min(24 * scale, stripAvailH - 2 * scale),
      });
    }
  }

  private drawArenaDispatchTrack(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    inOverdrive: boolean,
    dangerY: number
  ): void {
    const { arenaRect, scale, sentenceFrameRect } = core.layout;
    const trackX = arenaRect.x + arenaRect.w * 0.5;
    const leftRailX = arenaRect.x + 16 * scale;
    const rightRailX = arenaRect.x + arenaRect.w - 16 * scale;
    const speedInfo = core.getSpeedTelemetry();

    ctx.save();
    // Speed-synced outer chute rails anchoring the falling zone vertically
    const railAlpha = inOverdrive
      ? 0.16
      : 0.10 + speedInfo.heatRatio * 0.12 + speedInfo.dangerRatio * 0.16;
    ctx.strokeStyle = inOverdrive
      ? `rgba(0, 245, 212, ${railAlpha.toFixed(2)})`
      : speedInfo.dangerRatio > 0.25
      ? `rgba(244, 63, 94, ${railAlpha.toFixed(2)})`
      : speedInfo.heatRatio > 0.35
      ? `rgba(251, 191, 36, ${railAlpha.toFixed(2)})`
      : `rgba(148, 163, 184, ${railAlpha.toFixed(2)})`;
    ctx.lineWidth = 1 + speedInfo.heatRatio * 0.6;
    ctx.setLineDash([4 * scale, 6 * scale]);
    ctx.lineDashOffset = -(core.trackScrollOffset % (10 * scale));
    ctx.beginPath();
    ctx.moveTo(leftRailX, arenaRect.y + 4 * scale);
    ctx.lineTo(leftRailX, dangerY - 4 * scale);
    ctx.moveTo(rightRailX, arenaRect.y + 4 * scale);
    ctx.lineTo(rightRailX, dangerY - 4 * scale);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // Peripheral speed ticks gliding down both rails as tempo accelerates
    if (!inOverdrive && (speedInfo.heatRatio > 0.12 || speedInfo.dangerRatio > 0.2)) {
      const tickStep = 34 * scale;
      const tickOff = core.trackScrollOffset % tickStep;
      const tickAlpha = Math.min(0.42, 0.14 + speedInfo.heatRatio * 0.18 + speedInfo.dangerRatio * 0.18);
      ctx.strokeStyle =
        speedInfo.dangerRatio > 0.25
          ? `rgba(244, 63, 94, ${tickAlpha.toFixed(2)})`
          : `rgba(251, 191, 36, ${tickAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      for (let ty = arenaRect.y + 14 * scale + tickOff; ty < dangerY - 10 * scale; ty += tickStep) {
        ctx.beginPath();
        ctx.moveTo(leftRailX - 3.5 * scale, ty - 2.5 * scale);
        ctx.lineTo(leftRailX, ty + 1.5 * scale);
        ctx.lineTo(leftRailX + 3.5 * scale, ty - 2.5 * scale);
        ctx.moveTo(rightRailX - 3.5 * scale, ty - 2.5 * scale);
        ctx.lineTo(rightRailX, ty + 1.5 * scale);
        ctx.lineTo(rightRailX + 3.5 * scale, ty - 2.5 * scale);
        ctx.stroke();
      }
    }

    if (core.banners.length === 0) {
      if (core.state === 'PLAYING') {
        const pulse = 0.45 + 0.35 * Math.sin(core.totalTime * 5);
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse * 0.35})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5 * scale, 5 * scale]);
        ctx.beginPath();
        ctx.moveTo(trackX, arenaRect.y + 6 * scale);
        ctx.lineTo(trackX, dangerY - 8 * scale);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#64748B';
        ctx.font = `800 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('老板正在派发下一句……', trackX, arenaRect.y + arenaRect.h * 0.46);
      }
      ctx.restore();
      return;
    }

    const scrollOff = core.trackScrollOffset % (18 * scale);
    let lowestBottom = -Infinity;
    let lowestCx = trackX;

    for (const b of core.banners) {
      const bx = b.x + b.w * 0.5;
      const topGap = b.y - (arenaRect.y + 2 * scale);
      if (topGap > 10 * scale) {
        ctx.strokeStyle = inOverdrive
          ? 'rgba(0, 245, 212, 0.22)'
          : speedInfo.heatRatio > 0.45
          ? 'rgba(251, 146, 60, 0.24)'
          : 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4 * scale, 4 * scale]);
        ctx.beginPath();
        ctx.moveTo(bx, arenaRect.y + 2 * scale);
        ctx.lineTo(bx, b.y - 3 * scale);
        ctx.stroke();
        ctx.setLineDash([]);

        // Speed-synced animated dispatch chevrons from top desk down to banner
        ctx.strokeStyle = inOverdrive
          ? 'rgba(0, 245, 212, 0.34)'
          : speedInfo.heatRatio > 0.45
          ? 'rgba(251, 191, 36, 0.36)'
          : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1.5;
        for (let cy = arenaRect.y + 8 * scale + scrollOff; cy < b.y - 6 * scale; cy += 18 * scale) {
          ctx.beginPath();
          ctx.moveTo(bx - 4 * scale, cy - 2.5 * scale);
          ctx.lineTo(bx, cy + 1.5 * scale);
          ctx.lineTo(bx + 4 * scale, cy - 2.5 * scale);
          ctx.stroke();
        }
      }
      if (b.y + b.h > lowestBottom) {
        lowestBottom = b.y + b.h;
        lowestCx = bx;
      }
    }

    // Downward flow bridge from lowest banner to bottom slot tray
    const botGap = dangerY - (lowestBottom + 4 * scale);
    if (botGap >= 16 * scale) {
      const nearDanger = speedInfo.dangerRatio > 0.15 || lowestBottom > dangerY - 52 * scale;
      const trayTargetX = Math.max(
        sentenceFrameRect.x + 24 * scale,
        Math.min(sentenceFrameRect.x + sentenceFrameRect.w - 24 * scale, lowestCx)
      );
      ctx.strokeStyle = nearDanger
        ? `rgba(244, 63, 94, ${(0.34 + speedInfo.dangerRatio * 0.36).toFixed(2)})`
        : inOverdrive
        ? 'rgba(0, 245, 212, 0.22)'
        : 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = nearDanger ? 1.8 : 1.4;
      ctx.setLineDash([4 * scale, 5 * scale]);
      ctx.beginPath();
      ctx.moveTo(lowestCx, lowestBottom + 3 * scale);
      ctx.lineTo(trayTargetX, dangerY - 3 * scale);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let cy = lowestBottom + 8 * scale + (scrollOff % (16 * scale)); cy < dangerY - 5 * scale; cy += 16 * scale) {
        ctx.beginPath();
        ctx.moveTo(trayTargetX - 4 * scale, cy - 2.5 * scale);
        ctx.lineTo(trayTargetX, cy + 1.5 * scale);
        ctx.lineTo(trayTargetX + 4 * scale, cy - 2.5 * scale);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBottomRuleStrip(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const isPractice = core.lobbyMode === 'practice' || core.isTutorialMatch;
    const topic = isPractice ? null : core.workplaceTopics[core.currentTopicIndex];

    let ruleText = isPractice
      ? '专项练习（标准）· 5格3式 · 正装/反问/叠词自由特训'
      : '标准模式 · 正装/反问/叠词 · 后2格限标点或金词';
    let iconName: VectorIconKind = 'sparkle';
    let accent = '#38BDF8';

    if (core.tutorialStep >= 4) {
      ruleText = '第2波教学 · 切「不」冰冻减速 · 摘金词凑正装暴击';
      iconName = 'sparkle';
      accent = '#FDE047';
    } else if (core.tutorialStep > 0) {
      ruleText = '第1波教学 · 3格正装句(主+动+标) · 划废字点词入槽';
      iconName = 'scissors';
      accent = COLORS.neonCyan;
    } else if (core.difficulty === 'easy') {
      accent = '#34D399';
      if (isPractice) {
        ruleText = '专项练习（轻松）· 3格正装句(主+动+标) · 后程1.3×特训';
      } else if (topic?.id === 'pie') {
        ruleText = '轻松·画饼大会 · 摘金词+60分+能量 · 后程1.3×正装句';
      } else if (topic?.id === 'rush') {
        ruleText = '轻松·连环催 · 命中停顿0.8s · 后程1.3×正装句';
      } else if (topic?.id === 'blame') {
        ruleText = '轻松·甩锅现场 · 拆穿代词+50分 · 后程1.3×正装句';
      } else if (topic?.id === 'friday') {
        ruleText = '轻松·周五五点半 · 后30s增标点 · 后程1.3×正装句';
      } else {
        ruleText = '轻松模式 · 3格正装句 · 前20s稳起后40s提速1.3×';
      }
    } else if (core.difficulty === 'hell') {
      iconName = 'flame';
      accent = '#F43F5E';
      const topicPrefix = isPractice ? '困难' : `困难·${topic?.title ?? '职场'}`;
      if (core.bossWaveIndex === 0) {
        ruleText = `${topicPrefix} 第1波 · 全5格高速热身 · 弱点明牌先破1盾`;
      } else if (core.bossWaveIndex === 1) {
        ruleText = `${topicPrefix} 第2波 · 单规则：暗语试探（看口癖找弱点）`;
      } else if (core.bossWaveIndex === 2) {
        ruleText =
          core.lockedSlotIndex >= 0
            ? `${topicPrefix} 第3波 · 单规则：第${core.lockedSlotIndex + 1}格封锁（弱点明牌）`
            : `${topicPrefix} 第3波 · 全格开放 · 弱点明牌提速冲盾`;
      } else if (core.bossWaveIndex === 3) {
        ruleText = `${topicPrefix} 第4波 · 切单字乱码 + 暗语试探（全5格开放）`;
      } else {
        ruleText = `${topicPrefix} 终局第5波 · 外格封锁 + 暗语试探 · 冲刺收官`;
      }
    } else {
      const topicPrefix = isPractice ? '标准' : `标准·${topic?.title ?? '职场'}`;
      if (core.bossWaveIndex === 0) {
        ruleText = `${topicPrefix} 第1波 · 先用正装句(主+动+标)稳节奏破1盾`;
        iconName = 'sparkle';
        accent = '#38BDF8';
      } else if (core.bossWaveIndex === 1) {
        ruleText = `${topicPrefix} 第2波 · 动词放前面「动+主+？」倒装反问破盾！`;
        iconName = 'bolt';
        accent = '#FACC15';
      } else if (core.bossWaveIndex === 2) {
        ruleText = `${topicPrefix} 第3波 · 叠词或双标点狂轰「怕发疯」弱点！`;
        iconName = 'flame';
        accent = '#FB923C';
      } else if (topic?.id === 'friday') {
        const clockJump = Math.max(5, Math.round(core.matchDurationSec / 12));
        ruleText = `${topicPrefix} 终波 · 时钟+${clockJump}s · 标点翻倍冲刺下班`;
        iconName = 'clock';
        accent = '#FB923C';
      } else {
        ruleText = `${topicPrefix} 终波 · 3句式全开 · 冲刺破完第4盾！`;
        iconName = 'siren';
        accent = '#F59E0B';
      }
    }

    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 6 * scale);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.stroke();

    const iconR = 5 * scale;
    const gap = 5 * scale;
    const padX = 8 * scale;
    ctx.font = `800 ${this.fs(9.6, scale, 8)}px ${FONT_STACK}`;
    const rawW = ctx.measureText(ruleText).width;
    const availW = Math.max(40, rect.w - padX * 2 - iconR * 2 - gap);
    const fitScale = rawW > availW && rawW > 0 ? availW / rawW : 1;
    const totalW = iconR * 2 + gap + rawW * fitScale;
    const startX = rect.x + (rect.w - totalW) * 0.5;
    const cy = rect.y + rect.h * 0.5;

    this.drawVectorIcon(ctx, iconName, startX + iconR, cy, iconR, '#FFFFFF', accent);
    ctx.save();
    ctx.translate(startX + iconR * 2 + gap, cy + 0.5);
    if (fitScale < 1) ctx.scale(fitScale, 1);
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ruleText, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  private drawPadlockIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    bodyColor: string
  ): void {
    ctx.save();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = Math.max(1.5, r * 0.28);
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.32, r * 0.48, Math.PI, 0);
    ctx.stroke();

    this.roundRectPath(ctx, cx - r * 0.72, cy - r * 0.28, r * 1.44, r * 1.15, r * 0.25);
    ctx.fillStyle = bodyColor;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = Math.max(1.2, r * 0.2);
    ctx.stroke();

    ctx.fillStyle = COLORS.inkDark;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.22, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSentenceSlot(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    tile: SlotTile | null,
    isLocked = false,
    slotIndex = 0
  ): void {
    const { scale } = core.layout;
    ctx.save();

    if (isLocked) {
      if (core.lockedSlotShakeTimer > 0) {
        const shakeAmt =
          Math.sin(core.lockedSlotShakeTimer * 55) * 4.5 * scale * (core.lockedSlotShakeTimer / 0.28);
        ctx.translate(shakeAmt, 0);
      }
      this.roundRectPath(ctx, rect.x + 2 * scale, rect.y + 2 * scale, rect.w - 4 * scale, rect.h - 4 * scale, 7 * scale);
      ctx.fillStyle = core.lockedSlotShakeTimer > 0 ? '#27121E' : '#0D1322';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = core.lockedSlotShakeTimer > 0 ? 'rgba(244, 63, 94, 0.42)' : 'rgba(244, 63, 94, 0.22)';
      ctx.lineWidth = 3 * scale;
      for (let d = -rect.h; d < rect.w + rect.h; d += 9 * scale) {
        ctx.beginPath();
        ctx.moveTo(rect.x + d, rect.y);
        ctx.lineTo(rect.x + d - rect.h * 0.6, rect.y + rect.h);
        ctx.stroke();
      }
      ctx.restore();
      this.roundRectPath(ctx, rect.x + 2 * scale, rect.y + 2 * scale, rect.w - 4 * scale, rect.h - 4 * scale, 7 * scale);
      ctx.strokeStyle = core.lockedSlotShakeTimer > 0 ? '#F43F5E' : '#9F1239';
      ctx.lineWidth = core.lockedSlotShakeTimer > 0 ? 2.1 : 1.6;
      ctx.stroke();

      const cx = rect.x + rect.w * 0.5;
      const cy = rect.y + rect.h * 0.5;
      const canTapUnlock = core.difficulty === 'hell' && !core.hardAssistUsed && !core.isTutorialMatch;
      this.drawPadlockIcon(ctx, cx, cy - 6 * scale, 6 * scale, canTapUnlock ? '#38BDF8' : '#F43F5E');
      ctx.fillStyle = canTapUnlock ? '#7DD3FC' : '#FDA4AF';
      ctx.font = `900 ${this.fs(canTapUnlock ? 7.2 : 8, scale, 6.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(canTapUnlock ? '点此破锁' : '封锁', cx, cy + 10 * scale);
      ctx.restore();
      return;
    }

    if (!tile) {
      const incoming = core.flyingTiles.find((f) => f.targetSlotIndex === slotIndex);
      const lockPulse = incoming ? 0.55 + 0.45 * Math.sin(core.totalTime * 18) : 0;
      const beaconColor = incoming?.isKeyword ? '#FACC15' : COLORS.neonCyan;

      this.roundRectPath(ctx, rect.x + 2 * scale, rect.y + 2 * scale, rect.w - 4 * scale, rect.h - 4 * scale, 7 * scale);
      ctx.fillStyle = incoming ? '#182640' : '#141D30';
      ctx.fill();
      ctx.strokeStyle = incoming ? beaconColor : '#2A3958';
      ctx.lineWidth = incoming ? 2.0 : 1.6;
      if (incoming) {
        ctx.save();
        ctx.globalAlpha = 0.55 + lockPulse * 0.45;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.stroke();
      }

      // Ghost role watermark guide: Novice (主/动/标), Standard (主/动/标/加成/加成)
      const ghostLabels3 = ['主', '动', '标'];
      const ghostLabels5 = ['主', '动', '标', '加成', '加成'];
      const labelList = core.activeSlotCount <= 3 ? ghostLabels3 : ghostLabels5;
      const ghostText = labelList[slotIndex] ?? '';
      if (ghostText) {
        ctx.fillStyle = incoming ? beaconColor : '#33486B';
        ctx.font = `800 ${this.fs(11, scale, 9.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ghostText, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      }

      ctx.restore();
      return;
    }

    const slideX = tile.slideOffsetX ?? 0;
    const drawX = rect.x + slideX;
    const p = tile.popAnim;
    const popScale = p > 0 ? 1 + Math.sin((1 - p) * Math.PI * 2.2) * p * 0.16 : 1;
    const cx = drawX + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);

    const isFakeSlot = Boolean(tile.isFakeGold);
    const lip = 3.5 * scale;
    const rad = 8 * scale;
    this.roundRectPath(ctx, drawX, rect.y + lip, rect.w, rect.h - lip * 0.4, rad);
    ctx.fillStyle = isFakeSlot ? '#92400E' : tile.isKeyword ? '#B45309' : COLORS.kraftTileLip;
    ctx.fill();

    this.roundRectPath(ctx, drawX, rect.y, rect.w, rect.h - lip, rad);
    ctx.fillStyle = isFakeSlot ? '#FCD34D' : tile.isKeyword ? '#FDE047' : COLORS.kraftTileTop;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = isFakeSlot ? '#D97706' : tile.isKeyword ? '#EAB308' : COLORS.kraftTileBot;
    ctx.fillRect(drawX, rect.y + (rect.h - lip) * 0.72, rect.w, (rect.h - lip) * 0.28);
    ctx.fillRect(drawX + rect.w - 4 * scale, rect.y, 4 * scale, rect.h - lip);
    if (isFakeSlot) {
      ctx.strokeStyle = 'rgba(159, 18, 57, 0.65)';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(drawX + rect.w * 0.68, rect.y + 1 * scale);
      ctx.lineTo(drawX + rect.w * 0.56, rect.y + (rect.h - lip) * 0.26);
      ctx.lineTo(drawX + rect.w * 0.72, rect.y + (rect.h - lip) * 0.44);
      ctx.lineTo(drawX + rect.w * 0.58, rect.y + (rect.h - lip) * 0.66);
      ctx.stroke();
    } else {
      this.drawKraftGrain(ctx, drawX, rect.y, rect.w, rect.h - lip, tile.text.charCodeAt(0) || 19, scale);
    }
    ctx.restore();

    this.roundRectPath(ctx, drawX, rect.y, rect.w, rect.h - lip, rad);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    if (isFakeSlot || tile.isKeyword) {
      ctx.strokeStyle = isFakeSlot ? '#E11D48' : '#F59E0B';
      ctx.lineWidth = isFakeSlot ? 1.6 : 1.3;
      ctx.stroke();
    }

    const fontPx = this.fs(tile.text.length >= 3 ? 11 : tile.text.length === 2 ? 12.5 : 15, scale, 10);
    ctx.fillStyle = isFakeSlot ? '#7F1D1D' : tile.isKeyword ? '#451A03' : '#1E1B18';
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.text, cx, rect.y + (rect.h - lip) * 0.41);

    this.drawPosMicroTag(ctx, tile.posTag, cx, rect.y + rect.h - lip - 1.5 * scale, rect.w - 6 * scale, scale);

    if (isFakeSlot) {
      this.drawVectorIcon(ctx, 'warning', drawX + rect.w - 6.5 * scale, rect.y + 6.5 * scale, 4.0 * scale, '#E11D48', '#FEF08A');
    } else if (tile.isKeyword) {
      this.drawVectorIcon(ctx, 'sparkle', drawX + rect.w - 6.5 * scale, rect.y + 6.5 * scale, 4.2 * scale, '#FFFFFF', '#FDE047');
    }

    ctx.restore();
  }

  private drawFireButton(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    core.uiButtons.push({
      id: 'fire_btn',
      rect,
      action: () => core.fireSentence(),
    });

    const hasWords = core.sentenceSlots.some((t) => t !== null && !t.isPunct);
    let isFull = true;
    for (let i = 0; i < core.activeSlotCount; i++) {
      if (i !== core.lockedSlotIndex && !core.sentenceSlots[i]) {
        isFull = false;
        break;
      }
    }
    const pressed = core.pressedButtonId === 'fire_btn';
    const pressOffset = pressed ? 3 * scale : 0;
    const breathe = hasWords ? 1 + Math.sin(core.totalTime * 7) * 0.028 : 1;

    ctx.save();
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(breathe, breathe);
    ctx.translate(-cx, -cy);

    // Dark recessed outer bezel (distinct luminance from bright kraft word tiles)
    this.roundRectPath(ctx, rect.x - 4 * scale, rect.y + 3 * scale, rect.w + 8 * scale, rect.h + 4 * scale, 12 * scale);
    ctx.fillStyle = COLORS.stageBgDeep;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // 3D bottom lip
    const lipH = 6 * scale;
    this.roundRectPath(ctx, rect.x, rect.y + pressOffset + lipH, rect.w, rect.h - lipH, 10 * scale);
    ctx.fillStyle = hasWords ? COLORS.coralLip : '#351613';
    ctx.fill();

    const faceRect: Rect = {
      x: rect.x,
      y: rect.y + pressOffset,
      w: rect.w,
      h: rect.h - lipH,
    };
    this.roundRectPath(ctx, faceRect.x, faceRect.y, faceRect.w, faceRect.h, 10 * scale);
    ctx.fillStyle = hasWords ? COLORS.coralTop : '#5C241E';
    ctx.fill();

    // Single cel-shaded bottom shadow block (no glossy highlight or linear gradient)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = hasWords ? COLORS.coralBot : '#431713';
    ctx.fillRect(faceRect.x, faceRect.y + faceRect.h * 0.56, faceRect.w, faceRect.h * 0.44);
    ctx.restore();

    this.roundRectPath(ctx, faceRect.x, faceRect.y, faceRect.w, faceRect.h, 10 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    const isTutFireStep = core.tutorialStep === 3 || core.tutorialStep === 6;
    if (isTutFireStep || isFull || core.activeComboMatch) {
      const rimPulse = 0.5 + 0.5 * Math.sin(core.totalTime * 8);
      ctx.strokeStyle = isTutFireStep ? COLORS.neonCyan : rimPulse > 0.4 ? '#FEF08A' : COLORS.neonCyan;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (isTutFireStep) {
      const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 10);
      ctx.save();
      ctx.strokeStyle = pulse > 0.5 ? COLORS.neonCyan : '#FDE047';
      ctx.lineWidth = 1.8 * scale;
      this.roundRectPath(ctx, rect.x - 4 * scale, rect.y - 4 * scale + pressOffset, rect.w + 8 * scale, rect.h + 8 * scale, 13 * scale);
      ctx.stroke();
      ctx.restore();
    }

    if (hasWords) {
      this.drawIconTextRow(
        ctx,
        'burst',
        '甩回去！',
        faceRect.x + faceRect.w * 0.5,
        faceRect.y + faceRect.h * 0.5 + 1,
        8.5 * scale,
        7 * scale,
        '#FEF9C3',
        '#FEF08A',
        COLORS.inkDark,
        3.5
      );
    } else {
      ctx.font = `900 ${this.fs(20, scale, 15)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('甩回去！', faceRect.x + faceRect.w * 0.5, faceRect.y + faceRect.h * 0.5 + 1);
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('甩回去！', faceRect.x + faceRect.w * 0.5, faceRect.y + faceRect.h * 0.5 + 1);
    }

    ctx.restore();
  }

  // =========================================================================
  // FLYING TILES, PROJECTILES, PARTICLES, CALLOUTS & TOAST
  // =========================================================================
  private drawFlyingTiles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const f of core.flyingTiles) {
      const t = Math.min(1, f.progress);
      const easeU = (val: number) =>
        val < 0.5 ? 4 * val * val * val : 1 - Math.pow(-2 * val + 2, 3) / 2;
      const cx = f.ctrlX ?? f.hoverX ?? (f.fromX + f.toX) * 0.5;
      const cy = f.ctrlY ?? f.hoverY ?? Math.max(f.fromY + 26 * scale, (f.fromY + f.toY) * 0.52);

      const evalQuad = (u: number) => {
        const inv = 1 - u;
        return {
          x: inv * inv * f.fromX + 2 * inv * u * cx + u * u * f.toX,
          y: inv * inv * f.fromY + 2 * inv * u * cy + u * u * f.toY,
        };
      };

      const u = easeU(t);
      const pos = evalQuad(u);
      const x = pos.x;
      const y = pos.y;
      const tileScale = 1 + Math.sin(u * Math.PI) * 0.24;
      const bankRot = Math.sin(u * Math.PI) * Math.max(-0.18, Math.min(0.18, (f.toX - f.fromX) * 0.0011));

      const w = Math.max(36 * scale, f.text.length * 14 * scale + 14 * scale);
      const h = 36 * scale;

      ctx.save();
      // 1. Subtle magnetic target lock-on line from flying tile straight to slot
      ctx.globalAlpha = 0.26 * (1 - u * 0.4);
      ctx.strokeStyle = f.isKeyword ? '#FDE047' : COLORS.neonCyan;
      ctx.lineWidth = 1.6 * scale;
      ctx.setLineDash([4 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(f.toX, f.toY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Smooth tapered quadratic Bezier energy ribbon from origin -> current tile
      ctx.globalAlpha = 0.48;
      ctx.strokeStyle = f.isKeyword ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = (4.2 * (1 - u * 0.25)) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.fromX, f.fromY);
      const subSteps = 6;
      for (let s = 1; s <= subSteps; s++) {
        const pt = evalQuad((u * s) / subSteps);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // 3. Two translucent ghost afterimages trailing along the Bezier curve
      for (let g = 2; g >= 1; g--) {
        const gt = Math.max(0, t - g * 0.075);
        if (gt <= 0.01) continue;
        const gu = easeU(gt);
        const gPos = evalQuad(gu);
        const gScale = 1 + Math.sin(gu * Math.PI) * 0.2;
        ctx.save();
        ctx.globalAlpha = g === 1 ? 0.28 : 0.14;
        ctx.translate(gPos.x, gPos.y);
        ctx.scale(gScale, gScale);
        this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 7 * scale);
        ctx.fillStyle = f.isKeyword ? '#FDE047' : COLORS.neonCyan;
        ctx.fill();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      if (bankRot !== 0) ctx.rotate(bankRot);
      ctx.scale(tileScale, tileScale);

      // Crisp luminous rim during flight
      ctx.save();
      ctx.strokeStyle = f.isKeyword ? '#FACC15' : COLORS.neonCyan;
      ctx.lineWidth = 1.6;
      this.roundRectPath(ctx, -w * 0.5 - 3 * scale, -h * 0.5 - 3 * scale, w + 6 * scale, h + 6 * scale, 9 * scale);
      ctx.stroke();
      ctx.restore();

      this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 7 * scale);
      ctx.fillStyle = f.isKeyword ? '#FDE047' : COLORS.kraftTileTop;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = f.isKeyword ? '#EAB308' : COLORS.kraftTileBot;
      ctx.fillRect(-w * 0.5, h * 0.2, w, h * 0.3);
      this.drawKraftGrain(ctx, -w * 0.5, -h * 0.5, w, h, f.text.charCodeAt(0) || 7, scale);
      ctx.restore();

      this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 7 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      ctx.fillStyle = '#1E1B18';
      ctx.font = `900 ${this.fs(13, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, 0, -4 * scale);

      this.drawPosMicroTag(ctx, f.posTag, 0, h * 0.5 - 2 * scale, w - 6 * scale, scale);
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const p of core.projectiles) {
      const t = Math.min(1, p.progress);
      const ease = 1 - Math.pow(1 - t, 2);
      const x = p.x + (p.targetX - p.x) * ease;
      const y = p.y + (p.targetY - p.y) * ease;

      ctx.save();
      if (p.isBigPoster) {
        // 巨幅大字报 (Giant Comic Kraft Poster) slamming toward Boss!
        const posterScale = 0.85 + Math.sin(t * Math.PI) * 0.45 + ease * 0.25;
        ctx.strokeStyle = p.hitWeakness ? COLORS.neonMagenta : '#FACC15';
        ctx.lineWidth = 14 * scale;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(
          p.x + (p.targetX - p.x) * Math.max(0, ease - 0.32),
          p.y + (p.targetY - p.y) * Math.max(0, ease - 0.32)
        );
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.translate(x, y);
        ctx.scale(posterScale, posterScale);
        ctx.rotate((1 - ease) * -0.14);

        const comboTitle = p.hitWeakness ? `破盾暴击 · ${p.formulaTitle}` : p.formulaTitle;
        ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
        const textW = ctx.measureText(p.text).width;
        const cardW = Math.max(122 * scale, textW + 34 * scale);
        const cardH = 54 * scale;

        // Flat offset shadow + warm kraft poster sheet
        ctx.fillStyle = '#0B111E';
        this.roundRectPath(ctx, -cardW * 0.5 + 4 * scale, -cardH * 0.5 + 5 * scale, cardW, cardH, 8 * scale);
        ctx.fill();

        this.roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 8 * scale);
        ctx.fillStyle = COLORS.kraftTileTop;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = COLORS.kraftTileBot;
        ctx.fillRect(-cardW * 0.5, cardH * 0.25, cardW, cardH * 0.25);
        this.drawKraftGrain(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, p.text.charCodeAt(0) || 29, scale);
        ctx.restore();

        this.roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 8 * scale);
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = OUTER_STROKE_W;
        ctx.stroke();

        // Inner double-line poster border
        this.roundRectPath(ctx, -cardW * 0.5 + 4 * scale, -cardH * 0.5 + 4 * scale, cardW - 8 * scale, cardH - 8 * scale, 5 * scale);
        ctx.strokeStyle = '#C93B2B';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Top red stamp bar
        ctx.fillStyle = p.hitWeakness ? '#C93B2B' : p.color;
        ctx.fillRect(-cardW * 0.5 + 6 * scale, -cardH * 0.5 + 5 * scale, cardW - 12 * scale, 13 * scale);
        ctx.fillStyle = '#FEF08A';
        ctx.font = `900 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(comboTitle, 0, -cardH * 0.5 + 11.5 * scale);

        // Bold giant Big-Poster quote text
        ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.strokeText(p.text, 0, 8 * scale);
        ctx.fillStyle = '#991B1B';
        ctx.fillText(p.text, 0, 8 * scale);
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = (p.isCrit ? 10 : 6) * scale;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(
          p.x + (p.targetX - p.x) * Math.max(0, ease - 0.25),
          p.y + (p.targetY - p.y) * Math.max(0, ease - 0.25)
        );
        ctx.stroke();

        const combo = p.comboMatch;
        const isSpecialCombo = Boolean(combo && combo.kind !== 'normal_counter');
        ctx.globalAlpha = 1;
        ctx.font = `900 ${this.fs(p.isCrit ? 16 : 14, scale, 12)}px ${FONT_STACK}`;
        const pillW = Math.max(76 * scale, ctx.measureText(p.text).width + 24 * scale);
        const pillH = 30 * scale;

        // Flat offset shadow + matte capsule (zero shadowBlur)
        this.roundRectPath(ctx, x - pillW * 0.5 + 2 * scale, y - pillH * 0.5 + 3 * scale, pillW, pillH, 9 * scale);
        ctx.fillStyle = '#0B111E';
        ctx.fill();

        this.roundRectPath(ctx, x - pillW * 0.5, y - pillH * 0.5, pillW, pillH, 9 * scale);
        ctx.fillStyle = isSpecialCombo && combo ? combo.color : p.isCrit ? COLORS.coralTop : '#14695A';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = OUTER_STROKE_W;
        ctx.stroke();
        if (isSpecialCombo) {
          ctx.strokeStyle = COLORS.neonCyan;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, x, y);
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const pt of core.particles) {
      const p = Math.min(1, pt.life / pt.maxLife);
      const alpha = Math.max(0, 1 - p);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);

      if (pt.kind === 'ring') {
        const ease = 1 - Math.pow(1 - p, 2);
        const maxR = pt.maxRadius ?? 70 * scale;
        const r = pt.size + (maxR - pt.size) * ease;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, (5 * (1 - p)) * scale);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'glitch_bar') {
        const w = pt.size * 3.6 * (1 - p * 0.25);
        const h = Math.max(2.5, pt.size * 0.45);
        if (pt.secondaryColor) {
          ctx.fillStyle = pt.secondaryColor;
          ctx.fillRect(-w * 0.5 + 4 * scale, -h * 0.5 + 1.5 * scale, w, h);
        }
        ctx.fillStyle = pt.color;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      } else if (pt.kind === 'hex_shard') {
        ctx.rotate(pt.rotation);
        const r = pt.size * (1 - p * 0.2);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const hx = Math.cos(ang) * r;
          const hy = Math.sin(ang) * r;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = pt.secondaryColor ?? 'rgba(0, 245, 212, 0.28)';
        ctx.fill();
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.6 * scale;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 0.9 * scale;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -r * 0.25);
        ctx.lineTo(r * 0.2, -r * 0.5);
        ctx.stroke();
      } else if (pt.kind === 'cyber_arc') {
        ctx.rotate(pt.rotation);
        const len = pt.size * 2.5;
        const zig = pt.size * 0.42;
        const traceBolt = () => {
          ctx.beginPath();
          ctx.moveTo(-len * 0.5, 0);
          ctx.lineTo(-len * 0.16, -zig);
          ctx.lineTo(len * 0.12, zig * 0.85);
          ctx.lineTo(len * 0.34, -zig * 0.55);
          ctx.lineTo(len * 0.5, 0);
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        traceBolt();
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4 * scale;
        ctx.stroke();
        traceBolt();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6 * scale;
        ctx.stroke();
      } else if (pt.kind === 'text') {
        ctx.font = `900 ${this.fs(pt.size, scale, 9)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 3;
        const txt = pt.text ?? 'ERR';
        ctx.strokeText(txt, 0, 0);
        ctx.fillStyle = pt.color;
        ctx.fillText(txt, 0, 0);
      } else if (pt.kind === 'mote') {
        const r = pt.size * (1 - p * 0.35);
        ctx.save();
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.25);
        ctx.lineTo(r * 1.25, 0);
        ctx.lineTo(0, r * 1.25);
        ctx.lineTo(-r * 1.25, 0);
        ctx.closePath();
        ctx.fill();

        if (pt.secondaryColor) {
          ctx.fillStyle = pt.secondaryColor;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        if (pt.kind === 'shard') {
          ctx.beginPath();
          ctx.moveTo(-pt.size, 0);
          ctx.lineTo(0, -pt.size * 0.75);
          ctx.lineTo(pt.size, 0);
          ctx.lineTo(0, pt.size * 0.75);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
        }
      }
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    const maxRowW = Math.max(120 * scale, stage.w - 24 * scale);
    for (const c of core.callouts) {
      const alpha = Math.max(0, 1 - Math.pow(c.life / c.maxLife, 1.8));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textBaseline = 'middle';

      const mainSize = this.fs(c.isCrit ? 19 : 14, scale, 12);
      ctx.font = `900 ${mainSize}px ${FONT_STACK}`;
      const iconR = c.icon ? mainSize * 0.44 : 0;
      const gap = c.icon ? 5 * scale : 0;
      const mainRawW = ctx.measureText(c.text).width + (c.icon ? iconR * 2 + gap : 0);
      const mainFit = mainRawW > maxRowW ? maxRowW / mainRawW : 1;
      const clampedW = Math.min(maxRowW, mainRawW);
      const anchorX = Math.max(
        stage.x + clampedW * 0.5 + 10 * scale,
        Math.min(stage.x + stage.w - clampedW * 0.5 - 10 * scale, c.x)
      );

      ctx.save();
      ctx.translate(anchorX, c.y);
      if (mainFit < 1) ctx.scale(mainFit, mainFit);
      if (c.icon) {
        this.drawIconTextRow(
          ctx,
          c.icon,
          c.text,
          0,
          0,
          iconR,
          gap,
          c.color,
          '#FFFFFF',
          COLORS.inkDark,
          4
        );
      } else {
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = COLORS.inkDark;
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
      }
      ctx.restore();

      let nextY = c.y + mainSize * 0.92;
      if (c.subtext) {
        ctx.font = `800 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
        const subW = ctx.measureText(c.subtext).width;
        const subFit = subW > maxRowW ? maxRowW / subW : 1;
        ctx.save();
        ctx.translate(anchorX, nextY);
        if (subFit < 1) ctx.scale(subFit, 1);
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = COLORS.inkDark;
        ctx.strokeText(c.subtext, 0, 0);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(c.subtext, 0, 0);
        ctx.restore();
        nextY += 15 * scale;
      }

      // Secondary compact numeric badge (low visual weight so semantic quote stays protagonist)
      if (c.badgeText) {
        ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${MONO_STACK}`;
        const bTextW = ctx.measureText(c.badgeText).width;
        const bw = bTextW + 12 * scale;
        const bh = 13.5 * scale;
        const bx = anchorX - bw * 0.5;
        const by = nextY - bh * 0.5;
        this.roundRectPath(ctx, bx, by, bw, bh, 4 * scale);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = c.isCrit ? '#FDE68A' : '#CBD5E1';
        ctx.textAlign = 'center';
        ctx.fillText(c.badgeText, anchorX, nextY + 0.5);
      }

      ctx.restore();
    }
  }

  private drawHitStopComicFreeze(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale, topZoneRect } = core.layout;
    const fx = core.hitStopPos?.x ?? (stage.x + stage.w * 0.5);
    const fy = core.hitStopPos?.y ?? (topZoneRect.y + topZoneRect.h * 0.55);

    ctx.save();
    // 1. Semi-translucent ink manga overlay with dark focus
    ctx.fillStyle = 'rgba(10, 15, 26, 0.72)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    // 2. High-contrast comic action speedlines converging to hit target
    const lineCount = 24;
    const maxR = Math.max(stage.w, stage.h) * 0.9;
    ctx.fillStyle = '#050811';
    for (let i = 0; i < lineCount; i++) {
      const ang = (i / lineCount) * Math.PI * 2;
      const innerR = 36 * scale + ((i * 17) % 24) * scale;
      const spread = 0.048;
      ctx.beginPath();
      ctx.moveTo(fx + Math.cos(ang - spread) * maxR, fy + Math.sin(ang - spread) * maxR);
      ctx.lineTo(fx + Math.cos(ang + spread) * maxR, fy + Math.sin(ang + spread) * maxR);
      ctx.lineTo(fx + Math.cos(ang) * innerR, fy + Math.sin(ang) * innerR);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Sharp white impact lines
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2 * scale;
    for (let i = 0; i < 12; i++) {
      const ang = ((i * 2 + 1) / lineCount) * Math.PI * 2;
      const r1 = 28 * scale;
      const r2 = 92 * scale;
      ctx.beginPath();
      ctx.moveTo(fx + Math.cos(ang) * r1, fy + Math.sin(ang) * r1);
      ctx.lineTo(fx + Math.cos(ang) * r2, fy + Math.sin(ang) * r2);
      ctx.stroke();
    }

    // 4. Center comic freeze card: Player's actual counter quote + Boss's flustered stammer
    const badgeW = Math.min(stage.w - 26 * scale, 298 * scale);
    const badgeH = 66 * scale;
    const by = Math.max(stage.y + 68 * scale, Math.min(stage.y + stage.h - 124 * scale, fy - badgeH * 0.5));
    const bx = stage.x + (stage.w - badgeW) * 0.5;

    this.roundRectPath(ctx, bx + 3 * scale, by + 4 * scale, badgeW, badgeH, 10 * scale);
    ctx.fillStyle = '#000000';
    ctx.fill();

    this.roundRectPath(ctx, bx, by, badgeW, badgeH, 10 * scale);
    const isWeak = core.hitStopType === 'weakness';
    const isBig = core.hitStopType === 'big_poster';
    ctx.fillStyle = isWeak ? '#0E4E43' : isBig ? '#831843' : '#78350F';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = isWeak ? COLORS.neonCyan : isBig ? COLORS.neonMagenta : '#FDE047';
    ctx.lineWidth = 1.8 * scale;
    ctx.stroke();

    const quoteMain = core.hitStopQuote
      ? `「${core.hitStopQuote}」`
      : isWeak
      ? '弱点直击 · 解释权反转！'
      : '解释权反转！';
    const iconKind = isWeak ? 'burst' : isBig ? 'bolt' : 'flame';
    const mainFontPx = this.fs(16.5, scale, 13);
    ctx.font = `900 ${mainFontPx}px ${FONT_STACK}`;
    const iconR = 7 * scale;
    const iconGap = 6 * scale;
    const availMainW = badgeW - 22 * scale;
    const rawMainW = ctx.measureText(quoteMain).width + iconR * 2 + iconGap;
    const mainFit = rawMainW > availMainW ? availMainW / rawMainW : 1;

    ctx.save();
    ctx.translate(bx + badgeW * 0.5, by + 23 * scale);
    if (mainFit < 1) ctx.scale(mainFit, mainFit);
    this.drawIconTextRow(
      ctx,
      iconKind,
      quoteMain,
      0,
      0,
      iconR,
      iconGap,
      isWeak ? '#FEF08A' : isBig ? '#FBCFE8' : '#FEF9C3',
      isWeak ? COLORS.neonCyan : isBig ? COLORS.neonMagenta : '#FDE047',
      COLORS.inkDark,
      3.5
    );
    ctx.restore();

    const bossLineRaw = core.hitStopBossLine || '你、你别过来…怎么话反过来了？！';
    const bossReaction = `${core.bossName}：“${bossLineRaw}”`;
    ctx.font = `800 ${this.fs(10.5, scale, 8.8)}px ${FONT_STACK}`;
    const availSubW = badgeW - 22 * scale;
    const rawSubW = ctx.measureText(bossReaction).width;
    const subFit = rawSubW > availSubW ? availSubW / rawSubW : 1;
    ctx.save();
    ctx.translate(bx + badgeW * 0.5, by + 47 * scale);
    if (subFit < 1) ctx.scale(subFit, 1);
    ctx.fillStyle = '#E0F2FE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bossReaction, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  private drawCyberGlitchOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { topZoneRect, arenaRect, stage, scale } = core.layout;
    const t = core.totalTime;
    const intensity =
      core.state === 'SHIELD_BREAK' ? 0.92 : Math.min(1, core.cyberGlitchTimer * 1.45);
    if (intensity <= 0.02) return;

    ctx.save();

    // 1. Crisp thin horizontal neon accent ticks (without covering Boss face or text)
    const barCount = core.state === 'SHIELD_BREAK' ? 6 : 4;
    for (let i = 0; i < barCount; i++) {
      const seed = Math.sin(t * 72 + i * 27.3);
      const ySeed = (Math.sin(t * 44 + i * 13.9) + 1) * 0.5;
      const by = arenaRect.y + ySeed * (arenaRect.h * 0.42);
      const bw = stage.w * (0.12 + Math.abs(seed) * 0.24);
      const bx = stage.x + ((seed + 1) * 0.5) * (stage.w - bw);
      const bh = 2 * scale;

      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(0, 245, 212, ${0.42 * intensity})`
          : `rgba(255, 42, 133, ${0.42 * intensity})`;
      ctx.fillRect(bx, by, bw, bh);
    }

    // 2. Crisp thin neon border pulse during SHIELD_BREAK
    if (core.state === 'SHIELD_BREAK') {
      const edgeAlpha = 0.45 + 0.35 * Math.sin(t * 28);
      ctx.strokeStyle = `rgba(0, 245, 212, ${edgeAlpha})`;
      ctx.lineWidth = 2 * scale;
      ctx.strokeRect(stage.x + 2 * scale, stage.y + 2 * scale, stage.w - 4 * scale, stage.h - 4 * scale);
    }

    ctx.restore();
  }

  private drawShieldBreakBanner(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const cx = arenaRect.x + arenaRect.w * 0.5;
    const cy = arenaRect.y + arenaRect.h * 0.38;
    const pulse = 1 + Math.sin(core.totalTime * 18) * 0.035;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    const bw = Math.min(arenaRect.w - 28 * scale, 280 * scale);
    const bh = 74 * scale;
    const left = -bw * 0.5;
    const top = -bh * 0.5;

    // Flat drop offset + matte dark slate terminal box (zero gradient sweep)
    this.roundRectPath(ctx, left + 3 * scale, top + 4 * scale, bw, bh, 12 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, left, top, bw, bh, 12 * scale);
    ctx.fillStyle = '#101829';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Thin neon cyan & magenta corner brackets
    const brk = 12 * scale;
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.beginPath();
    ctx.moveTo(left - 3 * scale, top + brk);
    ctx.lineTo(left - 3 * scale, top - 3 * scale);
    ctx.lineTo(left + brk, top - 3 * scale);
    ctx.moveTo(left + bw - brk, top + bh + 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + bh + 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + bh - brk);
    ctx.stroke();

    ctx.strokeStyle = COLORS.neonMagenta;
    ctx.beginPath();
    ctx.moveTo(left + bw - brk, top - 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top - 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + brk);
    ctx.moveTo(left - 3 * scale, top + bh - brk);
    ctx.lineTo(left - 3 * scale, top + bh + 3 * scale);
    ctx.lineTo(left + brk, top + bh + 3 * scale);
    ctx.stroke();

    // Crisp foreground title (zero overlapping chromatic text)
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(20, scale, 16)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'burst',
      '话术护盾已击破！',
      0,
      -11 * scale,
      9.5 * scale,
      6 * scale,
      '#FFFFFF',
      COLORS.neonCyan,
      COLORS.inkDark,
      3.2
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = core.isTutorialMatch ? '#6EE7B7' : COLORS.neonCyan;
    ctx.font = `800 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillText(
      core.isTutorialMatch ? '第1波破盾 · 即将进入第2波进阶教学' : '系统破盾 · 下一层话术护盾重载中',
      0,
      15 * scale
    );
    ctx.restore();
  }

  private drawFridayOffWorkBanner(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, arenaRect, scale } = core.layout;
    const alpha = Math.min(1, core.offWorkCelebrationTimer * 1.4);
    const cx = arenaRect.x + arenaRect.w * 0.5;
    const cy = arenaRect.y + arenaRect.h * 0.34;
    const pulse = 1 + Math.sin(core.totalTime * 16) * 0.032;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Subtle full-stage emerald/gold celebration halo
    const glow = ctx.createRadialGradient(cx, cy, 18 * scale, cx, cy, stage.w * 0.72);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
    glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.14)');
    glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    const bw = Math.min(arenaRect.w - 24 * scale, 294 * scale);
    const bh = 86 * scale;
    const left = -bw * 0.5;
    const top = -bh * 0.5;

    this.roundRectPath(ctx, left + 3 * scale, top + 4 * scale, bw, bh, 14 * scale);
    ctx.fillStyle = '#052E16';
    ctx.fill();

    this.roundRectPath(ctx, left, top, bw, bh, 14 * scale);
    ctx.fillStyle = '#064E3B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(21, scale, 16)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'clock',
      '18:00 打卡下班！',
      0,
      -14 * scale,
      9.5 * scale,
      7 * scale,
      '#FEF08A',
      '#34D399',
      COLORS.inkDark,
      3.5
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#A7F3D0';
    ctx.font = `800 ${this.fs(11, scale, 9.2)}px ${FONT_STACK}`;
    ctx.fillText('周五冲刺破盾达成 · 准时跑路拒绝加班！', 0, 17 * scale);
    ctx.restore();
  }

  private drawAhaReversalScene(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const aha = core.ahaSession;
    if (!aha) return;
    const { stage, scale } = core.layout;
    const t = aha.timer;

    // Prevent underlying HUD buttons from intercepting touches during the 2s Aha Moment
    core.uiButtons = [];

    ctx.save();
    // 1. Deep full-screen comic spotlight scrim
    ctx.fillStyle = 'rgba(7, 11, 22, 0.86)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const contentW = Math.min(stage.w - 28 * scale, 336 * scale);
    const totalStackH = 386 * scale;
    const stackTop = stage.y + Math.max(22 * scale, (stage.h - totalStackH) * 0.45);
    const cardCenterY = stackTop + 44 * scale + 64 * scale;

    // Converging manga speedlines locked on the flipping sentence card
    const lineCount = 26;
    const maxR = Math.max(stage.w, stage.h) * 0.95;
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    for (let i = 0; i < lineCount; i++) {
      const ang = (i / lineCount) * Math.PI * 2 + t * 0.14;
      const innerR = 56 * scale + ((i * 19) % 28) * scale;
      const spread = 0.044;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang - spread) * maxR, cardCenterY + Math.sin(ang - spread) * maxR);
      ctx.lineTo(cx + Math.cos(ang + spread) * maxR, cardCenterY + Math.sin(ang + spread) * maxR);
      ctx.lineTo(cx + Math.cos(ang) * innerR, cardCenterY + Math.sin(ang) * innerR);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Top Header Ribbon ("首次倒装破弱点 · 解释权反转！")
    const headP = Math.min(1, t / 0.22);
    const headEase = 1 - Math.pow(1 - headP, 3);
    const ribbonW = Math.min(contentW, 266 * scale);
    const ribbonH = 28 * scale;
    const ribbonX = cx - ribbonW * 0.5;
    const ribbonY = stackTop - (1 - headEase) * 18 * scale;

    ctx.save();
    ctx.globalAlpha = headEase;
    this.roundRectPath(ctx, ribbonX, ribbonY, ribbonW, ribbonH, 8 * scale);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = t >= 0.82 ? '#FACC15' : COLORS.neonCyan;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `900 ${this.fs(11.5, scale, 9.8)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'burst',
      t >= 0.82 ? '倒装反杀 · 解释权彻底反转！' : '首次倒装命中弱点 · 原句重构中…',
      cx,
      ribbonY + ribbonH * 0.5 + 0.5,
      5.8 * scale,
      5 * scale,
      t >= 0.82 ? '#FEF08A' : '#A7F3D0',
      t >= 0.82 ? '#FACC15' : COLORS.neonCyan,
      COLORS.inkDark,
      2.2
    );
    ctx.restore();

    // 3. Central In-Place Flipping Sentence Card (0..0.62s Original -> 0.62..1.02s 3D Flip -> Reversed Counter)
    const cardW = contentW;
    const cardH = 128 * scale;
    const cardX = cx - cardW * 0.5;
    const cardY = stackTop + 44 * scale;

    const flipStart = 0.62;
    const flipDur = 0.40;
    const flipP = Math.max(0, Math.min(1, (t - flipStart) / flipDur));
    const flipEase = flipP < 0.5 ? 2 * flipP * flipP : 1 - Math.pow(-2 * flipP + 2, 2) / 2;
    const showReversed = flipEase >= 0.5;
    const rawScaleY = Math.cos(flipEase * Math.PI);
    const renderScaleY = Math.max(0.06, Math.abs(rawScaleY));
    const entryScale = t < 0.24 ? 0.78 + 0.22 * (1 - Math.pow(1 - t / 0.24, 3)) : 1;

    ctx.save();
    ctx.translate(cx, cardY + cardH * 0.5);
    ctx.scale(entryScale, entryScale * renderScaleY);
    ctx.translate(-cx, -(cardY + cardH * 0.5));

    // Drop shadow
    this.roundRectPath(ctx, cardX + 3 * scale, cardY + 5 * scale, cardW, cardH, 14 * scale);
    ctx.fillStyle = '#04070E';
    ctx.fill();

    if (!showReversed) {
      // FRONT FACE: Original Boss sentence with cut-runs highlighted
      this.roundRectPath(ctx, cardX, cardY, cardW, cardH, 14 * scale);
      ctx.fillStyle = COLORS.kraftTileTop;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.kraftTileBot;
      ctx.fillRect(cardX, cardY + cardH - 10 * scale, cardW, 10 * scale);
      this.drawKraftGrain(ctx, cardX, cardY, cardW, cardH, 89, scale);
      ctx.restore();

      this.roundRectPath(ctx, cardX, cardY, cardW, cardH, 14 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7C2D12';
      ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.fillText(`${aha.bossName}原话 · 原本的语序`, cx, cardY + 22 * scale);

      // Render original sentence with kept words highlighted & junk struck through
      const runs = computeQuoteCutRuns(aha.sourceSentence, aha.counterSentence);
      const quoteFontSize = this.fs(16.5, scale, 13);
      ctx.font = `900 ${quoteFontSize}px ${FONT_STACK}`;
      const maxLineW = cardW - 28 * scale;
      let totalRunW = 0;
      const runWidths = runs.map((r) => {
        const w = ctx.measureText(r.text).width + (r.kept ? 6 * scale : 0);
        totalRunW += w;
        return w;
      });
      const fitScale = totalRunW > maxLineW ? maxLineW / totalRunW : 1;

      ctx.save();
      ctx.translate(cx, cardY + 66 * scale);
      if (fitScale < 1) ctx.scale(fitScale, 1);
      let drawX = -totalRunW * 0.5;
      for (let i = 0; i < runs.length; i++) {
        const r = runs[i];
        const rw = runWidths[i];
        if (r.kept) {
          this.roundRectPath(
            ctx,
            drawX + 1 * scale,
            -quoteFontSize * 0.72,
            rw - 2 * scale,
            quoteFontSize * 1.44,
            5 * scale
          );
          ctx.fillStyle = '#FEF08A';
          ctx.fill();
          ctx.strokeStyle = '#C93B2B';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#7F1D1D';
          ctx.textAlign = 'center';
          ctx.fillText(r.text, drawX + rw * 0.5, 0.5);
        } else {
          ctx.fillStyle = 'rgba(71, 85, 105, 0.62)';
          ctx.textAlign = 'center';
          ctx.fillText(r.text, drawX + rw * 0.5, 0.5);

          // Red ink slash strike-through over discarded filler
          const slashProgress = Math.min(1, Math.max(0, (t - 0.16) / 0.28));
          if (slashProgress > 0) {
            ctx.strokeStyle = '#DC2626';
            ctx.lineWidth = 2.2 * scale;
            ctx.beginPath();
            ctx.moveTo(drawX + 2, 2 * scale);
            ctx.lineTo(drawX + 2 + (rw - 4) * slashProgress, -2 * scale);
            ctx.stroke();
          }
        }
        drawX += rw;
      }
      ctx.restore();

      ctx.fillStyle = '#92400E';
      ctx.font = `800 ${this.fs(9.8, scale, 8.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('提取关键原字 · 准备调换词序反杀！', cx, cardY + cardH - 21 * scale);
    } else {
      // BACK FACE: Flipped Crimson-Gold Inverted Counter-Attack Card
      this.roundRectPath(ctx, cardX, cardY, cardW, cardH, 14 * scale);
      ctx.fillStyle = COLORS.coralTop;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.coralBot;
      ctx.fillRect(cardX, cardY + cardH * 0.58, cardW, cardH * 0.42);
      ctx.restore();

      this.roundRectPath(ctx, cardX, cardY, cardW, cardH, 14 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.fillText('词序原地翻转 · 反诘倒装反杀！', cx, cardY + 20 * scale);

      // Draw flipped reversed tokens as chunky tactile tiles with procedural swap arrows between them
      const toks = aha.counterTokens;
      const count = Math.max(1, toks.length);
      const arrowW = count > 1 ? 14 * scale : 0;
      const maxTileW = Math.min(44 * scale, (cardW - 30 * scale - (count - 1) * arrowW) / count);
      const tileH = 44 * scale;
      const totalRowW = count * maxTileW + (count - 1) * arrowW;
      const startTileX = cx - totalRowW * 0.5;
      const tileY = cardY + 36 * scale;
      const settleP = Math.min(1, Math.max(0, (t - 0.82) / 0.24));
      const swapSwing = (1 - settleP) * 10 * scale;

      for (let i = 0; i < count; i++) {
        const tk = toks[i];
        const dir = i % 2 === 0 ? -1 : 1;
        const tx = startTileX + i * (maxTileW + arrowW) + dir * swapSwing;
        const ty = tileY;

        this.roundRectPath(ctx, tx, ty + 3 * scale, maxTileW, tileH, 8 * scale);
        ctx.fillStyle = '#450A0A';
        ctx.fill();

        this.roundRectPath(ctx, tx, ty, maxTileW, tileH, 8 * scale);
        ctx.fillStyle = tk.isKeyword
          ? '#FEF08A'
          : tk.posTag === 'SUB'
          ? '#DBEAFE'
          : tk.posTag === 'VERB'
          ? '#FFEDD5'
          : '#F3E8FF';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        const posBadgeColor =
          tk.posTag === 'SUB' ? '#1D4ED8' : tk.posTag === 'VERB' ? '#C2410C' : '#7E22CE';
        ctx.fillStyle = posBadgeColor;
        ctx.font = `900 ${this.fs(7.2, scale, 6.4)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          tk.posTag === 'SUB' ? '主' : tk.posTag === 'VERB' ? '动' : '标',
          tx + maxTileW * 0.5,
          ty + 9.5 * scale
        );

        ctx.fillStyle = COLORS.inkDark;
        ctx.font = `900 ${this.fs(19, scale, 15)}px ${FONT_STACK}`;
        ctx.fillText(tk.text, tx + maxTileW * 0.5, ty + 27 * scale);

        // Procedural bidirectional swap arrow between adjacent reversed tiles
        if (i < count - 1) {
          const ax = startTileX + (i + 1) * maxTileW + i * arrowW + arrowW * 0.5;
          const ay = ty + tileH * 0.5;
          const hw = 4.2 * scale;
          ctx.save();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.6 * scale;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          // Upper right-pointing arrow
          ctx.beginPath();
          ctx.moveTo(ax - hw, ay - 3 * scale);
          ctx.lineTo(ax + hw, ay - 3 * scale);
          ctx.lineTo(ax + hw - 2.6 * scale, ay - 5.4 * scale);
          ctx.stroke();
          // Lower left-pointing arrow
          ctx.beginPath();
          ctx.moveTo(ax + hw, ay + 3 * scale);
          ctx.lineTo(ax - hw, ay + 3 * scale);
          ctx.lineTo(ax - hw + 2.6 * scale, ay + 5.4 * scale);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Subtle original quote comparison line at bottom of flipped card
      const srcLine = `原话：“${aha.sourceSentence}”`;
      ctx.font = `700 ${this.fs(9.2, scale, 8)}px ${FONT_STACK}`;
      const srcLineFit = this.wrapText(ctx, srcLine, cardW - 24 * scale, 1)[0] ?? srcLine;
      ctx.fillStyle = '#FECACA';
      ctx.textAlign = 'center';
      ctx.fillText(srcLineFit, cx, cardY + cardH - 18 * scale);
    }
    ctx.restore();

    // Mid-flip razor flash line at flip midpoint (t ≈ 0.82s)
    if (Math.abs(t - (flipStart + flipDur * 0.5)) < 0.12) {
      const flashAlpha = 1 - Math.abs(t - (flipStart + flipDur * 0.5)) / 0.12;
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5 * scale * flashAlpha;
      ctx.beginPath();
      ctx.moveTo(stage.x + 8 * scale, cardY + cardH * 0.5);
      ctx.lineTo(stage.x + stage.w - 8 * scale, cardY + cardH * 0.5);
      ctx.stroke();
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(stage.x + 12 * scale, cardY + cardH * 0.5 - 3 * scale);
      ctx.lineTo(stage.x + stage.w - 12 * scale, cardY + cardH * 0.5 + 3 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Slam-Down Comic Stamp ("原来顺序就是武器！") at t >= 0.92s
    if (t >= 0.92) {
      const sp = Math.min(1, (t - 0.92) / 0.20);
      const stampScale = sp < 0.7 ? 1.52 - 0.62 * (sp / 0.7) : 0.9 + 0.1 * ((sp - 0.7) / 0.3);
      const stampW = Math.min(contentW - 10 * scale, 304 * scale);
      const stampH = 54 * scale;
      const stampCy = stackTop + 186 * scale + stampH * 0.5;

      ctx.save();
      ctx.translate(cx, stampCy);
      ctx.rotate(-0.025);
      ctx.scale(stampScale, stampScale);

      this.roundRectPath(ctx, -stampW * 0.5 + 3 * scale, -stampH * 0.5 + 4 * scale, stampW, stampH, 11 * scale);
      ctx.fillStyle = '#03060C';
      ctx.fill();

      this.roundRectPath(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 11 * scale);
      ctx.fillStyle = '#141D30';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${this.fs(21, scale, 17)}px ${FONT_STACK}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('原来顺序就是武器！', 0, -7 * scale);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('原来顺序就是武器！', 0, -7 * scale);

      ctx.font = `800 ${this.fs(9.6, scale, 8.4)}px ${FONT_STACK}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.fillText('换个词序 · 把老板的派活原路甩回他脸上', 0, 15 * scale);
      ctx.restore();
    }

    // 5. Boss Self-Doubt Reaction Panel at t >= 1.28s ("你、你别过来…")
    if (t >= 1.28) {
      const bp = Math.min(1, (t - 1.28) / 0.22);
      const bEase = 1 - Math.pow(1 - bp, 3);
      const panelW = contentW;
      const panelH = 132 * scale;
      const panelX = cx - panelW * 0.5;
      const panelY = stackTop + 254 * scale + (1 - bEase) * 34 * scale;

      ctx.save();
      ctx.globalAlpha = bEase;

      this.roundRectPath(ctx, panelX + 3 * scale, panelY + 4 * scale, panelW, panelH, 13 * scale);
      ctx.fillStyle = '#04070E';
      ctx.fill();

      this.roundRectPath(ctx, panelX, panelY, panelW, panelH, 13 * scale);
      ctx.fillStyle = '#111A2B';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = COLORS.neonMagenta;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Left Boss Portrait Window (trembling in shock)
      const portPad = 8 * scale;
      const portW = Math.round(panelW * 0.36);
      const portH = panelH - portPad * 2;
      const portX = panelX + portPad;
      const portY = panelY + portPad;
      const portDeskY = portY + portH - 12 * scale;

      ctx.save();
      this.roundRectPath(ctx, portX, portY, portW, portH, 9 * scale);
      ctx.clip();

      ctx.fillStyle = COLORS.officeWall;
      ctx.fillRect(portX, portY, portW, portH);
      ctx.fillStyle = COLORS.officeWallShadow;
      ctx.fillRect(portX, portDeskY - 10 * scale, portW, 10 * scale);

      const trembleX = Math.sin(t * 62) * 2.4 * scale;
      const bossPortraitRect: Rect = {
        x: portX + trembleX,
        y: portY + 6 * scale,
        w: portW,
        h: portDeskY - portY - 4 * scale,
      };
      this.drawComicBoss(ctx, core, bossPortraitRect, portDeskY, aha.bossVisualId, 'shocked');

      // Mini desk surface
      ctx.fillStyle = COLORS.deskTop;
      ctx.fillRect(portX, portDeskY, portW, portY + portH - portDeskY);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(portX, portDeskY);
      ctx.lineTo(portX + portW, portDeskY);
      ctx.stroke();

      // Procedural blue sweat drop + floating self-doubt "?" marks around Boss
      const dropY = portY + 24 * scale + ((t * 28) % 14) * scale;
      const dropX = portX + portW - 18 * scale;
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dropX, dropY - 6 * scale);
      ctx.quadraticCurveTo(dropX + 5.2 * scale, dropY + 2 * scale, dropX, dropY + 6 * scale);
      ctx.quadraticCurveTo(dropX - 5.2 * scale, dropY + 2 * scale, dropX, dropY - 6 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = `900 ${this.fs(14, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('?', portX + 16 * scale, portY + 18 * scale + Math.sin(t * 14) * 2 * scale);
      ctx.fillStyle = '#FACC15';
      ctx.fillText('?', portX + 16 * scale, portY + 18 * scale + Math.sin(t * 14) * 2 * scale);
      ctx.restore();

      this.roundRectPath(ctx, portX, portY, portW, portH, 9 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Right Trembling Kraft Speech Bubble ("你、你别过来…怎么话反过来了？！")
      const bubX = portX + portW + 12 * scale;
      const bubY = panelY + 12 * scale;
      const bubW = panelX + panelW - bubX - 10 * scale;
      const bubH = panelH - 24 * scale;
      const br = 9 * scale;
      const bubJitterY = Math.sin(t * 48) * 1.1 * scale;

      ctx.save();
      ctx.translate(0, bubJitterY);
      ctx.beginPath();
      ctx.moveTo(bubX + br, bubY);
      ctx.lineTo(bubX + bubW - br, bubY);
      ctx.quadraticCurveTo(bubX + bubW, bubY, bubX + bubW, bubY + br);
      ctx.lineTo(bubX + bubW, bubY + bubH - br);
      ctx.quadraticCurveTo(bubX + bubW, bubY + bubH, bubX + bubW - br, bubY + bubH);
      ctx.lineTo(bubX + br, bubY + bubH);
      ctx.quadraticCurveTo(bubX, bubY + bubH, bubX, bubY + bubH - br);
      ctx.lineTo(bubX, bubY + bubH * 0.62);
      ctx.lineTo(bubX - 9 * scale, bubY + bubH * 0.5);
      ctx.lineTo(bubX, bubY + bubH * 0.38);
      ctx.lineTo(bubX, bubY + br);
      ctx.quadraticCurveTo(bubX, bubY, bubX + br, bubY);
      ctx.closePath();

      ctx.fillStyle = '#FDF6E2';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#EAD8B5';
      ctx.fillRect(bubX, bubY + bubH - 6 * scale, bubW, 6 * scale);
      this.drawKraftGrain(ctx, bubX, bubY, bubW, bubH, 107, scale);
      ctx.restore();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#B91C1C';
      ctx.font = `900 ${this.fs(9.6, scale, 8.4)}px ${FONT_STACK}`;
      ctx.fillText(`${aha.bossName}（自我怀疑中…）`, bubX + 10 * scale, bubY + 18 * scale);

      ctx.fillStyle = COLORS.inkDark;
      ctx.font = `900 ${this.fs(15, scale, 12.5)}px ${FONT_STACK}`;
      const bossLines = this.wrapText(ctx, '“你、你别过来…怎么话反过来了？！”', bubW - 18 * scale, 2);
      bossLines.forEach((ln, idx) => {
        ctx.fillText(ln, bubX + 10 * scale, bubY + 46 * scale + idx * 21 * scale);
      });

      ctx.fillStyle = '#0F766E';
      ctx.font = `800 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
      ctx.fillText('Boss 陷入怯场结巴 · 下落减速！', bubX + 10 * scale, bubY + bubH - 14 * scale);
      ctx.restore();

      ctx.restore();
    }

    ctx.restore();
  }

  private drawBossBlowoutScene(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, bossRect, stage, scale } = core.layout;
    const t = core.blowoutTimer;

    ctx.save();
    // Flat matte scrim across middle & bottom so Boss + dialogue pop crisply
    ctx.fillStyle = 'rgba(11, 17, 30, 0.72)';
    ctx.fillRect(arenaRect.x, arenaRect.y, stage.w, stage.y + stage.h - arenaRect.y);

    const cx = stage.x + stage.w * 0.5;

    // Phase 1 (0s+): Boss asks "你什么意思？" in warm kraft speech bubble
    const p1 = Math.min(1, t / 0.22);
    const s1 = 0.7 + 0.3 * (1 - Math.pow(1 - p1, 3));
    const b1W = Math.min(stage.w - 36 * scale, 260 * scale);
    const b1H = 74 * scale;
    const b1X = cx - b1W * 0.5;
    const b1Y = arenaRect.y + 24 * scale;

    ctx.save();
    ctx.translate(b1X + b1W * 0.5, b1Y + b1H * 0.5);
    ctx.scale(s1, s1);
    ctx.translate(-(b1X + b1W * 0.5), -(b1Y + b1H * 0.5));

    const rad = 14 * scale;
    ctx.beginPath();
    ctx.moveTo(b1X + rad, b1Y);
    ctx.lineTo(cx - 10 * scale, b1Y);
    ctx.lineTo(cx, b1Y - 14 * scale);
    ctx.lineTo(cx + 12 * scale, b1Y);
    ctx.lineTo(b1X + b1W - rad, b1Y);
    ctx.quadraticCurveTo(b1X + b1W, b1Y, b1X + b1W, b1Y + rad);
    ctx.lineTo(b1X + b1W, b1Y + b1H - rad);
    ctx.quadraticCurveTo(b1X + b1W, b1Y + b1H, b1X + b1W - rad, b1Y + b1H);
    ctx.lineTo(b1X + rad, b1Y + b1H);
    ctx.quadraticCurveTo(b1X, b1Y + b1H, b1X, b1Y + b1H - rad);
    ctx.lineTo(b1X, b1Y + rad);
    ctx.quadraticCurveTo(b1X, b1Y, b1X + rad, b1Y);
    ctx.closePath();

    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = COLORS.kraftTileBot;
    ctx.fillRect(b1X, b1Y + b1H - 8 * scale, b1W, 8 * scale);
    this.drawKraftGrain(ctx, b1X, b1Y, b1W, b1H, 41, scale);
    ctx.restore();

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7C2D12';
    ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
    ctx.fillText(`${core.bossName}（气急败坏）：`, cx, b1Y + 20 * scale);

    ctx.fillStyle = COLORS.inkDark;
    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    ctx.fillText('“你什么意思？”', cx, b1Y + 48 * scale);
    ctx.restore();

    // Phase 2 (1.45s+): Player throws back "字面意思。"
    if (t >= 1.45) {
      const p2 = Math.min(1, (t - 1.45) / 0.24);
      const ease2 = 1 - Math.pow(1 - p2, 3);
      const b2W = Math.min(stage.w - 32 * scale, 272 * scale);
      const b2H = 82 * scale;
      const b2X = cx - b2W * 0.5;
      const b2Y = b1Y + b1H + 26 * scale + (1 - ease2) * 80 * scale;

      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.5 * scale;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 36 * scale, b2Y + b2H + 6 * scale);
        ctx.lineTo(cx + i * 28 * scale, b2Y + b2H + 38 * scale);
        ctx.stroke();
      }

      this.roundRectPath(ctx, b2X + 3 * scale, b2Y + 5 * scale, b2W, b2H, 14 * scale);
      ctx.fillStyle = COLORS.coralLip;
      ctx.fill();

      this.roundRectPath(ctx, b2X, b2Y, b2W, b2H, 14 * scale);
      ctx.fillStyle = COLORS.coralTop;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.coralBot;
      ctx.fillRect(b2X, b2Y + b2H * 0.58, b2W, b2H * 0.42);
      ctx.restore();

      this.roundRectPath(ctx, b2X, b2Y, b2W, b2H, 14 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
      ctx.fillText('打工人 · 原封不动甩回去：', cx, b2Y + 21 * scale);

      ctx.font = `900 ${this.fs(28, scale, 22)}px ${FONT_STACK}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('“字面意思。”', cx, b2Y + 52 * scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('“字面意思。”', cx, b2Y + 52 * scale);
      ctx.restore();
    }

    // Phase 3 (2.85s+): Boss anger explosion!
    if (t >= 2.85) {
      const p3 = Math.min(1, (t - 2.85) / 0.35);
      const bx = bossRect.x + bossRect.w * 0.5;
      const by = bossRect.y + bossRect.h * 0.45;

      ctx.save();
      ctx.translate(bx, by);
      const spikes = 14;
      const outerR = (58 + Math.sin(t * 24) * 5) * scale * p3;
      const innerR = 32 * scale * p3;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / spikes + t * 0.8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(201, 59, 43, 0.55)';
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const expY = b1Y + b1H + 132 * scale;
      const expW = Math.min(stage.w - 36 * scale, 266 * scale);
      const expH = 56 * scale;
      const pulse = 1 + Math.sin(t * 22) * 0.035;

      ctx.save();
      ctx.translate(cx, expY + expH * 0.5);
      ctx.scale(pulse, pulse);
      this.roundRectPath(ctx, -expW * 0.5, -expH * 0.5, expW, expH, 12 * scale);
      ctx.fillStyle = '#7F1D1D';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.font = `900 ${this.fs(19, scale, 16)}px ${FONT_STACK}`;
      this.drawIconTextRow(ctx, 'burst', '老板怒气大爆炸！！', 0, -9 * scale, 9 * scale, 6 * scale, '#FDE047', '#EF4444', COLORS.inkDark, 3);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FECACA';
      ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
      ctx.fillText('理智归零 · CPU 烧干 · 准时下班！', 0, 14 * scale);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawToast(ctx: CanvasRenderingContext2D, core: GameCore): void {
    if (core.toastTimer <= 0 || !core.toastText) return;
    const { bottomZoneRect, stage, scale } = core.layout;
    const alpha = Math.min(1, core.toastTimer * 2.5);
    const accent =
      core.toastColor === '#1E293B' || core.toastColor === '#475569'
        ? '#38BDF8'
        : core.toastColor;

    ctx.save();
    ctx.globalAlpha = alpha;
    let fontSize = this.fs(12, scale, 10);
    ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
    const iconR = 6.5 * scale;
    const iconGap = 6 * scale;
    const iconExtra = core.toastIcon ? iconR * 2 + iconGap : 0;
    const maxToastW = stage.w - 20 * scale;
    const padX = 28 * scale;

    if (ctx.measureText(core.toastText).width + iconExtra + padX > maxToastW) {
      fontSize = this.fs(10.5, scale, 9);
      ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
    }

    const tw = Math.min(maxToastW, ctx.measureText(core.toastText).width + iconExtra + padX);
    const th = 28 * scale;
    const tx = stage.x + (stage.w - tw) * 0.5;
    const ty = bottomZoneRect.y - th - 10 * scale;

    // Flat drop offset shadow + uniform 3px #141923 outer contour + thin neon inner rim
    this.roundRectPath(ctx, tx + 2 * scale, ty + 3 * scale, tw, th, 8 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, tx, ty, tw, th, 8 * scale);
    ctx.fillStyle = '#101829';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    if (core.toastIcon) {
      this.drawIconTextRow(
        ctx,
        core.toastIcon,
        core.toastText,
        tx + tw * 0.5,
        ty + th * 0.5 + 0.5,
        iconR,
        iconGap,
        '#F8FAFC',
        accent
      );
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(core.toastText, tx + tw * 0.5, ty + th * 0.5 + 0.5);
    }
    ctx.restore();
  }

  // =========================================================================
  // PRE-MATCH 3-2-1 COUNTDOWN, PAUSE & SETTLEMENT MODALS
  // =========================================================================
  private drawCountdownOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const digit = Math.max(1, Math.min(3, Math.ceil(core.countdownTimer)));
    const frac = core.countdownTimer - Math.floor(core.countdownTimer);
    const beatFrac = frac === 0 && core.countdownTimer > 0 ? 1 : frac;
    const popScale = 1 + Math.pow(beatFrac, 2.2) * 0.45;

    const accent =
      digit === 3 ? '#38BDF8' : digit === 2 ? '#FACC15' : '#FF2A85';
    const subAccent =
      digit === 3 ? '#00F5D4' : digit === 2 ? '#FB923C' : '#FDE047';

    const cx = arenaRect.x + arenaRect.w * 0.5;
    const cy = arenaRect.y + arenaRect.h * 0.44;

    ctx.save();
    // Soft dark scrim across middle arena while keeping Top/Bottom HUD visible
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);

    // Top readiness pill inside arena
    const pillW = Math.min(arenaRect.w - 36 * scale, 224 * scale);
    const pillH = 28 * scale;
    const pillX = cx - pillW * 0.5;
    const pillY = arenaRect.y + 18 * scale;
    this.roundRectPath(ctx, pillX, pillY, pillW, pillH, 7 * scale);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const isPracticeMatch = core.lobbyMode === 'practice' || core.isTutorialMatch;
    const activeTopic = isPracticeMatch ? null : core.workplaceTopics[core.currentTopicIndex];
    const countdownPillTitle = activeTopic
      ? `${activeTopic.title} · 弱点[${core.bossWeaknessTag}]`
      : core.isTutorialMatch
      ? `新手教学 · 弱点[${core.bossWeaknessTag}]`
      : `专项练习 · 弱点[${core.bossWeaknessTag}]`;
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'bolt',
      countdownPillTitle,
      cx,
      pillY + pillH * 0.5 + 0.5,
      6 * scale,
      5 * scale,
      '#F8FAFC',
      accent,
      COLORS.inkDark
    );

    // Center Countdown Ring & Popping Digit
    const ringR = 54 * scale;
    ctx.save();
    ctx.translate(cx, cy);

    // Backdrop disc
    ctx.beginPath();
    ctx.arc(0, 0, ringR + 6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#101829';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Sweeping second progress arc
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      ringR,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + Math.PI * 2 * beatFrac,
      false
    );
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Inner dashed ring
    ctx.save();
    ctx.rotate(core.totalTime * 1.8);
    ctx.setLineDash([6 * scale, 6 * scale]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR - 11 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = subAccent;
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();
    ctx.restore();

    // Clean popping digit (3 -> 2 -> 1, zero overlapping chromatic shadow text)
    ctx.save();
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${this.fs(58, scale, 42)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.strokeText(String(digit), 0, 2 * scale);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fillText(String(digit), 0, 2 * scale);
    ctx.restore();
    ctx.restore();

    // Bottom quick-guide banner
    const guideW = Math.min(arenaRect.w - 28 * scale, 276 * scale);
    const guideH = 44 * scale;
    const guideX = cx - guideW * 0.5;
    const guideY = cy + ringR + 22 * scale;
    this.roundRectPath(ctx, guideX, guideY, guideW, guideH, 10 * scale);
    ctx.fillStyle = '#141D30';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.font = `900 ${this.fs(12, scale, 10)}px ${FONT_STACK}`;
    ctx.fillText('划切废字 · 点选好词 · 甩回去反杀！', cx, guideY + 15 * scale);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `700 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.fillText('即将开始派活，准备截断老板话术…', cx, guideY + 31 * scale);

    ctx.restore();
  }

  private drawPauseOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 17, 30, 0.82)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const showHardAssist =
      core.difficulty === 'hell' && !core.isTutorialMatch && !core.hardAssistUsed;
    const cardW = Math.min(stage.w - 36 * scale, 290 * scale);
    const cardH = (showHardAssist ? 302 : 250) * scale;
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    this.roundRectPath(ctx, cx + 3 * scale, cy + 4 * scale, cardW, cardH, 14 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 14 * scale);
    ctx.fillStyle = '#182238';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    this.drawIconTextRow(ctx, 'pause', '摸鱼暂停中', cx + cardW * 0.5, cy + 38 * scale, 9 * scale, 7 * scale, '#F8FAFC', COLORS.neonCyan, COLORS.inkDark, 3);

    const btnW = cardW - 44 * scale;
    const btnH = 42 * scale;
    const stepY = 52 * scale;
    let nextY = cy + 74 * scale;
    const resumeRect: Rect = { x: cx + 22 * scale, y: nextY, w: btnW, h: btnH };
    nextY += stepY;

    const inGuidedTutorial = core.isTutorialMatch && core.tutorialStep > 0;
    this.drawModalButton(
      ctx,
      core,
      resumeRect,
      'pause_resume',
      inGuidedTutorial ? '继续新手教学' : '继续反杀老板',
      COLORS.coralTop,
      '#FEF9C3',
      () => core.togglePause()
    );

    if (showHardAssist) {
      const adRect: Rect = { x: cx + 22 * scale, y: nextY, w: btnW, h: btnH };
      nextY += stepY;
      this.drawModalButton(
        ctx,
        core,
        adRect,
        'pause_hard_ad',
        '激励破锁 · 识破弱点',
        '#14695A',
        '#FEF08A',
        () => core.triggerRewardedAd('hard_intel_unlock'),
        'ad_video'
      );
    }

    const restartRect: Rect = { x: cx + 22 * scale, y: nextY, w: btnW, h: btnH };
    nextY += stepY;
    const lobbyRect: Rect = { x: cx + 22 * scale, y: nextY, w: btnW, h: btnH };

    this.drawModalButton(
      ctx,
      core,
      restartRect,
      'pause_restart',
      inGuidedTutorial ? '重开教学关' : '重开本局',
      '#1E293B',
      '#E2E8F0',
      () => (inGuidedTutorial ? core.startTutorialMatch() : core.startNewMatch())
    );
    this.drawModalButton(
      ctx,
      core,
      lobbyRect,
      'pause_lobby',
      inGuidedTutorial ? '跳过教学进轻松练习' : '返回主页',
      '#0B111E',
      COLORS.neonCyan,
      () => (inGuidedTutorial ? core.skipTutorial() : core.returnToLobby())
    );

    ctx.restore();
  }

  private drawSettlementModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const sum = core.settlement;
    if (!sum) return;
    const { stage, scale } = core.layout;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 17, 30, 0.86)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const hasCodex = sum.topQuotes.length > 0;
    const displayQuotes: FiredQuoteRecord[] = sum.topQuotes.slice(0, 2);
    const codexH = hasCodex ? (displayQuotes.length >= 2 ? 150 : 88) * scale : 56 * scale;
    const hasDoubleBtn = Boolean(sum.doubleScoreAvailable && !sum.doubleScoreUsed);
    const hasIaaBannerBtn = sum.canRevive || hasDoubleBtn;
    const hasStarGoals = Array.isArray(sum.starGoals) && sum.starGoals.length > 0;
    const starStripH = hasStarGoals ? 36 * scale : 0;
    const hasNearMiss = Boolean(sum.nearMissHook);
    const nearMissStripH = hasNearMiss ? 28 * scale : 0;
    const baseH = (hasIaaBannerBtn ? 366 : 318) * scale + starStripH + nearMissStripH;
    const cardW = Math.min(stage.w - 22 * scale, 348 * scale);
    const cardH = Math.min(stage.h - 14 * scale, Math.round(baseH + codexH));
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    this.roundRectPath(ctx, cx + 3 * scale, cy + 4 * scale, cardW, cardH, 16 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 16 * scale);
    ctx.fillStyle = '#182238';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    const headH = 50 * scale;
    const isOvertime = !sum.victory && sum.outcome === 'overtime_fail';
    this.roundRectPath(ctx, cx + 2, cy + 2, cardW - 4, headH, 13 * scale);
    ctx.fillStyle = sum.victory ? '#14695A' : isOvertime ? '#B45309' : COLORS.coralTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(18, scale, 15)}px ${FONT_STACK}`;
    const settleHeadText = sum.isTutorial
      ? sum.victory
        ? '教学通关！进入轻松练习'
        : isOvertime
        ? '时间到！被迫留下来加班'
        : '忍耐度归零！再试一次'
      : sum.victory
      ? '断章成功！准时下班'
      : isOvertime
      ? '时间到！被迫留下来加班'
      : '忍耐度归零！被话术压垮';
    this.drawIconTextRow(
      ctx,
      sum.victory ? 'confetti' : isOvertime ? 'clock' : 'dizzy',
      settleHeadText,
      cx + cardW * 0.45,
      cy + headH * 0.5 + 2,
      8.5 * scale,
      6 * scale,
      '#FFFFFF',
      sum.victory ? '#FDE047' : isOvertime ? '#FDE68A' : '#FCA5A5',
      COLORS.inkDark,
      3
    );

    // Damage Grade Stamp Badge (SSS / S / A / B / C) on kraft tag
    const gradeColor =
      sum.damageGrade === 'SSS'
        ? '#C93B2B'
        : sum.damageGrade === 'S'
        ? '#D97706'
        : sum.damageGrade === 'A'
        ? '#0369A1'
        : sum.damageGrade === 'B'
        ? '#334155'
        : '#64748B';
    ctx.save();
    ctx.translate(cx + cardW - 34 * scale, cy + headH * 0.5 + 3 * scale);
    ctx.rotate(-0.14);
    const stampW = 46 * scale;
    const stampH = 28 * scale;
    this.roundRectPath(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 6 * scale);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = gradeColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = gradeColor;
    ctx.textAlign = 'center';
    ctx.font = `900 ${this.fs(15, scale, 12)}px ${MONO_STACK}`;
    ctx.fillText(sum.damageGrade, 0, -2 * scale);
    ctx.font = `800 ${this.fs(7, scale, 6)}px ${FONT_STACK}`;
    ctx.fillText('反杀评级', 0, 9 * scale);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.font = `900 ${this.fs(15.5, scale, 13)}px ${FONT_STACK}`;
    ctx.fillText(`称号：${sum.rankTitle}`, cx + cardW * 0.5, cy + headH + 22 * scale);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    const vLines = this.wrapText(ctx, sum.verdict, cardW - 32 * scale, 2);
    vLines.forEach((ln, idx) => {
      ctx.fillText(ln, cx + cardW * 0.5, cy + headH + 42 * scale + idx * 14 * scale);
    });

    // Universal 3-Star Challenge Strip across ALL difficulties (Easy / Normal / Hard)
    if (hasStarGoals) {
      const starsEarned = sum.matchStars ?? 0;
      const barX = cx + 16 * scale;
      const barY = cy + headH + 69 * scale;
      const barW = cardW - 32 * scale;
      const barH = 30 * scale;

      this.roundRectPath(ctx, barX, barY, barW, barH, 8 * scale);
      ctx.fillStyle = starsEarned === 3 ? '#1F2A1E' : '#101829';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = starsEarned === 3 ? '#FACC15' : starsEarned === 2 ? '#F59E0B' : '#334155';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Left: 3 Procedural Stars
      const starR = 6.0 * scale;
      const starGap = 14.5 * scale;
      const firstStarX = barX + 14.5 * scale;
      const midY = barY + barH * 0.5;
      for (let s = 0; s < 3; s++) {
        this.drawStarIcon(
          ctx,
          firstStarX + s * starGap,
          midY,
          starR,
          s < starsEarned,
          '#FACC15',
          '#475569'
        );
      }

      // Right: Crisp goal checklist tags
      const condX = firstStarX + 3 * starGap + 4 * scale;
      const condAvailW = Math.max(80 * scale, barX + barW - condX - 8 * scale);
      const summaryTag = starsEarned === 3 ? '满星达成!' : `${starsEarned}/3星`;
      const goalParts = sum.starGoals.map((g) => `${g.met ? '✓' : '·'}${g.progressText}`);
      const condLine = `${summaryTag} | ${goalParts.join(' · ')}`;

      ctx.font = `800 ${this.fs(8.6, scale, 7.4)}px ${FONT_STACK}`;
      const condW = ctx.measureText(condLine).width;
      const condFit = condW > condAvailW ? condAvailW / condW : 1;
      ctx.save();
      ctx.translate(condX, midY + 0.5);
      if (condFit < 1) ctx.scale(condFit, 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = starsEarned === 3 ? '#FEF08A' : starsEarned === 2 ? '#FDE68A' : '#CBD5E1';
      ctx.fillText(condLine, 0, 0);
      ctx.restore();
    }

    // Compact 3-Stat Strip (subordinated so Original vs Counter quote card is the visual hero)
    const statY = cy + headH + (hasStarGoals ? 105 : 72) * scale;
    const statGap = 7 * scale;
    const statW = (cardW - 32 * scale - statGap * 2) / 3;
    const statH = 34 * scale;
    const stats = [
      { label: '击破护盾', value: `${sum.shieldsBroken}`, color: COLORS.neonCyan },
      { label: '累计反击', value: `${sum.totalCounters}次`, color: '#FB923C' },
      { label: '最高连击', value: `${sum.maxCombo}x`, color: '#FDE047' },
    ];
    stats.forEach((st, i) => {
      const sx = cx + 16 * scale + i * (statW + statGap);
      this.roundRectPath(ctx, sx, statY, statW, statH, 7 * scale);
      ctx.fillStyle = '#11192B';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = st.color;
      ctx.font = `900 ${this.fs(13.5, scale, 11.5)}px ${MONO_STACK}`;
      ctx.fillText(st.value, sx + statW * 0.5, statY + 12.5 * scale);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
      ctx.fillText(st.label, sx + statW * 0.5, statY + 26 * scale);
    });

    // 战后结算金句对照卡 (visual centerpiece: warm kraft memo with cut-diff strike-through)
    const codexY = statY + statH + 8 * scale;
    const codexX = cx + 16 * scale;
    const codexW = cardW - 32 * scale;
    this.roundRectPath(ctx, codexX, codexY, codexW, codexH, 10 * scale);
    ctx.fillStyle = COLORS.kraftStripTop;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = COLORS.kraftStripBot;
    ctx.fillRect(codexX, codexY + codexH - 6 * scale, codexW, 6 * scale);
    this.drawKraftGrain(ctx, codexX, codexY, codexW, codexH, 73, scale);
    ctx.restore();

    this.roundRectPath(ctx, codexX, codexY, codexW, codexH, 10 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    ctx.font = `900 ${this.fs(10.8, scale, 9.2)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '高光复盘 · 老板原话 vs 我的反杀',
      codexX + codexW * 0.5,
      codexY + 13 * scale,
      4.8 * scale,
      4 * scale,
      '#7C2D12',
      '#F59E0B',
      COLORS.inkDark
    );

    if (displayQuotes.length === 0) {
      ctx.fillStyle = '#57534E';
      ctx.font = `700 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('本局暂未甩出反击金句，下局多摘字凑招反杀！', codexX + codexW * 0.5, codexY + 38 * scale);
    } else {
      displayQuotes.forEach((q, idx) => {
        const boxX = codexX + 8 * scale;
        const boxW = codexW - 16 * scale;
        const boxH = 58 * scale;
        const boxY = codexY + 24 * scale + idx * (boxH + 6 * scale);

        this.roundRectPath(ctx, boxX, boxY, boxW, boxH, 7 * scale);
        ctx.fillStyle = idx === 0 ? COLORS.kraftTileTop : '#F6EBD5';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Compact "出海报" button on top-right of each settlement quote card
        const pBtnW = Math.round(48 * scale);
        const pBtnH = Math.round(16 * scale);
        const pBtnRect: Rect = {
          x: boxX + boxW - pBtnW - 6 * scale,
          y: boxY + 5 * scale,
          w: pBtnW,
          h: pBtnH,
        };
        const isPosterHover = core.hoveredButtonId === `settle_poster_${idx}`;
        core.uiButtons.push({
          id: `settle_poster_${idx}`,
          rect: pBtnRect,
          action: () => core.openQuotePoster(q),
        });

        this.roundRectPath(ctx, pBtnRect.x, pBtnRect.y, pBtnRect.w, pBtnRect.h, 4 * scale);
        ctx.fillStyle = q.hitWeakness
          ? isPosterHover ? '#DC2626' : '#B91C1C'
          : isPosterHover ? '#0E7490' : '#0F4C5C';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#FEF9C3';
        ctx.font = `900 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('出海报', pBtnRect.x + pBtnRect.w * 0.5, pBtnRect.y + pBtnRect.h * 0.5 + 0.4);

        // Row 1: Original Boss quote with red strike-through on cut words & warm highlight on kept words
        const origY = boxY + 14.5 * scale;
        const origStartX = boxX + 7 * scale;
        const origMaxW = Math.max(80 * scale, boxW - pBtnW - 18 * scale);
        const srcText = q.sourceSentence || '（老板派活长句）';
        const diffRuns = q.sourceSentence ? computeQuoteCutRuns(q.sourceSentence, q.text) : [{ text: srcText, kept: false }];

        const diffFontPx = this.fs(9.2, scale, 8);
        ctx.font = `700 ${diffFontPx}px ${FONT_STACK}`;
        const prefixStr = '原话：';
        const prefixW = ctx.measureText(prefixStr).width;
        let runsTotalW = 0;
        for (const run of diffRuns) {
          ctx.font = `${run.kept ? 900 : 600} ${diffFontPx}px ${FONT_STACK}`;
          runsTotalW += ctx.measureText(run.text).width;
        }
        const totalOrigW = prefixW + runsTotalW;
        const origFit = totalOrigW > origMaxW ? origMaxW / totalOrigW : 1;

        ctx.save();
        ctx.translate(origStartX, origY);
        if (origFit < 1) ctx.scale(origFit, 1);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${diffFontPx}px ${FONT_STACK}`;
        ctx.fillStyle = '#78716C';
        ctx.fillText(prefixStr, 0, 0);

        let curX = prefixW;
        for (const run of diffRuns) {
          ctx.font = `${run.kept ? 900 : 600} ${diffFontPx}px ${FONT_STACK}`;
          const rw = ctx.measureText(run.text).width;
          if (run.kept) {
            this.roundRectPath(ctx, curX - 0.8 * scale, -diffFontPx * 0.62, rw + 1.6 * scale, diffFontPx * 1.24, 2.5 * scale);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
            ctx.fill();
            ctx.fillStyle = '#9A3412';
            ctx.fillText(run.text, curX, 0);
          } else {
            ctx.fillStyle = '#A8A29E';
            ctx.fillText(run.text, curX, 0);
            ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
            ctx.lineWidth = Math.max(1.1, 1.3 * scale);
            ctx.beginPath();
            ctx.moveTo(curX, 0.5);
            ctx.lineTo(curX + rw, 0.5);
            ctx.stroke();
          }
          curX += rw;
        }
        ctx.restore();

        // Subtle dashed divider between Original and Reversal
        ctx.save();
        ctx.strokeStyle = 'rgba(120, 113, 108, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3 * scale, 3 * scale]);
        ctx.beginPath();
        ctx.moveTo(boxX + 7 * scale, boxY + 26 * scale);
        ctx.lineTo(boxX + boxW - 7 * scale, boxY + 26 * scale);
        ctx.stroke();
        ctx.restore();

        // Row 2: Prominent player counter quote ("反杀：「...」") + clean semantic tag (no damage spam)
        const counterY = boxY + 42 * scale;
        const tagStr = `${q.comboTitle}${q.hitWeakness ? '·弱点' : ''} [${q.grade}]`;
        ctx.font = `900 ${this.fs(8.8, scale, 7.6)}px ${MONO_STACK}`;
        const rightW = ctx.measureText(tagStr).width;

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = q.hitWeakness ? '#C93B2B' : '#92400E';
        ctx.fillText(tagStr, boxX + boxW - 7 * scale, counterY);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#991B1B';
        ctx.font = `900 ${this.fs(13.2, scale, 10.5)}px ${FONT_STACK}`;
        const counterStr = `反杀：「${q.text}」`;
        const maxLeftW = Math.max(70 * scale, boxW - rightW - 20 * scale);
        const counterRawW = ctx.measureText(counterStr).width;
        const counterFit = counterRawW > maxLeftW ? maxLeftW / counterRawW : 1;
        ctx.save();
        ctx.translate(boxX + 7 * scale, counterY);
        if (counterFit < 1) ctx.scale(counterFit, 1);
        ctx.fillText(counterStr, 0, 0);
        ctx.restore();
      });
    }

    const metaY = codexY + codexH + 10 * scale;
    ctx.textAlign = 'center';
    ctx.fillStyle = sum.isTutorial ? '#6EE7B7' : sum.topicMode === 'daily' ? '#34D399' : '#38BDF8';
    ctx.font = `800 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
    const modeLabel = sum.topicMode === 'daily' ? `今日话题(${sum.dailyDateKey.slice(5)})` : '专项练习';
    const seasonalTag = sum.isSeasonalTopic ? '[限定] ' : '';
    const streakTag = sum.dailyStreak && sum.dailyStreak > 0 ? ` · 打卡连胜${sum.dailyStreak}天` : '';
    const metaLine = sum.topicMode === 'daily'
      ? `${modeLabel} · ${seasonalTag}${sum.topicTitle} · ${sum.difficultyLabel}模式${streakTag}`
      : `专项练习 · ${sum.difficultyLabel}模式${sum.isTutorial ? '(教学)' : ''}`;
    const metaAvailW = cardW - 28 * scale;
    const metaW = ctx.measureText(metaLine).width;
    const metaFit = metaW > metaAvailW ? metaAvailW / metaW : 1;
    ctx.save();
    ctx.translate(cx + cardW * 0.5, metaY);
    if (metaFit < 1) ctx.scale(metaFit, 1);
    ctx.fillText(metaLine, 0, 0);
    ctx.restore();

    const scoreY = metaY + 13 * scale;
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `700 ${this.fs(9.8, scale, 8.4)}px ${MONO_STACK}`;
    const recordTag = sum.isNewBest ? ' (新高!)' : sum.isNewDailyBest ? ' (今日新高!)' : '';
    const bonusTag = (sum.earlyLeaveBonus ?? 0) > 0 ? `(早退+${sum.earlyLeaveBonus})` : '';
    const scoreLine = `得分 ${sum.score}${bonusTag}${recordTag} · 最高 ${sum.bestScore} · [${sum.careerRankTitle}]`;
    const scoreMaxW = cardW - 28 * scale;
    const scoreW = ctx.measureText(scoreLine).width;
    const scoreFit = scoreW > scoreMaxW ? scoreMaxW / scoreW : 1;
    ctx.save();
    ctx.translate(cx + cardW * 0.5, scoreY);
    if (scoreFit < 1) ctx.scale(scoreFit, 1);
    ctx.fillText(scoreLine, 0, 0);
    ctx.restore();

    // High-leverage "差一点就三星" / next-tier hook directly above the action buttons
    let afterScoreY = scoreY + 11 * scale;
    if (hasNearMiss) {
      const hookX = cx + 16 * scale;
      const hookY = scoreY + 9 * scale;
      const hookW = cardW - 32 * scale;
      const hookH = 22 * scale;
      this.roundRectPath(ctx, hookX, hookY, hookW, hookH, 6 * scale);
      ctx.fillStyle = sum.nearMissUrgent ? '#3F1D14' : '#132A24';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.strokeStyle = sum.nearMissUrgent ? '#F59E0B' : '#10B981';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = `900 ${this.fs(9.2, scale, 7.8)}px ${FONT_STACK}`;
      const hookIconR = 4.6 * scale;
      const hookGap = 4 * scale;
      const hookTextW = ctx.measureText(sum.nearMissHook).width + hookIconR * 2 + hookGap;
      const hookAvailW = Math.max(80 * scale, hookW - 14 * scale);
      const hookFit = hookTextW > hookAvailW ? hookAvailW / hookTextW : 1;
      ctx.save();
      ctx.translate(hookX + hookW * 0.5, hookY + hookH * 0.5 + 0.5);
      if (hookFit < 1) ctx.scale(hookFit, 1);
      this.drawIconTextRow(
        ctx,
        sum.nearMissUrgent ? 'flame' : 'confetti',
        sum.nearMissHook,
        0,
        0,
        hookIconR,
        hookGap,
        sum.nearMissUrgent ? '#FEF08A' : '#A7F3D0',
        sum.nearMissUrgent ? '#F59E0B' : '#34D399',
        COLORS.inkDark
      );
      ctx.restore();
      afterScoreY = hookY + hookH + 6 * scale;
    }

    const btnCount = 2 + (sum.canRevive ? 1 : 0) + (hasDoubleBtn ? 1 : 0);
    const footerBottom = cy + cardH - 10 * scale;
    const rawBtnY = afterScoreY;
    const maxBtnAreaH = Math.max(76 * scale, footerBottom - rawBtnY);
    const btnGap = Math.min(8 * scale, Math.max(4 * scale, (maxBtnAreaH - btnCount * 34 * scale) / Math.max(1, btnCount - 1)));
    const btnW = cardW - 36 * scale;
    const btnH = Math.min(40 * scale, Math.max(29 * scale, (maxBtnAreaH - btnGap * (btnCount - 1)) / btnCount));
    let btnY = rawBtnY;

    if (sum.canRevive) {
      const reviveRect: Rect = { x: cx + 18 * scale, y: btnY, w: btnW, h: btnH };
      this.drawModalButton(
        ctx,
        core,
        reviveRect,
        'settle_revive',
        '激励复活 · 冰美式续命(60%)',
        '#14695A',
        '#FEF9C3',
        () => core.triggerRewardedAd('revive_overtime'),
        'ad_video'
      );
      btnY += btnH + btnGap;
    }

    if (hasDoubleBtn) {
      const doubleRect: Rect = { x: cx + 18 * scale, y: btnY, w: btnW, h: btnH };
      this.drawModalButton(
        ctx,
        core,
        doubleRect,
        'settle_double',
        '激励翻倍本局积分 (×2)',
        '#D97706',
        '#FEF9C3',
        () => core.triggerRewardedAd('settlement_double'),
        'ad_video'
      );
      btnY += btnH + btnGap;
    }

    const rowGap = 8 * scale;
    const saveCardW = Math.round((btnW - rowGap) * 0.52);
    const copyCodeW = btnW - rowGap - saveCardW;
    const shareRect: Rect = { x: cx + 18 * scale, y: btnY, w: saveCardW, h: btnH };
    const copyRect: Rect = { x: cx + 18 * scale + saveCardW + rowGap, y: btnY, w: copyCodeW, h: btnH };
    this.drawModalButton(
      ctx,
      core,
      shareRect,
      'settle_share',
      '生成对照图',
      '#1E293B',
      '#FDE047',
      () => core.openComparisonShare(),
      'sparkle'
    );
    this.drawModalButton(
      ctx,
      core,
      copyRect,
      'settle_copy',
      '复制战绩口令',
      '#0F4C5C',
      '#E0F2FE',
      () => core.copyBattleReportCode(),
      'bolt'
    );
    btnY += btnH + btnGap;

    const halfGap = 8 * scale;
    const halfBtnW = (btnW - halfGap) * 0.5;
    const homeRect: Rect = { x: cx + 18 * scale, y: btnY, w: halfBtnW, h: btnH };
    const replayRect: Rect = { x: cx + 18 * scale + halfBtnW + halfGap, y: btnY, w: halfBtnW, h: btnH };
    this.drawModalButton(
      ctx,
      core,
      homeRect,
      'settle_lobby',
      sum.isTutorial ? '进轻松主页' : '回主页',
      '#0B111E',
      COLORS.neonCyan,
      () => core.returnToLobby()
    );
    const shouldReplayTut = sum.isTutorial && !sum.victory && !core.meta.tutorialDone;
    this.drawModalButton(
      ctx,
      core,
      replayRect,
      'settle_replay',
      shouldReplayTut ? '重练教学' : '再来一局',
      COLORS.coralTop,
      '#FEF9C3',
      () => (shouldReplayTut ? core.startTutorialMatch() : core.startNewMatch()),
      'replay'
    );

    ctx.restore();
  }

  private drawPosMicroTag(
    ctx: CanvasRenderingContext2D,
    posTag: WordPosTag,
    cx: number,
    bottomY: number,
    maxW: number,
    scale: number
  ): void {
    const tagBg = posTag === 'SUB' ? '#0284C7' : posTag === 'VERB' ? '#EA580C' : '#7C3AED';
    const tagLabel = posTag === 'SUB' ? '主' : posTag === 'VERB' ? '动' : '标';
    const tagH = Math.max(7.5, Math.round(8.6 * scale));
    const tagW = Math.max(14, Math.min(maxW, Math.round(18 * scale)));
    const ty = bottomY - tagH;

    ctx.save();
    this.roundRectPath(ctx, cx - tagW * 0.5, ty, tagW, tagH, 3 * scale);
    ctx.fillStyle = tagBg;
    ctx.fill();

    ctx.font = `900 ${Math.max(6.5, Math.round(6.8 * scale))}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagLabel, cx, ty + tagH * 0.5 + 0.3);
    ctx.restore();
  }

  private drawModalButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    id: string,
    label: string,
    bgColor: string,
    textColor: string,
    action: () => void,
    icon?: VectorIconKind
  ): void {
    const { scale } = core.layout;
    core.uiButtons.push({ id, rect, action });
    const pressed = core.pressedButtonId === id;

    ctx.save();
    if (pressed) ctx.translate(0, 2);
    this.roundRectPath(ctx, rect.x, rect.y + 3 * scale, rect.w, rect.h - 2 * scale, 10 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h - 2 * scale, 10 * scale);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    ctx.font = `900 ${this.fs(15, scale, 13)}px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    if (icon) {
      this.drawIconTextRow(
        ctx,
        icon,
        label,
        rect.x + rect.w * 0.5,
        rect.y + (rect.h - 2 * scale) * 0.5 + 1,
        7.5 * scale,
        6 * scale,
        textColor,
        '#FDE047',
        COLORS.inkDark
      );
    } else {
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + (rect.h - 2 * scale) * 0.5 + 1);
    }
    ctx.restore();
  }

  // =========================================================================
  // PROCEDURAL CANVAS 2D VECTOR ICON ENGINE (Zero Emoji Dependencies)
  // =========================================================================
  private drawIconTextRow(
    ctx: CanvasRenderingContext2D,
    icon: VectorIconKind,
    text: string,
    cx: number,
    cy: number,
    iconR: number,
    gap: number,
    textColor: string,
    iconAccent: string,
    strokeColor?: string,
    textStrokeWidth = 0
  ): void {
    const textW = ctx.measureText(text).width;
    const totalW = iconR * 2 + gap + textW;
    const startX = cx - totalW * 0.5;
    this.drawVectorIcon(ctx, icon, startX + iconR, cy, iconR, textColor, iconAccent);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textX = startX + iconR * 2 + gap;
    if (textStrokeWidth > 0 && strokeColor) {
      ctx.lineWidth = textStrokeWidth;
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(text, textX, cy);
    }
    ctx.fillStyle = textColor;
    ctx.fillText(text, textX, cy);
  }

  private drawVectorIcon(
    ctx: CanvasRenderingContext2D,
    kind: VectorIconKind,
    cx: number,
    cy: number,
    r: number,
    primaryColor = '#FFFFFF',
    accentColor = '#FDE047'
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = Math.max(1.2, r * 0.22);

    switch (kind) {
      case 'clock': {
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.86, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top stopwatch crown
        ctx.fillStyle = accentColor;
        ctx.fillRect(-r * 0.24, -r * 0.96, r * 0.48, r * 0.2);

        // Hands (12 o'clock & 2:30)
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.2);
        ctx.beginPath();
        ctx.moveTo(0, r * 0.08);
        ctx.lineTo(0, -r * 0.42);
        ctx.moveTo(0, r * 0.08);
        ctx.lineTo(r * 0.42, r * 0.24);
        ctx.stroke();
        break;
      }

      case 'warning': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.lineTo(r * 0.92, r * 0.78);
        ctx.lineTo(-r * 0.92, r * 0.78);
        ctx.closePath();
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.strokeStyle = accentColor === '#DC2626' ? '#991B1B' : COLORS.inkDark;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.fillStyle = COLORS.inkDark;
        ctx.fillRect(-r * 0.11, -r * 0.35, r * 0.22, r * 0.58);
        ctx.beginPath();
        ctx.arc(0, r * 0.46, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'anger_vein': {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = Math.max(2.2, r * 0.46);
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(r * 0.22, -r * 0.85);
          ctx.quadraticCurveTo(r * 0.32, -r * 0.32, r * 0.85, -r * 0.22);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = Math.max(1.4, r * 0.26);
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(r * 0.22, -r * 0.85);
          ctx.quadraticCurveTo(r * 0.32, -r * 0.32, r * 0.85, -r * 0.22);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'sparkle': {
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.28, -r * 0.28);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.28, r * 0.28);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.28, r * 0.28);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * 0.28, -r * 0.28);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'burst': {
        const spikes = 8;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const rad = i % 2 === 0 ? r * 1.05 : r * 0.48;
          const a = (i * Math.PI) / spikes - Math.PI / 2;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#FB923C';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.2, r * 0.16);
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const rad = i % 2 === 0 ? r * 0.65 : r * 0.26;
          const a = (i * Math.PI) / spikes - Math.PI / 2;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
        break;
      }

      case 'pause': {
        ctx.fillStyle = '#0EA5E9';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = lw;
        this.roundRectPath(ctx, -r * 0.86, -r * 0.86, r * 1.72, r * 1.72, r * 0.38);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        const bw = r * 0.3;
        const bh = r * 0.92;
        this.roundRectPath(ctx, -r * 0.44, -bh * 0.5, bw, bh, bw * 0.4);
        ctx.fill();
        this.roundRectPath(ctx, r * 0.14, -bh * 0.5, bw, bh, bw * 0.4);
        ctx.fill();
        break;
      }

      case 'confetti': {
        // Party popper cone + flying confetti dots
        ctx.fillStyle = accentColor;
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.2, r * 0.16);
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, r * 0.85);
        ctx.lineTo(-r * 0.25, -r * 0.42);
        ctx.lineTo(r * 0.42, r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, r * 0.22);
        ctx.lineTo(-r * 0.15, r * 0.55);
        ctx.stroke();

        const dots = [
          { x: r * 0.25, y: -r * 0.72, c: '#38BDF8' },
          { x: r * 0.78, y: -r * 0.42, c: '#F43F5E' },
          { x: r * 0.65, y: r * 0.12, c: '#4ADE80' },
          { x: -r * 0.1, y: -r * 0.92, c: '#FDE047' },
        ];
        for (const d of dots) {
          ctx.fillStyle = d.c;
          ctx.beginPath();
          ctx.arc(d.x, d.y, r * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'dizzy': {
        ctx.fillStyle = '#FDE68A';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // X eyes
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        for (const dir of [-1, 1]) {
          const ex = dir * r * 0.34;
          const ey = -r * 0.16;
          ctx.beginPath();
          ctx.moveTo(ex - r * 0.15, ey - r * 0.15);
          ctx.lineTo(ex + r * 0.15, ey + r * 0.15);
          ctx.moveTo(ex + r * 0.15, ey - r * 0.15);
          ctx.lineTo(ex - r * 0.15, ey + r * 0.15);
          ctx.stroke();
        }
        // Wavy mouth
        ctx.beginPath();
        ctx.moveTo(-r * 0.38, r * 0.36);
        ctx.quadraticCurveTo(-r * 0.12, r * 0.18, 0, r * 0.36);
        ctx.quadraticCurveTo(r * 0.12, r * 0.54, r * 0.38, r * 0.36);
        ctx.stroke();
        break;
      }

      case 'coffee': {
        // Takeaway iced coffee cup + sleeve + steam
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        ctx.beginPath();
        ctx.moveTo(-r * 0.56, -r * 0.25);
        ctx.lineTo(r * 0.56, -r * 0.25);
        ctx.lineTo(r * 0.42, r * 0.9);
        ctx.lineTo(-r * 0.42, r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Kraft sleeve
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-r * 0.48, r * 0.08, r * 0.96, r * 0.46);

        // Lid & straw
        ctx.fillStyle = '#E2E8F0';
        this.roundRectPath(ctx, -r * 0.66, -r * 0.5, r * 1.32, r * 0.28, r * 0.1);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = Math.max(1.2, r * 0.18);
        ctx.beginPath();
        ctx.moveTo(r * 0.12, -r * 0.5);
        ctx.lineTo(r * 0.34, -r * 0.95);
        ctx.stroke();
        break;
      }

      case 'replay': {
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = Math.max(1.6, r * 0.26);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, -Math.PI * 0.72, Math.PI * 0.85);
        ctx.stroke();

        const ax = Math.cos(-Math.PI * 0.72) * r * 0.68;
        const ay = Math.sin(-Math.PI * 0.72) * r * 0.68;
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.moveTo(ax - r * 0.12, ay - r * 0.32);
        ctx.lineTo(ax - r * 0.34, ay + r * 0.26);
        ctx.lineTo(ax + r * 0.28, ay + r * 0.16);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'bolt': {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        ctx.beginPath();
        ctx.moveTo(r * 0.18, -r * 0.95);
        ctx.lineTo(-r * 0.56, r * 0.08);
        ctx.lineTo(-r * 0.04, r * 0.08);
        ctx.lineTo(-r * 0.22, r * 0.95);
        ctx.lineTo(r * 0.58, -r * 0.12);
        ctx.lineTo(r * 0.06, -r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'flame': {
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.bezierCurveTo(r * 0.85, -r * 0.2, r * 0.88, r * 0.85, 0, r * 0.92);
        ctx.bezierCurveTo(-r * 0.88, r * 0.85, -r * 0.85, -r * 0.2, 0, -r * 0.95);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.25);
        ctx.bezierCurveTo(r * 0.42, r * 0.1, r * 0.4, r * 0.72, 0, r * 0.78);
        ctx.bezierCurveTo(-r * 0.4, r * 0.72, -r * 0.42, r * 0.1, 0, -r * 0.25);
        ctx.fill();
        break;
      }

      case 'siren': {
        // Rotating red beacon + rays
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        for (const a of [-Math.PI * 0.75, -Math.PI * 0.5, -Math.PI * 0.25]) {
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
          ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
          ctx.stroke();
        }
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.1, r * 0.16);
        ctx.beginPath();
        ctx.arc(0, r * 0.35, r * 0.56, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#475569';
        this.roundRectPath(ctx, -r * 0.72, r * 0.35, r * 1.44, r * 0.42, r * 0.12);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'shield': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.lineTo(r * 0.85, -r * 0.58);
        ctx.quadraticCurveTo(r * 0.8, r * 0.52, 0, r * 0.95);
        ctx.quadraticCurveTo(-r * 0.8, r * 0.52, -r * 0.85, -r * 0.58);
        ctx.closePath();
        ctx.fillStyle = '#38BDF8';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.2, r * 0.16);
        ctx.stroke();
        break;
      }

      case 'scissors': {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = Math.max(1.5, r * 0.22);
        ctx.beginPath();
        ctx.moveTo(-r * 0.35, r * 0.35);
        ctx.lineTo(r * 0.78, -r * 0.62);
        ctx.moveTo(-r * 0.35, -r * 0.35);
        ctx.lineTo(r * 0.78, r * 0.62);
        ctx.stroke();

        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = Math.max(1.4, r * 0.2);
        ctx.beginPath();
        ctx.arc(-r * 0.56, -r * 0.46, r * 0.28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.56, r * 0.46, r * 0.28, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ad_video': {
        this.roundRectPath(ctx, -r * 0.94, -r * 0.72, r * 1.88, r * 1.44, r * 0.34);
        ctx.fillStyle = '#0EA5E9';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.fillStyle = accentColor;
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = Math.max(1.0, r * 0.14);
        ctx.beginPath();
        ctx.moveTo(-r * 0.26, -r * 0.42);
        ctx.lineTo(r * 0.44, 0);
        ctx.lineTo(-r * 0.26, r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  private wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
    const lines: string[] = [];
    let current = '';
    for (const ch of text) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length === maxLines && text.length > lines.join('').length) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
    return lines;
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  private drawLobbyScreen(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale, safeTop } = core.layout;
    const cx = stage.x + stage.w * 0.5;
    const t = core.totalTime;

    // 1. Deep Matte Midnight Office Atmosphere (Anti-slop, rich atmospheric vignette)
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    // Soft radial ambient spotlight centered behind Boss stage
    const spotY = stage.y + stage.h * 0.32;
    const spotGrad = ctx.createRadialGradient(cx, spotY, 20 * scale, cx, spotY, stage.w * 0.65);
    spotGrad.addColorStop(0, 'rgba(30, 48, 80, 0.45)');
    spotGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.25)');
    spotGrad.addColorStop(1, 'rgba(11, 17, 32, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    // Dynamic Seasonal Background Lighting Glow if active topic is seasonal
    const activeLobbyTopic = core.workplaceTopics[core.currentTopicIndex];
    if (activeLobbyTopic?.isSeasonal) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 3.2);
      const spotGrad2 = ctx.createRadialGradient(cx, spotY + 12 * scale, 30 * scale, cx, spotY + 12 * scale, stage.w * 0.72);
      const isEleven = activeLobbyTopic.id === 'eleven_eleven_rush';
      const isReview = activeLobbyTopic.id === 'mid_year_review';
      const isBonus = activeLobbyTopic.id === 'annual_bonus_negotiation';
      spotGrad2.addColorStop(
        0,
        isEleven
          ? `rgba(239, 68, 68, ${(0.4 * pulse).toFixed(2)})`
          : isReview
          ? `rgba(14, 165, 233, ${(0.4 * pulse).toFixed(2)})`
          : isBonus
          ? `rgba(245, 158, 11, ${(0.42 * pulse).toFixed(2)})`
          : `rgba(16, 185, 129, ${(0.4 * pulse).toFixed(2)})`
      );
      spotGrad2.addColorStop(1, 'rgba(11, 17, 32, 0)');
      ctx.fillStyle = spotGrad2;
      ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    }

    // Quiet, subtle architectural perspective grid in muted slate (opacity 0.08, zero harsh neon lines)
    const horizonY = stage.y + stage.h * 0.64;
    ctx.save();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.08)';
    ctx.lineWidth = 1;
    const vLines = 7;
    for (let i = -vLines; i <= vLines; i++) {
      const topX = cx + i * 26 * scale;
      const botX = cx + i * 78 * scale;
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(botX, stage.y + stage.h);
      ctx.stroke();
    }
    const hRows = 5;
    for (let r = 0; r < hRows; r++) {
      const p = r / hRows;
      const y = horizonY + Math.pow(p, 1.5) * (stage.y + stage.h - horizonY);
      ctx.beginPath();
      ctx.moveTo(stage.x, y);
      ctx.lineTo(stage.x + stage.w, y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Top Navigation & Status Bar (Clean 2-item HUD: Best Score + Mute)
    const padX = Math.round(14 * scale);
    const contentW = Math.min(stage.w - padX * 2, 360 * scale);
    const contentX = cx - contentW * 0.5;
    const topBarY = stage.y + Math.max(10 * scale, safeTop * 0.7);
    const topBarH = Math.round(30 * scale);
    const btnSize = topBarH;

    // Right-aligned utility: Sound toggle button
    const muteRect: Rect = {
      x: contentX + contentW - btnSize,
      y: topBarY,
      w: btnSize,
      h: btnSize,
    };
    this.drawMiniCircleButton(ctx, core, muteRect, 'lobby_mute', core.meta.muted ? 'muted' : 'sound', () =>
      core.toggleMute()
    );

    // Left-aligned career score badge
    const scorePillW = muteRect.x - contentX - 10 * scale;
    this.roundRectPath(ctx, contentX, topBarY, scorePillW, topBarH, 7 * scale);
    ctx.fillStyle = '#111A29';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#233452';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    this.drawVectorIcon(ctx, 'burst', contentX + 13 * scale, topBarY + topBarH * 0.5, 5 * scale, '#F59E0B', '#FDE047');
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 ${this.fs(10, scale, 8.6)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const hasDailyScore = core.meta.dailyBestDate === core.dailyDateKey && (core.meta.dailyBestScore ?? 0) > 0;
    const activeStreak = core.getActiveDailyStreak();
    const careerRank = core.getCareerRankTitle().title;
    const streakSuffix = activeStreak > 0 ? ` · 连胜${activeStreak}天` : '';
    const topScoreText = hasDailyScore
      ? `[${careerRank}] 最高 ${core.meta.bestScore.toLocaleString()} · 今日 ${core.meta.dailyBestScore!.toLocaleString()}${core.meta.dailyCleared ? '(破)' : ''}${streakSuffix}`
      : `[${careerRank}] 最高反杀 · ${core.meta.bestScore.toLocaleString()}分${streakSuffix}`;
    const maxScoreTextW = Math.max(80 * scale, scorePillW - 30 * scale);
    const rawScoreW = ctx.measureText(topScoreText).width;
    const scoreFit = rawScoreW > maxScoreTextW ? maxScoreTextW / rawScoreW : 1;
    ctx.save();
    ctx.translate(contentX + 24 * scale, topBarY + topBarH * 0.5 + 0.5);
    if (scoreFit < 1) ctx.scale(scoreFit, 1);
    ctx.fillText(topScoreText, 0, 0);
    ctx.restore();

    // 3. Golden-Ratio Vertical Rhythm & Breathing Room Allocation
    const availTop = topBarY + topBarH;
    const availBot = stage.y + stage.h - Math.max(12 * scale, safeTop * 0.5);
    const availH = availBot - availTop;

    const isUnlocked = Boolean(core.meta.tutorialDone);
    const quoteCount = core.meta.quoteWall?.length ?? 0;

    // Proportional component sizes (clamped smoothly for ultra-short portrait viewports)
    const titleBlockH = Math.round(50 * scale);
    let bossH = Math.round(Math.min(152 * scale, Math.max(112 * scale, availH * 0.22)));
    let prepCardH = isUnlocked ? Math.round(148 * scale) : Math.round(156 * scale);
    const launchBlockH = isUnlocked ? Math.round(118 * scale) : Math.round(108 * scale);

    if (titleBlockH + bossH + prepCardH + launchBlockH + 24 * scale > availH) {
      const overflow = titleBlockH + bossH + prepCardH + launchBlockH + 24 * scale - availH;
      const bossShrink = Math.min(Math.round(bossH - 96 * scale), Math.round(overflow * 0.65));
      bossH = Math.max(96 * scale, bossH - Math.max(0, bossShrink));
      const remOverflow = Math.max(0, overflow - Math.max(0, bossShrink));
      prepCardH = Math.max(122 * scale, prepCardH - remOverflow);
    }

    const totalUsedH = titleBlockH + bossH + prepCardH + launchBlockH;
    const totalFreeH = Math.max(8 * scale, availH - totalUsedH);

    // Smoothly distributed proportional gaps across the 4 vertical seams
    let gap1 = Math.round(Math.min(20 * scale, Math.max(4 * scale, totalFreeH * 0.12)));
    let gap2 = Math.round(Math.min(30 * scale, Math.max(5 * scale, totalFreeH * 0.22)));
    let gap3 = Math.round(Math.min(38 * scale, Math.max(6 * scale, totalFreeH * 0.32)));
    let gap4 = Math.round(Math.min(40 * scale, Math.max(6 * scale, totalFreeH * 0.30)));
    const gapSum = gap1 + gap2 + gap3 + gap4;
    if (gapSum > totalFreeH && gapSum > 0) {
      const ratio = totalFreeH / gapSum;
      gap1 = Math.floor(gap1 * ratio);
      gap2 = Math.floor(gap2 * ratio);
      gap3 = Math.floor(gap3 * ratio);
      gap4 = Math.floor(gap4 * ratio);
    }

    // A. Title Block (Comic Typography & Zero-Pill Subtitle)
    const titleY = availTop + gap1 + 16 * scale;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(36, scale, 26)}px ${FONT_STACK}`;

    // 3D ink extrusion shadow offset
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = '#070B14';
    ctx.strokeText('《字面意思》', cx, titleY + 3 * scale);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillText('《字面意思》', cx, titleY);

    // Side comic accent burst sparkles
    this.drawVectorIcon(ctx, 'burst', cx - 94 * scale, titleY - 6 * scale, 5.5 * scale, '#F59E0B', '#FDE047');
    this.drawVectorIcon(ctx, 'sparkle', cx + 94 * scale, titleY + 6 * scale, 5 * scale, '#F59E0B', '#FDE047');

    // Clean Unboxed Subtitle (zero-pill discipline, elegant typography)
    const subY = titleY + 32 * scale;
    ctx.font = `800 ${this.fs(10.5, scale, 9.2)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'scissors',
      '职场断章取义 · 拆字甩回老板',
      cx,
      subY,
      5 * scale,
      4 * scale,
      '#94A3B8',
      '#F87171',
      COLORS.inkDark
    );
    ctx.restore();

    // B. Boss Showcase Window ("老式工位监视器" · 随话题切换Boss形象并自动轮换语录)
    const lobbyBoss = core.getLobbyBossDisplay();
    const monY = subY + 12 * scale + gap2;
    const monRect: Rect = { x: contentX, y: monY, w: contentW, h: bossH };
    const bezelTopH = Math.round(20 * scale);
    const deskTopY = monRect.y + monRect.h - Math.round(20 * scale);

    // Outer flat shadow
    this.roundRectPath(ctx, monRect.x + 3 * scale, monRect.y + 4 * scale, monRect.w, monRect.h, 12 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, monRect.x, monRect.y, monRect.w, monRect.h, 12 * scale);
    ctx.fillStyle = '#111A29';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#22334F';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.save();
    this.roundRectPath(ctx, monRect.x + 2, monRect.y + 2, monRect.w - 4, monRect.h - 4, 10 * scale);
    ctx.clip();

    // Header strip
    ctx.fillStyle = '#152136';
    ctx.fillRect(monRect.x, monRect.y, monRect.w, bezelTopH);
    const dotColors = [COLORS.coralTop, '#FACC15', '#10B981'];
    dotColors.forEach((dc, idx) => {
      ctx.fillStyle = dc;
      ctx.beginPath();
      ctx.arc(monRect.x + (14 + idx * 11) * scale, monRect.y + bezelTopH * 0.5, 3 * scale, 0, Math.PI * 2);
      ctx.fill();
    });

    const headerTag = `${lobbyBoss.bossName} · 监视实况`;
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
    const headerW = ctx.measureText(headerTag).width;
    const livePulse = 0.45 + 0.55 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(16, 185, 129, ${livePulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(monRect.x + monRect.w - 18 * scale - headerW, monRect.y + bezelTopH * 0.5, 3 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(headerTag, monRect.x + monRect.w - 12 * scale, monRect.y + bezelTopH * 0.5 + 0.5);

    // Wall & shadows
    const screenY = monRect.y + bezelTopH;
    ctx.fillStyle = COLORS.officeWall;
    ctx.fillRect(monRect.x, screenY, monRect.w, deskTopY - screenY);
    ctx.fillStyle = COLORS.officeWallShadow;
    ctx.fillRect(monRect.x, deskTopY - 10 * scale, monRect.w, 10 * scale);

    // Cyber Workstation Holiday Sticker Tag if seasonal topic
    if (activeLobbyTopic?.isSeasonal) {
      const stickerW = Math.round(76 * scale);
      const stickerH = Math.round(18 * scale);
      const stickerX = monRect.x + monRect.w - stickerW - 10 * scale;
      const stickerY = screenY + 6 * scale;
      const isEleven = activeLobbyTopic.id === 'eleven_eleven_rush';
      const isReview = activeLobbyTopic.id === 'mid_year_review';
      const isBonus = activeLobbyTopic.id === 'annual_bonus_negotiation';

      ctx.save();
      ctx.translate(stickerX + stickerW * 0.5, stickerY + stickerH * 0.5);
      ctx.rotate(0.06);
      this.roundRectPath(ctx, -stickerW * 0.5, -stickerH * 0.5, stickerW, stickerH, 4 * scale);
      ctx.fillStyle = isEleven ? '#B91C1C' : isReview ? '#0369A1' : isBonus ? '#B45309' : '#047857';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${activeLobbyTopic.seasonalTag ?? '节日限定'} ★`, 0, 0.4);
      ctx.restore();
    }

    // Window blinds left of Boss
    ctx.fillStyle = '#253552';
    ctx.fillRect(monRect.x + 10 * scale, screenY + 6 * scale, monRect.w * 0.22, deskTopY - screenY - 14 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(monRect.x + 10 * scale, screenY + 6 * scale, monRect.w * 0.22, deskTopY - screenY - 14 * scale);
    ctx.strokeStyle = '#33486B';
    ctx.lineWidth = 1.1;
    for (let b = 1; b <= 3; b++) {
      const ly = screenY + 6 * scale + ((deskTopY - screenY - 14 * scale) * b) / 4;
      ctx.beginPath();
      ctx.moveTo(monRect.x + 10 * scale, ly);
      ctx.lineTo(monRect.x + 10 * scale + monRect.w * 0.22, ly);
      ctx.stroke();
    }

    const previewBossRect: Rect = {
      x: monRect.x + 12 * scale,
      y: screenY + 4 * scale,
      w: monRect.w * 0.4,
      h: deskTopY - screenY - 2 * scale,
    };
    this.drawComicBoss(ctx, core, previewBossRect, deskTopY, lobbyBoss.visualId);

    // Desk top surface
    const mDeskH = monRect.y + monRect.h - deskTopY;
    ctx.fillStyle = COLORS.deskTop;
    ctx.fillRect(monRect.x, deskTopY, monRect.w, mDeskH);
    ctx.fillStyle = COLORS.deskShadow;
    ctx.fillRect(monRect.x, deskTopY + mDeskH * 0.5, monRect.w, mDeskH * 0.5);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.beginPath();
    ctx.moveTo(monRect.x, deskTopY);
    ctx.lineTo(monRect.x + monRect.w, deskTopY);
    ctx.stroke();

    this.drawBossDeskHands(ctx, core, previewBossRect, deskTopY);

    // Warm Kraft Sticky-Note Speech Bubble (auto-rotating quote with subtle pop!)
    const bubX = monRect.x + monRect.w * 0.44;
    const bubY = screenY + 8 * scale;
    const bubW = monRect.w * 0.52;
    const bubH = Math.max(50 * scale, deskTopY - screenY - 16 * scale);
    const br = 8 * scale;
    const popScale = 1 + core.lobbyQuotePop * 0.035;

    ctx.save();
    const bcx = bubX + bubW * 0.5;
    const bcy = bubY + bubH * 0.5;
    ctx.translate(bcx, bcy);
    ctx.scale(popScale, popScale);
    ctx.translate(-bcx, -bcy);

    ctx.beginPath();
    ctx.moveTo(bubX + br, bubY);
    ctx.lineTo(bubX + bubW - br, bubY);
    ctx.quadraticCurveTo(bubX + bubW, bubY, bubX + bubW, bubY + br);
    ctx.lineTo(bubX + bubW, bubY + bubH - br);
    ctx.quadraticCurveTo(bubX + bubW, bubY + bubH, bubX + bubW - br, bubY + bubH);
    ctx.lineTo(bubX + br, bubY + bubH);
    ctx.quadraticCurveTo(bubX, bubY + bubH, bubX, bubY + bubH - br);
    ctx.lineTo(bubX, bubY + bubH * 0.62);
    ctx.lineTo(bubX - 8 * scale, bubY + bubH * 0.5);
    ctx.lineTo(bubX, bubY + bubH * 0.38);
    ctx.lineTo(bubX, bubY + br);
    ctx.quadraticCurveTo(bubX, bubY, bubX + br, bubY);
    ctx.closePath();

    ctx.fillStyle = '#FDF6E2';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#EAD8B5';
    ctx.fillRect(bubX, bubY + bubH - 5 * scale, bubW, 5 * scale);
    this.drawKraftGrain(ctx, bubX, bubY, bubW, bubH, 31 + core.currentTopicIndex, scale);
    ctx.restore();

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Red sticky note tape at top
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.fillRect(bubX + bubW * 0.5 - 12 * scale, bubY - 2 * scale, 24 * scale, 5 * scale);

    ctx.fillStyle = '#9E261B';
    ctx.font = `900 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${lobbyBoss.bossName} · 派活预告`, bubX + 10 * scale, bubY + 12 * scale);

    ctx.fillStyle = COLORS.inkDark;
    ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    const qLines = this.wrapText(ctx, lobbyBoss.quote, bubW - 18 * scale, 2);
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, bubX + 10 * scale, bubY + 28 * scale + idx * 14 * scale);
    });
    ctx.restore();
    ctx.restore();

    // Subtle dark slate corner brackets (clean and calm, non-glowing)
    const brk = 8 * scale;
    ctx.save();
    ctx.strokeStyle = '#273852';
    ctx.lineWidth = 1.4;
    const corners = [
      { x: monRect.x, y: monRect.y, dx: 1, dy: 1 },
      { x: monRect.x + monRect.w, y: monRect.y, dx: -1, dy: 1 },
      { x: monRect.x, y: monRect.y + monRect.h, dx: 1, dy: -1 },
      { x: monRect.x + monRect.w, y: monRect.y + monRect.h, dx: -1, dy: -1 },
    ];
    for (const c of corners) {
      ctx.beginPath();
      ctx.moveTo(c.x + c.dx * brk, c.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(c.x, c.y + c.dy * brk);
      ctx.stroke();
    }
    ctx.restore();

    // C. Preparation Card or Onboarding Card
    if (!isUnlocked) {
      // ONBOARDING MODE
      const cardY = monRect.y + monRect.h + gap3;
      const cardRect: Rect = { x: contentX, y: cardY, w: contentW, h: prepCardH };

      this.roundRectPath(ctx, cardRect.x + 2 * scale, cardRect.y + 3 * scale, cardRect.w, cardRect.h, 12 * scale);
      ctx.fillStyle = '#060A13';
      ctx.fill();

      this.roundRectPath(ctx, cardRect.x, cardRect.y, cardRect.w, cardRect.h, 12 * scale);
      ctx.fillStyle = '#111A29';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      this.drawVectorIcon(ctx, 'sparkle', cardRect.x + 18 * scale, cardRect.y + 20 * scale, 6.5 * scale, '#10B981', '#FDE047');
      ctx.fillStyle = '#A7F3D0';
      ctx.font = `900 ${this.fs(12.5, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('入职轻松练习 · 2波新手教学', cardRect.x + 29 * scale, cardRect.y + 20 * scale);

      const stepsInfo = [
        { tag: '1 划切', desc: '横划切碎废字，第2波切「不」冰冻减速' },
        { tag: '2 拼句', desc: '点选【主+动+标】与发光金词装入反击槽' },
        { tag: '3 破盾', desc: '连破2波Boss通关教学，进入轻松练习！' },
      ];
      stepsInfo.forEach((st, idx) => {
        const sy = cardRect.y + 44 * scale + idx * 25 * scale;
        const tagW = 44 * scale;
        const tagH = 17 * scale;
        this.roundRectPath(ctx, cardRect.x + 14 * scale, sy - tagH * 0.5, tagW, tagH, 5 * scale);
        ctx.fillStyle = idx === 2 ? '#9E261B' : '#1E293B';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = idx === 2 ? '#FEF08A' : '#38BDF8';
        ctx.font = `900 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(st.tag, cardRect.x + 14 * scale + tagW * 0.5, sy + 0.5);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = `700 ${this.fs(9.8, scale, 8.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.fillText(st.desc, cardRect.x + 65 * scale, sy + 0.5);
      });

      const lockBarH = 20 * scale;
      const lockBarY = cardRect.y + cardRect.h - lockBarH - 8 * scale;
      this.roundRectPath(ctx, cardRect.x + 12 * scale, lockBarY, cardRect.w - 24 * scale, lockBarH, 6 * scale);
      ctx.fillStyle = '#0B111E';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = `800 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('通关解锁：轻松自由练习 + 标准 / 困难与今日话题', cx, lockBarY + lockBarH * 0.5 + 0.5);

      // Hero CTA: Start Tutorial Match
      const fireBtnW = Math.min(contentW, 296 * scale);
      const fireBtnH = 54 * scale;
      const fireBtnY = cardRect.y + cardRect.h + gap4;
      const fireRect: Rect = { x: cx - fireBtnW * 0.5, y: fireBtnY, w: fireBtnW, h: fireBtnH };

      core.uiButtons.push({
        id: 'lobby_start_tut',
        rect: fireRect,
        action: () => {
          core.bridge.playSound('fire_ultimate');
          core.startTutorialMatch();
        },
      });

      const firePressed = core.pressedButtonId === 'lobby_start_tut';
      const fireOffset = firePressed ? 3 * scale : 0;
      const fireLip = 6 * scale;
      const pulse = 1 + Math.sin(t * 4.5) * 0.018;

      ctx.save();
      const fcx = fireRect.x + fireRect.w * 0.5;
      const fcy = fireRect.y + fireRect.h * 0.5;
      ctx.translate(fcx, fcy);
      ctx.scale(pulse, pulse);
      ctx.translate(-fcx, -fcy);

      this.roundRectPath(ctx, fireRect.x, fireRect.y + fireLip + fireOffset, fireRect.w, fireRect.h - fireLip, 12 * scale);
      ctx.fillStyle = '#063B33';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      const faceH = fireRect.h - fireLip;
      this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 12 * scale);
      ctx.fillStyle = '#10B981';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#059669';
      ctx.fillRect(fireRect.x, fireRect.y + fireOffset + faceH * 0.56, fireRect.w, faceH * 0.44);
      ctx.restore();

      this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 12 * scale);
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      ctx.font = `900 ${this.fs(18, scale, 15)}px ${FONT_STACK}`;
      this.drawIconTextRow(
        ctx,
        'scissors',
        '开始新手教学',
        fireRect.x + fireRect.w * 0.5,
        fireRect.y + fireOffset + faceH * 0.5 + 0.5,
        8.5 * scale,
        7 * scale,
        '#FFFFFF',
        '#FEF08A',
        COLORS.inkDark,
        3.2
      );
      ctx.restore();

      // Prominent Secondary Action Row: [工位语录墙] + [我是老手 · 跳过解锁]
      const secGap = 8 * scale;
      const secY = fireRect.y + fireRect.h + 14 * scale;
      const secH = 34 * scale;
      const qwW = Math.round((fireBtnW - secGap) * 0.42);
      const skipW = fireBtnW - secGap - qwW;
      const qwRect: Rect = { x: fireRect.x, y: secY, w: qwW, h: secH };
      const skipRect: Rect = { x: qwRect.x + qwW + secGap, y: secY, w: skipW, h: secH };

      core.uiButtons.push({
        id: 'lobby_quotewall',
        rect: qwRect,
        action: () => core.toggleQuoteWall(),
      });
      const qwPressed = core.pressedButtonId === 'lobby_quotewall';
      ctx.save();
      if (qwPressed) ctx.translate(0, 1.5);
      this.roundRectPath(ctx, qwRect.x, qwRect.y, qwRect.w, qwRect.h, 8 * scale);
      ctx.fillStyle = '#1B2438';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      this.drawIconTextRow(
        ctx,
        'sparkle',
        quoteCount > 0 ? `语录墙 (${quoteCount})` : '工位语录墙',
        qwRect.x + qwRect.w * 0.5,
        qwRect.y + qwRect.h * 0.5 + 0.5,
        4.8 * scale,
        3.8 * scale,
        '#FEF08A',
        '#F59E0B'
      );
      ctx.restore();

      core.uiButtons.push({
        id: 'lobby_skip_tut_direct',
        rect: skipRect,
        action: () => core.unlockTopicsFromLobby(),
      });
      const skipPressed = core.pressedButtonId === 'lobby_skip_tut_direct';
      ctx.save();
      if (skipPressed) ctx.translate(0, 1.5);
      this.roundRectPath(ctx, skipRect.x, skipRect.y, skipRect.w, skipRect.h, 8 * scale);
      ctx.fillStyle = '#111A29';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#273852';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.font = `800 ${this.fs(9.8, scale, 8.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('我是老手 · 跳过解锁', skipRect.x + skipRect.w * 0.5, skipRect.y + skipRect.h * 0.5 + 0.5);
      ctx.restore();
      return;
    }

    // UNLOCKED MODE: Integrated Match Prep Card ("出勤战备台")
    const prepY = monRect.y + monRect.h + gap3;
    const prepRect: Rect = { x: contentX, y: prepY, w: contentW, h: prepCardH };

    this.roundRectPath(ctx, prepRect.x + 2 * scale, prepRect.y + 3 * scale, prepRect.w, prepRect.h, 12 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, prepRect.x, prepRect.y, prepRect.w, prepRect.h, 12 * scale);
    ctx.fillStyle = '#111A29';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = '#22334F';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 1. Topic / Practice Header Row (Top of Prep Card, original card layout without tabs)
    const topic = core.workplaceTopics[core.currentTopicIndex] ?? core.workplaceTopics[0];
    const isTopicMode = core.lobbyMode === 'topic';
    const isEasyTut = !isTopicMode && core.difficulty === 'easy';
    const tIcon: 'flame' | 'bolt' = isTopicMode ? 'flame' : 'bolt';
    this.drawVectorIcon(
      ctx,
      tIcon,
      prepRect.x + 18 * scale,
      prepRect.y + 19 * scale,
      6.5 * scale,
      isTopicMode ? '#10B981' : '#38BDF8',
      '#FEF08A'
    );

    const actionBtnW = 76 * scale;
    const actionRect: Rect = {
      x: prepRect.x + prepRect.w - actionBtnW - 12 * scale,
      y: prepRect.y + 10 * scale,
      w: actionBtnW,
      h: 22 * scale,
    };
    const titleStartX = prepRect.x + 28 * scale;
    const maxTitleW = Math.max(76 * scale, actionRect.x - titleStartX - 8 * scale);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `900 ${this.fs(12, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const fullTitleText = isTopicMode
      ? `今日话题(${core.dailyDateKey.slice(5)}) · ${topic.title}`
      : isEasyTut
      ? '专项练习 · 新手教学(2波)'
      : '专项练习 · 独立关卡';
    const rawTitleW = ctx.measureText(fullTitleText).width;
    const titleFit = rawTitleW > maxTitleW ? maxTitleW / rawTitleW : 1;
    ctx.save();
    ctx.translate(titleStartX, prepRect.y + 21 * scale);
    if (titleFit < 1) ctx.scale(titleFit, 1);
    ctx.fillText(fullTitleText, 0, 0);
    ctx.restore();

    core.uiButtons.push({
      id: 'lobby_mode_toggle_btn',
      rect: actionRect,
      action: () => core.toggleLobbyMode(),
    });
    this.roundRectPath(ctx, actionRect.x, actionRect.y, actionRect.w, actionRect.h, 6 * scale);
    ctx.fillStyle = isTopicMode ? '#163454' : '#064E3B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = isTopicMode ? '#38BDF8' : '#10B981';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      isTopicMode ? 'bolt' : 'flame',
      isTopicMode ? '切换练习' : '今日话题',
      actionRect.x + actionRect.w * 0.5,
      actionRect.y + actionRect.h * 0.5 + 0.5,
      4.2 * scale,
      3.5 * scale,
      '#FFFFFF',
      isTopicMode ? '#38BDF8' : '#10B981',
      COLORS.inkDark
    );

    // Subtitle description & Streak Honor Badge
    ctx.fillStyle = isTopicMode ? (topic.isSeasonal ? '#FDE047' : '#94A3B8') : '#38BDF8';
    ctx.font = `700 ${this.fs(10, scale, 8.8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const seasonalPrefix = isTopicMode && topic.isSeasonal ? `[${topic.seasonalTag ?? '国内限定'}] ` : '';
    const rawSub = isTopicMode
      ? `${seasonalPrefix}${topic.subtitle}`
      : isEasyTut
      ? '2波教学+后程微加速 · 零话柄+破完2盾冲三星'
      : core.difficulty === 'normal'
      ? '标准专项特训 · 前30s缓起 · 5格3式 4波挑战'
      : '困难高压特训 · 180s 锁槽暗语 5波挑战';
    const subText = this.wrapText(ctx, rawSub, prepRect.w - 32 * scale, 1)[0] ?? rawSub;
    ctx.fillText(subText, prepRect.x + 16 * scale, prepRect.y + 34 * scale);

    const curStarsBest = core.getBestStars(core.difficulty);
    const activeStreakDays = core.getActiveDailyStreak();
    const goalStreakSuffix = isTopicMode && activeStreakDays > 0 ? ` · 连胜${activeStreakDays}天` : '';
    const streakText =
      core.difficulty === 'easy'
        ? `轻松三星：零话柄 + 破完2盾（${curStarsBest}/3星）${goalStreakSuffix}`
        : core.difficulty === 'hell'
        ? `困难三星：破完5盾 + 拿S + 5连击（${curStarsBest}/3星）${goalStreakSuffix}`
        : `标准三星：破完4盾 + 拿S + 4连击（${curStarsBest}/3星）${goalStreakSuffix}`;
    ctx.fillStyle = curStarsBest === 3 ? '#6EE7B7' : '#FACC15';
    ctx.font = `800 ${this.fs(8.6, scale, 7.6)}px ${FONT_STACK}`;
    const goalLineAvailW = prepRect.w - 32 * scale;
    const goalLineW = ctx.measureText(streakText).width;
    const goalLineFit = goalLineW > goalLineAvailW ? goalLineAvailW / goalLineW : 1;
    ctx.save();
    ctx.translate(prepRect.x + 16 * scale, prepRect.y + 51 * scale);
    if (goalLineFit < 1) ctx.scale(goalLineFit, 1);
    ctx.fillText(streakText, 0, 0);
    ctx.restore();

    // Divider line
    ctx.strokeStyle = '#1A263B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(prepRect.x + 12 * scale, prepRect.y + 63 * scale);
    ctx.lineTo(prepRect.x + prepRect.w - 12 * scale, prepRect.y + 63 * scale);
    ctx.stroke();

    // 2. Difficulty Segmented Keycaps (strict single-selection visual + 3-star progress)
    const diffs: {
      id: 'easy' | 'normal' | 'hell';
      label: string;
      desc: string;
      accent: string;
      selBg: string;
      locked: boolean;
    }[] = [
      {
        id: 'easy',
        label: '轻松',
        desc: isTopicMode ? '60s·2盾·冲3星' : '60s·教学·冲3星',
        accent: '#38BDF8',
        selBg: '#163454',
        locked: false,
      },
      {
        id: 'normal',
        label: '标准',
        desc: '120s·4盾·冲3星',
        accent: '#F59E0B',
        selBg: '#3A260C',
        locked: false,
      },
      {
        id: 'hell',
        label: '困难',
        desc: '180s·5盾·冲3星',
        accent: '#F43F5E',
        selBg: '#3D1322',
        locked: false,
      },
    ];
    const diffGap = 6 * scale;
    const diffBtnW = (prepRect.w - 24 * scale - diffGap * 2) / 3;
    const diffBtnH = 43 * scale;
    const diffBtnY = prepRect.y + 71 * scale;

    diffs.forEach((d, idx) => {
      const bx = prepRect.x + 12 * scale + idx * (diffBtnW + diffGap);
      const by = diffBtnY;
      const isSelected = core.difficulty === d.id && !d.locked;
      const btnRect: Rect = { x: bx, y: by, w: diffBtnW, h: diffBtnH };

      core.uiButtons.push({
        id: `lobby_diff_${d.id}`,
        rect: btnRect,
        action: () => core.setDifficulty(d.id),
      });

      const pressed = core.pressedButtonId === `lobby_diff_${d.id}`;
      const pressOff = pressed ? 1.5 * scale : 0;
      const lipH = 3 * scale;

      this.roundRectPath(ctx, bx, by + lipH + pressOff, diffBtnW, diffBtnH - lipH, 8 * scale);
      ctx.fillStyle = '#060A13';
      ctx.fill();

      this.roundRectPath(ctx, bx, by + pressOff, diffBtnW, diffBtnH - lipH, 8 * scale);
      ctx.fillStyle = d.locked ? '#090E18' : isSelected ? d.selBg : '#0B101C';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (isSelected) {
        ctx.strokeStyle = d.accent;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Top active accent bar inside selected keycap so active selection is unmistakable
        ctx.save();
        this.roundRectPath(ctx, bx + 1.5, by + pressOff + 1.5, diffBtnW - 3, diffBtnH - lipH - 3, 6.5 * scale);
        ctx.clip();
        ctx.fillStyle = d.accent;
        ctx.fillRect(bx, by + pressOff, diffBtnW, 3 * scale);
        ctx.restore();
      } else {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const cleared = !d.locked && core.isDifficultyCleared(d.id);
      const bestStars = core.getBestStars(d.id);
      if (d.locked) {
        this.drawPadlockIcon(ctx, bx + diffBtnW - 9 * scale, by + pressOff + 8 * scale, 3.6 * scale, '#64748B');
      } else if (cleared || bestStars > 0) {
        // 3 mini procedural stars showing 3-star progress across ALL difficulties (1..3)
        const shownStars = Math.max(bestStars, cleared ? 1 : 0);
        for (let s = 0; s < 3; s++) {
          this.drawStarIcon(
            ctx,
            bx + diffBtnW - (20.5 - s * 6.2) * scale,
            by + pressOff + 8.5 * scale,
            2.9 * scale,
            s < shownStars,
            '#FACC15',
            '#475569'
          );
        }
      }

      if (isSelected) {
        ctx.fillStyle = d.accent;
        ctx.beginPath();
        ctx.arc(bx + 8 * scale, by + pressOff + 10 * scale, 2.8 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = d.locked ? '#64748B' : isSelected ? '#FFFFFF' : '#94A3B8';
      ctx.font = `900 ${this.fs(11.5, scale, 10)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, bx + diffBtnW * 0.5, by + pressOff + 14.5 * scale);

      ctx.fillStyle = d.locked ? '#64748B' : isSelected ? d.accent : '#64748B';
      ctx.font = `700 ${this.fs(7.6, scale, 6.8)}px ${FONT_STACK}`;
      const descFitW = Math.max(30 * scale, diffBtnW - 8 * scale);
      const rawDescW = ctx.measureText(d.desc).width;
      const descScale = rawDescW > descFitW ? descFitW / rawDescW : 1;
      ctx.save();
      ctx.translate(bx + diffBtnW * 0.5, by + pressOff + 27.5 * scale);
      if (descScale < 1) ctx.scale(descScale, 1);
      ctx.fillText(d.desc, 0, 0);
      ctx.restore();
    });

    // 5. Hero CTA Launch Zone ("开怼！！")
    const fireBtnW = Math.min(contentW, 296 * scale);
    const fireBtnH = 54 * scale;
    const fireBtnY = prepRect.y + prepRect.h + gap4;
    const fireRect: Rect = { x: cx - fireBtnW * 0.5, y: fireBtnY, w: fireBtnW, h: fireBtnH };

    core.uiButtons.push({
      id: 'lobby_start',
      rect: fireRect,
      action: () => {
        core.bridge.playSound('fire_ultimate');
        core.startNewMatch();
      },
    });

    const firePressed = core.pressedButtonId === 'lobby_start';
    const fireOffset = firePressed ? 3 * scale : 0;
    const fireLip = 6 * scale;
    const pulse = 1 + Math.sin(t * 4.5) * 0.016;

    ctx.save();
    const fcx = fireRect.x + fireRect.w * 0.5;
    const fcy = fireRect.y + fireRect.h * 0.5;
    ctx.translate(fcx, fcy);
    ctx.scale(pulse, pulse);
    ctx.translate(-fcx, -fcy);

    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireLip + fireOffset, fireRect.w, fireRect.h - fireLip, 12 * scale);
    ctx.fillStyle = '#881337';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    const faceH = fireRect.h - fireLip;
    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 12 * scale);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(fireRect.x, fireRect.y + fireOffset + faceH * 0.54, fireRect.w, faceH * 0.46);
    ctx.restore();

    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 12 * scale);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'burst',
      '开怼！！',
      fireRect.x + fireRect.w * 0.5,
      fireRect.y + fireOffset + faceH * 0.5 + 0.5,
      10 * scale,
      8 * scale,
      '#FEF9C3',
      '#FEF08A',
      COLORS.inkDark,
      3.8
    );
    ctx.restore();

    // Slogan hint under fire button
    ctx.fillStyle = '#64748B';
    ctx.font = `700 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('划切废字 · 点选好词 · 拼句甩回老板', cx, fireRect.y + fireRect.h + 10 * scale);

    // Prominent Bottom Action Dock below Hero CTA: [工位语录墙] (full width)
    const dockY = fireRect.y + fireRect.h + 24 * scale;
    const dockH = 38 * scale;
    const qwRect: Rect = { x: fireRect.x, y: dockY, w: fireBtnW, h: dockH };

    // Prominent Warm-Gold "工位语录墙" Button
    core.uiButtons.push({
      id: 'lobby_quotewall',
      rect: qwRect,
      action: () => core.toggleQuoteWall(),
    });
    const qwPressed = core.pressedButtonId === 'lobby_quotewall';
    const qwHovered = core.hoveredButtonId === 'lobby_quotewall';
    const qwOffset = qwPressed ? 2 * scale : 0;
    const qwLip = 4 * scale;

    ctx.save();
    this.roundRectPath(ctx, qwRect.x, qwRect.y + qwLip + qwOffset, qwRect.w, qwRect.h - qwLip, 9 * scale);
    ctx.fillStyle = '#78350F';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    const qwFaceH = qwRect.h - qwLip;
    this.roundRectPath(ctx, qwRect.x, qwRect.y + qwOffset, qwRect.w, qwFaceH, 9 * scale);
    ctx.fillStyle = qwHovered ? '#252F4A' : '#1A243B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    this.roundRectPath(ctx, qwRect.x + 1.5, qwRect.y + qwOffset + 1.5, qwRect.w - 3, qwFaceH - 3, 7.5 * scale);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    this.drawVectorIcon(
      ctx,
      'sparkle',
      qwRect.x + 18 * scale,
      qwRect.y + qwOffset + qwFaceH * 0.5,
      6 * scale,
      '#F59E0B',
      '#FDE047'
    );
    ctx.fillStyle = '#FEF08A';
    ctx.font = `900 ${this.fs(11.5, scale, 10)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('工位语录墙', qwRect.x + 29 * scale, qwRect.y + qwOffset + qwFaceH * 0.5 + 0.5);

    // Count tag inside right side of Quote Wall button
    const tagStr = quoteCount > 0 ? `${quoteCount}条` : '3条示范';
    ctx.font = `900 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
    const tagW = Math.max(36 * scale, ctx.measureText(tagStr).width + 12 * scale);
    const tagH = 18 * scale;
    const tagX = qwRect.x + qwRect.w - tagW - 9 * scale;
    const tagY = qwRect.y + qwOffset + (qwFaceH - tagH) * 0.5;
    this.roundRectPath(ctx, tagX, tagY, tagW, tagH, 5 * scale);
    ctx.fillStyle = quoteCount > 0 ? '#D97706' : '#29354D';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = quoteCount > 0 ? '#FFFFFF' : '#FDE68A';
    ctx.textAlign = 'center';
    ctx.fillText(tagStr, tagX + tagW * 0.5, tagY + tagH * 0.5 + 0.5);
    ctx.restore();

    // 6. Persistent Lobby Bottom Footer ("工位速报 & 三步通关秘籍", fills empty 1/4 screen on tall mobile viewports)
    const footerTop = qwRect.y + qwRect.h + 10 * scale;
    const footerAvailH = availBot - footerTop;
    if (footerAvailH >= 32 * scale) {
      const footerH = Math.min(footerAvailH, Math.max(38 * scale, Math.min(64 * scale, footerAvailH * 0.88)));
      const footerRect: Rect = { x: contentX, y: footerTop, w: contentW, h: footerH };

      this.roundRectPath(ctx, footerRect.x + 2 * scale, footerRect.y + 3 * scale, footerRect.w, footerRect.h, 10 * scale);
      ctx.fillStyle = '#060A13';
      ctx.fill();

      this.roundRectPath(ctx, footerRect.x, footerRect.y, footerRect.w, footerRect.h, 10 * scale);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const hasRoomForTwoRows = footerH >= 50 * scale;
      const row1Y = hasRoomForTwoRows ? footerRect.y + 13 * scale : footerRect.y + footerH * 0.5;

      ctx.save();
      ctx.textBaseline = 'middle';

      // Left tag: [工位速报]
      const badgeW = 48 * scale;
      const badgeH = 16 * scale;
      this.roundRectPath(ctx, footerRect.x + 8 * scale, row1Y - badgeH * 0.5, badgeW, badgeH, 4 * scale);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.font = `900 ${this.fs(7.8, scale, 6.8)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('工位速报', footerRect.x + 8 * scale + badgeW * 0.5, row1Y + 0.5);

      // Topic title + Best score
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'left';
      ctx.font = `800 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
      const sumText = `【${topic.title}】· 最高 ${core.meta.bestScore.toLocaleString()}分 · 划切破盾`;
      const maxSumW = footerRect.w - badgeW - 24 * scale;
      const sumLine = this.wrapText(ctx, sumText, maxSumW, 1)[0] ?? sumText;
      ctx.fillText(sumLine, footerRect.x + 14 * scale + badgeW, row1Y + 0.5);

      // Row 2: 3-step cheat sheet
      if (hasRoomForTwoRows) {
        const row2Y = footerRect.y + footerH - 13 * scale;
        ctx.fillStyle = '#64748B';
        ctx.font = `800 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText('① 划切废字  ➔  ② 主谓标连招  ➔  ③ 甩飞破盾', footerRect.x + footerRect.w * 0.5, row2Y);
      }
      ctx.restore();
    }
  }

  private drawStarIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    filled: boolean,
    fillColor = '#FACC15',
    strokeColor = '#64748B'
  ): void {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (Math.PI / 5) * i;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = Math.max(1.2, r * 0.2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1.3, r * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawQuoteWallModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    core.uiButtons = [];

    ctx.save();
    ctx.fillStyle = 'rgba(11, 17, 30, 0.88)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 22 * scale, 346 * scale);
    const cardH = Math.min(stage.h - 24 * scale, 488 * scale);
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    // Clicking outside the modal card (top/bottom/left/right backdrop) closes the Quote Wall while preserving 6px edge forgiveness for inner buttons
    const backdropStrips: Array<{ id: string; rect: Rect }> = [
      { id: 'quote_wall_backdrop_top', rect: { x: stage.x, y: stage.y, w: stage.w, h: Math.max(0, cy - stage.y) } },
      {
        id: 'quote_wall_backdrop_bottom',
        rect: { x: stage.x, y: cy + cardH, w: stage.w, h: Math.max(0, stage.y + stage.h - (cy + cardH)) },
      },
      { id: 'quote_wall_backdrop_left', rect: { x: stage.x, y: cy, w: Math.max(0, cx - stage.x), h: cardH } },
      {
        id: 'quote_wall_backdrop_right',
        rect: { x: cx + cardW, y: cy, w: Math.max(0, stage.x + stage.w - (cx + cardW)), h: cardH },
      },
    ];
    for (const strip of backdropStrips) {
      if (strip.rect.w > 0 && strip.rect.h > 0) {
        core.uiButtons.push({
          id: strip.id,
          rect: strip.rect,
          action: () => core.closeQuoteWall(),
        });
      }
    }

    this.roundRectPath(ctx, cx + 3 * scale, cy + 4 * scale, cardW, cardH, 16 * scale);
    ctx.fillStyle = '#060A13';
    ctx.fill();

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 16 * scale);
    ctx.fillStyle = '#182238';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Top-right procedural vector "X" close button
    const closeXSize = 24 * scale;
    const closeXRect: Rect = {
      x: cx + cardW - closeXSize - 10 * scale,
      y: cy + 10 * scale,
      w: closeXSize,
      h: closeXSize,
    };
    core.uiButtons.push({
      id: 'quote_wall_close_x',
      rect: closeXRect,
      action: () => core.closeQuoteWall(),
    });
    const closeXPressed = core.pressedButtonId === 'quote_wall_close_x';
    ctx.save();
    if (closeXPressed) ctx.translate(0, 1.2);
    this.roundRectPath(ctx, closeXRect.x, closeXRect.y, closeXRect.w, closeXRect.h, 6 * scale);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    ctx.stroke();
    const xPad = 6.5 * scale;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(closeXRect.x + xPad, closeXRect.y + xPad);
    ctx.lineTo(closeXRect.x + closeXRect.w - xPad, closeXRect.y + closeXRect.h - xPad);
    ctx.moveTo(closeXRect.x + closeXRect.w - xPad, closeXRect.y + xPad);
    ctx.lineTo(closeXRect.x + xPad, closeXRect.y + closeXRect.h - xPad);
    ctx.stroke();
    ctx.restore();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(cardW < 330 * scale ? 15 : 16.5, scale, 13)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '工位语录墙 · 我的反杀金句本',
      cx + (cardW - 20 * scale) * 0.5,
      cy + 23 * scale,
      7 * scale,
      5.5 * scale,
      '#F8FAFC',
      COLORS.neonCyan,
      COLORS.inkDark,
      3
    );

    const isRivalTab = core.quoteWallSort === 'rivals';
    const sortedQuotes = isRivalTab ? [] : core.getSortedQuoteWall();
    const rivalReports = core.meta.rivalReports ?? [];
    const totalCount = isRivalTab ? rivalReports.length : sortedQuotes.length;
    const pageSize = isRivalTab ? 3 : 4;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const page = Math.max(0, Math.min(totalPages - 1, core.quoteWallPage));
    const pageQuotes = sortedQuotes.slice(page * pageSize, (page + 1) * pageSize);
    const pageRivals = rivalReports.slice(page * pageSize, (page + 1) * pageSize);

    const isShowingDemo =
      !isRivalTab && (core.meta.quoteWall?.length ?? 0) === 0 && sortedQuotes.some((q) => q.isDemo);

    ctx.fillStyle = isShowingDemo ? '#FDE047' : '#94A3B8';
    ctx.font = `700 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    const wallSubStr = isRivalTab
      ? `已收录 ${rivalReports.length} 条同事战绩 · 复制口令粘贴即可同题PK`
      : isShowingDemo
      ? '系统示范金句 · 你在局内反杀的第一条金句将替换它们！'
      : sortedQuotes.length > 0
      ? `共 ${sortedQuotes.length} 条战绩 · 最高 ${core.meta.bestScore.toLocaleString()}分 · 点星置顶 / 出海报`
      : '每局反击自动按伤害收录最高战绩金句';
    const wallSubFit = this.wrapText(ctx, wallSubStr, cardW - 28 * scale, 1)[0] ?? wallSubStr;
    ctx.fillText(wallSubFit, cx + cardW * 0.5, cy + 42 * scale);

    // Sort Tabs (按伤害 / 最近反杀 / 同题PK) + Pagination Controls
    const barY = cy + 56 * scale;
    const barH = 24 * scale;
    const dmgTabRect: Rect = { x: cx + 14 * scale, y: barY, w: 66 * scale, h: barH };
    const recTabRect: Rect = { x: dmgTabRect.x + dmgTabRect.w + 5 * scale, y: barY, w: 58 * scale, h: barH };
    const pkTabRect: Rect = { x: recTabRect.x + recTabRect.w + 5 * scale, y: barY, w: 62 * scale, h: barH };

    const drawFilterTab = (
      rect: Rect,
      id: string,
      label: string,
      active: boolean,
      onTap: () => void,
      activeBg = '#0F766E',
      activeRim = COLORS.neonCyan
    ) => {
      core.uiButtons.push({ id, rect, action: onTap });
      this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 6 * scale);
      ctx.fillStyle = active ? activeBg : '#0E1626';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (active) {
        ctx.strokeStyle = activeRim;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.fillStyle = active ? '#FFFFFF' : '#94A3B8';
      ctx.font = `800 ${this.fs(8.4, scale, 7.2)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
    };

    drawFilterTab(dmgTabRect, 'qw_sort_damage', '伤害排行', core.quoteWallSort === 'damage', () =>
      core.setQuoteWallSort('damage')
    );
    drawFilterTab(recTabRect, 'qw_sort_recent', '最近反杀', core.quoteWallSort === 'recent', () =>
      core.setQuoteWallSort('recent')
    );
    drawFilterTab(
      pkTabRect,
      'qw_sort_rivals',
      rivalReports.length > 0 ? `同题PK(${rivalReports.length})` : '同题PK',
      isRivalTab,
      () => core.setQuoteWallSort('rivals'),
      '#9A3412',
      '#FACC15'
    );

    if (totalPages > 1) {
      const pBtnW = 24 * scale;
      const nextRect: Rect = { x: cx + cardW - 14 * scale - pBtnW, y: barY, w: pBtnW, h: barH };
      const prevRect: Rect = { x: nextRect.x - 34 * scale - pBtnW, y: barY, w: pBtnW, h: barH };

      const drawPageBtn = (rect: Rect, id: string, sym: string, enabled: boolean, delta: number) => {
        if (enabled) {
          core.uiButtons.push({ id, rect, action: () => core.setQuoteWallPage(delta, pageSize) });
        }
        this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 5 * scale);
        ctx.fillStyle = enabled ? '#1E293B' : '#0B111E';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = enabled ? '#F8FAFC' : '#475569';
        ctx.font = `900 ${this.fs(10, scale, 8.5)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(sym, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      };

      drawPageBtn(prevRect, 'qw_prev_page', '<', page > 0, -1);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `800 ${this.fs(9, scale, 7.8)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${page + 1}/${totalPages}`, prevRect.x + pBtnW + 17 * scale, barY + barH * 0.5 + 0.5);
      drawPageBtn(nextRect, 'qw_next_page', '>', page < totalPages - 1, 1);
    }

    const listY = cy + 88 * scale;
    const listH = cardH - 144 * scale;

    ctx.save();
    this.roundRectPath(ctx, cx + 12 * scale, listY, cardW - 24 * scale, listH, 10 * scale);
    ctx.fillStyle = '#0E1626';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    if (isRivalTab) {
      // Top Paste & Compare CTA inside PK List
      const importBarY = listY + 8 * scale;
      const importBarH = 30 * scale;
      const importRect: Rect = {
        x: cx + 18 * scale,
        y: importBarY,
        w: cardW - 36 * scale,
        h: importBarH,
      };
      core.uiButtons.push({
        id: 'qw_import_rival',
        rect: importRect,
        action: () => core.importRivalBattleCode(),
      });
      const impPressed = core.pressedButtonId === 'qw_import_rival';
      ctx.save();
      if (impPressed) ctx.translate(0, 1.5);
      this.roundRectPath(ctx, importRect.x, importRect.y, importRect.w, importRect.h, 7 * scale);
      ctx.fillStyle = '#0F4C5C';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.font = `900 ${this.fs(10.2, scale, 8.8)}px ${FONT_STACK}`;
      this.drawIconTextRow(
        ctx,
        'bolt',
        '读取剪贴板口令 · 与同事同题 PK',
        importRect.x + importRect.w * 0.5,
        importRect.y + importRect.h * 0.5 + 0.5,
        5.4 * scale,
        4.5 * scale,
        '#FEF9C3',
        '#FDE047'
      );
      ctx.restore();

      const cardsTop = importBarY + importBarH + 8 * scale;
      const cardsAvailH = listY + listH - cardsTop - 8 * scale;

      if (pageRivals.length === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#F8FAFC';
        ctx.font = `800 ${this.fs(11.5, scale, 9.8)}px ${FONT_STACK}`;
        ctx.fillText('暂无同事战绩对照记录', cx + cardW * 0.5, cardsTop + cardsAvailH * 0.36);

        ctx.fillStyle = '#94A3B8';
        ctx.font = `700 ${this.fs(9.4, scale, 8.2)}px ${FONT_STACK}`;
        const guideLines = this.wrapText(
          ctx,
          '打完一局在结算页点「复制战绩口令」发给好友；复制对方发来的口令后，点击上方按钮即可比拼分差并一键同题迎战！',
          cardW - 52 * scale,
          3
        );
        guideLines.forEach((ln, idx) => {
          ctx.fillText(ln, cx + cardW * 0.5, cardsTop + cardsAvailH * 0.52 + idx * 14 * scale);
        });
      } else {
        const gapY = 7 * scale;
        const rH = Math.min(82 * scale, Math.max(66 * scale, Math.floor((cardsAvailH - gapY * 2) / 3)));
        let ry = cardsTop;

        pageRivals.forEach((r, idx) => {
          const cardX = cx + 18 * scale;
          const rW = cardW - 36 * scale;
          const myScore = core.getComparableSelfScore(r);
          const diff = myScore - r.score;
          const winning = diff >= 0;

          this.roundRectPath(ctx, cardX, ry, rW, rH, 8 * scale);
          ctx.fillStyle = winning ? '#132533' : '#251726';
          ctx.fill();
          ctx.strokeStyle = COLORS.inkDark;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = winning ? '#10B981' : '#F43F5E';
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Left Mode/Topic Badge
          const modeShort = r.modeLabel.includes('今日同题') ? r.modeLabel : '自由切磋';
          const tagText = `${modeShort} · ${r.topicTitle}(${r.difficultyLabel})`;
          ctx.fillStyle = '#F8FAFC';
          ctx.font = `900 ${this.fs(10.2, scale, 8.8)}px ${FONT_STACK}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const tagFit = this.wrapText(ctx, tagText, rW - 92 * scale, 1)[0] ?? tagText;
          ctx.fillText(tagFit, cardX + 9 * scale, ry + 14 * scale);

          // Top-Right Delta Badge
          const deltaStr = winning ? `你领先 +${diff}` : `待反超 ${Math.abs(diff)}`;
          ctx.font = `900 ${this.fs(8.2, scale, 7.2)}px ${MONO_STACK}`;
          const dBadgeW = Math.max(58 * scale, ctx.measureText(deltaStr).width + 12 * scale);
          const dBadgeH = 16 * scale;
          const dBadgeX = cardX + rW - dBadgeW - 7 * scale;
          const dBadgeY = ry + 6 * scale;
          this.roundRectPath(ctx, dBadgeX, dBadgeY, dBadgeW, dBadgeH, 4 * scale);
          ctx.fillStyle = winning ? '#065F46' : '#9F1239';
          ctx.fill();
          ctx.strokeStyle = COLORS.inkDark;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = winning ? '#A7F3D0' : '#FECDD3';
          ctx.textAlign = 'center';
          ctx.fillText(deltaStr, dBadgeX + dBadgeW * 0.5, dBadgeY + dBadgeH * 0.5 + 0.3);

          // Bottom-Right Challenge CTA
          const chW = 58 * scale;
          const chH = 21 * scale;
          const chRect: Rect = {
            x: cardX + rW - chW - 7 * scale,
            y: ry + rH - chH - 7 * scale,
            w: chW,
            h: chH,
          };
          core.uiButtons.push({
            id: `qw_challenge_${idx}`,
            rect: chRect,
            action: () => core.challengeRivalTopic(r),
          });
          this.roundRectPath(ctx, chRect.x, chRect.y, chRect.w, chRect.h, 5 * scale);
          ctx.fillStyle = COLORS.coralTop;
          ctx.fill();
          ctx.strokeStyle = COLORS.inkDark;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#FEF9C3';
          ctx.font = `900 ${this.fs(8.4, scale, 7.4)}px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText('同题迎战', chRect.x + chRect.w * 0.5, chRect.y + chRect.h * 0.5 + 0.4);

          // Rival Score / Grade / Shields / Career Rank
          const infoMaxW = Math.max(90 * scale, chRect.x - (cardX + 9 * scale) - 6 * scale);
          const rankFrag = r.careerRankTitle ? ` · ${r.careerRankTitle}` : '';
          const scoreLine = `对手 ${r.score}分[${r.grade}] · 破${r.shieldsBroken}盾${rankFrag}`;
          ctx.fillStyle = '#FDE047';
          ctx.font = `800 ${this.fs(9.2, scale, 8)}px ${MONO_STACK}`;
          ctx.textAlign = 'left';
          const scoreLineFit = this.wrapText(ctx, scoreLine, infoMaxW, 1)[0] ?? scoreLine;
          ctx.fillText(scoreLineFit, cardX + 9 * scale, ry + rH * 0.54);

          // Best Quote or Self Score Benchmark
          const subLine = r.bestQuote
            ? `金句：“${r.bestQuote}”`
            : `我方基准：${myScore.toLocaleString()}分`;
          ctx.fillStyle = r.bestQuote ? '#CBD5E1' : '#94A3B8';
          ctx.font = `700 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
          const subFit = this.wrapText(ctx, subLine, infoMaxW, 1)[0] ?? subLine;
          ctx.fillText(subFit, cardX + 9 * scale, ry + rH - 12 * scale);

          ry += rH + gapY;
        });
      }
    } else if (pageQuotes.length === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${this.fs(12, scale, 10)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('暂无反杀记录，快去局内切碎老板话术吧！', cx + cardW * 0.5, listY + listH * 0.5);
    } else {
      const gapY = 7 * scale;
      const padV = 8 * scale;
      const qH = Math.min(72 * scale, Math.max(52 * scale, Math.floor((listH - padV * 2 - gapY * 3) / 4)));
      let qy = listY + padV;

      pageQuotes.forEach((q, idx) => {
        const globalIdx = page * pageSize + idx;
        const cardX = cx + 18 * scale;
        const qW = cardW - 36 * scale;

        this.roundRectPath(ctx, cardX, qy, qW, qH, 8 * scale);
        ctx.fillStyle = q.pinned ? '#1E293B' : globalIdx === 0 ? '#1A263D' : '#141D30';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (q.pinned || globalIdx === 0) {
          ctx.strokeStyle = q.pinned ? '#FACC15' : COLORS.neonCyan;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Top-Left Rank / Pinned / Demo Badge
        const isDemoQuote = Boolean(q.isDemo);
        const rBadgeW = isDemoQuote ? 42 * scale : 32 * scale;
        const rBadgeH = 15 * scale;
        this.roundRectPath(ctx, cardX + 7 * scale, qy + 7 * scale, rBadgeW, rBadgeH, 4 * scale);
        ctx.fillStyle = isDemoQuote
          ? '#0F4C5C'
          : q.pinned
          ? '#B45309'
          : globalIdx === 0
          ? '#C93B2B'
          : globalIdx === 1
          ? '#D97706'
          : '#334155';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        if (isDemoQuote) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = isDemoQuote ? '#E0F2FE' : q.pinned ? '#FEF08A' : '#FFFFFF';
        ctx.font = `900 ${this.fs(7.6, scale, 6.6)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          isDemoQuote ? '系统示范' : q.pinned ? '置顶' : `#${globalIdx + 1}`,
          cardX + 7 * scale + rBadgeW * 0.5,
          qy + 7 * scale + rBadgeH * 0.5
        );

        // Top-Right Pin Star Button
        const pinRect: Rect = {
          x: cardX + qW - 26 * scale,
          y: qy + 4 * scale,
          w: 22 * scale,
          h: 20 * scale,
        };
        core.uiButtons.push({
          id: `qw_pin_${idx}`,
          rect: pinRect,
          action: () => core.toggleQuotePin(q),
        });
        this.drawStarIcon(
          ctx,
          pinRect.x + pinRect.w * 0.5,
          pinRect.y + pinRect.h * 0.5,
          5.6 * scale,
          Boolean(q.pinned),
          '#FACC15',
          isDemoQuote ? '#334155' : '#64748B'
        );

        // Original Boss Quote
        ctx.fillStyle = '#CBD5E1';
        ctx.font = `700 ${this.fs(8.4, scale, 7.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const origStr = `原话：${q.sourceSentence || '（老板派活）'}`;
        const origStartX = cardX + 12 * scale + rBadgeW;
        const origFit = this.wrapText(ctx, origStr, Math.max(60 * scale, pinRect.x - origStartX - 4 * scale), 1)[0] ?? origStr;
        ctx.fillText(origFit, origStartX, qy + 14.5 * scale);

        // Bottom-Right Single Poster Export Chip ("晒图")
        const posterBtnW = 42 * scale;
        const posterBtnH = 20 * scale;
        const posterRect: Rect = {
          x: cardX + qW - posterBtnW - 6 * scale,
          y: qy + qH - posterBtnH - 6 * scale,
          w: posterBtnW,
          h: posterBtnH,
        };
        core.uiButtons.push({
          id: `qw_poster_${idx}`,
          rect: posterRect,
          action: () => core.openQuotePoster(q),
        });
        this.roundRectPath(ctx, posterRect.x, posterRect.y, posterRect.w, posterRect.h, 5 * scale);
        ctx.fillStyle = '#0F766E';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText('出海报', posterRect.x + posterRect.w * 0.5, posterRect.y + posterRect.h * 0.5 + 0.5);

        // Player Counter-Sentence & Stats
        const textMaxW = Math.max(80 * scale, posterRect.x - (cardX + 10 * scale) - 6 * scale);
        ctx.fillStyle = '#FEF08A';
        ctx.font = `900 ${this.fs(10.8, scale, 9.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        const counterFit = this.wrapText(ctx, `反杀：“${q.text}”`, textMaxW, 1)[0] ?? `反杀：“${q.text}”`;
        ctx.fillText(counterFit, cardX + 8 * scale, qy + qH * 0.54);

        const weaknessTag = q.hitWeakness ? '·弱点' : '';
        const topicPrefix = q.topicTitle ? `${q.topicTitle} · ` : '';
        const statStr = `${topicPrefix}${q.damage}伤 · ${q.comboTitle}${weaknessTag}`;
        ctx.fillStyle = q.hitWeakness ? '#F87171' : COLORS.neonCyan;
        ctx.font = `800 ${this.fs(8, scale, 7)}px ${MONO_STACK}`;
        const statFit = this.wrapText(ctx, statStr, textMaxW, 1)[0] ?? statStr;
        ctx.fillText(statFit, cardX + 8 * scale, qy + qH - 11 * scale);

        qy += qH + gapY;
      });
    }
    ctx.restore();

    const btnGap = 8 * scale;
    const halfBtnW = (cardW - 40 * scale - btnGap) * 0.5;
    const btnH = 38 * scale;
    const btnY = cy + cardH - 48 * scale;

    const shareRect: Rect = { x: cx + 20 * scale, y: btnY, w: halfBtnW, h: btnH };
    const closeRect: Rect = { x: cx + 20 * scale + halfBtnW + btnGap, y: btnY, w: halfBtnW, h: btnH };

    this.drawModalButton(
      ctx,
      core,
      shareRect,
      'quote_wall_share',
      isRivalTab ? '保存PK对照图' : '保存语录合集',
      '#14695A',
      '#FFFFFF',
      () =>
        core.exportSnapshotCard(
          { x: cx, y: cy, w: cardW, h: cardH },
          isRivalTab ? '工位PK战绩对照图.png' : '工位语录墙_合集卡.png'
        ),
      'sparkle'
    );

    this.drawModalButton(
      ctx,
      core,
      closeRect,
      'quote_wall_close',
      '关闭语录墙',
      COLORS.coralTop,
      '#FEF9C3',
      () => core.closeQuoteWall()
    );

    ctx.restore();
  }

  private drawSingleQuotePosterModal(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    q: FiredQuoteRecord
  ): void {
    const { stage, scale } = core.layout;
    core.uiButtons = [];

    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 28 * scale, 332 * scale);
    const posterH = Math.min(stage.h - 90 * scale, 434 * scale);
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const posterY = stage.y + Math.max(14 * scale, (stage.h - posterH - 58 * scale) * 0.5);

    // Pure Shareable Poster Card (Zero interactive buttons inside this bounds!)
    this.roundRectPath(ctx, cx + 4 * scale, posterY + 5 * scale, cardW, posterH, 16 * scale);
    ctx.fillStyle = '#04070E';
    ctx.fill();

    this.roundRectPath(ctx, cx, posterY, cardW, posterH, 16 * scale);
    ctx.fillStyle = '#131C2E';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = q.hitWeakness ? '#F43F5E' : COLORS.neonCyan;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Header Band
    const headH = 48 * scale;
    this.roundRectPath(ctx, cx + 3, posterY + 3, cardW - 6, headH, 13 * scale);
    ctx.fillStyle = q.hitWeakness ? '#9E261B' : '#0F4C5C';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(15, scale, 12.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'burst',
      '《字面意思》· 工位反杀海报',
      cx + cardW * 0.43,
      posterY + headH * 0.5 + 2,
      7 * scale,
      5 * scale,
      '#FEF9C3',
      '#FDE047',
      COLORS.inkDark,
      2.8
    );

    // Tilted Grade Stamp
    const gradeColor =
      q.grade === 'SSS'
        ? '#C93B2B'
        : q.grade === 'S'
        ? '#D97706'
        : q.grade === 'A'
        ? '#0369A1'
        : '#334155';
    ctx.save();
    ctx.translate(cx + cardW - 34 * scale, posterY + headH * 0.5 + 3 * scale);
    ctx.rotate(-0.14);
    const stampW = 44 * scale;
    const stampH = 26 * scale;
    this.roundRectPath(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 5 * scale);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = gradeColor;
    ctx.textAlign = 'center';
    ctx.font = `900 ${this.fs(14, scale, 11)}px ${MONO_STACK}`;
    ctx.fillText(q.grade, 0, -2 * scale);
    ctx.font = `800 ${this.fs(6.8, scale, 6)}px ${FONT_STACK}`;
    ctx.fillText('战报评级', 0, 8 * scale);
    ctx.restore();

    const padX = 16 * scale;
    const innerW = cardW - padX * 2;

    // Boss Shocked Reaction Strip (Mini Comic Boss + Check-in Streak)
    const reactY = posterY + headH + 9 * scale;
    const reactH = 48 * scale;
    this.roundRectPath(ctx, cx + padX, reactY, innerW, reactH, 9 * scale);
    ctx.fillStyle = '#0D1526';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    const portW = 52 * scale;
    ctx.save();
    this.roundRectPath(ctx, cx + padX + 2, reactY + 2, portW, reactH - 4, 7 * scale);
    ctx.fillStyle = COLORS.officeWall;
    ctx.fill();
    ctx.clip();
    const miniDeskY = reactY + reactH - 7 * scale;
    const miniBossRect: Rect = {
      x: cx + padX + 1 * scale,
      y: reactY + 2 * scale,
      w: portW,
      h: reactH - 7 * scale,
    };
    this.drawComicBoss(
      ctx,
      core,
      miniBossRect,
      miniDeskY,
      q.bossVisualId ?? 'supervisor_cui',
      q.hitWeakness ? 'shocked' : 'dizzy'
    );
    ctx.fillStyle = COLORS.deskTop;
    ctx.fillRect(cx + padX, miniDeskY, portW + 4, 8 * scale);
    ctx.restore();

    const reactTextX = cx + padX + portW + 10 * scale;
    const reactTextMaxW = Math.max(80 * scale, innerW - portW - 18 * scale);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FEF08A';
    ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    const reactHeadline = `${q.bossName ?? '主管'} 被这句话当场噎住！`;
    const reactFit = this.wrapText(ctx, reactHeadline, reactTextMaxW, 1)[0] ?? reactHeadline;
    ctx.fillText(reactFit, reactTextX, reactY + 16 * scale);

    ctx.fillStyle = q.dailyStreak && q.dailyStreak > 0 ? '#34D399' : '#94A3B8';
    ctx.font = `800 ${this.fs(8.6, scale, 7.4)}px ${FONT_STACK}`;
    const streakStr = q.dailyStreak && q.dailyStreak > 0 ? ` · 打卡第${q.dailyStreak}天` : '';
    const reactMeta = `${q.topicTitle ?? '职场交锋'} · ${q.difficultyLabel ?? '实战'}模式${streakStr}`;
    const reactMetaFit = this.wrapText(ctx, reactMeta, reactTextMaxW, 1)[0] ?? reactMeta;
    ctx.fillText(reactMetaFit, reactTextX, reactY + 34 * scale);

    // Boss Original Quote Kraft Block
    const bossBoxY = reactY + reactH + 9 * scale;
    const bossBoxH = 58 * scale;
    this.roundRectPath(ctx, cx + padX, bossBoxY, innerW, bossBoxH, 10 * scale);
    ctx.fillStyle = '#E6D5B8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    this.drawKraftGrain(ctx, cx + padX, bossBoxY, innerW, bossBoxH, 41, scale);
    ctx.restore();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.font = `900 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText('老板原话投喂：', cx + padX + 10 * scale, bossBoxY + 13 * scale);

    this.drawCutHighlightSentence(
      ctx,
      q.sourceSentence || '这个很简单，今晚顺便搞定！',
      q.text,
      cx + padX + 10 * scale,
      bossBoxY + 30 * scale,
      innerW - 20 * scale,
      2,
      15 * scale,
      this.fs(10.8, scale, 9.2),
      scale
    );

    // Comic Scissors Divider
    const divY = bossBoxY + bossBoxH + 14 * scale;
    ctx.strokeStyle = '#273852';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + padX, divY);
    ctx.lineTo(cx + cardW * 0.5 - 56 * scale, divY);
    ctx.moveTo(cx + cardW * 0.5 + 56 * scale, divY);
    ctx.lineTo(cx + cardW - padX, divY);
    ctx.stroke();

    ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'scissors',
      '当场断章反杀',
      cx + cardW * 0.5,
      divY,
      5.5 * scale,
      4 * scale,
      '#38BDF8',
      '#F87171',
      COLORS.inkDark
    );

    // Giant Hero Counter-Sentence Card
    const heroY = divY + 13 * scale;
    const heroH = Math.max(82 * scale, posterH - (heroY - posterY) - 86 * scale);
    this.roundRectPath(ctx, cx + padX + 3 * scale, heroY + 4 * scale, innerW, heroH, 12 * scale);
    ctx.fillStyle = '#070B14';
    ctx.fill();

    this.roundRectPath(ctx, cx + padX, heroY, innerW, heroH, 12 * scale);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = COLORS.kraftTileBot;
    ctx.fillRect(cx + padX, heroY + heroH - 10 * scale, innerW, 10 * scale);
    this.drawKraftGrain(ctx, cx + padX, heroY, innerW, heroH, q.text.charCodeAt(0) || 17, scale);
    ctx.restore();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    this.roundRectPath(ctx, cx + padX + 5 * scale, heroY + 5 * scale, innerW - 10 * scale, heroH - 10 * scale, 8 * scale);
    ctx.strokeStyle = q.hitWeakness ? '#C93B2B' : '#B45309';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const quoteDisplay = `“${q.text}”`;
    const heroFontPx = this.fs(quoteDisplay.length <= 6 ? 25 : quoteDisplay.length <= 9 ? 20 : 16, scale, 14);
    ctx.font = `900 ${heroFontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    const heroLines = this.wrapText(ctx, quoteDisplay, innerW - 26 * scale, 2);
    const lineStep = heroFontPx * 1.24;
    const startTextY = heroY + heroH * 0.5 - ((heroLines.length - 1) * lineStep) * 0.5;
    heroLines.forEach((ln, idx) => {
      const ty = startTextY + idx * lineStep;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(ln, cx + cardW * 0.5, ty);
      ctx.fillStyle = '#991B1B';
      ctx.fillText(ln, cx + cardW * 0.5, ty);
    });

    // Stat Tiles below Hero Card
    const statY = heroY + heroH + 11 * scale;
    const statH = 44 * scale;
    const statGap = 8 * scale;
    const leftStatW = Math.round((innerW - statGap) * 0.42);
    const rightStatW = innerW - statGap - leftStatW;

    const drawStatTile = (x: number, w: number, val: string, lbl: string, col: string) => {
      this.roundRectPath(ctx, x, statY, w, statH, 8 * scale);
      ctx.fillStyle = '#0D1526';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = col;
      ctx.font = `900 ${this.fs(13.5, scale, 11)}px ${MONO_STACK}`;
      const valFit = this.wrapText(ctx, val, w - 10 * scale, 1)[0] ?? val;
      ctx.fillText(valFit, x + w * 0.5, statY + 16 * scale);
      ctx.fillStyle = '#94A3B8';
      ctx.font = `800 ${this.fs(8.2, scale, 7.2)}px ${FONT_STACK}`;
      ctx.fillText(lbl, x + w * 0.5, statY + 33 * scale);
    };

    drawStatTile(cx + padX, leftStatW, `${q.damage}`, '单发伤害', q.hitWeakness ? '#F87171' : '#FB923C');
    drawStatTile(
      cx + padX + leftStatW + statGap,
      rightStatW,
      `${q.comboTitle}${q.hitWeakness ? '·弱点' : ''}`,
      q.hitWeakness ? '命中老板弱点 ×1.55' : '反杀句式判定',
      q.hitWeakness ? '#FDE047' : COLORS.neonCyan
    );

    // Clean Footer Signature
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '工位语录墙认证 · 把老板废话切碎甩回去',
      cx + cardW * 0.5,
      posterY + posterH - 16 * scale,
      4.5 * scale,
      4 * scale,
      '#64748B',
      '#F59E0B'
    );

    // Action Buttons BELOW the clean Poster bounds
    const btnGap = 10 * scale;
    const btnY = posterY + posterH + 12 * scale;
    const btnH = 40 * scale;
    const saveW = Math.round((cardW - btnGap) * 0.6);
    const backW = cardW - btnGap - saveW;

    this.drawModalButton(
      ctx,
      core,
      { x: cx, y: btnY, w: saveW, h: btnH },
      'poster_save',
      '存为图片分享',
      '#14695A',
      '#FFFFFF',
      () => core.exportSnapshotCard({ x: cx, y: posterY, w: cardW, h: posterH }, '工位反杀金句海报.png'),
      'sparkle'
    );

    this.drawModalButton(
      ctx,
      core,
      { x: cx + saveW + btnGap, y: btnY, w: backW, h: btnH },
      'poster_back',
      core.state === 'SETTLEMENT'
        ? core.showComparisonShareModal
          ? '返回对照图'
          : '返回结算'
        : '返回语录墙',
      COLORS.coralTop,
      '#FEF9C3',
      () => core.closeQuotePoster()
    );

    ctx.restore();
  }

  private layoutCutHighlightLines(
    ctx: CanvasRenderingContext2D,
    sourceSentence: string,
    counterSentence: string,
    maxW: number,
    maxLines: number,
    fontPx: number,
    scale: number,
    showQuoteMarks = true
  ): { text: string; kept: boolean; isQuoteMark: boolean }[][] {
    const runs = computeQuoteCutRuns(sourceSentence, counterSentence);
    interface DiffChar {
      ch: string;
      kept: boolean;
      isQuoteMark: boolean;
    }
    const chars: DiffChar[] = [];
    if (showQuoteMarks) {
      chars.push({ ch: '“', kept: false, isQuoteMark: true });
    }
    for (const run of runs) {
      for (const ch of Array.from(run.text)) {
        chars.push({ ch, kept: run.kept, isQuoteMark: false });
      }
    }
    if (showQuoteMarks) {
      chars.push({ ch: '”', kept: false, isQuoteMark: true });
    }

    const regFont = `600 ${fontPx}px ${FONT_STACK}`;
    const boldFont = `900 ${fontPx}px ${FONT_STACK}`;
    const transitionPad = 2.6 * scale;

    const charW = (c: DiffChar): number => {
      ctx.font = c.kept ? boldFont : regFont;
      return ctx.measureText(c.ch).width;
    };

    const stepW = (prev: DiffChar | undefined, cur: DiffChar): number => {
      const gap = prev && prev.kept !== cur.kept ? transitionPad : 0;
      return gap + charW(cur);
    };

    const rawLines: DiffChar[][] = [];
    let curLine: DiffChar[] = [];
    let curW = 0;

    for (let idx = 0; idx < chars.length; idx++) {
      const c = chars[idx];
      const prev = curLine[curLine.length - 1];
      const sw = stepW(prev, c);
      const trailingPad = c.kept ? 1.6 * scale : 0;
      if (curLine.length > 0 && curW + sw + trailingPad > maxW) {
        if (rawLines.length + 1 >= maxLines) {
          ctx.font = regFont;
          const ellW = ctx.measureText('...').width;
          while (curLine.length > 0) {
            const lastChar = curLine[curLine.length - 1];
            const ellGap = lastChar.kept ? transitionPad : 0;
            if (curW + ellGap + ellW <= maxW) break;
            const popped = curLine.pop()!;
            const newPrev = curLine[curLine.length - 1];
            curW -= stepW(newPrev, popped);
          }
          for (const ec of ['.', '.', '.']) {
            curLine.push({ ch: ec, kept: false, isQuoteMark: true });
          }
          rawLines.push(curLine);
          curLine = [];
          break;
        }
        rawLines.push(curLine);
        curLine = [c];
        curW = (c.kept ? 1.6 * scale : 0) + charW(c);
      } else {
        if (curLine.length === 0 && c.kept) {
          curW += 1.6 * scale;
        }
        curLine.push(c);
        curW += sw;
      }
    }
    if (curLine.length > 0 && rawLines.length < maxLines) {
      rawLines.push(curLine);
    }

    return rawLines.map((lineChars) => {
      const spans: { text: string; kept: boolean; isQuoteMark: boolean }[] = [];
      for (const c of lineChars) {
        const last = spans[spans.length - 1];
        if (last && last.kept === c.kept && last.isQuoteMark === c.isQuoteMark) {
          last.text += c.ch;
        } else {
          spans.push({ text: c.ch, kept: c.kept, isQuoteMark: c.isQuoteMark });
        }
      }
      return spans;
    });
  }

  private drawCutHighlightSentence(
    ctx: CanvasRenderingContext2D,
    sourceSentence: string,
    counterSentence: string,
    x: number,
    firstLineCenterY: number,
    maxW: number,
    maxLines: number,
    lineH: number,
    fontPx: number,
    scale: number,
    showQuoteMarks = true
  ): number {
    const lines = this.layoutCutHighlightLines(
      ctx,
      sourceSentence,
      counterSentence,
      maxW,
      maxLines,
      fontPx,
      scale,
      showQuoteMarks
    );

    const regFont = `600 ${fontPx}px ${FONT_STACK}`;
    const boldFont = `900 ${fontPx}px ${FONT_STACK}`;
    const transitionPad = 2.6 * scale;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    lines.forEach((spans, lineIdx) => {
      const cy = firstLineCenterY + lineIdx * lineH;
      let drawX = x;
      let prevSp: { kept: boolean } | undefined;

      for (const sp of spans) {
        if (prevSp && prevSp.kept !== sp.kept) {
          drawX += transitionPad;
        } else if (!prevSp && sp.kept) {
          drawX += 1.6 * scale;
        }

        ctx.font = sp.kept ? boldFont : regFont;
        const spW = ctx.measureText(sp.text).width;

        if (sp.kept) {
          const padX = 1.6 * scale;
          const boxH = fontPx * 1.24;
          this.roundRectPath(
            ctx,
            drawX - padX,
            cy - boxH * 0.5,
            spW + padX * 2,
            boxH,
            3.5 * scale
          );
          ctx.fillStyle = '#FEF08A';
          ctx.fill();
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = Math.max(1, 1.15 * scale);
          ctx.stroke();

          ctx.fillStyle = '#991B1B';
          ctx.fillText(sp.text, drawX, cy + 0.3);
        } else if (sp.isQuoteMark) {
          ctx.fillStyle = '#57534E';
          ctx.fillText(sp.text, drawX, cy + 0.3);
        } else {
          ctx.fillStyle = '#78716C';
          ctx.fillText(sp.text, drawX, cy + 0.3);

          ctx.strokeStyle = 'rgba(201, 59, 43, 0.8)';
          ctx.lineWidth = Math.max(1.2, 1.35 * scale);
          ctx.beginPath();
          ctx.moveTo(drawX + 0.4 * scale, cy + 0.5);
          ctx.lineTo(drawX + spW - 0.4 * scale, cy - 0.3);
          ctx.stroke();
        }
        drawX += spW;
        prevSp = sp;
      }
    });

    ctx.restore();
    return lines.length;
  }

  private drawComparisonShareModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const sum = core.settlement;
    if (!sum) return;
    const { stage, scale } = core.layout;
    core.uiButtons = [];

    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 18, 0.92)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 22 * scale, 344 * scale);
    const btnH = 38 * scale;
    const btnGapTop = 12 * scale;
    const maxPosterH = stage.h - 22 * scale - btnGapTop - btnH;

    const padX = 14 * scale;
    const innerW = cardW - padX * 2;
    const pairs = sum.topQuotes.slice(0, 3);
    const pairCount = pairs.length;

    // Pre-measure each pair's wrapped original lines so cards hug content cleanly (no dead middle gap)
    const origTagW = 28 * scale;
    const diffMaxW = innerW - origTagW - 24 * scale;
    const diffFontPx = this.fs(pairCount === 1 ? 12 : pairCount === 2 ? 11.2 : 10.6, scale, 9.2);
    const diffLineH = Math.round(diffFontPx * 1.46);
    const maxOrigLines = 2;

    const pairLineCounts = pairs.map((q) => {
      const wrapped = this.layoutCutHighlightLines(
        ctx,
        q.sourceSentence || '（老板派活长句）',
        q.text,
        diffMaxW,
        maxOrigLines,
        diffFontPx,
        scale,
        true
      );
      return Math.max(1, wrapped.length);
    });

    // Balanced vertical rhythm across top, middle, and bottom
    let headH = 50 * scale;
    let heroH = 66 * scale;
    let secLabelH = 20 * scale;
    let footH = 32 * scale;
    let sectionGap = 11 * scale;
    let pairGap = 10 * scale;
    let innerMetaY = 14 * scale;
    let innerOrigOffset = 34 * scale;
    let sepAfterOrig = 7 * scale;
    let cntAfterSep = 14 * scale;
    let innerBotPad = 16 * scale;

    const calcPairHeights = (): number[] =>
      pairLineCounts.map((lc) => {
        const origBottom = innerOrigOffset + (lc - 1) * diffLineH + diffFontPx * 0.6;
        const counterY = origBottom + sepAfterOrig + cntAfterSep;
        return Math.round(counterY + innerBotPad);
      });

    let pairHeights = calcPairHeights();
    let pairsBlockH =
      pairCount === 0
        ? 104 * scale
        : pairHeights.reduce((a, b) => a + b, 0) + pairGap * Math.max(0, pairCount - 1);

    const calcChromeH = (): number =>
      headH + sectionGap + heroH + sectionGap + secLabelH + 8 * scale + sectionGap + footH + 10 * scale;

    let desiredPosterH = Math.round(calcChromeH() + pairsBlockH);

    // Gentle compression fallback only on unusually short viewports
    if (desiredPosterH > maxPosterH) {
      const ratio = Math.max(0.76, maxPosterH / desiredPosterH);
      headH = Math.round(headH * ratio);
      heroH = Math.round(heroH * ratio);
      secLabelH = Math.round(secLabelH * ratio);
      footH = Math.round(footH * ratio);
      sectionGap = Math.max(6 * scale, Math.round(sectionGap * ratio));
      pairGap = Math.max(6 * scale, Math.round(pairGap * ratio));
      innerMetaY = Math.max(11 * scale, Math.round(innerMetaY * ratio));
      innerOrigOffset = Math.max(26 * scale, Math.round(innerOrigOffset * ratio));
      sepAfterOrig = Math.max(5 * scale, Math.round(sepAfterOrig * ratio));
      cntAfterSep = Math.max(11 * scale, Math.round(cntAfterSep * ratio));
      innerBotPad = Math.max(12 * scale, Math.round(innerBotPad * ratio));
      pairHeights = calcPairHeights();
      pairsBlockH =
        pairCount === 0
          ? Math.max(82 * scale, maxPosterH - calcChromeH())
          : pairHeights.reduce((a, b) => a + b, 0) + pairGap * Math.max(0, pairCount - 1);
      desiredPosterH = Math.round(calcChromeH() + pairsBlockH);
    }

    const posterH = Math.min(maxPosterH, desiredPosterH);
    const totalStackH = posterH + btnGapTop + btnH;
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const posterY = stage.y + Math.max(11 * scale, (stage.h - totalStackH) * 0.5);
    const posterRect: Rect = { x: cx, y: posterY, w: cardW, h: posterH };

    // =========================================================================
    // Pure Shareable Comparison Card (Zero interactive buttons inside bounds!)
    // =========================================================================
    this.roundRectPath(ctx, cx + 4 * scale, posterY + 5 * scale, cardW, posterH, 16 * scale);
    ctx.fillStyle = '#04070E';
    ctx.fill();

    this.roundRectPath(ctx, cx, posterY, cardW, posterH, 16 * scale);
    ctx.fillStyle = '#121B2E';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = sum.victory ? '#F59E0B' : '#F43F5E';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 1. Editorial Masthead
    const isOvertime = !sum.victory && sum.outcome === 'overtime_fail';
    this.roundRectPath(ctx, cx + 3, posterY + 3, cardW - 6, headH, 13 * scale);
    ctx.fillStyle = sum.victory ? '#14695A' : isOvertime ? '#B45309' : '#9E261B';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(14, scale, 11.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'scissors',
      '《字面意思》· 原话 vs 反杀对照',
      cx + cardW * 0.41,
      posterY + headH * 0.38,
      6.5 * scale,
      5 * scale,
      '#FEF9C3',
      '#FDE047',
      COLORS.inkDark,
      2.5
    );

    const streakSuffix = sum.dailyStreak && sum.dailyStreak > 0 ? ` · ${sum.dailyStreak}天连胜` : '';
    const subMasthead = sum.topicMode === 'daily'
      ? `今日同题 · ${sum.topicTitle} · ${sum.difficultyLabel}${streakSuffix}`
      : `专项练习 · ${sum.difficultyLabel}模式`;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 ${this.fs(8.8, scale, 7.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    const subFit = this.wrapText(ctx, subMasthead, cardW - 90 * scale, 1)[0] ?? subMasthead;
    ctx.fillText(subFit, cx + cardW * 0.41, posterY + headH * 0.74);

    // Tilted Grade Stamp
    const gradeColor =
      sum.damageGrade === 'SSS'
        ? '#C93B2B'
        : sum.damageGrade === 'S'
        ? '#D97706'
        : sum.damageGrade === 'A'
        ? '#0369A1'
        : '#334155';
    ctx.save();
    ctx.translate(cx + cardW - 34 * scale, posterY + headH * 0.5 + 2 * scale);
    ctx.rotate(-0.14);
    const stampW = 46 * scale;
    const stampH = 28 * scale;
    this.roundRectPath(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 5 * scale);
    ctx.fillStyle = COLORS.kraftTileTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = gradeColor;
    ctx.textAlign = 'center';
    ctx.font = `900 ${this.fs(14, scale, 11)}px ${MONO_STACK}`;
    ctx.fillText(sum.damageGrade, 0, -3 * scale);
    ctx.font = `800 ${this.fs(6.8, scale, 6)}px ${FONT_STACK}`;
    ctx.fillText('战绩评级', 0, 8.5 * scale);
    ctx.restore();

    // 2. Boss Reaction + Verdict + Compact Stats Strip
    const heroY = posterY + headH + sectionGap;
    this.roundRectPath(ctx, cx + padX, heroY, innerW, heroH, 10 * scale);
    ctx.fillStyle = '#0C1322';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    const portPad = 5 * scale;
    const portW = Math.round(heroH * 0.8);
    const portH = heroH - portPad * 2;
    ctx.save();
    this.roundRectPath(ctx, cx + padX + portPad, heroY + portPad, portW, portH, 7 * scale);
    ctx.fillStyle = COLORS.officeWall;
    ctx.fill();
    ctx.clip();
    const miniDeskY = heroY + portPad + portH - 7 * scale;
    this.drawComicBoss(
      ctx,
      core,
      { x: cx + padX + portPad, y: heroY + portPad, w: portW, h: portH - 6 * scale },
      miniDeskY,
      pairs[0]?.bossVisualId ?? sum.bossVisualId ?? 'supervisor_cui',
      sum.victory ? 'dizzy' : 'angry'
    );
    ctx.fillStyle = COLORS.deskTop;
    ctx.fillRect(cx + padX + portPad, miniDeskY, portW, 8 * scale);
    ctx.restore();
    ctx.strokeStyle = '#243454';
    ctx.lineWidth = 1.2;
    this.roundRectPath(ctx, cx + padX + portPad, heroY + portPad, portW, portH, 7 * scale);
    ctx.stroke();

    const infoX = cx + padX + portPad + portW + 10 * scale;
    const infoW = cx + padX + innerW - 8 * scale - infoX;
    const outcomeTag = sum.isTutorial
      ? sum.victory
        ? '教学通关'
        : '再试一次'
      : sum.victory
      ? '准时下班'
      : isOvertime
      ? '加班超时'
      : '忍耐归零';
    ctx.font = `900 ${this.fs(8.2, scale, 7)}px ${FONT_STACK}`;
    const tagPillW = Math.max(48 * scale, ctx.measureText(outcomeTag).width + 12 * scale);
    const tagPillH = 16 * scale;
    const tagPillX = cx + padX + innerW - tagPillW - 8 * scale;
    const tagPillY = heroY + 9 * scale;
    this.roundRectPath(ctx, tagPillX, tagPillY, tagPillW, tagPillH, 4 * scale);
    ctx.fillStyle = sum.victory ? '#065F46' : isOvertime ? '#92400E' : '#9F1239';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = sum.victory ? '#A7F3D0' : '#FECDD3';
    ctx.textAlign = 'center';
    ctx.fillText(outcomeTag, tagPillX + tagPillW * 0.5, tagPillY + tagPillH * 0.5 + 0.3);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FDE047';
    ctx.font = `900 ${this.fs(12, scale, 10)}px ${FONT_STACK}`;
    const rankFit = this.wrapText(ctx, `称号：${sum.rankTitle}`, Math.max(60 * scale, tagPillX - infoX - 6 * scale), 1)[0] ?? sum.rankTitle;
    ctx.fillText(rankFit, infoX, heroY + 17 * scale);

    // 4 Compact Stat Chips inside Summary Strip
    const statRowY = heroY + heroH - 32 * scale;
    const statChipH = 24 * scale;
    const statGap = 5 * scale;
    const chipItems = [
      { lbl: '总分', val: `${sum.score}`, col: '#FDE047' },
      { lbl: '破盾', val: `${sum.shieldsBroken}`, col: COLORS.neonCyan },
      { lbl: '反击', val: `${sum.totalCounters}`, col: '#FB923C' },
      { lbl: '连击', val: `${sum.maxCombo}x`, col: '#34D399' },
    ];
    const chipW = (infoW - statGap * (chipItems.length - 1)) / chipItems.length;
    chipItems.forEach((st, idx) => {
      const sx = infoX + idx * (chipW + statGap);
      this.roundRectPath(ctx, sx, statRowY, chipW, statChipH, 5 * scale);
      ctx.fillStyle = '#17223B';
      ctx.fill();
      ctx.strokeStyle = '#243454';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = st.col;
      ctx.font = `900 ${this.fs(10.2, scale, 8.5)}px ${MONO_STACK}`;
      ctx.fillText(st.val, sx + chipW * 0.5, statRowY + 9 * scale);
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${this.fs(6.8, scale, 6)}px ${FONT_STACK}`;
      ctx.fillText(st.lbl, sx + chipW * 0.5, statRowY + 19 * scale);
    });

    // 3. Section Rule Header
    const secY = heroY + heroH + sectionGap + secLabelH * 0.5;
    ctx.strokeStyle = '#273852';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + padX, secY);
    ctx.lineTo(cx + cardW * 0.5 - 84 * scale, secY);
    ctx.moveTo(cx + cardW * 0.5 + 84 * scale, secY);
    ctx.lineTo(cx + cardW - padX, secY);
    ctx.stroke();

    ctx.font = `900 ${this.fs(9.5, scale, 8.2)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '断章取义实录 · 删废话留重拳',
      cx + cardW * 0.5,
      secY,
      4.5 * scale,
      4.5 * scale,
      '#38BDF8',
      '#FDE047'
    );

    // 4. Original vs Counter Comparison Pair Cards
    const pairsTopY = heroY + heroH + sectionGap + secLabelH + 8 * scale;

    if (pairCount === 0) {
      const boxH = pairsBlockH;
      this.roundRectPath(ctx, cx + padX, pairsTopY, innerW, boxH, 10 * scale);
      ctx.fillStyle = COLORS.kraftStripTop;
      ctx.fill();
      ctx.save();
      ctx.clip();
      this.drawKraftGrain(ctx, cx + padX, pairsTopY, innerW, boxH, 29, scale);
      ctx.restore();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#57534E';
      ctx.font = `800 ${this.fs(9.5, scale, 8.2)}px ${FONT_STACK}`;
      ctx.fillText(`${sum.bossName ?? '老板'} 放狠话：`, cx + padX + 11 * scale, pairsTopY + 19 * scale);

      ctx.fillStyle = '#1E1B18';
      ctx.font = `800 ${this.fs(10.8, scale, 9.2)}px ${FONT_STACK}`;
      const bossLines = this.wrapText(
        ctx,
        sum.bossQuote || '“大家再顶一下，今晚把方案顺便优化完！”',
        innerW - 22 * scale,
        2
      );
      bossLines.forEach((ln, idx) => {
        ctx.fillText(ln, cx + padX + 11 * scale, pairsTopY + 37 * scale + idx * 15 * scale);
      });

      ctx.fillStyle = '#991B1B';
      ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
      ctx.fillText('反杀记录：工位沉默摸鱼中（下局记得切词拼句甩回去！）', cx + padX + 11 * scale, pairsTopY + boxH - 18 * scale);
    } else {
      let curPairY = pairsTopY;
      pairs.forEach((q, idx) => {
        const py = curPairY;
        const curPairH = pairHeights[idx];
        const origLineCount = pairLineCounts[idx];
        curPairY += curPairH + pairGap;

        this.roundRectPath(ctx, cx + padX, py, innerW, curPairH, 10 * scale);
        ctx.fillStyle = idx === 0 ? COLORS.kraftTileTop : '#F4E8CF';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = idx === 0 ? COLORS.kraftTileBot : '#E5D1AA';
        ctx.fillRect(cx + padX, py + curPairH - 4.5 * scale, innerW, 4.5 * scale);
        this.drawKraftGrain(ctx, cx + padX, py, innerW, curPairH, 41 + idx * 19, scale);
        ctx.restore();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2.1;
        ctx.stroke();

        // Meta row: #rank + Boss name on left, Formula + Damage on right
        const topRowY = py + innerMetaY;
        const rankChipW = 30 * scale;
        const rankChipH = 14 * scale;
        this.roundRectPath(ctx, cx + padX + 8 * scale, topRowY - rankChipH * 0.5, rankChipW, rankChipH, 4 * scale);
        ctx.fillStyle = idx === 0 ? '#9E261B' : idx === 1 ? '#B45309' : '#334155';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#FEF9C3';
        ctx.font = `900 ${this.fs(7.8, scale, 6.8)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(`#${idx + 1}`, cx + padX + 8 * scale + rankChipW * 0.5, topRowY + 0.3);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#57534E';
        ctx.font = `800 ${this.fs(8.8, scale, 7.5)}px ${FONT_STACK}`;
        ctx.fillText(
          `${q.bossName ?? sum.bossName ?? '老板'}原话`,
          cx + padX + 8 * scale + rankChipW + 6 * scale,
          topRowY + 0.3
        );

        const rightStat = `${q.comboTitle}${q.hitWeakness ? '·弱点' : ''} ${q.damage}伤[${q.grade}]`;
        ctx.textAlign = 'right';
        ctx.fillStyle = q.hitWeakness ? '#B91C1C' : '#92400E';
        ctx.font = `900 ${this.fs(8.4, scale, 7.2)}px ${MONO_STACK}`;
        const statFit = this.wrapText(ctx, rightStat, innerW * 0.54, 1)[0] ?? rightStat;
        ctx.fillText(statFit, cx + padX + innerW - 9 * scale, topRowY + 0.3);

        // Original Boss Quote with Cut/Highlight Diff (breathing gap above & around kept words)
        const origTagH = 15 * scale;
        const origTagX = cx + padX + 8 * scale;
        const origStartY = py + innerOrigOffset;

        this.roundRectPath(ctx, origTagX, origStartY - origTagH * 0.5, origTagW, origTagH, 3.5 * scale);
        ctx.fillStyle = '#57534E';
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.font = `800 ${this.fs(7.6, scale, 6.6)}px ${FONT_STACK}`;
        ctx.fillText('原话', origTagX + origTagW * 0.5, origStartY + 0.3);

        const diffX = origTagX + origTagW + 7 * scale;
        this.drawCutHighlightSentence(
          ctx,
          q.sourceSentence || '（老板派活长句）',
          q.text,
          diffX,
          origStartY,
          diffMaxW,
          maxOrigLines,
          diffLineH,
          diffFontPx,
          scale,
          true
        );

        // Subtle dashed comic cut-line directly below Original Quote
        const origBottom = origStartY + (origLineCount - 1) * diffLineH + diffFontPx * 0.6;
        const sepY = origBottom + sepAfterOrig;
        ctx.save();
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.28)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4 * scale, 3 * scale]);
        ctx.beginPath();
        ctx.moveTo(origTagX, sepY);
        ctx.lineTo(cx + padX + innerW - 9 * scale, sepY);
        ctx.stroke();
        ctx.restore();

        // Counter-Sentence Row tightly paired below divider
        const counterY = sepY + cntAfterSep;
        const cntTagW = 28 * scale;
        const cntTagH = 15 * scale;
        this.roundRectPath(ctx, origTagX, counterY - cntTagH * 0.5, cntTagW, cntTagH, 3.5 * scale);
        ctx.fillStyle = '#9E261B';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#FEF9C3';
        ctx.textAlign = 'center';
        ctx.font = `900 ${this.fs(7.6, scale, 6.6)}px ${FONT_STACK}`;
        ctx.fillText('反杀', origTagX + cntTagW * 0.5, counterY + 0.3);

        this.drawVectorIcon(
          ctx,
          'scissors',
          origTagX + cntTagW + 9 * scale,
          counterY,
          4.8 * scale,
          '#9E261B',
          '#DC2626'
        );

        const counterTextX = origTagX + cntTagW + 18 * scale;
        const counterMaxW = cx + padX + innerW - 9 * scale - counterTextX;
        const counterFontPx = this.fs(pairCount === 1 ? 15 : pairCount === 2 ? 12.8 : 12, scale, 10);
        ctx.font = `900 ${counterFontPx}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7F1D1D';
        const counterFit = this.wrapText(ctx, `“${q.text}”`, counterMaxW, 1)[0] ?? `“${q.text}”`;
        ctx.fillText(counterFit, counterTextX, counterY + 0.4);
      });
    }

    // 5. Clean Bottom Watermark Ribbon inside Poster
    const footY = posterY + posterH - footH - 10 * scale;
    this.roundRectPath(ctx, cx + padX, footY, innerW, footH, 7 * scale);
    ctx.fillStyle = '#0B111E';
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `800 ${this.fs(8.6, scale, 7.4)}px ${FONT_STACK}`;
    this.drawVectorIcon(ctx, 'burst', cx + padX + 13 * scale, footY + footH * 0.5, 4.8 * scale, '#FDE047', '#FB923C');
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('《字面意思》把老板废话切碎甩回去', cx + padX + 23 * scale, footY + footH * 0.5 + 0.3);

    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.neonCyan;
    ctx.font = `900 ${this.fs(8.6, scale, 7.4)}px ${FONT_STACK}`;
    const careerFit = this.wrapText(ctx, sum.careerRankTitle, innerW * 0.36, 1)[0] ?? sum.careerRankTitle;
    ctx.fillText(careerFit, cx + padX + innerW - 10 * scale, footY + footH * 0.5 + 0.3);

    // =========================================================================
    // External Action Buttons strictly BELOW the clean Poster bounds
    // =========================================================================
    const btnY = posterY + posterH + btnGapTop;
    const btnGap = 7 * scale;

    if (pairCount > 0) {
      const saveW = Math.round((cardW - btnGap * 2) * 0.46);
      const singleW = Math.round((cardW - btnGap * 2) * 0.3);
      const backW = cardW - btnGap * 2 - saveW - singleW;

      this.drawModalButton(
        ctx,
        core,
        { x: cx, y: btnY, w: saveW, h: btnH },
        'cmp_save',
        '存为图片分享',
        '#14695A',
        '#FFFFFF',
        () => core.exportSnapshotCard(posterRect, '字面意思_原话反杀对照图.png'),
        'sparkle'
      );

      this.drawModalButton(
        ctx,
        core,
        { x: cx + saveW + btnGap, y: btnY, w: singleW, h: btnH },
        'cmp_single_poster',
        '单句海报',
        '#0F4C5C',
        '#E0F2FE',
        () => core.openQuotePoster(pairs[0])
      );

      this.drawModalButton(
        ctx,
        core,
        { x: cx + saveW + btnGap + singleW + btnGap, y: btnY, w: backW, h: btnH },
        'cmp_back',
        '返回',
        COLORS.coralTop,
        '#FEF9C3',
        () => core.closeComparisonShare()
      );
    } else {
      const saveW = Math.round((cardW - btnGap) * 0.62);
      const backW = cardW - btnGap - saveW;

      this.drawModalButton(
        ctx,
        core,
        { x: cx, y: btnY, w: saveW, h: btnH },
        'cmp_save',
        '存为图片分享',
        '#14695A',
        '#FFFFFF',
        () => core.exportSnapshotCard(posterRect, '字面意思_战报对照图.png'),
        'sparkle'
      );

      this.drawModalButton(
        ctx,
        core,
        { x: cx + saveW + btnGap, y: btnY, w: backW, h: btnH },
        'cmp_back',
        '返回结算',
        COLORS.coralTop,
        '#FEF9C3',
        () => core.closeComparisonShare()
      );
    }

    ctx.restore();
  }
}

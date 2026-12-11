import { GameCore } from '../game/GameCore';
import {
  checkShieldWeakness,
  getShieldWeaknessCondition,
  getWeaknessProgressHint,
} from '../game/LexiconData';
import {
  BannerToken,
  FiredQuoteRecord,
  Rect,
  SentenceBanner,
  SlotTile,
  VectorIconKind,
  WordPosTag,
} from '../game/types';
import { ResourceManager } from './ResourceManager';

const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const COLORS = {
  outerBg: '#111827',
  ink: '#1E293B',
  inkDark: '#141923',
  arenaTop: '#56728A',
  arenaBot: '#3E576D',
  kraftStripTop: '#F6E2BA',
  kraftStripBot: '#E7CA96',
  kraftTileTop: '#FCEFD6',
  kraftTileBot: '#E8CA96',
  kraftTileLip: '#B99259',
  deskTop: '#D69F68',
  deskFront: '#A46D3A',
  coralTop: '#FF7857',
  coralBot: '#E63D24',
  coralLip: '#A82211',
  bottomBgTop: '#EEF3F8',
  bottomBgBot: '#D8E2EC',
};

export class CanvasRenderer {
  private fs(base: number, scale: number, minPx = 11): number {
    return Math.max(minPx, Math.round(base * scale));
  }

  public render(ctx: CanvasRenderingContext2D, core: GameCore, _resources: ResourceManager): void {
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
    if (core.cyberGlitchTimer > 0.02 || core.state === 'SHIELD_BREAK') {
      this.drawCyberGlitchOverlay(ctx, core);
    }
    if (core.state === 'COUNTDOWN') {
      this.drawCountdownOverlay(ctx, core);
    } else if (core.state === 'SHIELD_BREAK') {
      this.drawShieldBreakBanner(ctx, core);
    } else if (core.state === 'BOSS_BLOWOUT') {
      this.drawBossBlowoutScene(ctx, core);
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
    } else if (core.state === 'SETTLEMENT') {
      this.drawSettlementModal(ctx, core);
    }

    ctx.restore();

    if (isWideDesktop) {
      ctx.save();
      this.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, 16);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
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

    const grad = ctx.createRadialGradient(
      stage.x + stage.w * 0.5,
      stage.y + stage.h * 0.45,
      stage.w * 0.25,
      stage.x + stage.w * 0.5,
      stage.y + stage.h * 0.5,
      Math.max(canvasW, canvasH) * 0.72
    );
    grad.addColorStop(0, 'rgba(86, 114, 138, 0.24)');
    grad.addColorStop(1, 'rgba(10, 15, 28, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#1E293B';
    this.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, 16);
    ctx.fill();
    ctx.restore();
  }

  private drawLoadingScreen(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.fillStyle = COLORS.arenaTop;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.46;

    ctx.fillStyle = '#FCEFD6';
    ctx.font = `900 ${this.fs(32, scale, 24)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('《字面意思》', cx, cy - 26 * scale);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 ${this.fs(13, scale)}px ${FONT_STACK}`;
    ctx.fillText('工位就绪中… 准备断章取义反杀老板', cx, cy + 12 * scale);

    const barW = stage.w * 0.56;
    const barH = 12 * scale;
    const bx = cx - barW * 0.5;
    const by = cy + 38 * scale;
    this.roundRectPath(ctx, bx, by, barW, barH, barH * 0.5);
    ctx.fillStyle = '#1E293B';
    ctx.fill();

    const fillW = Math.max(barH, barW * Math.max(0.1, core.loadProgress));
    this.roundRectPath(ctx, bx + 2, by + 2, fillW - 4, barH - 4, (barH - 4) * 0.5);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
  }

  // =========================================================================
  // TOP ZONE (22%): Daylight Comic Office, Boss w/ Coffee, Endurance & Shield
  // =========================================================================
  private drawTopZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { topZoneRect, enduranceRect, energyRect, bossRect, shieldBubbleRect, timerStripRect, scale } = core.layout;
    const deskTopY = topZoneRect.y + topZoneRect.h - Math.round(24 * scale);
    const inOverdrive = core.overdriveTimer > 0;

    // 1. Bright Daylight Office Wall & Ceiling (monochrome noir tint during Overdrive)
    const wallGrad = ctx.createLinearGradient(0, topZoneRect.y, 0, deskTopY);
    wallGrad.addColorStop(0, inOverdrive ? '#CBD5E1' : '#D7E0EA');
    wallGrad.addColorStop(1, inOverdrive ? '#94A3B8' : '#BAC7D6');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(topZoneRect.x, topZoneRect.y, topZoneRect.w, topZoneRect.h);

    // Ceiling acoustic tile grid lines
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(topZoneRect.x, topZoneRect.y + 14 * scale);
    ctx.lineTo(topZoneRect.x + topZoneRect.w, topZoneRect.y + 14 * scale);
    ctx.stroke();

    // Left window & framed picture
    const winW = topZoneRect.w * 0.14;
    const winH = topZoneRect.h * 0.55;
    ctx.fillStyle = inOverdrive ? '#E2E8F0' : '#E8F0F8';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.4;
    ctx.fillRect(topZoneRect.x, topZoneRect.y + 18 * scale, winW, winH);
    ctx.strokeRect(topZoneRect.x, topZoneRect.y + 18 * scale, winW, winH);
    for (let i = 1; i <= 4; i++) {
      const ly = topZoneRect.y + 18 * scale + (winH * i) / 5;
      ctx.beginPath();
      ctx.moveTo(topZoneRect.x, ly);
      ctx.lineTo(topZoneRect.x + winW, ly);
      ctx.stroke();
    }

    // Background office cubicles & dual monitors
    const cubY = deskTopY - 38 * scale;
    ctx.fillStyle = inOverdrive ? '#94A3B8' : '#A8B7C8';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.3;
    ctx.fillRect(topZoneRect.x + topZoneRect.w * 0.14, cubY + 12 * scale, topZoneRect.w * 0.7, 26 * scale);
    ctx.strokeRect(topZoneRect.x + topZoneRect.w * 0.14, cubY + 12 * scale, topZoneRect.w * 0.7, 26 * scale);

    // Left monitor silhouette
    ctx.fillStyle = '#64748B';
    ctx.fillRect(topZoneRect.x + topZoneRect.w * 0.2, cubY - 2 * scale, 28 * scale, 18 * scale);
    ctx.strokeRect(topZoneRect.x + topZoneRect.w * 0.2, cubY - 2 * scale, 28 * scale, 18 * scale);
    ctx.fillStyle = inOverdrive ? '#CBD5E1' : '#93C5FD';
    ctx.fillRect(topZoneRect.x + topZoneRect.w * 0.2 + 2, cubY, 24 * scale, 14 * scale);

    // Right monitor + door silhouette
    ctx.fillStyle = '#64748B';
    ctx.fillRect(topZoneRect.x + topZoneRect.w * 0.68, cubY - 2 * scale, 28 * scale, 18 * scale);
    ctx.strokeRect(topZoneRect.x + topZoneRect.w * 0.68, cubY - 2 * scale, 28 * scale, 18 * scale);

    const doorX = topZoneRect.x + topZoneRect.w - 46 * scale;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(doorX, topZoneRect.y + 18 * scale, 38 * scale, deskTopY - (topZoneRect.y + 18 * scale));
    ctx.strokeRect(doorX, topZoneRect.y + 18 * scale, 38 * scale, deskTopY - (topZoneRect.y + 18 * scale));

    // 2. Boss Character in Brown Leather Chair behind desk
    this.drawComicBoss(ctx, core, bossRect, deskTopY);

    // 3. Light-Oak Wooden Desk across bottom of Top Zone + Office Props (shakes violently on Big Poster impact!)
    const deskAmp = core.deskShakeTimer > 0 ? Math.min(1, core.deskShakeTimer * 2.2) : 0;
    const deskShakeX = deskAmp > 0 ? Math.sin(core.totalTime * 75) * 3.5 * scale * deskAmp : 0;
    const deskShakeY = deskAmp > 0 ? Math.cos(core.totalTime * 62) * 3.0 * scale * deskAmp : 0;

    ctx.save();
    ctx.translate(deskShakeX, deskShakeY);
    const deskH = topZoneRect.y + topZoneRect.h - deskTopY;
    const topSurfaceH = Math.round(deskH * 0.56);

    const deskGrad = ctx.createLinearGradient(0, deskTopY, 0, deskTopY + topSurfaceH);
    deskGrad.addColorStop(0, inOverdrive ? '#94A3B8' : '#E2B07A');
    deskGrad.addColorStop(1, inOverdrive ? '#64748B' : COLORS.deskTop);
    ctx.fillStyle = deskGrad;
    ctx.fillRect(topZoneRect.x - 6, deskTopY, topZoneRect.w + 12, topSurfaceH);

    ctx.fillStyle = inOverdrive ? '#475569' : COLORS.deskFront;
    ctx.fillRect(topZoneRect.x - 6, deskTopY + topSurfaceH, topZoneRect.w + 12, deskH - topSurfaceH + 4);

    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = Math.max(1.8, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(topZoneRect.x - 6, deskTopY);
    ctx.lineTo(topZoneRect.x + topZoneRect.w + 6, deskTopY);
    ctx.moveTo(topZoneRect.x - 6, deskTopY + topSurfaceH);
    ctx.lineTo(topZoneRect.x + topZoneRect.w + 6, deskTopY + topSurfaceH);
    ctx.moveTo(topZoneRect.x - 6, topZoneRect.y + topZoneRect.h);
    ctx.lineTo(topZoneRect.x + topZoneRect.w + 6, topZoneRect.y + topZoneRect.h);
    ctx.stroke();

    // Desk Props: Left pencil cup & papers, Right stacked books
    this.drawDeskProps(ctx, topZoneRect, deskTopY, scale);

    // 4. Boss Coffee Hand & Desk-Gripping Hand on top of desk
    this.drawBossDeskHands(ctx, core, bossRect, deskTopY);
    ctx.restore();

    // 5. Left Endurance Capsule + Rebel Energy Bar, Right Speech Bubble Shield & Top Timer/Mute/Pause Strip
    this.drawEnduranceHud(ctx, core, enduranceRect);
    this.drawRebelEnergyBar(ctx, core, energyRect);
    this.drawShieldBubble(ctx, core, shieldBubbleRect);
    this.drawTopStrip(ctx, core, timerStripRect);
  }

  private drawDeskProps(ctx: CanvasRenderingContext2D, topZoneRect: Rect, deskTopY: number, scale: number): void {
    ctx.save();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.4;

    // Pencil cup on far left
    const cupX = topZoneRect.x + 14 * scale;
    const cupY = deskTopY - 10 * scale;
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(cupX + 2 * scale, cupY - 8 * scale, 3 * scale, 9 * scale);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(cupX + 7 * scale, cupY - 9 * scale, 3 * scale, 10 * scale);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(cupX, cupY, 13 * scale, 14 * scale);
    ctx.strokeRect(cupX, cupY, 13 * scale, 14 * scale);

    // Sheet of paper left of Boss
    const p1X = topZoneRect.x + 54 * scale;
    const p1Y = deskTopY + 3 * scale;
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(p1X, p1Y);
    ctx.lineTo(p1X + 34 * scale, p1Y - 1 * scale);
    ctx.lineTo(p1X + 38 * scale, p1Y + 7 * scale);
    ctx.lineTo(p1X + 4 * scale, p1Y + 8 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stacked folders/books on far right
    const bkX = topZoneRect.x + topZoneRect.w - 42 * scale;
    const bkY = deskTopY - 6 * scale;
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(bkX, bkY + 4 * scale, 34 * scale, 6 * scale);
    ctx.strokeRect(bkX, bkY + 4 * scale, 34 * scale, 6 * scale);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(bkX + 2 * scale, bkY - 2 * scale, 30 * scale, 6 * scale);
    ctx.strokeRect(bkX + 2 * scale, bkY - 2 * scale, 30 * scale, 6 * scale);

    ctx.restore();
  }

  private drawTopStrip(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const isUrgent = core.timeLeft <= 12;

    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.h * 0.5);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isUrgent ? '#EF4444' : '#64748B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const secStr = `${Math.ceil(core.timeLeft)}s`;
    const stripText = `${secStr} · 破盾${core.shieldsBroken} · 反击${core.totalCounters}`;
    const stripColor = isUrgent && Math.floor(core.totalTime * 4) % 2 === 0 ? '#FCA5A5' : '#F8FAFC';
    ctx.font = `800 ${this.fs(11, scale, 10)}px ${MONO_STACK}`;
    this.drawIconTextRow(
      ctx,
      'clock',
      stripText,
      rect.x + rect.w * 0.5,
      rect.y + rect.h * 0.5 + 0.5,
      5.2 * scale,
      4 * scale,
      stripColor,
      '#38BDF8',
      COLORS.inkDark
    );
    ctx.restore();

    const btnSize = Math.round(rect.h);
    const muteRect: Rect = {
      x: rect.x - btnSize - Math.round(5 * scale),
      y: rect.y,
      w: btnSize,
      h: btnSize,
    };
    this.drawMiniCircleButton(ctx, core, muteRect, 'mute', core.meta.muted ? 'muted' : 'sound', () =>
      core.toggleMute()
    );

    const pauseRect: Rect = {
      x: rect.x + rect.w + Math.round(5 * scale),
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
    iconKind: 'sound' | 'muted' | 'pause',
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
    ctx.fillStyle = hovered ? 'rgba(51, 65, 85, 0.95)' : 'rgba(30, 41, 59, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.4;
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

  private drawEnduranceHud(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const pct = Math.max(0, Math.min(1, core.endurance / core.maxEndurance));
    const trailPct = Math.max(pct, Math.min(1, core.enduranceTrail / core.maxEndurance));
    const lowEndurance = pct <= 0.35;

    ctx.save();
    if (core.enduranceHitFlash > 0) {
      ctx.translate((Math.random() - 0.5) * 4 * core.enduranceHitFlash, 0);
    }

    // Player-owned light card with cool teal/blue accent to contrast against Boss's red/amber shield
    const cardX = rect.x + 8 * scale;
    const cardW = rect.w - 8 * scale;
    this.roundRectPath(ctx, cardX, rect.y, cardW, rect.h, 10 * scale);
    ctx.fillStyle = lowEndurance && Math.floor(core.totalTime * 6) % 2 === 0 ? '#FEF2F2' : '#F0F9FF';
    ctx.fill();
    ctx.strokeStyle = core.enduranceHitFlash > 0.15 || lowEndurance ? '#EF4444' : '#0284C7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Overlapping broken red heart on the left edge
    const hx = cardX + 2 * scale;
    const hy = rect.y + rect.h * 0.5;
    const hs = 12 * scale;
    ctx.save();
    ctx.fillStyle = lowEndurance && Math.floor(core.totalTime * 6) % 2 === 0 ? '#DC2626' : '#EF4444';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy + hs * 0.9);
    ctx.bezierCurveTo(hx - hs * 1.45, hy + hs * 0.05, hx - hs * 1.15, hy - hs * 0.95, hx, hy - hs * 0.28);
    ctx.bezierCurveTo(hx + hs * 1.15, hy - hs * 0.95, hx + hs * 1.45, hy + hs * 0.05, hx, hy + hs * 0.9);
    ctx.fill();
    ctx.stroke();

    // Jagged white crack through heart
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(hx - 1 * scale, hy - hs * 0.28);
    ctx.lineTo(hx + 3 * scale, hy);
    ctx.lineTo(hx - 2 * scale, hy + hs * 0.28);
    ctx.lineTo(hx + 1 * scale, hy + hs * 0.68);
    ctx.stroke();
    ctx.restore();

    const contentX = cardX + 18 * scale;
    const contentW = Math.max(44 * scale, cardX + cardW - contentX - 7 * scale);

    // Top line: clear "我 · 忍耐度" label + percentage
    ctx.fillStyle = '#0369A1';
    ctx.font = `900 ${this.fs(11, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('我的忍耐度', contentX, rect.y + 5 * scale);

    ctx.fillStyle = lowEndurance ? '#DC2626' : COLORS.inkDark;
    ctx.font = `900 ${this.fs(11, scale, 9)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(core.endurance)}%`, contentX + contentW, rect.y + 5 * scale);

    // Middle progress bar
    const barY = rect.y + Math.round(rect.h * 0.44);
    const barH = Math.round(10 * scale);
    this.roundRectPath(ctx, contentX, barY, contentW, barH, barH * 0.5);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (trailPct > pct + 0.01) {
      this.roundRectPath(ctx, contentX + 1.5, barY + 1.5, Math.max(4, (contentW - 3) * trailPct), barH - 3, (barH - 3) * 0.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    if (pct > 0) {
      const fillW = Math.max(barH - 3, (contentW - 3) * pct);
      const barGrad = ctx.createLinearGradient(contentX, 0, contentX + contentW, 0);
      barGrad.addColorStop(0, '#EF4444');
      barGrad.addColorStop(0.55, '#F59E0B');
      barGrad.addColorStop(1, '#22C55E');
      ctx.save();
      this.roundRectPath(ctx, contentX + 1.5, barY + 1.5, contentW - 3, barH - 3, (barH - 3) * 0.5);
      ctx.clip();
      ctx.fillStyle = barGrad;
      ctx.fillRect(contentX + 1.5, barY + 1.5, fillW, barH - 3);
      ctx.restore();
    }

    // Bottom status hint distinguishing self defense line
    ctx.fillStyle = lowEndurance ? '#DC2626' : '#475569';
    ctx.font = `700 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    if (lowEndurance) {
      const iconR = 5 * scale;
      const hintMidY = barY + barH + 8.5 * scale;
      this.drawVectorIcon(ctx, 'warning', contentX + iconR, hintMidY, iconR, '#FACC15', '#DC2626');
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#DC2626';
      ctx.fillText('即将破防！', contentX + iconR * 2 + 3 * scale, hintMidY);
    } else {
      ctx.fillText('打工人理智防线', contentX, barY + barH + 3.5 * scale);
    }

    ctx.restore();
  }

  private drawRebelEnergyBar(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect): void {
    const { scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    const pct = Math.max(0, Math.min(1, core.rebelEnergy / 100));
    const pulse = inOverdrive || pct >= 0.78 ? 0.5 + 0.5 * Math.sin(core.totalTime * 12) : 0;

    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8 * scale);
    ctx.fillStyle = inOverdrive ? '#18181B' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = inOverdrive ? '#FACC15' : pct >= 0.75 ? '#F59E0B' : '#475569';
    ctx.lineWidth = inOverdrive ? 2 : 1.4;
    ctx.stroke();

    const iconR = 5 * scale;
    const labelX = rect.x + 10 * scale;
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
    const barH = Math.max(8, Math.round(rect.h - 7 * scale));
    const barY = midY - barH * 0.5;

    this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
    ctx.fillStyle = '#334155';
    ctx.fill();

    if (pct > 0) {
      const fillW = Math.max(barH, barW * pct);
      ctx.save();
      this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
      ctx.clip();
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      if (inOverdrive) {
        grad.addColorStop(0, '#FDE047');
        grad.addColorStop(1, '#F97316');
      } else {
        grad.addColorStop(0, '#F59E0B');
        grad.addColorStop(1, pulse > 0.5 ? '#FEF08A' : '#F97316');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(barX, barY, fillW, barH);
      ctx.restore();
    }

    const rawText = inOverdrive
      ? `超频 ${core.overdriveTimer.toFixed(1)}s · 伤×1.4`
      : core.rebelEnergy >= 78
      ? `反骨 ${Math.round(core.rebelEnergy)}% · 再1招超频!`
      : core.rebelEnergy >= 56
      ? `反骨 ${Math.round(core.rebelEnergy)}% · 再2招超频`
      : `反骨 ${Math.round(core.rebelEnergy)}% · 满槽暂停`;
    ctx.font = `900 ${this.fs(8.4, scale, 7.2)}px ${FONT_STACK}`;
    const textW = ctx.measureText(rawText).width;
    const availW = Math.max(20 * scale, barW - 6 * scale);
    const fitScale = textW > availW ? availW / textW : 1;

    ctx.save();
    ctx.translate(barX + barW * 0.5, midY + 0.5);
    if (fitScale < 1) ctx.scale(fitScale, 1);
    ctx.fillStyle = inOverdrive ? '#FEF08A' : pct >= 0.78 ? '#FEF9C3' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.2;
    ctx.strokeText(rawText, 0, 0);
    ctx.fillText(rawText, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  private getBossPoseMetrics(core: GameCore, bossRect: Rect, deskTopY: number) {
    const { scale } = core.layout;
    const t = core.totalTime;
    const mood = core.bossMood;
    const isHit = core.bossHitTimer > 0 || mood === 'hit';
    const isShocked = mood === 'shocked' || core.state === 'SHIELD_BREAK';
    const isDizzy = mood === 'dizzy';
    const kb = core.bossKnockback;

    const bounceY = isHit
      ? -3.5 * scale + kb * 6 * scale
      : isShocked
      ? Math.sin(t * 36) * 2.5 * scale + kb * 6 * scale
      : Math.sin(t * 5.2) * 1.6 * scale;
    const leanX = (isHit ? Math.sin(t * 60) * 3.5 * scale : 0) - kb * 9 * scale;

    const cx = bossRect.x + bossRect.w * 0.48 + leanX;
    const bodyBotY = deskTopY + 2 * scale;
    const headR = Math.round(Math.min(bossRect.w * 0.165, bossRect.h * 0.195));
    const headY = bodyBotY - headR * 2.5 + bounceY;
    const shoulderW = headR * 3.1;
    const elbowSpan = headR * 2.45;
    const handSpan = headR * 1.88;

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
    deskTopY: number
  ): void {
    const m = this.getBossPoseMetrics(core, bossRect, deskTopY);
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
    const inkW = Math.max(1.8, 2 * scale);

    ctx.save();
    if (kb > 0.02) {
      ctx.translate(cx, bodyBotY);
      ctx.rotate(-kb * 0.2);
      ctx.translate(-cx, -bodyBotY);
    }

    // Brown leather executive chair back behind Boss
    const chairW = headR * 2.55;
    const chairTopY = headY - headR * 0.65;
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.fillStyle = '#5C3A28';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = inkW;
    ctx.stroke();

    // Comic exclamation sparks (! and !!) around Boss head
    if (mood === 'angry' || isShocked) {
      ctx.font = `900 ${this.fs(18, scale, 14)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Left yellow "!"
      ctx.save();
      ctx.translate(cx - headR * 1.45, headY - headR * 0.65);
      ctx.rotate(-0.22);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#FACC15';
      ctx.fillText('!', 0, 0);
      ctx.restore();

      // Right red "!!"
      ctx.save();
      ctx.translate(cx + headR * 1.4, headY - headR * 0.72);
      ctx.rotate(0.18);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = COLORS.inkDark;
      ctx.strokeText('!!', 0, 0);
      ctx.fillStyle = '#EF4444';
      ctx.fillText('!!', 0, 0);
      ctx.restore();
    }

    // Unified Suit Torso & Arms:
    // Left arm rests forward holding coffee cup; Right arm splays out onto desk!
    const suitGrad = ctx.createLinearGradient(cx, headY + headR * 0.7, cx, bodyBotY);
    suitGrad.addColorStop(0, '#5A6270');
    suitGrad.addColorStop(1, '#323844');
    ctx.fillStyle = suitGrad;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = inkW;
    ctx.lineJoin = 'round';

    const rElbowY = headY + headR * 1.25;
    const wristY = bodyBotY - 1 * scale;

    ctx.beginPath();
    // Neck left -> left shoulder -> left elbow bent forward holding coffee cup
    ctx.moveTo(cx - headR * 0.55, headY + headR * 0.76);
    ctx.lineTo(cx - shoulderW * 0.54, headY + headR * 0.94);
    ctx.quadraticCurveTo(cx - elbowSpan * 0.88, headY + headR * 1.35, cx - handSpan * 0.78, wristY - 2 * scale);
    ctx.lineTo(cx - handSpan * 0.38, wristY - 4 * scale);
    ctx.lineTo(cx - shoulderW * 0.36, headY + headR * 1.48);
    ctx.lineTo(cx - shoulderW * 0.38, bodyBotY);
    // Across bottom -> right armpit -> right forearm -> sharp right elbow -> right shoulder
    ctx.lineTo(cx + shoulderW * 0.38, bodyBotY);
    ctx.lineTo(cx + shoulderW * 0.36, headY + headR * 1.48);
    ctx.lineTo(cx + elbowSpan * 0.72, rElbowY + headR * 0.16);
    ctx.lineTo(cx + handSpan - 8 * scale, wristY - 3 * scale);
    ctx.lineTo(cx + handSpan + 8 * scale, wristY - 5 * scale);
    ctx.lineTo(cx + elbowSpan, rElbowY);
    ctx.quadraticCurveTo(cx + elbowSpan + 4 * scale, headY + headR * 1.0, cx + shoulderW * 0.56, headY + headR * 0.92);
    ctx.lineTo(cx + headR * 0.56, headY + headR * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner armpit crease & crisp white shirt cuffs
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.6 * scale;
    for (const dir of [-1, 1]) {
      const ax = cx + dir * shoulderW * 0.36;
      const ay = headY + headR * 1.48;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax - dir * 3 * scale, ay - headR * 0.2, ax + dir * 2 * scale, ay - headR * 0.35);
      ctx.stroke();
    }

    // White shirt V-front, collar & maroon tie
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = inkW;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.5, headY + headR * 0.78);
    ctx.lineTo(cx + headR * 0.5, headY + headR * 0.78);
    ctx.lineTo(cx + headR * 0.25, bodyBotY);
    ctx.lineTo(cx - headR * 0.25, bodyBotY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck shadow
    ctx.fillStyle = '#D9997B';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.36, headY + headR * 0.64);
    ctx.lineTo(cx + headR * 0.36, headY + headR * 0.64);
    ctx.lineTo(cx + headR * 0.4, headY + headR * 0.95);
    ctx.lineTo(cx, headY + headR * 1.04);
    ctx.lineTo(cx - headR * 0.4, headY + headR * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shirt collar flaps + dark maroon tie
    ctx.fillStyle = '#FFFFFF';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * headR * 0.42, headY + headR * 0.75);
      ctx.lineTo(cx + dir * headR * 0.1, headY + headR * 0.98);
      ctx.lineTo(cx + dir * headR * 0.32, headY + headR * 1.22);
      ctx.lineTo(cx + dir * headR * 0.48, headY + headR * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#7F3333';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.12, headY + headR * 1.12);
    ctx.lineTo(cx + headR * 0.12, headY + headR * 1.12);
    ctx.lineTo(cx + headR * 0.18, bodyBotY);
    ctx.lineTo(cx - headR * 0.18, bodyBotY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tie knot
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.15, headY + headR * 0.96);
    ctx.lineTo(cx + headR * 0.15, headY + headR * 0.96);
    ctx.lineTo(cx + headR * 0.1, headY + headR * 1.15);
    ctx.lineTo(cx - headR * 0.1, headY + headR * 1.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Suit jacket lapels
    ctx.fillStyle = '#475161';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * headR * 0.5, headY + headR * 0.78);
      ctx.lineTo(cx + dir * headR * 0.72, headY + headR * 1.05);
      ctx.lineTo(cx + dir * headR * 0.58, headY + headR * 1.14);
      ctx.lineTo(cx + dir * headR * 0.68, headY + headR * 1.24);
      ctx.lineTo(cx + dir * headR * 0.24, bodyBotY);
      ctx.lineTo(cx + dir * headR * 0.46, headY + headR * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ears
    for (const dir of [-1, 1]) {
      const ex = cx + dir * (headR * 0.94);
      const ey = headY + headR * 0.06;
      ctx.fillStyle = '#E09779';
      ctx.beginPath();
      ctx.ellipse(ex, ey, headR * 0.2, headR * 0.3, dir * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head
    const isExplodingRage = core.state === 'BOSS_BLOWOUT' && core.blowoutTimer >= 2.85;
    const skinGrad = ctx.createRadialGradient(cx, headY - headR * 0.15, headR * 0.15, cx, headY + headR * 0.2, headR * 1.15);
    if (isExplodingRage) {
      skinGrad.addColorStop(0, '#FCA5A5');
      skinGrad.addColorStop(0.65, '#EF4444');
      skinGrad.addColorStop(1, '#991B1B');
    } else {
      skinGrad.addColorStop(0, isHit ? '#FDBA74' : '#F8C4A8');
      skinGrad.addColorStop(0.7, '#EA9D7E');
      skinGrad.addColorStop(1, '#D1785B');
    }
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.88, headY - headR * 0.28);
    ctx.quadraticCurveTo(cx - headR * 0.9, headY - headR * 1.06, cx, headY - headR * 1.04);
    ctx.quadraticCurveTo(cx + headR * 0.9, headY - headR * 1.06, cx + headR * 0.88, headY - headR * 0.28);
    ctx.quadraticCurveTo(cx + headR * 0.96, headY + headR * 0.25, cx + headR * 0.7, headY + headR * 0.72);
    ctx.quadraticCurveTo(cx + headR * 0.34, headY + headR * 1.04, cx, headY + headR * 1.04);
    ctx.quadraticCurveTo(cx - headR * 0.34, headY + headR * 1.04, cx - headR * 0.7, headY + headR * 0.72);
    ctx.quadraticCurveTo(cx - headR * 0.96, headY + headR * 0.25, cx - headR * 0.88, headY - headR * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Messy brown-black Boss hair
    ctx.fillStyle = '#3B2820';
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
    ctx.fill();
    ctx.stroke();

    // Forehead frown creases
    ctx.strokeStyle = '#7C3A26';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.26, headY - headR * 0.45);
    ctx.quadraticCurveTo(cx, headY - headR * 0.41, cx + headR * 0.26, headY - headR * 0.45);
    ctx.stroke();

    // Eyes & Brows
    const eyeY = headY - headR * 0.08;
    const eyeOffX = headR * 0.35;
    if (isHit) {
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = Math.max(2, 2.4 * scale);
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
      ctx.lineWidth = 1.6 * scale;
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
    } else {
      const eyeW = isShocked ? headR * 0.22 : headR * 0.19;
      const eyeH = isShocked ? headR * 0.23 : headR * 0.17;
      for (const dir of [-1, 1]) {
        const ex = cx + dir * eyeOffX;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const pupilR = isShocked ? eyeW * 0.25 : eyeW * 0.36;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.6 * scale, pupilR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Thick furrowed brows
    ctx.fillStyle = '#2B1D17';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.3 * scale;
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

    // Nose
    const noseY = headY + headR * 0.16;
    ctx.fillStyle = '#DF8D6E';
    ctx.strokeStyle = '#6B3423';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.07, headY - headR * 0.02);
    ctx.lineTo(cx - headR * 0.13, noseY + headR * 0.06);
    ctx.quadraticCurveTo(cx, noseY + headR * 0.14, cx + headR * 0.13, noseY + headR * 0.06);
    ctx.lineTo(cx + headR * 0.07, headY - headR * 0.02);
    ctx.fill();
    ctx.stroke();

    // Roaring / Shocked / Dizzy Mouth (safe rebuilt contour path!)
    const mouthY = headY + headR * 0.52;
    if (isShocked || isHit) {
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = inkW;
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + 2 * scale, headR * 0.28, headR * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isDizzy) {
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = inkW;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.28, mouthY);
      ctx.quadraticCurveTo(cx, mouthY + 5 * scale, cx + headR * 0.28, mouthY);
      ctx.stroke();
    } else {
      const mw = headR * 0.42;
      const mh = headR * 0.25;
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
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + mh * 0.55, mw * 0.56, mh * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - mw, mouthY - mh * 0.78, mw * 2, mh * 0.5);
      ctx.fillRect(cx - mw * 0.85, mouthY + mh * 0.55, mw * 1.7, mh * 0.45);
      ctx.restore();

      traceMouth();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = inkW;
      ctx.stroke();
    }

    // Sweat drops (extra cold sweat bursts when knocked back or shocked!)
    const sweatCount = kb > 0.15 || isShocked ? 3 : 1;
    for (let s = 0; s < sweatCount; s++) {
      const dir = s % 2 === 0 ? -1 : 1;
      const swX = cx + dir * headR * (1.02 + s * 0.14);
      const swY = headY - headR * (0.25 - s * 0.12) + ((t * (16 + s * 8)) % 7) * scale * 0.4;
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(swX, swY - 5 * scale);
      ctx.quadraticCurveTo(swX + 4.5 * scale, swY + 2 * scale, swX, swY + 5 * scale);
      ctx.quadraticCurveTo(swX - 4.5 * scale, swY + 2 * scale, swX, swY - 5 * scale);
      ctx.fill();
      ctx.stroke();
    }

    if (core.bossHitTimer > 0.24) {
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(cx, headY, headR * 1.05, headR * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Cyberpunk hit overload: neon target reticle, digital visor flash, and chromatic glitch slices
    if (core.bossHitTimer > 0 || core.cyberGlitchTimer > 0.05 || core.state === 'SHIELD_BREAK') {
      const cyberStrength = Math.min(
        1,
        Math.max(
          core.bossHitTimer * 2.2,
          core.cyberGlitchTimer * 1.4,
          core.state === 'SHIELD_BREAK' ? 0.85 : 0
        )
      );

      // Brief digital visor flash across Boss eyes
      if (core.bossHitTimer > 0.14) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, (core.bossHitTimer - 0.14) * 3.5);
        ctx.fillStyle = '#00F5D4';
        ctx.fillRect(cx - headR * 0.72, eyeY - headR * 0.12, headR * 1.44, headR * 0.22);
        ctx.fillStyle = '#FF2A85';
        ctx.fillRect(cx - headR * 0.65, eyeY - headR * 0.04, headR * 1.38, headR * 0.08);
        ctx.restore();
      }

      // Neon impact reticle + electric spark halo around Boss
      ctx.save();
      const retR = headR * (1.28 + Math.sin(t * 42) * 0.08);
      ctx.globalAlpha = 0.78 * cyberStrength;
      ctx.strokeStyle = Math.floor(t * 24) % 2 === 0 ? '#00F5D4' : '#FF2A85';
      ctx.lineWidth = 1.8 * scale;
      for (let q = 0; q < 4; q++) {
        const a0 = q * (Math.PI * 0.5) + t * 6.5;
        ctx.beginPath();
        ctx.arc(cx, headY, retR, a0 + 0.18, a0 + 0.68);
        ctx.stroke();
      }
      // Crosshair ticks
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * (retR - 4 * scale), headY);
        ctx.lineTo(cx + dir * (retR + 7 * scale), headY);
        ctx.stroke();
      }

      // Horizontal cyan/magenta glitch tear slices across Boss torso & head
      const sliceCount = core.state === 'SHIELD_BREAK' ? 5 : 3;
      for (let g = 0; g < sliceCount; g++) {
        const seed = Math.sin(t * 78 + g * 19.7);
        const sy = headY - headR * 0.85 + ((g + 0.5) / sliceCount) * (bodyBotY - (headY - headR * 0.85));
        const sw = headR * (1.5 + Math.abs(seed) * 1.4);
        const sh = (2.2 + (g % 2) * 1.8) * scale;
        const sx = cx - sw * 0.5 + seed * 14 * scale;
        ctx.fillStyle = g % 2 === 0 ? 'rgba(0, 245, 212, 0.52)' : 'rgba(255, 42, 133, 0.52)';
        ctx.fillRect(sx, sy, sw, sh);
      }
      ctx.restore();
    }

    if (core.state === 'BOSS_BLOWOUT' && core.blowoutTimer >= 2.85) {
      // Comic steam puffs & pulsing anger veins blowing out of Boss ears
      const puffT = (core.blowoutTimer - 2.85) * 2.2;
      for (const dir of [-1, 1]) {
        const px = cx + dir * (headR * 1.25 + ((puffT * 18) % 16) * scale);
        const py = headY - headR * 0.15 - ((puffT * 12) % 12) * scale;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.6;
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
    const y = deskTopY + 1 * scale;

    ctx.save();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.6 * scale;

    // 1. Left hand holding takeaway coffee cup (viewer's left, matching mockup!)
    const cupX = cx - handSpan * 0.58;
    const cupY = y - 10 * scale;
    const cupW = 14 * scale;
    const cupH = 19 * scale;

    // White paper cup
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(cupX - cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.5, cupY);
    ctx.lineTo(cupX + cupW * 0.38, cupY + cupH);
    ctx.lineTo(cupX - cupW * 0.38, cupY + cupH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brown sleeve
    ctx.fillStyle = '#925B3A';
    ctx.fillRect(cupX - cupW * 0.45, cupY + cupH * 0.32, cupW * 0.9, cupH * 0.38);
    ctx.strokeRect(cupX - cupW * 0.45, cupY + cupH * 0.32, cupW * 0.9, cupH * 0.38);

    // Plastic lid
    ctx.fillStyle = '#E2E8F0';
    this.roundRectPath(ctx, cupX - cupW * 0.58, cupY - 4 * scale, cupW * 1.16, 5 * scale, 2);
    ctx.fill();
    ctx.stroke();

    // Fingers gripping coffee cup
    ctx.fillStyle = '#F3B496';
    for (let f = 0; f < 3; f++) {
      this.roundRectPath(ctx, cupX - cupW * 0.58, cupY + 5 * scale + f * 4 * scale, 7 * scale, 3.6 * scale, 1.5);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Right hand splayed onto oak desk (viewer's right)
    const hx = cx + handSpan;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(hx, y + 3.5 * scale, 12 * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F3B496';
    ctx.beginPath();
    ctx.moveTo(hx - 8 * scale, y - 4 * scale);
    ctx.lineTo(hx + 8 * scale, y - 4 * scale);
    ctx.quadraticCurveTo(hx + 12.5 * scale, y + 1 * scale, hx + 9 * scale, y + 5 * scale);
    ctx.lineTo(hx - 7 * scale, y + 5 * scale);
    ctx.quadraticCurveTo(hx - 13 * scale, y + 4 * scale, hx - 10 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#8C4630';
    ctx.lineWidth = 1.1 * scale;
    for (const fx of [-3.5, 0.5, 4.5]) {
      ctx.beginPath();
      ctx.moveTo(hx + fx * scale, y + 0.5 * scale);
      ctx.lineTo(hx + (fx + 0.5) * scale, y + 4.8 * scale);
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
    const isCyberActive = isShieldBreak || core.bossHitTimer > 0 || core.cyberGlitchTimer > 0.05 || pct <= 0.5;

    ctx.save();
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

    // Boss speech bubble pointing left toward Boss's mouth (cleanly styled & zero overlap)
    traceBubble();
    ctx.fillStyle = isShieldBreak ? '#0F172A' : '#FFFDF9';
    ctx.fill();

    // Holographic hexagon grid mesh inside shield bubble on hit / low HP / shield break
    if (isCyberActive) {
      ctx.save();
      traceBubble();
      ctx.clip();
      const hexR = 11 * scale;
      const stepX = hexR * 1.75;
      const stepY = hexR * 1.5;
      ctx.strokeStyle = isShieldBreak
        ? 'rgba(0, 245, 212, 0.32)'
        : core.bossHitTimer > 0
        ? 'rgba(0, 245, 212, 0.28)'
        : 'rgba(255, 42, 133, 0.14)';
      ctx.lineWidth = 1;
      for (let row = 0; row * stepY < h + hexR; row++) {
        for (let col = 0; col * stepX < w + hexR; col++) {
          const hx = x + col * stepX + (row % 2 === 1 ? stepX * 0.5 : 0);
          const hy = y + row * stepY;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k + Math.PI / 6;
            const px = hx + Math.cos(ang) * hexR * 0.68;
            const py = hy + Math.sin(ang) * hexR * 0.68;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      if (isShieldBreak) {
        // Shattered cyan & magenta cyber-cracks across broken shield
        ctx.strokeStyle = '#00F5D4';
        ctx.lineWidth = 1.8 * scale;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.12, y + h * 0.15);
        ctx.lineTo(x + w * 0.42, y + h * 0.45);
        ctx.lineTo(x + w * 0.68, y + h * 0.32);
        ctx.lineTo(x + w * 0.92, y + h * 0.72);
        ctx.stroke();

        ctx.strokeStyle = '#FF2A85';
        ctx.lineWidth = 1.5 * scale;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.25, y + h * 0.82);
        ctx.lineTo(x + w * 0.48, y + h * 0.48);
        ctx.lineTo(x + w * 0.76, y + h * 0.14);
        ctx.stroke();
      }
      ctx.restore();
    }

    const previewFilled = this.getPreviewFilledSlots(core);
    const willHitWeakness =
      !isShieldBreak &&
      previewFilled.length > 0 &&
      checkShieldWeakness(core.bossWeaknessKind, core.activeComboMatch, previewFilled);

    traceBubble();
    ctx.strokeStyle = isShieldBreak
      ? Math.floor(core.totalTime * 22) % 2 === 0
        ? '#00F5D4'
        : '#FF2A85'
      : willHitWeakness
      ? '#10B981'
      : core.bossHitTimer > 0.15
      ? '#00F5D4'
      : core.cyberGlitchTimer > 0.05
      ? '#FF2A85'
      : '#991B1B';
    ctx.lineWidth = isShieldBreak || willHitWeakness || core.bossHitTimer > 0.15 ? 2.6 : 2.2;
    ctx.stroke();

    // Row 1: Left Boss Name + Right Shield Weakness Pill [怕反问] / [怕甩锅]
    ctx.fillStyle = isShieldBreak ? '#00F5D4' : '#991B1B';
    ctx.font = `900 ${this.fs(10.5, scale, 8.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const row1Y = y + 12 * scale;
    ctx.fillText(core.bossName, x + 9 * scale, row1Y);

    const weakTag = `[${core.bossWeaknessTag}]`;
    const weakBg =
      core.bossWeaknessKind === 'retort'
        ? '#7C3AED'
        : core.bossWeaknessKind === 'blame'
        ? '#0284C7'
        : core.bossWeaknessKind === 'madness'
        ? '#DB2777'
        : '#16A34A';
    ctx.font = `900 ${this.fs(9, scale, 7.5)}px ${FONT_STACK}`;
    const tagW = Math.min(w * 0.56, ctx.measureText(weakTag).width + 10 * scale);
    const tagH = 14 * scale;
    const tagX = x + w - 7 * scale - tagW;
    const tagY = row1Y - tagH * 0.5;
    this.roundRectPath(ctx, tagX, tagY, tagW, tagH, tagH * 0.5);
    ctx.fillStyle = weakBg;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(weakTag, tagX + tagW * 0.5, row1Y + 0.5);

    // Row 2: Boss quote + explicit weakness condition line
    const bottomRowH = 22 * scale;
    const condStripH = 14 * scale;
    const quoteTopY = y + 21 * scale;
    const quoteAvailH = Math.max(16 * scale, h - 21 * scale - bottomRowH - condStripH - 5 * scale);
    ctx.fillStyle = isShieldBreak ? '#F8FAFC' : COLORS.inkDark;
    ctx.font = `800 ${this.fs(10, scale, 8.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxQuoteLines = quoteAvailH >= 24 * scale ? 2 : 1;
    const qLines = this.wrapText(ctx, core.bossQuote, w - 16 * scale, maxQuoteLines);
    const lineStep = 11.5 * scale;
    const startQuoteY = quoteTopY + quoteAvailH * 0.5 - ((qLines.length - 1) * lineStep) * 0.5;
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, x + w * 0.5, startQuoteY + idx * lineStep);
    });

    // Actionable weakness condition strip right above shield bar
    const condY = y + h - bottomRowH - condStripH * 0.5 - 2 * scale;
    const condText = willHitWeakness
      ? `✓ 已锁定[${core.bossWeaknessTag}] ×1.65`
      : `破盾条件：${getShieldWeaknessCondition(core.bossWeaknessKind)}`;
    ctx.font = `800 ${this.fs(8.6, scale, 7.5)}px ${FONT_STACK}`;
    ctx.fillStyle = isShieldBreak ? '#00F5D4' : willHitWeakness ? '#059669' : weakBg;
    ctx.textAlign = 'center';
    ctx.fillText(condText, x + w * 0.5, condY);

    // Row 3 (bottom, cleanly separated from quote & top): Shield Icon on left + HP Bar on right
    const rowCy = y + h - 13 * scale;
    const sbX = x + 17 * scale;
    const sbR = 9.5 * scale;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sbX, rowCy - sbR);
    ctx.lineTo(sbX + sbR * 0.88, rowCy - sbR * 0.6);
    ctx.quadraticCurveTo(sbX + sbR * 0.82, rowCy + sbR * 0.55, sbX, rowCy + sbR);
    ctx.quadraticCurveTo(sbX - sbR * 0.82, rowCy + sbR * 0.55, sbX - sbR * 0.88, rowCy - sbR * 0.6);
    ctx.closePath();
    const sGrad = ctx.createLinearGradient(sbX - sbR, rowCy - sbR, sbX + sbR, rowCy + sbR);
    if (isShieldBreak) {
      sGrad.addColorStop(0, '#00F5D4');
      sGrad.addColorStop(1, '#FF2A85');
    } else {
      sGrad.addColorStop(0, '#FCA5A5');
      sGrad.addColorStop(1, '#DC2626');
    }
    ctx.fillStyle = sGrad;
    ctx.fill();
    ctx.strokeStyle = isShieldBreak ? '#00F5D4' : COLORS.inkDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    const barX = x + 40 * scale;
    const barW = Math.max(48 * scale, x + w - barX - 8 * scale);
    const barH = Math.round(14 * scale);
    const barY = rowCy - barH * 0.5;

    this.roundRectPath(ctx, barX, barY, barW, barH, barH * 0.5);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.strokeStyle = isShieldBreak ? '#FF2A85' : COLORS.inkDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (trailPct > pct + 0.01) {
      this.roundRectPath(ctx, barX + 1.5, barY + 1.5, Math.max(4, (barW - 3) * trailPct), barH - 3, (barH - 3) * 0.5);
      ctx.fillStyle = isShieldBreak ? '#00F5D4' : '#FFFFFF';
      ctx.fill();
    }

    if (pct > 0) {
      const fillW = Math.max(barH - 3, (barW - 3) * pct);
      ctx.save();
      this.roundRectPath(ctx, barX + 1.5, barY + 1.5, barW - 3, barH - 3, (barH - 3) * 0.5);
      ctx.clip();
      const sBarGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      sBarGrad.addColorStop(0, core.bossHitTimer > 0 ? '#00F5D4' : '#FB7185');
      sBarGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = sBarGrad;
      ctx.fillRect(barX + 1.5, barY + 1.5, fillW, barH - 3);
      ctx.restore();
    }

    ctx.fillStyle = isShieldBreak ? '#00F5D4' : '#FFFFFF';
    ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.4;
    const shieldStr = isShieldBreak ? 'BREACH // 0' : `Lv.${core.bossWaveIndex + 1} ${Math.ceil(core.bossShield)}`;
    ctx.strokeText(shieldStr, barX + barW * 0.5, rowCy + 0.5);
    ctx.fillText(shieldStr, barX + barW * 0.5, rowCy + 0.5);

    ctx.restore();
  }

  // =========================================================================
  // MIDDLE ZONE (53%): Slate-Blue Arena + Falling Kraft Long Sentence Banners
  // =========================================================================
  private drawArenaZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;

    const bgGrad = ctx.createLinearGradient(0, arenaRect.y, 0, arenaRect.y + arenaRect.h);
    bgGrad.addColorStop(0, inOverdrive ? '#18181B' : COLORS.arenaTop);
    bgGrad.addColorStop(1, inOverdrive ? '#09090B' : COLORS.arenaBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);
    ctx.clip();

    // Subtle diagonal comic grain lines (dramatic B&W speed backdrop in Overdrive)
    ctx.strokeStyle = inOverdrive ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i < 8; i++) {
      const y = arenaRect.y + i * 56 * scale;
      ctx.beginPath();
      ctx.moveTo(arenaRect.x, y);
      ctx.lineTo(arenaRect.x + arenaRect.w, y - 36 * scale);
      ctx.stroke();
    }

    if (inOverdrive) {
      // High-contrast monochrome frame border + Overdrive countdown banner
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.lineWidth = 4 * scale;
      ctx.strokeRect(arenaRect.x + 2, arenaRect.y + 2, arenaRect.w - 4, arenaRect.h - 4);

      const pillW = Math.min(arenaRect.w - 28 * scale, 260 * scale);
      const pillH = 22 * scale;
      const px = arenaRect.x + (arenaRect.w - pillW) * 0.5;
      const py = arenaRect.y + 8 * scale;
      this.roundRectPath(ctx, px, py, pillW, pillH, pillH * 0.5);
      ctx.fillStyle = 'rgba(24, 24, 27, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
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
    }

    // Bottom red warning zone
    const dangerY = arenaRect.y + arenaRect.h - 2;
    const dangerGrad = ctx.createLinearGradient(0, dangerY - 14 * scale, 0, dangerY + 2);
    dangerGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
    dangerGrad.addColorStop(1, inOverdrive ? 'rgba(255, 255, 255, 0.14)' : 'rgba(239, 68, 68, 0.42)');
    ctx.fillStyle = dangerGrad;
    ctx.fillRect(arenaRect.x, dangerY - 14 * scale, arenaRect.w, 16 * scale);

    // Draw falling long sentence banners
    for (const banner of core.banners) {
      this.drawSentenceBanner(ctx, core, banner);
    }

    // Sliced debris scraps & crisp blade cut flashes
    this.drawSplitScraps(ctx, core);
    this.drawSlashFlashes(ctx, core);

    // Glowing cyan-white tapered razor slash ribbon
    this.drawSlashTrail(ctx, core);

    // Live Combo Multiplier Badge in Arena top-right when comboCount >= 2
    if (core.state === 'PLAYING' && core.tutorialStep === 0 && core.comboCount >= 2) {
      const bonusPct = Math.min(60, (core.comboCount - 1) * 12);
      const comboLabel = `连击 ×${core.comboCount} · +${bonusPct}%伤`;
      ctx.save();
      ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${MONO_STACK}`;
      const cw = ctx.measureText(comboLabel).width + 18 * scale;
      const ch = 20 * scale;
      const cx = arenaRect.x + arenaRect.w - cw - 8 * scale;
      const cy = arenaRect.y + 8 * scale;
      this.roundRectPath(ctx, cx, cy, cw, ch, ch * 0.5);
      ctx.fillStyle = core.comboCount >= 4 ? 'rgba(220, 38, 38, 0.9)' : 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = core.comboCount >= 4 ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = 1.4;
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

    let neededPos: WordPosTag | null = null;
    let promptText = '按住划切左半句废字或「，」，拆碎长句！';
    if (step === 2) {
      if (posSeq.length === 0 || posSeq[0] !== 'SUB') {
        neededPos = 'SUB';
        promptText = posSeq.length > 0 ? '先点下方句槽退回，再先选蓝色【主】字（如「你」）' : '点选蓝色【主】字（如「你」）放进第1格';
      } else if (!posSeq.includes('VERB')) {
        neededPos = 'VERB';
        promptText = '再点橙色【动】字（如「搞」「定」）';
      } else {
        neededPos = 'PUNCT';
        promptText = '最后点紫色【标】「！」组成【正装怼人】！';
      }
    } else if (step === 3) {
      promptText = '已触发弱点「正装怼人」！快点击底部【甩回去！】破盾！';
    }

    // 1. Top cyber tutorial instruction banner + skip button
    const barX = arenaRect.x + 10 * scale;
    const barY = arenaRect.y + 8 * scale;
    const barW = arenaRect.w - 20 * scale;
    const barH = 44 * scale;

    ctx.save();
    this.roundRectPath(ctx, barX, barY, barW, barH, 10 * scale);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Step pill
    const badgeW = 54 * scale;
    const badgeH = 20 * scale;
    this.roundRectPath(ctx, barX + 8 * scale, barY + (barH - badgeH) * 0.5, badgeW, badgeH, badgeH * 0.5);
    ctx.fillStyle = step === 3 ? '#10B981' : '#0284C7';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`教学 ${step}/3`, barX + 8 * scale + badgeW * 0.5, barY + barH * 0.5 + 0.5);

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
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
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
      } else if (step === 2 && neededPos) {
        const candidates = banner.tokens.filter((tk) => !tk.removed && tk.posTag === neededPos);
        const preferred =
          neededPos === 'SUB'
            ? candidates.find((tk) => tk.text === '你') ?? candidates[0]
            : neededPos === 'VERB'
            ? candidates.find((tk) => tk.text === '搞' || tk.text === '定') ?? candidates[0]
            : candidates.find((tk) => tk.text === '！') ?? candidates[0];

        if (preferred) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 9);
          const tx = banner.x + preferred.localX;
          const ty = banner.y + preferred.localY;
          ctx.strokeStyle = pulse > 0.5 ? '#00F5D4' : '#FDE047';
          ctx.lineWidth = 2.8 * scale;
          this.roundRectPath(ctx, tx - 3 * scale, ty - 3 * scale, preferred.w + 6 * scale, preferred.h + 6 * scale, 8 * scale);
          ctx.stroke();

          ctx.fillStyle = '#00F5D4';
          ctx.font = `900 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText('点这里', tx + preferred.w * 0.5, ty - 9 * scale);
        }
      } else if (step === 3) {
        const bob = Math.sin(t * 8) * 4 * scale;
        const ax = core.layout.fireBtnRect.x + core.layout.fireBtnRect.w * 0.5;
        const ay = arenaRect.y + arenaRect.h - 18 * scale + bob;
        ctx.fillStyle = '#00F5D4';
        ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText('点击下方【甩回去！】发射破盾 ↓', ax, ay);
      }
    }

    ctx.restore();
  }

  private drawSentenceBanner(ctx: CanvasRenderingContext2D, core: GameCore, banner: SentenceBanner): void {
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

    // Pulsing danger glow when past halfway or @全体成员
    if (isPastHalf && !inOverdrive) {
      ctx.save();
      ctx.globalAlpha = 0.25 + flashPulse * 0.45;
      ctx.strokeStyle = isRecalling && banner.recallTimer > 1.5 ? '#F59E0B' : '#EF4444';
      ctx.lineWidth = (4 + flashPulse * 3) * scale;
      this.roundRectPath(ctx, x - 2 * scale, y - 2 * scale, w + 4 * scale, h + 4 * scale, rad + 2 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // Soft drop shadow behind chat card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    this.roundRectPath(ctx, x + 2 * scale, y + 4 * scale, w, h, rad);
    ctx.fill();

    // Comic speech-bubble card pointing slightly up toward Boss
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

    const cardGrad = ctx.createLinearGradient(0, y, 0, y + h);
    if (inOverdrive) {
      cardGrad.addColorStop(0, '#E4E4E7');
      cardGrad.addColorStop(1, '#A1A1AA');
    } else if (isFrozen) {
      cardGrad.addColorStop(0, '#E0F2FE');
      cardGrad.addColorStop(1, '#BAE6FD');
    } else if (banner.hitFlash > 0.25) {
      cardGrad.addColorStop(0, '#FEF9C3');
      cardGrad.addColorStop(1, '#F3E9D4');
    } else if (isPastHalf && flashPulse > 0.55) {
      cardGrad.addColorStop(0, '#FEE2E2');
      cardGrad.addColorStop(1, '#FECACA');
    } else if (isRecalling) {
      cardGrad.addColorStop(0, '#FEF3C7');
      cardGrad.addColorStop(1, '#FDE68A');
    } else if (isMentionAll) {
      cardGrad.addColorStop(0, '#FFF7ED');
      cardGrad.addColorStop(1, '#FDE6D2');
    } else {
      cardGrad.addColorStop(0, '#FFFDF8');
      cardGrad.addColorStop(1, '#F3E9D4');
    }
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // Header tint bar clipped inside bubble
    ctx.save();
    ctx.clip();
    ctx.fillStyle = inOverdrive
      ? '#D4D4D8'
      : isFrozen
      ? '#7DD3FC'
      : banner.hitFlash > 0.25
      ? '#FEF08A'
      : isPastHalf && flashPulse > 0.55
      ? '#FCA5A5'
      : isRecalling
      ? '#FCD34D'
      : isMentionAll
      ? '#FEE2E2'
      : '#E7DCC6';
    ctx.fillRect(x, y, w, headerH);

    // 撤回中 live countdown progress bar along bottom edge of header
    if (isRecalling && banner.maxRecallTimer > 0) {
      const rp = Math.max(0, Math.min(1, banner.recallTimer / banner.maxRecallTimer));
      ctx.fillStyle = rp <= 0.45 ? '#DC2626' : '#EA580C';
      ctx.fillRect(x, y + headerH - 3 * scale, w * rp, 3 * scale);
    }

    ctx.strokeStyle = isMentionAll || isPastHalf ? 'rgba(220, 38, 38, 0.35)' : 'rgba(59, 40, 32, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + headerH);
    ctx.lineTo(x + w, y + headerH);
    ctx.stroke();
    ctx.restore();

    // Outer comic ink outline
    ctx.strokeStyle = inOverdrive
      ? '#52525B'
      : isFrozen
      ? '#0284C7'
      : isPastHalf && flashPulse > 0.5
      ? '#EF4444'
      : isRecalling
      ? '#D97706'
      : banner.slowTimer > 0
      ? '#0284C7'
      : isMentionAll
      ? '#B91C1C'
      : '#3B2820';
    ctx.lineWidth = isPastHalf || isFrozen ? 2.6 : isMentionAll || isRecalling ? 2.4 : 2.1;
    ctx.stroke();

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
    const x = banner.x + tok.localX + shakeX;
    const y = banner.y + tok.localY;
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
      ctx.restore();
      return;
    }

    ctx.save();
    const lip = 3 * scale;
    const rad = 6 * scale;
    const isFrozen = banner.freezeTimer > 0;

    // 3D bottom lip
    this.roundRectPath(ctx, x, y + lip, w, h - lip * 0.35, rad);
    ctx.fillStyle = tok.isKeyword ? '#B45309' : inOverdrive ? '#52525B' : isFrozen ? '#0284C7' : COLORS.kraftTileLip;
    ctx.fill();

    // Tile top face (Golden stays vivid during Overdrive B&W slow-mo!)
    this.roundRectPath(ctx, x, y, w, h - lip, rad);
    const tileGrad = ctx.createLinearGradient(0, y, 0, y + h - lip);
    if (tok.isKeyword) {
      tileGrad.addColorStop(0, '#FEF9C3');
      tileGrad.addColorStop(0.55, '#FDE047');
      tileGrad.addColorStop(1, '#F59E0B');
    } else if (inOverdrive) {
      tileGrad.addColorStop(0, '#F4F4F5');
      tileGrad.addColorStop(1, '#D4D4D8');
    } else if (isFrozen) {
      tileGrad.addColorStop(0, '#F0F9FF');
      tileGrad.addColorStop(1, '#BAE6FD');
    } else {
      tileGrad.addColorStop(0, COLORS.kraftTileTop);
      tileGrad.addColorStop(1, COLORS.kraftTileBot);
    }
    ctx.fillStyle = tileGrad;
    ctx.fill();

    if (tok.isKeyword) {
      ctx.save();
      this.roundRectPath(ctx, x, y, w, h - lip, rad);
      ctx.clip();
      const glintCycle = (core.totalTime * 1.4 + tok.id * 0.3) % 2.4;
      if (glintCycle < 0.85) {
        const gx = x - w * 0.4 + glintCycle * w * 2.2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + 10 * scale, y);
        ctx.lineTo(gx - 2 * scale, y + h - lip);
        ctx.lineTo(gx - 12 * scale, y + h - lip);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.strokeStyle = tok.isKeyword
      ? '#92400E'
      : tok.specialFunc === 'blast'
      ? '#EA580C'
      : tok.specialFunc === 'freeze'
      ? '#0284C7'
      : '#3B2820';
    ctx.lineWidth = tok.isKeyword || tok.specialFunc === 'blast' || tok.specialFunc === 'freeze' ? 2 : 1.5;
    ctx.stroke();

    // Functional token micro-cue on top edge
    if (tok.specialFunc === 'blast') {
      this.drawVectorIcon(ctx, 'burst', x + 5.5 * scale, y + 5.5 * scale, 4 * scale, '#EF4444', '#FDE047');
    } else if (tok.specialFunc === 'freeze') {
      this.drawVectorIcon(ctx, 'sparkle', x + 5.5 * scale, y + 5.5 * scale, 3.8 * scale, '#0284C7', '#E0F2FE');
    } else if (tok.specialFunc === 'connector') {
      // Subtle scissor cut notch on top edge hinting physical split point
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
    ctx.fillStyle = tok.isKeyword ? '#451A03' : '#1E1B18';
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tok.text, x + w * 0.5, y + (h - lip) * 0.39);

    // Lightweight POS tag pill (SUB / VERB / PUNCT) at bottom edge of tile
    this.drawPosMicroTag(ctx, tok.posTag, x + w * 0.5, y + h - lip - 1.5 * scale, w - 3 * scale, scale);

    // Corner sparkle on rare gold token
    if (tok.isKeyword) {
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
  // BOTTOM ZONE (25%): Cool Light Deck, 【反击句槽】 5 Slots & 「甩回去！」 Button
  // =========================================================================
  private drawBottomZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { bottomZoneRect, sentenceFrameRect, sentenceSlotRects, fireBtnRect, scale } = core.layout;

    // Clean light-gray comic deck matching mockup
    const bgGrad = ctx.createLinearGradient(0, bottomZoneRect.y, 0, bottomZoneRect.y + bottomZoneRect.h);
    bgGrad.addColorStop(0, COLORS.bottomBgTop);
    bgGrad.addColorStop(1, COLORS.bottomBgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(bottomZoneRect.x, bottomZoneRect.y, bottomZoneRect.w, bottomZoneRect.h);

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bottomZoneRect.x, bottomZoneRect.y);
    ctx.lineTo(bottomZoneRect.x + bottomZoneRect.w, bottomZoneRect.y);
    ctx.stroke();

    // Live Combo + Shield Weakness Match Strip above 【反击句槽】
    const headerCenterY = Math.round((bottomZoneRect.y + sentenceFrameRect.y) * 0.5 + 1 * scale);
    const centerX = bottomZoneRect.x + bottomZoneRect.w * 0.5;
    const combo = core.activeComboMatch;
    const previewFilled = this.getPreviewFilledSlots(core);
    const weakStatus = getWeaknessProgressHint(core.bossWeaknessKind, combo, previewFilled);

    if (combo && previewFilled.length > 0) {
      const isFormed = combo.kind !== 'normal_counter';
      const isHighlight = weakStatus.hit || isFormed;
      const pulse = isHighlight ? 1 + Math.sin(core.totalTime * 8) * 0.025 : 1;
      const badgeStr = weakStatus.hit
        ? isFormed
          ? `✓ 命中[${core.bossWeaknessTag}] ×1.65 · ${combo.title}`
          : `✓ 命中[${core.bossWeaknessTag}] · 凑成句伤更高`
        : isFormed
        ? `${combo.title} · ${weakStatus.hint}`
        : `${combo.title} · ${combo.effectLabel}`;

      ctx.save();
      ctx.translate(centerX, headerCenterY);
      ctx.scale(pulse, pulse);
      ctx.font = `900 ${this.fs(10.8, scale, 9)}px ${FONT_STACK}`;
      const iconR = 5.2 * scale;
      const gap = 5 * scale;
      const maxBadgeW = bottomZoneRect.w - 14 * scale;
      const rawTextW = ctx.measureText(badgeStr).width;
      const pillW = Math.min(maxBadgeW, rawTextW + iconR * 2 + gap + 18 * scale);
      const pillH = Math.round(21 * scale);

      this.roundRectPath(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fillStyle = weakStatus.hit ? '#059669' : isFormed ? combo.color : '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = weakStatus.hit ? '#FDE047' : isFormed ? COLORS.inkDark : '#94A3B8';
      ctx.lineWidth = weakStatus.hit ? 2.2 : isFormed ? 1.8 : 1.4;
      ctx.stroke();

      const availTextW = pillW - (iconR * 2 + gap + 14 * scale);
      const fitScale = rawTextW > availTextW && rawTextW > 0 ? availTextW / rawTextW : 1;
      const contentW = iconR * 2 + gap + rawTextW * fitScale;
      const startX = -contentW * 0.5;
      this.drawVectorIcon(
        ctx,
        weakStatus.hit ? 'burst' : combo.icon,
        startX + iconR,
        0,
        iconR,
        isHighlight ? '#FFFFFF' : combo.color,
        isHighlight ? '#FDE047' : '#94A3B8'
      );

      ctx.save();
      ctx.translate(startX + iconR * 2 + gap, 0.5);
      if (fitScale < 1) ctx.scale(fitScale, 1);
      ctx.fillStyle = isHighlight ? '#FFFFFF' : '#334155';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeStr, 0, 0);
      ctx.restore();

      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = COLORS.inkDark;
      ctx.font = `900 ${this.fs(11.5, scale, 9.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `【反击句槽】[${core.bossWeaknessTag}]：${getShieldWeaknessCondition(core.bossWeaknessKind)}`,
        centerX,
        headerCenterY
      );
      ctx.restore();
    }

    // Recessed Pill Tray
    ctx.save();
    const trayRadius = sentenceFrameRect.h * 0.45;
    this.roundRectPath(ctx, sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, sentenceFrameRect.h, trayRadius);
    ctx.fillStyle = '#D9E2EC';
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner recessed subtle groove
    this.roundRectPath(
      ctx,
      sentenceFrameRect.x + 3,
      sentenceFrameRect.y + 3,
      sentenceFrameRect.w - 6,
      sentenceFrameRect.h - 6,
      Math.max(8, trayRadius - 3)
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 5 Slots + "+" connectors
    for (let i = 0; i < sentenceSlotRects.length; i++) {
      const r = sentenceSlotRects[i];
      const tile = core.sentenceSlots[i];
      this.drawSentenceSlot(ctx, core, r, tile);

      if (i < sentenceSlotRects.length - 1) {
        const nextR = sentenceSlotRects[i + 1];
        const plusX = (r.x + r.w + nextR.x) * 0.5;
        const plusY = r.y + r.h * 0.5;
        const showPlus = Boolean(tile && core.sentenceSlots[i + 1]);
        ctx.save();
        ctx.fillStyle = showPlus ? COLORS.inkDark : '#94A3B8';
        ctx.font = `900 ${this.fs(15, scale, 12)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', plusX, plusY);
        ctx.restore();
      }
    }

    // Prominent 3D "甩回去！" Button
    this.drawFireButton(ctx, core, fireBtnRect);
  }

  private drawSentenceSlot(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    tile: SlotTile | null
  ): void {
    const { scale } = core.layout;
    ctx.save();

    if (!tile) {
      const cx = rect.x + rect.w * 0.5;
      const cy = rect.y + rect.h * 0.5;
      const rad = Math.min(rect.w, rect.h) * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = '#C2CEDB';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      return;
    }

    const popScale = 1 + tile.popAnim * 0.14;
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);

    const lip = 3.5 * scale;
    const rad = 8 * scale;
    this.roundRectPath(ctx, rect.x, rect.y + lip, rect.w, rect.h - lip * 0.4, rad);
    ctx.fillStyle = tile.isKeyword ? '#B45309' : COLORS.kraftTileLip;
    ctx.fill();

    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h - lip, rad);
    const tileGrad = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h - lip);
    if (tile.isKeyword) {
      tileGrad.addColorStop(0, '#FEF9C3');
      tileGrad.addColorStop(0.55, '#FDE047');
      tileGrad.addColorStop(1, '#F59E0B');
    } else {
      tileGrad.addColorStop(0, COLORS.kraftTileTop);
      tileGrad.addColorStop(1, COLORS.kraftTileBot);
    }
    ctx.fillStyle = tileGrad;
    ctx.fill();
    ctx.strokeStyle = tile.isKeyword ? '#92400E' : '#3B2820';
    ctx.lineWidth = 2;
    ctx.stroke();

    const fontPx = this.fs(tile.text.length >= 3 ? 11 : tile.text.length === 2 ? 12.5 : 15, scale, 10);
    ctx.fillStyle = tile.isKeyword ? '#451A03' : '#1E1B18';
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.text, cx, rect.y + (rect.h - lip) * 0.41);

    this.drawPosMicroTag(ctx, tile.posTag, cx, rect.y + rect.h - lip - 1.5 * scale, rect.w - 6 * scale, scale);

    if (tile.isKeyword) {
      this.drawVectorIcon(ctx, 'sparkle', rect.x + rect.w - 6.5 * scale, rect.y + 6.5 * scale, 4.2 * scale, '#FFFFFF', '#FDE047');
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
    const isFull = core.sentenceSlots.every((t) => t !== null);
    const pressed = core.pressedButtonId === 'fire_btn';
    const pressOffset = pressed ? 3 * scale : 0;

    ctx.save();
    // Silver outer tray bezel
    this.roundRectPath(ctx, rect.x - 5 * scale, rect.y + 4 * scale, rect.w + 10 * scale, rect.h + 4 * scale, 12 * scale);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3D bottom lip
    const lipH = 6 * scale;
    this.roundRectPath(ctx, rect.x, rect.y + pressOffset + lipH, rect.w, rect.h - lipH, 10 * scale);
    ctx.fillStyle = COLORS.coralLip;
    ctx.fill();

    const faceRect: Rect = {
      x: rect.x,
      y: rect.y + pressOffset,
      w: rect.w,
      h: rect.h - lipH,
    };
    this.roundRectPath(ctx, faceRect.x, faceRect.y, faceRect.w, faceRect.h, 10 * scale);
    const btnGrad = ctx.createLinearGradient(0, faceRect.y, 0, faceRect.y + faceRect.h);
    btnGrad.addColorStop(0, hasWords ? COLORS.coralTop : '#EA7C66');
    btnGrad.addColorStop(1, hasWords ? COLORS.coralBot : '#C54A38');
    ctx.fillStyle = btnGrad;
    ctx.fill();

    // Glossy top highlight
    this.roundRectPath(ctx, faceRect.x + 6, faceRect.y + 3, faceRect.w - 12, faceRect.h * 0.36, 6 * scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fill();

    this.roundRectPath(ctx, faceRect.x, faceRect.y, faceRect.w, faceRect.h, 10 * scale);
    ctx.strokeStyle = core.tutorialStep === 3 ? '#00F5D4' : isFull ? '#FEF08A' : '#3B2820';
    ctx.lineWidth = core.tutorialStep === 3 ? 3 : isFull ? 2.4 : 2;
    ctx.stroke();

    if (core.tutorialStep === 3) {
      const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 10);
      ctx.save();
      ctx.strokeStyle = pulse > 0.5 ? '#00F5D4' : '#FDE047';
      ctx.lineWidth = 2.5 * scale;
      this.roundRectPath(ctx, rect.x - 4 * scale, rect.y - 4 * scale + pressOffset, rect.w + 8 * scale, rect.h + 8 * scale, 13 * scale);
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = `900 ${this.fs(22, scale, 17)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#7F1D1D';
    ctx.strokeText('甩回去！', faceRect.x + faceRect.w * 0.5, faceRect.y + faceRect.h * 0.5 + 1);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillText('甩回去！', faceRect.x + faceRect.w * 0.5, faceRect.y + faceRect.h * 0.5 + 1);

    ctx.restore();
  }

  // =========================================================================
  // FLYING TILES, PROJECTILES, PARTICLES, CALLOUTS & TOAST
  // =========================================================================
  private drawFlyingTiles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const f of core.flyingTiles) {
      const t = Math.min(1, f.progress);
      const hx = f.hoverX ?? (f.fromX + f.toX) * 0.5;
      const hy = f.hoverY ?? Math.max(f.fromY + 26 * scale, (f.fromY + f.toY) * 0.52);

      let x = f.fromX;
      let y = f.fromY;
      let tileScale = 1;
      // Phase 1 (0 -> 0.62): pop & float in the open half-screen so player sees extracted word + POS tag
      // Phase 2 (0.62 -> 1.0): swoop crisply into bottom counter slot
      if (t < 0.62) {
        const p1 = t / 0.62;
        const popEase = 1 - Math.pow(1 - Math.min(1, p1 * 1.45), 3);
        const bob = Math.sin(p1 * Math.PI * 2) * 3.5 * scale;
        x = f.fromX + (hx - f.fromX) * popEase;
        y = f.fromY + (hy - f.fromY) * popEase + bob;
        tileScale = 1 + 0.24 * Math.sin(Math.min(1, p1 * 1.3) * Math.PI * 0.5);
      } else {
        const p2 = (t - 0.62) / 0.38;
        const swoopEase = p2 * p2 * (3 - 2 * p2);
        const arc = Math.sin(p2 * Math.PI) * 14 * scale;
        x = hx + (f.toX - hx) * swoopEase;
        y = hy + (f.toY - hy) * swoopEase - arc;
        tileScale = 1.24 - 0.24 * swoopEase;
      }

      const w = Math.max(36 * scale, f.text.length * 14 * scale + 14 * scale);
      const h = 36 * scale;

      ctx.save();
      // Glowing trail from origin -> hover -> current position
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = f.isKeyword ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = 4.5 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (t < 0.62) {
        ctx.moveTo(f.fromX, f.fromY);
        ctx.lineTo(x, y);
      } else {
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo((hx + f.toX) * 0.5, Math.min(hy, f.toY) - 18 * scale, x, y);
      }
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      ctx.scale(tileScale, tileScale);

      // Crisp aura ring while hovering in open arena
      if (t < 0.62) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = f.isKeyword ? '#FDE047' : '#00F5D4';
        ctx.lineWidth = 2;
        this.roundRectPath(ctx, -w * 0.5 - 3 * scale, -h * 0.5 - 3 * scale, w + 6 * scale, h + 6 * scale, 9 * scale);
        ctx.stroke();
        ctx.restore();
      }

      this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 7 * scale);
      ctx.fillStyle = f.isKeyword ? '#FDE08D' : COLORS.kraftTileTop;
      ctx.fill();
      ctx.strokeStyle = f.isKeyword ? '#92400E' : '#3B2820';
      ctx.lineWidth = 2;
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
        // 巨幅大字报 (Giant Comic Big-Character Poster) slamming toward Boss!
        const posterScale = 0.85 + Math.sin(t * Math.PI) * 0.45 + ease * 0.25;
        ctx.strokeStyle = p.hitWeakness ? '#EF4444' : '#FACC15';
        ctx.lineWidth = 18 * scale;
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

        // Poster shadow & cream newsprint sheet
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        this.roundRectPath(ctx, -cardW * 0.5 + 4 * scale, -cardH * 0.5 + 5 * scale, cardW, cardH, 8 * scale);
        ctx.fill();

        this.roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 8 * scale);
        ctx.fillStyle = '#FEF3C7';
        ctx.fill();
        ctx.strokeStyle = p.hitWeakness ? '#DC2626' : '#991B1B';
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Inner double-line poster border
        this.roundRectPath(ctx, -cardW * 0.5 + 4 * scale, -cardH * 0.5 + 4 * scale, cardW - 8 * scale, cardH - 8 * scale, 5 * scale);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Top red stamp bar
        ctx.fillStyle = p.hitWeakness ? '#DC2626' : p.color;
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
        ctx.lineWidth = (p.isCrit ? 12 : 7) * scale;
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

        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        this.roundRectPath(ctx, x - pillW * 0.5, y - pillH * 0.5, pillW, pillH, 10 * scale);
        ctx.fillStyle = isSpecialCombo && combo ? combo.color : p.isCrit ? '#E63D24' : '#0EA5E9';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = isSpecialCombo ? '#FDE047' : '#FFFFFF';
        ctx.lineWidth = isSpecialCombo ? 2.4 : 2;
        ctx.stroke();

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
    const { scale } = core.layout;
    for (const c of core.callouts) {
      const alpha = Math.max(0, 1 - Math.pow(c.life / c.maxLife, 1.8));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textBaseline = 'middle';

      const mainSize = this.fs(c.isCrit ? 19 : 14, scale, 12);
      ctx.font = `900 ${mainSize}px ${FONT_STACK}`;
      if (c.icon) {
        const iconR = mainSize * 0.46;
        const gap = 5 * scale;
        this.drawIconTextRow(
          ctx,
          c.icon,
          c.text,
          c.x,
          c.y,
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
        ctx.strokeText(c.text, c.x, c.y);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }

      if (c.subtext) {
        ctx.textAlign = 'center';
        ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = COLORS.inkDark;
        ctx.strokeText(c.subtext, c.x, c.y + mainSize * 0.95);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(c.subtext, c.x, c.y + mainSize * 0.95);
      }
      ctx.restore();
    }
  }

  private drawCyberGlitchOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { topZoneRect, arenaRect, stage, scale } = core.layout;
    const t = core.totalTime;
    const intensity =
      core.state === 'SHIELD_BREAK' ? 0.92 : Math.min(1, core.cyberGlitchTimer * 1.45);
    if (intensity <= 0.02) return;

    ctx.save();

    // 1. Faint CRT scanlines across Top Zone and upper Arena
    const scanBottom = arenaRect.y + arenaRect.h * 0.28;
    ctx.fillStyle = `rgba(0, 245, 212, ${0.07 * intensity})`;
    for (let y = topZoneRect.y; y < scanBottom; y += 5 * scale) {
      ctx.fillRect(stage.x, y, stage.w, 1.4 * scale);
    }

    // 2. Horizontal neon cyan & magenta chromatic displacement bars
    const barCount = core.state === 'SHIELD_BREAK' ? 8 : 5;
    for (let i = 0; i < barCount; i++) {
      const seed = Math.sin(t * 72 + i * 27.3);
      const ySeed = (Math.sin(t * 44 + i * 13.9) + 1) * 0.5;
      const by = topZoneRect.y + ySeed * (topZoneRect.h + arenaRect.h * 0.35);
      const bw = stage.w * (0.18 + Math.abs(seed) * 0.44);
      const bx = stage.x + ((seed + 1) * 0.5) * (stage.w - bw);
      const bh = (2 + (i % 3) * 2.2) * scale;

      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(0, 245, 212, ${0.26 * intensity})`
          : `rgba(255, 42, 133, ${0.26 * intensity})`;
      ctx.fillRect(bx, by, bw, bh);
    }

    // 3. Brief chromatic corner flash during SHIELD_BREAK
    if (core.state === 'SHIELD_BREAK') {
      const edgeAlpha = 0.22 + 0.12 * Math.sin(t * 28);
      ctx.strokeStyle = `rgba(0, 245, 212, ${edgeAlpha})`;
      ctx.lineWidth = 4 * scale;
      ctx.strokeRect(stage.x + 2 * scale, stage.y + 2 * scale, stage.w - 4 * scale, stage.h - 4 * scale);

      ctx.strokeStyle = `rgba(255, 42, 133, ${edgeAlpha * 0.9})`;
      ctx.lineWidth = 2.2 * scale;
      ctx.strokeRect(stage.x + 6 * scale, stage.y + 6 * scale, stage.w - 12 * scale, stage.h - 12 * scale);
    }

    ctx.restore();
  }

  private drawShieldBreakBanner(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, scale } = core.layout;
    const cx = arenaRect.x + arenaRect.w * 0.5;
    const cy = arenaRect.y + arenaRect.h * 0.38;
    const pulse = 1 + Math.sin(core.totalTime * 18) * 0.04;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    const bw = Math.min(arenaRect.w - 28 * scale, 280 * scale);
    const bh = 74 * scale;
    const left = -bw * 0.5;
    const top = -bh * 0.5;

    // Dark translucent cyber terminal backdrop
    this.roundRectPath(ctx, left, top, bw, bh, 12 * scale);
    ctx.fillStyle = 'rgba(9, 13, 24, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Animated horizontal scan-sweep bar clipped inside terminal box
    ctx.save();
    this.roundRectPath(ctx, left, top, bw, bh, 12 * scale);
    ctx.clip();
    const sweepY = top + ((core.totalTime * 120 * scale) % (bh + 18 * scale)) - 9 * scale;
    const sweepGrad = ctx.createLinearGradient(0, sweepY - 6 * scale, 0, sweepY + 6 * scale);
    sweepGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(0, 245, 212, 0.24)');
    sweepGrad.addColorStop(1, 'rgba(255, 42, 133, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(left, sweepY - 6 * scale, bw, 12 * scale);
    ctx.restore();

    // Neon cyan & magenta corner brackets
    const brk = 12 * scale;
    ctx.lineWidth = 2.8 * scale;
    ctx.strokeStyle = '#00F5D4';
    // Top-left & bottom-right cyan
    ctx.beginPath();
    ctx.moveTo(left - 3 * scale, top + brk);
    ctx.lineTo(left - 3 * scale, top - 3 * scale);
    ctx.lineTo(left + brk, top - 3 * scale);
    ctx.moveTo(left + bw - brk, top + bh + 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + bh + 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + bh - brk);
    ctx.stroke();

    // Top-right & bottom-left magenta
    ctx.strokeStyle = '#FF2A85';
    ctx.beginPath();
    ctx.moveTo(left + bw - brk, top - 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top - 3 * scale);
    ctx.lineTo(left + bw + 3 * scale, top + brk);
    ctx.moveTo(left - 3 * scale, top + bh - brk);
    ctx.lineTo(left - 3 * scale, top + bh + 3 * scale);
    ctx.lineTo(left + brk, top + bh + 3 * scale);
    ctx.stroke();

    // Chromatic offset title + crisp foreground title
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(20, scale, 16)}px ${FONT_STACK}`;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FF2A85';
    ctx.fillText('话术护盾已击破！', 11 * scale, -10 * scale);
    ctx.fillStyle = '#00F5D4';
    ctx.fillText('话术护盾已击破！', 7 * scale, -12 * scale);
    ctx.restore();

    this.drawIconTextRow(
      ctx,
      'burst',
      '话术护盾已击破！',
      0,
      -11 * scale,
      9.5 * scale,
      6 * scale,
      '#FFFFFF',
      '#00F5D4',
      '#FF2A85',
      2.6
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00F5D4';
    ctx.font = `800 ${this.fs(11, scale, 9.5)}px ${MONO_STACK}`;
    ctx.fillText('SYSTEM BREACH · 下一层话术护盾重载中', 0, 15 * scale);
    ctx.restore();
  }

  private drawBossBlowoutScene(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect, bossRect, stage, scale } = core.layout;
    const t = core.blowoutTimer;

    ctx.save();
    // Dim middle & bottom slightly so Boss + dialogue pop crisply
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.fillRect(arenaRect.x, arenaRect.y, stage.w, stage.y + stage.h - arenaRect.y);

    const cx = stage.x + stage.w * 0.5;

    // Phase 1 (0s+): Boss asks "你什么意思？"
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

    // Speech tail pointing up to Boss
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

    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#64748B';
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
      // Impact speed lines behind player retort
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2.5 * scale;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 36 * scale, b2Y + b2H + 6 * scale);
        ctx.lineTo(cx + i * 28 * scale, b2Y + b2H + 38 * scale);
        ctx.stroke();
      }

      this.roundRectPath(ctx, b2X + 3 * scale, b2Y + 5 * scale, b2W, b2H, 16 * scale);
      ctx.fillStyle = '#7F1D1D';
      ctx.fill();

      this.roundRectPath(ctx, b2X, b2Y, b2W, b2H, 16 * scale);
      const pGrad = ctx.createLinearGradient(0, b2Y, 0, b2Y + b2H);
      pGrad.addColorStop(0, COLORS.coralTop);
      pGrad.addColorStop(1, COLORS.coralBot);
      ctx.fillStyle = pGrad;
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
      ctx.fillText('打工人 · 原封不动甩回去：', cx, b2Y + 21 * scale);

      ctx.font = `900 ${this.fs(28, scale, 22)}px ${FONT_STACK}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#7F1D1D';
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

      // Radial comic starburst around Boss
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
      ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Stamp banner in lower arena
      const expY = b1Y + b1H + 132 * scale;
      const expW = Math.min(stage.w - 36 * scale, 266 * scale);
      const expH = 56 * scale;
      const pulse = 1 + Math.sin(t * 22) * 0.04;

      ctx.save();
      ctx.translate(cx, expY + expH * 0.5);
      ctx.scale(pulse, pulse);
      this.roundRectPath(ctx, -expW * 0.5, -expH * 0.5, expW, expH, 14 * scale);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.95)';
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.font = `900 ${this.fs(19, scale, 16)}px ${FONT_STACK}`;
      this.drawIconTextRow(ctx, 'burst', '老板怒气大爆炸！！', 0, -9 * scale, 9 * scale, 6 * scale, '#FDE047', '#EF4444', '#FFFFFF');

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

    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 3 * scale;
    this.roundRectPath(ctx, tx, ty, tw, th, th * 0.5);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.96)';
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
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
    this.roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const activeTopic = core.workplaceTopics[core.currentTopicIndex];
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'bolt',
      `${activeTopic?.title ?? '职场对线'} · 弱点[${core.bossWeaknessTag}]`,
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
    ctx.fillStyle = 'rgba(9, 13, 24, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3 * scale;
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
    ctx.lineWidth = 6 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Inner dashed cyber ring
    ctx.save();
    ctx.rotate(core.totalTime * 1.8);
    ctx.setLineDash([6 * scale, 6 * scale]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR - 11 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = subAccent;
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();
    ctx.restore();

    // Popping Digit (3 -> 2 -> 1) with crisp chromatic glitch offset
    ctx.save();
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${this.fs(58, scale, 42)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#FF2A85';
    ctx.fillText(String(digit), 3 * scale, 2 * scale);
    ctx.fillStyle = '#00F5D4';
    ctx.fillText(String(digit), -3 * scale, -1 * scale);

    ctx.globalAlpha = 1;
    ctx.lineWidth = 6 * scale;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.strokeText(String(digit), 0, 2 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(digit), 0, 2 * scale);
    ctx.restore();
    ctx.restore();

    // Bottom quick-guide banner
    const guideW = Math.min(arenaRect.w - 28 * scale, 276 * scale);
    const guideH = 44 * scale;
    const guideX = cx - guideW * 0.5;
    const guideY = cy + ringR + 22 * scale;
    this.roundRectPath(ctx, guideX, guideY, guideW, guideH, 12 * scale);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 36 * scale, 290 * scale);
    const cardH = 250 * scale;
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 16 * scale);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    this.drawIconTextRow(ctx, 'pause', '摸鱼暂停中', cx + cardW * 0.5, cy + 38 * scale, 9 * scale, 7 * scale, COLORS.inkDark, '#0EA5E9', COLORS.inkDark);

    const btnW = cardW - 44 * scale;
    const btnH = 42 * scale;
    const resumeRect: Rect = { x: cx + 22 * scale, y: cy + 74 * scale, w: btnW, h: btnH };
    const restartRect: Rect = { x: cx + 22 * scale, y: cy + 126 * scale, w: btnW, h: btnH };
    const lobbyRect: Rect = { x: cx + 22 * scale, y: cy + 178 * scale, w: btnW, h: btnH };

    this.drawModalButton(ctx, core, resumeRect, 'pause_resume', '继续反杀老板', '#E63D24', '#FFFFFF', () =>
      core.togglePause()
    );
    this.drawModalButton(ctx, core, restartRect, 'pause_restart', '重开本局', '#E2E8F0', COLORS.inkDark, () =>
      core.startNewMatch()
    );
    this.drawModalButton(ctx, core, lobbyRect, 'pause_lobby', '返回赛博主页', '#0F172A', '#00F5D4', () =>
      core.returnToLobby()
    );

    ctx.restore();
  }

  private drawSettlementModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const sum = core.settlement;
    if (!sum) return;
    const { stage, scale } = core.layout;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const hasCodex = sum.topQuotes.length > 0;
    const displayQuotes: FiredQuoteRecord[] = sum.topQuotes.slice(0, 2);
    const codexH = hasCodex ? (displayQuotes.length >= 2 ? 124 : 78) * scale : 60 * scale;
    const baseH = (sum.canRevive ? 334 : 284) * scale;
    const cardW = Math.min(stage.w - 22 * scale, 348 * scale);
    const cardH = Math.min(stage.h - 18 * scale, Math.round(baseH + codexH));
    const cx = stage.x + (stage.w - cardW) * 0.5;
    const cy = stage.y + (stage.h - cardH) * 0.5;

    this.roundRectPath(ctx, cx, cy, cardW, cardH, 18 * scale);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 3;
    ctx.stroke();

    const headH = 50 * scale;
    this.roundRectPath(ctx, cx + 2, cy + 2, cardW - 4, headH, 15 * scale);
    ctx.fillStyle = sum.victory ? '#0F766E' : '#DC2626';
    ctx.fill();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(18, scale, 15)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      sum.victory ? 'confetti' : 'dizzy',
      sum.victory ? '断章成功！准时下班' : '忍耐度归零！被话术压垮',
      cx + cardW * 0.45,
      cy + headH * 0.5 + 2,
      8.5 * scale,
      6 * scale,
      '#FFFFFF',
      sum.victory ? '#FDE047' : '#FCA5A5',
      COLORS.inkDark
    );

    // Damage Grade Stamp Badge (SSS / S / A / B) on top-right of modal!
    const gradeColor =
      sum.damageGrade === 'SSS'
        ? '#DC2626'
        : sum.damageGrade === 'S'
        ? '#EA580C'
        : sum.damageGrade === 'A'
        ? '#0284C7'
        : '#475569';
    ctx.save();
    ctx.translate(cx + cardW - 34 * scale, cy + headH * 0.5 + 3 * scale);
    ctx.rotate(-0.14);
    const stampW = 46 * scale;
    const stampH = 28 * scale;
    this.roundRectPath(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 6 * scale);
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.strokeStyle = gradeColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = gradeColor;
    ctx.textAlign = 'center';
    ctx.font = `900 ${this.fs(15, scale, 12)}px ${MONO_STACK}`;
    ctx.fillText(sum.damageGrade, 0, -2 * scale);
    ctx.font = `800 ${this.fs(7, scale, 6)}px ${FONT_STACK}`;
    ctx.fillText('伤害评级', 0, 9 * scale);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#B45309';
    ctx.font = `900 ${this.fs(15.5, scale, 13)}px ${FONT_STACK}`;
    ctx.fillText(`称号：${sum.rankTitle}`, cx + cardW * 0.5, cy + headH + 22 * scale);

    ctx.fillStyle = '#475569';
    ctx.font = `600 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    const vLines = this.wrapText(ctx, sum.verdict, cardW - 32 * scale, 2);
    vLines.forEach((ln, idx) => {
      ctx.fillText(ln, cx + cardW * 0.5, cy + headH + 42 * scale + idx * 14 * scale);
    });

    // 3 Stat Tiles: 击破护盾 / 累计反击 / 最高连击
    const statY = cy + headH + 74 * scale;
    const statGap = 8 * scale;
    const statW = (cardW - 32 * scale - statGap * 2) / 3;
    const statH = 52 * scale;
    const stats = [
      { label: '击破护盾', value: `${sum.shieldsBroken}`, color: '#0284C7' },
      { label: '累计反击', value: `${sum.totalCounters}次`, color: '#EA580C' },
      { label: '最高连击', value: `${sum.maxCombo}x`, color: '#D97706' },
    ];
    stats.forEach((st, i) => {
      const sx = cx + 16 * scale + i * (statW + statGap);
      this.roundRectPath(ctx, sx, statY, statW, statH, 10 * scale);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = st.color;
      ctx.font = `900 ${this.fs(19, scale, 15)}px ${MONO_STACK}`;
      ctx.fillText(st.value, sx + statW * 0.5, statY + 19 * scale);

      ctx.fillStyle = COLORS.inkDark;
      ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.fillText(st.label, sx + statW * 0.5, statY + 39 * scale);
    });

    // 战后结算金句对照卡 (原句 vs 反杀句)
    const codexY = statY + statH + 9 * scale;
    const codexX = cx + 16 * scale;
    const codexW = cardW - 32 * scale;
    this.roundRectPath(ctx, codexX, codexY, codexW, codexH, 10 * scale);
    ctx.fillStyle = '#FFFBEB';
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '战后金句对照 · 老板原话 vs 我的反杀',
      codexX + codexW * 0.5,
      codexY + 13 * scale,
      4.8 * scale,
      4 * scale,
      '#92400E',
      '#FDE047',
      COLORS.inkDark
    );

    if (displayQuotes.length === 0) {
      ctx.fillStyle = '#78716C';
      ctx.font = `700 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('本局暂未甩出反击金句，下局多摘字凑招反杀！', codexX + codexW * 0.5, codexY + 38 * scale);
    } else {
      displayQuotes.forEach((q, idx) => {
        const boxX = codexX + 8 * scale;
        const boxW = codexW - 16 * scale;
        const boxH = 44 * scale;
        const boxY = codexY + 24 * scale + idx * (boxH + 6 * scale);

        this.roundRectPath(ctx, boxX, boxY, boxW, boxH, 7 * scale);
        ctx.fillStyle = idx === 0 ? '#FEF3C7' : '#FFFDF5';
        ctx.fill();
        ctx.strokeStyle = idx === 0 ? '#F59E0B' : '#E2E8F0';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Top line: Boss original sentence
        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748B';
        ctx.font = `700 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
        const origStr = `原话：${q.sourceSentence || '（老板派活长句）'}`;
        const origLine = this.wrapText(ctx, origStr, boxW - 14 * scale, 1)[0] ?? origStr;
        ctx.fillText(origLine, boxX + 7 * scale, boxY + 13 * scale);

        // Bottom line: Player counter-quote + combo & damage tag (clip left text against right tag width)
        const tagStr = `${q.comboTitle}${q.hitWeakness ? '·弱点' : ''} ${q.damage}伤[${q.grade}]`;
        ctx.font = `900 ${this.fs(9.2, scale, 7.8)}px ${MONO_STACK}`;
        const rightW = ctx.measureText(tagStr).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = q.hitWeakness ? '#DC2626' : '#B45309';
        ctx.fillText(tagStr, boxX + boxW - 7 * scale, boxY + 31 * scale);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#991B1B';
        ctx.font = `900 ${this.fs(11.2, scale, 9.2)}px ${FONT_STACK}`;
        const counterStr = `反杀：“${q.text}”`;
        const maxLeftW = Math.max(60 * scale, boxW - rightW - 22 * scale);
        const counterLine = this.wrapText(ctx, counterStr, maxLeftW, 1)[0] ?? counterStr;
        ctx.fillText(counterLine, boxX + 7 * scale, boxY + 31 * scale);
      });
    }

    const scoreY = codexY + codexH + 14 * scale;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `700 ${this.fs(10.5, scale, 9.5)}px ${MONO_STACK}`;
    ctx.fillText(
      `本局得分 ${sum.score}${sum.isNewBest ? ' (新纪录!)' : ''} · 最高 ${sum.bestScore}`,
      cx + cardW * 0.5,
      scoreY
    );

    const btnW = cardW - 36 * scale;
    const btnH = 42 * scale;
    let btnY = scoreY + 16 * scale;

    if (sum.canRevive) {
      const reviveRect: Rect = { x: cx + 18 * scale, y: btnY, w: btnW, h: btnH };
      this.drawModalButton(
        ctx,
        core,
        reviveRect,
        'settle_revive',
        '免费加班续命（回血至 55%）',
        '#16A34A',
        '#FFFFFF',
        () => core.reviveOvertime(),
        'coffee'
      );
      btnY += btnH + 9 * scale;
    }

    const halfGap = 8 * scale;
    const halfBtnW = (btnW - halfGap) * 0.5;
    const homeRect: Rect = { x: cx + 18 * scale, y: btnY, w: halfBtnW, h: btnH };
    const replayRect: Rect = { x: cx + 18 * scale + halfBtnW + halfGap, y: btnY, w: halfBtnW, h: btnH };
    this.drawModalButton(
      ctx,
      core,
      homeRect,
      'settle_lobby',
      '回主页',
      '#0F172A',
      '#00F5D4',
      () => core.returnToLobby()
    );
    this.drawModalButton(
      ctx,
      core,
      replayRect,
      'settle_replay',
      '一键重玩',
      '#E63D24',
      '#FFFFFF',
      () => core.startNewMatch(),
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
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 11 * scale);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = `900 ${this.fs(15, scale, 13)}px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    if (icon) {
      this.drawIconTextRow(
        ctx,
        icon,
        label,
        rect.x + rect.w * 0.5,
        rect.y + rect.h * 0.5 + 1,
        7.5 * scale,
        6 * scale,
        textColor,
        '#FDE047',
        COLORS.inkDark
      );
    } else {
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 1);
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

    // 1. Cyber Workstation Space Backdrop
    const bgGrad = ctx.createLinearGradient(0, stage.y, 0, stage.y + stage.h);
    bgGrad.addColorStop(0, '#070B16');
    bgGrad.addColorStop(0.52, '#0F182C');
    bgGrad.addColorStop(1, '#090E1C');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    // Subtle ambient dual-neon radial glows (cyan top-left, magenta bottom-right)
    const cyanGlow = ctx.createRadialGradient(
      stage.x + stage.w * 0.18,
      stage.y + stage.h * 0.18,
      10,
      stage.x + stage.w * 0.18,
      stage.y + stage.h * 0.18,
      stage.w * 0.65
    );
    cyanGlow.addColorStop(0, 'rgba(0, 245, 212, 0.11)');
    cyanGlow.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const magGlow = ctx.createRadialGradient(
      stage.x + stage.w * 0.84,
      stage.y + stage.h * 0.82,
      10,
      stage.x + stage.w * 0.84,
      stage.y + stage.h * 0.82,
      stage.w * 0.65
    );
    magGlow.addColorStop(0, 'rgba(255, 42, 133, 0.11)');
    magGlow.addColorStop(1, 'rgba(255, 42, 133, 0)');
    ctx.fillStyle = magGlow;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    // Perspective Cyber Desk Grid across bottom 36% of stage
    const horizonY = stage.y + stage.h * 0.64;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    const vLines = 10;
    for (let i = -vLines; i <= vLines; i++) {
      const topX = cx + i * 24 * scale;
      const botX = cx + i * 74 * scale;
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(botX, stage.y + stage.h);
      ctx.stroke();
    }
    const hRows = 7;
    for (let r = 0; r < hRows; r++) {
      const p = r / hRows;
      const y = horizonY + Math.pow(p, 1.55) * (stage.y + stage.h - horizonY);
      ctx.beginPath();
      ctx.moveTo(stage.x, y);
      ctx.lineTo(stage.x + stage.w, y);
      ctx.stroke();
    }
    // Glowing desk horizon line
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(stage.x, horizonY);
    ctx.lineTo(stage.x + stage.w, horizonY);
    ctx.stroke();
    ctx.restore();

    // Moving cyber scanline sweep
    const scanY = stage.y + ((t * 48 * scale) % Math.max(1, stage.h));
    const scanGrad = ctx.createLinearGradient(0, scanY - 14 * scale, 0, scanY + 14 * scale);
    scanGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
    scanGrad.addColorStop(0.5, 'rgba(0, 245, 212, 0.06)');
    scanGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(stage.x, scanY - 14 * scale, stage.w, 28 * scale);

    // 2. Top Workstation Status Strip (Terminal Tag + Best Score + Mute Button)
    const padX = Math.round(14 * scale);
    const contentW = Math.min(stage.w - padX * 2, 362 * scale);
    const contentX = cx - contentW * 0.5;
    const topBarY = stage.y + Math.max(8 * scale, safeTop * 0.5);
    const topBarH = 26 * scale;

    const statusW = Math.min(contentW - 38 * scale, 188 * scale);
    this.roundRectPath(ctx, contentX, topBarY, statusW, topBarH, topBarH * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const dotPulse = 0.55 + 0.45 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(0, 245, 212, ${dotPulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(contentX + 12 * scale, topBarY + topBarH * 0.5, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E2E8F0';
    ctx.font = `800 ${this.fs(9.5, scale, 8.5)}px ${MONO_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DESK_OS // 最高 ${core.meta.bestScore}`, contentX + 21 * scale, topBarY + topBarH * 0.5 + 0.5);

    const muteSize = Math.round(topBarH);
    const muteRect: Rect = {
      x: contentX + contentW - muteSize,
      y: topBarY,
      w: muteSize,
      h: muteSize,
    };
    this.drawMiniCircleButton(ctx, core, muteRect, 'lobby_mute', core.meta.muted ? 'muted' : 'sound', () =>
      core.toggleMute()
    );

    const availTop = topBarY + topBarH + 8 * scale;
    const availBot = stage.y + stage.h - 14 * scale;
    const availH = availBot - availTop;
    const compact = availH < 530 * scale;

    // 3. Hero Title Lockup
    const titleY = availTop + (compact ? 24 : 30) * scale;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(compact ? 31 : 35, scale, 24)}px ${FONT_STACK}`;

    ctx.fillStyle = 'rgba(255, 42, 133, 0.72)';
    ctx.fillText('《字面意思》', cx + 2.5 * scale, titleY + 1.5 * scale);
    ctx.fillStyle = 'rgba(0, 245, 212, 0.72)';
    ctx.fillText('《字面意思》', cx - 2.5 * scale, titleY - 1 * scale);

    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.strokeText('《字面意思》', cx, titleY);

    const tGrad = ctx.createLinearGradient(0, titleY - 16 * scale, 0, titleY + 16 * scale);
    tGrad.addColorStop(0, '#FEF9C3');
    tGrad.addColorStop(0.55, '#FDE047');
    tGrad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = tGrad;
    ctx.fillText('《字面意思》', cx, titleY);

    const subPillW = Math.min(contentW, 232 * scale);
    const subPillH = 20 * scale;
    const subPillY = titleY + (compact ? 22 : 26) * scale;
    this.roundRectPath(ctx, cx - subPillW * 0.5, subPillY, subPillW, subPillH, subPillH * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'scissors',
      '职场断章取义 · 赛博工位反杀终端',
      cx,
      subPillY + subPillH * 0.5 + 0.5,
      5.5 * scale,
      4.5 * scale,
      '#BAE6FD',
      '#00F5D4',
      COLORS.inkDark
    );
    ctx.restore();

    // 4. Centerpiece: Cyber Workstation Boss Monitor Frame
    const monY = subPillY + subPillH + (compact ? 10 : 14) * scale;
    const monH = Math.round(Math.min(144 * scale, availH * 0.255));
    const monRect: Rect = { x: contentX, y: monY, w: contentW, h: monH };
    const bezelTopH = Math.round(20 * scale);
    const deskTopY = monRect.y + monRect.h - Math.round(18 * scale);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 245, 212, 0.22)';
    ctx.shadowBlur = 18;
    this.roundRectPath(ctx, monRect.x, monRect.y, monRect.w, monRect.h, 14 * scale);
    ctx.fillStyle = '#0B1324';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    this.roundRectPath(ctx, monRect.x + 2, monRect.y + 2, monRect.w - 4, monRect.h - 4, 12 * scale);
    ctx.clip();

    ctx.fillStyle = '#141D33';
    ctx.fillRect(monRect.x, monRect.y, monRect.w, bezelTopH);
    const dotColors = ['#FF2A85', '#FACC15', '#00F5D4'];
    dotColors.forEach((dc, idx) => {
      ctx.fillStyle = dc;
      ctx.beginPath();
      ctx.arc(monRect.x + (13 + idx * 11) * scale, monRect.y + bezelTopH * 0.5, 3 * scale, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#94A3B8';
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE // BOSS_CAM_01', monRect.x + monRect.w - 10 * scale, monRect.y + bezelTopH * 0.5 + 0.5);

    const screenY = monRect.y + bezelTopH;
    const screenGrad = ctx.createLinearGradient(0, screenY, 0, deskTopY);
    screenGrad.addColorStop(0, '#1E293B');
    screenGrad.addColorStop(1, '#334155');
    ctx.fillStyle = screenGrad;
    ctx.fillRect(monRect.x, screenY, monRect.w, deskTopY - screenY);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(monRect.x + 12 * scale, screenY + 8 * scale, monRect.w * 0.24, deskTopY - screenY - 16 * scale);
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.22)';
    ctx.lineWidth = 1;
    for (let b = 1; b <= 3; b++) {
      const ly = screenY + 8 * scale + ((deskTopY - screenY - 16 * scale) * b) / 4;
      ctx.beginPath();
      ctx.moveTo(monRect.x + 12 * scale, ly);
      ctx.lineTo(monRect.x + 12 * scale + monRect.w * 0.24, ly);
      ctx.stroke();
    }

    const previewBossRect: Rect = {
      x: monRect.x + 14 * scale,
      y: screenY + 6 * scale,
      w: monRect.w * 0.4,
      h: deskTopY - screenY - 4 * scale,
    };
    this.drawComicBoss(ctx, core, previewBossRect, deskTopY);

    const mDeskH = monRect.y + monRect.h - deskTopY;
    const mDeskGrad = ctx.createLinearGradient(0, deskTopY, 0, deskTopY + mDeskH);
    mDeskGrad.addColorStop(0, '#E2B07A');
    mDeskGrad.addColorStop(1, '#A46D3A');
    ctx.fillStyle = mDeskGrad;
    ctx.fillRect(monRect.x, deskTopY, monRect.w, mDeskH);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(monRect.x, deskTopY);
    ctx.lineTo(monRect.x + monRect.w, deskTopY);
    ctx.stroke();

    this.drawBossDeskHands(ctx, core, previewBossRect, deskTopY);

    // Boss Live Dispatch Bubble
    const bubX = monRect.x + monRect.w * 0.46;
    const bubY = screenY + 12 * scale;
    const bubW = monRect.w * 0.5;
    const bubH = Math.max(52 * scale, deskTopY - screenY - 24 * scale);
    const br = 10 * scale;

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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#FF2A85';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#FF2A85';
    ctx.font = `900 ${this.fs(9, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('崔主管 · 派活预告', bubX + 10 * scale, bubY + 13 * scale);

    ctx.fillStyle = '#FEF9C3';
    ctx.font = `800 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
    const previewQuotes = [
      '“这个很简单，今晚顺便搞定！”',
      '“先跑一版，明天再对齐！”',
      '“五分钟能出吧？等着用呢！”',
      '“能者多劳嘛，周末支持下！”',
    ];
    const activeQ = previewQuotes[core.currentTopicIndex % previewQuotes.length];
    const qLines = this.wrapText(ctx, activeQ, bubW - 18 * scale, 2);
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, bubX + 10 * scale, bubY + 32 * scale + idx * 14 * scale);
    });

    ctx.fillStyle = 'rgba(0, 245, 212, 0.03)';
    for (let sy = screenY; sy < monRect.y + monRect.h; sy += 4 * scale) {
      ctx.fillRect(monRect.x, sy, monRect.w, 1);
    }
    ctx.restore();

    // Neon L-brackets on 4 corners of monitor
    const brk = 12 * scale;
    ctx.save();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 2.2;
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

    // 5. Workplace Topic Selector Card
    const topic = core.workplaceTopics[core.currentTopicIndex] ?? core.workplaceTopics[0];
    const topicY = monRect.y + monRect.h + (compact ? 10 : 14) * scale;
    const topicH = Math.round(compact ? 74 * scale : 82 * scale);
    const topicRect: Rect = { x: contentX, y: topicY, w: contentW, h: topicH };

    this.roundRectPath(ctx, topicRect.x, topicRect.y, topicRect.w, topicRect.h, 12 * scale);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    this.roundRectPath(ctx, topicRect.x + 2, topicRect.y + 8 * scale, 4 * scale, topicRect.h - 16 * scale, 2);
    ctx.fillStyle = '#00F5D4';
    ctx.fill();

    const topicIcons: ('flame' | 'bolt' | 'burst' | 'clock')[] = ['flame', 'bolt', 'burst', 'clock'];
    const tIcon = topicIcons[core.currentTopicIndex % topicIcons.length];
    this.drawVectorIcon(ctx, tIcon, topicRect.x + 20 * scale, topicRect.y + 20 * scale, 7 * scale, '#00F5D4', '#FDE047');

    ctx.fillStyle = core.topicMode === 'daily' ? '#34D399' : '#00F5D4';
    ctx.font = `900 ${this.fs(12.2, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const topicTitlePrefix = core.topicMode === 'daily' ? '今日话题' : '本局话题';
    ctx.fillText(`${topicTitlePrefix} · ${topic.title}`, topicRect.x + 31 * scale, topicRect.y + 20 * scale);

    const shuffleW = 58 * scale;
    const dailyW = 62 * scale;
    const btnGap = 6 * scale;
    const ctrlH = 24 * scale;
    const shuffleRect: Rect = {
      x: topicRect.x + topicRect.w - shuffleW - 10 * scale,
      y: topicRect.y + 8 * scale,
      w: shuffleW,
      h: ctrlH,
    };
    const dailyRect: Rect = {
      x: shuffleRect.x - dailyW - btnGap,
      y: topicRect.y + 8 * scale,
      w: dailyW,
      h: ctrlH,
    };

    core.uiButtons.push({
      id: 'lobby_daily_topic',
      rect: dailyRect,
      action: () => core.toggleDailyTopic(),
    });
    const dailyActive = core.topicMode === 'daily';
    const dailyPressed = core.pressedButtonId === 'lobby_daily_topic';
    ctx.save();
    if (dailyPressed) ctx.translate(0, 1.5);
    this.roundRectPath(ctx, dailyRect.x, dailyRect.y, dailyRect.w, dailyRect.h, 7 * scale);
    ctx.fillStyle = dailyActive ? '#059669' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = dailyActive ? '#34D399' : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = dailyActive ? '#FFFFFF' : '#94A3B8';
    ctx.font = `800 ${this.fs(8.8, scale, 7.6)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dailyActive ? '今日固定' : '每日话题', dailyRect.x + dailyRect.w * 0.5, dailyRect.y + dailyRect.h * 0.5 + 0.5);
    ctx.restore();

    core.uiButtons.push({
      id: 'lobby_shuffle',
      rect: shuffleRect,
      action: () => core.shuffleTopic(),
    });
    const shPressed = core.pressedButtonId === 'lobby_shuffle';
    ctx.save();
    if (shPressed) ctx.translate(0, 1.5);
    this.roundRectPath(ctx, shuffleRect.x, shuffleRect.y, shuffleRect.w, shuffleRect.h, 7 * scale);
    ctx.fillStyle = '#0369A1';
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `800 ${this.fs(9.2, scale, 8.2)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'replay',
      '换题',
      shuffleRect.x + shuffleRect.w * 0.5,
      shuffleRect.y + shuffleRect.h * 0.5 + 0.5,
      4.2 * scale,
      3.5 * scale,
      '#FFFFFF',
      '#00F5D4'
    );
    ctx.restore();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `700 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const topicLines = this.wrapText(ctx, topic.subtitle, topicRect.w - 30 * scale, 2);
    topicLines.forEach((ln, idx) => {
      ctx.fillText(ln, topicRect.x + 16 * scale, topicRect.y + (topicLines.length === 1 ? 50 : 44 + idx * 15) * scale);
    });

    // 6. Difficulty Mechanical Keycap Selector (轻松 / 标准 / 地狱)
    const diffLabelY = topicRect.y + topicRect.h + (compact ? 14 : 18) * scale;
    this.drawVectorIcon(ctx, 'bolt', contentX + 7 * scale, diffLabelY, 6 * scale, '#FACC15', '#FFFFFF');
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `900 ${this.fs(12, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('选择战局难度档位', contentX + 18 * scale, diffLabelY + 0.5);

    if (core.difficulty === 'easy' && core.meta.easyTutorialDone) {
      const tutW = 68 * scale;
      const tutH = 19 * scale;
      const tutRect: Rect = {
        x: contentX + contentW - tutW,
        y: diffLabelY - tutH * 0.5,
        w: tutW,
        h: tutH,
      };
      core.uiButtons.push({
        id: 'lobby_replay_tut',
        rect: tutRect,
        action: () => core.replayEasyTutorial(),
      });
      this.roundRectPath(ctx, tutRect.x, tutRect.y, tutRect.w, tutRect.h, tutH * 0.5);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#6EE7B7';
      ctx.font = `800 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('重温教学', tutRect.x + tutRect.w * 0.5, diffLabelY + 0.5);
    }

    const diffs: { id: 'easy' | 'normal' | 'hell'; label: string; desc: string; accent: string }[] = [
      { id: 'easy', label: '轻松', desc: '0.75x · 含引导', accent: '#10B981' },
      { id: 'normal', label: '标准', desc: '基准原汁原味', accent: '#F59E0B' },
      { id: 'hell', label: '地狱', desc: '1.3x 极速高压', accent: '#FF2A85' },
    ];
    const diffGap = 8 * scale;
    const diffBtnW = (contentW - diffGap * 2) / 3;
    const diffBtnH = compact ? 52 * scale : 58 * scale;
    const diffBtnY = diffLabelY + 13 * scale;

    diffs.forEach((d, idx) => {
      const bx = contentX + idx * (diffBtnW + diffGap);
      const by = diffBtnY;
      const isSelected = core.difficulty === d.id;
      const btnRect: Rect = { x: bx, y: by, w: diffBtnW, h: diffBtnH };

      core.uiButtons.push({
        id: `lobby_diff_${d.id}`,
        rect: btnRect,
        action: () => {
          core.difficulty = d.id;
          core.bridge.playSound('tap');
        },
      });

      const pressed = core.pressedButtonId === `lobby_diff_${d.id}`;
      const pressOff = pressed ? 2 * scale : 0;
      const lipH = 4 * scale;

      ctx.save();
      this.roundRectPath(ctx, bx, by + lipH + pressOff, diffBtnW, diffBtnH - lipH, 10 * scale);
      ctx.fillStyle = isSelected ? d.accent : '#090D16';
      ctx.fill();

      this.roundRectPath(ctx, bx, by + pressOff, diffBtnW, diffBtnH - lipH, 10 * scale);
      ctx.fillStyle = isSelected ? '#1E293B' : '#111827';
      ctx.fill();
      ctx.strokeStyle = isSelected ? d.accent : '#334155';
      ctx.lineWidth = isSelected ? 2.2 : 1.3;
      ctx.stroke();

      ctx.fillStyle = isSelected ? d.accent : '#334155';
      ctx.beginPath();
      ctx.arc(bx + diffBtnW - 9 * scale, by + pressOff + 9 * scale, 2.8 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#FFFFFF' : '#CBD5E1';
      ctx.font = `900 ${this.fs(13, scale, 11)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, bx + diffBtnW * 0.5, by + pressOff + 19 * scale);

      ctx.fillStyle = isSelected ? d.accent : '#64748B';
      ctx.font = `700 ${this.fs(8.8, scale, 7.5)}px ${FONT_STACK}`;
      ctx.fillText(d.desc, bx + diffBtnW * 0.5, by + pressOff + 37 * scale);
      ctx.restore();
    });

    // 7. Hero 3D Cyber Mechanical Launch Button「开怼！！」
    const fireBtnH = compact ? 52 * scale : 58 * scale;
    const footerHintH = 18 * scale;
    const minFireY = diffBtnY + diffBtnH + 12 * scale;
    const maxFireY = availBot - fireBtnH - footerHintH - 4 * scale;
    const fireBtnY = Math.max(minFireY, Math.round((minFireY + maxFireY) * 0.5));
    const fireRect: Rect = { x: contentX, y: fireBtnY, w: contentW, h: fireBtnH };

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
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);

    ctx.save();
    ctx.shadowColor = '#FF2A85';
    ctx.shadowBlur = 14 + pulse * 12;
    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireLip + fireOffset, fireRect.w, fireRect.h - fireLip, 14 * scale);
    ctx.fillStyle = '#881337';
    ctx.fill();
    ctx.shadowBlur = 0;

    const faceH = fireRect.h - fireLip;
    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 14 * scale);
    const fGrad = ctx.createLinearGradient(fireRect.x, fireRect.y + fireOffset, fireRect.x + fireRect.w, fireRect.y + fireOffset + faceH);
    fGrad.addColorStop(0, '#FF2A85');
    fGrad.addColorStop(0.5, '#E63D24');
    fGrad.addColorStop(1, '#F97316');
    ctx.fillStyle = fGrad;
    ctx.fill();

    this.roundRectPath(ctx, fireRect.x + 8 * scale, fireRect.y + fireOffset + 3 * scale, fireRect.w - 16 * scale, faceH * 0.34, 8 * scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();

    this.roundRectPath(ctx, fireRect.x, fireRect.y + fireOffset, fireRect.w, faceH, 14 * scale);
    ctx.strokeStyle = pulse > 0.5 ? '#00F5D4' : '#FDE047';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.font = `900 ${this.fs(21, scale, 17)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'burst',
      '开怼！！',
      fireRect.x + fireRect.w * 0.5,
      fireRect.y + fireOffset + faceH * 0.5 + 0.5,
      9 * scale,
      8 * scale,
      '#FFFFFF',
      '#FEF08A',
      '#7F1D1D',
      3.5
    );
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#94A3B8';
    ctx.font = `700 ${this.fs(10, scale, 8.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('划切废字 · 点选好词 · 拼句甩回老板', cx, fireRect.y + fireRect.h + 13 * scale);
    ctx.restore();
  }
}

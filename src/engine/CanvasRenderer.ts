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
      this.drawToast(ctx, core);
      if (core.showQuoteWallModal) {
        this.drawQuoteWallModal(ctx, core);
      }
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

    const secStr = `${Math.ceil(core.timeLeft)}s`;
    const stripText = inTut
      ? '新手教学关 · 破盾解锁话题'
      : `${secStr} · 破盾 ${core.shieldsBroken} · 反击 ${core.totalCounters}`;
    const stripColor = inTut
      ? '#6EE7B7'
      : isUrgent && Math.floor(core.totalTime * 4) % 2 === 0
      ? '#FCA5A5'
      : '#F8FAFC';
    ctx.font = `800 ${this.fs(inTut ? 10.2 : 11, scale, 9)}px ${MONO_STACK}`;
    this.drawIconTextRow(
      ctx,
      inTut ? 'sparkle' : 'clock',
      stripText,
      rect.x + rect.w * 0.5,
      rect.y + rect.h * 0.5 + 0.5,
      5.2 * scale,
      4.5 * scale,
      stripColor,
      inTut ? COLORS.neonCyan : '#38BDF8',
      COLORS.inkDark
    );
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

    const shieldLabel = isShieldBreak
      ? `${core.bossName}护盾 · 已击破！`
      : `${core.bossName}护盾 · Lv.${core.bossWaveIndex + 1} (${Math.ceil(core.bossShield)}/${core.bossMaxShield})`;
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
    const outerInk = OUTER_STROKE_W;
    const innerInk = Math.max(1.2, 1.5 * scale);

    ctx.save();
    if (kb > 0.02) {
      ctx.translate(cx, bodyBotY);
      ctx.rotate(-kb * 0.2);
      ctx.translate(-cx, -bodyBotY);
    }

    // Executive chair back behind Boss (matte brown + single left/bottom shadow block + 3px #141923)
    const chairW = headR * 2.45;
    const chairTopY = headY - headR * 0.62;
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.fillStyle = '#6B442E';
    ctx.fill();
    ctx.save();
    this.roundRectPath(ctx, cx - chairW * 0.5, chairTopY, chairW, bodyBotY - chairTopY, 12 * scale);
    ctx.clip();
    ctx.fillStyle = '#4A2D1D';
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
    ctx.fillStyle = '#4B5565';
    ctx.fill();

    // Single flat shadow block on right sleeve & lower torso
    ctx.save();
    traceSuit();
    ctx.clip();
    ctx.fillStyle = '#313947';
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

    // White shirt V-front, collar & maroon tie
    ctx.fillStyle = '#F1F5F9';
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

    // Shirt collar flaps + flat maroon tie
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

    ctx.fillStyle = '#88292F';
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

    // Suit jacket lapels (inner detail line)
    ctx.fillStyle = '#3B4454';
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

    // Messy brown-black Boss hair (flat + single darker top-right tuft + 3px #141923)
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
    ctx.fillStyle = '#3E2B23';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = outerInk;
    ctx.stroke();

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
    }

    // Thick furrowed brows (inner line)
    ctx.fillStyle = '#241813';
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

    // Roaring / Shocked / Dizzy Mouth
    const mouthY = headY + headR * 0.5;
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
      ctx.restore();

      traceMouth();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      ctx.stroke();
    }

    // Sweat drops
    const sweatCount = kb > 0.15 || isShocked ? 3 : 1;
    for (let s = 0; s < sweatCount; s++) {
      const dir = s % 2 === 0 ? -1 : 1;
      const swX = cx + dir * headR * (1.04 + s * 0.14);
      const swY = headY - headR * (0.25 - s * 0.12) + ((t * (16 + s * 8)) % 7) * scale * 0.4;
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = innerInk;
      ctx.beginPath();
      ctx.moveTo(swX, swY - 5 * scale);
      ctx.quadraticCurveTo(swX + 4.5 * scale, swY + 2 * scale, swX, swY + 5 * scale);
      ctx.quadraticCurveTo(swX - 4.5 * scale, swY + 2 * scale, swX, swY - 5 * scale);
      ctx.fill();
      ctx.stroke();
    }

    // Thin neon target reticle ONLY (never obscures Boss face with solid bars)
    if (core.bossHitTimer > 0 || core.cyberGlitchTimer > 0.05 || core.state === 'SHIELD_BREAK') {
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

    if (core.state === 'BOSS_BLOWOUT' && core.blowoutTimer >= 2.85) {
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
    const willHitWeakness =
      !isShieldBreak &&
      previewFilled.length > 0 &&
      checkShieldWeakness(core.bossWeaknessKind, core.activeComboMatch, previewFilled);

    traceBubble();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();

    // Thin neon emphasis line ONLY on border when weakness locked / hit / break
    if (isShieldBreak || willHitWeakness || core.bossHitTimer > 0.15 || core.cyberGlitchTimer > 0.05) {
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
        : core.bossHitTimer > 0.15
        ? COLORS.neonCyan
        : COLORS.neonMagenta;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Row 1: Left Boss Name + Right Shield Weakness Tag
    ctx.fillStyle = isShieldBreak ? COLORS.neonCyan : '#881337';
    ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const row1Y = y + 12.5 * scale;
    ctx.fillText(core.bossName, x + 10 * scale, row1Y);

    const weakTag = `[${core.bossWeaknessTag}]`;
    const weakBg =
      core.bossWeaknessKind === 'retort'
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

    // Row 2: Boss quote (spacious & balanced since shield bar lives in Top HUD)
    const condStripH = 16 * scale;
    const quoteTopY = y + 23 * scale;
    const quoteAvailH = Math.max(20 * scale, h - 23 * scale - condStripH - 8 * scale);
    ctx.fillStyle = isShieldBreak ? '#F8FAFC' : COLORS.inkDark;
    ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxQuoteLines = quoteAvailH >= 24 * scale ? 2 : 1;
    const qLines = this.wrapText(ctx, core.bossQuote, w - 20 * scale, maxQuoteLines);
    const lineStep = 12.5 * scale;
    const startQuoteY = quoteTopY + quoteAvailH * 0.5 - ((qLines.length - 1) * lineStep) * 0.5;
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, x + w * 0.5, startQuoteY + idx * lineStep);
    });

    // Row 3 (bottom of bubble): Actionable weakness condition strip (strictly clamped inside bubble width)
    const condY = y + h - 13 * scale;
    const condText = isShieldBreak
      ? '✓ 护盾已击破！准备迎接下一波话术'
      : willHitWeakness
      ? `✓ 已锁定[${core.bossWeaknessTag}] ×1.65`
      : `破盾条件：${getShieldWeaknessCondition(core.bossWeaknessKind)}`;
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

    // Flat matte deep slate arena backdrop (zero gradient lighting)
    ctx.fillStyle = inOverdrive ? '#0D1322' : COLORS.arenaTop;
    ctx.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);
    ctx.clip();

    // Subtle flat blueprint grid stripes (minimal contrast, non-distracting)
    ctx.strokeStyle = inOverdrive ? 'rgba(0, 245, 212, 0.06)' : 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = -2; i < 8; i++) {
      const y = arenaRect.y + i * 56 * scale;
      ctx.beginPath();
      ctx.moveTo(arenaRect.x, y);
      ctx.lineTo(arenaRect.x + arenaRect.w, y - 36 * scale);
      ctx.stroke();
    }

    if (inOverdrive) {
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
    }

    // Crisp dashed bottom warning line (no soft gradient fade)
    const dangerY = arenaRect.y + arenaRect.h - 3 * scale;
    ctx.save();
    ctx.strokeStyle = inOverdrive ? COLORS.neonCyan : COLORS.neonMagenta;
    ctx.lineWidth = 2;
    ctx.setLineDash([8 * scale, 6 * scale]);
    ctx.beginPath();
    ctx.moveTo(arenaRect.x + 6 * scale, dangerY);
    ctx.lineTo(arenaRect.x + arenaRect.w - 6 * scale, dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Draw falling long sentence banners
    for (const banner of core.banners) {
      this.drawSentenceBanner(ctx, core, banner);
    }

    // Sliced debris scraps & crisp blade cut flashes
    this.drawSplitScraps(ctx, core);
    this.drawSlashFlashes(ctx, core);

    // Crisp tapered razor slash ribbon
    this.drawSlashTrail(ctx, core);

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
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Step badge
    const badgeW = 54 * scale;
    const badgeH = 20 * scale;
    this.roundRectPath(ctx, barX + 8 * scale, barY + (barH - badgeH) * 0.5, badgeW, badgeH, 5 * scale);
    ctx.fillStyle = step === 3 ? '#0F766E' : '#1D4ED8';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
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

    // Thin neon urgency rim when past halfway or @全体成员 (never covers text)
    if (isPastHalf && !inOverdrive) {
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
    ctx.fillStyle = tok.isKeyword ? '#B45309' : inOverdrive ? '#475569' : isFrozen ? '#0369A1' : COLORS.kraftTileLip;
    ctx.fill();

    // Matte flat kraft tile face + single bottom-right shadow band + kraft fiber grain
    this.roundRectPath(ctx, x, y, w, h - lip, rad);
    const faceBase = tok.isKeyword
      ? '#FDE047'
      : inOverdrive
      ? '#E2E8F0'
      : isFrozen
      ? '#E0F2FE'
      : COLORS.kraftTileTop;
    const faceShadow = tok.isKeyword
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
    if (!inOverdrive && !isFrozen) {
      this.drawKraftGrain(ctx, x, y, w, h - lip, Math.round(tok.id * 11 + 3), scale);
    }
    ctx.restore();

    // Unified 3px dark outline (#141923) + thin neon/accent inner highlight on special tokens
    this.roundRectPath(ctx, x, y, w, h - lip, rad);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    if (tok.isKeyword || tok.specialFunc === 'blast' || tok.specialFunc === 'freeze') {
      ctx.strokeStyle = tok.isKeyword ? '#F59E0B' : tok.specialFunc === 'blast' ? COLORS.neonMagenta : COLORS.neonCyan;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Functional token micro-cue on top edge
    if (tok.specialFunc === 'blast') {
      this.drawVectorIcon(ctx, 'burst', x + 5.5 * scale, y + 5.5 * scale, 4 * scale, '#EF4444', '#FDE047');
    } else if (tok.specialFunc === 'freeze') {
      this.drawVectorIcon(ctx, 'sparkle', x + 5.5 * scale, y + 5.5 * scale, 3.8 * scale, '#0284C7', '#E0F2FE');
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
      ctx.font = `900 ${this.fs(10.4, scale, 8.8)}px ${FONT_STACK}`;
      const iconR = 5 * scale;
      const gap = 5 * scale;
      const maxBadgeW = bottomZoneRect.w - 14 * scale;
      const rawTextW = ctx.measureText(badgeStr).width;
      const pillW = Math.min(maxBadgeW, rawTextW + iconR * 2 + gap + 18 * scale);
      const pillH = Math.round(20 * scale);

      this.roundRectPath(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, 6 * scale);
      ctx.fillStyle = weakStatus.hit ? '#0E5A4F' : isFormed ? combo.color : '#141D30';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();
      ctx.strokeStyle = weakStatus.hit ? COLORS.neonCyan : isFormed ? '#FDE047' : '#334155';
      ctx.lineWidth = 1.3;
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
        '#FFFFFF',
        isHighlight ? '#FDE047' : COLORS.neonCyan
      );

      ctx.save();
      ctx.translate(startX + iconR * 2 + gap, 0.5);
      if (fitScale < 1) ctx.scale(fitScale, 1);
      ctx.fillStyle = isHighlight ? '#FFFFFF' : '#E2E8F0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeStr, 0, 0);
      ctx.restore();

      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `900 ${this.fs(10.8, scale, 9)}px ${FONT_STACK}`;
      const promptStr = `【反击句槽】[${core.bossWeaknessTag}]：${getShieldWeaknessCondition(core.bossWeaknessKind)}`;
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
        ctx.fillStyle = showPlus ? COLORS.neonCyan : '#475569';
        ctx.font = `900 ${this.fs(15, scale, 12)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', plusX, plusY);
        ctx.restore();
      }
    }

    // Prominent Matte Crimson "甩回去！" Button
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
      this.roundRectPath(ctx, rect.x + 2 * scale, rect.y + 2 * scale, rect.w - 4 * scale, rect.h - 4 * scale, 7 * scale);
      ctx.fillStyle = '#141D30';
      ctx.fill();
      ctx.strokeStyle = '#2A3958';
      ctx.lineWidth = 1.6;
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
    ctx.fillStyle = tile.isKeyword ? '#FDE047' : COLORS.kraftTileTop;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = tile.isKeyword ? '#EAB308' : COLORS.kraftTileBot;
    ctx.fillRect(rect.x, rect.y + (rect.h - lip) * 0.72, rect.w, (rect.h - lip) * 0.28);
    ctx.fillRect(rect.x + rect.w - 4 * scale, rect.y, 4 * scale, rect.h - lip);
    this.drawKraftGrain(ctx, rect.x, rect.y, rect.w, rect.h - lip, tile.text.charCodeAt(0) || 19, scale);
    ctx.restore();

    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h - lip, rad);
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    if (tile.isKeyword) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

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

    if (core.tutorialStep === 3 || isFull || core.activeComboMatch) {
      const rimPulse = 0.5 + 0.5 * Math.sin(core.totalTime * 8);
      ctx.strokeStyle = core.tutorialStep === 3 ? COLORS.neonCyan : rimPulse > 0.4 ? '#FEF08A' : COLORS.neonCyan;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (core.tutorialStep === 3) {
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

      // Crisp thin hover rim while floating in open arena
      if (t < 0.62) {
        ctx.save();
        ctx.strokeStyle = f.isKeyword ? '#FACC15' : COLORS.neonCyan;
        ctx.lineWidth = 1.6;
        this.roundRectPath(ctx, -w * 0.5 - 3 * scale, -h * 0.5 - 3 * scale, w + 6 * scale, h + 6 * scale, 9 * scale);
        ctx.stroke();
        ctx.restore();
      }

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

    // 4. Center comic jagged starburst callout badge
    const badgeW = Math.min(stage.w - 36 * scale, 264 * scale);
    const badgeH = 54 * scale;
    const by = Math.max(stage.y + 70 * scale, Math.min(stage.y + stage.h - 120 * scale, fy - badgeH * 0.5));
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

    const bannerTitle = isWeak
      ? '弱点命中！破防暴击！'
      : isBig
      ? '巨型海报！暴击糊脸！'
      : '神级断章！连击反杀！';

    const iconKind = isWeak ? 'burst' : isBig ? 'bolt' : 'flame';
    ctx.font = `900 ${this.fs(15.5, scale, 12.5)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      iconKind,
      bannerTitle,
      bx + badgeW * 0.5,
      by + 19 * scale,
      7.5 * scale,
      6 * scale,
      isWeak ? '#A7F3D0' : isBig ? '#FBCFE8' : '#FEF08A',
      isWeak ? COLORS.neonCyan : isBig ? COLORS.neonMagenta : '#FDE047',
      COLORS.inkDark,
      3
    );

    ctx.font = `800 ${this.fs(9.5, scale, 8)}px ${MONO_STACK}`;
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HIT-STOP 0.15s · 打击定格帧', bx + badgeW * 0.5, by + 38 * scale);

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
      core.isTutorialMatch ? '特训通关 · 正在解锁职场话题模式' : '系统破盾 · 下一层话术护盾重载中',
      0,
      15 * scale
    );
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

    const cardW = Math.min(stage.w - 36 * scale, 290 * scale);
    const cardH = 250 * scale;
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
    const resumeRect: Rect = { x: cx + 22 * scale, y: cy + 74 * scale, w: btnW, h: btnH };
    const restartRect: Rect = { x: cx + 22 * scale, y: cy + 126 * scale, w: btnW, h: btnH };
    const lobbyRect: Rect = { x: cx + 22 * scale, y: cy + 178 * scale, w: btnW, h: btnH };

    this.drawModalButton(
      ctx,
      core,
      resumeRect,
      'pause_resume',
      core.isTutorialMatch ? '继续新手教学' : '继续反杀老板',
      COLORS.coralTop,
      '#FEF9C3',
      () => core.togglePause()
    );
    this.drawModalButton(
      ctx,
      core,
      restartRect,
      'pause_restart',
      core.isTutorialMatch ? '重开教学关' : '重开本局',
      '#1E293B',
      '#E2E8F0',
      () => (core.isTutorialMatch ? core.startTutorialMatch() : core.startNewMatch())
    );
    this.drawModalButton(
      ctx,
      core,
      lobbyRect,
      'pause_lobby',
      core.isTutorialMatch ? '跳过教学并解锁话题' : '返回主页',
      '#0B111E',
      COLORS.neonCyan,
      () => (core.isTutorialMatch ? core.skipTutorial() : core.returnToLobby())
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
    const codexH = hasCodex ? (displayQuotes.length >= 2 ? 124 : 78) * scale : 60 * scale;
    const baseH = (sum.canRevive ? 374 : 324) * scale;
    const cardW = Math.min(stage.w - 22 * scale, 348 * scale);
    const cardH = Math.min(stage.h - 18 * scale, Math.round(baseH + codexH));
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
    this.roundRectPath(ctx, cx + 2, cy + 2, cardW - 4, headH, 13 * scale);
    ctx.fillStyle = sum.victory ? '#14695A' : COLORS.coralTop;
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();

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
      COLORS.inkDark,
      3
    );

    // Damage Grade Stamp Badge (SSS / S / A / B) on kraft tag
    const gradeColor =
      sum.damageGrade === 'SSS'
        ? '#C93B2B'
        : sum.damageGrade === 'S'
        ? '#D97706'
        : sum.damageGrade === 'A'
        ? '#0369A1'
        : '#334155';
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
    ctx.fillText('伤害评级', 0, 9 * scale);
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

    // 3 Stat Tiles: 击破护盾 / 累计反击 / 最高连击
    const statY = cy + headH + 74 * scale;
    const statGap = 8 * scale;
    const statW = (cardW - 32 * scale - statGap * 2) / 3;
    const statH = 52 * scale;
    const stats = [
      { label: '击破护盾', value: `${sum.shieldsBroken}`, color: COLORS.neonCyan },
      { label: '累计反击', value: `${sum.totalCounters}次`, color: '#FB923C' },
      { label: '最高连击', value: `${sum.maxCombo}x`, color: '#FDE047' },
    ];
    stats.forEach((st, i) => {
      const sx = cx + 16 * scale + i * (statW + statGap);
      this.roundRectPath(ctx, sx, statY, statW, statH, 9 * scale);
      ctx.fillStyle = '#11192B';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = OUTER_STROKE_W;
      ctx.stroke();

      ctx.fillStyle = st.color;
      ctx.font = `900 ${this.fs(19, scale, 15)}px ${MONO_STACK}`;
      ctx.fillText(st.value, sx + statW * 0.5, statY + 19 * scale);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
      ctx.fillText(st.label, sx + statW * 0.5, statY + 39 * scale);
    });

    // 战后结算金句对照卡 (warm kraft memo card)
    const codexY = statY + statH + 9 * scale;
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

    ctx.font = `900 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '战后金句对照 · 老板原话 vs 我的反杀',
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
        const boxH = 44 * scale;
        const boxY = codexY + 24 * scale + idx * (boxH + 6 * scale);

        this.roundRectPath(ctx, boxX, boxY, boxW, boxH, 7 * scale);
        ctx.fillStyle = idx === 0 ? COLORS.kraftTileTop : '#F6EBD5';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#57534E';
        ctx.font = `700 ${this.fs(9, scale, 7.8)}px ${FONT_STACK}`;
        const origStr = `原话：${q.sourceSentence || '（老板派活长句）'}`;
        const origLine = this.wrapText(ctx, origStr, boxW - 14 * scale, 1)[0] ?? origStr;
        ctx.fillText(origLine, boxX + 7 * scale, boxY + 13 * scale);

        const tagStr = `${q.comboTitle}${q.hitWeakness ? '·弱点' : ''} ${q.damage}伤[${q.grade}]`;
        ctx.font = `900 ${this.fs(9.2, scale, 7.8)}px ${MONO_STACK}`;
        const rightW = ctx.measureText(tagStr).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = q.hitWeakness ? '#C93B2B' : '#92400E';
        ctx.fillText(tagStr, boxX + boxW - 7 * scale, boxY + 31 * scale);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#7F1D1D';
        ctx.font = `900 ${this.fs(11.2, scale, 9.2)}px ${FONT_STACK}`;
        const counterStr = `反杀：“${q.text}”`;
        const maxLeftW = Math.max(60 * scale, boxW - rightW - 22 * scale);
        const counterLine = this.wrapText(ctx, counterStr, maxLeftW, 1)[0] ?? counterStr;
        ctx.fillText(counterLine, boxX + 7 * scale, boxY + 31 * scale);
      });
    }

    const scoreY = codexY + codexH + 14 * scale;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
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
        '#14695A',
        '#FFFFFF',
        () => core.reviveOvertime(),
        'coffee'
      );
      btnY += btnH + 9 * scale;
    }

    const shareRect: Rect = { x: cx + 18 * scale, y: btnY, w: btnW, h: btnH };
    this.drawModalButton(
      ctx,
      core,
      shareRect,
      'settle_share',
      '一键保存反杀卡 · 秀给同事看',
      '#1E293B',
      '#FDE047',
      () => core.exportSnapshotCard({ x: cx, y: cy, w: cardW, h: cardH }, '工位反杀战报卡.png'),
      'sparkle'
    );
    btnY += btnH + 9 * scale;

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
      '#0B111E',
      COLORS.neonCyan,
      () => core.returnToLobby()
    );
    this.drawModalButton(
      ctx,
      core,
      replayRect,
      'settle_replay',
      '一键重玩',
      COLORS.coralTop,
      '#FEF9C3',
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

    // 2. Top Navigation & Status Bar (Balanced, Clean HUD with tactile hit targets)
    const padX = Math.round(14 * scale);
    const contentW = Math.min(stage.w - padX * 2, 360 * scale);
    const contentX = cx - contentW * 0.5;
    const topBarY = stage.y + Math.max(10 * scale, safeTop * 0.7);
    const topBarH = Math.round(30 * scale);
    const btnSize = topBarH;

    // Right-aligned utility 1: Sound toggle button
    const muteRect: Rect = {
      x: contentX + contentW - btnSize,
      y: topBarY,
      w: btnSize,
      h: btnSize,
    };
    this.drawMiniCircleButton(ctx, core, muteRect, 'lobby_mute', core.meta.muted ? 'muted' : 'sound', () =>
      core.toggleMute()
    );

    // Right-aligned utility 2: [工位语录墙] pill button with gold icon and count badge
    const quoteCount = core.meta.quoteWall?.length ?? 0;
    const quoteBtnW = Math.round(84 * scale);
    const quoteRect: Rect = {
      x: muteRect.x - quoteBtnW - 8 * scale,
      y: topBarY,
      w: quoteBtnW,
      h: btnSize,
    };
    core.uiButtons.push({
      id: 'lobby_quotewall',
      rect: quoteRect,
      action: () => core.toggleQuoteWall(),
    });

    const quoteHovered = core.hoveredButtonId === 'lobby_quotewall';
    const quotePressed = core.pressedButtonId === 'lobby_quotewall';
    ctx.save();
    if (quotePressed) ctx.translate(0, 1);
    this.roundRectPath(ctx, quoteRect.x, quoteRect.y, quoteRect.w, quoteRect.h, 7 * scale);
    ctx.fillStyle = quoteHovered ? '#1E2F4C' : '#131E33';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = OUTER_STROKE_W;
    ctx.stroke();
    ctx.strokeStyle = quoteCount > 0 ? '#785E22' : '#273852';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    this.drawVectorIcon(ctx, 'sparkle', quoteRect.x + 13 * scale, quoteRect.y + topBarH * 0.5, 4.8 * scale, '#F59E0B', '#FDE047');
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 ${this.fs(9.8, scale, 8.8)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('工位语录', quoteRect.x + 23 * scale, quoteRect.y + topBarH * 0.5 + 0.5);

    // Optional count dot if player has collected quotes
    if (quoteCount > 0) {
      const dotR = 6 * scale;
      const dotX = quoteRect.x + quoteRect.w - 8 * scale;
      const dotY = quoteRect.y + 7 * scale;
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${this.fs(7.5, scale, 6.5)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.min(99, quoteCount)}`, dotX, dotY + 0.5);
    }
    ctx.restore();

    // Left-aligned career score badge
    const scorePillW = quoteRect.x - contentX - 10 * scale;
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
    ctx.font = `800 ${this.fs(10, scale, 9)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`最高反杀 · ${core.meta.bestScore.toLocaleString()}分`, contentX + 24 * scale, topBarY + topBarH * 0.5 + 0.5);

    // 3. Golden-Ratio Vertical Rhythm & Breathing Room Allocation
    const availTop = topBarY + topBarH;
    const availBot = stage.y + stage.h - Math.max(12 * scale, safeTop * 0.5);
    const availH = availBot - availTop;

    const isUnlocked = Boolean(core.meta.tutorialDone);

    // Proportional component sizes
    const titleBlockH = Math.round(50 * scale);
    const bossH = Math.round(Math.min(156 * scale, Math.max(118 * scale, availH * 0.225)));
    const prepCardH = isUnlocked ? Math.round(138 * scale) : Math.round(156 * scale);
    const launchBlockH = isUnlocked ? Math.round(112 * scale) : Math.round(96 * scale);

    const totalUsedH = titleBlockH + bossH + prepCardH + launchBlockH;
    const totalFreeH = Math.max(16 * scale, availH - totalUsedH);

    // Smoothly distributed proportional gaps across the 4 vertical seams
    const gap1 = Math.round(Math.min(22 * scale, Math.max(8 * scale, totalFreeH * 0.12)));
    const gap2 = Math.round(Math.min(32 * scale, Math.max(10 * scale, totalFreeH * 0.22)));
    const gap3 = Math.round(Math.min(42 * scale, Math.max(12 * scale, totalFreeH * 0.32)));
    const gap4 = Math.round(Math.min(44 * scale, Math.max(14 * scale, totalFreeH * 0.30)));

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
    const subY = titleY + 24 * scale;
    ctx.font = `800 ${this.fs(10, scale, 8.8)}px ${FONT_STACK}`;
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

    // B. Boss Showcase Window ("老式工位监视器" / 互动对话)
    const monY = subY + 12 * scale + gap2;
    const monRect: Rect = { x: contentX, y: monY, w: contentW, h: bossH };
    const bezelTopH = Math.round(20 * scale);
    const deskTopY = monRect.y + monRect.h - Math.round(20 * scale);

    // Register click on Boss monitor to preview/cycle quotes!
    core.uiButtons.push({
      id: 'lobby_boss_monitor',
      rect: monRect,
      action: () => {
        core.currentTopicIndex = (core.currentTopicIndex + 1) % core.workplaceTopics.length;
        core.bridge.playSound('tap');
      },
    });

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

    const livePulse = 0.45 + 0.55 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(16, 185, 129, ${livePulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(monRect.x + monRect.w - 82 * scale, monRect.y + bezelTopH * 0.5, 3 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('崔主管 · 监视实况', monRect.x + monRect.w - 12 * scale, monRect.y + bezelTopH * 0.5 + 0.5);

    // Wall & shadows
    const screenY = monRect.y + bezelTopH;
    ctx.fillStyle = COLORS.officeWall;
    ctx.fillRect(monRect.x, screenY, monRect.w, deskTopY - screenY);
    ctx.fillStyle = COLORS.officeWallShadow;
    ctx.fillRect(monRect.x, deskTopY - 10 * scale, monRect.w, 10 * scale);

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
    this.drawComicBoss(ctx, core, previewBossRect, deskTopY);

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

    // Warm Kraft Sticky-Note Speech Bubble
    const bubX = monRect.x + monRect.w * 0.44;
    const bubY = screenY + 8 * scale;
    const bubW = monRect.w * 0.52;
    const bubH = Math.max(50 * scale, deskTopY - screenY - 16 * scale);
    const br = 8 * scale;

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
    this.drawKraftGrain(ctx, bubX, bubY, bubW, bubH, 31, scale);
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
    ctx.fillText('崔主管 · 派活预告 (点击换梗)', bubX + 10 * scale, bubY + 12 * scale);

    ctx.fillStyle = COLORS.inkDark;
    ctx.font = `800 ${this.fs(10.5, scale, 9)}px ${FONT_STACK}`;
    const previewQuotes = [
      '“这个很简单，今晚顺便搞定！”',
      '“先跑一版，明天再对齐！”',
      '“五分钟能出吧？等着用呢！”',
      '“能者多劳嘛，周末支持下！”',
    ];
    const activeQ = previewQuotes[core.currentTopicIndex % previewQuotes.length];
    const qLines = this.wrapText(ctx, activeQ, bubW - 18 * scale, 2);
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, bubX + 10 * scale, bubY + 28 * scale + idx * 14 * scale);
    });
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
      ctx.fillText('入职反骨特训 · 新手教学关', cardRect.x + 29 * scale, cardRect.y + 20 * scale);

      const stepsInfo = [
        { tag: '1 划切', desc: '横划切碎老板话术中的废字与标点' },
        { tag: '2 拼句', desc: '点选【主 + 动 + 标】好词装入反击槽' },
        { tag: '3 破盾', desc: '点击「甩回去！」一击破盾解锁话题与三档难度' },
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
      ctx.fillText('通关解锁：4大职场话题 + 轻松 / 标准 / 地狱 模式', cx, lockBarY + lockBarH * 0.5 + 0.5);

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

      // Skip tutorial secondary link
      const skipPillW = 188 * scale;
      const skipPillH = 26 * scale;
      const skipRect: Rect = {
        x: cx - skipPillW * 0.5,
        y: fireRect.y + fireRect.h + 14 * scale,
        w: skipPillW,
        h: skipPillH,
      };
      core.uiButtons.push({
        id: 'lobby_skip_tut_direct',
        rect: skipRect,
        action: () => core.unlockTopicsFromLobby(),
      });
      this.roundRectPath(ctx, skipRect.x, skipRect.y, skipRect.w, skipRect.h, 6 * scale);
      ctx.fillStyle = '#111A29';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.font = `800 ${this.fs(9.5, scale, 8.5)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('我是老手 · 跳过直接解锁', skipRect.x + skipRect.w * 0.5, skipRect.y + skipRect.h * 0.5 + 0.5);
      return;
    }

    // UNLOCKED MODE: Integrated Match Prep Card ("出勤战备台")
    const topic = core.workplaceTopics[core.currentTopicIndex] ?? core.workplaceTopics[0];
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

    // 1. Topic Row (Top Half of Prep Card)
    const topicIcons: ('flame' | 'bolt' | 'burst' | 'clock')[] = ['flame', 'bolt', 'burst', 'clock'];
    const tIcon = topicIcons[core.currentTopicIndex % topicIcons.length];
    this.drawVectorIcon(ctx, tIcon, prepRect.x + 18 * scale, prepRect.y + 19 * scale, 6.5 * scale, '#F59E0B', '#FDE047');

    ctx.fillStyle = '#F8FAFC';
    ctx.font = `900 ${this.fs(12, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const topicPrefix = core.topicMode === 'daily' ? '今日固定' : '本局话题';
    ctx.fillText(`${topicPrefix} · ${topic.title}`, prepRect.x + 29 * scale, prepRect.y + 19 * scale);

    // Topic action chips (compact, aligned to right)
    const shuffleW = 54 * scale;
    const dailyW = 58 * scale;
    const btnGap = 6 * scale;
    const chipH = 22 * scale;
    const shuffleRect: Rect = {
      x: prepRect.x + prepRect.w - shuffleW - 10 * scale,
      y: prepRect.y + 8 * scale,
      w: shuffleW,
      h: chipH,
    };
    const dailyRect: Rect = {
      x: shuffleRect.x - dailyW - btnGap,
      y: prepRect.y + 8 * scale,
      w: dailyW,
      h: chipH,
    };

    core.uiButtons.push({
      id: 'lobby_daily_topic',
      rect: dailyRect,
      action: () => core.toggleDailyTopic(),
    });
    const dailyActive = core.topicMode === 'daily';
    this.roundRectPath(ctx, dailyRect.x, dailyRect.y, dailyRect.w, dailyRect.h, 5 * scale);
    ctx.fillStyle = dailyActive ? '#064E3B' : '#0B111E';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (dailyActive) {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = dailyActive ? '#A7F3D0' : '#64748B';
    ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dailyActive ? '每日固定' : '每日话题', dailyRect.x + dailyRect.w * 0.5, dailyRect.y + dailyRect.h * 0.5 + 0.5);

    core.uiButtons.push({
      id: 'lobby_shuffle',
      rect: shuffleRect,
      action: () => core.shuffleTopic(),
    });
    this.roundRectPath(ctx, shuffleRect.x, shuffleRect.y, shuffleRect.w, shuffleRect.h, 5 * scale);
    ctx.fillStyle = '#1E2D48';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `800 ${this.fs(8.8, scale, 7.8)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'replay',
      '换题',
      shuffleRect.x + shuffleRect.w * 0.5,
      shuffleRect.y + shuffleRect.h * 0.5 + 0.5,
      3.8 * scale,
      3 * scale,
      '#FFFFFF',
      '#38BDF8'
    );

    // Topic subtitle description
    ctx.fillStyle = '#94A3B8';
    ctx.font = `700 ${this.fs(9.8, scale, 8.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const topicSub = this.wrapText(ctx, topic.subtitle, prepRect.w - 32 * scale, 1)[0] ?? topic.subtitle;
    ctx.fillText(topicSub, prepRect.x + 16 * scale, prepRect.y + 42 * scale);

    // Divider line
    ctx.strokeStyle = '#1A263B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(prepRect.x + 12 * scale, prepRect.y + 58 * scale);
    ctx.lineTo(prepRect.x + prepRect.w - 12 * scale, prepRect.y + 58 * scale);
    ctx.stroke();

    // 2. Difficulty Segmented Keycaps (Bottom Half of Prep Card)
    const diffs: { id: 'easy' | 'normal' | 'hell'; label: string; desc: string; accent: string }[] = [
      { id: 'easy', label: '轻松', desc: '0.75x 休闲看梗', accent: '#38BDF8' },
      { id: 'normal', label: '标准', desc: '1.0x 基准原味', accent: '#F59E0B' },
      { id: 'hell', label: '地狱', desc: '1.3x 极速高压', accent: '#F43F5E' },
    ];
    const diffGap = 6 * scale;
    const diffBtnW = (prepRect.w - 24 * scale - diffGap * 2) / 3;
    const diffBtnH = 42 * scale;
    const diffBtnY = prepRect.y + 68 * scale;

    diffs.forEach((d, idx) => {
      const bx = prepRect.x + 12 * scale + idx * (diffBtnW + diffGap);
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
      const pressOff = pressed ? 1.5 * scale : 0;
      const lipH = 3 * scale;

      this.roundRectPath(ctx, bx, by + lipH + pressOff, diffBtnW, diffBtnH - lipH, 8 * scale);
      ctx.fillStyle = '#060A13';
      ctx.fill();

      this.roundRectPath(ctx, bx, by + pressOff, diffBtnW, diffBtnH - lipH, 8 * scale);
      ctx.fillStyle = isSelected ? '#1E2F4C' : '#0E1524';
      ctx.fill();
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (isSelected) {
        ctx.strokeStyle = d.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = isSelected ? d.accent : '#334155';
      ctx.beginPath();
      ctx.arc(bx + diffBtnW - 7 * scale, by + pressOff + 7 * scale, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#FFFFFF' : '#CBD5E1';
      ctx.font = `900 ${this.fs(11.5, scale, 10)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, bx + diffBtnW * 0.5, by + pressOff + 14 * scale);

      ctx.fillStyle = isSelected ? d.accent : '#64748B';
      ctx.font = `700 ${this.fs(7.8, scale, 7)}px ${FONT_STACK}`;
      ctx.fillText(d.desc, bx + diffBtnW * 0.5, by + pressOff + 27 * scale);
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

    this.drawIconTextRow(
      ctx,
      'burst',
      '开怼！！',
      fireRect.x + fireRect.w * 0.5,
      fireRect.y + fireOffset + faceH * 0.5 + 0.5,
      9 * scale,
      8 * scale,
      '#FEF9C3',
      '#FEF08A',
      COLORS.inkDark,
      3.5
    );
    ctx.restore();

    // Slogan hint under fire button
    ctx.fillStyle = '#64748B';
    ctx.font = `700 ${this.fs(9.5, scale, 8)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('划切废字 · 点选好词 · 拼句甩回老板', cx, fireRect.y + fireRect.h + 10 * scale);

    // Tasteful Secondary Tutorial Link at bottom (safely spaced away from primary button)
    const tutLinkW = 172 * scale;
    const tutLinkH = 26 * scale;
    const tutRect: Rect = {
      x: cx - tutLinkW * 0.5,
      y: fireRect.y + fireRect.h + 24 * scale,
      w: tutLinkW,
      h: tutLinkH,
    };
    core.uiButtons.push({
      id: 'lobby_replay_tut',
      rect: tutRect,
      action: () => core.startTutorialMatch(),
    });

    const tutPressed = core.pressedButtonId === 'lobby_replay_tut';
    ctx.save();
    if (tutPressed) ctx.translate(0, 1.5);
    this.roundRectPath(ctx, tutRect.x, tutRect.y, tutRect.w, tutRect.h, 6 * scale);
    ctx.fillStyle = '#111A29';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    this.drawIconTextRow(
      ctx,
      'sparkle',
      '重温新手教学指引',
      tutRect.x + tutRect.w * 0.5,
      tutRect.y + tutRect.h * 0.5 + 0.5,
      4.5 * scale,
      3.5 * scale,
      '#A7F3D0',
      '#34D399'
    );
    ctx.restore();
  }

  private drawQuoteWallModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 17, 30, 0.88)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 24 * scale, 340 * scale);
    const cardH = Math.min(stage.h - 30 * scale, 450 * scale);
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
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(18, scale, 15)}px ${FONT_STACK}`;
    this.drawIconTextRow(
      ctx,
      'sparkle',
      '工位语录墙 · 最佳反杀',
      cx + cardW * 0.5,
      cy + 28 * scale,
      8 * scale,
      7 * scale,
      '#F8FAFC',
      COLORS.neonCyan,
      COLORS.inkDark,
      3
    );

    const quotes = core.meta.quoteWall ?? [];
    const listY = cy + 52 * scale;
    const listH = cardH - 100 * scale;

    ctx.save();
    this.roundRectPath(ctx, cx + 12 * scale, listY, cardW - 24 * scale, listH, 10 * scale);
    ctx.fillStyle = '#0E1626';
    ctx.fill();
    ctx.strokeStyle = COLORS.inkDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    if (quotes.length === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${this.fs(12, scale, 10)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('暂无反杀记录，快去局内切碎老板话术吧！', cx + cardW * 0.5, listY + listH * 0.5);
    } else {
      let qy = listY + 12 * scale;
      for (let i = 0; i < Math.min(quotes.length, 5); i++) {
        const q = quotes[i];
        const qH = 54 * scale;
        this.roundRectPath(ctx, cx + 18 * scale, qy, cardW - 36 * scale, qH, 8 * scale);
        ctx.fillStyle = i === 0 ? '#1A263D' : '#141D30';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (i === 0) {
          ctx.strokeStyle = COLORS.neonCyan;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Rank badge
        const rBadgeW = 28 * scale;
        const rBadgeH = 15 * scale;
        this.roundRectPath(ctx, cx + 24 * scale, qy + 8 * scale, rBadgeW, rBadgeH, 4 * scale);
        ctx.fillStyle = i === 0 ? '#C93B2B' : i === 1 ? '#D97706' : '#334155';
        ctx.fill();
        ctx.strokeStyle = COLORS.inkDark;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${this.fs(8.5, scale, 7.5)}px ${MONO_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`TOP${i + 1}`, cx + 24 * scale + rBadgeW * 0.5, qy + 8 * scale + rBadgeH * 0.5);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = `700 ${this.fs(8.8, scale, 7.5)}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const origStr = `原话：${q.sourceSentence || '（老板派活）'}`;
        const origFit = this.wrapText(ctx, origStr, cardW - 110 * scale, 1)[0] ?? origStr;
        ctx.fillText(origFit, cx + 58 * scale, qy + 16 * scale);

        ctx.fillStyle = '#FEF08A';
        ctx.font = `900 ${this.fs(11, scale, 9.5)}px ${FONT_STACK}`;
        ctx.fillText(`反杀：“${q.text}”`, cx + 26 * scale, qy + 37 * scale);

        const weaknessTag = q.hitWeakness ? '·弱点' : '';
        const statStr = `${q.damage}伤 · ${q.comboTitle}${weaknessTag}`;
        ctx.fillStyle = q.hitWeakness ? '#F87171' : COLORS.neonCyan;
        ctx.font = `800 ${this.fs(8.5, scale, 7.5)}px ${MONO_STACK}`;
        ctx.textAlign = 'right';
        ctx.fillText(statStr, cx + cardW - 26 * scale, qy + 37 * scale);

        qy += qH + 8 * scale;
      }
    }
    ctx.restore();

    const btnGap = 8 * scale;
    const halfBtnW = (cardW - 40 * scale - btnGap) * 0.5;
    const btnH = 40 * scale;
    const btnY = cy + cardH - 50 * scale;

    const shareRect: Rect = { x: cx + 20 * scale, y: btnY, w: halfBtnW, h: btnH };
    const closeRect: Rect = { x: cx + 20 * scale + halfBtnW + btnGap, y: btnY, w: halfBtnW, h: btnH };

    this.drawModalButton(
      ctx,
      core,
      shareRect,
      'quote_wall_share',
      '保存语录卡',
      '#14695A',
      '#FFFFFF',
      () => core.exportSnapshotCard({ x: cx, y: cy, w: cardW, h: cardH }, '工位语录墙_反杀卡.png'),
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
      () => core.toggleQuoteWall()
    );

    ctx.restore();
  }
}

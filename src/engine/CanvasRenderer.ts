import { GameCore } from '../game/GameCore';
import {
  BOSS_ARCHIVE_PROFILES,
  BOSS_WAVES,
  HOTWORD_CODEX_SPECS,
  SPEAKER_SIDE_TILES,
  checkShieldWeakness,
  classifySpeakerSide,
  getCompoundResonanceNextHint,
  getShieldWeaknessCondition,
  getSpeakerSidePreviewHint,
  getWeaknessApproachShort,
  getWeaknessProgressHint,
  getWeaknessRiddle,
  mapComboToWeaknessKind,
} from '../game/LexiconData';
import { computeQuoteCutRuns } from '../game/QuoteDiff';
import {
  BannerToken,
  BossMood,
  BossVisualId,
  FiredQuoteRecord,
  QuoteWallTab,
  Rect,
  SentenceBanner,
  SlotTile,
  VectorIconKind,
  WordPosTag,
} from '../game/types';

const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const COLORS = {
  outerBg: '#E8E1D3', // Warm outer desk frame
  stageBg: '#F6F2E9', // Daytime warm ivory grid stage
  stageBgDeep: '#EFE8DA',
  ink: '#3B2818', // Rich dark brown ink
  inkDark: '#4A3520', // Deep dark brown comic stroke
  folderBase: '#DFC498', // Manila folder paper base
  folderDark: '#B5956A',
  folderBorder: '#7C5C38',
  officeWall: '#EDE6D8', // Daytime light office wall
  officeWallShadow: '#DFD6C4',
  arenaTop: '#F6F2E9', // Daytime desk mat arena
  arenaBot: '#EFE9DC',
  kraftStripTop: '#FFFDF5',
  kraftStripBot: '#F5ECE0',
  kraftTileTop: '#FFFDF7',
  kraftTileBot: '#EFE4D2',
  kraftTileLip: '#BFA885',
  deskTop: '#B88B58', // Warm golden oak desk
  deskShadow: '#A6784B',
  deskFront: '#8C5A2F',
  coralTop: '#E83E4C', // High-saturation vivid red ONLY on hero button / danger
  coralBot: '#E83E4C',
  coralLip: '#9E1F2B',
  bottomBgTop: '#EFE9DC', // Daytime bottom desk organizer
  bottomBgBot: '#E8E0D0',
  neonCyan: '#0284C7', // Daytime sky-blue
  neonMagenta: '#DC2626', // Daytime crimson
};

const OUTER_STROKE_W = 3;

export class CanvasRenderer {
  private lastRenderTotalTime = -1;
  private lastLobbyDiff: 'easy' | 'normal' | 'hell' | null = null;
  private diffHighlightProgress = 1;
  private lastLobbyHintText = '';
  private lobbyHintEnterProgress = 1;

  private fs(base: number, scale: number, minPx = 11): number {
    return Math.max(minPx, Math.round(base * scale));
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  private fillRoundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fillStyle: string | CanvasGradient
  ): void {
    this.roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  private strokeRoundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    strokeStyle: string,
    lineWidth: number
  ): void {
    this.roundRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  private truncateText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string {
    if (maxWidth <= 0) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  }

  private wrapTextLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines = 3
  ): string[] {
    if (!text) return [];
    const chars = Array.from(text);
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '\n') {
        lines.push(current);
        current = '';
        if (lines.length >= maxLines) break;
        continue;
      }
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) {
          // Put remaining characters truncated on last line if needed
          const rest = current + chars.slice(i + 1).join('');
          lines[maxLines - 1] = this.truncateText(ctx, lines[maxLines - 1] + rest.slice(0, 0), maxWidth);
          return lines;
        }
      } else {
        current = next;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length === maxLines && current && lines[maxLines - 1] !== current) {
      lines[maxLines - 1] = this.truncateText(ctx, lines[maxLines - 1], maxWidth);
    }
    return lines;
  }

  private pushButton(
    core: GameCore,
    id: string,
    rect: Rect,
    action: () => void
  ): void {
    core.uiButtons.push({ id, rect, action });
  }

  private isPressed(core: GameCore, id: string): boolean {
    return core.pressedButtonId === id;
  }

  /**
   * Procedural Manila Folder Top Tab (trapezoid with rounded top-left and top-right corners)
   */
  private drawManilaTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    rad = 6
  ): void {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.lineTo(x + w - rad * 1.5, y);
    ctx.quadraticCurveTo(x + w - rad * 0.5, y, x + w - rad * 0.2, y + rad * 0.5);
    ctx.lineTo(x + w + rad * 1.5, y + h);
    ctx.closePath();
  }

  /**
   * Procedural Stationery: Metallic Paperclip (strictly restrained, < 3% screen width)
   */
  private drawPaperclip(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    len: number,
    angle = -0.68,
    color = '#A69E95'
  ): void {
    const drawLoop = () => {
      const w = len * 0.27;
      const rOuter = w * 0.5;
      const rInner = w * 0.34;
      const halfL = len * 0.5;
      ctx.beginPath();
      // Slender elongated Gem paperclip double-loop path
      ctx.moveTo(-rInner, halfL * 0.32);
      ctx.lineTo(-rInner, -halfL * 0.56);
      ctx.arc(0, -halfL * 0.56, rInner, Math.PI, 0, false);
      ctx.lineTo(rInner, halfL * 0.62);
      ctx.arc((rInner - rOuter) * 0.5, halfL * 0.62, (rInner + rOuter) * 0.5, 0, Math.PI, false);
      ctx.lineTo(-rOuter, -halfL * 0.66);
      ctx.arc(0, -halfL * 0.66, rOuter, Math.PI, 0, false);
      ctx.lineTo(rOuter, halfL * 0.18);
    };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const wireW = Math.max(1.4, len * 0.058);

    // Soft cast shadow beneath wire clip on dot-grid paper
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.20)';
    ctx.shadowBlur = Math.max(2.5, len * 0.1);
    ctx.shadowOffsetX = 1.4;
    ctx.shadowOffsetY = 2.4;
    ctx.strokeStyle = '#6A5B4C';
    ctx.lineWidth = wireW * 1.32;
    drawLoop();
    ctx.stroke();
    ctx.restore();

    // Dark metallic rim for crisp silhouette against warm ivory paper
    ctx.strokeStyle = '#68594A';
    ctx.lineWidth = wireW * 1.28;
    drawLoop();
    ctx.stroke();

    // Brushed steel core
    ctx.strokeStyle = color;
    ctx.lineWidth = wireW * 0.86;
    drawLoop();
    ctx.stroke();

    // Fine top-left metallic specular highlight
    ctx.save();
    ctx.translate(-0.35, -0.45);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = Math.max(0.65, wireW * 0.32);
    drawLoop();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Procedural Stationery: Sharpened Pencil Tip / Shaving (< 3% screen width)
   */
  private drawPencilTip(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    angle = 0.42
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(-size * 0.4, size * 0.6);
    ctx.lineTo(size * 0.4, size * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#E8C59A';
    ctx.fill();
    ctx.strokeStyle = '#8C6D47';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(-size * 0.15, -size * 0.45);
    ctx.lineTo(size * 0.15, -size * 0.45);
    ctx.closePath();
    ctx.fillStyle = '#262626';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-size * 0.4, size * 0.6);
    ctx.lineTo(-size * 0.4, size * 1.1);
    ctx.lineTo(size * 0.4, size * 1.1);
    ctx.lineTo(size * 0.4, size * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.strokeStyle = '#8C6D47';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  private drawOrigamiCorner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 24;

    // Soft cast shadow on dot-grid paper
    ctx.beginPath();
    ctx.moveTo(4 * s + 1, 18 * s + 2);
    ctx.lineTo(18 * s + 1, 6 * s + 2);
    ctx.lineTo(20 * s + 1, 20 * s + 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(74, 53, 32, 0.14)';
    ctx.fill();

    // Main folded paper triangle
    ctx.beginPath();
    ctx.moveTo(4 * s, 18 * s);
    ctx.lineTo(18 * s, 6 * s);
    ctx.lineTo(20 * s, 20 * s);
    ctx.closePath();
    ctx.fillStyle = '#EFE0C4';
    ctx.fill();

    // Shaded inner fold flap for 3D origami depth
    ctx.beginPath();
    ctx.moveTo(4 * s, 18 * s);
    ctx.lineTo(14 * s, 14 * s);
    ctx.lineTo(20 * s, 20 * s);
    ctx.closePath();
    ctx.fillStyle = '#D5B584';
    ctx.fill();

    // Outer outline + fold crease
    ctx.beginPath();
    ctx.moveTo(4 * s, 18 * s);
    ctx.lineTo(18 * s, 6 * s);
    ctx.lineTo(20 * s, 20 * s);
    ctx.closePath();
    ctx.strokeStyle = '#7C5C38';
    ctx.lineWidth = Math.max(1.3, 1.6 * s);
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(14 * s, 14 * s);
    ctx.lineTo(18 * s, 6 * s);
    ctx.strokeStyle = 'rgba(124, 92, 56, 0.45)';
    ctx.lineWidth = Math.max(0.9, 1 * s);
    ctx.stroke();
    ctx.restore();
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

  private drawJournalPaperBg(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number
  ): void {
    ctx.fillStyle = COLORS.stageBg;
    ctx.fillRect(x, y, w, h);

    // Subtle warm beige dot-grid journal cloth (whisper-soft micro grid + bullet dots)
    const step = Math.round(18 * scale);
    ctx.save();
    ctx.strokeStyle = 'rgba(166, 145, 114, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = x; gx <= x + w; gx += step) {
      const px = Math.floor(gx) + 0.5;
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
    }
    for (let gy = y; gy <= y + h; gy += step) {
      const py = Math.floor(gy) + 0.5;
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
    }
    ctx.stroke();

    // Warm dot-matrix points at grid intersections
    const dotR = Math.max(0.85, 1.05 * scale);
    ctx.fillStyle = 'rgba(154, 132, 100, 0.22)';
    for (let gx = x + step * 0.5; gx < x + w; gx += step) {
      for (let gy = y + step * 0.5; gy < y + h; gy += step) {
        ctx.fillRect(gx - dotR * 0.5, gy - dotR * 0.5, dotR * 1.4, dotR * 1.4);
      }
    }
    ctx.restore();
  }

  /**
   * Procedural Vector Icons (Zero Emojis!)
   */
  private drawVectorIcon(
    ctx: CanvasRenderingContext2D,
    kind: VectorIconKind,
    cx: number,
    cy: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const r = size * 0.5;
    const lw = Math.max(1.5, size * 0.12);
    ctx.lineWidth = lw;

    switch (kind) {
      case 'clock': {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.52);
        ctx.lineTo(0, 0);
        ctx.lineTo(r * 0.42, r * 0.22);
        ctx.stroke();
        break;
      }
      case 'warning': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.88);
        ctx.lineTo(r * 0.86, r * 0.76);
        ctx.lineTo(-r * 0.86, r * 0.76);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.32);
        ctx.lineTo(0, r * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, r * 0.48, lw * 0.65, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'anger_vein': {
        const d = r * 0.75;
        for (let k = 0; k < 4; k++) {
          ctx.save();
          ctx.rotate((Math.PI * 0.5) * k);
          ctx.beginPath();
          ctx.moveTo(d * 0.25, -d * 0.85);
          ctx.quadraticCurveTo(d * 0.25, -d * 0.25, d * 0.85, -d * 0.25);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'sparkle': {
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.quadraticCurveTo(0, 0, 0, r);
        ctx.quadraticCurveTo(0, 0, -r, 0);
        ctx.quadraticCurveTo(0, 0, 0, -r);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'burst': {
        const spikes = 8;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const ang = (Math.PI * i) / spikes - Math.PI * 0.5;
          const rad = i % 2 === 0 ? r : r * 0.45;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'pause': {
        const bw = r * 0.32;
        const bh = r * 1.25;
        ctx.fillRect(-r * 0.46, -bh * 0.5, bw, bh);
        ctx.fillRect(r * 0.14, -bh * 0.5, bw, bh);
        break;
      }
      case 'confetti': {
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, r * 0.75);
        ctx.lineTo(-r * 0.25, -r * 0.45);
        ctx.lineTo(r * 0.45, r * 0.25);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.55, -r * 0.55, lw * 0.8, 0, Math.PI * 2);
        ctx.arc(-r * 0.55, -r * 0.45, lw * 0.65, 0, Math.PI * 2);
        ctx.arc(r * 0.7, r * 0.55, lw * 0.65, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'dizzy': {
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.8; a += 0.35) {
          const rad = (a / (Math.PI * 3.8)) * r * 0.88;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        break;
      }
      case 'coffee': {
        this.roundRectPath(ctx, -r * 0.62, -r * 0.25, r * 1.05, r * 0.98, r * 0.18);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.55, r * 0.2, r * 0.28, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        // Steam wisps
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, -r * 0.46);
        ctx.lineTo(-r * 0.18, -r * 0.82);
        ctx.moveTo(r * 0.12, -r * 0.46);
        ctx.lineTo(r * 0.22, -r * 0.82);
        ctx.stroke();
        break;
      }
      case 'replay': {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, -Math.PI * 0.7, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.95);
        ctx.lineTo(-r * 0.55, -r * 0.42);
        ctx.lineTo(0, -r * 0.46);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'bolt': {
        ctx.beginPath();
        ctx.moveTo(r * 0.15, -r * 0.92);
        ctx.lineTo(-r * 0.58, r * 0.08);
        ctx.lineTo(r * 0.02, r * 0.08);
        ctx.lineTo(-r * 0.18, r * 0.92);
        ctx.lineTo(r * 0.58, -r * 0.08);
        ctx.lineTo(-r * 0.02, -r * 0.08);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'flame': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.92);
        ctx.quadraticCurveTo(r * 0.82, -r * 0.1, r * 0.55, r * 0.55);
        ctx.quadraticCurveTo(r * 0.2, r * 0.92, 0, r * 0.88);
        ctx.quadraticCurveTo(-r * 0.65, r * 0.78, -r * 0.6, r * 0.15);
        ctx.quadraticCurveTo(-r * 0.55, -r * 0.35, 0, -r * 0.92);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'siren': {
        this.roundRectPath(ctx, -r * 0.55, -r * 0.35, r * 1.1, r * 0.92, r * 0.35);
        ctx.fill();
        ctx.fillRect(-r * 0.72, r * 0.52, r * 1.44, r * 0.24);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.lineTo(0, -r * 0.58);
        ctx.moveTo(-r * 0.75, -r * 0.6);
        ctx.lineTo(-r * 0.52, -r * 0.42);
        ctx.moveTo(r * 0.75, -r * 0.6);
        ctx.lineTo(r * 0.52, -r * 0.42);
        ctx.stroke();
        break;
      }
      case 'shield': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.lineTo(r * 0.76, -r * 0.55);
        ctx.quadraticCurveTo(r * 0.75, r * 0.4, 0, r * 0.92);
        ctx.quadraticCurveTo(-r * 0.75, r * 0.4, -r * 0.76, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'scissors': {
        ctx.beginPath();
        ctx.arc(-r * 0.42, r * 0.46, r * 0.26, 0, Math.PI * 2);
        ctx.arc(r * 0.42, r * 0.46, r * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, r * 0.24);
        ctx.lineTo(r * 0.52, -r * 0.78);
        ctx.moveTo(r * 0.28, r * 0.24);
        ctx.lineTo(-r * 0.52, -r * 0.78);
        ctx.stroke();
        break;
      }
      case 'ad_video': {
        this.roundRectPath(ctx, -r * 0.88, -r * 0.62, r * 1.76, r * 1.24, r * 0.24);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 0.34);
        ctx.lineTo(r * 0.42, 0);
        ctx.lineTo(-r * 0.22, r * 0.34);
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  private drawStarIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    fillColor: string,
    strokeColor?: string
  ): void {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * i) / 5 - Math.PI * 0.5;
      const rad = i % 2 === 0 ? radius : radius * 0.45;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1, radius * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Hand-drawn comic/journal styled icons for Lobby headers & hero CTA
   */
  private drawComicFlameIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number
  ): void {
    const r = size * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer warm flame silhouette with dark comic outline
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.96);
    ctx.bezierCurveTo(r * 0.56, -r * 0.42, r * 0.9, r * 0.08, r * 0.62, r * 0.62);
    ctx.bezierCurveTo(r * 0.42, r * 0.96, -r * 0.42, r * 0.98, -r * 0.65, r * 0.6);
    ctx.bezierCurveTo(-r * 0.92, r * 0.12, -r * 0.62, -r * 0.34, -r * 0.3, -r * 0.52);
    ctx.quadraticCurveTo(-r * 0.28, -r * 0.2, -r * 0.14, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.62, 0, -r * 0.96);
    ctx.closePath();

    const outerGrad = ctx.createLinearGradient(0, -r, 0, r);
    outerGrad.addColorStop(0, '#FF7B2E');
    outerGrad.addColorStop(1, '#E64227');
    ctx.fillStyle = outerGrad;
    ctx.fill();
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = Math.max(1.5, size * 0.11);
    ctx.stroke();

    // Inner bright golden flame tongue
    ctx.beginPath();
    ctx.moveTo(r * 0.02, -r * 0.32);
    ctx.bezierCurveTo(r * 0.38, r * 0.06, r * 0.36, r * 0.62, 0, r * 0.72);
    ctx.bezierCurveTo(-r * 0.36, r * 0.64, -r * 0.34, r * 0.1, r * 0.02, -r * 0.32);
    ctx.closePath();
    ctx.fillStyle = '#FFE066';
    ctx.fill();

    // Crisp comic specular dot
    ctx.beginPath();
    ctx.arc(-r * 0.14, r * 0.34, Math.max(1.1, r * 0.13), 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF5';
    ctx.fill();
    ctx.restore();
  }

  private drawComicShieldIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number
  ): void {
    const r = size * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const drawShieldBody = (s: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9 * s);
      ctx.lineTo(r * 0.78 * s, -r * 0.56 * s);
      ctx.quadraticCurveTo(r * 0.76 * s, r * 0.42 * s, 0, r * 0.92 * s);
      ctx.quadraticCurveTo(-r * 0.76 * s, r * 0.42 * s, -r * 0.78 * s, -r * 0.56 * s);
      ctx.closePath();
    };

    drawShieldBody(1);
    const shGrad = ctx.createLinearGradient(0, -r, 0, r);
    shGrad.addColorStop(0, '#72B0DC');
    shGrad.addColorStop(1, '#3E7399');
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = Math.max(1.5, size * 0.11);
    ctx.stroke();

    // Inner bright rim
    drawShieldBody(0.68);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.stroke();

    // Tiny center crest diamond
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.3);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fillStyle = '#FFE066';
    ctx.fill();
    ctx.restore();
  }

  private drawComicBurstIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number
  ): void {
    const r = size * 0.5;
    const spikes = 9;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const traceBurst = (outerR: number, innerR: number, rotOffset = 0) => {
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (Math.PI * i) / spikes - Math.PI * 0.5 + rotOffset;
        const jitter = i % 4 === 0 ? 1.06 : 0.95;
        const rad = (i % 2 === 0 ? outerR * jitter : innerR);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Dark brown hard drop shadow beneath burst
    ctx.save();
    ctx.translate(0, Math.max(1.2, size * 0.08));
    traceBurst(r, r * 0.44);
    ctx.fillStyle = '#4A3520';
    ctx.fill();
    ctx.restore();

    // Main comic yellow starburst with dark espresso outline
    traceBurst(r, r * 0.44);
    const burstGrad = ctx.createRadialGradient(0, -r * 0.15, r * 0.08, 0, 0, r);
    burstGrad.addColorStop(0, '#FFF6B3');
    burstGrad.addColorStop(0.55, '#FFD447');
    burstGrad.addColorStop(1, '#F5A623');
    ctx.fillStyle = burstGrad;
    ctx.fill();
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = Math.max(1.6, size * 0.1);
    ctx.stroke();

    // Inner bright core star
    traceBurst(r * 0.46, r * 0.2, 0.16);
    ctx.fillStyle = '#FFFDF2';
    ctx.fill();
    ctx.restore();
  }

  private drawSpeakerIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    muted: boolean,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const r = size * 0.46;
    ctx.lineWidth = Math.max(1.5, size * 0.11);

    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.3);
    ctx.lineTo(-r * 0.28, -r * 0.3);
    ctx.lineTo(r * 0.22, -r * 0.72);
    ctx.lineTo(r * 0.22, r * 0.72);
    ctx.lineTo(-r * 0.28, r * 0.3);
    ctx.lineTo(-r * 0.72, r * 0.3);
    ctx.closePath();
    ctx.fill();

    if (muted) {
      ctx.beginPath();
      ctx.moveTo(r * 0.44, -r * 0.28);
      ctx.lineTo(r * 0.9, r * 0.28);
      ctx.moveTo(r * 0.9, -r * 0.28);
      ctx.lineTo(r * 0.44, r * 0.28);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(r * 0.25, 0, r * 0.42, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.25, 0, r * 0.74, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPadlockIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    const r = size * 0.45;
    ctx.lineWidth = Math.max(1.5, size * 0.13);

    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.46, Math.PI, 0, false);
    ctx.stroke();

    this.fillRoundRect(ctx, -r * 0.65, -r * 0.2, r * 1.3, r * 1.05, r * 0.2, color);
    ctx.restore();
  }

  private drawPinIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    const r = size * 0.45;
    ctx.beginPath();
    ctx.arc(0, -r * 0.22, r * 0.56, Math.PI, 0, false);
    ctx.lineTo(0, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.arc(0, -r * 0.22, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCloseIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.16);
    ctx.lineCap = 'round';
    const d = size * 0.36;
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d);
    ctx.lineTo(cx + d, cy + d);
    ctx.moveTo(cx + d, cy - d);
    ctx.lineTo(cx - d, cy + d);
    ctx.stroke();
    ctx.restore();
  }

  private drawCheckIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.18);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const r = size * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.9, cy);
    ctx.lineTo(cx - r * 0.15, cy + r * 0.72);
    ctx.lineTo(cx + r * 0.95, cy - r * 0.65);
    ctx.stroke();
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, core: GameCore): void {
    core.uiButtons = [];
    const { layout } = core;

    const dt =
      this.lastRenderTotalTime < 0
        ? 0.016
        : Math.max(0, Math.min(0.05, core.totalTime - this.lastRenderTotalTime));
    this.lastRenderTotalTime = core.totalTime;

    if (this.lastLobbyDiff !== core.difficulty) {
      if (this.lastLobbyDiff !== null) {
        this.diffHighlightProgress = 0;
      }
      this.lastLobbyDiff = core.difficulty;
    }
    this.diffHighlightProgress = Math.min(1, this.diffHighlightProgress + dt / 0.24);

    const lobbyHintActive =
      core.state === 'LOBBY' &&
      !core.showQuoteWallModal &&
      !core.selectedPosterQuote &&
      !core.adSession &&
      core.toastTimer > 0 &&
      Boolean(core.toastText);
    if (lobbyHintActive) {
      if (this.lastLobbyHintText !== core.toastText) {
        this.lastLobbyHintText = core.toastText;
        this.lobbyHintEnterProgress = 0;
      }
      this.lobbyHintEnterProgress = Math.min(1, this.lobbyHintEnterProgress + dt / 0.2);
    } else if (core.toastTimer <= 0 || !core.toastText) {
      this.lastLobbyHintText = '';
      this.lobbyHintEnterProgress = 1;
    }

    this.drawOuterBackdrop(ctx, core);

    ctx.save();
    this.roundRectPath(ctx, layout.stage.x, layout.stage.y, layout.stage.w, layout.stage.h, layout.isWideDesktop ? 22 : 0);
    ctx.clip();

    // Camera shake during active battle
    if (
      core.cameraShake > 0.2 &&
      (core.state === 'PLAYING' ||
        core.state === 'SHIELD_BREAK' ||
        core.state === 'AHA_REVERSAL' ||
        core.state === 'BOSS_BLOWOUT')
    ) {
      const sx = (Math.random() - 0.5) * core.cameraShake * 1.4;
      const sy = (Math.random() - 0.5) * core.cameraShake * 1.4;
      ctx.translate(sx, sy);
    }

    if (core.state === 'INIT') {
      this.drawLoadingScreen(ctx, core);
    } else if (core.state === 'LOBBY') {
      this.drawLobbyScreen(ctx, core);
      if (core.showQuoteWallModal) {
        this.drawQuoteWallModal(ctx, core);
      }
      if (core.selectedPosterQuote) {
        this.drawSingleQuotePosterModal(ctx, core);
      }
    } else {
      this.drawTopZone(ctx, core);
      this.drawArenaZone(ctx, core);
      this.drawBottomZone(ctx, core);

      this.drawFlyingTiles(ctx, core);
      this.drawProjectiles(ctx, core);
      this.drawSplitScraps(ctx, core);
      this.drawSlashTrail(ctx, core);
      this.drawSlashFlashes(ctx, core);
      this.drawParticles(ctx, core);
      this.drawCallouts(ctx, core);

      if (core.state === 'COUNTDOWN') {
        this.drawCountdownOverlay(ctx, core);
      } else if (core.state === 'SHIELD_BREAK') {
        this.drawShieldBreakBanner(ctx, core);
      } else if (core.state === 'PERK_DRAFT') {
        this.drawPerkDraftOverlay(ctx, core);
      } else if (core.state === 'AHA_REVERSAL') {
        this.drawAhaReversalScene(ctx, core);
      } else if (core.state === 'BOSS_BLOWOUT') {
        this.drawBossBlowoutScene(ctx, core);
      } else if (core.hitStopTimer > 0) {
        this.drawHitStopComicFreeze(ctx, core);
      } else if (core.state === 'PAUSED') {
        this.drawPauseOverlay(ctx, core);
      } else if (core.state === 'SETTLEMENT') {
        // Dim underlying battle arena cleanly so zero clutter bleeds behind settlement card
        ctx.fillStyle = 'rgba(26, 18, 10, 0.68)';
        ctx.fillRect(layout.stage.x, layout.stage.y, layout.stage.w, layout.stage.h);
        this.drawSettlementModal(ctx, core);
        if (core.showComparisonShareModal) {
          this.drawComparisonShareModal(ctx, core);
        }
        if (core.selectedPosterQuote) {
          this.drawSingleQuotePosterModal(ctx, core);
        }
        if (core.showQuoteWallModal) {
          this.drawQuoteWallModal(ctx, core);
        }
      }
    }

    if (core.adSession) {
      this.drawAdOverlay(ctx, core);
    }

    this.drawButtonRipple(ctx, core);
    this.drawToast(ctx, core);

    ctx.restore();
  }

  private drawOuterBackdrop(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { canvasW, canvasH, stage, isWideDesktop } = core.layout;
    ctx.fillStyle = COLORS.outerBg;
    ctx.fillRect(0, 0, canvasW, canvasH);

    if (isWideDesktop) {
      // Subtle desk grid lines on outer desktop surface
      ctx.save();
      ctx.strokeStyle = 'rgba(140, 115, 85, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvasW; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvasH);
        ctx.stroke();
      }
      for (let y = 0; y < canvasH; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvasW, y);
        ctx.stroke();
      }

      // Soft daytime paper shadow + border around 9:16 stage frame
      ctx.shadowColor = 'rgba(74, 55, 30, 0.18)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      this.fillRoundRect(ctx, stage.x, stage.y, stage.w, stage.h, 22, COLORS.stageBg);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      this.strokeRoundRect(ctx, stage.x, stage.y, stage.w, stage.h, 22, '#C7B8A1', 2);
      ctx.restore();
    }
  }

  private drawLoadingScreen(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    this.drawJournalPaperBg(ctx, stage.x, stage.y, stage.w, stage.h, scale);
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.45;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${this.fs(32, scale)}px ${FONT_STACK}`;
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = COLORS.inkDark;
    ctx.strokeText('《字面意思》', cx, cy - 16 * scale);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('《字面意思》', cx, cy - 16 * scale);

    ctx.font = `700 ${this.fs(13, scale)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText('正在整理工位文件夹…', cx, cy + 24 * scale);
  }

  // =========================================================================
  // LOBBY SCREEN: Bright Journal / Manila Folder Workstation Theme (1:1 Match)
  // =========================================================================
  private drawManilaFolderPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    tabW: number,
    tabH: number,
    rad: number
  ): void {
    // Classic Manila folder with inset sloped tab on top-left and rounded folder shoulders
    const tr = Math.min(rad * 0.72, tabH * 0.55);
    const slope = Math.round(tabH * 0.38);
    const tabStartX = x + Math.max(rad + slope + 2, Math.round(tabH * 0.95));
    const tabEndX = Math.min(x + w - rad - slope - 4, tabStartX + tabW);

    ctx.beginPath();
    ctx.moveTo(x + rad, y + h);
    ctx.lineTo(x + w - rad, y + h);
    ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - rad);
    ctx.lineTo(x + w, y + rad);
    ctx.quadraticCurveTo(x + w, y, x + w - rad, y);
    ctx.lineTo(tabEndX + slope, y);
    ctx.lineTo(tabEndX, y - tabH + tr);
    ctx.quadraticCurveTo(tabEndX - 1, y - tabH, tabEndX - tr, y - tabH);
    ctx.lineTo(tabStartX + tr, y - tabH);
    ctx.quadraticCurveTo(tabStartX + 1, y - tabH, tabStartX, y - tabH + tr);
    ctx.lineTo(tabStartX - slope, y);
    ctx.lineTo(x + rad, y);
    ctx.quadraticCurveTo(x, y, x, y + rad);
    ctx.lineTo(x, y + h - rad);
    ctx.quadraticCurveTo(x, y + h, x + rad, y + h);
    ctx.closePath();
  }

  private drawLobbyTitleText(
    ctx: CanvasRenderingContext2D,
    text: string,
    centerX: number,
    centerY: number,
    fontSize: number,
    scale: number
  ): void {
    const chars = Array.from(text);
    ctx.font = `900 ${fontSize}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const track = Math.round(2 * scale);
    const totalW = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, chars.length - 1);

    const grad = ctx.createLinearGradient(0, centerY - fontSize * 0.5, 0, centerY + fontSize * 0.5);
    grad.addColorStop(0, '#FFE066');
    grad.addColorStop(1, '#F5A623');

    // Pass 1: hard shadow (0 3px 0 #4A3520)
    let cursorX = centerX - totalW * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const cx = cursorX + widths[i] * 0.5;
      ctx.fillStyle = '#4A3520';
      ctx.fillText(chars[i], cx, centerY + 3.2 * scale);
      cursorX += widths[i] + track;
    }

    // Pass 2: crisp 2px outer stroke (#4A3520)
    cursorX = centerX - totalW * 0.5;
    ctx.lineWidth = Math.max(2.4, 3.8 * scale);
    ctx.strokeStyle = '#4A3520';
    for (let i = 0; i < chars.length; i++) {
      const cx = cursorX + widths[i] * 0.5;
      ctx.strokeText(chars[i], cx, centerY);
      cursorX += widths[i] + track;
    }

    // Pass 3: golden gradient fill
    cursorX = centerX - totalW * 0.5;
    ctx.fillStyle = grad;
    for (let i = 0; i < chars.length; i++) {
      const cx = cursorX + widths[i] * 0.5;
      ctx.fillText(chars[i], cx, centerY);
      cursorX += widths[i] + track;
    }
  }

  private drawCraftScissorsIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    const r = size * 0.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.4, size * 0.12);

    ctx.strokeStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.16);
    ctx.lineTo(r * 0.72, -r * 0.66);
    ctx.moveTo(r * 0.2, r * 0.16);
    ctx.lineTo(-r * 0.72, -r * 0.66);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r * 0.08, r * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();

    ctx.strokeStyle = '#E14949';
    ctx.beginPath();
    ctx.arc(-r * 0.42, r * 0.46, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#2563EB';
    ctx.beginPath();
    ctx.arc(r * 0.42, r * 0.46, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawLobbyScreen(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale, safeTop, isWideDesktop } = core.layout;
    this.drawJournalPaperBg(ctx, stage.x, stage.y, stage.w, stage.h, scale);

    const pad = Math.round(18 * scale);
    const cardW = stage.w - pad * 2;
    const insets = core.bridge.getSafeAreaInsets?.();
    const hasPreciseCapsule = !isWideDesktop && Boolean(insets?.capsuleBottom && insets.capsuleBottom > 0);
    const hasFallbackCapsule = !isWideDesktop && !hasPreciseCapsule && Boolean(insets && insets.top > 0);
    const topBarY =
      stage.y +
      (hasPreciseCapsule
        ? safeTop
        : hasFallbackCapsule
        ? safeTop + Math.round(32 * scale)
        : Math.max(safeTop, Math.round(14 * scale)));

    // 1. Top Status Bar (quieted secondary weight so hero title & CTA dominate)
    const muteSize = Math.round(33 * scale);
    const statusW = cardW - muteSize - Math.round(10 * scale);
    const statusRect: Rect = { x: stage.x + pad, y: topBarY, w: statusW, h: muteSize };
    const muteRect: Rect = { x: statusRect.x + statusW + Math.round(10 * scale), y: topBarY, w: muteSize, h: muteSize };
    const statusRad = Math.round(10 * scale);

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.10)';
    ctx.shadowBlur = 6 * scale;
    ctx.shadowOffsetY = 2 * scale;
    this.fillRoundRect(ctx, statusRect.x, statusRect.y, statusRect.w, statusRect.h, statusRad, '#FCF9F3');
    ctx.restore();
    this.strokeRoundRect(ctx, statusRect.x, statusRect.y, statusRect.w, statusRect.h, statusRad, '#CDBB9D', 1.2);

    const rank = core.getCareerRankTitle();
    const streak = core.getActiveDailyStreak();
    this.drawVectorIcon(ctx, 'sparkle', statusRect.x + 15 * scale, statusRect.y + muteSize * 0.5, 9.5 * scale, '#7A634A');
    const streakTxt = streak > 0 ? ` · 连胜${streak}天` : '';
    const statusStr = `[${rank.title}] 最高反杀 · ${core.meta.bestScore.toLocaleString()}分${streakTxt}`;
    ctx.font = `600 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5C4833';
    ctx.fillText(this.truncateText(ctx, statusStr, statusW - 34 * scale), statusRect.x + 27 * scale, statusRect.y + muteSize * 0.5 + 0.5);

    this.drawLobbyMuteButton(ctx, core, muteRect, scale);

    // Spacious breathing-room allocation: generous title/subtitle air, roomy Topic card, and clear cushion above CTA
    const tickerH = Math.round(31 * scale);
    const topEnd = topBarY + muteSize;
    const bottomStart = stage.y + stage.h - tickerH;
    const bodyBudget = Math.max(420, bottomStart - topEnd);
    const minNeededForCards = 558 * scale;
    const fit = bodyBudget < minNeededForCards ? Math.max(0.84, bodyBudget / minNeededForCards) : 1;
    const sc = scale * fit;
    const extraForCards = Math.max(0, bodyBudget - 624 * scale);

    const bossTabH = Math.round(16 * sc);
    const bossFolderH = Math.round(134 * sc + Math.min(20 * scale, extraForCards * 0.14));
    const modeTabH = Math.round(16 * sc);
    const modeCardH = Math.round(170 * sc + Math.min(24 * scale, extraForCards * 0.24));
    const fireH = Math.round(48 * sc + Math.min(6 * scale, extraForCards * 0.05));
    const hintPillH = Math.round(20 * sc);
    const wallH = Math.round(34 * sc + Math.min(2 * scale, extraForCards * 0.02));
    const titleBlockH = Math.round(65 * sc);
    const lipH = Math.round(5.5 * scale);
    const wallShadowH = Math.round(3 * scale);

    const totalElementsH =
      titleBlockH +
      bossTabH +
      bossFolderH +
      modeTabH +
      modeCardH +
      fireH +
      lipH +
      hintPillH +
      wallH +
      wallShadowH;

    // Generous air between modules: prioritize gaps around Hero Title and between Topic Card & Hero CTA
    const gapPool = Math.max(48 * scale, bodyBudget - totalElementsH);
    const g1 = Math.round(gapPool * 0.16);
    const g2 = Math.round(gapPool * 0.15);
    const g3 = Math.round(gapPool * 0.19);
    const g4 = Math.round(gapPool * 0.29);
    const g5 = Math.round(gapPool * 0.11);

    // 2. Hero Title 《字面意思》 + Generously Spaced Quieted Subtitle
    const centerX = stage.x + stage.w * 0.5;
    const titleFs = this.fs(44 * fit, scale);
    const titleY = topEnd + g1 + Math.round(22 * sc);
    this.drawLobbyTitleText(ctx, '《字面意思》', centerX, titleY, titleFs, scale);

    const subY = titleY + Math.round(37 * sc);
    const subText = '职场断章取义 · 拆字甩回老板';
    ctx.font = `600 ${this.fs(12 * Math.max(0.92, fit), scale, 10.5)}px ${FONT_STACK}`;
    const subTextW = ctx.measureText(subText).width;
    const iconGap = Math.round(14 * scale);
    this.drawCraftScissorsIcon(ctx, centerX - subTextW * 0.5 - iconGap * 0.55, subY, 12 * scale);
    ctx.fillStyle = '#735B42';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subText, centerX + iconGap * 0.35, subY + 0.5);

    // Restrained Decoration #1: 1 slender metallic paperclip resting beside top-left title
    const clipLen = Math.round(32 * scale);
    this.drawPaperclip(ctx, stage.x + 31 * scale, subY - 3 * scale, clipLen, -0.68, '#B8AFA4');

    // 3. Boss Monitor Manila Folder (.folder-wrap)
    const bossFolderY = subY + Math.round(8 * sc) + g2 + bossTabH;
    const bossRect: Rect = { x: stage.x + pad, y: bossFolderY, w: cardW, h: bossFolderH };
    this.drawLobbyBossMonitorCard(ctx, core, bossRect, bossTabH, scale);

    // 4. Mode + Topic + Difficulty Stacked Manila Card (.topic-wrap)
    const modeCardY = bossRect.y + bossRect.h + g3 + modeTabH;
    const modeCardRect: Rect = { x: stage.x + pad, y: modeCardY, w: cardW, h: modeCardH };
    this.drawLobbyModeAndDifficultyCard(ctx, core, modeCardRect, modeTabH, scale);

    // 5. Inset Hero Red Button 「开怼！！」 + Subtle Attached Tip Tab (.action-area)
    const ctaW = Math.round(stage.w * 0.72);
    const ctaX = Math.round(centerX - ctaW * 0.5);
    const fireRect: Rect = {
      x: ctaX,
      y: modeCardRect.y + modeCardRect.h + g4,
      w: ctaW,
      h: fireH,
    };
    this.drawLobbyStartButton(ctx, core, fireRect, scale);

    // Attached quiet paper tip tab tucked cleanly under CTA shadow lip
    const hintPillY = fireRect.y + fireRect.h + lipH;
    ctx.font = `600 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
    const tipText = '划切废字 · 点选好词 · 拼句甩回老板';
    const hintPillW = Math.min(ctaW - 18 * scale, Math.max(Math.round(ctaW * 0.78), ctx.measureText(tipText).width + 24 * scale));
    const hintPillX = Math.round(centerX - hintPillW * 0.5);
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.08)';
    ctx.shadowBlur = 4 * scale;
    ctx.shadowOffsetY = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(hintPillX, hintPillY);
    ctx.lineTo(hintPillX + hintPillW, hintPillY);
    ctx.lineTo(hintPillX + hintPillW, hintPillY + hintPillH - 7 * scale);
    ctx.quadraticCurveTo(hintPillX + hintPillW, hintPillY + hintPillH, hintPillX + hintPillW - 7 * scale, hintPillY + hintPillH);
    ctx.lineTo(hintPillX + 7 * scale, hintPillY + hintPillH);
    ctx.quadraticCurveTo(hintPillX, hintPillY + hintPillH, hintPillX, hintPillY + hintPillH - 7 * scale);
    ctx.closePath();
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#D2C2A7';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = '#856E55';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tipText, centerX, hintPillY + hintPillH * 0.5 + 0.5);

    // Restrained Decoration #2: 1 small 3D folded paper corner in open right margin
    this.drawOrigamiCorner(ctx, ctaX + ctaW + Math.round(16 * scale), fireRect.y + fireH - Math.round(2 * scale), Math.round(17 * scale));

    // 6. Inset Workstation Quote Wall Bar (.quote-wall-btn, aligned with CTA width)
    const wallY = hintPillY + hintPillH + g5;
    const wallRect: Rect = { x: ctaX, y: wallY, w: ctaW, h: wallH };
    this.drawLobbyQuoteWallBar(ctx, core, wallRect, scale);

    // 7. Quieted Bottom Ticker Bar (.ticker-bar) + Procedural CADPA 12+ Age-Rating Badge
    const tickerY = stage.y + stage.h - tickerH;
    ctx.fillStyle = '#F7F3EA';
    ctx.fillRect(stage.x, tickerY, stage.w, tickerH);
    ctx.strokeStyle = '#E3D7C3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(stage.x, tickerY);
    ctx.lineTo(stage.x + stage.w, tickerY);
    ctx.stroke();

    const tagW = Math.round(50 * scale);
    const tagH = Math.round(18 * scale);
    const tagX = stage.x + pad;
    const tagY = tickerY + (tickerH - tagH) * 0.5;
    this.fillRoundRect(ctx, tagX, tagY, tagW, tagH, 4 * scale, '#EFE1C6');
    this.strokeRoundRect(ctx, tagX, tagY, tagW, tagH, 4 * scale, '#C8B18E', 1);
    ctx.font = `800 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#6A5238';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('工位速报', tagX + tagW * 0.5, tickerY + tickerH * 0.5 + 0.5);

    // CADPA 12+ Compliance Badge (pure Canvas, zero DOM, clickable for full notice)
    const ageBadgeW = Math.round(54 * scale);
    const ageBadgeH = Math.round(19 * scale);
    const ageBadgeX = stage.x + stage.w - pad - ageBadgeW;
    const ageBadgeY = tickerY + (tickerH - ageBadgeH) * 0.5;
    const ageBadgeRect: Rect = { x: ageBadgeX, y: ageBadgeY, w: ageBadgeW, h: ageBadgeH };
    const agePressed = this.isPressed(core, 'lobby_age_rating');
    const ageLeftW = Math.round(24 * scale);
    const ageRad = Math.round(4 * scale);

    ctx.save();
    if (agePressed) ctx.translate(0, 1);
    this.fillRoundRect(ctx, ageBadgeX, ageBadgeY, ageBadgeW, ageBadgeH, ageRad, '#FFFFFF');
    // Left blue cap for CADPA 12+
    ctx.save();
    this.roundRectPath(ctx, ageBadgeX, ageBadgeY, ageBadgeW, ageBadgeH, ageRad);
    ctx.clip();
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(ageBadgeX, ageBadgeY, ageLeftW, ageBadgeH);
    ctx.restore();
    this.strokeRoundRect(ctx, ageBadgeX, ageBadgeY, ageBadgeW, ageBadgeH, ageRad, '#0284C7', 1.1);

    ctx.font = `900 ${this.fs(9.5, scale, 9)}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12+', ageBadgeX + ageLeftW * 0.5, ageBadgeY + ageBadgeH * 0.5 + 0.5);

    ctx.font = `700 ${this.fs(8.8, scale, 8.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#0369A1';
    ctx.fillText('适龄', ageBadgeX + ageLeftW + (ageBadgeW - ageLeftW) * 0.5, ageBadgeY + ageBadgeH * 0.5 + 0.5);
    ctx.restore();

    this.pushButton(core, 'lobby_age_rating', ageBadgeRect, () => {
      core.showToast(
        '适龄提示：本游戏适合年满12周岁及以上用户，纯文字休闲拆词对抗，请合理安排时间',
        '#0369A1',
        3.4,
        'shield'
      );
    });

    const topicTitle =
      core.lobbyMode === 'practice'
        ? '专项练习·独立关卡'
        : (core.workplaceTopics[core.currentTopicIndex]?.title ?? '今日话题');
    const tickerMsg = `【${topicTitle}】 · 最高 ${core.meta.bestScore.toLocaleString()}分 · 划切破盾`;
    const tickerAvailW = Math.max(60, ageBadgeX - (tagX + tagW + 14 * scale));
    ctx.font = `600 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = '#826B52';
    ctx.textAlign = 'left';
    ctx.fillText(
      this.truncateText(ctx, tickerMsg, tickerAvailW),
      tagX + tagW + 8 * scale,
      tickerY + tickerH * 0.5 + 0.5
    );
  }

  private drawLobbyMuteButton(ctx: CanvasRenderingContext2D, core: GameCore, rect: Rect, scale: number): void {
    const pressed = this.isPressed(core, 'lobby_mute');
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5 + (pressed ? 1.5 : 0);
    const r = Math.min(rect.w, rect.h) * 0.5;

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.12)';
    ctx.shadowBlur = 5 * scale;
    ctx.shadowOffsetY = 2 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FCF9F3';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#CDBB9D';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    this.drawSpeakerIcon(ctx, cx, cy, r * 1.02, core.meta.muted, '#6E563E');
    this.pushButton(core, 'lobby_mute', rect, () => core.toggleMute());
  }

  private drawLobbyBossMonitorCard(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    tabH: number,
    scale: number
  ): void {
    const bossInfo = core.getLobbyBossDisplay();
    const r = Math.round(13 * scale);
    const tabW = Math.round(116 * scale);

    // Back folder lip + peeking tilted document sheet with layered paper shadow
    const backLipX = rect.x + Math.round(tabW * 0.96);
    const backLipW = rect.w - Math.round(tabW * 0.96) - Math.round(10 * scale);
    const backLipY = rect.y - Math.round(7 * scale);
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.12)';
    ctx.shadowBlur = 5 * scale;
    ctx.shadowOffsetY = 2 * scale;
    this.fillRoundRect(ctx, backLipX, backLipY, backLipW, Math.round(22 * scale), 7 * scale, '#CBA978');
    ctx.restore();
    this.strokeRoundRect(ctx, backLipX, backLipY, backLipW, Math.round(22 * scale), 7 * scale, '#7C5C38', 1.5);

    ctx.save();
    ctx.translate(rect.x + Math.round(tabW * 1.15), rect.y - Math.round(8.5 * scale));
    ctx.rotate(0.032);
    const peekW = Math.round(rect.w * 0.44);
    ctx.shadowColor = 'rgba(74, 53, 32, 0.14)';
    ctx.shadowBlur = 4 * scale;
    ctx.shadowOffsetY = 1.5 * scale;
    ctx.fillStyle = '#F8F3E8';
    ctx.fillRect(0, 0, peekW, Math.round(20 * scale));
    ctx.restore();
    ctx.save();
    ctx.translate(rect.x + Math.round(tabW * 1.15), rect.y - Math.round(8.5 * scale));
    ctx.rotate(0.032);
    ctx.strokeStyle = '#A88E6C';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, peekW, Math.round(20 * scale));
    ctx.restore();

    // Soft ambient paper shadow + tactile Manila bottom lip
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.18)';
    ctx.shadowBlur = 10 * scale;
    ctx.shadowOffsetY = 5 * scale;
    ctx.translate(0, 3.5 * scale);
    this.drawManilaFolderPath(ctx, rect.x, rect.y, rect.w, rect.h, tabW, tabH, r);
    ctx.fillStyle = '#B5956A';
    ctx.fill();
    ctx.restore();

    // Main Manila Folder (#E5CCA2 -> #D7B887, crisp #7C5C38 border + inner bevel sheen)
    this.drawManilaFolderPath(ctx, rect.x, rect.y, rect.w, rect.h, tabW, tabH, r);
    const folderGrad = ctx.createLinearGradient(0, rect.y - tabH, 0, rect.y + rect.h);
    folderGrad.addColorStop(0, '#E6CEA4');
    folderGrad.addColorStop(1, '#D7B887');
    ctx.fillStyle = folderGrad;
    ctx.fill();
    ctx.strokeStyle = '#7C5C38';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Subtle top paper thickness rim highlight inside folder
    ctx.save();
    this.drawManilaFolderPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, tabW - 2, tabH - 1.5, r - 1);
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Folder header: Mac dots + 崔主管 · 监视实况
    const headerH = Math.round(23 * scale);
    const dotR = Math.round(4 * scale);
    const dotY = rect.y + headerH * 0.5;
    const dotColors = ['#E3645A', '#F4C44E', '#7BB661'];
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(rect.x + 15 * scale + i * 13 * scale, dotY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = dotColors[i];
      ctx.fill();
      ctx.strokeStyle = '#5A3E22';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    const monitorLabel = `${bossInfo.bossName} · 监视实况`;
    ctx.font = `700 ${this.fs(11, scale, 10.5)}px ${FONT_STACK}`;
    const labelW = ctx.measureText(monitorLabel).width;
    this.drawPinIcon(ctx, rect.x + rect.w - labelW - 20 * scale, dotY, 9.5 * scale, '#6A4C2E');
    ctx.fillStyle = '#5A3E22';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(monitorLabel, rect.x + rect.w - 11 * scale, dotY + 0.5);

    // Monitor Screen (#C2D2D8, 2px solid #6E5030, border-radius: 7px)
    const innerPad = Math.round(9 * scale);
    const innerRect: Rect = {
      x: rect.x + innerPad,
      y: rect.y + headerH,
      w: rect.w - innerPad * 2,
      h: rect.h - headerH - innerPad,
    };

    ctx.save();
    this.roundRectPath(ctx, innerRect.x, innerRect.y, innerRect.w, innerRect.h, 7 * scale);
    ctx.clip();

    // Office wall gradient (cool daylight on left window side -> slightly deeper office slate on right)
    const wallGrad = ctx.createLinearGradient(innerRect.x, innerRect.y, innerRect.x + innerRect.w, innerRect.y);
    wallGrad.addColorStop(0, '#CBD9DF');
    wallGrad.addColorStop(1, '#B8C9D0');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(innerRect.x, innerRect.y, innerRect.w, innerRect.h);
    ctx.strokeStyle = 'rgba(98, 120, 130, 0.16)';
    ctx.lineWidth = 1;
    for (let px = innerRect.x + Math.round(36 * scale); px < innerRect.x + innerRect.w; px += Math.round(44 * scale)) {
      ctx.beginPath();
      ctx.moveTo(px, innerRect.y);
      ctx.lineTo(px, innerRect.y + innerRect.h);
      ctx.stroke();
    }

    const deskH = Math.round(13 * scale);
    const deskY = innerRect.y + innerRect.h - deskH;

    // 1. Left Office Window: pale sky + city skyline + upper venetian blinds + sill
    const winW = Math.round(84 * scale);
    const winH = Math.round(Math.min(82 * scale, (deskY - innerRect.y) * 0.78));
    const winX = innerRect.x + Math.round(13 * scale);
    const winY = innerRect.y + Math.round(7 * scale);
    ctx.fillStyle = '#E1ECF0';
    ctx.fillRect(winX, winY, winW, winH);

    // City skyline silhouettes in lower window pane
    const buildings = [
      { ox: 0.06, w: 0.14, h: 0.36 },
      { ox: 0.22, w: 0.17, h: 0.52 },
      { ox: 0.42, w: 0.13, h: 0.30 },
      { ox: 0.58, w: 0.18, h: 0.46 },
      { ox: 0.78, w: 0.15, h: 0.34 },
    ];
    ctx.fillStyle = '#B4C7D0';
    for (const b of buildings) {
      const bh = winH * b.h;
      ctx.fillRect(winX + winW * b.ox, winY + winH - bh, winW * b.w, bh);
    }

    // Upper venetian blinds (~50% height)
    const blindsBottom = winY + Math.round(winH * 0.50);
    ctx.fillStyle = '#C9D9E0';
    ctx.fillRect(winX, winY, winW, blindsBottom - winY);
    ctx.fillStyle = '#ACBEC9';
    for (let by = winY + Math.round(5 * scale); by < blindsBottom; by += Math.round(5.5 * scale)) {
      ctx.fillRect(winX + 1, by, winW - 2, Math.max(1.5, 2 * scale));
    }
    ctx.fillStyle = '#9DB0BA';
    ctx.fillRect(winX - 1, winY - 1, winW + 2, Math.round(4 * scale));
    ctx.strokeStyle = '#758A94';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(winX, winY, winW, winH);
    this.fillRoundRect(ctx, winX - 4 * scale, winY + winH - 1, winW + 8 * scale, Math.round(5 * scale), 1.5 * scale, '#9BB0BA');
    this.strokeRoundRect(ctx, winX - 4 * scale, winY + winH - 1, winW + 8 * scale, Math.round(5 * scale), 1.5 * scale, '#6E828C', 1.2);

    // 2. Office Filing Cabinet & Colorful Vertical Binders behind the memo note
    const cabX = innerRect.x + Math.round(innerRect.w * 0.36);
    const cabW = innerRect.x + innerRect.w - cabX - Math.round(6 * scale);
    const cabH = Math.round(32 * scale);
    const cabY = deskY - cabH;
    ctx.fillStyle = '#97ACB6';
    ctx.fillRect(cabX, cabY, cabW, cabH);
    ctx.strokeStyle = '#627782';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(cabX, cabY, cabW, cabH);
    ctx.beginPath();
    ctx.moveTo(cabX + Math.round(cabW * 0.45), cabY);
    ctx.lineTo(cabX + Math.round(cabW * 0.45), deskY);
    ctx.stroke();

    // Tall shelf peeking at far right edge
    ctx.fillStyle = '#899FA9';
    ctx.fillRect(innerRect.x + innerRect.w - Math.round(18 * scale), innerRect.y + Math.round(12 * scale), Math.round(18 * scale), deskY - innerRect.y - Math.round(12 * scale));
    ctx.strokeRect(innerRect.x + innerRect.w - Math.round(18 * scale), innerRect.y + Math.round(12 * scale), Math.round(18 * scale), deskY - innerRect.y - Math.round(12 * scale));

    // 4 Colorful Vertical Binders sitting on cabinet between Boss and Memo Note
    const binderColors = ['#D66C57', '#6E9EC4', '#84AB7E', '#D9AA5C'];
    const binderW = Math.round(6.6 * scale);
    const binderH = Math.round(23 * scale);
    const binderStartX = cabX + Math.round(5 * scale);
    for (let i = 0; i < binderColors.length; i++) {
      const bx = binderStartX + i * (binderW + Math.round(1.5 * scale));
      const by = cabY - binderH;
      ctx.fillStyle = binderColors[i];
      ctx.fillRect(bx, by, binderW, binderH);
      ctx.strokeStyle = '#556873';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(bx, by, binderW, binderH);
      ctx.fillStyle = '#F3EFE6';
      ctx.fillRect(bx + 1.5 * scale, by + 3 * scale, binderW - 3 * scale, 4 * scale);
    }

    // 3. Office Desk along bottom FIRST so Boss torso tucks behind while coffee cup & slamming fist rest directly on the desk surface
    ctx.fillStyle = '#C89D6C';
    ctx.fillRect(innerRect.x, deskY, innerRect.w, deskH - Math.round(4 * scale));
    ctx.fillStyle = '#A57649';
    ctx.fillRect(innerRect.x, deskY + deskH - Math.round(4 * scale), innerRect.w, Math.round(4 * scale));
    ctx.strokeStyle = 'rgba(255, 245, 224, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerRect.x, deskY + 1.5);
    ctx.lineTo(innerRect.x + innerRect.w, deskY + 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#5A3E22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(innerRect.x, deskY);
    ctx.lineTo(innerRect.x + innerRect.w, deskY);
    ctx.stroke();

    // Small crumpled white paper scrap on far left of desk
    const scrapX = innerRect.x + Math.round(14 * scale);
    const scrapY = deskY + Math.round(1.5 * scale);
    ctx.beginPath();
    ctx.moveTo(scrapX, scrapY + 5 * scale);
    ctx.lineTo(scrapX + 6 * scale, scrapY - 2 * scale);
    ctx.lineTo(scrapX + 18 * scale, scrapY + 1 * scale);
    ctx.lineTo(scrapX + 14 * scale, scrapY + 7 * scale);
    ctx.lineTo(scrapX + 8 * scale, scrapY + 4 * scale);
    ctx.closePath();
    ctx.fillStyle = '#F4F0E6';
    ctx.fill();
    ctx.strokeStyle = '#62737D';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 4. Comic Boss grounded directly onto the desk surface (coffee cup & fist rest on desk top plane)
    const deskInset = Math.round(3.5 * scale);
    const bossDrawRect: Rect = {
      x: innerRect.x + Math.round(4 * scale),
      y: innerRect.y + Math.round(5 * scale),
      w: Math.round(innerRect.w * 0.43),
      h: deskY - innerRect.y + deskInset,
    };
    this.drawComicBoss(ctx, bossDrawRect, bossInfo.visualId, 'angry', core.totalTime, scale, deskInset);

    // 5. Right Torn-Bottom Ruled Memo Note (organic deckle tear + fluid cursive scribble)
    const noteW = Math.round(innerRect.w * 0.56);
    const noteH = Math.round((deskY - innerRect.y) * 0.79);
    const noteX = innerRect.x + innerRect.w - noteW - Math.round(10 * scale);
    const noteY = innerRect.y + Math.round(9 * scale) - Math.round(core.lobbyQuotePop * 4 * scale);

    // Peeking tilted backing paper corner behind left edge of note
    ctx.save();
    ctx.translate(noteX + 6 * scale, noteY + 17 * scale);
    ctx.rotate(-0.14);
    ctx.shadowColor = 'rgba(42, 31, 20, 0.14)';
    ctx.shadowBlur = 4 * scale;
    ctx.shadowOffsetY = 2 * scale;
    ctx.fillStyle = '#ECE6D8';
    ctx.fillRect(-10 * scale, 0, 18 * scale, 22 * scale);
    ctx.restore();
    ctx.save();
    ctx.translate(noteX + 6 * scale, noteY + 17 * scale);
    ctx.rotate(-0.14);
    ctx.strokeStyle = 'rgba(130, 112, 88, 0.40)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-10 * scale, 0, 18 * scale, 22 * scale);
    ctx.restore();

    // Irregular multi-scale deckle tear points (organic paper fibers + varied scallops)
    const decklePts: [number, number][] = [
      [1.0, 0.8],
      [0.97, 2.9],
      [0.935, 1.4],
      [0.895, 3.8],
      [0.86, 2.2],
      [0.825, 0.7],
      [0.79, 2.8],
      [0.75, 4.3],
      [0.71, 1.9],
      [0.675, 3.2],
      [0.64, 1.2],
      [0.60, 0.5],
      [0.56, 2.7],
      [0.525, 4.1],
      [0.485, 1.8],
      [0.445, 3.4],
      [0.41, 1.1],
      [0.37, 2.6],
      [0.33, 4.4],
      [0.29, 2.1],
      [0.255, 0.9],
      [0.215, 3.1],
      [0.175, 1.6],
      [0.14, 3.7],
      [0.10, 2.0],
      [0.065, 0.6],
      [0.03, 2.4],
      [0.0, 1.1],
    ];
    const drawOrganicTornNotePath = (ox: number, oy: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + noteW, oy);
      ctx.lineTo(ox + noteW, oy + noteH - 0.8 * scale);
      for (const [rx, dy] of decklePts) {
        ctx.lineTo(ox + noteW * rx, oy + noteH - dy * scale);
      }
      ctx.closePath();
    };

    // Real soft blurred paper drop shadow lifting the note off the background
    ctx.save();
    ctx.shadowColor = 'rgba(42, 31, 20, 0.24)';
    ctx.shadowBlur = 7.5 * scale;
    ctx.shadowOffsetX = 1.5 * scale;
    ctx.shadowOffsetY = 3.5 * scale;
    drawOrganicTornNotePath(noteX, noteY);
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(176, 158, 132, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle soft paper edge highlight along left/top
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(noteX + 0.8, noteY + noteH - 3 * scale);
    ctx.lineTo(noteX + 0.8, noteY + 0.8);
    ctx.lineTo(noteX + noteW - 0.8, noteY + 0.8);
    ctx.stroke();

    // Ruled lines (#E4DDD0) + subtle left vertical margin rule
    ctx.strokeStyle = '#E4DDD0';
    ctx.lineWidth = 1;
    for (let ly = noteY + Math.round(22 * scale); ly < noteY + noteH - Math.round(7 * scale); ly += Math.round(15.5 * scale)) {
      ctx.beginPath();
      ctx.moveTo(noteX + 8 * scale, ly);
      ctx.lineTo(noteX + noteW - 8 * scale, ly);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(208, 108, 96, 0.15)';
    ctx.beginPath();
    ctx.moveTo(noteX + 6.5 * scale, noteY + 4 * scale);
    ctx.lineTo(noteX + 6.5 * scale, noteY + noteH - 5 * scale);
    ctx.stroke();

    // Serrated translucent washi tape at top
    const tapeW = Math.min(core.layout.stage.w * 0.11, 40 * scale);
    const tapeH = 10 * scale;
    ctx.save();
    ctx.translate(noteX + noteW * 0.52, noteY - 1 * scale);
    ctx.rotate(-0.025);
    ctx.beginPath();
    ctx.moveTo(-tapeW * 0.5, -tapeH * 0.5);
    ctx.lineTo(tapeW * 0.5, -tapeH * 0.5);
    ctx.lineTo(tapeW * 0.47, -tapeH * 0.15);
    ctx.lineTo(tapeW * 0.51, tapeH * 0.18);
    ctx.lineTo(tapeW * 0.48, tapeH * 0.5);
    ctx.lineTo(-tapeW * 0.49, tapeH * 0.5);
    ctx.lineTo(-tapeW * 0.46, tapeH * 0.15);
    ctx.lineTo(-tapeW * 0.51, -tapeH * 0.18);
    ctx.closePath();
    ctx.fillStyle = 'rgba(229, 217, 191, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(166, 145, 114, 0.25)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();

    // Red-brown header tag (`崔主管 · 派活预告`)
    const tagStr = `${bossInfo.bossName} · 派活预告`;
    ctx.font = `800 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = '#B44335';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(tagStr, noteX + 10 * scale, noteY + 6.5 * scale);
    ctx.strokeStyle = '#DF9E94';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(noteX + 10 * scale, noteY + 20 * scale);
    ctx.lineTo(noteX + noteW - 10 * scale, noteY + 20 * scale);
    ctx.stroke();

    // Bold dark quote text
    ctx.font = `800 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#2E1F12';
    const quoteLines = this.wrapTextLines(ctx, bossInfo.quote, noteW - 20 * scale, 3);
    for (let i = 0; i < quoteLines.length; i++) {
      ctx.fillText(quoteLines[i], noteX + 10 * scale, noteY + 23.5 * scale + i * 15 * scale);
    }

    // Fluid cursive ink underline flourish & handwritten signature inside note
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const flX = noteX + noteW * 0.36;
    const flY = noteY + noteH * 0.60;
    ctx.strokeStyle = 'rgba(62, 43, 25, 0.56)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(flX, flY + 1.5 * scale);
    ctx.bezierCurveTo(flX + 12 * scale, flY - 2.2 * scale, flX + 26 * scale, flY - 2.6 * scale, flX + 38 * scale, flY - 0.8 * scale);
    ctx.bezierCurveTo(flX + 28 * scale, flY + 1.2 * scale, flX + 18 * scale, flY + 2.4 * scale, flX + 46 * scale, flY + 1.6 * scale);
    ctx.stroke();

    // Fluid cursive Boss signature at bottom-right
    const sigX = noteX + noteW - Math.round(44 * scale);
    const sigY = noteY + noteH - Math.round(12 * scale);
    ctx.strokeStyle = 'rgba(54, 36, 20, 0.70)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(sigX, sigY + 1 * scale);
    ctx.bezierCurveTo(sigX + 4 * scale, sigY - 6 * scale, sigX + 10 * scale, sigY - 5 * scale, sigX + 9 * scale, sigY + 1.5 * scale);
    ctx.bezierCurveTo(sigX + 8.5 * scale, sigY + 4.5 * scale, sigX + 14 * scale, sigY - 4.5 * scale, sigX + 18 * scale, sigY - 2 * scale);
    ctx.bezierCurveTo(sigX + 20 * scale, sigY + 2.5 * scale, sigX + 25 * scale, sigY - 5 * scale, sigX + 32 * scale, sigY - 0.5 * scale);
    ctx.stroke();

    ctx.restore();
    this.strokeRoundRect(ctx, innerRect.x, innerRect.y, innerRect.w, innerRect.h, 7 * scale, '#6E5030', 2);
  }

  private drawLobbyModeAndDifficultyCard(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    tabH: number,
    scale: number
  ): void {
    const r = Math.round(13 * scale);
    const tabW = Math.round(114 * scale);
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;

    // Stacked tilted kraft backing sheets with soft layered paper drop shadows
    ctx.save();
    ctx.translate(cx, cy + 5.5 * scale);
    ctx.rotate(-0.024);
    ctx.shadowColor = 'rgba(74, 53, 32, 0.15)';
    ctx.shadowBlur = 9 * scale;
    ctx.shadowOffsetY = 3.5 * scale;
    this.fillRoundRect(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, r, '#D9BD8E');
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy + 5.5 * scale);
    ctx.rotate(-0.024);
    this.strokeRoundRect(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, r, '#8C6D46', 1.4);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy + 3 * scale);
    ctx.rotate(0.016);
    ctx.shadowColor = 'rgba(74, 53, 32, 0.12)';
    ctx.shadowBlur = 6 * scale;
    ctx.shadowOffsetY = 2.5 * scale;
    this.fillRoundRect(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, r, '#EFE1C7');
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy + 3 * scale);
    ctx.rotate(0.016);
    this.strokeRoundRect(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, r, '#A18259', 1.3);
    ctx.restore();

    // Main creamy-white folder card with real shadow lift (#FCF9F2, 1.9px solid #8C6D46)
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.16)';
    ctx.shadowBlur = 11 * scale;
    ctx.shadowOffsetY = 4.5 * scale;
    this.drawManilaFolderPath(ctx, rect.x, rect.y, rect.w, rect.h, tabW, tabH, r);
    ctx.fillStyle = '#FCF9F2';
    ctx.fill();
    ctx.restore();

    this.drawManilaFolderPath(ctx, rect.x, rect.y, rect.w, rect.h, tabW, tabH, r);
    ctx.strokeStyle = '#8C6D46';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Inner bright paper bevel edge
    ctx.save();
    this.drawManilaFolderPath(ctx, rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3, tabW - 2, tabH - 1.5, r - 1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // Punched binder eyelet hole inside inset tab with subtle inner crescent depth
    const holeX = rect.x + Math.round(29 * scale);
    const holeY = rect.y - tabH * 0.48;
    ctx.beginPath();
    ctx.arc(holeX, holeY, 4.6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#E8D6B5';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(holeX, holeY + 0.7 * scale, 3.7 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#DFC498';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(holeX, holeY, 4.2 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = '#8C6D46';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const isPractice = core.lobbyMode === 'practice';
    const topic = core.workplaceTopics[core.currentTopicIndex] ?? core.workplaceTopics[0];
    const padX = Math.round(16 * scale);
    const vs = Math.min(scale * 1.06, rect.h / 170);

    // Header Row: Left Title, Right Pill Button (.btn-switch #4D82A8)
    const toggleW = Math.round(84 * scale);
    const toggleH = Math.round(25 * scale);
    const toggleRect: Rect = {
      x: rect.x + rect.w - padX - toggleW,
      y: rect.y + Math.round(14 * vs),
      w: toggleW,
      h: toggleH,
    };
    const pressedToggle = this.isPressed(core, 'lobby_mode_toggle');
    const ty = toggleRect.y + (pressedToggle ? 1.5 : 0);
    const pillRad = toggleH * 0.5;
    this.fillRoundRect(ctx, toggleRect.x, ty + 2 * scale, toggleRect.w, toggleRect.h, pillRad, '#355D7A');
    this.fillRoundRect(ctx, toggleRect.x, ty, toggleRect.w, toggleRect.h, pillRad, '#4D82A8');
    this.strokeRoundRect(ctx, toggleRect.x, ty, toggleRect.w, toggleRect.h, pillRad, '#355D7A', 1.3);

    this.drawVectorIcon(ctx, 'sparkle', toggleRect.x + 12.5 * scale, ty + toggleH * 0.5, 8.5 * scale, '#FFFFFF');
    ctx.font = `700 ${this.fs(11, scale, 10.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isPractice ? '切回话题' : '切换练习',
      toggleRect.x + toggleW * 0.5 + 4.5 * scale,
      ty + toggleH * 0.5 + 0.5
    );
    this.pushButton(core, 'lobby_mode_toggle', toggleRect, () => core.toggleLobbyMode());

    // Header Title (prominent 900 card heading)
    const headerY = rect.y + Math.round(26.5 * vs);
    if (isPractice) {
      this.drawComicShieldIcon(ctx, rect.x + padX + 8 * scale, headerY, 16 * scale);
    } else {
      this.drawComicFlameIcon(ctx, rect.x + padX + 8 * scale, headerY, 16.5 * scale);
    }
    const dateShort = core.dailyDateKey ? core.dailyDateKey.slice(5) : '';
    const headerStr = isPractice
      ? '练习模式 · 无话题干扰'
      : `今日话题(${dateShort}) · ${topic.title}`;
    ctx.font = `900 ${this.fs(14.5, scale, 12.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#3B2818';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      this.truncateText(ctx, headerStr, toggleRect.x - rect.x - padX - 24 * scale),
      rect.x + padX + 19 * scale,
      headerY + 0.5
    );

    // Subtitle (clear typographic hierarchy step-down + roomy line spacing)
    const subY = headerY + Math.round(22 * vs);
    const subStr = isPractice
      ? core.difficulty === 'easy'
        ? '轻松为固定新手教学关 · 标准/困难为固定高难特训'
        : '固定纯享练习题库 · 不受每日话题词条与规则干扰'
      : topic.subtitle;
    ctx.font = `600 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = '#7D664E';
    ctx.fillText(this.truncateText(ctx, subStr, rect.w - padX * 2), rect.x + padX, subY);

    // Star Goal Highlight Strip / Journal Sticky-Note Switch Hint (locked slot height -> zero layout shift)
    const goalY = subY + Math.round(14 * vs);
    const goalH = Math.round(20 * vs);
    const bestStars = core.getBestStars(core.difficulty);
    const streak = core.getActiveDailyStreak();
    const diffGoalText =
      core.difficulty === 'easy'
        ? `轻松三星: 破完2盾 + 全程零话柄 (${bestStars}/3星)`
        : core.difficulty === 'hell'
        ? `困难三星: 破完5盾 + 拿S + 5连击 (${bestStars}/3星)`
        : `标准三星: 破完4盾 + 拿S + 4连击 (${bestStars}/3星)`;
    const goalSummary = !isPractice && streak > 0 ? `${diffGoalText} · 连胜${streak}天` : diffGoalText;

    const hintActive =
      core.toastTimer > 0 &&
      Boolean(core.toastText) &&
      !core.showQuoteWallModal &&
      !core.selectedPosterQuote &&
      !core.adSession;
    const enterEase = 1 - Math.pow(1 - Math.min(1, this.lobbyHintEnterProgress), 3);
    const exitAlpha = core.toastTimer < 0.35 ? Math.max(0, core.toastTimer / 0.35) : 1;
    const hintAlpha = hintActive ? Math.max(0, Math.min(1, enterEase * exitAlpha)) : 0;

    // Steady-state quiet parchment star-goal tag
    if (hintAlpha < 0.98) {
      ctx.save();
      ctx.globalAlpha = 1 - hintAlpha * 0.92;
      ctx.font = `700 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
      const goalW = Math.min(rect.w - padX * 2, ctx.measureText(goalSummary).width + 16 * scale);
      this.fillRoundRect(ctx, rect.x + padX, goalY, goalW, goalH, 4.5 * scale, '#F8ECC8');
      this.strokeRoundRect(ctx, rect.x + padX, goalY, goalW, goalH, 4.5 * scale, 'rgba(205, 178, 120, 0.65)', 1);
      ctx.fillStyle = '#735B40';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.truncateText(ctx, goalSummary, goalW - 12 * scale), rect.x + padX + 8 * scale, goalY + goalH * 0.5 + 0.5);
      ctx.restore();
    }

    // Three Pastel Difficulty Cards geometry with spacious breathing padding
    const diffTopY = goalY + goalH + Math.round(15 * vs);
    const diffH = Math.min(Math.round(56 * vs), Math.max(Math.round(44 * vs), rect.y + rect.h - diffTopY - Math.round(15 * vs)));
    const diffGap = Math.round(11 * scale);
    const diffW = Math.floor((rect.w - padX * 2 - diffGap * 2) / 3);
    const activeDiffIdx = core.difficulty === 'easy' ? 0 : core.difficulty === 'hell' ? 2 : 1;
    const activeCardCenterX = rect.x + padX + activeDiffIdx * (diffW + diffGap) + diffW * 0.5;

    // Active difficulty/mode switch sticky-note tag right above the 3 difficulty cards (never touches Hero Title!)
    if (hintAlpha > 0.01) {
      const notePalette =
        core.toastColor === '#38BDF8'
          ? { paper: '#EEF6FB', border: '#8EBAD0', accent: '#4E94B8', titleInk: '#1F4D66', bodyInk: '#4A6E82' }
          : core.toastColor === '#F43F5E'
          ? { paper: '#FDF0F1', border: '#CFA0A5', accent: '#C85B66', titleInk: '#6B242C', bodyInk: '#864E54' }
          : core.toastColor === '#10B981'
          ? { paper: '#EEF7F1', border: '#8FB89E', accent: '#4B946B', titleInk: '#215237', bodyInk: '#486E58' }
          : { paper: '#FDF6DF', border: '#CCAF6E', accent: '#D19334', titleInk: '#573B18', bodyInk: '#7A5E3B' };

      const rawHint = core.toastText;
      const colonIdx = rawHint.indexOf('：');
      const hasSplit = colonIdx > 0 && colonIdx < rawHint.length - 1;
      const prefixTxt = hasSplit ? rawHint.slice(0, colonIdx + 1) : '';
      const bodyTxt = hasSplit ? rawHint.slice(colonIdx + 1) : rawHint;

      const fontPx = this.fs(10.2, scale, 9.5);
      const maxTagW = rect.w - padX * 2;
      const iconPadL = 22 * scale;
      const padR = 11 * scale;
      ctx.font = `800 ${fontPx}px ${FONT_STACK}`;
      const prefixW = prefixTxt ? ctx.measureText(prefixTxt).width : 0;
      ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
      const bodyW = ctx.measureText(bodyTxt).width;
      const tagW = Math.min(maxTagW, Math.max(Math.round(136 * scale), iconPadL + prefixW + bodyW + padR));
      const tagH = goalH + Math.round(2 * scale);
      const tagX = rect.x + padX;
      const tagY = goalY - Math.round(1 * scale) - (1 - enterEase) * 2.5 * scale;
      const tagRad = 5 * scale;

      ctx.save();
      ctx.globalAlpha = hintAlpha;
      ctx.shadowColor = 'rgba(74, 53, 32, 0.14)';
      ctx.shadowBlur = 5 * scale;
      ctx.shadowOffsetY = 2 * scale;
      this.fillRoundRect(ctx, tagX, tagY, tagW, tagH, tagRad, notePalette.paper);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = hintAlpha;
      this.strokeRoundRect(ctx, tagX, tagY, tagW, tagH, tagRad, notePalette.border, 1.15);

      // Left kraft bookmark stripe
      this.fillRoundRect(ctx, tagX + 1.5 * scale, tagY + 3 * scale, 3 * scale, tagH - 6 * scale, 1.5 * scale, notePalette.accent);

      // Subtle translucent masking-tape micro-tab on top-right of sticky tag
      ctx.save();
      ctx.translate(tagX + tagW - 11 * scale, tagY);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(229, 217, 191, 0.82)';
      ctx.fillRect(-7 * scale, -2.5 * scale, 14 * scale, 4.5 * scale);
      ctx.restore();

      // Tiny downward paper notch pointing cleanly toward the selected difficulty card
      const isDiffHint = rawHint.includes('轻松') || rawHint.includes('标准') || rawHint.includes('困难');
      if (isDiffHint) {
        const notchX = Math.max(tagX + 14 * scale, Math.min(tagX + tagW - 14 * scale, activeCardCenterX));
        const notchY = tagY + tagH;
        ctx.beginPath();
        ctx.moveTo(notchX - 4 * scale, notchY - 1.2);
        ctx.lineTo(notchX, notchY + 3.8 * scale);
        ctx.lineTo(notchX + 4 * scale, notchY - 1.2);
        ctx.closePath();
        ctx.fillStyle = notePalette.paper;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(notchX - 4 * scale, notchY);
        ctx.lineTo(notchX, notchY + 3.8 * scale);
        ctx.lineTo(notchX + 4 * scale, notchY);
        ctx.strokeStyle = notePalette.border;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Vector icon + two-tier journal typography
      this.drawVectorIcon(
        ctx,
        core.toastIcon || 'sparkle',
        tagX + 12.5 * scale,
        tagY + tagH * 0.5,
        9.5 * scale,
        notePalette.accent
      );

      const textStartX = tagX + iconPadL;
      const availTextW = tagW - iconPadL - padR;
      const textMidY = tagY + tagH * 0.5 + 0.5;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      if (hasSplit && prefixW < availTextW * 0.65) {
        ctx.font = `800 ${fontPx}px ${FONT_STACK}`;
        ctx.fillStyle = notePalette.titleInk;
        ctx.fillText(prefixTxt, textStartX, textMidY);
        ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
        ctx.fillStyle = notePalette.bodyInk;
        ctx.fillText(
          this.truncateText(ctx, bodyTxt, availTextW - prefixW),
          textStartX + prefixW,
          textMidY
        );
      } else {
        ctx.font = `700 ${fontPx}px ${FONT_STACK}`;
        ctx.fillStyle = notePalette.titleInk;
        ctx.fillText(this.truncateText(ctx, rawHint, availTextW), textStartX, textMidY);
      }
      ctx.restore();
    }

    const diffDefs: {
      key: 'easy' | 'normal' | 'hell';
      id: string;
      label: string;
      sub: string;
      bgNormal: string;
      bgSelected: string;
      borderNormal: string;
      borderSelected: string;
      inkNormal: string;
      inkSelected: string;
      subNormal: string;
      subSelected: string;
    }[] = [
      {
        key: 'easy',
        id: 'lobby_diff_easy',
        label: '轻松',
        sub: isPractice ? '新手教学 · 2盾' : '60s · 2盾 · 冲3星',
        bgNormal: '#EDF6FA',
        bgSelected: '#CFE8F4',
        borderNormal: '#B0D0E2',
        borderSelected: '#2B5B70',
        inkNormal: '#3A6B84',
        inkSelected: '#1B4355',
        subNormal: '#6C90A3',
        subSelected: '#2E5B70',
      },
      {
        key: 'normal',
        id: 'lobby_diff_normal',
        label: '标准',
        sub: '120s · 4盾 · 冲3星',
        bgNormal: '#FEF8DF',
        bgSelected: '#FFD85E',
        borderNormal: '#E4CE88',
        borderSelected: '#4A3520',
        inkNormal: '#6B5035',
        inkSelected: '#3B2818',
        subNormal: '#8E7558',
        subSelected: '#6B4E26',
      },
      {
        key: 'hell',
        id: 'lobby_diff_hell',
        label: '困难',
        sub: '180s · 5盾 · 冲3星',
        bgNormal: '#FDEEF0',
        bgSelected: '#F7C6CB',
        borderNormal: '#E7B1B7',
        borderSelected: '#8A3B42',
        inkNormal: '#8F4850',
        inkSelected: '#69242B',
        subNormal: '#AD7278',
        subSelected: '#7B363D',
      },
    ];

    const diffPopEase = this.diffHighlightProgress < 1 ? Math.sin(this.diffHighlightProgress * Math.PI) : 0;

    for (let i = 0; i < diffDefs.length; i++) {
      const def = diffDefs[i];
      const dx = rect.x + padX + i * (diffW + diffGap);
      const dRect: Rect = { x: dx, y: diffTopY, w: diffW, h: diffH };
      const selected = core.difficulty === def.key;
      const pressed = this.isPressed(core, def.id);
      const yOff = pressed ? 2 : selected ? -1.5 * scale * diffPopEase : 0;
      const cardPopScale = selected && !pressed ? 1 + 0.022 * diffPopEase : 1;

      ctx.save();
      if (cardPopScale !== 1) {
        const dcx = dRect.x + dRect.w * 0.5;
        const dcy = dRect.y + dRect.h * 0.5;
        ctx.translate(dcx, dcy);
        ctx.scale(cardPopScale, cardPopScale);
        ctx.translate(-dcx, -dcy);
      }

      ctx.save();
      if (selected) {
        ctx.shadowColor = diffPopEase > 0.05 ? 'rgba(74, 53, 32, 0.22)' : 'rgba(74, 53, 32, 0.16)';
        ctx.shadowBlur = (5 + diffPopEase * 4) * scale;
        ctx.shadowOffsetY = 2.5 * scale;
        this.fillRoundRect(ctx, dRect.x, dRect.y + 3 * scale, dRect.w, dRect.h, 9 * scale, def.borderSelected);
      } else {
        ctx.shadowColor = 'rgba(74, 53, 32, 0.08)';
        ctx.shadowBlur = 4 * scale;
        ctx.shadowOffsetY = 1.5 * scale;
        this.fillRoundRect(ctx, dRect.x, dRect.y + 1.5 * scale, dRect.w, dRect.h, 9 * scale, 'rgba(180, 158, 128, 0.25)');
      }
      ctx.restore();

      this.fillRoundRect(
        ctx,
        dRect.x,
        dRect.y + yOff,
        dRect.w,
        dRect.h,
        9 * scale,
        selected ? def.bgSelected : def.bgNormal
      );
      this.strokeRoundRect(
        ctx,
        dRect.x,
        dRect.y + yOff,
        dRect.w,
        dRect.h,
        9 * scale,
        selected ? def.borderSelected : def.borderNormal,
        selected ? 2.1 : 1.3
      );

      if (selected) {
        ctx.beginPath();
        ctx.arc(dRect.x + 8.5 * scale, dRect.y + yOff + 8.5 * scale, 2.7 * scale, 0, Math.PI * 2);
        ctx.fillStyle = def.borderSelected;
        ctx.fill();
      }
      const stars = core.getBestStars(def.key);
      if (stars > 0 && selected) {
        for (let s = 0; s < stars; s++) {
          this.drawStarIcon(
            ctx,
            dRect.x + dRect.w - (8.5 + s * 8) * scale,
            dRect.y + yOff + 9 * scale,
            3.4 * scale,
            '#B58222'
          );
        }
      }

      ctx.font = `900 ${this.fs(15, scale, 13)}px ${FONT_STACK}`;
      ctx.fillStyle = selected ? def.inkSelected : def.inkNormal;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.label, dRect.x + dRect.w * 0.5, dRect.y + yOff + dRect.h * 0.38);

      ctx.font = `600 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
      ctx.fillStyle = selected ? def.subSelected : def.subNormal;
      ctx.fillText(
        this.truncateText(ctx, def.sub, dRect.w - 8 * scale),
        dRect.x + dRect.w * 0.5,
        dRect.y + yOff + dRect.h * 0.72
      );
      ctx.restore();

      this.pushButton(core, def.id, dRect, () => core.setDifficulty(def.key));
    }
  }

  private drawLobbyStartButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    scale: number
  ): void {
    const pressed = this.isPressed(core, 'lobby_start');
    const yOff = pressed ? 3.5 * scale : 0;
    const rad = Math.round(15 * scale);

    // Ambient hero glow shadow + solid chunky 3D bottom lip (#9E1F2B)
    ctx.save();
    ctx.shadowColor = 'rgba(130, 22, 34, 0.28)';
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 5 * scale;
    this.fillRoundRect(ctx, rect.x, rect.y + 5.5 * scale, rect.w, rect.h, rad, '#9E1F2B');
    ctx.restore();

    // Rich crimson vertical gradient + crisp dark espresso outline
    const btnGrad = ctx.createLinearGradient(0, rect.y + yOff, 0, rect.y + yOff + rect.h);
    btnGrad.addColorStop(0, '#F24957');
    btnGrad.addColorStop(1, '#DC2D3C');
    this.fillRoundRect(ctx, rect.x, rect.y + yOff, rect.w, rect.h, rad, btnGrad);
    this.strokeRoundRect(ctx, rect.x, rect.y + yOff, rect.w, rect.h, rad, '#4A3520', 2.4);

    // Top inner specular rim highlight
    this.strokeRoundRect(
      ctx,
      rect.x + 2.5 * scale,
      rect.y + yOff + 2.5 * scale,
      rect.w - 5 * scale,
      rect.h - 5 * scale,
      rad - 2 * scale,
      'rgba(255, 255, 255, 0.34)',
      1.4
    );

    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + yOff + rect.h * 0.5;
    const isEasyPractice = core.lobbyMode === 'practice' && core.difficulty === 'easy';
    const label = isEasyPractice ? '开始教学！！' : '开怼！！';

    ctx.font = `900 ${this.fs(25, scale, 20)}px ${FONT_STACK}`;
    const txtW = ctx.measureText(label).width;
    const iconX = cx - txtW * 0.5 - 15 * scale;
    this.drawComicBurstIcon(ctx, iconX, cy, 22 * scale);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4A3520';
    ctx.fillText(label, cx + 11 * scale, cy + 2.4 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx + 11 * scale, cy + 0.5);

    this.pushButton(core, 'lobby_start', rect, () => core.startNewMatch());
  }

  private drawLobbyQuoteWallBar(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect,
    scale: number
  ): void {
    const pressed = this.isPressed(core, 'lobby_quote_wall');
    const yOff = pressed ? 1.5 : 0;
    const rad = Math.round(11 * scale);

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.13)';
    ctx.shadowBlur = 7 * scale;
    ctx.shadowOffsetY = 3 * scale;
    this.fillRoundRect(ctx, rect.x, rect.y + 2.5 * scale, rect.w, rect.h, rad, '#D4BE9B');
    ctx.restore();

    this.fillRoundRect(ctx, rect.x, rect.y + yOff, rect.w, rect.h, rad, '#F3E7CE');
    this.strokeRoundRect(ctx, rect.x, rect.y + yOff, rect.w, rect.h, rad, '#A58B65', 1.5);

    const cy = rect.y + yOff + rect.h * 0.5;
    this.drawVectorIcon(ctx, 'sparkle', rect.x + 17 * scale, cy, 12 * scale, '#E5A93B');
    ctx.font = `900 ${this.fs(13, scale, 11.2)}px ${FONT_STACK}`;
    ctx.fillStyle = '#4A3520';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleStr = '职场爆梗手账';
    ctx.fillText(titleStr, rect.x + 31 * scale, cy + 0.5);
    const titleW = ctx.measureText(titleStr).width;

    const bossProg = core.getBossArchiveProgress();
    const hwProg = core.getHotwordCodexProgress();
    const savedCount = core.meta.quoteWall?.length ?? 0;
    const badgeText = savedCount > 0 ? `${savedCount}金句` : '范例3条';
    ctx.font = `800 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
    const badgeW = Math.max(Math.round(44 * scale), ctx.measureText(badgeText).width + 14 * scale);
    const badgeH = Math.round(20 * scale);
    const badgeX = rect.x + rect.w - badgeW - 10 * scale;
    const badgeY = cy - badgeH * 0.5;
    this.fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6.5 * scale, '#EE9E2E');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, badgeX + badgeW * 0.5, cy + 0.5);

    // Compact live Boss + Hotword collection progress text in the middle
    const progLeft = rect.x + 31 * scale + titleW + 8 * scale;
    const progMaxW = badgeX - progLeft - 8 * scale;
    if (progMaxW > 40 * scale) {
      ctx.font = `700 ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
      ctx.fillStyle = '#856946';
      ctx.textAlign = 'left';
      const progStr = `老板${bossProg.unlocked}/${bossProg.total} · 热词${hwProg.unlocked}/${hwProg.total}`;
      ctx.fillText(this.truncateText(ctx, progStr, progMaxW), progLeft, cy + 0.5);
    }

    this.pushButton(core, 'lobby_quote_wall', rect, () => core.toggleQuoteWall());
  }

  // =========================================================================
  // BATTLE TOP ZONE: Daytime Office + Boss + Cyan Shield + Speech Note
  // =========================================================================
  private getWeaknessPalette(kind: GameCore['bossWeaknessKind']): {
    bg: string;
    border: string;
    ink: string;
    accent: string;
    icon: VectorIconKind;
  } {
    switch (kind) {
      case 'blame':
        return { bg: '#FFF1F2', border: '#FB7185', ink: '#BE123C', accent: '#E11D48', icon: 'shield' };
      case 'retort':
        return { bg: '#F5F3FF', border: '#A78BFA', ink: '#6D28D9', accent: '#7C3AED', icon: 'bolt' };
      case 'madness':
        return { bg: '#FFFBEB', border: '#F59E0B', ink: '#B45309', accent: '#D97706', icon: 'burst' };
      case 'slacker':
        return { bg: '#F0F9FF', border: '#38BDF8', ink: '#0369A1', accent: '#0284C7', icon: 'coffee' };
    }
  }

  private drawTopZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { topZoneRect, timerStripRect, bossShieldBarRect, scale, stage } = core.layout;
    const deskApronH = Math.round(16 * scale);
    const deskTopY = topZoneRect.y + topZoneRect.h - deskApronH;
    const hudBandBotY = bossShieldBarRect.y + bossShieldBarRect.h + Math.round(5 * scale);

    // 1. Warm Daytime Office Wall (strictly clipped below HUD shelf and above Desk Apron — zero edge bleed)
    ctx.fillStyle = COLORS.officeWall;
    ctx.fillRect(topZoneRect.x, topZoneRect.y, topZoneRect.w, topZoneRect.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(topZoneRect.x, hudBandBotY, topZoneRect.w, Math.max(1, deskTopY - hudBandBotY));
    ctx.clip();

    // Subtle vertical wallpaper stripes + warm daylight gradient
    const wallGrad = ctx.createLinearGradient(0, hudBandBotY, 0, deskTopY);
    wallGrad.addColorStop(0, '#F5EFE3');
    wallGrad.addColorStop(1, '#ECE2CE');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(topZoneRect.x, hudBandBotY, topZoneRect.w, Math.max(1, deskTopY - hudBandBotY));

    ctx.fillStyle = 'rgba(168, 144, 108, 0.14)';
    for (let sx = topZoneRect.x + Math.round(16 * scale); sx < topZoneRect.x + topZoneRect.w; sx += Math.round(28 * scale)) {
      ctx.fillRect(sx, hudBandBotY, 1.2, Math.max(1, deskTopY - hudBandBotY));
    }

    // Soft Sky-Blue Window framed cleanly behind Boss (never clips behind Shield Bar)
    const winX = topZoneRect.x + Math.round(14 * scale);
    const winY = hudBandBotY + Math.round(4 * scale);
    const winW = Math.round(topZoneRect.w * 0.25);
    const winH = Math.max(24, deskTopY - winY - Math.round(6 * scale));
    const winGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
    winGrad.addColorStop(0, '#CBEBFD');
    winGrad.addColorStop(1, '#E0F4FE');
    this.fillRoundRect(ctx, winX, winY, winW, winH, 5 * scale, winGrad);
    this.strokeRoundRect(ctx, winX, winY, winW, winH, 5 * scale, '#B4A48C', 1.25);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 1.1;
    for (let by = winY + 8 * scale; by < winY + winH - 3; by += Math.round(7.5 * scale)) {
      ctx.beginPath();
      ctx.moveTo(winX + 2.5, by);
      ctx.lineTo(winX + winW - 2.5, by);
      ctx.stroke();
    }

    // Subdued Cubicle Corkboard Partition behind Speech Bubble (inset softly so corners never clash with bubble)
    const partW = Math.round(topZoneRect.w * 0.48);
    const partX = topZoneRect.x + topZoneRect.w - partW - Math.round(10 * scale);
    const partY = hudBandBotY + Math.round(8 * scale);
    const partH = Math.max(14, deskTopY - partY + Math.round(4 * scale));
    this.fillRoundRect(ctx, partX, partY, partW, partH, 7 * scale, '#E7DAC2');
    this.strokeRoundRect(ctx, partX, partY, partW, partH, 7 * scale, '#CEBDA0', 1.1);
    ctx.restore();

    // Top Utility Header Shelf covering Row 1 + Row 2 cleanly as one cohesive journal header band
    const headerBandH = Math.max(0, hudBandBotY - topZoneRect.y);
    const shelfGrad = ctx.createLinearGradient(0, topZoneRect.y, 0, hudBandBotY);
    shelfGrad.addColorStop(0, '#F8F2E6');
    shelfGrad.addColorStop(1, '#F1E8D7');
    ctx.fillStyle = shelfGrad;
    ctx.fillRect(topZoneRect.x, topZoneRect.y, topZoneRect.w, headerBandH);
    ctx.fillStyle = 'rgba(140, 109, 70, 0.22)';
    ctx.fillRect(topZoneRect.x, hudBandBotY - 1, topZoneRect.w, 1);

    // 2. Row 1 Utility Buttons (Both placed top-left so WeChat top-right capsule is 100% clear!)
    const pad = Math.round(10 * scale);
    const btnSz = timerStripRect.h;
    const pauseRect: Rect = { x: stage.x + pad, y: timerStripRect.y, w: btnSz, h: btnSz };
    const muteRect: Rect = { x: pauseRect.x + btnSz + Math.round(6 * scale), y: timerStripRect.y, w: btnSz, h: btnSz };

    this.drawMiniCircleButton(ctx, core, 'btn_pause', pauseRect, 'pause', () => core.togglePause());
    this.drawMiniCircleButton(ctx, core, 'btn_mute', muteRect, 'mute', () => core.toggleMute());

    // Shift timer strip slightly right if needed so it never touches muteRect
    const minTimerX = muteRect.x + btnSz + Math.round(8 * scale);
    const adjustedTimerRect: Rect = {
      ...timerStripRect,
      x: Math.max(minTimerX, timerStripRect.x),
      w: Math.min(timerStripRect.w, stage.x + stage.w - pad - Math.max(minTimerX, timerStripRect.x)),
    };
    this.drawTopStrip(ctx, core, adjustedTimerRect);

    // 3. Row 2: Boss Shield Bar
    this.drawBossShieldBar(ctx, core);

    // 4. Row 3: Q-version Boss + Speech Note (clipped cleanly above desk apron so Boss sits behind the desk)
    ctx.save();
    ctx.beginPath();
    ctx.rect(topZoneRect.x, hudBandBotY - Math.round(4 * scale), topZoneRect.w, deskTopY - hudBandBotY + Math.round(5 * scale));
    ctx.clip();
    const shakeX = core.deskShakeTimer > 0 ? Math.sin(core.totalTime * 65) * 3.5 * scale : 0;
    const bossRect: Rect = {
      ...core.layout.bossRect,
      x: core.layout.bossRect.x + shakeX - core.bossKnockback * 8 * scale,
    };
    this.drawComicBoss(ctx, bossRect, core.bossVisualId, core.bossMood, core.totalTime, scale);
    this.drawShieldBubble(ctx, core);
    ctx.restore();

    // 5. Warm Golden Oak Desk Apron dividing Top Zone and Arena with tactile bevel & comic espresso ink rule
    const topApronH = deskApronH - Math.round(5 * scale);
    const oakGrad = ctx.createLinearGradient(0, deskTopY, 0, deskTopY + topApronH);
    oakGrad.addColorStop(0, '#DFBE8C');
    oakGrad.addColorStop(1, COLORS.deskTop);
    ctx.fillStyle = oakGrad;
    ctx.fillRect(topZoneRect.x, deskTopY, topZoneRect.w, topApronH);
    // Subtle top specular wood edge
    ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
    ctx.fillRect(topZoneRect.x, deskTopY + 1, topZoneRect.w, 1.5);
    ctx.fillStyle = COLORS.deskFront;
    ctx.fillRect(topZoneRect.x, deskTopY + topApronH, topZoneRect.w, Math.round(5 * scale));
    ctx.strokeStyle = '#5C4328';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(topZoneRect.x, deskTopY);
    ctx.lineTo(topZoneRect.x + topZoneRect.w, deskTopY);
    ctx.moveTo(topZoneRect.x, topZoneRect.y + topZoneRect.h);
    ctx.lineTo(topZoneRect.x + topZoneRect.w, topZoneRect.y + topZoneRect.h);
    ctx.stroke();
  }

  private drawMiniCircleButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    id: string,
    rect: Rect,
    icon: 'pause' | 'mute',
    action: () => void
  ): void {
    const pressed = this.isPressed(core, id);
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5 + (pressed ? 1 : 0);
    const r = Math.min(rect.w, rect.h) * 0.5;

    ctx.beginPath();
    ctx.arc(cx, cy + 1.5, r, 0, Math.PI * 2);
    ctx.fillStyle = '#D5C5AA';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FBF8F1';
    ctx.fill();
    ctx.strokeStyle = '#9E825B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (icon === 'pause') {
      this.drawVectorIcon(ctx, 'pause', cx, cy, r * 0.92, COLORS.inkDark);
    } else {
      this.drawSpeakerIcon(ctx, cx, cy, r * 1.12, core.meta.muted, core.meta.muted ? '#DC2626' : COLORS.inkDark);
    }

    this.pushButton(core, id, rect, action);
  }

  private drawTopStrip(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    rect: Rect
  ): void {
    const { scale } = core.layout;
    const rad = rect.h * 0.5;
    this.fillRoundRect(ctx, rect.x, rect.y + 1.5, rect.w, rect.h, rad, '#DDD0BA');
    this.fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, rad, '#FBF8F1');
    this.strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, rad, '#B99E78', 1.4);

    const cy = rect.y + rect.h * 0.5;
    const totalSec = Math.max(0, Math.ceil(core.timeLeft));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    const timeUrgent = !core.isTutorialMatch && core.timeLeft <= 12;

    this.drawVectorIcon(
      ctx,
      'clock',
      rect.x + 13 * scale,
      cy,
      12 * scale,
      timeUrgent ? '#DC2626' : '#0284C7'
    );

    const waveNum = Math.min(core.targetBossCount, core.bossWaveIndex + 1);
    const waveText = core.isTutorialMatch ? '教学' : `第${waveNum}/${core.targetBossCount}波`;
    const speedTel = core.getSpeedTelemetry();
    const speedStr = speedTel.isSlowed
      ? '降速'
      : `×${speedTel.multiplier.toFixed(1)}`;

    ctx.font = `800 ${this.fs(11, scale, 11)}px ${MONO_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = timeUrgent ? '#DC2626' : COLORS.inkDark;
    const timeStr = core.isTutorialMatch ? '教学关' : `${mm}:${ss}`;
    ctx.fillText(timeStr, rect.x + 23 * scale, cy + 0.5);

    ctx.font = `700 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#451A03';
    ctx.fillText(waveText, rect.x + rect.w * 0.56, cy + 0.5);

    ctx.textAlign = 'right';
    ctx.fillStyle = speedTel.isSlowed ? '#059669' : speedTel.isBoosted ? '#DC2626' : '#B45309';
    ctx.fillText(speedStr, rect.x + rect.w - 10 * scale, cy + 0.5);
  }

  private drawBossShieldBar(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { bossShieldBarRect: r, scale } = core.layout;
    const rad = Math.round(8.5 * scale);

    this.fillRoundRect(ctx, r.x, r.y + 1.8, r.w, r.h, rad, '#DDD0BA');
    this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, rad, '#FBF8F1');
    this.strokeRoundRect(ctx, r.x, r.y, r.w, r.h, rad, '#B99E78', 1.4);

    // Weakness / Intel chip on right side of shield bar (color-coded to match POS / Spearhead tokens!)
    const wkPal = this.getWeaknessPalette(core.bossWeaknessKind);
    const chipText = core.bossWeaknessRevealed
      ? core.bossWeaknessTag
      : core.difficulty === 'hell' && !core.hardAssistUsed && !core.isTutorialMatch
      ? '点破锁'
      : '暗语中';
    ctx.font = `900 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
    const hasWkIcon = core.bossWeaknessRevealed;
    const chipW = Math.max(
      Math.round((hasWkIcon ? 64 : 54) * scale),
      ctx.measureText(chipText).width + (hasWkIcon ? 22 : 14) * scale
    );
    const chipH = r.h - 5 * scale;
    const chipRect: Rect = {
      x: r.x + r.w - chipW - 3.5 * scale,
      y: r.y + 2.5 * scale,
      w: chipW,
      h: chipH,
    };

    const chipBg = core.bossWeaknessRevealed ? wkPal.bg : '#EFE7D6';
    const chipBorder = core.bossWeaknessRevealed ? wkPal.border : '#C7B498';
    const chipColor = core.bossWeaknessRevealed ? wkPal.ink : '#5C4328';
    this.fillRoundRect(ctx, chipRect.x, chipRect.y, chipRect.w, chipRect.h, 5.5 * scale, chipBg);
    this.strokeRoundRect(ctx, chipRect.x, chipRect.y, chipRect.w, chipRect.h, 5.5 * scale, chipBorder, 1.25);
    if (hasWkIcon) {
      this.drawVectorIcon(
        ctx,
        wkPal.icon,
        chipRect.x + 9.5 * scale,
        chipRect.y + chipRect.h * 0.5,
        8.5 * scale,
        wkPal.accent
      );
      ctx.fillStyle = chipColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(chipText, chipRect.x + 17 * scale, chipRect.y + chipRect.h * 0.5 + 0.5);
    } else {
      ctx.fillStyle = chipColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chipText, chipRect.x + chipRect.w * 0.5, chipRect.y + chipRect.h * 0.5 + 0.5);
    }

    if (!core.bossWeaknessRevealed && core.difficulty === 'hell' && !core.hardAssistUsed && !core.isTutorialMatch) {
      this.pushButton(core, 'btn_hard_intel', chipRect, () => core.promptHardIntelAd());
    }

    // Inner Cyan Shield Track (Distinct from Red Player Endurance!)
    const trackX = r.x + 5 * scale;
    const trackY = r.y + 3.5 * scale;
    const trackW = Math.max(40, chipRect.x - trackX - 5 * scale);
    const trackH = r.h - 7 * scale;

    this.fillRoundRect(ctx, trackX, trackY, trackW, trackH, 5 * scale, '#EFE6D5');
    this.strokeRoundRect(ctx, trackX, trackY, trackW, trackH, 5 * scale, '#D6C6AC', 1);

    const maxSh = Math.max(1, core.bossMaxShield);
    const trailFrac = Math.max(0, Math.min(1, core.bossShieldTrail / maxSh));
    const curFrac = Math.max(0, Math.min(1, core.bossShield / maxSh));

    if (trailFrac > curFrac) {
      this.fillRoundRect(ctx, trackX, trackY, trackW * trailFrac, trackH, 5 * scale, '#BAE6FD');
    }
    if (curFrac > 0) {
      const shGrad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
      shGrad.addColorStop(0, '#0284C7');
      shGrad.addColorStop(1, '#38BDF8');
      this.fillRoundRect(ctx, trackX, trackY, Math.max(trackH, trackW * curFrac), trackH, 5 * scale, shGrad);
    }

    // Boss Name + Shield Value text over track
    ctx.font = `800 ${this.fs(11, scale, 10.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStr = `${core.bossName} 护盾 ${Math.ceil(core.bossShield)}/${core.bossMaxShield}`;
    ctx.fillStyle = curFrac > 0.36 ? '#FFFFFF' : COLORS.inkDark;
    if (curFrac > 0.36) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.strokeText(labelStr, trackX + 7 * scale, trackY + trackH * 0.5 + 0.5);
    }
    ctx.fillText(this.truncateText(ctx, labelStr, trackW - 12 * scale), trackX + 7 * scale, trackY + trackH * 0.5 + 0.5);
  }

  private drawComicBoss(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    visualId: BossVisualId,
    mood: BossMood,
    time: number,
    scale: number,
    deskSurfaceInset = 0
  ): void {
    ctx.save();
    const cx = rect.x + rect.w * 0.44;
    const bob = mood === 'hit' || mood === 'shocked' ? Math.sin(time * 42) * 2.5 * scale : Math.sin(time * 3.0) * 1.0 * scale;
    const bodyBottom = rect.y + rect.h;
    const headR = Math.min(rect.w * 0.21, rect.h * 0.255);
    const headCy = bodyBottom - headR * 1.72 + bob;

    const suitColors: Record<BossVisualId, { suit: string; lapel: string; tie: string; skin: string; hair: string }> = {
      supervisor_cui: { suit: '#846246', lapel: '#6B4C34', tie: '#DC2626', skin: '#F6C7A3', hair: '#2A221D' },
      director_pie: { suit: '#2B4570', lapel: '#1E3356', tie: '#F59E0B', skin: '#FBE0C4', hair: '#334155' },
      vp_blame: { suit: '#4A4A52', lapel: '#36363D', tie: '#7C3AED', skin: '#F6C7A3', hair: '#18181B' },
      ceo_friday: { suit: '#26303D', lapel: '#1A222C', tie: '#EF4444', skin: '#FBE0C4', hair: '#475569' },
      hr_layoff: { suit: '#3F3678', lapel: '#2D2659', tie: '#EC4899', skin: '#FDE6D4', hair: '#1E1B4B' },
    };
    const pal = suitColors[visualId] ?? suitColors.supervisor_cui;
    const outline = '#2A1D12';

    const shoulderW = headR * 2.82;
    const shoulderY = headCy + headR * 0.72;
    const torsoBottom = bodyBottom - deskSurfaceInset;
    const shoulderH = Math.max(8, torsoBottom - shoulderY);

    // 1. Tall Executive Leather Office Chair Back behind Boss
    const chairW = headR * 2.26;
    const chairTop = headCy - headR * 0.74 + bob * 0.25;
    const chairH = Math.max(12, torsoBottom - chairTop);
    this.fillRoundRect(ctx, cx - chairW * 0.5, chairTop, chairW, chairH, headR * 0.46, '#70472C');
    this.strokeRoundRect(ctx, cx - chairW * 0.5, chairTop, chairW, chairH, headR * 0.46, outline, 1.7);
    this.strokeRoundRect(
      ctx,
      cx - chairW * 0.41,
      chairTop + headR * 0.14,
      chairW * 0.82,
      Math.max(8, chairH - headR * 0.18),
      headR * 0.34,
      '#895A3A',
      1.1
    );

    // 2. Suit Torso, Bent Arms, Grounded Coffee Cup & Fist on Desk
    if (shoulderH > 6) {
      // Left bent sleeve reaching forward to grip coffee cup
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW * 0.36, shoulderY + headR * 0.08);
      ctx.quadraticCurveTo(cx - headR * 1.68, shoulderY + headR * 0.32, cx - headR * 1.24, torsoBottom - headR * 0.18);
      ctx.lineTo(cx - headR * 0.72, torsoBottom - headR * 0.12);
      ctx.lineTo(cx - shoulderW * 0.3, shoulderY + headR * 0.58);
      ctx.closePath();
      ctx.fillStyle = pal.suit;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Right bent sleeve + elbow leaning out onto desk
      const elbowX = cx + headR * 1.82;
      const elbowY = shoulderY + headR * 0.28;
      const wristX = cx + headR * 1.56;
      const wristY = bodyBottom - headR * 0.18;
      ctx.beginPath();
      ctx.moveTo(cx + headR * 0.74, shoulderY + headR * 0.03);
      ctx.quadraticCurveTo(cx + headR * 1.56, shoulderY + headR * 0.04, elbowX, elbowY);
      ctx.lineTo(wristX, wristY);
      ctx.lineTo(cx + headR * 1.10, wristY);
      ctx.lineTo(cx + headR * 1.28, shoulderY + headR * 0.46);
      ctx.lineTo(cx + headR * 0.84, shoulderY + headR * 0.44);
      ctx.closePath();
      ctx.fillStyle = pal.suit;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // White shirt cuff above right fist
      this.fillRoundRect(ctx, cx + headR * 1.12, wristY - headR * 0.14, headR * 0.44, headR * 0.16, 2, '#FFFFFF');
      this.strokeRoundRect(ctx, cx + headR * 1.12, wristY - headR * 0.14, headR * 0.44, headR * 0.16, 2, outline, 1.2);

      // Main Suit Torso (tucked behind desk top edge)
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW * 0.43, torsoBottom);
      ctx.lineTo(cx - shoulderW * 0.41, shoulderY + headR * 0.22);
      ctx.quadraticCurveTo(cx - shoulderW * 0.36, shoulderY, cx - headR * 0.36, shoulderY);
      ctx.lineTo(cx + headR * 0.36, shoulderY);
      ctx.quadraticCurveTo(cx + shoulderW * 0.36, shoulderY, cx + shoulderW * 0.41, shoulderY + headR * 0.22);
      ctx.lineTo(cx + shoulderW * 0.43, torsoBottom);
      ctx.closePath();
      ctx.fillStyle = pal.suit;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Crisp desk-top occlusion shadow bar over lower suit hem so Boss clearly sits BEHIND desk
      ctx.strokeStyle = '#5A3E22';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW * 0.46, torsoBottom);
      ctx.lineTo(cx + shoulderW * 0.46, torsoBottom);
      ctx.stroke();

      // White shirt V-collar
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.42, shoulderY + 1);
      ctx.lineTo(cx, shoulderY + headR * 0.90);
      ctx.lineTo(cx + headR * 0.42, shoulderY + 1);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Suit notched lapels
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * headR * 0.42, shoulderY + 1);
        ctx.lineTo(cx + side * headR * 0.68, shoulderY + headR * 0.36);
        ctx.lineTo(cx + side * headR * 0.48, shoulderY + headR * 0.48);
        ctx.lineTo(cx + side * headR * 0.62, shoulderY + headR * 0.67);
        ctx.lineTo(cx, shoulderY + headR * 0.90);
        ctx.closePath();
        ctx.fillStyle = pal.lapel;
        ctx.fill();
        ctx.stroke();
      }

      // Neck with subtle under-chin shadow
      this.fillRoundRect(ctx, cx - headR * 0.25, headCy + headR * 0.46, headR * 0.5, headR * 0.36, 3, pal.skin);
      ctx.fillStyle = 'rgba(166, 98, 56, 0.24)';
      ctx.fillRect(cx - headR * 0.24, headCy + headR * 0.58, headR * 0.48, headR * 0.14);

      // Tie + knot + diagonal stripe
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.14, shoulderY + headR * 0.20);
      ctx.lineTo(cx + headR * 0.14, shoulderY + headR * 0.20);
      ctx.lineTo(cx + headR * 0.12, torsoBottom);
      ctx.lineTo(cx - headR * 0.12, torsoBottom);
      ctx.closePath();
      ctx.fillStyle = pal.tie;
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.09, shoulderY + headR * 0.54);
      ctx.lineTo(cx + headR * 0.09, shoulderY + headR * 0.42);
      ctx.moveTo(cx - headR * 0.1, shoulderY + headR * 0.84);
      ctx.lineTo(cx + headR * 0.1, shoulderY + headR * 0.72);
      ctx.stroke();

      // Left hand holding Takeaway Coffee Cup grounded directly onto oak desk surface
      const cupW = headR * 0.58;
      const cupH = headR * 0.84;
      const cupX = cx - headR * 1.22;
      const cupY = bodyBottom - cupH;
      // Warm oak contact shadow under cup
      ctx.fillStyle = 'rgba(65, 42, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cupX + cupW * 0.5, bodyBottom + 0.5, cupW * 0.48, 2.2 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cupX + cupW * 0.10, cupY + cupH);
      ctx.lineTo(cupX, cupY + 4 * scale);
      ctx.lineTo(cupX + cupW, cupY + 4 * scale);
      ctx.lineTo(cupX + cupW * 0.90, cupY + cupH);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Kraft sleeve
      ctx.fillStyle = '#C49A6C';
      ctx.fillRect(cupX + cupW * 0.07, cupY + cupH * 0.36, cupW * 0.86, cupH * 0.34);
      ctx.strokeRect(cupX + cupW * 0.07, cupY + cupH * 0.36, cupW * 0.86, cupH * 0.34);
      // Cup lid
      this.fillRoundRect(ctx, cupX - 1.5 * scale, cupY, cupW + 3 * scale, 4.5 * scale, 2, '#E2E8F0');
      this.strokeRoundRect(ctx, cupX - 1.5 * scale, cupY, cupW + 3 * scale, 4.5 * scale, 2, outline, 1.3);
      // Rising steam wisps
      const steamDrift = Math.sin(time * 2.8) * 1.4 * scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      for (const sx of [cupX + cupW * 0.32, cupX + cupW * 0.65]) {
        ctx.beginPath();
        ctx.moveTo(sx, cupY - 2 * scale);
        ctx.quadraticCurveTo(sx - 2 * scale + steamDrift, cupY - 7 * scale, sx + 1 * scale, cupY - 11 * scale);
        ctx.stroke();
      }
      // Gripping fingers on coffee cup
      this.fillRoundRect(ctx, cupX + cupW * 0.54, cupY + cupH * 0.38, headR * 0.36, headR * 0.34, 3, pal.skin);
      this.strokeRoundRect(ctx, cupX + cupW * 0.54, cupY + cupH * 0.38, headR * 0.36, headR * 0.34, 3, outline, 1.3);

      // Right clenched fist slamming onto desk with contact shadow & comic micro-lines
      const fistX = cx + headR * 1.04;
      const fistY = bodyBottom - headR * 0.35;
      const fistW = headR * 0.58;
      const fistH = headR * 0.35;
      ctx.fillStyle = 'rgba(65, 42, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(fistX + fistW * 0.5, bodyBottom + 0.5, fistW * 0.54, 2 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (mood === 'angry') {
        ctx.strokeStyle = 'rgba(74, 53, 32, 0.56)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fistX + fistW + 3 * scale, fistY + fistH * 0.15);
        ctx.lineTo(fistX + fistW + 7 * scale, fistY - fistH * 0.12);
        ctx.moveTo(fistX + fistW + 4 * scale, fistY + fistH * 0.52);
        ctx.lineTo(fistX + fistW + 9 * scale, fistY + fistH * 0.48);
        ctx.stroke();
      }
      this.fillRoundRect(ctx, fistX, fistY, fistW, fistH, headR * 0.15, pal.skin);
      this.strokeRoundRect(ctx, fistX, fistY, fistW, fistH, headR * 0.15, outline, 1.5);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.1;
      for (let k = 1; k <= 3; k++) {
        const kx = fistX + fistW * (k * 0.25);
        ctx.beginPath();
        ctx.moveTo(kx, fistY + fistH * 0.45);
        ctx.lineTo(kx, fistY + fistH * 0.92);
        ctx.stroke();
      }
    }

    // 3. Detailed Cartoon Ears with inner helix lines
    for (const side of [-1, 1]) {
      const earX = cx + side * headR * 0.92;
      const earY = headCy + headR * 0.08;
      ctx.beginPath();
      ctx.ellipse(earX, earY, headR * 0.19, headR * 0.24, side * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = pal.skin;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner ear C-curve
      ctx.beginPath();
      ctx.arc(earX - side * headR * 0.02, earY + headR * 0.01, headR * 0.09, side > 0 ? -1.1 : Math.PI - 1.1, side > 0 ? 1.1 : Math.PI + 1.1);
      ctx.strokeStyle = '#B87A56';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // 4. Organic Comic Face Contour (fuller cheeks, gentle tapered jaw & chin shading)
    const headW = headR * 1.84;
    const headH = headR * 1.76;
    const drawHeadContour = () => {
      ctx.beginPath();
      ctx.moveTo(cx, headCy - headH * 0.52);
      ctx.bezierCurveTo(
        cx + headW * 0.48,
        headCy - headH * 0.52,
        cx + headW * 0.52,
        headCy - headH * 0.05,
        cx + headW * 0.46,
        headCy + headH * 0.24
      );
      ctx.bezierCurveTo(
        cx + headW * 0.42,
        headCy + headH * 0.46,
        cx + headW * 0.18,
        headCy + headH * 0.52,
        cx,
        headCy + headH * 0.52
      );
      ctx.bezierCurveTo(
        cx - headW * 0.18,
        headCy + headH * 0.52,
        cx - headW * 0.42,
        headCy + headH * 0.46,
        cx - headW * 0.46,
        headCy + headH * 0.24
      );
      ctx.bezierCurveTo(
        cx - headW * 0.52,
        headCy - headH * 0.05,
        cx - headW * 0.48,
        headCy - headH * 0.52,
        cx,
        headCy - headH * 0.52
      );
      ctx.closePath();
    };

    drawHeadContour();
    ctx.fillStyle = pal.skin;
    ctx.fill();

    // Subtle cheek flush & warm chin shading inside face contour
    ctx.save();
    drawHeadContour();
    ctx.clip();
    if (mood === 'angry' || mood === 'hit') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + side * headR * 0.47, headCy + headR * 0.23, headR * 0.22, headR * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(180, 108, 64, 0.12)';
    ctx.beginPath();
    ctx.ellipse(cx, headCy + headH * 0.52, headW * 0.45, headR * 0.24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawHeadContour();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 5. Sculpted Cartoon Hair (natural tapered sideburns, arched hairline, slight swept cowlick wave)
    ctx.fillStyle = pal.hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.48, headCy + headR * 0.02);
    ctx.bezierCurveTo(
      cx - headW * 0.56,
      headCy - headH * 0.44,
      cx - headW * 0.34,
      headCy - headH * 0.72,
      cx - headR * 0.04,
      headCy - headH * 0.68
    );
    ctx.quadraticCurveTo(cx + headR * 0.08, headCy - headH * 0.73, cx + headR * 0.20, headCy - headH * 0.67);
    ctx.bezierCurveTo(
      cx + headW * 0.42,
      headCy - headH * 0.68,
      cx + headW * 0.55,
      headCy - headH * 0.40,
      cx + headW * 0.48,
      headCy + headR * 0.02
    );
    // Tapered right sideburn -> forehead hairline
    ctx.lineTo(cx + headW * 0.42, headCy - headR * 0.04);
    ctx.lineTo(cx + headW * 0.40, headCy - headR * 0.14);
    if (visualId === 'director_pie') {
      ctx.quadraticCurveTo(cx + headR * 0.36, headCy - headR * 0.48, cx - headR * 0.12, headCy - headR * 0.35);
      ctx.quadraticCurveTo(cx - headR * 0.46, headCy - headR * 0.45, cx - headW * 0.40, headCy - headR * 0.14);
    } else if (visualId === 'hr_layoff') {
      ctx.quadraticCurveTo(cx + headR * 0.38, headCy - headR * 0.46, cx, headCy - headR * 0.39);
      ctx.quadraticCurveTo(cx - headR * 0.38, headCy - headR * 0.46, cx - headW * 0.40, headCy - headR * 0.14);
    } else {
      ctx.lineTo(cx + headR * 0.68, headCy - headR * 0.34);
      ctx.quadraticCurveTo(cx + headR * 0.32, headCy - headR * 0.52, cx, headCy - headR * 0.32);
      ctx.quadraticCurveTo(cx - headR * 0.32, headCy - headR * 0.52, cx - headR * 0.68, headCy - headR * 0.34);
    }
    ctx.lineTo(cx - headW * 0.40, headCy - headR * 0.14);
    ctx.lineTo(cx - headW * 0.42, headCy - headR * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft hair sheen arc
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.50, headCy - headH * 0.42);
    ctx.quadraticCurveTo(cx - headR * 0.12, headCy - headH * 0.54, cx + headR * 0.24, headCy - headH * 0.47);
    ctx.stroke();

    // 6. Sharp Comic Eyes, Glints, Furrowed Brow Creases & Tapered Angry Eyebrows
    const eyeY = headCy - headR * 0.04;
    const eyeOff = headR * 0.36;
    if (mood === 'dizzy') {
      this.drawVectorIcon(ctx, 'dizzy', cx - eyeOff, eyeY, headR * 0.42, outline);
      this.drawVectorIcon(ctx, 'dizzy', cx + eyeOff, eyeY, headR * 0.42, outline);
    } else {
      for (const sx of [-eyeOff, eyeOff]) {
        ctx.beginPath();
        ctx.ellipse(cx + sx, eyeY, headR * 0.17, headR * (mood === 'shocked' || mood === 'hit' ? 0.19 : 0.135), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + sx, eyeY, headR * 0.075, 0, Math.PI * 2);
        ctx.fillStyle = outline;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + sx - headR * 0.025, eyeY - headR * 0.025, headR * 0.024, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
      if (mood !== 'shocked' && mood !== 'hit') {
        // Bold sculpted angry eyebrows
        ctx.strokeStyle = pal.hair;
        ctx.lineWidth = Math.max(2.2, 2.7 * scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - eyeOff - headR * 0.23, eyeY - headR * 0.26);
        ctx.lineTo(cx - eyeOff + headR * 0.17, eyeY - headR * 0.11);
        ctx.moveTo(cx + eyeOff + headR * 0.23, eyeY - headR * 0.26);
        ctx.lineTo(cx + eyeOff - headR * 0.17, eyeY - headR * 0.11);
        ctx.stroke();

        // Pinched nose-bridge furrow tension lines
        ctx.strokeStyle = '#9C5C3E';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.07, eyeY - headR * 0.18);
        ctx.lineTo(cx - headR * 0.035, eyeY - headR * 0.08);
        ctx.moveTo(cx + headR * 0.07, eyeY - headR * 0.18);
        ctx.lineTo(cx + headR * 0.035, eyeY - headR * 0.08);
        ctx.moveTo(cx, eyeY - headR * 0.15);
        ctx.lineTo(cx, eyeY - headR * 0.07);
        ctx.stroke();
      }
    }

    // Rectangular Glasses + thicker top frame + temple arms + diagonal lens glare
    if (visualId === 'supervisor_cui' || visualId === 'director_pie' || visualId === 'hr_layoff') {
      const gw = headR * 0.48;
      const gh = headR * 0.31;
      for (const sx of [-eyeOff, eyeOff]) {
        const lx = cx + sx - gw * 0.5;
        const ly = eyeY - gh * 0.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(lx + gw * 0.18, ly + gh * 0.78);
        ctx.lineTo(lx + gw * 0.48, ly + gh * 0.22);
        ctx.stroke();
        this.strokeRoundRect(ctx, lx, ly, gw, gh, 2.4, outline, 1.5);
        // Slightly thicker browline rim
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(lx + 1, ly + 0.5);
        ctx.lineTo(lx + gw - 1, ly + 0.5);
        ctx.stroke();
      }
      // Bridge + temple arms
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - eyeOff + gw * 0.5, eyeY - headR * 0.02);
      ctx.lineTo(cx + eyeOff - gw * 0.5, eyeY - headR * 0.02);
      ctx.moveTo(cx - eyeOff - gw * 0.5, eyeY - headR * 0.03);
      ctx.lineTo(cx - headW * 0.46, eyeY - headR * 0.01);
      ctx.moveTo(cx + eyeOff + gw * 0.5, eyeY - headR * 0.03);
      ctx.lineTo(cx + headW * 0.46, eyeY - headR * 0.01);
      ctx.stroke();
    }

    // Small comic nose
    ctx.beginPath();
    ctx.arc(cx, headCy + headR * 0.17, headR * 0.085, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = '#B87A56';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 7. Expressive Curved Clenched-Teeth Grimace Mouth + Chin Crease
    const mouthY = headCy + headR * 0.44;
    if (mood === 'shocked' || mood === 'hit') {
      ctx.beginPath();
      ctx.ellipse(cx, mouthY, headR * 0.22, headR * 0.16, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#991B1B';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (mood === 'dizzy') {
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.22, mouthY);
      ctx.quadraticCurveTo(cx - headR * 0.08, mouthY - headR * 0.1, cx, mouthY);
      ctx.quadraticCurveTo(cx + headR * 0.08, mouthY + headR * 0.1, cx + headR * 0.22, mouthY);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      const mw = headR * 0.70;
      const mh = headR * 0.27;
      // Slightly curved comic grimace contour
      ctx.beginPath();
      ctx.moveTo(cx - mw * 0.48, mouthY - mh * 0.12);
      ctx.quadraticCurveTo(cx, mouthY - mh * 0.58, cx + mw * 0.48, mouthY - mh * 0.12);
      ctx.quadraticCurveTo(cx + mw * 0.54, mouthY + mh * 0.42, cx + mw * 0.34, mouthY + mh * 0.48);
      ctx.quadraticCurveTo(cx, mouthY + mh * 0.62, cx - mw * 0.34, mouthY + mh * 0.48);
      ctx.quadraticCurveTo(cx - mw * 0.54, mouthY + mh * 0.42, cx - mw * 0.48, mouthY - mh * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - mw * 0.44, mouthY + mh * 0.04);
      ctx.quadraticCurveTo(cx, mouthY + mh * 0.12, cx + mw * 0.44, mouthY + mh * 0.04);
      ctx.moveTo(cx - mw * 0.20, mouthY - mh * 0.32);
      ctx.lineTo(cx - mw * 0.20, mouthY + mh * 0.40);
      ctx.moveTo(cx, mouthY - mh * 0.34);
      ctx.lineTo(cx, mouthY + mh * 0.42);
      ctx.moveTo(cx + mw * 0.20, mouthY - mh * 0.32);
      ctx.lineTo(cx + mw * 0.20, mouthY + mh * 0.40);
      ctx.stroke();

      // Subtle chin crease below lower lip
      ctx.strokeStyle = '#B87A56';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(cx, mouthY + mh * 0.85, headR * 0.13, Math.PI + 0.5, Math.PI * 2 - 0.5);
      ctx.stroke();
    }

    // 8. Glossy Sweat Drops (left temple + right cheek) + Comic ! / !! Callouts
    if (mood === 'angry' || mood === 'shocked') {
      for (const side of [-1, 1]) {
        const sx = cx + side * headW * 0.43;
        const sy = headCy + (side < 0 ? -headR * 0.02 : headR * 0.08);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + side * headR * 0.14, sy + headR * 0.2, sx, sy + headR * 0.24);
        ctx.quadraticCurveTo(sx - side * headR * 0.12, sy + headR * 0.2, sx, sy);
        ctx.closePath();
        ctx.fillStyle = '#93C5FD';
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1;
        ctx.stroke();
        // Tiny white specular dot on sweat drop
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx - side * headR * 0.02, sy + headR * 0.15, headR * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (mood === 'angry') {
      ctx.font = `900 ${Math.max(12, Math.round(headR * 0.92))}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = outline;

      // Yellow ! on left
      ctx.save();
      ctx.translate(cx - headW * 0.65, headCy - headR * 0.46);
      ctx.rotate(-0.18);
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#FACC15';
      ctx.fillText('!', 0, 0);
      ctx.restore();

      // Crimson !! on right
      ctx.save();
      ctx.translate(cx + headW * 0.66, headCy - headR * 0.50);
      ctx.rotate(0.16);
      ctx.strokeText('!!', 0, 0);
      ctx.fillStyle = '#EF4444';
      ctx.fillText('!!', 0, 0);
      ctx.restore();
    } else if (mood === 'shocked') {
      this.drawVectorIcon(ctx, 'warning', cx + headR * 0.9, headCy - headR * 0.72, headR * 0.55, '#DC2626');
    }

    ctx.restore();
  }

  private drawShieldBubble(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { shieldBubbleRect: r, scale } = core.layout;
    const isBroken = core.bossShield <= 0 || core.state === 'SHIELD_BREAK';
    const isStutter = core.bossStutterTimer > 0 || core.bossFlusteredTimer > 0;
    const isPressing = core.endurance / Math.max(1, core.maxEndurance) < 0.4 && !isBroken;
    const rad = Math.round(10 * scale);
    const wkPal = this.getWeaknessPalette(core.bossWeaknessKind);

    const fillColor = isBroken
      ? '#EFE8DA'
      : isPressing
      ? '#FEF4F4'
      : isStutter
      ? '#F2FAFE'
      : '#FFFDF7';
    const strokeColor = isBroken ? '#8A7E70' : isPressing ? '#D92D3A' : '#5C4328';

    // Soft paper drop shadow + crisp comic speech note card
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.14)';
    ctx.shadowBlur = 7 * scale;
    ctx.shadowOffsetY = 2.5 * scale;
    this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, rad, fillColor);
    ctx.restore();
    this.strokeRoundRect(ctx, r.x, r.y, r.w, r.h, rad, strokeColor, 1.65);

    // Faint journal notebook lines inside speech memo
    ctx.save();
    this.roundRectPath(ctx, r.x, r.y, r.w, r.h, rad);
    ctx.clip();
    ctx.strokeStyle = 'rgba(180, 156, 120, 0.14)';
    ctx.lineWidth = 1;
    for (let ly = r.y + Math.round(30 * scale); ly < r.y + r.h - 4; ly += Math.round(15 * scale)) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8 * scale, ly);
      ctx.lineTo(r.x + r.w - 8 * scale, ly);
      ctx.stroke();
    }
    ctx.restore();

    // Seamless comic speech tail pointing left toward Boss (erases border seam cleanly)
    const tailY = r.y + r.h * 0.5;
    ctx.beginPath();
    ctx.moveTo(r.x + 2, tailY - 5.5 * scale);
    ctx.lineTo(r.x - 8.5 * scale, tailY + 1.5 * scale);
    ctx.lineTo(r.x + 2, tailY + 6.5 * scale);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r.x + 0.5, tailY - 5.5 * scale);
    ctx.lineTo(r.x - 8.5 * scale, tailY + 1.5 * scale);
    ctx.lineTo(r.x + 0.5, tailY + 6.5 * scale);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.65;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle tiny washi tape tab on top-right corner of speech memo
    if (!isBroken) {
      ctx.save();
      ctx.translate(r.x + r.w - 13 * scale, r.y + 1 * scale);
      ctx.rotate(0.14);
      ctx.fillStyle = 'rgba(229, 215, 185, 0.85)';
      ctx.fillRect(-10 * scale, -3 * scale, 20 * scale, 6 * scale);
      ctx.strokeStyle = 'rgba(154, 126, 86, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-10 * scale, -3 * scale, 20 * scale, 6 * scale);
      ctx.restore();
    }

    if (isBroken) {
      // Cracked paper lines
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(r.x + r.w * 0.25, r.y + 4);
      ctx.lineTo(r.x + r.w * 0.34, r.y + r.h * 0.45);
      ctx.lineTo(r.x + r.w * 0.28, r.y + r.h - 4);
      ctx.stroke();
    }

    // Weakness / Status Pill Chip color-linked to POS & Spearhead colors
    const tagStr = isBroken
      ? '话术破防！'
      : isStutter
      ? '结巴失措中'
      : core.bossWeaknessRevealed
      ? `弱点: ${getShieldWeaknessCondition(core.bossWeaknessKind)}`
      : getWeaknessRiddle(core.bossWeaknessKind);

    const tagBg = isBroken ? '#DCFCE7' : isStutter ? '#E0F2FE' : core.bossWeaknessRevealed ? wkPal.bg : '#F6EFE0';
    const tagBorder = isBroken ? '#86EFAC' : isStutter ? '#7DD3FC' : core.bossWeaknessRevealed ? wkPal.border : '#D5C3A3';
    const tagInk = isBroken ? '#047857' : isStutter ? '#0369A1' : core.bossWeaknessRevealed ? wkPal.ink : '#7A5D3E';

    ctx.font = `800 ${this.fs(9.6, scale, 9)}px ${FONT_STACK}`;
    const maxTagW = r.w - 16 * scale;
    const showDot = !isBroken && !isStutter && core.bossWeaknessRevealed;
    const dotSpace = showDot ? 9 * scale : 0;
    const tagTxt = this.truncateText(ctx, tagStr, maxTagW - 12 * scale - dotSpace);
    const pillW = Math.min(maxTagW, ctx.measureText(tagTxt).width + 12 * scale + dotSpace);
    const pillH = Math.round(16 * scale);
    const pillX = r.x + 8 * scale;
    const pillY = r.y + 6 * scale;
    this.fillRoundRect(ctx, pillX, pillY, pillW, pillH, 4.5 * scale, tagBg);
    this.strokeRoundRect(ctx, pillX, pillY, pillW, pillH, 4.5 * scale, tagBorder, 1);

    if (showDot) {
      ctx.beginPath();
      ctx.arc(pillX + 7.5 * scale, pillY + pillH * 0.5, 2.4 * scale, 0, Math.PI * 2);
      ctx.fillStyle = wkPal.accent;
      ctx.fill();
    }

    ctx.fillStyle = tagInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagTxt, pillX + 6 * scale + dotSpace, pillY + pillH * 0.5 + 0.5);

    // Boss Quote neatly separated below status pill
    ctx.font = `700 ${this.fs(11.6, scale, 10.8)}px ${FONT_STACK}`;
    ctx.fillStyle = isBroken ? '#78716C' : '#3B2818';
    ctx.textBaseline = 'top';
    const quoteTop = pillY + pillH + Math.round(5 * scale);
    const lines = this.wrapTextLines(ctx, core.bossQuote, r.w - 18 * scale, 3);
    const lineStep = Math.round(14.5 * scale);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], r.x + 9 * scale, quoteTop + i * lineStep);
    }
  }

  // =========================================================================
  // MIDDLE ARENA: Daytime Desk Mat, Falling Sentence Cards, Tutorial Guide
  // =========================================================================
  private drawArenaZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect: r, scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;
    const speedTel = core.getSpeedTelemetry();

    const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (inOverdrive) {
      grad.addColorStop(0, '#FEF9C3');
      grad.addColorStop(1, '#FEF08A');
    } else {
      grad.addColorStop(0, COLORS.arenaTop);
      grad.addColorStop(1, COLORS.arenaBot);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Subtle desk mat dot-grid & dispatch tracks
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    this.drawArenaDispatchTrack(ctx, core);

    // Overdrive banner badge
    if (inOverdrive) {
      const badgeW = Math.min(r.w - 24 * scale, 250 * scale);
      const badgeH = 26 * scale;
      const bx = r.x + (r.w - badgeW) * 0.5;
      const by = r.y + 8 * scale;
      this.fillRoundRect(ctx, bx, by, badgeW, badgeH, 13 * scale, '#FFFBEB');
      this.strokeRoundRect(ctx, bx, by, badgeW, badgeH, 13 * scale, '#D97706', 1.8);
      this.drawVectorIcon(ctx, 'bolt', bx + 16 * scale, by + badgeH * 0.5, 13 * scale, '#D97706');
      ctx.font = `900 ${this.fs(11.5, scale, 11)}px ${FONT_STACK}`;
      ctx.fillStyle = '#B45309';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `摸鱼爆发 ${core.overdriveTimer.toFixed(1)}s · 狂切全变金词！`,
        bx + badgeW * 0.5 + 6 * scale,
        by + badgeH * 0.5 + 0.5
      );
    }

    // Bottom defense danger glow when a banner gets close to bottom (single unified warning text lives in drawArenaDispatchTrack)
    if (speedTel.dangerRatio > 0) {
      const warnH = Math.round(36 * scale);
      const warnGrad = ctx.createLinearGradient(0, r.y + r.h - warnH, 0, r.y + r.h);
      warnGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      warnGrad.addColorStop(1, `rgba(220, 38, 38, ${(0.32 * speedTel.dangerRatio).toFixed(2)})`);
      ctx.fillStyle = warnGrad;
      ctx.fillRect(r.x, r.y + r.h - warnH, r.w, warnH);
    }

    // Draw all falling work-chat banners
    for (const banner of core.banners) {
      this.drawSentenceBanner(ctx, core, banner);
    }

    // Compact Active Run-Perks Stamp Ribbon at top of arena when player has drafted perks
    if (core.activeRunPerks.length > 0 && core.overdriveTimer <= 0 && core.tutorialStep === 0) {
      const chipH = Math.round(17 * scale);
      const chipGap = Math.round(5 * scale);
      ctx.font = `800 ${this.fs(8.8, scale, 8)}px ${FONT_STACK}`;
      const chips = core.activeRunPerks.map((p) => {
        const tw = ctx.measureText(p.shortTag).width;
        return { perk: p, w: Math.round(tw + 21 * scale) };
      });
      const totalW =
        chips.reduce((acc, c) => acc + c.w, 0) + Math.max(0, chips.length - 1) * chipGap;
      let cxCursor = r.x + Math.max(10 * scale, (r.w - totalW) * 0.5);
      const cyTop = r.y + Math.round(5 * scale);
      for (const c of chips) {
        if (cxCursor + c.w > r.x + r.w - 8 * scale) break;
        this.fillRoundRect(ctx, cxCursor, cyTop, c.w, chipH, 5 * scale, c.perk.paperBg);
        this.strokeRoundRect(ctx, cxCursor, cyTop, c.w, chipH, 5 * scale, c.perk.accentColor, 1.15);
        this.drawVectorIcon(
          ctx,
          c.perk.icon,
          cxCursor + 8.5 * scale,
          cyTop + chipH * 0.5,
          9.5 * scale,
          c.perk.accentColor
        );
        ctx.font = `800 ${this.fs(8.6, scale, 7.8)}px ${FONT_STACK}`;
        ctx.fillStyle = c.perk.inkColor;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.perk.shortTag, cxCursor + 15.5 * scale, cyTop + chipH * 0.5 + 0.4);
        cxCursor += c.w + chipGap;
      }
    }

    // Draw tutorial guide banner if active
    if (core.isTutorialMatch && core.tutorialStep > 0) {
      this.drawTutorialOverlay(ctx, core);
    }

    ctx.restore();
  }

  private drawArenaDispatchTrack(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect: r, scale } = core.layout;
    const inOverdrive = core.overdriveTimer > 0;

    // 1. Subtle Top Cast Shadow from the Oak Desk Apron (grounds Top Zone -> Middle Arena rhythm)
    const topShadowH = Math.round(12 * scale);
    const topShGrad = ctx.createLinearGradient(0, r.y, 0, r.y + topShadowH);
    topShGrad.addColorStop(0, 'rgba(74, 53, 32, 0.14)');
    topShGrad.addColorStop(1, 'rgba(74, 53, 32, 0)');
    ctx.fillStyle = topShGrad;
    ctx.fillRect(r.x, r.y, r.w, topShadowH);

    // 2. Inset Tactile Cutting-Mat Frame (eliminates empty middle-stage void while preserving clean slicing stage)
    const matPadX = Math.round(10 * scale);
    const matPadY = Math.round(8 * scale);
    const matRect: Rect = {
      x: r.x + matPadX,
      y: r.y + matPadY,
      w: Math.max(40, r.w - matPadX * 2),
      h: Math.max(40, r.h - matPadY * 2),
    };
    const matRad = Math.round(12 * scale);
    this.fillRoundRect(
      ctx,
      matRect.x,
      matRect.y,
      matRect.w,
      matRect.h,
      matRad,
      inOverdrive ? 'rgba(255, 251, 235, 0.45)' : 'rgba(255, 252, 245, 0.34)'
    );
    ctx.save();
    ctx.setLineDash([4 * scale, 3.5 * scale]);
    this.strokeRoundRect(
      ctx,
      matRect.x,
      matRect.y,
      matRect.w,
      matRect.h,
      matRad,
      inOverdrive ? 'rgba(217, 119, 6, 0.30)' : 'rgba(154, 128, 94, 0.24)',
      1.15
    );
    ctx.restore();

    // 3. Quiet Journal Dot-Matrix Texture clipped inside the cutting mat
    ctx.save();
    this.roundRectPath(ctx, matRect.x, matRect.y, matRect.w, matRect.h, matRad);
    ctx.clip();

    const dotStep = Math.round(20 * scale);
    const dotSz = Math.max(1.1, 1.3 * scale);
    ctx.fillStyle = inOverdrive ? 'rgba(180, 83, 9, 0.14)' : 'rgba(154, 132, 100, 0.19)';
    for (let gx = matRect.x + dotStep * 0.6; gx < matRect.x + matRect.w; gx += dotStep) {
      for (let gy = matRect.y + dotStep * 0.6; gy < matRect.y + matRect.h; gy += dotStep) {
        ctx.fillRect(gx, gy, dotSz, dotSz);
      }
    }

    // Ultra-subtle ambient desk-mat scroll rules (replaces harsh empty tracks)
    const laneCount = 2;
    const laneSpacing = matRect.w / (laneCount + 1);
    const dashLen = 10 * scale;
    const gapLen = 18 * scale;
    const period = dashLen + gapLen;
    const offset = core.trackScrollOffset % period;

    ctx.strokeStyle = inOverdrive ? 'rgba(217, 119, 6, 0.13)' : 'rgba(140, 115, 85, 0.065)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= laneCount; i++) {
      const lx = Math.round(matRect.x + laneSpacing * i);
      for (let y = matRect.y - period + offset; y < matRect.y + matRect.h; y += period) {
        ctx.beginPath();
        ctx.moveTo(lx, Math.max(matRect.y, y));
        ctx.lineTo(lx, Math.min(matRect.y + matRect.h, y + dashLen));
        ctx.stroke();
      }
    }

    // Subtle corner registration ticks on cutting mat (journal drafting feel)
    const tick = Math.round(7 * scale);
    ctx.strokeStyle = 'rgba(140, 115, 85, 0.22)';
    ctx.lineWidth = 1.2;
    const corners: Array<[number, number, number, number]> = [
      [matRect.x + 8 * scale, matRect.y + 8 * scale, 1, 1],
      [matRect.x + matRect.w - 8 * scale, matRect.y + 8 * scale, -1, 1],
      [matRect.x + 8 * scale, matRect.y + matRect.h - 8 * scale, 1, -1],
      [matRect.x + matRect.w - 8 * scale, matRect.y + matRect.h - 8 * scale, -1, -1],
    ];
    for (const [cx0, cy0, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + dy * tick);
      ctx.lineTo(cx0, cy0);
      ctx.lineTo(cx0 + dx * tick, cy0);
      ctx.stroke();
    }

    // Responsive Bottom Defense / Tear-Capture Sightline (glows amber when words fly to slots, crimson when cards approach)
    const dangerRatio = core.getSpeedTelemetry().dangerRatio;
    const hasFlying = core.flyingTiles.length > 0;
    const baselineY = matRect.y + matRect.h - Math.round(13 * scale);
    const lineColor =
      dangerRatio > 0.65
        ? `rgba(220, 38, 38, ${0.28 + Math.min(0.45, (dangerRatio - 0.65) * 1.1)})`
        : hasFlying
        ? 'rgba(217, 119, 6, 0.42)'
        : inOverdrive
        ? 'rgba(217, 119, 6, 0.28)'
        : 'rgba(140, 115, 85, 0.22)';

    ctx.save();
    ctx.setLineDash([5 * scale, 4 * scale]);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = hasFlying || dangerRatio > 0.65 ? 1.4 : 1.05;
    ctx.beginPath();
    ctx.moveTo(matRect.x + 14 * scale, baselineY - Math.round(9 * scale));
    ctx.lineTo(matRect.x + matRect.w - 14 * scale, baselineY - Math.round(9 * scale));
    ctx.stroke();
    ctx.restore();

    ctx.font = `700 ${this.fs(9.3, scale, 8.6)}px ${FONT_STACK}`;
    ctx.fillStyle =
      dangerRatio > 0.65
        ? 'rgba(185, 28, 28, 0.72)'
        : hasFlying
        ? 'rgba(180, 83, 9, 0.76)'
        : 'rgba(138, 117, 92, 0.50)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sightLabel =
      dangerRatio > 0.65
        ? '压顶警戒 · 划切废字或反击击退'
        : hasFlying
        ? '正在拆词装槽 · 凑齐矛头+动+语气甩回'
        : '划切废字减速 · 点选橙色【动】字装槽';
    ctx.fillText(sightLabel, matRect.x + matRect.w * 0.5, baselineY);

    ctx.restore();
  }

  private doesTokenMatchRevealedWeakness(tok: BannerToken, core: GameCore): boolean {
    if (!core.bossWeaknessRevealed || tok.isGarbled || tok.isFakeGold) return false;
    switch (core.bossWeaknessKind) {
      case 'retort':
        return tok.text === '？';
      case 'madness':
        return tok.text === '！' || tok.text === '！！！';
      case 'blame':
        return (
          tok.speakerSide === 'boss' ||
          ['你', '老板', '改', '搞', '做', '完', '发', '跑', '顶', '帮', '归', '背', '担'].includes(tok.text)
        );
      case 'slacker':
        return (
          tok.speakerSide === 'self' ||
          ['不', '走', '下', '班', '钱', '嘛', '吧', '睡', '赔'].includes(tok.text)
        );
    }
  }

  private drawSentenceBanner(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    banner: SentenceBanner
  ): void {
    const { arenaRect, scale } = core.layout;
    const rad = Math.round(10 * scale);
    const isMentionAll = banner.specialKind === 'mention_all';
    const isRecalling = banner.specialKind === 'recalling';
    const isFrozen = banner.freezeTimer > 0;
    const inOverdrive = core.overdriveTimer > 0;
    const swayPhase = banner.swayPhase ?? banner.id * 0.9;
    const isMovingDown = !isFrozen && !inOverdrive && banner.vy > 3 * scale;
    const isRecoilingUp = banner.vy < -10 * scale;
    const approachRatio = Math.max(
      0,
      Math.min(1, (banner.y + banner.h - arenaRect.y) / Math.max(1, arenaRect.h))
    );
    const isPressingClose = approachRatio > 0.62 && !isFrozen && !inOverdrive;
    const isCriticalClose = approachRatio > 0.78 && !isFrozen && !inOverdrive;

    // 0. Projected contact shadow on the bottom defense line (darkens & widens as card bears down!)
    if (approachRatio > 0.25 && !inOverdrive) {
      const projAlpha = Math.min(0.32, (approachRatio - 0.25) * 0.42);
      const projW = banner.w * (0.62 + approachRatio * 0.34);
      const projH = (3.5 + approachRatio * 4.5) * scale;
      const projX = banner.x + (banner.w - projW) * 0.5;
      const projY = arenaRect.y + arenaRect.h - Math.round(21 * scale);
      ctx.save();
      ctx.fillStyle = isCriticalClose
        ? `rgba(220, 38, 38, ${(projAlpha * 1.15).toFixed(2)})`
        : `rgba(92, 67, 40, ${projAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(projX + projW * 0.5, projY, projW * 0.5, projH * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 1. Manga slipstream speed-lines trailing ABOVE the card (clearly reads as downward motion!)
    if (isMovingDown || isRecoilingUp) {
      const speedNorm = Math.min(1.6, Math.abs(banner.vy) / Math.max(1, 26 * scale));
      const streakCount = 5;
      const baseLen = (10 + speedNorm * 12 + approachRatio * 8) * scale;
      ctx.save();
      ctx.strokeStyle = isRecoilingUp
        ? 'rgba(2, 132, 199, 0.45)'
        : isCriticalClose || isMentionAll
        ? 'rgba(220, 38, 38, 0.36)'
        : 'rgba(138, 108, 73, 0.26)';
      ctx.lineWidth = 1.35 * scale;
      ctx.lineCap = 'round';
      for (let i = 0; i < streakCount; i++) {
        const frac = (i + 0.5) / streakCount;
        const sx = banner.x + banner.w * (0.1 + frac * 0.8);
        const phase = (core.totalTime * (isRecoilingUp ? 9 : 4.2 + speedNorm * 1.8) + i * 0.37 + swayPhase) % 1;
        const len = baseLen * (0.55 + 0.45 * Math.sin((i + 1) * 1.9));
        if (isRecoilingUp) {
          const sy0 = banner.y + banner.h + phase * 8 * scale;
          ctx.globalAlpha = (1 - phase) * 0.65;
          ctx.beginPath();
          ctx.moveTo(sx, sy0);
          ctx.lineTo(sx, sy0 + len);
          ctx.stroke();
        } else {
          const sy0 = banner.y - 2 * scale - phase * 10 * scale;
          ctx.globalAlpha = (1 - phase) * (0.35 + approachRatio * 0.38);
          ctx.beginPath();
          ctx.moveTo(sx, sy0);
          ctx.lineTo(sx, sy0 - len);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Animated downward-marching pressure chevrons directly below the card (pressing toward player!)
    if (isMovingDown && arenaRect.y + arenaRect.h - (banner.y + banner.h) > 18 * scale) {
      const chevCx = banner.x + banner.w * 0.5;
      const chevSpan = Math.min(banner.w * 0.52, 120 * scale);
      const chevCol = isCriticalClose || isMentionAll ? '#DC2626' : isPressingClose ? '#D97706' : '#9E7D54';
      const march = (core.totalTime * (2.6 + approachRatio * 2.2)) % 1;
      ctx.save();
      ctx.strokeStyle = chevCol;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let row = 0; row < 2; row++) {
        const u = (march + row * 0.5) % 1;
        const cy = banner.y + banner.h + (4 + u * 16) * scale;
        const alpha = Math.sin(u * Math.PI) * (0.28 + approachRatio * 0.44);
        ctx.globalAlpha = alpha;
        ctx.lineWidth = (1.4 + approachRatio * 0.6) * scale;
        for (const xOff of [-chevSpan * 0.45, 0, chevSpan * 0.45]) {
          const x0 = chevCx + xOff;
          ctx.beginPath();
          ctx.moveTo(x0 - 5 * scale, cy - 2.4 * scale);
          ctx.lineTo(x0, cy + 2.2 * scale);
          ctx.lineTo(x0 + 5 * scale, cy - 2.4 * scale);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Card Transform: subtle perspective loom (grows heavier as it approaches) + organic sway + urgent tremor
    ctx.save();
    const cx = banner.x + banner.w * 0.5;
    const cy = banner.y + banner.h * 0.5;
    const spawnPop = banner.spawnAnim && banner.spawnAnim > 0 ? banner.spawnAnim * 0.035 : 0;
    const loomScale = 0.975 + approachRatio * 0.045 + spawnPop;
    const swayAngle = isMovingDown
      ? Math.sin(core.totalTime * 2.6 + swayPhase) * 0.007
      : 0;
    const tremorX = isCriticalClose ? Math.sin(core.totalTime * 48 + banner.id) * 1.15 * scale : 0;
    const tremorY = isCriticalClose ? Math.cos(core.totalTime * 42 + banner.id) * 0.6 * scale : 0;
    ctx.translate(cx + tremorX, cy + tremorY);
    ctx.rotate(swayAngle);
    ctx.scale(loomScale, loomScale);
    ctx.translate(-cx, -cy);

    // Subtle angled kraft under-slip (shifts slightly backward when falling to suggest paper inertia)
    ctx.save();
    ctx.translate(cx, cy + (isMovingDown ? -1.4 : 1.6) * scale);
    ctx.rotate(banner.id % 2 === 0 ? 0.009 : -0.009);
    this.fillRoundRect(
      ctx,
      -banner.w * 0.5,
      -banner.h * 0.5,
      banner.w,
      banner.h,
      rad,
      isMentionAll || isCriticalClose ? '#F6CFD4' : isFrozen ? '#D6ECFA' : '#E7D8BE'
    );
    ctx.restore();

    // Progressive looming drop shadow (heavier & deeper as Boss's words close in)
    ctx.save();
    ctx.shadowColor = isCriticalClose
      ? 'rgba(185, 28, 28, 0.28)'
      : `rgba(74, 53, 32, ${(0.14 + approachRatio * 0.14).toFixed(2)})`;
    ctx.shadowBlur = (6 + approachRatio * 9) * scale;
    ctx.shadowOffsetY = (2.5 + approachRatio * 6) * scale;
    const cardBg =
      banner.hitFlash > 0.2
        ? '#FEF3C7'
        : isFrozen
        ? '#F2FAFE'
        : isCriticalClose
        ? '#FFF5F5'
        : '#FCF7EC';
    this.fillRoundRect(ctx, banner.x, banner.y, banner.w, banner.h, rad, cardBg);
    ctx.restore();

    const cardBorder =
      isMentionAll || isCriticalClose
        ? '#DC2626'
        : isRecalling || isPressingClose
        ? '#D97706'
        : isFrozen
        ? '#0284C7'
        : '#856946';

    // Header band inside chat message memo card + clipped bottom pressure progress bar
    const headerBg =
      isMentionAll || isCriticalClose
        ? '#FEE2E2'
        : isRecalling || isPressingClose
        ? '#FEF3C7'
        : isFrozen
        ? '#E0F2FE'
        : '#EFE2CB';
    ctx.save();
    this.roundRectPath(ctx, banner.x, banner.y, banner.w, banner.h, rad);
    ctx.clip();
    ctx.fillStyle = headerBg;
    ctx.fillRect(banner.x, banner.y, banner.w, banner.headerH);
    // Subtle perforated dashed memo tear-line under header
    ctx.setLineDash([3 * scale, 2.5 * scale]);
    ctx.strokeStyle = 'rgba(124, 92, 56, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(banner.x + 6 * scale, banner.y + banner.headerH - 0.5);
    ctx.lineTo(banner.x + banner.w - 6 * scale, banner.y + banner.headerH - 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    this.drawKraftGrain(ctx, banner.x, banner.y + banner.headerH, banner.w, banner.h - banner.headerH, banner.id, scale);

    // Bottom impending-pressure bar along the bottom edge of the falling card
    if (!inOverdrive && core.tutorialStep === 0) {
      const barH = Math.max(2.5, Math.round(3 * scale));
      const barY = banner.y + banner.h - barH;
      ctx.fillStyle = 'rgba(133, 105, 70, 0.14)';
      ctx.fillRect(banner.x, barY, banner.w, barH);
      ctx.fillStyle = isCriticalClose
        ? '#DC2626'
        : isPressingClose
        ? '#EA580C'
        : isFrozen
        ? '#0284C7'
        : '#D97706';
      ctx.fillRect(banner.x, barY, banner.w * approachRatio, barH);
    }
    ctx.restore();

    this.strokeRoundRect(
      ctx,
      banner.x,
      banner.y,
      banner.w,
      banner.h,
      rad,
      cardBorder,
      isMentionAll || isRecalling || isCriticalClose ? 2.1 : isPressingClose ? 1.8 : 1.55
    );

    // Header label + special indicator
    const hCy = banner.y + banner.headerH * 0.5;
    if (isMentionAll || isCriticalClose) {
      this.drawVectorIcon(ctx, 'siren', banner.x + 12 * scale, hCy, 11 * scale, '#DC2626');
    } else if (isRecalling) {
      this.drawVectorIcon(ctx, 'warning', banner.x + 12 * scale, hCy, 11 * scale, '#D97706');
    } else if (isFrozen) {
      this.drawVectorIcon(ctx, 'sparkle', banner.x + 12 * scale, hCy, 11 * scale, '#0284C7');
    } else {
      // Tiny animated downward dispatch arrow bullet replacing static dot
      const bob = isMovingDown ? Math.sin(core.totalTime * 6 + swayPhase) * 1.1 * scale : 0;
      const ax = banner.x + 11 * scale;
      const ay = hCy + bob;
      ctx.fillStyle = isPressingClose ? '#D97706' : '#B45309';
      ctx.beginPath();
      ctx.moveTo(ax, ay + 2.8 * scale);
      ctx.lineTo(ax - 2.8 * scale, ay - 1.6 * scale);
      ctx.lineTo(ax + 2.8 * scale, ay - 1.6 * scale);
      ctx.closePath();
      ctx.fill();
    }

    ctx.font = `800 ${this.fs(10.4, scale, 9.8)}px ${FONT_STACK}`;
    ctx.fillStyle = isMentionAll || isCriticalClose ? '#991B1B' : isRecalling ? '#92400E' : '#4A3520';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const hasUngildedPureVerb = banner.tokens.some(
      (tk) =>
        !tk.removed &&
        !tk.picked &&
        !tk.isGarbled &&
        !tk.isKeyword &&
        tk.posTag === 'VERB' &&
        classifySpeakerSide(tk.text) === 'neutral'
    );
    const gildThreshold = banner.gildThreshold ?? 3;
    const gildProgress = Math.min(gildThreshold, banner.gildProgress ?? 0);
    const showGildDone = core.tutorialStep === 0 && Boolean(banner.gildedBySlice);
    const showGildProgress = core.tutorialStep === 0 && !banner.gildedBySlice && hasUngildedPureVerb && gildThreshold > 0;
    const headerRightReserve = showGildProgress || showGildDone ? 92 * scale : 72 * scale;
    const tagLeft = isMentionAll || isCriticalClose || isRecalling || isFrozen ? banner.x + 22 * scale : banner.x + 18 * scale;
    ctx.fillText(this.truncateText(ctx, banner.chatTag, banner.w - headerRightReserve), tagLeft, hCy + 0.5);

    if (isRecalling && banner.maxRecallTimer > 0) {
      const remTxt = `${banner.recallTimer.toFixed(1)}s`;
      ctx.font = `900 ${this.fs(10.5, scale, 10)}px ${MONO_STACK}`;
      ctx.fillStyle = '#DC2626';
      ctx.textAlign = 'right';
      ctx.fillText(remTxt, banner.x + banner.w - 8 * scale, hCy + 0.5);
    } else if (isFrozen) {
      ctx.font = `800 ${this.fs(10, scale, 10)}px ${FONT_STACK}`;
      ctx.fillStyle = '#0284C7';
      ctx.textAlign = 'right';
      ctx.fillText('已冰冻', banner.x + banner.w - 8 * scale, hCy + 0.5);
    } else if (isCriticalClose) {
      const blink = 0.65 + 0.35 * Math.sin(core.totalTime * 14);
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.font = `900 ${this.fs(9.8, scale, 9.2)}px ${FONT_STACK}`;
      ctx.fillStyle = '#DC2626';
      ctx.textAlign = 'right';
      ctx.fillText('即将压顶!', banner.x + banner.w - 8 * scale, hCy + 0.5);
      ctx.restore();
    } else if (showGildDone) {
      // Golden refined stamp badge on header right (procedural star icon, zero emoji)
      const pillW = Math.round(52 * scale);
      const pillH = Math.round(14 * scale);
      const pillX = banner.x + banner.w - pillW - 6 * scale;
      const pillY = hCy - pillH * 0.5;
      this.fillRoundRect(ctx, pillX, pillY, pillW, pillH, 4 * scale, '#FEF08A');
      this.strokeRoundRect(ctx, pillX, pillY, pillW, pillH, 4 * scale, '#D97706', 1.1);
      this.drawStarIcon(ctx, pillX + 8.5 * scale, hCy, 3.6 * scale, '#F59E0B', '#B45309');
      ctx.font = `800 ${this.fs(8.6, scale, 8)}px ${FONT_STACK}`;
      ctx.fillStyle = '#92400E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('已镀金', pillX + 15 * scale, hCy + 0.4);
    } else if (showGildProgress) {
      // Compact Slice-to-Gild progress pill with procedural golden pips
      const pipCount = Math.min(4, gildThreshold);
      const pipR = 2.4 * scale;
      const pipGap = 6.6 * scale;
      const pipsW = (pipCount - 1) * pipGap + pipR * 2;
      const pillW = Math.round(44 * scale + pipsW);
      const pillH = Math.round(14 * scale);
      const pillX = banner.x + banner.w - pillW - 6 * scale;
      const pillY = hCy - pillH * 0.5;
      const hasAny = gildProgress > 0;
      this.fillRoundRect(ctx, pillX, pillY, pillW, pillH, 4 * scale, hasAny ? '#FEF9C3' : 'rgba(255, 251, 235, 0.78)');
      this.strokeRoundRect(ctx, pillX, pillY, pillW, pillH, 4 * scale, hasAny ? '#D97706' : '#C9B38C', 1.0);
      ctx.font = `800 ${this.fs(8.4, scale, 7.8)}px ${FONT_STACK}`;
      ctx.fillStyle = hasAny ? '#B45309' : '#7C6244';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('切字镀金', pillX + 4.5 * scale, hCy + 0.4);
      const pipStartX = pillX + 40 * scale;
      for (let p = 0; p < pipCount; p++) {
        const px = pipStartX + p * pipGap;
        ctx.beginPath();
        ctx.arc(px, hCy, pipR, 0, Math.PI * 2);
        if (p < gildProgress) {
          ctx.fillStyle = '#F59E0B';
          ctx.fill();
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#EFE4CF';
          ctx.fill();
          ctx.strokeStyle = '#BFA885';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }
    } else if (isPressingClose) {
      ctx.font = `800 ${this.fs(9.6, scale, 9)}px ${FONT_STACK}`;
      ctx.fillStyle = '#C2410C';
      ctx.textAlign = 'right';
      ctx.fillText('逼近中', banner.x + banner.w - 8 * scale, hCy + 0.5);
    } else if (isMovingDown && core.tutorialStep === 0) {
      ctx.font = `700 ${this.fs(9.2, scale, 8.6)}px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(133, 105, 70, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText('下压中', banner.x + banner.w - 8 * scale, hCy + 0.5);
    }

    // Individual Character Tiles inside banner (removed tiles leave perforated tear-out or shred scars!)
    for (const tok of banner.tokens) {
      if (tok.removed) {
        const gx = banner.x + tok.localX;
        const gy = banner.y + tok.localY;
        const gw = tok.w;
        const gh = tok.h - Math.round(2 * scale);
        const gradRad = Math.round(6 * scale);
        ctx.save();
        if (tok.picked) {
          // Perforated memo cutout showing the exact word torn out into the sentence slots
          this.fillRoundRect(ctx, gx + 1, gy + 1, gw - 2, gh - 2, gradRad, 'rgba(217, 119, 6, 0.08)');
          ctx.setLineDash([3 * scale, 2.5 * scale]);
          this.strokeRoundRect(
            ctx,
            gx + 1,
            gy + 1,
            gw - 2,
            gh - 2,
            gradRad,
            tok.posTag === 'VERB' ? 'rgba(217, 119, 6, 0.48)' : 'rgba(2, 132, 199, 0.42)',
            1.15
          );
          ctx.setLineDash([]);
          ctx.font = `800 ${this.fs(tok.text.length >= 2 ? 10.6 : 13.5, scale, tok.text.length >= 2 ? 9.4 : 11.5)}px ${FONT_STACK}`;
          ctx.fillStyle = 'rgba(120, 95, 68, 0.24)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tok.text, gx + gw * 0.5, gy + gh * 0.48);
        } else {
          // Subtle shredded paper gap where waste character was sliced away
          ctx.setLineDash([2.5 * scale, 3 * scale]);
          this.strokeRoundRect(ctx, gx + 2, gy + 2, gw - 4, gh - 4, gradRad, 'rgba(148, 125, 96, 0.22)', 0.9);
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(180, 148, 110, 0.26)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(gx + 5 * scale, gy + gh - 5 * scale);
          ctx.lineTo(gx + gw - 5 * scale, gy + 5 * scale);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      this.drawBannerToken(ctx, core, banner, tok);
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
    const shakeOff = tok.shakeTimer > 0 ? Math.sin(core.totalTime * 55) * 3 * scale : 0;
    const popY = tok.popImpulse ? -tok.popImpulse * 4 * scale : 0;
    const tx = banner.x + tok.localX + shakeOff;
    const ty = banner.y + tok.localY + popY;
    const tw = tok.w;
    const th = tok.h;
    const lipOff = Math.round(2 * scale);
    const faceH = Math.max(16, th - lipOff);
    const rad = Math.round(6.5 * scale);

    const isTutorialFreezeTarget =
      core.tutorialStep === 4 && (tok.specialFunc === 'freeze' || tok.text === '不');
    const isFreeze = tok.specialFunc === 'freeze' || isTutorialFreezeTarget;
    const isGold = tok.isKeyword && !tok.isFakeGold;
    const isFakeGold = Boolean(tok.isFakeGold);
    const isGarbled = Boolean(tok.isGarbled);
    const isVerbTile = tok.posTag === 'VERB' && !isGarbled;
    const isSubTile = tok.posTag === 'SUB' && !isGarbled;
    const matchesWeakness = this.doesTokenMatchRevealedWeakness(tok, core);
    const wkPal = this.getWeaknessPalette(core.bossWeaknessKind);

    // Dynamic context guide: once a spearhead (老板/我) is loaded and no pure verb is seated/flying yet,
    // spotlight pure VERB tiles with a pulsing anchor + miniature downward arrow icon!
    const hasLoadedSpearhead =
      core.isSpeakerSideEnabled() &&
      core.state === 'PLAYING' &&
      core.sentenceSlots.some((t) => t !== null && (t.speakerSide === 'self' || t.speakerSide === 'boss'));
    const hasLoadedPureVerb =
      hasLoadedSpearhead &&
      (core.sentenceSlots.some((t) => t !== null && t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self') ||
        core.flyingTiles.some((f) => f.posTag === 'VERB' && f.tileData.speakerSide !== 'boss' && f.tileData.speakerSide !== 'self'));
    const highlightNeededVerb =
      hasLoadedSpearhead &&
      !hasLoadedPureVerb &&
      isVerbTile &&
      !isFakeGold &&
      tok.speakerSide !== 'boss' &&
      tok.speakerSide !== 'self';

    // 3D Bottom Lip kept cleanly inside token bounds for crisp row breathing room
    const lipColor = isGold
      ? '#D97706'
      : isFakeGold
      ? '#9333EA'
      : isFreeze
      ? '#0284C7'
      : isGarbled
      ? '#475569'
      : highlightNeededVerb
      ? '#C2410C'
      : isVerbTile
      ? '#C87F2D'
      : isSubTile
      ? '#8CB4D2'
      : matchesWeakness
      ? wkPal.border
      : '#C2AA86';
    this.fillRoundRect(ctx, tx, ty + lipOff, tw, faceH, rad, lipColor);

    // Tile Body — distinct warm amber paper for VERB vs crisp cool parchment-blue for SUB
    let bodyFill: string | CanvasGradient = '#FFFFFF';
    let borderColor = '#8A6C49';
    if (isGold) {
      const goldGrad = ctx.createLinearGradient(0, ty, 0, ty + faceH);
      goldGrad.addColorStop(0, '#FEF9C3');
      goldGrad.addColorStop(1, '#FDE68A');
      bodyFill = goldGrad;
      borderColor = '#D97706';
    } else if (isFakeGold) {
      bodyFill = '#FEF9C3';
      borderColor = '#9333EA';
    } else if (isFreeze) {
      bodyFill = '#E0F2FE';
      borderColor = '#0284C7';
    } else if (isGarbled) {
      bodyFill = '#E2E8F0';
      borderColor = '#64748B';
    } else if (isVerbTile) {
      const verbGrad = ctx.createLinearGradient(0, ty, 0, ty + faceH);
      verbGrad.addColorStop(0, '#FFFDF5');
      verbGrad.addColorStop(1, '#FDECC7');
      bodyFill = verbGrad;
      borderColor = highlightNeededVerb ? '#EA580C' : '#C26617';
    } else if (isSubTile) {
      const subGrad = ctx.createLinearGradient(0, ty, 0, ty + faceH);
      subGrad.addColorStop(0, '#FAFDFF');
      subGrad.addColorStop(1, '#EAF4FC');
      bodyFill = subGrad;
      borderColor = matchesWeakness ? wkPal.accent : '#6B9AB8';
    } else {
      const tileGrad = ctx.createLinearGradient(0, ty, 0, ty + faceH);
      tileGrad.addColorStop(0, '#FFFDF9');
      tileGrad.addColorStop(1, '#F4ECFA');
      bodyFill = tileGrad;
      borderColor = matchesWeakness ? wkPal.accent : '#8B65C7';
    }

    this.fillRoundRect(ctx, tx, ty, tw, faceH, rad, bodyFill);

    // Clipped top POS color ribbon (SUB=sky blue, VERB=bold amber, PUNCT=violet) for instant peripheral read
    const posColor = this.getPosTagColor(tok.posTag);
    if (!isGarbled) {
      ctx.save();
      this.roundRectPath(ctx, tx, ty, tw, faceH, rad);
      ctx.clip();
      ctx.fillStyle = highlightNeededVerb ? '#EA580C' : posColor;
      ctx.globalAlpha = isGold ? 0.7 : isVerbTile ? 0.94 : 0.78;
      ctx.fillRect(tx, ty, tw, Math.max(2.2, (isVerbTile ? 3.1 : 2.3) * scale));
      ctx.restore();
    }

    this.strokeRoundRect(
      ctx,
      tx,
      ty,
      tw,
      faceH,
      rad,
      borderColor,
      highlightNeededVerb ? 2.1 : isGold || isFreeze || isVerbTile ? 1.75 : matchesWeakness ? 1.55 : 1.25
    );

    // Dynamic pulsing halo + procedural downward slot-in arrow when spearhead is waiting for a VERB!
    if (highlightNeededVerb && !isTutorialFreezeTarget) {
      const vPulse = 0.45 + 0.45 * Math.sin(core.totalTime * 7.5 + tok.id * 0.7);
      ctx.save();
      ctx.globalAlpha = vPulse;
      this.strokeRoundRect(ctx, tx - 1.6, ty - 1.6, tw + 3.2, faceH + 3.2, rad + 1.6, '#EA580C', 1.75);
      ctx.restore();

      // Procedural miniature downward arrow badge at top-left (zero emoji)
      const bob = Math.sin(core.totalTime * 8 + tok.id) * 1.1 * scale;
      const ax = tx + 6.2 * scale;
      const ay = ty + 7.2 * scale + bob;
      ctx.save();
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.moveTo(ax, ay + 2.8 * scale);
      ctx.lineTo(ax - 3.1 * scale, ay - 1.2 * scale);
      ctx.lineTo(ax - 1.1 * scale, ay - 1.2 * scale);
      ctx.lineTo(ax - 1.1 * scale, ay - 3.2 * scale);
      ctx.lineTo(ax + 1.1 * scale, ay - 3.2 * scale);
      ctx.lineTo(ax + 1.1 * scale, ay - 1.2 * scale);
      ctx.lineTo(ax + 3.1 * scale, ay - 1.2 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (matchesWeakness && !isTutorialFreezeTarget) {
      const wkPulse = 0.35 + 0.35 * Math.sin(core.totalTime * 6 + tok.id);
      ctx.save();
      ctx.globalAlpha = wkPulse;
      this.strokeRoundRect(ctx, tx - 1.2, ty - 1.2, tw + 2.4, faceH + 2.4, rad + 1.2, wkPal.accent, 1.4);
      ctx.restore();
    }

    // Tutorial highlight pulse
    if (isTutorialFreezeTarget) {
      const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 8);
      this.strokeRoundRect(ctx, tx - 2, ty - 2, tw + 4, faceH + 4, rad + 2, `rgba(2, 132, 199, ${0.4 + 0.5 * pulse})`, 2.2);
    }

    // Special corner badge (Star for Gold, Spark for Blast, Weakness dot for revealed weakness match)
    if (isGold) {
      this.drawStarIcon(ctx, tx + tw - 5.5 * scale, ty + 6.5 * scale, 3.4 * scale, '#F59E0B', '#B45309');
    } else if (isFakeGold) {
      this.drawVectorIcon(ctx, 'warning', tx + tw - 5.5 * scale, ty + 6.5 * scale, 6.2 * scale, '#9333EA');
    } else if (tok.specialFunc === 'blast') {
      this.drawVectorIcon(ctx, 'bolt', tx + tw - 5.5 * scale, ty + 6.5 * scale, 6.2 * scale, '#DC2626');
    } else if (matchesWeakness && !highlightNeededVerb) {
      ctx.beginPath();
      ctx.arc(tx + 5.5 * scale, ty + 6.8 * scale, 2.2 * scale, 0, Math.PI * 2);
      ctx.fillStyle = wkPal.accent;
      ctx.fill();
    }

    // Golden Slice-to-Gild alchemy shimmer burst when this verb just upgraded to Gold!
    if (tok.gildedAnim && tok.gildedAnim > 0) {
      const gAmt = tok.gildedAnim;
      ctx.save();
      ctx.globalAlpha = gAmt * 0.85;
      this.strokeRoundRect(
        ctx,
        tx - (1 + (1 - gAmt) * 5) * scale,
        ty - (1 + (1 - gAmt) * 5) * scale,
        tw + (2 + (1 - gAmt) * 10) * scale,
        faceH + (2 + (1 - gAmt) * 10) * scale,
        rad + 3 * scale,
        '#FACC15',
        2.6
      );
      this.roundRectPath(ctx, tx, ty, tw, faceH, rad);
      ctx.clip();
      ctx.fillStyle = `rgba(255, 251, 200, ${gAmt * 0.58})`;
      ctx.fillRect(tx, ty, tw, faceH);
      ctx.restore();
    }

    // Character Text (2-character compound workplace hotwords use crisp balanced sizing)
    const isCompoundTile = Boolean(tok.isCompound) || tok.text.length >= 2;
    ctx.font = `900 ${this.fs(isCompoundTile ? 12.4 : 15.2, scale, isCompoundTile ? 10.6 : 13)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isGarbled) {
      ctx.fillStyle = '#475569';
      ctx.fillText('▓?', tx + tw * 0.5, ty + faceH * 0.5);
    } else {
      ctx.fillStyle = isVerbTile ? '#3B1E08' : '#3B2818';
      ctx.fillText(tok.text, tx + tw * 0.5, ty + faceH * 0.42);
    }

    // High-contrast POS micro-badge at bottom-right (solid amber pill for 动 / 热词 so verbs pop at a glance!)
    if (!isGarbled) {
      const posLabel = tok.isCompound
        ? '热词'
        : tok.posTag === 'SUB'
        ? '主'
        : tok.posTag === 'VERB'
        ? '动'
        : '标';
      const posPillBg =
        tok.isCompound
          ? highlightNeededVerb
            ? '#DC2626'
            : '#EA580C'
          : tok.posTag === 'VERB'
          ? highlightNeededVerb
            ? '#EA580C'
            : '#D97706'
          : tok.posTag === 'SUB'
          ? '#DCEFFA'
          : '#EFE2FC';
      const posPillText = tok.posTag === 'VERB' || tok.isCompound ? '#FFFFFF' : posColor;
      const badgeW = Math.round((tok.isCompound ? 20.5 : tok.posTag === 'VERB' ? 12.2 : 11.2) * scale);
      const badgeH = Math.round((tok.posTag === 'VERB' ? 11 : 10.2) * scale);
      const bx = tx + tw - badgeW - 2.1 * scale;
      const by = ty + faceH - badgeH - 1.9 * scale;
      this.fillRoundRect(ctx, bx, by, badgeW, badgeH, 2.8 * scale, posPillBg);
      ctx.font = `900 ${this.fs(tok.isCompound ? 7.4 : 7.9, scale, 6.8)}px ${FONT_STACK}`;
      ctx.fillStyle = posPillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(posLabel, bx + badgeW * 0.5, by + badgeH * 0.5 + 0.3);
    }
  }

  private getPosTagColor(tag: WordPosTag): string {
    if (tag === 'SUB') return '#0284C7';
    if (tag === 'VERB') return '#D97706';
    return '#7C3AED';
  }

  private drawTutorialOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { arenaRect: r, scale } = core.layout;
    const pad = Math.round(10 * scale);
    const boxW = r.w - pad * 2;
    const boxH = Math.round(38 * scale);
    const boxX = r.x + pad;
    const boxY = r.y + Math.round(6 * scale);

    const removeSlotIdx = core.getTutorialSlotToRemove();
    const removeTile = removeSlotIdx >= 0 ? core.sentenceSlots[removeSlotIdx] : null;
    const isDeleteHint = Boolean(removeTile);

    this.fillRoundRect(ctx, boxX, boxY + 2, boxW, boxH, 8 * scale, 'rgba(74, 55, 30, 0.16)');
    this.fillRoundRect(ctx, boxX, boxY, boxW, boxH, 8 * scale, isDeleteHint ? '#FFF5F5' : '#FFFDF8');
    this.strokeRoundRect(ctx, boxX, boxY, boxW, boxH, 8 * scale, isDeleteHint ? '#DC2626' : '#0284C7', 1.8);

    const stepMsgs: Record<number, string> = {
      1: '第1步：横划切碎废字，或直接点下方【老板·反杀】！',
      2: '第2步：点【老板】+ 橙色【动】字 +【！】把活甩回给老板',
      3: '反杀已成句！点下方【甩回去！】看老板当场破防！',
      4: '第2波：先横划切碎蓝边【不】字，冰冻减速大饼！',
      5: '忍耐被压低！点【我·苟住】+ 金色【动】字 +【！】回血蓄怒',
      6: '太极苟住就位！点【甩回去！】回血降速再自由反杀！',
    };
    const msg = isDeleteHint
      ? `【${removeTile!.text}】多余/占格！点句槽里的红框【${removeTile!.text}】删掉腾位`
      : stepMsgs[core.tutorialStep] ?? '自由拆词反杀老板！';

    // Skip tutorial button on right
    const skipW = Math.round(62 * scale);
    const skipH = Math.round(24 * scale);
    const skipRect: Rect = {
      x: boxX + boxW - skipW - 6 * scale,
      y: boxY + (boxH - skipH) * 0.5,
      w: skipW,
      h: skipH,
    };
    this.fillRoundRect(ctx, skipRect.x, skipRect.y, skipRect.w, skipRect.h, 5 * scale, '#FAF5EC');
    this.strokeRoundRect(ctx, skipRect.x, skipRect.y, skipRect.w, skipRect.h, 5 * scale, '#BFA885', 1.2);
    ctx.font = `700 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = '#574432';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('跳过教学', skipRect.x + skipW * 0.5, skipRect.y + skipH * 0.5 + 0.5);
    this.pushButton(core, 'btn_skip_tut', skipRect, () => core.skipTutorial());

    this.drawVectorIcon(ctx, isDeleteHint ? 'siren' : 'sparkle', boxX + 14 * scale, boxY + boxH * 0.5, 13 * scale, isDeleteHint ? '#DC2626' : '#0284C7');
    ctx.font = `800 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = isDeleteHint ? '#991B1B' : COLORS.inkDark;
    ctx.textAlign = 'left';
    ctx.fillText(
      this.truncateText(ctx, msg, skipRect.x - boxX - 30 * scale),
      boxX + 25 * scale,
      boxY + boxH * 0.5 + 0.5
    );

    if (core.state === 'PLAYING' && core.banners.length > 0) {
      this.drawTutorialArenaMotionGuide(ctx, core);
    }
  }

  private drawTutorialArenaMotionGuide(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const banner = core.banners[0];
    if (!banner) return;
    const { scale } = core.layout;
    const step = core.tutorialStep;

    // Steps 1 & 4: Animated horizontal/diagonal razor swipe line + gliding finger pointer
    if (step === 1 || step === 4) {
      let startX = 0;
      let startY = 0;
      let endX = 0;
      let endY = 0;
      let highlightRects: Rect[] = [];

      if (step === 4) {
        const freezeTok = banner.tokens.find(
          (tk) => !tk.removed && (tk.specialFunc === 'freeze' || tk.text === '不')
        );
        if (!freezeTok) return;
        const tx = banner.x + freezeTok.localX;
        const ty = banner.y + freezeTok.localY;
        highlightRects = [{ x: tx, y: ty, w: freezeTok.w, h: freezeTok.h }];
        startX = tx - 20 * scale;
        startY = ty - 6 * scale;
        endX = tx + freezeTok.w + 20 * scale;
        endY = ty + freezeTok.h + 6 * scale;
      } else {
        // Find contiguous filler run on the same row (exclude keywords and punctuation)
        const alive = banner.tokens.filter((tk) => !tk.removed);
        let bestRun: BannerToken[] = [];
        let curRun: BannerToken[] = [];
        for (const tk of alive) {
          const sliceable = !tk.isKeyword && tk.posTag !== 'PUNCT' && tk.posTag !== 'SUB';
          const sameRow =
            curRun.length === 0 || Math.abs(tk.localY - curRun[curRun.length - 1].localY) < 4 * scale;
          if (sliceable && sameRow) {
            curRun.push(tk);
          } else {
            if (curRun.length > bestRun.length) bestRun = curRun;
            curRun = sliceable ? [tk] : [];
          }
        }
        if (curRun.length > bestRun.length) bestRun = curRun;
        if (bestRun.length === 0) {
          const fallback = alive.find((tk) => !tk.isKeyword && tk.posTag !== 'PUNCT');
          if (!fallback) return;
          bestRun = [fallback];
        }
        const spanTokens = bestRun.slice(0, Math.min(4, bestRun.length));
        const first = spanTokens[0];
        const last = spanTokens[spanTokens.length - 1];
        highlightRects = spanTokens.map((tk) => ({
          x: banner.x + tk.localX,
          y: banner.y + tk.localY,
          w: tk.w,
          h: tk.h,
        }));
        startX = banner.x + first.localX - 16 * scale;
        startY = banner.y + first.localY + first.h * 0.56 - 4 * scale;
        endX = banner.x + last.localX + last.w + 18 * scale;
        endY = banner.y + last.localY + last.h * 0.44 + 4 * scale;
      }

      const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 7);
      const targetColor = step === 4 ? '#0284C7' : '#DC2626';

      // Pulsing highlight frames around target sliceable tokens
      ctx.save();
      ctx.strokeStyle = step === 4 ? `rgba(2, 132, 199, ${0.42 + 0.42 * pulse})` : `rgba(220, 38, 38, ${0.38 + 0.42 * pulse})`;
      ctx.lineWidth = Math.max(1.8, 2.2 * scale);
      for (const hr of highlightRects) {
        this.strokeRoundRect(ctx, hr.x - 2 * scale, hr.y - 2 * scale, hr.w + 4 * scale, hr.h + 4 * scale, 7 * scale, ctx.strokeStyle, 2);
      }

      // Faint dashed guide track showing full swipe path
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.strokeStyle = step === 4 ? 'rgba(2, 132, 199, 0.35)' : 'rgba(220, 38, 38, 0.32)';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated sweeping slash blade + trailing tail + gliding pointer hand
      const period = 1.55;
      const phase = (core.totalTime % period) / period;
      if (phase < 0.72) {
        const rawT = phase / 0.72;
        const headT = 1 - Math.pow(1 - rawT, 2.4);
        const tailT = Math.max(0, headT - 0.48);
        const hx = startX + (endX - startX) * headT;
        const hy = startY + (endY - startY) * headT;
        const tx = startX + (endX - startX) * tailT;
        const ty = startY + (endY - startY) * tailT;

        ctx.lineCap = 'round';
        ctx.strokeStyle = step === 4 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(232, 62, 76, 0.42)';
        ctx.lineWidth = 8 * scale;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.strokeStyle = targetColor;
        ctx.lineWidth = 3.5 * scale;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5 * scale;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        this.drawTutorialPointerHand(ctx, hx + 2 * scale, hy + 4 * scale, scale, -0.22, 0.85);
      } else {
        // Post-swipe impact fade & burst spark
        const fade = Math.max(0, 1 - (phase - 0.72) / 0.28);
        ctx.globalAlpha = fade;
        ctx.lineCap = 'round';
        ctx.strokeStyle = targetColor;
        ctx.lineWidth = 3 * scale * fade;
        ctx.beginPath();
        ctx.moveTo(startX + (endX - startX) * 0.35, startY + (endY - startY) * 0.35);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        this.drawStarIcon(ctx, endX - 6 * scale, endY, (7 + 4 * (1 - fade)) * scale, '#FDE047', targetColor);
      }
      ctx.restore();
      return;
    }

    // Steps 2 & 5: Animated tap-ring + bobbing finger pointer on next needed pure VERB tile in arena
    if (step === 2 || step === 5) {
      const nextTarget = this.getTutorialNextTarget(core);
      if (!nextTarget || nextTarget.kind !== 'arena_verb') return;

      const candidates = banner.tokens.filter(
        (tk) => !tk.removed && !tk.picked && tk.posTag === 'VERB' && classifySpeakerSide(tk.text) === 'neutral'
      );
      const targetTok =
        (nextTarget.preferGold ? candidates.find((tk) => tk.isKeyword) : undefined) ?? candidates[0];
      if (!targetTok) return;

      const tx = banner.x + targetTok.localX;
      const ty = banner.y + targetTok.localY;
      const tCx = tx + targetTok.w * 0.5;
      const tCy = ty + targetTok.h * 0.5;
      const tagColor = targetTok.isKeyword ? '#D97706' : this.getPosTagColor('VERB');

      const tapCycle = (core.totalTime % 1.05) / 1.05;
      const pressAmt = tapCycle < 0.35 ? Math.sin((tapCycle / 0.35) * Math.PI) : 0;
      const ringProgress = tapCycle;

      ctx.save();
      this.strokeRoundRect(
        ctx,
        tx - 2.5 * scale,
        ty - 2.5 * scale,
        targetTok.w + 5 * scale,
        targetTok.h + 5 * scale,
        8 * scale,
        tagColor,
        2.4
      );

      // Expanding tap ripple ring
      ctx.globalAlpha = Math.max(0, 1 - ringProgress) * 0.78;
      ctx.strokeStyle = tagColor;
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.arc(tCx, tCy, (10 + 18 * ringProgress) * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      this.drawTutorialPointerHand(
        ctx,
        tx + targetTok.w * 0.68,
        ty + targetTok.h * 0.72 + (1 - pressAmt) * 5 * scale,
        scale,
        -0.18,
        pressAmt
      );
      ctx.restore();
    }
  }

  private getTutorialNextTarget(
    core: GameCore
  ):
    | { kind: 'remove_slot'; slotIndex: number; color: string }
    | { kind: 'speaker_btn'; index: number; color: string }
    | { kind: 'arena_verb'; preferGold: boolean }
    | null {
    const step = core.tutorialStep;
    if (step !== 2 && step !== 5) return null;

    // Highest priority: if a conflicting or redundant tile blocks combo completion, guide player to delete it first!
    const removeSlotIdx = core.getTutorialSlotToRemove();
    if (removeSlotIdx >= 0) {
      return { kind: 'remove_slot', slotIndex: removeSlotIdx, color: '#DC2626' };
    }
    if (core.isTutorialSlotCapacityBlocked()) {
      return null;
    }

    const activeTiles: SlotTile[] = [
      ...core.sentenceSlots.filter((t): t is SlotTile => t !== null),
      ...core.flyingTiles.map((f) => f.tileData),
    ];
    const desiredSide = step === 2 ? 'boss' : 'self';
    const hasDesiredSide = activeTiles.some((t) => t.speakerSide === desiredSide);
    if (!hasDesiredSide) {
      return step === 2
        ? { kind: 'speaker_btn', index: 1, color: '#E11D48' }
        : { kind: 'speaker_btn', index: 0, color: '#0284C7' };
    }
    const hasPureVerb = activeTiles.some(
      (t) => t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self'
    );
    if (!hasPureVerb) {
      return { kind: 'arena_verb', preferGold: true };
    }
    const hasPunct = activeTiles.some((t) => t.posTag === 'PUNCT');
    if (!hasPunct) {
      return { kind: 'speaker_btn', index: 3, color: '#D97706' };
    }
    return null;
  }

  private drawTutorialPointerHand(
    ctx: CanvasRenderingContext2D,
    tipX: number,
    tipY: number,
    scale: number,
    angle = -0.18,
    press = 0
  ): void {
    const s = scale * (1 - press * 0.1);
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(angle);

    // Drop shadow behind comic gloved hand pointer
    ctx.shadowColor = 'rgba(42, 26, 12, 0.34)';
    ctx.shadowBlur = 5 * s;
    ctx.shadowOffsetX = 1.5 * s;
    ctx.shadowOffsetY = 3 * s;

    // Index finger pointing right at (0, 0) + compact cartoon palm & cuff
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-3.2 * s, 0.8 * s, -3.6 * s, 5.5 * s, -2.8 * s, 11 * s);
    ctx.lineTo(-6.2 * s, 9.2 * s);
    ctx.bezierCurveTo(-8.6 * s, 8.6 * s, -10.2 * s, 11.2 * s, -8.5 * s, 14 * s);
    ctx.lineTo(-3.4 * s, 21.5 * s);
    ctx.quadraticCurveTo(2.5 * s, 24.5 * s, 9.5 * s, 21.5 * s);
    ctx.lineTo(11.6 * s, 12.5 * s);
    ctx.bezierCurveTo(12.2 * s, 9.5 * s, 8.5 * s, 8.2 * s, 6.2 * s, 9.2 * s);
    ctx.lineTo(3.2 * s, 10.2 * s);
    ctx.bezierCurveTo(3.8 * s, 5.2 * s, 3.2 * s, 0.8 * s, 0, 0);
    ctx.closePath();

    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = Math.max(1.6, 1.9 * s);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle glove knuckle lines
    ctx.strokeStyle = 'rgba(124, 92, 56, 0.42)';
    ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.beginPath();
    ctx.moveTo(2.2 * s, 15.5 * s);
    ctx.lineTo(2.2 * s, 19.2 * s);
    ctx.moveTo(5.8 * s, 15.2 * s);
    ctx.lineTo(5.8 * s, 18.8 * s);
    ctx.stroke();

    ctx.restore();
  }

  // =========================================================================
  // BOTTOM ZONE: Player HUD + Combo Strip + Sentence Tray + Hero CTA
  // =========================================================================
  private drawBottomZone(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const {
      bottomZoneRect: r,
      sentenceFrameRect,
      sentenceSlotRects,
      enduranceRect,
      scale,
    } = core.layout;

    // Warm tactile stationery ledger background with subtle paper grain
    const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    grad.addColorStop(0, '#F5EFE3');
    grad.addColorStop(1, '#E8DEC9');
    ctx.fillStyle = grad;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    this.drawKraftGrain(ctx, r.x, r.y, r.w, r.h, 91, scale);

    // Subtle desk ledge bevel dividing cutting mat and lower control deck
    ctx.fillStyle = 'rgba(255, 253, 247, 0.65)';
    ctx.fillRect(r.x, r.y + 1.5, r.w, 1.5);
    ctx.strokeStyle = '#8C704E';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + r.w, r.y);
    ctx.stroke();

    // 1. Player Endurance (Emerald/Amber/Crimson) + Rebel Energy (Amber Gold)
    this.drawEnduranceHud(ctx, core);
    this.drawRebelEnergyBar(ctx, core);

    // 2. Live Combo & Weakness Feedback Memo Ribbon (quiet when idle, lights up when formed/weakness matched)
    const speakerEnabled = core.isSpeakerSideEnabled();
    const speakerRects = speakerEnabled ? core.layout.speakerTileRects : [];
    const stripY = enduranceRect.y + enduranceRect.h + Math.round(4.5 * scale);
    const stripBottomAnchor =
      speakerRects && speakerRects.length > 0 ? speakerRects[0].y : sentenceFrameRect.y;
    const stripH = Math.max(15, stripBottomAnchor - stripY - Math.round(4.5 * scale));
    const combo = core.activeComboMatch;
    const filled = core.sentenceSlots.filter((t): t is SlotTile => t !== null);
    const weakHint = getWeaknessProgressHint(
      core.bossWeaknessKind,
      combo,
      filled,
      core.bossWeaknessRevealed,
      speakerEnabled
    );
    const resHint =
      core.syntaxRuleMode === 'hard_all' && core.tutorialStep === 0
        ? getCompoundResonanceNextHint(core.sentenceSlots, combo)
        : null;

    const isFormed = Boolean(combo && combo.kind !== 'normal_counter');
    const isMirrorCombo = combo?.kind === 'mirror_reversal';
    const isSelfHealCombo = combo?.kind === 'self_abasement';
    const isActiveRibbon = weakHint.hit || isFormed;
    const pillBg = weakHint.hit
      ? '#E6F9EE'
      : isMirrorCombo
      ? '#FFF0F2'
      : isSelfHealCombo
      ? '#EDF8FF'
      : isFormed
      ? '#FEF6DC'
      : 'rgba(252, 248, 239, 0.78)';
    const pillBorder = weakHint.hit
      ? '#10B981'
      : isMirrorCombo
      ? '#E11D48'
      : isSelfHealCombo
      ? '#0284C7'
      : isFormed
      ? '#D97706'
      : 'rgba(181, 155, 118, 0.42)';
    const stripeCol = weakHint.hit
      ? '#059669'
      : isMirrorCombo
      ? '#E11D48'
      : isSelfHealCombo
      ? '#0284C7'
      : isFormed
      ? '#D97706'
      : '#C2AA86';
    const pillRect: Rect = {
      x: sentenceFrameRect.x,
      y: stripY,
      w: sentenceFrameRect.w,
      h: stripH,
    };
    this.fillRoundRect(ctx, pillRect.x, pillRect.y, pillRect.w, pillRect.h, 5.5 * scale, pillBg);
    this.strokeRoundRect(ctx, pillRect.x, pillRect.y, pillRect.w, pillRect.h, 5.5 * scale, pillBorder, isActiveRibbon ? 1.25 : 0.9);

    // Tactile left bookmark stripe inside memo ribbon
    this.fillRoundRect(
      ctx,
      pillRect.x + 1.5 * scale,
      pillRect.y + 2.5 * scale,
      3 * scale,
      Math.max(6, pillRect.h - 5 * scale),
      1.5 * scale,
      stripeCol
    );

    const midY = pillRect.y + pillRect.h * 0.5 + 0.4;
    ctx.font = `${isActiveRibbon ? '800' : '700'} ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    if (isFormed && combo) {
      ctx.textAlign = 'left';
      ctx.fillStyle = weakHint.hit
        ? '#047857'
        : isMirrorCombo
        ? '#BE123C'
        : isSelfHealCombo
        ? '#0369A1'
        : '#B45309';
      const leftLabel = core.activeResonanceLabels.length > 0
        ? `${combo.title} + ${core.activeResonanceLabels[0]}`
        : `${combo.title} · ${combo.effectLabel}`;
      ctx.fillText(this.truncateText(ctx, leftLabel, pillRect.w * 0.63), pillRect.x + 10 * scale, midY);

      ctx.textAlign = 'right';
      ctx.fillStyle = weakHint.hit ? '#059669' : '#786552';
      const rightTxt = resHint ?? weakHint.hint;
      ctx.fillText(this.truncateText(ctx, rightTxt, pillRect.w * 0.32), pillRect.x + pillRect.w - 7 * scale, midY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B533B';
      const speakerHint = speakerEnabled
        ? getSpeakerSidePreviewHint(core.sentenceSlots, core.syntaxRuleMode)
        : null;
      const guideStr = speakerHint ?? (combo ? combo.effectLabel : '点【老板/我】定矛头 + 句子【动】字 +【？/！】成句');
      ctx.fillText(this.truncateText(ctx, guideStr, pillRect.w * 0.64), pillRect.x + 10 * scale, midY);

      ctx.textAlign = 'right';
      const wkPal = this.getWeaknessPalette(core.bossWeaknessKind);
      ctx.fillStyle = weakHint.hit ? '#059669' : core.bossWeaknessRevealed ? wkPal.ink : '#9E7D54';
      ctx.fillText(this.truncateText(ctx, weakHint.hint, pillRect.w * 0.31), pillRect.x + pillRect.w - 7 * scale, midY);
    }

    // 2.5 Permanent Retort Spearhead Ammo Tray (我 / 老板 / ？ / ！) — keycap lip tucked cleanly inside sr.h!
    if (speakerEnabled && speakerRects && speakerRects.length > 0) {
      const loadedSide = filled.find((t) => t.speakerSide === 'self' || t.speakerSide === 'boss')?.speakerSide ?? null;
      const hasPureVerbLoaded = filled.some(
        (t) => t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self'
      );
      const hasToneLoaded = filled.some((t) => t.posTag === 'PUNCT');
      const needsToneNudge = core.state === 'PLAYING' && loadedSide !== null && hasPureVerbLoaded && !hasToneLoaded;
      const lowHpNudgeSelf =
        core.state === 'PLAYING' &&
        core.maxEndurance > 0 &&
        core.endurance / core.maxEndurance <= 0.4 &&
        loadedSide !== 'self';

      for (let i = 0; i < speakerRects.length && i < SPEAKER_SIDE_TILES.length; i++) {
        const sr = speakerRects[i];
        const tileInfo = SPEAKER_SIDE_TILES[i];
        const btnId = `btn_speaker_${i}`;
        this.pushButton(core, btnId, sr, () => core.tapSpeakerSideTile(tileInfo));

        const pressed = this.isPressed(core, btnId);
        const lipH = Math.round(2.2 * scale);
        const faceH = Math.max(18, sr.h - lipH);
        const yOff = pressed ? lipH * 0.75 : 0;
        const isSelf = tileInfo.speakerSide === 'self';
        const isBoss = tileInfo.speakerSide === 'boss';
        const isQuestion = tileInfo.text === '？';
        const isLoaded = (isSelf && loadedSide === 'self') || (isBoss && loadedSide === 'boss');
        const rad = 6.5 * scale;

        ctx.save();

        const lipColor = isSelf
          ? '#0284C7'
          : isBoss
          ? '#BE123C'
          : isQuestion
          ? '#8B5CF6'
          : '#D97706';
        const fillColor = isLoaded
          ? isSelf
            ? '#CBEBFB'
            : '#FFD3DA'
          : isSelf
          ? '#F2FAFF'
          : isBoss
          ? '#FFF3F5'
          : '#FFFDF8';
        const borderColor = isSelf
          ? '#0284C7'
          : isBoss
          ? '#E11D48'
          : isQuestion
          ? '#8B5CF6'
          : '#D97706';

        // Low-HP pulsing rescue glow on 「我」 OR tone-completion nudge on 「？/！」
        if (isSelf && lowHpNudgeSelf) {
          const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 7);
          this.strokeRoundRect(
            ctx,
            sr.x - 1.8 * scale,
            sr.y - 1.8 * scale,
            sr.w + 3.6 * scale,
            sr.h + 3.6 * scale,
            rad + 1.8 * scale,
            `rgba(2, 132, 199, ${0.36 + 0.44 * pulse})`,
            2.0
          );
        } else if (needsToneNudge && tileInfo.isPunct) {
          const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 7.5 + i);
          this.strokeRoundRect(
            ctx,
            sr.x - 1.6 * scale,
            sr.y - 1.6 * scale,
            sr.w + 3.2 * scale,
            sr.h + 3.2 * scale,
            rad + 1.6 * scale,
            isQuestion
              ? `rgba(139, 92, 246, ${0.35 + 0.45 * pulse})`
              : `rgba(217, 119, 6, ${0.35 + 0.45 * pulse})`,
            1.85
          );
        }

        // Tactile keycap 3D lip contained within sr.h + subtle paper drop shadow
        ctx.save();
        ctx.shadowColor = 'rgba(74, 53, 32, 0.12)';
        ctx.shadowBlur = 4 * scale;
        ctx.shadowOffsetY = 1.5 * scale;
        this.fillRoundRect(ctx, sr.x, sr.y + lipH, sr.w, faceH, rad, lipColor);
        ctx.restore();

        this.fillRoundRect(ctx, sr.x, sr.y + yOff, sr.w, faceH, rad, fillColor);
        // Subtle top paper specular rim inside keycap face
        ctx.save();
        this.roundRectPath(ctx, sr.x, sr.y + yOff, sr.w, faceH, rad);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(sr.x, sr.y + yOff + 0.5, sr.w, 1.5);
        ctx.restore();

        this.strokeRoundRect(ctx, sr.x, sr.y + yOff, sr.w, faceH, rad, borderColor, isLoaded ? 1.95 : 1.3);

        const cy = sr.y + yOff + faceH * 0.5 + 0.3;
        // Left-side crisp word + right-side non-overlapping tactical tag
        const wordX = sr.x + sr.w * (tileInfo.text.length >= 2 ? 0.34 : 0.31);
        ctx.font = `900 ${this.fs(tileInfo.text.length >= 2 ? 11.8 : 13.5, scale, 10.2)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isSelf ? '#0369A1' : isBoss ? '#BE123C' : isQuestion ? '#6D28D9' : '#B45309';
        ctx.fillText(tileInfo.text, wordX, cy);

        // Compact faction/role micro-pill on right half (zero overlap with main word)
        const roleLabel = isSelf
          ? isLoaded
            ? '已选'
            : '苟住'
          : isBoss
          ? isLoaded
            ? '已选'
            : '反杀'
          : isQuestion
          ? '打断'
          : '破盾';
        const tagW = Math.min(sr.w * 0.43, 30 * scale);
        const tagH = Math.max(12 * scale, faceH - 8 * scale);
        const tagX = sr.x + sr.w - tagW - 3.5 * scale;
        const tagY = sr.y + yOff + (faceH - tagH) * 0.5;
        const tagBg = isSelf
          ? isLoaded
            ? '#0284C7'
            : '#DFF2FE'
          : isBoss
          ? isLoaded
            ? '#E11D48'
            : '#FFE4E8'
          : isQuestion
          ? '#F3E8FF'
          : '#FEF3C7';
        this.fillRoundRect(ctx, tagX, tagY, tagW, tagH, 3.5 * scale, tagBg);
        ctx.font = `800 ${this.fs(8.1, scale, 7.4)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isLoaded
          ? '#FFFFFF'
          : isSelf
          ? '#0369A1'
          : isBoss
          ? '#BE123C'
          : isQuestion
          ? '#6D28D9'
          : '#B45309';
        ctx.fillText(roleLabel, tagX + tagW * 0.5, tagY + tagH * 0.5 + 0.3);

        ctx.restore();
      }

      // Unclipped tutorial pointer hand & ripple ring on target Spearhead / Tone button (Steps 2 & 5)
      if (core.state === 'PLAYING' && core.isTutorialMatch) {
        const nextTutTarget = this.getTutorialNextTarget(core);
        if (nextTutTarget?.kind === 'speaker_btn') {
          const sr = speakerRects[nextTutTarget.index];
          if (sr) {
            const tapCycle = (core.totalTime % 1.0) / 1.0;
            const pressAmt = tapCycle < 0.36 ? Math.sin((tapCycle / 0.36) * Math.PI) : 0;
            const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 8);
            const tCx = sr.x + sr.w * 0.5;
            const tCy = sr.y + sr.h * 0.5;
            ctx.save();
            this.strokeRoundRect(
              ctx,
              sr.x - 2.5 * scale,
              sr.y - 2.5 * scale,
              sr.w + 5 * scale,
              sr.h + 5 * scale,
              Math.round(9 * scale),
              nextTutTarget.color,
              2.2 + 0.7 * pulse
            );
            ctx.globalAlpha = Math.max(0, 1 - tapCycle) * 0.72;
            ctx.strokeStyle = nextTutTarget.color;
            ctx.lineWidth = 2.1 * scale;
            ctx.beginPath();
            ctx.arc(tCx, tCy, (9 + 16 * tapCycle) * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            this.drawTutorialPointerHand(
              ctx,
              sr.x + sr.w * 0.64,
              sr.y + sr.h * 0.56 + (1 - pressAmt) * 5 * scale,
              scale,
              -0.16,
              pressAmt
            );
            ctx.restore();
          }
        } else if (core.tutorialStep === 1 && speakerRects[1]) {
          // Subtle warm breath ring on 「老板·反杀」 during Step 1 for eager players
          const sr = speakerRects[1];
          const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 5.5);
          ctx.save();
          ctx.setLineDash([4 * scale, 3 * scale]);
          this.strokeRoundRect(
            ctx,
            sr.x - 2 * scale,
            sr.y - 2 * scale,
            sr.w + 4 * scale,
            sr.h + 4 * scale,
            Math.round(8.5 * scale),
            `rgba(225, 29, 72, ${0.32 + 0.4 * pulse})`,
            1.6
          );
          ctx.restore();
        }
      }
    }

    // 3. Recessed Kraft Counter-Sentence Pocket Frame + Slots
    const trayRad = Math.round(11 * scale);
    // Subtle outer paper rim highlight below pocket
    this.fillRoundRect(ctx, sentenceFrameRect.x, sentenceFrameRect.y + 1.5, sentenceFrameRect.w, sentenceFrameRect.h, trayRad, 'rgba(255, 253, 247, 0.55)');
    const trayGrad = ctx.createLinearGradient(0, sentenceFrameRect.y, 0, sentenceFrameRect.y + sentenceFrameRect.h);
    trayGrad.addColorStop(0, '#E2D3B8');
    trayGrad.addColorStop(1, '#EAE0CB');
    this.fillRoundRect(ctx, sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, sentenceFrameRect.h, trayRad, trayGrad);
    ctx.save();
    this.roundRectPath(ctx, sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, sentenceFrameRect.h, trayRad);
    ctx.clip();
    // Soft recessed top inner shadow inside stationery pocket
    const pocketShadow = ctx.createLinearGradient(0, sentenceFrameRect.y, 0, sentenceFrameRect.y + 6 * scale);
    pocketShadow.addColorStop(0, 'rgba(74, 53, 32, 0.14)');
    pocketShadow.addColorStop(1, 'rgba(74, 53, 32, 0)');
    ctx.fillStyle = pocketShadow;
    ctx.fillRect(sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, 6 * scale);
    ctx.restore();
    this.strokeRoundRect(ctx, sentenceFrameRect.x, sentenceFrameRect.y, sentenceFrameRect.w, sentenceFrameRect.h, trayRad, '#B59A73', 1.45);

    for (let i = 0; i < sentenceSlotRects.length; i++) {
      this.drawSentenceSlot(ctx, core, i, sentenceSlotRects[i]);
      if (i < sentenceSlotRects.length - 1) {
        const rA = sentenceSlotRects[i];
        const rB = sentenceSlotRects[i + 1];
        const px = (rA.x + rA.w + rB.x) * 0.5;
        const py = rA.y + rA.h * 0.5;
        ctx.font = `900 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
        ctx.fillStyle = i < 2 ? '#8E7352' : 'rgba(142, 115, 82, 0.55)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', px, py);
      }
    }

    // Unclipped tutorial delete-slot pointer hand + pulsing red badge when an early/wrong tile blocks the 3-slot combo
    if (core.state === 'PLAYING' && core.isTutorialMatch) {
      const nextTutTarget = this.getTutorialNextTarget(core);
      if (nextTutTarget?.kind === 'remove_slot') {
        const sr = sentenceSlotRects[nextTutTarget.slotIndex];
        if (sr) {
          const tapCycle = (core.totalTime % 1.0) / 1.0;
          const pressAmt = tapCycle < 0.36 ? Math.sin((tapCycle / 0.36) * Math.PI) : 0;
          const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 9);
          const tCx = sr.x + sr.w * 0.5;
          const tCy = sr.y + sr.h * 0.5;
          ctx.save();
          // Pulsing crimson frame around the slot to delete
          this.strokeRoundRect(
            ctx,
            sr.x - 2.5 * scale,
            sr.y - 2.5 * scale,
            sr.w + 5 * scale,
            sr.h + 5 * scale,
            Math.round(9 * scale),
            '#DC2626',
            2.3 + 0.8 * pulse
          );
          // Expanding crimson tap ripple
          ctx.globalAlpha = Math.max(0, 1 - tapCycle) * 0.78;
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 2.2 * scale;
          ctx.beginPath();
          ctx.arc(tCx, tCy, (9 + 18 * tapCycle) * scale, 0, Math.PI * 2);
          ctx.stroke();

          // Top-pinned "点此删" badge pill
          ctx.globalAlpha = 1;
          const badgeW = Math.round(44 * scale);
          const badgeH = Math.round(16 * scale);
          const badgeX = Math.round(tCx - badgeW * 0.5);
          const badgeY = Math.round(sr.y - badgeH - 5 * scale - pulse * 1.6 * scale);
          this.fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 5 * scale, '#DC2626');
          this.strokeRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 5 * scale, '#FFFFFF', 1.2);
          // Downward pointer caret
          ctx.beginPath();
          ctx.moveTo(tCx - 3.5 * scale, badgeY + badgeH - 0.5);
          ctx.lineTo(tCx + 3.5 * scale, badgeY + badgeH - 0.5);
          ctx.lineTo(tCx, badgeY + badgeH + 4 * scale);
          ctx.closePath();
          ctx.fillStyle = '#DC2626';
          ctx.fill();
          ctx.font = `900 ${this.fs(9.2, scale, 8.4)}px ${FONT_STACK}`;
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('点此删', tCx, badgeY + badgeH * 0.5 + 0.3);

          // Animated bobbing pointer hand
          this.drawTutorialPointerHand(
            ctx,
            sr.x + sr.w * 0.66,
            sr.y + sr.h * 0.62 + (1 - pressAmt) * 5 * scale,
            scale,
            -0.18,
            pressAmt
          );
          ctx.restore();
        }
      }
    }

    // 4. Hero Fire Button (3-tier contrast: Quiet Disabled -> Warm Unformed -> High-Impact Formed CTA)
    this.drawFireButton(ctx, core);

    // 5. Bottom Rule Strip
    this.drawBottomRuleStrip(ctx, core);
  }

  private drawEnduranceHud(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { enduranceRect: rawR, scale } = core.layout;
    // Slight 1px vertical inset creates crisp breathing air without touching layout rects
    const r: Rect = { x: rawR.x, y: rawR.y + 0.5, w: rawR.w, h: Math.max(16, rawR.h - 1) };
    const rad = Math.round(7 * scale);
    this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, rad, '#FCF8F0');
    this.strokeRoundRect(ctx, r.x, r.y, r.w, r.h, rad, core.enduranceHitFlash > 0.2 ? '#DC2626' : '#C8B496', 1.25);

    const innerX = r.x + 3 * scale;
    const innerY = r.y + 2.5 * scale;
    const innerW = r.w - 6 * scale;
    const innerH = r.h - 5 * scale;
    this.fillRoundRect(ctx, innerX, innerY, innerW, innerH, 4.5 * scale, '#EEE5D4');

    const maxEnd = Math.max(1, core.maxEndurance);
    const frac = Math.max(0, Math.min(1, core.endurance / maxEnd));
    const trailFrac = Math.max(0, Math.min(1, core.enduranceTrail / maxEnd));

    if (trailFrac > frac) {
      this.fillRoundRect(ctx, innerX, innerY, innerW * trailFrac, innerH, 4.5 * scale, '#FECACA');
    }
    if (frac > 0) {
      const fillW = Math.max(innerH, innerW * frac);
      const fillColor = frac > 0.55 ? '#10B981' : frac > 0.28 ? '#F59E0B' : '#EF4444';
      this.fillRoundRect(ctx, innerX, innerY, fillW, innerH, 4.5 * scale, fillColor);
      // Soft top gloss inside meter bar
      ctx.save();
      this.roundRectPath(ctx, innerX, innerY, fillW, innerH, 4.5 * scale);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(innerX, innerY, fillW, innerH * 0.42);
      ctx.restore();
    }

    ctx.font = `800 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textStr = `忍耐 ${Math.ceil(core.endurance)}/${core.maxEndurance}`;
    ctx.fillStyle = frac > 0.45 ? '#FFFFFF' : '#4A3520';
    if (frac > 0.45) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.lineWidth = 1.9;
      ctx.strokeText(textStr, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.4);
    }
    ctx.fillText(textStr, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.4);
  }

  private drawRebelEnergyBar(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { energyRect: rawR, scale } = core.layout;
    const r: Rect = { x: rawR.x, y: rawR.y + 0.5, w: rawR.w, h: Math.max(16, rawR.h - 1) };
    const rad = Math.round(7 * scale);
    const inOverdrive = core.overdriveTimer > 0;

    this.fillRoundRect(ctx, r.x, r.y, r.w, r.h, rad, '#FCF8F0');
    this.strokeRoundRect(ctx, r.x, r.y, r.w, r.h, rad, inOverdrive ? '#D97706' : '#C8B496', 1.25);

    const innerX = r.x + 3 * scale;
    const innerY = r.y + 2.5 * scale;
    const innerW = r.w - 6 * scale;
    const innerH = r.h - 5 * scale;
    this.fillRoundRect(ctx, innerX, innerY, innerW, innerH, 4.5 * scale, '#EEE5D4');

    const frac = Math.max(0, Math.min(1, core.rebelEnergy / 100));
    if (frac > 0) {
      const fillW = Math.max(innerH, innerW * frac);
      const grad = ctx.createLinearGradient(innerX, 0, innerX + innerW, 0);
      grad.addColorStop(0, '#FACC15');
      grad.addColorStop(1, '#F59E0B');
      this.fillRoundRect(ctx, innerX, innerY, fillW, innerH, 4.5 * scale, grad);
      ctx.save();
      this.roundRectPath(ctx, innerX, innerY, fillW, innerH, 4.5 * scale);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(innerX, innerY, fillW, innerH * 0.42);
      ctx.restore();
    }

    const txt = inOverdrive
      ? `摸鱼爆发 ${core.overdriveTimer.toFixed(1)}s`
      : `反骨 ${Math.floor(core.rebelEnergy)}%`;
    ctx.font = `800 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = frac > 0.55 ? '#451A03' : '#6B5238';
    ctx.fillText(txt, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.4);
  }

  private drawSentenceSlot(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    index: number,
    r: Rect
  ): void {
    const { scale } = core.layout;
    const rad = Math.round(7.5 * scale);
    const isLocked = index === core.lockedSlotIndex;
    const tile = core.sentenceSlots[index];

    if (isLocked) {
      const shake = core.lockedSlotShakeTimer > 0 ? Math.sin(core.totalTime * 60) * 3 * scale : 0;
      const lr: Rect = { ...r, x: r.x + shake };
      this.fillRoundRect(ctx, lr.x, lr.y, lr.w, lr.h, rad, '#FDF2F4');
      this.strokeRoundRect(ctx, lr.x, lr.y, lr.w, lr.h, rad, '#DC2626', 1.5);
      this.drawPadlockIcon(ctx, lr.x + lr.w * 0.5, lr.y + lr.h * 0.42, 15 * scale, '#DC2626');
      ctx.font = `800 ${this.fs(9.2, scale, 8.6)}px ${FONT_STACK}`;
      ctx.fillStyle = '#DC2626';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(core.difficulty === 'hell' && !core.hardAssistUsed ? '点解锁' : '封锁', lr.x + lr.w * 0.5, lr.y + lr.h * 0.78);
      return;
    }

    if (!tile) {
      const isBonusSlot = index >= 3;
      this.fillRoundRect(
        ctx,
        r.x,
        r.y,
        r.w,
        r.h,
        rad,
        isBonusSlot ? 'rgba(251, 247, 238, 0.56)' : '#FBF7EE'
      );
      // Clear 3+2 visual hierarchy: Core slots (0-2) have crisp POS-tinted guides; Bonus slots (3-4) stay softer
      const slotBorderCols = ['#7DD3FC', '#FBBF24', '#C4B5FD', '#D4C5AE', '#D4C5AE'];
      const slotTextCols = ['#0284C7', '#B45309', '#7C3AED', '#A3927B', '#A3927B'];
      const activeTutNextSlot =
        core.state === 'PLAYING' &&
        core.isTutorialMatch &&
        (core.tutorialStep === 2 || core.tutorialStep === 5) &&
        index < 3 &&
        core.sentenceSlots.slice(0, index).every((s, idx) => s !== null || core.flyingTiles.some((f) => f.targetSlotIndex === idx)) &&
        !core.flyingTiles.some((f) => f.targetSlotIndex === index);

      ctx.save();
      ctx.setLineDash(isBonusSlot ? [2.5 * scale, 3 * scale] : [3.2 * scale, 2.5 * scale]);
      this.strokeRoundRect(
        ctx,
        r.x + 1,
        r.y + 1,
        r.w - 2,
        r.h - 2,
        rad - 1,
        activeTutNextSlot ? (slotTextCols[index] ?? '#0284C7') : (slotBorderCols[index] ?? '#D4C5AE'),
        activeTutNextSlot ? 2.1 : isBonusSlot ? 1.1 : 1.35
      );
      ctx.restore();

      const useSpearheadEmptyHints = core.isSpeakerSideEnabled();
      const hints = useSpearheadEmptyHints
        ? ['矛头', '动作', '语气', '加成', '加成']
        : ['主', '动', '标', '加成', '加成'];
      ctx.font = `${isBonusSlot ? '700' : '800'} ${this.fs(isBonusSlot ? 9.4 : useSpearheadEmptyHints ? 10 : 11.2, scale, 8.6)}px ${FONT_STACK}`;
      ctx.fillStyle = slotTextCols[index] ?? '#A3927B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hints[index] ?? '词', r.x + r.w * 0.5, r.y + r.h * 0.5);
      return;
    }

    // Filled tile — 3D keycap lip tucked cleanly INSIDE r.h so it nestles inside the recessed pocket
    const sx = tile.slideOffsetX ?? 0;
    const popScale = tile.popAnim > 0 ? 1 + tile.popAnim * 0.12 : 1;
    const cx = r.x + r.w * 0.5 + sx;
    const cy = r.y + r.h * 0.5;
    const lipH = Math.round(2.2 * scale);
    const faceH = Math.max(20, r.h - lipH);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);

    const drawX = r.x + sx;
    const speakerEnabled = core.isSpeakerSideEnabled();
    const isGold = tile.isKeyword && !tile.isFakeGold;
    const isBossSide = speakerEnabled && !isGold && tile.speakerSide === 'boss';
    const isSelfSide = speakerEnabled && !isGold && tile.speakerSide === 'self';
    const useSpearheadLabels = speakerEnabled;
    const lipCol = isGold ? '#D97706' : isBossSide ? '#BE123C' : isSelfSide ? '#0284C7' : '#B99E78';
    const bodyCol = isGold ? '#FEF08A' : isBossSide ? '#FFF2F4' : isSelfSide ? '#F1FAFF' : '#FFFDF8';
    const borderCol = isGold ? '#D97706' : isBossSide ? '#E11D48' : isSelfSide ? '#0284C7' : '#856946';
    const posCol = isBossSide ? '#E11D48' : isSelfSide ? '#0284C7' : this.getPosTagColor(tile.posTag);

    this.fillRoundRect(ctx, drawX, r.y + lipH, r.w, faceH, rad, lipCol);
    this.fillRoundRect(ctx, drawX, r.y, r.w, faceH, rad, bodyCol);

    // Clipped top color ribbon matching falling banner tiles
    ctx.save();
    this.roundRectPath(ctx, drawX, r.y, r.w, faceH, rad);
    ctx.clip();
    ctx.fillStyle = posCol;
    ctx.globalAlpha = isGold ? 0.65 : 0.85;
    ctx.fillRect(drawX, r.y, r.w, Math.max(2, 2.4 * scale));
    ctx.restore();

    this.strokeRoundRect(
      ctx,
      drawX,
      r.y,
      r.w,
      faceH,
      rad,
      borderCol,
      isGold || isBossSide || isSelfSide ? 1.75 : 1.4
    );

    if (isGold) {
      this.drawStarIcon(ctx, drawX + r.w - 6 * scale, r.y + 6.5 * scale, 3.4 * scale, '#F59E0B', '#B45309');
    }

    const baseFontPx = tile.text.length >= 2 ? 13 : 16.5;
    const minFontPx = tile.text.length >= 2 ? 10.5 : 13.5;
    ctx.font = `900 ${this.fs(baseFontPx, scale, minFontPx)}px ${FONT_STACK}`;
    ctx.fillStyle = isBossSide ? '#BE123C' : isSelfSide ? '#0369A1' : '#3B2818';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.text, drawX + r.w * 0.5, r.y + faceH * 0.42);

    const posStr = useSpearheadLabels
      ? tile.speakerSide === 'boss' || tile.speakerSide === 'self'
        ? '矛头'
        : tile.isCompound
        ? '热词'
        : tile.posTag === 'VERB'
        ? '动作'
        : tile.posTag === 'PUNCT'
        ? '语气'
        : '主'
      : tile.posTag === 'SUB'
      ? '主'
      : tile.posTag === 'VERB'
      ? '动'
      : '标';
    const posPillBg = isBossSide
      ? '#FFE4E8'
      : isSelfSide
      ? '#DFF2FE'
      : tile.posTag === 'SUB'
      ? '#E0F2FE'
      : tile.posTag === 'VERB'
      ? '#FEF3C7'
      : '#F3E8FF';
    ctx.font = `800 ${this.fs(7.8, scale, 7.2)}px ${FONT_STACK}`;
    const pillW = Math.min(r.w - 6 * scale, Math.max(14 * scale, ctx.measureText(posStr).width + 6 * scale));
    const pillH = Math.round(10 * scale);
    const pillX = drawX + (r.w - pillW) * 0.5;
    const pillY = r.y + faceH - pillH - 2 * scale;
    this.fillRoundRect(ctx, pillX, pillY, pillW, pillH, 3 * scale, posPillBg);
    ctx.fillStyle = posCol;
    ctx.fillText(posStr, drawX + r.w * 0.5, pillY + pillH * 0.5 + 0.3);

    ctx.restore();
  }

  private drawFireButton(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { fireBtnRect: r, scale } = core.layout;
    const filled = core.sentenceSlots.filter((t): t is SlotTile => t !== null);
    const hasWord = filled.some((t) => !t.isPunct);
    const combo = core.activeComboMatch;
    const isFormed = Boolean(combo && combo.kind !== 'normal_counter');
    const isSelfFamily = combo?.kind === 'self_abasement';
    const pressed = this.isPressed(core, 'btn_fire');
    const lipH = Math.round(3.5 * scale);
    const faceH = Math.max(24, r.h - lipH);
    const yOff = hasWord && pressed ? lipH * 0.72 : 0;
    const rad = Math.round(11 * scale);

    if (!hasWord) {
      // State 0: Quiet, flat recessed paper state — zero 3D lip or shadow so non-ready state stays restrained
      this.fillRoundRect(ctx, r.x, r.y + 1, r.w, r.h - 2, rad, '#E8E0D1');
      ctx.save();
      ctx.setLineDash([4.5 * scale, 3.5 * scale]);
      this.strokeRoundRect(ctx, r.x + 0.5, r.y + 1.5, r.w - 1, r.h - 3, rad, '#C6B79E', 1.25);
      ctx.restore();
      ctx.font = `700 ${this.fs(12.8, scale, 11.2)}px ${FONT_STACK}`;
      ctx.fillStyle = '#92816B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('先选好字装槽 · 再点甩回去！', r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.4);
    } else if (!isFormed) {
      // State 1: Loaded but unformed — warm clickable amber-ochre with modest elevation (clearly weaker than formed CTA)
      this.fillRoundRect(ctx, r.x, r.y + lipH, r.w, faceH, rad, '#A36222');
      const warnGrad = ctx.createLinearGradient(0, r.y + yOff, 0, r.y + yOff + faceH);
      warnGrad.addColorStop(0, '#E39A3B');
      warnGrad.addColorStop(1, '#CC7A24');
      this.fillRoundRect(ctx, r.x, r.y + yOff, r.w, faceH, rad, warnGrad);
      this.strokeRoundRect(ctx, r.x, r.y + yOff, r.w, faceH, rad, '#5C4328', 1.65);

      const cx = r.x + r.w * 0.5;
      const cy = r.y + yOff + faceH * 0.5;
      ctx.font = `900 ${this.fs(14.8, scale, 13)}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(74, 53, 32, 0.35)';
      ctx.fillText('直接甩回去（未成句）', cx, cy + 1.2 * scale);
      ctx.fillStyle = '#FFFDF7';
      ctx.fillText('直接甩回去（未成句）', cx, cy + 0.3);
    } else {
      // State 2: Formed Combo Ready — High-impact Hero CTA tinted by intent (Crimson反杀 / Sky-Blue认命)
      const lipFill = isSelfFamily ? '#075985' : COLORS.coralLip;
      const gradTop = isSelfFamily ? '#22B2EE' : '#F34B59';
      const gradBot = isSelfFamily ? '#0284C7' : '#D72334';
      const glowCol = isSelfFamily ? 'rgba(2, 132, 199, 0.28)' : 'rgba(180, 24, 40, 0.28)';

      ctx.save();
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 9 * scale;
      ctx.shadowOffsetY = 3 * scale;
      this.fillRoundRect(ctx, r.x, r.y + lipH, r.w, faceH, rad, lipFill);
      ctx.restore();

      const grad = ctx.createLinearGradient(0, r.y + yOff, 0, r.y + yOff + faceH);
      grad.addColorStop(0, gradTop);
      grad.addColorStop(1, gradBot);
      this.fillRoundRect(ctx, r.x, r.y + yOff, r.w, faceH, rad, grad);

      // Gentle animated diagonal paper-gloss sweep when combo is ready to smash
      ctx.save();
      this.roundRectPath(ctx, r.x, r.y + yOff, r.w, faceH, rad);
      ctx.clip();
      const sweepPhase = (core.totalTime * 0.55) % 1;
      const sweepX = r.x - 40 * scale + sweepPhase * (r.w + 90 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(sweepX, r.y + yOff);
      ctx.lineTo(sweepX + 26 * scale, r.y + yOff);
      ctx.lineTo(sweepX + 12 * scale, r.y + yOff + faceH);
      ctx.lineTo(sweepX - 14 * scale, r.y + yOff + faceH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      this.strokeRoundRect(ctx, r.x, r.y + yOff, r.w, faceH, rad, '#4A3520', 2.0);
      this.strokeRoundRect(
        ctx,
        r.x + 2.2 * scale,
        r.y + yOff + 2.2 * scale,
        r.w - 4.4 * scale,
        faceH - 4.4 * scale,
        rad - 2 * scale,
        'rgba(255, 255, 255, 0.36)',
        1.25
      );

      const rawLabel = combo ? `甩回去！· ${combo.title}` : '甩回去！！';
      ctx.font = `900 ${this.fs(16.2, scale, 13.8)}px ${FONT_STACK}`;
      const label = this.truncateText(ctx, rawLabel, r.w - 44 * scale);
      const txtW = ctx.measureText(label).width;
      const cx = r.x + r.w * 0.5;
      const cy = r.y + yOff + faceH * 0.5;
      if (isSelfFamily) {
        this.drawVectorIcon(ctx, 'coffee', cx - txtW * 0.5 - 10 * scale, cy, 14 * scale, '#E0F2FE');
      } else {
        this.drawComicBurstIcon(ctx, cx - txtW * 0.5 - 11 * scale, cy, 16 * scale);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3B2818';
      ctx.fillText(label, cx + 8 * scale, cy + 1.6 * scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, cx + 8 * scale, cy + 0.4);

      if (core.state === 'PLAYING' && core.isTutorialMatch && (core.tutorialStep === 3 || core.tutorialStep === 6)) {
        const pulse = 0.5 + 0.5 * Math.sin(core.totalTime * 8);
        this.strokeRoundRect(
          ctx,
          r.x - 3 * scale,
          r.y + yOff - 3 * scale,
          r.w + 6 * scale,
          faceH + 6 * scale,
          rad + 3 * scale,
          `rgba(251, 191, 36, ${0.45 + 0.5 * pulse})`,
          2.6
        );
        const tapCycle = (core.totalTime % 0.9) / 0.9;
        const tapPress = tapCycle < 0.4 ? Math.sin((tapCycle / 0.4) * Math.PI) : 0;
        this.drawTutorialPointerHand(
          ctx,
          r.x + r.w * 0.78,
          r.y + yOff + faceH * 0.52 + (1 - tapPress) * 5 * scale,
          scale,
          -0.16,
          tapPress
        );
      }
    }

    this.pushButton(core, 'btn_fire', r, () => core.fireSentence());
  }

  private drawBottomRuleStrip(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { fireBtnRect, bottomZoneRect, scale } = core.layout;
    const stripY = fireBtnRect.y + fireBtnRect.h + Math.round(4 * scale);
    const stripH = Math.max(15, bottomZoneRect.y + bottomZoneRect.h - stripY - Math.round(4 * scale));
    const r: Rect = {
      x: fireBtnRect.x,
      y: stripY,
      w: fireBtnRect.w,
      h: Math.min(Math.round(20 * scale), stripH),
    };

    const topic = core.lobbyMode === 'practice' || core.isTutorialMatch ? null : core.workplaceTopics[core.currentTopicIndex];
    const ruleText = core.isTutorialMatch
      ? '矛头(老板反杀/我苟住) + 句子【动】字 + 语气(？/！) · 点已装字退回'
      : topic
      ? `话题【${topic.title}】 · 老板=反杀 / 我=苟住 · 点已装字退回`
      : core.difficulty === 'easy'
      ? '轻松3槽：老板=硬刚反杀 / 我=太极苟住 · ？打断 / ！破盾'
      : '老板=硬刚反杀 / 我=太极苟住 · ？打断 / ！破盾';

    ctx.font = `600 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#857058';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.truncateText(ctx, ruleText, r.w), r.x + r.w * 0.5, r.y + r.h * 0.5);
  }

  // =========================================================================
  // COMBAT VFX: Flying Tiles, Projectiles, Slash Trails, Particles, Callouts
  // =========================================================================
  private drawFlyingTiles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const f of core.flyingTiles) {
      const t = Math.max(0, Math.min(1, f.progress));
      const u = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const cx = f.ctrlX ?? f.hoverX ?? (f.fromX + f.toX) * 0.5;
      const cy = f.ctrlY ?? f.hoverY ?? (f.fromY + f.toY) * 0.5;
      const inv = 1 - u;
      const x = inv * inv * f.fromX + 2 * inv * u * cx + u * u * f.toX;
      const y = inv * inv * f.fromY + 2 * inv * u * cy + u * u * f.toY;
      const posColor = f.isKeyword ? '#D97706' : this.getPosTagColor(f.posTag);

      // 1. Visible dashed tear-to-slot Bezier arc linking Boss's sentence -> target slot
      ctx.save();
      ctx.globalAlpha = Math.max(0.14, (1 - t * 0.72) * 0.68);
      ctx.strokeStyle = posColor;
      ctx.lineWidth = 2.0 * scale;
      ctx.setLineDash([4.5 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.moveTo(f.fromX, f.fromY);
      ctx.quadraticCurveTo(cx, cy, f.toX, f.toY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Origin tear dot + approaching target slot pulse ring
      ctx.fillStyle = posColor;
      ctx.beginPath();
      ctx.arc(f.fromX, f.fromY, 3 * scale * (1 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
      if (t > 0.55) {
        const landU = (t - 0.55) / 0.45;
        ctx.globalAlpha = (1 - landU) * 0.65;
        ctx.strokeStyle = posColor;
        ctx.lineWidth = 1.8 * scale;
        ctx.beginPath();
        ctx.arc(f.toX, f.toY, (12 + landU * 14) * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Expressive lifted paper tile: pops up to 1.34x in mid-air with comic tilt & soft drop shadow
      const arcLift = Math.sin(t * Math.PI);
      const tileScale = 1 + arcLift * 0.34;
      const tilt = Math.max(-0.22, Math.min(0.22, (f.toX - f.fromX) * 0.0014)) * arcLift;
      const isWideFly = f.text.length >= 2;
      const w = (isWideFly ? 52 : 36) * scale;
      const h = 42 * scale;
      const rad = 6.5 * scale;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(tileScale, tileScale);

      // Lifted shadow proportional to arc height
      ctx.save();
      ctx.shadowColor = 'rgba(59, 40, 24, 0.24)';
      ctx.shadowBlur = (6 + arcLift * 8) * scale;
      ctx.shadowOffsetY = (3 + arcLift * 6) * scale;
      const tileFill = f.isKeyword
        ? '#FEF08A'
        : f.posTag === 'VERB'
        ? '#FFF5DF'
        : f.posTag === 'SUB'
        ? '#F0F9FF'
        : '#FAF5FF';
      this.fillRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, rad, tileFill);
      ctx.restore();

      // Clipped top POS ribbon
      ctx.save();
      this.roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, rad);
      ctx.clip();
      ctx.fillStyle = posColor;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, Math.max(2.5, 3.2 * scale));
      ctx.restore();

      this.strokeRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, rad, posColor, 2.0);

      ctx.font = `900 ${this.fs(isWideFly ? 13.4 : 16.5, scale, isWideFly ? 11.2 : 13.5)}px ${FONT_STACK}`;
      ctx.fillStyle = COLORS.inkDark;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, 0, -2 * scale);

      const posMini = f.isCompound ? '热词' : f.posTag === 'SUB' ? '主' : f.posTag === 'VERB' ? '动' : '标';
      ctx.font = `900 ${this.fs(8, scale, 7.2)}px ${FONT_STACK}`;
      ctx.fillStyle = posColor;
      ctx.fillText(posMini, 0, h * 0.5 - 7 * scale);
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const p of core.projectiles) {
      const u = Math.max(0, Math.min(1, p.progress));
      const ease = 1 - Math.pow(1 - u, 2);
      const px = p.x + (p.targetX - p.x) * ease;
      const py = p.y + (p.targetY - p.y) * ease - Math.sin(u * Math.PI) * 32 * scale;

      ctx.save();
      ctx.font = `900 ${this.fs(p.isBigPoster ? 18 : 15, scale, 13)}px ${FONT_STACK}`;
      const padX = 14 * scale;
      const pillW = Math.max(82 * scale, ctx.measureText(p.text).width + padX * 2);
      const pillH = (p.isBigPoster ? 38 : 32) * scale;

      this.fillRoundRect(ctx, px - pillW * 0.5, py - pillH * 0.5 + 3, pillW, pillH, 9 * scale, 'rgba(30, 21, 11, 0.25)');
      this.fillRoundRect(ctx, px - pillW * 0.5, py - pillH * 0.5, pillW, pillH, 9 * scale, '#FFFDF8');
      this.strokeRoundRect(ctx, px - pillW * 0.5, py - pillH * 0.5, pillW, pillH, 9 * scale, p.color || '#DC2626', 2.4);

      ctx.fillStyle = COLORS.inkDark;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, px, py);
      ctx.restore();
    }
  }

  private drawSplitScraps(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const s of core.splitScraps) {
      const alpha = Math.max(0, 1 - s.age / s.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
      ctx.rotate(s.rot);
      this.fillRoundRect(ctx, -s.w * 0.5, -s.h * 0.5, s.w, s.h, 3.5 * scale, s.color);

      // Clip inside paper half and render the torn left/right half of the sliced character!
      if (s.text) {
        ctx.save();
        this.roundRectPath(ctx, -s.w * 0.5, -s.h * 0.5, s.w, s.h, 3.5 * scale);
        ctx.clip();
        ctx.font = `900 ${this.fs(15, scale, 12.5)}px ${FONT_STACK}`;
        ctx.fillStyle = 'rgba(59, 40, 24, 0.82)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const textShiftX = s.half === 'left' ? s.w * 0.36 : s.half === 'right' ? -s.w * 0.36 : 0;
        ctx.fillText(s.text, textShiftX, 0);

        // Crisp white paper tear seam along the cut edge
        const seamX = s.half === 'left' ? s.w * 0.5 - 1 : -s.w * 0.5 + 1;
        ctx.strokeStyle = 'rgba(255, 253, 247, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(seamX, -s.h * 0.5);
        ctx.lineTo(seamX, s.h * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      this.strokeRoundRect(ctx, -s.w * 0.5, -s.h * 0.5, s.w, s.h, 3.5 * scale, COLORS.folderBorder, 1.1);
      ctx.restore();
    }
  }

  private drawSlashTrail(ctx: CanvasRenderingContext2D, core: GameCore): void {
    if (core.slashTrail.length < 2) return;
    const { scale } = core.layout;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < core.slashTrail.length; i++) {
      const p0 = core.slashTrail[i - 1];
      const p1 = core.slashTrail[i];
      const alpha = Math.max(0, 1 - p1.age / 0.18);
      ctx.strokeStyle = `rgba(2, 132, 199, ${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = (2 + (i / core.slashTrail.length) * 5) * scale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(2)})`;
      ctx.lineWidth = (1 + (i / core.slashTrail.length) * 2) * scale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSlashFlashes(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const f of core.slashFlashes) {
      const alpha = Math.max(0, 1 - f.age / f.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8 * scale;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, core: GameCore): void {
    for (const pt of core.particles) {
      const t = Math.max(0, Math.min(1, pt.life / Math.max(0.01, pt.maxLife)));
      const alpha = 1 - t;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (pt.kind === 'ring') {
        const rad = pt.size + (pt.maxRadius ? pt.maxRadius - pt.size : 40) * t;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 4 * (1 - t));
        ctx.stroke();
      } else if (pt.kind === 'text' && pt.text) {
        ctx.font = `900 ${Math.round(pt.size)}px ${MONO_STACK}`;
        ctx.fillStyle = pt.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pt.text, pt.x, pt.y);
      } else if (pt.kind === 'glitch_bar') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 1.4, pt.y - 2, pt.size * 2.8, 4);
      } else if (pt.kind === 'cyber_arc') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-pt.size * 0.5, 0);
        ctx.lineTo(0, -pt.size * 0.25);
        ctx.lineTo(pt.size * 0.5, 0);
        ctx.stroke();
      } else {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        if (pt.kind === 'shard' || pt.kind === 'hex_shard') {
          ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size * 0.75);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { scale } = core.layout;
    for (const c of core.callouts) {
      const t = Math.max(0, Math.min(1, c.life / Math.max(0.01, c.maxLife)));
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${this.fs(c.isCrit ? 15 : 13, scale, 12)}px ${FONT_STACK}`;
      const mainW = ctx.measureText(c.text).width;
      const subW = c.subtext ? ctx.measureText(c.subtext).width * 0.85 : 0;
      const boxW = Math.min(core.layout.stage.w - 24 * scale, Math.max(mainW, subW) + 34 * scale);
      const boxH = c.subtext ? 40 * scale : 28 * scale;
      const bx = Math.max(
        core.layout.stage.x + 8 * scale,
        Math.min(core.layout.stage.x + core.layout.stage.w - boxW - 8 * scale, c.x - boxW * 0.5)
      );
      const by = c.y - boxH * 0.5;

      this.fillRoundRect(ctx, bx, by + 2, boxW, boxH, 8 * scale, 'rgba(30, 21, 11, 0.22)');
      this.fillRoundRect(ctx, bx, by, boxW, boxH, 8 * scale, '#FFFDF8');
      this.strokeRoundRect(ctx, bx, by, boxW, boxH, 8 * scale, c.color || COLORS.inkDark, 2);

      if (c.icon) {
        this.drawVectorIcon(ctx, c.icon, bx + 14 * scale, by + boxH * 0.5, 13 * scale, c.color || '#D97706');
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.inkDark;
      const textCx = c.icon ? bx + boxW * 0.5 + 6 * scale : bx + boxW * 0.5;
      if (c.subtext) {
        ctx.fillText(this.truncateText(ctx, c.text, boxW - 26 * scale), textCx, by + 13 * scale);
        ctx.font = `700 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
        ctx.fillStyle = '#574432';
        ctx.fillText(this.truncateText(ctx, c.subtext, boxW - 22 * scale), textCx, by + 28 * scale);
      } else {
        ctx.fillText(this.truncateText(ctx, c.text, boxW - 26 * scale), textCx, by + boxH * 0.5);
      }

      if (c.badgeText) {
        ctx.font = `900 ${this.fs(10, scale, 10)}px ${MONO_STACK}`;
        const bw = ctx.measureText(c.badgeText).width + 10 * scale;
        this.fillRoundRect(ctx, bx + boxW - bw + 4 * scale, by - 9 * scale, bw, 17 * scale, 5 * scale, '#DC2626');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.badgeText, bx + boxW - bw * 0.5 + 4 * scale, by - 0.5 * scale);
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // CINEMATIC & GAMEPLAY OVERLAYS (Daytime Journal Paper)
  // =========================================================================
  private drawCountdownOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.fillStyle = 'rgba(246, 242, 233, 0.78)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.45;
    const digit = Math.max(1, Math.ceil(core.countdownTimer));
    const rawFrac = core.countdownTimer - Math.floor(core.countdownTimer);
    const beatFrac = rawFrac === 0 && core.countdownTimer > 0 ? 1 : rawFrac;
    const popScale = 1 + Math.pow(Math.max(0, beatFrac), 2.2) * 0.16;

    // Subtle radial comic action rays behind countdown index card
    ctx.save();
    ctx.translate(cx, cy);
    const rayCount = 12;
    const outerRay = Math.min(stage.w, stage.h) * 0.44;
    ctx.fillStyle = digit === 1 ? 'rgba(232, 62, 76, 0.08)' : 'rgba(217, 119, 6, 0.08)';
    for (let i = 0; i < rayCount; i++) {
      const a0 = (Math.PI * 2 * i) / rayCount + core.totalTime * 0.18;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0 - 0.08) * outerRay, Math.sin(a0 - 0.08) * outerRay);
      ctx.lineTo(Math.cos(a0 + 0.08) * outerRay, Math.sin(a0 + 0.08) * outerRay);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const cardW = Math.round(220 * scale);
    const cardH = Math.round(156 * scale);
    const x = cx - cardW * 0.5;
    const y = cy - cardH * 0.5;
    const rad = Math.round(14 * scale);

    // Tilted kraft backing sheet for layered paper depth
    ctx.save();
    ctx.translate(cx, cy + 4 * scale);
    ctx.rotate(-0.032);
    ctx.shadowColor = 'rgba(74, 53, 32, 0.18)';
    ctx.shadowBlur = 10 * scale;
    ctx.shadowOffsetY = 4 * scale;
    this.fillRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#DFC498');
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy + 4 * scale);
    ctx.rotate(-0.032);
    this.strokeRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#8C6D46', 1.5);
    ctx.restore();

    // Main ivory ruled index card
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.22)';
    ctx.shadowBlur = 14 * scale;
    ctx.shadowOffsetY = 5 * scale;
    this.fillRoundRect(ctx, x, y, cardW, cardH, rad, '#FFFDF7');
    ctx.restore();

    // Subtle ruled lines clipped inside card
    ctx.save();
    this.roundRectPath(ctx, x, y, cardW, cardH, rad);
    ctx.clip();
    ctx.strokeStyle = 'rgba(180, 156, 120, 0.22)';
    ctx.lineWidth = 1;
    for (let ly = y + 40 * scale; ly < y + cardH - 12 * scale; ly += 22 * scale) {
      ctx.beginPath();
      ctx.moveTo(x + 12 * scale, ly);
      ctx.lineTo(x + cardW - 12 * scale, ly);
      ctx.stroke();
    }
    ctx.restore();
    this.strokeRoundRect(ctx, x, y, cardW, cardH, rad, '#4A3520', 2.3);

    // Translucent masking tape at top center of card
    ctx.save();
    ctx.translate(cx, y);
    ctx.rotate(-0.025);
    ctx.fillStyle = 'rgba(229, 213, 180, 0.88)';
    ctx.fillRect(-24 * scale, -6 * scale, 48 * scale, 12 * scale);
    ctx.strokeStyle = 'rgba(154, 126, 86, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-24 * scale, -6 * scale, 48 * scale, 12 * scale);
    ctx.restore();

    // Top mini badge inside card
    const badgeW = Math.round(112 * scale);
    const badgeH = Math.round(20 * scale);
    this.fillRoundRect(ctx, cx - badgeW * 0.5, y + 14 * scale, badgeW, badgeH, 6 * scale, '#FBF3DE');
    this.strokeRoundRect(ctx, cx - badgeW * 0.5, y + 14 * scale, badgeW, badgeH, 6 * scale, '#D6BA82', 1.1);
    ctx.font = `800 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#8C5A2F';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(core.isTutorialMatch ? '新手特训即将开始' : '职场反杀倒计时', cx, y + 24 * scale);

    // Pulsing comic-outlined countdown digit
    const digitColor = digit === 1 ? '#E83E4C' : digit === 2 ? '#F59E0B' : '#0284C7';
    ctx.save();
    ctx.translate(cx, cy + 2 * scale);
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${this.fs(62, scale, 44)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4A3520';
    ctx.fillText(String(digit), 0, 3.5 * scale);
    ctx.lineWidth = Math.max(3, 4.5 * scale);
    ctx.strokeStyle = '#4A3520';
    ctx.lineJoin = 'round';
    ctx.strokeText(String(digit), 0, 0);
    ctx.fillStyle = digitColor;
    ctx.fillText(String(digit), 0, 0);
    ctx.restore();

    // Urgent prep prompt at bottom of card
    const prepLabel = core.isTutorialMatch ? '新手教学准备…' : '准备切字反杀…';
    ctx.font = `800 ${this.fs(12.5, scale, 11.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#4A3520';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const prepW = ctx.measureText(prepLabel).width;
    this.drawVectorIcon(ctx, 'scissors', cx - prepW * 0.5 - 12 * scale, y + cardH - 22 * scale, 12 * scale, '#B44335');
    ctx.fillText(prepLabel, cx + 6 * scale, y + cardH - 22 * scale);
  }

  private drawHitStopComicFreeze(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 248, 0.35)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 32 * scale, 290 * scale);
    const cardH = 74 * scale;
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.42;
    this.fillRoundRect(ctx, cx - cardW * 0.5, cy - cardH * 0.5, cardW, cardH, 12 * scale, '#FEF08A');
    this.strokeRoundRect(ctx, cx - cardW * 0.5, cy - cardH * 0.5, cardW, cardH, 12 * scale, COLORS.inkDark, 2.5);

    ctx.font = `900 ${this.fs(20, scale, 16)}px ${FONT_STACK}`;
    ctx.fillStyle = '#DC2626';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`『${core.hitStopQuote}』`, cx, cy - 10 * scale);

    ctx.font = `700 ${this.fs(11.5, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.inkDark;
    ctx.fillText(this.truncateText(ctx, core.hitStopBossLine || '老板当场愣住！', cardW - 24 * scale), cx, cy + 18 * scale);
    ctx.restore();
  }

  private drawShieldBreakBanner(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.44;
    const w = Math.min(stage.w - 30 * scale, 300 * scale);
    const h = 92 * scale;

    this.fillRoundRect(ctx, cx - w * 0.5, cy - h * 0.5 + 4 * scale, w, h, 14 * scale, 'rgba(74, 55, 30, 0.25)');
    this.fillRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 14 * scale, '#FFFDF8');
    this.strokeRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 14 * scale, '#0284C7', 2.6);

    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    ctx.fillStyle = '#0284C7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('话术护盾击破！！', cx, cy - 12 * scale);

    ctx.font = `800 ${this.fs(12.5, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.inkDark;
    ctx.fillText(`下一位老板正在赶来 (${core.shieldsBroken}/${core.targetBossCount})`, cx, cy + 18 * scale);
  }

  private drawAhaReversalScene(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const aha = core.ahaSession;
    if (!aha) return;
    const { stage, scale } = core.layout;
    ctx.fillStyle = 'rgba(30, 21, 11, 0.72)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cardW = Math.min(stage.w - 28 * scale, 332 * scale);
    const cardH = Math.round(240 * scale);
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.48;
    const x = cx - cardW * 0.5;
    const y = cy - cardH * 0.5;

    this.fillRoundRect(ctx, x, y, cardW, cardH, 14 * scale, '#FFFDF8');
    this.strokeRoundRect(ctx, x, y, cardW, cardH, 14 * scale, COLORS.inkDark, 2.5);
    this.drawKraftGrain(ctx, x, y, cardW, cardH, 33, scale);

    this.fillRoundRect(ctx, x + 14 * scale, y + 14 * scale, cardW - 28 * scale, 28 * scale, 6 * scale, '#FEF3C7');
    ctx.font = `900 ${this.fs(13, scale, 12)}px ${FONT_STACK}`;
    ctx.fillStyle = '#B45309';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('高光反转 · 原来语序就是武器！', cx, y + 28 * scale);

    ctx.font = `700 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = '#78716C';
    ctx.fillText(`老板原话：「${this.truncateText(ctx, aha.sourceSentence, cardW - 60 * scale)}」`, cx, y + 72 * scale);

    this.fillRoundRect(ctx, x + 18 * scale, y + 98 * scale, cardW - 36 * scale, 62 * scale, 10 * scale, '#FEF2F2');
    this.strokeRoundRect(ctx, x + 18 * scale, y + 98 * scale, cardW - 36 * scale, 62 * scale, 10 * scale, '#DC2626', 2);
    ctx.font = `900 ${this.fs(22, scale, 18)}px ${FONT_STACK}`;
    ctx.fillStyle = '#DC2626';
    ctx.fillText(`『${aha.counterSentence}』`, cx, y + 129 * scale);

    ctx.font = `800 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = '#059669';
    ctx.fillText('倒装反问直击弱点！老板当场哑口无言！', cx, y + 195 * scale);
  }

  private drawBossBlowoutScene(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    ctx.fillStyle = 'rgba(30, 21, 11, 0.56)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.48;
    const w = Math.min(stage.w - 30 * scale, 310 * scale);
    const h = 112 * scale;
    const t = core.blowoutTimer;

    const headline =
      t < 1.45 ? `${core.bossName}：“你…你什么意思？！”` : t < 2.85 ? '“字面意思。”' : '防线彻底崩盘！！准时下班！';
    const sub =
      t < 1.45 ? '老板防线摇摇欲坠…' : t < 2.85 ? '原话奉还 · 终极暴击！' : '全波话术已清零！';
    const accent = t < 1.45 ? '#D97706' : t < 2.85 ? '#DC2626' : '#059669';

    this.fillRoundRect(ctx, cx - w * 0.5, cy - h * 0.5 + 4, w, h, 14 * scale, 'rgba(30, 21, 11, 0.25)');
    this.fillRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 14 * scale, '#FFFDF8');
    this.strokeRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 14 * scale, accent, 2.6);

    ctx.font = `900 ${this.fs(19, scale, 16)}px ${FONT_STACK}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headline, cx, cy - 12 * scale);

    ctx.font = `700 ${this.fs(12.5, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.inkDark;
    ctx.fillText(sub, cx, cy + 20 * scale);
  }

  private drawPerkDraftOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    // Modal isolation: clear underlying battle buttons so taps only interact with sticky-note perk cards
    core.uiButtons = [];

    const ease = 1 - Math.pow(1 - Math.min(1, core.perkDraftAnim), 3);
    ctx.save();
    ctx.fillStyle = `rgba(26, 18, 10, ${(0.72 * ease).toFixed(3)})`;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const choices = core.perkDraftChoices;
    if (choices.length === 0) {
      ctx.restore();
      return;
    }

    const cx = stage.x + stage.w * 0.5;
    const cardW = Math.min(stage.w - 28 * scale, Math.round(334 * scale));
    const hasOwned = core.activeRunPerks.length > 0;
    const headerH = Math.round((hasOwned ? 82 : 64) * scale);
    const cardGap = Math.round(13 * scale);
    const maxCardsAreaH = Math.max(220 * scale, stage.h - headerH - 96 * scale);
    const cardH = Math.max(Math.round(74 * scale), Math.min(Math.round(94 * scale), Math.floor((maxCardsAreaH - cardGap * 2) / 3)));
    const totalBlockH = headerH + 16 * scale + choices.length * cardH + Math.max(0, choices.length - 1) * cardGap;
    const riseOff = (1 - ease) * 18 * scale;
    let curY = Math.round(stage.y + Math.max(24 * scale, (stage.h - totalBlockH) * 0.48) + riseOff);

    ctx.globalAlpha = ease;

    // 1. Manila Folder Header Card
    const hdrX = Math.round(cx - cardW * 0.5);
    this.fillRoundRect(ctx, hdrX, curY + 3 * scale, cardW, headerH, 12 * scale, 'rgba(30, 20, 10, 0.28)');
    const hdrGrad = ctx.createLinearGradient(0, curY, 0, curY + headerH);
    hdrGrad.addColorStop(0, '#FFFDF7');
    hdrGrad.addColorStop(1, '#F6ECD8');
    this.fillRoundRect(ctx, hdrX, curY, cardW, headerH, 12 * scale, hdrGrad);
    this.strokeRoundRect(ctx, hdrX, curY, cardW, headerH, 12 * scale, '#7C5C38', 2.0);

    // Top paper tab pill
    const tabW = Math.round(112 * scale);
    const tabH = Math.round(18 * scale);
    this.fillRoundRect(ctx, cx - tabW * 0.5, curY - tabH * 0.55, tabW, tabH, 6 * scale, '#F59E0B');
    this.strokeRoundRect(ctx, cx - tabW * 0.5, curY - tabH * 0.55, tabW, tabH, 6 * scale, '#5C4328', 1.5);
    ctx.font = `900 ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFDF7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`第 ${core.bossWaveIndex + 1} 波破盾奖励`, cx, curY - tabH * 0.55 + tabH * 0.5 + 0.4);

    ctx.font = `900 ${this.fs(15.6, scale, 13.5)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.inkDark;
    ctx.fillText('挑一张手账词条 · 即时强化', cx, curY + 25 * scale);

    ctx.font = `700 ${this.fs(10.6, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#7C6244';
    ctx.fillText('三选一立即生效 · 本局倒计时已暂停', cx, curY + 46 * scale);

    if (hasOwned) {
      const ownedNames = core.activeRunPerks.map((p) => p.title).join(' · ');
      ctx.font = `800 ${this.fs(9.6, scale, 8.8)}px ${FONT_STACK}`;
      ctx.fillStyle = '#B45309';
      ctx.fillText(
        this.truncateText(ctx, `本局已贴：${ownedNames}`, cardW - 22 * scale),
        cx,
        curY + 66 * scale
      );
    }

    curY += headerH + Math.round(16 * scale);

    // 2. Three Hand-Crafted Sticky-Note Perk Cards
    const tilts = [-0.011, 0.009, -0.007];
    for (let i = 0; i < choices.length; i++) {
      const perk = choices[i];
      const btnId = `btn_perk_${perk.id}`;
      const pressed = this.isPressed(core, btnId);
      const lipH = Math.round(4 * scale);
      const faceH = cardH - lipH;
      const yOff = pressed ? lipH * 0.72 : 0;
      const cardRect: Rect = {
        x: Math.round(cx - cardW * 0.5),
        y: curY,
        w: cardW,
        h: cardH,
      };
      const rad = Math.round(12 * scale);

      ctx.save();
      ctx.translate(cardRect.x + cardRect.w * 0.5, cardRect.y + cardRect.h * 0.5);
      ctx.rotate(tilts[i % tilts.length]);
      ctx.translate(-(cardRect.x + cardRect.w * 0.5), -(cardRect.y + cardRect.h * 0.5));

      // Drop shadow & tactile bottom lip
      ctx.save();
      ctx.shadowColor = 'rgba(26, 18, 10, 0.28)';
      ctx.shadowBlur = 9 * scale;
      ctx.shadowOffsetY = 4 * scale;
      this.fillRoundRect(ctx, cardRect.x, cardRect.y + lipH, cardRect.w, faceH, rad, perk.accentColor);
      ctx.restore();

      // Sticky-note body
      this.fillRoundRect(ctx, cardRect.x, cardRect.y + yOff, cardRect.w, faceH, rad, perk.paperBg);

      // Left vertical accent bookmark bar clipped cleanly inside card
      ctx.save();
      this.roundRectPath(ctx, cardRect.x, cardRect.y + yOff, cardRect.w, faceH, rad);
      ctx.clip();
      ctx.fillStyle = perk.accentColor;
      ctx.fillRect(cardRect.x, cardRect.y + yOff, Math.round(6 * scale), faceH);
      ctx.restore();

      this.strokeRoundRect(ctx, cardRect.x, cardRect.y + yOff, cardRect.w, faceH, rad, '#4A3520', 2.0);

      // Procedural translucent washi masking-tape strip across top center
      const tapeW = Math.round(44 * scale);
      const tapeH = Math.round(9 * scale);
      ctx.fillStyle = 'rgba(244, 232, 198, 0.85)';
      ctx.fillRect(cx - tapeW * 0.5, cardRect.y + yOff - 4 * scale, tapeW, tapeH);
      ctx.strokeStyle = 'rgba(166, 141, 102, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(cx - tapeW * 0.5, cardRect.y + yOff - 4 * scale, tapeW, tapeH);

      // Left circular vector icon badge
      const iconR = Math.round(20 * scale);
      const iconCx = cardRect.x + Math.round(34 * scale);
      const iconCy = cardRect.y + yOff + faceH * 0.5;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = perk.accentColor;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      this.drawVectorIcon(ctx, perk.icon, iconCx, iconCy, 20 * scale, perk.accentColor);

      // Right "选用" stamp button pill
      const pickW = Math.round(46 * scale);
      const pickH = Math.round(28 * scale);
      const pickX = cardRect.x + cardRect.w - pickW - Math.round(12 * scale);
      const pickY = cardRect.y + yOff + (faceH - pickH) * 0.5;
      this.fillRoundRect(ctx, pickX, pickY, pickW, pickH, 7 * scale, perk.accentColor);
      this.strokeRoundRect(ctx, pickX, pickY, pickW, pickH, 7 * scale, '#4A3520', 1.4);
      ctx.font = `900 ${this.fs(11.4, scale, 10)}px ${FONT_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('选用', pickX + pickW * 0.5, pickY + pickH * 0.5 + 0.5);

      // Middle column: Archetype tag + Title (Row 1) and Effect description (Row 2)
      const textLeft = iconCx + iconR + Math.round(11 * scale);
      const textMaxW = Math.max(80 * scale, pickX - textLeft - Math.round(8 * scale));
      const row1Y = cardRect.y + yOff + faceH * 0.34;
      const row2Y = cardRect.y + yOff + faceH * 0.68;

      ctx.font = `800 ${this.fs(8.8, scale, 8)}px ${FONT_STACK}`;
      const archW = Math.round(ctx.measureText(perk.archetype).width + 10 * scale);
      const archH = Math.round(15 * scale);
      this.fillRoundRect(ctx, textLeft, row1Y - archH * 0.5, archW, archH, 4 * scale, perk.accentColor);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(perk.archetype, textLeft + archW * 0.5, row1Y + 0.3);

      ctx.font = `900 ${this.fs(14.5, scale, 12.5)}px ${FONT_STACK}`;
      ctx.fillStyle = perk.inkColor;
      ctx.textAlign = 'left';
      ctx.fillText(
        this.truncateText(ctx, perk.title, Math.max(40 * scale, textMaxW - archW - 6 * scale)),
        textLeft + archW + 6 * scale,
        row1Y + 0.5
      );

      ctx.font = `700 ${this.fs(10.8, scale, 9.6)}px ${FONT_STACK}`;
      ctx.fillStyle = '#4A3520';
      ctx.fillText(this.truncateText(ctx, perk.desc, textMaxW), textLeft, row2Y + 0.4);

      ctx.restore();

      this.pushButton(core, btnId, cardRect, () => core.selectRunPerk(perk.id));
      curY += cardH + cardGap;
    }

    ctx.restore();
  }

  private drawPauseOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    // Deep warm-espresso scrim so underlying HUD / bars never bleed or clash with modal edges
    ctx.fillStyle = 'rgba(26, 18, 10, 0.74)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const showSpearGuide = core.isSpeakerSideEnabled();
    const cardW = Math.min(stage.w - 44 * scale, Math.round(304 * scale));
    const guideH = showSpearGuide ? Math.round(80 * scale) : 0;
    const cardH = Math.round(288 * scale) + (showSpearGuide ? guideH + Math.round(12 * scale) : 0);
    const tabW = Math.round(92 * scale);
    const tabH = Math.round(14 * scale);
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.49;
    const x = cx - cardW * 0.5;
    const y = cy - cardH * 0.5;
    const rad = Math.round(14 * scale);

    // Swallow taps behind modal
    this.pushButton(core, 'pause_backdrop', stage, () => {});

    // Tilted kraft backing sheet
    ctx.save();
    ctx.translate(cx, cy + 4 * scale);
    ctx.rotate(-0.025);
    this.fillRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#DFC498');
    this.strokeRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#8C6D46', 1.5);
    ctx.restore();

    // Manila folder modal card
    ctx.save();
    ctx.shadowColor = 'rgba(18, 12, 6, 0.36)';
    ctx.shadowBlur = 18 * scale;
    ctx.shadowOffsetY = 6 * scale;
    this.drawManilaFolderPath(ctx, x, y, cardW, cardH, tabW, tabH, rad);
    ctx.fillStyle = '#FCF9F2';
    ctx.fill();
    ctx.restore();

    this.drawManilaFolderPath(ctx, x, y, cardW, cardH, tabW, tabH, rad);
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Binder eyelet inside tab
    ctx.beginPath();
    ctx.arc(x + 25 * scale, y - tabH * 0.48, 3.6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#E8D6B5';
    ctx.fill();
    ctx.strokeStyle = '#8C6D46';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Header band inside folder
    const hdrH = Math.round(64 * scale);
    ctx.save();
    this.roundRectPath(ctx, x, y, cardW, cardH, rad);
    ctx.clip();
    ctx.fillStyle = '#F3E9D6';
    ctx.fillRect(x, y, cardW, hdrH);
    ctx.fillStyle = 'rgba(140, 109, 70, 0.22)';
    ctx.fillRect(x, y + hdrH - 1, cardW, 1);
    ctx.restore();

    ctx.font = `900 ${this.fs(19, scale, 16)}px ${FONT_STACK}`;
    ctx.fillStyle = '#3B2818';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('工位摸鱼暂停中', cx, y + 25 * scale);

    const waveNum = Math.min(core.targetBossCount, core.bossWaveIndex + 1);
    const metaStr = core.isTutorialMatch
      ? `新手教学关 · 当前得分 ${core.score.toLocaleString()}`
      : `第${waveNum}/${core.targetBossCount}波 · 得分 ${core.score.toLocaleString()} · 忍耐 ${Math.ceil(core.endurance)}/${core.maxEndurance}`;
    ctx.font = `700 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = '#7D664E';
    ctx.fillText(this.truncateText(ctx, metaStr, cardW - 28 * scale), cx, y + 46 * scale);

    const btnW = cardW - 36 * scale;
    const bx = x + 18 * scale;
    let nextY = y + hdrH + Math.round(14 * scale);

    // Compact Spearhead Two-Family Quick Cheat Sheet (Standard / Hard modes)
    if (showSpearGuide) {
      const gx = bx;
      const gy = nextY;
      this.fillRoundRect(ctx, gx, gy, btnW, guideH, 8 * scale, '#F8F1E3');
      this.strokeRoundRect(ctx, gx, gy, btnW, guideH, 8 * scale, '#D7C5A5', 1.2);

      // Tiny title strip
      ctx.font = `800 ${this.fs(9.6, scale, 9)}px ${FONT_STACK}`;
      ctx.fillStyle = '#6B5238';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('矛头双系速查 · 我/老板选一边（含金词/双动升阶）', gx + 9 * scale, gy + 13 * scale);

      const rows: Array<{ tag: string; desc: string; bg: string; border: string; ink: string; yOff: number }> = [
        {
          tag: '反杀系',
          desc: '老板+动+？/！ → 打断破盾 · 绝杀反扣',
          bg: '#FEF2F2',
          border: '#F87171',
          ink: '#B91C1C',
          yOff: 36,
        },
        {
          tag: '太极系',
          desc: '我+动+？/！ → 苟血降速蓄怒 · 以退为进',
          bg: '#F0F9FF',
          border: '#38BDF8',
          ink: '#0369A1',
          yOff: 62,
        },
      ];
      for (const row of rows) {
        const ry = gy + Math.round(row.yOff * scale);
        const tagW = Math.round(42 * scale);
        const tagH = Math.round(18 * scale);
        this.fillRoundRect(ctx, gx + 9 * scale, ry - tagH * 0.5, tagW, tagH, 4 * scale, row.bg);
        this.strokeRoundRect(ctx, gx + 9 * scale, ry - tagH * 0.5, tagW, tagH, 4 * scale, row.border, 1);
        ctx.font = `900 ${this.fs(9.5, scale, 8.8)}px ${FONT_STACK}`;
        ctx.fillStyle = row.ink;
        ctx.textAlign = 'center';
        ctx.fillText(row.tag, gx + 9 * scale + tagW * 0.5, ry + 0.5);

        ctx.font = `700 ${this.fs(9.8, scale, 9)}px ${FONT_STACK}`;
        ctx.fillStyle = '#4A3520';
        ctx.textAlign = 'left';
        ctx.fillText(
          this.truncateText(ctx, row.desc, btnW - tagW - 22 * scale),
          gx + 15 * scale + tagW,
          ry + 0.5
        );
      }
      nextY = gy + guideH + Math.round(12 * scale);
    } else {
      nextY = y + hdrH + Math.round(18 * scale);
    }

    // Clear 3-tier action hierarchy with generous vertical separation
    const resumeH = Math.round(44 * scale);
    const restartH = Math.round(40 * scale);
    const homeH = Math.round(36 * scale);
    const yResume = nextY;
    const yRestart = yResume + resumeH + Math.round(12 * scale);
    const dividerY = yRestart + restartH + Math.round(13 * scale);
    const yHome = dividerY + Math.round(13 * scale);

    // Subtle dashed separator before low-priority exit action
    ctx.save();
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.strokeStyle = 'rgba(140, 109, 70, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bx + 8 * scale, dividerY);
    ctx.lineTo(bx + btnW - 8 * scale, dividerY);
    ctx.stroke();
    ctx.restore();

    this.drawModalButton(
      ctx,
      core,
      'pause_resume',
      { x: bx, y: yResume, w: btnW, h: resumeH },
      '继续反击',
      '#059669',
      '#FFFFFF',
      '#065F46',
      scale,
      () => core.togglePause()
    );
    this.drawModalButton(
      ctx,
      core,
      'pause_restart',
      { x: bx, y: yRestart, w: btnW, h: restartH },
      '重新开局',
      '#4D82A8',
      '#FFFFFF',
      '#2E5775',
      scale,
      () => core.startNewMatch(),
      'replay'
    );
    this.drawModalButton(
      ctx,
      core,
      'pause_lobby',
      { x: bx, y: yHome, w: btnW, h: homeH },
      '回到主页',
      '#FBF7EE',
      '#5C4328',
      '#C7B498',
      scale,
      () => core.returnToLobby()
    );
  }

  private drawModalButton(
    ctx: CanvasRenderingContext2D,
    core: GameCore,
    id: string,
    rect: Rect,
    label: string,
    bgColor: string,
    textColor: string,
    borderColor: string,
    scale: number,
    action: () => void,
    icon?: VectorIconKind
  ): void {
    const pressed = this.isPressed(core, id);
    const yOff = pressed ? 2.5 * scale : 0;
    const rad = Math.round(11 * scale);
    const upperBg = bgColor.toUpperCase();
    const isLight = upperBg === '#FAF5EC' || upperBg === '#FBF7EE';

    // Ambient soft drop shadow + chunky 3D bottom lip
    ctx.save();
    ctx.shadowColor = isLight ? 'rgba(74, 53, 32, 0.14)' : 'rgba(42, 26, 12, 0.24)';
    ctx.shadowBlur = (isLight ? 5 : 8) * scale;
    ctx.shadowOffsetY = (isLight ? 2 : 3.5) * scale;
    this.fillRoundRect(ctx, rect.x, rect.y + 3.8 * scale, rect.w, rect.h, rad, isLight ? '#D9C9AE' : borderColor);
    ctx.restore();

    // Subtle vertical gradient for colored CTAs so buttons match the tactile hero look
    let fillStyle: string | CanvasGradient = bgColor;
    if (!isLight) {
      const grad = ctx.createLinearGradient(0, rect.y + yOff, 0, rect.y + yOff + rect.h);
      if (upperBg === '#E83E4C') {
        grad.addColorStop(0, '#F24957');
        grad.addColorStop(1, '#DA2B3A');
      } else if (upperBg === '#059669') {
        grad.addColorStop(0, '#10B981');
        grad.addColorStop(1, '#059669');
      } else if (upperBg === '#D97706') {
        grad.addColorStop(0, '#F59E0B');
        grad.addColorStop(1, '#D97706');
      } else if (upperBg === '#4D82A8') {
        grad.addColorStop(0, '#5A90B8');
        grad.addColorStop(1, '#437599');
      } else {
        grad.addColorStop(0, bgColor);
        grad.addColorStop(1, bgColor);
      }
      fillStyle = grad;
    }

    this.fillRoundRect(ctx, rect.x, rect.y + yOff, rect.w, rect.h, rad, fillStyle);
    this.strokeRoundRect(
      ctx,
      rect.x,
      rect.y + yOff,
      rect.w,
      rect.h,
      rad,
      isLight ? borderColor : '#4A3520',
      isLight ? 1.5 : 2
    );

    if (!isLight) {
      this.strokeRoundRect(
        ctx,
        rect.x + 2 * scale,
        rect.y + yOff + 2 * scale,
        rect.w - 4 * scale,
        rect.h - 4 * scale,
        rad - 2 * scale,
        'rgba(255, 255, 255, 0.30)',
        1.2
      );
    }

    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + yOff + rect.h * 0.5;
    ctx.font = `${isLight ? '800' : '900'} ${this.fs(13.5, scale, 12)}px ${FONT_STACK}`;
    if (icon) {
      const tw = ctx.measureText(label).width;
      const iconX = cx - tw * 0.5 - 11 * scale;
      if (!isLight) {
        this.drawVectorIcon(ctx, icon, iconX, cy + 1.2 * scale, 13 * scale, 'rgba(74, 53, 32, 0.45)');
      }
      this.drawVectorIcon(ctx, icon, iconX, cy, 13 * scale, textColor);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!isLight) {
        ctx.fillStyle = 'rgba(74, 53, 32, 0.45)';
        ctx.fillText(label, cx + 8 * scale, cy + 1.6 * scale);
      }
      ctx.fillStyle = textColor;
      ctx.fillText(label, cx + 8 * scale, cy + 0.5);
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!isLight) {
        ctx.fillStyle = 'rgba(74, 53, 32, 0.45)';
        ctx.fillText(label, cx, cy + 1.6 * scale);
      }
      ctx.fillStyle = textColor;
      ctx.fillText(label, cx, cy + 0.5);
    }

    this.pushButton(core, id, rect, action);
  }

  // =========================================================================
  // SETTLEMENT MODAL: Tactile Case-Closed / Appraisal Manila Sheet
  // =========================================================================
  private drawSettlementModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const s = core.settlement;
    if (!s) return;
    const { stage, scale } = core.layout;

    this.pushButton(core, 'settlement_backdrop', stage, () => {});

    const padX = Math.round(14 * scale);
    const cardW = Math.min(stage.w - padX * 2, Math.round(360 * scale));
    const maxCardH = stage.h - Math.round(22 * scale);
    const hasBonusAd = s.canRevive || Boolean(s.doubleScoreAvailable);
    const hasPersona = Boolean(s.spearheadPersona);
    const hasBuildOrUnlock =
      Boolean(s.runPerks && s.runPerks.length > 0) ||
      Boolean(s.newBossUnlocks && s.newBossUnlocks.length > 0) ||
      Boolean(s.newHotwordUnlocks && s.newHotwordUnlocks.length > 0);
    const baseCardH =
      (hasBonusAd ? 516 : 462) + (hasPersona ? 40 : 0) + (hasBuildOrUnlock ? 34 : 0);
    const sv = Math.min(scale, maxCardH / baseCardH);
    const cardH = Math.round(baseCardH * sv);
    const cardX = Math.round(stage.x + (stage.w - cardW) * 0.5);
    const cardY = Math.round(stage.y + (stage.h - cardH) * 0.5);
    const cx = cardX + cardW * 0.5;
    const cy = cardY + cardH * 0.5;
    const rad = Math.round(14 * scale);

    // Dual tilted backing sheets for rich Manila folder depth
    ctx.save();
    ctx.translate(cx, cy + 5.5 * scale);
    ctx.rotate(-0.022);
    this.fillRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#D9BC8C');
    this.strokeRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#8C6D46', 1.4);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy + 3 * scale);
    ctx.rotate(0.014);
    this.fillRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#EFE1C7');
    this.strokeRoundRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, rad, '#A3845B', 1.3);
    ctx.restore();

    // Main Appraisal Manila Sheet
    ctx.save();
    ctx.shadowColor = 'rgba(18, 12, 6, 0.36)';
    ctx.shadowBlur = 18 * scale;
    ctx.shadowOffsetY = 6 * scale;
    this.fillRoundRect(ctx, cardX, cardY, cardW, cardH, rad, '#FCF9F2');
    ctx.restore();
    this.drawKraftGrain(ctx, cardX, cardY, cardW, cardH, 63, scale);

    // Header Banner with paper-printed sheen / celebration accents
    const headerH = Math.round(62 * sv);
    ctx.save();
    this.roundRectPath(ctx, cardX, cardY, cardW, cardH, rad);
    ctx.clip();
    const hdrGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + headerH);
    if (s.victory) {
      hdrGrad.addColorStop(0, '#16BA84');
      hdrGrad.addColorStop(1, '#059265');
    } else if (s.outcome === 'overtime_fail') {
      hdrGrad.addColorStop(0, '#F59E0B');
      hdrGrad.addColorStop(1, '#D97706');
    } else {
      hdrGrad.addColorStop(0, '#EF4444');
      hdrGrad.addColorStop(1, '#D12B39');
    }
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(cardX, cardY, cardW, headerH);

    if (s.victory) {
      // Soft diagonal celebratory paper sheen & subtle comic sparkles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.beginPath();
      ctx.moveTo(cardX + cardW * 0.42, cardY);
      ctx.lineTo(cardX + cardW * 0.62, cardY);
      ctx.lineTo(cardX + cardW * 0.48, cardY + headerH);
      ctx.lineTo(cardX + cardW * 0.28, cardY + headerH);
      ctx.closePath();
      ctx.fill();
      this.drawVectorIcon(ctx, 'sparkle', cardX + cardW - 90 * scale, cardY + 18 * sv, 10 * scale, 'rgba(255, 255, 255, 0.34)');
      this.drawVectorIcon(ctx, 'sparkle', cardX + cardW - 76 * scale, cardY + 42 * sv, 7 * scale, 'rgba(255, 245, 180, 0.42)');
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = Math.round(7 * scale);
      for (let sx = cardX - headerH; sx < cardX + cardW + headerH; sx += Math.round(20 * scale)) {
        ctx.beginPath();
        ctx.moveTo(sx, cardY);
        ctx.lineTo(sx + headerH, cardY + headerH);
        ctx.stroke();
      }
    }
    // Crisp top paper bevel highlight + comic bottom border rule
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(cardX, cardY, cardW, 2.5);
    ctx.fillStyle = '#4A3520';
    ctx.fillRect(cardX, cardY + headerH - 2.2, cardW, 2.2);
    ctx.restore();

    this.strokeRoundRect(ctx, cardX, cardY, cardW, cardH, rad, '#4A3520', 2.2);

    const headerTitle = s.victory
      ? '工位反杀大捷！'
      : s.outcome === 'overtime_fail'
      ? '到点遗憾加时'
      : '忍耐度告罄';
    ctx.font = `900 ${this.fs(19.5, scale, 16)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(42, 26, 12, 0.28)';
    ctx.fillText(headerTitle, cardX + 16 * scale, cardY + 23.5 * sv);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(headerTitle, cardX + 16 * scale, cardY + 22 * sv);

    ctx.font = `700 ${this.fs(10.8, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillText(
      this.truncateText(ctx, `${s.topicTitle} · ${s.difficultyLabel} · ${s.rankTitle}`, cardW - 96 * scale),
      cardX + 16 * scale,
      cardY + 44 * sv
    );

    // Official Tilted Rubber-Stamp Grade Seal top-right (distinct stamp card with micro label)
    const stampW = Math.round(54 * scale);
    const stampH = Math.round(41 * sv);
    const stampCx = cardX + cardW - stampW * 0.5 - 13 * scale;
    const stampCy = cardY + headerH * 0.5 + 1 * sv;
    const isTopGrade = s.damageGrade === 'SSS' || s.damageGrade === 'S';
    const stampInk = isTopGrade ? '#D12B39' : '#4A3520';
    ctx.save();
    ctx.translate(stampCx, stampCy);
    ctx.rotate(-0.075);
    ctx.save();
    ctx.shadowColor = 'rgba(26, 18, 10, 0.26)';
    ctx.shadowBlur = 6 * scale;
    ctx.shadowOffsetY = 2.5 * scale;
    this.fillRoundRect(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 8 * scale, '#FFFDF6');
    ctx.restore();
    this.strokeRoundRect(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 8 * scale, '#4A3520', 1.8);
    this.strokeRoundRect(ctx, -stampW * 0.5 + 2.8, -stampH * 0.5 + 2.8, stampW - 5.6, stampH - 5.6, 5.5 * scale, stampInk, 1.15);

    ctx.font = `800 ${this.fs(8, scale, 7.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#8C6D46';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('反杀评级', 0, -stampH * 0.27);

    ctx.font = `900 ${this.fs(17, scale, 14)}px ${MONO_STACK}`;
    ctx.fillStyle = stampInk;
    ctx.fillText(s.damageGrade, 0, stampH * 0.14);
    ctx.restore();

    // 3-Star Strip inside a warm understated parchment cradle so it pairs harmoniously with top-right seal
    let curY = cardY + headerH + Math.round(14 * sv);
    const starRowH = Math.round(30 * sv);
    const starCenterX = cardX + cardW * 0.5;
    const starPillW = Math.round(118 * scale);
    this.fillRoundRect(ctx, starCenterX - starPillW * 0.5, curY, starPillW, starRowH, starRowH * 0.5, '#FBF4E4');
    this.strokeRoundRect(ctx, starCenterX - starPillW * 0.5, curY, starPillW, starRowH, starRowH * 0.5, '#E2CEAA', 1.15);
    for (let i = 0; i < 3; i++) {
      const lit = i < s.matchStars;
      const isCenterStar = i === 1;
      const sx = starCenterX + (i - 1) * 31 * scale;
      const sy = curY + starRowH * 0.5 + (isCenterStar ? -0.5 : 0.5) * scale;
      this.drawStarIcon(
        ctx,
        sx,
        sy,
        (isCenterStar ? 12.2 : 10.6) * scale,
        lit ? '#F6B128' : '#E7DEC9',
        lit ? '#9B5B13' : '#C4B395'
      );
    }
    curY += starRowH + Math.round(10 * sv);

    // Verdict quote
    ctx.font = `700 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#5C4328';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const verdictLines = this.wrapTextLines(ctx, s.verdict, cardW - 34 * scale, 2);
    for (let i = 0; i < verdictLines.length; i++) {
      ctx.fillText(verdictLines[i], starCenterX, curY + i * 16 * sv);
    }
    curY += verdictLines.length * 16 * sv + Math.round(14 * sv);

    // 4-Box KPI Index Cards with subtle bottom paper lip
    const gridGap = Math.round(8 * scale);
    const boxW = Math.floor((cardW - 30 * scale - gridGap * 3) / 4);
    const boxH = Math.round(50 * sv);
    const kpis = [
      { label: s.isNewBest ? '新纪录' : '本局得分', val: s.score.toLocaleString(), col: s.isNewBest ? '#DC2626' : '#3B2818' },
      { label: '击破护盾', val: `${s.shieldsBroken}盾`, col: '#0284C7' },
      { label: '最高连击', val: `${s.maxCombo}连`, col: '#B45309' },
      { label: s.earlyLeaveSec && s.earlyLeaveSec > 0 ? '提前下班' : '存活用时', val: s.earlyLeaveSec && s.earlyLeaveSec > 0 ? `${s.earlyLeaveSec}s` : `${s.timeSurvived}s`, col: '#059669' },
    ];
    for (let i = 0; i < 4; i++) {
      const bx = cardX + 15 * scale + i * (boxW + gridGap);
      this.fillRoundRect(ctx, bx, curY + 2.2 * scale, boxW, boxH, 8 * scale, '#E0D1B6');
      this.fillRoundRect(ctx, bx, curY, boxW, boxH, 8 * scale, '#FAF4E8');
      this.strokeRoundRect(ctx, bx, curY, boxW, boxH, 8 * scale, '#CDBB9B', 1.2);

      ctx.font = `900 ${this.fs(14.5, scale, 12)}px ${MONO_STACK}`;
      ctx.fillStyle = kpis[i].col;
      ctx.textAlign = 'center';
      ctx.fillText(kpis[i].val, bx + boxW * 0.5, curY + 19 * sv);

      ctx.font = `700 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
      ctx.fillStyle = '#7D664E';
      ctx.fillText(kpis[i].label, bx + boxW * 0.5, curY + 37.5 * sv);
    }
    curY += boxH + Math.round(hasPersona ? 9 * sv : 15 * sv);

    // Optional Spearhead Persona Easter Egg Strip (反杀 vs 认命 倾向称号)
    if (s.spearheadPersona) {
      const p = s.spearheadPersona;
      const pH = Math.round(33 * sv);
      const pRect: Rect = { x: cardX + 15 * scale, y: curY, w: cardW - 30 * scale, h: pH };
      const pBg = p.dominant === 'boss' ? '#FEF6F6' : p.dominant === 'self' ? '#F2F9FE' : '#FDF8EC';
      const pBorder = p.dominant === 'boss' ? '#F3B4B9' : p.dominant === 'self' ? '#9FD4F2' : '#DEC38E';
      const badgeFill = p.dominant === 'boss' ? '#D92D3A' : p.dominant === 'self' ? '#0284C7' : '#B45309';

      this.fillRoundRect(ctx, pRect.x, pRect.y, pRect.w, pRect.h, 7 * scale, pBg);
      this.strokeRoundRect(ctx, pRect.x, pRect.y, pRect.w, pRect.h, 7 * scale, pBorder, 1.15);

      // Subtle 3px red-vs-blue proportion bar clipped along the bottom edge
      const totalShots = Math.max(1, p.bossCount + p.selfCount);
      const bossRatio = p.bossCount / totalShots;
      const barH = Math.max(2.5, Math.round(3 * sv));
      ctx.save();
      this.roundRectPath(ctx, pRect.x, pRect.y, pRect.w, pRect.h, 7 * scale);
      ctx.clip();
      const splitX = pRect.x + Math.round(pRect.w * bossRatio);
      if (p.bossCount > 0) {
        ctx.fillStyle = '#E83E4C';
        ctx.fillRect(pRect.x, pRect.y + pRect.h - barH, splitX - pRect.x, barH);
      }
      if (p.selfCount > 0) {
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(splitX, pRect.y + pRect.h - barH, pRect.x + pRect.w - splitX, barH);
      }
      ctx.restore();

      const midY = pRect.y + (pRect.h - barH) * 0.5 + 0.5;

      // Left Persona Title Stamp Pill
      ctx.font = `900 ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
      const badgeW = Math.round(ctx.measureText(p.title).width + 13 * scale);
      const badgeH = Math.round(18.5 * sv);
      const badgeX = pRect.x + 7 * scale;
      this.fillRoundRect(ctx, badgeX, midY - badgeH * 0.5, badgeW, badgeH, 4.5 * scale, badgeFill);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.title, badgeX + badgeW * 0.5, midY + 0.3);

      // Right Dual-Color Ratio Chip (反X / 苟Y)
      const bossPart = `反${p.bossCount}`;
      const sepPart = ' / ';
      const selfPart = `苟${p.selfCount}`;
      ctx.font = `800 ${this.fs(9.8, scale, 9)}px ${MONO_STACK}`;
      const wBoss = ctx.measureText(bossPart).width;
      const wSep = ctx.measureText(sepPart).width;
      const wSelf = ctx.measureText(selfPart).width;
      const ratioPillW = Math.round(wBoss + wSep + wSelf + 12 * scale);
      const ratioPillH = Math.round(18 * sv);
      const ratioPillX = pRect.x + pRect.w - ratioPillW - 7 * scale;
      this.fillRoundRect(ctx, ratioPillX, midY - ratioPillH * 0.5, ratioPillW, ratioPillH, 4.5 * scale, '#FFFDF7');
      this.strokeRoundRect(ctx, ratioPillX, midY - ratioPillH * 0.5, ratioPillW, ratioPillH, 4.5 * scale, '#DFD0B5', 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#C81E2B';
      ctx.fillText(bossPart, ratioPillX + 6 * scale, midY + 0.3);
      ctx.fillStyle = '#A08A6C';
      ctx.fillText(sepPart, ratioPillX + 6 * scale + wBoss, midY + 0.3);
      ctx.fillStyle = '#0369A1';
      ctx.fillText(selfPart, ratioPillX + 6 * scale + wBoss + wSep, midY + 0.3);

      // Middle Witty Tagline
      const tagX = badgeX + badgeW + 7 * scale;
      const tagMaxW = Math.max(36, ratioPillX - tagX - 6 * scale);
      ctx.font = `700 ${this.fs(9.8, scale, 9)}px ${FONT_STACK}`;
      ctx.fillStyle = '#5C4328';
      ctx.textAlign = 'left';
      ctx.fillText(this.truncateText(ctx, p.tagline, tagMaxW), tagX, midY + 0.3);

      curY += pH + Math.round(hasBuildOrUnlock ? 7 * sv : 10 * sv);
    }

    // Phase 4: Run Perk Build Chips & New Almanac Unlock Strip (clickable jump straight to Almanac!)
    if (hasBuildOrUnlock) {
      const bH = Math.round(27 * sv);
      const bRect: Rect = { x: cardX + 15 * scale, y: curY, w: cardW - 30 * scale, h: bH };
      this.fillRoundRect(ctx, bRect.x, bRect.y, bRect.w, bRect.h, 6.5 * scale, '#FFFBF0');
      this.strokeRoundRect(ctx, bRect.x, bRect.y, bRect.w, bRect.h, 6.5 * scale, '#DFC896', 1.15);

      const newBossN = s.newBossUnlocks?.length ?? 0;
      const newHwN = s.newHotwordUnlocks?.length ?? 0;
      const hasNewUnlock = newBossN > 0 || newHwN > 0;
      const bMidY = bRect.y + bRect.h * 0.5;

      let rightEdgeX = bRect.x + bRect.w - 6 * scale;
      if (hasNewUnlock) {
        const parts: string[] = [];
        if (newBossN > 0) parts.push(`+${newBossN}老板`);
        if (newHwN > 0) parts.push(`+${newHwN}热词`);
        const uLabel = `新点亮 ${parts.join('/')} ›`;
        ctx.font = `900 ${this.fs(9.4, scale, 8.6)}px ${FONT_STACK}`;
        const uW = Math.round(ctx.measureText(uLabel).width + 12 * scale);
        const uH = Math.round(18 * sv);
        const uRect: Rect = {
          x: bRect.x + bRect.w - uW - 5 * scale,
          y: Math.round(bMidY - uH * 0.5),
          w: uW,
          h: uH,
        };
        this.fillRoundRect(ctx, uRect.x, uRect.y, uRect.w, uRect.h, 4.5 * scale, '#F59E0B');
        this.strokeRoundRect(ctx, uRect.x, uRect.y, uRect.w, uRect.h, 4.5 * scale, '#92400E', 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(uLabel, uRect.x + uRect.w * 0.5, bMidY + 0.3);
        this.pushButton(core, 'settle_new_unlocks', uRect, () =>
          core.toggleQuoteWall(newBossN > 0 ? 'bosses' : 'hotwords')
        );
        rightEdgeX = uRect.x - 6 * scale;
      }

      // Left side: Run Perks chips (or summary of new unlocks if no perks picked yet)
      let lx = bRect.x + 7 * scale;
      if (s.runPerks && s.runPerks.length > 0) {
        ctx.font = `800 ${this.fs(9.2, scale, 8.5)}px ${FONT_STACK}`;
        ctx.fillStyle = '#8C6D46';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const lbl = '流派:';
        ctx.fillText(lbl, lx, bMidY + 0.3);
        lx += ctx.measureText(lbl).width + 4 * scale;

        for (const rp of s.runPerks) {
          ctx.font = `800 ${this.fs(9.1, scale, 8.4)}px ${FONT_STACK}`;
          const chipW = Math.round(ctx.measureText(rp.title).width + 9 * scale);
          const chipH = Math.round(17 * sv);
          if (lx + chipW > rightEdgeX) break;
          this.fillRoundRect(ctx, lx, Math.round(bMidY - chipH * 0.5), chipW, chipH, 4 * scale, '#FFFDF7');
          this.strokeRoundRect(ctx, lx, Math.round(bMidY - chipH * 0.5), chipW, chipH, 4 * scale, rp.accentColor, 1.15);
          ctx.fillStyle = rp.accentColor;
          ctx.textAlign = 'center';
          ctx.fillText(rp.title, lx + chipW * 0.5, bMidY + 0.3);
          lx += chipW + 4 * scale;
        }
      } else {
        this.drawVectorIcon(ctx, 'sparkle', lx + 5 * scale, bMidY, 10 * scale, '#D97706');
        ctx.font = `800 ${this.fs(9.8, scale, 9)}px ${FONT_STACK}`;
        ctx.fillStyle = '#78350F';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const unlockNames = [
          ...(s.newBossUnlocks ?? []),
          ...(s.newHotwordUnlocks ?? []).map((w) => `【${w}】`),
        ].join(' ');
        ctx.fillText(
          this.truncateText(ctx, `图鉴收录：${unlockNames}`, Math.max(40, rightEdgeX - (lx + 14 * scale))),
          lx + 14 * scale,
          bMidY + 0.3
        );
      }

      curY += bH + Math.round(8 * sv);
    }

    // Best Quote / Workplace Coaching Note Card (layered journal memo + ruled lines + angled tapes)
    const quoteBoxH = Math.round(102 * sv);
    const quoteBoxRect: Rect = { x: cardX + 15 * scale, y: curY, w: cardW - 30 * scale, h: quoteBoxH };

    // Tilted kraft under-slip behind quote note
    ctx.save();
    ctx.translate(quoteBoxRect.x + quoteBoxRect.w * 0.5, quoteBoxRect.y + quoteBoxRect.h * 0.5 + 2 * scale);
    ctx.rotate(0.013);
    this.fillRoundRect(ctx, -quoteBoxRect.w * 0.5, -quoteBoxRect.h * 0.5, quoteBoxRect.w, quoteBoxRect.h, 10 * scale, '#EDE0C6');
    this.strokeRoundRect(ctx, -quoteBoxRect.w * 0.5, -quoteBoxRect.h * 0.5, quoteBoxRect.w, quoteBoxRect.h, 10 * scale, '#C7B28E', 1.2);
    ctx.restore();

    // Main quote memo card with soft shadow
    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.14)';
    ctx.shadowBlur = 9 * scale;
    ctx.shadowOffsetY = 3.5 * scale;
    this.fillRoundRect(ctx, quoteBoxRect.x, quoteBoxRect.y, quoteBoxRect.w, quoteBoxRect.h, 10 * scale, '#FFFDF7');
    ctx.restore();

    // Faint horizontal notebook lines clipped inside quote memo
    ctx.save();
    this.roundRectPath(ctx, quoteBoxRect.x, quoteBoxRect.y, quoteBoxRect.w, quoteBoxRect.h, 10 * scale);
    ctx.clip();
    ctx.strokeStyle = 'rgba(180, 156, 120, 0.16)';
    ctx.lineWidth = 1;
    for (let ly = quoteBoxRect.y + 30 * sv; ly < quoteBoxRect.y + quoteBoxRect.h - 10 * sv; ly += 22 * sv) {
      ctx.beginPath();
      ctx.moveTo(quoteBoxRect.x + 12 * scale, ly);
      ctx.lineTo(quoteBoxRect.x + quoteBoxRect.w - 12 * scale, ly);
      ctx.stroke();
    }
    ctx.restore();
    this.strokeRoundRect(ctx, quoteBoxRect.x, quoteBoxRect.y, quoteBoxRect.w, quoteBoxRect.h, 10 * scale, '#BA9F78', 1.5);

    // Translucent masking tape at top-center of quote memo
    ctx.save();
    ctx.translate(starCenterX, quoteBoxRect.y);
    ctx.rotate(-0.025);
    ctx.fillStyle = 'rgba(229, 213, 180, 0.86)';
    ctx.fillRect(-20 * scale, -4.5 * scale, 40 * scale, 9 * scale);
    ctx.strokeStyle = 'rgba(154, 126, 86, 0.36)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-20 * scale, -4.5 * scale, 40 * scale, 9 * scale);
    ctx.restore();

    if (s.bestQuote) {
      // Comparison poster pill sticker button on right (matches Lobby switch pill style)
      const compBtnW = Math.round(90 * scale);
      const compBtnH = Math.round(25 * sv);
      const compBtnRect: Rect = {
        x: quoteBoxRect.x + quoteBoxRect.w - compBtnW - 10 * scale,
        y: quoteBoxRect.y + 11 * sv,
        w: compBtnW,
        h: compBtnH,
      };
      const compPressed = this.isPressed(core, 'settle_comp_share');
      const compY = compBtnRect.y + (compPressed ? 1.5 : 0);
      const compRad = compBtnH * 0.5;
      this.fillRoundRect(ctx, compBtnRect.x, compY + 2 * scale, compBtnRect.w, compBtnRect.h, compRad, '#355D7A');
      this.fillRoundRect(ctx, compBtnRect.x, compY, compBtnRect.w, compBtnRect.h, compRad, '#4D82A8');
      this.strokeRoundRect(ctx, compBtnRect.x, compY, compBtnRect.w, compBtnRect.h, compRad, '#355D7A', 1.3);
      this.drawVectorIcon(ctx, 'sparkle', compBtnRect.x + 12.5 * scale, compY + compBtnH * 0.5, 8.5 * scale, '#FFFFFF');
      ctx.font = `700 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('生成对照图', compBtnRect.x + compBtnW * 0.5 + 4.5 * scale, compY + compBtnH * 0.5 + 0.5);
      this.pushButton(core, 'settle_comp_share', compBtnRect, () => core.openComparisonShare());

      // Header tag + optional spearhead family badge
      const isBestBoss = s.bestQuote.speakerSide === 'boss';
      const isBestSelf = s.bestQuote.speakerSide === 'self';
      let headerTextX = quoteBoxRect.x + 12 * scale;
      const headerY = quoteBoxRect.y + 18 * sv;
      if (isBestBoss || isBestSelf) {
        const famLabel = isBestBoss ? '反杀系' : '太极系';
        ctx.font = `900 ${this.fs(9.2, scale, 8.5)}px ${FONT_STACK}`;
        const famW = Math.round(ctx.measureText(famLabel).width + 10 * scale);
        const famH = Math.round(15.5 * sv);
        const famTop = Math.round(headerY - famH * 0.5);
        this.fillRoundRect(ctx, headerTextX, famTop, famW, famH, 4 * scale, isBestBoss ? '#FEF2F2' : '#F0F9FF');
        this.strokeRoundRect(ctx, headerTextX, famTop, famW, famH, 4 * scale, isBestBoss ? '#F87171' : '#38BDF8', 1);
        ctx.fillStyle = isBestBoss ? '#B91C1C' : '#0369A1';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(famLabel, headerTextX + famW * 0.5, headerY + 0.5);
        headerTextX += famW + 6 * scale;
      }
      ctx.font = `800 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
      ctx.fillStyle = isBestSelf ? '#0369A1' : '#B45309';
      ctx.textAlign = 'left';
      ctx.fillText(
        this.truncateText(ctx, `本局最佳金句 · ${s.bestQuote.comboTitle}`, Math.max(40, compBtnRect.x - headerTextX - 6 * scale)),
        headerTextX,
        headerY
      );

      // Strong typographic focal quote with subtle family highlight wash
      const quoteStr = `『${this.truncateText(ctx, s.bestQuote.text, quoteBoxRect.w - 118 * scale)}』`;
      ctx.font = `900 ${this.fs(18.5, scale, 15)}px ${FONT_STACK}`;
      const qWidth = ctx.measureText(quoteStr).width;
      this.fillRoundRect(
        ctx,
        quoteBoxRect.x + 11 * scale,
        quoteBoxRect.y + 42 * sv,
        Math.min(quoteBoxRect.w - 114 * scale, qWidth + 6 * scale),
        10 * sv,
        4 * scale,
        isBestSelf ? 'rgba(2, 132, 199, 0.11)' : 'rgba(220, 38, 38, 0.10)'
      );
      ctx.fillStyle = isBestSelf ? '#0369A1' : '#D92D3A';
      ctx.fillText(quoteStr, quoteBoxRect.x + 12 * scale, quoteBoxRect.y + 45 * sv);

      // Dashed divider separating counter-quote from subdued original Boss line
      ctx.save();
      ctx.setLineDash([3 * scale, 2.5 * scale]);
      ctx.strokeStyle = 'rgba(166, 145, 114, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(quoteBoxRect.x + 12 * scale, quoteBoxRect.y + 66 * sv);
      ctx.lineTo(quoteBoxRect.x + quoteBoxRect.w - 12 * scale, quoteBoxRect.y + 66 * sv);
      ctx.stroke();
      ctx.restore();

      ctx.font = `600 ${this.fs(10.2, scale, 9.5)}px ${FONT_STACK}`;
      ctx.fillStyle = '#8A755C';
      ctx.fillText(`原句: ${this.truncateText(ctx, s.bestQuote.sourceSentence, quoteBoxRect.w - 24 * scale)}`, quoteBoxRect.x + 12 * scale, quoteBoxRect.y + 82 * sv);
    } else {
      const tipX = quoteBoxRect.x + 28 * scale;
      this.drawVectorIcon(ctx, 'scissors', tipX, quoteBoxRect.y + quoteBoxRect.h * 0.5, 22 * scale, '#B44335');
      ctx.textAlign = 'left';
      ctx.font = `800 ${this.fs(12.5, scale, 11)}px ${FONT_STACK}`;
      ctx.fillStyle = '#4A3520';
      ctx.fillText('本局暂未打出反杀金句', quoteBoxRect.x + 50 * scale, quoteBoxRect.y + 37 * sv);
      ctx.font = `600 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
      ctx.fillStyle = '#7D664E';
      ctx.fillText('划切废字后点【老板】+ 橙色【动】字 +【！】，即可甩回反杀！', quoteBoxRect.x + 50 * scale, quoteBoxRect.y + 62 * sv);
    }
    curY += quoteBoxH + Math.round(14 * sv);

    // Journal Sticky-Note Hook Strip above footer buttons (matches Lobby sticky-tag language)
    const hookH = Math.round(35 * sv);
    const hookRect: Rect = { x: cardX + 15 * scale, y: curY, w: cardW - 30 * scale, h: hookH };
    const hookBg = s.nearMissUrgent ? '#FDF0F1' : '#FDF6DF';
    const hookBorder = s.nearMissUrgent ? '#CFA0A5' : '#CCAF6E';
    const hookAccent = s.nearMissUrgent ? '#D12B39' : '#D19334';
    const hookInk = s.nearMissUrgent ? '#7A2229' : '#6B4C1F';

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.12)';
    ctx.shadowBlur = 6 * scale;
    ctx.shadowOffsetY = 2.5 * scale;
    this.fillRoundRect(ctx, hookRect.x, hookRect.y, hookRect.w, hookRect.h, 7 * scale, hookBg);
    ctx.restore();
    this.strokeRoundRect(ctx, hookRect.x, hookRect.y, hookRect.w, hookRect.h, 7 * scale, hookBorder, 1.25);

    // Left bookmark stripe + top-right micro masking tape on sticky strip
    this.fillRoundRect(ctx, hookRect.x + 1.5 * scale, hookRect.y + 4 * scale, 3.5 * scale, hookRect.h - 8 * scale, 1.75 * scale, hookAccent);
    ctx.save();
    ctx.translate(hookRect.x + hookRect.w - 14 * scale, hookRect.y);
    ctx.rotate(-0.08);
    ctx.fillStyle = 'rgba(229, 217, 191, 0.86)';
    ctx.fillRect(-8 * scale, -2.5 * scale, 16 * scale, 5 * scale);
    ctx.restore();

    // Optional one-tap Next-Tier / Switch-Topic micro-CTA pill on right side of sticky hook strip
    let hookTextMaxW = hookRect.w - 34 * scale;
    if (s.nextTierChallenge) {
      const cLabel = `${s.nextTierChallenge.label} ›`;
      ctx.font = `900 ${this.fs(9.8, scale, 9)}px ${FONT_STACK}`;
      const cBtnW = Math.round(ctx.measureText(cLabel).width + 14 * scale);
      const cBtnH = Math.round(22 * sv);
      const cBtnRect: Rect = {
        x: hookRect.x + hookRect.w - cBtnW - 6 * scale,
        y: Math.round(hookRect.y + (hookH - cBtnH) * 0.5),
        w: cBtnW,
        h: cBtnH,
      };
      const isDiffUp = s.nextTierChallenge.actionKind === 'next_diff';
      this.fillRoundRect(ctx, cBtnRect.x, cBtnRect.y + 1.5 * scale, cBtnRect.w, cBtnRect.h, 5.5 * scale, isDiffUp ? '#065F46' : '#92400E');
      this.fillRoundRect(ctx, cBtnRect.x, cBtnRect.y, cBtnRect.w, cBtnRect.h, 5.5 * scale, isDiffUp ? '#059669' : '#D97706');
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cLabel, cBtnRect.x + cBtnRect.w * 0.5, cBtnRect.y + cBtnRect.h * 0.5 + 0.3);
      this.pushButton(core, 'settle_next_tier', cBtnRect, () => core.executeNextTierChallenge());
      hookTextMaxW = cBtnRect.x - (hookRect.x + 28 * scale) - 6 * scale;
    }

    this.drawVectorIcon(
      ctx,
      s.nearMissUrgent ? 'warning' : 'sparkle',
      hookRect.x + 17 * scale,
      hookRect.y + hookH * 0.5,
      11.5 * scale,
      hookAccent
    );
    ctx.font = `800 ${this.fs(10.8, scale, 10)}px ${FONT_STACK}`;
    ctx.fillStyle = hookInk;
    ctx.textAlign = 'left';
    ctx.fillText(this.truncateText(ctx, s.nearMissHook, Math.max(40, hookTextMaxW)), hookRect.x + 28 * scale, hookRect.y + hookH * 0.5 + 0.5);

    // Footer Buttons anchored cleanly at bottom of card with clear gaps
    const btnH = Math.round(42 * sv);
    const rowGap = Math.round(11 * sv);
    const botPad = Math.round(16 * sv);
    const mainBtnY = cardY + cardH - botPad - btnH;
    const bonusBtnY = mainBtnY - btnH - rowGap;
    const topFooterY = hasBonusAd ? bonusBtnY : mainBtnY;

    // Subtle dashed separator centered cleanly above footer action zone
    const footerDividerY = Math.round((hookRect.y + hookH + topFooterY) * 0.5);
    ctx.save();
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.strokeStyle = 'rgba(140, 109, 70, 0.24)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cardX + 20 * scale, footerDividerY);
    ctx.lineTo(cardX + cardW - 20 * scale, footerDividerY);
    ctx.stroke();
    ctx.restore();

    if (hasBonusAd) {
      const adLabel = s.canRevive ? '看广告冰美式续命 (+60%忍耐)' : '看广告本局积分翻倍 (×2)';
      const adBg = s.canRevive ? '#059669' : '#D97706';
      const adBorder = s.canRevive ? '#065F46' : '#92400E';
      const placement = s.canRevive ? 'revive_overtime' : 'settlement_double';
      this.drawModalButton(
        ctx,
        core,
        'settle_ad',
        { x: cardX + 15 * scale, y: bonusBtnY, w: cardW - 30 * scale, h: btnH },
        adLabel,
        adBg,
        '#FFFFFF',
        adBorder,
        scale,
        () => core.triggerRewardedAd(placement),
        'ad_video'
      );
    }

    // Bottom 3-button row: [回主页 (quiet)] [复制战报 (slate)] [再来一局 (Vivid Red Hero)]
    const smallW = Math.round((cardW - 30 * scale - rowGap * 2) * 0.27);
    const replayW = cardW - 30 * scale - smallW * 2 - rowGap * 2;
    const x0 = cardX + 15 * scale;
    const x1 = x0 + smallW + rowGap;
    const x2 = x1 + smallW + rowGap;

    this.drawModalButton(
      ctx,
      core,
      'settle_home',
      { x: x0, y: mainBtnY, w: smallW, h: btnH },
      '回主页',
      '#FBF7EE',
      '#5C4328',
      '#C7B498',
      scale,
      () => core.returnToLobby()
    );
    this.drawModalButton(
      ctx,
      core,
      'settle_copy',
      { x: x1, y: mainBtnY, w: smallW, h: btnH },
      '复制战报',
      '#4D82A8',
      '#FFFFFF',
      '#2E5775',
      scale,
      () => core.copyBattleReportCode()
    );
    const heroIsTutorialGrad = Boolean(s.isTutorial && s.victory && s.nextTierChallenge);
    this.drawModalButton(
      ctx,
      core,
      'settle_replay',
      { x: x2, y: mainBtnY, w: replayW, h: btnH },
      heroIsTutorialGrad ? '冲标准档实战' : '再来一局',
      '#E83E4C',
      '#FFFFFF',
      '#9E1F2B',
      scale,
      () => (heroIsTutorialGrad ? core.executeNextTierChallenge() : core.startNewMatch()),
      'replay'
    );
  }

  // =========================================================================
  // QUOTE WALL MODAL: Layered Journal Archive & Index Cards
  // =========================================================================
  private drawQuoteWallModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const { stage, scale } = core.layout;
    // Strict modal isolation: clear underlying Lobby/Settlement hitboxes while Almanac is open
    core.uiButtons = [];
    ctx.fillStyle = 'rgba(20, 14, 8, 0.78)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    const padX = Math.round(14 * scale);
    const modalW = Math.min(stage.w - padX * 2, Math.round(360 * scale));
    const maxModalH = stage.h - Math.round(32 * scale);
    const modalH = Math.min(maxModalH, Math.round(542 * scale));
    const mx = Math.round(stage.x + (stage.w - modalW) * 0.5);
    const my = Math.round(stage.y + (stage.h - modalH) * 0.5);
    const cx = mx + modalW * 0.5;
    const cy = my + modalH * 0.5;
    const rad = Math.round(14 * scale);

    // Click-outside-to-close backdrop strips (leaving modal card untouched)
    this.pushButton(core, 'quote_wall_backdrop_top', { x: stage.x, y: stage.y, w: stage.w, h: Math.max(0, my - stage.y) }, () => core.closeQuoteWall());
    this.pushButton(core, 'quote_wall_backdrop_bot', { x: stage.x, y: my + modalH, w: stage.w, h: Math.max(0, stage.y + stage.h - (my + modalH)) }, () => core.closeQuoteWall());
    this.pushButton(core, 'quote_wall_backdrop_l', { x: stage.x, y: my, w: Math.max(0, mx - stage.x), h: modalH }, () => core.closeQuoteWall());
    this.pushButton(core, 'quote_wall_backdrop_r', { x: mx + modalW, y: my, w: Math.max(0, stage.x + stage.w - (mx + modalW)), h: modalH }, () => core.closeQuoteWall());

    // Dual tilted Manila backing sheets for unified journal stack depth (zero stray top-corner protrusion)
    ctx.save();
    ctx.translate(cx, cy + 5 * scale);
    ctx.rotate(-0.018);
    this.fillRoundRect(ctx, -modalW * 0.5, -modalH * 0.5, modalW, modalH, rad, '#D9BC8C');
    this.strokeRoundRect(ctx, -modalW * 0.5, -modalH * 0.5, modalW, modalH, rad, '#8C6D46', 1.4);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy + 2.5 * scale);
    ctx.rotate(0.012);
    this.fillRoundRect(ctx, -modalW * 0.5, -modalH * 0.5, modalW, modalH, rad, '#EFE1C7');
    this.strokeRoundRect(ctx, -modalW * 0.5, -modalH * 0.5, modalW, modalH, rad, '#A3845B', 1.3);
    ctx.restore();

    // Main archival cream journal sheet
    ctx.save();
    ctx.shadowColor = 'rgba(18, 12, 6, 0.36)';
    ctx.shadowBlur = 18 * scale;
    ctx.shadowOffsetY = 6 * scale;
    this.fillRoundRect(ctx, mx, my, modalW, modalH, rad, '#FCF8EE');
    ctx.restore();

    // Clipped subtle dot-grid + kraft header band inside main modal frame
    const headerH = Math.round(48 * scale);
    ctx.save();
    this.roundRectPath(ctx, mx, my, modalW, modalH, rad);
    ctx.clip();

    const dotStep = Math.round(16 * scale);
    ctx.fillStyle = 'rgba(166, 145, 114, 0.13)';
    for (let gx = mx + dotStep * 0.5; gx < mx + modalW; gx += dotStep) {
      for (let gy = my + headerH + dotStep * 0.5; gy < my + modalH; gy += dotStep) {
        ctx.fillRect(gx, gy, Math.max(1, scale), Math.max(1, scale));
      }
    }
    this.drawKraftGrain(ctx, mx, my, modalW, modalH, 81, scale);

    // Unified Manila kraft header banner
    const hdrGrad = ctx.createLinearGradient(0, my, 0, my + headerH);
    hdrGrad.addColorStop(0, '#EFE0C2');
    hdrGrad.addColorStop(1, '#E0C69A');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(mx, my, modalW, headerH);

    // Top paper highlight & comic bottom divider rule
    ctx.fillStyle = 'rgba(255, 255, 255, 0.40)';
    ctx.fillRect(mx, my, modalW, 2.2);
    ctx.fillStyle = '#4A3520';
    ctx.fillRect(mx, my + headerH - 2, modalW, 2);
    ctx.restore();

    this.strokeRoundRect(ctx, mx, my, modalW, modalH, rad, '#4A3520', 2.2);

    // Header Title Badge + Close X
    const hdrMidY = my + headerH * 0.5;
    const iconBadgeX = mx + 24 * scale;
    ctx.save();
    ctx.fillStyle = '#FFFDF6';
    ctx.strokeStyle = '#8C6D46';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(iconBadgeX, hdrMidY, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.drawVectorIcon(ctx, 'sparkle', iconBadgeX, hdrMidY, 12.5 * scale, '#D97706');

    ctx.font = `900 ${this.fs(16.5, scale, 14.5)}px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillText('职场爆梗手账', mx + 41 * scale, hdrMidY + 1.2 * scale);
    ctx.fillStyle = '#3B2818';
    ctx.fillText('职场爆梗手账', mx + 41 * scale, hdrMidY);

    const bossProg = core.getBossArchiveProgress();
    const hwProg = core.getHotwordCodexProgress();
    const totalCollected = bossProg.unlocked + hwProg.unlocked;
    const totalPossible = bossProg.total + hwProg.total;
    const colPillStr = `收集 ${totalCollected}/${totalPossible}`;
    ctx.font = `800 ${this.fs(10, scale, 9)}px ${MONO_STACK}`;
    const colPillW = Math.round(ctx.measureText(colPillStr).width + 14 * scale);
    const colPillH = Math.round(20 * scale);
    const closeSize = Math.round(28 * scale);
    const closeRect: Rect = { x: mx + modalW - closeSize - 11 * scale, y: Math.round(hdrMidY - closeSize * 0.5), w: closeSize, h: closeSize };
    const colPillX = closeRect.x - colPillW - 8 * scale;
    const colPillY = Math.round(hdrMidY - colPillH * 0.5);
    this.fillRoundRect(ctx, colPillX, colPillY, colPillW, colPillH, colPillH * 0.5, '#FFFDF6');
    this.strokeRoundRect(ctx, colPillX, colPillY, colPillW, colPillH, colPillH * 0.5, '#A58B65', 1.2);
    ctx.fillStyle = '#B45309';
    ctx.textAlign = 'center';
    ctx.fillText(colPillStr, colPillX + colPillW * 0.5, hdrMidY + 0.4);

    this.fillRoundRect(ctx, closeRect.x, closeRect.y + 1.5 * scale, closeRect.w, closeRect.h, 7 * scale, '#BFA682');
    this.fillRoundRect(ctx, closeRect.x, closeRect.y, closeRect.w, closeRect.h, 7 * scale, '#FCF7EB');
    this.strokeRoundRect(ctx, closeRect.x, closeRect.y, closeRect.w, closeRect.h, 7 * scale, '#7C5C38', 1.4);
    this.drawCloseIcon(ctx, closeRect.x + closeRect.w * 0.5, closeRect.y + closeRect.h * 0.5, 12 * scale, '#4A3520');
    this.pushButton(core, 'quote_wall_close_x', closeRect, () => core.closeQuoteWall());

    // 4 Journal Index Tabs: 金句榜 / 老板集 / 热词典 / 同事PK
    const innerPad = Math.round(13 * scale);
    const contentW = modalW - innerPad * 2;
    const tabY = my + headerH + Math.round(10 * scale);
    const tabH = Math.round(30 * scale);
    const tabGap = Math.round(6 * scale);
    const tabW = Math.floor((contentW - tabGap * 3) / 4);
    const tabs: { key: QuoteWallTab; label: string }[] = [
      { key: 'damage', label: '金句榜' },
      { key: 'bosses', label: `老板${bossProg.unlocked}/${bossProg.total}` },
      { key: 'hotwords', label: `热词${hwProg.unlocked}/${hwProg.total}` },
      { key: 'rivals', label: '同事PK' },
    ];
    for (let i = 0; i < tabs.length; i++) {
      const tr: Rect = { x: mx + innerPad + i * (tabW + tabGap), y: tabY, w: tabW, h: tabH };
      const active = core.quoteWallSort === tabs[i].key;
      const tabRad = Math.round(8 * scale);
      if (active) {
        this.fillRoundRect(ctx, tr.x, tr.y + 2 * scale, tr.w, tr.h, tabRad, '#C69D38');
        const tabGrad = ctx.createLinearGradient(0, tr.y, 0, tr.y + tr.h);
        tabGrad.addColorStop(0, '#FFE899');
        tabGrad.addColorStop(1, '#F9D15C');
        this.fillRoundRect(ctx, tr.x, tr.y, tr.w, tr.h, tabRad, tabGrad);
        this.strokeRoundRect(ctx, tr.x, tr.y, tr.w, tr.h, tabRad, '#4A3520', 1.7);
      } else {
        this.fillRoundRect(ctx, tr.x, tr.y + 1.5 * scale, tr.w, tr.h - 1.5 * scale, tabRad, '#F3EADF');
        this.strokeRoundRect(ctx, tr.x, tr.y + 1.5 * scale, tr.w, tr.h - 1.5 * scale, tabRad, '#CCBCA4', 1.2);
      }
      ctx.font = `${active ? '900' : '700'} ${this.fs(10.8, scale, 9.6)}px ${FONT_STACK}`;
      ctx.fillStyle = active ? '#3B2818' : '#6E5840';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tabs[i].label, tr.x + tabW * 0.5, tr.y + (active ? tr.h * 0.5 : tr.h * 0.5 + 1 * scale));
      this.pushButton(core, `qw_tab_${tabs[i].key}`, tr, () => core.setQuoteWallSort(tabs[i].key));
    }

    // Subtle divider below index tabs
    const tabRuleY = tabY + tabH + Math.round(8 * scale);
    ctx.save();
    ctx.strokeStyle = 'rgba(166, 145, 114, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx + innerPad, tabRuleY);
    ctx.lineTo(mx + modalW - innerPad, tabRuleY);
    ctx.stroke();
    ctx.restore();

    let listTopY = tabRuleY + Math.round(9 * scale);
    const footerZoneH = Math.round(52 * scale);
    const listBotY = my + modalH - footerZoneH;

    if (core.quoteWallSort === 'bosses') {
      // Career summary ribbon at top of Boss Archive
      const statH = Math.round(28 * scale);
      const statRect: Rect = { x: mx + innerPad, y: listTopY, w: contentW, h: statH };
      this.fillRoundRect(ctx, statRect.x, statRect.y, statRect.w, statRect.h, 7 * scale, '#F5EBDA');
      this.strokeRoundRect(ctx, statRect.x, statRect.y, statRect.w, statRect.h, 7 * scale, '#D4BE9B', 1.15);
      const favPerk = core.getFavoritePerkTitle();
      const statStr = `累计 ${core.meta.totalMatches ?? 0} 局 · 破盾 ${core.meta.totalShieldsBroken ?? 0} 次${favPerk ? ` · 常用【${favPerk}】` : ''}`;
      ctx.font = `800 ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
      ctx.fillStyle = '#5C4328';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.truncateText(ctx, statStr, statRect.w - 14 * scale), statRect.x + statRect.w * 0.5, statRect.y + statH * 0.5 + 0.4);
      listTopY += statH + Math.round(9 * scale);

      const pageSize = 3;
      const pageItems = BOSS_WAVES.slice(core.quoteWallPage * pageSize, core.quoteWallPage * pageSize + pageSize);
      const cardGap = Math.round(9 * scale);
      const availH = listBotY - listTopY;
      const cardH = Math.min(Math.round(112 * scale), Math.floor((availH - cardGap * 2) / 3));
      const archive = core.meta.bossArchive ?? {};

      for (let i = 0; i < pageItems.length; i++) {
        const w = pageItems[i];
        const entry = archive[w.visualId];
        const unlocked = Boolean(entry && entry.breaks > 0);
        const profile = BOSS_ARCHIVE_PROFILES[w.visualId];
        const cyPos = listTopY + i * (cardH + cardGap);
        const cr: Rect = { x: mx + innerPad, y: cyPos, w: contentW, h: cardH };

        ctx.save();
        ctx.shadowColor = 'rgba(74, 53, 32, 0.09)';
        ctx.shadowBlur = 5 * scale;
        ctx.shadowOffsetY = 2.5 * scale;
        this.fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 10 * scale, unlocked ? '#FFFDF7' : '#F4EEE2');
        ctx.restore();
        this.strokeRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 10 * scale, unlocked ? '#C9B18A' : '#D5C7AE', 1.35);

        // Left Boss Portrait Box (live procedural comic boss or locked silhouette)
        const portSz = Math.min(Math.round(62 * scale), cardH - Math.round(14 * scale));
        const portRect: Rect = {
          x: cr.x + Math.round(9 * scale),
          y: Math.round(cr.y + (cardH - portSz) * 0.5),
          w: portSz,
          h: portSz,
        };
        this.fillRoundRect(ctx, portRect.x, portRect.y, portRect.w, portRect.h, 9 * scale, unlocked ? '#FAF1DF' : '#E7DEC9');
        this.strokeRoundRect(ctx, portRect.x, portRect.y, portRect.w, portRect.h, 9 * scale, unlocked ? profile.accentColor : '#BDB09B', 1.4);

        if (unlocked) {
          ctx.save();
          this.roundRectPath(ctx, portRect.x + 1, portRect.y + 1, portRect.w - 2, portRect.h - 2, 8 * scale);
          ctx.clip();
          const bossDrawRect: Rect = {
            x: portRect.x + 3 * scale,
            y: portRect.y + 5 * scale,
            w: portRect.w - 6 * scale,
            h: portRect.h - 4 * scale,
          };
          this.drawComicBoss(ctx, bossDrawRect, w.visualId, 'shocked', core.totalTime, scale * 0.72);
          ctx.restore();
        } else {
          this.drawVectorIcon(ctx, 'shield', portRect.x + portRect.w * 0.5, portRect.y + portRect.h * 0.44, 22 * scale, '#A8977D');
          ctx.font = `900 ${this.fs(9, scale, 8.2)}px ${FONT_STACK}`;
          ctx.fillStyle = '#8C7B63';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('未破防', portRect.x + portRect.w * 0.5, portRect.y + portRect.h * 0.78);
        }

        // Right detail column
        const infoX = portRect.x + portRect.w + Math.round(10 * scale);
        const infoW = cr.x + cr.w - infoX - Math.round(10 * scale);
        const row1Y = cr.y + Math.round(cardH * 0.23);
        const row2Y = cr.y + Math.round(cardH * 0.54);
        const row3Y = cr.y + Math.round(cardH * 0.82);

        // Status stamp pill top-right
        const stampTxt = unlocked ? `破防 ×${entry!.breaks}` : '待收录';
        ctx.font = `900 ${this.fs(9.6, scale, 8.8)}px ${FONT_STACK}`;
        const stW = Math.round(ctx.measureText(stampTxt).width + 12 * scale);
        const stH = Math.round(18 * scale);
        const stX = cr.x + cr.w - stW - Math.round(9 * scale);
        this.fillRoundRect(ctx, stX, row1Y - stH * 0.5, stW, stH, 5 * scale, unlocked ? '#FEF2F2' : '#ECE5D8');
        this.strokeRoundRect(ctx, stX, row1Y - stH * 0.5, stW, stH, 5 * scale, unlocked ? '#F87171' : '#C9BBA3', 1.1);
        ctx.fillStyle = unlocked ? '#B91C1C' : '#7D6A54';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stampTxt, stX + stW * 0.5, row1Y + 0.3);

        // Boss name + weakness chip
        ctx.font = `900 ${this.fs(13.5, scale, 12)}px ${FONT_STACK}`;
        ctx.fillStyle = unlocked ? '#3B2818' : '#7A6B57';
        ctx.textAlign = 'left';
        const nameTxt = w.bossName;
        ctx.fillText(nameTxt, infoX, row1Y + 0.4);
        const nameW = ctx.measureText(nameTxt).width;

        const weakX = infoX + nameW + 6 * scale;
        const weakTxt = w.weaknessTag;
        ctx.font = `800 ${this.fs(9.2, scale, 8.4)}px ${FONT_STACK}`;
        const weakW = Math.round(ctx.measureText(weakTxt).width + 10 * scale);
        if (weakX + weakW < stX - 4 * scale) {
          this.fillRoundRect(ctx, weakX, row1Y - 8 * scale, weakW, 16 * scale, 4 * scale, unlocked ? '#FFF7ED' : '#ECE5D8');
          this.strokeRoundRect(ctx, weakX, row1Y - 8 * scale, weakW, 16 * scale, 4 * scale, unlocked ? '#FDBA74' : '#D0C2AA', 1);
          ctx.fillStyle = unlocked ? '#C2410C' : '#857560';
          ctx.textAlign = 'center';
          ctx.fillText(weakTxt, weakX + weakW * 0.5, row1Y + 0.3);
        }

        // Middle quote row: personal best quote or defeat flavor
        ctx.textAlign = 'left';
        if (unlocked) {
          const bestLine = entry?.bestQuote
            ? `最强反杀：『${entry.bestQuote}』(${entry.bestDamage ?? 0}伤)`
            : profile.defeatQuote;
          ctx.font = `800 ${this.fs(10.6, scale, 9.5)}px ${FONT_STACK}`;
          ctx.fillStyle = '#B91C1C';
          ctx.fillText(this.truncateText(ctx, bestLine, infoW), infoX, row2Y + 0.3);
        } else {
          ctx.font = `700 ${this.fs(10.4, scale, 9.4)}px ${FONT_STACK}`;
          ctx.fillStyle = '#8C7A62';
          ctx.fillText(this.truncateText(ctx, `头衔：${profile.titleTag} · 击破护盾解锁破防名场面`, infoW), infoX, row2Y + 0.3);
        }

        // Bottom counter tip
        ctx.font = `600 ${this.fs(9.6, scale, 8.8)}px ${FONT_STACK}`;
        ctx.fillStyle = '#6E5840';
        ctx.fillText(this.truncateText(ctx, profile.tip, infoW), infoX, row3Y + 0.3);
      }
    } else if (core.quoteWallSort === 'hotwords') {
      // Progress ribbon for 24 Workplace Compound Hotwords
      const progH = Math.round(28 * scale);
      const progRect: Rect = { x: mx + innerPad, y: listTopY, w: contentW, h: progH };
      this.fillRoundRect(ctx, progRect.x, progRect.y, progRect.w, progRect.h, 7 * scale, '#F5EBDA');
      this.strokeRoundRect(ctx, progRect.x, progRect.y, progRect.w, progRect.h, 7 * scale, '#D4BE9B', 1.15);

      ctx.font = `800 ${this.fs(10.2, scale, 9.2)}px ${FONT_STACK}`;
      ctx.fillStyle = '#5C4328';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`热词点亮 ${hwProg.unlocked}/${hwProg.total}`, progRect.x + 10 * scale, progRect.y + progH * 0.5 + 0.3);

      const barX = progRect.x + Math.round(104 * scale);
      const barW = progRect.x + progRect.w - barX - Math.round(10 * scale);
      const barH = Math.round(10 * scale);
      const barY = Math.round(progRect.y + (progH - barH) * 0.5);
      this.fillRoundRect(ctx, barX, barY, barW, barH, barH * 0.5, '#E4D4B8');
      const frac = hwProg.total > 0 ? hwProg.unlocked / hwProg.total : 0;
      if (frac > 0) {
        this.fillRoundRect(ctx, barX, barY, Math.max(barH, barW * frac), barH, barH * 0.5, '#F59E0B');
      }
      listTopY += progH + Math.round(9 * scale);

      // 2 cols x 4 rows = 8 tactile hotword stamp cards per page (24 total = 3 pages)
      const pageSize = 8;
      const pageItems = HOTWORD_CODEX_SPECS.slice(core.quoteWallPage * pageSize, core.quoteWallPage * pageSize + pageSize);
      const colGap = Math.round(8 * scale);
      const rowGap = Math.round(8 * scale);
      const cardW = Math.floor((contentW - colGap) / 2);
      const availH = listBotY - listTopY;
      const cardH = Math.min(Math.round(80 * scale), Math.floor((availH - rowGap * 3) / 4));
      const codex = core.meta.hotwordCodex ?? {};

      for (let i = 0; i < pageItems.length; i++) {
        const spec = pageItems[i];
        const entry = codex[spec.word];
        const lit = Boolean(entry && entry.count > 0);
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cr: Rect = {
          x: mx + innerPad + col * (cardW + colGap),
          y: listTopY + row * (cardH + rowGap),
          w: cardW,
          h: cardH,
        };

        if (lit) {
          ctx.save();
          ctx.shadowColor = 'rgba(74, 53, 32, 0.09)';
          ctx.shadowBlur = 4 * scale;
          ctx.shadowOffsetY = 2 * scale;
          this.fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 8 * scale, '#FFFDF7');
          ctx.restore();

          // Top category color bar clipped inside card
          ctx.save();
          this.roundRectPath(ctx, cr.x, cr.y, cr.w, cr.h, 8 * scale);
          ctx.clip();
          ctx.fillStyle = spec.accentColor;
          ctx.fillRect(cr.x, cr.y, cr.w, Math.round(3.2 * scale));
          ctx.restore();
          this.strokeRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 8 * scale, '#C9B18A', 1.3);

          // Category tag + count stamp top row
          const topRowY = cr.y + Math.round(14 * scale);
          ctx.font = `800 ${this.fs(8.4, scale, 7.8)}px ${FONT_STACK}`;
          const catW = Math.round(ctx.measureText(spec.category).width + 8 * scale);
          this.fillRoundRect(ctx, cr.x + 7 * scale, topRowY - 6.5 * scale, catW, 13 * scale, 3.5 * scale, spec.accentColor);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spec.category, cr.x + 7 * scale + catW * 0.5, topRowY + 0.2);

          ctx.font = `900 ${this.fs(9.2, scale, 8.4)}px ${MONO_STACK}`;
          ctx.fillStyle = '#B45309';
          ctx.textAlign = 'right';
          ctx.fillText(`×${entry!.count}`, cr.x + cr.w - 7 * scale, topRowY + 0.3);

          // Bold 2-char Hotword Stamp Center
          ctx.font = `900 ${this.fs(17, scale, 14.5)}px ${FONT_STACK}`;
          ctx.fillStyle = '#3B2818';
          ctx.textAlign = 'center';
          ctx.fillText(spec.word, cr.x + cr.w * 0.5, cr.y + cardH * 0.52);

          // Witty workplace flavor line at bottom
          ctx.font = `600 ${this.fs(9, scale, 8.2)}px ${FONT_STACK}`;
          ctx.fillStyle = '#7A6247';
          ctx.fillText(this.truncateText(ctx, spec.flavor, cr.w - 12 * scale), cr.x + cr.w * 0.5, cr.y + cardH - Math.round(11 * scale));
        } else {
          this.fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 8 * scale, '#F3ECE0');
          ctx.save();
          ctx.setLineDash([4 * scale, 3 * scale]);
          this.strokeRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 8 * scale, '#C8B89E', 1.2);
          ctx.restore();

          ctx.font = `800 ${this.fs(8.4, scale, 7.8)}px ${FONT_STACK}`;
          ctx.fillStyle = '#9C8A70';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(spec.category, cr.x + 8 * scale, cr.y + Math.round(13 * scale));

          ctx.font = `900 ${this.fs(15.5, scale, 13.5)}px ${FONT_STACK}`;
          ctx.fillStyle = '#B8A88E';
          ctx.textAlign = 'center';
          ctx.fillText('？ ？', cr.x + cr.w * 0.5, cr.y + cardH * 0.5);

          ctx.font = `600 ${this.fs(8.8, scale, 8)}px ${FONT_STACK}`;
          ctx.fillStyle = '#9E8D74';
          ctx.fillText('局内打出热词解锁', cr.x + cr.w * 0.5, cr.y + cardH - Math.round(11 * scale));
        }
      }
    } else if (core.quoteWallSort === 'rivals') {
      const impH = Math.round(36 * scale);
      const impRect: Rect = { x: mx + innerPad, y: listTopY, w: contentW, h: impH };
      this.drawModalButton(
        ctx,
        core,
        'qw_import_rival',
        impRect,
        '粘贴同事战绩口令比一比',
        '#059669',
        '#FFFFFF',
        '#065F46',
        scale,
        () => core.importRivalBattleCode()
      );
      listTopY += impH + Math.round(10 * scale);

      const rivals = core.meta.rivalReports ?? [];
      if (rivals.length === 0) {
        const emptyY = listTopY + Math.round(2 * scale);
        const emptyH = Math.max(Math.round(180 * scale), listBotY - emptyY - Math.round(8 * scale));
        const emptyX = mx + innerPad;
        const emptyMidY = emptyY + emptyH * 0.5;

        // Warm layered memo card fill + soft drop shadow + dashed kraft outer frame
        ctx.save();
        ctx.shadowColor = 'rgba(74, 53, 32, 0.08)';
        ctx.shadowBlur = 8 * scale;
        ctx.shadowOffsetY = 3 * scale;
        const emptyGrad = ctx.createLinearGradient(0, emptyY, 0, emptyY + emptyH);
        emptyGrad.addColorStop(0, '#FAF4E7');
        emptyGrad.addColorStop(1, '#F4EAD6');
        this.fillRoundRect(ctx, emptyX, emptyY, contentW, emptyH, 11 * scale, emptyGrad);
        ctx.restore();

        // Faint ruled memo lines + inner inset frame clipped inside card
        ctx.save();
        this.roundRectPath(ctx, emptyX, emptyY, contentW, emptyH, 11 * scale);
        ctx.clip();
        ctx.strokeStyle = 'rgba(176, 152, 118, 0.15)';
        ctx.lineWidth = 1;
        const ruleStep = Math.round(24 * scale);
        for (let ry = emptyY + ruleStep; ry < emptyY + emptyH - 8 * scale; ry += ruleStep) {
          ctx.beginPath();
          ctx.moveTo(emptyX + 12 * scale, ry);
          ctx.lineTo(emptyX + contentW - 12 * scale, ry);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.setLineDash([5 * scale, 4 * scale]);
        this.strokeRoundRect(ctx, emptyX, emptyY, contentW, emptyH, 11 * scale, '#B99F78', 1.5);
        ctx.restore();
        this.strokeRoundRect(ctx, emptyX + 4.5 * scale, emptyY + 4.5 * scale, contentW - 9 * scale, emptyH - 9 * scale, 8 * scale, 'rgba(185, 158, 120, 0.24)', 1);

        // Top-center translucent masking tape
        ctx.save();
        ctx.translate(cx, emptyY + 2 * scale);
        ctx.rotate(-0.02);
        ctx.fillStyle = 'rgba(232, 217, 186, 0.90)';
        ctx.fillRect(-24 * scale, -4.5 * scale, 48 * scale, 9 * scale);
        ctx.strokeStyle = 'rgba(155, 130, 94, 0.42)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-24 * scale, -4.5 * scale, 48 * scale, 9 * scale);
        ctx.restore();

        // Subtle emerald guide arrow pointing up toward the import CTA button
        const arrowTipY = emptyY + Math.round(15 * scale);
        ctx.save();
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.65)';
        ctx.lineWidth = Math.max(1.6, 1.8 * scale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 5 * scale, arrowTipY + 5 * scale);
        ctx.lineTo(cx, arrowTipY);
        ctx.lineTo(cx + 5 * scale, arrowTipY + 5 * scale);
        ctx.moveTo(cx, arrowTipY + 1 * scale);
        ctx.lineTo(cx, arrowTipY + 14 * scale);
        ctx.stroke();
        ctx.restore();

        // Subtle bottom-left circular VS rubber stamp watermark
        ctx.save();
        ctx.translate(emptyX + 34 * scale, emptyY + emptyH - 28 * scale);
        ctx.rotate(-0.18);
        ctx.strokeStyle = 'rgba(166, 135, 96, 0.20)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 16 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `900 ${this.fs(10, scale, 9)}px ${MONO_STACK}`;
        ctx.fillStyle = 'rgba(166, 135, 96, 0.24)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('VS', 0, 0.5);
        ctx.restore();

        // Subtle folded paper corner accent at bottom-right
        this.drawOrigamiCorner(ctx, emptyX + contentW - 24 * scale, emptyY + emptyH - 24 * scale, 18 * scale);

        // Dual overlapping mini PK score-card illustration
        const illuY = Math.round(emptyY + emptyH * 0.34);
        const miniW = Math.round(50 * scale);
        const miniH = Math.round(60 * scale);

        // Left card (Self)
        ctx.save();
        ctx.translate(cx - 22 * scale, illuY + 2 * scale);
        ctx.rotate(-0.12);
        this.fillRoundRect(ctx, -miniW * 0.5, -miniH * 0.5, miniW, miniH, 6 * scale, '#FFFDF7');
        this.strokeRoundRect(ctx, -miniW * 0.5, -miniH * 0.5, miniW, miniH, 6 * scale, '#4A3520', 1.6);
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 8 * scale, miniW - 12 * scale, 7 * scale, 3 * scale, '#10B981');
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 21 * scale, miniW - 18 * scale, 4 * scale, 2 * scale, '#D6C6AC');
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 29 * scale, miniW - 24 * scale, 4 * scale, 2 * scale, '#E4D8C4');
        ctx.restore();

        // Right card (Rival)
        ctx.save();
        ctx.translate(cx + 22 * scale, illuY + 2 * scale);
        ctx.rotate(0.12);
        this.fillRoundRect(ctx, -miniW * 0.5, -miniH * 0.5, miniW, miniH, 6 * scale, '#FFFDF7');
        this.strokeRoundRect(ctx, -miniW * 0.5, -miniH * 0.5, miniW, miniH, 6 * scale, '#4A3520', 1.6);
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 8 * scale, miniW - 12 * scale, 7 * scale, 3 * scale, '#E83E4C');
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 21 * scale, miniW - 18 * scale, 4 * scale, 2 * scale, '#D6C6AC');
        this.fillRoundRect(ctx, -miniW * 0.5 + 6 * scale, -miniH * 0.5 + 29 * scale, miniW - 24 * scale, 4 * scale, 2 * scale, '#E4D8C4');
        ctx.restore();

        // Central golden-crimson PK badge
        ctx.save();
        ctx.shadowColor = 'rgba(74, 53, 32, 0.22)';
        ctx.shadowBlur = 6 * scale;
        ctx.shadowOffsetY = 2 * scale;
        ctx.fillStyle = '#FCD34D';
        ctx.strokeStyle = '#4A3520';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, illuY + 4 * scale, 15 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.font = `900 ${this.fs(11.5, scale, 10.5)}px ${MONO_STACK}`;
        ctx.fillStyle = '#991B1B';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PK', cx, illuY + 4.5 * scale);

        // Sticky-note guidance panel with clear title + subtitle hierarchy
        const noteW = contentW - Math.round(32 * scale);
        const noteH = Math.round(66 * scale);
        const noteX = Math.round(cx - noteW * 0.5);
        const noteY = Math.round(Math.max(illuY + 38 * scale, emptyMidY + 12 * scale));

        ctx.save();
        ctx.shadowColor = 'rgba(74, 53, 32, 0.11)';
        ctx.shadowBlur = 7 * scale;
        ctx.shadowOffsetY = 3 * scale;
        this.fillRoundRect(ctx, noteX, noteY, noteW, noteH, 8 * scale, '#FFFDF7');
        ctx.restore();
        this.strokeRoundRect(ctx, noteX, noteY, noteW, noteH, 8 * scale, '#D5C2A3', 1.3);
        this.fillRoundRect(ctx, noteX + 1.5 * scale, noteY + 7 * scale, 3.5 * scale, noteH - 14 * scale, 1.75 * scale, '#059669');

        this.drawStarIcon(ctx, noteX + 18 * scale, noteY + 23 * scale, 5 * scale, '#F59E0B', '#B45309');
        ctx.font = `900 ${this.fs(14, scale, 12.5)}px ${FONT_STACK}`;
        ctx.fillStyle = '#3B2818';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('暂无同事PK记录', cx + 4 * scale, noteY + 23 * scale);

        ctx.font = `700 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
        ctx.fillStyle = '#6E5840';
        ctx.fillText(this.truncateText(ctx, '复制对方战绩口令后点上方按钮！', noteW - 24 * scale), cx, noteY + 46 * scale);
      } else {
        const pageSize = 3;
        const pageItems = rivals.slice(core.quoteWallPage * pageSize, core.quoteWallPage * pageSize + pageSize);
        const cardGap = Math.round(9 * scale);
        const maxCardH = Math.round(94 * scale);
        const availCardH = Math.floor((listBotY - listTopY - (pageSize - 1) * cardGap) / pageSize);
        const cardH = Math.min(maxCardH, availCardH);
        const extraTop = Math.max(0, Math.round((listBotY - listTopY - (cardH * pageItems.length + cardGap * Math.max(0, pageItems.length - 1))) * 0.25));

        for (let i = 0; i < pageItems.length; i++) {
          const rv = pageItems[i];
          const cyPos = listTopY + extraTop + i * (cardH + cardGap);
          const cr: Rect = { x: mx + innerPad, y: cyPos, w: contentW, h: cardH };
          const selfScore = core.getComparableSelfScore(rv);
          const lead = selfScore >= rv.score;

          ctx.save();
          ctx.shadowColor = 'rgba(74, 53, 32, 0.09)';
          ctx.shadowBlur = 5 * scale;
          ctx.shadowOffsetY = 2.5 * scale;
          this.fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 9 * scale, '#FFFDF7');
          ctx.restore();
          this.strokeRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 9 * scale, '#D4C3A8', 1.3);
          this.fillRoundRect(ctx, cr.x + 1.5 * scale, cr.y + 8 * scale, 3.5 * scale, cr.h - 16 * scale, 1.8 * scale, lead ? '#10B981' : '#E83E4C');

          ctx.font = `900 ${this.fs(12.5, scale, 11)}px ${FONT_STACK}`;
          ctx.fillStyle = '#3B2818';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(this.truncateText(ctx, `${rv.topicTitle} (${rv.difficultyLabel}) · ${rv.score}分[${rv.grade}]`, cr.w - 22 * scale), cr.x + 13 * scale, cr.y + Math.round(22 * scale));

          const statusTxt = lead ? `你领先 +${selfScore - rv.score}分` : `还差 ${rv.score - selfScore}分反超`;
          ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
          const stW = Math.round(ctx.measureText(statusTxt).width + 16 * scale);
          const stY = cr.y + cr.h - Math.round(33 * scale);
          this.fillRoundRect(ctx, cr.x + 13 * scale, stY, stW, 22 * scale, 5 * scale, lead ? '#ECFDF5' : '#FEF2F2');
          this.strokeRoundRect(ctx, cr.x + 13 * scale, stY, stW, 22 * scale, 5 * scale, lead ? '#A7F3D0' : '#FECACA', 1);
          ctx.fillStyle = lead ? '#047857' : '#B91C1C';
          ctx.fillText(statusTxt, cr.x + 21 * scale, stY + 11.5 * scale);

          const chalRect: Rect = { x: cr.x + cr.w - 82 * scale, y: stY - 2 * scale, w: 72 * scale, h: 26 * scale };
          this.fillRoundRect(ctx, chalRect.x, chalRect.y + 2 * scale, chalRect.w, chalRect.h, 6.5 * scale, '#9E1F2B');
          this.fillRoundRect(ctx, chalRect.x, chalRect.y, chalRect.w, chalRect.h, 6.5 * scale, '#E83E4C');
          this.strokeRoundRect(ctx, chalRect.x, chalRect.y, chalRect.w, chalRect.h, 6.5 * scale, '#4A3520', 1.4);
          ctx.font = `900 ${this.fs(10.5, scale, 10)}px ${FONT_STACK}`;
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText('迎战同题', chalRect.x + chalRect.w * 0.5, chalRect.y + chalRect.h * 0.5 + 0.5);
          this.pushButton(core, `qw_chal_${i}`, chalRect, () => core.challengeRivalTopic(rv));
        }
      }
    } else {
      const list = core.getSortedQuoteWall();
      const pageSize = 4;
      const startIdx = core.quoteWallPage * pageSize;
      const pageItems = list.slice(startIdx, startIdx + pageSize);
      const itemGap = Math.round(9 * scale);
      const availH = listBotY - listTopY;
      const itemH = Math.min(Math.round(92 * scale), Math.floor((availH - itemGap * (pageSize - 1)) / pageSize));
      const usedBlockH = pageSize * itemH + (pageSize - 1) * itemGap;
      const topOffset = Math.max(0, Math.round((availH - usedBlockH) * 0.4));

      for (let i = 0; i < pageItems.length; i++) {
        const q = pageItems[i];
        const iy = listTopY + topOffset + i * (itemH + itemGap);
        const ir: Rect = { x: mx + innerPad, y: iy, w: contentW, h: itemH };
        const isHighGrade = q.grade === 'SSS' || q.grade === 'S';
        const isBossFamily = q.speakerSide === 'boss';
        const isSelfFamily = q.speakerSide === 'self';
        const stripeCol = q.pinned
          ? '#D97706'
          : isSelfFamily
          ? '#0284C7'
          : isBossFamily || isHighGrade
          ? '#D92D3A'
          : '#BFA885';

        // Index card paper elevation + warm cream fill
        ctx.save();
        ctx.shadowColor = q.pinned ? 'rgba(217, 119, 6, 0.14)' : 'rgba(74, 53, 32, 0.09)';
        ctx.shadowBlur = 5 * scale;
        ctx.shadowOffsetY = 2.5 * scale;
        this.fillRoundRect(ctx, ir.x, ir.y, ir.w, ir.h, 9 * scale, q.pinned ? '#FFFBF0' : '#FFFDF7');
        ctx.restore();
        this.strokeRoundRect(ctx, ir.x, ir.y, ir.w, ir.h, 9 * scale, q.pinned ? '#D99B26' : '#D6C6AC', q.pinned ? 1.7 : 1.25);

        // Left bookmark accent stripe
        this.fillRoundRect(ctx, ir.x + 1.5 * scale, ir.y + 7 * scale, 3.5 * scale, ir.h - 14 * scale, 1.75 * scale, stripeCol);

        // Top-right tactile action buttons: [置顶 / 已置顶] & [生成海报]
        const pinW = Math.round(50 * scale);
        const postW = Math.round(62 * scale);
        const btnGap = Math.round(6 * scale);
        const actH = Math.round(25 * scale);
        const actY = ir.y + Math.round(9 * scale);
        const postRect: Rect = { x: ir.x + ir.w - postW - 9 * scale, y: actY, w: postW, h: actH };
        const pinRect: Rect = { x: postRect.x - pinW - btnGap, y: actY, w: pinW, h: actH };

        // Pin sticker button
        this.fillRoundRect(ctx, pinRect.x, pinRect.y + 1.5 * scale, pinRect.w, pinRect.h, 6 * scale, q.pinned ? '#D99B26' : '#D5C5AA');
        this.fillRoundRect(ctx, pinRect.x, pinRect.y, pinRect.w, pinRect.h, 6 * scale, q.pinned ? '#FEF0B8' : '#FAF3E6');
        this.strokeRoundRect(ctx, pinRect.x, pinRect.y, pinRect.w, pinRect.h, 6 * scale, q.pinned ? '#B45309' : '#BFA885', 1.2);
        ctx.font = `800 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
        ctx.fillStyle = q.pinned ? '#92400E' : '#5C4328';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(q.pinned ? '已置顶' : '置顶', pinRect.x + pinW * 0.5, pinRect.y + actH * 0.5 + 0.5);
        this.pushButton(core, `qw_pin_${i}`, pinRect, () => core.toggleQuotePin(q));

        // Slate-cobalt journal button for 生成海报 (matches 切换练习 & 生成对照图)
        this.fillRoundRect(ctx, postRect.x, postRect.y + 1.5 * scale, postRect.w, postRect.h, 6 * scale, '#2D5270');
        const postGrad = ctx.createLinearGradient(0, postRect.y, 0, postRect.y + actH);
        postGrad.addColorStop(0, '#5A90B8');
        postGrad.addColorStop(1, '#437599');
        this.fillRoundRect(ctx, postRect.x, postRect.y, postRect.w, postRect.h, 6 * scale, postGrad);
        this.strokeRoundRect(ctx, postRect.x, postRect.y, postRect.w, postRect.h, 6 * scale, '#4A3520', 1.3);
        ctx.font = `800 ${this.fs(10, scale, 9.5)}px ${FONT_STACK}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('生成海报', postRect.x + postW * 0.5, postRect.y + actH * 0.5 + 0.5);
        this.pushButton(core, `qw_post_${i}`, postRect, () => core.openQuotePoster(q));

        // Hero Counter-Quote『...』with family ink highlight swipe
        const quoteAvailW = pinRect.x - (ir.x + 14 * scale) - 8 * scale;
        ctx.font = `900 ${this.fs(15.5, scale, 13)}px ${FONT_STACK}`;
        const quoteStr = `『${this.truncateText(ctx, q.text, quoteAvailW)}』`;
        const qW = Math.min(quoteAvailW, ctx.measureText(quoteStr).width);
        const quoteY = ir.y + Math.round(21 * scale);
        this.fillRoundRect(
          ctx,
          ir.x + 12 * scale,
          quoteY - 5 * scale,
          qW + 4 * scale,
          11 * scale,
          3.5 * scale,
          isSelfFamily ? 'rgba(2, 132, 199, 0.11)' : 'rgba(232, 62, 76, 0.10)'
        );
        ctx.fillStyle = isSelfFamily ? '#0369A1' : '#B91C1C';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(quoteStr, ir.x + 12 * scale, quoteY);

        // Middle metadata chips: [151伤 [SSS]] + [反杀系 / 认命系] + [画饼总监]
        const metaY = ir.y + Math.round(45 * scale);
        const dmgTxt = `${q.damage}伤 [${q.grade}]`;
        ctx.font = `900 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
        const dmgChipW = Math.round(ctx.measureText(dmgTxt).width + 12 * scale);
        const chipH = Math.round(18 * scale);
        const chipTop = Math.round(metaY - chipH * 0.5);

        this.fillRoundRect(ctx, ir.x + 13 * scale, chipTop, dmgChipW, chipH, 4.5 * scale, isHighGrade ? '#FEF2F2' : '#FBF3E4');
        this.strokeRoundRect(ctx, ir.x + 13 * scale, chipTop, dmgChipW, chipH, 4.5 * scale, isHighGrade ? '#FECACA' : '#DFCFAF', 1);
        ctx.fillStyle = isHighGrade ? '#B91C1C' : '#92400E';
        ctx.textAlign = 'left';
        ctx.fillText(dmgTxt, ir.x + 19 * scale, metaY + 0.5);

        let nextChipX = ir.x + 13 * scale + dmgChipW + 6 * scale;
        if (isBossFamily || isSelfFamily) {
          const famTxt = isBossFamily ? '反杀系' : '太极系';
          ctx.font = `900 ${this.fs(10, scale, 9)}px ${FONT_STACK}`;
          const famW = Math.round(ctx.measureText(famTxt).width + 11 * scale);
          if (nextChipX + famW <= ir.x + ir.w - 12 * scale) {
            this.fillRoundRect(ctx, nextChipX, chipTop, famW, chipH, 4.5 * scale, isBossFamily ? '#FEF2F2' : '#F0F9FF');
            this.strokeRoundRect(ctx, nextChipX, chipTop, famW, chipH, 4.5 * scale, isBossFamily ? '#FCA5A5' : '#7DD3FC', 1);
            ctx.fillStyle = isBossFamily ? '#B91C1C' : '#0369A1';
            ctx.textAlign = 'left';
            ctx.fillText(famTxt, nextChipX + 5.5 * scale, metaY + 0.5);
            nextChipX += famW + 6 * scale;
          }
        }

        const bossTxt = q.bossName ?? '老板';
        ctx.font = `700 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
        const bossChipX = nextChipX;
        const bossChipW = Math.min(ir.x + ir.w - 12 * scale - bossChipX, Math.round(ctx.measureText(bossTxt).width + 12 * scale));
        if (bossChipW > 28 * scale) {
          this.fillRoundRect(ctx, bossChipX, chipTop, bossChipW, chipH, 4.5 * scale, '#F4ECE0');
          this.strokeRoundRect(ctx, bossChipX, chipTop, bossChipW, chipH, 4.5 * scale, '#DDD0BA', 1);
          ctx.fillStyle = '#6B543D';
          ctx.fillText(this.truncateText(ctx, bossTxt, bossChipW - 10 * scale), bossChipX + 6 * scale, metaY + 0.5);
        }

        // Bottom row: subtle dashed divider + full-width subdued Boss original quote
        const ruleY = ir.y + ir.h - Math.round(25 * scale);
        ctx.save();
        ctx.setLineDash([3 * scale, 2.5 * scale]);
        ctx.strokeStyle = 'rgba(166, 145, 114, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ir.x + 13 * scale, ruleY);
        ctx.lineTo(ir.x + ir.w - 11 * scale, ruleY);
        ctx.stroke();
        ctx.restore();

        ctx.font = `600 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
        ctx.fillStyle = '#7D6A54';
        ctx.textAlign = 'left';
        ctx.fillText(this.truncateText(ctx, `原话: ${q.sourceSentence}`, ir.w - 25 * scale), ir.x + 13 * scale, ir.y + ir.h - Math.round(12.5 * scale));
      }
    }

    // Footer Pagination Bar with dashed divider & parchment page badge
    const footDivY = listBotY + Math.round(4 * scale);
    ctx.save();
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.strokeStyle = 'rgba(140, 109, 70, 0.26)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(mx + innerPad, footDivY);
    ctx.lineTo(mx + modalW - innerPad, footDivY);
    ctx.stroke();
    ctx.restore();

    const btnH = Math.round(32 * scale);
    const footY = Math.round(footDivY + (my + modalH - footDivY - btnH) * 0.5);
    const prevW = Math.round(84 * scale);
    this.drawModalButton(ctx, core, 'qw_prev', { x: mx + innerPad, y: footY, w: prevW, h: btnH }, '上一页', '#FBF7EE', COLORS.inkDark, '#BFA885', scale, () => core.setQuoteWallPage(-1, core.quoteWallSort === 'rivals' ? 3 : 4));
    this.drawModalButton(ctx, core, 'qw_next', { x: mx + modalW - prevW - innerPad, y: footY, w: prevW, h: btnH }, '下一页', '#FBF7EE', COLORS.inkDark, '#BFA885', scale, () => core.setQuoteWallPage(1, core.quoteWallSort === 'rivals' ? 3 : 4));

    const totalPages = core.getQuoteWallTotalPages();
    const pageStr = `第 ${core.quoteWallPage + 1}/${totalPages} 页`;
    ctx.font = `800 ${this.fs(11.5, scale, 10.5)}px ${MONO_STACK}`;
    const pagePillW = Math.round(ctx.measureText(pageStr).width + 24 * scale);
    const pagePillH = Math.round(24 * scale);
    const pagePillX = Math.round(cx - pagePillW * 0.5);
    const pagePillY = Math.round(footY + (btnH - pagePillH) * 0.5);
    this.fillRoundRect(ctx, pagePillX, pagePillY, pagePillW, pagePillH, pagePillH * 0.5, '#F3E8D2');
    this.strokeRoundRect(ctx, pagePillX, pagePillY, pagePillW, pagePillH, pagePillH * 0.5, '#CBB692', 1.2);
    ctx.fillStyle = '#4A3520';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pageStr, cx, footY + btnH * 0.5 + 0.5);
  }

  // =========================================================================
  // SHARE POSTERS (Clean Archival Evidence Sheet — Zero Buttons Inside Export Crop!)
  // =========================================================================
  private layoutPosterRuns(
    ctx: CanvasRenderingContext2D,
    q: FiredQuoteRecord,
    textMaxW: number,
    scale: number
  ): {
    lines: Array<Array<{ ch: string; kept: boolean; w: number; x: number }>>;
    fontPx: number;
    origBoxH: number;
    cntBoxH: number;
    posterH: number;
  } {
    const runs = computeQuoteCutRuns(q.sourceSentence, q.text);
    const fontPx = this.fs(15, scale, 13);
    ctx.font = `800 ${fontPx}px ${FONT_STACK}`;

    const lines: Array<Array<{ ch: string; kept: boolean; w: number; x: number }>> = [];
    let currentLine: Array<{ ch: string; kept: boolean; w: number; x: number }> = [];
    let curX = 0;
    let prevKept: boolean | null = null;
    const transitionGap = Math.round(2.5 * scale);

    for (const run of runs) {
      for (const ch of Array.from(run.text)) {
        const cw = ctx.measureText(ch).width;
        const gap = prevKept !== null && prevKept !== run.kept && currentLine.length > 0 ? transitionGap : 0;
        if (curX + gap + cw > textMaxW && currentLine.length > 0) {
          lines.push(currentLine);
          currentLine = [];
          curX = 0;
          prevKept = null;
        }
        const appliedGap = prevKept !== null && prevKept !== run.kept && currentLine.length > 0 ? transitionGap : 0;
        curX += appliedGap;
        currentLine.push({ ch, kept: run.kept, w: cw, x: curX });
        curX += cw;
        prevKept = run.kept;
        if (lines.length >= 4) break;
      }
      if (lines.length >= 4) break;
    }
    if (currentLine.length > 0 && lines.length < 4) {
      lines.push(currentLine);
    }
    if (lines.length === 0) {
      lines.push([]);
    }

    const lineCount = lines.length;
    const origHeaderH = Math.round(31 * scale);
    const lineH = Math.round(24 * scale);
    const origBoxH = origHeaderH + lineCount * lineH + Math.round(14 * scale);
    const cntBoxH = Math.round(112 * scale);

    // topPad(14) + header(40) + gap(12) + origBoxH + bridgeGap(22) + cntBoxH + gap(11) + footerBand(42)
    const posterH = Math.round(14 * scale) + Math.round(40 * scale) + Math.round(12 * scale) + origBoxH + Math.round(22 * scale) + cntBoxH + Math.round(11 * scale) + Math.round(42 * scale);

    return { lines, fontPx, origBoxH, cntBoxH, posterH };
  }

  private drawSingleQuotePosterModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const q = core.selectedPosterQuote;
    if (!q) return;
    const { stage, scale } = core.layout;
    ctx.fillStyle = 'rgba(16, 11, 6, 0.88)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    this.pushButton(core, 'poster_backdrop', stage, () => core.closeQuotePoster());

    const posterW = Math.min(stage.w - Math.round(34 * scale), Math.round(332 * scale));
    const innerTextMaxW = posterW - Math.round(54 * scale);
    const metrics = this.layoutPosterRuns(ctx, q, innerTextMaxW, scale);
    const btnGap = Math.round(14 * scale);
    const btnH = Math.round(44 * scale);
    const posterH = Math.min(metrics.posterH, stage.h - btnH - btnGap - Math.round(40 * scale));
    const px = Math.round(stage.x + (stage.w - posterW) * 0.5);
    const py = Math.round(stage.y + Math.max(20 * scale, (stage.h - (posterH + btnGap + btnH)) * 0.5));
    const posterRect: Rect = { x: px, y: py, w: posterW, h: posterH };

    this.drawPosterBackdropLayers(ctx, posterRect, scale);
    this.drawPosterClippingSurface(ctx, posterRect, q, scale, undefined, metrics);

    // Action buttons strictly OUTSIDE posterRect!
    const btnY = py + posterH + btnGap;
    const gap = Math.round(10 * scale);
    const closeW = Math.round(92 * scale);
    const saveW = posterW - closeW - gap;

    this.drawModalButton(ctx, core, 'poster_close', { x: px, y: btnY, w: closeW, h: btnH }, '关闭', '#FBF7EE', COLORS.inkDark, '#BFA885', scale, () => core.closeQuotePoster());
    this.drawModalButton(ctx, core, 'poster_save', { x: px + closeW + gap, y: btnY, w: saveW, h: btnH }, '保存语录海报', '#E83E4C', '#FFFFFF', '#9E1F2B', scale, () => core.exportSnapshotCard(posterRect, '字面意思_工位金句.png'));
  }

  private drawComparisonShareModal(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const s = core.settlement;
    if (!s || !s.bestQuote) return;
    const { stage, scale } = core.layout;
    ctx.fillStyle = 'rgba(16, 11, 6, 0.88)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);

    this.pushButton(core, 'comp_backdrop', stage, () => core.closeComparisonShare());

    const posterW = Math.min(stage.w - Math.round(34 * scale), Math.round(332 * scale));
    const innerTextMaxW = posterW - Math.round(54 * scale);
    const metrics = this.layoutPosterRuns(ctx, s.bestQuote, innerTextMaxW, scale);
    const btnGap = Math.round(14 * scale);
    const btnH = Math.round(44 * scale);
    const posterH = Math.min(metrics.posterH, stage.h - btnH - btnGap - Math.round(40 * scale));
    const px = Math.round(stage.x + (stage.w - posterW) * 0.5);
    const py = Math.round(stage.y + Math.max(20 * scale, (stage.h - (posterH + btnGap + btnH)) * 0.5));
    const posterRect: Rect = { x: px, y: py, w: posterW, h: posterH };

    this.drawPosterBackdropLayers(ctx, posterRect, scale);
    this.drawPosterClippingSurface(ctx, posterRect, s.bestQuote, scale, `${s.topicTitle} · ${s.score}分 [${s.damageGrade}]`, metrics);

    const btnY = py + posterH + btnGap;
    const gap = Math.round(10 * scale);
    const closeW = Math.round(92 * scale);
    const saveW = posterW - closeW - gap;

    this.drawModalButton(ctx, core, 'comp_close', { x: px, y: btnY, w: closeW, h: btnH }, '关闭', '#FBF7EE', COLORS.inkDark, '#BFA885', scale, () => core.closeComparisonShare());
    this.drawModalButton(ctx, core, 'comp_save', { x: px + closeW + gap, y: btnY, w: saveW, h: btnH }, '保存原话对照海报', '#E83E4C', '#FFFFFF', '#9E1F2B', scale, () => core.exportSnapshotCard(posterRect, '字面意思_原话对照.png'));
  }

  private drawPosterBackdropLayers(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    scale: number
  ): void {
    const rad = Math.round(12 * scale);
    // Soft ambient shadow directly behind poster card (kept tight so PNG corner crop stays crisp)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 20 * scale;
    ctx.shadowOffsetY = 7 * scale;
    this.fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, rad, '#2A1E12');
    ctx.restore();
  }

  private drawPosterClippingSurface(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    q: FiredQuoteRecord,
    scale: number,
    subtitleExtra?: string,
    precomputed?: ReturnType<CanvasRenderer['layoutPosterRuns']>
  ): void {
    const metrics = precomputed ?? this.layoutPosterRuns(ctx, q, rect.w - Math.round(54 * scale), scale);
    const rad = Math.round(12 * scale);

    // Base warm archival cream paper sheet
    this.fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, rad, '#FCF7EC');

    // Subtle clipped micro dot-grid & kraft paper texture inside poster
    ctx.save();
    this.roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rad);
    ctx.clip();
    const dotStep = Math.round(14 * scale);
    ctx.fillStyle = 'rgba(166, 145, 114, 0.16)';
    for (let gx = rect.x + dotStep * 0.5; gx < rect.x + rect.w; gx += dotStep) {
      for (let gy = rect.y + dotStep * 0.5; gy < rect.y + rect.h; gy += dotStep) {
        ctx.fillRect(gx, gy, Math.max(1, scale), Math.max(1, scale));
      }
    }
    this.drawKraftGrain(ctx, rect.x, rect.y, rect.w, rect.h, 108, scale);
    ctx.restore();

    // Inner archival framing line + crisp outer comic ink outline
    this.strokeRoundRect(ctx, rect.x + 4 * scale, rect.y + 4 * scale, rect.w - 8 * scale, rect.h - 8 * scale, rad - 3 * scale, 'rgba(185, 158, 120, 0.36)', 1);
    this.strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, rad, COLORS.inkDark, 2.4);

    // Archival Evidence Masthead Bar
    const padX = Math.round(14 * scale);
    const innerW = rect.w - padX * 2;
    const headerY = rect.y + Math.round(14 * scale);
    const headerH = Math.round(40 * scale);
    const headerX = rect.x + padX;

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.14)';
    ctx.shadowBlur = 4 * scale;
    ctx.shadowOffsetY = 2 * scale;
    const hdrGrad = ctx.createLinearGradient(0, headerY, 0, headerY + headerH);
    hdrGrad.addColorStop(0, '#F1E3C6');
    hdrGrad.addColorStop(1, '#E2C99E');
    this.fillRoundRect(ctx, headerX, headerY, innerW, headerH, 8 * scale, hdrGrad);
    ctx.restore();
    this.strokeRoundRect(ctx, headerX, headerY, innerW, headerH, 8 * scale, '#8C6D46', 1.4);

    // Inner top sheen on masthead
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(headerX + 8 * scale, headerY + 2 * scale);
    ctx.lineTo(headerX + innerW - 8 * scale, headerY + 2 * scale);
    ctx.stroke();
    ctx.restore();

    // Top-center translucent masking tape overlapping top border of masthead
    ctx.save();
    ctx.translate(rect.x + rect.w * 0.5, rect.y + 8 * scale);
    ctx.rotate(-0.025);
    ctx.fillStyle = 'rgba(232, 217, 186, 0.90)';
    ctx.fillRect(-26 * scale, -5 * scale, 52 * scale, 10 * scale);
    ctx.strokeStyle = 'rgba(155, 130, 94, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-26 * scale, -5 * scale, 52 * scale, 10 * scale);
    ctx.restore();

    // Left scissors badge & right archival seal dot flanking masthead title
    const leftBadgeX = headerX + 19 * scale;
    const hdrMidY = headerY + headerH * 0.5;
    ctx.save();
    ctx.fillStyle = '#FAF4E6';
    ctx.strokeStyle = '#8C6D46';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(leftBadgeX, hdrMidY, 10.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.drawCraftScissorsIcon(ctx, leftBadgeX, hdrMidY, 12.5 * scale);

    ctx.save();
    ctx.translate(headerX + innerW - 18 * scale, hdrMidY);
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = 1.2;
    const dSz = 8 * scale;
    ctx.fillRect(-dSz * 0.5, -dSz * 0.5, dSz, dSz);
    ctx.strokeRect(-dSz * 0.5, -dSz * 0.5, dSz, dSz);
    ctx.restore();

    ctx.font = `900 ${this.fs(14.5, scale, 13)}px ${FONT_STACK}`;
    ctx.fillStyle = '#3B2818';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('《字面意思》· 工位反杀实录', rect.x + rect.w * 0.5, hdrMidY + 0.5);

    // 1. Boss Original Quote Card (Ruled Evidence Memo with Highlighter Kept Words)
    const origBoxY = headerY + headerH + Math.round(12 * scale);
    const origBoxH = metrics.origBoxH;
    const origBoxX = headerX;

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.10)';
    ctx.shadowBlur = 6 * scale;
    ctx.shadowOffsetY = 2.5 * scale;
    this.fillRoundRect(ctx, origBoxX, origBoxY, innerW, origBoxH, 9 * scale, '#FAF3E4');
    ctx.restore();
    this.strokeRoundRect(ctx, origBoxX, origBoxY, innerW, origBoxH, 9 * scale, '#CFBFA4', 1.4);

    // Faint notebook ruled lines + vertical margin stripe inside original quote box
    ctx.save();
    this.roundRectPath(ctx, origBoxX, origBoxY, innerW, origBoxH, 9 * scale);
    ctx.clip();
    ctx.strokeStyle = 'rgba(210, 120, 120, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(origBoxX + 10 * scale, origBoxY);
    ctx.lineTo(origBoxX + 10 * scale, origBoxY + origBoxH);
    ctx.stroke();

    const firstRuleY = origBoxY + 34 * scale;
    const lineH = Math.round(24 * scale);
    ctx.strokeStyle = 'rgba(176, 152, 118, 0.22)';
    for (let rY = firstRuleY; rY < origBoxY + origBoxH - 6 * scale; rY += lineH) {
      ctx.beginPath();
      ctx.moveTo(origBoxX + 12 * scale, rY);
      ctx.lineTo(origBoxX + innerW - 10 * scale, rY);
      ctx.stroke();
    }
    ctx.restore();

    // Boss original header pill inside origBox
    const bossTagLabel = `${q.bossName ?? '老板'} 原话:`;
    ctx.font = `800 ${this.fs(11, scale, 10)}px ${FONT_STACK}`;
    const bossTagW = Math.min(innerW - 28 * scale, ctx.measureText(bossTagLabel).width + 18 * scale);
    this.fillRoundRect(ctx, origBoxX + 13 * scale, origBoxY + 8 * scale, bossTagW, 19 * scale, 5 * scale, '#EFE1C6');
    this.strokeRoundRect(ctx, origBoxX + 13 * scale, origBoxY + 8 * scale, bossTagW, 19 * scale, 5 * scale, '#CCB690', 1);
    ctx.fillStyle = '#5C4328';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(bossTagLabel, origBoxX + 22 * scale, origBoxY + 18 * scale);

    // Render wrapped cut/kept runs with golden highlighter on kept words and crisp crimson slash on cut words
    const textStartX = origBoxX + 16 * scale;
    const textStartY = origBoxY + Math.round(43 * scale);
    const hlHeight = Math.round(19 * scale);

    for (let li = 0; li < metrics.lines.length; li++) {
      const lineChars = metrics.lines[li];
      const ly = textStartY + li * lineH;

      // Group contiguous runs on this line for unified highlight pills & continuous strike lines
      let idx = 0;
      while (idx < lineChars.length) {
        const isKept = lineChars[idx].kept;
        const segStart = idx;
        while (idx < lineChars.length && lineChars[idx].kept === isKept) {
          idx++;
        }
        const firstCh = lineChars[segStart];
        const lastCh = lineChars[idx - 1];
        const segX = textStartX + firstCh.x;
        const segW = lastCh.x + lastCh.w - firstCh.x;

        if (isKept) {
          // Warm yellow highlighter wash + subtle amber underline
          this.fillRoundRect(ctx, segX - 2 * scale, ly - hlHeight * 0.5 + 1 * scale, segW + 4 * scale, hlHeight, 4 * scale, 'rgba(253, 224, 71, 0.80)');
          ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
          ctx.fillRect(segX - 1 * scale, ly + hlHeight * 0.5 - 1 * scale, segW + 2 * scale, 2 * scale);
        }
      }

      // Draw glyph characters on top of highlights
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const item of lineChars) {
        ctx.font = `${item.kept ? '900' : '600'} ${metrics.fontPx}px ${FONT_STACK}`;
        ctx.fillStyle = item.kept ? '#3B2818' : 'rgba(142, 127, 108, 0.72)';
        ctx.fillText(item.ch, textStartX + item.x, ly);
      }

      // Draw crisp red strikethrough across cut segments after glyph pass
      idx = 0;
      while (idx < lineChars.length) {
        const isKept = lineChars[idx].kept;
        const segStart = idx;
        while (idx < lineChars.length && lineChars[idx].kept === isKept) {
          idx++;
        }
        if (!isKept) {
          const firstCh = lineChars[segStart];
          const lastCh = lineChars[idx - 1];
          const sx0 = textStartX + firstCh.x - 1 * scale;
          const sx1 = textStartX + lastCh.x + lastCh.w + 1 * scale;
          ctx.save();
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = Math.max(1.8, 2.0 * scale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx0, ly + 0.5 * scale);
          ctx.lineTo(sx1, ly - 0.5 * scale);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Bridge Cut Connector between Original Quote and Counter Card
    const bridgeGap = Math.round(22 * scale);
    const cntBoxY = origBoxY + origBoxH + bridgeGap;
    const bridgeMidX = rect.x + rect.w * 0.5;
    const bridgeMidY = origBoxY + origBoxH + bridgeGap * 0.5;

    ctx.save();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2.5 * scale, 2.5 * scale]);
    ctx.beginPath();
    ctx.moveTo(bridgeMidX, origBoxY + origBoxH + 1 * scale);
    ctx.lineTo(bridgeMidX, cntBoxY - 1 * scale);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#FFF9EB';
    ctx.strokeStyle = '#4A3520';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bridgeMidX, bridgeMidY, 10.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.drawCraftScissorsIcon(ctx, bridgeMidX, bridgeMidY, 12.5 * scale);

    // 2. Counter-Attack Stamp Card ("我甩回去")
    const cntBoxH = metrics.cntBoxH;
    ctx.save();
    ctx.shadowColor = 'rgba(185, 28, 28, 0.14)';
    ctx.shadowBlur = 8 * scale;
    ctx.shadowOffsetY = 3 * scale;
    const cntGrad = ctx.createLinearGradient(0, cntBoxY, 0, cntBoxY + cntBoxH);
    cntGrad.addColorStop(0, '#FFF8F7');
    cntGrad.addColorStop(1, '#FDEBEB');
    this.fillRoundRect(ctx, origBoxX, cntBoxY, innerW, cntBoxH, 10 * scale, cntGrad);
    ctx.restore();
    this.strokeRoundRect(ctx, origBoxX, cntBoxY, innerW, cntBoxH, 10 * scale, '#D92D3A', 2.2);

    // Inner dashed crimson evidence card frame
    ctx.save();
    ctx.setLineDash([4 * scale, 3 * scale]);
    this.strokeRoundRect(ctx, origBoxX + 4.5 * scale, cntBoxY + 4.5 * scale, innerW - 9 * scale, cntBoxH - 9 * scale, 7 * scale, 'rgba(217, 45, 58, 0.28)', 1.1);
    ctx.restore();

    // Subtle rotated grade seal watermark in bottom-right of counter card
    ctx.save();
    ctx.translate(origBoxX + innerW - 30 * scale, cntBoxY + cntBoxH - 25 * scale);
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.18)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 13.5 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `900 ${this.fs(10.5, scale, 9.5)}px ${MONO_STACK}`;
    ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(q.grade, 0, 0.5);
    ctx.restore();

    // Top row of counter card: [矛头反杀 / 以退为进 / 我甩回去 pill] + comboTitle on left, tilted combat stamp on right
    const isPosterBoss = q.speakerSide === 'boss';
    const isPosterSelf = q.speakerSide === 'self';
    const posterPillText = isPosterBoss ? '矛头反杀' : isPosterSelf ? '以退为进' : '我甩回去';
    const posterPrimary = isPosterSelf ? '#0284C7' : '#DC2626';
    const posterInk = isPosterSelf ? '#0369A1' : '#B91C1C';
    const posterSubInk = isPosterSelf ? '#075985' : '#991B1B';

    const badgeY = cntBoxY + 11 * scale;
    const pillW = Math.round(58 * scale);
    const pillH = Math.round(20 * scale);
    this.fillRoundRect(ctx, origBoxX + 12 * scale, badgeY, pillW, pillH, 5 * scale, posterPrimary);
    ctx.font = `900 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(posterPillText, origBoxX + 12 * scale + pillW * 0.5, badgeY + pillH * 0.5 + 0.5);

    // Right tilted combat damage/grade stamp badge
    const stampTxt = `${q.damage}伤 · [${q.grade}]`;
    ctx.font = `900 ${this.fs(10.5, scale, 9.5)}px ${FONT_STACK}`;
    const stampW = Math.round(ctx.measureText(stampTxt).width + 14 * scale);
    const stampH = Math.round(20 * scale);
    const stampCx = origBoxX + innerW - 12 * scale - stampW * 0.5;
    const stampCy = badgeY + stampH * 0.5;
    ctx.save();
    ctx.translate(stampCx, stampCy);
    ctx.rotate(-0.035);
    this.fillRoundRect(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 4.5 * scale, '#FFFDF5');
    this.strokeRoundRect(ctx, -stampW * 0.5, -stampH * 0.5, stampW, stampH, 4.5 * scale, posterPrimary, 1.3);
    ctx.fillStyle = posterInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stampTxt, 0, 0.5);
    ctx.restore();

    // Combo title between left pill & right stamp
    const comboX = origBoxX + 12 * scale + pillW + 8 * scale;
    const comboMaxW = stampCx - stampW * 0.5 - comboX - 8 * scale;
    ctx.font = `800 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
    ctx.fillStyle = posterSubInk;
    ctx.textAlign = 'left';
    ctx.fillText(this.truncateText(ctx, q.comboTitle, Math.max(30, comboMaxW)), comboX, badgeY + pillH * 0.5 + 0.5);

    // Focal Counter-Quote『...』with comic ink wash & flanking accents
    const quoteDisplay = `『${q.text}』`;
    const charLen = Array.from(q.text).length;
    const baseQuoteSize = charLen <= 6 ? 27 : charLen <= 9 ? 23 : 20;
    const quoteFontPx = this.fs(baseQuoteSize, scale, 17);
    ctx.font = `900 ${quoteFontPx}px ${FONT_STACK}`;
    const fittedQuote = this.truncateText(ctx, quoteDisplay, innerW - 36 * scale);
    const quoteW = ctx.measureText(fittedQuote).width;
    const quoteCenterX = rect.x + rect.w * 0.5;
    const quoteCenterY = cntBoxY + Math.round(69 * scale);

    // Bold family marker swipe behind the punchline
    ctx.save();
    ctx.translate(quoteCenterX, quoteCenterY + 5 * scale);
    ctx.rotate(-0.014);
    this.fillRoundRect(
      ctx,
      -Math.min(innerW - 36 * scale, quoteW + 18 * scale) * 0.5,
      -8 * scale,
      Math.min(innerW - 36 * scale, quoteW + 18 * scale),
      15 * scale,
      6 * scale,
      isPosterSelf ? 'rgba(2, 132, 199, 0.12)' : 'rgba(232, 62, 76, 0.12)'
    );
    ctx.restore();

    // Small comic star accents flanking short quotes when there is ample space
    if (quoteW + 46 * scale < innerW - 24 * scale) {
      this.drawStarIcon(ctx, quoteCenterX - quoteW * 0.5 - 12 * scale, quoteCenterY - 8 * scale, 5.5 * scale, '#F59E0B', '#B45309');
      this.drawStarIcon(
        ctx,
        quoteCenterX + quoteW * 0.5 + 12 * scale,
        quoteCenterY + 6 * scale,
        4.5 * scale,
        isPosterSelf ? '#0284C7' : '#E83E4C',
        isPosterSelf ? '#0369A1' : '#9E1F2B'
      );
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isPosterSelf ? 'rgba(3, 105, 161, 0.16)' : 'rgba(185, 28, 28, 0.16)';
    ctx.fillText(fittedQuote, quoteCenterX + 1 * scale, quoteCenterY + 2 * scale);
    ctx.fillStyle = '#3B2818';
    ctx.fillText(fittedQuote, quoteCenterX, quoteCenterY);

    // 3. Perforated Ticket-Stub Footer Strip
    const footerTopY = cntBoxY + cntBoxH + Math.round(11 * scale);
    const notchR = Math.round(5.5 * scale);

    ctx.save();
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.strokeStyle = 'rgba(124, 92, 56, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rect.x + notchR + 4 * scale, footerTopY);
    ctx.lineTo(rect.x + rect.w - notchR - 4 * scale, footerTopY);
    ctx.stroke();
    ctx.restore();

    // Recessed ticket stub notches along left & right borders
    for (const side of [-1, 1] as const) {
      const nx = side < 0 ? rect.x : rect.x + rect.w;
      ctx.save();
      ctx.fillStyle = '#E5D8BF';
      ctx.strokeStyle = COLORS.inkDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(nx, footerTopY, notchR, side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, false);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Footer archival record tag pill centered cleanly in the bottom band
    const footerCenterY = Math.round((footerTopY + (rect.y + rect.h)) * 0.5);
    const metaText = subtitleExtra ?? `${q.topicTitle ?? '工位反杀'} · ${q.difficultyLabel ?? '标准'}档`;
    ctx.font = `800 ${this.fs(11.5, scale, 10.5)}px ${FONT_STACK}`;
    const fittedMeta = this.truncateText(ctx, metaText, innerW - 44 * scale);
    const metaW = Math.round(ctx.measureText(fittedMeta).width + 32 * scale);
    const metaPillH = Math.round(24 * scale);
    const metaPillX = Math.round(rect.x + (rect.w - metaW) * 0.5);
    const metaPillY = Math.round(footerCenterY - metaPillH * 0.5);

    this.fillRoundRect(ctx, metaPillX, metaPillY, metaW, metaPillH, metaPillH * 0.5, '#F3E8D0');
    this.strokeRoundRect(ctx, metaPillX, metaPillY, metaW, metaPillH, metaPillH * 0.5, '#C8B088', 1.2);
    this.drawVectorIcon(ctx, 'sparkle', metaPillX + 12 * scale, footerCenterY, 9.5 * scale, '#B45309');

    ctx.fillStyle = '#4A3520';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fittedMeta, metaPillX + 20 * scale, footerCenterY + 0.5);
  }


  // =========================================================================
  // REWARDED AD OVERLAY, BUTTON RIPPLE & TOAST
  // =========================================================================
  private drawAdOverlay(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const ad = core.adSession;
    if (!ad) return;
    const { stage, scale } = core.layout;

    ctx.fillStyle = 'rgba(30, 21, 11, 0.65)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    this.pushButton(core, 'ad_backdrop', stage, () => {});

    const w = Math.min(stage.w - 34 * scale, Math.round(310 * scale));
    const h = Math.round(210 * scale);
    const x = Math.round(stage.x + (stage.w - w) * 0.5);
    const y = Math.round(stage.y + (stage.h - h) * 0.5);

    this.fillRoundRect(ctx, x, y, w, h, 14 * scale, '#FFFDF8');
    this.strokeRoundRect(ctx, x, y, w, h, 14 * scale, COLORS.inkDark, 2.2);

    this.drawVectorIcon(ctx, 'ad_video', x + w * 0.5, y + 32 * scale, 24 * scale, '#0284C7');
    ctx.font = `900 ${this.fs(16, scale, 14)}px ${FONT_STACK}`;
    ctx.fillStyle = COLORS.inkDark;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.title, x + w * 0.5, y + 62 * scale);

    ctx.font = `700 ${this.fs(11.5, scale, 11)}px ${FONT_STACK}`;
    ctx.fillStyle = '#574432';
    const subLines = this.wrapTextLines(ctx, ad.subtitle, w - 32 * scale, 2);
    for (let i = 0; i < subLines.length; i++) {
      ctx.fillText(subLines[i], x + w * 0.5, y + 88 * scale + i * 16 * scale);
    }

    if (ad.phase === 'prompt') {
      const btnY = y + h - 54 * scale;
      const btnH = Math.round(38 * scale);
      const cancelW = Math.round(84 * scale);
      const watchW = w - 36 * scale - cancelW - 10 * scale;
      this.drawModalButton(ctx, core, 'ad_cancel', { x: x + 18 * scale, y: btnY, w: cancelW, h: btnH }, '暂不看', '#FAF5EC', COLORS.inkDark, '#BFA885', scale, () => core.cancelAdSession());
      this.drawModalButton(ctx, core, 'ad_watch', { x: x + 18 * scale + cancelW + 10 * scale, y: btnY, w: watchW, h: btnH }, '观看领取奖励', '#059669', '#FFFFFF', '#065F46', scale, () => core.triggerRewardedAd(ad.placement), 'ad_video');
    } else {
      const barX = x + 22 * scale;
      const barY = y + 132 * scale;
      const barW = w - 44 * scale;
      const barH = Math.round(14 * scale);
      this.fillRoundRect(ctx, barX, barY, barW, barH, 7 * scale, '#FAF5EC');
      this.strokeRoundRect(ctx, barX, barY, barW, barH, 7 * scale, '#D5C7B2', 1.2);
      const frac = Math.max(0, Math.min(1, ad.timer / Math.max(0.1, ad.duration)));
      this.fillRoundRect(ctx, barX, barY, Math.max(barH, barW * frac), barH, 7 * scale, '#059669');

      const rem = Math.max(0.1, ad.duration - ad.timer).toFixed(1);
      ctx.font = `700 ${this.fs(11, scale, 11)}px ${FONT_STACK}`;
      ctx.fillStyle = '#059669';
      ctx.fillText(`激励发放倒计时 ${rem}s…`, x + w * 0.5, barY + 28 * scale);
    }
  }

  private drawButtonRipple(ctx: CanvasRenderingContext2D, core: GameCore): void {
    const r = core.buttonRipple;
    if (!r) return;
    const t = Math.max(0, Math.min(1, r.timer / Math.max(0.01, r.duration)));
    ctx.save();
    ctx.beginPath();
    ctx.arc(r.x, r.y, (8 + t * 28) * core.layout.scale, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(217, 119, 6, ${(1 - t) * 0.55})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private drawToast(ctx: CanvasRenderingContext2D, core: GameCore): void {
    if (core.toastTimer <= 0 || !core.toastText) return;
    // Suppress top toast during PAUSED so notifications never clash with or clip the pause modal.
    if (core.state === 'PAUSED') return;
    // In Lobby (without open modals), difficulty/mode hints render as a compact journal sticky-note inside the topic/difficulty card so 《字面意思》 & subtitle remain 100% unobstructed.
    if (
      core.state === 'LOBBY' &&
      !core.showQuoteWallModal &&
      !core.selectedPosterQuote &&
      !core.adSession
    ) {
      return;
    }

    const { stage, scale } = core.layout;
    const alpha = core.toastTimer < 0.35 ? core.toastTimer / 0.35 : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = `800 ${this.fs(12, scale, 11)}px ${FONT_STACK}`;
    const maxW = stage.w - 32 * scale;
    const txt = this.truncateText(ctx, core.toastText, maxW - 36 * scale);
    const pillW = Math.min(maxW, ctx.measureText(txt).width + (core.toastIcon ? 42 : 26) * scale);
    const pillH = Math.round(32 * scale);
    const px = Math.round(stage.x + (stage.w - pillW) * 0.5);
    const py = Math.round(stage.y + core.layout.safeTop + 44 * scale);

    ctx.save();
    ctx.shadowColor = 'rgba(74, 53, 32, 0.16)';
    ctx.shadowBlur = 8 * scale;
    ctx.shadowOffsetY = 3 * scale;
    this.fillRoundRect(ctx, px, py, pillW, pillH, 9 * scale, '#FAF6EC');
    ctx.restore();
    this.strokeRoundRect(ctx, px, py, pillW, pillH, 9 * scale, core.toastColor || '#8C6D46', 1.6);

    if (core.toastIcon) {
      this.drawVectorIcon(ctx, core.toastIcon, px + 16 * scale, py + pillH * 0.5, 13 * scale, core.toastColor || '#D97706');
    }
    ctx.fillStyle = COLORS.inkDark;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, px + pillW * 0.5 + (core.toastIcon ? 7 * scale : 0), py + pillH * 0.5 + 0.5);
    ctx.restore();
  }
}
import { AudioSynth, BgmTrack, SoundName } from '../engine/AudioSynth';
import { RewardedAdPlacement, RewardedAdResult } from '../game/types';
import {
  CanvasInfo,
  IPlatformAdapter,
  KeyHandler,
  ResizeHandler,
  SafeAreaInsets,
  TouchHandler,
  TouchPoint,
  WheelHandler,
} from './IPlatformAdapter';

export type {
  CanvasInfo,
  IPlatformAdapter,
  KeyHandler,
  ResizeHandler,
  SafeAreaInsets,
  TouchHandler,
  TouchPoint,
  WheelHandler,
} from './IPlatformAdapter';

/**
 * 平台隔离适配器（Web / 微信小游戏双端对齐接口）
 * 所有 window / document / localStorage / Audio / RAF 调用均收口在此文件。
 * 迁移至微信小游戏时，可直接切换为 WeChatPlatformAdapter。
 */
export class PlatformAdapter implements IPlatformAdapter {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioSynth;
  private width = 0;
  private height = 0;
  private dpr = 1;

  private touchStartListeners: TouchHandler[] = [];
  private touchMoveListeners: TouchHandler[] = [];
  private touchEndListeners: TouchHandler[] = [];
  private resizeListeners: ResizeHandler[] = [];
  private keyDownListeners: KeyHandler[] = [];
  private blurListeners: (() => void)[] = [];
  private wheelListeners: WheelHandler[] = [];

  private activePointerId: number | null = null;
  private activePointerDownAt = 0;
  private shareTitle = '《就是字面意思》把老板的话原封不动甩回去！';
  private cleanupFns: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = context;
    this.audio = new AudioSynth(() => {
      if (typeof window === 'undefined') return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      return AudioCtx ? new AudioCtx() : null;
    });
    this.updateCanvasSize();
    this.bindEvents();
  }

  public getCanvas(): CanvasInfo {
    return {
      canvas: this.canvas,
      ctx: this.ctx,
      width: this.width,
      height: this.height,
      dpr: this.dpr,
    };
  }

  public getSafeAreaInsets(): SafeAreaInsets {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  public onTouchStart(handler: TouchHandler): () => void {
    this.touchStartListeners.push(handler);
    return () => {
      this.touchStartListeners = this.touchStartListeners.filter((h) => h !== handler);
    };
  }

  public onTouchMove(handler: TouchHandler): () => void {
    this.touchMoveListeners.push(handler);
    return () => {
      this.touchMoveListeners = this.touchMoveListeners.filter((h) => h !== handler);
    };
  }

  public onTouchEnd(handler: TouchHandler): () => void {
    this.touchEndListeners.push(handler);
    return () => {
      this.touchEndListeners = this.touchEndListeners.filter((h) => h !== handler);
    };
  }

  public onResize(handler: ResizeHandler): () => void {
    this.resizeListeners.push(handler);
    return () => {
      this.resizeListeners = this.resizeListeners.filter((h) => h !== handler);
    };
  }

  public onKeyDown(handler: KeyHandler): () => void {
    this.keyDownListeners.push(handler);
    return () => {
      this.keyDownListeners = this.keyDownListeners.filter((h) => h !== handler);
    };
  }

  public onBlur(handler: () => void): () => void {
    this.blurListeners.push(handler);
    return () => {
      this.blurListeners = this.blurListeners.filter((h) => h !== handler);
    };
  }

  public onWheel(handler: WheelHandler): () => void {
    this.wheelListeners.push(handler);
    return () => {
      this.wheelListeners = this.wheelListeners.filter((h) => h !== handler);
    };
  }

  public saveData(key: string, value: unknown): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // Ignore storage quota or private mode restrictions
    }
  }

  public loadData<T>(key: string, fallback: T): T {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw) as T;
      }
    } catch {
      // Fallback safely on parse errors
    }
    return fallback;
  }

  public playSound(name: SoundName): void {
    this.audio.play(name);
  }

  public setBgm(track: BgmTrack, muffled = false): void {
    this.audio.setBgm(track, muffled);
  }

  public playShieldBreakBgmFill(): void {
    this.audio.playShieldBreakBgmFill();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public requestFrame(callback: (timeMs: number) => void): number {
    return window.requestAnimationFrame(callback);
  }

  public cancelFrame(frameId: number): void {
    window.cancelAnimationFrame(frameId);
  }

  public now(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  public vibrate(level: 'light' | 'medium' | 'heavy' = 'light'): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const ms = level === 'heavy' ? 40 : level === 'medium' ? 22 : 12;
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore if unsupported
    }
  }

  public exportCanvasSnapshot(
    cropLogical?: { x: number; y: number; w: number; h: number }
  ): string | null {
    try {
      if (!cropLogical) {
        return this.canvas.toDataURL('image/png');
      }
      const offscreen = document.createElement('canvas');
      const sx = Math.max(0, Math.floor(cropLogical.x * this.dpr));
      const sy = Math.max(0, Math.floor(cropLogical.y * this.dpr));
      const sw = Math.min(this.canvas.width - sx, Math.floor(cropLogical.w * this.dpr));
      const sh = Math.min(this.canvas.height - sy, Math.floor(cropLogical.h * this.dpr));
      if (sw <= 0 || sh <= 0) return this.canvas.toDataURL('image/png');
      offscreen.width = sw;
      offscreen.height = sh;
      const octx = offscreen.getContext('2d');
      if (!octx) return null;
      octx.drawImage(this.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
      return offscreen.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public exportCanvasSnapshotAsync(
    cropLogical?: { x: number; y: number; w: number; h: number }
  ): Promise<string | null> {
    return Promise.resolve(this.exportCanvasSnapshot(cropLogical));
  }

  public triggerShareDownload(dataUrl: string, filename = 'workplace_diagnosis.png'): boolean {
    try {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch {
      return false;
    }
  }

  public setupShareConfig(title: string, _imageUrl?: string): void {
    this.shareTitle = title;
  }

  public getShareTitle(): string {
    return this.shareTitle;
  }

  public preloadAudio(_path: string): Promise<void> {
    // Web uses procedural AudioSynth synthesis; no external audio fetch needed
    return Promise.resolve();
  }

  public async copyText(text: string): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  public async readClipboardText(): Promise<string | null> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        return text && text.trim() ? text.trim() : null;
      }
    } catch {
      // Clipboard read may be denied inside restricted web iframes
    }
    return null;
  }

  public showRewardedAd(_placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    return Promise.resolve({ rewarded: false, reason: 'simulate_in_canvas' });
  }

  public destroy(): void {
    this.audio.destroy();
    for (const fn of this.cleanupFns) {
      fn();
    }
    this.cleanupFns = [];
    this.touchStartListeners = [];
    this.touchMoveListeners = [];
    this.touchEndListeners = [];
    this.resizeListeners = [];
    this.keyDownListeners = [];
    this.blurListeners = [];
    this.wheelListeners = [];
  }

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const rawW = rect.width || window.innerWidth || 375;
    const rawH = rect.height || window.innerHeight || 667;
    const rawDpr = window.devicePixelRatio || 1;
    // Clamp DPR to [1, 2.5] to keep 60fps crispness without burning mobile fillrate
    this.dpr = Math.min(Math.max(rawDpr, 1), 2.5);
    this.width = Math.max(1, Math.floor(rawW));
    this.height = Math.max(1, Math.floor(rawH));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private toCanvasPoint(clientX: number, clientY: number, id: number): TouchPoint {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.height / rect.height : 1;
    return {
      id,
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      timestamp: this.now(),
    };
  }

  private bindEvents(): void {
    const onResize = () => {
      this.updateCanvasSize();
      const info = this.getCanvas();
      for (const listener of this.resizeListeners) {
        listener(info);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      this.audio.unlock();
      const nowMs = this.now();
      const stalePointer = this.activePointerId !== null && nowMs - this.activePointerDownAt > 1200;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId && !e.isPrimary && !stalePointer) {
        return;
      }
      this.activePointerId = e.pointerId;
      this.activePointerDownAt = nowMs;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      const pt = this.toCanvasPoint(e.clientX, e.clientY, e.pointerId);
      for (const listener of this.touchStartListeners) {
        listener(pt);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
      const pt = this.toCanvasPoint(e.clientX, e.clientY, e.pointerId);
      for (const listener of this.touchMoveListeners) {
        listener(pt);
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
      this.activePointerId = null;
      this.activePointerDownAt = 0;
      try {
        if (this.canvas.hasPointerCapture(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      const pt = this.toCanvasPoint(e.clientX, e.clientY, e.pointerId);
      for (const listener of this.touchEndListeners) {
        listener(pt);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      this.audio.unlock();
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
      }
      for (const listener of this.keyDownListeners) {
        listener(e.key);
      }
    };

    const onBlur = () => {
      this.activePointerId = null;
      for (const listener of this.blurListeners) {
        listener();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      for (const listener of this.wheelListeners) {
        listener(e.deltaY);
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.canvas.addEventListener('pointermove', onPointerMove);
    this.canvas.addEventListener('pointerup', onPointerUpOrCancel);
    this.canvas.addEventListener('pointercancel', onPointerUpOrCancel);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        const rect = this.canvas.getBoundingClientRect();
        const nextW = Math.max(1, Math.floor(rect.width));
        const nextH = Math.max(1, Math.floor(rect.height));
        if (nextW !== this.width || nextH !== this.height) {
          onResize();
        }
      });
      resizeObserver.observe(this.canvas);
    }

    this.cleanupFns.push(() => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      this.canvas.removeEventListener('pointerdown', onPointerDown);
      this.canvas.removeEventListener('pointermove', onPointerMove);
      this.canvas.removeEventListener('pointerup', onPointerUpOrCancel);
      this.canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
      this.canvas.removeEventListener('wheel', onWheel);
    });
  }
}

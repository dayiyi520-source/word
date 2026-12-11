import { AudioSynth, BgmTrack, SoundName } from '../engine/AudioSynth';

export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  timestamp: number;
}

export interface CanvasInfo {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
}

export interface PlatformImage {
  src: string;
  width: number;
  height: number;
  complete: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

export type TouchHandler = (point: TouchPoint) => void;
export type ResizeHandler = (info: CanvasInfo) => void;
export type KeyHandler = (key: string) => void;
export type WheelHandler = (deltaY: number) => void;

/**
 * 平台隔离适配器（Web / 微信小游戏双端对齐接口）
 * 所有 window / document / localStorage / Audio / RAF 调用均收口在此文件。
 * 迁移至微信小游戏时，仅需将内部实现替换为 wx.* API。
 */
export class PlatformAdapter {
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
  private cleanupFns: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = context;
    this.audio = new AudioSynth();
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

  public createImage(): PlatformImage {
    return new window.Image() as unknown as PlatformImage;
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
    return {
      id,
      x: clientX - rect.left,
      y: clientY - rect.top,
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
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
      this.activePointerId = e.pointerId;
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

    this.cleanupFns.push(() => {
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

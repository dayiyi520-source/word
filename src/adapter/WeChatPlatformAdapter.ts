import { AudioSynth, BgmTrack, SoundName } from '../engine/AudioSynth';
import { RewardedAdPlacement, RewardedAdResult } from '../game/types';
import {
  CanvasInfo,
  CanvasSurface,
  IPlatformAdapter,
  KeyHandler,
  ResizeHandler,
  SafeAreaInsets,
  TouchHandler,
  TouchPoint,
  WheelHandler,
} from './IPlatformAdapter';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const wx: any;
/* eslint-enable @typescript-eslint/no-explicit-any */

interface WxTouchEvent {
  changedTouches?: Array<{ identifier?: number; clientX?: number; clientY?: number }>;
  touches?: Array<{ identifier?: number; clientX?: number; clientY?: number }>;
}

interface WxAudioInstance {
  src: string;
  loop: boolean;
  volume: number;
  play(): void;
  pause(): void;
  stop(): void;
  seek?(pos: number): void;
  destroy(): void;
}

export interface WeChatAdapterOptions {
  audioBasePath?: string;
  /** 默认 true：使用 wx.createWebAudioContext() 实时合成 BGM/音效，无需外部 MP3 资源 */
  useSynthAudio?: boolean;
  shareTitle?: string;
  shareImageUrl?: string;
  rewardedAdUnitId?: string | Partial<Record<RewardedAdPlacement, string>>;
  /** 未配置真实广告位 ID 时是否允许画布内体验模拟（默认：未配置 adUnitId 时为 true，配置后为 false） */
  allowSimulatedAdFallback?: boolean;
}

/**
 * 微信小游戏平台适配器（WeChat Mini Game Adapter）
 * 零 DOM 依赖，直接对接 wx.createCanvas / wx.onTouch* / wx.setStorageSync / wx.createWebAudioContext。
 * 迁移至微信小游戏入口 game.ts 时，只需实例化 new WeChatPlatformAdapter() 注入 GameCore 即可。
 */
export class WeChatPlatformAdapter implements IPlatformAdapter {
  private canvas: CanvasSurface;
  private ctx: CanvasRenderingContext2D;
  private width = 375;
  private height = 667;
  private dpr = 2;
  private safeArea: SafeAreaInsets = { top: 0, bottom: 0, left: 0, right: 0 };

  private touchStartListeners: TouchHandler[] = [];
  private touchMoveListeners: TouchHandler[] = [];
  private touchEndListeners: TouchHandler[] = [];
  private resizeListeners: ResizeHandler[] = [];
  private keyDownListeners: KeyHandler[] = [];
  private blurListeners: (() => void)[] = [];
  private wheelListeners: WheelHandler[] = [];

  private activeTouchId: number | null = null;
  private muted = false;
  private currentBgm: BgmTrack = 'silent';
  private useSynthAudio: boolean;
  private synth: AudioSynth | null = null;
  private bgmAudio: WxAudioInstance | null = null;
  private sfxPool = new Map<SoundName, WxAudioInstance>();
  private audioBasePath: string;
  private shareTitle: string;
  private shareImageUrl?: string;
  private rewardedAdUnitId?: string | Partial<Record<RewardedAdPlacement, string>>;
  private allowSimulatedAdFallback: boolean;
  private rewardedAdPool = new Map<string, {
    load(): Promise<void>;
    show(): Promise<void>;
    onClose(cb: (res?: { isEnded?: boolean }) => void): void;
    offClose?(cb: (res?: { isEnded?: boolean }) => void): void;
    onError(cb: (err: unknown) => void): void;
    offError?(cb: (err: unknown) => void): void;
    destroy?(): void;
  }>();

  private onWxTouchStart?: (e: WxTouchEvent) => void;
  private onWxTouchMove?: (e: WxTouchEvent) => void;
  private onWxTouchEnd?: (e: WxTouchEvent) => void;
  private onWxResize?: (res: { windowWidth: number; windowHeight: number }) => void;
  private onWxHide?: () => void;
  private onWxShow?: () => void;
  private onWxAudioInterruptionBegin?: () => void;
  private onWxAudioInterruptionEnd?: () => void;

  constructor(options: WeChatAdapterOptions = {}) {
    if (typeof wx === 'undefined') {
      throw new Error('WeChatPlatformAdapter requires wx Mini Game runtime');
    }
    this.audioBasePath = options.audioBasePath ?? 'assets/audio';
    this.useSynthAudio = options.useSynthAudio ?? true;
    this.shareTitle = options.shareTitle ?? '《就是字面意思》把老板的话原封不动甩回去！';
    this.shareImageUrl = options.shareImageUrl;
    this.rewardedAdUnitId = options.rewardedAdUnitId;
    this.allowSimulatedAdFallback =
      options.allowSimulatedAdFallback ?? !this.hasConfiguredAdUnit(options.rewardedAdUnitId);

    if (this.useSynthAudio && typeof wx.createWebAudioContext === 'function') {
      this.synth = new AudioSynth(() =>
        typeof wx.createWebAudioContext === 'function' ? wx.createWebAudioContext() : null
      );
    }

    try {
      if (typeof wx.setInnerAudioOption === 'function') {
        wx.setInnerAudioOption({ obeyMuteSwitch: true });
      }
    } catch {
      // Ignore on unsupported runtimes
    }

    this.canvas = wx.createCanvas() as CanvasSurface;
    const context = this.canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire WeChat 2D rendering context');
    }
    this.ctx = context;

    this.syncSystemMetrics();
    this.bindWeChatEvents();
    this.setupShareConfig(this.shareTitle, this.shareImageUrl);
  }

  private hasConfiguredAdUnit(
    unit?: string | Partial<Record<RewardedAdPlacement, string>>
  ): boolean {
    if (!unit) return false;
    if (typeof unit === 'string') return unit.trim().length > 0;
    return Object.values(unit).some((v) => typeof v === 'string' && v.trim().length > 0);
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
    return { ...this.safeArea };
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
      wx.setStorageSync(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in mini-game sandbox
    }
  }

  public loadData<T>(key: string, fallback: T): T {
    try {
      const raw = wx.getStorageSync(key);
      if (!raw || typeof raw !== 'string') return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  public playSound(name: SoundName): void {
    if (this.muted) return;
    if (this.synth) {
      this.synth.play(name);
      return;
    }
    if (typeof wx.createInnerAudioContext !== 'function') return;
    try {
      let clip = this.sfxPool.get(name);
      if (!clip) {
        clip = wx.createInnerAudioContext() as WxAudioInstance;
        clip.src = `${this.audioBasePath}/${name}.mp3`;
        clip.loop = false;
        clip.volume = 0.85;
        this.sfxPool.set(name, clip);
      }
      clip.stop();
      clip.play();
    } catch {
      // Ignore if optional audio asset is absent
    }
  }

  public setBgm(track: BgmTrack, muffled = false): void {
    this.currentBgm = track;
    if (this.synth) {
      this.synth.setBgm(track, muffled);
      return;
    }
    if (typeof wx.createInnerAudioContext !== 'function') return;
    try {
      if (track === 'silent') {
        this.bgmAudio?.pause();
        return;
      }
      if (!this.bgmAudio) {
        this.bgmAudio = wx.createInnerAudioContext() as WxAudioInstance;
        this.bgmAudio.loop = true;
      }
      const nextSrc = `${this.audioBasePath}/bgm_${track}.mp3`;
      if (this.bgmAudio.src !== nextSrc) {
        this.bgmAudio.stop();
        this.bgmAudio.src = nextSrc;
      }
      this.bgmAudio.volume = this.muted ? 0 : muffled ? 0.25 : 0.6;
      if (!this.muted) {
        this.bgmAudio.play();
      }
    } catch {
      // Ignore missing BGM files
    }
  }

  public playShieldBreakBgmFill(): void {
    if (this.muted) return;
    if (this.synth) {
      this.synth.playShieldBreakBgmFill();
      return;
    }
    this.playSound('victory');
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.synth) {
      this.synth.setMuted(muted);
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = muted ? 0 : 0.6;
      if (muted) this.bgmAudio.pause();
      else if (this.currentBgm !== 'silent') this.bgmAudio.play();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public preloadAudio(path: string): Promise<void> {
    if (this.synth || typeof wx.createInnerAudioContext !== 'function') {
      return Promise.resolve();
    }
    try {
      const file = path.split('/').pop() ?? '';
      const key = file.replace(/\.mp3$/i, '') as SoundName;
      if (!file.startsWith('bgm_') && !this.sfxPool.has(key)) {
        const clip = wx.createInnerAudioContext() as WxAudioInstance;
        clip.src = path;
        clip.loop = false;
        clip.volume = 0.85;
        this.sfxPool.set(key, clip);
      }
    } catch {
      // Ignore optional missing audio assets
    }
    return Promise.resolve();
  }

  public requestFrame(callback: (timeMs: number) => void): number {
    return requestAnimationFrame(callback);
  }

  public cancelFrame(frameId: number): void {
    cancelAnimationFrame(frameId);
  }

  public now(): number {
    if (typeof wx.getPerformance === 'function') {
      try {
        return wx.getPerformance().now();
      } catch {
        // Fallback below
      }
    }
    return Date.now();
  }

  public vibrate(level: 'light' | 'medium' | 'heavy' = 'light'): void {
    try {
      if (level === 'heavy' && typeof wx.vibrateLong === 'function') {
        wx.vibrateLong();
      } else if (typeof wx.vibrateShort === 'function') {
        wx.vibrateShort({ type: level });
      }
    } catch {
      // Ignore unsupported devices
    }
  }

  private buildTempFileOpts(
    cropLogical?: { x: number; y: number; w: number; h: number }
  ): {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    destWidth?: number;
    destHeight?: number;
    fileType: 'png';
  } {
    if (!cropLogical) {
      return { fileType: 'png' as const };
    }
    const maxW = Math.max(1, this.canvas.width || Math.floor(this.width * this.dpr));
    const maxH = Math.max(1, this.canvas.height || Math.floor(this.height * this.dpr));
    const sx = Math.max(0, Math.min(maxW - 1, Math.floor(cropLogical.x * this.dpr)));
    const sy = Math.max(0, Math.min(maxH - 1, Math.floor(cropLogical.y * this.dpr)));
    const sw = Math.max(1, Math.min(maxW - sx, Math.floor(cropLogical.w * this.dpr)));
    const sh = Math.max(1, Math.min(maxH - sy, Math.floor(cropLogical.h * this.dpr)));
    return {
      x: sx,
      y: sy,
      width: sw,
      height: sh,
      destWidth: sw,
      destHeight: sh,
      fileType: 'png' as const,
    };
  }

  public exportCanvasSnapshot(
    cropLogical?: { x: number; y: number; w: number; h: number }
  ): string | null {
    try {
      if (typeof this.canvas.toTempFilePathSync === 'function') {
        const opts = this.buildTempFileOpts(cropLogical);
        const path = this.canvas.toTempFilePathSync(opts);
        if (path) return path;
      }
      if (typeof this.canvas.toDataURL === 'function') {
        return this.canvas.toDataURL('image/png');
      }
    } catch {
      // Ignore snapshot failures
    }
    return null;
  }

  public exportCanvasSnapshotAsync(
    cropLogical?: { x: number; y: number; w: number; h: number }
  ): Promise<string | null> {
    const syncPath = this.exportCanvasSnapshot(cropLogical);
    if (syncPath && !syncPath.startsWith('data:')) {
      return Promise.resolve(syncPath);
    }

    const opts = this.buildTempFileOpts(cropLogical);
    if (typeof this.canvas.toTempFilePath === 'function') {
      return new Promise((resolve) => {
        try {
          this.canvas.toTempFilePath!({
            ...opts,
            success: (res) => resolve(res?.tempFilePath || syncPath || null),
            fail: () => resolve(syncPath || null),
          });
        } catch {
          resolve(syncPath || null);
        }
      });
    }

    if (typeof wx !== 'undefined' && typeof wx.canvasToTempFilePath === 'function') {
      return new Promise((resolve) => {
        try {
          wx.canvasToTempFilePath({
            canvas: this.canvas,
            ...opts,
            success: (res: { tempFilePath?: string }) => resolve(res?.tempFilePath || syncPath || null),
            fail: () => resolve(syncPath || null),
          });
        } catch {
          resolve(syncPath || null);
        }
      });
    }

    return Promise.resolve(syncPath);
  }

  private fallbackSaveOrPreview(filePath: string): void {
    try {
      if (typeof wx.saveImageToPhotosAlbum === 'function') {
        wx.saveImageToPhotosAlbum({
          filePath,
          fail: () => {
            if (typeof wx.previewImage === 'function') {
              wx.previewImage({ urls: [filePath] });
            }
          },
        });
        return;
      }
      if (typeof wx.previewImage === 'function') {
        wx.previewImage({ urls: [filePath] });
      }
    } catch {
      // Ignore
    }
  }

  public triggerShareDownload(dataUrlOrPath: string): boolean {
    try {
      if (!dataUrlOrPath) return false;
      if (!dataUrlOrPath.startsWith('data:')) {
        this.setupShareConfig(this.shareTitle, dataUrlOrPath);
      }
      if (typeof wx.showShareImageMenu === 'function') {
        wx.showShareImageMenu({
          path: dataUrlOrPath,
          fail: () => this.fallbackSaveOrPreview(dataUrlOrPath),
        });
        return true;
      }
      if (
        typeof wx.saveImageToPhotosAlbum === 'function' ||
        typeof wx.previewImage === 'function'
      ) {
        this.fallbackSaveOrPreview(dataUrlOrPath);
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  }

  public setupShareConfig(title: string, imageUrl?: string): void {
    this.shareTitle = title;
    if (imageUrl && !imageUrl.startsWith('data:')) {
      this.shareImageUrl = imageUrl;
    }
    try {
      if (typeof wx.showShareMenu === 'function') {
        wx.showShareMenu({
          withShareTicket: true,
          menus: ['shareAppMessage', 'shareTimeline'],
        });
      }
      if (typeof wx.onShareAppMessage === 'function') {
        wx.onShareAppMessage(() => ({
          title: this.shareTitle,
          imageUrl: this.shareImageUrl,
        }));
      }
      if (typeof wx.onShareTimeline === 'function') {
        wx.onShareTimeline(() => ({
          title: this.shareTitle,
          imageUrl: this.shareImageUrl,
        }));
      }
    } catch {
      // Ignore if called in restricted subpackage
    }
  }

  public copyText(text: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof wx.setClipboardData !== 'function') {
        resolve(false);
        return;
      }
      try {
        wx.setClipboardData({
          data: text,
          success: () => resolve(true),
          fail: () => resolve(false),
        });
      } catch {
        resolve(false);
      }
    });
  }

  public readClipboardText(): Promise<string | null> {
    return new Promise((resolve) => {
      if (typeof wx.getClipboardData !== 'function') {
        resolve(null);
        return;
      }
      try {
        wx.getClipboardData({
          success: (res: { data?: string }) => {
            const txt = typeof res?.data === 'string' ? res.data.trim() : '';
            resolve(txt.length > 0 ? txt : null);
          },
          fail: () => resolve(null),
        });
      } catch {
        resolve(null);
      }
    });
  }

  public showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    const unitId =
      typeof this.rewardedAdUnitId === 'string'
        ? this.rewardedAdUnitId.trim()
        : this.rewardedAdUnitId?.[placement]?.trim();
    const fallbackReason = this.allowSimulatedAdFallback ? 'simulate_in_canvas' : 'ad_unavailable';

    if (!unitId || typeof wx.createRewardedVideoAd !== 'function') {
      return Promise.resolve({ rewarded: false, reason: fallbackReason });
    }

    return new Promise((resolve) => {
      try {
        let ad = this.rewardedAdPool.get(unitId);
        if (!ad) {
          ad = wx.createRewardedVideoAd({ adUnitId: unitId });
          if (ad) this.rewardedAdPool.set(unitId, ad);
        }
        if (!ad) {
          resolve({ rewarded: false, reason: fallbackReason });
          return;
        }
        let settled = false;
        const cleanup = () => {
          ad?.offClose?.(onClose);
          ad?.offError?.(onError);
        };
        const onClose = (res?: { isEnded?: boolean }) => {
          if (settled) return;
          settled = true;
          cleanup();
          this.resumeAudioAfterForeground();
          const ended = !res || Boolean(res.isEnded);
          resolve({ rewarded: ended, cancelled: !ended });
        };
        const onError = () => {
          if (settled) return;
          settled = true;
          cleanup();
          this.resumeAudioAfterForeground();
          resolve({ rewarded: false, reason: 'ad_error' });
        };
        ad.onClose(onClose);
        ad.onError(onError);
        this.pauseAudioForBackground();
        ad.show().catch(() => {
          ad?.load()
            .then(() => ad?.show())
            .catch(() => {
              onError();
            });
        });
      } catch {
        this.resumeAudioAfterForeground();
        resolve({ rewarded: false, reason: fallbackReason });
      }
    });
  }

  public destroy(): void {
    try {
      if (this.onWxTouchStart && typeof wx.offTouchStart === 'function') {
        wx.offTouchStart(this.onWxTouchStart);
      }
      if (this.onWxTouchMove && typeof wx.offTouchMove === 'function') {
        wx.offTouchMove(this.onWxTouchMove);
      }
      if (this.onWxTouchEnd && typeof wx.offTouchEnd === 'function') {
        wx.offTouchEnd(this.onWxTouchEnd);
      }
      if (this.onWxTouchEnd && typeof wx.offTouchCancel === 'function') {
        wx.offTouchCancel(this.onWxTouchEnd);
      }
      if (this.onWxResize && typeof wx.offWindowResize === 'function') {
        wx.offWindowResize(this.onWxResize);
      }
      if (this.onWxHide && typeof wx.offHide === 'function') {
        wx.offHide(this.onWxHide);
      }
      if (this.onWxShow && typeof wx.offShow === 'function') {
        wx.offShow(this.onWxShow);
      }
      if (this.onWxAudioInterruptionBegin && typeof wx.offAudioInterruptionBegin === 'function') {
        wx.offAudioInterruptionBegin(this.onWxAudioInterruptionBegin);
      }
      if (this.onWxAudioInterruptionEnd && typeof wx.offAudioInterruptionEnd === 'function') {
        wx.offAudioInterruptionEnd(this.onWxAudioInterruptionEnd);
      }
    } catch {
      // Ignore listener teardown errors
    }

    this.synth?.destroy();
    this.synth = null;
    this.bgmAudio?.destroy();
    this.bgmAudio = null;
    this.sfxPool.forEach((clip) => clip.destroy());
    this.sfxPool.clear();
    this.rewardedAdPool.forEach((ad) => ad.destroy?.());
    this.rewardedAdPool.clear();

    this.touchStartListeners = [];
    this.touchMoveListeners = [];
    this.touchEndListeners = [];
    this.resizeListeners = [];
    this.keyDownListeners = [];
    this.blurListeners = [];
    this.wheelListeners = [];
  }

  private pauseAudioForBackground(): void {
    this.synth?.pauseForBackground();
    try {
      this.bgmAudio?.pause();
    } catch {
      // Ignore
    }
  }

  private resumeAudioAfterForeground(): void {
    this.synth?.resumeFromBackground();
    if (!this.muted && this.bgmAudio && this.currentBgm !== 'silent') {
      try {
        this.bgmAudio.play();
      } catch {
        // Ignore
      }
    }
  }

  private syncSystemMetrics(nextWidth?: number, nextHeight?: number): void {
    let info: {
      windowWidth?: number;
      windowHeight?: number;
      pixelRatio?: number;
      statusBarHeight?: number;
      safeArea?: { top?: number; bottom?: number; left?: number; right?: number };
    } = {};

    try {
      if (typeof wx.getWindowInfo === 'function') {
        info = wx.getWindowInfo() || {};
      } else if (typeof wx.getSystemInfoSync === 'function') {
        info = wx.getSystemInfoSync() || {};
      }
    } catch {
      if (typeof wx.getSystemInfoSync === 'function') {
        try {
          info = wx.getSystemInfoSync() || {};
        } catch {
          info = {};
        }
      }
    }

    const rawW = nextWidth ?? info.windowWidth ?? 375;
    const rawH = nextHeight ?? info.windowHeight ?? 667;
    const rawDpr = info.pixelRatio ?? 2;

    this.dpr = Math.min(Math.max(rawDpr, 1), 2.5);
    this.width = Math.max(1, Math.floor(rawW));
    this.height = Math.max(1, Math.floor(rawH));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    let capsuleTop: number | undefined;
    let capsuleBottom: number | undefined;
    let capsuleLeft: number | undefined;
    try {
      if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && typeof rect.bottom === 'number' && rect.bottom > 0) {
          capsuleTop = Math.max(0, rect.top ?? 0);
          capsuleBottom = Math.max(0, rect.bottom);
          capsuleLeft = Math.max(0, rect.left ?? 0);
        }
      }
    } catch {
      // Ignore menu button rect errors on simulator edge cases
    }

    const sa = info.safeArea;
    const fallbackTop = Math.max(0, info.statusBarHeight ?? 0);
    if (sa && typeof sa.top === 'number' && typeof sa.bottom === 'number') {
      this.safeArea = {
        top: Math.max(fallbackTop, sa.top),
        bottom: Math.max(0, this.height - sa.bottom),
        left: Math.max(0, sa.left ?? 0),
        right: Math.max(0, this.width - (sa.right ?? this.width)),
        capsuleTop,
        capsuleBottom,
        capsuleLeft,
      };
    } else {
      this.safeArea = {
        top: fallbackTop,
        bottom: 0,
        left: 0,
        right: 0,
        capsuleTop,
        capsuleBottom,
        capsuleLeft,
      };
    }
  }

  private pickTouchPoint(e: WxTouchEvent): TouchPoint | null {
    const list = e.changedTouches && e.changedTouches.length > 0 ? e.changedTouches : e.touches;
    if (!list || list.length === 0) return null;
    const match =
      this.activeTouchId !== null
        ? list.find((t) => (t.identifier ?? 0) === this.activeTouchId) ?? list[0]
        : list[0];
    const id = match.identifier ?? 0;
    return {
      id,
      x: match.clientX ?? 0,
      y: match.clientY ?? 0,
      timestamp: this.now(),
    };
  }

  private bindWeChatEvents(): void {
    this.onWxTouchStart = (e: WxTouchEvent) => {
      this.synth?.unlock();
      const pt = this.pickTouchPoint(e);
      if (!pt) return;
      if (this.activeTouchId !== null && this.activeTouchId !== pt.id) return;
      this.activeTouchId = pt.id;
      for (const listener of this.touchStartListeners) {
        listener(pt);
      }
    };

    this.onWxTouchMove = (e: WxTouchEvent) => {
      const pt = this.pickTouchPoint(e);
      if (!pt) return;
      if (this.activeTouchId !== null && this.activeTouchId !== pt.id) return;
      for (const listener of this.touchMoveListeners) {
        listener(pt);
      }
    };

    this.onWxTouchEnd = (e: WxTouchEvent) => {
      const pt = this.pickTouchPoint(e);
      if (!pt) return;
      if (this.activeTouchId !== null && this.activeTouchId !== pt.id) return;
      this.activeTouchId = null;
      for (const listener of this.touchEndListeners) {
        listener(pt);
      }
    };

    this.onWxResize = (res: { windowWidth: number; windowHeight: number }) => {
      this.syncSystemMetrics(res.windowWidth, res.windowHeight);
      const info = this.getCanvas();
      for (const listener of this.resizeListeners) {
        listener(info);
      }
    };

    this.onWxHide = () => {
      this.activeTouchId = null;
      this.pauseAudioForBackground();
      for (const listener of this.blurListeners) {
        listener();
      }
    };

    this.onWxShow = () => {
      this.resumeAudioAfterForeground();
    };

    this.onWxAudioInterruptionBegin = () => {
      this.pauseAudioForBackground();
    };

    this.onWxAudioInterruptionEnd = () => {
      this.resumeAudioAfterForeground();
    };

    wx.onTouchStart(this.onWxTouchStart);
    wx.onTouchMove(this.onWxTouchMove);
    wx.onTouchEnd(this.onWxTouchEnd);
    wx.onTouchCancel(this.onWxTouchEnd);
    if (typeof wx.onWindowResize === 'function') {
      wx.onWindowResize(this.onWxResize);
    }
    if (typeof wx.onHide === 'function') {
      wx.onHide(this.onWxHide);
    }
    if (typeof wx.onShow === 'function') {
      wx.onShow(this.onWxShow);
    }
    if (typeof wx.onAudioInterruptionBegin === 'function') {
      wx.onAudioInterruptionBegin(this.onWxAudioInterruptionBegin);
    }
    if (typeof wx.onAudioInterruptionEnd === 'function') {
      wx.onAudioInterruptionEnd(this.onWxAudioInterruptionEnd);
    }
  }
}

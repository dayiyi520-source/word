import { BgmTrack, SoundName } from '../engine/AudioSynth';
import { RewardedAdPlacement, RewardedAdResult } from '../game/types';

export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  timestamp: number;
}

export interface SafeAreaInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
  capsuleTop?: number;
  capsuleBottom?: number;
  capsuleLeft?: number;
}

export interface CanvasSurface {
  width: number;
  height: number;
  getContext: (contextId: '2d', options?: { alpha?: boolean }) => CanvasRenderingContext2D | null;
  toDataURL?: (type?: string) => string;
  toTempFilePath?: (options: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    destWidth?: number;
    destHeight?: number;
    fileType?: 'png' | 'jpg';
    success?: (res: { tempFilePath: string }) => void;
    fail?: (err: unknown) => void;
  }) => void;
  toTempFilePathSync?: (options?: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    destWidth?: number;
    destHeight?: number;
    fileType?: 'png' | 'jpg';
  }) => string;
}

export interface CanvasInfo {
  canvas: CanvasSurface;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
}

export type TouchHandler = (point: TouchPoint) => void;
export type ResizeHandler = (info: CanvasInfo) => void;
export type KeyHandler = (key: string) => void;
export type WheelHandler = (deltaY: number) => void;

/**
 * 统一跨端平台适配器契约（Web / 微信小游戏 WeChat Mini Game 共享接口）
 */
export interface IPlatformAdapter {
  getCanvas(): CanvasInfo;
  getSafeAreaInsets(): SafeAreaInsets;

  onTouchStart(handler: TouchHandler): () => void;
  onTouchMove(handler: TouchHandler): () => void;
  onTouchEnd(handler: TouchHandler): () => void;
  onResize(handler: ResizeHandler): () => void;
  onKeyDown(handler: KeyHandler): () => void;
  onBlur(handler: () => void): () => void;
  onWheel(handler: WheelHandler): () => void;

  saveData(key: string, value: unknown): void;
  loadData<T>(key: string, fallback: T): T;

  playSound(name: SoundName): void;
  setBgm(track: BgmTrack, muffled?: boolean): void;
  playShieldBreakBgmFill(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;

  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(frameId: number): void;
  now(): number;

  vibrate(level?: 'light' | 'medium' | 'heavy'): void;
  exportCanvasSnapshot(cropLogical?: { x: number; y: number; w: number; h: number }): string | null;
  exportCanvasSnapshotAsync?(cropLogical?: { x: number; y: number; w: number; h: number }): Promise<string | null>;
  triggerShareDownload(dataUrlOrPath: string, filename?: string): boolean;
  setupShareConfig?(title: string, imageUrl?: string): void;
  preloadAudio?(path: string): Promise<void>;
  copyText?(text: string): Promise<boolean>;
  readClipboardText?(): Promise<string | null>;
  showRewardedAd?(placement: RewardedAdPlacement): Promise<RewardedAdResult>;

  destroy(): void;
}

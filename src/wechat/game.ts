import { WeChatPlatformAdapter } from '../adapter/WeChatPlatformAdapter';
import { CanvasRenderer } from '../engine/CanvasRenderer';
import { ResourceManager } from '../engine/ResourceManager';
import { GameCore } from '../game/GameCore';
import { RewardedAdPlacement } from '../game/types';

/**
 * 微信小游戏独立主入口（WeChat Mini Game Entry: game.ts）
 * 零 DOM / HTML / CSS 依赖，打包至微信小游戏工程时作为 game.js 入口执行。
 *
 * 提审发布前只需修改下方 WECHAT_RELEASE_CONFIG：
 * - rewardedAdUnitId：开通流量主后填入真实 adunit-xxx（可填统一字符串或按场景分别配置）
 * - shareImageUrl：可选 5:4 分享封面路径（如 'assets/share/cover_5x4.png'）
 * - allowSimulatedAdFallback：正式上架建议设为 false（填入真实 adUnitId 后默认自动关闭模拟广告）
 */
const WECHAT_RELEASE_CONFIG: {
  useSynthAudio: boolean;
  audioBasePath: string;
  shareTitle: string;
  shareImageUrl?: string;
  rewardedAdUnitId?: string | Partial<Record<RewardedAdPlacement, string>>;
  allowSimulatedAdFallback?: boolean;
} = {
  useSynthAudio: true,
  audioBasePath: 'assets/audio',
  shareTitle: '《就是字面意思》把老板的话原封不动甩回去！',
  shareImageUrl: undefined,
  rewardedAdUnitId: undefined,
  allowSimulatedAdFallback: undefined,
};

declare const wx:
  | {
      onShow?: (cb: () => void) => void;
    }
  | undefined;

export function bootstrapWeChatMiniGame(): () => void {
  const adapter = new WeChatPlatformAdapter({
    useSynthAudio: WECHAT_RELEASE_CONFIG.useSynthAudio,
    audioBasePath: WECHAT_RELEASE_CONFIG.audioBasePath,
    shareTitle: WECHAT_RELEASE_CONFIG.shareTitle,
    shareImageUrl: WECHAT_RELEASE_CONFIG.shareImageUrl,
    rewardedAdUnitId: WECHAT_RELEASE_CONFIG.rewardedAdUnitId,
    allowSimulatedAdFallback: WECHAT_RELEASE_CONFIG.allowSimulatedAdFallback,
  });
  const resourceManager = new ResourceManager(WECHAT_RELEASE_CONFIG.audioBasePath);
  const { width, height } = adapter.getCanvas();

  const core = new GameCore(
    {
      saveData: (key, value) => adapter.saveData(key, value),
      loadData: (key, fallback) => adapter.loadData(key, fallback),
      playSound: (name) => adapter.playSound(name),
      setBgm: (track, muffled) => adapter.setBgm(track, muffled),
      playShieldBreakBgmFill: () => adapter.playShieldBreakBgmFill(),
      setMuted: (muted) => adapter.setMuted(muted),
      isMuted: () => adapter.isMuted(),
      vibrate: (level) => adapter.vibrate(level),
      exportSnapshot: (crop) => adapter.exportCanvasSnapshot(crop),
      exportSnapshotAsync: (crop) => adapter.exportCanvasSnapshotAsync(crop),
      downloadSnapshot: (url) => adapter.triggerShareDownload(url),
      setupShareConfig: (title, imageUrl) => adapter.setupShareConfig(title, imageUrl),
      copyText: (text) => adapter.copyText(text),
      readClipboardText: () => adapter.readClipboardText(),
      getSafeAreaInsets: () => adapter.getSafeAreaInsets(),
      showRewardedAd: (placement) => adapter.showRewardedAd(placement),
    },
    width,
    height
  );

  const renderer = new CanvasRenderer();
  const offTouchStart = adapter.onTouchStart((pt) => core.handleTouchStart(pt.x, pt.y));
  const offTouchMove = adapter.onTouchMove((pt) => core.handleTouchMove(pt.x, pt.y));
  const offTouchEnd = adapter.onTouchEnd((pt) => core.handleTouchEnd(pt.x, pt.y));
  const offResize = adapter.onResize((info) => core.resize(info.width, info.height));
  const offBlur = adapter.onBlur(() => core.onWindowBlur());

  let destroyed = false;
  void resourceManager
    .preloadAll({
      preloadAudio: (path) => adapter.preloadAudio(path),
    })
    .then(() => {
      if (!destroyed) {
        core.onAssetsReady();
      }
    });

  let rafId = 0;
  let lastTime = adapter.now();

  const tick = (nowMs: number) => {
    if (destroyed) return;
    const rawDt = (nowMs - lastTime) / 1000;
    lastTime = nowMs;

    core.update(rawDt);
    const { ctx } = adapter.getCanvas();
    renderer.render(ctx, core);

    rafId = adapter.requestFrame(tick);
  };

  rafId = adapter.requestFrame(tick);

  if (typeof wx !== 'undefined' && typeof wx.onShow === 'function') {
    wx.onShow(() => {
      lastTime = adapter.now();
    });
  }

  return () => {
    destroyed = true;
    adapter.cancelFrame(rafId);
    offTouchStart();
    offTouchMove();
    offTouchEnd();
    offResize();
    offBlur();
    adapter.destroy();
  };
}

if (typeof wx !== 'undefined') {
  bootstrapWeChatMiniGame();
}

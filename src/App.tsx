import { useEffect, useRef } from 'react';
import { PlatformAdapter } from './adapter/PlatformAdapter';
import { CanvasRenderer } from './engine/CanvasRenderer';
import { ResourceManager } from './engine/ResourceManager';
import { GameCore } from './game/GameCore';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const adapter = new PlatformAdapter(canvas);
    const resources = new ResourceManager(adapter);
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
        downloadSnapshot: (url, name) => adapter.triggerShareDownload(url, name),
      },
      width,
      height
    );

    const renderer = new CanvasRenderer();

    const offTouchStart = adapter.onTouchStart((pt) => core.handleTouchStart(pt.x, pt.y));
    const offTouchMove = adapter.onTouchMove((pt) => core.handleTouchMove(pt.x, pt.y));
    const offTouchEnd = adapter.onTouchEnd((pt) => core.handleTouchEnd(pt.x, pt.y));
    const offResize = adapter.onResize((info) => core.resize(info.width, info.height));
    const offKeyDown = adapter.onKeyDown((key) => core.handleKeyDown(key));
    const offBlur = adapter.onBlur(() => core.onWindowBlur());
    const offWheel = adapter.onWheel((deltaY) => core.handleWheel(deltaY));

    resources
      .preloadAll((progress) => core.setLoadingProgress(progress))
      .then(() => core.onAssetsReady());

    let rafId = 0;
    let lastTime = adapter.now();

    const tick = (nowMs: number) => {
      const rawDt = (nowMs - lastTime) / 1000;
      lastTime = nowMs;

      core.update(rawDt);
      const { ctx } = adapter.getCanvas();
      renderer.render(ctx, core, resources);

      rafId = adapter.requestFrame(tick);
    };

    rafId = adapter.requestFrame(tick);

    return () => {
      adapter.cancelFrame(rafId);
      offTouchStart();
      offTouchMove();
      offTouchEnd();
      offResize();
      offKeyDown();
      offBlur();
      offWheel();
      adapter.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} />;
}

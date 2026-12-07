import { PlatformAdapter, PlatformImage } from '../adapter/PlatformAdapter';

export type AssetKey =
  | 'lobby_desk'
  | 'boss_pua'
  | 'boss_pie'
  | 'shredder'
  | 'stamp_badge';

const ASSET_MANIFEST: Record<AssetKey, string> = {
  lobby_desk: '/src/assets/images/funny_lobby_desk_1796663922912.jpg',
  boss_pua: '/src/assets/images/funny_boss_manager_1796663924337.jpg',
  boss_pie: '/src/assets/images/funny_boss_pie_1796663924242.jpg',
  shredder: '/src/assets/images/funny_shredder_monster_1796663924436.jpg',
  stamp_badge: '/src/assets/images/funny_stamp_badge_1796663924269.jpg',
};

export class ResourceManager {
  private adapter: PlatformAdapter;
  private images = new Map<AssetKey, PlatformImage>();
  private loaded = 0;
  private total = Object.keys(ASSET_MANIFEST).length;
  private ready = false;

  constructor(adapter: PlatformAdapter) {
    this.adapter = adapter;
  }

  public getProgress(): number {
    if (this.total === 0) return 1;
    return Math.min(1, this.loaded / this.total);
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getImage(key: AssetKey): CanvasImageSource | null {
    const img = this.images.get(key);
    if (!img || !img.complete || img.width <= 0) return null;
    return img as unknown as CanvasImageSource;
  }

  public preloadAll(onProgress?: (progress: number) => void): Promise<void> {
    const entries = Object.entries(ASSET_MANIFEST) as [AssetKey, string][];
    this.loaded = 0;
    this.total = entries.length;
    this.ready = false;

    return new Promise((resolve) => {
      if (entries.length === 0) {
        this.ready = true;
        onProgress?.(1);
        resolve();
        return;
      }

      let finished = 0;
      const markDone = () => {
        finished += 1;
        this.loaded = finished;
        onProgress?.(this.getProgress());
        if (finished >= entries.length) {
          this.ready = true;
          resolve();
        }
      };

      for (const [key, url] of entries) {
        const img = this.adapter.createImage();
        let settled = false;
        const finishOnce = () => {
          if (settled) return;
          settled = true;
          markDone();
        };
        img.onload = () => {
          this.images.set(key, img);
          finishOnce();
        };
        img.onerror = () => {
          finishOnce();
        };
        img.src = url;
      }
    });
  }
}

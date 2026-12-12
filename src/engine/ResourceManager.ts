import { BgmTrack, SoundName } from './AudioSynth';

export interface ResourceAssetItem {
  id: string;
  kind: 'sfx' | 'bgm';
  path: string;
  required: boolean;
}

export interface ResourceLoaderBridge {
  preloadAudio?: (path: string) => Promise<void>;
}

const SOUND_NAMES: SoundName[] = [
  'tap',
  'grab',
  'slash_whoosh',
  'shred',
  'tear_tape',
  'mutate',
  'slot',
  'fire_normal',
  'fire_formula',
  'fire_ultimate',
  'hit_player',
  'shield_block',
  'heal',
  'phase_shift',
  'victory',
  'gameover',
  'unlock',
  'countdown_tick',
  'countdown_go',
  'garbled_shred',
  'weakness_reveal',
  'slot_locked',
];

const BGM_TRACKS: Exclude<BgmTrack, 'silent'>[] = [
  'lobby',
  'battle_calm',
  'battle_intense',
  'settlement_win',
  'settlement_lose',
];

/**
 * 统一跨平台资源预加载管理器（纯逻辑层，零 DOM / wx 依赖）
 * - Web 端由 AudioSynth 程序化合成音效与 BGM，Vector 图形由 Canvas 实时绘制，无需阻塞拉取外链大图。
 * - 迁移至微信小游戏时，通过注入 ResourceLoaderBridge 预热 assets/audio/*.mp3 音频缓存池。
 */
export class ResourceManager {
  private readonly manifest: ResourceAssetItem[];
  private readonly audioPathMap = new Map<string, string>();
  private loadedCount = 0;
  private ready = false;
  private loadingPromise: Promise<void> | null = null;

  constructor(audioBasePath = 'assets/audio') {
    const items: ResourceAssetItem[] = [];

    for (const sfx of SOUND_NAMES) {
      const path = `${audioBasePath}/${sfx}.mp3`;
      this.audioPathMap.set(`sfx:${sfx}`, path);
      items.push({
        id: `sfx:${sfx}`,
        kind: 'sfx',
        path,
        required: false,
      });
    }

    for (const track of BGM_TRACKS) {
      const path = `${audioBasePath}/bgm_${track}.mp3`;
      this.audioPathMap.set(`bgm:${track}`, path);
      items.push({
        id: `bgm:${track}`,
        kind: 'bgm',
        path,
        required: false,
      });
    }

    this.manifest = items;
  }

  public getManifest(): readonly ResourceAssetItem[] {
    return this.manifest;
  }

  public getAudioPath(name: SoundName): string | undefined {
    return this.audioPathMap.get(`sfx:${name}`);
  }

  public getBgmPath(track: Exclude<BgmTrack, 'silent'>): string | undefined {
    return this.audioPathMap.get(`bgm:${track}`);
  }

  public getProgress(): number {
    if (this.ready) return 1;
    if (this.manifest.length === 0) return 1;
    return Math.min(1, this.loadedCount / this.manifest.length);
  }

  public isReady(): boolean {
    return this.ready;
  }

  public preloadAll(
    loader?: ResourceLoaderBridge,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (this.ready) {
      onProgress?.(1);
      return Promise.resolve();
    }
    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadedCount = 0;
    const total = this.manifest.length;

    if (!loader?.preloadAudio || total === 0) {
      this.loadedCount = total;
      this.ready = true;
      onProgress?.(1);
      this.loadingPromise = Promise.resolve();
      return this.loadingPromise;
    }

    const preloadAudio = loader.preloadAudio;
    this.loadingPromise = Promise.all(
      this.manifest.map(async (entry) => {
        try {
          await preloadAudio(entry.path);
        } catch {
          // Optional platform audio fallback: never block startup
        } finally {
          this.loadedCount += 1;
          onProgress?.(Math.min(1, this.loadedCount / total));
        }
      })
    ).then(() => {
      this.ready = true;
      onProgress?.(1);
    });

    return this.loadingPromise;
  }
}

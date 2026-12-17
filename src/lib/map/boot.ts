/**
 * 农场地图双模式智能启动器：
 *  - 优先加载本地未入库目录 (/sdv-content/) 或浏览器 IndexedDB 导入的正版星露谷 1.6 素材 -> 启用 100% 原版 16×16 引擎
 *  - 若无本地正版素材（如他人访问公开 GitHub Pages）-> 无缝回退至开源合规的 LPC 农场引擎
 */
import type { CharacterSlot } from '@/types/love';
import {
  mountFarmMap,
  type Direction,
  type FarmMapController,
  type MapCallbacks,
  type MapCharacterSyncState,
  type RemotePartnerPose,
} from './engine';
import { mountSdvFarmMap } from './sdv/engine';
import {
  clearSdvIndexedDb,
  importSdvFolderToIndexedDb,
  importSdvZipToIndexedDb,
  tryLoadSdvAssets,
} from './sdv/loader';
import type { LandmarkId } from './world';

export type EngineMode = 'loading' | 'sdv-local' | 'sdv-imported' | 'lpc';

export interface SmartMapController extends FarmMapController {
  importFolder: (files: FileList) => Promise<number>;
  importZip: (file: File) => Promise<number>;
  clearImportedAssets: () => Promise<void>;
}

export function mountSmartFarmMap(
  canvas: HTMLCanvasElement,
  callbacks: MapCallbacks & { onModeChange?: (mode: EngineMode) => void }
): SmartMapController {
  let active: FarmMapController | null = null;
  let destroyed = false;
  let lastCharState: MapCharacterSyncState | null = null;
  let lastRemotePose: RemotePartnerPose | null = null;

  async function boot() {
    callbacks.onModeChange?.('loading');
    const sdv = await tryLoadSdvAssets();
    if (destroyed) return;
    active?.destroy();
    if (sdv) {
      active = mountSdvFarmMap(canvas, sdv, callbacks);
      callbacks.onModeChange?.(sdv.source === 'indexeddb' ? 'sdv-imported' : 'sdv-local');
    } else {
      active = mountFarmMap(canvas, callbacks);
      callbacks.onModeChange?.('lpc');
    }
    if (lastCharState) active.setCharactersState(lastCharState);
    if (lastRemotePose) active.setPartnerRemotePose(lastRemotePose);
  }

  boot();

  return {
    walkToLandmark(id: LandmarkId) {
      active?.walkToLandmark(id);
    },
    triggerNearby() {
      active?.triggerNearby();
    },
    burstHearts() {
      active?.burstHearts();
    },
    burstHeartsAtSlot(slot: CharacterSlot) {
      active?.burstHeartsAtSlot(slot);
    },
    setVirtualKey(dir: Direction | null) {
      active?.setVirtualKey(dir);
    },
    cycleZoom() {
      return active ? active.cycleZoom() : '近景';
    },
    setCharactersState(state: MapCharacterSyncState) {
      lastCharState = state;
      active?.setCharactersState(state);
    },
    setPartnerRemotePose(pose: RemotePartnerPose | null) {
      lastRemotePose = pose;
      active?.setPartnerRemotePose(pose);
    },
    showChatBubble(slot: CharacterSlot, text: string) {
      active?.showChatBubble(slot, text);
    },
    async importFolder(files: FileList) {
      const count = await importSdvFolderToIndexedDb(files);
      await boot();
      return count;
    },
    async importZip(file: File) {
      const count = await importSdvZipToIndexedDb(file);
      await boot();
      return count;
    },
    async clearImportedAssets() {
      await clearSdvIndexedDb();
      await boot();
    },
    destroy() {
      destroyed = true;
      active?.destroy();
      active = null;
    },
  };
}

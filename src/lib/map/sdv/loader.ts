/**
 * 正版《星露谷物语》1.6 本地解包资源加载器（合规双模式）：
 *  1. 优先检测浏览器 IndexedDB 缓存（公开 GitHub Pages 部署时，用户点「导入本地正版素材」一次即可离线持久使用）
 *  2. 其次自动探测本地未入库目录 `/sdv-content/Farm.json`（已被 .gitignore 排除，本地开发预览零配置自动启用）
 *  3. 若两者均不存在，返回 null，页面自动回退到开源 LPC 农场引擎（保证公开 GitHub 仓库 0 版权文件泄漏）
 */
import { unzipSync } from 'fflate';
import { withBase } from '@/config/site';

export const SDV_TILE = 16;

export interface SdvTileSheetMeta {
  id: string;
  imageSource: string;
  sheetW: number;
  sheetH: number;
  tileW: number;
  tileH: number;
}

export interface SdvMapLayer {
  id: string;
  visible: boolean;
  w: number;
  h: number;
  /** [x, y, sheetIdx, tileIdx] */
  tiles: [number, number, number, number][];
  /** [x, y, intervalMs, [sheetIdx, tileIdx][]] */
  animTiles: [number, number, number, [number, number][]][];
}

export interface SdvFarmMapJson {
  id: string;
  desc: string;
  tileSheets: SdvTileSheetMeta[];
  layers: SdvMapLayer[];
}

export const SDV_IMAGE_PATHS = {
  spring_outdoors: 'spring_outdoorsTileSheet.png',
  summer_outdoors: 'summer_outdoorsTileSheet.png',
  fall_outdoors: 'fall_outdoorsTileSheet.png',
  winter_outdoors: 'winter_outdoorsTileSheet.png',
  spring_outdoors2: 'spring_outdoorsTileSheet2.png',
  summer_outdoors2: 'summer_outdoorsTileSheet2.png',
  fall_outdoors2: 'fall_outdoorsTileSheet2.png',
  winter_outdoors2: 'winter_outdoorsTileSheet2.png',
  spring_extra: 'spring_outdoorTileSheet_extra.png',
  summer_extra: 'summer_outdoorTileSheet_extra.png',
  fall_extra: 'fall_outdoorTileSheet_extra.png',
  winter_extra: 'winter_outdoorTileSheet_extra.png',

  houses: 'buildings/houses.png',
  greenhouse: 'buildings/Greenhouse.png',
  bigShed: 'buildings/Big Shed.png',
  shed: 'buildings/Shed.png',
  deluxeBarn: 'buildings/Deluxe Barn.png',
  deluxeCoop: 'buildings/Deluxe Coop.png',
  silo: 'buildings/Silo.png',
  junimoHut: 'buildings/Junimo Hut.png',
  earthObelisk: 'buildings/Earth Obelisk.png',
  waterObelisk: 'buildings/Water Obelisk.png',
  desertObelisk: 'buildings/Desert Obelisk.png',
  islandObelisk: 'buildings/Island Obelisk.png',
  mill: 'buildings/Mill.png',
  fishPond: 'buildings/Fish Pond.png',
  shippingBin: 'buildings/Shipping Bin.png',
  mailbox: 'buildings/Mailbox.png',
  stable: 'buildings/Stable.png',
  well: 'buildings/Well.png',

  flooring: 'terrain/Flooring.png',
  flooringWinter: 'terrain/Flooring_winter.png',
  hoeDirt: 'terrain/hoeDirt.png',
  hoeDirtSnow: 'terrain/hoeDirtSnow.png',
  grass: 'terrain/grass.png',
  mushroomTree: 'terrain/mushroom_tree.png',
  tree1_spring: 'terrain/tree1_spring.png',
  tree1_summer: 'terrain/tree1_summer.png',
  tree1_fall: 'terrain/tree1_fall.png',
  tree1_winter: 'terrain/tree1_winter.png',
  tree2_spring: 'terrain/tree2_spring.png',
  tree2_summer: 'terrain/tree2_summer.png',
  tree2_fall: 'terrain/tree2_fall.png',
  tree2_winter: 'terrain/tree2_winter.png',
  tree3_spring: 'terrain/tree3_spring.png',
  tree3_fall: 'terrain/tree3_fall.png',
  tree3_winter: 'terrain/tree3_winter.png',
  treeFern: 'terrain/tree1_greenRain.png',

  crops: 'tilesheets/crops.png',
  craftables: 'tilesheets/Craftables.png',
  furniture: 'tilesheets/furniture.png',
  furniture2: 'tilesheets/furniture_2.png',
  furniture3: 'tilesheets/furniture_3.png',
  wizardFurniture: 'tilesheets/wizard_furniture.png',
  junimoFurniture: 'tilesheets/junimo_furniture.png',
  fruitTrees: 'tilesheets/fruitTrees.png',
  bushes: 'tilesheets/bushes.png',
  objects: 'tilesheets/springobjects.png',

  fence1: 'loose/Fence1.png',
  fence2: 'loose/Fence2.png',
  fence5: 'loose/Fence5.png',
  cursors: 'loose/Cursors.png',

  pig: 'animals/Pig.png',
  sheep: 'animals/Sheep.png',
  whiteCow: 'animals/White Cow.png',
  brownCow: 'animals/Brown Cow.png',
  whiteChicken: 'animals/White Chicken.png',
  brownChicken: 'animals/Brown Chicken.png',
  duck: 'animals/Duck.png',
  dog: 'animals/dog.png',

  farmerMale: 'farmer/farmer_base.png',
  farmerGirl: 'farmer/farmer_girl_base.png',
  hairstyles: 'farmer/hairstyles.png',
  shirts: 'farmer/shirts.png',
  pants: 'farmer/pants.png',
  hats: 'farmer/hats.png',
} as const;

export type SdvImageKey = keyof typeof SDV_IMAGE_PATHS;

export interface SdvAssets {
  source: 'local-dir' | 'indexeddb';
  farmMap: SdvFarmMapJson;
  images: Record<SdvImageKey, HTMLImageElement>;
}

/* ==========================================================================
   IndexedDB 本地正版素材持久化（让公开 GitHub Pages 也能安全加载本地正版素材）
   ========================================================================== */

const DB_NAME = 'love-sdv-local-assets-v1';
const STORE_NAME = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll(): Promise<Map<string, Blob>> {
  const map = new Map<string, Blob>();
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const cur = store.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (c) {
          map.set(String(c.key), c.value as Blob);
          c.continue();
        } else {
          resolve();
        }
      };
      cur.onerror = () => reject(cur.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable in private mode
  }
  return map;
}

function buildWantedLookup(): Map<string, string> {
  const wanted = new Set<string>(['Farm.json', ...Object.values(SDV_IMAGE_PATHS)]);
  const wantedLower = new Map<string, string>();
  for (const w of wanted) wantedLower.set(w.toLowerCase(), w);
  return wantedLower;
}

/** 规范化并匹配导入路径：兼容根路径打包、sdv-content/ 前缀或任意外层文件夹名，并过滤 macOS 隐藏垃圾文件 */
function matchWantedPath(raw: string, wantedLower: Map<string, string>): string | null {
  const clean = raw.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean || clean.endsWith('/')) return null;

  const parts = clean.split('/').filter(Boolean);
  if (parts.some((p) => p === '__MACOSX' || p.startsWith('._'))) return null;

  const direct = wantedLower.get(clean.toLowerCase());
  if (direct) return direct;

  const sdvIdx = clean.toLowerCase().indexOf('sdv-content/');
  if (sdvIdx >= 0) {
    const after = clean.slice(sdvIdx + 'sdv-content/'.length);
    const hit = wantedLower.get(after.toLowerCase());
    if (hit) return hit;
  }

  for (let i = 1; i < parts.length; i += 1) {
    const candidate = parts.slice(i).join('/');
    const hit = wantedLower.get(candidate.toLowerCase());
    if (hit) return hit;
  }

  return null;
}

async function saveMatchedToIndexedDb(matched: Map<string, Blob>): Promise<number> {
  if (!matched.has('Farm.json')) {
    throw new Error('未找到 Farm.json，请确认压缩包或文件夹中包含完整的 sdv-content 内容');
  }

  const missing: string[] = [];
  for (const [k, rel] of Object.entries(SDV_IMAGE_PATHS) as [SdvImageKey, string][]) {
    if (matched.has(rel)) continue;
    if (k === 'farmerMale' && matched.has(SDV_IMAGE_PATHS.farmerGirl)) continue;
    missing.push(rel);
  }
  if (missing.length > 0) {
    const sample = missing.slice(0, 3).join('、');
    const suffix = missing.length > 3 ? ` 等 ${missing.length} 个文件` : '';
    throw new Error(`素材包不完整，缺少 ${sample}${suffix}`);
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const [k, blob] of matched.entries()) store.put(blob, k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  cachedAssetsPromise = null;
  return matched.size;
}

/** 从浏览器 <input type="file" webkitdirectory> 导入解包好的正版素材文件夹并存入 IndexedDB */
export async function importSdvFolderToIndexedDb(files: FileList): Promise<number> {
  const wantedLower = buildWantedLookup();
  const matched = new Map<string, Blob>();

  for (let i = 0; i < files.length; i += 1) {
    const f = files[i]!;
    const hit = matchWantedPath(f.webkitRelativePath || f.name, wantedLower);
    if (hit) matched.set(hit, f);
  }

  return saveMatchedToIndexedDb(matched);
}

/** 从本地 .zip 压缩包解压正版素材并存入 IndexedDB（电脑与手机浏览器通用，全程本地解压不上传服务器） */
export async function importSdvZipToIndexedDb(file: File): Promise<number> {
  const wantedLower = buildWantedLookup();
  let entries: Record<string, Uint8Array>;
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    entries = unzipSync(buf, {
      filter: (entry) => matchWantedPath(entry.name, wantedLower) !== null,
    });
  } catch {
    throw new Error('无法解析该压缩包，请确认选择的是标准 .zip 文件（不支持 .rar / .7z）');
  }

  const matched = new Map<string, Blob>();
  for (const [entryName, data] of Object.entries(entries)) {
    const hit = matchWantedPath(entryName, wantedLower);
    if (!hit) continue;
    const type = hit.endsWith('.json') ? 'application/json' : 'image/png';
    matched.set(hit, new Blob([new Uint8Array(data)], { type }));
  }

  return saveMatchedToIndexedDb(matched);
}

export async function clearSdvIndexedDb(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
  cachedAssetsPromise = null;
}

function loadImgUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load SDV image: ${url}`));
    img.src = url;
  });
}

let cachedAssetsPromise: Promise<SdvAssets | null> | null = null;

/** 尝试加载正版星露谷 1.6 解包资源（IndexedDB 优先，其次本地 /sdv-content/） */
export function tryLoadSdvAssets(): Promise<SdvAssets | null> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  cachedAssetsPromise = (async () => {
    // 1. 检查浏览器 IndexedDB 缓存
    const idbFiles = await idbGetAll();
    const idbFarm = idbFiles.get('Farm.json');
    if (idbFarm) {
      try {
        const farmMap = JSON.parse(await idbFarm.text()) as SdvFarmMapJson;
        const entries = Object.entries(SDV_IMAGE_PATHS) as [SdvImageKey, string][];
        const loadedPairs = await Promise.all(
          entries.map(async ([k, rel]) => {
            const blob = idbFiles.get(rel) ?? (k === 'farmerMale' ? idbFiles.get(SDV_IMAGE_PATHS.farmerGirl) : undefined);
            if (!blob) throw new Error(`Missing ${rel} in imported folder`);
            const url = URL.createObjectURL(blob);
            const img = await loadImgUrl(url);
            return [k, img] as const;
          })
        );
        return {
          source: 'indexeddb',
          farmMap,
          images: Object.fromEntries(loadedPairs) as Record<SdvImageKey, HTMLImageElement>,
        };
      } catch {
        // 如果缓存不完整，继续尝试本地目录
      }
    }

    // 2. 自动探测本地未入库的 /sdv-content/Farm.json
    try {
      const res = await fetch(withBase('/sdv-content/Farm.json'), { cache: 'no-store' });
      if (!res.ok) return null;
      const farmMap = (await res.json()) as SdvFarmMapJson;
      const entries = Object.entries(SDV_IMAGE_PATHS) as [SdvImageKey, string][];
      const loadedPairs = await Promise.all(
        entries.map(async ([k, rel]) => {
          const url = withBase(`/sdv-content/${encodeURI(rel)}`);
          const img = await loadImgUrl(url);
          return [k, img] as const;
        })
      );
      return {
        source: 'local-dir',
        farmMap,
        images: Object.fromEntries(loadedPairs) as Record<SdvImageKey, HTMLImageElement>,
      };
    } catch {
      return null;
    }
  })();

  return cachedAssetsPromise;
}

/**
 * LPC (Liberated Pixel Cup) 32×32 手绘像素图集异步加载器与四季调色缓存。
 * 所有素材均来自公开开源 CC-BY-SA / GPL / OGA-BY 协议包（见 public/tilesets/lpc/CREDITS.txt）。
 */
import { withBase } from '@/config/site';
import type { Season } from '@/lib/icons';

export const LPC_TILE = 32;

export const SHEET_FILES = {
  grass: 'grass.png',
  sand: 'sand.png',
  dirt: 'dirt.png',
  dirt2: 'dirt2.png',
  watergrass: 'watergrass.png',
  plowed: 'plowed_soil.png',
  tallgrass: 'tallgrass.png',
  wheat: 'wheat.png',
  reed: 'reed.png',
  fence: 'fence.png',
  fenceAlt: 'fence_alt.png',
  mountains: 'mountains.png',
  bridges: 'bridges.png',
  house: 'house.png',
  cottage: 'cottage.png',
  thatch: 'thatched-roof.png',
  windoors: 'windows-doors.png',
  farming: 'farming_fishing.png',
  plants: 'plants.png',
  signpost: 'signpost-outsidestuff.png',
  interior: 'interior.png',
  country: 'country.png',
  victoria: 'victoria.png',
  woodshop: 'woodshop.png',
  chests: 'chests.png',
  lights: 'castle_lightsources.png',
  barrel: 'barrel.png',
  buckets: 'buckets.png',
  rocks: 'rocks.png',
  rocksSnow: 'rocks-snow.png',
  treesGreen: 'trees-green.png',
  treesOrange: 'trees-orange.png',
  treesPale: 'trees-pale.png',
  treesDead: 'trees-dead.png',
  hero: 'hero.png',
  pig: 'pig_walk.png',
  cow: 'cow_walk.png',
  sheep: 'sheep_walk.png',
  chicken: 'chicken_walk.png',
  dog: 'shiba_dog.png',
} as const;

export type SheetKey = keyof typeof SHEET_FILES;
export type LpcSheets = Record<SheetKey, HTMLImageElement>;
export type SpriteSource = HTMLImageElement | HTMLCanvasElement;

export interface SeasonalSheets {
  grass: SpriteSource;
  sand: SpriteSource;
  dirt: SpriteSource;
  dirt2: SpriteSource;
  watergrass: SpriteSource;
  plowed: SpriteSource;
  tallgrass: SpriteSource;
  wheat: SpriteSource;
  reed: SpriteSource;
  mountains: SpriteSource;
  rocks: SpriteSource;
  treesPrimary: SpriteSource;
  treesAccent: SpriteSource;
  treesPine: SpriteSource;
}

let sheetsPromise: Promise<LpcSheets> | null = null;
const seasonalCache = new Map<Season, SeasonalSheets>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load tileset: ${url}`));
    img.src = url;
  });
}

export function loadLpcSheets(): Promise<LpcSheets> {
  if (sheetsPromise) return sheetsPromise;
  const entries = Object.entries(SHEET_FILES) as [SheetKey, string][];
  sheetsPromise = Promise.all(
    entries.map(async ([k, file]) => [k, await loadImage(withBase(`/tilesets/lpc/${file}`))] as const)
  ).then((pairs) => Object.fromEntries(pairs) as LpcSheets);
  return sheetsPromise;
}

/* ==========================================================================
   像素级四季色调重映射（保留所有手绘像素轮廓、明暗层次与纹理）
   ========================================================================== */

type PixelMapper = (r: number, g: number, b: number, a: number) => [number, number, number, number];

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function remapSheet(src: HTMLImageElement, fn: PixelMapper): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.naturalWidth || src.width;
  c.height = src.naturalHeight || src.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const imgData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]!;
    if (a < 8) continue;
    const [nr, ng, nb, na] = fn(d[i]!, d[i + 1]!, d[i + 2]!, a);
    d[i] = clamp(nr);
    d[i + 1] = clamp(ng);
    d[i + 2] = clamp(nb);
    d[i + 3] = clamp(na);
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

/** 将绿叶像素转换为春季樱花粉（保留棕色树干与暗部轮廓） */
const springBlossomMapper: PixelMapper = (r, g, b, a) => {
  // 绿叶判据：绿色明显占优且非纯灰黑轮廓
  if (g > r + 10 && g > b + 6 && g > 48) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // 柔美星露谷春樱粉紫渐变（暗部偏紫红，亮部偏柔粉白）
    const nr = 138 + lum * 138;
    const ng = 56 + lum * 145;
    const nb = 112 + lum * 135;
    return [nr, ng, nb, a];
  }
  return [r, g, b, a];
};

/** 春季草地提亮为清新温暖的星露谷嫩绿 */
const springGrassMapper: PixelMapper = (r, g, b, a) => {
  if (g > r + 4 && g > b + 4) {
    return [r * 1.18 + 14, g * 1.14 + 10, b * 0.88 + 4, a];
  }
  return [r, g, b, a];
};

/** 夏季草地更饱满鲜艳 */
const summerGrassMapper: PixelMapper = (r, g, b, a) => {
  if (g > r + 4 && g > b + 4) {
    return [r * 1.05 + 6, g * 1.16 + 8, b * 0.84, a];
  }
  return [r, g, b, a];
};

/** 暖金星露谷农场土地（沙地提暖，更像参考图的暖黄泥土地） */
const warmFarmEarthMapper: PixelMapper = (r, g, b, a) => [
  r * 1.03 + 4,
  g * 0.91,
  b * 0.64,
  a,
];

/** 秋季：绿草与水边草地转为星露谷金橙秋草，保留蓝水与棕色泥土 */
const fallGrassMapper: PixelMapper = (r, g, b, a) => {
  // 保留水像素（蓝色占优）
  if (b > r + 16 && b > g - 10) return [r * 0.96, g * 0.96, b * 1.02, a];
  if (g > r + 5 && g > b + 4) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return [145 + lum * 112, 86 + lum * 84, 24 + lum * 36, a];
  }
  return [r * 1.04, g * 0.94, b * 0.82, a];
};

/** 秋季紫红枫树（匹配参考图秋天的酒红/紫红大树） */
const fallPlumTreeMapper: PixelMapper = (r, g, b, a) => {
  if (g > r + 10 && g > b + 6 && g > 48) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return [102 + lum * 124, 22 + lum * 54, 68 + lum * 88, a];
  }
  return [r, g, b, a];
};

/** 冬季：草地与农田土地覆上柔白冰蓝积雪，水体转为深冬清冷蓝 */
const winterTerrainMapper: PixelMapper = (r, g, b, a) => {
  // 保留水体并调为清冽冬日冰蓝
  if (b > r + 20 && b > g - 6) {
    return [r * 0.85 + 14, g * 0.92 + 16, b * 1.06 + 18, a];
  }
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // 暗边保留淡蓝阴影，亮面转为纯白霜雪
  return [152 + lum * 110, 178 + lum * 86, 206 + lum * 56, a];
};

/** 冬季暖石路略带霜白 */
const winterCobbleMapper: PixelMapper = (r, g, b, a) => {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return [148 + lum * 84, 162 + lum * 78, 178 + lum * 70, a];
};

/** 冬季岩壁覆雪 */
const winterCliffMapper: PixelMapper = (r, g, b, a) => {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.44) {
    return [165 + lum * 90, 192 + lum * 68, 222 + lum * 38, a];
  }
  return [r * 0.78 + 30, g * 0.86 + 44, b * 1.08 + 68, a];
};

/** 冬季覆雪松树（青蓝针叶 + 亮部白雪） */
const winterPineMapper: PixelMapper = (r, g, b, a) => {
  if (g > r + 4 && g > 44) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum > 0.46) {
      return [205 + (lum - 0.46) * 95, 224 + (lum - 0.46) * 62, 245 + (lum - 0.46) * 20, a];
    }
    return [52 + lum * 92, 92 + lum * 124, 118 + lum * 138, a];
  }
  return [r, g, b, a];
};

/** 冬季冰蓝雪树 */
const winterSnowTreeMapper: PixelMapper = (r, g, b, a) => {
  if (g > r + 10 && g > b + 4 && g > 45) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return [130 + lum * 125, 168 + lum * 90, 212 + lum * 48, a];
  }
  return [r, g, b, a];
};

export function getSeasonalSheets(sheets: LpcSheets, season: Season): SeasonalSheets {
  const cached = seasonalCache.get(season);
  if (cached) return cached;

  let result: SeasonalSheets;
  if (season === 'spring') {
    result = {
      grass: remapSheet(sheets.grass, springGrassMapper),
      sand: remapSheet(sheets.sand, warmFarmEarthMapper),
      dirt: sheets.dirt,
      dirt2: sheets.dirt2,
      watergrass: remapSheet(sheets.watergrass, springGrassMapper),
      plowed: remapSheet(sheets.plowed, springGrassMapper),
      tallgrass: remapSheet(sheets.tallgrass, springGrassMapper),
      wheat: sheets.wheat,
      reed: sheets.reed,
      mountains: sheets.mountains,
      rocks: sheets.rocks,
      treesPrimary: sheets.treesGreen,
      treesAccent: remapSheet(sheets.treesGreen, springBlossomMapper),
      treesPine: sheets.treesGreen,
    };
  } else if (season === 'summer') {
    result = {
      grass: remapSheet(sheets.grass, summerGrassMapper),
      sand: remapSheet(sheets.sand, warmFarmEarthMapper),
      dirt: sheets.dirt,
      dirt2: sheets.dirt2,
      watergrass: remapSheet(sheets.watergrass, summerGrassMapper),
      plowed: remapSheet(sheets.plowed, summerGrassMapper),
      tallgrass: remapSheet(sheets.tallgrass, summerGrassMapper),
      wheat: sheets.wheat,
      reed: sheets.reed,
      mountains: sheets.mountains,
      rocks: sheets.rocks,
      treesPrimary: sheets.treesGreen,
      treesAccent: sheets.treesPale,
      treesPine: sheets.treesGreen,
    };
  } else if (season === 'fall') {
    result = {
      grass: remapSheet(sheets.grass, fallGrassMapper),
      sand: remapSheet(sheets.sand, (r, g, b, a) => [r * 0.96, g * 0.78, b * 0.52, a]),
      dirt: remapSheet(sheets.dirt, (r, g, b, a) => [r * 1.04, g * 0.92, b * 0.8, a]),
      dirt2: sheets.dirt2,
      watergrass: remapSheet(sheets.watergrass, fallGrassMapper),
      plowed: remapSheet(sheets.plowed, fallGrassMapper),
      tallgrass: remapSheet(sheets.tallgrass, fallGrassMapper),
      wheat: sheets.wheat,
      reed: remapSheet(sheets.reed, fallGrassMapper),
      mountains: remapSheet(sheets.mountains, (r, g, b, a) => [r * 1.06, g * 0.93, b * 0.84, a]),
      rocks: sheets.rocks,
      treesPrimary: sheets.treesOrange,
      treesAccent: remapSheet(sheets.treesGreen, fallPlumTreeMapper),
      treesPine: sheets.treesGreen,
    };
  } else {
    // winter
    result = {
      grass: remapSheet(sheets.grass, winterTerrainMapper),
      sand: remapSheet(sheets.sand, winterTerrainMapper),
      dirt: remapSheet(sheets.dirt, winterCobbleMapper),
      dirt2: remapSheet(sheets.dirt2, winterCobbleMapper),
      watergrass: remapSheet(sheets.watergrass, winterTerrainMapper),
      plowed: remapSheet(sheets.plowed, winterTerrainMapper),
      tallgrass: remapSheet(sheets.tallgrass, winterTerrainMapper),
      wheat: remapSheet(sheets.wheat, winterTerrainMapper),
      reed: remapSheet(sheets.reed, winterTerrainMapper),
      mountains: remapSheet(sheets.mountains, winterCliffMapper),
      rocks: sheets.rocksSnow,
      treesPrimary: sheets.treesDead,
      treesAccent: remapSheet(sheets.treesGreen, winterSnowTreeMapper),
      treesPine: remapSheet(sheets.treesPale, winterPineMapper),
    };
  }

  seasonalCache.set(season, result);
  return result;
}

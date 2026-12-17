/**
 * 100% 官方正版《星露谷物语》1.6 16×16 像素渲染管线：
 *  - 直接读取解包后的官方 Farm.json 全部视觉图层（Back / Buildings / Front / AlwaysFront / AlwaysFront2）与动态水面帧
 *  - 原版 16 邻域自动拼接 Flooring（圆石板道、暖木露台）、hoeDirt（翻耕灌溉田与冬雪田）、Fence1（木围栏）
 *  - 原版四季建筑、旋转风车扇叶、紫/蓝石砌鱼塘、四季祝尼魔小屋、四季果树/松橡枫/蘑菇树/绿雨蕨树、真实作物与巨型甜瓜
 *  - 原版组合农夫主角（单玩家：本体+挥臂+牛仔裤+上衣+染发，无其他 NPC）与原版 4 向动态动物
 */
import {
  defaultAppearance,
  getHairPreset,
  getHatPreset,
  getPantsPreset,
  getShirtPreset,
} from '@/lib/character-presets';
import type { Season } from '@/lib/icons';
import type { CharacterAppearance } from '@/types/love';
import type { Direction } from '../lpc/props';
import type { Landmark, LandmarkId } from '../world';
import {
  SDV_COLS,
  SDV_LANDMARKS,
  SDV_ROWS,
  sdvIdx,
  sdvInBounds,
  seasonIndex,
  type SdvAnimal,
  type SdvBuilding,
  type SdvBush,
  type SdvCraftable,
  type SdvCropTile,
  type SdvFurniture,
  type SdvGiantCrop,
  type SdvObjectProp,
  type SdvTree,
  type SdvWorldBlueprint,
} from './layout';
import { SDV_TILE, type SdvAssets, type SdvMapLayer } from './loader';

const T = SDV_TILE; // 16px

/** 原版 Stardew Flooring.cs / HoeDirt.cs 16 邻域映射表：(N?1)+(E?2)+(S?4)+(W?8) -> 4×4 格子序号 0..15 */
const DRAW_GUIDE_16 = [0, 12, 13, 9, 4, 8, 1, 5, 15, 11, 14, 10, 3, 7, 2, 6] as const;

/** 原版 Stardew Fence.cs 16 邻域映射表：(N?1)+(E?2)+(S?4)+(W?8) -> Fence1.png (3列×11行 of 16×32) 格号 */
const FENCE_GUIDE: readonly [number, number][] = [
  [2, 1], // 0: isolated post
  [0, 1], // 1: N
  [1, 3], // 2: E
  [0, 2], // 3: N+E
  [2, 1], // 4: S
  [0, 1], // 5: N+S
  [0, 0], // 6: S+E
  [0, 2], // 7: N+S+E
  [0, 3], // 8: W
  [2, 2], // 9: N+W
  [1, 1], // 10: E+W
  [1, 2], // 11: N+E+W
  [2, 0], // 12: S+W
  [2, 2], // 13: N+S+W
  [1, 2], // 14: S+E+W
  [1, 2], // 15: N+S+E+W
];

export interface BakedSeasonLayers {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  minimap: HTMLCanvasElement;
  backdropTile: HTMLCanvasElement;
}

function getSeasonTileSheetImg(
  assets: SdvAssets,
  season: Season,
  sheetIdx: number
): HTMLImageElement | null {
  const ts = assets.farmMap.tileSheets[sheetIdx];
  if (!ts) return null;
  const src = ts.imageSource.toLowerCase();
  if (src === 'paths') return null; // Paths 层是逻辑刷怪层，游戏内不绘制
  if (src.includes('extra')) {
    return assets.images[`${season}_extra`];
  }
  if (src.includes('sheet2')) {
    return assets.images[`${season}_outdoors2`];
  }
  return assets.images[`${season}_outdoors`];
}

function drawStaticMapLayer(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  season: Season,
  layer: SdvMapLayer | undefined
): void {
  if (!layer) return;
  for (let i = 0; i < layer.tiles.length; i += 1) {
    const [x, y, sheetIdx, tileIdx] = layer.tiles[i]!;
    const img = getSeasonTileSheetImg(assets, season, sheetIdx);
    if (!img) continue;
    const cols = Math.floor(img.width / T);
    const sx = (tileIdx % cols) * T;
    const sy = Math.floor(tileIdx / cols) * T;
    ctx.drawImage(img, sx, sy, T, T, x * T, y * T, T, T);
  }
}

/** 渲染动态水波/动画图块（Farm.json 的 animTiles） */
export function drawAnimatedMapTiles(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  season: Season,
  layerId: 'Back' | 'Buildings' | 'AlwaysFront',
  timeMs: number
): void {
  const layer = assets.farmMap.layers.find((l) => l.id === layerId);
  if (!layer || !layer.animTiles.length) return;
  for (let i = 0; i < layer.animTiles.length; i += 1) {
    const [x, y, interval, frames] = layer.animTiles[i]!;
    if (!frames.length) continue;
    const f = frames[Math.floor(Math.max(0, timeMs) / Math.max(80, interval)) % frames.length]!;
    const img = getSeasonTileSheetImg(assets, season, f[0]);
    if (!img) continue;
    const cols = Math.floor(img.width / T);
    const sx = (f[1] % cols) * T;
    const sy = Math.floor(f[1] / cols) * T;
    ctx.drawImage(img, sx, sy, T, T, x * T, y * T, T, T);
  }
}

/** 离屏烘焙官方 Farm.json 静态底层（含石板道、木地板露台、耕地）及前景树冠层 */
export function bakeSeasonLayers(
  assets: SdvAssets,
  bp: SdvWorldBlueprint,
  season: Season
): BakedSeasonLayers {
  const W = SDV_COLS * T;
  const H = SDV_ROWS * T;

  const back = document.createElement('canvas');
  back.width = W;
  back.height = H;
  const bctx = back.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;

  const layers = assets.farmMap.layers;
  const lBack = layers.find((l) => l.id === 'Back');
  const lBuildings = layers.find((l) => l.id === 'Buildings');
  const lFront = layers.find((l) => l.id === 'Front');
  const lAlways = layers.find((l) => l.id === 'AlwaysFront');
  const lAlways2 = layers.find((l) => l.id === 'AlwaysFront2');

  // 1. 绘制官方 Back 层与 Buildings 静态层（地皮、悬崖、爷爷神龛、洞穴、池塘边）
  drawStaticMapLayer(bctx, assets, season, lBack);

  // 采样 (1, 0) 位置的原版季节草地 16×16 像素块作为视口外无缝延展底纹（彻底消除全景两侧黑棕边！）
  const backdropTile = document.createElement('canvas');
  backdropTile.width = T;
  backdropTile.height = T;
  const btctx = backdropTile.getContext('2d')!;
  btctx.imageSmoothingEnabled = false;
  btctx.drawImage(back, T, 0, T, T, 0, 0, T, T);

  drawStaticMapLayer(bctx, assets, season, lBuildings);
  // 农舍后方 y=8..9 的矮木栏应位于农舍屋顶之后，直接绘制到 back 层
  if (lFront) {
    for (let i = 0; i < lFront.tiles.length; i += 1) {
      const [x, y, sheetIdx, tileIdx] = lFront.tiles[i]!;
      if (y >= 7 && y <= 10 && x >= 57 && x <= 68) {
        const img = getSeasonTileSheetImg(assets, season, sheetIdx);
        if (!img) continue;
        const cols = Math.floor(img.width / T);
        bctx.drawImage(img, (tileIdx % cols) * T, Math.floor(tileIdx / cols) * T, T, T, x * T, y * T, T, T);
      }
    }
  }

  // 2. 绘制原版 Flooring（冬季自动切换微霜地板 Flooring_winter.png）
  const flImg = season === 'winter' ? assets.images.flooringWinter : assets.images.flooring;
  for (let y = 0; y < SDV_ROWS; y += 1) {
    for (let x = 0; x < SDV_COLS; x += 1) {
      const f = bp.floor[sdvIdx(x, y)];
      if (!f) continue;

      if (f === 1) {
        // Stepping Stone Path（鹅卵圆石板小路，位于 Flooring.png 区块 (1,2) -> ox=64, oy=128）
        const v = (x * 7 + y * 13) % 16;
        const sc = v % 4;
        const sr = Math.floor(v / 4);
        bctx.drawImage(flImg, 64 + sc * T, 128 + sr * T, T, T, x * T, y * T, T, T);
      } else {
        // Wood Floor (ox=0, oy=0) 或 Rustic Plank Floor (ox=192, oy=128) 按 16 邻域自动拼接边框
        const ox = f === 2 ? 0 : 192;
        const oy = f === 2 ? 0 : 128;
        const same = (nx: number, ny: number) => sdvInBounds(nx, ny) && bp.floor[sdvIdx(nx, ny)] === f;
        const mask =
          (same(x, y - 1) ? 1 : 0) +
          (same(x + 1, y) ? 2 : 0) +
          (same(x, y + 1) ? 4 : 0) +
          (same(x - 1, y) ? 8 : 0);
        const cell = DRAW_GUIDE_16[mask]!;
        const sc = cell % 4;
        const sr = Math.floor(cell / 4);
        bctx.drawImage(flImg, ox + sc * T, oy + sr * T, T, T, x * T, y * T, T, T);
      }
    }
  }

  // 3. 绘制原版翻耕灌溉农田（hoeDirt.png / hoeDirtSnow.png，春夏秋显示深色已浇水湿润土 + 冬季淡蓝雪田）
  const dirtImg = season === 'winter' ? assets.images.hoeDirtSnow : assets.images.hoeDirt;
  const dirtOx = season === 'winter' ? 0 : 64; // 中间 4×4 为已灌溉湿润肥沃农田
  for (let y = 0; y < SDV_ROWS; y += 1) {
    for (let x = 0; x < SDV_COLS; x += 1) {
      if (!bp.hoeDirt[sdvIdx(x, y)]) continue;
      const same = (nx: number, ny: number) => sdvInBounds(nx, ny) && bp.hoeDirt[sdvIdx(nx, ny)] === 1;
      const mask =
        (same(x, y - 1) ? 1 : 0) +
        (same(x + 1, y) ? 2 : 0) +
        (same(x, y + 1) ? 4 : 0) +
        (same(x - 1, y) ? 8 : 0);
      const cell = DRAW_GUIDE_16[mask]!;
      const sc = cell % 4;
      const sr = Math.floor(cell / 4);
      // 先绘原版翻耕底土，春夏秋叠浓郁湿润灌溉深棕土（100% 对齐参考图浓郁深棕耕地！）
      bctx.drawImage(dirtImg, sc * T, sr * T, T, T, x * T, y * T, T, T);
      if (season !== 'winter') {
        bctx.globalAlpha = 0.88;
        bctx.drawImage(dirtImg, dirtOx + sc * T, sr * T, T, T, x * T, y * T, T, T);
        bctx.globalAlpha = 1;
      }
    }
  }

  // 4. 离屏烘焙 Front + AlwaysFront + AlwaysFront2 悬崖顶与边界林冠层（排除已置于农舍后的矮栏）
  const front = document.createElement('canvas');
  front.width = W;
  front.height = H;
  const fctx = front.getContext('2d')!;
  fctx.imageSmoothingEnabled = false;
  if (lFront) {
    for (let i = 0; i < lFront.tiles.length; i += 1) {
      const [x, y, sheetIdx, tileIdx] = lFront.tiles[i]!;
      if (y >= 7 && y <= 10 && x >= 57 && x <= 68) continue;
      const img = getSeasonTileSheetImg(assets, season, sheetIdx);
      if (!img) continue;
      const cols = Math.floor(img.width / T);
      fctx.drawImage(img, (tileIdx % cols) * T, Math.floor(tileIdx / cols) * T, T, T, x * T, y * T, T, T);
    }
  }
  drawStaticMapLayer(fctx, assets, season, lAlways);
  drawStaticMapLayer(fctx, assets, season, lAlways2);

  // 5. 生成高还原实时小地图缩略底图（包含地形 + 全部主要建筑与鱼塘 + 树林轮廓！）
  const miniWorld = document.createElement('canvas');
  miniWorld.width = W;
  miniWorld.height = H;
  const mwctx = miniWorld.getContext('2d')!;
  mwctx.imageSmoothingEnabled = false;
  mwctx.drawImage(back, 0, 0);
  for (const b of bp.buildings) {
    drawSdvBuilding(mwctx, assets, b, season, 0);
  }
  for (const t of bp.trees) {
    drawSdvTree(mwctx, assets, t, season);
  }
  mwctx.drawImage(front, 0, 0);

  const minimap = document.createElement('canvas');
  minimap.width = 180;
  minimap.height = 146;
  const mctx = minimap.getContext('2d')!;
  mctx.imageSmoothingEnabled = true;
  mctx.drawImage(miniWorld, 0, 0, minimap.width, minimap.height);

  return { back, front, minimap, backdropTile };
}

/* ==========================================================================
   原版建筑、树木、围栏、作物、工艺品、家具、动物与主角渲染函数
   ========================================================================== */

export function drawSdvBuilding(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  b: SdvBuilding,
  season: Season,
  time: number
): void {
  const dx = b.x * T;
  const bottomY = (b.y + b.h) * T;
  const imgs = assets.images;

  switch (b.kind) {
    case 'farmhouse':
      // Tier 3 满级农舍 (houses.png y=288..432, 160×144)
      ctx.drawImage(imgs.houses, 0, 288, 160, 144, dx, bottomY - 144, 160, 144);
      break;
    case 'greenhouse':
      // 已修复玻璃温室 (Greenhouse.png y=160..320, 112×160)
      ctx.drawImage(imgs.greenhouse, 0, 160, 112, 160, dx, bottomY - 160, 112, 160);
      break;
    case 'big-shed':
      ctx.drawImage(imgs.bigShed, 0, 0, 112, 128, dx, bottomY - 128, 112, 128);
      break;
    case 'shed':
      ctx.drawImage(imgs.shed, 0, 0, 112, 128, dx, bottomY - 128, 112, 128);
      break;
    case 'deluxe-barn':
      // 先在动物门洞内填暖暗阴影，再叠画原版红白谷仓本体 (112×112)
      ctx.fillStyle = '#251510';
      ctx.fillRect(dx + 64, bottomY - 34, 32, 32);
      ctx.drawImage(imgs.deluxeBarn, 0, 0, 112, 112, dx, bottomY - 112, 112, 112);
      break;
    case 'deluxe-coop':
      ctx.fillStyle = '#251510';
      ctx.fillRect(dx + 32, bottomY - 22, 18, 20);
      ctx.drawImage(imgs.deluxeCoop, 0, 0, 96, 112, dx, bottomY - 112, 96, 112);
      break;
    case 'silo':
      ctx.drawImage(imgs.silo, 0, 0, 48, 128, dx, bottomY - 128, 48, 128);
      break;
    case 'junimo-hut': {
      // 四季自动变色祝尼魔小屋 (春绿/夏翠/秋红/冬雪蓝)
      const sx = seasonIndex(season) * 48;
      ctx.drawImage(imgs.junimoHut, sx, 0, 48, 64, dx, bottomY - 64, 48, 64);
      break;
    }
    case 'earth-obelisk':
      ctx.drawImage(imgs.earthObelisk, 0, 0, 48, 128, dx, bottomY - 128, 48, 128);
      break;
    case 'water-obelisk':
      ctx.drawImage(imgs.waterObelisk, 0, 0, 48, 128, dx, bottomY - 128, 48, 128);
      break;
    case 'desert-obelisk':
      ctx.drawImage(imgs.desertObelisk, 0, 0, 48, 128, dx, bottomY - 128, 48, 128);
      break;
    case 'island-obelisk':
      ctx.drawImage(imgs.islandObelisk, 0, 0, 48, 128, dx, bottomY - 128, 48, 128);
      break;
    case 'well':
      ctx.drawImage(imgs.well, 0, 0, 48, 80, dx, bottomY - 80, 48, 80);
      break;
    case 'mill': {
      // 风车主体 + 10 帧旋转风车扇叶！
      ctx.drawImage(imgs.mill, 0, 0, 64, 128, dx, bottomY - 128, 64, 128);
      const frame = Math.floor(time * 9) % 10;
      const sx = 64 + (frame % 5) * 32;
      const sy = Math.floor(frame / 5) * 32;
      ctx.drawImage(imgs.mill, sx, sy, 32, 32, dx + 3, bottomY - 124, 32, 32);
      break;
    }
    case 'fish-pond':
    case 'slime-pond': {
      // 水色底层（碧蓝鱼塘 vs 紫神秘海参/史莱姆鱼塘）+ 原版水底明暗 + 动态气泡 + 原版石框
      const isPurple = b.kind === 'slime-pond';
      ctx.fillStyle = isPurple ? '#5c1f82' : season === 'winter' ? '#2c68a6' : '#3392d6';
      ctx.fillRect(dx + 6, bottomY - 74, 68, 66);
      // 叠加原版水底石影
      ctx.globalAlpha = 0.25;
      ctx.drawImage(imgs.fishPond, 0, 80, 80, 80, dx, bottomY - 80, 80, 80);
      ctx.globalAlpha = 1;
      // 动态水波与小鱼冒泡
      ctx.fillStyle = isPurple ? 'rgba(186, 108, 248, 0.55)' : 'rgba(155, 232, 255, 0.45)';
      const wave = Math.sin(time * 2.5 + b.x) * 4;
      ctx.fillRect(dx + 16 + wave, bottomY - 56, 20, 2);
      ctx.fillRect(dx + 34 - wave * 0.7, bottomY - 34, 16, 2);
      // 鱼塘原版石框 (Fish Pond.png 0,0,80,80) + 角落木桶
      ctx.drawImage(imgs.fishPond, 0, 0, 80, 80, dx, bottomY - 80, 80, 80);
      break;
    }
    case 'shipping-bin':
      ctx.drawImage(imgs.shippingBin, 0, 0, 32, 32, dx, bottomY - 32, 32, 32);
      break;
    case 'mailbox':
      ctx.drawImage(imgs.mailbox, 0, 0, 16, 32, dx, bottomY - 32, 16, 32);
      break;
    case 'stable':
      ctx.drawImage(imgs.stable, 0, 0, 64, 96, dx, bottomY - 96, 64, 96);
      break;
  }
}

/** 绘制原版四季灌木与茶树丛（bushes.png，随春夏秋冬自动换花色与雪芽） */
export function drawSdvBush(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  bush: SdvBush,
  season: Season
): void {
  const img = assets.images.bushes;
  const dx = bush.x * T;
  const dy = bush.y * T;

  if (bush.kind === 'tea') {
    // bushes.png 茶树丛：春夏秋翠绿满枝 (48,256 / 112,256 / 48,288)，冬季霜蓝芽 (112,288)
    const sx = season === 'winter' ? 112 : season === 'fall' ? 48 : 112;
    const sy = season === 'winter' ? 288 : season === 'fall' ? 288 : 256;
    ctx.drawImage(img, sx, sy, 16, 32, dx, dy - 16, 16, 32);
    return;
  }

  if (bush.kind === 'small') {
    // 16×32 四季小灌木 (y=224)：春(0/16), 夏(32/48), 秋(64/80), 冬(96/112)
    const sIdx = seasonIndex(season);
    const alt = (bush.x + bush.y) % 2;
    const sx = (sIdx * 2 + alt) * 16;
    ctx.drawImage(img, sx, 224, 16, 32, dx, dy - 16, 16, 32);
    return;
  }

  // medium 繁花灌木：春夏位于 y=96 尺寸为 32×32，秋冬位于 y=48 尺寸为 32×48（精准避免裁到下行大灌木！）
  if (season === 'spring') {
    ctx.drawImage(img, 32, 96, 32, 32, dx - 8, dy - 18, 32, 32);
  } else if (season === 'summer') {
    ctx.drawImage(img, 64, 96, 32, 32, dx - 8, dy - 18, 32, 32);
  } else if (season === 'fall') {
    ctx.drawImage(img, (bush.x % 2) * 32, 48, 32, 48, dx - 8, dy - 32, 32, 48);
  } else {
    ctx.drawImage(img, 64, 48, 32, 48, dx - 8, dy - 32, 32, 48);
  }
}

/** 绘制原版四季树木、樱花果树、巨型红蘑菇树与绿雨卷曲蕨树 */
export function drawSdvTree(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  t: SdvTree,
  season: Season
): void {
  const imgs = assets.images;
  const footX = t.x * T;
  const footY = (t.y + 1) * T;

  if (t.kind === 'cherry' || t.kind === 'apple' || t.kind === 'orange') {
    // fruitTrees.png: 48×80 每株，列 4=春, 5=夏, 6=秋, 7=冬；行 0=樱桃(粉樱!), 3=苹果, 4=橙子
    const row = t.kind === 'cherry' ? 0 : t.kind === 'apple' ? 3 : 4;
    const col = 4 + seasonIndex(season);
    ctx.drawImage(imgs.fruitTrees, col * 48, row * 80, 48, 80, footX - 16, footY - 80, 48, 80);
    return;
  }

  let sheet: HTMLImageElement;
  if (t.kind === 'mushroom') {
    sheet = imgs.mushroomTree;
  } else if (t.kind === 'fern') {
    sheet = season === 'winter' ? imgs.tree1_winter : imgs.treeFern;
  } else if (t.kind === 'oak') {
    sheet = imgs[`tree1_${season}`];
  } else if (t.kind === 'maple') {
    sheet = imgs[`tree2_${season}`];
  } else {
    // pine: tree3 无单独 summer 图，夏季复用 spring
    sheet = season === 'summer' ? imgs.tree3_spring : imgs[`tree3_${season}`];
  }

  // 先绘树桩根部 (32, 96, 16, 32)，再绘完整树冠与主干 (0, 0, 48, 96)
  if (t.kind === 'mushroom' && season === 'winter') {
    // 冬季蘑菇树自动休眠成标志性灰白蘑菇桩（100% 还原原版星露谷冬季！）
    ctx.drawImage(sheet, 32, 96, 16, 32, footX, footY - 32, 16, 32);
    return;
  }
  ctx.drawImage(sheet, 32, 96, 16, 32, footX, footY - 32, 16, 32);
  ctx.drawImage(sheet, 0, 0, 48, 96, footX - 16, footY - 96, 48, 96);
}

/** 绘制原版木围栏 (Fence1.png 16×32) */
export function drawSdvFence(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  bp: SdvWorldBlueprint,
  tx: number,
  ty: number
): void {
  const has = (x: number, y: number) => sdvInBounds(x, y) && bp.fence[sdvIdx(x, y)] > 0;
  const mask =
    (has(tx, ty - 1) ? 1 : 0) +
    (has(tx + 1, ty) ? 2 : 0) +
    (has(tx, ty + 1) ? 4 : 0) +
    (has(tx - 1, ty) ? 8 : 0);
  const [col, row] = FENCE_GUIDE[mask]!;
  ctx.drawImage(assets.images.fence1, col * 16, row * 32, 16, 32, tx * T, (ty - 1) * T, 16, 32);
}

/** 绘制原版四季农作物（crops.png 16×32）与巨型粉甜瓜（48×64） */
export function drawSdvCrop(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  crop: SdvCropTile,
  season: Season
): void {
  // 夏秋冬 (25..27, 20..22) 位置长出巨型粉甜瓜，跳过普通作物
  if (season !== 'spring' && crop.x >= 25 && crop.x <= 27 && crop.y >= 20 && crop.y <= 22) return;
  const coords =
    season === 'spring'
      ? crop.spring
      : season === 'summer'
        ? crop.summer
        : season === 'fall'
          ? crop.fall
          : (crop.winter ?? null);
  if (!coords) return;
  const [sx, sy] = coords;
  ctx.drawImage(assets.images.crops, sx, sy, 16, 32, crop.x * T, (crop.y - 1) * T, 16, 32);
}

export function drawSdvGiantCrop(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  gc: SdvGiantCrop,
  season: Season
): void {
  if (season === 'spring') return; // 参考图中巨型粉甜瓜自夏季结出并保留至秋冬！
  // crops.png 巨型作物位于 y = 512..576：花椰菜 x=112, 粉甜瓜 x=160, 南瓜 x=208 (均 48×64)
  const sx = gc.kind === 'cauliflower' ? 112 : gc.kind === 'melon' ? 160 : 208;
  ctx.drawImage(assets.images.crops, sx, 512, 48, 64, gc.x * T, (gc.y - 1) * T, 48, 64);
}

/** 绘制原版草丛（严格复刻 Stardew Grass.cs 的每格 4 簇浓密错落丛生，春/夏/秋/冬自动换色） */
export function drawSdvGrassTuft(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  tx: number,
  ty: number,
  season: Season,
  time: number
): void {
  const row = season === 'spring' ? 0 : season === 'summer' ? 1 : season === 'fall' ? 2 : 4;
  const sway = Math.sin(time * 2.3 + tx * 0.65 + ty * 0.45) * 1.0;
  const h = (tx * 31 + ty * 17) >>> 0;
  const offs: [number, number][] = [
    [-4, -8],
    [4, -7],
    [-3, -2],
    [5, -1],
  ];
  for (let k = 0; k < 4; k += 1) {
    const v = (h + k * 5) % 3;
    const [ox, oy] = offs[k]!;
    const s = k < 2 ? sway : -sway * 0.6;
    ctx.drawImage(assets.images.grass, v * 15, row * 20, 15, 20, tx * T + ox + s, ty * T + oy, 15, 20);
  }
}

/** 绘制原版工艺品 (Craftables.png 16×32，每行 8 个，完整支持春夏秋冬四季换装！) */
export function drawSdvCraftable(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  c: SdvCraftable,
  season: Season
): void {
  const id =
    season === 'winter' && c.winterId !== undefined
      ? c.winterId
      : season === 'fall' && c.fallId !== undefined
        ? c.fallId
        : season === 'summer' && c.summerId !== undefined
          ? c.summerId
          : c.id;
  const col = id % 8;
  const row = Math.floor(id / 8);
  ctx.drawImage(assets.images.craftables, col * 16, row * 32, 16, 32, c.x * T, (c.y - 1) * T, 16, 32);
}

/** 绘制原版地面小物品 (springobjects.png 16×16，每行 24 个，如铱制洒水器 #645、黑松露 #430) */
export function drawSdvObject(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  o: SdvObjectProp,
  season: Season
): void {
  if (o.id === 430 && season === 'winter') return; // 冬天不长松露
  const col = o.id % 24;
  const row = Math.floor(o.id / 24);
  ctx.drawImage(assets.images.objects, col * 16, row * 16, 16, 16, o.x * T, o.y * T, 16, 16);
}

/** 绘制原版家具 (furniture / furniture_2 / furniture_3 等 16×16 网格索引) */
export function drawSdvFurniture(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  f: SdvFurniture
): void {
  const img = assets.images[f.sheet];
  const cols = Math.floor(img.width / 16);
  const sx = (f.id % cols) * 16;
  const sy = Math.floor(f.id / cols) * 16;
  ctx.drawImage(img, sx, sy, f.w * 16, f.h * 16, f.x * T, f.y * T, f.w * 16, f.h * 16);
}

/** 绘制原版动态 4 向农场动物（猪、奶牛、绵羊、鸡、鸭、农场小狗） */
export function drawSdvAnimal(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  a: SdvAnimal
): void {
  const img = assets.images[a.kind];
  const moving = Math.abs(a.vx) > 0.01 || Math.abs(a.vy) > 0.01;
  const frame = moving ? Math.floor(a.phase * 6) % 4 : 0;

  const isSmall = a.kind === 'whiteChicken' || a.kind === 'brownChicken' || a.kind === 'duck';
  const cw = isSmall ? 16 : 32;
  const ch = isSmall ? 16 : 32;

  let row = 0;
  let flipX = false;
  if (a.kind === 'dog') {
    row = a.dir === 'down' ? 0 : a.dir === 'right' ? 1 : a.dir === 'up' ? 2 : 3;
    if (!moving) row = 4; // 停下时欢快坐姿摇尾巴
  } else {
    if (a.dir === 'down') row = 0;
    else if (a.dir === 'right') row = 1;
    else if (a.dir === 'up') row = 2;
    else {
      row = 1;
      flipX = true;
    }
  }

  const px = Math.round(a.x * T);
  const py = Math.round(a.y * T);

  ctx.save();
  if (flipX) {
    ctx.translate(px, py);
    ctx.scale(-1, 1);
    ctx.drawImage(img, frame * cw, row * ch, cw, ch, -cw / 2, -ch + 4, cw, ch);
  } else {
    ctx.drawImage(img, frame * cw, row * ch, cw, ch, px - cw / 2, py - ch + 4, cw, ch);
  }
  ctx.restore();
}

/* ==========================================================================
   原版双人农夫主角合成器（男/女骨架 + 自定义发型发色 + 28 款上衣联动袖色 + 8 款裤裙 + 18 款头饰）
   ========================================================================== */

const tintedHairCache = new Map<string, HTMLCanvasElement>();
const tintedPantsCache = new Map<string, HTMLCanvasElement>();
const recoloredArmsCache = new Map<string, HTMLCanvasElement>();

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tintRegion(
  src: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  color: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, sw, sh);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function getTintedHair(assets: SdvAssets, color: string): HTMLCanvasElement {
  let cached = tintedHairCache.get(color);
  if (!cached) {
    cached = tintRegion(assets.images.hairstyles, 0, 0, assets.images.hairstyles.width, assets.images.hairstyles.height, color);
    tintedHairCache.set(color, cached);
  }
  return cached;
}

/** 按 (体型 | 裤裙样式 | 染色) 仅裁剪并着色 96×96 行走区，极速零卡顿且支持全部长裤/短裤/长裙/百褶裙！ */
function getTintedPantsBlock(
  assets: SdvAssets,
  body: 'male' | 'female',
  styleIndex: number,
  color: string
): HTMLCanvasElement {
  const key = `${body}|${styleIndex}|${color}`;
  let cached = tintedPantsCache.get(key);
  if (!cached) {
    const styleCol = styleIndex % 10;
    const styleRow = Math.floor(styleIndex / 10);
    const genderOx = body === 'female' ? 96 : 0;
    cached = tintRegion(
      assets.images.pants,
      styleCol * 192 + genderOx,
      styleRow * 688,
      96,
      96,
      color
    );
    tintedPantsCache.set(key, cached);
  }
  return cached;
}

/** 复刻原版 FarmerRenderer.cs 的袖子自动换色：将农夫手臂占位红棕三阶像素实时重绘为当前上衣主色！ */
function getRecoloredArms(
  assets: SdvAssets,
  body: 'male' | 'female',
  swatchHex: string
): HTMLCanvasElement {
  const key = `${body}|${swatchHex}`;
  let cached = recoloredArmsCache.get(key);
  if (cached) return cached;

  const base = body === 'male' ? assets.images.farmerMale : assets.images.farmerGirl;
  const c = document.createElement('canvas');
  c.width = 48; // cols 6, 7, 8 (站立/左步/右步) × 16px
  c.height = 96; // rows 0, 1, 2 (下/右左/上) × 32px
  const g = c.getContext('2d')!;
  g.drawImage(base, 6 * 16, 0, 48, 96, 0, 0, 48, 96);

  const imgData = g.getImageData(0, 0, 48, 96);
  const d = imgData.data;
  const [sr, sg, sb] = parseHexColor(swatchHex);

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! === 0) continue;
    const r = d[i]!;
    const gv = d[i + 1]!;
    const b = d[i + 2]!;
    // 原版 farmer_base 手臂袖子 3 阶占位色：亮(142,31,12)、中(112,23,24)、暗(74,12,6)
    if (r === 142 && gv === 31 && b === 12) {
      d[i] = sr;
      d[i + 1] = sg;
      d[i + 2] = sb;
    } else if (r === 112 && gv === 23 && b === 24) {
      d[i] = Math.round(sr * 0.78);
      d[i + 1] = Math.round(sg * 0.78);
      d[i + 2] = Math.round(sb * 0.78);
    } else if (r === 74 && gv === 12 && b === 6) {
      d[i] = Math.round(sr * 0.52);
      d[i + 1] = Math.round(sg * 0.52);
      d[i + 2] = Math.round(sb * 0.52);
    }
  }
  g.putImageData(imgData, 0, 0);
  recoloredArmsCache.set(key, c);
  return c;
}

export function drawSdvFarmer(
  ctx: CanvasRenderingContext2D,
  assets: SdvAssets,
  worldX: number,
  worldY: number,
  dir: Direction,
  walkPhase: number,
  moving: boolean,
  appearance: CharacterAppearance = defaultAppearance('p2'),
  meta?: { label?: string; isActive?: boolean; online?: boolean }
): void {
  const hairPreset = getHairPreset(appearance.hairStyle);
  const shirtPreset = getShirtPreset(appearance.shirtId);
  const pantsPreset = getPantsPreset(appearance.pantsStyle ?? 0);
  const hatPreset = getHatPreset(appearance.hatId ?? 0);

  const hairSheet = getTintedHair(assets, appearance.hairColor);
  const pantsBlock = getTintedPantsBlock(assets, appearance.body, pantsPreset.styleIndex, appearance.pantsColor);
  const base = appearance.body === 'male' ? assets.images.farmerMale : assets.images.farmerGirl;
  const armsSheet = getRecoloredArms(assets, appearance.body, shirtPreset.swatch);
  const shirts = assets.images.shirts;

  // 行走 4 帧循环：0(站立) -> 1(左步) -> 0 -> 2(右步)
  const stepCycle = [0, 1, 0, 2];
  const col = moving ? stepCycle[Math.floor(walkPhase) % 4]! : 0;
  const bob = moving && col !== 0 ? -1 : 0;

  let row = 0;
  let flipX = false;
  let hairRow = 0; // 0=Down, 1=Right, 2=Up
  let shirtRow = 0; // 0=Down, 1=Right, 2=Left, 3=Up
  let hatDirRow = 0; // 0=Down, 1=Right, 2=Left, 3=Up

  if (dir === 'down') {
    row = 0;
    hairRow = 0;
    shirtRow = 0;
    hatDirRow = 0;
  } else if (dir === 'right') {
    row = 1;
    hairRow = 1;
    shirtRow = 1;
    hatDirRow = 1;
  } else if (dir === 'left') {
    row = 1;
    flipX = true;
    hairRow = 1;
    shirtRow = 1;
    hatDirRow = 1;
  } else {
    row = 2;
    hairRow = 2;
    shirtRow = 3;
    hatDirRow = 3;
  }

  // 柔和落地阴影
  ctx.fillStyle = 'rgba(20, 12, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(worldX, worldY - 1, 6.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(Math.round(worldX), Math.round(worldY));
  if (flipX) ctx.scale(-1, 1);

  const ox = -8;
  const oy = -30;
  const femaleShift = appearance.body === 'female' ? 1 : 0;
  const shirtSx = (shirtPreset.shirtIndex % 16) * 8;
  const shirtSy = Math.floor(shirtPreset.shirtIndex / 16) * 32 + shirtRow * 8;

  // 1. 农夫身体底图 (16×32)
  ctx.drawImage(base, col * 16, row * 32, 16, 32, ox, oy, 16, 32);
  // 2. 裤子 / 短裤 / 长裙 / 百褶裙叠加 (pants.png 对应样式)
  ctx.drawImage(pantsBlock, col * 16, row * 32, 16, 32, ox, oy, 16, 32);
  // 3. 上衣叠加 (shirts.png 8×8)
  ctx.drawImage(shirts, shirtSx, shirtSy, 8, 8, ox + 4, oy + 15 + femaleShift + bob, 8, 8);
  // 4. 染发叠加 (hairstyles.png 16×32)
  ctx.drawImage(
    hairSheet,
    hairPreset.col * 16,
    (hairPreset.baseRow + hairRow) * 32,
    16,
    32,
    ox,
    oy + femaleShift + bob,
    16,
    32
  );
  // 5. 帽子 / 发饰叠加 (hats.png 20×20)
  if (hatPreset.hatIndex >= 0 && assets.images.hats) {
    const hatCol = hatPreset.hatIndex % 12;
    const hatRow = Math.floor(hatPreset.hatIndex / 12);
    ctx.drawImage(
      assets.images.hats,
      hatCol * 20,
      hatRow * 80 + hatDirRow * 20,
      20,
      20,
      ox - 2,
      oy - 3 + femaleShift + bob,
      20,
      20
    );
  }
  // 6. 与上衣联动换色的农夫摆动手臂前景叠加
  ctx.drawImage(armsSheet, col * 16, row * 32, 16, 32, ox, oy, 16, 32);

  ctx.restore();

  // 头顶精致像素名牌（带在线小绿点或主控标识）
  if (meta?.label) {
    ctx.save();
    ctx.font = '7px "Fusion Pixel", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = meta.label;
    const dotPad = meta.online ? 6 : 0;
    const tw = ctx.measureText(text).width;
    const pw = Math.ceil(tw + 7 + dotPad);
    const ph = 10;
    const bx = Math.round(worldX - pw / 2);
    const by = Math.round(worldY - 41);

    ctx.fillStyle = meta.isActive ? 'rgba(255, 245, 204, 0.94)' : 'rgba(255, 238, 244, 0.92)';
    ctx.fillRect(bx, by, pw, ph);
    ctx.strokeStyle = meta.isActive ? '#7c3f16' : '#b83c66';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bx, by, pw, ph);

    if (meta.online) {
      ctx.fillStyle = '#2dc653';
      ctx.beginPath();
      ctx.arc(bx + 4.5, by + ph / 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = meta.isActive ? '#3b1908' : '#7a1939';
    ctx.fillText(text, Math.round(worldX + dotPad / 2), by + ph / 2 + 0.5);
    ctx.restore();
  }
}

/** 爷爷神龛标志性的 4 簇跳动星露谷幽蓝烛火 */
export function drawShrineFlames(ctx: CanvasRenderingContext2D, time: number): void {
  const flames = [
    [7.25 * T, 6.55 * T],
    [7.95 * T, 6.05 * T],
    [10.05 * T, 6.05 * T],
    [10.75 * T, 6.55 * T],
  ];
  for (let i = 0; i < flames.length; i += 1) {
    const [fx, fy] = flames[i]!;
    const bob = Math.sin(time * 7.5 + i * 1.6) * 1.1;
    const grd = ctx.createRadialGradient(fx, fy + bob, 1, fx, fy + bob, 9);
    grd.addColorStop(0, 'rgba(200, 250, 255, 0.95)');
    grd.addColorStop(0.5, 'rgba(72, 200, 255, 0.55)');
    grd.addColorStop(1, 'rgba(72, 200, 255, 0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(fx, fy + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ebffff';
    ctx.fillRect(Math.round(fx - 1), Math.round(fy + bob - 3), 2, 4);
  }
}

interface SpriteHitMask {
  dx: number;
  dy: number;
  w: number;
  h: number;
  mask: Uint8Array | null;
}

function buildSpriteAlphaMask(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  alphaThreshold = 128
): Uint8Array | null {
  try {
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const data = g.getImageData(0, 0, sw, sh).data;
    const mask = new Uint8Array(sw * sh);
    for (let i = 0; i < mask.length; i += 1) {
      mask[i] = data[i * 4 + 3]! >= alphaThreshold ? 1 : 0;
    }
    return mask;
  } catch {
    return null;
  }
}

/**
 * 构建精确到建筑图像非透明像素的功能建筑点击/悬停检测器：
 *  - 独立精灵建筑（农舍/温室/红顶大木屋/祝尼魔小屋）严格校验原图 alpha >= 128（过滤透明天空与淡落地阴影）
 *  - 地图块/庭院建筑（爷爷的神龛/书香花园）严格限定在其图像矩形 bounds 内
 */
export function createSdvLandmarkHitTester(
  assets: SdvAssets
): (wx: number, wy: number) => Landmark | null {
  const imgs = assets.images;
  const spriteMasks = new Map<LandmarkId, SpriteHitMask>([
    [
      'home',
      {
        dx: 58 * T,
        dy: 7 * T,
        w: 160,
        h: 144,
        mask: buildSpriteAlphaMask(imgs.houses, 0, 288, 160, 144),
      },
    ],
    [
      'gallery',
      {
        dx: 25 * T,
        dy: 6 * T,
        w: 112,
        h: 160,
        mask: buildSpriteAlphaMask(imgs.greenhouse, 0, 160, 112, 160),
      },
    ],
    [
      'anniversaries',
      {
        dx: 64 * T,
        dy: 16 * T,
        w: 112,
        h: 128,
        mask: buildSpriteAlphaMask(imgs.bigShed, 0, 0, 112, 128),
      },
    ],
    [
      'wishlist',
      {
        dx: 41 * T,
        dy: 23 * T,
        w: 48,
        h: 64,
        mask: buildSpriteAlphaMask(imgs.junimoHut, 0, 0, 48, 64),
      },
    ],
  ]);

  return (wx: number, wy: number): Landmark | null => {
    for (const lm of SDV_LANDMARKS) {
      const sp = spriteMasks.get(lm.id);
      if (sp?.mask) {
        const lx = Math.floor(wx - sp.dx);
        const ly = Math.floor(wy - sp.dy);
        if (lx >= 0 && lx < sp.w && ly >= 0 && ly < sp.h && sp.mask[ly * sp.w + lx] === 1) {
          return lm;
        }
        continue;
      }
      const { x, y, w, h } = lm.bounds;
      if (wx >= x * T && wx < (x + w) * T && wy >= y * T && wy < (y + h) * T) {
        return lm;
      }
    }
    return null;
  };
}

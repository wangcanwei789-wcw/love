/**
 * 58 × 46（1856 × 1472 原生像素，32×32 手绘 LPC 图块）四季星露谷风格完整农场蓝图：
 * - 北部雕塑感岩壁、天然洞穴、通往后山的石路山口
 * - 6 大核心功能建筑分散在地图不同角落（温馨农舍 / 玻璃温室 / 爷爷的神龛露台 / 书香书屋 / 农庄大木屋公告栏 / 丰收茅草愿望屋）
 * - 4 座景观池塘（含拱形木桥、栈桥码头、漂浮木船、游鱼与水边芦苇）
 * - 5 块手绘多作物农田与金色麦田 + 稻草人 + 木栅栏围合
 * - 西南 & 东南双畜牧区（红砖大谷仓、鸡舍、动态漫步的粉猪、奶牛、绵羊、母鸡）+ 农舍院落柴犬
 * - 地图中仅保留单个玩家角色（不额外添加其他人物 NPC）
 */
import type { IconName } from '@/lib/icons';
import type { BuildingPlacement, TreeSpriteKind } from './lpc/buildings';
import type { AnimalInstance, CropKind, PropPlacement } from './lpc/props';
import { LPC_TILE } from './lpc/loader';

export const MAP_COLS = 58;
export const MAP_ROWS = 46;
export const TILE_PX = LPC_TILE; // 32px native hand-drawn LPC tiles

export type LandmarkId =
  | 'home'
  | 'diary'
  | 'gallery'
  | 'timeline'
  | 'anniversaries'
  | 'wishlist';

export interface TilePoint {
  x: number;
  y: number;
}

export interface Landmark {
  id: LandmarkId;
  name: string;
  subtitle: string;
  icon: IconName;
  bounds: { x: number; y: number; w: number; h: number };
  solid: { x: number; y: number; w: number; h: number };
  interactTile: TilePoint;
  interactCenter: { x: number; y: number };
  interactRadius: number;
  route: string;
}

export interface TreeInstance {
  x: number;
  y: number;
  kind: TreeSpriteKind;
  solid?: boolean;
}

export interface CropInstance {
  x: number;
  y: number;
  kind: CropKind;
}

/** 北部岩壁、山口与洞穴位置 */
export const CLIFF_ROW = 3;
export const NORTH_PASS_COL = 28; // 3 格宽 (28..30)
export const CAVE_COL = 24; // 2 格宽 (24..25)

/** 两位玩家出生点：温馨农舍门前宽敞的石板大道左右两侧 */
export const PLAYER_SPAWN_P1: TilePoint = { x: 42, y: 11 };
export const PLAYER_SPAWN_P2: TilePoint = { x: 44, y: 11 };
export const PLAYER_SPAWN: TilePoint = PLAYER_SPAWN_P1;

/** 6 大核心功能建筑分散在完整农场 6 个方位 */
export const LANDMARKS: Landmark[] = [
  {
    id: 'home',
    name: '温馨农舍',
    subtitle: '恋爱天数 · 好感度',
    icon: 'house',
    bounds: { x: 40, y: 5, w: 7, h: 5 },
    solid: { x: 40, y: 6, w: 7, h: 4 },
    interactTile: { x: 43, y: 10 },
    interactCenter: { x: 43.5, y: 9.8 },
    interactRadius: 2.8,
    route: '/',
  },
  {
    id: 'timeline',
    name: '爷爷的神龛',
    subtitle: '我们的时间线',
    icon: 'sign',
    bounds: { x: 4, y: 5, w: 6, h: 5 },
    solid: { x: 4, y: 5, w: 6, h: 4 },
    interactTile: { x: 7, y: 10 },
    interactCenter: { x: 7.0, y: 9.4 },
    interactRadius: 2.8,
    route: '/timeline',
  },
  {
    id: 'gallery',
    name: '玻璃温室',
    subtitle: '相册 · 照片墙',
    icon: 'frame',
    bounds: { x: 17, y: 5, w: 5, h: 5 },
    solid: { x: 17, y: 6, w: 5, h: 4 },
    interactTile: { x: 19, y: 10 },
    interactCenter: { x: 19.5, y: 9.8 },
    interactRadius: 2.7,
    route: '/gallery',
  },
  {
    id: 'diary',
    name: '书香花园',
    subtitle: '日记信箱',
    icon: 'letter',
    bounds: { x: 5, y: 16, w: 5, h: 5 },
    solid: { x: 5, y: 17, w: 5, h: 4 },
    interactTile: { x: 7, y: 21 },
    interactCenter: { x: 7.5, y: 20.6 },
    interactRadius: 2.7,
    route: '/diary',
  },
  {
    id: 'anniversaries',
    name: '农庄大木屋',
    subtitle: '纪念日日历',
    icon: 'calendar',
    bounds: { x: 46, y: 13, w: 6, h: 5 },
    solid: { x: 46, y: 14, w: 6, h: 4 },
    interactTile: { x: 48, y: 18 },
    interactCenter: { x: 48.5, y: 17.8 },
    interactRadius: 2.8,
    route: '/anniversaries',
  },
  {
    id: 'wishlist',
    name: '丰收茅草屋',
    subtitle: '愿望清单 · 收集包',
    icon: 'scroll',
    bounds: { x: 23, y: 19, w: 4, h: 4 },
    solid: { x: 23, y: 20, w: 4, h: 3 },
    interactTile: { x: 25, y: 23 },
    interactCenter: { x: 25.0, y: 22.8 },
    interactRadius: 2.6,
    route: '/wishlist',
  },
];

/** 全部建筑（6 座功能建筑 + 5 座生活/畜牧建筑） */
export const BUILDINGS: BuildingPlacement[] = [
  // 6 座功能建筑
  {
    kind: 'farmhouse',
    x: 40,
    y: 5,
    w: 7,
    h: 5,
    solid: { x: 40, y: 6, w: 7, h: 4 },
    chimney: { x: 45.8, y: 4.55 },
  },
  {
    kind: 'shrine-terrace',
    x: 4,
    y: 5,
    w: 6,
    h: 5,
    solid: { x: 4, y: 5, w: 6, h: 4 },
  },
  {
    kind: 'greenhouse',
    x: 17,
    y: 5,
    w: 5,
    h: 5,
    solid: { x: 17, y: 6, w: 5, h: 4 },
  },
  {
    kind: 'library-cottage',
    x: 5,
    y: 16,
    w: 5,
    h: 5,
    solid: { x: 5, y: 17, w: 5, h: 4 },
  },
  {
    kind: 'calendar-cabin',
    x: 46,
    y: 13,
    w: 6,
    h: 5,
    solid: { x: 46, y: 14, w: 6, h: 4 },
  },
  {
    kind: 'wishing-hut',
    x: 23,
    y: 19,
    w: 4,
    h: 4,
    solid: { x: 23, y: 20, w: 4, h: 3 },
  },

  // 装饰畜牧与生活建筑（参考图经典红顶谷仓、鸡舍、储物屋、果蔬摊）
  {
    kind: 'market-stall',
    x: 5,
    y: 25,
    w: 3,
    h: 3,
    solid: { x: 5, y: 26, w: 3, h: 2 },
  },
  {
    kind: 'barn',
    x: 4,
    y: 31,
    w: 5,
    h: 4,
    solid: { x: 4, y: 32, w: 5, h: 3 },
  },
  {
    kind: 'coop',
    x: 10,
    y: 31,
    w: 4,
    h: 4,
    solid: { x: 10, y: 32, w: 4, h: 3 },
  },
  {
    kind: 'barn',
    x: 40,
    y: 27,
    w: 5,
    h: 4,
    solid: { x: 40, y: 28, w: 5, h: 3 },
  },
  {
    kind: 'barn',
    x: 47,
    y: 29,
    w: 5,
    h: 4,
    solid: { x: 47, y: 30, w: 5, h: 3 },
  },
  {
    kind: 'shed',
    x: 49,
    y: 6,
    w: 4,
    h: 4,
    solid: { x: 49, y: 7, w: 4, h: 3 },
  },
];

export interface WorldData {
  /** 暖金农场庭院土地掩码（sand.png 自动拼接） */
  earth: Uint8Array;
  /** 暖石板农场大道掩码（dirt.png 自动拼接） */
  road: Uint8Array;
  /** 深色石砖庭院点缀掩码（dirt2.png） */
  plaza: Uint8Array;
  /** 池塘水体掩码（watergrass.png 自动拼接） */
  water: Uint8Array;
  /** 翻耕农田掩码（plowed_soil.png 自动拼接） */
  plowed: Uint8Array;
  /** 茂密牧场高草掩码（tallgrass.png 自动拼接） */
  tallgrass: Uint8Array;
  /** 金色麦田掩码（wheat.png 自动拼接） */
  wheat: Uint8Array;
  /** 木围栏类型：0 无，1 农场横木栏(fence.png)，2 尖顶木栅栏(fence_alt.png) */
  fence: Uint8Array;
  /** 可行走性掩码：1 可通行，0 阻挡 */
  walkable: Uint8Array;
  trees: TreeInstance[];
  crops: CropInstance[];
  props: PropPlacement[];
}

export function idx(x: number, y: number): number {
  return y * MAP_COLS + x;
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_COLS && y < MAP_ROWS;
}

function fillRectMask(arr: Uint8Array, x: number, y: number, w: number, h: number, val = 1): void {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      if (inBounds(xx, yy)) arr[idx(xx, yy)] = val;
    }
  }
}

function fillEllipseMask(
  arr: Uint8Array,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  val = 1
): void {
  const x0 = Math.floor(cx - rx - 1);
  const x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1);
  const y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!inBounds(x, y)) continue;
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) arr[idx(x, y)] = val;
    }
  }
}

function drawFenceBox(
  fence: Uint8Array,
  x: number,
  y: number,
  w: number,
  h: number,
  style: 1 | 2,
  gaps: { side: 'n' | 's' | 'w' | 'e'; from: number; to: number }[] = []
): void {
  const isGap = (side: 'n' | 's' | 'w' | 'e', pos: number) =>
    gaps.some((g) => g.side === side && pos >= g.from && pos <= g.to);

  for (let xx = x; xx < x + w; xx += 1) {
    if (!isGap('n', xx) && inBounds(xx, y)) fence[idx(xx, y)] = style;
    if (!isGap('s', xx) && inBounds(xx, y + h - 1)) fence[idx(xx, y + h - 1)] = style;
  }
  for (let yy = y; yy < y + h; yy += 1) {
    if (!isGap('w', yy) && inBounds(x, yy)) fence[idx(x, yy)] = style;
    if (!isGap('e', yy) && inBounds(x + w - 1, yy)) fence[idx(x + w - 1, yy)] = style;
  }
}

let cachedWorld: WorldData | null = null;

export function getWorldData(): WorldData {
  if (cachedWorld) return cachedWorld;

  const size = MAP_COLS * MAP_ROWS;
  const earth = new Uint8Array(size);
  const road = new Uint8Array(size);
  const plaza = new Uint8Array(size);
  const water = new Uint8Array(size);
  const plowed = new Uint8Array(size);
  const tallgrass = new Uint8Array(size);
  const wheat = new Uint8Array(size);
  const fence = new Uint8Array(size);
  const walkable = new Uint8Array(size);
  walkable.fill(1);

  /* ------------------------------------------------------------------------
     1. 暖金农场庭院与畜牧区土地（sand.png 自动无缝拼接在绿草地上）
     ------------------------------------------------------------------------ */
  // 农舍与广场庭院 (右上)
  fillRectMask(earth, 32, 5, 22, 7);
  // 温室前小院 (中上)
  fillRectMask(earth, 15, 9, 12, 3);
  // 书香花园院落 (中左)
  fillRectMask(earth, 4, 15, 8, 14);
  // 农庄大木屋前院 (中右)
  fillRectMask(earth, 44, 12, 10, 8);
  // 丰收茅草屋中央小庭院
  fillRectMask(earth, 21, 18, 8, 7);
  // 西南畜牧牧场
  fillRectMask(earth, 4, 33, 12, 8);
  // 东南大型畜牧牧场
  fillRectMask(earth, 39, 30, 15, 11);
  // 南湖湖畔餐桌广场
  fillRectMask(earth, 17, 34, 18, 3);

  /* ------------------------------------------------------------------------
     2. 暖石板主干道网络（dirt.png，四通八达连通 6 座建筑、农田、池塘与后山）
     ------------------------------------------------------------------------ */
  // 北山山口石路 (直通顶部森林)
  fillRectMask(road, 28, 0, 3, 12);
  // 横贯东西的北方景观大道
  fillRectMask(road, 5, 11, 48, 2);
  // 农舍门前石砖入口
  fillRectMask(road, 42, 9, 3, 3);
  // 温室门前石砖入口
  fillRectMask(road, 18, 9, 3, 3);
  // 神龛露台门前石砖入口
  fillRectMask(road, 6, 9, 3, 3);
  // 西侧南北大道（连通书香花园 → 果蔬摊 → 西南畜牧场）
  fillRectMask(road, 12, 11, 2, 26);
  // 书香花园入口支路
  fillRectMask(road, 6, 21, 7, 2);
  // 东侧南北大道（连通大木屋 → 农田 → 东南牧场 → 南湖）
  fillRectMask(road, 36, 11, 2, 29);
  // 大木屋公告栏前石路
  fillRectMask(road, 37, 18, 15, 2);
  // 中央丰收愿望屋十字步道
  fillRectMask(road, 13, 23, 24, 2);
  fillRectMask(road, 24, 12, 2, 8);
  fillRectMask(road, 24, 23, 2, 12);
  // 南湖湖畔滨水长廊
  fillRectMask(road, 12, 33, 26, 2);
  // 通往大木屋右侧湖畔露台
  fillRectMask(road, 44, 18, 2, 7);
  // 农舍右侧储物棚小广场
  fillRectMask(plaza, 48, 9, 5, 2);
  fillRectMask(plaza, 42, 10, 3, 1);

  /* ------------------------------------------------------------------------
     3. 4 座天然草岸景观池塘（watergrass.png 自动拼接）
     ------------------------------------------------------------------------ */
  // 主南湖（宽阔有机鹅卵形，草岸完整）
  fillEllipseMask(water, 27.5, 39.2, 6.0, 2.9);
  fillRectMask(water, 23, 37, 9, 4);
  // 中南小鱼塘
  fillRectMask(water, 29, 27, 5, 4);
  // 西中小鱼塘
  fillRectMask(water, 15, 29, 4, 4);
  // 东侧大木屋观景塘
  fillRectMask(water, 46, 20, 7, 5);

  /* ------------------------------------------------------------------------
     4. 5 块翻耕农田（plowed_soil.png）+ 丰收多品类作物 + 金色麦田（wheat.png）
     ------------------------------------------------------------------------ */
  const crops: CropInstance[] = [];
  const addCropBed = (x: number, y: number, w: number, h: number, kinds: CropKind[]) => {
    fillRectMask(plowed, x, y, w, h);
    // 清理耕地上的黄土与石路，确保青草边无缝融合
    fillRectMask(earth, x - 1, y - 1, w + 2, h + 2, 0);
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) {
        // 中央留一个空位给稻草人或洒水点缀
        if (w >= 5 && h >= 4 && xx === x + Math.floor(w / 2) && yy === y + Math.floor(h / 2)) {
          continue;
        }
        const kind = kinds[(yy - y) % kinds.length]!;
        crops.push({ x: xx, y: yy, kind });
      }
    }
  };

  // ① 温室旁药草与胡萝卜小圃
  addCropBed(11, 6, 4, 3, ['carrot', 'artichoke']);
  // ② 中西北番茄/胡萝卜/土豆田
  addCropBed(15, 14, 7, 5, ['tomato', 'carrot', 'potato']);
  // ③ 中东北金色玉米/红椒田
  addCropBed(28, 14, 6, 5, ['corn', 'pepper']);
  // ④ 中西南青瓜/洋蓟田
  addCropBed(16, 25, 6, 3, ['cucumber', 'artichoke', 'tomato']);
  // ⑤ 东侧精品番茄/红椒花圃
  addCropBed(39, 14, 5, 3, ['tomato', 'pepper']);
  addCropBed(39, 21, 5, 3, ['carrot', 'corn']);

  // 金色麦浪（丰收茅草屋南侧 & 温室旁点缀）
  fillRectMask(wheat, 26, 26, 3, 5);
  fillRectMask(wheat, 15, 20, 5, 2);

  /* ------------------------------------------------------------------------
     5. 牧场丰美高草（tallgrass.png）
     ------------------------------------------------------------------------ */
  fillRectMask(tallgrass, 4, 38, 11, 3);
  fillRectMask(tallgrass, 16, 39, 4, 3);
  fillRectMask(tallgrass, 39, 36, 13, 5);
  fillRectMask(tallgrass, 44, 32, 3, 3);

  /* ------------------------------------------------------------------------
     6. 农场木围栏（fence.png & fence_alt.png，所有入口留宽敞通道）
     ------------------------------------------------------------------------ */
  // 北侧农田上沿景观木栏
  for (let x = 15; x <= 22; x += 1) fence[idx(x, 13)] = 1;
  for (let x = 28; x <= 34; x += 1) fence[idx(x, 13)] = 1;
  // 农舍门前迎宾短栏
  for (let x = 38; x <= 41; x += 1) fence[idx(x, 10)] = 2;
  for (let x = 45; x <= 48; x += 1) fence[idx(x, 10)] = 2;
  // 书香花园庭院矮木栏（东侧留宽门通往西大道）
  drawFenceBox(fence, 4, 15, 7, 9, 2, [
    { side: 'n', from: 5, to: 9 },
    { side: 'e', from: 20, to: 22 },
    { side: 's', from: 6, to: 8 },
  ]);
  // 西南畜牧牧场围栏（东侧留宽入口）
  drawFenceBox(fence, 3, 34, 12, 8, 2, [
    { side: 'n', from: 4, to: 13 },
    { side: 'e', from: 35, to: 37 },
  ]);
  // 东南大牧场围栏（西侧通往东大道留 3 格宽大门）
  drawFenceBox(fence, 38, 26, 16, 16, 1, [
    { side: 'n', from: 40, to: 45 },
    { side: 'w', from: 34, to: 37 },
  ]);
  // 南湖周边木栏装饰（留出栈桥与拱桥口）
  for (let x = 19; x <= 22; x += 1) fence[idx(x, 42)] = 1;
  for (let x = 32; x <= 35; x += 1) fence[idx(x, 42)] = 1;

  /* ------------------------------------------------------------------------
     7. 庭院家具、水景、农具、灯柱、稻草人与池塘船桥（props）
     ------------------------------------------------------------------------ */
  const props: PropPlacement[] = [
    // 农田稻草人（站在预留田心）
    { x: 18, y: 16, kind: 'scarecrow', solid: true },
    { x: 31, y: 16, kind: 'scarecrow', solid: true },
    { x: 41, y: 15, kind: 'scarecrow', solid: true },

    // 农舍庭院生活细节（晾衣绳移到宽敞西侧广场、木桶、箱子、灯柱、路牌）
    { x: 34, y: 9, kind: 'clothesline', solid: true },
    { x: 38, y: 9, kind: 'firewood', solid: true },
    { x: 33, y: 10, kind: 'torch-post', solid: true },
    { x: 47, y: 10, kind: 'torch-post', solid: true },
    { x: 32, y: 10, kind: 'sign-post', solid: true },
    { x: 33, y: 6, kind: 'barrels-stack', solid: true },
    { x: 35, y: 6, kind: 'sacks', solid: true },
    { x: 49, y: 10, kind: 'flower-vase', solid: true },
    { x: 51, y: 10, kind: 'garden-bench', solid: true },

    // 北山山口与温室旁照明与花盆
    { x: 27, y: 10, kind: 'torch-post', solid: true },
    { x: 31, y: 10, kind: 'torch-post', solid: true },
    { x: 16, y: 10, kind: 'torch-post', solid: true },
    { x: 22, y: 10, kind: 'garden-bench', solid: true },
    { x: 15, y: 7, kind: 'crate-carrot', solid: true },
    { x: 15, y: 8, kind: 'crate-tomato', solid: true },

    // 书香花园露天阅览角（彩色书架、木椅、圆桌、花瓶、灯柱）
    { x: 5, y: 22, kind: 'bookshelf', solid: true },
    { x: 9, y: 22, kind: 'bookshelf', solid: true },
    { x: 6, y: 23, kind: 'chair', solid: false },
    { x: 9, y: 26, kind: 'round-table', solid: true },
    { x: 8, y: 26, kind: 'chair', solid: false },
    { x: 10, y: 26, kind: 'chair', solid: false },
    { x: 10, y: 20, kind: 'torch-post', solid: true },
    { x: 4, y: 28, kind: 'barrels-stack', solid: true },
    { x: 8, y: 28, kind: 'sacks', solid: true },

    // 丰收茅草愿望屋四周果蔬筐与灯柱
    { x: 22, y: 22, kind: 'crate-corn', solid: true },
    { x: 27, y: 22, kind: 'crate-pepper', solid: true },
    { x: 22, y: 19, kind: 'torch-post', solid: true },
    { x: 27, y: 19, kind: 'torch-post', solid: true },
    { x: 27, y: 21, kind: 'barrel', solid: true },

    // 农庄大木屋公告栏旁 & 东湖茶歇角落
    { x: 45, y: 17, kind: 'torch-post', solid: true },
    { x: 52, y: 17, kind: 'flower-vase', solid: true },
    { x: 44, y: 22, kind: 'garden-bench', solid: true },
    { x: 45, y: 24, kind: 'flower-vase', solid: true },
    { x: 53, y: 19, kind: 'barrels-stack', solid: true },

    // 南湖湖畔盛宴餐桌、栈桥、拱桥、木船、鱼群与水边芦苇
    { x: 19, y: 35, kind: 'banquet-table', solid: true },
    { x: 19, y: 36, kind: 'chair', solid: false },
    { x: 21, y: 36, kind: 'chair', solid: false },
    { x: 18, y: 35, kind: 'torch-post', solid: true },
    { x: 23, y: 35, kind: 'flower-vase', solid: true },
    { x: 25, y: 35, kind: 'dock-pier', solid: false, sortOffsetY: -2.5 },
    { x: 30, y: 37, kind: 'arched-bridge', solid: false, sortOffsetY: -2.2 },
    { x: 24, y: 39, kind: 'boat-left', solid: false, sortOffsetY: -1.5 },
    { x: 28, y: 38, kind: 'fish-school', solid: false, sortOffsetY: -2.0 },
    { x: 23, y: 40, kind: 'water-reed', solid: false },
    { x: 31, y: 40, kind: 'water-reed', solid: false },
    { x: 48, y: 22, kind: 'fish-school', solid: false, sortOffsetY: -2.0 },
    { x: 47, y: 23, kind: 'water-reed', solid: false },
    { x: 51, y: 23, kind: 'water-reed', solid: false },
    { x: 31, y: 28, kind: 'fish-school', solid: false, sortOffsetY: -2.0 },
    { x: 32, y: 29, kind: 'water-reed', solid: false },
    { x: 16, y: 30, kind: 'fish-school', solid: false, sortOffsetY: -2.0 },

    // 中南花园休憩区（丰盈田间小景）
    { x: 21, y: 30, kind: 'garden-bench', solid: true },
    { x: 20, y: 30, kind: 'flower-vase', solid: true },
    { x: 21, y: 29, kind: 'torch-post', solid: true },

    // 畜牧区与边角岩石、木桶、水桶、储物箱
    { x: 3, y: 30, kind: 'chest', solid: true },
    { x: 3, y: 31, kind: 'chest', solid: true },
    { x: 14, y: 32, kind: 'bucket', solid: true },
    { x: 45, y: 29, kind: 'firewood', solid: true },
    { x: 39, y: 31, kind: 'bucket', solid: true },
    { x: 35, y: 35, kind: 'torch-post', solid: true },
    { x: 14, y: 35, kind: 'torch-post', solid: true },
    { x: 23, y: 5, kind: 'boulder-brown', solid: true },
    { x: 26, y: 6, kind: 'boulder-grey', solid: true },
    { x: 53, y: 11, kind: 'boulder-grey', solid: true },
    { x: 3, y: 24, kind: 'boulder-brown', solid: true },
    { x: 53, y: 36, kind: 'boulder-grey', solid: true },
  ];

  /* ------------------------------------------------------------------------
     8. 四季繁茂森林环边 + 园内果树/松树/春樱点缀（全部避开道路与建筑）
     ------------------------------------------------------------------------ */
  const trees: TreeInstance[] = [];
  const treeKindsCycle: TreeSpriteKind[] = ['oak1', 'blossom1', 'pine1', 'oak3', 'blossom2', 'oak2', 'pine2'];

  // 北部岩壁之上整排森林（y = 1..2，避开山口 x = 27..31）
  for (let x = 1; x < MAP_COLS - 1; x += 3) {
    if (x >= 26 && x <= 32) continue;
    const kind =
      x >= 38 && x <= 55
        ? x % 2 === 0
          ? 'blossom1'
          : 'blossom2'
        : treeKindsCycle[(x * 3) % treeKindsCycle.length]!;
    trees.push({ x, y: 2, kind, solid: true });
  }

  // 西侧与东侧森林环边（春季满边浪漫樱花粉，秋季火红与紫红枫林）
  for (let y = 6; y <= MAP_ROWS - 4; y += 4) {
    trees.push({
      x: 1,
      y,
      kind: y % 8 === 2 ? 'blossom1' : y % 8 === 6 ? 'pine1' : 'oak2',
      solid: true,
    });
    trees.push({
      x: MAP_COLS - 2,
      y: y + 1,
      kind: y % 8 === 2 ? 'blossom2' : y % 8 === 6 ? 'oak3' : 'pine2',
      solid: true,
    });
  }

  // 南部森林底边（经典星露谷整排春樱/秋枫树冠边框）
  for (let x = 2; x < MAP_COLS - 2; x += 3) {
    if (x >= 25 && x <= 30) continue; // 给南湖下方留一丝开阔视角
    const kind: TreeSpriteKind =
      x % 2 === 0 ? 'blossom2' : x % 3 === 0 ? 'pine1' : 'oak1';
    trees.push({ x, y: MAP_ROWS - 2, kind, solid: true });
  }

  // 农场内部精心点缀的庭院树木与灌木（参照参考图错落层次）
  const interiorTrees: TreeInstance[] = [
    // 神龛露台周边松柏与樱树
    { x: 3, y: 8, kind: 'pine1', solid: true },
    { x: 10, y: 7, kind: 'pine3', solid: true },
    // 洞穴与北山山口两侧
    { x: 23, y: 7, kind: 'pine2', solid: true },
    { x: 27, y: 7, kind: 'oak4', solid: true },
    { x: 32, y: 6, kind: 'pine1', solid: true },
    // 农舍后花园与东侧
    { x: 38, y: 6, kind: 'blossom1', solid: true },
    { x: 54, y: 8, kind: 'oak1', solid: true },
    { x: 54, y: 14, kind: 'blossom2', solid: true },
    // 中央园艺区点缀树
    { x: 15, y: 22, kind: 'oak4', solid: true },
    { x: 21, y: 21, kind: 'blossom1', solid: true },
    { x: 29, y: 21, kind: 'oak1', solid: true },
    { x: 34, y: 21, kind: 'pine3', solid: true },
    { x: 34, y: 26, kind: 'oak2', solid: true },
    // 书香花园与南湖之间
    { x: 10, y: 29, kind: 'blossom1', solid: true },
    { x: 16, y: 36, kind: 'pine1', solid: true },
    { x: 20, y: 38, kind: 'oak4', solid: true },
    { x: 34, y: 37, kind: 'pine2', solid: true },
    // 东侧大木屋与牧场过渡树
    { x: 54, y: 23, kind: 'pine1', solid: true },
    { x: 45, y: 26, kind: 'oak4', solid: true },
    { x: 54, y: 30, kind: 'blossom1', solid: true },
    // 庭院装饰灌木
    { x: 16, y: 12, kind: 'bush', solid: false },
    { x: 22, y: 12, kind: 'bush', solid: false },
    { x: 34, y: 12, kind: 'bush', solid: false },
    { x: 45, y: 12, kind: 'bush', solid: false },
    { x: 22, y: 31, kind: 'bush', solid: false },
    { x: 39, y: 25, kind: 'bush', solid: false },
  ];
  trees.push(...interiorTrees);

  /* ------------------------------------------------------------------------
     9. 计算精确的通行碰撞图（walkable）
     ------------------------------------------------------------------------ */
  // 地图外围 2 格边沿及北部岩壁默认不可穿越（北山山口 28..30 畅通）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (x < 2 || x >= MAP_COLS - 2 || y >= MAP_ROWS - 2) {
        walkable[idx(x, y)] = 0;
      }
      if (y <= CLIFF_ROW + 1 && (x < NORTH_PASS_COL || x > NORTH_PASS_COL + 2)) {
        walkable[idx(x, y)] = 0;
      }
      if (water[idx(x, y)] || fence[idx(x, y)]) {
        walkable[idx(x, y)] = 0;
      }
    }
  }

  // 允许穿过南湖拱桥与木栈桥
  fillRectMask(walkable, 25, 35, 3, 2, 1);
  fillRectMask(walkable, 30, 37, 3, 2, 1);

  // 建筑实体碰撞盒
  for (const b of BUILDINGS) {
    fillRectMask(walkable, b.solid.x, b.solid.y, b.solid.w, b.solid.h, 0);
  }

  // 树木树干碰撞（仅占脚下 1 格）
  for (const t of trees) {
    if (t.solid && inBounds(t.x, t.y)) {
      walkable[idx(t.x, t.y)] = 0;
    }
  }

  // 实体家具与石块碰撞
  for (const p of props) {
    if (p.solid && inBounds(p.x, p.y)) {
      walkable[idx(p.x, p.y)] = 0;
      if (p.kind === 'banquet-table' || p.kind === 'clothesline') {
        if (inBounds(p.x + 1, p.y)) walkable[idx(p.x + 1, p.y)] = 0;
        if (inBounds(p.x + 2, p.y)) walkable[idx(p.x + 2, p.y)] = 0;
      } else if (p.kind === 'garden-bench' || p.kind === 'barrels-stack' || p.kind === 'firewood' || p.kind === 'sacks') {
        if (inBounds(p.x + 1, p.y)) walkable[idx(p.x + 1, p.y)] = 0;
      }
    }
  }

  // 确保两位角色出生点、全部 6 座功能建筑的交互格及前方通道 100% 畅通
  walkable[idx(PLAYER_SPAWN_P1.x, PLAYER_SPAWN_P1.y)] = 1;
  walkable[idx(PLAYER_SPAWN_P2.x, PLAYER_SPAWN_P2.y)] = 1;
  for (const lm of LANDMARKS) {
    walkable[idx(lm.interactTile.x, lm.interactTile.y)] = 1;
    if (inBounds(lm.interactTile.x, lm.interactTile.y + 1)) {
      walkable[idx(lm.interactTile.x, lm.interactTile.y + 1)] = 1;
    }
  }

  cachedWorld = {
    earth,
    road,
    plaza,
    water,
    plowed,
    tallgrass,
    wheat,
    fence,
    walkable,
    trees,
    crops,
    props,
  };
  return cachedWorld;
}

/** 创建农场内自由漫步的手绘 4 向动态动物（无其他人类 NPC，仅玩家 + 可爱农场动物） */
export function createAnimals(): AnimalInstance[] {
  const mk = (
    kind: AnimalInstance['kind'],
    x: number,
    y: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    phase: number
  ): AnimalInstance => ({
    kind,
    x,
    y,
    homeX: x,
    homeY: y,
    minX,
    maxX,
    minY,
    maxY,
    dir: phase % 2 === 0 ? 'right' : 'left',
    vx: 0,
    vy: 0,
    moveTimer: 1.2 + (phase % 3) * 0.7,
    pauseTimer: 0.4 + (phase % 4) * 0.5,
    phase,
  });

  return [
    // 农舍门前宽敞阳光广场上欢快摇尾巴的金色柴犬宠物！
    mk('dog', 36.8, 8.2, 34.2, 39.2, 7.2, 8.8, 0.3),

    // 西南畜牧院：3 只粉猪 + 4 只小母鸡
    mk('pig', 6.2, 36.4, 4.4, 13.0, 35.4, 39.8, 0.8),
    mk('pig', 9.4, 37.8, 4.4, 13.0, 35.4, 39.8, 2.1),
    mk('pig', 7.5, 39.0, 4.4, 13.0, 35.4, 39.8, 3.7),
    mk('chicken', 11.2, 36.2, 5.2, 13.4, 35.2, 39.6, 1.1),
    mk('chicken', 12.6, 37.4, 5.2, 13.4, 35.2, 39.6, 2.6),
    mk('chicken', 10.0, 39.1, 5.2, 13.4, 35.2, 39.6, 4.0),
    mk('chicken', 5.6, 38.2, 5.2, 13.4, 35.2, 39.6, 5.2),

    // 东南大型牧场：3 头奶牛 + 3 只绵羊 + 3 只粉猪
    mk('cow', 42.4, 33.4, 39.8, 52.0, 32.0, 40.2, 0.5),
    mk('cow', 46.8, 35.2, 39.8, 52.0, 32.0, 40.2, 2.4),
    mk('cow', 50.2, 38.0, 39.8, 52.0, 32.0, 40.2, 4.3),
    mk('sheep', 41.2, 37.5, 39.8, 52.0, 32.5, 40.2, 1.4),
    mk('sheep', 45.4, 39.0, 39.8, 52.0, 32.5, 40.2, 3.1),
    mk('sheep', 49.0, 34.8, 39.8, 52.0, 32.5, 40.2, 5.0),
    mk('pig', 43.8, 36.0, 39.8, 51.5, 32.5, 40.0, 1.9),
    mk('pig', 48.2, 37.2, 39.8, 51.5, 32.5, 40.0, 3.8),
    mk('pig', 40.6, 39.4, 39.8, 51.5, 32.5, 40.0, 5.6),
  ];
}

export function isWalkableTile(tx: number, ty: number): boolean {
  if (!inBounds(tx, ty)) return false;
  return getWorldData().walkable[idx(tx, ty)] === 1;
}

export function findLandmarkAtTile(tx: number, ty: number): Landmark | null {
  for (const lm of LANDMARKS) {
    const { x, y, w, h } = lm.bounds;
    if (tx >= x - 1 && tx <= x + w && ty >= y - 1 && ty <= y + h + 1) {
      return lm;
    }
  }
  return null;
}

/** 4 方向 BFS 寻路，支持点击不可通行区域时自动导航至最近可达邻格 */
export function findPath(start: TilePoint, goal: TilePoint): TilePoint[] {
  const sx = Math.max(0, Math.min(MAP_COLS - 1, Math.round(start.x)));
  const sy = Math.max(0, Math.min(MAP_ROWS - 1, Math.round(start.y)));
  let gx = Math.max(0, Math.min(MAP_COLS - 1, Math.round(goal.x)));
  let gy = Math.max(0, Math.min(MAP_ROWS - 1, Math.round(goal.y)));

  if (!isWalkableTile(gx, gy)) {
    let best: TilePoint | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= 7 && !best; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (!isWalkableTile(nx, ny)) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = { x: nx, y: ny };
          }
        }
      }
    }
    if (!best) return [];
    gx = best.x;
    gy = best.y;
  }

  if (sx === gx && sy === gy) return [];

  const total = MAP_COLS * MAP_ROWS;
  const parent = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const sIdx = idx(sx, sy);
  const gIdx = idx(gx, gy);
  visited[sIdx] = 1;
  queue[tail++] = sIdx;

  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];

  while (head < tail) {
    const cur = queue[head++]!;
    if (cur === gIdx) break;
    const cx = cur % MAP_COLS;
    const cy = (cur - cx) / MAP_COLS;
    for (let i = 0; i < 4; i += 1) {
      const nx = cx + dirs[i]![0]!;
      const ny = cy + dirs[i]![1]!;
      if (!isWalkableTile(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (visited[ni]) continue;
      visited[ni] = 1;
      parent[ni] = cur;
      queue[tail++] = ni;
    }
  }

  if (!visited[gIdx]) return [];

  const path: TilePoint[] = [];
  let cur = gIdx;
  while (cur !== sIdx && cur !== -1) {
    const cx = cur % MAP_COLS;
    const cy = (cur - cx) / MAP_COLS;
    path.push({ x: cx, y: cy });
    cur = parent[cur]!;
  }
  path.reverse();
  return path;
}

/**
 * 严格逐格对齐 4 张参考图的 80 × 65（1280 × 1040 原生 16×16 像素）官方正版《星露谷物语》标准农场蓝图：
 *  - 精确还原参考图的连通阶梯状中央农田、NW 菜花/巨型粉甜瓜田、南侧 11×6 啤酒花藤架田、东侧双 7×6 农田
 *  - 精确还原四季作物真实表现（春：NW 菜花 + 湿润肥沃耕地；夏：全图繁茂蔬果 + 啤酒花藤架 + 巨型粉甜瓜；
 *    秋：干净浓郁的深棕翻耕地 + 铱制洒水器 + 巨型粉甜瓜 + 火红/紫红秋林；冬：冰蓝雪田 + 巨型粉甜瓜 + 双色祝尼魔小屋）
 *  - 精确还原农舍门前开阔暖金泥土与马厩/圣诞树/三图腾柱/风车布局（去掉农舍正门前遮挡围栏）
 *  - 精确填满西侧 4 级书香庭院（零空洞木板），6 大功能建筑保持 100% 畅通可走动，仅单玩家主角（无其他 NPC）。
 */
import type { Season } from '@/lib/icons';
import type { Landmark, LandmarkId, TilePoint } from '../world';
import type { SdvFarmMapJson } from './loader';

export const SDV_COLS = 80;
export const SDV_ROWS = 65;

export const SDV_SPAWN_P1: TilePoint = { x: 62, y: 16 };
export const SDV_SPAWN_P2: TilePoint = { x: 64, y: 16 };
export const SDV_SPAWN: TilePoint = SDV_SPAWN_P1;

/** 6 大分散功能建筑（全部与参考图精准对齐，bounds 严格贴合建筑图像实际绘制区域） */
export const SDV_LANDMARKS: Landmark[] = [
  {
    id: 'home',
    name: '温馨农舍',
    subtitle: '恋爱天数 · 好感度',
    icon: 'house',
    bounds: { x: 59, y: 7, w: 9, h: 9 },
    solid: { x: 58, y: 11, w: 10, h: 5 },
    interactTile: { x: 63, y: 16 },
    interactCenter: { x: 63.5, y: 15.8 },
    interactRadius: 3.4,
    route: '/',
  },
  {
    id: 'timeline',
    name: '爷爷的神龛',
    subtitle: '我们的时间线',
    icon: 'sign',
    bounds: { x: 7, y: 5, w: 3, h: 3 },
    solid: { x: 7, y: 7, w: 4, h: 2 },
    interactTile: { x: 9, y: 15 },
    interactCenter: { x: 9.0, y: 12.2 },
    interactRadius: 4.2,
    route: '/timeline',
  },
  {
    id: 'gallery',
    name: '玻璃温室',
    subtitle: '相册 · 照片墙',
    icon: 'frame',
    bounds: { x: 25, y: 6, w: 7, h: 10 },
    solid: { x: 25, y: 10, w: 7, h: 6 },
    interactTile: { x: 28, y: 16 },
    interactCenter: { x: 28.5, y: 15.8 },
    interactRadius: 3.2,
    route: '/gallery',
  },
  {
    id: 'diary',
    name: '书香花园',
    subtitle: '日记信箱',
    icon: 'letter',
    bounds: { x: 6, y: 25, w: 8, h: 5 },
    solid: { x: 8, y: 25, w: 5, h: 4 },
    interactTile: { x: 15, y: 28 },
    interactCenter: { x: 12.0, y: 28.0 },
    interactRadius: 4.5,
    route: '/diary',
  },
  {
    id: 'anniversaries',
    name: '红顶大木屋',
    subtitle: '纪念日日历',
    icon: 'calendar',
    bounds: { x: 64, y: 16, w: 7, h: 8 },
    solid: { x: 64, y: 21, w: 7, h: 3 },
    interactTile: { x: 67, y: 24 },
    interactCenter: { x: 67.5, y: 23.8 },
    interactRadius: 3.6,
    route: '/anniversaries',
  },
  {
    id: 'wishlist',
    name: '祝尼魔小屋',
    subtitle: '愿望清单 · 收集包',
    icon: 'scroll',
    bounds: { x: 41, y: 23, w: 3, h: 4 },
    solid: { x: 41, y: 26, w: 3, h: 2 },
    interactTile: { x: 42, y: 29 },
    interactCenter: { x: 42.5, y: 28.0 },
    interactRadius: 3.4,
    route: '/wishlist',
  },
];

export type SdvBuildingKind =
  | 'farmhouse'
  | 'stable'
  | 'greenhouse'
  | 'big-shed'
  | 'shed'
  | 'deluxe-barn'
  | 'deluxe-coop'
  | 'silo'
  | 'junimo-hut'
  | 'earth-obelisk'
  | 'water-obelisk'
  | 'desert-obelisk'
  | 'island-obelisk'
  | 'mill'
  | 'well'
  | 'fish-pond'
  | 'slime-pond'
  | 'shipping-bin'
  | 'mailbox';

export interface SdvBuilding {
  kind: SdvBuildingKind;
  x: number;
  y: number;
  w: number;
  h: number;
  visualH: number;
}

export type SdvTreeKind = 'oak' | 'maple' | 'pine' | 'cherry' | 'apple' | 'orange' | 'mushroom' | 'fern';

export interface SdvTree {
  x: number;
  y: number;
  kind: SdvTreeKind;
}

export interface SdvBush {
  x: number;
  y: number;
  kind: 'tea' | 'small' | 'medium';
  solid?: boolean;
}

export interface SdvCraftable {
  x: number;
  y: number;
  id: number;
  solid?: boolean;
  summerId?: number;
  fallId?: number;
  winterId?: number;
  isLamp?: boolean;
}

export interface SdvFurniture {
  x: number;
  y: number;
  sheet: 'furniture' | 'furniture2' | 'furniture3' | 'wizardFurniture' | 'junimoFurniture';
  id: number;
  w: number;
  h: number;
  solidH?: number;
}

export interface SdvObjectProp {
  x: number;
  y: number;
  id: number;
  solid?: boolean;
}

export interface SdvCropTile {
  x: number;
  y: number;
  spring: [number, number] | null;
  summer: [number, number] | null;
  fall: [number, number] | null;
  winter?: [number, number] | null;
}

export interface SdvGiantCrop {
  x: number;
  y: number;
  kind: 'cauliflower' | 'melon' | 'pumpkin';
}

export type SdvAnimalKind = 'pig' | 'sheep' | 'whiteCow' | 'brownCow' | 'whiteChicken' | 'brownChicken' | 'duck' | 'dog';

export interface SdvAnimal {
  kind: SdvAnimalKind;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  dir: 'down' | 'up' | 'left' | 'right';
  vx: number;
  vy: number;
  moveTimer: number;
  pauseTimer: number;
  phase: number;
}

export interface SdvWorldBlueprint {
  floor: Uint8Array; // 1 Stepping Stone, 2 Wood Floor, 3 Rustic Plank
  hoeDirt: Uint8Array;
  grass: Uint8Array;
  fence: Uint8Array;
  walkable: Uint8Array;
  buildings: SdvBuilding[];
  trees: SdvTree[];
  bushes: SdvBush[];
  craftables: SdvCraftable[];
  furniture: SdvFurniture[];
  objects: SdvObjectProp[];
  crops: SdvCropTile[];
  giantCrops: SdvGiantCrop[];
}

export function sdvIdx(x: number, y: number): number {
  return y * SDV_COLS + x;
}

export function sdvInBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < SDV_COLS && y < SDV_ROWS;
}

function fillRect(arr: Uint8Array, x: number, y: number, w: number, h: number, val = 1): void {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      if (sdvInBounds(xx, yy)) arr[sdvIdx(xx, yy)] = val;
    }
  }
}

function fenceLineH(fence: Uint8Array, x0: number, x1: number, y: number, style = 1): void {
  for (let x = x0; x <= x1; x += 1) {
    if (sdvInBounds(x, y)) fence[sdvIdx(x, y)] = style;
  }
}

function fenceLineV(fence: Uint8Array, x: number, y0: number, y1: number, style = 1): void {
  for (let y = y0; y <= y1; y += 1) {
    if (sdvInBounds(x, y)) fence[sdvIdx(x, y)] = style;
  }
}

const CROP_SPRITES = {
  // 春季作物
  parsnip: [80, 0] as [number, number],
  greenBean: [224, 0] as [number, number],
  cauliflower: [96, 32] as [number, number],
  potato: [224, 32] as [number, number],
  kale: [208, 64] as [number, number],
  rhubarb: [96, 96] as [number, number],
  strawberry: [96, 576] as [number, number],
  carrot: [64, 768] as [number, number],
  // 夏季作物
  melon: [224, 96] as [number, number],
  tomato: [96, 128] as [number, number],
  blueberry: [224, 128] as [number, number],
  redCabbage: [224, 192] as [number, number],
  starfruit: [96, 224] as [number, number],
  corn: [224, 224] as [number, number],
  sunflower: [80, 480] as [number, number],
  hops: [224, 576] as [number, number],
  // 秋季作物
  wheat: [208, 160] as [number, number],
  eggplant: [96, 256] as [number, number],
  pumpkin: [96, 288] as [number, number],
  cranberry: [224, 320] as [number, number],
  sweetGem: [96, 512] as [number, number],
  grape: [96, 608] as [number, number],
  amaranth: [208, 608] as [number, number],
  // 冬季 1.6 作物
  powdermelon: [224, 800] as [number, number],
};

let cachedBlueprint: SdvWorldBlueprint | null = null;

export function buildSdvWorldBlueprint(farmMap: SdvFarmMapJson): SdvWorldBlueprint {
  if (cachedBlueprint) return cachedBlueprint;

  const size = SDV_COLS * SDV_ROWS;
  const floor = new Uint8Array(size);
  const hoeDirt = new Uint8Array(size);
  const grass = new Uint8Array(size);
  const fence = new Uint8Array(size);
  const walkable = new Uint8Array(size);
  walkable.fill(1);

  /* ========================================================================
     1. 严格复刻参考图的鹅卵石道路网 & 木甲板露台
     ======================================================================== */
  // 横贯东西主石板大道 (y = 16..17)
  fillRect(floor, 4, 16, 74, 2, 1);
  // 北山山口石板主道 (x = 40..41)
  fillRect(floor, 40, 0, 2, 18, 1);
  // 西侧 2 格宽南北石板大道 (x = 15..16, y = 16..46)
  fillRect(floor, 15, 16, 2, 31, 1);
  // 东侧 3 格宽南北鹅卵石林荫大道 (x = 49..51, y = 16..60)
  fillRect(floor, 49, 16, 3, 45, 1);
  // 温室右侧洞穴小路
  fillRect(floor, 34, 8, 2, 9, 1);
  // 东侧双大木屋前方石路
  fillRect(floor, 51, 25, 22, 1, 1);
  // 围绕大南湖的石板广场 + 南部出口
  fillRect(floor, 24, 50, 26, 2, 1);
  fillRect(floor, 30, 50, 2, 10, 1);
  fillRect(floor, 30, 59, 21, 2, 1);
  fillRect(floor, 40, 59, 2, 6, 1);
  // 中央农田之间轻巧的石板小径（让连通耕地轮廓清晰利落！）
  fillRect(floor, 16, 44, 34, 1, 1);
  fillRect(floor, 23, 37, 1, 13, 1);
  fillRect(floor, 32, 18, 1, 21, 1);
  fillRect(floor, 40, 29, 9, 1, 1);

  // 温暖木甲板露台（精确对应参考图中的每一块木地板，且图腾柱下方留出自然暖金泥土！）
  // ① 左上角爷爷神龛大木露台
  fillRect(floor, 4, 8, 10, 7, 2);
  // ② 图腾柱与风车后半段精致木平台（x=45..53, y=8..13，左侧保留参考图开阔暖金泥土广场！）
  fillRect(floor, 45, 8, 9, 5, 2);
  // ③ 西侧书香花园 4 个紧凑精致木平台（每块均放满书架、桌子与花卉，绝不留空木板！）
  fillRect(floor, 6, 18, 8, 5, 3);
  fillRect(floor, 6, 25, 8, 5, 2);
  fillRect(floor, 6, 32, 8, 5, 3);
  fillRect(floor, 6, 39, 8, 5, 2);
  // ④ 中央农田间露天书房小木台
  fillRect(floor, 26, 25, 6, 5, 2);
  // ⑤ 东侧大木屋下方湖畔钢琴茶歇木露台
  fillRect(floor, 63, 26, 6, 7, 2);
  // ⑥ 南湖正北方湖畔盛宴餐桌 & 钢琴木露台
  fillRect(floor, 29, 46, 15, 4, 2);
  // ⑦ 南湖左下角湖畔花艺木台
  fillRect(floor, 24, 52, 6, 7, 3);
  // ⑧ 东南牧场最右侧纵贯花艺木栈道
  fillRect(floor, 73, 37, 3, 12, 2);
  // ⑨ 顶部图腾柱前方精致迎宾木露台 & 西南谷仓上方酿酒花艺木台 & 东侧果园石井小木台
  fillRect(floor, 42, 12, 11, 3, 3);
  fillRect(floor, 6, 45, 8, 3, 3);
  fillRect(floor, 54, 34, 9, 3, 2);

  /* ========================================================================
     2. 全部官方正版建筑群（4 座完整图腾柱 + 双古石井 + 3 座筒仓 + 6 座祝尼魔小屋，满满当当！）
     ======================================================================== */
  const buildings: SdvBuilding[] = [
    // ① 温馨农舍 + 紧贴左侧红顶马厩 + 信箱 + 出货箱
    { kind: 'stable', x: 54, y: 12, w: 4, h: 3, visualH: 6 },
    { kind: 'farmhouse', x: 58, y: 10, w: 10, h: 6, visualH: 9 },
    { kind: 'mailbox', x: 68, y: 15, w: 1, h: 1, visualH: 2 },
    { kind: 'shipping-bin', x: 71, y: 14, w: 2, h: 1, visualH: 2 },

    // ② 修复玻璃温室
    { kind: 'greenhouse', x: 25, y: 10, w: 7, h: 6, visualH: 10 },

    // ③ 顶部四座全套魔法传送图腾柱 (土/岛/水/沙漠) + 旋转风车
    { kind: 'earth-obelisk', x: 44, y: 8, w: 3, h: 2, visualH: 8 },
    { kind: 'island-obelisk', x: 47, y: 8, w: 3, h: 2, visualH: 8 },
    { kind: 'water-obelisk', x: 50, y: 7, w: 3, h: 2, visualH: 8 },
    { kind: 'desert-obelisk', x: 52, y: 8, w: 3, h: 2, visualH: 8 },
    { kind: 'mill', x: 50, y: 10, w: 4, h: 2, visualH: 8 },

    // ④ 东侧错落双座红顶大木屋 (Big Shed)
    { kind: 'big-shed', x: 64, y: 20, w: 7, h: 4, visualH: 8 },
    { kind: 'big-shed', x: 70, y: 23, w: 7, h: 4, visualH: 8 },

    // ⑤ 中央 & 东侧 6 座四季变色官方祝尼魔小屋
    { kind: 'junimo-hut', x: 41, y: 25, w: 3, h: 2, visualH: 4 },
    { kind: 'junimo-hut', x: 31, y: 34, w: 3, h: 2, visualH: 4 },
    { kind: 'junimo-hut', x: 35, y: 41, w: 3, h: 2, visualH: 4 },
    { kind: 'junimo-hut', x: 44, y: 41, w: 3, h: 2, visualH: 4 },
    { kind: 'junimo-hut', x: 55, y: 34, w: 3, h: 2, visualH: 4 },
    { kind: 'junimo-hut', x: 61, y: 25, w: 3, h: 2, visualH: 4 },

    // ⑥ 3 座红顶筒仓（西侧双筒仓 + 东南谷仓旁补齐经典筒仓！）
    { kind: 'silo', x: 3, y: 31, w: 3, h: 2, visualH: 8 },
    { kind: 'silo', x: 3, y: 37, w: 3, h: 2, visualH: 8 },
    { kind: 'silo', x: 54, y: 39, w: 3, h: 2, visualH: 8 },

    // ⑦ 2 座原版乡村古石井（西南牧场广场 & 东侧果园广场！）
    { kind: 'well', x: 20, y: 46, w: 3, h: 3, visualH: 5 },
    { kind: 'well', x: 60, y: 34, w: 3, h: 3, visualH: 5 },

    // ⑧ 4 座石砌鱼塘（3 座碧蓝 + 右下角标志性紫色神秘鱼塘！）
    { kind: 'fish-pond', x: 18, y: 39, w: 5, h: 5, visualH: 5 },
    { kind: 'fish-pond', x: 42, y: 36, w: 5, h: 5, visualH: 5 },
    { kind: 'fish-pond', x: 52, y: 43, w: 5, h: 5, visualH: 5 },
    { kind: 'slime-pond', x: 72, y: 49, w: 5, h: 5, visualH: 5 },

    // ⑨ 西南豪华谷仓 + 豪华鸡舍
    { kind: 'deluxe-barn', x: 5, y: 49, w: 7, h: 4, visualH: 7 },
    { kind: 'deluxe-coop', x: 12, y: 50, w: 6, h: 3, visualH: 7 },

    // ⑩ 东南双座红白豪华谷仓
    { kind: 'deluxe-barn', x: 58, y: 38, w: 7, h: 4, visualH: 7 },
    { kind: 'deluxe-barn', x: 65, y: 42, w: 7, h: 4, visualH: 7 },
  ];

  /* ========================================================================
     3. 连通阶梯耕地 + 四季丰盛原版农作物！
        - 春季：NW 白花椰菜 + 草莓/大黄/防风草/四季豆架/土豆/胡萝卜
        - 夏季：向日葵/蓝莓/杨桃/甜瓜/番茄/玉米/红叶卷心菜 + 10×6 啤酒花藤架 + 巨型粉甜瓜
        - 秋季：向日葵/橙色大南瓜/红宝石蔓越莓/宝石甜莓/紫色葡萄架/茄子/苋菜/金色小麦 + 巨型粉甜瓜
        - 冬季：NW 冰蓝霜瓜 (1.6 Powdermelon) + 巨型粉甜瓜 + 纯净积雪耕地
     ======================================================================== */
  const crops: SdvCropTile[] = [];
  const objects: SdvObjectProp[] = [];
  const giantCrops: SdvGiantCrop[] = [{ x: 25, y: 20, kind: 'melon' }];

  const addDirtBlock = (
    x: number,
    y: number,
    w: number,
    h: number,
    sprinklers: [number, number][],
    springC: [number, number] | null,
    summerC: [number, number] | null,
    fallC: [number, number] | null,
    winterC: [number, number] | null = null
  ) => {
    fillRect(hoeDirt, x, y, w, h, 1);
    const spSet = new Set(sprinklers.map(([sx, sy]) => `${sx},${sy}`));
    for (const [sx, sy] of sprinklers) {
      objects.push({ x: sx, y: sy, id: 645, solid: true });
    }
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) {
        if (spSet.has(`${xx},${yy}`)) continue;
        if (springC || summerC || fallC || winterC) {
          crops.push({ x: xx, y: yy, spring: springC, summer: summerC, fall: fallC, winter: winterC });
        }
      }
    }
  };

  // ① 温室左侧蜂箱花圃 (18..22, 10..14)：春草莓、夏秋金色向日葵
  addDirtBlock(18, 10, 5, 5, [[20, 12]], CROP_SPRITES.strawberry, CROP_SPRITES.sunflower, CROP_SPRITES.sunflower);

  // ② NW 双块标志性花椰菜 / 巨型粉甜瓜 / 冬季冰蓝霜瓜田 (19..24 & 25..29, y=19..24)
  addDirtBlock(
    19,
    19,
    5,
    6,
    [[21, 21]],
    CROP_SPRITES.cauliflower,
    CROP_SPRITES.melon,
    CROP_SPRITES.pumpkin,
    CROP_SPRITES.powdermelon
  );
  addDirtBlock(25, 19, 5, 5, [[27, 21]], CROP_SPRITES.cauliflower, CROP_SPRITES.starfruit, CROP_SPRITES.amaranth);

  // ③ 中央标志性「大连通阶梯耕地」(春/夏/秋满田原版多彩农作物！)：
  addDirtBlock(33, 19, 7, 6, [[36, 21]], CROP_SPRITES.strawberry, CROP_SPRITES.blueberry, CROP_SPRITES.pumpkin);
  addDirtBlock(33, 25, 7, 6, [[36, 28]], CROP_SPRITES.rhubarb, CROP_SPRITES.starfruit, CROP_SPRITES.cranberry);
  addDirtBlock(40, 19, 6, 5, [[42, 21]], CROP_SPRITES.parsnip, CROP_SPRITES.melon, CROP_SPRITES.sweetGem);
  addDirtBlock(45, 24, 3, 11, [[46, 29]], CROP_SPRITES.greenBean, CROP_SPRITES.corn, CROP_SPRITES.corn);
  addDirtBlock(34, 31, 7, 7, [[37, 34]], CROP_SPRITES.potato, CROP_SPRITES.tomato, CROP_SPRITES.eggplant);
  addDirtBlock(41, 30, 5, 5, [[43, 32]], CROP_SPRITES.carrot, CROP_SPRITES.redCabbage, CROP_SPRITES.wheat);

  // ④ 中南 10×6 藤架大田 (24..33, 38..43)：春四季豆架、夏啤酒花藤架、秋紫色葡萄藤架！
  addDirtBlock(
    24,
    38,
    10,
    6,
    [[27, 41], [31, 41]],
    CROP_SPRITES.greenBean,
    CROP_SPRITES.hops,
    CROP_SPRITES.grape
  );

  // ⑤ 东侧双 6×6 对称精品田 (55..60, 20..25 & 55..60, 27..32)
  addDirtBlock(55, 20, 6, 6, [[58, 22]], CROP_SPRITES.cauliflower, CROP_SPRITES.starfruit, CROP_SPRITES.pumpkin);
  addDirtBlock(55, 27, 6, 6, [[58, 29]], CROP_SPRITES.strawberry, CROP_SPRITES.melon, CROP_SPRITES.cranberry);

  /* ========================================================================
     4. 全图丰茂野草草海（所有非道路、非耕地、非木露台的林荫与园角全覆盖，绝不留光秃秃空地！）
     ======================================================================== */
  // 顶部神龛/温室/洞穴/农舍后院草海
  fillRect(grass, 14, 9, 4, 7, 1);
  fillRect(grass, 32, 9, 8, 7, 1);
  fillRect(grass, 42, 9, 3, 7, 1);
  fillRect(grass, 69, 9, 8, 7, 1);
  // 中西、中央与东侧全部林荫花境草海
  fillRect(grass, 17, 25, 9, 14, 1);
  fillRect(grass, 24, 30, 8, 8, 1);
  fillRect(grass, 33, 38, 9, 6, 1);
  fillRect(grass, 41, 41, 8, 9, 1);
  fillRect(grass, 18, 45, 11, 5, 1);
  fillRect(grass, 52, 18, 3, 21, 1);
  fillRect(grass, 53, 33, 24, 5, 1);
  fillRect(grass, 61, 18, 16, 8, 1);
  fillRect(grass, 69, 33, 8, 9, 1);
  // 西南牧场 & 南湖两岸浓密草海
  fillRect(grass, 4, 45, 11, 4, 1);
  fillRect(grass, 4, 56, 26, 5, 1);
  fillRect(grass, 24, 50, 7, 10, 1);
  fillRect(grass, 45, 50, 5, 10, 1);
  // 东南大牧场丰茂草海（四周与下沿茂密草坪，中间留出猪牛羊欢快寻松露的温暖活动坪）
  fillRect(grass, 52, 54, 24, 6, 1);
  fillRect(grass, 52, 49, 10, 5, 1);
  fillRect(grass, 54, 47, 5, 3, 1);
  fillRect(grass, 69, 48, 4, 7, 1);

  // 清除草海在石板路、木露台、耕地、建筑与大南湖水面上的重叠
  for (let y = 0; y < SDV_ROWS; y += 1) {
    for (let x = 0; x < SDV_COLS; x += 1) {
      const i = sdvIdx(x, y);
      if (floor[i] > 0 || hoeDirt[i] > 0) grass[i] = 0;
    }
  }
  for (const b of buildings) {
    fillRect(grass, b.x, b.y, b.w, b.h, 0);
  }
  // 清除自然南湖与东池塘水面的野草
  fillRect(grass, 32, 50, 14, 9, 0);
  fillRect(grass, 69, 27, 7, 6, 0);

  // 满地黑松露 (#430，春夏秋点缀在双畜牧区)
  const truffleCoords = [
    [6, 54], [8, 55], [10, 56], [12, 54], [14, 55], [7, 57], [11, 58], [16, 55], [15, 53], [9, 53],
    [57, 46], [59, 45], [61, 47], [63, 46], [65, 48], [67, 49], [69, 50],
    [60, 50], [64, 51], [68, 52], [66, 54], [70, 54], [62, 55], [58, 48], [63, 53], [67, 56],
    [59, 52], [65, 50], [61, 49], [68, 47],
  ];
  for (const [tx, ty] of truffleCoords) {
    objects.push({ x: tx!, y: ty!, id: 430, solid: false });
  }

  /* ========================================================================
     5. 精致木栅栏（去除农舍正门前的遮挡围栏，严格保留参考图每段景观围栏！）
     ======================================================================== */
  fenceLineH(fence, 28, 36, 18, 1);
  fenceLineH(fence, 44, 47, 18, 1);
  fenceLineH(fence, 55, 62, 18, 1);
  // 农舍左侧马厩下方短栏（农舍正门完全敞开！）
  fenceLineH(fence, 52, 56, 15, 1);
  // 西侧书香花园房间分隔短栏
  fenceLineH(fence, 6, 13, 23, 1);
  fenceLineH(fence, 6, 13, 30, 1);
  fenceLineH(fence, 6, 13, 37, 1);
  // 东侧农田与大木屋分隔短栏
  fenceLineH(fence, 53, 59, 34, 1);
  // 东南大牧场围栏（左侧留 4 格宽入口 x=52, y=49..52！）
  fenceLineV(fence, 52, 37, 48, 1);
  fenceLineV(fence, 52, 53, 59, 1);
  fenceLineH(fence, 52, 75, 59, 1);
  fenceLineV(fence, 76, 37, 48, 1);
  // 南湖底缘围栏
  fenceLineH(fence, 22, 29, 58, 1);
  fenceLineH(fence, 46, 50, 58, 1);

  /* ========================================================================
     6. 四季茶树绿篱 & 繁花灌木（自然错落环抱花田、池塘与木屋）
     ======================================================================== */
  const bushes: SdvBush[] = [];
  const addBushLineH = (x0: number, x1: number, y: number, kind: SdvBush['kind'] = 'tea') => {
    for (let x = x0; x <= x1; x += 1) bushes.push({ x, y, kind, solid: true });
  };

  addBushLineH(20, 24, 15, 'tea');
  addBushLineH(32, 33, 15, 'small');
  addBushLineH(4, 7, 15, 'tea');
  addBushLineH(10, 13, 15, 'tea');
  addBushLineH(63, 69, 33, 'tea');
  addBushLineH(19, 24, 18, 'small');
  addBushLineH(33, 38, 18, 'tea');
  addBushLineH(24, 33, 44, 'tea');
  addBushLineH(18, 22, 38, 'small');
  addBushLineH(42, 46, 35, 'small');
  addBushLineH(52, 56, 42, 'small');

  const medBushes: [number, number][] = [
    [14, 11], [23, 11], [37, 15], [47, 15], [70, 16],
    [18, 28], [24, 28], [32, 28], [39, 38], [53, 24], [62, 20],
    [22, 46], [28, 48], [45, 48], [53, 39], [72, 47],
    // 额外补满全部庭院转角、鱼塘边、果园与牧场四周繁花大灌木！
    [15, 13], [34, 14], [43, 15], [56, 15], [74, 15],
    [18, 25], [21, 37], [25, 36], [30, 36], [41, 35], [47, 36],
    [41, 44], [47, 44], [53, 35], [59, 36], [64, 36], [69, 36],
    [75, 36], [71, 41], [72, 55], [64, 58], [56, 58], [48, 56],
    [30, 57], [22, 56], [16, 58], [9, 58], [5, 47], [15, 47],
  ];
  for (const [bx, by] of medBushes) {
    bushes.push({ x: bx, y: by, kind: 'medium', solid: false });
  }
  // 额外四季绿篱（茶树与小灌木围合每个花园角落！）
  addBushLineH(53, 57, 37, 'tea');
  addBushLineH(64, 68, 37, 'small');
  addBushLineH(6, 13, 48, 'small');
  addBushLineH(42, 47, 45, 'tea');
  addBushLineH(54, 60, 58, 'small');
  addBushLineH(66, 71, 58, 'small');

  /* ========================================================================
     7. 工艺品、蜂箱、木路灯、蘑菇原木、花桶、季节盆栽与雕像
     ======================================================================== */
  const craftables: SdvCraftable[] = [
    // ① 温室左侧 U 形蜂箱矩阵 (#10)
    { x: 17, y: 9, id: 10, solid: true }, { x: 18, y: 9, id: 10, solid: true },
    { x: 19, y: 9, id: 10, solid: true }, { x: 20, y: 9, id: 10, solid: true },
    { x: 21, y: 9, id: 10, solid: true }, { x: 22, y: 9, id: 10, solid: true },
    { x: 17, y: 10, id: 10, solid: true }, { x: 17, y: 11, id: 10, solid: true },
    { x: 17, y: 12, id: 10, solid: true }, { x: 17, y: 13, id: 10, solid: true },
    { x: 17, y: 14, id: 10, solid: true }, { x: 20, y: 14, id: 10, solid: true },
    { x: 21, y: 14, id: 10, solid: true }, { x: 22, y: 14, id: 10, solid: true },

    // ② 农舍门廊粉兔兔(#107) + 图腾柱前 4 座雕像(#160/#161/#164/#280) + 右上大木熊(#31)
    { x: 60, y: 14, id: 107, solid: false },
    { x: 46, y: 12, id: 160, solid: true },
    { x: 48, y: 12, id: 161, solid: true },
    { x: 50, y: 12, id: 164, solid: true },
    { x: 52, y: 12, id: 280, solid: true },
    { x: 76, y: 14, id: 31, solid: true },

    // ③ 沿路暖黄木路灯 (#152)
    { x: 14, y: 15, id: 152, solid: true, isLamp: true },
    { x: 24, y: 15, id: 152, solid: true, isLamp: true },
    { x: 33, y: 15, id: 152, solid: true, isLamp: true },
    { x: 42, y: 15, id: 152, solid: true, isLamp: true },
    { x: 48, y: 15, id: 152, solid: true, isLamp: true },
    { x: 57, y: 15, id: 152, solid: true, isLamp: true },
    { x: 70, y: 15, id: 152, solid: true, isLamp: true },
    { x: 14, y: 24, id: 152, solid: true, isLamp: true },
    { x: 14, y: 31, id: 152, solid: true, isLamp: true },
    { x: 14, y: 38, id: 152, solid: true, isLamp: true },
    { x: 48, y: 24, id: 152, solid: true, isLamp: true },
    { x: 48, y: 36, id: 152, solid: true, isLamp: true },
    { x: 29, y: 49, id: 152, solid: true, isLamp: true },
    { x: 44, y: 49, id: 152, solid: true, isLamp: true },
    { x: 64, y: 55, id: 152, solid: true, isLamp: true },

    // ④ 神龛露台陈设：整排供品金杯/盆栽 + 前排花桶
    { x: 5, y: 9, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 12, y: 9, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 6, y: 10, id: 116, solid: true },
    { x: 7, y: 10, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 9, y: 10, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 10, y: 10, id: 116, solid: true },
    { x: 5, y: 13, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 12, y: 13, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 5, y: 14, id: 152, solid: true, isLamp: true },
    { x: 12, y: 14, id: 152, solid: true, isLamp: true },

    // ⑤ 西侧 4 级庭院满满花桶、盆栽、储物桶与蘑菇原木（彻底填满不留空！）
    { x: 6, y: 21, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 12, y: 21, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 13, y: 20, id: 284, solid: true },
    { x: 6, y: 28, id: 205, fallId: 206, winterId: 200, solid: true },
    { x: 13, y: 28, id: 284, solid: true },
    { x: 6, y: 35, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 12, y: 35, id: 12, solid: true }, // 酿酒桶
    { x: 13, y: 35, id: 284, solid: true },
    { x: 6, y: 42, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 7, y: 42, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 12, y: 42, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 13, y: 42, id: 205, fallId: 206, winterId: 200, solid: true },

    // ⑥ 温室、东湖钢琴台、南湖花艺台与牧场花廊装饰
    { x: 19, y: 15, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 23, y: 15, id: 205, fallId: 206, winterId: 51, solid: true },
    { x: 35, y: 15, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 38, y: 15, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 70, y: 13, id: 205, fallId: 206, winterId: 51, solid: true },
    { x: 63, y: 24, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 69, y: 27, id: 205, fallId: 206, winterId: 200, solid: true },
    { x: 63, y: 32, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 65, y: 32, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 67, y: 32, id: 205, fallId: 206, winterId: 200, solid: true },
    { x: 69, y: 32, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 74, y: 38, id: 284, solid: true },
    { x: 74, y: 40, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 74, y: 42, id: 284, solid: true },
    { x: 74, y: 44, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 74, y: 46, id: 205, fallId: 206, winterId: 200, solid: true },
    { x: 25, y: 57, id: 108, fallId: 109, winterId: 200, solid: true },
    { x: 26, y: 57, id: 204, fallId: 206, winterId: 200, solid: true },
    { x: 27, y: 57, id: 205, fallId: 206, winterId: 200, solid: true },
    { x: 28, y: 57, id: 130, solid: true },
    { x: 29, y: 57, id: 130, solid: true },
    { x: 25, y: 54, id: 12, solid: true },
    { x: 26, y: 54, id: 15, solid: true },

    // ⑦ 稻草人、兔兔玩偶、石箱、干草堆、金杯
    { x: 24, y: 24, id: 8, solid: true },
    { x: 40, y: 21, id: 137, solid: true },
    { x: 33, y: 37, id: 138, solid: true },
    { x: 25, y: 36, id: 107, solid: false },
    { x: 54, y: 23, id: 8, solid: true },
    { x: 3, y: 44, id: 232, solid: true },
    { x: 4, y: 44, id: 232, solid: true },
    { x: 5, y: 44, id: 232, solid: true },
    { x: 6, y: 44, id: 232, solid: true },
    { x: 18, y: 52, id: 45, solid: true },
    { x: 57, y: 41, id: 45, solid: true },
    { x: 64, y: 45, id: 45, solid: true },
    { x: 37, y: 48, id: 116, solid: true },
  ];

  /* ========================================================================
     8. 满满当当的星露谷精致家具（西侧 4 间露天书房全部填满！+ 钢琴、盛宴、圣诞树、蘑菇灯）
     ======================================================================== */
  const furniture: SdvFurniture[] = [
    // ① 西侧房间 1 (y=18..22)：法师大书架 + 豪华书架 + 魔药桌 + 茶几 + 绿叶花槽
    { x: 7, y: 18, sheet: 'wizardFurniture', id: 6, w: 3, h: 3, solidH: 1 },
    { x: 10, y: 18, sheet: 'furniture', id: 1285, w: 2, h: 3, solidH: 1 },
    { x: 7, y: 21, sheet: 'furniture', id: 724, w: 2, h: 2, solidH: 1 },
    { x: 10, y: 21, sheet: 'wizardFurniture', id: 126, w: 3, h: 2, solidH: 1 },

    // ② 西侧房间 2 (y=25..29)：三连满墙书架（豪华 + 绿叶祝尼魔 + 艺术书架）+ 橡木长椅 + 小茶桌
    { x: 7, y: 25, sheet: 'furniture', id: 1285, w: 2, h: 3, solidH: 1 },
    { x: 9, y: 25, sheet: 'junimoFurniture', id: 54, w: 2, h: 3, solidH: 1 },
    { x: 11, y: 25, sheet: 'furniture', id: 1283, w: 2, h: 3, solidH: 1 },
    { x: 7, y: 28, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 10, y: 28, sheet: 'furniture', id: 1222, w: 2, h: 2, solidH: 1 },

    // ③ 西侧房间 3 (y=32..36)：法师书架 + 绿叶树盆栽 + 茶桌 + 绿叶长凳
    { x: 7, y: 32, sheet: 'wizardFurniture', id: 9, w: 2, h: 3, solidH: 1 },
    { x: 9, y: 32, sheet: 'junimoFurniture', id: 145, w: 3, h: 3, solidH: 1 }, // 祝尼魔绿树盆栽！
    { x: 8, y: 35, sheet: 'furniture', id: 1222, w: 2, h: 2, solidH: 1 },

    // ④ 西侧房间 4 (y=39..43)：经典红桌布大圆桌 (Sun/Festive Table) + 绿叶花槽 + 豪华书架
    { x: 7, y: 39, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 10, y: 39, sheet: 'furniture', id: 1285, w: 2, h: 3, solidH: 1 },
    { x: 8, y: 41, sheet: 'furniture', id: 1128, w: 2, h: 2, solidH: 1 }, // 红圆桌！

    // ⑤ 爷爷神龛大露台长椅
    { x: 7, y: 12, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 10, y: 12, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },

    // ⑥ 洞穴旁书架 + 农舍右墙圣诞树与露天书房
    { x: 36, y: 11, sheet: 'junimoFurniture', id: 54, w: 2, h: 3, solidH: 1 },
    { x: 67, y: 9, sheet: 'furniture', id: 1440, w: 3, h: 5, solidH: 1 },
    { x: 71, y: 10, sheet: 'furniture', id: 1283, w: 2, h: 3, solidH: 1 },
    { x: 73, y: 10, sheet: 'furniture', id: 1285, w: 2, h: 3, solidH: 1 },
    { x: 71, y: 13, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },

    // ⑦ 中央露天书房 + 四季常绿祝尼魔装饰屋 + 迷你彩色祝尼魔玩偶
    { x: 27, y: 24, sheet: 'furniture', id: 1285, w: 2, h: 3, solidH: 1 },
    { x: 29, y: 24, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 27, y: 27, sheet: 'furniture', id: 724, w: 2, h: 2, solidH: 1 },
    { x: 27, y: 31, sheet: 'junimoFurniture', id: 6, w: 3, h: 4, solidH: 1 },
    { x: 38, y: 39, sheet: 'junimoFurniture', id: 6, w: 3, h: 4, solidH: 1 },
    { x: 29, y: 35, sheet: 'junimoFurniture', id: 174, w: 1, h: 1, solidH: 0 },
    { x: 33, y: 35, sheet: 'junimoFurniture', id: 175, w: 1, h: 1, solidH: 0 },
    { x: 43, y: 27, sheet: 'junimoFurniture', id: 176, w: 1, h: 1, solidH: 0 },
    { x: 39, y: 42, sheet: 'junimoFurniture', id: 177, w: 1, h: 1, solidH: 0 },
    { x: 64, y: 29, sheet: 'junimoFurniture', id: 178, w: 1, h: 1, solidH: 0 },
    { x: 35, y: 12, sheet: 'junimoFurniture', id: 175, w: 1, h: 1, solidH: 0 },

    // ⑧ 东侧湖畔立式钢琴 & 茶桌 + 南湖盛宴长桌 & 钢琴 & 圣诞树 + 南湖左下咖啡角
    { x: 64, y: 26, sheet: 'furniture3', id: 41, w: 4, h: 3, solidH: 1 },
    { x: 65, y: 29, sheet: 'furniture', id: 1222, w: 2, h: 2, solidH: 1 },
    { x: 30, y: 46, sheet: 'furniture3', id: 143, w: 5, h: 3, solidH: 1 },
    { x: 38, y: 46, sheet: 'furniture3', id: 41, w: 4, h: 3, solidH: 1 },
    { x: 42, y: 44, sheet: 'furniture', id: 1440, w: 3, h: 5, solidH: 1 },
    { x: 27, y: 53, sheet: 'furniture', id: 724, w: 2, h: 2, solidH: 1 },
    { x: 32, y: 14, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 25, y: 47, sheet: 'furniture', id: 197, w: 2, h: 2, solidH: 1 },

    // ⑨ 1.6 标志性高脚红斑蘑菇灯 (junimoFurniture 117/118)
    { x: 14, y: 19, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },
    { x: 14, y: 33, sheet: 'junimoFurniture', id: 118, w: 1, h: 3, solidH: 1 },
    { x: 24, y: 21, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },
    { x: 31, y: 26, sheet: 'junimoFurniture', id: 118, w: 1, h: 3, solidH: 1 },
    { x: 39, y: 10, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },
    { x: 44, y: 22, sheet: 'junimoFurniture', id: 118, w: 1, h: 3, solidH: 1 },
    { x: 54, y: 21, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },
    { x: 63, y: 25, sheet: 'junimoFurniture', id: 118, w: 1, h: 3, solidH: 1 },
    { x: 72, y: 42, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },
    { x: 48, y: 42, sheet: 'junimoFurniture', id: 118, w: 1, h: 3, solidH: 1 },
    { x: 53, y: 38, sheet: 'junimoFurniture', id: 117, w: 1, h: 3, solidH: 1 },

    // ⑩ 补满剩余全部露台与广场的精致庭院家具（图腾前露台、西南酿酒台、南湖咖啡台、东侧果园角）
    { x: 43, y: 13, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 46, y: 13, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 49, y: 13, sheet: 'furniture', id: 1222, w: 2, h: 2, solidH: 1 },
    { x: 7, y: 45, sheet: 'junimoFurniture', id: 145, w: 3, h: 3, solidH: 1 },
    { x: 10, y: 46, sheet: 'furniture', id: 724, w: 2, h: 2, solidH: 1 },
    { x: 12, y: 45, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 24, y: 52, sheet: 'junimoFurniture', id: 145, w: 3, h: 3, solidH: 1 },
    { x: 27, y: 55, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 56, y: 35, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 58, y: 35, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 42, y: 43, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 45, y: 45, sheet: 'junimoFurniture', id: 145, w: 3, h: 3, solidH: 1 },
    { x: 64, y: 35, sheet: 'junimoFurniture', id: 119, w: 2, h: 2, solidH: 1 },
    { x: 46, y: 54, sheet: 'furniture', id: 192, w: 2, h: 2, solidH: 1 },
    { x: 46, y: 14, sheet: 'junimoFurniture', id: 179, w: 1, h: 1, solidH: 0 },
    { x: 60, y: 36, sheet: 'junimoFurniture', id: 180, w: 1, h: 1, solidH: 0 },
    { x: 22, y: 47, sheet: 'junimoFurniture', id: 174, w: 1, h: 1, solidH: 0 },
  ];

  /* ========================================================================
     9. 丰盛四季森林与樱花/秋枫边框 + 巨型蘑菇树 + 绿雨蕨树
     ======================================================================== */
  const trees: SdvTree[] = [
    // 左边缘浪漫樱花树排
    { x: 2, y: 9, kind: 'cherry' },
    { x: 2, y: 16, kind: 'cherry' },
    { x: 2, y: 22, kind: 'cherry' },
    { x: 3, y: 27, kind: 'cherry' },
    { x: 2, y: 45, kind: 'cherry' },
    { x: 2, y: 52, kind: 'cherry' },
    { x: 2, y: 59, kind: 'cherry' },
    // 右上与右边缘樱花树 & 松枫林
    { x: 58, y: 4, kind: 'cherry' },
    { x: 64, y: 4, kind: 'cherry' },
    { x: 70, y: 4, kind: 'cherry' },
    { x: 76, y: 4, kind: 'cherry' },
    { x: 77, y: 10, kind: 'maple' },
    { x: 77, y: 19, kind: 'cherry' },
    { x: 77, y: 26, kind: 'cherry' },
    { x: 77, y: 32, kind: 'pine' },
    { x: 77, y: 40, kind: 'cherry' },
    { x: 77, y: 47, kind: 'pine' },
    { x: 77, y: 56, kind: 'cherry' },
    // 底部满排樱花/秋枫果树边框
    { x: 6, y: 62, kind: 'cherry' },
    { x: 10, y: 62, kind: 'cherry' },
    { x: 14, y: 62, kind: 'cherry' },
    { x: 18, y: 62, kind: 'cherry' },
    { x: 22, y: 62, kind: 'cherry' },
    { x: 34, y: 62, kind: 'cherry' },
    { x: 38, y: 62, kind: 'cherry' },
    { x: 44, y: 62, kind: 'cherry' },
    { x: 48, y: 62, kind: 'cherry' },
    { x: 53, y: 62, kind: 'cherry' },
    { x: 58, y: 62, kind: 'cherry' },
    { x: 63, y: 62, kind: 'cherry' },
    { x: 67, y: 62, kind: 'cherry' },
    { x: 71, y: 62, kind: 'cherry' },
    { x: 75, y: 62, kind: 'cherry' },
    // 顶部悬崖后方密林
    { x: 4, y: 4, kind: 'oak' },
    { x: 9, y: 4, kind: 'pine' },
    { x: 14, y: 4, kind: 'maple' },
    { x: 19, y: 4, kind: 'oak' },
    { x: 25, y: 4, kind: 'pine' },
    { x: 31, y: 4, kind: 'maple' },
    { x: 36, y: 4, kind: 'oak' },
    { x: 45, y: 4, kind: 'maple' },
    { x: 52, y: 4, kind: 'oak' },
    // 标志性巨型红蘑菇树集群
    { x: 13, y: 10, kind: 'mushroom' },
    { x: 19, y: 20, kind: 'mushroom' },
    { x: 39, y: 23, kind: 'mushroom' },
    { x: 27, y: 45, kind: 'mushroom' },
    { x: 22, y: 52, kind: 'mushroom' },
    { x: 25, y: 56, kind: 'mushroom' },
    { x: 35, y: 54, kind: 'mushroom' },
    { x: 48, y: 49, kind: 'mushroom' },
    { x: 55, y: 57, kind: 'mushroom' },
    // 1.6 绿雨卷曲蕨树
    { x: 23, y: 13, kind: 'fern' },
    { x: 32, y: 11, kind: 'fern' },
    { x: 48, y: 34, kind: 'fern' },
    // 园内错落庭院树
    { x: 4, y: 11, kind: 'pine' },
    { x: 14, y: 13, kind: 'pine' },
    { x: 36, y: 10, kind: 'pine' },
    { x: 43, y: 10, kind: 'pine' },
    { x: 75, y: 10, kind: 'oak' },
    { x: 20, y: 27, kind: 'oak' },
    { x: 22, y: 29, kind: 'maple' },
    { x: 19, y: 33, kind: 'pine' },
    { x: 22, y: 34, kind: 'oak' },
    { x: 25, y: 34, kind: 'cherry' },
    { x: 38, y: 35, kind: 'pine' },
    { x: 52, y: 20, kind: 'pine' },
    { x: 52, y: 25, kind: 'pine' },
    { x: 52, y: 30, kind: 'apple' },
    { x: 64, y: 34, kind: 'orange' },
    { x: 68, y: 35, kind: 'maple' },
    { x: 75, y: 34, kind: 'pine' },
    { x: 20, y: 49, kind: 'oak' },
    { x: 32, y: 53, kind: 'pine' },
    { x: 46, y: 53, kind: 'pine' },
    { x: 48, y: 50, kind: 'pine' },
    { x: 67, y: 39, kind: 'orange' },
    { x: 71, y: 57, kind: 'oak' },
    { x: 74, y: 57, kind: 'pine' },
    // 额外密植庭院果树、红枫、樱花、蘑菇树与绿雨蕨树（彻底消除每处稀疏空地！）
    { x: 15, y: 10, kind: 'cherry' },
    { x: 38, y: 13, kind: 'apple' },
    { x: 43, y: 13, kind: 'maple' },
    { x: 73, y: 14, kind: 'orange' },
    { x: 18, y: 29, kind: 'cherry' },
    { x: 21, y: 31, kind: 'apple' },
    { x: 19, y: 36, kind: 'maple' },
    { x: 23, y: 36, kind: 'mushroom' },
    { x: 29, y: 36, kind: 'orange' },
    { x: 41, y: 34, kind: 'fern' },
    { x: 47, y: 39, kind: 'maple' },
    { x: 47, y: 45, kind: 'cherry' },
    { x: 54, y: 19, kind: 'cherry' },
    { x: 62, y: 19, kind: 'apple' },
    { x: 62, y: 23, kind: 'maple' },
    { x: 53, y: 35, kind: 'orange' },
    { x: 65, y: 36, kind: 'cherry' },
    { x: 70, y: 35, kind: 'apple' },
    { x: 72, y: 37, kind: 'fern' },
    { x: 75, y: 38, kind: 'maple' },
    { x: 75, y: 44, kind: 'orange' },
    { x: 76, y: 48, kind: 'cherry' },
    { x: 5, y: 46, kind: 'maple' },
    { x: 14, y: 46, kind: 'cherry' },
    { x: 18, y: 47, kind: 'apple' },
    { x: 23, y: 47, kind: 'pine' },
    { x: 28, y: 50, kind: 'cherry' },
    { x: 30, y: 56, kind: 'maple' },
    { x: 46, y: 56, kind: 'cherry' },
    { x: 48, y: 54, kind: 'orange' },
    { x: 28, y: 59, kind: 'oak' },
    { x: 49, y: 59, kind: 'maple' },
    { x: 53, y: 56, kind: 'apple' },
    { x: 58, y: 58, kind: 'cherry' },
    { x: 63, y: 58, kind: 'orange' },
    { x: 68, y: 58, kind: 'maple' },
    { x: 73, y: 56, kind: 'mushroom' },
    { x: 76, y: 55, kind: 'pine' },
    { x: 6, y: 58, kind: 'apple' },
    { x: 12, y: 58, kind: 'orange' },
    { x: 18, y: 58, kind: 'cherry' },
  ];

  /* ========================================================================
     9b. 道路两侧 & 庭院花境四季装饰盆栽（自动避开建筑/树木/家具/耕地，零重叠！）
     ======================================================================== */
  const SEASONAL_PALETTE: [number, number, number, number][] = [
    [204, 205, 206, 207], // E: 标志性四季木花箱（春黄花/夏蓝花/秋红蘑菇/冬小松）
    [192, 193, 194, 203], // C: 粉花/向日葵/紫金菊/冬青红果
    [184, 185, 186, 187], // A: 翠叶/粉花/紫红花/冬蓝花
    [200, 201, 202, 203], // D: 圆球灌木盆栽/红果冬青
    [108, 48, 108, 207],  // F: 百花木桶/粉花木桶/冬小松
    [188, 189, 190, 187], // B: 绿丛/青果/秋红叶/冬蓝花
  ];

  const occupied = new Set<string>();
  for (const c of craftables) occupied.add(`${c.x},${c.y}`);
  for (const bs of bushes) occupied.add(`${bs.x},${bs.y}`);
  for (const t of trees) occupied.add(`${t.x},${t.y}`);
  for (const b of buildings) {
    for (let yy = b.y; yy < b.y + b.h; yy += 1) {
      for (let xx = b.x; xx < b.x + b.w; xx += 1) occupied.add(`${xx},${yy}`);
    }
  }
  for (const f of furniture) {
    for (let yy = f.y; yy < f.y + f.h; yy += 1) {
      for (let xx = f.x; xx < f.x + f.w; xx += 1) occupied.add(`${xx},${yy}`);
    }
  }

  const addRoadsidePlant = (x: number, y: number, idx: number, solid = false) => {
    if (!sdvInBounds(x, y)) return;
    const key = `${x},${y}`;
    if (occupied.has(key) || fence[sdvIdx(x, y)] > 0 || hoeDirt[sdvIdx(x, y)] > 0) return;
    occupied.add(key);
    const [sp, su, fa, wi] = SEASONAL_PALETTE[idx % SEASONAL_PALETTE.length]!;
    craftables.push({ x, y, id: sp, summerId: su, fallId: fa, winterId: wi, solid });
  };

  // ① 北山出口石道两侧 (x=39 & x=42, y=6..14)
  for (let y = 7; y <= 14; y += 2) {
    addRoadsidePlant(39, y, y);
    addRoadsidePlant(42, y, y + 3);
  }

  // ② 东西主大道北沿 (y=15)：神龛前、蜂箱温室前、洞穴口、图腾柱前、农舍东侧花墙
  for (const x of [4, 6, 7, 11, 13, 16, 17, 18, 19, 23, 24, 34, 35, 36, 38, 43, 44, 45, 47, 51, 53, 55, 69, 71, 72, 73, 74, 75]) {
    addRoadsidePlant(x, 15, x);
  }

  // ③ 东西主大道南沿 (y=18)：顺着木围栏空档种满花箱与季节盆栽
  for (const x of [4, 5, 6, 8, 10, 12, 14, 17, 18, 20, 22, 24, 26, 37, 38, 39, 42, 43, 48, 52, 53, 54, 63, 71, 73, 75]) {
    addRoadsidePlant(x, 18, x + 2);
  }

  // ④ 西侧南北石板大道双侧 (x=14 庭院花边 & x=17 农田花边)
  for (const y of [19, 21, 22, 25, 26, 29, 32, 33, 36, 39, 40, 42, 43]) {
    addRoadsidePlant(14, y, y + 1);
  }
  for (const y of [19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 46]) {
    addRoadsidePlant(17, y, y + 4);
  }

  // ⑤ 东侧林荫主大道双侧 (x=48 左侧全线花带 & x=52 右侧全线花带！)
  for (const y of [19, 20, 22, 23, 26, 27, 28, 31, 32, 33, 35, 38, 39, 40, 43, 45, 46, 48, 52, 54, 56, 57]) {
    addRoadsidePlant(48, y, y * 2);
  }
  for (const y of [19, 21, 22, 23, 26, 27, 29, 31, 32, 33, 35, 36, 38, 40, 42, 53, 55, 57]) {
    addRoadsidePlant(52, y, y * 2 + 3);
  }

  // ⑥ 东侧大木屋与钢琴露台道路花边 (y=26 & y=33)
  for (const x of [54, 56, 58, 60, 62]) {
    addRoadsidePlant(x, 26, x + 1);
  }
  for (const x of [61, 62, 64, 66, 68, 70]) {
    addRoadsidePlant(x, 33, x + 4);
  }

  // ⑦ 中央花田小径 (x=31) 与南侧主横道 (y=45) 花艺花盆带
  for (const y of [20, 22, 24, 30, 32, 36]) {
    addRoadsidePlant(31, y, y + 5);
  }
  for (const x of [18, 20, 22, 24, 26, 28, 30, 32, 34, 38, 40, 42, 44, 46]) {
    addRoadsidePlant(x, 45, x + 3);
  }

  // ⑧ 南湖盛宴露台两侧、西南畜牧区路沿、以及大南湖南岸花境 (y=48..58)
  for (const x of [24, 26, 28, 45, 47]) {
    addRoadsidePlant(x, 49, x);
  }
  for (const x of [18, 20, 22]) {
    addRoadsidePlant(x, 48, x + 2);
  }
  for (const x of [31, 33, 35, 37, 43, 45, 47]) {
    addRoadsidePlant(x, 58, x + 1);
  }
  for (const y of [38, 41, 45, 47]) {
    addRoadsidePlant(73, y, y + 2);
  }

  // ⑨ 额外全图丰盛填缝花境与农庄工艺品（确保全图从北到南、从东到西处处繁花锦簇不留空！）
  // 东侧果园 & 东南谷仓周边干草堆、蜂箱、木桶与花箱
  for (const [cx, cy, cid] of [
    [57, 36, 10], [58, 36, 10], [59, 36, 10], // 东侧果园蜂箱组
    [66, 36, 45], [67, 36, 45], [70, 39, 45], [71, 39, 45], // 谷仓旁金黄干草堆
    [54, 41, 45], [55, 41, 45], [57, 42, 12], [57, 43, 15], // 筒仓与谷仓旁农具桶
    [6, 47, 12], [8, 47, 15], [9, 47, 12], [11, 47, 15], [13, 47, 45], // 西南酿酒区
    [18, 50, 45], [19, 50, 45], [18, 46, 12], [19, 46, 15], // 西南石井旁干草与木桶
    [74, 37, 10], [74, 39, 10], [74, 41, 12], [74, 43, 15], [74, 45, 10], [74, 47, 10], // 东木栈道全满
    [73, 55, 284], [74, 55, 108], [75, 54, 284], // 紫鱼塘下方蘑菇原木与花桶
    [25, 55, 12], [26, 55, 15], [25, 56, 284], [29, 53, 108], [29, 55, 48], // 南湖咖啡木台全满
    [43, 11, 160], [45, 11, 161], [53, 14, 108], [55, 14, 48], // 图腾广场雕像花桶
  ] as [number, number, number][]) {
    const key = `${cx},${cy}`;
    if (!occupied.has(key) && fence[sdvIdx(cx, cy)] === 0 && hoeDirt[sdvIdx(cx, cy)] === 0) {
      occupied.add(key);
      craftables.push({ x: cx, y: cy, id: cid, solid: false });
    }
  }

  // 全图剩余庭院空隙、草地边缘与牧场边界密植四季花箱/粉花桶/季节盆栽（自动避开全部道路、耕地、建筑与交互区！）
  const fillPlantZone = (x0: number, y0: number, x1: number, y1: number, strideX = 2, strideY = 2) => {
    for (let y = y0; y <= y1; y += strideY) {
      for (let x = x0; x <= x1; x += strideX) {
        if (!sdvInBounds(x, y)) continue;
        if (floor[sdvIdx(x, y)] === 1) continue; // 不挡石板主干道
        addRoadsidePlant(x, y, x * 3 + y * 5, false);
      }
    }
  };
  fillPlantZone(14, 10, 16, 14, 1, 2); // 神龛与蜂箱之间花廊
  fillPlantZone(33, 10, 38, 14, 2, 2); // 温室与北路之间花林
  fillPlantZone(42, 11, 46, 14, 2, 2); // 图腾柱左侧花境
  fillPlantZone(69, 10, 75, 14, 2, 2); // 农舍右侧花园花境
  fillPlantZone(18, 26, 25, 37, 2, 2); // 中西密林林下野花盆栽
  fillPlantZone(25, 31, 31, 36, 2, 2); // 中央书房下方花境
  fillPlantZone(34, 38, 41, 43, 2, 2); // 中南祝尼魔花园花境
  fillPlantZone(42, 41, 47, 48, 2, 2); // 中东鱼塘下方花境
  fillPlantZone(53, 19, 54, 33, 1, 2); // 东侧农田左侧全线花带
  fillPlantZone(61, 19, 63, 24, 1, 2); // 东侧农田与大木屋之间花廊
  fillPlantZone(53, 34, 75, 37, 2, 2); // 东侧果园与石井花境
  fillPlantZone(69, 34, 76, 41, 2, 2); // 东池塘下方花境
  fillPlantZone(18, 45, 28, 49, 2, 2); // 西南石井与南湖之间花境
  fillPlantZone(45, 50, 48, 57, 2, 2); // 大南湖右侧林荫花境
  fillPlantZone(24, 51, 30, 58, 2, 2); // 大南湖左侧花艺角
  fillPlantZone(53, 57, 75, 58, 2, 1); // 东南牧场底沿全线花墙
  fillPlantZone(53, 49, 56, 56, 2, 2); // 东南牧场左沿花境
  fillPlantZone(71, 42, 72, 57, 1, 2); // 东南牧场右侧花墙
  fillPlantZone(4, 57, 22, 58, 2, 1);  // 西南牧场底沿全线花墙

  /* ========================================================================
     10. 通行碰撞计算（保证 6 座核心建筑 & 主干道 100% 畅通！）
     ======================================================================== */
  const bLayer = farmMap.layers.find((l) => l.id === 'Buildings');
  if (bLayer) {
    for (const [x, y] of bLayer.tiles) {
      if (sdvInBounds(x, y)) walkable[sdvIdx(x, y)] = 0;
    }
    for (const [x, y] of bLayer.animTiles) {
      if (sdvInBounds(x, y)) walkable[sdvIdx(x, y)] = 0;
    }
  }
  for (let y = 51; y <= 57; y += 1) {
    for (let x = 33; x <= 45; x += 1) walkable[sdvIdx(x, y)] = 0;
  }
  for (let y = 28; y <= 32; y += 1) {
    for (let x = 70; x <= 75; x += 1) walkable[sdvIdx(x, y)] = 0;
  }
  for (let y = 0; y < SDV_ROWS; y += 1) {
    for (let x = 0; x < SDV_COLS; x += 1) {
      if (x < 3 || x >= SDV_COLS - 2) walkable[sdvIdx(x, y)] = 0;
      if (y < 6 && (x < 40 || x > 41)) walkable[sdvIdx(x, y)] = 0;
      if (y >= SDV_ROWS - 3 && (x < 40 || x > 41)) walkable[sdvIdx(x, y)] = 0;
    }
  }

  fillRect(walkable, 4, 9, 10, 7, 1);
  fillRect(walkable, 7, 7, 4, 2, 0);

  for (let i = 0; i < size; i += 1) {
    if (fence[i]) walkable[i] = 0;
  }
  for (const b of buildings) {
    fillRect(walkable, b.x, b.y, b.w, b.h, 0);
  }
  for (const t of trees) {
    if (sdvInBounds(t.x, t.y)) walkable[sdvIdx(t.x, t.y)] = 0;
  }
  for (const bs of bushes) {
    if (bs.solid && sdvInBounds(bs.x, bs.y)) walkable[sdvIdx(bs.x, bs.y)] = 0;
  }
  for (const c of craftables) {
    if (c.solid && sdvInBounds(c.x, c.y)) walkable[sdvIdx(c.x, c.y)] = 0;
  }
  for (const o of objects) {
    if (o.solid && sdvInBounds(o.x, o.y)) walkable[sdvIdx(o.x, o.y)] = 0;
  }
  for (const f of furniture) {
    const sh = f.solidH ?? 1;
    if (sh > 0) fillRect(walkable, f.x, f.y + f.h - sh, f.w, sh, 0);
  }

  // 确保主干道与 6 座核心建筑交互点 100% 畅通
  fillRect(walkable, 15, 16, 2, 31, 1);
  fillRect(walkable, 49, 16, 3, 45, 1);
  fillRect(walkable, 5, 16, 68, 2, 1);
  fillRect(walkable, 40, 1, 2, 17, 1);
  fillRect(walkable, 51, 24, 22, 2, 1);
  fillRect(walkable, 32, 18, 1, 21, 1);
  fillRect(walkable, 40, 29, 9, 1, 1);
  fillRect(walkable, 16, 44, 34, 1, 1);
  fillRect(walkable, 24, 50, 26, 2, 1);
  walkable[sdvIdx(SDV_SPAWN_P1.x, SDV_SPAWN_P1.y)] = 1;
  walkable[sdvIdx(SDV_SPAWN_P2.x, SDV_SPAWN_P2.y)] = 1;
  for (const lm of SDV_LANDMARKS) {
    walkable[sdvIdx(lm.interactTile.x, lm.interactTile.y)] = 1;
    if (sdvInBounds(lm.interactTile.x, lm.interactTile.y + 1)) {
      walkable[sdvIdx(lm.interactTile.x, lm.interactTile.y + 1)] = 1;
    }
  }

  cachedBlueprint = {
    floor,
    hoeDirt,
    grass,
    fence,
    walkable,
    buildings,
    trees,
    bushes,
    craftables,
    furniture,
    objects,
    crops,
    giantCrops,
  };
  return cachedBlueprint;
}

export function createSdvAnimals(): SdvAnimal[] {
  const mk = (
    kind: SdvAnimalKind,
    x: number,
    y: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    phase: number
  ): SdvAnimal => ({
    kind,
    x,
    y,
    minX,
    maxX,
    minY,
    maxY,
    dir: phase % 2 === 0 ? 'right' : 'left',
    vx: 0,
    vy: 0,
    moveTimer: 1.0 + (phase % 3) * 0.6,
    pauseTimer: 0.4 + (phase % 4) * 0.45,
    phase,
  });

  return [
    mk('dog', 57.5, 16.5, 53.5, 62.5, 15.8, 17.5, 0.2),
    mk('pig', 6.8, 54.5, 4.5, 17.5, 53.5, 58.2, 0.5),
    mk('pig', 10.6, 56.2, 4.5, 17.5, 53.5, 58.2, 1.8),
    mk('pig', 14.8, 55.0, 4.5, 17.5, 53.5, 58.2, 3.1),
    mk('pig', 8.8, 57.4, 4.5, 17.5, 53.5, 58.2, 4.4),
    mk('pig', 12.6, 54.2, 4.5, 17.5, 53.5, 58.2, 5.1),
    mk('whiteChicken', 13.5, 54.0, 5.5, 18.0, 53.4, 58.0, 0.9),
    mk('brownChicken', 16.2, 56.8, 5.5, 18.0, 53.4, 58.0, 2.3),
    mk('duck', 8.0, 56.0, 5.5, 18.0, 53.4, 58.0, 3.6),
    mk('duck', 15.2, 54.5, 5.5, 18.0, 53.4, 58.0, 4.9),
    mk('whiteChicken', 10.2, 53.8, 5.5, 18.0, 53.4, 58.0, 5.6),
    mk('pig', 58.2, 46.5, 53.5, 70.5, 44.5, 57.5, 0.7),
    mk('pig', 62.5, 48.2, 53.5, 70.5, 44.5, 57.5, 1.9),
    mk('pig', 66.8, 50.5, 53.5, 70.5, 44.5, 57.5, 3.3),
    mk('pig', 60.4, 53.2, 53.5, 70.5, 44.5, 57.5, 4.8),
    mk('pig', 68.2, 54.8, 53.5, 70.5, 44.5, 57.5, 5.9),
    mk('pig', 56.5, 48.5, 53.5, 70.5, 44.5, 57.5, 2.5),
    mk('pig', 64.2, 47.0, 53.5, 70.5, 44.5, 57.5, 3.8),
    mk('brownCow', 60.5, 49.5, 53.5, 70.5, 45.0, 57.5, 5.4),
    mk('whiteCow', 67.2, 52.4, 53.5, 70.5, 45.0, 57.5, 1.6),
    mk('sheep', 63.8, 51.8, 53.5, 70.5, 46.0, 57.5, 2.2),
    mk('duck', 58.8, 53.8, 53.5, 70.5, 46.0, 57.5, 4.4),
    mk('brownChicken', 69.2, 51.2, 53.5, 70.5, 46.0, 57.5, 0.3),
    mk('whiteCow', 56.2, 51.2, 53.5, 70.5, 45.0, 57.5, 1.2),
    mk('brownCow', 64.5, 53.6, 53.5, 70.5, 45.0, 57.5, 2.7),
    mk('whiteCow', 69.0, 48.0, 53.5, 70.5, 45.0, 57.5, 4.1),
    mk('sheep', 54.5, 54.5, 53.5, 70.5, 46.0, 57.5, 1.5),
    mk('sheep', 61.8, 56.0, 53.5, 70.5, 46.0, 57.5, 3.0),
    mk('sheep', 66.2, 56.8, 53.5, 70.5, 46.0, 57.5, 5.2),
    mk('sheep', 58.0, 56.2, 53.5, 70.5, 46.0, 57.5, 4.0),
  ];
}

export function findSdvLandmarkAtTile(tx: number, ty: number): Landmark | null {
  for (const lm of SDV_LANDMARKS) {
    const { x, y, w, h } = lm.bounds;
    if (tx >= x && tx < x + w && ty >= y && ty < y + h) {
      return lm;
    }
  }
  return null;
}

export function findSdvPath(walkable: Uint8Array, start: TilePoint, goal: TilePoint): TilePoint[] {
  const isOk = (x: number, y: number) => sdvInBounds(x, y) && walkable[sdvIdx(x, y)] === 1;
  const sx = Math.max(0, Math.min(SDV_COLS - 1, Math.round(start.x)));
  const sy = Math.max(0, Math.min(SDV_ROWS - 1, Math.round(start.y)));
  let gx = Math.max(0, Math.min(SDV_COLS - 1, Math.round(goal.x)));
  let gy = Math.max(0, Math.min(SDV_ROWS - 1, Math.round(goal.y)));

  if (!isOk(gx, gy)) {
    let best: TilePoint | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= 9 && !best; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (!isOk(nx, ny)) continue;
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

  const total = SDV_COLS * SDV_ROWS;
  const parent = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const sIdx = sdvIdx(sx, sy);
  const gIdx = sdvIdx(gx, gy);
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
    const cx = cur % SDV_COLS;
    const cy = (cur - cx) / SDV_COLS;
    for (let i = 0; i < 4; i += 1) {
      const nx = cx + dirs[i]![0]!;
      const ny = cy + dirs[i]![1]!;
      if (!isOk(nx, ny)) continue;
      const ni = sdvIdx(nx, ny);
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
    const cx = cur % SDV_COLS;
    const cy = (cur - cx) / SDV_COLS;
    path.push({ x: cx, y: cy });
    cur = parent[cur]!;
  }
  path.reverse();
  return path;
}

export function getLandmarkById(id: LandmarkId): Landmark | undefined {
  return SDV_LANDMARKS.find((l) => l.id === id);
}

export function seasonIndex(s: Season): number {
  return s === 'spring' ? 0 : s === 'summer' ? 1 : s === 'fall' ? 2 : 3;
}

/**
 * LPC 手绘农作物、水景木桥/小船、庭院家具、照明火炬、单玩家角色与 4 向动态农场动物渲染器。
 */
import { getShirtPreset } from '@/lib/character-presets';
import type { Season } from '@/lib/icons';
import type { CharacterAppearance } from '@/types/love';
import { LPC_TILE, type LpcSheets, type SeasonalSheets } from './loader';

const T = LPC_TILE;

export type Direction = 'down' | 'up' | 'left' | 'right';

export type CropKind = 'tomato' | 'potato' | 'carrot' | 'artichoke' | 'pepper' | 'cucumber' | 'corn';

export type PropKind =
  | 'scarecrow'
  | 'sign-post'
  | 'notice-board'
  | 'clothesline'
  | 'bookshelf'
  | 'barrels-stack'
  | 'barrel'
  | 'bucket'
  | 'chest'
  | 'banquet-table'
  | 'round-table'
  | 'garden-bench'
  | 'chair'
  | 'flower-vase'
  | 'torch-post'
  | 'firewood'
  | 'sacks'
  | 'crate-tomato'
  | 'crate-carrot'
  | 'crate-corn'
  | 'crate-pepper'
  | 'crate-artichoke'
  | 'boulder-grey'
  | 'boulder-brown'
  | 'boat-left'
  | 'boat-right'
  | 'fish-school'
  | 'water-reed'
  | 'arched-bridge'
  | 'dock-pier';

export interface PropPlacement {
  x: number;
  y: number;
  kind: PropKind;
  /** 是否阻挡玩家通行 */
  solid?: boolean;
  /** 排序脚点偏移（tile） */
  sortOffsetY?: number;
}

export type AnimalKind = 'pig' | 'cow' | 'sheep' | 'chicken' | 'dog';

export interface AnimalInstance {
  kind: AnimalKind;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  dir: Direction;
  vx: number;
  vy: number;
  moveTimer: number;
  pauseTimer: number;
  phase: number;
}

/**
 * 绘制成熟的 LPC 手绘农作物（春季/夏季/秋季繁茂生长，冬季保留微霜冬芽或干枯稻茬）
 */
export function drawCropSprite(
  ctx: CanvasRenderingContext2D,
  sheets: LpcSheets,
  kind: CropKind,
  tx: number,
  ty: number,
  season: Season,
  time: number
): void {
  const P = sheets.plants;
  const dx = tx * T;
  const dy = ty * T;
  const sway = Math.round(Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5) * 1.1);

  if (season === 'winter') {
    // 冬季农田：仅少量耐寒冬芽（row 1 嫩芽）
    const col = (tx + ty) % 6;
    ctx.globalAlpha = 0.72;
    ctx.drawImage(P, col * T, 1 * T, T, T, dx, dy, T, T);
    ctx.globalAlpha = 1;
    return;
  }

  // 春季稍幼（row 5-7 交替），夏秋全成熟（row 7 满载果实）
  const stageRow = season === 'spring' && (tx + ty) % 3 === 0 ? 5 : 7;

  switch (kind) {
    case 'tomato':
      ctx.drawImage(P, 0 * T, (stageRow - 1) * T, T, 2 * T, dx + sway, dy - T, T, 2 * T);
      break;
    case 'potato':
      ctx.drawImage(P, 1 * T, stageRow * T, T, T, dx, dy, T, T);
      break;
    case 'carrot':
      ctx.drawImage(P, 2 * T, stageRow * T, T, T, dx, dy, T, T);
      break;
    case 'artichoke':
      ctx.drawImage(P, 3 * T, stageRow * T, T, T, dx, dy, T, T);
      break;
    case 'pepper':
      ctx.drawImage(P, 4 * T, (stageRow - 1) * T, T, 2 * T, dx + sway, dy - T, T, 2 * T);
      break;
    case 'cucumber':
      ctx.drawImage(P, 5 * T, stageRow * T, T, T, dx, dy, T, T);
      break;
    case 'corn':
      ctx.drawImage(P, 6 * T, (stageRow - 1) * T, T, 2 * T, dx + sway, dy - T, T, 2 * T);
      break;
  }
}

/**
 * 绘制庭院家具、水景、农具、灯柱与石块精灵
 */
export function drawPropSprite(
  ctx: CanvasRenderingContext2D,
  sheets: LpcSheets,
  seasonal: SeasonalSheets,
  p: PropPlacement,
  time: number,
  isNight: boolean
): void {
  const dx = Math.round(p.x * T);
  const dy = Math.round(p.y * T);

  switch (p.kind) {
    case 'scarecrow':
      ctx.drawImage(sheets.signpost, 3 * T, 0, T, 2 * T, dx, dy - T, T, 2 * T);
      break;
    case 'sign-post':
      ctx.drawImage(sheets.signpost, 0, 0, T, T, dx, dy, T, T);
      break;
    case 'notice-board':
      ctx.drawImage(sheets.signpost, 1 * T, 1 * T, T, T, dx, dy, T, T);
      break;
    case 'clothesline':
      ctx.drawImage(sheets.signpost, 0, 2 * T, 3 * T, 2 * T, dx, dy - T, 3 * T, 2 * T);
      break;
    case 'bookshelf':
      ctx.drawImage(sheets.interior, 1 * T, 6 * T, T, 2 * T, dx, dy - T, T, 2 * T);
      break;
    case 'barrels-stack':
      ctx.drawImage(sheets.interior, 1 * T, 8 * T, 2 * T, 2 * T, dx, dy - T, 2 * T, 2 * T);
      break;
    case 'barrel':
      ctx.drawImage(sheets.barrel, 0, 0, T, T, dx, dy, T, T);
      break;
    case 'bucket':
      ctx.drawImage(sheets.buckets, 0, T, T, T, dx, dy, T, T);
      break;
    case 'chest':
      ctx.drawImage(sheets.chests, 0, 0, T, T, dx, dy, T, T);
      break;
    case 'banquet-table':
      ctx.drawImage(sheets.woodshop, 3 * T, 0, 3 * T, 2 * T, dx, dy - 0.6 * T, 3 * T, 1.8 * T);
      break;
    case 'round-table':
      ctx.drawImage(sheets.interior, 13 * T, 2 * T, T, T, dx, dy, T, T);
      break;
    case 'garden-bench':
      ctx.drawImage(sheets.woodshop, 6 * T, 0, 3 * T, 2 * T, dx, dy - 0.5 * T, 2.4 * T, 1.5 * T);
      break;
    case 'chair':
      ctx.drawImage(sheets.victoria, 6 * T, 1 * T, T, T, dx, dy, T, T);
      break;
    case 'flower-vase':
      ctx.drawImage(sheets.victoria, 2 * T, 3 * T, T, 2 * T, dx, dy - 0.55 * T, T, 1.55 * T);
      break;
    case 'torch-post': {
      // 铸铁庭院灯柱 + 动态火焰暖光
      ctx.drawImage(sheets.lights, 112, 0, 44, 104, dx + 2, dy - 38, 28, 68);
      const r = isNight ? 58 : 22;
      const flick = Math.sin(time * 9 + p.x * 3) * 2.5;
      const g = ctx.createRadialGradient(dx + 16, dy - 26, 2, dx + 16, dy - 26, r + flick);
      g.addColorStop(0, isNight ? 'rgba(255, 224, 135, 0.52)' : 'rgba(255, 210, 110, 0.22)');
      g.addColorStop(1, 'rgba(255, 180, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx + 16, dy - 26, r + flick, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'firewood':
      ctx.drawImage(sheets.farming, 3 * T, 0, 2 * T, 2 * T, dx, dy - 0.6 * T, 1.6 * T, 1.6 * T);
      break;
    case 'sacks':
      ctx.drawImage(sheets.farming, 3 * T, 2 * T, 2 * T, 2 * T, dx, dy - 0.6 * T, 1.6 * T, 1.6 * T);
      break;
    case 'crate-tomato':
      ctx.drawImage(sheets.farming, 13 * T, 10 * T, T, T, dx, dy, T, T);
      break;
    case 'crate-carrot':
      ctx.drawImage(sheets.farming, 9 * T, 10 * T, T, T, dx, dy, T, T);
      break;
    case 'crate-corn':
      ctx.drawImage(sheets.farming, 14 * T, 10 * T, T, T, dx, dy, T, T);
      break;
    case 'crate-pepper':
      ctx.drawImage(sheets.farming, 8 * T, 10 * T, T, T, dx, dy, T, T);
      break;
    case 'crate-artichoke':
      ctx.drawImage(sheets.farming, 10 * T, 10 * T, T, T, dx, dy, T, T);
      break;
    case 'boulder-grey':
      ctx.drawImage(seasonal.rocks, 10 * T, 0, 2 * T, 2 * T, dx, dy - 0.5 * T, 1.6 * T, 1.6 * T);
      break;
    case 'boulder-brown':
      ctx.drawImage(seasonal.rocks, 10 * T, 24 * T, 2 * T, 2 * T, dx, dy - 0.5 * T, 1.6 * T, 1.6 * T);
      break;
    case 'boat-left': {
      const bob = Math.sin(time * 2.1 + p.x) * 2.0;
      ctx.drawImage(sheets.farming, 7 * T, 16 * T, 4 * T, 2 * T, dx, dy + bob, 3.2 * T, 1.6 * T);
      break;
    }
    case 'boat-right': {
      const bob = Math.sin(time * 2.1 + p.x + 1.4) * 2.0;
      ctx.drawImage(sheets.farming, 11 * T, 16 * T, 4 * T, 2 * T, dx, dy + bob, 3.2 * T, 1.6 * T);
      break;
    }
    case 'fish-school': {
      const swim = Math.sin(time * 1.6 + p.x * 2) * 8;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(sheets.farming, 16 * T, 10 * T, 2 * T, T, dx + swim, dy, 1.5 * T, 0.75 * T);
      ctx.globalAlpha = 1;
      break;
    }
    case 'water-reed':
      ctx.drawImage(seasonal.reed, 0, 4 * T, T, T, dx, dy, T, T);
      break;
    case 'arched-bridge':
      ctx.drawImage(sheets.bridges, 3 * T, 0, 3 * T, 3 * T, dx, dy, 3 * T, 2.75 * T);
      break;
    case 'dock-pier':
      ctx.drawImage(sheets.bridges, 3 * T, 4 * T, 3 * T, 3 * T, dx, dy, 3 * T, 2.5 * T);
      break;
  }
}

/* ==========================================================================
   双人角色渲染（LPC Universal Spritesheet 64×64 · 9 帧丝滑四方向行走）
   ========================================================================== */

const lpcVariantCache = new Map<string, HTMLCanvasElement>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 基于开源 hero.png 生成第二角色/换装变体，保留肤色与深色轮廓，仅重绘发色与服装 */
function getStyledHeroSheet(
  base: HTMLImageElement,
  appearance?: CharacterAppearance
): HTMLImageElement | HTMLCanvasElement {
  if (!appearance) return base;
  const shirtHex = getShirtPreset(appearance.shirtId).swatch;
  const key = `${appearance.body}|${appearance.hairColor}|${shirtHex}|${appearance.pantsColor}`;
  const cached = lpcVariantCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = base.naturalWidth || base.width;
  c.height = base.naturalHeight || base.height;
  const g = c.getContext('2d')!;
  g.drawImage(base, 0, 0);

  const imgData = g.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  const [sr, sg, sb] = hexToRgb(shirtHex);
  const [pr, pg, pb] = hexToRgb(appearance.pantsColor);
  const [hr, hg, hb] = hexToRgb(appearance.hairColor);

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]!;
    if (a < 20) continue;
    const r = d[i]!;
    const gv = d[i + 1]!;
    const b = d[i + 2]!;
    // 跳过极暗轮廓线
    if (r < 38 && gv < 38 && b < 38) continue;

    const lum = (0.299 * r + 0.587 * gv + 0.114 * b) / 255;
    // 保留暖肤色区间（高红、偏桃粉）
    const isSkin = r > 170 && gv > 115 && b > 80 && r > gv && gv >= b - 10;
    if (isSkin) continue;

    // 原图服装偏绿/青/蓝或亮灰衣衫 → 映射至上衣色 / 裤色；暗暖棕 → 发色
    if (gv > r + 8 || b > r + 10) {
      const target = b > gv + 8 ? [pr, pg, pb] : [sr, sg, sb];
      d[i] = Math.min(255, Math.round(target[0]! * (0.45 + lum * 0.9)));
      d[i + 1] = Math.min(255, Math.round(target[1]! * (0.45 + lum * 0.9)));
      d[i + 2] = Math.min(255, Math.round(target[2]! * (0.45 + lum * 0.9)));
    } else if (r > b + 14 && lum < 0.62) {
      d[i] = Math.min(255, Math.round(hr * (0.55 + lum * 0.85)));
      d[i + 1] = Math.min(255, Math.round(hg * (0.55 + lum * 0.85)));
      d[i + 2] = Math.min(255, Math.round(hb * (0.55 + lum * 0.85)));
    }
  }
  g.putImageData(imgData, 0, 0);
  lpcVariantCache.set(key, c);
  return c;
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  sheets: LpcSheets,
  worldX: number,
  worldY: number,
  dir: Direction,
  walkPhase: number,
  moving: boolean,
  appearance?: CharacterAppearance,
  meta?: { label?: string; isActive?: boolean; online?: boolean }
): void {
  const row = dir === 'up' ? 8 : dir === 'left' ? 9 : dir === 'down' ? 10 : 11;
  const col = moving ? 1 + (Math.floor(walkPhase) % 8) : 0;
  const sx = col * 64;
  const sy = row * 64;

  // 角色落地柔和椭圆阴影
  ctx.fillStyle = 'rgba(18, 12, 6, 0.30)';
  ctx.beginPath();
  ctx.ellipse(worldX, worldY - 2, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const sheet = getStyledHeroSheet(sheets.hero, appearance);

  // 64×64 角色精灵，脚底位于精灵框 y = 59 处
  const scale = 1.05;
  const dw = Math.round(64 * scale);
  const dh = Math.round(64 * scale);
  const dx = Math.round(worldX - dw / 2);
  const dy = Math.round(worldY - dh + 7);
  ctx.drawImage(sheet, sx, sy, 64, 64, dx, dy, dw, dh);

  // 女性角色头顶小发结像素装饰，强化 LPC 回退模式下的双人辨识度
  if (appearance?.body === 'female') {
    const bob = moving ? (Math.floor(walkPhase) % 2 === 0 ? -1 : 0) : 0;
    ctx.fillStyle = '#ff6b9d';
    ctx.fillRect(Math.round(worldX - 5), Math.round(worldY - 52 + bob), 10, 4);
    ctx.fillStyle = '#ffd1e3';
    ctx.fillRect(Math.round(worldX - 1), Math.round(worldY - 51 + bob), 2, 2);
  }

  // 头顶像素名牌
  if (meta?.label) {
    ctx.save();
    ctx.font = '12px "Fusion Pixel", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = meta.label;
    const dotPad = meta.online ? 10 : 0;
    const tw = ctx.measureText(text).width;
    const pw = Math.ceil(tw + 14 + dotPad);
    const ph = 18;
    const bx = Math.round(worldX - pw / 2);
    const by = Math.round(worldY - 74);

    ctx.fillStyle = meta.isActive ? 'rgba(255, 245, 204, 0.94)' : 'rgba(255, 238, 244, 0.92)';
    ctx.fillRect(bx, by, pw, ph);
    ctx.strokeStyle = meta.isActive ? '#7c3f16' : '#b83c66';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, pw, ph);

    if (meta.online) {
      ctx.fillStyle = '#2dc653';
      ctx.beginPath();
      ctx.arc(bx + 8, by + ph / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = meta.isActive ? '#3b1908' : '#7a1939';
    ctx.fillText(text, Math.round(worldX + dotPad / 2), by + ph / 2 + 0.5);
    ctx.restore();
  }
}

/* ==========================================================================
   4 向手绘动态农场动物渲染（猪、奶牛、绵羊、母鸡、柴犬）
   ========================================================================== */

const LPC_ANIMAL_ROW: Record<Direction, number> = {
  up: 0,
  left: 1,
  down: 2,
  right: 3,
};

const DOG_ROW: Record<Direction, number> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
};

export function drawAnimalSprite(
  ctx: CanvasRenderingContext2D,
  sheets: LpcSheets,
  a: AnimalInstance
): void {
  const px = a.x * T;
  const py = a.y * T;
  const isMoving = Math.abs(a.vx) > 0.01 || Math.abs(a.vy) > 0.01;

  if (a.kind === 'dog') {
    // 柴犬 48×48（cols 0-3 欢快小跑，cols 4-7 停下嗅草摇尾巴）
    const row = DOG_ROW[a.dir];
    const col = isMoving ? Math.floor(a.phase * 7) % 4 : 4 + (Math.floor(a.phase * 3) % 4);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.24)';
    ctx.beginPath();
    ctx.ellipse(px, py - 2, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(sheets.dog, col * 48, row * 48, 48, 48, Math.round(px - 22), Math.round(py - 38), 44, 44);
    return;
  }

  if (a.kind === 'chicken') {
    const row = LPC_ANIMAL_ROW[a.dir];
    const col = isMoving ? Math.floor(a.phase * 6) % 4 : 0;
    ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
    ctx.beginPath();
    ctx.ellipse(px, py - 1, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(sheets.chicken, col * 32, row * 32, 32, 32, Math.round(px - 16), Math.round(py - 28), 32, 32);
    return;
  }

  // pig / cow / sheep（128×128 每帧，主体位于中心 64×64 区域）
  const sheet = a.kind === 'pig' ? sheets.pig : a.kind === 'cow' ? sheets.cow : sheets.sheep;
  const row = LPC_ANIMAL_ROW[a.dir];
  const col = isMoving ? Math.floor(a.phase * 5) % 4 : 0;
  const size = a.kind === 'cow' ? 104 : a.kind === 'sheep' ? 88 : 82;

  ctx.fillStyle = 'rgba(20, 12, 6, 0.24)';
  ctx.beginPath();
  ctx.ellipse(px, py - 3, a.kind === 'cow' ? 18 : 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(
    sheet,
    col * 128,
    row * 128,
    128,
    128,
    Math.round(px - size / 2),
    Math.round(py - size * 0.64),
    size,
    size
  );
}

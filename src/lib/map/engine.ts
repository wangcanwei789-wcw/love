/**
 * 星露谷风格 5 层 LPC 手绘像素地图交互引擎：
 *   Layer 0 (Back)：离屏烘焙四季地形（草地 / 暖金院土 / 石板路 / 耕地 / 池塘 / 岩壁洞穴 / 高草麦田）
 *   Layer 1 (Water & Ground Props)：动态水光涟漪、栈桥、拱桥、木船、游鱼、芦苇
 *   Layer 2 (Y-Sorted World)：建筑墙体、围栏、农作物、家具灯柱、树木、4 向动态动物、单玩家角色严格按脚底 Y 排序
 *   Layer 3 (Front Overhang)：屋顶脊线与屋檐遮挡层（人物绕行屋后自然穿插）
 *   Layer 4 (Atmosphere & UI)：烟囱炊烟、昼夜光晕、四季飘落粒子、木牌交互提示、实时可点击小地图
 */
import { defaultCharacterProfiles, otherSlot } from '@/lib/character-presets';
import type { Season } from '@/lib/icons';
import type { CharacterProfile, CharacterSlot } from '@/types/love';
import { playClick, playHeartChime, playOpenSound, playStep } from './audio';
import { drawAutoTile, drawFenceTile, drawNorthernCliff } from './lpc/autotile';
import { drawBuilding, drawTreeSprite } from './lpc/buildings';
import { getSeasonalSheets, loadLpcSheets, type LpcSheets, type SeasonalSheets } from './lpc/loader';
import {
  drawAnimalSprite,
  drawCropSprite,
  drawHeroSprite,
  drawPropSprite,
  type AnimalInstance,
  type Direction,
} from './lpc/props';
import {
  BUILDINGS,
  CAVE_COL,
  CLIFF_ROW,
  createAnimals,
  findLandmarkAtTile,
  findPath,
  getWorldData,
  idx,
  inBounds,
  isWalkableTile,
  LANDMARKS,
  MAP_COLS,
  MAP_ROWS,
  NORTH_PASS_COL,
  PLAYER_SPAWN_P1,
  PLAYER_SPAWN_P2,
  TILE_PX,
  type Landmark,
  type LandmarkId,
  type TilePoint,
  type WorldData,
} from './world';

export type { Direction };

export interface LocalMovePayload {
  slot: CharacterSlot;
  engine: 'sdv' | 'lpc';
  x: number;
  y: number;
  nx: number;
  ny: number;
  dir: Direction;
  moving: boolean;
}

export interface RemotePartnerPose {
  slot: CharacterSlot;
  engine: 'sdv' | 'lpc';
  x: number;
  y: number;
  nx: number;
  ny: number;
  dir: Direction;
  moving: boolean;
  online: boolean;
  receivedAt: number;
}

export interface MapCharacterSyncState {
  activeSlot: CharacterSlot;
  profiles: Record<CharacterSlot, CharacterProfile>;
}

export interface MapCallbacks {
  onOpenLandmark: (landmark: Landmark) => void;
  onNearbyChange: (landmark: Landmark | null) => void;
  onInteractPartner?: (partner: CharacterProfile) => void;
  onNearbyPartnerChange?: (partner: CharacterProfile | null) => void;
  onLocalMove?: (pose: LocalMovePayload) => void;
  onLocalHearts?: (slot: CharacterSlot) => void;
  onZoomChange?: (label: string) => void;
}

export interface FarmMapController {
  walkToLandmark: (id: LandmarkId) => void;
  triggerNearby: () => void;
  burstHearts: () => void;
  burstHeartsAtSlot: (slot: CharacterSlot) => void;
  setVirtualKey: (dir: Direction | null) => void;
  cycleZoom: () => string;
  setCharactersState: (state: MapCharacterSyncState) => void;
  setPartnerRemotePose: (pose: RemotePartnerPose | null) => void;
  showChatBubble: (slot: CharacterSlot, text: string) => void;
  destroy: () => void;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

interface HeartFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface DrawItem {
  sortY: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const WORLD_W = MAP_COLS * TILE_PX;
const WORLD_H = MAP_ROWS * TILE_PX;

const WATER_GROUND_KINDS = new Set([
  'dock-pier',
  'arched-bridge',
  'boat-left',
  'boat-right',
  'fish-school',
  'water-reed',
]);

function readSeason(): Season {
  const s = document.documentElement.dataset.season;
  return s === 'spring' || s === 'summer' || s === 'fall' || s === 'winter' ? s : 'spring';
}

function readDaytime(): 'day' | 'dusk' | 'night' {
  const t = document.documentElement.dataset.daytime;
  return t === 'dusk' || t === 'night' ? t : 'day';
}

/** 将静态地形层离屏烘焙为一张 1856×1472 原生像素画布（按季节缓存） */
function bakeTerrainCanvas(
  world: WorldData,
  seasonal: SeasonalSheets,
  season: Season
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const hasMask = (mask: Uint8Array) => (x: number, y: number) =>
    inBounds(x, y) ? mask[idx(x, y)] === 1 : false;

  const hasEarth = hasMask(world.earth);
  const hasRoad = hasMask(world.road);
  const hasPlaza = hasMask(world.plaza);
  const hasWater = hasMask(world.water);
  const hasPlowed = hasMask(world.plowed);
  const hasTall = hasMask(world.tallgrass);
  const hasWheat = hasMask(world.wheat);

  // 1. 全图底层绿草地（带自然 Row-5 草叶纹理变体）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      const h = (x * 73 + y * 137) % 13;
      const sx = h === 0 ? 0 : h === 1 ? TILE_PX : h === 2 ? 2 * TILE_PX : TILE_PX;
      const sy = h <= 2 ? 5 * TILE_PX : 3 * TILE_PX;
      ctx.drawImage(seasonal.grass, sx, sy, TILE_PX, TILE_PX, x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
    }
  }

  // 2. 暖金农场庭院与畜牧区土地（透明外边，无缝叠画在草地上）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.earth[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.sand, x, y, hasEarth, true);
      }
    }
  }

  // 3. 暖石板主干道（透明外边，无缝叠画在草地与院土上）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.road[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.dirt, x, y, hasRoad, true);
      }
    }
  }

  // 4. 庭院深色石砖广场点缀
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.plaza[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.dirt2, x, y, hasPlaza, true);
      }
    }
  }

  // 5. 翻耕农田（带青草衔接边）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.plowed[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.plowed, x, y, hasPlowed, true);
      }
    }
  }

  // 6. 4 座景观池塘（草岸 + 棕色土坡 + 波光蓝水）
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.water[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.watergrass, x, y, hasWater, true);
      }
    }
  }

  // 7. 北部雕塑岩壁 + 洞穴 + 通往后山的北山口石路
  drawNorthernCliff(ctx, seasonal.mountains, MAP_COLS, CLIFF_ROW, NORTH_PASS_COL, CAVE_COL);
  // 补齐北山山口正中的石板路，使后山通道与主干道连贯自然
  for (let y = CLIFF_ROW; y <= CLIFF_ROW + 1; y += 1) {
    drawAutoTile(ctx, seasonal.dirt, NORTH_PASS_COL + 1, y, hasRoad, true);
  }

  // 8. 牧场茂密高草与金色麦浪
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      if (world.tallgrass[idx(x, y)]) {
        drawAutoTile(ctx, seasonal.tallgrass, x, y, hasTall, false);
      }
      if (world.wheat[idx(x, y)] && season !== 'winter') {
        drawAutoTile(ctx, seasonal.wheat, x, y, hasWheat, false);
      }
    }
  }

  // 9. 草地小丛装饰叶簇与春夏点缀小野花（纯手绘草丛 + 精致像素花蕊）
  const flowerColors =
    season === 'spring'
      ? ['#ff99c8', '#ffe478', '#ffffff', '#c7a4ff']
      : season === 'summer'
        ? ['#ff6b6b', '#ffd93d', '#ff9f43', '#fff5b8']
        : season === 'fall'
          ? ['#ff922b', '#e8590c', '#fcc419']
          : ['#ffffff', '#cce8ff'];

  for (let y = 5; y < MAP_ROWS - 2; y += 1) {
    for (let x = 2; x < MAP_COLS - 2; x += 1) {
      const i = idx(x, y);
      if (world.earth[i] || world.road[i] || world.water[i] || world.plowed[i] || world.tallgrass[i] || world.wheat[i]) {
        continue;
      }
      const h = (x * 197 + y * 313) % 29;
      if (h === 0) {
        // grass.png (0,1) 手绘小草丛
        ctx.drawImage(seasonal.grass, 0, TILE_PX, TILE_PX, TILE_PX, x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
      } else if (h === 5 || h === 11) {
        // 3 朵精致小像素花
        const col = flowerColors[(x + y) % flowerColors.length]!;
        const bx = x * TILE_PX + 8 + ((x * 7) % 12);
        const by = y * TILE_PX + 10 + ((y * 11) % 12);
        ctx.fillStyle = season === 'winter' ? '#8ab4d8' : '#3a7a28';
        ctx.fillRect(bx, by + 3, 2, 4);
        ctx.fillStyle = col;
        ctx.fillRect(bx - 2, by, 6, 4);
        ctx.fillRect(bx, by - 2, 2, 6);
        ctx.fillStyle = '#fff5a5';
        ctx.fillRect(bx, by + 1, 2, 2);
      }
    }
  }

  return c;
}

/** 烘焙实时小地图底图 */
function bakeMinimapCanvas(terrain: HTMLCanvasElement): HTMLCanvasElement {
  const mw = 174;
  const mh = 138;
  const c = document.createElement('canvas');
  c.width = mw;
  c.height = mh;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrain, 0, 0, mw, mh);
  return c;
}

export function mountFarmMap(canvas: HTMLCanvasElement, callbacks: MapCallbacks): FarmMapController {
  const ctx = canvas.getContext('2d')!;
  const world = getWorldData();
  const animals: AnimalInstance[] = createAnimals();

  let sheets: LpcSheets | null = null;
  let loadError: string | null = null;
  const terrainCache = new Map<Season, HTMLCanvasElement>();
  const minimapCache = new Map<Season, HTMLCanvasElement>();

  interface LpcHitMask {
    dx: number;
    dy: number;
    w: number;
    h: number;
    mask: Uint8Array;
  }
  const landmarkMasks = new Map<LandmarkId, LpcHitMask>();

  function buildLpcLandmarkMasks(loaded: LpcSheets) {
    landmarkMasks.clear();
    const seasonal = getSeasonalSheets(loaded, 'spring');
    const padTop = TILE_PX;
    for (const lm of LANDMARKS) {
      const b = BUILDINGS.find(
        (item) =>
          item.x === lm.bounds.x &&
          item.y === lm.bounds.y &&
          item.w === lm.bounds.w &&
          item.h === lm.bounds.h
      );
      if (!b) continue;
      const dx = b.x * TILE_PX;
      const dy = b.y * TILE_PX - padTop;
      const w = b.w * TILE_PX;
      const h = b.h * TILE_PX + padTop;
      try {
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const g = off.getContext('2d');
        if (!g) continue;
        g.imageSmoothingEnabled = false;
        g.translate(-dx, -dy);
        drawBuilding(g, loaded, seasonal, b, 'base', 0, false);
        drawBuilding(g, loaded, seasonal, b, 'overhang', 0, false);
        const data = g.getImageData(0, 0, w, h).data;
        const mask = new Uint8Array(w * h);
        for (let i = 0; i < mask.length; i += 1) {
          mask[i] = data[i * 4 + 3]! >= 128 ? 1 : 0;
        }
        landmarkMasks.set(lm.id, { dx, dy, w, h, mask });
      } catch {
        // Fallback to strict bounds
      }
    }
  }

  function hitTestLandmark(wx: number, wy: number): Landmark | null {
    for (const lm of LANDMARKS) {
      const m = landmarkMasks.get(lm.id);
      if (m) {
        const lx = Math.floor(wx - m.dx);
        const ly = Math.floor(wy - m.dy);
        if (lx >= 0 && lx < m.w && ly >= 0 && ly < m.h && m.mask[ly * m.w + lx] === 1) {
          return lm;
        }
        continue;
      }
      const { x, y, w, h } = lm.bounds;
      if (wx >= x * TILE_PX && wx < (x + w) * TILE_PX && wy >= y * TILE_PX && wy < (y + h) * TILE_PX) {
        return lm;
      }
    }
    return null;
  }

  loadLpcSheets()
    .then((loaded) => {
      sheets = loaded;
      buildLpcLandmarkMasks(loaded);
    })
    .catch((err) => {
      loadError = err instanceof Error ? err.message : '素材加载失败';
    });

  // 双人角色状态（p1 / p2：登录后自动操控本人槽位，另一位支持实时同步或本地悠闲陪伴）
  interface MapChar {
    x: number;
    y: number;
    dir: Direction;
    walkPhase: number;
    moving: boolean;
    speed: number;
    aiVx: number;
    aiVy: number;
    aiMoveTimer: number;
    aiPauseTimer: number;
  }

  let activeSlot: CharacterSlot = 'p1';
  let profiles: Record<CharacterSlot, CharacterProfile> = defaultCharacterProfiles();
  let remotePartner: RemotePartnerPose | null = null;
  let lastBroadcastTs = 0;

  const chars: Record<CharacterSlot, MapChar> = {
    p1: {
      x: PLAYER_SPAWN_P1.x + 0.5,
      y: PLAYER_SPAWN_P1.y + 0.5,
      dir: 'down',
      walkPhase: 0,
      moving: false,
      speed: 5.0,
      aiVx: 0,
      aiVy: 0,
      aiMoveTimer: 0,
      aiPauseTimer: 1.4,
    },
    p2: {
      x: PLAYER_SPAWN_P2.x + 0.5,
      y: PLAYER_SPAWN_P2.y + 0.5,
      dir: 'down',
      walkPhase: 0,
      moving: false,
      speed: 5.0,
      aiVx: 0,
      aiVy: 0,
      aiMoveTimer: 0,
      aiPauseTimer: 1.8,
    },
  };

  const getActiveChar = () => chars[activeSlot];
  const getPartnerSlot = (): CharacterSlot => otherSlot(activeSlot);
  const getPartnerChar = () => chars[getPartnerSlot()];

  let autoPath: TilePoint[] = [];
  let pendingLandmark: Landmark | null = null;
  let nearbyLandmark: Landmark | null = null;
  let hoveredLandmark: Landmark | null = null;
  let nearbyPartner = false;

  // 相机与视野缩放：桌面默认近景 1.5×，手机窄屏默认中景 1.05× 视野更舒适
  const ZOOM_PRESETS = [
    { label: '近景', mode: 'fixed' as const, scale: 1.5 },
    { label: '中景', mode: 'fixed' as const, scale: 1.05 },
    { label: '全景', mode: 'fit' as const, scale: 0.6 },
  ];
  let zoomIdx = window.innerWidth <= 640 ? 1 : 0;
  let customScale: number | null = null;
  callbacks.onZoomChange?.(ZOOM_PRESETS[zoomIdx]!.label);

  const cam = {
    x: chars.p1.x * TILE_PX,
    y: chars.p1.y * TILE_PX,
    scale: ZOOM_PRESETS[zoomIdx]!.scale,
  };

  // 小地图在屏幕上的点击热区
  const minimapRect = { x: 14, y: 0, w: 174, h: 138, visible: false };

  // 输入控制
  const pressedKeys = new Set<string>();
  let virtualDir: Direction | null = null;
  let stepAccum = 0;

  // 特效粒子
  const ambient: AmbientParticle[] = [];
  const hearts: HeartFx[] = [];
  const smoke: SmokePuff[] = [];
  const chatBubbles: Partial<Record<CharacterSlot, { text: string; expiresAt: number }>> = {};
  let smokeTimer = 0;
  let currentAmbientSeason: Season | null = null;

  function seedAmbient(season: Season) {
    currentAmbientSeason = season;
    ambient.length = 0;
    const count = season === 'winter' ? 75 : 42;
    for (let i = 0; i < count; i += 1) {
      ambient.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: season === 'winter' ? -12 - Math.random() * 14 : 10 + Math.random() * 18,
        vy: season === 'summer' ? (Math.random() - 0.5) * 14 : 14 + Math.random() * 20,
        size: season === 'winter' ? 2 + Math.random() * 2.2 : 3 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        color:
          season === 'spring'
            ? i % 2 === 0
              ? '#ffb8de'
              : '#ffd8ef'
            : season === 'summer'
              ? '#fff394'
              : season === 'fall'
                ? i % 3 === 0
                  ? '#e6492d'
                  : i % 3 === 1
                    ? '#f59f00'
                    : '#b53864'
                : '#ffffff',
      });
    }
  }

  function computeTargetScale(viewW: number, viewH: number): number {
    // 全景留出上下 HUD 边距，使 58×46 完整农场严丝合缝居中展示
    const availH = Math.max(260, viewH - 130);
    const fitScale = Math.min((viewW - 40) / WORLD_W, availH / WORLD_H);
    if (customScale !== null) {
      return Math.max(fitScale, Math.min(2.25, customScale));
    }
    const preset = ZOOM_PRESETS[zoomIdx]!;
    if (preset.mode === 'fit') return Math.max(0.35, fitScale);
    return Math.max(fitScale, preset.scale);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  resize();
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);

  function screenToWorld(clientX: number, clientY: number): { wx: number; wy: number } {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const vw = rect.width;
    const vh = rect.height;
    return {
      wx: (sx - Math.round(vw / 2)) / cam.scale + Math.round(cam.x),
      wy: (sy - Math.round(vh / 2)) / cam.scale + Math.round(cam.y),
    };
  }

  function isBlockedWorldPoint(tx: number, ty: number): boolean {
    // 角色脚底碰撞半径 0.28 tile
    const r = 0.26;
    return !(
      isWalkableTile(Math.floor(tx - r), Math.floor(ty - r)) &&
      isWalkableTile(Math.floor(tx + r), Math.floor(ty - r)) &&
      isWalkableTile(Math.floor(tx - r), Math.floor(ty + r)) &&
      isWalkableTile(Math.floor(tx + r), Math.floor(ty + r))
    );
  }

  function walkToTile(goal: TilePoint, landmark: Landmark | null = null) {
    const player = getActiveChar();
    const path = findPath({ x: Math.floor(player.x), y: Math.floor(player.y) }, goal);
    autoPath = path;
    pendingLandmark = landmark;
    if (!path.length && landmark) {
      // 已经在目标门口，直接打开
      const dist = Math.hypot(player.x - landmark.interactCenter.x, player.y - landmark.interactCenter.y);
      if (dist <= landmark.interactRadius + 0.6) {
        pendingLandmark = null;
        playOpenSound();
        callbacks.onOpenLandmark(landmark);
      }
    }
  }

  function walkToLandmark(id: LandmarkId) {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    playClick();
    walkToTile(lm.interactTile, lm);
  }

  function triggerNearby() {
    if (nearbyLandmark) {
      pressedKeys.clear();
      virtualDir = null;
      playOpenSound();
      callbacks.onOpenLandmark(nearbyLandmark);
      return;
    }
    if (nearbyPartner) {
      pressedKeys.clear();
      virtualDir = null;
      playOpenSound();
      callbacks.onInteractPartner?.(profiles[getPartnerSlot()]);
    }
  }

  function burstHeartsAtSlot(slot: CharacterSlot) {
    const ch = chars[slot];
    const px = ch.x * TILE_PX;
    const py = ch.y * TILE_PX - 26;
    for (let i = 0; i < 16; i += 1) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.3;
      const spd = 28 + Math.random() * 52;
      hearts.push({
        x: px + (Math.random() - 0.5) * 14,
        y: py + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.55,
      });
    }
  }

  function burstHearts() {
    playHeartChime();
    burstHeartsAtSlot(activeSlot);
    const pSlot = getPartnerSlot();
    const d = Math.hypot(chars[activeSlot].x - chars[pSlot].x, chars[activeSlot].y - chars[pSlot].y);
    if (d <= 3.5) {
      burstHeartsAtSlot(pSlot);
    }
    callbacks.onLocalHearts?.(activeSlot);
  }

  function cycleZoom(): string {
    customScale = null;
    zoomIdx = (zoomIdx + 1) % ZOOM_PRESETS.length;
    return ZOOM_PRESETS[zoomIdx]!.label;
  }

  /* ------------------------------------------------------------------------
     键盘 / 鼠标 / 滚轮 / 点击小地图交互
     ------------------------------------------------------------------------ */
  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if (document.querySelector('dialog[open]')) return;

    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      pressedKeys.add(k);
      autoPath = [];
      pendingLandmark = null;
    } else if (k === 'e') {
      if (nearbyLandmark || nearbyPartner) {
        e.preventDefault();
        triggerNearby();
      }
    } else if (k === ' ' || k === 'enter') {
      if (nearbyLandmark) {
        e.preventDefault();
        triggerNearby();
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    pressedKeys.delete(e.key.toLowerCase());
  };

  const onBlur = () => {
    pressedKeys.clear();
    virtualDir = null;
  };

  const onPointerMove = (e: PointerEvent) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    hoveredLandmark = hitTestLandmark(wx, wy);
    canvas.style.cursor = hoveredLandmark ? 'pointer' : 'default';
  };

  const onClick = (e: MouseEvent) => {
    if (document.querySelector('dialog[open]')) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // 1. 若点击在左下角实时小地图内，自动寻路至对应农场位置
    if (
      minimapRect.visible &&
      sx >= minimapRect.x &&
      sx <= minimapRect.x + minimapRect.w &&
      sy >= minimapRect.y &&
      sy <= minimapRect.y + minimapRect.h
    ) {
      const tx = Math.floor(((sx - minimapRect.x) / minimapRect.w) * MAP_COLS);
      const ty = Math.floor(((sy - minimapRect.y) / minimapRect.h) * MAP_ROWS);
      playClick();
      const lm = findLandmarkAtTile(tx, ty);
      walkToTile(lm ? lm.interactTile : { x: tx, y: ty }, lm);
      return;
    }

    // 2. 点击地图世界（检测是否点中了伴侣角色：靠近时直接打开聊天框，较远时先自动走到对方身旁）
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const partner = getPartnerChar();
    if (Math.hypot(wx - partner.x * TILE_PX, wy - (partner.y * TILE_PX - 22)) <= 28) {
      const player = getActiveChar();
      if (Math.hypot(player.x - partner.x, player.y - partner.y) <= 2.6) {
        pressedKeys.clear();
        virtualDir = null;
        playOpenSound();
        callbacks.onInteractPartner?.(profiles[getPartnerSlot()]);
      } else {
        playClick();
        const pt = { x: Math.floor(partner.x), y: Math.floor(partner.y) };
        const around: TilePoint[] = [
          { x: pt.x, y: pt.y + 1 },
          { x: pt.x - 1, y: pt.y },
          { x: pt.x + 1, y: pt.y },
          { x: pt.x, y: pt.y - 1 },
          pt,
        ];
        const goal = around.find((t) => isWalkableTile(t.x, t.y)) ?? pt;
        walkToTile(goal, null);
      }
      return;
    }

    const tx = Math.floor(wx / TILE_PX);
    const ty = Math.floor(wy / TILE_PX);
    if (!inBounds(tx, ty)) return;

    playClick();
    const lm = hitTestLandmark(wx, wy);
    if (lm) {
      walkToTile(lm.interactTile, lm);
    } else {
      walkToTile({ x: tx, y: ty }, null);
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    const base = customScale ?? cam.scale;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const fitScale = Math.min(window.innerWidth / WORLD_W, window.innerHeight / WORLD_H) * 0.96;
    customScale = Math.max(fitScale, Math.min(2.25, base * factor));
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  /* ------------------------------------------------------------------------
     主循环更新（玩家、动物 AI、烟囱炊烟、四季粒子、相机跟随）
     ------------------------------------------------------------------------ */
  let rafId = 0;
  let lastTs = performance.now();
  let elapsed = 0;

  function updatePlayer(dt: number) {
    const player = getActiveChar();
    let dx = 0;
    let dy = 0;

    if (virtualDir === 'up' || pressedKeys.has('w') || pressedKeys.has('arrowup')) dy -= 1;
    if (virtualDir === 'down' || pressedKeys.has('s') || pressedKeys.has('arrowdown')) dy += 1;
    if (virtualDir === 'left' || pressedKeys.has('a') || pressedKeys.has('arrowleft')) dx -= 1;
    if (virtualDir === 'right' || pressedKeys.has('d') || pressedKeys.has('arrowright')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (Math.abs(dx) > Math.abs(dy)) {
        player.dir = dx > 0 ? 'right' : 'left';
      } else {
        player.dir = dy > 0 ? 'down' : 'up';
      }

      const step = player.speed * dt;
      const nx = player.x + dx * step;
      const ny = player.y + dy * step;
      let moved = false;
      if (!isBlockedWorldPoint(nx, player.y)) {
        player.x = nx;
        moved = true;
      }
      if (!isBlockedWorldPoint(player.x, ny)) {
        player.y = ny;
        moved = true;
      }
      player.moving = moved;
    } else if (autoPath.length > 0) {
      const next = autoPath[0]!;
      const tx = next.x + 0.5;
      const ty = next.y + 0.5;
      const vx = tx - player.x;
      const vy = ty - player.y;
      const dist = Math.hypot(vx, vy);
      const step = player.speed * 1.15 * dt;

      if (Math.abs(vx) > Math.abs(vy)) {
        player.dir = vx > 0 ? 'right' : 'left';
      } else if (Math.abs(vy) > 0.01) {
        player.dir = vy > 0 ? 'down' : 'up';
      }

      if (dist <= step) {
        player.x = tx;
        player.y = ty;
        autoPath.shift();
        if (autoPath.length === 0 && pendingLandmark) {
          const lm = pendingLandmark;
          pendingLandmark = null;
          player.dir = 'up';
          playOpenSound();
          callbacks.onOpenLandmark(lm);
        }
      } else {
        player.x += (vx / dist) * step;
        player.y += (vy / dist) * step;
      }
      player.moving = true;
    } else {
      player.moving = false;
    }

    if (player.moving) {
      player.walkPhase += dt * 11;
      stepAccum += dt;
      if (stepAccum >= 0.3) {
        stepAccum = 0;
        const onStone = Boolean(
          world.road[idx(Math.floor(player.x), Math.floor(player.y))] ||
            world.plaza[idx(Math.floor(player.x), Math.floor(player.y))]
        );
        playStep(onStone);
      }
    } else {
      player.walkPhase = 0;
      stepAccum = 0.2;
    }

    // 节流同步本人位姿至 Realtime
    const nowMs = performance.now();
    if (callbacks.onLocalMove && (player.moving ? nowMs - lastBroadcastTs >= 90 : nowMs - lastBroadcastTs >= 1800)) {
      lastBroadcastTs = nowMs;
      callbacks.onLocalMove({
        slot: activeSlot,
        engine: 'lpc',
        x: player.x,
        y: player.y,
        nx: player.x / MAP_COLS,
        ny: player.y / MAP_ROWS,
        dir: player.dir,
        moving: player.moving,
      });
    }

    // 检测附近可交互的 6 大功能建筑 & 附近伴侣角色（距离更近者优先）
    let best: Landmark | null = null;
    let bestD = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(player.x - lm.interactCenter.x, player.y - lm.interactCenter.y);
      if (d <= lm.interactRadius && d < bestD) {
        best = lm;
        bestD = d;
      }
    }

    const pChar = getPartnerChar();
    const partnerDist = Math.hypot(player.x - pChar.x, player.y - pChar.y);
    const nearPartnerNow = partnerDist <= 2.6 && (!best || partnerDist < bestD);
    const effectiveLandmark = nearPartnerNow ? null : best;

    if (effectiveLandmark !== nearbyLandmark) {
      nearbyLandmark = effectiveLandmark;
      callbacks.onNearbyChange(effectiveLandmark);
    }

    if (nearPartnerNow !== nearbyPartner) {
      nearbyPartner = nearPartnerNow;
      callbacks.onNearbyPartnerChange?.(nearPartnerNow ? profiles[getPartnerSlot()] : null);
    }
  }

  function updatePartner(dt: number) {
    const partner = getPartnerChar();
    const pSlot = getPartnerSlot();
    const now = performance.now();
    const hasFreshRemote =
      remotePartner &&
      remotePartner.slot === pSlot &&
      remotePartner.online &&
      now - remotePartner.receivedAt < 15_000;

    if (hasFreshRemote && remotePartner) {
      const targetX =
        remotePartner.engine === 'lpc' ? remotePartner.x : Math.max(3, Math.min(MAP_COLS - 3, remotePartner.nx * MAP_COLS));
      const targetY =
        remotePartner.engine === 'lpc' ? remotePartner.y : Math.max(5, Math.min(MAP_ROWS - 3, remotePartner.ny * MAP_ROWS));
      const dx = targetX - partner.x;
      const dy = targetY - partner.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        partner.x = targetX;
        partner.y = targetY;
      } else {
        partner.x += dx * Math.min(1, dt * 10);
        partner.y += dy * Math.min(1, dt * 10);
      }
      partner.dir = remotePartner.dir;
      partner.moving = remotePartner.moving || dist > 0.12;
      partner.walkPhase = partner.moving ? partner.walkPhase + dt * 11 : 0;
      return;
    }

    // 离线陪伴模式：在农舍庭院周边轻柔漫步，靠近主控角色时会停下温柔望向你
    const active = getActiveChar();
    const distToActive = Math.hypot(active.x - partner.x, active.y - partner.y);
    if (distToActive <= 2.2) {
      partner.moving = false;
      partner.walkPhase = 0;
      const vx = active.x - partner.x;
      const vy = active.y - partner.y;
      partner.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
      return;
    }

    if (partner.aiPauseTimer > 0) {
      partner.aiPauseTimer -= dt;
      partner.moving = false;
      partner.walkPhase = 0;
      if (partner.aiPauseTimer <= 0) {
        const spd = 1.65;
        const dirs: { dir: Direction; vx: number; vy: number }[] = [
          { dir: 'left', vx: -spd, vy: 0 },
          { dir: 'right', vx: spd, vy: 0 },
          { dir: 'up', vx: 0, vy: -spd },
          { dir: 'down', vx: 0, vy: spd },
        ];
        const pick = dirs[Math.floor(Math.random() * dirs.length)]!;
        partner.dir = pick.dir;
        partner.aiVx = pick.vx;
        partner.aiVy = pick.vy;
        partner.aiMoveTimer = 0.9 + Math.random() * 1.6;
      }
    } else {
      partner.aiMoveTimer -= dt;
      const nx = partner.x + partner.aiVx * dt;
      const ny = partner.y + partner.aiVy * dt;
      const inYard = nx >= 36 && nx <= 50 && ny >= 10 && ny <= 17;
      if (inYard && !isBlockedWorldPoint(nx, ny)) {
        partner.x = nx;
        partner.y = ny;
        partner.moving = true;
        partner.walkPhase += dt * 9;
      } else {
        partner.aiMoveTimer = 0;
        partner.moving = false;
      }
      if (partner.aiMoveTimer <= 0) {
        partner.aiPauseTimer = 1.8 + Math.random() * 2.8;
      }
    }
  }

  function updateAnimals(dt: number) {
    for (const a of animals) {
      a.phase += dt;
      if (a.pauseTimer > 0) {
        a.pauseTimer -= dt;
        a.vx = 0;
        a.vy = 0;
        if (a.pauseTimer <= 0) {
          const spd = a.kind === 'dog' ? 1.45 : a.kind === 'chicken' ? 0.95 : 0.65;
          const dirs: { dir: Direction; vx: number; vy: number }[] = [
            { dir: 'left', vx: -spd, vy: 0 },
            { dir: 'right', vx: spd, vy: 0 },
            { dir: 'up', vx: 0, vy: -spd },
            { dir: 'down', vx: 0, vy: spd },
          ];
          const pick = dirs[Math.floor(Math.random() * dirs.length)]!;
          a.dir = pick.dir;
          a.vx = pick.vx;
          a.vy = pick.vy;
          a.moveTimer = 1.1 + Math.random() * 1.9;
        }
      } else {
        a.moveTimer -= dt;
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        const insideBox = nx >= a.minX && nx <= a.maxX && ny >= a.minY && ny <= a.maxY;
        if (insideBox && isWalkableTile(Math.floor(nx), Math.floor(ny))) {
          a.x = nx;
          a.y = ny;
        } else {
          a.moveTimer = 0;
        }
        if (a.moveTimer <= 0) {
          a.vx = 0;
          a.vy = 0;
          a.pauseTimer = 1.0 + Math.random() * 2.5;
        }
      }
    }
  }

  function updateEffects(dt: number, season: Season) {
    if (currentAmbientSeason !== season) seedAmbient(season);

    // 农舍烟囱柔和炊烟
    smokeTimer += dt;
    if (smokeTimer >= 0.42) {
      smokeTimer = 0;
      const fh = BUILDINGS[0]!;
      if (fh.chimney) {
        smoke.push({
          x: fh.chimney.x * TILE_PX + (Math.random() - 0.5) * 4,
          y: fh.chimney.y * TILE_PX,
          vx: 8 + Math.random() * 6,
          vy: -16 - Math.random() * 8,
          r: 4 + Math.random() * 2,
          life: 0,
          maxLife: 2.6,
        });
      }
    }
    for (let i = smoke.length - 1; i >= 0; i -= 1) {
      const s = smoke[i]!;
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += dt * 4.2;
      if (s.life >= s.maxLife) smoke.splice(i, 1);
    }

    // 四季飘落粒子
    for (const p of ambient) {
      p.phase += dt * 2.2;
      p.x += (p.vx + Math.sin(p.phase) * 9) * dt;
      p.y += p.vy * dt;
      if (p.x > WORLD_W + 20) p.x = -20;
      if (p.x < -20) p.x = WORLD_W + 20;
      if (p.y > WORLD_H + 20) p.y = -20;
      if (p.y < -20) p.y = WORLD_H + 20;
    }

    // 心心粒子
    for (let i = hearts.length - 1; i >= 0; i -= 1) {
      const h = hearts[i]!;
      h.life += dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vy += 45 * dt;
      if (h.life >= h.maxLife) hearts.splice(i, 1);
    }
  }

  /* ------------------------------------------------------------------------
     5 层主渲染管线
     ------------------------------------------------------------------------ */
  function renderFrame(season: Season, daytime: 'day' | 'dusk' | 'night') {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = canvas.width / dpr;
    const vh = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = false;

    // 背景底色
    ctx.fillStyle = season === 'winter' ? '#1c2b3a' : season === 'fall' ? '#2c1e14' : '#18331c';
    ctx.fillRect(0, 0, vw, vh);

    if (!sheets) {
      // 加载提示
      ctx.fillStyle = '#fff5dc';
      ctx.font = '18px "Fusion Pixel", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(loadError ? `素材加载失败：${loadError}` : '正在铺开星露谷四季农场画卷…', vw / 2, vh / 2);
      ctx.restore();
      return;
    }

    const seasonal = getSeasonalSheets(sheets, season);
    let terrain = terrainCache.get(season);
    if (!terrain) {
      terrain = bakeTerrainCanvas(world, seasonal, season);
      terrainCache.set(season, terrain);
      minimapCache.set(season, bakeMinimapCanvas(terrain));
    }

    // 平滑更新相机缩放与居中/钳位
    const targetScale = computeTargetScale(vw, vh);
    cam.scale += (targetScale - cam.scale) * 0.16;

    const halfW = vw / (2 * cam.scale);
    const halfH = vh / (2 * cam.scale);
    const activePlayer = getActiveChar();
    let targetX = activePlayer.x * TILE_PX;
    let targetY = activePlayer.y * TILE_PX;
    if (halfW * 2 >= WORLD_W) {
      targetX = WORLD_W / 2;
    } else {
      targetX = Math.max(halfW, Math.min(WORLD_W - halfW, targetX));
    }
    if (halfH * 2 >= WORLD_H) {
      // 略微上移相机中心，让底部工具栏不压住南湖，顶部 HUD 不遮挡神龛牌匾
      targetY = WORLD_H / 2 + 24 / cam.scale;
    } else {
      targetY = Math.max(halfH, Math.min(WORLD_H - halfH, targetY));
    }
    cam.x += (targetX - cam.x) * 0.15;
    cam.y += (targetY - cam.y) * 0.15;

    const isNight = daytime === 'night' || daytime === 'dusk';

    /* ---- 进入世界坐标系 ---- */
    ctx.save();
    ctx.translate(Math.round(vw / 2), Math.round(vh / 2));
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    ctx.imageSmoothingEnabled = false;

    // 视口可见区域裁切边界（tile）
    const visMinX = Math.max(0, Math.floor((cam.x - halfW) / TILE_PX) - 4);
    const visMaxX = Math.min(MAP_COLS - 1, Math.ceil((cam.x + halfW) / TILE_PX) + 4);
    const visMinY = Math.max(0, Math.floor((cam.y - halfH) / TILE_PX) - 6);
    const visMaxY = Math.min(MAP_ROWS - 1, Math.ceil((cam.y + halfH) / TILE_PX) + 6);

    /* ---- Layer 0: 烘焙地形底图 ---- */
    ctx.drawImage(terrain, 0, 0);

    /* ---- Layer 1: 动态水波光斑 + 水面船桥栈道 + 寻路路径点 ---- */
    ctx.fillStyle = season === 'winter' ? 'rgba(225, 246, 255, 0.35)' : 'rgba(200, 245, 255, 0.42)';
    for (let y = visMinY; y <= visMaxY; y += 1) {
      for (let x = visMinX; x <= visMaxX; x += 1) {
        if (!world.water[idx(x, y)]) continue;
        // 仅在内部水面绘制粼粼波光
        if (
          world.water[idx(x - 1, y)] &&
          world.water[idx(x + 1, y)] &&
          world.water[idx(x, y - 1)] &&
          world.water[idx(x, y + 1)]
        ) {
          const wShift = Math.sin(elapsed * 2.4 + x * 1.1 + y * 0.8) * 5;
          if ((x + y) % 2 === 0) {
            ctx.fillRect(x * TILE_PX + 7 + wShift, y * TILE_PX + 12, 12, 2);
            ctx.fillRect(x * TILE_PX + 14 - wShift * 0.6, y * TILE_PX + 22, 8, 2);
          }
        }
      }
    }

    // 地面/水面铺设物（栈桥、拱桥、木船、鱼群、芦苇）
    for (const p of world.props) {
      if (!WATER_GROUND_KINDS.has(p.kind)) continue;
      drawPropSprite(ctx, sheets, seasonal, p, elapsed, isNight);
    }

    // 自动寻路足迹指示
    if (autoPath.length > 0) {
      ctx.fillStyle = 'rgba(255, 236, 125, 0.72)';
      for (let i = 0; i < autoPath.length; i += 2) {
        const pt = autoPath[i]!;
        ctx.beginPath();
        ctx.arc((pt.x + 0.5) * TILE_PX, (pt.y + 0.5) * TILE_PX, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const last = autoPath[autoPath.length - 1]!;
      const pulse = 7 + Math.sin(elapsed * 8) * 2;
      ctx.strokeStyle = '#ffe566';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc((last.x + 0.5) * TILE_PX, (last.y + 0.5) * TILE_PX, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* ---- Layer 2: 严格按脚底 Y 排序的全部立面物体 ---- */
    const drawables: DrawItem[] = [];

    // 2a. 建筑地基与外墙层
    for (const b of BUILDINGS) {
      if (b.x + b.w < visMinX || b.x > visMaxX || b.y + b.h < visMinY || b.y > visMaxY) continue;
      const sortY = (b.solid.y + b.solid.h) * TILE_PX;
      drawables.push({
        sortY,
        draw: (c) => drawBuilding(c, sheets!, seasonal, b, 'base', elapsed, isNight),
      });
    }

    // 2b. 木围栏（按行排序，人物可在栏杆前后自然穿插）
    const hasFenceSame = (style: number) => (x: number, y: number) =>
      inBounds(x, y) ? world.fence[idx(x, y)] === style : false;
    const hasFence1 = hasFenceSame(1);
    const hasFence2 = hasFenceSame(2);
    for (let y = visMinY; y <= visMaxY; y += 1) {
      for (let x = visMinX; x <= visMaxX; x += 1) {
        const f = world.fence[idx(x, y)];
        if (!f) continue;
        drawables.push({
          sortY: (y + 0.85) * TILE_PX,
          draw: (c) =>
            drawFenceTile(c, f === 1 ? sheets!.fence : sheets!.fenceAlt, x, y, f === 1 ? hasFence1 : hasFence2),
        });
      }
    }

    // 2c. 多品类农作物
    for (const crop of world.crops) {
      if (crop.x < visMinX || crop.x > visMaxX || crop.y < visMinY || crop.y > visMaxY) continue;
      drawables.push({
        sortY: (crop.y + 0.82) * TILE_PX,
        draw: (c) => drawCropSprite(c, sheets!, crop.kind, crop.x, crop.y, season, elapsed),
      });
    }

    // 2d. 庭院家具、火炬、稻草人、货箱、石块
    for (const p of world.props) {
      if (WATER_GROUND_KINDS.has(p.kind)) continue;
      if (p.x < visMinX - 2 || p.x > visMaxX + 2 || p.y < visMinY - 2 || p.y > visMaxY + 2) continue;
      drawables.push({
        sortY: (p.y + 0.9 + (p.sortOffsetY ?? 0)) * TILE_PX,
        draw: (c) => drawPropSprite(c, sheets!, seasonal, p, elapsed, isNight),
      });
    }

    // 2e. 树木（按树干脚底排序）
    for (const t of world.trees) {
      if (t.x < visMinX - 3 || t.x > visMaxX + 3 || t.y < visMinY - 5 || t.y > visMaxY + 5) continue;
      drawables.push({
        sortY: (t.y + 0.92) * TILE_PX,
        draw: (c) => drawTreeSprite(c, seasonal, t.kind, t.x, t.y),
      });
    }

    // 2f. 4 向动态农场动物
    for (const a of animals) {
      drawables.push({
        sortY: a.y * TILE_PX,
        draw: (c) => drawAnimalSprite(c, sheets!, a),
      });
    }

    // 2g. 双人主角（按脚底 Y 排序自然穿插）
    const pSlot = getPartnerSlot();
    const partnerOnline = Boolean(
      remotePartner && remotePartner.slot === pSlot && remotePartner.online && performance.now() - remotePartner.receivedAt < 15_000
    );
    for (const slot of ['p1', 'p2'] as const) {
      const ch = chars[slot];
      const prof = profiles[slot];
      const isAct = slot === activeSlot;
      drawables.push({
        sortY: ch.y * TILE_PX,
        draw: (c) =>
          drawHeroSprite(c, sheets!, ch.x * TILE_PX, ch.y * TILE_PX, ch.dir, ch.walkPhase, ch.moving, prof.avatar, {
            label: prof.displayName,
            isActive: isAct,
            online: !isAct && partnerOnline,
          }),
      });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawables) {
      item.draw(ctx);
    }

    /* ---- Layer 3: 屋顶脊线与高檐前景遮挡层（人物绕行建筑后方时自然穿插在屋檐之后） ---- */
    for (const b of BUILDINGS) {
      if (b.x + b.w < visMinX || b.x > visMaxX || b.y + b.h < visMinY || b.y > visMaxY) continue;
      drawBuilding(ctx, sheets, seasonal, b, 'overhang', elapsed, isNight);
    }

    /* ---- Layer 4a: 炊烟、四季氛围粒子、释放小心心 ---- */
    for (const s of smoke) {
      const alpha = (1 - s.life / s.maxLife) * 0.45;
      ctx.fillStyle = `rgba(246, 242, 232, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of ambient) {
      if (p.x < cam.x - halfW - 20 || p.x > cam.x + halfW + 20 || p.y < cam.y - halfH - 20 || p.y > cam.y + halfH + 20) {
        continue;
      }
      ctx.fillStyle = p.color;
      if (season === 'summer') {
        const glow = 0.45 + 0.5 * Math.sin(p.phase * 2.5);
        ctx.globalAlpha = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size), Math.round(p.size * 0.75));
      }
    }

    for (const h of hearts) {
      const alpha = Math.max(0, 1 - h.life / h.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ff4d6d';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♥', h.x, h.y);
      ctx.globalAlpha = 1;
    }

    /* ---- Layer 4b: 黄昏 / 夜晚柔和暖光氛围 ---- */
    if (daytime === 'dusk' || daytime === 'night') {
      ctx.fillStyle = daytime === 'dusk' ? 'rgba(130, 56, 24, 0.24)' : 'rgba(14, 24, 58, 0.46)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // 为 6 座主要建筑门前投射温馨灯火柔光
      ctx.globalCompositeOperation = 'lighter';
      for (const lm of LANDMARKS) {
        const lx = lm.interactCenter.x * TILE_PX;
        const ly = (lm.bounds.y + lm.bounds.h - 1.2) * TILE_PX;
        const rad = daytime === 'night' ? 118 : 74;
        const grd = ctx.createRadialGradient(lx, ly, 8, lx, ly, rad);
        grd.addColorStop(
          0,
          lm.id === 'timeline'
            ? 'rgba(95, 210, 255, 0.34)'
            : 'rgba(255, 206, 108, 0.34)'
        );
        grd.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /* ---- Layer 4c: 6 座功能建筑的星露谷木牌名称 & [E] 交互气泡 ---- */
    ctx.font = '13px "Fusion Pixel", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const lm of LANDMARKS) {
      const isNear = nearbyLandmark?.id === lm.id;
      const isHover = hoveredLandmark?.id === lm.id;
      const cx = (lm.bounds.x + lm.bounds.w / 2) * TILE_PX;
      const cy = lm.bounds.y * TILE_PX - 12 + (isNear ? Math.sin(elapsed * 6) * 3 : 0);

      const label = isNear ? `[E] ${lm.name}` : lm.name;
      const tw = ctx.measureText(label).width;
      const pw = tw + 18;
      const ph = 24;

      // 木框羊皮纸铭牌
      ctx.fillStyle = 'rgba(42, 20, 8, 0.42)';
      ctx.fillRect(cx - pw / 2 + 2, cy - ph / 2 + 3, pw, ph);

      ctx.fillStyle = isNear ? '#fff1a8' : isHover ? '#fff7dc' : 'rgba(255, 245, 214, 0.92)';
      ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
      ctx.strokeStyle = isNear ? '#c43222' : '#6c3818';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);

      ctx.fillStyle = isNear ? '#8d190c' : '#3a1a08';
      ctx.fillText(label, cx, cy + 1);
    }

    /* ---- 伴侣靠近按 [E] 聊天提示 & 双人头顶实时聊天气泡 ---- */
    const nowBubble = performance.now();
    if (nearbyPartner) {
      const pCh = getPartnerChar();
      const px = pCh.x * TILE_PX;
      const py = pCh.y * TILE_PX - 82 + Math.sin(elapsed * 6) * 2.5;
      const prompt = '[E] 聊天';
      ctx.font = '12px "Fusion Pixel", sans-serif';
      const tw = ctx.measureText(prompt).width;
      const pw = tw + 14;
      const ph = 20;
      ctx.fillStyle = 'rgba(42, 20, 8, 0.35)';
      ctx.fillRect(px - pw / 2 + 2, py - ph / 2 + 2, pw, ph);
      ctx.fillStyle = '#fff1a8';
      ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
      ctx.strokeStyle = '#c43222';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
      ctx.fillStyle = '#8d190c';
      ctx.fillText(prompt, px, py + 0.5);
    }

    for (const slot of ['p1', 'p2'] as const) {
      const bubble = chatBubbles[slot];
      if (!bubble) continue;
      if (nowBubble >= bubble.expiresAt) {
        delete chatBubbles[slot];
        continue;
      }
      const ch = chars[slot];
      const rem = (bubble.expiresAt - nowBubble) / 1000;
      const alpha = rem < 0.8 ? Math.max(0, rem / 0.8) : 1;
      const bx = ch.x * TILE_PX;
      const extraY = nearbyPartner && slot === getPartnerSlot() ? 26 : 0;
      const by = ch.y * TILE_PX - 86 - extraY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '12px "Fusion Pixel", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = bubble.text;
      const tw = ctx.measureText(text).width;
      const pw = Math.max(36, tw + 16);
      const ph = 22;
      ctx.fillStyle = 'rgba(42, 20, 8, 0.32)';
      ctx.fillRect(bx - pw / 2 + 2, by - ph / 2 + 2, pw, ph);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(bx - pw / 2, by - ph / 2, pw, ph);
      ctx.strokeStyle = '#5c3114';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - pw / 2, by - ph / 2, pw, ph);
      ctx.fillStyle = '#3b1d0a';
      ctx.fillText(text, bx, by + 0.5);
      ctx.restore();
    }

    ctx.restore(); // 退出世界坐标系

    /* ---- Layer 4d: 左下角实时可点击星露谷小地图（桌面端显示） ---- */
    const mini = minimapCache.get(season);
    if (mini && vw >= 780) {
      const mw = mini.width;
      const mh = mini.height;
      const mx = 14;
      const my = vh - mh - 18;
      minimapRect.x = mx;
      minimapRect.y = my;
      minimapRect.w = mw;
      minimapRect.h = mh;
      minimapRect.visible = true;

      // 星露谷木质相框
      ctx.fillStyle = 'rgba(35, 16, 4, 0.45)';
      ctx.fillRect(mx - 2, my - 2, mw + 10, mh + 10);
      ctx.fillStyle = '#c87e3c';
      ctx.fillRect(mx - 5, my - 5, mw + 10, mh + 10);
      ctx.strokeStyle = '#3b1908';
      ctx.lineWidth = 3;
      ctx.strokeRect(mx - 5, my - 5, mw + 10, mh + 10);

      ctx.drawImage(mini, mx, my);

      // 6 大功能建筑金色地标点
      for (const lm of LANDMARKS) {
        const px = mx + ((lm.bounds.x + lm.bounds.w / 2) / MAP_COLS) * mw;
        const py = my + ((lm.bounds.y + lm.bounds.h / 2) / MAP_ROWS) * mh;
        ctx.fillStyle = '#3b1908';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = nearbyLandmark?.id === lm.id ? '#ff4d4f' : '#ffe359';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }

      // 当前视口白框
      const vx0 = mx + ((cam.x - halfW) / WORLD_W) * mw;
      const vy0 = my + ((cam.y - halfH) / WORLD_H) * mh;
      const vbw = ((halfW * 2) / WORLD_W) * mw;
      const vbh = ((halfH * 2) / WORLD_H) * mh;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(
        Math.max(mx, vx0),
        Math.max(my, vy0),
        Math.min(mw, vbw),
        Math.min(mh, vbh)
      );

      // 伴侣粉红圆点 + 当前主控红白圆点
      const partnerCh = getPartnerChar();
      const bpx = mx + (partnerCh.x / MAP_COLS) * mw;
      const bpy = my + (partnerCh.y / MAP_ROWS) * mh;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bpx, bpy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5c8a';
      ctx.beginPath();
      ctx.arc(bpx, bpy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const ppx = mx + (activePlayer.x / MAP_COLS) * mw;
      const ppy = my + (activePlayer.y / MAP_ROWS) * mh;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ppx, ppy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.arc(ppx, ppy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      minimapRect.visible = false;
    }

    ctx.restore();
  }

  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - lastTs) / 1000));
    lastTs = now;
    elapsed += dt;

    const season = readSeason();
    const daytime = readDaytime();

    updatePlayer(dt);
    updatePartner(dt);
    updateAnimals(dt);
    updateEffects(dt, season);
    renderFrame(season, daytime);

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    walkToLandmark,
    triggerNearby,
    burstHearts,
    burstHeartsAtSlot,
    setVirtualKey(dir) {
      virtualDir = dir;
      if (dir) {
        autoPath = [];
        pendingLandmark = null;
      }
    },
    cycleZoom,
    setCharactersState(next) {
      const slotChanged = next.activeSlot !== activeSlot;
      activeSlot = next.activeSlot;
      profiles = next.profiles;
      if (slotChanged) {
        autoPath = [];
        pendingLandmark = null;
        nearbyPartner = false;
        callbacks.onNearbyPartnerChange?.(null);
      }
    },
    setPartnerRemotePose(pose) {
      remotePartner = pose;
    },
    showChatBubble(slot, text) {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;
      const preview = clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
      chatBubbles[slot] = { text: preview, expiresAt: performance.now() + 5500 };
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}

/**
 * 官方正版《星露谷物语》1.6 完整 80 × 65 交互式农场引擎：
 *  - 支持原版整数像素缩放（近景 3× = 48px/格，中景 2× = 32px/格，全景一屏总览完整 1280×1040 农场）
 *  - 支持 WASD / 方向键 / 点击寻路 / 小地图点击 / 快捷键 1-6 / 滚轮缩放 / 触屏手柄
 *  - 6 大核心功能建筑交互弹窗 + 农舍烟囱炊烟 + 昼夜暖黄路灯光晕 + 四季飘落粒子 + 释放小心心
 */
import { defaultCharacterProfiles, otherSlot } from '@/lib/character-presets';
import type { Season } from '@/lib/icons';
import type { CharacterProfile, CharacterSlot } from '@/types/love';
import { playClick, playHeartChime, playOpenSound, playStep } from '../audio';
import type { Direction, FarmMapController, MapCallbacks, MapCharacterSyncState, RemotePartnerPose } from '../engine';
import type { Landmark, LandmarkId, TilePoint } from '../world';
import {
  buildSdvWorldBlueprint,
  createSdvAnimals,
  findSdvLandmarkAtTile,
  findSdvPath,
  getLandmarkById,
  SDV_COLS,
  SDV_LANDMARKS,
  SDV_ROWS,
  SDV_SPAWN_P1,
  SDV_SPAWN_P2,
  sdvIdx,
  sdvInBounds,
  type SdvAnimal,
} from './layout';
import { SDV_TILE, type SdvAssets } from './loader';
import {
  bakeSeasonLayers,
  createSdvLandmarkHitTester,
  drawAnimatedMapTiles,
  drawSdvAnimal,
  drawSdvBuilding,
  drawSdvBush,
  drawSdvCraftable,
  drawSdvCrop,
  drawSdvFarmer,
  drawSdvFence,
  drawSdvFurniture,
  drawSdvGiantCrop,
  drawSdvGrassTuft,
  drawSdvObject,
  drawSdvTree,
  drawShrineFlames,
  type BakedSeasonLayers,
} from './renderer';

const T = SDV_TILE; // 16px
const WORLD_W = SDV_COLS * T; // 1280
const WORLD_H = SDV_ROWS * T; // 1040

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

function readSeason(): Season {
  const s = document.documentElement.dataset.season;
  return s === 'spring' || s === 'summer' || s === 'fall' || s === 'winter' ? s : 'spring';
}

function readDaytime(): 'day' | 'dusk' | 'night' {
  const t = document.documentElement.dataset.daytime;
  return t === 'dusk' || t === 'night' ? t : 'day';
}

export function mountSdvFarmMap(
  canvas: HTMLCanvasElement,
  assets: SdvAssets,
  callbacks: MapCallbacks
): FarmMapController {
  const ctx = canvas.getContext('2d')!;
  const bp = buildSdvWorldBlueprint(assets.farmMap);
  const hitTestLandmark = createSdvLandmarkHitTester(assets);
  const animals: SdvAnimal[] = createSdvAnimals();
  const seasonCache = new Map<Season, BakedSeasonLayers>();

  interface SdvChar {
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

  const chars: Record<CharacterSlot, SdvChar> = {
    p1: {
      x: SDV_SPAWN_P1.x + 0.5,
      y: SDV_SPAWN_P1.y + 0.5,
      dir: 'down',
      walkPhase: 0,
      moving: false,
      speed: 5.5,
      aiVx: 0,
      aiVy: 0,
      aiMoveTimer: 0,
      aiPauseTimer: 1.4,
    },
    p2: {
      x: SDV_SPAWN_P2.x + 0.5,
      y: SDV_SPAWN_P2.y + 0.5,
      dir: 'down',
      walkPhase: 0,
      moving: false,
      speed: 5.5,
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

  // 原版星露谷整数缩放档位：桌面默认近景 3×，手机窄屏默认中景 2× 视野更开阔
  const ZOOM_PRESETS = [
    { label: '近景', mode: 'fixed' as const, scale: 3.0 },
    { label: '中景', mode: 'fixed' as const, scale: 2.0 },
    { label: '全景', mode: 'fit' as const, scale: 1.0 },
  ];
  let zoomIdx = window.innerWidth <= 640 ? 1 : 0;
  let customScale: number | null = null;
  let lastReportedZoomLabel = '';

  function reportZoomLabel(label: string) {
    if (label === lastReportedZoomLabel) return;
    lastReportedZoomLabel = label;
    callbacks.onZoomChange?.(label);
  }
  reportZoomLabel(ZOOM_PRESETS[zoomIdx]!.label);

  function classifyScale(scale: number, viewW: number, viewH: number): string {
    const availH = Math.max(260, viewH - 110);
    const fitScale = Math.min((viewW - 24) / WORLD_W, availH / WORLD_H);
    if (scale <= fitScale * 1.18) return '全景';
    if (scale < 2.45) return '中景';
    return '近景';
  }

  const cam = {
    x: chars.p1.x * T,
    y: chars.p1.y * T,
    scale: ZOOM_PRESETS[zoomIdx]!.scale,
  };

  const minimapRect = { x: 14, y: 0, w: 180, h: 146, visible: false };
  const pressedKeys = new Set<string>();
  let virtualDir: Direction | null = null;
  let stepAccum = 0;

  const ambient: AmbientParticle[] = [];
  const hearts: HeartFx[] = [];
  const smoke: SmokePuff[] = [];
  const chatBubbles: Partial<Record<CharacterSlot, { text: string; expiresAt: number }>> = {};
  let smokeTimer = 0;
  let seededSeason: Season | null = null;

  function seedAmbient(season: Season) {
    seededSeason = season;
    ambient.length = 0;
    const count = season === 'winter' ? 80 : 44;
    for (let i = 0; i < count; i += 1) {
      ambient.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: season === 'winter' ? -10 - Math.random() * 10 : 8 + Math.random() * 14,
        vy: season === 'summer' ? (Math.random() - 0.5) * 10 : 10 + Math.random() * 14,
        size: season === 'winter' ? 1.5 + Math.random() * 1.4 : 2.2 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        color:
          season === 'spring'
            ? i % 2 === 0
              ? '#ffa8dd'
              : '#ffd6ef'
            : season === 'summer'
              ? '#fff08a'
              : season === 'fall'
                ? i % 3 === 0
                  ? '#e6492d'
                  : i % 3 === 1
                    ? '#f59f00'
                    : '#a6345d'
                : '#ffffff',
      });
    }
  }

  function computeTargetScale(viewW: number, viewH: number): number {
    const availH = Math.max(260, viewH - 110);
    const fitScale = Math.min((viewW - 24) / WORLD_W, availH / WORLD_H);
    if (customScale !== null) {
      return Math.max(fitScale, Math.min(4.5, customScale));
    }
    const preset = ZOOM_PRESETS[zoomIdx]!;
    if (preset.mode === 'fit') return Math.max(0.55, fitScale);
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

  function screenToWorld(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      wx: (sx - Math.round(rect.width / 2)) / cam.scale + Math.round(cam.x),
      wy: (sy - Math.round(rect.height / 2)) / cam.scale + Math.round(cam.y),
    };
  }

  function isWalkable(tx: number, ty: number): boolean {
    return sdvInBounds(tx, ty) && bp.walkable[sdvIdx(tx, ty)] === 1;
  }

  function isBlockedPoint(tx: number, ty: number): boolean {
    const r = 0.28;
    return !(
      isWalkable(Math.floor(tx - r), Math.floor(ty - r)) &&
      isWalkable(Math.floor(tx + r), Math.floor(ty - r)) &&
      isWalkable(Math.floor(tx - r), Math.floor(ty + r)) &&
      isWalkable(Math.floor(tx + r), Math.floor(ty + r))
    );
  }

  function walkToTile(goal: TilePoint, landmark: Landmark | null = null) {
    const player = getActiveChar();
    const path = findSdvPath(bp.walkable, { x: Math.floor(player.x), y: Math.floor(player.y) }, goal);
    autoPath = path;
    pendingLandmark = landmark;
    if (!path.length && landmark) {
      const dist = Math.hypot(player.x - landmark.interactCenter.x, player.y - landmark.interactCenter.y);
      if (dist <= landmark.interactRadius + 0.8) {
        pendingLandmark = null;
        playOpenSound();
        callbacks.onOpenLandmark(landmark);
      }
    }
  }

  function walkToLandmark(id: LandmarkId) {
    const lm = getLandmarkById(id);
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
    const px = ch.x * T;
    const py = ch.y * T - 18;
    for (let i = 0; i < 16; i += 1) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.3;
      const spd = 18 + Math.random() * 34;
      hearts.push({
        x: px + (Math.random() - 0.5) * 8,
        y: py + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.5,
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
    const label = ZOOM_PRESETS[zoomIdx]!.label;
    reportZoomLabel(label);
    return label;
  }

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

    // 点击小地图直接寻路
    if (
      minimapRect.visible &&
      sx >= minimapRect.x &&
      sx <= minimapRect.x + minimapRect.w &&
      sy >= minimapRect.y &&
      sy <= minimapRect.y + minimapRect.h
    ) {
      const tx = Math.floor(((sx - minimapRect.x) / minimapRect.w) * SDV_COLS);
      const ty = Math.floor(((sy - minimapRect.y) / minimapRect.h) * SDV_ROWS);
      playClick();
      const lm = findSdvLandmarkAtTile(tx, ty);
      walkToTile(lm ? lm.interactTile : { x: tx, y: ty }, lm);
      return;
    }

    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const partner = getPartnerChar();
    if (Math.hypot(wx - partner.x * T, wy - (partner.y * T - 14)) <= 16) {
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
        const goal = around.find((t) => isWalkable(t.x, t.y)) ?? pt;
        walkToTile(goal, null);
      }
      return;
    }

    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    if (!sdvInBounds(tx, ty)) return;
    playClick();
    const lm = hitTestLandmark(wx, wy);
    walkToTile(lm ? lm.interactTile : { x: tx, y: ty }, lm);
  };

  const onWheel = (e: WheelEvent) => {
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    const base = customScale ?? cam.scale;
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    const availH = Math.max(260, window.innerHeight - 110);
    const fitScale = Math.min((window.innerWidth - 24) / WORLD_W, availH / WORLD_H);
    customScale = Math.max(fitScale, Math.min(4.5, base * factor));
    reportZoomLabel(classifyScale(customScale, window.innerWidth, window.innerHeight));
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('wheel', onWheel, { passive: false });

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
      player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';

      const step = player.speed * dt;
      const nx = player.x + dx * step;
      const ny = player.y + dy * step;
      let moved = false;
      if (!isBlockedPoint(nx, player.y)) {
        player.x = nx;
        moved = true;
      }
      if (!isBlockedPoint(player.x, ny)) {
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
      const step = player.speed * 1.3 * dt;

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
      player.walkPhase += dt * 8.5;
      stepAccum += dt;
      if (stepAccum >= 0.28) {
        stepAccum = 0;
        const onStone = bp.floor[sdvIdx(Math.floor(player.x), Math.floor(player.y))] > 0;
        playStep(onStone);
      }
    } else {
      player.walkPhase = 0;
      stepAccum = 0.2;
    }

    const nowMs = performance.now();
    if (callbacks.onLocalMove && (player.moving ? nowMs - lastBroadcastTs >= 90 : nowMs - lastBroadcastTs >= 1800)) {
      lastBroadcastTs = nowMs;
      callbacks.onLocalMove({
        slot: activeSlot,
        engine: 'sdv',
        x: player.x,
        y: player.y,
        nx: player.x / SDV_COLS,
        ny: player.y / SDV_ROWS,
        dir: player.dir,
        moving: player.moving,
      });
    }

    let best: Landmark | null = null;
    let bestD = Infinity;
    for (const lm of SDV_LANDMARKS) {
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
        remotePartner.engine === 'sdv' ? remotePartner.x : Math.max(4, Math.min(SDV_COLS - 4, remotePartner.nx * SDV_COLS));
      const targetY =
        remotePartner.engine === 'sdv' ? remotePartner.y : Math.max(10, Math.min(SDV_ROWS - 4, remotePartner.ny * SDV_ROWS));
      const dx = targetX - partner.x;
      const dy = targetY - partner.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        partner.x = targetX;
        partner.y = targetY;
      } else {
        partner.x += dx * Math.min(1, dt * 10);
        partner.y += dy * Math.min(1, dt * 10);
      }
      partner.dir = remotePartner.dir;
      partner.moving = remotePartner.moving || dist > 0.12;
      partner.walkPhase = partner.moving ? partner.walkPhase + dt * 8.5 : 0;
      return;
    }

    const active = getActiveChar();
    const distToActive = Math.hypot(active.x - partner.x, active.y - partner.y);
    if (distToActive <= 2.4) {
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
        const spd = 1.85;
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
      const inYard = nx >= 55 && nx <= 69 && ny >= 15 && ny <= 22;
      if (inYard && !isBlockedPoint(nx, ny)) {
        partner.x = nx;
        partner.y = ny;
        partner.moving = true;
        partner.walkPhase += dt * 7.5;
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
          const spd = a.kind === 'dog' ? 1.8 : a.kind.includes('Chicken') || a.kind === 'duck' ? 1.1 : 0.72;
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
          a.moveTimer = 1.0 + Math.random() * 1.8;
        }
      } else {
        a.moveTimer -= dt;
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        if (
          nx >= a.minX &&
          nx <= a.maxX &&
          ny >= a.minY &&
          ny <= a.maxY &&
          isWalkable(Math.floor(nx), Math.floor(ny))
        ) {
          a.x = nx;
          a.y = ny;
        } else {
          a.moveTimer = 0;
        }
        if (a.moveTimer <= 0) {
          a.vx = 0;
          a.vy = 0;
          a.pauseTimer = 1.0 + Math.random() * 2.4;
        }
      }
    }
  }

  function updateEffects(dt: number, season: Season) {
    if (seededSeason !== season) seedAmbient(season);

    // 农舍烟囱柔和炊烟 (x=66.5, y=7.6)
    smokeTimer += dt;
    if (smokeTimer >= 0.4) {
      smokeTimer = 0;
      smoke.push({
        x: 66.5 * T + (Math.random() - 0.5) * 2,
        y: 7.4 * T,
        vx: 5 + Math.random() * 4,
        vy: -11 - Math.random() * 5,
        r: 2.5 + Math.random() * 1.2,
        life: 0,
        maxLife: 2.5,
      });
    }
    for (let i = smoke.length - 1; i >= 0; i -= 1) {
      const s = smoke[i]!;
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += dt * 2.8;
      if (s.life >= s.maxLife) smoke.splice(i, 1);
    }

    for (const p of ambient) {
      p.phase += dt * 2.2;
      p.x += (p.vx + Math.sin(p.phase) * 6) * dt;
      p.y += p.vy * dt;
      if (p.x > WORLD_W + 10) p.x = -10;
      if (p.x < -10) p.x = WORLD_W + 10;
      if (p.y > WORLD_H + 10) p.y = -10;
      if (p.y < -10) p.y = WORLD_H + 10;
    }

    for (let i = hearts.length - 1; i >= 0; i -= 1) {
      const h = hearts[i]!;
      h.life += dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vy += 32 * dt;
      if (h.life >= h.maxLife) hearts.splice(i, 1);
    }
  }

  function renderFrame(season: Season, daytime: 'day' | 'dusk' | 'night') {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = canvas.width / dpr;
    const vh = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = false;

    let baked = seasonCache.get(season);
    if (!baked) {
      baked = bakeSeasonLayers(assets, bp, season);
      seasonCache.set(season, baked);
    }

    const targetScale = computeTargetScale(vw, vh);
    cam.scale += (targetScale - cam.scale) * 0.16;

    const halfW = vw / (2 * cam.scale);
    const halfH = vh / (2 * cam.scale);
    const activePlayer = getActiveChar();
    let targetX = activePlayer.x * T;
    let targetY = activePlayer.y * T;
    if (halfW * 2 >= WORLD_W) {
      targetX = WORLD_W / 2;
    } else {
      targetX = Math.max(halfW, Math.min(WORLD_W - halfW, targetX));
    }
    if (halfH * 2 >= WORLD_H) {
      targetY = WORLD_H / 2 + 14 / cam.scale;
    } else {
      targetY = Math.max(halfH, Math.min(WORLD_H - halfH, targetY));
    }
    cam.x += (targetX - cam.x) * 0.16;
    cam.y += (targetY - cam.y) * 0.16;

    const visMinX = Math.max(0, Math.floor((cam.x - halfW) / T) - 6);
    const visMaxX = Math.min(SDV_COLS - 1, Math.ceil((cam.x + halfW) / T) + 6);
    const visMinY = Math.max(0, Math.floor((cam.y - halfH) / T) - 10);
    const visMaxY = Math.min(SDV_ROWS - 1, Math.ceil((cam.y + halfH) / T) + 10);

    // 视口外部用原版同季节草地 16×16 瓦片无缝平铺 + 柔和微暗渐变，彻底告别全景左右黑棕留白边！
    ctx.fillStyle = season === 'winter' ? '#1c2b3a' : season === 'fall' ? '#4a2f16' : '#234a20';
    ctx.fillRect(0, 0, vw, vh);

    /* ---- 进入 16×16 星露谷原生世界坐标系 ---- */
    ctx.save();
    ctx.translate(Math.round(vw / 2), Math.round(vh / 2));
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    ctx.imageSmoothingEnabled = false;

    if (halfW * 2 > WORLD_W || halfH * 2 > WORLD_H) {
      const pat = ctx.createPattern(baked.backdropTile, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        const padX = Math.ceil((halfW * 2 - WORLD_W) / 2) + T * 4;
        const padY = Math.ceil((halfH * 2 - WORLD_H) / 2) + T * 4;
        ctx.fillRect(-Math.max(0, padX), -Math.max(0, padY), WORLD_W + Math.max(0, padX) * 2, WORLD_H + Math.max(0, padY) * 2);
        // 地图外围轻柔暗化，让 80×65 农场主体立体突出
        ctx.fillStyle = season === 'winter' ? 'rgba(18, 34, 58, 0.24)' : 'rgba(22, 14, 6, 0.28)';
        ctx.fillRect(-Math.max(0, padX), -Math.max(0, padY), WORLD_W + Math.max(0, padX) * 2, WORLD_H + Math.max(0, padY) * 2);
      }
    }

    const timeMs = elapsed * 1000;

    // Layer 0: 官方 Back + Buildings 静态烘焙层 + Flooring + hoeDirt
    ctx.drawImage(baked.back, 0, 0);

    // Layer 1: 官方动态波光水面帧 (Farm.json animTiles) + 地面铱洒水器/松露 + 寻路指示
    drawAnimatedMapTiles(ctx, assets, season, 'Back', timeMs);
    drawAnimatedMapTiles(ctx, assets, season, 'Buildings', timeMs);

    for (const o of bp.objects) {
      if (o.x < visMinX || o.x > visMaxX || o.y < visMinY || o.y > visMaxY) continue;
      drawSdvObject(ctx, assets, o, season);
    }

    if (autoPath.length > 0) {
      ctx.fillStyle = 'rgba(255, 236, 125, 0.78)';
      for (let i = 0; i < autoPath.length; i += 2) {
        const pt = autoPath[i]!;
        ctx.fillRect(pt.x * T + 6, pt.y * T + 6, 4, 4);
      }
      const last = autoPath[autoPath.length - 1]!;
      ctx.strokeStyle = '#ffe566';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(last.x * T + 2, last.y * T + 2, T - 4, T - 4);
    }

    // Layer 2: 严格按脚底 Y 排序的全部立面物体（建筑、围栏、草丛、作物、工艺品、家具、树木、动物、单玩家主角）
    const drawables: DrawItem[] = [];

    for (const b of bp.buildings) {
      if (b.x + b.w < visMinX - 2 || b.x > visMaxX + 2 || b.y + b.h < visMinY - 4 || b.y - b.visualH > visMaxY) {
        continue;
      }
      const sortY = (b.y + b.h) * T;
      drawables.push({
        sortY,
        draw: (c) => drawSdvBuilding(c, assets, b, season, elapsed),
      });
    }

    for (let y = visMinY; y <= visMaxY; y += 1) {
      for (let x = visMinX; x <= visMaxX; x += 1) {
        const i = sdvIdx(x, y);
        if (bp.fence[i]) {
          drawables.push({
            sortY: (y + 0.85) * T,
            draw: (c) => drawSdvFence(c, assets, bp, x, y),
          });
        }
        if (bp.grass[i]) {
          // 秋季东南大牧场仅保留四周丰茂秋草边缘，中间保留清爽活动空地让猪牛羊与黑松露清晰可见
          if (season === 'fall' && x >= 57 && x <= 69 && y >= 48 && y <= 54) continue;
          drawables.push({
            sortY: (y + 0.82) * T,
            draw: (c) => drawSdvGrassTuft(c, assets, x, y, season, elapsed),
          });
        }
      }
    }

    for (const crop of bp.crops) {
      if (crop.x < visMinX || crop.x > visMaxX || crop.y < visMinY || crop.y > visMaxY) continue;
      drawables.push({
        sortY: (crop.y + 0.8) * T,
        draw: (c) => drawSdvCrop(c, assets, crop, season),
      });
    }

    for (const gc of bp.giantCrops) {
      drawables.push({
        sortY: (gc.y + 3) * T,
        draw: (c) => drawSdvGiantCrop(c, assets, gc, season),
      });
    }

    for (const bs of bp.bushes) {
      if (bs.x < visMinX - 2 || bs.x > visMaxX + 2 || bs.y < visMinY - 2 || bs.y > visMaxY + 2) continue;
      drawables.push({
        sortY: (bs.y + 0.88) * T,
        draw: (c) => drawSdvBush(c, assets, bs, season),
      });
    }

    for (const cr of bp.craftables) {
      if (cr.x < visMinX || cr.x > visMaxX || cr.y < visMinY || cr.y > visMaxY) continue;
      drawables.push({
        sortY: (cr.y + 0.9) * T,
        draw: (c) => drawSdvCraftable(c, assets, cr, season),
      });
    }

    for (const f of bp.furniture) {
      if (f.x + f.w < visMinX || f.x > visMaxX || f.y + f.h < visMinY || f.y > visMaxY) continue;
      drawables.push({
        sortY: (f.y + f.h - 0.1) * T,
        draw: (c) => drawSdvFurniture(c, assets, f),
      });
    }

    for (const t of bp.trees) {
      if (t.x < visMinX - 3 || t.x > visMaxX + 3 || t.y < visMinY - 4 || t.y > visMaxY + 6) continue;
      drawables.push({
        sortY: (t.y + 0.95) * T,
        draw: (c) => drawSdvTree(c, assets, t, season),
      });
    }

    for (const a of animals) {
      // 冬季动物呆在温暖谷仓里休息（仅小狗陪在农舍门前！），春夏秋自由漫步
      if (season === 'winter' && a.kind !== 'dog') continue;
      drawables.push({
        sortY: a.y * T,
        draw: (c) => drawSdvAnimal(c, assets, a),
      });
    }

    // 双人原版星露谷主角（按脚底 Y 排序）
    const pSlot = getPartnerSlot();
    const partnerOnline = Boolean(
      remotePartner && remotePartner.slot === pSlot && remotePartner.online && performance.now() - remotePartner.receivedAt < 15_000
    );
    for (const slot of ['p1', 'p2'] as const) {
      const ch = chars[slot];
      const prof = profiles[slot];
      const isAct = slot === activeSlot;
      drawables.push({
        sortY: ch.y * T,
        draw: (c) =>
          drawSdvFarmer(c, assets, ch.x * T, ch.y * T, ch.dir, ch.walkPhase, ch.moving, prof.avatar, {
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

    // Layer 3: 官方 Front + AlwaysFront + AlwaysFront2 悬崖顶与边界高树冠 + 神龛 4 簇蓝色烛火
    ctx.drawImage(baked.front, 0, 0);
    drawAnimatedMapTiles(ctx, assets, season, 'AlwaysFront', timeMs);
    drawShrineFlames(ctx, elapsed);

    // Layer 4a: 炊烟、四季飘落粒子、小心心
    for (const s of smoke) {
      const alpha = (1 - s.life / s.maxLife) * 0.45;
      ctx.fillStyle = `rgba(248, 244, 236, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of ambient) {
      if (p.x < cam.x - halfW - 16 || p.x > cam.x + halfW + 16 || p.y < cam.y - halfH - 16 || p.y > cam.y + halfH + 16) {
        continue;
      }
      ctx.fillStyle = p.color;
      if (season === 'summer') {
        ctx.globalAlpha = 0.45 + 0.5 * Math.sin(p.phase * 2.5);
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size), Math.round(p.size * 0.8));
      }
    }

    for (const h of hearts) {
      ctx.globalAlpha = Math.max(0, 1 - h.life / h.maxLife);
      ctx.fillStyle = '#ff4d6d';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♥', h.x, h.y);
      ctx.globalAlpha = 1;
    }

    // Layer 4b: 黄昏 / 夜晚全图星露谷暖灯光晕（每个木路灯 + 6 大建筑门前！）
    if (daytime === 'dusk' || daytime === 'night') {
      ctx.fillStyle = daytime === 'dusk' ? 'rgba(130, 56, 24, 0.24)' : 'rgba(12, 22, 54, 0.48)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      ctx.globalCompositeOperation = 'lighter';
      for (const cr of bp.craftables) {
        if (!cr.isLamp) continue;
        const lx = (cr.x + 0.5) * T;
        const ly = (cr.y - 0.3) * T;
        const rad = daytime === 'night' ? 46 : 28;
        const grd = ctx.createRadialGradient(lx, ly, 3, lx, ly, rad);
        grd.addColorStop(0, 'rgba(255, 218, 120, 0.42)');
        grd.addColorStop(1, 'rgba(255, 190, 80, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const f of bp.furniture) {
        if (f.sheet === 'junimoFurniture' && (f.id === 117 || f.id === 118)) {
          const lx = (f.x + 0.5) * T;
          const ly = (f.y + 0.6) * T;
          const rad = daytime === 'night' ? 32 : 20;
          const grd = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
          grd.addColorStop(0, 'rgba(255, 210, 130, 0.36)');
          grd.addColorStop(1, 'rgba(255, 180, 80, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(lx, ly, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const lm of SDV_LANDMARKS) {
        const lx = lm.interactCenter.x * T;
        const ly = (lm.bounds.y + lm.bounds.h - 1.5) * T;
        const rad = daytime === 'night' ? 68 : 42;
        const grd = ctx.createRadialGradient(lx, ly, 6, lx, ly, rad);
        grd.addColorStop(0, lm.id === 'timeline' ? 'rgba(95, 210, 255, 0.35)' : 'rgba(255, 208, 112, 0.32)');
        grd.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Layer 4c: 6 座功能建筑的精致星露谷羊皮纸木牌
    // （全景模式下保持纯净无遮挡农场画卷，仅悬停或走近时轻盈浮现木牌；中景/近景清晰展示 6 处地标）
    const isOverview = cam.scale < 1.15;
    const invScale = Math.max(0.45, Math.min(1.0, 1.4 / cam.scale));
    ctx.font = `${Math.round(11 * invScale)}px "Fusion Pixel", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const lm of SDV_LANDMARKS) {
      const isNear = nearbyLandmark?.id === lm.id;
      const isHover = hoveredLandmark?.id === lm.id;
      if (isOverview && !isNear && !isHover) continue;
      const cx = (lm.bounds.x + lm.bounds.w / 2) * T;
      const cy = lm.bounds.y * T - 6 * invScale + (isNear ? Math.sin(elapsed * 6) * 2 : 0);

      const label = isNear ? `[E] ${lm.name}` : lm.name;
      const tw = ctx.measureText(label).width;
      const pw = tw + 12 * invScale;
      const ph = 18 * invScale;

      ctx.fillStyle = 'rgba(42, 20, 8, 0.42)';
      ctx.fillRect(cx - pw / 2 + 1.5, cy - ph / 2 + 2, pw, ph);

      ctx.fillStyle = isNear ? '#fff1a8' : isHover ? '#fff7dc' : 'rgba(255, 245, 214, 0.92)';
      ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
      ctx.strokeStyle = isNear ? '#c43222' : '#6c3818';
      ctx.lineWidth = Math.max(1, 1.4 * invScale);
      ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);

      ctx.fillStyle = isNear ? '#8d190c' : '#3a1a08';
      ctx.fillText(label, cx, cy + 0.5);
    }

    // 伴侣靠近按 [E] 聊天提示 & 双人头顶实时聊天气泡
    const nowBubble = performance.now();
    if (nearbyPartner) {
      const pCh = getPartnerChar();
      const px = pCh.x * T;
      const py = pCh.y * T - 49 + Math.sin(elapsed * 6) * 1.6;
      const prompt = '[E] 聊天';
      ctx.font = `${Math.round(9 * invScale)}px "Fusion Pixel", sans-serif`;
      const tw = ctx.measureText(prompt).width;
      const pw = tw + 10 * invScale;
      const ph = 14 * invScale;
      ctx.fillStyle = 'rgba(42, 20, 8, 0.36)';
      ctx.fillRect(px - pw / 2 + 1, py - ph / 2 + 1.5, pw, ph);
      ctx.fillStyle = '#fff1a8';
      ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
      ctx.strokeStyle = '#c43222';
      ctx.lineWidth = Math.max(0.8, 1.2 * invScale);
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
      const bx = ch.x * T;
      const extraY = nearbyPartner && slot === getPartnerSlot() ? 16 * invScale : 0;
      const by = ch.y * T - 52 - extraY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `${Math.round(9 * invScale)}px "Fusion Pixel", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = bubble.text;
      const tw = ctx.measureText(text).width;
      const pw = Math.max(24 * invScale, tw + 12 * invScale);
      const ph = 15 * invScale;
      ctx.fillStyle = 'rgba(42, 20, 8, 0.34)';
      ctx.fillRect(bx - pw / 2 + 1, by - ph / 2 + 1.5, pw, ph);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(bx - pw / 2, by - ph / 2, pw, ph);
      ctx.strokeStyle = '#5c3114';
      ctx.lineWidth = Math.max(0.8, 1.2 * invScale);
      ctx.strokeRect(bx - pw / 2, by - ph / 2, pw, ph);
      ctx.fillStyle = '#3b1d0a';
      ctx.fillText(text, bx, by + 0.5);
      ctx.restore();
    }

    ctx.restore(); // 退出世界坐标系

    // Layer 4d: 左下角可点击实时小地图
    if (vw >= 780) {
      const mw = baked.minimap.width;
      const mh = baked.minimap.height;
      const mx = 14;
      const my = vh - mh - 18;
      minimapRect.x = mx;
      minimapRect.y = my;
      minimapRect.w = mw;
      minimapRect.h = mh;
      minimapRect.visible = true;

      ctx.fillStyle = 'rgba(35, 16, 4, 0.45)';
      ctx.fillRect(mx - 2, my - 2, mw + 10, mh + 10);
      ctx.fillStyle = '#c87e3c';
      ctx.fillRect(mx - 5, my - 5, mw + 10, mh + 10);
      ctx.strokeStyle = '#3b1908';
      ctx.lineWidth = 3;
      ctx.strokeRect(mx - 5, my - 5, mw + 10, mh + 10);

      ctx.drawImage(baked.minimap, mx, my);

      for (const lm of SDV_LANDMARKS) {
        const px = mx + ((lm.bounds.x + lm.bounds.w / 2) / SDV_COLS) * mw;
        const py = my + ((lm.bounds.y + lm.bounds.h / 2) / SDV_ROWS) * mh;
        ctx.fillStyle = '#3b1908';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = nearbyLandmark?.id === lm.id ? '#ff4d4f' : '#ffe359';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }

      const vx0 = mx + ((cam.x - halfW) / WORLD_W) * mw;
      const vy0 = my + ((cam.y - halfH) / WORLD_H) * mh;
      const vbw = ((halfW * 2) / WORLD_W) * mw;
      const vbh = ((halfH * 2) / WORLD_H) * mh;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(Math.max(mx, vx0), Math.max(my, vy0), Math.min(mw, vbw), Math.min(mh, vbh));

      const partnerCh = getPartnerChar();
      const bpx = mx + (partnerCh.x / SDV_COLS) * mw;
      const bpy = my + (partnerCh.y / SDV_ROWS) * mh;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bpx, bpy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5c8a';
      ctx.beginPath();
      ctx.arc(bpx, bpy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const ppx = mx + (activePlayer.x / SDV_COLS) * mw;
      const ppy = my + (activePlayer.y / SDV_ROWS) * mh;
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
    setCharactersState(next: MapCharacterSyncState) {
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
    setPartnerRemotePose(pose: RemotePartnerPose | null) {
      remotePartner = pose;
    },
    showChatBubble(slot: CharacterSlot, text: string) {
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

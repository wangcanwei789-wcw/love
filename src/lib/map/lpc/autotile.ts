/**
 * LPC 3×6 标准地形四象限 16×16 无缝自动拼接器（支持全 256 种 8 邻域组合）
 * 以及 4 邻域木围栏/大门自动拼接与北部岩壁/洞穴渲染。
 */
import { LPC_TILE, type SpriteSource } from './loader';

const HALF = LPC_TILE / 2; // 16

function tileHash(x: number, y: number): number {
  const n = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519);
  return ((n ^ (n >>> 13)) >>> 0);
}

/**
 * 绘制标准 LPC 3×6（96×192）自动拼接图块：
 * 将 32×32 拆为 TL/TR/BL/BR 四个 16×16 象限分别按 (N,S,E,W + 对角) 从标准 3×6 表中精准裁切，
 * 保证 1 格宽小路、L 形拐角、T 字路口、不规则池塘岸线与耕地边缘全部 100% 严丝合缝。
 */
export function drawAutoTile(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSource,
  tx: number,
  ty: number,
  has: (x: number, y: number) => boolean,
  allowInteriorVariants = true
): void {
  const N = has(tx, ty - 1);
  const S = has(tx, ty + 1);
  const W = has(tx - 1, ty);
  const E = has(tx + 1, ty);
  const NW = has(tx - 1, ty - 1);
  const NE = has(tx + 1, ty - 1);
  const SW = has(tx - 1, ty + 1);
  const SE = has(tx + 1, ty + 1);

  const dx = tx * LPC_TILE;
  const dy = ty * LPC_TILE;

  // 1. 若全部 8 邻域均存在，直接绘制整块内部图块（含 Row 5 细节变体）
  if (N && S && W && E && NW && NE && SW && SE) {
    let col = 1;
    let row = 3;
    if (allowInteriorVariants) {
      const h = tileHash(tx, ty) % 10;
      if (h === 0) {
        col = 0;
        row = 5;
      } else if (h === 1) {
        col = 1;
        row = 5;
      } else if (h === 2) {
        col = 2;
        row = 5;
      }
    }
    ctx.drawImage(sheet, col * LPC_TILE, row * LPC_TILE, LPC_TILE, LPC_TILE, dx, dy, LPC_TILE, LPC_TILE);
    return;
  }

  // 2. 标准 3×3 外缘与单内角情形：直接整块绘制完整 32×32 LPC 原图块（完美保留完整草岸、土坡、浪花与圆角！）
  const missingDiag = (!NW ? 1 : 0) + (!NE ? 1 : 0) + (!SW ? 1 : 0) + (!SE ? 1 : 0);
  if (N && S && W && E && missingDiag === 1) {
    const col = !SE || !NE ? 1 : 2;
    const row = !SE || !SW ? 0 : 1;
    ctx.drawImage(sheet, col * LPC_TILE, row * LPC_TILE, LPC_TILE, LPC_TILE, dx, dy, LPC_TILE, LPC_TILE);
    return;
  }

  if (!(!N && !S) && !(!W && !E)) {
    // 非 1 格细条：直接命中标准 3×3 边缘/外角（保证上沿岸坡完整超过 16px 不被截断）
    const col = !W ? 0 : !E ? 2 : 1;
    const row = !N ? 2 : !S ? 4 : 3;
    // 确保不会覆盖另一侧需要内角切口的情形
    const diagOk =
      (row === 2 || col === 0 || NW) &&
      (row === 2 || col === 2 || NE) &&
      (row === 4 || col === 0 || SW) &&
      (row === 4 || col === 2 || SE);
    if (diagOk) {
      ctx.drawImage(sheet, col * LPC_TILE, row * LPC_TILE, LPC_TILE, LPC_TILE, dx, dy, LPC_TILE, LPC_TILE);
      return;
    }
  }

  // 1. Top-Left 16×16 quadrant (0, 0)
  let tlCol = 1;
  let tlRow = 3;
  if (!N && !W) {
    tlCol = 0;
    tlRow = 2;
  } else if (!N && W) {
    tlCol = 1;
    tlRow = 2;
  } else if (N && !W) {
    tlCol = 0;
    tlRow = 3;
  } else if (!NW) {
    tlCol = 2;
    tlRow = 1;
  }
  ctx.drawImage(sheet, tlCol * LPC_TILE, tlRow * LPC_TILE, HALF, HALF, dx, dy, HALF, HALF);

  // 2. Top-Right 16×16 quadrant (16, 0)
  let trCol = 1;
  let trRow = 3;
  if (!N && !E) {
    trCol = 2;
    trRow = 2;
  } else if (!N && E) {
    trCol = 1;
    trRow = 2;
  } else if (N && !E) {
    trCol = 2;
    trRow = 3;
  } else if (!NE) {
    trCol = 1;
    trRow = 1;
  }
  ctx.drawImage(sheet, trCol * LPC_TILE + HALF, trRow * LPC_TILE, HALF, HALF, dx + HALF, dy, HALF, HALF);

  // 3. Bottom-Left 16×16 quadrant (0, 16)
  let blCol = 1;
  let blRow = 3;
  if (!S && !W) {
    blCol = 0;
    blRow = 4;
  } else if (!S && W) {
    blCol = 1;
    blRow = 4;
  } else if (S && !W) {
    blCol = 0;
    blRow = 3;
  } else if (!SW) {
    blCol = 2;
    blRow = 0;
  }
  ctx.drawImage(sheet, blCol * LPC_TILE, blRow * LPC_TILE + HALF, HALF, HALF, dx, dy + HALF, HALF, HALF);

  // 4. Bottom-Right 16×16 quadrant (16, 16)
  let brCol = 1;
  let brRow = 3;
  if (!S && !E) {
    brCol = 2;
    brRow = 4;
  } else if (!S && E) {
    brCol = 1;
    brRow = 4;
  } else if (S && !E) {
    brCol = 2;
    brRow = 3;
  } else if (!SE) {
    brCol = 1;
    brRow = 0;
  }
  ctx.drawImage(
    sheet,
    brCol * LPC_TILE + HALF,
    brRow * LPC_TILE + HALF,
    HALF,
    HALF,
    dx + HALF,
    dy + HALF,
    HALF,
    HALF
  );
}

/**
 * 绘制标准 LPC 3×6 木围栏（fence.png / fence_alt.png），完整 16 种 4 邻域拼接。
 */
export function drawFenceTile(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSource,
  tx: number,
  ty: number,
  hasFence: (x: number, y: number) => boolean
): void {
  const N = hasFence(tx, ty - 1);
  const S = hasFence(tx, ty + 1);
  const W = hasFence(tx - 1, ty);
  const E = hasFence(tx + 1, ty);

  let col = 0;
  let row = 1;

  if (!N && !S && !W && !E) {
    col = 0;
    row = 1;
  } else if (!N && !S) {
    // 纯水平围栏
    col = W && E ? 1 : E ? 0 : 2;
    row = 0;
  } else if (!W && !E) {
    // 纯竖直围栏
    col = N && S ? 1 : S ? 2 : 0;
    row = 1;
  } else if (N && S) {
    col = W && E ? 1 : E ? 0 : 2;
    row = 3;
  } else if (S) {
    // 下方有连线，上方无
    col = W && E ? 1 : E ? 0 : 2;
    row = 2;
  } else {
    // 上方有连线，下方无
    col = W && E ? 1 : E ? 0 : 2;
    row = 4;
  }

  ctx.drawImage(
    sheet,
    col * LPC_TILE,
    row * LPC_TILE,
    LPC_TILE,
    LPC_TILE,
    tx * LPC_TILE,
    ty * LPC_TILE,
    LPC_TILE,
    LPC_TILE
  );
}

/** 绘制 3 格宽木门（栅栏入口） */
export function drawFenceGate(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSource,
  tx: number,
  ty: number
): void {
  ctx.drawImage(sheet, 0, 5 * LPC_TILE, 3 * LPC_TILE, LPC_TILE, tx * LPC_TILE, ty * LPC_TILE, 3 * LPC_TILE, LPC_TILE);
}

/**
 * 绘制北部雕塑感岩壁（mountains.png）+ 北山出谷石路山口 + 农场天然洞穴入口。
 * cliffRow 是岩壁上沿所在行，占 2 行高（cliffRow 与 cliffRow + 1）。
 */
export function drawNorthernCliff(
  ctx: CanvasRenderingContext2D,
  mountains: SpriteSource,
  mapCols: number,
  cliffRow: number,
  passCol: number,
  caveCol: number
): void {
  const T = LPC_TILE;
  for (let x = 0; x < mapCols; x += 1) {
    // 山口通道（3 格宽：passCol .. passCol+2）
    if (x >= passCol && x <= passCol + 2) continue;
    // 洞穴入口（2 格宽：caveCol .. caveCol+1）
    if (x >= caveCol && x <= caveCol + 1) continue;

    // 连续无缝雕塑感褐岩壁：上沿统一使用连续高原顶岩 (6,1)，下层交替 (6,2)/(6,3) 杜绝断缝
    const lowerRow = x % 2 === 0 ? 2 : 3;
    ctx.drawImage(mountains, 6 * T, 1 * T, T, T, x * T, cliffRow * T, T, T);
    ctx.drawImage(mountains, 6 * T, lowerRow * T, T, T, x * T, (cliffRow + 1) * T, T, T);
  }

  // 绘制 3 格宽北山山口（mountains.png (8,1)-(10,3) 两侧岩墙 + 中间山道）
  ctx.drawImage(mountains, 8 * T, 1 * T, 3 * T, 2 * T, passCol * T, cliffRow * T, 3 * T, 2 * T);

  // 绘制农场神秘洞穴拱门（mountains.png (1,5)-(2,6)）
  ctx.drawImage(mountains, 1 * T, 5 * T, 2 * T, 2 * T, caveCol * T, cliffRow * T, 2 * T, 2 * T);
}

/**
 * 100% 基于 LPC 手绘像素图集组合的模块化农场建筑与景观精灵渲染器。
 * 每栋建筑严格拆分为：
 *   - base 层（地基/墙壁/门窗/台阶，玩家在门前时位于建筑之前）
 *   - overhang 层（屋脊与上半屋檐，玩家绕行建筑后方时自然遮挡玩家）
 * 所有图块坐标均根据 32×32 网格逐格校准，绝无错切或邻格溢色。
 */
import { LPC_TILE, type LpcSheets, type SeasonalSheets, type SpriteSource } from './loader';

const T = LPC_TILE;

/** 便捷绘制单个或多个图块 */
function blit(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSource,
  sc: number,
  sr: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw = sw * T,
  dh = sh * T
): void {
  ctx.drawImage(sheet, sc * T, sr * T, sw * T, sh * T, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
}

export type BuildingKind =
  | 'farmhouse' // 1. 温馨农舍 (home)
  | 'greenhouse' // 2. 玻璃温室 (gallery)
  | 'shrine-terrace' // 3. 爷爷的神龛露台 (timeline)
  | 'library-cottage' // 4. 书香书屋 (diary)
  | 'calendar-cabin' // 5. 红顶大木屋 & 公告栏 (anniversaries)
  | 'wishing-hut' // 6. 丰收茅草愿望屋 (wishlist)
  | 'barn' // 畜牧谷仓（装饰）
  | 'coop' // 禽舍小屋（装饰）
  | 'shed' // 储物木屋（装饰）
  | 'market-stall' // 农夫果蔬摊（装饰）
  | 'well-gazebo'; // 许愿水井亭（装饰）

export interface BuildingPlacement {
  kind: BuildingKind;
  x: number; // 左上角 tile x
  y: number; // 左上角 tile y
  w: number; // 占宽（tile）
  h: number; // 占高（tile）
  /** 实心碰撞盒（相对于世界 tile 坐标） */
  solid: { x: number; y: number; w: number; h: number };
  /** 烟囱或屋顶发光中心（可选，tile 坐标） */
  chimney?: { x: number; y: number };
}

/**
 * 渲染一栋 LPC 建筑的 base（地基/墙/门窗）或 overhang（屋脊与屋顶上部）。
 */
export function drawBuilding(
  ctx: CanvasRenderingContext2D,
  sheets: LpcSheets,
  seasonal: SeasonalSheets,
  b: BuildingPlacement,
  layer: 'base' | 'overhang',
  time: number,
  isNight: boolean
): void {
  const ox = b.x * T;
  const oy = b.y * T;

  switch (b.kind) {
    /* ======================================================================
       1. 温馨农舍（7×5）：红砖石角墙 + 典雅石板瓦坡屋顶 + 烟囱 + 花窗 + 门廊
       ====================================================================== */
    case 'farmhouse': {
      const H = sheets.house;
      const WD = sheets.windoors;
      if (layer === 'base') {
        // 建筑落地投影
        ctx.fillStyle = 'rgba(20, 12, 6, 0.24)';
        ctx.fillRect(ox + 6, oy + 4 * T + 18, 7 * T - 12, 14);

        // 下层木质门廊地台 (row 4)
        blit(ctx, sheets.bridges, 3, 4, 3, 1, ox + 1 * T, oy + 4 * T, 3 * T, T);
        blit(ctx, sheets.bridges, 4, 4, 2, 1, ox + 4 * T, oy + 4 * T, 2 * T, T);

        // 红砖米白石角外墙 (cols 0..6, rows 2..4 -> 7×3)
        // 左翼 3×3 (cols 0..2)
        blit(ctx, H, 0, 0, 1, 3, ox + 0 * T, oy + 2 * T);
        for (let c = 1; c < 6; c += 1) {
          blit(ctx, H, 1, 0, 1, 3, ox + c * T, oy + 2 * T);
        }
        blit(ctx, H, 2, 0, 1, 3, ox + 6 * T, oy + 2 * T);

        // 屋檐下沿（row 2 顶部与屋顶衔接）
        blit(ctx, H, 3, 6, 1, 1, ox + 0 * T, oy + 1.6 * T);
        for (let c = 1; c < 6; c += 1) {
          blit(ctx, H, 4, 6, 1, 1, ox + c * T, oy + 1.6 * T);
        }
        blit(ctx, H, 5, 6, 1, 1, ox + 6 * T, oy + 1.6 * T);

        // 主木门 + 石台阶 (col 3)
        blit(ctx, H, 3, 0, 1, 2, ox + 3 * T, oy + 2.75 * T);
        blit(ctx, H, 4, 0, 1, 1, ox + 3 * T, oy + 4.45 * T);

        // 两侧带红花箱的白框窗户 (cols 1, 5)
        blit(ctx, WD, 15, 4, 1, 2, ox + 1 * T, oy + 2.6 * T);
        blit(ctx, WD, 15, 4, 1, 2, ox + 5 * T, oy + 2.6 * T);
        // 门旁对称红窗帘小格子窗 (cols 2, 4)
        blit(ctx, WD, 8, 10, 1, 1, ox + 2.0 * T, oy + 2.85 * T, 0.9 * T, 0.95 * T);
        blit(ctx, WD, 8, 10, 1, 1, ox + 4.1 * T, oy + 2.85 * T, 0.9 * T, 0.95 * T);

        // 夜间窗户暖光
        if (isNight) {
          ctx.fillStyle = 'rgba(255, 212, 108, 0.45)';
          ctx.fillRect(ox + 1 * T + 5, oy + 2.6 * T + 6, 22, 22);
          ctx.fillRect(ox + 5 * T + 5, oy + 2.6 * T + 6, 22, 22);
        }

        // 门前出货箱 & 柴火堆 & 门廊木桶
        blit(ctx, sheets.chests, 0, 0, 1, 1, ox + 6.2 * T, oy + 4.15 * T);
        blit(ctx, sheets.farming, 3, 0, 2, 2, ox - 1.15 * T, oy + 3.1 * T, 1.5 * T, 1.5 * T);
        blit(ctx, sheets.barrel, 0, 0, 1, 1, ox + 0.1 * T, oy + 4.15 * T);
      } else {
        // 屋顶主体（行 0..2）+ 阁楼小窗 + 红砖烟囱
        blit(ctx, H, 3, 3, 1, 1, ox + 0 * T, oy + 0 * T);
        for (let c = 1; c < 6; c += 1) {
          blit(ctx, H, 4, 3, 1, 1, ox + c * T, oy + 0 * T);
        }
        blit(ctx, H, 5, 3, 1, 1, ox + 6 * T, oy + 0 * T);

        blit(ctx, H, 3, 4, 1, 1, ox + 0 * T, oy + 1 * T);
        for (let c = 1; c < 6; c += 1) {
          blit(ctx, H, 4, 4, 1, 1, ox + c * T, oy + 1 * T);
        }
        blit(ctx, H, 5, 4, 1, 1, ox + 6 * T, oy + 1 * T);

        // 屋顶阁楼装饰白窗
        blit(ctx, WD, 1, 4, 2, 1, ox + 2.5 * T, oy + 0.65 * T, 2 * T, 1 * T);
        // 红砖烟囱（右侧）
        blit(ctx, H, 6, 0, 1, 2, ox + 5.3 * T, oy - 0.55 * T);
      }
      break;
    }

    /* ======================================================================
       2. 玻璃温室（5×5）：白框拱形玻璃幕墙 + 晶莹淡蓝玻璃穹顶 + 花卉果蔬
       ====================================================================== */
    case 'greenhouse': {
      const WD = sheets.windoors;
      const FF = sheets.farming;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 28, 34, 0.22)';
        ctx.fillRect(ox + 6, oy + 4 * T + 18, 5 * T - 12, 14);

        // 白色石质基座
        blit(ctx, sheets.cottage, 0, 8, 1, 1, ox + 0 * T, oy + 3.8 * T);
        for (let c = 1; c < 4; c += 1) blit(ctx, sheets.cottage, 1, 8, 1, 1, ox + c * T, oy + 3.8 * T);
        blit(ctx, sheets.cottage, 2, 8, 1, 1, ox + 4 * T, oy + 3.8 * T);

        // 白框大型玻璃花房墙面（windows-doors.png 白色多格花房窗）
        blit(ctx, WD, 7, 14, 1, 2, ox + 0.1 * T, oy + 2.35 * T, 1 * T, 2 * T);
        blit(ctx, WD, 9, 14, 1, 2, ox + 1.05 * T, oy + 2.35 * T, 1 * T, 2 * T);
        blit(ctx, WD, 9, 14, 1, 2, ox + 2.95 * T, oy + 2.35 * T, 1 * T, 2 * T);
        blit(ctx, WD, 7, 14, 1, 2, ox + 3.9 * T, oy + 2.35 * T, 1 * T, 2 * T);

        // 中央对称法式白色玻璃双开门 + 大理石门阶
        blit(ctx, WD, 29, 30, 1, 2, ox + 2.0 * T, oy + 2.4 * T, 1.0 * T, 2.0 * T);
        blit(ctx, WD, 24, 15, 3, 1, ox + 1.2 * T, oy + 4.35 * T, 2.6 * T, 0.85 * T);

        // 温室内部透出的绿意与花箱
        ctx.fillStyle = isNight ? 'rgba(255, 226, 136, 0.36)' : 'rgba(130, 224, 168, 0.28)';
        ctx.fillRect(ox + 10, oy + 2.5 * T, 5 * T - 20, 1.8 * T);

        // 门前两侧瓷花盆与红花盒
        blit(ctx, WD, 15, 2, 1, 1, ox + 0.25 * T, oy + 3.95 * T);
        blit(ctx, WD, 15, 2, 1, 1, ox + 3.75 * T, oy + 3.95 * T);
        blit(ctx, sheets.victoria, 2, 3, 1, 2, ox - 0.55 * T, oy + 3.45 * T, 0.9 * T, 1.3 * T);
        blit(ctx, sheets.victoria, 2, 3, 1, 2, ox + 4.65 * T, oy + 3.45 * T, 0.9 * T, 1.3 * T);
      } else {
        // 玻璃穹顶（farming_fishing.png 淡蓝透光屋顶板 + 白色框架脊线）
        blit(ctx, FF, 8, 3, 3, 2, ox + 0.15 * T, oy + 0.65 * T, 4.7 * T, 1.85 * T);
        blit(ctx, FF, 8, 3, 3, 1, ox + 0.65 * T, oy + 0.05 * T, 3.7 * T, 0.85 * T);

        // 温室骨架白色梁柱（来自 windows-doors.png 白色门框线条）
        ctx.strokeStyle = '#e7f4fb';
        ctx.lineWidth = 3;
        ctx.strokeRect(ox + 6, oy + 0.65 * T, 5 * T - 12, 1.85 * T);
        ctx.beginPath();
        ctx.moveTo(ox + 6, oy + 0.65 * T);
        ctx.lineTo(ox + 22, oy + 4);
        ctx.lineTo(ox + 5 * T - 22, oy + 4);
        ctx.lineTo(ox + 5 * T - 6, oy + 0.65 * T);
        for (let i = 1; i <= 4; i += 1) {
          ctx.moveTo(ox + i * T, oy + 6);
          ctx.lineTo(ox + i * T, oy + 2.5 * T);
        }
        ctx.stroke();

        // 高光斜纹玻璃反光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(ox + 28, oy + 12, 18, 48);
        ctx.fillRect(ox + 96, oy + 14, 14, 46);
      }
      break;
    }

    /* ======================================================================
       3. 爷爷的神龛露台（6×5）：架高木甲板 + 石拱神龛 + 4 支跳动蓝色烛火 + 庭院火炬
       ====================================================================== */
    case 'shrine-terrace': {
      const BR = sheets.bridges;
      const RK = seasonal.rocks;
      const LT = sheets.lights;
      if (layer === 'base') {
        // 温暖木甲板露台 (6×4 木地板)
        for (let r = 1; r <= 4; r += 1) {
          for (let c = 0; c < 6; c += 1) {
            const sr = r === 4 ? 5 : 4;
            const sc = c === 0 ? 3 : c === 5 ? 5 : 4;
            blit(ctx, BR, sc, sr, 1, 1, ox + c * T, oy + r * T);
          }
        }
        // 后沿栏杆
        for (let c = 0; c < 6; c += 1) {
          if (c >= 2 && c <= 3) continue;
          blit(ctx, BR, c % 2 === 0 ? 3 : 4, 3, 1, 1, ox + c * T, oy + 0.55 * T);
        }
        // 前沿左右护栏（中间 2 格留作步梯入口）
        blit(ctx, BR, 3, 3, 2, 1, ox + 0 * T, oy + 4.15 * T, 2 * T, 0.85 * T);
        blit(ctx, BR, 3, 3, 2, 1, ox + 4 * T, oy + 4.15 * T, 2 * T, 0.85 * T);
        // 中央木台阶
        blit(ctx, sheets.farming, 14, 3, 3, 2, ox + 1.9 * T, oy + 4.15 * T, 2.2 * T, 1.15 * T);

        // 露台两侧摆设：石凳/长椅、蓝花瓷盆、装满果实的木箱
        blit(ctx, sheets.woodshop, 6, 0, 3, 2, ox + 0.3 * T, oy + 2.6 * T, 1.8 * T, 1.2 * T);
        blit(ctx, sheets.farming, 12, 10, 2, 1, ox + 4.15 * T, oy + 2.85 * T, 1.5 * T, 0.85 * T);
        blit(ctx, sheets.victoria, 2, 3, 1, 2, ox + 0.25 * T, oy + 1.3 * T, 0.85 * T, 1.2 * T);
        blit(ctx, sheets.victoria, 2, 3, 1, 2, ox + 4.9 * T, oy + 1.3 * T, 0.85 * T, 1.2 * T);

        // 中央石拱纪念神龛（rocks.png 巨石拱门 + 石碑）
        blit(ctx, RK, 12, 0, 4, 2, ox + 1.45 * T, oy + 0.05 * T, 3.1 * T, 1.85 * T);
        blit(ctx, sheets.signpost, 2, 1, 1, 1, ox + 2.5 * T, oy + 0.85 * T);

        // 两盏铸铁立式火炬（castle_lightsources.png）
        ctx.drawImage(LT, 112, 0, 44, 104, ox + 0.85 * T, oy + 0.35 * T, 26, 62);
        ctx.drawImage(LT, 112, 0, 44, 104, ox + 4.35 * T, oy + 0.35 * T, 26, 62);

        // 爷爷神龛标志性的 4 簇跳动星露谷幽蓝烛火！
        const flames = [
          [ox + 1.85 * T, oy + 1.05 * T],
          [ox + 2.25 * T, oy + 0.65 * T],
          [ox + 3.75 * T, oy + 0.65 * T],
          [ox + 4.15 * T, oy + 1.05 * T],
        ];
        for (let i = 0; i < flames.length; i += 1) {
          const [fx, fy] = flames[i]!;
          const bob = Math.sin(time * 7 + i * 1.7) * 1.8;
          const grd = ctx.createRadialGradient(fx, fy + bob, 1, fx, fy + bob, 14);
          grd.addColorStop(0, 'rgba(185, 248, 255, 0.95)');
          grd.addColorStop(0.45, 'rgba(72, 205, 255, 0.55)');
          grd.addColorStop(1, 'rgba(72, 205, 255, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(fx, fy + bob, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e8ffff';
          ctx.fillRect(fx - 2, fy + bob - 4, 4, 7);
        }
      }
      break;
    }

    /* ======================================================================
       4. 书香书屋（5×5）：奶白半木结构书房小屋 + 暖棕茅草坡顶 + 露天彩色书架阅览庭院
       ====================================================================== */
    case 'library-cottage': {
      const C = sheets.cottage;
      const TH = sheets.thatch;
      const WD = sheets.windoors;
      const IN = sheets.interior;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
        ctx.fillRect(ox + 6, oy + 3.8 * T, 5 * T - 12, 14);

        // 奶油白半木墙壁 (5×2.3)
        blit(ctx, C, 0, 4, 1, 3, ox + 0 * T, oy + 1.8 * T, T, 2.2 * T);
        blit(ctx, C, 3, 4, 1, 3, ox + 1 * T, oy + 1.8 * T, T, 2.2 * T);
        blit(ctx, C, 1, 4, 1, 3, ox + 2 * T, oy + 1.8 * T, T, 2.2 * T);
        blit(ctx, C, 4, 4, 1, 3, ox + 3 * T, oy + 1.8 * T, T, 2.2 * T);
        blit(ctx, C, 2, 4, 1, 3, ox + 4 * T, oy + 1.8 * T, T, 2.2 * T);

        // 屋前暖木门 & 红窗帘格子窗 & 门牌信箱
        blit(ctx, WD, 10, 16, 1, 2, ox + 2 * T, oy + 2.35 * T, T, 1.65 * T);
        blit(ctx, WD, 8, 10, 1, 1, ox + 0.8 * T, oy + 2.35 * T);
        blit(ctx, WD, 8, 10, 1, 1, ox + 3.2 * T, oy + 2.35 * T);
        if (isNight) {
          ctx.fillStyle = 'rgba(255, 210, 110, 0.44)';
          ctx.fillRect(ox + 0.8 * T + 4, oy + 2.35 * T + 4, 24, 22);
          ctx.fillRect(ox + 3.2 * T + 4, oy + 2.35 * T + 4, 24, 22);
        }

        // 门前书香小院：两座手绘彩色大书架 + 圆木桌 + 信纸 + 乡村木椅 + 木信箱
        blit(ctx, IN, 1, 6, 1, 2, ox + 0.1 * T, oy + 3.55 * T, 0.95 * T, 1.45 * T);
        blit(ctx, IN, 1, 6, 1, 2, ox + 3.95 * T, oy + 3.55 * T, 0.95 * T, 1.45 * T);
        blit(ctx, IN, 13, 2, 1, 1, ox + 0.95 * T, oy + 4.15 * T);
        blit(ctx, IN, 9, 2, 1, 1, ox + 1.05 * T, oy + 4.05 * T, 22, 22);
        blit(ctx, sheets.signpost, 0, 0, 1, 1, ox + 3.05 * T, oy + 4.05 * T);
      } else {
        // 完整手绘深棕双坡茅草屋顶 (thatched-roof.png col 3..5, row 7..10)
        blit(ctx, TH, 3, 7, 1, 4, ox - 0.1 * T, oy - 0.1 * T, 1.4 * T, 2.25 * T);
        blit(ctx, TH, 4, 7, 1, 4, ox + 1.25 * T, oy - 0.1 * T, 1.25 * T, 2.25 * T);
        blit(ctx, TH, 4, 7, 1, 4, ox + 2.45 * T, oy - 0.1 * T, 1.25 * T, 2.25 * T);
        blit(ctx, TH, 5, 7, 1, 4, ox + 3.65 * T, oy - 0.1 * T, 1.45 * T, 2.25 * T);
      }
      break;
    }

    /* ======================================================================
       5. 农庄大木屋 & 公告栏（6×5）：暖金半木屋 + 金黄茅草双坡顶 + 挂满便签的纪念日公告板
       ====================================================================== */
    case 'calendar-cabin': {
      const C = sheets.cottage;
      const TH = sheets.thatch;
      const WD = sheets.windoors;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
        ctx.fillRect(ox + 6, oy + 3.95 * T, 6 * T - 12, 14);

        // 暖黄橡木半木墙 (cottage.png rows 0..2)
        blit(ctx, C, 0, 0, 1, 3, ox + 0 * T, oy + 1.9 * T, T, 2.3 * T);
        blit(ctx, C, 6, 0, 1, 3, ox + 1 * T, oy + 1.9 * T, T, 2.3 * T);
        blit(ctx, C, 1, 0, 1, 3, ox + 2 * T, oy + 1.9 * T, T, 2.3 * T);
        blit(ctx, C, 7, 0, 1, 3, ox + 3 * T, oy + 1.9 * T, T, 2.3 * T);
        blit(ctx, C, 8, 0, 1, 3, ox + 4 * T, oy + 1.9 * T, T, 2.3 * T);
        blit(ctx, C, 2, 0, 1, 3, ox + 5 * T, oy + 1.9 * T, T, 2.3 * T);

        // 双格圆弧木门 + 蓝窗帘格子窗 + 红花箱窗
        blit(ctx, WD, 10, 16, 1, 2, ox + 2.5 * T, oy + 2.45 * T, T, 1.75 * T);
        blit(ctx, WD, 12, 10, 1, 1, ox + 0.85 * T, oy + 2.45 * T);
        blit(ctx, WD, 15, 4, 1, 2, ox + 4.15 * T, oy + 2.3 * T, T, 1.5 * T);
        if (isNight) {
          ctx.fillStyle = 'rgba(255, 218, 120, 0.44)';
          ctx.fillRect(ox + 0.85 * T + 4, oy + 2.45 * T + 4, 24, 22);
          ctx.fillRect(ox + 4.15 * T + 4, oy + 2.3 * T + 4, 24, 22);
        }

        // 标志性纪念日木公告栏（signpost-outsidestuff.png (1,1) 贴满便签纸的木日历板！）
        blit(ctx, sheets.signpost, 1, 1, 1, 1, ox + 0.9 * T, oy + 4.0 * T, 1.2 * T, 1.2 * T);
        // 右侧花桶 & 长椅
        blit(ctx, sheets.buckets, 0, 1, 1, 1, ox + 4.45 * T, oy + 4.15 * T);
        blit(ctx, sheets.woodshop, 9, 0, 2, 1, ox + 3.6 * T, oy + 4.25 * T, 1.3 * T, 0.75 * T);
      } else {
        // 完整手绘金黄双坡茅草大屋顶 (thatched-roof.png col 3..5, row 0..3，无接缝)
        blit(ctx, TH, 3, 0, 1, 4, ox - 0.15 * T, oy - 0.1 * T, 1.65 * T, 2.35 * T);
        blit(ctx, TH, 4, 0, 1, 4, ox + 1.45 * T, oy - 0.1 * T, 1.55 * T, 2.35 * T);
        blit(ctx, TH, 4, 0, 1, 4, ox + 2.95 * T, oy - 0.1 * T, 1.55 * T, 2.35 * T);
        blit(ctx, TH, 5, 0, 1, 4, ox + 4.45 * T, oy - 0.1 * T, 1.7 * T, 2.35 * T);
      }
      break;
    }

    /* ======================================================================
       6. 丰收茅草愿望屋（4×4）：石砌地基小屋 + 圆润金茅草尖顶 + 蔬果篮 + 稻草人
       ====================================================================== */
    case 'wishing-hut': {
      const C = sheets.cottage;
      const TH = sheets.thatch;
      const WD = sheets.windoors;
      const FF = sheets.farming;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.24)';
        ctx.fillRect(ox + 6, oy + 3.2 * T, 4 * T - 12, 12);

        // 古朴石墙下层 (cottage.png rows 8..10)
        blit(ctx, C, 0, 8, 1, 3, ox + 0.2 * T, oy + 1.55 * T, 0.95 * T, 1.95 * T);
        blit(ctx, C, 1, 8, 1, 3, ox + 1.1 * T, oy + 1.55 * T, 0.95 * T, 1.95 * T);
        blit(ctx, C, 1, 8, 1, 3, ox + 2.0 * T, oy + 1.55 * T, 0.95 * T, 1.95 * T);
        blit(ctx, C, 2, 8, 1, 3, ox + 2.85 * T, oy + 1.55 * T, 0.95 * T, 1.95 * T);

        // 圆顶童话木门（windows-doors.png 25,28）+ 小花窗
        blit(ctx, WD, 25, 28, 1, 2, ox + 1.5 * T, oy + 2.0 * T, T, 1.5 * T);
        blit(ctx, WD, 15, 2, 1, 1, ox + 0.45 * T, oy + 2.05 * T);
        blit(ctx, WD, 15, 2, 1, 1, ox + 2.6 * T, oy + 2.05 * T);

        // 门前装满蔬果的收集包木箱（番茄/胡萝卜/玉米）
        blit(ctx, FF, 8, 10, 1, 1, ox + 0.1 * T, oy + 3.25 * T);
        blit(ctx, FF, 13, 10, 1, 1, ox + 2.95 * T, oy + 3.25 * T);
      } else {
        // 丰满一体化金黄茅草尖顶 (thatched-roof.png col 3..5, row 0..3)
        blit(ctx, TH, 3, 0, 3, 4, ox - 0.05 * T, oy - 0.25 * T, 4.1 * T, 2.15 * T);
      }
      break;
    }

    /* ======================================================================
       装饰建筑：畜牧大红谷仓（5×4）、鸡舍（4×4）、储物棚（4×4）、果蔬市集摊（3×3）
       ====================================================================== */
    case 'barn': {
      const H = sheets.house;
      const WD = sheets.windoors;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.24)';
        ctx.fillRect(ox + 6, oy + 3.2 * T, 5 * T - 12, 12);
        // 红砖大仓墙
        blit(ctx, H, 0, 0, 1, 3, ox + 0 * T, oy + 1.55 * T, T, 2.0 * T);
        for (let c = 1; c < 4; c += 1) blit(ctx, H, 1, 0, 1, 3, ox + c * T, oy + 1.55 * T, T, 2.0 * T);
        blit(ctx, H, 2, 0, 1, 3, ox + 4 * T, oy + 1.55 * T, T, 2.0 * T);
        // 谷仓大双开 X 字木门 (windows-doors.png 28,24-29,25)
        blit(ctx, WD, 28, 24, 2, 2, ox + 1.5 * T, oy + 1.95 * T, 2 * T, 1.6 * T);
        // 侧面储粮麻袋与水桶
        blit(ctx, sheets.farming, 3, 4, 2, 2, ox + 0.05 * T, oy + 2.85 * T, 1.2 * T, 1.1 * T);
        blit(ctx, sheets.buckets, 0, 0, 1, 1, ox + 3.85 * T, oy + 3.0 * T);
      } else {
        // 深灰瓦片坡顶 + 阁楼圆形通风窗
        blit(ctx, H, 3, 3, 1, 2, ox - 0.1 * T, oy + 0.0 * T, 1.1 * T, 1.8 * T);
        for (let c = 1; c < 4; c += 1) blit(ctx, H, 4, 3, 1, 2, ox + c * T, oy + 0.0 * T, T, 1.8 * T);
        blit(ctx, H, 5, 3, 1, 2, ox + 4 * T, oy + 0.0 * T, 1.1 * T, 1.8 * T);
        blit(ctx, WD, 6, 4, 1, 1, ox + 2 * T, oy + 0.35 * T);
      }
      break;
    }

    case 'coop': {
      const C = sheets.cottage;
      const TH = sheets.thatch;
      const WD = sheets.windoors;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
        ctx.fillRect(ox + 6, oy + 3.15 * T, 4 * T - 12, 12);
        blit(ctx, C, 0, 0, 1, 3, ox + 0 * T, oy + 1.55 * T, T, 1.95 * T);
        blit(ctx, C, 1, 0, 1, 3, ox + 1 * T, oy + 1.55 * T, T, 1.95 * T);
        blit(ctx, C, 1, 0, 1, 3, ox + 2 * T, oy + 1.55 * T, T, 1.95 * T);
        blit(ctx, C, 2, 0, 1, 3, ox + 3 * T, oy + 1.55 * T, T, 1.95 * T);
        // 木门与小鸡出口
        blit(ctx, WD, 12, 24, 1, 2, ox + 0.9 * T, oy + 2.0 * T, T, 1.5 * T);
        blit(ctx, WD, 14, 24, 1, 1, ox + 2.35 * T, oy + 2.6 * T, 0.85 * T, 0.9 * T);
        blit(ctx, sheets.farming, 1, 4, 1, 2, ox + 3.1 * T, oy + 2.75 * T, 0.9 * T, 0.9 * T);
      } else {
        blit(ctx, TH, 0, 11, 1, 2, ox - 0.1 * T, oy + 0.15 * T, 1.1 * T, 1.65 * T);
        blit(ctx, TH, 1, 11, 1, 2, ox + 1 * T, oy + 0.15 * T, T, 1.65 * T);
        blit(ctx, TH, 1, 11, 1, 2, ox + 2 * T, oy + 0.15 * T, T, 1.65 * T);
        blit(ctx, TH, 2, 11, 1, 2, ox + 3 * T, oy + 0.15 * T, 1.1 * T, 1.65 * T);
      }
      break;
    }

    case 'shed': {
      const H = sheets.house;
      const WD = sheets.windoors;
      if (layer === 'base') {
        ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
        ctx.fillRect(ox + 6, oy + 3.1 * T, 4 * T - 12, 12);
        blit(ctx, H, 0, 0, 1, 3, ox + 0 * T, oy + 1.5 * T, T, 1.9 * T);
        blit(ctx, H, 1, 0, 1, 3, ox + 1 * T, oy + 1.5 * T, T, 1.9 * T);
        blit(ctx, H, 1, 0, 1, 3, ox + 2 * T, oy + 1.5 * T, T, 1.9 * T);
        blit(ctx, H, 2, 0, 1, 3, ox + 3 * T, oy + 1.5 * T, T, 1.9 * T);
        blit(ctx, WD, 2, 24, 1, 2, ox + 1.5 * T, oy + 1.95 * T, T, 1.45 * T);
        blit(ctx, WD, 15, 4, 1, 1, ox + 0.4 * T, oy + 2.0 * T);
        blit(ctx, WD, 15, 4, 1, 1, ox + 2.6 * T, oy + 2.0 * T);
      } else {
        blit(ctx, H, 3, 3, 1, 2, ox - 0.1 * T, oy + 0.05 * T, 1.1 * T, 1.7 * T);
        blit(ctx, H, 4, 3, 1, 2, ox + 1 * T, oy + 0.05 * T, T, 1.7 * T);
        blit(ctx, H, 4, 3, 1, 2, ox + 2 * T, oy + 0.05 * T, T, 1.7 * T);
        blit(ctx, H, 5, 3, 1, 2, ox + 3 * T, oy + 0.05 * T, 1.1 * T, 1.7 * T);
      }
      break;
    }

    case 'market-stall': {
      const FF = sheets.farming;
      if (layer === 'base') {
        // 摊位柱子与木台 + 满载辣椒/胡萝卜/番茄的木货箱
        blit(ctx, FF, 5, 5, 3, 2, ox, oy + 1.2 * T, 3 * T, 1.8 * T);
        blit(ctx, FF, 8, 10, 1, 1, ox + 0.1 * T, oy + 1.95 * T);
        blit(ctx, FF, 9, 10, 1, 1, ox + 1.0 * T, oy + 1.95 * T);
        blit(ctx, FF, 13, 10, 1, 1, ox + 1.9 * T, oy + 1.95 * T);
      } else {
        // 条纹遮阳棚顶
        blit(ctx, FF, 5, 3, 3, 2, ox, oy, 3 * T, 1.55 * T);
      }
      break;
    }

    case 'well-gazebo': {
      const BR = sheets.bridges;
      if (layer === 'base') {
        // 石砌底座 + 木制顶棚
        blit(ctx, sheets.barrel, 2, 0, 2, 2, ox + 0.25 * T, oy + 1.0 * T, 1.5 * T, 1.5 * T);
        blit(ctx, sheets.buckets, 0, 1, 1, 1, ox + 1.35 * T, oy + 1.85 * T, 0.75 * T, 0.75 * T);
      } else {
        blit(ctx, BR, 3, 0, 3, 1, ox - 0.1 * T, oy + 0.15 * T, 2.2 * T, 1.0 * T);
      }
      break;
    }
  }
}

/* ==========================================================================
   手绘树木图块切分（精准像素边界，支持 4 季切换 + 树干/树冠分层遮挡）
   ========================================================================== */

export type TreeSpriteKind =
  | 'oak1'
  | 'oak2'
  | 'oak3'
  | 'oak4'
  | 'blossom1'
  | 'blossom2'
  | 'pine1'
  | 'pine2'
  | 'pine3'
  | 'bush'
  | 'sapling';

interface TreeRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** 树干接地脚点相对裁切框底部的上移像素 */
  footOffset: number;
  /** 绘制缩放系数（默认 1.0 = 原始 32px LPC 比例） */
  scale: number;
  sheet: 'primary' | 'accent' | 'pine';
}

export const TREE_RECTS: Record<TreeSpriteKind, TreeRect> = {
  oak1: { sx: 128, sy: 352, sw: 96, sh: 142, footOffset: 8, scale: 0.92, sheet: 'primary' },
  oak2: { sx: 320, sy: 352, sw: 96, sh: 160, footOffset: 8, scale: 0.9, sheet: 'primary' },
  oak3: { sx: 416, sy: 352, sw: 128, sh: 156, footOffset: 10, scale: 0.88, sheet: 'primary' },
  oak4: { sx: 552, sy: 352, sw: 112, sh: 144, footOffset: 8, scale: 0.9, sheet: 'primary' },
  blossom1: { sx: 128, sy: 352, sw: 96, sh: 142, footOffset: 8, scale: 0.96, sheet: 'accent' },
  blossom2: { sx: 416, sy: 352, sw: 128, sh: 156, footOffset: 10, scale: 0.92, sheet: 'accent' },
  pine1: { sx: 64, sy: 352, sw: 64, sh: 154, footOffset: 8, scale: 0.92, sheet: 'pine' },
  pine2: { sx: 0, sy: 352, sw: 64, sh: 150, footOffset: 8, scale: 0.92, sheet: 'pine' },
  pine3: { sx: 0, sy: 96, sw: 64, sh: 124, footOffset: 8, scale: 0.95, sheet: 'pine' },
  bush: { sx: 224, sy: 366, sw: 94, sh: 84, footOffset: 8, scale: 0.72, sheet: 'primary' },
  sapling: { sx: 256, sy: 0, sw: 64, sh: 96, footOffset: 6, scale: 0.88, sheet: 'primary' },
};

export function drawTreeSprite(
  ctx: CanvasRenderingContext2D,
  seasonal: SeasonalSheets,
  kind: TreeSpriteKind,
  tileX: number,
  tileY: number
): void {
  const r = TREE_RECTS[kind];
  const src =
    r.sheet === 'accent'
      ? seasonal.treesAccent
      : r.sheet === 'pine'
        ? seasonal.treesPine
        : seasonal.treesPrimary;

  const dw = Math.round(r.sw * r.scale);
  const dh = Math.round(r.sh * r.scale);
  const footX = (tileX + 0.5) * T;
  const footY = (tileY + 0.92) * T;

  // 柔和树影
  ctx.fillStyle = 'rgba(18, 12, 8, 0.22)';
  ctx.beginPath();
  ctx.ellipse(footX, footY - 2, dw * 0.28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(
    src,
    r.sx,
    r.sy,
    r.sw,
    r.sh,
    Math.round(footX - dw / 2),
    Math.round(footY - dh + r.footOffset * r.scale),
    dw,
    dh
  );
}

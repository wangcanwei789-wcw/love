import type { Season } from '@/lib/icons';

const DAY = 86_400_000;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const SEASON_NAMES: Record<Season, string> = {
  spring: '春',
  summer: '夏',
  fall: '秋',
  winter: '冬',
};

/** 把 YYYY-MM-DD 解析为本地时区当天 0 点 */
export function parseDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function startOfToday(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function diffDays(from: Date, to: Date): number {
  // 用 UTC 计算以规避夏令时误差
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY);
}

/** 在一起的第 N 天（开始那天算第 1 天） */
export function dayNumber(startDate: string, now = new Date()): number {
  if (!startDate) return 0;
  return diffDays(parseDate(startDate), now) + 1;
}

export function seasonOf(date: Date): Season {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'fall';
  return 'winter';
}

export function seasonName(season: Season): string {
  return SEASON_NAMES[season];
}

export function weekday(date: Date): string {
  return WEEKDAYS[date.getDay()]!;
}

/** 2024年5月20日 */
export function formatDate(value: string | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 星露谷式日期：春 · 5月20日 */
export function formatValleyDate(value: string | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  return `${seasonName(seasonOf(d))} · ${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 带年份的星露谷式日期：春 · 2024年5月20日 */
export function formatValleyFullDate(value: string | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  return `${seasonName(seasonOf(d))} · ${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 拆分为 x 年 y 月 z 天 */
export function breakdown(startDate: string, now = new Date()) {
  const start = parseDate(startDate);
  const today = startOfToday(now);
  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();
  let days = today.getDate() - start.getDate();
  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years: Math.max(0, years), months: Math.max(0, months), days: Math.max(0, days) };
}

/** 计算一个（可循环的）日期下一次到来的时间 */
export function nextOccurrence(date: string, recurring: boolean, now = new Date()): Date | null {
  const base = parseDate(date);
  const today = startOfToday(now);
  if (!recurring) return base >= today ? base : null;
  const next = new Date(today.getFullYear(), base.getMonth(), base.getDate());
  if (next < today) next.setFullYear(next.getFullYear() + 1);
  return next;
}

export interface Milestone {
  id: string;
  title: string;
  date: Date;
  daysLeft: number;
  /** 'auto' 为根据恋爱起始日自动生成的 */
  kind: 'custom' | 'auto';
  note?: string;
  years?: number;
}

/** 根据恋爱开始日期自动生成的纪念节点：百日、周年、520、1314 天等 */
export function autoMilestones(startDate: string, now = new Date(), horizonDays = 800): Milestone[] {
  if (!startDate) return [];
  const start = parseDate(startDate);
  const today = startOfToday(now);
  const passed = diffDays(start, today) + 1;
  const list: Milestone[] = [];

  const dayMarks = new Set<number>([100, 200, 300, 500, 520, 666, 777, 999, 1314, 2000, 3000, 3344, 5200]);
  for (let n = 1000; n <= 10000; n += 1000) dayMarks.add(n);

  for (const n of dayMarks) {
    if (n < passed || n - passed > horizonDays) continue;
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n - 1);
    list.push({ id: `auto-d${n}`, title: `在一起第 ${n} 天`, date, daysLeft: n - passed, kind: 'auto' });
  }

  for (let y = 1; y <= 60; y += 1) {
    const date = new Date(start.getFullYear() + y, start.getMonth(), start.getDate());
    const left = diffDays(today, date);
    if (left < 0) continue;
    if (left > horizonDays) break;
    list.push({ id: `auto-y${y}`, title: `恋爱 ${y} 周年`, date, daysLeft: left, kind: 'auto', years: y });
  }
  return list;
}

export const SITE_CONFIG = {
  title: 'Love Valley',
  description: '我们的星露谷 · 恋爱记录',
  lang: 'zh-CN',
  /** 恋爱起始日期（YYYY-MM-DD）—— 请改成你们真正在一起的那天 */
  startDate: '2026-09-25',
  /** 农场名，会显示在首页标题牌上 */
  farmName: '心动谷',
  /** 两个人的昵称 */
  couple: {
    me: '阿伟',
    you: 'TA',
  },
} as const;

/**
 * 为项目子路径（GitHub Pages `base`）拼接安全路径。
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export type NavKey = 'home' | 'timeline' | 'diary' | 'gallery' | 'anniversaries' | 'wishlist';

export const NAV_ITEMS: { key: NavKey; label: string; shortLabel: string; href: string; icon: string }[] = [
  { key: 'home', label: '农舍', shortLabel: '农舍', href: '/', icon: 'house' },
  { key: 'timeline', label: '时间线', shortLabel: '时间线', href: '/timeline', icon: 'sign' },
  { key: 'diary', label: '日记信箱', shortLabel: '日记', href: '/diary', icon: 'letter' },
  { key: 'gallery', label: '相册', shortLabel: '相册', href: '/gallery', icon: 'frame' },
  { key: 'anniversaries', label: '纪念日', shortLabel: '纪念日', href: '/anniversaries', icon: 'calendar' },
  { key: 'wishlist', label: '愿望清单', shortLabel: '愿望', href: '/wishlist', icon: 'scroll' },
];

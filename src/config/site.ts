export const SITE_CONFIG = {
  title: 'Love',
  description: '恋爱记录站点',
  lang: 'zh-CN',
  /** 恋爱起始日期（YYYY-MM-DD），后续按需填写 */
  startDate: '',
} as const;

/**
 * 为项目子路径（GitHub Pages `base`）拼接安全路径。
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

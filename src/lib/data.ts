/**
 * 前端数据加载：统一处理「真实数据 / 示例数据 / 加载失败」三种状态。
 * 规则：未配置数据源，或 URL 带 ?demo 参数时，使用示例数据。
 */
import { dataProvider } from '@/services';
import {
  demoAnniversaries,
  demoDiary,
  demoPhotoAlbums,
  demoPhotos,
  demoTimeline,
  demoWishlist,
} from '@/lib/demo-data';

export type DataSource = 'remote' | 'demo' | 'error';

export interface LoadResult<T> {
  items: T[];
  source: DataSource;
  error?: string;
}

function isRemoteConfigured(): boolean {
  const env = import.meta.env;
  if (dataProvider.kind === 'github-issues') {
    return Boolean(env.PUBLIC_GITHUB_OWNER && env.PUBLIC_GITHUB_REPO);
  }
  return Boolean(
    env.PUBLIC_SUPABASE_URL && (env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function isDemoMode(): boolean {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('demo')) {
    return true;
  }
  return !isRemoteConfigured();
}

async function run<T>(remote: () => Promise<T[]>, demo: T[]): Promise<LoadResult<T>> {
  if (isDemoMode()) return { items: demo, source: 'demo' };
  try {
    return { items: await remote(), source: 'remote' };
  } catch (err) {
    console.error('[love] 数据加载失败', err);
    return { items: [], source: 'error', error: err instanceof Error ? err.message : String(err) };
  }
}

export const loadTimeline = () => run(() => dataProvider.listTimelineEvents(), demoTimeline);
export const loadDiary = () => run(() => dataProvider.listDiaryEntries(), demoDiary);
export const loadPhotos = () => run(() => dataProvider.listPhotos(), demoPhotos);
export const loadPhotoAlbums = () => run(() => dataProvider.listPhotoAlbums(), demoPhotoAlbums);
export const loadAnniversaries = () => run(() => dataProvider.listAnniversaries(), demoAnniversaries);
export const loadWishlist = () => run(() => dataProvider.listWishlist(), demoWishlist);

/**
 * Cloudflare R2 图床客户端（通过 love-media Worker 网关）：
 * - 免费额度：10 GB Standard 存储 + 无限免流量费（$0 Egress）
 * - 鉴权方式：携带当前 Supabase 会话 JWT，由 Worker 核验 couple_members 白名单
 * - 兼容历史数据：R2 对象在数据库 storage_path 中以 "r2:" 前缀标识，
 *   旧的 Supabase Storage 对象不带前缀，删除时自动路由至对应后端。
 */

export const MAX_PHOTO_FILE_SIZE_MB = 50;
export const MAX_PHOTO_FILE_SIZE_BYTES = MAX_PHOTO_FILE_SIZE_MB * 1024 * 1024;
export const R2_STORAGE_PATH_PREFIX = 'r2:';

export interface UploadedPhotoResult {
  storagePath: string;
  publicUrl: string;
}

export interface R2StorageStats {
  provider: 'cloudflare-r2';
  bucket: string;
  objectCount: number;
  totalBytes: number;
  freeTierBytes: number;
  usedPercent: number;
}

export function getMediaApiUrl(): string {
  return (import.meta.env.PUBLIC_MEDIA_API_URL ?? '').trim().replace(/\/+$/, '');
}

export function isR2MediaConfigured(): boolean {
  return Boolean(getMediaApiUrl());
}

export function isR2StoragePath(storagePath: string | null | undefined): boolean {
  return Boolean(storagePath && storagePath.startsWith(R2_STORAGE_PATH_PREFIX));
}

export function getMediaStorageLabel(): string {
  return isR2MediaConfigured() ? 'Cloudflare R2（10GB 免费 · 无限流量）' : 'Supabase Storage';
}

function encodeObjectKeyPath(objectKey: string): string {
  return objectKey
    .replace(/^r2:/, '')
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown; message?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
  } catch {
    // Non-JSON error body
  }
  return `${fallback}（HTTP ${res.status}）`;
}

export async function uploadPhotoToR2(
  file: File,
  folder: string,
  accessToken: string
): Promise<UploadedPhotoResult> {
  const baseUrl = getMediaApiUrl();
  if (!baseUrl) {
    throw new Error('尚未配置 PUBLIC_MEDIA_API_URL 图床服务地址');
  }
  if (file.size > MAX_PHOTO_FILE_SIZE_BYTES) {
    throw new Error(`图片「${file.name}」体积超过 ${MAX_PHOTO_FILE_SIZE_MB}MB 限制`);
  }

  const params = new URLSearchParams({
    folder,
    filename: file.name || 'photo.jpg',
  });

  const res = await fetch(`${baseUrl}/api/photos?${params.toString()}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `上传图片「${file.name}」到 R2 失败`));
  }

  const data = (await res.json()) as Partial<UploadedPhotoResult>;
  if (!data.storagePath || !data.publicUrl) {
    throw new Error('R2 图床返回数据不完整，请稍后重试');
  }

  return {
    storagePath: data.storagePath,
    publicUrl: data.publicUrl,
  };
}

export async function deletePhotoFromR2(
  storagePath: string,
  accessToken: string
): Promise<void> {
  const baseUrl = getMediaApiUrl();
  if (!baseUrl) {
    throw new Error('尚未配置 PUBLIC_MEDIA_API_URL 图床服务地址');
  }

  const encodedPath = encodeObjectKeyPath(storagePath);
  const res = await fetch(`${baseUrl}/api/photos/${encodedPath}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, '删除 R2 照片失败'));
  }
}

export async function fetchR2StorageStats(accessToken: string): Promise<R2StorageStats | null> {
  const baseUrl = getMediaApiUrl();
  if (!baseUrl) return null;

  const res = await fetch(`${baseUrl}/api/storage-stats`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) return null;
  return (await res.json()) as R2StorageStats;
}

// Worker Env types are generated automatically into .cloudflare/types/index.d.ts via `cf workers types`.

const DEFAULT_MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED_FOLDERS = new Set(['gallery', 'timeline', 'albums', 'uploads']);
const OBJECT_KEY_RE = /^(gallery|timeline|albums|uploads)\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/bmp': 'bmp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
};

interface CoupleAuthInfo {
  userId: string;
  slot: string;
}

function parseMaxUploadBytes(env: Env): number {
  const parsed = Number(env.MAX_UPLOAD_BYTES);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(Math.floor(parsed), 95 * 1024 * 1024);
  }
  return DEFAULT_MAX_UPLOAD_BYTES;
}

function isOriginAllowed(origin: string | null, env: Env): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }

  const configured = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (configured.includes('*')) return true;
  return configured.includes(origin);
}

function buildApiCorsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers();
  const origin = request.headers.get('Origin');
  if (origin && isOriginAllowed(origin, env)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-File-Name, X-File-Folder'
  );
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

function jsonResponse(
  data: unknown,
  status: number,
  request: Request,
  env: Env
): Response {
  const headers = buildApiCorsHeaders(request, env);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

function normalizeObjectKey(raw: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const cleaned = decoded.replace(/^\/+/, '').replace(/^r2:/, '');
  if (cleaned.includes('..') || !OBJECT_KEY_RE.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function resolveMimeAndExt(
  contentTypeHeader: string | null,
  fileName: string | null
): { contentType: string; ext: string } | null {
  const rawMime = (contentTypeHeader ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const rawExt = fileName?.includes('.')
    ? fileName.split('.').pop()?.trim().toLowerCase() ?? ''
    : '';

  if (rawMime && rawMime in MIME_TO_EXT) {
    const ext = rawExt && rawExt in EXT_TO_MIME ? rawExt : MIME_TO_EXT[rawMime]!;
    return { contentType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime, ext };
  }

  if (rawExt && rawExt in EXT_TO_MIME) {
    return { contentType: EXT_TO_MIME[rawExt]!, ext: rawExt === 'jpeg' ? 'jpg' : rawExt };
  }

  return null;
}

async function verifyCoupleMember(
  request: Request,
  env: Env
): Promise<{ ok: true; member: CoupleAuthInfo } | { ok: false; status: number; message: string }> {
  const authHeader = request.headers.get('Authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    return { ok: false, status: 401, message: '缺少登录凭证，请先登录后再操作' };
  }

  const supabaseUrl = (env.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY ?? '';
  if (!supabaseUrl || !publishableKey) {
    console.error(JSON.stringify({ message: 'missing supabase config in worker env' }));
    return { ok: false, status: 500, message: '图床服务鉴权配置缺失' };
  }

  const checkUrl = `${supabaseUrl}/rest/v1/couple_members?select=user_id,character_slot&limit=1`;
  let res: Response;
  try {
    res = await fetch(checkUrl, {
      method: 'GET',
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        message: 'supabase auth check network failure',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return { ok: false, status: 502, message: '无法连接登录鉴权服务，请稍后重试' };
  }

  if (res.status === 401 || res.status === 403) {
    return { ok: false, status: 401, message: '登录状态已失效，请重新登录' };
  }

  if (!res.ok) {
    console.error(
      JSON.stringify({
        message: 'supabase auth check unexpected status',
        status: res.status,
      })
    );
    return { ok: false, status: 502, message: '登录鉴权服务异常，请稍后重试' };
  }

  let rows: unknown;
  try {
    rows = await res.json();
  } catch {
    return { ok: false, status: 502, message: '登录鉴权响应格式异常' };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, status: 403, message: '当前账号不在情侣白名单中，无权上传或删除照片' };
  }

  const first = rows[0] as { user_id?: unknown; character_slot?: unknown };
  if (typeof first.user_id !== 'string' || !first.user_id) {
    return { ok: false, status: 403, message: '当前账号权限校验失败' };
  }

  return {
    ok: true,
    member: {
      userId: first.user_id,
      slot: typeof first.character_slot === 'string' ? first.character_slot : 'p1',
    },
  };
}

async function readBoundedBody(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ ok: true; data: Uint8Array } | { ok: false; status: number; message: string }> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return {
          ok: false,
          status: 413,
          message: `图片体积超过 ${Math.round(maxBytes / (1024 * 1024))}MB 限制`,
        };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (total === 0) {
    return { ok: false, status: 400, message: '上传文件内容为空' };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, data: merged };
}

function buildPublicUrl(requestUrl: URL, objectKey: string, env: Env): string {
  const cdnBase = (env.PUBLIC_CDN_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (cdnBase) {
    return `${cdnBase}/${objectKey}`;
  }
  return `${requestUrl.origin}/media/${objectKey}`;
}

async function handleUpload(request: Request, url: URL, env: Env): Promise<Response> {
  const auth = await verifyCoupleMember(request, env);
  if (!auth.ok) {
    return jsonResponse({ error: auth.message }, auth.status, request, env);
  }

  const rawFolder = (
    url.searchParams.get('folder') ??
    request.headers.get('X-File-Folder') ??
    'uploads'
  )
    .trim()
    .toLowerCase();
  const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'uploads';

  const rawFileName =
    url.searchParams.get('filename') ?? request.headers.get('X-File-Name') ?? '';
  const resolved = resolveMimeAndExt(request.headers.get('Content-Type'), rawFileName);
  if (!resolved) {
    return jsonResponse(
      { error: '仅支持常见图片格式（JPG / PNG / WebP / GIF / AVIF / HEIC）' },
      415,
      request,
      env
    );
  }

  if (!request.body) {
    return jsonResponse({ error: '上传请求缺少文件内容' }, 400, request, env);
  }

  const maxBytes = parseMaxUploadBytes(env);
  const contentLengthHeader = request.headers.get('Content-Length');
  const parsedLength = contentLengthHeader !== null ? Number(contentLengthHeader) : NaN;
  const hasValidLength = Number.isInteger(parsedLength) && parsedLength > 0;

  if (contentLengthHeader !== null) {
    if (!Number.isInteger(parsedLength) || parsedLength <= 0) {
      return jsonResponse({ error: '无效的文件大小' }, 400, request, env);
    }
    if (parsedLength > maxBytes) {
      return jsonResponse(
        { error: `图片体积超过 ${Math.round(maxBytes / (1024 * 1024))}MB 限制` },
        413,
        request,
        env
      );
    }
  }

  const objectKey = `${folder}/${Date.now()}-${crypto.randomUUID()}.${resolved.ext}`;
  const putOptions: R2PutOptions = {
    httpMetadata: {
      contentType: resolved.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      uploadedBy: auth.member.userId,
      slot: auth.member.slot,
    },
  };

  let stored: R2Object | null;
  if (hasValidLength) {
    // True streaming upload straight to R2 without buffering in Worker memory
    stored = await env.PHOTOS_BUCKET.put(objectKey, request.body, putOptions);
  } else {
    const buffered = await readBoundedBody(request.body, maxBytes);
    if (!buffered.ok) {
      return jsonResponse({ error: buffered.message }, buffered.status, request, env);
    }
    stored = await env.PHOTOS_BUCKET.put(objectKey, buffered.data, putOptions);
  }

  if (!stored) {
    return jsonResponse({ error: '写入 R2 存储失败，请稍后重试' }, 500, request, env);
  }

  const publicUrl = buildPublicUrl(url, objectKey, env);

  console.log(
    JSON.stringify({
      message: 'photo uploaded to r2',
      objectKey,
      size: stored.size,
      contentType: resolved.contentType,
      slot: auth.member.slot,
    })
  );

  return jsonResponse(
    {
      storagePath: `r2:${objectKey}`,
      objectKey,
      publicUrl,
      size: stored.size,
      contentType: resolved.contentType,
      etag: stored.httpEtag,
    },
    201,
    request,
    env
  );
}

async function handleDelete(
  request: Request,
  rawKey: string,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const auth = await verifyCoupleMember(request, env);
  if (!auth.ok) {
    return jsonResponse({ error: auth.message }, auth.status, request, env);
  }

  const objectKey = normalizeObjectKey(rawKey);
  if (!objectKey) {
    return jsonResponse({ error: '无效的文件路径' }, 400, request, env);
  }

  await env.PHOTOS_BUCKET.delete(objectKey);

  // Best-effort purge from Workers Cache API if a custom domain caches it
  const cacheUrl = new URL(request.url);
  cacheUrl.pathname = `/media/${objectKey}`;
  cacheUrl.search = '';
  ctx.waitUntil(caches.default.delete(new Request(cacheUrl.toString(), { method: 'GET' })));

  console.log(
    JSON.stringify({
      message: 'photo deleted from r2',
      objectKey,
      slot: auth.member.slot,
    })
  );

  return jsonResponse({ deleted: true, objectKey }, 200, request, env);
}

async function handleStorageStats(request: Request, env: Env): Promise<Response> {
  const auth = await verifyCoupleMember(request, env);
  if (!auth.ok) {
    return jsonResponse({ error: auth.message }, auth.status, request, env);
  }

  let objectCount = 0;
  let totalBytes = 0;
  let cursor: string | undefined;

  while (true) {
    const page = await env.PHOTOS_BUCKET.list({ limit: 1000, cursor });
    for (const item of page.objects) {
      objectCount += 1;
      totalBytes += item.size;
    }
    if (!page.truncated) break;
    cursor = page.cursor;
  }

  const freeTierBytes = 10 * 1000 * 1000 * 1000; // 10 GB (base-10 as billed by Cloudflare R2)
  return jsonResponse(
    {
      provider: 'cloudflare-r2',
      bucket: 'love-photos',
      objectCount,
      totalBytes,
      freeTierBytes,
      usedPercent: Number(((totalBytes / freeTierBytes) * 100).toFixed(4)),
    },
    200,
    request,
    env
  );
}

function buildMediaHeaders(obj: R2Object): Headers {
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  headers.set('ETag', obj.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  return headers;
}

async function handleMediaRead(
  request: Request,
  rawKey: string,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const objectKey = normalizeObjectKey(rawKey);
  if (!objectKey) {
    return new Response('Invalid object key', { status: 400 });
  }

  const isHead = request.method === 'HEAD';
  const hasRange = request.headers.has('Range');
  const cacheKey = new Request(request.url, { method: 'GET' });

  if (!isHead && !hasRange) {
    const cached = await caches.default.match(cacheKey);
    if (cached) {
      const ifNoneMatch = request.headers.get('If-None-Match');
      const cachedEtag = cached.headers.get('ETag');
      if (ifNoneMatch && cachedEtag && ifNoneMatch === cachedEtag) {
        return new Response(null, { status: 304, headers: cached.headers });
      }
      return cached;
    }
  }

  if (isHead) {
    const obj = await env.PHOTOS_BUCKET.head(objectKey);
    if (!obj) {
      return new Response('Not Found', { status: 404 });
    }
    const headers = buildMediaHeaders(obj);
    headers.set('Content-Length', String(obj.size));
    return new Response(null, { status: 200, headers });
  }

  const obj = await env.PHOTOS_BUCKET.get(objectKey, {
    onlyIf: request.headers,
    range: hasRange ? request.headers : undefined,
  });

  if (!obj) {
    return new Response('Not Found', { status: 404 });
  }

  const headers = buildMediaHeaders(obj);

  // Conditional request precondition not met (e.g. If-None-Match matched)
  if (!('body' in obj)) {
    return new Response(null, { status: 304, headers });
  }

  let status = 200;
  if (hasRange && obj.range) {
    const r = obj.range;
    let start = 0;
    let end = obj.size - 1;
    if ('offset' in r && typeof r.offset === 'number') {
      start = r.offset;
      end =
        typeof r.length === 'number'
          ? Math.min(start + r.length - 1, obj.size - 1)
          : obj.size - 1;
    } else if ('suffix' in r && typeof r.suffix === 'number') {
      start = Math.max(0, obj.size - r.suffix);
      end = obj.size - 1;
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
    headers.set('Content-Length', String(end - start + 1));
    status = 206;
  } else {
    headers.set('Content-Length', String(obj.size));
  }

  const response = new Response(obj.body, { status, headers });

  if (status === 200 && !hasRange) {
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  }

  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    try {
      // Preflight CORS
      if (request.method === 'OPTIONS') {
        if (pathname.startsWith('/media/')) {
          return new Response(null, {
            status: 204,
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
              'Access-Control-Max-Age': '86400',
            },
          });
        }
        return new Response(null, {
          status: 204,
          headers: buildApiCorsHeaders(request, env),
        });
      }

      // Health check
      if (pathname === '/' || pathname === '/api/health') {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return jsonResponse({ error: 'Method Not Allowed' }, 405, request, env);
        }
        return jsonResponse(
          {
            ok: true,
            service: 'love-media',
            storage: 'cloudflare-r2',
            freeTier: '10 GB storage + unlimited egress',
            maxUploadBytes: parseMaxUploadBytes(env),
          },
          200,
          request,
          env
        );
      }

      // Public media read: GET/HEAD /media/<folder>/<file>
      if (pathname.startsWith('/media/')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return new Response('Method Not Allowed', { status: 405 });
        }
        return await handleMediaRead(request, pathname.slice('/media/'.length), env, ctx);
      }

      // Authenticated photo upload: PUT /api/photos
      if (pathname === '/api/photos') {
        if (request.method !== 'PUT') {
          return jsonResponse({ error: 'Method Not Allowed' }, 405, request, env);
        }
        return await handleUpload(request, url, env);
      }

      // Authenticated photo delete: DELETE /api/photos/<objectKey>
      if (pathname.startsWith('/api/photos/')) {
        if (request.method !== 'DELETE') {
          return jsonResponse({ error: 'Method Not Allowed' }, 405, request, env);
        }
        return await handleDelete(request, pathname.slice('/api/photos/'.length), env, ctx);
      }

      // Authenticated R2 storage usage stats: GET /api/storage-stats
      if (pathname === '/api/storage-stats') {
        if (request.method !== 'GET') {
          return jsonResponse({ error: 'Method Not Allowed' }, 405, request, env);
        }
        return await handleStorageStats(request, env);
      }

      return jsonResponse({ error: 'Not Found' }, 404, request, env);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        JSON.stringify({
          message: 'unhandled worker error',
          method: request.method,
          path: pathname,
          error: message,
        })
      );
      return jsonResponse({ error: '图床服务内部异常，请稍后重试' }, 500, request, env);
    }
  },
} satisfies ExportedHandler<Env>;

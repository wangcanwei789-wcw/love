import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'love-media',
    compatibilityDate: '2026-12-17',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
        invocationLogs: true,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
        persist: true,
      },
    },
    env: {
      PHOTOS_BUCKET: bindings.r2({
        name: 'love-photos',
      }),
      SUPABASE_URL: bindings.text('https://saqvuapujqryafyjitpb.supabase.co'),
      SUPABASE_PUBLISHABLE_KEY: bindings.text('sb_publishable_4zB_JXLfkLEFNS3EOT9BFA_H6S7bpFD'),
      ALLOWED_ORIGINS: bindings.text(
        'https://wangcanwei789-wcw.github.io,http://localhost:4321,http://127.0.0.1:4321'
      ),
      MAX_UPLOAD_BYTES: bindings.text('52428800'),
      // 可选：若后续为 R2 或 Worker 绑定了自定义域名（如 https://media.example.com），可在此填入
      PUBLIC_CDN_BASE_URL: bindings.text(''),
    },
  },
});

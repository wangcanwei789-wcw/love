# Love Media Worker (Cloudflare R2 图床网关)

为 Love 恋爱记录站提供基于 **Cloudflare R2** 的免费大容量图床网关：

- **免费额度**：Standard 存储 **10 GB/月**、A 类写入 **100 万次/月**、B 类读取 **1,000 万次/月**、**无限免流量费（\$0 Egress）**。
- **鉴权模型**：复用现有 Supabase 登录态（`Authorization: Bearer <access_token>`），通过 Supabase RLS 校验调用者是否位于 `public.couple_members` 白名单内，**无需在 Worker 中保存任何特权密钥**。
- **流式上传与缓存读取**：
  - `PUT /api/photos?folder=gallery&filename=...` — 流式直传 R2，单文件默认上限 50 MB。
  - `DELETE /api/photos/<objectKey>` — 鉴权后删除 R2 对象并清理边缘缓存。
  - `GET|HEAD /media/<objectKey>` — 公开读取，支持 `ETag / 304`、`Range / 206`、`Cache-Control: public, max-age=31536000, immutable` 与 CORS。
  - `GET /api/storage-stats` — 鉴权后统计当前 R2 桶已用容量与对象数。
  - `GET /api/health` — 健康检查。

## 部署方式（使用官方 `cf` CLI）

```bash
# 1. 安装 Cloudflare 官方 CLI（Node.js >= 22.18）
npm install --global cf

# 2. 登录 Cloudflare 账号
cf auth login

# 3. 创建 R2 存储桶（仅首次需要，选择亚太区域）
cf r2 buckets create --name love-photos --location-hint apac --storage-class Standard

# 4. 部署 Worker
cd workers/love-media
cf deploy
```

部署完成后，Worker 地址为：
`https://love-media.<你的-workers-subdomain>.workers.dev`

在前端 `.env` 与 GitHub Actions Variables 中配置：
```bash
PUBLIC_MEDIA_API_URL=https://love-media.<你的-workers-subdomain>.workers.dev
```

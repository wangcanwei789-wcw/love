# Love

基于 **Astro + TypeScript + Supabase** 搭建的恋爱记录网站框架，面向 **GitHub Pages（项目子路径）** 自动部署。

> 当前已完成基础框架、GitHub Actions 部署配置、Supabase 数据库表结构与 RLS 权限策略、Storage 相册桶以及前端数据服务层接入，尚未编写前端页面内容。

## 目录结构

```text
├── .github/workflows/deploy.yml              # GitHub Pages 自动构建与部署工作流
├── public/.nojekyll                          # 禁用 GitHub Pages 的 Jekyll 处理
├── supabase/migrations/                      # 数据库结构与 RLS 策略迁移记录
├── src/
│   ├── components/                           # 预留：前端组件目录
│   ├── config/site.ts                        # 站点基础配置与路径工具
│   ├── layouts/BaseLayout.astro              # 最小 HTML 骨架布局
│   ├── lib/supabase.ts                       # Supabase 客户端、登录与相册上传工具
│   ├── pages/                                # 占位路由（首页、时间线、日记、相册、纪念日）
│   ├── services/                             # 数据服务抽象层与 Supabase 适配器实现
│   │   ├── adapters/
│   │   │   ├── supabase.ts
│   │   │   └── github-issues.ts
│   │   ├── provider.ts
│   │   └── index.ts
│   ├── styles/                               # 预留：全局样式目录
│   └── types/
│       ├── database.ts                       # Supabase 自动生成的数据库类型
│       └── love.ts                           # 恋爱记录核心领域类型
├── astro.config.mjs                          # Astro 配置（含 GitHub Pages site / base）
├── .env.example                              # 环境变量模板
└── package.json
```

## 权限模型（RLS）

- **公开只读**：`timeline_events`、`diary_entries`、`photos`、`anniversaries`、`wishlist_items` 以及 Storage 桶 `love-photos` 对所有人开放读取。
- **仅两人可写**：所有新增、修改、删除及上传操作均要求用户已通过 Supabase Auth 登录，且其 `user_id` 存在于 `public.couple_members` 白名单表中。

### 添加两位成员到白名单

1. 在 Supabase Dashboard 的 **Authentication → Users** 中为两人创建账号（获取各自的 `User UID`）。
2. 在 **SQL Editor** 中执行：

```sql
insert into public.couple_members (user_id, display_name) values
  ('<你的-user-uid>', '你的昵称'),
  ('<TA的-user-uid>', 'TA的昵称');
```

## 本地开发

```bash
npm install
npm run dev
```

## 部署到 GitHub Pages

1. 在 GitHub 上新建仓库（例如 `love`），将本项目推送到 `main` 分支。
2. 打开仓库的 **Settings → Pages**，将 **Build and deployment → Source** 设为 **GitHub Actions**。
3. 在仓库 **Settings → Secrets and variables → Actions → Variables** 中添加：
   - `PUBLIC_DATA_PROVIDER` = `supabase`
   - `PUBLIC_SUPABASE_URL` = 你的 Supabase Project URL
   - `PUBLIC_SUPABASE_PUBLISHABLE_KEY` = 你的 Supabase Publishable Key
   - `PUBLIC_MEDIA_API_URL` = 你的 Cloudflare R2 图床 Worker 地址（例如 `https://love-media.wangcanwei789.workers.dev`；留空则回退到 Supabase Storage）
4. 推送到 `main` 分支后自动构建并发布到 `https://<你的用户名>.github.io/<仓库名>/`。

## 图片存储（Cloudflare R2）

项目已内置 Cloudflare R2 图床网关（源码位于 `workers/love-media/`）：

- **免费额度**：10 GB Standard 存储 + 无限免流量费（\$0 Egress）+ 100 万次/月写入 + 1,000 万次/月读取。
- **权限控制**：复用 Supabase 登录态与 `public.couple_members` 白名单鉴权，仅两人可上传/删除，访客公开只读。
- **向下兼容**：新上传照片写入 R2（`storage_path` 带 `r2:` 前缀），旧 Supabase Storage 照片仍可正常展示与删除。
- 部署说明见 [workers/love-media/README.md](workers/love-media/README.md)。

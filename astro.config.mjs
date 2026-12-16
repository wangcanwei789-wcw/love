import { defineConfig } from 'astro/config';

// GitHub Pages 项目子路径配置：
// 1. 将 SITE_URL 改为你的 GitHub Pages 域名，例如 https://<username>.github.io
// 2. 将 BASE_PATH 改为仓库名路径，例如 /love
const site = process.env.SITE_URL || 'https://wangcanwei789-wcw.github.io';
const base = process.env.BASE_PATH || '/love';

export default defineConfig({
  site,
  base,
  output: 'static',
});

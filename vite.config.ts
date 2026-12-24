import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// GitHub Pages 的網址是 https://<帳號>.github.io/<repo>/，base 要等於 /<repo>/。
// Actions 會自動帶入 repo 名稱；自己建置時可以寫 BASE=/我的repo/ npm run build
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.BASE ?? (repo ? (repo.endsWith('.github.io') ? '/' : `/${repo}/`) : '/N3/');

/** iPhone 從主畫面打開時的啟動畫面。每種螢幕尺寸要一張，檔名是「寬x高@倍率」，由 scripts/splash.mjs 產生 */
const splash: Plugin = {
  name: 'splash',
  transformIndexHtml: html =>
    html.replace('<!-- splash -->', readdirSync('public/splash').map(f => {
      const [, w, h, r] = /^(\d+)x(\d+)@(\d)\.png$/.exec(f)!;
      return `<link rel="apple-touch-startup-image" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="./splash/${f}" />`;
    }).join('\n    ')),
};

/** 單檔版沒有其他檔案可以連，所以把圖示塞進 HTML，並補上搜尋用的說明 */
const inlineHead: Plugin = {
  name: 'inline-head',
  transformIndexHtml: html =>
    html
      .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(readFileSync('public/icon.svg', 'utf8').trim())}" />`)
      .replace(/\s*<link rel="apple-touch-icon"[^>]*>[\s\S]*?<!-- splash -->/, '')
      .replace('可離線使用。', '')
      .replace(/^<!doctype html>/i, '<!DOCTYPE html>')
      .replace('</title>', '</title>\n    <meta name="claude:search" content="準備 JLPT N3 與日本獨旅的日文學習網。有 10 題自適應暖身、SRS 語境卡、動漫轉旅遊語氣翻譯機、12 個旅行對話關卡，以及跟讀、聽寫、拆句訓練。" />'),
};

export default defineConfig(({ mode, command, isPreview }) => {
  // 單檔版：全部塞進一個 HTML，方便預覽；沒有離線快取和內建音檔
  if (mode === 'single') {
    return { base: './', publicDir: false, resolve: { alias: { 'virtual:pwa-register': '/src/pwa-stub.ts' } }, plugins: [react(), tailwindcss(), inlineHead, viteSingleFile()], build: { outDir: 'dist-single', assetsInlineLimit: 1e8 } };
  }
  return {
    base: command === 'serve' && !isPreview ? '/' : base, // npm run dev 用根目錄；預覽和正式版用同一個路徑
    // 語料單獨一包：只改程式時，手機不用重新下載三百多 KB 的句子
    build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'content', test: /src\/data\/(batches\/|passages|seedData)/ }] } } }, chunkSizeWarningLimit: 1200 },
    plugins: [
      react(),
      tailwindcss(),
      splash,
      VitePWA({
        registerType: 'prompt', // 有新版時由使用者按「更新」，不會在答題途中突然重新整理
        injectRegister: false,
        manifest: {
          id: base,
          name: 'N3 獨旅線',
          short_name: 'N3 獨旅線',
          description: '先補 N4 的洞，再衝 N3',
          lang: 'zh-Hant-TW',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#f3f6f8',
          theme_color: '#0e2636',
          icons: [
            { src: 'icon-180.png', sizes: '180x180', type: 'image/png' },
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
          globIgnores: ['splash/**'], // 只有加到主畫面時用得到，iOS 會自己存
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
          // 音檔有十幾 MB，不在第一次就全抓：播過的、或在「我的」按下載的才快取
          runtimeCaching: [
            { urlPattern: ({ url }) => url.pathname.includes('/audio/'), handler: 'CacheFirst', options: { cacheName: 'n3-audio', cacheableResponse: { statuses: [200] } } },
          ],
        },
      }),
    ],
  };
});

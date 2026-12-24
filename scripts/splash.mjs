// 產生 iPhone 啟動畫面。只有換設計或 Apple 出新尺寸時才要跑：node scripts/splash.mjs
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';

const SIZES = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
const html = `<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0e2636">
  <svg width="168" height="128" viewBox="72 116 368 280"><rect x="72" y="116" width="368" height="280" rx="14" fill="#fff"/><path d="M72 292h368v46H72z" fill="#d9441f"/><rect x="222" y="281" width="68" height="68" fill="#fff" stroke="#d9441f" stroke-width="18"/><path d="M132 246V158h20l44 56v-56h20v88h-20l-44-56v56zM244 176c8-14 22-20 38-20 22 0 36 11 36 27 0 10-6 18-16 21 13 3 21 12 21 24 0 18-16 30-40 30-18 0-34-7-42-22l17-10c5 9 14 14 25 14 12 0 20-5 20-13 0-9-8-13-22-13h-9v-17h9c13 0 20-5 20-13 0-7-7-12-18-12-10 0-17 4-22 12z" fill="#122b3a" transform="translate(28 0)"/></svg></body>`;

rmSync('public/splash', { recursive: true, force: true });
mkdirSync('public/splash', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [w, h, r] of SIZES) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  await p.setContent(html);
  await p.screenshot({ path: `public/splash/${w}x${h}@${r}.png` });
  await p.close();
}
await b.close();

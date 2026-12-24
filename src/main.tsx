import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App.tsx';
import { initDb } from './store/db.ts';
import { loadPacks } from './store/library.ts';
import { watchViewport } from './ui/viewport.ts';

watchViewport();
const root = createRoot(document.getElementById('root')!);
// 另一個分頁佔著舊版資料庫時，打開會一直等。與其白畫面，不如說清楚要做什麼
const slow = setTimeout(() => root.render(<p style={{ padding: 24 }}>正在等其他分頁讓出資料庫。關掉這個網站的其他分頁就會繼續。</p>), 4000);
initDb().then(loadPacks).then(
  () => { clearTimeout(slow); root.render(<StrictMode><App /></StrictMode>); },
  err => { clearTimeout(slow); root.render(<p style={{ padding: 24 }}>資料庫打不開，請更新瀏覽器後再試。（{String(err?.message ?? err)}）</p>); },
);

import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { jaVoices, setSpeechPrefs, unlockAudio } from './speech/speak.ts';
import { exportBackup, weeklyTune } from './store/actions.ts';
import { setStudying, startClock } from './store/clock.ts';
import { storageMode } from './store/db.ts';
import { HEALTH_ZH, useHealth } from './store/health.ts';
import { useSettings } from './store/hooks.ts';
import { usePrefs } from './store/prefs.ts';
import { Home } from './modules/Home.tsx';
import { Cards } from './modules/Cards.tsx';
import { Warmup } from './modules/Warmup.tsx';
import { Nav } from './ui/Nav.tsx';
import { StatusBar } from './ui/StatusBar.tsx';
import { useRoute, type Page } from './ui/router.ts';
import { saveFile } from './ui/save.ts';

const Anime = lazy(() => import('./modules/Anime.tsx').then(m => ({ default: m.Anime })));
const Trip = lazy(() => import('./modules/Trip.tsx').then(m => ({ default: m.Trip })));
const Studio = lazy(() => import('./modules/Studio.tsx').then(m => ({ default: m.Studio })));
const Read = lazy(() => import('./modules/Read.tsx').then(m => ({ default: m.Read })));
const Listen = lazy(() => import('./modules/Listen.tsx').then(m => ({ default: m.Listen })));
const Quiz = lazy(() => import('./modules/Quiz.tsx').then(m => ({ default: m.Quiz })));
const Exam = lazy(() => import('./modules/Exam.tsx').then(m => ({ default: m.Exam })));
const Gaps = lazy(() => import('./modules/Gaps.tsx').then(m => ({ default: m.Gaps })));
const Me = lazy(() => import('./modules/Me.tsx').then(m => ({ default: m.Me })));

/** 停在這些頁面才計時；路線圖、清單、設定不算學習時間 */
const studying = (page: Page, arg: string) => page === 'warmup' || page === 'cards' || page === 'anime' || page === 'studio' || page === 'listen' || page === 'quiz' || (page === 'exam' && /^m\d-/.test(arg)) || ((page === 'trip' || page === 'gaps' || page === 'read') && arg !== '');

export function App() {
  const { page, arg } = useRoute();
  const { rate, voiceURI } = useSettings();
  const { theme } = usePrefs();
  const health = useHealth();

  useEffect(startClock, []);
  useEffect(() => { setStudying(studying(page, arg)); }, [page, arg]);
  useEffect(() => setSpeechPrefs({ rate, voiceURI }), [rate, voiceURI]);
  useEffect(() => {
    if (theme === 'auto') return;
    const root = document.documentElement;
    const before = root.dataset.theme;
    root.dataset.theme = theme;
    return () => { if (before) root.dataset.theme = before; else delete root.dataset.theme; };
  }, [theme]);
  useEffect(() => {
    void jaVoices();
    void weeklyTune();
    const refresh = () => void jaVoices(0);
    globalThis.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    const first = () => unlockAudio();
    // 用 capture 搶在按鈕自己的處理之前解鎖；click 在每個瀏覽器都算使用者操作，pointerup 在舊版 Safari 不算。
    // 一直掛著：iPhone 切到別的 App 再回來，要重新解鎖一次
    addEventListener('click', first, { capture: true });
    addEventListener('keydown', first, { capture: true });
    return () => {
      globalThis.speechSynthesis?.removeEventListener?.('voiceschanged', refresh);
      removeEventListener('click', first, { capture: true });
      removeEventListener('keydown', first, { capture: true });
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBar />
      <Nav page={page} />
      <Update />
      {storageMode === 'memory' && <p className="bg-tactile px-4 py-2 text-center text-sm font-medium text-[#122b3a]">{import.meta.env.MODE === 'single' ? '這是預覽版，進度只留到關掉這一頁為止。' : '這個視窗不能存檔（多半是無痕模式），關掉後進度會消失。'}</p>}
      {health !== 'ok' && (
        <p role="alert" className="flex flex-wrap items-center justify-center gap-x-3 bg-no px-4 py-2 text-center text-sm font-medium text-panel">
          {HEALTH_ZH[health]}<button type="button" className="min-h-10 font-bold underline" onClick={() => location.reload()}>重新整理</button>
        </p>
      )}
      <Boundary key={page}>
        <main className={page === 'home' ? 'pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6' : 'safe-x mx-auto w-full max-w-[1080px] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-14'}>
          <Suspense fallback={<p className="p-6 text-sub">進站中</p>}>
            {page === 'home' && <Home />}
            {page === 'warmup' && <Warmup />}
            {page === 'cards' && <Cards />}
            {page === 'anime' && <Anime />}
            {page === 'trip' && <Trip arg={arg} />}
            {page === 'studio' && <Studio arg={arg} />}
            {page === 'read' && <Read arg={arg} />}
            {page === 'listen' && <Listen key={arg} arg={arg} />}
            {page === 'quiz' && <Quiz />}
            {page === 'exam' && <Exam arg={arg} />}
            {page === 'gaps' && <Gaps arg={arg} />}
            {page === 'me' && <Me />}
          </Suspense>
        </main>
      </Boundary>
    </div>
  );
}

/** 有新版時顯示一條通知，按了才更新，不會打斷作答 */
function Update() {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => {
    const update = registerSW({
      onNeedRefresh: () => setApply(() => () => void update(true)),
      // 裝到主畫面後可能好幾天不關，所以每次回到畫面都問一次有沒有新版，最多每半小時一次
      onRegisteredSW: (_url, r) => {
        if (!r) return;
        let last = Date.now();
        const ask = () => {
          if (document.visibilityState !== 'visible' || Date.now() - last < 1_800_000) return;
          last = Date.now();
          void r.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', ask);
        setInterval(ask, 1_800_000);
      },
    });
  }, []);
  if (!apply) return null;
  return <p className="flex flex-wrap items-center justify-center gap-3 bg-tactile px-4 py-1.5 text-sm font-medium text-[#122b3a]">有新版本。<button type="button" className="min-h-10 font-bold underline" onClick={apply}>現在更新</button></p>;
}

/** 某一頁壞掉時，其他頁還能用，也能先把進度存出來 */
class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error(err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <main className="mx-auto w-full max-w-[40rem] px-4 py-10">
        <h1 className="text-2xl font-bold">這一頁出錯了</h1>
        <p className="mt-2">你的進度沒有遺失。重新載入通常就會好；如果一直這樣，先下載備份。</p>
        <p className="mt-2 text-sm text-sub">{this.state.err.message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-go" onClick={() => location.reload()}>重新載入</button>
          <button type="button" className="btn" onClick={() => void exportBackup().then(b => saveFile('n3-trip-backup.json', JSON.stringify(b)))}>下載備份</button>
          <a className="btn btn-quiet" href="#home">回首頁</a>
        </div>
      </main>
    );
  }
}

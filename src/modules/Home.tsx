import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type MouseEvent } from 'react';
import { STOPS, TERMINAL, daysUntil } from '../core/route.ts';
import { lamp, mastery } from '../core/weakness.ts';
import { missions, passages } from '../data/content.ts';
import { TAGS } from '../data/types.ts';
import { db } from '../store/db.ts';
import { VERDICT } from '../core/forecast.ts';
import { BACK_LIMIT, type Comeback } from '../core/pace.ts';
import { FLOOR_SECONDS } from '../core/queue.ts';
import { LONG_COVERS, nextPassage, visible } from '../core/reading.ts';
import { useForecast } from '../store/forecast.ts';
import { useComeback, useDay, useMissions, usePlan, useReads, useSettings, useTags, useToday } from '../store/hooks.ts';
import { learnedNew, totalNew, useLibrary } from '../store/library.ts';
import { useOpen } from '../store/mock.ts';
import { StationSign, lineVar, type LineColor } from '../ui/bits.tsx';
import { InstallHint } from '../ui/InstallHint.tsx';
import { useKeys } from '../ui/keys.ts';
import { go } from '../ui/router.ts';
import { Outlook } from './Outlook.tsx';

export function Home() {
  const today = useToday();
  const p = usePlan();
  const { examDate } = useSettings();
  const lib = useLibrary();
  const { seconds } = useDay();
  const [leaving, setLeaving] = useState(false);
  const back = useComeback();
  const learned = useLiveQuery(learnedNew, [], 0);
  const tomorrow = useLiveQuery(() => db.cards.where('state.due').equals(today + 1).filter(c => c.priority === 1 && c.status === 'active' && c.kind !== 'listen' && c.kind !== 'quiz').count(), [today], 0);
  const first = useLiveQuery(async () => (await db.logs.limit(1).count()) === 0, [], false);

  const stop = p.next ? STOPS[p.next.station] : TERMINAL;
  const mine = p.stops.filter(s => s.set === (p.next?.set ?? p.sets - 1));
  const at = p.next ? mine.indexOf(p.next) : mine.length;
  const left = daysUntil(examDate, today);

  const outlook = useForecast();
  const verdict = outlook && VERDICT[outlook.level];
  const toOutlook = (e: MouseEvent) => { e.preventDefault(); document.getElementById('outlook')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const depart = () => {
    if (leaving) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return go(stop.hash);
    setLeaving(true);
    setTimeout(() => go(stop.hash), 480);
  };
  useKeys(k => {
    const to = { '1': 'warmup', '2': 'anime', '3': 'trip', '4': 'read' }[k];
    if (!to) return false;
    go(to);
  });

  return (
    <>
      <InstallHint />
      {back && <WelcomeBack back={back} done={!p.next} />}
      <section className="relative overflow-hidden bg-[var(--sky)]" aria-label="今天的路線">
        <Skyline />
        <div className="relative">
          <div className="h-4 bg-[var(--beam)]" />
          <div className="safe-x mx-auto w-full max-w-[34rem]">
            <div className="flex justify-between px-[16%]" aria-hidden="true"><i className="h-7 w-1.5 bg-[var(--beam)]" /><i className="h-7 w-1.5 bg-[var(--beam)]" /></div>
            <h1 tabIndex={-1} className="sr-only">{p.next ? `下一站：${stop.zh}` : '今天的份都做完了'}</h1>
            <StationSign big kanji={stop.kanji} kana={stop.kana} romaji={stop.romaji} zh={stop.zh} line={stop.line}
              prev={at > 0 ? STOPS[mine[at - 1].station].zh : undefined} next={mine[at + 1] ? STOPS[mine[at + 1].station].zh : undefined} />
          </div>
          <Train line={stop.line} leaving={leaving} />
        </div>
        <div className="tactile relative" aria-hidden="true" />
        <div className="relative bg-[var(--concrete)]">
          <div className="safe-x mx-auto grid max-w-[1080px] gap-x-8 gap-y-4 py-4 md:grid-cols-[auto_1fr_auto] md:items-center">
            <div className="flex items-center gap-4">
              <button type="button" onClick={depart} className="btn btn-go min-h-14 px-7 text-xl">{p.next ? '發車' : '再闖一關'}</button>
              <p className="max-w-[15rem] text-sm leading-snug">{back && p.next?.station === 'cards' ? '看幾張還記得的卡，約 4 分鐘' : first ? '第一次來，先做 10 題暖身，弱點雷達就會出現。' : stop.what}</p>
            </div>
            <ol className="flex min-w-0 items-start" aria-label={`第 ${p.set} 份的停靠站`}>
              {mine.map((s, i) => {
                const now = s === p.next;
                return (
                  <li key={i} className="relative flex min-w-0 flex-1 flex-col items-center text-center text-sm">
                    {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[9px] h-1.5 w-full ${s.done || now ? 'bg-ink' : 'bg-ink/25'}`} />}
                    <span aria-hidden="true" className={`relative z-10 h-6 w-6 rounded-full border-4 border-ink ${s.done ? 'bg-ink' : now ? 'bg-tactile' : 'border-[color-mix(in_srgb,var(--ink)_45%,var(--concrete))] bg-panel'}`} />
                    <a href={`#${STOPS[s.station].hash}`} aria-current={now ? 'step' : undefined} className={`flex min-h-10 items-center px-1 ${now ? 'font-bold' : 'font-medium'}`}>
                      {STOPS[s.station].zh}<span className="sr-only">{s.done ? '，已完成' : now ? '，下一站' : ''}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
            <p className="text-sm md:text-right">
              {left > 0 ? <>離 {Number(examDate.slice(5, 7))}/{Number(examDate.slice(8))} 考試還有 <b className="text-2xl tabular-nums leading-none">{left}</b> 天</> : left === 0 ? <b>今天就是考試日，准考證帶了嗎？</b> : <>考試日已過，<a href="#me" className="font-bold underline">設定下一次</a></>}
              {verdict && left >= 0 && <a href="#home" onClick={toOutlook} className="flex min-h-10 items-center gap-1 md:justify-end"><span>照這樣下去：<b className="underline">{verdict}</b></span></a>}
              <span className="block text-sub">新教材學過 {learned}／{totalNew(lib)} 張{tomorrow > 0 && `，明天優先複習 ${tomorrow} 張`}</span>
              {seconds < FLOOR_SECONDS && <span className="block text-sub">練滿 3 分鐘，今天就算有來。</span>}
            </p>
          </div>
        </div>
      </section>
      <Outlook f={outlook} />
      <Platforms />
    </>
  );
}

/** 停了好幾天才回來：先講進度還在，再講今天只要做多少 */
function WelcomeBack({ back, done }: { back: Comeback; done: boolean }) {
  const { cards, fresh } = BACK_LIMIT[back.nth];
  return (
    <section aria-label="歡迎回來" className="border-t border-white/12 bg-lcd text-lcd-ink">
      <div className="safe-x mx-auto max-w-[1080px] py-3">
        <h2 className="font-bold text-[var(--tactile)]">{back.nth === 1 ? '歡迎回來' : '回來第二天，也輕一點'}</h2>
        <p className="text-sm">
          {done ? '今天這樣就夠了。明天再來一下，步調就回來了。'
            : back.nth === 1 ? `停了 ${back.gap} 天，進度都還在。今天十分鐘就好：先看最多 ${cards} 張還記得的卡，再換 3 句台詞。積下來的會分好幾天排，不用一次還完。`
              : `今天最多 ${cards} 張卡，其中 ${fresh} 張新的。明天回到平常的份量。`}
        </p>
      </div>
    </section>
  );
}

/** 四個入口：月台號碼牌 */
function Platforms() {
  const tags = useTags();
  const done = useMissions();
  const reads = useReads();
  const shown = visible(passages, useOpen() ?? new Set());
  const roomy = usePlan().stops.some(s => s.station === LONG_COVERS && !s.done);
  const weak = [...tags].filter(t => ['red', 'amber'].includes(lamp(t))).sort((a, b) => mastery(a) - mastery(b))[0];
  const nextMission = missions.find(m => !done.has(m.id)) ?? [...missions].sort((a, b) => done.get(a.id)!.stars - done.get(b.id)!.stars)[0];
  const rows: { n: number; line: LineColor; hash: string; title: string; body: string; live: string }[] = [
    { n: 1, line: 'gap', hash: 'warmup', title: '先補洞，再衝 N3', body: '10 題自適應暖身。答錯會往下找原因，並自動變成明天的補救卡。', live: weak ? `目前最該補：${TAGS[weak.tag].zh}` : '還沒有紀錄，先做一輪' },
    { n: 2, line: 'anime', hash: 'anime', title: '動漫→旅遊翻譯機', body: '把台詞換成課本形，再換成對店員說得出口的日文。', live: 'おい、トイレどこだ？' },
    { n: 3, line: 'trip', hash: 'trip', title: '獨旅現場模擬', body: '12 站對話。選答、打字、用說的都可以，逐字批改。', live: `${done.size ? `蓋了 ${done.size}／12 個章，` : ''}下一站：${nextMission.title_zh}` },
    { n: 4, line: 'read', hash: 'read', title: '讀解', body: '公告、菜單、車票。答完才畫出關鍵句，每個錯的選項都說明是哪種陷阱。', live: reads ? `${reads.size ? `讀過 ${reads.size}／${shown.length} 篇，` : ''}下一篇：${nextPassage(shown, reads, roomy).title_zh}` : '' },
  ];
  return (
    <section aria-label="四個入口" className="safe-x mx-auto max-w-[1080px] py-8">
      <ul className="grid overflow-hidden rounded-sign border-2 border-ink bg-panel md:grid-cols-4">
        {rows.map(r => (
          <li key={r.n} style={lineVar(r.line)} className="border-ink max-md:border-b-2 max-md:last:border-b-0 md:border-r-2 md:last:border-r-0">
            <a href={`#${r.hash}`} className="group grid h-full grid-cols-[auto_1fr] gap-x-4 p-4 no-underline hover:bg-[color-mix(in_srgb,var(--line)_9%,var(--panel))] sm:p-5 md:grid-cols-1 md:gap-y-3">
              <span className="flex items-end gap-1.5 self-start">
                <b className="lit grid h-14 w-14 place-items-center rounded-sign bg-line text-4xl leading-none text-white" style={lineVar(r.line)}>{r.n}</b>
                <span lang="ja" className="text-xs font-medium text-sub max-md:sr-only">番線</span>
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <b className="text-xl leading-snug">{r.title}</b>
                <span className="text-sm text-sub">{r.body}</span>
                <span lang={r.n === 2 ? 'ja' : undefined} className="mt-1 border-l-4 border-line pl-2 text-sm font-medium">{r.live}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 hidden text-sm text-sub md:block">鍵盤按 1 到 4 也能進站。</p>
    </section>
  );
}

const Skyline = () => (
  <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 h-full w-full" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice">
    <path fill="var(--city)" fillOpacity="0.55" d="M0 330 180 262l70 20 120-92 26 10 24-10 150 112 110-30 140 40 160-46 220 60v94H0z" />
    <path fill="var(--city)" d="M0 420V286h54v-38h62v52h40v-84h20v-26h8v26h20v78h66v-40h74v58h52v-96h58v70h46v32h72V212h12l10-52 10 52h12v92h70v-34h64v-62h72v80h44v-34h70v62h50v-90h66v58h60v-28h88v176z" />
  </svg>
);

/** 停在月台邊的電車；按下發車才會開走 */
function Train({ line, leaving }: { line: LineColor; leaving: boolean }) {
  return (
    <div aria-hidden="true" className="lit mt-6 h-[104px] transition-transform duration-500 ease-[cubic-bezier(.6,0,.9,.4)] sm:h-[128px]" style={{ ...lineVar(line), transform: leaving ? 'translateX(-112%)' : undefined }}>
      <svg width="100%" height="100%" className="block">
        <defs>
          <pattern id="car" width="300" height="128" patternUnits="userSpaceOnUse">
            <rect width="300" height="128" fill="#f4f7f9" />
            <rect y="76" width="300" height="12" fill="var(--line)" />
            <rect y="112" width="300" height="16" fill="#8c9ca6" />
            {[18, 216].map(x => <rect key={x} x={x} y="24" width="66" height="40" rx="5" fill="var(--window)" />)}
            <g stroke="#b7c4cb" strokeWidth="2">
              <rect x="104" y="14" width="46" height="98" fill="#e6edf0" /><rect x="150" y="14" width="46" height="98" fill="#e6edf0" />
              <rect x="113" y="24" width="28" height="42" rx="4" fill="var(--window)" stroke="none" /><rect x="159" y="24" width="28" height="42" rx="4" fill="var(--window)" stroke="none" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="128" fill="url(#car)" />
      </svg>
    </div>
  );
}

import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { BACK_LIMIT, comeback, pace } from '../core/pace.ts';
import { buildQueue } from '../core/queue.ts';
import { dayOf, plan } from '../core/route.ts';
import { newState, review, type Grade } from '../core/srs.ts';
import { lamp } from '../core/weakness.ts';
import { say, stop } from '../speech/speak.ts';
import { finishStation, getSettings, submit, type Settings } from '../store/actions.ts';
import { dayIndex, db, type CardKind, type CardRow } from '../store/db.ts';
import { freshIds, hasContent, totalNew, useLibrary, wordBook, type Library } from '../store/library.ts';
import { NextStop, PageHead, Panel } from '../ui/bits.tsx';
import { useBackCushion, useEdgeGuard } from '../ui/edge.ts';
import { SpeechNotice } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';
import { faceOf } from './faces.tsx';

const GRADES: { g: Grade; zh: string; color: string }[] = [
  { g: 0, zh: '忘了', color: 'border-no text-no' },
  { g: 1, zh: '勉強', color: 'border-soso text-soso' },
  { g: 2, zh: '記得', color: 'border-ok text-ok' },
  { g: 3, zh: '秒答', color: 'border-card text-card' },
];
const SESSION = 40;

async function startSession(lib: Library): Promise<{ ids: string[]; settings: Settings; pass: boolean }> {
  const today = dayIndex();
  const [rows, tags, days, settings] = await Promise.all([db.cards.toArray(), db.tags.toArray(), db.days.toArray(), getSettings()]);
  const day = days.find(d => d.day === today);
  const weak = new Set(tags.filter(t => ['red', 'amber'].includes(lamp(t))).map(t => t.tag));
  const fresh = freshIds(lib, weak, new Set(rows.map(r => r.id)));
  // 內容包被移除的卡沒有內容可看，先濾掉，才不會佔掉這一輪的名額
  const mine = rows.filter(r => hasContent(r, lib));
  const back = comeback(days, today);
  // 今天已經看過的也算進來，做完第一輪之後份量才不會變
  const due = mine.filter(r => r.status === 'active' && r.state.interval > 0 && (r.state.due <= today || r.state.last === today)).length - (day?.newCards ?? 0);
  const perDay = back ? BACK_LIMIT[back.nth].fresh : pace(fresh.length + (day?.newCards ?? 0), today, dayOf(settings.examDate), settings.setsPerDay, due).perDay;
  const newLeft = Math.min(perDay - (day?.newCards ?? 0), Math.ceil(perDay / settings.setsPerDay));
  const ids = buildQueue(mine, fresh, today, back ? perDay - (day?.newCards ?? 0) : newLeft, back ? BACK_LIMIT[back.nth].cards : SESSION, !!back || due > SESSION * 2);
  return { ids, settings, pass: !ids.length && plan(day?.done ?? {}, settings.setsPerDay, { today, back: !!back }).next?.station === 'cards' };
}

const split = (id: string) => {
  const i = id.indexOf(':');
  return { kind: id.slice(0, i) as CardKind, ref: id.slice(i + 1) };
};

export function Cards() {
  const lib = useLibrary();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [seen, setSeen] = useState({ n: 0, ng: 0 });
  const [round, setRound] = useState(0);
  const again = useRef(new Map<string, number>());
  const cushion = useBackCushion();
  const libReady = useRef(lib);
  libReady.current = lib;

  useEffect(() => {
    let live = true;
    again.current.clear();
    void startSession(libReady.current).then(s => {
      if (!live) return;
      setSettings(s.settings);
      setQueue(s.ids);
      if (s.pass) void finishStation('cards'); // 沒有卡要複習，這一站直接過
    });
    return () => { live = false; stop(); };
  }, [round]);

  if (!queue || !settings) return <PageHead title="卡片" line="card" />;
  if (!queue.length) return <Done seen={seen} more={() => { setSeen({ n: 0, ng: 0 }); setQueue(null); setRound(r => r + 1); }} />;

  const id = queue[0];
  const grade = (g: Grade, ms: number) => {
    const face = faceOf(split(id), lib);
    void submit({ ...split(id), grade: g, ms, tag: face?.tag, weight: face?.weight, from: 'cards', keep: true });
    const times = again.current.get(id) ?? 0;
    const rest = queue.slice(1);
    // 忘了的卡，這一輪最後再出現（最多兩次）；明天也會排最前面
    if (g === 0 && times < 2) { again.current.set(id, times + 1); rest.push(id); }
    setSeen(s => ({ n: s.n + 1, ng: s.ng + (g === 0 && !times ? 1 : 0) }));
    setQueue(rest);
    if (!rest.length) void finishStation('cards');
  };
  const leave = () => {
    if (seen.n >= 10) void finishStation('cards');
    setQueue([]);
  };

  return (
    <>
      <PageHead title="卡片" line="card" sub={`還有 ${queue.length} 張。先在心裡答，再翻面。`} />
      <SpeechNotice />
      <Flip key={`${id}#${again.current.get(id) ?? 0}`} id={id} lib={lib} settings={settings} onGrade={grade} onOpen={cushion} onSkip={() => setQueue(queue.slice(1))} below={queue.length > 1} />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm text-sub">
        <p className="hidden md:block">空白鍵翻面，1 到 4 評分，P 播放。</p>
        <p className="md:hidden">翻面後，往右滑是記得，往左滑是忘了。</p>
        <button type="button" className="btn btn-quiet btn-sm" onClick={leave}>先到這裡</button>
      </div>
    </>
  );
}

const inDays = (n: number) => (n <= 1 ? '明天' : n < 30 ? `${n} 天` : n < 345 ? `${Math.round(n / 30)} 個月` : '1 年');

/** 滑多遠算數；快速一甩時不用滑那麼遠 */
const FAR = 88, FLICK_FAR = 36, FLICK_SPEED = 0.45; // px、px、px／毫秒

function Flip({ id, lib, settings, onGrade, onOpen, onSkip, below }: { id: string; lib: Library; settings: Settings; onGrade: (g: Grade, ms: number) => void; onOpen: () => void; onSkip: () => void; below: boolean }) {
  const { kind, ref } = split(id);
  const row = useLiveQuery(() => db.cards.get(id), [id]) as CardRow | undefined;
  const face = useMemo(() => faceOf({ kind, ref, picked: row?.picked }, lib), [kind, ref, row?.picked, lib]);
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<{ x: number; on: boolean; out?: 1 | -1 }>({ x: 0, on: false });
  const from = useRef<{ x: number; y: number; id: number; axis: 'x' | 'y' | null; trail: [t: number, x: number][] } | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  useEdgeGuard(zone);
  // 左右滑的時候跟瀏覽器說「這次觸控我處理」。不說的話，Chrome 會當成甩動，接下來半秒內點下一張卡會沒反應
  useEffect(() => {
    const el = zone.current;
    const own = (e: TouchEvent) => { if (from.current?.axis === 'x' && e.cancelable) e.preventDefault(); };
    el?.addEventListener('touchmove', own, { passive: false });
    return () => el?.removeEventListener('touchmove', own);
  }, []);
  const t0 = useRef(performance.now());
  const thinking = useRef(0);
  const sent = useRef(false);
  const today = dayIndex();
  const state = row?.state ?? newState(today);

  const flip = () => {
    if (open) return;
    thinking.current = performance.now() - t0.current;
    setOpen(true);
    onOpen();
    if (face && settings.autoplay) void say(face.audio);
  };
  const send = (g: Grade, dir: 1 | -1 = g === 0 ? -1 : 1) => {
    if (!open || sent.current) return; // 連點、滑動加按鍵同時來，都只算一次
    sent.current = true;
    stop();
    setDrag(d => ({ x: d.x, on: false, out: dir }));
    setTimeout(() => onGrade(g, thinking.current), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 170);
  };
  useKeys(k => {
    if (!face) return false;
    if (k === ' ' || k === 'Enter') { if (open) return k === ' ' ? undefined : false; flip(); return; }
    if (k === 'p' || k === 'P') return void say(face.audio);
    if (/^[1-4]$/.test(k) && open) return send((Number(k) - 1) as Grade);
    return false;
  });

  const down = (e: PointerEvent) => {
    // 滑鼠留給選字查字典；滑動只給手指和觸控筆
    if (!open || e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button, a')) return;
    from.current = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null, trail: [[e.timeStamp, e.clientX]] };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const f = from.current;
    if (!f || f.id !== e.pointerId) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (!f.axis && Math.hypot(dx, dy) > 10) {
      f.axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y'; // 直向就讓頁面捲動
      if (f.axis === 'x') {
        e.currentTarget.setPointerCapture(e.pointerId);
        getSelection()?.removeAllRanges(); // 滑動時不要順便選到字
      }
    }
    if (f.axis !== 'x') return;
    f.trail = [...f.trail.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
    setDrag({ x: dx, on: true });
  };
  const up = (e: PointerEvent) => {
    const f = from.current;
    from.current = null;
    if (f?.axis !== 'x') return;
    const [t, x0] = f.trail[0];
    const speed = (e.clientX - x0) / Math.max(1, e.timeStamp - t);
    const dx = e.clientX - f.x;
    const flick = Math.abs(dx) > FLICK_FAR && Math.abs(speed) > FLICK_SPEED && speed > 0 === dx > 0;
    if (Math.abs(dx) > FAR || flick) send(dx > 0 ? 2 : 0, dx > 0 ? 1 : -1);
    else setDrag({ x: 0, on: false });
  };
  // 複習到一半，內容包在別的分頁被移除：跳過這張
  if (!face) return <Panel className="mx-auto max-w-[36rem]"><p>這張卡的內容已經被移除。</p><button type="button" className="btn btn-go mt-3" onClick={onSkip}>跳過</button></Panel>;
  const x = drag.out ? drag.out * 620 : drag.x;
  const pull = Math.min(1, Math.abs(drag.x) / FAR);

  return (
    // 整個區塊都能滑（包含卡片兩側的空白），手指從螢幕邊緣開始也接得住
    <div ref={zone} className="full-x touch-pan-y" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = null; setDrag({ x: 0, on: false }); }}><div className="mx-auto max-w-[36rem]">
      <div className="relative">
        {below && <div aria-hidden="true" className="absolute inset-x-2 -bottom-2 top-3 rounded-sign border border-rule bg-panel" />}
        <article
          className={`relative ${drag.on ? 'select-none will-change-transform' : ''}`}
          style={{ transform: `translateX(${x}px) rotate(${x / 42}deg)`, opacity: drag.out ? 0 : 1, transition: drag.on ? 'none' : 'transform .2s ease-out, opacity .17s' }}>
          {open ? (
            <div className="a-flip rounded-sign border border-rule bg-panel p-4 sm:p-5">{face.back}</div>
          ) : (
            <button type="button" onClick={flip} aria-label="翻面看答案" className="block w-full rounded-sign border border-rule bg-panel p-3 text-left hover:border-ink sm:p-4">
              {face.front}
              <span className="mt-2 block text-center text-sm font-medium text-sub">點一下翻面</span>
            </button>
          )}
          {drag.x !== 0 && !drag.out && (
            <span aria-hidden="true" style={{ opacity: pull }} className={`pointer-events-none absolute top-6 rounded-sign border-4 bg-panel px-3 py-1 text-2xl font-bold ${drag.x > 0 ? 'left-5 -rotate-6 border-ok text-ok' : 'right-5 rotate-6 border-no text-no'}`}>{drag.x > 0 ? '記得' : '忘了'}</span>
          )}
        </article>
      </div>
      {open && (
        <div className="mt-5 grid grid-cols-4 gap-2" role="group" aria-label="評分">
          {GRADES.map(({ g, zh, color }) => (
            <button key={g} type="button" onClick={() => send(g)} className={`btn min-h-16 flex-col gap-0.5 px-1 ${color}`}>
              <span><span aria-hidden="true" className="mr-1 text-sm font-medium opacity-80 max-md:hidden">{g + 1}</span>{zh}</span>
              <span className="text-xs font-medium text-sub">{inDays(review(state, g, today, settings.modifier).due - today)}</span>
            </button>
          ))}
        </div>
      )}
    </div></div>
  );
}

function Done({ seen, more }: { seen: { n: number; ng: number }; more: () => void }) {
  const today = dayIndex();
  const lib = useLibrary();
  const stats = useLiveQuery(async () => {
    const rows = await db.cards.toArray();
    return {
      tomorrow: rows.filter(r => r.status === 'active' && r.state.due === today + 1).length,
      priority: rows.filter(r => r.status === 'active' && r.priority === 1).length,
      left: totalNew(lib) - rows.filter(r => r.kind === 'ctx' || (r.kind === 'word' && wordBook.has(r.ref))).length,
      due: rows.filter(r => r.status === 'active' && r.state.interval > 0 && r.state.due <= today).length,
    };
  }, [today, lib]);
  return (
    <>
      <PageHead title={seen.n ? `這一輪看了 ${seen.n} 張` : '現在沒有卡要複習'} line="card" sub={seen.ng ? `忘了 ${seen.ng} 張，明天會排在最前面。` : seen.n ? '這一輪沒有忘掉的卡。' : '到期的都看完了，直接往下一站。'} />
      {stats && (
        <Panel className="max-w-[36rem]">
          <p>明天會有 <b>{stats.tomorrow}</b> 張到期，其中 <b>{stats.priority}</b> 張優先。</p>
          {stats.left === 0 && <p className="mt-2">新教材都學過一輪了，接下來靠複習和模擬。</p>}
          {stats.left > 0 && <p className="mt-2 text-sub">還有 {stats.left} 張沒學過，平均排到考前四週。每天只放一部分，複習量才做得完。</p>}
        </Panel>
      )}
      <NextStop here="cards" onStay={more}>{stats && stats.due > 0 && <button type="button" className="btn" onClick={more}>還有 {stats.due} 張到期，再看一輪</button>}</NextStop>
    </>
  );
}

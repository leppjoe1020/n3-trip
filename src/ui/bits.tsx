import type { CSSProperties, ReactNode } from 'react';
import { STOPS, TERMINAL } from '../core/route.ts';
import { LEVELS, type Level } from '../core/translate.ts';
import { lamp, type AxisScore, type TagStat } from '../core/weakness.ts';
import type { MissionOption } from '../data/types.ts';
import type { Station } from '../store/db.ts';
import { usePlan } from '../store/hooks.ts';
import { usePrefs, type DisplayMode } from '../store/prefs.ts';

export type LineColor = 'gap' | 'anime' | 'trip' | 'card' | 'studio' | 'read';
export const lineVar = (c: LineColor) => ({ '--line': `var(--${c})` }) as CSSProperties;

/* ── ○△✕：日本考卷的批改記號 ── */
type Verdict = MissionOption['verdict'];
const MARKS: Record<Verdict, { sign: ReactNode; zh: string; color: string }> = {
  natural: { sign: <circle cx="12" cy="12" r="8.2" />, zh: '自然', color: 'text-ok' },
  awkward: { sign: <path d="M12 4.2 20.4 19H3.6z" />, zh: '通，但怪', color: 'text-soso' },
  misread: { sign: <path d="M5 5l14 14M19 5L5 19" />, zh: '會被誤會', color: 'text-no' },
};
export function Mark({ v, size = 26, label }: { v: Verdict; size?: number; label?: string }) {
  const m = MARKS[v];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 font-bold ${m.color}`}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{m.sign}</svg>
      <span className={label === '' ? 'sr-only' : ''}>{label || m.zh}</span>
    </span>
  );
}

/* ── 弱點燈 ── */
const LAMPS = {
  red: { zh: '要補', color: 'var(--no)', shape: 'M4 4l8 8M12 4l-8 8' },
  amber: { zh: '快好了', color: 'var(--soso)', shape: 'M8 3l5.5 10h-11z' },
  green: { zh: '穩了', color: 'var(--ok)', shape: 'M3 8.5l3.4 3.4L13 4.5' },
  unknown: { zh: '還沒測', color: 'var(--sub)', shape: 'M4 8h8' },
} as const;
export function Lamp({ stat }: { stat: TagStat | undefined }) {
  const l = LAMPS[lamp(stat)];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke={l.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={l.shape} /></svg>
      {l.zh}
    </span>
  );
}

/* ── 分段切換 ── */
export function Segment<T extends string | number>({ value, options, onChange, label, className = '' }: { value: T; options: { v: T; zh: string; aria?: string }[]; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`segment ${className}`}>
      {options.map(o => (
        <button key={o.v} type="button" aria-pressed={o.v === value} aria-label={o.aria} onClick={() => onChange(o.v)}>{o.zh}</button>
      ))}
    </div>
  );
}

/* ── 弱點雷達 ── */
const at = (i: number, r: number, c: number) => {
  const a = (Math.PI / 3) * i - Math.PI / 2;
  return [c + Math.cos(a) * r, c + Math.sin(a) * r] as const;
};
const pts = (r: (i: number) => number, c: number) => Array.from({ length: 6 }, (_, i) => at(i, r(i), c).map(n => n.toFixed(1)).join(',')).join(' ');

/** 還沒測過的軸畫在中間、空心，不讓它看起來像零分 */
export function Radar({ axes, size, labels = false, stroke = 'currentColor' }: { axes: AxisScore[]; size: number; labels?: boolean; stroke?: string }) {
  const c = 100, R = labels ? 64 : 88;
  const value = (i: number) => axes[i].value ?? 0.5;
  const summary = axes.map(a => `${a.zh}${a.value === null ? '還沒測' : ` ${Math.round(a.value * 100)}%`}`).join('、');
  return (
    <svg viewBox={labels ? '-38 -2 276 212' : '0 0 200 200'} width={labels ? size * 1.3 : size} height={size} role="img" aria-label={`弱點雷達：${summary}`} className={labels ? 'h-auto max-w-full' : 'shrink-0'}>
      {(labels ? [1, 0.8, 0.6, 0.4, 0.2] : [1, 0.5]).map(k => (
        <polygon key={k} points={pts(() => R * k, c)} fill="none" stroke={stroke} strokeOpacity={k === 0.6 && labels ? 0.55 : 0.25} strokeWidth={labels ? 1 : 3} strokeDasharray={k === 0.6 && labels ? '3 3' : undefined} />
      ))}
      <polygon points={pts(i => R * value(i), c)} fill="var(--tactile)" fillOpacity="0.45" stroke="var(--tactile)" strokeWidth={labels ? 3 : 7} strokeLinejoin="round" />
      {axes.map((a, i) => {
        const [x, y] = at(i, R * value(i), c);
        const [lx, ly] = at(i, R + 17, c);
        return (
          <g key={a.axis}>
            {labels && <circle cx={x} cy={y} r="4.5" fill={a.value === null ? 'var(--panel)' : 'var(--ink)'} stroke="var(--ink)" strokeWidth="1.6"><title>{`${a.zh}：${a.value === null ? '還沒測' : `${Math.round(a.value * 100)}%`}`}</title></circle>}
            {labels && (
              <text x={lx} y={ly + (i === 0 ? -6 : i === 3 ? 8 : 0)} fontSize="11.5" fontWeight="700" fill="var(--ink)" textAnchor={i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end'} dominantBaseline="middle" dx={i === 0 || i === 3 ? 0 : i < 3 ? -8 : 8}>
                {a.zh}
                <tspan x={lx} dx={i === 0 || i === 3 ? 0 : i < 3 ? -8 : 8} dy="13" fontWeight="500" fill="var(--sub)">{a.value === null ? '還沒測' : `${Math.round(a.value * 100)}%`}</tspan>
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ── 駅名標 ── */
export function StationSign({ kanji, kana, romaji, zh, prev, next, line, mode, big = false }: {
  kanji: string; kana: string; romaji: string; zh?: string; prev?: string; next?: string; line: LineColor; mode?: DisplayMode; big?: boolean;
}) {
  const prefs = usePrefs();
  const m = mode ?? prefs.mode;
  const long = kanji.length > 7;
  return (
    <div className="lit overflow-hidden rounded-sign border border-[#b9c7cf] bg-panel text-center text-ink" style={lineVar(line)}>
      <div className={`grid content-center gap-1 px-3 ${big ? 'min-h-40 py-4 sm:min-h-44' : 'min-h-28 py-3'}`}>
        {m === 'kana' && kana !== kanji && <p lang="ja" className={`font-medium tracking-[0.12em] ${big ? 'text-lg sm:text-xl' : 'text-base'}`}>{kana}</p>}
        <p lang="ja" className={`font-bold leading-tight ${big ? (long ? 'text-[1.9rem] sm:text-5xl' : 'text-5xl sm:text-6xl') : 'text-3xl'} ${long ? '' : 'tracking-[0.08em]'}`}>{kanji}</p>
        {m === 'romaji' && <p className={`font-medium ${big ? 'text-xl' : 'text-base'}`}>{romaji}</p>}
      </div>
      <div className="relative h-3.5 bg-line"><span className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 border-[5px] border-line bg-white" /></div>
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 text-sm font-medium">
        <span className="truncate text-left text-sub">{prev}</span>
        <span className="font-bold">{zh}</span>
        <span className="truncate text-right text-sub">{next}</span>
      </div>
    </div>
  );
}

/* ── 禮貌程度刻度 ── */
export function Gauge({ marks }: { marks: { level: Level; zh: string; color: LineColor }[] }) {
  return (
    <div className="grid grid-cols-5 text-center" role="img" aria-label={`禮貌程度：${marks.map(m => `${m.zh} ${m.level} 級，${LEVELS[m.level].zh}`).join('；')}`}>
      {([1, 2, 3, 4, 5] as Level[]).map(l => (
        <div key={l} className="flex flex-col items-center">
          <div className="flex min-h-14 flex-col items-center justify-end gap-1 pb-1">
            {marks.filter(m => m.level === l).map(m => (
              <span key={m.zh} style={lineVar(m.color)} className="border-b-[3px] border-line px-1 text-xs font-bold leading-tight sm:text-sm">{m.zh}</span>
            ))}
          </div>
          <div className="relative flex h-4 w-full items-center justify-center">
            <span className={`absolute h-[3px] bg-ink ${l === 1 ? 'left-1/2 right-0' : l === 5 ? 'left-0 right-1/2' : 'inset-x-0'}`} />
            <span className={`relative h-3.5 w-3.5 rounded-full border-[3px] border-ink ${marks.some(m => m.level === l) ? 'bg-tactile' : 'bg-panel'}`} />
          </div>
          <span className="mt-1 text-xs font-medium sm:text-sm">{LEVELS[l].zh}</span>
          <span className="hidden px-1 text-xs leading-snug text-sub sm:block">{LEVELS[l].note}</span>
        </div>
      ))}
    </div>
  );
}

/* ── 頁首與接續 ── */
export function PageHead({ title, sub, line, back }: { title: string; sub?: ReactNode; line: LineColor; back?: { hash: string; zh: string } }) {
  return (
    <header className="mb-5 mt-6 flex items-start gap-3" style={lineVar(line)}>
      <span aria-hidden="true" className="mt-1.5 h-8 w-2 shrink-0 bg-line" />
      <div className="min-w-0">
        <h1 tabIndex={-1} className="text-2xl font-bold leading-snug outline-none sm:text-3xl">{title}</h1>
        {sub && <p className="mt-0.5 max-w-[38rem] text-sub">{sub}</p>}
      </div>
      {back && <a href={`#${back.hash}`} className="btn btn-sm ml-auto shrink-0">{back.zh}</a>}
    </header>
  );
}

/**
 * 每一站結束後，直接帶去今天的下一站。
 * 下一站就是這一頁時，連結點了不會動，所以改成按鈕，由 onStay 重新開始這一站。
 */
export function NextStop({ children, here, onStay }: { children?: ReactNode; here?: Station; onStay?: () => void }) {
  const p = usePlan();
  const s = p.next ? STOPS[p.next.station] : TERMINAL;
  const stay = p.next?.station === here && onStay;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {stay
        ? <button type="button" className="btn btn-go" onClick={onStay}>繼續這一站：{s.zh}</button>
        : p.next
          ? <a href={`#${s.hash}`} className="btn btn-go">下一站：{s.zh}</a>
          : <a href="#home" className="btn btn-go">今天的份都做完了，回首頁</a>}
      {!stay && children}
    </div>
  );
}

export const Panel = ({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) => (
  <section style={style} className={`rounded-sign border border-rule bg-panel p-4 sm:p-5 ${className}`}>{children}</section>
);

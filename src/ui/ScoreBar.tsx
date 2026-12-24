import { PASS_EACH, type Score } from '../core/mock.ts';

/** 一科的分數：範圍畫成一條，直線是門檻。small：首頁用的緊湊版 */
export function ScoreBar({ s, zh, pass = PASS_EACH, max = 60, small = false }: { s: Pick<Score, 'lo' | 'mid' | 'hi'> | null; zh: string; pass?: number; max?: number; small?: boolean }) {
  const at = (x: number) => `${(x / max) * 100}%`;
  return (
    <div>
      <p className={`text-sm ${small ? 'grid' : 'flex items-baseline justify-between gap-2'}`}><b>{zh}</b><span className="whitespace-nowrap tabular-nums">{s ? <>{small ? '' : '約 '}<b className={small ? 'text-base' : 'text-lg'}>{s.lo}–{s.hi}</b><span className="text-sub">／{max}</span></> : <span className="text-sub">還沒有資料</span>}</span></p>
      <div className={`relative mt-1 rounded-full bg-ink/12 ${small ? 'h-2' : 'h-3'}`} role="img" aria-label={s ? `${zh}：估計 ${s.lo} 到 ${s.hi} 分，滿分 ${max}，門檻 ${pass}` : `${zh}：還沒有資料`}>
        {s && <span className={`absolute inset-y-0 rounded-full ${s.lo >= pass ? 'bg-ok' : s.hi >= pass ? 'bg-soso' : 'bg-no'}`} style={{ left: at(s.lo), width: `max(6px, ${((s.hi - s.lo) / max) * 100}%)` }} />}
        <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: at(pass) }} />
      </div>
    </div>
  );
}

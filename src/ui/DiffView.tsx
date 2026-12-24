import type { Diff, DiffUnit } from '../core/text.ts';

/** 連在一起、對錯相同的字併成一段，畫面才不會碎掉 */
const runs = (us: DiffUnit[]) =>
  us.reduce<{ ok: boolean; t: string }[]>((acc, u) => {
    const last = acc.at(-1);
    const neutral = u.k === ''; // 標點不算對錯，跟著前一段
    if (last && (neutral || last.ok === u.ok)) last.t += u.t;
    else acc.push({ ok: neutral || u.ok, t: u.t });
    return acc;
  }, []);

export function DiffView({ d }: { d: Diff }) {
  return (
    <dl className="grid gap-2 text-lg" lang="ja">
      <div>
        <dt className="text-xs font-bold text-sub" lang="zh-Hant">你寫的</dt>
        <dd className="leading-relaxed">
          {runs(d.mine).map((r, i) => (r.ok ? <span key={i}>{r.t}</span> : <s key={i} className="mx-px rounded-xs bg-[color-mix(in_srgb,var(--no)_16%,transparent)] px-0.5 text-no decoration-2">{r.t}</s>))}
        </dd>
      </div>
      <div>
        <dt className="text-xs font-bold text-sub" lang="zh-Hant">自然的說法（標出來的是你沒寫到的）</dt>
        <dd className="leading-relaxed">
          {runs(d.want).map((r, i) => (r.ok ? <span key={i}>{r.t}</span> : <ins key={i} className="mx-px border-b-[3px] border-ok font-bold no-underline">{r.t}</ins>))}
        </dd>
      </div>
    </dl>
  );
}

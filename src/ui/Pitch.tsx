import type { Mora } from '../core/prosody.ts';

const W = 19;

/**
 * 節拍條：一點一拍，高低是音高，空心是母音不出聲。
 * lit 是目前唸到第幾拍（從 0 算）；沒有音高資料時全部畫在中線。
 */
export function Pitch({ ms, lit = -1, kana = true }: { ms: Mora[]; lit?: number; kana?: boolean }) {
  const y = (m: Mora) => (m.pitch === undefined ? 14 : m.pitch === '1' || m.pitch === '3' ? 7 : 21);
  const x = (i: number) => W / 2 + i * W;
  const width = ms.length * W;
  return (
    <svg viewBox={`0 0 ${width} ${kana ? 42 : 28}`} width={width} height={kana ? 42 : 28} className="max-w-full" role="img"
      aria-label={ms.map(m => `${m.k}${m.pitch === undefined ? '' : m.pitch === '1' || m.pitch === '3' ? '高' : '低'}`).join('')}>
      {ms.length > 1 && <polyline points={ms.map((m, i) => `${x(i)},${y(m)}`).join(' ')} fill="none" stroke="var(--line)" strokeWidth="2" strokeLinejoin="round" />}
      {ms.map((m, i) => {
        const quiet = m.pitch === '2' || m.pitch === '3';
        const on = i === lit;
        return (
          <g key={i}>
            <circle cx={x(i)} cy={y(m)} r={on ? 6.5 : 4} fill={on ? 'var(--tactile)' : quiet ? 'var(--panel)' : 'var(--line)'} stroke={on ? 'var(--ink)' : 'var(--line)'} strokeWidth="2" />
            {kana && <text x={x(i)} y="39" textAnchor="middle" fontSize="12" fontWeight={on ? 700 : 500} fill={quiet ? 'var(--sub)' : 'var(--ink)'} lang="ja">{m.k}</text>}
          </g>
        );
      })}
    </svg>
  );
}

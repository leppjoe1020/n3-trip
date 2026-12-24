import type { ReactNode } from 'react';
import type { Mission, StampIcon } from '../data/types.ts';

/** 12 個關卡的印章圖案，48×48，線條一律 2.6 */
const ICONS: Record<StampIcon, ReactNode> = {
  speaker: <><path d="M8 19h7l12-8v26l-12-8H8z" /><path d="M33 17.5a9 9 0 0 1 0 13M38 12.5a16 16 0 0 1 0 23" /></>,
  pin: <><path d="M24 42C15 31 11 25.500 11 19.500a13 13 0 0 1 26 0C37 25.500 33 31 24 42z" /><circle cx="24" cy="19.500" r="4.600" /></>,
  key: <><circle cx="15" cy="24" r="8" /><path d="M23 24h18v7M34 24v5" /></>,
  suitcase: <><rect x="8" y="16" width="32" height="23" rx="3" /><path d="M18 16v-4.500a2.500 2.500 0 0 1 2.500-2.500h7a2.500 2.500 0 0 1 2.500 2.500V16M16 16v23M32 16v23" /></>,
  bento: <><rect x="6" y="13" width="36" height="24" rx="3" /><path d="M24 13v24M24 25h18M10 20c3-2 8-2 11 0M10 25.500c3-2 8-2 11 0M10 31c3-2 8-2 11 0" /><circle cx="33" cy="19" r="2.200" /></>,
  ramen: <><path d="M6 24h36c0 9-6 15-13 16.500V42H19v-1.500C12 39 6 33 6 24z" /><path d="M16 24V9M21 24V8M34 6 26 24" /></>,
  shrimp: <><path d="M36 12c-13-4-26 4-26 16 0 7 5 11 11 11 4 0 7-2.500 7-6s-3-5-6-4" /><path d="M36 12c1 5-2 9-7 9-6 0-9 3-9 7M36 12l6-4M36 12l6 2M15 17l5 5M11 25l7 2M28 33l7 4M28 33l8-1" /></>,
  aircon: <><rect x="6" y="10" width="36" height="14" rx="3" /><path d="M11 19h26M15 30c0 3-3 3-3 6M24 30c0 3-3 3-3 6s0 3 0 3M33 30c0 3-3 3-3 6" /></>,
  receipt: <><path d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3z" /><path d="M18 14l6 8 6-8M24 22v10M18 24h12M18 29h12" /></>,
  medicine: <><rect x="4.500" y="17" width="39" height="14" rx="7" transform="rotate(-35 24 24)" /><path d="m20 18.300 8 11.400" /></>,
  wallet: <><path d="M8 14h30a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3h24v4" /><path d="M41 22h-9a4.500 4.500 0 0 0 0 9h9" /></>,
  helmet: <><path d="M8 32a16 16 0 0 1 32 0" /><path d="M5 32h38v4H5zM20 17v-5h8v5M24 12v12" /></>,
};

export const MissionIcon = ({ name, size = 32 }: { name: StampIcon; size?: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);

/** 駅スタンプ。還沒蓋的是淡淡的圓框 */
export function Stamp({ m, stars, size = 92, fresh = false }: { m: Mission; stars: number; size?: number; fresh?: boolean }) {
  const got = stars > 0;
  return (
    <span role="img" aria-label={got ? `${m.title_zh}的印章，${stars} 顆星` : `${m.title_zh}，還沒蓋章`}
      className={`relative inline-block shrink-0 ${got ? 'text-trip' : 'text-sub opacity-45'} ${fresh ? 'a-stamp' : got ? '-rotate-[9deg]' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="50" cy="50" r="46" strokeWidth={got ? 3.4 : 1.6} strokeDasharray={got ? undefined : '4 5'} />
        {got && <circle cx="50" cy="50" r="40.500" strokeWidth="1.200" />}
        <g transform="translate(29 17) scale(0.875)" strokeWidth="2.900" strokeLinecap="round" strokeLinejoin="round">{ICONS[m.icon]}</g>
        <text x="50" y="72" textAnchor="middle" fontSize={m.kanji.length > 4 ? 10.5 : 14} fontWeight="700" fill="currentColor" stroke="none" lang="ja">{m.kanji}</text>
        {got && [0, 1, 2].map(i => (
          <path key={i} transform={`translate(${38.5 + i * 11.5} 81) scale(0.46)`} d="M0-9 2.600-3 9-2.600 4 1.500 5.700 8 0 4.400-5.700 8-4 1.500-9-2.600-2.600-3z" fill={i < stars ? 'currentColor' : 'none'} strokeWidth="1.600" />
        ))}
      </svg>
    </span>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex gap-0.5 text-trip" role="img" aria-label={`${n} 顆星`}>
    {[0, 1, 2].map(i => (
      <svg key={i} viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true"><path d="M0-9 2.6-3 9-2.6 4 1.5 5.700 8 0 4.400-5.700 8-4 1.500-9-2.600-2.600-3z" fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.400" strokeLinejoin="round" /></svg>
    ))}
  </span>
);

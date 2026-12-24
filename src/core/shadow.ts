// 跟讀的教學邏輯：這一句該注意什麼、倒疊怎麼分段。純函式。
import { chunkMoras, describePitch, withPitch } from './prosody.ts';
import { PUNCT, type Chunk } from './ruby.ts';
import { pauseAfter } from './split.ts';

export interface CheckItem {
  id: 'accent' | 'pause' | 'ending';
  zh: string;
  /** 這一句的具體要求 */
  tips: string[];
}

const bare = (c: Chunk) => c.text.replace(PUNCT, '');

export function checklist(chunks: Chunk[], pitch: string | undefined): CheckItem[] {
  const per = withPitch(chunks, pitch);

  // 重音：只挑有明顯下降的兩塊，一次注意太多反而做不到
  const accent = per
    .map((ms, i) => ({ c: chunks[i], ms, drop: ms.findIndex((m, j) => (m.pitch === '1' || m.pitch === '3') && (ms[j + 1]?.pitch === '0' || ms[j + 1]?.pitch === '2')) }))
    .filter(x => x.drop >= 0 && x.ms.length >= 3)
    .sort((a, b) => b.ms.length - a.ms.length)
    .slice(0, 2)
    .map(x => `「${bare(x.c)}」${describePitch(x.ms).split('；')[0]}。`);
  if (!accent.length) accent.push(pitch ? '這句沒有明顯的下降，整句維持平平的就對了。' : '這句沒有音高資料，先聽一次，把高低起伏照著唸。');

  const stops = chunks.filter((c, i) => pauseAfter(c, i === chunks.length - 1) !== 'none');
  const pause = stops.length
    ? [`只在${stops.map(c => `「${bare(c)}」`).join('、')}後面停，其他地方連著唸。`]
    : ['整句一口氣唸完，中間不要停。'];

  const kana = chunks.map(c => chunkMoras(c).join('')).join('');
  const quiet = per.flatMap((ms, i) => ms.filter(m => m.pitch === '2' || m.pitch === '3').map(m => ({ k: m.k, c: chunks[i] })));
  const ending: string[] = [];
  const last = quiet.at(-1);
  if (last) ending.push(`「${bare(last.c)}」的${last.k} 只出氣，不要唸出母音。`);
  if (/っ|ッ/.test(kana)) ending.push('っ 要停滿一拍，不能省。');
  if (/ー/.test(kana)) ending.push('ー 要拉滿一拍。');
  if (/んです|てる|てた|ちゃ/.test(kana)) ending.push('んです、てる 要黏在一起，不要一個一個字唸。');
  if (!ending.length) ending.push('最後一個音輕輕收掉，不要拖長或加重。');
  return [
    { id: 'accent', zh: '重音', tips: accent },
    { id: 'pause', zh: '停頓', tips: pause },
    { id: 'ending', zh: '尾音與吞音', tips: ending.slice(0, 2) },
  ];
}

export const moraCount = (chunks: Chunk[]) => chunks.reduce((n, c) => n + chunkMoras(c).length, 0);
export const pauseCount = (chunks: Chunk[]) => chunks.filter((c, i) => pauseAfter(c, i === chunks.length - 1) !== 'none').length;

/** 倒疊：從最後一塊開始，一次往前多加一塊。句尾的語調最重要，所以先練熟句尾 */
export const backChain = (n: number): [from: number, to: number][] => Array.from({ length: n }, (_, i) => [n - 1 - i, n]);

/**
 * 節拍條的時間表：每一拍什麼時候亮。句中停頓算 0.3 秒，句號算 0.5 秒。
 * 沒有聲音的裝置就靠它當節拍器。
 */
export function timeline(chunks: Chunk[], rate: number): { at: number[]; total: number } {
  const step = 1000 / rate;
  const at: number[] = [];
  let t = 0;
  chunks.forEach((c, i) => {
    for (const _ of chunkMoras(c)) { at.push(t); t += step; }
    const p = pauseAfter(c, i === chunks.length - 1);
    t += p === 'long' ? 500 : p === 'short' ? 300 : 0;
  });
  return { at, total: t };
}

// 拍點與音高。音高由 scripts/prosody.py 用 OpenJTalk 推算後存成 JSON，沒有資料時只顯示拍點。
import { PUNCT, moras, toHira, type Chunk } from './ruby.ts';

/** 0 低　1 高　2 低且母音無聲　3 高且母音無聲 */
export type Pitch = '0' | '1' | '2' | '3';
export interface Mora {
  k: string;
  pitch?: Pitch;
}

/** 假名裡的助詞照發音寫：漢字後面的「はない」「はな」「への」，以及「ではない」「にはいません」「はずはない」「ほど〜はない」 */
const spoken = (t: string, afterKanji: boolean) =>
  (afterKanji ? t.replace(/^は(?=[^はひふへほっ]|$)/, 'わ').replace(/^へは$/, 'えわ').replace(/^へ(?=の)/, 'え') : t).replace(/(?<=[でにてとのく〜]|はず)は(?=[いあなだ]|$)/g, 'わ');

/** 每個詞塊的拍（照發音：助詞は→わ、へ→え） */
export function chunkMoras(c: Chunk): string[] {
  const plain = c.toks.map(t => t.r ?? t.t).join('').replace(PUNCT, '');
  if (/^は+$/.test(plain) && c.toks.every(t => t.r === undefined)) return moras(plain); // 笑聲「ははは」；母[はは]は 的は 還是助詞
  const list = moras(c.toks.map((t, i) => t.r ?? spoken(t.t, c.toks[i - 1]?.r !== undefined)).join('').replace(PUNCT, ''));
  const last = c.toks.findLast(t => t.t.replace(PUNCT, ''));
  if (last && last.r === undefined && list.length > 1) {
    if (list.at(-1) === 'は') list[list.length - 1] = 'わ';
    if (list.at(-1) === 'へ') list[list.length - 1] = 'え';
  }
  return list;
}

export function speakable(chunks: Chunk[]) {
  const per = chunks.map(chunkMoras);
  return { moras: per.flat().map(toHira), chunks: per.map(p => p.length) };
}

/** 把整句的音高字串切回各詞塊 */
export function withPitch(chunks: Chunk[], pitch: string | undefined): Mora[][] {
  let i = 0;
  return chunks.map(c => chunkMoras(c).map(k => ({ k, pitch: pitch?.[i++] as Pitch | undefined })));
}

/** 用一句話說明這個詞塊怎麼唸 */
export function describePitch(ms: Mora[]): string {
  if (!ms.length || ms[0].pitch === undefined) return '';
  const high = ms.map(m => m.pitch === '1' || m.pitch === '3');
  const drop = high.findIndex((h, i) => h && i + 1 < high.length && !high[i + 1]);
  const tip =
    drop === 0 ? '第一拍高，之後往下掉'
    : drop > 0 ? `唸到「${ms[drop].k}」之後往下掉`
    : high.some(Boolean) ? (high[0] ? '維持高，不要掉下來' : '第一拍低，之後平平地拉高')
    : '整塊壓低帶過';
  const quiet = ms.filter(m => m.pitch === '2' || m.pitch === '3').map(m => m.k);
  return quiet.length ? `${tip}；「${quiet.join('、')}」只出氣不出聲` : tip;
}

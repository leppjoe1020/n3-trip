// 一行標記的解析。全文、假名、羅馬字、拍都從這裡推導，資料裡不另外存。
import type { Markup } from '../data/types.ts';
import { toRomaji } from './romaji.ts';

export interface Tok {
  t: string;
  r?: string;
  key: boolean;
}
export interface Chunk {
  toks: Tok[];
  role?: string;
  text: string;
  kana: string;
  key: boolean;
}

export const HAN = /[\p{Script=Han}々〆]/u;
const NEEDS_READING = /[\p{Script=Han}々〆0-9０-９A-Za-z]/u;
const TOKEN = /([\p{Script=Han}々〆0-9０-９A-Za-z]+)\[([^\]]+)\]|\^([^/]+)|([\s\S])/gu;

const cache = new Map<Markup, Chunk[]>();

export function parse(src: Markup): Chunk[] {
  const hit = cache.get(src);
  if (hit) return hit;
  let key = false;
  const out: Chunk[] = [];
  for (const part of src.split('/')) {
    const toks: Tok[] = [];
    let role: string | undefined;
    for (const [, base, ruby, label, ch] of part.matchAll(TOKEN)) {
      if (base) toks.push({ t: base, r: ruby, key });
      else if (label) role = label;
      else if (ch === '{') key = true;
      else if (ch === '}') key = false;
      else {
        const last = toks.at(-1);
        if (last && last.r === undefined && last.key === key) last.t += ch;
        else toks.push({ t: ch, key });
      }
    }
    if (!toks.length) continue;
    out.push({
      toks, role,
      text: toks.map(t => t.t).join(''),
      kana: toks.map(t => t.r ?? t.t).join(''),
      key: toks.some(t => t.key),
    });
  }
  cache.set(src, out);
  return out;
}

export const plain = (src: Markup) => parse(src).map(c => c.text).join('');
export const kana = (src: Markup) => parse(src).map(c => c.kana).join('');
export const romaji = (src: Markup) => parse(src).map(chunkRomaji).join(' ').replace(/ ([,.?!…])/g, '$1').trim();
export const chunkRomaji = (c: Chunk) => toRomaji(c.toks.map(t => ({ kana: t.r ?? t.t, plain: t.r === undefined })));

/** 找出缺讀音的字，給資料檢查用 */
export const missingReading = (src: Markup) =>
  parse(src).flatMap(c => c.toks).filter(t => t.r === undefined && NEEDS_READING.test(t.t)).map(t => t.t);

/** 依送假名把「迷う／まよう」對成「迷[まよ]う」。對不上就回傳 null，代表漢字和假名不一致 */
export function align(word: string, reading: string): Markup | null {
  const parts = word.match(/[\p{Script=Han}々〆0-9A-Za-z]+|[^\p{Script=Han}々〆0-9A-Za-z]+/gu) ?? [];
  const isBase = (p: string) => NEEDS_READING.test(p);
  const re = new RegExp('^' + parts.map(p => (isBase(p) ? '(.+?)' : toHira(p))).join('') + '$', 'u');
  const m = toHira(reading).match(re);
  if (!m) return null;
  let i = 1;
  return parts.map(p => (isBase(p) ? `${p}[${m[i++]}]` : p)).join('');
}

export const toHira = (s: string) =>
  s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

export const PUNCT = /[\s、。，．,.！？!?…・「」『』（）()〜~\-—]/gu;

/** 讀音切成拍：小字併到前一拍，っ、ん、ー 各算一拍 */
export const moras = (s: string) =>
  s.replace(PUNCT, '').match(/.[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]?/gu) ?? [];

/**
 * 合成語音常唸錯的字。讀音符合時改送假名；after 是「後面接這個才改」的條件。
 * 入 只在 入れる（はいれる）時改：入って 改成假名會被唸成「わいって」。
 * 清單來自 scripts/prosody.py 的比對結果，擴充資料時遇到新的就加在這裡。
 */
export const MISREAD: Record<string, { r: string; after?: RegExp }> = {
  入: { r: 'はい', after: /^れ/ }, 辛: { r: 'から' }, 開: { r: 'あ' }, 降: { r: 'ふ' }, 空: { r: 'す' }, 届: { r: 'とど' },
  家: { r: 'いえ' }, 寒: { r: 'さむ' }, 書: { r: 'か' }, 帰: { r: 'かえ' }, 何: { r: 'なん' }, 私: { r: 'わたくし' },
  十分: { r: 'じゅっぷん' }, 何色: { r: 'なにいろ' }, 番号札: { r: 'ばんごうふだ' }, 八階: { r: 'はっかい' },
};

/** 給朗讀引擎的文字：平常用漢字（語調較自然），容易唸錯的字改給假名 */
export const speakText = (chunks: Chunk[]) =>
  chunks.map(c => c.toks.map((t, i) => {
    const fix = t.r !== undefined ? MISREAD[t.t] : undefined;
    return fix && fix.r === t.r && (!fix.after || fix.after.test(c.toks[i + 1]?.t ?? '')) ? t.r! : t.t.replace(/^は{3,}/, x => 'ハ'.repeat(x.length)); // 笑聲寫成片假名，才不會被唸成ははわ
  }).join('')).join('');

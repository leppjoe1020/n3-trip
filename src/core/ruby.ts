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
 * 合成語音常唸錯的字。讀音符合時改送假名；after、before 是「後面、前面接這個才改」的條件。
 * 入 只在 入れる（はいれる）時改：入って 改成假名會被唸成「わいって」。
 * 清單來自 scripts/prosody.py 的比對結果，擴充資料時遇到新的就加在這裡。
 */
/** say：改送這個字串，不寫就送讀音。にはいれ 會被當成「には＋いれ」，所以改用片假名 */
type Fix = { r: string; after?: RegExp; before?: RegExp; say?: string };
export const MISREAD: Record<string, Fix | Fix[]> = {
  入: [{ r: 'はい', after: /^れ/, before: /に$/, say: 'ハイ' }, { r: 'はい', after: /^れ/ }, { r: 'はい', after: /^り$/ }], 通: { r: 'かよ' }, 行: { r: 'ゆ', after: /^き/ }, 船: { r: 'ふね', before: /日$/ }, 明後日: { r: 'あさって' }, 物: { r: 'もの', before: /洗濯$/ }, 洗濯物: { r: 'せんたくもの', say: '洗濯もの' }, 辛: [{ r: 'から' }, { r: 'つら' }], 開: { r: 'あ' }, 降: [{ r: 'ふ' }, { r: 'お', after: /^りの/ }], 空: { r: 'す' }, 届: { r: 'とど' },
  家: { r: 'いえ' }, 寒: { r: 'さむ' }, 書: { r: 'か' }, 帰: { r: 'かえ' }, 何: { r: 'なん' }, 私: { r: 'わたくし' },
  中: { r: 'なか' }, 外: { r: 'そと', after: /^[にへ]/ }, 光: { r: 'ひかり' }, 後: { r: 'あと' }, 方: { r: 'かた', before: /[のるたい]$/ }, 五分: { r: 'ごふん' },
  手数: { r: 'てすう' }, 長: { r: 'なが' }, 角: { r: 'かど' }, 床: { r: 'ゆか' }, 湯: { r: 'ゆ' }, 止: { r: 'や' }, 苦: { r: 'にが' }, 汚: { r: 'よご' }, 弾: { r: 'ひ' }, 風: { r: 'かぜ' }, 丈夫: { r: 'じょうぶ' },
  十分: { r: 'じゅっぷん' }, 何色: { r: 'なにいろ' }, 番号札: { r: 'ばんごうふだ' }, 八階: { r: 'はっかい' }, 気味: { r: 'ぎみ' }, 抱: { r: 'だ' }, 店: { r: 'みせ', before: /^(いい|で)$/ }, 魚: { r: 'さかな', after: /^[かに]/ }, 市場: { r: 'いちば' }, 一時間: { r: 'いちじかん', after: /^$/ }, 山: { r: 'やま', before: /^い$/ }, 八千歩: { r: 'はっせんぽ' }, 口: { r: 'ぐち', before: /中央$/ }, 駐車場: { r: 'ちゅうしゃじょう' }, 金: { r: 'かね', before: /[^お]$|^$/ }, 国: { r: 'くに', after: /^[にへ]/ }, 弱: { r: 'よわ', after: /^すぎ/ }, 日本人: { r: 'にほんじん' }, 今夜中: { r: 'こんやじゅう' }, 何分: { r: 'なんぷん' }, 言: { r: 'い', after: /^ってねえ/ }, 戻: { r: 'もど', after: /^ん/ }, 好: { r: 'す', before: /それぞれ$/ }, 少: { r: 'すこ', after: /^しずつ/ },
};

/** 前一小段文字，可能在上一個詞塊 */
const before = (cs: Chunk[], k: number, i: number) => (i ? cs[k].toks[i - 1].t : cs[k - 1]?.toks.at(-1)?.t ?? '');

/** 給朗讀引擎的文字：平常用漢字（語調較自然），容易唸錯的字改給假名 */
export const speakText = (chunks: Chunk[]) =>
  chunks.map((c, k, cs) => c.toks.map((t, i) => {
    const fix = t.r === undefined ? undefined : [MISREAD[t.t] ?? []].flat().find(f =>
      f.r === t.r && (!f.after || f.after.test(c.toks[i + 1]?.t ?? '')) && (!f.before || f.before.test(before(cs, k, i))));
    return fix ? (fix.say ?? fix.r) : t.t.replace(/^は{3,}/, x => 'ハ'.repeat(x.length)).replace(/^へば/, 'ヘバ'); // 笑聲寫成片假名，才不會被唸成ははわ；句首的 へばる 不是助詞 へ
  }).join('')).join('');

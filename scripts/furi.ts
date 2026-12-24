// 自動標讀音、切詞塊：把「急がないと、終電に{間に合いません}。」補成完整的標記。
// 字典讀錯或讀不出來的字，直接在原稿寫 [讀音]（只蓋到緊鄰的漢字和數字）；想自己決定詞塊時，在原稿寫 / 和 ^功能。都以手寫的為準。
import { createRequire } from 'node:module';
import { align, toHira } from '../src/core/ruby.ts';
import { chunker, type Token } from './chunk.ts';
import { withCounts } from './count.ts';
import { ROLES } from '../src/data/types.ts';

export interface Furi { markup: string; unsure: string[]; auto: [word: string, reading: string][] }
/** 字典裡的舊寫法或不合這裡用法的讀音 */
const FIX: Record<string, Record<string, string>> = { 預: { あづ: 'あず' }, 後: { のち: 'あと' }, 私: { わたくし: 'わたし' }, 日本: { にっぽん: 'にほん' } };
const BASE = /[\p{Script=Han}々〆0-9０-９A-Za-z]/u;
/** ^功能 後面可以直接接下文：作るのに^目的手間が。長的先比，免得 主題 只比到 主 */
const SRC = new RegExp(`([\\p{Script=Han}々〆0-9０-９A-Za-z]+)\\[([^\\]]+)\\]|\\^(${[...ROLES].sort((a, b) => b.length - a.length).join('|')})|([/{}])|([\\s\\S])`, 'gu');

export async function loadFuri(): Promise<(src: string) => Furi> {
  const require = createRequire(import.meta.url);
  const kuromoji = require('kuromoji') as { builder(o: { dicPath: string }): { build(f: (e: Error | null, t: { tokenize(s: string): Token[] }) => void): void } };
  const tok = await new Promise<{ tokenize(s: string): Token[] }>((ok, no) =>
    kuromoji.builder({ dicPath: new URL('../node_modules/kuromoji/dict', import.meta.url).pathname }).build((e, t) => (e ? no(e) : ok(t))));

  return raw => {
    const src = withCounts(raw);
    let plain = '';
    const marks = new Map<number, string>(); // 位置 → 插在那個字前面的符號
    const runs: { at: number; end: number; r: string; hand: boolean }[] = [];
    const mark = (s: string) => marks.set(plain.length, (marks.get(plain.length) ?? '') + s);
    for (const [, base, ruby, role, sign, ch] of src.matchAll(SRC)) {
      if (base) {
        // 「午後2時[にじ]」只管數字開始的部分；漢字連在一起時用 _ 隔開：小学生_一人[ひとり]
        const cut = /^[^0-9０-９]+(?=[0-9０-９])/.exec(base)?.[0].length ?? 0;
        plain += base.slice(0, cut);
        runs.push({ at: plain.length, end: plain.length + base.length - cut, r: ruby, hand: true });
        plain += base.slice(cut);
      }
      else if (role) mark(`^${role}`);
      else if (sign) mark(sign);
      else if (ch !== '_') plain += ch;
    }
    const unsure: string[] = [];
    // 「今開[あ]いて」會把今也蓋掉：字數比讀音多就是漏了 _
    for (const x of runs) if (/^[\p{Script=Han}々]+$/u.test(plain.slice(x.at, x.end)) && x.end - x.at > x.r.length) unsure.push(`${plain.slice(x.at, x.end)}[${x.r}]（前面的字要用 _ 隔開）`);
    const auto: [string, string][] = [];
    const covered = (a: number, b: number) => runs.some(x => x.hand && x.at < b && x.end > a);
    let at = 0;
    const tokens = tok.tokenize(plain);
    if (!src.includes('/')) {
      // 順序是：收尾的 } 和功能、分界、開頭的 {
      for (const c of chunker(tokens)) {
        const have = marks.get(c.at) ?? '';
        const close = have.replace(/\{/g, ''), open = have.includes('{') ? '{' : '';
        const last = c.at === plain.length;
        marks.set(c.at, `${close}${c.role && !close.includes('^') ? `^${c.role}` : ''}${last ? '' : '/'}${open}`);
      }
    }
    for (const t of tokens) {
      const s = t.surface_form, from = at;
      at += s.length;
      if (!BASE.test(s)) continue;
      const m = t.reading ? align(s, toHira(t.reading)) : null;
      let p = from;
      // 對不上的詞（字典沒有、數字、英文）：整段都要手寫
      const parts = m ? [...m.matchAll(/([^[\]]+?)\[([^\]]+)\]|([^[\]])/gu)] : [...s.matchAll(/([\p{Script=Han}々〆0-9０-９A-Za-z]+)()|([\s\S])/gu)];
      for (const [, base, ruby, other] of parts) {
        if (other) { p += other.length; continue; }
        const end = p + base.length;
        if (!covered(p, end)) {
          if (!ruby) unsure.push(base);
          else if ([...marks.keys()].some(k => k > p && k < end)) unsure.push(`${base}（中間有分界）`);
          else { const r = FIX[base]?.[ruby] ?? ruby; runs.push({ at: p, end, r, hand: false }); auto.push([base, r]); }
        }
        p = end;
      }
    }
    // 手寫的只蓋到一部分時，剩下的字也要有讀音
    for (let i = 0; i < plain.length; i++) if (BASE.test(plain[i]) && !runs.some(x => x.at <= i && i < x.end) && !unsure.some(u => plain.includes(u))) unsure.push(plain[i]);
    let out = '';
    for (let i = 0; i <= plain.length; i++) {
      out += marks.get(i) ?? '';
      if (i === plain.length) break;
      const run = runs.find(x => x.at === i);
      if (run) { out += `${plain.slice(i, run.end)}[${run.r}]`; i = run.end - 1; }
      else out += plain[i];
    }
    return { markup: out, unsure: [...new Set(unsure)], auto };
  };
}

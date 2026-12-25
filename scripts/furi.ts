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
/** 字典常讀錯、但看前後文就能確定的，先補上讀音。原稿已經寫了 [讀音] 的不動 */
const SEN: Record<string, string> = { '': '', 千: 'せん', 一千: 'いっせん', 二千: 'にせん', 四千: 'よんせん', 五千: 'ごせん', 七千: 'ななせん', 九千: 'きゅうせん' };
const COMMON: [RegExp, string | ((...m: string[]) => string)][] = [
  [/何(?=(?:です|でも|で[^、]|でし|の[^か]|とか))/gu, '何[なん]'],
  [/(?<=(?<!いつ)の)間(?=[、にはもずで])/gu, '間[あいだ]'],
  [/(?<![\p{Script=Han}])行(?=っ[てた])/gu, '行[い]'],
  [/何(?=と言|だと思)/gu, '何[なん]'],
  [/今日中(?!\[)/gu, '今日中[きょうじゅう]'],
  // 百、千 的連濁：字典一律唸成 はちひゃく、さんせん
  [/(?<![\p{Script=Han}\d])([一二四五七九]?千)?([三六八])百(?:(円)(?!\[)|(?![\[\p{Script=Han}]))/gu, (_: string, sen = '', n: string, yen = '') => `${sen}${n}百${yen}[${SEN[sen as string]}${{ 三: 'さんびゃく', 六: 'ろっぴゃく', 八: 'はっぴゃく' }[n]}${yen && 'えん'}]`],
  [/(?<![\p{Script=Han}\d])([三八])千(?:(円)(?!\[)|(?![\[\p{Script=Han}]))/gu, (_: string, n: string, yen = '') => `${n}千${yen}[${n === '三' ? 'さんぜん' : 'はっせん'}${yen && 'えん'}]`],
  [/旅行会社(?!\[)/gu, '旅行会社[りょこうがいしゃ]'],
  [/(?<=[一二三四五六七八九十]時)半(?!\[)/gu, '_半[はん]'],
  [/一回戦(?!\[)/gu, '一回戦[いっかいせん]'],
  // 以下是兩套字典都讀錯、逐句審稿時才找到的
  [/日本人(?!\[)/gu, '日本人[にほんじん]'],
  [/(一日|今夜|一晩|一年)中(?!\[)/gu, (_: string, a: string) => `${a}中[${{ 一日: 'いちにち', 今夜: 'こんや', 一晩: 'ひとばん', 一年: 'いちねん' }[a]}じゅう]`],
  [/(?<![一二三四五六七八九])([何百])([本匹杯])(?!\[)/gu, (_: string, n: string, c: string) => `${n}${c}[${n === '何' ? `なん${{ 本: 'ぼん', 匹: 'びき', 杯: 'ばい' }[c]}` : `ひゃっ${{ 本: 'ぽん', 匹: 'ぴき', 杯: 'ぱい' }[c]}`}]`],
  [/(?<=歩いて|およそ|あと|約|で)十分(?![\[\p{Script=Han}])/gu, '十分[じゅっぷん]'],
  [/(?<![一二三四五六七八九])十分(?=だけ|後|前|かか|ぐらい|くらい|ほど|程度)/gu, '十分[じゅっぷん]'],
  [/(?<=[雨雪]が)降(?=り)/gu, '降[ふ]'],
  [/(?<=お)降(?=りの)/gu, '降[お]'],
  [/(?<=お)入(?=り(?:いた|くだ|にな))/gu, '入[はい]'],
  [/(?<=[あこその]の|次の)角(?=[のをでに])/gu, '角[かど]'],
  [/(?<=[るたい])方(?=[はがも、])/gu, '方[かた]'],
  [/国(?=[にへ]帰)/gu, '国[くに]'],
  [/(?<!\p{Script=Han})出口(?!\[)/gu, '出口[でぐち]'],
  [/(?<=[日のい、。])船(?=[はがをにで])/gu, '_船[ふね]'],
];
const BASE = /[\p{Script=Han}々〆0-9０-９A-Za-z]/u;
/** ^功能 後面可以直接接下文：作るのに^目的手間が。長的先比，免得 主題 只比到 主 */
const SRC = new RegExp(`([\\p{Script=Han}々〆0-9０-９A-Za-z]+)\\[([^\\]]+)\\]|\\^(${[...ROLES].sort((a, b) => b.length - a.length).join('|')})|([/{}])|([\\s\\S])`, 'gu');

/** solid：句型卡。{…} 裡面是一個整體（に/対して 不拆），也不替它標助詞功能 */
export async function loadFuri(): Promise<(src: string, solid?: boolean) => Furi> {
  const require = createRequire(import.meta.url);
  const kuromoji = require('kuromoji') as { builder(o: { dicPath: string }): { build(f: (e: Error | null, t: { tokenize(s: string): Token[] }) => void): void } };
  const tok = await new Promise<{ tokenize(s: string): Token[] }>((ok, no) =>
    kuromoji.builder({ dicPath: new URL('../node_modules/kuromoji/dict', import.meta.url).pathname }).build((e, t) => (e ? no(e) : ok(t))));

  return (raw, solid = false) => {
    const src = withCounts(COMMON.reduce((x, [re, to]) => (typeof to === 'string' ? x.replace(re, to) : x.replace(re, to)), raw));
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
      const keys: [number, number][] = [];
      if (solid) { let a = -1; for (const [k, v] of [...marks].sort((x, y) => x[0] - y[0])) for (const ch of v) if (ch === '{') a = k; else if (ch === '}') keys.push([a, k]); }
      for (const c of chunker(tokens)) {
        if (keys.some(([a, b]) => c.at > a && c.at < b)) continue;
        if (keys.some(([, b]) => c.at === b || (c.at === b + 1 && /[、。]/.test(plain[b])))) c.role = undefined;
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

// npm run coverage：對照 content/scope/n3-grammar.tsv，算每個 N3 句型在教材裡出現幾次、有沒有專門教過。
// 加 --json 輸出成檔案給文件用；加一個檔名（一行多字的詞彙表）就順便算詞彙涵蓋率。
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { blindSpots, builtinCards, passages, allLines, passageLines } from '../src/data/content.ts';
import { plain } from '../src/core/ruby.ts';
import { readBatches } from './lib.ts';

export interface GrammarRow { name: string; from: string; zh: string; seen: number; taught: boolean; card: boolean }
const batches = readBatches().filter(b => !process.env.UNTIL || b.file <= process.env.UNTIL);
const cards = [...builtinCards, ...batches.flatMap(b => b.data.cards)].filter((c, i, a) => a.findIndex(x => x.id === c.id) === i);
const lines = [...new Set([...allLines(batches.flatMap(b => b.data.cards)), ...passageLines()].map(l => plain(l.jp)))];
const lessons = [...cards.map(c => `${c.common_trap}`), ...blindSpots.map(b => `${b.title} ${b.rule_zh}`)];

const rows: GrammarRow[] = readFileSync(new URL('../content/scope/n3-grammar.tsv', import.meta.url), 'utf8').split('\n')
  .filter(l => l && !l.startsWith('#')).map(l => {
    const [name, re, from, zh, key] = l.split('\t');
    const r = new RegExp(re, 'u');
    const seen = lines.filter(x => r.test(x)).length;
    const card = cards.some(c => (c.group as string) === 'grammar' && name.includes(c.kanji.replace(/^〜/, ''))) || cards.some(c => c.kanji === key);
    return { name, from, zh, seen, card, taught: card || lessons.some(t => t.includes(key)) };
  });
const n3 = rows.filter(r => r.from !== 'N4'), n4 = rows.filter(r => r.from === 'N4');
const grade = (r: GrammarRow) => (r.taught && r.seen >= 3 ? '夠' : r.taught || r.seen >= 3 ? '薄' : r.seen ? '只見過' : '沒有');
for (const [zh, set] of [['N3 句型', n3], ['N4 底子', n4]] as const) {
  const by: Partial<Record<ReturnType<typeof grade>, GrammarRow[]>> = {};
  for (const r of set) (by[grade(r)] ??= []).push(r);
  console.log(`${zh} ${set.length} 個：夠 ${by.夠?.length ?? 0}、薄 ${by.薄?.length ?? 0}、只見過 ${by.只見過?.length ?? 0}、沒有 ${by.沒有?.length ?? 0}`);
  for (const k of ['沒有', '只見過', '薄'] as const) if (by[k]) console.log(`  ${k}：${by[k].map(r => `${r.name}(${r.seen})`).join('、')}`);
}

const wordFile = process.argv.slice(2).find(a => !a.startsWith('--'));
let vocab: unknown;
if (wordFile) {
  const require = createRequire(import.meta.url);
  const kuromoji = require('kuromoji') as { builder(o: { dicPath: string }): { build(f: (e: Error | null, t: { tokenize(s: string): { basic_form: string; surface_form: string }[] }) => void): void } };
  const tok = await new Promise<{ tokenize(s: string): { basic_form: string; surface_form: string }[] }>((ok, no) => kuromoji.builder({ dicPath: new URL('../node_modules/kuromoji/dict', import.meta.url).pathname }).build((e, t) => (e ? no(e) : ok(t))));
  const met = new Set<string>();
  for (const l of lines) for (const t of tok.tokenize(l)) { met.add(t.basic_form); met.add(t.surface_form); }
  const text = lines.join('\n');
  let extra: { kanji: string; kana: string }[] = [];
  try { extra = JSON.parse(readFileSync(new URL('../src/data/words.json', import.meta.url), 'utf8')); } catch { /* 還沒有單字表 */ }
  const heads = new Set([...cards.flatMap(c => [c.kanji, c.kana]), ...passages.flatMap(p => p.words.flatMap(w => [w.kanji, w.kana])), ...extra.flatMap(w => [w.kanji, w.kana])]);
  const words = [...new Set(readFileSync(wordFile, 'utf8').split(/\s+/).filter(Boolean))];
  const head = words.filter(w => heads.has(w)), seen = words.filter(w => !heads.has(w) && (met.has(w) || (/\p{Script=Han}/u.test(w) && w.length > 1 && text.includes(w)))), none = words.filter(w => !head.includes(w) && !seen.includes(w));
  console.log(`詞彙 ${words.length} 個：有卡 ${head.length}（${Math.round(head.length / words.length * 100)}%）、例句裡出現過 ${seen.length}（${Math.round(seen.length / words.length * 100)}%）、完全沒有 ${none.length}（${Math.round(none.length / words.length * 100)}%）`);
  if (process.argv.includes('--list')) console.log(`完全沒有：${none.join(' ')}\n只在例句：${seen.join(' ')}`);
  vocab = { total: words.length, head: head.length, seen: seen.length, none: none.length };
}
if (process.argv.includes('--json')) writeFileSync(new URL('../.cache/coverage.json', import.meta.url), JSON.stringify({ rows, vocab }, null, 1));

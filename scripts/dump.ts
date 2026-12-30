// 把所有日文句輸出成 JSON，給 prosody.py 與讀音檢查用
import { writeFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { allLines, builtinCards, listenLines, passageLines, passages, quizLines, wordItems } from '../src/data/content.ts';
import { readBatches } from './lib.ts';
import { align, kana, parse, plain, speakText } from '../src/core/ruby.ts';
import { speakable } from '../src/core/prosody.ts';

/** key：音檔索引用的名字。男聲另外合成一份，名字前面加 ♂。listen：聽解的句子，只比對讀音，不存音高 */
const seen = new Map<string, { text: string; say: string; moras: string[]; chunks: number[]; key?: string; tone?: number; listen?: true }>();
const extra = readBatches().flatMap(b => b.data.cards);
// 單字也要：卡片正面和讀解生字會單獨播
const words = [...builtinCards, ...extra, ...passages.flatMap(p => p.words), ...wordItems].map(w => align(w.kanji, w.kana) ?? w.kana);
for (const jp of [...allLines(extra).map(l => l.jp), ...words]) {
  const chunks = parse(jp);
  const text = chunks.map(c => c.text).join('');
  if (!seen.has(text)) seen.set(text, { text, say: speakText(chunks), ...speakable(chunks) });
}
for (const n of ['いち。', 'に。', 'さん。', 'よん。']) seen.set(n, { text: n, say: n, ...speakable(parse(n)), listen: true });
for (const { jp, who } of listenLines()) {
  if (!jp) continue;
  const chunks = parse(jp), text = chunks.map(c => c.text).join('');
  const key = who === 'm' ? `♂${text}` : text;
  if (!seen.has(key)) seen.set(key, { text, say: speakText(chunks), ...speakable(chunks), listen: true, ...(who === 'm' ? { key, tone: -5 } : {}) });
}
const out = process.argv[2] ?? 'lines.json';
mkdirSync(dirname(out), { recursive: true });
// --marks：連考題也要，只寫「句子、標的讀音」，給 readings3.py 用另一套字典核對
if (process.argv.includes('--marks')) {
  const every = [...allLines(extra), ...listenLines(), ...quizLines(), ...passageLines()].map(l => l.jp).concat(words).filter(Boolean);
  const marks = new Map(every.map(jp => [plain(jp) + kana(jp), [plain(jp), kana(jp)]]));
  writeFileSync(out.replace(/[^/]+$/, 'marks.json'), JSON.stringify([...marks.values()]));
}
writeFileSync(out, JSON.stringify([...seen.values()]));
console.log(`${seen.size} 句（含 ${new Set(words).size} 個單字）`);

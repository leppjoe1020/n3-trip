// 把所有日文句輸出成 JSON，給 prosody.py 與讀音檢查用
import { writeFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { allLines } from '../src/data/content.ts';
import { readBatches } from './lib.ts';
import { parse, speakText } from '../src/core/ruby.ts';
import { speakable } from '../src/core/prosody.ts';

const seen = new Map<string, { text: string; say: string; moras: string[]; chunks: number[] }>();
for (const { jp } of allLines(readBatches().flatMap(b => b.data.cards))) {
  const chunks = parse(jp);
  const text = chunks.map(c => c.text).join('');
  if (!seen.has(text)) seen.set(text, { text, say: speakText(chunks), ...speakable(chunks) });
}
const out = process.argv[2] ?? 'lines.json';
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify([...seen.values()]));
console.log(`${seen.size} 句`);

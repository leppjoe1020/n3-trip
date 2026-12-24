// npm run add-batch -- drafts/b001.json：檢查 LLM 產出的一批卡，合格的收進 src/data/batches/。
// 不合格的另存一份，並印出可以直接貼回給 LLM 的修正提示。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { romaji, align } from '../src/core/ruby.ts';
import { checkBatch, type Issue } from '../src/core/validate.ts';
import { seedData } from '../src/data/seedData.ts';
import { TAGS, type CardBatch, type ContextCard } from '../src/data/types.ts';
import { BATCH_DIR, readBatches } from './lib.ts';

const file = process.argv.slice(2).find(a => !a.startsWith('--'));
if (!file || !existsSync(file)) {
  console.error('用法：npm run add-batch -- drafts/b001.json');
  process.exit(1);
}
/** LLM 常在 JSON 前後加說明或 ``` 圍欄，只取最外層的大括號 */
const raw = readFileSync(file, 'utf8');
const body = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
let data: CardBatch;
try {
  data = JSON.parse(body) as CardBatch;
} catch (e) {
  console.error(`JSON 解析失敗：${(e as Error).message}\n多半是輸出被截斷。請 LLM「從斷掉的那張卡繼續」，或改成一次 5 張。`);
  process.exit(1);
}
const name = (data.batch || basename(file, '.json')).replace(/[^a-z0-9-]/gi, '');
const target = new URL(`${name}.json`, BATCH_DIR);
const others = readBatches().filter(b => b.file !== `${name}.json`); // 重跑同一批時，不要和自己比
const existing: ContextCard[] = [...seedData.cards, ...others.flatMap(b => b.data.cards)];

// 能自動修的先修：前後空白、羅馬字（本來就由假名推導）
const auto: string[] = [];
const cards = (Array.isArray(data.cards) ? data.cards : []).map((c, i) => {
  if (typeof c !== 'object' || c === null) return c;
  const t = JSON.parse(JSON.stringify(c), (_, v) => (typeof v === 'string' ? v.trim() : v)) as ContextCard;
  const id = `${name}-${String(i + 1).padStart(2, '0')}`;
  if (t.id !== id) { auto.push(`${t.id ?? '（沒有 id）'} 改成 ${id}`); t.id = id; }
  const head = t.kanji && t.kana ? align(t.kanji, t.kana) : null;
  if (head && t.romaji !== romaji(head)) { auto.push(`${id} 羅馬字 ${t.romaji ?? '（空）'} 改成 ${romaji(head)}`); t.romaji = romaji(head); }
  return t;
});

const report = checkBatch({ schema: 2, batch: name, cards }, existing);
const owner = (i: Issue) => i.where.match(/^[a-z0-9-]+?-\d{2}/i)?.[0] ?? i.where;
const failed = new Set(report.errors.map(owner));
const dup = new Set(report.warnings.filter(i => i.msg.includes('已經收錄')).map(owner));
const good = cards.filter(c => c && !failed.has(c.id) && !dup.has(c.id));
const bad = cards.filter(c => c && failed.has(c.id));

for (const a of auto) console.log(`自動修正  ${a}`);
for (const i of report.issues) console.log(`${i.level === 'error' ? '退回' : '注意'}  ${i.where}  ${i.msg}`);
if (good.length) writeFileSync(target, `${JSON.stringify({ schema: 2, batch: name, cards: good }, null, 1)}\n`);

const all = [...existing, ...good];
const byTag = new Map<string, number>();
for (const c of all) byTag.set(c.grammar_tag, (byTag.get(c.grammar_tag) ?? 0) + 1);
console.log(`\n收進 ${good.length} 張，退回 ${bad.length} 張，重複略過 ${[...dup].filter(id => !failed.has(id)).length} 張。`);
console.log(`目前 ${all.length} 張卡，${all.length * 3} 句。離 500 句還差 ${Math.max(0, 500 - all.length * 3)} 句，約 ${Math.max(0, Math.ceil((500 - all.length * 3) / 30))} 批。`);
console.log(`最少的標籤：${(Object.keys(TAGS) as string[]).map(t => [t, byTag.get(t) ?? 0] as const).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([t, n]) => `${t} ${n}`).join('、')}`);

if (bad.length) {
  const out = file.replace(/(\.json)?$/, '.fix.txt');
  writeFileSync(out, `下面 ${bad.length} 張卡沒通過檢查。請只修正列出的問題，用同樣的 JSON 格式輸出這 ${bad.length} 張，不要動其他欄位，也不要加說明。

# 問題
${report.errors.map(i => `- ${i.where}：${i.msg}`).join('\n')}

# 原稿
${JSON.stringify({ schema: 2, batch: `${name}r`, cards: bad }, null, 1)}
`);
  console.log(`修正提示已存成 ${out}，貼回給 LLM，拿到新的 JSON 再跑一次 add-batch。`);
}
console.log('接著跑 npm run readings 核對讀音，再跑 npm run check。');
process.exitCode = good.length ? 0 : 1;

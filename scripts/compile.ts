// npm run compile：把 content/ 裡好寫的純文字稿，轉成網站用的 JSON。
//   content/cards/b002.txt      → src/data/batches/b002.json
//   content/reading/*.txt       → src/data/passages.json
//   content/words/*.txt         → src/data/words.json
//   content/listening/*.txt     → src/data/listening.json
//   content/exam/*.txt          → src/data/quiz.json
// 讀音自動標；字典讀錯的字，在稿子裡直接寫 漢字[かな]。羅馬字由假名推導，不用寫。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { align, romaji } from '../src/core/ruby.ts';
import type { ContextCard, ListenItem, Passage, PassageLine, QuizItem, ReadingQuestion, WordItem } from '../src/data/types.ts';
import { loadFuri } from './furi.ts';

const furi = await loadFuri();
const problems: string[] = [];
const words = new Map<string, Set<string>>();
const jp = (src: string, where: string, solid = false) => {
  const r = furi(src.trim(), solid);
  if (r.unsure.length) problems.push(`${where}  要手寫讀音：${r.unsure.join('、')}  ← ${src}`);
  for (const [w, k] of r.auto) words.set(w, (words.get(w) ?? new Set()).add(k));
  return r.markup.replace(/あの\/う(?=[、。])/g, 'あのう'); // 字典把 あのう 切成 あの＋う
};
const files = (dir: string) => readdirSync(new URL(`../content/${dir}/`, import.meta.url)).filter(f => f.endsWith('.txt')).sort()
  .map(f => ({ name: f.replace(/\.txt$/, ''), text: readFileSync(new URL(`../content/${dir}/${f}`, import.meta.url), 'utf8') }));
/** 「日文|中文」。中文不會用到 |，所以從最後一個切 */
const pair = (s: string, where: string): [string, string] => {
  const i = s.lastIndexOf('|');
  if (i < 0) { problems.push(`${where}  少了中文：${s}`); return [s, '']; }
  return [s.slice(0, i).trim(), s.slice(i + 1).trim()];
};

/* ── 語境卡 ──
   > 字 假名 group 標籤 級數 中文
   T 課本句|中文
   A 動漫句|中文
   S 旅行句|中文
   ! 常見誤區 */
let total = 0;
for (const { name, text } of files('cards')) {
  const cards: ContextCard[] = [];
  let c: ContextCard | null = null;
  for (const line of text.split('\n')) {
    const body = line.slice(2).trim();
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('> ')) {
      const m = /^(\S+) (\S+) (\S+) (\S+) (N[345]) (.+)$/.exec(body);
      if (!m) { problems.push(`${name}  標題行格式不對：${line}`); c = null; continue; }
      const [, kanji, kana, group, tag, level, zh] = m;
      const id = `${name}-${String(cards.length + 1).padStart(2, '0')}`;
      const head = align(kanji, kana);
      if (!head) problems.push(`${id}  漢字和假名對不上：${kanji}／${kana}`);
      c = { id, group, kanji, kana, romaji: romaji(head ?? kana), meaning_zh: zh, grammar_tag: tag, jlpt_level: level, common_trap: '' } as unknown as ContextCard;
      cards.push(c);
      continue;
    }
    if (!c) { problems.push(`${name}  不知道屬於哪張卡：${line}`); continue; }
    if (line.startsWith('! ')) { c.common_trap = body; continue; }
    const key = ({ T: 'textbook_example', A: 'anime_casual_example', S: 'solo_travel_example' } as const)[line[0] as 'T'];
    if (!key || line[1] !== ' ') { problems.push(`${c.id}  看不懂這一行：${line}`); continue; }
    const [a, zh] = pair(body, c.id);
    c[key] = { jp: jp(a, `${c.id} ${line[0]}`, c.group === 'grammar'), zh };
  }
  const order = ['id', 'group', 'kanji', 'kana', 'romaji', 'meaning_zh', 'textbook_example', 'anime_casual_example', 'solo_travel_example', 'grammar_tag', 'jlpt_level', 'common_trap'] as const;
  writeFileSync(new URL(`../src/data/batches/${name}.json`, import.meta.url), `${JSON.stringify({ schema: 2, batch: name, cards: cards.map(x => Object.fromEntries(order.map(k => [k, x[k]]))) }, null, 1)}\n`);
  total += cards.length;
  console.log(`${name}  ${cards.length} 張`);
}

/* ── 讀解 ──
   == r01 short 90 標題日文|中文|地點
   @ notice 發布者|中文                 一份文件開始（notice、coupon、menu、mail、chat、table、guide）
   h／p／l／n／s／t 內容 #1|中文         標題、段落、條列、※、署名、表格列（欄用 ; 分）。#1 表示第 1 題的關鍵句
   Q 考點|問題日文|中文
   + 選項|為什麼對
   - 陷阱|選項|為什麼錯
   W 字 假名 中文                        生字 */
const passages: Passage[] = [];
for (const { text } of files('reading')) {
  let p: Passage | null = null, q: ReadingQuestion | null = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const sign = line[0], body = line.slice(2).trim(), at = p?.id ?? '?';
    if (line.startsWith('== ')) {
      const m = /^(\S+) (short|compare|search|mid|long)(?:@(m[123]))? (\d+) (.+)\|(.+)\|(.+)$/.exec(line.slice(3).trim());
      if (!m) { problems.push(`讀解標題行格式不對：${line}`); p = null; continue; }
      p = { id: m[1], kind: m[2] as Passage['kind'], ...(m[3] ? { use: m[3] as Passage['use'] } : {}), seconds: Number(m[4]), title: jp(m[5], m[1]), title_zh: m[6].trim(), place_zh: m[7].trim(), docs: [], questions: [], words: [] };
      q = null;
      passages.push(p);
      continue;
    }
    if (!p) { problems.push(`不知道屬於哪一篇：${line}`); continue; }
    if (sign === '@') {
      const m = /^(\S+) (.+)\|(.+)$/.exec(body);
      if (!m) { problems.push(`${at}  文件行格式不對：${line}`); continue; }
      p.docs.push({ style: m[1] as Passage['docs'][number]['style'], from: jp(m[2], at), from_zh: m[3].trim(), lines: [] });
    } else if ('hplnst'.includes(sign) && line[1] === ' ') {
      const doc = p.docs.at(-1);
      if (!doc) { problems.push(`${at}  內容前面少了 @`); continue; }
      const [a0, zh] = pair(body, at);
      const ev = /\s#([\d,]+)$/.exec(a0);
      const a = ev ? a0.slice(0, ev.index) : a0;
      const id = `${'abc'[p.docs.length - 1]}${doc.lines.length + 1}`;
      const l: PassageLine = { id, kind: sign as PassageLine['kind'], jp: sign === 't' ? a.split(';').map(x => jp(x, `${at} ${id}`)) : [jp(a, `${at} ${id}`)], zh };
      if (ev) l.keys = ev[1].split(',').map(Number);
      doc.lines.push(l);
    } else if (sign === 'Q') {
      const [skill, ask, zh] = body.split('|').map(x => x.trim());
      q = { id: `${p.id}-${p.questions.length + 1}`, skill, ask: jp(ask, `${at} Q`), zh, options: [] };
      p.questions.push(q);
    } else if (sign === '+' && q) {
      const [t, why] = body.split('|').map(x => x.trim());
      q.options.push({ text: jp(t, q.id), ok: true, why });
    } else if (sign === '-' && q) {
      const [trap, t, why] = body.split('|').map(x => x.trim());
      q.options.push({ text: jp(t, q.id), ok: false, trap: trap as ReadingQuestion['options'][number]['trap'], why });
    } else if (sign === 'W') {
      const m = /^(\S+) (\S+) (.+)$/.exec(body);
      if (!m) { problems.push(`${at}  生字行格式不對：${line}`); continue; }
      p.words.push({ kanji: m[1], kana: m[2], zh: m[3] });
    } else problems.push(`${at}  看不懂這一行：${line}`);
  }
}
passages.sort((a, b) => a.id.localeCompare(b.id));
// 稿子裡正解都寫在第一個。這裡把它搬到四個位置之一，順序固定、每個位置出現次數差不多
const SPOT = [2, 0, 3, 1, 1, 3, 0, 2, 3, 2, 1, 0, 0, 1, 2, 3];
passages.flatMap(p => p.questions).forEach((q, i) => {
  const right = q.options.findIndex(o => o.ok);
  if (right < 0) return;
  const [o] = q.options.splice(right, 1);
  q.options.splice(SPOT[i % SPOT.length], 0, o);
});
writeFileSync(new URL('../src/data/passages.json', import.meta.url), `${JSON.stringify(passages, null, 1)}\n`);
console.log(`語境卡 ${total} 張，讀解 ${passages.length} 篇、${passages.reduce((n, x) => n + x.questions.length, 0)} 題`);

/* ── 單字 ──
   漢字 假名 中文|例句（{…} 標出這個字）|中文 */
const list: WordItem[] = [];
for (const { name, text } of files('words')) for (const line of text.split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const m = /^(\S+) (\S+) ([^|]+)\|([^|]+)\|([^|]+)$/.exec(line);
  if (!m) { problems.push(`${name}  單字行格式不對：${line}`); continue; }
  list.push({ kanji: m[1], kana: m[2], zh: m[3].trim(), jp: jp(m[4], `${name} ${m[1]}`), jz: m[5].trim() });
}
writeFileSync(new URL('../src/data/words.json', import.meta.url), `${JSON.stringify(list, null, 1)}\n`);
console.log(`單字 ${list.length} 個`);

/* ── 聽解 ──
   == lt01 task p 場景中文          代號、題型、用在哪（p 平常、m1–m3 模擬考）
   N 旁白|中文                      task 和 point 的最後一句就是問題
   M 男生的話|中文　F 女生的話|中文
   Q 聽完才問的問題|中文            只有 gist 需要
   + 正解|為什麼對
   - 陷阱|選項|為什麼錯
   K 怎麼聽 */
const listening: ListenItem[] = [];
for (const { text } of files('listening')) {
  let x: ListenItem | null = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const sign = line[0], body = line.slice(2).trim(), at = x?.id ?? '?';
    if (line.startsWith('== ')) {
      const m = /^(\S+) (task|point|gist|say|reply) (p|m[123]) (.+)$/.exec(body.replace(/^= /, '').trim());
      if (!m) { problems.push(`聽解標題行格式不對：${line}`); x = null; continue; }
      x = { id: m[1], type: m[2] as ListenItem['type'], use: m[3] as ListenItem['use'], place_zh: m[4], intro: { jp: '', zh: '' }, lines: [], ask: null, options: [] };
      listening.push(x);
      continue;
    }
    if (!x) { problems.push(`不知道屬於哪一題：${line}`); continue; }
    if (sign === 'N') {
      const [a, zh] = pair(body, at);
      if (x.type === 'task' || x.type === 'point') {
        // 旁白的最後一句是問題，拆開才能在對話後再問一次
        const js = a.match(/[^。]+。/g) ?? [a], zs = zh.match(/[^。？]+[。？]/g) ?? [zh];
        x.intro = { jp: jp(js.slice(0, -1).join(''), at), zh: zs.slice(0, -1).join('') };
        x.ask = { jp: jp(js.at(-1)!, at), zh: zs.at(-1)! };
      } else x.intro = { jp: jp(a, at), zh };
    } else if (sign === 'M' || sign === 'F') {
      const [a, zh] = pair(body, at);
      x.lines.push({ who: sign, jp: jp(a, at), zh });
    } else if (sign === 'Q') {
      const [a, zh] = pair(body, at);
      x.ask = { jp: jp(a, at), zh };
    } else if (sign === '+') {
      const [t, why] = body.split('|').map(s => s.trim());
      x.options.push({ text: jp(t, at), ok: true, why });
    } else if (sign === '-') {
      const [trap, t, why] = body.split('|').map(s => s.trim());
      x.options.push({ text: jp(t, at), ok: false, trap: trap as ReadingQuestion['options'][number]['trap'], why });
    } else if (sign === 'K') x.tip = body;
    else problems.push(`${at}  看不懂這一行：${line}`);
  }
}
listening.forEach((x, i) => {
  const right = x.options.findIndex(o => o.ok);
  if (right < 0) return;
  const [o] = x.options.splice(right, 1);
  x.options.splice(SPOT[(i * 5 + 3) % SPOT.length] % (x.options.length + 1), 0, o);
});
writeFileSync(new URL('../src/data/listening.json', import.meta.url), `${JSON.stringify(listening, null, 1)}\n`);
console.log(`聽解 ${listening.length} 題`);

/* ── 考題 ──
   == a01 yomi m1
   J 題目|中文          要考的字用 {…}，空格寫（　）；yoho 寫那個詞
   + 正解　- 其他選項
   O a / b / c / d      narabe：正確順序；S 3：★ 在第幾格
   P 文章（1）|中文     bunsho：一行一段；接著每個空格一組 Q、選項、K
   K 解析 */
const quiz: QuizItem[] = [];
for (const { text } of files('exam')) {
  let x: QuizItem | null = null, group: { id: string; type: QuizItem['type']; use: QuizItem['use']; passage: { jp: string; zh: string }[] } | null = null;
  const blank = (): QuizItem => ({ id: group!.id, type: group!.type, use: group!.use, jp: '', zh: '', options: [], why: '' });
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const sign = line[0], body = line.slice(2).trim(), at = x?.id ?? group?.id ?? '?';
    if (line.startsWith('== ')) {
      const m = /^(\S+) (yomi|hyoki|bunmyaku|iikae|yoho|bunpo|narabe|bunsho) (p|m[123])$/.exec(line.slice(3).trim());
      if (!m) { problems.push(`考題標題行格式不對：${line}`); x = null; group = null; continue; }
      group = { id: m[1], type: m[2] as QuizItem['type'], use: m[3] as QuizItem['use'], passage: [] };
      x = null;
      if (group.type !== 'bunsho') { x = blank(); quiz.push(x); }
      continue;
    }
    if (!group) { problems.push(`不知道屬於哪一題：${line}`); continue; }
    const raw = group.type === 'yomi' || group.type === 'hyoki'; // 選項就是在考讀音或寫法，不能標讀音
    if (sign === 'P') { const [a, zh] = pair(body, at); group.passage.push({ jp: jp(a, at), zh }); continue; }
    if (sign === 'Q' && group.type === 'bunsho') { x = { ...blank(), id: `${group.id}-${body}`, passage: group.passage, blank: Number(body) }; quiz.push(x); continue; }
    if (!x) { problems.push(`${at}  看不懂這一行：${line}`); continue; }
    if (sign === 'J') { const [a, zh] = pair(body, at); x.jp = jp(a, at, raw); x.zh = zh; } // 要考的字不拆開
    else if (sign === '+' || sign === '-') x.options.push({ text: raw ? body : jp(body, at), ok: sign === '+' });
    else if (sign === 'O') x.order = body.split('/').map(t => jp(t, at));
    else if (sign === 'S') { x.star = Number(body); x.options = x.order!.map((t, i) => ({ text: t, ok: i === x!.star! - 1 })); }
    else if (sign === 'K') x.why = body;
    else problems.push(`${at}  看不懂這一行：${line}`);
  }
}
quiz.forEach((x, i) => {
  const right = x.options.findIndex(o => o.ok);
  if (right < 0) return;
  const [o] = x.options.splice(right, 1);
  // 重組題的另外三塊也要打散，不然會照順序排
  if (x.type === 'narabe') x.options.reverse();
  x.options.splice(SPOT[(i * 7 + 2) % SPOT.length], 0, o);
});
writeFileSync(new URL('../src/data/quiz.json', import.meta.url), `${JSON.stringify(quiz, null, 1)}\n`);
console.log(`考題 ${quiz.length} 題`);

/** 一個字在不同句子讀法不同，或本來就容易讀錯，列出來看一眼 */
const RISKY = /^(何|方|人|間|家|私|後|前|中|外|上|下|表|角|米|他|側|日|生|空|開|入|辛|止|降|今日|明日|昨日|一日|十分|人気|大人|一人|二人|二|一|三|皆|汚|怒|抱|注|被|臭|温|冷|覚|触|退|避|描|弾|頭|体|足|金|内|市場|色|音|声|品|物|者|手|目|口|店|席|駅|客|本|冊|分|時|月|年|円|番|号|階|度|回|枚|名|様|側)$/;
if (process.argv.includes('--review')) {
  console.log([...words].filter(([w, k]) => k.size > 1 || RISKY.test(w)).map(([w, k]) => `${w}=${[...k].join('/')}`).join('  '));
}
for (const x of problems) console.log(`問題  ${x}`);
process.exitCode = problems.length ? 1 : 0;

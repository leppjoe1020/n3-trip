// npm run readings：用 kuromoji（IPADIC）核對每一句的讀音，不需要 Python。
// 字典常把 入れる 讀成いれる、開いて 讀成ひらいて，所以人工確認過的句子記在 readings.ok.json。
// 確認資料沒錯之後，用 npm run readings -- --accept 把目前剩下的都記進去。
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chunkMoras } from '../src/core/prosody.ts';
import { PUNCT, parse, toHira, type Chunk } from '../src/core/ruby.ts';
import { allLines, listenLines, passageLines, quizLines } from '../src/data/content.ts';
import { readBatches } from './lib.ts';

interface Token { surface_form: string; pos: string; reading?: string; pronunciation?: string }
const require = createRequire(import.meta.url);
const kuromoji = require('kuromoji') as { builder(o: { dicPath: string }): { build(f: (e: Error | null, t: { tokenize(s: string): Token[] }) => void): void } };

const VOWEL: Record<string, string> = {};
for (const [row, v] of [['あかさたなはまやらわがざだばぱゃゎ', 'あ'], ['いきしちにひみりぎじぢびぴ', 'い'], ['うくすつぬふむゆるぐずづぶぷゅゔ', 'う'], ['えけせてねへめれげぜでべぺぇ', 'え'], ['おこそとのほもよろをごぞどぼぽょ', 'お']])
  for (const c of row) VOWEL[c] = v;
/** 只比「聽起來」一樣不一樣：長音、づ／ず、助詞は／を／へ 統一 */
const norm = (s: string) => {
  let out = '';
  for (let c of toHira(s).replace(PUNCT, '')) {
    c = ({ を: 'お', づ: 'ず', ぢ: 'じ' } as Record<string, string>)[c] ?? c;
    const p = VOWEL[out.at(-1) ?? ''];
    if (c === 'ー') c = p ?? c;
    if (c === 'う' && p === 'お') c = 'お';
    if (c === 'い' && p === 'え') c = 'え';
    out += c;
  }
  return out;
};

/** 字典不會唸數字。含數字的詞當成萬用字元，只比其他部分 */
const sameButDigits = (chunks: Chunk[], dict: string) => {
  if (!chunks.some(c => c.toks.some(t => t.r && /[0-9A-Za-z]/.test(t.t)))) return false;
  const body = chunks.map(c => c.toks.map(t => (t.r && /[0-9A-Za-z]/.test(t.t) ? '\u0000' : (t.r ?? t.t))).join('')).join('').split('\u0000');
  // 助詞 は、へ 的唸法由 chunkMoras 處理，這裡兩種都放行
  const lit = (s: string) => norm(s).replace(/[はわ]/g, '[はわ]').replace(/[へえ]/g, '[へえ]');
  return new RegExp(`^${body.map(lit).join('.*')}$`, 'u').test(dict);
};

const OK_FILE = new URL('./readings.ok.json', import.meta.url);
const ok: Record<string, string> = existsSync(OK_FILE) ? JSON.parse(readFileSync(OK_FILE, 'utf8')) : {};
const accept = process.argv.includes('--accept');

kuromoji.builder({ dicPath: new URL('../node_modules/kuromoji/dict', import.meta.url).pathname }).build((err, tok) => {
  if (err) throw err;
  const seen = new Set<string>();
  const bad: { id: string; text: string; ours: string; dict: string }[] = [];
  const fresh: Record<string, string> = {};
  for (const l of [...allLines(readBatches().flatMap(b => b.data.cards)), ...passageLines(), ...listenLines(), ...quizLines()]) {
    const chunks = parse(l.jp);
    const text = chunks.map(c => c.text).join('');
    if (seen.has(text)) continue;
    seen.add(text);
    const ours = chunks.map(c => chunkMoras(c).join('')).join('');
    const dict = tok.tokenize(text).map(t => (t.pos === '記号' ? '' : (t.pronunciation ?? t.reading ?? t.surface_form))).join('');
    if (norm(ours) === norm(dict) || sameButDigits(chunks, norm(dict))) continue;
    if (ok[text] === ours) { fresh[text] = ours; continue; } // 確認過，而且讀音沒被改過
    if (accept) fresh[text] = ours;
    else bad.push({ id: l.id, text, ours, dict: toHira(dict) });
  }
  if (accept) writeFileSync(OK_FILE, `${JSON.stringify(Object.fromEntries(Object.entries(fresh).sort()), null, 1)}\n`);
  for (const b of bad) console.log(`${b.id}  ${b.text}\n    資料  ${b.ours}\n    字典  ${b.dict}`);
  console.log(`${seen.size} 句，和字典一致 ${seen.size - Object.keys(fresh).length - bad.length}，人工確認過 ${Object.keys(fresh).length}，待確認 ${bad.length}`);
  process.exitCode = bad.length ? 1 : 0;
});

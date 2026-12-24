// npm run next-batch：產生下一批的提示詞，貼給任何一個 LLM 就好。
//   npm run next-batch                 下一批 10 個字，印在畫面上
//   npm run next-batch -- 10 > p.txt   存成檔案
//   npm run next-batch -- --review drafts/b002.json   產生審稿提示詞，貼給另一個模型
import { readFileSync } from 'node:fs';
import { seedData } from '../src/data/seedData.ts';
import { ROLES, TAGS, type CardBatch, type ContextCard, type GrammarTag } from '../src/data/types.ts';
import { plain } from '../src/core/ruby.ts';
import { readBatches } from './lib.ts';

const args = process.argv.slice(2);
const review = args.indexOf('--review');

if (review >= 0) {
  const data = JSON.parse(readFileSync(args[review + 1], 'utf8')) as CardBatch;
  console.log(`你是日語母語的校對，同時熟悉台灣繁體中文。下面 ${data.cards.length} 張卡是給台灣人準備 N3 用的。請逐句檢查，只回報問題，不要重寫沒問題的句子。

檢查四件事：
1. 日文自然嗎？母語者在那個場合真的會這樣說嗎？
2. 語氣對不對：課本句是です・ます，動漫句是朋友或角色口氣，旅行句對店員說剛剛好。
3. 中文翻譯有沒有漏掉或多出意思，用詞是不是台灣習慣的。
4. 常見誤區說的文法是對的嗎？舉的反例真的不能說嗎？

用表格回答：卡號｜哪一句｜問題｜建議改成。全部沒問題就只回「沒問題」。

${data.cards.map(c => `【${c.id}】${c.kanji}（${c.kana}）${c.meaning_zh}
課本：${plain(c.textbook_example.jp)}／${c.textbook_example.zh}
動漫：${plain(c.anime_casual_example.jp)}／${c.anime_casual_example.zh}
旅行：${plain(c.solo_travel_example.jp)}／${c.solo_travel_example.zh}
誤區：${c.common_trap}`).join('\n\n')}`);
  process.exit(0);
}

const size = Number(args.find(a => /^\d+$/.test(a)) ?? 10);
const batches = readBatches();
const cards: ContextCard[] = [...seedData.cards, ...batches.flatMap(b => b.data.cards)];
const have = new Set(cards.map(c => c.kanji));
const words = readFileSync(new URL('./backlog.tsv', import.meta.url), 'utf8')
  .split('\n')
  .filter(l => l && !l.startsWith('#'))
  .map(l => l.split('\t'))
  .filter(([w]) => !have.has(w))
  .slice(0, size);
if (!words.length) {
  console.error('候補字用完了。到 scripts/backlog.tsv 補新的字再執行一次。');
  process.exit(1);
}
const name = `b${String(batches.length + 1).padStart(3, '0')}`;
const pick = (id: string) => JSON.stringify(seedData.cards.find(c => c.id === id), null, 1);

console.log(`你是對外日語教學設計師。請為準備 JLPT N3 的台灣學習者寫 ${words.length} 張語境卡，只輸出一個 JSON，不要加任何說明。

# 要寫的字（字、讀音、group、建議的 grammar_tag，照順序各寫一張）
${words.map(([w, k, g, t], i) => `${i + 1}. ${w}（${k}）${g} ${t}`).join('\n')}

# 每張卡的三個例句
- textbook_example：課本、考卷會出現的です・ます句。
- anime_casual_example：自己創作的角色口氣短句，不要引用真實作品的台詞、角色名或作品名。
- solo_travel_example：一個人在日本旅行時真的會說，或會從店員、廣播聽到的句子。
- 每句 8 到 26 拍。除了主題字，其他用詞不超過 N4，一句最多一個 N3 文法。
- 三句要示範同一個 grammar_tag 的用法，而且主題字一定要出現，讀音要和卡片的 kana 相同。
- common_trap 寫 1 到 2 句，40 到 80 字：中文母語者最容易搞錯哪裡、正確說法是什麼。和中文意思不同的漢字，一定要點出來。
- 中文一律用台灣慣用的繁體字。拿不準的說法就換一句，不要硬寫。

# 日文句的標記寫法（全部寫在同一行，程式會自動推導假名、羅馬字、詞塊）
- 每一串漢字、阿拉伯數字、英文字母後面都要加 [讀音]，讀音只能用假名：財布[さいふ]、落[お]とす、3時[さんじ]。
- 送假名不放進括號裡：間[ま]に合[あ]う，不是 間に合[まにあ]う。
- 詞塊之間用 / 分開。一塊大約是「名詞＋助詞」或「動詞整串」。
- 這句的重點句型用 {…} 包起來，每句剛好一處，要包含主題字的變化部分。
- 詞塊結尾是助詞時，在 / 前面用 ^功能 標出作用，只能從這些選：${ROLES.join('、')}。不確定就不要標。
- 例：財布[さいふ]を^受詞/{落[お]としてしまった}んですが…^前言

# 欄位
id 寫 "${name}-01" 起的流水號。group 是 verb、keigo、kanji 之一。jlpt_level 是 N5、N4、N3 之一，依坊間教材慣例。romaji 用平文式加長音符號（ō、ū）。
grammar_tag 只能用：${(Object.keys(TAGS) as GrammarTag[]).map(t => `${t}（${TAGS[t].zh}）`).join('、')}。

# 格式範例（這兩張已經收錄，不要重寫）
{"schema":2,"batch":"${name}","cards":[
${pick('c04')},
${pick('c52')}
]}

# 交稿前自己檢查
1. JSON 能不能解析，${words.length} 張都在，12 個欄位都有。
2. 每一串漢字後面都有 [讀音]。
3. 三個例句唸出來，日本人會不會覺得怪。`);

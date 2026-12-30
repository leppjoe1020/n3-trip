// 內容檢查。命令列（npm run validate）、單元測試、App 內匯入都用同一份規則。
import { ROLES, TAGS, TRAPS, type CardBatch, type ContextCard, type Passage, type SeedData, type ListenItem, type Markup, type QuizItem, type WordItem } from '../data/types.ts';
import { evidence, lineOfWord, linesOf } from './reading.ts';
import { align, missingReading, parse, plain, romaji, toHira } from './ruby.ts';
import { diff } from './text.ts';
import { TAG_TRACE, showsTag } from './trace.ts';

export interface Issue {
  level: 'error' | 'warn';
  where: string;
  msg: string;
}

const CARD_KEYS = [
  'id', 'group', 'kanji', 'kana', 'romaji', 'meaning_zh', 'textbook_example', 'anime_casual_example', 'solo_travel_example',
  'grammar_tag', 'jlpt_level', 'common_trap',
] as const;
const EXAMPLES = ['textbook_example', 'anime_casual_example', 'solo_travel_example'] as const;
const PLACEHOLDER = /TODO|TBD|待補|xxx|lorem|（略）|\(略\)|^[\s.…。、-]*略?[\s.…。、-]*$/i;
/** 只在簡體出現、繁體和日文都不用的字 */
const SIMPLIFIED = /[们这说时对边发书车马门问见开关买卖东为过还让请谢电话语读听觉务员钱铁长张应该试记词译错样从现场网页点击认识钟头给别]/gu;

const looseRomaji = (s: string) => s.toLowerCase().normalize('NFC').replace(/[\s'’\-]/g, '');

export class Report {
  issues: Issue[] = [];
  error(where: string, msg: string) { this.issues.push({ level: 'error', where, msg }); }
  warn(where: string, msg: string) { this.issues.push({ level: 'warn', where, msg }); }
  get errors() { return this.issues.filter(i => i.level === 'error'); }
  get warnings() { return this.issues.filter(i => i.level === 'warn'); }
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** 一句標記：每個漢字都有讀音、讀音只含假名、助詞功能名稱正確、括號成對 */
export function checkMarkup(src: unknown, where: string, r: Report, needKey = false): src is Markup {
  if (!isText(src)) { r.error(where, '沒有日文句子'); return false; }
  if (PLACEHOLDER.test(src)) r.error(where, `像是占位文字：${src}`);
  for (const [a, b] of ['[]', '{}']) if (src.split(a).length !== src.split(b).length) r.error(where, `${a} ${b} 沒有成對`);
  const miss = missingReading(src);
  if (miss.length) r.error(where, `缺讀音：${miss.join('、')}`);
  const chunks = parse(src);
  for (const c of chunks) {
    if (c.role && !(ROLES as readonly string[]).includes(c.role)) r.error(where, `沒有「${c.role}」這種助詞功能`);
    for (const t of c.toks) if (t.r !== undefined && !/^[ぁ-ゖァ-ヶー]+$/.test(t.r)) r.error(where, `讀音只能寫假名：${t.t}[${t.r}]`);
  }
  if (/[\^{}[\]]/.test(plain(src))) r.error(where, '標記寫法有誤，解析後還留著符號');
  if (needKey && !chunks.some(c => c.key)) r.error(where, '沒有用 {…} 標出重點');
  return true;
}

function checkZh(v: unknown, where: string, r: Report) {
  if (!isText(v)) return r.error(where, '沒有中文說明');
  if (PLACEHOLDER.test(v)) r.error(where, `像是占位文字：${v}`);
  const bad = v.match(SIMPLIFIED);
  if (bad) r.error(where, `有簡體字：${[...new Set(bad)].join('')}`);
}

/** 標題字裡的漢字 → 讀音。来る 的讀音會隨活用改變，不比 */
const headTokens = (c: ContextCard) => {
  const m = align(c.kanji, c.kana);
  return m === null ? null : parse(m).flatMap(x => x.toks).filter(t => t.r !== undefined && t.t !== '来');
};

/** 句型卡：口語縮約、活用後長得不一樣，也算有出現 */
const GRAMMAR_FORMS: Record<string, RegExp> = {
  ために: /ため/, ばかり: /ばか|ばっか/, からといって: /からといって|からって/, ようとする: /[うよこそとのぼもろごお]うと(し|す)/, ふりをする: /ふり(を)?(し|す)/, ということだ: /とのこと|ということ|ってこと/,
  べきだ: /べき/, わけだ: /わけ/, ものだ: /もの|もん/, ことだ: /ことだ|ことです/, きれない: /[きりしみいちえけせてべめれ]き(れ|っ)|切れ/, かけ: /かけ/, がち: /がち/, っぽい: /っぽ/, 向け: /向け/, てたまらない: /[てで](たま[らりん]|仕方|しかた|しょうが)/,
  ずにはいられない: /ずにはいられ/, てもかまわない: /[てで]もかま[わい]/, ような気がする: /ような気が/, つつある: /つつあ/, おそれがある: /おそれがあ/, ことになっている: /ことになって/, ことがある: /こと(が|も|くらい)あ/, に違いない: /に違い(な|あ)/, に決まっている: /に決まって/, とは限らない: /とは限/, しかない: /しか(な|あ)/, ことはない: /ことはな|ことはあ/, ないことはない: /ないことはな/,
  がたい: /がた[いく]/, としたら: /としたら/, 一方だ: /一方/, てほしい: /[てで]ほし/, たがる: /たが/, なんて: /なんて|なんか/, だって: /だって|って/, とおり: /とおり|どおり/, にくい: /にく/, かける: /かけ/, はずがない: /はず[がは]?(ない|ねえ|ありません)/,
  'どんなに〜ても': /(どんなに|いくら).*[てで]も/, 'ほど〜はない': /ほど.*は(ない|いない|いねえ|ありません)/, くらいだ: /くらい(だ|です|でした)/, 'くらい〜はない': /[くぐ]らい.*は(ない|いない|いねえ|ありません)/, ようなら: /よう(なら|でしたら)/, てからでないと: /[てで]から(でないと|じゃねえと)/, をきっかけに: /きっかけ/, ところだった: /ところ(だった|でした)/,
  ように言う: /ように(言|頼|伝)/, させてください: /[さら]せて(ください|くれ|いただけ)/, てしかたがない: /[てで](しかた|しょうが)/, ようと思う: /[うよこそとのぼもろごお]うと思/,
};
const showsGrammar = (head: string, text: string) => GRAMMAR_FORMS[head]?.test(text) ?? head.split('〜').filter(Boolean).every(x => text.includes(x));

export function checkCard(x: unknown, r: Report, at = '?') {
  const c = x as ContextCard;
  const id = isText(c?.id) ? c.id : at;
  if (typeof x !== 'object' || x === null) return r.error(at, '不是物件');
  for (const k of CARD_KEYS) if (c[k] === undefined || c[k] === null || (c[k] as unknown) === '') r.error(id, `缺欄位 ${k}`);
  for (const k of Object.keys(c)) if (!(CARD_KEYS as readonly string[]).includes(k)) r.warn(id, `多了欄位 ${k}，不會用到`);
  if (r.errors.some(e => e.where === id && e.msg.startsWith('缺欄位'))) return;

  if (!/^[a-z0-9-]+$/i.test(c.id)) r.error(id, 'id 只能用英數字和 -');
  if (!['verb', 'keigo', 'kanji', 'adverb', 'adj', 'grammar'].includes(c.group)) r.error(id, `group 不能是 ${c.group}`);
  if (!['N5', 'N4', 'N3'].includes(c.jlpt_level)) r.error(id, `jlpt_level 不能是 ${c.jlpt_level}`);
  if (!(c.grammar_tag in TAGS)) r.error(id, `沒有 ${c.grammar_tag} 這個 grammar_tag`);
  if (!/^[ぁ-ゖァ-ヶー〜]+$/.test(c.kana)) r.error(id, `kana 只能寫假名：${c.kana}`);

  // 假名與漢字一致：送假名對得上，羅馬字等於假名推導的結果
  const head = align(c.kanji, c.kana);
  if (head === null) r.error(id, `漢字和假名對不上：${c.kanji}／${c.kana}`);
  else if (looseRomaji(romaji(head)) !== looseRomaji(c.romaji)) r.error(id, `羅馬字應為 ${romaji(head)}，寫成 ${c.romaji}`);

  checkZh(c.meaning_zh, `${id}.meaning_zh`, r);
  checkZh(c.common_trap, `${id}.common_trap`, r);
  if (TAG_TRACE[c.grammar_tag] && EXAMPLES.filter(k => isText(c[k]?.jp) && showsTag(c.grammar_tag, plain(c[k].jp))).length < 2) r.warn(id, `例句看不太出「${TAGS[c.grammar_tag].zh}」，標籤可能掛錯`);
  const heads = headTokens(c) ?? [];
  const kanaHead = heads.length ? null : toHira(c.kanji).replace(/[るうくすつぬぶむぐい]$/, '');
  for (const k of EXAMPLES) {
    const e = c[k];
    if (!checkMarkup(e?.jp, `${id}.${k}`, r, true)) continue;
    checkZh(e.zh, `${id}.${k}.zh`, r);
    const toks = parse(e.jp).flatMap(x2 => x2.toks);
    if (c.group === 'grammar') {
      // ば〜ほど 的 ば 會變成 れば、えば，只看後半
      const text = plain(e.jp);
      if (!showsGrammar(c.kanji === 'ば〜ほど' ? 'ほど' : c.kanji, text)) r.error(`${id}.${k}`, `例句裡沒有 ${c.kanji}`);
      continue;
    }
    if (kanaHead !== null) {
      if (!toHira(plain(e.jp)).includes(kanaHead)) r.error(`${id}.${k}`, `例句裡沒有 ${c.kanji}`);
      continue;
    }
    for (const h of heads) {
      const same = toks.filter(t => t.t === h.t);
      if (same.length && !same.some(t => t.r === h.r)) r.error(`${id}.${k}`, `「${h.t}」標成 ${same[0].r}，和卡片的 ${h.r} 不一致`);
      if (!same.length && !plain(e.jp).includes(h.t)) r.error(`${id}.${k}`, `例句裡沒有「${h.t}」`);
    }
  }
}

export function checkBatch(x: unknown, existing: ContextCard[] = []): Report {
  const r = new Report();
  const b = x as CardBatch;
  if (typeof x !== 'object' || x === null || !Array.isArray(b.cards)) { r.error('檔案', '格式不對：要有 schema、batch、cards 三個欄位'); return r; }
  if (b.schema !== 2) r.error('檔案', `schema 要是 2，現在是 ${b.schema}`);
  if (!isText(b.batch) || !/^[a-z0-9-]+$/i.test(b.batch)) r.error('檔案', 'batch 要是英數字和 - 組成的名稱');
  if (!b.cards.length) r.error('檔案', 'cards 是空的');
  const heads = new Map(existing.map(c => [`${c.kanji}／${c.kana}`, c.id]));
  const ids = new Set(existing.map(c => c.id));
  b.cards.forEach((c, i) => {
    checkCard(c, r, `第 ${i + 1} 筆`);
    if (!isText(c?.id)) return;
    if (ids.has(c.id)) r.error(c.id, 'id 重複');
    const k = `${c.kanji}／${c.kana}`;
    if (heads.has(k)) r.warn(c.id, `${c.kanji} 已經收錄在 ${heads.get(k)}`);
    ids.add(c.id);
    heads.set(k, c.id);
  });
  return r;
}

/** 讀解：剛好一個正解、每個錯誤選項都有手法和解析、關鍵句真的標在文章裡、生字真的出現在文章裡 */
export function checkPassages(ps: Passage[]): Report {
  const r = new Report();
  const ids = new Set<string>();
  const spots = [0, 0, 0, 0];
  for (const p of ps) {
    if (ids.has(p.id)) r.error(p.id, 'id 重複');
    ids.add(p.id);
    checkMarkup(p.title, `${p.id}.title`, r);
    checkZh(p.title_zh, `${p.id}.title_zh`, r);
    checkZh(p.place_zh, `${p.id}.place_zh`, r);
    const size0 = { short: [80, 280], compare: [170, 480], search: [170, 480], mid: [260, 430], long: [430, 680] }[p.kind];
    const wantQ = { short: 2, compare: 3, search: 3, mid: 3, long: 4 }[p.kind];
    if (p.docs.length !== (p.kind === 'compare' ? 2 : 1)) r.error(p.id, `${p.kind} 的文件數不對：${p.docs.length}`);
    for (const d of p.docs) { checkMarkup(d.from, `${p.id}.from`, r); checkZh(d.from_zh, `${p.id}.from_zh`, r); }
    for (const l of linesOf(p)) {
      l.jp.forEach(x => checkMarkup(x, `${p.id}.${l.id}`, r));
      checkZh(l.zh, `${p.id}.${l.id}.zh`, r);
      if (l.keys?.some(k => !p.questions[k - 1])) r.error(`${p.id}.${l.id}`, `標了不存在的題號 ${l.keys.join()}`);
      if (l.keys && !l.jp.some(x => parse(x).some(c => c.key))) r.error(`${p.id}.${l.id}`, '是關鍵句，卻沒有用 {…} 標出要畫線的地方');
    }
    const cols = new Set(linesOf(p).filter(l => l.kind === 't').map(l => l.jp.length));
    if (cols.size > 1) r.error(p.id, '表格每一列的欄數不同');
    const size = linesOf(p).flatMap(l => l.jp).map(plain).join('').length;
    const [lo, hi] = size0;
    if (size < lo || size > hi) r.warn(p.id, `文章 ${size} 字，建議 ${lo}–${hi}`);
    if (p.questions.length !== wantQ) r.error(p.id, `題數不對：${p.questions.length}`);
    p.questions.forEach((q, i) => {
      checkMarkup(q.ask, q.id, r);
      checkZh(q.zh, `${q.id}.zh`, r);
      checkZh(q.skill, `${q.id}.skill`, r);
      if (!evidence(p, i + 1).length) r.error(q.id, '文章裡沒有標這題的關鍵句');
      if (q.options.length !== 4) r.error(q.id, '要有四個選項');
      if (q.options.filter(o => o.ok).length !== 1) r.error(q.id, '正解要剛好一個');
      else spots[q.options.findIndex(o => o.ok)]++;
      if (new Set(q.options.map(o => plain(o.text))).size !== q.options.length) r.error(q.id, '選項重複');
      for (const o of q.options) {
        checkMarkup(o.text, q.id, r);
        checkZh(o.why, `${q.id} ${plain(o.text)}`, r);
        if (o.ok === !!o.trap) r.error(q.id, `${plain(o.text)}：正解不寫手法，錯的一定要寫`);
        if (o.trap && !(o.trap in TRAPS)) r.error(q.id, `沒有 ${o.trap} 這種手法`);
      }
    });
    if (p.words.length < 5) r.error(p.id, '生字至少 5 個');
    for (const w of p.words) {
      if (align(w.kanji, w.kana) === null) r.error(p.id, `生字的漢字和假名對不上：${w.kanji}／${w.kana}`);
      checkZh(w.zh, `${p.id} ${w.kanji}`, r);
      if (!lineOfWord(p, w.kanji)) r.error(p.id, `文章裡找不到生字 ${w.kanji}`);
    }
  }
  const n = spots.reduce((a, b) => a + b, 0);
  if (n >= 16 && Math.min(...spots) < n * 0.15) r.error('讀解', `正解的位置太集中：${spots.join('、')}`);
  return r;
}

/** 單字表：讀音對得上、例句真的用到這個字、不和語境卡或讀解生字重複 */
export function checkWords(ws: WordItem[], taken: Map<string, string>): Report {
  const r = new Report();
  const seen = new Map(taken);
  for (const w of ws) {
    const at = `單字 ${w.kanji}`;
    const head = align(w.kanji, w.kana);
    if (head === null) r.error(at, `漢字和假名對不上：${w.kanji}／${w.kana}`);
    checkZh(w.zh, at, r);
    checkZh(w.jz, `${at} 例句中文`, r);
    if (seen.has(w.kanji)) r.error(at, `已經收錄在 ${seen.get(w.kanji)}`);
    seen.set(w.kanji, '單字表');
    if (!checkMarkup(w.jp, at, r, true) || head === null) continue;
    const key = parse(w.jp).flatMap(c => c.toks).filter(t => t.key);
    for (const h of parse(head).flatMap(c => c.toks).filter(t => t.r !== undefined)) {
      // 長一點的詞字典會拆成好幾段（具体＋的），所以接起來比
      if (!key.map(t => t.t).join('').includes(h.t)) r.error(at, `例句標出來的不是這個字：缺「${h.t}」`);
      else if (!key.map(t => t.r ?? t.t).join('').includes(h.r!)) r.error(at, `「${h.t}」標成 ${key.map(t => t.r ?? t.t).join('')}，應該有 ${h.r}`);
    }
    if (!/\p{Script=Han}/u.test(w.kanji) && !key.map(t => t.t).join('').includes(w.kanji)) r.error(at, '例句標出來的不是這個字');
    const n = plain(w.jp).length;
    if (n > 34) r.warn(at, `例句 ${n} 字，單字例句建議 34 字以內`);
  }
  return r;
}

/** 聽解：選項數量、剛好一個正解、每個錯的都說明是哪種陷阱 */
export function checkListening(xs: ListenItem[]): Report {
  const r = new Report();
  const ids = new Set<string>();
  for (const x of xs) {
    if (ids.has(x.id)) r.error(x.id, 'id 重複');
    ids.add(x.id);
    const want = x.type === 'say' || x.type === 'reply' ? 3 : 4;
    if (x.options.length !== want) r.error(x.id, `${x.type} 要有 ${want} 個選項，現在 ${x.options.length} 個`);
    if (x.options.filter(o => o.ok).length !== 1) r.error(x.id, '正解要剛好一個');
    if (new Set(x.options.map(o => plain(o.text))).size !== x.options.length) r.error(x.id, '選項重複');
    if (x.type !== 'reply') { checkMarkup(x.intro.jp, `${x.id}.intro`, r); checkZh(x.intro.zh, `${x.id}.intro.zh`, r); }
    if (['task', 'point', 'gist'].includes(x.type)) {
      if (!x.ask) r.error(x.id, '沒有問題');
      if (!x.lines.length) r.error(x.id, '沒有對話');
      if (!x.tip) r.error(x.id, '沒有寫怎麼聽');
      const n = x.lines.map(l => plain(l.jp)).join('').length;
      if (n < 70 || n > 260) r.warn(x.id, `對話 ${n} 字，建議 70–260`);
    }
    if (x.type === 'reply' && x.lines.length !== 1) r.error(x.id, '即時応答只有一句話');
    if (x.ask) { checkMarkup(x.ask.jp, `${x.id}.ask`, r); checkZh(x.ask.zh, `${x.id}.ask.zh`, r); }
    x.lines.forEach((l, i) => { checkMarkup(l.jp, `${x.id}.${i}`, r); checkZh(l.zh, `${x.id}.${i}.zh`, r); });
    for (const o of x.options) {
      checkMarkup(o.text, x.id, r);
      checkZh(o.why, `${x.id} ${plain(o.text)}`, r);
      if (o.ok === !!o.trap) r.error(x.id, `${plain(o.text)}：正解不寫陷阱，錯的一定要寫`);
      if (o.trap && !(o.trap in TRAPS)) r.error(x.id, `沒有 ${o.trap} 這種陷阱`);
    }
  }
  return r;
}

/** 考題：四個選項、剛好一個正解、解析有寫、題目裡真的有要考的字或空格 */
export function checkQuiz(xs: QuizItem[]): Report {
  const r = new Report();
  const ids = new Set<string>();
  const spots = [0, 0, 0, 0];
  for (const x of xs) {
    if (ids.has(x.id)) r.error(x.id, 'id 重複');
    ids.add(x.id);
    if (x.options.length !== 4) { r.error(x.id, `要有四個選項，現在 ${x.options.length} 個`); continue; }
    if (x.options.filter(o => o.ok).length !== 1) r.error(x.id, '正解要剛好一個');
    else spots[x.options.findIndex(o => o.ok)]++;
    if (new Set(x.options.map(o => plain(o.text))).size !== 4) r.error(x.id, '選項重複');
    checkZh(x.why, `${x.id}.why`, r);
    if (x.passage) {
      if (!x.passage.some(l => plain(l.jp).includes(`（${'①②③④⑤'[x.blank! - 1]}）`))) r.error(x.id, `文章裡沒有第 ${x.blank} 個空格`);
      x.passage.forEach((l, i) => { checkMarkup(l.jp, `${x.id}.p${i}`, r); checkZh(l.zh, `${x.id}.p${i}.zh`, r); });
    } else {
      const gap = ['bunmyaku', 'bunpo', 'narabe'].includes(x.type);
      checkMarkup(x.jp, x.id, r, ['yomi', 'hyoki', 'iikae'].includes(x.type));
      checkZh(x.zh, `${x.id}.zh`, r);
      if (gap !== plain(x.jp).includes('（　）')) r.error(x.id, gap ? '題目沒有空格' : '這種題型不該有空格');
    }
    if (x.type === 'yomi') {
      const key = parse(x.jp).flatMap(c => c.toks).filter(t => t.key).map(t => t.r ?? t.t).join('');
      const right = x.options.find(o => o.ok)?.text;
      if (right !== key) r.error(x.id, `正解寫 ${right}，題目標的是 ${key}`);
    }
    if (x.type === 'narabe' && (x.order?.length !== 4 || !x.star || x.star > 4)) r.error(x.id, '重組題要有四塊和 ★ 的位置');
    if (!['yomi', 'hyoki'].includes(x.type)) x.options.forEach(o => checkMarkup(o.text, x.id, r));
  }
  const n = spots.reduce((a, b) => a + b, 0);
  if (n >= 40 && Math.min(...spots) < n * 0.15) r.error('考題', `正解的位置太集中：${spots.join('、')}`);
  return r;
}

/** 種子資料的完整檢查 */
export function checkSeed(s: SeedData): Report {
  const r = checkBatch({ schema: 2, batch: 'seed', cards: s.cards });
  const ids = new Set<string>();
  const unique = (id: string) => (ids.has(id) ? r.error(id, 'id 重複') : void ids.add(id));

  for (const b of s.blindSpots) {
    unique(b.id);
    if (!(b.tag in TAGS)) r.error(b.id, `沒有 ${b.tag} 這個標籤`);
    checkZh(b.why_zh, `${b.id}.why_zh`, r);
    checkZh(b.rule_zh, `${b.id}.rule_zh`, r);
    if (b.contrast.length < 2) r.error(b.id, '至少要有兩句對照');
    b.contrast.forEach((l, i) => { checkMarkup(l.jp, `${b.id}.contrast${i}`, r); checkZh(l.zh, `${b.id}.contrast${i}.zh`, r); checkZh(l.note, `${b.id}.contrast${i}.note`, r); });
    if (b.drills.map(q => q.level).join() !== '1,2,3') r.error(b.id, '三題要依序是 1、2、3 級');
    for (const q of b.drills) {
      unique(q.id);
      checkZh(q.zh, `${q.id}.zh`, r);
      const right = q.options.filter(o => o.ok);
      if (right.length !== 1) { r.error(q.id, `正確答案要剛好一個，現在有 ${right.length} 個`); continue; }
      if (new Set(q.options.map(o => o.text)).size !== q.options.length) r.error(q.id, '選項重複');
      if (q.options.length !== 3) r.error(q.id, '要有三個選項');
      for (const o of q.options) checkZh(o.why, `${q.id} ${o.text}`, r);
      if (/（\s*）|_{2,}/.test(q.jp) && q.jp.split('（　）').length !== 2) r.error(q.id, '空格要寫成（　），而且只能有一個');
      checkMarkup(q.jp.replace('（　）', right[0].text), q.id, r);
    }
  }
  for (const t of Object.keys(TAGS).slice(0, 20)) if (s.blindSpots.filter(b => b.tag === t).length !== 1) r.error(t, '每個盲點標籤要剛好對應一個盲點');

  for (const m of s.missions) {
    unique(m.id);
    const a = align(m.kanji, m.kana);
    if (a === null) r.error(m.id, `站名漢字和假名對不上：${m.kanji}／${m.kana}`);
    else if (looseRomaji(romaji(a)) !== looseRomaji(m.romaji)) r.error(m.id, `站名羅馬字應為 ${romaji(a)}`);
    if (m.turns.length !== 3) r.error(m.id, '要有三段對話');
    checkMarkup(m.ending.jp, `${m.id}.ending`, r);
    m.turns.forEach((t, i) => {
      const w = `${m.id}.${i}`;
      checkMarkup(t.npc.jp, `${w}.npc`, r);
      checkZh(t.npc.zh, `${w}.npc.zh`, r);
      checkZh(t.task_zh, `${w}.task`, r);
      if (!t.hints.length) r.error(w, '沒有關鍵字提示');
      t.hints.forEach((h, j) => { checkMarkup(h.jp, `${w}.hint${j}`, r); checkZh(h.zh, `${w}.hint${j}.zh`, r); });
      const natural = t.options.filter(o => o.verdict === 'natural');
      if (natural.length !== 1) { r.error(w, '「自然」的說法要剛好一個'); return; }
      if (t.options.length !== 3) r.error(w, '要有三個選項');
      for (const [j, o] of t.options.entries()) {
        checkMarkup(o.jp, `${w}.${j}`, r);
        checkZh(o.zh, `${w}.${j}.zh`, r);
        checkZh(o.why, `${w}.${j}.why`, r);
        if (o.tag && !(o.tag in TAGS)) r.error(`${w}.${j}`, `沒有 ${o.tag} 這個標籤`);
        if (o.verdict !== 'natural' && !o.reply) r.error(`${w}.${j}`, '不自然的說法要寫對方的反應');
        if (o.reply) checkMarkup(o.reply.jp, `${w}.${j}.reply`, r);
      }
      // 評分關鍵字：自然的說法自己要能拿滿分
      const said = diff(plain(natural[0].jp), natural[0].jp).mine.map(u => u.k).join('');
      for (const g of t.must) if (!g.some(k => plain(natural[0].jp).includes(k) || said.includes(toHira(k)))) r.error(w, `「自然」的說法裡沒有關鍵字 ${g.join('／')}`);
    });
  }

  for (const a of s.animeLines) {
    unique(a.id);
    for (const k of ['anime', 'textbook', 'travel'] as const) checkMarkup(a[k].jp, `${a.id}.${k}`, r);
    if (!(a.anime.level <= a.textbook.level && a.textbook.level <= a.travel.level)) r.error(a.id, '禮貌程度要由低到高');
    checkZh(a.note_zh, `${a.id}.note`, r);
  }
  return r;
}

import { describe, expect, it } from 'vitest';
import { countReading, withCounts } from '../scripts/count.ts';
import { loadFuri } from '../scripts/furi.ts';
import { freshOrder } from '../src/core/queue.ts';
import { parse, speakText } from '../src/core/ruby.ts';
import { allLines, builtinCards, listenLines, passageLines, quizLines, wordItems } from '../src/data/content.ts';
import type { GrammarTag } from '../src/data/types.ts';

describe('數量詞讀音', () => {
  it.each([
    ['一', '回', 'いっかい'], ['二', '人', 'ふたり'], ['二十', '分', 'にじゅっぷん'], ['十二', '時', 'じゅうにじ'], ['四', '時', 'よじ'], ['七', '時', 'しちじ'],
    ['三', '階', 'さんがい'], ['一', '泊', 'いっぱく'], ['一', '週間', 'いっしゅうかん'], ['三', '日間', 'みっかかん'], ['20', '日', 'はつか'], ['十四', '日', 'じゅうよっか'],
    ['19', '日', 'じゅうくにち'], ['二十', '歳', 'はたち'], ['十二', '人', 'じゅうににん'], ['6', '個', 'ろっこ'], ['一', '点', 'いってん'],
  ])('%s%s → %s', (n, c, r) => expect(countReading(n, c)).toBe(r));
  it('有兩種讀法的不猜', () => {
    for (const [n, c] of [['十', '分'], ['一', '日'], ['三', '口']]) expect(countReading(n, c)).toBeNull();
  });
  it('補在原稿上，手寫過的不動', () => {
    expect(withCounts('最後の一個、残して。')).toBe('最後の一個[いっこ]、残して。');
    expect(withCounts('観光案内所で')).toBe('観光_案内所[あんないじょ]で');
    expect(withCounts('第一回')).toBe('第_一回[いっかい]');
    expect(withCounts('一か月たって')).toBe('一[いっ]か月たって');
    expect(withCounts('一人前を一人[ひとり]で')).toBe('一人前を一人[ひとり]で');
    expect(withCounts('午後2時[にじ]')).toBe('午後2時[にじ]');
  });
});

describe('自動標讀音', async () => {
  const furi = await loadFuri();
  it('詞塊和讀音', () => {
    expect(furi('朝ご飯は{もう食べました}か。').markup).toBe('朝[あさ]ご飯[はん]は^主題/{もう/食[た]べました}か。');
    expect(furi('一度_外[そと]に{出ます}。').markup).toContain('一度[いちど]外[そと]に');
  });
  it('手寫讀音蓋到前面的字時會提醒', () => {
    expect(furi('今開[あ]いている店').unsure.join()).toContain('用 _ 隔開');
    expect(furi('今_開[あ]いている店').unsure).toEqual([]);
  });
});

describe('兩套字典都會讀錯的字：核對時不會跳出來，靠規則擋', async () => {
  const furi = await loadFuri();
  const read = (s: string) => parse(furi(s).markup).map(c => c.kana).join('');
  it.each([
    ['日本人の友達', 'にほんじんのともだち'], ['一日中、通れない', 'いちにちじゅう'], ['今夜中に荷造りをする', 'こんやじゅうに'],
    ['安い傘を何本も買った', 'なんぼんも'], ['一日に百本以上届く', 'ひゃっぽんいじょう'], ['歩いて十分かかります', 'じゅっぷんかかります'], ['十分だけ休憩しましょう', 'じゅっぷんだけ'],
    ['雨が降りそうだ', 'ふりそうだ'], ['大雪が降りました', 'ふりました'], ['お降りの際は', 'おおりの'], ['お入りください', 'おはいりください'],
    ['次の角を曲がる', 'かどを'], ['食べ終わった方は', 'おわったかたは'], ['来月、国に帰ります', 'くににかえります'],
    ['四十分ぐらいです', 'よんじゅっぷんぐらい'], ['三百円高くなります', 'さんびゃくえんたかく'], ['八千円足りない', 'はっせんえんたりない'], ['毎日船で川を渡る', 'まいにちふねで'],
  ])('%s', (src, want) => expect(read(src)).toContain(want));
  it('「足夠」的 十分 不受影響', () => expect(read('時間は十分あります')).toContain('じゅうぶん'));

  const every = [...allLines().map(l => l.jp), ...passageLines().map(l => l.jp), ...listenLines().map(l => l.jp), ...quizLines().map(l => l.jp), ...wordItems.map(w => w.jp)];
  const text = every.map(jp => jp.replace(/\^[\p{Script=Han}]+/gu, '').replace(/[{}/]/g, ''));
  it('入れる 讀 いれる 時，前面要有「を」或看得出放進什麼；進得去是 はいれる', () => {
    const seen = /よそ者|ねぎは|避\[さ\]けるように|タオルは|ピーマン|えびは|このまま|ロッカー|箱\[|袋\[|荷物\[|ページ/; // 逐句看過
    expect(text.filter(s => /入\[い\]れ(ません|な[いくか]|ます|る)/.test(s) && !/を[^。]*入\[い\]れ/.test(s) && !seen.test(s))).toEqual([]);
  });
  it.each([/[一十][歩頭回階歳冊着匹本杯足軒個点等周]\[(いち|じゅう)/, /一\[いち\]\/?[歩頭回階歳冊着匹本杯足軒個点等周]\[/, /帰\[き\]/, /洗濯物?\[せんたくぶつ/, /洗濯\[[^\]]+\]物\[ぶつ/, /何\[なに\](だ|です|の|時|分|人)/, /(校|社|塾|室|院)\[[^\]]+\]\/?[へに][^。]{0,4}通\[とお\]/, /日本人\[にっぽん/, /国\[こく\][にへ]/, /(?<!学\[[^\]]+\])金\[きん\][がをなは]/, /弱\[じゃく\]す/, /お降\[ふ\]り/, /[雨雪]\[[^\]]+\]が降\[お\]/, /百\[ひゃく\]本/, /何\[なん\]本/, /[日夜晩]\[[^\]]+\]中\[ちゅう\]/, /角\[かく\][のをで]/, /全部\[ぜんぶ\]店\[てん\]/, /何分\[なにぶん\]/, /三\[さん\]百\[ひゃく|[六八]\[(ろく|はち)\]百|[三八]\[(さん|はち)\]千\[せん/, /(?<!\])船\[せん\]/, /いでぐち/])('整份教材裡沒有 %s', re => {
    expect(text.filter(s => re.test(s))).toEqual([]);
  });
});

describe('自動標助詞功能：拆句畫面會照著解釋，標錯等於教錯', async () => {
  const furi = await loadFuri();
  const roles = (src: string) => Object.fromEntries(parse(furi(src).markup).map(c => [c.text.replace(/[、。？！]+$/, ''), c.role]));
  it.each([
    ['近くにコンビニがあります。', '近くに', '地點'], // に＋存在，不是「在哪裡做」
    ['五時までに戻ります。', '五時までに', '期限'],
    ['荷物を取りに来ました。', '取りに', '目的'],
    ['友達に会いました。', '友達に', '對象'],
    ['先に行ってください。', '先に', undefined], // 副詞，不是到達點
    ['わざとではないんです。', 'わざとでは', undefined], // ではない 的 は 不是主題
    ['二時間も待ちました。', '二時間も', '強調'],
    ['生徒を三キロ歩かせました。', '生徒を', '受詞'],
    ['公園を歩きました。', '公園を', '經過'],
    ['財布を落としたんですが、届いていませんか。', '落としたんですが', '前言'],
    ['部屋は狭いですが、きれいです。', '狭いですが', '轉折'],
    ['もしかすると、雪かもしれません。', 'もしかすると', undefined],
  ])('%s', (src, chunk, role) => {
    const r = roles(src);
    expect(Object.keys(r)).toContain(chunk);
    expect(r[chunk]).toBe(role);
  });
  it('語尾、引號不會被切開', () => {
    const cut = (s: string) => parse(furi(s).markup).map(c => c.text);
    expect(cut('すっげえ楽しかった。')[0]).toBe('すっげえ');
    expect(cut('「熊に注意」と書いてあります。')).toContain('注意」と');
    expect(cut('すみませんが、確認してください。')[0]).toBe('すみませんが、');
  });
});

describe('新卡順序', () => {
  const tag = new Map(builtinCards.map(c => [c.id, c.grammar_tag]));
  it('每張剛好一次，相近的字不會擠在一起', () => {
    const ids = freshOrder(builtinCards, new Set());
    expect([...ids].sort()).toEqual(builtinCards.map(c => c.id).sort());
    const batch = (id: string) => id.replace(/-?\d+$/, '');
    for (let i = 0; i + 18 <= 360; i += 18) { // 每天 18 張新卡
      const n: Record<string, number> = {};
      for (const id of ids.slice(i, i + 18)) n[batch(id)] = (n[batch(id)] ?? 0) + 1;
      expect(Math.max(...Object.values(n)), `第 ${i / 18 + 1} 天`).toBeLessThanOrEqual(4);
    }
  });
  it('弱點的卡先出，但不會整輪都是', () => {
    const weak = new Set<GrammarTag>(['passive']);
    const first = freshOrder(builtinCards, weak).slice(0, 12).filter(id => tag.get(id) === 'passive');
    expect(first).toHaveLength(6);
  });
});

describe('單字表', () => {
  it('平均插在語境卡之間，每個字剛好一次', () => {
    const words = wordItems.map(w => w.kanji);
    const ids = freshOrder(builtinCards, new Set(), words);
    expect(ids.length).toBe(builtinCards.length + words.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 0; i + 40 <= ids.length * 0.9; i += 40) expect(ids.slice(i, i + 40).filter(x => x.startsWith('word:')).length, `第 ${i} 張起`).toBeGreaterThanOrEqual(8);
  });
  it('N3 句型在前六成排完，留時間再見幾次', () => {
    const ids = freshOrder(builtinCards, new Set(), wordItems.map(w => w.kanji));
    const grammar = new Set(builtinCards.filter(c => c.group === 'grammar').map(c => c.id));
    expect(grammar.size).toBeGreaterThan(90);
    expect(Math.max(...ids.map((id, i) => (grammar.has(id) ? i : 0)))).toBeLessThan(ids.length * 0.65);
  });
});

describe('語境卡', () => {
  it('至少 500 張，字不重複', () => {
    expect(builtinCards.length).toBeGreaterThanOrEqual(500);
    expect(new Set(builtinCards.map(c => `${c.kanji}|${c.kana}`)).size).toBe(builtinCards.length);
  });
  it('容易唸錯的字，朗讀時改送假名', () => {
    expect(speakText(parse('次[つぎ]の/角[かど]を/曲[ま]がる'))).toBe('次のかどを曲がる');
    expect(speakText(parse('辛[つら]い'))).toBe('つらい');
    expect(speakText(parse('お店[みせ]の/方[かた]に'))).toBe('お店のかたに');
    expect(speakText(parse('行[い]き方[かた]'))).toBe('行き方');
  });
});

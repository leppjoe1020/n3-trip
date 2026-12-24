import { describe, expect, it } from 'vitest';
import { align, kana, missingReading, moras, parse, plain, romaji, speakText } from '../src/core/ruby.ts';
import { fromRomaji } from '../src/core/romaji.ts';
import { chunkMoras } from '../src/core/prosody.ts';
import { diff } from '../src/core/text.ts';
import { pairs, stems } from '../src/core/verbs.ts';
import { politeness, translate } from '../src/core/translate.ts';
import { knownSentences, readingIndex, split } from '../src/core/split.ts';
import { allLines } from '../src/data/content.ts';

describe('標記解析', () => {
  const s = '財布[さいふ]を^受詞/{落[お]としてしまった}んですが…^前言';
  it('拆出全文、假名、助詞功能、重點', () => {
    expect(plain(s)).toBe('財布を落としてしまったんですが…');
    expect(kana(s)).toBe('さいふをおとしてしまったんですが…');
    const [a, b] = parse(s);
    expect(a.role).toBe('受詞');
    expect(b.toks.filter(t => t.key).map(t => t.t).join('')).toBe('落としてしまった');
    expect(b.key).toBe(true);
  });
  it('漏標讀音會被抓出來', () => expect(missingReading('財布を/落[お]とした')).toHaveLength(1));
  it('漢字與假名對不上時回傳 null', () => {
    expect(align('間に合う', 'まにあう')).toBe('間[ま]に合[あ]う');
    expect(align('迷う', 'まよい')).toBeNull();
  });
});

describe('羅馬字', () => {
  it.each([
    ['今日[きょう]は', 'kyō wa'], ['迷[まよ]う', 'mayou'], ['行[い]こう', 'ikō'], ['少々[しょうしょう]', 'shōshō'], ['利用[りよう]', 'riyō'],
    ['そっち', 'sotchi'], ['店員[てんいん]さん', "ten'insan"], ['コーヒー', 'kōhī'], ['先生[せんせい]', 'sensei'], ['ここでは', 'koko de wa'], ['会社[かいしゃ]へ', 'kaisha e'], ['ははは。', 'hahaha.'], ['母[はは]は', 'haha wa'],
  ])('%s → %s', (a, b) => expect(romaji(a)).toBe(b));
  it.each([['nimotsu', 'にもつ'], ['kitte', 'きって'], ['matcha', 'まっちゃ'], ["ten'in", 'てんいん'], ['konnichiwa', 'こんにちわ'], ['kōhī', 'こうひい'], ['jyanai', 'じゃない'], ['shinkansen', 'しんかんせん']])(
    '反過來 %s → %s', (a, b) => expect(fromRomaji(a)).toBe(b));
});

describe('拍與朗讀', () => {
  it('小字併拍，っ、ん、ー 各一拍', () => expect(moras('きょうとのラーメン、ちょっと')).toEqual(['きょ', 'う', 'と', 'の', 'ラ', 'ー', 'メ', 'ン', 'ちょ', 'っ', 'と']));
  it('助詞は 唸 わ', () => expect(chunkMoras(parse('私[わたし]は')[0]).join('')).toBe('わたしわ'));
  it('はい 的は 不能變成わ', () => expect(chunkMoras(parse('はい、')[0]).join('')).toBe('はい'));
  it.each([
    ['その話[はなし]は', 'そのはなしわ'], ['理由[りゆう]はない', 'りゆうわない'], ['安[やす]くはない', 'やすくわない'], ['駅[えき]への', 'えきえの'],
    ['考[かんが]えるのは後[あと]だ', 'かんがえるのわあとだ'], ['母[はは]は', 'ははわ'], ['ここではない', 'ここでわない'],
  ])('夾在中間的助詞也分得清：%s', (jp, say) => expect(chunkMoras(parse(jp)[0]).join('')).toBe(say));
  it('引擎會唸錯的字改送假名', () => {
    expect(speakText(parse('一人[ひとり]なんですが、/入[はい]れますか。'))).toBe('一人なんですが、はいれますか。');
    expect(speakText(parse('荷物[にもつ]が/入[はい]っています。'))).toBe('荷物が入っています。');
  });
});

describe('比對', () => {
  const src = '荷物[にもつ]を/預[あず]かってもらえますか。';
  it('漢字、假名、羅馬字都算對', () => {
    for (const t of ['荷物を預かってもらえますか', 'にもつをあずかってもらえますか。', 'nimotsu o azukatte moraemasu ka', 'nimotsu wo azukattemoraemasuka?']) expect(diff(t, src).exact, t).toBe(true);
  });
  it('錯的地方標得出來', () => {
    const d = diff('荷物を預けてもらえますか', src);
    expect(d.exact).toBe(false);
    expect(d.want.filter(u => !u.ok).map(u => u.t).join('')).toBe('かっ');
  });
  it('空字串不會壞', () => expect(diff('', src).similarity).toBe(0));
});

describe('動詞活用', () => {
  it.each([
    ['書く', 1, '書いて', '書け', '書かれ'], ['行く', 1, '行って', '行け', '行かれ'], ['泳ぐ', 1, '泳いで', '泳げ', '泳がれ'], ['待つ', 1, '待って', '待て', '待たれ'],
    ['飲む', 1, '飲んで', '飲め', '飲まれ'], ['話す', 1, '話して', '話せ', '話され'], ['買う', 1, '買って', '買え', '買われ'], ['食べる', 2, '食べて', '食べられ', '食べられ'],
    ['予約する', 3, '予約して', '予約でき', '予約され'], ['来る', 3, '来て', '来られ', '来られ'],
  ] as const)('%s', (d, g, te, can, done) => expect(stems(d, g)).toMatchObject({ te, can, done }));
  it('ある 的否定是ない', () => expect(pairs('ある', 1).find(p => p[1] === 'ありません')![0]).toBe('ない'));
});

describe('翻譯機', () => {
  it.each([
    ['もう間に合わねえ！', 'もう間に合いません。', 'すみません、もう間に合わないんですが…'],
    ['写真撮っていい？', '写真撮ってもいいですか。', 'すみません、写真撮ってもいいですか。'],
    ['助けてくれ！', '助けてください。', 'すみません、助けていただけますか。'],
    ['触んな！', '触らないでください。', 'すみません、触らないでいただけますか。'],
    ['財布、落としちまった！', '財布、落としてしまいました。', 'すみません、財布、落としてしまったんですが…'],
    ['おい、トイレどこだ？', 'トイレはどこですか。', 'すみません、お手洗いはどちらですか。'],
    ['俺、行かなきゃ。', '私は行かなければなりません。', 'すみません、私は行かなければならないんですが…'],
  ])('%s', (a, textbook, travel) => expect(translate(a)).toMatchObject({ textbook, travel, sure: true }));
  it('已經有禮貌的句子不重複加工', () => expect(translate('すみません、駅はどこですか。').textbook).toBe('駅はどこですか。'));
  it('認不出句尾時老實說', () => expect(translate('ほげほげ').sure).toBe(false));
  it('罵人的話標成失禮', () => expect(translate('うるせえ！黙れ！').rude).toBe(true));
  it.each([['おい、どけ！', 1], ['席、空いてる？', 2], ['席は空いていますか。', 3], ['すみません、席は空いていますか。', 4], ['席は空いておりますでしょうか。', 5]] as const)(
    '禮貌程度 %s = %i', (t, n) => expect(politeness(t)).toBe(n));
});

describe('拆句', () => {
  const lines = allLines();
  const ix = readingIndex(lines), known = knownSentences(lines);
  it('收錄句用人工標記', () => expect(split('財布を落としてしまったんですが、届いていませんか。', ix, known).guessed).toBe(false));
  it('沒收錄的句子用規則切，拼回去等於原句', () => {
    for (const t of ['友だちと京都で美味しいラーメンを食べました。', '明日の朝、東京駅から新幹線で大阪に行きます。', 'Wi-Fiのパスワードを教えてください！']) {
      const r = split(t, ix, known);
      expect(r.guessed).toBe(true);
      expect(r.chunks.map(c => c.text).join('')).toBe(t.normalize('NFKC').replace(/!/g, '！'));
      expect(r.chunks.length).toBeGreaterThan(2);
    }
  });
  it('沒把握的讀音不亂標', () => {
    const r = split('会議を行う部屋へ蒸気機関車で行く。', ix);
    const t = r.chunks.flatMap(c => c.toks);
    expect(t.find(x => x.t === '蒸気機関車')?.r).toBeUndefined();
    expect(r.chunks.find(c => c.text.startsWith('行う'))?.kana).toBe('行う');
  });
  it('空字串不會壞', () => expect(split('', ix).chunks).toEqual([]));
});

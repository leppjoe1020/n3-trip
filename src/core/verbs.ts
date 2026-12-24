// 動詞活用。給翻譯機把普通形改成禮貌體用，只收旅行與動漫常見的動詞。

/** 1 五段　2 一段　3 不規則 */
type Group = 1 | 2 | 3;

const LIST =
  '食べる:2 飲む:1 行く:1 来る:3 する:3 見る:2 見せる:2 聞く:1 聞こえる:2 言う:1 話す:1 教える:2 書く:1 読む:1 買う:1 払う:1 売る:1 ' +
  '使う:1 作る:1 待つ:1 持つ:1 取る:1 撮る:1 置く:1 入れる:2 入る:1 出る:2 出す:1 開ける:2 閉める:2 開く:1 閉まる:1 乗る:1 降りる:2 ' +
  '乗り換える:2 間違える:2 間に合う:1 遅れる:2 急ぐ:1 走る:1 歩く:1 止まる:1 止める:2 曲がる:1 着く:1 帰る:1 泊まる:1 予約する:3 ' +
  '分かる:1 わかる:1 知る:1 思う:1 忘れる:2 覚える:2 落とす:1 落ちる:2 なくす:1 探す:1 見つける:2 見つかる:1 拾う:1 届く:1 届ける:2 ' +
  '預ける:2 預かる:1 運ぶ:1 送る:1 渡す:1 返す:1 貸す:1 借りる:2 助ける:2 助かる:1 手伝う:1 呼ぶ:1 頼む:1 断る:1 許す:1 謝る:1 ' +
  '寝る:2 起きる:2 疲れる:2 休む:1 死ぬ:1 生きる:2 戦う:1 逃げる:2 負ける:2 勝つ:1 倒す:1 守る:1 信じる:2 諦める:2 頑張る:1 笑う:1 泣く:1 怒る:1 ' +
  '始まる:1 始める:2 終わる:1 続ける:2 やめる:2 やる:1 できる:2 なる:1 ある:1 いる:2 くれる:2 もらう:1 あげる:2 困る:1 迷う:1 変わる:1 変える:2 ' +
  '決める:2 選ぶ:1 触る:1 座る:1 立つ:1 着る:2 脱ぐ:1 洗う:1 壊れる:2 壊す:1 直す:1 直る:1 押す:1 引く:1 切る:1 会う:1 遊ぶ:1 住む:1 働く:1 ' +
  '黙る:1 騒ぐ:1 ふざける:2 任せる:2 要る:1 減る:1 空く:1 並ぶ:1 混む:1 足りる:2 気をつける:2 心配する:3 案内する:3 説明する:3 確認する:3 注文する:3 電話する:3 キャンセルする:3';

const ROW: Record<string, [a: string, i: string, e: string, o: string, te: string]> = {
  う: ['わ', 'い', 'え', 'お', 'って'], つ: ['た', 'ち', 'て', 'と', 'って'], る: ['ら', 'り', 'れ', 'ろ', 'って'],
  ぬ: ['な', 'に', 'ね', 'の', 'んで'], ぶ: ['ば', 'び', 'べ', 'ぼ', 'んで'], む: ['ま', 'み', 'め', 'も', 'んで'],
  く: ['か', 'き', 'け', 'こ', 'いて'], ぐ: ['が', 'ぎ', 'げ', 'ご', 'いで'], す: ['さ', 'し', 'せ', 'そ', 'して'],
};

interface Stems {
  dict: string;
  nai: string; // 食べ／飲ま
  masu: string; // 食べ／飲み
  te: string;
  can: string; // 食べられ／飲め
  order: string; // 食べろ／飲め
  will: string; // 食べよう／飲もう
  done: string; // 受身：食べられ／飲まれ
  make: string; // 使役：食べさせ／飲ませ
}

export function stems(dict: string, group: Group): Stems {
  if (group === 3) {
    if (dict.endsWith('来る')) {
      const p = dict.slice(0, -2) + '来';
      return { dict, nai: p, masu: p, te: p + 'て', can: p + 'られ', order: p + 'い', will: p + 'よう', done: p + 'られ', make: p + 'させ' };
    }
    const p = dict.slice(0, -2);
    return { dict, nai: p + 'し', masu: p + 'し', te: p + 'して', can: p + 'でき', order: p + 'しろ', will: p + 'しよう', done: p + 'され', make: p + 'させ' };
  }
  const s = dict.slice(0, -1);
  if (group === 2) return { dict, nai: s, masu: s, te: s + 'て', can: s + 'られ', order: s + 'ろ', will: s + 'よう', done: s + 'られ', make: s + 'させ' };
  const [a, i, e, o, te] = ROW[dict.at(-1)!];
  return { dict, nai: s + a, masu: s + i, te: s + (/行く$/.test(dict) ? 'って' : te), can: s + e, order: s + e, will: s + o + 'う', done: s + a + 'れ', make: s + a + 'せ' };
}

const past = (te: string) => te.replace(/て$/, 'た').replace(/で$/, 'だ');

/** 普通形 → 禮貌體。第三欄是「普通形本身」，接〜んですが 時要用；祈使句沒有 */
export type Pair = [plain: string, polite: string, base: string | null];

function tail(stem: string, dict = stem + 'る'): Pair[] {
  return [
    [dict, stem + 'ます', dict],
    [stem + 'ない', stem + 'ません', stem + 'ない'],
    [stem + 'た', stem + 'ました', stem + 'た'],
    [stem + 'なかった', stem + 'ませんでした', stem + 'なかった'],
  ];
}

export function pairs(dict: string, group: Group): Pair[] {
  const v = stems(dict, group);
  const nai = dict === 'ある' ? 'ない' : v.nai + 'ない';
  const ask = (te: string): Pair[] => [
    [te, te + 'ください', null],
    [te + 'くれ', te + 'ください', null],
    [te + 'くれよ', te + 'ください', null],
    [te + 'ちょうだい', te + 'ください', null],
    [te + 'もらえる', te + 'もらえますか', null],
    [te + 'くれる', te + 'くれますか', null],
    [te + 'くれない', te + 'くれませんか', null],
  ];
  const list: Pair[] = [
    [dict, v.masu + 'ます', dict],
    [nai, v.masu + 'ません', nai],
    [past(v.te), v.masu + 'ました', past(v.te)],
    [nai.replace(/い$/, 'かった'), v.masu + 'ませんでした', nai.replace(/い$/, 'かった')],
    [v.will, v.masu + 'ましょう', null],
    [v.order, v.te + 'ください', null],
    [v.order + 'よ', v.te + 'ください', null],
    [dict + 'な', v.nai + 'ないでください', null],
    [v.nai + 'ないで', v.nai + 'ないでください', null],
    [v.masu + 'なさい', v.te + 'ください', null],
    [v.masu + 'たい', v.masu + 'たいです', v.masu + 'たい'],
    [v.masu + 'たくない', v.masu + 'たくないです', v.masu + 'たくない'],
    [v.nai + 'なければ', v.nai + 'なければなりません', v.nai + 'なければならない'],
    [v.nai + 'なくては', v.nai + 'なければなりません', v.nai + 'なければならない'],
    [v.te + 'いい', v.te + 'もいいですか', null],
    [v.te + 'もいい', v.te + 'もいいですか', null],
    [v.te + 'ある', v.te + 'あります', v.te + 'ある'],
    ...ask(v.te),
    ...tail(v.te + 'い'),
    [v.te + 'いろ', v.te + 'いてください', null],
    [v.te + 'いろよ', v.te + 'いてください', null],
    ...tail(v.make),
    ...ask(v.make + 'て'),
    [v.make + 'ろ', v.make + 'てください', null],
    [v.make + 'ろよ', v.make + 'てください', null],
    [v.te + 'しまう', v.te + 'しまいます', v.te + 'しまう'],
    [v.te + 'しまった', v.te + 'しまいました', v.te + 'しまった'],
    [v.te + 'おく', v.te + 'おきます', v.te + 'おく'],
    [v.te + 'おいた', v.te + 'おきました', v.te + 'おいた'],
    [v.te + 'おけ', v.te + 'おいてください', null],
    [v.te + 'みる', v.te + 'みます', v.te + 'みる'],
    [v.te + 'みたい', v.te + 'みたいです', v.te + 'みたい'],
    [v.te + 'くる', v.te + 'きます', v.te + 'くる'],
    [v.te + 'きた', v.te + 'きました', v.te + 'きた'],
    [v.te + 'いけ', v.te + 'いってください', null],
  ];
  // ある、できる、いる、わかる 沒有可能形
  if (!/^(ある|できる|いる|わかる|分かる|くれる|要る)$/.test(dict)) list.push(...tail(v.can), ...tail(v.done));
  return list;
}

/** 粗口語動詞 → 一般動詞：先把整句換成一般動詞，再改禮貌體 */
const SLANG: [string, Group, string, Group][] = [
  ['食う', 1, '食べる', 2],
  ['くう', 1, '食べる', 2],
  ['ぶっ壊す', 1, '壊す', 1],
  ['ぶっ倒す', 1, '倒す', 1],
];

let table: Map<string, Pair> | null = null;
/** 「沒辦法…」的普通形：食べられない、聞こえない。旅行時說出來多半是在求助，要接〜んですが */
export const cannot = new Set('わからない 分からない 間に合わない 聞こえない 見つからない 閉まらない 開かない 止まらない 足りない できない 要らない'.split(' '));
let slang: [RegExp, string][] | null = null;

/** 所有「普通形 → 禮貌體」對照，第一次用到才建立 */
export function politeTable(): Map<string, Pair> {
  if (table) return table;
  table = new Map();
  for (const item of LIST.split(' ')) {
    const [dict, g] = item.split(':');
    const group = Number(g) as Group;
    for (const p of pairs(dict, group)) if (!table.has(p[0])) table.set(p[0], p);
    if (!/^(ある|いる|くれる|要る)$/.test(dict)) cannot.add(stems(dict, group).can + 'ない');
  }
  return table;
}

export function plainVerbs(text: string): string {
  slang ??= SLANG.flatMap(([a, ga, b, gb]) => {
    const x = pairs(a, ga), y = pairs(b, gb);
    return x
      .map(([p], i) => [p, y[i][0]] as const)
      .sort((m, n) => n[0].length - m[0].length)
      .map(([from, to]) => [new RegExp((/^く/.test(from) ? '(?<![ぁ-ん])' : '') + from, 'g'), to] as [RegExp, string]);
  });
  let out = text;
  for (const [re, to] of slang) out = out.replace(re, to);
  return out;
}


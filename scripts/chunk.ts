// 自動切詞塊、標助詞功能。只標有把握的：は、を、も、へ 和條件、原因、轉折；に、が 看後面的動詞；で 不標。
export interface Token { surface_form: string; reading?: string; pos: string; pos_detail_1: string; pos_detail_2: string; pos_detail_3: string; conjugated_type: string; conjugated_form: string; basic_form: string }

const PASS = /^(歩く|通る|渡る|走る|過ぎる|曲がる|回る|散歩|登る|越える|進む|通り過ぎる)$/;
const LEAVE = /^(降りる|出る|離れる|出発|卒業|出かける|立つ)$/;
const LIKE = /^(好き|大好き|嫌い|上手|下手|得意|苦手|欲しい|ほしい|わかる|分かる|できる|出来る|必要|怖い|見える|聞こえる)$/;
const STAY = /^(ある|いる|住む|泊まる|座る|置く|並ぶ|残る|載る|立つ|とまる|停まる|貼る|書く)$/;
const REACH = /^(行く|来る|着く|到着|戻る|帰る|向かう|乗る|乗り換える|入る|届く|通う|寄る|集合|届ける|入れる|戻す|送る|出る|参る|伺う|いらっしゃる)$/;
const TIME = /^(時|日|月|年|曜日|分|時半|日間|前|後|朝|夜|昼|夕方|午前|午後|最後|最初|とき|ころ|頃|あと|まえ|うち|今度|週末|月曜日|火曜日|水曜日|木曜日|金曜日|土曜日|日曜日|正午|途中)$/;

const opens = (t: Token) => t.pos === '記号' && /^[「『（(]$/.test(t.surface_form);
const punct = (t: Token) => t.pos === '記号' && !opens(t);

/** 這個詞前面要不要切開 */
function starts(t: Token, p: Token | undefined, pp: Token | undefined): boolean {
  if (!p) return false;
  if (opens(p) || p.pos === '接頭詞') return false;
  if (opens(t)) return true;
  if (punct(t)) return false;
  if (punct(p)) return !/^[・〜～ー]$/.test(p.surface_form);
  if (t.surface_form === 'ご飯' && /^[朝昼夕晩]$/.test(p.surface_form)) return false; // 朝ご飯
  if (t.basic_form === 'いう' && p.surface_form === 'そう') return false; // そういえば
  if (t.basic_form === 'する' && (p.surface_form === 'もしか' || (p.conjugated_form === '連用形' && pp?.pos === '接頭詞'))) return false; // もしかすると、お借りする
  if (/^な/.test(t.surface_form) && (/ん$/.test(p.surface_form) || t.surface_form === 'な') && /動詞/.test(p.pos)) return false; // 帰んなきゃ、するな
  if (/^(いただく|いただける|もらう|もらえる)$/.test(t.basic_form) && p.pos_detail_1 === '接続助詞') return false; // 〜ていただけますか
  if (/^ー+$|^らん$/.test(t.surface_form) || (p.surface_form === 'らん' && t.surface_form === 'ない')) return false; // 〜らんない
  switch (t.pos) {
    case '名詞':
      if (/接尾|非自立|特殊/.test(t.pos_detail_1) || p.pos === '連体詞') return false;
      if (p.pos === '名詞' && p.pos_detail_1 !== '副詞可能' && p.pos_detail_1 !== '非自立') return false; // 複合名詞
      return true;
    case '動詞':
      if (/接尾|非自立/.test(t.pos_detail_1)) return false;
      if (/^(する|できる)$/.test(t.basic_form) && p.pos === '名詞' && /サ変接続|接尾/.test(p.pos_detail_1)) return false;
      if (/^(する|いたす)$/.test(t.basic_form) && p.pos === '名詞') return false;
      if (/^(する|なる)$/.test(t.basic_form) && (/^(と|に)$/.test(p.surface_form) || p.conjugated_form === '連用テ接続')) return false; // 〜ようとする、〜くなる
      return !(p.pos === '動詞' && p.conjugated_form === '連用形' && t.pos_detail_1 === '自立' && /^(始める|終わる|続ける|出す|直す|切る|過ぎる|合う|込む|忘れる)$/.test(t.basic_form));
    case '形容詞': return !/接尾|非自立/.test(t.pos_detail_1);
    case '副詞': case '連体詞': case '接続詞': case '感動詞': case '接頭詞': case 'フィラー': return true;
    default: return false;
  }
}

function roleOf(chunk: Token[], next: Token[] | undefined, after: Token[]): string | undefined {
  const words = chunk.filter(t => t.pos !== '記号');
  const last = words.at(-1), prev = words.at(-2);
  if (!last || last.pos !== '助詞') return undefined;
  const verb = next?.find(t => /動詞|形容詞|名詞/.test(t.pos) && !/助/.test(t.pos))?.basic_form ?? '';
  const s = last.surface_form, d = last.pos_detail_1;
  if (d === '格助詞') {
    if (s === 'を') {
      const v = after.find(t => t.pos === '動詞' || t.pos_detail_1 === 'サ変接続')?.basic_form ?? ''; // 「信号を右に曲がる」的動詞隔了一塊
      return PASS.test(v) ? '經過' : LEAVE.test(v) ? '起點' : '受詞';
    }
    if (s === 'が') return LIKE.test(verb) ? '對象' : '主語';
    if (s === 'へ') return '方向';
    if (s === 'に') return prev && TIME.test(prev.surface_form) ? '時間' : STAY.test(verb) ? '場所' : REACH.test(verb) ? '到達點' : undefined;
    return undefined;
  }
  if (d === '係助詞') return s === 'は' && prev?.pos !== '助詞' ? '主題' : s === 'も' && prev?.pos === '名詞' ? '也' : undefined;
  if (d === '連体化') return '修飾';
  if (d === '接続助詞') {
    if (s === 'ので' || s === 'から') return '原因';
    if (s === 'のに') return '轉折';
    if (s === 'ば' || (s === 'と' && prev && /動詞|助動詞|形容詞/.test(prev.pos))) return '條件';
    if (/^(けど|けれど|けれども|が)$/.test(s)) return next ? '轉折' : '前言';
  }
  return undefined;
}

/** 回傳每個分界的位置，以及那個詞塊的助詞功能 */
export function chunker(tokens: Token[]): { at: number; role?: string }[] {
  const groups: Token[][] = [];
  tokens.forEach((t, i) => { if (!groups.length || starts(t, tokens[i - 1], tokens[i - 2])) groups.push([t]); else groups.at(-1)!.push(t); });
  let at = 0;
  return groups.map((g, i) => { at += g.reduce((n, t) => n + t.surface_form.length, 0); return { at, role: roleOf(g, groups[i + 1], groups.slice(i + 1, i + 4).flat()) }; });
}

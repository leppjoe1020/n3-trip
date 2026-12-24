// 動漫語氣 → 課本形 → 旅行說法。沒有收錄的句子用規則推算，畫面上要標「規則推算」。
import { restore } from './contractions.ts';
import { cannot, plainVerbs, politeTable } from './verbs.ts';

export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: Record<Level, { zh: string; note: string }> = {
  1: { zh: '粗魯', note: '對陌生人說會起衝突' },
  2: { zh: '朋友間', note: '只對熟人說' },
  3: { zh: '課本禮貌體', note: '不失禮，但有點硬' },
  4: { zh: '旅行剛好', note: '對店員、站務員、路人都合適' },
  5: { zh: '鄭重', note: '正式場合，或要麻煩對方時' },
};

const SLANG: [RegExp, string, string][] = [
  [/(?<=[ぁ-ん一-龯])ちまっ(?=[たて])/g, 'てしまっ', 'ちまう 是てしまう 的粗口語'],
  [/(?<=ん)じまっ(?=[たて])/g, 'でしまっ', 'じまう 是でしまう 的粗口語'],
  [/ちまう/g, 'てしまう', 'ちまう 是てしまう 的粗口語'],
  [/(?<![そこあど])んな(?=[よ。！!]|$)/g, 'るな', 'る 變ん：触んな＝触るな'],
  [/(?<=[すく])ん(?=の[？?。]|だ)/g, 'る', 'る 變ん：すんの＝するの'],
  [/(?<=て)ろ(?=よ?[。！!]|$)/g, 'いろ', '待ってろ＝待っていろ'],
  [/([痛寒暑熱辛甘臭高安早速怖重近遠])っ(?=[。！!、]|$)/g, '$1い', 'い形容詞去い 加っ，是脫口而出的感嘆'],
  [/^じゃあ?な[、。！!]?/, 'では、', 'じゃあな 改では'],
  [/^おい[、,！!]?/, 'すみません、', 'おい 是粗魯的叫人，改すみません'],
  [/^(なあ|ねえ|ねぇ|なぁ)[、,]/, 'すみません、', '對陌生人開口用すみません'],
  [/お前の|おまえの|てめえの|あんたの/g, '', '「你的」直接省略，日文不說出來才自然'],
  [/(お前|おまえ|てめえ|てめぇ|あんた|貴様)(は|が|、)?/g, '', '「你」直接省略'],
  [/俺様|俺ら|俺たち/g, '私たち', '俺たち 改私たち'],
  [/俺|オレ|僕|ボク|あたし/g, '私', '俺、僕 改中性的私'],
  [/こいつ/g, 'これ', 'こいつ 改これ'],
  [/あいつ|そいつ/g, 'あの人', 'あいつ 改あの人'],
  [/マジで|まじで|ガチで/g, '本当に', 'マジで 改本当に'],
  [/めっちゃ|めちゃくちゃ|超(?=[^え])/g, 'とても', 'めっちゃ 改とても'],
  [/すげえ|すげー|すっげえ/g, 'すごい', 'すげえ 是すごい 的粗口語'],
  [/やべえ|やべー|やっべ[えー]?/g, 'やばい', 'やべえ＝やばい'],
  [/うめえ|うめー/g, 'おいしい', 'うめえ＝うまい，改おいしい'],
  [/うるせえ|うるせー/g, 'うるさい', 'うるせえ＝うるさい'],
  [/いてえ|いてー|痛え/g, '痛い', '痛え＝痛い'],
  [/でけえ|でかい/g, '大きい', 'でかい 改大きい'],
  [/腹(が)?(減った|へった)/g, 'お腹が空いた', '腹減った 改お腹が空いた'],
  [/飯|メシ/g, 'ご飯', '飯 改ご飯'],
  [/サンキュー|あざっす|あざす/g, 'ありがとうございます', '改成完整的道謝'],
  [/^(悪い|わりい|わりぃ|すまん|ごめん)(な|ね)?(?=[、。！!]|$)/, 'すみません', '道歉用すみません'],
  [/ちょうだい/g, 'ください', 'ちょうだい 改ください'],
];

const HARSH = /ねえ(?=[。！!？?ぞぜよの]|って|$)|^おい[、,！!]|(?<![そこあど])んな(?=[よ。！!]|$)|てめ|お前|おまえ|貴様|俺様|くそ|食[うえわ]|やが[るれ]|しろ|[せべけめれえ]ろ(?=よ?[。！!]|$)|[るくすむつぶぐう]な(?=よ?[。！!]|$)|うるせ|ちま[うっ]/;
const RUDE = /黙|死ね|殺|うるさ|うるせ|ふざけ|邪魔|くそ|バカ|馬鹿|アホ/;
const FORMAL = /いただけ(ません|ない)|いただいて|ございます|よろしい|でしょうか|いたします|おります|恐れ入り|申し訳/;
const SOFT = /すみません|んですが|もらえ|いただけ|かまいません|お手洗い|ごちそうさま|お世話に|でしょう|こちら|どちら/;
const POLITE = /(です|ます|ません|でした|ました|ください|ましょう)(か|ね|よ|が|けど)*(?=[。！!？?、…]|$)/;

/** 估算一句話的禮貌程度 */
export function politeness(text: string): Level {
  if (POLITE.test(text) || FORMAL.test(text)) return FORMAL.test(text) ? 5 : SOFT.test(text) ? 4 : 3;
  return HARSH.test(text) ? 1 : 2;
}

export interface Step {
  from: string;
  to: string;
  note: string;
}
export interface Translation {
  plain: string; // 還原後的普通形
  textbook: string; // 課本禮貌體
  travel: string; // 旅行說法
  steps: Step[];
  level: Level;
  /** 句尾有沒有認出來。false 時畫面要說明只還原了一部分 */
  sure: boolean;
  /** 內容本身就失禮，換成敬語也不能對人說 */
  rude: boolean;
}

const RULE_NOTE: Record<string, Step> = {
  nakucha: { from: 'なくちゃ', to: 'なくては', note: '「不…不行」，後面的いけない 省略了' },
  nakya: { from: 'なきゃ', to: 'なければ', note: '「不…不行」，後面的ならない 省略了' },
  'cha-ikenai': { from: 'ちゃいけない', to: 'てはいけない', note: 'ては 縮成ちゃ' },
  'ja-ikenai': { from: 'じゃいけない', to: 'ではいけない', note: 'では 縮成じゃ' },
  chau: { from: 'ちゃう', to: 'てしまう', note: 'てしまう 縮成ちゃう' },
  jau: { from: 'じゃう', to: 'でしまう', note: 'でしまう 縮成じゃう' },
  toku: { from: 'とく', to: 'ておく', note: 'ておく 縮成とく：先做好放著' },
  doku: { from: 'どく', to: 'でおく', note: 'でおく 縮成どく' },
  tageru: { from: 'たげる', to: 'てあげる', note: 'てあげる 縮成たげる' },
  tenno: { from: 'てんの', to: 'ているの', note: 'ている 的る 變成ん' },
  tenda: { from: 'てんだ', to: 'ているんだ', note: 'ている 的い 掉了，る 變ん' },
  teru: { from: 'てる', to: 'ている', note: '口語會把い 吃掉' },
  deru: { from: 'でる', to: 'でいる', note: '口語會把い 吃掉' },
  kunnai: { from: 'くんない', to: 'くれない', note: 'れ 變ん' },
  rannai: { from: 'らんない', to: 'られない', note: 'れ 變ん' },
  nnai: { from: 'んない', to: 'らない', note: 'ら 變ん' },
  'rya-pron': { from: 'こりゃ', to: 'これは', note: 'れは 縮成りゃ' },
  'rya-ba': { from: 'りゃ', to: 'れば', note: 'れば 縮成りゃ' },
  jan: { from: 'じゃん', to: 'ではないか', note: '「不是…嗎」' },
  janai: { from: 'じゃない', to: 'ではない', note: 'では 縮成じゃ' },
  nda: { from: 'んだ', to: 'のだ', note: 'の 變ん，解釋理由的語氣' },
  ndesu: { from: 'んです', to: 'のです', note: 'の 變ん，解釋理由的語氣' },
  nee: { from: 'ねえ', to: 'ない', note: 'ない 的粗口語' },
  toko: { from: 'とこ', to: 'ところ', note: 'ろ 省略' },
  mon: { from: 'もん', to: 'もの', note: 'の 變ん' },
};

/** 一句（不含標點）的句尾改成禮貌體 */
function predicate(body: string, ask: boolean): { polite: string; soft: string; sure: boolean } {
  const cutTail = (s: string) => s.replace(/(?<=.{2})(かよ|だろうが|だろ|っつの|ってば|わよ|わね|よね|よ|ぞ|ぜ|さ|わ)$/, '');
  let core = cutTail(body);
  let q = ask;
  if (/(ですか|ますか|ませんか|ましたか|でしたか|でしょうか)$/.test(core)) return { polite: core, soft: core, sure: true };
  if (/か$/.test(core)) { core = core.slice(0, -1); q = true; }

  // 〜のだ／〜の？：前面留普通形，改成〜んです
  const noda = core.match(/^(.+?)(のだ|んだ|の)$/);
  if (noda && noda[1].length > 1 && (noda[2] !== 'の' || q)) {
    const p = noda[1] + 'んです' + (q ? 'か' : '');
    return { polite: p, soft: q ? p : noda[1] + 'んですが…', sure: true };
  }
  if (/(です|ます|ません|でした|ました|ましょう|ください|ございます|でしょう)$/.test(core)) {
    return { polite: core + (q ? 'か' : ''), soft: core + (q ? 'か' : ''), sure: true };
  }

  const table = politeTable();
  for (let i = 0; i < core.length; i++) {
    const hit = table.get(core.slice(i));
    if (!hit) continue;
    const head = core.slice(0, i);
    const [, polite, plain] = hit;
    if (/ください$/.test(polite)) {
      return { polite: head + polite, soft: head + polite.replace(/ください$/, 'いただけますか'), sure: true };
    }
    if (/ますか$|ませんか$|ですか$/.test(polite)) return { polite: head + polite, soft: head + polite, sure: true };
    if (q) return { polite: head + polite + 'か', soft: head + polite + 'か', sure: true };
    const wants = plain && (/(たい|てしまった|でしまった|なければならない)$/.test(plain) || cannot.has(plain));
    return { polite: head + polite, soft: wants ? head + plain + 'んですが…' : head + polite, sure: true };
  }
  if (/だった$/.test(core)) return { polite: core.replace(/だった$/, 'でした') + (q ? 'か' : ''), soft: core.replace(/だった$/, 'でした') + (q ? 'か' : ''), sure: true };
  if (/だ$/.test(core)) {
    const p = core.replace(/だ$/, 'です');
    const isQ = q || /(どこ|何|なん|誰|だれ|いつ|どれ|どっち|いくら)だ$/.test(core);
    return { polite: p + (isQ ? 'か' : ''), soft: (isQ ? p.replace('どこです', 'どちらです') : p) + (isQ ? 'か' : ''), sure: true };
  }
  if (/(い|かった)$/.test(core)) return { polite: core + 'です' + (q ? 'か' : ''), soft: core + 'です' + (q ? 'か' : ''), sure: true };
  if (/ではないか$/.test(body)) return { polite: body.replace(/ではないか$/, 'ではありませんか'), soft: body.replace(/ではないか$/, 'ではありませんか'), sure: true };
  if (/(ます|ません|です)$/.test(core)) return { polite: core, soft: core, sure: true };
  if (/[\p{Script=Han}ァ-ヶー]$/u.test(core) || /(ここ|そこ|どこ|これ|それ|あれ|どれ|だれ|いつ|いくら)$/.test(core)) {
    return { polite: core + 'です' + (q ? 'か' : ''), soft: core + 'です' + (q ? 'か' : ''), sure: q };
  }
  return { polite: core, soft: core, sure: false };
}

export function translate(input: string): Translation {
  // 方括號、斜線這些是標記語法的符號，使用者打進來就拿掉，結果才能直接拿去朗讀和拆句
  const raw = input.normalize('NFKC').replace(/[[\]{}/^]/g, '').replace(/!/g, '！').replace(/\?/g, '？').trim();
  const steps: Step[] = [];
  const { out, hits } = restore(raw);
  for (const id of hits) steps.push(RULE_NOTE[id]);
  let text = out;
  for (const [re, to, note] of SLANG) {
    const m = text.match(re);
    if (!m) continue;
    text = text.replace(re, to);
    steps.push({ from: m[0].replace(/[、,]$/, ''), to: to.replace(/、$/, '') || '（省略）', note });
  }
  const swapped = plainVerbs(text);
  if (swapped !== text) steps.push({ from: '食う', to: '食べる', note: '食う 是粗口語，對外用食べる' });
  text = swapped
    .replace(/っ(?=[。！？、]|$)/g, '')
    .replace(/(?<=[いただるう])(よ|ぞ|ぜ)、/g, '。') // 〜よ、 其實是兩句話
    .replace(/^(うるさい|やばい|くそ)、/, '$1。')
    .replace(/(どこ|そこ|ここ)(?=[行置座泊入])/g, '$1に');

  const parts = text.match(/[^。！？]+[。！？…]*/g) ?? [text];
  let sure = true, soft = false;
  const polite: string[] = [], travel: string[] = [];
  for (const part of parts) {
    const [, body, end] = part.match(/^([\s\S]*?)([。！？…]*)$/)!;
    if (!body.trim()) continue;
    if (/^(すみません|ありがとうございます|はい|いいえ|では)、?$/.test(body)) {
      polite.push(body.replace(/、$/, '') + '。');
      travel.push(body.replace(/、$/, '') + '。');
      soft ||= body.startsWith('すみません');
      continue;
    }
    const lead = body.match(/^(すみません、|はい、|いいえ、|あの、|では、|じゃあ、)/)?.[0] ?? '';
    const ask = end.includes('？');
    const r = predicate(body.slice(lead.length), ask);
    // 句首「席、…」：問句、否定句和「私、」補は，讀起來才完整
    const topic = (s: string) => (ask || /ません|ない|^私/.test(s) ? s.replace(/^([^、は]{1,6})、(?!もう|すみ)/, '$1は') : s);
    r.polite = topic(r.polite);
    r.soft = topic(r.soft);
    sure &&= r.sure;
    const stop = (s: string) => (/か$/.test(s) ? '。' : s.endsWith('…') ? '' : '。');
    const head = lead;
    if (/^(うるさい|やばい|くそ)$/.test(body)) { polite.push(r.polite + stop(r.polite)); continue; } // 感嘆，旅行時不說出來
    polite.push((lead === 'すみません、' ? '' : head) + r.polite + stop(r.polite));
    const needs = /(か|ですが…)$/.test(r.soft) && !soft && !lead.startsWith('すみません');
    travel.push((needs ? 'すみません、' : head) + r.soft + stop(r.soft));
    soft ||= needs || lead.startsWith('すみません');
  }
  const nicer = travel.join('').replace(/いくらするんですか/g, 'いくらですか').replace(/トイレ/g, 'お手洗い').replace(/(?<!お)いくら/g, 'おいくら').replace(/もう一回/g, 'もう一度')
    .replace(/ちょっと待/g, '少し待').replace(/どこですか/g, 'どちらですか').replace(/お手洗い(?=どちら)/g, 'お手洗いは');
  return { plain: text, textbook: polite.join('').replace(/トイレ(?=どこ)/, 'トイレは'), travel: nicer, steps, level: politeness(raw), sure, rude: RUDE.test(raw) };
}


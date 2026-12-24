// 句型拆解。收錄的句子有人工標好的詞塊；自己輸入的句子用規則切，功能名稱只是推測。
import { HAN, parse, plain, type Chunk } from './ruby.ts';
import type { Markup, Role } from '../data/types.ts';

/** 每種助詞功能的一句話說明 */
export const ROLE_INFO: Record<Role, string> = {
  主題: '先講好「要談的是什麼」。は 後面可以停一下。',
  對比: '拿來和別的東西比：這個有，別的不一定。',
  主語: '做動作的人或狀態的主人，重點落在が 前面。',
  受詞: '動作直接碰到的東西。',
  對象: '動作朝向的人或物：給誰、對誰、趕上什麼。',
  動作者: '受身或拜託句裡，實際動手的那個人。',
  地點: '東西「在」哪裡，用に。',
  場所: '在哪裡「做」，用で。',
  到達點: '最後到哪裡，用に。',
  方向: '往哪個方向，へ 唸成 e。',
  經過: '從上面走過、穿過去的地方，用を。',
  起點: '從哪裡、從什麼時候開始。',
  終點: '持續到哪裡、到什麼時候為止。',
  期限: '在那之前要完成，用までに。',
  時間: '什麼時候發生。',
  手段: '用什麼方法、工具、材料。',
  原因: '因為這個，才有後面的結果。',
  狀態: '在什麼樣的狀態下。',
  範圍: '在哪個範圍裡面。',
  目的: '為了做什麼。',
  結果: '最後變成什麼、換成什麼。',
  一起: '和誰一起，或和什麼比。',
  並列: '把東西一個個列出來。',
  引用: '說的、想的、寫的內容。',
  條件: '「如果…」「一…就…」，後面才是重點，前面唸完停一下。',
  修飾: '用來說明後面的名詞，和名詞黏在一起唸，中間不要停。',
  也: '「也」，和前面提過的一樣。',
  強調: '特別加強語氣。',
  順序: '先做這個，再做下一個。',
  轉折: '後面會和你預期的相反。',
  前言: '先鋪陳狀況，還沒說完。語尾拉平，停一下再說重點。',
};

const PARTICLE = /^(は|が|を|に|で|と|へ|も|の|から|まで|までに|より|や|には|では|とは|にも|でも|への|からは|って)$/;
const GUESS: Record<string, string> = {
  は: '主題', が: '主語', を: '受詞', に: '對象、時間或到達點', で: '場所或手段', と: '一起或引用', へ: '方向', も: '也',
  の: '修飾', から: '起點或原因', まで: '終點', までに: '期限', より: '比較', や: '並列', には: '主題', では: '場所', にも: '也', でも: '轉折或「連…也」', って: '主題或引用',
};
const AUX = /^(です|ます|まし|た|だ|ませ|ん|か|ね|よ|て|で|い|いる|ある|な|ない|なかっ|たい|たく|う|よう|れる|られる|せる|させる|し|さ|しまっ|ください|もらえ|いただけ|くれ|くださっ|ちゃっ|ちゃう|じゃ|でしょ|でしょう|けど|ので|のに|し|たら|ば|ながら|そう|みたい|らしい)$/;

export interface SplitResult {
  chunks: Chunk[];
  /** true：規則切的，功能與讀音都只是推測 */
  guessed: boolean;
  /** true：詞塊是人工切的，但助詞功能是推測 */
  rolesGuessed: boolean;
}

/** 沒標功能的詞塊，看結尾的助詞猜一個 */
function guessRole(c: Chunk): Chunk {
  const last = c.toks.at(-1);
  if (c.role || !last || last.r !== undefined || c.toks.length < 2) return c;
  const m = last.t.replace(/[、。…！？]+$/, '').match(/^(は|が|を|に|で|と|へ|も|の|から|まで|までに|より|や|には|では|にも)$/);
  return m ? { ...c, role: GUESS[m[1]] } : c;
}

function words(text: string): string[] {
  const S = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (S) return [...new S('ja', { granularity: 'word' }).segment(text)].map(s => s.segment);
  // 沒有 Intl.Segmenter 的瀏覽器：字種改變就切
  return text.match(/[\p{Script=Han}々]+[ぁ-ん]?|[ァ-ヶー]+|[ぁ-ん]+?(?=[はがをにでともへの](?![ぁ-ん]))|[はがをにでともへの]|[ぁ-ん]+|[^\p{Script=Han}ぁ-んァ-ヶー]+/gu) ?? [text];
}

/** 前面是名詞時，這些字要黏上去：東京＋駅、二＋名 */
const SUFFIX = /^(駅|線|行き|方面|店|屋|ホテル|さん|様|円|人|名|時|分|日|月|年|階|番|号|室|口|側|枚|個|本|回|度|間|まい|こ)$/;

export function split(text: string, index: ReadingIndex, known?: Map<string, Markup>): SplitResult {
  const clean = text.normalize('NFKC').replace(/!/g, '！').replace(/\?/g, '？').replace(/,/g, '、').trim();
  const hit = known?.get(clean) ?? known?.get(clean + '。');
  if (hit) {
    const chunks = parse(hit);
    const marked = chunks.some(c => c.role);
    return { chunks: marked ? chunks : chunks.map(guessRole), guessed: false, rolesGuessed: !marked };
  }

  const groups: string[][] = [];
  let open = false; // 目前這塊還能不能接字
  for (const w of words(clean)) {
    const last = groups.at(-1);
    if (/^[、。！？…「」\s]+$/.test(w)) {
      if (last) last.push(w.trim());
      open = false;
      continue;
    }
    const sticks = PARTICLE.test(w) || AUX.test(w);
    if (last && (open || sticks) && (sticks || SUFFIX.test(w) || /^[ぁ-ん]+$/.test(w)) && !/[、。！？]$/.test(last.at(-1)!)) last.push(w);
    else groups.push([w]);
    open = !PARTICLE.test(w) || AUX.test(w);
  }
  const chunks = groups.filter(g => g.join('').trim()).map((g): Chunk => {
    const content = g.filter(w => !/^[、。！？…「」\s]*$/.test(w));
    const p = content.length > 1 ? content.at(-1)! : '';
    const toks = ruby(g.join(''), index);
    return { toks, text: g.join(''), kana: toks.map(t => t.r ?? t.t).join(''), key: false, role: PARTICLE.test(p) ? GUESS[p] : undefined };
  });
  return { chunks, guessed: true, rolesGuessed: true };
}

/** 用收錄過的讀音幫漢字標音。整串漢字都查得到、送假名也見過才標，否則留白，不亂猜 */
function ruby(text: string, { dict, okuri }: ReadingIndex): Chunk['toks'] {
  const out: Chunk['toks'] = [];
  for (const part of text.match(/[\p{Script=Han}々〆]+|[^\p{Script=Han}々〆]+/gu) ?? []) {
    const r = HAN.test(part[0]) ? dict.get(part) : undefined;
    const next = text[text.indexOf(part) + part.length] ?? '';
    const safe = r !== undefined && (part.length > 1 || okuri.has(part + next));
    out.push(safe ? { t: part, r, key: false } : { t: part, key: false });
  }
  return out;
}

export type Pause = 'none' | 'short' | 'long';

/** 詞塊後面要不要停：句號長停，逗號短停，助詞功能裡需要換氣的也短停 */
export function pauseAfter(c: Chunk, isLast: boolean): Pause {
  if (isLast) return 'none';
  if (/[。！？…]$/.test(c.text)) return 'long';
  if (/、$/.test(c.text)) return 'short';
  return 'none';
}

export const knownSentences = (lines: { jp: Markup }[]) => new Map(lines.map(l => [plain(l.jp), l.jp]));

export interface ReadingIndex {
  dict: Map<string, string>;
  /** 單一漢字＋後面那個字，例如「行く」「駅に」：同一個漢字接不同送假名，讀音可能不同 */
  okuri: Set<string>;
}

/** 全站出現過的「漢字 → 讀音」。同一個寫法有兩種讀音時不收，避免標錯 */
export function readingIndex(lines: { jp: Markup }[]): ReadingIndex {
  const seen = new Map<string, string | null>();
  const okuri = new Set<string>();
  for (const { jp } of lines) {
    const toks = parse(jp).flatMap(c => c.toks);
    toks.forEach((t, i) => {
      if (t.r === undefined) return;
      const old = seen.get(t.t);
      seen.set(t.t, old === undefined || old === t.r ? t.r : null);
      okuri.add(t.t + (toks[i + 1]?.t[0] ?? ''));
    });
  }
  return { dict: new Map([...seen].filter((x): x is [string, string] => x[1] !== null)), okuri };
}

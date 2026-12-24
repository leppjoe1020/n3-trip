// 聽寫填空：挖哪裡、怎麼對答案、邊打邊比對。純函式。
import { fromRomaji } from './romaji.ts';
import { PUNCT, parse, plain, toHira, type Chunk, type Tok } from './ruby.ts';
import { showsTag } from './trace.ts';
import { diff, inputUnits, readingDict } from './text.ts';
import { ROLE_INFO } from './split.ts';
import { TAGS, type GrammarTag, type Markup, type Role } from '../data/types.ts';

export type BlankKind = 'particle' | 'form';
export interface Blank {
  kind: BlankKind;
  answer: Markup;
  role?: Role;
}
export type Piece = { text: Tok[] } | { blank: number };
export interface DictationItem {
  pieces: Piece[];
  blanks: Blank[];
}

const PARTICLE = /(までに|まで|から|より|には|では|とは|にも|でも|へは|は|が|を|に|で|と|へ|も|の|や)([、。…！？]*)$/;
/** 這些功能的詞塊，結尾一定是助詞；條件、原因、前言之類的結尾是活用，不挖 */
const PARTICLE_ROLES = new Set<string>(['主題', '對比', '主語', '受詞', '對象', '動作者', '地點', '場所', '到達點', '方向', '經過', '起點', '終點', '期限', '時間', '手段', '範圍', '結果', '一起', '並列', '引用', '也', '修飾']);

const toMarkup = (toks: Tok[]): Markup => toks.map(t => (t.r !== undefined ? `${t.t}[${t.r}]` : t.t)).join('');

function particleOf(c: Chunk): { head: Tok[]; answer: string; tail: string } | null {
  if (!c.role || !PARTICLE_ROLES.has(c.role)) return null;
  const last = c.toks.at(-1)!;
  if (last.r !== undefined) return null;
  const m = last.t.match(PARTICLE);
  if (!m || (c.role === '修飾' && m[1] !== 'の')) return null;
  const head = last.t.slice(0, m.index);
  if (!head && c.toks.length === 1) return null; // 整塊只有助詞，沒有線索
  return { head: [...c.toks.slice(0, -1), ...(head ? [{ ...last, t: head }] : [])], answer: m[1], tail: m[2] };
}

/** 挖空。particle 最多挖 max 個，平均分散在句子裡；form 挖 {…} 標出的重點句型 */
export function makeItem(src: Markup, kind: BlankKind | 'both', max = 3, rnd: () => number = Math.random): DictationItem {
  const chunks = parse(src);
  const spots = chunks.map((c, i) => ({ i, p: particleOf(c) })).filter(x => x.p);
  const take = new Set(
    kind === 'form' ? [] : [...spots].sort(() => rnd() - 0.5).slice(0, kind === 'both' ? Math.max(1, max - 1) : max).map(x => x.i),
  );
  const pieces: Piece[] = [];
  const blanks: Blank[] = [];
  const text = (toks: Tok[]) => {
    if (!toks.length) return;
    const last = pieces.at(-1);
    if (last && 'text' in last) last.text.push(...toks);
    else pieces.push({ text: [...toks] });
  };
  let run: Tok[] = [];
  const closeRun = () => {
    if (!run.length) return;
    pieces.push({ blank: blanks.length });
    blanks.push({ kind: 'form', answer: toMarkup(run) });
    run = [];
  };
  chunks.forEach((c, i) => {
    const p = take.has(i) ? particleOf(c) : null;
    const toks = p ? p.head : c.toks;
    for (const t of toks) {
      if (t.key && kind !== 'particle') run.push(t);
      else { closeRun(); text([t]); }
    }
    if (p) {
      closeRun();
      pieces.push({ blank: blanks.length });
      blanks.push({ kind: 'particle', answer: p.answer, role: c.role as Role });
      if (p.tail) text([{ t: p.tail, key: false }]);
    }
  });
  closeRun();
  return { pieces, blanks };
}

/** 用羅馬字打助詞時，wa、o、e 就是は、を、へ */
const LATIN_PARTICLE: Record<string, string> = { wa: 'は', ha: 'は', o: 'を', wo: 'を', e: 'へ', he: 'へ', niwa: 'には', dewa: 'では', towa: 'とは' };
const clean = (s: string) => s.normalize('NFKC').trim();

export function checkBlank(input: string, b: Blank): boolean {
  const s = clean(input);
  if (!s) return false;
  if (b.kind === 'particle') {
    const latin = LATIN_PARTICLE[s.toLowerCase()];
    // は 和わ、を 和お 念起來一樣，寫法不同就算錯，這正是聽寫要練的
    return latin ? latin === b.answer : toHira(fromRomaji(s)).replace(PUNCT, '') === b.answer;
  }
  return diff(s, b.answer).exact;
}

export type LiveState = 'ok' | 'bad' | 'pending';
/** 邊打邊比：從頭對到第一個不一樣的地方。還沒打完的羅馬字先不判斷 */
export function liveDiff(input: string, b: Blank): { t: string; s: LiveState }[] {
  const s = clean(input);
  if (!s) return [];
  if (b.kind === 'particle' && /^[a-z]+$/i.test(s)) {
    const ok = checkBlank(s, b);
    return [{ t: s, s: ok ? 'ok' : s.length < 2 && !'aiueo'.includes(s.toLowerCase()) ? 'pending' : 'bad' }];
  }
  const half = s.match(/[bcdfghjklmnpqrstvwxyz]+$/i)?.[0] ?? '';
  const body = half ? s.slice(0, -half.length) : s;
  const want = parse(b.answer).map(c => c.toks.map(t => toHira(t.r ?? t.t)).join('')).join('').replace(PUNCT, '');
  let at = 0, broken = false;
  const out = inputUnits(body, readingDict(b.answer)).map((u): { t: string; s: LiveState } => {
    if (!u.k) return { t: u.t, s: broken ? 'bad' : 'ok' };
    if (!broken && want.startsWith(u.k, at)) { at += u.k.length; return { t: u.t, s: 'ok' }; }
    broken = true;
    return { t: u.t, s: 'bad' };
  });
  if (half) out.push({ t: half, s: broken ? 'bad' : 'pending' });
  return out;
}

const PARTICLE_TAG: Record<string, GrammarTag> = { は: 'wa-ga', が: 'wa-ga', に: 'ni-de', で: 'ni-de', には: 'ni-de', では: 'ni-de', まで: 'made', までに: 'made', を: 'pair' };
/** 這個空格對應哪個弱點標籤。句型空格要真的含有那個文法才算，不然 守って 寫錯會被記成「は／が 不熟」 */
export const blankTag = (b: Blank, cardTag?: GrammarTag): GrammarTag | undefined =>
  b.kind === 'particle' ? PARTICLE_TAG[b.answer] : cardTag && TAGS[cardTag].axis !== 'particle' && showsTag(cardTag, plain(b.answer)) ? cardTag : undefined;
export const blankNote = (b: Blank): string => (b.role ? `${b.role}：${ROLE_INFO[b.role]}` : '');

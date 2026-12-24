// 作答比對：正規化、逐字差異、相似度。漢字、假名、羅馬字三種寫法都收。
import { fromRomaji } from './romaji.ts';
import { PUNCT, parse, toHira } from './ruby.ts';
import type { Markup } from '../data/types.ts';

/** 一個顯示單位：畫面上的字＋它的讀音 */
export interface Unit {
  t: string;
  k: string;
}
export interface DiffUnit extends Unit {
  ok: boolean;
}

export const normKana = (s: string) => toHira(fromRomaji(s.normalize('NFKC'))).replace(PUNCT, '');

/** 標準句 → 單位。標點不參加比對 */
export function targetUnits(src: Markup): Unit[] {
  return parse(src).flatMap(c =>
    c.toks.flatMap(t => (t.r !== undefined ? [{ t: t.t, k: toHira(t.r) }] : [...t.t].map(ch => ({ t: ch, k: toHira(ch).replace(PUNCT, '') })))),
  );
}

/** 使用者打的字 → 單位。dict 是「漢字 → 讀音」，先放標準句裡的字，讀音才會一致 */
export function inputUnits(input: string, dict: Map<string, string>): Unit[] {
  const s = input.normalize('NFKC');
  const out: Unit[] = [];
  const longest = Math.max(1, ...[...dict.keys()].map(k => k.length));
  for (let i = 0; i < s.length; ) {
    const latin = s.slice(i).match(/^[A-Za-z'āīūēō-]+/)?.[0];
    if (latin && !dict.has(latin)) {
      for (const ch of toHira(fromRomaji(latin))) out.push({ t: ch, k: ch.replace(PUNCT, '') });
      i += latin.length;
      continue;
    }
    let n = Math.min(longest, s.length - i);
    while (n > 0 && !dict.has(s.slice(i, i + n))) n--;
    if (n > 0) {
      const t = s.slice(i, i + n);
      out.push({ t, k: dict.get(t)! });
      i += n;
    } else {
      const ch = String.fromCodePoint(s.codePointAt(i)!);
      out.push({ t: ch, k: toHira(ch).replace(PUNCT, '') });
      i += ch.length;
    }
  }
  return out;
}

export const readingDict = (src: Markup, base?: Map<string, string>) => {
  const d = new Map(base);
  for (const c of parse(src)) for (const t of c.toks) if (t.r !== undefined) d.set(t.t, toHira(t.r));
  return d;
};

/** 最長共同子序列，回傳兩邊各自對上的位置 */
function lcs(a: string, b: string): [Set<number>, Set<number>] {
  const w = b.length + 1;
  const L = new Uint16Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      L[i * w + j] = a[i] === b[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
  const A = new Set<number>(), B = new Set<number>();
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) { A.add(i++); B.add(j++); }
    else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) i++;
    else j++;
  }
  return [A, B];
}

const mark = (units: Unit[], hit: Set<number>): DiffUnit[] => {
  let p = 0;
  return units.map(u => {
    const at = Array.from(u.k, (_, i) => p + i);
    p += u.k.length;
    return { ...u, ok: at.every(i => hit.has(i)) };
  });
};

export interface Diff {
  mine: DiffUnit[];
  want: DiffUnit[];
  /** 0–1，兩句讀音的重疊程度 */
  similarity: number;
  exact: boolean;
}

/** 助詞用羅馬字打會變成わ、お、え；比對時當成同一個音 */
const loose = (s: string) => s.replace(/は/g, 'わ').replace(/を/g, 'お').replace(/へ/g, 'え');

export function diff(input: string, src: Markup, base?: Map<string, string>): Diff {
  const want = targetUnits(src);
  const mine = inputUnits(input, readingDict(src, base));
  const a = loose(mine.map(u => u.k).join('')), b = loose(want.map(u => u.k).join(''));
  const [A, B] = lcs(a, b);
  return {
    mine: mark(mine, A),
    want: mark(want, B),
    similarity: a.length + b.length ? (2 * A.size) / (a.length + b.length) : 1,
    exact: a === b,
  };
}

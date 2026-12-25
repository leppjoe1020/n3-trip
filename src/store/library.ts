// 執行時的內容庫：內建資料＋使用者匯入的內容包，附上各種索引。
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { freshOrder } from '../core/queue.ts';
import { knownSentences, readingIndex, type ReadingIndex } from '../core/split.ts';
import { allLines, animeLines, blindSpots, builtinCards, passages, wordItems } from '../data/content.ts';
import type { BlindSpot, ContextCard, DrillQuestion, GrammarTag, Line, Markup, Passage, ReadingQuestion, WordItem } from '../data/types.ts';
import { db, type CardRow, type PackRow } from './db.ts';

export interface Library {
  cards: ContextCard[];
  card: Map<string, ContextCard>;
  drill: Map<string, { spot: BlindSpot; q: DrillQuestion }>;
  lines: (Line & { id: string })[];
  line: Map<string, Line>;
  readings: ReadingIndex;
  known: Map<string, Markup>;
}

/** 讀解的生字：同一個字在好幾篇出現時，只算一張卡 */
export const readWords = new Map(passages.flatMap(p => p.words.map(w => [w.kanji, { word: w, passage: p }] as const)).reverse());
/** 單字表，和讀解生字不重複 */
export const wordBook = new Map<string, WordItem>(wordItems.map(w => [w.kanji, w]));
export const readQuestions = new Map<string, { passage: Passage; q: ReadingQuestion; n: number }>(passages.flatMap(p => p.questions.map((q, i) => [q.id, { passage: p, q, n: i + 1 }] as const)));

const drill = new Map(blindSpots.flatMap(spot => spot.drills.map(q => [q.id, { spot, q }] as const)));

export function buildLibrary(extra: ContextCard[]): Library {
  const have = new Set(builtinCards.map(c => c.id));
  const fresh = extra.filter(c => !have.has(c.id));
  const cards = [...builtinCards, ...fresh];
  const lines = allLines(fresh);
  let readings: ReadingIndex | undefined, known: Map<string, Markup> | undefined;
  return {
    cards, drill, lines,
    card: new Map(cards.map(c => [c.id, c])),
    line: new Map(lines.map(l => [l.id, l])),
    // 只有「拆句子」用得到，要用時才建，開 App 才不會變慢
    get readings() { return (readings ??= readingIndex(lines)); },
    get known() { return (known ??= knownSentences(lines)); },
  };
}

let first: PackRow[] = [];
/** 畫面出來之前先讀好匯入的內容包，第一輪卡片才不會漏掉它們 */
export const loadPacks = async () => { first = await db.packs.toArray().catch(() => []); };

// 好幾個元件會同時要內容庫，同一批內容包只建一次索引
let memo: { packs: PackRow[]; lib: Library } | null = null;
const libraryOf = (packs: PackRow[]): Library => {
  if (memo && memo.packs.length === packs.length && memo.packs.every((p, i) => p.id === packs[i].id && p.at === packs[i].at)) return memo.lib;
  memo = { packs, lib: buildLibrary(packs.flatMap(p => p.data.cards)) };
  return memo.lib;
};

export function useLibrary(): Library {
  const packs = useLiveQuery(() => db.packs.toArray(), [], first);
  return useMemo(() => libraryOf(packs), [packs]);
}

/** 還沒學過的新卡，照順序排好。have：已經有紀錄的卡片代號；reach：考前學得到幾成 */
export const freshIds = (lib: Library, weak: Set<GrammarTag>, have: ReadonlySet<string>, reach = 1): string[] =>
  freshOrder(lib.cards, weak, [...wordBook.keys()], reach).map(id => (id.startsWith('word:') ? id : `ctx:${id}`)).filter(id => !have.has(id));
const isNew = (r: Pick<CardRow, 'kind' | 'ref'>) => r.kind === 'ctx' || (r.kind === 'word' && wordBook.has(r.ref));
/** 學過幾張（語境卡加單字表） */
export const countNew = (rows: CardRow[]) => rows.filter(isNew).length;
export const learnedNew = async () => countNew(await db.cards.where('kind').anyOf('ctx', 'word').toArray());
/** 語境卡加單字，總共幾張 */
export const totalNew = (lib: Library) => lib.cards.length + wordBook.size;

/** 卡片的內容還在不在（內容包可能被移除） */
export const hasContent = (r: Pick<CardRow, 'kind' | 'ref'>, lib: Library): boolean =>
  r.kind === 'listen' || r.kind === 'quiz' ? false : r.kind === 'ctx' ? lib.card.has(r.ref) : r.kind === 'word' ? readWords.has(r.ref) || wordBook.has(r.ref) : r.kind === 'read' ? readQuestions.has(r.ref) : r.kind === 'drill' ? lib.drill.has(r.ref) : r.kind === 'line' ? lib.line.has(r.ref) : animeLines.some(a => a.id === r.ref);

// 種子資料＋擴充批次。App 與檢查腳本都從這裡拿內容。
import { animeLines, blindSpots, contextCards, missions } from './seedData.ts';
import passagesJson from './passages.json' with { type: 'json' };
import wordsJson from './words.json' with { type: 'json' };
import listeningJson from './listening.json' with { type: 'json' };
import quizJson from './quiz.json' with { type: 'json' };
import type { CardBatch, ContextCard, Line, ListenItem, Markup, Passage, QuizItem, WordItem } from './types.ts';

// Vite 會把 batches/*.json 打包進來。用 Node 直接執行腳本時沒有 import.meta.env，由腳本自己讀檔。
// 不能用 typeof import.meta.glob 判斷：它只在建置時被改寫，正式版執行時並不存在，批次會整批消失
const globbed: Record<string, { default: CardBatch }> = import.meta.env ? import.meta.glob('./batches/*.json', { eager: true }) : {};
export const batchCards: ContextCard[] = Object.values(globbed).flatMap(m => m.default.cards);

export const builtinCards: ContextCard[] = [...contextCards, ...batchCards];
export { animeLines, blindSpots, missions };
export const passages = passagesJson as Passage[];
export const wordItems = wordsJson as WordItem[];
export const listening = listeningJson as ListenItem[];
export const quiz = quizJson as QuizItem[];

export const cardLines = (c: ContextCard): { from: 'textbook' | 'anime' | 'travel'; jp: Markup; zh: string }[] => [
  { from: 'textbook', ...c.textbook_example },
  { from: 'anime', ...c.anime_casual_example },
  { from: 'travel', ...c.solo_travel_example },
];

export function allLines(extra: ContextCard[] = []): (Line & { id: string })[] {
  const out: (Line & { id: string })[] = [];
  for (const c of [...builtinCards, ...extra]) for (const l of cardLines(c)) out.push({ id: `${c.id}.${l.from}`, jp: l.jp, zh: l.zh });
  for (const b of blindSpots) {
    b.contrast.forEach((l, i) => out.push({ id: `${b.id}.contrast${i}`, jp: l.jp, zh: l.zh }));
    for (const q of b.drills) {
      const right = q.options.find(o => o.ok)!;
      out.push({ id: q.id, jp: q.jp.replace('（　）', right.text), zh: q.zh });
    }
  }
  for (const m of missions) {
    m.turns.forEach((t, i) => {
      out.push({ id: `${m.id}.${i}.npc`, jp: t.npc.jp, zh: t.npc.zh });
      t.options.forEach((o, j) => {
        out.push({ id: `${m.id}.${i}.${j}`, jp: o.jp, zh: o.zh });
        if (o.reply) out.push({ id: `${m.id}.${i}.${j}.reply`, jp: o.reply.jp, zh: o.reply.zh });
      });
    });
    out.push({ id: `${m.id}.ending`, jp: m.ending.jp, zh: m.ending.zh });
  }
  for (const a of animeLines) for (const k of ['anime', 'textbook', 'travel'] as const) out.push({ id: `${a.id}.${k}`, jp: a[k].jp, zh: a.zh });
  for (const w of wordItems) out.push({ id: `word:${w.kanji}`, jp: w.jp, zh: w.jz });
  return out;
}

/** 聽解要播的每一句。旁白和女生用原聲，男生壓低音高 */
export const listenLines = (): { id: string; jp: Markup; who: 'm' | 'f' }[] =>
  listening.flatMap(x => [
    { id: `${x.id}.n`, jp: x.intro.jp, who: 'f' as const },
    ...x.lines.map((l, i) => ({ id: `${x.id}.${i}`, jp: l.jp, who: l.who === 'M' ? ('m' as const) : ('f' as const) })),
    ...(x.ask ? [{ id: `${x.id}.q`, jp: x.ask.jp, who: 'f' as const }] : []),
    // task 和 point 的選項用看的，其他用聽的
    ...x.options.map((o, i) => ({ id: `${x.id}.o${i}`, jp: o.text, who: replyVoice(x) })),
  ]);
/** 考題的日文，給讀音檢查用。漢字讀音和寫法的選項故意是錯的，不檢查 */
export const quizLines = (): { id: string; jp: Markup }[] =>
  quiz.flatMap(x => [
    ...(x.passage ? (x.blank === 1 ? x.passage.map((l, i) => ({ id: `${x.id}.p${i}`, jp: l.jp })) : []) : [{ id: x.id, jp: x.jp }]),
    ...(x.type === 'yomi' || x.type === 'hyoki' ? [] : x.options.map((o, i) => ({ id: `${x.id}.o${i}`, jp: o.text }))),
  ]);
/** 即時応答的回答由另一個人說；其他題型的選項由旁白唸 */
export const replyVoice = (x: ListenItem): 'm' | 'f' => (x.type === 'reply' && x.lines.at(-1)?.who === 'F' ? 'm' : 'f');

/** 讀解的所有日文，給讀音檢查用。文章太長，不拿去當跟讀和聽寫的題目 */
export const passageLines = (): { id: string; jp: Markup }[] =>
  passages.flatMap(p => [
    { id: `${p.id}.title`, jp: p.title },
    ...p.docs.flatMap(d => [{ id: `${p.id}.from`, jp: d.from }, ...d.lines.flatMap(l => l.jp.map(jp => ({ id: `${p.id}.${l.id}`, jp })))]),
    ...p.questions.flatMap(q => [{ id: q.id, jp: q.ask }, ...q.options.map(o => ({ id: q.id, jp: o.text }))]),
  ]);

// 種子資料＋擴充批次。App 與檢查腳本都從這裡拿內容。
import { animeLines, blindSpots, contextCards, missions } from './seedData.ts';
import type { CardBatch, ContextCard, Line, Markup } from './types.ts';

// Vite 會把 batches/*.json 打包進來。用 Node 直接執行腳本時沒有 import.meta.env，由腳本自己讀檔。
// 不能用 typeof import.meta.glob 判斷：它只在建置時被改寫，正式版執行時並不存在，批次會整批消失
const globbed: Record<string, { default: CardBatch }> = import.meta.env ? import.meta.glob('./batches/*.json', { eager: true }) : {};
export const batchCards: ContextCard[] = Object.values(globbed).flatMap(m => m.default.cards);

export const builtinCards: ContextCard[] = [...contextCards, ...batchCards];
export { animeLines, blindSpots, missions };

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
  return out;
}

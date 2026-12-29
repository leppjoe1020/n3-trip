// 虛擬學習者：從今天模擬到考試日，看複習量會不會雪崩、教材學不學得完、停了之後回得來嗎。
//   node scripts/simulate.ts            印出表格
//   node scripts/simulate.ts --weeks    加印每週的量
// 排程用的是網站實際的程式（core/session、pace、queue、srs、route），只有「人」是假的。
//
// 人的記憶用 FSRS-5 的公開預設參數（open-spaced-repetition，由大量真實複習紀錄擬合），
// 和網站自己的排程法（SM-2 變體）無關，才不會自己考自己。
import { MIN_ITEMS, reachShare } from '../src/core/forecast.ts';
import { comeback } from '../src/core/pace.ts';
import { freshOrder } from '../src/core/queue.ts';
import { dayOf, plan } from '../src/core/route.ts';
import { session } from '../src/core/session.ts';
import { SRS, newState, review, tuneModifier, type Grade } from '../src/core/srs.ts';
import { listenToday, quizToday } from '../src/core/listen.ts';
import { LONG_COVERS, nextPassage, visible, type ReadResult } from '../src/core/reading.ts';
import { builtinCards, passages, wordItems } from '../src/data/content.ts';
import type { CardRow, DayRow, Station } from '../src/store/db.ts';
import { readBatches } from './lib.ts';

/** 全部的語境卡。測試裡 Vite 已經把各批次包進來，直接用 Node 跑時要自己讀檔 */
const cards = [...new Map([...builtinCards, ...readBatches().flatMap(b => b.data.cards)].map(c => [c.id, c])).values()];

const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898];
interface Memory { s: number; d: number; last: number }
const recall = (m: Memory, day: number) => (1 + ((19 / 81) * Math.max(0, day - m.last)) / m.s) ** -0.5;
const clampD = (d: number) => Math.min(10, Math.max(1, d));
const d0 = (g: number) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
/** g：1 忘了、2 勉強、3 記得、4 秒答 */
function learn(m: Memory | undefined, g: number, day: number): Memory {
  if (!m) return { s: W[g - 1], d: d0(g), last: day };
  if (m.last === day) return m; // 同一天再看一次，保守地當作沒有幫助
  const r = recall(m, day);
  const d = clampD(W[7] * d0(4) + (1 - W[7]) * (m.d - W[6] * (g - 3) * ((10 - m.d) / 9)));
  const s = g === 1
    ? Math.min(m.s, W[11] * m.d ** -W[12] * ((m.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)))
    : m.s * (1 + Math.exp(W[8]) * (11 - m.d) * m.s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : g === 4 ? W[16] : 1));
  return { s: Math.max(0.1, s), d, last: day };
}
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

export interface Learner {
  id: string;
  zh: string;
  what: string;
  setsPerDay: 1 | 2 | 3 | 4;
  /** 這一天做幾份。0＝沒來。n：第幾天（從 0 開始） */
  does: (n: number, day: number, chance: () => number) => number;
}
const weekday = (day: number) => (day + 4) % 7; // 0＝星期日
export const LEARNERS: Learner[] = [
  { id: 'steady', zh: '認真型', what: '每天三份，每月漏一兩天', setsPerDay: 3, does: (_n, _d, chance) => (chance() < 0.05 ? 0 : 3) },
  { id: 'fits', zh: '三天打魚型', what: '來三天、停兩天，來的時候做兩份', setsPerDay: 3, does: n => (n % 5 < 3 ? 2 : 0) },
  { id: 'break', zh: '中斷兩週型', what: '平常每天兩份，二月和四月底各停兩週', setsPerDay: 2, does: n => ((n >= 50 && n < 64) || (n >= 120 && n < 134) ? 0 : 2) },
  { id: 'commute', zh: '通勤 15 分鐘型', what: '週一到週五，一天一份', setsPerDay: 1, does: (_n, day) => (weekday(day) === 0 || weekday(day) === 6 ? 0 : 1) },
];

export interface SimDay {
  day: number;
  sets: number;
  cards: number;
  fresh: number;
  minutes: number;
  /** 答對幾張 */
  ok: number;
  /** 收工時還有幾張到期沒看 */
  backlog: number;
  back: 0 | 1 | 2;
}
export interface SimResult {
  learner: Learner;
  days: SimDay[];
  total: number;
  /** 考前四週時學過幾張、考試當天學過幾張 */
  learned: number;
  /** N3 句型卡學過幾張、一共幾張 */
  grammar: [number, number];
  /** 考試當天，學過的平均記得幾成（真實記憶，不是排程以為的） */
  memory: number;
  /** 考試當天真正記得的張數 */
  solid: number;
  /** 複習時答對幾成（隔天以後的） */
  kept: number;
  leeches: number;
  /** 做過幾題第一次作答，夠不夠首頁估分 */
  enough: number | null;
  /** 讀了幾篇（不重複）、其中長文幾篇 */
  reads: [number, number];
  /** 碰過幾種考題題型、幾種聽解題型 */
  types: [number, number];
}

/** 每張卡幾秒：想起來、忘了（還會在同一輪再出現）、新的 */
const SECS = { ok: 9, ng: 22, fresh: 24 };
/** 其他站各幾分鐘 */
const MIN: Record<Station, number> = { warmup: 3, cards: 0, shadow: 3, trip: 3, dictation: 5, read: 4, listen: 4, quiz: 4, anime: 3 };

export function simulate(who: Learner, { start = dayOf('2026-12-26'), exam = dayOf('2027-07-04'), seed = 1 } = {}): SimResult {
  const chance = rng(seed);
  const rows = new Map<string, CardRow>(), mem = new Map<string, Memory>();
  const days: DayRow[] = [], out: SimDay[] = [];
  const words = wordItems.map(w => w.kanji), total = cards.length + words.length;
  const order = (reach: number) => freshOrder(cards, new Set(), words, reach).map(id => (id.startsWith('word:') ? id : `ctx:${id}`));
  const isNew = (id: string) => /^(ctx|word):/.test(id);
  const mature: boolean[] = [];
  let modifier = 1, tuned = start, extra = 0, kept = 0, reviews = 0, asked = { lang: 0, reading: 0, listening: 0 }, enough: number | null = null, learnedByFinal = 0;
  const reads = new Map<string, ReadResult>(), papers = visible(passages, new Set()), seenQuiz = new Set<string>(), seenListen = new Set<string>();

  const answer = (id: string, day: number, row: DayRow): number => {
    const m = mem.get(id), old = rows.get(id), first = !old || old.state.last === null;
    let g: Grade;
    if (!m) { const x = chance(); g = x < 0.35 ? 0 : x < 0.5 ? 1 : x < 0.9 ? 2 : 3; } // 新卡：三成五完全沒見過
    else if (chance() < recall(m, day)) { const x = chance(); g = x < 0.15 ? 1 : x < 0.9 ? 2 : 3; }
    else g = 0;
    if (old && old.state.last !== null && day > old.state.last) {
      reviews++; if (g) kept++;
      if (day - old.state.last >= 15) mature.push(g > 0);
    }
    const before = old?.state ?? newState(day), state = review(before, g, day, modifier);
    rows.set(id, {
      id, kind: id.slice(0, id.indexOf(':')) as CardRow['kind'], ref: id.slice(id.indexOf(':') + 1), state,
      priority: g === 0 ? 1 : 0, addedAt: 0,
      status: state.lapses >= SRS.leechLapses && state.lapses > before.lapses ? 'leech' : (old?.status ?? 'active'),
    });
    mem.set(id, learn(m, g + 1, day));
    if (!old && isNew(id)) row.newCards++;
    if (g) row.ok++; else row.ng++;
    return first ? SECS.fresh : g ? SECS.ok : SECS.ng;
  };

  for (let day = start, n = 0; day < exam; day++, n++) {
    if (day === exam - 28) learnedByFinal = [...rows.values()].filter(r => isNew(r.id)).length;
    const does = who.does(n, day, chance);
    const back = comeback(days, day);
    const row: DayRow = { day, seconds: 0, done: {}, newCards: 0, ok: 0, ng: 0 };
    let shown = 0;
    if (does) {
      if (day - tuned >= 7) { modifier = tuneModifier(modifier, mature.slice(-200).filter(Boolean).length, Math.min(200, mature.length)); tuned = day; }
      const sets = back ? 1 : does;
      const p = plan({}, who.setsPerDay, { today: day, back: !!back });
      const stops = p.stops.filter(s => s.set < sets);
      for (const [i, stop] of stops.entries()) {
        if (stop.station === LONG_COVERS && row.done[LONG_COVERS]) continue; // 長文已經抵掉這一站
        if (stop.station === 'cards') {
          const reach = reachShare({ today: day, exam, days: [...days, row], learned: [...rows.keys()].filter(isNew).length, total });
          const s = session({ rows: [...rows.values()], fresh: order(reach).filter(id => !rows.has(id)), days: [...days, row], today: day, exam, setsPerDay: who.setsPerDay });
          for (const id of s.ids) row.seconds += answer(id, day, row);
          shown += s.ids.length;
        } else {
          row.seconds += MIN[stop.station] * 60;
          if (stop.station === 'quiz') quizToday(day).flat().forEach(t => seenQuiz.add(t));
          if (stop.station === 'listen') listenToday(day).flat().forEach(t => seenListen.add(t));
          if (stop.station === 'read') {
            const roomy = stops.slice(i).some(s => s.station === LONG_COVERS) && !row.done[LONG_COVERS];
            const x = nextPassage(papers, reads, roomy);
            reads.set(x.id, { id: x.id, ok: 1, total: 2, secs: x.seconds, at: n, times: 1, traps: {} });
            if (x.kind === 'long') { row.seconds += x.seconds - MIN.read * 60; row.done[LONG_COVERS] = 1; }
          }
          // 其他站答錯的也會變成卡片：暖身約 1.5 張、聽寫和讀解各約 1 張
          const add = stop.station === 'warmup' ? (chance() < 0.5 ? 2 : 1) : stop.station === 'dictation' || stop.station === 'read' ? 1 : 0;
          for (let k = 0; k < add; k++) { const id = `line:x${extra++}`; rows.set(id, { id, kind: 'line', ref: id, state: { ...newState(day), interval: 1, due: day + 1 }, priority: 1, status: 'active', addedAt: 0 }); }
          if (stop.station === 'quiz') asked.lang += 6;
          if (stop.station === 'read') asked.reading += 2;
          if (stop.station === 'listen') asked.listening += 4;
        }
        row.done[stop.station] = (row.done[stop.station] ?? 0) + 1;
      }
      days.push(row);
      if (enough === null && Object.values(asked).every(x => x >= MIN_ITEMS)) enough = n + 1;
    }
    const backlog = [...rows.values()].filter(r => r.status === 'active' && r.state.interval > 0 && r.state.due <= day).length;
    out.push({ day, sets: does && back ? 1 : does, cards: shown, fresh: row.newCards, minutes: row.seconds / 60, ok: row.ok, backlog, back: does && back ? back.nth : 0 });
  }
  const mine = [...rows.keys()].filter(isNew);
  const sum = mine.reduce((a, id) => a + recall(mem.get(id)!, exam), 0);
  return {
    learner: who, days: out, total, learned: learnedByFinal,
    grammar: [cards.filter(c => c.group === 'grammar' && rows.has(`ctx:${c.id}`)).length, cards.filter(c => c.group === 'grammar').length],
    memory: sum / mine.length, solid: Math.round(sum), kept: kept / reviews, leeches: [...rows.values()].filter(r => r.status === 'leech').length, enough,
    reads: [reads.size, papers.filter(p => p.kind === 'long' && reads.has(p.id)).length], types: [seenQuiz.size, seenListen.size],
  };
}

export const summary = (r: SimResult) => {
  const on = r.days.filter(d => d.sets > 0), sorted = (f: (d: SimDay) => number) => on.map(f).sort((a, b) => a - b);
  const q = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.floor(xs.length * p))];
  const cards = sorted(d => d.cards), mins = sorted(d => d.minutes);
  const back = r.days.filter(d => d.back === 1);
  // 回來之後，幾天內把積欠的還完
  const clear = back.map(b => { const i = r.days.indexOf(b), j = r.days.findIndex((d, k) => k >= i && d.sets > 0 && d.backlog <= 5); return j < 0 ? Infinity : j - i + 1; });
  return {
    came: on.length, cardsMid: q(cards, 0.5), cardsTop: cards.at(-1)!, minMid: Math.round(q(mins, 0.5)), minTop: Math.round(mins.at(-1)!),
    backlogMax: Math.max(...r.days.map(d => d.backlog)), backlogEnd: r.days.at(-1)!.backlog,
    back: back.length ? { times: back.length, cards: Math.max(...back.map(d => d.cards)), minutes: Math.round(Math.max(...back.map(d => d.minutes))), ok: Math.min(...back.map(d => d.ok / d.cards)), clear: Math.max(...clear) } : null,
  };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  for (const who of LEARNERS) {
    const r = simulate(who), s = summary(r);
    console.log(`${who.zh}（${who.what}）`);
    console.log(`  來 ${s.came}／${r.days.length} 天，一天中位數 ${s.cardsMid} 張、${s.minMid} 分鐘；最多的一天 ${s.cardsTop} 張、${s.minTop} 分鐘`);
    console.log(`  考前四週學過 ${r.learned}／${r.total}（${pct(r.learned / r.total)}），N3 句型 ${r.grammar[0]}／${r.grammar[1]}；考試當天學過的平均記得 ${pct(r.memory)}，約 ${r.solid} 張；複習答對 ${pct(r.kept)}；卡住 ${r.leeches} 張`);
    console.log(`  積欠最多 ${s.backlogMax} 張，考前一天 ${s.backlogEnd} 張${s.back ? `；回來第一天最多 ${s.back.cards} 張、${s.back.minutes} 分鐘，至少答對 ${pct(s.back.ok)}，最慢 ${s.back.clear} 天還清（中斷 ${s.back.times} 次）` : ''}；第 ${r.enough} 天起首頁估得出分數`);
    console.log(`  讀解讀過 ${r.reads[0]} 篇（長文 ${r.reads[1]}），考題題型碰過 ${r.types[0]}／8 種，聽解 ${r.types[1]}／5 種`);
    if (process.argv.includes('--weeks')) {
      for (let w = 0; w * 7 < r.days.length; w++) {
        const ds = r.days.slice(w * 7, w * 7 + 7), on = ds.filter(d => d.sets);
        const avg = (f: (d: SimDay) => number) => Math.round(on.reduce((a, d) => a + f(d), 0) / Math.max(1, on.length));
        console.log(`    第 ${String(w + 1).padStart(2)} 週  來 ${on.length} 天  平均 ${String(avg(d => d.cards)).padStart(3)} 張／${String(avg(d => d.minutes)).padStart(2)} 分  新 ${String(ds.reduce((a, d) => a + d.fresh, 0)).padStart(3)}  積欠 ${ds.at(-1)!.backlog}`);
      }
    }
  }
}

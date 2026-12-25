// 首頁那一句：照這樣下去，考試會不會過？差在哪？
//
// 估法（全部公開在首頁「怎麼估的」）：
//   現在 ＝ 最近 40 題「第一次作答」的對錯，扣掉四選一猜得到的部分，換算成 0–60 分。題數越少，範圍越寬。
//   考前 ＝ 現在 ＋ 考前補得起來的部分。把教材全部學完也記住，中間程度的人每科大約加 12 分，
//          很低或很高的人加得少（同樣的進步，兩端換到的分數本來就少）。再乘上「剩下的教材學得完幾成」
//          和「複習記得幾成」。學過不等於考得出來，所以範圍的下限只算四成。
//          「12 分」是假設，不是統計：這套教材的單字約涵蓋 N3 的六成、句型接近全部（docs/SCOPE.md）。
// 樣本不夠就說不知道，不用平均值充數。純函式。
import type { DayRow } from '../store/db.ts';
import { FINAL_DAYS } from './pace.ts';
import { PASS_EACH, PASS_TOTAL, scaled, sumScores, type Score, type Subject } from './mock.ts';

export interface Count { ok: number; total: number }

/** 每科至少要幾題，才開始估分 */
export const MIN_ITEMS = 8;
/** 看最近幾題 */
export const RECENT_ITEMS = 40;
/** 看最近幾天的步調。四週夠長，中間停過一次也不會整個被那幾天拉垮 */
export const RECENT_DAYS = 28;
/** 教材全部學完並記住，每科在中間程度（30 分）時大約加幾分 */
export const FULL_GAIN = 12;
/** 補起來的分數，考場上拿得到幾成：保守、中間、全部 */
const GAIN = { lo: 0.4, mid: 0.7, hi: 1 } as const;
/** 複習紀錄還不夠時，先假設記得八成五 */
const KEEP_DEFAULT = 0.85, KEEP_MIN = 30;

const SUBJECTS: Subject[] = ['lang', 'reading', 'listening'];

export interface ForecastInput {
  today: number;
  exam: number;
  days: DayRow[];
  /** 新教材（卡片加單字）：學過幾張、總共幾張 */
  learned: number;
  total: number;
  /** 各科最近的第一次作答 */
  seen: Record<Subject, Count>;
  /** 隔天以後的複習，記得幾張 */
  kept: Count;
  /** 中斷後剛回來的那兩天：不列步調的問題，先來再說 */
  back?: boolean;
  /** 下一次考試的日序。這次把握不大時，順便算算看那一次 */
  next?: number;
}

export interface Tempo {
  /** 看了幾天，其中來了幾天 */
  span: number;
  came: number;
  /** 平均每天學幾張新的（沒來的日子也算進去） */
  perDay: number;
  /** 還可以放新教材的天數。0＝已經進入總複習 */
  daysLeft: number;
  /** 照這個速度，總複習開始時會學到幾張 */
  reach: number;
  total: number;
  /** 要全部學完，平均每天要幾張 */
  need: number;
  /** 開始不到三天，還看不出步調，先假設每天都照排的做 */
  assumed: boolean;
}

export type Level = 'unknown' | 'safe' | 'close' | 'short' | 'far';
export interface Gap {
  kind: 'subject' | 'pace' | 'keep' | 'days';
  text: string;
  todo: string;
  hash: string;
}
export interface Forecast {
  level: Level;
  now: Record<Subject, Score | null>;
  then: Record<Subject, Score | null>;
  /** 考前的總分範圍；有任何一科還不能估就是 null */
  sum: Pick<Score, 'lo' | 'mid' | 'hi'> | null;
  tempo: Tempo;
  /** 剩下的新教材學得完幾成 */
  share: number;
  keep: { rate: number; measured: boolean };
  gaps: Gap[];
  /** 同樣的步調，等到下一次考試會好一點的話，那一次的結論 */
  later: Level | null;
}

const came = (d: DayRow) => d.seconds >= 180 || Object.values(d.done).some(Boolean);

export function tempo({ today, exam, days, learned, total }: Pick<ForecastInput, 'today' | 'exam' | 'days' | 'learned' | 'total'>): Tempo {
  const daysLeft = Math.max(0, exam - today - FINAL_DAYS);
  const left = Math.max(0, total - learned);
  const need = daysLeft ? left / daysLeft : 0;
  const used = days.filter(d => came(d) || d.newCards > 0);
  const first = used.length ? Math.min(...used.map(d => d.day)) : today;
  const here = used.some(d => d.day === today);
  // 今天還沒開始，就先不把今天算成「沒來」
  const end = here ? today : today - 1;
  const from = Math.max(first, end - RECENT_DAYS + 1);
  const span = Math.max(0, end - from + 1);
  const mine = used.filter(d => d.day >= from && d.day <= end);
  const assumed = span < 3;
  const perDay = assumed ? need : mine.reduce((n, d) => n + d.newCards, 0) / span;
  return { span, came: mine.length, perDay, daysLeft, reach: Math.round(Math.min(total, learned + perDay * daysLeft)), total, need, assumed };
}

/** 照最近的步調，考前學得到全部新教材的幾成。新卡的順序用這個決定句型要多早出完 */
export const reachShare = (x: Parameters<typeof tempo>[0]): number => {
  const t = tempo(x);
  return t.total && t.daysLeft ? t.reach / t.total : 1;
};

const logit = (x: number) => Math.log(x / (60 - x)), back60 = (z: number) => 60 / (1 + Math.exp(-z));
const FULL = logit(30 + FULL_GAIN); // 30 分時的 logit 是 0
/** 一科：現在的分數，加上考前補得起來的部分 */
export function grow(s: Score, share: number, keep: number): Score {
  const d = FULL * share * keep;
  const put = (x: number, k: number) => (d === 0 ? x : Math.max(x, Math.round(back60(logit(Math.min(59, Math.max(1, x))) + d * k))));
  return { ...s, lo: put(s.lo, GAIN.lo), mid: put(s.mid, GAIN.mid), hi: put(s.hi, GAIN.hi) };
}

const LINK: Record<Subject, [name: string, todo: string, hash: string]> = {
  lang: ['單字和句型', '每天一輪考題', 'quiz'],
  reading: ['讀解', '每天讀一篇', 'read-next'],
  listening: ['聽解', '每天聽四題', 'listen'],
};
const whole = (n: number) => (n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));

const RANK: Level[] = ['unknown', 'far', 'short', 'close', 'safe'];
export function forecast(x: ForecastInput): Forecast {
  const f = estimate(x);
  const later = x.next && (f.level === 'far' || f.level === 'short') ? estimate({ ...x, exam: x.next }).level : null;
  return { ...f, later: later && RANK.indexOf(later) > RANK.indexOf(f.level) ? later : null };
}

function estimate(x: ForecastInput): Omit<Forecast, 'later'> {
  const t = tempo(x);
  const left = Math.max(0, x.total - x.learned);
  const share = left ? (t.reach - x.learned) / left : 0;
  const measured = x.kept.total >= KEEP_MIN;
  const rate = measured ? x.kept.ok / x.kept.total : KEEP_DEFAULT;
  const each = (f: (k: Subject) => Score | null) => Object.fromEntries(SUBJECTS.map(k => [k, f(k)])) as Record<Subject, Score | null>;
  const now = each(k => (x.seen[k].total >= MIN_ITEMS ? scaled(x.seen[k].ok, x.seen[k].total, k === 'listening' ? 0.28 : 0.25) : null));
  const then = each(k => now[k] && grow(now[k], share, rate));
  const all = SUBJECTS.map(k => then[k]);
  const sum = all.every(s => s !== null) ? sumScores(all as Score[]) : null;

  const level: Level = !sum ? 'unknown'
    : sum.lo >= PASS_TOTAL && all.every(s => s!.lo >= PASS_EACH) ? 'safe'
      : sum.mid >= PASS_TOTAL && all.every(s => s!.mid >= PASS_EACH) ? 'close'
        : sum.hi >= PASS_TOTAL && all.every(s => s!.hi >= PASS_EACH) ? 'short' : 'far';

  const gaps: Gap[] = [];
  // 只拿三分之一的分數不夠：及格 95 分，平均每科要 32
  const even = Math.ceil(PASS_TOTAL / 3);
  const low = SUBJECTS.filter(k => then[k] && then[k]!.mid < even).sort((a, b) => then[a]!.mid - then[b]!.mid)[0];
  if (low) {
    const s = then[low]!, [zh, todo, hash] = LINK[low];
    gaps.push({ kind: 'subject', text: `${zh}最弱，考前估 ${s.lo}–${s.hi} 分${s.lo < PASS_EACH ? `，可能低於單科門檻 ${PASS_EACH} 分` : ''}。`, todo, hash });
  }
  if (x.back) { /* 不列步調 */ }
  else if (!t.assumed && t.daysLeft > 0 && t.reach < x.total * 0.95) {
    gaps.push({ kind: 'pace', text: `最近 ${t.span} 天來了 ${t.came} 天，平均一天學 ${whole(t.perDay)} 張新的。照這樣，考前只學得到 ${Math.round((t.reach / x.total) * 100)}%，要一天 ${whole(t.need)} 張才學得完。`, todo: '看一輪卡片', hash: 'cards' });
  } else if (!t.assumed && t.came / t.span < 0.6) {
    gaps.push({ kind: 'days', text: `最近 ${t.span} 天來了 ${t.came} 天。隔太久的卡會忘得比較多。`, todo: '看一輪卡片', hash: 'cards' });
  }
  if (measured && rate < 0.8) gaps.push({ kind: 'keep', text: `隔天以後的複習只記得 ${Math.round(rate * 100)}%。先不要加份量，翻面後跟著唸一次。`, todo: '看卡住的卡', hash: 'me' });
  return { level, now, then, sum, tempo: t, share, keep: { rate, measured }, gaps };
}

export const VERDICT: Record<Level, string> = {
  unknown: '還說不準',
  safe: '過的機會大',
  close: '有機會過，還不穩',
  short: '還差一點',
  far: '照這樣過不了',
};
/** 日檢一年兩次，七月和十二月的第一個星期日。date 之後的下一次 */
export function nextExam(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  for (const [year, month] of [[y, 7], [y, 12], [y + 1, 7]]) {
    const first = 1 + ((7 - new Date(Date.UTC(year, month - 1, 1)).getUTCDay()) % 7);
    if (month > m || year > y || (month === m && first > d)) return `${year}-${String(month).padStart(2, '0')}-${String(first).padStart(2, '0')}`;
  }
  return date;
}
const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
export const monthZh = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1] ?? '考試';

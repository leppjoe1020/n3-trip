// 半份模擬考：題目怎麼組、怎麼算分、接下來一週補什麼。純函式。
import { listening, passages, quiz } from '../data/content.ts';
import { LISTEN, QUIZ, type ListenItem, type ListenType, type Passage, type QuizItem, type QuizType } from '../data/types.ts';

export const MOCKS = ['m1', 'm2', 'm3'] as const;
export type MockId = (typeof MOCKS)[number];
/** 三段分開做、分開計時，和正式考試的切法相同，題數和時間都是一半 */
export const PARTS = {
  vocab: { zh: '文字・語彙', minutes: 15, what: '漢字讀音、寫法、選詞、近義、用法，18 題' },
  read: { zh: '文法・讀解', minutes: 35, what: '句型 12 題，短文、文章、找資料 8 題' },
  listen: { zh: '聽解', minutes: 20, what: '五種題型共 15 題，每題只播一次' },
} as const;
export type PartId = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as PartId[];
/** 每一回建議在考前幾天做。第一回隨時可以做，用來知道起點 */
export const MOCK_LEFT: Record<MockId, number> = { m1: Infinity, m2: 95, m3: 32 };

export type MockQ =
  | { kind: 'quiz'; id: string; type: QuizType; x: QuizItem }
  | { kind: 'read'; id: string; type: 'reading'; p: Passage; n: number }
  | { kind: 'listen'; id: string; type: ListenType; x: ListenItem };

const ORDER: QuizType[] = ['yomi', 'hyoki', 'bunmyaku', 'iikae', 'yoho', 'bunpo', 'narabe', 'bunsho'];
const HEAR: ListenType[] = ['task', 'point', 'gist', 'say', 'reply'];

export function questions(id: MockId, part: PartId): MockQ[] {
  const qs = (want: string): MockQ[] => ORDER.filter(t => QUIZ[t].part === want).flatMap(t => quiz.filter(x => x.use === id && x.type === t)).map(x => ({ kind: 'quiz', id: x.id, type: x.type, x }));
  if (part === 'vocab') return qs('vocab');
  if (part === 'read') return [...qs('grammar'), ...passages.filter(p => p.use === id).flatMap(p => p.questions.map((q, n): MockQ => ({ kind: 'read', id: q.id, type: 'reading', p, n })))];
  return HEAR.flatMap(t => listening.filter(x => x.use === id && x.type === t)).map(x => ({ kind: 'listen', id: x.id, type: x.type, x }));
}
export const isRight = (q: MockQ, pick: number | null | undefined): boolean =>
  pick != null && (q.kind === 'read' ? q.p.questions[q.n].options[pick]?.ok : q.x.options[pick]?.ok) === true;

export interface PartResult {
  /** 每一題選了第幾個，沒作答是 null */
  picks: (number | null)[];
  secs: number;
  at: number;
}
export type MockResult = Partial<Record<PartId, PartResult>>;
export type MockLog = Partial<Record<MockId, MockResult>>;

/* ── 分數 ──
   正式考試三科各 0–60 分，用等化計分，同樣答對幾題，每次分數會不同，官方不公布換算表。
   這裡只用最簡單的比例換算，再加上「題數少造成的誤差」，寫成一個範圍。 */
export type Subject = 'lang' | 'reading' | 'listening';
export const SUBJECT_ZH: Record<Subject, string> = { lang: '言語知識', reading: '讀解', listening: '聽解' };
export const PASS_TOTAL = 95, PASS_EACH = 19;

export interface Score { ok: number; total: number; lo: number; mid: number; hi: number }
/** 四選一全用猜的也有兩成五。先扣掉猜對的部分，再換算成 0–60 */
export function scaled(ok: number, total: number, guess = 0.25): Score {
  if (!total) return { ok, total, lo: 0, mid: 0, hi: 60 };
  // Jeffreys 區間的近似：題目越少，範圍越寬
  const p = (ok + 0.5) / (total + 1), half = 1.28 * Math.sqrt((p * (1 - p)) / (total + 1));
  const to60 = (x: number) => Math.round(Math.min(1, Math.max(0, (x - guess) / (1 - guess))) * 60);
  return { ok, total, lo: to60(p - half), mid: to60(p), hi: to60(p + half) };
}

/** 三科加總。各科的誤差互相獨立，所以用平方和開根號；把三個下限直接相加，範圍會寬得沒有意義 */
export function sumScores(all: Score[]): Pick<Score, 'lo' | 'mid' | 'hi'> {
  const mid = all.reduce((n, s) => n + s.mid, 0);
  const side = (f: (s: Score) => number) => Math.round(Math.sqrt(all.reduce((n, s) => n + f(s) ** 2, 0)));
  return { lo: Math.max(0, mid - side(s => s.mid - s.lo)), mid, hi: Math.min(180, mid + side(s => s.hi - s.mid)) };
}

/** 一回模擬考的三科分數。還沒做的那一科是 null */
export function scores(id: MockId, r: MockResult): Record<Subject, Score | null> {
  const count = (part: PartId, want: (q: MockQ) => boolean) => {
    const res = r[part];
    if (!res) return null;
    const qs = questions(id, part);
    return qs.reduce((a, q, i) => (want(q) ? { ok: a.ok + Number(isRight(q, res.picks[i])), total: a.total + 1 } : a), { ok: 0, total: 0 });
  };
  const v = count('vocab', () => true), g = count('read', q => q.kind === 'quiz'), d = count('read', q => q.kind === 'read'), l = count('listen', () => true);
  const lang = v && g ? { ok: v.ok + g.ok, total: v.total + g.total } : null;
  return {
    lang: lang && scaled(lang.ok, lang.total),
    reading: d && scaled(d.ok, d.total),
    listening: l && scaled(l.ok, l.total, 0.28), // 發話和應答是三選一，猜對的機率高一點
  };
}

/* ── 接下來一週怎麼補 ── */
export interface Weak { type: string; zh: string; ok: number; total: number; todo: string; hash: string }
const TODO: Record<string, [string, string]> = {
  yomi: ['卡片正面看到漢字時，先唸出聲再翻面。讀音切到「盲測」。', 'cards'],
  hyoki: ['考題站的「漢字寫法」，錯的字用手指寫一次。', 'quiz'],
  bunmyaku: ['單字卡的例句整句記，不要只記中文。', 'cards'],
  iikae: ['考題站每天一輪；遇到新字，想一個意思相近的舊字。', 'quiz'],
  yoho: ['看語境卡的「常見誤區」，那裡寫的就是用錯的樣子。', 'cards'],
  bunpo: ['每天一輪考題，錯的句型回盲點頁看對照。', 'quiz'],
  narabe: ['拆句頁把句子拆成一塊一塊，看誰修飾誰。', 'studio-split'],
  bunsho: ['讀文章時圈出接續詞，想想前後是同方向還是相反。', 'read-next'],
  reading: ['每天一篇讀解，讀完看劃線的關鍵句。', 'read-next'],
  task: ['聽解站多練課題理解，重點聽 その前に、先に、まず。', 'listen'],
  point: ['先看完選項再聽。聽到 実は、ただ、それより 就專心。', 'listen'],
  gist: ['聽完先用一句中文說「他想說什麼」，再看選項。', 'listen'],
  say: ['獨旅現場選「用說的」，把該說的話講出來。', 'trip'],
  reply: ['跟讀三句短對話，練到不用在腦中翻中文。', 'studio-shadow'],
};
/** 錯得最多的題型，最多三種。只看錯兩題以上，或整類全錯的 */
export function weakest(id: MockId, r: MockResult): Weak[] {
  const by = new Map<string, { ok: number; total: number }>();
  for (const part of PART_IDS) {
    const res = r[part];
    if (!res) continue;
    questions(id, part).forEach((q, i) => {
      const e = by.get(q.type) ?? { ok: 0, total: 0 };
      by.set(q.type, { ok: e.ok + Number(isRight(q, res.picks[i])), total: e.total + 1 });
    });
  }
  const name = (t: string) => (t === 'reading' ? '讀解' : t in QUIZ ? QUIZ[t as QuizType].zh : LISTEN[t as ListenType].zh);
  return [...by]
    .filter(([, e]) => e.total - e.ok >= 2 || (e.total > 0 && e.ok === 0))
    .sort((a, b) => a[1].ok / a[1].total - b[1].ok / b[1].total || b[1].total - a[1].total)
    .slice(0, 3)
    .map(([type, e]) => ({ type, zh: name(type), ...e, todo: TODO[type][0], hash: TODO[type][1] }));
}

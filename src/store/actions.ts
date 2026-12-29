// 進度的唯一寫入口。每個動作都在一個交易裡「讀目前值 → 算 → 寫回」，
// 連點兩下、兩個分頁同時開，都不會互相蓋掉。
import { recordTag } from '../core/weakness.ts';
import { guarded } from './health.ts';
import { SRS, newState, review, tuneModifier, type Grade } from '../core/srs.ts';
import type { ReadResult } from '../core/reading.ts';
import type { CardBatch, GrammarTag, Trap } from '../data/types.ts';
import { dayIndex, db, type CardKind, type CardRow, type DayRow, type MissionRow, type ModuleId, type Station } from './db.ts';

export interface Settings {
  examDate: string; // YYYY-MM-DD
  setsPerDay: 1 | 2 | 3 | 4;
  rate: number; // 朗讀速度倍率
  voiceURI: string | null;
  autoplay: boolean;
  modifier: number; // 間隔倍率，每週自動微調
  tunedAt: number;
  /** 已經報名的那一次考試日，首頁就不再提醒報名 */
  signedFor: string | null;
}
export const DEFAULTS: Settings = {
  examDate: '2027-07-04', setsPerDay: 3, rate: 1, voiceURI: null, autoplay: true, modifier: 1, tunedAt: 0, signedFor: null,
};

export const cardId = (kind: CardKind, ref: string) => `${kind}:${ref}`;
const emptyDay = (day: number): DayRow => ({ day, seconds: 0, done: {}, newCards: 0, ok: 0, ng: 0 });

/** 備份檔或舊版可能帶進奇怪的值，讀出來時一律收斂到合法範圍 */
export function cleanSettings(x: unknown): Settings {
  const s = { ...DEFAULTS, ...(typeof x === 'object' && x !== null ? (x as Partial<Settings>) : {}) };
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : d);
  return {
    examDate: /^\d{4}-\d{2}-\d{2}$/.test(String(s.examDate)) ? s.examDate : DEFAULTS.examDate,
    setsPerDay: Math.round(num(s.setsPerDay, 1, 4, DEFAULTS.setsPerDay)) as Settings['setsPerDay'],
    rate: num(s.rate, 0.6, 1.2, DEFAULTS.rate),
    voiceURI: typeof s.voiceURI === 'string' ? s.voiceURI : null,
    autoplay: s.autoplay !== false,
    modifier: num(s.modifier, 0.7, 1.4, DEFAULTS.modifier),
    tunedAt: num(s.tunedAt, 0, 1e6, 0),
    signedFor: /^\d{4}-\d{2}-\d{2}$/.test(String(s.signedFor)) ? s.signedFor : null,
  };
}
export const getSettings = async (): Promise<Settings> => cleanSettings((await db.kv.get('settings'))?.value);
export const saveSettings = (patch: Partial<Settings>) =>
  guarded(db.transaction('rw', db.kv, async () => {
    const now = await getSettings();
    await db.kv.put({ key: 'settings', value: cleanSettings({ ...now, ...patch }) });
  }));

async function patchDay(day: number, f: (d: DayRow) => void) {
  const d = (await db.days.get(day)) ?? emptyDay(day);
  f(d);
  await db.days.put(d);
}

export interface Answer {
  kind: CardKind;
  ref: string;
  grade: Grade;
  ms: number;
  from: ModuleId;
  tag?: GrammarTag;
  /** 選擇題有機率猜對，權重給 0.7；翻卡、打字、聽寫是 1 */
  weight?: number;
  /** 選錯的那個選項，補救卡背面會列出來 */
  picked?: string;
  /** 答對也要建卡。語境卡和「加進卡片」用；暖身題只有答錯才建 */
  keep?: boolean;
  at?: number;
}

/** 所有作答都走這裡：寫紀錄、更新排程、更新弱點、更新今天的統計 */
export function submit(a: Answer): Promise<CardRow | null> {
  const at = a.at ?? Date.now();
  const day = dayIndex(at);
  const id = cardId(a.kind, a.ref);
  return guarded(db.transaction('rw', [db.cards, db.logs, db.tags, db.days, db.kv], async () => {
    const old = await db.cards.get(id);
    const { modifier } = await getSettings();
    let row: CardRow | null = null;
    if (old || a.grade === 0 || a.keep) {
      const before = old?.state ?? newState(day);
      const state = review(before, a.grade, day, modifier);
      const again = before.last === day;
      row = {
        id, kind: a.kind, ref: a.ref, state,
        // 答錯：明天排最前面。同一天補答對，明天還是要再看一次
        priority: a.grade === 0 ? 1 : again ? (old?.priority ?? 0) : 0,
        status: state.lapses >= SRS.leechLapses && state.lapses > before.lapses ? 'leech' : (old?.status ?? 'active'),
        addedAt: old?.addedAt ?? at,
        ...(a.picked ?? old?.picked ? { picked: a.picked ?? old?.picked } : {}),
      };
      await db.cards.put(row);
    }
    await db.logs.add({
      at, day, card: id, grade: a.grade, ms: Math.min(Math.round(a.ms), 600_000), from: a.from,
      elapsed: old?.state.last == null ? 0 : day - old.state.last,
    });
    if (a.tag) {
      const t = (await db.tags.get(a.tag)) ?? { tag: a.tag, hit: 0, miss: 0, at };
      await db.tags.put(recordTag(t, a.grade > 0, a.weight ?? 1, at));
    }
    await patchDay(day, d => {
      if (a.grade > 0) d.ok++;
      else d.ng++;
      if (!old && (a.kind === 'ctx' || a.kind === 'word')) d.newCards++;
    });
    return row;
  }));
}

/** 直接加進卡片，明天開始複習。已經有的不動，回傳新加了幾張 */
export const enroll = (items: { kind: CardKind; ref: string }[], at = Date.now()) =>
  guarded(db.transaction('rw', db.cards, async () => {
    const day = dayIndex(at);
    let n = 0;
    for (const { kind, ref } of items) {
      const id = cardId(kind, ref);
      if (await db.cards.get(id)) continue;
      await db.cards.add({ id, kind, ref, state: { ...newState(day), interval: 1, due: day + 1 }, priority: 0, status: 'active', addedAt: at });
      n++;
    }
    return n;
  }));

/** 計時器每幾秒存一次，切到背景時也存，所以突然關掉最多少幾秒 */
export const addSeconds = (n: number, day = dayIndex()) =>
  guarded(db.transaction('rw', db.days, () => patchDay(day, d => { d.seconds += n; })));

export const finishStation = (s: Station, day = dayIndex()) =>
  guarded(db.transaction('rw', db.days, () => patchDay(day, d => { d.done = { ...d.done, [s]: (d.done[s] ?? 0) + 1 }; })));

/** 星星只升不降 */
export const saveMission = (id: string, stars: MissionRow['stars']) =>
  guarded(db.transaction('rw', db.missions, async () => {
    const old = await db.missions.get(id);
    if (!old || stars > old.stars) await db.missions.put({ id, stars, at: Date.now() });
  }));

/** 讀完一篇。陷阱次數一直累計，才看得出自己常中哪一種 */
export const saveRead = (r: Omit<ReadResult, 'at' | 'times' | 'traps'> & { traps: Trap[] }) =>
  guarded(db.transaction('rw', db.reads, async () => {
    const old = await db.reads.get(r.id);
    const traps = { ...old?.traps };
    for (const t of r.traps) traps[t] = (traps[t] ?? 0) + 1;
    await db.reads.put({ ...r, traps, at: Date.now(), times: (old?.times ?? 0) + 1 });
  }));

/** 「卡住」的卡：重新開始，或先收起來 */
export const reviveCard = (id: string, day = dayIndex()) =>
  db.transaction('rw', db.cards, async () => {
    const c = await db.cards.get(id);
    if (c) await db.cards.put({ ...c, status: 'active', priority: 0, state: { ...newState(day), interval: 1, due: day, ease: 2.1 } });
  });
export const parkCard = (id: string) => db.cards.update(id, { status: 'parked' });

/** 每週一次，用熟卡的實際答對率微調間隔倍率 */
export const weeklyTune = (day = dayIndex()) =>
  db.transaction('rw', [db.logs, db.kv], async () => {
    const s = await getSettings();
    if (day - s.tunedAt < 7) return s.modifier;
    const mature = (await db.logs.orderBy('id').reverse().filter(l => l.elapsed >= 15).limit(200).toArray());
    const modifier = tuneModifier(s.modifier, mature.filter(l => l.grade > 0).length, mature.length);
    await db.kv.put({ key: 'settings', value: { ...s, modifier, tunedAt: day } });
    return modifier;
  });

/* ───────────── 備份 ───────────── */

export const BACKUP_VERSION = 3;
export interface Backup {
  app: 'n3-trip';
  version: number;
  exportedAt: string;
  data: Record<'cards' | 'logs' | 'tags' | 'days' | 'missions' | 'kv' | 'packs' | 'reads', unknown[]>;
}
const TABLES = ['cards', 'logs', 'tags', 'days', 'missions', 'kv', 'packs', 'reads'] as const;

export async function exportBackup(): Promise<Backup> {
  return db.transaction('r', TABLES.map(t => db[t]), async () => {
    const rows = await Promise.all(TABLES.map(t => db[t].toArray()));
    return {
      app: 'n3-trip', version: BACKUP_VERSION, exportedAt: new Date().toISOString(),
      data: Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as Backup['data'],
    };
  });
}

/** 還原前先整份檢查，不合格就完全不動現有資料 */
export function parseBackup(text: string): Backup {
  let b: Backup;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error('這不是 JSON 檔，可能下載不完整');
  }
  if (b?.app !== 'n3-trip' || typeof b.version !== 'number' || typeof b.data !== 'object') throw new Error('這不是本站的備份檔');
  if (b.version > BACKUP_VERSION) throw new Error('備份檔來自較新的版本，請先重新整理網站');
  for (const t of TABLES) if (b.data[t] !== undefined && !Array.isArray(b.data[t])) throw new Error(`備份檔裡的 ${t} 壞了`);
  for (const c of (b.data.cards ?? []) as CardRow[]) {
    if (typeof c?.id !== 'string' || typeof c.state?.due !== 'number' || typeof c.state?.interval !== 'number') throw new Error('備份檔裡有壞掉的卡片紀錄');
  }
  return b;
}

export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction('rw', TABLES.map(t => db[t]), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkPut(b.data[t] ?? []);
    }
    // 舊版備份補上新欄位，規則和資料庫升級相同
    await db.cards.toCollection().modify((c: Partial<CardRow> & { item?: string }) => {
      c.kind ??= 'ctx';
      c.ref ??= c.item ?? c.id!;
      c.priority ??= 0;
      c.status ??= 'active';
      c.addedAt ??= 0;
      delete c.item;
    });
    await db.days.toCollection().modify((d: Partial<DayRow>) => {
      d.done ??= {};
      d.newCards ??= 0;
      d.ok ??= 0;
      d.ng ??= 0;
    });
    await db.kv.put({ key: 'lastBackup', value: Date.now() });
  });
}

/* ───────────── 匯入的內容包 ───────────── */

export const savePack = (data: CardBatch) => db.packs.put({ id: data.batch, at: Date.now(), data });
export const removePack = (id: string) => db.packs.delete(id);

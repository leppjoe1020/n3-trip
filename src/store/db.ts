// IndexedDB。所有進度都在這裡；LocalStorage 只放掉了也沒關係的介面偏好。
import Dexie, { type EntityTable } from 'dexie';
import { setHealth } from './health.ts';
import type { ReadResult } from '../core/reading.ts';
import type { SrsState } from '../core/srs.ts';
import type { TagStat } from '../core/weakness.ts';
import type { CardBatch, GrammarTag } from '../data/types.ts';

/** listen、quiz 不會出現在卡片頁，它們在聽解和考題那兩站自己排複習 */
export type CardKind = 'ctx' | 'drill' | 'line' | 'anime' | 'word' | 'read' | 'listen' | 'quiz';
export type ModuleId = 'warmup' | 'cards' | 'anime' | 'trip' | 'shadow' | 'dictation' | 'gaps' | 'read' | 'listen' | 'quiz';
export type Station = 'warmup' | 'cards' | 'shadow' | 'trip' | 'dictation' | 'anime' | 'read' | 'listen' | 'quiz';

export interface CardRow {
  id: string; // `${kind}:${ref}`，例如 ctx:c01、drill:g03-2、line:m04.0、anime:a03、word:受付、read:r01-2
  kind: CardKind;
  ref: string;
  state: SrsState;
  priority: 0 | 1; // 1＝上次答錯，隔天排最前面
  status: 'active' | 'parked' | 'leech';
  picked?: string; // 上次選錯了什麼，補救卡背面會用
  addedAt: number;
}
export interface LogRow {
  id?: number;
  at: number;
  day: number;
  card: string;
  grade: 0 | 1 | 2 | 3;
  ms: number;
  elapsed: number; // 距離上次幾天；日後要換 FSRS 就靠這欄
  from: ModuleId;
}
export interface DayRow {
  day: number;
  seconds: number;
  done: Partial<Record<Station, number>>;
  newCards: number;
  ok: number;
  ng: number;
}
export interface MissionRow {
  id: string;
  stars: 0 | 1 | 2 | 3; // 達成目標／全程自然／沒看提示
  at: number;
}
export interface KvRow {
  key: string;
  value: unknown;
}
export interface PackRow {
  id: string;
  at: number;
  data: CardBatch;
}
export interface TagRow extends TagStat {
  tag: GrammarTag;
}

export class AppDb extends Dexie {
  cards!: EntityTable<CardRow, 'id'>;
  logs!: EntityTable<LogRow, 'id'>;
  tags!: EntityTable<TagRow, 'tag'>;
  days!: EntityTable<DayRow, 'day'>;
  missions!: EntityTable<MissionRow, 'id'>;
  kv!: EntityTable<KvRow, 'key'>;
  packs!: EntityTable<PackRow, 'id'>;
  reads!: EntityTable<ReadResult, 'id'>;

  constructor(deps?: { indexedDB: IDBFactory; IDBKeyRange: typeof IDBKeyRange }, name = 'n3trip') {
    super(name, deps);
    // 版本 1：規格書 1.0 的設計
    this.version(1).stores({
      cards: 'id, item, status, state.due',
      logs: '++id, day, card',
      tags: 'tag',
      days: 'day',
      missions: 'id',
      kv: 'key',
    });
    // 版本 2：卡片分種類、加隔天優先；每日紀錄改記各站完成數；多了匯入的內容包
    this.version(2)
      .stores({ cards: 'id, kind, status, state.due', packs: 'id' })
      .upgrade(async tx => {
        await tx.table('cards').toCollection().modify((c: Partial<CardRow> & { item?: string }) => {
          c.kind ??= 'ctx';
          c.ref ??= c.item ?? c.id!;
          c.priority ??= 0;
          c.addedAt ??= 0;
          delete c.item;
        });
        await tx.table('days').toCollection().modify((d: Partial<DayRow>) => {
          d.done ??= {};
          d.newCards ??= 0;
          d.ok ??= 0;
          d.ng ??= 0;
        });
      });
    // 版本 3：讀解成績
    this.version(3).stores({ reads: 'id' });
  }
}

export let db: AppDb;
/** persistent：正常。memory：瀏覽器不給存，關掉分頁就沒了 */
export let storageMode: 'persistent' | 'memory' = 'persistent';

/** 另一個分頁載入新版、要升級資料庫：先讓路（不讓路的話新分頁會一直打不開），再請使用者重新整理 */
export function yieldToNewer(d: AppDb) {
  d.on('versionchange', () => {
    d.close();
    setHealth('stale');
    return false;
  });
}

/** 啟動時呼叫一次。IndexedDB 打不開（無痕模式、沙盒）就改用記憶體版，畫面照常能用 */
export async function initDb(): Promise<void> {
  try {
    if (!globalThis.indexedDB) throw new Error('no indexedDB');
    db = new AppDb();
    yieldToNewer(db);
    await db.open();
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    const mem = await import('fake-indexeddb');
    storageMode = 'memory';
    db = new AppDb({ indexedDB: mem.indexedDB, IDBKeyRange: mem.IDBKeyRange });
    await db.open();
  }
}

/** 測試用：直接指定資料庫 */
export const useDb = (x: AppDb) => {
  db = x;
};

/** 日序。凌晨 4 點換日；跟著裝置時區走，人在日本也不會亂 */
export const dayIndex = (ms = Date.now()) => {
  const d = new Date(ms - 4 * 3_600_000);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

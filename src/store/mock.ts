// 模擬考成績。放在 kv，不加新的資料表：資料庫版本不變，舊備份能還原，退回舊版網站也打得開。
import { useLiveQuery } from 'dexie-react-hooks';
import { MOCKS, PART_IDS, type MockId, type MockLog, type PartId, type PartResult } from '../core/mock.ts';
import { guarded } from './health.ts';
import { db } from './db.ts';

const KEY = 'mock';
const clean = (x: unknown): MockLog => (typeof x === 'object' && x !== null ? (x as MockLog) : {});
export const readMocks = async (): Promise<MockLog> => clean((await db.kv.get(KEY))?.value);
export const savePart = (id: MockId, part: PartId, r: PartResult) =>
  guarded(db.transaction('rw', db.kv, async () => {
    const all = await readMocks();
    await db.kv.put({ key: KEY, value: { ...all, [id]: { ...all[id], [part]: r } } });
  }));

/* 作答到一半的草稿。放在 IndexedDB：iPhone 切到別的 App 太久，整個網頁會被關掉，只存在分頁裡的東西會不見 */
export interface Draft { picks: (number | null)[]; secs: number; at: number }
const DRAFT = 'mockDraft';
const drafts = async (): Promise<Record<string, Draft>> => {
  const v = (await db.kv.get(DRAFT))?.value;
  return typeof v === 'object' && v !== null ? (v as Record<string, Draft>) : {};
};
export const readDraft = async (id: MockId, part: PartId): Promise<Draft | null> => (await drafts())[`${id}.${part}`] ?? null;
export const saveDraft = (id: MockId, part: PartId, d: Draft | null) =>
  guarded(db.transaction('rw', db.kv, async () => {
    const all = await drafts();
    if (d) all[`${id}.${part}`] = d;
    else delete all[`${id}.${part}`];
    await db.kv.put({ key: DRAFT, value: all });
  }));

export const finished = (all: MockLog, id: MockId) => PART_IDS.every(p => all[id]?.[p]);
/** 哪幾回的這幾段已經交卷。交卷之後，題目才開放給平常練習和重讀 */
export const openMocks = async (...parts: PartId[]): Promise<Set<string>> => {
  const all = await readMocks();
  return new Set(MOCKS.filter(id => parts.every(p => all[id]?.[p])));
};
export const useMocks = (): MockLog | undefined => useLiveQuery(readMocks, []);
/** 讀解：哪幾回的文章看得到了 */
export const useOpen = (): Set<string> | undefined => useLiveQuery(() => openMocks('read'), []);

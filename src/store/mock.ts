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

export const finished = (all: MockLog, id: MockId) => PART_IDS.every(p => all[id]?.[p]);
/** 做完的那幾回，題目開放給平常練習 */
export const openMocks = async (): Promise<Set<string>> => {
  const all = await readMocks();
  return new Set(MOCKS.filter(id => finished(all, id)));
};
export const useMocks = (): MockLog | undefined => useLiveQuery(readMocks, []);
export const useOpen = (): Set<string> | undefined => useLiveQuery(openMocks, []);

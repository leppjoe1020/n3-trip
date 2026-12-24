import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newState } from '../src/core/srs.ts';
import { AppDb, dayIndex, useDb, yieldToNewer } from '../src/store/db.ts';
import {
  BACKUP_VERSION, enroll, exportBackup, finishStation, getSettings, parseBackup, restoreBackup, reviveCard, saveMission, saveSettings, submit, weeklyTune, saveRead } from '../src/store/actions.ts';

let idb: IDBFactory;
let db: AppDb;
const open = () => new AppDb({ indexedDB: idb, IDBKeyRange });
beforeEach(() => {
  idb = new IDBFactory();
  db = open();
  useDb(db);
});
/** 日序 → 那天中午的時間 */
const noon = (day: number) => new Date(1970, 0, 1 + day, 12).getTime();
const D = 20_800;
const base = { ms: 4000, from: 'cards' as const, at: noon(D) };

describe('作答寫入', () => {
  it('答錯自動建補救卡，隔天到期、優先；答對的暖身題不建卡', async () => {
    const r = await submit({ ...base, kind: 'drill', ref: 'g03-2', grade: 0, tag: 'pair', picked: '落ちて', from: 'warmup' });
    expect(r).toMatchObject({ id: 'drill:g03-2', priority: 1, picked: '落ちて', state: { due: D + 1, interval: 1 } });
    expect(await submit({ ...base, kind: 'drill', ref: 'g01-1', grade: 2, tag: 'wa-ga', from: 'warmup' })).toBeNull();
    expect(await db.cards.count()).toBe(1);
    expect(await db.logs.count()).toBe(2);
    expect(await db.days.get(D)).toMatchObject({ ok: 1, ng: 1, newCards: 0 });
    expect(await db.tags.get('pair')).toMatchObject({ miss: 1, hit: 0 });
  });
  it('同一天補答對，明天還是優先；隔天答對才解除', async () => {
    await submit({ ...base, kind: 'ctx', ref: 'c01', grade: 0, keep: true });
    expect(await submit({ ...base, kind: 'ctx', ref: 'c01', grade: 2, keep: true })).toMatchObject({ priority: 1, state: { due: D + 1 } });
    expect(await submit({ ...base, kind: 'ctx', ref: 'c01', grade: 2, keep: true, at: noon(D + 1) })).toMatchObject({ priority: 0 });
    expect((await db.days.get(D))!.newCards).toBe(1);
  });
  it('連點兩下：排程只前進一次', async () => {
    await submit({ ...base, kind: 'ctx', ref: 'c02', grade: 2, keep: true });
    await Promise.all([1, 2, 3].map(() => submit({ ...base, kind: 'ctx', ref: 'c02', grade: 2, keep: true, at: noon(D + 1) })));
    expect((await db.cards.get('ctx:c02'))!.state).toMatchObject({ interval: 6, reps: 2 });
  });
  it('兩個分頁同時作答，統計不會互相蓋掉', async () => {
    // 每個分頁有自己的一份模組，只共用同一個 IndexedDB
    const tab = async () => {
      vi.resetModules();
      const store = await import('../src/store/db.ts');
      const actions = await import('../src/store/actions.ts');
      store.useDb(new store.AppDb({ indexedDB: idb, IDBKeyRange }));
      return actions;
    };
    const tabs = [await tab(), await tab()];
    await Promise.all(Array.from({ length: 20 }, (_, i) => {
      const t = tabs[i % 2];
      return Promise.all([t.submit({ ...base, kind: 'ctx', ref: `c${10 + i}`, grade: 2, keep: true, tag: 'pair' }), t.addSeconds(5, D)]);
    }));
    expect(await db.days.get(D)).toMatchObject({ ok: 20, newCards: 20, seconds: 100 });
    expect(await db.cards.count()).toBe(20);
    expect((await db.tags.get('pair'))!.hit).toBeGreaterThan(12); // 20 次都有算到（舊的會衰減）
  });
  it('又忘四次就標成卡住，重新開始後今天就會出現', async () => {
    let day = D;
    await submit({ ...base, kind: 'ctx', ref: 'c03', grade: 2, keep: true, at: noon(day) });
    for (let i = 0; i < 4; i++) {
      day += 1;
      await submit({ ...base, kind: 'ctx', ref: 'c03', grade: 0, keep: true, at: noon(day) });
    }
    expect((await db.cards.get('ctx:c03'))!.status).toBe('leech');
    await reviveCard('ctx:c03', day);
    expect(await db.cards.get('ctx:c03')).toMatchObject({ status: 'active', state: { due: day, lapses: 0 } });
  });
  it('加進卡片：重複加不會重設進度', async () => {
    expect(await enroll([{ kind: 'line', ref: 'm04.0.0' }, { kind: 'line', ref: 'm04.1.0' }], noon(D))).toBe(2);
    await submit({ ...base, kind: 'line', ref: 'm04.0.0', grade: 2, at: noon(D + 1) });
    expect(await enroll([{ kind: 'line', ref: 'm04.0.0' }], noon(D + 1))).toBe(0);
    expect((await db.cards.get('line:m04.0.0'))!.state.interval).toBe(6);
  });
  it('星星只升不降；站點次數會累加', async () => {
    await saveMission('m01', 3);
    await saveMission('m01', 1);
    expect((await db.missions.get('m01'))!.stars).toBe(3);
    await Promise.all([finishStation('cards', D), finishStation('cards', D), finishStation('trip', D)]);
    expect((await db.days.get(D))!.done).toEqual({ cards: 2, trip: 1 });
  });
  it('設定只改傳進去的欄位', async () => {
    await saveSettings({ setsPerDay: 2 });
    await saveSettings({ rate: 0.8 });
    expect(await getSettings()).toMatchObject({ setsPerDay: 2, rate: 0.8, examDate: '2027-07-04' });
  });
  it('每週微調一次：熟卡答對率太低就縮短間隔', async () => {
    await db.logs.bulkAdd(Array.from({ length: 150 }, (_, i) => ({ at: 0, day: D, card: 'x', grade: (i % 4 ? 2 : 0) as 0 | 2, ms: 1, elapsed: 20, from: 'cards' as const })));
    expect(await weeklyTune(D)).toBeCloseTo(0.95);
    expect(await weeklyTune(D + 3)).toBeCloseTo(0.95); // 還不到一週，不再動
    expect(await weeklyTune(D + 7)).toBeCloseTo(0.9);
  });
});

describe('版本遷移', () => {
  /** 用第 1 版的結構寫資料，再用現在的程式打開 */
  const seedV1 = async () => {
    const old = new Dexie('n3trip', { indexedDB: idb, IDBKeyRange });
    old.version(1).stores({ cards: 'id, item, status, state.due', logs: '++id, day, card', tags: 'tag', days: 'day', missions: 'id', kv: 'key' });
    await old.table('cards').add({ id: 'ctx:c01', item: 'c01', status: 'active', state: { ...newState(D), interval: 6, due: D + 2, last: D - 4, reps: 2 } });
    await old.table('days').add({ day: D, seconds: 700 });
    await old.table('kv').add({ key: 'settings', value: { examDate: '2027-12-05', setsPerDay: 2 } });
    old.close();
  };
  it('第 1 版 → 現在：進度還在，新欄位補齊', async () => {
    await seedV1();
    await db.open();
    expect(await db.cards.get('ctx:c01')).toEqual({ id: 'ctx:c01', kind: 'ctx', ref: 'c01', status: 'active', priority: 0, addedAt: 0, state: { ease: 2.5, interval: 6, due: D + 2, last: D - 4, reps: 2, lapses: 0 } });
    expect(await db.days.get(D)).toEqual({ day: D, seconds: 700, done: {}, newCards: 0, ok: 0, ng: 0 });
    expect(await getSettings()).toMatchObject({ examDate: '2027-12-05', setsPerDay: 2, autoplay: true });
    expect(await db.packs.count()).toBe(0);
    expect(await submit({ ...base, kind: 'ctx', ref: 'c01', grade: 2, keep: true, at: noon(D + 2) })).toMatchObject({ state: { reps: 3 } });
  });
  it('第 2 版 → 第 3 版：多了讀解成績，其他不動', async () => {
    const old = new Dexie('n3trip', { indexedDB: idb, IDBKeyRange });
    old.version(2).stores({ cards: 'id, kind, status, state.due', logs: '++id, day, card', tags: 'tag', days: 'day', missions: 'id', kv: 'key', packs: 'id' });
    await old.table('missions').add({ id: 'm01', stars: 3, at: 1 });
    old.close();
    await db.open();
    expect((await db.missions.get('m01'))!.stars).toBe(3);
    await saveRead({ id: 'r01', ok: 1, total: 2, secs: 80, traps: ['time'] });
    await saveRead({ id: 'r01', ok: 2, total: 2, secs: 50, traps: [] });
    expect(await db.reads.get('r01')).toMatchObject({ ok: 2, secs: 50, times: 2, traps: { time: 1 } });
  });
  it('舊分頁會讓路，新分頁才升級得了', async () => {
    yieldToNewer(db);
    await db.open();
    const newer = new Dexie('n3trip', { indexedDB: idb, IDBKeyRange });
    newer.version(9).stores({ cards: 'id' });
    await Promise.race([newer.open(), new Promise((_, no) => setTimeout(() => no(new Error('新分頁被卡住')), 2000))]);
    expect(newer.verno).toBe(9);
    expect(db.isOpen()).toBe(false);
    newer.close();
  });
});

describe('備份', () => {
  const fill = async () => {
    await submit({ ...base, kind: 'ctx', ref: 'c01', grade: 2, keep: true, tag: 'pair' });
    await saveMission('m01', 2);
    await saveRead({ id: 'r02', ok: 1, total: 2, secs: 60, traps: ['over'] });
    await saveSettings({ setsPerDay: 1 });
  };
  it('匯出再還原，內容一樣', async () => {
    await fill();
    const text = JSON.stringify(await exportBackup());
    const before = await db.cards.toArray();
    await submit({ ...base, kind: 'ctx', ref: 'c99', grade: 0, keep: true });
    await restoreBackup(parseBackup(text));
    expect(await db.cards.toArray()).toEqual(before);
    expect((await getSettings()).setsPerDay).toBe(1);
    expect((await db.missions.get('m01'))!.stars).toBe(2);
    expect((await db.reads.get('r02'))!.traps).toEqual({ over: 1 });
  });
  it('第 1 版的備份也能還原', async () => {
    const old = { app: 'n3-trip', version: 1, exportedAt: '2026-12-01', data: { cards: [{ id: 'ctx:c05', item: 'c05', state: { ...newState(D), interval: 3 } }], days: [{ day: D, seconds: 200 }] } };
    await restoreBackup(parseBackup(JSON.stringify(old)));
    expect(await db.cards.get('ctx:c05')).toMatchObject({ kind: 'ctx', ref: 'c05', priority: 0, status: 'active' });
  });
  it.each([
    ['壞掉的 JSON', '{"app":'], ['別的檔案', '{"hello":1}'], ['比較新的版本', JSON.stringify({ app: 'n3-trip', version: BACKUP_VERSION + 1, data: {} })],
    ['資料表壞了', JSON.stringify({ app: 'n3-trip', version: 2, data: { cards: 'x' } })], ['卡片壞了', JSON.stringify({ app: 'n3-trip', version: 2, data: { cards: [{ id: 'a' }] } })],
  ])('%s：擋下來，原本的進度不動', async (_, text) => {
    await fill();
    expect(() => parseBackup(text)).toThrow();
    expect(await db.cards.count()).toBe(1);
  });
});

describe('換日', () => {
  it('凌晨 4 點換日', () => {
    const at = (h: number, m: number) => dayIndex(new Date(2027, 5, 2, h, m).getTime());
    expect(at(3, 59)).toBe(at(12, 0) - 1);
    expect(at(4, 1)).toBe(at(12, 0));
  });
});

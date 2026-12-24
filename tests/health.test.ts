import { beforeEach, describe, expect, it, vi } from 'vitest';

/** 讀目前的狀態：useHealth 是 React hook，這裡直接攔 setHealth 的結果 */
const load = async () => {
  vi.resetModules();
  const seen: string[] = [];
  vi.doMock('react', () => ({ useSyncExternalStore: (_: unknown, get: () => string) => get() }));
  const m = await import('../src/store/health.ts');
  return { ...m, now: () => { const h = m.useHealth(); seen.push(h); return h; } };
};
describe('存不進去的時候要說', () => {
  let h: Awaited<ReturnType<typeof load>>;
  beforeEach(async () => { h = await load(); });
  it.each([
    [{ name: 'QuotaExceededError' }, 'full'],
    [{ name: 'AbortError', inner: { name: 'QuotaExceededError' } }, 'full'],
    [{ name: 'DatabaseClosedError' }, 'stale'],
    [{ name: 'SomethingElse' }, 'failed'],
  ])('%o → %s，而且錯誤照樣往外丟', async (err, want) => {
    await expect(h.guarded(Promise.reject(err))).rejects.toBe(err);
    expect(h.now()).toBe(want);
    expect(h.HEALTH_ZH[want as 'full']).toMatch(/備份|重新整理/);
  });
  it('下一次寫成功就把警告收掉；但「別的分頁更新了」要等重新整理', async () => {
    await h.guarded(Promise.reject({ name: 'X' })).catch(() => {});
    await h.guarded(Promise.resolve(1));
    expect(h.now()).toBe('ok');
    h.setHealth('stale');
    await h.guarded(Promise.resolve(1));
    expect(h.now()).toBe('stale');
  });
});

import { describe, expect, it } from 'vitest';
import { evidence, lineOfWord, nextPassage, worstTrap, type ReadResult } from '../src/core/reading.ts';
import { plain } from '../src/core/ruby.ts';
import { checkPassages } from '../src/core/validate.ts';
import { passages } from '../src/data/content.ts';
import type { Passage } from '../src/data/types.ts';
import { readQuestions, readWords } from '../src/store/library.ts';

const res = (id: string, ok: number, total: number, at = 1): ReadResult => ({ id, ok, total, secs: 60, at, times: 1, traps: {} });

describe('讀解內容', () => {
  it('通過全部檢查', () => expect(checkPassages(passages).issues).toEqual([]));
  it('三種題型都有，題材包含公告、優惠券、須知、寄放規定、菜單、票券', () => {
    for (const k of ['short', 'compare', 'search', 'mid', 'long'] as const) expect(passages.some(p => p.kind === k), k).toBe(true);
    for (const s of ['notice', 'coupon', 'guide', 'menu', 'mail', 'chat', 'table']) expect(passages.some(p => p.docs.some(d => d.style === s)), s).toBe(true);
  });
  it('正解不會總是在同一個位置', () => {
    const at = [0, 0, 0, 0];
    for (const q of passages.flatMap(p => p.questions)) at[q.options.findIndex(o => o.ok)]++;
    expect(Math.max(...at) - Math.min(...at)).toBeLessThanOrEqual(3);
  });
  it('生字卡都找得到出處；同一個字只做一張卡', () => {
    const all = passages.flatMap(p => p.words);
    expect(readWords.size).toBe(new Set(all.map(w => w.kanji)).size);
    for (const [k, { word, passage }] of readWords) expect(lineOfWord(passage, word.kanji)?.jp, k).toBeTruthy();
  });
  it('補救卡需要的關鍵句每題都有', () => {
    for (const [id, { passage, n }] of readQuestions) expect(evidence(passage, n).length, id).toBeGreaterThan(0);
  });
  it('動詞變化過也找得到：延びる 對到 延びることが', () => {
    expect(plain(lineOfWord(passages.find(p => p.id === 'r01')!, '延びる')!.jp)).toContain('延びること');
  });
});

describe('檢查器抓得到壞的讀解', () => {
  const broken = (f: (p: Passage[]) => void) => { const c = structuredClone(passages); f(c); return checkPassages(c).errors.map(e => e.msg).join('\n'); };
  it('兩個正解、少手法、關鍵句沒標、生字不在文章裡、欄數不同', () => {
    expect(broken(p => { p[0].questions[0].options.forEach(o => { o.ok = true; }); })).toContain('正解要剛好一個');
    expect(broken(p => { delete p[0].questions[0].options.find(o => !o.ok)!.trap; })).toContain('錯的一定要寫');
    expect(broken(p => { p[0].docs[0].lines.forEach(l => { delete l.keys; }); })).toContain('沒有標這題的關鍵句');
    expect(broken(p => { const l = p[0].docs[0].lines.find(x => x.keys)!; l.jp = l.jp.map(x => x.replace(/[{}]/g, '')); })).toContain('沒有用 {…}');
    expect(broken(p => { p[0].words[0] = { kanji: '宇宙', kana: 'うちゅう', zh: '宇宙' }; })).toContain('找不到生字');
    expect(broken(p => { p.find(x => x.kind === 'search')!.docs[0].lines.find(l => l.kind === 't')!.jp.pop(); })).toContain('欄數不同');
    expect(broken(p => { p[0].docs[0].lines[0].jp[0] = '駅で^場所/待[ま]つ人'; })).toContain('缺讀音');
  });
});

describe('下一篇選哪個', () => {
  const done = (...r: ReadResult[]) => new Map(r.map(x => [x.id, x]));
  it('沒讀過的先，兩篇短的配一篇長的', () => {
    const seen = new Map<string, ReadResult>();
    const kinds: string[] = [];
    for (let i = 0; i < 6; i++) { const p = nextPassage(passages, seen); kinds.push(p.kind === 'short' ? '短' : '長'); seen.set(p.id, res(p.id, 1, 2)); }
    expect(kinds.join('')).toBe('短短長短短長');
  });
  it('短的讀完就給長的，全部讀過後先複習答對率最低、最久沒碰的', () => {
    const shorts = passages.filter(p => p.kind === 'short').map(p => res(p.id, 2, 2));
    expect(nextPassage(passages, done(...shorts)).kind).not.toBe('short');
    const all = passages.map((p, i) => res(p.id, p.questions.length, p.questions.length, 100 - i));
    all[4].ok = 0;
    expect(nextPassage(passages, done(...all)).id).toBe(passages[4].id);
    all[4].ok = all[4].total;
    expect(nextPassage(passages, done(...all)).id).toBe(passages.at(-1)!.id);
  });
  it('長文只在還有考題站可以抵的時候排，不然每天會多出好幾分鐘', () => {
    const rest = passages.filter(p => p.kind !== 'long').map(p => res(p.id, 2, 2));
    expect(nextPassage(passages, done(...rest), true).kind).toBe('long');
    expect(nextPassage(passages, done(...rest), false).kind).not.toBe('long');
    for (const p of passages.filter(p => p.kind === 'long')) expect(p.seconds, p.id).toBeLessThanOrEqual(480); // 讀解 4 分＋考題 4 分
  });
  it('統計最常中的陷阱', () => {
    expect(worstTrap([])).toBeNull();
    expect(worstTrap([{ ...res('a', 0, 2), traps: { time: 1, over: 2 } }, { ...res('b', 0, 2), traps: { time: 3 } }])).toEqual({ trap: 'time', n: 4 });
  });
});

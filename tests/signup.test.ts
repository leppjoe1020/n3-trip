import { describe, expect, it } from 'vitest';
import { signupState, signupText } from '../src/core/signup.ts';
import { dayOf } from '../src/core/route.ts';
import { SITTINGS, sitting } from '../src/data/exam.ts';
import { DEFAULTS, cleanSettings } from '../src/store/actions.ts';

describe('考試日與報名', () => {
  const s = sitting('2027-07-04')!;
  it('預設的考試日查得到出處，而且是星期日', () => {
    expect(sitting(DEFAULTS.examDate)).toBe(s);
    for (const x of SITTINGS) {
      expect(new Date(`${x.date}T00:00:00Z`).getUTCDay(), x.date).toBe(0);
      expect(x.sources.length).toBeGreaterThan(0);
      for (const l of [...x.sources, x.site]) expect(l.url).toMatch(/^https:\/\//);
    }
  });
  it('沒公布就說沒公布；去年的日期前三週開始提醒，過了才說截止', () => {
    const at = (d: string) => signupState(s, dayOf(d));
    expect(at('2026-12-29')).toBe('quiet');
    expect(signupText(s, dayOf('2026-12-29'))).toBe('報名日期還沒公布，2026 年是 3/16–3/31。');
    expect([at('2027-02-22'), at('2027-02-23'), at('2027-03-15')]).toEqual(['quiet', 'soon', 'soon']);
    expect([at('2027-03-16'), at('2027-04-07'), at('2027-04-08')]).toEqual(['open', 'open', 'late']);
  });
  it('公布之後照公布的日期', () => {
    const real = { ...s, signup: { from: '2027-03-15', to: '2027-03-30' } };
    expect(signupText(real, dayOf('2027-01-05'))).toBe('報名 3/15–3/30。');
    expect([signupState(real, dayOf('2027-03-30')), signupState(real, dayOf('2027-03-31'))]).toEqual(['open', 'late']);
  });
  it('舊的設定沒有報名欄位，讀得進來', () => {
    expect(cleanSettings({ examDate: '2027-07-04', setsPerDay: 1 }).signedFor).toBeNull();
    expect(cleanSettings({ signedFor: 'x' }).signedFor).toBeNull();
    expect(cleanSettings({ signedFor: '2027-07-04' }).signedFor).toBe('2027-07-04');
  });
});

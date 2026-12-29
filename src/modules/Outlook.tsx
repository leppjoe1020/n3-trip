import { FULL_GAIN, MIN_ITEMS, VERDICT, monthZh, nextExam, type Level } from '../core/forecast.ts';
import { MOCKS, MOCK_LEFT, PASS_EACH, PASS_TOTAL, SUBJECT_ZH, type Subject } from '../core/mock.ts';
import { dayOf } from '../core/route.ts';
import { signupState, signupText } from '../core/signup.ts';
import { sitting } from '../data/exam.ts';
import { saveSettings } from '../store/actions.ts';
import type { HomeForecast } from '../store/forecast.ts';
import { useSettings, useToday } from '../store/hooks.ts';
import { finished } from '../store/mock.ts';
import { ScoreBar } from '../ui/ScoreBar.tsx';

const COLOR: Record<Level, string> = { unknown: 'border-rule', safe: 'border-ok', close: 'border-soso', short: 'border-soso', far: 'border-no' };
const SUBJECTS = Object.keys(SUBJECT_ZH) as Subject[];
const PRACTICE: Record<Subject, string> = { lang: 'quiz', reading: 'read-next', listening: 'listen' };
const NTH = { m1: '第 1 回', m2: '第 2 回', m3: '第 3 回' } as const;

/** 首頁：照這樣下去，考試會不會過？差在哪？ */
export function Outlook({ f }: { f: HomeForecast | undefined }) {
  const today = useToday();
  const { examDate } = useSettings();
  if (!f) return <div className="min-h-40" />;
  const left = dayOf(examDate) - today;
  if (left < 0) return null;
  const { tempo: t } = f;
  const mock = MOCKS.find(id => !finished(f.mocks, id) && left <= MOCK_LEFT[id]);
  const begun = mock && Object.keys(f.mocks[mock] ?? {}).length > 0;
  return (
    <section aria-labelledby="outlook" className="safe-x mx-auto max-w-[1080px] pt-8">
      <div className="rounded-sign border-2 border-ink bg-panel p-4 sm:p-5">
        <h2 id="outlook" className="text-sm font-medium text-sub">照這樣下去，{monthZh(examDate)}會不會過？</h2>
        <p className={`mt-1 border-l-[6px] pl-3 text-2xl font-bold leading-snug ${COLOR[f.level]}`}>{VERDICT[f.level]}</p>
        {f.later && <p className="mt-1 pl-[18px] text-sm">同樣的步調，到{monthZh(nextExam(examDate))}那次：<b>{VERDICT[f.later]}</b>。</p>}
        <div className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
          <div>
            {f.sum ? <ScoreBar zh="考前估計總分" s={f.sum} pass={PASS_TOTAL} max={180} /> : (
              <p className="text-sm">每科要有 {MIN_ITEMS} 題第一次作答，才估得出來。最快的方法是做第 1 回半份模擬考，70 分鐘，可以分三天。</p>
            )}
            <ul className="mt-3 grid grid-cols-3 gap-3">
              {SUBJECTS.map(k => (
                <li key={k}>
                  {f.then[k] ? <ScoreBar small zh={SUBJECT_ZH[k]} s={f.then[k]} /> : (
                    <a href={`#${PRACTICE[k]}`} className="flex min-h-12 flex-col rounded-sign border border-rule px-2 py-1.5 text-sm no-underline hover:border-ink">
                      <b>{SUBJECT_ZH[k]}</b><span className="tabular-nums text-sub">{f.seen[k].total}／{MIN_ITEMS} 題</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold">差在哪</h3>
            {f.gaps.length > 0 ? (
              <ul className="mt-2 grid gap-2">
                {f.gaps.slice(0, 3).map(g => (
                  <li key={g.kind} className="border-l-4 border-no pl-3 text-sm"><p>{g.text}</p><a href={`#${g.hash}`} className="inline-flex min-h-10 items-center font-bold underline">{g.todo}</a></li>
                ))}
              </ul>
            ) : <p className="mt-1 text-sm">{f.level === 'unknown' ? '題目做得夠多，這裡會列出最弱的一科。' : '三科都沒有明顯的洞，照平常的路線走。'}</p>}
            {!f.gaps.some(g => g.kind === 'pace') && (
              <p className="mt-2 text-sm text-sub">
                {f.back ? '停的這幾天先不算，來個幾天再估步調。'
                  : t.daysLeft === 0 ? '已經進入總複習，不再放新教材。'
                    : t.assumed ? `新教材 ${t.total} 張，一天 ${Math.max(1, Math.ceil(t.need))} 張，考前四週會學完。`
                      : `新教材照最近的步調，考前四週會學到 ${t.reach}／${t.total} 張。`}
              </p>
            )}
          </div>
        </div>
        <ExamDay today={today} date={examDate} />
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          {mock && <a href="#exam" className="btn btn-sm">{begun ? `接著做${NTH[mock]}模擬考` : `做${NTH[mock]}模擬考`}</a>}
          <details className="min-w-0 flex-1 basis-60">
            <summary className="flex min-h-10 items-center font-bold underline">怎麼估的</summary>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sub">
              <li>現在：{SUBJECTS.map(k => `${SUBJECT_ZH[k]}最近 ${f.seen[k].total} 題對 ${f.seen[k].ok} 題${f.now[k] ? `（${f.now[k]!.lo}–${f.now[k]!.hi} 分）` : ''}`).join('，')}。只算第一次作答，先扣掉猜得對的部分。題數越少，範圍越寬。</li>
              <li>考前：把教材全部學完也記住，中間程度的人每科大約加 {FULL_GAIN} 分，很低或很高的人加得少。這裡再乘上剩下的新教材學得完 {Math.round(f.share * 100)}%、複習記得 {Math.round(f.keep.rate * 100)}%{f.keep.measured ? '' : '（紀錄還少，先假設）'}，下限只算四成。{FULL_GAIN} 分是假設，不是統計。</li>
              <li>及格：總分 180 分要 {PASS_TOTAL}，三科各 60 分都要 {PASS_EACH} 以上。</li>
              <li>題目是自己寫的，沒有經過官方校準，正式考試也不公布換算表。看它往哪邊走，不要看單一數字。</li>
            </ul>
          </details>
        </div>
      </div>
    </section>
  );
}

/** 考試日與報名。平常收成一行；快報名時才把提醒放大，報好了就不再提 */
function ExamDay({ today, date }: { today: number; date: string }) {
  const { signedFor } = useSettings();
  const s = sitting(date);
  if (!s) return null;
  const state = signupState(s, today), signed = signedFor === date;
  const loud = !signed && (state === 'soon' || state === 'open');
  return (
    <div className={`mt-4 border-t border-rule pt-2 text-sm ${loud ? 'border-t-2 border-t-soso' : ''}`}>
      <details>
        <summary className="min-h-10 py-2">
          <b>考試 {s.when}。</b>{signed ? '已經報名。' : <span className={loud ? 'font-bold text-soso' : 'text-sub'}>{signupText(s, today)}</span>}
        </summary>
        <div className="grid gap-2 pb-2 text-sub">
          <p>報名費：{s.fee}{!s.signup && `，${s.date.slice(0, 4)} 年的還沒公布`}。報名到<a href={s.site.url} target="_blank" rel="noreferrer" className="font-bold text-ink underline">{s.site.zh}</a>。{s.site.note}</p>
          <ul className="list-disc pl-5">{s.sources.map(x => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer" className="underline">{x.zh}</a></li>)}</ul>
          <p>查證日 {s.checked}。</p>
          <button type="button" className="btn btn-sm justify-self-start" aria-pressed={signed} onClick={() => void saveSettings({ signedFor: signed ? null : date })}>{signed ? '其實還沒報' : '我報好名了'}</button>
        </div>
      </details>
    </div>
  );
}

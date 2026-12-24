import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FLOOR_SECONDS } from '../core/queue.ts';
import { FINAL_DAYS, NEW_CAP, pace } from '../core/pace.ts';
import { daysUntil } from '../core/route.ts';
import { lamp, mastery } from '../core/weakness.ts';
import { checkBatch, type Report } from '../core/validate.ts';
import { AXES, TAGS, type Axis, type CardBatch, type GrammarTag } from '../data/types.ts';
import { FILE_VOICE, audioSize, cacheAllAudio, jaVoices, retryEngine, say, setSpeechPrefs } from '../speech/speak.ts';
import { exportBackup, parkCard, parseBackup, removePack, restoreBackup, reviveCard, savePack, saveSettings, type Backup, type Settings } from '../store/actions.ts';
import { db, storageMode, type DayRow } from '../store/db.ts';
import { useAxes, useDays, useSettings, useTagMap, useToday } from '../store/hooks.ts';
import { learnedNew, totalNew, useLibrary } from '../store/library.ts';
import { setPrefs, usePrefs } from '../store/prefs.ts';
import { Lamp, PageHead, Panel, Radar, Segment } from '../ui/bits.tsx';
import { useSpeech } from '../ui/jp.tsx';
import { InstallSteps } from '../ui/InstallHint.tsx';
import { install, isIOS, isInstalled, useInstall } from '../ui/install.ts';
import { saveFile } from '../ui/save.ts';
import { faceOf } from './faces.tsx';

const PRESSED = '[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel';
const single = import.meta.env.MODE === 'single';

export function Me() {
  return (
    <>
      <PageHead title="我的" line="card" sub="弱點、進度、設定和備份都在這裡。" />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Weak />
        <History />
        <Exam />
        <Voice />
        <Install />
        <Stuck />
        <Backups />
        <Packs />
        <About />
      </div>
    </>
  );
}

const H = ({ children }: { children: ReactNode }) => <h2 className="mb-2 text-lg font-bold">{children}</h2>;
const Field = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-rule py-3 first-of-type:border-t-0">
    <span><b className="font-medium">{label}</b>{note && <span className="block text-sm text-sub">{note}</span>}</span>
    {children}
  </div>
);

function Weak() {
  const axes = useAxes();
  const tags = useTagMap();
  return (
    <Panel>
      <H>弱點雷達</H>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Radar axes={axes} size={280} labels />
        <table className="min-w-44 flex-1 text-sm">
          <caption className="sr-only">各軸的掌握度</caption>
          <thead><tr className="text-left text-sub"><th className="py-1 font-medium">軸</th><th className="font-medium">掌握度</th><th className="font-medium">最弱的點</th></tr></thead>
          <tbody>
            {axes.map(a => (
              <tr key={a.axis} className="border-t border-rule"><th className="py-1.5 text-left font-bold">{AXES[a.axis as Axis]}</th><td className="tabular-nums">{a.value === null ? '還沒測' : `${Math.round(a.value * 100)}%`}</td><td>{a.worst ? TAGS[a.worst].zh : ''}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="mt-3"><summary className="min-h-10 text-sm font-medium">看全部 {Object.keys(TAGS).length} 個標籤</summary>
        <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
          {(Object.keys(TAGS) as GrammarTag[]).map(t => ({ t, s: tags.get(t) })).sort((a, b) => rank(a.s) - rank(b.s)).map(({ t, s }) => (
            <li key={t} className="flex items-center justify-between gap-2 border-t border-rule py-1.5 text-sm"><span>{TAGS[t].zh}</span><Lamp stat={s} /></li>
          ))}
        </ul>
      </details>
      <p className="mt-2 text-sm text-sub">虛線是 60%，低於它的先補。答題越多越準，每個標籤至少答 3 次才會亮燈。</p>
    </Panel>
  );
}
const rank = (s: Parameters<typeof lamp>[0]) => (lamp(s) === 'unknown' ? 2 : mastery(s!));

/** 最近 28 天的練習分鐘數。單一數列，所以沒有圖例；滑過或聚焦看數字，下面有表格 */
function History() {
  const today = useToday();
  const days = new Map(useDays().map(d => [d.day, d]));
  const list = Array.from({ length: 28 }, (_, i) => days.get(today - 27 + i) ?? ({ day: today - 27 + i, seconds: 0, done: {}, newCards: 0, ok: 0, ng: 0 } satisfies DayRow));
  const [at, setAt] = useState(27);
  const min = (d: DayRow) => d.seconds / 60;
  const top = Math.max(15, Math.ceil(Math.max(...list.map(min)) / 15) * 15);
  const label = (d: number) => new Date(d * 86_400_000).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  const H0 = 120, W = 336, bw = W / 28;
  const active = list.filter(d => d.seconds >= FLOOR_SECONDS).length;
  const d = list[at];
  return (
    <Panel>
      <H>最近 28 天</H>
      <p className="text-sm"><b>{active}</b> 天有來，平均每天 <b>{Math.round(list.reduce((a, x) => a + min(x), 0) / 28)}</b> 分鐘</p>
      <svg viewBox={`0 0 ${W + 34} ${H0 + 24}`} className="mt-2 w-full" role="img" aria-label={`最近 28 天的練習分鐘數，最高一天 ${Math.round(Math.max(...list.map(min)))} 分鐘`} onMouseLeave={() => setAt(27)}>
        {[0, top / 3, (top * 2) / 3, top].map(v => (
          <g key={v}><line x1="0" x2={W} y1={H0 - (v / top) * (H0 - 8)} y2={H0 - (v / top) * (H0 - 8)} stroke="var(--rule)" /><text x={W + 5} y={H0 - (v / top) * (H0 - 8) + 4} fontSize="11" fill="var(--sub)">{Math.round(v)}</text></g>
        ))}
        {list.map((x, i) => {
          const h = (min(x) / top) * (H0 - 8);
          const X = i * bw + 1.5, w = bw - 3, r = Math.min(3, h);
          return (
            <g key={x.day} onMouseEnter={() => setAt(i)}>
              <rect x={i * bw} y="0" width={bw} height={H0} fill={i === at ? 'var(--ground)' : 'transparent'} />
              {h > 0 && <path d={`M${X} ${H0}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill={x.seconds >= FLOOR_SECONDS ? 'var(--card)' : 'var(--sub)'} />}
            </g>
          );
        })}
        <text x="0" y={H0 + 17} fontSize="11" fill="var(--sub)">{label(list[0].day)}</text>
        <text x={W} y={H0 + 17} fontSize="11" fill="var(--sub)" textAnchor="end">今天</text>
      </svg>
      <p className="min-h-6 text-sm">{at === 27 ? '今天' : label(d.day)}：{Math.floor(min(d))} 分鐘，答對 {d.ok}、答錯 {d.ng}</p>
      <details className="mt-1"><summary className="min-h-10 text-sm font-medium">用表格看</summary>
        <table className="w-full text-sm"><thead><tr className="text-left text-sub"><th className="font-medium">日期</th><th className="font-medium">分鐘</th><th className="font-medium">答對</th><th className="font-medium">答錯</th></tr></thead>
          <tbody>{[...list].reverse().filter(x => x.seconds).map(x => <tr key={x.day} className="border-t border-rule tabular-nums"><td className="py-1">{label(x.day)}</td><td>{Math.floor(min(x))}</td><td>{x.ok}</td><td>{x.ng}</td></tr>)}</tbody></table>
      </details>
    </Panel>
  );
}

function Exam() {
  const s = useSettings();
  const today = useToday();
  const lib = useLibrary();
  const learned = useLiveQuery(() => learnedNew(), [], 0);
  const left = daysUntil(s.examDate, today);
  const rest = totalNew(lib) - learned;
  const p = pace(rest, today, today + left, s.setsPerDay);
  return (
    <Panel>
      <H>考試與份量</H>
      <Field label="考試日" note={left > 0 ? `還有 ${left} 天` : '日期已經過了'}>
        <span className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="考試日" className="field w-auto" value={s.examDate} onChange={e => e.target.value && void saveSettings({ examDate: e.target.value })} />
        </span>
      </Field>
      <Field label="每天幾份" note="一份 15 分鐘">
        <Segment label="每天幾份" value={s.setsPerDay} onChange={v => void saveSettings({ setsPerDay: v })} options={([1, 2, 3, 4] as Settings['setsPerDay'][]).map(v => ({ v, zh: `${v}` }))} className={PRESSED} />
      </Field>
      <p className="border-t border-rule pt-3 text-sm">
        {rest <= 0 ? '新教材都學過了，接下來靠複習和模擬。' : p.perDay === 0 ? `離考試不到 ${FINAL_DAYS} 天，不再放新教材，專心複習。` : <>
          還有 <b>{rest}</b> 張新的，平均排到考前四週，每天 <b>{p.perDay}</b> 張。
          {p.reach < rest && <> 每天 {s.setsPerDay} 份最多放 {NEW_CAP[s.setsPerDay]} 張，會有約 {rest - p.reach} 張排不到；排在最後的是單字，N3 句型會先學完。</>}
        </>}
      </p>
      <Field label="畫面">
        <ThemePicker />
      </Field>
    </Panel>
  );
}
function ThemePicker() {
  const { theme } = usePrefs();
  return <Segment label="畫面明暗" value={theme} onChange={v => setPrefs({ theme: v })} options={[{ v: 'auto', zh: '跟系統' }, { v: 'light', zh: '白天' }, { v: 'dark', zh: '傍晚' }]} className={PRESSED} />;
}

const LAYER_ZH = { local: '裝置內建語音', cloud: '雲端語音，需要網路', file: '內建的合成音檔', text: '沒有聲音' };
function Voice() {
  const s = useSettings();
  const { voices: count, layer } = useSpeech();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [dl, setDl] = useState<string | null>(null);
  const [mb, setMb] = useState(0);
  useEffect(() => { void jaVoices().then(setVoices); }, [count]);
  useEffect(() => { void audioSize().then(setMb).catch(() => {}); }, []);
  return (
    <Panel>
      <H>朗讀</H>
      <Field label="日語語音" note={voices.length ? `找到 ${voices.length} 個` : '這台裝置沒有日語語音'}>
        {voices.length > 0 && (
          <select aria-label="日語語音" className="field w-auto max-w-full" value={s.voiceURI ?? ''} onChange={e => { const v = e.target.value || null; setSpeechPrefs({ voiceURI: v }); void saveSettings({ voiceURI: v }); }}>
            <option value="">自動挑選</option>
            {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name}{v.localService ? '' : '（要網路）'}</option>)}
            {!single && <option value={FILE_VOICE}>內建音檔（不用系統語音）</option>}
          </select>
        )}
      </Field>
      <Field label="朗讀速度" note={`${s.rate.toFixed(2)} 倍`}>
        <input type="range" aria-label="朗讀速度" min="0.6" max="1.2" step="0.05" value={s.rate} className="h-10 w-44 accent-[var(--ink)]" onChange={e => { const rate = Number(e.target.value); setSpeechPrefs({ rate }); void saveSettings({ rate }); }} />
      </Field>
      <Field label="自動播放" note="翻卡、關卡對話時自動唸">
        <Segment label="自動播放" value={s.autoplay ? 1 : 0} onChange={v => void saveSettings({ autoplay: v === 1 })} options={[{ v: 1, zh: '開' }, { v: 0, zh: '關' }]} className={PRESSED} />
      </Field>
      <div className="flex flex-wrap items-center gap-2 border-t border-rule pt-3">
        <button type="button" className="btn" onClick={() => { retryEngine(); void say('すみません、/もう一度[いちど]/ゆっくり/言[い]っていただけますか。'); }}>試聽一句</button>
        {!single && <button type="button" className="btn" disabled={dl !== null && dl !== '下載失敗，連上網路再試'} onClick={() => void cacheAllAudio((n, t) => setDl(`下載中 ${n}／${t}`)).then(ok => setDl(ok ? '音檔已存好，離線也能播' : '下載失敗，連上網路再試'))}>{dl ?? `下載離線音檔${mb ? `（${Math.round(mb)} MB）` : ''}`}</button>}
        {layer && <p className="text-sm text-sub">剛剛用的是{LAYER_ZH[layer]}。</p>}
      </div>
      <details className="mt-3"><summary className="min-h-10 text-sm font-medium">沒有聲音？安裝日語語音</summary>
        <dl className="mt-1 grid gap-2 text-sm">
          <div><dt className="font-bold">Windows</dt><dd>設定、時間與語言、語言與地區，新增「日本語」，選項裡勾「文字轉語音」。裝完重開瀏覽器。或直接用 Edge，內建自然語音。</dd></div>
          <div><dt className="font-bold">iPhone、iPad</dt><dd>先看音量和側邊的靜音鍵。還是沒聲音，就把上面的「日語語音」改選「內建音檔」。想要更自然的聲音：設定、輔助使用、語音內容、聲音、日文，下載「Kyoko」的增強版或「O-Ren」。</dd></div>
          <div><dt className="font-bold">Android</dt><dd>設定裡搜尋「文字轉語音」，引擎選 Google 語音服務，安裝日文語音資料。</dd></div>
          <div><dt className="font-bold">Mac</dt><dd>系統設定、輔助使用、語音內容、系統聲音、管理聲音，下載日文的 Kyoko 或 O-Ren。</dd></div>
        </dl>
      </details>
    </Panel>
  );
}

/** 沒裝到主畫面時才出現。iPhone 一定要裝：Safari 會清掉 7 天沒打開的網站資料，主畫面版不會 */
function Install() {
  const ready = useInstall();
  if (single || isInstalled() || (!ready && !isIOS())) return null;
  return (
    <Panel>
      <H>裝到主畫面</H>
      {isIOS() ? (
        <InstallSteps />
      ) : (
        <><p className="text-sm">裝好後像 App 一樣打開，沒網路也能練。</p><button type="button" className="btn btn-go mt-3" onClick={() => void install()}>安裝</button></>
      )}
    </Panel>
  );
}

function Stuck() {
  const lib = useLibrary();
  const rows = useLiveQuery(() => db.cards.where('status').equals('leech').toArray(), [], []);
  const parked = useLiveQuery(() => db.cards.where('status').equals('parked').toArray(), [], []);
  if (!rows.length && !parked.length) return null;
  const name = (r: (typeof rows)[number]) => faceOf(r, lib)?.label ?? r.ref;
  return (
    <Panel>
      <H>卡住的卡</H>
      <p className="text-sm text-sub">學會後又忘了 4 次以上，先從複習裡抽出來。換個方式記住它，再放回去。</p>
      <ul className="mt-2 divide-y divide-rule">
        {[...rows, ...parked].map(r => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span lang="ja" className="min-w-0 font-bold">{name(r)}{r.status === 'parked' && <span className="ml-2 text-sm font-medium text-sub">已收起</span>}</span>
            <span className="flex gap-2">
              <button type="button" className="btn btn-sm" onClick={() => void reviveCard(r.id)}>重新開始</button>
              {r.status !== 'parked' && <button type="button" className="btn btn-quiet btn-sm" onClick={() => void parkCard(r.id)}>先收起來</button>}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const stamp = () => new Date().toISOString().slice(0, 10);
const readText = (e: React.ChangeEvent<HTMLInputElement>, f: (t: string) => void) => {
  const file = e.target.files?.[0];
  e.target.value = ''; // 同一個檔案可以再選一次
  if (file) void file.text().then(f);
};

function Backups() {
  const last = useLiveQuery(async () => (await db.kv.get('lastBackup'))?.value as number | undefined, []);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [usage, setUsage] = useState<string | null>(null);
  useEffect(() => { void navigator.storage?.estimate?.().then(e => e.usage && setUsage(`${(e.usage / 1e6).toFixed(1)} MB`)).catch(() => {}); }, []);
  const ready = useRef<{ at: number; data: string } | null>(null);
  const save = async () => {
    // 剛準備好的直接用：iPhone 的分享選單必須在點擊後馬上叫出來
    const data = ready.current && Date.now() - ready.current.at < 60_000 ? ready.current.data : JSON.stringify(await exportBackup());
    const r = await saveFile(`n3-trip-${stamp()}.json`, data);
    ready.current = r === 'again' ? { at: Date.now(), data } : null;
    if (r === 'saved') await db.kv.put({ key: 'lastBackup', value: Date.now() });
    setMsg({
      saved: { ok: true, t: `已存成 n3-trip-${stamp()}.json，放到雲端硬碟最保險。` },
      again: { ok: true, t: '備份準備好了，再按一次「下載備份」就會跳出儲存選單。' },
      cancelled: null,
      failed: { ok: false, t: single ? '這裡不能下載檔案，請改用正式網站備份。' : '存檔失敗。確認手機還有空間，再試一次。' },
    }[r]);
  };
  return (
    <Panel>
      <H>備份</H>
      <p className="text-sm text-sub">進度只存在這個瀏覽器{storageMode === 'memory' && '，而且目前是暫存模式，關掉分頁就會消失'}。清除瀏覽資料就沒了，一週備份一次。{usage && `目前用了 ${usage}。`}</p>
      <p className="mt-1 text-sm">{last ? `上次備份：${new Date(last).toLocaleDateString('zh-TW')}` : '還沒有備份過。'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-go" onClick={() => void save()}>下載備份</button>
        <label className="btn">選擇備份檔還原<input type="file" accept="application/json,.json" className="sr-only" onChange={e => readText(e, t => {
          try { setPending(parseBackup(t)); setMsg(null); } catch (err) { setPending(null); setMsg({ ok: false, t: (err as Error).message }); }
        })} /></label>
      </div>
      {pending && (
        <div className="mt-3 border-l-4 border-no pl-3">
          <p>這份備份是 {new Date(pending.exportedAt).toLocaleString('zh-TW')} 存的，有 {pending.data.cards?.length ?? 0} 張卡、{pending.data.days?.length ?? 0} 天紀錄。還原會<b>整個取代</b>目前的進度。</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn border-no text-no" onClick={() => void restoreBackup(pending).then(() => { setPending(null); setMsg({ ok: true, t: '還原完成。' }); }, () => setMsg({ ok: false, t: '還原失敗，原本的進度沒有變。' }))}>取代目前進度</button>
            <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>取消</button>
          </div>
        </div>
      )}
      {msg && <p role="status" className={`mt-3 text-sm font-medium ${msg.ok ? 'text-ok' : 'text-no'}`}>{msg.t}</p>}
    </Panel>
  );
}

function Packs() {
  const lib = useLibrary();
  const packs = useLiveQuery(() => db.packs.toArray(), [], []);
  const [text, setText] = useState('');
  const [rep, setRep] = useState<{ r: Report; data: CardBatch | null } | null>(null);
  const [done, setDone] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const check = (t: string) => {
    setText(t);
    setDone('');
    if (!t.trim()) return setRep(null);
    try {
      const data = JSON.parse(t.replace(/^[^{]*?```(?:json)?\s*/, '').replace(/```\s*$/, '')) as CardBatch;
      const others = lib.cards.filter(c => !packs.find(p => p.id === data.batch)?.data.cards.some(x => x.id === c.id));
      setRep({ r: checkBatch(data, others), data });
    } catch {
      setRep({ r: Object.assign(checkBatch(null)), data: null });
    }
  };
  const errors = rep?.r.errors ?? [];
  return (
    <Panel>
      <H>內容包</H>
      <p className="text-sm text-sub">內容庫目前 {lib.cards.length} 張語境卡。用 LLM 產生的 JSON 貼進來，檢查通過才會加入。</p>
      <textarea ref={box} aria-label="內容包 JSON" rows={4} className="field mt-2 font-mono text-base sm:text-sm" value={text} onChange={e => check(e.target.value)} placeholder='{ "schema": 2, "batch": "b001", "cards": [ … ] }' spellCheck={false} />
      <label className="btn btn-sm mt-2">選擇 .json 檔<input type="file" accept="application/json,.json" className="sr-only" onChange={e => readText(e, check)} /></label>
      {rep && (
        <div className="mt-3" role="status">
          {errors.length ? <p className="font-bold text-no">有 {errors.length} 個問題，修好再貼一次</p> : <p className="font-bold text-ok">檢查通過，{rep.data?.cards.length} 張</p>}
          <ul className="mt-1 max-h-48 overflow-auto text-sm">{rep.r.issues.slice(0, 40).map((i, k) => <li key={k} className="border-t border-rule py-1"><b>{i.where}</b>　{i.msg}</li>)}</ul>
          {!errors.length && rep.data && <button type="button" className="btn btn-go mt-2" onClick={() => void savePack(rep.data!).then(() => { setText(''); setRep(null); setDone(`已加入 ${rep.data!.batch}`); }, () => setDone('存不進去，可能是空間滿了'))}>加入內容庫</button>}
        </div>
      )}
      {done && <p role="status" className="mt-2 text-sm font-medium">{done}</p>}
      {packs.length > 0 && <ul className="mt-3 divide-y divide-rule border-t border-rule">{packs.map(p => <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span><b>{p.id}</b>，{p.data.cards.length} 張</span><button type="button" className="btn btn-quiet btn-sm" onClick={() => void removePack(p.id)}>移除</button></li>)}</ul>}
    </Panel>
  );
}

const About = () => (
  <Panel>
    <H>出處</H>
    <ul className="grid gap-1.5 text-sm">
      <li>備援朗讀：HTS Voice "Mei"，名古屋工業大學 MMDAgent Project Team，<a className="underline" href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>，已轉檔為 MP3</li>
      <li>音高推算：OpenJTalk（pyopenjtalk-plus）</li>
      <li>拉丁字型：Barlow，SIL Open Font License 1.1</li>
      <li>級數標示依坊間教材慣例。日本語能力試驗沒有公布官方單字與文法清單。</li>
      <li>站名、關卡人物和飯店名稱都是虛構或泛稱，和鐵路公司、店家無關。</li>
    </ul>
  </Panel>
);

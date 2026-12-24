import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** 假的朗讀引擎：可以指定有哪些聲音、會不會壞 */
interface FakeVoice { name: string; lang: string; localService: boolean; voiceURI: string }
const voice = (name: string, lang: string, localService: boolean): FakeVoice => ({ name, lang, localService, voiceURI: name });

let started = 0;
let played: [from: number, to: number][];
let voices: FakeVoice[];
let spoken: { text: string; voice: string; rate: number }[];
let mode: 'ok' | 'dead' | 'error' | 'cloud-error';
let online: boolean;
let active: boolean;
let audioOk: boolean;
let queue: { u: Fake; t: ReturnType<typeof setTimeout>[] } | null;
class Fake {
  voice: FakeVoice | null = null; lang = ''; rate = 1; volume = 1;
  onstart?: () => void; onend?: () => void; onerror?: (e: { error: string }) => void;
  text: string;
  constructor(text: string) { this.text = text; }
}
const engine = {
  speaking: false, pending: false,
  getVoices: () => voices,
  cancel() {
    if (!queue) return;
    const q = queue;
    queue = null;
    q.t.forEach(clearTimeout);
    engine.speaking = false;
    setTimeout(() => q.u.onerror?.({ error: 'canceled' }), 1);
  },
  speak(u: Fake) {
    engine.speaking = true;
    const end = (f: () => void) => () => { if (queue?.u === u) queue = null; engine.speaking = false; f(); };
    if (mode === 'dead') { queue = { u, t: [] }; return; }
    if (mode === 'error' || (mode === 'cloud-error' && !u.voice?.localService)) { queue = { u, t: [setTimeout(end(() => u.onerror?.({ error: 'network' })), 3)] }; return; }
    queue = { u, t: [setTimeout(() => u.onstart?.(), 2), setTimeout(end(() => { spoken.push({ text: u.text, voice: u.voice!.name, rate: u.rate }); u.onend?.(); }), 20)] };
  },
};
class FakeAudio {
  onended?: () => void; onpause?: () => void; onerror?: () => void; onplaying?: () => void;
  src = ''; playbackRate = 1; currentTime = 0;
  tick?: ReturnType<typeof setInterval>;
  pause() { clearInterval(this.tick); if (this.src.startsWith('blob:')) played.push([started, this.currentTime]); this.onpause?.(); }
  play() {
    if (!audioOk) return Promise.reject(new Error('blocked'));
    started = this.currentTime;
    setTimeout(() => this.onplaying?.(), 1);
    this.tick = setInterval(() => { this.currentTime += 0.05; }, 2); // 快轉播放
    setTimeout(() => { if (this.tick) this.onended?.(); }, 150);
    return Promise.resolve();
  }
}
const load = async () => {
  vi.resetModules();
  return import('../src/speech/speak.ts');
};

beforeEach(() => {
  voices = []; spoken = []; played = []; mode = 'ok'; online = true; active = true; audioOk = true; queue = null; engine.speaking = false;
  vi.stubGlobal('speechSynthesis', engine);
  vi.stubGlobal('SpeechSynthesisUtterance', Fake);
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('navigator', { get onLine() { return online; }, userActivation: { get hasBeenActive() { return active; } } });
  vi.stubGlobal('fetch', async () => ({ ok: online, arrayBuffer: async () => new ArrayBuffer(700_000) }));
});
afterEach(() => vi.unstubAllGlobals());
const LINE = '今[いま]から/行[い]けば、/最終[さいしゅう]バスに/間[ま]に合[あ]いますか。';

describe('朗讀降級', () => {
  it('有裝置語音就用裝置語音（Android 的 ja_JP 也認得）', async () => {
    voices = [voice('en', 'en-US', true), voice('Cloud', 'ja-JP', false), voice('Local', 'ja_JP', true)];
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('local');
    expect(spoken[0]).toMatchObject({ voice: 'Local', text: '今から行けば、最終バスに間に合いますか。' });
  });
  it('連線時自然語音優先，離線改用裝置語音', async () => {
    voices = [voice('Haruka Desktop', 'ja-JP', true), voice('Nanami Online (Natural)', 'ja-JP', false)];
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('cloud');
    online = false;
    expect((await s.say(LINE)).layer).toBe('local');
    expect(spoken.map(x => x.voice)).toEqual(['Nanami Online (Natural)', 'Haruka Desktop']);
  });
  it('雲端語音出錯時換裝置語音', async () => {
    voices = [voice('Nanami Online (Natural)', 'ja-JP', false), voice('Haruka', 'ja-JP', true)];
    mode = 'cloud-error';
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('local');
  });
  it('使用者指定的語音最優先', async () => {
    voices = [voice('A Natural', 'ja-JP', true), voice('B', 'ja-JP', true)];
    const s = await load();
    s.setSpeechPrefs({ voiceURI: 'B' });
    await s.say(LINE);
    expect(spoken[0].voice).toBe('B');
  });
  it('沒有日語語音：第一次等一下，之後立刻改播內建音檔', async () => {
    voices = [voice('en', 'en-US', true)];
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('file');
    expect(s.speechStore.get()).toMatchObject({ voices: 0, layer: 'file', key: null });
    const t0 = Date.now();
    expect((await s.say(LINE)).layer).toBe('file');
    expect(Date.now() - t0).toBeLessThan(400);
  });
  it('沒有語音也沒有網路：退到文字，流程不會卡住；網路回來就恢復', async () => {
    online = false;
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('text');
    online = true;
    expect((await s.say(LINE)).layer).toBe('file');
  });
  it('沒有收錄的句子沒有音檔，直接退到文字', async () => {
    const s = await load();
    expect((await s.say('これは収録[しゅうろく]していない/文[ぶん]です。')).layer).toBe('text');
  });
  it('單獨播一塊：有語音就唸那一塊，沒有就從整句音檔切出來', async () => {
    voices = [voice('Local', 'ja-JP', true)];
    let s = await load();
    await s.sayChunks(LINE, 1, 2);
    expect(spoken[0].text).toBe('行けば、');
    voices = [];
    s = await load();
    expect((await s.sayChunks(LINE, 1, 2)).layer).toBe('file');
    const { default: index } = await import('../src/data/audio-index.json');
    const t = (index.at as Record<string, number[]>)['今から行けば、最終バスに間に合いますか。'];
    expect(played[0][0]).toBeCloseTo(t[5] / 1000 + 0.046, 3); // 從第 2 塊開頭播
    expect(played[0][1]).toBeGreaterThanOrEqual(t[6] / 1000);
    expect(played[0][1]).toBeLessThan(t[6] / 1000 + 0.6); // 播到第 2 塊結尾就停
  });
  it('瀏覽器完全不支援朗讀', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    const s = await load();
    expect((await s.say(LINE)).layer).toBe('file');
  });
  it('引擎裝死：2.5 秒後放棄，下一句不再等', async () => {
    voices = [voice('Local', 'ja-JP', true)];
    mode = 'dead';
    const s = await load();
    const t0 = Date.now();
    expect((await s.say(LINE)).layer).toBe('file');
    expect(Date.now() - t0).toBeLessThan(3200);
    const t1 = Date.now();
    expect((await s.say(LINE)).layer).toBe('file');
    expect(Date.now() - t1).toBeLessThan(300);
    s.retryEngine(); // 使用者按「試聽」
    mode = 'ok';
    expect((await s.say(LINE)).layer).toBe('local');
  });
  it('使用者還沒點過畫面：不出聲，也不誤報「沒有聲音」', async () => {
    voices = [voice('Local', 'ja-JP', true)];
    active = false;
    const s = await load();
    expect(await s.say(LINE)).toMatchObject({ cut: true });
    expect(s.speechStore.get()).toMatchObject({ key: null, layer: null });
    active = true;
    expect((await s.say(LINE)).layer).toBe('local');
    expect(spoken).toHaveLength(1);
  });
  it('連按兩句：前一句回報被打斷，不會誤報「沒有聲音」', async () => {
    voices = [voice('Local', 'ja-JP', true)];
    const s = await load();
    await s.jaVoices();
    const first = s.say(LINE);
    await new Promise(ok => setTimeout(ok, 8));
    const second = s.say('はい、/お願[ねが]いします。');
    expect(await first).toMatchObject({ cut: true });
    expect(await second).toMatchObject({ layer: 'local', cut: false });
    expect(s.speechStore.get().layer).toBe('local');
    expect(spoken.map(x => x.text)).toEqual(['はい、お願いします。']);
  });
  it('多句分開送，容易唸錯的字送假名，速度會疊乘並限制範圍', async () => {
    voices = [voice('Local', 'ja-JP', true)];
    const s = await load();
    s.setSpeechPrefs({ rate: 0.8 });
    await s.say('一人[ひとり]なんですが、/入[はい]れますか。/お願[ねが]いします。', { rate: 0.75 });
    expect(spoken.map(x => x.text)).toEqual(['一人なんですが、はいれますか。', 'お願いします。']);
    expect(spoken[0].rate).toBeCloseTo(0.6);
    await s.say(LINE, { rate: 0.1, exact: true });
    expect(spoken.at(-1)!.rate).toBe(0.4);
  });
});

describe('介面偏好（LocalStorage）', () => {
  const store = (over: Partial<Storage>) => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {}, ...over });
  const boot = async () => { vi.resetModules(); return import('../src/store/prefs.ts'); };
  it('壞掉的 JSON、不合法的值、整個不能讀，都回到預設值', async () => {
    for (const over of [{ getItem: () => '{oops' }, { getItem: () => '{"mode":"x","loops":99,"slow":"a"}' }, { getItem: () => { throw new Error('blocked'); } }]) {
      const saved: string[] = [];
      store({ ...over, setItem: (_: string, v: string) => void saved.push(v) });
      (await boot()).setPrefs({});
      expect(JSON.parse(saved[0])).toEqual({ mode: 'kana', theme: 'auto', slow: 0.75, loops: 3 });
    }
  });
  it('空間滿了也不會丟錯', async () => {
    store({ setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } });
    const m = await boot();
    expect(() => m.setPrefs({ mode: 'blind' })).not.toThrow();
  });
});

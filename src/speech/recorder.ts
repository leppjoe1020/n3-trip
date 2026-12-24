// 跟讀錄音。錄音只留在這個分頁的記憶體，不上傳也不存檔。
import { isInstalled, isIOS, isWebKit } from '../ui/platform.ts';
import { audioSession } from './speak.ts';

export type MicError = 'denied' | 'missing' | 'busy' | 'unsupported';
const denied = () =>
  import.meta.env.MODE === 'single'
    ? '這個預覽頁拿不到麥克風。照樣跟讀，再用下面的檢查表自評。'
    : isIOS()
      ? isInstalled() ? '麥克風被擋住了。關掉這個 App 再打開，跳出詢問時選「允許」。' : '麥克風被擋住了。點網址列左邊的圖示、網站設定，把麥克風改成允許，再試一次。'
      : '瀏覽器擋住了麥克風。點網址列旁的圖示，把麥克風改成允許，再試一次。';
const MIC_HELP: Record<Exclude<MicError, 'denied'>, string> = {
  missing: '找不到麥克風。接上耳機麥克風，或改用手機練習。',
  busy: '麥克風正被別的程式使用。關掉視訊或錄音軟體後再試一次。',
  unsupported: '這個瀏覽器不能錄音。你可以照樣跟讀，再用檢查表自評。',
};
export const micHelp = (e: MicError) => (e === 'denied' ? denied() : MIC_HELP[e]);

export interface TakeAnalysis {
  /** 開口到收尾，秒 */
  spoken: number;
  /** 中間超過 0.22 秒的停頓：[開始, 結束]，從開口起算 */
  pauses: [number, number][];
  /** 音量輪廓，0–1，畫圖用 */
  envelope: number[];
}
export interface Take {
  url: string;
  analysis: TakeAnalysis | null;
}

const FRAME = 0.02;
export const MIN_PAUSE = 0.22;

/** 從音量找出開口、收尾和停頓。門檻跟著這次錄音的底噪走，不用固定值 */
export function analyze(samples: Float32Array, sampleRate: number): TakeAnalysis | null {
  const size = Math.max(1, Math.round(sampleRate * FRAME));
  const level: number[] = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    level.push(Math.sqrt(sum / size));
  }
  if (level.length < 10) return null;
  const sorted = [...level].sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * 0.1)];
  const peak = sorted[Math.floor(sorted.length * 0.95)];
  if (peak < 0.008 || peak < noise * 2.5) return null; // 幾乎沒聲音
  const gate = noise + (peak - noise) * 0.12;
  const voiced = level.map(v => v > gate);
  const start = voiced.indexOf(true), end = voiced.lastIndexOf(true);
  if (end - start < 5) return null;
  const pauses: [number, number][] = [];
  for (let i = start, run = 0; i <= end; i++) {
    if (!voiced[i]) { run++; continue; }
    if (run * FRAME >= MIN_PAUSE) pauses.push([(i - run - start) * FRAME, (i - start) * FRAME]);
    run = 0;
  }
  return { spoken: (end - start + 1) * FRAME, pauses, envelope: level.slice(start, end + 1).map(v => Math.min(1, v / (peak * 1.15))) };
}

export interface Recording {
  stop: () => Promise<Take>;
  cancel: () => void;
}

export async function record(): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw 'unsupported' satisfies MicError;
  let stream: MediaStream;
  // iPhone 在「播放」模式下不給錄音，先還原；拿到麥克風後再切成邊錄邊播，接藍牙耳機時才不會跑掉
  audioSession('auto');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    audioSession('playback');
    const name = (e as DOMException)?.name;
    throw (name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'denied') satisfies MicError;
  }
  audioSession('play-and-record');
  const release = () => {
    stream.getTracks().forEach(t => t.stop());
    audioSession('playback'); // 不切回來，之後的聲音會從聽筒小聲地出來
  };
  // Safari 錄 mp4 最穩（新版也會說支援 webm，但不一定解得開），Chrome 和 Firefox 用 webm
  const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const type = (isWebKit() ? ['audio/mp4', ...types] : types).find(t => MediaRecorder.isTypeSupported(t));
  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  } catch {
    release();
    throw 'unsupported' satisfies MicError;
  }
  const parts: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  rec.start(200);
  return {
    cancel() {
      if (rec.state !== 'inactive') rec.stop();
      release();
    },
    stop: () =>
      new Promise<Take>(done => {
        rec.onstop = async () => {
          release(); // 馬上放掉麥克風，瀏覽器的錄音標示才會消失
          const blob = new Blob(parts, { type: rec.mimeType });
          let analysis: TakeAnalysis | null = null;
          try {
            const ctx = new OfflineAudioContext(1, 1, 44100);
            const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
            analysis = analyze(buf.getChannelData(0), buf.sampleRate);
          } catch { /* 解不開就只提供播放 */ }
          done({ url: URL.createObjectURL(blob), analysis });
        };
        if (rec.state !== 'inactive') rec.stop();
        else rec.onstop?.(new Event('stop'));
      }),
  };
}

export interface RhythmAdvice {
  /** 拍／秒 */
  rate: number;
  speed: 'fast' | 'slow' | 'ok' | 'unsure';
  /** 句子裡該停的地方數、實際停的次數 */
  wantPauses: number;
  gotPauses: number;
  text: string;
}

/** 把錄音和目標比：語速差多少、停頓次數對不對。只量得到節奏，量不到發音準不準 */
export function advise(a: TakeAnalysis, moras: number, targetRate: number, wantPauses: number): RhythmAdvice {
  const quiet = a.pauses.reduce((n, [s, e]) => n + e - s, 0);
  const rate = moras / Math.max(0.3, a.spoken - quiet);
  // 人講日文大約 3–12 拍／秒，超出範圍多半是沒錄完整或收到雜音，不硬給評語
  if (rate > 13 || rate < 2) return { rate, speed: 'unsure', wantPauses, gotPauses: a.pauses.length, text: '收到的聲音太短或斷斷續續，量不準。靠近麥克風，整句再錄一次。' };
  const ratio = rate / targetRate;
  const speed = ratio > 1.2 ? 'fast' : ratio < 0.8 ? 'slow' : 'ok';
  const got = a.pauses.length;
  const parts = [
    speed === 'ok' ? '語速剛好。' : speed === 'slow' ? `比目標慢 ${Math.round((1 - ratio) * 100)}%，多半是詞和詞之間斷開了，試著把一塊連著唸。` : `比目標快 ${Math.round((ratio - 1) * 100)}%，長音和っ 可能被吃掉了。`,
    got > wantPauses ? `停了 ${got} 次，這句只需要停 ${wantPauses} 次。` : got < wantPauses ? `標點的地方要停一下，這次少停了 ${wantPauses - got} 次。` : wantPauses ? '停頓次數正確。' : '',
  ];
  return { rate, speed, wantPauses, gotPauses: got, text: parts.join('') };
}

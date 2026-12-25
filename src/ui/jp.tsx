import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { HAN, chunkRomaji, parse, plain, type Chunk } from '../core/ruby.ts';
import type { Markup } from '../data/types.ts';
import { say, speechStore, stop } from '../speech/speak.ts';
import { usePrefs, type DisplayMode } from '../store/prefs.ts';
import { draft } from './router.ts';

/** 詞塊的內容。show＝要不要標假名 */
export function ChunkText({ c, show }: { c: Chunk; show: boolean }) {
  return c.toks.map((t, i) => {
    const body = t.r !== undefined && show ? <ruby>{t.t}<rt>{t.r}</rt></ruby> : t.t;
    return t.key ? <span key={i} className="key">{body}</span> : <span key={i}>{body}</span>;
  });
}

/**
 * 日文句。跟著頂部的三段切換：假名標註／羅馬拼音／純漢字盲測。
 * peek：盲測時可以點詞塊偷看讀音（放在按鈕裡的句子不能用）
 */
export function JP({ src, mode, peek = false, className = '', onPeek }: { src: Markup; mode?: DisplayMode; peek?: boolean; className?: string; onPeek?: (c: Chunk) => void }) {
  const prefs = usePrefs();
  const m = mode ?? prefs.mode;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <span lang="ja" className={`jp ${m === 'romaji' ? 'jp-romaji' : ''} ${className}`}>
      {parse(src).map((c, i) => {
        if (m === 'blind' && peek && HAN.test(c.text)) {
          return (
            <button key={i} type="button" aria-label={open === i ? `${c.text}，${c.kana}` : `${c.text}，點一下看讀音`}
              className="chunk text-left decoration-sub decoration-dotted decoration-2 underline-offset-[0.35em] hover:underline"
              onClick={() => { setOpen(open === i ? null : i); if (open !== i) onPeek?.(c); }}>
              <ChunkText c={c} show={open === i} />
            </button>
          );
        }
        return (
          <span key={i} className="chunk">
            <ChunkText c={c} show={m === 'kana'} />
            {m === 'romaji' && <span className="ro" lang="ja-Latn">{chunkRomaji(c)}</span>}
          </span>
        );
      })}
    </span>
  );
}

export const useSpeech = () => useSyncExternalStore(speechStore.subscribe, speechStore.get, speechStore.get);

const Icon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    {on ? <rect x="6" y="6" width="12" height="12" rx="1.5" /> : (
      <>
        <path d="M4 9.5h3.6L13 5v14l-5.4-4.5H4z" />
        <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export function Speak({ src, rate, id, who, children, className = 'btn btn-quiet btn-sm' }: { src: Markup; rate?: number; id?: string; who?: 'm' | 'f'; children?: ReactNode; className?: string }) {
  const key = id ?? `${src}@${rate ?? 1}`;
  const on = useSpeech().key === key;
  return (
    <button type="button" className={className} aria-label={on ? '停止播放' : `播放：${plain(src)}`} onClick={() => (on ? stop() : void say(src, { rate, key, who }))}>
      <Icon on={on} />
      {children}
    </button>
  );
}

/** 沒有日語語音時的說明，看過就能收起來。裝置有語音就什麼都不顯示 */
export function SpeechNotice() {
  const s = useSpeech();
  const mute = s.layer === 'text' || (s.voices === 0 && import.meta.env.MODE === 'single'); // 單檔版沒有附音檔
  const kind = mute ? 'mute' : s.voices === 0 ? 'file' : null;
  const [seen, setSeen] = useState(() => draft.get('voice-notice'));
  if (!kind || seen === kind) return null;
  return (
    <p className="mb-4 flex items-start gap-2 border-l-4 border-soso bg-panel py-2 pl-3 pr-1 text-sm">
      <span className="flex-1">
        {kind === 'file' ? '這台裝置沒有日語語音，會改播內建的合成音檔。' : '這台裝置現在播不出日語。可以先跟著節拍條和文字練。'}{' '}
        <a href="#me" className="font-bold underline">安裝日語語音</a>
      </span>
      <button type="button" className="min-h-10 px-2 font-bold" onClick={() => { draft.set('voice-notice', kind); setSeen(kind); }}>知道了</button>
    </p>
  );
}

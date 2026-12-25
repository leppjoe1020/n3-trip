// 四種卡片的正面與背面：語境卡、暖身補救卡、台詞卡（關卡、跟讀、聽寫）、動漫對照卡
import type { ReactNode } from 'react';
import { LEVELS } from '../core/translate.ts';
import { evidence, lineOfWord } from '../core/reading.ts';
import { align, romaji } from '../core/ruby.ts';
import { animeLines, missions } from '../data/content.ts';
import { TAGS, TRAPS, type ContextCard, type GrammarTag, type Markup, type WordItem } from '../data/types.ts';
import type { CardRow } from '../store/db.ts';
import { readQuestions, readWords, wordBook, type Library } from '../store/library.ts';
import { StationSign, lineVar, type LineColor } from '../ui/bits.tsx';
import { JP, Speak } from '../ui/jp.tsx';

export interface Face {
  /** 正面整張是一顆按鈕，裡面不能再放按鈕或連結 */
  front: ReactNode;
  back: ReactNode;
  /** 翻面時自動播的句子 */
  audio: Markup;
  tag?: GrammarTag;
  /** 這張卡答對答錯，對弱點標籤算幾分。忘了單字不等於不會那個文法，所以動詞語境卡只算 0.3 */
  weight: number;
  label: string;
}

const Row = ({ line, zh, jp, mean }: { line: LineColor; zh: string; jp: Markup; mean: string }) => (
  <li style={lineVar(line)} className="grid grid-cols-[1fr_auto] items-start gap-2 border-l-4 border-line py-1 pl-3">
    <div className="min-w-0">
      <span className="text-xs font-bold text-line">{zh}</span>
      <div className="text-lg"><JP src={jp} peek /></div>
      <p className="text-sm text-sub">{mean}</p>
    </div>
    <Speak src={jp} />
  </li>
);

const Prompt = ({ top, children }: { top: string; children: ReactNode }) => (
  <div className="grid min-h-56 content-center gap-3 px-2 text-center">
    <p className="text-sm font-medium text-sub">{top}</p>
    {children}
  </div>
);
const Answer = ({ jp, zh, children }: { jp: Markup; zh: string; children?: ReactNode }) => (
  <>
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1 text-xl font-medium"><JP src={jp} peek /></div>
      <Speak src={jp} />
    </div>
    <p className="text-sub">{zh}</p>
    {children && <div className="mt-3 grid gap-2 border-t border-rule pt-3">{children}</div>}
  </>
);

export function contextFace(c: ContextCard): Face {
  const head = align(c.kanji, c.kana) ?? c.kana;
  return {
    label: c.kanji,
    audio: head,
    tag: c.grammar_tag,
    weight: ['kanji', 'keigo'].includes(TAGS[c.grammar_tag].axis) ? 0.7 : 0.3,
    front: <StationSign big kanji={c.kanji} kana={c.kana} romaji={c.romaji} line={({ keigo: 'anime', kanji: 'trip', adverb: 'studio', adj: 'read', verb: 'card', grammar: 'gap' } as const)[c.group]} zh={c.jlpt_level} />,
    back: (
      <>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p lang="ja" className="text-2xl font-bold"><JP src={head} /></p>
            <p className="text-lg font-medium">{c.meaning_zh}</p>
          </div>
          <Speak src={head} />
        </div>
        <ul className="mt-3 grid gap-3">
          <Row line="card" zh="課本" jp={c.textbook_example.jp} mean={c.textbook_example.zh} />
          <Row line="anime" zh="動漫" jp={c.anime_casual_example.jp} mean={c.anime_casual_example.zh} />
          <Row line="trip" zh="旅行" jp={c.solo_travel_example.jp} mean={c.solo_travel_example.zh} />
        </ul>
        <p className="mt-3 border-t border-rule pt-3 text-sm"><b className="text-no">常見誤區</b>　{c.common_trap}</p>
        <p className="mt-1 text-xs text-sub">文法：{TAGS[c.grammar_tag].zh}</p>
      </>
    ),
  };
}

function drillFace(row: CardRow, lib: Library): Face | null {
  const d = lib.drill.get(row.ref);
  if (!d) return null;
  const { spot, q } = d;
  const right = q.options.find(o => o.ok)!;
  const mine = q.options.find(o => o.text === row.picked);
  const full = q.jp.includes('（　）') ? q.jp.replace('（　）', `{${right.text}}`) : q.jp;
  return {
    label: spot.title, audio: full.replace(/[{}]/g, ''), tag: spot.tag, weight: 1,
    front: (
      <Prompt top={`補救卡：${spot.title}`}>
        <div className="text-2xl font-medium"><JP src={q.jp} /></div>
        <p className="text-sub">{q.zh}</p>
      </Prompt>
    ),
    back: (
      <Answer jp={full} zh={q.zh}>
        <p><b className="text-ok">正解</b>　<JP src={right.text} />：{right.why}</p>
        {mine && <p><b className="text-no">上次你選</b>　<JP src={mine.text} />：{mine.why}</p>}
        <p className="text-sm text-sub">{spot.rule_zh}</p>
      </Answer>
    ),
  };
}

/** m04.0.1＝關卡 4 第 1 段的第 2 個說法。補救卡要問情境，所以往回找任務說明 */
function lineFace(row: CardRow, lib: Library): Face | null {
  const l = lib.line.get(row.ref);
  if (!l) return null;
  const [mid, turn, opt] = row.ref.split('.');
  const t = missions.find(m => m.id === mid)?.turns[Number(turn)];
  const o = t && opt !== undefined ? t.options[Number(opt)] : undefined;
  const mission = missions.find(m => m.id === mid);
  return {
    label: l.zh, audio: l.jp, tag: t?.options.find(x => x.tag)?.tag, weight: 0.7,
    front: (
      <Prompt top={mission && o ? `獨旅現場：${mission.title_zh}` : '這句日文怎麼說？'}>
        <p className="text-xl font-bold leading-relaxed">{t && o ? t.task_zh : l.zh}</p>
        {t && o && <div className="text-sub"><JP src={t.npc.jp} /></div>}
      </Prompt>
    ),
    back: <Answer jp={l.jp} zh={l.zh}>{o && <p className="text-sm">{o.why}</p>}</Answer>,
  };
}

function animeFace(row: CardRow): Face | null {
  const a = animeLines.find(x => x.id === row.ref);
  if (!a) return null;
  return {
    label: a.zh, audio: a.travel.jp, tag: 'register', weight: 0.7,
    front: (
      <Prompt top="旅行時要怎麼說？">
        <div className="text-2xl font-bold"><JP src={a.anime.jp} /></div>
        <p className="text-sub">{a.zh}</p>
      </Prompt>
    ),
    back: (
      <Answer jp={a.travel.jp} zh={`${LEVELS[a.travel.level].zh}：${LEVELS[a.travel.level].note}`}>
        <p><b>課本形</b>　<JP src={a.textbook.jp} /></p>
        <p className="text-sm text-sub">{a.note_zh}</p>
      </Answer>
    ),
  };
}

/** 單字表：正面是字，背面是意思和一句例句 */
function bookFace(w: WordItem): Face {
  const head = align(w.kanji, w.kana) ?? w.kana;
  return {
    label: w.kanji, audio: w.jp, weight: 0,
    front: <StationSign big kanji={w.kanji} kana={w.kana} romaji={romaji(head)} line="studio" zh="N3 單字" />,
    back: (
      <Answer jp={head} zh={w.zh}>
        <ul><Row line="studio" zh="例句" jp={w.jp} mean={w.jz} /></ul>
      </Answer>
    ),
  };
}

/** 讀解的生字：正面看字，背面看它在文章裡怎麼用 */
function wordFace(row: CardRow): Face | null {
  const hit = readWords.get(row.ref);
  const own = wordBook.get(row.ref);
  if (!hit) return own ? bookFace(own) : null;
  const { word: w, passage: p } = hit;
  const head = align(w.kanji, w.kana) ?? w.kana;
  const src = lineOfWord(p, w.kanji);
  return {
    label: w.kanji, audio: head, weight: 0,
    front: <StationSign big kanji={w.kanji} kana={w.kana} romaji={romaji(head)} line="read" zh={`讀解：${p.title_zh}`} />,
    back: (
      <Answer jp={head} zh={w.zh}>
        {src && <div><p className="text-sm font-bold text-read">文章裡這樣用</p><div className="text-lg"><JP src={src.jp.replace(/[{}]/g, '')} peek /></div><p className="text-sm text-sub">{src.zh}</p></div>}
      </Answer>
    ),
  };
}

/** 讀解答錯的題目：只留關鍵句再考一次，不用重讀整篇 */
function readFace(row: CardRow): Face | null {
  const hit = readQuestions.get(row.ref);
  if (!hit) return null;
  const { passage: p, q, n } = hit;
  const right = q.options.find(o => o.ok)!;
  const mine = q.options.find(o => o.text === row.picked);
  const lines = evidence(p, n);
  return {
    label: `讀解：${p.title_zh}`, audio: lines[0].jp.join('、').replace(/[{}]/g, ''), weight: 0,
    front: (
      <Prompt top={`讀解：${p.title_zh}`}>
        <div className="grid gap-1 border-l-4 border-read pl-3 text-left text-lg">{lines.map(l => <div key={l.id}><JP src={l.jp.join('　').replace(/[{}]/g, '')} /></div>)}</div>
        <p className="text-left text-lg font-bold"><JP src={q.ask} /></p>
      </Prompt>
    ),
    back: (
      <Answer jp={right.text} zh={right.why}>
        {mine && <p><b className="text-no">上次你選</b>　<JP src={mine.text} />：{mine.trap && <b>{TRAPS[mine.trap]}，</b>}{mine.why}</p>}
        <p className="text-sm text-sub">{q.zh}</p>
        {lines.map(l => <p key={l.id} className="text-sm text-sub">關鍵句：{l.zh}</p>)}
        <p><a href={`#read-${p.id}`} className="text-sm font-bold underline">回去讀整篇</a></p>
      </Answer>
    ),
  };
}

/** 內容包被移除後，舊卡片可能找不到內容，回傳 null 讓佇列跳過 */
export function faceOf(row: Pick<CardRow, 'kind' | 'ref' | 'picked'>, lib: Library): Face | null {
  switch (row.kind) {
    case 'ctx': {
      const c = lib.card.get(row.ref);
      return c ? contextFace(c) : null;
    }
    case 'drill': return drillFace(row as CardRow, lib);
    case 'line': return lineFace(row as CardRow, lib);
    case 'anime': return animeFace(row as CardRow);
    case 'word': return wordFace(row as CardRow);
    case 'read': return readFace(row as CardRow);
    case 'listen': case 'quiz': return null; // 不在卡片頁複習
  }
}

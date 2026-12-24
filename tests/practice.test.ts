import { describe, expect, it } from 'vitest';
import { blankTag, checkBlank, liveDiff, makeItem, type Blank } from '../src/core/dictation.ts';
import { gradeFree } from '../src/core/grade.ts';
import { lengthOf, pickLines, seeded } from '../src/core/pool.ts';
import { withPitch, describePitch } from '../src/core/prosody.ts';
import { parse, plain } from '../src/core/ruby.ts';
import { backChain, checklist, moraCount, pauseCount, timeline } from '../src/core/shadow.ts';
import { readingIndex } from '../src/core/split.ts';
import { advise, analyze } from '../src/speech/recorder.ts';
import { allLines, missions } from '../src/data/content.ts';

const lines = allLines();
const dict = readingIndex(lines).dict;
const show = (jp: string, kind: 'particle' | 'form' | 'both', max = 9) => {
  const it = makeItem(jp, kind, max, seeded(1));
  return it.pieces.map(p => ('text' in p ? p.text.map(t => t.t).join('') : `【${plain(it.blanks[p.blank].answer)}】`)).join('');
};

describe('聽寫', () => {
  const src = '浅草[あさくさ]に^到達點/行[い]きたいんですが、^前言/どこで^場所/{乗[の]り換[か]えれば}/いいですか。';
  it('挖助詞、挖句型、混合', () => {
    expect(show(src, 'particle')).toBe('浅草【に】行きたいんですが、どこ【で】乗り換えればいいですか。');
    expect(show(src, 'form')).toBe('浅草に行きたいんですが、どこで【乗り換えれば】いいですか。');
    expect(show(src, 'both')).toBe('浅草【に】行きたいんですが、どこ【で】【乗り換えれば】いいですか。');
  });
  it('每一句挖完再填回去，都等於原句', () => {
    for (const l of lines) for (const k of ['particle', 'form', 'both'] as const) {
      const it = makeItem(l.jp, k, 3, seeded(3));
      expect(it.pieces.map(p => ('text' in p ? p.text.map(t => t.t).join('') : plain(it.blanks[p.blank].answer))).join('')).toBe(plain(l.jp));
    }
  });
  it('答案自己一定判對（漢字與假名兩種寫法）', () => {
    for (const l of lines) for (const b of makeItem(l.jp, 'both', 3, seeded(5)).blanks) {
      expect(checkBlank(plain(b.answer), b), l.id).toBe(true);
      expect(checkBlank(parse(b.answer).map(c => c.kana).join(''), b), l.id).toBe(true);
      expect(liveDiff(plain(b.answer), b).every(x => x.s === 'ok'), l.id).toBe(true);
    }
  });
  const wo: Blank = { kind: 'particle', answer: 'を', role: '受詞' };
  it('同音助詞要分清楚：お 不等於を，わ 不等於は', () => {
    expect(checkBlank('お', wo)).toBe(false);
    expect(checkBlank('o', wo)).toBe(true);
    expect(checkBlank('わ', { kind: 'particle', answer: 'は' })).toBe(false);
    expect(checkBlank('', wo)).toBe(false);
  });
  it('即時比對：打對的綠，從第一個錯字開始紅，羅馬字打一半先不判', () => {
    const b: Blank = { kind: 'form', answer: '落[お]としてしまった' };
    expect(liveDiff('落と', b).map(x => x.s)).toEqual(['ok', 'ok']);
    expect(liveDiff('落とすて', b).map(x => x.s)).toEqual(['ok', 'ok', 'bad', 'bad']);
    expect(liveDiff('otosh', b).at(-1)).toEqual({ t: 'sh', s: 'pending' });
    expect(liveDiff('', b)).toEqual([]);
  });
  it('空格對應到弱點標籤', () => {
    expect(blankTag({ kind: 'particle', answer: 'までに' })).toBe('made');
    expect(blankTag({ kind: 'form', answer: '落[お]としてしまった' }, 'te-shimau')).toBe('te-shimau');
    expect(blankTag({ kind: 'form', answer: '守[まも]って' }, 'wa-ga')).toBeUndefined(); // 動詞寫錯不能算成は／が 不熟
    expect(blankTag({ kind: 'form', answer: '探[さが]す' }, 'te-iru')).toBeUndefined();
  });
});

describe('關卡打字評分', () => {
  it('每個寫好的選項丟進去，判定和標註一致', () => {
    for (const m of missions) m.turns.forEach((t, i) => t.options.forEach(o => expect(gradeFree(plain(o.jp), t, dict).verdict, `${m.id}.${i} ${plain(o.jp)}`).toBe(o.verdict)));
  });
  const t = missions.find(m => m.id === 'm04')!.turns[0];
  it('羅馬字也能過關；漏掉重點會說漏了什麼', () => {
    expect(gradeFree('nimotsu wo azukatte moraemasuka', t, dict).verdict).toBe('natural');
    const r = gradeFree('こんにちは', t, dict);
    expect(r.verdict).toBe('misread');
    expect(r.missing).toHaveLength(3);
  });
  it('選到「會被誤會」的說法不會因為關鍵字都有就過關', () => expect(gradeFree('荷物を預けてもらえますか', t, dict).verdict).toBe('misread'));
  it('亂打、超長、只有符號都不會壞', () => {
    for (const s of ['', '???', 'あ'.repeat(500), '[[[]]]', '💥']) expect(gradeFree(s, t, dict).verdict).toBe('misread');
  });
});

describe('跟讀', () => {
  const src = 'すみません、/財布[さいふ]を/落[お]としてしまったんですが、/届[とど]いていませんか。';
  const chunks = parse(src);
  it('拍數、停頓數、時間表', () => {
    expect(moraCount(chunks)).toBe(5 + 4 + 12 + 9);
    expect(pauseCount(chunks)).toBe(2);
    const t = timeline(chunks, 5);
    expect(t.at).toHaveLength(moraCount(chunks));
    expect(t.at).toEqual([...t.at].sort((a, b) => a - b));
    expect(t.total).toBeCloseTo((30 / 5) * 1000 + 600);
  });
  it('倒疊從最後一塊開始', () => expect(backChain(3)).toEqual([[2, 3], [1, 3], [0, 3]]));
  it('檢查表永遠有三項，每項都有具體提示', () => {
    for (const l of lines) {
      const c = checklist(parse(l.jp), undefined);
      expect(c.map(x => x.id)).toEqual(['accent', 'pause', 'ending']);
      expect(c.every(x => x.tips.length > 0 && x.tips.every(s => s.length > 4))).toBe(true);
    }
  });
  it('音高說明', () => {
    const ms = withPitch(parse('財布[さいふ]を'), '0110')[0];
    expect(describePitch(ms)).toBe('唸到「ふ」之後往下掉');
    expect(describePitch(withPitch(parse('雨[あめ]が'), '100')[0])).toBe('第一拍高，之後往下掉');
    expect(describePitch(withPitch(parse('雨[あめ]が'), undefined)[0])).toBe('');
  });
});

/** 做一段假錄音：[有聲秒數, 停頓秒數, 有聲秒數…] */
const fake = (parts: number[], sr = 16_000, noise = 0.002) => {
  const rnd = seeded(9);
  const lead = parts.length ? [0.3, ...parts, 0.4] : [1.5]; // 頭尾留白；沒給就是整段安靜
  const out: number[] = [];
  lead.forEach((sec, i) => { for (let k = 0; k < sec * sr; k++) out.push((i % 2 ? Math.sin(k / 9) * 0.3 : 0) + (rnd() - 0.5) * noise); });
  return new Float32Array(out);
};
describe('錄音分析', () => {
  it('量得到說話長度和停頓位置', () => {
    const a = analyze(fake([1.0, 0.4, 1.2]), 16_000)!;
    expect(a.spoken).toBeCloseTo(2.6, 1);
    expect(a.pauses).toHaveLength(1);
    expect(a.pauses[0][1] - a.pauses[0][0]).toBeCloseTo(0.4, 1);
  });
  it('底噪大也不會誤判', () => expect(analyze(fake([1.0, 0.4, 1.2], 16_000, 0.03), 16_000)!.pauses).toHaveLength(1));
  it('促音造成的短暫無聲不算停頓', () => expect(analyze(fake([0.6, 0.12, 0.6]), 16_000)!.pauses).toHaveLength(0));
  it('沒講話回傳 null', () => {
    expect(analyze(fake([]), 16_000)).toBeNull();
    expect(analyze(new Float32Array(100), 16_000)).toBeNull();
  });
  it('建議：太慢、太快、少停、量不準', () => {
    const a = analyze(fake([1.0, 0.4, 1.2]), 16_000)!;
    expect(advise(a, 14, 6.5, 1)).toMatchObject({ speed: 'ok', gotPauses: 1 });
    expect(advise(a, 8, 6.5, 1).speed).toBe('slow');
    expect(advise(a, 24, 6.5, 1).speed).toBe('fast');
    expect(advise(a, 14, 6.5, 2).text).toContain('少停了 1 次');
    expect(advise(a, 90, 6.5, 1).speed).toBe('unsure');
  });
});

describe('練習池', () => {
  it('同一天固定、不同天不同，同一張卡不出兩句，學過的優先', () => {
    const test = (l: { id: string; jp: string }) => /^c\d+\./.test(l.id) && lengthOf(l.jp) < 30;
    const a = pickLines(lines, new Set(), 1, 5, test), b = pickLines(lines, new Set(), 1, 5, test), c = pickLines(lines, new Set(), 2, 5, test);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(new Set(a.map(x => x.id.split('.')[0])).size).toBe(5);
    expect(pickLines(lines, new Set(['c10', 'c20']), 3, 2, test).map(x => x.id.split('.')[0]).sort()).toEqual(['c10', 'c20']);
  });
});

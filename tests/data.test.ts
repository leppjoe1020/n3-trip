import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chunkMoras } from '../src/core/prosody.ts';
import { parse, plain } from '../src/core/ruby.ts';
import { checkBatch, checkSeed } from '../src/core/validate.ts';
import { allLines, builtinCards } from '../src/data/content.ts';
import { seedData } from '../src/data/seedData.ts';
import type { SeedData } from '../src/data/types.ts';

const pitch = JSON.parse(readFileSync('src/data/prosody.json', 'utf8')) as Record<string, string>;
const audio = JSON.parse(readFileSync('src/data/audio-index.json', 'utf8')) as { packs: string[]; at: Record<string, number[]> };

describe('種子資料', () => {
  it('通過全部檢查', () => expect(checkSeed(seedData).issues).toEqual([]));
  it('數量', () => {
    expect(seedData.cards).toHaveLength(60);
    expect(seedData.blindSpots).toHaveLength(20);
    expect(seedData.missions).toHaveLength(12);
    expect(seedData.missions.every(m => m.turns.length === 3 && m.turns.every(t => t.options.length === 3))).toBe(true);
    expect(seedData.animeLines).toHaveLength(24);
  });
  it('擴充批次也都通過', () => {
    let known = seedData.cards;
    for (const f of readdirSync('src/data/batches').filter(x => x.endsWith('.json'))) {
      const data = JSON.parse(readFileSync(`src/data/batches/${f}`, 'utf8'));
      expect(checkBatch(data, known).errors, f).toEqual([]);
      known = [...known, ...data.cards];
    }
    expect(builtinCards).toHaveLength(known.length); // App 打包到的卡和檔案裡的一樣多
  });
});

describe('音高與音檔', () => {
  // 音高檔只收「OpenJTalk 讀音和資料一致」的句子，所以拍數對得上，就代表讀音核對過
  it('種子資料每一句都有音高，拍數一致', () => {
    const seedIds = /^(c\d{2}|g\d|m\d|a\d)/;
    for (const l of allLines().filter(x => seedIds.test(x.id))) {
      const n = parse(l.jp).reduce((a, c) => a + chunkMoras(c).length, 0);
      expect(pitch[plain(l.jp)]?.length, `${l.id} ${plain(l.jp)}`).toBe(n);
    }
  });
  it('音檔索引指到的範圍都在檔案裡', () => {
    const size = audio.packs.map(p => readFileSync(`public/audio/${p}`).length);
    for (const [t, [p, at, len]] of Object.entries(audio.at)) expect(at + len <= size[p] && len > 1500, t).toBe(true);
  });
});

describe('檢查器抓得到壞資料', () => {
  const broken = (f: (s: SeedData) => void) => { const s = structuredClone(seedData); f(s); return checkSeed(s).errors; };
  const cases: [string, (s: SeedData) => void, RegExp][] = [
    ['缺欄位', s => { delete (s.cards[3] as Partial<(typeof s.cards)[0]>).common_trap; }, /缺欄位 common_trap/],
    ['漢字和假名對不上', s => { s.cards[0].kana = 'まにあえ'; }, /對不上/],
    ['羅馬字錯', s => { s.cards[1].romaji = 'norikaeruu'; }, /羅馬字應為 norikaeru/],
    ['例句讀音和卡片不同', s => { s.cards[3].anime_casual_example.jp = '背中[せなか]は/{預[よ]けた}！'; }, /不一致/],
    ['漢字缺讀音', s => { s.cards[5].textbook_example.jp = '{見つかりました}。'; }, /缺讀音/],
    ['讀音寫成漢字', s => { s.cards[5].textbook_example.jp = '{見[見]つかりました}。'; }, /讀音只能寫假名/],
    ['例句沒有標題字', s => { s.cards[6].solo_travel_example.jp = '{行[い]きます}。'; }, /例句裡沒有/],
    ['占位文字', s => { s.cards[7].meaning_zh = '（略）'; }, /占位/],
    ['簡體字', s => { s.cards[8].common_trap = '这个词'; }, /簡體字/],
    ['沒標重點', s => { s.cards[11].textbook_example.jp = s.cards[11].textbook_example.jp.replace(/[{}]/g, ''); }, /重點/],
    ['助詞功能亂寫', s => { s.cards[1].textbook_example.jp = '次[つぎ]の^亂寫/駅[えき]で/{乗[の]り換[か]えます}。'; }, /沒有「亂寫」/],
    ['兩個正解', s => { s.blindSpots[0].drills[0].options[1].ok = true; }, /正確答案要剛好一個/],
    ['不自然的說法沒寫反應', s => { delete s.missions[0].turns[0].options[1].reply; }, /反應/],
    ['評分關鍵字不可能滿足', s => { s.missions[2].turns[1].must.push(['ぬりかべ']); }, /沒有關鍵字/],
    ['id 重複', s => { s.cards[9].id = 'c01'; }, /重複/],
    ['標籤不存在', s => { (s.cards[10] as { grammar_tag: string }).grammar_tag = 'nope'; }, /grammar_tag/],
    ['禮貌程度順序顛倒', s => { s.animeLines[0].anime.level = 5; }, /由低到高/],
  ];
  it.each(cases)('%s', (_, f, msg) => expect(broken(f).map(e => e.msg).join('\n')).toMatch(msg));
  it('不是資料的東西也不會讓檢查器當掉', () => {
    for (const x of [null, undefined, 3, [], {}, { schema: 2, batch: 'x', cards: [null, 3, {}, []] }]) expect(checkBatch(x).errors.length).toBeGreaterThan(0);
  });
});

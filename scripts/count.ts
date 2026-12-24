// 數量詞的讀音。字典常把「一回」讀成いちかい、「二人」讀成ににん，這裡用規則算，算不準的（一日、十分）留給手寫。
const NUM = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
/** 十種讀法：1–9 和 10 */
const row = (s: string) => s.split(' ');
const plainRow = (c: string) => [...NUM.slice(1), 'じゅう'].map(n => n + c);
const COUNTERS: Record<string, string[]> = {
  時間: row('いちじかん にじかん さんじかん よじかん ごじかん ろくじかん しちじかん はちじかん くじかん じゅうじかん'),
  時: row('いちじ にじ さんじ よじ ごじ ろくじ しちじ はちじ くじ じゅうじ'),
  分: row('いっぷん にふん さんぷん よんぷん ごふん ろっぷん ななふん はっぷん きゅうふん じゅっぷん'),
  週間: row('いっしゅうかん にしゅうかん さんしゅうかん よんしゅうかん ごしゅうかん ろくしゅうかん ななしゅうかん はっしゅうかん きゅうしゅうかん じゅっしゅうかん'),
  周: row('いっしゅう にしゅう さんしゅう よんしゅう ごしゅう ろくしゅう ななしゅう はっしゅう きゅうしゅう じゅっしゅう'),
  回: row('いっかい にかい さんかい よんかい ごかい ろっかい ななかい はっかい きゅうかい じゅっかい'),
  階: row('いっかい にかい さんがい よんかい ごかい ろっかい ななかい はっかい きゅうかい じゅっかい'),
  個: row('いっこ にこ さんこ よんこ ごこ ろっこ ななこ はっこ きゅうこ じゅっこ'),
  杯: row('いっぱい にはい さんばい よんはい ごはい ろっぱい ななはい はっぱい きゅうはい じゅっぱい'),
  本: row('いっぽん にほん さんぼん よんほん ごほん ろっぽん ななほん はっぽん きゅうほん じゅっぽん'),
  匹: row('いっぴき にひき さんびき よんひき ごひき ろっぴき ななひき はっぴき きゅうひき じゅっぴき'),
  泊: row('いっぱく にはく さんぱく よんはく ごはく ろっぱく ななはく はっぱく きゅうはく じゅっぱく'),
  冊: row('いっさつ にさつ さんさつ よんさつ ごさつ ろくさつ ななさつ はっさつ きゅうさつ じゅっさつ'),
  歳: row('いっさい にさい さんさい よんさい ごさい ろくさい ななさい はっさい きゅうさい じゅっさい'),
  日: row('? ふつか みっか よっか いつか むいか なのか ようか ここのか とおか'),
  日間: row('いちにちかん ふつかかん みっかかん よっかかん いつかかん むいかかん なのかかん ようかかん ここのかかん とおかかん'),
  年間: row('いちねんかん にねんかん さんねんかん よねんかん ごねんかん ろくねんかん ななねんかん はちねんかん きゅうねんかん じゅうねんかん'),
  分間: row('いっぷんかん にふんかん さんぷんかん よんぷんかん ごふんかん ろっぷんかん ななふんかん はっぷんかん きゅうふんかん じゅっぷんかん'),
  年: row('いちねん にねん さんねん よねん ごねん ろくねん ななねん はちねん きゅうねん じゅうねん'),
  人: row('ひとり ふたり さんにん よにん ごにん ろくにん ななにん はちにん きゅうにん じゅうにん'),
  点: row('いってん にてん さんてん よんてん ごてん ろくてん ななてん はってん きゅうてん じゅってん'),
  枚: plainRow('まい'), 名: plainRow('めい'), 台: plainRow('だい'), 度: plainRow('ど'),
  口: row('ひとくち ふたくち ? ? ? ? ? ? ? ?'), 晩: row('ひとばん ふたばん ? ? ? ? ? ? ? ?'), 駅: row('ひとえき ふたえき ? ? ? ? ? ? ? ?'),
};
const KAN = '一二三四五六七八九';
const value = (s: string): number => {
  if (/^\d+$/.test(s)) return Number(s);
  const m = /^([一二三四五六七八九]?)(十?)([一二三四五六七八九]?)$/.exec(s);
  if (!m) return 0;
  return m[2] ? (m[1] ? KAN.indexOf(m[1]) + 1 : 1) * 10 + (m[3] ? KAN.indexOf(m[3]) + 1 : 0) : KAN.indexOf(m[1] || m[3]) + 1;
};

/** 「二十分」→ にじゅっぷん。算不準就回傳 null */
export function countReading(num: string, counter: string): string | null {
  const t = COUNTERS[counter], n = value(num);
  if (!t || n < 1 || n > 99) return null;
  if (counter === '日' || counter === '日間') {
    const kan = counter === '日間' ? 'かん' : '';
    if (n === 20) return `はつか${kan}`;
    if (n === 14 || n === 24) return `${n > 20 ? 'に' : ''}じゅうよっか${kan}`;
    if (n > 10) return `${tens(n)}${NUM[n % 10].replace('なな', 'しち').replace('きゅう', 'く')}にち${kan}`;
  }
  if (counter === '歳' && n === 20) return 'はたち';
  if (counter === '分' && num === '十') return null; // 十分：じゅうぶん 或 じゅっぷん
  if (counter === '人' && n > 10 && n % 10 > 0 && n % 10 < 3) return `${tens(n)}${NUM[n % 10]}にん`;
  const last = n % 10 ? t[n % 10 - 1] : t[9];
  if (last === '?') return null;
  return n > 10 ? (n % 10 ? tens(n) : NUM[Math.floor(n / 10)]) + last : last;
}
const tens = (n: number) => (n >= 20 ? NUM[Math.floor(n / 10)] : '') + 'じゅう';

const NAMES = Object.keys(COUNTERS).sort((a, b) => b.length - a.length).join('|');
const COUNT = new RegExp(`(?<![一二三四五六七八九十百千万\\d,.])([一二三四五六七八九十]{1,3}|\\d{1,2})(${NAMES})(?![\\p{Script=Han}]*\\[)`, 'gu');
/** 字典固定讀錯的詞 */
const WORDS: [RegExp, string][] = [[/来(?=ら[れな])/gu, 'こ'], [/案内所(?!\[)/gu, 'あんないじょ']];
const SHORT: Record<string, string> = { 一: 'いっ', 六: 'ろっ', 八: 'はっ', 十: 'じゅっ' };

/** 在原稿上先補好這些讀音，寫法和手寫的一樣。前面緊接漢字時用 _ 隔開 */
export function withCounts(src: string): string {
  const gap = (whole: string, i: number) => (/[\p{Script=Han}々]/u.test(whole[i - 1] ?? '') ? '_' : '');
  let s = src.replace(COUNT, (all, num: string, c: string, i: number, whole: string) => {
    if (c === '人' && whole[i + all.length] === '前') return all; // 一人前：いちにんまえ
    const r = countReading(num, c);
    return r ? `${gap(whole, i)}${all}[${r}]` : all;
  });
  s = s.replace(/(?<![\p{Script=Han}\d])([一六八十])(?=[かカヶ][月所国])/gu, (_, n: string) => `${n}[${SHORT[n]}]`);
  for (const [re, r] of WORDS) s = s.replace(re, (all: string, i: number, whole: string) => `${gap(whole, i)}${all}[${r}]`);
  return s;
}

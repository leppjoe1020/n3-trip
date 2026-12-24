// 今天的路線：一份 15 分鐘，每份停幾站。純函式。
import type { Station } from '../store/db.ts';

export const SETS: Station[][] = [
  ['warmup', 'cards', 'shadow', 'trip'],
  ['cards', 'read', 'dictation'],
  ['cards', 'read', 'anime'],
  ['cards', 'shadow', 'trip'],
];

export interface StopInfo {
  zh: string;
  /** 站名牌：這一站的日文 */
  kanji: string;
  kana: string;
  romaji: string;
  /** 站名牌上看得到的一行說明 */
  what: string;
  hash: string;
  line: 'gap' | 'card' | 'studio' | 'trip' | 'anime' | 'read';
}
export const STOPS: Record<Station, StopInfo> = {
  warmup: { zh: '暖身', kanji: '準備運動', kana: 'じゅんびうんどう', romaji: 'junbi undō', what: '10 題，約 3 分鐘', hash: 'warmup', line: 'gap' },
  cards: { zh: '卡片', kanji: '復習', kana: 'ふくしゅう', romaji: 'fukushū', what: '到期的卡和今天的新卡，約 6 分鐘', hash: 'cards', line: 'card' },
  shadow: { zh: '跟讀', kanji: '音読', kana: 'おんどく', romaji: 'ondoku', what: '跟著唸 3 句，約 3 分鐘', hash: 'studio-shadow', line: 'studio' },
  trip: { zh: '獨旅現場', kanji: '一人旅', kana: 'ひとりたび', romaji: 'hitoritabi', what: '闖一關，約 3 分鐘', hash: 'trip', line: 'trip' },
  dictation: { zh: '聽寫', kanji: '書き取り', kana: 'かきとり', romaji: 'kakitori', what: '聽 5 句填空，約 5 分鐘', hash: 'studio-dictation', line: 'studio' },
  read: { zh: '讀解', kanji: '掲示板', kana: 'けいじばん', romaji: 'keijiban', what: '讀一篇公告或菜單，約 4 分鐘', hash: 'read-next', line: 'read' },
  listen: { zh: '聽解', kanji: '聴解', kana: 'ちょうかい', romaji: 'chōkai', what: '日檢題型聽 4 題，約 4 分鐘', hash: 'listen', line: 'studio' },
  quiz: { zh: '考題', kanji: '練習問題', kana: 'れんしゅうもんだい', romaji: 'renshū mondai', what: '單字和句型 6 題，約 4 分鐘', hash: 'quiz', line: 'gap' },
  anime: { zh: '翻譯機', kanji: '言い換え', kana: 'いいかえ', romaji: 'iikae', what: '換 3 句台詞，約 3 分鐘', hash: 'anime', line: 'anime' },
};
export const TERMINAL: StopInfo = { zh: '今天到站', kanji: '終点', kana: 'しゅうてん', romaji: 'shūten', what: '今天的份都做完了', hash: 'trip', line: 'card' };

export interface Stop {
  set: number;
  station: Station;
  done: boolean;
}
export interface Plan {
  stops: Stop[];
  next: Stop | null;
  /** 下一站是第幾份（從 1 開始）；全部做完時等於份數 */
  set: number;
  setsDone: number;
  /** 今天一共幾份。中斷後回來的那兩天只有一份 */
  sets: number;
  back: boolean;
}

/**
 * 某一天的四份。會輪流換站：一天只做一份的人，四天之內聽、說、讀、考題都碰得到；
 * 新的文章和聽解題有限，也不會幾天就用完。
 */
export function setsFor(today: number): Station[][] {
  const d = ((today % 4) + 4) % 4;
  return [
    ['warmup', 'cards', (['listen', 'read', 'shadow', 'dictation'] as const)[d], d % 2 ? 'quiz' : 'trip'],
    ['cards', d === 1 ? 'listen' : 'read', d % 2 ? 'shadow' : 'dictation'],
    ['cards', d % 2 ? 'trip' : 'quiz', d === 0 || d === 1 ? 'anime' : 'listen'],
    ['cards', 'shadow', 'trip'],
  ];
}

/** 中斷後回來的那兩天只排這些：看幾張還記得的卡，換幾句台詞 */
export const BACK_SETS: Station[][] = [['cards', 'anime']];

/** 完成數依序抵掉各份的站，所以先做哪一站都算數 */
export function plan(done: Partial<Record<Station, number>>, setsPerDay: number, when: { today?: number; back?: boolean } = {}): Plan {
  const left: Partial<Record<Station, number>> = { ...done };
  const sets = when.back ? BACK_SETS : (when.today === undefined ? SETS : setsFor(when.today)).slice(0, setsPerDay);
  setsPerDay = sets.length;
  const stops = sets.flatMap((list, set) =>
    list.map((station): Stop => {
      const has = (left[station] ?? 0) > 0;
      if (has) left[station]!--;
      return { set, station, done: has };
    }),
  );
  const next = stops.find(s => !s.done) ?? null;
  const setsDone = sets.filter((_, i) => stops.filter(s => s.set === i).every(s => s.done)).length;
  return { stops, next, set: next ? next.set + 1 : setsPerDay, setsDone, sets: setsPerDay, back: !!when.back };
}

/** YYYY-MM-DD → 日序 */
export const dayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
};
/** 距離某一天還有幾天。today 是日序 */
export const daysUntil = (date: string, today: number) => dayOf(date) - today;

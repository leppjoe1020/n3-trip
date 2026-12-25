// 資料型別。內容（cards、missions…）與使用者進度（store/db.ts）分開存放。

/**
 * 日文句一律寫成一行標記，全文、假名、羅馬字、詞塊都由它推導，不另外存：
 *   漢字[かな]   讀音
 *   /            詞塊分界
 *   {…}          這句的重點句型（聽寫會挖掉這裡）
 *   ^功能        助詞功能，寫在詞塊最後面
 * 例：財布[さいふ]を^受詞/{落[お]としてしまった}んですが…^前言
 */
export type Markup = string;

export type JlptLevel = 'N5' | 'N4' | 'N3';

/** 弱點雷達的六個軸 */
export const AXES = {
  particle: '助詞',
  verb: '動詞變化',
  voice: '語態授受',
  logic: '推量接續',
  keigo: '敬語口氣',
  kanji: '漢字詞彙',
} as const;
export type Axis = keyof typeof AXES;

/** 文法標籤：前 20 個和 20 個盲點一一對應 */
export const TAGS = {
  'wa-ga': { zh: 'は／が', axis: 'particle' },
  'ni-de': { zh: 'に／で', axis: 'particle' },
  pair: { zh: '自他動詞', axis: 'particle' },
  made: { zh: 'まで／までに', axis: 'particle' },
  'te-iru': { zh: '〜ている', axis: 'verb' },
  'te-aru': { zh: '〜てある／〜ておく', axis: 'verb' },
  'te-shimau': { zh: '〜てしまう／〜ちゃう', axis: 'verb' },
  'te-kuru': { zh: '〜てくる／〜ていく', axis: 'verb' },
  tokoro: { zh: '〜ところ／〜たばかり', axis: 'verb' },
  conditional: { zh: 'と／ば／たら／なら', axis: 'logic' },
  'you-ni': { zh: '〜ようになる／〜ことになる', axis: 'verb' },
  'sou-you': { zh: '〜そうだ／〜ようだ', axis: 'logic' },
  juju: { zh: 'くれる／もらう', axis: 'voice' },
  passive: { zh: '受身', axis: 'voice' },
  causative: { zh: '使役／使役受身', axis: 'voice' },
  rareru: { zh: '〜られる 的用法', axis: 'voice' },
  keigo: { zh: '尊敬／謙讓', axis: 'keigo' },
  wake: { zh: '〜わけ／〜はず', axis: 'logic' },
  adverb: { zh: '副詞呼應', axis: 'logic' },
  connective: { zh: '接續詞／〜のに', axis: 'logic' },
  'te-form': { zh: 'て形與命令形', axis: 'verb' },
  register: { zh: '口氣切換', axis: 'keigo' },
  'kanji-trap': { zh: '漢字陷阱', axis: 'kanji' },
  // N3 句型：b012 之後的文法卡
  compound: { zh: '複合助詞（について／に対して）', axis: 'particle' },
  degree: { zh: '程度與限定（ほど／さえ／こそ）', axis: 'logic' },
  timing: { zh: '時間關係（うちに／たびに）', axis: 'verb' },
  reason: { zh: '原因與逆接（おかげで／くせに）', axis: 'logic' },
  stance: { zh: '語氣判斷（べき／に違いない）', axis: 'keigo' },
  suffix: { zh: '接尾（がち／っぽい／だらけ）', axis: 'verb' },
} as const satisfies Record<string, { zh: string; axis: Axis }>;
export type GrammarTag = keyof typeof TAGS;

/** 詞塊最後的 ^功能 只能用這些，檢查腳本會擋掉其他寫法 */
export const ROLES = [
  '主題', '對比', '主語', '受詞', '對象', '動作者', '地點', '場所', '到達點', '方向', '經過', '起點', '終點', '期限',
  '時間', '手段', '原因', '狀態', '範圍', '目的', '結果', '一起', '並列', '引用', '條件', '修飾', '也', '強調',
  '順序', '轉折', '前言',
] as const;
export type Role = (typeof ROLES)[number];

export interface Example {
  jp: Markup;
  zh: string;
}

/** N3 核心語境卡。欄位名照需求用 snake_case，方便和 LLM 產出的 JSON 直接對接 */
export interface ContextCard {
  id: string;
  group: 'verb' | 'keigo' | 'kanji' | 'adverb' | 'adj' | 'grammar'; // kanji：名詞　adverb：副詞與接續詞　adj：形容詞與形容動詞　grammar：句型
  kanji: string;
  kana: string;
  romaji: string;
  meaning_zh: string;
  textbook_example: Example;
  anime_casual_example: Example;
  solo_travel_example: Example;
  grammar_tag: GrammarTag;
  jlpt_level: JlptLevel;
  common_trap: string;
}

export interface Choice {
  text: Markup;
  ok: boolean;
  why: string;
}

export interface DrillQuestion {
  id: string;
  level: 1 | 2 | 3; // 1 N4 基礎　2 進階　3 N3 考法
  jp: Markup; // 空格寫成（　）；沒有空格就是直接問意思
  zh: string;
  options: Choice[];
}

export interface BlindSpot {
  id: string;
  tag: GrammarTag;
  title: string;
  why_zh: string;
  rule_zh: string;
  contrast: { jp: Markup; zh: string; note: string }[];
  drills: DrillQuestion[];
}

export interface Line {
  jp: Markup;
  zh: string;
}

export interface MissionOption extends Line {
  verdict: 'natural' | 'awkward' | 'misread'; // 自然／通但怪／會被誤會
  why: string;
  tag?: GrammarTag;
  reply?: Line; // 對方聽到這句的反應；natural 不需要，直接接下一句
}

export interface MissionTurn {
  npc: Line & { speaker: string };
  task_zh: string;
  hints: Line[]; // 關鍵字提示
  must: string[][]; // 打字作答的評分關鍵字：每一組至少要出現一個
  options: MissionOption[];
}

export type StampIcon =
  | 'speaker' | 'pin' | 'key' | 'suitcase' | 'bento' | 'ramen'
  | 'shrimp' | 'aircon' | 'receipt' | 'medicine' | 'wallet' | 'helmet';

export interface Mission {
  id: string;
  kanji: string;
  kana: string;
  romaji: string;
  title_zh: string;
  icon: StampIcon;
  scene_zh: string;
  goal_zh: string;
  turns: MissionTurn[];
  ending: Line & { speaker: string };
  safety_zh?: string;
  fact?: { checked_at: string; source: string; recheck_days: number; note_zh: string };
}

/** 動漫→旅遊翻譯機的範例句。level 1 粗魯　2 朋友間　3 課本禮貌體　4 旅行剛好　5 敬語 */
export interface AnimeLine {
  id: string;
  zh: string;
  anime: { jp: Markup; level: 1 | 2 | 3 | 4 | 5 };
  textbook: { jp: Markup; level: 1 | 2 | 3 | 4 | 5 };
  travel: { jp: Markup; level: 1 | 2 | 3 | 4 | 5 };
  note_zh: string;
}

export interface SeedData {
  schema: 2;
  cards: ContextCard[];
  blindSpots: BlindSpot[];
  missions: Mission[];
  animeLines: AnimeLine[];
}

/* ───────────── 讀解 ───────────── */

/** 錯誤選項用的是哪一種手法 */
export const TRAPS = {
  swap: '張冠李戴',
  number: '數字陷阱',
  time: '時間對調',
  over: '說得太滿',
  none: '文中沒提',
  reverse: '意思相反',
  part: '只對一半',
  cond: '漏看條件',
  // 聽解常見的三種
  sound: '聽起來像',
  who: '主客弄反',
  polite: '口氣不合',
} as const;
export type Trap = keyof typeof TRAPS;

export interface PassageLine {
  id: string; // 第一份文件是 a1、a2…，第二份是 b1…
  kind: 'h' | 'p' | 'l' | 'n' | 's' | 't'; // 標題、段落、條列、※、署名、表格列
  jp: Markup[]; // 表格列有好幾欄，其他只有一個。{…} 是關鍵詞，作答後才畫螢光筆
  zh: string;
  keys?: number[]; // 是第幾題的關鍵句
}
export interface PassageDoc {
  style: 'notice' | 'coupon' | 'menu' | 'mail' | 'chat' | 'guide' | 'table';
  from: Markup;
  from_zh: string;
  lines: PassageLine[];
}
export interface ReadingQuestion {
  id: string;
  skill: string;
  ask: Markup;
  zh: string;
  options: { text: Markup; ok: boolean; trap?: Trap; why: string }[];
}
/** short 短篇、compare 兩份對照、search 情報検索（先看條件再找資料）、mid 中篇文章、long 長篇文章 */
export interface Passage {
  id: string;
  kind: 'short' | 'compare' | 'search' | 'mid' | 'long';
  /** 模擬考用的文章，做完那一回才會出現在讀解清單 */
  use?: Exclude<Use, 'p'>;
  seconds: number; // 建議作答時間
  title: Markup;
  title_zh: string;
  place_zh: string;
  docs: PassageDoc[];
  questions: ReadingQuestion[];
  words: { kanji: string; kana: string; zh: string }[];
}

/* ───────────── 單字 ───────────── */

/** 單字表：一個字配一句。語境卡負責「會用」，這裡負責補 N3 的字量 */
export interface WordItem {
  kanji: string;
  kana: string;
  zh: string;
  jp: Markup;
  jz: string;
}

/* ───────────── 聽解 ───────────── */

/** 五種大問，和日檢 N3 相同 */
export const LISTEN = {
  task: { zh: '課題理解', jp: '課題理解', what: '聽完要知道接下來做什麼。題目和選項先看得到。' },
  point: { zh: '重點理解', jp: 'ポイント理解', what: '先看選項，只抓一個重點：理由、時間、感想。' },
  gist: { zh: '概要理解', jp: '概要理解', what: '事先不給題目。聽完整段，再聽問題和選項。' },
  say: { zh: '該怎麼說', jp: '発話表現', what: '聽一個場面，選這時候該說的話。' },
  reply: { zh: '馬上回答', jp: '即時応答', what: '聽一句話，馬上選最合適的回答。' },
} as const;
export type ListenType = keyof typeof LISTEN;
/** 用在平常練習，還是哪一回模擬考 */
export type Use = 'p' | 'm1' | 'm2' | 'm3';

export interface ListenItem {
  id: string;
  type: ListenType;
  use: Use;
  place_zh: string;
  /** 旁白：場面說明 */
  intro: Line;
  lines: (Line & { who: 'M' | 'F' })[];
  /** 問題。say 和 reply 沒有另外的問題 */
  ask: Line | null;
  options: { text: Markup; ok: boolean; trap?: Trap; why: string }[];
  tip?: string;
}

/* ───────────── 考題：文字・語彙、文法 ───────────── */

/** 八種題型，和日檢 N3 的大問相同 */
export const QUIZ = {
  yomi: { zh: '漢字讀音', jp: '漢字読み', part: 'vocab' },
  hyoki: { zh: '漢字寫法', jp: '表記', part: 'vocab' },
  bunmyaku: { zh: '選詞填空', jp: '文脈規定', part: 'vocab' },
  iikae: { zh: '意思相近', jp: '言い換え類義', part: 'vocab' },
  yoho: { zh: '用法正確', jp: '用法', part: 'vocab' },
  bunpo: { zh: '句型填空', jp: '文の文法 1', part: 'grammar' },
  narabe: { zh: '重組句子', jp: '文の文法 2', part: 'grammar' },
  bunsho: { zh: '文章填空', jp: '文章の文法', part: 'grammar' },
} as const;
export type QuizType = keyof typeof QUIZ;

export interface QuizItem {
  id: string;
  type: QuizType;
  use: Use;
  /** 題目。空格寫成（　）；yoho 是要考的那個詞；bunsho 用 passage */
  jp: Markup;
  zh: string;
  options: { text: Markup; ok: boolean }[];
  /** 解析 */
  why: string;
  /** narabe：四塊的正確順序，star 是 ★ 在第幾格（從 1 開始） */
  order?: Markup[];
  star?: number;
  /** bunsho：整篇文章，blank 是第幾個空格 */
  passage?: Line[];
  blank?: number;
}

/** 批次擴充或在 App 內匯入時的檔案格式 */
export interface CardBatch {
  schema: 2;
  batch: string;
  cards: ContextCard[];
}

// 日檢的考試日與台灣報名資訊。只寫查得到出處的；沒公布的就寫沒公布，不用猜的補。
// 要更新時：改這裡的日期、出處和 checked，首頁會跟著換。

export interface Sitting {
  /** 考試日 YYYY-MM-DD */
  date: string;
  when: string;
  /** 台灣的報名期間。還沒公布就是 null */
  signup: { from: string; to: string } | null;
  /** 前一年同一回，拿來抓大概時間 */
  before: { from: string; to: string };
  fee: string;
  site: { zh: string; url: string; note: string };
  sources: { zh: string; url: string }[];
  checked: string;
}
export const SITTINGS: Sitting[] = [
  {
    date: '2027-07-04',
    when: '7 月 4 日（日），N3 在下午',
    signup: null,
    before: { from: '2026-03-16', to: '2026-03-31' },
    fee: '2026 年 N3 是 1,800 元',
    site: { zh: '台灣考區官網', url: 'https://www.jlpt.tw/', note: '官網 2026 年 11 月遭人入侵後關站整理，打不開時打語言訓練測驗中心 (02) 2365-5050 問。主辦單位提醒小心可疑的信和電話，不要點信裡的連結報名。' },
    sources: [
      { zh: '考試日：國際交流基金雪梨分部，全球同一天', url: 'https://sydney.jpf.go.jp/language/for-learners/jlpt/' },
      { zh: '2026 年報名期間與費用：南臺科大轉知語測中心公告', url: 'https://lc.stust.edu.tw/tc/news/88-92714-n' },
      { zh: '官網遭入侵：國際交流基金公告', url: 'https://www.jpf.go.jp/j/information/2026/notice_20261119.html' },
    ],
    checked: '2026-12-29',
  },
];
export const sitting = (date: string) => SITTINGS.find(s => s.date === date);

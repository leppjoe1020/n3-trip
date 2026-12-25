# N3 獨旅線

給自己用的日文學習網：先補 N4 的洞，再衝 N3，順便練出一個人在日本旅行用得到的聽說讀。手機優先，可安裝、可離線，進度只存在自己的瀏覽器。

網站：<https://leppjoe1020.github.io/n3-trip/>

## 先跑起來

需要 Node.js 22.18 以上。

```bash
npm ci
npm run dev        # 開發，http://localhost:5173
npm run compile    # content/ 的原稿轉成網站用的 JSON
npm run check      # 型別、單元測試、內容檢查、讀音核對
npm run build      # 正式版，輸出到 dist/
npm run preview    # 在本機看正式版
```

部署看 [docs/DEPLOY.md](docs/DEPLOY.md)，擴充語料看 [docs/CORPUS.md](docs/CORPUS.md)，檢查紀錄看 [docs/AUDIT.md](docs/AUDIT.md)。逐句審稿的結果在 [docs/REVIEW.md](docs/REVIEW.md)，離 N3 還差哪一塊在 [docs/SCOPE.md](docs/SCOPE.md)，配速和首頁估分的算法在 [docs/PACE.md](docs/PACE.md)。

## 檔案在哪

| 位置 | 內容 |
|---|---|
| `src/data/seedData.ts` | 種子資料：60 張語境卡、20 個盲點、12 個關卡、24 句動漫對照 |
| `content/cards/*.txt` | 語境卡原稿，純文字，一張卡五行 |
| `content/reading/*.txt` | 讀解原稿：短篇、中文、兩則比較、資訊檢索；`mock.txt` 是模擬考用的 |
| `content/words/*.txt` | 單字表原稿，一個字配一句 |
| `content/listening/*.txt` | 聽解原稿，五種題型各兩個檔，檔名有 2 的是平常練習 |
| `content/exam/*.txt` | 考題原稿：文字語彙和文法共八種題型；`mock1`–`mock3` 是模擬考 |
| `content/scope/n3-grammar.tsv` | N3 常見句型對照表，`npm run coverage` 用 |
| `src/data/batches/*.json`、`passages.json`、`words.json`、`listening.json`、`quiz.json` | 由 `npm run compile` 從原稿產生，不要手改 |
| `src/data/types.ts` | 型別、文法標籤、助詞功能清單 |
| `src/core/` | 純函式：排程、配速與中斷回歸、首頁估分、模擬考、弱點、暖身選題、標記解析、羅馬字、翻譯機、評分、聽寫、跟讀、內容檢查 |
| `src/store/` | IndexedDB。`actions.ts` 是唯一能寫進度的地方 |
| `src/speech/` | 朗讀（四層備援）、錄音分析、語音辨識 |
| `src/modules/` | 每一頁的畫面 |
| `scripts/` | 內容工具：轉檔、檢查、讀音、產生提示詞、音高、音檔；`simulate.ts` 是虛擬學習者 |
| `e2e/run.mjs` | 用真的 Chrome 走完主要流程：`npm run build && npm run e2e` |

## 句子怎麼寫

所有日文句都是一行標記，假名、羅馬字、詞塊、聽寫空格全部由它推導，不另外存，所以不會有兩邊對不上的問題。

```
財布[さいふ]を^受詞/{落[お]としてしまった}んですが…^前言
```

`漢字[かな]` 是讀音，`/` 是詞塊分界，`{…}` 是重點句型，`^功能` 是助詞功能。

## 出處

備援音檔使用 HTS Voice "Mei"（名古屋工業大學 MMDAgent Project Team，CC BY 3.0）。拉丁字型 Barlow 採 SIL OFL 1.1。公開網站時請保留「我的」頁的出處。

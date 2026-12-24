# 部署到 GitHub Pages

網站已經在 <https://leppjoe1020.github.io/n3-trip/>。推上 `main` 就會自動檢查、建置、部署，約 2 到 3 分鐘。

下面「第一次部署」留著，換帳號或另開一份時再看。手動要做的設定只有一個：把 Pages 的來源改成 GitHub Actions。

## 第一次部署

### 1. 把專案放上 GitHub（三種擇一）

repo 名稱會變成網址的一部分，例如 `n3-trip` 的網址是 `https://<帳號>.github.io/n3-trip/`。免費帳號要選 Public，Pages 才能用。

**用指令。** 先在 GitHub 按 New repository 建一個空的（不要勾 Add README），再執行：

```bash
cd n3-trip
git init -b main
git add .
git commit -m "第一版"
git remote add origin https://github.com/<帳號>/n3-trip.git
git push -u origin main
```

**用 GitHub Desktop，不用打指令。** 選單 File、Add local repository，選解壓縮後的 `n3-trip` 資料夾。它會說這裡還不是 repository，按 create a repository 建立，再按上方的 Publish repository，**取消勾選 Keep this code private**。

**只用網頁。** 網頁上傳有兩個限制：一次最多 100 個檔案；名稱以點開頭的檔案和資料夾會被略過，`.github` 就是其中之一，少了它不會部署。所以分四次：

1. 建好 repo，按 Add file、Upload files，把 `src` 資料夾拖進去，Commit。
2. 再上傳一次，只拖 `public`。
3. 再上傳一次，拖其餘的：`content`、`scripts`、`tests`、`e2e`、`docs`、`drafts`，和最外層的檔案。不要拖 `node_modules`、`dist`、`dist-single`。
4. 按 Add file、Create new file，檔名打 `.github/workflows/deploy.yml`，把電腦上同一個檔案的內容貼進去，Commit。`content.yml` 也這樣加一次。Mac 看不到 `.github` 時按 ⌘⇧. 顯示。

### 2. 開啟 Pages

進 repo 的 Settings、Pages，把 Build and deployment 的 Source 選成 **GitHub Actions**。

### 3. 跑一次部署

到 Actions 分頁，左邊選「檢查並部署到 GitHub Pages」，按 Run workflow。約 2 分鐘後打勾，點進去，deploy 那格下面就是網址。

列表裡第一筆多半是紅的，因為推上去的當下 Pages 還沒開，不用理它。之後每次推上 `main` 都會自動跑。

### 4. 裝到手機

iPhone 用 Safari 打開網址，分享、加入主畫面，**之後都從主畫面的圖示進來**。Safari 會清掉 7 天沒打開的網站資料，主畫面版不會，而且兩邊的進度不相通，所以先裝再開始練。Android 用 Chrome 打開，到「我的」按安裝。

## 上線後檢查

- [ ] 打開網址，首頁看得到站名牌。
- [ ] 到「我的」按「試聽一句」，有聲音。
- [ ] 做一張卡，重新整理，頂部的進度還在。
- [ ] 開飛航模式再打開一次，照樣能用。
- [ ] 到「我的」按「下載備份」，存到雲端硬碟。之後一週一次。

**iPhone 另外看這幾項**（從主畫面的圖示打開）

- [ ] 翻一張卡，自動唸出聲音。沒有聲音時，先看側邊的靜音開關是不是開著。
- [ ] 切到別的 App 三十秒再回來，按喇叭還有聲音。
- [ ] 跟讀錄一次音，錄完再播，聲音仍從喇叭出來，不是聽筒。
- [ ] 從螢幕最左緣往右滑卡片，不會跳回上一頁。
- [ ] 標題沒有被瀏海擋到，底部選單沒有被 Home 橫條壓到。

哪一項不對，記下 iOS 版本和當時在哪一頁，照著改就能重現。

## 之後更新

改完推上 `main` 就好。已經開著的人會在頂部看到「有新版本」，按了才更新，不會打斷作答。進度存在 IndexedDB，更新網站不會動到它。

**改 repo 名稱**：網址會變，但 `base` 會自動跟著 repo 名稱走，不用改程式。同一個帳號底下的 Pages 共用同一個網域，所以改名後進度還在；換帳號或換網域就要先備份再還原。

**自訂網域**：把 `.github/workflows/deploy.yml` 裡的 `npm run build` 改成 `BASE=/ npm run build`。

## 和同帳號其他網站的關係

`<帳號>.github.io` 底下的所有網站共用同一份瀏覽器儲存空間。這個站的資料庫叫 `n3trip`，LocalStorage 的鍵都以 `n3trip.` 開頭，service worker 只管自己的資料夾，不會動到其他站。反過來，在瀏覽器「清除這個網站的資料」會把整個網域一起清掉，清之前先備份。

## 出問題時

| 狀況 | 原因與處理 |
|---|---|
| 網址打開是 404 | Pages 的 Source 還不是 GitHub Actions，或部署還沒跑完 |
| 部署停在 configure-pages 或 deploy | 那時 Pages 還沒開。做完第 2 步，再按一次 Run workflow |
| 畫面全白，主控台一堆 404 | `base` 不對。確認是用 Actions 部署，不是把 `dist` 手動推上去 |
| Actions 在 `npm run check` 失敗 | 點開看是哪一項。內容問題會寫出卡號和原因，修好再推 |
| Actions 裡沒有「檢查並部署」 | `.github` 沒上去。網頁上傳會略過它，照第 1 步的第三種做法補 |
| 更新了但手機還是舊的 | 關掉再打開一次，頂部會出現「有新版本」 |

## 只想要一個 HTML 檔

`npm run build:single` 會產生 `dist-single/index.html`，單一檔案，可以直接打開。它沒有離線快取和內建音檔，適合給別人看，不適合每天用。

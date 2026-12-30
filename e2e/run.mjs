// 在真的 Chrome 裡把主要流程走一遍。先 npm run build，再 npm run e2e
// ENGINE=webkit 改用 Safari 的引擎（npm run e2e:webkit）
// 需要本機裝有 Chrome；路徑不同時用 CHROME=/path/to/chrome 指定
import { chromium } from 'playwright-core';
import { readFileSync, readdirSync } from 'node:fs';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'error' });
const URL_ = `http://localhost:4199${server.config.base}`;
const WEBKIT = process.env.ENGINE === 'webkit'; // Safari 的引擎，見 webkit.mjs
const wk = WEBKIT ? await import('./webkit.mjs') : null;
const browser = wk ? await wk.launch() : await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
/** 正式版應該有幾張卡：種子 60 張，加上每個批次檔裡的 */
const CARDS = 60 + readdirSync('src/data/batches').filter(f => f.endsWith('.json')).reduce((n, f) => n + JSON.parse(readFileSync(`src/data/batches/${f}`, 'utf8')).cards.length, 0);
let failed = 0, skipped = 0;
const only = process.argv[2];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const IPHONE = { ...PHONE, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1' };
async function test(name, opts, fn) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 850 }, locale: 'zh-TW', timezoneId: 'Asia/Taipei', permissions: ['microphone'], ...opts });
  const errors = [];
  ctx.on('page', p => {
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  });
  const t0 = Date.now();
  try {
    let timer;
    await Promise.race([fn(ctx), new Promise((_, no) => { timer = setTimeout(() => no(new Error('超過 90 秒沒跑完')), 90_000); })]);
    clearTimeout(timer);
    await ctx.flush?.();
    if (errors.length) throw new Error(`瀏覽器回報錯誤：${errors.join('｜')}`);
    console.log(`通過  ${name}（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
  } catch (e) {
    if (wk && e instanceof wk.Skip) { skipped++; console.log(`略過  ${name}（${e.message}）`); await ctx.close(); return; }
    failed++;
    console.log(`失敗  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`);
  }
  await ctx.close();
}
const ok = (v, msg) => { if (!v) throw new Error(msg); };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}：預期 ${JSON.stringify(b)}，實際 ${JSON.stringify(a)}`);
const open = async (ctx, hash = '') => { const p = await ctx.newPage(); p.setDefaultTimeout(9000); await p.goto(URL_ + hash); await p.waitForSelector('main h1'); return p; };
/** 卡片頁上寫的「還有幾張」。每天放幾張新的會隨離考試天數改變，不能寫死 */
const inQueue = async p => Number(/還有 (\d+) 張/.exec(await p.locator('main header').innerText())[1]);
const go = (p, hash) => p.evaluate(h => { location.hash = h; }, hash);
/** 用真的觸控事件拖一段。from 不給就從卡片中間開始 */
const drag = async (p, cdp, from, dx, dy, pause = 12, steps = 8, rest = 450) => {
  if (!from) { const b = await p.locator('article').boundingBox(); from = { x: b.x + b.width / 2, y: b.y + 60 }; }
  const send = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + dx * d, y: from.y + dy * d }] });
  await send('touchStart', 0);
  if (dx || dy) for (let i = 1; i <= steps; i++) { await send('touchMove', i / steps); if (pause) await p.waitForTimeout(pause); }
  await send('touchEnd');
  await p.waitForTimeout(rest);
};
/** 直接讀資料庫，確認畫面背後真的有存 */
const table = (p, name) => p.evaluate(n => new Promise((res, rej) => {
  const r = indexedDB.open('n3trip');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const q = r.result.transaction(n).objectStore(n).getAll(); q.onsuccess = () => { r.result.close(); res(q.result); }; };
}), name);

/** 直接寫進資料庫，再重新整理：用來模擬「已經練了一陣子」 */
const seed = async (p, rows) => {
  await p.evaluate(x => new Promise((res, rej) => {
    const r = indexedDB.open('n3trip');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction(Object.keys(x), 'readwrite');
      for (const [name, list] of Object.entries(x)) for (const row of list) t.objectStore(name).put(row);
      t.oncomplete = () => { r.result.close(); res(); };
      t.onerror = () => rej(t.error);
    };
  }), rows);
  await p.reload();
  await p.waitForSelector('main h1');
};
const todayOf = p => p.evaluate(() => { const d = new Date(Date.now() - 4 * 3_600_000); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); });
const dataOf = f => JSON.parse(readFileSync(`src/data/${f}.json`, 'utf8'));
const dayRow = (day, newCards = 7) => ({ day, seconds: 900, done: { cards: 1 }, newCards, ok: 20, ng: 3 });
const cardRow = (ref, due, interval, last) => ({ id: `ctx:${ref}`, kind: 'ctx', ref, state: { interval, ease: 2.3, reps: 3, lapses: 0, due, last }, priority: 0, status: 'active', addedAt: 0 });

await test('鍵盤翻卡：空白鍵翻面、1–4 評分，按住或連按只算一次', {}, async ctx => {
  const p = await open(ctx, '#cards');
  await p.waitForSelector('text=點一下翻面');
  await p.keyboard.press('3'); // 還沒翻面，評分鍵不能生效
  await p.keyboard.press(' ');
  await p.waitForSelector('[aria-label="評分"]');
  await p.keyboard.press('1');
  await p.keyboard.press('1');
  await p.keyboard.press('3');
  await p.waitForSelector('text=點一下翻面');
  await p.waitForTimeout(300);
  let cards = await table(p, 'cards');
  eq(cards.length, 1, '卡片數');
  eq([cards[0].priority, cards[0].state.interval], [1, 1], '忘了的卡：優先、明天');
  await p.keyboard.down(' ');
  for (let i = 0; i < 5; i++) await p.keyboard.down(' '); // 按住會連發
  await p.keyboard.up(' ');
  await p.locator('[aria-label="評分"] button').nth(3).click();
  await p.waitForTimeout(300);
  cards = await table(p, 'cards');
  eq(cards.length, 2, '第二張也存了');
  eq((await table(p, 'logs')).map(l => l.grade), [0, 3], '紀錄');
});

/** 一天一份時，一輪會放 6 張新的，夠滑一輪 */
const oneSet = async (ctx, hash) => {
  const p = await open(ctx, '#me');
  await p.locator('[aria-label="每天幾份"] button', { hasText: '1' }).click();
  await p.waitForSelector('[aria-label="每天幾份"] button[aria-pressed="true"]:text("1")');
  await go(p, hash);
  await p.waitForSelector('text=點一下翻面');
  return p;
};
await test('手機滑動：往右記得、往左忘了，滑不夠會彈回來', PHONE, async ctx => {
  const p = await oneSet(ctx, '#cards');
  const cdp = await ctx.newCDPSession(p);
  const swipe = (dx, pause = 12, steps = 8) => drag(p, cdp, null, dx, 0, pause, steps);
  const flip = async () => { await p.locator('article button', { hasText: '點一下翻面' }).tap(); await p.waitForSelector('[aria-label="評分"]'); };
  await flip();
  await swipe(44, 40);
  eq((await table(p, 'logs')).length, 0, '慢慢滑 44px 不算');
  await swipe(150);
  await flip();
  await swipe(-150);
  await flip();
  await swipe(66, 0, 3);
  eq((await table(p, 'logs')).map(l => l.grade), [2, 0, 2], '右滑＝記得，左滑＝忘了，快速一甩不用滑滿');
  // 滑完馬上點：手指離開後 0.2 秒就點下一張，每次都要翻得過去
  await flip();
  for (let i = 0; i < 3; i++) {
    await drag(p, cdp, null, 150, 0, 12, 8, 230);
    await drag(p, cdp, null, 0, 0, 0, 0, 0);
    await p.waitForSelector('[aria-label="評分"]', { timeout: 1500 }).catch(() => { throw new Error(`第 ${i + 1} 次滑完馬上點，沒有翻面`); });
  }
});

await test('iPhone：從螢幕邊緣滑卡片會擋下系統的上一頁，邊緣照樣能點、能捲', IPHONE, async ctx => {
  const p = await open(ctx);
  const cdp = await ctx.newCDPSession(p);
  await go(p, '#cards');
  await p.waitForSelector('text=點一下翻面');
  await p.evaluate(() => { window.blocked = []; addEventListener('touchstart', e => setTimeout(() => window.blocked.push(e.defaultPrevented))); });
  const { y } = await p.locator('article').boundingBox();
  const last = () => p.waitForTimeout(80).then(() => p.evaluate(() => window.blocked.at(-1)));
  await drag(p, cdp, { x: 20, y: y + 60 }, 0, 0); // 點在卡片左緣
  await p.waitForSelector('[aria-label="評分"]');
  const before = await p.evaluate(() => scrollY);
  await drag(p, cdp, { x: 382, y: y + 260 }, 0, -120); // 右緣往上推
  ok(await p.evaluate(() => scrollY) > before + 60, '從邊緣也要能捲動');
  await p.evaluate(() => scrollTo(0, 0));
  await drag(p, cdp, { x: 5, y: y + 60 }, 160, 0); // 從卡片外的螢幕左緣往右滑
  eq(await p.evaluate(() => window.blocked), [true, true, true], '邊緣的觸控都要擋下系統手勢');
  eq((await table(p, 'logs')).map(l => l.grade), [2], '邊緣滑動照樣評分');
  await p.locator('article button', { hasText: '點一下翻面' }).tap();
  await p.waitForSelector('[aria-label="評分"]');
  eq(await last(), false, '中間的觸控不擋');
  // 萬一系統手勢還是發生了：第一次退回去仍然在這一頁，翻開的卡片也還在；連退兩次才離開
  await p.evaluate(() => history.back());
  await p.waitForTimeout(200);
  eq([await p.evaluate(() => location.hash), await p.locator('[aria-label="評分"]').count()], ['#cards', 1], '退一次還在原地');
  await p.evaluate(() => history.back());
  await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => location.hash)).includes('cards'), '連退兩次就離開');
});

await test('iPhone：安全區、輸入時收起導覽列、提醒加到主畫面', IPHONE, async ctx => {
  const p = await open(ctx);
  const cdp = await ctx.newCDPSession(p);
  await p.waitForSelector('text=先加到主畫面，再開始練');
  await p.getByRole('button', { name: '我只是先逛逛' }).tap();
  eq(await p.locator('text=先加到主畫面，再開始練').count(), 0, '收起來');
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34, left: 0, right: 0 } });
  await p.evaluate(() => scrollTo(0, 1e6));
  await p.waitForTimeout(150);
  const gap = await p.evaluate(() => {
    const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
    const last = [...document.querySelectorAll('main li')].at(-1).getBoundingClientRect();
    return { nav: Math.round(nav.height), under: Math.round(last.bottom - nav.top), icon: Math.round(innerHeight - document.querySelector('.bottom-nav a').getBoundingClientRect().bottom) };
  });
  ok(gap.icon >= 34, `按鈕要在 Home 條上面：${JSON.stringify(gap)}`);
  ok(gap.under <= 0, `最後一項不能被導覽列蓋住：${JSON.stringify(gap)}`);
  await go(p, '#anime');
  await p.locator('main input').first().tap();
  eq(await p.evaluate(() => getComputedStyle(document.querySelector('.bottom-nav')).visibility), 'hidden', '打字時收起導覽列');
  const small = await p.evaluate(() => [...document.querySelectorAll('input:not([type=range]):not([type=file]), textarea, select')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(x => x < 16).length);
  eq(small, 0, '輸入框小於 16px 時 iPhone 會自動放大整頁');
});

await test('輸入法：組字中按 Enter 不會送出，也不會先判錯', {}, async ctx => {
  const p = await open(ctx, '#studio-dictation');
  const cdp = await ctx.newCDPSession(p);
  await p.getByRole('button', { name: '只挖助詞' }).click();
  const input = p.locator('main form input').first();
  await input.click();
  await cdp.send('Input.imeSetComposition', { text: 'ぬ', selectionStart: 1, selectionEnd: 1 });
  await p.waitForTimeout(80);
  eq(await input.getAttribute('aria-invalid'), null, '組字中不能標紅');
  // 組字時按 Enter，瀏覽器送的是 keyCode 229
  const enter229 = () => cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
  await enter229();
  eq(await p.locator('text=下一句').count(), 0, '組字中的 Enter 不能對答案');
  await cdp.send('Input.insertText', { text: 'ぬ' });
  await enter229(); // Safari：組字已經結束，選字用的 Enter 才到
  await p.waitForTimeout(80);
  ok(await input.evaluate(el => el === document.activeElement), 'Safari 選字的 Enter 不能跳到下一格');
  eq(await input.getAttribute('aria-invalid'), 'true', '選字完成後才比對');
});

await test('暖身：答錯會退一步，做完 10 題有補救卡與雷達', {}, async ctx => {
  const p = await open(ctx, '#warmup');
  let probed = 0;
  for (let i = 0; i < 10; i++) {
    await p.waitForSelector('[aria-label="選項"] button:not([disabled])');
    probed += await p.locator('text=剛剛答錯，退一步看基礎').count();
    await p.keyboard.press('4'); // 不確定
    await p.waitForSelector('text=正解：');
    await p.keyboard.press('Enter');
    if (i === 4) { await p.reload(); await p.waitForSelector('text=第 6／10 題'); } // 做到一半重新整理，接著做
  }
  await p.waitForSelector('text=暖身完成');
  ok(probed > 0, '答錯後應該有退一步的題');
  const cards = (await table(p, 'cards')).filter(c => c.kind === 'drill');
  ok(cards.length >= 9 && cards.every(c => c.priority === 1), '每題答錯都要變成明天優先的補救卡');
  eq((await table(p, 'days'))[0].done.warmup, 1, '完成暖身站');
  await p.waitForSelector('text=下一站：卡片');
});

await test('隔天：昨天答錯的排最前面，先於到期卡和新卡', {}, async ctx => {
  await ctx.clock.install({ time: new Date('2027-01-05T21:00:00+08:00') });
  const p = await open(ctx, '#cards');
  for (const key of ['3', '1', '3']) { // 第二張忘了
    await p.waitForSelector('text=點一下翻面');
    await p.keyboard.press(' ');
    await p.keyboard.press(key);
    await p.clock.runFor(400);
  }
  await go(p, 'gaps-g14');
  await p.getByRole('button', { name: '開始' }).click();
  await p.keyboard.press('4'); // 盲點題不確定
  await p.waitForSelector('text=正解：');
  const lapsed = (await table(p, 'cards')).filter(c => c.priority === 1).map(c => c.id);
  eq(lapsed.length, 2, '兩張補救卡');
  await go(p, 'home');
  await p.clock.setSystemTime(new Date('2027-01-06T07:30:00+08:00'));
  await p.reload();
  await go(p, 'cards');
  const order = [];
  for (let i = 0; i < 4; i++) {
    await p.waitForSelector('text=點一下翻面');
    await p.keyboard.press(' ');
    await p.keyboard.press('3');
    await p.clock.runFor(400);
    order.push((await table(p, 'logs')).at(-1).card);
  }
  eq(order.slice(0, 2).sort(), lapsed.sort(), '前兩張是昨天答錯的');
  ok(order.slice(2).every(id => !lapsed.includes(id)), '後面才是其他到期卡');
  ok((await table(p, 'cards')).every(c => c.priority === 0), '答對之後解除優先');
});

await test('關卡：選錯對方會誤會、打字評分、三段走完蓋章', {}, async ctx => {
  const p = await open(ctx, '#trip-m04');
  await p.locator('[aria-label="你要怎麼說"] button', { hasText: /けてもらえますか/ }).click();
  await p.waitForSelector('text=會被誤會');
  await p.getByRole('button', { name: '重說一次' }).click();
  await p.getByRole('button', { name: '打字' }).click();
  await p.locator('main form input').fill('荷物を預かってもらえますか[/]{}');
  await p.keyboard.press('Enter');
  await p.getByRole('button', { name: '繼續' }).click();
  for (const say of ['gojimadeni modorimasu', '割れ物が入っています']) {
    await p.locator('main form input').fill(say);
    await p.keyboard.press('Enter');
    await p.waitForSelector('text=自然');
    await p.getByRole('button', { name: '繼續' }).click();
  }
  await p.waitForSelector('text=到站，蓋章！');
  eq((await table(p, 'missions')).map(m => [m.id, m.stars]), [['m04', 2]], '第一次講錯，所以是 2 顆星');
  ok((await table(p, 'cards')).some(c => c.id === 'line:m04.0.0' && c.priority === 1), '講錯的句子變成補救卡');
  await p.getByRole('button', { name: '三句都加進卡片' }).click();
  await p.waitForSelector('text=已加 2 張');
});

await test('讀解：先答題才畫線，錯的說明是哪種陷阱，生字一鍵加入，隔天變成卡片', PHONE, async ctx => {
  const p = await open(ctx, '#read-next');
  await p.waitForURL(/#read-r\d+$/);
  const lines = () => p.locator('.paper .line').evaluateAll(xs => xs.filter(x => x.style.getPropertyValue('--key')).length);
  eq(await lines(), 0, '作答前不能露出關鍵句');
  eq(await p.getByText('張冠李戴').count() + await p.getByText('說得太滿').count() + await p.getByText('意思相反').count(), 0, '作答前不能露出解析');
  const quiz = JSON.parse(readFileSync('src/data/passages.json', 'utf8')).find(x => p.url().endsWith(x.id));
  const at = (n, ok) => quiz.questions[n].options.findIndex(o => o.ok === ok);
  await p.locator('main ol button').nth(at(0, false)).tap();
  ok(await lines() > 0, '答完要畫出關鍵句');
  ok(await p.getByText('你選的').count() === 1 && await p.getByText('正解').count() === 1, '標出你選的和正解');
  await p.getByRole('button', { name: '看劃線的關鍵句' }).tap();
  await p.getByRole('button', { name: '第 2 題', exact: true }).tap();
  await p.locator('main ol button').nth(at(1, true)).tap();
  await p.waitForSelector('text=2 題對 1 題');
  const words = quiz.words.length;
  await p.locator('input[type=checkbox]').first().tap(); // 第一個字已經會了，不加
  await p.getByRole('button', { name: `把 ${words - 1} 個生字加入複習` }).tap();
  await p.waitForSelector(`text=加了 ${words - 1} 個`);
  const cards = await table(p, 'cards');
  eq(cards.filter(c => c.kind === 'read').map(c => [c.ref, c.priority]), [[quiz.questions[0].id, 1]], '答錯的題目變成補救卡');
  eq(cards.filter(c => c.kind !== 'read').length, words - 1, '生字卡');
  eq((await table(p, 'reads')).map(r => [r.id, r.ok, r.total]), [[quiz.id, 1, 2]], '成績');
  // 隔天：補救卡先出現，只看關鍵句再答一次
  await p.clock.install({ time: Date.now() + 86_400_000 });
  await p.goto(URL_ + '#cards');
  await p.reload();
  await p.waitForSelector(`text=讀解：${quiz.title_zh}`);
});

await test('聽解：先播放才能作答，答完才看得到逐句稿，錯的隔天再出現；沒有日語語音也聽得到', PHONE, async ctx => {
  const p = await open(ctx, '#listen');
  await p.waitForSelector('text=第 1／4 題');
  ok(await p.locator('main ol button').first().isDisabled(), '還沒播放不能作答');
  await p.getByRole('button', { name: '開始播放' }).tap();
  await p.waitForSelector('text=旁白', { timeout: 8000 });
  await p.waitForSelector('main ol button:not([disabled])');
  eq(await p.locator('text=逐句對照').count(), 0, '作答前不能露出逐句稿');
  await p.locator('main ol button').first().tap();
  await p.waitForSelector('text=逐句對照');
  eq(await p.locator('text=這台裝置現在播不出日語').count(), 0, '改播內建音檔');
  await p.getByRole('button', { name: '下一題' }).tap();
  await p.waitForSelector('text=第 2／4 題');
  const rows = (await table(p, 'cards')).filter(c => c.kind === 'listen');
  eq(rows.length, 1, '存下來');
  await go(p, 'cards');
  await p.waitForSelector('text=點一下翻面');
  eq(await p.locator('text=這張卡的內容已經被移除').count(), 0, '聽解題不會混進卡片頁');
});

await test('考題：作答前不洩漏讀音，六題做完算一站', PHONE, async ctx => {
  const p = await open(ctx, '#quiz');
  for (let i = 1; i <= 6; i++) {
    await p.waitForSelector(`text=第 ${i}／6 題`);
    if (/漢字讀音/.test(await p.locator('main header').innerText())) eq(await p.locator('main rt').count(), 0, '讀音題不能標假名');
    await p.locator('main ol button').first().tap();
    await p.waitForSelector('main ol >> text=正解');
    await p.getByRole('button', { name: i < 6 ? '下一題' : '看結果' }).tap();
  }
  await p.waitForSelector('text=考題完成');
  eq((await table(p, 'days'))[0].done.quiz, 1, '算一站');
  eq((await table(p, 'cards')).filter(c => c.kind === 'quiz').length, 6, '六題都排進複習');
});

await test('模擬考：計時、中途離開接著做、交卷後看得到範圍和補強方向', PHONE, async ctx => {
  const p = await open(ctx, '#exam');
  await p.locator('a[href="#exam-m1-vocab"]').tap();
  await p.getByRole('button', { name: '開始計時' }).tap();
  await p.waitForSelector('[role="timer"]');
  eq(await p.locator('main rt').count(), 0, '考試中不標假名');
  for (let i = 0; i < 3; i++) { await p.locator('main ol button').nth(1).tap(); await p.getByRole('button', { name: '下一題' }).tap(); }
  await p.waitForSelector('text=4／18');
  // 草稿是非同步寫進資料庫的，等它真的寫好才重新整理
  for (let i = 0; i < 40 && (await table(p, 'kv')).find(x => x.key === 'mockDraft')?.value['m1.vocab']?.at !== 3; i++) await p.waitForTimeout(50);
  await p.reload();
  await p.getByRole('button', { name: /接著做/ }).tap();
  await p.waitForSelector('text=4／18');
  await p.getByRole('button', { name: '第 18 題，還沒答' }).tap();
  await p.getByRole('button', { name: /交卷（還有 15 題沒答）/ }).tap();
  await p.waitForSelector('text=的成績');
  await p.waitForSelector('text=接下來一週先補這些');
  const kv = (await table(p, 'kv')).find(x => x.key === 'mock');
  eq(kv.value.m1.vocab.picks.filter(x => x !== null).length, 3, '答案有存');
  await p.getByRole('button', { name: /看解析/ }).tap();
  await p.waitForSelector('text=沒有作答');
  await go(p, 'exam');
  await p.waitForSelector('a[href="#exam-m1-result"]');
  await go(p, 'exam-m1-read');
  await p.getByRole('button', { name: '開始計時' }).tap();
  for (const n of [13, 15, 18]) {
    await p.getByRole('button', { name: new RegExp(`^第 ${n} 題`) }).tap();
    await p.waitForSelector(`text=${n}／20`);
    ok(await p.locator('.paper .jp').count() > 0, `第 ${n} 題要看得到文章`);
    eq([await p.locator('main rt').count(), await p.locator('main button.chunk').count()], [0, 0], `第 ${n} 題的文章不標假名，也不能偷看`);
  }
});

await test('首頁：題目不夠時說不準；夠了就估得出範圍，還會說差在哪', PHONE, async ctx => {
  const p = await open(ctx);
  await p.waitForSelector('text=照這樣下去，七月會不會過？');
  eq(await p.locator('#outlook + p').innerText(), '還說不準', '還沒做題');
  const today = await todayOf(p);
  let id = 0;
  const log = (card, grade, from) => ({ id: ++id, at: (today - 3) * 86_400_000 + id, day: today - 3, card, grade, ms: 1, elapsed: 0, from });
  await seed(p, {
    days: Array.from({ length: 12 }, (_, i) => dayRow(today - i * 2, 4)),
    logs: [
      ...dataOf('quiz').filter(x => x.use === 'p').slice(0, 20).map(x => log(`quiz:${x.id}`, 2, 'quiz')),
      ...dataOf('passages').filter(x => !x.use).slice(0, 8).flatMap(x => x.questions).map(q => log(`read:${q.id}`, 2, 'read')),
      ...dataOf('listening').filter(x => x.use === 'p').slice(0, 16).map((x, i) => log(`listen:${x.id}`, i % 2 ? 2 : 0, 'listen')),
    ],
  });
  await p.waitForSelector('text=考前估計總分');
  ok(/機會/.test(await p.locator('#outlook + p').innerText()), '兩科強、一科弱：要有結論');
  await p.waitForSelector('text=聽解最弱');
  await p.waitForSelector('text=/最近 2[0-9] 天來了 12 天/');
  await p.locator('summary', { hasText: '怎麼估的' }).tap();
  await p.waitForSelector('text=不要看單一數字');
});

await test('中斷兩週後回來：先說進度還在，只排十分鐘、二十張還記得的卡', PHONE, async ctx => {
  const p = await open(ctx);
  const today = await todayOf(p);
  const refs = ['b002', 'b003', 'b004', 'b005'].flatMap(b => JSON.parse(readFileSync(`src/data/batches/${b}.json`, 'utf8')).cards.map(c => c.id)).slice(0, 150);
  await seed(p, { days: Array.from({ length: 20 }, (_, i) => dayRow(today - 15 - i)), cards: refs.map((r, i) => cardRow(r, today - 14 + (i % 14), 1 + (i % 25), today - 15)) });
  await p.waitForSelector('text=歡迎回來');
  await p.waitForSelector('text=停了 14 天，進度都還在');
  await p.waitForSelector('text=來過 20 天');
  eq(await p.locator('ol[aria-label="第 1 份的停靠站"] li').count(), 2, '今天只有兩站');
  await p.getByRole('button', { name: '發車' }).tap();
  await p.waitForSelector('text=點一下翻面');
  eq(await inQueue(p), 20, '積了 150 張，今天只看 20 張');
  await p.getByRole('button', { name: '先到這裡' }).tap();
  await p.waitForSelector('text=/還有 1[0-9]+ 張積著，不急/');
});

await test('兩個分頁：這邊作答，那邊立刻更新', {}, async ctx => {
  const a = await open(ctx, '#gaps-g07'), b = await open(ctx, '#me');
  await b.waitForSelector('text=弱點雷達');
  await a.bringToFront();
  await a.getByRole('button', { name: '開始' }).click();
  await a.keyboard.press('4');
  await a.waitForSelector('text=正解：');
  await b.waitForFunction(() => /最弱：\s*動詞變化/.test(document.body.innerText), null, { timeout: 4000 });
  await a.getByRole('button', { name: '盲測' }).click();
  await b.waitForSelector('button[aria-pressed="true"]:text("盲測")', { timeout: 4000 });
});

await test('舊版資料庫升級，進度還在', {}, async ctx => {
  const p = await ctx.newPage();
  await p.route('**/seed.html', r => r.fulfill({ contentType: 'text/html', body: '<title>x</title>' }));
  await p.goto(`${URL_}seed.html`);
  await p.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open('n3trip', 10); // Dexie 的第 1 版是原生版本 10
    r.onupgradeneeded = () => {
      const d = r.result;
      const cards = d.createObjectStore('cards', { keyPath: 'id' });
      cards.createIndex('item', 'item'); cards.createIndex('status', 'status'); cards.createIndex('state.due', 'state.due');
      const logs = d.createObjectStore('logs', { keyPath: 'id', autoIncrement: true });
      logs.createIndex('day', 'day'); logs.createIndex('card', 'card');
      for (const [n, k] of [['tags', 'tag'], ['days', 'day'], ['missions', 'id'], ['kv', 'key']]) d.createObjectStore(n, { keyPath: k });
      cards.add({ id: 'ctx:c01', item: 'c01', status: 'active', state: { ease: 2.5, interval: 6, due: 0, last: 0, reps: 2, lapses: 0 } });
    };
    r.onsuccess = () => { r.result.close(); res(); };
    r.onerror = () => rej(r.error);
  }));
  await p.goto(`${URL_}#cards`);
  await p.waitForSelector('text=間に合う'); // 到期的舊卡排第一張
  eq((await table(p, 'cards')).map(c => [c.kind, c.ref, c.priority]), [['ctx', 'c01', 0]], '欄位補齊');
});

await test('沒有 IndexedDB：改用記憶體，照樣能用並提醒', {}, async ctx => {
  await ctx.addInitScript(() => Object.defineProperty(window, 'indexedDB', { get: () => undefined }));
  const p = await open(ctx, '#cards');
  await p.waitForSelector('text=這個視窗不能存檔');
  await p.waitForSelector('text=點一下翻面');
  await p.keyboard.press(' ');
  await p.waitForSelector('[aria-label="評分"]');
  const left = await inQueue(p);
  await p.keyboard.press('3');
  await p.waitForSelector(`text=還有 ${left - 1} 張`);
  await go(p, 'me');
  await p.waitForSelector('text=目前是暫存模式');
});

await test('LocalStorage 不能用：設定只在這次有效，不會當掉', {}, async ctx => {
  await ctx.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('denied', 'SecurityError'); } }); });
  const p = await open(ctx, '#home');
  await p.getByRole('button', { name: '純漢字盲測' }).click();
  await p.waitForSelector('button[aria-pressed="true"]:text("盲測")');
  await go(p, 'studio-split');
  await p.waitForSelector('text=換一句');
});

await test('沒有日語語音：改播內建音檔；離線重開也能用、播過的照樣有聲音', {}, async ctx => {
  const p = await open(ctx, '#gaps-g01');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller || location.reload(), null, { timeout: 8000 }).catch(() => {});
  await p.reload();
  await p.waitForSelector('text=會改播內建的合成音檔');
  const first = p.locator('main button[aria-label^="播放："]').first();
  await first.click();
  await p.waitForSelector('button[aria-label="停止播放"]', { timeout: 6000 });
  await p.waitForSelector('button[aria-label="停止播放"]', { state: 'detached', timeout: 12_000 });
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('main h1');
  await p.locator('main button[aria-label^="播放："]').first().click();
  await p.waitForSelector('button[aria-label="停止播放"]', { timeout: 6000 });
  await p.waitForSelector('button[aria-label="停止播放"]', { state: 'detached', timeout: 12_000 });
  eq(await p.locator('text=這台裝置現在播不出日語').count(), 0, '離線也播得出來');
  for (const h of ['home', 'warmup', 'cards', 'anime', 'trip-m07', 'studio-shadow', 'studio-dictation', 'studio-split', 'listen', 'quiz', 'exam', 'gaps', 'me']) { await go(p, h); await p.waitForSelector('main h1'); await p.waitForTimeout(150); eq(await p.locator('text=這一頁出錯了').count(), 0, `離線開 #${h}`); }
});

await test('從主畫面的圖示打開：不再提醒安裝；斷網也開得起來，練的進度存得住', IPHONE, async ctx => {
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  const start = new URL(JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8')).start_url, URL_).href;
  const p = await ctx.newPage();
  await p.goto(start);
  await p.waitForSelector('main h1');
  await p.waitForSelector('text=考試 7 月 4 日'); // 首頁整頁都畫完了
  eq(await p.locator('text=先加到主畫面，再開始練').count(), 0, '已經在主畫面，不用再提醒');
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  await p.waitForTimeout(600);
  await ctx.setOffline(true);
  await p.goto(start);
  await p.waitForSelector('main h1');
  await go(p, 'cards');
  await p.waitForSelector('text=點一下翻面');
  await p.keyboard.press(' ');
  await p.keyboard.press('3');
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForSelector('main h1');
  eq((await table(p, 'cards')).length, 1, '斷網時練的也存下來');
});

await test('拆句：沒有日語語音時，點單一詞塊也有聲音，倒疊能中途停止', {}, async ctx => {
  const p = await open(ctx, '#studio-split');
  await p.waitForSelector('text=換一句');
  await p.locator('[aria-label="拆開的句子"] ol button').nth(1).click();
  await p.waitForTimeout(3500);
  eq(await p.locator('text=這台裝置現在播不出日語').count(), 0, '單塊也要播得出來');
  await p.getByRole('button', { name: '從句尾倒疊' }).click();
  await p.waitForTimeout(600);
  await p.getByRole('button', { name: '停止倒疊' }).click();
  await p.waitForSelector('text=從句尾倒疊');
  await p.getByPlaceholder('貼上任何一句日文').fill('友だちと京都でラーメンを食べました。');
  await p.getByRole('button', { name: '拆開', exact: true }).click();
  await p.waitForSelector('text=這句沒有收錄');
  eq(await p.locator('[aria-label="拆開的句子"] ol button').count(), 4, '切成四塊');
});

await test('第一次來就下載離線音檔，斷網重開後沒播過的句子也有聲音', {}, async ctx => {
  const p = await open(ctx, '#me');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.getByRole('button', { name: /下載離線音檔/ }).click();
  await p.waitForSelector('text=音檔已存好，離線也能播', { timeout: 20_000 });
  // 直接看快取，不靠瀏覽器自己的 HTTP 快取碰巧幫忙
  ok((await p.evaluate(async () => (await (await caches.open('n3-audio')).keys()).length)) > 10, '音檔要真的存進快取');
  await ctx.setOffline(true);
  await p.reload();
  await go(p, 'gaps-g20');
  await p.locator('main button[aria-label^="播放："]').first().click();
  await p.waitForSelector('button[aria-label="停止播放"]', { timeout: 6000 });
  await p.waitForSelector('button[aria-label="停止播放"]', { state: 'detached', timeout: 12_000 });
  eq(await p.locator('text=這台裝置現在播不出日語').count(), 0, '離線播得出沒聽過的句子');
});

await test('跟讀：倒數、播放、換你說；錄音會放掉麥克風', {}, async ctx => {
  const p = await open(ctx, '#studio-shadow');
  await p.waitForSelector('text=自評三件事');
  await p.locator('[aria-label="循環次數"] button', { hasText: '1' }).click();
  await p.getByRole('button', { name: '開始跟讀' }).click();
  await p.waitForSelector('[role="status"]:has-text("3")');
  await p.waitForSelector('text=先聽', { timeout: 8000 });
  await p.waitForSelector('text=換你說', { timeout: 15_000 });
  await p.waitForSelector('text=再跟一輪', { timeout: 15_000 });
  await p.evaluate(() => { const P = MediaDevices.prototype, g = P.getUserMedia; P.getUserMedia = async function (c) { return (window.__s = await g.call(this, c)); }; });
  await p.getByRole('button', { name: '錄一次自己的' }).click();
  await p.waitForSelector('text=說完了，停止錄音');
  await p.waitForTimeout(900);
  await go(p, 'home'); // 錄到一半離開
  await p.waitForTimeout(400);
  eq(await p.evaluate(() => window.__s.getTracks().map(t => t.readyState)), ['ended'], '離開頁面要放掉麥克風');
});

await test('匯入內容包：有錯擋下來，通過才加入，當天就排得到', {}, async ctx => {
  const p = await open(ctx, '#me');
  await p.waitForSelector(`text=內容庫目前 ${CARDS} 張`); // 批次檔真的有打包進正式版
  const box = p.getByLabel('內容包 JSON');
  await box.fill('{"schema":2,"batch":"b900","cards":[{"id":"x1"}]}');
  await p.waitForSelector('text=/有 \\d+ 個問題/');
  eq(await p.getByRole('button', { name: '加入內容庫' }).count(), 0, '有錯時不能加入');
  const ex = (jp, zh) => ({ jp, zh });
  const card = {
    id: 'b900-01', group: 'verb', kanji: '探す', kana: 'さがす', romaji: 'sagasu', meaning_zh: '找',
    textbook_example: ex('かぎを^受詞/{探[さが]しています}。', '我在找鑰匙。'), anime_casual_example: ex('ずっと/{探[さが]してた}んだぞ！', '我一直在找你耶！'),
    solo_travel_example: ex('駅[えき]を^受詞/{探[さが]している}んですが…。^前言', '我在找車站……'), grammar_tag: 'pair', jlpt_level: 'N4', common_trap: '探す 是「還在找」，找到了是見つける。',
  };
  await box.fill(`好的，這是 JSON：\n\`\`\`json\n${JSON.stringify({ schema: 2, batch: 'b900', cards: [card] })}\n\`\`\``);
  await p.waitForSelector('text=檢查通過，1 張');
  await p.getByRole('button', { name: '加入內容庫' }).click();
  await p.waitForSelector(`text=內容庫目前 ${CARDS + 1} 張`);
  await p.reload();
  await p.waitForSelector(`text=內容庫目前 ${CARDS + 1} 張`);
});

await test('備份：下載、還原，壞檔擋下來', { acceptDownloads: true }, async ctx => {
  const p = await open(ctx, '#cards');
  await p.waitForSelector('text=點一下翻面');
  const left = await inQueue(p);
  await p.keyboard.press(' ');
  await p.keyboard.press('3');
  await p.waitForSelector(`text=還有 ${left - 1} 張`);
  await go(p, 'me');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: '下載備份' }).click()]);
  const file = await dl.path();
  const pick = p.locator('input[type=file]').first();
  await pick.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"a":') });
  await p.waitForSelector('text=這不是 JSON 檔');
  await go(p, 'cards');
  await p.waitForSelector('text=點一下翻面');
  await p.keyboard.press(' ');
  await p.keyboard.press('3');
  await p.waitForTimeout(400);
  eq((await table(p, 'cards')).length, 2, '還原前有兩張');
  await go(p, 'me');
  await p.locator('input[type=file]').first().setInputFiles(file);
  await p.getByRole('button', { name: '取代目前進度' }).click();
  await p.waitForSelector('text=還原完成');
  eq((await table(p, 'cards')).length, 1, '還原後回到一張');
});

await test('計時：有動作才算，切到背景就停', {}, async ctx => {
  const p = await open(ctx, '#cards');
  await p.mouse.click(5, 400);
  await p.waitForTimeout(6300);
  const n = (await table(p, 'days'))[0]?.seconds ?? 0;
  ok(n >= 5 && n <= 7, `6 秒左右，實際 ${n}`);
  await go(p, 'home');
  await p.waitForTimeout(5500);
  const m = (await table(p, 'days'))[0].seconds;
  ok(m <= n + 2, `首頁不計時，實際多了 ${m - n} 秒`);
});

await test('每一頁在 320、390、700、1200 px 都沒有左右捲動', {}, async ctx => {
  const p = await open(ctx);
  for (const w of [320, 390, 700, 1200]) {
    await p.setViewportSize({ width: w, height: 800 });
    for (const mode of ['標假名', '標羅馬拼音', '純漢字盲測，不標讀音']) {
      await p.getByRole('button', { name: mode }).click();
      for (const h of ['home', 'warmup', 'cards', 'anime', 'trip', 'trip-m09', 'studio-shadow', 'studio-dictation', 'studio-split', 'listen', 'quiz', 'exam', 'exam-m1-read', 'read', 'read-r01', 'gaps', 'gaps-g11', 'me']) {
        await go(p, h);
        await p.waitForTimeout(90);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        ok(over <= 0, `#${h} 在 ${w}px（${mode}）超出 ${over}px`);
      }
    }
  }
});

await browser.close();
await server.httpServer.close();
console.log(`${WEBKIT ? 'WebKit：' : ''}${failed ? `${failed} 項失敗` : '全部通過'}${skipped ? `，${skipped} 項用不到的略過` : ''}`);
process.exit(failed ? 1 : 0);

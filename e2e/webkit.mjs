// 讓同一套 e2e 在 Safari 用的 WebKit 引擎跑一次（Linux 的 WebKitGTK，不是 iPhone 實機）。
//   sudo apt install webkit2gtk-driver xvfb
//   npm run build && npm run e2e:webkit
// WebKitGTK 沒有 Playwright 用的除錯協定，所以這裡用 WebDriver 做出 run.mjs 會用到的那一小部分 Playwright 介面。
// 找元素沿用 Playwright 自己的選擇器程式，text=、角色名稱這些寫法意思才會一樣。
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const core = dirname(require.resolve('playwright-core/package.json'));
const { source: INJECTED } = require(join(core, 'lib/generated/injectedScriptSource.js'));
const { source: CLOCK } = require(join(core, 'lib/generated/clockSource.js'));
const by = require(join(core, 'lib/utils/isomorphic/locatorUtils.js'));
const { escapeForTextSelector } = require(join(core, 'lib/utils/isomorphic/stringUtils.js'));

export class Skip extends Error {}
const WINDOW = fileURLToPath(new URL('webkit-window.py', import.meta.url));
const SITE = 4199, PROXY = 4198;
let port = 4455;
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const js = f => (typeof f === 'string' ? f : `(${f})`);

/** 中間隔一層：把初始腳本塞進頁面、模擬斷線、替換單一網址 */
class Proxy {
  offline = false; scripts = []; routes = [];
  start() {
    this.server = http.createServer((req, res) => {
      if (this.offline) return void req.socket.destroy();
      if (req.url === '/__inject.js') return void res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }).end(this.scripts.join('\n;\n'));
      const hit = this.routes.find(r => req.url.endsWith(r.tail));
      if (hit) return void res.writeHead(200, { 'content-type': hit.contentType }).end(hit.body);
      const up = http.request({ port: SITE, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${SITE}`, 'accept-encoding': 'identity' } }, r => {
        const kind = r.headers['content-type'] ?? '', css = this.touch && /text\/css/.test(kind);
        if (!css && !/text\/html/.test(kind)) { res.writeHead(r.statusCode, r.headers); return void r.pipe(res); }
        const parts = [];
        r.on('data', d => parts.push(d)).on('end', () => {
          const { 'content-length': _n, etag: _e, ...h } = r.headers;
          res.writeHead(r.statusCode, h).end(css
            ? Buffer.concat(parts).toString().replace(/@media[^{]*\(pointer:\s*coarse\)[^{]*/g, '@media all') // 桌面版 WebKit 以為是滑鼠；手機是手指
            : Buffer.concat(parts).toString().replace(/<head>/, '<head><script src="/__inject.js"></script>'));
        });
      });
      up.on('error', () => req.socket.destroy());
      req.pipe(up);
    });
    return new Promise(ok => this.server.listen(PROXY, ok));
  }
}
/** 頁面上的錯誤、下載的檔案都先記在 window，再由外面來拿 */
const WATCH = `(() => {
  const bad = window.__bad = [];
  addEventListener('error', e => { if (e.message) bad.push(['pageerror', e.message]); });
  addEventListener('unhandledrejection', e => bad.push(['pageerror', String(e.reason?.message ?? e.reason)]));
  const raw = console.error; console.error = (...a) => { bad.push(['console', a.map(String).join(' ')]); raw.apply(console, a); };
  window.__files = [];
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.hasAttribute('download')) return click.call(this);
    const name = this.download; fetch(this.href).then(r => r.text()).then(text => window.__files.push({ name, text }));
  };
})()`;
const INJECT = `if (!window.__pw) window.__pw = (() => { const module = {}; ${INJECTED}
  return new (module.exports.InjectedScript())(globalThis, ${JSON.stringify({ isUnderTest: false, sdkLanguage: 'javascript', testIdAttributeName: 'data-testid', stableRafCount: 1, browserName: 'webkit', isUtilityWorld: false, customEngines: [] })}); })();`;

async function wire(at, method, path, body) {
  const res = await fetch(`http://127.0.0.1:${at}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), signal: AbortSignal.timeout(40_000) });
  const { value } = await res.json();
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
}

class Locator {
  constructor(page, selector) { this.page = page; this.selector = selector; }
  locator(s, o = {}) { return new Locator(this.page, `${this.selector} >> ${sel(s, o)}`); }
  getByRole(r, o) { return this.locator(by.getByRoleSelector(r, o)); }
  filter(o) { return new Locator(this.page, `${this.selector}${has(o)}`); }
  first() { return this.nth(0); }
  last() { return this.nth(-1); }
  nth(n) { return new Locator(this.page, `${this.selector} >> nth=${n}`); }
  count() { return this.page.query(this.selector, 'els.length'); }
  /** 等到只剩一個、看得到、沒停用，再做事 */
  async ready(state = ['visible', 'enabled'], timeout = this.page.timeout) {
    const end = Date.now() + timeout;
    for (let why = '找不到'; ; await sleep(this.page.nap)) {
      const r = await this.page.query(this.selector, `els.length > 1 ? 'many' : !els[0] ? null : (${JSON.stringify(state)}.map(s => { const r = window.__pw.elementState(els[0], s); return r.matches ? '' : s; }).filter(Boolean).join() || els[0])`).catch(e => { if (Date.now() > end) throw e; return null; });
      if (r?.[ELEMENT]) return r;
      if (r === 'many') throw new Error(`strict mode：${this.selector} 找到不只一個`);
      if (r) why = `不是 ${r}`;
      if (Date.now() > end) {
        const at = await this.page.evaluate('[location.hash, document.querySelector("main")?.innerText.replace(/\\s+/g, " ").slice(0, 90)].join(" ")').catch(() => '');
        throw new Error(`等不到 ${this.selector}（${why}）。畫面停在：${at}`);
      }
    }
  }
  async click() {
    const end = Date.now() + this.page.timeout;
    for (;;) {
      const el = await this.ready();
      await this.page.run(CENTER, [el]);
      try { return await this.page.cmd('POST', `/element/${el[ELEMENT]}/click`, {}); } catch (e) {
        // 點下去之後按鈕就消失的，WebDriver 會回報「元素不見了」。真的有收到點擊就算數，不要再點一次
        if (await this.page.evaluate('window.__clicked === true').catch(() => false)) return;
        if (Date.now() > end || !/intercept|stale|interact/.test(e.message)) throw e;
        await sleep(60);
      }
    }
  }
  /** 手指點：先送觸控事件，再用瀏覽器自己的點擊（這樣才算「使用者動作」，聲音才播得出來）。觸控被頁面擋下時，瀏覽器不會再點 */
  async tap() {
    if (!this.page.ctx.o.hasTouch) return this.click();
    const el = await this.ready();
    await this.page.run(CENTER, [el]);
    const at = await this.page.run('const r = arguments[0].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }', [el]);
    await this.page.run(`return ${TOUCH}(arguments[0])`, [{ type: 'touchStart', ...at }]);
    if (!(await this.page.run(`return ${TOUCH}(arguments[0])`, [{ type: 'touchEnd', real: true, ...at }]))) await this.click();
  }
  async fill(text) {
    const el = await this.ready(['visible', 'enabled', 'editable']);
    await this.page.run(`const [el, v] = arguments; el.focus(); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));`, [el, text]);
  }
  async evaluate(f, arg) { return this.page.run(`return ${js(f)}(arguments[0], arguments[1])`, [await this.ready([]), arg ?? null]); }
  evaluateAll(f, arg) { return this.page.query(this.selector, `${js(f)}(els, ${JSON.stringify(arg ?? null)})`); }
  innerText() { return this.evaluate('(e => e.innerText)'); }
  getAttribute(n) { return this.evaluate('((e, n) => e.getAttribute(n))', n); }
  isDisabled() { return this.evaluate('(e => !!e.closest("[disabled], fieldset[disabled]"))'); }
  boundingBox() { return this.evaluate('(e => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; })'); }
  async setInputFiles(f) {
    let path = f;
    if (typeof f !== 'string') writeFileSync(path = join(mkdtempSync(join(tmpdir(), 'n3wk-')), f.name), f.buffer);
    await this.page.cmd('POST', `/element/${(await this.ready([]))[ELEMENT]}/value`, { text: path });
  }
}
/** 底部導覽列、頂部狀態列會蓋住東西；真人會先捲開再點 */
const CENTER = `window.__clicked = false; arguments[0].addEventListener('click', () => { window.__clicked = true; }, { once: true, capture: true });
  const e = arguments[0], r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  if (!hit || !(e.contains(hit) || hit.contains(e))) e.scrollIntoView({ block: 'center', behavior: 'instant' });
  return new Promise(ok => setTimeout(ok, 30));`;
const has = (o = {}) => (o.hasText === undefined ? '' : ` >> internal:has-text=${escapeForTextSelector(o.hasText, false)}`);
const sel = (s, o) => `${s}${has(o)}`;
const KEYS = { Enter: '\uE007', Tab: '\uE004', Escape: '\uE00C', Backspace: '\uE003' };

class Page {
  timeout = 9000; on1 = {};
  constructor(ctx, handle) {
    this.ctx = ctx; this.handle = handle;
    const key = (type, k) => this.cmd('POST', '/actions', { actions: [{ type: 'key', id: 'k', actions: [{ type, value: KEYS[k] ?? k }] }] });
    this.keyboard = { down: k => key('keyDown', k), up: k => key('keyUp', k), press: async k => { await key('keyDown', k); await key('keyUp', k); } };
    this.mouse = { click: (x, y) => this.cmd('POST', '/actions', { actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }) };
    this.clock = ctx.clock;
  }
  on(name, f) { (this.on1[name] ??= []).push(f); }
  setDefaultTimeout(ms) { this.timeout = ms; }
  /** 多久問一次。用假時鐘時要問得慢：WebDriver 每問一次都會動到頁面的計時器，問太密，假時鐘永遠輪不到往前走 */
  get nap() { return this.ctx.logs.length ? 300 : 40; }
  /** 一個工作階段只有一個目前視窗，下指令前先切過去 */
  async cmd(method, path, body) {
    if (this.ctx.current !== this) { await this.ctx.cmd('POST', '/window', { handle: this.handle }); this.ctx.current = this; }
    return this.ctx.cmd(method, path, body);
  }
  async run(script, args = []) {
    const r = await this.cmd('POST', '/execute/async', { script: `const done = arguments[arguments.length - 1], args = [...arguments].slice(0, -1);
      Promise.resolve().then(() => (function () { ${script} }).apply(null, args)).then(v => done({ v: v === undefined ? null : v }), e => done({ e: String(e?.message ?? e) }));`, args });
    if (r?.e) throw new Error(r.e);
    return r?.v;
  }
  evaluate(f, arg) { return this.run(typeof f === 'string' ? `return (${f})` : `return ${js(f)}(arguments[0])`, [arg ?? null]); }
  query(selector, expr) { return this.run(`${INJECT} const els = window.__pw.querySelectorAll(window.__pw.parseSelector(arguments[0]), document); return ${expr};`, [selector]); }
  locator(s, o) { return new Locator(this, sel(s, o)); }
  getByRole(r, o) { return this.locator(by.getByRoleSelector(r, o)); }
  getByText(t, o) { return this.locator(by.getByTextSelector(t, o)); }
  getByLabel(t, o) { return this.locator(by.getByLabelSelector(t, o)); }
  getByPlaceholder(t, o) { return this.locator(by.getByPlaceholderSelector(t, o)); }
  async until(what, test, timeout = this.timeout) {
    const end = Date.now() + timeout;
    for (;; await sleep(this.nap)) {
      const v = await test().catch(e => { if (Date.now() > end || e instanceof Skip) throw e; return null; });
      if (v) return v;
      if (Date.now() > end) throw new Error(`Timeout ${timeout}ms：${what}`);
    }
  }
  waitForSelector(s, { state = 'visible', timeout } = {}) {
    return this.until(`waitForSelector ${s} ${state}`, () => this.query(s, state === 'detached' ? '!els.length' : state === 'attached' ? '!!els.length' : `!!els[0] && window.__pw.elementState(els[0], 'visible').matches`), timeout);
  }
  waitForFunction(f, arg, { timeout } = {}) { return this.until('waitForFunction', () => this.evaluate(f, arg), timeout); }
  waitForTimeout(ms) { return sleep(ms); }
  waitForURL(re) { return this.until(`waitForURL ${re}`, async () => re.test(await this.here())); }
  async here() { return this.last = (await this.cmd('GET', '/url')).replace(`:${PROXY}`, `:${SITE}`); }
  url() { return this.last; }
  /** 換頁之前先把這一頁的錯誤收走 */
  async collect() {
    const bad = await this.evaluate('(window.__bad ?? []).splice(0)').catch(() => []);
    for (const [kind, text] of bad ?? []) for (const f of this.on1[kind] ?? []) f(kind === 'console' ? { type: () => 'error', text: () => text } : new Error(text));
  }
  async goto(u) {
    await this.collect();
    const to = u.replace(`:${SITE}`, `:${PROXY}`);
    await this.cmd('POST', '/url', { url: to });
    await this.here();
  }
  async reload() { await this.collect(); await this.cmd('POST', '/refresh', {}); }
  async route(glob, f) { await f({ fulfill: r => this.ctx.proxy.routes.push({ tail: glob.replace(/^\*+/, ''), ...r }) }); }
  async bringToFront() { await this.ctx.cmd('POST', '/window', { handle: this.handle }); this.ctx.current = this; }
  async setViewportSize({ width, height }) {
    for (let i = 0, w = width, h = height; i < 4; i++) {
      await this.cmd('POST', '/window/rect', { width: w, height: h });
      await sleep(120);
      const [iw, ih] = await this.run('return [innerWidth, innerHeight]');
      if (iw === width && ih === height) return;
      w += width - iw; h += height - ih;
    }
    const got = await this.run('return innerWidth');
    if (got !== width) throw new Error(`視窗調不到 ${width}px，停在 ${got}px`);
  }
  async waitForEvent(name) {
    if (name !== 'download') throw new Skip(`WebDriver 沒有 ${name} 事件`);
    const f = await this.until('下載', () => this.evaluate('window.__files?.shift() ?? null'));
    const path = join(mkdtempSync(join(tmpdir(), 'n3wk-')), f.name || 'file');
    writeFileSync(path, f.text);
    return { path: async () => path };
  }
}

/** 觸控：WebKitGTK 的 WebDriver 沒有觸控輸入，改成在頁面裡送出真的 TouchEvent／PointerEvent。捲動和點擊照 iOS 的規則補上 */
const TOUCH = `(({ type, x, y, real }) => {
  Element.prototype.setPointerCapture = () => {}; // 假的觸控沒有登記在瀏覽器裡，抓不住；後面的事件本來就固定送給同一個元素
  const s = window.__touch ??= {};
  if (type === 'touchStart') Object.assign(s, { el: document.elementFromPoint(x, y) ?? document.body, x0: x, y0: y, x, y, moved: false, blocked: false, id: (s.id ?? 0) + 1 });
  const el = s.el, dy = y - s.y; if (type !== 'touchEnd') { s.x = x; s.y = y; }
  if (Math.hypot(s.x - s.x0, s.y - s.y0) > 10) s.moved = true;
  const t = { identifier: s.id, target: el, clientX: s.x, clientY: s.y, pageX: s.x + scrollX, pageY: s.y + scrollY, screenX: s.x, screenY: s.y, force: 1 }; // WebKitGTK 不給 new Touch()
  const on = type === 'touchEnd' ? [] : [t];
  const p = { touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[type];
  el.dispatchEvent(new PointerEvent(p, { bubbles: true, cancelable: true, pointerId: s.id, pointerType: 'touch', isPrimary: true, clientX: s.x, clientY: s.y, button: p === 'pointermove' ? -1 : 0, buttons: type === 'touchEnd' ? 0 : 1 }));
  const go = el.dispatchEvent(Object.assign(new Event(type.toLowerCase(), { bubbles: true, cancelable: true }), { touches: on, targetTouches: on, changedTouches: [t] }));
  if (!go) s.blocked = true;
  if (type === 'touchMove' && !s.blocked) scrollBy(0, -dy);
  if (type === 'touchEnd' && !real && !s.moved && !s.blocked) el.closest('button, a, input, label, [role=button]')?.click();
  return s.blocked;
})`;

class Context {
  current = null; pages = []; onPage = []; logs = [];
  clock = {
    install: ({ time } = {}) => this.tick('install', time === undefined ? Date.now() : Number(new Date(time))),
    runFor: ms => this.tick('runFor', ms),
    setSystemTime: t => this.tick('setSystemTime', Number(new Date(t))),
  };
  constructor(proxy, o, env) { this.proxy = proxy; this.o = o; this.env = env; proxy.offline = false; proxy.touch = !!o.hasTouch; proxy.routes = []; proxy.scripts = [WATCH]; }
  async tick(what, n) {
    const boot = `(() => { const module = {}; ${CLOCK} if (!globalThis.__pwClock) globalThis.__pwClock = (module.exports.inject())(globalThis); })();`;
    if (!this.logs.length) this.proxy.scripts.push(boot);
    const log = `globalThis.__pwClock.controller.log('${what}', ${Date.now()}, ${n})`;
    this.logs.push(log); this.proxy.scripts.push(log);
    for (const p of this.pages) await p.run(`${this.logs.length === 1 ? boot : ''} return globalThis.__pwClock.controller.${what}(${n})`);
  }
  cmd(method, path, body) { return wire(this.port, method, `/session/${this.id}${path}`, body); }
  async start() {
    this.port = port++;
    this.driver = spawn('WebKitWebDriver', [`--port=${this.port}`], { env: this.env, stdio: 'ignore', detached: true });
    for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${this.port}/status`).then(() => true, () => false)); i++) await sleep(50);
  }
  on(_name, f) { this.onPage.push(f); }
  addInitScript(f) { this.proxy.scripts.push(`(${f})()`); }
  async setOffline(v) { this.proxy.offline = v; if (v) this.proxy.server.closeAllConnections(); }
  async newPage() {
    if (!this.id) {
      const args = this.o.userAgent ? [`--user-agent=${this.o.userAgent}`] : [];
      await this.start();
      const { sessionId } = await wire(this.port, 'POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: WINDOW, args } } } });
      this.id = sessionId;
    } else await this.cmd('POST', '/window/new', { type: 'window' }).then(w => (this.fresh = w.handle));
    const p = new Page(this, this.fresh ?? (await this.cmd('GET', '/window')));
    this.pages.push(p);
    for (const f of this.onPage) f(p);
    await p.setViewportSize(this.o.viewport);
    return p;
  }
  async flush() { for (const p of this.pages) await p.collect(); }
  async newCDPSession(p) {
    return { send: async (name, a) => {
      if (name !== 'Input.dispatchTouchEvent') throw new Skip(`${name} 只有 Chrome 有`);
      const t = a.touchPoints[0];
      await p.run(`return ${TOUCH}(arguments[0])`, [{ type: a.type, x: t?.x ?? 0, y: t?.y ?? 0 }]);
    } };
  }
  async close() {
    if (this.id) await Promise.race([this.cmd('DELETE', '').catch(() => {}), sleep(3000)]);
    try { if (this.driver) process.kill(-this.driver.pid, 'SIGKILL'); } catch { /* 已經結束 */ }
  }
}

export async function launch() {
  const kids = [];
  const env = Object.fromEntries(Object.entries({ ...process.env, DISPLAY: process.env.DISPLAY || ':94' }).filter(([k]) => !/_proxy$/i.test(k)));
  if (!process.env.DISPLAY) { kids.push(spawn('Xvfb', [':94', '-screen', '0', '1600x1200x24'], { stdio: 'ignore' })); await sleep(700); }
  const proxy = new Proxy();
  await proxy.start();
  return {
    newContext: async o => new Context(proxy, o, env),
    close: async () => { proxy.server.close(); proxy.server.closeAllConnections(); kids.reverse().forEach(k => k.kill()); },
  };
}

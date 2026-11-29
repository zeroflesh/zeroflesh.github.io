// v3.3 验收（施工单「测」）：停手以后自己走到展示位置。v3.5 起改了两项（施工单 v3.5「跟手」）：第 1 项按「离手就接管、3 秒内落定」量，
//   第 8 项触控板的惯性一冒头就接管（v3.3 是惯性没完不接管）；第 4 项「滑过几幕、往前最近那一幕」按离手那一刻的滚动位置数。
//   手机（390×844，开触摸；WebKit 用 Playwright 的 iPhone 13 机型）：
//     1. 第三幕展示位置往前轻滑不到半屏、离手 → 马上接管（不等惯性），3 秒内落到第四幕展示位置，P 误差 ≤ 0.01
//     2. 滑到两幕之间（这一段的 60%）停手 → 落到展示位置，不停在 60%
//     3. 自己走的途中手指按下 → 马上停，接着跟手
//     4. 一口气猛滑过三幕 → 落在往前最近的那一幕，不来回晃
//     5. 点每个刻度、点「目录」：最后 P 都等于展示位置（≤ 0.01）；走到一半把视口高从 844 改成 750 再改回来，照样准
//     6. 点「进去」以后连滑、连点：照样进栏目页；后退回来就在展示位置
//   电脑（1440×900）：
//     7. 滚轮一格往下 → 走到下一幕；连着滚三格 → 只走一幕，不连跳
//     8. 触控板惯性（连续、又小又递减的 wheel 事件）：v3.5 惯性一冒头就接管，剩下的惯性不跟它打架，落在下一幕
//     9. 键盘：↓、PageUp、End、Home
//    10. 点「进去」以后连滚滚轮：照样进栏目页；后退回来就在展示位置
//   另外：录一段「滑一下、停手、自己走完」（Chromium 才录，录像在 <输出目录>/录屏/）；量自己走的那一段每秒多少帧（软件渲染的机器上只说明能跑）。
// 「真滑」：Chromium 用 CDP 发真的触摸事件（浏览器自己滚、自己带惯性）；WebKit 的 Playwright 只能 tap，滑的时候在页面里发触摸事件、跟着手指滚页面，
//   松手以后再按递减的速度滚一段当惯性（施工单说的「WebKit 开触摸用 tap 和真滑」里能做到的那一半，报告里写明）。Firefox 只测滚轮、键盘（工作流机器上没有 WebGL，走静态图）。
// 跑法：node scripts/v33-test.mjs <输出目录>   ENGINE=webkit|chromium|firefox  BASE=网站根  ONLY=1,2,7  PW_MODULE=别的 playwright
const pw = await import(process.env.PW_MODULE || 'playwright');
import { mkdirSync, writeFileSync, readdirSync, renameSync } from 'node:fs';

const out = process.argv[2] || 'v33-test';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'webkit';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const TIER = process.env.TIER || 'low';
// 量手感（停手 200 毫秒、惯性）的时候画面分辨率压得很低：没有显卡的机器上一帧要几百毫秒，帧慢了「停手」的判定就量不准（真机不受影响）
const LOWRES = process.env.LOWRES ?? '0.3';
mkdirSync(out, { recursive: true });
const REST = [1, 1.88, 2.88, 3.88, 4.88, 5.88, 7];
const rows = [], fails = [];
const log = (r) => { rows.push(r); console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.note ? ` （${r.note}）` : ''}`); if (!r.ok) fails.push(r.name); };
const browser = await pw[ENGINE].launch(ENGINE === 'chromium' ? { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : ENGINE === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true } } : {});
const dev = pw.devices['iPhone 13'];
const PHONE = { width: 390, height: 844 };

async function newPage(kind, extra = {}) {
  const opts = kind === 'phone'
    ? (ENGINE === 'webkit' ? { ...dev, viewport: PHONE } : { viewport: PHONE, deviceScaleFactor: 1, isMobile: ENGINE !== 'firefox', hasTouch: ENGINE !== 'firefox' })
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...opts, ...extra });
  const page = await ctx.newPage();
  page.errs = [];
  const mine = () => { try { return new URL(page.url()).pathname === '/'; } catch { return false; } };
  page.on('pageerror', (e) => { if (mine()) page.errs.push(String(e).slice(0, 200)); });
  page.on('console', (m) => { if (m.type() === 'error' && mine()) page.errs.push(m.text().slice(0, 200)); });
  page.cdp = ENGINE === 'chromium' ? await ctx.newCDPSession(page) : null;
  // 本机复现工作流机器那种慢（一帧几百毫秒）：THROTTLE=4 把 CPU 压慢四倍（只 Chromium）
  if (page.cdp && process.env.THROTTLE) await page.cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) });
  return page;
}
async function open(page, q = '', dpr = LOWRES) {
  await page.goto(`${BASE}/?tier=${TIER}${dpr ? `&dpr=${dpr}` : ''}${q}`, { waitUntil: 'load' });
  return ready(page);
}
async function ready(page) {
  await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 90000 });
  const gl = await page.evaluate(() => document.documentElement.dataset.gl);
  await page.waitForFunction(() => window.__zero, null, { timeout: 120000 });
  if (gl === 'yes') {
    await page.waitForFunction(() => window.__zero.frames() >= 3, null, { timeout: 240000 });
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 240000 }).catch(() => {});
  }
  // 记下最后一下「不是自己走出来的」滚动（手指、惯性）：停手 = 手指离开、惯性也停了，从那一刻起算
  await page.evaluate(() => {
    if (window.__lastUserScroll != null) return;
    window.__lastUserScroll = 0;
    addEventListener('scroll', () => { if (!window.__zero?.gliding?.().on) window.__lastUserScroll = performance.now(); }, { passive: true });
  });
  return gl;
}
const st = (page) => page.evaluate(() => { const z = window.__zero; const g = z.glide(); return { P: +z.P().toFixed(4), y: scrollY, gliding: z.gliding().on, to: z.gliding().to, gesture: !!g.gesture, rested: g.rested, u: g.u }; });
const idle = (page, ms = 15000) => page.waitForFunction(() => { const z = window.__zero; return !z.gliding().on && !z.glide().gesture; }, null, { timeout: ms, polling: 40 });
async function settleAt(page, P) {
  await page.evaluate((p) => window.__zero.to(p, 'tick'), P);
  await page.waitForTimeout(120);
  await idle(page, 20000);
  return st(page);
}
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

// —— 手指滑：Chromium 发真的触摸（CDP）；别的内核在页面里发触摸事件、跟着手指滚，松手后按递减的速度滚一段当惯性 ——
async function swipe(page, dy, o = {}) {
  const ms = o.ms ?? 260, hold = o.hold ?? 0, v0 = o.v0 ?? 0;
  if (page.cdp && !o.emu) {
    const x = 195, y0 = dy > 0 ? 760 : 120;
    const steps = Math.max(4, Math.round(ms / 20));
    const T = (type, y) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await T('touchStart', y0);
    for (let i = 1; i <= steps; i++) { await T('touchMove', y0 - (dy * i) / steps); await page.waitForTimeout(ms / steps); }
    if (hold) await page.waitForTimeout(hold);
    const t = await page.evaluate(() => performance.now());
    await T('touchEnd', y0 - dy);
    return t;
  }
  return page.evaluate(async ({ dy, ms, hold, v0 }) => {
    const ev = (type) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const t = [{ clientX: 195, clientY: 400, identifier: 1 }];
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : t });
      Object.defineProperty(e, 'changedTouches', { value: t });
      return e;
    };
    const sleep = (m) => new Promise((r) => setTimeout(r, m));
    document.body.dispatchEvent(ev('touchstart'));
    const steps = Math.max(4, Math.round(ms / 20));
    for (let i = 1; i <= steps; i++) { window.scrollBy(0, dy / steps); document.body.dispatchEvent(ev('touchmove')); await sleep(ms / steps); }
    if (hold) await sleep(hold);
    const t = performance.now();
    document.body.dispatchEvent(ev('touchend'));
    // 惯性：跟真的一样跟着帧走（每一帧滚一段，按这一帧过了多久算滚多远、慢下来多少），总长、时长跟帧快慢无关。
    // 以前用 16 毫秒的计时器：工作流机器上一帧三四百毫秒，计时器被画面饿着，两帧之间一下都没滚，像是惯性停了
    // 跟真的一样：手指一离开惯性马上接着滚（第一下不等下一帧——等的话慢机器上那一帧里一下都没滚，页面会当惯性已经停了）
    let v = v0, last = performance.now();
    if (Math.abs(v) > 0.6) { window.scrollBy(0, v); v *= 0.93; }
    while (Math.abs(v) > 0.6) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now(), k = Math.max(0.25, (now - last) / 16);
      last = now;
      window.scrollBy(0, (v * (1 - Math.pow(0.93, k))) / (1 - 0.93));
      v *= Math.pow(0.93, k);
    }
    return t;
  }, { dy, ms, hold, v0 });
}
const fingerDown = (page) => page.cdp
  ? page.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 420, id: 1 }] })
  : page.evaluate(() => { const e = new Event('touchstart', { bubbles: true }); Object.defineProperty(e, 'touches', { value: [{ clientX: 195, clientY: 420 }] }); document.body.dispatchEvent(e); });
async function fingerMove(page, dy) {
  if (page.cdp) { for (let i = 1; i <= 6; i++) { await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: 420 - (dy * i) / 6, id: 1 }] }); await page.waitForTimeout(30); } return; }
  await page.evaluate(async (dy) => { for (let i = 1; i <= 6; i++) { window.scrollBy(0, dy / 6); const e = new Event('touchmove', { bubbles: true }); Object.defineProperty(e, 'touches', { value: [{ clientX: 195, clientY: 400 }] }); document.body.dispatchEvent(e); await new Promise((r) => setTimeout(r, 30)); } }, dy);
}
const fingerUp = (page) => page.cdp
  ? page.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  : page.evaluate(() => { const e = new Event('touchend', { bubbles: true }); Object.defineProperty(e, 'touches', { value: [] }); document.body.dispatchEvent(e); });
const landedAt = (page, target, ms = 15000) => page.evaluate(async ({ target, ms }) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const z = window.__zero, g = z.glide();
    if (!z.gliding().on && !g.gesture && g.rested != null) return { t: performance.now(), P: z.P(), rested: g.rested };
    await new Promise((r) => requestAnimationFrame(r));
  }
  return { t: -1, P: window.__zero.P(), rested: null };
}, { target, ms });

const touchy = ENGINE !== 'firefox';
let gl = 'yes';

// ———————— 手机 ————————
if (touchy && ONLY.some((n) => n <= 6)) {
  const page = await newPage('phone');
  gl = await open(page);
  const vh = await page.evaluate(() => document.querySelector('[data-stage]').clientHeight);
  // 1. 轻滑（v3.5：离手就接管，3 秒内落定）
  if (ONLY.includes(1)) {
    const r = { name: '手机：第三幕展示位置往前轻滑不到半屏、离手 → 马上接管（不等惯性），3 秒内落到第四幕展示位置', ok: false };
    try {
      const s0 = await settleAt(page, 2.88);
      const tRel = await swipe(page, vh * 0.32, { ms: 240, v0: 6 });
      const L = await landedAt(page, 3.88);
      const last = await page.evaluate(() => window.__zero.glide().last);
      // 落到位的那一刻按自己走的那一段「按时间该到」算（起步 + 时长），不按测试看到落定的那一帧：没显卡的机器上一帧 150–500 毫秒，看到的那一帧会晚一两帧
      const arrive = last && last.kind === 'settle' ? last.end : L.t;
      r.took = L.t > 0 ? Math.round(arrive - tRel) : null;          // 离手到落定
      r.seen = L.t > 0 ? Math.round(L.t - tRel) : null;             // 测试看到落定的那一帧
      r.detect = last ? Math.round(last.t0 - tRel) : null;          // 离手以后多久起步（v3.5：手指一离开就起步）
      r.glideMs = last ? Math.round(last.ms) : null;
      r.touch = last ? !!last.touch : null;
      r.P = L.P; r.from = s0.P;
      r.ok = near(L.P, 3.88) && L.t > 0 && r.took <= 3600 && r.detect != null && r.detect <= 400 && r.touch === true;
      r.note = `${s0.P} → ${(+L.P).toFixed(4)}，离手以后 ${r.detect} 毫秒起步（不等惯性）、走 ${r.glideMs} 毫秒，离手到落定 ${r.took} 毫秒（看到落定那一帧 ${r.seen} 毫秒）`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  // 2. 两幕之间（这一段的 60%）停手
  if (ONLY.includes(2)) {
    const r = { name: '手机：滑到两幕之间（这一段的 60%）停手 → 落到展示位置，不停在 60%', ok: false };
    try {
      await settleAt(page, 3.88);
      // 第四幕展示位置（3.88）→ 第五段 60%（4.6）：往前拖 0.72 × 1.5 屏，按住不动 0.4 秒再松手
      const dy = (4.6 - 3.88) * 1.5 * vh;
      await swipe(page, dy, { ms: 500, hold: 400 });
      const mid = await st(page);
      const L = await landedAt(page, 4.88);
      r.released = mid.P; r.P = L.P;
      r.ok = REST.some((p) => near(L.P, p)) && !near(L.P, mid.P, 0.05);
      r.note = `松手时 ${mid.P}，落在 ${(+L.P).toFixed(4)}`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  // 3. 自己走的途中手指按下
  if (ONLY.includes(3)) {
    const r = { name: '手机：自己走的途中手指按下 → 马上停，接着跟手', ok: false };
    try {
      await settleAt(page, 2.88);
      await page.evaluate(() => window.__zero.to(5.88, 'tick'));
      await page.waitForFunction(() => window.__zero.P() > 3.4, null, { timeout: 15000, polling: 20 });
      await fingerDown(page);
      const a = await st(page);
      await page.waitForTimeout(350);
      const b = await st(page);
      await fingerMove(page, 90);
      await page.waitForTimeout(150);
      const c = await st(page);
      await fingerUp(page);
      const L = await landedAt(page, 0);
      r.down = a; r.after350 = b; r.moved = c; r.landed = L.P;
      r.ok = !a.gliding && Math.abs(b.P - a.P) <= 0.006 && c.P > b.P + 0.01 && REST.some((p) => near(L.P, p));
      r.note = `按下那一刻 ${a.P}（还在走：${a.gliding}），按住 0.35 秒后 ${b.P}，手指一推 ${c.P}，松手落在 ${(+L.P).toFixed(4)}`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  // 4. 一口气猛滑过三幕
  if (ONLY.includes(4)) {
    const r = { name: '手机：一口气猛滑过好几幕 → 落在往前最近的那一幕，不来回晃', ok: false };
    try {
      await settleAt(page, 1.88);
      await page.evaluate(() => { window.__trk = []; const z = window.__zero; const loop = () => { window.__trk.push([performance.now(), z.P(), z.gliding().on ? 1 : 0, scrollY / document.querySelector('[data-stage]').clientHeight]); if (window.__trk.length < 4000) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
      // 一根手指推不出三幕那么长：在页面里发触摸事件、跟着滚、松手后带一段惯性（各内核一样）
      const tRel = await swipe(page, vh * 4.3, { ms: 480, v0: 40, emu: true });
      const L = await landedAt(page, 0);
      const track = await page.evaluate(() => window.__trk);
      // 松手以后（惯性、自己走）P 只增不减（容 0.004 的抖）；落在「往前最近」那一个：不小于松手以后到过的最远处
      let back = 0, max = -1;
      for (const [t, p] of track) { if (p < 0) continue; if (t < tRel) { max = Math.max(max, p); continue; } if (p < max - 0.004) back++; max = Math.max(max, p); }
      // 离手那一刻在哪：按滚动位置（屏）算，不按画面的 P——画面的 P 平滑地追滚动，帧慢的机器上会落后一大截。
      // v3.5 手指一离开就接管：按离手前最后那一帧的滚动位置数「滑过几个展示位置」、挑「往前最近」；v3.3 按惯性停了、开始自己走的那一帧
      const restU = await page.evaluate(() => window.__zero.glide().restU);
      const g0 = track.find(([t, , g]) => t > tRel && g);
      const before = track.filter(([t]) => t <= tRel);
      const relU = before.length ? Math.max(...before.map((x) => x[3])) : null;
      const startU = relU != null ? relU : g0 ? g0[3] : null;
      const passedActs = startU == null ? 0 : restU.filter((u, i) => i >= 2 && u <= startU + 0.002).length;
      const pOfU = (u) => { let k = 0; while (k < restU.length - 1 && restU[k + 1] <= u + 0.002) k++; return REST[k] + (k < restU.length - 1 ? ((REST[k + 1] - REST[k]) * (u - restU[k])) / (restU[k + 1] - restU[k]) : 0); };
      const startGlide = startU == null ? null : pOfU(startU);
      const ahead = startU == null ? 7 : REST[restU.findIndex((u) => u > startU + 0.002)] ?? 7;
      r.P = L.P; r.max = max; r.back = back; r.glideFromU = startU; r.glideFrom = startGlide; r.glideFromShown = g0 ? g0[1] : null; r.passed = passedActs;
      // v3.5 离手就接管：一根手指拖 4.3 屏（从第二幕起）离手时滑过 2 个展示位置；v3.3 还有惯性接着滚，滑过 3 个
      r.ok = back === 0 && passedActs >= 2 && near(L.P, ahead);
      r.note = `离手时在 ${startGlide?.toFixed(3)}（滚动位置 ${startU?.toFixed(2)} 屏，滑过 ${passedActs} 个展示位置），落在 ${(+L.P).toFixed(4)}，往回走了 ${back} 帧`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  // 5. 刻度、「目录」、视口高中途改变
  if (ONLY.includes(5)) {
    const r = { name: '手机：点每个刻度、点「目录」都落在展示位置（≤ 0.01）；走到一半视口高 844 → 750 → 844 照样准', ok: false, each: [] };
    try {
      for (const k of [3, 7, 2, 6, 1, 5, 4]) {
        await page.tap(`[data-tick="${k}"]`);
        await page.waitForTimeout(150);
        await idle(page, 20000);
        const s = await st(page);
        r.each.push({ k, P: s.P, ok: near(s.P, REST[k - 1]) });
      }
      await page.tap('[data-index]');
      await page.waitForTimeout(150);
      await idle(page, 20000);
      const si = await st(page);
      r.each.push({ k: '目录', P: si.P, ok: near(si.P, 7) });
      await settleAt(page, 1.88);
      await page.tap('[data-tick="6"]');
      await page.waitForTimeout(500);
      await page.setViewportSize({ width: 390, height: 750 });
      await page.waitForTimeout(500);
      await page.setViewportSize({ width: 390, height: 844 });
      await idle(page, 20000);
      await page.waitForTimeout(400);
      const sv = await page.evaluate(() => ({ P: window.__zero.P(), y: scrollY, h: document.querySelector('[data-stage]').clientHeight, want: window.__zero.glide().u }));
      r.each.push({ k: '6（中途改视口）', P: +sv.P.toFixed(4), ok: near(sv.P, 5.88) });
      r.ok = r.each.every((x) => x.ok);
      r.note = r.each.map((x) => `${x.k}→${x.P}`).join('、');
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  // 6. 「进去」以后连滑、连点
  if (ONLY.includes(6)) {
    const r = { name: '手机：点「进去」以后连滑、连点 → 照样进栏目页；后退回来就在展示位置', ok: false };
    try {
      await settleAt(page, 3.88);
      await page.waitForFunction(() => document.querySelector('.act[data-act="4"]')?.classList.contains('on'), null, { timeout: 20000 });
      const nav = page.waitForURL((u) => new URL(u.href).pathname === '/specimens/', { timeout: 25000 });
      nav.catch(() => {});
      await page.tap('[data-go="4"]', { timeout: 15000 });
      // 慢机器上 tap 那一下本身就可能比冲门（DIVE_MS）还久，回来的时候已经到了栏目页（没有 __zero）：那就当没动过（v3.7）
      const p0 = await page.evaluate(() => window.__zero?.P?.() ?? null).catch(() => null);
      r.leftEarly = p0 == null;
      let moved = 0;
      for (let i = 0; i < 4; i++) {
        // 已经跳到栏目页的话，发触摸的那一下可能永远等不到回音（CDP 没有超时）：最多等 3 秒就往下走
        await Promise.race([swipe(page, (i % 2 ? -1 : 1) * vh * 0.4, { ms: 120 }), page.waitForTimeout(3000)]).catch(() => {});
        await page.tap('[data-tick="2"]', { timeout: 2000 }).catch(() => {});
        const p = await page.evaluate(() => window.__zero?.P?.() ?? null).catch(() => null);
        if (p != null && p0 != null && Math.abs(p - p0) > 0.002) moved++;
      }
      await nav;
      await page.waitForTimeout(800);
      await page.goBack({ waitUntil: 'load' });
      await ready(page).catch(() => {});
      await page.waitForTimeout(1500);
      const s = await page.evaluate(() => ({ P: window.__zero.P(), diving: document.documentElement.hasAttribute('data-diving'), flood: +getComputedStyle(document.querySelector('[data-flood]')).opacity, path: location.pathname }));
      r.back = s; r.moved = moved;
      r.ok = s.path === '/' && near(s.P, 3.88) && !s.diving && s.flood < 0.02 && moved === 0;
      r.note = `进去途中进度动了 ${moved} 回；后退回来 P = ${s.P.toFixed(4)}、满屏颜色 ${s.flood}`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  page.errs.length && rows.push({ name: '手机页控制台', errors: [...new Set(page.errs)] });
  await page.context().close();
}

// ———————— 电脑 ————————
if (ONLY.some((n) => n >= 7)) {
  const page = await newPage('desk');
  const g2 = await open(page);
  if (!touchy) gl = g2;
  await page.mouse.move(720, 450);
  if (ONLY.includes(7)) {
    const r = { name: '电脑：滚轮一格往下 → 走到下一幕；连着滚三格 → 只走一幕，不连跳', ok: false };
    try {
      await settleAt(page, 2.88);
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(300);
      await idle(page, 20000);
      const a = await st(page);
      await page.mouse.wheel(0, 100); await page.waitForTimeout(60); await page.mouse.wheel(0, 100); await page.waitForTimeout(60); await page.mouse.wheel(0, 100);
      await page.waitForTimeout(300);
      await idle(page, 20000);
      const b = await st(page);
      r.one = a.P; r.three = b.P;
      r.ok = near(a.P, 3.88) && near(b.P, 4.88);
      r.note = `一格：2.88 → ${a.P}；连着三格：${a.P} → ${b.P}`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  if (ONLY.includes(8)) {
    const r = { name: '电脑：触控板惯性（连续小 delta 的 wheel）一冒头就接管（v3.5），剩下的惯性不跟它打架，落在下一幕', ok: false, each: [] };
    try {
      // 真的触控板：手指一推，接着一串约 16 毫秒一个、越来越小的 wheel（Playwright 的 mouse.wheel 一下要等一帧来回，排不成 16 毫秒一串）——
      // 在页面里按真实的节奏发 wheel 事件、按 delta 滚（跟浏览器自己滚是一回事）。v3.5：连着三下越来越小（手指离开了）就接管，
      // 后面的惯性（页面这里照样 scrollBy，模拟浏览器没拦住）不许把它打断、也不许让它多走一幕。
      // 「被打断」按自己走真被停下的次数算（glide().stops：滚轮新的一推、手指按下、被别的滚动顶掉）；「走了几段」按新起的段数算
      // （glide().last.t0 换了几回）——惯性那一串里只该走一段。
      // 两遍，都是 16 毫秒一下：一串 27 下（约半秒，轻甩）；同样 27 下后面再拖 160 下 0.5 像素的尾巴（约 3 秒，猛甩：
      // 一段走完了惯性还没来完——工作流机器帧慢碰上过一回——落定以后惯性的尾巴接着来也照样拦，不许推出去一点再走回来）。
      // 不拿拉长间隔来学「拖得久」：手指还在推的那几下隔 90 毫秒以上，本来就算停手（滚轮停手判断 90 毫秒）
      const TAIL = 160;
      for (const tail of [0, TAIL]) {
        const gap = 16;
        await settleAt(page, 3.88);
        const t0 = await page.evaluate(() => performance.now());
        const res = await page.evaluate(async ({ gap, t0, tail }) => {
          const seq = [24, 36, 34, 31, 28, 25, 22, 19, 17, 15, 13, 11, 9.5, 8, 6.5, 5.5, 4.5, 3.6, 2.8, 2.2, 1.6, 1.2, 1, 1, 1, 0.8, 0.6].concat(Array(tail).fill(0.5));
          const z = window.__zero;
          const s0 = z.glide().stops, starts = [];
          let took = 0, firstAt = -1, maxGap = 0, landedAt = -1, prevented = 0, last = performance.now();
          for (let i = 0; i < seq.length; i++) {
            const d = seq[i];
            const ev = new WheelEvent('wheel', { deltaY: d, deltaMode: 0, bubbles: true, cancelable: true });
            window.dispatchEvent(ev);
            if (!ev.defaultPrevented) window.scrollBy(0, d); else prevented++;
            const g = z.glide();
            if (g.glide) { took++; if (firstAt < 0) firstAt = i; }
            if (g.last && g.last.t0 > t0 && !starts.includes(g.last.t0)) starts.push(g.last.t0);
            if (landedAt < 0 && g.last && g.last.t0 > t0 && g.last.landedAt > 0) landedAt = i;
            await new Promise((res) => setTimeout(res, gap));
            const t = performance.now(); maxGap = Math.max(maxGap, t - last); last = t;
          }
          return { took, firstAt, starts, s0, maxGap: Math.round(maxGap), landedAt, prevented };
        }, { gap, t0, tail });
        await page.waitForTimeout(300);
        await idle(page, 20000);
        const s = await st(page);
        // 惯性来完了（0.4 秒没再来；帧慢的机器两帧半）就不再拦：等它放开，最多 4 秒
        const freed = await page.waitForFunction(() => !window.__zero.glide().swallow, null, { timeout: 4000, polling: 40 }).then(() => true, () => false);
        const fin = await page.evaluate(() => { const g = window.__zero.glide(); return { stops: g.stops, t0: g.last ? g.last.t0 : -1, last: g.last, settle: g.settle }; });
        const segs = new Set(res.starts);
        if (fin.t0 > t0) segs.add(fin.t0);
        const stops = fin.stops - res.s0;
        // 拖尾巴那一遍：得真是「落定了惯性还在来」才算测到了
        const ok = near(s.P, 4.88) && stops === 0 && segs.size === 1 && freed && (tail === 0 || res.landedAt >= 0);
        r.each.push({ gap, tail, n: 27 + tail, ok, P: s.P, firstAt: res.firstAt, took: res.took, stops, segments: segs.size, landedAt: res.landedAt, prevented: res.prevented, maxGap: res.maxGap, freed, starts: res.starts.map((x) => Math.round(x - t0)), last: fin.last ? { kind: fin.last.kind, from: fin.last.from, to: fin.last.to, t0: Math.round(fin.last.t0 - t0), ms: Math.round(fin.last.ms) } : null, settle: fin.settle });
      }
      r.ok = r.each.length === 2 && r.each.every((x) => x.ok);
      r.note = r.each.map((x) => `${x.tail ? `拖尾巴（共 ${x.n} 下）` : `轻甩（共 ${x.n} 下）`}：第 ${x.firstAt + 1} 下起接管，走了 ${x.segments} 段、被打断 ${x.stops} 次${x.landedAt >= 0 ? `，第 ${x.landedAt + 1} 下时已落定、后面的惯性照样拦` : x.tail ? '，惯性来完了还没落定（没测到落定以后那一段）' : ''}，拦下 ${x.prevented} 下（最长隔 ${x.maxGap} 毫秒）；落在 ${x.P}${x.freed ? '' : '；惯性来完 4 秒还在拦'}`).join('；');
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  if (ONLY.includes(9)) {
    const r = { name: '电脑：键盘 ↓ / PageUp / End / Home 都走到展示位置', ok: false, each: [] };
    try {
      await settleAt(page, 1.88);
      for (const [key, want] of [['ArrowDown', 2.88], [' ', 3.88], ['PageUp', 2.88], ['End', 7], ['ArrowUp', 5.88], ['Home', 1]]) {
        await page.keyboard.press(key === ' ' ? 'Space' : key);
        await page.waitForTimeout(200);
        await idle(page, 20000);
        const s = await st(page);
        r.each.push({ key, P: s.P, ok: near(s.P, want) });
      }
      r.ok = r.each.every((x) => x.ok);
      r.note = r.each.map((x) => `${x.key === ' ' ? '空格' : x.key}→${x.P}`).join('、');
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  if (ONLY.includes(10)) {
    const r = { name: '电脑：点「进去」以后连滚滚轮 → 照样进栏目页；后退回来就在展示位置', ok: false };
    try {
      await settleAt(page, 4.88);
      if (g2 === 'yes') await page.waitForFunction(() => document.querySelector('.act[data-act="5"]')?.classList.contains('on'), null, { timeout: 20000 });
      const nav = page.waitForURL((u) => new URL(u.href).pathname === '/artifacts/', { timeout: 25000 });
      nav.catch(() => {});
      await page.click('[data-go="5"]', { timeout: 15000 });
      const p0 = await page.evaluate(() => window.__zero.P());
      let moved = 0;
      for (let i = 0; i < 10; i++) {
        await Promise.race([page.mouse.wheel(0, i % 2 ? -120 : 240), page.waitForTimeout(3000)]).catch(() => {});
        await page.waitForTimeout(60);
        const p = await page.evaluate(() => window.__zero?.P?.() ?? null).catch(() => null);
        if (p != null && p0 != null && Math.abs(p - p0) > 0.002) moved++;
      }
      await nav;
      await page.waitForTimeout(800);
      await page.goBack({ waitUntil: 'load' });
      await ready(page).catch(() => {});
      await page.waitForTimeout(1500);
      const s = await page.evaluate(() => ({ P: window.__zero.P(), diving: document.documentElement.hasAttribute('data-diving'), flood: +getComputedStyle(document.querySelector('[data-flood]')).opacity, path: location.pathname }));
      r.back = s; r.moved = moved;
      r.ok = s.path === '/' && near(s.P, 4.88) && !s.diving && s.flood < 0.02 && moved === 0;
      r.note = `进去途中进度动了 ${moved} 回；后退回来 P = ${s.P.toFixed(4)}`;
    } catch (e) { r.note = String(e).split('\n')[0].slice(0, 160); }
    log(r);
  }
  page.errs.length && rows.push({ name: '电脑页控制台', errors: [...new Set(page.errs)] });
  await page.context().close();
}

// ———————— 录屏（Chromium）：滑一下、停手、自己走完 ————————
if (ENGINE === 'chromium' && !process.env.NOVIDEO) {
  const dir = `${out}/录屏`;
  mkdirSync(dir, { recursive: true });
  for (const [kind, name] of [['phone', '390x844'], ['desk', '1440x900']]) {
    const page = await newPage(kind, { recordVideo: { dir, size: kind === 'phone' ? PHONE : { width: 960, height: 600 } } });
    try {
      await open(page, '', '0.6');   // 录屏：分辨率别压太低（看得清字），帧数照这台机器的实际
      await settleAt(page, 2.88);
      await page.waitForTimeout(1200);
      if (kind === 'phone') await swipe(page, 0.3 * 844, { ms: 260 });
      else { await page.mouse.move(720, 450); await page.mouse.wheel(0, 100); }
      await page.waitForTimeout(300);
      await idle(page, 20000);
      await page.waitForTimeout(1500);
      // 再推一下进「开天」：给足约 2 秒
      await settleAt(page, 5.88);
      await page.waitForTimeout(800);
      if (kind === 'phone') await swipe(page, 0.25 * 844, { ms: 240 });
      else await page.mouse.wheel(0, 100);
      await page.waitForTimeout(300);
      await idle(page, 20000);
      await page.waitForTimeout(3000);
    } catch (e) { rows.push({ name: `录屏 ${name}`, note: String(e).slice(0, 160) }); }
    const v = page.video();
    await page.context().close();
    if (v) { try { renameSync(await v.path(), `${dir}/滑一下停手自己走完-${name}.webm`); } catch { /* 留原名 */ } }
  }
}

// ———————— 帧数：自己走的那一段（聚字的那几秒）每秒多少帧 ————————
if (!process.env.NOFPS && gl === 'yes') {
  const page = await newPage(ENGINE === 'chromium' ? 'desk' : 'phone');
  try {
    await page.goto(`${BASE}/${ENGINE === 'chromium' ? '?tier=low' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3 && document.documentElement.dataset.dust, null, { timeout: 240000 });
    await settleAt(page, 1.88);
    const f = await page.evaluate(async () => {
      const z = window.__zero;
      z.to(2.88, 'tick');
      const t0 = performance.now(); let n = 0; const dts = []; let last = t0;
      while (z.gliding().on && performance.now() - t0 < 15000) { await new Promise((r) => requestAnimationFrame(r)); const t = performance.now(); dts.push(t - last); last = t; n++; }
      const ms = performance.now() - t0;
      dts.sort((a, b) => a - b);
      return { frames: n, ms: Math.round(ms), fps: +(n / (ms / 1000)).toFixed(1), p50: Math.round(dts[Math.floor(dts.length / 2)] ?? 0), p95: Math.round(dts[Math.floor(dts.length * 0.95)] ?? 0), tier: z.tier(), dpr: z.dpr(), textDpr: z.textDpr?.() ?? null, cost: z.cost() };
    });
    rows.push({ name: `帧数（${ENGINE}，第二幕 → 第三幕自己走、栏目名聚出来的那 ${f.ms} 毫秒）`, ...f });
    console.log(`帧数：${ENGINE} ${f.fps} 帧/秒（中位 ${f.p50} 毫秒一帧，95% ${f.p95} 毫秒；档位 ${f.tier}，画面 ${f.dpr} 倍、字 ${f.textDpr} 倍）`);
  } catch (e) { rows.push({ name: '帧数', note: String(e).slice(0, 160) }); }
  await page.context().close();
}

await browser.close();
const errs = rows.flatMap((r) => r.errors || []);
writeFileSync(`${out}/v33-${ENGINE}.json`, JSON.stringify({ base: BASE, engine: ENGINE, gl, at: new Date().toISOString(), total: rows.filter((r) => 'ok' in r).length, failed: fails, consoleErrors: errs, rows }, null, 1));
console.log(fails.length ? `✗ 没过 ${fails.length} 项：${fails.join('；')}` : `✓ 全过（${rows.filter((r) => 'ok' in r).length} 项，${ENGINE}${gl === 'yes' ? '' : '，没有 WebGL'}）`);
if (errs.length) console.log('控制台报错：', [...new Set(errs)].slice(0, 6));
void readdirSync;
process.exit(fails.length || errs.length ? 1 : 0);

// 零肉身造物 v3.6 验收（施工单 _ops/零肉身造物/v3.6施工单.md 的「测」）。三部分：
//  passes   第一遍 / 第二遍：每回新开一个浏览器（冷的：显卡程序、字的图集、缓存都是空的）开首页，开场照常放完，
//           从首屏一幕一幕往前划到「开天」= 第一遍；同一页回到首屏，再一幕一幕走一遍 = 第二遍。
//           每一幕从「离手」（手机：手指按下那一刻起；电脑：滚轮那一下）到「放完」（落在展示位置、名字聚清楚）这一段里：
//           一帧（相邻两帧的间隔）的中位数、95 分位、超过 50 毫秒的长帧几个；主线程每帧花多少（rAF 回调）、超过 50 毫秒几帧。
//           第一遍的长帧不许比第二遍多一倍以上（按六幕加起来比；每一幕也列出来）。
//           WebKit：iPhone 13（390×844，手指一划，松手以后照 iOS 惯性接着滚，页面程序一滚惯性就停）；
//           Chromium：1440×900（CPU 压慢 4 倍，滚轮一格）。BEFORE 给了改前的网址：同样量一遍放在旁边比。
//           v3.7：每帧另记这一帧的 P，单数「写字那段」（第 k 幕 P 在 k−1+0.53…k−1+0.872，「开天」6.6…6.975，tune.ts 的 KAISHU）的帧数、长帧、突出的帧。
//  inertia  WebKit iPhone 390×844（Chromium 开触摸也能跑）：第二到第七幕，每一幕「离手」以后脚本学一段 iOS 惯性——
//           每帧 scrollBy，速度从离手那一刻的手速按每毫秒 0.998 衰减，蹭到 1.5 秒或者快停为止，程序滚动也不停（iOS 不认程序滚动的最坏情况）。
//           自己走照样 3 秒左右到位（不过 LIMIT）、中途被打断 0 回、惯性蹭完以后页面和画面都还在展示位置，才算过。
//  fps      ?fps 读数：走完一幕以后右下角那一行「离手 → 到位 几秒 · 打断 几回」跟测出来的对得上。
//  jumps    跳进去的路子也得先热完再走：A 开场还没放完就点「目录」（冷的浏览器）；B 从栏目页按「后退」回来、马上往前划一幕。
//           每样量两回（第二回同一页再来一次）：起步那一刻还剩几样没热、一口气热了几回多少毫秒、走的那一段帧和主线程，
//           走的那一段里不许再热东西（warmLeft 起步以后一直是 0），第一回的长帧、主线程长帧不比第二回多一倍以上（照单子的长帧算；
//           「突出的帧」只列出来不判：没显卡的机器一段只有二三十帧，差两三帧分不出是不是巧合）。每帧的间隔原样存进 json。
//  adapt    ?adapt（照真机一样开头定档）：开场里定完；走的时候（两遍）档位、画面倍数一帧都不变。
// 没有显卡的机器（这台、工作流）WebGL 全靠软件渲染：一帧的长短大半是软件光栅化，画面分辨率越大越慢。
// 所以 passes 默认把画面分辨率压低（PASS_Q，Chromium 默认 ?dpr=0.25、WebKit 默认 ?dpr=0.3）：平常一帧短下来，第一遍现编显卡程序、
// 现做贴图那种一次性的顿才看得出来；主线程那一栏不受分辨率影响。PASS_Q= 空就照这台机器自己猜的档（一帧几百毫秒，全是长帧）。
// 跑法：node scripts/v36-passes.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（passes 同样量一遍比）  ENGINE chromium | webkit
//   ONLY passes,inertia,fps  STRICT=0 只量不判  PASS_Q 画面参数（见上）  CPU Chromium 的 CPU 减速倍数（默认 4）
//   PW_MODULE 本地调试指到别的 playwright
// 结果写进 <输出目录>/v36-<内核>.json 和 v36-<内核>.md；STRICT 下没过就退出码 1。
const pw = await import(process.env.PW_MODULE || 'playwright');
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || 'v36';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'passes,inertia,fps,jumps,adapt').split(',');
const STRICT = process.env.STRICT !== '0';
const LIMIT = 3600;   // 跟 v35-speed.mjs 一样（Song 11-28 23:26 一幕 3 秒左右，上限 3.6 秒）
const CPU = Number(process.env.CPU ?? 4);
const PASS_Q = process.env.PASS_Q ?? (ENGINE === 'webkit' ? '?dpr=0.3' : '?dpr=0.25');
const REST = [1, 1.88, 2.88, 3.88, 4.88, 5.88, 7];
const CLEAR = 0.86;   // 星尘字聚到这里算清楚（跟 v35-speed.mjs 一样）
const LONG = 50;
// v3.7 光书「写字那段」：第 k 幕（2..6）名字在这一幕的 0.53–0.872 写（tune.ts 的 KAISHU.act），「开天」那句话 6.6–6.975、天上五个名字 6.7–6.93
const WRITE = (k) => (k <= 6 ? [k - 1 + 0.53, k - 1 + 0.872] : [6.6, 6.975]);
mkdirSync(out, { recursive: true });

const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), limit: LIMIT, passQ: PASS_Q, cpu: ENGINE === 'chromium' ? CPU : null, strict: STRICT, passes: [], inertia: [], fps: [], jumps: [], adapt: [], fails: [] };
const fail = (msg) => { res.fails.push(msg); console.log(`  ✗ ${msg}`); };
const save = () => writeFileSync(`${out}/v36-${ENGINE}.json`, JSON.stringify(res, null, 1));

const launch = () => (ENGINE === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));

// 页面里装的：每帧的间隔、主线程每帧（rAF 回调）花多少；程序滚动记一笔（iOS 惯性一碰到程序滚动就停）
const INIT = () => {
  const raf = window.requestAnimationFrame.bind(window);
  const F = (window.__fr = { on: false, iv: [], cb: [], last: 0 });
  // 每帧记一下这一帧的 P（v3.7：数「写字那段」的帧用）
  const beat = (t) => { if (F.on) { if (F.last) F.iv.push([t, t - F.last, window.__zero?.P ? window.__zero.P() : -1]); F.last = t; } else F.last = 0; raf(beat); };
  raf(beat);
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); if (F.on) F.cb.push([a, performance.now() - a]); });
  const orig = window.scrollTo.bind(window);
  window.scrollTo = function (...a) { window.__prog = performance.now(); return orig(...a); };
  window.__fOf = (id) => (window.__zero?.f ? window.__zero.f(id) : 0);
};
const SKIP_OPENER = () => { try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ } };

async function newContext(browser, w, h) {
  const phone = w < 600;
  const opts = phone
    ? (ENGINE === 'webkit' ? { ...pw.devices['iPhone 13'], viewport: { width: w, height: h } } : { viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    : { viewport: { width: w, height: h }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(INIT);
  return ctx;
}
async function openPage(ctx, url) {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  if (ENGINE === 'chromium' && CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); }
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 120000 });
  return page;
}
const idle = (page, ms = 30000) => page.waitForFunction(() => { const z = window.__zero; return !z.gliding().on && !z.glide().gesture; }, null, { timeout: ms, polling: 50 });

/** 页面里：从现在起每帧看一眼，第 k 幕落定、名字聚清楚的那一帧算「放完」 */
const WATCH = ({ k, rest, clear, limit }) => new Promise((resolve) => {
  const z = window.__zero;
  const t0 = performance.now();
  const ids = k <= 6 ? [`a${k}`] : ['motto', ...(z.names().mode === 'sky' ? ['s0', 's1', 's2', 's3', 's4'] : [])];
  let landT = -1, clearT = -1;
  const loop = () => {
    const now = performance.now();
    const P = z.P(), gl = z.gliding().on, g = z.glide();
    const landed = !gl && !g.gesture && g.rested != null && Math.abs(g.rested - rest) < 1e-3 && Math.abs(P - rest) < 0.003;
    if (landed && landT < 0) landT = now;
    if (!landed) landT = -1;
    const ok = ids.every((id) => window.__fOf(id) >= clear);
    if (ok && clearT < 0) clearT = now;
    if (!ok) clearT = -1;
    if (landT >= 0 && clearT >= 0) { resolve({ done: now, landT, clearT, P, last: g.last }); return; }
    if (now - t0 > limit) { resolve({ done: -1, landT, clearT, P, last: g.last, rested: g.rested, gliding: gl }); return; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});

/** iPhone 式的一划：手指跟着帧推 dy 像素（ms 毫秒），松手；松手以后照 iOS 的惯性接着滚。
 *  keep = 0：页面程序一滚惯性就停（iPhone 上程序滚动会停掉减速）；keep > 0：程序滚动也不停，蹭满 keep 毫秒或者快停为止（最坏的情况） */
const SWIPE = async ({ dy, ms, keep = 0 }) => {
  const ev = (type) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const t = [{ clientX: 195, clientY: 400, identifier: 1 }];
    Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : t });
    Object.defineProperty(e, 'changedTouches', { value: t });
    return e;
  };
  const raf = () => new Promise((r) => requestAnimationFrame(r));
  const tDown = performance.now();
  document.body.dispatchEvent(ev('touchstart'));
  const t0 = performance.now();
  let moved = 0;
  for (;;) {
    await raf();
    const k = Math.min(1, (performance.now() - t0) / ms);
    const want = Math.round(dy * k);
    if (want !== moved) { window.scrollBy(0, want - moved); moved = want; }
    document.body.dispatchEvent(ev('touchmove'));
    if (k >= 1) break;
  }
  const v0 = dy / ms;
  const tRel = performance.now();
  document.body.dispatchEvent(ev('touchend'));
  const R = 0.998, tau = -1 / Math.log(R);
  let v = v0, last = tRel, stop = 'decay', dist = 0;
  const step = (dt) => { const d = v * tau * (1 - Math.pow(R, dt)); v *= Math.pow(R, dt); dist += d; window.scrollBy(0, d); };
  step(8);
  last = performance.now();
  while (Math.abs(v) > 0.02) {
    await raf();
    if (!keep && (window.__prog || 0) >= tRel) { stop = 'prog'; break; }
    if (keep && performance.now() - tRel > keep) { stop = 'keep'; break; }
    const now = performance.now();
    step(now - last);
    last = now;
  }
  return { tDown, tRel, v0, momMs: Math.round(performance.now() - tRel), momPx: Math.round(dist), stop };
};

const pct = (a, p) => (a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : null);
function frameStats(iv, cb) {
  const d = iv.map((x) => x[1]).sort((a, b) => a - b), c = cb.map((x) => x[1]).sort((a, b) => a - b);
  const med = d.length ? d[d.length >> 1] : 0;
  return {
    n: d.length, p50: pct(d, 0.5), p95: pct(d, 0.95), max: d.length ? +d[d.length - 1].toFixed(1) : null, long: d.filter((x) => x > LONG).length,
    // 没显卡的机器一帧本来就 50–100 毫秒（全是「长帧」）：另数「突出的帧」= 比这一段的中位数多 33 毫秒以上（真机一帧 16.7，就是超过 50 毫秒那种）
    spike: d.filter((x) => x > med + 33.4).length,
    cbP50: pct(c, 0.5), cbP95: pct(c, 0.95), cbMax: c.length ? +c[c.length - 1].toFixed(1) : null, cbLong: c.filter((x) => x > LONG).length,
  };
}

/** 一幕一幕往前走到「开天」：每一幕从离手（手指按下 / 滚轮）到放完那一段的帧 */
async function walk(page, phone, h) {
  const rows = [];
  for (let k = 2; k <= 7; k++) {
    const row = { act: k };
    try {
      await idle(page);
      await page.waitForTimeout(350);
      await page.evaluate(() => { const F = window.__fr; F.iv = []; F.cb = []; F.on = true; });
      const watch = page.evaluate(WATCH, { k, rest: REST[k - 1], clear: CLEAR, limit: 25000 });
      let tIn, tRel;
      if (phone) {
        const g = await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200 });
        tIn = g.tDown; tRel = g.tRel;
      } else {
        await page.evaluate(() => { window.__tWheel = -1; addEventListener('wheel', () => { window.__tWheel = performance.now(); }, { once: true, capture: true }); });
        await page.mouse.wheel(0, 100);
        await page.waitForFunction(() => window.__tWheel > 0, null, { timeout: 10000, polling: 5 });
        tIn = tRel = await page.evaluate(() => window.__tWheel);
      }
      const r = await watch;
      const F = await page.evaluate(() => { const F = window.__fr; F.on = false; return { iv: F.iv, cb: F.cb }; });
      const end = r.done > 0 ? r.done : Infinity;
      const seg = F.iv.filter(([t]) => t >= tIn && t <= end);
      Object.assign(row, frameStats(seg, F.cb.filter(([t]) => t >= tIn && t <= end)));
      // 写字那段：这一帧的 P 落在这一幕写字的那一段里（中文光书写字的时候；英文界面同一段照样数，拿来对照）
      const [w0, w1] = WRITE(k), med = row.p50 ?? 0;
      const wd = seg.filter((x) => x[2] >= w0 && x[2] <= w1).map((x) => x[1]);
      row.w = { n: wd.length, long: wd.filter((x) => x > LONG).length, spike: wd.filter((x) => x > med + 33.4).length, max: wd.length ? +Math.max(...wd).toFixed(1) : null };
      // 每帧原样存进 json：[离手以后几毫秒, 这一帧隔了几毫秒, 这一帧的 P]（看突出的帧落在哪一段）
      row.iv = seg.map(([t, d, p]) => [+(t - tIn).toFixed(1), +d.toFixed(1), +(+p).toFixed(3)]);
      row.ms = r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - tRel) : null;
      row.seenMs = r.done > 0 ? Math.round(r.done - tRel) : null;
      row.P = +(+r.P).toFixed(4);
      if (r.done < 0) row.note = '25 秒内没落到位或者名字没聚清楚';
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); }
    rows.push(row);
    console.log(`    第${k}幕：${row.n ?? '—'} 帧，中位 ${row.p50}、95% ${row.p95}、最长 ${row.max} 毫秒，长帧 ${row.long}；主线程中位 ${row.cbP50}、最长 ${row.cbMax}，主线程长帧 ${row.cbLong}；离手 → 放完 ${row.ms == null ? '—' : (row.ms / 1000).toFixed(2)} 秒；写字那段 ${row.w?.n ?? '—'} 帧、长帧 ${row.w?.long ?? '—'}、突出 ${row.w?.spike ?? '—'}、最长 ${row.w?.max ?? '—'}${row.note ? `（${row.note}）` : ''}`);
  }
  return rows;
}
const sum = (rows, key) => rows.reduce((s, r) => s + (r[key] ?? 0), 0);

async function passRun(label, base, w, h) {
  const phone = w < 600;
  const browser = await launch();   // 每回新开一个浏览器：显卡程序、图集、缓存都是冷的
  const run = { label, base, size: `${w}x${h}`, input: phone ? 'touch' : 'wheel' };
  try {
    const ctx = await newContext(browser, w, h);
    const t0 = Date.now();
    const page = await openPage(ctx, `${base}/${PASS_Q}`);
    if ((await page.evaluate(() => document.documentElement.dataset.gl)) !== 'yes') { run.note = '没有 WebGL，量不了'; return run; }
    // 开场照常放完（不快进）：P 到 1 就是开场放完了
    await page.waitForFunction(() => window.__zero && window.__zero.P() >= 1, null, { timeout: 180000, polling: 100 });
    run.openerMs = Date.now() - t0;
    run.atOpenerEnd = await page.evaluate(() => ({ q: window.__zero.q?.() ?? null, dust: document.documentElement.dataset.dust ?? null, tier: window.__zero.tier?.(), dpr: window.__zero.dpr?.() }));
    // 名字（星尘字）还没搭好就等它（量的是走的那一段，不是开场）
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 120000 }).catch(() => {});
    console.log(`  ${label} ${run.size}：开场放完 ${(run.openerMs / 1000).toFixed(1)} 秒（${JSON.stringify(run.atOpenerEnd.q)}）`);
    console.log('   第一遍');
    run.first = await walk(page, phone, h);
    // 回到首屏（一口气倒回去），歇一下
    await page.evaluate(() => window.__zero.to(1, 'tick'));
    await page.waitForTimeout(200);
    await idle(page, 60000);
    await page.waitForTimeout(1200);
    console.log('   第二遍');
    run.second = await walk(page, phone, h);
    run.after = await page.evaluate(() => ({ q: window.__zero.q?.() ?? null, tier: window.__zero.tier?.(), dpr: window.__zero.dpr?.() }));
    run.errors = [...new Set(page.errs)].slice(0, 5);
    const L1 = sum(run.first, 'long'), L2 = sum(run.second, 'long');
    const C1 = sum(run.first, 'cbLong'), C2 = sum(run.second, 'cbLong');
    run.long = [L1, L2];
    run.cbLong = [C1, C2];
    run.spike = [sum(run.first, 'spike'), sum(run.second, 'spike')];
    run.worst = [Math.max(...run.first.map((r) => r.long ?? 0)), Math.max(...run.second.map((r) => r.long ?? 0))];
    run.slowest = [Math.max(...run.first.map((r) => r.ms ?? 0)), Math.max(...run.second.map((r) => r.ms ?? 0))];
    run.wLong = [run.first.reduce((s, r) => s + (r.w?.long ?? 0), 0), run.second.reduce((s, r) => s + (r.w?.long ?? 0), 0)];
    run.wSpike = [run.first.reduce((s, r) => s + (r.w?.spike ?? 0), 0), run.second.reduce((s, r) => s + (r.w?.spike ?? 0), 0)];
    // 第一遍的长帧不许比第二遍多一倍以上（六幕加起来；主线程那一栏一样）
    run.ok = L1 <= 2 * L2 && C1 <= 2 * C2 && run.first.every((r) => r.ms != null) && run.second.every((r) => r.ms != null);
    console.log(`  ${run.ok ? '✓' : '✗'} ${label} ${run.size}：长帧 第一遍 ${L1}、第二遍 ${L2}；突出的帧 ${run.spike[0]}、${run.spike[1]}；主线程长帧 ${C1}、${C2}；最慢一幕的长帧 ${run.worst[0]}、${run.worst[1]}；写字那段长帧 ${run.wLong[0]}、${run.wLong[1]}，突出 ${run.wSpike[0]}、${run.wSpike[1]}`);
  } catch (e) { run.note = String(e).split('\n')[0].slice(0, 200); run.ok = false; console.log(`  ✗ ${label}：${run.note}`); }
  await browser.close();
  return run;
}

// ———————— passes ————————
if (ONLY.includes('passes')) {
  const sizes = ENGINE === 'webkit' ? [[390, 844]] : [[1440, 900]];
  for (const [w, h] of (process.env.SIZES ? process.env.SIZES.split(',').map((s) => s.split('x').map(Number)) : sizes)) {
    const run = await passRun('这一版', BASE, w, h);
    res.passes.push(run);
    if (STRICT && run.ok === false) fail(`第一遍 / 第二遍 ${run.size}：${run.note ?? `长帧 ${run.long?.join(' / ')}，主线程长帧 ${run.cbLong?.join(' / ')}`}`);
    save();
    if (BEFORE) { res.passes.push(await passRun('改前', BEFORE, w, h)); save(); }
  }
}

// ———————— inertia：每一幕离手以后惯性照蹭 1.5 秒（程序滚动也不停）————————
if (ONLY.includes('inertia')) {
  const [w, h] = [390, 844];
  const browser = await launch();
  const ctx = await newContext(browser, w, h);
  await ctx.addInitScript(SKIP_OPENER);
  const page = await openPage(ctx, `${BASE}/?tier=low&dpr=0.3`);
  try {
    await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3 && window.__zero.P() >= 1, null, { timeout: 180000 });
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 120000 }).catch(() => {});
    for (const k of [2, 3, 4, 5, 6, 7]) {
      const cell = { size: `${w}x${h}`, act: k };
      try {
        await page.evaluate((p) => window.__zero.to(p, 'tick'), REST[k - 2]);
        await page.waitForTimeout(150);
        await idle(page);
        if (k - 1 >= 2) await page.waitForFunction((id) => window.__fOf(id) >= 0.98, `a${k - 1}`, { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(400);
        const s0 = await page.evaluate(() => window.__zero.glide().stops);
        const watch = page.evaluate(WATCH, { k, rest: REST[k - 1], clear: CLEAR, limit: 20000 });
        const g = await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200, keep: 1500 });
        const r = await watch;
        await page.waitForTimeout(Math.max(0, 1700 - (r.done > 0 ? r.done - g.tRel : 0)));
        await page.waitForTimeout(400);
        const after = await page.evaluate(() => {
          const z = window.__zero, gd = z.glide();
          return { P: z.P(), y: scrollY, want: gd.at >= 0 ? Math.round(gd.restU[gd.at] * document.querySelector('[data-stage]').clientHeight) : null, at: gd.at, stops: gd.stops, gliding: z.gliding().on, walk: z.fps?.()?.walk ?? null };
        });
        cell.ms = r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - g.tRel) : null;
        cell.seenMs = r.done > 0 ? Math.round(r.done - g.tRel) : null;
        cell.startMs = r.last ? Math.round(r.last.t0 - g.tRel) : null;
        cell.glideMs = r.last ? Math.round(r.last.ms) : null;
        cell.momMs = g.momMs; cell.momPx = g.momPx;
        cell.stops = after.stops - s0;
        cell.after = { P: +after.P.toFixed(4), at: after.at, dy: after.want == null ? null : after.y - after.want, gliding: after.gliding };
        cell.walk = after.walk;
        cell.ok = cell.ms != null && cell.ms <= LIMIT && cell.stops === 0 && Math.abs(after.P - REST[k - 1]) < 0.003 && after.at === k - 1 && !after.gliding;
        if (STRICT && !cell.ok) fail(`惯性照蹭 1.5 秒 第${k}幕：${cell.ms == null ? '没放完' : `${(cell.ms / 1000).toFixed(2)} 秒`}，打断 ${cell.stops} 回，蹭完以后 P ${cell.after.P}、在第 ${after.at + 1} 个展示位置`);
        console.log(`${cell.ok ? '✓' : '✗'} 惯性照蹭 第${k}幕：离手 → 放完 ${cell.ms == null ? '—' : (cell.ms / 1000).toFixed(2)} 秒（${cell.startMs} 毫秒起步、走 ${cell.glideMs} 毫秒；惯性蹭了 ${(g.momMs / 1000).toFixed(2)} 秒、${g.momPx} 像素），打断 ${cell.stops} 回，蹭完以后 P ${cell.after.P}、页面差 ${cell.after.dy} 像素；读数 ${JSON.stringify(cell.walk)}`);
      } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`惯性第${k}幕：${cell.note}`); }
      res.inertia.push(cell);
      save();
    }
    if (page.errs.length && STRICT) fail(`惯性那一页控制台报错：${page.errs[0]}`);
  } catch (e) { fail(`惯性：${String(e).split('\n')[0].slice(0, 200)}`); }
  await browser.close();
}

// ———————— fps：?fps 读数多出来的那一行 ————————
if (ONLY.includes('fps')) {
  const phone = ENGINE === 'webkit';
  const [w, h] = phone ? [390, 844] : [1440, 900];
  const browser = await launch();
  const ctx = await newContext(browser, w, h);
  await ctx.addInitScript(SKIP_OPENER);
  const page = await openPage(ctx, `${BASE}/?fps&tier=low&dpr=0.3`);
  const cell = { size: `${w}x${h}`, input: phone ? 'touch' : 'wheel' };
  try {
    await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3 && window.__zero.P() >= 1, null, { timeout: 180000 });
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.__zero.to(2.88, 'tick'));
    await page.waitForTimeout(150);
    await idle(page);
    await page.waitForTimeout(500);
    const watch = page.evaluate(WATCH, { k: 4, rest: REST[3], clear: CLEAR, limit: 20000 });
    let tRel;
    if (phone) tRel = (await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200 })).tRel;
    else {
      await page.mouse.move(w / 2, h / 2);
      await page.evaluate(() => { window.__tWheel = -1; addEventListener('wheel', () => { window.__tWheel = performance.now(); }, { once: true, capture: true }); });
      await page.mouse.wheel(0, 100);
      await page.waitForFunction(() => window.__tWheel > 0, null, { timeout: 10000, polling: 5 });
      tRel = await page.evaluate(() => window.__tWheel);
    }
    const r = await watch;
    await page.waitForTimeout(700);
    const got = await page.evaluate(() => ({ text: [...document.body.children].find((e) => e.style && e.style.position === 'fixed' && /fps/.test(e.textContent || ''))?.textContent ?? null, walk: window.__zero.fps?.()?.walk ?? null }));
    cell.text = got.text;
    cell.walk = got.walk;
    cell.landMs = r.landT > 0 ? Math.round(r.landT - tRel) : null;
    // 读数的「到位」按落定那一帧算：跟测试看到落定的那一帧差不过两帧
    cell.ok = !!got.text && /离手/.test(got.text) && !!got.walk && got.walk.stops === 0 && cell.landMs != null && Math.abs(got.walk.ms - cell.landMs) <= 250;
    if (STRICT && !cell.ok) fail(`?fps 读数：${got.text ? got.text.replace(/\n/g, ' ｜ ') : '没找到右下角那一块'}（测出来落定 ${cell.landMs} 毫秒）`);
    console.log(`${cell.ok ? '✓' : '✗'} ?fps 读数：${(got.text || '').replace(/\n/g, ' ｜ ')}（测出来离手 → 落定 ${cell.landMs} 毫秒）`);
    await page.screenshot({ path: `${out}/fps-${ENGINE}.png` }).catch(() => {});
  } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`?fps：${cell.note}`); }
  res.fps.push(cell);
  save();
  await browser.close();
}

// ———————— jumps：跳进去的路子（开场没放完点「目录」；从栏目页后退回来马上划）————————
/** 量一段：从 start() 那一刻起到第 k 幕落定（这两条路子上字可能还没搭好，只看落定）；走的那一段里每帧看 warmLeft（起步以后不许再热东西） */
async function jumpSeg(page, k, start) {
  await page.evaluate(() => { const F = window.__fr; F.iv = []; F.cb = []; F.on = true; window.__wl = []; window.__wlOn = true; const z = window.__zero; const loop = () => { if (!window.__wlOn) return; const q = z.q?.(); if (q && z.gliding().on) window.__wl.push(q.warmLeft); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  const q0 = await page.evaluate(() => window.__zero.q?.() ?? null);
  const watch = page.evaluate(WATCH, { k, rest: REST[k - 1], clear: 0, limit: 30000 });
  const tIn = await start();
  const r = await watch;
  const F = await page.evaluate(() => { window.__wlOn = false; const F = window.__fr; F.on = false; return { iv: F.iv, cb: F.cb, wl: window.__wl }; });
  const q1 = await page.evaluate(() => window.__zero.q?.() ?? null);
  const end = r.done > 0 ? r.done : Infinity;
  // 起步前一口气热的那一帧（设计上就顿在那儿：还没动）单算，不算进走的那一段：从热完那一刻之后的下一帧起
  const flushed = (q1?.flushes ?? 0) > (q0?.flushes ?? 0) && q1.flushAt >= tIn;
  const from = flushed ? q1.flushAt : tIn;
  const iv = F.iv.filter(([t]) => t >= from && t <= end), cb = F.cb.filter(([t]) => t >= tIn && t <= end);
  if (flushed && iv.length) iv.shift();   // 跨过热身那一帧的那个间隔
  const cbFlush = flushed ? cb.reduce((m, x) => Math.max(m, x[1]), 0) : null;
  const cbRun = flushed ? cb.filter(([t]) => t > q1.flushAt) : cb;
  return {
    ...frameStats(iv, cbRun),
    iv: iv.map((x) => Math.round(x[1])),
    flushFrameMs: cbFlush != null ? +cbFlush.toFixed(1) : null,
    ms: r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - tIn) : null,
    warmLeftAtStart: q0?.warmLeft ?? null, warmWhileGliding: Math.max(0, ...F.wl), flushes: (q1?.flushes ?? 0) - (q0?.flushes ?? 0), flushMs: +((q1?.flushMs ?? 0) - (q0?.flushMs ?? 0)).toFixed(1),
  };
}
if (ONLY.includes('jumps')) {
  const phone = ENGINE === 'webkit';
  const [w, h] = phone ? [390, 844] : [1440, 900];
  const tap = async (page, sel) => { if (phone) await page.tap(sel); else await page.click(sel); };
  const clickT = async (page, sel) => {
    await page.evaluate(() => { window.__tClick = -1; addEventListener('click', () => { window.__tClick = performance.now(); }, { once: true, capture: true }); });
    await tap(page, sel);
    await page.waitForFunction(() => window.__tClick > 0, null, { timeout: 10000, polling: 5 });
    return page.evaluate(() => window.__tClick);
  };
  const push = async (page) => {
    if (phone) return (await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200 })).tDown;
    await page.mouse.move(w / 2, h / 2);
    await page.evaluate(() => { window.__tWheel = -1; addEventListener('wheel', () => { window.__tWheel = performance.now(); }, { once: true, capture: true }); });
    await page.mouse.wheel(0, 100);
    await page.waitForFunction(() => window.__tWheel > 0, null, { timeout: 10000, polling: 5 });
    return page.evaluate(() => window.__tWheel);
  };
  // A：开场还没放完就点「目录」
  {
    const cell = { what: '开场没放完点「目录」', size: `${w}x${h}` };
    const browser = await launch();
    try {
      const ctx = await newContext(browser, w, h);
      const page = await openPage(ctx, `${BASE}/${PASS_Q}`);
      await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 2, null, { timeout: 120000 });
      await page.waitForTimeout(500);
      cell.first = await jumpSeg(page, 7, () => clickT(page, '[data-index]'));
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__zero.to(1, 'tick'));
      await page.waitForTimeout(200);
      await idle(page, 60000);
      await page.waitForTimeout(1200);
      cell.second = await jumpSeg(page, 7, () => clickT(page, '[data-index]'));
      cell.errors = [...new Set(page.errs)].slice(0, 3);
    } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); }
    await browser.close();
    res.jumps.push(cell);
    save();
  }
  // B：从栏目页按「后退」回来（不走整页缓存：挂一个 unload，浏览器就不把首页整页存着；回来是重新载入、直接摆在离开时那一幕），马上往前划一幕
  {
    const cell = { what: '从栏目页后退回来、马上往前划', size: `${w}x${h}` };
    const browser = await launch();
    try {
      const ctx = await newContext(browser, w, h);
      await ctx.addInitScript(SKIP_OPENER);
      await ctx.addInitScript(() => { addEventListener('unload', () => {}); });
      const page = await openPage(ctx, `${BASE}/${PASS_Q}`);
      await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3 && window.__zero.P() >= 1, null, { timeout: 120000 });
      await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 120000 }).catch(() => {});
      await page.evaluate(() => window.__zero.to(2.88, 'tick'));
      await page.waitForTimeout(200);
      await idle(page);
      await page.waitForTimeout(600);
      // 「进去」第三幕（赛博杂货铺，在新家）
      await Promise.all([page.waitForURL(/zahuopu/, { timeout: 60000 }), page.evaluate(() => window.__zero.go(3))]);
      await page.waitForTimeout(800);
      await page.goBack({ waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => window.__zero && window.__zero.frames && window.__zero.frames() >= 1, null, { timeout: 120000 });
      cell.restored = await page.evaluate(() => ({ P: window.__zero.P(), nav: performance.getEntriesByType('navigation')[0]?.type ?? null, q: window.__zero.q?.() ?? null }));
      cell.first = await jumpSeg(page, 4, () => push(page));
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__zero.to(2.88, 'tick'));
      await page.waitForTimeout(200);
      await idle(page, 60000);
      await page.waitForTimeout(1200);
      cell.second = await jumpSeg(page, 4, () => push(page));
      cell.errors = [...new Set(page.errs)].slice(0, 3);
    } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); }
    await browser.close();
    res.jumps.push(cell);
    save();
  }
  for (const c of res.jumps) {
    const a = c.first, b = c.second;
    c.ok = !!a && !!b && a.ms != null && a.ms <= LIMIT && a.warmWhileGliding === 0 && (a.long ?? 0) <= 2 * (b.long ?? 0) && (a.cbLong ?? 0) <= 2 * (b.cbLong ?? 0);
    if (STRICT && !c.ok) fail(`${c.what}：${c.note ?? `第一回 ${a?.ms} 毫秒，走的时候还剩 ${a?.warmWhileGliding} 样没热，长帧 ${a?.long} / 第二回 ${b?.long}，主线程长帧 ${a?.cbLong} / ${b?.cbLong}`}`);
    console.log(`${c.ok ? '✓' : '✗'} ${c.what}：${c.note ?? `第一回 起步时还剩 ${a.warmLeftAtStart} 样没热、一口气热了 ${a.flushes} 回 ${a.flushMs} 毫秒，离手 → 落定 ${(a.ms / 1000).toFixed(2)} 秒，帧中位 ${a.p50}、最长 ${a.max}、长帧 ${a.long}、突出 ${a.spike}，主线程最长 ${a.cbMax}；第二回 ${(b.ms / 1000).toFixed(2)} 秒，帧中位 ${b.p50}、最长 ${b.max}、长帧 ${b.long}、突出 ${b.spike}，主线程最长 ${b.cbMax}`}${c.restored ? `（回来时 P ${c.restored.P}，${c.restored.nav}）` : ''}`);
  }
  save();
}

// ———————— adapt：?adapt 照真机一样开头定档；走的时候一帧都不换 ————————
if (ONLY.includes('adapt')) {
  const phone = ENGINE === 'webkit';
  const [w, h] = phone ? [390, 844] : [1440, 900];
  const cell = { size: `${w}x${h}` };
  const browser = await launch();
  try {
    const ctx = await newContext(browser, w, h);
    await ctx.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.__tl = [];
      const b = (t) => { const z = window.__zero; if (z && z.tier && window.__tlOn) window.__tl.push(`${z.tier()}@${(+z.dpr()).toFixed(3)}`); raf(b); };
      raf(b);
    });
    const t0 = Date.now();
    const page = await openPage(ctx, `${BASE}/?adapt`);
    await page.waitForFunction(() => window.__zero && window.__zero.q && window.__zero.q()?.decided, null, { timeout: 180000, polling: 100 });
    cell.decidedAfterMs = Date.now() - t0;
    cell.q = await page.evaluate(() => window.__zero.q());
    cell.P = await page.evaluate(() => window.__zero.P());
    await page.waitForFunction(() => window.__zero.P() >= 1, null, { timeout: 120000 });
    await page.evaluate(() => { window.__tlOn = true; window.__tl = []; });
    for (const pass of [1, 2]) {
      for (const p of [1.88, 2.88, 3.88, 4.88, 5.88, 7]) {
        await page.evaluate((p) => window.__zero.to(p, 'tick'), p);
        await page.waitForTimeout(150);
        await idle(page, 60000);
      }
      if (pass === 1) { await page.evaluate(() => window.__zero.to(1, 'tick')); await page.waitForTimeout(150); await idle(page, 60000); }
    }
    const tl = await page.evaluate(() => { window.__tlOn = false; return window.__tl; });
    cell.during = [...new Set(tl)];
    cell.frames = tl.length;
    cell.ok = cell.q.decided && cell.q.cost != null && cell.during.length === 1;
    if (STRICT && !cell.ok) fail(`?adapt 定档：${JSON.stringify(cell.q.log)}；走的时候档位、画面倍数 ${cell.during.join(' → ')}`);
    console.log(`${cell.ok ? '✓' : '✗'} ?adapt：开场 ${(cell.decidedAfterMs / 1000).toFixed(1)} 秒定完（P ${(+cell.P).toFixed(2)}），${JSON.stringify(cell.q.log)}；走两遍 ${cell.frames} 帧，档位、画面倍数 ${cell.during.join(' → ')}`);
  } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`?adapt：${cell.note}`); }
  await browser.close();
  res.adapt.push(cell);
  save();
}

// —— 表 ——
const md = [];
const s2 = (ms) => (ms == null ? '—' : (ms / 1000).toFixed(2));
md.push(`# v3.6 验收（${ENGINE}，${BASE}，${res.at}）`, '');
if (res.passes.length) {
  md.push(`第一遍 / 第二遍（画面参数 \`${PASS_Q || '无'}\`${ENGINE === 'chromium' ? `，CPU 压慢 ${CPU} 倍` : ''}；每一幕从离手到放完那一段；长帧 = 两帧隔了 ${LONG} 毫秒以上）`, '');
  for (const run of res.passes) {
    md.push(`## ${run.label} ${run.size}（${run.input === 'touch' ? '手指一划' : '滚轮一格'}）`, '');
    if (run.note && !run.first) { md.push(run.note, ''); continue; }
    md.push(`开场放完 ${((run.openerMs ?? 0) / 1000).toFixed(1)} 秒；那一刻：${JSON.stringify(run.atOpenerEnd?.q ?? null)}，档位 ${run.atOpenerEnd?.tier}、画面 ${run.atOpenerEnd?.dpr} 倍`, '');
    md.push('| 幕 | 帧数 一/二 | 中位 一/二 | 95% 一/二 | 最长 一/二 | 长帧 一/二 | 突出 一/二 | 主线程中位 一/二 | 主线程最长 一/二 | 主线程长帧 一/二 | 离手→放完 一/二（秒） | 写字那段 帧数 一/二 | 写字那段 长帧 一/二 | 写字那段 突出 一/二 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (let i = 0; i < 6; i++) {
      const a = run.first?.[i] ?? {}, b = run.second?.[i] ?? {};
      md.push(`| 第${i + 2}幕 | ${a.n ?? '—'} / ${b.n ?? '—'} | ${a.p50} / ${b.p50} | ${a.p95} / ${b.p95} | ${a.max} / ${b.max} | ${a.long} / ${b.long} | ${a.spike} / ${b.spike} | ${a.cbP50} / ${b.cbP50} | ${a.cbMax} / ${b.cbMax} | ${a.cbLong} / ${b.cbLong} | ${s2(a.ms)} / ${s2(b.ms)} | ${a.w?.n ?? '—'} / ${b.w?.n ?? '—'} | ${a.w?.long ?? '—'} / ${b.w?.long ?? '—'} | ${a.w?.spike ?? '—'} / ${b.w?.spike ?? '—'} |`);
    }
    md.push('', `六幕加起来长帧：第一遍 ${run.long?.[0]}、第二遍 ${run.long?.[1]}；突出的帧（比中位多 33 毫秒以上）${run.spike?.[0]}、${run.spike?.[1]}；主线程长帧 ${run.cbLong?.[0]}、${run.cbLong?.[1]}；最慢一幕的长帧 ${run.worst?.[0]}、${run.worst?.[1]}${run.ok === false ? '（✗）' : ''}；写字那段（第 k 幕 P 在 k−1+0.53…k−1+0.872，「开天」6.6…6.975）长帧 ${run.wLong?.[0]}、${run.wLong?.[1]}，突出 ${run.wSpike?.[0]}、${run.wSpike?.[1]}`, '');
  }
}
if (res.inertia.length) {
  md.push('惯性照蹭（390×844：离手以后每帧 scrollBy，速度按每毫秒 0.998 衰减，蹭到 1.5 秒或者快停，程序滚动也不停）', '');
  md.push('| 幕 | 离手→放完（秒） | 起步（毫秒） | 走多久（毫秒） | 惯性蹭了（秒 / 像素） | 打断 | 蹭完以后 P | 页面差（像素） | 读数 |', '|---|---|---|---|---|---|---|---|---|');
  for (const c of res.inertia) md.push(`| 第${c.act}幕 | ${s2(c.ms)}${c.ok === false ? ' ✗' : ''} | ${c.startMs ?? '—'} | ${c.glideMs ?? '—'} | ${s2(c.momMs)} / ${c.momPx ?? '—'} | ${c.stops ?? '—'} | ${c.after?.P ?? '—'} | ${c.after?.dy ?? '—'} | ${c.walk ? `${s2(c.walk.ms)} 秒 · 打断 ${c.walk.stops}` : '—'} |`);
  md.push('');
}
if (res.jumps.length) {
  md.push('跳进去的路子（第一回 / 第二回；从点下去、划下去到落定那一段；起步前一口气热的那一帧单算）', '', '| 路子 | 起步时还剩几样没热 | 一口气热 | 离手→落定（秒） | 帧中位 | 最长 | 长帧 | 突出 | 主线程最长 | 主线程长帧 | 走的时候还在热 |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const c of res.jumps) {
    if (!c.first) { md.push(`| ${c.what} | ${c.note ?? '—'} | | | | | | | | |`); continue; }
    const a = c.first, b = c.second ?? {};
    md.push(`| ${c.what}${c.ok === false ? ' ✗' : ''} | ${a.warmLeftAtStart} / ${b.warmLeftAtStart} | ${a.flushes} 回 ${a.flushMs} 毫秒 / ${b.flushes} 回 | ${s2(a.ms)} / ${s2(b.ms)} | ${a.p50} / ${b.p50} | ${a.max} / ${b.max} | ${a.long} / ${b.long} | ${a.spike} / ${b.spike} | ${a.cbMax} / ${b.cbMax} | ${a.cbLong} / ${b.cbLong} | ${a.warmWhileGliding} / ${b.warmWhileGliding} |`);
  }
  md.push('');
}
if (res.adapt.length) for (const c of res.adapt) md.push(`?adapt 开头定档（${c.size}）：${c.note ?? `开场 ${((c.decidedAfterMs ?? 0) / 1000).toFixed(1)} 秒定完，${JSON.stringify(c.q?.log)}；走两遍 ${c.frames} 帧，档位、画面倍数 ${c.during?.join(' → ')}`}${c.ok === false ? ' ✗' : ''}`, '');
if (res.fps.length) for (const c of res.fps) md.push(`?fps 读数（${c.size}，${c.input === 'touch' ? '手指一划' : '滚轮一格'}，第三幕 → 第四幕）：${(c.text || '没找到').replace(/\n/g, ' ｜ ')}；测出来离手 → 落定 ${c.landMs} 毫秒${c.ok === false ? ' ✗' : ''}`, '');
md.push(res.fails.length ? `没过 ${res.fails.length} 条：${res.fails.join('；')}` : (STRICT ? '全过' : '（只量不判）'));
writeFileSync(`${out}/v36-${ENGINE}.md`, md.join('\n') + '\n');
res.ok = res.fails.length === 0;
save();
console.log(md.join('\n'));
process.exit(STRICT && !res.ok ? 1 : 0);

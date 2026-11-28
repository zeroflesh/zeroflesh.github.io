// 零肉身造物 v3.5 测速（施工单 _ops/零肉身造物/v3.5施工单.md 的「测」）。三部分：
//  speed   四个手机竖屏（390×844、360×780、430×932、390×664，开触摸）+ 电脑 1440×900（滚轮）：第二到第七幕每一幕「离手 → 放完」多少毫秒。
//          从上一幕的展示位置往前划一下——手机：手指 200 毫秒推 0.35 屏，松手以后照 iOS 的惯性接着滚（每毫秒速度乘 0.998，
//          低于 0.02 像素/毫秒算停；页面自己一滚就停：iPhone 上程序滚动会停掉惯性）；电脑：滚轮一格。
//          「放完」= 这一幕落在展示位置、造物成形，名字聚成清楚的字（星尘字聚到 ≥ 0.86：碎块全并进字、每个字都亮了）；
//          第七幕「开天」：落在 7，那句话、天上五个名字（挂在天上的版面；矮屏退路 B 没有）都聚清楚。
//          另加两下：首屏点「目录」一路快进到「开天」；第二幕点刻度跳到第六幕。一格超过 3 秒就算不过（STRICT=0 只量不判，量改前用）。
//          再加最坏的情况（390×844 第三幕、开天）：iOS 不认程序滚动、松手以后惯性照蹭 1.5 秒——照样 3 秒内落定、自己走中途不被打断、
//          惯性蹭完以后页面还停在展示位置（画面不动）。
//  frames  Chromium、CPU 4 倍减速、手机 390×844 三倍屏、档位自己猜（跟真机一样不定死）：新开页面头一回从第二幕一幕一幕自己走到「开天」，
//          帧间隔的中位数、95 分位、超过 50 毫秒的长帧几个；主线程每帧花多少（rAF 回调）、主线程长帧出在哪一幕。
//          BASELINE 给了 v3.2 的网址（老家分支 zero-v3-2 构建出来的）：同样的手机、同样减速，v3.2 用真触摸手滑过同样几幕，同样量一遍比。
//  shots   同一刻（第四幕展示位置、时钟停在 5 秒）390×844 三倍屏的截图，按真 iPhone 的档位（mid）：这一版、BASELINE（v3.2）、
//          BEFORE（改前）各一张，再加改前自动降档降到底（画面 1.02 倍）那一张；量门和造物那一块的清楚程度（拉普拉斯方差，越大越清楚）。
// 没有显卡的机器（这台、工作流）WebGL 全靠软件渲染，一帧一两百毫秒，帧数只能比相对的轻重；「离手 → 放完」按真实时间走，跟帧快慢无关。
// 跑法：node scripts/v35-speed.mjs <输出目录>
//   BASE 网站根（默认线上）  ENGINE chromium | webkit（speed、shots 两个内核都跑；frames 只 Chromium）
//   ONLY speed,frames,shots   SIZES 390x844,1440x900（只跑这几个尺寸）   ACTS 2,3,7（只跑这几幕）
//   BASELINE v3.2 的网址（frames、shots 比它）   BEFORE 改前的网址（shots 比它）   STRICT=0 只量不判
//   PW_MODULE 本地调试指到别的 playwright
// 结果写进 <输出目录>/v35-<内核>.json 和 v35-<内核>.md（整张表）；STRICT 下有一格超过 3 秒、或者没落到位，退出码 1。
const pw = await import(process.env.PW_MODULE || 'playwright');
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || 'v35-speed';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'speed,frames,shots').split(',');
const STRICT = process.env.STRICT !== '0';
const LIMIT = 3600;   // Song 11-28 23:26 要一幕 3 秒左右（tune.ts actMs 3000），上限跟着放到 3.6 秒；v3.5 是 3000
const BASELINE = (process.env.BASELINE || '').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const REST = [1, 1.88, 2.88, 3.88, 4.88, 5.88, 7];
const ALL_SIZES = [[390, 844], [360, 780], [430, 932], [390, 664], [1440, 900]];
const SIZES = process.env.SIZES ? process.env.SIZES.split(',').map((s) => s.split('x').map(Number)) : ALL_SIZES;
const ACTS = process.env.ACTS ? process.env.ACTS.split(',').map(Number) : [2, 3, 4, 5, 6, 7];
// 量手感的时候画面分辨率压低（没显卡的机器上帧快一点，「放完」那一帧看得准一点；时长按真实时间走，跟分辨率无关）
const LOWRES = process.env.LOWRES ?? '0.3';
const CLEAR = 0.86;   // 星尘字聚到这里：碎块全并进字（glsl.ts 的 DUST_CHIP：merge 到 g0 + 0.17 ≤ 0.85）、每个字都亮了（TEXT_VERT：g0 + 0.16 ≤ 0.84）
mkdirSync(out, { recursive: true });

const res = { engine: ENGINE, base: BASE, at: new Date().toISOString(), limit: LIMIT, strict: STRICT, speed: [], extra: [], frames: [], shots: [], fails: [] };
const fail = (msg) => { res.fails.push(msg); console.log(`  ✗ ${msg}`); };
const save = () => writeFileSync(`${out}/v35-${ENGINE}.json`, JSON.stringify(res, null, 1));

const LAUNCH = {
  chromium: () => pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  webkit: () => pw.webkit.launch(),
};
const browser = await LAUNCH[ENGINE]();

// 页面里装的：程序滚动记一笔（iOS 惯性一碰到程序滚动就停）、量「放完」的看守、iOS 式的手指和惯性
const INIT = () => {
  try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ }
  const orig = window.scrollTo.bind(window);
  window.scrollTo = function (...a) { window.__prog = performance.now(); return orig(...a); };
  window.__fOf = (id) => {
    const z = window.__zero;
    if (z.f) return z.f(id);
    const d = z.dust();
    return d && d.f ? d.f[id] ?? 0 : 0;
  };
};

async function newPage(w, h, extra = {}) {
  const phone = w < 600;
  const opts = phone
    ? (ENGINE === 'webkit' ? { ...pw.devices['iPhone 13'], viewport: { width: w, height: h } } : { viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    : { viewport: { width: w, height: h }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...opts, ...extra });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  page.cdp = ENGINE === 'chromium' ? await ctx.newCDPSession(page) : null;
  return page;
}
async function ready(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 120000 });
  const gl = await page.evaluate(() => document.documentElement.dataset.gl);
  await page.waitForFunction(() => window.__zero, null, { timeout: 120000 });
  if (gl === 'yes') {
    await page.waitForFunction(() => window.__zero.frames() >= 3, null, { timeout: 300000 });
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 300000 }).catch(() => {});
    await page.waitForFunction(() => window.__zero.P() >= 1, null, { timeout: 60000 }).catch(() => {});
  }
  return gl;
}
const idle = (page, ms = 30000) => page.waitForFunction(() => { const z = window.__zero; return !z.gliding().on && !z.glide().gesture; }, null, { timeout: ms, polling: 50 });
/** 停在第 k 幕的展示位置、名字聚好（干干净净地从这里起） */
async function restAt(page, k) {
  await page.evaluate((p) => window.__zero.to(p, 'tick'), REST[k - 1]);
  await page.waitForTimeout(150);
  await idle(page);
  if (k >= 2 && k <= 6) await page.waitForFunction((id) => window.__fOf(id) >= 0.98, `a${k}`, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(400);
}

/** 页面里：从现在起每帧看一眼，第 k 幕落定、造物成形、名字聚清楚的那一帧算「放完」 */
const WATCH = ({ k, rest, clear, limit }) => new Promise((resolve) => {
  const z = window.__zero;
  const t0 = performance.now();
  const ids = k <= 6 ? [`a${k}`] : ['motto', ...(z.names().mode === 'sky' ? ['s0', 's1', 's2', 's3', 's4'] : [])];
  let landT = -1, clearT = -1, glideT0 = -1;
  const loop = () => {
    const now = performance.now();
    const P = z.P(), gl = z.gliding().on, g = z.glide();
    if (gl && glideT0 < 0) glideT0 = now;
    const landed = !gl && !g.gesture && g.rested != null && Math.abs(g.rested - rest) < 1e-3 && Math.abs(P - rest) < 0.003;
    if (landed && landT < 0) landT = now;
    if (!landed) landT = -1;
    const fs = ids.map((id) => window.__fOf(id));
    const ok = fs.every((f) => f >= clear);
    if (ok && clearT < 0) clearT = now;
    if (!ok) clearT = -1;
    if (landT >= 0 && clearT >= 0) { resolve({ done: now, landT, clearT, glideT0, P, last: g.last, ids, fs }); return; }
    if (now - t0 > limit) { resolve({ done: -1, landT, clearT, glideT0, P, last: g.last, ids, fs, rested: g.rested, gliding: gl }); return; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});

/** iPhone 式的一划：手指跟着帧推 dy 像素（ms 毫秒），松手；松手以后照 iOS 的惯性接着滚，页面自己滚一下（程序滚动）惯性就停 */
const SWIPE = async ({ dy, ms, keep = 0 }) => {
  const ev = (type) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const t = [{ clientX: 195, clientY: 400, identifier: 1 }];
    Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : t });
    Object.defineProperty(e, 'changedTouches', { value: t });
    return e;
  };
  const raf = () => new Promise((r) => requestAnimationFrame(r));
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
  // 惯性：每毫秒乘 0.998（iOS 的 normal），按这一帧过了多久滚一段；第一下马上滚（手指一离开惯性就接着走）
  const R = 0.998, tau = -1 / Math.log(R);
  let v = v0, last = tRel, stop = 'decay', dist = 0;
  const step = (dt) => { const d = v * tau * (1 - Math.pow(R, dt)); v *= Math.pow(R, dt); dist += d; window.scrollBy(0, d); };
  step(8);
  last = performance.now();
  while (Math.abs(v) > 0.02) {
    await raf();
    // >=：WebKit 的 performance.now() 精度粗（同一毫秒里），松手那一下页面马上程序滚动，两个时刻可能一样。
    // keep：学 iOS 不认程序滚动、惯性照蹭（最坏的情况）——蹭满 keep 毫秒或者快停为止
    if (!keep && (window.__prog || 0) >= tRel) { stop = 'prog'; break; }
    if (keep && performance.now() - tRel > keep) { stop = 'keep'; break; }
    const now = performance.now();
    step(now - last);
    last = now;
  }
  return { tRel, v0, momMs: Math.round(performance.now() - tRel), momPx: Math.round(dist), stop, prog: window.__prog ? Math.round(window.__prog - tRel) : null, settle: window.__zero.glide().settle ?? null };
};

const rows = [];
const fmt = (ms) => (ms == null || ms < 0 ? '—' : (ms / 1000).toFixed(2));

// ———————— speed ————————
if (ONLY.includes('speed')) {
  for (const [w, h] of SIZES) {
    const phone = w < 600;
    const page = await newPage(w, h);
    const gl = await ready(page, `${BASE}/?tier=low${LOWRES ? `&dpr=${LOWRES}` : ''}`);
    if (gl !== 'yes') { res.speed.push({ size: `${w}x${h}`, gl, note: '没有 WebGL，量不了' }); await page.context().close(); continue; }
    const mode = await page.evaluate(() => window.__zero.names().mode);
    if (!phone) await page.mouse.move(w / 2, h / 2);
    for (const k of ACTS) {
      const cell = { size: `${w}x${h}`, act: k, input: phone ? 'touch' : 'wheel', mode };
      try {
        await restAt(page, k - 1);
        const watch = page.evaluate(WATCH, { k, rest: REST[k - 1], clear: CLEAR, limit: 20000 });
        let g;
        if (phone) g = await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200 });
        else {
          await page.evaluate(() => { window.__tWheel = -1; addEventListener('wheel', () => { window.__tWheel = performance.now(); }, { once: true, capture: true }); });
          await page.mouse.wheel(0, 100);
          // mouse.wheel 回来的时候页面主线程不一定已经收到这一下（滚轮先到合成线程）：等它真收到，按它收到的那一刻算
          await page.waitForFunction(() => window.__tWheel > 0, null, { timeout: 10000, polling: 5 });
          g = { tRel: await page.evaluate(() => window.__tWheel), v0: null, momMs: 0, stop: 'wheel' };
        }
        const r = await watch;
        cell.seenMs = r.done > 0 ? Math.round(r.done - g.tRel) : null;            // 测试看到「放完」的那一帧
        // 按时间该到：自己走那一段「起步 + 时长」到点、名字看到聚清楚，两样都到才算（没显卡的机器一帧一两百毫秒，看到的那一帧晚一两帧；真机一帧 16 毫秒）
        cell.ms = r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - g.tRel) : null;
        cell.momMs = g.momMs; cell.momStop = g.stop; cell.momPx = g.momPx; cell.prog = g.prog; cell.settle = g.settle;
        cell.glide = r.last ? { kind: r.last.kind, sync: r.last.sync, touch: r.last.touch, synced: r.last.synced, v0: r.last.v0, s0: r.last.s0 } : null;
        cell.startMs = r.last ? Math.round(r.last.t0 - g.tRel) : null;           // 离手以后多久起步自己走
        cell.glideMs = r.last ? Math.round(r.last.ms) : null;                    // 自己走那一段多长
        cell.landMs = r.landT > 0 ? Math.round(r.landT - g.tRel) : null;         // 看到落定的那一帧
        cell.clearMs = r.clearT > 0 ? Math.round(r.clearT - g.tRel) : null;      // 看到名字聚清楚的那一帧
        cell.from = r.last ? +(+r.last.from).toFixed(3) : null; cell.to = r.last ? r.last.to : null;
        cell.P = +(+r.P).toFixed(4); cell.fs = r.fs.map((f) => +(+f).toFixed(3));
        cell.ok = cell.ms != null && cell.ms <= LIMIT && Math.abs(r.P - REST[k - 1]) < 0.003;
        if (STRICT && !cell.ok) fail(`${cell.size} 第${k}幕 离手 → 放完 ${cell.ms == null ? '没放完（20 秒内没落到位或名字没聚清楚）' : `${fmt(cell.ms)} 秒`}`);
        console.log(`${cell.ok ? '✓' : '✗'} ${cell.size} 第${k}幕：离手 → 放完 ${fmt(cell.ms)} 秒（看到的那一帧 ${fmt(cell.seenMs)}；惯性 ${fmt(cell.momMs)}，${cell.startMs} 毫秒起步，走 ${cell.glideMs} 毫秒，看到落定 ${fmt(cell.landMs)}，字清楚 ${fmt(cell.clearMs)}）`);
      } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`${cell.size} 第${k}幕：${cell.note}`); console.log(`✗ ${cell.size} 第${k}幕：${cell.note}`); }
      res.speed.push(cell);
      rows.push(cell);
      save();
    }
    // 另加两下（只在 390×844、1440×900）：首屏点「目录」快进到「开天」；第二幕点刻度跳到第六幕
    if ((w === 390 && h === 844) || (w === 1440 && h === 900)) {
      for (const [name, fromK, toK, sel] of [['首屏点「目录」→「开天」', 1, 7, '[data-index]'], ['第二幕点刻度 → 第六幕', 2, 6, '[data-tick="6"]']]) {
        const cell = { size: `${w}x${h}`, what: name };
        try {
          await restAt(page, fromK);
          if (mode === 'list' && toK === 7) { cell.note = '退路 B（矮屏）：点「目录」是开列表，不走'; res.extra.push(cell); continue; }
          const watch = page.evaluate(WATCH, { k: toK, rest: REST[toK - 1], clear: CLEAR, limit: 20000 });
          await page.evaluate(() => { window.__tClick = -1; addEventListener('click', () => { window.__tClick = performance.now(); }, { once: true, capture: true }); });
          if (phone) await page.tap(sel); else await page.click(sel);
          await page.waitForFunction(() => window.__tClick > 0, null, { timeout: 10000, polling: 5 });
          const tRel = await page.evaluate(() => window.__tClick);
          const r = await watch;
          cell.seenMs = r.done > 0 ? Math.round(r.done - tRel) : null;
          cell.ms = r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - tRel) : null;
          cell.glideMs = r.last ? Math.round(r.last.ms) : null;
          cell.landMs = r.landT > 0 ? Math.round(r.landT - tRel) : null;
          cell.clearMs = r.clearT > 0 ? Math.round(r.clearT - tRel) : null;
          cell.ok = cell.ms != null && cell.ms <= LIMIT;
          if (STRICT && !cell.ok) fail(`${cell.size} ${name} ${cell.ms == null ? '没放完' : `${fmt(cell.ms)} 秒`}`);
          console.log(`${cell.ok ? '✓' : '✗'} ${cell.size} ${name}：${fmt(cell.ms)} 秒（看到的那一帧 ${fmt(cell.seenMs)}，走 ${cell.glideMs} 毫秒）`);
        } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`${cell.size} ${name}：${cell.note}`); }
        res.extra.push(cell);
        save();
      }
    }
    // 最坏的情况：iOS 不认程序滚动、惯性照蹭 1.5 秒（只在 390×844）
    if (phone && w === 390 && h === 844) {
      for (const k of [3, 7]) {
        if (!ACTS.includes(k)) continue;
        const cell = { size: `${w}x${h}`, what: `惯性不停（蹭 1.5 秒）第${k}幕` };
        try {
          await restAt(page, k - 1);
          const s0 = await page.evaluate(() => window.__zero.glide().stops ?? null);
          const watch = page.evaluate(WATCH, { k, rest: REST[k - 1], clear: CLEAR, limit: 20000 });
          const g = await page.evaluate(SWIPE, { dy: Math.round(0.35 * h), ms: 200, keep: 1500 });
          const r = await watch;
          await page.waitForTimeout(Math.max(0, 1700 - (r.done > 0 ? r.done - g.tRel : 0)));   // 等惯性蹭完
          await page.waitForTimeout(300);
          const after = await page.evaluate(() => ({ P: window.__zero.P(), y: scrollY, want: Math.round(window.__zero.glide().restU[window.__zero.glide().at] * document.querySelector('[data-stage]').clientHeight), at: window.__zero.glide().at, stops: window.__zero.glide().stops ?? null, gliding: window.__zero.gliding().on }));
          cell.seenMs = r.done > 0 ? Math.round(r.done - g.tRel) : null;
          cell.ms = r.done > 0 ? Math.round(Math.max(r.last && r.last.kind ? r.last.end : r.landT, r.clearT) - g.tRel) : null;
          cell.momMs = g.momMs; cell.momPx = g.momPx;
          cell.stops = s0 != null && after.stops != null ? after.stops - s0 : null;
          cell.after = { P: +after.P.toFixed(4), at: after.at, dy: after.y - after.want, gliding: after.gliding };
          cell.ok = cell.ms != null && cell.ms <= LIMIT && cell.stops === 0 && Math.abs(after.P - REST[k - 1]) < 0.003 && after.at >= 0 && !after.gliding;
          if (STRICT && !cell.ok) fail(`${cell.size} ${cell.what}：${cell.ms == null ? '没放完' : `${fmt(cell.ms)} 秒`}，打断 ${cell.stops} 回，蹭完以后 P ${cell.after.P}`);
          console.log(`${cell.ok ? '✓' : '✗'} ${cell.size} ${cell.what}：${fmt(cell.ms)} 秒（惯性蹭了 ${fmt(cell.momMs)} 秒、${cell.momPx} 像素），自己走被打断 ${cell.stops} 回，蹭完以后 P ${cell.after.P}、页面在第 ${cell.after.at + 1} 个展示位置`);
        } catch (e) { cell.note = String(e).split('\n')[0].slice(0, 200); cell.ok = false; if (STRICT) fail(`${cell.size} ${cell.what}：${cell.note}`); }
        res.extra.push(cell);
        save();
      }
    }
    if (page.errs.length) { res.speed.push({ size: `${w}x${h}`, errors: [...new Set(page.errs)].slice(0, 5) }); if (STRICT) fail(`${w}x${h} 控制台报错：${page.errs[0]}`); }
    await page.context().close();
  }
}

// ———————— frames（只 Chromium：CPU 减速要用开发者协议）————————
async function frameRun(name, base, how) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(INIT);
  await ctx.addInitScript(() => {
    // 帧间隔、主线程每帧花多少（rAF 回调）
    const raf = window.requestAnimationFrame.bind(window);
    window.__fr = { on: false, iv: [], cb: [], last: 0 };
    const beat = (t) => { const F = window.__fr; if (F.on) { if (F.last) F.iv.push([t - F.last, window.__zero?.P?.() ?? -1]); F.last = t; } else F.last = 0; raf(beat); };
    raf(beat);
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); if (window.__fr.on) window.__fr.cb.push([performance.now() - a, window.__zero?.P?.() ?? -1]); });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.goto(`${base}/`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3, null, { timeout: 300000 });
  await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 60000 }).catch(() => {});
  // v3.5 开场热身：等它热完（真机上开场那十秒里就热完了；没显卡的机器一帧几百毫秒，要热好一阵）。老版本没有这一步
  const warmT0 = Date.now();
  await page.waitForFunction(() => { const q = window.__zero.q?.(); return !q || q.warmLeft === 0; }, null, { timeout: 180000, polling: 250 }).catch(() => {});
  const warmWait = Date.now() - warmT0;
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({ tier: window.__zero.tier?.(), dpr: window.__zero.dpr?.(), textDpr: window.__zero.textDpr?.() ?? null, rt: window.__zero.rt?.() ?? null, P: window.__zero.P() }));
  info.warmWait = warmWait;
  await page.evaluate(() => { const F = window.__fr; F.iv = []; F.cb = []; F.on = true; });
  const t0 = Date.now();
  if (how === 'glide') {
    for (const p of [1.88, 2.88, 3.88, 4.88, 5.88, 7]) {
      await page.evaluate((p) => window.__zero.to(p, 'tick'), p);
      await page.waitForTimeout(100);
      await page.waitForFunction(() => !window.__zero.gliding().on, null, { timeout: 120000 });
    }
  } else {
    // 手滑（CDP 真触摸，浏览器自己滚、自己带惯性）：一下推 0.45 屏，一直推到「开天」
    for (let s = 0; s < 40; s++) {
      const P = await page.evaluate(() => window.__zero.P());
      if (P >= 6.98) break;
      const T = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y, id: 1 }] });
      await T('touchStart', 720);
      for (let i = 1; i <= 10; i++) { await T('touchMove', 720 - 38 * i); await page.waitForTimeout(20); }
      await T('touchEnd', 340);
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1500);
  }
  const F = await page.evaluate(() => { window.__fr.on = false; return { iv: window.__fr.iv, cb: window.__fr.cb, P: window.__zero.P() }; });
  const iv = F.iv.map((x) => x[0]).sort((a, b) => a - b), cb = F.cb.map((x) => x[0]).sort((a, b) => a - b);
  const q = (a, p) => (a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : null);
  const where = (list) => { const m = {}; for (const [d, P] of list) if (d > 50) { const k = P < 1.12 ? 1 : Math.min(7, Math.floor(P - 0.12) + 1); m[k] = (m[k] || 0) + 1; } return m; };
  const row = {
    name, base, how, info, wall: Date.now() - t0, P: +F.P.toFixed(3), frames: iv.length,
    p50: q(iv, 0.5), p95: q(iv, 0.95), long50: iv.filter((d) => d > 50).length,
    cbP50: q(cb, 0.5), cbP95: q(cb, 0.95), cbMax: cb.length ? +cb[cb.length - 1].toFixed(1) : null, cbLong50: cb.filter((d) => d > 50).length, cbLongAt: where(F.cb),
    errors: errs.slice(0, 3),
  };
  console.log(`frames ${name}：${row.frames} 帧，帧间隔中位 ${row.p50}、95% ${row.p95} 毫秒，超过 50 毫秒 ${row.long50} 帧；主线程每帧中位 ${row.cbP50}、95% ${row.cbP95}、最长 ${row.cbMax} 毫秒，主线程超过 50 毫秒 ${row.cbLong50} 帧 ${JSON.stringify(row.cbLongAt)}（档位 ${info.tier}，画面 ${info.dpr} 倍）`);
  await ctx.close();
  return row;
}
if (ONLY.includes('frames') && ENGINE === 'chromium') {
  res.frames.push(await frameRun('这一版 自己走（第一回）', BASE, 'glide'));
  if (BASELINE) res.frames.push(await frameRun('v3.2 手滑', BASELINE, 'swipe'));
  if (BEFORE) res.frames.push(await frameRun('改前 自己走（第一回）', BEFORE, 'glide'));
  save();
}

// ———————— shots：画质（同一刻、同一档）————————
async function shot(name, base, q, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...(ENGINE === 'webkit' ? { isMobile: true, hasTouch: true } : { isMobile: true, hasTouch: true }), ...extra });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  await page.goto(`${base}/?act=3.88&t=5${q}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 4, null, { timeout: 300000 });
  await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const f0 = await page.evaluate(() => window.__zero.frames());
  await page.waitForFunction((f) => window.__zero.frames() >= f + 3, f0, { timeout: 300000 });
  const info = await page.evaluate(() => ({ tier: window.__zero.tier?.(), dpr: window.__zero.dpr?.(), textDpr: window.__zero.textDpr?.() ?? null }));
  const file = `${out}/画质-${ENGINE}-${name.replace(/[\/\\:*?"<>| ]+/g, '_')}.png`;
  const buf = await page.screenshot({ path: file });
  // 门那一块（各版一样的东西：门、门缝的光、水里的倒影），按这一版量出来的门框截（v3.2 没有量门的口子，用同一个框）
  const doorBuf = DOOR ? await page.screenshot({ clip: DOOR }) : null;
  // 清楚程度：门和造物那一块（屏幕中间偏上那一截）的拉普拉斯方差，越大越清楚
  const v = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const W = img.width, H = img.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const x0 = Math.round(W * 0.05), x1 = Math.round(W * 0.95), y0 = Math.round(H * 0.12), y1 = Math.round(H * 0.7);
    const d = x.getImageData(x0, y0, x1 - x0, y1 - y0).data, w = x1 - x0, h = y1 - y0;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
    let s = 0, s2 = 0, n = 0;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const i = yy * w + xx;
      const lap = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w];
      s += lap; s2 += lap * lap; n++;
    }
    const m = s / n;
    return { lapVar: s2 / n - m * m, w: W, h: H };
  }, buf.toString('base64'));
  const vd = doorBuf ? await lapOf(page, doorBuf, true) : null;
  await ctx.close();
  const row = { name, base, q, ...info, lapVar: +v.lapVar.toFixed(1), doorLap: vd ? +vd.lapVar.toFixed(1) : null, file: file.split('/').pop() };
  console.log(`shots ${name}：清楚程度 整张 ${row.lapVar}、门那一块 ${row.doorLap}（档位 ${info.tier}，画面 ${info.dpr} 倍，字 ${info.textDpr} 倍）`);
  return row;
}
let DOOR = null;
async function lapOf(page, buf, whole) {
  return page.evaluate(async ({ b64, whole }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const W = img.width, H = img.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, W, H).data, w = W, h = H;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
    let s = 0, s2 = 0, n = 0;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const i = yy * w + xx;
      const lap = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w];
      s += lap; s2 += lap * lap; n++;
    }
    const m = s / n;
    return { lapVar: s2 / n - m * m, whole };
  }, { b64: buf.toString('base64'), whole });
}
if (ONLY.includes('shots')) {
  try {
    // 门框（CSS 像素）：这一版第四幕展示位置上量
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(`${BASE}/?act=3.88&t=5&tier=low&dpr=0.3`, { waitUntil: 'load', timeout: 120000 });
      await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3, null, { timeout: 300000 });
      const d = await page.evaluate(() => window.__zero.marksAt?.(3.88, 5)?.door ?? null);
      if (d) DOOR = { x: Math.max(0, Math.round(d.x - 6)), y: Math.max(0, Math.round(d.y - 6)), width: Math.round(Math.min(390, d.w + 12)), height: Math.round(Math.min(844 - d.y, d.h * 1.6)) };
      await ctx.close();
    }
    res.shots.push(await shot('这一版 mid', BASE, '&tier=mid'));
    if (BASELINE) res.shots.push(await shot('v3.2 mid', BASELINE, '&tier=mid'));
    if (BEFORE) {
      res.shots.push(await shot('改前 mid', BEFORE, '&tier=mid'));
      res.shots.push(await shot('改前 降到底（画面 1.02 倍）', BEFORE, '&tier=mid&dpr=1.02'));
    }
  } catch (e) { res.shots.push({ note: String(e).slice(0, 200) }); }
  save();
}

await browser.close();

// —— 表 ——
const md = [];
md.push(`# v3.5 测速（${ENGINE}，${BASE}，${res.at}）`, '');
if (res.speed.length) {
  const sizes = [...new Set(res.speed.filter((c) => c.act).map((c) => c.size))];
  md.push('「离手 → 放完」（秒；手机：手指 200 毫秒推 0.35 屏、松手后照 iOS 惯性；电脑：滚轮一格。放完 = 落在展示位置 + 名字聚清楚）', '');
  md.push(`| 幕 | ${sizes.join(' | ')} |`, `|---|${sizes.map(() => '---').join('|')}|`);
  for (const k of ACTS) md.push(`| 第${k}幕 | ${sizes.map((s) => { const c = res.speed.find((x) => x.size === s && x.act === k); return c ? `${fmt(c.ms)}${c.ok === false ? ' ✗' : ''}` : ''; }).join(' | ')} |`);
  md.push('', '看到「放完」的那一帧（秒；没显卡的机器一帧一两百毫秒，比按时间该到的晚一两帧）', '');
  md.push(`| 幕 | ${sizes.join(' | ')} |`, `|---|${sizes.map(() => '---').join('|')}|`);
  for (const k of ACTS) md.push(`| 第${k}幕 | ${sizes.map((s) => { const c = res.speed.find((x) => x.size === s && x.act === k); return c ? fmt(c.seenMs) : ''; }).join(' | ')} |`);
  md.push('', '拆开看（惯性 / 起步 / 走多久，毫秒）', '');
  md.push(`| 幕 | ${sizes.join(' | ')} |`, `|---|${sizes.map(() => '---').join('|')}|`);
  for (const k of ACTS) md.push(`| 第${k}幕 | ${sizes.map((s) => { const c = res.speed.find((x) => x.size === s && x.act === k); return c ? `${c.momMs ?? 0} / ${c.startMs} / ${c.glideMs}` : ''; }).join(' | ')} |`);
  const worst = res.speed.filter((c) => c.act && c.ms != null).sort((a, b) => b.ms - a.ms)[0];
  if (worst) md.push('', `最慢：${worst.size} 第${worst.act}幕 ${fmt(worst.ms)} 秒`);
}
if (res.extra.length) {
  md.push('', '| 另加 | 尺寸 | 秒（按时间该到） | 看到的那一帧 | 备注 |', '|---|---|---|---|---|');
  for (const c of res.extra) md.push(`| ${c.what} | ${c.size} | ${c.note ?? fmt(c.ms)}${c.ok === false ? ' ✗' : ''} | ${fmt(c.seenMs)} | ${c.stops != null ? `惯性蹭了 ${fmt(c.momMs)} 秒，自己走被打断 ${c.stops} 回，蹭完以后 P ${c.after?.P}` : ''} |`);
}
if (res.frames.length) {
  md.push('', '帧（Chromium、CPU 4 倍减速、390×844 三倍屏；没显卡，软件渲染）', '', '| | 帧数 | 帧间隔中位 | 95% | >50 毫秒 | 主线程中位 | 95% | 最长 | 主线程 >50 毫秒 | 档位 / 画面倍数 |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const f of res.frames) md.push(`| ${f.name} | ${f.frames} | ${f.p50} | ${f.p95} | ${f.long50} | ${f.cbP50} | ${f.cbP95} | ${f.cbMax} | ${f.cbLong50} ${JSON.stringify(f.cbLongAt)} | ${f.info.tier} / ${f.info.dpr} |`);
}
if (res.shots.length) { md.push('', '| 画质（第四幕展示位置，390×844 三倍屏，清楚程度 = 拉普拉斯方差，越大越清楚） | 档位 | 画面倍数 | 字倍数 | 整张 | 门那一块 |', '|---|---|---|---|---|---|'); for (const s of res.shots) md.push(`| ${s.name} | ${s.tier} | ${s.dpr} | ${s.textDpr} | ${s.lapVar} | ${s.doorLap} |`); }
md.push('', res.fails.length ? `没过 ${res.fails.length} 条：${res.fails.join('；')}` : (STRICT ? '全过' : '（只量不判）'));
writeFileSync(`${out}/v35-${ENGINE}.md`, md.join('\n') + '\n');
res.ok = res.fails.length === 0;
save();
console.log(md.join('\n'));
process.exit(STRICT && !res.ok ? 1 : 0);

// 零肉身造物 v3.8 验收（施工单 _ops/零肉身造物/v3.8施工单.md 的「测」）：页尾「门牌」+ 会转的小地球；英文「开天」那句改小号大写。
// 几部分（ONLY 挑着跑）：
//   foot    门牌：每个尺寸、中英文——停在「开天」的展示位置，画面里看不到门牌、小地球不画；滑到底：
//           每一行都没折、没出屏（一行一句；地址只许在某个「›」后面断成两行），字跟 i18n 的对得上（中文地址是 Song 那句原话、一个字不差），
//           英文整行大写；最后一行和小地球（看得见的那个球，不算画布四周放大气光那一圈）完整露在可见区域里
//           （手机：底下再留 90 像素给 iOS 26 的浮动工具栏）；「飞鸽传书」点得着（发邮件）；小地球在画。截图「开天」「到底」各一张。
//   spin    小地球在转：滑到底，同一位置隔 2 秒两张截图不一样（球那一块），转角走了约 12°（60 秒一圈）；
//           滑回「开天」（球出了画面）以后 2 秒里一回都不画、转角不动；球在画、不在画的时候各量 2 秒帧（帧间隔、主线程每帧、球每画一回多少毫秒）。
//           减少动效：滑到底只画一回、不转。
//   frames  地球不添长帧：冷的浏览器开场照常放完、「目录」走到「开天」，从展示位置滑到底、停 2 秒、滑回来 = 第一遍，同一页再来一遍 = 第二遍；
//           每遍量帧（照 v3.6 的表：中位、95 分位、长帧 > 50 毫秒、突出的帧、主线程长帧）。同样的路子 ?noglobe（不要小地球）再量一回比。
//           第一遍的长帧不比第二遍多一倍以上；有小地球的长帧、主线程长帧不比没有的多（各给 2 帧的余量：没显卡的机器一帧本来就 50 毫秒以上）。
//   motto   英文那句：停在「开天」（时钟定住），有字、没字两张比，量两行字各自多高（亮出来的笔画最上到最下，CSS 像素），跟改前（BEFORE）比，
//           要小一半左右（0.35–0.65；改前字号已经跟这一版一样的，只看字高没变）；全大写（3D 那份写的字、页面上那份的 text-transform）。
// 跑法：node scripts/v38-check.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（motto、frames 比）  ENGINE chromium | webkit  ONLY 几部分（逗号）  STRICT=0 只量不判
//   PASS_Q frames 的画面参数（默认 WebKit ?dpr=0.3、Chromium ?dpr=0.25，跟 v3.6 一样）  CPU Chromium 的 CPU 减速倍数（frames，默认 4）
//   PW_MODULE 本地调试指到别的 playwright
// 结果写进 <输出目录>/v38-<内核>.json、.md，截图放在同一个目录。STRICT 下没过退出码 1。
const pwm = await import(process.env.PW_MODULE || 'playwright');
const pw = pwm.chromium ? pwm : pwm.default;
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || 'v38';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'foot,spin,frames,motto').split(',');
const STRICT = process.env.STRICT !== '0';
const PASS_Q = process.env.PASS_Q ?? (ENGINE === 'webkit' ? '?dpr=0.3' : '?dpr=0.25');
const CPU = Number(process.env.CPU ?? 4);
const LONG = 50;
const PAD = 0.18;   // 小地球画布四周比球多出来的一圈（scene/globe.ts 的 GLOBE.pad，按球的直径算）
mkdirSync(out, { recursive: true });
const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), foot: [], spin: [], frames: [], motto: [], fails: [], notes: [] };
const fail = (m) => { res.fails.push(m); console.log(`  ✗ ${m}`); };
const save = () => writeFileSync(`${out}/v38-${ENGINE}.json`, JSON.stringify(res, null, 1));

// 尺寸：WebKit 两个 iPhone（390×844、375×667），Chromium 1440×900 + 375×667（开触摸、三倍屏）
const SIZES = ENGINE === 'webkit' ? [{ w: 390, h: 844 }, { w: 375, h: 667 }] : [{ w: 1440, h: 900 }, { w: 375, h: 667 }];
const MAIN = SIZES[0];
const launch = () => (ENGINE === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const browser = await launch();
// 页面里装的：每帧的间隔、主线程每帧（rAF 回调）花多少（跟 v36-passes.mjs 一样）
const INIT = () => {
  const raf = window.requestAnimationFrame.bind(window);
  const F = (window.__fr = { on: false, iv: [], cb: [], last: 0 });
  const beat = (t) => { if (F.on) { if (F.last) F.iv.push([t, t - F.last]); F.last = t; } else F.last = 0; raf(beat); };
  raf(beat);
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); if (F.on) F.cb.push([a, performance.now() - a]); });
};
async function newCtx(b, w, h, o = {}) {
  const phone = w < 600;
  const opts = phone
    ? (ENGINE === 'webkit' ? { ...pw.devices[w <= 375 ? 'iPhone SE' : 'iPhone 13'], viewport: { width: w, height: h } } : { viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    : { viewport: { width: w, height: h }, deviceScaleFactor: 1 };
  const ctx = await b.newContext({ ...opts, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
  if (o.opener !== false) await ctx.addInitScript(() => { try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ } });
  await ctx.addInitScript(INIT);
  return ctx;
}
async function open(ctx, url, o = {}) {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  if (o.cpu && ENGINE === 'chromium' && CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); }
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 120000 });
  if (o.wait !== false) await page.waitForFunction(() => window.__zero && window.__zero.frames() >= 3 && window.__zero.dust().on && (window.__zero.q?.()?.textReady ?? true), null, { timeout: 240000 });
  return page;
}
const frames = (page, n = 4) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const toSky = async (page) => {
  await page.evaluate(() => window.__zero.to(7, 'index'));
  await page.waitForFunction(() => !window.__zero.gliding().on && window.__zero.P() > 6.999, null, { timeout: 120000 });
};
const toBottom = (page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
const toRest = (page) => page.evaluate(() => window.scrollTo(0, window.__zero.credits().restY));
/** 一帧一帧地滚过去（n 帧滚完），像手指慢慢推 */
const glideScroll = (page, to, n = 40) => page.evaluate(([to, n]) => new Promise((r) => {
  const y0 = window.scrollY, y1 = to === 'bottom' ? document.documentElement.scrollHeight - innerHeight : window.__zero.credits().restY;
  let k = 0;
  const f = () => { k++; window.scrollTo(0, Math.round(y0 + (y1 - y0) * Math.min(1, k / n))); if (k >= n) r(); else requestAnimationFrame(f); };
  requestAnimationFrame(f);
}), [to, n]);
const shot = async (page, file, clip) => { const b = await page.screenshot({ ...(file ? { path: `${out}/${file}` } : {}), ...(clip ? { clip } : {}) }); return b.toString('base64'); };
const dsf = (page) => page.evaluate(() => devicePixelRatio);
const globeOf = (page) => page.evaluate(() => { const g = window.__zero.globe?.(); return g ? { ...g, t: performance.now() } : null; });
const discOf = (r) => { const p = (r.height * PAD) / (1 + 2 * PAD); return { x: r.x + p, y: r.y + p, w: r.width - 2 * p, h: r.height - 2 * p, bottom: r.bottom - p, top: r.top + p }; };

// —— 量图的那一页：PNG 解开成像素，在页面里算 ——
const actx = await browser.newContext({ viewport: { width: 300, height: 200 } });
const ana = await actx.newPage();
await ana.setContent('<!doctype html><body></body>');
await ana.evaluate(() => {
  const load = async (b64) => {
    const blob = await (await fetch('data:image/png;base64,' + b64)).blob();
    const bm = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bm.width; c.height = bm.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bm, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  };
  window.__ana = {
    /** 两张图逐像素比：平均差、差超过 16 级的比例 */
    async diff(a64, b64) {
      const A = await load(a64), B = await load(b64);
      const W = Math.min(A.width, B.width), H = Math.min(A.height, B.height);
      let n = 0, sum = 0, big = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * A.width + x) * 4, j = (y * B.width + x) * 4;
        const d = Math.max(Math.abs(A.data[i] - B.data[j]), Math.abs(A.data[i + 1] - B.data[j + 1]), Math.abs(A.data[i + 2] - B.data[j + 2]));
        sum += d; n++; if (d > 16) big++;
      }
      return { n, mean: +(sum / n).toFixed(3), big, bigFrac: +(big / n).toFixed(5) };
    },
    /** 有字、没字两张比，在 area（CSS 像素）里找亮出来的笔画（亮度差 > thr）；按行数，每一段连着的行算一行字，返回每行最上、最下（CSS 像素） */
    async inkRows(with64, without64, area, scale, thr = 24, minPx = 2) {
      const A = await load(with64), B = await load(without64);
      const rows = [];
      const y0 = Math.max(0, Math.floor(area.y * scale)), y1 = Math.min(A.height, Math.ceil((area.y + area.h) * scale));
      const x0 = Math.max(0, Math.floor(area.x * scale)), x1 = Math.min(A.width, Math.ceil((area.x + area.w) * scale));
      for (let y = y0; y < y1; y++) {
        let n = 0;
        for (let x = x0; x < x1; x++) {
          const i = (y * A.width + x) * 4;
          const l = 0.2126 * (A.data[i] - B.data[i]) + 0.7152 * (A.data[i + 1] - B.data[i + 1]) + 0.0722 * (A.data[i + 2] - B.data[i + 2]);
          if (l > thr) n++;
        }
        rows.push(n >= minPx ? 1 : 0);
      }
      // 连着的亮行成一段；空几行以内的（「i」上那一点、句号）并进去
      const segs = [];
      let s = -1, gap = 0;
      rows.forEach((v, k) => {
        if (v) { if (s < 0) s = k; gap = 0; } else if (s >= 0) { gap++; if (gap > Math.max(2, Math.round(scale * 2))) { segs.push([s, k - gap]); s = -1; gap = 0; } }
      });
      if (s >= 0) segs.push([s, rows.length - 1 - gap]);
      // 不到 2 个 CSS 像素高的一段是天上的星、碎光（英文那句由星聚成，藏字的时候那几颗星挪了地方），不算一行字
      return segs.map(([a, b]) => ({ top: +((y0 + a) / scale).toFixed(1), bottom: +((y0 + b + 1) / scale).toFixed(1), h: +((b - a + 1) / scale).toFixed(1) })).filter((x) => x.h >= 2);
    },
  };
});
const A = (fn, ...args) => ana.evaluate(([fn, args]) => window.__ana[fn](...args), [fn, args]);

// ———————— foot：门牌 ————————
if (ONLY.includes('foot')) {
  console.log('门牌：');
  for (const sz of SIZES) for (const lang of ['zh', 'en']) {
    const row = { lang, size: `${sz.w}x${sz.h}` };
    const ctx = await newCtx(browser, sz.w, sz.h);
    try {
      const page = await open(ctx, `${BASE}/?lang=${lang}&t=5`);
      const phone = sz.w < 600;
      await toSky(page);
      await page.waitForTimeout(2000);
      const rest = await page.evaluate(() => ({ c: window.__zero.credits(), g: window.__zero.globe?.(), vh: innerHeight }));
      row.rest = { top: Math.round(rest.c.box.top), vh: rest.vh, hidden: rest.c.box.top >= rest.vh - 0.5, globeOn: rest.g?.on ?? null };
      await shot(page, `门牌-${ENGINE}-${sz.w}x${sz.h}-${lang}-开天.png`);
      if (!row.rest.hidden) fail(`门牌 ${lang} ${row.size}：停在「开天」时门牌露出来了（顶在 ${row.rest.top}，屏高 ${rest.vh}）`);
      if (row.rest.globeOn) fail(`门牌 ${lang} ${row.size}：停在「开天」时小地球在画（它在画面外）`);
      await toBottom(page);
      await page.waitForTimeout(1500);
      const bot = await page.evaluate((lang) => {
        const c = window.__zero.credits();
        const lines = [...document.querySelectorAll('[data-credits] .cl')].filter((el) => el.offsetParent).map((el) => {
          el.style.whiteSpace = 'nowrap';
          const over = el.scrollWidth > el.clientWidth + 0.5;
          el.style.whiteSpace = '';
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight);
          // 看得见的字（藏起来的那种语言、给读屏的 .sr 不算）
          const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let t = '';
          for (let n = tw.nextNode(); n; n = tw.nextNode()) { const p = n.parentElement; if (!p || p.closest('.sr') || !p.offsetParent) continue; t += n.textContent; }
          t = t.replace(/\s+/g, ' ').trim();
          // 这一行实际看到的字（大写的照 text-transform 换过来）
          const caps = [...el.querySelectorAll('.caps')].filter((x) => x.offsetParent).length > 0 || cs.textTransform === 'uppercase';
          return { t, cls: el.className, top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, lh, fs: parseFloat(cs.fontSize), k: parseFloat(el.style.getPropertyValue('--k')) || 1, over, wrapped: r.height > lh * 1.4 && !el.classList.contains('cr-mail'), caps };
        });
        const a = document.querySelector('[data-credits] .cr-mail a');
        const ar = a.getBoundingClientRect();
        const hitEl = document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2);
        const addr = [...document.querySelectorAll('[data-credits] .ad')].filter((el) => el.offsetParent).map((el) => el.textContent.replace(/\s+/g, ' ').trim()).join(' ');
        return { shift: c.shift, vh: innerHeight, vw: innerWidth, lines, globe: c.globe, addr, mail: { href: a.getAttribute('href'), top: ar.top, bottom: ar.bottom, h: ar.height, hit: !!hitEl && (hitEl === a || a.contains(hitEl)) }, g: window.__zero.globe?.() ?? null };
      }, lang);
      const keep = phone ? 90 : 0;
      const disc = bot.globe ? discOf(bot.globe) : null;
      const last = bot.lines[bot.lines.length - 1];
      row.bottom = { lines: bot.lines.map((l) => ({ t: l.t, cls: l.cls.replace(/astro-\S+/g, '').trim(), h: Math.round(l.h), fs: l.fs, k: l.k, wrapped: l.wrapped, over: l.over, caps: l.caps })), addr: bot.addr, mail: bot.mail,
        globe: disc ? { d: Math.round(disc.w), top: Math.round(disc.top), bottom: Math.round(disc.bottom), room: Math.round(bot.vh - disc.bottom) } : null, lastRoom: Math.round(bot.vh - last.bottom), globeStats: bot.g };
      for (const l of bot.lines) {
        if (l.wrapped || l.over) fail(`门牌 ${lang} ${row.size}：「${l.t}」折行了 / 放不下`);
        if (l.left < -0.5 || l.right > bot.vw + 0.5) fail(`门牌 ${lang} ${row.size}：「${l.t}」出屏`);
        if (lang === 'en' && !l.caps) fail(`门牌 en ${row.size}：「${l.t}」不是大写`);
      }
      // 字跟 i18n 对得上：中文地址是 Song 的原话（一个字不差，断成两行的拼回去）
      const want = lang === 'zh' ? '可观测宇宙 › 拉尼亚凯亚超星系团 › 银河系 郊区第三颗蓝色水球' : 'Observable Universe › Laniakea Supercluster › Milky Way, the quiet suburbs › the third blue marble';
      if (bot.addr !== want) fail(`门牌 ${lang} ${row.size}：地址是「${bot.addr}」，不是「${want}」`);
      const addrLines = bot.lines.filter((l) => /\bad\b/.test(l.cls));
      if (addrLines.length > 2) fail(`门牌 ${lang} ${row.size}：地址断成了 ${addrLines.length} 行（最多两行）`);
      if (addrLines.length === 2 && !/›$/.test(addrLines[0].t)) fail(`门牌 ${lang} ${row.size}：地址不是在「›」后面断开的（「${addrLines[0].t}」）`);
      const order = lang === 'zh' ? ['零肉身造物', '一家彻底摒弃了碳基雇员的纯硅基作坊', '飞鸽传书', '可观测宇宙'] : ['Zero-Flesh Creation', 'A workshop that let every carbon-based employee go.', 'Pure silicon.', 'Send a pigeon', 'Observable Universe'];
      let at = 0;
      for (const w of order) { const i = bot.lines.findIndex((l, k) => k >= at && l.t.includes(w)); if (i < 0) { fail(`门牌 ${lang} ${row.size}：找不到（或者顺序不对）「${w}」`); break; } at = i + 1; }
      if (!disc) fail(`门牌 ${lang} ${row.size}：没有小地球`);
      else {
        if (disc.top < last.bottom - 0.5) fail(`门牌 ${lang} ${row.size}：小地球没在最后一行下面`);
        if (disc.bottom > bot.vh - keep + 0.5) fail(`门牌 ${lang} ${row.size}：小地球底边 ${Math.round(disc.bottom)}，可见区域 ${bot.vh}（要留 ${keep}）`);
        const dWant = phone ? 70 : 90;
        if (Math.abs(disc.w - dWant) > 2) fail(`门牌 ${lang} ${row.size}：小地球直径 ${disc.w.toFixed(1)}（要约 ${dWant}）`);
      }
      if (last.bottom > bot.vh - keep + 0.5) fail(`门牌 ${lang} ${row.size}：最后一行底边 ${Math.round(last.bottom)}，可见区域 ${bot.vh}（要留 ${keep}）`);
      if (!bot.mail.hit) fail(`门牌 ${lang} ${row.size}：「飞鸽传书」点不着`);
      if (!/^mailto:/.test(bot.mail.href || '')) fail(`门牌 ${lang} ${row.size}：「飞鸽传书」不是发邮件`);
      if (!bot.g?.on || !(bot.g?.draws > 0)) fail(`门牌 ${lang} ${row.size}：滑到底小地球没在画`);
      await shot(page, `门牌-${ENGINE}-${sz.w}x${sz.h}-${lang}-到底.png`);
      row.errs = page.errs.slice(0, 3);
      if (page.errs.length) fail(`门牌 ${lang} ${row.size}：页面报错 ${page.errs[0]}`);
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`门牌 ${lang} ${row.size}：${row.note}`); }
    await ctx.close();
    res.foot.push(row);
    console.log(`  ${row.size} ${lang}：停在开天 ${row.rest?.hidden ? '看不到门牌' : '露出来了'}；滑到底 ${row.bottom ? `${row.bottom.lines.length} 行，折行 ${row.bottom.lines.filter((l) => l.wrapped || l.over).length}，最后一行离底 ${row.bottom.lastRoom}，小地球直径 ${row.bottom.globe?.d} 离底 ${row.bottom.globe?.room}` : row.note}`);
    save();
  }
}

// ———————— spin：小地球在转、画面外不画 ————————
const pct = (a, p) => (a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : null);
function frameStats(iv, cb) {
  const d = iv.map((x) => x[1]).sort((a, b) => a - b), c = cb.map((x) => x[1]).sort((a, b) => a - b);
  const med = d.length ? d[d.length >> 1] : 0;
  return {
    n: d.length, p50: pct(d, 0.5), p95: pct(d, 0.95), max: d.length ? +d[d.length - 1].toFixed(1) : null, long: d.filter((x) => x > LONG).length, spike: d.filter((x) => x > med + 33.4).length,
    cbP50: pct(c, 0.5), cbP95: pct(c, 0.95), cbMax: c.length ? +c[c.length - 1].toFixed(1) : null, cbLong: c.filter((x) => x > LONG).length,
  };
}
const rec = (page, on) => page.evaluate((on) => { const F = window.__fr; if (on) { F.iv = []; F.cb = []; F.on = true; } else { F.on = false; } return on ? null : { iv: F.iv, cb: F.cb }; }, on);
if (ONLY.includes('spin')) {
  console.log('小地球在转：');
  const row = { size: `${MAIN.w}x${MAIN.h}` };
  const ctx = await newCtx(browser, MAIN.w, MAIN.h);
  try {
    const page = await open(ctx, `${BASE}/?lang=zh`);
    await toSky(page);
    await toBottom(page);
    await page.waitForTimeout(1500);
    const box = await page.evaluate(() => window.__zero.credits().globe);
    const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height };
    const s1 = await globeOf(page);
    const a64 = await shot(page, `小地球-${ENGINE}-1.png`, clip);
    await rec(page, true);
    await page.waitForTimeout(2000);
    const fOn = await rec(page, false);
    const s2 = await globeOf(page);
    const b64 = await shot(page, `小地球-${ENGINE}-2.png`, clip);
    const d = await A('diff', a64, b64);
    const turn = ((s2.angle - s1.angle) * 180) / Math.PI;
    const secs = (s2.t - s1.t) / 1000;   // 两次读数之间真过了几秒（中间截一张图，慢机器上一两秒）
    const rate = turn / secs;
    row.visible = { draws: s2.draws - s1.draws, secs: +secs.toFixed(2), turnDeg: +turn.toFixed(1), degPerS: +rate.toFixed(2), periodS: +(360 / rate).toFixed(1), lonFront: [s1.lonFront, s2.lonFront], diff: d, drawMs: s2.ms, drawMaxMs: s2.maxMs, frames: frameStats(fOn.iv, fOn.cb), pts: s2.pts, tier: s2.tier, warmMs: s2.warmMs, ctxMs: s2.ctxMs };
    if (!(d.bigFrac > 0.01)) fail(`小地球：隔 2 秒两张截图几乎一样（差超过 16 级的像素 ${(d.bigFrac * 100).toFixed(2)}%）`);
    if (!(s2.draws > s1.draws)) fail('小地球：2 秒里一回都没画');
    if (s2.lonFront >= s1.lonFront && Math.abs(s2.lonFront - s1.lonFront) < 180) fail(`小地球：正面的经度没往西退（${s1.lonFront} → ${s2.lonFront}，自西向东转的话东西从左往右走）`);
    // 60 秒一圈 = 每秒 6°（一帧最多算半秒：帧慢过半秒的机器会转得慢一点，给宽一点）
    if (rate < 4.2 || rate > 7.2) fail(`小地球：每秒转 ${rate.toFixed(2)}°（60 秒一圈是每秒 6°）`);
    // 滑回「开天」：球出了画面，一回都不画、转角不动
    await toRest(page);
    await page.waitForTimeout(800);
    const s3 = await globeOf(page);
    await rec(page, true);
    await page.waitForTimeout(2000);
    const fOff = await rec(page, false);
    const s4 = await globeOf(page);
    row.hidden = { on: s4.on, draws: s4.draws - s3.draws, turnDeg: +(((s4.angle - s3.angle) * 180) / Math.PI).toFixed(2), frames: frameStats(fOff.iv, fOff.cb) };
    if (s4.on || s4.draws !== s3.draws || s4.angle !== s3.angle) fail(`小地球：滑回「开天」以后还在画 / 还在转（画了 ${s4.draws - s3.draws} 回）`);
    row.errs = page.errs.slice(0, 3);
  } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`小地球：${row.note}`); }
  await ctx.close();
  // 减少动效：只画一回、不转
  const ctx2 = await newCtx(browser, MAIN.w, MAIN.h, { reduced: true });
  try {
    const page = await open(ctx2, `${BASE}/?lang=zh`);
    await toSky(page);
    await toBottom(page);
    await page.waitForTimeout(1200);
    const s1 = await globeOf(page);
    await page.waitForTimeout(2000);
    const s2 = await globeOf(page);
    row.reduced = { draws: s2.draws, more: s2.draws - s1.draws, turnDeg: +(((s2.angle - s1.angle) * 180) / Math.PI).toFixed(2) };
    if (s2.angle !== s1.angle || s2.draws !== s1.draws || !(s2.draws >= 1)) fail(`小地球：减少动效时还在转（2 秒里画了 ${s2.draws - s1.draws} 回）`);
  } catch (e) { row.reducedNote = String(e).split('\n')[0].slice(0, 200); fail(`小地球（减少动效）：${row.reducedNote}`); }
  await ctx2.close();
  res.spin.push(row);
  console.log(`  ${row.size}：在画面里 ${row.visible?.secs} 秒画了 ${row.visible?.draws} 回、转了 ${row.visible?.turnDeg}°（${row.visible?.periodS} 秒一圈）、两张图差 ${(row.visible?.diff.bigFrac * 100).toFixed(2)}%，每回 ${row.visible?.drawMs} 毫秒；滑回「开天」2 秒画了 ${row.hidden?.draws} 回；减少动效 2 秒多画 ${row.reduced?.more} 回`);
  save();
}

// ———————— frames：地球不添长帧（第一遍 / 第二遍，有球 / 没球 / 改前）————————
async function footRun(label, url) {
  const run = { label, url };
  const b = await launch();   // 每回新开一个浏览器：冷的
  try {
    const ctx = await newCtx(b, MAIN.w, MAIN.h, { opener: false });
    const page = await open(ctx, url, { cpu: true, wait: false });
    await page.waitForFunction(() => window.__zero && window.__zero.P() >= 1, null, { timeout: 240000, polling: 100 });
    await page.waitForFunction(() => document.documentElement.dataset.dust, null, { timeout: 120000 }).catch(() => {});
    run.atOpenerEnd = await page.evaluate(() => ({ q: window.__zero.q?.() ?? null, globe: window.__zero.globe?.() ?? null }));
    await toSky(page);
    await page.waitForTimeout(1500);
    const pass = async () => {
      await rec(page, true);
      await glideScroll(page, 'bottom', 40);
      await page.waitForTimeout(2000);
      await glideScroll(page, 'rest', 40);
      await page.waitForTimeout(500);
      const f = await rec(page, false);
      return { ...frameStats(f.iv, f.cb), globe: await globeOf(page) };
    };
    run.first = await pass();
    await page.waitForTimeout(1200);
    run.second = await pass();
    run.errs = page.errs.slice(0, 3);
  } catch (e) { run.note = String(e).split('\n')[0].slice(0, 200); }
  await b.close();
  return run;
}
if (ONLY.includes('frames')) {
  console.log(`帧（${PASS_Q || '不压分辨率'}${ENGINE === 'chromium' ? `，CPU 压慢 ${CPU} 倍` : ''}）：`);
  const q = PASS_Q ? `${PASS_Q}&lang=zh` : '?lang=zh';
  const withG = await footRun('这一版', `${BASE}/${q}`);
  const noG = await footRun('这一版 ?noglobe', `${BASE}/${q}&noglobe`);
  const runs = [withG, noG];
  if (BEFORE) runs.push(await footRun('改前', `${BEFORE}/${q}`));
  res.frames = runs;
  for (const r of runs) console.log(`  ${r.label}：${r.note ?? `第一遍 帧中位 ${r.first.p50}、95% ${r.first.p95}、长帧 ${r.first.long}、突出 ${r.first.spike}、主线程长帧 ${r.first.cbLong}；第二遍 ${r.second.p50}、${r.second.p95}、${r.second.long}、${r.second.spike}、${r.second.cbLong}`}`);
  if (withG.first && withG.second) {
    if (withG.first.long > 2 * withG.second.long + 1) fail(`帧：第一遍长帧 ${withG.first.long}，第二遍 ${withG.second.long}（第一遍不许多一倍以上）`);
    if (withG.first.cbLong > 2 * withG.second.cbLong + 1) fail(`帧：第一遍主线程长帧 ${withG.first.cbLong}，第二遍 ${withG.second.cbLong}`);
  } else fail(`帧：这一版没量完（${withG.note}）`);
  if (withG.first && noG.first) {
    const L = (r) => r.first.long + r.second.long, C = (r) => r.first.cbLong + r.second.cbLong, S = (r) => r.first.spike + r.second.spike;
    if (L(withG) > L(noG) + 2) fail(`帧：有小地球长帧 ${L(withG)}，没有的 ${L(noG)}（地球不许添长帧）`);
    if (C(withG) > C(noG) + 2) fail(`帧：有小地球主线程长帧 ${C(withG)}，没有的 ${C(noG)}`);
    res.notes.push(`帧：有球 / 没球 两遍加起来 长帧 ${L(withG)} / ${L(noG)}、突出 ${S(withG)} / ${S(noG)}、主线程长帧 ${C(withG)} / ${C(noG)}`);
  }
  save();
}

// ———————— motto：英文那句字高（跟改前比）、全大写 ————————
if (ONLY.includes('motto')) {
  console.log('英文那句：');
  for (const sz of SIZES) {
    const row = { size: `${sz.w}x${sz.h}` };
    for (const [tag, base] of [['after', BASE], ...(BEFORE ? [['before', BEFORE]] : [])]) {
      const ctx = await newCtx(browser, sz.w, sz.h);
      try {
        const page = await open(ctx, `${base}/?lang=en&act=7&t=5`);
        await page.waitForTimeout(3500);
        await frames(page, 4);
        const scale = await dsf(page);
        const box = await page.evaluate(() => window.__zero.box('motto', 'en'));
        const area = { x: box.x - 30, y: box.y - 14, w: box.w + 60, h: box.h + 28 };
        const w64 = await shot(page, `英文那句-${ENGINE}-${sz.w}x${sz.h}-${tag}.png`);
        await page.evaluate(() => window.__zero.hideText(true));
        await frames(page, 4);
        const h64 = await shot(page);
        await page.evaluate(() => window.__zero.hideText(false));
        // 只量笔画本身（亮出来 60 级以上），不量光晕
        const segs = await A('inkRows', w64, h64, area, scale, 60, Math.max(2, Math.round(scale * 1.5)));
        const info = await page.evaluate(() => { const m = window.__zero.motto?.(); const mh = [...document.querySelectorAll('.motto [data-l="en"] .mh')]; return { lines: m?.lines?.en ?? null, px: m?.px ?? null, tt: mh.map((e) => getComputedStyle(e).textTransform), fs: mh.map((e) => parseFloat(getComputedStyle(e).fontSize)), ls: mh.map((e) => getComputedStyle(e).letterSpacing) }; });
        row[tag] = { box: { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, ink: segs, ...info };
      } catch (e) { row[tag] = { note: String(e).split('\n')[0].slice(0, 200) }; }
      await ctx.close();
    }
    const a = row.after, b = row.before;
    const hOf = (r) => (r?.ink?.length ? +(r.ink.reduce((s, x) => s + x.h, 0) / r.ink.length).toFixed(1) : null);
    row.hAfter = hOf(a); row.hBefore = hOf(b);
    row.ratio = row.hAfter && row.hBefore ? +(row.hAfter / row.hBefore).toFixed(3) : null;
    if (!a?.ink || a.ink.length !== 2) fail(`英文那句 ${row.size}：量出来 ${a?.ink?.length ?? 0} 行（要两句各占一行）`);
    if (a?.lines && !a.lines.every((s) => s === s.toUpperCase())) fail(`英文那句 ${row.size}：3D 那份不是全大写（${a.lines.join(' / ')}）`);
    if (a?.tt && !a.tt.every((t) => t === 'uppercase')) fail(`英文那句 ${row.size}：页面上那份没大写`);
    if (a?.lines && a.lines.some((s) => /^[—–-]/.test(s))) fail(`英文那句 ${row.size}：开头还有破折号`);
    // v4.1：改前（线上）的字号跟这一版一样，说明线上已经是小号了：只看字高没变
    const same = !!b?.fs?.length && String(b.fs) === String(a?.fs);
    if (same && row.ratio != null && Math.abs(row.ratio - 1) > 0.1) fail(`英文那句 ${row.size}：字号没改，字高 ${row.hBefore} → ${row.hAfter}`);
    if (!same && row.ratio != null && (row.ratio < 0.35 || row.ratio > 0.65)) fail(`英文那句 ${row.size}：字高 ${row.hBefore} → ${row.hAfter}（${row.ratio}，要小一半左右）`);
    res.motto.push(row);
    console.log(`  ${row.size}：字高 ${row.hBefore ?? '—'} → ${row.hAfter ?? '—'} 像素（${row.ratio ?? '—'}），字号 ${a?.fs?.join(' / ')}，${a?.lines?.join(' / ')}`);
    save();
  }
}

await browser.close();
// —— 报告 ——
const md = [`# v3.8 验收（${ENGINE}）`, '', `网址 ${BASE}${BEFORE ? `，改前 ${BEFORE}` : ''}，${res.at}`, ''];
if (res.foot.length) {
  md.push('## 门牌', '', '| 尺寸 | 语言 | 停在开天看得到门牌吗 | 滑到底几行 | 折行 | 字号降过的行 | 最后一行离底 | 小地球直径 / 离底 | 飞鸽传书点得着 |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of res.foot) md.push(`| ${r.size} | ${r.lang} | ${r.rest ? (r.rest.hidden ? '看不到' : '露出来了') : '—'} | ${r.bottom?.lines.length ?? '—'} | ${r.bottom ? r.bottom.lines.filter((l) => l.wrapped || l.over).length : '—'} | ${r.bottom ? r.bottom.lines.filter((l) => l.k < 1).length : '—'} | ${r.bottom?.lastRoom ?? '—'} 像素 | ${r.bottom?.globe ? `${r.bottom.globe.d} / ${r.bottom.globe.room} 像素` : '—'} | ${r.bottom?.mail.hit ? '是' : '否'} |`);
  md.push('', '每一行（第一个尺寸）：', '');
  for (const r of res.foot.filter((x) => x.size === res.foot[0].size)) for (const l of r.bottom?.lines ?? []) md.push(`- ${r.lang}：「${l.t}」${l.fs} 像素${l.k < 1 ? `（降到 ${l.k}）` : ''}${l.caps ? '，大写' : ''}`);
}
if (res.spin.length) {
  const r = res.spin[0];
  md.push('', '## 小地球', '', '| | 画了几回 | 转了 | 两张图差过 16 级的像素 | 每画一回 | 帧中位 / 95 分位 | 主线程每帧中位 / 最长 |', '|---|---|---|---|---|---|---|');
  if (r.visible) md.push(`| 滑到底（在画面里，${r.visible.secs} 秒） | ${r.visible.draws} | ${r.visible.turnDeg}°（${r.visible.periodS} 秒一圈） | ${(r.visible.diff.bigFrac * 100).toFixed(2)}% | ${r.visible.drawMs} 毫秒（最长 ${r.visible.drawMaxMs}） | ${r.visible.frames.p50} / ${r.visible.frames.p95} | ${r.visible.frames.cbP50} / ${r.visible.frames.cbMax} |`);
  if (r.hidden) md.push(`| 滑回「开天」（画面外） | ${r.hidden.draws} | ${r.hidden.turnDeg}° | — | — | ${r.hidden.frames.p50} / ${r.hidden.frames.p95} | ${r.hidden.frames.cbP50} / ${r.hidden.frames.cbMax} |`);
  if (r.reduced) md.push(`| 减少动效 | ${r.reduced.more}（一共 ${r.reduced.draws}） | ${r.reduced.turnDeg}° | — | — | — | — |`);
  if (r.visible) md.push('', `点：${r.visible.pts}（${r.visible.tier} 档）；开场预热里建 WebGL ${r.visible.ctxMs} 毫秒、连编显卡程序画一回共 ${r.visible.warmMs} 毫秒。`);
}
if (res.frames.length) {
  md.push('', '## 帧：从「开天」滑到底、停 2 秒、滑回来', '', '| | 第一遍 帧中位 / 95% / 长帧 / 突出 / 主线程长帧 | 第二遍 |', '|---|---|---|');
  for (const r of res.frames) md.push(`| ${r.label} | ${r.first ? `${r.first.p50} / ${r.first.p95} / ${r.first.long} / ${r.first.spike} / ${r.first.cbLong}` : r.note} | ${r.second ? `${r.second.p50} / ${r.second.p95} / ${r.second.long} / ${r.second.spike} / ${r.second.cbLong}` : '—'} |`);
}
if (res.motto.length) {
  md.push('', '## 英文那句的字高（两行各自亮出来的笔画最上到最下，取平均）', '', '| 尺寸 | 改前 | 改后 | 比 | 改后字号 | 改后写的字 |', '|---|---|---|---|---|---|');
  for (const r of res.motto) md.push(`| ${r.size} | ${r.hBefore ?? '—'} 像素 | ${r.hAfter ?? '—'} 像素 | ${r.ratio ?? '—'} | ${r.after?.fs?.join(' / ') ?? '—'} | ${r.after?.lines?.join(' / ') ?? r.after?.note ?? '—'} |`);
}
if (res.notes.length) md.push('', ...res.notes.map((n) => `- ${n}`));
md.push('', `## 没过的（${res.fails.length}）`, '', ...(res.fails.length ? res.fails.map((f) => `- ${f}`) : ['- 没有']));
writeFileSync(`${out}/v38-${ENGINE}.md`, md.join('\n') + '\n');
save();
console.log(res.fails.length ? `没过 ${res.fails.length} 项` : '全过');
process.exit(STRICT && res.fails.length ? 1 : 0);

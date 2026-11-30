// 零肉身造物 v3.9 验收（施工单 _ops/零肉身造物/v3.9施工单.md 的「测」）：赛博杂货铺换成「白昼」。
// 几部分（ONLY 挑着跑，逗号隔开）：
//   shots   钉钟点截图：?t= 07:00、10:00、12:30、15:00、17:45、19:00、23:00 × 390×844（手机）、1440×900 × 中文、英文；标题楷书 / 细黑各一张
//   day     是白天：每张钉钟点的图，货架外几个墙上的点，相对亮度白天 ≥ 0.9、夜里 ≥ 0.78；画面里饱和的颜色（HSV 的 S ≥ 0.35 且 V ≥ 0.3）
//           除了铁屑那一格和镜面，只许是朱红（色相 8° ± 12°）
//   shadow  影子对：07:00 每格物件包围盒右边那一条（宽取包围盒的 60%、高跟包围盒一样、不出自己那一格）里比墙暗 6% 以上的像素，是左边那一条的 3 倍以上；
//           17:45 反过来；12:30 两边差不多（大的不超过小的 3 倍）
//   hours   24 个整点（390 宽）：货架那块里都数得到影子；字背后那一小块（字先藏起来）的亮度都 ≥ 墙的 97%；顺手出一张 24 格的拼图
//   still   静：停稳以后 3 秒里帧数不涨；点太阳：3 ± 0.3 秒走完，回到点之前的光（方位、高度差 < 0.5°）
//   links   入口：货架六格、货单六行的 href 跟 tools.ts 一致；点得着的面积 ≥ 44×44；Tab 走得到货单每一行（货架那几格不进 Tab）、焦点圈看得见；
//           WebKit iPhone 尺寸真点一格，落到那个工具的页面
//   align   对齐：390、768、1440 三个宽度，每格字的中线跟物件的中线差 ≤ 4 像素；页面不横向溢出
//   nogl    没有 WebGL（getContext 弄坏）：白格子在、链接能点、货单在；减少动效：开场不扫
//   others  别的页没动：标本、文物、法典各一张整页图（390、1440），跟改前（BEFORE）逐像素比，差的像素 ≤ 0.1%
//   first   货架第一帧（从 DOMContentLoaded 算，各 5 次取中位）：电脑 1440×900 ≤ 1 秒；手机尺寸 CPU 降速 4 倍 ≤ 2.5 秒（只 Chromium 能降速、判；别的内核只量）
// 跑法：node scripts/v39-check.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（others 比）  ENGINE chromium | webkit | firefox  ONLY 几部分  STRICT=0 只量不判
//   PW_MODULE 本地调试指到别的 playwright  CPU Chromium 的降速倍数（默认 4）  PHONE_DPR 手机截图几倍屏（默认 2）
// 结果写进 <输出目录>/v39-<内核>.json、.md，截图放同一个目录。STRICT 下没过退出码 1。
const pwm = await import(process.env.PW_MODULE || 'playwright');
const pw = pwm.chromium ? pwm : pwm.default;
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const out = process.argv[2] || 'v39';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'shots,day,shadow,hours,still,links,align,nogl,others,first').split(',');
const STRICT = process.env.STRICT !== '0';
const CPU = Number(process.env.CPU ?? 4);
const PHONE_DPR = Number(process.env.PHONE_DPR ?? 2);
const TIMES = ['07:00', '10:00', '12:30', '15:00', '17:45', '19:00', '23:00'];
mkdirSync(out, { recursive: true });
const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), shots: [], day: [], shadow: [], hours: [], still: null, links: null, align: [], nogl: null, others: [], first: [], fails: [], notes: [] };
const fail = (m) => { res.fails.push(m); console.log(`  ✗ ${m}`); };
const note = (m) => { res.notes.push(m); console.log(`  · ${m}`); };
const save = () => writeFileSync(`${out}/v39-${ENGINE}.json`, JSON.stringify(res, null, 1));

// —— tools.ts 里那六样货（照构建插件的办法：rolldown 在内存里打成 ESM 再读） ——
const root = fileURLToPath(new URL('../', import.meta.url));
async function loadTs(rel) {
  const b = await rolldown({ input: root + rel, platform: 'node', logLevel: 'silent' });
  const { output } = await b.generate({ format: 'esm' });
  await b.close?.();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
}
const { shop } = await loadTs('src/data/tools.ts');

const launch = () => (ENGINE === 'webkit' ? pw.webkit.launch()
  : ENGINE === 'firefox' ? pw.firefox.launch({ firefoxUserPrefs: { 'webgl.force-enabled': true } })
    : pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const browser = await launch();
async function newCtx(w, h, o = {}) {
  const phone = w < 600;
  let opts;
  if (phone && ENGINE === 'webkit') opts = { ...pw.devices[w <= 375 ? 'iPhone SE' : 'iPhone 13'], viewport: { width: w, height: h }, deviceScaleFactor: o.dpr ?? PHONE_DPR };
  else if (phone && ENGINE === 'chromium') opts = { viewport: { width: w, height: h }, deviceScaleFactor: o.dpr ?? PHONE_DPR, isMobile: true, hasTouch: true };
  else opts = { viewport: { width: w, height: h }, deviceScaleFactor: o.dpr ?? 1 };
  const ctx = await browser.newContext({ ...opts, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
  if (o.init) await ctx.addInitScript(o.init);
  return ctx;
}
async function open(ctx, q, o = {}) {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  if (o.cpu && ENGINE === 'chromium' && CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); }
  await page.goto(`${BASE}/zahuopu/${q}`, { waitUntil: 'load', timeout: 120000 });
  if (o.wait === 'ready') await page.waitForFunction(() => window.__shelf && (window.__shelf.ready || window.__shelf.fallback), null, { timeout: 180000 });
  else if (o.wait !== false) await page.waitForFunction(() => window.__shelf && (window.__shelf.fallback || (window.__shelf.settled && window.__shelf.settled())), null, { timeout: 240000 });
  return page;
}
const shot = async (page, file, o = {}) => { const b = await page.screenshot({ ...(file ? { path: `${out}/${file}` } : {}), ...o }); return b.toString('base64'); };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const hexRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));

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
  const L = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const box = (I, r, k) => ({ x0: Math.max(0, Math.round(r.x * k)), y0: Math.max(0, Math.round(r.y * k)), x1: Math.min(I.width, Math.round((r.x + r.w) * k)), y1: Math.min(I.height, Math.round((r.y + r.h) * k)) });
  window.__ana = {
    /** 几个点的颜色（CSS 像素坐标） */
    async at(b64, pts, k) { const I = await load(b64); return pts.map(([x, y]) => { const i = (Math.round(y * k) * I.width + Math.round(x * k)) * 4; return [I.data[i], I.data[i + 1], I.data[i + 2]]; }); },
    /** 一块里比 wallL × thr 暗的像素有几个（亮度按相对亮度算） */
    async dark(b64, rects, k, wallL, thr) {
      const I = await load(b64);
      return rects.map((r) => {
        if (!r || r.w <= 0 || r.h <= 0) return { n: 0, of: 0 };
        const b = box(I, r, k); let n = 0, of = 0;
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const i = (y * I.width + x) * 4; of++; if (L(I.data[i], I.data[i + 1], I.data[i + 2]) < wallL * thr) n++; }
        return { n, of };
      });
    },
    /** 一块里亮度的低分位（p 百分位）、平均 */
    async lowL(b64, rects, k, p) {
      const I = await load(b64);
      return rects.map((r) => {
        const b = box(I, r, k); const ls = [];
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const i = (y * I.width + x) * 4; ls.push(L(I.data[i], I.data[i + 1], I.data[i + 2])); }
        ls.sort((a, b) => a - b);
        return { low: ls.length ? ls[Math.floor((ls.length - 1) * p)] : 1, mean: ls.reduce((a, b) => a + b, 0) / Math.max(1, ls.length), n: ls.length };
      });
    },
    /** 饱和的像素（S ≥ 0.35 且 V ≥ 0.3）：色相不在 8° ± 12° 里的有几个（只看 area 里，skip 里的框不算） */
    async sat(b64, k, skip, area) {
      const I = await load(b64); let bad = 0, red = 0, n = 0; const where = [];
      const sk = skip.map((r) => box(I, r, k));
      const ar = box(I, area, k);
      for (let y = ar.y0; y < ar.y1; y++) for (let x = ar.x0; x < ar.x1; x++) {
        if (sk.some((b) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1)) continue;
        const i = (y * I.width + x) * 4, r = I.data[i] / 255, g = I.data[i + 1] / 255, bl = I.data[i + 2] / 255;
        const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), v = mx, s = mx ? (mx - mn) / mx : 0;
        n++;
        if (s < 0.35 || v < 0.3) continue;
        let h = mx === r ? ((g - bl) / (mx - mn)) * 60 : mx === g ? (2 + (bl - r) / (mx - mn)) * 60 : (4 + (r - g) / (mx - mn)) * 60;
        if (h > 180) h -= 360;
        if (Math.abs(h - 8) <= 12) red++; else { bad++; if (where.length < 6) where.push([Math.round(x / k), Math.round(y / k), Math.round(h)]); }
      }
      return { bad, red, n, where };
    },
    /** 两张图逐像素比：差超过 d 级的像素占多少 */
    async diff(a64, b64, d) {
      const A = await load(a64), B = await load(b64);
      if (A.width !== B.width || A.height !== B.height) return { size: [A.width, A.height, B.width, B.height], frac: 1, n: 0 };
      let big = 0;
      for (let i = 0; i < A.data.length; i += 4) if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > d) big++;
      return { frac: big / (A.data.length / 4), n: big, size: [A.width, A.height] };
    },
    /** 24 格拼图：每格一张图 + 左上角的钟点 */
    async sheet(list, cols, cellW) {
      const ims = []; for (const [b64] of list) { const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); ims.push(await createImageBitmap(blob)); }
      const cw = cellW, ch = Math.round(ims[0].height * cw / ims[0].width), gap = 8, rows = Math.ceil(ims.length / cols);
      const c = document.createElement('canvas'); c.width = cols * cw + (cols + 1) * gap; c.height = rows * ch + (rows + 1) * gap;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ims.forEach((im, k) => {
        const cx = gap + (k % cols) * (cw + gap), cy = gap + Math.floor(k / cols) * (ch + gap);
        x.drawImage(im, cx, cy, cw, ch);
        x.fillStyle = 'rgba(20,20,20,.82)'; x.font = '600 22px ui-monospace, monospace'; x.fillText(list[k][1], cx + 10, cy + 28);
      });
      return c.toDataURL('image/jpeg', 0.86).split(',')[1];
    },
  };
});
const A = (fn, ...a) => ana.evaluate(([fn, a]) => window.__ana[fn](...a), [fn, a]);

// —— 页面上的几样东西（视口坐标，CSS 像素） ——
const geo = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
  const shelf = document.querySelector('[data-shelf]');
  const cv = shelf.querySelector('canvas');
  const cells = [...shelf.querySelectorAll('[data-cell]')].map((a) => {
    const nm = [...a.querySelectorAll('.nm > *')].find((e) => e.offsetParent !== null) || a.querySelector('.nm');
    const pr = a.querySelector('.pr');
    // 字的真实范围（Range 量，不是整个块）
    const tr = (el) => { const g = document.createRange(); g.selectNodeContents(el); const b = g.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    return { slug: a.dataset.slug, href: a.getAttribute('href'), cell: r(a), nm: tr(nm), pr: tr(pr), spot: r(a.querySelector('.spot')) };
  });
  const head = document.querySelector('.d-head').getBoundingClientRect();
  const hd = document.querySelector('.hd').getBoundingClientRect();
  return { shelf: r(shelf), cv: r(cv), cells, headTop: hd.bottom, headBottom: head.bottom, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sy: scrollY, state: shelf.dataset.state };
});
const light = (page) => page.evaluate(() => window.__shelf.light());
const boxes = (page) => page.evaluate(() => window.__shelf.boxes());
/** 把货架整个滚进画面里（手机上它在第一屏下面一截） */
const showShelf = async (page) => { await page.evaluate(() => { const s = document.querySelector('[data-shelf]').getBoundingClientRect(); window.scrollTo(0, Math.max(0, scrollY + s.top - 8)); }); await page.waitForTimeout(120); };
const settle = (page) => page.waitForFunction(() => window.__shelf.settled(), null, { timeout: 240000 });

const SIZES = [{ w: 390, h: 844, tag: '手机390' }, { w: 1440, h: 900, tag: '电脑1440' }];

// 这个内核在这台机器上有没有 WebGL（工作流上的 Firefox 没有：货架是白格子，3D 那几部分跳过）
let GL = true;
{
  const ctx = await newCtx(390, 844);
  const page = await open(ctx, '?t=10:00&sweep=0', { wait: 'ready' });
  GL = await page.evaluate(() => !window.__shelf.fallback);
  if (!GL) {
    note(`${ENGINE} 在这台机器上没有 WebGL（${await page.evaluate(() => window.__shelf.fallback)}）：货架是白格子；钉钟点、影子对、24 个整点、静、对齐、第一帧这几样跳过，入口、没有 WebGL、别的页照跑`);
    await page.screenshot({ path: `${out}/没有WebGL-${ENGINE}-本来就没有.png`, fullPage: true });
  }
  await ctx.close();
}
const need3D = (part) => { if (!GL && ['shots', 'day', 'shadow', 'hours', 'still', 'align', 'first'].includes(part)) return false; return ONLY.includes(part); };

// ———————————————— shots + day ————————————————
if (need3D('shots') || need3D('day')) {
  console.log('钉钟点截图、是白天');
  for (const sz of SIZES) for (const lang of ['zh', 'en']) {
    const ctx = await newCtx(sz.w, sz.h);
    for (const t of TIMES) {
      const page = await open(ctx, `?t=${t}&sweep=0&tier=high&lang=${lang}`);
      const k = await page.evaluate(() => devicePixelRatio);
      const l = await light(page);
      // 墙上的点（货架外）：顶栏底下、页头上面那一截空白，左中右各取三处
      const g0 = await geo(page);
      const top = await shot(page);
      const pts = [6, Math.round(sz.w / 2), sz.w - 6].flatMap((x) => [8, 14, 20].map((dy) => [x, Math.round(g0.headTop + dy)]));
      const cols = await A('at', top, pts, k);
      // 交出去看的图：手机从页顶截到货架底（标题、货架都在），电脑一屏
      if (sz.w < 600) await showShelf(page);
      const g = await geo(page);
      const png = await shot(page);
      const bx = await boxes(page);      // 跟 png 同一个滚动位置量（下面那张整页截图会把视口临时拉长，量完再截）
      if (need3D('shots')) {
        if (sz.w < 600) await page.screenshot({ path: `${out}/钟点-${ENGINE}-${sz.tag}-${lang}-${t.replace(':', '')}.jpg`, type: 'jpeg', quality: 86, fullPage: true, clip: { x: 0, y: 0, width: sz.w, height: Math.ceil(g.sy + g.shelf.y + g.shelf.h + 8) } });
        else await page.screenshot({ path: `${out}/钟点-${ENGINE}-${sz.tag}-${lang}-${t.replace(':', '')}.jpg`, type: 'jpeg', quality: 88 });
      }
      const wallHex = l.wall, wallL = lum(hexRgb(wallHex));
      const ls = cols.map(lum);
      const night = l.lamp > 0.5;
      const minL = Math.min(...ls);
      // 饱和的颜色：铁屑那一格、镜面不算
      const skip = [];
      const chip = bx.find((b) => b && b.slug === 'tiexie'); if (chip) skip.push({ x: chip.x - 6, y: chip.y - 6, w: chip.w + 12, h: chip.h + 12 });
      const mir = bx.find((b) => b && b.slug === 'inch'); if (mir) skip.push({ x: mir.x - 2, y: mir.y - 2, w: mir.w + 4, h: mir.h * 0.78 });
      // 只看货架那幅画（画布那一块）；格子下面的字是 DOM（工作流上的 Chromium 字带彩边），不算
      for (const c of g.cells) skip.push({ x: c.nm.x - 3, y: c.nm.y - 3, w: c.nm.w + 6, h: c.nm.h + 6 }, { x: c.pr.x - 3, y: c.pr.y - 3, w: c.pr.w + 6, h: c.pr.h + 6 });
      const area = { x: Math.max(0, g.cv.x), y: Math.max(0, g.cv.y), w: Math.min(g.vw, g.cv.x + g.cv.w) - Math.max(0, g.cv.x), h: Math.min(g.vh, g.cv.y + g.cv.h) - Math.max(0, g.cv.y) };
      const sat = await A('sat', png, k, skip, area);
      const row = { size: sz.tag, lang, t, night, wall: wallHex, wallL: +wallL.toFixed(4), minL: +minL.toFixed(4), sat: { bad: sat.bad, red: sat.red, where: sat.where }, errs: page.errs.slice(0, 3) };
      res.day.push(row);
      if (need3D('day')) {
        if (minL < (night ? 0.78 : 0.9)) fail(`是白天 ${sz.tag} ${lang} ${t}：墙的相对亮度 ${minL.toFixed(3)}（${night ? '夜里要 ≥ 0.78' : '白天要 ≥ 0.9'}）`);
        if (sat.bad > Math.max(4, sat.n * 0.00002)) fail(`是白天 ${sz.tag} ${lang} ${t}：朱红以外的饱和颜色 ${sat.bad} 个像素（比如 ${JSON.stringify(sat.where)}）`);
      }
      if (page.errs.length) fail(`${sz.tag} ${lang} ${t}：页面报错 ${page.errs[0]}`);
      console.log(`  ${sz.tag} ${lang} ${t}：墙 ${wallHex}（${minL.toFixed(3)}），${night ? `灯 方位 ${l.lampAz}° 高 ${l.lampEl}°` : `太阳 方位 ${l.az.toFixed(1)}° 高 ${l.el.toFixed(1)}°`}；朱红 ${sat.red} 个像素，别的饱和色 ${sat.bad}`);
      await page.close();
    }
    await ctx.close();
    save();
  }
  if (need3D('shots')) {
    // 标题两种字：楷书（默认）、细黑（?title=hei）
    const ctx = await newCtx(390, 844, { dpr: 3 });
    for (const [q, tag] of [['', '楷书'], ['&title=hei', '细黑']]) {
      const page = await open(ctx, `?t=10:00&sweep=0&lang=zh${q}`);
      await page.waitForTimeout(1600);
      const h = await page.evaluate(() => { const b = document.querySelector('.d-head').getBoundingClientRect(); return { x: 0, y: b.top + scrollY - 8, width: innerWidth, height: b.height + 16 }; });
      await page.screenshot({ path: `${out}/标题-${tag}-${ENGINE}.png`, clip: h });
      await page.close();
    }
    await ctx.close();
  }
}

// ———————————————— shadow ————————————————
// 每格单独量：货架上只摆这一样（?solo=），别的五样先藏起来——早晚太阳斜着照（07:00 方位 −66°），邻居的影子会拖进这一格的那一条里，
// 量出来的就不是「这一样的影子往哪倒」了。整排都摆着的量法也照样量一遍，写进报告，不判。
if (need3D('shadow')) {
  console.log('影子对');
  const strips = (g, bx, i) => {
    const b = bx[i], c = g.cells[i].cell, sw = b.w * 0.6;
    const clip = (x0, x1) => { const a = Math.max(x0, c.x), z = Math.min(x1, c.x + c.w); return { x: a, y: b.y, w: Math.max(0, z - a), h: b.h }; };
    return [clip(b.x + b.w, b.x + b.w + sw), clip(b.x - sw, b.x)];
  };
  // 12:30「两边差不多」：大的不超过小的 3 倍，或者两边都很少（大的那边不到这一样早晚斜照时那一边的 15%）
  const judge = (t, r, lf, ref) => (t === '07:00' ? r >= 3 * lf && r > 0 : t === '17:45' ? lf >= 3 * r && lf > 0
    : Math.max(r, lf) <= 3 * Math.max(1, Math.min(r, lf)) || Math.max(r, lf) <= 0.15 * ref);
  for (const sz of SIZES) {
    const ctx = await newCtx(sz.w, sz.h);
    const per = {}, whole = {};
    for (const t of ['07:00', '12:30', '17:45']) {
      // 整排都摆着（只量不判）
      {
        const page = await open(ctx, `?t=${t}&sweep=0&tier=high&lang=zh`);
        await showShelf(page);
        const k = await page.evaluate(() => devicePixelRatio);
        const g = await geo(page), bx = await boxes(page), l = await light(page);
        const png = await shot(page, `影子-${ENGINE}-${sz.tag}-${t.replace(':', '')}.png`);
        const d = await A('dark', png, bx.flatMap((_, i) => strips(g, bx, i)), k, lum(hexRgb(l.wall)), 0.94);
        whole[t] = bx.map((b, i) => ({ slug: b.slug, right: d[2 * i].n, left: d[2 * i + 1].n }));
        await page.close();
      }
      // 每格单独摆（判）
      per[t] = [];
      for (const x of shop) {
        const page = await open(ctx, `?t=${t}&sweep=0&tier=high&lang=zh&solo=${x.slug}`);
        await showShelf(page);
        const k = await page.evaluate(() => devicePixelRatio);
        const g = await geo(page), l = await light(page);
        const bx = await boxes(page);
        const i = bx.findIndex((b) => b && b.slug === x.slug);
        const d = await A('dark', await shot(page), strips(g, bx, i), k, lum(hexRgb(l.wall)), 0.94);
        const c = { slug: x.slug, right: d[0].n, left: d[1].n, of: [d[0].of, d[1].of] };
        per[t].push(c);
        await page.close();
      }
    }
    for (const t of Object.keys(per)) per[t].forEach((c, i) => {
      const ref = Math.max(per['07:00'][i].right, per['17:45'][i].left);
      c.ok = judge(t, c.right, c.left, ref);
      if (!c.ok) fail(`影子对 ${sz.tag} ${t} ${c.slug}：右边 ${c.right}、左边 ${c.left} 个暗像素（单独摆）`);
    });
    res.shadow.push({ size: sz.tag, per, whole });
    console.log(`  ${sz.tag}（单独摆，右/左）：` + Object.entries(per).map(([t, cs]) => `${t} ` + cs.map((c) => `${c.slug} ${c.right}/${c.left}${c.ok ? '' : '✗'}`).join('，')).join('；'));
    console.log(`  ${sz.tag}（整排，右/左，不判）：` + Object.entries(whole).map(([t, cs]) => `${t} ` + cs.map((c) => `${c.slug} ${c.right}/${c.left}`).join('，')).join('；'));
    await ctx.close();
    save();
  }
}

// ———————————————— hours：24 个整点 ————————————————
if (need3D('hours')) {
  console.log('24 个整点：数得到影子、字不压影子、拼图');
  const ctx = await newCtx(390, 844, { dpr: 2 });
  const list = [];
  for (let hh = 0; hh < 24; hh++) {
    const t = `${String(hh).padStart(2, '0')}:00`;
    const page = await open(ctx, `?t=${t}&sweep=0&tier=high&lang=zh`);
    await showShelf(page);
    const k = await page.evaluate(() => devicePixelRatio);
    const g = await geo(page);
    const l = await light(page);
    const wallL = lum(hexRgb(l.wall));
    const clip = { x: 0, y: Math.max(0, g.shelf.y), width: g.vw, height: Math.min(g.vh - Math.max(0, g.shelf.y), g.shelf.h) };
    const png = await shot(page, null, { clip });
    list.push([png, t]);
    // 字藏起来再截一张：量字背后那一小块
    await page.addStyleTag({ content: '[data-cell] .nm, [data-cell] .pr { color: transparent !important; } [data-cell] .nm *, [data-cell] .pr * { color: transparent !important; }' });
    await page.waitForTimeout(80);
    const bare = await shot(page, null, { clip });
    const rel = (r) => ({ x: r.x - clip.x, y: r.y - clip.y, w: r.w, h: r.h });
    const labelRects = g.cells.flatMap((c) => [rel(c.nm), rel(c.pr)]).filter((r) => r.y >= 0 && r.y + r.h <= clip.height);
    const lows = await A('lowL', bare, labelRects, k, 0.02);
    const worst = Math.min(...lows.map((x) => x.low));
    // 数得到影子：货架那块里比墙暗 6% 以上的像素
    const dk = await A('dark', bare, [{ x: 0, y: 0, w: clip.width, h: clip.height }], k, wallL, 0.94);
    const lampKey = l.lamp > 0.5;
    const row = { t, key: lampKey ? '灯' : '太阳', az: +(lampKey ? l.lampAz : l.az).toFixed(1), el: +(lampKey ? l.lampEl : l.el).toFixed(1), wall: l.wall, labelLow: +(worst / wallL).toFixed(4), labels: labelRects.length, darkFrac: +(dk[0].n / Math.max(1, dk[0].of)).toFixed(4) };
    res.hours.push(row);
    if (row.labelLow < 0.97) fail(`字压影子 ${t}：字背后最暗的那一点是墙的 ${(row.labelLow * 100).toFixed(1)}%（要 ≥ 97%）`);
    if (row.labels < 12) fail(`字压影子 ${t}：只量到 ${row.labels} 块字（货架没整个在画面里）`);
    if (row.darkFrac < 0.01) fail(`数得到影子 ${t}：货架那块里比墙暗 6% 的像素只有 ${(row.darkFrac * 100).toFixed(2)}%`);
    console.log(`  ${t}（${row.key} ${row.az}° / ${row.el}°）：字背后最暗 ${(row.labelLow * 100).toFixed(1)}% 墙，影子占 ${(row.darkFrac * 100).toFixed(1)}%`);
    await page.close();
  }
  const jpg = await A('sheet', list, 6, 390);
  writeFileSync(`${out}/24个钟点-${ENGINE}.jpg`, Buffer.from(jpg, 'base64'));
  await ctx.close();
  save();
}

// ———————————————— still：静、点太阳 ————————————————
if (need3D('still')) {
  console.log('静、点太阳');
  const ctx = await newCtx(390, 844);
  const page = await open(ctx, '?t=10:00&sweep=0');
  const f0 = await page.evaluate(() => window.__shelf.frames());
  await page.waitForTimeout(3000);
  const f1 = await page.evaluate(() => window.__shelf.frames());
  const before = await light(page);
  await showShelf(page);
  await page.waitForTimeout(300);
  const fA = await page.evaluate(() => window.__shelf.frames());
  // 点太阳：从按下去到动画放完
  const t0 = await page.evaluate(() => { const b = document.querySelector('[data-replay]'); const t = performance.now(); b.click(); return t; });
  // 没放完再点一下：不该重来
  await page.waitForTimeout(900);
  const mid = await page.evaluate(() => { const a = window.__shelf.anim(); document.querySelector('[data-replay]').click(); return a; });
  const t1 = await page.evaluate(() => new Promise((r) => { const f = () => (window.__shelf.anim() ? requestAnimationFrame(f) : r(performance.now())); f(); }));
  const after = await light(page);
  const fB = await page.evaluate(() => window.__shelf.frames());
  await settle(page);
  const dur = (t1 - t0) / 1000;
  const r = { idle: { f0, f1 }, replay: { dur: +dur.toFixed(3), mid, frames: fB - fA, fps: +((fB - fA) / dur).toFixed(1), dAz: +Math.abs(after.az - before.az).toFixed(3), dEl: +Math.abs(after.el - before.el).toFixed(3), tier: await page.evaluate(() => window.__shelf.tier) } };
  res.still = r;
  if (f1 !== f0) fail(`静：停稳以后 3 秒里多画了 ${f1 - f0} 帧`);
  if (Math.abs(dur - 3) > 0.3) fail(`点太阳：${dur.toFixed(2)} 秒走完（要 3 ± 0.3）`);
  if (mid !== 'replay') fail(`点太阳：放到一半读到的动画是 ${mid}`);
  if (r.replay.dAz >= 0.5 || r.replay.dEl >= 0.5) fail(`点太阳：回来以后方位差 ${r.replay.dAz}°、高度差 ${r.replay.dEl}°`);
  console.log(`  停稳 3 秒：${f0} → ${f1} 帧；点太阳 ${dur.toFixed(2)} 秒走完（${r.replay.fps} 帧每秒，${r.replay.tier} 档），回来差 ${r.replay.dAz}° / ${r.replay.dEl}°`);
  await ctx.close();
  save();
}

// ———————————————— links：入口 ————————————————
if (ONLY.includes('links')) {
  console.log('入口');
  const r = { cells: [], rows: [], tab: [], ring: [], tap: null };
  for (const sz of SIZES) {
    const ctx = await newCtx(sz.w, sz.h);
    const page = await open(ctx, '?t=10:00&sweep=0');
    const g = await geo(page);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-row]')].map((a) => { const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), w: b.width, h: b.height, tab: a.tabIndex }; }));
    const cellsTab = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((a) => ({ tab: a.getAttribute('tabindex'), hidden: a.closest('[aria-hidden="true"]') !== null })));
    shop.forEach((x, i) => {
      if (g.cells[i]?.href !== x.href) fail(`入口 ${sz.tag}：货架第 ${i + 1} 格 ${g.cells[i]?.href} ≠ ${x.href}`);
      if (rows[i]?.href !== x.href) fail(`入口 ${sz.tag}：货单第 ${i + 1} 行 ${rows[i]?.href} ≠ ${x.href}`);
      if (g.cells[i] && (g.cells[i].cell.w < 44 || g.cells[i].cell.h < 44)) fail(`入口 ${sz.tag}：货架第 ${i + 1} 格 ${g.cells[i].cell.w}×${g.cells[i].cell.h}`);
      if (rows[i] && (rows[i].w < 44 || rows[i].h < 44)) fail(`入口 ${sz.tag}：货单第 ${i + 1} 行 ${rows[i].w}×${rows[i].h}`);
      if (cellsTab[i] && (cellsTab[i].tab !== '-1' || !cellsTab[i].hidden)) fail(`入口 ${sz.tag}：货架第 ${i + 1} 格没有 tabindex=-1 / aria-hidden`);
    });
    if (g.cells.length !== shop.length || rows.length !== shop.length) fail(`入口 ${sz.tag}：货架 ${g.cells.length} 格、货单 ${rows.length} 行（tools.ts 里 ${shop.length} 样）`);
    r.cells.push({ size: sz.tag, n: g.cells.length, min: Math.min(...g.cells.map((c) => Math.min(c.cell.w, c.cell.h))) });
    r.rows.push({ size: sz.tag, n: rows.length, min: Math.min(...rows.map((c) => Math.min(c.w, c.h))) });
    // Tab：从页面开头一路按，记下停过的地方
    if (ENGINE !== 'webkit' || sz.w >= 600) {
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
      const seen = [];
      for (let k = 0; k < 40; k++) {
        await page.keyboard.press(ENGINE === 'webkit' ? 'Alt+Tab' : 'Tab');
        const f = await page.evaluate(() => {
          const a = document.activeElement; if (!a || a === document.body) return null;
          const cs = getComputedStyle(a);
          return { row: a.matches('[data-row]') ? [...document.querySelectorAll('[data-row]')].indexOf(a) : -1, cell: a.matches('[data-cell]'), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1, tag: a.tagName + (a.className ? '.' + String(a.className).split(' ')[0] : '') };
        });
        if (!f) continue;
        seen.push(f);
        if (f.row === shop.length - 1) break;
      }
      const reached = [...new Set(seen.filter((f) => f.row >= 0).map((f) => f.row))];
      r.tab.push({ size: sz.tag, reached, cells: seen.filter((f) => f.cell).length, ring: seen.filter((f) => f.row >= 0).every((f) => f.ring) });
      if (reached.length !== shop.length) fail(`Tab ${sz.tag}：只走到货单第 ${reached.map((x) => x + 1).join('、')} 行`);
      if (seen.some((f) => f.cell)) fail(`Tab ${sz.tag}：Tab 停到了货架的格子上`);
      if (!seen.filter((f) => f.row >= 0).every((f) => f.ring)) fail(`Tab ${sz.tag}：货单那几行聚焦时没有焦点圈`);
    }
    await ctx.close();
  }
  if (ENGINE === 'webkit') {
    // iPhone 尺寸真点一格（角度算距离）
    const ctx = await newCtx(390, 844);
    const page = await open(ctx, '?t=10:00&sweep=0');
    await showShelf(page);
    const target = shop.find((x) => x.slug === 'tp') || shop[0];
    const sel = `[data-cell][data-slug="${target.slug}"] .spot`;
    let landed = null;
    try {
      await Promise.all([page.waitForURL((u) => u.href.startsWith(target.href), { timeout: 60000, waitUntil: 'commit' }), page.tap(sel)]);
      landed = page.url();
    } catch (e) { landed = 'x ' + String(e).split('\n')[0].slice(0, 120); }
    r.tap = { slug: target.slug, href: target.href, landed };
    if (!String(landed).startsWith(target.href)) fail(`真点：点「${target.slug}」那一格落到 ${landed}`);
    console.log(`  真点 ${target.slug} → ${landed}`);
    await ctx.close();
  }
  res.links = r;
  console.log(`  货架 ${r.cells.map((c) => `${c.size} ${c.n} 格（最小 ${Math.round(c.min)}）`).join('，')}；货单 ${r.rows.map((c) => `${c.n} 行（最小 ${Math.round(c.min)}）`).join('，')}；Tab ${r.tab.map((x) => `${x.size} 走到 ${x.reached.length} 行`).join('，')}`);
  save();
}

// ———————————————— align：对齐、不横向溢出 ————————————————
if (need3D('align')) {
  console.log('对齐');
  for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) for (const lang of ['zh', 'en']) {
    const ctx = await newCtx(w, h);
    const page = await open(ctx, `?t=12:30&sweep=0&lang=${lang}`);
    const g = await geo(page);
    const bx = await boxes(page);
    const d = g.cells.map((c, i) => (bx[i] ? +Math.abs((c.nm.x + c.nm.w / 2) - (bx[i].x + bx[i].w / 2)).toFixed(2) : null));
    const worst = Math.max(...d.filter((x) => x != null));
    const row = { size: `${w}×${h}`, lang, dx: d, worst, overflow: g.sw > g.vw + 1, sw: g.sw };
    res.align.push(row);
    if (worst > 4) fail(`对齐 ${w}×${h} ${lang}：字和物件的中线最多差 ${worst} 像素`);
    if (row.overflow) fail(`对齐 ${w}×${h} ${lang}：页面横向溢出（${g.sw} > ${g.vw}）`);
    console.log(`  ${w}×${h} ${lang}：中线差 ${d.join(' / ')}（最多 ${worst}），${row.overflow ? '横向溢出' : '不溢出'}`);
    await ctx.close();
  }
  save();
}

// ———————————————— nogl：没有 WebGL、减少动效 ————————————————
if (ONLY.includes('nogl')) {
  console.log('没有 WebGL、减少动效');
  const r = {};
  {
    const ctx = await newCtx(390, 844, { init: () => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(String(t)) ? null : o.call(this, t, ...a); }; } });
    const page = await open(ctx, '?t=10:00');
    await page.waitForTimeout(400);
    const g = await geo(page);
    const t = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((a) => {
      const tile = a.querySelector('.tile'); const b = tile.getBoundingClientRect(); const cs = getComputedStyle(tile);
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { w: b.width, h: b.height, op: +cs.opacity, vis: cs.visibility, glyph: tile.textContent, hit: !!hit && hit.closest('a') === a, href: a.getAttribute('href') };
    }));
    const rows = await page.evaluate(() => document.querySelectorAll('[data-row]').length);
    await page.screenshot({ path: `${out}/没有WebGL-${ENGINE}.png`, fullPage: true });
    r.nogl = { state: g.state, tiles: t, rows };
    if (g.state !== 'fallback') fail(`没有 WebGL：货架状态是 ${g.state}`);
    if (t.length !== shop.length || t.some((x) => x.w < 20 || x.op < 0.9 || x.vis !== 'visible')) fail(`没有 WebGL：白格子不齐（${JSON.stringify(t.map((x) => [Math.round(x.w), x.op]))}）`);
    if (t.some((x) => !x.hit)) fail('没有 WebGL：有的格子点不着链接');
    if (rows !== shop.length) fail(`没有 WebGL：货单 ${rows} 行`);
    console.log(`  没有 WebGL：${g.state}，白格子 ${t.length} 个、都点得着 ${t.every((x) => x.hit)}，货单 ${rows} 行`);
    await ctx.close();
  }
  {
    const ctx = await newCtx(390, 844, { reduced: true });
    const page = await open(ctx, '?t=15:00', { wait: 'ready' });
    const seen = await page.evaluate(() => new Promise((res) => { const s = new Set(); const t0 = performance.now(); const f = () => { const a = window.__shelf.anim(); if (a) s.add(a); if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res([...s]); }; f(); }));
    const l = await light(page);
    r.reduced = { anims: seen, m: l.m };
    if (seen.includes('sweep') || seen.includes('flicker')) fail(`减少动效：开场还在扫（${seen.join('、')}）`);
    if (Math.abs(l.m - 900) > 0.01) fail(`减少动效：光不在现在（${l.m}）`);
    console.log(`  减少动效：动画 ${seen.length ? seen.join('、') : '没有'}，光停在 ${Math.floor(l.m / 60)}:${String(Math.round(l.m % 60)).padStart(2, '0')}`);
    await ctx.close();
  }
  res.nogl = r;
  save();
}

// ———————————————— others：别的页没动 ————————————————
if (ONLY.includes('others')) {
  console.log('别的页没动');
  if (!BEFORE) note('别的页：没给 BEFORE，不比');
  else for (const [w, h] of [[390, 844], [1440, 900]]) for (const path of ['/specimens/', '/artifacts/', '/codex/']) {
    const one = async (base) => {
      const ctx = await newCtx(w, h, { dpr: 1, reduced: true });
      const page = await ctx.newPage();
      await page.goto(`${base}${path}?lang=zh`, { waitUntil: 'load', timeout: 120000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1500);
      const b = await page.screenshot({ fullPage: true });
      await ctx.close();
      return b.toString('base64');
    };
    const a = await one(BASE), b = await one(BEFORE);
    const d = await A('diff', a, b, 2);
    const row = { size: `${w}×${h}`, path, frac: +d.frac.toFixed(6), n: d.n, px: d.size };
    res.others.push(row);
    if (d.frac > 0.001) { fail(`别的页 ${path} ${w}×${h}：跟改前差 ${(d.frac * 100).toFixed(3)}% 的像素（${JSON.stringify(d.size)}）`); writeFileSync(`${out}/别的页-${ENGINE}-${path.replace(/\//g, '')}-${w}-改后.png`, Buffer.from(a, 'base64')); }
    console.log(`  ${path} ${w}×${h}：差 ${d.n} 个像素（${(d.frac * 100).toFixed(4)}%）`);
  }
  save();
}

// ———————————————— first：货架第一帧 ————————————————
if (need3D('first')) {
  console.log('货架第一帧（从 DOMContentLoaded 算）');
  const runs = [['电脑 1440×900', 1440, 900, false, 1000], ['手机 390×844' + (ENGINE === 'chromium' ? ` CPU 降速 ${CPU} 倍` : ''), 390, 844, true, 2500]];
  for (const [label, w, h, cpu, limit] of runs) {
    const ms = [];
    let tier = '';
    for (let k = 0; k < 5; k++) {
      const ctx = await newCtx(w, h, { dpr: w < 600 ? 3 : 1 });
      const page = await open(ctx, '?t=10:00', { wait: 'ready', cpu });
      const v = await page.evaluate(() => [window.__shelf.firstFrameMs, window.__shelf.tier]);
      ms.push(Math.round(v[0])); tier = v[1];
      await ctx.close();
    }
    const sorted = [...ms].sort((a, b) => a - b), med = sorted[2];
    const row = { label, ms, median: med, limit, tier };
    res.first.push(row);
    if (ENGINE === 'chromium' && med > limit) fail(`第一帧 ${label}：中位 ${med} 毫秒（要 ≤ ${limit}）`);
    console.log(`  ${label}：${ms.join(' / ')} 毫秒，中位 ${med}（${tier} 档）`);
  }
  save();
}

await browser.close();

// —— 报告 ——
const md = [`# v3.9 验收（${ENGINE}）`, '', `网址 ${BASE}${BEFORE ? `，改前 ${BEFORE}` : ''}，${res.at}`, ''];
if (res.first.length) {
  md.push('## 货架第一帧（从 DOMContentLoaded 算，5 次）', '', '| | 每次（毫秒） | 中位 | 上限 | 档位 |', '|---|---|---|---|---|');
  for (const r of res.first) md.push(`| ${r.label} | ${r.ms.join(' / ')} | ${r.median} | ${ENGINE === 'chromium' ? r.limit : '只量'} | ${r.tier} |`);
}
if (res.day.length) {
  md.push('', '## 钉钟点：墙、饱和的颜色', '', '| 尺寸 | 语言 | 钟点 | 墙色 | 墙的相对亮度（最暗那点） | 朱红像素 | 别的饱和色 |', '|---|---|---|---|---|---|---|');
  for (const r of res.day) md.push(`| ${r.size} | ${r.lang} | ${r.t} | ${r.wall} | ${r.minL} | ${r.sat.red} | ${r.sat.bad} |`);
}
if (res.shadow.length) {
  md.push('', '## 影子对（每格物件包围盒右 / 左两条里比墙暗 6% 的像素；条不出自己那一格）', '',
    '判的是「单独摆」：货架上只摆这一样（?solo=），别的五样藏起来——早晚斜照的时候邻居的影子会拖进这一格。「整排」是六样都摆着量的，只写不判。', '');
  for (const s of res.shadow) {
    md.push(`### ${s.size}`, '', '| 钟点 | ' + s.per['07:00'].map((c) => c.slug).join(' | ') + ' |', '|---|' + s.per['07:00'].map(() => '---|').join(''));
    for (const t of Object.keys(s.per)) md.push(`| ${t} 单独摆 | ` + s.per[t].map((c) => `${c.right} / ${c.left}${c.ok ? '' : ' ✗'}`).join(' | ') + ' |');
    for (const t of Object.keys(s.whole || {})) md.push(`| ${t} 整排 | ` + s.whole[t].map((c) => `${c.right} / ${c.left}`).join(' | ') + ' |');
    md.push('');
  }
}
if (res.hours.length) {
  md.push('', '## 24 个整点（390 宽）', '', '| 钟点 | 光 | 方位 / 高度 | 墙 | 字背后最暗（墙的几成） | 货架里的影子 |', '|---|---|---|---|---|---|');
  for (const r of res.hours) md.push(`| ${r.t} | ${r.key} | ${r.az}° / ${r.el}° | ${r.wall} | ${(r.labelLow * 100).toFixed(1)}% | ${(r.darkFrac * 100).toFixed(1)}% |`);
}
if (res.still) md.push('', '## 静、点太阳', '', `- 停稳以后 3 秒：${res.still.idle.f0} → ${res.still.idle.f1} 帧`, `- 点太阳：${res.still.replay.dur} 秒走完，期间画了 ${res.still.replay.frames} 帧（${res.still.replay.fps} 帧每秒，${res.still.replay.tier} 档）；放到一半再点一下：${res.still.replay.mid === 'replay' ? '没重来' : res.still.replay.mid}；回来以后方位差 ${res.still.replay.dAz}°、高度差 ${res.still.replay.dEl}°`);
if (res.links) {
  md.push('', '## 入口', '', ...res.links.cells.map((c, i) => `- ${c.size}：货架 ${c.n} 格（最小边 ${Math.round(c.min)} 像素）、货单 ${res.links.rows[i].n} 行（最小边 ${Math.round(res.links.rows[i].min)} 像素）`));
  for (const t of res.links.tab) md.push(`- Tab ${t.size}：走到货单第 ${t.reached.map((x) => x + 1).join('、')} 行，停到货架格子 ${t.cells} 回，焦点圈 ${t.ring ? '都有' : '缺'}`);
  if (res.links.tap) md.push(`- WebKit iPhone 真点「${res.links.tap.slug}」：落到 ${res.links.tap.landed}`);
}
if (res.align.length) {
  md.push('', '## 对齐（字的中线 − 物件的中线，像素）', '', '| 尺寸 | 语言 | 每格 | 最多 | 横向溢出 |', '|---|---|---|---|---|');
  for (const r of res.align) md.push(`| ${r.size} | ${r.lang} | ${r.dx.join(' / ')} | ${r.worst} | ${r.overflow ? '是' : '否'} |`);
}
if (res.nogl) {
  md.push('', '## 没有 WebGL、减少动效', '');
  if (res.nogl.nogl) md.push(`- 没有 WebGL：状态 ${res.nogl.nogl.state}，白格子 ${res.nogl.nogl.tiles.length} 个（${res.nogl.nogl.tiles.map((x) => x.glyph).join('')}），都点得着：${res.nogl.nogl.tiles.every((x) => x.hit) ? '是' : '否'}，货单 ${res.nogl.nogl.rows} 行`);
  if (res.nogl.reduced) md.push(`- 减少动效：开场动画 ${res.nogl.reduced.anims.length ? res.nogl.reduced.anims.join('、') : '没有'}`);
}
if (res.others.length) {
  md.push('', '## 别的页（跟改前逐像素比，差 > 2 级算一个）', '', '| 页 | 尺寸 | 差的像素 | 占 |', '|---|---|---|---|');
  for (const r of res.others) md.push(`| ${r.path} | ${r.size} | ${r.n} | ${(r.frac * 100).toFixed(4)}% |`);
}
if (res.notes.length) md.push('', ...res.notes.map((n) => `- ${n}`));
md.push('', `## 没过的（${res.fails.length}）`, '', ...(res.fails.length ? res.fails.map((f) => `- ${f}`) : ['- 没有']));
writeFileSync(`${out}/v39-${ENGINE}.md`, md.join('\n') + '\n');
save();
console.log(res.fails.length ? `没过 ${res.fails.length} 项` : '全过');
process.exit(STRICT && res.fails.length ? 1 : 0);

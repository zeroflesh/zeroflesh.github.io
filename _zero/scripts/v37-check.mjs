// 零肉身造物 v3.7 验收（施工单 _ops/零肉身造物/v3.7施工单.md 的「测」）：光书、「进去」跟名字同一束光、片尾字幕、「开天」一色靛蓝 + 一点金。
// 几部分（ONLY 挑着跑）：
//   kaitian  「开天」停在展示位置的截图（中文、英文各一张；BEFORE 给了就把改前也截一张），脚本量：
//            除了太阳那一块，饱和像素（HSV 饱和度 ≥ 0.25、亮度 ≥ 0.15）的色相都落在靛蓝（235°）±25° 里；
//            整屏平均亮度（sRGB 亮度 Y'，满分 255）：手机不过 55、电脑不过 38（v4.1 施工单 384 定的：加了银河，比 v3.7 亮一点可以，别亮回 v3.6 的 90 / 74）；
//            不带字的那张（?still）上，太阳那块以外亮度过 200 的像素不到天的 0.5%；
//            地平线以下（除了片尾字幕的字，停在展示位置时它不在画面里）近黑、没有倒过来的字（有字、没字两张比，水里一点不差）。
//   shots    中文界面截图：每一幕停在展示位置（带「进去」）、第二第三幕写到一半、「开天」、片尾字幕（滑到底）、矮屏退路 B（375×667）、
//            四个栏目页标题、顶栏小字。
//   go       「进去」跟名字一个色：每一幕（中文、英文）名字那一块、「进去」那一块各自亮出来的颜色（有字减没字）取平均，色相差不超过 10°。
//   foot     片尾字幕：停在「开天」的展示位置，画面里看不到字幕；滑到底每一行都没折、没出屏，最后一行完整露在可见区域里
//            （手机：底下再留 90 像素给 iOS 26 的浮动工具栏）；「飞鸽传书」点得着。三个尺寸、中英文。
//   strokes  一笔不少：每个名字停稳以后，画面里的字（有字减没字）跟「光书一律摆成写完的样子」画出来的比，重合度 ≥ 0.98；
//            另外拿楷书笔画轮廓照同样的位置、大小直接画一遍（静态的字），量画面里的笔画盖住它几成（≥ 0.98）。
//   reverse  倒滑倒放：同一个 P（第二、第三幕写到一半），往前走到和往回走到的截图比（时钟定住），字那一块一样。
//   en       英文界面：第一到第六幕停在展示位置，跟改前（BEFORE）比，除了「ENTER」那一块，画面一样：名字那一层（有字减没字，亮 24 级以上算字；
//            一边算字、另一边也亮了 12 级以上就算重合）重合 ≥ 0.98，
//            整张图差超过 16 级的像素不到 0.5%（改前那一版门后的光按真实时间呼吸 ±2.8%，最亮那几处会差一点；改后带 ?t= 不呼吸）。
//   dom      真字还在 DOM 里：页面上搜得到「千手院」「赛博杂货铺」等。
// 跑法：node scripts/v37-check.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（kaitian、en 比）  ENGINE chromium | webkit  ONLY 几部分（逗号）  STRICT=0 只量不判
//   PW_MODULE 本地调试指到别的 playwright
// 结果写进 <输出目录>/v37-<内核>.json、.md，截图放在同一个目录。STRICT 下没过退出码 1。
const pwm = await import(process.env.PW_MODULE || 'playwright');
const pw = pwm.chromium ? pwm : pwm.default;
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const out = process.argv[2] || 'v37';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'kaitian,go,foot,strokes,reverse,en,dom,shots').split(',');
const STRICT = process.env.STRICT !== '0';
const REST = [1, 1.88, 2.88, 3.88, 4.88, 5.88, 7];
mkdirSync(out, { recursive: true });
const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), kaitian: [], go: [], foot: [], strokes: [], reverse: [], en: [], dom: [], shots: [], fails: [], notes: [] };
const fail = (m) => { res.fails.push(m); console.log(`  ✗ ${m}`); };
const save = () => writeFileSync(`${out}/v37-${ENGINE}.json`, JSON.stringify(res, null, 1));

// 楷书笔画（「一笔不少」拿它直接画静态的字）
const req = createRequire(new URL('../package.json', import.meta.url));
let KAIDIR = null;
try { KAIDIR = req.resolve('hanzi-writer-data/package.json').replace(/package\.json$/, ''); } catch { /* 没装就不画 */ }
const kaiData = (c) => (KAIDIR && existsSync(KAIDIR + c + '.json') ? JSON.parse(readFileSync(KAIDIR + c + '.json', 'utf8')) : null);

// SIZE=390x844 换主尺寸（本地拿 Chromium 学手机用）
const MAIN = process.env.SIZE ? (([w, h]) => ({ w, h }))(process.env.SIZE.split('x').map(Number)) : ENGINE === 'webkit' ? { w: 390, h: 844 } : { w: 1440, h: 900 };
const SMALL = { w: 375, h: 667 };
const launch = () => (ENGINE === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const browser = await launch();
async function newCtx(w, h, opener = true) {
  const phone = w < 600;
  const opts = phone
    ? (ENGINE === 'webkit' ? { ...pw.devices[w <= 375 ? 'iPhone SE' : 'iPhone 13'], viewport: { width: w, height: h } } : { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    : { viewport: { width: w, height: h }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext(opts);
  if (opener) await ctx.addInitScript(() => { try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ } });
  return ctx;
}
async function open(ctx, url) {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 120000 });
  // ?still 那张不搭字：不等字
  await page.waitForFunction((bare) => window.__zero && window.__zero.frames() >= 3 && (bare || (window.__zero.dust().on && (window.__zero.q?.()?.textReady ?? true))), /[?&]still/.test(url), { timeout: 240000 });
  return page;
}
const frames = (page, n = 4) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (page, file) => { const b = await page.screenshot(file ? { path: `${out}/${file}` } : {}); return b.toString('base64'); };
const dsf = (page) => page.evaluate(() => devicePixelRatio);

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
  const hueOf = (r, g, b) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360;
  const hdist = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  window.__ana = {
    /** 「开天」：整屏平均亮度、饱和像素的色相、地平线以下 */
    async kaitian(b64, o) {
      const im = await load(b64), d = im.data, W = im.width, H = im.height, s = o.scale;
      let sum = 0, lin = 0, sat = 0, inR = 0, below = [], exN = 0, skyN = 0, hot = 0;
      const out = [];
      const L = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum += Y; lin += 0.2126 * L(r) + 0.7152 * L(g) + 0.0722 * L(b);
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), S = mx > 0 ? (mx - mn) / mx : 0;
        const sun = o.sun && (x / s - o.sun[0]) ** 2 + (y / s - o.sun[1]) ** 2 <= o.sun[2] ** 2;
        if (S >= 0.25 && mx >= 0.15) {
          if (sun) exN++;
          else { sat++; const h = hueOf(r, g, b); if (hdist(h, 235) <= 25) inR++; else if (out.length < 400) out.push([x, y, Math.round(h)]); }
        }
        if (o.horizon && y / s > o.horizon + 4) below.push(Y * 255);
        if (o.horizon && y / s < o.horizon) { skyN++; if (!sun && Y * 255 > 200) hot++; }
      }
      below.sort((a, b) => a - b);
      return { meanLuma: +(sum / (W * H) * 255).toFixed(2), meanLin: +(lin / (W * H)).toFixed(5), satPx: sat, inRange: sat ? +(inR / sat).toFixed(5) : 1, outPx: sat - inR, sunPx: exN, hot: skyN ? +(hot / skyN).toFixed(6) : null, outSample: out.slice(0, 12),
        belowP99: below.length ? +below[Math.floor(below.length * 0.99)].toFixed(1) : null, belowMax: below.length ? +below[below.length - 1].toFixed(1) : null, belowMean: below.length ? +(below.reduce((a, v) => a + v, 0) / below.length).toFixed(2) : null };
    },
    /** 两张图逐像素差：mean、99.9 分位、差超过 16 级的比例；rects 不算（CSS 像素，乘 scale）；area 只看这一块 */
    async diff(a64, b64, o) {
      const A = await load(a64), B = await load(b64), s = o.scale;
      const W = Math.min(A.width, B.width), H = Math.min(A.height, B.height);
      const skip = (x, y) => (o.skip || []).some((r) => x / s >= r.x && x / s <= r.x + r.w && y / s >= r.y && y / s <= r.y + r.h);
      const area = o.area;
      let n = 0, sum = 0, big = 0; const hist = new Uint32Array(256);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (area && (x / s < area.x || x / s > area.x + area.w || y / s < area.y || y / s > area.y + area.h)) continue;
        if (skip(x, y)) continue;
        const i = (y * A.width + x) * 4, j = (y * B.width + x) * 4;
        const dd = Math.max(Math.abs(A.data[i] - B.data[j]), Math.abs(A.data[i + 1] - B.data[j + 1]), Math.abs(A.data[i + 2] - B.data[j + 2]));
        sum += dd; n++; hist[dd]++; if (dd > 16) big++;
      }
      let acc = 0, p999 = 0;
      for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= n * 0.999) { p999 = k; break; } }
      return { n, mean: n ? +(sum / n).toFixed(3) : 0, p999, big, bigFrac: n ? +(big / n).toFixed(6) : 0 };
    },
    /** 这一块里字的颜色：字亮出来的那些像素（有字比没字亮 12 级以上）在画面上是什么颜色，按亮出来多少加权平均；色相、饱和度 */
    async textColor(with64, without64, boxes, scale) {
      const A = await load(with64), B = await load(without64);
      return boxes.map((bx) => {
        if (!bx) return null;
        let r = 0, g = 0, b = 0, w = 0, n = 0;
        for (let y = Math.max(0, Math.floor(bx.y * scale)); y < Math.min(A.height, Math.ceil((bx.y + bx.h) * scale)); y++) {
          for (let x = Math.max(0, Math.floor(bx.x * scale)); x < Math.min(A.width, Math.ceil((bx.x + bx.w) * scale)); x++) {
            const i = (y * A.width + x) * 4;
            const la = 0.2126 * A.data[i] + 0.7152 * A.data[i + 1] + 0.0722 * A.data[i + 2];
            const lb = 0.2126 * B.data[i] + 0.7152 * B.data[i + 1] + 0.0722 * B.data[i + 2];
            const l = la - lb;
            if (l < 12) continue;
            r += A.data[i] * l; g += A.data[i + 1] * l; b += A.data[i + 2] * l; w += l; n++;
          }
        }
        if (!w) return { n: 0 };
        r /= w; g /= w; b /= w;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        return { n, rgb: [Math.round(r), Math.round(g), Math.round(b)], hue: +hueOf(r, g, b).toFixed(1), sat: +(mx > 0 ? (mx - mn) / mx : 0).toFixed(3) };
      });
    },
    hdist,
    /** 字的样子（有字减没字，亮度超过门槛的像素）两份比：交 / 并、交 / 第二份 */
    async maskIoU(a64, b64, h64, area, scale, thr = 24) {
      const A = await load(a64), B = await load(b64), Hh = await load(h64);
      let ia = 0, ib = 0, inter = 0, uni = 0;
      const lum = (im, i) => 0.2126 * Math.max(0, im.data[i] - Hh.data[i]) + 0.7152 * Math.max(0, im.data[i + 1] - Hh.data[i + 1]) + 0.0722 * Math.max(0, im.data[i + 2] - Hh.data[i + 2]);
      for (let y = Math.max(0, Math.floor(area.y * scale)); y < Math.min(A.height, Math.ceil((area.y + area.h) * scale)); y++) {
        for (let x = Math.max(0, Math.floor(area.x * scale)); x < Math.min(A.width, Math.ceil((area.x + area.w) * scale)); x++) {
          const i = (y * A.width + x) * 4;
          const a = lum(A, i) > thr, b = lum(B, i) > thr;
          if (a) ia++; if (b) ib++; if (a && b) inter++; if (a || b) uni++;
        }
      }
      return { a: ia, b: ib, iou: uni ? +(inter / uni).toFixed(4) : 1, cover: ib ? +(inter / ib).toFixed(4) : 1 };
    },
    /** 静态的字：楷书笔画轮廓照每个字在画面上的位置、大小直接填一遍，量画面里亮的笔画（有字减没字、亮过门槛）盖住它几成 */
    async staticCover(with64, without64, glyphs, scale, thr) {
      const A = await load(with64), Hh = await load(without64);
      const c = document.createElement('canvas'); c.width = A.width; c.height = A.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff';
      for (const g of glyphs) {
        // g.o：这个字的笔尖原点（基线左端）在屏幕上哪；g.e：一个 em 多少像素（往右、往上两个方向）
        x.setTransform(g.ex[0] * scale / 1024, g.ex[1] * scale / 1024, -g.ey[0] * scale / 1024, -g.ey[1] * scale / 1024, g.o[0] * scale, g.o[1] * scale);
        for (const d of g.s) { try { x.fill(new Path2D(d)); } catch { /* 跳过 */ } }
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      const ref = x.getImageData(0, 0, c.width, c.height).data;
      // 静态的字：盖住一半以上的像素算笔画
      const Wd = c.width, Hd = c.height;
      const lit = new Uint8Array(Wd * Hd);
      const bgL = (i) => 0.2126 * Hh.data[i] + 0.7152 * Hh.data[i + 1] + 0.0722 * Hh.data[i + 2];
      for (let i = 0, p = 0; p < Wd * Hd; p++, i += 4) {
        const l = 0.2126 * Math.max(0, A.data[i] - Hh.data[i]) + 0.7152 * Math.max(0, A.data[i + 1] - Hh.data[i + 1]) + 0.0722 * Math.max(0, A.data[i + 2] - Hh.data[i + 2]);
        // 亮底子上（名字压在太阳的光晕上）字叠上去亮不出 thr 那么多（通道到 255 就顶住了，字的颜色本来也没比光晕亮多少）：
        // 门槛降到剩下那截亮度的一半；另外颜色变了也算（暖金的字压在薰衣草白的光晕上，亮度差不多、颜色差得远）
        const dc = Math.hypot(A.data[i] - Hh.data[i], A.data[i + 1] - Hh.data[i + 1], A.data[i + 2] - Hh.data[i + 2]);
        lit[p] = l > Math.min(thr, Math.max(8, (255 - bgL(i)) * 0.5)) || dc > thr * 1.2 ? 1 : 0;
      }
      // 画面里亮的笔画往外扩：一个 CSS 像素上下（三倍屏扩 2 个设备像素）——取整、抗锯齿、距离场画的笔头比轮廓圆一点，差这么一点不算
      const R = Math.max(1, Math.round(scale * 0.6));
      const near = (p) => { const y = (p / Wd) | 0, x = p % Wd; for (let dy = -R; dy <= R; dy++) { const yy = y + dy; if (yy < 0 || yy >= Hd) continue; for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx >= 0 && xx < Wd && lit[yy * Wd + xx]) return true; } } return false; };
      // 底子已经快白了（亮度过 235）的地方量不了，不算，另外数出来
      let n = 0, hit = 0, bright = 0, miss = [];
      for (let y = 1; y < Hd - 1; y++) for (let xx = 1; xx < Wd - 1; xx++) {
        const p = y * Wd + xx;
        if (ref[p * 4 + 3] < 128) continue;
        if (bgL(p * 4) > 235) { bright++; continue; }
        n++;
        if (lit[p] || near(p)) hit++;
        else miss.push(p);
      }
      // 没盖住的多：把这一块画出来（白 = 静态的字、绿 = 画面里亮的笔画、红 = 没盖住），存一张看
      let dbg = null;
      if (n && hit / n < 0.98) {
        let x0 = Wd, y0 = Hd, x1 = 0, y1 = 0;
        for (let p = 0; p < Wd * Hd; p++) if (ref[p * 4 + 3] >= 128) { const yy = (p / Wd) | 0, xx = p % Wd; x0 = Math.min(x0, xx); y0 = Math.min(y0, yy); x1 = Math.max(x1, xx); y1 = Math.max(y1, yy); }
        x0 = Math.max(0, x0 - 12); y0 = Math.max(0, y0 - 12); x1 = Math.min(Wd - 1, x1 + 12); y1 = Math.min(Hd - 1, y1 + 12);
        const w = x1 - x0 + 1, h = y1 - y0 + 1, o = document.createElement('canvas'); o.width = w * 2; o.height = h;
        const ox = o.getContext('2d'), im = ox.createImageData(w * 2, h);
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
          const p = (yy + y0) * Wd + xx + x0, q = (yy * w * 2 + xx) * 4, q2 = q + w * 4, i = p * 4;
          im.data[q] = A.data[i]; im.data[q + 1] = A.data[i + 1]; im.data[q + 2] = A.data[i + 2]; im.data[q + 3] = 255;
          const r = ref[i + 3] >= 128, L = lit[p];
          im.data[q2] = r && !L ? 255 : r ? 200 : 0; im.data[q2 + 1] = L ? 200 : r ? 200 : 0; im.data[q2 + 2] = r && L ? 200 : 0; im.data[q2 + 3] = 255;
        }
        for (const p of miss) { const yy = ((p / Wd) | 0) - y0, xx = (p % Wd) - x0; const q2 = (yy * w * 2 + xx) * 4 + w * 4; im.data[q2] = 255; im.data[q2 + 1] = 0; im.data[q2 + 2] = 0; }
        ox.putImageData(im, 0, 0);
        dbg = o.toDataURL('image/png').split(',')[1];
      }
      return { n, bright, cover: n ? +(hit / n).toFixed(4) : null, dbg };
    },
  };
});
const A = (fn, ...args) => ana.evaluate(([fn, args]) => window.__ana[fn](...args), [fn, args]);

const md = [`# v3.7 验收（${ENGINE}）`, '', `网址 ${BASE}${BEFORE ? `，改前 ${BEFORE}` : ''}，${res.at}`, ''];
const boxOf = (page, id, lang) => page.evaluate(([id, lang]) => { const b = window.__zero.box?.(id, lang); return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null; }, [id, lang]);
const hide = async (page, on) => { await page.evaluate((on) => window.__zero.hideText(on), on); await frames(page, 4); };

// ———————— kaitian ————————
if (ONLY.includes('kaitian')) {
  console.log('「开天」压暗：');
  for (const lang of ['zh', 'en']) {
    const row = { lang, size: `${MAIN.w}x${MAIN.h}` };
    for (const [tag, base] of [['after', BASE], ...(BEFORE ? [['before', BEFORE]] : [])]) {
      const ctx = await newCtx(MAIN.w, MAIN.h);
      try {
        const page = await open(ctx, `${base}/?lang=${lang}&act=7&t=5`);
        await page.waitForTimeout(3500);
        await frames(page, 4);
        const meta = await page.evaluate(() => { const k = window.__zero.marks(); const m = window.__zero.marksAt?.(7, 5); return { sun: [k.sun.x, k.sun.y, k.sun.r * 2.1], horizon: m ? m.horizon : null }; });
        const scale = await dsf(page);
        const b64 = await shot(page, `开天-${ENGINE}-${lang}-${tag}.png`);
        const st = await A('kaitian', b64, { ...meta, scale });
        // 地平线以下有没有倒过来的字：有字、没字两张比（只看地平线以下）
        let refl = null;
        if (meta.horizon) {
          await hide(page, true);
          const h64 = await shot(page);
          await hide(page, false);
          refl = await A('diff', b64, h64, { scale, area: { x: 0, y: meta.horizon + 4, w: MAIN.w, h: MAIN.h } });
        }
        row[tag] = { ...st, horizon: meta.horizon, sun: meta.sun.map((v) => Math.round(v)), reflText: refl, errs: page.errs.slice(0, 3) };
        if (tag === 'after') {
          const bare = await open(ctx, `${base}/?lang=${lang}&act=7&t=5&still`);
          await bare.waitForTimeout(2500);
          await frames(bare, 4);
          row.bare = await A('kaitian', await shot(bare), { ...meta, scale });
          delete row.bare.outSample;
        }
      } catch (e) { row[tag] = { note: String(e).split('\n')[0].slice(0, 200) }; }
      await ctx.close();
    }
    const a = row.after, b = row.before;
    if (a && a.meanLuma != null) {
      row.drop = b && b.meanLuma ? +(1 - a.meanLuma / b.meanLuma).toFixed(3) : null;
      if (a.inRange < 0.995) fail(`开天 ${lang}：除了太阳，饱和像素只有 ${(a.inRange * 100).toFixed(2)}% 在靛蓝 ±25° 里`);
      // v4.1（施工单 384）：以前是「比改前亮 5% 就不过」，加了银河以后改成看绝对值：手机 ≤ 55、电脑 ≤ 38；太阳以外快到头的像素不到天的 0.5%
      const cap = MAIN.w < 600 ? 55 : 38;
      if (a.meanLuma > cap) fail(`开天 ${lang}：整屏平均亮度 ${a.meanLuma}，过了 ${cap}`);
      if (row.bare && row.bare.hot > 0.005) fail(`开天 ${lang}：不带字那张，太阳以外亮度过 200 的像素占天的 ${(row.bare.hot * 100).toFixed(2)}%`);
      if (a.belowP99 != null && a.belowP99 > 24) fail(`开天 ${lang}：地平线以下不够暗（99 分位 ${a.belowP99}）`);
      // 有字、没字两张，地平线以下差超过 16 级的像素：字的倒影会是成百上千个；几个是星（英文那句话由星聚成，藏字的时候那几颗星回天上去了）
      if (a.reflText && a.reflText.big > 30) fail(`开天 ${lang}：地平线以下有字的倒影（差超过 16 级的像素 ${a.reflText.big} 个）`);
    }
    res.kaitian.push(row);
    console.log(`  ${lang}：平均亮度 ${b?.meanLuma ?? '—'} → ${a?.meanLuma}（降 ${row.drop != null ? (row.drop * 100).toFixed(1) + '%' : '—'}），靛蓝 ±25° 里 ${a?.inRange != null ? (a.inRange * 100).toFixed(2) + '%' : '—'}（外头 ${a?.outPx} 个），地平线以下 99 分位 ${a?.belowP99}、最亮 ${a?.belowMax}，水里的字 ${a?.reflText ? a.reflText.big : '—'}`);
    save();
  }
}

// ———————— go：「进去」跟名字一个色 ————————
if (ONLY.includes('go')) {
  console.log('「进去」跟名字一个色：');
  for (const lang of ['zh', 'en']) {
    const ctx = await newCtx(MAIN.w, MAIN.h);
    for (let k = 2; k <= 6; k++) {
      const row = { lang, act: k };
      try {
        const page = await open(ctx, `${BASE}/?lang=${lang}&act=${REST[k - 1]}&t=5`);
        await page.waitForTimeout(1500);
        await frames(page, 4);
        const scale = await dsf(page);
        const nb = await boxOf(page, `a${k}`, lang), gb = await boxOf(page, `g${k}`, lang);
        const w64 = await shot(page, k === 2 || k === 6 ? null : null);
        await hide(page, true);
        const h64 = await shot(page);
        const [cn, cg] = await A('textColor', w64, h64, [nb, gb], scale);
        row.name = cn; row.go = cg; row.boxes = { name: nb, go: gb };
        // 两个都几乎没颜色（饱和度不到 0.06，白光）：色相没意义，算一个色
        row.dh = cn?.hue != null && cg?.hue != null ? (cn.sat < 0.06 && cg.sat < 0.06 ? 0 : +(await ana.evaluate(([a, b]) => window.__ana.hdist(a, b), [cn.hue, cg.hue])).toFixed(1)) : null;
        if (row.dh == null || row.dh > 10) fail(`进去 ${lang} 第${k}幕：名字 ${cn?.hue}°、进去 ${cg?.hue}°，差 ${row.dh}°`);
        await page.close();
      } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`进去 ${lang} 第${k}幕：${row.note}`); }
      res.go.push(row);
      console.log(`  ${lang} 第${k}幕：名字 ${row.name?.hue ?? '—'}°（${row.name?.rgb ?? ''}，饱和 ${row.name?.sat ?? ''}）、进去 ${row.go?.hue ?? '—'}°（${row.go?.rgb ?? ''}，饱和 ${row.go?.sat ?? ''}），色相差 ${row.dh ?? '—'}°`);
    }
    await ctx.close();
    save();
  }
}

// ———————— foot：片尾字幕 ————————
if (ONLY.includes('foot')) {
  console.log('片尾字幕：');
  for (const sz of [MAIN, SMALL]) for (const lang of ['zh', 'en']) {
    const row = { lang, size: `${sz.w}x${sz.h}` };
    const ctx = await newCtx(sz.w, sz.h);
    try {
      const page = await open(ctx, `${BASE}/?lang=${lang}&t=5`);
      const phone = sz.w < 600;
      await page.evaluate(() => window.__zero.to(7, 'index'));
      await page.waitForFunction(() => !window.__zero.gliding().on && window.__zero.P() > 6.999, null, { timeout: 90000 });
      await page.waitForTimeout(2000);
      const rest = await page.evaluate(() => ({ c: window.__zero.credits(), vh: innerHeight }));
      row.rest = { shift: rest.c.shift, top: Math.round(rest.c.box.top), vh: rest.vh, hidden: rest.c.box.top >= rest.vh - 0.5 };
      await shot(page, `片尾-${ENGINE}-${sz.w}x${sz.h}-${lang}-停在开天.png`);
      if (!row.rest.hidden) fail(`片尾 ${lang} ${row.size}：停在「开天」时字幕露出来了（顶在 ${row.rest.top}，屏高 ${rest.vh}）`);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(1500);
      const bot = await page.evaluate(() => {
        const c = window.__zero.credits();
        const lines = [...document.querySelectorAll('[data-credits] .cl')].filter((el) => el.offsetParent).map((el) => {
          el.style.whiteSpace = 'nowrap';
          const over = el.scrollWidth > el.clientWidth + 0.5;
          el.style.whiteSpace = '';
          const r = el.getBoundingClientRect(), lh = parseFloat(getComputedStyle(el).lineHeight);
          const t = [...el.childNodes].map((n) => (n.nodeType === 1 && getComputedStyle(n).display === 'none' ? '' : n.textContent)).join('').trim();
          return { t, top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, lh, fs: parseFloat(getComputedStyle(el).fontSize), over, wrapped: r.height > lh * 1.4 && !el.classList.contains('cr-mail') };
        });
        const a = document.querySelector('[data-credits] .cr-mail a');
        const ar = a.getBoundingClientRect();
        const hitEl = document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2);
        return { shift: c.shift, vh: innerHeight, vw: innerWidth, lines, mail: { top: ar.top, bottom: ar.bottom, h: ar.height, hit: !!hitEl && (hitEl === a || a.contains(hitEl)) } };
      });
      row.bottom = { shift: bot.shift, lines: bot.lines.map((l) => ({ t: l.t, h: Math.round(l.h), fs: l.fs, wrapped: l.wrapped, over: l.over })), mail: bot.mail };
      const keep = phone ? 90 : 0;
      const last = bot.lines[bot.lines.length - 1];
      for (const l of bot.lines) {
        if (l.wrapped || l.over) fail(`片尾 ${lang} ${row.size}：「${l.t}」折行了 / 放不下`);
        if (l.left < -0.5 || l.right > bot.vw + 0.5) fail(`片尾 ${lang} ${row.size}：「${l.t}」出屏`);
      }
      row.bottom.lastBottom = Math.round(last.bottom);
      row.bottom.room = Math.round(bot.vh - last.bottom);
      if (last.bottom > bot.vh - keep + 0.5) fail(`片尾 ${lang} ${row.size}：最后一行底边 ${Math.round(last.bottom)}，可见区域 ${bot.vh}（要留 ${keep}）`);
      if (!bot.mail.hit) fail(`片尾 ${lang} ${row.size}：「飞鸽传书」点不着`);
      await shot(page, `片尾-${ENGINE}-${sz.w}x${sz.h}-${lang}-滑到底.png`);
      row.errs = page.errs.slice(0, 3);
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`片尾 ${lang} ${row.size}：${row.note}`); }
    await ctx.close();
    res.foot.push(row);
    console.log(`  ${row.size} ${lang}：停在开天 ${row.rest?.hidden ? '看不到字幕' : '露出来了'}；滑到底 ${row.bottom ? row.bottom.lines.length + ' 行，折行 ' + row.bottom.lines.filter((l) => l.wrapped || l.over).length + '，最后一行离底 ' + row.bottom.room + ' 像素' : row.note}`);
    save();
  }
}

// ———————— strokes：一笔不少 ————————
if (ONLY.includes('strokes')) {
  console.log('一笔不少：');
  const ctx = await newCtx(MAIN.w, MAIN.h);
  const cases = [...[2, 3, 4, 5, 6].map((k) => ({ P: REST[k - 1], ids: [`a${k}`] })), { P: 7, ids: ['motto', 's0', 's1', 's2', 's3', 's4'] }];
  for (const cs of cases) {
    try {
      const page = await open(ctx, `${BASE}/?lang=zh&act=${cs.P}&t=5`);
      await page.waitForTimeout(cs.P >= 7 ? 3500 : 1500);
      await frames(page, 4);
      const scale = await dsf(page);
      const a64 = await shot(page);
      await page.evaluate(() => window.__zero.kaiFull(true)); await frames(page, 4);
      const b64 = await shot(page);
      await page.evaluate(() => window.__zero.kaiFull(false)); await frames(page, 4);
      await hide(page, true);
      const h64 = await shot(page);
      await hide(page, false);
      for (const id of cs.ids) {
        const row = { id, P: cs.P };
        const bx = await boxOf(page, id, 'zh');
        if (!bx) { row.note = '没有这份字的框'; res.strokes.push(row); continue; }
        const area = { x: bx.x - 4, y: bx.y - 4, w: bx.w + 8, h: bx.h + 8 };
        row.full = await A('maskIoU', a64, b64, h64, area, scale);
        // 静态的字：楷书笔画照每个字在画面上的位置、大小直接画
        const glyphs = await page.evaluate((id) => window.__zero.kaiGlyphs?.(id) ?? [], id);
        const g2 = glyphs.map((g) => ({ ...g, s: kaiData(g.ch)?.strokes ?? [] })).filter((g) => g.s.length);
        if (g2.length) row.static = await A('staticCover', a64, h64, g2, scale, 40);
        if (row.static?.dbg) { writeFileSync(`${out}/一笔不少-${ENGINE}-${id}.png`, Buffer.from(row.static.dbg, 'base64')); delete row.static.dbg; }
        if (row.full.iou < 0.98) fail(`一笔不少 ${id}：停稳以后跟写完的样子重合度 ${row.full.iou}`);
        if (row.static && row.static.cover != null && row.static.cover < 0.98) fail(`一笔不少 ${id}：静态的字有 ${((1 - row.static.cover) * 100).toFixed(1)}% 没被画面里的笔画盖住`);
        res.strokes.push(row);
        console.log(`  ${id}（P ${cs.P}）：跟写完的样子重合 ${row.full.iou}（盖住 ${row.full.cover}）；静态的字盖住 ${row.static?.cover ?? '—'}（${row.static?.n ?? 0} 个像素${row.static?.bright ? `，压在亮底子上量不了的 ${row.static.bright} 个不算` : ''}）`);
      }
      await page.close();
    } catch (e) { fail(`一笔不少 P ${cs.P}：${String(e).split('\n')[0].slice(0, 200)}`); }
    save();
  }
  await ctx.close();
}

// ———————— reverse：倒滑倒放 ————————
if (ONLY.includes('reverse')) {
  console.log('倒滑倒放：');
  for (const [k, P] of [[2, 1.72], [3, 2.72]]) {
    const row = { act: k, P };
    const ctx = await newCtx(MAIN.w, MAIN.h);
    try {
      const page = await open(ctx, `${BASE}/?lang=zh&t=5`);
      const scale = await dsf(page);
      const go = async (to, holdAt) => {
        if (holdAt != null) await page.evaluate((a) => window.__zero.ffHold(true, a), holdAt);
        await page.evaluate((t) => window.__zero.to(t, 'tick'), to);
        if (holdAt != null) await page.waitForFunction(() => window.__zero.ffHeld(), null, { timeout: 60000, polling: 30 });
        else await page.waitForFunction((t) => !window.__zero.gliding().on && Math.abs(window.__zero.P() - t) < 1e-3, to, { timeout: 60000 });
        await frames(page, 5);
      };
      const prev = REST[k - 2], next = REST[k - 1];
      await go(prev);
      await go(next, P);
      const pf = await page.evaluate(() => window.__zero.P());
      const f64 = await shot(page, `倒滑倒放-${ENGINE}-第${k}幕-往前.png`);
      await page.evaluate(() => window.__zero.ffHold(false));
      await page.waitForFunction((t) => !window.__zero.gliding().on && Math.abs(window.__zero.P() - t) < 1e-3, next, { timeout: 60000 });
      await go(prev, P);
      const pb = await page.evaluate(() => window.__zero.P());
      const b64 = await shot(page, `倒滑倒放-${ENGINE}-第${k}幕-往回.png`);
      await hide(page, true);
      const h64 = await shot(page);
      await hide(page, false);
      const bx = await boxOf(page, `a${k}`, 'zh');
      row.P = { forward: +pf.toFixed(5), back: +pb.toFixed(5) };
      row.frame = await A('diff', f64, b64, { scale });
      row.text = bx ? await A('maskIoU', f64, b64, h64, { x: bx.x - 6, y: bx.y - 6, w: bx.w + 12, h: bx.h + 12 }, scale) : null;
      if (!row.text || row.text.iou < 0.98) fail(`倒滑倒放 第${k}幕：同一个 P 往前、往回的字重合度 ${row.text?.iou}`);
      await page.close();
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`倒滑倒放 第${k}幕：${row.note}`); }
    await ctx.close();
    res.reverse.push(row);
    console.log(`  第${k}幕 P ${P}：往前停在 ${row.P?.forward}、往回停在 ${row.P?.back}；字重合 ${row.text?.iou ?? '—'}；整张图差 平均 ${row.frame?.mean ?? '—'}、超过 16 级的 ${row.frame?.big ?? '—'} 个`);
    save();
  }
}

// ———————— en：英文界面跟改前一样（除了 ENTER、页尾） ————————
if (ONLY.includes('en') && BEFORE) {
  console.log('英文界面跟改前比：');
  const ctxA = await newCtx(MAIN.w, MAIN.h), ctxB = await newCtx(MAIN.w, MAIN.h);
  for (let k = 1; k <= 6; k++) {
    const row = { act: k };
    try {
      const pa = await open(ctxA, `${BASE}/?lang=en&act=${REST[k - 1]}&t=5`);
      const pb = await open(ctxB, `${BEFORE}/?lang=en&act=${REST[k - 1]}&t=5`);
      await Promise.all([pa.waitForTimeout(2000), pb.waitForTimeout(2000)]);
      await frames(pa, 4); await frames(pb, 4);
      const scale = await dsf(pa);
      const a64 = await shot(pa, `英文-${ENGINE}-第${k}幕-改后.png`), b64 = await shot(pb, `英文-${ENGINE}-第${k}幕-改前.png`);
      // 不比的地方：ENTER（改后 3D 那份的框、改前页面上那个 ENTER），往外留 10 像素；顶栏 EN / 中文 那一小块（中文两个字换了常规粗细）
      const skip = [];
      const ga = k >= 2 ? await boxOf(pa, `g${k}`, 'en') : null;
      const gb = k >= 2 ? await pb.evaluate((k) => { const r = document.querySelector(`[data-go="${k}"]`)?.getBoundingClientRect(); return r && r.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, k) : null;
      for (const g of [ga, gb]) if (g) skip.push({ x: g.x - 10, y: g.y - 10, w: g.w + 20, h: g.h + 20 });
      const tg = await pa.evaluate(() => { const r = document.querySelector('.toggle')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
      if (tg) skip.push({ x: tg.x - 4, y: tg.y - 4, w: tg.w + 8, h: tg.h + 8 });
      row.diff = await A('diff', a64, b64, { scale, skip });
      row.skip = skip.length;
      // 字那一层另比（有字减没字）：改前那一版门后的光在呼吸（真实时间，±2.8%），整张图的亮处会差一点；字本身不受它影响
      await hide(pa, true); await hide(pb, true);
      const ah = await shot(pa), bh = await shot(pb);
      const nb = k >= 2 ? await boxOf(pa, `a${k}`, 'en') : await boxOf(pa, 'wmA', 'en');
      if (nb) {
        const area = { x: nb.x - 8, y: nb.y - 8, w: nb.w + 16, h: nb.h + 16 };
        const ta = await A('maskIoU', a64, a64, ah, area, scale), tb = await A('maskIoU', b64, b64, bh, area, scale);
        // 两份「有字减没字」比：拿改后的字当 a、改前的字当 b（没字那张各用各的）
        row.text = await ana.evaluate(async ([a64, ah, b64, bh, area, scale]) => {
          const load = async (b) => { const bl = await (await fetch('data:image/png;base64,' + b)).blob(); const bm = await createImageBitmap(bl); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
          const [A1, A0, B1, B0] = await Promise.all([load(a64), load(ah), load(b64), load(bh)]);
          let ia = 0, ib = 0, inter = 0, uni = 0;
          const L = (X, Y, i) => 0.2126 * Math.max(0, X.data[i] - Y.data[i]) + 0.7152 * Math.max(0, X.data[i + 1] - Y.data[i + 1]) + 0.0722 * Math.max(0, X.data[i + 2] - Y.data[i + 2]);
          // 字的像素 = 有字比没字亮 24 级以上；一边算字、另一边也亮了 12 级以上就算重合（改前那一版门后的光在呼吸，有字、没字两张隔几百毫秒，
          // 门边上的底子差一两级，字边上那一圈正好卡在 24 上下的像素会来回跳——只算真少了一笔、多了一笔那种）
          for (let y = Math.max(0, Math.floor(area.y * scale)); y < Math.min(A1.height, Math.ceil((area.y + area.h) * scale)); y++) for (let x = Math.max(0, Math.floor(area.x * scale)); x < Math.min(A1.width, Math.ceil((area.x + area.w) * scale)); x++) {
            const i = (y * A1.width + x) * 4;
            const la = L(A1, A0, i), lb = L(B1, B0, i);
            const a = la > 24, b = lb > 24;
            if (a) ia++; if (b) ib++;
            if (a || b) { uni++; if (la > 12 && lb > 12) inter++; }
          }
          return { a: ia, b: ib, iou: uni ? +(inter / uni).toFixed(4) : 1 };
        }, [a64, ah, b64, bh, area, scale]);
        void ta; void tb;
      }
      if (row.text && row.text.iou < 0.98) fail(`英文 第${k}幕：名字跟改前比重合度 ${row.text.iou}`);
      if (row.diff.bigFrac > 0.005) fail(`英文 第${k}幕：跟改前比，差超过 16 级的像素占 ${(row.diff.bigFrac * 100).toFixed(3)}%`);
      await pa.close(); await pb.close();
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`英文 第${k}幕：${row.note}`); }
    res.en.push(row);
    console.log(`  第${k}幕：平均差 ${row.diff?.mean ?? '—'}、99.9 分位 ${row.diff?.p999 ?? '—'}、差超过 16 级的 ${row.diff?.big ?? '—'} 个（${row.diff ? (row.diff.bigFrac * 100).toFixed(3) + '%' : row.note}）；名字那一层重合 ${row.text?.iou ?? '—'}`);
    save();
  }
  await ctxA.close(); await ctxB.close();
}

// ———————— dom：真字还在 DOM 里 ————————
if (ONLY.includes('dom')) {
  const ctx = await newCtx(MAIN.w, MAIN.h);
  try {
    const page = await open(ctx, `${BASE}/?lang=zh&act=7&t=5`);
    const r = await page.evaluate(() => {
      const words = ['千手院', '赛博杂货铺', '标本', '文物', '法典', '零肉身造物'];
      const txt = document.body.textContent || '';
      return words.map((w) => ({ w, inDom: txt.includes(w), find: typeof window.find === 'function' ? (getSelection()?.removeAllRanges(), window.find(w)) : null }));
    });
    res.dom = r;
    for (const x of r) if (!x.inDom) fail(`DOM 里找不到「${x.w}」`);
    console.log(`真字在 DOM 里：${r.map((x) => `${x.w}${x.inDom ? '✓' : '✗'}${x.find == null ? '' : x.find ? '（页内搜索找得到）' : '（页内搜索没找到）'}`).join('、')}`);
  } catch (e) { fail(`DOM：${String(e).split('\n')[0].slice(0, 200)}`); }
  await ctx.close();
  save();
}

// ———————— shots：中文界面截图 ————————
if (ONLY.includes('shots')) {
  console.log('中文界面截图：');
  const list = [];
  const ctx = await newCtx(MAIN.w, MAIN.h);
  for (const [name, P] of [['首屏', 1], ['第二幕', 1.88], ['第三幕', 2.88], ['第四幕', 3.88], ['第五幕', 4.88], ['第六幕', 5.88], ['开天', 7], ['第二幕写到一半', 1.72], ['第三幕写到一半', 2.72], ['开天写到一半', 6.8]]) {
    try {
      const page = await open(ctx, `${BASE}/?lang=zh&act=${P}&t=5`);
      await page.waitForTimeout(P >= 6.8 ? 3500 : 1500);
      await frames(page, 4);
      const f = `中文-${ENGINE}-${MAIN.w}x${MAIN.h}-${name}.png`;
      await shot(page, f);
      list.push({ name, P, file: f, comets: await page.evaluate(() => window.__zero.comets?.() ?? null), errs: page.errs.slice(0, 3) });
      if (name === '首屏') {
        // 顶栏小字（思源黑体常规）
        const hb = await page.evaluate(() => { const r = document.querySelector('.hd-row')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; });
        if (hb) { await page.screenshot({ path: `${out}/中文-${ENGINE}-顶栏.png`, clip: hb }); list.push({ name: '顶栏小字', file: `中文-${ENGINE}-顶栏.png` }); }
      }
      await page.close();
    } catch (e) { list.push({ name, P, note: String(e).split('\n')[0].slice(0, 200) }); }
  }
  await ctx.close();
  // 矮屏退路 B（375×667）：点「目录」。v3.7 片尾字幕挪到水里以后，375×667 那句话下面到水面那截天够摆浑天仪，名字照规矩挂在天上了；
  // 退路 B 用 ?list 硬切过去截（竖排名单是光书、不写、淡进来）
  {
    const c2 = await newCtx(SMALL.w, SMALL.h);
    try {
      const page = await open(c2, `${BASE}/?lang=zh&list&t=5`);
      await page.evaluate(() => window.__zero.to(7, 'index'));
      await page.waitForFunction(() => !window.__zero.gliding().on && window.__zero.P() > 6.999, null, { timeout: 90000 });
      await page.waitForTimeout(1200);
      const mode = await page.evaluate(() => window.__zero.names().mode);
      if (mode === 'list') { await page.click('[data-index]'); await page.waitForTimeout(1500); }
      const f = `中文-${ENGINE}-375x667-退路B.png`;
      await shot(page, f);
      list.push({ name: '矮屏退路 B', file: f, mode });
    } catch (e) { list.push({ name: '矮屏退路 B', note: String(e).split('\n')[0].slice(0, 200) }); }
    await c2.close();
  }
  // 四个栏目页标题
  {
    const c3 = await newCtx(MAIN.w, MAIN.h, false);
    const page = await c3.newPage();
    for (const p of ['zahuopu', 'specimens', 'artifacts', 'codex']) {
      try {
        await page.goto(`${BASE}/${p}/?lang=zh`, { waitUntil: 'load', timeout: 60000 });
        await page.waitForTimeout(1300);
        const f = `栏目页-${ENGINE}-${p}.png`;
        await page.screenshot({ path: `${out}/${f}`, clip: { x: 0, y: 0, width: MAIN.w, height: Math.min(MAIN.h, MAIN.w < 600 ? 520 : 560) } });
        const svg = await page.evaluate(() => !!document.querySelector('.kai-h1') && document.querySelector('h1 [data-l="zh"] .sr')?.textContent);
        list.push({ name: `栏目页 ${p}`, file: f, svg });
      } catch (e) { list.push({ name: `栏目页 ${p}`, note: String(e).split('\n')[0].slice(0, 200) }); }
    }
    await c3.close();
  }
  res.shots = list;
  console.log(`  ${list.length} 张：${list.map((x) => x.name + (x.note ? '（' + x.note + '）' : '')).join('、')}`);
  save();
}

await browser.close();
// —— 报告 ——
md.push('## 「开天」压暗', '', '| 语言 | 改前平均亮度 | 改后 | 降了 | 饱和像素在靛蓝 ±25° 里 | 外头几个 | 地平线以下 99 分位 / 最亮 | 水里的字（差 > 16 级的像素） | 不带字：太阳以外过 200 的 |', '|---|---|---|---|---|---|---|---|---|');
for (const r of res.kaitian) md.push(`| ${r.lang} | ${r.before?.meanLuma ?? '—'} | ${r.after?.meanLuma ?? '—'} | ${r.drop != null ? (r.drop * 100).toFixed(1) + '%' : '—'} | ${r.after?.inRange != null ? (r.after.inRange * 100).toFixed(2) + '%' : '—'} | ${r.after?.outPx ?? '—'} | ${r.after?.belowP99 ?? '—'} / ${r.after?.belowMax ?? '—'} | ${r.after?.reflText?.big ?? '—'} | ${r.bare?.hot != null ? (r.bare.hot * 100).toFixed(3) + '%' : '—'} |`);
md.push('', '## 「进去」跟名字一个色', '', '| 语言 | 幕 | 名字 | 进去 | 色相差 |', '|---|---|---|---|---|');
for (const r of res.go) md.push(`| ${r.lang} | ${r.act} | ${r.name?.hue ?? '—'}° ${r.name?.rgb ? `(${r.name.rgb})` : ''} | ${r.go?.hue ?? '—'}° ${r.go?.rgb ? `(${r.go.rgb})` : ''} | ${r.dh ?? '—'}° |`);
md.push('', '## 片尾字幕', '', '| 尺寸 | 语言 | 停在开天看得到字幕吗 | 滑到底几行 | 折行 | 最后一行离可见区域底边 | 飞鸽传书点得着 |', '|---|---|---|---|---|---|---|');
for (const r of res.foot) md.push(`| ${r.size} | ${r.lang} | ${r.rest ? (r.rest.hidden ? '看不到' : '露出来了') : '—'} | ${r.bottom?.lines.length ?? '—'} | ${r.bottom ? r.bottom.lines.filter((l) => l.wrapped || l.over).length : '—'} | ${r.bottom?.room ?? '—'} 像素 | ${r.bottom?.mail.hit ? '是' : '否'} |`);
md.push('', '## 一笔不少', '', '| 字 | 跟写完的样子重合（交 / 并） | 静态的字被盖住 | 量了几个像素 / 压在亮底子上不算的 |', '|---|---|---|---|');
for (const r of res.strokes) md.push(`| ${r.id} | ${r.full?.iou ?? r.note ?? '—'} | ${r.static?.cover ?? '—'} | ${r.static ? `${r.static.n} / ${r.static.bright ?? 0}` : '—'} |`);
md.push('', '## 倒滑倒放', '', '| 幕 | 往前停在 | 往回停在 | 字重合 | 整张图平均差 |', '|---|---|---|---|---|');
for (const r of res.reverse) md.push(`| ${r.act} | ${r.P?.forward ?? '—'} | ${r.P?.back ?? '—'} | ${r.text?.iou ?? '—'} | ${r.frame?.mean ?? '—'} |`);
if (res.en.length) {
  md.push('', '## 英文界面跟改前比（ENTER、顶栏 EN / 中文 那一小块不比；改前那一版门后的光在呼吸，亮处会差一点）', '', '| 幕 | 平均差 | 99.9 分位 | 差 > 16 级的像素 | 名字那一层重合 |', '|---|---|---|---|---|');
  for (const r of res.en) md.push(`| ${r.act} | ${r.diff?.mean ?? '—'} | ${r.diff?.p999 ?? '—'} | ${r.diff ? `${r.diff.big}（${(r.diff.bigFrac * 100).toFixed(3)}%）` : r.note} | ${r.text?.iou ?? '—'} |`);
}
md.push('', `## 没过的（${res.fails.length}）`, '', ...(res.fails.length ? res.fails.map((f) => `- ${f}`) : ['- 没有']));
writeFileSync(`${out}/v37-${ENGINE}.md`, md.join('\n') + '\n');
save();
console.log(res.fails.length ? `没过 ${res.fails.length} 项` : '全过');
process.exit(STRICT && res.fails.length ? 1 : 0);

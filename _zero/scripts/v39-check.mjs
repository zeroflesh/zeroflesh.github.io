// 零肉身造物 v4.0 验收：赛博杂货铺「白昼」（v3.9，施工单 _ops/零肉身造物/v3.9施工单.md 的「测」）+ 六样货换成手机图标的「立体孪生」（v4.0，施工单 383）。
// 文件名还叫 v39-check：工作流按这个名字叫它，结果也照旧叫 v39-<内核>.json / .md。
// 几部分（ONLY 挑着跑，逗号隔开）：
//   shots   钉钟点截图：?t= 07:00、10:00、12:30、15:00、17:45、19:00、23:00 × 390×844（手机）、1440×900 × 中文、英文；标题楷书 / 细黑各一张
//   day     是白天：每张钉钟点的图，货架外几个墙上的点，相对亮度白天 ≥ 0.9、夜里 ≥ 0.78；六样货以外的地方（墙、搁板、影子）没有饱和的颜色
//           （HSV 的 S ≥ 0.35 且 V ≥ 0.3）；每个钟点每样货都认得出来（扳平了跟六个手机图标比，最像的就是它自己那个）
//   twins   摆件对图标：10:00，每样货的正面扳平，跟手机上用的那个图标文件（现从各自的网址、仓库取）比——颜色差（ΔE）够小、最像的是它自己、
//           跟第二像的拉得开；垫底的平面图标（src/shelf/icons）也跟手机图标是同一张。出图：货架整张、「摆件 | 手机图标」并排，一样一张、合起来一张
//   shadow  影子对：07:00 每格物件包围盒右边那一条（宽取包围盒的 60%、高跟包围盒一样、不出自己那一格）里比墙暗 6% 以上的像素，是左边那一条的 3 倍以上；
//           17:45 反过来；12:30 两边差不多（大的不超过小的 3 倍）
//   hours   24 个整点（390 宽）：货架那块里、六样货以外都数得到影子；字背后那一小块（字先藏起来）的亮度都 ≥ 墙的 97%；顺手出一张 24 格的拼图
//   still   静：停稳以后 3 秒里帧数不涨；点太阳：3 ± 0.3 秒走完，回到点之前的光（方位、高度差 < 0.5°）
//   links   入口：货架六格、货单六行的 href 跟 tools.ts 一致；点得着的面积 ≥ 44×44；Tab 走得到货单每一行（货架那几格不进 Tab）、焦点圈看得见；
//           WebKit iPhone 尺寸真点一格，落到那个工具的页面
//   align   对齐：390、768、1440 三个宽度，每格字的中线跟物件的中线差 ≤ 4 像素；页面不横向溢出
//   nogl    没有 WebGL（getContext 弄坏）：平面图标在（六张都解得开）、链接能点、货单在；减少动效：开场不扫
//   others  别的页没动：标本、文物、法典各一张整页图（390、1440），跟改前（BEFORE）逐像素比，差的像素 ≤ 0.1%
//   first   货架第一帧（从 DOMContentLoaded 算，各 5 次取中位）：电脑 1440×900 ≤ 1 秒；手机尺寸 CPU 降速 4 倍 ≤ 2.5 秒（只 Chromium 能降速、判；别的内核只量）；
//           同一台机器上跟 v3.9（OLD，默认拿仓库根目录那份还没换的产物现起一个）一轮新一轮旧地比：第一帧、点太阳那 3 秒的帧率、页面一共多大
//   （最后接着跑 v41-check.mjs：首页「开天」那片天，v4.1）
//   home    加到主屏幕：gongshi 三个页面（线上）× 中英——manifest、主屏名字、每张图标的尺寸和透明、Chromium 再问一句能不能装；照系统的裁法拼一张主屏幕
// 跑法：node scripts/v39-check.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（others 比）  OLD v3.9 的网址（first 比）  ENGINE chromium | webkit | firefox  ONLY 几部分  STRICT=0 只量不判
//   PW_MODULE 本地调试指到别的 playwright  CHANNEL 本地调试用 msedge / chrome  CPU Chromium 的降速倍数（默认 4）  PHONE_DPR 手机截图几倍屏（默认 2）
// 结果写进 <输出目录>/v39-<内核>.json、.md，截图放同一个目录。STRICT 下没过退出码 1。
const pwm = await import(process.env.PW_MODULE || 'playwright');
const pw = pwm.chromium ? pwm : pwm.default;
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const out = process.argv[2] || 'v39';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY || 'shots,day,twins,shadow,hours,still,links,align,nogl,others,first,home').split(',');
const STRICT = process.env.STRICT !== '0';
const CPU = Number(process.env.CPU ?? 4);
const PHONE_DPR = Number(process.env.PHONE_DPR ?? 2);
const TIMES = ['07:00', '10:00', '12:30', '15:00', '17:45', '19:00', '23:00'];
mkdirSync(out, { recursive: true });
const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), shots: [], day: [], twins: [], shadow: [], hours: [], still: null, links: null, align: [], nogl: null, others: [], first: [], speed: [], home: [], fails: [], notes: [] };
const fail = (m) => { res.fails.push(m); console.log(`  ✗ ${m}`); };
const note = (m) => { res.notes.push(m); console.log(`  · ${m}`); };
const save = () => writeFileSync(`${out}/v39-${ENGINE}.json`, JSON.stringify(res, null, 1));

// —— tools.ts 里那六样货（照构建插件的办法：rolldown 在内存里打成 ESM 再读） ——
const root = fileURLToPath(new URL('../', import.meta.url));
async function loadTs(rel) {
  const { rolldown } = await import('rolldown');
  const b = await rolldown({ input: root + rel, platform: 'node', logLevel: 'silent' });
  const { output } = await b.generate({ format: 'esm' });
  await b.close?.();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
}
const { shop } = process.env.SHOP_JSON ? JSON.parse(readFileSync(process.env.SHOP_JSON, 'utf8')) : await loadTs('src/data/tools.ts');
/** 手机上用的就是这几个文件（取不到就拿 src/shelf/icons 里那份平面的顶，报告里写一笔） */
const PHONE_ICON = {
  gongshi: 'https://qianshoulab.github.io/gongshi/icon-512.png',
  inch: 'https://qianshoulab.github.io/gongshi/inch/icon-512.png',
  tp: 'https://qianshoulab.github.io/gongshi/tp/icon-512.png',
  qianye: 'https://raw.githubusercontent.com/QIANSHOULAB/qianye/main/ios/Yiye/Resources/Assets.xcassets/AppIcon.appiconset/icon-1024.png',
  baozuseng: 'https://qianshoulab.github.io/baozuseng/icon-512.png',
  tiexie: 'https://qianshoulab.github.io/tiexie/apple-touch-icon.png',
};

const kids = [];                         // 这里起的别的程序（假屏幕、旧版那台小服务器）：走之前关掉
process.on('exit', () => { for (const k of kids) try { k.kill(); } catch { /* 已经没了 */ } });
const glName = async (b) => {
  const p = await b.newPage();
  const r = await p.evaluate(() => { try { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) || '有' : ''; } catch { return ''; } });
  await p.close();
  return r;
};
/** Firefox 无头的时候在没有显卡的机器上没有 WebGL（v3.9 那回 3D 整个跳过了）：开一块假屏幕（Xvfb）有头地跑，GL 走软件渲染；还不行就老老实实无头 */
async function launchFirefox() {
  const prefs = { 'webgl.force-enabled': true, 'webgl.disabled': false };
  const plain = await pw.firefox.launch({ firefoxUserPrefs: prefs });
  if (process.platform !== 'linux' || await glName(plain)) return plain;
  const x = spawn('Xvfb', [':97', '-screen', '0', '1600x1400x24', '+extension', 'GLX'], { stdio: 'ignore' });
  let dead = false;
  x.on('error', () => { dead = true; }); x.on('exit', () => { dead = true; });
  kids.push(x);
  await new Promise((r) => setTimeout(r, 2000));
  if (dead) { note('Firefox：假屏幕（Xvfb）起不来'); return plain; }
  const env = { ...process.env, DISPLAY: ':97', LIBGL_ALWAYS_SOFTWARE: '1' };
  const tries = [['EGL', {}], ['GLX', { 'gfx.x11-egl.force-disabled': true }], ['装上 Mesa，EGL', {}, true], ['装上 Mesa，GLX', { 'gfx.x11-egl.force-disabled': true }]];
  for (const [how, more, apt] of tries) {
    if (apt) {
      if (!process.env.GITHUB_ACTIONS) break;                 // 只在工作流那种一次性机器上装（Ubuntu 自己的包）
      await new Promise((r) => { const a = spawn('sudo', ['-n', 'apt-get', 'install', '-y', '-q', 'libegl1', 'libgl1', 'libgles2', 'libegl-mesa0', 'libglx-mesa0', 'libgl1-mesa-dri'], { stdio: 'ignore' }); a.on('error', r); a.on('exit', r); });
    }
    let b = null;
    try { b = await pw.firefox.launch({ headless: false, firefoxUserPrefs: { ...prefs, ...more }, env }); } catch (e) { console.log(`  · Firefox 有头（${how}）起不来：${String(e).split('\n')[0].slice(0, 160)}`); continue; }
    const r = await glName(b);
    console.log(`  · Firefox 有头（${how}）：${r || '没有 WebGL'}`);
    if (r) { note(`Firefox 在假屏幕上有头地跑，WebGL 是 ${r}（${how}）`); await plain.close(); return b; }
    await b.close();
  }
  return plain;
}
const launch = () => (ENGINE === 'webkit' ? pw.webkit.launch()
  : ENGINE === 'firefox' ? launchFirefox()
    : pw.chromium.launch({ channel: process.env.CHANNEL || undefined, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.CHANNEL ? ['--enable-gpu'] : [])] }));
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
  await page.goto(`${o.base ?? BASE}/zahuopu/${q}`, { waitUntil: 'load', timeout: 120000 });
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
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  /** 线性 RGB（0..1）→ CIE Lab（D65） */
  const lab = (r, g, b) => { const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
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
    /** 饱和的像素（S ≥ 0.35 且 V ≥ 0.3）有几个（只看 area 里，skip 里的框不算） */
    async sat(b64, k, skip, area) {
      const I = await load(b64); let bad = 0, n = 0; const where = [];
      const sk = skip.map((r) => box(I, r, k));
      const ar = box(I, area, k);
      for (let y = ar.y0; y < ar.y1; y++) for (let x = ar.x0; x < ar.x1; x++) {
        if (sk.some((b) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1)) continue;
        const i = (y * I.width + x) * 4, r = I.data[i] / 255, g = I.data[i + 1] / 255, bl = I.data[i + 2] / 255;
        const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), v = mx, s = mx ? (mx - mn) / mx : 0;
        n++;
        if (s < 0.35 || v < 0.3) continue;
        bad++; if (where.length < 6) where.push([Math.round(x / k), Math.round(y / k), '#' + [r, g, bl].map((q) => Math.round(q * 255).toString(16).padStart(2, '0')).join('')]);
      }
      return { bad, n, where };
    },
    /** 图标先放好（一次，后面按名字取）：[[名字, base64, mime]] */
    async icons(list) {
      window.__icons = {};
      for (const [slug, b64, mime] of list) { const im = new Image(); im.src = `data:${mime};base64,${b64}`; await im.decode(); window.__icons[slug] = im; }
      return Object.fromEntries(Object.entries(window.__icons).map(([k, im]) => [k, [im.naturalWidth, im.naturalHeight]]));
    },
    /** 摆件的正面扳平（face：左上、右上、左下三个角，CSS 像素）→ 24×24 的色块，跟每个图标的色块比：
     *  raw 颜色差（ΔE76 的平均；浮起来的东西斜着看会错开一点，所以每一格跟图标上同一格和它周围八格里最像的那格比）；
     *  fit 位置也卡死，先按每个通道一个系数把光的冷暖、明暗抹平再比（认不认得出来看这个） */
    async twin(b64, k, faces, order) {
      const I = await load(b64), N = 24, S = 6;
      const inside = (u, v) => Math.pow(Math.abs(u), 5) + Math.pow(Math.abs(v), 5) < 0.62;      // 圆角、棱上的倒角不比（图标是平的，没有那一圈）
      const cellsOf = (get) => {
        const o = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          if (!inside(((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1)) { o.push(null); continue; }
          const a = [0, 0, 0];
          for (let q = 0; q < S; q++) for (let p = 0; p < S; p++) { const c = get((i + (p + 0.5) / S) / N, (j + (q + 0.5) / S) / N); for (let m = 0; m < 3; m++) a[m] += lin(c[m]); }
          o.push(a.map((x) => x / (S * S)));
        }
        return o;
      };
      const px = (D, w, h, x, y) => { const x0 = Math.max(0, Math.min(w - 1, Math.round(x - 0.5))), y0 = Math.max(0, Math.min(h - 1, Math.round(y - 0.5))), i = (y0 * w + x0) * 4; return [D[i], D[i + 1], D[i + 2]]; };
      const ic = order.map((slug) => {
        const n = N * S, c = document.createElement('canvas'); c.width = c.height = n;
        const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(window.__icons[slug], 0, 0, n, n);
        const D = x.getImageData(0, 0, n, n).data;
        return cellsOf((u, v) => px(D, n, n, u * n, v * n));
      });
      const dE = (P, Q, g) => { let s = 0, n = 0; P.forEach((a, i) => { const b = Q[i]; if (!a || !b) return; const p = lab(...a.map((x, c) => Math.min(1, x * g[c]))), q = lab(...b); s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); n++; }); return s / n; };
      const near = (P, Q) => {
        const L2 = Q.map((b) => b && lab(...b)); let s = 0, n = 0;
        P.forEach((a, i) => { if (!a) return; const p = lab(...a), y = Math.floor(i / N), x = i % N; let m = Infinity; for (let j = -1; j <= 1; j++) for (let h = -1; h <= 1; h++) { const q = x + h < 0 || x + h >= N ? null : L2[(y + j) * N + x + h]; if (q) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); } if (m < Infinity) { s += m; n++; } });
        return s / n;
      };
      return faces.map((f) => {
        if (!f) return null;
        const [tl, tr, bl] = f, face = cellsOf((u, v) => px(I.data, I.width, I.height, (tl[0] + (tr[0] - tl[0]) * u + (bl[0] - tl[0]) * v) * k, (tl[1] + (tr[1] - tl[1]) * u + (bl[1] - tl[1]) * v) * k));
        return ic.map((B) => {
          const g = [0, 1, 2].map((c) => { let ab = 0, aa = 0; face.forEach((a, i) => { if (a && B[i]) { ab += a[c] * B[i][c]; aa += a[c] * a[c]; } }); return Math.max(0.4, Math.min(3, ab / Math.max(1e-6, aa))); });
          return { raw: +near(face, B).toFixed(2), fit: +dE(face, B, g).toFixed(2) };
        });
      });
    },
    /** 垫底的平面图标跟手机图标差多少（中间那一块，ΔE 的平均） */
    async flatSame(order) {
      const get = (im) => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 96, 96); return x.getImageData(12, 12, 72, 72).data; };
      return order.map((s) => {
        const a = get(window.__icons[s]), b = get(window.__icons[`flat:${s}`]); let t = 0, n = 0;
        for (let i = 0; i < a.length; i += 4) { const p = lab(lin(a[i]), lin(a[i + 1]), lin(a[i + 2])), q = lab(lin(b[i]), lin(b[i + 1]), lin(b[i + 2])); t += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); n++; }
        return [s, +(t / n).toFixed(2)];
      });
    },
    /** 「摆件 | 手机图标」并排：cards = [{slug, name, crop（CSS 像素）, face}]，每行 cols 对；右边那个图标跟摆件一样大、一样高低，按 iPhone 的圆角裁 */
    async pairs(b64, k, cards, o) {
      const blob = await (await fetch('data:image/png;base64,' + b64)).blob(), bm = await createImageBitmap(blob);
      const C = o.cell, G = 2, P = 28, TX = 64, font = '"PingFang SC","Microsoft YaHei UI","Noto Sans CJK SC","WenQuanYi Zen Hei",system-ui,sans-serif';
      const cw = C * 2 + G, rows = Math.ceil(cards.length / o.cols);
      const c = document.createElement('canvas'); c.width = o.cols * cw + (o.cols + 1) * P; c.height = rows * (C + TX) + (rows + 1) * P - 8;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      cards.forEach((q, i) => {
        const X = P + (i % o.cols) * (cw + P), Y = P + Math.floor(i / o.cols) * (C + TX + P), z = C / q.crop.w;
        x.drawImage(bm, q.crop.x * k, q.crop.y * k, q.crop.w * k, q.crop.h * k, X, Y, C, C);
        x.fillStyle = o.wall; x.fillRect(X + C + G, Y, C, C);
        const [tl, tr, bl] = q.face, w = Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) * z, cx = X + C + G + C / 2, cy = Y + ((tl[1] + tr[1]) / 2 + (bl[1] - tl[1]) / 2 - q.crop.y) * z, r = w / 2;
        const path = new Path2D(), M = 120;
        for (let a = 0; a < M; a++) { const t = (a / M) * Math.PI * 2, f = (v) => r * Math.sign(v) * Math.pow(Math.abs(v), 0.4); path[a ? 'lineTo' : 'moveTo'](cx + f(Math.cos(t)), cy + f(Math.sin(t))); }
        path.closePath();
        // 底下先垫图标自己上下两头的颜色：有的图标文件自带圆角，跟 iPhone 的圆角差一丝，垫白的会露白边
        const im = window.__icons[q.slug], e = document.createElement('canvas'); e.width = e.height = 64;
        const ex = e.getContext('2d', { willReadFrequently: true }); ex.drawImage(im, 0, 0, 64, 64);
        const hue = (y) => { const d = ex.getImageData(32, y, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
        const gr = x.createLinearGradient(0, cy - r, 0, cy + r); gr.addColorStop(0, hue(1)); gr.addColorStop(1, hue(62));
        x.save(); x.shadowColor = 'rgba(40,30,20,.22)'; x.shadowBlur = 18; x.shadowOffsetY = 7; x.fillStyle = gr; x.fill(path); x.restore();
        x.save(); x.clip(path); x.drawImage(im, cx - r, cy - r, w, w); x.restore();
        x.fillStyle = '#141414'; x.font = `600 24px ${font}`; x.fillText(q.name, X, Y + C + 38);
        const t1 = '左：货架上　右：手机上'; x.fillStyle = '#5E636B'; x.font = `400 20px ${font}`; x.fillText(t1, X + cw - x.measureText(t1).width, Y + C + 38);
      });
      return c.toDataURL('image/png').split(',')[1];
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

// 这个内核在这台机器上有没有 WebGL（没有的话货架是垫底的平面图标，3D 那几部分跳过）
let GL = true;
{
  const ctx = await newCtx(390, 844);
  const page = await open(ctx, '?t=10:00&sweep=0', { wait: 'ready' });
  GL = await page.evaluate(() => !window.__shelf.fallback);
  if (!GL) {
    note(`${ENGINE} 在这台机器上没有 WebGL（${await page.evaluate(() => window.__shelf.fallback)}）：货架是垫底的平面图标；钉钟点、摆件对图标、影子对、24 个整点、静、对齐、第一帧这几样跳过，入口、没有 WebGL、别的页、加到主屏幕照跑`);
    await page.screenshot({ path: `${out}/没有WebGL-${ENGINE}-本来就没有.png`, fullPage: true });
  }
  await ctx.close();
}
const need3D = (part) => { if (!GL && ['shots', 'day', 'twins', 'shadow', 'hours', 'still', 'align', 'first'].includes(part)) return false; return ONLY.includes(part); };

// 六个手机图标：现从各自的网址、仓库取；垫底的平面图标（src/shelf/icons）也放进去
const ORDER = shop.map((x) => x.slug);
const zhName = Object.fromEntries(shop.map((x) => [x.slug, x.name.zh]));
if (ONLY.includes('day') || ONLY.includes('twins')) {
  const list = [];
  for (const x of shop) {
    const flat = readFileSync(`${root}src/shelf/icons/${x.prop}.webp`).toString('base64');
    let buf = null;
    for (let k = 0; k < 3 && !buf; k++) try { const r = await fetch(PHONE_ICON[x.slug]); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); } catch { await new Promise((r) => setTimeout(r, 1500)); }
    if (!buf) note(`「${x.name.zh}」的手机图标没取到（${PHONE_ICON[x.slug]}），拿垫底的那张顶`);
    list.push(buf ? [x.slug, buf.toString('base64'), 'image/png'] : [x.slug, flat, 'image/webp'], [`flat:${x.slug}`, flat, 'image/webp']);
  }
  console.log('  手机图标：' + Object.entries(await A('icons', list)).filter(([k]) => !k.startsWith('flat:')).map(([k, v]) => `${k} ${v.join('×')}`).join('，'));
}
/** 每样货扳平了跟六个图标比：自己那个最像？跟第二像的差多少 */
const judgeTwins = (M) => M.map((row, i) => {
  if (!row) return { slug: ORDER[i], ok: false, raw: 99, fit: 99, next: '', nextFit: 1 };
  const next = row.map((d, j) => ({ slug: ORDER[j], fit: d.fit })).filter((d) => d.slug !== ORDER[i]).sort((a, b) => a.fit - b.fit)[0];
  return { slug: ORDER[i], raw: row[i].raw, fit: row[i].fit, next: next.slug, nextFit: next.fit, ok: row[i].fit < next.fit };
});
const riskiest = (tw) => Math.max(...tw.map((w) => w.fit / w.nextFit)).toFixed(2);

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
      // 饱和的颜色只许在六样货身上：墙、搁板、影子里不许有
      const skip = bx.filter(Boolean).map((b) => ({ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 }));
      // 只看货架那幅画（画布那一块）；格子下面的字是 DOM（工作流上的 Chromium 字带彩边），不算
      for (const c of g.cells) skip.push({ x: c.nm.x - 3, y: c.nm.y - 3, w: c.nm.w + 6, h: c.nm.h + 6 }, { x: c.pr.x - 3, y: c.pr.y - 3, w: c.pr.w + 6, h: c.pr.h + 6 });
      const area = { x: Math.max(0, g.cv.x), y: Math.max(0, g.cv.y), w: Math.min(g.vw, g.cv.x + g.cv.w) - Math.max(0, g.cv.x), h: Math.min(g.vh, g.cv.y + g.cv.h) - Math.max(0, g.cv.y) };
      const sat = await A('sat', png, k, skip, area);
      const tw = judgeTwins(await A('twin', png, k, bx.map((b) => b && b.face), ORDER));
      const row = { size: sz.tag, lang, t, night, wall: wallHex, wallL: +wallL.toFixed(4), minL: +minL.toFixed(4), sat: { bad: sat.bad, where: sat.where }, twins: tw, errs: page.errs.slice(0, 3) };
      res.day.push(row);
      if (need3D('day')) {
        if (minL < (night ? 0.78 : 0.9)) fail(`是白天 ${sz.tag} ${lang} ${t}：墙的相对亮度 ${minL.toFixed(3)}（${night ? '夜里要 ≥ 0.78' : '白天要 ≥ 0.9'}）`);
        if (sat.bad > Math.max(4, sat.n * 0.00002)) fail(`是白天 ${sz.tag} ${lang} ${t}：六样货以外有饱和的颜色 ${sat.bad} 个像素（比如 ${JSON.stringify(sat.where)}）`);
        for (const w of tw) if (!w.ok) fail(`认得出来 ${sz.tag} ${lang} ${t}：「${zhName[w.slug]}」扳平了更像「${zhName[w.next]}」的图标（${w.fit} 对 ${w.nextFit}）`);
      }
      if (page.errs.length) fail(`${sz.tag} ${lang} ${t}：页面报错 ${page.errs[0]}`);
      console.log(`  ${sz.tag} ${lang} ${t}：墙 ${wallHex}（${minL.toFixed(3)}），${night ? `灯 方位 ${l.lampAz}° 高 ${l.lampEl}°` : `太阳 方位 ${l.az.toFixed(1)}° 高 ${l.el.toFixed(1)}°`}；六样货以外的饱和色 ${sat.bad}；认得出来 ${tw.filter((w) => w.ok).length}/${tw.length}（最险的 ${riskiest(tw)}）`);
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

// ———————————————— twins：摆件对图标 ————————————————
if (need3D('twins')) {
  console.log('摆件对图标');
  for (const [sz, dpr] of [[SIZES[0], 3], [SIZES[1], 2]]) {
    const ctx = await newCtx(sz.w, sz.h, { dpr });
    const page = await open(ctx, '?t=10:00&sweep=0&tier=high&lang=zh');
    await page.mouse.move(2, 2); await page.waitForTimeout(150); await settle(page);      // Firefox 的窗口开在虚拟屏上，真鼠标正压着一样货：挪开，等它落回去
    // 交出去看的那一张：手机从页顶截到货架底，电脑一屏
    const g0 = await geo(page);
    await page.screenshot(sz.w < 600 ? { path: `${out}/货架-${ENGINE}-${sz.tag}.png`, fullPage: true, clip: { x: 0, y: 0, width: sz.w, height: Math.ceil(g0.sy + g0.shelf.y + g0.shelf.h + 8) } } : { path: `${out}/货架-${ENGINE}-${sz.tag}.png` });
    await showShelf(page);
    const k = await page.evaluate(() => devicePixelRatio);
    const g = await geo(page), bx = await boxes(page), l = await light(page), png = await shot(page);
    const tw = judgeTwins(await A('twin', png, k, bx.map((b) => b && b.face), ORDER));
    res.twins.push({ size: sz.tag, t: '10:00', items: tw });
    for (const w of tw) {
      if (w.fit > 0.75 * w.nextFit) fail(`摆件对图标 ${sz.tag}「${zhName[w.slug]}」：跟自己的图标差 ${w.fit}，跟「${zhName[w.next]}」的差 ${w.nextFit}，拉不开`);
      if (w.raw > 6) fail(`摆件对图标 ${sz.tag}「${zhName[w.slug]}」：颜色跟图标平均差 ${w.raw}（ΔE，要 ≤ 6）`);
    }
    console.log(`  ${sz.tag}：` + tw.map((w) => `${w.slug} 颜色差 ${w.raw}，抹平光以后 ${w.fit}（第二像 ${w.next} ${w.nextFit}）`).join('；'));
    const cards = bx.map((b, i) => { const c = g.cells[i].spot, w = c.w; return { slug: b.slug, name: zhName[b.slug], face: b.face, crop: { x: c.x, y: b.y + b.h - w * 0.86, w, h: w } }; });
    const o = { wall: l.wall, cell: 420 };
    writeFileSync(`${out}/对照-${ENGINE}-${sz.tag}.png`, Buffer.from(await A('pairs', png, k, cards, { ...o, cols: 2 }), 'base64'));
    if (sz.w < 600) for (const [i, c] of cards.entries()) writeFileSync(`${out}/对照-${ENGINE}-${String(i + 1).padStart(2, '0')}-${c.name}.png`, Buffer.from(await A('pairs', png, k, [c], { ...o, cols: 1 }), 'base64'));
    if (page.errs.length) fail(`摆件对图标 ${sz.tag}：页面报错 ${page.errs[0]}`);
    await ctx.close();
  }
  // 垫底的平面图标跟手机上的是同一张
  const same = await A('flatSame', ORDER);
  res.twins.push({ flat: same });
  for (const [slug, d] of same) if (d > 3) fail(`垫底的平面图标「${zhName[slug]}」跟手机图标平均差 ${d}（ΔE，要 ≤ 3）：src/shelf/icons 该重出了`);
  console.log('  垫底的平面图标跟手机图标差：' + same.map(([a, d]) => `${a} ${d}`).join('，'));
  save();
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
    // 数得到影子：货架那块里、六样货以外（货自己有颜色，不算影子），比墙暗 6% 以上的像素
    const bx = (await boxes(page)).filter(Boolean);
    const dn = await A('dark', bare, [{ x: 0, y: 0, w: clip.width, h: clip.height }, ...bx.map(rel)], k, wallL, 0.94);
    const dk = [{ n: dn[0].n - dn.slice(1).reduce((a, d) => a + d.n, 0), of: dn[0].of - dn.slice(1).reduce((a, d) => a + d.of, 0) }];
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
      return { w: b.width, h: b.height, op: +cs.opacity, vis: cs.visibility, glyph: tile.textContent, img: tile.tagName === 'IMG' ? tile.naturalWidth : 0, hit: !!hit && hit.closest('a') === a, href: a.getAttribute('href') };
    }));
    const rows = await page.evaluate(() => document.querySelectorAll('[data-row]').length);
    await page.screenshot({ path: `${out}/没有WebGL-${ENGINE}.png`, fullPage: true });
    r.nogl = { state: g.state, tiles: t, rows };
    if (g.state !== 'fallback') fail(`没有 WebGL：货架状态是 ${g.state}`);
    if (t.length !== shop.length || t.some((x) => x.w < 20 || x.op < 0.9 || x.vis !== 'visible')) fail(`没有 WebGL：垫底的图标不齐（${JSON.stringify(t.map((x) => [Math.round(x.w), x.op]))}）`);
    if (t.some((x, i) => shop[i].prop && !x.img)) fail(`没有 WebGL：有的平面图标没解开（${t.map((x) => x.img).join(' / ')}）`);
    if (t.some((x) => !x.hit)) fail('没有 WebGL：有的格子点不着链接');
    if (rows !== shop.length) fail(`没有 WebGL：货单 ${rows} 行`);
    console.log(`  没有 WebGL：${g.state}，平面图标 ${t.filter((x) => x.img).length} 个、都点得着 ${t.every((x) => x.hit)}，货单 ${rows} 行`);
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

// ———————————————— first：货架第一帧、帧率、多大；同一台机器上跟 v3.9 一轮新一轮旧地比 ————————————————
if (need3D('first')) {
  console.log('货架第一帧（从 DOMContentLoaded 算）、点太阳的帧率');
  // v3.9 那一版：仓库根目录的产物在这张单上线之前还是它，现起一台小服务器（跟 BASE 那台一样是 python 的）
  let old = (process.env.OLD || '').replace(/\/$/, '');
  if (!old && /127\.0\.0\.1|localhost/.test(BASE) && process.platform === 'linux') {
    const p = spawn('python3', ['-m', 'http.server', '4324', '--bind', '127.0.0.1'], { cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'ignore' });
    p.on('error', () => {}); kids.push(p);
    await new Promise((r) => setTimeout(r, 2000));
    old = 'http://127.0.0.1:4324';
  }
  if (old) {
    const h = await fetch(`${old}/zahuopu/`).then((r) => r.text()).catch(() => '');
    if (!h.includes('data-prop="chip"')) { note(`跟 v3.9 比：${old} 那份不是 v3.9，不比`); old = ''; }
  } else note('跟 v3.9 比：没给 OLD、BASE 也不在本机，这回只量新的（新旧比看预览那回）');
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const who2 = old ? [['old', old], ['new', BASE]] : [['new', BASE]];
  const runs = [['电脑 1440×900', 1440, 900, false, 1000], ['手机 390×844' + (ENGINE === 'chromium' ? ` CPU 降速 ${CPU} 倍` : ''), 390, 844, true, 2500]];
  for (const [label, w, h, cpu, limit] of runs) {
    const ms = { new: [], old: [] }, kb = {};
    let tier = '';
    for (let k = 0; k < 5; k++) for (const [who, base] of who2) {
      const ctx = await newCtx(w, h, { dpr: w < 600 ? 3 : 1 });
      const page = await open(ctx, '?t=10:00', { wait: 'ready', cpu, base });
      const v = await page.evaluate(() => [window.__shelf.firstFrameMs, window.__shelf.tier, [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')].filter((e) => new URL(e.name).origin === location.origin).reduce((a, e) => a + (e.encodedBodySize || 0), 0) / 1024]);
      ms[who].push(Math.round(v[0])); kb[who] = Math.round(v[2]); if (who === 'new') tier = v[1];
      await ctx.close();
    }
    const row = { label, ms: ms.new, median: med(ms.new), old: ms.old, oldMedian: ms.old.length ? med(ms.old) : null, kb, limit, tier };
    res.first.push(row);
    if (ENGINE === 'chromium' && row.median > limit) fail(`第一帧 ${label}：中位 ${row.median} 毫秒（要 ≤ ${limit}）`);
    if (ENGINE === 'chromium' && row.oldMedian && row.median > row.oldMedian * 1.25 + 60) fail(`第一帧 ${label}：中位 ${row.median} 毫秒，v3.9 是 ${row.oldMedian}，慢了`);
    console.log(`  ${label}：${ms.new.join(' / ')} 毫秒，中位 ${row.median}（${tier} 档，${kb.new} KB）${old ? `；v3.9 ${ms.old.join(' / ')}，中位 ${row.oldMedian}（${kb.old} KB）` : ''}`);
  }
  // 帧率：点太阳，3 秒走完一整天，数画了几帧
  for (const [label, w, h] of [['电脑 1440×900', 1440, 900], ['手机 390×844', 390, 844]]) {
    const fps = { new: [], old: [] };
    for (let k = 0; k < 3; k++) for (const [who, base] of who2) {
      const ctx = await newCtx(w, h, { dpr: w < 600 ? 3 : 1 });
      const page = await open(ctx, '?t=10:00&sweep=0', { base });
      await showShelf(page); await settle(page);
      const v = await page.evaluate(() => new Promise((r) => {
        const f0 = window.__shelf.frames(), t0 = performance.now();
        document.querySelector('[data-replay]').click();
        const f = () => (window.__shelf.anim() ? requestAnimationFrame(f) : r((window.__shelf.frames() - f0) / ((performance.now() - t0) / 1000)));
        requestAnimationFrame(f);
      }));
      fps[who].push(+v.toFixed(1));
      await ctx.close();
    }
    const row = { label, fps: fps.new, median: med(fps.new), old: fps.old, oldMedian: fps.old.length ? med(fps.old) : null };
    res.speed.push(row);
    if (row.oldMedian && row.median < row.oldMedian * 0.8) fail(`帧率 ${label}：${row.median} 帧每秒，v3.9 是 ${row.oldMedian}，掉了`);
    console.log(`  点太阳 ${label}：${fps.new.join(' / ')} 帧每秒，中位 ${row.median}${old ? `；v3.9 ${fps.old.join(' / ')}，中位 ${row.oldMedian}` : ''}`);
  }
  save();
}

// ———————————————— home：gongshi 三个页面加到主屏幕（线上） ————————————————
if (ONLY.includes('home')) {
  console.log('加到主屏幕');
  const GS = (process.env.GONGSHI || 'https://qianshoulab.github.io/gongshi').replace(/\/$/, '');
  const tiles = [];
  for (const [path, en, zh] of [['/', 'Net Hours', '工时榨汁机'], ['/inch/', 'Inch Converter', '英寸照妖镜'], ['/tp/', 'Angle to mm', '角度算距离']]) for (const lang of ['zh', 'en']) {
    const ctx = await newCtx(390, 844), page = await ctx.newPage(), want = lang === 'zh' ? zh : en, where = `${path} ${lang}`;
    const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    await page.goto(`${GS}${path}?lang=${lang}`, { waitUntil: 'load', timeout: 120000 });
    const r = await page.evaluate(async () => {
      const link = (q) => document.querySelector(q)?.href || '', meta = (n) => document.querySelector(`meta[name="${n}"]`)?.content || '';
      const size = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth || 64; c.height = im.naturalHeight || 64; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return [im.naturalWidth, im.naturalHeight, x.getImageData(0, 0, 1, 1).data[3]]; };
      const mu = link('link[rel="manifest"]'), m = await (await fetch(mu)).json(), icons = [];
      for (const i of m.icons) icons.push({ want: i.sizes, purpose: i.purpose, src: new URL(i.src, mu).href, got: await size(new URL(i.src, mu).href) });
      const apple = link('link[rel="apple-touch-icon"]'), svg = link('link[rel="icon"][type="image/svg+xml"]');
      return { mu, name: m.name, short: m.short_name, start: new URL(m.start_url, mu).href, scope: new URL(m.scope, mu).href, display: m.display, icons, apple, appleGot: await size(apple), svg, svgGot: await size(svg), title: meta('apple-mobile-web-app-title'), capable: meta('apple-mobile-web-app-capable') };
    });
    const row = { path, lang, ...r, errs };
    if (ENGINE === 'chromium') {
      const cdp = await ctx.newCDPSession(page);
      row.chrome = [...(await cdp.send('Page.getAppManifest')).errors.map((e) => e.message), ...(await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito')];   // 测试窗口是无痕的，只这一条不算
      if (row.chrome.length) fail(`加到主屏幕 ${where}：Chrome 说 ${row.chrome.join('、')}`);
    }
    if (r.title !== want || r.short !== want) fail(`加到主屏幕 ${where}：名字是「${r.title}」「${r.short}」，要「${want}」`);
    if (r.display !== 'standalone' || r.capable !== 'yes' || !r.start.startsWith(GS + path)) fail(`加到主屏幕 ${where}：display ${r.display}、capable ${r.capable}、start ${r.start}`);
    if (r.appleGot.join() !== '180,180,255') fail(`加到主屏幕 ${where}：apple-touch-icon 是 ${r.appleGot.join('×')}（要 180×180、不透明）`);
    for (const i of r.icons) if (`${i.got[0]}x${i.got[1]}` !== i.want || (i.got[2] === 255) !== (i.purpose === 'maskable')) fail(`加到主屏幕 ${where}：${i.src} 是 ${i.got.join('×')}（${i.want} ${i.purpose}）`);
    if (errs.length) fail(`加到主屏幕 ${where}：页面报错 ${errs[0]}`);
    res.home.push(row);
    tiles.push({ lang, title: r.title, short: r.short, apple: r.apple, mask: r.icons.find((i) => i.purpose === 'maskable').src, any: r.icons.find((i) => i.want === '512x512' && i.purpose === 'any').src });
    console.log(`  ${where}：「${r.title}」，${r.icons.map((i) => `${i.want} ${i.purpose}`).join('、')}、apple 180${row.chrome ? `，Chrome 挑出 ${row.chrome.length} 处` : ''}`);
    await ctx.close();
  }
  // 照系统的裁法拼一张主屏幕（不是真机截图）：iPhone 自己把方图裁成圆角；安卓把 maskable 裁成圆的或圆角方的；电脑上的 Chrome 直接用带圆角的那张
  const ctx = await browser.newContext({ viewport: { width: 780, height: 860 }, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const sq = (() => { const p = []; for (let a = 0; a < 96; a++) { const t = (a / 96) * Math.PI * 2, f = (v) => (50 + 50 * Math.sign(v) * Math.pow(Math.abs(v), 0.4)).toFixed(2); p.push(`${f(Math.cos(t))}% ${f(Math.sin(t))}%`); } return `clip-path:polygon(${p.join(',')})`; })();
  const cells = (lang, key, css, n = 92) => tiles.filter((t) => t.lang === lang).map((t) => `<figure><img src="${t[key]}" style="width:${n}px;height:${n}px;${css}"><figcaption>${key === 'apple' ? t.title : t.short}</figcaption></figure>`).join('');
  const rowOf = (h, key, css) => `<section><h2>${h}</h2><div>${cells('zh', key, css)}${cells('en', key, css)}</div></section>`;
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;font:500 13px/1.3 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei UI","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif;background:linear-gradient(160deg,#27405e,#6d7fa0 45%,#c9a9a0);color:#fff;width:780px;height:860px}
    section{padding:20px 34px 0}h2{font-size:14px;line-height:1;margin:0 0 14px;opacity:.86}div{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;align-items:end}figure{margin:0;text-align:center}img{display:block;margin:0 auto 7px}figcaption{white-space:nowrap;font-size:12px;text-shadow:0 1px 2px rgb(0 0 0/.3)}</style>
    ${rowOf('iPhone：apple-touch-icon，系统裁圆角', 'apple', sq)}${rowOf('安卓：maskable，裁成圆的', 'mask', 'border-radius:50%')}${rowOf('安卓：maskable，裁成圆角方的', 'mask', 'border-radius:28%')}${rowOf('电脑上的 Chrome：带圆角的那张', 'any', '')}
    <section><h2>照真的大小：桌面 60、设置里 29</h2><div>${cells('zh', 'apple', sq, 60)}${cells('zh', 'apple', sq, 29)}</div></section>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.screenshot({ path: `${out}/主屏幕-${ENGINE}.png` });
  await ctx.close();
  save();
}

await browser.close();

// —— 报告 ——
const md = [`# v4.0 验收（${ENGINE}）`, '', `网址 ${BASE}${BEFORE ? `，改前 ${BEFORE}` : ''}，${res.at}`, ''];
if (res.first.length) {
  md.push('## 货架第一帧（从 DOMContentLoaded 算，5 次，跟 v3.9 同一台机器上轮着来）', '', '| | 每次（毫秒） | 中位 | v3.9 每次 | v3.9 中位 | 上限 | 档位 | 一共多大（v3.9） |', '|---|---|---|---|---|---|---|---|');
  for (const r of res.first) md.push(`| ${r.label} | ${r.ms.join(' / ')} | ${r.median} | ${r.old.join(' / ') || '没比'} | ${r.oldMedian ?? '—'} | ${ENGINE === 'chromium' ? r.limit : '只量'} | ${r.tier} | ${r.kb.new} KB${r.kb.old ? `（${r.kb.old} KB）` : ''} |`);
}
if (res.speed.length) {
  md.push('', '## 点太阳那 3 秒的帧率（3 次）', '', '| | 每次（帧每秒） | 中位 | v3.9 每次 | v3.9 中位 |', '|---|---|---|---|---|');
  for (const r of res.speed) md.push(`| ${r.label} | ${r.fps.join(' / ')} | ${r.median} | ${r.old.join(' / ') || '没比'} | ${r.oldMedian ?? '—'} |`);
}
if (res.twins.length) {
  md.push('', '## 摆件对图标（正面扳平，24×24 色块跟手机图标比，ΔE76 的平均。「颜色差」允许错开一格——浮起来的东西斜着看会错开；「抹平光以后」位置卡死、每个通道一个系数把光的冷暖明暗去掉，认不认得出来看它）', '', '| 尺寸 | 货 | 颜色差 | 抹平光以后 | 第二像的 | 差多少 | |', '|---|---|---|---|---|---|---|');
  for (const s of res.twins) if (s.items) for (const w of s.items) md.push(`| ${s.size} | ${w.slug} | ${w.raw} | ${w.fit} | ${w.next} | ${w.nextFit} | ${w.ok ? '' : '✗'} |`);
  for (const s of res.twins) if (s.flat) md.push('', `垫底的平面图标跟手机图标差：${s.flat.map(([k, d]) => `${k} ${d}`).join('，')}`);
}
if (res.home.length) {
  md.push('', '## 加到主屏幕（gongshi 三个页面）', '', '| 页面 | 语言 | 名字 | manifest 图标 | apple-touch-icon | Chrome 挑出来的 |', '|---|---|---|---|---|---|');
  for (const r of res.home) md.push(`| ${r.path} | ${r.lang} | ${r.title} | ${r.icons.map((i) => `${i.got[0]}×${i.got[1]} ${i.purpose}`).join('、')} | ${r.appleGot[0]}×${r.appleGot[1]} | ${r.chrome ? r.chrome.join('、') || '没有' : '—'} |`);
}
if (res.day.length) {
  md.push('', '## 钉钟点：墙、六样货以外的饱和色、认不认得出来', '', '| 尺寸 | 语言 | 钟点 | 墙色 | 墙的相对亮度（最暗那点） | 六样货以外的饱和色 | 认得出来 | 最险的（跟自己的差 ÷ 跟第二像的差） |', '|---|---|---|---|---|---|---|---|');
  for (const r of res.day) md.push(`| ${r.size} | ${r.lang} | ${r.t} | ${r.wall} | ${r.minL} | ${r.sat.bad} | ${r.twins.filter((w) => w.ok).length} / ${r.twins.length} | ${riskiest(r.twins)} |`);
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
  if (res.nogl.nogl) md.push(`- 没有 WebGL：状态 ${res.nogl.nogl.state}，平面图标 ${res.nogl.nogl.tiles.filter((x) => x.img).length} 个，都点得着：${res.nogl.nogl.tiles.every((x) => x.hit) ? '是' : '否'}，货单 ${res.nogl.nogl.rows} 行`);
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
// v4.1（施工单 384）：首页「开天」那片天的验收跟在后面跑（钥匙改不了工作流文件，挂在这儿）；结果 v41-<内核>.json / .md 和并排图放同一个目录。V41=0 不跑
let sky = 0;
if (process.env.V41 !== '0') {
  await new Promise((r) => setTimeout(r, 300));
  const { spawnSync } = await import('node:child_process');
  sky = spawnSync(process.execPath, [fileURLToPath(new URL('./v41-check.mjs', import.meta.url)), out], { stdio: 'inherit', env: process.env }).status ?? 1;
}
process.exit(STRICT && (res.fails.length || sky) ? 1 : 0);

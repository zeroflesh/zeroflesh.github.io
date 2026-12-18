// 零肉身造物 v4.1 验收（施工单 384）：首页第七幕「开天」最后停下来的那片天——一条银河 + 几层纵深。
// 工作流里不单独叫它：v39-check.mjs 跑完接着跑这一份（钥匙改不了工作流文件），结果写在同一个输出目录，叫 v41-<内核>.json / .md。
// 几部分（ONLY41 挑着跑，逗号隔开）：
//   sky     并排图：改前、改后同一个 ?t=，390×844 中文 / 英文、1440×900 中文。量：整屏平均亮度（手机 ≤ 55、电脑 ≤ 38，满分 255）；
//           天（地平线以上）切成 12×16 格，最亮两成格子的平均亮度是最暗一半格子的几倍（≥ 3）；
//           不带字的那张（?still）上，太阳那块以外亮度过 200 的像素不到天的 0.5%；金色只有太阳一处。
//   depth   时钟走着、隔 10 秒截两张：河心那一块对齐后相关 ≥ 0.98（鲸、名字自己在动，占着的地方不算）；
//           时钟钉在 40 秒、50 秒各一张：近层的星照算出来的地方真的挪过去了，至少一颗挪了 20 个 CSS 像素以上；
//           会动的星（近层、中层）照 river.ts 的算法另算一遍，10 分钟里最快的不过每秒 12 个 CSS 像素；近层一颗星从看得见到滑出画面 20 秒以上；没有一颗是蹦出来的。
//   still   ?t= 定住时钟，隔 3 秒两张一模一样；减少动效，隔 3 秒两张一模一样。
//   same    没动的：第一到第六幕的展示位置、P = 6.2、6.4 跟改前比（同一个 ?t=、同一档），差过 16 级的像素不到 0.5%；
//           地平线以下近黑（99 分位 ≤ 14）。
//   warm    开场预热：热完以后河那张图已经画好；头一回走进「开天」的路上不再补画。
//   turn    手机停在「开天」，竖 → 横 → 竖转一圈：河、那句话、五个名字都回到原来的样子（差过 16 级的像素不到 0.5%）。
// 跑法：node scripts/v41-check.mjs <输出目录>
//   BASE 网站根（默认线上）  BEFORE 改前的网址（sky、same 比；不给就不比）  ENGINE chromium | webkit | firefox  STRICT=0 只量不判
//   PW_MODULE 本地调试指到别的 playwright  CHANNEL 本地调试用 msedge / chrome  TIER 钉一档（默认手机尺寸 mid、电脑 high；软件渲染的机器慢，same 用 low）
const pwm = await import(process.env.PW_MODULE || 'playwright');
const pw = pwm.chromium ? pwm : pwm.default;
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const out = process.argv[2] || 'v41';
const BASE = (process.env.BASE || 'https://zeroflesh.github.io').replace(/\/$/, '');
const BEFORE = (process.env.BEFORE || '').replace(/\/$/, '');
const ENGINE = process.env.ENGINE || 'chromium';
const ONLY = (process.env.ONLY41 || 'sky,depth,still,same,warm,turn').split(',');
const STRICT = process.env.STRICT !== '0';
const SIZES = { phone: { w: 390, h: 844, phone: true, lumaMax: 55, cols: 12, rows: 16 }, pc: { w: 1440, h: 900, phone: false, lumaMax: 38, cols: 16, rows: 12 } };
mkdirSync(out, { recursive: true });
const res = { engine: ENGINE, base: BASE, before: BEFORE || null, at: new Date().toISOString(), gl: '', stars: null, sky: [], depth: [], still: [], same: [], warm: null, turn: null, fails: [], notes: [] };
const fail = (m) => { res.fails.push(m); console.log(`  ✗ ${m}`); };
const save = () => writeFileSync(`${out}/v41-${ENGINE}.json`, JSON.stringify(res, null, 1));

const kids = [];
process.on('exit', () => { for (const k of kids) try { k.kill(); } catch { /* 已经没了 */ } });
const glName = async (b) => {
  const p = await b.newPage();
  const r = await p.evaluate(() => { try { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) || '有' : ''; } catch { return ''; } });
  await p.close();
  return r;
};
/** Firefox 无头的时候在没有显卡的机器上没有 WebGL：开一块假屏幕（Xvfb）有头地跑；还不行就跳过 3D */
async function launchFirefox() {
  const prefs = { 'webgl.force-enabled': true, 'webgl.disabled': false };
  const plain = await pw.firefox.launch({ firefoxUserPrefs: prefs });
  if (process.platform !== 'linux' || await glName(plain)) return plain;
  const x = spawn('Xvfb', [':98', '-screen', '0', '1600x1400x24', '+extension', 'GLX'], { stdio: 'ignore' });
  let dead = false;
  x.on('error', () => { dead = true; });
  kids.push(x);
  await new Promise((r) => setTimeout(r, 2500));
  if (dead) return plain;
  try {
    const b = await pw.firefox.launch({ headless: false, firefoxUserPrefs: prefs, env: { ...process.env, DISPLAY: ':98', LIBGL_ALWAYS_SOFTWARE: '1' } });
    if (await glName(b)) { await plain.close(); return b; }
    await b.close();
  } catch { /* 起不来就算了 */ }
  return plain;
}
const browser = ENGINE === 'firefox' ? await launchFirefox()
  : ENGINE === 'webkit' ? await pw.webkit.launch()
  : await pw.chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL, args: ['--ignore-gpu-blocklist', '--enable-gpu'] } : { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
res.gl = await glName(browser);
console.log(`v4.1「开天」的天（${ENGINE}，${res.gl || '没有 WebGL'}）`);
if (!res.gl) {
  res.notes.push('这个内核在这台机器上没有 WebGL：3D 的几部分照老规矩跳过');
  writeFileSync(`${out}/v41-${ENGINE}.md`, `# v4.1 验收（${ENGINE}）\n\n没有 WebGL，照老规矩跳过 3D。\n`);
  save();
  await browser.close();
  process.exit(0);
}
const soft = /swiftshader|llvmpipe|software/i.test(res.gl);   // 工作流的机器没有显卡：一帧几百毫秒，能省就省

async function newPage(size, o = {}) {
  const { w, h, phone } = SIZES[size];
  const opts = phone
    ? (ENGINE === 'firefox' ? { viewport: { width: w, height: h }, deviceScaleFactor: 2 } : { viewport: { width: w, height: h }, deviceScaleFactor: ENGINE === 'webkit' ? 3 : 2, isMobile: true, hasTouch: true })
    : { viewport: { width: w, height: h }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...opts, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ } });
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text().slice(0, 200)); });
  return page;
}
async function open(size, url, o = {}) {
  const page = await newPage(size, o);
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  // ?still 那张不搭字：textReady 一直是假的，不等它
  await page.waitForFunction((bare) => window.__zero && window.__zero.frames() >= 3 && (bare || (window.__zero.q?.()?.textReady ?? true)) && (window.__zero.q?.()?.warmLeft ?? 0) === 0, /[?&]still/.test(url), { timeout: 240000, polling: 200 });
  await page.waitForTimeout(soft ? 2500 : 1500);
  return page;
}
const shot = async (page, file) => (await page.screenshot(file ? { path: `${out}/${file}` } : {})).toString('base64');
const tierFor = (size) => process.env.TIER || (size === 'phone' ? 'mid' : 'high');

// —— 量图的那一页：PNG 解开成像素，在页面里算 ——
const ana = await (await browser.newContext({ viewport: { width: 300, height: 200 } })).newPage();
await ana.setContent('<!doctype html><body></body>');
await ana.evaluate(() => {
  const load = async (b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = document.createElement('canvas');
    c.width = bm.width; c.height = bm.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bm, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  };
  const lumaOf = (im) => { const n = im.width * im.height, Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = 0.2126 * im.data[i * 4] + 0.7152 * im.data[i * 4 + 1] + 0.0722 * im.data[i * 4 + 2]; return Y; };
  window.__ana = {
    /** 整屏平均亮度；天切成格子，最亮两成 / 最暗一半；太阳以外亮度过 200 的像素占天的几成；太阳以外偏金的像素 */
    async sky(b64, o) {
      const im = await load(b64), Y = lumaOf(im), W = im.width, H = im.height, s = W / o.w, hor = Math.floor(o.horizon * s), d = im.data;
      let sum = 0, hot = 0, gold = 0;
      for (let i = 0; i < Y.length; i++) sum += Y[i];
      const gh = Math.floor(hor / o.rows), gw = Math.floor(W / o.cols), cells = [];
      for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) {
        let a = 0;
        for (let y = r * gh; y < (r + 1) * gh; y++) for (let x = c * gw; x < (c + 1) * gw; x++) a += Y[y * W + x];
        cells.push(a / (gh * gw));
      }
      cells.sort((a, b) => a - b);
      const n = cells.length, top = cells.slice(n - Math.round(n * 0.2)), low = cells.slice(0, n >> 1), avg = (a) => a.reduce((p, v) => p + v, 0) / a.length;
      for (let y = 0; y < hor; y++) for (let x = 0; x < W; x++) {
        if ((x / s - o.sun[0]) ** 2 + (y / s - o.sun[1]) ** 2 <= (o.sun[2] * 2.1) ** 2) continue;
        const i = y * W + x;
        if (Y[i] > 200) hot++;
        const r = d[i * 4], b = d[i * 4 + 2];
        if (r > b * 1.25 && r > 60) gold++;
      }
      return { mean: +(sum / Y.length).toFixed(2), top: +avg(top).toFixed(2), low: +avg(low).toFixed(2), ratio: +(avg(top) / avg(low)).toFixed(2), hot: +(hot / (hor * W)).toFixed(5), gold: +(gold / (hor * W)).toFixed(5) };
    },
    /** 两张图：差过 16 级的像素占几成；地平线以下的 99 分位；area 只看这一块（CSS 像素），一块都不给就看整张 */
    async diff(a64, b64, o) {
      const A = await load(a64), B = await load(b64), s = A.width / o.w;
      let n = 0, big = 0, any = 0, max = 0; const below = [];
      for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
        const i = (y * A.width + x) * 4;
        const dd = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
        n++; if (dd > 16) big++; if (dd > 0) any++; if (dd > max) max = dd;
        if (o.horizon && y / s > o.horizon + 4) below.push(0.2126 * B.data[i] + 0.7152 * B.data[i + 1] + 0.0722 * B.data[i + 2]);
      }
      below.sort((p, q) => p - q);
      return { big: +(big / n).toFixed(6), any, max, below: below.length ? +below[Math.floor(below.length * 0.99)].toFixed(1) : null };
    },
    /** 河心那一块：两张对齐（前后左右各找 4 个像素）以后的相关；skip 里的圆（CSS 像素，鲸、名字：它们自己在动）不算 */
    async corr(a64, b64, o) {
      const A = await load(a64), B = await load(b64), a = lumaOf(A), b = lumaOf(B), W = A.width, H = A.height, s = W / o.w, R = 4;
      const x0 = Math.max(R, Math.round((o.x - o.hw) * s)), x1 = Math.min(W - R, Math.round((o.x + o.hw) * s)), y0 = Math.max(R, Math.round((o.y - o.hh) * s)), y1 = Math.min(H - R, Math.round((o.y + o.hh) * s));
      const use = new Uint8Array(W * H); let un = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!(o.skip || []).some((c) => (x / s - c[0]) ** 2 + (y / s - c[1]) ** 2 < c[2] * c[2])) { use[y * W + x] = 1; un++; }
      let best = { r: -1 };
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
        for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { if (!use[y * W + x]) continue; const p = a[y * W + x], q = b[(y + dy) * W + x + dx]; n++; sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q; }
        const r = (n * sab - sa * sb) / Math.sqrt((n * saa - sa * sa) * (n * sbb - sb * sb));
        if (r > best.r) best = { r: +r.toFixed(5), dx: +(dx / s).toFixed(2), dy: +(dy / s).toFixed(2), used: +(un / ((x1 - x0) * (y1 - y0))).toFixed(2) };
      }
      return best;
    },
    /** 几个点上比周围亮多少（中间 2 个 CSS 像素里的平均 − 外面一圈 6–9 个 CSS 像素的中位） */
    async bumps(b64, pts, o) {
      const im = await load(b64), Y = lumaOf(im), W = im.width, H = im.height, s = W / o.w;
      return pts.map(([px, py]) => {
        let n = 0, c = 0; const ring = [];
        for (let y = Math.floor((py - 9) * s); y <= (py + 9) * s; y++) for (let x = Math.floor((px - 9) * s); x <= (px + 9) * s; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const d = Math.hypot(x / s - px, y / s - py), v = Y[y * W + x];
          if (d <= 1.5) { c += v; n++; } else if (d >= 6 && d <= 9) ring.push(v);
        }
        ring.sort((p, q) => p - q);
        return n && ring.length ? +(c / n - ring[ring.length >> 1]).toFixed(2) : 0;
      });
    },
  };
});
const A = (fn, ...args) => ana.evaluate(([fn, args]) => window.__ana[fn](...args), [fn, args]);

// —— river.ts 的 GALAXY_VERT 里会动的那两层（近层、中层）照样另算一遍 ——
const mul = Math.imul;
function rnd(id, k) {
  let x = mul(id, 1664525) + 1013904223 | 0, y = mul(k, 1664525) + 1013904223 | 0, z = mul(2654435769 | 0, 1664525) + 1013904223 | 0, w = mul(77, 1664525) + 1013904223 | 0;
  const mix = () => { x = x + mul(y, w) | 0; y = y + mul(z, x) | 0; z = z + mul(x, y) | 0; w = w + mul(y, z) | 0; };
  mix(); x ^= x >>> 16; y ^= y >>> 16; z ^= z >>> 16; w ^= w >>> 16; mix();
  return [x, y, z, w].map((v) => ((v >>> 0) >>> 8) * 5.9604645e-8);
}
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 第 id 颗（近层、中层）在时钟 t 的时候：屏幕上在哪（CSS 像素，镜头停在最后那个位置、没有鼠标视差）、这一趟走到哪、淡进来多少 */
function mover(id, t, S, size) {
  const { w, h } = SIZES[size], near = id < S.lay[1], z0 = near ? 1 : 3.4, z1 = near ? 3.4 : 13;
  const cyc = t / (S.span[3] * (z1 - z0)) + rnd(id, 1)[0], n = Math.floor(cyc), k = cyc - n, s = rnd(id + n * 7919, 3), z = z1 + (z0 - z1) * k;
  const at = (v, a, b) => a + (b - a) * (near ? v * 0.76 + 0.12 : v);
  const tx = S.riv[0] + (at(s[0], S.box[0], S.box[2]) - S.riv[0]) * (z1 / z), ty = S.riv[1] + (at(s[1], S.box[1], S.box[3]) - S.riv[1]) * (z1 / z);
  const m = Math.pow(Math.max(s[2], 1e-4), -0.5);
  return { near, n, k, x: ((tx / (S.fin.aspect * S.fin.tanV) + 1) / 2) * w, y: ((1 - (ty / S.fin.tanV + S.fin.shift)) / 2) * h, on: sst(0, 0.16, k) * (1 - sst(0.86, 1, k)), b: near ? 0.1 * Math.min(m, 2.2) : 0.2 * Math.min(m, 4) };
}

const md = [`# v4.1 验收（${ENGINE}）`, '', `网址 ${BASE}${BEFORE ? `，改前 ${BEFORE}` : ''}，${res.at}，显卡 ${res.gl}`, ''];
const horizonOf = (page) => page.evaluate(() => { const m = window.__zero.marksAt?.(7, 40), k = window.__zero.marks(); return { horizon: m ? m.horizon : innerHeight * 0.75, sun: [k.sun.x, k.sun.y, k.sun.r] }; });

// ———————— sky ————————
if (ONLY.includes('sky')) {
  console.log('并排图、亮度：');
  const rows = [['phone', 'zh'], ['phone', 'en'], ['pc', 'zh']];
  for (const [size, lang] of rows) {
    const S = SIZES[size], row = { size, lang };
    for (const [tag, base] of [['after', BASE], ...(BEFORE ? [['before', BEFORE]] : [])]) {
      let page = null;
      try {
        page = await open(size, `${base}/?lang=${lang}&act=7&t=40&tier=${tierFor(size)}`);
        const meta = await horizonOf(page);
        const b64 = await shot(page, `开天-${S.w}-${lang}-${tag === 'after' ? '改后' : '改前'}-${ENGINE}.png`);
        row[tag] = { ...(await A('sky', b64, { w: S.w, rows: S.rows, cols: S.cols, ...meta })), errs: page.errs.slice(0, 3) };
        if (tag === 'after') { const k = await page.evaluate(() => window.__zero.sky?.()); if (k) row.n = { 河: k.lay[3] - k.lay[2], 中层: k.lay[2] - k.lay[1], 近层: k.lay[1] - k.lay[0], 小星系: k.lay[0], 图: `${k.haze[0]}×${k.haze[1]}` }; }
        await page.context().close(); page = null;
        if (tag === 'after' && lang === 'zh') {
          page = await open(size, `${base}/?lang=${lang}&act=7&t=40&tier=${tierFor(size)}&still`);
          const s64 = await shot(page);
          row.bare = await A('sky', s64, { w: S.w, rows: S.rows, cols: S.cols, ...meta });
          await page.context().close(); page = null;
        }
      } catch (e) { row[tag] = { note: String(e).split('\n')[0].slice(0, 200) }; if (page) await page.context().close().catch(() => {}); }
    }
    const a = row.after, b = row.before;
    if (a.mean == null) fail(`${size} ${lang}：没拍成（${a.note}）`);
    else {
      if (a.mean > S.lumaMax) fail(`${size} ${lang}：整屏平均亮度 ${a.mean}，过了 ${S.lumaMax}`);
      if (a.ratio < 3) fail(`${size} ${lang}：最亮两成格子只有最暗一半的 ${a.ratio} 倍（要 3 倍）`);
      if (a.errs.length) fail(`${size} ${lang}：页面报错 ${a.errs[0]}`);
      if (row.bare && row.bare.hot > 0.005) fail(`${size} ${lang}：不带字那张，太阳以外亮度过 200 的像素占天的 ${(row.bare.hot * 100).toFixed(2)}%`);
      if (row.bare && row.bare.gold > 0.0005) fail(`${size} ${lang}：太阳以外还有偏金的像素（${(row.bare.gold * 100).toFixed(3)}%）`);
    }
    res.sky.push(row);
    console.log(`  ${size} ${lang}：平均亮度 ${b?.mean ?? '—'} → ${a.mean}；格子 ${b?.ratio ?? '—'} → ${a.ratio} 倍；不带字过 200 的 ${row.bare ? (row.bare.hot * 100).toFixed(3) + '%' : '—'}；${row.n ? JSON.stringify(row.n) : ''}`);
    save();
  }
}

// ———————— depth ————————
if (ONLY.includes('depth')) {
  console.log('纵深：');
  for (const size of ['phone', 'pc']) {
    const Z = SIZES[size], row = { size };
    let page = null;
    try {
      page = await open(size, `${BASE}/?lang=zh&act=7&tier=${tierFor(size)}`);
      const S = await page.evaluate(() => window.__zero.sky());
      // 自己在动的东西（鲸、天上的名字）占着哪儿：比河的时候不算
      const busy = () => page.evaluate(() => {
        const w = window.__zero.marks().whale, c = [];
        for (let i = 0; i <= 24; i++) c.push([w.ax + ((w.bx - w.ax) * i) / 24, w.ay + ((w.by - w.ay) * i) / 24, w.r * 2.6]);
        for (const e of document.querySelectorAll('[data-sky-go]')) { const r = e.getBoundingClientRect(); for (let x = r.left; x <= r.right; x += 10) c.push([x, r.top + r.height / 2, r.height / 2 + 12]); }
        return c;
      });
      const t0 = await page.evaluate(() => window.__zero.sky().t);
      const a64 = await shot(page, `纵深-${Z.w}-第0秒-${ENGINE}.png`);
      const ta = await page.evaluate(() => window.__zero.sky().t), busyA = await busy();
      await page.waitForFunction((t) => window.__zero.sky().t >= t + 10, ta, { timeout: 240000, polling: 'raf' });
      const tb0 = await page.evaluate(() => window.__zero.sky().t);
      const b64 = await shot(page, `纵深-${Z.w}-第10秒-${ENGINE}.png`);
      const tb = await page.evaluate(() => window.__zero.sky().t), busyB = await busy();
      row.clock = [+((t0 + ta) / 2).toFixed(2), +((tb0 + tb) / 2).toFixed(2)];
      // 河心那一块（避开鲸、名字）
      const hx = ((S.riv[0] / (S.fin.aspect * S.fin.tanV) + 1) / 2) * Z.w, hy = ((1 - (S.riv[1] / S.fin.tanV + S.fin.shift)) / 2) * Z.h;
      row.river = await A('corr', a64, b64, { w: Z.w, x: hx, y: hy + 6, hw: Z.phone ? 62 : 110, hh: Z.phone ? 34 : 52, skip: [...busyA, ...busyB] });
      await page.context().close(); page = null;
      // 会动的星：时钟钉在 40 秒、50 秒各拍一张（钉住才对得准），照算出来的地方两张上都真有一颗，第二张上原来的地方没有了
      const fz = [];
      for (const t of [40, 50]) {
        page = await open(size, `${BASE}/?lang=zh&act=7&t=${t}&tier=${tierFor(size)}`);
        const m = await horizonOf(page);
        const no = await page.evaluate(() => {          // 造物、字占着的地方不挑
          const k = window.__zero.marks(), c = [[k.sun.x, k.sun.y, k.sun.r * 1.9], [k.ring.x, k.ring.y, k.ring.r * 1.15], [k.arm.x, k.arm.y, k.arm.r * 1.5]], w = k.whale;
          for (let i = 0; i <= 24; i++) c.push([w.ax + ((w.bx - w.ax) * i) / 24, w.ay + ((w.by - w.ay) * i) / 24, w.r * 3]);
          for (const e of [...document.querySelectorAll('[data-sky-go]'), document.querySelector('.motto')]) { const r = e.getBoundingClientRect(); for (let x = r.left - 20; x <= r.right + 20; x += 10) c.push([x, r.top + r.height / 2, r.height / 2 + 24]); }
          return c;
        });
        fz.push({ b64: await shot(page), no, m });
        await page.context().close(); page = null;
      }
      const { horizon } = fz[0].m, N = S.lay[2] - S.lay[0], ids = Array.from({ length: N }, (_, i) => i + S.lay[0]);
      const free = (q) => q.x > 12 && q.x < Z.w - 46 && q.y > 60 && q.y < horizon - 0.2 * Z.h && !fz.some((f) => f.no.some((c) => Math.hypot(q.x - c[0], q.y - c[1]) < c[2]));
      const inSky = (q) => q.x > 0 && q.x < Z.w && q.y > 0 && q.y < horizon - 0.1 * Z.h;
      const mv = ids.map((id) => [mover(id, 40, S, size), mover(id, 50, S, size)]).filter(([p, q]) => p.near && p.n === q.n && p.on > 0.6 && q.on > 0.6 && inSky(p) && inSky(q)).map(([p, q]) => ({ p, q, d: Math.hypot(q.x - p.x, q.y - p.y) }));
      row.moved = { n: mv.length, over20: mv.filter((r) => r.d >= 20).length, max: +Math.max(0, ...mv.map((r) => r.d)).toFixed(1) };
      const pick = mv.filter((r) => r.d >= 8 && free(r.p) && free(r.q)).sort((r, t) => t.p.b - r.p.b).slice(0, 20);
      const look = async (k, f) => (await A('bumps', fz[k].b64, pick.map(f), { w: Z.w })).filter((v) => v > 4).length;
      row.seen = { n: pick.length, first: await look(0, (r) => [r.p.x, r.p.y]), second: await look(1, (r) => [r.q.x, r.q.y]), stayed: await look(1, (r) => [r.p.x, r.p.y]) };
      // 十分钟里每一颗多快、近层一颗露面多久
      let vmax = 0, jump = 0;
      const life = [];
      const dt = 0.5, T = 600;
      for (const id of ids) {
        let a = mover(id, 0, S, size), born = null;
        const step = a.near ? dt : 5;
        for (let t = step; t <= T; t += step) {
          const b = mover(id, t, S, size);
          if (b.n === a.n) { const out2 = b.x < 0 || b.x > Z.w || b.y < 0 || b.y > horizon, v = Math.hypot(b.x - a.x, b.y - a.y) / step;
            if (!out2) vmax = Math.max(vmax, v);
            jump = Math.max(jump, (Math.abs(b.on * b.b - a.on * a.b) / step) * 255);
            if (a.near && !out2 && born == null && b.on > 0.3 && a.on <= 0.3) born = t;
            if (a.near && out2 && born != null) { life.push(t - born); born = null; }
          } else born = null;
          a = b;
        }
      }
      row.speed = +vmax.toFixed(2);
      row.life = life.length ? +Math.min(...life).toFixed(1) : null;
      row.fade = +jump.toFixed(2);       // 亮度一秒最多变几级（255 级）
      if (row.river.r < 0.98) fail(`${size}：隔 10 秒，河心那一块的相关只有 ${row.river.r}`);
      if (row.moved.max < 20) fail(`${size}：隔 10 秒，近层挪得最多的一颗只有 ${row.moved.max} 个像素`);
      if (row.speed > 12) fail(`${size}：最快的星一秒 ${row.speed} 个像素`);
      if (row.life != null && row.life < 20) fail(`${size}：近层有一颗从看得见到滑出画面只有 ${row.life} 秒`);
      if (row.fade > 12) fail(`${size}：有一颗星亮度一秒变了 ${row.fade} 级（蹦出来的）`);
      if (pick.length < 4 || row.seen.first < pick.length * 0.6 || row.seen.second < pick.length * 0.6 || row.seen.stayed > pick.length * 0.4) fail(`${size}：照算出来的地方没对上那些近层的星（${JSON.stringify(row.seen)}）`);
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 300); fail(`${size}：${row.note}`); }
    if (page) await page.context().close().catch(() => {});
    res.depth.push(row);
    console.log(`  ${size}：${JSON.stringify(row)}`);
    save();
  }
}

// ———————— still ————————
if (ONLY.includes('still')) {
  console.log('定住时钟、减少动效：');
  for (const [name, url, o] of [['?t= 定住', `${BASE}/?lang=zh&act=7&t=40&tier=${tierFor('phone')}`, {}], ['减少动效', `${BASE}/?lang=zh&act=7&tier=${tierFor('phone')}`, { reduced: true }]]) {
    const row = { name };
    let page = null;
    try {
      page = await open('phone', url, o);
      const f0 = await page.evaluate(() => window.__zero.frames());
      const a64 = await shot(page);
      await page.waitForTimeout(3000);
      await page.waitForFunction((f) => window.__zero.frames() >= f + 4, f0, { timeout: 120000 });
      const b64 = await shot(page);
      Object.assign(row, await A('diff', a64, b64, { w: 390 }));
      if (row.any > 0) fail(`${name}：隔 3 秒两张有 ${row.any} 个像素不一样（最多差 ${row.max} 级）`);
    } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); fail(`${name}：${row.note}`); }
    if (page) await page.context().close().catch(() => {});
    res.still.push(row);
    console.log(`  ${name}：${row.any ?? row.note} 个像素不一样`);
    save();
  }
}

// ———————— same ————————
if (ONLY.includes('same')) {
  if (!BEFORE) res.notes.push('没给改前的网址：第一到第六幕没跟改前比');
  else {
    console.log('没动的：');
    for (const [size, lang, ps] of [['phone', 'zh', [1, 1.88, 2.88, 3.88, 4.88, 5.88, 6.2, 6.4]], ['pc', 'zh', soft ? [1.88, 5.88, 6.4] : [1, 1.88, 2.88, 3.88, 4.88, 5.88, 6.2, 6.4]]]) {
      for (const p of ps) {
        const row = { size, p };
        const im = {};
        for (const [tag, base] of [['before', BEFORE], ['after', BASE]]) {
          let page = null;
          try {
            page = await open(size, `${base}/?lang=${lang}&act=${p}&t=5&tier=${soft ? 'low' : tierFor(size)}${size === 'phone' && !soft ? '&dpr=1.6' : ''}`);
            // 第五幕停下来以后还有一点余震，按真实时间上下抖（改前就这样），一张一个相位：改后多拍几张，跟改前那张比，取最像的
            im[tag] = [];
            for (let i = 0; i < (tag === 'after' && p === 4.88 ? 8 : 1); i++) im[tag].push(await shot(page));
          } catch (e) { row.note = String(e).split('\n')[0].slice(0, 200); }
          if (page) await page.context().close().catch(() => {});
        }
        if (im.before?.length) for (const b of im.after || []) {
          const d = await A('diff', im.before[0], b, { w: SIZES[size].w });
          if (row.big == null || d.big < row.big) Object.assign(row, d);
        }
        if (row.big == null) fail(`${size} P=${p}：没拍成（${row.note}）`);
        else if (row.big > 0.005) fail(`${size} P=${p}：跟改前差过 16 级的像素占 ${(row.big * 100).toFixed(3)}%`);
        res.same.push(row);
        console.log(`  ${size} P=${p}：差过 16 级的像素 ${row.big != null ? (row.big * 100).toFixed(4) + '%' : row.note}`);
        save();
      }
      // 地平线以下：照 v3.7 的数（99 分位 10 上下，没有倒影）
      let page = null;
      try {
        page = await open(size, `${BASE}/?lang=${lang}&act=7&t=40&tier=${tierFor(size)}`);
        const m = await horizonOf(page), b64 = await shot(page), r = await A('diff', b64, b64, { w: SIZES[size].w, horizon: m.horizon });
        res.same.push({ size, p: 7, below: r.below });
        console.log(`  ${size} 地平线以下 99 分位 ${r.below}`);
        if (r.below > 14) fail(`${size}：地平线以下不够暗（99 分位 ${r.below}）`);
      } catch (e) { res.notes.push(`${size} 地平线以下没量成：${String(e).slice(0, 120)}`); }
      if (page) await page.context().close().catch(() => {});
    }
  }
}

// ———————— turn ————————
if (ONLY.includes('turn')) {
  let page = null;
  try {
    page = await open('phone', `${BASE}/?lang=zh&act=7&t=40&tier=${soft ? 'low' : tierFor('phone')}`);
    // 时钟定住：停稳了就一帧不变
    const settle = async () => { let a = '', b = await shot(page); for (let i = 0; i < 15 && a !== b; i++) { a = b; await page.waitForTimeout(soft ? 2500 : 1200); b = await shot(page); } return b; };
    const up = await settle();
    for (const [width, height] of [[844, 390], [390, 844]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(soft ? 4000 : 1500); await settle(); }
    const d = await A('diff', up, await settle(), { w: 390 });
    res.turn = { big: d.big, list: await page.evaluate(() => document.documentElement.hasAttribute('data-bmode')) };
    if (d.big > 0.005 || res.turn.list) fail(`手机转一圈回来不一样：差过 16 级的像素占 ${(d.big * 100).toFixed(3)}%${res.turn.list ? '，五个名字挤成一排没回到天上' : ''}`);
    console.log(`转一圈：差过 16 级的像素 ${(d.big * 100).toFixed(4)}%`);
  } catch (e) { fail(`转屏：${String(e).split('\n')[0].slice(0, 200)}`); }
  if (page) await page.context().close().catch(() => {});
  save();
}

// ———————— warm ————————
if (ONLY.includes('warm')) {
  let page = null;
  try {
    page = await newPage('phone');
    await page.goto(`${BASE}/?lang=zh&tier=${tierFor('phone')}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__zero?.sky && window.__zero.q().warmLeft === 0 && window.__zero.q().textReady, null, { timeout: 240000, polling: 200 });
    const s = await page.evaluate(() => ({ haze: window.__zero.sky().haze, P: window.__zero.P(), q: window.__zero.q() }));
    res.warm = { haze: s.haze, P: s.P, warmed: s.q.warmed, probed: s.q.probed };
    if (s.haze[2] !== 0 || s.haze[0] < 64) fail(`开场热完了，河那张图还差 ${s.haze[2]} 条没画（${s.haze[0]}×${s.haze[1]}）`);
    console.log(`预热：河那张图 ${s.haze[0]}×${s.haze[1]}，还差 ${s.haze[2]} 条（这时候停在 P=${(+s.P).toFixed(2)}）`);
  } catch (e) { fail(`预热：${String(e).split('\n')[0].slice(0, 200)}`); }
  if (page) await page.context().close().catch(() => {});
}
await browser.close();

if (res.sky.length) {
  md.push('## 亮度、明暗', '', '| 画面 | 平均亮度（改前 → 改后，上限） | 最亮两成格子 / 最暗一半（改前 → 改后） | 不带字：太阳以外过 200 的 | 画了多少颗 |', '|---|---|---|---|---|');
  for (const r of res.sky) md.push(`| ${SIZES[r.size].w}×${SIZES[r.size].h} ${r.lang} | ${r.before?.mean ?? '—'} → ${r.after.mean ?? r.after.note}（${SIZES[r.size].lumaMax}） | ${r.before?.ratio ?? '—'} → ${r.after.ratio ?? '—'} 倍 | ${r.bare ? (r.bare.hot * 100).toFixed(3) + '%' : '—'} | ${r.n ? Object.entries(r.n).map(([k, v]) => `${k} ${v}`).join('、') : '—'} |`);
}
if (res.depth.length) {
  md.push('', '## 纵深（时钟走着，隔 10 秒两张）', '', '| 画面 | 河心那一块的相关 | 近层挪得最多 | 挪了 20 像素以上的 | 照算出来的地方找到 | 最快一秒 | 近层最短露面 | 亮度一秒最多变 |', '|---|---|---|---|---|---|---|---|');
  for (const r of res.depth) md.push(r.river ? `| ${SIZES[r.size].w}×${SIZES[r.size].h} | ${r.river.r} | ${r.moved.max} 像素 | ${r.moved.over20} 颗（量得到的 ${r.moved.n} 颗里） | ${r.seen.first} / ${r.seen.second}，共 ${r.seen.n}（对照：第二张原来的地方还亮着 ${r.seen.stayed}） | ${r.speed} 像素 | ${r.life ?? '—'} 秒 | ${r.fade} 级 |` : `| ${r.size} | ${r.note} |`);
}
if (res.still.length) md.push('', '## 定住', '', ...res.still.map((r) => `- ${r.name}：隔 3 秒两张 ${r.any === 0 ? '一模一样' : `${r.any ?? r.note} 个像素不一样`}`));
if (res.same.length) {
  md.push('', '## 没动的（跟改前比，差过 16 级的像素）', '', '| 画面 | 进度 | 占 |', '|---|---|---|');
  for (const r of res.same) md.push(r.below != null && r.p === 7 && r.big == null ? `| ${SIZES[r.size].w}×${SIZES[r.size].h} | 地平线以下（P = 7）99 分位 | ${r.below} |` : `| ${SIZES[r.size].w}×${SIZES[r.size].h} | ${r.p} | ${r.big != null ? (r.big * 100).toFixed(4) + '%' : r.note} |`);
}
if (res.turn) md.push('', `手机竖 → 横 → 竖转一圈：跟转之前差过 16 级的像素 ${(res.turn.big * 100).toFixed(4)}%。`);
if (res.warm) md.push('', `预热：热完的时候河那张图 ${res.warm.haze[0]}×${res.warm.haze[1]}，还差 ${res.warm.haze[2]} 条。`);
if (res.notes.length) md.push('', ...res.notes.map((n) => `- ${n}`));
md.push('', `## 没过的（${res.fails.length}）`, '', ...(res.fails.length ? res.fails.map((f) => `- ${f}`) : ['- 没有']));
writeFileSync(`${out}/v41-${ENGINE}.md`, md.join('\n') + '\n');
save();
console.log(res.fails.length ? `v4.1 没过 ${res.fails.length} 项` : 'v4.1 全过');
process.exit(STRICT && res.fails.length ? 1 : 0);

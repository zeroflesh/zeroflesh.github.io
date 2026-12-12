// v3.9 白昼杂货铺：页面这一头（货架的 3D 在 ./shelf.ts，懒加载；光怎么跟着钟走在 ./clock.ts）。
// 管的事：量 DOM 交给货架（每格物件摆哪、搁板多宽）；什么时候画（动的时候每帧画，停下来叠几帧补成精修的，没事就一帧不画）；
// 开场那一扫（光从日出扫到现在，1.4 秒，缓出；夜里是灯闪一下亮起来）；「营业中」右边那颗太阳 / 灯泡（点一下 3 秒走完一整天、回到现在）；
// 每分钟对一次表、从后台切回来马上对表；墙色、theme-color 跟着光走；电脑上货单和货架互相指（抬起来 / 加重）；
// 没有 WebGL、three 起不来：货架那块留着白格子（格子里印 glyph），链接照样能点。
// window.__shelf：给验收脚本的只读小口子（方位角、高度角、太阳还是灯、每格物件在屏幕上的包围盒、画了多少帧……）。
import { makeClock, type DayLight } from './clock';
import { CELL } from './dims';
import type { Shelf, ShelfItem, Tier, Layout } from './shelf';

const clock = makeClock();
const root = document.documentElement;
const Q = location.search;
const qp = new URLSearchParams(Q);
const host = document.querySelector<HTMLElement>('[data-shelf]');
const canvas = host?.querySelector<HTMLCanvasElement>('canvas') ?? null;
const cells = host ? [...host.querySelectorAll<HTMLAnchorElement>('[data-cell]')] : [];
const rows = [...document.querySelectorAll<HTMLAnchorElement>('[data-row]')];
const btn = document.querySelector<HTMLButtonElement>('[data-replay]');
const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pinnedT = clock.pinned(Q);
const noSweep = qp.get('sweep') === '0' || reduced;
const dclAt = (() => { const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined; return n?.domContentLoadedEventStart || performance.now(); })();

// —— 光：真钟点 + 动画（开场一扫 / 快进一天 / 灯闪） ——
let realM = clock.now(Q);
let virt: number | null = null;
let flicker = 1;
type Anim = { kind: 'sweep' | 'replay' | 'flicker'; t0: number; dur: number; from: number; to: number; warp?: Float32Array };
let anim: Anim | null = null;
const lifts = cells.map(() => ({ v: 0, to: 0, from: 0, t0: 0 }));
const LIFT_MS = 180;

const ease = { out: (x: number) => 1 - Math.pow(1 - x, 3), inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) };
/** 灯闪一下：亮—灭—亮—半灭—亮（0.5 秒） */
const FLICK: [number, number][] = [[0, 0], [0.07, 0.85], [0.12, 0.12], [0.2, 0.95], [0.27, 0.3], [0.36, 1], [1, 1]];
function flickAt(p: number) {
  for (let k = 1; k < FLICK.length; k++) if (p <= FLICK[k][0]) { const [a, va] = FLICK[k - 1], [b, vb] = FLICK[k]; return va + (vb - va) * ((p - a) / (b - a)); }
  return 1;
}
/** 快进一天的时间表：白天走得慢、夜里走得快（夜里 10 个钟头只占三成不到），两头缓起缓停，最后正好回到现在 */
function warpTable(from: number) {
  const n = 1440, w = new Float32Array(n + 1);
  let acc = 0;
  for (let k = 0; k <= n; k++) {
    w[k] = acc;
    const m = clock.wrap(from + k);
    acc += m >= clock.RISE - clock.TW && m <= clock.SET + clock.TW ? 1 : 0.32;
  }
  for (let k = 0; k <= n; k++) w[k] /= acc;
  return w;
}
function warpAt(w: Float32Array, p: number) {
  let lo = 0, hi = w.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (w[mid] <= p) lo = mid; else hi = mid; }
  const f = (p - w[lo]) / Math.max(1e-9, w[hi] - w[lo]);
  return lo + f;
}

function lightNow(): DayLight { return clock.light(virt ?? realM); }

// —— 墙色、theme-color、图标：跟着光走 ——
let lastHex = '', lastIcon = '';
function paintPage(l: DayLight) {
  if (l.hex !== lastHex) {
    lastHex = l.hex;
    root.style.setProperty('--wall', l.hex);
    if (meta) meta.content = l.hex;
  }
  if (l.icon !== lastIcon) { lastIcon = l.icon; root.setAttribute('data-light', l.icon); }
}

// —— 档位、清晰度 ——
function pickTier(): Tier {
  const t = qp.get('tier');
  if (t === 'high' || t === 'mid' || t === 'low') return t;
  try {
    const c = document.createElement('canvas').getContext('webgl2');
    const ext = c?.getExtension('WEBGL_debug_renderer_info');
    const r = c && ext ? String(c.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    c?.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r)) return 'low';
  } catch { /* 拿不到就当普通机器 */ }
  return phone() ? 'mid' : 'high';
}
const phone = () => matchMedia('(pointer: coarse)').matches || innerWidth < 600;
function pickDpr(tier: Tier) {
  const d = devicePixelRatio || 1;
  const cap = phone() ? 3 : 2;
  return Math.min(d, tier === 'low' ? Math.min(cap, 1.5) : cap);
}

// —— 量版面 ——
function measure(): Layout | null {
  if (!canvas || !cells.length) return null;
  const cr = canvas.getBoundingClientRect();
  if (cr.width < 10 || cr.height < 10) return null;
  const spots = cells.map((c) => (c.querySelector('.spot') as HTMLElement).getBoundingClientRect());
  const s = spots[0].width / CELL;
  const out: Layout = { w: cr.width, h: cr.height, s, cells: [], rows: [] };
  for (const r of spots) out.cells.push({ x: r.left + r.width / 2 - cr.left, line: r.bottom - cr.top });
  const byLine = new Map<number, DOMRect[]>();
  spots.forEach((r) => { const k = Math.round(r.bottom); (byLine.get(k) ?? byLine.set(k, []).get(k)!).push(r); });
  const pad = 0.7 * s;
  for (const [, rs] of byLine) {
    out.rows.push({ line: rs[0].bottom - cr.top, x0: Math.min(...rs.map((r) => r.left)) - cr.left - pad, x1: Math.max(...rs.map((r) => r.right)) - cr.left + pad });
  }
  return out;
}

// —— 画：一个按需的 rAF ——
let shelf: Shelf | null = null;
let raf = 0;
let settle: 'none' | 'show' | 'swap' = 'none';
let visible = true, onScreen = true;
let firstFrameMs = -1, ready = false, sweptOnce = false;
let pendingLayout = false;

function busy() { return !!anim || lifts.some((x) => x.v !== x.to); }
function kick() { if (!raf && shelf && visible && onScreen) raf = requestAnimationFrame(tick); }
function tick(now: number) {
  raf = 0;
  if (!shelf) return;
  if (pendingLayout) { pendingLayout = false; const L = measure(); if (L) shelf.layout(L, pickDpr(tierNow)); settle = 'none'; }
  // 动画（光在走 / 物件在动）
  let moving = false, lifting = false;
  if (anim) {
    const p = Math.min(1, (now - anim.t0) / anim.dur);
    if (anim.kind === 'sweep') virt = anim.from + (anim.to - anim.from) * ease.out(p);
    else if (anim.kind === 'replay') virt = anim.from + warpAt(anim.warp!, ease.inOut(p));
    else flicker = flickAt(p);
    moving = true;
    if (p >= 1) { anim = null; virt = null; flicker = 1; }
  }
  lifts.forEach((x, i) => {
    if (x.v === x.to) return;
    const p = Math.min(1, (now - x.t0) / LIFT_MS);
    x.v = p >= 1 ? x.to : x.from + (x.to - x.from) * ease.out(p);
    shelf!.setLift(i, x.v);
    moving = true; lifting = true;
  });
  const l = lightNow();
  paintPage(l);
  shelf.setLight(l, { flicker, wallHex: l.hex });
  if (moving || settle === 'none') {
    shelf.drawMove(moving && !lifting);
    if (!ready) firstFrame();
    settle = 'show';
    kick();
    return;
  }
  // 停下来了：叠帧补成精修的
  const per = ({ high: 4, mid: 2, low: 1 } as const)[tierNow];
  let done = false;
  for (let k = 0; k < per && !done; k++) done = shelf.accumulate(settle === 'show');
  if (!done) kick(); else settle = 'done' as typeof settle;
}
/** 光变了（每分钟对表、窗口变了……）但没有在动：重新叠，叠完一次换上去（不让噪点闪一下） */
function refresh(mode: 'swap' | 'show' = 'swap') {
  if (!shelf) return;
  shelf.restartAcc();
  if (settle === 'none') { kick(); return; }
  settle = mode;
  kick();
}

let tierNow: Tier = 'high';
function firstFrame() {
  ready = true;
  firstFrameMs = performance.now() - dclAt;
  host!.setAttribute('data-state', 'ready');
  // 画布淡进来（CSS 0.6 秒），淡完、从首页进来那层光也散了，再放开场那一下
  const arriving = root.classList.contains('from-light');
  const wait = 650 + (arriving ? 900 : 0);
  if (noSweep) return;
  setTimeout(startOpening, wait);
}
function startOpening() {
  if (sweptOnce) return;
  sweptOnce = true;
  const l = clock.light(realM);
  const t0 = performance.now();
  if (l.sun > 0.5 && realM > clock.RISE) anim = { kind: 'sweep', t0, dur: 1400, from: clock.RISE, to: realM };
  else if (l.lamp > 0.05) anim = { kind: 'flicker', t0, dur: 520, from: 0, to: 1 };
  if (anim && anim.kind === 'sweep') { virt = clock.RISE; }
  kick();
}

// —— 「营业中」右边的太阳 / 灯泡：点一下，影子 3 秒走完一整天，回到现在 ——
function replay() {
  if (!shelf || reduced) return;
  if (anim && anim.kind === 'replay') return;                       // 没放完再点不重来
  const from = realM;
  anim = { kind: 'replay', t0: performance.now(), dur: 3000, from, to: from + 1440, warp: warpTable(from) };
  flicker = 1;
  kick();
}
btn?.addEventListener('click', replay);

// —— 每分钟对一次表；从后台切回来马上对表 ——
let tickTimer = 0;
function syncClock() {
  if (pinnedT != null) return;
  const m = clock.now(Q);
  const before = clock.light(realM), after = clock.light(m);
  realM = m;
  const moved = Math.abs(before.az - after.az) > 0.02 || Math.abs(before.el - after.el) > 0.02 || before.hex !== after.hex || Math.abs(before.lamp - after.lamp) > 0.002;
  if (!busy()) { paintPage(after); if (moved) refresh('swap'); }
}
function scheduleMinute() {
  clearTimeout(tickTimer);
  if (pinnedT != null) return;
  const d = new Date();
  const ms = 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 40;
  tickTimer = window.setTimeout(() => { syncClock(); scheduleMinute(); }, ms);
}
document.addEventListener('visibilitychange', () => {
  visible = !document.hidden;
  if (visible) { syncClock(); scheduleMinute(); kick(); }
});

// —— 电脑：货单一行 ↔ 货架一格 ——
const desk = matchMedia('(min-width: 1024px) and (hover: hover)');
function lift(i: number, on: boolean) {
  const x = lifts[i];
  if (!x || !shelf) return;
  const to = on ? 1 : 0;
  if (x.to === to) return;
  x.from = x.v; x.to = to; x.t0 = performance.now();
  if (reduced) { x.v = to; shelf.setLift(i, to); refresh('show'); return; }
  kick();
}
function hot(i: number, on: boolean) { rows[i]?.classList.toggle('hot', on); cells[i]?.classList.toggle('hot', on); }
rows.forEach((r, i) => {
  const on = () => { if (desk.matches) lift(i, true); };
  const off = () => lift(i, false);
  r.addEventListener('pointerenter', on); r.addEventListener('pointerleave', off);
  r.addEventListener('focus', () => lift(i, true)); r.addEventListener('blur', off);
});
cells.forEach((c, i) => {
  c.addEventListener('pointerenter', () => { if (desk.matches) { hot(i, true); lift(i, true); } });
  c.addEventListener('pointerleave', () => { hot(i, false); lift(i, false); });
});

// —— 起 ——
function fallback(why: string) {
  host?.setAttribute('data-state', 'fallback');
  const l = () => lightNow();
  (window as unknown as { __shelf: unknown }).__shelf = {
    ready: false, fallback: why, frames: () => 0, settled: () => true, anim: () => null, boxes: () => [],
    light: () => { const x = l(); return { az: x.az, el: x.el, sun: x.sun, lamp: x.lamp, key: x.lamp > 0.5 ? 'lamp' : 'sun', lampAz: x.lampAz, lampEl: x.lampEl, wall: x.hex, m: x.m, flicker: 1 }; },
  };
}
async function boot() {
  if (!host || !canvas) return;
  paintPage(lightNow());
  if (qp.has('nogl')) return fallback('nogl');
  let ok = false;
  try { ok = !!document.createElement('canvas').getContext('webgl2'); } catch { ok = false; }
  if (!ok) return fallback('no-webgl2');
  let mod: typeof import('./shelf');
  try { mod = await import('./shelf'); } catch { return fallback('import'); }
  tierNow = pickTier();
  const items: ShelfItem[] = cells.map((c) => ({ slug: c.dataset.slug || '', kind: (c.dataset.prop || null) as ShelfItem['kind'], glyph: c.dataset.glyph || '' }));
  try {
    shelf = mod.createShelf(canvas, items, { tier: tierNow, dpr: pickDpr(tierNow), aa: pickDpr(tierNow) < 2.5 });
  } catch { return fallback('init'); }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); host.setAttribute('data-state', 'fallback'); }, false);
  canvas.addEventListener('webglcontextrestored', () => { pendingLayout = true; settle = 'none'; host.setAttribute('data-state', 'ready'); kick(); }, false);
  const L = measure();
  if (!L) return fallback('layout');
  shelf.layout(L, pickDpr(tierNow));
  const solo = qp.get('solo');
  if (solo) shelf.solo(cells.findIndex((c) => c.dataset.slug === solo));
  // 开场：白天先摆在日出那一刻，淡进来以后再扫到现在；夜里先灭着灯
  const l0 = clock.light(realM);
  if (!noSweep && l0.sun > 0.5 && realM > clock.RISE) virt = clock.RISE;
  else if (!noSweep && l0.lamp > 0.05) flicker = 0;
  expose();
  kick();
  new ResizeObserver(() => { pendingLayout = true; settle = 'none'; kick(); }).observe(host);
  new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); if (onScreen) kick(); }, { rootMargin: '200px' }).observe(host);
  scheduleMinute();
  addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) { syncClock(); scheduleMinute(); refresh('swap'); } });
  addEventListener('pagehide', () => { clearTimeout(tickTimer); cancelAnimationFrame(raf); raf = 0; });
}

// —— 验收用的只读小口子 ——
function expose() {
  const api = {
    get ready() { return ready; },
    get tier() { return tierNow; },
    get dpr() { return shelf?.size.dpr ?? 0; },
    get firstFrameMs() { return firstFrameMs; },
    /** 现在的光：方位角、高度角（太阳）、太阳 / 灯各几成、主光是太阳还是灯 */
    light() { const l = lightNow(); return { az: l.az, el: l.el, sun: l.sun, lamp: l.lamp, key: l.lamp > 0.5 ? 'lamp' : 'sun', lampAz: l.lampAz, lampEl: l.lampEl, wall: l.hex, m: l.m, flicker }; },
    frames() { return shelf?.stats.frames ?? 0; },
    /** 停稳了：没有动画、叠帧叠完了 */
    settled() { return ready && !busy() && settle === 'done'; },
    anim() { return anim ? anim.kind : null; },
    /** 每样物件在屏幕上的包围盒（视口坐标，CSS 像素） */
    boxes() {
      if (!shelf || !canvas) return [];
      const cr = canvas.getBoundingClientRect();
      return shelf.boxes().map((b, i) => (b ? { slug: cells[i]?.dataset.slug, x: b.x + cr.left, y: b.y + cr.top, w: b.w, h: b.h } : null));
    },
    stats() { return shelf ? { ...shelf.stats, ...shelf.size } : null; },
  };
  (window as unknown as { __shelf: unknown }).__shelf = api;
}

boot();

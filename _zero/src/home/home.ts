// 首页的手：滚动 → 进度、停手以后自己走到展示位置（./glide.ts）、字（星尘字放进 3D，页面里的真字跟着它摆）、右边七个刻度、声音、「进去」、
// 天上的名字、「目录」、没有 WebGL 时的静态图。画面本身在 ../scene/genesis.ts（three.js 跟它一起异步加载）。
// v3.1：画面上只留名字——首屏 wordmark + 往下滑的小提示，第二到第六幕栏目名 + 「进去」。
// v3.2（Song 11-28 选的 C 星空目录）：顶栏正中「目录」快进到「开天」那片天；五个名字挂在天上五样造物旁边，点名字或造物本身就冲进去；
//   从栏目页按「后退」回到离开时那片天。
// v3.3（Song 11-28）：
//   - 10:11「每一个板块点了主动走完到到展示的位置」：停手以后页面自己走到一幕的展示位置；刻度、「目录」、天上的名字、Tab、键盘都一路走到底（glide.ts）。
//     点了「进去」一口气扎进去，中途滑、点、滚轮都不打断；从栏目页后退回来，直接就在离开时那一幕的展示位置。
//   - 10:31 选的 A 星尘字：字也是造出来的（../scene/stardust.ts、words.ts）。页面里的文字和链接照旧在 DOM 里（读屏、Tab、搜索、翻译开关都靠它），
//     只是看不见；画面上看到的是 3D 的那份，这里每帧把真字摆到 3D 那份在屏幕上的位置，两份对得上、点的位置也对得上。
// v3.7（Song 11-28 23:35 – 11-29 11:30）：中文大字写成「光书」（textDefs 里标 kai：一颗彗星照笔顺写出来，画在 3D 里）；
//   「进去」也画进 3D（名字正下方的落款，跟名字同一束光），页面里那个「进去」只留点得到的框；
//   页尾改片尾字幕：挪到地平线下面那片暗水里，停在「开天」的展示位置时看不见，往下再滑一点（滑过「开天」以后），画面跟着往上走、字幕从下面出来。
// v3.8（Song 11-29 11:41）：页尾改「门牌」，最底下一颗会转的小地球（../scene/globe.ts：画面外不画，这里量它在不在可见区域里）；英文「开天」那句小号大写。
import * as sound from './sound';
import { SCROLL, DIVE_MS, HITSTOP_MS, SECTION_HEX, NAMES, REST_PS, restP, DUST, KAISHU, type Tier } from '../scene/tune';
import { kaiLine } from '../i18n/guangshu';
import { scrollToP, pToScroll, qRot, ss, type State, type V3 } from '../scene/timeline';
import type { Genesis, Marks } from '../scene/genesis';
import type { ItemDef } from '../scene/stardust';
import { COL } from '../scene/timeline';
import { createGlide, type GlideKind } from './glide';

const root = document.documentElement;
const stage = document.querySelector<HTMLElement>('[data-stage]')!;
const host = document.querySelector<HTMLElement>('[data-gl-host]')!;
const uiLayer = document.querySelector<HTMLElement>('[data-ui]')!;
const flood = document.querySelector<HTMLElement>('[data-flood]')!;
const hero = document.querySelector<HTMLElement>('[data-hero]')!;
const acts = [...document.querySelectorAll<HTMLElement>('.act[data-act]')];
const ticks = [...document.querySelectorAll<HTMLButtonElement>('[data-tick]')];
const ticksNav = document.querySelector<HTMLElement>('[data-ticks]')!;
const endBox = document.querySelector<HTMLElement>('[data-end]')!;
const mottoEl = document.querySelector<HTMLElement>('.motto')!;
const footEl = document.querySelector<HTMLElement>('[data-credits]')!;   // v3.7 片尾字幕（地平线下面那片暗水里）
const still = document.querySelector<HTMLImageElement>('.still')!;
const stills: { l: string[]; p: string[] } = JSON.parse(still.dataset.stills || '{"l":[],"p":[]}');
const nMoons = Number(stage.dataset.moons || 0);
const indexBtn = document.querySelector<HTMLButtonElement>('[data-index]');
const skyNav = document.querySelector<HTMLElement>('[data-sky]')!;
const names = [...document.querySelectorAll<HTMLAnchorElement>('[data-sky-go]')];
const lead = document.querySelector<HTMLElement>('[data-lead]')!;
const cards = new Map<number, { card: HTMLElement; h: HTMLElement; go: HTMLElement }>();
for (const el of acts) {
  const k = Number(el.dataset.act);
  const card = el.querySelector<HTMLElement>('.card'), h = el.querySelector<HTMLElement>('.act-name'), go = el.querySelector<HTMLElement>('.go');
  if (card && h && go) cards.set(k, { card, h, go });
}

const q = new URLSearchParams(location.search);
const num = (k: string) => (q.has(k) && Number.isFinite(parseFloat(q.get(k)!)) ? parseFloat(q.get(k)!) : null);
const freezeP = num('act');
const freezeT = num('t');
const tierQ = q.get('tier') as Tier | null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (q.has('still')) root.setAttribute('data-still', '');
let seen = false;
try { seen = sessionStorage.getItem('zero.opener') === '1'; } catch { /* 无痕 */ }
const lang = () => (root.getAttribute('data-lang') === 'zh' ? 'zh' : 'en') as 'en' | 'zh';

// —— 从栏目页按「后退」回来：直接就在离开时那一幕的展示位置（从天上进去的回到天上），不放开场、不演、不走 ——
const BACK_KEY = 'zero.back';
let backP: number | null = null;
try {
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  const isBack = nav ? nav.type === 'back_forward' : (performance as unknown as { navigation?: { type: number } }).navigation?.type === 2;
  const raw = sessionStorage.getItem(BACK_KEY);
  sessionStorage.removeItem(BACK_KEY);
  if (raw && isBack && freezeP == null) {
    const v = JSON.parse(raw) as { P?: number };
    if (typeof v.P === 'number' && v.P > 1.02) backP = nearestRest(v.P);
  }
} catch { /* 存不了就照常从头放 */ }
function nearestRest(p: number) { let b: number = REST_PS[0]; for (const r of REST_PS) if (Math.abs(r - p) < Math.abs(b - p)) b = r; return b; }

// —— 滚动 → 进度 ——
const vh = () => Math.max(1, stage.clientHeight);
const scrollP = () => scrollToP(window.scrollY / vh(), SCROLL.hold, SCROLL.acts);
const scrollYFor = (p: number) => pToScroll(p, SCROLL.hold, SCROLL.acts) * vh();

let g: Genesis | null = null;
let P = freezeP ?? backP ?? (reduced ? 1 : 0);
let st: State | null = null;
let going = false;

// —— 停手以后自己走（glide）——
/** 一口气走过好几幕（目录、跨幕的刻度）：路过的幕名不冒出来，门的闷响不一路响 */
let ffing = false;
const glide = createGlide({
  stage, reduced,
  driver: () => g,
  P: () => (g ? g.P : scrollP()),
  blocked: () => going || freezeP != null,
  // v3.6：要起步了——画面还没热完就下一帧一口气热完（顿在起步前，不顿在半路；热完 onWarmFlush 让 glide 把那段时间让出来）
  prepare: () => { g?.warmNow(); },
  onChange: (gl) => {
    ffing = !!gl?.pass;
    root.toggleAttribute('data-ff', gl?.kind === 'index');
    const k = gl ? REST_PS.indexOf(gl.to as (typeof REST_PS)[number]) + 1 : -1;
    g?.words.setPass(ffing, k);
    textFor(g ? P : scrollP());   // 起步、落定都马上更新一下字（没有 3D 的时候没有每帧的回调）
  },
});
const goTo = (p: number, kind: GlideKind) => { if (!going) glide.to(p, kind); };
/** v3.6 ?fps 第三行：上一次自己走「离手 → 到位」几秒、中途被打断几回（手指 / 滚轮） */
function walkLine() {
  const w = glide.walk;
  return w ? `上一次 离手→到位 ${(w.ms / 1000).toFixed(2)} 秒 · 打断 ${w.stops} 回 · ${w.src === 'touch' ? '手指' : '滚轮'}` : '上一次 离手→到位 —';
}

// —— 字：开着的才亮，换了才动 DOM ——
const on = (el: Element, v: boolean) => { if (el.classList.contains('on') !== v) el.classList.toggle('on', v); };
/** 现在亮第几个刻度：跟展示位置那张表对得上（第 k 幕从它的展示位置往前 0.12 起算） */
export function tickFor(p: number) { return p < 1.12 ? 1 : Math.min(7, Math.floor(p - 0.12) + 1); }
let dustOn = false;   // 3D 的星尘字搭好了（页面里的真字只留着给读屏、Tab、搜索）
function textFor(p: number) {
  const a = (k: number) => Math.min(1, Math.max(0, p - (k - 1)));
  on(hero, !ffing && p >= 0.86 && p < 1.1);
  root.toggleAttribute('data-opening', p < 0.86);
  root.toggleAttribute('data-scrolled', p > 1.1);
  root.toggleAttribute('data-sky', p > 6.45);
  for (const el of acts) {
    const k = Number(el.dataset.act);
    const ak = a(k);
    if (k === 7) { on(el, ak > 0.86); continue; }
    // 有星尘字：名字聚得差不多了，「进去」才露出来、点得着；没有 3D：照 v3.2 的规矩
    if (dustOn && g) on(el, !ffing && g.words.f(`a${k}`) > 0.8);
    else on(el, !ffing && ak > 0.52 && ak < 0.975);
  }
  const cur = tickFor(p);
  ticks.forEach((b) => on(b, Number(b.dataset.tick) === cur));
}

// —— 第七幕：那句话那块天要留暗。告诉画面它在屏幕上哪（量的是排好版的位置，没亮也量得到）——
function markEnd() {
  if (!g) return;
  const r = mottoEl.getBoundingClientRect();
  const W = Math.max(1, innerWidth), H = Math.max(1, vh());
  // v4.1：字真正占多宽（每一行的字从哪到哪）
  const rg = document.createRange();
  rg.selectNodeContents(mottoEl);
  let x0 = 1e9, x1 = -1e9;
  for (const q of rg.getClientRects()) if (q.width > 1 && q.width < r.width - 1) { x0 = Math.min(x0, q.left); x1 = Math.max(x1, q.right); }
  g.setTextBox((r.left + r.right) / 2 / W, (r.top + r.bottom) / 2 / H, r.width / W, r.height / H, x1 > x0 ? (x1 - x0) / W : undefined);
}

// —— 声音：门动一下响一声；第五幕炸开；第七幕石头升天（只加这一声）；进去。一口气快进时不一路响，只留石头升天那一声 ——
let lastP = P;
function soundFor(p: number) {
  sound.setLevel(p);
  if (!ffing) for (const m of [1.03, 2.03, 3.03, 4.03, 5.03, 6.05]) if ((lastP < m && p >= m) || (lastP > m && p <= m)) sound.thud();
  if (lastP < 6.2 && p >= 6.2) sound.rise();
  lastP = p;
}

// —— 进去：镜头扎进那样造物本身，满屏变成它的颜色，再落到栏目页。一口气：中途滑、点、滚轮都不打断，镜头不乱动 ——
function prefetch(href: string) {
  if (document.querySelector(`link[rel="prefetch"][href="${href}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'prefetch';
  l.href = href;
  document.head.appendChild(l);
}
function targetFor(k: number): V3 | null {
  if (!g || !st || k <= 1) return null;
  const s = st;
  if (k === 2) return s.sun.c;
  if (k === 3) {
    let best = 0;
    s.moons.forEach((m, i) => { if (m.hi > s.moons[best].hi) best = i; });
    return s.moons.length && s.moons[best].hi > 0.05 ? s.moons[best].p : s.ring.c;
  }
  if (k === 4) return s.whale.c;
  if (k === 5) return s.arm.c;
  const o = s.orbits[2];
  const f = qRot(o.q, [0, 0, o.R]);
  return [o.c[0] + f[0], o.c[1] + f[1], o.c[2] + f[2]];
}
/** 记下回来时该在的展示位置（离开时那一幕的；从天上进去的回到天上） */
let backTo: number | null = null;
function saveBack(p?: number) {
  const v = p ?? backTo ?? nearestRest(g ? g.P : P);
  try { sessionStorage.setItem(BACK_KEY, JSON.stringify({ P: v })); } catch { /* 存不了就算了 */ }
}
// 往里扎的时候：滚轮、手指滑、翻页键都拦下来（只在这时候挂着，平时不挡滚动）
const blockEv = (e: Event) => { if (going) e.preventDefault(); };
const blockKey = (e: KeyboardEvent) => { if (going && [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) e.preventDefault(); };
function lockDive(onIt: boolean) {
  const f = onIt ? window.addEventListener : window.removeEventListener;
  f.call(window, 'wheel', blockEv as EventListener, { passive: false } as AddEventListenerOptions);
  f.call(window, 'touchmove', blockEv as EventListener, { passive: false } as AddEventListenerOptions);
  f.call(window, 'keydown', blockKey as EventListener, { capture: true } as AddEventListenerOptions);
}
async function go(href: string, color: string, target: V3 | null, hotK = -1, rest?: number) {
  if (going) return;
  going = true;
  glide.stop();
  lockDive(true);
  backTo = rest ?? nearestRest(g ? g.P : P);
  saveBack(backTo);
  g?.drive(g.P);                    // 进度定住：镜头只管往里扎，不跟着滚动乱动
  g?.words.setDiving(true);
  if (hotK >= 0) { g?.setHot(hotK); names[hotK]?.classList.add('hot'); }   // 点的那样先亮一下：马上看得见
  sound.swell();
  prefetch(href);
  try { sessionStorage.setItem('zero.arrive', color); } catch { /* 存不了就不淡出 */ }
  flood.style.background = color;
  root.setAttribute('data-diving', '');
  if (!g || reduced || !target) {
    flood.style.transition = 'opacity .5s ease';
    flood.style.opacity = '1';
    setTimeout(() => { location.href = href; }, 520);
    return;
  }
  await g.enter(target, DIVE_MS, (s) => { flood.style.opacity = String(ss(0.5, 0.96, s)); });
  flood.style.opacity = '1';   // 栏目页来得慢：就停在满屏颜色上等，不露出半截画面
  location.href = href;
}
window.addEventListener('pagehide', () => saveBack());
// 按「后退」回来、页面是从缓存里整页拿回来的：颜色、镜头、名字都复位，直接摆在离开时那一幕的展示位置
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const rest = backTo ?? nearestRest(g ? g.P : P);
  going = false;
  lockDive(false);
  flood.style.opacity = '0';
  flood.style.transition = '';
  root.removeAttribute('data-diving');
  names.forEach((a) => a.classList.remove('hot'));
  labelK = -1; focusK = -1;
  g?.setHot(-1);
  glide.stop();
  g?.reset();
  glide.setScroll(Math.ceil(scrollYFor(rest)));
  g?.jump(rest);
  g?.words.setDiving(false);
  g?.words.snap();
  if (rest >= 7) root.setAttribute('data-names-now', '');
});
const plain = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
// v3.7「进去」画在 3D 里：页面里那个框指上去、按下去、Tab 到它，3D 那道底线亮一档
document.querySelectorAll<HTMLAnchorElement>('[data-go]').forEach((a) => {
  const k = Number(a.dataset.go);
  const hot = (on: boolean) => g?.words.setGoHot(k, on);
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hot(true); });
  a.addEventListener('pointerleave', () => hot(false));
  a.addEventListener('pointerdown', () => hot(true));
  a.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') hot(false); });
  a.addEventListener('pointercancel', () => hot(false));
  a.addEventListener('focus', () => hot(a.matches(':focus-visible')));
  a.addEventListener('blur', () => hot(false));
});
document.querySelectorAll<HTMLAnchorElement>('[data-go]').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (plain(e)) return;
    e.preventDefault();
    const k = Number(a.dataset.go);
    go(a.href, SECTION_HEX[k - 2], targetFor(k), -1, restP(k));
  });
});
// 兜底那一排（没有 WebGL 时才看得见）：照样先满屏它的颜色再进
document.querySelectorAll<HTMLAnchorElement>('[data-end-go]').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (plain(e)) return;
    e.preventDefault();
    const i = Number(a.dataset.endGo);
    go(a.href, SECTION_HEX[i], targetFor(i + 2), -1, 7);
  });
});

// ———————————— 天上的五个名字（目录）————————————
// 0 日 · 千手院｜1 环 · 赛博杂货铺｜2 鲸 · 标本｜3 器 · 文物｜4 轨道 · 法典（跟 ENTRIES、SECTION_HEX 一个顺序）
// 版面两种：sky = 名字挂在天上（电脑、平板、细长的手机）；list = 退路 B（Song 点过头的）：矮的手机竖屏、手机横着，天上挂不下五个名字——
//   点「目录」画面压暗，五个名字竖着一列，点哪个直接进；天上不挂名字，结尾照旧露着那一排五个名字。
// v3.3：名字贴着它自己那样东西（碎块从哪来、字就在哪）：候选位置都从那样东西在屏幕上的外沿出发；
//   点的判定放宽：点在名字刚才 0.3 秒内待过的地方也算点中（巨鲸在游，名字跟着走）。
let mode: 'sky' | 'list' = 'sky';
let namesOn = false;
let focusK = -1, labelK = -1;
let hoverXY: [number, number] | null = null;
const PAD_X = 12, PAD_Y = 14;                     // .nm 的内边距：点得到的范围大，字本身小
let sizes: { w: number; h: number }[] = [];
let obst = { W: 1, H: 1, top: 56, ticks: null as Box | null, motto: null as Box | null, foot: null as Box | null };
interface Box { x: number; y: number; w: number; h: number }
const boxes: (Box | null)[] = [null, null, null, null, null];
const picks: (string | null)[] = [null, null, null, null, null];   // 上一帧挑的那个候选（不来回跳）
const shown: (Box | null)[] = [null, null, null, null, null];    // 上一帧摆出来的地方（换地方时从这里滑过去）
const slideUntil = [0, 0, 0, 0, 0];
const MOVE_COST = 0.45;                                          // 离上一帧的地方每远 1 像素多算几分
let lastPlace = 0;
/** 每个名字刚才 0.3 秒内待过的框：点在那儿也算点中 */
const trail: { t: number; b: Box }[][] = [[], [], [], [], []];
const TRAIL_MS = 300;
let law: { j: number; X: V3; dir: string } | null = null;
let lawAway = 0;
let leadAt: { x: number; y: number; j: number; X: V3 } | null = null;
let collide = 0;
const LEAD = 26;   // 细线多长（像素）

function measureNames() {
  shown.fill(null);                            // 版面变了：上一帧的地方不算数，不从那儿滑过来
  root.toggleAttribute('data-bmode', false);   // 先按「挂在天上」量名字的大小
  sizes = names.map((a) => ({ w: a.offsetWidth, h: a.offsetHeight }));
  root.toggleAttribute('data-bmode', mode === 'list');
  const ur = uiLayer.getBoundingClientRect();
  const rel = (r: DOMRect): Box => ({ x: r.left - ur.left, y: r.top - ur.top, w: r.width, h: r.height });
  const hd = document.querySelector<HTMLElement>('.hd-row');
  obst = {
    W: Math.max(1, ur.width), H: Math.max(1, ur.height),
    top: hd ? hd.getBoundingClientRect().bottom - ur.top - 4 : 56,
    ticks: rel(ticksNav.getBoundingClientRect()),
    motto: rel(mottoEl.getBoundingClientRect()),
    // v3.7：页尾挪到地平线下面那片暗水里（片尾字幕，停在「开天」时不在画面里）：天上的名字照样不进水里——水面那一截当页尾那块不能压的地方
    foot: waterBox(ur.width, ur.height),
  };
}
/** 「开天」那片天最后地平线以下那一截水（屏幕坐标，相对字那一层） */
function waterBox(W: number, H: number): Box {
  let hy = H * 0.745;
  try { const m = g?.marksAt(7, 5); if (m && m.horizon > 0 && m.horizon < H) hy = m.horizon; } catch { /* 量不到就按 0.745 */ }
  return { x: 0, y: hy, w: W, h: H - hy };
}
const grow = (b: Box, d: number): Box => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });
const inner = (b: Box): Box => ({ x: b.x + PAD_X, y: b.y + PAD_Y, w: Math.max(1, b.w - 2 * PAD_X), h: Math.max(1, b.h - 2 * PAD_Y) });
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inBox = (x: number, y: number, b: Box) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function boxCircle(b: Box, cx: number, cy: number, r: number) {
  const dx = Math.max(b.x - cx, 0, cx - (b.x + b.w)), dy = Math.max(b.y - cy, 0, cy - (b.y + b.h));
  return Math.max(0, r - Math.hypot(dx, dy)) / Math.max(r, 1);   // 0 = 不碰；越往里越大
}
function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
  return Math.hypot(x - (ax + t * vx), y - (ay + t * vy));
}
function polyDist(x: number, y: number, pts: number[], closed: boolean) {
  let d = 1e9;
  const n = pts.length / 2;
  for (let i = 0; i < n - 1 + (closed ? 1 : 0); i++) {
    const j = (i + 1) % n;
    d = Math.min(d, segDist(x, y, pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]));
  }
  return d;
}
function inPoly(x: number, y: number, pts: number[]) {
  let c = false;
  for (let i = 0, n = pts.length / 2, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2], yi = pts[i * 2 + 1], xj = pts[j * 2], yj = pts[j * 2 + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** 定版面：手机竖着的时候量一下那句话下面、页脚上面还空着多大一截天——够摆浑天仪（≥ 84 像素）就挂在天上，不够就退回 B 的列表 */
function decideMode() {
  const o = obst;
  const phonePortrait = o.W < 600 && o.W < o.H;
  const shortLandscape = o.H < 500 && o.W > o.H;
  let tall = true, band = -0.33;
  if (phonePortrait && o.motto && o.foot) {
    const y0 = o.motto.y + o.motto.h, y1 = o.foot.y;
    tall = y1 - y0 >= 84;
    band = 1 - ((y0 + y1) / o.H);
  }
  g?.setPhone(tall, band);
  // ?list 当退路 B、?sky 硬挂在天上（截「打架」的图用）
  const m = q.has('sky') ? 'sky' : (phonePortrait && !tall) || shortLandscape || q.has('list') ? 'list' : 'sky';
  if (m !== mode) {
    mode = m;
    root.toggleAttribute('data-bmode', m === 'list');
    closeList();
    if (m === 'list') { namesOn = false; root.removeAttribute('data-names'); names.forEach((a) => { a.style.transform = ''; a.classList.remove('ok'); }); }
  }
}
/** 造物在屏幕上的「身子」：中心、横竖半径 */
function bodyOf(m: Marks, k: number) {
  if (k === 0) return { cx: m.sun.x, cy: m.sun.y, rx: m.sun.r, ry: m.sun.r };
  if (k === 3) return { cx: m.arm.x, cy: m.arm.y, rx: m.arm.r, ry: m.arm.r };
  if (k === 1) {
    const p = m.ring.pts ?? [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2 + 4, ry: (y1 - y0) / 2 + 4 };
  }
  const w = m.whale;
  const x0 = Math.min(w.ax!, w.bx!) - w.r, x1 = Math.max(w.ax!, w.bx!) + w.r, y0 = Math.min(w.ay!, w.by!) - w.r, y1 = Math.max(w.ay!, w.by!) + w.r;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
}
/** 贴着造物外沿的候选落点：(ax, ay) 外沿上一点（再往外 gap），(nx, ny) 往外的方向 */
interface Cand { id: string; ax: number; ay: number; nx: number; ny: number; pref: number }
function outline(m: Marks, k: number, tall: string): Cand[] {
  const out: Cand[] = [];
  // 往哪边放先试（越小越先）：右、右下、下、左下、左、左上、上、右上
  const PREFS: Record<string, number[][]> = {
    wide: [[0, 2, 4, 6, 3, 5, 9, 1], [4, 2, 0, 3, 6, 9, 9, 5], [3, 1, 0, 2, 5, 7, 9, 6], [0, 2, 5, 7, 4, 6, 8, 1], []],
    tab: [[0, 2, 4, 6, 3, 5, 9, 1], [4, 1, 0, 2, 5, 7, 9, 6], [3, 1, 0, 2, 5, 7, 4, 6], [0, 2, 5, 7, 4, 6, 3, 1], []],
    tall: [[0, 2, 4, 6, 3, 5, 9, 1], [6, 4, 3, 2, 0, 1, 5, 7], [3, 1, 0, 2, 5, 7, 4, 6], [0, 2, 5, 7, 4, 6, 3, 1], []],
  };
  const PREF = PREFS[tall]?.[k] ?? [];
  const dirPref = (nx: number, ny: number) => {
    const a = Math.atan2(ny, nx);
    const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;   // 0 右 1 右下 2 下 3 左下 4 左 5 左上 6 上 7 右上
    return (PREF[i] ?? 5) * 5;
  };
  if (k === 0 || k === 3) {
    const b = k === 0 ? m.sun : m.arm;
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2, nx = Math.cos(t), ny = Math.sin(t);
      out.push({ id: `c${i}`, ax: b.x + nx * b.r, ay: b.y + ny * b.r, nx, ny, pref: dirPref(nx, ny) });
    }
  } else if (k === 1) {
    const p = m.ring.pts ?? [];
    const n = p.length / 2;
    let cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { cx += p[i * 2]; cy += p[i * 2 + 1]; }
    cx /= Math.max(1, n); cy /= Math.max(1, n);
    for (let i = 0; i < n; i++) {
      let nx = p[i * 2] - cx, ny = p[i * 2 + 1] - cy;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l; ny /= l;
      out.push({ id: `r${i}`, ax: p[i * 2] + nx * 6, ay: p[i * 2 + 1] + ny * 6, nx, ny, pref: dirPref(nx, ny) });
    }
  } else if (k === 2) {
    const w = m.whale;
    const ax = w.ax!, ay = w.ay!, bx = w.bx!, by = w.by!;
    let tx = bx - ax, ty = by - ay;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    const px = -ty, py = tx;
    // 沿着身子 13 个点、两边各一排：鲸往前游、名字要让开别的东西时一小步一小步挪，不一下挪开一大截
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
      for (const sgn of [1, -1]) {
        const nx = px * sgn, ny = py * sgn;
        out.push({ id: `w${i}${sgn > 0 ? 'a' : 'b'}`, ax: x + nx * w.r * 1.05, ay: y + ny * w.r * 1.05, nx, ny, pref: dirPref(nx, ny) });
      }
    }
    out.push({ id: 'wh', ax: ax - tx * w.r, ay: ay - ty * w.r, nx: -tx, ny: -ty, pref: dirPref(-tx, -ty) + 10 });
    out.push({ id: 'wt', ax: bx + tx * w.r, ay: by + ty * w.r, nx: tx, ny: ty, pref: dirPref(tx, ty) + 10 });
  }
  return out;
}
function candidate(c: Cand, w: number, h: number, gap = 7): Box {
  const ax = c.ax + c.nx * gap, ay = c.ay + c.ny * gap;
  const iw = w - 2 * PAD_X, ih = h - 2 * PAD_Y;
  // 往外的方向偏右就把字放在那一点右边、偏左放左边、居中放正中——连续地过渡（以前是三档，鲸一转身过了门槛，字一下挪开半个字宽）
  const sx = Math.max(-1, Math.min(1, c.nx / 0.5)), sy = Math.max(-1, Math.min(1, c.ny / 0.5));
  const ix = ax - (iw * (1 - sx)) / 2;
  const iy = ay - (ih * (1 - sy)) / 2;
  return { x: ix - PAD_X, y: iy - PAD_Y, w, h };
}
/** 这个位置放名字有多糟：0 = 挺好；≥ 500 = 压到别的名字、那句话、顶栏、出屏 */
function badness(bx: Box, k: number, m: Marks): number {
  const o = obst, t = inner(bx);
  let c = 0;
  if (t.x < 8 || t.x + t.w > o.W - 8 || t.y < o.top || t.y + t.h > o.H - 8) c += 1000;
  if (o.ticks && hits(grow(t, 6), o.ticks)) c += 1000;
  if (o.motto && hits(grow(t, 10), o.motto)) c += 1000;
  if (o.foot && hits(grow(t, 8), o.foot)) c += 1000;
  for (let j = 0; j < 5; j++) if (j !== k && boxes[j] && hits(grow(bx, -3), boxes[j]!)) c += 500;
  // 别压着别的造物（压一点点还行）；也别压着自己
  for (let j = 0; j < 4; j++) {
    const b = bodyOf(m, j);
    if (j === k) { if (j === 0 || j === 3) c += 300 * boxCircle(t, b.cx, b.cy, Math.min(b.rx, b.ry) * 0.92); continue; }
    c += 80 * boxCircle(t, b.cx, b.cy, Math.min(b.rx, b.ry) * 0.9);
  }
  if (k === 1 && m.ring.pts) { const p = m.ring.pts; for (let i = 0; i < p.length; i += 2) if (inBox(p[i], p[i + 1], grow(t, 2))) c += 40; }
  return c;
}
/** 轨道 j 上的世界坐标点 X，现在落在这道轨道的哪个参数上（0..1 一圈；画出来的是 0..draw 那一截） */
function arcU(s: State, j: number, X: V3) {
  const o = s.orbits[j];
  const v = qRot([-o.q[0], -o.q[1], -o.q[2], o.q[3]], [X[0] - o.c[0], X[1] - o.c[1], X[2] - o.c[2]]);
  const a = Math.atan2(v[2], v[0]) / (Math.PI * 2);
  return a - Math.floor(a);
}
const LAW_DIRS = ['SE', 'SW', 'NE', 'NW', 'S', 'N', 'E', 'W'];
const DIR: Record<string, [number, number]> = { E: [1, 0], SE: [0.72, 0.72], S: [0, 1], SW: [-0.72, 0.72], W: [-1, 0], NW: [-0.72, -0.72], N: [0, -1], NE: [0.72, -0.72] };
const lawBox = (dir: string, x: number, y: number, w: number, h: number) => { const [nx, ny] = DIR[dir]; return candidate({ id: dir, ax: x, ay: y, nx, ny, pref: 0 }, w, h, LEAD * 0.9); };
/** 给法典挑一个落点：画出来的轨道上、刚画上不久的点（u 小），名字往哪边放都不压别的；离别的造物远一点（别像是那样东西的名字） */
function chooseLaw(m: Marks, s: State, w: number, h: number) {
  if (!g) return null;
  let best: { j: number; X: V3; dir: string } | null = null, bestC = 1e9;
  for (const a of m.arcs) {
    const draw = s.orbits[a.j].draw;
    for (let i = 0; i < a.u.length; i += 2) {
      const u = a.u[i];
      if (u > 0.38 * draw) continue;
      const x = a.pts[i * 2], y = a.pts[i * 2 + 1];
      for (const dir of LAW_DIRS) {
        const bx = lawBox(dir, x, y, w, h);
        let c = badness(bx, 4, m) + u * 30;
        const t = inner(bx), cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        for (let j = 0; j < 4; j++) {
          const b = bodyOf(m, j);
          const d = Math.hypot(cx - b.cx, cy - b.cy) - Math.max(b.rx, b.ry);
          if (d < 70) c += (70 - d) * 1.2;
        }
        for (let j = 0; j < 4; j++) {
          const o = boxes[j];
          if (!o) continue;
          const dx = Math.max(o.x - (bx.x + bx.w), bx.x - (o.x + o.w), 0), dy = Math.max(o.y - (bx.y + bx.h), bx.y - (o.y + o.h), 0);
          if (Math.hypot(dx, dy) < 40) c += 40 - Math.hypot(dx, dy);
        }
        if (cy < obst.top + 34) c += (obst.top + 34 - cy) * 2;     // 别贴着顶栏
        if (cx < 70 || cx > obst.W - 70) c += 25;                    // 也别贴着屏幕两边
        if (c < bestC) { bestC = c; best = { j: a.j, X: g.orbitPoint(a.j, u, s) as V3, dir }; }
      }
    }
  }
  return best && bestC < 500 ? best : null;
}
/** 天上五个名字摆在哪（每帧）。v3.6 dry：开场空跑（marksFor 量的那一刻、另一台镜头），只算不动页面——
 *  头一回跑这一段时浏览器还没把它编快（法典挑落点一回要算上千个候选），第一遍进「开天」那一下顿一下，第二遍就没了 */
function placeNames(m: Marks, s: State, cam?: unknown, dry = false) {
  const o = obst;
  const prj = (X: V3) => g!.project(X, cam as never)!;
  const tall = o.W / o.H < 0.64 ? 'tall' : o.W / o.H < 0.9 ? 'tab' : 'wide';
  collide = 0;
  const now0 = performance.now();
  const dt = Math.min(100, Math.max(0, now0 - lastPlace));
  lastPlace = now0;
  // 先放不动的（日、器、环），再放鲸（它在游）和法典
  for (const k of [0, 3, 1, 2]) {
    const { w, h } = sizes[k] ?? { w: 0, h: 0 };
    if (!w) continue;
    const cands = outline(m, k, tall);
    // 离上一帧摆的地方越远越不划算（每像素 MOVE_COST 分）：鲸在游，候选点跟着它走，别为了一点点好处换到身子另一头
    const was = shown[k];
    const moveCost = (bx: Box) => (was ? MOVE_COST * Math.hypot(bx.x - was.x, bx.y - was.y) : 0);
    let pick: Box | null = null, pickC = 1e9, pickId: string | null = null;
    for (const cd of cands) {
      const bx = candidate(cd, w, h);
      const c = badness(bx, k, m) + cd.pref + moveCost(bx);
      if (c < pickC) { pickC = c; pick = bx; pickId = cd.id; }
    }
    // 上一帧挑的那个还够好就不换（不来回跳）：明显更好（省 25 分以上）才挪
    const prev = picks[k] ? cands.find((c) => c.id === picks[k]) : null;
    if (prev && prev.id !== pickId) {
      const bx = candidate(prev, w, h);
      const c = badness(bx, k, m) + prev.pref + moveCost(bx);
      if (c < 500 && c < pickC + 25) { pick = bx; pickC = c; pickId = prev.id; }
    }
    const pk = pick as Box | null;
    if (pk) pick = { ...pk, x: Math.max(0, Math.min(pk.x, obst.W - pk.w)) };
    // 真要换地方（换了候选、挪得远）：滑过去（约 0.25 秒），不一下跳开；跟着造物走的那一点点照常每帧跟上
    if (pick && was && pickId !== picks[k] && Math.hypot(pick.x - was.x, pick.y - was.y) > 10) slideUntil[k] = now0 + 320;
    if (pick && was && now0 < slideUntil[k]) {
      const a = 1 - Math.exp(-dt / 85);
      pick = { ...pick, x: was.x + (pick.x - was.x) * a, y: was.y + (pick.y - was.y) * a };
    }
    boxes[k] = pick; picks[k] = pickId; shown[k] = pick ? { ...pick } : null;
    if (pickC >= 500) collide++;
  }
  // 法典：挂在轨道上一个固定的点旁边；这个点快转进缺口了（或者位置压到别的了），名字先淡出，换个点再亮
  const { w, h } = sizes[4] ?? { w: 0, h: 0 };
  const now = performance.now();
  if (w) {
    if (law) {
      const draw = s.orbits[law.j].draw;
      const u = arcU(s, law.j, law.X);
      const a = prj(law.X);
      const bad = !a.front || u > draw - 0.025 || badness(lawBox(law.dir, a.x, a.y, w, h), 4, m) >= 500;
      if (bad && !lawAway) lawAway = now;
    }
    if (!law || (lawAway && now - lawAway > 380)) { law = chooseLaw(m, s, w, h); lawAway = 0; }
  }
  leadAt = null;
  boxes[4] = null;
  if (law && w) {
    const a = prj(law.X);
    const b0 = lawBox(law.dir, a.x, a.y, w, h);
    const bx = { ...b0, x: Math.max(0, Math.min(b0.x, obst.W - b0.w)) };
    boxes[4] = bx;
    if (badness(bx, 4, m) >= 500) collide++;
    // 细线：从字框边上（最靠近那个点的地方）连到轨道上那个点
    const t = grow(inner(bx), 5);
    const x0 = Math.max(t.x, Math.min(a.x, t.x + t.w)), y0 = Math.max(t.y, Math.min(a.y, t.y + t.h));
    const len = Math.hypot(a.x - x0, a.y - y0);
    if (len >= 4) {
      leadAt = { x: a.x, y: a.y, j: law.j, X: law.X };
      if (!dry) {
        lead.style.width = `${len.toFixed(1)}px`;
        lead.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0) rotate(${Math.atan2(a.y - y0, a.x - x0)}rad)`;
      }
    }
  }
  if (dry) return;
  names[4].classList.toggle('away', !!lawAway);
  lead.classList.toggle('on', !!leadAt && !lawAway);
  names.forEach((a, k) => {
    const bx = boxes[k];
    if (!bx) { a.classList.remove('ok'); return; }
    a.style.transform = `translate3d(${Math.round(bx.x)}px, ${Math.round(bx.y)}px, 0)`;
    a.classList.add('ok');
    // 记下这 0.3 秒里名字待过的地方
    const tr = trail[k];
    tr.push({ t: now, b: { ...bx } });
    while (tr.length && now - tr[0].t > TRAIL_MS) tr.shift();
  });
}

/** 天上：(x, y) 这一点落在哪样造物身上、或者哪个名字刚才 0.3 秒内待过的地方（-1 = 哪样都不是）。手指比鼠标粗，放宽一点 */
function hitTest(x: number, y: number, touch: boolean) {
  if (!g || (mode === 'sky' ? !namesOn : (g.P < NAMES.show || root.hasAttribute('data-list')))) return -1;
  if (mode === 'sky') {
    const now = performance.now();
    for (let k = 0; k < 5; k++) for (const e of trail[k]) if (now - e.t <= TRAIL_MS && inBox(x, y, e.b)) return k;
  }
  const m = g.marks;
  if (!m.ok) return -1;
  const tol = touch ? 14 : 4;
  if (Math.hypot(x - m.sun.x, y - m.sun.y) <= m.sun.r + tol) return 0;
  const w = m.whale;
  if (segDist(x, y, w.ax!, w.ay!, w.bx!, w.by!) <= w.r * 1.5 + tol) return 2;
  if (Math.hypot(x - m.arm.x, y - m.arm.y) <= m.arm.r + tol) return 3;
  if (m.ring.pts && (inPoly(x, y, m.ring.pts) || polyDist(x, y, m.ring.pts, true) <= tol + 10)) return 1;
  for (const a of m.arcs) if (a.pts.length >= 4 && polyDist(x, y, a.pts, false) <= tol + 7) return 4;
  return -1;
}
function setHotK(k: number, fromSky: boolean) {
  g?.setHot(k);
  names.forEach((a, i) => a.classList.toggle('hot', i === k));
  root.toggleAttribute('data-hot', fromSky && k >= 0);
}
function updateHot() {
  if (going) return;
  let k = focusK >= 0 ? focusK : labelK;
  let fromSky = false;
  if (k < 0 && hoverXY) { k = hitTest(hoverXY[0], hoverXY[1], false); fromSky = k >= 0; }
  setHotK(namesOn || mode === 'list' ? k : -1, fromSky);
}
/** 冲进第 i 样：法典扎进细线连着的那一截轨道；退路列表里点的、那样东西这会儿不在屏幕上：不扎镜头，直接满屏它的颜色 */
function skyTarget(i: number): V3 | null {
  if (!g || !st) return null;
  if (i === 4 && leadAt) return leadAt.X;
  const t = targetFor(i + 2);
  if (!t || mode === 'sky') return t;
  const a = g.project(t);
  return a && a.front && a.x > 0 && a.x < obst.W && a.y > 0 && a.y < obst.H && (i < 4 ? g.P >= i + 1.5 : g.P >= 5.5) ? t : null;
}
function diveSky(i: number) { go(names[i].href, SECTION_HEX[i], skyTarget(i), i, mode === 'sky' || (g?.P ?? 0) > 6.9 ? 7 : undefined); }
names.forEach((a, i) => {
  a.addEventListener('click', (e) => {
    if (plain(e)) return;
    e.preventDefault();
    diveSky(i);
  });
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { labelK = i; updateHot(); } });
  a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { labelK = -1; updateHot(); } });
  a.addEventListener('focus', () => { focusK = i; if (mode === 'sky') root.setAttribute('data-names-now', ''); updateHot(); });
  a.addEventListener('blur', () => { focusK = -1; updateHot(); });
});
// 点造物本身（或者名字刚才待过的地方）：手指（或鼠标）按下去、没怎么动、很快抬起来，就算点了一下（滑动不算）
let downAt: { x: number; y: number; t: number; id: number; sy: number } | null = null;
const onUi = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('a, button, input, select, textarea, label');
window.addEventListener('pointerdown', (e) => {
  downAt = e.button === 0 && !onUi(e.target) ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, sy: window.scrollY } : null;
}, { passive: true });
// v3.5：手机上自己走的时候页面不跟着走，手指按下那一下页面会被摆回画面这一刻（自己滚的）——那不算「滑了一下」，只看用户自己滚没滚
window.addEventListener('pointercancel', () => { downAt = null; }, { passive: true });
window.addEventListener('pointerup', (e) => {
  const d = downAt;
  downAt = null;
  if (!d || d.id !== e.pointerId || going) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 800 || (glide.userScrollT > d.t && Math.abs(window.scrollY - d.sy) > 6)) return;
  const k = hitTest(e.clientX, e.clientY + creditShift, e.pointerType !== 'mouse');
  if (k >= 0) diveSky(k);
}, { passive: true });
window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hoverXY = [e.clientX, e.clientY + creditShift]; }, { passive: true });
document.addEventListener('mouseleave', () => { hoverXY = null; });

/** 天上那片：名字什么时候亮、什么时候收；亮着就每帧跟着造物摆（3D 的星尘字按这些框放进去） */
function frameNames(p: number) {
  if (!g) return;
  const m = g.marks;
  if (mode === 'list') {
    updateHot();
    g.words.setSky([null, null, null, null, null], false);
    g.setNameBoxes([null, null, null, null, null]);   // v4.1：名字不在天上，河里不给它们留暗（不清掉的话，留着上回摆名字的那几块）
    g.words.setList(listRows(), root.hasAttribute('data-list'));
    g.stardust.setVeil(root.hasAttribute('data-list') && dustOn ? 0.8 * listVeil() : 0);
    return;
  }
  g.words.setList(null, false);
  g.stardust.setVeil(0);
  if (going) return;   // 正在往里扎：名字跟着整层字一起淡掉，位置不用再摆
  const want = m.ok && !q.has('still') && (namesOn ? p >= NAMES.hide : p >= NAMES.show);
  if (want !== namesOn) {
    namesOn = want;
    root.toggleAttribute('data-names', want);
    if (!want) root.removeAttribute('data-names-now');
  }
  // 往回滑：名字跟着进度一起暗下去（造物 6.52 以下才开始飞回去，名字先走）
  skyNav.style.opacity = p >= NAMES.show ? '' : String(Math.max(0, Math.min(1, (p - (NAMES.hide - 0.12)) / 0.12)));
  if (m.ok && st && p >= NAMES.hide - 0.25) placeNames(m, st);
  const inn = boxes.map((b) => (b ? inner(b) : null));
  g.words.setSky(inn, m.ok && p >= NAMES.hide - 0.25);
  g.setNameBoxes(inn);   // v4.1：名字后面那一小块天留暗
  updateHot();
}
let veilT0 = 0;
function listVeil() { return reduced ? 1 : Math.min(1, (performance.now() - veilT0) / 300); }
function listRows(): (Box | null)[] {
  const ur = uiLayer.getBoundingClientRect();
  return names.map((a) => {
    const r = a.getBoundingClientRect();
    if (!r.width) return null;
    return { x: r.left - ur.left + PAD_X * 2, y: r.top - ur.top + PAD_Y, w: r.width - PAD_X * 4, h: r.height - PAD_Y * 2 };
  });
}
/** v3.6：开场把天上名字找落点那段程序空跑几遍（量「开天」那一刻、另一台镜头、只算不动页面，跑完摆回原样）。
 *  这台机器 CPU 压慢 4 倍：第一遍进「开天」那一下主线程 60 毫秒（第二遍 14 毫秒），就是这一段头一回跑、浏览器还没编快 */
const NAMES_WARM = 12;
let namesWarm = 0;
function warmNames(times: number) {
  if (!g || !dustOn || mode !== 'sky' || namesOn || namesWarm >= NAMES_WARM || !sizes.length) return;
  const keep = { boxes: [...boxes], picks: [...picks], shown: [...shown], slide: [...slideUntil], law, lawAway, leadAt, collide, lastPlace };
  try {
    for (let i = 0; i < times && namesWarm < NAMES_WARM; i++, namesWarm++) {
      const r = g.marksFor([6.55, 6.8, 7][namesWarm % 3]);
      if (!r.marks.ok) continue;
      law = null; lawAway = 0;
      placeNames(r.marks, r.state, r.cam, true);
    }
  } catch (e) { namesWarm = NAMES_WARM; console.warn(e); }
  boxes.splice(0, boxes.length, ...keep.boxes); picks.splice(0, picks.length, ...keep.picks); shown.splice(0, shown.length, ...keep.shown);
  slideUntil.splice(0, slideUntil.length, ...keep.slide);
  law = keep.law; lawAway = keep.lawAway; leadAt = keep.leadAt; collide = keep.collide; lastPlace = keep.lastPlace;
}
function pulseNames() {
  names.forEach((a) => { a.classList.remove('pulse'); void a.offsetWidth; a.classList.add('pulse'); });
  setTimeout(() => names.forEach((a) => a.classList.remove('pulse')), 1700);
}

// ———————————— 「目录」：一路走到「开天」那片天（v3.2 的快进，现在是 glide 的一种走法）————————————
let wantIndex = false;
let namesMs = 0;   // 每帧摆天上名字花多少毫秒（滑动平均，验收看）
// —— 退路 B：「目录」压暗、五个名字竖着一列 ——
function openList(byKey: boolean) {
  root.setAttribute('data-list', '');
  indexBtn?.setAttribute('aria-expanded', 'true');
  veilT0 = performance.now();
  if (byKey) names[0]?.focus({ preventScroll: true });
}
function closeList() {
  if (!root.hasAttribute('data-list')) return;
  root.removeAttribute('data-list');
  indexBtn?.setAttribute('aria-expanded', 'false');
}
skyNav.addEventListener('click', (e) => { if (mode === 'list' && e.target === skyNav) closeList(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeList(); });
window.addEventListener('wheel', () => closeList(), { passive: true });

function toIndex(byKey = false) {
  if (going) return;
  if (mode === 'list') { if (root.hasAttribute('data-list')) closeList(); else openList(byKey); return; }
  if (!g && root.dataset.gl !== 'no') { wantIndex = true; return; }   // 3D 还在路上：起来了马上走
  const p = g ? g.P : scrollP();
  if (7 - p < 0.03 && !glide.gliding) { pulseNames(); return; }      // 已经在天上：不动地方，五个名字轻轻亮一下
  if (freezeP != null) return;
  goTo(7, 'index');
  textFor(p);   // 首屏的 wordmark、这一幕的「进去」马上收起来（不等下一帧）
}
indexBtn?.addEventListener('click', (e) => toIndex(e.detail === 0));
indexBtn?.setAttribute('aria-expanded', 'false');

// —— 刻度、键盘、Tab：都走到展示位置 ——
ticks.forEach((b) => b.addEventListener('click', () => goTo(restP(Number(b.dataset.tick)), 'tick')));
acts.forEach((el) => el.addEventListener('focusin', (e) => {
  if (mode === 'list' && (e.target as Element).closest?.('[data-sky]')) return;   // 退路 B 的列表：就地挑，不滚
  const k = Number(el.dataset.act);
  const p = g ? g.P : scrollP();
  const to = restP(k);
  if (Math.abs(p - to) > 0.02 && !(glide.gliding && glide.target === to)) goTo(to, 'focus');
}));
hero.addEventListener('focusin', () => { if (window.scrollY > 4) goTo(1, 'focus'); });
// ↓、空格、PageDown：下一个展示位置；↑、PageUp：上一个；Home、End：首屏、开天
document.addEventListener('keydown', (e) => {
  if (going || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || freezeP != null) return;
  const t = e.target as Element | null;
  if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  let dir = 0, to: number | null = null;
  switch (e.key) {
    case 'ArrowDown': case 'PageDown': dir = 1; break;
    case 'ArrowUp': case 'PageUp': dir = -1; break;
    case ' ': case 'Spacebar': if (t?.closest?.('button, summary')) return; dir = e.shiftKey ? -1 : 1; break;
    case 'Home': to = 1; break;
    case 'End': to = 7; break;
    default: return;
  }
  if (mode === 'list' && root.hasAttribute('data-list')) return;
  e.preventDefault();
  if (to == null) to = glide.nextFrom(dir);
  if (to != null) goTo(to, 'key');
});

// —— 声音开关 ——
document.addEventListener('zero:sound', (e) => sound.setOn(Boolean((e as CustomEvent).detail)));
sound.armOnGesture();

function frameText(p: number) {
  textFor(p);
  soundFor(p);
}

// ———————————— 星尘字：3D 那份在屏幕上哪，页面里的真字就摆到哪 ————————————
const nmText = (el: Element | null | undefined, l: 'en' | 'zh') => (el?.querySelector(`[data-l="${l}"]`)?.textContent ?? '').trim();
const pxOf = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).fontSize) || 16 : 16);
const hexLin = [COL.sun, COL.ring, COL.life, COL.fire, COL.law];
function textDefs(): ItemDef[] {
  const defs: ItemDef[] = [];
  const wmEnA = document.querySelector('.wm-a[data-l="en"]'), wmZhA = document.querySelector('.wm-a[data-l="zh"]');
  const wmEnB = document.querySelector('.wm-b[data-l="en"]'), wmZhB = document.querySelector('.wm-b[data-l="zh"]');
  const t = (el: Element | null) => (el?.textContent ?? '').trim();
  // v3.7 光书：中文这几份写成楷书（kai），字距一律不超过 .08em（KAISHU.ls）；画面上写的字不带标点（DOM 里的真字照原文）
  const ks = KAISHU.ls;
  defs.push({ id: 'wmA', lines: { en: [t(wmEnA)], zh: [kaiLine(t(wmZhA))] }, ls: { en: 0.46, zh: ks }, lh: 1, scale: { en: 1, zh: pxOf(wmZhA) / pxOf(wmEnA) }, src: -1, count: 0, glow: [1, 1, 1], hot: false, emit: 0, kai: { seq: 0 } });
  defs.push({ id: 'wmB', lines: { en: [t(wmEnB)], zh: [t(wmZhB)] }, ls: { en: 1.1, zh: 0.5 }, lh: 1, scale: { en: 1, zh: pxOf(wmZhB) / pxOf(wmEnB) }, src: -1, count: 0, glow: [1, 1, 1], hot: false, emit: 0 });
  for (let k = 2; k <= 6; k++) {
    const nm = names[k - 2];
    defs.push({ id: `a${k}`, lines: { en: [nmText(nm, 'en')], zh: [kaiLine(nmText(nm, 'zh'))] }, ls: { en: 0.28, zh: ks }, lh: 1, src: k - 2, count: DUST.actN, glow: hexLin[k - 2], hot: k === 2 || k === 5, emit: k === 6 ? 1.1 : k === 3 ? 0.55 : 0.4, kai: { seq: 0 } });
    // v3.7「进去」：名字的落款（英文 ENTER、中文楷书「进去」，后面一笔细光的箭头，底下一道同色的细光线）
    const go = cards.get(k)?.go;
    const goT = (l: 'en' | 'zh') => (go?.querySelector(`[data-l="${l}"]`)?.textContent ?? (l === 'en' ? 'Enter' : '进去')).trim();
    defs.push({ id: `g${k}`, lines: { en: [`${goT('en').toUpperCase()} →`], zh: [`${kaiLine(goT('zh'))} →`] }, ls: { en: 0.26, zh: ks }, lh: 1, src: -1, count: 0, glow: [1, 1, 1], hot: false, emit: 0, kai: { seq: 0 }, line: true });
  }
  for (let j = 0; j < 5; j++) {
    const nm = names[j];
    defs.push({ id: `s${j}`, lines: { en: [nmText(nm, 'en')], zh: [kaiLine(nmText(nm, 'zh'))] }, ls: { en: 0.26, zh: ks }, lh: 1, scale: { en: 1, zh: skyPx('zh') / skyPx('en') }, src: j, count: DUST.skyN, glow: hexLin[j], hot: j === 0 || j === 3, emit: j === 4 ? 1.1 : j === 1 ? 0.55 : 0.4, kai: { seq: 0 } });
  }
  const halves = (l: 'en' | 'zh') => [...mottoEl.querySelectorAll(`[data-l="${l}"] .mh`)].map((e) => (e.textContent ?? '').trim()).filter(Boolean);
  // 「开天」那句话：中文两行、不带标点（「把折磨肉体的活交给代码」/「把肉身还给生活」），一个字接一个字起笔。
  // v3.8 英文（Song 11-29 11:41「要像高端化妆品排版」）：全大写、小号（字号照页面上那份，见 index.astro）、字距 .3em、行距照页面上那一行的高（宽）；中文照旧。
  // 一个 em 改按中文那份的字号算（以前按英文）：中文那份 scale 是 1，跟 v3.7 一个像素不差；英文按「英文字号 ÷ 中文字号」缩
  defs.push({ id: 'motto', lines: { en: halves('en').map((x) => x.toUpperCase()), zh: halves('zh').map(kaiLine).filter(Boolean) }, ls: { en: MOTTO_EN_LS, zh: ks }, lh: { en: mottoLh('en'), zh: 1.5 }, scale: { en: mottoPx('en') / mottoPx('zh'), zh: 1 }, src: 5, count: 2600, glow: [1, 1, 1], hot: false, emit: 0, kai: { seq: KAISHU.seq } });
  return defs;
}
/** 天上名字、那句话的字号（照 CSS 的；中英可能不一样） */
function skyPx(l: 'en' | 'zh') {
  const was = root.getAttribute('data-lang');
  if (was !== l) root.setAttribute('data-lang', l);
  const v = pxOf(names[0]);
  if (was !== l) root.setAttribute('data-lang', was!);
  return v;
}
/** v3.8：英文那句的字距（em，跟 index.astro 里 .motto [data-l="en"] .mh 的 letter-spacing 一样） */
const MOTTO_EN_LS = 0.3;
/** 那句话的字号：量那一种语言的一行（v3.8 起英文那句是小号大写，字号在 .mh 上；中文照旧跟着标题走） */
function mottoPx(l: 'en' | 'zh') {
  const was = root.getAttribute('data-lang');
  if (was !== l) root.setAttribute('data-lang', l);
  const v = pxOf(mottoEl.querySelector(`[data-l="${l}"] .mh`) ?? mottoEl);
  if (was !== l) root.setAttribute('data-lang', was!);
  return v;
}
/** 那句话一行多高（em，按那一种语言的字号算）：英文行距宽（一行的高照旧、字小了），3D 那份照它排 */
function mottoLh(l: 'en' | 'zh') {
  const was = root.getAttribute('data-lang');
  if (was !== l) root.setAttribute('data-lang', l);
  const el = mottoEl.querySelector(`[data-l="${l}"] .mh`) ?? mottoEl;
  const cs = getComputedStyle(el);
  const v = parseFloat(cs.lineHeight) / (parseFloat(cs.fontSize) || 16);
  if (was !== l) root.setAttribute('data-lang', was!);
  return Number.isFinite(v) && v > 0.8 ? v : 1.5;
}
/** 版面变了（转屏、改窗口、换语言、字体载好）：告诉 3D 那份页面上该在哪、多大、避开什么 */
function relayoutText() {
  if (!g || !dustOn) return;
  const ur = uiLayer.getBoundingClientRect();
  const rel = (el: Element | null): Box | null => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left - ur.left, y: r.top - ur.top, w: r.width, h: r.height } : null; };
  const l = lang();
  // wordmark 的位置照英文那份量（中文那份按字号比例放在同一个正中）
  const was = root.getAttribute('data-lang');
  root.setAttribute('data-lang', 'en');
  const hd = hero.style.cssText;
  const a = rel(document.querySelector('.wm-a[data-l="en"]')), b = rel(document.querySelector('.wm-b[data-l="en"]'));
  const motto = rel(mottoEl);
  const pa = pxOf(document.querySelector('.wm-a[data-l="en"]')), pb = pxOf(document.querySelector('.wm-b[data-l="en"]'));
  // v3.8：那句话一个 em 按中文那份的字号（英文那份在 textDefs 里按比例缩，见上）
  const mp = mottoPx('zh'), sp = skyPx('en');
  root.setAttribute('data-lang', was ?? l);
  hero.style.cssText = hd;
  const hdr = document.querySelector('.hd-row');
  const W = obst.W, H = obst.H;
  const phone = W < 600 && W < H;
  g.words.setObstacles({ top: hdr ? hdr.getBoundingClientRect().bottom - ur.top + 4 : 64, ticks: rel(ticksNav), bottom: phone ? 108 : 36 });
  g.words.setFixed({ wm: a && b ? { a, b } : null, wmPx: { a: pa, b: pb }, motto: motto ? { box: motto, lines: 2 } : null, mottoPx: mp, skyPx: sp, listPx: 19 });
  // v3.7「进去」：页面里那个点得到的框照 3D 那份落款的宽（字本身看不见），不小于 44 × 44
  const gp = g.words.goPx();
  for (const [k, c] of cards) {
    const it = g.stardust.items.get(`g${k}`);
    if (!it?.lay[l]) continue;
    c.go.style.setProperty('--gw', `${(it.lay[l]!.w * gp).toFixed(1)}px`);
  }
  // 天上名字、退路列表：点得到的框照 3D 那份字的大小（字本身看不见）
  names.forEach((nm, j) => {
    const it = g!.stardust.items.get(`s${j}`);
    if (!it?.lay.en || !it.lay.zh) return;
    const lay = it.lay[l]!;
    nm.style.setProperty('--tw', `${(lay.w * sp).toFixed(1)}px`);
    nm.style.setProperty('--th', `${Math.max(lay.h * sp, 12).toFixed(1)}px`);
  });
  measureNames();
}
const cardAt = new Map<number, number[]>();
/** 每帧：页面里的真字（看不见）摆到 3D 那份在屏幕上的位置；「进去」跟在名字下面 */
function syncText(all = false) {
  if (!g || !dustOn) return;
  const l = lang();
  for (const [k, c] of cards) {
    if (k > 6) continue;
    const f = g.words.f(`a${k}`);
    if (f < 0.01 && !all) continue;
    const b = g.words.screenBox(`a${k}`, g.camera, l);
    if (!b) continue;
    // 整像素、动了一个像素以上才挪（镜头那一点点漂移不让「进去」一直抖）
    const prev = cardAt.get(k);
    const x = Math.round(b.x), y = Math.round(b.y), w = Math.round(b.w), h = Math.round(b.h);
    if (prev && Math.abs(prev[0] - x) < 1.5 && Math.abs(prev[1] - y) < 1.5 && Math.abs(prev[2] - w) < 1.5 && Math.abs(prev[3] - h) < 1.5) continue;
    cardAt.set(k, [x, y, w, h]);
    c.card.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    c.h.style.width = `${w}px`;
    c.h.style.height = `${h}px`;
  }
}
/** 字体载好：搭 3D 的星尘字（载不到也不等太久：用系统的细黑顶上） */
async function startText() {
  if (!g || q.has('still')) return;
  try {
    const fonts = document.fonts;
    // v3.6：页面上看得见的「进去」用 300 那两套：一开始就一起载好（不然第一遍头一回露面先用系统字、再换一下）
    if (fonts) for (const f of ['300 14px "Zero Display"', '300 14px "Zero Hei SC"']) fonts.load(f, f.includes('Hei') ? '进去' : 'ENTER').catch(() => { /* 载不到用系统字 */ });
    const wait = fonts ? Promise.all([fonts.load('200 88px "Zero Display"', 'AZaz'), fonts.load('200 88px "Zero Hei SC"', '零造物')]) : Promise.resolve();
    await Promise.race([wait, new Promise((r) => setTimeout(r, 4000))]);
    await g.buildText(textDefs());
    dustOn = true;
    // v3.4：先把每一幕的名字、「进去」摆到 3D 那份字的位置，再换成星尘字那套版式、马上按星尘字的规矩亮灭——
    // 以前换版式那一帧，正亮着的那一幕「进去」会先跳到左上角（版式已经换了、位置还没摆，工作流 WebKit 截图截到过一次）
    syncText(true);
    root.setAttribute('data-dust', 'yes');
    textFor(g.P);
    g.words.setLang(lang(), false);
    if (backP != null) g.words.snap();
    relayoutText();
    relayoutText();
  } catch (e) {
    console.warn(e);
    root.setAttribute('data-dust', 'no');
    g?.setTextOn(false);
  }
}

// ———————————— v3.7 片尾字幕 → v3.8 门牌：滑过「开天」以后，画面跟着往上走，门牌从下面那片暗水里出来 ————————————
// 停在「开天」的展示位置（滚动 = P 7 那一格）时门牌整个在画面底下，看不见；再往下滑多少，画面（画布和上面那层字）就往上挪多少，
// 门牌紧贴着画面底边跟上来——跟普通网页往下滚一样。页面总长 = 七幕 + 一屏 + 门牌那一截（--cred-h），滑到底最底下那颗小地球正好在可见区域底边上面
// （底下留出 iPhone Safari 浮动工具栏、安全区那一截，见 index.astro 的 .credits）。
const track = document.querySelector<HTMLElement>('.track')!;
const addrBox = footEl.querySelector<HTMLElement>('[data-addr]');
const globeEl = footEl.querySelector<HTMLCanvasElement>('[data-globe]');
let creditShift = 0, vvDy = 0;
let globeTop = 0, globeH = 0;   // v3.8 小地球那块画布在门牌里的位置（相对门牌顶，CSS 像素）
const restY7 = () => Math.ceil(scrollYFor(7));
function shiftLayers() {
  const d = Math.max(0, Math.round(window.scrollY - restY7()));
  creditShift = d;
  const y = vvDy - d;
  const tf = y ? `translate3d(0, ${y}px, 0)` : '';
  if (stage.style.transform !== tf) { stage.style.transform = tf; uiLayer.style.transform = tf; }
  root.toggleAttribute('data-credits', d > 0);
  // v3.8：滑进门牌 40 像素以上：右边的刻度收起来（不压门牌的字），顶栏底下垫一层暗（画面上半截的天挪到顶栏底下了）
  root.toggleAttribute('data-foot', d > 40);
  // v3.8：小地球在不在可见区域里——门牌顶在画面底边（大视口高）往上挪 d 的地方；不在就不转、不画
  if (g?.globe) { const top = stage.clientHeight + y + globeTop; g.globe.setOn(d > 0 && top < innerHeight && top + globeH > 0); }
}
/** v3.8 门牌每一行都不折（单子：375 宽也不折）：放不下就把那一行字号降一点（--k，最多降到 0.8 倍）；
 *  地址先不降，放不下就在某个「›」后面断成两行（挑两行最匀的那个「›」），两行各自再照上面的规矩；万一还放不下才在一段一段之间折（不断在词中间） */
const over = (el: HTMLElement) => { const w = el.style.whiteSpace; el.style.whiteSpace = 'nowrap'; const o = el.scrollWidth > el.clientWidth + 0.5; el.style.whiteSpace = w; return o; };
function fitLine(el: HTMLElement) {
  el.style.removeProperty('--k');
  el.style.whiteSpace = '';
  let k = 1;
  while (over(el) && k > 0.8 + 1e-6) { k = +(k - 0.04).toFixed(2); el.style.setProperty('--k', String(k)); }
  if (over(el)) el.style.whiteSpace = 'normal';
}
function fitAddr() {
  if (!addrBox) return;
  // 先把上回断开的接回去（换语言、转屏、改窗口都从一整行重新量）
  for (const p2 of [...addrBox.querySelectorAll<HTMLElement>('p.ad2')]) {
    const p1 = p2.previousElementSibling as HTMLElement;
    for (const n of [...p2.childNodes]) p1.appendChild(n);
    p2.remove();
  }
  const el = [...addrBox.querySelectorAll<HTMLElement>('p.ad')].find((x) => x.offsetParent);
  if (!el) return;
  el.style.removeProperty('--k');
  el.style.whiteSpace = 'nowrap';
  if (!over(el)) return;
  const groups = [...el.querySelectorAll<HTMLElement>('.cs')];
  const p2 = el.cloneNode(false) as HTMLElement;
  p2.classList.add('ad2');
  el.after(p2);
  p2.style.whiteSpace = 'nowrap';
  const put = (k: number) => {
    el.replaceChildren(); p2.replaceChildren();
    groups.forEach((gEl, i) => { const t = i < k ? el : p2; if (t.childNodes.length) t.append(' '); t.append(gEl); });
  };
  let best = 1, bestW = 1e9;
  for (let k = 1; k < groups.length; k++) {
    put(k);
    const w = Math.max(el.scrollWidth, p2.scrollWidth);
    if (w < bestW - 0.5) { bestW = w; best = k; }
  }
  put(best);
  fitLine(el);
  fitLine(p2);
}
function fitCredits() {
  fitAddr();
  for (const el of [...footEl.querySelectorAll<HTMLElement>('.cl')].filter((x) => x.offsetParent && !x.classList.contains('ad'))) fitLine(el);
  track.style.setProperty('--cred-h', `${Math.ceil(footEl.getBoundingClientRect().height)}px`);
  if (globeEl) { globeTop = globeEl.offsetTop; globeH = globeEl.offsetHeight; }
  g?.globe?.resize();
  shiftLayers();
}
window.addEventListener('scroll', shiftLayers, { passive: true });
window.addEventListener('resize', () => { fitCredits(); });
document.addEventListener('zero:lang', () => requestAnimationFrame(fitCredits));
document.fonts?.ready.then(fitCredits).catch(() => { /* 字体没载到也照样 */ });
fitCredits();

// —— 没有 WebGL：每幕一张静态图，字和链接照常（新字体的普通文字）——
function fallback() {
  root.setAttribute('data-gl', 'no');
  // v3.8 小地球：没有 WebGL 就用 2D 画布照同样的点画一张不转的
  if (globeEl) import('../scene/globe').then((m) => m.drawGlobe2D(globeEl)).catch(() => { /* 画不了就空着 */ });
  const pick = () => {
    const p = freezeP ?? scrollP();
    const k = Math.max(0, Math.min(6, p < 1.3 ? 0 : Math.round(p) - 1));
    const src = (innerWidth / innerHeight < 0.8 ? stills.p : stills.l)[k];
    if (src && still.getAttribute('src') !== src) still.src = src;
    P = Math.max(1, p);
    frameText(P);
  };
  pick();
  window.addEventListener('scroll', pick, { passive: true });
  window.addEventListener('resize', pick);
  glide.detach();
  if (backP != null) glide.setScroll(Math.ceil(scrollYFor(backP)));
  if (wantIndex) { wantIndex = false; toIndex(); }
  // 截图、验收用（没有 3D 的时候只有滚动这一份）
  (window as unknown as { __zero: unknown }).__zero = {
    frames: () => 0, P: () => scrollP(), tick: () => tickFor(scrollP()), rest: () => [...REST_PS],
    flying: () => glide.gliding, gliding: () => ({ on: glide.gliding, kind: glide.kind, to: glide.target, pass: glide.pass }),
    glide: () => glide.debug(), ffHold: (onIt: boolean, at?: number) => glide.hold(onIt, at), ffHeld: () => glide.held,
    to: (p: number, kind: GlideKind = 'tick') => goTo(p, kind),
    dust: () => ({ on: false }), names: () => ({ mode, on: false, boxes: [] }),
  };
}
function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

async function boot() {
  if (q.has('nogl') || !hasWebGL2()) { fallback(); return; }
  let mod: typeof import('../scene/genesis');
  try { mod = await import('../scene/genesis'); } catch { fallback(); return; }
  try {
    g = mod.createGenesis({
      host, reduced, seen, freezeP, freezeT, startP: backP, tier: tierQ, nMoons,
      onLost: () => { g?.canvas.remove(); g = null; glide.detach(); fallback(); },
      // v3.6：用户在动（自己走、手势没完、手指按着）：画面这时候不预热、不量帧、不换档
      busy: () => glide.gliding || glide.gestureOn || glide.touching,
      fpsMore: walkLine,
      globe: q.has('noglobe') ? null : globeEl,   // v3.8 页尾门牌底下那颗小地球（开场预热、档位、时钟跟画面一起）；?noglobe 不要它（验收比帧用）
    });
  } catch (e) { console.warn(e); fallback(); return; }
  root.setAttribute('data-gl', 'yes');
  glide.attach();
  shiftLayers();   // v3.8：小地球在不在可见区域里（从栏目页后退回来、刷新时可能已经在页尾）
  g.onPreFrame = (now) => glide.tick(now);
  // v3.6：画面一口气热完了（起步前那一下）：自己走把那段时间让出来；天上名字那段程序也一起空跑完
  g.onWarmFlush = (ms) => { glide.delay(ms); warmNames(NAMES_WARM); };
  // 从栏目页按「后退」回来：滚动位置摆回那一幕的展示位置，名字不用一个个再亮一遍
  if (backP != null) {
    glide.setScroll(Math.ceil(scrollYFor(backP)));
    if (backP >= 7) root.setAttribute('data-names-now', '');
  }
  // v3.5：版面真变了（宽、大视口高、语言）才重排。iPhone 滑一下地址栏收起来也报 resize（小视口变了），首页按大视口排、什么都没变，
  // 以前照样重排一回星尘字的位置（这台机器 CPU 压慢 4 倍一回 190 毫秒），手机上头一划就顿一下
  let laySig = '';
  const relayout = (force?: unknown) => {
    const sig = `${uiLayer.clientWidth}x${uiLayer.clientHeight}x${stage.clientHeight}x${lang()}`;
    if (force !== true && sig === laySig) return;
    laySig = sig;
    g?.fit();   // v4.1：画面先换成现在的大小，再量。以前转屏那一下拿旧尺寸去量：横屏转回竖屏，天上五个名字误判成「放不下」，挤成一排回不去
    markEnd(); measureNames(); decideMode(); relayoutText();
  };
  relayout(true);
  window.addEventListener('resize', relayout);
  document.fonts?.ready.then(() => relayout(true)).catch(() => { /* 字体没载到也照样 */ });
  document.addEventListener('zero:lang', () => { g?.words.setLang(lang(), true); relayout(true); });
  g.onHitstop = () => setTimeout(() => sound.blast(), HITSTOP_MS);
  g.onPlace = (s, p) => {
    st = s;
    const n0 = performance.now();
    frameNames(p);
    namesMs += (performance.now() - n0 - namesMs) * 0.05;
  };
  g.onFrame = (s, p) => {
    st = s;
    P = p;
    if (p >= 1 && !seen) { seen = true; try { sessionStorage.setItem('zero.opener', '1'); } catch { /* 无痕 */ } }
    frameText(p);
    syncText();
    // v3.6：画面热完、定完档以后，停着的时候一帧空跑一遍天上名字找落点（共 NAMES_WARM 遍）
    if (namesWarm < NAMES_WARM && g?.warmed && !glide.gliding && !glide.gestureOn && !glide.touching) warmNames(1);
  };
  const feed = () => g?.setTarget(scrollP());
  feed();
  window.addEventListener('scroll', feed, { passive: true });
  window.addEventListener('resize', feed);
  // 开场的时候点一下、按个键、滚一下：快进
  const hurry = () => { if (!ffing) g?.fastForward(); };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) window.addEventListener(ev, hurry, { passive: true });
  // 鼠标动一动，镜头跟着有一点点视差
  window.addEventListener('pointermove', (e) => {
    if (!g || e.pointerType === 'touch') return;
    g.setParallax((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  }, { passive: true });
  document.addEventListener('mouseleave', () => { g?.setParallax(0, 0); });
  // iPhone：画布跟着可见视口对齐（带灵动岛的机型，滑动以后视口会往上窜）
  const vv = window.visualViewport;
  if (vv) {
    const align = () => {
      vvDy = vv.scale > 1.01 ? 0 : Math.round(vv.offsetTop);
      shiftLayers();   // v3.7：跟片尾字幕那一截一起摆
    };
    vv.addEventListener('resize', align);
    vv.addEventListener('scroll', align);
  }
  if (wantIndex) { wantIndex = false; toIndex(); }
  void startText();
  // 截图、验收、调试用
  (window as unknown as { __zero: unknown }).__zero = {
    frames: () => g?.frames ?? 0,
    dpr: () => g?.dpr ?? 0,
    textDpr: () => g?.textDpr ?? 0,
    tier: () => g?.tier ?? '',
    P: () => g?.P ?? P,
    state: () => g?.state,
    tick: () => tickFor(g?.P ?? P),
    rest: () => [...REST_PS],
    flying: () => glide.gliding,
    gliding: () => ({ on: glide.gliding, kind: glide.kind, to: glide.target, pass: glide.pass }),
    glide: () => glide.debug(),
    ffHold: (onIt: boolean, at?: number) => glide.hold(onIt, at),
    ffHeld: () => glide.held,
    to: (p: number, kind: GlideKind = 'tick') => goTo(p, kind),
    cost: () => ({ measure: g?.measureMs ?? 0, names: namesMs, words: g?.wordsMs ?? 0 }),
    sky: () => g?.sky(),   // v4.1：「开天」那条河摆在哪、各层多少颗（v41-check.mjs）
    // v3.5：一份星尘字聚到哪了（测速每帧看，比 dust() 轻）；开头定档定到哪了；照自动降档降一步（黑屏回归用）；帧数读数（?fps 那一份）
    f: (id: string) => g?.words.f(id) ?? 0,
    // v3.7 光书：中文那份写到哪了；验收「一笔不少」：光书一律摆成写完的样子；片尾字幕：画面往上挪了多少、字幕每一行的框
    w: (id: string) => g?.words.w(id) ?? 0,
    kaiFull: (on: boolean) => g?.words.setKaiFull(on),
    box: (id: string, l?: 'en' | 'zh') => (g ? g.words.screenBox(id, g.camera, l ?? lang()) : null),
    kaiGlyphs: (id: string) => (g ? g.words.kaiScreen(id, g.camera) : []),
    comets: () => g?.stardust.comet.n ?? 0,
    credits: () => ({ shift: creditShift, restY: restY7(), maxY: document.documentElement.scrollHeight - innerHeight, box: footEl.getBoundingClientRect().toJSON(), lines: [...footEl.querySelectorAll<HTMLElement>('.cl')].filter((el) => el.offsetParent).map((el) => ({ text: el.textContent?.trim(), ...el.getBoundingClientRect().toJSON(), lh: parseFloat(getComputedStyle(el).lineHeight), fs: parseFloat(getComputedStyle(el).fontSize), k: parseFloat(el.style.getPropertyValue('--k')) || 1 })), globe: globeEl ? globeEl.getBoundingClientRect().toJSON() : null }),
    // v3.8 小地球：在不在画、画了几回、上一回画了多少毫秒、几个点、转到哪了；英文那句话 3D 那份写的是什么、多大
    globe: () => g?.globe?.stats() ?? null,
    motto: () => { const it = g?.stardust.items.get('motto'); return it ? { lines: it.def.lines, ls: it.def.ls, lh: it.def.lh, scale: it.def.scale, px: { en: mottoPx('en'), zh: mottoPx('zh') } } : null; },
    q: () => g?.q() ?? null,
    drop: () => g?.drop() ?? false,
    fps: () => (g ? { ...g.fps(), walk: glide.walk } : null),
    names: () => ({ mode, on: namesOn, boxes: boxes.map((b) => (b ? { ...b } : null)), dirs: [...picks], lead: leadAt, collide, obst, warmed: namesWarm }),
    dust: () => ({
      on: dustOn, rt: g?.rt ?? false, lang: g?.words.lang ?? 0,
      f: Object.fromEntries(['wmA', 'wmB', 'a2', 'a3', 'a4', 'a5', 'a6', 'motto', 's0', 's1', 's2', 's3', 's4'].map((id) => [id, +(g?.words.f(id) ?? 0).toFixed(3)])),
      boxes: Object.fromEntries(['wmA', 'wmB', 'a2', 'a3', 'a4', 'a5', 'a6', 'g2', 'g3', 'g4', 'g5', 'g6', 'motto', 's0', 's1', 's2', 's3', 's4'].map((id) => [id, g ? g.words.screenBox(id, g.camera, lang()) : null])),
      glyphs: g?.stardust.atlas.glyphs.size ?? 0,
      place: g?.words.debug(),
      atlas: g ? [g.stardust.atlas.W, g.stardust.atlas.H] : null,
    }),
    marks: () => g?.marks,
    // v3.4 验收：任一进度、时钟下四样造物的外圈、门、地平线，第二到第六幕名字和「进去」在那一刻的框（只算数，不画）
    marksAt: (p: number, t: number) => {
      if (!g) return null;
      const m = g.marksAt(p, t);
      const l = lang();
      const names: Record<number, { name: Box; go: Box } | null> = {};
      for (let k = 2; k <= 6; k++) {
        const nb = g.words.screenBox(`a${k}`, m.cam, l);
        const go = cards.get(k)?.go;
        // 「进去」：跟在名字下面正中（index.astro：top 100% + 4px，高 44，左右各 6、上下各 10 的内边距），量看得见的那一截字
        const gw = go ? Math.max(40, go.offsetWidth - 12) : 100;
        names[k] = nb ? { name: nb, go: { x: nb.x + nb.w / 2 - gw / 2, y: nb.y + nb.h + 4 + 10, w: gw, h: 24 } } : null;
      }
      return { feet: m.feet, door: m.door, arcs: m.arcs, horizon: m.horizon, names, size: { w: obst.W, h: obst.H } };
    },
    overlapScan: (o: { from?: number; to?: number; step?: number; clocks?: number[]; minGap?: number }) => g?.overlapScan(o),
    phone: () => g?.phoneLay,
    built: () => (g ? { ...g.built } : null),
    rt: () => g?.rtInfo ?? null,
    hideText: (h: boolean) => g?.words.setHidden(h),
    project: (p: V3) => g?.project(p),
    orbitPoint: (j: number, u: number) => g?.orbitPoint(j, u),
    go: (k: number) => document.querySelector<HTMLAnchorElement>(`[data-go="${Math.max(2, k)}"]`)?.click(),
    hold: (k: number, s: number) => {
      const target = k <= 1 && g ? g.clusterPoint(0) : k >= 7 ? skyTarget(k - 7) : targetFor(k);
      if (!g || !target) return;
      root.setAttribute('data-diving', '');
      g.words.setDiving(true);
      flood.style.background = SECTION_HEX[k >= 7 ? k - 7 : Math.max(0, k - 2)];
      void g.enter(target, DIVE_MS, (x) => { flood.style.opacity = String(ss(0.5, 0.96, x)); }, s);
    },
  };
}
void boot();

// v3.3（Song 11-28 10:11「每一个板块点了主动走完到到展示的位置……不是停留在中间」）：
// 停手以后，页面自己缓缓走到一幕的展示位置；点刻度、「目录」、天上的名字、Tab 到某一幕、键盘翻页，也都用这一套一路走到底。
//   - 往前滑 → 去前面最近的那个展示位置（轻轻一推，下一幕自己演完、停好）；往后同理。刚冲过一个展示位置不到 0.25 屏 → 退回那个；
//     离起点不到 0.05 屏的小抖动 → 回原位。门槛按滚动的屏数算（首屏那段 hold 里 P 一直是 1，按 P 看不出动没动）。
//   - 逐帧自己走（rAF），不用原生 smooth、不用 scroll-snap：要能被打断、知道什么时候到、到了要准。
//   - 一有新输入（手指按下、滚轮、触控板、方向键、空格、翻页键）马上停下，把手还给用户；自己滚出来的 scroll 不当用户输入。
//   - v3.2「目录」快进也是这一套（kind = 'index'，缓动照 v3.2），不再另写一套。
// v3.5（Song 11-28 23:06「一个动画差不多要5秒，有的要8秒才放得完……一般控制在2 3秒」；聊天这边定 B 跟手 + 硬上限）：
//   - 跟手：手指一离开就接管，不等 iOS 自己的惯性滚完（那一两秒「慢慢蹭」就是慢动作）；滚轮停手判断 200 → 90 毫秒；
//     触控板的惯性一冒头（一串越来越小的滚轮）就接管，剩下的惯性拦下来（落定以后尾巴还在来也照样拦，不推出去一点再走回来）。
//   - 去哪一幕照 v3.3 的规矩（方向按离手那一刻的速度；抖动回原位；只冲过一个、过头不到 0.25 屏退回）；
//     起步速度接手指的速度（三次埃尔米特：起点斜率 = 手速，终点速度 0），慢慢减速落位；甩得快的更快到。
//   - 时长（tune.ts 的 SETTLE）：一幕约 2 秒；从离手到造物成形、名字聚清楚最长 3 秒；进「开天」、点刻度跳好几幕、「目录」也不过 3 秒。
//   - 手机（粗指针、有 3D）：自己走的时候不每帧挪页面——画面按 P 走（画布是 fixed 的，页面滚到哪看不出来）。起步那一下程序滚一个像素
//     （iOS 上程序一滚就停掉减速，惯性不再推页面），落定时一次摆正；落定以后惯性的尾巴还在推页面（iOS 没停掉的话），就推回展示位置
//     （守 1.2 秒，尾巴还在就接着守，最长 4 秒）。中途手指按下：先把页面摆回画面这一刻，再把手还回去。电脑照旧每帧对齐（滚动条跟着走）。
// v3.6（Song 11-28 23:21「第一遍卡、第二遍顺」、23:32「你一滑它就走得很快，不滑它就自己慢慢走」）：
//   - 起步前问一声画面热完了没有（prepare）：没热完，画面下一帧一口气热完（顿在起步前），这里把那段时间让出来（delay）再走，不顿在半路。
//   - 记下上一次自己走「离手 → 到位」几秒、中途被打断几回（?fps 第三行）。离手：手指离开 / 滚轮最后一下；打断：自己走被停下来——
//     手指再按下、新的一下滚轮、按键、点刻度是用户自己接手，那一回不算了；剩下的（被别的滚动顶掉，比如 iOS 惯性被当成新的一划）才算打断。
// 画面只认进度：有 3D 的时候每帧把 P 交给画面（driver.drive），没有 WebGL 的时候只滚页面（静态图照样一幕一张）。
import { SCROLL, SETTLE, INDEX, REST_PS, HITSTOP_MS } from '../scene/tune';
import { scrollToP, pToScroll } from '../scene/timeline';

export type GlideKind = 'settle' | 'index' | 'tick' | 'key' | 'focus';
/** 画面那一头（genesis）：现在的进度、逐帧把进度交过去（null = 还给滚动）、一下子摆到某个进度、第五幕顿帧 */
export interface Driver { readonly P: number; drive(p: number | null): void; jump(p: number): void; hitstop(): void }

/** 三次贝塞尔缓动（跟 CSS cubic-bezier 一个意思） */
export function bezier([x1, y1, x2, y2]: [number, number, number, number]) {
  const bx = (t: number) => 3 * x1 * t * (1 - t) * (1 - t) + 3 * x2 * t * t * (1 - t) + t * t * t;
  const by = (t: number) => 3 * y1 * t * (1 - t) * (1 - t) + 3 * y2 * t * t * (1 - t) + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 26; i++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
    return by(t);
  };
}
/** v3.5：三次埃尔米特，起点斜率 s0（按「这一段的距离 / 时长」归一）、终点速度 0。s0 = 0 缓起缓落；s0 = 3 一出手最快、一路减速（1 − (1 − t)³）；
 *  s0 < 0：先顺着手指的方向冲一点再回来（冲过头退回那种） */
export function hermite(s0: number) {
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const t2 = t * t, t3 = t2 * t;
    return s0 * (t - 2 * t2 + t3) + 3 * t2 - 2 * t3;
  };
}
const easeIndex = bezier(INDEX.ease);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Sync = 'frame' | 'end';
type Src = 'touch' | 'wheel' | 'scroll';
interface Glide {
  from: number; to: number; t0: number; ms: number; ease: (x: number) => number;
  offU: number;          // 起步那一刻滚动位置跟 P 换算出来的差（屏）：每帧对齐的时候慢慢收掉，滚动条不跳
  kind: GlideKind;
  pass: boolean;         // 一口气走过好几幕（目录、跨幕的刻度）：路过的幕名不冒出来、门的闷响不一路响
  dir: number;
  held?: number;         // 截图用：停在半路的那一刻
  holdAt?: number;       // 截图用：走到这个进度自己停住
  hit: boolean;          // 第五幕顿帧走过了没有
  hitT: number;          // 顿帧顿到什么时候（这段时间里进度停在 4.4501）
  lastP: number;
  p: number;             // 这一帧走到哪了
  sync: Sync;            // 页面滚动：每帧对齐（电脑、没 3D）/ 只在起步、落定时对（手机）
  touch: boolean;        // 手指离手接管的这一段（落定以后防惯性的尾巴）
  v0: number; s0: number;
}
interface Gesture { u0: number; rStart: number; dir0: number; t0: number; src: Src }

export interface GlideOpts {
  stage: HTMLElement;                 // 撑满一屏的那层（100lvh）：屏高按它量
  reduced: boolean;
  driver: () => Driver | null;
  /** 画面进度（没有 3D 时按滚动位置算） */
  P: () => number;
  /** 有一段走起来 / 停下来 / 落定（落定时给展示位置的 P） */
  onChange?: (g: { kind: GlideKind; pass: boolean; to: number } | null, landed: number | null) => void;
  /** 这时候不接管（正在往里扎、开场没走完时不算停手……） */
  blocked?: () => boolean;
  /** v3.6：要起步了（画面还没热完就让它下一帧一口气热完，热完以后 delay 让出那段时间） */
  prepare?: () => void;
}

export function createGlide(o: GlideOpts) {
  const vh = () => Math.max(1, o.stage.clientHeight);
  const curU = () => window.scrollY / vh();
  const restU = (i: number) => pToScroll(REST_PS[i], SCROLL.hold, SCROLL.acts);
  const uOf = (p: number) => pToScroll(p, SCROLL.hold, SCROLL.acts);
  const pOf = (u: number) => scrollToP(u, SCROLL.hold, SCROLL.acts);
  const tolU = () => 2 / vh();
  // 手机（粗指针）：自己走的时候不每帧挪页面（有 3D 才这样：没有 3D 的时候静态图跟着滚动位置换，得每帧滚）
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  /** 停在第几个展示位置（-1 = 不在）。「开天」往下那段页尾都算到位 */
  function restAt(u: number) {
    const t = tolU();
    if (u >= restU(6) - t) return 6;
    for (let i = 0; i < 6; i++) if (Math.abs(u - restU(i)) <= t) return i;
    return -1;
  }
  /** 滚动位置 u（屏）那里，进度跟着滚动走多快（每屏多少进度）。首屏那段 hold 里进度不动，按第二幕算（手指在首屏甩出去，起步也接得上手速） */
  function slopeAt(u: number) {
    let x = Math.max(0, u - SCROLL.hold);
    for (const a of SCROLL.acts) { if (x < a) return 1 / a; x -= a; }
    return 1 / SCROLL.acts[SCROLL.acts.length - 1];
  }

  let glide: Glide | null = null;
  let lastGlide: { kind: GlideKind; from: number; to: number; t0: number; ms: number; end: number; landedAt: number; v0: number; s0: number; sync: Sync; touch: boolean; synced: boolean } | null = null;
  let gesture: Gesture | null = null;
  let rested: number | null = restAt(curU()) >= 0 ? REST_PS[restAt(curU())] : null;   // 停在哪个展示位置（P）：屏高变了按它摆回去
  let ownY = -1, ownT = -1e9;            // 自己滚到的位置：这一下 scroll 不算用户
  let lastY = window.scrollY;
  let lastDir = 0;
  let lastWheelT = -1e9, lastScrollT = -1e9, endT = -1e9, lastTouchEndT = -1e9, resizeT = -1e9, lastKeyT = -1e9;
  let userScrollT = -1e9;                // 最后一下不是自己滚出来的滚动（点天上名字时分「点了一下」还是「滑了一下」）
  let touches = 0;
  let wheelPrev = { d: 0, t: -1e9 };
  let momRun = 0;                        // 连着几下「越来越小」的滚轮（触控板的惯性）
  let curWheel: WheelEvent | null = null, curMom = false, lastWheelAnyT = -1e9;   // 这一下滚轮算不算惯性（下面拦惯性的那个监听要用同一个判断）
  // 触控板：自己走的时候惯性还在来（被拦下的那一串），落定以后惯性的尾巴接着来也照样拦、不当新的一推（不然推出去一点又走回来，晃一下）。
  // 来了一下不是惯性的（新的一推）、手指按下、按键、一阵（momGapMs）没再来，就不拦了
  let momSwallow = false;
  let lastVh = vh();
  let raf = 0;
  let holdNext: number | null = null;
  let tickT = -1, frameMs = 16.7;         // 一帧多长（平滑过）：帧慢的机器上滚轮停手的判断跟着放宽
  // 两下滚轮隔多久以上就不算一串惯性：0.4 秒；帧慢的机器上（一帧几百毫秒，滚轮一帧才轮到一回）放宽到两帧半
  const momGap = () => Math.max(SETTLE.momGapMs, 2.5 * frameMs);

  let guardUntil = -1e9, guardEnd = -1e9; // 手指离手那一段落定以后：惯性的尾巴还在推页面，推回展示位置（尾巴还在就一直守着，最长 guardMaxMs）
  // v3.6 ?fps：这一回自己走（离手那一刻、被打断几回）、上一回走完的结果
  let walk: { t0: number; stops: number; src: 'touch' | 'wheel' } | null = null;
  let lastWalk: { ms: number; stops: number; src: 'touch' | 'wheel'; to: number } | null = null;
  let wheelUserT = -1e9;                  // 最后一下不是惯性的滚轮（触控板：手指离开前最后那一下）
  let lastSettle: Record<string, unknown> | null = null;   // 验收看：上一回停手接管时在哪、手速、往哪走
  let stopsN = 0;                                           // 验收看：自己走被打断过几回（手指按下、滚轮、被别的滚动顶掉）
  // 离手那一刻的速度：最近这一小段的滚动（时间、位置）
  const samples: { t: number; y: number }[] = [];
  function sample(t: number, y: number) {
    samples.push({ t, y });
    while (samples.length > 16 || (samples.length > 2 && t - samples[0].t > 200)) samples.shift();
  }
  /** 像素 / 毫秒（+ = 往下滚 = 往前）。最后一下滚动已经是 stillMs 以前（手指停住了才抬）就当 0 */
  function velocityPx(now: number) {
    if (samples.length < 2) return 0;
    const last = samples[samples.length - 1];
    if (now - last.t > SETTLE.stillMs) return 0;
    let first = samples[samples.length - 2];
    for (let i = samples.length - 2; i >= 0; i--) { if (last.t - samples[i].t > SETTLE.velMs) break; first = samples[i]; }
    const dt = last.t - first.t;
    return dt > 4 ? (last.y - first.y) / dt : 0;
  }

  function setScroll(y: number) {
    ownY = Math.max(0, y);
    ownT = performance.now();
    window.scrollTo(0, ownY);
  }
  const yFor = (u: number, p: number) => (p >= 6.999 ? Math.ceil(u * vh()) : Math.round(u * vh()));

  function msFor(from: number, to: number, kind: GlideKind) {
    const dist = Math.abs(to - from);
    if (kind === 'index') return Math.min(INDEX.maxMs, Math.max(INDEX.minMs, INDEX.maxMs * Math.sqrt(dist / 6)));
    // 按距离：一整幕约 actMs；走进「开天」那一段按 skyW 倍算（收尾那场戏别一闪而过），最长 maxMs
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const in7 = Math.max(0, hi - Math.max(lo, 6));
    const d = hi - lo - in7 + in7 * SETTLE.skyW;
    return clamp(SETTLE.actMs * Math.sqrt(d), SETTLE.minMs, SETTLE.maxMs);
  }
  /** 这一段现在走多快（进度 / 毫秒）：新的一段从这个速度接着走，不顿一下 */
  function velOf(g: Glide, now: number) {
    if (g.held != null) return 0;
    const k = (now - g.t0) / g.ms;
    if (k <= 0 || k >= 1) return k <= 0 ? g.v0 : 0;
    const h = 1e-3;
    return ((g.ease(Math.min(1, k + h)) - g.ease(Math.max(0, k - h))) / (Math.min(1, k + h) - Math.max(0, k - h))) * (g.to - g.from) / g.ms;
  }

  function notify(landed: number | null) {
    o.onChange?.(glide ? { kind: glide.kind, pass: glide.pass, to: glide.to } : null, landed);
  }

  /** 一路走到进度 to（展示位置）。减少动效：直接落过去。v0：起步速度（进度 / 毫秒，手指离手那一刻的速度；不给就接着正在走的那一段的速度） */
  function to(target: number, kind: GlideKind, opt: { v0?: number; touch?: boolean } = {}) {
    const d = o.driver();
    const now = performance.now();
    const from = glide ? glide.p : d ? d.P : o.P();
    const vPrev = glide ? velOf(glide, now) : 0;
    const wasEnd = glide?.sync === 'end';
    target = clamp(target, 1, 7);
    gesture = null;
    if (kind !== 'settle') walk = null;   // 点刻度、目录、按键：用户自己另下了一道，手指那一回不算了
    if (o.reduced) {
      stop(false);
      setScroll(yFor(uOf(target), target));
      d?.jump(target);
      land(target);
      return;
    }
    const sync: Sync = d && coarse ? 'end' : 'frame';
    const fromIdx = nearestIdx(from), toIdx = nearestIdx(target);
    const pass = kind === 'index' || Math.abs(toIdx - fromIdx) > 1;
    const dist = target - from;
    let ms = msFor(from, target, kind);
    const hits = !pass && from < 4.45 && target > 4.45;
    if (hits) ms = Math.max(SETTLE.minMs, ms - HITSTOP_MS);   // 第五幕顿帧那一下算在总时长里
    let ease = easeIndex, s0 = 0;
    const v0 = opt.v0 ?? vPrev;
    if (kind !== 'index') {
      if (Math.abs(dist) > 1e-4 && v0 !== 0) {
        s0 = (v0 * ms) / dist;
        // 甩得快的更快到：起步斜率最多 s0Max（再快就把时长缩短，让起步正好是手速）
        if (s0 > SETTLE.s0Max) { ms = clamp((SETTLE.s0Max * dist) / v0, SETTLE.minMs, ms); s0 = Math.min(SETTLE.s0Max, (v0 * ms) / dist); }
        s0 = Math.max(SETTLE.s0Min, s0);
      }
      ease = hermite(s0);
    }
    const g: Glide = {
      from, to: target, t0: now, ms, ease,
      offU: curU() - uOf(Math.max(1, from)), kind,
      pass, dir: Math.sign(target - from) || 1,
      hit: !hits, hitT: -1, lastP: from, p: from, sync, touch: !!opt.touch, v0, s0,
    };
    if (holdNext != null) { g.holdAt = holdNext; holdNext = null; }
    if (Math.abs(target - from) < 1e-4 && (sync === 'end' || Math.abs(g.offU) * vh() < 1.5)) {
      stop(false); setScroll(yFor(uOf(target), target)); d?.jump(target); land(target);
      endWalk(now, target);
      if (opt.touch && sync === 'end') { guardUntil = now + SETTLE.guardMs; guardEnd = now + SETTLE.guardMaxMs; }
      return;
    }
    if (glide) removeGuard();
    glide = g;
    lastGlide = { kind, from, to: target, t0: g.t0, ms: g.ms, end: g.t0 + g.ms, landedAt: -1, v0, s0, sync, touch: g.touch, synced: false };
    rested = null;
    samples.length = 0;
    // 手机：手指离手接管那一下，程序滚一个像素（往要走的方向）——iOS 上程序一滚就停掉减速，惯性不再推页面；之后不每帧挪，落定时一次摆正。
    // 只挪一个像素：画布、字层是 fixed 的，页面停在哪看不出来；不在这一下把页面拽回画面那一刻（拽一大截，有的浏览器 fixed 的东西会闪一下）
    if (sync === 'end' && opt.touch && !wasEnd) {
      setScroll(Math.round(window.scrollY) + g.dir);
      lastGlide.synced = true;
    }
    addGuard();
    notify(null);
    o.prepare?.();   // v3.6：画面还没热完就下一帧一口气热完（顿在起步前），热完了 delay 把那段时间让出来
    kick();
  }
  /** v3.6：这一回自己走到位了：记下离手到这儿几秒、中途被打断几回 */
  function endWalk(now: number, p: number) {
    if (!walk) return;
    lastWalk = { ms: Math.max(0, now - walk.t0), stops: walk.stops, src: walk.src, to: p };
    walk = null;
  }
  function nearestIdx(p: number) {
    let b = 0;
    REST_PS.forEach((r, i) => { if (Math.abs(r - p) < Math.abs(REST_PS[b] - p)) b = i; });
    return b;
  }

  function step(now: number) {
    const g = glide!;
    let k = clamp(((g.held ?? now) - g.t0) / g.ms);
    let e = g.ease(k);
    let p = mix(g.from, g.to, e);
    // 截图用：走到这个进度就停住（找到正好落在这个进度的那一刻）
    if (g.holdAt != null && g.held == null && (g.to - g.holdAt) * (g.holdAt - p) <= 0) {
      let lo = 0, hi = k;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; const pm = mix(g.from, g.to, g.ease(m)); if ((pm - g.holdAt) * g.dir < 0) lo = m; else hi = m; }
      k = hi; e = g.ease(k); p = mix(g.from, g.to, e);
      g.held = g.t0 + k * g.ms;
      g.holdAt = undefined;
    }
    // 第五幕顿帧：滑过那一拍时停一下（照常演；一口气快进的不停）。停的这段时间进度就停在那一拍——
    // （v3.3、v3.4 只把起点往后挪了 240 毫秒，下一帧算出来的是 240 毫秒以前的进度，画面先倒回去一截再重放一遍；v3.5 改成停住）
    if (!g.hit && !g.pass && g.lastP < 4.45 && p >= 4.45) {
      g.hit = true;
      g.hitT = now + HITSTOP_MS;
      g.t0 += HITSTOP_MS;
      o.driver()?.hitstop();
    }
    if (g.hitT > 0 && now < g.hitT && g.held == null) { p = 4.4501; k = Math.min(k, 0.999); }
    g.lastP = p;
    g.p = p;
    if (k >= 1 && g.held == null) {
      if (lastGlide) { lastGlide.end = g.t0 + g.ms; lastGlide.landedAt = now; }   // 验收看：按时间该到的那一刻、真正落定的那一帧
      glide = null;
      if (!momSwallow) removeGuard();     // 触控板的惯性尾巴还在来：接着拦
      setScroll(yFor(uOf(g.to), g.to));
      o.driver()?.jump(g.to);    // 落定：进度正好是展示位置（不再平滑地追）
      land(g.to);
      endWalk(now, g.to);
      if (g.touch && g.sync === 'end') { guardUntil = now + SETTLE.guardMs; guardEnd = now + SETTLE.guardMaxMs; }
      return;
    }
    if (g.sync === 'frame') setScroll(yFor(uOf(Math.max(1, p)) + (1 - e) * g.offU, p));
    o.driver()?.drive(p);
  }
  function land(p: number) {
    rested = p;
    gesture = null;
    notify(p);
  }
  /** 停下来，把手还给用户（画面从现在这里接着跟滚动）。手机上页面没跟着走：先摆回画面这一刻，手指接着从这里拖 */
  function stop(handBack = true) {
    if (!glide) return;
    const g = glide;
    glide = null;
    stopsN++;
    if (walk) walk.stops++;   // 用户自己接手的（手指按下、新的一下滚轮）在那之前已经把这一回清掉了，这里数的是被别的东西顶掉的
    momSwallow = false;
    removeGuard();
    if (g.sync === 'end') setScroll(yFor(uOf(Math.max(1, g.p)), g.p));
    o.driver()?.drive(null);
    notify(null);
    // 打断以后，这一下手势从半路开始；手指不动就松开 → 接着往刚才那个方向走
    if (handBack) gesture = { u0: curU(), rStart: -1, dir0: g.dir, t0: performance.now(), src: 'scroll' };
  }

  function beginGesture(src: Src) {
    if (gesture) { if (src !== 'scroll') gesture.src = src; return; }
    const u = curU();
    gesture = { u0: u, rStart: restAt(u), dir0: lastDir || 1, t0: performance.now(), src };
  }

  /** 停手以后（手指离开、滚轮停了、触控板的惯性冒头）：挑一个展示位置走过去，起步接手速 */
  function settle() {
    const gs = gesture!;
    const now = performance.now();
    const u = curU();
    const at = restAt(u);
    const vpx = gs.src === 'scroll' ? 0 : velocityPx(now);
    if (at >= 0) {
      gesture = null;
      walk = null;   // 手指正好停在展示位置上离开：没有走
      // 手机上手指正好停在展示位置上离开：页面摆正（顺手停掉 iOS 的惯性），惯性的尾巴再推就推回来。
      // v3.7：「开天」再往下是片尾字幕（页面往上走、字幕出来）：在那一截里松手就停在那儿，不拽回「开天」
      const credits = at === 6 && u > restU(6) + tolU();
      if (gs.src === 'touch' && coarse && o.driver() && !credits) { setScroll(yFor(uOf(REST_PS[at]), REST_PS[at])); guardUntil = now + SETTLE.guardMs; guardEnd = now + SETTLE.guardMaxMs; }
      if (rested == null || Math.abs(rested - REST_PS[at]) > 1e-3) land(REST_PS[at]);
      return;
    }
    const moved = u - gs.u0;
    const R = REST_PS.map((_, i) => restU(i));
    let target: number;
    if (Math.abs(moved) < SETTLE.jitter) {
      // 小抖动：回原位（原来停在展示位置上）；原来在半路（刚才打断了自己走）→ 接着往刚才那个方向走
      if (gs.rStart >= 0) target = gs.rStart;
      else target = gs.dir0 > 0 ? R.findIndex((r) => r > u) : findLast(R, (r) => r < u);
    } else {
      // 方向：离手那一刻的速度说了算（手指最后往哪甩）；速度太小就按最后滚的方向、再按这一下总共往哪挪
      const dir = Math.abs(vpx) > SETTLE.vDir ? Math.sign(vpx) : lastDir || Math.sign(moved);
      // 这一下滑过了几个展示位置：只冲过一个、冲过头不到 0.25 屏 → 退回那个（本来就是想去那一幕）；
      // 一口气滑过好几个（猛滑）→ 照方向去前面最近的那个，不往回拽。
      // 「滑过」要越过它 2 个像素以上：停在展示位置上的时候滚动是取整到像素的，起点会比展示位置差零点几个像素——
      // v3.3、v3.4 拿 1e-6 比，从第四幕（展示位置不在整像素上）起推一下不到 0.25 屏，会当成「冲过了第四幕」退回去（以前有惯性接着滚，很少不到 0.25 屏）
      const t = tolU();
      const lo = Math.min(gs.u0, u), hi = Math.max(gs.u0, u);
      const passed = R.filter((r) => r > lo + t && r < hi - t).length;
      if (dir > 0) {
        const behind = findLast(R, (r) => r <= u);
        if (passed <= 1 && behind >= 0 && R[behind] > gs.u0 + t && u - R[behind] < SETTLE.overshoot) target = behind;
        else target = R.findIndex((r) => r > u);
      } else {
        const ahead = R.findIndex((r) => r >= u);
        if (passed <= 1 && ahead >= 0 && R[ahead] < gs.u0 - t && R[ahead] - u < SETTLE.overshoot) target = ahead;
        else target = findLast(R, (r) => r < u);
      }
    }
    if (target < 0) target = u > R[6] ? 6 : 0;
    // 起步速度：手指（滚轮）那一刻的速度换成进度 / 毫秒
    const v0 = (vpx / vh()) * slopeAt(u);
    lastSettle = { u: +u.toFixed(4), u0: +gs.u0.toFixed(4), vpx: +vpx.toFixed(3), lastDir, src: gs.src, target: REST_PS[target], n: samples.length };
    to(REST_PS[target], 'settle', { v0, touch: gs.src === 'touch' });
  }
  function findLast<T>(a: T[], f: (x: T) => boolean) { for (let i = a.length - 1; i >= 0; i--) if (f(a[i])) return i; return -1; }

  /** 每帧：在走就走一步；没在走、手势没完、该停手了就挑一个展示位置走过去 */
  function tick(now: number) {
    if (tickT > 0) frameMs += (Math.min(500, now - tickT) - frameMs) * 0.2;
    tickT = now;
    if (momSwallow && now - lastWheelAnyT > momGap()) endSwallow();   // 惯性的尾巴来完了
    if (glide) { step(now); return; }
    if (!gesture || o.blocked?.()) return;
    if (touches > 0) return;
    const gs = gesture;
    if (gs.src === 'touch') { settle(); return; }          // 手指离开那一下本来就接管了；这里是兜底
    if (gs.src === 'wheel') {
      // 滚轮停了 wheelQuietMs，或者触控板的惯性冒头了（一串越来越小的滚轮）：接管，不等惯性滚完
      // 停手判断：90 毫秒；帧慢的机器上（一帧几十上百毫秒，下一下滚轮排不上）放宽到一帧半
      if (momRun < SETTLE.momRun && now - lastWheelT < Math.max(SETTLE.wheelQuietMs, 1.6 * frameMs)) return;
      if (!walk) walk = { t0: wheelUserT, stops: 0, src: 'wheel' };   // 离手 = 最后一下不是惯性的滚轮
      settle();
      return;
    }
    // 别的（拖滚动条、页内搜索……）：滚动停了才接管
    const quiet = now - lastScrollT;
    if (quiet < SETTLE.scrollQuietMs && !(endT >= lastScrollT && quiet >= SETTLE.endQuietMs)) return;
    if (now - lastTouchEndT < 40) return;
    settle();
  }
  // 没有 3D 的时候自己跑一个 rAF（有 3D 时画面每帧开头调 tick）
  let external = false;
  function kick() {
    if (external || raf) return;
    const loop = (t: number) => {
      raf = 0;
      tick(t);
      if (glide || gesture || momSwallow) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // —— 滚轮：触控板惯性是一串又小又递减的事件，不当新输入；新的一下（变大、隔得久、换了方向）才算 ——
  function isMomentum(e: WheelEvent, now: number) {
    const d = e.deltaY;
    const p = wheelPrev;
    if (!p.d || Math.sign(d) !== Math.sign(p.d) || now - p.t > momGap()) return false;
    const a = Math.abs(d), b = Math.abs(p.d);
    return a < b - 0.01 || (a <= 2.5 && b <= 3);
  }
  const onWheelGuard = (e: WheelEvent) => {
    // 只在自己走的时候挂着（非被动）：惯性的尾巴拦下来，别跟自己走的这一步打架。
    // 算不算惯性照上面那个监听判的（它先跑、已经把「上一下」换成这一下了；v3.3、v3.4 在这里再判一回，拿这一下跟它自己比，大一点的惯性都拦不住）
    // 落定以后惯性的尾巴还在来（momSwallow）：接着拦
    if (!glide && !momSwallow) return;
    if (e === curWheel ? curMom : isMomentum(e, performance.now())) e.preventDefault();
  };
  let guarded = false;
  function addGuard() { if (!guarded) { window.addEventListener('wheel', onWheelGuard, { passive: false }); guarded = true; } }
  function removeGuard() { if (guarded) { window.removeEventListener('wheel', onWheelGuard); guarded = false; } }
  function endSwallow() { momSwallow = false; if (!glide) removeGuard(); }

  window.addEventListener('wheel', (e) => {
    const now = performance.now();
    if (o.blocked?.()) return;
    const mom = isMomentum(e, now);
    curWheel = e; curMom = mom; lastWheelAnyT = now;
    momRun = mom ? momRun + 1 : 0;
    wheelPrev = { d: e.deltaY || wheelPrev.d, t: now };
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;       // 横着推的不管
    if (!mom && momSwallow) endSwallow();                       // 新的一推：不再拦
    if (!mom) { wheelUserT = now; walk = null; }                // 新的一下：用户自己接手，上一回不算了
    if (glide) { if (mom) { momSwallow = true; return; } stop(); }
    else if (mom && momSwallow) return;                         // 落定以后惯性的尾巴：不当新的一推（非被动的那个监听把它拦下）
    guardUntil = -1e9;
    lastWheelT = now;
    beginGesture('wheel');
    kick();
  }, { passive: true });

  // —— 手指：按下就停，接着跟手；离开那一下马上接管（不等惯性滚完）——
  window.addEventListener('touchstart', (e) => {
    touches = e.touches.length;
    guardUntil = -1e9;
    if (momSwallow) endSwallow();
    if (o.blocked?.()) return;
    walk = null;   // 手指又按下：用户自己接手，上一回不算了
    if (glide) stop();
    samples.length = 0;
    beginGesture('touch');
    kick();
  }, { passive: true, capture: true });
  const touchUp = (e: TouchEvent) => {
    touches = e.touches.length;
    if (touches) return;
    lastTouchEndT = performance.now();
    if (gesture && gesture.src === 'touch' && !glide && !o.blocked?.()) { walk = { t0: lastTouchEndT, stops: 0, src: 'touch' }; settle(); }
    kick();
  };
  window.addEventListener('touchend', touchUp, { passive: true, capture: true });
  window.addEventListener('touchcancel', touchUp, { passive: true, capture: true });
  window.addEventListener('keydown', () => { lastKeyT = performance.now(); guardUntil = -1e9; walk = null; if (momSwallow) endSwallow(); }, { passive: true, capture: true });

  // —— 滚动：自己滚的不算；用户滚的记下方向、速度（惯性也算用户的）——
  window.addEventListener('scroll', () => {
    const y = window.scrollY, now = performance.now();
    const mine = ownT > 0 && Math.abs(y - ownY) <= 1.5;
    const dy = y - lastY;
    lastY = y;
    if (mine) return;
    userScrollT = now;
    if (o.blocked?.()) return;
    // 手机：手指离手那一段落定以后，惯性的尾巴还在推页面（iOS 没停掉的话）——推回展示位置，画面不动；尾巴还在就接着守（最长 guardMaxMs）
    if (!glide && touches === 0 && now < guardUntil && rested != null) {
      setScroll(yFor(uOf(rested), rested));
      guardUntil = Math.min(guardEnd, Math.max(guardUntil, now + 250));
      return;
    }
    // 电脑：落定以后触控板惯性的尾巴没拦住（有的浏览器这时候的滚轮拦不了）、把页面推出去了——推回展示位置，不当新的一推。
    // 「开天」往下那段页尾本来就算到位，推进页尾不拽回来
    if (!glide && momSwallow && now - lastWheelAnyT < momGap() && rested != null) {
      const at = restAt(curU());
      if (at < 0 || Math.abs(REST_PS[at] - rested) > 1e-3) setScroll(yFor(uOf(rested), rested));
      return;
    }
    if (glide) {
      // 手机上自己走（页面不跟着走）：手指没按着的滚动是惯性的尾巴，不当打断（打断看手指按下、滚轮、按键）
      if (glide.sync === 'end' && touches === 0) return;
      // 走到一半被别的东西滚了（拖滚动条、页内搜索……）：让位。屏高刚变过的那一下是浏览器在挪，刚滚过滚轮的是滚轮自己那段平滑滚动的尾巴，都不算
      if (now - resizeT < 400 || vh() !== lastVh || now - lastWheelAnyT < SETTLE.wheelTailMs) return;
      stop();
    }
    if (Math.abs(dy) >= 0.5) lastDir = Math.sign(dy);
    sample(now, y);
    lastScrollT = now;
    beginGesture(touches > 0 ? 'touch' : now - lastWheelT < SETTLE.wheelTailMs ? 'wheel' : 'scroll');
    kick();
  }, { passive: true });
  if ('onscrollend' in window) window.addEventListener('scrollend', () => {
    const y = window.scrollY;
    if (ownT > 0 && Math.abs(y - ownY) <= 1.5) return;
    endT = performance.now();
    kick();
  });

  // —— 屏高变了（转屏、改窗口；iPhone 地址栏伸缩只动小视口，首页按大视口排，滚动位置本来就不变）：停好的按记住的 P 摆回去 ——
  function onResize() {
    resizeT = performance.now();
    const h = vh();
    if (h === lastVh) return;
    lastVh = h;
    if (!glide && !gesture && rested != null) setScroll(yFor(uOf(rested), rested));
  }
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);

  return {
    to,
    stop,
    tick,
    /** 有 3D：画面每帧开头调 tick，不再自己跑 rAF */
    attach() { external = true; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    detach() { external = false; if (glide || gesture) kick(); },
    setScroll,
    get gliding() { return glide != null; },
    get kind() { return glide?.kind ?? null; },
    get pass() { return !!glide?.pass; },
    get target() { return glide?.to ?? null; },
    get rested() { return rested; },
    get gestureOn() { return gesture != null; },
    /** 最后一下用户（不是自己）滚动的时刻 */
    get userScrollT() { return userScrollT; },
    /** 一路走过好几个展示位置时，现在在哪一段（给「下一个」用）。手机上自己走的时候页面没跟着走，按画面这一刻算 */
    nextFrom(dir: number) {
      const here = glide && glide.sync === 'end' ? uOf(Math.max(1, glide.p)) : curU();
      const base = glide && Math.sign(glide.to - glide.from) === dir ? uOf(glide.to) : here;
      const t = tolU();
      const R = REST_PS.map((_, i) => restU(i));
      if (dir > 0) { const i = R.findIndex((r) => r > base + t); return i < 0 ? null : REST_PS[i]; }
      const i = findLast(R, (r) => r < base - t);
      return i < 0 ? null : REST_PS[i];
    },
    /** 截图用：停在半路 / 放开；at = 下一段走到这个进度自己停住 */
    hold(on: boolean, at?: number) {
      if (on && at != null) { holdNext = at; return; }
      if (!glide) return;
      const now = performance.now();
      if (on && glide.held == null) glide.held = now;
      else if (!on && glide.held != null) { glide.t0 += now - glide.held; glide.held = undefined; kick(); }
    },
    get held() { return glide?.held != null; },
    /** v3.6：画面一口气热了 ms 毫秒：正在走的这一段把这段时间让出来（不然热完那一帧一下子跳过去一截） */
    delay(ms: number) { if (glide && glide.held == null && ms > 0) glide.t0 += ms; },
    /** v3.6：手指按着 */
    get touching() { return touches > 0; },
    /** v3.6 ?fps：上一次自己走「离手 → 到位」几毫秒、中途被打断几回 */
    get walk() { return lastWalk ? { ...lastWalk } : null; },
    /** 调试、验收：现在的滚动位置（屏）、停在哪、P 换算、离手速度、这一段怎么走 */
    debug: () => ({
      u: curU(), at: restAt(curU()), rested, gesture: gesture ? { ...gesture } : null,
      glide: glide ? { kind: glide.kind, from: glide.from, to: glide.to, ms: glide.ms, sync: glide.sync, v0: glide.v0, s0: glide.s0, p: glide.p } : null,
      touches, lastDir, last: lastGlide ? { ...lastGlide } : null, restU: REST_PS.map((_, i) => restU(i)),
      v: velocityPx(performance.now()), coarse, guard: Math.max(0, guardUntil - performance.now()), keyT: lastKeyT, settle: lastSettle, stops: stopsN, swallow: momSwallow,
      walk: lastWalk ? { ...lastWalk } : null, walking: walk ? { ...walk } : null,
    }),
    pOf, uOf, restAt,
  };
}
export type GlideCtl = ReturnType<typeof createGlide>;

// 星尘字的字形（v3.3）：用页面上已经载好的两套细字（Zero Display = Montserrat 200、Zero Hei SC = 思源黑体 200）
// 在离屏的 canvas 上一个字一个字画出来，算成「有向距离场」（SDF）拼进一张图集：
//   - 3D 里聚好以后那份清楚的细发光字，按距离场画，远近、大小怎么变边都是锐的，光晕也从距离场里来；
//   - 碎块、星往哪聚：从同一张字形里取笔画上的点（笔画在哪，点就在哪）。
// 一个字画一次，中英两套共用一张图集；分几小段算（每段几个字），不卡开场。
// 距离场的算法是 Felzenszwalb 的一维平方距离变换（横竖各走一遍），初值用抗锯齿的覆盖率估亚像素的距离。

export const SDF = {
  em: 88,        // 字号（图集里一个 em 多少像素）：手机 30 号字 × 3 倍屏也不放大
  spread: 22,    // 字外边记多远（像素）：光晕就在这一圈里
  inMax: 4,      // 字里边记多深（细字笔画本来就细）
};
const PAD = SDF.spread + 2;
const INF = 1e20;

export interface Glyph {
  ch: string; fam: string;
  x: number; y: number; w: number; h: number;   // 在图集里的格子（像素，含边）
  adv: number;                                   // 前进多少（em）
  l: number; b: number;                          // 格子左下角离笔尖原点（基线上）多远（em，y 朝上）
  ink: Uint16Array;                              // 笔画上的像素（格子内坐标 x, y 交替）
  kai?: KaiInfo;                                 // v3.7 光书：这个字怎么写（笔头走哪、每一笔什么时候写）
}

/** v3.7 光书的字族名（图集里跟细黑的字分开记） */
export const KAI_FAM = 'Zero Kai';
/** 光书一个字烤好以后，笔头怎么走：坐标都是 em，笔尖原点在基线左端、y 朝上（跟排字的坐标一样） */
export interface KaiInfo {
  med: Float32Array[];   // 每一笔的中线（起笔 → 收笔）：x, y 交替
  cum: Float32Array[];   // 中线上每个点走到这一笔的几成（0..1，按长度）
  t0: Float32Array;      // 每一笔在这个字的写字时间里（0..1）什么时候起笔
  t1: Float32Array;      //   什么时候收笔（下一笔起笔之前是提笔在空中挪过去）
  tail: number;          // 笔头身后那截渐暗的尾巴多长（写字时间）
}
/** 写字时间怎么分：每一笔按中线长短（em）+ 一点起收笔的余量；提笔挪到下一笔按距离、快一些 */
export const KAI_TIME = { strokeMin: 0.07, lift: 0.42, liftMin: 0.035, tailEm: 0.16 };

/** SVG 的 path（M、L、Q、C、Z，绝对坐标）拆成折线：Q 一段分 8 小段、C 分 10 小段（跟小样 render.py 一样） */
function flatten(d: string): number[][] {
  const tk = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) ?? [];
  const polys: number[][] = [];
  let cur: number[] = [];
  let i = 0, cmd = '', px = 0, py = 0;
  const num = () => parseFloat(tk[i++]);
  while (i < tk.length) {
    const t = tk[i];
    if (/[MLQCZ]/.test(t)) {
      cmd = t; i++;
      if (t === 'Z') { if (cur.length) polys.push(cur); cur = []; continue; }
    }
    if (cmd === 'M') { if (cur.length) polys.push(cur); px = num(); py = num(); cur = [px, py]; cmd = 'L'; }
    else if (cmd === 'L') { px = num(); py = num(); cur.push(px, py); }
    else if (cmd === 'Q') {
      const cx = num(), cy = num(), x = num(), y = num();
      for (let k = 1; k <= 8; k++) { const u = k / 8, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u; cur.push(a * px + b * cx + c * x, a * py + b * cy + c * y); }
      px = x; py = y;
    } else if (cmd === 'C') {
      const c1x = num(), c1y = num(), c2x = num(), c2y = num(), x = num(), y = num();
      for (let k = 1; k <= 10; k++) {
        const u = k / 10, a = (1 - u) ** 3, b = 3 * (1 - u) * (1 - u) * u, c = 3 * (1 - u) * u * u, e = u ** 3;
        cur.push(a * px + b * c1x + c * c2x + e * x, a * py + b * c1y + c * c2y + e * y);
      }
      px = x; py = y;
    } else i++;   // 不认识的：跳过
  }
  if (cur.length) polys.push(cur);
  return polys;
}
/** 扫描线：哪些像素的正中落在这几个多边形里（奇偶规则）。pts 已经是像素坐标；mark(i) 每个落在里面的像素叫一次 */
function scanFill(polys: number[][], w: number, h: number, mark: (i: number) => void) {
  const xs: number[] = [];
  for (let y = 0; y < h; y++) {
    const yc = y + 0.5;
    xs.length = 0;
    for (const p of polys) {
      const n = p.length / 2;
      for (let a = 0, b = n - 1; a < n; b = a++) {
        const ay = p[a * 2 + 1], by = p[b * 2 + 1];
        if ((ay > yc) !== (by > yc)) xs.push(p[a * 2] + ((yc - ay) / (by - ay)) * (p[b * 2] - p[a * 2]));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k] - 0.5)), x1 = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = x0; x <= x1; x++) mark(y * w + x);
    }
  }
}

export function famOf(ch: string, latin: string, cjk: string) {
  const c = ch.codePointAt(0)!;
  return c >= 0x2e80 || (c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef) ? cjk : latin;
}

/** 一维平方距离变换（下包络线），f 原地改成结果 */
function edt1d(f: Float64Array, off: number, stride: number, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 0; q < n; q++) d[q] = f[off + q * stride];
  for (let q = 1, k = 0; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (d[q] - d[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    f[off + q * stride] = d[r] + (q - r) * (q - r);
  }
}
function edt2d(g: Float64Array, w: number, h: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  for (let x = 0; x < w; x++) edt1d(g, x, w, h, d, v, z);
  for (let y = 0; y < h; y++) edt1d(g, y * w, 1, w, d, v, z);
}

export class Atlas {
  readonly W = 2048;
  H = 256;
  data = new Uint8Array(this.W * this.H);
  /** v3.7 光书：跟图集一样大的第二张（每格两个字节）：这个像素（字外边的光晕按离它最近的笔画算）在写字时间里什么时候被写到（0..1，16 位） */
  aux: Uint8Array | null = null;
  glyphs = new Map<string, Glyph>();
  version = 0;
  private cx: CanvasRenderingContext2D;
  private shelf = { x: 0, y: 0, h: 0 };
  private bufs = { o: new Float64Array(1), i: new Float64Array(1), d: new Float64Array(1), v: new Int32Array(1), z: new Float64Array(1) };
  private kernCache = new Map<string, number>();
  constructor(public weight = 200) {
    const c = document.createElement('canvas');
    c.width = 400; c.height = 220;
    this.cx = c.getContext('2d', { willReadFrequently: true })!;
  }
  key(fam: string, ch: string) { return fam + '\u0000' + ch; }
  has(fam: string, ch: string) { return this.glyphs.has(this.key(fam, ch)); }
  private font(fam: string, px = SDF.em) { return `${this.weight} ${px}px "${fam}"`; }
  /** 一对拉丁字母之间的字距调整（em）：整串量出来减去各自量出来的 */
  kern(fam: string, a: string, b: string) {
    const k = fam + a + b;
    let v = this.kernCache.get(k);
    if (v == null) {
      const cx = this.cx;
      cx.font = this.font(fam);
      v = (cx.measureText(a + b).width - cx.measureText(a).width - cx.measureText(b).width) / SDF.em;
      if (Math.abs(v) < 1e-4) v = 0;
      this.kernCache.set(k, v);
    }
    return v;
  }
  advance(fam: string, ch: string) {
    const g = this.glyphs.get(this.key(fam, ch));
    if (g) return g.adv;
    this.cx.font = this.font(fam);
    return this.cx.measureText(ch).width / SDF.em;
  }
  /** 画一个字、算距离场、放进图集 */
  add(fam: string, ch: string) {
    const key = this.key(fam, ch);
    if (this.glyphs.has(key)) return;
    const cx = this.cx, E = SDF.em;
    cx.font = this.font(fam);
    const m = cx.measureText(ch);
    const adv = m.width / E;
    const L = Math.ceil(Math.max(0, m.actualBoundingBoxLeft) + 1), R = Math.ceil(Math.max(0, m.actualBoundingBoxRight) + 1);
    const A = Math.ceil(Math.max(0, m.actualBoundingBoxAscent) + 1), D = Math.ceil(Math.max(0, m.actualBoundingBoxDescent) + 1);
    if (ch.trim() === '' || L + R <= 2 || A + D <= 2) {
      this.glyphs.set(key, { ch, fam, x: 0, y: 0, w: 0, h: 0, adv, l: 0, b: 0, ink: new Uint16Array(0) });
      return;
    }
    const w = L + R + 2 * PAD, h = A + D + 2 * PAD;
    if (cx.canvas.width < w || cx.canvas.height < h) { cx.canvas.width = Math.max(cx.canvas.width, w); cx.canvas.height = Math.max(cx.canvas.height, h); cx.font = this.font(fam); }
    cx.clearRect(0, 0, w, h);
    cx.fillStyle = '#fff';
    cx.textBaseline = 'alphabetic';
    cx.textAlign = 'left';
    cx.fillText(ch, PAD + L, PAD + A);
    const img = cx.getImageData(0, 0, w, h).data;
    const { ax, ay, ink } = this.place(img, w, h);
    // 格子左下角离笔尖原点多远（em，y 朝上）：画的时候笔尖在 (PAD + L, PAD + A)
    this.glyphs.set(key, { ch, fam, x: ax, y: ay, w, h, adv, l: -(PAD + L) / E, b: -(h - PAD - A) / E, ink });
    this.version++;
  }
  /** 一格（canvas 上画好的字，看 alpha）算成距离场、摆进图集，返回摆在哪、笔画上的像素 */
  private place(img: Uint8ClampedArray, w: number, h: number) {
    const n = w * h;
    const b = this.bufs;
    if (b.o.length < n) { b.o = new Float64Array(n); b.i = new Float64Array(n); }
    const len = Math.max(w, h);
    if (b.d.length < len) { b.d = new Float64Array(len); b.v = new Int32Array(len); b.z = new Float64Array(len + 1); }
    const ink: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = img[i * 4 + 3] / 255;
      if (a >= 0.999) { b.o[i] = 0; b.i[i] = INF; }
      else if (a <= 0.001) { b.o[i] = INF; b.i[i] = 0; }
      else { const d = Math.max(0, 0.5 - a); b.o[i] = d * d; const e = Math.max(0, a - 0.5); b.i[i] = e * e; }
      if (a > 0.45) ink.push(i % w, (i / w) | 0);
    }
    edt2d(b.o, w, h, b.d, b.v, b.z);
    edt2d(b.i, w, h, b.d, b.v, b.z);
    // 放进图集：一排一排往下摆
    const s = this.shelf;
    if (s.x + w > this.W) { s.x = 0; s.y += s.h + 1; s.h = 0; }
    if (s.y + h > this.H) this.grow(s.y + h);
    const ax = s.x, ay = s.y;
    s.x += w + 1; s.h = Math.max(s.h, h);
    const span = SDF.spread + SDF.inMax;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const d = Math.sqrt(b.o[i]) - Math.sqrt(b.i[i]);          // 正 = 在字外
        const v = (SDF.spread - d) / span;                          // 字外 spread 处 0，字里 inMax 处 1
        this.data[(ay + y) * this.W + ax + x] = Math.max(0, Math.min(255, Math.round(v * 255)));
      }
    }
    return { ax, ay, ink: Uint16Array.from(ink) };
  }
  /**
   * v3.7 光书：一个楷书字（hanzi-writer-data 的笔画轮廓、中线，笔顺就是数组顺序）烤进图集。
   *  - 第一张（data）：整个字的距离场，跟细黑的字一样（清楚的笔画、光晕都从这儿来）；
   *  - 第二张（aux）：每个像素什么时候被写到（写字时间 0..1）。笔画里的像素：属于哪一笔（几笔压在一起算先写的那笔）、在这一笔中线上走到几成，
   *    换成「这一笔起笔时刻 + 几成 × 这一笔写多久」；笔画外面（边上抗锯齿那一圈、光晕）照离它最近的笔画像素算——写到哪、光晕就亮到哪。
   *  着色器只要拿「这个字现在写到哪了」跟它比，写字的时候不用每帧重画贴图。坐标：一个字 1024 见方、y 朝上、基线在 0、顶 900。
   */
  addKai(ch: string, strokes: string[], medians: [number, number][][]) {
    const key = this.key(KAI_FAM, ch);
    if (this.glyphs.has(key)) return;
    const cx = this.cx, E = SDF.em;
    const w = E + 2 * PAD, h = E + 2 * PAD;
    if (cx.canvas.width < w || cx.canvas.height < h) { cx.canvas.width = Math.max(cx.canvas.width, w); cx.canvas.height = Math.max(cx.canvas.height, h); }
    const k = E / 1024;
    const tx = (x: number) => PAD + x * k, ty = (y: number) => PAD + (900 - y) * k;
    // 整个字：canvas 自己的抗锯齿填一遍（距离场用）
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, w, h);
    cx.fillStyle = '#fff';
    cx.setTransform(k, 0, 0, -k, PAD, PAD + 900 * k);
    for (const d of strokes) { try { cx.fill(new Path2D(d)); } catch { /* 这一笔画不出来就跳过 */ } }
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const img = cx.getImageData(0, 0, w, h).data;
    const { ax, ay, ink } = this.place(img, w, h);
    // 每个像素属于哪一笔（像素正中落在哪几笔里，算最先写的那笔）
    const n = w * h;
    const own = new Uint8Array(n).fill(255);
    strokes.forEach((d, si) => {
      const polys = flatten(d).map((p) => p.map((v, j) => (j & 1 ? ty(v) : tx(v))));
      scanFill(polys, w, h, (i) => { if (own[i] === 255) own[i] = si; });
    });
    // 中线（像素坐标）、每一笔多长；写字时间：一笔按长短 + 起收笔余量，提笔挪过去按距离（快一些）
    const ns = strokes.length;
    const mp = medians.map((m) => m.map(([x, y]) => [tx(x), ty(y)] as [number, number]));
    const segLen = mp.map((m) => { const c = [0]; for (let j = 1; j < m.length; j++) c.push(c[j - 1] + Math.hypot(m[j][0] - m[j - 1][0], m[j][1] - m[j - 1][1])); return c; });
    const L = segLen.map((c) => c[c.length - 1] / E);
    const T = KAI_TIME;
    const dur = L.map((l) => l + T.strokeMin);
    const gap = mp.map((m, j) => (j + 1 < ns ? Math.hypot(mp[j + 1][0][0] - m[m.length - 1][0], mp[j + 1][0][1] - m[m.length - 1][1]) / E * T.lift + T.liftMin : 0));
    const total = dur.reduce((a, v) => a + v, 0) + gap.reduce((a, v) => a + v, 0) || 1;
    const t0 = new Float32Array(ns), t1 = new Float32Array(ns);
    let acc = 0;
    for (let j = 0; j < ns; j++) { t0[j] = acc / total; acc += dur[j]; t1[j] = acc / total; acc += gap[j]; }
    // 笔画里的像素：这一笔起笔 + 在中线上走到几成 × 这一笔写多久
    const tv = new Float32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      const si = own[i];
      if (si === 255) continue;
      const m = mp[si], c = segLen[si];
      const px = (i % w) + 0.5, py = ((i / w) | 0) + 0.5;
      let best = 1e18, at = 0;
      if (m.length < 2) at = 0;
      else for (let j = 1; j < m.length; j++) {
        const x0 = m[j - 1][0], y0 = m[j - 1][1], dx = m[j][0] - x0, dy = m[j][1] - y0;
        const l2 = dx * dx + dy * dy || 1e-9;
        const u = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2));
        const qx = x0 + u * dx - px, qy = y0 + u * dy - py, dd = qx * qx + qy * qy;
        if (dd < best) { best = dd; at = c[j - 1] + u * (c[j] - c[j - 1]); }
      }
      const f = c[c.length - 1] > 0 ? at / c[c.length - 1] : 0;
      tv[i] = t0[si] + f * (t1[si] - t0[si]);
    }
    // 笔画外面：照离它最近的笔画像素（两遍扫，带着最近那个像素的坐标往外传）
    const sx = new Int32Array(n).fill(-1), sy = new Int32Array(n);
    for (let i = 0; i < n; i++) if (tv[i] >= 0) { sx[i] = i % w; sy[i] = (i / w) | 0; }
    const relax = (x: number, y: number, ox: number, oy: number) => {
      const nx = x + ox, ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
      const j = ny * w + nx, i = y * w + x;
      if (sx[j] < 0) return;
      const dj = (sx[j] - x) ** 2 + (sy[j] - y) ** 2;
      if (sx[i] < 0 || dj < (sx[i] - x) ** 2 + (sy[i] - y) ** 2) { sx[i] = sx[j]; sy[i] = sy[j]; }
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) { relax(x, y, -1, 0); relax(x, y, -1, -1); relax(x, y, 0, -1); relax(x, y, 1, -1); }
      for (let x = w - 1; x >= 0; x--) relax(x, y, 1, 0);
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) { relax(x, y, 1, 0); relax(x, y, 1, 1); relax(x, y, 0, 1); relax(x, y, -1, 1); }
      for (let x = 0; x < w; x++) relax(x, y, -1, 0);
    }
    if (!this.aux || this.aux.length < this.W * this.H * 2) { const a = new Uint8Array(this.W * this.H * 2); if (this.aux) a.set(this.aux); this.aux = a; }
    const aux = this.aux;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const t = sx[i] >= 0 ? tv[sy[i] * w + sx[i]] : 1;
        const q = Math.max(0, Math.min(65535, Math.round(t * 65535)));
        const o = ((ay + y) * this.W + ax + x) * 2;
        aux[o] = q >> 8; aux[o + 1] = q & 255;
      }
    }
    // 笔头走的路（em，笔尖原点在基线左端、y 朝上）
    const med = medians.map((m) => Float32Array.from(m.flatMap(([x, y]) => [x / 1024, y / 1024])));
    const cum = segLen.map((c) => Float32Array.from(c.map((v) => (c[c.length - 1] > 0 ? v / c[c.length - 1] : 0))));
    const writeT = dur.reduce((a, v) => a + v, 0) / total;
    const tail = (T.tailEm * writeT) / Math.max(0.2, L.reduce((a, v) => a + v, 0));
    this.glyphs.set(key, {
      ch, fam: KAI_FAM, x: ax, y: ay, w, h, adv: 1, l: -PAD / E, b: -(h - PAD - 900 * k) / E, ink,
      kai: { med, cum, t0, t1, tail },
    });
    this.version++;
  }
  private grow(need: number) {
    let H = this.H;
    while (H < need) H *= 2;
    const d = new Uint8Array(this.W * H);
    d.set(this.data);
    this.data = d;
    if (this.aux) { const a = new Uint8Array(this.W * H * 2); a.set(this.aux); this.aux = a; }
    this.H = H;
  }
}

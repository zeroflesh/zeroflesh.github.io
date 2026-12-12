// 货架：几何体都在这儿现捏（不用 three 的 Lathe / Extrude / RoundedBox：首页跟货架共用一份 three，
// 用到的类越少，首页那份越不长）。单位是厘米，y 朝上，z 朝外（墙在 z = 0）。
// 所有棱都带圆角：车削轮廓的每个拐角是一段圆弧，盒子是圆角盒，丝带的截面是圆角矩形——硬棱的白盒子看着就是 5 毛。
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { lin, toneInv } from './glsl';

export type V2 = [number, number];
export type V3 = [number, number, number];

/** 一份网格数据（还没变成 BufferGeometry，方便合并、挪、转）。c：每个顶点四个数——颜色（线性反照率）和料子的编号（./props.ts 的 FIN） */
export interface Mesh { p: number[]; n: number[]; i: number[]; c?: number[] }

export function geom(m: Mesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(m.p, 3));
  g.setAttribute('normal', new Float32BufferAttribute(m.n, 3));
  if (m.c) g.setAttribute('aC', new Float32BufferAttribute(m.c, 4));
  g.setIndex(m.i);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** 出图标（scripts/icons）才动的两个数。k：圆的东西分几段（货架上 1 倍；图标放大画，2.5 倍，边上看不出折线）；bleed：底板放大几倍（铺满的图标不要圆角和厚度） */
export const detail = { k: 1, bleed: 1 };
const seg_ = (n: number) => Math.max(3, Math.round(n * detail.k));

/** 薄片：两面都有（背面另有一份，绕向、法线都反过来）。别的东西都是封口的，绕向一律朝外，着色器不画背面 */
export function both(m: Mesh): Mesh {
  const i: number[] = [];
  for (let k = 0; k < m.i.length; k += 3) i.push(m.i[k], m.i[k + 2], m.i[k + 1]);
  return merge(m, { p: m.p, n: m.n.map((v) => -v), i, c: m.c });
}

// 下面几个是第一帧之前要跑完的：顶点一多，每个点少建一个小数组、少算一回 hypot 都看得出来，所以内层循环写得直
/** 合并几份网格 */
export function merge(...ms: Mesh[]): Mesh {
  const join = (f: (m: Mesh) => number[]) => ([] as number[]).concat(...ms.map(f));
  const i = ms[0].i.slice();
  let base = ms[0].p.length / 3;
  for (let q = 1; q < ms.length; q++) { const a = ms[q].i; for (let k = 0; k < a.length; k++) i.push(a[k] + base); base += ms[q].p.length / 3; }
  const out: Mesh = { p: join((m) => m.p), n: join((m) => m.n), i };
  if (ms.some((m) => m.c)) out.c = join((m) => m.c ?? Array.from({ length: (m.p.length / 3) * 4 }, (_, k) => (k % 4 === 3 ? 0 : 1)));
  return out;
}

/** 变换：先缩放（可以不等比）、再绕 x、y、z 转（弧度），再挪 */
export function xform(m: Mesh, o: { s?: V3; rx?: number; ry?: number; rz?: number; t?: V3 }): Mesh {
  const [sx, sy, sz] = o.s ?? [1, 1, 1], [tx, ty, tz] = o.t ?? [0, 0, 0];
  const ca = Math.cos(o.rx ?? 0), sa = Math.sin(o.rx ?? 0), cb = Math.cos(o.ry ?? 0), sb = Math.sin(o.ry ?? 0), cc = Math.cos(o.rz ?? 0), sc = Math.sin(o.rz ?? 0);
  // 转 x、y、z 三回乘成一个矩阵
  const a0 = cc * cb, a1 = cc * sb * sa - sc * ca, a2 = cc * sb * ca + sc * sa;
  const b0 = sc * cb, b1 = sc * sb * sa + cc * ca, b2 = sc * sb * ca - cc * sa;
  const c0 = -sb, c1 = cb * sa, c2 = cb * ca;
  const P = m.p, Q = m.n, L = P.length, p: number[] = [], n: number[] = [];
  for (let k = 0; k < L; k += 3) {
    const x = P[k] * sx, y = P[k + 1] * sy, z = P[k + 2] * sz;
    p.push(a0 * x + a1 * y + a2 * z + tx, b0 * x + b1 * y + b2 * z + ty, c0 * x + c1 * y + c2 * z + tz);
  }
  for (let k = 0; k < L; k += 3) {
    const x = Q[k] / sx, y = Q[k + 1] / sy, z = Q[k + 2] / sz, l = Math.sqrt(x * x + y * y + z * z) || 1;      // 法线：不等比缩放要除以缩放
    n.push((a0 * x + a1 * y + a2 * z) / l, (b0 * x + b1 * y + b2 * z) / l, (c0 * x + c1 * y + c2 * z) / l);
  }
  return { p, n, i: m.i, c: m.c };
}

/** 把一串拐角点连成一条光滑的轮廓：每个拐角用半径 r 的圆弧倒掉（r = 0 就是尖角，但还是共用法线，所以只用在轴上） */
export function fillet(pts: [number, number, number][], seg = 6): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < pts.length; k++) {
    const [x, y, r] = pts[k];
    if (k === 0 || k === pts.length - 1 || r <= 0) { out.push([x, y]); continue; }
    const [px, py] = pts[k - 1], [nx, ny] = pts[k + 1];
    let ax = px - x, ay = py - y, bx = nx - x, by = ny - y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const cos = ax * bx + ay * by;
    const half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;      // 两条边夹角的一半
    const d = Math.min(r / Math.tan(half), la * 0.49, lb * 0.49);    // 切点离拐角多远
    const rr = d * Math.tan(half);
    const s0: V2 = [x + ax * d, y + ay * d], s1: V2 = [x + bx * d, y + by * d];
    // 圆心在角平分线上
    let bxs = ax + bx, bys = ay + by; const lbs = Math.hypot(bxs, bys) || 1; bxs /= lbs; bys /= lbs;
    const cd = rr / Math.sin(half);
    const cx = x + bxs * cd, cy = y + bys * cd;
    let a0 = Math.atan2(s0[1] - cy, s0[0] - cx), a1 = Math.atan2(s1[1] - cy, s1[0] - cx);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let j = 0; j <= seg; j++) { const a = a0 + da * (j / seg); out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  }
  return out;
}

/** 车削：轮廓 (r, y) 绕 y 轴转一圈。法线按轮廓的切线算（光滑）；rib(θ, v) 给一个半径的倍数（v 是轮廓走到几成），做榨汁锥上的棱 */
export function lathe(prof: V2[], seg = 64, rib?: (th: number, v: number) => number): Mesh {
  seg = seg_(seg);
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const L = prof.length;
  // 轮廓上每个点的二维法线（指向外面：轮廓从轴下面往上、往外走的时候，外面是 (dy, -dx)）
  const n2: V2[] = prof.map((_, k) => {
    const a = prof[Math.max(0, k - 1)], b = prof[Math.min(L - 1, k + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    return [dy, -dx];
  });
  const cols = seg + 1, C: number[] = [], Z: number[] = [];
  for (let j = 0; j <= seg; j++) { const th = (j / seg) * Math.PI * 2; C.push(Math.cos(th)); Z.push(Math.sin(th)); }
  for (let k = 0; k < L; k++) {
    const [r, y] = prof[k], [a, b] = n2[k], v = k / (L - 1);
    if (!rib || r <= 1e-4) { for (let j = 0; j <= seg; j++) { p.push(r * C[j], y, r * Z[j]); n.push(a * C[j], b, a * Z[j]); } continue; }
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2, c = C[j], s = Z[j], e = 1e-3;
      const f = rib(th, v), q = r * f, dr = (r * (rib(th + e, v) - f)) / e;      // 棱：半径随角度变（dr/dθ 数值求导），法线往切向歪一点
      const tx = c * dr - s * q, tz = s * dr + c * q;               // 沿 θ 的切线
      const h = Math.abs(a) / (Math.sqrt(tx * tx + tz * tz) || 1);
      p.push(q * c, y, q * s);
      n.push(tz * h, b, -tx * h);                                   // 水平面里垂直于切线、朝外
    }
  }
  for (let k = 0; k < L - 1; k++) for (let j = 0; j < seg; j++) {
    const a = k * cols + j, b = a + 1, c = a + cols, d = c + 1;
    i.push(a, c, b, b, c, d);
  }
  return { p, n, i };
}

/** 圆角盒：中心在原点，宽高深 w、h、d，棱的圆角半径 r。
 *  做法：内盒（每边缩进 r）外面套一层厚 r 的壳——每个面上的格点先摆在「外盒」上，再拉回到「离内盒最近的点 + r × 方向」。
 *  靠边那几格按 tan 排开，拉回去以后圆角上的角度是匀的；相邻两个面在 45° 那条线上严丝合缝 */
export function rbox(w: number, h: number, d: number, r: number, seg = 5): Mesh {
  const H: V3 = [Math.max(0, w / 2 - r), Math.max(0, h / 2 - r), Math.max(0, d / 2 - r)];
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const coords = (hh: number) => {
    const out: number[] = [];
    for (let j = 0; j <= seg; j++) out.push(-hh - r * Math.tan((Math.PI / 4) * ((seg - j) / seg)));
    for (let j = 0; j <= seg; j++) out.push(hh + r * Math.tan((Math.PI / 4) * (j / seg)));
    return out;
  };
  // 面：法线轴、u 轴、v 轴（u × v = 法线，三角形朝外）
  const faces: [number, number, number, number][] = [
    [0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1],
  ];
  for (const [ax, au, av, sgn] of faces) {
    const base = p.length / 3;
    const cu = coords(H[au]), cv = coords(H[av]);
    for (let a = 0; a < cu.length; a++) for (let b = 0; b < cv.length; b++) {
      const P: V3 = [0, 0, 0];
      P[ax] = sgn * (H[ax] + r); P[au] = cu[a]; P[av] = cv[b];
      const Q: V3 = [0, 1, 2].map((k) => Math.max(-H[k], Math.min(H[k], P[k]))) as V3;
      let dx = P[0] - Q[0], dy = P[1] - Q[1], dz = P[2] - Q[2];
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      p.push(Q[0] + dx * r, Q[1] + dy * r, Q[2] + dz * r);
      n.push(dx, dy, dz);
    }
    const nv = cv.length;
    for (let a = 0; a < cu.length - 1; a++) for (let b = 0; b < nv - 1; b++) {
      const q = base + a * nv + b;
      i.push(q, q + nv, q + 1, q + 1, q + nv, q + nv + 1);
    }
  }
  return { p, n, i };
}

/** 沿一条三维曲线扫一个截面。path(t) 给点；frame(t) 给截面的两根轴（u 宽、v 厚，都要跟切线垂直）；sec 截面轮廓（闭合，逆时针）；scale(t) 截面缩放 */
export function sweep(
  path: (t: number) => V3, frame: (t: number, tan: V3) => [V3, V3], sec: V2[], steps: number,
  scale: (t: number) => [number, number] = () => [1, 1], caps = true,
): Mesh {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const S = sec.length;
  // 截面每个点的二维法线
  const sn: V2[] = sec.map((_, k) => {
    const a = sec[(k - 1 + S) % S], b = sec[(k + 1) % S];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    return [dy, -dx];
  });
  const tanAt = (t: number): V3 => {
    const e = 1e-3, a = path(Math.max(0, t - e)), b = path(Math.min(1, t + e));
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1;
    return [d[0] / l, d[1] / l, d[2] / l];
  };
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, [cx, cy, cz] = path(t), [[ux, uy, uz], [vx, vy, vz]] = frame(t, tanAt(t)), [su, sv] = scale(t);
    for (let j = 0; j < S; j++) {
      const x = sec[j][0] * su, y = sec[j][1] * sv;
      p.push(cx + ux * x + vx * y, cy + uy * x + vy * y, cz + uz * x + vz * y);
      const a = sn[j][0] / su, b = sn[j][1] / sv;                   // 法线：截面法线按缩放修正
      const nx = ux * a + vx * b, ny = uy * a + vy * b, nz = uz * a + vz * b, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      n.push(nx / l, ny / l, nz / l);
    }
  }
  for (let k = 0; k < steps; k++) for (let j = 0; j < S; j++) {
    const a = k * S + j, b = k * S + ((j + 1) % S), c = a + S, d = b + S;
    i.push(a, b, c, b, d, c);
  }
  if (caps) for (const end of [0, 1]) {
    // 两头封口：截面缩成一点的小圆顶（截面先缩一半再缩没，看着是圆头）
    const t = end, c = path(t), T = tanAt(t), [u, v] = frame(t, T), [su, sv] = scale(t);
    const dir = end ? 1 : -1;
    const base = p.length / 3;
    const ring = (f: number, push: number) => {
      for (let j = 0; j < S; j++) {
        const [x, y] = sec[j];
        p.push(c[0] + (u[0] * x * su + v[0] * y * sv) * f + T[0] * push * dir, c[1] + (u[1] * x * su + v[1] * y * sv) * f + T[1] * push * dir, c[2] + (u[2] * x * su + v[2] * y * sv) * f + T[2] * push * dir);
        const nx = sn[j][0] * f, ny = sn[j][1] * f;
        const N: V3 = [u[0] * nx + v[0] * ny + T[0] * dir * (1 - f), u[1] * nx + v[1] * ny + T[1] * dir * (1 - f), u[2] * nx + v[2] * ny + T[2] * dir * (1 - f)];
        const ln = Math.hypot(...N) || 1; n.push(N[0] / ln, N[1] / ln, N[2] / ln);
      }
    };
    const thick = Math.min(...sec.map((q) => Math.abs(q[1]))) * sv;
    ring(0.7, thick * 0.3);
    const tip = p.length / 3;
    p.push(c[0] + T[0] * thick * 0.6 * dir, c[1] + T[1] * thick * 0.6 * dir, c[2] + T[2] * thick * 0.6 * dir);
    n.push(T[0] * dir, T[1] * dir, T[2] * dir);
    const prev = end ? steps * S : 0;
    for (let j = 0; j < S; j++) {
      const a = prev + j, b = prev + ((j + 1) % S), c2 = base + j, d = base + ((j + 1) % S);
      if (end) i.push(a, b, c2, b, d, c2, c2, d, tip); else i.push(a, c2, b, b, c2, d, c2, tip, d);
    }
  }
  return { p, n, i };
}

/** 圆角矩形截面（宽 w、厚 h，圆角 r），逆时针 */
export function rrect(w: number, h: number, r: number, seg = 3): V2[] {
  const out: V2[] = [];
  const cx = w / 2 - r, cy = h / 2 - r;
  const corners: [number, number, number][] = [[cx, cy, 0], [-cx, cy, Math.PI / 2], [-cx, -cy, Math.PI], [cx, -cy, Math.PI * 1.5]];
  for (const [x, y, a0] of corners) for (let j = 0; j <= seg; j++) { const a = a0 + (j / seg) * (Math.PI / 2); out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
}

/** 圆截面 */
export function circle(r: number, seg = 16): V2[] {
  const out: V2[] = [];
  for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; out.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return out;
}

/** 环（圆环面）：大半径 R、管半径 r，从 a0 转到 a1（弧度，在 xy 平面里，绕 z 轴）；两头是圆头 */
export function torus(R: number, r: number, a0 = 0, a1 = Math.PI * 2, seg = 64, tube = 16): Mesh {
  const full = Math.abs(a1 - a0) >= Math.PI * 2 - 1e-6;
  const path = (t: number): V3 => { const a = a0 + (a1 - a0) * t; return [Math.cos(a) * R, Math.sin(a) * R, 0]; };
  const frame = (t: number): [V3, V3] => { const a = a0 + (a1 - a0) * t; return [[0, 0, 1], [Math.cos(a), Math.sin(a), 0]]; };
  return sweep(path, frame, circle(r, tube), seg, undefined, !full);
}

/** 绕 y 轴转 ry 以后，左右到哪 */
export function spanX(m: Mesh, ry: number): [number, number] {
  const c = Math.cos(ry), s = Math.sin(ry), P = m.p;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < P.length; k += 3) { const x = P[k] * c + P[k + 2] * s; if (x < lo) lo = x; if (x > hi) hi = x; }
  return [lo, hi];
}

// —— v4.0「立体孪生」：一圈轮廓 → 一块倒了角的板；弯、上色 ——

/** 一圈轮廓：闭合的点（逆时针，头尾不重复）和每点朝外的法线 */
export interface Ring { p: V2[]; n: V2[] }
/** 轮廓按「往里收多少厘米」给：倒角每一圈要一份，圈和圈之间点数一样、一一对得上 */
export type Outline = (inset: number) => Ring;

/** 连续圆角的方块：跟 iPhone 主屏图标一个形状（圆角不是一段圆弧，是三段曲线接出来的，直边和弯之间没有那一下顿）。
 *  边长 w，圆角 r（iOS 图标是边长的 22.37%） */
export function squircle(w: number, r = w * 0.2237, seg = seg_(9)): Outline {
  const h = w / 2;
  // 右上角那三段贝塞尔，从右边往上走到顶边；[离右边多远, 离顶边多远]，单位 r
  const B: V2[][] = [
    [[0, 1.528665], [0, 1.08849296], [0, 0.86840694], [0.07491139, 0.63149379]],
    [[0.07491139, 0.63149379], [0.16905956, 0.37282383], [0.37282383, 0.16905956], [0.63149379, 0.07491139]],
    [[0.63149379, 0.07491139], [0.86840694, 0], [1.08849296, 0], [1.528665, 0]],
  ];
  const p: V2[] = [], n: V2[] = [];
  for (let q = 0; q < 4; q++) B.forEach((b, bi) => {
    for (let k = bi ? 1 : 0; k <= seg; k++) {
      const t = k / seg, u = 1 - t;
      const at = (a: 0 | 1) => u * u * u * b[0][a] + 3 * u * u * t * b[1][a] + 3 * u * t * t * b[2][a] + t * t * t * b[3][a];
      const dt = (a: 0 | 1) => u * u * (b[1][a] - b[0][a]) + 2 * u * t * (b[2][a] - b[1][a]) + t * t * (b[3][a] - b[2][a]);
      let x = h - at(0) * r, y = h - at(1) * r, dx = -dt(0), dy = -dt(1);
      for (let j = 0; j < q; j++) { [x, y] = [-y, x]; [dx, dy] = [-dy, dx]; }
      const l = Math.hypot(dx, dy) || 1;
      p.push([x, y]); n.push([dy / l, -dx / l]);
    }
  });
  return (d) => ({ p: p.map(([x, y], k) => [x - n[k][0] * d, y - n[k][1] * d]), n });
}

/** 凸多边形，逆时针给角：[x, y, 圆角半径]。往里收：边平移、圆角跟着变小（收没了就是尖角）。edge：直边中间再分几段（要弯的薄片才用） */
export function poly(pts: [number, number, number][], seg = 6, edge = 0): Outline {
  const K = pts.length;
  // 每条边（第 k 个角 → 下一个）朝外的法线
  const en = pts.map(([x, y], k): V2 => { const [a, b] = pts[(k + 1) % K]; const l = Math.hypot(a - x, b - y); return [(b - y) / l, (x - a) / l]; });
  return (d) => {
    const p: V2[] = [], n: V2[] = [];
    pts.forEach(([x, y, r], k) => {
      const a = en[(k - 1 + K) % K], b = en[k];
      const m = Math.max(r, d) / (1 + a[0] * b[0] + a[1] * b[1]), rr = Math.max(0, r - d);
      const cx = x - (a[0] + b[0]) * m, cy = y - (a[1] + b[1]) * m;
      const t0 = Math.atan2(a[1], a[0]); let dt = Math.atan2(b[1], b[0]) - t0; while (dt < 0) dt += Math.PI * 2;
      for (let j = 0; j <= seg; j++) { const t = t0 + dt * (j / seg), c = Math.cos(t), s = Math.sin(t); p.push([cx + c * rr, cy + s * rr]); n.push([c, s]); }
    });
    if (!edge) return { p, n };
    const q: V2[] = [], m: V2[] = [], S = seg + 1;
    p.forEach((a, k) => {
      q.push(a); m.push(n[k]);
      if (k % S !== seg) return;
      const b = p[(k + 1) % p.length];
      for (let j = 1; j <= edge; j++) { const t = j / (edge + 1); q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); m.push(n[k]); }
    });
    return { p: q, n: m };
  };
}
/** 圆角矩形、药丸（r 不写就是半高）、圆 */
export const rect = (w: number, h: number, r = Math.min(w, h) / 2, seg = 6, edge = 0): Outline =>
  poly([[w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r], [-w / 2, -h / 2, r]], seg, edge);
export const disc = (r: number, seg = 56): Outline => {
  const n = circle(1, seg_(seg));
  return (d) => ({ p: n.map(([x, y]) => [x * Math.max(0, r - d), y * Math.max(0, r - d)]), n });
};

/** 一块板：底面 z0、正面 z1，正面那圈棱倒成半径 b 的圆角。背面不画（贴着底板，看不见）。
 *  inner：正面再往中心分几圈（要弯的薄片才用），不分就是一把从中心撑开的扇子 */
export function slab(o: Outline, z0: number, z1: number, b: number, seg = 5, inner = 0): Mesh {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  let S = 0, rings = 0;
  const put = (r: Ring, z: number, c: number, s: number) => {
    S = r.p.length;
    r.p.forEach(([x, y], j) => { p.push(x, y, z); n.push(r.n[j][0] * c, r.n[j][1] * c, s); });
    if (rings++) for (let j = 0; j < S; j++) { const a = (rings - 2) * S + j, a1 = (rings - 2) * S + ((j + 1) % S); i.push(a, a1, a + S, a1, a1 + S, a + S); }
  };
  put(o(0), z0, 1, 0);
  for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI / 2; put(o(b * (1 - Math.cos(a))), z1 - b + b * Math.sin(a), Math.cos(a), Math.sin(a)); }
  const last = o(b);
  let cx = 0, cy = 0; for (const [x, y] of last.p) { cx += x / S; cy += y / S; }
  for (let k = 1; k <= inner; k++) { const s = 1 - k / (inner + 1); put({ p: last.p.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]), n: last.n }, z1, 0, 1); }
  const c = p.length / 3, base = c - S;
  p.push(cx, cy, z1); n.push(0, 0, 1);
  for (let j = 0; j < S; j++) i.push(base + j, base + ((j + 1) % S), c);
  return { p, n, i };
}

/** 弯：每个点按自己的 (x, y) 往外抬 f(x, y)，法线跟着歪 */
export function bend(m: Mesh, f: (x: number, y: number) => number): Mesh {
  const p = m.p.slice(), n = m.n.slice(), e = 1e-3;
  for (let k = 0; k < p.length; k += 3) {
    const x = p[k], y = p[k + 1], nz = n[k + 2];
    const gx = (f(x + e, y) - f(x - e, y)) / (2 * e), gy = (f(x, y + e) - f(x, y - e)) / (2 * e);
    p[k + 2] += f(x, y);
    const a = n[k] - gx * nz, b = n[k + 1] - gy * nz, l = Math.hypot(a, b, nz) || 1;
    n[k] = a / l; n[k + 1] = b / l; n[k + 2] = nz / l;
  }
  return { ...m, p, n };
}

/** 正面微微鼓：只动法线（釉面、漆面干了以后中间比边上厚一点点，反光才会在面上走一道）。k：到边上歪多少 */
export function crown(m: Mesh, k: number, R: number, cx = 0, cy = 0): Mesh {
  const n = m.n.slice();
  for (let j = 0; j < n.length; j += 3) if (n[j + 2] > 0.999) {
    const a = k * (m.p[j] - cx) / R, b = k * (m.p[j + 1] - cy) / R, l = Math.hypot(a, b, 1);
    n[j] = a / l; n[j + 1] = b / l; n[j + 2] = 1 / l;
  }
  return { ...m, n };
}

/** 色号 → 反照率（线性）。白墙在画面上是 #F9FAFB、曝光按它反算，所以照着色号直接填会偏淡一成；
 *  这里按同一条曲线反推回去：正对着屋里的一面，画出来就是图标上那个色号 */
const rgb = (hex: string): V3 => [1, 3, 5].map((k) => Math.min(1, toneInv(lin(parseInt(hex.slice(k, k + 2), 16))) / WHITE)) as V3;
const WHITE = toneInv(lin(250));
/** 上色：料子 fin，颜色 hex（跟图标里的色号一样写）；给了第二个颜色就从 y1（上）渐变到 y0（下） */
export function paint(m: Mesh, fin: number, hex: string, hex2 = hex, y1 = 1, y0 = 0): Mesh {
  const a = rgb(hex), b = rgb(hex2), c: number[] = [];
  for (let k = 1; k < m.p.length; k += 3) {
    const t = Math.max(0, Math.min(1, (y1 - m.p[k]) / (y1 - y0)));
    c.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, fin);
  }
  return { ...m, c };
}

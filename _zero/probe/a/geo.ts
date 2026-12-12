// v3.9 货架：几何体都在这儿现捏（不用 three 的 Lathe / Extrude / RoundedBox：首页跟货架共用一份 three，
// 用到的类越少，首页那份越不长）。单位是厘米，y 朝上，z 朝外（墙在 z = 0）。
// 所有棱都带圆角：车削轮廓的每个拐角是一段圆弧，盒子是圆角盒，丝带的截面是圆角矩形——硬棱的白盒子看着就是 5 毛。
import { BufferGeometry, Float32BufferAttribute } from 'three';

export type V2 = [number, number];
export type V3 = [number, number, number];

/** 一份网格数据（还没变成 BufferGeometry，方便合并、挪、转） */
export interface Mesh { p: number[]; n: number[]; i: number[]; t?: number[] }

export function geom(m: Mesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(m.p, 3));
  g.setAttribute('normal', new Float32BufferAttribute(m.n, 3));
  if (m.t) g.setAttribute('aT', new Float32BufferAttribute(m.t, 1));
  g.setIndex(m.i);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** 合并几份网格 */
export function merge(...ms: Mesh[]): Mesh {
  const out: Mesh = { p: [], n: [], i: [] };
  const withT = ms.some((m) => m.t);
  if (withT) out.t = [];
  for (const m of ms) {
    const base = out.p.length / 3;
    out.p.push(...m.p); out.n.push(...m.n);
    for (const k of m.i) out.i.push(k + base);
    if (out.t) { if (m.t) out.t.push(...m.t); else for (let k = 0; k < m.p.length / 3; k++) out.t.push(0); }
  }
  return out;
}

/** 变换：先缩放（可以不等比）、再绕 x、y、z 转（弧度），再挪 */
export function xform(m: Mesh, o: { s?: V3; rx?: number; ry?: number; rz?: number; t?: V3 }): Mesh {
  const s = o.s ?? [1, 1, 1], t = o.t ?? [0, 0, 0];
  const rot = (v: V3): V3 => {
    let [x, y, z] = v;
    if (o.rx) { const c = Math.cos(o.rx), sn = Math.sin(o.rx); [y, z] = [y * c - z * sn, y * sn + z * c]; }
    if (o.ry) { const c = Math.cos(o.ry), sn = Math.sin(o.ry); [x, z] = [x * c + z * sn, -x * sn + z * c]; }
    if (o.rz) { const c = Math.cos(o.rz), sn = Math.sin(o.rz); [x, y] = [x * c - y * sn, x * sn + y * c]; }
    return [x, y, z];
  };
  const p: number[] = [], n: number[] = [];
  for (let k = 0; k < m.p.length; k += 3) {
    const v = rot([m.p[k] * s[0], m.p[k + 1] * s[1], m.p[k + 2] * s[2]]);
    p.push(v[0] + t[0], v[1] + t[1], v[2] + t[2]);
    // 法线：不等比缩放要除以缩放
    let nn = rot([m.n[k] / s[0], m.n[k + 1] / s[1], m.n[k + 2] / s[2]]);
    const l = Math.hypot(...nn) || 1; nn = [nn[0] / l, nn[1] / l, nn[2] / l];
    n.push(...nn);
  }
  return { p, n, i: m.i.slice(), t: m.t?.slice() };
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
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const L = prof.length;
  // 轮廓上每个点的二维法线（指向外面：轮廓从轴下面往上、往外走的时候，外面是 (dy, -dx)）
  const n2: V2[] = prof.map((_, k) => {
    const a = prof[Math.max(0, k - 1)], b = prof[Math.min(L - 1, k + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    return [dy, -dx];
  });
  const cols = seg + 1;
  for (let k = 0; k < L; k++) {
    const v = k / (L - 1);
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      const f = rib ? rib(th, v) : 1;
      const r = prof[k][0] * f;
      p.push(r * c, prof[k][1], r * s);
      let nx = n2[k][0] * c, ny = n2[k][1], nz = n2[k][0] * s;
      if (rib && prof[k][0] > 1e-4) {
        // 棱：半径随角度变，法线往切向歪一点（数值求导）
        const e = 1e-3, f2 = rib(th + e, v);
        const dr = (prof[k][0] * (f2 - f)) / e;                     // dr/dθ
        const tx = -s * r + c * dr, tz = c * r + s * dr;             // 沿 θ 的切线
        const tl = Math.hypot(tx, tz) || 1;
        // 法线减去它在切线上的分量，再朝「切线的外法线」偏
        const ox = tz / tl, oz = -tx / tl;                          // 水平面里垂直于切线、朝外
        const h = Math.hypot(nx, nz);
        nx = ox * h; nz = oz * h;
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      n.push(nx / l, ny / l, nz / l);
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
  const p: number[] = [], n: number[] = [], i: number[] = [], tt: number[] = [];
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
    const t = k / steps, c = path(t), T = tanAt(t);
    const [u, v] = frame(t, T), [su, sv] = scale(t);
    for (let j = 0; j < S; j++) {
      const [x, y] = sec[j];
      p.push(c[0] + u[0] * x * su + v[0] * y * sv, c[1] + u[1] * x * su + v[1] * y * sv, c[2] + u[2] * x * su + v[2] * y * sv);
      // 法线：截面法线按缩放修正
      let nx = sn[j][0] / su, ny = sn[j][1] / sv; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const N: V3 = [u[0] * nx + v[0] * ny, u[1] * nx + v[1] * ny, u[2] * nx + v[2] * ny];
      const ln = Math.hypot(...N) || 1;
      n.push(N[0] / ln, N[1] / ln, N[2] / ln);
      tt.push(t);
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
        tt.push(t);
      }
    };
    const thick = Math.min(...sec.map((q) => Math.abs(q[1]))) * sv;
    ring(0.7, thick * 0.3);
    const tip = p.length / 3;
    p.push(c[0] + T[0] * thick * 0.6 * dir, c[1] + T[1] * thick * 0.6 * dir, c[2] + T[2] * thick * 0.6 * dir);
    n.push(T[0] * dir, T[1] * dir, T[2] * dir); tt.push(t);
    const prev = end ? steps * S : 0;
    for (let j = 0; j < S; j++) {
      const a = prev + j, b = prev + ((j + 1) % S), c2 = base + j, d = base + ((j + 1) % S);
      if (end) i.push(a, b, c2, b, d, c2, c2, d, tip); else i.push(a, c2, b, b, c2, d, c2, tip, d);
    }
  }
  return { p, n, i, t: tt };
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
  const frame = (t: number): [V3, V3] => { const a = a0 + (a1 - a0) * t; return [[Math.cos(a), Math.sin(a), 0], [0, 0, 1]]; };
  return sweep(path, frame, circle(r, tube), seg, undefined, !full);
}

/** 网格的包围盒 */
export function bounds(m: Mesh) {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < m.p.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], m.p[k + a]); hi[a] = Math.max(hi[a], m.p[k + a]); }
  return { lo, hi };
}

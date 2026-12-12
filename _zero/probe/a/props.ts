// v3.9 货架上的六样小物件（单子第 2 节那张表）。哑光白（没上釉的白瓷、石膏那种），每样最多一处朱红，铁屑是全场唯一的金属。
// 每样返回几块网格（各自一种材质），坐标：底落在 y = 0、左右按包围盒居中、前后以自己的中心为 0；摆到搁板上时再按 z0（离墙多远）推出去。
// 尺寸是厘米；一格 18 厘米宽（CELL）。高矮错落：两脚规最高（约 15.7），榨汁器最矮（约 4.3）。
import { type Mesh, type V3, bounds, circle, fillet, lathe, merge, rbox, rrect, sweep, torus, xform } from './geo';

export type Mat = 'clay' | 'red' | 'orange' | 'steel' | 'mirror' | 'paper' | 'glyph';
export interface Part { m: Mesh; mat: Mat }
export interface Prop { parts: Part[]; z0: number; h: number; w: number; d: number }
export type PropKind = 'juicer' | 'mirror' | 'compass' | 'frame' | 'house' | 'chip';

export { CELL, BOARD } from './dims';

const D2R = Math.PI / 180;

/** 把几块网格一起挪到「底在 0、左右居中、前后居中」 */
function settle(parts: Part[], z0: number): Prop {
  const all = merge(...parts.map((p) => p.m));
  const { lo, hi } = bounds(all);
  const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
  const out = parts.map((p) => ({ mat: p.mat, m: xform(p.m, { t: [-cx, -lo[1], -cz] }) }));
  return { parts: out, z0, h: hi[1] - lo[1], w: hi[0] - lo[0], d: hi[2] - lo[2] };
}

/** 01 工时榨汁机：手压榨汁器——一只浅碟（一边一个扁把手），中间一个带棱的锥，上面扣着半个橙子（朱红） */
function juicer(): Prop {
  const dish = lathe(fillet([
    [0, 0, 0], [2.5, 0, 0.16], [2.66, 0.32, 0.1], [3.05, 0.4, 0.22], [3.8, 1.5, 0.45], [3.92, 1.86, 0.14],
    [3.62, 1.86, 0.14], [2.95, 0.86, 0.55], [1.8, 0.66, 0.3], [0, 0.66, 0],
  ], 7), 96);
  // 锥：从碟底鼓起来、一圈十道棱，到顶收成一个圆尖
  const cone: [number, number][] = [[1.55, 0.66]];
  const N = 30;
  for (let k = 0; k <= N; k++) {
    const v = k / N;
    const y = 0.64 + v * 3.1;
    const r = 1.42 * Math.pow(1 - v, 0.7) * (1 + 0.12 * Math.sin(v * Math.PI));
    cone.push([Math.max(0, r), y]);
  }
  const rib = (th: number, v: number) => 1 - 0.17 * Math.pow(Math.abs(Math.sin(5 * th)), 0.7) * Math.pow(1 - v, 0.5);
  const ream = lathe(cone, 180, rib);
  // 把手：碟沿右边伸出去一块扁的圆头板
  const tab = xform(rbox(1.55, 0.34, 1.7, 0.16, 4), { t: [3.78, 1.7, 0] });
  // 半个橙子：切面朝下扣在锥上，顶上微微压扁，略歪一点
  const half: [number, number][] = [];
  for (let k = 0; k <= 22; k++) { const a = (k / 22) * Math.PI / 2; half.push([1.85 * Math.cos(a), 1.5 * Math.sin(a)]); }
  const orange = lathe(fillet([[0, 0, 0], [1.72, 0, 0.16], ...half.map(([r, y]) => [r, y, 0] as [number, number, number])], 5).filter((p, k, a) => k === 0 || Math.hypot(p[0] - a[k - 1][0], p[1] - a[k - 1][1]) > 1e-4), 96);
  const pith = torus(1.76, 0.085, 0, Math.PI * 2, 96, 10);
  const pithM = xform(pith, { rx: Math.PI / 2, t: [0, 0.07, 0] });
  const place = (m: Mesh) => xform(m, { rz: -0.24, rx: 0.1, t: [-0.12, 3.05, 0.05] });
  return settle([{ m: merge(dish, ream, tab, place(pithM)), mat: 'clay' }, { m: place(orange), mat: 'orange' }], 3.0);
}

/** 02 英寸照妖镜：一面带座的小圆镜，镜面一道斜光（镜面是很淡的天色，不是朱红） */
function mirror(): Prop {
  const base = xform(lathe(fillet([[0, 0, 0], [2.25, 0, 0.12], [2.3, 0.22, 0.12], [1.55, 0.62, 0.45], [0.32, 0.72, 0.2], [0, 0.72, 0]], 6), 80), { s: [1, 1, 0.62] });
  const stem = lathe(fillet([[0, 0.6, 0], [0.24, 0.6, 0.05], [0.2, 1.0, 0.3], [0.19, 3.5, 0.08], [0.3, 3.62, 0.08], [0.3, 3.9, 0.1], [0, 3.95, 0]], 4), 40);
  const R = 3.5, cy = 3.9 + R + 0.12;
  const ring = torus(R, 0.32, 0, Math.PI * 2, 160, 20);
  // 背板：一块圆饼（车削出来以后转成朝前）
  const back = xform(lathe(fillet([[0, -0.2, 0], [R + 0.05, -0.2, 0.12], [R + 0.05, 0.2, 0.12], [0, 0.2, 0]], 4), 120), { rx: Math.PI / 2, t: [0, 0, -0.18] });
  const face = xform(lathe([[0, 0], [R - 0.12, 0], [R - 0.12, 0.02], [0, 0.02]], 120), { rx: Math.PI / 2, t: [0, 0, 0.06] });
  const tilt = -7 * D2R;
  const head = (m: Mesh) => xform(m, { rx: tilt, t: [0, cy, 0] });
  return settle([
    { m: merge(base, stem, head(ring), head(back)), mat: 'clay' },
    { m: head(face), mat: 'mirror' },
  ], 1.55);
}

/** 03 角度算距离：一把张开的两脚规，两脚之间一小段弧（朱红）。顶上靠着墙，脚尖落在搁板上 */
function compass(): Prop {
  const L = 11.8, a = 16 * D2R;
  const top = L * Math.cos(a);
  const legProf = fillet([[0, 0, 0], [0.09, 0.3, 0.2], [0.27, L * 0.55, 1.5], [0.36, L - 0.4, 0.2], [0.42, L - 0.06, 0.1], [0, L, 0]], 5);
  const leg = lathe(legProf, 36);
  const legs = merge(
    xform(leg, { rz: a, t: [L * Math.sin(a), 0, 0] }),
    xform(leg, { rz: -a, t: [-L * Math.sin(a), 0, 0] }),
  );
  // 铰链：一块圆饼，轴朝前
  const hinge = xform(lathe(fillet([[0, -0.42, 0], [0.95, -0.42, 0.18], [0.95, 0.42, 0.18], [0, 0.42, 0]], 4), 64), { rx: Math.PI / 2, t: [0, top, 0] });
  // 手柄：铰链上面一根带圆头的小柱
  const grip = lathe(fillet([[0, top + 0.7, 0], [0.24, top + 0.7, 0.05], [0.32, top + 1.0, 0.3], [0.3, top + 1.9, 0.3], [0.36, top + 2.1, 0.12], [0, top + 2.25, 0]], 5), 40);
  // 弧：圆心在铰链上，半径 0.42 L，正好搭在两脚之间
  const Ra = 0.42 * L;
  const arc = torus(Ra, 0.15, -Math.PI / 2 - a, -Math.PI / 2 + a, 48, 12);
  const arcM = xform(arc, { t: [0, top, 0] });
  // 整把往墙那边靠 8°（顶上贴墙，脚尖离墙 2 厘米上下）
  const lean = (m: Mesh) => xform(m, { rx: -8 * D2R });
  return settle([{ m: lean(merge(legs, hinge, grip)), mat: 'clay' }, { m: lean(arcM), mat: 'red' }], 1.25);
}

/** 04 one：一幅靠墙的小画框，画心一道「一」（朱红） */
function frame(): Prop {
  const W = 7.4, H = 9.5, b = 0.86, dep = 1.0;
  const bars = merge(
    xform(rbox(W, b, dep, 0.22), { t: [0, H / 2 - b / 2, 0] }),
    xform(rbox(W, b, dep, 0.22), { t: [0, -H / 2 + b / 2, 0] }),
    xform(rbox(b, H, dep, 0.22), { t: [W / 2 - b / 2, 0, 0] }),
    xform(rbox(b, H, dep, 0.22), { t: [-W / 2 + b / 2, 0, 0] }),
    xform(rbox(W - 0.3, H - 0.3, 0.3, 0.08), { t: [0, 0, -dep / 2 + 0.12] }),
  );
  const mat = xform(rbox(W - 2 * b + 0.12, H - 2 * b + 0.12, 0.16, 0.04), { t: [0, 0, -0.12] });
  // 「一」：一笔，起笔重、行笔略细、收笔一顿；截面是压扁的椭圆，微微鼓出画面
  const len = 3.1;
  const stroke = sweep(
    (t) => [-len / 2 + t * len, 0.05 * Math.sin(Math.PI * t) - 0.04 * t, 0] as V3,
    () => [[0, 1, 0], [0, 0, 1]],
    circle(1, 18), 60,
    (t) => { const w = 0.25 * (1.05 - 0.22 * Math.sin(Math.PI * t) + 0.28 * Math.exp(-Math.pow((t - 0.93) / 0.07, 2))); return [w, 0.07]; },
  );
  const strokeM = xform(stroke, { t: [0, 0.15, -0.03] });
  // 底边落在原点，再绕底边往墙那边靠 10°（顶上贴墙）
  const tilt = (m: Mesh) => xform(xform(m, { t: [0, H / 2, 0] }), { rx: -10 * D2R });
  return settle([{ m: tilt(bars), mat: 'clay' }, { m: tilt(mat), mat: 'paper' }, { m: tilt(strokeM), mat: 'red' }], 1.55);
}

/** 三棱柱（房子山墙）：前后两片三角形 + 两片斜面，平的法线 */
function gable(w: number, h: number, d: number): Mesh {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const tri = (a: V3, b: V3, c: V3) => {
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nn: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...nn) || 1;
    const k = p.length / 3;
    for (const q of [a, b, c]) { p.push(...q); n.push(nn[0] / l, nn[1] / l, nn[2] / l); }
    i.push(k, k + 1, k + 2);
  };
  const z = d / 2;
  tri([-w / 2, 0, z], [w / 2, 0, z], [0, h, z]);
  tri([w / 2, 0, -z], [-w / 2, 0, -z], [0, h, -z]);
  tri([-w / 2, 0, -z], [-w / 2, 0, z], [0, h, z]); tri([-w / 2, 0, -z], [0, h, z], [0, h, -z]);
  tri([w / 2, 0, z], [w / 2, 0, -z], [0, h, -z]); tri([w / 2, 0, z], [0, h, -z], [0, h, z]);
  return { p, n, i };
}

/** 05 二房东算账：一间小房子（房门朱红），门口一摞硬币 */
function house(): Prop {
  const bw = 5.0, bh = 3.8, bd = 3.4, pitch = 38 * D2R;
  const body = xform(rbox(bw, bh, bd, 0.24), { t: [0, bh / 2, 0] });
  const rise = (bw / 2) * Math.tan(pitch);
  const gab = xform(gable(bw - 0.1, rise, bd - 0.1), { t: [0, bh - 0.02, 0] });
  // 屋顶：两块带圆角的板，屋檐两边各挑出去一点，前后也出一点
  const slabL = (bw / 2 + 0.55) / Math.cos(pitch), th = 0.42;
  const slab = rbox(slabL, th, bd + 0.7, 0.14);
  const ridgeY = bh + rise + th / 2 / Math.cos(pitch) - 0.05;
  const roof = merge(
    xform(slab, { rz: pitch, t: [-(slabL / 2) * Math.cos(pitch) + 0.02, ridgeY - (slabL / 2) * Math.sin(pitch), 0] }),
    xform(slab, { rz: -pitch, t: [(slabL / 2) * Math.cos(pitch) - 0.02, ridgeY - (slabL / 2) * Math.sin(pitch), 0] }),
  );
  const door = xform(rbox(1.15, 1.95, 0.22, 0.08), { t: [-0.85, 0.98, bd / 2 + 0.02] });
  // 硬币：五枚一摞，摞得不太齐
  const coin = lathe(fillet([[0, 0, 0], [1.0, 0, 0.07], [1.0, 0.3, 0.07], [0, 0.3, 0]], 3), 48);
  const jit = [[0, 0], [0.06, -0.04], [-0.05, 0.05], [0.07, 0.03], [-0.03, -0.06]];
  const coins = merge(...jit.map(([dx, dz], k) => xform(coin, { rx: (k % 2 ? 1 : -1) * 0.02, t: [bw / 2 + 1.4 + dx, k * 0.31, 0.45 + dz] })));
  return settle([{ m: merge(body, gab, roof, coins), mat: 'clay' }, { m: door, mat: 'red' }], 2.05);
}

/** 06 铁屑江湖：一卷刚切下来的螺旋铁屑（全场唯一的金属），越往上卷得越紧，卷尖往外翘、一点回火的蓝紫 */
function chip(): Prop {
  const turns = 2.75;
  const sm = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const path = (t: number): V3 => {
    const th = Math.PI * 2 * turns * t + 0.5;
    const R = 3.0 - 1.45 * t + 0.16 * Math.sin(t * 11) + 0.55 * Math.pow(sm((t - 0.88) / 0.12), 2);
    const y = 0.62 + 8.0 * t + 0.32 * Math.sin(t * 6.5) + 0.3 * sm((t - 0.88) / 0.12);
    return [Math.cos(th) * R + y * 0.08, y, Math.sin(th) * R];
  };
  const frame = (t: number, T: V3): [V3, V3] => {
    const c = path(t);
    const ax = c[1] * 0.08;
    let nx = c[0] - ax, ny = 0, nz = c[2];
    const dt = nx * T[0] + ny * T[1] + nz * T[2];
    nx -= dt * T[0]; ny -= dt * T[1]; nz -= dt * T[2];
    let l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let bx = T[1] * nz - T[2] * ny, by = T[2] * nx - T[0] * nz, bz = T[0] * ny - T[1] * nx;
    l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    const ph = 0.55 + 0.75 * Math.sin(Math.PI * 2 * 1.25 * t + 0.3);   // 屑带拧着走
    const c1 = Math.cos(ph), s1 = Math.sin(ph);
    const u: V3 = [bx * c1 + nx * s1, by * c1 + ny * s1, bz * c1 + nz * s1];
    const v: V3 = [-bx * s1 + nx * c1, -by * s1 + ny * c1, -bz * s1 + nz * c1];
    return [u, v];
  };
  const ribbon = sweep(path, frame, rrect(1.2, 0.1, 0.045, 3), 280, (t) => [0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 1.02)), 1]);
  return settle([{ m: ribbon, mat: 'steel' }], 3.0);
}

/** 以后新上的货没捏物件的：一只白盒子，正面印它的 glyph（墨色大字，贴图在 shelf.ts 里现画） */
export function glyphBox(): Prop {
  const s = 5.6;
  const box = xform(rbox(s, s, s, 0.4), { t: [0, s / 2, 0] });
  // 正面一块薄片放字（贴着盒子正面、略往外一点，免得跟盒面打架）
  const p = [-s / 2 + 0.5, 0.5, s / 2 + 0.012, s / 2 - 0.5, 0.5, s / 2 + 0.012, s / 2 - 0.5, s - 0.5, s / 2 + 0.012, -s / 2 + 0.5, s - 0.5, s / 2 + 0.012];
  const decal: Mesh = { p, n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], i: [0, 1, 2, 0, 2, 3] };
  return settle([{ m: box, mat: 'clay' }, { m: decal, mat: 'glyph' }], 3.2);
}

export const PROPS: Record<PropKind, () => Prop> = { juicer, mirror, compass, frame, house, chip };

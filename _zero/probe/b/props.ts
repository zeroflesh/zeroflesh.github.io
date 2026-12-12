// v4.0「立体孪生」（施工单 383，Song 12-12 选的 A）：货架上每样东西就是它手机图标的立体版——一块跟主屏图标同形的厚方块立在搁板上，
// 形状、颜色、每样东西的位置照真图标量，只多出厚度、倒角和料子（纸像纸、木像木、面板像烤漆）。
//   one、二房东算账、铁屑江湖：底稿是它们真的图标文件（量法写在各自那一段）。
//   工时榨汁机、英寸照妖镜、角度算距离：原来没图标，从 v3.9 那三件白瓷摆件做成图标（白瓷加一点红，圆角方块底）；
//   gongshi 仓库里的图标就是拿这里的模型出的图（_zero/scripts/icons/icons.mjs），两边一个样。
// 坐标（厘米）：方块正面的中心是原点，x 往右、y 往上、z 朝外，正面在 z = 0。摆上搁板的姿势（转多少、离墙多远）在 pose()。
import { type Mesh, type V3, bend, both, bounds, circle, crown, detail, disc, fillet, lathe, merge, paint, poly, rect, slab, squircle, sweep, torus, xform } from './geo';

/** 料子（顶点颜色的第四个数，着色器按它挑）：素瓷、釉瓷、橙皮、珐琅、烤漆、纸、叶子、墨、木、镜面、果肉 */
export const FIN = { clay: 0, glaze: 1, peel: 2, enamel: 3, lacquer: 4, paper: 5, leaf: 6, ink: 7, wood: 8, glass: 9, flesh: 10 } as const;

/** m：网格；ry：往哪边转；x0、z0：摆在格子中线偏多少、离墙多远；h：多高（抬起来按它的 8%） */
export interface Prop { m: Mesh; ry: number; x0: number; z0: number; h: number; tex?: 'wood' | 'glyph' }
export type PropKind = 'juicer' | 'mirror' | 'compass' | 'one' | 'house' | 'book';

export { CELL, BOARD } from './dims';

/** 方块：边长、厚、棱上的圆角 */
export const T = 10, D = 2, EDGE = 0.4;
const D2R = Math.PI / 180;
const RED = '#E8472B';
/** 白瓷：比白墙暗一点点，釉上那几道反光才亮得出来 */
const WHITE = '#F8F9FA';

/** 底板：跟 iPhone 图标一个形状的厚方块 */
const tile = (fin: number, top: string, bot = top) => crown(paint(slab(squircle(T * detail.bleed), -D, 0, EDGE, 6), fin, top, bot, T / 2, -T / 2), fin === FIN.wood ? 0 : 0.07, T / 2);
const at = (m: Mesh, x: number, y: number, z = 0, rz = 0) => xform(m, { rz, t: [x, y, z] });

/** 摆上搁板：都朝同一边转 14°（看得见侧面的厚度，正面的构图还在），左右居中——x0 是转完以后要往左挪多少。
 *  ms 从前往后排：前面的先画，被盖住的底板就不白算 */
function pose(ms: Mesh[], tex?: Prop['tex']): Prop {
  const m = merge(...ms), ry = -14 * D2R, { lo, hi } = bounds(xform(m, { ry }));
  return { m, ry, x0: -(lo[0] + hi[0]) / 2, z0: 2.9, h: T, tex };
}

// ———————————————— 有图标的三个：照真图标 ————————————————

/** 04 one：照 qianye 仓库 ios 的 icon-1024.png（1024 格）——木桌面、一张转了 4° 的白纸（640×720，圆角 30，纸心 502,506）、
 *  一道深字两道灰字、五条横线、右下角一片落叶（叶柄在 562,861、叶尖在 822,655） */
function one(): Prop {
  const u = T / 1024;
  const wood = tile(FIN.wood, '#F0DDBC', '#E1C99E');
  // 纸：坐标是转正以后的（原点纸心），右上角翘起来一点
  const curl = (x: number, y: number) => { const k = Math.max(0, (x / (320 * u)) * 0.62 + (y / (360 * u)) * 0.78 - 0.8) / 0.6; return 0.5 * k * k; };
  const sheet = paint(bend(slab(rect(640 * u, 720 * u, 30 * u, 5, 14), 0.14, 0.22, 0.03, 2, 14), curl), FIN.paper, '#FBF8F1');
  const bar = (x0: number, x1: number, y: number, h: number, hex: string, r?: number) =>
    paint(at(slab(rect((x1 - x0) * u, h * u, r), 0.2, 0.2 + (r === undefined ? 0.06 : 0.03), 0.015, 2), ((x0 + x1) / 2 - 502) * u, (506 - y) * u), FIN.ink, hex);
  const paper = xform(merge(
    bar(241, 515, 313, 34, '#4A3F36'), bar(241, 624, 447.5, 24, '#968A7C'), bar(241, 563, 547.5, 24, '#968A7C'),
    ...[397, 497, 597, 697, 797].map((y) => bar(242, 762, y, 6, '#E2D6C4', 0)),
    sheet,
  ), { rz: -4 * D2R, t: [(502 - 512) * u, (512 - 506) * u, 0] });
  return pose([leaf(u), paper, wood], 'wood');
}

/** 落叶：自己的坐标（从叶柄那头到叶尖 0..1、离中脉多远），两半各斜一点（中脉是谷），叶尖、叶柄翘起来 */
function leaf(u: number): Mesh {
  const L = 331.1 * u, a = 38.25 * D2R, B: [number, number] = [(561.5 - 512) * u, (512 - 860.5) * u];
  const half = (s: number) => { const k = Math.max(0, Math.min(1, s)); return L * k * (1 - k) * (0.806 + 0.14 * k - 0.4 * k * k); };
  const spine = (s: number) => 0.29 + 0.5 * Math.pow((s - 0.4) / 0.6, 2);
  const P = (s: number, v: number): V3 => {     // v：−1..1，占半边宽的几成
    const o = v * half(s), x = s * L;
    const z = spine(s) + 0.34 * Math.abs(o) + 0.05 * v * v * Math.sin(s * 8 + (v > 0 ? 0.6 : 2.4));
    return [B[0] + x * Math.cos(a) - o * Math.sin(a), B[1] + x * Math.sin(a) + o * Math.cos(a), z];
  };
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const NU = 26, NV = 5;
  for (const side of [1, -1]) {
    const b = p.length / 3;
    for (let j = 0; j <= NU; j++) for (let k = 0; k <= NV; k++) {
      const s = j / NU, v = side * (k / NV), q = P(s, v);
      const s0 = Math.max(0.02, Math.min(0.97, s)), v0 = side * Math.max(0.02, k / NV - 0.01);
      const A = P(s0, v0), E = P(s0 + 0.01, v0), F = P(s0, v0 + 0.02 * side);
      const e: V3 = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], f: V3 = [F[0] - A[0], F[1] - A[1], F[2] - A[2]];
      let nn: V3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = (Math.hypot(...nn) || 1) * (nn[2] < 0 ? -1 : 1); nn = [nn[0] / l, nn[1] / l, nn[2] / l];
      p.push(...q); n.push(...nn);
    }
    for (let j = 0; j < NU; j++) for (let k = 0; k < NV; k++) {
      const c = b + j * (NV + 1) + k, d = c + NV + 1;
      if (side > 0) i.push(c, d, c + 1, c + 1, d, d + 1); else i.push(c, c + 1, d, c + 1, d + 1, d);
    }
  }
  const blade = paint({ p, n, i }, FIN.leaf, '#CE4A10');
  // 叶脉：一条主脉（带叶柄）、三对侧脉，贴着叶面走，不出叶子的边
  const vein = (s0: number, v0: number, s1: number, o1: number, r0: number, r1: number, steps: number, hex: string) => {
    const on = (t: number): V3 => {
      const s = s0 + (s1 - s0) * t, o = (v0 + (o1 - v0) * t) * L, h = half(s);
      const q = P(s, h > 1e-4 ? Math.max(-1, Math.min(1, o / h)) : 0);
      return [q[0], q[1], q[2] + 0.018];
    };
    const side: V3 = [-Math.sin(a + Math.atan2(o1 - v0, s1 - s0)), Math.cos(a + Math.atan2(o1 - v0, s1 - s0)), 0];
    return paint(sweep(on, () => [side, [0, 0, 1]], circle(1, 8), steps, (t) => { const r = r0 + (r1 - r0) * t; return [r, r * 0.7]; }), FIN.ink, hex);
  };
  const vs = [vein(-0.126, 0, 0.93, 0, 0.046, 0.026, 24, '#F5AA78')];
  for (const s0 of [0.301, 0.501, 0.701]) for (const d of [1, -1]) {
    let k = 1; while (k > 0.2 && Math.abs(0.128 * k * L) > 0.86 * half(s0 + 0.147 * k)) k -= 0.02;
    vs.push(vein(s0, 0, s0 + 0.147 * k, d * 0.128 * k, 0.03, 0.018, 8, '#EC8C5A'));
  }
  return merge(...vs, both(blade));
}

/** 05 二房东算账：照 baozuseng/icon.svg（64 格）——粉色渐变底、一座白房子（描边 0.8 算进轮廓）、中间一枚硬币、币上一道竖 */
function house(): Prop {
  const u = T / 64;
  const P = (x: number, y: number, r: number): [number, number, number] => [(x - 32) * u, (32 - y) * u, r * u];
  const wall = poly([P(50.8, 52.8, 2.8), P(50.8, 30.641, 0.8), P(32, 13.93, 0.8), P(13.2, 30.641, 0.8), P(13.2, 52.8, 2.8)], 6);
  return pose([
    paint(at(slab(rect(2.4 * u, 9.4 * u), 1.2, 1.44, 0.07, 4), 0, -6 * u), FIN.glaze, '#FFFFFF'),
    crown(paint(at(slab(disc(6.5 * u), 0.9, 1.3, 0.1, 5), 0, -6 * u), FIN.enamel, '#EA3C8C'), 0.1, 1, 0, -6 * u),
    crown(paint(slab(wall, 0, 1.05, 0.26, 6), FIN.glaze, '#FFFFFF'), 0.07, 3),
    tile(FIN.enamel, '#FF82C2', '#ED3C8E'),
  ]);
}

/** 06 铁屑江湖：照 tiexie/apple-touch-icon.png（32 格）——米色底、一本深蓝封皮的线装书（封皮像烤漆）、左边米色书签里一方红印、右边四个圆点。
 *  从侧面看得见夹在中间的书页 */
function book(): Prop {
  const u = T / 32;
  const X = (x: number) => (x - 16) * u, Y = (y: number) => (16 - y) * u;
  return pose([
    crown(paint(at(slab(rect(4 * u, 4 * u, 0.5 * u, 4), 0.94, 1.14, 0.06, 4), X(12), Y(18.4)), FIN.enamel, '#BB2D1F'), 0.1, 0.6, X(12), Y(18.4)),
    ...[9, 13.67, 18.33, 23].map((y) => paint(at(slab(disc(1.15 * u, 28), 0.86, 1.08, 0.17, 5), X(22), Y(y)), FIN.glaze, '#F4E9CF')),
    paint(at(slab(rect(6 * u, 14 * u, 0.4 * u, 3), 0.86, 0.985, 0.03, 3), X(12), Y(15)), FIN.paper, '#F8F0DA'),
    crown(paint(slab(rect(20 * u, 22 * u, 2 * u), 0.56, 0.92, 0.12, 5), FIN.lacquer, '#102445'), 0.09, 3.2),
    paint(slab(rect(20 * u - 0.2, 22 * u - 0.2, 2 * u - 0.1), 0, 0.6, 0.02, 1), FIN.paper, '#F1E9D6'),
    tile(FIN.enamel, '#E9DFC7', '#F5EED6'),
  ]);
}

// ———————————————— 没图标的三个：v3.9 那三件白瓷摆件 → 图标 ————————————————
// 同一个视角、同样的白瓷加一点红。摆件原来是一整件圆的，贴上方块的时候前后压扁成高浮雕（影子照真的落在方块上）。

export const PLATE = { top: '#F7F4EF', bot: '#DFD9D1' };
const plate = () => tile(FIN.glaze, PLATE.top, PLATE.bot);
/** 浮雕：先转到要看的那一面，再前后压扁（正面看一模一样，只是没那么厚）。法线用没压扁的：明暗还是圆的，不发平 */
function relief(m: Mesh, rx: number, k: number, t: V3, s = 1): Mesh {
  const a = xform(m, { rx });
  return { ...xform(a, { s: [s, s, k * s], t }), n: a.n };
}

/** 01 工时榨汁机：手压榨汁器——一只浅碟（左边一个嘴、右边一只耳朵），中间一个带棱的锥，半个橙子往后仰着扣在锥上，看得见切开的那一面 */
function juicer(): Prop {
  // 碟的左边捏出一个倒汁的嘴
  const lip = (th: number, v: number) => 1 + 0.17 * Math.exp(-Math.pow((Math.PI - Math.abs(Math.PI - th)  - Math.PI) / 0.26, 2)) * Math.max(0, Math.min(1, (v - 0.42) / 0.2)) * Math.max(0, Math.min(1, (0.86 - v) / 0.1));
  const dish = lathe(fillet([
    [0, 0, 0], [1.9, 0, 0.16], [2.05, 0.26, 0.12], [2.4, 0.4, 0.2], [3.2, 1.36, 0.5], [3.3, 1.78, 0.13],
    [3.0, 1.78, 0.13], [2.3, 0.9, 0.5], [1.4, 0.65, 0.3], [0, 0.65, 0],
  ], 4), 80, lip);
  const cone: [number, number][] = [[1.72, 0.6]];
  for (let k = 0; k <= 16; k++) { const v = k / 16; cone.push([Math.max(0, 1.62 * Math.pow(1 - v, 0.6) * (1 + 0.08 * Math.sin(v * Math.PI))), 0.62 + v * 3.5]); }
  const ream = lathe(cone, 100, (th, v) => 1 - 0.2 * Math.pow(Math.abs(Math.sin(5 * th)), 0.8) * Math.pow(1 - v, 0.4));
  const ear = xform(slab(rect(1.5, 1.5, 0.74), -0.17, 0.17, 0.16, 5), { rx: -Math.PI / 2, t: [3.5, 1.6, 0] });
  // 半个橙子：皮（球面）+ 切开的面（一圈白瓤、九瓣果肉）。切面朝 +z 做好，再仰过去
  const R = 2.35, prof: [number, number, number][] = [[0, 0, 0], [R - 0.1, 0, 0.12]];
  for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI / 2; prof.push([R * Math.cos(a), R * 0.94 * Math.sin(a), 0]); }
  const skin = xform(lathe(fillet(prof, 5).filter((q, k, a) => k === 0 || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 1e-4), 80), { rx: -Math.PI / 2 });
  const pith = slab(disc(R - 0.2, 72), 0, 0.05, 0.04, 3);
  const K = 9, w = Math.PI / K, r = R - 0.37, wedge = slab(poly([[0.22, 0, 0.06], [r * Math.cos(w * 0.86), -r * Math.sin(w * 0.86), 0.16], [r, 0, 0.8], [r * Math.cos(w * 0.86), r * Math.sin(w * 0.86), 0.16]], 5), 0.03, 0.12, 0.05, 3);
  const cut = merge(...Array.from({ length: K }, (_, k) => paint(xform(wedge, { rz: (k + 0.25) * 2 * w }), FIN.flesh, '#FF5C30')), paint(pith, FIN.flesh, '#FFEFE6'), paint(skin, FIN.peel, RED));
  const half = xform(xform(cut, { rx: TIP }), { rz: -0.12, t: [-0.04, 3.95, 1.9] });
  return pose([relief(merge(half, paint(merge(ream, dish, ear), FIN.glaze, WHITE)), 0.24, 0.16, [-0.14, -2.95, 0.66], 1.02), plate()]);
}
/** 橙子仰多少（0：切面正对着人；90°：切面朝下） */
const TIP = 50 * D2R;

/** 02 英寸照妖镜：一面带座的小圆镜。镜面上那两道反光是朱红的，正好是英寸的符号 ″ */
function mirror(): Prop {
  const R = 2.72, cy = 0.92;
  const ring = torus(R, 0.34, 0, Math.PI * 2, 112, 18);
  const back = xform(lathe(fillet([[0, -0.2, 0], [R, -0.2, 0.1], [R, 0.1, 0.1], [0, 0.1, 0]], 3), 80), { rx: Math.PI / 2 });
  // 底座：一块扁扁的圆饼，上面微微鼓
  const foot0: [number, number][] = [[0, 0]];
  for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + (k / 8) * Math.PI / 2; foot0.push([1.82 + 0.14 * Math.cos(a), 0.16 + 0.16 * Math.sin(a)]); }
  for (let k = 1; k <= 24; k++) { const a = (k / 24) * Math.PI / 2; foot0.push([1.96 * Math.pow(Math.cos(a), 0.86), 0.16 + 0.34 * Math.sin(a)]); }
  const foot = xform(lathe(foot0, 80), { rx: 0.22, t: [0, cy - R - 1.68, 0] });
  const stem = lathe(fillet([[0, -0.3, 0], [0.8, -0.3, 0.05], [0.25, 0.2, 0.3], [0.25, 1.5, 0.05], [0, 1.5, 0]], 8), 36);
  const clay = merge(relief(at(merge(ring, back), 0, cy), 0, 0.9, [0, 0, 0.35]), relief(merge(foot, at(stem, 0, cy - R - 1.32)), 0, 0.34, [0, 0, 0.5]));
  const face = at(slab(disc(R - 0.14, 80), 0.05, 0.16, 0.01, 1), 0, cy);
  const glint = (x: number, y: number, l: number) => paint(at(slab(rect(0.42, l), 0.1, 0.34, 0.1, 5), x, cy + y, 0, -0.42), FIN.enamel, RED);
  return pose([
    at(merge(glint(-0.5, 0.3, 2.1), glint(0.5, 0.3, 2.1)), 0, 0, 0.3),
    at(paint(face, FIN.glass, '#C3D3E0', '#EDF3F7', cy + R, cy - R), 0, 0, 0.3),
    paint(clay, FIN.glaze, WHITE),
    plate(),
  ]);
}

/** 03 角度算距离：一把张开的两脚规，两脚之间一段弧（朱红） */
function compass(): Prop {
  const L = 6.5, a = 22 * D2R, top = 2.25;
  const leg = lathe(fillet([[0, 0, 0], [0.09, 0.18, 0.06], [0.36, 1.5, 0.8], [0.42, L * 0.6, 1.2], [0.46, L - 0.3, 0.2], [0.46, L, 0.05], [0, L, 0]], 5), 32);
  const legs = merge(...[1, -1].map((s) => xform(leg, { rz: s * a, t: [s * L * Math.sin(a), top - L * Math.cos(a), 0] })));
  const hinge = xform(lathe(fillet([[0, -0.5, 0], [0.92, -0.5, 0.16], [0.92, 0.5, 0.16], [0, 0.5, 0]], 5), 56), { rx: Math.PI / 2, t: [0, top, 0] });
  const pin = xform(lathe(fillet([[0, 0.45, 0], [0.36, 0.45, 0.04], [0.36, 0.64, 0.08], [0, 0.64, 0]], 4), 32), { rx: Math.PI / 2, t: [0, top, 0] });
  const grip = at(lathe(fillet([[0, 0.7, 0], [0.34, 0.7, 0.04], [0.3, 0.98, 0.2], [0.36, 1.2, 0.16], [0.36, 1.86, 0.16], [0, 1.9, 0]], 5), 32), 0, top);
  const arc = xform(torus(0.62 * L, 0.23, -Math.PI / 2 - a, -Math.PI / 2 + a, 36, 14), { t: [0, top, 0.02] });
  return pose([
    relief(merge(paint(merge(pin, hinge, legs, grip), FIN.glaze, WHITE), paint(arc, FIN.enamel, RED)), 0, 0.9, [0, 0, 0.45]),
    plate(),
  ]);
}

/** 以后新上的货还没做图标的：一块白瓷方块，正面印它的 glyph（墨色大字，贴图在 shelf.ts 里现画） */
export function glyphTile(): Prop { return pose([plate()], 'glyph'); }

export const PROPS: Record<PropKind, () => Prop> = { juicer, mirror, compass, one, house, book };

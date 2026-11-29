// 星尘字的「场记」（v3.3）：每帧定好每一份字放在 3D 里哪、聚到哪了、什么颜色，写进 ./stardust.ts。
//   - 第二到第六幕的栏目名：摆在那一幕造出来的东西旁边（不压住它、不压门、不压别的造物、不出屏、不进水里），
//     位置在那一幕的展示位置（restP）上量一次、按那样东西的远近放进 3D（之后镜头怎么动，字跟着有透视、有视差）。
//     从这一段约 50% 开始聚，到展示位置时聚好；倒着滑就散回它来的地方。
//   - 那句话：门上飞上天的石头变成的星，其中一部分聚成它，停在地平线上空（位置照页面排版那块天，放到星的那个远处）。
//   - 天上五个名字：摆法、避让照 v3.2（home.ts 每帧在屏幕上挑好位置），这里按那样造物的远近放进 3D，从各自那样造物身上聚出来。
//     退路 B（矮的手机竖屏、手机横着）：点「目录」画面压暗，五个名字竖着一列，也用星尘聚，排在天上同一个深度上。
//   - 首屏 wordmark：不飞、不聚；跟门一样早就在暗里（比墨蓝再暗一点的一块），门后的光升起来才把它照出来。
// v3.7 光书（Song 11-28 23:55 选 B）：中文那份（栏目名、天上五个名字、那句话、首屏 wordmark、「进去」）是楷书，一颗彗星照笔顺写出来。
//   写到哪是 P 的函数（tune.ts 的 KAISHU）：停在展示位置时一定写完，往回滑倒着擦掉；不另起计时器。笔头（stardust 的 comet）每帧在这里算：
//   从那一幕的造物身上飞出来，落到第一笔的起笔处，照中线一笔一划走，提笔的时候在空中挪过去。英文照旧是星尘聚的。
//   「进去」（g2–g6，单子第 5 节）：名字正下方的落款，跟名字同一个色、同样的光晕（每帧一起定），中文是楷书（名字写完那一刻淡进来）。
//   「开天」（第 7 节）：天上五个名字、那句话用靛蓝的浅调（同色不同调），千手院带一点点金。
import { Matrix3, PerspectiveCamera, Vector3 } from 'three';
import { KAI_FLY, type Stardust, type Lang, type ItemRt, type KaiGlyph } from './stardust';
import { REST_PS, ACT_HEX, DUST, KAISHU, KAITIAN, hexToUnit, kaiOf } from './tune';
import { qMat, ss, mix, cl, WHALE_L, RING_R, ORBITS, type State, type V3 } from './timeline';
import { H as DH, W as DW, Z_FRONT } from './layout';

export interface Box { x: number; y: number; w: number; h: number }
interface Circle { x: number; y: number; r: number }
interface Placed { anchor: Vector3; right: Vector3; up: Vector3; norm: Vector3; px: number; depth: number }

const ACT_IDS = ['a2', 'a3', 'a4', 'a5', 'a6'];
const GO_IDS = ['g2', 'g3', 'g4', 'g5', 'g6'];
const SKY_IDS = ['s0', 's1', 's2', 's3', 's4'];
const HEX = [ACT_HEX.sun, ACT_HEX.ring, ACT_HEX.life, ACT_HEX.fire, ACT_HEX.law];

export function createWords(o: {
  dust: Stardust;
  /** 镜头摆到进度 P 的展示样子（不带漂移、视差），返回那一刻的状态（dClock：往后多少秒的样子，看转着的东西会走到哪） */
  poseCam: (P: number, cam: PerspectiveCamera, dClock?: number) => State;
  size: () => { w: number; h: number };
  reduced: boolean;
  textDpr: () => number;
  /** 第七幕：天上这一点被星云照成什么颜色（显示空间） */
  nebTint: (p: V3) => [number, number, number];
}) {
  const D = o.dust;
  const pcam = new PerspectiveCamera(33, 1, 1, 6000);
  const v = new Vector3(), v2 = new Vector3(), v3 = new Vector3();
  const m3 = new Matrix3();
  let lang = 0, langGoal = 0;            // 0 英文 → 1 中文
  let langT0 = -1, langFrom = 0;
  const placed = new Map<string, Placed>();
  let hideAll = false;                   // 验收用：整页的星尘字先藏起来（量「开天」那句话的倒影：有字、没字各拍一张比亮度）
  const pdebug = new Map<string, unknown>();   // 验收看：每个栏目名在它那一幕的展示位置上挑在了哪、扣了多少分
  const f = new Map<string, number>();    // 显示出来的「聚到哪了」（按真实时间稍微追一下，倒着滑就倒放）
  const kf = new Map<string, number>();   // v3.7 光书：中文那份写到哪了 × 看不看得见（照 P 算，不追）
  let obst = { top: 60, ticks: null as Box | null, bottom: 40 };
  let wmRects: { a: Box; b: Box } | null = null;
  let mottoRect: { box: Box; lines: number } | null = null;
  let mottoPx = 24, wmPx = { a: 26, b: 12 }, skyPx = 18, listPx = 19;
  let pass = false, passK = -1;
  let diving = 0, divingOn = false;
  let skyBoxes: (Box | null)[] = [null, null, null, null, null];
  let skyOn = false;
  let listRows: (Box | null)[] = [null, null, null, null, null];
  let listOpen = false, listK = 0;
  let snapNext = false;
  let dirty = true;
  let fast = false;                      // v3.5：自己走的时候几乎不追（DUST.smoothGlide）
  const goHot = [0, 0, 0, 0, 0], goHotGoal = [0, 0, 0, 0, 0];   // v3.7「进去」：指着、按着的那个亮一档
  const kaiFull = { on: false };         // 验收用：光书一律摆成写完的样子（量「一笔不少」：跟停稳以后的比）
  let mottoW = -1, rainT0 = -1;          // v3.7 天雨粟：那句话（中文光书）往前写完的那一刻，天上落一阵很淡的光点，一秒内收掉

  // —— 小工具：投影、按远近放回 3D ——
  function proj(cam: PerspectiveCamera, p: V3 | Vector3) {
    const { w, h } = o.size();
    if (Array.isArray(p)) v.set(p[0], p[1], p[2]); else v.copy(p);
    v.project(cam);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, front: v.z < 1 && v.z > -1 };
  }
  function depthOf(cam: PerspectiveCamera, p: V3) {
    v2.setFromMatrixColumn(cam.matrixWorld, 2);   // 朝后
    return -((p[0] - cam.position.x) * v2.x + (p[1] - cam.position.y) * v2.y + (p[2] - cam.position.z) * v2.z);
  }
  /** 屏幕上 (sx, sy) 那一点、离镜头 d 远（沿镜头朝向量）的世界坐标 */
  function unproject(cam: PerspectiveCamera, sx: number, sy: number, d: number, out: Vector3) {
    const { w, h } = o.size();
    const nx = (sx / w) * 2 - 1, ny = 1 - (sy / h) * 2;
    const a = v.set(nx, ny, -1).unproject(cam).clone();
    const b = v.set(nx, ny, 1).unproject(cam);
    const dir = b.sub(a).normalize();
    v3.setFromMatrixColumn(cam.matrixWorld, 2).multiplyScalar(-1);   // 朝前
    const a0 = a.clone().sub(cam.position).dot(v3);
    const t = (d - a0) / Math.max(1e-6, dir.dot(v3));
    return out.copy(a).addScaledVector(dir, t);
  }
  /** 镜头在 d 远处，一个 CSS 像素是多少世界单位 */
  const wpp = (cam: PerspectiveCamera, d: number) => (2 * d * Math.tan((cam.fov * Math.PI) / 360)) / o.size().h;
  function basis(cam: PerspectiveCamera, d: number, px: number, p: Placed) {
    const s = wpp(cam, d) * px;
    p.right.setFromMatrixColumn(cam.matrixWorld, 0).normalize().multiplyScalar(s);
    p.up.setFromMatrixColumn(cam.matrixWorld, 1).normalize().multiplyScalar(s);
    p.norm.setFromMatrixColumn(cam.matrixWorld, 2).normalize();
    p.px = px; p.depth = d;
  }
  const newPlaced = (): Placed => ({ anchor: new Vector3(), right: new Vector3(), up: new Vector3(), norm: new Vector3(), px: 1, depth: 1 });

  // —— 字号（CSS 像素）——
  function actPx() {
    const { w, h } = o.size();
    const phone = w < 600 && w < h;
    if (phone) return DUST.actPxPhone;
    return Math.max(DUST.actPx[0], Math.min(DUST.actPx[1], w * DUST.actPx[2]));
  }
  /** v3.7「进去」的字号：名字的 0.4 倍（手机上不小于 9.5 像素） */
  const goPx = () => Math.max(9.5, actPx() * 0.4);

  // —— 造物在屏幕上的样子（第 k 样：0 日 1 环 2 鲸 3 器 4 轨道），用一串小圆表示（量「压没压」）——
  function bodyCircles(cam: PerspectiveCamera, s: State, k: number): Circle[] {
    const out: Circle[] = [];
    const rOf = (c: V3, rw: number) => {
      const a = proj(cam, c);
      v2.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(rw);
      const b = proj(cam, [c[0] + v2.x, c[1] + v2.y, c[2] + v2.z]);
      return { a, r: Math.hypot(b.x - a.x, b.y - a.y) };
    };
    if (k === 0 && s.sun.vis > 0.05) { const { a, r } = rOf(s.sun.c, 46 * s.sun.scale * 1.4); out.push({ x: a.x, y: a.y, r }); }
    if (k === 3 && s.arm.vis > 0.05) { const { a, r } = rOf(s.arm.c, 66 * s.arm.scale * 1.12); out.push({ x: a.x, y: a.y, r }); }
    if (k === 1 && s.ring.vis > 0.05) {
      const band = rOf(s.ring.c, 30 * s.ring.scale).r;
      const R = qMat(s.ring.rot);
      for (let i = 0; i < 28; i++) {
        const t = (i / 28) * Math.PI * 2, rr = RING_R * s.ring.scale;
        const lx = rr * Math.cos(t), lz = rr * Math.sin(t);
        const p = proj(cam, [s.ring.c[0] + R[0] * lx + R[6] * lz, s.ring.c[1] + R[1] * lx + R[7] * lz, s.ring.c[2] + R[2] * lx + R[8] * lz]);
        out.push({ x: p.x, y: p.y, r: Math.max(6, band) });
      }
    }
    if (k === 2 && s.whale.vis > 0.05) {
      const R = qMat(s.whale.rot), L = WHALE_L * s.whale.scale;
      const c = s.whale.settle > 0.5 ? s.whale.c : s.whale.mid;
      const rr = rOf(c, L * 0.1).r;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8, lx = L * (0.5 - u);
        const p = proj(cam, [c[0] + R[0] * lx, c[1] + R[1] * lx, c[2] + R[2] * lx]);
        out.push({ x: p.x, y: p.y, r: rr * (i < 2 ? 1 : i > 6 ? 0.6 : 1.1) });
      }
    }
    if (k === 4) {
      s.orbits.forEach((ob, j) => {
        if (j !== 2 || ob.draw < 0.05 || ob.I < 0.05) return;
        const R = qMat(ob.q);
        for (let i = 0; i < 36; i++) {
          const t = (i / 36) * ob.draw * Math.PI * 2;
          const lx = ob.R * Math.cos(t), lz = ob.R * Math.sin(t);
          const p = proj(cam, [ob.c[0] + R[0] * lx + R[6] * lz, ob.c[1] + R[1] * lx + R[7] * lz, ob.c[2] + R[2] * lx + R[8] * lz]);
          if (p.front) out.push({ x: p.x, y: p.y, r: 8 });
        }
      });
    }
    return out;
  }
  const rectCircle = (b: Box, c: Circle) => {
    const dx = Math.max(b.x - c.x, 0, c.x - (b.x + b.w)), dy = Math.max(b.y - c.y, 0, c.y - (b.y + b.h));
    return Math.max(0, c.r - Math.hypot(dx, dy)) / Math.max(c.r, 1);
  };
  const overlap = (a: Box, b: Box) => {
    const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return (x * y) / Math.max(1, a.w * a.h);
  };

  /** 第 k 幕（2..6）的名字摆在哪：在这一幕的展示位置上量那样东西、门、别的造物，挑一个贴着它、什么都不压的地方 */
  function placeAct(k: number) {
    const it = D.items.get(ACT_IDS[k - 2]);
    if (!it || !it.lay.en || !it.lay.zh) return;
    const s = o.poseCam(REST_PS[k - 1], pcam);
    const { w: W, h: H } = o.size();
    const phone = W < 600 && W < H;
    const portrait = W / H < 0.8;
    const px = actPx();
    const tw = Math.max(it.lay.en.w, it.lay.zh.w) * px, th = Math.max(it.lay.en.h, it.lay.zh.h) * px;
    // 名字下面那一行「进去」：v3.7 起是 3D 里的落款（名字的 0.4 倍，看得见的那一截比以前的「进去」还小一点）；
    // 挑位置照旧按以前那一块（120 × 44、看得见的 100 × 20）算——英文界面的名字摆在哪一个像素都不变
    const goWb = 120, goH = 44, gap2 = 6;
    const bw = Math.max(tw, goWb), bh = th + gap2 + goH;
    const own = bodyCircles(pcam, s, k - 2);
    const others: Circle[] = [];
    for (let j = 0; j < 4; j++) if (j !== k - 2) others.push(...bodyCircles(pcam, s, j));
    // 第六幕：日、鲸、器挂在轨道上一直转（一圈 66、46、28 秒），停在这一幕的时候它们迟早会转到字跟前。
    // 把它们整圈走过的地方都当成不能压的：字摆在轨道外头，转过来的东西挡不着它、也不会像是在给它们起名字
    const swept: Circle[] = [];
    if (k === 6) {
      const RIDE: [number, number][] = [[0, ORBITS[2].period], [2, ORBITS[1].period], [3, ORBITS[0].period]];   // [造物, 一圈几秒]
      for (const [j, per] of RIDE) for (let i = 1; i < 24; i++) swept.push(...bodyCircles(pcam, o.poseCam(REST_PS[5], pcam, (i / 24) * per), j));
      o.poseCam(REST_PS[k - 1], pcam);   // 镜头摆回现在这一刻
    }
    // 门（含门缝那道光）
    const d0 = proj(pcam, [-DW * 0.62, -2, Z_FRONT]), d1 = proj(pcam, [DW * 0.62, DH * 1.06, Z_FRONT]);
    const door: Box = { x: Math.min(d0.x, d1.x), y: Math.min(d0.y, d1.y), w: Math.abs(d1.x - d0.x), h: Math.abs(d1.y - d0.y) };
    const horizon = proj(pcam, [0, 0, Z_FRONT - 60000]).y;
    const bottom = H - obst.bottom;
    const cx0 = own.reduce((a, c) => a + c.x, 0) / Math.max(1, own.length), cy0 = own.reduce((a, c) => a + c.y, 0) / Math.max(1, own.length);
    let best: { cx: number; cy: number; c: number } | null = null;
    const gapTo = (b: Box) => {
      // 字离它自己那样东西最近的地方有多远（像素）
      let d = 1e9;
      for (const c of own) {
        const dx = Math.max(b.x - c.x, 0, c.x - (b.x + b.w)), dy = Math.max(b.y - c.y, 0, c.y - (b.y + b.h));
        d = Math.min(d, Math.hypot(dx, dy) - c.r);
      }
      return Math.max(0, d);
    };
    const score = (tx: number, ty: number, pref: number) => {
      // 字块：名字（tx, ty 是名字的左上角）+ 下面正中的「进去」
      const txt: Box = { x: tx, y: ty, w: tw, h: th };
      const blk: Box = { x: tx + tw / 2 - bw / 2, y: ty, w: bw, h: bh };
      let c = pref;
      if (blk.x < 14 || blk.x + blk.w > W - 14) c += 1000;
      if (blk.y < obst.top + 8 || blk.y + blk.h > bottom) c += 1000;
      if (txt.y + txt.h > horizon - 6) c += 1000;                     // 名字不进水里
      if (obst.ticks && overlap(blk, { x: obst.ticks.x - 8, y: obst.ticks.y - 8, w: obst.ticks.w + 16, h: obst.ticks.h + 16 }) > 0) c += 1000;
      const od = overlap(txt, { x: door.x - 6, y: door.y - 6, w: door.w + 12, h: door.h + 12 });
      if (od > 0.01) c += 1000 + 400 * od;                             // 门（门缝那道光）上不压字
      c += overlap(blk, door) > 0 ? 120 : 0;
      // 「进去」那一行看得见的字（约 100×20，在 44 高的那一行正中）也不压门：手机竖屏上名字只能摆在门上方，别让「进去」骑在门顶那条亮边上
      const goVis: Box = { x: tx + tw / 2 - 50, y: ty + th + gap2 + 12, w: 100, h: 20 };
      if (overlap(goVis, { x: door.x - 4, y: door.y - 6, w: door.w + 8, h: door.h + 10 }) > 0) c += 1000;
      for (const b of own) { const r = rectCircle(txt, b); if (r > 0.08) c += 1000; c += 400 * r + 80 * rectCircle(blk, b); }
      for (const b of others) {
        c += 300 * rectCircle(txt, b) + 60 * rectCircle(blk, b);
        // v3.4 竖屏（宽高比 < 0.8）：名字、「进去」那一行看得见的字压着别的造物，一律不要（电脑照旧只扣分，一个像素不动）
        if (portrait && (rectCircle(txt, b) > 0 || rectCircle(goVis, b) > 0)) c += 1000;
      }
      for (const b of swept) { const r = rectCircle(txt, b); if (r > 0.02) c += 1000; c += 300 * r + 60 * rectCircle(blk, b); }
      // 贴着它：离它越远越扣分（一眼看得出是谁的）
      c += 0.55 * gapTo(txt);
      // v3.4 竖屏：名字（连同「进去」那一行）得离它自己那样东西比离别的东西近，一眼看得出是谁的名字（第六幕「法典」别贴在浑天仪底下）
      if (portrait) {
        const gOwn = Math.min(gapTo(txt), gapTo(goVis));
        let gOther = 1e9;
        for (const o of others) {
          for (const bx of [txt, goVis]) {
            const dx = Math.max(bx.x - o.x, 0, o.x - (bx.x + bx.w)), dy = Math.max(bx.y - o.y, 0, o.y - (bx.y + bx.h));
            gOther = Math.min(gOther, Math.max(0, Math.hypot(dx, dy) - o.r));
          }
        }
        if (gOther < gOwn + 12) c += 150 + 3 * (gOwn + 12 - gOther);
      }
      if (!best || c < best.c) best = { cx: tx + tw / 2, cy: ty + th / 2, c };
    };
    const tryAt = (ax: number, ay: number, nx: number, ny: number, pref: number) => {
      const x = nx > 0.35 ? ax : nx < -0.35 ? ax - tw : ax - tw / 2;
      const y = ny > 0.35 ? ay : ny < -0.35 ? ay - th : ay - th / 2;
      score(x, ny > 0.35 ? y : ny < -0.35 ? y - gap2 - goH : y, pref);
    };
    const gap = phone ? 12 : 16;
    if (own.length === 1) {
      const b = own[0];
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2, nx = Math.cos(t), ny = Math.sin(t);
        // 宽屏往两边放先试；往下放稍微扣一点（字压在东西下面像标签）
        const pref = (phone ? 0 : 6 * Math.abs(ny)) + 10 * Math.max(0, ny);
        tryAt(b.x + nx * (b.r + gap), b.y + ny * (b.r + gap), nx, ny, pref);
      }
    } else {
      for (const b of own) {
        let nx = b.x - cx0, ny = b.y - cy0;
        const l = Math.hypot(nx, ny) || 1;
        nx /= l; ny /= l;
        const pref = (phone ? 0 : 6 * Math.abs(ny)) + 10 * Math.max(0, ny);
        tryAt(b.x + nx * (b.r + gap), b.y + ny * (b.r + gap), nx, ny, pref);
      }
    }
    // 外沿上挑不出来（手机竖屏窄、门正好在中间）：整屏按格子扫一遍，挑离它最近、什么都不压的地方。
    // v3.4 竖屏（宽高比 < 0.8）：一律再扫一遍（外沿那几个点挨着刻度、挨着别的造物的时候，旁边常有更好的地方；电脑照旧）
    if (portrait || !best || (best as { c: number }).c >= 1000) {
      for (let y = obst.top + 10; y < horizon; y += 8) {
        for (let i = 0; i <= 14; i++) {
          const x = 14 + ((W - 28 - bw) * i) / 14 + (bw - tw) / 2;
          score(x, y, 12);
        }
      }
    }
    if (!best) return;
    const bb = best as { cx: number; cy: number; c: number };
    pdebug.set(it.def.id, { cx: Math.round(bb.cx), cy: Math.round(bb.cy), cost: Math.round(bb.c), px, door: { ...door }, horizon: Math.round(horizon) });
    const center: V3 = k === 2 ? s.sun.c : k === 3 ? s.ring.c : k === 4 ? (s.whale.settle > 0.5 ? s.whale.c : s.whale.mid) : k === 5 ? s.arm.c : s.orbits[2].c;
    // 远近：跟那样东西一样远（稍微往前一点，别让它自己挡住字）
    const d = Math.max(120, depthOf(pcam, center) * 0.96);
    const p = placed.get(it.def.id) ?? newPlaced();
    unproject(pcam, bb.cx, bb.cy, d, p.anchor);
    basis(pcam, d, px, p);
    placed.set(it.def.id, p);
    // v3.7「进去」：名字正下方，贴着自己的名字（字的正中在名字下沿往下 22 像素：页面里那块点得到的 44 高的框正中）
    const gid = GO_IDS[k - 2];
    if (D.items.get(gid)) {
      const g = placed.get(gid) ?? newPlaced();
      unproject(pcam, bb.cx, bb.cy + th / 2 + 22, d, g.anchor);
      basis(pcam, d, goPx(), g);
      placed.set(gid, g);
    }
  }

  /** 首屏 wordmark、那句话：照页面排版的那块位置，放进 3D（wordmark 跟门一样远，那句话放到星那么远） */
  function placeFixed() {
    const { h: H } = o.size();
    if (wmRects) {
      o.poseCam(1, pcam);
      for (const [id, r, px] of [['wmA', wmRects.a, wmPx.a], ['wmB', wmRects.b, wmPx.b]] as const) {
        if (!D.items.get(id)) continue;
        const d = depthOf(pcam, [0, DH, Z_FRONT]);
        const p = placed.get(id) ?? newPlaced();
        unproject(pcam, r.x + r.w / 2, r.y + r.h / 2, d, p.anchor);
        basis(pcam, d, px, p);
        placed.set(id, p);
      }
    }
    if (mottoRect && D.items.get('motto')) {
      o.poseCam(7, pcam);
      const d = DUST.mottoDepth;
      const p = placed.get('motto') ?? newPlaced();
      const r = mottoRect.box;
      unproject(pcam, r.x + r.w / 2, r.y + r.h / 2, d, p.anchor);
      basis(pcam, d, mottoPx, p);
      placed.set('motto', p);
    }
    void H;
  }

  function relayout() {
    if (!D.built) return;
    for (let k = 2; k <= 6; k++) placeAct(k);
    placeFixed();
    dirty = false;
  }

  // —— 每帧 ——
  const smoothTo = (id: string, goal: number, dt: number, tau0 = DUST.smooth) => {
    const tau = fast ? Math.min(tau0, DUST.smoothGlide) : tau0;
    const cur = f.get(id) ?? 0;
    const nx = o.reduced || snapNext ? goal : cur + (goal - cur) * (1 - Math.exp(-dt / tau));
    const val = Math.abs(nx - goal) < 1e-4 ? goal : nx;
    f.set(id, val);
    return val;
  };
  const setV = (u: { value: Vector3 }, a: [number, number, number] | Vector3) => (Array.isArray(a) ? u.value.set(a[0], a[1], a[2]) : u.value.copy(a));
  /** 一份字这一帧：放在哪、英文聚到哪（F）、透明度、颜色。kz：v3.7 中文写成光书的，写到哪（W，照 P 算）、中文那份另外淡进淡出（vis） */
  function apply(it: ItemRt, p: Placed | null, F: number, alpha: number, core: [number, number, number], coreA: number, glow: [number, number, number], shadow: number, reveal = 0, kz?: { W: number; vis: number }) {
    const u = it.u;
    const la = 1 - ss(0, 0.5, lang), lz = ss(0.5, 1, lang);
    const kai = it.kaiZh && !!kz;
    // 验收「一笔不少」：已经起了笔的一律摆成写完的样子（没起笔的照旧不出来）
    const W = kai ? (kaiFull.on && kz!.W > 0.002 ? 1 : kz!.W) : F;
    const zhOn = kai ? W > 0.002 && kz!.vis > 0.002 : F > 0.002;
    const base = !hideAll && !!p && alpha > 0.002;
    const aEn = base && F > 0.002 ? alpha * la : 0;
    const aZh = base && zhOn ? alpha * lz * (kai ? kz!.vis : 1) : 0;
    const on = aEn > 0.002 || aZh > 0.002;
    it.vis = on;
    it.alpha.en.value = on ? aEn : 0;
    it.alpha.zh.value = on ? aZh : 0;
    it.uz.value = W;
    u.uBreath.value = kai ? 1 : 0;
    for (const l of ['en', 'zh'] as Lang[]) {
      const a = it.alpha[l].value > 0.002;
      if (it.crisp[l]) it.crisp[l]!.visible = a;
      if (it.refl[l]) it.refl[l]!.visible = false;   // 倒影那遍由 genesis 打开
      if (it.refl[l]) it.refl[l]!.userData.want = a;
    }
    if (!on || !p) { if (it.swarm) it.swarm.visible = false; return; }
    u.uKaiZh.value = it.kaiZh ? 1 : 0;
    u.uAnchor.value.copy(p.anchor);
    u.uRight.value.copy(p.right);
    u.uUp.value.copy(p.up);
    u.uNorm.value.copy(p.norm);
    u.uF.value = F;
    u.uLang.value = lang;
    u.uReveal.value = reveal;
    setV(u.uCore, core);
    u.uCoreA.value = coreA;
    setV(u.uGlow, glow);
    u.uShadow.value = shadow;
    // 小字加一点粗：思源黑体 ExtraLight 的笔画约 0.035 em，细过 1.2 个设备像素就往外描一点（v3.8：英文那份比这一层的 em 小的——「开天」那句话——按它自己的字号算）
    const dev = 0.035 * p.px * (it.def.scale?.en ?? 1) * o.textDpr();
    u.uBold.value = Math.max(0, Math.min(0.7, (1.25 - dev) * 0.5));
    if (it.swarm) it.swarm.visible = F > 0.002;
  }
  // —— v3.7 光书的笔头 ——
  const cv = new Vector3(), cv2 = new Vector3(), cv3 = new Vector3();
  /** 第 i 样造物（0 日 1 环 2 鲸 3 器 4 轨道）现在的位置、大概多大（世界单位）：笔头从它身上朝着字那一边飞出来 */
  function bodyAt(s: State, i: number): [V3, number] {
    if (i === 0) return [s.sun.c, 46 * s.sun.scale];
    if (i === 1) return [s.ring.c, RING_R * s.ring.scale * 0.9];
    if (i === 2) return [s.whale.settle > 0.5 ? s.whale.c : s.whale.mid, WHALE_L * s.whale.scale * 0.25];
    if (i === 3) return [s.arm.c, 66 * s.arm.scale];
    return [s.orbits[2].c, s.orbits[2].R];
  }
  const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  /** 笔头在这个字的写字时间 ww（0..1，已经落笔）那一刻在哪（字块里的 em）、亮几成（提笔在空中挪的时候暗一点） */
  function penAt(kg: KaiGlyph, ww: number): [number, number, number] {
    const f = kg.info;
    const n = f.t0.length;
    let j = 0;
    while (j < n - 1 && ww >= f.t1[j] && ww >= f.t0[j + 1]) j++;
    const at = (k: number, fr: number): [number, number] => {
      const m = f.med[k], c = f.cum[k];
      const np = m.length / 2;
      if (np < 2) return [m[0], m[1]];
      let q = 1;
      while (q < np - 1 && c[q] < fr) q++;
      const u = c[q] > c[q - 1] ? cl((fr - c[q - 1]) / (c[q] - c[q - 1])) : 0;
      return [mix(m[(q - 1) * 2], m[q * 2], u), mix(m[(q - 1) * 2 + 1], m[q * 2 + 1], u)];
    };
    let x: number, y: number, b = 1;
    if (ww < f.t0[j]) { [x, y] = at(j, 0); }
    else if (ww <= f.t1[j]) { [x, y] = at(j, cl((ww - f.t0[j]) / Math.max(1e-5, f.t1[j] - f.t0[j]))); }
    else if (j < n - 1) {
      // 提笔：从这一笔的收笔处挪到下一笔的起笔处
      const u = cl((ww - f.t1[j]) / Math.max(1e-5, f.t0[j + 1] - f.t1[j]));
      const a = at(j, 1), c = at(j + 1, 0);
      const e = u * u * (3 - 2 * u);
      x = mix(a[0], c[0], e); y = mix(a[1], c[1], e); b = 0.55 + 0.45 * Math.abs(2 * u - 1);
    } else { [x, y] = at(j, 1); }
    return [kg.x + x * kg.sc, kg.y + y * kg.sc, b];
  }
  /** 一份光书正在写的那几个字：每个字一颗彗星。src(i)：第 i 个字的笔头从哪飞来（世界坐标；null = 不飞，直接在起笔处出来） */
  function comets(it: ItemRt, p: Placed, W: number, a: number, col: [number, number, number], src: (i: number) => V3 | null) {
    const lay = it.lay.zh;
    if (!lay || !lay.kai.length || a < 0.01 || W <= 0 || W >= 1 || kaiFull.on) return;
    const em = p.right.length();
    lay.kai.forEach((kg, i) => {
      const wc = cl((W - kg.t0) / Math.max(1e-5, kg.t1 - kg.t0));
      if (wc <= 0 || wc >= 1) return;
      let alpha: number;
      const first = penAt(kg, 0);
      cv.copy(p.anchor).addScaledVector(p.right, first[0]).addScaledVector(p.up, first[1]);   // 第一笔的起笔处（世界）
      if (wc < KAI_FLY) {
        // 飞过来：从造物身上（朝字那一边）弧着飞到起笔处，越近越亮
        const u = wc / KAI_FLY, e = u * u * (3 - 2 * u);
        const S = src(i);
        if (S) {
          cv2.set(S[0], S[1], S[2]);
          cv3.copy(cv2).lerp(cv, 0.5).addScaledVector(p.norm, em * 2.2).addScaledVector(p.up, 0.8 + hash(i) * 1.2);
          const k1 = 1 - e;
          cv2.multiplyScalar(k1 * k1).addScaledVector(cv3, 2 * k1 * e).addScaledVector(cv, e * e);
          cv.copy(cv2);
        }
        alpha = ss(0, 0.35, u) * (0.75 + 0.25 * e);
      } else {
        const ww = (wc - KAI_FLY) / (1 - KAI_FLY);
        const [x, y, b] = penAt(kg, ww);
        cv.copy(p.anchor).addScaledVector(p.right, x).addScaledVector(p.up, y);
        alpha = b * (1 - ss(0.94, 1, ww));
      }
      const size = em * kg.sc * KAISHU.comet;
      D.comet.add(cv.x, cv.y, cv.z, size, col[0], col[1], col[2], alpha * a);
    });
  }
  /** 天雨粟：画面上半截散开的几十颗很淡的光点，一起往下落一小段，淡进淡出（u：这一秒走到哪了） */
  const RAIN = { n: 36, ms: 1000 };
  function rain(p: Placed, u: number, a: number) {
    const { w: W, h: H } = o.size();
    // 那句话那一层：一个 em 是 mottoPx 个 CSS 像素，正中在页面上那句话的正中——屏幕上的一点换成这一层上的 em
    const cx = mottoRect ? mottoRect.box.x + mottoRect.box.w / 2 : W / 2, cy = mottoRect ? mottoRect.box.y + mottoRect.box.h / 2 : H / 2;
    for (let i = 0; i < RAIN.n; i++) {
      const t = cl((u - hash(i * 7 + 3) * 0.35) / 0.65);
      if (t <= 0 || t >= 1) continue;
      const sx = hash(i * 13 + 1) * W, sy = (0.04 + hash(i * 17 + 5) * 0.5) * H + t * t * H * 0.07;
      cv.copy(p.anchor).addScaledVector(p.right, (sx - cx) / mottoPx).addScaledVector(p.up, -(sy - cy) / mottoPx);
      const b = Math.sin(Math.PI * t) * (0.18 + 0.22 * hash(i * 3 + 2));
      D.comet.add(cv.x, cv.y, cv.z, p.right.length() * 0.28, KAITIAN.core[0], KAITIAN.core[1], KAITIAN.core[2], b * a);
    }
  }
  /** 第 k 幕（2..6）名字写到哪了：照 P 算（这一幕走近展示位置的最后一段，KAISHU.act），停在展示位置时一定写完 */
  const actW = (a: number) => (o.reduced ? (a >= KAISHU.act[0] ? 1 : 0) : cl((a - KAISHU.act[0]) / (KAISHU.act[1] - KAISHU.act[0])));
  /** 光书的颜色：白光吃那一幕的光（Song 00:02「千手院那个字，它都带有那个整个页面的颜色」）；光晕就是那一幕的光。
   *  笔画、光晕是同一个色相（白掺进去只变淡、不变色），名字、「进去」不管笔画粗细，看上去都是同一个色 */
  const kaiCore = (hx: [number, number, number]): [number, number, number] => [mix(1, hx[0], KAISHU.tint), mix(1, hx[1], KAISHU.tint), mix(1, hx[2], KAISHU.tint)];
  const kaiGlow = (hx: [number, number, number]): [number, number, number] => [hx[0] * 0.95, hx[1] * 0.95, hx[2] * 0.95];
  const mixC = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  function srcFor(it: ItemRt, s: State, k: number) {
    const su = it.swarmU;
    if (!su) return;
    if (k === 0) { su.uSC.value.set(...s.sun.c); su.uSP.value.set(46 * s.sun.scale, 0, 0, 0); su.uChip.value = 3.6 * s.sun.scale; su.uSrc.value = 0; }
    else if (k === 1) {
      su.uSC.value.set(...s.ring.c); su.uSRot.value.fromArray(qMat(s.ring.rot)); su.uSP.value.set(RING_R * s.ring.scale, 52 * s.ring.scale, 4 * s.ring.scale, 0);
      su.uChip.value = 2.6 * s.ring.scale; su.uSrc.value = 1;
      su.uGlow.value = 0.55; su.uEmit.value = 0.55;
    } else if (k === 2) {
      const c = s.whale.settle > 0.5 ? s.whale.c : s.whale.mid;
      su.uSC.value.set(...c); su.uSRot.value.fromArray(qMat(s.whale.rot)); su.uSP.value.set(WHALE_L * s.whale.scale, 0.088 * WHALE_L * s.whale.scale, 0, 0);
      su.uChip.value = 5.2 * s.whale.scale; su.uSrc.value = 2; su.uGlow.value = 0.75; su.uEmit.value = 0.45;
    } else if (k === 3) {
      su.uSC.value.set(...s.arm.c); su.uSP.value.set(s.arm.scale, 0, 0, 0);
      su.uRA.value.fromArray(qMat(s.arm.rots[0])); su.uRB.value.fromArray(qMat(s.arm.rots[1])); su.uRC.value.fromArray(qMat(s.arm.rots[2]));
      su.uChip.value = 3.4 * s.arm.scale; su.uSrc.value = 3;
    } else {
      const ob = s.orbits[2];
      su.uSC.value.set(...ob.c); su.uSRot.value.fromArray(qMat(ob.q)); su.uSP.value.set(ob.R, Math.max(0.05, ob.draw), 0, 0);
      su.uChip.value = 2.4 * Math.max(1, ob.R / 240); su.uSrc.value = 4; su.uEmit.value = 1.1; su.uGlow.value = 0.3;
    }
  }

  function frame(s: State, P: number, cam: PerspectiveCamera, now: number, dt: number) {
    if (!D.built) return;
    if (dirty) relayout();
    // 换语言：散开、按新语言重新聚（约 0.6 秒）
    if (langT0 >= 0) {
      const k = o.reduced ? 1 : cl((now - langT0) / DUST.langMs);
      lang = mix(langFrom, langGoal, k * k * (3 - 2 * k));
      if (k >= 1) { lang = langGoal; langT0 = -1; }
    }
    const goalDive = divingOn ? 1 : 0;
    diving += (goalDive - diving) * (o.reduced ? 1 : 1 - Math.exp(-dt / 0.12));
    const dv = 1 - diving;
    const white: [number, number, number] = [0.97, 0.975, 0.985];
    const lz = ss(0.5, 1, lang);
    D.comet.reset();
    // —— 第二到第六幕 ——
    for (let k = 2; k <= 6; k++) {
      const id = ACT_IDS[k - 2];
      const it = D.items.get(id);
      if (!it) continue;
      const a = P - (k - 1);
      const away = 1 - ss(DUST.actOut[0], DUST.actOut[1], a);
      let goal = ss(DUST.actF[0], DUST.actF[1], a) * away;
      const hide = pass && passK !== k;
      if (hide) goal = 0;
      if (o.reduced) goal = goal > 0.5 ? 1 : 0;
      const F = smoothTo(id, goal, dt);
      // v3.7 光书：写到哪照 P 算；往前走过这一幕淡掉（不倒着擦），一口气快进路过的不写
      const W = hide ? 0 : actW(a);
      const vis = hide ? 0 : away;
      if (it.kaiZh) kf.set(id, W * vis);
      const hx = hexToUnit(HEX[k - 2]);
      const coreEn: [number, number, number] = [mix(white[0], hx[0], 0.14), mix(white[1], hx[1], 0.14), mix(white[2], hx[2], 0.14)];
      const glowEn: [number, number, number] = [hx[0] * 0.95, hx[1] * 0.95, hx[2] * 0.95];
      const core = it.kaiZh ? mixC(coreEn, kaiCore(hx), lz) : coreEn;
      const glow = it.kaiZh ? mixC(glowEn, kaiGlow(hx), lz) : glowEn;
      srcFor(it, s, k - 2);
      const p = placed.get(id) ?? null;
      apply(it, p, F, dv, core, 0.92, glow, 0.42, o.reduced ? 1 : 0, { W, vis });
      if (p && it.kaiZh && lz > 0.01) {
        const [c, r] = bodyAt(s, k - 2);
        comets(it, p, W, dv * vis * lz, kaiGlow(hx), (i) => {
          cv2.copy(p.anchor).sub(cv3.set(c[0], c[1], c[2])).normalize();
          return [c[0] + cv2.x * r * 0.9 + (hash(i + k * 7) - 0.5) * r * 0.5, c[1] + cv2.y * r * 0.9 + (hash(i * 3 + k) - 0.5) * r * 0.5, c[2] + cv2.z * r * 0.9];
        });
      }
      // —— v3.7「进去」：跟名字同一个色、同样的光晕；英文名字聚清楚了、中文名字写完那一刻淡进来，跟名字一起淡出 ——
      const gi = D.items.get(GO_IDS[k - 2]);
      if (gi) {
        goHot[k - 2] += (goHotGoal[k - 2] - goHot[k - 2]) * (o.reduced ? 1 : 1 - Math.exp(-dt / 0.08));
        gi.u.uHot.value = goHot[k - 2];
        const fEn = ss(0.8, 1, F);
        const wz = kaiFull.on && W > 0.002 ? 1 : W;
        const gz = ss(KAISHU.goIn[0], KAISHU.goIn[1], wz) * vis;
        const gp = placed.get(GO_IDS[k - 2]) ?? null;
        // 英文跟着名字聚清楚一个字母一个字母亮（照星尘字的先后）；中文直接是写好的样子
        apply(gi, gp, fEn, dv, core, 0.92, glow, 0.36, o.reduced ? 1 : 0, { W: 1, vis: gz });
      }
    }
    // —— 退路 B 的列表开着的时候那句话让开：列表一竖排压在那句话上（v3.6 起两行字就叠在一起），跟着压暗一起淡掉 ——
    const listMode = listRows.some((r) => r != null);
    if (listMode) listK += ((listOpen ? 1 : 0) - listK) * (o.reduced ? 1 : 1 - Math.exp(-dt / 0.16));
    else listK = 0;
    const mv = 1 - listK;
    // —— 那句话 ——
    const kt = kaiOf(P);
    const mt = D.items.get('motto');
    if (mt) {
      let goal = ss(DUST.motto[0], DUST.motto[1], P);
      if (o.reduced) goal = goal > 0.5 ? 1 : 0;
      const F = smoothTo('motto', goal, dt, DUST.smooth * 1.3);
      const p = placed.get('motto') ?? null;
      const tint = p ? o.nebTint([p.anchor.x, p.anchor.y, p.anchor.z]) : white;
      // v3.7「开天」：字用同一个靛蓝的浅调（同色不同调，不发五彩光晕）
      // v3.8 英文那句（小号大写，像高端化妆品的包装字）：从一开始就是「开天」的淡靛，光晕只留很淡一圈（不跟着星云染色）；中文照 v3.7
      const coreZh = mixC([1, 0.985, 0.96], KAITIAN.core, kt);
      const glowZh = mixC([mix(0.75, tint[0], 0.6), mix(0.75, tint[1], 0.6), mix(0.78, tint[2], 0.6)], KAITIAN.glow, kt);
      const glowEn: [number, number, number] = [KAITIAN.glow[0] * KAITIAN.enGlow, KAITIAN.glow[1] * KAITIAN.enGlow, KAITIAN.glow[2] * KAITIAN.enGlow];
      const core = mixC(KAITIAN.core, coreZh, lz);
      const glow = mixC(glowEn, glowZh, lz);
      const W = o.reduced ? (P >= KAISHU.motto[0] ? 1 : 0) : cl((P - KAISHU.motto[0]) / (KAISHU.motto[1] - KAISHU.motto[0]));
      if (mt.kaiZh) kf.set('motto', W);
      apply(mt, p, F, dv * mv, core, 0.92, glow, 0.38, o.reduced ? 1 : 0, { W, vis: 1 });
      // 天雨粟（单子第 3 节「有余力就加」）：往前写完的那一刻起，一秒；往回滑、定住进度（截图）、减少动效都不下
      if (mt.kaiZh && lz > 0.5 && !o.reduced && mottoW >= 0 && mottoW < 1 && W >= 1) rainT0 = now;
      if (W < 1 || lz < 0.5) rainT0 = -1;
      mottoW = W;
      if (p && rainT0 >= 0 && now - rainT0 < RAIN.ms) rain(p, (now - rainT0) / RAIN.ms, dv * lz * mv);
      if (p && mt.kaiZh && lz > 0.01) {
        // 那句话的笔头：从天上（星那么远）一颗颗落下来
        comets(mt, p, W, dv * lz * mv, KAITIAN.glow, (i) => {
          // p.right、p.up 一个 em 多长（世界单位），p.norm 是朝镜头的单位向量：往上 5–10 个字、左右散开、往天里退 30 个字那么远
          cv2.copy(p.anchor).addScaledVector(p.up, 5 + hash(i) * 5).addScaledVector(p.right, (hash(i * 5 + 1) - 0.5) * 14).addScaledVector(p.norm, -p.right.length() * 30);
          return [cv2.x, cv2.y, cv2.z];
        });
      }
    }
    // —— 天上五个名字 / 退路 B 的列表 ——
    const b2 = (j: number) => !!skyBoxes[j];
    for (let j = 0; j < 5; j++) {
      const id = SKY_IDS[j];
      const it = D.items.get(id);
      if (!it) continue;
      let goal: number, p: Placed | null = null;
      const hx = hexToUnit(HEX[j]);
      if (listMode) {
        goal = listOpen ? 1 : 0;
        const r = listRows[j];
        if (r) {
          p = placed.get(id) ?? newPlaced();
          unproject(cam, r.x + r.w / 2, r.y + r.h / 2, DUST.listDepth, p.anchor);
          basis(cam, DUST.listDepth, listPx, p);
          placed.set(id, p);
        }
        if (it.swarmU) { it.swarmU.uSrc.value = 6; it.swarmU.uChip.value = (p ? p.right.length() : 10) * 0.12; it.swarmU.uSC.value.copy(p ? p.anchor : v.set(0, 0, 0)); }
      } else {
        goal = skyOn ? ss(DUST.sky[0] + DUST.skyStagger * j, DUST.sky[1] + DUST.skyStagger * 0.6 * j, P) : 0;
        const b = skyBoxes[j];
        if (b && s.fam > 0.5) {
          const c: V3 = j === 0 ? s.sun.c : j === 1 ? s.ring.c : j === 2 ? s.whale.c : j === 3 ? s.arm.c : s.orbits[2].c;
          const d = Math.max(150, depthOf(cam, c) * 0.97);
          p = placed.get(id) ?? newPlaced();
          unproject(cam, b.x + b.w / 2, b.y + b.h / 2, d, p.anchor);
          basis(cam, d, skyPx, p);
          placed.set(id, p);
        }
        srcFor(it, s, j);
      }
      if (o.reduced) goal = goal > 0.5 ? 1 : 0;
      const F = smoothTo(id, goal, dt, listMode ? 0.16 : DUST.smooth);
      const tint = p && !listMode ? o.nebTint([p.anchor.x, p.anchor.y, p.anchor.z]) : hx;
      // v3.7「开天」：五个名字用靛蓝的浅调（千手院带一点点金）；退路 B 的竖排名单也一样（不写，直接是写好的样子，淡进来）
      const k7 = listMode ? 1 : kt;
      const core = mixC(white, j === 0 ? KAITIAN.sunCore : KAITIAN.core, k7);
      const glow = mixC([mix(hx[0], tint[0], 0.5), mix(hx[1], tint[1], 0.5), mix(hx[2], tint[2], 0.5)], j === 0 ? KAITIAN.sunGlow : KAITIAN.glow, k7);
      const t0 = KAISHU.sky[0] + KAISHU.skyStagger * j;
      const W = listMode ? 1 : o.reduced ? (P >= t0 ? 1 : 0) : cl((P - t0) / (KAISHU.sky[1] - KAISHU.sky[0]));
      const vis = listMode ? F : skyOn && b2(j) ? 1 : 0;
      if (it.kaiZh) kf.set(id, listMode ? F : W * vis);
      apply(it, p, F, dv, core, 0.92, glow, listMode ? 0.3 : 0.55, o.reduced || listMode ? 1 : 0, { W, vis });
      if (p && !listMode && it.kaiZh && lz > 0.01 && s.fam > 0.5) {
        const [c, r] = bodyAt(s, j);
        comets(it, p, W, dv * vis * lz, j === 0 ? KAITIAN.sunGlow : KAITIAN.glow, (i) => {
          cv2.copy(p.anchor).sub(cv3.set(c[0], c[1], c[2])).normalize();
          return [c[0] + cv2.x * r * 0.9 + (hash(i + j * 11) - 0.5) * r * 0.4, c[1] + cv2.y * r * 0.9, c[2] + cv2.z * r * 0.9];
        });
      }
    }
    // —— 首屏 wordmark：门后的光升起来才把它照出来；往下滑就淡掉 ——
    const lit = ss(0.04, 0.82, s.light);
    const fade = 1 - ss(1.0, 1.12, P);
    for (const id of ['wmA', 'wmB']) {
      const it = D.items.get(id);
      if (!it) continue;
      const sec = id === 'wmB' ? 0.8 : 1;
      // v3.7：中文那一行是楷书（不飞、不聚、不写，门后的光升起来才照出来），颜色偏一点暖白（照小样 B）
      const c0 = it.kaiZh ? mixC(white, KAISHU.warm, lz) : white;
      apply(it, placed.get(id) ?? null, 1, fade * dv, [c0[0] * lit * sec, c0[1] * lit * sec, c0[2] * lit * sec], mix(0.42, 0.92, lit), [0.62 * lit, 0.66 * lit, 0.74 * lit], 0.22 * lit, 1, { W: 1, vis: 1 });
    }
    D.comet.commit(true);
    snapNext = false;
  }

  /** 字块在屏幕上的框（CSS 像素）：页面里那份真字跟着它摆（读屏、搜索、点的位置都对得上） */
  function screenBox(id: string, cam: PerspectiveCamera, l: Lang): Box | null {
    const it = D.items.get(id), p = placed.get(id);
    if (!it || !p || !it.lay[l]) return null;
    const lay = it.lay[l]!;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      v3.copy(p.anchor).addScaledVector(p.right, (sx * lay.w) / 2).addScaledVector(p.up, (sy * lay.h) / 2);
      const q = proj(cam, v3);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /** 验收用（v3.7「一笔不少」）：这份字里每个楷书字的笔尖原点（基线左端）在屏幕上哪，往右一个 em、往下一个 em 在屏幕上是多少（CSS 像素） */
  function kaiScreen(id: string, cam: PerspectiveCamera) {
    const it = D.items.get(id), p = placed.get(id);
    if (!it || !p || !it.lay.zh) return [];
    const w = new Vector3(), q = new Vector3();
    return it.lay.zh.kai.map((kg) => {
      w.copy(p.anchor).addScaledVector(p.right, kg.x).addScaledVector(p.up, kg.y);
      const o0 = proj(cam, w);
      q.copy(w).addScaledVector(p.right, kg.sc);
      const ox = proj(cam, q);
      q.copy(w).addScaledVector(p.up, -kg.sc);
      const oy = proj(cam, q);
      return { ch: kg.ch, o: [o0.x, o0.y], ex: [ox.x - o0.x, ox.y - o0.y], ey: [oy.x - o0.x, oy.y - o0.y] };
    });
  }

  return {
    frame, relayout, screenBox, kaiScreen,
    /** 一份字现在聚到哪了（英文：星尘聚到哪；中文写成光书的：写到哪 × 看不看得见） */
    f: (id: string) => (lang >= 0.5 && kf.has(id) ? kf.get(id)! : f.get(id) ?? 0),
    /** v3.7：光书写到哪了（中文那份；没有就是 0） */
    w: (id: string) => kf.get(id) ?? 0,
    goPx,
    /** v3.7「进去」：指着、按着（第 k 幕，2..6） */
    setGoHot(k: number, on: boolean) { if (k >= 2 && k <= 6) goHotGoal[k - 2] = on ? 1 : 0; },
    /** 验收用：光书一律摆成写完的样子 */
    setKaiFull(on: boolean) { kaiFull.on = on; },
    get lang() { return lang; },
    setLang(l: Lang, animate: boolean) {
      const g = l === 'zh' ? 1 : 0;
      if (g === langGoal && langT0 < 0) return;
      langGoal = g;
      if (!animate || o.reduced) { lang = g; langT0 = -1; return; }
      langFrom = lang; langT0 = performance.now();
    },
    setObstacles(x: { top: number; ticks: Box | null; bottom: number }) { obst = x; dirty = true; },
    setFixed(x: { wm: { a: Box; b: Box } | null; wmPx: { a: number; b: number }; motto: { box: Box; lines: number } | null; mottoPx: number; skyPx: number; listPx: number }) {
      wmRects = x.wm; wmPx = x.wmPx; mottoRect = x.motto; mottoPx = x.mottoPx; skyPx = x.skyPx; listPx = x.listPx; dirty = true;
    },
    setPass(on: boolean, k: number) { pass = on; passK = k; },
    setFast(on: boolean) { fast = on; },
    setDiving(on: boolean) { divingOn = on; if (!on) diving = 0; },
    setSky(boxes: (Box | null)[], on: boolean) { skyBoxes = boxes; skyOn = on; },
    setList(rows: (Box | null)[] | null, open: boolean) { listRows = rows ?? [null, null, null, null, null]; listOpen = open; },
    /** 下一帧不追：直接摆到该在的样子（从栏目页后退回来、减少动效） */
    snap() { snapNext = true; },
    markDirty() { dirty = true; },
    setHidden(h: boolean) { hideAll = h; },
    placed,
    debug: () => Object.fromEntries(pdebug),
  };
}
export type Words = ReturnType<typeof createWords>;

// 白昼杂货铺的货架（3D，v3.9）：白墙、白搁板、六样货晒太阳，影子是真的，跟着访客手机上的钟走。
// v4.0「立体孪生」（施工单 383）：六样货换成各自手机图标的立体版（模型在 ./props.ts），有颜色、有料子；墙、搁板、光、影子、动画照 v3.9 一个数没动。
// 这个文件只管画；什么时候画、光在哪、手指鼠标的事在 ./page.ts。three 跟首页共用一份（同一个 chunk），这里只用首页本来就用的那几样类
// （外加一个正交镜头），几何体在 ./geo.ts 里自己捏。
//
// 画法（见 ./glsl.ts）：三盏投影的光（太阳、夜灯、天光）各一张深度图 + PCSS 软影子；墙只输出「影子」，底色交给页面上的 CSS 墙。
// 动的时候（开场那一扫、快进一天、物件抬起来）每帧直接画到画布上；停下来以后叠 N 帧（每帧换一个噪声角度、镜头挪半个像素）取平均，半秒内补成精修的。
// 没东西在动就一帧都不画。尺寸一变就整套渲染目标重建（首页 v3.3.1 的教训），不 setSize。
import {
  DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector3, WebGLRenderTarget, WebGLRenderer, HalfFloatType, BufferGeometry,
  Float32BufferAttribute, CanvasTexture, DataTexture, Object3D, type Texture,
} from 'three';
import { geom, paint, rbox, type Mesh as RawMesh } from './geo';
import { PROPS, FIN, T, glyphTile, type Prop, type PropKind } from './props';
import { BOARD, CELL } from './dims';
import { SHADOW_VS, SHADOW_FS, SCENE_VS, SCENE_FS, QUAD_VS, ACC_FS, BLIT_FS, toneInv, lin } from './glsl';
import type { DayLight } from './clock';

export type Tier = 'high' | 'mid' | 'low';
export interface ShelfItem { slug: string; kind: PropKind | null; glyph: string }
/** 版面（CSS 像素，相对画布左上角）：每格物件的中线 x、它那一层搁板前沿的 y；每层搁板左右两头；一厘米多少像素 */
export interface Layout { w: number; h: number; s: number; cells: { x: number; line: number }[]; rows: { line: number; x0: number; x1: number }[] }

const D2R = Math.PI / 180;
/** 镜头往下看的角度：看得见搁板面上一条窄边 */
const TILT = 6.5 * D2R;
/** 三盏投影的光：光源半径（度）、深度图多大（按档位） */
const LIGHTS = {
  sun: { r: 4.4, size: { high: 2048, mid: 1536, low: 1024 } },
  lamp: { r: 7.5, size: { high: 1536, mid: 1024, low: 768 } },
  fill: { r: 10, size: { high: 1024, mid: 768, low: 512 } },
} as const;
/** 天光从哪来（屋里那边，略偏左、略高） */
const FILL_DIR = new Vector3(Math.sin(-8 * D2R) * Math.cos(30 * D2R), Math.sin(30 * D2R), Math.cos(-8 * D2R) * Math.cos(30 * D2R)).normalize();
/** 停下来以后叠几帧、每帧最多叠几张 */
const ACC = { high: { n: 16, per: 4 }, mid: { n: 12, per: 2 }, low: { n: 6, per: 1 } };
const SAMPLES = { high: { NB: 16, NP: 20, NBF: 8, NPF: 12 }, mid: { NB: 12, NP: 14, NBF: 6, NPF: 9 }, low: { NB: 8, NP: 9, NBF: 4, NPF: 6 } };

/** 光的方向：方位角（左负右正，0 正对着墙）、高度角 → 朝光的单位向量 */
export function dirOf(az: number, el: number) {
  return new Vector3(Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R), Math.cos(az * D2R) * Math.cos(el * D2R)).normalize();
}

/** ONE 图标桌面上的木纹（照 icon-1024.png 一条条量的）：[中线 x, 摆幅, 相位, 粗细]，1024 格；每条是一个周期正好一个图标高的正弦 */
const GRAIN: [number, number, number, number][] = [
  [11, 8, -2.62, 1], [33, 5, 1.22, 2], [44, 12, -1.11, 2], [62, 11, -0.23, 2], [110, 9, -0.32, 2], [223, 14, 0.93, 2], [244, 9, 2.38, 2], [266, 4, -0.24, 3],
  [280, 9, -2.43, 3], [273, 9, 0.49, 1], [298, 6, -1.96, 2], [323, 14, -0.76, 2], [329, 7, -0.99, 2], [372, 7, 2.22, 2], [385, 9, -2.91, 2], [381, 14, 2.11, 2],
  [393, 2, 0.33, 2], [437, 14, 0.8, 2], [451, 3, 1.4, 2], [467, 10, 1.45, 3], [491, 13, -1.36, 2], [518, 14, 2, 1], [554, 9, 2.58, 1], [595, 10, -1.97, 1], [584, 9, 1.3, 2],
  [622, 6, 3.01, 2], [646, 13, -2.02, 2], [642, 6, -2.55, 3], [665, 13, 2.81, 1], [695, 6, 0.08, 2], [693, 11, 0.68, 2], [715, 7, -2.94, 2], [759, 10, 0.41, 2], [804, 6, -1.51, 2],
  [805, 5, -0.21, 2], [822, 14, 1.06, 2], [837, 5, 0.35, 2], [857, 12, -2.64, 2], [876, 14, -2.06, 1], [893, 4, -2.43, 1], [918, 4, 2.68, 2], [994, 11, 0.82, 2], [1013, 5, -1.25, 2],
];

interface ShadowLight {
  key: 'sun' | 'lamp' | 'fill';
  rt: WebGLRenderTarget; size: number; cam: OrthographicCamera; mat: Matrix4;
  dir: Vector3; dirty: boolean; on: boolean; inited: boolean;
  P: [number, number, number, number]; B: [number, number];
}

export function createShelf(canvas: HTMLCanvasElement, items: ShelfItem[], o: { tier: Tier; dpr: number; aa: boolean }) {
  const tier = o.tier;
  const renderer = new WebGLRenderer({ canvas, antialias: o.aa, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;
  const gl = renderer.getContext();
  const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');

  const scene = new Scene();
  const cam = new OrthographicCamera(-1, 1, 1, -1, 1, 400);
  const S = SAMPLES[tier];
  // 一个着色器程序（开场只编一次）：物件、墙靠 uKind 这个 uniform 分，料子跟着顶点走（./props.ts 的 FIN）
  const defs = { NB: S.NB, NP: S.NP, NBF: S.NBF, NPF: S.NPF };

  // —— 三张深度图 ——
  const mkShadow = (key: ShadowLight['key']): ShadowLight => {
    const size = LIGHTS[key].size[tier];
    const dt = new DepthTexture(size, size, UnsignedIntType);
    dt.compareFunction = LessEqualCompare;
    dt.minFilter = LinearFilter; dt.magFilter = LinearFilter;
    const rt = new WebGLRenderTarget(size, size, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthTexture: dt });
    return { key, rt, size, cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1), mat: new Matrix4(), dir: new Vector3(0, 1, 1).normalize(), dirty: true, on: true, inited: false, P: [1, 1, 1, Math.tan(LIGHTS[key].r * D2R)], B: [0.05, 0.03] };
  };
  const SL = { sun: mkShadow('sun'), lamp: mkShadow('lamp'), fill: mkShadow('fill') };
  SL.fill.dir.copy(FILL_DIR);

  // 所有材质共用的那几样（同一个对象，改一处全都跟着变）
  const U: Record<string, { value: unknown }> = {
    uAmbTop: { value: new Vector3() }, uAmbBot: { value: new Vector3() }, uExpo: { value: new Vector3(1, 1, 1) },
    uWall: { value: new Vector3(0.97, 0.976, 0.98) }, uWallRad: { value: new Vector3(1, 1, 1) }, uView: { value: new Vector3(0, Math.sin(TILT), Math.cos(TILT)) },
    uFrame: { value: 0 },
  };
  for (const k of ['Sun', 'Lamp', 'Fill'] as const) {
    const s = SL[k.toLowerCase() as 'sun'];
    U[`u${k}Dir`] = { value: s.dir };
    U[`u${k}Col`] = { value: new Vector3() };
    U[`u${k}Mat`] = { value: s.mat };
    U[`u${k}P`] = { value: s.P };
    U[`u${k}B`] = { value: s.B };
    U[`u${k}Map`] = { value: s.rt.texture };
    U[`u${k}Cmp`] = { value: s.rt.depthTexture };
  }
  // 木纹：一个像素一个像素算出来（每条纹盖住多少就多深），不走 2D 画布——画布转贴图，有的浏览器要停下来等显卡。谁都绑这一张：用不用得着看料子
  const N = 512, px = new Uint8Array(N * N * 4);
  for (const [c, a, ph, w] of GRAIN) for (let j = 0; j < N; j++) {
    const x = (c + a * Math.sin(((j + 0.5) / N) * Math.PI * 2 + ph)) * N / 1024, hw = (w * 1.15 * N) / 2048;
    for (let i = Math.max(0, Math.floor(x - hw)); i < Math.min(N, x + hw); i++) {
      const k = ((N - 1 - j) * N + i) * 4 + 3;
      px[k] += Math.round((255 - px[k]) * (Math.min(i + 1, x + hw) - Math.max(i, x - hw)));
    }
  }
  const wood = new DataTexture(px, N, N);
  wood.minFilter = wood.magFilter = LinearFilter; wood.needsUpdate = true;
  const mats: ShaderMaterial[] = [];
  /** kind：0 物件、搁板（颜色和料子跟着顶点走） 6 正面印字的方块 7 墙。tex：木纹 / 印的字，铺在方块正面那一整块上 */
  const material = (kind: number, tex: Texture = wood) => {
    const sm = new ShaderMaterial({
      vertexShader: SCENE_VS, fragmentShader: SCENE_FS, defines: defs,
      uniforms: { ...U, uKind: { value: kind }, uRect: { value: [-T / 2, -T / 2, T, T] }, uGlyph: { value: tex } },
    });
    mats.push(sm);
    return sm;
  };
  const shadowMat = new ShaderMaterial({ vertexShader: SHADOW_VS, fragmentShader: SHADOW_FS, side: DoubleSide });

  // —— 墙（只投影子，不画颜色） ——
  const wall = new Mesh(new PlaneGeometry(1, 1), material(7));
  wall.frustumCulled = false;
  wall.renderOrder = 1;                  // 最后画：被货、搁板挡住的那些墙，深度一比就扔了，不白算三盏灯的影子
  scene.add(wall);

  // —— 货：每样一块立着的图标（没做图标的摆白瓷方块、正面印 glyph）。一样货一个网格，画一次 ——
  interface Placed { root: Object3D; prop: Prop; lift: number; liftH: number }
  const placed: Placed[] = [];
  const glyphTex = (ch: string) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '400 150px "Zero Hei SC", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei UI", sans-serif';
    x.fillText(ch, 128, 136);
    const t = new CanvasTexture(c); t.minFilter = LinearFilter; t.generateMipmaps = false;
    return t;
  };
  const plain = material(0);
  for (const it of items) {
    const prop = it.kind ? PROPS[it.kind]() : glyphTile();
    const root = new Object3D();
    const mesh = new Mesh(geom(prop.m), prop.glyph ? material(6, glyphTex(it.glyph)) : plain);
    mesh.rotation.y = prop.ry;
    mesh.position.x = prop.x0;
    root.add(mesh);
    scene.add(root);
    placed.push({ root, prop, lift: 0, liftH: prop.h });
  }
  // —— 搁板（每层一块） ——
  const boards: Mesh[] = [];

  // —— 叠帧用的几张图、铺满屏的三角形 ——
  const quadGeo = new BufferGeometry();
  quadGeo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quadScene = new Scene();
  const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const accMat = new ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: ACC_FS, uniforms: { uPrev: { value: null }, uCur: { value: null }, uW: { value: 1 } }, blending: NoBlending, depthTest: false, depthWrite: false });
  const blitMat = new ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: BLIT_FS, uniforms: { uTex: { value: null } }, blending: NoBlending, depthTest: false, depthWrite: false });
  const quad = new Mesh(quadGeo, blitMat);
  quad.frustumCulled = false;
  quadScene.add(quad);
  let frameRT: WebGLRenderTarget | null = null, accA: WebGLRenderTarget | null = null, accB: WebGLRenderTarget | null = null, moveRT: WebGLRenderTarget | null = null;
  // 动着的那几帧画多大（停下来照样叠成全尺寸的精修）。shrink：慢的机器先画小一点再放大；没有显卡的一上来就 0.6，别的掐表定（drawMove）。
  // crisp（v4.0）：彩色的边在像素粗的屏（电脑）上起锯齿，换成再小一号、开 4 倍抗锯齿的画法——有显卡的一帧一样快；拿处理器画的慢好几倍，掐表认出来、换回去。
  let shrink = tier === 'low' ? 0.6 : 1, crisp = false;
  const CRISP: Record<number, number> = { 1: 1, 0.7: 0.6, 0.5: 0.46 };
  /** 现在画多大、几倍抗锯齿 */
  const moveSize = (): [number, number] => (crisp && dpr < 2.5 && dpr * CRISP[shrink] < 1.6 ? [CRISP[shrink], 4] : [shrink, 0]);
  let moveScale = shrink;

  let L: Layout | null = null;
  let soloI = -1;
  let pw = 0, ph = 0;                    // 画布像素
  let dpr = o.dpr;
  const stats = { frames: 0, acc: 0, accN: ACC[tier].n, mode: 'none' as 'none' | 'move' | 'acc' | 'done', shadowMs: 0, drawMs: 0, lastMs: 0, moveScale: tier === 'low' ? 0.6 : 1 };

  function makeTargets() {
    for (const t of [frameRT, accA, accB]) t?.dispose();
    const opt = { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: false };
    frameRT = new WebGLRenderTarget(pw, ph, { ...opt, type: UnsignedByteType, depthBuffer: true });
    accA = new WebGLRenderTarget(pw, ph, { ...opt, type: half ? HalfFloatType : UnsignedByteType });
    accB = new WebGLRenderTarget(pw, ph, { ...opt, type: half ? HalfFloatType : UnsignedByteType });
    accValid = false;
    makeMove();
  }
  /** 动着的时候画的那张（比全尺寸小、或者开抗锯齿的时候才要） */
  function makeMove() {
    moveRT?.dispose();
    moveRT = null;
    const [s, n] = moveSize();
    stats.moveScale = moveScale = s;
    if (s < 1 || n) moveRT = new WebGLRenderTarget(Math.max(1, Math.round(pw * s)), Math.max(1, Math.round(ph * s)), { minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, type: UnsignedByteType, samples: n, resolveDepthBuffer: false });
  }

  /** 一厘米多少像素、每格摆哪、搁板多宽：全从 DOM 量来（page.ts 量好交进来） */
  function layout(next: Layout, nextDpr = dpr) {
    L = next; dpr = nextDpr;
    const npw = Math.max(1, Math.round(L.w * dpr)), nph = Math.max(1, Math.round(L.h * dpr));
    if (npw !== pw || nph !== ph) {
      pw = npw; ph = nph;
      renderer.setPixelRatio(1);
      renderer.setSize(pw, ph, false);
      makeTargets();
    }
    const s = L.s;
    const halfW = L.w / 2 / s, halfH = L.h / 2 / s;
    cam.left = -halfW; cam.right = halfW; cam.top = halfH; cam.bottom = -halfH;
    cam.near = 1; cam.far = 400;
    cam.position.set(0, Math.sin(TILT) * 150, Math.cos(TILT) * 150);
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // 屏幕 y（CSS 像素，从画布顶上往下）→ 搁板面的世界 y（让搁板前沿那条棱正好落在这一行线上）
    const lineToY = (line: number) => ((L!.h / 2 - line) / s + BOARD.d * Math.sin(TILT)) / Math.cos(TILT);
    const xOf = (px: number) => (px - L!.w / 2) / s;
    // 墙：盖满整个镜头
    wall.scale.set(halfW * 2 + 40, halfH * 2 / Math.cos(TILT) + 40, 1);
    wall.position.set(0, 0, 0);
    // 搁板
    for (const b of boards) { scene.remove(b); b.geometry.dispose(); }
    boards.length = 0;
    for (const r of L.rows) {
      const wcm = (r.x1 - r.x0) / s;
      const b = new Mesh(geom(paint(rbox(wcm, BOARD.t, BOARD.d, BOARD.r, 4), FIN.clay, '#F7F7F6')), plain);
      b.position.set(xOf((r.x0 + r.x1) / 2), lineToY(r.line) - BOARD.t / 2, BOARD.d / 2);
      scene.add(b);
      boards.push(b);
    }
    // 物件
    placed.forEach((p, i) => {
      const c = L!.cells[i];
      if (!c) { p.root.visible = false; return; }
      if (soloI < 0) p.root.visible = true;
      p.root.position.set(xOf(c.x), lineToY(c.line) + T / 2 + p.lift * 0.08 * p.liftH, p.prop.z0);
      p.root.updateMatrixWorld(true);
    });
    scene.updateMatrixWorld(true);
    for (const k of ['sun', 'lamp', 'fill'] as const) SL[k].dirty = true;
  }

  /** 物件抬起来几成（0..1，抬起来是它自己高度的 8%） */
  function setLift(i: number, v: number) {
    const p = placed[i];
    if (!p || !L) return;
    if (Math.abs(p.lift - v) < 1e-4) return;
    p.lift = v;
    const c = L.cells[i];
    const lineToY = (line: number) => ((L!.h / 2 - line) / L!.s + BOARD.d * Math.sin(TILT)) / Math.cos(TILT);
    p.root.position.y = lineToY(c.line) + T / 2 + v * 0.08 * p.liftH;
    p.root.updateMatrixWorld(true);
    for (const k of ['sun', 'lamp', 'fill'] as const) SL[k].dirty = true;
  }

  /** 光：方向、颜色、强弱。墙色（页面上那面 CSS 墙）由 page.ts 定好交进来：曝光按它反算，没影子的墙画出来正好是它 */
  // 强弱只看比例（曝光按墙反算）：天光、环境光给足（白屋子到处反光），影子是灰的不是黑的
  // 太阳低的时候照进屋里最深、最亮（早晚的影子最实），正午太阳高，照进来的少，屋里反光为主——太阳的强弱跟着高度角走
  const I = { sunLow: 1.62, sunNoon: 0.58, lamp: 0.84, fill: 0.12, ambTop: 0.8, ambBot: 0.6 };
  function setLight(l: DayLight, o2: { flicker?: number; wallHex: string }) {
    const sunOn = l.sun > 0.001, lampOn = l.lamp > 0.001;
    const sd = dirOf(l.az, l.el), ld = dirOf(l.lampAz, l.lampEl);
    if (!SL.sun.dir.equals(sd)) { SL.sun.dir.copy(sd); SL.sun.dirty = true; }
    if (!SL.lamp.dir.equals(ld)) { SL.lamp.dir.copy(ld); SL.lamp.dirty = true; }
    SL.sun.on = sunOn; SL.lamp.on = lampOn;
    const fk = o2.flicker ?? 1;
    const sunI = I.sunLow + (I.sunNoon - I.sunLow) * Math.min(1, Math.max(0, (l.el - 9) / 47));
    const sc = l.sunCol.map((v) => v * sunI * l.sun) as [number, number, number];
    const lc = l.lampCol.map((v) => v * I.lamp * l.lamp * fk) as [number, number, number];
    // 天光、环境光：白天是天的颜色，夜里是灯照满屋子反回来的暖光
    const fc = l.skyCol.map((v) => v * I.fill) as [number, number, number];
    const at = l.skyCol.map((v) => v * I.ambTop), ab = l.skyCol.map((v) => v * I.ambBot);
    (U.uSunCol.value as Vector3).set(...sc);
    (U.uLampCol.value as Vector3).set(...lc);
    (U.uFillCol.value as Vector3).set(...fc);
    (U.uAmbTop.value as Vector3).set(at[0], at[1], at[2]);
    (U.uAmbBot.value as Vector3).set(ab[0], ab[1], ab[2]);
    // 曝光：没影子的墙要正好是页面上那面墙的颜色（每个通道各算各的）。灯闪的时候也照这么算：墙不跟着闪，闪的是灯照出来的影子
    const rad = [0, 1, 2].map((c) => sc[c] * Math.max(0, sd.z) + lc[c] * Math.max(0, ld.z) + fc[c] * Math.max(0, FILL_DIR.z) + (at[c] + ab[c]) / 2);
    const css = [1, 3, 5].map((k) => parseInt(o2.wallHex.slice(k, k + 2), 16));
    const expo = rad.map((v, c) => toneInv(lin(css[c])) / Math.max(1e-5, v));
    (U.uExpo.value as Vector3).set(expo[0], expo[1], expo[2]);
    (U.uWall.value as Vector3).set(css[0] / 255, css[1] / 255, css[2] / 255);
    (U.uWallRad.value as Vector3).set(rad[0], rad[1], rad[2]);
  }

  // —— 深度图 ——
  const tmpV = new Vector3();
  const casterBox = () => {
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
    const grow = (m: Object3D) => m.traverse((x) => {
      const g = (x as Mesh).geometry as BufferGeometry | undefined;
      if (!g || !x.visible) return;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!;
      for (let k = 0; k < 8; k++) {
        tmpV.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(x.matrixWorld);
        lo.min(tmpV); hi.max(tmpV);
      }
    });
    for (const p of placed) if (p.root.visible) grow(p.root);
    for (const b of boards) grow(b);
    return { lo, hi };
  };
  const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function renderShadow(s: ShadowLight) {
    if (!L) return;
    const { lo, hi } = casterBox();
    const c = lo.clone().add(hi).multiplyScalar(0.5);
    const up = Math.abs(s.dir.y) > 0.98 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0);
    s.cam.position.copy(c).addScaledVector(s.dir, 200);
    s.cam.up.copy(up);
    s.cam.lookAt(c);
    s.cam.updateMatrixWorld(true);
    const view = s.cam.matrixWorldInverse;
    // xy：挡光的东西（外加最大的糊那一圈）；深度：挡光的东西 + 画面里看得见的那块墙
    const ex = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
    const take = (v: Vector3, xy: boolean) => {
      v.applyMatrix4(view);
      if (xy) { ex.x0 = Math.min(ex.x0, v.x); ex.x1 = Math.max(ex.x1, v.x); ex.y0 = Math.min(ex.y0, v.y); ex.y1 = Math.max(ex.y1, v.y); }
      ex.z0 = Math.min(ex.z0, v.z); ex.z1 = Math.max(ex.z1, v.z);
    };
    for (let k = 0; k < 8; k++) take(new Vector3(k & 1 ? hi.x : lo.x, k & 2 ? hi.y : lo.y, k & 4 ? hi.z : lo.z), true);
    const hw = (cam.right - cam.left) / 2 + 2, hh = (cam.top - cam.bottom) / 2 / Math.cos(TILT) + 2;
    for (const [x, y] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) take(new Vector3(x, y, 0), false);
    const pad = 1.5 + 18 * s.P[3];
    s.cam.left = ex.x0 - pad; s.cam.right = ex.x1 + pad; s.cam.bottom = ex.y0 - pad; s.cam.top = ex.y1 + pad;
    s.cam.near = -ex.z1 - 2; s.cam.far = -ex.z0 + 2;
    s.cam.updateProjectionMatrix();
    s.mat.copy(BIAS).multiply(s.cam.projectionMatrix).multiply(view);
    const wx = s.cam.right - s.cam.left, wy = s.cam.top - s.cam.bottom;
    s.P[0] = s.cam.far - s.cam.near; s.P[1] = 1 / wx; s.P[2] = 1 / wy;
    const texel = Math.max(wx, wy) / s.size;
    s.B[0] = texel * 0.9; s.B[1] = texel * 1.2 + 0.01;
    wall.visible = false;
    scene.overrideMaterial = shadowMat;
    renderer.setRenderTarget(s.rt);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear(true, true, false);
    renderer.render(scene, s.cam);
    renderer.setClearColor(0x000000, 0);
    scene.overrideMaterial = null;
    wall.visible = true;
    s.dirty = false;
  }
  function shadows() {
    const t0 = performance.now();
    for (const k of ['sun', 'lamp', 'fill'] as const) {
      const s = SL[k];
      // 灯没开也要先画一回：着色器里三张图都绑着，没画过的深度图绑上去是错的类型
      if (s.dirty && (s.on || k === 'fill' || !s.inited)) { renderShadow(s); s.inited = true; }
    }
    stats.shadowMs = performance.now() - t0;
  }

  // —— 画 ——
  const HAL = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  function jitter(k: number) {
    cam.updateProjectionMatrix();
    if (k > 0) {
      const jx = HAL(k, 2) - 0.5, jy = HAL(k, 3) - 0.5;
      cam.projectionMatrix.elements[12] += (2 * jx) / pw;
      cam.projectionMatrix.elements[13] += (2 * jy) / ph;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
  }
  /** 动着的一帧。
   *  只是光在走（开场一扫、快进一天、灯闪）：画进一张图，跟上一帧按 45% 混（每帧换噪声角度、挪半个像素）——软影子的噪点在动的时候也压下去，
   *  停下来接着叠，不从头来；物件在动（抬起来）：直接画到画布上，不混（混了物件会拖影）。低档先画小一点再放大。 */
  let moveTimed = 0, bare = 0, best = Infinity, emaN = 0, accValid = false;
  function drawMove(ema = false) {
    if (!L) return;
    const t0 = performance.now();
    shadows();
    if (ema && frameRT && accA && accB) {
      jitter(emaN + 1);
      U.uFrame.value = emaN + 1;
      const target = moveRT ?? frameRT;
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
      quad.material = accMat;
      accMat.uniforms.uPrev.value = accA.texture;
      accMat.uniforms.uCur.value = target.texture;
      accMat.uniforms.uW.value = accValid ? 0.45 : 1;
      renderer.setRenderTarget(accB);
      renderer.render(quadScene, quadCam);
      [accA, accB] = [accB, accA];
      accValid = true;
      emaN++;
      present();
      jitter(0);
      stats.acc = 1;                     // 停下来以后接着这张叠（下一张按一半混进去）
    } else {
      jitter(0);
      U.uFrame.value = 0;
      if (moveRT && moveScale < 1) {
        renderer.setRenderTarget(moveRT);
        renderer.render(scene, cam);
        quad.material = blitMat;
        blitMat.uniforms.uTex.value = moveRT.texture;
        renderer.setRenderTarget(null);
        renderer.render(quadScene, quadCam);
      } else {
        renderer.setRenderTarget(null);
        renderer.render(scene, cam);
      }
      stats.acc = 0;
      accValid = false;
    }
    // 头几帧掐一回真表（读回一个像素，等显卡画完）。头三帧定大小：一帧超过 45 毫秒画 0.7 倍、超过 90 画一半。
    // 再两帧试抗锯齿：第三帧是不开的底，后两帧里快的那帧要是多出六成，换回去（头两帧不拿来比：浏览器正跟着墙色重刷整页）
    if (tier !== 'low' && stats.frames > 0 && (moveTimed < 3 || (ema && moveTimed < 5))) {
      moveTimed++;
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = performance.now() - t0, was = String(moveSize());
      if (moveTimed <= 3) {
        shrink = Math.min(shrink, ms > 90 ? 0.5 : ms > 45 ? 0.7 : 1);
        crisp = moveTimed === 3;
        bare = ms;
      } else {
        best = Math.min(best, ms);
        if (moveTimed === 5 || ms > 4 * bare) crisp = best < 1.6 * bare + 4;
        if (!crisp) moveTimed = 5;
      }
      if (String(moveSize()) !== was) makeMove();
    }
    stats.frames++;
    stats.mode = 'move';
    stats.lastMs = stats.drawMs = performance.now() - t0;
  }
  /** 停下来以后叠一张；show：叠完马上放到画布上（进度式），否则等叠够了再一次放上去 */
  function accumulate(show: boolean) {
    if (!L || !frameRT || !accA || !accB) return true;
    const t0 = performance.now();
    shadows();
    const k = stats.acc;
    jitter(k);
    U.uFrame.value = k;
    renderer.setRenderTarget(frameRT);
    renderer.render(scene, cam);
    // 平均：新的一帧按 1/(k+1) 混进去
    quad.material = accMat;
    accMat.uniforms.uPrev.value = accA.texture;
    accMat.uniforms.uCur.value = frameRT.texture;
    accMat.uniforms.uW.value = 1 / (k + 1);
    renderer.setRenderTarget(accB);
    renderer.render(quadScene, quadCam);
    [accA, accB] = [accB, accA];
    accValid = true;
    stats.acc = k + 1;
    stats.frames++;
    const done = stats.acc >= stats.accN;
    if (show || done) present();
    stats.mode = done ? 'done' : 'acc';
    jitter(0);
    stats.lastMs = performance.now() - t0;
    return done;
  }
  function present() {
    quad.material = blitMat;
    blitMat.uniforms.uTex.value = accA!.texture;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }
  function restartAcc() { stats.acc = 0; stats.mode = 'acc'; }

  /** 每样物件在画面上的包围盒（CSS 像素，相对画布左上角）：验收对齐字、量影子用；face：方块正面的左上、右上、左下三个角在哪（验收把正面扳平了跟真图标比） */
  function boxes() {
    if (!L) return [];
    const v = new Vector3();
    return placed.map((p) => {
      if (!p.root.visible) return null;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      p.root.traverse((x) => {
        const g = (x as Mesh).geometry as BufferGeometry | undefined;
        if (!g) return;
        const pos = g.getAttribute('position');
        for (let k = 0; k < pos.count; k++) {
          v.fromBufferAttribute(pos, k).applyMatrix4(x.matrixWorld).project(cam);
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
        }
      });
      const toX = (n: number) => (n + 1) / 2 * L!.w, toY = (n: number) => (1 - n) / 2 * L!.h;
      const face = [[-1, 1], [1, 1], [-1, -1]].map(([x, y]) => { v.set((x * T) / 2, (y * T) / 2, 0).applyMatrix4(p.root.children[0].matrixWorld).project(cam); return [toX(v.x), toY(v.y)] as [number, number]; });
      return { x: toX(x0), y: toY(y1), w: toX(x1) - toX(x0), h: toY(y0) - toY(y1), face };
    });
  }

  /** 调试（?solo=slug）：货架上只摆这一样（量「影子对」用：早晚斜照的时候邻居的影子会拖进这一格） */
  function solo(i: number) {
    soloI = i;
    placed.forEach((p, k) => { p.root.visible = k === i; });
    for (const k of ['sun', 'lamp', 'fill'] as const) SL[k].dirty = true;
  }

  function dispose() {
    for (const t of [frameRT, accA, accB, moveRT, SL.sun.rt, SL.lamp.rt, SL.fill.rt]) t?.dispose();
    scene.traverse((x) => { const m = x as Mesh; if (m.geometry) m.geometry.dispose(); });
    for (const m of mats) m.dispose();
    renderer.dispose();
  }

  return {
    renderer, gl, stats, layout, setLift, setLight, drawMove, accumulate, present, restartAcc, boxes, solo, dispose, placed, wall,
    get size() { return { pw, ph, dpr }; },
    get dirty() { return SL.sun.dirty || SL.lamp.dirty || SL.fill.dirty; },
    cellCm: CELL,
  };
}

export type Shelf = ReturnType<typeof createShelf>;
export type { RawMesh };

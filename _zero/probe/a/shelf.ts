// v3.9 白昼杂货铺的货架（3D）：白墙、白搁板、六样白色小物件晒太阳，影子是真的，跟着访客手机上的钟走。
// 这个文件只管画；什么时候画、光在哪、手指鼠标的事在 ./page.ts。three 跟首页共用一份（同一个 chunk），这里只用首页本来就用的那几样类
// （外加一个正交镜头），几何体在 ./geo.ts 里自己捏。
//
// 画法（见 ./glsl.ts）：三盏投影的光（太阳、夜灯、天光）各一张深度图 + PCSS 软影子；墙只输出「影子」，底色交给页面上的 CSS 墙。
// 动的时候（开场那一扫、快进一天、物件抬起来）每帧直接画到画布上；停下来以后叠 N 帧（每帧换一个噪声角度、镜头挪半个像素）取平均，半秒内补成精修的。
// 没东西在动就一帧都不画。尺寸一变就整套渲染目标重建（首页 v3.3.1 的教训），不 setSize。
import {
  DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector3, WebGLRenderTarget, WebGLRenderer, HalfFloatType, BufferGeometry,
  Float32BufferAttribute, CanvasTexture, Object3D, type Texture,
} from 'three';
import { geom, rbox, bounds, type Mesh as RawMesh } from './geo';
import { PROPS, glyphBox, type Prop, type PropKind, type Mat } from './props';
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
/** 材质：albedo（线性）、高光 */
const MATS: Record<Mat | 'board', { a: [number, number, number]; spec: number; kind: number }> = {
  clay: { a: [0.86, 0.855, 0.84], spec: 0.05, kind: 0 },
  board: { a: [0.9, 0.9, 0.895], spec: 0.03, kind: 0 },
  red: { a: [0.8, 0.062, 0.024], spec: 0.1, kind: 1 },          // #E8472B 的线性值
  orange: { a: [0.8, 0.062, 0.024], spec: 0.16, kind: 2 },
  steel: { a: [0.56, 0.58, 0.61], spec: 0, kind: 3 },
  mirror: { a: [1, 1, 1], spec: 0, kind: 4 },
  paper: { a: [0.76, 0.77, 0.775], spec: 0.02, kind: 5 },
  glyph: { a: [0.86, 0.855, 0.84], spec: 0.05, kind: 6 },
};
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
  // 一个着色器程序（开场只编一次）：材质的不同靠 uKind 这个 uniform 分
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
    uSkyTint: { value: new Vector3(0.82, 0.88, 0.95) }, uFrame: { value: 0 },
    uMirrorC: { value: new Vector3() }, uMirrorR: { value: 3.4 },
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
  const mats = new Map<string, ShaderMaterial>();
  // 没字的盒子也得给 uGlyph 一张图（空的）
  const blank = new CanvasTexture(document.createElement('canvas'));
  const material = (m: Mat | 'board' | 'wall', extra: Record<string, { value: unknown }> = {}) => {
    const key = m + (extra.uGlyph ? ':' + (extra.uGlyph.value as Texture).id : '');
    const hit = mats.get(key);
    if (hit && !extra.uRect) return hit;
    const spec = m === 'wall' ? { a: [1, 1, 1], spec: 0, kind: 7 } : MATS[m];
    const sm = new ShaderMaterial({
      vertexShader: SCENE_VS, fragmentShader: SCENE_FS, side: DoubleSide,
      defines: defs,
      uniforms: { ...U, uKind: { value: spec.kind }, uAlbedo: { value: new Vector3(...spec.a) }, uSpec: { value: spec.spec }, uRect: { value: [0, 0, 1, 1] }, uGlyph: { value: blank }, ...extra },
    });
    if (!extra.uRect) mats.set(key, sm);
    return sm;
  };
  const shadowMat = new ShaderMaterial({ vertexShader: SHADOW_VS, fragmentShader: SHADOW_FS, side: DoubleSide });

  // —— 墙（只投影子，不画颜色） ——
  const wall = new Mesh(new PlaneGeometry(1, 1), material('wall'));
  wall.frustumCulled = false;
  scene.add(wall);

  // —— 六样物件（没捏的摆白盒子、正面印 glyph） ——
  interface Placed { root: Object3D; prop: Prop; lift: number; liftH: number; mirror?: Mesh }
  const placed: Placed[] = [];
  const glyphTex = (ch: string) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '400 176px "Zero Hei SC", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei UI", sans-serif';
    x.fillText(ch, 128, 136);
    const t = new CanvasTexture(c); t.minFilter = LinearFilter; t.generateMipmaps = false;
    return t;
  };
  for (const it of items) {
    const prop = it.kind ? PROPS[it.kind]() : glyphBox();
    const root = new Object3D();
    let mirror: Mesh | undefined;
    for (const part of prop.parts) {
      let mat: ShaderMaterial;
      if (part.mat === 'glyph') {
        const b = bounds(part.m);
        mat = material('glyph', { uGlyph: { value: glyphTex(it.glyph) }, uRect: { value: [b.lo[0], b.lo[1], b.hi[0] - b.lo[0], b.hi[1] - b.lo[1]] } });
      } else mat = material(part.mat);
      const mesh = new Mesh(geom(part.m), mat);
      root.add(mesh);
      if (part.mat === 'mirror') mirror = mesh;
    }
    scene.add(root);
    placed.push({ root, prop, lift: 0, liftH: prop.h, mirror });
  }
  // —— 搁板（每层一块） ——
  const boards: Mesh[] = [];
  const boardMat = material('board');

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
  /** 动着的那几帧画多大（低档机器先画小一点再放大，停下来照样叠成全尺寸的精修） */
  let moveScale = tier === 'low' ? 0.6 : 1;

  let L: Layout | null = null;
  let soloI = -1;
  let pw = 0, ph = 0;                    // 画布像素
  let dpr = o.dpr;
  const stats = { frames: 0, acc: 0, accN: ACC[tier].n, mode: 'none' as 'none' | 'move' | 'acc' | 'done', shadowMs: 0, drawMs: 0, lastMs: 0, moveScale: tier === 'low' ? 0.6 : 1 };

  function makeTargets() {
    for (const t of [frameRT, accA, accB, moveRT]) t?.dispose();
    moveRT = null;
    const opt = { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: false };
    frameRT = new WebGLRenderTarget(pw, ph, { ...opt, type: UnsignedByteType, depthBuffer: true });
    accA = new WebGLRenderTarget(pw, ph, { ...opt, type: half ? HalfFloatType : UnsignedByteType });
    accB = new WebGLRenderTarget(pw, ph, { ...opt, type: half ? HalfFloatType : UnsignedByteType });
    accValid = false;
    if (moveScale < 1) moveRT = new WebGLRenderTarget(Math.max(1, Math.round(pw * moveScale)), Math.max(1, Math.round(ph * moveScale)), { minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, type: UnsignedByteType });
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
      const b = new Mesh(geom(rbox(wcm, BOARD.t, BOARD.d, BOARD.r, 4)), boardMat);
      b.position.set(xOf((r.x0 + r.x1) / 2), lineToY(r.line) - BOARD.t / 2, BOARD.d / 2);
      scene.add(b);
      boards.push(b);
    }
    // 物件
    placed.forEach((p, i) => {
      const c = L!.cells[i];
      if (!c) { p.root.visible = false; return; }
      if (soloI < 0) p.root.visible = true;
      p.root.position.set(xOf(c.x), lineToY(c.line) + p.lift * 0.08 * p.liftH, p.prop.z0);
      p.root.updateMatrixWorld(true);
      if (p.mirror) {
        const bs = p.mirror.geometry.boundingSphere!;
        (U.uMirrorC.value as Vector3).copy(bs.center).applyMatrix4(p.mirror.matrixWorld);
        U.uMirrorR.value = bs.radius;
      }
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
    p.root.position.y = lineToY(c.line) + v * 0.08 * p.liftH;
    p.root.updateMatrixWorld(true);
    if (p.mirror) (U.uMirrorC.value as Vector3).copy(p.mirror.geometry.boundingSphere!.center).applyMatrix4(p.mirror.matrixWorld);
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
    (U.uSkyTint.value as Vector3).set(...(l.lamp > 0.5 ? [0.93, 0.89, 0.84] : [0.8 + 0.1 * l.warm, 0.87, 0.95]) as [number, number, number]);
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
  let moveTimed = 0, emaN = 0, accValid = false;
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
      if (moveRT) {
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
    // 头几帧掐一回真表（读回一个像素，等显卡画完）：一帧超过 45 毫秒，动的时候改画小一点
    if (moveTimed < 3 && stats.frames > 0) {
      moveTimed++;
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = performance.now() - t0;
      if (ms > 45 && moveScale > 0.6) { moveScale = ms > 90 ? 0.5 : 0.7; makeTargets(); accValid = false; stats.moveScale = moveScale; }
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

  /** 每样物件在画面上的包围盒（CSS 像素，相对画布左上角）：验收对齐字、量影子用 */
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
      return { x: toX(x0), y: toY(y1), w: toX(x1) - toX(x0), h: toY(y0) - toY(y1) };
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
    for (const m of mats.values()) m.dispose();
    renderer.dispose();
  }

  return {
    renderer, gl, stats, layout, setLift, setLight, drawMove, accumulate, present, restartAcc, boxes, solo, dispose,
    get size() { return { pw, ph, dpr }; },
    get dirty() { return SL.sun.dirty || SL.lamp.dirty || SL.fill.dirty; },
    cellCm: CELL,
  };
}

export type Shelf = ReturnType<typeof createShelf>;
export type { RawMesh };

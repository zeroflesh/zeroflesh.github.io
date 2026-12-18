// 造物之门的画面：一望无际的黑水，地平线正中一道门（两扇黑石门），门后一盏光。
// 往下滑，门里一样一样往外生东西：日、环、鲸、器、律；第七幕「开天」：门推到全开，自己裂开，几百块石头升天变成满天的星，
// 五种颜色从五样造物身上散开铺成星云，造物散到整片天上，镜头从水面一路升进天里，水面成了一面镜子。
// 这个文件只管画：滚动、字、声音、进去、天上的名字在 ../home/home.ts。three.js 跟这个文件一起异步加载，不挡首屏。
// v3.2：底子换成墨蓝（tune.ts 的 INK，画面里没有纯黑）；「目录」快进（fly：进度自己走到 7，滚动位置跟着走）；
// 每帧把五样造物在屏幕上的位置量出来（marks：天上的名字挂在它们旁边、点造物本身也能进）；指着哪样，哪样亮一点（setHot）。
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, Color, CustomBlending, DepthTexture, DoubleSide, Float32BufferAttribute, FrontSide,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearSRGBColorSpace, Matrix3, Matrix4, Mesh, OneFactor, OneMinusSrcColorFactor, PerspectiveCamera,
  PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, SphereGeometry, UnsignedByteType, Vector2, Vector3,
  Vector4, WebGLRenderTarget, WebGLRenderer, ZeroFactor, type Object3D,
} from 'three';
import * as G from './glsl';
import { H, W, T, DIST, Z_FRONT, CELL, clusters, blocks } from './layout';
import { TIERS, type Tier, EXPOSURE, OPENER_MS, FF_MS, SMOOTH_S, HITSTOP_MS, SECTION_HEX, NEB_I, INK, REST_PS, DUST, PHONE_GL, QUALITY, GALAXY, fadeOf, hexToLinear, hexToUnit, kaiOf, reflOf } from './tune';
import { RIV_AT, RIV_SHAPE, HAZE_FRAG, HAZE_READ, GALAXY_VERT, GALAXY_FRAG, riverFit } from './river';
import { createStardust, type ItemDef, type Lang } from './stardust';
import { createWords, type Box } from './words';
import { computeState, type State, type V3, type Q, type Fin, EYE, DC, COL, WHALE_L, WHALE_R, qMat, qRot, cl, ss, mix, RING_R, BUILT } from './timeline';
import { footprints, scan, gapBox, type Foot } from './marks';
import { createGlobe } from './globe';

export interface GenesisOpts {
  host: HTMLElement;             // 画布铺满它；--monof（门占屏高多少）从它的 CSS 读
  reduced: boolean;              // prefers-reduced-motion：不放开场，每幕直接摆到位
  seen: boolean;                 // 这次会话看过开场了：1.5 秒快进
  freezeP?: number | null;       // 调试 / 截图：进度定在这里（?act=）
  freezeT?: number | null;       // 调试 / 截图：时钟定在这里（?t=）
  startP?: number | null;        // 从栏目页按「后退」回来：不放开场，直接摆在离开时那个进度（天上那片天）
  tier?: Tier | null;            // 调试 / 截图：力气定在这一档（?tier=）
  nMoons: number;                // 环上几颗小月（= 杂货铺货架上几样工具）
  onLost?: () => void;           // 3D 丢了、又建不回来
  busy?: () => boolean;          // v3.6：用户在动（自己走、手势没完、手指按着）：这时候不预热、不量帧、不换档
  fpsMore?: () => string;        // v3.6：?fps 读数多一行（home.ts 给：上一次自己走「离手 → 到位」几秒、中途被打断几回）
  globe?: HTMLCanvasElement | null;   // v3.8：页尾门牌底下那颗小地球的画布（./globe.ts；开场预热、档位、时钟跟画面一起）
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** 屏幕上的一样造物（CSS 像素，相对画布左上角）：中心、大致半径；鲸多一根从头到尾的轴；环、轨道多一圈采样点 */
export interface Mark { x: number; y: number; r: number; front: boolean; ax?: number; ay?: number; bx?: number; by?: number; pts?: number[] }
/** 一道轨道画出来的那一截在屏幕上的采样点（x, y 交替）和每个点的参数 u（世界坐标用 orbitPoint 再算） */
export interface Arc { j: number; u: number[]; pts: number[] }
export interface Marks { ok: boolean; sun: Mark; ring: Mark; whale: Mark; arm: Mark; arcs: Arc[] }
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 猜这台机器有多大力气：独显、新 Mac → 高；核显、手机 → 中；软件渲染、老核显 → 低 */
function guessTier(renderer: WebGLRenderer, phone: boolean): Tier {
  let r = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { /* 拿不到就按中档 */ }
  if (/swiftshader|llvmpipe|software|basic render|lavapipe/i.test(r)) return 'low';
  if (phone) return /mali-[gt]?[1-6]\d\b|adreno.*\b[1-5]\d\d\b|powervr/i.test(r) ? 'low' : 'mid';
  if (/nvidia|geforce|quadro|radeon|rx ?\d|apple m\d|apple gpu|arc\b/i.test(r)) return 'high';
  if (/intel/i.test(r)) return /iris|xe\b|arc/i.test(r) ? 'mid' : 'low';
  return 'mid';
}

export function createGenesis(opts: GenesisOpts) {
  const { host } = opts;
  const canvas = document.createElement('canvas');
  canvas.className = 'gl';
  canvas.setAttribute('aria-hidden', 'true');
  const phone = Math.min(screen.width, screen.height) < 600 || matchMedia('(pointer: coarse)').matches;
  // v3.5：手机（粗指针、小屏）直接画在画布上（画布自己四倍多重采样），字在同一遍里画、按画面的深度被挡住；画面和字一个分辨率（tune.ts 的 PHONE_GL）。
  // 电脑照 v3.3：画布按原生分辨率（清楚的字画在这一层上）；画面本身照档位降分辨率画进 sceneRT（四倍多重采样，抗锯齿在那儿做），再放大铺满画布。
  // ?rt 手机上也走画面那张图（验收、对比用）；?direct 电脑上也直接画
  const direct = /[?&]direct\b/.test(location.search) || (phone && !/[?&]rt\b/.test(location.search));
  const renderer = new WebGLRenderer({ canvas, antialias: direct, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  // 底色是墨蓝（不是纯黑）：画布还没画第一帧的那一下也是它。输出不做色彩转换，所以直接把 sRGB 的值当「线性」写进去
  const inkSky = hexToUnit(INK.sky);
  const inkClear = new Color().setRGB(inkSky[0], inkSky[1], inkSky[2], LinearSRGBColorSpace);
  renderer.setClearColor(inkClear, 1);
  host.prepend(canvas);

  const guessed = guessTier(renderer, phone);
  // v3.5：开头定下来的档（同一次访问记住：再打开、从栏目页回来直接用这一档，不再量、不再变）。v3.6 多记一个：试画最重那几幕要多少毫秒（?fps 看）
  const QKEY = 'zero.q';
  let saved: { tier: Tier; dpr: number; cost?: number } | null = null;
  try { const v = JSON.parse(sessionStorage.getItem(QKEY) || 'null'); if (v && TIERS[v.tier as Tier] && v.dpr > 0.3 && v.dpr <= 3) saved = v; } catch { /* 存不了就每回量 */ }
  let tier: Tier = opts.tier ?? saved?.tier ?? guessed;
  // 验收用：?dpr=0.3 把画面分辨率压得很低（没有显卡的机器上一帧要几百毫秒，量「停手 200 毫秒」这种手感时先让帧快起来）
  const dprQ = (() => { const m = /[?&]dpr=([\d.]+)/.exec(location.search); const v = m ? parseFloat(m[1]) : NaN; return v > 0.05 && v <= 3 ? v : null; })();
  const dprCap = (t: Tier) => (direct ? PHONE_GL.dpr[t] : TIERS[t].dprMax);
  let dpr = dprQ ?? Math.min(window.devicePixelRatio || 1, dprCap(tier), opts.tier == null && saved ? saved.dpr : 9);
  let textDpr = dprQ ?? Math.max(dpr, Math.min(window.devicePixelRatio || 1, DUST.textDprMax[tier]));

  const scene = new Scene();
  const camera = new PerspectiveCamera(33, 1, 1, 6000);
  camera.position.set(0, EYE, 0);
  // v3.3：画面画进这张图（照档位的分辨率、多重采样、带深度：清楚的字按它判断造物在不在字前面），再放大铺满画布
  let sceneRT: WebGLRenderTarget | null = null;
  // v3.3.1：尺寸变了不用 setSize。画过以后再 setSize，这张多重采样 + 深度图的画在核显上（ANGLE / D3D11）整张变黑，只剩字
  // （Song 电脑 11-28 实测：自动降分辨率、拉窗口都黑，刷新才好）。所以尺寸一变就丢掉旧的，照开头的样子新建一张
  const makeSceneRT = (w: number, h: number) => {
    const rt = new WebGLRenderTarget(w, h, { samples: 4, type: UnsignedByteType, depthBuffer: true, depthTexture: new DepthTexture(w, h) });
    rt.texture.minFilter = LinearFilter;
    rt.texture.magFilter = LinearFilter;
    rt.texture.generateMipmaps = false;
    return rt;
  };
  if (!direct) {
    try {
      sceneRT = makeSceneRT(2, 2);
    } catch (e) { console.warn(e); sceneRT = null; }
  }
  const blitScene = new Scene();
  const blitMat = new ShaderMaterial({ uniforms: { tColor: { value: sceneRT?.texture ?? null } }, vertexShader: G.BLIT_VERT, fragmentShader: G.BLIT_FRAG, depthTest: false, depthWrite: false });
  {
    const bg = new BufferGeometry();
    bg.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const bm = new Mesh(bg, blitMat);
    bm.frustumCulled = false;
    blitScene.add(bm);
  }
  const textScene = new Scene();
  const mirrorOnly: Object3D[] = [];

  const holeD = clusters.map((c) => new Vector4(-W / 2 + c.c0 * CELL, c.r0 * CELL, -W / 2 + (c.c1 + 1) * CELL, (c.r1 + 1) * CELL));
  const secCol = SECTION_HEX.map((h) => hexToLinear(h));

  // —— 共用的 uniform（几个材质指向同一批对象，改一处全改）——
  const U = {
    uTime: { value: 0 },
    uLight: { value: 0 },
    uLightCol: { value: new Vector3(1, 1, 1) },
    uExposure: { value: EXPOSURE },
    uPixAng: { value: 0.0007 },
    uCamPos: { value: new Vector3() },
    uMirror: { value: 0 },
    uOpen: { value: 0 },
    uDawn: { value: 0 },
    uFlood: { value: 0 },
    uDark: { value: 0 },
    uHole: { value: clusters.map(() => new Vector4()) },
    uHoleCol: { value: clusters.map(() => new Vector4()) },
    uLights: { value: [0, 1, 2, 3, 4, 5].map(() => new Vector4(0, 0, 0, 1)) },
    uLightC: { value: [0, 1, 2, 3, 4, 5].map(() => new Vector4()) },
    // 第七幕「开天」
    uRise: { value: 0 },
    uCrack: { value: 0 },
    uGone: { value: 0 },
    uSky: { value: 0 },
    uRiseW: { value: 1 },
    uFive: { value: secCol.map((c) => new Vector3(c[0], c[1], c[2])) },
    uFin: { value: new Vector4(0.24, 0.5, 1.6, 0) },
    // v3.2：这个世界的暗（墨蓝）。门另给一档更暗的，在 doorMat 里盖掉
    uInk: { value: new Vector3(...inkSky) },
    // v3.7「开天」压成一色靛蓝（glsl.ts 的 kaiGrade）走到哪了；千手院的太阳那几样另给 uGoldK = 1（留暖金）
    uKai: { value: 0 },
    uGoldK: { value: 0 },
  };
  const COMMON = G.COMMON, FRAGC = G.COMMON + G.FRAG;
  // v4.1 银河（river.ts）：天和星点指向同一批对象。hazeRT：光雾和尘带存成的那张图（下面 hazeStep 画）
  const hazeRT = new WebGLRenderTarget(2, 2, { type: UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const RV = {
    uRiv: { value: new Vector4(0, 0, 1, 0) }, uRivK: { value: new Vector4(0, 1, 1, 0) },
    uWin: { value: Array.from({ length: 7 }, () => new Vector4(0, 0, 1e4, 1e4)) }, uWhale: { value: new Vector4() },
    uHaze: { value: hazeRT.texture }, uHazeB: { value: new Vector4(0, 0, 1, 1) },
  };
  const additive = (m: ShaderMaterial) => {
    m.transparent = true;
    m.depthWrite = false;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor; m.blendDst = OneFactor;
    m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor;
    m.side = DoubleSide;
    // v3.5：加法混合、不写深度，正反面一遍画完跟分两遍画一模一样。three 对「透明 + 双面」默认分两遍画、每遍还要重新挑一次着色器（每帧几十次），省掉
    m.forceSinglePass = true;
    return m;
  };

  // —— 天 + 水 ——
  const worldGeo = new BufferGeometry();
  worldGeo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const reflRT = new WebGLRenderTarget(4, 4, { type: UnsignedByteType, depthBuffer: true });
  const worldMat = new ShaderMaterial({
    uniforms: {
      ...U, uInvProj: { value: new Matrix4() }, uCamWorld: { value: new Matrix4() }, uRes: { value: new Vector2(1, 1) },
      uRefl: { value: reflRT.texture }, uReflOn: { value: 1 }, uHorizon: { value: 0 }, uReach: { value: 0 },
      uShock: { value: new Vector4() }, uShockI: { value: 0 }, uGrid: { value: 0 }, uGridR: { value: 0 },
      uGridCol: { value: new Vector3(...COL.law) }, uGap: { value: 0 }, uFloodB: { value: 0 },
      uCalm: { value: 0 }, uNeb: { value: 0 }, uNebI: { value: 1 }, uNebQ: { value: 2 },
      uNebSrc: { value: [0, 1, 2, 3, 4].map(() => new Vector4()) }, uTextWin: { value: new Vector4(0, -0.2, 0.6, 0.15) },
      uInkW: { value: new Vector3(...hexToUnit(INK.water)) }, uScreenH: { value: 1 },
      ...RV, uRiver: { value: 0 }, uFine: { value: 1 }, uCssPx: { value: 0.002 },
    },
    vertexShader: G.WORLD_VERT,
    fragmentShader: FRAGC + G.WORLD_FRAG,
    depthTest: false, depthWrite: false,
  });
  const world = new Mesh(worldGeo, worldMat);
  world.frustumCulled = false;
  world.renderOrder = -10;
  scene.add(world);

  // —— 门 ——
  const box = new BoxGeometry(1, 1, 1);
  const instGeo = () => {
    const g = new InstancedBufferGeometry();
    g.setIndex(box.getIndex());
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    return g;
  };
  const list = blocks();
  const doorGeo = instGeo();
  const aRand = new Float32Array(list.length * 4), aInfo = new Float32Array(list.length * 4);
  list.forEach((b, i) => { aRand.set(b.rand, i * 4); aInfo.set([b.cluster, b.edge, b.col, b.row], i * 4); });
  doorGeo.setAttribute('aRand', new InstancedBufferAttribute(aRand, 4));
  doorGeo.setAttribute('aInfo', new InstancedBufferAttribute(aInfo, 4));
  doorGeo.instanceCount = list.length;
  const doorMat = new ShaderMaterial({
    uniforms: {
      ...U, uOut: { value: [0, 0, 0, 0, 0] }, uOutTo: { value: clusters.map(() => new Vector3()) },
      uHoleD: { value: holeD }, uSeam: { value: 0 }, uSlitI: { value: 0 },
      uInk: { value: new Vector3(...hexToUnit(INK.door)) },   // 门比底色更暗：暗里更暗的一块
    },
    vertexShader: COMMON + G.DOOR_VERT,
    fragmentShader: FRAGC + G.DOOR_FRAG,
  });
  const door = new Mesh(doorGeo, doorMat);
  door.frustumCulled = false;
  scene.add(door);

  // —— 造物的碎石 ——
  const r = rng(20261127);
  function chipGeo(N: number, extra?: (g: InstancedBufferGeometry) => void) {
    const g = instGeo();
    const seed = new Float32Array(N * 4), idx = new Float32Array(N);
    const perm = Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    for (let i = 0; i < N; i++) { seed.set([r(), r(), r(), r()], i * 4); idx[i] = perm[i] / N; }
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    g.setAttribute('aIdx', new InstancedBufferAttribute(idx, 1));
    g.instanceCount = N;
    extra?.(g);
    return g;
  }
  function chipMat(body: string, N: number, glow: V3, hot: number, more: Record<string, { value: unknown }> = {}) {
    return new ShaderMaterial({
      uniforms: {
        ...U, uN: { value: N }, uForm: { value: 0 }, uC: { value: new Vector3() }, uScale: { value: 1 },
        uGlowCol: { value: new Vector3(...glow) }, uGlow: { value: 0 }, uHot: { value: hot }, uCDark: { value: 0 }, uEmit: { value: 0 }, uBright: { value: 1 }, ...more,
      },
      vertexShader: COMMON + G.CHIP_HEAD + body + G.CHIP_MAIN,
      fragmentShader: FRAGC + G.CHIP_FRAG,
    });
  }
  const NMAX = TIERS.high;
  const gold = () => ({ value: 1 });   // v3.7「开天」里留暖金（千手院的太阳）
  const sunMat = chipMat(G.SUN_CHIP, NMAX.sun, COL.sun, 1, { uShape: { value: new Vector3(1, 1, 1) }, uSpin: { value: 0 }, uGoldK: gold() });
  const sunChips = new Mesh(chipGeo(NMAX.sun), sunMat);
  const ringMat = chipMat(G.RING_CHIP, NMAX.ring, COL.ring, 0, { uRot: { value: new Matrix3() }, uSpin: { value: 0 } });
  const ringChips = new Mesh(chipGeo(NMAX.ring), ringMat);
  const whaleMat = chipMat(G.WHALE_CHIP, NMAX.whale, COL.life, 0, {
    uSwim: { value: -1 }, uSettle: { value: 0 }, uWRot: { value: new Matrix3() }, uDC: { value: new Vector3(...DC) }, uWR: { value: WHALE_R },
    uWave: { value: 0.25 },
  });
  const whale = new Mesh(chipGeo(NMAX.whale), whaleMat);
  const armMat = chipMat(G.ARM_CHIP, NMAX.arm, COL.fire, 1, {
    uBlast: { value: 0 }, uRA: { value: new Matrix3() }, uRB: { value: new Matrix3() }, uRC: { value: new Matrix3() }, uHeatA: { value: 1 },
  });
  const arm = new Mesh(chipGeo(NMAX.arm), armMat);
  // 小月：每颗 26 块（3×3×3 去掉正中那块）
  const nM = Math.max(0, Math.min(8, opts.nMoons));
  const moonCells: number[] = [];
  for (let m = 0; m < nM; m++) for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) moonCells.push(m, x, y, z);
  const moonGeo = instGeo();
  moonGeo.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(moonCells), 4));
  moonGeo.setAttribute('aIdx', new InstancedBufferAttribute(new Float32Array(moonCells.length / 4), 1));
  moonGeo.instanceCount = moonCells.length / 4;
  const moonMat = chipMat(G.MOON_CHIP, 1, COL.ring, 0, {
    uMoon: { value: Array.from({ length: 8 }, () => new Vector4()) }, uMoonHi: { value: new Array(8).fill(0) },
  });
  const moons = new Mesh(moonGeo, moonMat);
  // 太阳的芯子
  const coreMat = new ShaderMaterial({
    uniforms: { ...U, uC: sunMat.uniforms.uC, uScale: sunMat.uniforms.uScale, uShape: sunMat.uniforms.uShape, uHeat: { value: 1 }, uGlowCol: { value: new Vector3(...COL.sun) }, uBright: sunMat.uniforms.uBright, uGoldK: gold() },
    vertexShader: COMMON + G.CORE_VERT,
    fragmentShader: FRAGC + G.CORE_FRAG,
  });
  const core = new Mesh(new SphereGeometry(1, 40, 24), coreMat);
  const chipMeshes = [sunChips, ringChips, whale, arm, moons, core];
  for (const m of chipMeshes) { m.frustumCulled = false; m.visible = false; scene.add(m); }

  // —— 火舌（一千道）——
  const quad = (() => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    return g;
  })();
  const flareGeo = new InstancedBufferGeometry();
  flareGeo.setIndex(quad.getIndex());
  flareGeo.setAttribute('position', quad.getAttribute('position'));
  {
    const N = NMAX.flares, seed = new Float32Array(N * 4), idx = new Float32Array(N);
    for (let i = 0; i < N; i++) { seed.set([r(), r(), r(), r()], i * 4); idx[i] = i / N; }
    flareGeo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    flareGeo.setAttribute('aIdx', new InstancedBufferAttribute(idx, 1));
    flareGeo.instanceCount = N;
  }
  const flareMat = additive(new ShaderMaterial({
    uniforms: {
      ...U, uN: { value: NMAX.flares }, uC: sunMat.uniforms.uC, uScale: sunMat.uniforms.uScale, uSpin: sunMat.uniforms.uSpin,
      uIgnite: { value: 0 }, uFlare: { value: 0 }, uGlowCol: { value: new Vector3(...COL.sun) }, uGoldK: gold(),
    },
    vertexShader: COMMON + G.FLARE_VERT,
    fragmentShader: FRAGC + G.FLARE_FRAG,
  }));
  const flares = new Mesh(flareGeo, flareMat);
  flares.frustumCulled = false;
  flares.visible = false;
  flares.renderOrder = 4;
  scene.add(flares);

  // —— 线：三道轨道 + 鲸的星座 ——
  const res = new Vector2(1, 1);
  function lineGeo(segs: [V3, V3, number][]) {
    const A: number[] = [], B: number[] = [], Tt: number[] = [], S: number[] = [], Uu: number[] = [], idx: number[] = [];
    segs.forEach(([a, b, u], i) => {
      for (const [t, s] of [[0, -1], [0, 1], [1, -1], [1, 1]] as const) { A.push(...a); B.push(...b); Tt.push(t); S.push(s); Uu.push(u); }
      const o = i * 4;
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(A, 3));
    g.setAttribute('aA', new Float32BufferAttribute(A, 3));
    g.setAttribute('aB', new Float32BufferAttribute(B, 3));
    g.setAttribute('aT', new Float32BufferAttribute(Tt, 1));
    g.setAttribute('aSide', new Float32BufferAttribute(S, 1));
    g.setAttribute('aU', new Float32BufferAttribute(Uu, 1));
    g.setIndex(idx);
    return g;
  }
  function lineMat(col: V3, width: number) {
    return additive(new ShaderMaterial({
      uniforms: { ...U, uM: { value: new Matrix4() }, uRes: { value: res }, uWidth: { value: width }, uLineCol: { value: new Vector3(...col) }, uLineI: { value: 0 }, uDraw: { value: 0 } },
      vertexShader: COMMON + G.LINE_VERT,
      fragmentShader: FRAGC + G.LINE_FRAG,
    }));
  }
  const circle: [V3, V3, number][] = [];
  const NS = 220;
  for (let i = 0; i < NS; i++) {
    const a0 = (i / NS) * Math.PI * 2, a1 = ((i + 1) / NS) * Math.PI * 2;
    circle.push([[Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a1), 0, Math.sin(a1)], i / NS]);
  }
  const orbitG = lineGeo(circle);
  const orbitLines = [0, 1, 2].map(() => {
    const m = new Mesh(orbitG, lineMat(COL.law, 1));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 5;
    scene.add(m);
    return m;
  });
  // 星座：鲸最后那个姿势上的十二个点（跟着色器里 spine() 停下来那一支同一个公式）
  const wRad = (u: number) => 0.088 * Math.sqrt(ss(0, 0.16, u)) * mix(1, 0.1, ss(0.36, 0.9, u));
  const sp = (u: number, up: number): V3 => {
    const L = WHALE_L;
    return [L * (0.5 - u), L * (0.035 * Math.sin(Math.PI * u) - 0.02 * u * u) + up * wRad(u) * L, 0];
  };
  const J: V3[] = [
    sp(0, 0), sp(0.1, 0.9), sp(0.2, 1), sp(0.42, 1), [sp(0.7, 1)[0], sp(0.7, 1)[1] + WHALE_L * 0.03, 0], sp(0.88, 1),
    [sp(1, 0)[0] - 6, sp(1, 0)[1] + WHALE_L * 0.07, 0], [sp(1, 0)[0] - 6, sp(1, 0)[1] - WHALE_L * 0.06, 0],
    sp(0.62, -0.9), [sp(0.4, -1)[0] - 18, sp(0.4, -1)[1] - WHALE_L * 0.11, 0], sp(0.24, -0.95), sp(0.07, -0.8),
  ];
  const JL: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [5, 7], [5, 8], [8, 10], [10, 9], [10, 11], [11, 0]];
  const constLine = new Mesh(lineGeo(JL.map(([a, b], i) => [J[a], J[b], i / JL.length])), lineMat(COL.life, 0.8));
  constLine.frustumCulled = false; constLine.visible = false; constLine.renderOrder = 5;
  scene.add(constLine);
  const jointGeo = new BufferGeometry();
  jointGeo.setAttribute('position', new Float32BufferAttribute(J.flat(), 3));
  jointGeo.setAttribute('aOrd', new Float32BufferAttribute(J.map((_, i) => i / J.length), 1));
  const jointMat = additive(new ShaderMaterial({
    uniforms: { ...U, uM: constLine.material instanceof ShaderMaterial ? (constLine.material as ShaderMaterial).uniforms.uM : { value: new Matrix4() }, uReveal: { value: 0 }, uPx: { value: 7 }, uJointCol: { value: new Vector3(...COL.life) } },
    vertexShader: COMMON + G.JOINT_VERT,
    fragmentShader: FRAGC + G.JOINT_FRAG,
  }));
  const joints = new Points(jointGeo, jointMat);
  joints.frustumCulled = false; joints.visible = false; joints.renderOrder = 6;
  scene.add(joints);

  // —— 星：先排在水上格网的交点上，再各自松开，散成一片真的星空 ——
  const starGeo = new BufferGeometry();
  {
    const N = NMAX.stars, seed = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) seed[i] = r();
    starGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(N * 3), 3));
    starGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
  }
  const starMat = additive(new ShaderMaterial({
    uniforms: { ...U, uStarOn: { value: 0 }, uStarFree: { value: 0 }, uGridC: { value: new Vector3(0, 0, Z_FRONT - T / 2) }, uPxScale: { value: 900 }, uNarrowR: { value: 0 }, uStarCol: { value: new Vector3(...COL.law) } },
    vertexShader: COMMON + G.STAR_VERT,
    fragmentShader: FRAGC + G.STAR_FRAG,
  }));
  const stars = new Points(starGeo, starMat);
  stars.frustumCulled = false; stars.visible = false; stars.renderOrder = 3;
  scene.add(stars);

  // —— 第七幕：门上的石头炸成的星（每颗星记着它是哪块石头炸出来的；按档位截断，剩下的还是均匀分在每块石头上）——
  const skyGeo = new BufferGeometry();
  {
    const N = NMAX.skyStars;
    const free = list.filter((b) => b.cluster < 0);   // 门上五撮早在第二到第六幕飞走了，剩下的才升天
    const blk = new Float32Array(N * 4), blk2 = new Float32Array(N * 4), seed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const b = free[i % free.length];
      blk.set([b.col, b.row, b.rand[0], b.rand[1]], i * 4);
      blk2.set([b.rand[2], b.rand[3], r(), r()], i * 4);
      seed.set([r(), r(), r(), r()], i * 4);
    }
    skyGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(N * 3), 3));
    skyGeo.setAttribute('aBlk', new Float32BufferAttribute(blk, 4));
    skyGeo.setAttribute('aBlk2', new Float32BufferAttribute(blk2, 4));
    skyGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
    // v3.3：那句话的落点（字形排好以后填进来）。每 5 颗里 2 颗去聚那句话：按档位截断以后比例照旧
    skyGeo.setAttribute('aMot', new Float32BufferAttribute(new Float32Array(N * 4), 4));
    skyGeo.setAttribute('aMotG', new Float32BufferAttribute(new Float32Array(N * 3), 3));
  }
  const motU = {
    uMotA: { value: new Vector3() }, uMotR: { value: new Vector3(1, 0, 0) }, uMotU: { value: new Vector3(0, 1, 0) }, uMotN: { value: new Vector3(0, 0, 1) },
    uMotF: { value: 0 }, uMotLang: { value: 0 }, uMote: { value: DUST.mote },
  };
  const skyMat = additive(new ShaderMaterial({
    uniforms: { ...U, uPxScale: starMat.uniforms.uPxScale, ...motU },
    vertexShader: COMMON + G.SKYSTAR_VERT,
    fragmentShader: FRAGC + G.SKYSTAR_FRAG,
  }));
  const skyStars = new Points(skyGeo, skyMat);
  skyStars.frustumCulled = false; skyStars.visible = false; skyStars.renderOrder = 3;
  scene.add(skyStars);

  // —— v4.1 银河、纵深：几万颗星，位置在显卡上按编号现算（river.ts），一个坐标都不用传 ——
  const galGeo = new BufferGeometry();
  {
    const n = GALAXY.n.high, id = new Float32Array(GALAXY.galaxies + n.near + n.mid + n.far);
    for (let i = 0; i < id.length; i++) id[i] = i;
    galGeo.setAttribute('aId', new Float32BufferAttribute(id, 1));   // 只有编号
  }
  const galMat = additive(new ShaderMaterial({
    uniforms: {
      ...U, ...RV, uLay: { value: new Vector4() }, uBox: { value: new Vector4(-1, -1, 1, 1) }, uSpan: { value: new Vector4(-1, 1, 0.002, 60) },
      uStarIn: { value: 0 }, uDeepIn: { value: 0 }, uDpr: { value: 1 }, uScreenH: worldMat.uniforms.uScreenH, uLook: { value: new Vector2() }, uFin: worldMat.uniforms.uFin,
    },
    vertexShader: COMMON + RIV_AT + HAZE_READ + RIV_SHAPE + GALAXY_VERT,
    fragmentShader: FRAGC + GALAXY_FRAG,
  }));
  galMat.blendDst = OneMinusSrcColorFactor;   // 滤色：叠在光雾上往白里走，怎么叠都不过曝
  const galaxy = new Points(galGeo, galMat);
  galaxy.frustumCulled = false; galaxy.visible = false; galaxy.renderOrder = 2;
  scene.add(galaxy);
  // 河贴在无穷远、不动：光雾和尘带开场分成几条、一帧一条画进一张图（热身那一阵），之后每帧只查图。屏幕变了（河跟着重新摆）就重画
  const hazeMesh = new Mesh(worldGeo, new ShaderMaterial({ uniforms: RV, vertexShader: G.WORLD_VERT, fragmentShader: RIV_AT + RIV_SHAPE + HAZE_FRAG, depthTest: false, depthWrite: false }));
  hazeMesh.frustumCulled = false;
  const HAZE_N = 4;
  let hazeK = HAZE_N;      // 画到第几条了
  const hazeLeft = () => HAZE_N - hazeK;
  function hazeStep() {
    const x = Math.round((hazeRT.width * hazeK) / HAZE_N), x1 = Math.round((hazeRT.width * (hazeK + 1)) / HAZE_N);
    hazeK++;
    hazeRT.scissor.set(x, 0, x1 - x, hazeRT.height);
    hazeRT.scissorTest = true;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(hazeRT);
    renderer.render(hazeMesh, camera);
    renderer.setRenderTarget(null);
    renderer.autoClear = ac;
  }

  // —— 光晕贴片 ——
  const glowGeo = new InstancedBufferGeometry();
  const pq = new PlaneGeometry(1, 1);
  glowGeo.setIndex(pq.getIndex());
  glowGeo.setAttribute('position', pq.getAttribute('position'));
  glowGeo.setAttribute('aId', new InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5, 6, 7]), 1));
  glowGeo.instanceCount = 8;
  const gP = Array.from({ length: 8 }, () => new Vector4()), gC = Array.from({ length: 8 }, () => new Vector4()), gS = Array.from({ length: 8 }, () => new Vector2(1, 1));
  const glowMat = additive(new ShaderMaterial({
    uniforms: { ...U, uGP: { value: gP }, uGC: { value: gC }, uGS: { value: gS }, uRound: { value: 0 } },
    vertexShader: COMMON + G.GLOW_VERT,
    fragmentShader: FRAGC + G.GLOW_FRAG,
  }));
  const glows = new Mesh(glowGeo, glowMat);
  glows.frustumCulled = false; glows.renderOrder = 7;
  scene.add(glows);

  // —— 浮尘 ——
  const dustGeo = new BufferGeometry();
  {
    const N = NMAX.dust, seed = new Float32Array(N * 4);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N * 4; i++) seed[i] = rnd();
    dustGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(N * 3), 3));
    dustGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
  }
  const dustMat = additive(new ShaderMaterial({
    uniforms: { ...U, uBox: { value: new Vector3(34, 20, 150) }, uPxScale: { value: 800 } },
    vertexShader: COMMON + G.DUST_VERT,
    fragmentShader: FRAGC + G.DUST_FRAG,
  }));
  dustMat.blending = AdditiveBlending;
  const dust = new Points(dustGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 8;
  scene.add(dust);

  // —— v3.3 星尘字：清楚的字（原生分辨率那一遍）、水里的倒影（倒影那遍）、从造物身上掉下来聚成字的碎块（主场景）——
  // v3.6：搭字（算字形图集、搭网格）分段做，用户在动的时候先停（idleWait）：字反正要等停下来热完才露面，别在走的时候抢主线程
  const idleWait = async () => { while (!!opts.busy?.()) await new Promise((r) => requestAnimationFrame(r)); };
  const sd = createStardust({ scene, textScene, U, depth: () => sceneRT?.depthTexture ?? null, mirrorOnly, hwDepth: direct, idle: idleWait });
  const words = createWords({
    dust: sd,
    poseCam: (p, cam, dClock) => poseCam(p, cam, dClock),
    size: () => size,
    reduced: opts.reduced,
    textDpr: () => (sceneRT ? textDpr : dpr),
    nebTint: (p) => nebTint(p),
  });
  let textOn = !/[?&]still\b/.test(location.search);
  // v3.8 页尾那颗小地球：自己一块画布、自己一个 WebGL（主画布滑过「开天」以后整个往上走了，页尾在它下面）。
  // 时钟跟画面一个（?t= 定住就定住），减少动效不转；开场预热里建好、编好、画一回（下面 queueExtra）；档位跟着画面（低档少画点）
  const globe = opts.globe ? createGlobe({ canvas: opts.globe, reduced: opts.reduced, freezeT: opts.freezeT ?? null }) : null;

  // —— 档位 ——
  function applyTier() {
    globe?.setTier(tier);
    const t = TIERS[tier];
    (sunChips.geometry as InstancedBufferGeometry).instanceCount = t.sun;
    (ringChips.geometry as InstancedBufferGeometry).instanceCount = t.ring;
    (whale.geometry as InstancedBufferGeometry).instanceCount = t.whale;
    (arm.geometry as InstancedBufferGeometry).instanceCount = t.arm;
    flareGeo.instanceCount = t.flares;
    starGeo.setDrawRange(0, t.stars);
    skyGeo.setDrawRange(0, t.skyStars);
    {
      const n = GALAXY.n[tier], g0 = GALAXY.galaxies;
      (galMat.uniforms.uLay.value as Vector4).set(g0, g0 + n.near, g0 + n.near + n.mid, g0 + n.near + n.mid + n.far);
      galGeo.setDrawRange(0, g0 + n.near + n.mid + n.far);
    }
    worldMat.uniforms.uNebQ.value = t.nebula;
    dustGeo.setDrawRange(0, t.dust);
    dpr = dprQ ?? Math.min(window.devicePixelRatio || 1, dprCap(tier));
    textDpr = dprQ ?? Math.max(dpr, Math.min(window.devicePixelRatio || 1, DUST.textDprMax[tier]));
    sd.setBudget(DUST.tierK[tier]);
  }
  applyTier();
  // 手机：这次访问里退到过的倍率，别被上面那句顶回这一档的最高倍率（施工单 465）
  if (direct && dprQ == null && opts.tier == null && saved) dpr = Math.min(dpr, saved.dpr);

  // —— 版面 ——
  let size = { w: 1, h: 1 };
  let tanHero = 0.3, tanAct = 0.3, aspect = 1, narrow = 0;
  function readMonof() {
    const v = parseFloat(getComputedStyle(host).getPropertyValue('--monof'));
    return v > 0 ? v : 0.38;
  }
  function layout(force = false) {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    // iPhone 地址栏收放只改几十像素高：不重建画布（只在宽变了、或者高变了 120 像素以上时重排）
    if (!force && w === size.w && Math.abs(h - size.h) < 120) return;
    const resized = w !== size.w || h !== size.h;
    size = { w, h };
    aspect = w / h;
    narrow = clamp((1 - aspect) / (1 - 0.46));
    const monof = readMonof();
    tanHero = H / (2 * DIST * monof);
    // 竖着的手机：各幕把视角放宽一点，环、轨道别太出屏
    tanAct = Math.max(tanHero, (175 / (900 * aspect)) * 0.86);
    camera.aspect = aspect;
    renderer.setPixelRatio(sceneRT ? textDpr : dpr);
    renderer.setSize(w, h, false);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (sceneRT && (sceneRT.width !== bw || sceneRT.height !== bh)) {
      const old = sceneRT;
      sceneRT = makeSceneRT(bw, bh);
      blitMat.uniforms.tColor.value = sceneRT.texture;
      old.depthTexture?.dispose();
      old.dispose();
    }
    // 字摆在哪只跟版面（CSS 像素）有关：只换分辨率（降档）不重排（重排一回手机上几十毫秒）
    if (resized) words.markDirty();
    worldMat.uniforms.uRes.value.set(bw, bh);
    worldMat.uniforms.uScreenH.value = bh;
    res.set(bw, bh);
    const s = TIERS[tier].refl;
    reflRT.setSize(Math.max(2, Math.round(bw * s)), Math.max(2, Math.round(bh * s)));
    starMat.uniforms.uNarrowR.value = narrow;
  }
  const ro = new ResizeObserver(() => layout());
  ro.observe(host);
  window.addEventListener('orientationchange', () => setTimeout(() => layout(true), 250));
  layout(true);
  renderer.clear();   // 第一帧画出来之前那一下：墨蓝，不闪黑

  // —— 进度：开场（时间）+ 滚动（平滑）+ 顿帧 + 「目录」快进 ——
  const back = opts.startP != null && opts.freezeP == null ? clamp(opts.startP, 1, 7) : null;
  let target = back ?? 1;
  let ps = back ?? 1;
  let opener = opts.reduced || opts.freezeP != null || back != null ? 1 : 0;
  let openT0 = -1;
  let ff: { from: number; t0: number } | null = null;
  let hitUntil = 0;
  let clock = opts.freezeT ?? 3;
  let P = opts.freezeP ?? back ?? (opts.reduced ? 1 : 0);
  let st: State = computeState(P, clock, { narrow, aspect, tanV: tanHero, tanAct }, nM);
  let breathT0 = -1;
  // 手机竖屏：那句话下面那截天够不够摆浑天仪（home.ts 量好告诉这里），浑天仪摆在那截天正中
  const phoneLay = { tall: 1, band: -0.33 };
  function setPhone(tall: boolean, band: number) { phoneLay.tall = tall ? 1 : 0; phoneLay.band = band; }
  function setTarget(p: number) { target = clamp(p, 1, 7); if (opener < 1 && target > 1.02 && driven == null) fastForward(); }
  // v3.6：开场快进是要看着走的：还没热完就先一口气热完再快进（warmNow）
  function fastForward() { if (ff || opener >= 1) return; ff = { from: opener, t0: performance.now() }; warmNow(); }
  // v3.3：进度交给 ../home/glide.ts 逐帧推（停手以后自己走到展示位置、点刻度、「目录」快进……一套走法）。
  // drive(p)：这一帧起进度就是 p（不再平滑地追滚动；开场没走完就连开场一起）；drive(null)：还给滚动，从现在这里接着追，不跳。
  // jump(p)：一下子摆到 p（落定、减少动效、从栏目页后退回来）。
  let driven: number | null = null;
  function drive(p: number | null) {
    if (p == null) {
      if (driven == null) return;
      driven = null;
      ps = Math.max(1, P);
      // 开场还没走完就被叫停：开场接着从这里快进完（滚动位置还在最上面）
      if (opener < 1) { ff = { from: opener, t0: performance.now() }; warmNow(); }
      return;
    }
    if (opts.freezeP != null) return;
    driven = clamp(p, 0, 7);
    ff = null;
  }
  function jump(p: number) {
    if (opts.freezeP != null) return;
    driven = null;
    P = clamp(p, 0, 7);
    ps = target = clamp(p, 1, 7);
    if (P >= 1) { opener = 1; ff = null; }
    hitUntil = 0;
  }
  /** 第五幕顿帧（自己走的时候由 glide 叫）：真实时间里停 HITSTOP_MS，声音照响 */
  function hitstop() { hitUntil = performance.now() + HITSTOP_MS; onHitstop?.(); }
  /** 减少动效：落到最近的展示位置（跟 tune.ts 的 REST_PS 一张表） */
  function snapReduced(p: number) {
    let b: number = REST_PS[0];
    for (const r of REST_PS) if (Math.abs(r - p) < Math.abs(b - p)) b = r;
    return b;
  }

  // —— 视差、进去 ——
  const par = new Vector2(), parGoal = new Vector2();
  function setParallax(x: number, y: number) { parGoal.set(clamp(x, -1, 1), clamp(y, -1, 1)); }
  let dive: { to: Vector3; t0: number; ms: number; hold: number; resolve: () => void; onProgress?: (s: number) => void } | null = null;
  function enter(to: V3, ms: number, onProgress?: (s: number) => void, hold = 1) {
    return new Promise<void>((resolve) => {
      if (opts.reduced) { resolve(); return; }
      dive = { to: new Vector3(...to), t0: performance.now(), ms, hold, resolve, onProgress };
    });
  }
  function reset() { dive = null; U.uExposure.value = EXPOSURE; }

  // （v3.1 首屏门上那五撮能指、能点的暗门，v3.2 连代码一起拿干净了：首屏只有门）
  const tmp = new Vector3();
  function project(p: V3, cam: PerspectiveCamera = camera) {
    tmp.set(p[0], p[1], p[2]).project(cam);
    return { x: ((tmp.x + 1) / 2) * size.w, y: ((1 - tmp.y) / 2) * size.h, front: tmp.z < 1 && tmp.z > -1 };
  }

  // —— 天上：五样造物在屏幕上的位置（天上的名字挂在旁边、点造物本身也能进）。每帧镜头摆好以后量一次 ——
  const blankMark = (): Mark => ({ x: 0, y: 0, r: 0, front: false });
  const marks: Marks = { ok: false, sun: blankMark(), ring: blankMark(), whale: blankMark(), arm: blankMark(), arcs: [] };
  const axV = new Vector3(), upV = new Vector3();
  /** 世界里半径 rw 的一个球，在屏幕上大概多大（按镜头朝右那个方向量） */
  function screenR(c: V3, rw: number, cam: PerspectiveCamera = camera) {
    const a = project(c, cam);
    axV.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(rw);
    const b = project([c[0] + axV.x, c[1] + axV.y, c[2] + axV.z], cam);
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  function setMark(m: Mark, c: V3, rw: number, cam: PerspectiveCamera = camera) {
    const a = project(c, cam);
    m.x = a.x; m.y = a.y; m.front = a.front; m.r = screenR(c, rw, cam);
  }
  /** 第 j 道轨道上参数 u（0..1 一圈）那个点的世界坐标：跟画线的那个矩阵一样算 */
  function orbitPoint(j: number, u: number, s: State = st): V3 {
    const o = s.orbits[j];
    const a = u * Math.PI * 2;
    const v = qRot(o.q, [o.R * Math.cos(a), 0, o.R * Math.sin(a)]);
    return [o.c[0] + v[0], o.c[1] + v[1], o.c[2] + v[2]];
  }
  function measure(s: State, cam: PerspectiveCamera = camera, out: Marks = marks) {
    out.ok = s.fam > 0.5;
    if (!out.ok) return;
    // 日：本体半径 46 × scale（火舌再往外甩一点，名字贴着火舌外沿）
    setMark(out.sun, s.sun.c, 46 * s.sun.scale * 1.25, cam);
    // 器（浑天仪）：最外那道环 66 × scale
    setMark(out.arm, s.arm.c, 66 * s.arm.scale * 1.08, cam);
    // 环：一圈 24 个点（斜着的椭圆），中心、外接半径
    {
      const m = out.ring;
      setMark(m, s.ring.c, RING_R * s.ring.scale, cam);
      const pts: number[] = [];
      let rr = 0;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const v = qRot(s.ring.rot, [RING_R * s.ring.scale * Math.cos(a), 0, RING_R * s.ring.scale * Math.sin(a)]);
        const q = project([s.ring.c[0] + v[0], s.ring.c[1] + v[1], s.ring.c[2] + v[2]], cam);
        pts.push(q.x, q.y);
        rr = Math.max(rr, Math.hypot(q.x - m.x, q.y - m.y));
      }
      m.pts = pts;
      m.r = rr;
    }
    // 鲸：从头到尾一根轴（脊背沿着自己的 x 轴，头在 +x），身子粗约体长的 0.1
    {
      const m = out.whale;
      const L = WHALE_L * s.whale.scale;
      const h = qRot(s.whale.rot, [L * 0.5, 0, 0]);
      const c = s.whale.c;
      const a = project([c[0] + h[0], c[1] + h[1], c[2] + h[2]], cam);
      const b = project([c[0] - h[0], c[1] - h[1], c[2] - h[2]], cam);
      m.ax = a.x; m.ay = a.y; m.bx = b.x; m.by = b.y;
      m.x = (a.x + b.x) / 2; m.y = (a.y + b.y) / 2; m.front = a.front && b.front;
      m.r = screenR(c, L * 0.1, cam);
    }
    // 轨道：每道画出来的那一截（参数 0..draw），每 1/96 圈一个点
    out.arcs.length = 0;
    s.orbits.forEach((o, j) => {
      if (o.draw <= 0.01 || o.I <= 0.01) return;
      const u: number[] = [], pts: number[] = [];
      const n = Math.max(2, Math.ceil(o.draw * 96));
      for (let i = 0; i <= n; i++) {
        const uu = (i / n) * o.draw;
        const q = project(orbitPoint(j, uu, s), cam);
        if (!q.front) continue;
        u.push(uu); pts.push(q.x, q.y);
      }
      out.arcs.push({ j, u, pts });
    });
  }
  /** v3.6：进度 p 那一刻（不带漂移、视差、往里扎）五样造物在屏幕上的位置和那一刻的状态——另起一台镜头量，不碰正在画的那台。
   *  开场拿它把天上名字找落点那段程序先空跑几遍（头一回跑的时候浏览器还没把它编快，第一遍进「开天」那一下顿一下，第二遍就没了） */
  const dcam = new PerspectiveCamera(33, 1, 1, 6000);
  const dryMarks: Marks = { ok: false, sun: blankMark(), ring: blankMark(), whale: blankMark(), arm: blankMark(), arcs: [] };
  function marksFor(p: number) {
    const s = poseCam(p, dcam);
    measure(s, dcam, dryMarks);
    return { marks: dryMarks, state: s, cam: dcam };
  }

  // —— 指着哪样造物（天上的名字、造物本身），哪样亮一点：0 日 1 环 2 鲸 3 器 4 轨道 ——
  let measureMs = 0;   // 每帧量这五样花多少毫秒（滑动平均，验收看）
  const hot = [0, 0, 0, 0, 0];
  let hotGoal = -1;
  function setHot(k: number) { hotGoal = k; }
  function clusterPoint(k: number): V3 {
    const d = holeD[k];
    return [(d.x + d.z) / 2, (d.y + d.w) / 2, Z_FRONT];
  }

  // —— 把一帧的状态放进 uniform ——
  const m4 = new Matrix4(), m4b = new Matrix4(), qq = new Quaternion(), v3 = new Vector3(), v3b = new Vector3();
  const setM3 = (m: Matrix3, q: Q) => m.fromArray(qMat(q));
  function trs(out: Matrix4, c: V3, q: Q, s: number) {
    qq.set(q[0], q[1], q[2], q[3]);
    return out.compose(v3.set(c[0], c[1], c[2]), qq, v3b.set(s, s, s));
  }
  // 门上那撮的窗跟着门扇转，再投回门面那个平面（天上那层光按它画窗里的颜色）
  function holeOnPlane(k: number, out: Vector4) {
    const d = holeD[k];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const e = camera.position;
    for (const [x, y] of [[d.x, d.y], [d.z, d.y], [d.x, d.w], [d.z, d.w]]) {
      const side = x < 0 ? -1 : 1;
      const a = -side * U.uOpen.value;
      const hx = side * W / 2;
      const rx = hx + Math.cos(a) * (x - hx), rz = Z_FRONT - Math.sin(a) * (x - hx);
      const t = (Z_FRONT - e.z) / (rz - e.z);
      const qx = e.x + (rx - e.x) * t, qy = e.y + (y - e.y) * t;
      x0 = Math.min(x0, qx); x1 = Math.max(x1, qx); y0 = Math.min(y0, qy); y1 = Math.max(y1, qy);
    }
    out.set(x0, y0, x1, y1);
  }

  // —— 第七幕：最后那个镜头的屏幕坐标（x 乘宽高比），星云、留暗的那块天都按它算 ——
  // 星云挂在无穷远，只认方向：从现在这个镜头看过去那样造物在哪个方向，就从天上那个方向散开（升到最后正好落在它身后）
  function finScreen(f: Fin, p: V3): [number, number] {
    const e = camera.position;
    const dx = p[0] - e.x, dy = p[1] - e.y, dz = p[2] - e.z;
    const c = Math.cos(f.pitch), sn = Math.sin(f.pitch);
    const vy = c * dy + sn * dz, vz = -sn * dy + c * dz;
    const iz = 1 / Math.max(-vz, 1);
    return [(dx * iz) / f.tanV, (vy * iz) / f.tanV + f.shift];
  }
  /** v3.3：把一台镜头摆到进度 p 的展示样子（不带漂移、视差、往里扎），返回那一刻的状态。星尘字在展示位置上量造物、挑字的位置用 */
  function poseCam(p: number, cam: PerspectiveCamera, dClock = 0): State {
    const s = computeState(p, clock + dClock, { narrow, aspect, tanV: mix(tanHero, tanAct, ss(1, 1.3, p)), tanAct, tall: phoneLay.tall, band: phoneLay.band }, nM);
    cam.aspect = aspect;
    cam.position.set(0, s.camY, Z_FRONT + s.camD);
    cam.rotation.set(s.pitch, 0, 0);
    cam.fov = (2 * Math.atan(s.tanV) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = -(2 * s.hzf - 1);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
    return s;
  }
  /** v3.3：第七幕天上这一点被星云照成什么颜色（显示空间）：五样造物各把自己的颜色往外散（跟着色器里星云的颜色一个算法，不带云的纹理） */
  const FIVE = SECTION_HEX.map((h) => hexToUnit(h));
  function nebTint(p: V3): [number, number, number] {
    const n = worldMat.uniforms.uNeb.value as number;
    if (n <= 0 || !st) return [0.92, 0.93, 0.96];
    const S = finScreen(st.fin, p);
    const src = worldMat.uniforms.uNebSrc.value as Vector4[];
    let r = FIVE[4][0] * 0.05, g = FIVE[4][1] * 0.05, b = FIVE[4][2] * 0.05, ws = 0.05;
    for (let k = 0; k < 5; k++) {
      const sr = src[k];
      let sp = clamp((n - sr.z) / Math.max(1 - sr.z, 0.01));
      sp = sp * sp * (3 - 2 * sp);
      const hr = mix(0.06, (k === 4 ? 1.5 : 0.62) * clamp((st.fin.aspect + 0.45) / 2.05, 0.38, 1), sp);
      const dd = Math.hypot(S[0] - sr.x, (S[1] - sr.y) * 1.15);
      const wk = Math.exp(-Math.pow(dd / hr, 2)) * sr.w;
      r += FIVE[k][0] * wk * wk; g += FIVE[k][1] * wk * wk; b += FIVE[k][2] * wk * wk; ws += wk * wk;
    }
    r /= ws; g /= ws; b /= ws;
    const m = Math.max(r, g, b, 1e-3);
    const k = mix(0, 1, n);
    return [mix(0.92, r / m, k), mix(0.93, g / m, k), mix(0.96, b / m, k)];
  }
  /** v3.4 验收：进度 p、时钟 t 那一刻（不带漂移、视差、往里扎），四样造物在屏幕上的外圈（marks.ts）、门的框、地平线。
   *  另起一台镜头量，不碰正在画的那台；只算数不画，一格不到 0.1 毫秒，验收脚本一口气量几万格 */
  const mcam = new PerspectiveCamera(33, 1, 1, 6000);
  const mv = new Vector3(), mxv = new Vector3();
  function marksAt(p: number, t: number) {
    const s = poseCam(p, mcam, t - clock);
    const pr = (q: V3) => { mv.set(q[0], q[1], q[2]).project(mcam); return { x: ((mv.x + 1) / 2) * size.w, y: ((1 - mv.y) / 2) * size.h, front: mv.z < 1 && mv.z > -1 }; };
    const rad = (c: V3, rw: number) => {
      const a = pr(c);
      mxv.setFromMatrixColumn(mcam.matrixWorld, 0).multiplyScalar(rw);
      const b = pr([c[0] + mxv.x, c[1] + mxv.y, c[2] + mxv.z]);
      return Math.hypot(b.x - a.x, b.y - a.y);
    };
    const feet: Foot[] = footprints(s, pr, rad);
    const d0 = pr([-W * 0.62, -2, Z_FRONT]), d1 = pr([W * 0.62, H * 1.06, Z_FRONT]);
    const door = { x: Math.min(d0.x, d1.x), y: Math.min(d0.y, d1.y), w: Math.abs(d1.x - d0.x), h: Math.abs(d1.y - d0.y) };
    // 轨道（法典）画出来的那一截，每 1/96 圈一个点（量第六幕的名字离轨道多远）
    const arcs = s.orbits.map((o) => {
      const pts: number[] = [];
      if (o.draw <= 0.01 || o.I <= 0.01) return pts;
      const n = Math.max(2, Math.ceil(o.draw * 96));
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * o.draw * Math.PI * 2;
        const v = qRot(o.q, [o.R * Math.cos(a), 0, o.R * Math.sin(a)]);
        const q = pr([o.c[0] + v[0], o.c[1] + v[1], o.c[2] + v[2]]);
        if (q.front) pts.push(q.x, q.y);
      }
      return pts;
    });
    return { feet, door, arcs, horizon: pr([0, 0, Z_FRONT - 60000]).y, cam: mcam, state: s };
  }
  /** v3.4 验收：一整段进度 × 几个时钟，造好的东西两两之间的缝（marks.ts 的 scan） */
  function overlapScan(o: { from?: number; to?: number; step?: number; clocks?: number[]; minGap?: number }) {
    return scan((p, t) => marksAt(p, t).feet, { from: o.from ?? 1, to: o.to ?? 7, step: o.step ?? 0.05, clocks: o.clocks ?? [5], built: BUILT, minGap: o.minGap ?? 8 });
  }

  /** 那句话在屏幕上哪（中心、宽高，都是屏幕的几分之几）：那块天留暗。ink：字真正占多宽（w 是排版那个框，横过来的手机上几乎一整屏宽），河照它留暗 */
  function setTextBox(cx: number, cy: number, w: number, h: number, ink = w) {
    const tw = worldMat.uniforms.uTextWin.value as Vector4;
    tw.set((cx * 2 - 1) * aspect, 1 - cy * 2, Math.max(0.1, w * aspect * 0.62), Math.max(0.06, h * 0.9));
    mottoAt = { cx, cy, w: ink, h: Math.max(0.067, h) };
  }
  let mottoAt = { cx: 0.5, cy: 0.6, w: 0.5, h: 0.15 };

  // —— v4.1 银河：这块屏上河怎么走、那句话和五个名字后面哪几块留暗（都换算到最后那个镜头的正切平面上）——
  const tanV3 = new Vector3();
  /** 屏幕上一点（CSS 像素，现在这个镜头）→ 最后那个镜头的正切平面 */
  function toTan(x: number, y: number, f: Fin): [number, number] {
    tanV3.set((x / size.w) * 2 - 1, 1 - (y / size.h) * 2, 0.5).unproject(camera).sub(camera.position);
    const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), fr = Math.max(0.05, tanV3.y * sp - tanV3.z * cp);
    return [tanV3.x / fr, (tanV3.y * cp + tanV3.z * sp) / fr];
  }
  let rivKey = '';
  /** 这块屏上河怎么走（屏幕变了才重算，那张图跟着重画） */
  function fitRiver(f: Fin) {
    const key = [size.h, f.aspect, f.tanV, f.shift, f.pitch, phoneLay.tall].join();
    if (key === rivKey) return;
    rivKey = key;
    const riv = riverFit(f, size.h, phoneLay.tall >= 0.5), [hx, hy, hw, hh] = riv.haze;
    RV.uRiv.value.set(riv.heart[0], riv.heart[1], riv.dir[0], riv.dir[1]);
    RV.uRivK.value.set(riv.bend, riv.tail, riv.width, 1e4);
    RV.uHazeB.value.set(hx, hy, 1 / hw, 1 / hh);
    (galMat.uniforms.uBox.value as Vector4).set(...riv.box);
    (galMat.uniforms.uSpan.value as Vector4).set(riv.span[0], riv.span[1], riv.pxRad, riv.near);
    worldMat.uniforms.uCssPx.value = riv.pxRad;
    const cap = GALAXY.haze[tier], k = Math.min((dpr * 0.8) / riv.pxRad, cap / hw, cap / 2 / hh);
    hazeRT.setSize(Math.max(8, Math.round(hw * k)), Math.max(8, Math.round(hh * k)));
    hazeK = 0;
  }
  const nameBox: ({ x: number; y: number; w: number; h: number } | null)[] = [null, null, null, null, null];
  const nameWin = nameBox.map(() => ({ x: 0, y: 0, w: 0, h: 0, on: 0 }));
  function setNameBoxes(b: ({ x: number; y: number; w: number; h: number } | null)[]) { for (let k = 0; k < 5; k++) nameBox[k] = b[k] ?? null; }
  /** 哪几块留暗：那句话、五个名字、鲸、太阳 */
  function darkRooms(s: State, dt: number) {
    const f = s.fin, px = (2 * f.tanV) / size.h, W = RV.uWin.value, tw = mottoAt;
    // 往外化开 .022 弧度（电脑上约 20 个像素）；on 是 0 就缩成一个点
    const room = (v: Vector4, x: number, y: number, hw: number, hh: number, on = 1) => v.set(x, y, 1 / Math.max(1e-4, on * (hw + 0.022)), 1 / Math.max(1e-4, on * (hh + 0.022)));
    room(W[0], (tw.cx * 2 - 1) * f.aspect * f.tanV, (1 - tw.cy * 2 - f.shift) * f.tanV, tw.w * f.aspect * f.tanV, tw.h * f.tanV);
    // 名字跟着造物走、偶尔换地方：留暗的那块慢慢跟过去，不一下跳开（时钟定住、减少动效：直接到位）
    const a = opts.freezeT != null || opts.reduced ? 1 : 1 - Math.exp(-dt / 0.5);
    for (let k = 0; k < 5; k++) {
      const b = nameBox[k], n = nameWin[k];
      if (b) {
        const e = n.on < 0.02 ? 1 : a;
        n.x = mix(n.x, ((b.x + b.w / 2) / size.w * 2 - 1) * f.aspect * f.tanV, e);
        n.y = mix(n.y, (1 - (2 * (b.y + b.h / 2)) / size.h - f.shift) * f.tanV, e);
        n.w = mix(n.w, (b.w / 2) * px, e);
        n.h = mix(n.h, (b.h / 2) * px, e);
      }
      n.on = mix(n.on, b ? 1 : 0, a);
      room(W[k + 1], n.x, n.y, n.w, n.h, n.on);
    }
    // 鲸、太阳身边也清一清（跟着它们走）：从现在这个镜头的屏幕换到最后那个镜头的正切平面
    if (marks.ok && marks.whale.ax != null) {
      const a0 = toTan(marks.whale.ax, marks.whale.ay!, f), b0 = toTan(marks.whale.bx!, marks.whale.by!, f);
      RV.uWhale.value.set(a0[0], a0[1], b0[0], b0[1]);
      RV.uRivK.value.w = 1 / (marks.whale.r * px + 0.016);
      const c0 = toTan(marks.sun.x, marks.sun.y, f), r0 = marks.sun.r * 1.15 * px;
      room(W[6], c0[0], c0[1], r0, r0);
    }
    galMat.uniforms.uDpr.value = dpr;
    (galMat.uniforms.uLook.value as Vector2).set(par.x, par.y);
  }

  function apply(s: State, now: number, dt: number) {
    // 门后那盏光轻轻呼吸（真实时间）。v3.7：网址带 ?t=（时钟定住，截图、验收比像素用）就不呼吸——同一个进度、同一个时钟，画面每一帧都一样
    const brk = breathT0 >= 0 && !opts.reduced && opts.freezeT == null ? 1 + 0.028 * Math.sin(((now - breathT0) / 7000) * Math.PI * 2) : 1;
    // 指着的那样慢慢亮起来（约 0.2 秒），移开慢慢回去；只在天上（造物散到各自位置以后）才有
    for (let k = 0; k < 5; k++) {
      const goal = hotGoal === k && s.fam > 0.5 ? 1 : 0;
      hot[k] += (goal - hot[k]) * (opts.reduced ? 1 : 1 - Math.exp(-dt / 0.09));
    }
    const lift = (k: number, a: number) => 1 + a * hot[k];
    U.uLight.value = s.light * brk;
    U.uLightCol.value.set(...s.lightCol);
    U.uOpen.value = s.open;
    U.uDawn.value = s.dawn;
    U.uFlood.value = s.flood;
    U.uDark.value = s.dark;
    for (let i = 0; i < 6; i++) {
      const L = s.lights[i];
      U.uLights.value[i].set(L.p[0], L.p[1], L.p[2], Math.max(1, L.r));
      U.uLightC.value[i].set(L.c[0], L.c[1], L.c[2], L.path);
    }
    for (let k = 0; k < 5; k++) {
      holeOnPlane(k, U.uHole.value[k]);
      const c = secCol[k];
      const w = s.holeWhite;
      U.uHoleCol.value[k].set(mix(c[0], 1, w), mix(c[1], 1, w), mix(c[2], 1, w), s.hole[k]);
      doorMat.uniforms.uOut.value[k] = s.out[k];
    }
    const outTo = doorMat.uniforms.uOutTo.value as Vector3[];
    outTo[0].set(...s.sun.c);
    outTo[1].set(DC[0], 90, DC[2] + RING_R * 0.9);
    outTo[2].set(0, 150, Z_FRONT + 60);
    outTo[3].set(...s.arm.point);
    outTo[4].set(0, 60, Z_FRONT + 90);
    doorMat.uniforms.uSeam.value = s.slit;
    doorMat.uniforms.uSlitI.value = s.slitGlow * (s.a[1] < 1 ? 1 : 0.5);

    // v3.7「开天」：从第六幕走进来那一段，颜色慢慢收成一色靛蓝（往回滑倒着放）；水里不再照出东西（倒影那一遍也不画了）
    U.uKai.value = kaiOf(s.P);
    worldMat.uniforms.uReflOn.value = reflOf(s.P);

    // 第七幕「开天」
    U.uRise.value = s.rise;
    U.uCrack.value = s.crack;
    U.uGone.value = s.gone;
    U.uSky.value = s.sky;
    U.uRiseW.value = mix(1, 0.42, narrow);
    U.uFin.value.set(s.fin.pitch, s.fin.tanV, s.fin.aspect, s.fin.shift);
    skyStars.visible = s.rise > 0.08;   // 顶上那几块最早 0.12 就开始迸火星

    const wu = worldMat.uniforms;
    wu.uCalm.value = s.calm;
    wu.uNeb.value = s.neb;
    wu.uNebI.value = NEB_I;
    if (s.neb > 0) {
      // 星云从五样造物身上散开：它们在最后那个镜头里的位置，各自什么时候开始散、多亮
      const src = wu.uNebSrc.value as Vector4[];
      const at = [s.sun.c, s.ring.c, s.whale.c, s.arm.c, s.orbits[2].c];
      const delay = [0, 0.1, 0.05, 0.15, 0.24];
      const bright = [1, 1, 1, 0.95, 0.85];
      at.forEach((p, k) => { const v = finScreen(s.fin, p); src[k].set(v[0], v[1], delay[k], bright[k]); });
    }
    // v4.1 银河、纵深
    if (s.P > 6) {
      fitRiver(s.fin);
      while (hazeLeft()) hazeStep();   // 开场没来得及画完（?act=、刚改了屏幕大小）：这一帧补齐
      darkRooms(s, dt);
    }
    wu.uRiver.value = glowMat.uniforms.uRound.value = fadeOf(GALAXY.river, s.P);
    wu.uFine.value = 1 - fadeOf(GALAXY.fine, s.P);
    galMat.uniforms.uStarIn.value = fadeOf(GALAXY.stars, s.P);
    galMat.uniforms.uDeepIn.value = fadeOf(GALAXY.deep, s.P);
    galaxy.visible = s.P > GALAXY.stars[0];
    wu.uHorizon.value = s.horizon;
    wu.uReach.value = s.reach;
    wu.uShock.value.set(s.shock.c[0], s.shock.c[1], s.shock.c[2], s.shock.r);
    wu.uShockI.value = s.shock.i;
    wu.uGrid.value = s.grid;
    wu.uGridR.value = s.gridR;
    wu.uGap.value = (W / 2) * (1 - Math.cos(s.open)) + 0.3;
    wu.uFloodB.value = s.floodB;

    // 日
    const sv = s.sun.vis > 0.001;
    sunChips.visible = core.visible = sv;
    flares.visible = sv && s.sun.ignite > 0.001 && s.sun.flare > 0.01;
    if (sv) {
      sunMat.uniforms.uForm.value = s.sun.form;
      sunMat.uniforms.uC.value.set(...s.sun.c);
      sunMat.uniforms.uScale.value = s.sun.scale;
      sunMat.uniforms.uShape.value.set(...s.sun.shape);
      sunMat.uniforms.uSpin.value = s.sun.spin;
      sunMat.uniforms.uGlow.value = 0.6;
      sunMat.uniforms.uBright.value = lift(0, 0.5);
      coreMat.uniforms.uHeat.value = s.sun.heat * s.sun.vis * ss(0.0, 0.25, s.sun.form);
      flareMat.uniforms.uIgnite.value = s.sun.ignite;
      flareMat.uniforms.uFlare.value = s.sun.flare;
    }
    // 环
    ringChips.visible = moons.visible = s.ring.vis > 0.001;
    if (ringChips.visible) {
      ringMat.uniforms.uForm.value = s.ring.form;
      ringMat.uniforms.uC.value.set(...s.ring.c);
      ringMat.uniforms.uScale.value = s.ring.scale;
      setM3(ringMat.uniforms.uRot.value, s.ring.rot);
      ringMat.uniforms.uSpin.value = s.ring.spin;
      // v3.7「开天」一色靛蓝：星环原来是暗的碎石衬在亮的品红星云前面，星云压暗以后就看不见了——让它自己亮一点，靠深浅跟星云分开
      const kr = U.uKai.value;
      ringMat.uniforms.uGlow.value = 0.55 * s.ring.glow + 0.5 * kr;
      ringMat.uniforms.uEmit.value = (0.5 * s.ring.glow + 1.4 * kr) * lift(1, 1.1);
      ringMat.uniforms.uBright.value = lift(1, 0.6);
      moonMat.uniforms.uGlow.value = 0.9 * s.ring.glow;
      moonMat.uniforms.uEmit.value = 0.35 * s.ring.glow;
      const mv = moonMat.uniforms.uMoon.value as Vector4[];
      const mh = moonMat.uniforms.uMoonHi.value as number[];
      s.moons.forEach((m, i) => { mv[i].set(m.p[0], m.p[1], m.p[2], m.s); mh[i] = m.hi * 1.4; });
    }
    // 鲸
    whale.visible = s.whale.vis > 0.001;
    const wl = s.whale.lines > 0.001 || s.whale.stars > 0.001;
    constLine.visible = joints.visible = whale.visible && wl;
    if (whale.visible) {
      const wu2 = whaleMat.uniforms;
      wu2.uSwim.value = s.whale.swim;
      wu2.uSettle.value = s.whale.settle;
      wu2.uC.value.set(...s.whale.c);
      wu2.uScale.value = s.whale.scale;
      setM3(wu2.uWRot.value, s.whale.rot);
      wu2.uGlow.value = 0.75 * s.whale.glow;
      wu2.uCDark.value = s.whale.dark;
      wu2.uWave.value = s.whale.wave;
      wu2.uEmit.value = s.whale.emit * lift(2, 0.5);
      wu2.uBright.value = lift(2, 0.35);
      const lm = (constLine.material as ShaderMaterial).uniforms;
      trs(lm.uM.value, s.whale.c, s.whale.rot, s.whale.scale);
      lm.uDraw.value = s.whale.lines;
      lm.uLineI.value = 0.9;
      lm.uWidth.value = 0.75 * dpr;
      jointMat.uniforms.uReveal.value = s.whale.stars;
      jointMat.uniforms.uPx.value = 9 * dpr * clamp(Math.sqrt(s.whale.scale), 0.5, 1.2);
    }
    // 器
    arm.visible = s.arm.vis > 0.001;
    if (arm.visible) {
      const au = armMat.uniforms;
      au.uForm.value = s.arm.form;
      au.uBlast.value = s.arm.blast;
      au.uC.value.set(...s.arm.c);
      au.uScale.value = s.arm.scale;
      au.uHeatA.value = s.arm.heat * lift(3, 0.25);
      au.uGlow.value = 0.35;
      au.uBright.value = lift(3, 0.3);
      setM3(au.uRA.value, s.arm.rots[0]);
      setM3(au.uRB.value, s.arm.rots[1]);
      setM3(au.uRC.value, s.arm.rots[2]);
    }
    // 轨道
    s.orbits.forEach((o, i) => {
      const L = orbitLines[i];
      L.visible = o.draw > 0.001 && o.I > 0.001;
      if (!L.visible) return;
      const u = (L.material as ShaderMaterial).uniforms;
      trs(u.uM.value, o.c, o.q, o.R);
      u.uDraw.value = o.draw;
      u.uLineI.value = o.I * 1.1 * lift(4, 0.9);
      u.uWidth.value = 0.85 * dpr;
    });
    // 星
    stars.visible = s.starOn > 0.001;
    starMat.uniforms.uStarOn.value = s.starOn;
    starMat.uniforms.uStarFree.value = s.starFree;
    starMat.uniforms.uPxScale.value = (size.h * dpr) / (2 * tanAct);

    // 光晕贴片：0 门缝，1 日冕，2 红点 / 炸开，3 正对着的那颗小月，4 刚开的那扇窗
    const seamTop = H * clamp(s.slit);
    gP[0].set(0, seamTop / 2, Z_FRONT + 2, seamTop / 2 + 10);
    gS[0].set(40 / Math.max(seamTop / 2 + 10, 1), 1);
    const lc = s.lightCol;
    const si = (s.slitGlow * 1.6 + s.light * 0.35 * ss(0.02, 0.2, s.open)) * (1 - s.gone);
    gC[0].set(mix(lc[0], 1, 0.6) * si, mix(lc[1], 1, 0.6) * si, mix(lc[2], 1, 0.6) * si, 1);
    gP[1].set(...s.sun.c, sv ? 46 * s.sun.scale * 2.3 : 0);
    gS[1].set(1, 1);
    const hs = 1.6 * s.sun.heat * s.sun.vis * (1 - s.dark) * mix(1, 0.62, s.fam) * lift(0, 0.7);
    gC[1].set(COL.sun[0] * hs, COL.sun[1] * hs, COL.sun[2] * hs, 2);
    // （第七幕浑天仪散到天上以后，也给它一团暗红的光，像一块还没冷透的铁）
    const pi = s.arm.pointI + s.arm.flash * 4 + 0.55 * s.fam * lift(3, 0.6);
    gP[2].set(...(s.arm.blast > 0 ? s.arm.c : s.arm.point), pi > 0.002 ? 14 + 22 * s.arm.pointI + 230 * s.arm.flash + 150 * s.fam * s.arm.scale : 0);
    gS[2].set(1, 1);
    gC[2].set(mix(COL.fire[0], 1, 0.35) * pi, mix(COL.fire[1], 1, 0.35) * pi, mix(COL.fire[2], 1, 0.35) * pi, 0);
    let best = -1, bh = 0;
    s.moons.forEach((m, i) => { if (m.hi > bh) { bh = m.hi; best = i; } });
    if (best >= 0 && bh > 0.01) {
      const m = s.moons[best];
      gP[3].set(...m.p, 30 * m.s);
      gC[3].set(COL.ring[0] * bh * 1.2, COL.ring[1] * bh * 1.2, COL.ring[2] * bh * 1.2, 0);
    } else gP[3].w = 0;
    let lastHole = -1;
    for (let k = 0; k < 5; k++) if (s.hole[k] > 0.01) lastHole = k;
    if (lastHole >= 0 && s.P < lastHole + 2.2) {
      const hd = U.uHole.value[lastHole];
      const hk = s.hole[lastHole] * (1 - ss(lastHole + 1.6, lastHole + 2.2, s.P)) * 0.9;
      const c = secCol[lastHole];
      gP[4].set((hd.x + hd.z) / 2, (hd.y + hd.w) / 2, Z_FRONT + 1.5, 46);
      gC[4].set(c[0] * hk, c[1] * hk, c[2] * hk, 0);
    } else gP[4].w = 0;
  }

  // —— 帧 ——
  let running = true;
  let last = -1;
  let frames = 0;
  let onFrame: ((s: State, P: number) => void) | null = null;
  const boxMats: ShaderMaterial[] = [doorMat, sunMat, ringMat, whaleMat, armMat, moonMat, coreMat];
  const mainOnly: Object3D[] = [world, flares, dust, galaxy];

  // —— v3.5 热身：每样东西开场就在要画进去的那张图上先画一遍（剪到 1 个像素，下一遍整张盖掉），着色器、显卡管线都先建好 ——
  // 以前头一回走到第二到第七幕，每幕头一回画那几样东西时才现编（这台机器 CPU 压慢 4 倍一下 20–55 毫秒，手机上更久），自己走到那儿就顿一下
  // v3.6（Song 11-28 23:21「第一遍卡、第二遍顺」）：
  //   - 一样一样热完，再「试画」几幕（PROBE_PS）：把那一幕整张画进真画面那张图（手机：画布），倒影那遍（门和造物背面朝外）一起，
  //     同一帧随后整张盖掉——显卡程序、管线照真用的样子全建好；顺手掐表量这一档画最重那几幕要多少毫秒（开头定档用）。
  //   - 用户在动（自己走、手指按着、手势没完、往里扎）的时候不热：一热就顿一下。要走了还没热完（点「目录」、从栏目页回来马上划、开场快进）：
  //     那一帧先一口气热完、试画完（flush），自己走、开场把这段时间让出来再接着走——顿在起步前，不顿在半路。
  type Warm = { obj: Object3D; to: 'refl' | 'main' | 'canvas' };
  const warmQ: Warm[] = [];
  let warmMs = 0, warmN = 0, warmTotal = 0;
  // v3.8：不是 three 的东西也排进同一个队（页尾那颗小地球：建 WebGL、编显卡程序、传点、画一回）：开场那阵没人动的时候热，在动的时候不做。
  // 不进「要走了一口气热完」那一下：走的路上用不着它（滑过「开天」才看得见），工作流 Chromium 上建它要几百毫秒，开场没放完点「目录」起步前多顿那么久（v3.8 线上 3.93 秒，过了 3.6）。
  // 那条路上就落定以后、停下来再热；还没热就滑到了页尾，那一帧现建（globe.frame）
  const extraQ: (() => void)[] = [];
  const queueExtra = (f: () => void) => { extraQ.push(f); warmTotal++; };
  const extraOne = () => { const f = extraQ.shift(); try { f?.(); } catch (e) { console.warn(e); } warmN++; };
  let flushReq = false, flushes = 0, flushMsSum = 0, flushAt = -1;
  let onWarmFlush: ((ms: number) => void) | null = null;
  const isBusy = () => !!dive || !!opts.busy?.();
  // v4.1：以前着色器轮到谁谁才现编，画面就停在那儿等（Song 那台电脑，开场头 7 秒停七八下，最长 0.35 秒）。现在第一帧画出来之前就全交给浏览器：
  // 那一帧反正要等「天和水」那一大份编一秒多，别的在后台跟它一起编完，第一帧不晚，后面一下都不停。后来才有的（字载好以后那几份）也是先交、编好再热。
  // 只有电脑这么办。手机照旧轮到谁编谁：苹果显卡编得快，量出来先全交没有好处，第一帧还晚 0.08 秒；浏览器不会在后台编的，全交会把第一帧拖到最后
  const cQ: Object3D[] = [], bg = !direct && renderer.extensions.has('KHR_parallel_shader_compile');
  let sentAt = 0, compiling = false;
  function compileSome(all: boolean) {
    const t0 = performance.now();
    renderer.setRenderTarget(sceneRT);   // 输出都是线性的：画进图、画到画布用的是同一份程序
    do renderer.compile(cQ.shift()!, camera, scene); while (cQ.length && (all || performance.now() - t0 < 8));
    renderer.setRenderTarget(null);
    sentAt = performance.now();
    compiling = true;
  }
  type Prog = { isReady(): boolean };   // 问一句编好没有，不用等
  /** 这样东西的着色器编好没有 */
  const ready = (o: Object3D) => ((renderer.properties.get((o as Mesh).material) as { currentProgram?: Prog }).currentProgram?.isReady() ?? true);
  function queueWarm(root: Object3D, to: Warm['to'][]) {
    root.traverse((o) => {
      const any = o as Object3D & { isMesh?: boolean; isPoints?: boolean; material?: unknown };
      if (!(any.isMesh || any.isPoints) || !any.material || o.userData.warm) return;
      o.userData.warm = true;
      if (bg) cQ.push(o);
      // 只热它真会画进去的那张图：天水、火舌、浮尘不画进倒影（天水还要读倒影那张图，画进它自己就成了「读写同一张图」，WebKit 会报错、那一下不画）；
      // 水里那份字只画进倒影
      for (const t of to) {
        if (t === 'refl' && mainOnly.includes(o)) continue;
        if (t === 'main' && mirrorOnly.includes(o)) continue;
        warmQ.push({ obj: o, to: t });
        warmTotal++;
      }
    });
  }
  function warmOne(w: Warm) {
    const o = w.obj;
    const vis = o.visible;
    o.visible = true;
    const rt = w.to === 'refl' ? reflRT : w.to === 'main' ? sceneRT : null;
    // 画进图的时候 three 用那张图自己的剪裁框；画到画布上用 renderer 的
    if (rt) { rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; }
    renderer.setRenderTarget(rt);
    if (!rt) { renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); }
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    if (w.to === 'refl') U.uMirror.value = 1;
    try { renderer.render(o, camera); } catch (e) { console.warn(e); }
    U.uMirror.value = 0;
    renderer.autoClear = ac;
    if (rt) { rt.scissorTest = false; rt.scissor.set(0, 0, rt.width, rt.height); }
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    o.visible = vis;
    warmN++;
  }

  // —— v3.6 试画：一幕一帧，镜头摆到那一幕的展示样子、状态填进去，倒影 + 正画整张画一遍（不画字），这一帧随后照常整张盖掉 ——
  // 日点火、环和小月、鲸连星座、器炸开、轨道和格网上的星、石头升天、满天星云：每样东西连同倒影那遍都在真用的那张图上画过一回
  const PROBE_PS = [1.5, 2.5, 3.88, 4.47, 5.88, 6.5, 7];
  const PROBE_HEAVY = [5.88, 6.5, 7];   // 掐表量这几幕（最重：五样造物全在，石头升天、满天星、星云）
  const probe = { done: opts.freezeP != null, i: 0, timing: false, samples: [] as [number, number][], cost: null as number | null };
  // 掐表要等显卡真画完：读回一个像素（gl.finish 在 Chromium 上不等显卡，本机量出来 1 毫秒；读像素一定得等它画完）
  const px1 = new Uint8Array(4);
  function gpuSync() {
    try {
      if (sceneRT) renderer.readRenderTargetPixels(sceneRT, 0, 0, 1, 1, px1);
      else { renderer.setRenderTarget(null); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); }
    } catch { /* 读不了：量出来的只是交给显卡那一下 */ }
  }
  function probeDraw(p: number, timed: boolean) {
    const s = poseCam(p, camera);
    camUniforms(camera.fov, s.tanV);
    apply(s, performance.now(), 0);
    if (timed) gpuSync();   // 前面排着的活先做完，下面掐的只是这一幕
    const t0 = performance.now();
    drawScene(false);
    if (timed) gpuSync();
    return performance.now() - t0;
  }
  function probeStep() {
    if (!probe.done) {
      probeDraw(PROBE_PS[probe.i++], false);
      if (probe.i >= PROBE_PS.length) probe.done = true;
      return;
    }
    if (!probe.timing) return;
    // 掐表：最重那三幕轮着各画三回，每幕取中位，三幕里取最慢的
    const p = PROBE_HEAVY[probe.samples.length % PROBE_HEAVY.length];
    probe.samples.push([p, probeDraw(p, true)]);
    if (probe.samples.length < PROBE_HEAVY.length * 3) return;
    let worst = 0;
    for (const pp of PROBE_HEAVY) worst = Math.max(worst, median(probe.samples.filter((x) => x[0] === pp).map((x) => x[1])));
    probe.cost = +worst.toFixed(1);
    probe.timing = false;
    probe.samples = [];
  }
  /** 要走之前得热完的还剩几样（three 那些、试画）；页尾小地球不算在里头（extraQ，停下来再热） */
  const warmLeft = () => warmQ.length + hazeLeft() + (probe.done ? 0 : PROBE_PS.length - probe.i);
  function warmSome() {
    warmMs = 0;
    fitRiver(st.fin);
    if (cQ.length && (flushReq || !isBusy())) { const t0 = performance.now(); compileSome(flushReq || !frames); warmMs = performance.now() - t0; if (!flushReq) return; }
    // 编完没有（编了 4 秒还没完就不等了：照旧轮到谁谁现编）
    else if (compiling) compiling = performance.now() - sentAt < 4000 && !!(renderer.info.programs as unknown as Prog[] | null)?.some((p) => !p.isReady());
    const left = warmLeft() > 0;
    if (flushReq) {
      flushReq = false;
      if (left) {
        const t0 = performance.now();
        while (warmQ.length) warmOne(warmQ.shift()!);
        while (hazeLeft()) hazeStep();
        while (!probe.done) probeStep();
        gpuSync();   // 等显卡把这一口气的活真做完：让出来的时间连显卡那一截一起算（不然下一两帧还在等它，起步照样一顿）
        warmMs = performance.now() - t0;
        flushes++;
        flushMsSum += warmMs;
        flushAt = performance.now();
        // 开场、开场快进把这段时间让出来（不然热完那一帧一下子跳过去一截）；自己走由 home.ts 让（onWarmFlush）
        openT0 += warmMs;
        if (ff) ff.t0 += warmMs;
        onWarmFlush?.(warmMs);
        return;
      }
    }
    if (!left && !extraQ.length && !probe.timing) return;
    if (isBusy()) return;   // 在动：不热（起步那一下已经一口气热完了，这里剩下的是走到一半才搭好的字，等停下来再热）
    // 开头定档那一阵隔一帧热一回：不热的那一帧量出来的才是干净的一帧（定档不用等热完，一秒上下就定）
    if (!Q.decided && frames & 1) return;
    const t0 = performance.now();
    if (warmQ.length) {
      // 还在编的时候：谁先编好先热谁，一个都没好就下一帧再看
      for (let i = 0; i >= 0 && warmQ.length && performance.now() - t0 < 8;) {
        i = compiling ? warmQ.findIndex((w) => ready(w.obj)) : 0;
        if (i >= 0) warmOne(warmQ.splice(i, 1)[0]);
      }
    } else if (compiling) return;
    else if (hazeLeft()) hazeStep();
    else if (extraQ.length) extraOne();
    else probeStep();
    warmMs = performance.now() - t0;
  }
  /** v3.6：要走了（glide 起步、开场快进）——还没热完就在下一帧一口气热完。返回 true = 要热（自己走等 onWarmFlush 告诉它让多久） */
  function warmNow() {
    if (warmLeft() === 0) return false;
    flushReq = true;
    return true;
  }
  if (bg) cQ.push(hazeMesh);
  queueWarm(scene, ['refl', 'main']);
  queueWarm(textScene, ['canvas']);
  if (sceneRT) queueWarm(blitScene, ['canvas']);
  if (globe) queueExtra(() => globe.warm());

  // —— v3.5 开头定档（tune.ts 的 QUALITY）：头 250 毫秒不算，之后收 24 帧（热身那一帧之后的那一帧不算），按中位数，慢就降一步再量一回；最多两步，量完就定、记住 ——
  // 以前（v3.3、v3.4）1.8 秒以后每 90 帧看一回、一路往下降（最多四回），手机上边走边降，画面一会清一会糊；手机降到 1.02 倍再放大三倍铺满，糊
  // v3.6：再加试画掐的表——开场那几秒画面是暗的、东西少，一帧量出来快，不等于走到「开天」也快。这一档画最重那几幕（PROBE_HEAVY）超过 heavyMs 也降一步：
  // 手机宁可开头就用稳得住 60 帧的那一档。用户在动（自己走、手指按着）的时候不量、不定、不换，等停下来。
  // （验收脚本用 Playwright 开的页面 navigator.webdriver 是真：平常不定档；?adapt 照真机一样定，验收量「开场定档、走的时候不换」）
  const adaptive = opts.tier == null && dprQ == null && (!navigator.webdriver || /[?&]adapt\b/.test(location.search)) && !/[?&]hq\b/.test(location.search);
  const Q = {
    t0: -1, dts: [] as number[], round: 0, decided: !adaptive || saved != null, steps: 0, idle: [] as number[], idleDrops: 0,
    costs: [] as number[], log: [] as { at: number; median: number; cost?: number; dpr: number; tier: Tier; drop: boolean }[],
  };
  const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };
  /** 降一步：手机中档先只把倍率（画面连字）2 倍 → 1.6 倍，再一步才降到低档 1.25 倍、碎块跟着少；电脑先降画面分辨率（× 0.8，不低于 1），再降档。
   *  尺寸一变，画面那张图新建（v3.3.1 的修法）；手机直接画在画布上，没有那张图 */
  function dropStep(): boolean {
    const keep = dpr;
    if (direct) {
      if (tier === 'low') return false;
      if (tier === 'mid' && dpr > PHONE_GL.midFallback) dpr = PHONE_GL.midFallback;
      else {
        tier = tier === 'high' ? 'mid' : 'low';
        applyTier();
        dpr = Math.min(keep, dpr);
      }
    } else if (dpr > 1.05) dpr = Math.max(1, dpr * 0.8);
    else if (tier !== 'low') { tier = tier === 'high' ? 'mid' : 'low'; applyTier(); dpr = Math.min(keep, dpr); }
    else return false;
    textDpr = Math.max(dpr, Math.min(window.devicePixelRatio || 1, DUST.textDprMax[tier]));
    layout(true);
    return true;
  }
  const lastCost = () => (Q.costs.length ? Q.costs[Q.costs.length - 1] : saved?.cost ?? null);
  function keepQ() { try { sessionStorage.setItem(QKEY, JSON.stringify({ tier, dpr, cost: lastCost() ?? undefined })); } catch { /* 存不了就算了 */ } }
  function quality(now: number, dtMs: number) {
    if (!Q.decided) {
      // v3.6：用户在动：不量（量到的不是平常一帧）、不定（要换档也不许在走的时候换），等停下来重新收
      if (isBusy()) { Q.dts = []; Q.t0 = now; return; }
      // v4.1：后台在编着色器那一阵不量（机器忙着，量到的偏慢，会错降一档），那段时间扣掉
      if (compiling) { Q.t0 = Q.t0 < 0 ? now : Q.t0 + dtMs; return; }
      if (Q.t0 < 0) Q.t0 = now;
      // 这一帧的间隔量的是上一帧：上一帧没热东西、没试画才算
      if (now - Q.t0 > QUALITY.skipMs && warmMs < 1) Q.dts.push(dtMs);
      // 收够 24 帧；帧慢的机器（一秒收不够）收够 8 帧、量满 0.8 秒也定
      if (Q.dts.length < QUALITY.n && !(Q.dts.length >= QUALITY.nMin && now - Q.t0 - QUALITY.skipMs >= QUALITY.winMs)) return;
      // v3.6：再等试画掐完表（热完、试画完才掐）
      if (probe.cost == null) { probe.timing = true; return; }
      const m = median(Q.dts);
      const cost = probe.cost;
      probe.cost = null;
      Q.costs.push(cost);
      const slow = m > (Q.round === 0 ? QUALITY.slowMs : QUALITY.slow2Ms) || cost > (Q.round === 0 ? QUALITY.heavyMs : QUALITY.heavy2Ms);
      Q.log.push({ at: Math.round(now - openT0), median: +m.toFixed(1), cost, dpr, tier, drop: slow });
      Q.dts = [];
      Q.t0 = now;
      if (slow && Q.round < 2 && dropStep()) { Q.steps++; Q.round++; if (Q.round < 2) return; }
      Q.decided = true;
      keepQ();
      return;
    }
    // 电脑：之后停着不动的时候（不在走、手没动、画面没在追滚动）连着 2 秒还慢，再降一步（最多一次）；手机定了就不再变
    if (!adaptive || direct || Q.idleDrops >= 1) return;
    const still = driven == null && opener >= 1 && Math.abs(target - ps) < 1e-3 && !isBusy();
    if (!still || warmMs >= 2) { Q.idle = []; return; }
    Q.idle.push(dtMs);
    if (Q.idle.length * 16.7 < QUALITY.idleWinMs) return;
    const m = median(Q.idle);
    Q.idle = [];
    if (m > QUALITY.idleMs && dropStep()) { Q.idleDrops++; Q.log.push({ at: Math.round(now - openT0), median: +m.toFixed(1), dpr, tier, drop: true }); keepQ(); }
  }

  // —— v3.5 网址带 ?fps：右下角小字显示帧数、一帧多少毫秒、档位、分辨率（聊天这边请 Song 手机上开一次截图）——
  // v3.6：第二行多两样（试画最重那几幕要多少毫秒、还剩几样没热），第三行 home.ts 给：上一次自己走「离手 → 到位」几秒、中途被打断几回
  const fpsBuf: number[] = [];
  let fpsT = 0;
  const fpsEl = /[?&]fps\b/.test(location.search) ? (() => {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-fps', '');
    el.style.cssText = 'position:fixed;right:6px;bottom:6px;z-index:2147483647;pointer-events:none;white-space:pre;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;color:#cfe;background:rgba(5,7,14,.72);padding:4px 7px;border-radius:4px;letter-spacing:0';
    document.body.appendChild(el);
    return el;
  })() : null;
  function fpsStat() {
    const n = fpsBuf.length;
    const sum = fpsBuf.reduce((a, b) => a + b, 0);
    const s = [...fpsBuf].sort((a, b) => a - b);
    return {
      fps: n && sum ? +((1000 * n) / sum).toFixed(1) : 0, p50: +(s[n >> 1] ?? 0).toFixed(1), p95: +(s[Math.floor(n * 0.95)] ?? 0).toFixed(1),
      long: fpsBuf.filter((x) => x > 50).length, n, tier, dpr: +dpr.toFixed(2), textDpr: +(sceneRT ? textDpr : dpr).toFixed(2), direct, decided: Q.decided, steps: Q.steps + Q.idleDrops,
      cost: lastCost(), warmLeft: warmLeft() + extraQ.length, flushes,
    };
  }
  function fpsTick(now: number, dtMs: number) {
    fpsBuf.push(dtMs);
    if (fpsBuf.length > 120) fpsBuf.shift();
    if (!fpsEl || now - fpsT < 250) return;
    fpsT = now;
    const f = fpsStat();
    const more = opts.fpsMore?.() ?? '';
    fpsEl.textContent = `${f.fps.toFixed(0)} fps · ${f.p50} ms（95% ${f.p95}）· 长帧 ${f.long}/${f.n}\n${tier} · 画面 ${f.dpr}x${direct ? '' : ` · 字 ${f.textDpr}x`} · dpr ${+(window.devicePixelRatio || 1).toFixed(2)} · ${direct ? '直画' : '画面图'}${f.cost != null ? ` · 试画 ${f.cost}ms` : ''}${Q.decided ? '' : ' · 定档中'}${f.warmLeft ? ` · 预热剩 ${f.warmLeft}` : ''}${more ? `\n${more}` : ''}`;
  }

  /** v3.6：镜头摆好以后，跟镜头有关的 uniform（这一帧、试画都用） */
  function camUniforms(fov: number, tanV: number) {
    U.uCamPos.value.copy(camera.position);
    U.uPixAng.value = (2 * Math.tan((fov * Math.PI) / 360)) / (size.h * dpr);
    worldMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    worldMat.uniforms.uCamWorld.value.copy(camera.matrixWorld);
    dustMat.uniforms.uPxScale.value = (size.h * dpr) / (2 * tanV);
  }
  /** 倒影 + 正画（+ 字）：这一帧、试画都走这一套（试画不画字、不铺到画布上） */
  function drawScene(withText: boolean) {
    // 倒影：门和造物沿水面翻过来再画一遍（低档只画门）。v3.7「开天」不要倒影：水里什么都不照，这一遍整个不画
    if (worldMat.uniforms.uReflOn.value > 0) drawRefl();
    drawMain(withText);
  }
  function drawRefl() {
    const tierCfg = TIERS[tier];
    const vis0 = mainOnly.map((o) => o.visible);
    const savedChips = chipMeshes.map((o) => o.visible);
    const lineVis = [...orbitLines, constLine].map((o) => o.visible);
    mainOnly.forEach((o) => (o.visible = false));
    mirrorOnly.forEach((o) => (o.visible = !!o.userData.want));
    const swarms = [...sd.items.values()].map((it) => it.swarm).filter((m): m is Mesh => !!m);
    const swarmVis = swarms.map((m) => m.visible);
    if (!tierCfg.creationRefl) { chipMeshes.forEach((o) => (o.visible = false)); [...orbitLines, constLine].forEach((o) => (o.visible = false)); swarms.forEach((m) => (m.visible = false)); }
    for (const m of boxMats) m.side = BackSide;
    U.uMirror.value = 1;
    renderer.setRenderTarget(reflRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(inkClear, 1);
    U.uMirror.value = 0;
    for (const m of boxMats) m.side = FrontSide;
    mainOnly.forEach((o, i) => (o.visible = vis0[i]));
    chipMeshes.forEach((o, i) => (o.visible = savedChips[i]));
    [...orbitLines, constLine].forEach((o, i) => (o.visible = lineVis[i]));
    mirrorOnly.forEach((o) => (o.visible = false));
    swarms.forEach((m, i) => (m.visible = swarmVis[i]));
  }
  function drawMain(withText: boolean) {
    if (sceneRT) {
      // 画面照档位的分辨率画进 sceneRT → 放大铺满画布 → 清楚的字按原生分辨率画在上面（造物在字前面就按深度挡住）
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      if (!withText) return;
      renderer.autoClear = false;
      renderer.render(blitScene, camera);
      if (textOn) {
        sd.frame(Math.round(size.w * textDpr), Math.round(size.h * textDpr), sceneRT.depthTexture, camera.near, camera.far);
        renderer.render(textScene, camera);
      }
      renderer.autoClear = true;
    } else {
      // v4.1：three 换尺寸时画面宽高四舍五入、这一句往下取整。手机低档 390 × 1.25 = 487.5，转过屏以后就一直按 488 画进 487 宽的画布：每帧说一遍，转前转后一个样
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      if (withText && textOn) {
        sd.frame(Math.round(size.w * dpr), Math.round(size.h * dpr), null, camera.near, camera.far);
        renderer.autoClear = false;
        renderer.render(textScene, camera);
        renderer.autoClear = true;
      }
    }
  }

  function frame(now: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (openT0 < 0) {
      openT0 = now;
      if (opts.seen && opener < 1) ff = { from: 0, t0: now };
      // v3.6：开场快进（同一次访问再来）、从栏目页后退回来：一上来就要动、要看，第一帧画出来之前先一口气热完（画布这时候还是墨蓝的底）
      if ((opts.seen && opener < 1) || back != null) flushReq = true;
    }
    const dtMs = last < 0 ? 1000 / 60 : now - last;
    const dt = clamp(dtMs / 1000, 0, 0.5);
    last = now;
    if (frames > 0) { quality(now, dtMs); fpsTick(now, dtMs); }

    onPreFrame?.(now);
    // 开场（自己放）
    if (opener < 1 && driven == null) {
      let o = clamp((now - openT0) / OPENER_MS);
      if (ff) o = Math.max(o, ff.from + (1 - ff.from) * ss(0, 1, (now - ff.t0) / FF_MS));
      opener = o;
      if (opener >= 1 && breathT0 < 0) breathT0 = now;
    } else if (opener >= 1 && breathT0 < 0) breathT0 = now;
    // 滚动：平滑地追；第五幕炸开前那一拍，真实时间里停一下
    let rate = 1;
    if (opts.freezeP != null) P = opts.freezeP;
    else if (driven != null) {
      // 自己走（glide 每帧推进度）：开场没走完就连开场一起
      P = driven;
      if (opener < 1) { opener = Math.min(1, Math.max(opener, P)); if (opener >= 1) ff = null; }
      ps = Math.max(1, P);
      if (now < hitUntil) rate = 0;
    } else if (opts.reduced) P = snapReduced(target);
    else if (opener < 1) P = opener;
    else {
      if (now < hitUntil) { rate = 0; }
      else {
        const prev = ps;
        ps += (target - ps) * (1 - Math.exp(-dt / SMOOTH_S));
        if (Math.abs(target - ps) < 1e-4) ps = target;
        if (prev < 4.45 && ps >= 4.45 && target > 4.45) { ps = 4.4501; hitUntil = now + HITSTOP_MS; rate = 0; onHitstop?.(); }
      }
      P = ps;
    }
    if (P > 4.45 && P < 4.5) rate = 0;
    if (opts.freezeT != null) clock = opts.freezeT;
    else if (!opts.reduced) clock += dt * rate;

    // v3.6 热身、试画：放在这一帧摆镜头、填 uniform 之前（试画整张画一遍别的进度，会动镜头和 uniform，下面整个重来；画的东西随后整张盖掉）
    warmSome();

    const view = { narrow, aspect, tanV: mix(tanHero, tanAct, ss(1, 1.3, P)), tanAct, tall: phoneLay.tall, band: phoneLay.band };
    st = computeState(P, clock, view, nM);
    U.uTime.value = clock;

    // 镜头
    if (!opts.reduced) par.lerp(parGoal, 1 - Math.exp(-dt * 1.6));
    const t = clock;
    const driftX = opts.reduced ? 0 : 0.32 * Math.sin(t * 0.031) + 0.12 * Math.sin(t * 0.077);
    const driftY = opts.reduced ? 0 : 0.05 * Math.sin(t * 0.047);
    // v4.1：第五幕炸开那一下的尾巴走到「开天」还剩万分之三，按真实时间抖：停在天上、?t= 定住时钟，造物边上的像素还是一闪一闪。小到看不见的就当没有
    const shake = st.shake > 2e-3 ? st.shake * Math.sin(now * 0.09) * 1.4 : 0;
    const tanV = st.tanV;
    const shift = 2 * st.hzf - 1;
    camera.position.set(driftX + par.x * 0.9, st.camY + driftY + par.y * 0.22 + shake, Z_FRONT + st.camD);
    camera.rotation.set(st.pitch, 0, 0);
    let fov = (2 * Math.atan(tanV) * 180) / Math.PI;
    let sh = shift;
    if (dive) {
      const k = Math.min(clamp((now - dive.t0) / dive.ms), dive.hold);
      const e = k * k * k;
      const from = camera.position.clone();
      camera.position.lerpVectors(from, dive.to, ss(0, 1, e) * 0.985);
      const aim = ss(0.02, 0.5, k);
      camera.lookAt(mix(camera.position.x, dive.to.x, aim), mix(camera.position.y, dive.to.y, aim), Math.min(dive.to.z, camera.position.z - 1));
      fov *= mix(1, 1.4, e);
      sh = mix(shift, 0, ss(0.2, 0.9, k));
      U.uExposure.value = EXPOSURE * (1 + 3 * e * e);
      dive.onProgress?.(k);
      if (k >= 1) { const rs = dive.resolve; dive = null; rs(); }
    }
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = -sh;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    camUniforms(fov, tanV);

    apply(st, now, dt);
    const m0 = performance.now();
    measure(st);
    measureMs += (performance.now() - m0 - measureMs) * 0.05;
    // v3.3 星尘字：home.ts 先在屏幕上挑好天上名字的位置，这里按 3D 的远近放进去、定好每份字聚到哪了
    const w0 = performance.now();
    onPlace?.(st, P);
    // v3.5：自己走的时候名字几乎不追（DUST.smoothGlide），跟造物一起在落定前聚清楚
    words.setFast(driven != null);
    // v3.6：字的显卡程序热好了才露面（textReady）
    if (textOn && textReady) words.frame(st, P, camera, now, dt);
    const mt = sd.items.get('motto');
    if (mt && textOn && textReady) {
      motU.uMotA.value.copy(mt.u.uAnchor.value); motU.uMotR.value.copy(mt.u.uRight.value); motU.uMotU.value.copy(mt.u.uUp.value);
      // v3.7：中文那句话写成光书（一个字一颗彗星），天上的星不再聚成它：换到中文就散回天上
      motU.uMotN.value.copy(mt.u.uNorm.value); motU.uMotF.value = mt.vis ? mt.u.uF.value * (mt.kaiZh ? 1 - words.lang : 1) : 0; motU.uMotLang.value = mt.kaiZh ? 0 : words.lang;
    } else motU.uMotF.value = 0;
    wordsMs += (performance.now() - w0 - wordsMs) * 0.05;

    drawScene(true);
    frames++;
    onFrame?.(st, P);
    // v3.8 页尾的小地球：在可见区域里才转、才画（home.ts 量好告诉它）；时钟定住（?t=）、减少动效时不转。
    // 按真实时间转（一帧最多算 2 秒，切回来的那一帧不猛跳）：画面那个钟一帧最多算 0.5 秒，一帧一秒多的机器上（工作流 Chromium 1440×900）照它走就成了 130 秒一圈
    globe?.frame(opts.freezeT != null || opts.reduced ? 0 : clamp(dtMs / 1000, 0, 2));

  }
  let onHitstop: (() => void) | null = null;
  let onPreFrame: ((now: number) => void) | null = null;
  let onPlace: ((s: State, P: number) => void) | null = null;
  let wordsMs = 0;
  requestAnimationFrame(frame);

  function setPaused(p: boolean) {
    if (p) running = false;
    else if (!running) { running = true; last = -1; requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', () => setPaused(document.hidden));
  // 切到后台再回来、3D 丢了：等浏览器还回来就接着画；还不回来就换静态图
  let lostTimer = 0;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    lostTimer = window.setTimeout(() => opts.onLost?.(), 3000);
  });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostTimer); rivKey = ''; layout(true); setPaused(false); });

  /** v3.3：字体载好以后排字、算字形、搭网格；那句话的落点填进天上那些星 */
  let textReady = false;
  async function buildText(defs: ItemDef[]) {
    if (!textOn) return;
    for (const d of defs) sd.define(d);
    await sd.build(['wmA', 'wmB', 'a2', 'a3', 'a4', 'a5', 'a6', 's0', 's1', 's2', 's3', 's4', 'motto']);
    sd.setBudget(DUST.tierK[tier]);
    // v3.6：字形图集马上交给显卡那份（下面热身画字那一下整张传上去、做好 mipmap），不留到头一回真画字的时候再传
    sd.syncAtlas();
    // 星尘字的碎块、字也先热一遍（v3.5）
    queueWarm(scene, ['refl', 'main']);
    queueWarm(textScene, ['canvas']);
    const mt = sd.items.get('motto');
    if (mt && mt.lay.en && mt.lay.zh) {
      const N = NMAX.skyStars, en = mt.lay.en.pts, zh = mt.lay.zh.pts;
      const aMot = skyGeo.getAttribute('aMot') as Float32BufferAttribute, aMotG = skyGeo.getAttribute('aMotG') as Float32BufferAttribute;
      for (let i = 0; i < N && i * 3 + 2 < en.length; i++) {
        const on = i % DUST.mottoEvery[1] < DUST.mottoEvery[0];
        aMot.setXYZW(i, en[i * 3], en[i * 3 + 1], zh[i * 3], zh[i * 3 + 1]);
        aMotG.setXYZ(i, on ? 1 : 0, en[i * 3 + 2], zh[i * 3 + 2]);
      }
      aMot.needsUpdate = true;
      aMotG.needsUpdate = true;
    }
    // v3.6：字的显卡程序、图集热好了才露面——开场那十秒里早就热完；走到一半才搭好的（开场快进、从栏目页回来马上划），等停下来热完再出来，
    // 不在走的时候现编（在动的时候 warmSome 不热）
    while (warmQ.length) await new Promise((r) => requestAnimationFrame(r));
    textReady = true;
    words.relayout();
  }

  return {
    canvas,
    renderer,
    camera,
    words,
    stardust: sd,
    globe,
    buildText,
    setTarget,
    fastForward,
    setParallax,
    project,
    clusterPoint,
    orbitPoint,
    enter,
    reset,
    drive,
    jump,
    hitstop,
    setHot,
    setPhone,
    layout: () => layout(true),
    setTextBox,
    setNameBoxes,
    /** v4.1：照页面现在的大小换好画布（没变就什么都不做）。转屏那一下页面先来量字在哪，画面的尺寸要等这一帧画之前才换，量之前先叫它换 */
    fit: () => layout(),
    get P() { return P; },
    get state() { return st; },
    get opener() { return opener; },
    get driven() { return driven != null; },
    get marks() { return marks; },
    marksAt,
    overlapScan,
    get phoneLay() { return { ...phoneLay }; },
    built: BUILT,
    gapBox,
    get measureMs() { return measureMs; },
    set onFrame(f: ((s: State, P: number) => void) | null) { onFrame = f; },
    set onHitstop(f: (() => void) | null) { onHitstop = f; },
    set onPreFrame(f: ((now: number) => void) | null) { onPreFrame = f; },
    set onPlace(f: ((s: State, P: number) => void) | null) { onPlace = f; },
    get wordsMs() { return wordsMs; },
    get textDpr() { return sceneRT ? textDpr : dpr; },
    get rt() { return !!sceneRT; },
    /** v3.4 验收（黑屏回归）：画面那张图现在多大、是第几张（尺寸一变就该是新建的一张，不是 setSize 改的那张） */
    get rtInfo() { return sceneRT ? { w: sceneRT.width, h: sceneRT.height, id: sceneRT.texture.id, dpr, cw: size.w, ch: size.h } : null; },
    setTextOn(on: boolean) { textOn = on; },
    /** v3.5：开头定档定到哪了（验收、?fps 看）；drop()：照自动降档那一步降一步（黑屏回归用：开头那一回量完以后不会再自己降） */
    q: () => ({
      decided: Q.decided, steps: Q.steps + Q.idleDrops, log: [...Q.log], adaptive, saved: !!saved, direct, warmLeft: warmLeft(), extraLeft: extraQ.length, warmed: warmN, warmTotal,
      probed: probe.done, cost: lastCost(), flushes, flushMs: +flushMsSum.toFixed(1), flushAt, textReady,
    }),
    /** v3.6：要走了——还没热完就在下一帧一口气热完（返回 true = 要热，热完以后 onWarmFlush 告诉自己走让多久） */
    warmNow,
    set onWarmFlush(f: ((ms: number) => void) | null) { onWarmFlush = f; },
    /** v3.6：进度 p 那一刻五样造物在屏幕上的位置（另一台镜头量，不碰画面）：开场把天上名字找落点那段程序先空跑几遍 */
    marksFor,
    get textReady() { return textReady; },
    /** v4.1 验收：河摆在哪、存河的那张图多大、各层画了多少颗（scripts/v41-check.mjs 照 river.ts 的算法另算一遍会动的那两层，跟画面对） */
    sky: () => ({
      t: clock, riv: RV.uRiv.value.toArray(), box: (galMat.uniforms.uBox.value as Vector4).toArray(), span: (galMat.uniforms.uSpan.value as Vector4).toArray(),
      lay: (galMat.uniforms.uLay.value as Vector4).toArray(), fin: st.fin, haze: [hazeRT.width, hazeRT.height, hazeLeft()],
    }),
    /** v3.6：显卡程序热完、试画完、开头定完档、字露面了（home.ts 这之后才空跑天上名字那段程序） */
    get warmed() { return warmLeft() === 0 && extraQ.length === 0 && Q.decided && textReady; },
    drop: () => dropStep(),
    fps: () => fpsStat(),
    direct,
    get frames() { return frames; },
    get dpr() { return dpr; },
    get tier() { return tier; },
    get size() { return size; },
  };
}

export type Genesis = ReturnType<typeof createGenesis>;
export { cl };

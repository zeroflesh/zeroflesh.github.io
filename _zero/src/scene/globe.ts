// v3.8 页尾门牌最底下那颗会转的小地球（Song 11-29 11:41「可以这样他在下面地球会转」）。
// 跟站上别的造物一个做法：粒子做的球——陆地的点密、海上的点稀（构建时在球面上均匀撒 1 万个点、判好哪些落在陆地上，见 scripts/globe/vite.mjs；
// 陆地的点全留，海上的留四分之一），颜色收在「开天」那个靛蓝里（陆地亮一档），边上一圈很淡的大气光。
// 手机上直径约 70 像素（CSS），电脑上约 90（大小照 index.astro 里那块画布）。
// 慢慢转，60 秒一圈（自西向东：正面的东西从左往右走）；转轴照地球歪 23.4°、北半球朝人多露一点；一开始正面朝新加坡那一带。
// 画在页尾自己那块小画布上（自己一个 WebGL，两个很小的显卡程序）：主画面那块画布滑过「开天」以后整个往上走了，页尾在它下面，画不到这里。
// 画面外不转、不画（home.ts 量它在不在可见区域里）；减少动效：不转（画一回就不再画）；网址带 ?t=（截图定住时钟）转到那一刻的样子、不再动。
// 开场预热：建 WebGL、编显卡程序、传点、先画一回，跟主画面的预热排在同一个队里（genesis.ts 的 queueExtra），第一次滑到页尾不现编、不现传。
// 档位：中档、低档少画点（陆地少一点、海上少得多；点的顺序打乱过，画前面一截形状还在）。没有 WebGL（静态图那条路）：用 2D 画布照同样的点画一张不转的。
import { GLOBE_N, GLOBE_LAND, globePoint } from 'virtual:globe';

type Tier = 'high' | 'mid' | 'low';
/** 一圈多少秒、海上的点留几成、各档画几成点（陆地 / 海）、转轴（度）、一开始正面朝东经多少度（新加坡 104°E）、颜色 */
export const GLOBE = {
  periodS: 60,
  oceanKeep: 0.25,
  tierLand: { high: 1, mid: 0.85, low: 0.7 } as Record<Tier, number>,
  tierSea: { high: 1, mid: 0.6, low: 0.4 } as Record<Tier, number>,
  tiltDeg: 23.4,
  noddDeg: 18,
  faceLon: 104,
  pad: 0.18,            // 画布四周比球多出来的一圈（放大气光），按球的直径算
  land: [0.66, 0.70, 1.0] as [number, number, number],
  ocean: [0.40, 0.46, 0.92] as [number, number, number],
  atm: [0.32, 0.39, 0.96] as [number, number, number],
  sun: [-0.55, 0.5, 0.67] as [number, number, number],   // 光从左上前方来（球有一点体积）
};

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 点：x、y、z（单位球，y 朝北极，经度 0 朝 +z、东经 90° 朝 +x）、陆地 1 / 海 0、一点随机的亮度。
 *  陆地的点排前面、海上的排后面，各自打乱（档位各画前面一截，形状还在） */
function buildPoints() {
  const bin = atob(GLOBE_LAND);
  const land: number[][] = [], sea: number[][] = [];
  // 格点太整齐，一倍屏上画出来是一圈圈的螺旋纹：每个点在球面上随手挪一点（不超过格距的四成多），看上去是撒的
  const J = 0.45 * Math.sqrt((4 * Math.PI) / GLOBE_N);
  for (let i = 0; i < GLOBE_N; i++) {
    const isLand = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
    if (!isLand && hash(i * 1.7 + 0.3) >= GLOBE.oceanKeep) continue;
    const [x, y, z] = globePoint(i, GLOBE_N);
    // 切面上两个方向：e1 = 北极 × p（往东），e2 = p × e1（往北）
    let e1x = z, e1z = -x;
    const l1 = Math.hypot(e1x, e1z) || 1; e1x /= l1; e1z /= l1;
    const e2x = y * e1z, e2y = z * e1x - x * e1z, e2z = -y * e1x;
    const u = (hash(i * 5.3 + 1.1) * 2 - 1) * J, v = (hash(i * 7.9 + 2.3) * 2 - 1) * J;
    let px = x + u * e1x + v * e2x, py = y + v * e2y, pz = z + u * e1z + v * e2z;
    const l = Math.hypot(px, py, pz); px /= l; py /= l; pz /= l;
    (isLand ? land : sea).push([px, py, pz, isLand, hash(i * 3.1 + 7.7)]);
  }
  const r = rng(20261129);
  for (const a of [land, sea]) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const all = [...land, ...sea];
  const data = new Float32Array(all.length * 5);
  all.forEach((k, i) => data.set(k, i * 5));
  return { data, n: all.length, land: land.length, sea: sea.length };
}

/** 转了 a（弧度）以后的转动（列优先，给 GLSL 的 mat3）：先绕地轴转，再朝人点一下头（北半球多露一点），再整个歪 23.4° */
function rotation(a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  const n = (GLOBE.noddDeg * Math.PI) / 180, cn = Math.cos(n), sn = Math.sin(n);
  const t = (-GLOBE.tiltDeg * Math.PI) / 180, ct = Math.cos(t), st = Math.sin(t);
  const ry = [c, 0, -s, 0, 1, 0, s, 0, c];       // x' = x c + z s，z' = −x s + z c：经度 λ 转到 λ + a
  const rx = [1, 0, 0, 0, cn, sn, 0, -sn, cn];   // 北极往人这边点头
  const rz = [ct, st, 0, -st, ct, 0, 0, 0, 1];   // 地轴往右歪
  const mul = (A: number[], B: number[]) => {
    const o = new Array(9).fill(0);
    for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) for (let k = 0; k < 3; k++) o[col * 3 + row] += A[k * 3 + row] * B[col * 3 + k];
    return o;
  };
  return new Float32Array(mul(rz, mul(rx, ry)));
}
/** 一开始正面朝 faceLon：正面那一点的经度 = −转角；转角一直往上加，正面的经度一直往西退（东西从左往右走） */
const PHI0 = (-GLOBE.faceLon * Math.PI) / 180;
const OMEGA = (2 * Math.PI) / GLOBE.periodS;
const SUN = (() => { const v = GLOBE.sun, l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();

const PT_VS = `
attribute vec3 aP;
attribute vec2 aK;
uniform mat3 uRot;
uniform float uR;
uniform vec2 uSize;
uniform vec3 uSun;
uniform vec3 uLand;
uniform vec3 uSea;
varying vec4 vC;
void main() {
  vec3 p = uRot * aP;
  float front = smoothstep(-0.03, 0.2, p.z);
  float land = aK.x;
  float shade = 0.4 + 0.6 * max(dot(p, uSun), 0.0);
  float a = mix(0.62, 0.95, land) * shade * (0.78 + 0.22 * aK.y) * front;
  vC = vec4(mix(uSea, uLand, land) * a, a);
  gl_Position = front > 0.001 ? vec4(p.xy * uR, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = mix(uSize.y, uSize.x, land) * mix(0.72, 1.0, max(p.z, 0.0));
}`;
const PT_FS = `
precision mediump float;
varying vec4 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  float k = exp(-d * 2.4) * (1.0 - smoothstep(0.7, 1.0, d));
  gl_FragColor = vC * k;
}`;
// 球身（很淡的深靛，中间亮一点点）+ 大气光（球边上一圈很淡的光，往外慢慢没）：一块铺满画布的四边形，颜色都按预乘的 alpha 出
const ATM_VS = `
attribute vec2 aQ;
uniform float uR;
varying vec2 vQ;
void main() { vQ = aQ / uR; gl_Position = vec4(aQ, 0.0, 1.0); }`;
const ATM_FS = `
precision mediump float;
varying vec2 vQ;
uniform vec3 uAtm;
uniform float uPxR;
void main() {
  float r = length(vQ);
  float body = 1.0 - smoothstep(1.0 - uPxR, 1.0 + uPxR, r);
  float bodyA = body * (0.30 + 0.16 * (1.0 - r * r));
  float fall = r > 1.0 ? exp(-pow((r - 1.0) / 0.075, 2.0)) : 1.0;
  float atmA = (smoothstep(0.8, 1.0, r) * fall * 0.24 + (r > 1.0 ? exp(-(r - 1.0) / 0.05) * 0.08 : 0.0)) * (1.0 - smoothstep(1.2, 1.32, r));
  vec3 c = vec3(0.06, 0.07, 0.19) * bodyA + uAtm * atmA;
  gl_FragColor = vec4(c, max(bodyA + atmA, max(c.r, max(c.g, c.b))));
}`;

export function createGlobe(o: { canvas: HTMLCanvasElement; reduced: boolean; freezeT: number | null }) {
  const pts = buildPoints();
  const cv = o.canvas;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let ready = false, lost = false, failed = false;
  let prog: WebGLProgram | null = null, atmProg: WebGLProgram | null = null;
  let buf: WebGLBuffer | null = null, quad: WebGLBuffer | null = null;
  const U: Record<string, WebGLUniformLocation | null> = {};
  let tier: Tier = 'high';
  let on = false;
  let angle = o.freezeT != null ? PHI0 + OMEGA * o.freezeT : PHI0;
  let drawnAt = NaN, dirty = true;
  let dpr = 1;
  const stat = { draws: 0, ms: 0, maxMs: 0, warmMs: 0, ctxMs: 0 };

  function sh(type: number, src: string) {
    const s = gl!.createShader(type)!;
    gl!.shaderSource(s, src);
    gl!.compileShader(s);
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS) && !gl!.isContextLost()) throw new Error('小地球：着色器 ' + gl!.getShaderInfoLog(s));
    return s;
  }
  function program(vs: string, fs: string, attrs: string[]) {
    const p = gl!.createProgram()!;
    gl!.attachShader(p, sh(gl!.VERTEX_SHADER, vs));
    gl!.attachShader(p, sh(gl!.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl!.bindAttribLocation(p, i, a));
    gl!.linkProgram(p);
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS) && !gl!.isContextLost()) throw new Error('小地球：显卡程序 ' + gl!.getProgramInfoLog(p));
    return p;
  }
  function measure() {
    // 一倍屏也按两倍画（浏览器缩回去，点不糊成一层、不起纹）；手机三倍屏照原样
    dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
    const w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; dirty = true; }
  }
  /** 建 WebGL、编两个显卡程序、把点传上去，再画一回（开场预热里做；用户第一次滑到页尾时什么都不用现做） */
  function init() {
    if (ready || failed) return;
    const t0 = performance.now();
    try {
      const attrs: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
      gl = (cv.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ?? (cv.getContext('webgl', attrs) as WebGLRenderingContext | null);
      stat.ctxMs = +(performance.now() - t0).toFixed(1);
      if (!gl) { failed = true; return; }
      prog = program(PT_VS, PT_FS, ['aP', 'aK']);
      atmProg = program(ATM_VS, ATM_FS, ['aQ']);
      for (const n of ['uRot', 'uR', 'uSize', 'uSun', 'uLand', 'uSea']) U[n] = gl.getUniformLocation(prog, n);
      for (const n of ['uR', 'uAtm', 'uPxR']) U['a' + n] = gl.getUniformLocation(atmProg, n);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, pts.data, gl.STATIC_DRAW);
      quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      ready = true;
      lost = false;
      measure();
      draw();
    } catch (e) { console.warn(e); failed = true; ready = false; }
    stat.warmMs = +(performance.now() - t0).toFixed(1);
  }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; ready = false; });
  cv.addEventListener('webglcontextrestored', () => { lost = false; gl = null; init(); });

  const counts = () => [Math.max(32, Math.round(pts.land * GLOBE.tierLand[tier])), Math.round(pts.sea * GLOBE.tierSea[tier])];
  function draw() {
    if (!gl || !ready || lost) return;
    const t0 = performance.now();
    const [nl, ns] = counts();
    const r = 1 / (1 + 2 * GLOBE.pad);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // 球身、大气光
    gl.useProgram(atmProg);
    gl.uniform1f(U.auR, r);
    gl.uniform3fv(U.auAtm, GLOBE.atm);
    gl.uniform1f(U.auPxR, 2 / Math.max(1, cv.width * r));
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disableVertexAttribArray(1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 点：先画海上的（暗、稀），再画陆地（亮、密）
    gl.useProgram(prog);
    gl.uniformMatrix3fv(U.uRot, false, rotation(angle));
    gl.uniform1f(U.uR, r);
    // 点多大（画布像素）：陆地约 1.45、海上约 1 个 CSS 像素
    gl.uniform2f(U.uSize, 1.45 * dpr, 1.05 * dpr);
    gl.uniform3fv(U.uSun, SUN);
    gl.uniform3fv(U.uLand, GLOBE.land);
    gl.uniform3fv(U.uSea, GLOBE.ocean);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    if (ns > 0) gl.drawArrays(gl.POINTS, pts.land, ns);
    gl.drawArrays(gl.POINTS, 0, nl);
    drawnAt = angle;
    dirty = false;
    stat.draws++;
    stat.ms = +(performance.now() - t0).toFixed(2);
    stat.maxMs = Math.max(stat.maxMs, stat.ms);
  }

  return {
    /** 开场预热（genesis 的队里排着）：建好、编好、传好、画一回 */
    warm: init,
    get ready() { return ready; },
    /** 在不在可见区域里（home.ts 每次滚动量）：不在就不转、不画 */
    setOn(v: boolean) { if (v && !on) dirty = true; on = v; },
    setTier(t: Tier) { if (t !== tier) { tier = t; dirty = true; } },
    /** 版面变了（转屏、改窗口）：画布按新的大小重来 */
    resize() { if (ready) measure(); dirty = true; },
    /** 每帧（genesis 的 frame 里，主画面画完以后）：在可见区域里才转、才画；角度没变、大小没变就不重画。dt：这一帧走了几秒（定住时钟、减少动效时给 0） */
    frame(dt: number) {
      if (!on) return;
      if (!ready) { if (!failed && !lost) init(); if (!ready) return; }
      angle += dt * OMEGA;
      if (dirty || angle !== drawnAt) draw();
    },
    stats: () => {
      const [nl, ns] = counts();
      return { ...stat, on, ready, failed, lost, tier, pts: nl + ns, land: nl, sea: ns, all: pts.n, angle: +angle.toFixed(4), lonFront: +((((-angle * 180) / Math.PI) % 360 + 540) % 360 - 180).toFixed(1), w: cv.width, h: cv.height };
    },
  };
}
export type Globe = ReturnType<typeof createGlobe>;

/** 没有 WebGL（静态图那条路）：2D 画布照同样的点画一张不转的（新加坡朝前） */
export function drawGlobe2D(cv: HTMLCanvasElement) {
  const ctx = cv.getContext('2d');
  if (!ctx) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
  cv.width = w; cv.height = h;
  const pts = buildPoints();
  const R = Math.min(w, h) / 2 / (1 + 2 * GLOBE.pad);
  const cx = w / 2, cy = h / 2;
  const m = rotation(PHI0);
  const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.25);
  g.addColorStop(0, 'rgba(15,18,48,.45)');
  g.addColorStop(0.78, 'rgba(15,18,48,.4)');
  g.addColorStop(0.82, 'rgba(82,100,245,.16)');
  g.addColorStop(1, 'rgba(82,100,245,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < pts.n; i++) {
    const x0 = pts.data[i * 5], y0 = pts.data[i * 5 + 1], z0 = pts.data[i * 5 + 2], land = pts.data[i * 5 + 3], rnd = pts.data[i * 5 + 4];
    const x = m[0] * x0 + m[3] * y0 + m[6] * z0, y = m[1] * x0 + m[4] * y0 + m[7] * z0, z = m[2] * x0 + m[5] * y0 + m[8] * z0;
    if (z < 0.05) continue;
    const shade = 0.4 + 0.6 * Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
    const a = (land ? 0.95 : 0.55) * shade * (0.78 + 0.22 * rnd);
    const c = land ? GLOBE.land : GLOBE.ocean;
    ctx.fillStyle = `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a.toFixed(3)})`;
    const s = land ? Math.max(1.5, 1.3 * dpr) : Math.max(1.1, 0.95 * dpr);
    ctx.fillRect(cx + x * R - s / 2, cy - y * R - s / 2, s, s);
  }
  return true;
}

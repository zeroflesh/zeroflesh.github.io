// 货架的着色器（光和影子是 v3.9 的；物件的颜色、料子是 v4.0 加的）。
// 光：太阳、夜灯、一盏很大很软的「天光」（从屋里那边来，给物件脚下、搁板和墙的夹角一点软软的暗），三盏都投真影子；外加一点不投影的环境光。
// 影子：每盏光一张深度图（正交，跟着光的方向），PCSS——先在一圈里找挡光的东西、算它离受光面多远，再按这个距离决定糊多大一圈：
// 贴着物件的地方实，离得远的地方虚。一张深度图同时出两样：颜色里打包的深度（找挡光的用），硬件比较的深度（糊的那一步用，每一下自带双线性）。
// 每个像素的采样圈按「交错梯度噪声」转一个角度；画面停下来以后每一帧换一个角度、镜头挪半个像素，叠十几帧取平均——噪点、锯齿都没了。
// 墙不画颜色：墙那块输出「跟页面上那面 CSS 墙一模一样就透明，有影子才盖一层」，画布四边跟页面永远接得上缝。

export const SHADOW_VS = /* glsl */`
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const SHADOW_FS = /* glsl */`
#include <packing>
void main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }
`;

export const SCENE_VS = /* glsl */`
attribute vec4 aC;
varying vec3 vW;
varying vec3 vN;
varying vec3 vO;
varying vec4 vC;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vO = position;
  vC = aC;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const LIGHT_UNIFORMS = (n: string) => `
uniform vec3 u${n}Dir;
uniform vec3 u${n}Col;
uniform mat4 u${n}Mat;
uniform vec4 u${n}P;      // x 深度范围（厘米），yz 每厘米多少 UV，w 光源半径的 tan
uniform vec2 u${n}B;      // x 法线外推（厘米），y 深度偏移（厘米）
uniform sampler2D u${n}Map;
uniform sampler2DShadow u${n}Cmp;
`;

export const SCENE_FS = /* glsl */`
#include <packing>
${LIGHT_UNIFORMS('Sun')}
${LIGHT_UNIFORMS('Lamp')}
${LIGHT_UNIFORMS('Fill')}
uniform vec3 uAmbTop;
uniform vec3 uAmbBot;
uniform vec3 uExpo;
uniform vec3 uWall;        // 页面上那面墙（sRGB 0..1）
uniform vec3 uWallRad;     // 墙没影子时的光（线性，乘了曝光以前）：镜子照出来的亮度跟着它
uniform vec3 uView;        // 朝镜头的方向
uniform float uFrame;
uniform vec4 uRect;        // 贴图（木纹、印的字）在物件坐标里的范围
uniform sampler2D uGlyph;
uniform int uKind;         // 0 物件、搁板（颜色和料子跟着顶点走） 6 正面印字的方块 7 墙
varying vec3 vW;
varying vec3 vN;
varying vec3 vO;
varying vec4 vC;           // 颜色（线性反照率）、料子（./props.ts 的 FIN）

const float KNEE = ${'0.78'};

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 vogel(int i, int n, float phi) {
  float r = sqrt((float(i) + 0.5) / float(n));
  float t = float(i) * 2.39996323 + phi;
  return vec2(cos(t), sin(t)) * r;
}

// PCSS：wp 世界坐标，n 法线，L 朝光的方向；SEARCH 找挡光的最远距离（厘米），MINP 最小的糊（厘米）
float pcss(sampler2D dm, sampler2DShadow cm, mat4 M, vec4 P, vec2 B, vec3 wp, vec3 n, vec3 L, float phi, int nb, int np, float SEARCH, float MINP) {
  float ndl = dot(n, L);
  vec3 p = wp + n * B.x * (1.0 + 2.0 * (1.0 - clamp(ndl, 0.0, 1.0)));
  vec4 sc = M * vec4(p, 1.0);
  if (sc.x <= 0.0 || sc.x >= 1.0 || sc.y <= 0.0 || sc.y >= 1.0 || sc.z >= 1.0) return 1.0;
  float z = sc.z - B.y / P.x;
  vec2 sr = P.yz * (SEARCH * P.w);
  float bs = 0.0, bn = 0.0;
  float d0 = unpackRGBAToDepth(texture2D(dm, sc.xy));
  if (d0 < z) { bs += d0; bn += 1.0; }
  for (int i = 0; i < 24; i++) {
    if (i >= nb) break;
    float d = unpackRGBAToDepth(texture2D(dm, sc.xy + vogel(i, nb, phi) * sr));
    if (d < z) { bs += d; bn += 1.0; }
  }
  if (bn < 0.5) return 1.0;
  float dz = max(0.0, z - bs / bn) * P.x;
  vec2 pr = P.yz * max(dz * P.w, MINP);
  float s = 0.0;
  for (int i = 0; i < 32; i++) {
    if (i >= np) break;
    s += texture(cm, vec3(sc.xy + vogel(i, np, phi + 1.3) * pr, z));
  }
  return s / float(np);
}

// 一点高光（宽、淡）：Blinn-Phong
float blinn(vec3 N, vec3 L, vec3 V, float e) { vec3 H = normalize(L + V); return pow(max(dot(N, H), 0.0), e) * (e + 8.0) / 25.0; }

// 釉面、漆面上照出来的屋子：背后是白墙，前面的屋子暗一截（天花板比地板亮）；光从哪边来，哪边就有一扇窗（四格玻璃，软边），夜里是一盏圆灯
float pane(vec2 q) {
  q = abs(q);
  return smoothstep(0.58, 0.46, q.x) * smoothstep(0.66, 0.54, q.y) * (1.0 - 0.75 * smoothstep(0.06, 0.025, min(q.x, q.y)));
}
vec3 envRoom(vec3 R, float vs, float vl) {
  vec3 c = uWallRad * mix(mix(0.08, 0.5, smoothstep(-0.4, 0.8, R.y)), 0.9, smoothstep(0.25, -0.25, R.z));
  float ds = dot(R, uSunDir), dl = dot(R, uLampDir);
  if (ds > 0.2 && vs > 0.0) {
    vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), Y = cross(uSunDir, X);
    c += uSunCol * 5.0 * vs * pane(vec2(dot(R, X), dot(R, Y)) / ds);
  }
  c += uLampCol * 6.0 * vl * smoothstep(0.9, 0.94, dl) + (uSunCol * max(ds, 0.0) * ds + uLampCol * max(dl, 0.0) * dl) * 0.35;
  return c;
}

float tone1(float x) { return x <= KNEE ? x : KNEE + (1.0 - KNEE) * (1.0 - exp(-(x - KNEE) / (1.0 - KNEE))); }
vec3 tone(vec3 c) { return vec3(tone1(c.r), tone1(c.g), tone1(c.b)); }
// 物件用的：太亮的地方一半按整体压（不然暖阳照在米色、木头上会压成柠檬黄）
vec3 toneObj(vec3 c) { float m = max(c.r, max(c.g, c.b)); return mix(tone(c), c * (tone1(m) / max(m, 1e-4)), 0.55); }
vec3 srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

// 值噪声：橙皮上的小坑、木纤维、纸纤维、果肉
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = uView;
  float fin = floor(vC.a + 0.5);
  vec3 alb = vC.rgb;
  // 料子的细节：两层噪声，坐标按料子挑——不管什么料子，一共只算两回
  if (fin == 2.0 || fin == 5.0 || fin == 8.0 || fin == 10.0) {
    vec3 qa = vO * 16.0, qb = vO * 41.0;
    if (fin == 8.0) { qa = vO * vec3(26.0, 0.9, 26.0); qb = vO * vec3(60.0, 2.6, 60.0); }
    else if (fin == 2.0) { qa = vO * 13.0; qb = vO.zxy * 13.0 + 7.3; }
    else if (fin == 10.0) qa = vO * 7.0;
    float n0 = vnoise(qa), n1 = vnoise(qb);
    if (fin == 2.0) {                                                 // 橙皮：法线按噪声歪一点，坑坑洼洼
      vec3 X = normalize(cross(N, vec3(0.31, 0.95, 0.07)));
      N = normalize(N + 0.1 * ((n0 - 0.5) * X + (n1 - 0.5) * cross(N, X)));
    } else if (fin == 8.0) {                                          // 木：图标上那些纹（贴图）+ 顺着纹的细纤维
      float ga = texture2D(uGlyph, (vO.xy - uRect.xy) / uRect.zw).a * smoothstep(-0.7, -0.25, vO.z);
      alb *= (1.0 - ga * vec3(0.17, 0.22, 0.30)) * (0.95 + 0.15 * (n0 * 0.6 + n1 * 0.4));
    } else if (fin == 5.0) alb *= 0.98 + 0.02 * (n0 + n1);            // 纸：一点点纤维
    else alb *= 0.9 + 0.2 * n0;                                       // 果肉：一粒一粒的
  }
  float phi = ign(gl_FragCoord.xy + uFrame * 5.588238) * 6.2831853;

  // 三盏光的影子（光没开、背着光的就不算）
  float ns = dot(N, uSunDir), nl = dot(N, uLampDir), nf = dot(N, uFillDir);
  float vs = 0.0, vl = 0.0, vf = 0.0;
  if (uSunCol.r + uSunCol.g + uSunCol.b > 0.001 && ns > -0.1) vs = pcss(uSunMap, uSunCmp, uSunMat, uSunP, uSunB, vW, N, uSunDir, phi, NB, NP, 18.0, 0.035);
  if (uLampCol.r + uLampCol.g + uLampCol.b > 0.001 && nl > -0.1) vl = pcss(uLampMap, uLampCmp, uLampMat, uLampP, uLampB, vW, N, uLampDir, phi + 0.7, NB, NP, 16.0, 0.05);
  if (nf > -0.1) vf = pcss(uFillMap, uFillCmp, uFillMat, uFillP, uFillB, vW, N, uFillDir, phi + 2.1, NBF, NPF, 12.0, 0.25);

  if (uKind == 7) {
  // 墙：纯漫反射，albedo 1
  vec3 rad = uSunCol * max(ns, 0.0) * vs + uLampCol * max(nl, 0.0) * vl + uFillCol * max(nf, 0.0) * vf + mix(uAmbBot, uAmbTop, 0.5);
  vec3 T = srgb(tone(uExpo * rad));
  T = min(T, uWall);
  vec3 q = T / max(uWall, vec3(1e-4));
  float a = clamp(1.0 - min(q.r, min(q.g, q.b)), 0.0, 1.0);
  if (a < 0.0015) { gl_FragColor = vec4(0.0); return; }
  gl_FragColor = vec4(max(T - (1.0 - a) * uWall, 0.0), a);
  return;
  }
  vec3 amb = mix(uAmbBot, uAmbTop, N.y * 0.5 + 0.5);
  // 底子：漫反射。叶子薄，背着光的那一面也透一点
  float wrap = fin == 6.0 ? 0.3 : fin == 0.0 ? 0.12 : 0.0;
  float ds = clamp((ns + wrap) / (1.0 + wrap), 0.0, 1.0);
  float dl = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
  float df = clamp((nf + wrap) / (1.0 + wrap), 0.0, 1.0);
  // 四周压暗（贴着别的东西的地方）：借天光那张影子；背着天光的面没得借，按一半算（慢慢过渡，不留棱）
  float ao = mix(0.5, vf, smoothstep(0.0, 0.35, nf));
  float occ = fin == 0.0 ? 0.72 + 0.28 * vf : 0.66 + 0.34 * ao;
  vec3 rad = alb * (uSunCol * ds * vs + uLampCol * dl * vl + uFillCol * df * vf + amb * occ);
  if (fin == 10.0) rad += alb * uWallRad * 0.42;                        // 果肉透光：里面自己亮一截
  // 面上那一层（釉、漆、油）。看它的眼睛按离着 40 厘米算（镜头是正交的，按平行算一整面平的反光就是死的）
  float coat = fin == 1.0 ? 0.9 : fin == 3.0 ? 0.9 : fin == 4.0 ? 1.3 : fin == 8.0 ? 0.2 : fin == 10.0 ? 1.0 : 0.0;
  if (coat > 0.0) {
    vec3 E = normalize(uView * 40.0 - vO);
    float F = coat * (0.042 + 0.34 * pow(1.0 - max(dot(N, E), 0.0), 5.0));
    rad = mix(rad, envRoom(reflect(-E, N), vs, vl) * (0.4 + 0.6 * ao), F);
  } else {
    rad += alb * amb * 0.05 * pow(1.0 - max(dot(N, V), 0.0), 3.0);    // 素坯、纸的一点绒光：掠射的地方微微亮
    // 一片柔的高光：素坯很淡；橙皮宽一点、亮一点；叶子一点点
    float e = fin == 2.0 ? 20.0 : 14.0, k = fin == 0.0 ? 0.03 : fin == 2.0 ? 0.16 : fin == 6.0 ? 0.05 : 0.0;
    rad += k * (uSunCol * vs * blinn(N, uSunDir, V, e) * max(ns, 0.0) + uLampCol * vl * blinn(N, uLampDir, V, e) * max(nl, 0.0));
  }
  if (fin == 9.0) {                                                   // 镜面：照着一片淡天（上深下浅画在顶点颜色里），影子在上面只有一点点；斜着一道亮
    float band = smoothstep(1.5, 0.2, abs(vO.x + (vO.y - 0.92) * 0.45 + 1.5)) * 0.4;
    rad = mix(alb, vec3(1.0), band) * uWallRad * (0.82 + 0.18 * max(vs, vl));
  }
  vec3 col = srgb(fin == 0.0 ? tone(uExpo * rad) : toneObj(uExpo * rad));
  if (uKind == 6) {
    vec2 uv = (vO.xy - uRect.xy) / uRect.zw;
    float ga = texture2D(uGlyph, uv).a;
    col = mix(col, vec3(0.08), ga * 0.94);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export const QUAD_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
/** 叠帧：新的一帧按 1/k 混进平均里 */
export const ACC_FS = /* glsl */`
uniform sampler2D uPrev;
uniform sampler2D uCur;
uniform float uW;
varying vec2 vUv;
void main() { vec4 a = texture2D(uPrev, vUv), b = texture2D(uCur, vUv); gl_FragColor = a + (b - a) * uW; }
`;
/** 把平均好的那张原样放到画布上 */
export const BLIT_FS = /* glsl */`
uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(uTex, vUv); }
`;

/** 线性 → 屏幕用的那条曲线（跟着色器里 tone1 一样），JS 这边算墙的曝光要用它的反函数 */
export const KNEE = 0.78;
export function toneInv(y: number) {
  if (y <= KNEE) return y;
  const q = Math.min(0.9999, (y - KNEE) / (1 - KNEE));
  return KNEE - (1 - KNEE) * Math.log(1 - q);
}
export function tone(x: number) { return x <= KNEE ? x : KNEE + (1 - KNEE) * (1 - Math.exp(-(x - KNEE) / (1 - KNEE))); }
export function lin(c: number) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function enc(x: number) { x = Math.max(0, Math.min(1, x)); return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; }

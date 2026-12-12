// v4.1「开天」的银河和纵深（Song 12-12 12:19–12:57：「最后那里型有了但是没做出星辰大海的感觉」「不要大海，我只是形容，只要星空」，选的 A 银河 + B 纵深）。
//   RIV_AT       河在哪、字后面哪几块留暗。
//   RIV_SHAPE    河长什么样（光雾、尘带），照一张真银河的照片量出来的数写的。
//   HAZE_FRAG    河贴在无穷远、不动，所以光雾和尘带开场画一次、存成一张图（genesis.ts 的 hazeStep），之后每帧只查图：细节给足，帧时间反倒比以前那团烟省。
//   GALAXY_READ  天那个着色器（glsl.ts 的 nebula）每帧怎么查：查图 + 字后面留暗 + 一层细颗粒。
//   GALAXY_VERT  新加的那几万颗星：位置全在显卡上按编号现算（一个坐标都不打包），一次画完四层：
//                远处几团小星系 → 近层 → 中层 → 河里和河外数不清的那些（贴在无穷远）。尘带查的是同一张图：挡住的地方，光雾和星点一起少。
// 坐标：都在「最后那个镜头」的正切平面上（弧度，x 朝右、y 朝上，原点是那个镜头正对着的方向）——镜头怎么升、怎么抬头，河都钉在天上。
// 能调的数在 tune.ts 的 GALAXY。
import { GALAXY } from './tune';
import type { Fin } from './timeline';

/** 写进 GLSL 的小数要带点 */
const f1 = (v: number) => (Number.isInteger(v) ? `${v}.` : String(v));

/** 河在哪、字后面哪几块留暗（天、星点都用） */
export const RIV_AT = /* glsl */ `
uniform vec4 uRiv;      // 河心 xy；河往哪走（cos、sin）：从河心往鲸那头
uniform vec4 uRivK;     // x 弯多少；y 往鲸那头淡得多慢（弧度）；z 河多宽（倍数）；w 鲸身边清多宽（1 / 弧度）
uniform vec4 uWin[7];   // 留暗的地方（正切平面）：那句话、五个名字、太阳；中心 xy，zw 是 1 / 半宽、1 / 半高（往外化开的那一圈算在里头）
uniform vec4 uWhale;    // 鲸身子那一条：头 xy、尾 zw
/** 河的坐标：x 顺着河（河心 0，往鲸那头是正），y 横着（正 = 右下那一侧） */
vec2 rivAt(vec2 T) {
  vec2 q = T - uRiv.xy;
  float u = dot(q, uRiv.zw);
  return vec2(u, (dot(q, vec2(uRiv.w, -uRiv.z)) - uRivK.x * u * u) / uRivK.z);
}
/** 那句话、五个名字后面留暗（鲸和太阳身边也清一清：鲸从河里跳出来，金色不被冲淡）：0 = 不压，1 = 正压着 */
float winAt(vec2 T) {
  float d = 1e3;
  for (int i = 0; i < 7; i++) {
    vec2 q = (T - uWin[i].xy) * uWin[i].zw;
    q *= q;
    d = min(d, dot(q, q) + (i < 6 ? 0. : .35));
  }
  // 鲸一直在转身：只清贴着身子那一圈，不拖着一大块影子走
  vec2 a = T - uWhale.xy, b = uWhale.zw - uWhale.xy;
  float q = length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-6), 0., 1.)) * uRivK.w;
  d = min(d, q * q * q * q + .35);
  float k = 1. / (1. + 1.1 * d);
  return k * k * (3. - 2. * k);
}
`;

/** 查那张图：x 有多亮（开过方），y 尘的纹理（-.4..+.4） */
export const HAZE_READ = /* glsl */ `
uniform sampler2D uHaze;
uniform vec4 uHazeB;       // 这张图从河的哪儿画起 xy、1 / 长宽 zw
vec2 hazeAt(vec2 r) {
  vec2 uv = (r - uHazeB.xy) * uHazeB.zw, d = abs(uv - .5), h = textureLod(uHaze, uv, 0.).rg;
  return vec2(max(d.x, d.y) < .5 ? h.x : 0., (h.y - .5) / 1.2);
}
`;

const L = GALAXY.look, D = GALAXY.dust;
const HAZE_HEAD = 0.6;   // 存图的时候亮度乘多少（河心最亮的地方正好不顶到头），查图的时候乘回来
/** 河长什么样 */
export const RIV_SHAPE = /* glsl */ `
// 随机数用整数算：以前那个 hash12 在 Song 这台电脑的核显上，格子两边算出来差一点点，天上拉出一道直缝
uvec4 uh4(ivec2 k) {          // 一格四个角一次算完
  uint a = uint(k.x) * 1597334673u, b = uint(k.y) * 3812015801u, a1 = a + 1597334673u, b1 = b + 3812015801u;
  uvec4 n = uvec4(a ^ b, a1 ^ b, a ^ b1, a1 ^ b1) * 1597334673u;
  n ^= n >> 15u;
  return n * 2246822519u;
}
/** 梯度噪声（-.6..+.6 上下）：比数值噪声少一半「一格一格」的感觉 */
float gn(vec2 p) {
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  uvec4 h = uh4(ivec2(i));
  vec4 d = (vec4(h >> 16u) / 32768. - 1.) * vec4(f.x, f.x - 1., f.x, f.x - 1.) + (vec4(h & 65535u) / 32768. - 1.) * vec4(f.y, f.y, f.y - 1., f.y - 1.);
  vec2 m = mix(d.xz, d.yw, u.x);
  return mix(m.x, m.y, u.y);
}
/** 分形噪声（0 上下，一倍标准差约 .1）：oct 几层，k 每细一层还剩多少（大 = 碎，小 = 柔） */
float fb(vec2 p, int oct, float k) {
  float s = 0., a = .5, w = 0.;
  for (int i = 0; i < oct; i++) {
    s += a * gn(p);
    w += a;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
    a *= k;
  }
  return s / w;
}
/** 顺着河：河心最亮，往两头慢慢淡 */
float rivAlong(float u) { return exp(-abs(u) / uRivK.y); }
/** 没有尘带的时候有多亮（1 = 河心正中）；c 是这儿的星云团（1 上下，一片亮一片暗）。照真银河的照片量的：横着切一刀，亮度是指数往下掉的——
 *  河心那一团每离开 .05 弧度（3 度）剩三分之一，顺着河长一倍多；外面一层宽而淡的，每 .13 弧度剩三分之一；河心往左上还鼓出一大片 */
float rivGlow(vec2 r, float c) {
  float u = r.x, v = r.y, al = rivAlong(u);
  float heart = ${f1(L.heart)} * exp(-sqrt(u * u / .0081 + v * v / .0022 + .04) + .2) * (.5 + .5 * c);
  float disk = ${f1(L.disk)} * al * exp(-sqrt(v * v + .0006) / .07) * c;
  float wide = ${f1(L.wide)} * al * exp(-sqrt(v * v + .002) / .13) * (.5 + .5 * c);
  float bulge = ${f1(L.bulge)} * exp(-(u * u / .055 + (v + .085) * (v + .085) / .012)) * (.4 + .6 * c);
  // 几片更亮的星云斑：河心左下一片、再往左一片、鲸身子底下一片——河两头都亮着，看着才是一条穿过去的河，不是中间一团
  vec3 cu = u - vec3(${L.clouds.map((k) => f1(k[0])).join(', ')}), cv = v - vec3(${L.clouds.map((k) => f1(k[1])).join(', ')});
  float cloud = dot(exp(-cu * cu / vec3(${L.clouds.map((k) => f1(k[3])).join(', ')}) - cv * cv / .0012), vec3(${L.clouds.map((k) => f1(k[2])).join(', ')}));
  return heart + disk + wide + bulge + cloud * c;
}
/** 尘带有多浓（光学厚度：透过来的光是 exp(-它)），还没算纹理 */
float rivLane(vec2 r) {
  float u = r.x, x = r.y + .056 - .075 * gn(vec2(u * 3.1 + 5.2, 7.7));
  // 主沟：贴着最亮的那一瓣（右下）边界清楚，另一边（左上）慢慢化开，化成碎碎的一大片
  float t = x > 0. ? ${f1(D.lane)} * exp(-x * x / .0005) + ${f1(D.low)} * exp(-x / .1) : ${f1(D.lane)} * exp(-x * x / .0012) + ${f1(D.up)} * exp(x / .16);
  // 两条岔：往鲸那头的一条往左上岔开，河心那头的一条斜着切到右下去
  float y1 = x + .34 * max(u - .1, 0.), y2 = x - .42 * max(-u - .2, 0.);
  t += exp(-y1 * y1 / .0009) * smoothstep(.1, .2, u) * smoothstep(.9, .4, u);
  return t + .8 * exp(-y2 * y2 / .0003) * smoothstep(-.2, -.3, u) * smoothstep(-.8, -.5, u);
}
/** 加上纹理 f。真的星际尘就是这样：浓淡按倍数起伏，粗细几层都有，浓的一团漆黑，外围一丝丝化开 */
float rivDust(float lane, float f) { return min(lane * exp(${f1(D.contrast)} * f), 9.); }
`;

/** 开场把河画成一张图 */
export const HAZE_FRAG = /* glsl */ `
uniform vec4 uHazeB;
varying vec2 vNdc;
void main() {
  vec2 uv = vNdc * .5 + .5, r = uHazeB.xy + uv / uHazeB.zw;
  float f = fb(r * vec2(6.2, 8.) + 3.1, 7, ${f1(D.rough)});
  float c = exp(${f1(L.clump)} * fb(r * vec2(5.5, 8.) + 41.7, 5, .72));
  float e = rivGlow(r, c) * exp(-rivDust(rivLane(r), f));
  // 开 .62 次方：「开天」那套压暗（kaiGrade）把暗部压掉很多，先抬回来，外面那层淡的才看得见；再开一次平方存进 8 位里，暗处不断层。头上留了余量，河心不会顶成一片平的
  float x = sqrt(min(${f1(HAZE_HEAD)} * pow(e, .62), 1.));
  // 图的四边收到全黑：河伸到画面外面很远的地方也不露出一道边
  vec2 m = smoothstep(vec2(0.), vec2(.05), uv) * smoothstep(vec2(0.), vec2(.05), 1. - uv);
  gl_FragColor = vec4(vec2(x * m.x * m.y, clamp(f * 1.2 + .5, 0., 1.)) + (float(uh4(ivec2(gl_FragCoord.xy)).x >> 8u) * 5.9604645e-8 - .5) / 255., 0., 1.);
}
`;

/** 每帧天上那条河：查图、字后面留暗、一层细颗粒 */
export const GALAXY_READ = /* glsl */ `
uniform float uCssPx;      // 一个 CSS 像素多少弧度（细颗粒的大小）
vec3 galaxy(vec2 T) {
  vec2 h = hazeAt(rivAt(T));
  if (h.x < .09) return vec3(0.);         // 河够不着的地方到这儿就完了
  float g = ${f1(+(1.7 / HAZE_HEAD).toFixed(4))} * h.x * h.x;
  // 名字、那句话后面也是一团尘：留暗的那几块跟着尘的纹理走，边是碎的，看不出一块方的阴影
  float w = winAt(T + h.y * vec2(.3, .26));
  if (w > .004) g *= exp(-.62 * w * (1. + 1.2 * exp(${f1(D.contrast)} * h.y)));
  // 细颗粒：一格一颗，歪着排、位置打散，多数看不见，亮的地方才看得出
  vec2 gp = mat2(.88, .47, -.47, .88) * T / max(uCssPx * 1.7, uPixAng * 2.4), gi = floor(gp);
  uvec2 q = uvec2(ivec2(gi)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n = (n ^ (n >> 15u)) * 2246822519u;
  float a = float(n >> 22u) / 1023.;
  vec2 gq = gp - gi - .5 - (vec2((n >> 11u) & 2047u, n & 2047u) / 2047. - .5) * .9;
  g *= .84 + 1.5 * a * a * a * exp(-dot(gq, gq) * 7.);
  return vec3(.82, .86, 1.) * max(g - .03, 0.);
}
`;

/** 几万颗星（一份点，按编号分四层）。uLay：x 几团小星系；y 近层到第几颗为止；z 中层到第几颗为止；w 一共多少颗 */
export const GALAXY_VERT = /* glsl */ `
attribute float aId;     // 第几颗（位置、亮度都由它现算）
uniform vec4 uFin;       // 最后那个镜头：x 抬头（弧度）、y 竖直半视角正切、z 宽高比、w 移轴
uniform vec4 uLay;
uniform vec4 uBox;       // 最后那个镜头看得见的天（正切平面）：左、下、右、上
uniform vec4 uSpan;      // 河在画面里从哪到哪（顺着河的弧度）xy；z 一个 CSS 像素多少弧度；w 近层最近的星还有多少秒到眼前
uniform float uStarIn;   // 河里那几万颗淡进来多少
uniform float uDeepIn;   // 中层、近层、小星系淡进来多少
uniform float uDpr;      // 一个 CSS 像素几个设备像素
uniform float uScreenH;  // 画面多高（设备像素）
uniform vec2 uLook;      // 鼠标视差（-1..1）
uniform float uKai;
varying vec2 vC;         // 正中间多亮（就是屏幕上看到的 0..1，不再过色调那一套）；哪一种：0 细点 1 没对上焦的一小片 2 带一点光晕的 3 小星系
varying vec3 vE;         // 小星系：压扁多少、朝向（cos、sin）
uvec4 pcg(uvec4 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}
vec4 rnd(int id, int k) { return vec4(pcg(uvec4(uint(id), uint(k), 2654435769u, 77u)) >> 8u) * 5.9604645e-8; }
vec2 gauss(vec2 r) { float a = TAU * r.y; return sqrt(-2. * log(max(r.x, 1e-6))) * vec2(cos(a), sin(a)); }
void main() {
  int id = int(aId + .5);
  vC = vec2(0.); vE = vec3(1., 1., 0.);
  gl_Position = vec4(0., 0., 2., 1.);
  gl_PointSize = 0.;
  vec4 r = rnd(id, 1), q = rnd(id, 2);
  vec2 T;
  float I, sz, kind = 0., dist = 2600.;     // 正中间多亮、多大（CSS 像素）、哪一种、摆多远（近层摆在造物前面，别的都在最后面）
  float px = uSpan.z;
  if (float(id) < uLay.x) {
    // —— 远处几团小星系：放在河外面，淡到要看几秒才发现 ——
    T = uWin[0].xy;
    for (int k = 0; k < 24; k++) {       // 一团一个高度，各挑一个离河远、不压着字的地方（挑不着就藏到那句话后面：等于没有）
      vec4 s = rnd(id * 24 + k, 5);
      vec2 c = mix(uBox.xy, uBox.zw, vec2(s.x * .9 + .05, .24 + .74 * (float(id) + .1 + .8 * s.y) / uLay.x));
      vec2 rr = rivAt(c);
      if (abs(rr.y) > .24 && winAt(c) < .06) { T = c; break; }
    }
    float a = TAU * q.x;
    vE = vec3(mix(.28, .75, q.y), cos(a), sin(a));
    kind = 3.; sz = mix(12., 24., q.z);
    I = .2 * uDeepIn * (1. - winAt(T));
  } else if (float(id) < uLay.z) {
    // —— 近层、中层：有真的距离，极慢地往后流（像镜头往河心飘）。z 是「还有几个 w 秒到眼前」——
    bool near = float(id) < uLay.y;
    float z0 = near ? 1. : 3.4, z1 = near ? 3.4 : 13.;
    float cyc = uTime / (uSpan.w * (z1 - z0)) + r.x;
    float n = floor(cyc), k = cyc - n;                // 走完一趟换一颗：新的一颗另挑地方
    vec4 s = rnd(id + int(n) * 7919, 3);
    float z = mix(z1, z0, k);
    // 近层在画面里头一点的地方冒出来：从看得见到滑出画面 20 秒以上
    vec2 far = mix(uBox.xy, uBox.zw, near ? s.xy * .76 + .12 : s.xy) - uRiv.xy;
    T = uRiv.xy + far * (z1 / z);
    T -= uLook * px * (near ? 16. : 5.) / z;          // 鼠标视差：近的多动一点
    I = smoothstep(0., .16, k) * smoothstep(1., .86, k) * uDeepIn;
    float m = pow(max(s.z, 1e-4), -.5);
    if (near) { kind = 1.; dist = 90.; sz = mix(3.4, 6.4, s.w) * mix(.8, 1.15, k); I *= .1 * min(m, 2.2) * (1. - .8 * winAt(T)); }
    else { sz = min(1.3 * pow(m, .2), 1.8); I *= .2 * min(m, 4.) * (1. - .7 * winAt(T)); }
  } else {
    // —— 河：数不清的那些，贴在无穷远 ——
    vec2 g = gauss(q.xy);
    float w = r.w;
    vec2 c;
    bool field = false;
    if (w < .32) { c = vec2(g.x * .16, g.y * .07 + .012); }                                     // 河心那一团
    else if (w < .84) {                                                                          // 顺着河：往两头越来越稀；芯密，外面宽而淡
      float a = uRivK.y * (1. - exp(-uSpan.y / uRivK.y)), k = uRivK.y * .6, b = k * (1. - exp(uSpan.x / k));
      float u = r.y * (a + b) < a ? -uRivK.y * log(1. - r.x * a / uRivK.y) : k * log(1. - r.x * b / k);
      float v = -log(max(q.z, 1e-5)) * (w < .62 ? .055 : .15);
      c = vec2(u, q.w < .5 ? v : -v);
    } else if (w < .87) {                                                                        // 几处更密的星团
      int j = int(floor(r.x * 6.));
      vec4 s = rnd(j, 9);
      c = vec2(mix(uSpan.x * .5, uSpan.y * .92, (float(j) + .2 + .6 * s.x) / 6.), (s.y - .4) * .16) + g * mix(.005, .012, s.z);
    } else { field = true; c = vec2(0.); }                                                       // 河外面稀稀的
    // 河的坐标 → 正切平面
    if (field) { T = mix(uBox.xy, uBox.zw, r.xy * 1.1 - .05); c = rivAt(T); }
    else T = uRiv.xy + uRiv.zw * c.x + vec2(uRiv.w, -uRiv.z) * (c.y * uRivK.z + uRivK.x * c.x * c.x);
    // 每暗一档颗数多三倍左右：一颗星的总光 = 随机数的 -0.84 次方（一百颗里一颗 48 倍，一千颗里一颗 330 倍）。屏幕上：九成刚看得见，百里挑一才亮，千里挑一带一点柔的光晕
    float m = pow(max(r.z, 2e-5), -.84);
    I = .092 * pow(m, .56);
    sz = min(.86 * pow(m, .1), 1.9);
    if (m > 330.) { kind = 2.; sz = 12.; I = .95; }
    I = min(I, .95);
    float f = hazeAt(c).y;      // 尘：跟光雾查同一张图
    I *= exp(-rivDust(rivLane(c), f) - winAt(T + f * vec2(.3, .26)) * (1. + 1.2 * exp(${f1(D.contrast)} * f))) * uStarIn;
  }
  if (I < .006) return;
  // 回到世界里的方向：贴在以眼睛为心的大球上
  vec3 v = normalize(vec3(T, -1.));
  float cp = cos(uFin.x), sp = sin(uFin.x);
  vec3 dir = vec3(v.x, cp * v.y - sp * v.z, sp * v.y + cp * v.z);
  // 地平线以下没有；靠地平线渐暗（跟天那个着色器同一段：0.2 屏）
  float above = dir.y / uPixAng / max(uScreenH, 1.);
  if (above < .001) return;
  I *= 1. - .86 * uKai * (1. - smoothstep(.015, .2, above));
  vec4 mv = viewMatrix * vec4(eyePos() + dir * dist, 1.);
  gl_Position = projectionMatrix * mv;
  // 不到一个设备像素的星画成一个多像素的软点，亮度按面积折回去；会动的（中层）再软一点，正压在一个像素上、跨在四个像素上一样亮，挪的时候不闪
  float d = sz * uDpr;
  if (kind < .5) { float dm = max(d, float(id) < uLay.z ? 2. : 1.5); I *= d * d / (dm * dm); d = dm * 2.6; }
  gl_PointSize = d;
  vC = vec2(I, kind);
}
`;
export const GALAXY_FRAG = /* glsl */ `
varying vec2 vC;
varying vec3 vE;
void main() {
  vec2 c = gl_PointCoord - .5;
  float l = length(c), a;
  if (vC.y > 2.5) {                                   // 小星系：一片斜着的椭圆，芯稍亮
    vec2 e = vec2(c.x * vE.y + c.y * vE.z, (c.y * vE.y - c.x * vE.z) / vE.x);
    float d2 = dot(e, e);
    a = (exp(-d2 * 26.) * .7 + exp(-d2 * 190.) * .7) * smoothstep(.5, .34, l);
  } else if (vC.y > 1.5) {                            // 千里挑一：一个芯 + 一点柔的光晕
    a = exp(-l * l * 420.) + .16 * exp(-l * 9.) * smoothstep(.5, .3, l);
  } else if (vC.y > .5) {                             // 近层：没对上焦，一小片软的
    a = smoothstep(.5, .12, l);
  } else {
    a = exp(-l * l * 22.);
  }
  a *= vC.x;
  if (a < .003) discard;
  // 跟全片一色：这一点暗就偏靛蓝，亮到头才是薰衣草白（照每一点自己的亮度算：照整颗星算，暗的星会发灰）
  gl_FragColor = vec4(mix(vec3(.48, .53, 1.), vec3(.92, .935, 1.), smoothstep(.08, .72, a)) * a, 1.);
}
`;

/** 河在这块屏上怎么走：河心、走向、弯多少（正切平面），河在画面里那一截有多长，近层的星最近多少秒到眼前 */
export function riverFit(f: Fin, cssH: number, tall: boolean) {
  const p = f.aspect < 0.8;
  const K = p ? (tall ? GALAXY.tall : GALAXY.short) : GALAXY.wide;
  // 比 16:9 还宽的屏：造物落在正中 16:9 的那个框里，河跟着造物走
  const kx = p ? 1 : Math.min(f.aspect, 16 / 9) / f.aspect;
  const at = (n: readonly number[]): [number, number] => [n[0] * kx * f.aspect * f.tanV, (n[1] - f.shift) * f.tanV];
  const h = at(K.heart), t = at(K.through);
  const l = Math.hypot(t[0] - h[0], t[1] - h[1]) || 1;
  const c = (t[0] - h[0]) / l, s = (t[1] - h[1]) / l;
  const box: [number, number, number, number] = [-f.aspect * f.tanV, -Math.tan(f.pitch), f.aspect * f.tanV, (1 - f.shift) * f.tanV];
  // 河的中线从哪进画面、从哪出去
  const inside = (u: number) => {
    const v = K.bend * u * u, x = h[0] + c * u + s * v, y = h[1] + s * u - c * v;
    return x > box[0] && x < box[2] && y > box[1] && y < box[3];
  };
  let ua = 0, ub = 0;
  while (ua > -3 && inside(ua - 0.02)) ua -= 0.02;
  while (ub < 3 && inside(ub + 0.02)) ub += 0.02;
  // 存河那张图：顺着河两头各多画一截（走进来的路上镜头还没到位，看得见画面外面一点），横着画到光雾正好没了的地方
  const hz: [number, number, number, number] = [ua - 0.42, -0.47, ub - ua + 0.84, 0.94];
  // 从河心到画面最远那个角有多少 CSS 像素：近层最快的星在那儿，一秒不许快过 GALAXY.maxPx
  const pxRad = (2 * f.tanV) / Math.max(1, cssH);
  let far = 0;
  for (const x of [box[0], box[2]]) for (const y of [box[1], box[3]]) far = Math.max(far, Math.hypot(x - h[0], y - h[1]));
  return { heart: h, dir: [c, s] as [number, number], bend: K.bend, tail: K.tail, width: K.width, box, span: [ua - 0.12, ub + 0.12] as [number, number], haze: hz, pxRad, near: far / pxRad / GALAXY.maxPx };
}

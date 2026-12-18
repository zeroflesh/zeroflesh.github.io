import{A as e,C as t,D as n,E as r,F as i,M as a,N as o,O as s,P as c,S as l,T as u,_ as d,a as f,c as p,d as m,f as h,g,h as _,k as v,m as y,n as b,o as x,p as S,r as C,s as w,t as ee,u as T,v as E,w as D,x as O}from"./three.module.CWUM2awt.js";import{A as k,C as A,D as te,E as j,F as ne,I as re,L as ie,M as ae,N as oe,O as se,P as ce,R as le,S as ue,T as M,_ as de,a as fe,b as N,c as P,d as F,f as pe,g as I,h as me,i as he,j as ge,k as _e,l as ve,m as ye,n as L,o as be,p as xe,r as Se,s as Ce,t as we,u as Te,v as Ee,w as De,x as Oe,y as ke}from"./index.astro_astro_type_script_index_0_lang.DuXtVHhF.js";import{createGlobe as Ae}from"./globe.BxB4rfjq.js";var R=e=>Number.isInteger(e)?`${e}.`:String(e),je=`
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
`,Me=`
uniform sampler2D uHaze;
uniform vec4 uHazeB;       // 这张图从河的哪儿画起 xy、1 / 长宽 zw
vec2 hazeAt(vec2 r) {
  vec2 uv = (r - uHazeB.xy) * uHazeB.zw, d = abs(uv - .5), h = textureLod(uHaze, uv, 0.).rg;
  return vec2(max(d.x, d.y) < .5 ? h.x : 0., (h.y - .5) / 1.2);
}
`,z=A.look,B=A.dust,Ne=.6,Pe=`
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
  float heart = ${R(z.heart)} * exp(-sqrt(u * u / .0081 + v * v / .0022 + .04) + .2) * (.5 + .5 * c);
  float disk = ${R(z.disk)} * al * exp(-sqrt(v * v + .0006) / .07) * c;
  float wide = ${R(z.wide)} * al * exp(-sqrt(v * v + .002) / .13) * (.5 + .5 * c);
  float bulge = ${R(z.bulge)} * exp(-(u * u / .055 + (v + .085) * (v + .085) / .012)) * (.4 + .6 * c);
  // 几片更亮的星云斑：河心左下一片、再往左一片、鲸身子底下一片——河两头都亮着，看着才是一条穿过去的河，不是中间一团
  vec3 cu = u - vec3(${z.clouds.map(e=>R(e[0])).join(`, `)}), cv = v - vec3(${z.clouds.map(e=>R(e[1])).join(`, `)});
  float cloud = dot(exp(-cu * cu / vec3(${z.clouds.map(e=>R(e[3])).join(`, `)}) - cv * cv / .0012), vec3(${z.clouds.map(e=>R(e[2])).join(`, `)}));
  return heart + disk + wide + bulge + cloud * c;
}
/** 尘带有多浓（光学厚度：透过来的光是 exp(-它)），还没算纹理 */
float rivLane(vec2 r) {
  float u = r.x, x = r.y + .056 - .075 * gn(vec2(u * 3.1 + 5.2, 7.7));
  // 主沟：贴着最亮的那一瓣（右下）边界清楚，另一边（左上）慢慢化开，化成碎碎的一大片
  float t = x > 0. ? ${R(B.lane)} * exp(-x * x / .0005) + ${R(B.low)} * exp(-x / .1) : ${R(B.lane)} * exp(-x * x / .0012) + ${R(B.up)} * exp(x / .16);
  // 两条岔：往鲸那头的一条往左上岔开，河心那头的一条斜着切到右下去
  float y1 = x + .34 * max(u - .1, 0.), y2 = x - .42 * max(-u - .2, 0.);
  t += exp(-y1 * y1 / .0009) * smoothstep(.1, .2, u) * smoothstep(.9, .4, u);
  return t + .8 * exp(-y2 * y2 / .0003) * smoothstep(-.2, -.3, u) * smoothstep(-.8, -.5, u);
}
/** 加上纹理 f。真的星际尘就是这样：浓淡按倍数起伏，粗细几层都有，浓的一团漆黑，外围一丝丝化开 */
float rivDust(float lane, float f) { return min(lane * exp(${R(B.contrast)} * f), 9.); }
`,Fe=`
uniform vec4 uHazeB;
varying vec2 vNdc;
void main() {
  vec2 uv = vNdc * .5 + .5, r = uHazeB.xy + uv / uHazeB.zw;
  float f = fb(r * vec2(6.2, 8.) + 3.1, 7, ${R(B.rough)});
  float c = exp(${R(z.clump)} * fb(r * vec2(5.5, 8.) + 41.7, 5, .72));
  float e = rivGlow(r, c) * exp(-rivDust(rivLane(r), f));
  // 开 .62 次方：「开天」那套压暗（kaiGrade）把暗部压掉很多，先抬回来，外面那层淡的才看得见；再开一次平方存进 8 位里，暗处不断层。头上留了余量，河心不会顶成一片平的
  float x = sqrt(min(${R(Ne)} * pow(e, .62), 1.));
  // 图的四边收到全黑：河伸到画面外面很远的地方也不露出一道边
  vec2 m = smoothstep(vec2(0.), vec2(.05), uv) * smoothstep(vec2(0.), vec2(.05), 1. - uv);
  gl_FragColor = vec4(vec2(x * m.x * m.y, clamp(f * 1.2 + .5, 0., 1.)) + (float(uh4(ivec2(gl_FragCoord.xy)).x >> 8u) * 5.9604645e-8 - .5) / 255., 0., 1.);
}
`,V=`
uniform float uCssPx;      // 一个 CSS 像素多少弧度（细颗粒的大小）
vec3 galaxy(vec2 T) {
  vec2 h = hazeAt(rivAt(T));
  if (h.x < .09) return vec3(0.);         // 河够不着的地方到这儿就完了
  float g = ${R(+(1.7/Ne).toFixed(4))} * h.x * h.x;
  // 名字、那句话后面也是一团尘：留暗的那几块跟着尘的纹理走，边是碎的，看不出一块方的阴影
  float w = winAt(T + h.y * vec2(.3, .26));
  if (w > .004) g *= exp(-.62 * w * (1. + 1.2 * exp(${R(B.contrast)} * h.y)));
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
`,Ie=`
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
    I *= exp(-rivDust(rivLane(c), f) - winAt(T + f * vec2(.3, .26)) * (1. + 1.2 * exp(${R(B.contrast)} * f))) * uStarIn;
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
`,Le=`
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
`;function Re(e,t,n){let r=e.aspect<.8,i=r?n?A.tall:A.short:A.wide,a=r?1:Math.min(e.aspect,16/9)/e.aspect,o=t=>[t[0]*a*e.aspect*e.tanV,(t[1]-e.shift)*e.tanV],s=o(i.heart),c=o(i.through),l=Math.hypot(c[0]-s[0],c[1]-s[1])||1,u=(c[0]-s[0])/l,d=(c[1]-s[1])/l,f=[-e.aspect*e.tanV,-Math.tan(e.pitch),e.aspect*e.tanV,(1-e.shift)*e.tanV],p=e=>{let t=i.bend*e*e,n=s[0]+u*e+d*t,r=s[1]+d*e-u*t;return n>f[0]&&n<f[2]&&r>f[1]&&r<f[3]},m=0,h=0;for(;m>-3&&p(m-.02);)m-=.02;for(;h<3&&p(h+.02);)h+=.02;let g=[m-.42,-.47,h-m+.84,.94],_=2*e.tanV/Math.max(1,t),v=0;for(let e of[f[0],f[2]])for(let t of[f[1],f[3]])v=Math.max(v,Math.hypot(e-s[0],t-s[1]));return{heart:s,dir:[u,d],bend:i.bend,tail:i.tail,width:i.width,box:f,span:[m-.12,h+.12],haze:g,pxRad:_,near:v/_/A.maxPx}}var ze=e=>e.toFixed(4),Be=`
precision highp float;
#define PI 3.14159265
#define TAU 6.28318531
#define DH ${ze(240)}
#define DW ${ze(me)}
#define DT ${ze(ye)}
#define Z0 ${ze(I)}
#define CELL ${ze(pe)}

uniform float uTime;       // 场景时钟（秒）：顿帧时停
uniform float uLight;      // 门后那盏光有多亮
uniform vec3 uLightCol;    // 它这一幕的颜色（亮的地方会自己发白）
uniform float uExposure;
uniform float uPixAng;     // 一个像素多少弧度
uniform vec3 uCamPos;
uniform float uMirror;     // 1 = 正在画水里的倒影
uniform float uOpen;       // 门开的角度（弧度）
uniform float uDawn;       // 开场：世界有了多少（地平线、雾）
uniform float uFlood;      // 第七幕：白光盖满
uniform float uDark;       // 第七幕：造物成剪影
uniform vec4 uHole[5];     // 门上五个窗（投到门面那个平面上的矩形）
uniform vec4 uHoleCol[5];  // 窗里的颜色，a = 开了多少
uniform vec4 uLights[6];   // 六盏灯：xyz 位置，w 光晕半径
uniform vec4 uLightC[6];   // rgb 亮度，a = 水上光路的强度
// —— 第七幕「开天」——
uniform float uRise;       // 门上的石头升天走到哪了（0..1）
uniform float uCrack;      // 门裂开：缝里透光、轻轻抖
uniform float uGone;       // 门洞里那片光走了多少
uniform float uSky;        // 进了第七幕多少：星挂到无穷远那个球上
uniform float uRiseW;      // 石头往两边散多开（竖着的手机屏窄，收一点，别都飞出屏）
uniform vec3 uFive[5];     // 五样造物的颜色（线性）：琥珀金、品红、冷青、暗红、靛紫

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(float x) {
  float i = floor(x), fr = fract(x);
  float u = fr * fr * (3. - 2. * fr);
  return mix(hash11(i), hash11(i + 1.), u);
}
vec3 tonemap(vec3 x) {
  x = max(x, 0.) * uExposure;
  return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
}
vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
}
float rectSD(vec2 p, vec2 bmin, vec2 bmax) {
  vec2 c = (bmin + bmax) * .5, h = (bmax - bmin) * .5;
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.);
}
mat3 rotAxis(vec3 ax, float a) {
  float s = sin(a), c = cos(a), oc = 1. - c;
  return mat3(oc * ax.x * ax.x + c, oc * ax.x * ax.y + ax.z * s, oc * ax.z * ax.x - ax.y * s,
              oc * ax.x * ax.y - ax.z * s, oc * ax.y * ax.y + c, oc * ax.y * ax.z + ax.x * s,
              oc * ax.z * ax.x + ax.y * s, oc * ax.y * ax.z - ax.x * s, oc * ax.z * ax.z + c);
}
vec3 eyePos() { return uMirror > .5 ? vec3(uCamPos.x, -uCamPos.y, uCamPos.z) : uCamPos; }

// 门后面那盏光（藏在门正后方，看得见光，看不见光源），在门面那个平面上量
float coreGlow(vec2 q) {
  float r = length((q - vec2(0., DH * .46)) * vec2(1., 1.15));
  return 2. * exp(-r / 22.) + .8 * exp(-r / 88.) + .05 * exp(-r / 215.);
}
// 方向决定的天：头顶暗，地平线亮，正前方（门后）最亮
vec3 skyBase(vec3 rd) {
  float el = rd.y;
  float az = atan(rd.x, -rd.z);
  float front = exp(-az * az * 1.6);
  vec3 tint = mix(uLightCol, vec3(1.), .55);
  vec3 zen = vec3(.0005, .00058, .0008) + vec3(.006, .0065, .008) * uLight;
  vec3 hor = vec3(.0009, .001, .0013) + uLight * (vec3(.006, .0065, .0078) + .028 * front * tint);
  float band = exp(-max(el, 0.) * 7.5);
  float low = exp(-max(el, 0.) * 45.);
  return mix(zen, hor, band) + hor * .6 * low;
}
// 门洞：门里面就是光本身，只有门开了缝、或者门上开了窗才看得见；门外一圈是光晕和贴着门轮廓的亮边
vec3 portal(vec3 ro, vec3 rd, out float inside) {
  inside = 0.;
  if (rd.z > -1e-4 || ro.z < Z0) return vec3(0.);
  float t = (Z0 - ro.z) / rd.z;
  vec2 q = ro.xy + rd.xy * t;
  float d0 = rectSD(q, vec2(-DW * .5, 0.), vec2(DW * .5, DH));
  float d = max(d0, 0.);
  float g = coreGlow(q);
  float near = exp(-abs(q.y - DH * .46) / 150.);
  float cor = (2.4 * exp(-d / 1.2) + .8 * exp(-d / 5.5) + .3 * exp(-d / 22.)) * (.22 + .78 * near) * (.25 + g * .6);
  vec3 halo = uLightCol * (g + cor) + vec3(.4) * cor * exp(-d / 3.);
  if (d0 < 0.) {
    inside = 1.;
    float core = mix(40. * exp(-length(q - vec2(0., DH * .46)) / 190.) + 8., 6. * exp(-abs(q.x) / 13.) * (.5 + .5 * exp(-abs(q.y - DH * .45) / 80.)) + .12 + 1.1 * exp(-length(q - vec2(0., DH * .46)) / 34.), uCrack);
    vec3 c = mix(uLightCol, vec3(1.), .78) * core;
    for (int k = 0; k < 5; k++) {
      float a = uHoleCol[k].a;
      if (a > .001) {
        float dh = rectSD(q, uHole[k].xy, uHole[k].zw);
        vec2 hc = (uHole[k].xy + uHole[k].zw) * .5;
        float cen = exp(-length(q - hc) / 9.);
        c = mix(c, mix(uHoleCol[k].rgb * 1.7, vec3(1., .97, .92) * 3.2, cen * .7) * (1. + 2.2 * cen), (1. - smoothstep(-1.5, 3., dh)) * a);
      }
    }
    // 第七幕：石头把光带上天，门洞里只剩空的（门原来的位置什么都不剩）
    return mix(halo, c, smoothstep(.5, mix(1.8, 14., uCrack), -d0)) * uLight * (1. - uGone);
  }
  return halo * uLight * (1. - uGone * .85) * mix(1., .28, max(uSky, uCrack));
}
// 门后的光照亮的空气（雾），门脚最浓
vec3 airLight(vec3 p, vec3 rd) { return mix(uLightCol, vec3(1.), .4) * coreGlow(p.xy) * .2 * uLight + skyBase(rd); }

// 从眼睛看过去，这个点（在门面后面）是不是落在门洞里：门洞里只有光，什么都看不见
bool inAperture(vec3 P) {
  vec3 e = eyePos();
  if (P.z > Z0 - .3 || e.z < Z0) return false;
  float t = (Z0 - e.z) / (P.z - e.z);
  vec2 q = e.xy + (P.xy - e.xy) * t;
  return abs(q.x) < DW * .5 && q.y > 0. && q.y < DH;
}

// —— 第七幕：门上的石头一块块松开、往上飞，到了天上炸成星 ——
// 门上 (col, row) 那块石头的中心（门扇转了 uOpen 以后）
vec3 doorCell(float col, float row) {
  float side = col < 5.5 ? -1. : 1.;
  vec3 c0 = vec3(-DW * .5 + (col + .5) * CELL, (row + .5) * CELL, Z0 - DT * .5);
  float a = -side * uOpen;
  float ca = cos(a), sa = sin(a);
  vec3 hinge = vec3(side * DW * .5, 0., Z0);
  vec3 r = c0 - hinge;
  return hinge + vec3(ca * r.x + sa * r.z, r.y, -sa * r.x + ca * r.z);
}
// 什么时候松开（uRise 的单位）：从顶上一行一行往下，带一点乱；松开以后飞 0.42
float riseT(float row, float r) { return .58 * clamp(.74 * (1. - row / 26.) + .26 * r, 0., 1.); }
float riseS(float row, float r) { return clamp((uRise - riseT(row, r)) / .42, 0., 1.); }
// 飞的路：先松开、往上浮，再越飞越快、往两边散；s = 0.55 那一下在天上炸成星
vec3 risePath(vec3 pc, vec4 rnd, float s) {
  float e = s * s * (3. - 2. * s);
  float side = pc.x < 0. ? -1. : 1.;
  vec3 P1 = pc + vec3(side * 4. * rnd.z, 40. + 70. * rnd.y, 8. * (rnd.w - .5));
  vec3 P2 = vec3(pc.x * mix(1., 1.8, uRiseW) + side * (20. + 60. * rnd.z) * uRiseW, pc.y + 150. + 140. * rnd.x, pc.z + 50. * (rnd.y - .5));
  vec3 P3 = vec3(pc.x * mix(1., 3., uRiseW) + side * (90. + 260. * rnd.w) * uRiseW, 520. + 380. * rnd.z + pc.y * .4, pc.z + 60. - 120. * rnd.y);
  float u = 1. - e;
  return u * u * u * pc + 3. * u * u * e * P1 + 3. * u * e * e * P2 + e * e * e * P3;
}
// 五种颜色里挑一种（石头被光点亮时带一点它的颜色）
vec3 five(float r) { return r < .2 ? uFive[0] : r < .4 ? uFive[1] : r < .6 ? uFive[2] : r < .8 ? uFive[3] : uFive[4]; }

// 五样造物各自那盏灯照到一个面上
vec3 creationLight(vec3 P, vec3 N, vec3 V) {
  vec3 c = vec3(0.);
  for (int i = 1; i < 6; i++) {
    vec3 L = uLights[i].xyz - P;
    float d2 = dot(L, L);
    vec3 l = L * inversesqrt(d2 + 1e-4);
    float r = uLights[i].w;
    float diff = max(dot(N, l), 0.);
    vec3 h = normalize(l + V);
    float spec = pow(max(dot(N, h), 0.), 40.) * .6;
    c += uLightC[i].rgb * (diff + spec) / (1. + d2 / (r * r));
  }
  return c * .32;
}
`,Ve=`
uniform vec3 uInk;         // 这个世界的暗（墨蓝，显示空间 0..1）：没有光的地方就是它；门用更暗的一档
uniform float uKai;        // v3.7「开天」压成一色靛蓝走到哪了（0..1）
uniform float uGoldK;      // v3.7 1 = 这样东西是千手院的太阳：留暖金
float dither() { return (hash12(gl_FragCoord.xy) + hash12(gl_FragCoord.xy + 17.17) - 1.) / 255.; }
// 光叠在墨蓝上（滤色）：一点光都没有的地方正好是墨蓝，亮的地方照旧亮
vec3 inked(vec3 srgb, vec3 ink) { return 1. - (1. - ink) * (1. - srgb); }
// k：亮度压多狠（天、星云 1.7：中间调压下去，画面大半是暗的；造物、星 1.35：靠深浅分开，芯子还是亮的）
vec3 kaiGrade(vec3 c, float gold, float k) {
  if (uKai <= 0.) return c;
  float L = pow(clamp(dot(c, vec3(.2126, .7152, .0722)), 0., 1.), k);
  // 靛蓝的深浅：0 → 黑（墨蓝的底由 inked 垫）、.3 深靛、.65 雾蓝、1 薰衣草白
  vec3 m = L < .3 ? mix(vec3(0.), vec3(.070, .085, .230), L / .3)
         : L < .65 ? mix(vec3(.070, .085, .230), vec3(.360, .380, .680), (L - .3) / .35)
         : mix(vec3(.360, .380, .680), vec3(.930, .935, 1.), (L - .65) / .35);
  // 千手院的太阳：暖金（照小样 B，色相 38° 上下），亮的地方也不发白、不偏柠檬黄——三个通道一起按亮度缩，色相不跟着亮度跑
  vec3 g = vec3(1., .80, .46) * min(1., pow(L, .8) * 1.05);
  return mix(c, mix(m, g, gold), uKai);
}
vec4 outColor(vec3 lin) {
  if (uMirror > .5) { vec3 e = lin / (1. + lin); return vec4(min(e, vec3(.996)), 1.); }
  return vec4(inked(kaiGrade(toSRGB(tonemap(lin)), uGoldK, 1.1), uInk) + dither(), 1.);
}
vec4 outGlow(vec3 lin) { return vec4(kaiGrade(toSRGB(tonemap(lin)), uGoldK, 1.1), 1.); }
`,He=`
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 1., 1.);
}
`,Ue=`
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec2 uRes;
uniform sampler2D uRefl;
uniform float uReflOn;
uniform float uHorizon;    // 开场：地平线从门脚往两边划开了多少
uniform float uReach;      // 开场：光路铺到离门多远（0..1，1 = 脚下）
uniform vec4 uShock;       // 冲击波：xyz 水面上的圆心，w 半径
uniform float uShockI;
uniform float uGrid;       // 第六幕：水上的格网
uniform float uGridR;
uniform vec3 uGridCol;
uniform float uGap;        // 门缝的半宽（世界单位），管水上那道扇形的光
uniform float uFloodB;     // 整屏的白（v3 第七幕用的，v3.1 起一直是 0）
uniform float uCalm;       // 第七幕：水面平成一面镜子
uniform float uNeb;        // 第七幕：星云铺开了多少（0..1）
uniform float uNebI;       // 星云多亮
uniform float uNebQ;       // 档位：2 = 云 + 丝 + 尘；1 = 少一层丝
uniform vec4 uFin;         // 最后那个镜头：x 抬头（弧度）、y 竖直半视角正切、z 宽高比、w 移轴
uniform vec4 uNebSrc[5];   // 五样造物在最后那个镜头里的位置（x 乘过宽高比）：xy；z 它从什么时候开始散；w 亮度
uniform vec4 uTextWin;     // 那句话那块天（同样的坐标）：中心 xy、半宽半高 zw；留暗
uniform vec3 uInkW;        // 水的暗：比天（uInk）再暗一点
uniform float uScreenH;    // v3.7：画面多高（像素）：「开天」下半截从地平线往上这么多屏开始渐暗
uniform float uRiver;      // v4.1：那团烟收拢成河走到哪了（0 = 还是烟，1 = 全是河）
uniform float uFine;       // v4.1：烟里的细丝、尘还留多少（河出来以前收掉）
varying vec2 vNdc;

// —— 第七幕的星云：五种颜色从五样造物身上散开，铺满整片天 ——
// 坐标用最后那个镜头的屏幕坐标（x 乘宽高比）：星云挂在无穷远，镜头怎么升、怎么抬头，它都钉在天上；倒影用反射的方向查同一片
// v4.1：隔壁那个角用 floor(i + 1.5) 求。直接写 i + 1. 的话，显卡编译器会把它拆开跟后面的乘法并到一起，格子两边算出来差一点点，Song 这台电脑的核显上天里露一道直缝
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p), j = floor(i + 1.5);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(vec2(j.x, i.y)), f.x), mix(hash12(vec2(i.x, j.y)), hash12(j), f.x), f.y);
}
float fbm(vec2 p, float oct) {
  float s = 0., a = .5, w = 0.;
  for (int i = 0; i < 5; i++) {
    float k = min(oct - float(i), 1.);   // v4.1：层数可以带小数，加减一层不跳
    if (k <= 0.) break;
    s += a * k * n2(p);
    w += a * k;
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.31;
    a *= .5;
  }
  return s / w;
}
vec2 finScreen(vec3 d, out float front) {
  float cp = cos(uFin.x), sp = sin(uFin.x);
  vec3 v = vec3(d.x, cp * d.y + sp * d.z, -sp * d.y + cp * d.z);
  front = -v.z;
  float iz = 1. / max(-v.z, .05);
  return vec2(v.x * iz / uFin.y, v.y * iz / uFin.y + uFin.w);
}
${je}${Me}${V}vec3 nebula(vec3 d) {
  if (uNeb <= 0.) return vec3(0.);
  float fr;
  vec2 S = finScreen(d, fr);
  if (fr < .08) return vec3(0.);
  vec2 T = vec2(S.x, S.y - uFin.w) * uFin.y;
  vec3 gal = uRiver > 0. ? galaxy(T) * uRiver * smoothstep(-.02, .14, d.y) : vec3(0.);
  // v4.1：烟往河里收——从外面往河边一圈圈散掉，河里的换成光雾；收完了下面整段不算（烟里的细丝、尘在河出来以前先收掉：uFine）
  float smk = 1. - smoothstep(0., .7, uRiver);
  if (uRiver > 0.) { float R = mix(1.2, .1, sqrt(uRiver)); smk *= 1. - smoothstep(R, R + .35, abs(rivAt(T).y)); }
  if (smk <= .004) return gal;
  float t = uTime * .003;
  vec2 p = S * .95 + vec2(3.1, 1.7);
  // 轻轻搅一下（搅狠了像大理石、像烟）
  vec2 q = vec2(fbm(p * 1.1 + t, 3.), fbm(p * 1.1 + vec2(5.2, 1.3) - t, 3.));
  vec2 w = p * 1.7 + (q - .5) * 1.25;
  float big = fbm(p * .62 + q * .35, 3.);                       // 大块：哪几片天被照亮
  float cloud = fbm(w, mix(3., uNebQ > 1.5 ? 5. : 4., uFine));  // 一团一团的云
  float fil = 0.;                                               // 丝（低档少这一层）
  if (uNebQ > 1.5 && uFine > 0.) { fil = 1. - abs(2. * fbm(w * 2.6 + q * 1.7, 4.) - 1.); fil = fil * fil * fil * uFine; }
  float dn = uFine > 0. ? mix(.4, fbm(w * 1.55 + vec2(7.7, 2.2), 4.), uFine) : .4;   // 尘：暗的沟，沟沿被照亮
  // 五种颜色：每样造物把它的颜色往外散。颜色各占一片，交界被湍流搅在一起（不是一条彩虹）；离谁都远的地方是靛紫（律管着一切）
  vec3 hue = uFive[4] * .05;
  float wsum = .05, reach = 0.;
  for (int k = 0; k < 5; k++) {
    vec4 sr = uNebSrc[k];
    float sp = clamp((uNeb - sr.z) / max(1. - sr.z, .01), 0., 1.);
    sp = sp * sp * (3. - 2. * sp);
    float jit = ((cloud - .5) * 1.1 + (q.y - .5) * .7);
    float dd = length((S - sr.xy) * vec2(1., 1.15));
    // 颜色各占多大一片按屏宽算：竖着的手机屏窄，每种颜色占的那片也跟着窄，不然五种颜色在手机上全搅成一种
    float hr = mix(.06, (k == 4 ? 1.5 : .62) * clamp((uFin.z + .45) / 2.05, .38, 1.), sp);
    float wk = exp(-pow(max(dd + jit * hr, 0.) / hr, 2.)) * sr.w;
    hue += uFive[k] * wk * wk;
    wsum += wk * wk;
    float rad = mix(.05, 3.4, sp);   // 铺到最后比画面大一圈：点「进去」镜头扭过去也还是星云
    reach = max(reach, smoothstep(rad, rad * .35, dd + jit * rad * .45) * smoothstep(0., .05, sp));
  }
  hue /= wsum;
  float lit = smoothstep(.32, .74, big);
  float dens = smoothstep(.28, .86, cloud);
  dens *= dens;
  float e = .05 + lit * (.18 + 1.75 * dens) + .9 * fil * lit * (.4 + dens);
  float lane = smoothstep(.5, .6, dn);
  float rim = smoothstep(.43, .5, dn) * (1. - smoothstep(.5, .57, dn));
  e = e * (1. - .86 * lane) + rim * lit * .55;
  // 那句话那块天留暗（还是星空，只是没那么亮、没那么花）；靠地平线的地方云薄一些
  vec2 tw = (S - uTextWin.xy) / max(uTextWin.zw, vec2(.05));
  float win = exp(-dot(tw, tw) * .7);
  e *= 1. - .8 * win;
  e *= .45 + .55 * smoothstep(-.02, .14, d.y);
  e *= 1. - .45 * smoothstep(.8, 1.05, S.y);
  e *= reach;
  vec3 c = hue * e;
  // 最亮的芯子发白，颜色只在外圈
  c += vec3(1., .95, .88) * max(e - 1.2, 0.) * .45;
  return c * uNebI * smk + gal;
}

vec3 waterNormal(vec2 p, float fpx, float fpz) {
  vec2 g = vec2(0.);
  float t = uTime;
  #define WAVE(dx, dy, lam, slope, w, ph) { vec2 d = normalize(vec2(dx, dy)); float k = 6.2831853 / lam; float fp = length(vec2(fpx * d.x, fpz * d.y)); float fade = 1. - smoothstep(.12 * lam, .5 * lam, fp); g += slope * fade * cos(dot(d, p) * k + t * w + ph) * d; }
  WAVE( 0.00, 1.00, 47.0, .0013, .16, 0.0)
  WAVE( 0.33, 0.94, 23.0, .0019, .23, 1.7)
  WAVE(-0.29, 0.96, 12.5, .0028, .31, 4.2)
  WAVE( 0.14, 0.99,  6.9, .0042, .43, 2.9)
  WAVE(-0.47, 0.88,  3.9, .0058, .58, 5.5)
  WAVE( 0.61, 0.79,  2.2, .0066, .79, 0.8)
  WAVE(-0.06, 1.00,  1.25, .0066, 1.05, 3.3)
  WAVE( 0.83, 0.56,  .72, .0060, 1.40, 6.1)
  WAVE(-0.71, 0.70,  .42, .0055, 1.85, 2.2)
  WAVE( 0.21, 0.98,  .25, .0050, 2.40, 4.7)
  WAVE(-0.38, 0.92,  .15, .0042, 3.10, 1.1)
  // 冲击波扫过去以后，水面起一圈一圈的涟漪
  if (uShockI > .001) {
    vec2 dv = p - uShock.xz;
    float dd = length(dv) + 1e-3;
    float behind = uShock.w - dd;
    float rip = exp(-abs(behind) / 60.) * step(-30., behind);
    float fade = 1. - smoothstep(4., 16., fpz);
    g += (dv / dd) * .05 * uShockI * rip * sin(behind * .22) * fade;
  }
  g *= 1. - .88 * uCalm;   // 第七幕：浪平下去，水成一面镜子
  return normalize(vec3(-g.x, 1., -g.y));
}

// 天上那几盏造物灯在空气里的光晕（在物体后面）
vec3 halos(vec3 ro, vec3 rd) {
  vec3 c = vec3(0.);
  for (int i = 1; i < 6; i++) {
    vec3 L = uLights[i].xyz - ro;
    float dist = length(L);
    float cs = dot(rd, L / dist);
    if (cs > 0.) {
      float ang = sqrt(max(2. * (1. - cs), 0.));
      float s = uLights[i].w * .2 / dist;
      c += uLightC[i].rgb * (.45 * exp(-ang / (s * .3)) + .06 * exp(-ang / (s * 1.6))) * .3;
    }
  }
  return c;
}

void main() {
  vec4 v = uInvProj * vec4(vNdc, 1., 1.);
  vec3 rd = normalize(mat3(uCamWorld) * normalize(v.xyz / v.w));
  vec3 ro = uCamPos;
  float az = atan(rd.x, -rd.z);
  float elPx = rd.y / uPixAng;

  vec3 skyC = vec3(0.);
  if (elPx > -1.5) {
    float ins;
    skyC = skyBase(rd) + portal(ro, rd, ins) + halos(ro, rd);
  }
  vec3 waterC = vec3(0.), P = ro, N = vec3(0., 1., 0.), R = rd;
  float down = max(-rd.y, 1e-5), fpx = 0., fpz = 0.;
  if (elPx < 1.5) {
    float t = ro.y / down;
    P = ro + rd * t;
    fpx = t * uPixAng;
    fpz = fpx / down;
    N = waterNormal(P.xz, fpx, fpz);
    R = reflect(rd, N);
    R.y = max(R.y, .0015);
    R = normalize(R);
  }
  // v4.1：星云、河一个像素只查一回（天上的查自己，水里的查倒影）。以前天里、水里各展开一遍，Windows 上光编译这一段就要多一秒
  vec3 neb = elPx > -1.5 || uKai < 1. ? nebula(elPx > 0. ? rd : R) : vec3(0.);
  skyC += neb;
  if (elPx < 1.5) {
    vec3 V = -rd;
    float cosT = max(dot(N, V), 0.);
    float F = .02 + .98 * pow(1. - cosT, 5.);
    float ins;
    vec3 refl = skyBase(R) + portal(P, R, ins) + halos(P, R);
    if (ins > .5) refl = min(refl, vec3(2.4 * uLight));
    // v3.7「开天」不要倒影：星云、造物、字在水里都不照出来，水面暗下去
    refl += neb * (1. - uKai);
    // 门、造物的倒影：前面那一遍画好的（翻过来、压暗、被细浪推得一行一行错开）
    if (uReflOn > 0.) {
      vec2 uv = gl_FragCoord.xy / uRes + vec2(N.x * .55, N.z * .2);
      vec4 m = texture2D(uRefl, uv);
      vec3 L = m.rgb / max(vec3(1.) - m.rgb, vec3(.004));
      // v3.7「开天」：倒影跟着 uReflOn 淡掉（以前只有开 / 关）
      refl = refl * (1. - m.a * uReflOn) + L * uReflOn;
    }
    waterC = refl * mix(F * .36, .08 + .6 * F, uCalm);
    waterC *= 1. - .9 * uKai;

    float far = 1. - smoothstep(.0009, .004, down);
    float shin = mix(1900., 260., far);
    float toDoor = P.z - Z0;
    float distDoor = max(ro.z - Z0, 1.);
    float reachM = 1. - smoothstep(uReach * distDoor - 60., uReach * distDoor + 1., toDoor);
    // 光路：每盏灯在水上铺一条，细浪一闪一闪
    for (int i = 0; i < 6; i++) {
      float ps = uLightC[i].a;
      if (ps > .001) {
        vec3 Ld = normalize(uLights[i].xyz - P);
        vec3 Hh = normalize(Ld + V);
        float spec = pow(max(dot(N, Hh), 0.), shin) * (shin + 8.) / 25.;
        float m = i == 0 ? reachM : 1.;
        waterC += uLightC[i].rgb * spec * F * ps * .5 * m * smoothstep(.0006, .004, down);
      }
    }
    // 远处细浪抹平以后，门的光路变成一条柔和的亮带
    float soft = exp(-abs(az) / (.005 + .3 * down)) * smoothstep(.0002, .006, down) * (1. - smoothstep(.01, .085, down)) * .26 * uLight;
    waterC += mix(uLightCol, vec3(1.), .4) * soft * F * smoothstep(.12, .6, uDawn) * reachM * (1. - uGone);
    // 门缝里的光落到水上：一道扇形，门开得越大越宽
    if (toDoor > 0.) {
      float hw = uGap + toDoor * (.04 + uGap * .012);
      float fan = exp(-abs(P.x) / max(hw, .5)) * exp(-toDoor / 700.) * smoothstep(0., 20., toDoor);
      waterC += mix(uLightCol, vec3(1.), .3) * fan * uLight * .02 * (.3 + .7 * smoothstep(.0, .2, uOpen)) * reachM * (1. - uGone);
    }
    // 冲击波：一圈贴着水面的光，朝你扫过来
    if (uShockI > .001) {
      float dd = length(P.xz - uShock.xz);
      float wv = max(8., fpz * 1.5);
      float ring = exp(-abs(dd - uShock.w) / wv) * min(1., 30. / wv);
      waterC += vec3(1., .35, .18) * ring * uShockI * 2.4;
      waterC += vec3(1., .3, .15) * exp(-max(uShock.w - dd, 0.) / 160.) * step(dd, uShock.w) * uShockI * .03;
    }
    // 第六幕：水上浮出一张光的格网，格线全部收向门脚
    if (uGrid > .001) {
      vec2 dv = P.xz - vec2(0., Z0 - DT * .5);
      float rho = length(dv);
      float ang = atan(dv.x, dv.y);
      float step0 = 60.;
      float cr = abs(fract(rho / step0 + .5) - .5) * step0;
      float wC = max(fpz * .9, .35);
      float lc = (1. - smoothstep(0., wC, cr)) * min(1., 1.6 / (fpz / step0 * 6. + 1.)) * min(1., .6 / wC + .2);
      float da = PI / 30.;
      float ar = abs(fract(ang / da + .5) - .5) * da * rho;
      float wR = max(fpx * .9, .35);
      float lr = (1. - smoothstep(0., wR, ar)) * min(1., .6 / wR + .2) * smoothstep(0., 40., rho);
      float reveal = 1. - smoothstep(uGridR - 120., uGridR, rho);
      float g = max(lc, lr) * reveal * exp(-rho / 2200.);
      waterC += uGridCol * g * uGrid * 1.1;
    }
  }
  float wv = smoothstep(-.9, .9, elPx);
  // v3.7「开天」：下半截从地平线往上一段（约 0.2 屏）开始渐暗，到地平线是近黑（接片尾字幕）
  float above = elPx / max(uScreenH, 1.);
  skyC *= 1. - .86 * uKai * (1. - smoothstep(.015, .2, above));
  vec3 col = mix(waterC, skyC, wv);

  // 地平线：一条笔直的细线（开场从门脚往两边划开）
  float span = uHorizon * 1.7;
  float hmask = 1. - smoothstep(span - .05, span, abs(az));
  float line = exp(-abs(elPx + .35) / .7) * (.16 + .5 * exp(-az * az * 40.) + .3 * exp(-az * az * 2.)) * uLight * hmask;
  float mist = exp(-abs(rd.y) * 70.) * (.03 + .3 * exp(-az * az * 9.)) * uLight * hmask;
  col += mix(uLightCol, vec3(1.), .5) * (line + mist);
  // 第七幕：门全开，白光盖满
  vec3 dcen = normalize(vec3(0., DH * .5, Z0) - ro);
  float dang = sqrt(max(2. * (1. - dot(rd, dcen)), 0.));
  col += vec3(1., .985, .96) * (uFlood * (2.2 * exp(-dang / .2) + .22 * exp(-dang / .75)) + uFloodB * (6. + 1.5 * exp(-dang / .7)));
  float vg = 1. - .42 * pow(length(vNdc * vec2(.8, 1.)) * .72, 2.2);
  col *= max(vg, 0.);
  // 暗角、没有光的天和水，最暗也只到墨蓝（水比天再暗一点）
  gl_FragColor = vec4(inked(kaiGrade(toSRGB(tonemap(col)), 0., 1.7), mix(uInkW, uInk, wv)) + dither(), 1.);
}
`,We=`
attribute vec4 aRand;
attribute vec4 aInfo;      // x 属于哪撮（-1 不属于）、y 外沿标记（1 左 2 右 4 顶）、z 列、w 行
uniform float uOut[5];     // 每撮离门离了多少
uniform vec3 uOutTo[5];    // 离门以后飞去哪（那一幕的造物正在生出来的地方）
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vLN;
varying vec4 vRand;
varying vec4 vInfo;
varying vec2 vDoor;
varying float vFree;
varying float vLit;
void main() {
  float col = aInfo.z, row = aInfo.w;
  float side = col < 5.5 ? -1. : 1.;
  vec3 c0 = vec3(-DW * .5 + (col + .5) * CELL, (row + .5) * CELL, Z0 - DT * .5);
  vec3 lp = position * vec3(CELL * 1.004, CELL * 1.004, DT);
  float a = -side * uOpen;
  float ca = cos(a), sa = sin(a);
  mat3 R = mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca);
  vec3 hinge = vec3(side * DW * .5, 0., Z0);
  vec3 pc = hinge + R * (c0 - hinge);
  vec3 wp = pc + R * lp;
  vFree = 0.;
  if (aInfo.x > -.5) {
    int k = int(aInfo.x + .5);
    float o = uOut[k];
    if (o > 0.) {
      float s = clamp(o * 1.3 - aRand.y * .3, 0., 1.);
      float shake = sin(uTime * 38. + aRand.x * 30.) * .45 * smoothstep(0., .06, s) * (1. - smoothstep(.12, .22, s));
      float fl = smoothstep(.16, 1., s);
      vec3 to = uOutTo[k] + (aRand.xyz - .5) * 20.;
      vec3 mid = mix(pc, to, .5) + vec3(0., 25., 70.) * (aRand.w + .5);
      vec3 q = mix(mix(pc, mid, fl), mix(mid, to, fl), fl);
      float sh = 1. - smoothstep(.65, 1., fl);
      mat3 Rt = rotAxis(normalize(aRand.zxy - .5 + vec3(1e-3)), fl * (3. + aRand.z * 5.));
      wp = q + vec3(shake, 0., 0.) + Rt * (R * lp) * sh;
      vFree = fl;
    }
  }
  // 第七幕：门自己裂开——先轻轻抖、缝里透光，然后一块块松开往上飞，飞的时候被光点亮，飞到天上缩没（那一下炸成星）
  vLit = 0.;
  if (aInfo.x < -.5 && (uRise > 0. || uCrack > 0.)) {
    float s = riseS(row, aRand.x);
    float shake = uCrack * (1. - smoothstep(0., .1, s)) * (.16 + .3 * aRand.y);
    vec3 q = risePath(pc, aRand, s);
    mat3 Rt = rotAxis(normalize(aRand.zxy - .5 + vec3(1e-3)), s * s * (2.5 + aRand.w * 6.));
    float sc = 1. - .3 * smoothstep(.15, .5, s) - .7 * smoothstep(.5, .66, s);
    wp = q + vec3(sin(uTime * 41. + aRand.y * 50.), .5 * sin(uTime * 37. + aRand.z * 40.), 0.) * shake + Rt * (R * lp) * sc;
    vLit = smoothstep(.02, .42, s);
    vFree = max(vFree, smoothstep(0., .08, s));
  }
  vWorld = wp;
  vLocal = position;
  vLN = normal;
  vRand = aRand;
  vInfo = aInfo;
  vDoor = c0.xy + lp.xy;
  vec3 rp = wp;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
}
`,Ge=`
uniform vec4 uHoleD[5];    // 五撮在门面上原来的矩形（不随门转）
uniform float uSeam;       // 开场：正中那道缝从下往上亮到哪（0..1）
uniform float uSlitI;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vLN;
varying vec4 vRand;
varying vec4 vInfo;
varying vec2 vDoor;
varying float vFree;
varying float vLit;

void main() {
  if (vWorld.y < -.05) discard;
  vec3 sc = vec3(CELL * 1.004, CELL * 1.004, DT);
  vec3 an = abs(vLN);
  vec2 uv, hs;
  vec3 a1, a2;
  if (an.z > .5) { uv = vLocal.xy * sc.xy; hs = sc.xy * .5; a1 = vec3(1., 0., 0.); a2 = vec3(0., 1., 0.); }
  else if (an.x > .5) { uv = vLocal.zy * sc.zy; hs = sc.zy * .5; a1 = vec3(0., 0., 1.); a2 = vec3(0., 1., 0.); }
  else { uv = vLocal.xz * sc.xz; hs = sc.xz * .5; a1 = vec3(1., 0., 0.); a2 = vec3(0., 0., 1.); }
  vec2 de = hs - abs(uv);
  float dEdge = min(de.x, de.y);
  float pw = max(length(fwidth(vWorld)) * .7, 1e-4);
  bool front = vLN.z > .5;
  float bev = mix(.16, .44, vRand.x);
  float bw = max(bev, pw * 1.15);
  float tb = 1. - smoothstep(0., bw, dEdge);
  vec3 outward = de.x < de.y ? a1 * sign(uv.x) : a2 * sign(uv.y);
  vec3 tilt = vec3((vRand.w - .5) * .035, (vRand.z - .5) * .035, 0.);
  vec3 Nl = normalize(vLN + outward * tb * .9 + tilt);
  float side = vInfo.z < 5.5 ? -1. : 1.;
  float ang = -side * uOpen;
  float ca = cos(ang), sa = sin(ang);
  vec3 N = vec3(ca * Nl.x + sa * Nl.z, Nl.y, -sa * Nl.x + ca * Nl.z);

  vec3 E = eyePos();
  vec3 V = normalize(E - vWorld);
  vec3 Rf = reflect(-V, N);
  vec3 env = Rf.y >= 0. ? skyBase(Rf) : skyBase(vec3(Rf.x, -Rf.y, Rf.z)) * .18 + .0008 * uLight;
  float rough = mix(.12, .5, vRand.y);
  float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  float comp = mix(1., bev / bw, tb);
  vec3 col = vec3(.0005 + .012 * mix(.75, 1.25, vRand.z) * (.0016 + .01 * uLight));
  col += env * F * (1. - rough * .65) * comp;

  float sw = max(.2, pw * 1.05);
  float seamM = (1. - smoothstep(0., sw, dEdge)) * min(1., .2 / sw) * mix(.12, 1.5, vRand.z * vRand.z);
  if (front) {
    // 门缝漏光
    float nearSlit = exp(-abs(vDoor.x) / 14.);
    vec3 seamC = mix(uLightCol, vec3(1.), .35) * coreGlow(vDoor) * (.035 + .09 * nearSlit) * uLight;
    col += seamM * seamC;
    // 门的外沿：一圈细亮边，跟天上那圈光接上
    float e = floor(vInfo.y + .5);
    float dO = 1e3;
    if (e > .5 && e != 4.) dO = min(dO, DW * .5 - abs(vDoor.x));
    if (e > 3.5) dO = min(dO, DH - vDoor.y);
    float rw = max(.45, pw * 1.1);
    float nearC = exp(-abs(vDoor.y - DH * .46) / 170.);
    col += (1. - smoothstep(0., rw, dO)) * 2.1 * (.32 + .68 * nearC) * uLight * min(1., .55 / rw) * mix(uLightCol, vec3(1.), .4) * (1. - vFree);
    // 开场：两扇门中间那道缝，从下往上亮起来
    float hy = 1. - smoothstep(uSeam * DH - 6., uSeam * DH + 2., vDoor.y);
    float hx = abs(vDoor.x);
    col += (3. * exp(-hx / .35) + .22 * exp(-hx / 4.5)) * hy * uSlitI * mix(uLightCol, vec3(1.), .7);
  }
  // 窗：离开的那撮留下的口子，颜色从里面漫出来，照亮周围的石头
  for (int k = 0; k < 5; k++) {
    float ha = uHoleCol[k].a;
    if (ha > .001) {
      float dh = max(rectSD(vDoor, uHoleD[k].xy, uHoleD[k].zw), 0.);
      col += uHoleCol[k].rgb * ha * (1.4 * exp(-dh / 1.2) + .3 * exp(-dh / 6.) + .05 * exp(-dh / 30.)) * (.35 + .9 * seamM) * (front ? 1. : .8);
    }
  }
  // 门洞里的光照亮转向它的面（门缝两边的侧面；门开大了，正面也被照到）
  vec3 Lp = vec3(0., DH * .46, Z0 - 60.);
  vec3 Ld = Lp - vWorld;
  float dl = length(Ld);
  Ld /= dl;
  col += max(dot(N, Ld), 0.) * mix(uLightCol, vec3(1.), .45) * uLight * 2.4 * exp(-dl / 150.) * smoothstep(.01, .08, uOpen) * (1. - .7 * smoothstep(.5, 1.2, uOpen));
  col += creationLight(vWorld, N, V) * .3;
  col *= 1. - uDark * .93;
  // 第七幕：门裂开，每条缝都透出光（越靠正中那道缝越亮）；松开飞起来的石头被光点亮，边上最烫，带一点五种颜色里的一种
  if (uCrack > 0.) {
    float cw = max(.32, pw * 1.3);
    float crackM = (1. - smoothstep(0., cw, dEdge)) * min(1., .5 / cw);
    float nearC = .7 + 1.3 * exp(-abs(vDoor.x) / 20.);
    col += crackM * uCrack * (1. - vLit) * nearC * mix(uLightCol, vec3(1.), .4) * 4.5;
  }
  if (vLit > 0.) {
    // 被光点亮：先是边上一圈亮起来（光从缝里漫上来），越往上飞，整块越亮、越透，最后像一颗烧着的星；带一点五种颜色里的一种
    vec3 tint = mix(vec3(1., .84, .62), five(vRand.w), .42);
    float edge = 1. - smoothstep(0., max(.4, pw * 1.7), dEdge);
    float ndv = max(dot(N, V), 0.);
    float body = vLit * vLit;
    col = col * (1. - .8 * body) + tint * body * (.9 + 1.6 * ndv * ndv) + mix(tint, vec3(1., .95, .88), .6) * edge * (2. + 5. * body) * smoothstep(0., .25, vLit);
  }

  float dist = length(vWorld - E);
  float haze = 1. - exp(-dist * .000035);
  float mist = exp(-max(vWorld.y, 0.) / (.05 * DH)) * .28 * uDawn;
  col = mix(col, airLight(vWorld, -V), clamp(haze + mist, 0., .85) * (1. - uDark));
  gl_FragColor = outColor(col);
}
`,Ke=`
attribute vec4 aSeed;
attribute float aIdx;      // 打乱过的序号 / 总数：砍掉一部分，剩下的还是均匀的
uniform float uN;          // 这样造物满打满算多少块
uniform float uForm;
uniform vec3 uC;
uniform float uScale;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vLN;
varying vec3 vScale;
varying vec4 vSeed;
varying float vHeat;
varying vec3 vR0;
varying vec3 vR1;
varying vec3 vR2;
mat3 basisZ(vec3 z) {
  vec3 up = abs(z.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
  vec3 x = normalize(cross(up, z));
  return mat3(x, cross(z, x), z);
}
vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  float u = 1. - t;
  return u * u * u * a + 3. * u * u * t * b + 3. * u * t * t * c + t * t * t * d;
}
vec3 fibDir(float i, float n) {
  float y = 1. - 2. * (i + .5) / n;
  float r = sqrt(max(1. - y * y, 0.));
  float ph = i * 2.39996323;
  return vec3(cos(ph) * r, y, sin(ph) * r);
}
vec3 hdir(vec3 r) {
  float z = r.x * 2. - 1.;
  float a = r.y * TAU;
  float s = sqrt(max(1. - z * z, 0.));
  return vec3(s * cos(a), z, s * sin(a));
}
`,qe=`
void main() {
  vec3 P; mat3 R; vec3 S; float heat;
  chip(P, R, S, heat);
  vec3 wp = P + R * (position * S);
  vWorld = wp;
  vLocal = position;
  vLN = normal;
  vScale = max(S, vec3(1e-3));
  vSeed = aSeed;
  vHeat = heat;
  vR0 = R[0]; vR1 = R[1]; vR2 = R[2];
  vec3 rp = wp;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
}
`,Je=`
uniform vec3 uShape;
uniform float uSpin;
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  float i = floor(aIdx * uN);
  vec3 d = fibDir(i, uN);
  float cs = cos(uSpin), sn = sin(uSpin);
  d = vec3(cs * d.x + sn * d.z, d.y, -sn * d.x + cs * d.z);
  float rad = 46. * uScale;
  vec3 tgt = uC + d * rad * (1. + (aSeed.x - .5) * .08) * uShape;
  float b = aSeed.y * .62;
  float s = clamp((uForm - b) / .38, 0., 1.);
  s = s * s * (3. - 2. * s);
  vec3 A = vec3((aSeed.z - .5) * 1.5, 30. + aSeed.z * 180., Z0 - 4.);
  vec3 B = A + vec3(0., 10., 80.);
  vec3 C = tgt + d * rad * .7;
  P = bez(A, B, C, tgt, s);
  R = basisZ(normalize(d * uShape + 1e-4)) * rotAxis(vec3(0., 0., 1.), aSeed.w * TAU);
  float sz = mix(2.9, 4.3, aSeed.x) * uScale;
  S = vec3(sz, sz * mix(.75, 1.15, aSeed.z), mix(1.6, 2.8, aSeed.y) * uScale) * smoothstep(0., .1, s);
  heat = mix(.55, 1.35, aSeed.x);
}
`,Ye=`
uniform mat3 uRot;
uniform float uSpin;
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  heat = 0.;
  float age = uForm - aIdx * .8;
  if (age <= 0.) { P = uC; R = mat3(1.); S = vec3(0.); return; }
  float rad = 175. * uScale;
  float band = (aSeed.x - .5) * 2.;
  band = band * mix(1., abs(band), .55);
  float rr = rad + band * 26. * uScale;
  float yy = (aSeed.y - .5) * 4. * uScale;
  float entry = PI * .5;
  float trav = .18;
  float tw = uTime * (.4 + aSeed.y);
  if (age < trav) {
    float s = age / trav;
    vec3 Pe = uC + uRot * vec3(rr * cos(entry), yy, rr * sin(entry));
    vec3 tanE = uRot * vec3(-sin(entry), 0., cos(entry));
    vec3 A = vec3((aSeed.z - .5) * 2., 40. + aSeed.z * 160., Z0 - 3.);
    vec3 B = A + vec3(0., -25., 80.);
    vec3 C = Pe - tanE * 70.;
    P = bez(A, B, C, Pe, s);
    vec3 dir = normalize(bez(A, B, C, Pe, min(s + .03, 1.)) - bez(A, B, C, Pe, max(s - .03, 0.)) + 1e-4);
    R = basisZ(dir) * rotAxis(vec3(0., 0., 1.), aSeed.w * TAU + tw);
  } else {
    float ang = entry + (age - trav) / (1. - trav) * TAU * .999 + uSpin;
    P = uC + uRot * vec3(rr * cos(ang), yy, rr * sin(ang));
    vec3 tng = uRot * vec3(-sin(ang), 0., cos(ang));
    R = basisZ(tng) * rotAxis(vec3(0., 0., 1.), aSeed.w * TAU + tw);
  }
  float sz = mix(1.3, 3.6, aSeed.z * aSeed.z) * uScale;
  S = vec3(sz, sz * mix(.6, 1.1, aSeed.x), sz * mix(.6, 1.3, aSeed.y)) * smoothstep(0., .03, age);
}
`,Xe=`
uniform vec4 uMoon[8];     // xyz 位置，w 大小（0 = 还没出来）
uniform float uMoonHi[8];
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  int m = int(aSeed.x + .5);
  vec4 mo = uMoon[m];
  float t = uTime * .22 + float(m) * 1.7;
  R = rotAxis(normalize(vec3(.3 + .1 * float(m), 1., .2)), t);
  P = mo.xyz + R * (aSeed.yzw * 4.5 * mo.w);
  S = vec3(4.35 * mo.w);
  heat = uMoonHi[m];
}
`,Ze=`
uniform float uSwim;       // 头走到路上哪了（弧度）
uniform float uSettle;     // 0 = 跟着路游，1 = 停在天上
uniform mat3 uWRot;        // 停下来以后的朝向
uniform vec3 uDC;          // 门的正中（绕行的圆心）
uniform float uWR;         // 绕门那一圈的半径
uniform float uWave;       // 停下来以后身子还摆多大（第四到第六幕 0.25；第七幕在星云里游，摆得大一些）
float wRad(float u) {
  float head = sqrt(smoothstep(0., .16, u));
  float tail = mix(1., .1, smoothstep(.36, .9, u));
  return .088 * head * tail;
}
vec3 wPath(float ph) {
  float k = 1.5;
  float y = 118. + 22. * sin(ph * .8) * smoothstep(0., 1., ph) + max(ph - 6.2, 0.) * 60.;
  if (ph < 0.) return vec3(0., y, uDC.z + ph * uWR * k);
  float r = uWR * (1. - exp(-ph * k));
  return vec3(-r * sin(ph), y, uDC.z + r * cos(ph));
}
float wSpeed(float ph) {
  float k = 1.5;
  if (ph < 0.) return uWR * k;
  float r = uWR * (1. - exp(-ph * k)), dr = uWR * k * exp(-ph * k);
  return sqrt(r * r + dr * dr) + 1.;
}
void spine(float u, float L, out vec3 p, out vec3 T, out vec3 Up, out vec3 Nl) {
  float sp = wSpeed(uSwim);
  float sm = wSpeed(uSwim - .5 * u * L / sp);
  float ph = uSwim - u * L / sm;
  vec3 p1 = wPath(ph);
  vec3 t1 = normalize(wPath(ph + .01) - wPath(ph - .01));
  vec3 p2 = uC + uWRot * vec3(L * (.5 - u), L * (.035 * sin(PI * u) - .02 * u * u), 0.);
  vec3 t2 = uWRot * normalize(vec3(1., -.035 * PI * cos(PI * u) + .04 * u, 0.));
  p = mix(p1, p2, uSettle);
  T = normalize(mix(t1, t2, uSettle));
  Nl = normalize(cross(T, vec3(0., 1., 0.)));
  Up = cross(Nl, T);
  // 游：上下摆，越往尾巴摆得越大；停下以后只剩很慢的呼吸
  float sw = mix(1., uWave, uSettle);
  p += Up * L * .035 * u * u * sin(TAU * u * .9 - uTime * 1.5) * sw;
}
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  heat = 0.;
  float L = 300. * uScale;
  float j = floor(aIdx * uN);
  float lat = fract(j * .618034);
  vec3 p, T, Up, Nl;
  vec3 nrm;
  float sz;
  if (aIdx < .78) {
    // 身子
    float u = aIdx / .78;
    spine(u, L, p, T, Up, Nl);
    float a = lat * TAU;
    float r = wRad(u) * L;
    vec3 o = cos(a) * Nl + sin(a) * Up * (sin(a) < 0. ? .78 : .9);
    P = p + o * r;
    nrm = normalize(cos(a) * Nl + sin(a) * Up);
    sz = mix(4.6, 6.6, aSeed.x) * sqrt(max(wRad(u) / .088, .14)) * uScale;
  } else if (aIdx < .9) {
    // 尾鳍：横着的两片，往后掠
    float v = (aIdx - .78) / .12;
    float u = .86 + .15 * v;
    spine(u, L, p, T, Up, Nl);
    float x = lat * 2. - 1.;
    float spanW = L * .16 * pow(max(sin(PI * (u - .86) / .155), 0.), .7);
    P = p + Nl * x * spanW - T * x * x * L * .05 + Up * (aSeed.y - .5) * 1.2 * uScale;
    nrm = Up;
    sz = mix(3.6, 4.8, aSeed.x) * uScale;
  } else if (aIdx < .98) {
    // 胸鳍：两片长鳍，往外、往下、往后伸
    float v = (aIdx - .9) / .08;
    float sd = lat < .5 ? -1. : 1.;
    float t = fract(lat * 2.);
    float u0 = .27 + .1 * t;
    spine(u0, L, p, T, Up, Nl);
    float chord = (1. - t * .85) * L * .055;
    float flap = sin(uTime * .9 + sd) * .12 * t;
    P = p + Nl * sd * (wRad(.27) * L + t * L * .26) + Up * (-t * L * .1 + flap * L * .1) - T * (t * L * .06 + (v - .5) * chord);
    nrm = normalize(Up - Nl * sd * .3);
    sz = mix(3.4, 4.6, aSeed.x) * uScale;
  } else {
    // 背鳍
    float v = (aIdx - .98) / .02;
    float u = .66 + .08 * lat;
    spine(u, L, p, T, Up, Nl);
    P = p + Up * (wRad(u) * L + v * L * .03);
    nrm = Up;
    sz = 2.6 * uScale;
  }
  R = basisZ(nrm) * rotAxis(vec3(0., 0., 1.), aSeed.w * TAU);
  S = vec3(sz, sz * mix(.7, 1.1, aSeed.z), mix(1.4, 2.4, aSeed.y) * uScale);
}
`,Qe=`
uniform float uBlast;      // 炸开以后过了多少（幕内进度单位，0 = 还没炸）
uniform mat3 uRA;
uniform mat3 uRB;
uniform mat3 uRC;
uniform float uHeatA;      // 环冷到哪了
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  vec3 dir = hdir(aSeed.xyz);
  vec3 sd = normalize(vec3(dir.x, dir.y * .8, min(dir.z, .15) - .25));
  float r0 = 190. + aSeed.x * 260.;
  float c = clamp((uForm - aSeed.y * .35) / .65, 0., 1.);
  c = c * c;
  P = uC + sd * r0 * (1. - c) * uScale;
  float vis = smoothstep(0., .1, uForm - aSeed.y * .35 + .02) * mix(.45, 1., c);
  heat = 2. * c * c;
  R = rotAxis(hdir(aSeed.wzy), uTime * (1. + aSeed.z) + aSeed.x * 10.);
  if (uBlast > 0.) {
    float bt = uBlast;
    if (aIdx >= .62) {
      // 火星：往外甩，落进水里
      float tau = bt * 7.;
      vec3 v0 = vec3(dir.x, abs(dir.y) * .7 + .2, min(dir.z, .2)) * (150. + 240. * aSeed.z) * uScale + vec3(0., 40., 0.);
      P = uC + v0 * tau + vec3(0., -170. * tau * tau, 0.);
      heat = 1.8 * exp(-tau * 1.1);
      vis = step(0., P.y) * (1. - smoothstep(2.4, 3., tau));
    } else {
      // 回来套成浑天仪的三道环
      float q = aIdx / .62 * 3.;
      float jr = floor(q);
      float th = fract(q) * TAU;
      float rr = (66. - jr * 7.) * uScale + (aSeed.x - .5) * 3.4 * uScale;
      vec3 lp = vec3(rr * cos(th), (aSeed.y - .5) * 2.6 * uScale, rr * sin(th));
      mat3 RR = jr < .5 ? uRA : (jr < 1.5 ? uRB : uRC);
      vec3 tgt = uC + RR * lp;
      vec3 Pb = uC + dir * (60. + 170. * aSeed.z) * (1. - exp(-bt * 16.)) * uScale;
      float back = smoothstep(.05, .4, bt);
      P = mix(Pb, tgt, back);
      vec3 tng = RR * vec3(-sin(th), 0., cos(th));
      mat3 Bz = basisZ(tng);
      R = mat3(mix(R[0], Bz[0], back), mix(R[1], Bz[1], back), mix(R[2], Bz[2], back));
      heat = mix(2.1 * exp(-bt * 9.) + .6, uHeatA, smoothstep(.1, .45, bt));
      vis = 1.;
    }
  }
  float sz = mix(2.6, 4.2, aSeed.z) * uScale * (uBlast > 0. && aIdx >= .62 ? .55 : 1.);
  S = vec3(sz, sz * .7, sz * .55) * vis;
}
`,$e=`
uniform vec3 uGlowCol;     // 这样造物自己的颜色
uniform float uGlow;       // 石缝里透出来的光
uniform float uHot;        // 1 = 烧红的石块（日、器）
uniform float uCDark;      // 这样造物自己压暗（鲸变成星座以后）
uniform float uEmit;       // 每块石头自己发多少光（环上的尘）
uniform float uBright;     // 天上鼠标指着它、键盘停在它的名字上：整样造物亮一点（1 = 照常）
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vLN;
varying vec3 vScale;
varying vec4 vSeed;
varying float vHeat;
varying vec3 vR0;
varying vec3 vR1;
varying vec3 vR2;
void main() {
  if (vWorld.y < 0.) discard;
  if (inAperture(vWorld)) discard;
  vec3 an = abs(vLN);
  vec2 uv, hs;
  vec3 a1, a2;
  if (an.z > .5) { uv = vLocal.xy * vScale.xy; hs = vScale.xy * .5; a1 = vec3(1., 0., 0.); a2 = vec3(0., 1., 0.); }
  else if (an.x > .5) { uv = vLocal.zy * vScale.zy; hs = vScale.zy * .5; a1 = vec3(0., 0., 1.); a2 = vec3(0., 1., 0.); }
  else { uv = vLocal.xz * vScale.xz; hs = vScale.xz * .5; a1 = vec3(1., 0., 0.); a2 = vec3(0., 0., 1.); }
  vec2 de = hs - abs(uv);
  float dEdge = min(de.x, de.y);
  float pw = max(length(fwidth(vWorld)) * .7, 1e-4);
  float bw = max(.3, pw * 1.1);
  float tb = 1. - smoothstep(0., bw, dEdge);
  vec3 outward = de.x < de.y ? a1 * sign(uv.x) : a2 * sign(uv.y);
  vec3 N = normalize(mat3(vR0, vR1, vR2) * normalize(vLN + outward * tb * .8));
  vec3 E = eyePos();
  vec3 V = normalize(E - vWorld);
  float ndv = max(dot(N, V), 0.);
  vec3 Rf = reflect(-V, N);
  vec3 env = Rf.y >= 0. ? skyBase(Rf) : skyBase(vec3(Rf.x, -Rf.y, Rf.z)) * .18;
  float F = .04 + .96 * pow(1. - ndv, 5.);
  vec3 col = vec3(.0008) * mix(.7, 1.3, vSeed.z) + env * F * .6;
  col += creationLight(vWorld, N, V);
  // 逆光：门在它后面时，轮廓被勾一圈亮边
  vec3 toDoor = normalize(uLights[0].xyz - vWorld);
  float back = max(dot(-V, toDoor), 0.);
  col += pow(1. - ndv, 2.5) * back * back * uLightC[0].rgb * .7;
  // 石缝里透出来的光
  float sw = max(.14, pw);
  float seam = (1. - smoothstep(0., sw, dEdge)) * min(1., .25 / sw);
  col += uGlowCol * uGlow * (seam * mix(.4, 1.7, vSeed.y) * .9 + .01);
  col += uGlowCol * uEmit * mix(.15, 1.8, vSeed.y * vSeed.y) * (.6 + .4 * ndv);
  if (uHot > .5) {
    float h = vHeat;
    vec3 hc = mix(uGlowCol, vec3(1., .94, .84), smoothstep(.95, 2.2, h));
    float face = mix(.3, 1., pow(ndv, .6));
    col += hc * h * (1.9 * face + 2.6 * (1. - smoothstep(0., sw * 2.5, dEdge)));
  } else {
    col += uGlowCol * vHeat * 1.6 * (.4 + seam);
  }
  col *= 1. - uCDark;
  col *= 1. - uDark;
  float dist = length(vWorld - E);
  float haze = 1. - exp(-dist * .00003);
  col = mix(col, airLight(vWorld, -V), clamp(haze, 0., .8) * (1. - uDark));
  gl_FragColor = outColor(col * uBright);
}
`,et=`
uniform vec3 uC;
uniform float uScale;
uniform vec3 uShape;
varying vec3 vWorld;
varying vec3 vN;
void main() {
  vec3 wp = uC + position * 46. * .9 * uScale * uShape;
  vWorld = wp;
  vN = normalize(normal / uShape);
  vec3 rp = wp;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
}
`,tt=`
uniform float uHeat;
uniform vec3 uGlowCol;
uniform float uBright;
varying vec3 vWorld;
varying vec3 vN;
void main() {
  if (vWorld.y < 0.) discard;
  if (inAperture(vWorld)) discard;
  vec3 V = normalize(eyePos() - vWorld);
  float ndv = max(dot(normalize(vN), V), 0.);
  vec3 c = mix(uGlowCol * 3., vec3(1., .96, .9) * 9., pow(ndv, 1.4)) * uHeat;
  gl_FragColor = outColor(c * (1. - uDark) * uBright);
}
`,nt=`
attribute vec4 aSeed;
attribute float aIdx;
uniform float uN;
uniform vec3 uC;
uniform float uScale;
uniform float uSpin;
uniform float uIgnite;
uniform float uFlare;
varying vec2 vQ;
varying float vI;
varying vec3 vWorld;
vec3 fibDir(float i, float n) {
  float y = 1. - 2. * (i + .5) / n;
  float r = sqrt(max(1. - y * y, 0.));
  float ph = i * 2.39996323;
  return vec3(cos(ph) * r, y, sin(ph) * r);
}
vec3 arcP(vec3 A, vec3 ax, float span, float rad, float hgt, float t) {
  vec3 d = rotAxis(ax, span * t) * A;
  return uC + d * (rad + hgt * sin(PI * t));
}
void main() {
  float i = floor(aIdx * uN);
  vec3 A = fibDir(i, uN);
  float cs = cos(uSpin), sn = sin(uSpin);
  A = vec3(cs * A.x + sn * A.z, A.y, -sn * A.x + cs * A.z);
  vec3 ax = normalize(cross(A, normalize(aSeed.xyz - .5 + vec3(0., 0., 1e-3))));
  float span = .22 + aSeed.x * .55;
  float rad = 46. * uScale;
  float hgt = (.15 + aSeed.y * aSeed.y * .85) * rad;
  float per = 3.2 + aSeed.z * 5.5;
  float cyc = fract(uTime / per + aSeed.w);
  float ph = clamp(cyc / .5, 0., 1.);
  float tt = mix(max(ph - .38, 0.), ph, position.x);
  vec3 p = arcP(A, ax, span, rad, hgt, tt);
  vec3 p2 = arcP(A, ax, span, rad, hgt, min(tt + .02, 1.));
  vec3 fwd = normalize(p2 - p + 1e-5);
  vec3 sd = normalize(cross(fwd, eyePos() - p));
  float w = (.45 + aSeed.x * 1.05) * uScale * (1.15 - .55 * position.x);
  vec3 wp = p + sd * position.y * w;
  float lit = smoothstep(0., .06, uIgnite - (A.y * .5 + .5) * .92);
  vI = lit * uFlare * sin(PI * ph) * step(cyc, .5);
  vQ = position.xy;
  vWorld = wp;
  vec3 rp = wp;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
}
`,rt=`
uniform vec3 uGlowCol;
varying vec2 vQ;
varying float vI;
varying vec3 vWorld;
void main() {
  if (vI < .002 || inAperture(vWorld)) discard;
  float a = exp(-vQ.y * vQ.y * 3.5) * (.2 + .8 * vQ.x * vQ.x) * vI;
  vec3 c = mix(uGlowCol, vec3(1., .95, .85), a * .5) * a * 1.7 * (1. - uDark);
  gl_FragColor = outGlow(c);
}
`,it=`
attribute vec3 aA;
attribute vec3 aB;
attribute float aT;
attribute float aSide;
attribute float aU;
uniform mat4 uM;
uniform vec2 uRes;
uniform float uWidth;
varying float vS;
varying float vU;
varying vec3 vWorld;
void main() {
  vec4 wa = uM * vec4(aA, 1.), wb = uM * vec4(aB, 1.);
  vWorld = (aT < .5 ? wa : wb).xyz;
  if (uMirror > .5) { wa.y = -wa.y; wb.y = -wb.y; }
  vec4 ca = projectionMatrix * viewMatrix * wa;
  vec4 cb = projectionMatrix * viewMatrix * wb;
  vU = aU;
  vS = aSide;
  if (ca.w < 1. || cb.w < 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  vec2 sa = ca.xy / ca.w * uRes * .5, sb = cb.xy / cb.w * uRes * .5;
  vec2 dir = normalize(sb - sa + 1e-5);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 c = aT < .5 ? ca : cb;
  c.xy += nrm * aSide * uWidth * c.w / (uRes * .5);
  gl_Position = c;
}
`,at=`
uniform vec3 uLineCol;
uniform float uLineI;
uniform float uDraw;
varying float vS;
varying float vU;
varying vec3 vWorld;
void main() {
  if (vU > uDraw || vWorld.y < 0. || inAperture(vWorld)) discard;
  float a = exp(-vS * vS * 2.5);
  float head = smoothstep(uDraw - .05, uDraw, vU) * (1. - step(.999, uDraw));
  vec3 c = mix(uLineCol, vec3(1.), .35 * a) * a * uLineI * (1. + 3. * head) * (1. - uDark);
  gl_FragColor = outGlow(c);
}
`,ot=`
attribute vec4 aSeed;
uniform float uStarOn;
uniform float uStarFree;
uniform vec3 uGridC;
uniform float uPxScale;
uniform float uNarrowR;
varying float vA;
varying vec3 vWorld;
void main() {
  float k = floor(aSeed.x * 31.);
  float j = 1. + floor(aSeed.y * 9.);
  float ang = (k - 15.) * (PI / 30.);
  vec3 g = uGridC + vec3(sin(ang), 0., cos(ang)) * j * 60. + vec3(0., .8, 0.);
  float az = (aSeed.z - .5) * mix(2.8, 1.6, uNarrowR);
  float el = asin(mix(.025, .96, pow(aSeed.w, 1.5)));
  vec3 sd = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  // 第七幕镜头升到天上：星挂在以眼睛为心的球上，倒影那遍用翻过来的眼睛，水里的星才对得上（前六幕照旧）
  vec3 sky = mix(uCamPos, eyePos(), uSky) + sd * 2600.;
  float rel = smoothstep(aSeed.x * .4, aSeed.x * .4 + .6, uStarFree);
  vec3 p = mix(g, sky, rel * rel * (3. - 2. * rel));
  vWorld = p;
  float on = smoothstep(j / 10. - .12, j / 10., uStarOn);
  float tw = .75 + .25 * sin(uTime * (1.3 + aSeed.z * 2.) + aSeed.w * 40.);
  float b = mix(.5, 2.2, pow(aSeed.z, 3.)) * tw;
  vec3 rp = p;
  if (uMirror > .5) rp.y = -rp.y;
  vec4 mv = viewMatrix * vec4(rp, 1.);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  float sz = mix(1.6, 2.6, aSeed.z) * mix(1., 1.6, 1. - rel) * clamp(uPxScale / 900., .7, 2.2) * mix(1., .8, uSky);
  gl_PointSize = sz;
  vA = on * b * (1. - uDark) * mix(1., .25 + 1.4 * aSeed.z * aSeed.z, uSky);
}
`,st=`
attribute vec4 aBlk;       // 它是哪块石头炸出来的：列、行、那块石头的两个随机数
attribute vec4 aBlk2;      // 那块石头另外两个随机数、星自己的两个随机数
attribute vec4 aSeed;      // 星在最后那个镜头里的位置（-1..1）、亮度、闪的快慢
uniform vec4 uFin;         // 最后那个镜头：抬头、竖直半视角正切、宽高比、移轴
uniform float uPxScale;
// v3.3：那句话由其中一部分星聚成（「飞上天的那些石头变成星，其中一部分聚成这句话」）
attribute vec4 aMot;       // 英文落点 xy、中文落点 xy（em）
attribute vec3 aMotG;      // x：1 = 这颗星去聚那句话；y、z：英文、中文里那个字什么时候亮
uniform vec3 uMotA;
uniform vec3 uMotR;
uniform vec3 uMotU;
uniform vec3 uMotN;
uniform float uMotF;
uniform float uMotLang;
uniform float uMote;
varying float vA;
varying vec3 vTint;
vec3 sdir(vec3 r) {
  float z = r.x * 2. - 1., a = r.y * TAU, q = sqrt(max(1. - z * z, 0.));
  return vec3(q * cos(a), z, q * sin(a));
}
void main() {
  vec4 rnd = vec4(aBlk.z, aBlk.w, aBlk2.x, aBlk2.y);
  float s = riseS(aBlk.y, rnd.x);
  // 每颗星什么时候从它那块石头上迸出来：石头一边飞一边往外迸火星，飞到 0.6 缩没的时候正好迸完
  float te = .28 + .36 * fract(aBlk2.z * 13.7 + aSeed.w * 7.1);
  vA = 0.;
  gl_PointSize = 0.;
  gl_Position = vec4(0., 0., 2., 1.);
  if (s < te) return;
  vec3 pc = doorCell(aBlk.x, aBlk.y);
  vec3 B = risePath(pc, rnd, te);
  // 最后那个镜头里这颗星在哪（地平线以上铺满，两边、上面多留一点边）
  float hz = uFin.w - tan(uFin.x) / uFin.y;
  vec2 ndc = vec2(mix(-1.12, 1.12, aSeed.x), mix(hz + .015, 1.12, pow(aSeed.y, .85)));
  vec3 v = normalize(vec3(ndc.x * uFin.y * uFin.z, (ndc.y - uFin.w) * uFin.y, -1.));
  float cp = cos(uFin.x), sp = sin(uFin.x);
  vec3 dir = vec3(v.x, cp * v.y - sp * v.z, sp * v.y + cp * v.z);
  vec3 S = eyePos() + dir * 2600.;
  float u = (s - te) / (1. - te);
  float k = u * u * u * (u * (u * 6. - 15.) + 10.);
  vec3 p = mix(B, S, k);
  // 去聚那句话的星：到了天上以后再往那句话的笔画上聚；聚好以后并进那份清楚的字，只留几颗光点慢慢飘
  float gat = 0., merge = 0., mote = 0.;
  if (aMotG.x > .5 && uMotF > 0.) {
    float lsc = sin(PI * uMotLang);
    vec2 tl = mix(aMot.xy, aMot.zw, uMotLang);
    float em = length(uMotR);
    vec3 T = uMotA + uMotR * tl.x + uMotU * tl.y + (sdir(vec3(aSeed.w, aBlk2.z, aSeed.y)) * vec3(1., .6, .3) + uMotN * .3) * em * 2.2 * lsc;
    float g0 = mix(aMotG.y, aMotG.z, uMotLang);
    gat = clamp((uMotF - (g0 - .52) - aBlk2.z * .06) / .5, 0., 1.);
    gat = gat * gat * (3. - 2. * gat);
    vec3 mid = mix(p, T, .5) + uMotN * em * (2. + 3. * aSeed.y) * (1. - gat);
    p = mix(mix(p, mid, gat), mix(mid, T, gat), gat);
    mote = step(fract(aSeed.w * 13.1), uMote);
    merge = smoothstep(g0 + .03, g0 + .17, uMotF) * (1. - lsc);
    p += (uMotR * sin(uTime * (.2 + aSeed.y * .2) + aSeed.z * 9.) + uMotU * cos(uTime * (.16 + aSeed.x * .2) + aSeed.y * 7.)) * em * .1 * mote * merge;
  }
  vec3 rp = p;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
  float flash = 1. - smoothstep(0., .35, u);
  float tw = .7 + .3 * sin(uTime * (1.1 + aSeed.w * 2.6) + aBlk2.w * 40.);
  // 亮的少、暗的多：大多数是一粒细细的暗星，少数几颗大而亮
  float m = pow(aBlk2.w, 5.);
  float b = mix(.22, 3.2, m) * tw;
  gl_PointSize = mix(1.25, 4.2, m) * clamp(uPxScale / 900., .7, 2.2) * (1. + 1.2 * flash);
  vA = b * (1. + 3. * flash) * smoothstep(0., .03, u);
  vTint = mix(vec3(1., .97, .93), five(fract(aBlk2.z * 7.13 + aBlk2.w * 3.7)), .28 + .4 * flash);
  if (gat > 0.) {
    // 聚的时候亮一点、小一点（像在笔画上排队的光点）
    gl_PointSize = mix(gl_PointSize, clamp(uPxScale / 900., .7, 2.2) * 1.7, gat);
    vA = mix(vA, 1.25, gat) * mix(1. - merge, .55, mote * merge);
    vTint = mix(vTint, vec3(1., .96, .9), gat * .6);
  }
}
`,ct=`
varying float vA;
varying vec3 vTint;
void main() {
  if (vA < .002) discard;
  vec2 c = gl_PointCoord - .5;
  float a = exp(-dot(c, c) * 16.) + exp(-length(c) * 9.) * .12;
  vec3 col = vTint * a * vA * .85;
  if (uMirror > .5) { gl_FragColor = vec4(col / (1. + col), 0.); return; }
  gl_FragColor = outGlow(col);
}
`,lt=`
uniform vec3 uStarCol;
varying float vA;
varying vec3 vWorld;
void main() {
  if (vA < .002 || inAperture(vWorld)) discard;
  vec2 c = gl_PointCoord - .5;
  float a = exp(-dot(c, c) * 16.);
  vec3 col = mix(uStarCol, vec3(1.), .55) * a * vA * .8;
  if (uMirror > .5) { gl_FragColor = vec4(col / (1. + col), 0.); return; }
  gl_FragColor = outGlow(col);
}
`,ut=`
attribute float aOrd;
uniform mat4 uM;
uniform float uReveal;
uniform float uPx;
varying float vA;
varying vec3 vWorld;
void main() {
  vec4 w = uM * vec4(position, 1.);
  vWorld = w.xyz;
  vec3 rp = w.xyz;
  if (uMirror > .5) rp.y = -rp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(rp, 1.);
  float on = smoothstep(aOrd * .8, aOrd * .8 + .2, uReveal);
  gl_PointSize = uPx * (1. + .25 * sin(uTime * 2.1 + aOrd * 30.));
  vA = on;
}
`,dt=`
uniform vec3 uJointCol;
varying float vA;
varying vec3 vWorld;
void main() {
  if (vA < .002 || vWorld.y < 0.) discard;
  vec2 c = gl_PointCoord - .5;
  float r = length(c) * 2.;
  float a = exp(-r * r * 9.) * 2.4 + exp(-r * 3.5) * .5;
  vec3 col = mix(uJointCol, vec3(1.), exp(-r * r * 20.)) * a * vA * (1. - uDark * .7);
  if (uMirror > .5) { gl_FragColor = vec4(col / (1. + col), 0.); return; }
  gl_FragColor = outGlow(col);
}
`,ft=`
attribute float aId;
uniform vec4 uGP[8];       // xyz 位置，w 大小
uniform vec4 uGC[8];       // rgb 颜色 × 亮度，a = 形状（0 圆，1 竖线，2 外圈）
uniform vec2 uGS[8];       // 横竖拉伸
varying vec2 vQ;
varying vec3 vC;
varying float vMode;
varying vec3 vWorld;
varying float vGold;
void main() {
  int i = int(aId + .5);
  vGold = i == 1 ? 1. : 0.;   // 1 号是日冕：「开天」里留暖金
  vec4 gp = uGP[i];
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 q = position.xy * 2.;
  vec3 p = gp.xyz;
  if (uMirror > .5) p.y = -p.y;
  vec3 wp = p + (right * q.x * uGS[i].x + up * q.y * uGS[i].y) * gp.w;
  vQ = q;
  vC = uGC[i].rgb;
  vMode = uGC[i].a;
  vWorld = gp.xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  if (gp.w <= 0.) gl_Position = vec4(0., 0., 2., 1.);
}
`,pt=`
varying vec2 vQ;
varying vec3 vC;
varying float vMode;
varying vec3 vWorld;
varying float vGold;
uniform float uRound;   // v4.1：「开天」那片天干净了，方的收边看得出一个框：走到银河那一段换成圆的
void main() {
  float win = (1. - smoothstep(.6, 1., abs(vQ.x))) * (1. - smoothstep(.6, 1., abs(vQ.y)));
  if (uRound > 0. && (vMode < .5 || vMode > 1.5)) win = mix(win, 1. - smoothstep(.55, 1., length(vQ)), uRound);
  float v;
  if (vMode < .5) {
    float r = length(vQ);
    v = exp(-r * r * 9.) * 1.6 + exp(-r * 4.) * .35;
  } else if (vMode < 1.5) {
    float x = abs(vQ.x);
    v = (exp(-x * 60.) * 2.4 + exp(-x * 9.) * .5 + exp(-x * 3.) * .12) * (1. - smoothstep(.75, 1., abs(vQ.y)));
  } else {
    float r = length(vQ);
    v = smoothstep(.36, .5, r) * (exp(-(r - .45) * 5.) * .6);
  }
  vec3 c = vC * v * win * (1. - uDark);
  if (uMirror > .5) { gl_FragColor = vec4(c / (1. + c), 0.); return; }
  gl_FragColor = vec4(kaiGrade(toSRGB(tonemap(c)), vGold, 1.1), 1.);
}
`,mt=`
attribute vec4 aSeed;
uniform vec3 uBox;
uniform float uPxScale;
varying float vA;
void main() {
  float t = uTime;
  vec3 p;
  p.x = uCamPos.x + (aSeed.x - .5) * 2. * uBox.x + sin(t * (.05 + aSeed.w * .07) + aSeed.y * 40.) * 1.6;
  p.y = .3 + aSeed.y * uBox.y + sin(t * (.04 + aSeed.x * .05) + aSeed.z * 30.) * .9;
  float dz = mod(aSeed.z * uBox.z - t * (.25 + aSeed.w * .5), uBox.z);
  p.z = uCamPos.z - 3. - dz;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  float r = mix(.010, .04, aSeed.w);
  gl_PointSize = clamp(r * uPxScale / dist, 1., 28.);
  vec3 dir = normalize(p - uCamPos);
  vec3 L = normalize(vec3(0., .08, -1.));
  float c = dot(dir, L);
  float g = .86;
  float phase = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .22;
  float fadeNear = smoothstep(3., 9., dist), fadeFar = 1. - smoothstep(uBox.z * .6, uBox.z, dist);
  float big = clamp(gl_PointSize / 6., 1., 4.);
  vA = phase * .018 * uLight * fadeNear * fadeFar * mix(.5, 1., aSeed.y) / (big * big) * smoothstep(.15, .7, uDawn) * (1. - uFlood);
}
`,ht=`
varying float vA;
void main() {
  vec2 c = gl_PointCoord - .5;
  float a = exp(-dot(c, c) * 14.);
  gl_FragColor = outGlow(mix(uLightCol, vec3(1.), .5) * vA * a * 3.);
}
`,H=`
attribute vec3 aTE;        // 英文：落点 xy（em）、那个字什么时候亮
attribute vec3 aTZ;        // 中文
uniform vec3 uAnchor;      // 字的正中（世界）
uniform vec3 uRight;       // 一个 em 往右是多少（世界）
uniform vec3 uUp;
uniform vec3 uNorm;        // 字面朝镜头那一面
uniform float uF;
uniform float uLang;
uniform float uMote;       // 聚好以后留下来慢慢飘的光点占几成
uniform float uChip;       // 出发时一块多大（跟那样东西身上的石头一样大）
uniform float uSrc;        // 从哪来：0 日 1 环 2 鲸 3 器 4 轨道 6 散在字四周的星尘（退路列表）
uniform float uKaiZh;      // v3.7：中文写成光书（一颗彗星写出来，不用碎块聚）：换到中文这些碎块就收没
uniform vec3 uSC;
uniform mat3 uSRot;
uniform vec4 uSP;
uniform mat3 uRA;
uniform mat3 uRB;
uniform mat3 uRC;
vec3 srcPoint(vec4 r) {
  if (uSrc < .5) return uSC + hdir(r.xyz) * uSP.x;
  if (uSrc < 1.5) {
    float th = r.x * TAU;
    float rr = uSP.x + (r.y - .5) * uSP.y;
    return uSC + uSRot * vec3(rr * cos(th), (r.z - .5) * uSP.z, rr * sin(th));
  }
  if (uSrc < 2.5) {
    float u = r.x, a = r.y * TAU;
    float rad = uSP.y * sqrt(smoothstep(0., .16, u)) * mix(1., .1, smoothstep(.36, .9, u));
    return uSC + uSRot * vec3(uSP.x * (.5 - u), rad * sin(a), rad * cos(a));
  }
  if (uSrc < 3.5) {
    float q = r.x * 3., j = floor(q), th = fract(q) * TAU;
    float rr = (66. - j * 7.) * uSP.x;
    mat3 RR = j < .5 ? uRA : (j < 1.5 ? uRB : uRC);
    return uSC + RR * vec3(rr * cos(th), 0., rr * sin(th));
  }
  if (uSrc < 4.5) {
    float th = r.x * uSP.y * TAU;
    return uSC + uSRot * vec3(uSP.x * cos(th), 0., uSP.x * sin(th));
  }
  return uAnchor + (hdir(r.xyz) * vec3(1., .55, .35) + uNorm * (r.w - .3)) * length(uRight) * 7.;
}
void chip(out vec3 P, out mat3 R, out vec3 S, out float heat) {
  vec2 tl = mix(aTE.xy, aTZ.xy, uLang);
  float g0 = mix(aTE.z, aTZ.z, uLang);
  float em = length(uRight);
  float sc = sin(PI * uLang);
  vec3 T = uAnchor + uRight * tl.x + uUp * tl.y;
  // 换语言：散开再聚
  T += (hdir(aSeed.wzy) * vec3(1., .7, .4) + uNorm * .4) * em * 1.8 * sc;
  // 飞：从那样东西身上掉下来（先往外、往下掉一点），再从字的正前方落进笔画里
  float dep = g0 - .44 + aSeed.x * .08;
  float s = clamp((uF - dep) / .46, 0., 1.);
  float e = s * s * (3. - 2. * s);
  vec3 S0 = srcPoint(aSeed);
  vec3 out1 = normalize(S0 - uSC + vec3(1e-3));
  if (uSrc > 5.5) out1 = normalize(S0 - uAnchor + vec3(1e-3));
  vec3 B = S0 + (out1 * .7 + vec3(0., -.35, 0.)) * uChip * (6. + 8. * aSeed.y);
  vec3 C = T + uNorm * em * (1.2 + 2.2 * aSeed.y) + (S0 - T) * .12;
  P = bez(S0, B, C, T, e);
  // 落定以后：并进那份清楚的字（缩没）；少数几颗留下来当光点，绕着落点慢慢飘
  float mote = step(aSeed.w, uMote);
  float merge = smoothstep(g0 + .03, g0 + .17, uF) * (1. - sc);
  float drift = smoothstep(g0, g0 + .25, uF) * mote;
  P += (uRight * sin(uTime * (.21 + aSeed.y * .2) + aSeed.z * 9.) + uUp * cos(uTime * (.17 + aSeed.x * .2) + aSeed.y * 7.)) * em * .09 * drift;
  float sz0 = uChip * mix(.75, 1.25, aSeed.z);
  float szT = em * .05;
  float sz = mix(sz0, szT, smoothstep(.4, 1., s));
  sz *= mix(1. - merge, .42, mote * merge);
  sz *= smoothstep(0., .05, s);
  sz *= 1. - uKaiZh * smoothstep(.15, .55, uLang);
  R = rotAxis(hdir(aSeed.zxy), (1. - e) * (uTime * (.5 + aSeed.x) + aSeed.y * 12.) + aSeed.w * 3.);
  S = vec3(sz, sz * mix(.7, 1.1, aSeed.y), sz * .7);
  heat = mix(.7, 1.9, smoothstep(.5, 1., s)) * mix(1., 1.6, mote * merge);
}
`,U=`
attribute vec4 aBox;       // 这一格在字里的位置（em）：左、下、宽、高
attribute vec4 aUV;        // 图集里的位置：左、下、右、上
attribute vec2 aG;         // 这个字什么时候亮；1 = 底下垫的那一小团暗
attribute vec4 aK;         // v3.7：x 种类（0 细黑的字 1 垫的暗 2 光书 3 底线），y、z 这个字在整份写字时间里什么时候起笔、写完，w 笔头尾巴多长
uniform vec3 uAnchor;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uF;          // 聚到哪了（星尘字）；光书：写到哪了（整份写字时间 0..1，照 P 算）
uniform float uReveal;     // 1 = 不聚，直接整个亮（wordmark、减少动效）；光书：直接是写好的样子
uniform float uMirInf;     // 1 = 倒影按「在无穷远」算（那句话：跟星、星云一样挂在天上，倒影跟地平线上下对称；不然镜头升高以后它的倒影落到屏幕外头）
uniform float uFly;        // 光书：每个字写字时间的头这么多是笔头从造物身上飞过来（还没落笔）
varying vec2 vUV;
varying float vRev;
varying float vKind;
varying vec2 vQ;
varying float vViewZ;
varying float vWw;         // 光书：这个字的笔写到哪了（这个字自己的写字时间 0..1）
varying float vTail;
void main() {
  vec2 q = aBox.xy + position.xy * aBox.zw;
  vec3 wp = uAnchor + uRight * q.x + uUp * q.y;
  vUV = vec2(mix(aUV.x, aUV.z, position.x), mix(aUV.y, aUV.w, position.y));
  vKind = aK.x;
  vTail = aK.w;
  if (aK.x > 1.5 && aK.x < 2.5) {
    float wc = clamp((uF - aK.y) / max(aK.z - aK.y, 1e-4), 0., 1.);
    vWw = uReveal > .5 ? 1. : clamp((wc - uFly) / (1. - uFly), 0., 1.);
    vRev = 1.;
  } else {
    vWw = 1.;
    vRev = max(uReveal, smoothstep(aG.x, aG.x + .16, uF));
  }
  vQ = position.xy * 2. - 1.;
  vec3 rp = wp;
  if (uMirror > .5) rp.y = uMirInf > .5 ? 2. * cameraPosition.y - rp.y : -rp.y;
  vec4 mv = viewMatrix * vec4(rp, 1.);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`,W=`
uniform sampler2D uAtlas;
uniform vec2 uAtlasSize;
uniform float uSpread;
uniform float uInMax;
uniform vec3 uCore;        // 笔画的颜色（显示空间）
uniform float uCoreA;      // 笔画盖住底下多少（wordmark 没被照亮的时候是暗的那一块）
uniform vec3 uGlow;        // 光晕的颜色
uniform float uAlpha;
uniform float uShadow;     // 字底下垫多少暗（星云很亮的地方也读得清）
uniform float uBold;       // 小字加一点粗（像素）：笔画别细过一个像素
uniform sampler2D uDepth;  // 画面的深度：造物在字前面就挡住字
uniform vec2 uCanvas;
uniform vec2 uNF;
uniform float uUseDepth;
uniform float uMirInf;
uniform sampler2D uAux;    // v3.7 光书：每个像素什么时候被写到（两个字节，取最近的那个像素）
uniform float uHot;        // v3.7「进去」：手指按下、鼠标指上去，底线亮一档
uniform float uBreath;     // v3.7 光书写完以后很轻地呼吸（0 = 不呼吸）
varying vec2 vUV;
varying float vRev;
varying float vKind;
varying vec2 vQ;
varying float vViewZ;
varying float vWw;
varying float vTail;
void main() {
  float occ = 1.;
  if (uUseDepth > .5 && uMirror < .5) {
    float d = texture2D(uDepth, gl_FragCoord.xy / uCanvas).x;
    float z = d * 2. - 1.;
    float sz = 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x));
    occ = smoothstep(-4., 3., sz - vViewZ);
  }
  if (vKind > 2.5) {
    // v3.7「进去」的底线：一道同色的细光（一个像素上下，两头淡掉），指上去、按下去亮一档
    float px = abs(vQ.y) / max(fwidth(vQ.y), 1e-5);
    float ends = 1. - smoothstep(.8, 1., abs(vQ.x));
    float k = mix(.45, 1., uHot) * uAlpha * occ;
    float lc = (1. - smoothstep(.3, 1.2, px)) * ends, lh = exp(-px / 2.5) * ends;
    vec3 c = (uCore * lc * .9 + uGlow * lh * .5) * k;
    if (uMirror > .5) { c *= uMirInf > .5 ? .75 : 1.4; gl_FragColor = vec4(c / (1. + c), 0.); return; }
    gl_FragColor = vec4(c, clamp(lc * k * .9, 0., 1.));
    return;
  }
  if (vKind > .5 && vKind < 1.5) {
    if (uMirror > .5) discard;
    // 圆角的一小团暗：中间最浓，往外慢慢没（不是一块方的）
    vec2 e = max(abs(vQ) - vec2(.35, 0.), 0.) / vec2(.65, 1.);
    float r = length(e);
    float a = pow(1. - smoothstep(0., 1., r), 1.6) * uShadow * uAlpha * occ * vRev;
    gl_FragColor = vec4(0., 0., 0., a);
    return;
  }
  float v = texture2D(uAtlas, vUV).r;
  float dTex = uSpread - v * (uSpread + uInMax);
  vec2 tpp = fwidth(vUV * uAtlasSize);
  float tp = max(.5 * (tpp.x + tpp.y), 1e-4);
  float dPx = dTex / tp;
  float core = clamp(.5 - dPx + uBold, 0., 1.);
  float halo = exp(-max(dTex, 0.) / (uSpread * .3)) * (1. - smoothstep(uSpread * .62, uSpread * .98, dTex));
  float sh = exp(-max(dTex, 0.) / (uSpread * .45)) * (1. - smoothstep(uSpread * .7, uSpread * .98, dTex));
  float a = uAlpha * vRev * occ;
  // v3.7 光书：笔写到哪亮到哪（笔画外面的光晕跟着离它最近的笔画亮）；笔头身后一小截最亮、往后渐暗；写完以后很轻地呼吸
  float hot = 0.;
  if (vKind > 1.5) {
    vec4 ax = texture2D(uAux, vUV);
    float T = (ax.r * 65280. + ax.g * 255.) / 65535.;
    float lit = vWw >= .9999 ? 1. : step(T + 1e-5, vWw);
    if (vWw < .9999) hot = (1. - smoothstep(0., vTail, vWw - T)) * lit;
    core *= lit; halo *= lit; sh *= lit;
    a *= 1. + uBreath * step(.9999, vWw) * .05 * sin(uTime * .8 + vUV.x * 40.);
  }
  vec3 hc = vec3(1., .97, .9) * hot;
  if (uMirror > .5) {
    // 那句话的倒影落在页脚那一带：淡一点，是水里一层亮，不跟片尾字幕抢
    vec3 c = (uCore * core * .7 + uGlow * halo * .5 + hc * (core + halo * .3)) * a * (uMirInf > .5 ? .75 : 1.4);
    gl_FragColor = vec4(c / (1. + c), 0.);
    return;
  }
  vec3 rgb = (uCore * core + uGlow * halo * .5 + hc * (core * 1.1 + halo * .4)) * a;
  float alpha = (core * uCoreA + sh * uShadow * .45) * a;
  gl_FragColor = vec4(rgb, clamp(alpha, 0., 1.));
}
`,gt=`
attribute vec4 aCP;        // 世界坐标 xyz、半径（世界单位）
attribute vec4 aCC;        // 颜色、亮度
varying vec2 vQ;
varying vec4 vC;
void main() {
  vec3 p = aCP.xyz;
  if (uMirror > .5) p.y = -p.y;
  vec4 mv = viewMatrix * vec4(p, 1.);
  mv.xy += position.xy * aCP.w;
  gl_Position = projectionMatrix * mv;
  vQ = position.xy;
  vC = aCC;
  if (aCC.a <= 0.) gl_Position = vec4(0., 0., 2., 1.);
}
`,_t=`
varying vec2 vQ;
varying vec4 vC;
void main() {
  float r = length(vQ);
  float a = (exp(-r * r * 60.) * 2.2 + exp(-r * r * 9.) * .4 + exp(-r * 3.2) * .1) * (1. - smoothstep(.8, 1., r));
  vec3 c = mix(vC.rgb, vec3(1., .98, .94), exp(-r * r * 90.)) * a * vC.a;
  if (uMirror > .5) { c *= .8; gl_FragColor = vec4(c / (1. + c), 0.); return; }
  gl_FragColor = vec4(c, 0.);
}
`,vt=`
varying vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }
`,yt=`
precision highp float;
uniform sampler2D tColor;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tColor, vUv); }
`,bt={交:{s:[`M 431 792 Q 483 744 526 727 Q 542 726 551 740 Q 555 755 551 772 Q 536 815 466 829 Q 424 838 413 833 Q 406 832 410 818 Q 413 805 431 792 Z`,`M 201 628 Q 179 625 195 607 Q 231 579 270 588 Q 492 654 795 655 Q 796 655 798 655 Q 820 656 825 665 Q 829 678 812 693 Q 752 732 714 722 Q 569 686 201 628 Z`,`M 339 555 Q 335 468 221 386 Q 193 367 179 355 Q 169 342 184 344 Q 227 341 322 414 Q 380 474 410 499 Q 422 509 411 526 Q 375 569 352 569 Q 340 569 339 555 Z`,`M 580 533 Q 635 499 696 457 Q 711 447 727 449 Q 737 450 741 464 Q 744 480 731 508 Q 721 538 672 557 Q 623 572 569 581 Q 553 582 548 579 Q 544 575 546 562 Q 550 552 580 533 Z`,`M 520 218 Q 557 270 580 332 Q 596 375 610 387 Q 620 399 613 410 Q 603 426 577 436 Q 558 449 538 446 Q 525 443 530 428 Q 552 371 480 253 L 458 223 Q 455 222 454 218 Q 408 164 347 130 Q 274 90 129 56 Q 110 49 131 45 Q 284 18 408 98 Q 459 131 495 182 L 520 218 Z`,`M 495 182 Q 591 71 679 5 Q 716 -22 900 7 Q 942 14 938 24 Q 937 30 896 42 Q 671 91 569 178 Q 544 197 520 218 L 480 253 Q 446 284 412 320 Q 373 360 336 360 Q 317 361 314 355 Q 313 348 329 337 Q 371 315 458 223 L 495 182 Z`],m:[[[419,824],[510,774],[533,748]],[[199,617],[225,611],[270,613],[468,653],[725,689],[775,683],[813,671]],[[351,556],[364,538],[368,512],[326,452],[268,397],[188,352]],[[554,573],[679,513],[724,466]],[[540,434],[572,398],[552,335],[503,239],[440,161],[360,103],[307,81],[221,58],[140,52]],[[320,353],[372,330],[568,142],[691,54],[760,34],[932,23]]]},代:{s:[`M 310 544 Q 418 706 418 711 Q 417 714 416 718 Q 412 731 381 756 Q 353 775 334 774 Q 315 773 323 750 Q 336 717 325 690 Q 288 599 230 513 Q 175 431 99 340 Q 89 330 86 323 Q 82 311 97 314 Q 134 318 280 502 L 310 544 Z`,`M 280 502 Q 298 466 298 380 Q 297 371 297 360 Q 296 252 267 143 Q 254 97 289 45 Q 290 41 295 37 Q 314 19 327 49 Q 343 92 342 142 Q 346 400 355 457 Q 364 487 352 498 Q 327 528 310 544 C 289 565 269 530 280 502 Z`,`M 643 471 Q 815 531 823 540 Q 832 550 825 559 Q 815 572 782 576 Q 748 577 715 561 Q 673 542 629 521 L 582 502 Q 506 477 418 455 Q 378 443 410 428 Q 462 409 521 430 Q 557 443 595 455 L 643 471 Z`,`M 595 455 Q 677 155 845 31 Q 914 -23 946 -21 Q 968 -15 960 16 Q 951 61 942 191 Q 941 219 930 219 Q 927 219 894 138 Q 881 105 853 118 Q 844 124 834 131 Q 699 248 643 471 L 629 521 Q 589 671 595 774 Q 605 819 544 837 Q 505 850 485 841 Q 463 832 476 812 Q 528 772 531 736 Q 556 603 582 502 L 595 455 Z`,`M 732 720 Q 760 696 789 667 Q 804 654 820 654 Q 832 655 837 669 Q 841 684 832 715 Q 826 736 794 750 Q 719 778 704 771 Q 698 767 700 753 Q 704 743 732 720 Z`],m:[[[334,760],[359,735],[369,708],[336,636],[298,569],[224,464],[131,354],[95,323]],[[311,536],[314,496],[325,473],[319,269],[302,113],[307,45]],[[411,443],[422,439],[491,447],[647,499],[755,544],[815,550]],[[488,824],[527,810],[556,785],[584,601],[626,433],[669,313],[739,188],[775,143],[832,88],[866,70],[896,64],[917,114],[933,214]],[[709,763],[786,717],[799,706],[818,673]]]},体:{s:[`M 228 516 Q 274 573 324 650 Q 349 696 373 718 Q 383 728 379 743 Q 375 756 346 780 Q 318 799 299 799 Q 280 798 288 775 Q 301 744 290 718 Q 253 630 198 550 Q 144 472 71 387 Q 61 377 58 371 Q 55 359 69 362 Q 102 366 201 483 L 228 516 Z`,`M 201 483 Q 222 449 224 355 Q 223 346 223 336 Q 223 230 196 123 Q 184 72 218 33 Q 219 30 222 28 Q 238 12 250 38 Q 265 78 264 123 Q 264 378 272 435 Q 279 462 270 472 Q 233 512 228 516 C 207 537 188 510 201 483 Z`,`M 602 559 Q 675 572 789 576 Q 843 580 849 587 Q 853 599 837 610 Q 782 647 719 625 Q 670 613 603 598 L 562 590 Q 462 571 346 549 Q 327 546 342 531 Q 370 506 416 519 Q 468 537 530 546 L 602 559 Z`,`M 600 248 Q 600 351 601 501 L 601 550 Q 601 554 602 559 L 603 598 Q 604 691 622 755 Q 631 770 628 783 Q 621 792 567 825 Q 543 841 524 826 Q 518 822 525 806 Q 559 755 560 705 Q 561 651 562 590 L 562 495 Q 559 374 558 238 L 555 201 Q 549 140 533 80 Q 521 38 548 -19 Q 555 -35 563 -39 Q 569 -46 576 -37 Q 583 -33 593 -13 Q 603 12 602 42 Q 601 70 600 209 L 600 248 Z`,`M 530 546 Q 479 384 289 194 Q 279 181 288 181 Q 297 178 307 185 Q 443 260 562 495 C 598 566 544 589 530 546 Z`,`M 601 501 Q 674 380 770 251 Q 786 227 819 225 Q 928 216 964 219 Q 974 220 976 225 Q 977 231 962 239 Q 820 302 750 371 Q 678 449 601 550 C 583 574 585 527 601 501 Z`,`M 600 209 Q 613 212 697 224 Q 706 223 713 234 Q 714 244 695 252 Q 670 271 600 248 L 558 238 Q 525 232 495 228 Q 468 225 439 221 Q 415 217 434 203 Q 464 182 499 190 Q 524 196 555 201 L 600 209 Z`],m:[[[299,785],[316,770],[334,735],[296,659],[179,486],[104,401],[67,370]],[[226,509],[230,479],[245,448],[245,304],[228,98],[234,38]],[[344,540],[403,537],[514,563],[734,602],[794,603],[842,592]],[[537,817],[577,780],[587,757],[579,197],[565,58],[568,-26]],[[558,545],[544,530],[539,502],[521,461],[447,343],[354,236],[293,187]],[[606,532],[617,502],[699,391],[750,329],[812,269],[968,225]],[[435,212],[469,206],[652,240],[703,236]]]},典:{s:[`M 290 573 Q 266 586 241 590 Q 225 593 218 585 Q 211 578 220 563 Q 247 527 262 487 Q 275 447 314 281 C 321 252 362 256 356 285 Q 320 459 314 531 C 311 561 311 562 290 573 Z`,`M 722 325 Q 762 491 802 553 Q 814 565 809 577 Q 802 595 740 625 Q 722 634 708 629 Q 662 622 614 612 L 565 604 Q 510 598 454 589 L 409 585 Q 351 579 290 573 C 260 570 284 527 314 531 Q 327 530 339 535 Q 373 542 412 548 L 455 555 Q 507 565 563 572 L 611 578 Q 675 596 704 578 Q 714 571 712 547 Q 699 453 665 318 C 658 289 715 296 722 325 Z`,`M 596 431 Q 623 435 650 438 Q 672 439 665 453 Q 655 466 632 472 Q 619 475 600 472 L 556 465 Q 505 455 460 445 L 419 438 Q 388 434 360 428 Q 344 425 362 410 Q 375 400 405 404 Q 412 405 421 406 L 462 412 Q 508 419 552 425 L 596 431 Z`,`M 454 589 Q 454 671 457 695 Q 461 720 445 733 Q 420 752 391 761 Q 375 767 366 760 Q 357 753 365 737 Q 401 662 409 585 L 412 548 Q 415 505 419 438 L 421 406 Q 424 355 427 292 C 428 262 472 266 470 296 Q 466 359 462 412 L 460 445 Q 456 506 455 555 L 454 589 Z`,`M 614 612 Q 617 661 644 760 Q 648 770 629 787 Q 595 808 570 813 Q 554 817 546 809 Q 537 802 545 787 Q 570 744 569 716 Q 568 662 565 604 L 563 572 Q 559 520 556 465 L 552 425 Q 545 367 539 303 C 536 273 579 278 582 308 Q 589 372 596 431 L 600 472 Q 604 527 611 578 L 614 612 Z`,`M 314 281 Q 223 275 128 266 Q 103 265 120 243 Q 156 207 201 217 Q 501 286 912 264 Q 913 265 916 264 Q 940 263 946 273 Q 953 286 934 304 Q 870 353 803 339 Q 766 335 722 325 L 665 318 Q 625 314 582 308 L 539 303 Q 526 303 514 301 Q 492 300 470 296 L 427 292 Q 391 291 356 285 L 314 281 Z`,`M 359 195 Q 349 131 186 -2 Q 161 -18 192 -16 Q 267 -10 387 105 Q 388 108 439 154 Q 452 167 449 178 Q 446 193 417 202 Q 386 215 372 211 Q 363 210 359 195 Z`,`M 610 173 Q 680 109 764 14 Q 782 -10 799 -15 Q 809 -16 817 -5 Q 832 10 818 59 Q 808 126 612 208 Q 602 215 600 200 Q 599 185 610 173 Z`],m:[[[229,576],[261,555],[278,531],[330,304],[348,294]],[[298,571],[330,556],[657,603],[688,606],[724,600],[756,562],[704,362],[698,346],[671,326]],[[361,419],[426,422],[596,452],[634,454],[655,448]],[[376,749],[418,708],[426,657],[447,314],[433,300]],[[557,797],[594,767],[602,757],[603,740],[564,334],[545,310]],[[124,254],[180,242],[393,271],[827,305],[860,303],[933,280]],[[430,174],[394,168],[317,78],[255,28],[196,-6]],[[612,194],[693,137],[761,78],[787,42],[800,2]]]},千:{s:[`M 510 708 Q 627 756 678 763 Q 697 763 701 771 Q 705 783 693 795 Q 671 813 625 833 Q 609 843 595 841 Q 586 838 586 826 Q 585 810 570 800 Q 542 778 480 747 Q 401 705 282 661 Q 275 651 282 648 Q 298 644 433 685 Q 445 689 460 692 L 510 708 Z`,`M 545 441 Q 734 459 839 451 Q 912 448 918 453 Q 925 466 913 479 Q 882 507 837 528 Q 825 534 722 512 Q 719 512 545 489 L 489 482 Q 485 483 301 461 Q 234 451 133 450 Q 118 450 117 438 Q 117 425 136 410 Q 175 380 225 392 Q 270 405 392 424 Q 437 431 489 436 L 545 441 Z`,`M 488 9 Q 494 -19 501 -29 Q 507 -36 515 -34 Q 531 -25 538 40 Q 548 125 546 211 Q 542 266 545 441 L 545 489 Q 545 597 559 658 Q 563 677 547 687 Q 526 702 510 708 C 483 721 444 718 460 692 Q 461 691 463 689 Q 467 679 475 668 Q 488 643 489 606 Q 490 551 489 482 L 489 436 Q 483 49 488 9 Z`],m:[[[690,777],[665,786],[618,791],[511,734],[416,695],[285,655]],[[130,437],[168,422],[200,420],[347,444],[562,469],[823,491],[913,461]],[[472,687],[511,671],[520,647],[511,-24]]]},博:{s:[`M 281 511 Q 380 544 381 545 Q 388 552 384 561 Q 377 571 347 577 Q 317 580 283 563 L 233 544 Q 149 520 94 509 Q 60 500 86 486 Q 131 468 184 484 Q 206 491 233 497 L 281 511 Z`,`M 202 117 Q 189 75 216 15 Q 222 -4 230 -7 Q 236 -14 244 -5 Q 271 11 272 77 Q 271 122 281 511 L 283 563 Q 284 648 302 708 Q 311 723 308 736 Q 301 746 246 781 Q 222 799 201 783 Q 197 779 202 762 Q 232 717 233 672 Q 233 612 233 544 L 233 497 Q 229 382 226 254 Q 222 184 202 117 Z`,`M 617 717 Q 657 729 701 739 Q 735 749 740 753 Q 747 760 743 767 Q 736 776 713 781 Q 688 785 665 774 Q 643 765 620 757 L 562 740 Q 525 733 485 726 Q 457 720 478 708 Q 511 690 557 702 Q 558 703 563 703 L 617 717 Z`,`M 446 611 Q 422 632 395 635 Q 389 636 386 631 Q 382 624 387 614 Q 421 563 420 432 Q 419 411 428 394 Q 441 378 456 368 Q 469 361 471 371 Q 483 383 470 460 Q 457 547 456 579 C 455 604 455 604 446 611 Z`,`M 611 619 Q 722 647 742 637 Q 752 633 748 602 Q 733 488 725 466 Q 718 447 725 431 Q 731 415 744 417 Q 757 420 764 435 Q 776 450 794 524 Q 807 576 843 608 Q 861 624 844 640 Q 825 656 775 680 Q 762 687 685 667 Q 673 667 613 651 L 563 639 Q 547 636 534 632 Q 482 619 446 611 C 417 604 426 574 456 579 Q 463 579 471 581 Q 505 594 564 608 L 611 619 Z`,`M 608 535 Q 642 545 677 550 Q 698 554 689 565 Q 679 578 656 580 Q 637 581 609 572 L 564 556 Q 533 546 505 536 Q 492 532 510 519 Q 514 516 564 525 L 608 535 Z`,`M 604 451 Q 644 460 681 466 Q 700 470 693 481 Q 683 494 661 497 Q 639 498 606 487 L 563 473 Q 532 464 506 456 Q 491 452 510 439 Q 517 433 536 437 Q 549 441 564 443 L 604 451 Z`,`M 564 443 Q 564 389 574 370 Q 586 358 594 375 Q 600 393 604 451 L 606 487 Q 606 509 608 535 L 609 572 Q 609 596 611 619 L 613 651 Q 614 688 617 717 L 620 757 Q 626 794 634 804 Q 640 817 623 830 Q 604 846 568 855 Q 552 859 542 848 Q 533 841 544 832 Q 560 819 562 799 Q 562 775 562 740 L 563 703 Q 563 675 563 639 L 564 608 Q 564 580 564 556 L 564 525 Q 564 500 563 473 L 564 443 Z`,`M 761 789 Q 797 749 827 735 Q 840 734 848 745 Q 852 755 850 771 Q 844 790 828 802 Q 806 817 772 823 Q 757 827 749 823 Q 743 822 746 811 Q 747 801 761 789 Z`,`M 725 293 Q 797 300 887 300 Q 954 300 960 310 Q 964 320 949 334 Q 892 373 839 357 Q 791 348 731 334 L 669 324 Q 645 321 620 316 Q 484 297 324 274 Q 303 271 319 255 Q 332 242 350 237 Q 371 233 386 237 Q 551 285 670 288 L 725 293 Z`,`M 639 52 Q 606 59 575 67 Q 562 70 563 62 Q 564 55 574 46 Q 643 -20 666 -59 Q 681 -77 697 -62 Q 736 -22 735 47 Q 725 156 724 287 Q 724 290 725 293 L 731 334 Q 732 344 737 353 Q 746 372 728 386 Q 701 408 670 419 Q 651 426 642 417 Q 636 410 647 395 Q 666 361 669 324 L 670 288 Q 682 71 660 54 Q 653 47 639 52 Z`,`M 501 186 Q 517 167 534 144 Q 546 131 560 129 Q 570 129 577 141 Q 583 154 578 184 Q 572 208 501 232 Q 486 236 480 235 Q 476 232 475 219 Q 476 209 501 186 Z`],m:[[[87,498],[158,500],[321,551],[362,556],[377,552]],[[213,776],[255,735],[265,712],[252,268],[235,94],[235,6]],[[479,718],[502,713],[543,718],[687,758],[733,762]],[[394,625],[424,597],[431,577],[448,418],[461,380]],[[453,607],[470,599],[700,656],[741,660],[772,650],[794,621],[773,563],[742,434]],[[508,528],[637,561],[660,564],[681,559]],[[508,447],[645,479],[684,476]],[[547,841],[571,834],[596,804],[590,748],[583,376]],[[756,815],[814,777],[830,753]],[[322,264],[377,258],[556,293],[852,330],[904,328],[953,315]],[[652,410],[700,361],[698,43],[680,7],[643,19],[571,61]],[[484,229],[548,176],[559,148]]]},去:{s:[`M 532 554 Q 700 587 710 593 Q 720 602 715 611 Q 708 624 676 633 Q 645 640 611 628 Q 572 616 535 605 L 481 592 Q 406 579 324 571 Q 284 567 312 547 Q 354 520 417 533 Q 448 539 482 545 L 532 554 Z`,`M 522 387 Q 528 472 532 554 L 535 605 Q 538 714 558 779 Q 561 791 540 807 Q 503 826 476 831 Q 458 835 450 825 Q 443 818 451 801 Q 476 765 476 740 Q 480 670 481 592 L 482 545 Q 481 467 478 382 C 477 352 520 357 522 387 Z`,`M 497 351 Q 599 363 923 363 Q 945 362 951 372 Q 957 385 939 400 Q 881 445 840 436 Q 722 414 522 387 L 478 382 Q 297 363 86 340 Q 64 339 80 319 Q 96 303 115 297 Q 139 291 156 296 Q 288 330 436 345 Q 440 346 447 346 L 497 351 Z`,`M 653 140 Q 518 121 378 100 Q 368 99 365 101 Q 362 105 370 114 Q 485 267 530 305 Q 546 320 537 331 Q 527 343 497 351 C 469 361 446 369 447 346 Q 446 340 448 329 Q 454 257 331 132 Q 304 111 266 89 Q 221 71 239 28 Q 240 27 242 22 Q 252 0 268 -7 Q 277 -11 289 -5 Q 403 61 657 116 Q 661 117 667 118 C 696 124 683 144 653 140 Z`,`M 667 118 Q 733 7 743 1 Q 752 -2 762 6 Q 778 16 775 65 Q 775 123 616 241 Q 607 248 602 236 Q 598 223 607 209 Q 629 178 653 140 L 667 118 Z`],m:[[[315,561],[338,554],[389,553],[541,579],[636,605],[704,604]],[[463,815],[513,770],[502,412],[485,389]],[[83,329],[138,319],[368,355],[850,400],[900,393],[938,379]],[[454,342],[485,313],[427,216],[352,127],[327,71],[357,66],[632,125],[661,122]],[[612,229],[678,155],[734,79],[751,23],[748,9]]]},手:{s:[`M 502 718 Q 550 731 590 746 Q 641 759 683 764 Q 701 763 706 771 Q 710 781 700 795 Q 679 814 634 837 Q 619 847 605 847 Q 596 844 594 832 Q 591 802 411 730 Q 365 714 310 696 Q 303 687 310 684 Q 328 678 449 707 Q 458 708 468 711 L 502 718 Z`,`M 555 563 Q 697 591 706 599 Q 716 606 711 616 Q 704 628 674 636 Q 644 643 547 611 L 506 600 Q 496 599 486 596 Q 413 580 327 574 Q 290 568 315 550 Q 358 528 428 540 Q 468 549 513 554 L 555 563 Z`,`M 575 389 Q 687 398 843 397 Q 927 394 935 406 Q 942 419 923 436 Q 863 479 820 471 Q 723 452 571 429 L 525 422 Q 513 422 503 420 Q 325 398 115 373 Q 90 372 108 351 Q 124 335 145 329 Q 169 322 187 328 Q 352 373 527 385 L 575 389 Z`,`M 527 385 Q 536 154 492 78 Q 488 69 479 66 Q 467 62 376 87 Q 369 88 366 85 Q 365 81 373 73 Q 437 19 470 -22 Q 482 -35 489 -33 Q 505 -32 532 -3 Q 590 57 589 171 Q 590 237 575 389 L 571 429 Q 562 519 555 563 L 547 611 Q 541 650 540 680 Q 540 699 528 706 Q 515 713 502 718 C 475 730 454 737 468 711 Q 486 687 506 600 L 513 554 Q 520 493 525 422 L 527 385 Z`],m:[[[696,777],[623,796],[504,743],[388,705],[314,690]],[[319,563],[387,557],[515,578],[654,611],[700,610]],[[111,362],[168,352],[395,390],[830,435],[869,430],[926,412]],[[474,710],[512,683],[538,532],[557,281],[556,186],[548,115],[520,46],[492,22],[372,81]]]},把:{s:[`M 342 541 Q 429 571 434 575 Q 441 584 436 592 Q 429 604 398 608 Q 370 611 344 599 L 291 576 Q 188 543 134 531 Q 97 521 126 507 Q 168 489 234 509 Q 259 518 290 525 L 342 541 Z`,`M 287 334 Q 286 246 284 137 Q 283 113 271 104 Q 267 101 202 110 Q 168 123 171 112 Q 172 105 193 89 Q 253 38 268 9 Q 284 -24 300 -25 Q 316 -26 331 9 Q 350 57 349 133 Q 342 256 340 378 L 340 413 Q 340 477 342 541 L 344 599 Q 344 687 364 759 Q 382 790 324 813 Q 290 832 269 826 Q 251 819 267 795 Q 289 767 291 731 Q 292 715 291 576 L 290 525 Q 289 462 287 379 L 287 334 Z`,`M 287 379 Q 76 246 65 239 Q 47 239 44 222 Q 44 213 59 199 Q 78 184 102 178 Q 118 174 129 187 Q 220 280 287 334 L 340 378 Q 362 397 384 413 Q 406 426 417 444 Q 423 457 412 456 Q 409 456 340 413 L 287 379 Z`,`M 789 414 Q 817 526 857 558 Q 873 579 858 597 Q 768 658 725 626 Q 635 587 510 558 C 481 551 487 519 517 524 Q 530 525 548 532 Q 576 539 606 547 L 638 555 Q 678 567 723 578 Q 745 585 755 577 Q 767 567 764 543 Q 752 474 736 419 C 728 390 781 385 789 414 Z`,`M 606 547 Q 610 537 610 386 C 610 356 646 366 650 396 Q 657 451 663 494 Q 669 525 665 531 Q 652 547 638 555 C 613 571 601 577 606 547 Z`,`M 501 332 Q 508 331 519 333 Q 607 357 801 381 Q 811 382 812 391 Q 812 398 789 414 C 771 427 765 426 736 419 L 735 419 Q 690 407 650 396 L 610 386 Q 552 376 503 365 C 474 359 471 332 501 332 Z`,`M 975 146 Q 962 176 944 265 Q 944 281 937 286 Q 931 289 927 272 Q 900 176 882 146 Q 864 122 811 107 Q 688 71 581 115 Q 538 134 526 161 Q 496 218 501 332 L 503 365 Q 504 440 517 524 C 521 551 521 551 510 558 Q 497 571 474 578 Q 461 582 453 577 Q 446 573 452 556 Q 465 517 464 480 Q 455 213 479 140 Q 486 109 515 83 Q 618 2 833 43 Q 849 47 866 52 Q 918 68 968 106 Q 987 121 975 146 Z`],m:[[[127,520],[161,517],[203,524],[380,582],[428,583]],[[277,810],[325,768],[313,403],[316,124],[310,91],[294,60],[191,102],[189,110],[178,110]],[[60,222],[80,216],[105,218],[240,326],[413,449]],[[521,531],[539,548],[728,603],[749,608],[773,604],[808,574],[769,442],[743,425]],[[612,547],[635,525],[638,507],[631,413],[614,399]],[[505,337],[528,354],[733,396],[781,397],[803,390]],[[461,568],[482,547],[489,520],[481,270],[490,191],[510,133],[547,98],[611,71],[679,60],[798,69],[872,92],[905,111],[929,139],[936,280]]]},折:{s:[`M 338 554 Q 362 563 389 570 Q 420 580 426 585 Q 435 595 429 604 Q 419 616 388 620 Q 363 623 340 614 L 293 594 Q 200 564 150 553 Q 113 543 142 527 Q 193 506 248 527 Q 269 534 292 540 L 338 554 Z`,`M 288 352 Q 287 273 285 177 Q 284 155 271 146 Q 267 142 204 145 Q 173 155 175 145 Q 176 138 197 125 Q 255 82 270 58 Q 288 30 302 28 Q 315 28 329 61 Q 345 104 341 174 Q 335 280 335 387 L 335 422 Q 335 489 338 554 L 340 614 Q 340 713 360 778 Q 376 806 324 829 Q 293 848 273 841 Q 257 835 271 813 Q 292 786 293 754 Q 294 738 293 594 L 292 540 Q 291 479 289 398 L 288 352 Z`,`M 289 398 Q 202 355 127 311 Q 90 290 65 284 Q 52 278 49 270 Q 48 260 62 245 Q 83 229 107 219 Q 117 216 142 232 Q 199 289 288 352 L 335 387 Q 359 406 384 421 Q 406 433 416 447 Q 423 460 412 461 Q 406 461 335 422 L 289 398 Z`,`M 561 586 Q 664 625 717 656 Q 763 681 803 694 Q 821 697 824 706 Q 827 718 812 728 Q 788 741 739 755 Q 723 761 708 758 Q 701 754 701 741 Q 702 705 551 604 C 526 587 533 575 561 586 Z`,`M 555 447 Q 558 570 560 578 Q 561 582 561 586 C 562 599 562 599 551 604 Q 548 607 544 608 Q 493 630 478 627 Q 459 623 476 601 Q 510 544 497 339 Q 490 284 466 219 Q 441 147 362 68 Q 349 55 345 48 Q 344 41 356 42 Q 396 45 461 120 Q 545 222 553 410 L 555 447 Z`,`M 744 447 Q 759 450 920 468 Q 939 469 943 478 Q 947 490 930 502 Q 867 535 811 513 Q 661 474 555 447 C 526 440 523 412 553 410 Q 572 406 626 420 Q 651 429 682 435 L 744 447 Z`,`M 702 -39 Q 708 -64 714 -73 Q 720 -80 727 -78 Q 745 -66 748 -11 Q 755 49 753 107 Q 746 333 764 415 Q 767 433 753 442 Q 749 446 744 447 C 719 463 673 463 682 435 Q 694 411 698 305 Q 698 -7 702 -39 Z`],m:[[[143,541],[207,541],[354,590],[417,596]],[[280,826],[305,810],[325,782],[315,631],[311,149],[292,105],[182,143]],[[61,267],[116,261],[351,419],[412,453]],[[812,710],[737,712],[643,642],[569,604],[568,596]],[[481,614],[522,581],[525,566],[527,402],[513,287],[486,205],[456,148],[415,97],[353,49]],[[558,416],[575,431],[827,488],[872,492],[932,483]],[[690,435],[726,407],[723,-68]]]},文:{s:[`M 420 777 Q 448 753 480 724 Q 498 708 517 710 Q 530 711 536 728 Q 540 747 528 783 Q 521 805 485 819 Q 400 846 384 836 Q 378 830 380 815 Q 386 802 420 777 Z`,`M 528 568 Q 553 574 753 603 Q 766 602 776 616 Q 777 631 751 643 Q 709 670 625 641 Q 424 593 256 571 Q 225 568 193 562 Q 159 558 185 537 Q 224 507 258 515 Q 364 539 496 563 L 528 568 Z`,`M 507 261 Q 553 339 576 447 Q 582 480 591 501 Q 598 514 588 525 Q 558 561 528 568 C 500 579 493 582 496 563 Q 495 560 496 555 Q 526 444 468 318 Q 464 311 461 302 L 442 267 Q 385 183 252 131 Q 204 115 137 95 Q 125 94 120 90 Q 113 86 123 79 Q 130 76 146 78 Q 261 85 347 123 Q 414 150 482 225 L 507 261 Z`,`M 482 225 Q 525 164 676 38 Q 698 16 734 16 Q 842 17 928 32 Q 974 39 970 51 Q 969 58 922 69 Q 732 114 678 141 Q 612 172 507 261 L 461 302 Q 415 345 368 394 Q 326 437 288 437 Q 269 437 265 432 Q 264 425 280 412 Q 331 384 442 267 L 482 225 Z`],m:[[[390,828],[485,774],[514,732]],[[187,550],[230,541],[259,543],[678,624],[725,626],[764,618]],[[502,559],[532,534],[544,515],[543,462],[513,344],[491,294],[456,237],[388,174],[331,141],[250,110],[154,87],[126,86]],[[271,429],[336,398],[561,179],[697,81],[729,67],[789,59],[964,49]]]},本:{s:[`M 525 577 Q 589 589 780 608 Q 792 605 803 621 Q 804 634 778 648 Q 736 672 653 650 Q 541 629 526 623 L 477 614 Q 468 614 218 586 Q 184 582 210 561 Q 249 531 275 534 Q 293 543 452 566 L 525 577 Z`,`M 524 548 Q 524 563 525 577 L 526 623 Q 529 699 545 755 Q 555 771 551 786 Q 544 796 484 833 Q 459 851 437 834 Q 431 828 438 812 Q 474 760 475 708 Q 476 663 477 614 L 478 496 Q 474 280 473 209 L 468 165 Q 462 114 448 64 Q 438 22 465 -45 Q 472 -64 481 -67 Q 488 -74 495 -65 Q 504 -61 515 -38 Q 525 -11 524 22 Q 523 47 523 172 L 523 218 Q 523 330 524 502 L 524 548 Z`,`M 452 566 Q 359 353 75 124 Q 62 111 72 109 Q 82 105 94 111 Q 256 181 402 383 Q 421 413 446 447 Q 465 477 478 496 C 536 582 467 599 452 566 Z`,`M 524 502 Q 624 358 753 207 Q 775 182 814 181 Q 944 182 986 188 Q 998 191 1001 197 Q 1001 204 983 212 Q 803 279 749 326 Q 646 417 524 548 C 504 570 507 527 524 502 Z`,`M 473 209 Q 427 202 386 198 Q 352 197 313 192 Q 285 191 306 172 Q 327 151 372 151 Q 415 160 468 165 L 523 172 Q 538 175 640 183 Q 650 182 660 194 Q 661 206 639 217 Q 609 239 531 220 Q 527 220 523 218 L 473 209 Z`],m:[[[212,574],[269,563],[704,630],[753,631],[790,622]],[[451,825],[506,769],[499,210],[485,51],[486,-52]],[[472,562],[462,553],[454,515],[438,481],[366,375],[309,307],[208,207],[130,146],[78,116]],[[529,540],[538,510],[618,414],[713,310],[792,239],[847,222],[995,198]],[[307,183],[329,176],[374,174],[596,205],[649,196]]]},杂:{s:[`M 431 654 Q 382 497 252 413 Q 236 403 220 392 Q 207 383 219 380 Q 277 376 359 445 Q 408 482 437 537 Q 476 615 485 648 Q 485 657 488 667 L 497 699 Q 509 756 525 782 Q 535 800 519 810 Q 473 847 447 839 Q 432 835 438 820 Q 457 783 439 687 L 431 654 Z`,`M 488 667 Q 581 688 600 674 Q 609 668 605 652 Q 569 525 599 473 Q 602 469 607 462 Q 652 411 779 410 Q 849 411 887 426 Q 917 436 906 457 Q 881 511 869 590 Q 865 606 857 610 Q 850 614 848 600 Q 835 504 814 483 Q 807 473 771 467 Q 677 458 645 485 Q 630 504 629 536 Q 628 566 646 607 Q 662 646 684 658 Q 712 677 684 695 Q 666 708 648 722 Q 629 735 611 725 Q 586 721 497 699 L 439 687 Q 321 663 271 659 Q 255 658 252 645 Q 251 636 280 623 Q 307 610 346 627 Q 382 643 431 654 L 488 667 Z`,`M 539 286 Q 605 295 800 305 Q 810 302 822 315 Q 823 328 801 341 Q 773 363 737 359 Q 643 341 547 327 Q 543 327 540 326 L 487 318 Q 442 315 179 299 Q 148 298 170 277 Q 203 244 235 250 Q 347 266 488 281 L 539 286 Z`,`M 447 67 Q 402 74 358 84 Q 345 85 348 78 Q 349 71 360 65 Q 451 4 486 -35 Q 501 -51 515 -37 Q 551 -1 546 69 Q 543 99 539 286 L 540 326 Q 541 357 551 379 Q 560 398 543 411 Q 518 433 488 442 Q 469 449 461 441 Q 455 434 466 419 Q 485 386 487 318 L 488 281 Q 492 85 472 70 Q 462 63 447 67 Z`,`M 311 202 Q 274 157 230 119 Q 202 100 209 59 Q 210 40 234 46 Q 259 55 280 80 Q 308 111 319 142 Q 332 170 333 196 Q 332 205 326 207 Q 317 208 311 202 Z`,`M 649 184 Q 707 130 777 51 Q 793 30 808 26 Q 817 25 825 35 Q 838 48 826 93 Q 819 132 741 174 Q 690 199 651 216 Q 641 222 639 209 Q 638 196 649 184 Z`],m:[[[448,827],[469,812],[485,788],[456,643],[419,557],[380,497],[323,442],[282,413],[225,386]],[[262,645],[319,641],[531,693],[582,699],[627,695],[644,676],[611,581],[607,536],[617,488],[626,473],[651,456],[686,444],[732,438],[805,442],[855,463],[856,602]],[[173,289],[227,275],[755,331],[811,317]],[[470,435],[515,389],[516,163],[510,58],[494,26],[456,34],[355,77]],[[321,196],[294,145],[225,59]],[[650,204],[780,103],[798,76],[809,42]]]},标:{s:[`M 332 531 Q 423 561 425 563 Q 434 572 428 580 Q 421 592 390 597 Q 360 601 334 588 L 286 568 Q 193 537 119 523 Q 82 514 110 499 Q 155 480 210 496 Q 238 505 273 513 L 332 531 Z`,`M 330 470 Q 330 500 332 531 L 334 588 Q 335 679 354 739 Q 363 755 360 768 Q 353 778 298 813 Q 274 831 253 815 Q 249 811 254 794 Q 285 748 286 699 Q 286 638 286 568 L 282 408 Q 273 207 273 202 Q 266 159 253 117 Q 243 78 267 15 Q 274 -4 282 -7 Q 288 -14 296 -5 Q 323 11 324 77 Q 323 117 329 432 L 330 470 Z`,`M 273 513 Q 245 434 205 362 Q 162 286 58 146 Q 52 136 64 135 Q 70 134 80 143 Q 203 251 282 408 C 351 543 283 541 273 513 Z`,`M 329 432 Q 371 390 384 390 Q 394 389 401 404 Q 402 414 394 431 Q 382 452 330 470 C 302 480 308 453 329 432 Z`,`M 521 585 Q 481 576 511 559 Q 556 535 616 553 Q 685 569 755 588 Q 788 597 792 601 Q 802 611 796 619 Q 787 632 756 638 Q 723 642 691 628 Q 655 615 616 603 Q 573 591 521 585 Z`,`M 644 401 Q 720 414 847 420 Q 898 420 905 431 Q 911 444 893 457 Q 829 496 773 476 Q 593 437 440 408 Q 418 404 435 387 Q 465 362 519 374 Q 553 384 596 392 L 644 401 Z`,`M 596 392 Q 609 355 612 251 Q 618 140 608 113 Q 605 97 577 99 Q 540 106 499 112 Q 487 111 487 104 Q 486 98 498 90 Q 580 39 609 8 Q 628 -5 641 -1 Q 651 3 662 38 Q 677 74 670 136 Q 663 281 665 333 Q 671 375 651 395 Q 647 399 644 401 C 623 422 588 421 596 392 Z`,`M 467 270 Q 442 227 409 189 Q 387 159 399 125 Q 403 107 425 117 Q 476 148 485 212 Q 494 243 490 267 Q 486 276 481 278 Q 472 277 467 270 Z`,`M 743 264 Q 791 213 846 142 Q 861 120 876 115 Q 885 114 893 122 Q 906 135 897 181 Q 891 223 819 260 Q 773 285 747 295 Q 738 301 735 289 Q 734 276 743 264 Z`],m:[[[111,512],[134,508],[183,513],[370,572],[419,573]],[[265,808],[317,753],[300,202],[287,103],[287,7]],[[281,509],[275,504],[259,416],[227,354],[149,238],[66,143]],[[338,463],[351,438],[373,422],[384,404]],[[513,573],[574,569],[717,608],[785,612]],[[438,397],[469,392],[506,396],[658,428],[810,451],[895,438]],[[603,389],[634,366],[635,357],[642,125],[635,84],[621,61],[496,103]],[[480,268],[459,209],[414,128]],[[745,284],[849,197],[868,166],[878,131]]]},法:{s:[`M 270 687 Q 298 662 329 631 Q 344 616 362 617 Q 375 617 380 633 Q 386 649 376 684 Q 364 718 265 742 Q 247 746 240 743 Q 234 739 236 724 Q 240 711 270 687 Z`,`M 158 521 Q 201 464 236 447 Q 252 443 263 457 Q 270 470 268 488 Q 259 530 173 562 Q 157 568 146 565 Q 139 564 141 550 Q 142 537 158 521 Z`,`M 143 178 Q 130 175 132 157 Q 144 79 180 59 Q 187 52 198 54 Q 205 55 208 81 Q 215 130 328 395 Q 335 411 335 418 Q 334 428 325 422 Q 307 412 187 222 Q 174 200 143 178 Z`,`M 625 556 Q 787 595 795 601 Q 805 610 800 619 Q 791 632 760 639 Q 727 645 695 632 Q 662 620 628 609 L 572 593 Q 514 581 446 572 Q 406 565 435 547 Q 478 525 550 541 Q 560 544 573 545 L 625 556 Z`,`M 614 404 Q 620 483 625 556 L 628 609 Q 629 685 649 767 Q 653 779 632 794 Q 595 815 568 819 Q 550 823 542 814 Q 535 805 543 789 Q 567 755 567 732 Q 571 665 572 593 L 573 545 Q 573 475 570 397 C 569 367 612 374 614 404 Z`,`M 592 364 Q 724 391 894 392 Q 915 392 921 402 Q 925 414 909 426 Q 857 462 821 451 Q 745 432 614 404 L 570 397 Q 465 379 347 358 Q 328 355 343 339 Q 356 326 374 322 Q 395 318 410 323 Q 468 342 532 354 L 592 364 Z`,`M 722 179 Q 604 160 484 137 Q 474 136 472 138 Q 471 142 477 149 Q 580 285 620 319 Q 636 335 626 346 Q 617 358 592 364 C 564 374 530 384 532 354 Q 532 350 533 344 Q 537 322 519 284 Q 494 233 449 183 Q 424 152 372 125 Q 341 112 341 100 Q 340 81 352 58 Q 364 36 378 30 Q 387 26 399 33 Q 498 97 724 154 Q 730 155 736 157 C 765 164 752 184 722 179 Z`,`M 736 157 Q 763 111 793 55 Q 803 30 819 22 Q 826 18 838 26 Q 854 36 853 85 Q 853 145 696 268 Q 687 275 682 264 Q 678 251 686 237 Q 704 210 722 179 L 736 157 Z`],m:[[[246,735],[337,675],[361,636]],[[153,554],[223,498],[243,471]],[[193,64],[180,108],[180,149],[207,189],[328,415]],[[437,561],[468,555],[521,559],[634,582],[730,612],[788,613]],[[554,804],[595,772],[605,751],[594,429],[576,405]],[[346,348],[400,344],[509,369],[823,421],[859,421],[909,407]],[[611,335],[591,333],[570,322],[509,223],[445,141],[435,107],[469,105],[702,163],[729,160]],[[692,257],[804,113],[821,75],[825,39]]]},活:{s:[`M 259 704 Q 287 679 317 650 Q 333 635 350 637 Q 363 637 368 653 Q 374 669 363 703 Q 356 725 323 739 Q 244 769 228 759 Q 222 755 224 740 Q 228 727 259 704 Z`,`M 135 520 Q 180 463 215 446 Q 231 442 242 457 Q 249 470 248 490 Q 235 538 152 562 L 151 563 Q 132 569 122 565 Q 115 564 117 550 Q 118 537 135 520 Z`,`M 149 150 Q 136 146 139 128 Q 151 53 188 31 Q 195 24 206 27 Q 215 28 215 55 Q 224 112 321 355 Q 328 371 327 378 Q 326 388 317 381 Q 307 374 294 357 Q 239 269 189 191 Q 176 172 149 150 Z`,`M 609 651 Q 693 696 738 702 Q 766 706 758 731 Q 748 755 721 779 Q 697 801 682 802 Q 666 803 668 787 Q 665 748 563 682 Q 509 646 451 608 Q 435 592 456 590 Q 519 612 565 631 L 609 651 Z`,`M 625 442 Q 722 455 869 458 Q 933 458 940 468 Q 944 480 928 494 Q 874 530 838 522 Q 760 504 631 480 L 575 472 Q 458 456 324 434 Q 303 433 319 415 Q 334 402 351 397 Q 373 391 389 397 Q 474 422 572 434 L 625 442 Z`,`M 599 293 Q 612 369 625 442 L 631 480 Q 643 561 662 602 Q 666 612 648 630 Q 626 645 609 651 C 581 663 551 658 565 631 Q 581 603 581 582 Q 580 530 575 472 L 572 434 Q 565 364 556 286 C 553 256 594 263 599 293 Z`,`M 471 276 Q 459 280 434 285 Q 421 289 417 283 Q 410 276 419 259 Q 450 189 468 77 Q 471 43 490 21 Q 509 -4 516 14 Q 520 30 520 55 L 515 94 Q 497 209 494 242 C 491 270 491 270 471 276 Z`,`M 778 115 Q 814 221 851 248 Q 870 267 854 287 Q 836 303 781 331 Q 762 340 738 331 Q 674 307 612 296 Q 605 295 599 293 L 556 286 Q 513 282 471 276 C 441 272 464 238 494 242 Q 518 245 713 279 Q 738 285 748 274 Q 758 264 756 241 Q 743 178 726 127 C 717 98 768 87 778 115 Z`,`M 520 55 Q 527 55 537 56 Q 616 71 789 78 Q 801 79 803 89 Q 803 96 778 115 C 758 131 756 130 726 127 Q 722 127 717 126 Q 605 104 515 94 C 485 91 490 54 520 55 Z`],m:[[[234,751],[322,697],[349,656]],[[130,554],[206,495],[221,469]],[[200,39],[188,70],[186,122],[320,374]],[[679,791],[689,777],[697,739],[593,671],[453,599]],[[321,425],[378,418],[526,447],[848,491],[932,474]],[[574,627],[605,617],[619,598],[582,319],[562,293]],[[426,275],[453,251],[463,232],[504,20]],[[479,273],[514,263],[646,283],[724,303],[765,302],[802,266],[761,147],[734,132]],[[524,62],[537,77],[713,100],[767,98],[795,89]]]},物:{s:[`M 219 521 Q 238 561 259 593 Q 268 606 252 620 Q 206 648 182 643 Q 172 639 175 625 Q 193 549 120 440 Q 113 437 88 396 Q 81 380 96 386 Q 150 402 207 499 L 219 521 Z`,`M 364 511 Q 455 541 457 541 Q 464 548 460 557 Q 453 567 423 573 Q 395 576 366 562 L 325 546 Q 312 543 301 539 Q 264 529 219 521 C 189 516 179 509 207 499 Q 255 480 314 498 Q 318 499 323 500 L 364 511 Z`,`M 316 319 Q 310 178 288 105 Q 275 63 301 6 Q 307 -12 315 -15 Q 321 -21 328 -13 Q 335 -9 346 11 Q 356 36 355 66 Q 355 103 360 349 L 361 381 Q 361 442 364 511 L 366 562 Q 366 685 389 762 Q 404 787 374 807 Q 359 819 334 833 Q 312 851 291 835 Q 287 831 292 815 Q 325 767 325 686 Q 325 617 325 546 L 323 500 Q 320 431 317 358 L 316 319 Z`,`M 317 358 Q 223 312 142 266 Q 106 248 82 242 Q 69 238 67 229 Q 66 219 79 205 Q 98 189 121 179 Q 137 175 148 186 Q 217 250 316 319 L 360 349 Q 372 359 386 367 Q 405 377 416 392 Q 423 405 412 405 Q 399 405 361 381 L 317 358 Z`,`M 530 519 Q 590 610 626 683 Q 642 720 657 739 Q 664 751 659 763 Q 653 776 622 794 Q 594 809 575 807 Q 557 803 568 782 Q 581 760 576 739 Q 560 667 527 599 Q 496 533 451 459 Q 442 449 441 441 Q 440 431 452 434 Q 471 443 521 506 L 530 519 Z`,`M 727 518 Q 757 527 803 528 Q 815 528 820 523 Q 838 483 812 292 Q 794 184 757 116 Q 741 85 721 83 Q 706 80 629 110 Q 619 114 619 108 Q 618 104 629 94 Q 674 48 693 13 Q 703 -8 718 -7 Q 737 -10 757 10 Q 829 61 855 202 Q 874 298 889 443 Q 890 477 913 501 Q 926 514 926 522 Q 925 531 906 544 Q 879 565 844 577 Q 823 584 747 562 Q 738 561 728 557 Q 644 538 530 519 C 500 514 498 514 521 506 Q 530 497 567 495 L 605 498 Q 605 499 606 499 Q 649 506 690 512 L 727 518 Z`,`M 567 495 Q 567 494 569 489 Q 587 431 446 269 Q 440 265 440 259 Q 440 255 445 255 Q 515 273 603 413 Q 606 419 628 450 Q 634 459 627 471 Q 617 490 605 498 C 582 517 558 524 567 495 Z`,`M 690 512 Q 706 455 594 273 Q 581 254 568 236 Q 508 164 434 106 Q 427 102 424 97 Q 418 87 428 86 Q 474 86 570 171 Q 571 175 576 177 Q 651 258 734 421 Q 740 434 751 449 Q 764 459 761 473 Q 752 494 729 516 Q 728 517 727 518 C 706 539 687 542 690 512 Z`],m:[[[188,630],[216,595],[194,528],[134,429],[98,396]],[[216,501],[229,508],[300,516],[415,552],[454,548]],[[303,828],[329,806],[352,775],[338,285],[319,74],[320,-2]],[[80,226],[127,218],[409,397]],[[577,793],[595,781],[617,751],[606,718],[528,552],[490,491],[450,443]],[[529,510],[611,516],[799,552],[835,549],[868,516],[842,292],[824,198],[802,132],[777,82],[763,64],[727,40],[642,94],[640,102],[624,107]],[[573,494],[597,471],[599,457],[568,396],[493,299],[446,262]],[[697,510],[718,490],[724,470],[682,376],[626,279],[587,223],[533,164],[468,113],[432,94]]]},生:{s:[`M 324 495 Q 328 502 332 509 Q 357 558 382 599 Q 392 615 375 630 Q 318 663 296 657 Q 283 654 287 638 Q 308 536 204 397 Q 200 396 160 342 Q 153 324 169 330 Q 188 334 213 357 Q 273 409 311 471 L 324 495 Z`,`M 556 479 Q 748 518 754 521 Q 764 530 759 539 Q 752 552 721 561 Q 688 568 656 557 Q 607 544 558 529 L 500 516 Q 418 501 324 495 C 294 493 284 484 311 471 L 312 471 Q 351 447 432 459 Q 463 465 499 469 L 556 479 Z`,`M 549 276 Q 702 307 710 313 Q 720 322 715 331 Q 708 344 676 353 Q 649 359 551 329 L 495 315 Q 428 303 347 295 Q 308 291 336 271 Q 378 244 484 265 Q 488 266 495 267 L 549 276 Z`,`M 543 92 Q 546 186 549 276 L 551 329 Q 552 405 556 479 L 558 529 Q 567 718 580 760 Q 593 782 578 797 Q 538 828 506 838 Q 490 842 473 829 Q 467 820 474 808 Q 507 751 504 688 Q 503 604 500 516 L 499 469 Q 498 394 495 315 L 495 267 Q 492 179 492 86 C 492 56 542 62 543 92 Z`,`M 492 86 Q 330 70 144 51 Q 119 48 137 27 Q 173 -9 220 1 Q 520 73 900 54 Q 901 54 904 54 Q 929 53 935 63 Q 942 78 922 95 Q 856 144 785 129 Q 688 113 543 92 L 492 86 Z`],m:[[[299,644],[334,603],[309,529],[279,467],[247,420],[219,385],[171,341]],[[320,474],[402,478],[502,492],[690,536],[750,531]],[[338,285],[366,278],[417,279],[558,302],[664,328],[703,325]],[[486,820],[518,796],[535,776],[538,759],[518,115],[498,94]],[[141,39],[198,27],[411,58],[811,95],[886,85],[923,70]]]},的:{s:[`M 211 528 Q 337 718 364 741 Q 382 759 365 772 Q 346 785 315 791 Q 287 797 275 789 Q 263 783 272 772 Q 287 739 241 640 Q 217 586 190 527 Q 189 526 189 524 C 177 496 194 503 211 528 Z`,`M 185 523 Q 163 542 139 550 Q 132 553 127 548 Q 120 544 127 531 Q 169 441 158 244 Q 155 174 192 151 Q 207 145 211 172 L 213 206 Q 203 326 203 357 L 202 383 Q 202 443 204 493 C 205 507 205 507 185 523 Z`,`M 321 185 Q 333 164 353 130 Q 362 114 371 117 Q 384 120 391 144 Q 421 217 418 314 Q 419 375 420 444 Q 423 486 441 512 Q 454 530 444 541 Q 425 559 384 574 Q 368 583 340 571 Q 306 555 264 541 Q 240 535 211 528 L 189 524 Q 185 524 185 523 C 156 517 175 486 204 493 Q 210 494 215 495 Q 345 534 354 526 Q 387 475 357 239 Q 356 217 348 215 Q 344 214 330 218 C 300 221 306 211 321 185 Z`,`M 203 357 Q 234 351 318 369 Q 330 372 332 373 Q 339 380 335 387 Q 328 396 305 401 Q 284 404 231 387 Q 216 387 202 383 C 173 375 173 362 203 357 Z`,`M 211 172 Q 215 172 220 173 Q 254 180 321 185 C 351 187 354 201 330 218 Q 326 221 324 222 Q 323 223 315 225 Q 311 228 311 226 Q 304 229 213 206 C 184 199 181 170 211 172 Z`,`M 581 551 Q 650 656 680 712 Q 699 755 718 776 Q 727 788 721 803 Q 714 816 681 838 Q 650 856 629 854 Q 608 850 620 827 Q 648 779 565 619 Q 528 546 472 462 Q 462 450 461 443 Q 458 430 473 435 Q 500 441 570 536 L 581 551 Z`,`M 710 74 Q 694 73 609 110 Q 599 114 599 108 Q 598 104 609 94 Q 661 43 684 6 Q 697 -18 712 -16 Q 733 -17 752 4 Q 822 64 840 212 Q 853 312 859 467 Q 859 501 880 528 Q 893 541 892 550 Q 891 559 871 572 Q 843 591 808 601 Q 786 608 719 585 Q 716 585 714 584 Q 683 575 581 551 C 552 544 548 543 570 536 Q 597 518 654 533 Q 781 549 787 541 Q 791 528 794 487 Q 801 231 746 111 Q 730 77 710 74 Z`,`M 535 339 Q 560 311 587 277 Q 600 261 618 260 Q 630 259 637 273 Q 644 289 638 322 Q 631 358 536 391 Q 520 398 512 395 Q 506 391 506 377 Q 509 364 535 339 Z`],m:[[[278,780],[303,766],[314,753],[313,740],[225,565],[216,559],[212,543],[196,533]],[[135,540],[157,518],[174,485],[185,219],[196,166]],[[188,518],[225,512],[356,552],[381,543],[400,520],[391,288],[382,213],[365,182],[369,130]],[[208,364],[225,372],[291,383],[325,382]],[[215,177],[231,194],[292,202],[323,214]],[[630,839],[651,822],[672,790],[648,723],[613,651],[534,518],[470,444]],[[577,537],[775,572],[805,568],[834,541],[827,499],[816,261],[801,171],[772,87],[753,58],[719,32],[621,94],[619,102],[604,107]],[[517,386],[594,325],[619,279]]]},码:{s:[`M 259 618 Q 415 666 417 667 Q 426 676 420 684 Q 413 696 382 701 Q 357 704 268 670 Q 195 649 155 643 Q 118 634 146 619 Q 179 604 217 607 L 259 618 Z`,`M 234 416 Q 259 471 292 550 Q 305 589 306 590 Q 294 614 259 618 C 230 624 208 628 217 607 Q 226 598 225 559 Q 216 496 195 444 Q 191 432 185 419 L 169 384 Q 126 303 31 179 Q 24 173 35 172 Q 95 193 183 322 Q 183 325 186 327 L 234 416 Z`,`M 185 419 Q 182 420 178 421 Q 166 425 163 420 Q 156 414 164 399 Q 165 392 169 384 L 186 327 Q 196 284 203 229 Q 204 198 221 176 Q 237 154 243 169 Q 250 187 247 218 L 243 254 Q 230 357 228 384 L 185 419 Z`,`M 377 286 Q 392 367 414 393 Q 436 420 412 433 Q 393 443 365 459 Q 344 471 305 442 Q 298 439 234 416 C 196 402 200 374 228 384 Q 252 393 310 406 Q 332 412 337 403 Q 346 397 339 360 Q 333 326 326 283 C 321 253 371 257 377 286 Z`,`M 247 218 Q 296 234 396 252 Q 406 255 406 264 Q 406 271 377 286 C 360 295 354 293 326 283 Q 280 267 243 254 C 215 244 218 209 247 218 Z`,`M 711 408 Q 735 444 754 613 Q 766 668 801 703 Q 819 722 801 736 Q 780 752 726 775 Q 708 784 654 764 Q 636 764 556 738 Q 513 725 486 720 Q 468 719 466 713 Q 462 707 481 697 Q 517 681 539 689 Q 579 705 674 723 Q 690 726 698 723 Q 714 714 709 666 Q 688 482 675 445 Q 666 418 680 403 C 693 376 698 381 711 408 Z`,`M 680 403 Q 640 399 581 384 Q 556 380 555 401 Q 564 566 575 593 Q 582 609 574 622 Q 556 641 529 652 Q 510 659 501 650 Q 494 646 503 633 Q 515 606 508 470 Q 508 416 495 371 Q 489 349 505 334 Q 526 316 547 332 Q 598 368 756 379 Q 789 380 802 367 Q 815 354 799 310 Q 792 243 781 173 Q 774 119 750 84 Q 741 71 715 71 Q 678 80 646 86 Q 630 90 631 83 Q 631 77 640 69 Q 701 17 725 -19 Q 735 -40 753 -29 Q 817 5 829 79 Q 848 176 860 282 Q 867 321 887 354 Q 900 370 888 384 Q 870 406 831 428 Q 809 441 779 427 Q 746 414 714 409 Q 713 409 711 408 L 680 403 Z`,`M 567 196 Q 673 217 745 213 Q 764 213 769 221 Q 775 233 763 241 Q 736 260 698 273 Q 686 277 666 268 Q 431 211 356 203 Q 344 202 345 192 Q 345 182 362 172 Q 377 163 404 156 Q 413 155 427 162 Q 451 177 567 196 Z`],m:[[[147,632],[209,629],[364,676],[400,680],[413,675]],[[224,607],[262,579],[262,572],[245,508],[211,420],[149,307],[77,215],[39,185],[38,178]],[[171,412],[202,370],[233,175]],[[229,394],[250,408],[342,433],[378,408],[356,309],[332,291]],[[251,224],[263,242],[325,260],[372,267],[396,262]],[[473,711],[529,708],[593,729],[689,750],[714,748],[747,721],[752,714],[729,625],[706,463],[686,414]],[[509,642],[528,628],[543,601],[528,400],[531,366],[560,364],[651,384],[796,403],[821,395],[847,367],[830,296],[807,137],[781,57],[751,28],[705,45],[639,82]],[[357,191],[407,183],[483,204],[688,243],[758,228]]]},磨:{s:[`M 495 828 Q 520 810 546 789 Q 561 779 575 781 Q 585 782 589 796 Q 592 811 580 838 Q 573 854 544 864 Q 475 879 464 871 Q 460 867 462 855 Q 466 845 495 828 Z`,`M 321 680 Q 348 671 384 678 Q 762 738 777 750 Q 786 757 782 765 Q 776 777 750 784 Q 720 793 638 766 Q 479 726 310 713 C 280 711 292 687 321 680 Z`,`M 310 713 Q 294 726 271 735 Q 252 745 238 740 Q 226 733 233 719 Q 252 692 253 632 Q 252 614 251 594 Q 245 411 201 285 Q 161 171 82 47 Q 78 40 76 34 Q 73 24 84 26 Q 114 32 188 146 Q 207 179 226 218 Q 289 368 309 606 Q 312 672 321 680 C 328 701 328 701 310 713 Z`,`M 469 538 Q 490 544 512 548 Q 536 552 539 556 Q 545 562 542 568 Q 538 575 517 581 Q 496 585 475 577 Q 474 577 473 576 L 434 564 Q 374 552 349 550 Q 324 546 342 534 Q 370 518 410 527 Q 411 528 413 527 L 469 538 Z`,`M 434 485 Q 433 418 428 392 Q 428 388 439 352 Q 446 340 458 347 Q 464 353 466 408 Q 466 502 469 538 C 471 561 471 561 473 576 Q 473 577 474 577 Q 474 598 488 625 Q 492 632 484 642 Q 466 655 445 665 Q 432 671 422 667 Q 412 663 416 652 Q 432 625 434 564 L 434 485 Z`,`M 413 527 Q 389 464 302 383 Q 293 374 300 373 Q 312 369 353 395 Q 392 425 434 485 C 471 538 424 555 413 527 Z`,`M 483 485 Q 514 442 527 439 Q 536 438 541 449 Q 542 458 538 471 Q 523 496 488 502 Q 482 503 481 496 Q 480 492 483 485 Z`,`M 706 567 Q 739 577 775 586 Q 800 593 804 597 Q 811 604 807 611 Q 800 620 777 624 Q 755 627 706 607 L 668 594 Q 631 585 593 579 Q 565 572 586 560 Q 607 548 645 551 L 706 567 Z`,`M 706 607 Q 706 629 720 657 Q 724 664 716 675 Q 698 688 677 696 Q 664 703 654 698 Q 644 694 648 684 Q 667 654 668 594 L 669 512 Q 669 437 663 407 Q 662 397 675 368 Q 682 356 694 363 Q 703 372 700 447 Q 697 495 700 540 L 706 607 Z`,`M 645 551 Q 630 497 561 419 Q 554 409 560 409 Q 573 408 607 433 Q 632 454 667 508 Q 668 511 669 512 C 699 568 655 584 645 551 Z`,`M 700 540 Q 743 477 795 426 Q 807 414 818 415 Q 846 424 871 431 Q 881 434 881 437 Q 882 440 868 447 Q 769 492 706 567 C 686 590 679 570 700 540 Z`,`M 457 257 Q 718 302 726 309 Q 735 316 730 324 Q 724 336 696 344 Q 669 351 566 321 Q 422 296 366 291 Q 332 287 355 270 Q 383 251 421 253 L 457 257 Z`,`M 435 166 Q 466 206 478 213 Q 484 217 484 225 Q 480 247 457 257 C 431 272 423 276 421 253 Q 421 199 327 104 Q 318 98 310 90 Q 279 62 202 9 Q 195 6 203 3 Q 258 3 362 90 Q 363 93 367 95 Q 383 110 404 132 L 435 166 Z`,`M 451 160 Q 447 163 435 166 C 406 174 393 160 404 132 Q 423 86 439 15 Q 442 -10 457 -26 Q 473 -45 478 -31 Q 482 -21 480 -2 L 475 30 Q 462 103 457 130 C 452 160 452 160 451 160 Z`,`M 732 58 Q 760 124 789 139 Q 805 155 792 174 Q 717 235 664 206 Q 580 179 451 160 C 421 156 427 126 457 130 Q 469 130 667 167 Q 689 173 698 163 Q 705 156 702 140 Q 692 98 680 63 C 671 35 720 31 732 58 Z`,`M 480 -2 Q 490 -3 503 -2 Q 579 13 747 22 Q 757 23 759 32 Q 759 39 732 58 C 715 70 709 69 680 63 Q 565 39 475 30 C 445 27 450 0 480 -2 Z`],m:[[[469,865],[540,833],[572,798]],[[318,710],[327,700],[345,695],[396,698],[553,724],[690,756],[735,763],[770,761]],[[244,727],[268,708],[283,686],[273,509],[249,365],[216,256],[173,162],[140,106],[85,35]],[[344,543],[400,540],[498,564],[532,564]],[[425,657],[456,626],[447,393],[451,354]],[[430,523],[421,517],[406,473],[377,437],[339,398],[304,377]],[[490,492],[513,474],[528,451]],[[588,570],[648,570],[753,602],[797,606]],[[662,686],[689,658],[682,482],[687,370]],[[664,550],[655,541],[648,510],[623,472],[593,436],[563,414]],[[706,559],[733,518],[808,449],[875,436]],[[358,282],[379,275],[425,275],[545,293],[666,320],[720,319]],[[428,248],[447,226],[425,188],[386,140],[344,95],[298,58],[226,14],[211,14],[208,7]],[[437,154],[434,121],[468,-26]],[[458,138],[482,150],[600,169],[688,192],[706,189],[726,179],[744,158],[715,86],[687,67]],[[483,26],[496,15],[684,41],[724,40],[750,31]]]},给:{s:[`M 295 489 Q 291 490 285 489 Q 240 489 203 489 Q 170 488 187 508 Q 259 625 328 710 Q 343 728 340 736 Q 339 751 298 784 Q 282 797 263 795 Q 251 791 257 776 Q 278 724 162 539 Q 144 518 120 497 Q 101 482 102 470 Q 106 451 121 431 Q 131 421 145 427 Q 167 440 241 459 Q 263 462 279 466 C 308 472 325 489 295 489 Z`,`M 279 466 Q 182 334 159 322 Q 146 312 148 298 Q 149 285 177 265 Q 187 253 203 266 Q 263 311 357 346 Q 376 352 379 361 Q 382 371 361 367 Q 310 357 248 339 Q 221 329 238 351 Q 278 406 372 519 Q 400 558 427 579 Q 439 589 433 600 Q 423 619 388 639 Q 372 649 361 646 Q 351 642 353 626 Q 356 581 295 489 L 279 466 Z`,`M 106 149 Q 93 145 92 134 Q 92 119 103 111 Q 131 98 171 82 Q 183 81 195 92 Q 216 116 364 217 Q 383 230 397 245 Q 410 255 409 266 Q 400 272 301 225 Q 139 153 106 149 Z`,`M 631 664 Q 649 713 668 737 Q 677 749 669 763 Q 663 775 630 794 Q 599 809 580 805 Q 561 801 573 779 Q 591 751 584 723 Q 562 632 522 543 Q 483 458 426 361 Q 417 348 416 342 Q 415 330 428 335 Q 480 356 593 578 Q 605 605 619 634 L 631 664 Z`,`M 619 634 Q 620 633 622 631 Q 701 514 806 392 Q 825 371 855 373 Q 960 376 993 382 Q 1003 383 1004 389 Q 1005 393 991 401 Q 835 464 787 511 Q 763 532 631 664 C 610 685 601 658 619 634 Z`,`M 507 393 Q 473 384 498 370 Q 544 349 593 366 Q 645 379 700 394 Q 725 401 729 405 Q 736 412 732 421 Q 725 431 695 437 Q 667 441 638 427 Q 610 417 580 407 Q 546 398 507 393 Z`,`M 497 270 Q 485 276 456 281 Q 444 284 441 279 Q 434 273 443 257 Q 474 190 490 79 Q 494 46 512 24 Q 530 2 535 17 Q 541 35 538 66 L 532 102 Q 514 207 511 239 C 508 266 508 266 497 270 Z`,`M 754 137 Q 782 227 816 249 Q 834 268 818 287 Q 743 350 686 317 Q 590 284 497 270 C 467 265 481 234 511 239 Q 521 240 691 277 Q 710 281 719 274 Q 729 264 726 242 Q 714 187 700 141 C 691 112 745 108 754 137 Z`,`M 538 66 Q 550 65 562 67 Q 628 83 771 97 Q 783 98 784 109 Q 784 118 754 137 C 734 150 729 149 700 141 Q 697 141 696 140 Q 605 115 532 102 C 502 97 508 67 538 66 Z`],m:[[[267,783],[282,768],[297,733],[220,595],[155,494],[150,472],[172,467],[227,471],[290,484]],[[367,633],[386,592],[325,493],[220,359],[213,324],[248,318],[371,361]],[[109,132],[171,126],[406,261]],[[582,790],[602,779],[626,748],[617,714],[566,577],[525,495],[465,393],[425,343]],[[640,655],[638,633],[760,493],[833,426],[865,413],[997,388]],[[500,382],[564,381],[666,411],[721,415]],[[450,271],[476,248],[484,232],[524,23]],[[505,267],[528,258],[712,302],[741,296],[770,268],[735,165],[707,146]],[[540,97],[562,87],[694,114],[752,116],[774,108]]]},肉:{s:[`M 274 630 Q 250 649 225 657 Q 215 658 208 650 Q 204 644 212 632 Q 263 488 214 215 Q 207 181 195 146 Q 185 118 190 97 Q 199 60 211 45 Q 224 30 234 45 Q 271 84 272 232 Q 278 502 290 586 C 294 616 294 616 274 630 Z`,`M 525 629 Q 705 662 724 642 Q 737 635 743 572 Q 759 362 749 124 Q 748 90 735 79 Q 722 69 650 82 Q 632 85 634 75 Q 635 68 649 61 Q 713 16 747 -19 Q 769 -38 783 -36 Q 796 -32 807 -3 Q 823 45 821 114 Q 802 436 803 555 Q 802 597 815 622 Q 827 644 816 657 Q 804 673 754 698 Q 733 708 713 703 Q 655 685 531 661 L 479 653 Q 377 640 274 630 C 244 627 260 581 290 586 Q 297 586 307 588 Q 383 606 473 620 L 525 629 Z`,`M 506 564 Q 509 571 525 629 L 531 661 Q 541 748 556 786 Q 562 796 554 805 Q 538 821 503 837 Q 484 847 467 842 Q 448 835 463 818 Q 488 790 487 760 Q 487 697 479 653 L 473 620 Q 448 509 344 435 Q 332 429 330 426 Q 326 420 341 419 Q 368 415 433 459 Q 472 486 498 542 L 506 564 Z`,`M 498 542 Q 552 505 619 449 Q 632 436 645 434 Q 652 434 656 442 Q 665 454 650 485 Q 635 524 506 564 C 477 573 473 559 498 542 Z`,`M 493 339 Q 514 367 533 390 Q 543 400 532 414 Q 495 447 474 445 Q 464 444 464 431 Q 467 344 369 250 Q 357 243 322 207 Q 313 194 327 197 Q 343 198 366 213 Q 436 259 479 320 L 493 339 Z`,`M 479 320 Q 539 275 612 208 Q 639 178 653 198 Q 662 211 648 246 Q 633 297 493 339 C 464 348 455 338 479 320 Z`],m:[[[218,645],[243,621],[254,598],[260,525],[253,310],[239,177],[224,107],[223,50]],[[283,625],[309,611],[716,675],[737,672],[772,642],[785,189],[781,75],[764,36],[729,42],[642,75]],[[469,829],[489,820],[519,788],[509,674],[487,580],[473,545],[434,488],[385,447],[336,423]],[[508,545],[516,548],[552,529],[613,489],[634,468],[643,448]],[[475,433],[495,396],[458,326],[423,280],[379,238],[331,205]],[[488,321],[501,324],[592,266],[620,240],[639,206]]]},货:{s:[`M 305 693 Q 359 754 382 769 Q 392 776 390 789 Q 389 801 367 825 Q 348 844 331 848 Q 315 849 318 829 Q 324 804 312 787 Q 251 687 110 565 Q 100 558 97 553 Q 93 544 105 544 Q 141 544 279 667 L 305 693 Z`,`M 279 667 Q 295 628 273 524 Q 263 485 292 449 Q 292 448 294 446 Q 307 433 317 454 Q 329 487 328 524 Q 331 612 335 632 Q 341 656 305 693 C 284 715 269 695 279 667 Z`,`M 514 655 Q 478 637 434 615 Q 427 609 440 606 Q 479 613 517 627 L 558 643 Q 657 692 722 739 Q 738 752 761 762 Q 773 768 771 776 Q 768 783 752 793 Q 715 812 694 810 Q 685 810 685 799 Q 678 757 556 679 L 514 655 Z`,`M 517 627 Q 517 593 554 565 Q 603 528 784 538 Q 865 544 896 562 Q 924 577 911 605 Q 895 642 882 707 Q 881 722 873 726 Q 866 730 863 712 Q 850 633 838 618 Q 808 585 689 581 Q 622 581 594 591 Q 561 607 558 643 L 556 679 Q 556 737 574 780 Q 584 808 568 823 Q 522 857 508 853 Q 495 849 501 832 Q 519 798 515 748 Q 514 690 514 655 L 517 627 Z`,`M 399 467 Q 383 483 351 492 Q 342 493 337 486 Q 334 482 341 472 Q 377 390 349 236 Q 337 206 343 180 Q 352 150 362 139 Q 372 127 381 140 Q 402 170 403 323 Q 403 407 405 437 C 406 461 406 461 399 467 Z`,`M 615 215 Q 608 193 622 170 Q 637 142 646 142 Q 661 143 676 177 Q 691 204 689 224 Q 679 288 680 386 Q 679 414 695 440 Q 705 456 698 466 Q 670 491 622 511 Q 606 517 583 508 Q 504 477 399 467 C 369 464 375 433 405 437 Q 493 449 583 462 Q 595 462 601 457 Q 610 439 615 391 Q 622 244 615 215 Z`,`M 480 330 Q 480 134 401 61 Q 386 49 369 36 Q 332 11 250 -21 Q 238 -24 235 -27 Q 229 -31 243 -36 Q 315 -42 422 17 Q 441 30 456 46 Q 516 113 533 299 Q 534 326 547 356 Q 553 366 545 374 Q 529 390 496 404 Q 477 414 461 409 Q 442 403 457 386 Q 482 358 480 330 Z`,`M 564 97 Q 616 45 679 -32 Q 694 -53 709 -57 Q 716 -58 725 -50 Q 738 -37 728 7 Q 716 65 578 122 Q 571 125 566 127 Q 557 133 555 121 Q 554 108 564 97 Z`],m:[[[329,835],[345,813],[351,790],[331,762],[256,674],[206,626],[133,567],[104,551]],[[307,682],[304,661],[310,623],[299,512],[304,454]],[[761,774],[712,774],[657,723],[604,687],[506,635],[443,615]],[[512,841],[546,795],[535,704],[539,623],[552,596],[582,573],[612,564],[707,558],[809,568],[851,582],[872,596],[872,719]],[[347,481],[376,449],[382,401],[383,311],[368,190],[371,144]],[[408,461],[417,454],[440,456],[606,486],[640,461],[650,448],[653,219],[647,153]],[[462,397],[482,388],[511,358],[497,213],[468,112],[440,66],[387,22],[312,-13],[240,-30]],[[565,116],[669,34],[695,2],[710,-41]]]},赛:{s:[`M 473 832 Q 501 816 531 793 Q 544 784 557 786 Q 567 787 569 800 Q 570 813 560 838 Q 553 854 523 864 Q 454 879 444 871 Q 440 867 443 856 Q 447 847 473 832 Z`,`M 283 729 Q 274 745 267 752 Q 249 765 247 741 Q 253 711 198 654 Q 174 633 199 575 Q 212 550 232 575 Q 248 597 260 629 Q 287 696 288 697 C 294 710 294 710 283 729 Z`,`M 288 697 Q 307 687 330 693 Q 466 733 690 752 Q 724 755 738 752 Q 754 742 752 733 Q 753 729 748 716 Q 718 649 725 645 Q 732 641 747 653 Q 796 690 838 704 Q 872 716 872 724 Q 871 734 803 782 Q 779 798 714 786 Q 621 776 385 741 Q 333 734 283 729 C 253 726 259 706 288 697 Z`,`M 599 625 Q 606 628 616 629 Q 662 639 670 645 Q 677 652 674 658 Q 668 668 645 675 Q 627 679 613 675 L 555 658 Q 519 649 484 641 Q 471 640 461 636 L 410 628 Q 377 625 344 622 Q 314 618 335 603 Q 368 582 413 592 Q 414 593 416 592 L 458 600 Q 504 610 554 617 L 599 625 Z`,`M 585 542 Q 628 551 672 556 Q 691 559 685 570 Q 676 582 655 587 Q 625 591 591 580 L 551 571 Q 502 562 456 551 L 420 543 Q 368 536 322 526 Q 309 523 325 511 Q 341 498 377 505 Q 398 509 422 513 L 456 519 Q 502 529 548 535 L 585 542 Z`,`M 461 636 Q 462 652 453 662 Q 435 677 414 684 Q 404 688 396 684 Q 390 680 395 667 Q 404 648 410 628 L 416 592 Q 417 574 420 543 L 422 513 Q 422 494 424 471 C 426 441 458 446 457 476 Q 456 500 456 519 L 456 551 Q 456 588 458 600 L 461 636 Z`,`M 576 494 Q 580 519 585 542 L 591 580 Q 594 604 599 625 L 613 675 Q 614 681 617 684 Q 620 693 606 705 Q 582 721 564 726 Q 552 730 546 724 Q 539 720 545 707 Q 554 692 555 658 L 554 617 Q 553 595 551 571 L 548 535 Q 545 513 543 489 C 540 459 571 464 576 494 Z`,`M 396 436 Q 477 454 606 460 L 639 462 Q 694 466 763 467 Q 826 464 835 475 Q 839 485 825 499 Q 771 539 703 518 Q 648 509 576 494 L 543 489 Q 518 486 496 482 Q 475 481 457 476 L 424 471 Q 315 458 195 441 Q 176 438 190 423 Q 203 410 220 405 Q 239 401 255 405 Q 303 418 356 429 L 396 436 Z`,`M 381 365 Q 402 387 415 397 Q 425 407 423 414 Q 422 426 401 434 Q 398 435 396 436 C 368 448 364 449 356 429 Q 325 339 113 202 Q 94 192 117 192 Q 208 198 358 342 L 381 365 Z`,`M 606 460 Q 780 271 790 264 Q 838 239 972 263 Q 991 264 992 270 Q 993 277 979 282 Q 936 298 883 314 Q 760 356 641 461 Q 640 462 639 462 C 616 481 586 482 606 460 Z`,`M 406 350 Q 394 359 381 365 C 354 378 347 370 358 342 Q 377 302 354 188 Q 338 137 367 107 Q 376 95 385 107 Q 403 128 410 243 Q 411 304 415 323 C 418 342 418 342 406 350 Z`,`M 607 177 Q 600 155 613 136 Q 626 109 634 110 Q 647 111 662 141 Q 675 165 674 184 Q 662 295 682 326 Q 692 341 684 350 Q 659 372 616 391 Q 601 397 580 389 Q 501 355 406 350 C 376 348 385 319 415 323 Q 418 323 509 338 Q 582 354 597 343 Q 604 331 607 298 Q 611 196 607 177 Z`,`M 477 216 Q 480 117 442 65 Q 405 11 273 -38 Q 261 -41 258 -43 Q 254 -47 267 -52 Q 336 -61 434 -3 Q 447 7 458 18 Q 509 75 529 202 Q 530 218 540 238 Q 544 248 538 255 Q 523 270 493 284 Q 475 294 461 289 Q 443 285 456 268 Q 478 241 477 216 Z`,`M 570 74 Q 612 29 661 -35 Q 674 -56 689 -61 Q 696 -62 705 -54 Q 718 -42 709 0 Q 703 40 638 72 Q 596 94 574 103 Q 565 109 563 97 Q 562 84 570 74 Z`],m:[[[450,863],[521,835],[555,800]],[[258,745],[265,727],[263,699],[222,628],[214,578]],[[291,725],[310,711],[461,740],[745,771],[780,756],[796,734],[730,649]],[[337,614],[360,607],[402,608],[628,655],[663,654]],[[330,520],[367,518],[626,569],[676,566]],[[402,677],[434,641],[440,498],[428,479]],[[554,715],[574,698],[583,677],[563,515],[558,503],[547,497]],[[193,432],[238,425],[490,467],[732,496],[781,493],[827,480]],[[407,412],[377,403],[335,350],[233,261],[161,216],[121,200]],[[623,450],[639,446],[643,436],[682,401],[813,298],[867,284],[986,271]],[[384,355],[390,301],[387,232],[374,151],[376,111]],[[414,345],[424,338],[468,341],[593,369],[614,364],[628,350],[641,333],[642,193],[635,120]],[[461,278],[480,269],[506,240],[496,144],[483,100],[460,53],[416,9],[383,-10],[299,-42],[274,-47],[267,-43]],[[573,92],[665,15],[683,-14],[690,-46]]]},身:{s:[`M 404 683 Q 506 786 545 808 Q 564 821 552 837 Q 536 852 509 862 Q 484 872 472 868 Q 460 864 466 852 Q 472 831 412 730 Q 399 711 385 687 C 370 661 383 662 404 683 Z`,`M 385 687 Q 366 703 349 712 Q 337 716 328 711 Q 319 707 322 696 Q 338 666 343 581 Q 343 509 346 331 C 347 301 390 308 391 338 Q 392 387 393 431 L 393 457 Q 394 497 395 535 L 396 561 Q 396 624 399 652 C 401 674 401 674 385 687 Z`,`M 617 295 Q 614 64 598 38 Q 592 32 496 55 Q 474 61 476 51 Q 549 -3 591 -42 Q 604 -61 621 -67 Q 631 -71 640 -60 Q 677 -12 679 67 Q 672 185 671 342 L 670 406 Q 670 488 671 579 Q 670 640 684 667 Q 697 686 684 698 Q 662 717 623 733 Q 604 740 587 733 Q 514 694 404 683 C 374 679 347 645 399 652 Q 411 651 577 685 Q 598 691 603 680 Q 618 635 618 378 L 617 295 Z`,`M 395 535 Q 399 535 405 536 Q 492 552 555 561 Q 577 565 569 577 Q 559 590 535 594 Q 507 597 396 561 C 367 552 365 533 395 535 Z`,`M 393 431 Q 397 431 405 432 Q 492 448 555 457 Q 577 461 569 473 Q 559 486 535 490 Q 508 493 393 457 C 364 448 363 429 393 431 Z`,`M 346 331 Q 291 324 237 315 Q 209 311 163 317 Q 148 318 145 307 Q 141 294 149 283 Q 171 262 203 237 Q 213 233 227 239 Q 294 272 364 288 Q 472 313 579 338 Q 592 342 610 346 C 639 353 651 384 618 378 Q 512 359 391 338 L 346 331 Z`,`M 610 346 Q 432 186 153 45 Q 144 41 142 34 Q 141 28 146 27 Q 179 24 321 91 Q 334 100 348 106 Q 465 169 617 295 L 671 342 Q 711 379 746 414 Q 803 474 836 500 Q 848 510 844 528 Q 823 594 791 602 Q 775 608 774 584 Q 765 536 765 533 Q 743 490 670 406 L 610 346 Z`],m:[[[474,858],[485,851],[500,824],[406,697],[391,691]],[[332,701],[361,670],[369,624],[368,358],[352,342]],[[389,682],[409,668],[427,670],[512,685],[605,711],[631,695],[645,677],[644,113],[634,19],[618,-4],[603,-1],[486,49]],[[399,541],[434,559],[474,567],[525,576],[559,571]],[[399,438],[409,448],[483,465],[526,472],[559,467]],[[159,303],[216,275],[326,304],[604,360],[612,372]],[[786,589],[800,557],[804,525],[799,517],[703,406],[597,305],[413,168],[302,101],[149,33]]]},还:{s:[`M 635 632 Q 701 645 830 661 Q 842 660 852 674 Q 853 687 828 699 Q 789 723 707 698 Q 577 670 421 649 Q 388 645 413 625 Q 450 595 481 602 Q 532 612 591 624 L 635 632 Z`,`M 612 498 Q 631 528 653 564 Q 660 577 667 583 Q 674 589 672 598 Q 669 619 635 632 C 608 644 588 653 591 624 Q 598 594 573 536 L 555 497 Q 495 400 410 314 Q 386 292 357 263 Q 350 259 359 256 Q 419 266 521 373 Q 560 422 571 436 L 612 498 Z`,`M 571 436 Q 577 321 556 223 Q 544 172 578 133 Q 579 130 582 128 Q 598 112 610 138 Q 625 178 624 223 Q 620 409 624 451 Q 631 478 622 488 Q 616 494 612 498 L 573 536 Q 569 540 562 543 Q 552 544 549 538 Q 543 523 555 497 L 571 436 Z`,`M 690 414 Q 745 369 813 303 Q 829 284 845 281 Q 854 280 861 291 Q 871 304 857 347 Q 842 402 690 445 Q 680 449 679 437 Q 679 424 690 414 Z`,`M 253 732 Q 280 710 309 682 Q 324 669 340 670 Q 352 670 357 685 Q 361 700 351 731 Q 345 750 313 765 Q 238 790 224 783 Q 218 779 221 765 Q 225 755 253 732 Z`,`M 301 177 Q 316 189 324 207 Q 342 252 300 316 Q 258 358 325 445 Q 331 454 338 461 Q 360 480 340 495 Q 319 510 284 523 Q 265 535 228 506 Q 150 455 111 457 Q 104 458 102 453 Q 101 447 109 443 Q 149 425 236 463 Q 246 467 255 456 Q 274 437 256 412 Q 214 370 261 299 Q 288 245 283 215 Q 279 193 271 179 C 259 152 280 156 301 177 Z`,`M 271 179 Q 231 180 188 165 Q 152 150 98 145 Q 92 145 88 136 Q 85 129 94 119 Q 112 101 136 90 Q 148 84 166 99 Q 235 150 305 137 Q 371 124 504 65 Q 723 -35 812 -12 Q 813 -11 816 -11 Q 879 11 931 50 Q 955 65 931 65 Q 702 56 543 103 Q 468 124 377 158 Q 340 174 301 177 L 271 179 Z`],m:[[[415,638],[472,628],[772,683],[840,676]],[[599,620],[628,593],[608,544],[556,455],[471,349],[410,293],[363,261]],[[559,530],[596,464],[597,321],[588,198],[594,138]],[[690,433],[752,397],[814,351],[845,298]],[[229,776],[305,732],[339,688]],[[109,450],[147,449],[251,491],[267,491],[291,476],[294,453],[288,429],[260,368],[265,333],[295,280],[306,240],[295,193],[279,182]],[[101,132],[145,122],[240,157],[321,155],[587,60],[677,37],[757,25],[810,26],[892,45],[922,58]]]},进:{s:[`M 703 564 Q 716 568 733 570 Q 782 580 790 587 Q 800 594 795 604 Q 788 616 758 624 Q 730 631 703 621 L 659 607 Q 619 597 578 586 Q 568 585 557 581 L 510 574 Q 471 570 431 566 Q 394 560 419 542 Q 455 523 511 527 L 556 535 Q 607 545 661 556 L 703 564 Z`,`M 704 398 Q 866 404 871 409 Q 871 410 872 411 Q 876 421 861 435 Q 810 471 746 454 Q 725 450 704 444 L 661 436 Q 577 424 545 416 L 500 409 Q 445 403 387 393 Q 368 390 382 375 Q 395 362 413 358 Q 423 357 488 368 L 537 378 Q 597 393 661 395 L 704 398 Z`,`M 557 581 Q 557 620 559 658 Q 563 676 545 683 Q 502 702 490 698 Q 474 694 488 676 Q 506 649 510 574 L 511 527 Q 511 458 500 409 L 488 368 Q 487 367 487 364 Q 471 316 406 241 Q 394 228 391 222 Q 390 215 400 217 Q 436 221 485 283 Q 512 317 537 378 L 545 416 Q 551 455 556 535 L 557 581 Z`,`M 644 236 Q 635 200 659 147 Q 665 131 672 129 Q 678 123 684 130 Q 691 134 700 153 Q 707 175 707 202 Q 706 229 704 398 L 704 444 Q 703 499 703 564 L 703 621 Q 704 688 716 734 Q 723 747 721 760 Q 714 767 665 797 Q 644 812 626 797 Q 622 793 628 779 Q 653 742 656 704 Q 657 659 659 607 L 661 556 Q 661 498 661 436 L 661 395 Q 661 299 644 236 Z`,`M 259 720 Q 284 695 311 666 Q 324 650 342 650 Q 354 650 361 665 Q 367 681 358 714 Q 354 735 322 750 Q 249 781 232 775 Q 226 771 227 757 Q 231 744 259 720 Z`,`M 314 173 Q 335 200 325 246 Q 318 267 292 309 Q 270 348 304 405 Q 323 439 342 459 Q 363 478 344 493 Q 323 509 288 523 Q 266 536 248 518 Q 214 493 168 475 Q 107 450 87 453 Q 80 454 78 449 Q 77 443 85 439 Q 128 421 240 464 Q 249 468 258 457 Q 279 435 257 408 Q 206 357 252 295 Q 291 229 284 176 C 282 146 299 147 314 173 Z`,`M 284 176 Q 236 179 188 162 Q 149 147 91 141 Q 84 141 81 133 Q 78 126 87 116 Q 103 97 128 86 Q 140 79 158 94 Q 231 148 305 134 Q 371 121 504 65 Q 733 -37 817 -7 Q 878 15 931 54 Q 953 70 930 70 Q 708 61 560 98 Q 479 120 377 156 Q 346 169 314 173 L 284 176 Z`],m:[[[423,555],[501,549],[727,598],[784,598]],[[385,384],[435,379],[601,409],[785,431],[845,424],[869,411]],[[492,687],[512,676],[530,652],[534,527],[521,401],[502,346],[466,285],[431,246],[398,223]],[[637,791],[683,745],[684,361],[674,225],[677,142]],[[237,767],[319,710],[341,671]],[[85,446],[151,451],[258,491],[272,492],[296,475],[294,438],[259,366],[257,349],[265,314],[304,230],[304,193],[292,182]],[[92,129],[136,116],[226,152],[305,155],[379,135],[587,61],[676,39],[765,28],[824,33],[934,62]]]},造:{s:[`M 499 594 Q 500 601 532 664 Q 539 676 526 686 Q 486 711 465 703 Q 455 700 459 688 Q 477 616 418 525 Q 402 503 395 490 Q 391 477 403 482 Q 440 497 488 574 L 499 594 Z`,`M 663 588 Q 706 601 757 612 Q 797 624 804 630 Q 811 637 807 645 Q 800 655 773 661 Q 743 665 666 634 L 617 618 Q 560 605 499 594 C 469 589 460 586 488 574 Q 533 553 583 568 Q 599 574 618 577 L 663 588 Z`,`M 656 471 Q 660 532 663 588 L 666 634 Q 667 727 686 804 Q 689 814 670 829 Q 636 847 612 851 Q 596 854 588 846 Q 581 839 589 824 Q 611 793 612 771 Q 616 698 617 618 L 618 577 Q 618 522 616 463 C 615 433 654 441 656 471 Z`,`M 616 463 Q 505 442 374 417 Q 355 414 370 399 Q 398 374 436 384 Q 592 438 846 452 Q 864 453 883 454 Q 901 455 905 463 Q 909 475 893 486 Q 839 523 783 503 Q 731 490 656 471 L 616 463 Z`,`M 509 340 Q 497 344 473 348 Q 463 351 459 346 Q 453 340 461 325 Q 488 273 505 186 Q 509 159 524 143 Q 542 122 546 137 Q 550 149 549 166 L 545 199 Q 529 283 526 310 C 523 336 523 336 509 340 Z`,`M 758 225 Q 785 294 812 313 Q 828 331 815 348 Q 743 405 690 379 Q 609 352 509 340 C 479 336 496 305 526 310 Q 536 311 548 315 Q 711 345 720 337 Q 727 330 726 314 Q 719 268 708 230 C 700 201 747 197 758 225 Z`,`M 549 166 Q 558 165 571 167 Q 635 180 771 190 Q 781 191 783 200 Q 783 207 758 225 C 742 237 737 236 708 230 L 707 230 Q 616 208 545 199 C 515 195 519 167 549 166 Z`,`M 233 713 Q 261 689 293 661 Q 309 646 327 648 Q 339 649 344 664 Q 348 682 337 715 Q 325 746 225 767 Q 207 771 200 767 Q 194 763 197 748 Q 201 735 233 713 Z`,`M 305 172 Q 315 181 320 198 Q 329 240 287 311 Q 269 363 287 393 Q 302 429 337 466 Q 359 485 339 500 Q 318 516 283 529 Q 262 541 224 510 Q 134 450 87 453 Q 80 453 78 448 Q 77 444 85 439 Q 124 423 237 470 Q 244 474 253 466 Q 274 444 251 416 Q 203 371 246 298 Q 276 240 280 206 Q 281 185 278 174 C 274 144 287 148 305 172 Z`,`M 278 174 Q 229 177 180 158 Q 146 143 93 137 Q 86 136 83 128 Q 82 121 90 111 Q 108 93 132 83 Q 145 77 162 92 Q 228 146 297 133 Q 366 120 504 59 Q 733 -43 824 -20 Q 825 -19 828 -19 Q 891 3 943 42 Q 967 58 942 57 Q 707 48 524 101 Q 452 123 369 155 Q 338 168 305 172 L 278 174 Z`],m:[[[467,693],[496,665],[492,644],[457,557],[404,491]],[[497,575],[509,582],[529,580],[621,598],[750,636],[796,639]],[[599,837],[634,811],[646,790],[638,495],[621,470]],[[372,408],[425,404],[570,438],[811,480],[860,478],[894,468]],[[467,339],[489,322],[500,302],[536,142]],[[518,338],[527,330],[560,329],[713,363],[741,357],[768,330],[741,253],[715,235]],[[552,194],[563,184],[712,208],[750,208],[774,199]],[[207,759],[300,704],[324,668]],[[85,446],[121,445],[164,457],[247,497],[269,497],[294,480],[285,435],[256,383],[252,358],[261,317],[297,235],[300,198],[285,177]],[[94,126],[140,114],[232,152],[309,152],[587,54],[677,31],[759,18],[836,21],[934,49]]]},铺:{s:[`M 275 632 Q 347 750 361 764 Q 370 774 365 787 Q 361 799 335 820 Q 310 836 292 836 Q 274 835 282 814 Q 297 780 284 752 Q 214 586 46 389 Q 37 379 35 373 Q 31 363 45 365 Q 106 383 260 609 L 275 632 Z`,`M 260 609 Q 296 596 368 618 Q 401 628 436 640 Q 455 647 458 650 Q 465 659 460 666 Q 453 676 425 679 Q 404 680 329 648 Q 302 641 275 632 C 247 623 232 618 260 609 Z`,`M 301 472 Q 404 509 406 510 Q 413 519 408 526 Q 401 536 373 539 Q 345 540 319 526 Q 295 514 268 505 Q 240 495 204 487 Q 171 477 197 465 Q 222 456 255 458 L 301 472 Z`,`M 314 337 Q 413 370 418 374 Q 425 383 420 390 Q 413 400 385 404 Q 349 405 315 385 L 271 367 Q 172 340 153 335 Q 120 326 145 313 Q 185 295 235 313 Q 251 319 271 324 L 314 337 Z`,`M 271 324 Q 267 194 239 148 Q 203 99 244 62 Q 254 55 266 70 Q 279 97 404 210 Q 420 223 424 231 Q 427 240 419 239 Q 407 239 311 180 Q 305 176 303 182 Q 312 267 314 337 L 315 385 Q 315 415 320 438 Q 326 456 301 472 C 278 491 245 486 255 458 Q 270 419 271 367 L 271 324 Z`,`M 679 575 Q 686 576 889 595 Q 905 596 909 604 Q 913 614 898 624 Q 855 654 791 636 Q 743 624 679 608 L 630 598 Q 546 582 453 563 Q 437 560 449 547 Q 477 526 515 537 Q 567 555 630 566 L 679 575 Z`,`M 512 447 Q 493 466 459 464 Q 446 460 452 449 Q 504 344 458 164 Q 430 95 463 57 Q 470 44 480 49 Q 514 76 515 185 Q 518 366 522 411 C 524 438 524 438 512 447 Z`,`M 678 451 Q 717 461 760 468 Q 779 474 791 463 Q 801 459 804 415 Q 817 273 811 108 Q 811 84 802 78 Q 789 66 719 75 Q 703 76 706 67 Q 707 61 720 57 Q 784 21 818 -7 Q 837 -23 849 -21 Q 861 -18 869 8 Q 882 50 878 110 Q 851 411 868 445 Q 878 464 869 475 Q 859 488 816 509 Q 800 516 782 512 Q 746 499 678 480 L 630 469 Q 572 457 512 447 C 482 442 494 401 522 411 Q 528 417 630 440 L 678 451 Z`,`M 678 326 Q 747 347 753 349 Q 760 356 755 363 Q 748 372 725 376 Q 700 379 678 367 L 631 350 Q 606 343 576 339 Q 548 332 569 320 Q 590 310 630 312 L 678 326 Z`,`M 678 225 Q 703 232 731 237 Q 753 241 756 245 Q 763 252 759 259 Q 752 268 729 273 Q 705 276 678 266 L 629 251 Q 601 245 570 242 Q 540 236 562 224 Q 589 209 628 214 L 678 225 Z`,`M 628 214 Q 628 76 645 47 Q 658 34 666 52 Q 678 79 678 225 L 678 266 Q 678 294 678 326 L 678 367 Q 678 409 678 451 L 678 480 Q 678 532 679 575 L 679 608 Q 682 731 699 760 Q 705 775 687 788 Q 665 804 626 815 Q 610 819 598 807 Q 588 800 600 788 Q 627 766 629 735 Q 630 683 630 598 L 630 566 Q 630 523 630 469 L 630 440 L 631 350 L 630 312 Q 629 278 629 251 L 628 214 Z`,`M 781 728 Q 797 712 814 692 Q 827 679 842 680 Q 852 680 857 693 Q 861 706 854 735 Q 850 750 826 760 Q 766 779 756 775 Q 752 771 752 759 Q 756 749 781 728 Z`],m:[[[291,823],[315,802],[326,779],[264,654],[210,569],[127,458],[43,373]],[[267,613],[335,628],[417,657],[450,659]],[[198,477],[255,479],[345,513],[390,521],[402,517]],[[147,325],[194,324],[321,361],[356,377],[389,384],[412,382]],[[263,453],[291,437],[292,423],[292,302],[278,175],[283,149],[316,157],[418,233]],[[452,555],[504,553],[597,577],[806,614],[859,617],[899,608]],[[459,455],[489,432],[499,360],[496,242],[477,115],[475,60]],[[521,417],[537,435],[614,448],[625,455],[783,490],[814,481],[834,456],[846,121],[838,58],[830,42],[815,42],[714,69]],[[571,330],[620,328],[716,358],[748,357]],[[563,234],[619,230],[712,254],[749,254]],[[605,798],[627,793],[661,761],[654,625],[655,53]],[[760,769],[820,731],[841,696]]]},院:{s:[`M 226 671 Q 257 680 290 696 Q 303 705 313 697 Q 320 690 309 671 Q 290 631 273 589 Q 263 567 275 549 Q 330 476 318 458 Q 314 448 293 449 Q 269 450 243 448 Q 221 447 247 436 Q 295 417 339 390 Q 352 380 362 391 Q 374 401 378 423 Q 387 471 330 533 Q 324 540 318 545 Q 284 579 326 628 Q 360 682 382 697 Q 400 709 391 720 Q 378 736 344 754 Q 325 761 313 751 Q 274 717 208 697 C 179 688 197 662 226 671 Z`,`M 208 697 Q 186 716 157 724 Q 147 725 140 716 Q 136 710 145 699 Q 209 546 165 225 Q 138 95 139 92 Q 139 88 140 83 Q 150 46 163 33 Q 176 18 186 33 Q 216 75 218 267 Q 221 468 226 671 C 226 684 226 684 208 697 Z`,`M 569 772 Q 591 751 617 726 Q 632 713 648 714 Q 660 714 665 728 Q 669 744 660 775 Q 650 802 563 823 Q 547 826 540 823 Q 534 819 536 805 Q 540 795 569 772 Z`,`M 457 628 Q 445 655 427 668 Q 424 672 418 668 Q 414 665 412 654 Q 415 627 387 564 Q 377 548 378 531 Q 379 512 389 498 Q 396 486 402 494 Q 414 497 430 541 Q 446 584 454 598 Q 454 599 455 600 C 463 615 463 615 457 628 Z`,`M 455 600 Q 476 591 526 606 Q 595 637 724 656 Q 751 662 760 660 Q 776 650 774 641 Q 775 638 771 626 Q 752 560 757 557 Q 764 554 778 567 Q 824 604 863 620 Q 894 635 893 642 Q 892 651 822 693 Q 803 705 720 686 Q 617 667 457 628 C 428 621 426 606 455 600 Z`,`M 487 492 Q 453 485 478 470 Q 523 449 573 464 Q 621 476 670 487 Q 692 493 696 497 Q 705 504 700 513 Q 693 523 664 529 Q 634 533 606 521 Q 581 511 553 504 Q 523 497 487 492 Z`,`M 652 362 Q 665 366 775 380 Q 785 379 793 391 Q 794 401 772 412 Q 745 433 643 403 Q 523 376 480 370 Q 438 366 392 359 Q 365 355 386 339 Q 420 315 444 322 Q 517 338 609 354 L 652 362 Z`,`M 482 296 Q 483 200 392 118 Q 367 93 305 48 Q 298 42 303 39 Q 330 29 403 77 Q 470 116 527 222 Q 537 240 549 255 Q 556 264 553 273 Q 547 283 522 301 Q 503 314 494 312 Q 481 311 482 296 Z`,`M 968 94 Q 955 125 936 222 Q 936 238 929 242 Q 923 245 919 228 Q 897 125 880 93 Q 850 60 760 66 Q 726 67 698 80 Q 673 92 667 107 Q 645 161 676 321 Q 680 345 652 362 C 629 381 598 382 609 354 Q 622 341 621 279 Q 615 273 614 155 Q 614 59 669 33 Q 765 -9 889 20 Q 926 30 963 54 Q 981 69 968 94 Z`],m:[[[218,694],[240,691],[310,722],[331,724],[345,712],[336,678],[294,605],[286,569],[293,547],[340,484],[348,458],[346,439],[342,431],[318,428],[250,444]],[[151,711],[177,688],[193,658],[202,555],[198,321],[185,168],[172,91],[175,38]],[[546,815],[629,762],[648,732]],[[423,658],[433,624],[431,609],[406,548],[399,506]],[[462,607],[474,615],[650,658],[734,676],[773,676],[805,662],[817,646],[761,560]],[[480,482],[532,478],[643,506],[690,507]],[[387,350],[428,342],[713,395],[748,399],[783,392]],[[494,299],[514,265],[497,223],[456,153],[417,112],[367,73],[308,43]],[[616,354],[648,327],[635,194],[640,112],[656,77],[699,50],[752,38],[826,38],[874,49],[915,72],[925,83],[928,236]]]},零:{s:[`M 496 777 Q 674 807 677 807 Q 687 814 682 824 Q 676 837 647 846 Q 616 853 585 844 Q 537 831 486 823 Q 431 814 364 813 Q 327 809 352 790 Q 395 763 451 772 Q 454 773 458 772 L 496 777 Z`,`M 252 681 Q 242 700 232 708 Q 213 724 210 696 Q 213 669 196 639 Q 145 585 147 568 Q 147 544 163 511 Q 179 483 201 512 Q 235 581 259 651 C 263 662 263 662 252 681 Z`,`M 523 685 Q 698 715 741 705 Q 759 695 757 686 Q 758 683 753 671 Q 726 611 733 605 Q 740 601 756 612 Q 808 645 850 654 Q 884 664 884 672 Q 883 682 811 735 Q 789 753 716 741 Q 580 726 525 716 L 473 709 Q 424 705 367 695 Q 312 688 256 683 Q 253 683 252 681 C 222 676 230 660 259 651 Q 281 639 318 647 Q 405 672 475 679 L 523 685 Z`,`M 475 679 Q 478 646 469 565 Q 463 537 488 506 Q 498 496 506 506 Q 521 530 522 595 Q 522 640 523 685 L 525 716 Q 526 726 528 735 Q 534 756 515 767 Q 505 773 496 777 C 469 790 452 798 458 772 Q 458 768 460 763 Q 463 754 473 709 L 475 679 Z`,`M 329 583 Q 389 547 405 552 Q 417 555 417 572 Q 414 584 401 597 Q 382 615 325 607 Q 318 606 320 596 Q 321 589 329 583 Z`,`M 307 493 Q 376 454 394 457 Q 404 460 405 475 Q 404 485 391 498 Q 363 520 304 514 Q 297 513 299 504 Q 300 498 307 493 Z`,`M 604 615 Q 664 573 685 577 Q 697 578 697 596 Q 696 608 683 622 Q 655 643 602 638 Q 593 638 595 628 Q 596 621 604 615 Z`,`M 595 508 Q 653 457 678 458 Q 691 459 694 478 Q 694 491 681 508 Q 657 533 595 534 Q 586 534 587 523 Q 587 516 595 508 Z`,`M 515 455 Q 518 462 517 467 Q 516 480 489 490 Q 461 502 448 500 Q 439 499 436 485 Q 397 368 145 188 Q 117 170 86 148 Q 64 135 91 136 Q 205 140 422 356 Q 426 365 498 437 L 515 455 Z`,`M 498 437 Q 730 205 791 194 Q 800 194 812 193 Q 887 194 964 215 Q 983 219 985 224 Q 986 231 970 237 Q 769 297 757 302 Q 652 354 515 455 C 491 473 477 458 498 437 Z`,`M 457 320 Q 479 304 501 285 Q 511 276 523 278 Q 530 279 534 288 Q 535 300 528 321 Q 524 334 500 344 Q 443 359 436 354 Q 432 351 434 342 Q 437 335 457 320 Z`,`M 505 80 Q 626 164 668 172 Q 689 176 683 195 Q 682 211 615 255 Q 596 268 571 260 Q 504 238 405 215 Q 378 208 316 213 Q 291 214 299 193 Q 306 180 326 167 Q 357 148 394 167 Q 418 174 543 213 Q 556 217 567 211 Q 579 204 574 191 Q 531 145 483 88 C 464 65 480 63 505 80 Z`,`M 483 88 Q 435 103 410 109 Q 400 113 399 101 Q 400 88 411 79 Q 460 40 521 -18 Q 537 -36 553 -39 Q 562 -40 569 -29 Q 579 -16 564 27 Q 552 64 505 80 L 483 88 Z`],m:[[[356,803],[427,792],[507,800],[611,823],[646,824],[675,815]],[[221,701],[232,668],[231,653],[186,569],[180,515]],[[258,674],[275,665],[306,666],[393,684],[650,720],[750,725],[780,714],[802,686],[738,609]],[[465,769],[491,750],[498,736],[500,648],[493,548],[497,512]],[[334,596],[383,581],[400,568]],[[311,504],[357,491],[391,469]],[[607,627],[658,609],[682,592]],[[599,522],[654,496],[676,475]],[[498,464],[465,457],[395,366],[286,264],[194,195],[95,145]],[[518,443],[517,434],[593,372],[755,259],[811,238],[979,225]],[[440,347],[496,320],[520,292]],[[310,201],[333,189],[367,184],[558,235],[591,232],[606,220],[618,200],[599,174],[509,96],[491,92]],[[410,98],[512,39],[538,9],[553,-22]]]}},xt={em:88,spread:22,inMax:4},G=xt.spread+2,St=1e20,Ct=`Zero Kai`,K={strokeMin:.07,lift:.42,liftMin:.035,tailEm:.16};function wt(e){let t=e.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g)??[],n=[],r=[],i=0,a=``,o=0,s=0,c=()=>parseFloat(t[i++]);for(;i<t.length;){let e=t[i];if(/[MLQCZ]/.test(e)&&(a=e,i++,e===`Z`))r.length&&n.push(r),r=[];else if(a===`M`)r.length&&n.push(r),o=c(),s=c(),r=[o,s],a=`L`;else if(a===`L`)o=c(),s=c(),r.push(o,s);else if(a===`Q`){let e=c(),t=c(),n=c(),i=c();for(let a=1;a<=8;a++){let c=a/8,l=(1-c)*(1-c),u=2*(1-c)*c,d=c*c;r.push(l*o+u*e+d*n,l*s+u*t+d*i)}o=n,s=i}else if(a===`C`){let e=c(),t=c(),n=c(),i=c(),a=c(),l=c();for(let c=1;c<=10;c++){let u=c/10,d=(1-u)**3,f=3*(1-u)*(1-u)*u,p=3*(1-u)*u*u,m=u**3;r.push(d*o+f*e+p*n+m*a,d*s+f*t+p*i+m*l)}o=a,s=l}else i++}return r.length&&n.push(r),n}function Tt(e,t,n,r){let i=[];for(let a=0;a<n;a++){let n=a+.5;i.length=0;for(let t of e){let e=t.length/2;for(let r=0,a=e-1;r<e;a=r++){let e=t[r*2+1],o=t[a*2+1];e>n!=o>n&&i.push(t[r*2]+(n-e)/(o-e)*(t[a*2]-t[r*2]))}}if(!(i.length<2)){i.sort((e,t)=>e-t);for(let e=0;e+1<i.length;e+=2){let n=Math.max(0,Math.ceil(i[e]-.5)),o=Math.min(t-1,Math.floor(i[e+1]-.5));for(let e=n;e<=o;e++)r(a*t+e)}}}}function Et(e,t,n){let r=e.codePointAt(0);return r>=11904||r>=12288&&r<=12351||r>=65280&&r<=65519?n:t}function Dt(e,t,n,r,i,a,o){a[0]=0,o[0]=-1e20,o[1]=St;for(let a=0;a<r;a++)i[a]=e[t+a*n];for(let e=1,t=0;e<r;e++){let n;do{let r=a[t];n=(i[e]-i[r]+e*e-r*r)/(e-r)/2}while(n<=o[t]&&--t>-1);t++,a[t]=e,o[t]=n,o[t+1]=St}for(let s=0,c=0;s<r;s++){for(;o[c+1]<s;)c++;let r=a[c];e[t+s*n]=i[r]+(s-r)*(s-r)}}function Ot(e,t,n,r,i,a){for(let o=0;o<t;o++)Dt(e,o,t,n,r,i,a);for(let o=0;o<n;o++)Dt(e,o*t,1,t,r,i,a)}var kt=class{weight;W=2048;H=256;data=new Uint8Array(this.W*this.H);aux=null;glyphs=new Map;version=0;cx;shelf={x:0,y:0,h:0};bufs={o:new Float64Array(1),i:new Float64Array(1),d:new Float64Array(1),v:new Int32Array(1),z:new Float64Array(1)};kernCache=new Map;constructor(e=200){this.weight=e;let t=document.createElement(`canvas`);t.width=400,t.height=220,this.cx=t.getContext(`2d`,{willReadFrequently:!0})}key(e,t){return e+`\0`+t}has(e,t){return this.glyphs.has(this.key(e,t))}font(e,t=xt.em){return`${this.weight} ${t}px "${e}"`}kern(e,t,n){let r=e+t+n,i=this.kernCache.get(r);if(i==null){let a=this.cx;a.font=this.font(e),i=(a.measureText(t+n).width-a.measureText(t).width-a.measureText(n).width)/xt.em,Math.abs(i)<1e-4&&(i=0),this.kernCache.set(r,i)}return i}advance(e,t){let n=this.glyphs.get(this.key(e,t));return n?n.adv:(this.cx.font=this.font(e),this.cx.measureText(t).width/xt.em)}add(e,t){let n=this.key(e,t);if(this.glyphs.has(n))return;let r=this.cx,i=xt.em;r.font=this.font(e);let a=r.measureText(t),o=a.width/i,s=Math.ceil(Math.max(0,a.actualBoundingBoxLeft)+1),c=Math.ceil(Math.max(0,a.actualBoundingBoxRight)+1),l=Math.ceil(Math.max(0,a.actualBoundingBoxAscent)+1),u=Math.ceil(Math.max(0,a.actualBoundingBoxDescent)+1);if(t.trim()===``||s+c<=2||l+u<=2){this.glyphs.set(n,{ch:t,fam:e,x:0,y:0,w:0,h:0,adv:o,l:0,b:0,ink:new Uint16Array});return}let d=s+c+2*G,f=l+u+2*G;(r.canvas.width<d||r.canvas.height<f)&&(r.canvas.width=Math.max(r.canvas.width,d),r.canvas.height=Math.max(r.canvas.height,f),r.font=this.font(e)),r.clearRect(0,0,d,f),r.fillStyle=`#fff`,r.textBaseline=`alphabetic`,r.textAlign=`left`,r.fillText(t,G+s,G+l);let p=r.getImageData(0,0,d,f).data,{ax:m,ay:h,ink:g}=this.place(p,d,f);this.glyphs.set(n,{ch:t,fam:e,x:m,y:h,w:d,h:f,adv:o,l:-(G+s)/i,b:-(f-G-l)/i,ink:g}),this.version++}place(e,t,n){let r=t*n,i=this.bufs;i.o.length<r&&(i.o=new Float64Array(r),i.i=new Float64Array(r));let a=Math.max(t,n);i.d.length<a&&(i.d=new Float64Array(a),i.v=new Int32Array(a),i.z=new Float64Array(a+1));let o=[];for(let n=0;n<r;n++){let r=e[n*4+3]/255;if(r>=.999)i.o[n]=0,i.i[n]=St;else if(r<=.001)i.o[n]=St,i.i[n]=0;else{let e=Math.max(0,.5-r);i.o[n]=e*e;let t=Math.max(0,r-.5);i.i[n]=t*t}r>.45&&o.push(n%t,n/t|0)}Ot(i.o,t,n,i.d,i.v,i.z),Ot(i.i,t,n,i.d,i.v,i.z);let s=this.shelf;s.x+t>this.W&&(s.x=0,s.y+=s.h+1,s.h=0),s.y+n>this.H&&this.grow(s.y+n);let c=s.x,l=s.y;s.x+=t+1,s.h=Math.max(s.h,n);let u=xt.spread+xt.inMax;for(let e=0;e<n;e++)for(let n=0;n<t;n++){let r=e*t+n,a=Math.sqrt(i.o[r])-Math.sqrt(i.i[r]),o=(xt.spread-a)/u;this.data[(l+e)*this.W+c+n]=Math.max(0,Math.min(255,Math.round(o*255)))}return{ax:c,ay:l,ink:Uint16Array.from(o)}}addKai(e,t,n){let r=this.key(Ct,e);if(this.glyphs.has(r))return;let i=this.cx,a=xt.em,o=a+2*G,s=a+2*G;(i.canvas.width<o||i.canvas.height<s)&&(i.canvas.width=Math.max(i.canvas.width,o),i.canvas.height=Math.max(i.canvas.height,s));let c=a/1024,l=e=>G+e*c,u=e=>G+(900-e)*c;i.setTransform(1,0,0,1,0,0),i.clearRect(0,0,o,s),i.fillStyle=`#fff`,i.setTransform(c,0,0,-c,G,G+900*c);for(let e of t)try{i.fill(new Path2D(e))}catch{}i.setTransform(1,0,0,1,0,0);let d=i.getImageData(0,0,o,s).data,{ax:f,ay:p,ink:m}=this.place(d,o,s),h=o*s,g=new Uint8Array(h).fill(255);t.forEach((e,t)=>{Tt(wt(e).map(e=>e.map((e,t)=>t&1?u(e):l(e))),o,s,e=>{g[e]===255&&(g[e]=t)})});let _=t.length,v=n.map(e=>e.map(([e,t])=>[l(e),u(t)])),y=v.map(e=>{let t=[0];for(let n=1;n<e.length;n++)t.push(t[n-1]+Math.hypot(e[n][0]-e[n-1][0],e[n][1]-e[n-1][1]));return t}),b=y.map(e=>e[e.length-1]/a),x=K,S=b.map(e=>e+x.strokeMin),C=v.map((e,t)=>t+1<_?Math.hypot(v[t+1][0][0]-e[e.length-1][0],v[t+1][0][1]-e[e.length-1][1])/a*x.lift+x.liftMin:0),w=S.reduce((e,t)=>e+t,0)+C.reduce((e,t)=>e+t,0)||1,ee=new Float32Array(_),T=new Float32Array(_),E=0;for(let e=0;e<_;e++)ee[e]=E/w,E+=S[e],T[e]=E/w,E+=C[e];let D=new Float32Array(h).fill(-1);for(let e=0;e<h;e++){let t=g[e];if(t===255)continue;let n=v[t],r=y[t],i=e%o+.5,a=(e/o|0)+.5,s=1e18,c=0;if(n.length<2)c=0;else for(let e=1;e<n.length;e++){let t=n[e-1][0],o=n[e-1][1],l=n[e][0]-t,u=n[e][1]-o,d=l*l+u*u||1e-9,f=Math.max(0,Math.min(1,((i-t)*l+(a-o)*u)/d)),p=t+f*l-i,m=o+f*u-a,h=p*p+m*m;h<s&&(s=h,c=r[e-1]+f*(r[e]-r[e-1]))}let l=r[r.length-1]>0?c/r[r.length-1]:0;D[e]=ee[t]+l*(T[t]-ee[t])}let O=new Int32Array(h).fill(-1),k=new Int32Array(h);for(let e=0;e<h;e++)D[e]>=0&&(O[e]=e%o,k[e]=e/o|0);let A=(e,t,n,r)=>{let i=e+n,a=t+r;if(i<0||a<0||i>=o||a>=s)return;let c=a*o+i,l=t*o+e;if(O[c]<0)return;let u=(O[c]-e)**2+(k[c]-t)**2;(O[l]<0||u<(O[l]-e)**2+(k[l]-t)**2)&&(O[l]=O[c],k[l]=k[c])};for(let e=0;e<s;e++){for(let t=0;t<o;t++)A(t,e,-1,0),A(t,e,-1,-1),A(t,e,0,-1),A(t,e,1,-1);for(let t=o-1;t>=0;t--)A(t,e,1,0)}for(let e=s-1;e>=0;e--){for(let t=o-1;t>=0;t--)A(t,e,1,0),A(t,e,1,1),A(t,e,0,1),A(t,e,-1,1);for(let t=0;t<o;t++)A(t,e,-1,0)}if(!this.aux||this.aux.length<this.W*this.H*2){let e=new Uint8Array(this.W*this.H*2);this.aux&&e.set(this.aux),this.aux=e}let te=this.aux;for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=e*o+t,r=O[n]>=0?D[k[n]*o+O[n]]:1,i=Math.max(0,Math.min(65535,Math.round(r*65535))),a=((p+e)*this.W+f+t)*2;te[a]=i>>8,te[a+1]=i&255}let j=n.map(e=>Float32Array.from(e.flatMap(([e,t])=>[e/1024,t/1024]))),ne=y.map(e=>Float32Array.from(e.map(t=>e[e.length-1]>0?t/e[e.length-1]:0))),re=S.reduce((e,t)=>e+t,0)/w,ie=x.tailEm*re/Math.max(.2,b.reduce((e,t)=>e+t,0));this.glyphs.set(r,{ch:e,fam:Ct,x:f,y:p,w:o,h:s,adv:1,l:-G/a,b:-(s-G-900*c)/a,ink:m,kai:{med:j,cum:ne,t0:ee,t1:T,tail:ie}}),this.version++}grow(e){let t=this.H;for(;t<e;)t*=2;let n=new Uint8Array(this.W*t);if(n.set(this.data),this.data=n,this.aux){let e=new Uint8Array(this.W*t*2);e.set(this.aux),this.aux=e}this.H=t}},At={latin:`Zero Display`,cjk:`Zero Hei SC`},q=.2,jt=e=>{let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}},Mt=e=>{let t=0x811c9dc5;for(let n of e)t=Math.imul(t^n.codePointAt(0),16777619);return t>>>0};function Nt(t){let n=new kt(200),i=new x(n.data,n.W,n.H,r,e);i.magFilter=h,i.minFilter=S,i.generateMipmaps=!0,i.flipY=!1,i.needsUpdate=!0;let l=(t,n,r)=>{let i=new x(t,n,r,u,e);return i.magFilter=E,i.minFilter=E,i.generateMipmaps=!1,i.flipY=!1,i.needsUpdate=!0,i},f={value:l(new Uint8Array(2),1,1)},g=-1,v=-1e9,y=n.H,C=new a(n.W,n.H),w=new a(1,1),ee=new a(1,6e3),D={value:0},O={value:null},k={value:0},A=(()=>{let e=new m;e.setAttribute(`position`,new p([-1,-1,0,3,-1,0,-1,3,0],3)),e.instanceCount=1;let n=new s({uniforms:{uA:k,uInk:t.U.uInk},vertexShader:`void main() { gl_Position = vec4(position.xy, 0., 1.); }`,fragmentShader:`precision highp float; uniform float uA; uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk * uA, uA); }`,transparent:!0,depthTest:!1,depthWrite:!1});n.blending=5,n.blendSrc=201,n.blendDst=205,n.blendSrcAlpha=201,n.blendDstAlpha=205;let r=new d(e,n);return r.frustumCulled=!1,r.renderOrder=-1,r.visible=!1,t.textScene.add(r),r})(),te=(()=>{let e=new m;e.setAttribute(`position`,new p([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)),e.setIndex([0,1,2,2,1,3]);let n=new Float32Array(256),r=new Float32Array(256),i=new T(n,4),a=new T(r,4);e.setAttribute(`aCP`,i),e.setAttribute(`aCC`,a),e.instanceCount=1;let o=n=>{let r=new s({uniforms:{...t.U},vertexShader:Be+gt,fragmentShader:Be+Ve+_t,transparent:!0,depthWrite:!1,depthTest:n||!!t.hwDepth});r.forceSinglePass=!0,r.blending=5,r.blendSrc=201,r.blendDst=201,r.blendSrcAlpha=200,r.blendDstAlpha=201;let i=new d(e,r);return i.frustumCulled=!1,i.renderOrder=n?9:2,i.visible=!1,i},c=o(!1),l=o(!0);t.textScene.add(c),t.scene.add(l),t.mirrorOnly.push(l);let u=0;return{reset(){u=0},add(e,t,i,a,o,s,c,l){u>=64||l<=.002||(n.set([e,t,i,a],u*4),r.set([o,s,c,l],u*4),u++)},commit(t){e.instanceCount=Math.max(1,u),u||r.fill(0,0,4),i.needsUpdate=!0,a.needsUpdate=!0,c.visible=u>0,l.userData.want=u>0&&t},get n(){return u}}})(),j=new Map,ne=[],re=!1;function ie(e){ne.push(e)}let ae=(e,t)=>t===`zh`&&!!e.kai,oe=e=>/\p{Script=Han}/u.test(e);function se(e,t,r){return ae(e,t)&&oe(r)&&n.has(`Zero Kai`,r)?Ct:Et(r,At.latin,At.cjk)}function ce(e){if(n.has(`Zero Kai`,e))return!0;let t=bt[e];return t?(n.addKai(e,t.s,t.m),!0):!1}function le(e,t,r){let i=e.lines[t],a=e.ls[t],o=typeof e.lh==`number`?e.lh:e.lh[t],s=xt.em,c=[],l=[],u=0;i.forEach((r,i)=>{let o=0,d=[...r],f=[];d.forEach((r,c)=>{let l=se(e,t,r);n.has(l,r)||n.add(l,r);let p=n.glyphs.get(n.key(l,r));if(p.w>0&&f.push({x:o+p.l,y:p.b,w:p.w/s,h:p.h/s,u0:p.x/n.W,u1:(p.x+p.w)/n.W,v0:(p.y+p.h)/n.H,v1:p.y/n.H,line:i,xc:o+p.adv/2,ink:p.ink,gw:p.w,gh:p.h,ox:o+p.l,oy:p.b,kai:p.kai??null,px:o,py:0,ci:p.kai?u++:-1,ch:r}),o+=p.adv,c<d.length-1){let e=d[c+1];o+=a,l===At.latin&&Et(e,At.latin,At.cjk)===At.latin&&(o+=n.kern(l,r,e))}}),l.push(o),c.push(...f)});let d=Math.max(...l,.01),f=i.length;for(let e of c){let t=-l[e.line]/2,n=((f-1)/2-e.line)*o-.36;e.x+=t,e.y+=n,e.xc+=t,e.ox+=t,e.oy+=n,e.px+=t,e.py+=n}let p=e.scale?.[t]??1;if(p!==1)for(let e of c)e.x*=p,e.y*=p,e.w*=p,e.h*=p,e.xc*=p,e.ox*=p,e.oy*=p,e.px*=p,e.py*=p;let m=d*p,h=e.line?.62:0,g=((f-1)*o+.92+h)*p,_=jt(Mt(e.id+t)),v=c.map(e=>.42+.26*(.72*((e.xc+m/2)/m)+.12*(e.line/Math.max(1,f-1))+.16*_())),y=u,b=e.kai?.seq??0,x=y>1&&b>0?Math.min(b,.7/(y-1)):0,S=1-x*Math.max(0,y-1),C=[],w=c.length+ +!!e.line,ee=new Float32Array((w+1)*4),T=new Float32Array((w+1)*4),E=new Float32Array((w+1)*2),D=new Float32Array((w+1)*4),O=1.3,k=1.05;if(ee.set([-m/2-O,-g/2-k,m+O*2,g+k*2],0),E.set([.5,1],0),D.set([1,0,1,0],0),c.forEach((e,t)=>{if(ee.set([e.x,e.y,e.w,e.h],(t+1)*4),T.set([e.u0,e.v0,e.u1,e.v1],(t+1)*4),E.set([v[t],0],(t+1)*2),e.kai){let n=e.ci*x,r=n+S;D.set([2,n,r,e.kai.tail],(t+1)*4),C.push({ch:e.ch,info:e.kai,x:e.px,y:e.py,sc:p,t0:n,t1:r})}else D.set([0,0,1,0],(t+1)*4)}),e.line){let e=c.length+1;ee.set([-m/2-.15*p,-.98*p,m+.3*p,.5*p],e*4),E.set([0,0],e*2),D.set([3,0,1,0],e*4)}let A=c.reduce((e,t)=>e+t.ink.length/2,0),te=new Float32Array(r*3);if(A>0){let e=[],t=0;for(let n of c)t+=n.ink.length/2,e.push(t);for(let t=0;t<r;t++){let n=_()*A,r=0;for(;e[r]<=n;)r++;let i=c[r],a=Math.min(i.ink.length/2-1,Math.floor(n-(r?e[r-1]:0))),o=i.ink[a*2],l=i.ink[a*2+1];te[t*3]=i.ox+(o+.5+(_()-.5)*.6)/s*p,te[t*3+1]=i.oy+(i.gh-l-.5+(_()-.5)*.6)/s*p,te[t*3+2]=v[r]}}return{n:w,box:ee,uv:T,g:E,k:D,w:m,h:g,pts:te,kai:C}}let ue=()=>{let e=new m;return e.setAttribute(`position`,new p([0,0,0,1,0,0,0,1,0,1,1,0],3)),e.setIndex([0,1,2,2,1,3]),e},M=new b(1,1,1);function de(e,n,r,a){let o=ue();o.setAttribute(`aBox`,new T(e.box,4)),o.setAttribute(`aUV`,new T(e.uv,4)),o.setAttribute(`aG`,new T(e.g,2)),o.setAttribute(`aK`,new T(e.k,4)),o.instanceCount=e.n+1;let c=new s({uniforms:{...t.U,...n,uAlpha:r,uAtlas:{value:i},uAtlasSize:{value:C},uSpread:{value:xt.spread},uInMax:{value:xt.inMax},uDepth:O,uCanvas:{value:w},uNF:{value:ee},uUseDepth:D,uAux:f,uFly:{value:q}},vertexShader:Be+U,fragmentShader:Be+Ve+W,transparent:!0,depthWrite:!1,depthTest:a||!!t.hwDepth,side:2});c.forceSinglePass=!0,c.blending=5,a?(c.blendSrc=201,c.blendDst=201,c.blendSrcAlpha=200,c.blendDstAlpha=201):(c.blendSrc=201,c.blendDst=205,c.blendSrcAlpha=201,c.blendDstAlpha=205);let l=new d(o,c);return l.frustumCulled=!1,l.visible=!1,l.renderOrder=a?9:1,l}function fe(e,n,r,i){let a=e.count,l=new m;l.setIndex(M.getIndex()),l.setAttribute(`position`,M.getAttribute(`position`)),l.setAttribute(`normal`,M.getAttribute(`normal`));let u=jt(Mt(e.id+`swarm`)),f=new Float32Array(a*4),p=new Float32Array(a),h=new Float32Array(a*3),g=new Float32Array(a*3);for(let e=0;e<a;e++)f.set([u(),u(),u(),u()],e*4),p[e]=e/a,h.set(n.pts.subarray(e*3,e*3+3),e*3),g.set(r.pts.subarray(e*3,e*3+3),e*3);l.setAttribute(`aSeed`,new T(f,4)),l.setAttribute(`aIdx`,new T(p,1)),l.setAttribute(`aTE`,new T(h,3)),l.setAttribute(`aTZ`,new T(g,3)),l.instanceCount=a;let v={uN:{value:a},uForm:{value:1},uC:{value:new o},uScale:{value:1},uGlowCol:{value:new o(...e.glow)},uGlow:{value:.6},uHot:{value:+!!e.hot},uCDark:{value:0},uEmit:{value:e.emit},uBright:{value:1},uMote:{value:.035},uChip:{value:3},uSrc:{value:e.src},uSC:{value:new o},uSRot:{value:new _},uSP:{value:new c(46,0,0,0)},uRA:{value:new _},uRB:{value:new _},uRC:{value:new _}},y=new s({uniforms:{...t.U,...i,...v},vertexShader:Be+Ke+H+qe,fragmentShader:Be+Ve+$e}),b=new d(l,y);return b.frustumCulled=!1,b.visible=!1,{m:b,su:v}}async function N(e){if(re)return;let r=[...ne].sort((t,n)=>(e.indexOf(t.id)+1||99)-(e.indexOf(n.id)+1||99)),i=[];for(let e of r)for(let t of[`en`,`zh`])for(let n of e.lines[t])for(let r of n){let n=ae(e,t)&&oe(r)&&bt[r]?Ct:Et(r,At.latin,At.cjk);i.some(([e,t])=>e===n&&t===r)||i.push([n,r])}let a=0;for(;a<i.length;){t.idle&&await t.idle();let e=performance.now();for(;a<i.length&&performance.now()-e<6;){let[e,t]=i[a];e===`Zero Kai`?ce(t):n.add(e,t),a++}a<i.length&&await new Promise(e=>setTimeout(e,0))}for(let e of r){t.idle&&await t.idle();let n={uAnchor:{value:new o},uRight:{value:new o(1,0,0)},uUp:{value:new o(0,1,0)},uNorm:{value:new o(0,0,1)},uF:{value:0},uLang:{value:0},uReveal:{value:0},uCore:{value:new o(1,1,1)},uCoreA:{value:.92},uGlow:{value:new o(.5,.5,.5)},uShadow:{value:.5},uBold:{value:0},uMirInf:{value:+(e.id===`motto`)},uHot:{value:0},uBreath:{value:0},uKaiZh:{value:0}},r=Math.max(1,e.count),i=le(e,`en`,r),a=le(e,`zh`,r),s={en:{value:0},zh:{value:0}},c=a.kai.length>0,l={value:0},u=c?{...n,uF:l,uBold:{value:0}}:n,d={def:e,lay:{en:i,zh:a},crisp:{en:null,zh:null},refl:{en:null,zh:null},swarm:null,u:n,alpha:s,swarmU:null,uz:l,kaiZh:c,vis:!1};for(let e of[`en`,`zh`]){let r=e===`zh`?u:n,i=de(d.lay[e],r,s[e],!1);t.textScene.add(i),d.crisp[e]=i;let a=de(d.lay[e],r,s[e],!0);t.scene.add(a),t.mirrorOnly.push(a),d.refl[e]=a}if(e.src>=0&&e.src<=4&&e.count>0){let{m:r,su:o}=fe(e,i,a,n);t.scene.add(r),d.swarm=r,d.swarmU=o}j.set(e.id,d),await new Promise(e=>setTimeout(e,0))}re=!0}function P(){if(n.version!==g&&(g=n.version,v=performance.now(),n.H!==y&&(i.dispose(),y=n.H),i.image={data:n.data,width:n.W,height:n.H},C.set(n.W,n.H),i.needsUpdate=!0,n.aux)){let e=f.value;e.image.width!==n.W||e.image.height!==n.H?(e.dispose(),f.value=l(n.aux,n.W,n.H)):(e.image.data=n.aux,e.needsUpdate=!0)}}function F(e,t,r,i,a){let o=performance.now();n.version!==g&&(re||o-v>250)&&P(),w.set(e,t),O.value=r,D.value=+!!r,ee.set(i,a)}return{atlas:n,define:ie,build:N,frame:F,items:j,syncAtlas:P,comet:te,get built(){return re},setVeil(e){k.value=e,A.visible=e>.002},setBudget(e){for(let t of j.values())t.swarm&&(t.swarm.geometry.instanceCount=Math.max(16,Math.round(t.def.count*e)))}}}var Pt=[`a2`,`a3`,`a4`,`a5`,`a6`],Ft=[`g2`,`g3`,`g4`,`g5`,`g6`],It=[`s0`,`s1`,`s2`,`s3`,`s4`],Lt=[ke.sun,ke.ring,ke.life,ke.fire,ke.law];function Rt(e){let t=e.dust,n=new O(33,1,1,6e3),r=new o,i=new o,a=new o;new _;let s=0,c=0,l=-1,u=0,d=new Map,f=!1,p=new Map,m=new Map,h=new Map,g={top:60,ticks:null,bottom:40},v=null,y=null,b=24,x={a:26,b:12},S=18,C=19,w=!1,ee=-1,T=0,E=!1,D=[null,null,null,null,null],A=!1,te=[null,null,null,null,null],ne=!1,ae=0,oe=!1,se=!0,ce=!1,le=[0,0,0,0,0],ue=[0,0,0,0,0],de={on:!1},pe=-1,he=-1;function ge(t,n){let{w:i,h:a}=e.size();return Array.isArray(n)?r.set(n[0],n[1],n[2]):r.copy(n),r.project(t),{x:(r.x+1)/2*i,y:(1-r.y)/2*a,front:r.z<1&&r.z>-1}}function _e(e,t){return i.setFromMatrixColumn(e.matrixWorld,2),-((t[0]-e.position.x)*i.x+(t[1]-e.position.y)*i.y+(t[2]-e.position.z)*i.z)}function ye(t,n,i,o,s){let{w:c,h:l}=e.size(),u=n/c*2-1,d=1-i/l*2,f=r.set(u,d,-1).unproject(t).clone(),p=r.set(u,d,1).unproject(t).sub(f).normalize();a.setFromMatrixColumn(t.matrixWorld,2).multiplyScalar(-1);let m=(o-f.clone().sub(t.position).dot(a))/Math.max(1e-6,p.dot(a));return s.copy(f).addScaledVector(p,m)}let L=(t,n)=>2*n*Math.tan(t.fov*Math.PI/360)/e.size().h;function xe(e,t,n,r){let i=L(e,t)*n;r.right.setFromMatrixColumn(e.matrixWorld,0).normalize().multiplyScalar(i),r.up.setFromMatrixColumn(e.matrixWorld,1).normalize().multiplyScalar(i),r.norm.setFromMatrixColumn(e.matrixWorld,2).normalize(),r.px=n,r.depth=t}let Se=()=>({anchor:new o,right:new o,up:new o,norm:new o,px:1,depth:1});function Ce(){let{w:t,h:n}=e.size();return t<600&&t<n?N.actPxPhone:Math.max(N.actPx[0],Math.min(N.actPx[1],t*N.actPx[2]))}let we=()=>Math.max(9.5,Ce()*.4);function Te(e,t,n){let r=[],a=(t,n)=>{let r=ge(e,t);i.setFromMatrixColumn(e.matrixWorld,0).multiplyScalar(n);let a=ge(e,[t[0]+i.x,t[1]+i.y,t[2]+i.z]);return{a:r,r:Math.hypot(a.x-r.x,a.y-r.y)}};if(n===0&&t.sun.vis>.05){let{a:e,r:n}=a(t.sun.c,46*t.sun.scale*1.4);r.push({x:e.x,y:e.y,r:n})}if(n===3&&t.arm.vis>.05){let{a:e,r:n}=a(t.arm.c,66*t.arm.scale*1.12);r.push({x:e.x,y:e.y,r:n})}if(n===1&&t.ring.vis>.05){let n=a(t.ring.c,30*t.ring.scale).r,i=ve(t.ring.rot);for(let a=0;a<28;a++){let o=a/28*Math.PI*2,s=175*t.ring.scale,c=s*Math.cos(o),l=s*Math.sin(o),u=ge(e,[t.ring.c[0]+i[0]*c+i[6]*l,t.ring.c[1]+i[1]*c+i[7]*l,t.ring.c[2]+i[2]*c+i[8]*l]);r.push({x:u.x,y:u.y,r:Math.max(6,n)})}}if(n===2&&t.whale.vis>.05){let n=ve(t.whale.rot),i=300*t.whale.scale,o=t.whale.settle>.5?t.whale.c:t.whale.mid,s=a(o,i*.1).r;for(let t=0;t<=8;t++){let a=i*(.5-t/8),c=ge(e,[o[0]+n[0]*a,o[1]+n[1]*a,o[2]+n[2]*a]);r.push({x:c.x,y:c.y,r:s*(t<2?1:t>6?.6:1.1)})}}return n===4&&t.orbits.forEach((t,n)=>{if(n!==2||t.draw<.05||t.I<.05)return;let i=ve(t.q);for(let n=0;n<36;n++){let a=n/36*t.draw*Math.PI*2,o=t.R*Math.cos(a),s=t.R*Math.sin(a),c=ge(e,[t.c[0]+i[0]*o+i[6]*s,t.c[1]+i[1]*o+i[7]*s,t.c[2]+i[2]*o+i[8]*s]);c.front&&r.push({x:c.x,y:c.y,r:8})}}),r}let Ee=(e,t)=>{let n=Math.max(e.x-t.x,0,t.x-(e.x+e.w)),r=Math.max(e.y-t.y,0,t.y-(e.y+e.h));return Math.max(0,t.r-Math.hypot(n,r))/Math.max(t.r,1)},De=(e,t)=>Math.max(0,Math.min(e.x+e.w,t.x+t.w)-Math.max(e.x,t.x))*Math.max(0,Math.min(e.y+e.h,t.y+t.h)-Math.max(e.y,t.y))/Math.max(1,e.w*e.h);function Oe(r){let i=t.items.get(Pt[r-2]);if(!i||!i.lay.en||!i.lay.zh)return;let a=e.poseCam(k[r-1],n),{w:o,h:s}=e.size(),c=o<600&&o<s,l=o/s<.8,u=Ce(),f=Math.max(i.lay.en.w,i.lay.zh.w)*u,m=Math.max(i.lay.en.h,i.lay.zh.h)*u,h=Math.max(f,120),_=m+6+44,v=Te(n,a,r-2),y=[];for(let e=0;e<4;e++)e!==r-2&&y.push(...Te(n,a,e));let b=[];if(r===6){let t=[[0,fe[2].period],[2,fe[1].period],[3,fe[0].period]];for(let[r,i]of t)for(let t=1;t<24;t++)b.push(...Te(n,e.poseCam(k[5],n,t/24*i),r));e.poseCam(k[r-1],n)}let x=ge(n,[-me*.62,-2,I]),S=ge(n,[me*.62,254.4,I]),C={x:Math.min(x.x,S.x),y:Math.min(x.y,S.y),w:Math.abs(S.x-x.x),h:Math.abs(S.y-x.y)},w=ge(n,[0,0,I-6e4]).y,ee=s-g.bottom,T=v.reduce((e,t)=>e+t.x,0)/Math.max(1,v.length),E=v.reduce((e,t)=>e+t.y,0)/Math.max(1,v.length),D=null,O=e=>{let t=1e9;for(let n of v){let r=Math.max(e.x-n.x,0,n.x-(e.x+e.w)),i=Math.max(e.y-n.y,0,n.y-(e.y+e.h));t=Math.min(t,Math.hypot(r,i)-n.r)}return Math.max(0,t)},A=(e,t,n)=>{let r={x:e,y:t,w:f,h:m},i={x:e+f/2-h/2,y:t,w:h,h:_},a=n;(i.x<14||i.x+i.w>o-14)&&(a+=1e3),(i.y<g.top+8||i.y+i.h>ee)&&(a+=1e3),r.y+r.h>w-6&&(a+=1e3),g.ticks&&De(i,{x:g.ticks.x-8,y:g.ticks.y-8,w:g.ticks.w+16,h:g.ticks.h+16})>0&&(a+=1e3);let s=De(r,{x:C.x-6,y:C.y-6,w:C.w+12,h:C.h+12});s>.01&&(a+=1e3+400*s),a+=De(i,C)>0?120:0;let c={x:e+f/2-50,y:t+m+6+12,w:100,h:20};De(c,{x:C.x-4,y:C.y-6,w:C.w+8,h:C.h+10})>0&&(a+=1e3);for(let e of v){let t=Ee(r,e);t>.08&&(a+=1e3),a+=400*t+80*Ee(i,e)}for(let e of y)a+=300*Ee(r,e)+60*Ee(i,e),l&&(Ee(r,e)>0||Ee(c,e)>0)&&(a+=1e3);for(let e of b){let t=Ee(r,e);t>.02&&(a+=1e3),a+=300*t+60*Ee(i,e)}if(a+=.55*O(r),l){let e=Math.min(O(r),O(c)),t=1e9;for(let e of y)for(let n of[r,c]){let r=Math.max(n.x-e.x,0,e.x-(n.x+n.w)),i=Math.max(n.y-e.y,0,e.y-(n.y+n.h));t=Math.min(t,Math.max(0,Math.hypot(r,i)-e.r))}t<e+12&&(a+=150+3*(e+12-t))}(!D||a<D.c)&&(D={cx:e+f/2,cy:t+m/2,c:a})},te=(e,t,n,r,i)=>{let a=n>.35?e:n<-.35?e-f:e-f/2,o=r>.35?t:r<-.35?t-m:t-m/2;A(a,r>.35?o:r<-.35?o-6-44:o,i)},j=c?12:16;if(v.length===1){let e=v[0];for(let t=0;t<16;t++){let n=t/16*Math.PI*2,r=Math.cos(n),i=Math.sin(n),a=(c?0:6*Math.abs(i))+10*Math.max(0,i);te(e.x+r*(e.r+j),e.y+i*(e.r+j),r,i,a)}}else for(let e of v){let t=e.x-T,n=e.y-E,r=Math.hypot(t,n)||1;t/=r,n/=r;let i=(c?0:6*Math.abs(n))+10*Math.max(0,n);te(e.x+t*(e.r+j),e.y+n*(e.r+j),t,n,i)}if(l||!D||D.c>=1e3)for(let e=g.top+10;e<w;e+=8)for(let t=0;t<=14;t++)A(14+(o-28-h)*t/14+(h-f)/2,e,12);if(!D)return;let ne=D;p.set(i.def.id,{cx:Math.round(ne.cx),cy:Math.round(ne.cy),cost:Math.round(ne.c),px:u,door:{...C},horizon:Math.round(w)});let re=r===2?a.sun.c:r===3?a.ring.c:r===4?a.whale.settle>.5?a.whale.c:a.whale.mid:r===5?a.arm.c:a.orbits[2].c,ie=Math.max(120,_e(n,re)*.96),ae=d.get(i.def.id)??Se();ye(n,ne.cx,ne.cy,ie,ae.anchor),xe(n,ie,u,ae),d.set(i.def.id,ae);let oe=Ft[r-2];if(t.items.get(oe)){let e=d.get(oe)??Se();ye(n,ne.cx,ne.cy+m/2+22,ie,e.anchor),xe(n,ie,we(),e),d.set(oe,e)}}function ke(){let{h:r}=e.size();if(v){e.poseCam(1,n);for(let[e,r,i]of[[`wmA`,v.a,x.a],[`wmB`,v.b,x.b]]){if(!t.items.get(e))continue;let a=_e(n,[0,240,I]),o=d.get(e)??Se();ye(n,r.x+r.w/2,r.y+r.h/2,a,o.anchor),xe(n,a,i,o),d.set(e,o)}}if(y&&t.items.get(`motto`)){e.poseCam(7,n);let t=N.mottoDepth,r=d.get(`motto`)??Se(),i=y.box;ye(n,i.x+i.w/2,i.y+i.h/2,t,r.anchor),xe(n,t,b,r),d.set(`motto`,r)}}function Ae(){if(t.built){for(let e=2;e<=6;e++)Oe(e);ke(),se=!1}}let R=(t,n,r,i=N.smooth)=>{let a=ce?Math.min(i,N.smoothGlide):i,o=m.get(t)??0,s=e.reduced||oe?n:o+(n-o)*(1-Math.exp(-r/a)),c=Math.abs(s-n)<1e-4?n:s;return m.set(t,c),c},je=(e,t)=>Array.isArray(t)?e.value.set(t[0],t[1],t[2]):e.value.copy(t);function Me(t,n,r,i,a,o,c,l,u=0,d){let p=t.u,m=1-F(0,.5,s),h=F(.5,1,s),g=t.kaiZh&&!!d,_=g?de.on&&d.W>.002?1:d.W:r,v=g?_>.002&&d.vis>.002:r>.002,y=!f&&!!n&&i>.002,b=y&&r>.002?i*m:0,x=y&&v?i*h*(g?d.vis:1):0,S=b>.002||x>.002;t.vis=S,t.alpha.en.value=S?b:0,t.alpha.zh.value=S?x:0,t.uz.value=_,p.uBreath.value=+!!g;for(let e of[`en`,`zh`]){let n=t.alpha[e].value>.002;t.crisp[e]&&(t.crisp[e].visible=n),t.refl[e]&&(t.refl[e].visible=!1),t.refl[e]&&(t.refl[e].userData.want=n)}if(!S||!n){t.swarm&&(t.swarm.visible=!1);return}p.uKaiZh.value=+!!t.kaiZh,p.uAnchor.value.copy(n.anchor),p.uRight.value.copy(n.right),p.uUp.value.copy(n.up),p.uNorm.value.copy(n.norm),p.uF.value=r,p.uLang.value=s,p.uReveal.value=u,je(p.uCore,a),p.uCoreA.value=o,je(p.uGlow,c),p.uShadow.value=l;let C=.035*n.px*(t.def.scale?.en??1)*e.textDpr();p.uBold.value=Math.max(0,Math.min(.7,(1.25-C)*.5)),t.swarm&&(t.swarm.visible=r>.002)}let z=new o,B=new o,Ne=new o;function Pe(e,t){return t===0?[e.sun.c,46*e.sun.scale]:t===1?[e.ring.c,175*e.ring.scale*.9]:t===2?[e.whale.settle>.5?e.whale.c:e.whale.mid,300*e.whale.scale*.25]:t===3?[e.arm.c,66*e.arm.scale]:[e.orbits[2].c,e.orbits[2].R]}let Fe=e=>{let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)};function V(e,t){let n=e.info,r=n.t0.length,i=0;for(;i<r-1&&t>=n.t1[i]&&t>=n.t0[i+1];)i++;let a=(e,t)=>{let r=n.med[e],i=n.cum[e],a=r.length/2;if(a<2)return[r[0],r[1]];let o=1;for(;o<a-1&&i[o]<t;)o++;let s=i[o]>i[o-1]?be((t-i[o-1])/(i[o]-i[o-1])):0;return[P(r[(o-1)*2],r[o*2],s),P(r[(o-1)*2+1],r[o*2+1],s)]},o,s,c=1;if(t<n.t0[i])[o,s]=a(i,0);else if(t<=n.t1[i])[o,s]=a(i,be((t-n.t0[i])/Math.max(1e-5,n.t1[i]-n.t0[i])));else if(i<r-1){let e=be((t-n.t1[i])/Math.max(1e-5,n.t0[i+1]-n.t1[i])),r=a(i,1),l=a(i+1,0),u=e*e*(3-2*e);o=P(r[0],l[0],u),s=P(r[1],l[1],u),c=.55+.45*Math.abs(2*e-1)}else[o,s]=a(i,1);return[e.x+o*e.sc,e.y+s*e.sc,c]}function Ie(e,n,r,i,a,o){let s=e.lay.zh;if(!s||!s.kai.length||i<.01||r<=0||r>=1||de.on)return;let c=n.right.length();s.kai.forEach((e,s)=>{let l=be((r-e.t0)/Math.max(1e-5,e.t1-e.t0));if(l<=0||l>=1)return;let u,d=V(e,0);if(z.copy(n.anchor).addScaledVector(n.right,d[0]).addScaledVector(n.up,d[1]),l<.2){let e=l/q,t=e*e*(3-2*e),r=o(s);if(r){B.set(r[0],r[1],r[2]),Ne.copy(B).lerp(z,.5).addScaledVector(n.norm,c*2.2).addScaledVector(n.up,.8+Fe(s)*1.2);let e=1-t;B.multiplyScalar(e*e).addScaledVector(Ne,2*e*t).addScaledVector(z,t*t),z.copy(B)}u=F(0,.35,e)*(.75+.25*t)}else{let t=(l-q)/(1-q),[r,i,a]=V(e,t);z.copy(n.anchor).addScaledVector(n.right,r).addScaledVector(n.up,i),u=a*(1-F(.94,1,t))}let f=c*e.sc*M.comet;t.comet.add(z.x,z.y,z.z,f,a[0],a[1],a[2],u*i)})}let Le={n:36,ms:1e3};function Re(n,r,i){let{w:a,h:o}=e.size(),s=y?y.box.x+y.box.w/2:a/2,c=y?y.box.y+y.box.h/2:o/2;for(let e=0;e<Le.n;e++){let l=be((r-Fe(e*7+3)*.35)/.65);if(l<=0||l>=1)continue;let u=Fe(e*13+1)*a,d=(.04+Fe(e*17+5)*.5)*o+l*l*o*.07;z.copy(n.anchor).addScaledVector(n.right,(u-s)/b).addScaledVector(n.up,-(d-c)/b);let f=Math.sin(Math.PI*l)*(.18+.22*Fe(e*3+2));t.comet.add(z.x,z.y,z.z,n.right.length()*.28,j.core[0],j.core[1],j.core[2],f*i)}}let ze=t=>e.reduced?+(t>=M.act[0]):be((t-M.act[0])/(M.act[1]-M.act[0])),Be=e=>[P(1,e[0],M.tint),P(1,e[1],M.tint),P(1,e[2],M.tint)],Ve=e=>[e[0]*.95,e[1]*.95,e[2]*.95],He=(e,t,n)=>[P(e[0],t[0],n),P(e[1],t[1],n),P(e[2],t[2],n)];function Ue(e,t,n){let r=e.swarmU;if(r){if(n===0)r.uSC.value.set(...t.sun.c),r.uSP.value.set(46*t.sun.scale,0,0,0),r.uChip.value=3.6*t.sun.scale,r.uSrc.value=0;else if(n===1)r.uSC.value.set(...t.ring.c),r.uSRot.value.fromArray(ve(t.ring.rot)),r.uSP.value.set(175*t.ring.scale,52*t.ring.scale,4*t.ring.scale,0),r.uChip.value=2.6*t.ring.scale,r.uSrc.value=1,r.uGlow.value=.55,r.uEmit.value=.55;else if(n===2){let e=t.whale.settle>.5?t.whale.c:t.whale.mid;r.uSC.value.set(...e),r.uSRot.value.fromArray(ve(t.whale.rot)),r.uSP.value.set(300*t.whale.scale,26.4*t.whale.scale,0,0),r.uChip.value=5.2*t.whale.scale,r.uSrc.value=2,r.uGlow.value=.75,r.uEmit.value=.45}else if(n===3)r.uSC.value.set(...t.arm.c),r.uSP.value.set(t.arm.scale,0,0,0),r.uRA.value.fromArray(ve(t.arm.rots[0])),r.uRB.value.fromArray(ve(t.arm.rots[1])),r.uRC.value.fromArray(ve(t.arm.rots[2])),r.uChip.value=3.4*t.arm.scale,r.uSrc.value=3;else{let e=t.orbits[2];r.uSC.value.set(...e.c),r.uSRot.value.fromArray(ve(e.q)),r.uSP.value.set(e.R,Math.max(.05,e.draw),0,0),r.uChip.value=2.4*Math.max(1,e.R/240),r.uSrc.value=4,r.uEmit.value=1.1,r.uGlow.value=.3}}}function We(n,i,a,o,f){if(!t.built)return;if(se&&Ae(),l>=0){let t=e.reduced?1:be((o-l)/N.langMs);s=P(u,c,t*t*(3-2*t)),t>=1&&(s=c,l=-1)}T+=(+!!E-T)*(e.reduced?1:1-Math.exp(-f/.12));let p=1-T,m=[.97,.975,.985],g=F(.5,1,s);t.comet.reset();for(let r=2;r<=6;r++){let a=Pt[r-2],o=t.items.get(a);if(!o)continue;let s=i-(r-1),c=1-F(N.actOut[0],N.actOut[1],s),l=F(N.actF[0],N.actF[1],s)*c,u=w&&ee!==r;u&&(l=0),e.reduced&&(l=+(l>.5));let _=R(a,l,f),v=u?0:ze(s),y=u?0:c;o.kaiZh&&h.set(a,v*y);let b=re(Lt[r-2]),x=[P(m[0],b[0],.14),P(m[1],b[1],.14),P(m[2],b[2],.14)],S=[b[0]*.95,b[1]*.95,b[2]*.95],C=o.kaiZh?He(x,Be(b),g):x,T=o.kaiZh?He(S,Ve(b),g):S;Ue(o,n,r-2);let E=d.get(a)??null;if(Me(o,E,_,p,C,.92,T,.42,+!!e.reduced,{W:v,vis:y}),E&&o.kaiZh&&g>.01){let[e,t]=Pe(n,r-2);Ie(o,E,v,p*y*g,Ve(b),n=>(B.copy(E.anchor).sub(Ne.set(e[0],e[1],e[2])).normalize(),[e[0]+B.x*t*.9+(Fe(n+r*7)-.5)*t*.5,e[1]+B.y*t*.9+(Fe(n*3+r)-.5)*t*.5,e[2]+B.z*t*.9]))}let D=t.items.get(Ft[r-2]);if(D){le[r-2]+=(ue[r-2]-le[r-2])*(e.reduced?1:1-Math.exp(-f/.08)),D.u.uHot.value=le[r-2];let t=F(.8,1,_),n=de.on&&v>.002?1:v,i=F(M.goIn[0],M.goIn[1],n)*y;Me(D,d.get(Ft[r-2])??null,t,p,C,.92,T,.36,+!!e.reduced,{W:1,vis:i})}}let _=te.some(e=>e!=null);_?ae+=(+!!ne-ae)*(e.reduced?1:1-Math.exp(-f/.16)):ae=0;let v=1-ae,y=ie(i),b=t.items.get(`motto`);if(b){let t=F(N.motto[0],N.motto[1],i);e.reduced&&(t=+(t>.5));let n=R(`motto`,t,f,N.smooth*1.3),r=d.get(`motto`)??null,a=r?e.nebTint([r.anchor.x,r.anchor.y,r.anchor.z]):m,s=He([1,.985,.96],j.core,y),c=He([P(.75,a[0],.6),P(.75,a[1],.6),P(.78,a[2],.6)],j.glow,y),l=[j.glow[0]*j.enGlow,j.glow[1]*j.enGlow,j.glow[2]*j.enGlow],u=He(j.core,s,g),_=He(l,c,g),x=e.reduced?+(i>=M.motto[0]):be((i-M.motto[0])/(M.motto[1]-M.motto[0]));b.kaiZh&&h.set(`motto`,x),Me(b,r,n,p*v,u,.92,_,.38,+!!e.reduced,{W:x,vis:1}),b.kaiZh&&g>.5&&!e.reduced&&pe>=0&&pe<1&&x>=1&&(he=o),(x<1||g<.5)&&(he=-1),pe=x,r&&he>=0&&o-he<Le.ms&&Re(r,(o-he)/Le.ms,p*g*v),r&&b.kaiZh&&g>.01&&Ie(b,r,x,p*g*v,j.glow,e=>(B.copy(r.anchor).addScaledVector(r.up,5+Fe(e)*5).addScaledVector(r.right,(Fe(e*5+1)-.5)*14).addScaledVector(r.norm,-r.right.length()*30),[B.x,B.y,B.z]))}let x=e=>!!D[e];for(let o=0;o<5;o++){let s=It[o],c=t.items.get(s);if(!c)continue;let l,u=null,v=re(Lt[o]);if(_){l=+!!ne;let e=te[o];e&&(u=d.get(s)??Se(),ye(a,e.x+e.w/2,e.y+e.h/2,N.listDepth,u.anchor),xe(a,N.listDepth,C,u),d.set(s,u)),c.swarmU&&(c.swarmU.uSrc.value=6,c.swarmU.uChip.value=(u?u.right.length():10)*.12,c.swarmU.uSC.value.copy(u?u.anchor:r.set(0,0,0)))}else{l=A?F(N.sky[0]+N.skyStagger*o,N.sky[1]+N.skyStagger*.6*o,i):0;let e=D[o];if(e&&n.fam>.5){let t=o===0?n.sun.c:o===1?n.ring.c:o===2?n.whale.c:o===3?n.arm.c:n.orbits[2].c,r=Math.max(150,_e(a,t)*.97);u=d.get(s)??Se(),ye(a,e.x+e.w/2,e.y+e.h/2,r,u.anchor),xe(a,r,S,u),d.set(s,u)}Ue(c,n,o)}e.reduced&&(l=+(l>.5));let b=R(s,l,f,_?.16:N.smooth),w=u&&!_?e.nebTint([u.anchor.x,u.anchor.y,u.anchor.z]):v,ee=_?1:y,T=He(m,o===0?j.sunCore:j.core,ee),E=He([P(v[0],w[0],.5),P(v[1],w[1],.5),P(v[2],w[2],.5)],o===0?j.sunGlow:j.glow,ee),O=M.sky[0]+M.skyStagger*o,k=_?1:e.reduced?+(i>=O):be((i-O)/(M.sky[1]-M.sky[0])),ie=_?b:A&&x(o)?1:0;if(c.kaiZh&&h.set(s,_?b:k*ie),Me(c,u,b,p,T,.92,E,_?.3:.55,e.reduced||_?1:0,{W:k,vis:ie}),u&&!_&&c.kaiZh&&g>.01&&n.fam>.5){let[e,t]=Pe(n,o);Ie(c,u,k,p*ie*g,o===0?j.sunGlow:j.glow,n=>(B.copy(u.anchor).sub(Ne.set(e[0],e[1],e[2])).normalize(),[e[0]+B.x*t*.9+(Fe(n+o*11)-.5)*t*.4,e[1]+B.y*t*.9,e[2]+B.z*t*.9]))}}let O=F(.04,.82,n.light),k=1-F(1,1.12,i);for(let e of[`wmA`,`wmB`]){let n=t.items.get(e);if(!n)continue;let r=e===`wmB`?.8:1,i=n.kaiZh?He(m,M.warm,g):m;Me(n,d.get(e)??null,1,k*p,[i[0]*O*r,i[1]*O*r,i[2]*O*r],P(.42,.92,O),[.62*O,.66*O,.74*O],.22*O,1,{W:1,vis:1})}t.comet.commit(!0),oe=!1}function Ge(e,n,r){let i=t.items.get(e),o=d.get(e);if(!i||!o||!i.lay[r])return null;let s=i.lay[r],c=1e9,l=1e9,u=-1e9,f=-1e9;for(let[e,t]of[[-1,-1],[1,-1],[-1,1],[1,1]]){a.copy(o.anchor).addScaledVector(o.right,e*s.w/2).addScaledVector(o.up,t*s.h/2);let r=ge(n,a);c=Math.min(c,r.x),u=Math.max(u,r.x),l=Math.min(l,r.y),f=Math.max(f,r.y)}return{x:c,y:l,w:u-c,h:f-l}}function Ke(e,n){let r=t.items.get(e),i=d.get(e);if(!r||!i||!r.lay.zh)return[];let a=new o,s=new o;return r.lay.zh.kai.map(e=>{a.copy(i.anchor).addScaledVector(i.right,e.x).addScaledVector(i.up,e.y);let t=ge(n,a);s.copy(a).addScaledVector(i.right,e.sc);let r=ge(n,s);s.copy(a).addScaledVector(i.up,-e.sc);let o=ge(n,s);return{ch:e.ch,o:[t.x,t.y],ex:[r.x-t.x,r.y-t.y],ey:[o.x-t.x,o.y-t.y]}})}return{frame:We,relayout:Ae,screenBox:Ge,kaiScreen:Ke,f:e=>s>=.5&&h.has(e)?h.get(e):m.get(e)??0,w:e=>h.get(e)??0,goPx:we,setGoHot(e,t){e>=2&&e<=6&&(ue[e-2]=+!!t)},setKaiFull(e){de.on=e},get lang(){return s},setLang(t,n){let r=+(t===`zh`);r===c&&l<0||(c=r,!n||e.reduced?(s=r,l=-1):(u=s,l=performance.now()))},setObstacles(e){g=e,se=!0},setFixed(e){v=e.wm,x=e.wmPx,y=e.motto,b=e.mottoPx,S=e.skyPx,C=e.listPx,se=!0},setPass(e,t){w=e,ee=t},setFast(e){ce=e},setDiving(e){E=e,e||(T=0)},setSky(e,t){D=e,A=t},setList(e,t){te=e??[null,null,null,null,null],ne=t},snap(){oe=!0},markDirty(){se=!0},setHidden(e){f=e},placed:d,debug:()=>Object.fromEntries(p)}}function zt(e){let t=1e9,n=1e9,r=-1e9,i=-1e9;for(let a of e)t=Math.min(t,a.ax-a.r,a.bx-a.r),r=Math.max(r,a.ax+a.r,a.bx+a.r),n=Math.min(n,a.ay-a.r,a.by-a.r),i=Math.max(i,a.ay+a.r,a.by+a.r);return{x0:t,y0:n,x1:r,y1:i}}function Bt(e,t,n){let r=[],i=(e,n)=>{let r=t(e);return{ax:r.x,ay:r.y,bx:r.x,by:r.y,r:n}};{let a=t(e.sun.c),o=[i(e.sun.c,n(e.sun.c,46*e.sun.scale*1.25))];r.push({id:`sun`,vis:e.sun.vis,front:a.front,caps:o,box:zt(o)})}{let i=[],a=175*e.ring.scale,o=26*e.ring.scale,s=4*e.ring.scale,c=[],l=!0,u=(t,n)=>{let r=Te(e.ring.rot,[t*Math.cos(n),0,t*Math.sin(n)]);return[e.ring.c[0]+r[0],e.ring.c[1]+r[1],e.ring.c[2]+r[2]]};for(let e=0;e<32;e++){let r=e/32*Math.PI*2,i=u(a-o,r),d=u(a+o,r),f=u(a,r),p=t(i),m=t(d);l=l&&p.front&&m.front,c.push({x:(p.x+m.x)/2,y:(p.y+m.y)/2,r:Math.hypot(m.x-p.x,m.y-p.y)/2+n(f,s)})}for(let e=0;e<32;e++){let t=c[e],n=c[(e+1)%32];i.push({ax:t.x,ay:t.y,bx:n.x,by:n.y,r:Math.max(t.r,n.r)})}r.push({id:`ring`,vis:e.ring.vis,front:l,caps:i,box:zt(i)})}{let i=300*e.whale.scale,a=e.whale.settle>.5?e.whale.c:e.whale.mid,o=Te(e.whale.rot,[i*.5,0,0]),s=t([a[0]+o[0],a[1]+o[1],a[2]+o[2]]),c=t([a[0]-o[0],a[1]-o[1],a[2]-o[2]]),l=[{ax:s.x,ay:s.y,bx:c.x,by:c.y,r:n(a,i*.1)}];r.push({id:`whale`,vis:e.whale.vis,front:s.front&&c.front,caps:l,box:zt(l)})}{let a=t(e.arm.c),o=[i(e.arm.c,n(e.arm.c,66*e.arm.scale*1.08))];r.push({id:`arm`,vis:e.arm.vis,front:a.front,caps:o,box:zt(o)})}return r}function Vt(e,t){let n=e.bx-e.ax,r=e.by-e.ay,i=t.bx-t.ax,a=t.by-t.ay,o=e.ax-t.ax,s=e.ay-t.ay,c=n*n+r*r,l=i*i+a*a,u=i*o+a*s,d=0,f=0;if(c<1e-9&&l<1e-9)return Math.hypot(o,s);if(c<1e-9)f=Math.min(1,Math.max(0,u/l));else{let e=n*o+r*s;if(l<1e-9)d=Math.min(1,Math.max(0,-e/c));else{let t=n*i+r*a,o=c*l-t*t;d=o>1e-9?Math.min(1,Math.max(0,(t*u-e*l)/o)):0,f=(t*d+u)/l,f<0?(f=0,d=Math.min(1,Math.max(0,-e/c))):f>1&&(f=1,d=Math.min(1,Math.max(0,(t-e)/c)))}}let p=e.ax+n*d-(t.ax+i*f),m=e.ay+r*d-(t.ay+a*f);return Math.hypot(p,m)}function Ht(e,t){let n=Math.max(e.box.x0-t.box.x1,t.box.x0-e.box.x1,0),r=Math.max(e.box.y0-t.box.y1,t.box.y0-e.box.y1,0);if(Math.hypot(n,r)>80)return Math.hypot(n,r);let i=1e9;for(let n of e.caps)for(let e of t.caps)i=Math.min(i,Vt(n,e)-n.r-e.r);return i}function Ut(e,t){let n=1e9;for(let r of e.caps){let e=Math.max(1,Math.ceil(Math.hypot(r.bx-r.ax,r.by-r.ay)/6));for(let i=0;i<=e;i++){let a=r.ax+(r.bx-r.ax)*i/e,o=r.ay+(r.by-r.ay)*i/e,s=Math.max(t.x-a,0,a-(t.x+t.w)),c=Math.max(t.y-o,0,o-(t.y+t.h)),l=s===0&&c===0?-Math.min(a-t.x,t.x+t.w-a,o-t.y,t.y+t.h-o):Math.hypot(s,c);n=Math.min(n,l-r.r)}}return n}function Wt(e,t){let n=[],r=0,i=1e9,a=``,o=Math.round((t.to-t.from)/t.step);for(let s=0;s<=o;s++){let o=+(t.from+s*t.step).toFixed(4);for(let s of t.clocks){let c=e(o,s).filter(e=>e.vis>.5&&o>=(t.built[e.id]??99));r++;for(let e=0;e<c.length;e++)for(let r=e+1;r<c.length;r++){let l=Ht(c[e],c[r]);l<i&&(i=l,a=`P ${o}、时钟 ${s}：${c[e].id}–${c[r].id}`),l<t.minGap&&n.length<(t.maxFails??400)&&n.push({P:o,t:s,a:c[e].id,b:c[r].id,gap:+l.toFixed(1)})}}}return{cells:r,grid:o+1,clocks:t.clocks.length,worst:+i.toFixed(1),worstAt:a,fails:n}}var Gt=(e,t=0,n=1)=>Math.min(n,Math.max(t,e));function Kt(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function qt(e,t){let n=``;try{let t=e.getContext(),r=t.getExtension(`WEBGL_debug_renderer_info`);n=String(r?t.getParameter(r.UNMASKED_RENDERER_WEBGL):t.getParameter(t.RENDERER))}catch{}return/swiftshader|llvmpipe|software|basic render|lavapipe/i.test(n)?`low`:t?/mali-[gt]?[1-6]\d\b|adreno.*\b[1-5]\d\d\b|powervr/i.test(n)?`low`:`mid`:/nvidia|geforce|quadro|radeon|rx ?\d|apple m\d|apple gpu|arc\b/i.test(n)?`high`:/intel/i.test(n)?/iris|xe\b|arc/i.test(n)?`mid`:`low`:`mid`}function Jt(r){let{host:u}=r,x=document.createElement(`canvas`);x.className=`gl`,x.setAttribute(`aria-hidden`,`true`);let S=Math.min(screen.width,screen.height)<600||matchMedia(`(pointer: coarse)`).matches,E=/[?&]direct\b/.test(location.search)||S&&!/[?&]rt\b/.test(location.search),j=new ee({canvas:x,antialias:E,alpha:!1,powerPreference:`high-performance`,stencil:!1});j.outputColorSpace=y;let M=re(De.sky),fe=new f().setRGB(M[0],M[1],M[2],y);j.setClearColor(fe,1),u.prepend(x);let be=qt(j,S),ke=`zero.q`,R=null;try{let e=JSON.parse(sessionStorage.getItem(ke)||`null`);e&&oe[e.tier]&&e.dpr>.3&&e.dpr<=3&&(R=e)}catch{}let z=r.tier??R?.tier??be,B=(()=>{let e=/[?&]dpr=([\d.]+)/.exec(location.search),t=e?parseFloat(e[1]):NaN;return t>.05&&t<=3?t:null})(),Ne=e=>E?se.dpr[e]:oe[e].dprMax,V=B??Math.min(window.devicePixelRatio||1,Ne(z),r.tier==null&&R?R.dpr:9),ze=B??Math.max(V,Math.min(window.devicePixelRatio||1,N.textDprMax[z])),H=new n,U=new O(33,1,1,6e3);U.position.set(0,he,0);let W=null,gt=(t,n)=>{let r=new i(t,n,{samples:4,type:e,depthBuffer:!0,depthTexture:new w(t,n)});return r.texture.minFilter=h,r.texture.magFilter=h,r.texture.generateMipmaps=!1,r};if(!E)try{W=gt(2,2)}catch(e){console.warn(e),W=null}let _t=new n,bt=new s({uniforms:{tColor:{value:W?.texture??null}},vertexShader:vt,fragmentShader:yt,depthTest:!1,depthWrite:!1});{let e=new C;e.setAttribute(`position`,new p([-1,-1,0,3,-1,0,-1,3,0],3));let t=new d(e,bt);t.frustumCulled=!1,_t.add(t)}let xt=new n,G=[],St=Ee.map(e=>new c(-me/2+e.c0*pe,e.r0*pe,-me/2+(e.c1+1)*pe,(e.r1+1)*pe)),Ct=ge.map(e=>ne(e)),K={uTime:{value:0},uLight:{value:0},uLightCol:{value:new o(1,1,1)},uExposure:{value:Oe},uPixAng:{value:7e-4},uCamPos:{value:new o},uMirror:{value:0},uOpen:{value:0},uDawn:{value:0},uFlood:{value:0},uDark:{value:0},uHole:{value:Ee.map(()=>new c)},uHoleCol:{value:Ee.map(()=>new c)},uLights:{value:[0,1,2,3,4,5].map(()=>new c(0,0,0,1))},uLightC:{value:[0,1,2,3,4,5].map(()=>new c)},uRise:{value:0},uCrack:{value:0},uGone:{value:0},uSky:{value:0},uRiseW:{value:1},uFive:{value:Ct.map(e=>new o(e[0],e[1],e[2]))},uFin:{value:new c(.24,.5,1.6,0)},uInk:{value:new o(...M)},uKai:{value:0},uGoldK:{value:0}},wt=Be,Tt=Be+Ve,Et=new i(2,2,{type:e,depthBuffer:!1,generateMipmaps:!1,minFilter:h,magFilter:h}),Dt={uRiv:{value:new c(0,0,1,0)},uRivK:{value:new c(0,1,1,0)},uWin:{value:Array.from({length:7},()=>new c(0,0,1e4,1e4))},uWhale:{value:new c},uHaze:{value:Et.texture},uHazeB:{value:new c(0,0,1,1)}},Ot=e=>(e.transparent=!0,e.depthWrite=!1,e.blending=5,e.blendSrc=201,e.blendDst=201,e.blendSrcAlpha=200,e.blendDstAlpha=201,e.side=2,e.forceSinglePass=!0,e),kt=new C;kt.setAttribute(`position`,new p([-1,-1,0,3,-1,0,-1,3,0],3));let At=new i(4,4,{type:e,depthBuffer:!0}),q=new s({uniforms:{...K,uInvProj:{value:new g},uCamWorld:{value:new g},uRes:{value:new a(1,1)},uRefl:{value:At.texture},uReflOn:{value:1},uHorizon:{value:0},uReach:{value:0},uShock:{value:new c},uShockI:{value:0},uGrid:{value:0},uGridR:{value:0},uGridCol:{value:new o(...L.law)},uGap:{value:0},uFloodB:{value:0},uCalm:{value:0},uNeb:{value:0},uNebI:{value:1},uNebQ:{value:2},uNebSrc:{value:[0,1,2,3,4].map(()=>new c)},uTextWin:{value:new c(0,-.2,.6,.15)},uInkW:{value:new o(...re(De.water))},uScreenH:{value:1},...Dt,uRiver:{value:0},uFine:{value:1},uCssPx:{value:.002}},vertexShader:He,fragmentShader:Tt+Ue,depthTest:!1,depthWrite:!1}),jt=new d(kt,q);jt.frustumCulled=!1,jt.renderOrder=-10,H.add(jt);let Mt=new b(1,1,1),Pt=()=>{let e=new m;return e.setIndex(Mt.getIndex()),e.setAttribute(`position`,Mt.getAttribute(`position`)),e.setAttribute(`normal`,Mt.getAttribute(`normal`)),e},Ft=de(),It=Pt(),Lt=new Float32Array(Ft.length*4),zt=new Float32Array(Ft.length*4);Ft.forEach((e,t)=>{Lt.set(e.rand,t*4),zt.set([e.cluster,e.edge,e.col,e.row],t*4)}),It.setAttribute(`aRand`,new T(Lt,4)),It.setAttribute(`aInfo`,new T(zt,4)),It.instanceCount=Ft.length;let Vt=new s({uniforms:{...K,uOut:{value:[0,0,0,0,0]},uOutTo:{value:Ee.map(()=>new o)},uHoleD:{value:St},uSeam:{value:0},uSlitI:{value:0},uInk:{value:new o(...re(De.door))}},vertexShader:wt+We,fragmentShader:Tt+Ge}),Ht=new d(It,Vt);Ht.frustumCulled=!1,H.add(Ht);let Jt=Kt(20261127);function Yt(e,t){let n=Pt(),r=new Float32Array(e*4),i=new Float32Array(e),a=Array.from({length:e},(e,t)=>t);for(let t=e-1;t>0;t--){let e=Math.floor(Jt()*(t+1));[a[t],a[e]]=[a[e],a[t]]}for(let t=0;t<e;t++)r.set([Jt(),Jt(),Jt(),Jt()],t*4),i[t]=a[t]/e;return n.setAttribute(`aSeed`,new T(r,4)),n.setAttribute(`aIdx`,new T(i,1)),n.instanceCount=e,t?.(n),n}function Xt(e,t,n,r,i={}){return new s({uniforms:{...K,uN:{value:t},uForm:{value:0},uC:{value:new o},uScale:{value:1},uGlowCol:{value:new o(...n)},uGlow:{value:0},uHot:{value:r},uCDark:{value:0},uEmit:{value:0},uBright:{value:1},...i},vertexShader:wt+Ke+e+qe,fragmentShader:Tt+$e})}let Zt=oe.high,Qt=()=>({value:1}),$t=Xt(Je,Zt.sun,L.sun,1,{uShape:{value:new o(1,1,1)},uSpin:{value:0},uGoldK:Qt()}),en=new d(Yt(Zt.sun),$t),tn=Xt(Ye,Zt.ring,L.ring,0,{uRot:{value:new _},uSpin:{value:0}}),nn=new d(Yt(Zt.ring),tn),rn=Xt(Ze,Zt.whale,L.life,0,{uSwim:{value:-1},uSettle:{value:0},uWRot:{value:new _},uDC:{value:new o(...Se)},uWR:{value:240},uWave:{value:.25}}),an=new d(Yt(Zt.whale),rn),on=Xt(Qe,Zt.arm,L.fire,1,{uBlast:{value:0},uRA:{value:new _},uRB:{value:new _},uRC:{value:new _},uHeatA:{value:1}}),sn=new d(Yt(Zt.arm),on),cn=Math.max(0,Math.min(8,r.nMoons)),ln=[];for(let e=0;e<cn;e++)for(let t=-1;t<=1;t++)for(let n=-1;n<=1;n++)for(let r=-1;r<=1;r++)(t||n||r)&&ln.push(e,t,n,r);let un=Pt();un.setAttribute(`aSeed`,new T(new Float32Array(ln),4)),un.setAttribute(`aIdx`,new T(new Float32Array(ln.length/4),1)),un.instanceCount=ln.length/4;let dn=Xt(Xe,1,L.ring,0,{uMoon:{value:Array.from({length:8},()=>new c)},uMoonHi:{value:Array(8).fill(0)}}),fn=new d(un,dn),pn=new s({uniforms:{...K,uC:$t.uniforms.uC,uScale:$t.uniforms.uScale,uShape:$t.uniforms.uShape,uHeat:{value:1},uGlowCol:{value:new o(...L.sun)},uBright:$t.uniforms.uBright,uGoldK:Qt()},vertexShader:wt+et,fragmentShader:Tt+tt}),mn=new d(new v(1,40,24),pn),hn=[en,nn,an,sn,fn,mn];for(let e of hn)e.frustumCulled=!1,e.visible=!1,H.add(e);let gn=(()=>{let e=new m;return e.setAttribute(`position`,new p([0,-1,0,1,-1,0,0,1,0,1,1,0],3)),e.setIndex([0,1,2,2,1,3]),e})(),_n=new m;_n.setIndex(gn.getIndex()),_n.setAttribute(`position`,gn.getAttribute(`position`));{let e=Zt.flares,t=new Float32Array(e*4),n=new Float32Array(e);for(let r=0;r<e;r++)t.set([Jt(),Jt(),Jt(),Jt()],r*4),n[r]=r/e;_n.setAttribute(`aSeed`,new T(t,4)),_n.setAttribute(`aIdx`,new T(n,1)),_n.instanceCount=e}let vn=Ot(new s({uniforms:{...K,uN:{value:Zt.flares},uC:$t.uniforms.uC,uScale:$t.uniforms.uScale,uSpin:$t.uniforms.uSpin,uIgnite:{value:0},uFlare:{value:0},uGlowCol:{value:new o(...L.sun)},uGoldK:Qt()},vertexShader:wt+nt,fragmentShader:Tt+rt})),yn=new d(_n,vn);yn.frustumCulled=!1,yn.visible=!1,yn.renderOrder=4,H.add(yn);let bn=new a(1,1);function xn(e){let t=[],n=[],r=[],i=[],a=[],o=[];e.forEach(([e,s,c],l)=>{for(let[o,l]of[[0,-1],[0,1],[1,-1],[1,1]])t.push(...e),n.push(...s),r.push(o),i.push(l),a.push(c);let u=l*4;o.push(u,u+2,u+1,u+1,u+2,u+3)});let s=new C;return s.setAttribute(`position`,new p(t,3)),s.setAttribute(`aA`,new p(t,3)),s.setAttribute(`aB`,new p(n,3)),s.setAttribute(`aT`,new p(r,1)),s.setAttribute(`aSide`,new p(i,1)),s.setAttribute(`aU`,new p(a,1)),s.setIndex(o),s}function Sn(e,t){return Ot(new s({uniforms:{...K,uM:{value:new g},uRes:{value:bn},uWidth:{value:t},uLineCol:{value:new o(...e)},uLineI:{value:0},uDraw:{value:0}},vertexShader:wt+it,fragmentShader:Tt+at}))}let Cn=[];for(let e=0;e<220;e++){let t=e/220*Math.PI*2,n=(e+1)/220*Math.PI*2;Cn.push([[Math.cos(t),0,Math.sin(t)],[Math.cos(n),0,Math.sin(n)],e/220])}let wn=xn(Cn),Tn=[0,1,2].map(()=>{let e=new d(wn,Sn(L.law,1));return e.frustumCulled=!1,e.visible=!1,e.renderOrder=5,H.add(e),e}),En=e=>.088*Math.sqrt(F(0,.16,e))*P(1,.1,F(.36,.9,e)),Dn=(e,t)=>[300*(.5-e),300*(.035*Math.sin(Math.PI*e)-.02*e*e)+t*En(e)*300,0],On=[Dn(0,0),Dn(.1,.9),Dn(.2,1),Dn(.42,1),[Dn(.7,1)[0],Dn(.7,1)[1]+9,0],Dn(.88,1),[Dn(1,0)[0]-6,Dn(1,0)[1]+300*.07,0],[Dn(1,0)[0]-6,Dn(1,0)[1]-18,0],Dn(.62,-.9),[Dn(.4,-1)[0]-18,Dn(.4,-1)[1]-33,0],Dn(.24,-.95),Dn(.07,-.8)],kn=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[5,7],[5,8],[8,10],[10,9],[10,11],[11,0]],An=new d(xn(kn.map(([e,t],n)=>[On[e],On[t],n/kn.length])),Sn(L.life,.8));An.frustumCulled=!1,An.visible=!1,An.renderOrder=5,H.add(An);let jn=new C;jn.setAttribute(`position`,new p(On.flat(),3)),jn.setAttribute(`aOrd`,new p(On.map((e,t)=>t/On.length),1));let Mn=Ot(new s({uniforms:{...K,uM:An.material instanceof s?An.material.uniforms.uM:{value:new g},uReveal:{value:0},uPx:{value:7},uJointCol:{value:new o(...L.life)}},vertexShader:wt+ut,fragmentShader:Tt+dt})),Nn=new t(jn,Mn);Nn.frustumCulled=!1,Nn.visible=!1,Nn.renderOrder=6,H.add(Nn);let Pn=new C;{let e=Zt.stars,t=new Float32Array(e*4);for(let n=0;n<e*4;n++)t[n]=Jt();Pn.setAttribute(`position`,new p(new Float32Array(e*3),3)),Pn.setAttribute(`aSeed`,new p(t,4))}let Fn=Ot(new s({uniforms:{...K,uStarOn:{value:0},uStarFree:{value:0},uGridC:{value:new o(0,0,I-ye/2)},uPxScale:{value:900},uNarrowR:{value:0},uStarCol:{value:new o(...L.law)}},vertexShader:wt+ot,fragmentShader:Tt+lt})),In=new t(Pn,Fn);In.frustumCulled=!1,In.visible=!1,In.renderOrder=3,H.add(In);let Ln=new C;{let e=Zt.skyStars,t=Ft.filter(e=>e.cluster<0),n=new Float32Array(e*4),r=new Float32Array(e*4),i=new Float32Array(e*4);for(let a=0;a<e;a++){let e=t[a%t.length];n.set([e.col,e.row,e.rand[0],e.rand[1]],a*4),r.set([e.rand[2],e.rand[3],Jt(),Jt()],a*4),i.set([Jt(),Jt(),Jt(),Jt()],a*4)}Ln.setAttribute(`position`,new p(new Float32Array(e*3),3)),Ln.setAttribute(`aBlk`,new p(n,4)),Ln.setAttribute(`aBlk2`,new p(r,4)),Ln.setAttribute(`aSeed`,new p(i,4)),Ln.setAttribute(`aMot`,new p(new Float32Array(e*4),4)),Ln.setAttribute(`aMotG`,new p(new Float32Array(e*3),3))}let Rn={uMotA:{value:new o},uMotR:{value:new o(1,0,0)},uMotU:{value:new o(0,1,0)},uMotN:{value:new o(0,0,1)},uMotF:{value:0},uMotLang:{value:0},uMote:{value:N.mote}},zn=Ot(new s({uniforms:{...K,uPxScale:Fn.uniforms.uPxScale,...Rn},vertexShader:wt+st,fragmentShader:Tt+ct})),Bn=new t(Ln,zn);Bn.frustumCulled=!1,Bn.visible=!1,Bn.renderOrder=3,H.add(Bn);let Vn=new C;{let e=A.n.high,t=new Float32Array(A.galaxies+e.near+e.mid+e.far);for(let e=0;e<t.length;e++)t[e]=e;Vn.setAttribute(`aId`,new p(t,1))}let Hn=Ot(new s({uniforms:{...K,...Dt,uLay:{value:new c},uBox:{value:new c(-1,-1,1,1)},uSpan:{value:new c(-1,1,.002,60)},uStarIn:{value:0},uDeepIn:{value:0},uDpr:{value:1},uScreenH:q.uniforms.uScreenH,uLook:{value:new a},uFin:q.uniforms.uFin},vertexShader:wt+je+Me+Pe+Ie,fragmentShader:Tt+Le}));Hn.blendDst=203;let Un=new t(Vn,Hn);Un.frustumCulled=!1,Un.visible=!1,Un.renderOrder=2,H.add(Un);let Wn=new d(kt,new s({uniforms:Dt,vertexShader:He,fragmentShader:je+Pe+Fe,depthTest:!1,depthWrite:!1}));Wn.frustumCulled=!1;let Gn=4,Kn=()=>4-Gn;function qn(){let e=Math.round(Et.width*Gn/4),t=Math.round(Et.width*(Gn+1)/4);Gn++,Et.scissor.set(e,0,t-e,Et.height),Et.scissorTest=!0;let n=j.autoClear;j.autoClear=!1,j.setRenderTarget(Et),j.render(Wn,U),j.setRenderTarget(null),j.autoClear=n}let Jn=new m,Yn=new l(1,1);Jn.setIndex(Yn.getIndex()),Jn.setAttribute(`position`,Yn.getAttribute(`position`)),Jn.setAttribute(`aId`,new T(new Float32Array([0,1,2,3,4,5,6,7]),1)),Jn.instanceCount=8;let Xn=Array.from({length:8},()=>new c),Zn=Array.from({length:8},()=>new c),Qn=Array.from({length:8},()=>new a(1,1)),$n=Ot(new s({uniforms:{...K,uGP:{value:Xn},uGC:{value:Zn},uGS:{value:Qn},uRound:{value:0}},vertexShader:wt+ft,fragmentShader:Tt+pt})),er=new d(Jn,$n);er.frustumCulled=!1,er.renderOrder=7,H.add(er);let tr=new C;{let e=Zt.dust,t=new Float32Array(e*4),n=7,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff;for(let n=0;n<e*4;n++)t[n]=r();tr.setAttribute(`position`,new p(new Float32Array(e*3),3)),tr.setAttribute(`aSeed`,new p(t,4))}let nr=Ot(new s({uniforms:{...K,uBox:{value:new o(34,20,150)},uPxScale:{value:800}},vertexShader:wt+mt,fragmentShader:Tt+ht}));nr.blending=2;let rr=new t(tr,nr);rr.frustumCulled=!1,rr.renderOrder=8,H.add(rr);let ir=Nt({scene:H,textScene:xt,U:K,depth:()=>W?.depthTexture??null,mirrorOnly:G,hwDepth:E,idle:async()=>{for(;r.busy?.();)await new Promise(e=>requestAnimationFrame(e))}}),ar=Rt({dust:ir,poseCam:(e,t,n)=>ci(e,t,n),size:()=>J,reduced:r.reduced,textDpr:()=>W?ze:V,nebTint:e=>ui(e)}),or=!/[?&]still\b/.test(location.search),sr=r.globe?Ae({canvas:r.globe,reduced:r.reduced,freezeT:r.freezeT??null}):null;function cr(){sr?.setTier(z);let e=oe[z];en.geometry.instanceCount=e.sun,nn.geometry.instanceCount=e.ring,an.geometry.instanceCount=e.whale,sn.geometry.instanceCount=e.arm,_n.instanceCount=e.flares,Pn.setDrawRange(0,e.stars),Ln.setDrawRange(0,e.skyStars);{let e=A.n[z],t=A.galaxies;Hn.uniforms.uLay.value.set(t,t+e.near,t+e.near+e.mid,t+e.near+e.mid+e.far),Vn.setDrawRange(0,t+e.near+e.mid+e.far)}q.uniforms.uNebQ.value=e.nebula,tr.setDrawRange(0,e.dust),V=B??Math.min(window.devicePixelRatio||1,Ne(z)),ze=B??Math.max(V,Math.min(window.devicePixelRatio||1,N.textDprMax[z])),ir.setBudget(N.tierK[z])}cr(),E&&B==null&&r.tier==null&&R&&(V=Math.min(V,R.dpr));let J={w:1,h:1},lr=.3,ur=.3,dr=1,fr=0;function pr(){let e=parseFloat(getComputedStyle(u).getPropertyValue(`--monof`));return e>0?e:.38}function mr(e=!1){let t=Math.max(1,u.clientWidth),n=Math.max(1,u.clientHeight);if(!e&&t===J.w&&Math.abs(n-J.h)<120)return;let r=t!==J.w||n!==J.h;J={w:t,h:n},dr=t/n,fr=Gt((1-dr)/.54);let i=pr();lr=240/(2*xe*i),ur=Math.max(lr,175/(900*dr)*.86),U.aspect=dr,j.setPixelRatio(W?ze:V),j.setSize(t,n,!1);let a=Math.round(t*V),o=Math.round(n*V);if(W&&(W.width!==a||W.height!==o)){let e=W;W=gt(a,o),bt.uniforms.tColor.value=W.texture,e.depthTexture?.dispose(),e.dispose()}r&&ar.markDirty(),q.uniforms.uRes.value.set(a,o),q.uniforms.uScreenH.value=o,bn.set(a,o);let s=oe[z].refl;At.setSize(Math.max(2,Math.round(a*s)),Math.max(2,Math.round(o*s))),Fn.uniforms.uNarrowR.value=fr}new ResizeObserver(()=>mr()).observe(u),window.addEventListener(`orientationchange`,()=>setTimeout(()=>mr(!0),250)),mr(!0),j.clear();let hr=r.startP!=null&&r.freezeP==null?Gt(r.startP,1,7):null,gr=hr??1,_r=hr??1,Y=r.reduced||r.freezeP!=null||hr!=null?1:0,vr=-1,yr=null,br=0,xr=r.freezeT??3,X=r.freezeP??hr??+!!r.reduced,Z=Ce(X,xr,{narrow:fr,aspect:dr,tanV:lr,tanAct:ur},cn),Sr=-1,Cr={tall:1,band:-.33};function wr(e,t){Cr.tall=+!!e,Cr.band=t}function Tr(e){gr=Gt(e,1,7),Y<1&&gr>1.02&&Dr==null&&Er()}function Er(){yr||Y>=1||(yr={from:Y,t0:performance.now()},ca())}let Dr=null;function Or(e){if(e==null){if(Dr==null)return;Dr=null,_r=Math.max(1,X),Y<1&&(yr={from:Y,t0:performance.now()},ca())}else r.freezeP??(Dr=Gt(e,0,7),yr=null)}function kr(e){r.freezeP??(Dr=null,X=Gt(e,0,7),_r=gr=Gt(e,1,7),X>=1&&(Y=1,yr=null),br=0)}function Ar(){br=performance.now()+240,Ta?.()}function jr(e){let t=k[0];for(let n of k)Math.abs(n-e)<Math.abs(t-e)&&(t=n);return t}let Mr=new a,Nr=new a;function Pr(e,t){Nr.set(Gt(e,-1,1),Gt(t,-1,1))}let Fr=null;function Ir(e,t,n,i=1){return new Promise(a=>{r.reduced?a():Fr={to:new o(...e),t0:performance.now(),ms:t,hold:i,resolve:a,onProgress:n}})}function Lr(){Fr=null,K.uExposure.value=Oe}let Rr=new o;function zr(e,t=U){return Rr.set(e[0],e[1],e[2]).project(t),{x:(Rr.x+1)/2*J.w,y:(1-Rr.y)/2*J.h,front:Rr.z<1&&Rr.z>-1}}let Br=()=>({x:0,y:0,r:0,front:!1}),Vr={ok:!1,sun:Br(),ring:Br(),whale:Br(),arm:Br(),arcs:[]},Hr=new o;new o;function Ur(e,t,n=U){let r=zr(e,n);Hr.setFromMatrixColumn(n.matrixWorld,0).multiplyScalar(t);let i=zr([e[0]+Hr.x,e[1]+Hr.y,e[2]+Hr.z],n);return Math.hypot(i.x-r.x,i.y-r.y)}function Wr(e,t,n,r=U){let i=zr(t,r);e.x=i.x,e.y=i.y,e.front=i.front,e.r=Ur(t,n,r)}function Gr(e,t,n=Z){let r=n.orbits[e],i=t*Math.PI*2,a=Te(r.q,[r.R*Math.cos(i),0,r.R*Math.sin(i)]);return[r.c[0]+a[0],r.c[1]+a[1],r.c[2]+a[2]]}function Kr(e,t=U,n=Vr){if(n.ok=e.fam>.5,n.ok){Wr(n.sun,e.sun.c,46*e.sun.scale*1.25,t),Wr(n.arm,e.arm.c,66*e.arm.scale*1.08,t);{let r=n.ring;Wr(r,e.ring.c,175*e.ring.scale,t);let i=[],a=0;for(let n=0;n<24;n++){let o=n/24*Math.PI*2,s=Te(e.ring.rot,[175*e.ring.scale*Math.cos(o),0,175*e.ring.scale*Math.sin(o)]),c=zr([e.ring.c[0]+s[0],e.ring.c[1]+s[1],e.ring.c[2]+s[2]],t);i.push(c.x,c.y),a=Math.max(a,Math.hypot(c.x-r.x,c.y-r.y))}r.pts=i,r.r=a}{let r=n.whale,i=300*e.whale.scale,a=Te(e.whale.rot,[i*.5,0,0]),o=e.whale.c,s=zr([o[0]+a[0],o[1]+a[1],o[2]+a[2]],t),c=zr([o[0]-a[0],o[1]-a[1],o[2]-a[2]],t);r.ax=s.x,r.ay=s.y,r.bx=c.x,r.by=c.y,r.x=(s.x+c.x)/2,r.y=(s.y+c.y)/2,r.front=s.front&&c.front,r.r=Ur(o,i*.1,t)}n.arcs.length=0,e.orbits.forEach((r,i)=>{if(r.draw<=.01||r.I<=.01)return;let a=[],o=[],s=Math.max(2,Math.ceil(r.draw*96));for(let n=0;n<=s;n++){let c=n/s*r.draw,l=zr(Gr(i,c,e),t);l.front&&(a.push(c),o.push(l.x,l.y))}n.arcs.push({j:i,u:a,pts:o})})}}let qr=new O(33,1,1,6e3),Jr={ok:!1,sun:Br(),ring:Br(),whale:Br(),arm:Br(),arcs:[]};function Yr(e){let t=ci(e,qr);return Kr(t,qr,Jr),{marks:Jr,state:t,cam:qr}}let Xr=0,Zr=[0,0,0,0,0],Qr=-1;function $r(e){Qr=e}function ei(e){let t=St[e];return[(t.x+t.z)/2,(t.y+t.w)/2,I]}new g,new g;let ti=new D,ni=new o,ri=new o,ii=(e,t)=>e.fromArray(ve(t));function ai(e,t,n,r){return ti.set(n[0],n[1],n[2],n[3]),e.compose(ni.set(t[0],t[1],t[2]),ti,ri.set(r,r,r))}function oi(e,t){let n=St[e],r=1e9,i=1e9,a=-1e9,o=-1e9,s=U.position;for(let[e,t]of[[n.x,n.y],[n.z,n.y],[n.x,n.w],[n.z,n.w]]){let n=e<0?-1:1,c=-n*K.uOpen.value,l=n*me/2,u=l+Math.cos(c)*(e-l),d=I-Math.sin(c)*(e-l),f=(I-s.z)/(d-s.z),p=s.x+(u-s.x)*f,m=s.y+(t-s.y)*f;r=Math.min(r,p),a=Math.max(a,p),i=Math.min(i,m),o=Math.max(o,m)}t.set(r,i,a,o)}function si(e,t){let n=U.position,r=t[0]-n.x,i=t[1]-n.y,a=t[2]-n.z,o=Math.cos(e.pitch),s=Math.sin(e.pitch),c=o*i+s*a,l=-s*i+o*a,u=1/Math.max(-l,1);return[r*u/e.tanV,c*u/e.tanV+e.shift]}function ci(e,t,n=0){let r=Ce(e,xr+n,{narrow:fr,aspect:dr,tanV:P(lr,ur,F(1,1.3,e)),tanAct:ur,tall:Cr.tall,band:Cr.band},cn);return t.aspect=dr,t.position.set(0,r.camY,I+r.camD),t.rotation.set(r.pitch,0,0),t.fov=2*Math.atan(r.tanV)*180/Math.PI,t.updateProjectionMatrix(),t.projectionMatrix.elements[9]=-(2*r.hzf-1),t.projectionMatrixInverse.copy(t.projectionMatrix).invert(),t.updateMatrixWorld(),r}let li=ge.map(e=>re(e));function ui(e){let t=q.uniforms.uNeb.value;if(t<=0||!Z)return[.92,.93,.96];let n=si(Z.fin,e),r=q.uniforms.uNebSrc.value,i=li[4][0]*.05,a=li[4][1]*.05,o=li[4][2]*.05,s=.05;for(let e=0;e<5;e++){let c=r[e],l=Gt((t-c.z)/Math.max(1-c.z,.01));l=l*l*(3-2*l);let u=P(.06,(e===4?1.5:.62)*Gt((Z.fin.aspect+.45)/2.05,.38,1),l),d=Math.hypot(n[0]-c.x,(n[1]-c.y)*1.15),f=Math.exp(-((d/u)**2))*c.w;i+=li[e][0]*f*f,a+=li[e][1]*f*f,o+=li[e][2]*f*f,s+=f*f}i/=s,a/=s,o/=s;let c=Math.max(i,a,o,.001),l=P(0,1,t);return[P(.92,i/c,l),P(.93,a/c,l),P(.96,o/c,l)]}let di=new O(33,1,1,6e3),fi=new o,pi=new o;function mi(e,t){let n=ci(e,di,t-xr),r=e=>(fi.set(e[0],e[1],e[2]).project(di),{x:(fi.x+1)/2*J.w,y:(1-fi.y)/2*J.h,front:fi.z<1&&fi.z>-1}),i=Bt(n,r,(e,t)=>{let n=r(e);pi.setFromMatrixColumn(di.matrixWorld,0).multiplyScalar(t);let i=r([e[0]+pi.x,e[1]+pi.y,e[2]+pi.z]);return Math.hypot(i.x-n.x,i.y-n.y)}),a=r([-me*.62,-2,I]),o=r([me*.62,254.4,I]);return{feet:i,door:{x:Math.min(a.x,o.x),y:Math.min(a.y,o.y),w:Math.abs(o.x-a.x),h:Math.abs(o.y-a.y)},arcs:n.orbits.map(e=>{let t=[];if(e.draw<=.01||e.I<=.01)return t;let n=Math.max(2,Math.ceil(e.draw*96));for(let i=0;i<=n;i++){let a=i/n*e.draw*Math.PI*2,o=Te(e.q,[e.R*Math.cos(a),0,e.R*Math.sin(a)]),s=r([e.c[0]+o[0],e.c[1]+o[1],e.c[2]+o[2]]);s.front&&t.push(s.x,s.y)}return t}),horizon:r([0,0,I-6e4]).y,cam:di,state:n}}function hi(e){return Wt((e,t)=>mi(e,t).feet,{from:e.from??1,to:e.to??7,step:e.step??.05,clocks:e.clocks??[5],built:we,minGap:e.minGap??8})}function gi(e,t,n,r,i=n){q.uniforms.uTextWin.value.set((e*2-1)*dr,1-t*2,Math.max(.1,n*dr*.62),Math.max(.06,r*.9)),_i={cx:e,cy:t,w:i,h:Math.max(.067,r)}}let _i={cx:.5,cy:.6,w:.5,h:.15},vi=new o;function yi(e,t,n){vi.set(e/J.w*2-1,1-t/J.h*2,.5).unproject(U).sub(U.position);let r=Math.cos(n.pitch),i=Math.sin(n.pitch),a=Math.max(.05,vi.y*i-vi.z*r);return[vi.x/a,(vi.y*r+vi.z*i)/a]}let bi=``;function xi(e){let t=[J.h,e.aspect,e.tanV,e.shift,e.pitch,Cr.tall].join();if(t===bi)return;bi=t;let n=Re(e,J.h,Cr.tall>=.5),[r,i,a,o]=n.haze;Dt.uRiv.value.set(n.heart[0],n.heart[1],n.dir[0],n.dir[1]),Dt.uRivK.value.set(n.bend,n.tail,n.width,1e4),Dt.uHazeB.value.set(r,i,1/a,1/o),Hn.uniforms.uBox.value.set(...n.box),Hn.uniforms.uSpan.value.set(n.span[0],n.span[1],n.pxRad,n.near),q.uniforms.uCssPx.value=n.pxRad;let s=A.haze[z],c=Math.min(V*.8/n.pxRad,s/a,s/2/o);Et.setSize(Math.max(8,Math.round(a*c)),Math.max(8,Math.round(o*c))),Gn=0}let Si=[null,null,null,null,null],Ci=Si.map(()=>({x:0,y:0,w:0,h:0,on:0}));function wi(e){for(let t=0;t<5;t++)Si[t]=e[t]??null}function Ti(e,t){let n=e.fin,i=2*n.tanV/J.h,a=Dt.uWin.value,o=_i,s=(e,t,n,r,i,a=1)=>e.set(t,n,1/Math.max(1e-4,a*(r+.022)),1/Math.max(1e-4,a*(i+.022)));s(a[0],(o.cx*2-1)*n.aspect*n.tanV,(1-o.cy*2-n.shift)*n.tanV,o.w*n.aspect*n.tanV,o.h*n.tanV);let c=r.freezeT!=null||r.reduced?1:1-Math.exp(-t/.5);for(let e=0;e<5;e++){let t=Si[e],r=Ci[e];if(t){let e=r.on<.02?1:c;r.x=P(r.x,((t.x+t.w/2)/J.w*2-1)*n.aspect*n.tanV,e),r.y=P(r.y,(1-2*(t.y+t.h/2)/J.h-n.shift)*n.tanV,e),r.w=P(r.w,t.w/2*i,e),r.h=P(r.h,t.h/2*i,e)}r.on=P(r.on,+!!t,c),s(a[e+1],r.x,r.y,r.w,r.h,r.on)}if(Vr.ok&&Vr.whale.ax!=null){let e=yi(Vr.whale.ax,Vr.whale.ay,n),t=yi(Vr.whale.bx,Vr.whale.by,n);Dt.uWhale.value.set(e[0],e[1],t[0],t[1]),Dt.uRivK.value.w=1/(Vr.whale.r*i+.016);let r=yi(Vr.sun.x,Vr.sun.y,n),o=Vr.sun.r*1.15*i;s(a[6],r[0],r[1],o,o)}Hn.uniforms.uDpr.value=V,Hn.uniforms.uLook.value.set(Mr.x,Mr.y)}function Ei(e,t,n){let i=Sr>=0&&!r.reduced&&r.freezeT==null?1+.028*Math.sin((t-Sr)/7e3*Math.PI*2):1;for(let t=0;t<5;t++){let i=+(Qr===t&&e.fam>.5);Zr[t]+=(i-Zr[t])*(r.reduced?1:1-Math.exp(-n/.09))}let a=(e,t)=>1+t*Zr[e];K.uLight.value=e.light*i,K.uLightCol.value.set(...e.lightCol),K.uOpen.value=e.open,K.uDawn.value=e.dawn,K.uFlood.value=e.flood,K.uDark.value=e.dark;for(let t=0;t<6;t++){let n=e.lights[t];K.uLights.value[t].set(n.p[0],n.p[1],n.p[2],Math.max(1,n.r)),K.uLightC.value[t].set(n.c[0],n.c[1],n.c[2],n.path)}for(let t=0;t<5;t++){oi(t,K.uHole.value[t]);let n=Ct[t],r=e.holeWhite;K.uHoleCol.value[t].set(P(n[0],1,r),P(n[1],1,r),P(n[2],1,r),e.hole[t]),Vt.uniforms.uOut.value[t]=e.out[t]}let o=Vt.uniforms.uOutTo.value;o[0].set(...e.sun.c),o[1].set(Se[0],90,Se[2]+157.5),o[2].set(0,150,I+60),o[3].set(...e.arm.point),o[4].set(0,60,I+90),Vt.uniforms.uSeam.value=e.slit,Vt.uniforms.uSlitI.value=e.slitGlow*(e.a[1]<1?1:.5),K.uKai.value=ie(e.P),q.uniforms.uReflOn.value=le(e.P),K.uRise.value=e.rise,K.uCrack.value=e.crack,K.uGone.value=e.gone,K.uSky.value=e.sky,K.uRiseW.value=P(1,.42,fr),K.uFin.value.set(e.fin.pitch,e.fin.tanV,e.fin.aspect,e.fin.shift),Bn.visible=e.rise>.08;let s=q.uniforms;if(s.uCalm.value=e.calm,s.uNeb.value=e.neb,s.uNebI.value=1,e.neb>0){let t=s.uNebSrc.value,n=[e.sun.c,e.ring.c,e.whale.c,e.arm.c,e.orbits[2].c],r=[0,.1,.05,.15,.24],i=[1,1,1,.95,.85];n.forEach((n,a)=>{let o=si(e.fin,n);t[a].set(o[0],o[1],r[a],i[a])})}if(e.P>6){for(xi(e.fin);Kn();)qn();Ti(e,n)}s.uRiver.value=$n.uniforms.uRound.value=ce(A.river,e.P),s.uFine.value=1-ce(A.fine,e.P),Hn.uniforms.uStarIn.value=ce(A.stars,e.P),Hn.uniforms.uDeepIn.value=ce(A.deep,e.P),Un.visible=e.P>A.stars[0],s.uHorizon.value=e.horizon,s.uReach.value=e.reach,s.uShock.value.set(e.shock.c[0],e.shock.c[1],e.shock.c[2],e.shock.r),s.uShockI.value=e.shock.i,s.uGrid.value=e.grid,s.uGridR.value=e.gridR,s.uGap.value=me/2*(1-Math.cos(e.open))+.3,s.uFloodB.value=e.floodB;let c=e.sun.vis>.001;if(en.visible=mn.visible=c,yn.visible=c&&e.sun.ignite>.001&&e.sun.flare>.01,c&&($t.uniforms.uForm.value=e.sun.form,$t.uniforms.uC.value.set(...e.sun.c),$t.uniforms.uScale.value=e.sun.scale,$t.uniforms.uShape.value.set(...e.sun.shape),$t.uniforms.uSpin.value=e.sun.spin,$t.uniforms.uGlow.value=.6,$t.uniforms.uBright.value=a(0,.5),pn.uniforms.uHeat.value=e.sun.heat*e.sun.vis*F(0,.25,e.sun.form),vn.uniforms.uIgnite.value=e.sun.ignite,vn.uniforms.uFlare.value=e.sun.flare),nn.visible=fn.visible=e.ring.vis>.001,nn.visible){tn.uniforms.uForm.value=e.ring.form,tn.uniforms.uC.value.set(...e.ring.c),tn.uniforms.uScale.value=e.ring.scale,ii(tn.uniforms.uRot.value,e.ring.rot),tn.uniforms.uSpin.value=e.ring.spin;let t=K.uKai.value;tn.uniforms.uGlow.value=.55*e.ring.glow+.5*t,tn.uniforms.uEmit.value=(.5*e.ring.glow+1.4*t)*a(1,1.1),tn.uniforms.uBright.value=a(1,.6),dn.uniforms.uGlow.value=.9*e.ring.glow,dn.uniforms.uEmit.value=.35*e.ring.glow;let n=dn.uniforms.uMoon.value,r=dn.uniforms.uMoonHi.value;e.moons.forEach((e,t)=>{n[t].set(e.p[0],e.p[1],e.p[2],e.s),r[t]=e.hi*1.4})}an.visible=e.whale.vis>.001;let l=e.whale.lines>.001||e.whale.stars>.001;if(An.visible=Nn.visible=an.visible&&l,an.visible){let t=rn.uniforms;t.uSwim.value=e.whale.swim,t.uSettle.value=e.whale.settle,t.uC.value.set(...e.whale.c),t.uScale.value=e.whale.scale,ii(t.uWRot.value,e.whale.rot),t.uGlow.value=.75*e.whale.glow,t.uCDark.value=e.whale.dark,t.uWave.value=e.whale.wave,t.uEmit.value=e.whale.emit*a(2,.5),t.uBright.value=a(2,.35);let n=An.material.uniforms;ai(n.uM.value,e.whale.c,e.whale.rot,e.whale.scale),n.uDraw.value=e.whale.lines,n.uLineI.value=.9,n.uWidth.value=.75*V,Mn.uniforms.uReveal.value=e.whale.stars,Mn.uniforms.uPx.value=9*V*Gt(Math.sqrt(e.whale.scale),.5,1.2)}if(sn.visible=e.arm.vis>.001,sn.visible){let t=on.uniforms;t.uForm.value=e.arm.form,t.uBlast.value=e.arm.blast,t.uC.value.set(...e.arm.c),t.uScale.value=e.arm.scale,t.uHeatA.value=e.arm.heat*a(3,.25),t.uGlow.value=.35,t.uBright.value=a(3,.3),ii(t.uRA.value,e.arm.rots[0]),ii(t.uRB.value,e.arm.rots[1]),ii(t.uRC.value,e.arm.rots[2])}e.orbits.forEach((e,t)=>{let n=Tn[t];if(n.visible=e.draw>.001&&e.I>.001,!n.visible)return;let r=n.material.uniforms;ai(r.uM.value,e.c,e.q,e.R),r.uDraw.value=e.draw,r.uLineI.value=e.I*1.1*a(4,.9),r.uWidth.value=.85*V}),In.visible=e.starOn>.001,Fn.uniforms.uStarOn.value=e.starOn,Fn.uniforms.uStarFree.value=e.starFree,Fn.uniforms.uPxScale.value=J.h*V/(2*ur);let u=240*Gt(e.slit);Xn[0].set(0,u/2,I+2,u/2+10),Qn[0].set(40/Math.max(u/2+10,1),1);let d=e.lightCol,f=(e.slitGlow*1.6+e.light*.35*F(.02,.2,e.open))*(1-e.gone);Zn[0].set(P(d[0],1,.6)*f,P(d[1],1,.6)*f,P(d[2],1,.6)*f,1),Xn[1].set(...e.sun.c,c?46*e.sun.scale*2.3:0),Qn[1].set(1,1);let p=1.6*e.sun.heat*e.sun.vis*(1-e.dark)*P(1,.62,e.fam)*a(0,.7);Zn[1].set(L.sun[0]*p,L.sun[1]*p,L.sun[2]*p,2);let m=e.arm.pointI+e.arm.flash*4+.55*e.fam*a(3,.6);Xn[2].set(...e.arm.blast>0?e.arm.c:e.arm.point,m>.002?14+22*e.arm.pointI+230*e.arm.flash+150*e.fam*e.arm.scale:0),Qn[2].set(1,1),Zn[2].set(P(L.fire[0],1,.35)*m,P(L.fire[1],1,.35)*m,P(L.fire[2],1,.35)*m,0);let h=-1,g=0;if(e.moons.forEach((e,t)=>{e.hi>g&&(g=e.hi,h=t)}),h>=0&&g>.01){let t=e.moons[h];Xn[3].set(...t.p,30*t.s),Zn[3].set(L.ring[0]*g*1.2,L.ring[1]*g*1.2,L.ring[2]*g*1.2,0)}else Xn[3].w=0;let _=-1;for(let t=0;t<5;t++)e.hole[t]>.01&&(_=t);if(_>=0&&e.P<_+2.2){let t=K.uHole.value[_],n=e.hole[_]*(1-F(_+1.6,_+2.2,e.P))*.9,r=Ct[_];Xn[4].set((t.x+t.z)/2,(t.y+t.w)/2,I+1.5,46),Zn[4].set(r[0]*n,r[1]*n,r[2]*n,0)}else Xn[4].w=0}let Di=!0,Oi=-1,ki=0,Ai=null,ji=[Vt,$t,tn,rn,on,dn,pn],Mi=[jt,yn,rr,Un],Ni=[],Pi=0,Fi=0,Ii=0,Li=[],Ri=e=>{Li.push(e),Ii++},zi=()=>{let e=Li.shift();try{e?.()}catch(e){console.warn(e)}Fi++},Bi=!1,Vi=0,Hi=0,Ui=-1,Wi=null,Gi=()=>!!Fr||!!r.busy?.(),Ki=[],qi=!E&&j.extensions.has(`KHR_parallel_shader_compile`),Ji=0,Yi=!1;function Xi(e){let t=performance.now();j.setRenderTarget(W);do j.compile(Ki.shift(),U,H);while(Ki.length&&(e||performance.now()-t<8));j.setRenderTarget(null),Ji=performance.now(),Yi=!0}let Zi=e=>j.properties.get(e.material).currentProgram?.isReady()??!0;function Qi(e,t){e.traverse(e=>{let n=e;if((n.isMesh||n.isPoints)&&n.material&&!e.userData.warm){e.userData.warm=!0,qi&&Ki.push(e);for(let n of t)n===`refl`&&Mi.includes(e)||n===`main`&&G.includes(e)||(Ni.push({obj:e,to:n}),Ii++)}})}function $i(e){let t=e.obj,n=t.visible;t.visible=!0;let r=e.to===`refl`?At:e.to===`main`?W:null;r&&(r.scissor.set(0,0,1,1),r.scissorTest=!0),j.setRenderTarget(r),r||(j.setScissorTest(!0),j.setScissor(0,0,1,1));let i=j.autoClear;j.autoClear=!1,e.to===`refl`&&(K.uMirror.value=1);try{j.render(t,U)}catch(e){console.warn(e)}K.uMirror.value=0,j.autoClear=i,r&&(r.scissorTest=!1,r.scissor.set(0,0,r.width,r.height)),j.setRenderTarget(null),j.setScissorTest(!1),t.visible=n,Fi++}let ea=[1.5,2.5,3.88,4.47,5.88,6.5,7],ta=[5.88,6.5,7],Q={done:r.freezeP!=null,i:0,timing:!1,samples:[],cost:null},na=new Uint8Array(4);function ra(){try{if(W)j.readRenderTargetPixels(W,0,0,1,1,na);else{j.setRenderTarget(null);let e=j.getContext();e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,na)}}catch{}}function ia(e,t){let n=ci(e,U);ba(U.fov,n.tanV),Ei(n,performance.now(),0),t&&ra();let r=performance.now();return xa(!1),t&&ra(),performance.now()-r}function aa(){if(!Q.done){ia(ea[Q.i++],!1),Q.i>=ea.length&&(Q.done=!0);return}if(!Q.timing)return;let e=ta[Q.samples.length%ta.length];if(Q.samples.push([e,ia(e,!0)]),Q.samples.length<ta.length*3)return;let t=0;for(let e of ta)t=Math.max(t,ua(Q.samples.filter(t=>t[0]===e).map(e=>e[1])));Q.cost=+t.toFixed(1),Q.timing=!1,Q.samples=[]}let oa=()=>Ni.length+Kn()+(Q.done?0:ea.length-Q.i);function sa(){if(Pi=0,xi(Z.fin),Ki.length&&(Bi||!Gi())){let e=performance.now();if(Xi(Bi||!ki),Pi=performance.now()-e,!Bi)return}else Yi&&=performance.now()-Ji<4e3&&!!j.info.programs?.some(e=>!e.isReady());let e=oa()>0;if(Bi&&(Bi=!1,e)){let e=performance.now();for(;Ni.length;)$i(Ni.shift());for(;Kn();)qn();for(;!Q.done;)aa();ra(),Pi=performance.now()-e,Vi++,Hi+=Pi,Ui=performance.now(),vr+=Pi,yr&&(yr.t0+=Pi),Wi?.(Pi);return}if(!e&&!Li.length&&!Q.timing||Gi()||!$.decided&&ki&1)return;let t=performance.now();if(Ni.length)for(let e=0;e>=0&&Ni.length&&performance.now()-t<8;)e=Yi?Ni.findIndex(e=>Zi(e.obj)):0,e>=0&&$i(Ni.splice(e,1)[0]);else if(Yi)return;else Kn()?qn():Li.length?zi():aa();Pi=performance.now()-t}function ca(){return oa()!==0&&(Bi=!0,!0)}qi&&Ki.push(Wn),Qi(H,[`refl`,`main`]),Qi(xt,[`canvas`]),W&&Qi(_t,[`canvas`]),sr&&Ri(()=>sr.warm());let la=r.tier==null&&B==null&&(!navigator.webdriver||/[?&]adapt\b/.test(location.search))&&!/[?&]hq\b/.test(location.search),$={t0:-1,dts:[],round:0,decided:!la||R!=null,steps:0,idle:[],idleDrops:0,costs:[],log:[]},ua=e=>{let t=[...e].sort((e,t)=>e-t);return t[t.length>>1]??0};function da(){let e=V;if(E){if(z===`low`)return!1;z===`mid`&&V>se.midFallback?V=se.midFallback:(z=z===`high`?`mid`:`low`,cr(),V=Math.min(e,V))}else if(V>1.05)V=Math.max(1,V*.8);else if(z!==`low`)z=z===`high`?`mid`:`low`,cr(),V=Math.min(e,V);else return!1;return ze=Math.max(V,Math.min(window.devicePixelRatio||1,N.textDprMax[z])),mr(!0),!0}let fa=()=>$.costs.length?$.costs[$.costs.length-1]:R?.cost??null;function pa(){try{sessionStorage.setItem(ke,JSON.stringify({tier:z,dpr:V,cost:fa()??void 0}))}catch{}}function ma(e,t){if(!$.decided){if(Gi()){$.dts=[],$.t0=e;return}if(Yi){$.t0=$.t0<0?e:$.t0+t;return}if($.t0<0&&($.t0=e),e-$.t0>_e.skipMs&&Pi<1&&$.dts.push(t),$.dts.length<_e.n&&!($.dts.length>=_e.nMin&&e-$.t0-_e.skipMs>=_e.winMs))return;if(Q.cost==null){Q.timing=!0;return}let n=ua($.dts),r=Q.cost;Q.cost=null,$.costs.push(r);let i=n>($.round===0?_e.slowMs:_e.slow2Ms)||r>($.round===0?_e.heavyMs:_e.heavy2Ms);if($.log.push({at:Math.round(e-vr),median:+n.toFixed(1),cost:r,dpr:V,tier:z,drop:i}),$.dts=[],$.t0=e,i&&$.round<2&&da()&&($.steps++,$.round++,$.round<2))return;$.decided=!0,pa();return}if(!la||E||$.idleDrops>=1)return;if(!(Dr==null&&Y>=1&&Math.abs(gr-_r)<.001&&!Gi())||Pi>=2){$.idle=[];return}if($.idle.push(t),$.idle.length*16.7<_e.idleWinMs)return;let n=ua($.idle);$.idle=[],n>_e.idleMs&&da()&&($.idleDrops++,$.log.push({at:Math.round(e-vr),median:+n.toFixed(1),dpr:V,tier:z,drop:!0}),pa())}let ha=[],ga=0,_a=/[?&]fps\b/.test(location.search)?(()=>{let e=document.createElement(`div`);return e.setAttribute(`aria-hidden`,`true`),e.setAttribute(`data-fps`,``),e.style.cssText=`position:fixed;right:6px;bottom:6px;z-index:2147483647;pointer-events:none;white-space:pre;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;color:#cfe;background:rgba(5,7,14,.72);padding:4px 7px;border-radius:4px;letter-spacing:0`,document.body.appendChild(e),e})():null;function va(){let e=ha.length,t=ha.reduce((e,t)=>e+t,0),n=[...ha].sort((e,t)=>e-t);return{fps:e&&t?+(1e3*e/t).toFixed(1):0,p50:+(n[e>>1]??0).toFixed(1),p95:+(n[Math.floor(e*.95)]??0).toFixed(1),long:ha.filter(e=>e>50).length,n:e,tier:z,dpr:+V.toFixed(2),textDpr:+(W?ze:V).toFixed(2),direct:E,decided:$.decided,steps:$.steps+$.idleDrops,cost:fa(),warmLeft:oa()+Li.length,flushes:Vi}}function ya(e,t){if(ha.push(t),ha.length>120&&ha.shift(),!_a||e-ga<250)return;ga=e;let n=va(),i=r.fpsMore?.()??``;_a.textContent=`${n.fps.toFixed(0)} fps · ${n.p50} ms（95% ${n.p95}）· 长帧 ${n.long}/${n.n}\n${z} · 画面 ${n.dpr}x${E?``:` · 字 ${n.textDpr}x`} · dpr ${+(window.devicePixelRatio||1).toFixed(2)} · ${E?`直画`:`画面图`}${n.cost==null?``:` · 试画 ${n.cost}ms`}${$.decided?``:` · 定档中`}${n.warmLeft?` · 预热剩 ${n.warmLeft}`:``}${i?`\n${i}`:``}`}function ba(e,t){K.uCamPos.value.copy(U.position),K.uPixAng.value=2*Math.tan(e*Math.PI/360)/(J.h*V),q.uniforms.uInvProj.value.copy(U.projectionMatrixInverse),q.uniforms.uCamWorld.value.copy(U.matrixWorld),nr.uniforms.uPxScale.value=J.h*V/(2*t)}function xa(e){q.uniforms.uReflOn.value>0&&Sa(),Ca(e)}function Sa(){let e=oe[z],t=Mi.map(e=>e.visible),n=hn.map(e=>e.visible),r=[...Tn,An].map(e=>e.visible);Mi.forEach(e=>e.visible=!1),G.forEach(e=>e.visible=!!e.userData.want);let i=[...ir.items.values()].map(e=>e.swarm).filter(e=>!!e),a=i.map(e=>e.visible);e.creationRefl||(hn.forEach(e=>e.visible=!1),[...Tn,An].forEach(e=>e.visible=!1),i.forEach(e=>e.visible=!1));for(let e of ji)e.side=1;K.uMirror.value=1,j.setRenderTarget(At),j.setClearColor(0,0),j.clear(!0,!0,!1),j.render(H,U),j.setRenderTarget(null),j.setClearColor(fe,1),K.uMirror.value=0;for(let e of ji)e.side=0;Mi.forEach((e,n)=>e.visible=t[n]),hn.forEach((e,t)=>e.visible=n[t]),[...Tn,An].forEach((e,t)=>e.visible=r[t]),G.forEach(e=>e.visible=!1),i.forEach((e,t)=>e.visible=a[t])}function Ca(e){if(W){if(j.setRenderTarget(W),j.render(H,U),j.setRenderTarget(null),!e)return;j.autoClear=!1,j.render(_t,U),or&&(ir.frame(Math.round(J.w*ze),Math.round(J.h*ze),W.depthTexture,U.near,U.far),j.render(xt,U)),j.autoClear=!0}else j.setRenderTarget(null),j.render(H,U),e&&or&&(ir.frame(Math.round(J.w*V),Math.round(J.h*V),null,U.near,U.far),j.autoClear=!1,j.render(xt,U),j.autoClear=!0)}function wa(e){if(!Di)return;requestAnimationFrame(wa),vr<0&&(vr=e,r.seen&&Y<1&&(yr={from:0,t0:e}),(r.seen&&Y<1||hr!=null)&&(Bi=!0));let t=Oi<0?1e3/60:e-Oi,n=Gt(t/1e3,0,.5);if(Oi=e,ki>0&&(ma(e,t),ya(e,t)),Ea?.(e),Y<1&&Dr==null){let t=Gt((e-vr)/te);yr&&(t=Math.max(t,yr.from+(1-yr.from)*F(0,1,(e-yr.t0)/ue))),Y=t,Y>=1&&Sr<0&&(Sr=e)}else Y>=1&&Sr<0&&(Sr=e);let i=1;if(r.freezeP!=null)X=r.freezeP;else if(Dr!=null)X=Dr,Y<1&&(Y=Math.min(1,Math.max(Y,X)),Y>=1&&(yr=null)),_r=Math.max(1,X),e<br&&(i=0);else if(r.reduced)X=jr(gr);else if(Y<1)X=Y;else{if(e<br)i=0;else{let t=_r;_r+=(gr-_r)*(1-Math.exp(-n/ae)),Math.abs(gr-_r)<1e-4&&(_r=gr),t<4.45&&_r>=4.45&&gr>4.45&&(_r=4.4501,br=e+240,i=0,Ta?.())}X=_r}X>4.45&&X<4.5&&(i=0),r.freezeT==null?r.reduced||(xr+=n*i):xr=r.freezeT,sa();let a={narrow:fr,aspect:dr,tanV:P(lr,ur,F(1,1.3,X)),tanAct:ur,tall:Cr.tall,band:Cr.band};Z=Ce(X,xr,a,cn),K.uTime.value=xr,r.reduced||Mr.lerp(Nr,1-Math.exp(-n*1.6));let o=xr,s=r.reduced?0:.32*Math.sin(o*.031)+.12*Math.sin(o*.077),c=r.reduced?0:.05*Math.sin(o*.047),l=Z.shake>.002?Z.shake*Math.sin(e*.09)*1.4:0,u=Z.tanV,d=2*Z.hzf-1;U.position.set(s+Mr.x*.9,Z.camY+c+Mr.y*.22+l,I+Z.camD),U.rotation.set(Z.pitch,0,0);let f=2*Math.atan(u)*180/Math.PI,p=d;if(Fr){let t=Math.min(Gt((e-Fr.t0)/Fr.ms),Fr.hold),n=t*t*t,r=U.position.clone();U.position.lerpVectors(r,Fr.to,F(0,1,n)*.985);let i=F(.02,.5,t);if(U.lookAt(P(U.position.x,Fr.to.x,i),P(U.position.y,Fr.to.y,i),Math.min(Fr.to.z,U.position.z-1)),f*=P(1,1.4,n),p=P(d,0,F(.2,.9,t)),K.uExposure.value=Oe*(1+3*n*n),Fr.onProgress?.(t),t>=1){let e=Fr.resolve;Fr=null,e()}}U.fov=f,U.updateProjectionMatrix(),U.projectionMatrix.elements[9]=-p,U.projectionMatrixInverse.copy(U.projectionMatrix).invert(),U.updateMatrixWorld(),ba(f,u),Ei(Z,e,n);let m=performance.now();Kr(Z),Xr+=(performance.now()-m-Xr)*.05;let h=performance.now();Da?.(Z,X),ar.setFast(Dr!=null),or&&ja&&ar.frame(Z,X,U,e,n);let g=ir.items.get(`motto`);g&&or&&ja?(Rn.uMotA.value.copy(g.u.uAnchor.value),Rn.uMotR.value.copy(g.u.uRight.value),Rn.uMotU.value.copy(g.u.uUp.value),Rn.uMotN.value.copy(g.u.uNorm.value),Rn.uMotF.value=g.vis?g.u.uF.value*(g.kaiZh?1-ar.lang:1):0,Rn.uMotLang.value=g.kaiZh?0:ar.lang):Rn.uMotF.value=0,Oa+=(performance.now()-h-Oa)*.05,xa(!0),ki++,Ai?.(Z,X),sr?.frame(r.freezeT!=null||r.reduced?0:Gt(t/1e3,0,2))}let Ta=null,Ea=null,Da=null,Oa=0;requestAnimationFrame(wa);function ka(e){e?Di=!1:Di||(Di=!0,Oi=-1,requestAnimationFrame(wa))}document.addEventListener(`visibilitychange`,()=>ka(document.hidden));let Aa=0;x.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),Di=!1,Aa=window.setTimeout(()=>r.onLost?.(),3e3)}),x.addEventListener(`webglcontextrestored`,()=>{clearTimeout(Aa),bi=``,mr(!0),ka(!1)});let ja=!1;async function Ma(e){if(!or)return;for(let t of e)ir.define(t);await ir.build([`wmA`,`wmB`,`a2`,`a3`,`a4`,`a5`,`a6`,`s0`,`s1`,`s2`,`s3`,`s4`,`motto`]),ir.setBudget(N.tierK[z]),ir.syncAtlas(),Qi(H,[`refl`,`main`]),Qi(xt,[`canvas`]);let t=ir.items.get(`motto`);if(t&&t.lay.en&&t.lay.zh){let e=Zt.skyStars,n=t.lay.en.pts,r=t.lay.zh.pts,i=Ln.getAttribute(`aMot`),a=Ln.getAttribute(`aMotG`);for(let t=0;t<e&&t*3+2<n.length;t++){let e=t%N.mottoEvery[1]<N.mottoEvery[0];i.setXYZW(t,n[t*3],n[t*3+1],r[t*3],r[t*3+1]),a.setXYZ(t,+!!e,n[t*3+2],r[t*3+2])}i.needsUpdate=!0,a.needsUpdate=!0}for(;Ni.length;)await new Promise(e=>requestAnimationFrame(e));ja=!0,ar.relayout()}return{canvas:x,renderer:j,camera:U,words:ar,stardust:ir,globe:sr,buildText:Ma,setTarget:Tr,fastForward:Er,setParallax:Pr,project:zr,clusterPoint:ei,orbitPoint:Gr,enter:Ir,reset:Lr,drive:Or,jump:kr,hitstop:Ar,setHot:$r,setPhone:wr,layout:()=>mr(!0),setTextBox:gi,setNameBoxes:wi,fit:()=>mr(),get P(){return X},get state(){return Z},get opener(){return Y},get driven(){return Dr!=null},get marks(){return Vr},marksAt:mi,overlapScan:hi,get phoneLay(){return{...Cr}},built:we,gapBox:Ut,get measureMs(){return Xr},set onFrame(e){Ai=e},set onHitstop(e){Ta=e},set onPreFrame(e){Ea=e},set onPlace(e){Da=e},get wordsMs(){return Oa},get textDpr(){return W?ze:V},get rt(){return!!W},get rtInfo(){return W?{w:W.width,h:W.height,id:W.texture.id,dpr:V,cw:J.w,ch:J.h}:null},setTextOn(e){or=e},q:()=>({decided:$.decided,steps:$.steps+$.idleDrops,log:[...$.log],adaptive:la,saved:!!R,direct:E,warmLeft:oa(),extraLeft:Li.length,warmed:Fi,warmTotal:Ii,probed:Q.done,cost:fa(),flushes:Vi,flushMs:+Hi.toFixed(1),flushAt:Ui,textReady:ja}),warmNow:ca,set onWarmFlush(e){Wi=e},marksFor:Yr,get textReady(){return ja},sky:()=>({t:xr,riv:Dt.uRiv.value.toArray(),box:Hn.uniforms.uBox.value.toArray(),span:Hn.uniforms.uSpan.value.toArray(),lay:Hn.uniforms.uLay.value.toArray(),fin:Z.fin,haze:[Et.width,Et.height,Kn()]}),get warmed(){return oa()===0&&Li.length===0&&$.decided&&ja},drop:()=>da(),fps:()=>va(),direct:E,get frames(){return ki},get dpr(){return V},get tier(){return z},get size(){return J}}}export{be as cl,Jt as createGenesis};
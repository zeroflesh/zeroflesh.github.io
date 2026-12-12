import{A as e,D as t,F as n,N as r,O as i,S as a,_ as o,b as s,c,f as l,g as u,i as d,j as f,l as p,o as m,r as h,s as g,t as _,v,y}from"./three.module.CWUM2awt.js";import{t as b}from"./index.astro_astro_type_script_index_0_lang.BK1KrqKE.js";var x=`
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,S=`
#include <packing>
void main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }
`,C=`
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
`,w=e=>`
uniform vec3 u${e}Dir;
uniform vec3 u${e}Col;
uniform mat4 u${e}Mat;
uniform vec4 u${e}P;      // x 深度范围（厘米），yz 每厘米多少 UV，w 光源半径的 tan
uniform vec2 u${e}B;      // x 法线外推（厘米），y 深度偏移（厘米）
uniform sampler2D u${e}Map;
uniform sampler2DShadow u${e}Cmp;
`,ee=`
#include <packing>
${w(`Sun`)}
${w(`Lamp`)}
${w(`Fill`)}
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

const float KNEE = 0.78;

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
`,te=`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,ne=`
uniform sampler2D uPrev;
uniform sampler2D uCur;
uniform float uW;
varying vec2 vUv;
void main() { vec4 a = texture2D(uPrev, vUv), b = texture2D(uCur, vUv); gl_FragColor = a + (b - a) * uW; }
`,re=`
uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(uTex, vUv); }
`,ie=.78;function ae(e){if(e<=.78)return e;let t=Math.min(.9999,(e-ie)/.21999999999999997);return ie-.21999999999999997*Math.log(1-t)}function oe(e){return e/=255,e<=.04045?e/12.92:((e+.055)/1.055)**2.4}function se(e){let t=new h;return t.setAttribute(`position`,new c(e.p,3)),t.setAttribute(`normal`,new c(e.n,3)),e.c&&t.setAttribute(`aC`,new c(e.c,4)),t.setIndex(e.i),t.computeBoundingBox(),t.computeBoundingSphere(),t}var ce={k:1,bleed:1},T=e=>Math.max(3,Math.round(e*ce.k));function E(e){let t=[];for(let n=0;n<e.i.length;n+=3)t.push(e.i[n],e.i[n+2],e.i[n+1]);return D(e,{p:e.p,n:e.n.map(e=>-e),i:t,c:e.c})}function D(...e){let t=t=>[].concat(...e.map(t)),n=e[0].i.slice(),r=e[0].p.length/3;for(let t=1;t<e.length;t++){let i=e[t].i;for(let e=0;e<i.length;e++)n.push(i[e]+r);r+=e[t].p.length/3}let i={p:t(e=>e.p),n:t(e=>e.n),i:n};return e.some(e=>e.c)&&(i.c=t(e=>e.c??Array.from({length:e.p.length/3*4},(e,t)=>t%4==3?0:1))),i}function O(e,t){let[n,r,i]=t.s??[1,1,1],[a,o,s]=t.t??[0,0,0],c=Math.cos(t.rx??0),l=Math.sin(t.rx??0),u=Math.cos(t.ry??0),d=Math.sin(t.ry??0),f=Math.cos(t.rz??0),p=Math.sin(t.rz??0),m=f*u,h=f*d*l-p*c,g=f*d*c+p*l,_=p*u,v=p*d*l+f*c,y=p*d*c-f*l,b=-d,x=u*l,S=u*c,C=e.p,w=e.n,ee=C.length,te=[],ne=[];for(let e=0;e<ee;e+=3){let t=C[e]*n,c=C[e+1]*r,l=C[e+2]*i;te.push(m*t+h*c+g*l+a,_*t+v*c+y*l+o,b*t+x*c+S*l+s)}for(let e=0;e<ee;e+=3){let t=w[e]/n,a=w[e+1]/r,o=w[e+2]/i,s=Math.sqrt(t*t+a*a+o*o)||1;ne.push((m*t+h*a+g*o)/s,(_*t+v*a+y*o)/s,(b*t+x*a+S*o)/s)}return{p:te,n:ne,i:e.i,c:e.c}}function k(e,t=6){let n=[];for(let r=0;r<e.length;r++){let[i,a,o]=e[r];if(r===0||r===e.length-1||o<=0){n.push([i,a]);continue}let[s,c]=e[r-1],[l,u]=e[r+1],d=s-i,f=c-a,p=l-i,m=u-a,h=Math.hypot(d,f),g=Math.hypot(p,m);d/=h,f/=h,p/=g,m/=g;let _=d*p+f*m,v=Math.acos(Math.max(-1,Math.min(1,_)))/2,y=Math.min(o/Math.tan(v),h*.49,g*.49),b=y*Math.tan(v),x=[i+d*y,a+f*y],S=[i+p*y,a+m*y],C=d+p,w=f+m,ee=Math.hypot(C,w)||1;C/=ee,w/=ee;let te=b/Math.sin(v),ne=i+C*te,re=a+w*te,ie=Math.atan2(x[1]-re,x[0]-ne),ae=Math.atan2(S[1]-re,S[0]-ne)-ie;for(;ae>Math.PI;)ae-=2*Math.PI;for(;ae<-Math.PI;)ae+=2*Math.PI;for(let e=0;e<=t;e++){let r=ie+e/t*ae;n.push([ne+Math.cos(r)*b,re+Math.sin(r)*b])}}return n}function A(e,t=64,n){t=T(t);let r=[],i=[],a=[],o=e.length,s=e.map((t,n)=>{let r=e[Math.max(0,n-1)],i=e[Math.min(o-1,n+1)],a=i[0]-r[0],s=i[1]-r[1],c=Math.hypot(a,s)||1;return a/=c,s/=c,[s,-a]}),c=t+1,l=[],u=[];for(let e=0;e<=t;e++){let n=e/t*Math.PI*2;l.push(Math.cos(n)),u.push(Math.sin(n))}for(let a=0;a<o;a++){let[c,d]=e[a],[f,p]=s[a],m=a/(o-1);if(!n||c<=1e-4)for(let e=0;e<=t;e++)r.push(c*l[e],d,c*u[e]),i.push(f*l[e],p,f*u[e]);else for(let e=0;e<=t;e++){let a=e/t*Math.PI*2,o=l[e],s=u[e],h=.001,g=n(a,m),_=c*g,v=c*(n(a+h,m)-g)/h,y=o*v-s*_,b=s*v+o*_,x=Math.abs(f)/(Math.sqrt(y*y+b*b)||1);r.push(_*o,d,_*s),i.push(b*x,p,-y*x)}}for(let e=0;e<o-1;e++)for(let n=0;n<t;n++){let t=e*c+n,r=t+1,i=t+c,o=i+1;a.push(t,i,r,r,i,o)}return{p:r,n:i,i:a}}function le(e,t,n,r,i=5){let a=[Math.max(0,e/2-r),Math.max(0,t/2-r),Math.max(0,n/2-r)],o=[],s=[],c=[],l=e=>{let t=[];for(let n=0;n<=i;n++)t.push(-e-r*Math.tan(Math.PI/4*((i-n)/i)));for(let n=0;n<=i;n++)t.push(e+r*Math.tan(Math.PI/4*(n/i)));return t};for(let[e,t,n,i]of[[0,1,2,1],[0,2,1,-1],[1,2,0,1],[1,0,2,-1],[2,0,1,1],[2,1,0,-1]]){let u=o.length/3,d=l(a[t]),f=l(a[n]);for(let c=0;c<d.length;c++)for(let l=0;l<f.length;l++){let u=[0,0,0];u[e]=i*(a[e]+r),u[t]=d[c],u[n]=f[l];let p=[0,1,2].map(e=>Math.max(-a[e],Math.min(a[e],u[e]))),m=u[0]-p[0],h=u[1]-p[1],g=u[2]-p[2],_=Math.hypot(m,h,g)||1;m/=_,h/=_,g/=_,o.push(p[0]+m*r,p[1]+h*r,p[2]+g*r),s.push(m,h,g)}let p=f.length;for(let e=0;e<d.length-1;e++)for(let t=0;t<p-1;t++){let n=u+e*p+t;c.push(n,n+p,n+1,n+1,n+p,n+p+1)}}return{p:o,n:s,i:c}}function ue(e,t,n,r,i=()=>[1,1],a=!0){let o=[],s=[],c=[],l=n.length,u=n.map((e,t)=>{let r=n[(t-1+l)%l],i=n[(t+1)%l],a=i[0]-r[0],o=i[1]-r[1],s=Math.hypot(a,o)||1;return a/=s,o/=s,[o,-a]}),d=t=>{let n=.001,r=e(Math.max(0,t-n)),i=e(Math.min(1,t+n)),a=[i[0]-r[0],i[1]-r[1],i[2]-r[2]],o=Math.hypot(...a)||1;return[a[0]/o,a[1]/o,a[2]/o]};for(let a=0;a<=r;a++){let c=a/r,[f,p,m]=e(c),[[h,g,_],[v,y,b]]=t(c,d(c)),[x,S]=i(c);for(let e=0;e<l;e++){let t=n[e][0]*x,r=n[e][1]*S;o.push(f+h*t+v*r,p+g*t+y*r,m+_*t+b*r);let i=u[e][0]/x,a=u[e][1]/S,c=h*i+v*a,l=g*i+y*a,d=_*i+b*a,C=Math.sqrt(c*c+l*l+d*d)||1;s.push(c/C,l/C,d/C)}}for(let e=0;e<r;e++)for(let t=0;t<l;t++){let n=e*l+t,r=e*l+(t+1)%l,i=n+l,a=r+l;c.push(n,r,i,r,a,i)}if(a)for(let a of[0,1]){let f=a,p=e(f),m=d(f),[h,g]=t(f,m),[_,v]=i(f),y=a?1:-1,b=o.length/3,x=(e,t)=>{for(let r=0;r<l;r++){let[i,a]=n[r];o.push(p[0]+(h[0]*i*_+g[0]*a*v)*e+m[0]*t*y,p[1]+(h[1]*i*_+g[1]*a*v)*e+m[1]*t*y,p[2]+(h[2]*i*_+g[2]*a*v)*e+m[2]*t*y);let c=u[r][0]*e,l=u[r][1]*e,d=[h[0]*c+g[0]*l+m[0]*y*(1-e),h[1]*c+g[1]*l+m[1]*y*(1-e),h[2]*c+g[2]*l+m[2]*y*(1-e)],f=Math.hypot(...d)||1;s.push(d[0]/f,d[1]/f,d[2]/f)}},S=Math.min(...n.map(e=>Math.abs(e[1])))*v;x(.7,S*.3);let C=o.length/3;o.push(p[0]+m[0]*S*.6*y,p[1]+m[1]*S*.6*y,p[2]+m[2]*S*.6*y),s.push(m[0]*y,m[1]*y,m[2]*y);let w=a?r*l:0;for(let e=0;e<l;e++){let t=w+e,n=w+(e+1)%l,r=b+e,i=b+(e+1)%l;a?c.push(t,n,r,n,i,r,r,i,C):c.push(t,r,n,n,r,i,r,C,i)}}return{p:o,n:s,i:c}}function de(e,t=16){let n=[];for(let r=0;r<t;r++){let i=r/t*Math.PI*2;n.push([Math.cos(i)*e,Math.sin(i)*e])}return n}function fe(e,t,n=0,r=Math.PI*2,i=64,a=16){let o=Math.abs(r-n)>=Math.PI*2-1e-6;return ue(t=>{let i=n+(r-n)*t;return[Math.cos(i)*e,Math.sin(i)*e,0]},e=>{let t=n+(r-n)*e;return[[0,0,1],[Math.cos(t),Math.sin(t),0]]},de(t,a),i,void 0,!o)}function j(e,t){let n=Math.cos(t),r=Math.sin(t),i=e.p,a=1/0,o=-1/0;for(let e=0;e<i.length;e+=3){let t=i[e]*n+i[e+2]*r;t<a&&(a=t),t>o&&(o=t)}return[a,o]}function M(e,t=e*.2237,n=T(9)){let r=e/2,i=[[[0,1.528665],[0,1.08849296],[0,.86840694],[.07491139,.63149379]],[[.07491139,.63149379],[.16905956,.37282383],[.37282383,.16905956],[.63149379,.07491139]],[[.63149379,.07491139],[.86840694,0],[1.08849296,0],[1.528665,0]]],a=[],o=[];for(let e=0;e<4;e++)i.forEach((i,s)=>{for(let c=+!!s;c<=n;c++){let s=c/n,l=1-s,u=e=>l*l*l*i[0][e]+3*l*l*s*i[1][e]+3*l*s*s*i[2][e]+s*s*s*i[3][e],d=e=>l*l*(i[1][e]-i[0][e])+2*l*s*(i[2][e]-i[1][e])+s*s*(i[3][e]-i[2][e]),f=r-u(0)*t,p=r-u(1)*t,m=-d(0),h=-d(1);for(let t=0;t<e;t++)[f,p]=[-p,f],[m,h]=[-h,m];let g=Math.hypot(m,h)||1;a.push([f,p]),o.push([h/g,-m/g])}});return e=>({p:a.map(([t,n],r)=>[t-o[r][0]*e,n-o[r][1]*e]),n:o})}function pe(e,t=6,n=0){let r=e.length,i=e.map(([t,n],i)=>{let[a,o]=e[(i+1)%r],s=Math.hypot(a-t,o-n);return[(o-n)/s,(t-a)/s]});return a=>{let o=[],s=[];if(e.forEach(([e,n,c],l)=>{let u=i[(l-1+r)%r],d=i[l],f=Math.max(c,a)/(1+u[0]*d[0]+u[1]*d[1]),p=Math.max(0,c-a),m=e-(u[0]+d[0])*f,h=n-(u[1]+d[1])*f,g=Math.atan2(u[1],u[0]),_=Math.atan2(d[1],d[0])-g;for(;_<0;)_+=Math.PI*2;for(let e=0;e<=t;e++){let n=g+e/t*_,r=Math.cos(n),i=Math.sin(n);o.push([m+r*p,h+i*p]),s.push([r,i])}}),!n)return{p:o,n:s};let c=[],l=[],u=t+1;return o.forEach((e,r)=>{if(c.push(e),l.push(s[r]),r%u!==t)return;let i=o[(r+1)%o.length];for(let t=1;t<=n;t++){let a=t/(n+1);c.push([e[0]+(i[0]-e[0])*a,e[1]+(i[1]-e[1])*a]),l.push(s[r])}}),{p:c,n:l}}}var N=(e,t,n=Math.min(e,t)/2,r=6,i=0)=>pe([[e/2,-t/2,n],[e/2,t/2,n],[-e/2,t/2,n],[-e/2,-t/2,n]],r,i),me=(e,t=56)=>{let n=de(1,T(t));return t=>({p:n.map(([n,r])=>[n*Math.max(0,e-t),r*Math.max(0,e-t)]),n})};function P(e,t,n,r,i=5,a=0){let o=[],s=[],c=[],l=0,u=0,d=(e,t,n,r)=>{if(l=e.p.length,e.p.forEach(([i,a],c)=>{o.push(i,a,t),s.push(e.n[c][0]*n,e.n[c][1]*n,r)}),u++)for(let e=0;e<l;e++){let t=(u-2)*l+e,n=(u-2)*l+(e+1)%l;c.push(t,n,t+l,n,n+l,t+l)}};d(e(0),t,1,0);for(let t=0;t<=i;t++){let a=t/i*Math.PI/2;d(e(r*(1-Math.cos(a))),n-r+r*Math.sin(a),Math.cos(a),Math.sin(a))}let f=e(r),p=0,m=0;for(let[e,t]of f.p)p+=e/l,m+=t/l;for(let e=1;e<=a;e++){let t=1-e/(a+1);d({p:f.p.map(([e,n])=>[p+(e-p)*t,m+(n-m)*t]),n:f.n},n,0,1)}let h=o.length/3,g=h-l;o.push(p,m,n),s.push(0,0,1);for(let e=0;e<l;e++)c.push(g+e,g+(e+1)%l,h);return{p:o,n:s,i:c}}function he(e,t){let n=e.p.slice(),r=e.n.slice(),i=.001;for(let e=0;e<n.length;e+=3){let a=n[e],o=n[e+1],s=r[e+2],c=(t(a+i,o)-t(a-i,o))/(2*i),l=(t(a,o+i)-t(a,o-i))/(2*i);n[e+2]+=t(a,o);let u=r[e]-c*s,d=r[e+1]-l*s,f=Math.hypot(u,d,s)||1;r[e]=u/f,r[e+1]=d/f,r[e+2]=s/f}return{...e,p:n,n:r}}function F(e,t,n,r=0,i=0){let a=e.n.slice();for(let o=0;o<a.length;o+=3)if(a[o+2]>.999){let s=t*(e.p[o]-r)/n,c=t*(e.p[o+1]-i)/n,l=Math.hypot(s,c,1);a[o]=s/l,a[o+1]=c/l,a[o+2]=1/l}return{...e,n:a}}var I=e=>[1,3,5].map(t=>Math.min(1,ae(oe(parseInt(e.slice(t,t+2),16)))/ge)),ge=ae(oe(250));function L(e,t,n,r=n,i=1,a=0){let o=I(n),s=I(r),c=[];for(let n=1;n<e.p.length;n+=3){let r=Math.max(0,Math.min(1,(i-e.p[n])/(i-a)));c.push(o[0]+(s[0]-o[0])*r,o[1]+(s[1]-o[1])*r,o[2]+(s[2]-o[2])*r,t)}return{...e,c}}var R={clay:0,glaze:1,peel:2,enamel:3,lacquer:4,paper:5,leaf:6,ink:7,wood:8,glass:9,flesh:10},_e=.4,z=Math.PI/180,ve=`#E8472B`,B=`#F8F9FA`,ye=(e,t,n=t)=>F(L(P(M(10*ce.bleed),-2,0,_e,6),e,t,n,5,-5),e===R.wood?0:.07,5),V=(e,t,n,r=0,i=0)=>O(e,{rz:i,t:[t,n,r]});function H(e,t=!1){let n=D(...e),r=-14*z,[i,a]=j(n,r);return{m:n,ry:r,x0:-(i+a)/2,z0:2.9,h:10,glyph:t}}function be(){let e=10/1024,t=ye(R.wood,`#F0DDBC`,`#E1C99E`),n=L(he(P(N(640*e,720*e,30*e,5,14),.14,.22,.03,2,14),(t,n)=>{let r=Math.max(0,t/(320*e)*.62+n/(360*e)*.78-.8)/.6;return .5*r*r}),R.paper,`#FBF8F1`),r=(t,n,r,i,a,o)=>L(V(P(N((n-t)*e,i*e,o),.2,.2+(o===void 0?.06:.03),.015,2),((t+n)/2-502)*e,(506-r)*e),R.ink,a),i=O(D(r(241,515,313,34,`#4A3F36`),r(241,624,447.5,24,`#968A7C`),r(241,563,547.5,24,`#968A7C`),...[397,497,597,697,797].map(e=>r(242,762,e,6,`#E2D6C4`,0)),n),{rz:-4*z,t:[-10*e,6*e,0]});return H([U(e),i,t])}function U(e){let t=331.1*e,n=38.25*z,r=[49.5*e,-348.5*e],i=e=>{let n=Math.max(0,Math.min(1,e));return t*n*(1-n)*(.806+.14*n-.4*n*n)},a=e=>.29+.5*((e-.4)/.6)**2,o=(e,o)=>{let s=o*i(e),c=e*t,l=a(e)+.34*Math.abs(s)+.05*o*o*Math.sin(e*8+(o>0?.6:2.4));return[r[0]+c*Math.cos(n)-s*Math.sin(n),r[1]+c*Math.sin(n)+s*Math.cos(n),l]},s=[],c=[],l=[];for(let e of[1,-1]){let t=s.length/3;for(let t=0;t<=26;t++)for(let n=0;n<=5;n++){let r=t/26,i=o(r,n/5*e),a=Math.max(.02,Math.min(.97,r)),l=e*Math.max(.02,n/5-.01),u=o(a,l),d=o(a+.01,l),f=o(a,l+.02*e),p=[d[0]-u[0],d[1]-u[1],d[2]-u[2]],m=[f[0]-u[0],f[1]-u[1],f[2]-u[2]],h=[p[1]*m[2]-p[2]*m[1],p[2]*m[0]-p[0]*m[2],p[0]*m[1]-p[1]*m[0]],g=(Math.hypot(...h)||1)*(h[2]<0?-1:1);h=[h[0]/g,h[1]/g,h[2]/g],s.push(...i),c.push(...h)}for(let n=0;n<26;n++)for(let r=0;r<5;r++){let i=t+n*6+r,a=i+5+1;e>0?l.push(i,a,i+1,i+1,a,a+1):l.push(i,i+1,a,i+1,a+1,a)}}let u=L({p:s,n:c,i:l},R.leaf,`#CE4A10`),d=(e,r,a,s,c,l,u,d)=>{let f=n=>{let c=e+(a-e)*n,l=(r+(s-r)*n)*t,u=i(c),d=o(c,u>1e-4?Math.max(-1,Math.min(1,l/u)):0);return[d[0],d[1],d[2]+.018]},p=[-Math.sin(n+Math.atan2(s-r,a-e)),Math.cos(n+Math.atan2(s-r,a-e)),0];return L(ue(f,()=>[p,[0,0,1]],de(1,8),u,e=>{let t=c+(l-c)*e;return[t,t*.7]}),R.ink,d)},f=[d(-.126,0,.93,0,.046,.026,24,`#F5AA78`)];for(let e of[.301,.501,.701])for(let n of[1,-1]){let r=1;for(;r>.2&&Math.abs(.128*r*t)>.86*i(e+.147*r);)r-=.02;f.push(d(e,0,e+.147*r,n*.128*r,.03,.018,8,`#EC8C5A`))}return D(...f,E(u))}function W(){let e=10/64,t=(t,n,r)=>[(t-32)*e,(32-n)*e,r*e],n=pe([t(50.8,52.8,2.8),t(50.8,30.641,.8),t(32,13.93,.8),t(13.2,30.641,.8),t(13.2,52.8,2.8)],6);return H([L(V(P(N(2.4*e,9.4*e),1.2,1.44,.07,4),0,-6*e),R.glaze,`#FFFFFF`),F(L(V(P(me(6.5*e),.9,1.3,.1,5),0,-6*e),R.enamel,`#EA3C8C`),.1,1,0,-6*e),F(L(P(n,0,1.05,.26,6),R.glaze,`#FFFFFF`),.07,3),ye(R.enamel,`#FF82C2`,`#ED3C8E`)])}function G(){let e=.3125,t=t=>(t-16)*e,n=t=>(16-t)*e;return H([F(L(V(P(N(4*e,4*e,.5*e,4),.94,1.14,.06,4),t(12),n(18.4)),R.enamel,`#BB2D1F`),.1,.6,t(12),n(18.4)),...[9,13.67,18.33,23].map(r=>L(V(P(me(1.15*e,28),.86,1.08,.17,5),t(22),n(r)),R.glaze,`#F4E9CF`)),L(V(P(N(6*e,14*e,.4*e,3),.86,.985,.03,3),t(12),n(15)),R.paper,`#F8F0DA`),F(L(P(N(20*e,22*e,2*e),.56,.92,.12,5),R.lacquer,`#102445`),.09,3.2),L(P(N(20*e-.2,22*e-.2,2*e-.1),0,.6,.02,1),R.paper,`#F1E9D6`),ye(R.enamel,`#E9DFC7`,`#F5EED6`)])}var K={top:`#F7F4EF`,bot:`#DFD9D1`},q=()=>ye(R.glaze,K.top,K.bot);function xe(e,t,n,r,i=1){let a=O(e,{rx:t});return{...O(a,{s:[i,i,n*i],t:r}),n:a.n}}function Se(){let e=A(k([[0,0,0],[1.9,0,.16],[2.05,.26,.12],[2.4,.4,.2],[3.2,1.36,.5],[3.3,1.78,.13],[3,1.78,.13],[2.3,.9,.5],[1.4,.65,.3],[0,.65,0]],4),80,(e,t)=>1+.17*Math.exp(-(((Math.PI-Math.abs(Math.PI-e)-Math.PI)/.26)**2))*Math.max(0,Math.min(1,(t-.42)/.2))*Math.max(0,Math.min(1,(.86-t)/.1))),t=[[1.72,.6]];for(let e=0;e<=16;e++){let n=e/16;t.push([Math.max(0,1.62*(1-n)**.6*(1+.08*Math.sin(n*Math.PI))),.62+n*3.5])}let n=A(t,100,(e,t)=>1-.2*Math.abs(Math.sin(5*e))**.8*(1-t)**.4),r=O(P(N(1.5,1.5,.74),-.17,.17,.16,5),{rx:-Math.PI/2,t:[3.5,1.6,0]}),i=2.35,a=[[0,0,0],[2.25,0,.12]];for(let e=0;e<=16;e++){let t=e/16*Math.PI/2;a.push([i*Math.cos(t),i*.94*Math.sin(t),0])}let o=O(A(k(a,5).filter((e,t,n)=>t===0||Math.hypot(e[0]-n[t-1][0],e[1]-n[t-1][1])>1e-4),80),{rx:-Math.PI/2}),s=P(me(2.15,72),0,.05,.04,3),c=Math.PI/9,l=1.98,u=P(pe([[.22,0,.06],[l*Math.cos(c*.86),-1.98*Math.sin(c*.86),.16],[l,0,.8],[l*Math.cos(c*.86),l*Math.sin(c*.86),.16]],5),.03,.12,.05,3);return H([xe(D(O(O(D(...Array.from({length:9},(e,t)=>L(O(u,{rz:(t+.25)*2*c}),R.flesh,`#FF5C30`)),L(s,R.flesh,`#FFEFE6`),L(o,R.peel,ve)),{rx:Ce}),{rz:-.12,t:[-.04,3.95,1.9]}),L(D(n,e,r),R.glaze,B)),.24,.16,[-.14,-2.95,.66],1.02),q()])}var Ce=50*z;function we(){let e=2.72,t=.92,n=fe(e,.34,0,Math.PI*2,112,18),r=O(A(k([[0,-.2,0],[e,-.2,.1],[e,.1,.1],[0,.1,0]],3),80),{rx:Math.PI/2}),i=[[0,0]];for(let e=0;e<=8;e++){let t=-Math.PI/2+e/8*Math.PI/2;i.push([1.82+.14*Math.cos(t),.16+.16*Math.sin(t)])}for(let e=1;e<=24;e++){let t=e/24*Math.PI/2;i.push([1.96*Math.cos(t)**.86,.16+.34*Math.sin(t)])}let a=O(A(i,80),{rx:.22,t:[0,-3.4800000000000004,0]}),o=A(k([[0,-.3,0],[.8,-.3,.05],[.25,.2,.3],[.25,1.5,.05],[0,1.5,0]],8),36),s=D(xe(V(D(n,r),0,t),0,.9,[0,0,.35]),xe(D(a,V(o,0,-3.12)),0,.34,[0,0,.5])),c=V(P(me(2.58,80),.05,.16,.01,1),0,t),l=(e,n,r)=>L(V(P(N(.42,r),.1,.34,.1,5),e,t+n,0,-.42),R.enamel,ve);return H([V(D(l(-.5,.3,2.1),l(.5,.3,2.1)),0,0,.3),V(L(c,R.glass,`#C3D3E0`,`#EDF3F7`,3.64,-1.8000000000000003),0,0,.3),L(s,R.glaze,B),q()])}function J(){let e=6.5,t=22*z,n=2.25,r=A(k([[0,0,0],[.09,.18,.06],[.36,1.5,.8],[.42,e*.6,1.2],[.46,6.2,.2],[.46,e,.05],[0,e,0]],5),32),i=D(...[1,-1].map(i=>O(r,{rz:i*t,t:[i*e*Math.sin(t),n-e*Math.cos(t),0]}))),a=O(A(k([[0,-.5,0],[.92,-.5,.16],[.92,.5,.16],[0,.5,0]],5),56),{rx:Math.PI/2,t:[0,n,0]}),o=O(A(k([[0,.45,0],[.36,.45,.04],[.36,.64,.08],[0,.64,0]],4),32),{rx:Math.PI/2,t:[0,n,0]}),s=V(A(k([[0,.7,0],[.34,.7,.04],[.3,.98,.2],[.36,1.2,.16],[.36,1.86,.16],[0,1.9,0]],5),32),0,n),c=O(fe(.62*e,.23,-Math.PI/2-t,-Math.PI/2+t,36,14),{t:[0,n,.02]});return H([xe(D(L(D(o,a,i,s),R.glaze,B),L(c,R.enamel,ve)),0,.9,[0,0,.45]),q()])}function Te(){return H([q()],!0)}var Ee={juicer:Se,mirror:we,compass:J,one:be,house:W,book:G},Y=Math.PI/180,X=6.5*Y,De={sun:{r:4.4,size:{high:2048,mid:1536,low:1024}},lamp:{r:7.5,size:{high:1536,mid:1024,low:768}},fill:{r:10,size:{high:1024,mid:768,low:512}}},Oe=new r(Math.sin(-8*Y)*Math.cos(30*Y),Math.sin(30*Y),Math.cos(-8*Y)*Math.cos(30*Y)).normalize(),ke={high:{n:16,per:4},mid:{n:12,per:2},low:{n:6,per:1}},Ae={high:{NB:16,NP:20,NBF:8,NPF:12},mid:{NB:12,NP:14,NBF:6,NPF:9},low:{NB:8,NP:9,NBF:4,NPF:6}};function je(e,t){return new r(Math.sin(e*Y)*Math.cos(t*Y),Math.sin(t*Y),Math.cos(e*Y)*Math.cos(t*Y)).normalize()}var Me=[[11,8,-2.62,1],[33,5,1.22,2],[44,12,-1.11,2],[62,11,-.23,2],[110,9,-.32,2],[223,14,.93,2],[244,9,2.38,2],[266,4,-.24,3],[280,9,-2.43,3],[273,9,.49,1],[298,6,-1.96,2],[323,14,-.76,2],[329,7,-.99,2],[372,7,2.22,2],[385,9,-2.91,2],[381,14,2.11,2],[393,2,.33,2],[437,14,.8,2],[451,3,1.4,2],[467,10,1.45,3],[491,13,-1.36,2],[518,14,2,1],[554,9,2.58,1],[595,10,-1.97,1],[584,9,1.3,2],[622,6,3.01,2],[646,13,-2.02,2],[642,6,-2.55,3],[665,13,2.81,1],[695,6,.08,2],[693,11,.68,2],[715,7,-2.94,2],[759,10,.41,2],[804,6,-1.51,2],[805,5,-.21,2],[822,14,1.06,2],[837,5,.35,2],[857,12,-2.64,2],[876,14,-2.06,1],[893,4,-2.43,1],[918,4,2.68,2],[994,11,.82,2],[1013,5,-1.25,2]];function Ne(w,ie,ce){let T=ce.tier,E=new _({canvas:w,antialias:ce.aa,alpha:!0,premultipliedAlpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1});E.setClearColor(0,0),E.autoClear=!0;let D=E.getContext(),O=E.extensions.has(`EXT_color_buffer_float`)||E.extensions.has(`EXT_color_buffer_half_float`),k=new t,A=new s(-1,1,1,-1,1,400),ue=Ae[T],de={NB:ue.NB,NP:ue.NP,NBF:ue.NBF,NPF:ue.NPF},fe=t=>{let i=De[t].size[T],a=new g(i,i,f);return a.compareFunction=515,a.minFilter=l,a.magFilter=l,{key:t,rt:new n(i,i,{type:e,minFilter:v,magFilter:v,generateMipmaps:!1,depthTexture:a}),size:i,cam:new s(-1,1,1,-1,0,1),mat:new u,dir:new r(0,1,1).normalize(),dirty:!0,on:!0,inited:!1,P:[1,1,1,Math.tan(De[t].r*Y)],B:[.05,.03]}},j={sun:fe(`sun`),lamp:fe(`lamp`),fill:fe(`fill`)};j.fill.dir.copy(Oe);let M={uAmbTop:{value:new r},uAmbBot:{value:new r},uExpo:{value:new r(1,1,1)},uWall:{value:new r(.97,.976,.98)},uWallRad:{value:new r(1,1,1)},uView:{value:new r(0,Math.sin(X),Math.cos(X))},uFrame:{value:0}};for(let e of[`Sun`,`Lamp`,`Fill`]){let t=j[e.toLowerCase()];M[`u${e}Dir`]={value:t.dir},M[`u${e}Col`]={value:new r},M[`u${e}Mat`]={value:t.mat},M[`u${e}P`]={value:t.P},M[`u${e}B`]={value:t.B},M[`u${e}Map`]={value:t.rt.texture},M[`u${e}Cmp`]={value:t.rt.depthTexture}}let pe=new Uint8Array(1048576);for(let[e,t,n,r]of Me)for(let i=0;i<512;i++){let a=(e+t*Math.sin((i+.5)/512*Math.PI*2+n))*512/1024,o=r*1.15*512/2048;for(let e=Math.max(0,Math.floor(a-o));e<Math.min(512,a+o);e++){let t=((511-i)*512+e)*4+3;pe[t]+=Math.round((255-pe[t])*(Math.min(e+1,a+o)-Math.max(e,a-o)))}}let N=new m(pe,512,512);N.minFilter=N.magFilter=l,N.needsUpdate=!0;let me=[],P=(e,t=N)=>{let n=new i({vertexShader:C,fragmentShader:ee,defines:de,uniforms:{...M,uKind:{value:e},uRect:{value:[-5,-5,10,10]},uGlyph:{value:t}}});return me.push(n),n},he=new i({vertexShader:x,fragmentShader:S,side:2}),F=new o(new a(1,1),P(7));F.frustumCulled=!1,F.renderOrder=1,k.add(F);let I=[],ge=e=>{let t=document.createElement(`canvas`);t.width=t.height=256;let n=t.getContext(`2d`);n.fillStyle=`#000`,n.textAlign=`center`,n.textBaseline=`middle`,n.font=`400 150px "Zero Hei SC", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei UI", sans-serif`,n.fillText(e,128,136);let r=new d(t);return r.minFilter=l,r.generateMipmaps=!1,r},_e=P(0);for(let e of ie){let t=e.kind?Ee[e.kind]():Te(),n=new y,r=new o(se(t.m),t.glyph?P(6,ge(e.glyph)):_e);r.rotation.y=t.ry,r.position.x=t.x0,n.add(r),k.add(n),I.push({root:n,prop:t,lift:0,liftH:t.h})}let z=[],ve=new h;ve.setAttribute(`position`,new c([-1,-1,0,3,-1,0,-1,3,0],3));let B=new t,ye=new s(-1,1,1,-1,0,1),V=new i({vertexShader:te,fragmentShader:ne,uniforms:{uPrev:{value:null},uCur:{value:null},uW:{value:1}},blending:0,depthTest:!1,depthWrite:!1}),H=new i({vertexShader:te,fragmentShader:re,uniforms:{uTex:{value:null}},blending:0,depthTest:!1,depthWrite:!1}),be=new o(ve,H);be.frustumCulled=!1,B.add(be);let U=null,W=null,G=null,K=null,q=T===`low`?.6:1,xe=!1,Se={1:1,.7:.6,.5:.46},Ce=()=>xe&&Pe<2.5&&Pe*Se[q]<1.6?[Se[q],4]:[q,0],we=q,J=null,Ne=-1,Z=0,Q=0,Pe=ce.dpr,$={frames:0,acc:0,accN:ke[T].n,mode:`none`,shadowMs:0,drawMs:0,lastMs:0,moveScale:T===`low`?.6:1};function Fe(){for(let e of[U,W,G])e?.dispose();let t={minFilter:v,magFilter:v,generateMipmaps:!1,depthBuffer:!1};U=new n(Z,Q,{...t,type:e,depthBuffer:!0}),W=new n(Z,Q,{...t,type:O?p:e}),G=new n(Z,Q,{...t,type:O?p:e}),Qe=!1,Ie()}function Ie(){K?.dispose(),K=null;let[t,r]=Ce();$.moveScale=we=t,(t<1||r)&&(K=new n(Math.max(1,Math.round(Z*t)),Math.max(1,Math.round(Q*t)),{minFilter:l,magFilter:l,generateMipmaps:!1,type:e,samples:r,resolveDepthBuffer:!1}))}function Le(e,t=Pe){J=e,Pe=t;let n=Math.max(1,Math.round(J.w*Pe)),r=Math.max(1,Math.round(J.h*Pe));(n!==Z||r!==Q)&&(Z=n,Q=r,E.setPixelRatio(1),E.setSize(Z,Q,!1),Fe());let i=J.s,a=J.w/2/i,s=J.h/2/i;A.left=-a,A.right=a,A.top=s,A.bottom=-s,A.near=1,A.far=400,A.position.set(0,Math.sin(X)*150,Math.cos(X)*150),A.up.set(0,1,0),A.lookAt(0,0,0),A.updateProjectionMatrix(),A.updateMatrixWorld();let c=e=>((J.h/2-e)/i+b.d*Math.sin(X))/Math.cos(X),l=e=>(e-J.w/2)/i;F.scale.set(a*2+40,s*2/Math.cos(X)+40,1),F.position.set(0,0,0);for(let e of z)k.remove(e),e.geometry.dispose();z.length=0;for(let e of J.rows){let t=(e.x1-e.x0)/i,n=new o(se(L(le(t,b.t,b.d,b.r,4),R.clay,`#F7F7F6`)),_e);n.position.set(l((e.x0+e.x1)/2),c(e.line)-b.t/2,b.d/2),k.add(n),z.push(n)}I.forEach((e,t)=>{let n=J.cells[t];n?(Ne<0&&(e.root.visible=!0),e.root.position.set(l(n.x),c(n.line)+5+e.lift*.08*e.liftH,e.prop.z0),e.root.updateMatrixWorld(!0)):e.root.visible=!1}),k.updateMatrixWorld(!0);for(let e of[`sun`,`lamp`,`fill`])j[e].dirty=!0}function Re(e,t){let n=I[e];if(!n||!J||Math.abs(n.lift-t)<1e-4)return;n.lift=t;let r=J.cells[e],i=e=>((J.h/2-e)/J.s+b.d*Math.sin(X))/Math.cos(X);n.root.position.y=i(r.line)+5+t*.08*n.liftH,n.root.updateMatrixWorld(!0);for(let e of[`sun`,`lamp`,`fill`])j[e].dirty=!0}let ze={sunLow:1.62,sunNoon:.58,lamp:.84,fill:.12,ambTop:.8,ambBot:.6};function Be(e,t){let n=e.sun>.001,r=e.lamp>.001,i=je(e.az,e.el),a=je(e.lampAz,e.lampEl);j.sun.dir.equals(i)||(j.sun.dir.copy(i),j.sun.dirty=!0),j.lamp.dir.equals(a)||(j.lamp.dir.copy(a),j.lamp.dirty=!0),j.sun.on=n,j.lamp.on=r;let o=t.flicker??1,s=ze.sunLow+(ze.sunNoon-ze.sunLow)*Math.min(1,Math.max(0,(e.el-9)/47)),c=e.sunCol.map(t=>t*s*e.sun),l=e.lampCol.map(t=>t*ze.lamp*e.lamp*o),u=e.skyCol.map(e=>e*ze.fill),d=e.skyCol.map(e=>e*ze.ambTop),f=e.skyCol.map(e=>e*ze.ambBot);M.uSunCol.value.set(...c),M.uLampCol.value.set(...l),M.uFillCol.value.set(...u),M.uAmbTop.value.set(d[0],d[1],d[2]),M.uAmbBot.value.set(f[0],f[1],f[2]);let p=[0,1,2].map(e=>c[e]*Math.max(0,i.z)+l[e]*Math.max(0,a.z)+u[e]*Math.max(0,Oe.z)+(d[e]+f[e])/2),m=[1,3,5].map(e=>parseInt(t.wallHex.slice(e,e+2),16)),h=p.map((e,t)=>ae(oe(m[t]))/Math.max(1e-5,e));M.uExpo.value.set(h[0],h[1],h[2]),M.uWall.value.set(m[0]/255,m[1]/255,m[2]/255),M.uWallRad.value.set(p[0],p[1],p[2])}let Ve=new r,He=()=>{let e=new r(1/0,1/0,1/0),t=new r(-1/0,-1/0,-1/0),n=n=>n.traverse(n=>{let r=n.geometry;if(!r||!n.visible)return;r.boundingBox||r.computeBoundingBox();let i=r.boundingBox;for(let r=0;r<8;r++)Ve.set(r&1?i.max.x:i.min.x,r&2?i.max.y:i.min.y,r&4?i.max.z:i.min.z).applyMatrix4(n.matrixWorld),e.min(Ve),t.max(Ve)});for(let e of I)e.root.visible&&n(e.root);for(let e of z)n(e);return{lo:e,hi:t}},Ue=new u().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);function We(e){if(!J)return;let{lo:t,hi:n}=He(),i=t.clone().add(n).multiplyScalar(.5),a=Math.abs(e.dir.y)>.98?new r(0,0,-1):new r(0,1,0);e.cam.position.copy(i).addScaledVector(e.dir,200),e.cam.up.copy(a),e.cam.lookAt(i),e.cam.updateMatrixWorld(!0);let o=e.cam.matrixWorldInverse,s={x0:1/0,x1:-1/0,y0:1/0,y1:-1/0,z0:1/0,z1:-1/0},c=(e,t)=>{e.applyMatrix4(o),t&&(s.x0=Math.min(s.x0,e.x),s.x1=Math.max(s.x1,e.x),s.y0=Math.min(s.y0,e.y),s.y1=Math.max(s.y1,e.y)),s.z0=Math.min(s.z0,e.z),s.z1=Math.max(s.z1,e.z)};for(let e=0;e<8;e++)c(new r(e&1?n.x:t.x,e&2?n.y:t.y,e&4?n.z:t.z),!0);let l=(A.right-A.left)/2+2,u=(A.top-A.bottom)/2/Math.cos(X)+2;for(let[e,t]of[[-l,-u],[l,-u],[-l,u],[l,u]])c(new r(e,t,0),!1);let d=1.5+18*e.P[3];e.cam.left=s.x0-d,e.cam.right=s.x1+d,e.cam.bottom=s.y0-d,e.cam.top=s.y1+d,e.cam.near=-s.z1-2,e.cam.far=-s.z0+2,e.cam.updateProjectionMatrix(),e.mat.copy(Ue).multiply(e.cam.projectionMatrix).multiply(o);let f=e.cam.right-e.cam.left,p=e.cam.top-e.cam.bottom;e.P[0]=e.cam.far-e.cam.near,e.P[1]=1/f,e.P[2]=1/p;let m=Math.max(f,p)/e.size;e.B[0]=m*.9,e.B[1]=m*1.2+.01,F.visible=!1,k.overrideMaterial=he,E.setRenderTarget(e.rt),E.setClearColor(0xffffff,1),E.clear(!0,!0,!1),E.render(k,e.cam),E.setClearColor(0,0),k.overrideMaterial=null,F.visible=!0,e.dirty=!1}function Ge(){let e=performance.now();for(let e of[`sun`,`lamp`,`fill`]){let t=j[e];t.dirty&&(t.on||e===`fill`||!t.inited)&&(We(t),t.inited=!0)}$.shadowMs=performance.now()-e}let Ke=(e,t)=>{let n=1,r=0;for(;e>0;)n/=t,r+=e%t*n,e=Math.floor(e/t);return r};function qe(e){if(A.updateProjectionMatrix(),e>0){let t=Ke(e,2)-.5,n=Ke(e,3)-.5;A.projectionMatrix.elements[12]+=2*t/Z,A.projectionMatrix.elements[13]+=2*n/Q,A.projectionMatrixInverse.copy(A.projectionMatrix).invert()}}let Je=0,Ye=0,Xe=1/0,Ze=0,Qe=!1;function $e(e=!1){if(!J)return;let t=performance.now();if(Ge(),e&&U&&W&&G){qe(Ze+1),M.uFrame.value=Ze+1;let e=K??U;E.setRenderTarget(e),E.render(k,A),be.material=V,V.uniforms.uPrev.value=W.texture,V.uniforms.uCur.value=e.texture,V.uniforms.uW.value=Qe?.45:1,E.setRenderTarget(G),E.render(B,ye),[W,G]=[G,W],Qe=!0,Ze++,tt(),qe(0),$.acc=1}else qe(0),M.uFrame.value=0,K&&we<1?(E.setRenderTarget(K),E.render(k,A),be.material=H,H.uniforms.uTex.value=K.texture,E.setRenderTarget(null),E.render(B,ye)):(E.setRenderTarget(null),E.render(k,A)),$.acc=0,Qe=!1;if(T!==`low`&&$.frames>0&&(Je<3||e&&Je<5)){Je++;let e=new Uint8Array(4);D.readPixels(0,0,1,1,D.RGBA,D.UNSIGNED_BYTE,e);let n=performance.now()-t,r=String(Ce());Je<=3?(q=Math.min(q,n>90?.5:n>45?.7:1),xe=Je===3,Ye=n):(Xe=Math.min(Xe,n),(Je===5||n>4*Ye)&&(xe=Xe<1.6*Ye+4),xe||(Je=5)),String(Ce())!==r&&Ie()}$.frames++,$.mode=`move`,$.lastMs=$.drawMs=performance.now()-t}function et(e){if(!J||!U||!W||!G)return!0;let t=performance.now();Ge();let n=$.acc;qe(n),M.uFrame.value=n,E.setRenderTarget(U),E.render(k,A),be.material=V,V.uniforms.uPrev.value=W.texture,V.uniforms.uCur.value=U.texture,V.uniforms.uW.value=1/(n+1),E.setRenderTarget(G),E.render(B,ye),[W,G]=[G,W],Qe=!0,$.acc=n+1,$.frames++;let r=$.acc>=$.accN;return(e||r)&&tt(),$.mode=r?`done`:`acc`,qe(0),$.lastMs=performance.now()-t,r}function tt(){be.material=H,H.uniforms.uTex.value=W.texture,E.setRenderTarget(null),E.render(B,ye)}function nt(){$.acc=0,$.mode=`acc`}function rt(){if(!J)return[];let e=new r;return I.map(t=>{if(!t.root.visible)return null;let n=1/0,r=-1/0,i=1/0,a=-1/0;t.root.traverse(t=>{let o=t.geometry;if(!o)return;let s=o.getAttribute(`position`);for(let o=0;o<s.count;o++)e.fromBufferAttribute(s,o).applyMatrix4(t.matrixWorld).project(A),n=Math.min(n,e.x),r=Math.max(r,e.x),i=Math.min(i,e.y),a=Math.max(a,e.y)});let o=e=>(e+1)/2*J.w,s=e=>(1-e)/2*J.h,c=[[-1,1],[1,1],[-1,-1]].map(([n,r])=>(e.set(n*10/2,r*10/2,0).applyMatrix4(t.root.children[0].matrixWorld).project(A),[o(e.x),s(e.y)]));return{x:o(n),y:s(a),w:o(r)-o(n),h:s(i)-s(a),face:c}})}function it(e){Ne=e,I.forEach((t,n)=>{t.root.visible=n===e});for(let e of[`sun`,`lamp`,`fill`])j[e].dirty=!0}function at(){for(let e of[U,W,G,K,j.sun.rt,j.lamp.rt,j.fill.rt])e?.dispose();k.traverse(e=>{let t=e;t.geometry&&t.geometry.dispose()});for(let e of me)e.dispose();E.dispose()}return{renderer:E,gl:D,stats:$,layout:Le,setLift:Re,setLight:Be,drawMove:$e,accumulate:et,present:tt,restartAcc:nt,boxes:rt,solo:it,dispose:at,placed:I,wall:F,get size(){return{pw:Z,ph:Q,dpr:Pe}},get dirty(){return j.sun.dirty||j.lamp.dirty||j.fill.dirty},cellCm:14}}export{Ne as createShelf,je as dirOf};
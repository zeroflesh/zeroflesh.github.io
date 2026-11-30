import{A as e,D as t,F as n,N as r,O as i,S as a,_ as o,b as s,c,f as l,g as u,i as d,j as f,l as p,r as m,s as h,t as g,v as _,y as v}from"./three.module.CWUM2awt.js";import{t as y}from"./index.astro_astro_type_script_index_0_lang.Dm2rEax_.js";function b(e){let t=new m;return t.setAttribute(`position`,new c(e.p,3)),t.setAttribute(`normal`,new c(e.n,3)),e.t&&t.setAttribute(`aT`,new c(e.t,1)),t.setIndex(e.i),t.computeBoundingBox(),t.computeBoundingSphere(),t}function x(...e){let t={p:[],n:[],i:[]};e.some(e=>e.t)&&(t.t=[]);for(let n of e){let e=t.p.length/3;t.p.push(...n.p),t.n.push(...n.n);for(let r of n.i)t.i.push(r+e);if(t.t){if(n.t)t.t.push(...n.t);else for(let e=0;e<n.p.length/3;e++)t.t.push(0)}}return t}function S(e,t){let n=t.s??[1,1,1],r=t.t??[0,0,0],i=e=>{let[n,r,i]=e;if(t.rx){let e=Math.cos(t.rx),n=Math.sin(t.rx);[r,i]=[r*e-i*n,r*n+i*e]}if(t.ry){let e=Math.cos(t.ry),r=Math.sin(t.ry);[n,i]=[n*e+i*r,-n*r+i*e]}if(t.rz){let e=Math.cos(t.rz),i=Math.sin(t.rz);[n,r]=[n*e-r*i,n*i+r*e]}return[n,r,i]},a=[],o=[];for(let t=0;t<e.p.length;t+=3){let s=i([e.p[t]*n[0],e.p[t+1]*n[1],e.p[t+2]*n[2]]);a.push(s[0]+r[0],s[1]+r[1],s[2]+r[2]);let c=i([e.n[t]/n[0],e.n[t+1]/n[1],e.n[t+2]/n[2]]),l=Math.hypot(...c)||1;c=[c[0]/l,c[1]/l,c[2]/l],o.push(...c)}return{p:a,n:o,i:e.i.slice(),t:e.t?.slice()}}function C(e,t=6){let n=[];for(let r=0;r<e.length;r++){let[i,a,o]=e[r];if(r===0||r===e.length-1||o<=0){n.push([i,a]);continue}let[s,c]=e[r-1],[l,u]=e[r+1],d=s-i,f=c-a,p=l-i,m=u-a,h=Math.hypot(d,f),g=Math.hypot(p,m);d/=h,f/=h,p/=g,m/=g;let _=d*p+f*m,v=Math.acos(Math.max(-1,Math.min(1,_)))/2,y=Math.min(o/Math.tan(v),h*.49,g*.49),b=y*Math.tan(v),x=[i+d*y,a+f*y],S=[i+p*y,a+m*y],C=d+p,w=f+m,T=Math.hypot(C,w)||1;C/=T,w/=T;let E=b/Math.sin(v),D=i+C*E,O=a+w*E,k=Math.atan2(x[1]-O,x[0]-D),A=Math.atan2(S[1]-O,S[0]-D)-k;for(;A>Math.PI;)A-=2*Math.PI;for(;A<-Math.PI;)A+=2*Math.PI;for(let e=0;e<=t;e++){let r=k+e/t*A;n.push([D+Math.cos(r)*b,O+Math.sin(r)*b])}}return n}function w(e,t=64,n){let r=[],i=[],a=[],o=e.length,s=e.map((t,n)=>{let r=e[Math.max(0,n-1)],i=e[Math.min(o-1,n+1)],a=i[0]-r[0],s=i[1]-r[1],c=Math.hypot(a,s)||1;return a/=c,s/=c,[s,-a]}),c=t+1;for(let a=0;a<o;a++){let c=a/(o-1);for(let o=0;o<=t;o++){let l=o/t*Math.PI*2,u=Math.cos(l),d=Math.sin(l),f=n?n(l,c):1,p=e[a][0]*f;r.push(p*u,e[a][1],p*d);let m=s[a][0]*u,h=s[a][1],g=s[a][0]*d;if(n&&e[a][0]>1e-4){let t=.001,r=n(l+t,c),i=e[a][0]*(r-f)/t,o=-d*p+u*i,s=u*p+d*i,h=Math.hypot(o,s)||1,_=s/h,v=-o/h,y=Math.hypot(m,g);m=_*y,g=v*y}let _=Math.hypot(m,h,g)||1;i.push(m/_,h/_,g/_)}}for(let e=0;e<o-1;e++)for(let n=0;n<t;n++){let t=e*c+n,r=t+1,i=t+c,o=i+1;a.push(t,i,r,r,i,o)}return{p:r,n:i,i:a}}function T(e,t,n,r,i=5){let a=[Math.max(0,e/2-r),Math.max(0,t/2-r),Math.max(0,n/2-r)],o=[],s=[],c=[],l=e=>{let t=[];for(let n=0;n<=i;n++)t.push(-e-r*Math.tan(Math.PI/4*((i-n)/i)));for(let n=0;n<=i;n++)t.push(e+r*Math.tan(Math.PI/4*(n/i)));return t};for(let[e,t,n,i]of[[0,1,2,1],[0,2,1,-1],[1,2,0,1],[1,0,2,-1],[2,0,1,1],[2,1,0,-1]]){let u=o.length/3,d=l(a[t]),f=l(a[n]);for(let c=0;c<d.length;c++)for(let l=0;l<f.length;l++){let u=[0,0,0];u[e]=i*(a[e]+r),u[t]=d[c],u[n]=f[l];let p=[0,1,2].map(e=>Math.max(-a[e],Math.min(a[e],u[e]))),m=u[0]-p[0],h=u[1]-p[1],g=u[2]-p[2],_=Math.hypot(m,h,g)||1;m/=_,h/=_,g/=_,o.push(p[0]+m*r,p[1]+h*r,p[2]+g*r),s.push(m,h,g)}let p=f.length;for(let e=0;e<d.length-1;e++)for(let t=0;t<p-1;t++){let n=u+e*p+t;c.push(n,n+p,n+1,n+1,n+p,n+p+1)}}return{p:o,n:s,i:c}}function E(e,t,n,r,i=()=>[1,1],a=!0){let o=[],s=[],c=[],l=[],u=n.length,d=n.map((e,t)=>{let r=n[(t-1+u)%u],i=n[(t+1)%u],a=i[0]-r[0],o=i[1]-r[1],s=Math.hypot(a,o)||1;return a/=s,o/=s,[o,-a]}),f=t=>{let n=.001,r=e(Math.max(0,t-n)),i=e(Math.min(1,t+n)),a=[i[0]-r[0],i[1]-r[1],i[2]-r[2]],o=Math.hypot(...a)||1;return[a[0]/o,a[1]/o,a[2]/o]};for(let a=0;a<=r;a++){let c=a/r,p=e(c),[m,h]=t(c,f(c)),[g,_]=i(c);for(let e=0;e<u;e++){let[t,r]=n[e];o.push(p[0]+m[0]*t*g+h[0]*r*_,p[1]+m[1]*t*g+h[1]*r*_,p[2]+m[2]*t*g+h[2]*r*_);let i=d[e][0]/g,a=d[e][1]/_,u=Math.hypot(i,a)||1;i/=u,a/=u;let f=[m[0]*i+h[0]*a,m[1]*i+h[1]*a,m[2]*i+h[2]*a],v=Math.hypot(...f)||1;s.push(f[0]/v,f[1]/v,f[2]/v),l.push(c)}}for(let e=0;e<r;e++)for(let t=0;t<u;t++){let n=e*u+t,r=e*u+(t+1)%u,i=n+u,a=r+u;c.push(n,r,i,r,a,i)}if(a)for(let a of[0,1]){let p=a,m=e(p),h=f(p),[g,_]=t(p,h),[v,y]=i(p),b=a?1:-1,x=o.length/3,S=(e,t)=>{for(let r=0;r<u;r++){let[i,a]=n[r];o.push(m[0]+(g[0]*i*v+_[0]*a*y)*e+h[0]*t*b,m[1]+(g[1]*i*v+_[1]*a*y)*e+h[1]*t*b,m[2]+(g[2]*i*v+_[2]*a*y)*e+h[2]*t*b);let c=d[r][0]*e,u=d[r][1]*e,f=[g[0]*c+_[0]*u+h[0]*b*(1-e),g[1]*c+_[1]*u+h[1]*b*(1-e),g[2]*c+_[2]*u+h[2]*b*(1-e)],x=Math.hypot(...f)||1;s.push(f[0]/x,f[1]/x,f[2]/x),l.push(p)}},C=Math.min(...n.map(e=>Math.abs(e[1])))*y;S(.7,C*.3);let w=o.length/3;o.push(m[0]+h[0]*C*.6*b,m[1]+h[1]*C*.6*b,m[2]+h[2]*C*.6*b),s.push(h[0]*b,h[1]*b,h[2]*b),l.push(p);let T=a?r*u:0;for(let e=0;e<u;e++){let t=T+e,n=T+(e+1)%u,r=x+e,i=x+(e+1)%u;a?c.push(t,n,r,n,i,r,r,i,w):c.push(t,r,n,n,r,i,r,w,i)}}return{p:o,n:s,i:c,t:l}}function D(e,t,n,r=3){let i=[],a=e/2-n,o=t/2-n,s=[[a,o,0],[-a,o,Math.PI/2],[-a,-o,Math.PI],[a,-o,Math.PI*1.5]];for(let[e,t,a]of s)for(let o=0;o<=r;o++){let s=a+o/r*(Math.PI/2);i.push([e+Math.cos(s)*n,t+Math.sin(s)*n])}return i}function O(e,t=16){let n=[];for(let r=0;r<t;r++){let i=r/t*Math.PI*2;n.push([Math.cos(i)*e,Math.sin(i)*e])}return n}function k(e,t,n=0,r=Math.PI*2,i=64,a=16){let o=Math.abs(r-n)>=Math.PI*2-1e-6;return E(t=>{let i=n+(r-n)*t;return[Math.cos(i)*e,Math.sin(i)*e,0]},e=>{let t=n+(r-n)*e;return[[Math.cos(t),Math.sin(t),0],[0,0,1]]},O(t,a),i,void 0,!o)}function A(e){let t=[1/0,1/0,1/0],n=[-1/0,-1/0,-1/0];for(let r=0;r<e.p.length;r+=3)for(let i=0;i<3;i++)t[i]=Math.min(t[i],e.p[r+i]),n[i]=Math.max(n[i],e.p[r+i]);return{lo:t,hi:n}}var j=Math.PI/180;function M(e,t){let{lo:n,hi:r}=A(x(...e.map(e=>e.m))),i=(n[0]+r[0])/2,a=(n[2]+r[2])/2;return{parts:e.map(e=>({mat:e.mat,m:S(e.m,{t:[-i,-n[1],-a]})})),z0:t,h:r[1]-n[1],w:r[0]-n[0],d:r[2]-n[2]}}function ee(){let e=w(C([[0,0,0],[2.5,0,.16],[2.66,.32,.1],[3.05,.4,.22],[3.8,1.5,.45],[3.92,1.86,.14],[3.62,1.86,.14],[2.95,.86,.55],[1.8,.66,.3],[0,.66,0]],7),96),t=[[1.55,.66]];for(let e=0;e<=30;e++){let n=e/30,r=.64+n*3.1,i=1.42*(1-n)**.7*(1+.12*Math.sin(n*Math.PI));t.push([Math.max(0,i),r])}let n=w(t,180,(e,t)=>1-.17*Math.abs(Math.sin(5*e))**.7*(1-t)**.5),r=S(T(1.55,.34,1.7,.16,4),{t:[3.78,1.7,0]}),i=[];for(let e=0;e<=22;e++){let t=e/22*Math.PI/2;i.push([1.85*Math.cos(t),1.5*Math.sin(t)])}let a=w(C([[0,0,0],[1.72,0,.16],...i.map(([e,t])=>[e,t,0])],5).filter((e,t,n)=>t===0||Math.hypot(e[0]-n[t-1][0],e[1]-n[t-1][1])>1e-4),96),o=S(k(1.76,.085,0,Math.PI*2,96,10),{rx:Math.PI/2,t:[0,.07,0]}),s=e=>S(e,{rz:-.24,rx:.1,t:[-.12,3.05,.05]});return M([{m:x(e,n,r,s(o)),mat:`clay`},{m:s(a),mat:`orange`}],3)}function te(){let e=S(w(C([[0,0,0],[2.25,0,.12],[2.3,.22,.12],[1.55,.62,.45],[.32,.72,.2],[0,.72,0]],6),80),{s:[1,1,.62]}),t=w(C([[0,.6,0],[.24,.6,.05],[.2,1,.3],[.19,3.5,.08],[.3,3.62,.08],[.3,3.9,.1],[0,3.95,0]],4),40),n=k(3.5,.32,0,Math.PI*2,160,20),r=S(w(C([[0,-.2,0],[3.55,-.2,.12],[3.55,.2,.12],[0,.2,0]],4),120),{rx:Math.PI/2,t:[0,0,-.18]}),i=S(w([[0,0],[3.38,0],[3.38,.02],[0,.02]],120),{rx:Math.PI/2,t:[0,0,.06]}),a=-7*j,o=e=>S(e,{rx:a,t:[0,7.5200000000000005,0]});return M([{m:x(e,t,o(n),o(r)),mat:`clay`},{m:o(i),mat:`mirror`}],1.55)}function N(){let e=11.8,t=16*j,n=e*Math.cos(t),r=w(C([[0,0,0],[.09,.3,.2],[.27,e*.55,1.5],[.36,11.4,.2],[.42,11.74,.1],[0,e,0]],5),36),i=x(S(r,{rz:t,t:[e*Math.sin(t),0,0]}),S(r,{rz:-t,t:[-11.8*Math.sin(t),0,0]})),a=S(w(C([[0,-.42,0],[.95,-.42,.18],[.95,.42,.18],[0,.42,0]],4),64),{rx:Math.PI/2,t:[0,n,0]}),o=w(C([[0,n+.7,0],[.24,n+.7,.05],[.32,n+1,.3],[.3,n+1.9,.3],[.36,n+2.1,.12],[0,n+2.25,0]],5),40),s=S(k(.42*e,.15,-Math.PI/2-t,-Math.PI/2+t,48,12),{t:[0,n,0]}),c=e=>S(e,{rx:-8*j});return M([{m:c(x(i,a,o)),mat:`clay`},{m:c(s),mat:`red`}],1.25)}function P(){let e=7.4,t=9.5,n=.86,r=x(S(T(e,n,1,.22),{t:[0,t/2-n/2,0]}),S(T(e,n,1,.22),{t:[0,-4.32,0]}),S(T(n,t,1,.22),{t:[e/2-n/2,0,0]}),S(T(n,t,1,.22),{t:[-3.27,0,0]}),S(T(7.1000000000000005,9.2,.3,.08),{t:[0,0,-.38]})),i=S(T(5.800000000000001,7.9,.16,.04),{t:[0,0,-.12]}),a=S(E(e=>[-1.55+e*3.1,.05*Math.sin(Math.PI*e)-.04*e,0],()=>[[0,1,0],[0,0,1]],O(1,18),60,e=>[.25*(1.05-.22*Math.sin(Math.PI*e)+.28*Math.exp(-(((e-.93)/.07)**2))),.07]),{t:[0,.15,-.03]}),o=e=>S(S(e,{t:[0,t/2,0]}),{rx:-10*j});return M([{m:o(r),mat:`clay`},{m:o(i),mat:`paper`},{m:o(a),mat:`red`}],1.55)}function ne(e,t,n){let r=[],i=[],a=[],o=(e,t,n)=>{let o=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],s=[n[0]-e[0],n[1]-e[1],n[2]-e[2]],c=[o[1]*s[2]-o[2]*s[1],o[2]*s[0]-o[0]*s[2],o[0]*s[1]-o[1]*s[0]],l=Math.hypot(...c)||1,u=r.length/3;for(let a of[e,t,n])r.push(...a),i.push(c[0]/l,c[1]/l,c[2]/l);a.push(u,u+1,u+2)},s=n/2;return o([-e/2,0,s],[e/2,0,s],[0,t,s]),o([e/2,0,-s],[-e/2,0,-s],[0,t,-s]),o([-e/2,0,-s],[-e/2,0,s],[0,t,s]),o([-e/2,0,-s],[0,t,s],[0,t,-s]),o([e/2,0,s],[e/2,0,-s],[0,t,-s]),o([e/2,0,s],[0,t,-s],[0,t,s]),{p:r,n:i,i:a}}function re(){let e=3.8,t=38*j,n=S(T(5,e,3.4,.24),{t:[0,e/2,0]}),r=2.5*Math.tan(t),i=S(ne(4.9,r,3.3),{t:[0,3.78,0]}),a=3.05/Math.cos(t),o=.42,s=T(a,o,4.1,.14),c=e+r+o/2/Math.cos(t)-.05,l=x(S(s,{rz:t,t:[-(a/2)*Math.cos(t)+.02,c-a/2*Math.sin(t),0]}),S(s,{rz:-t,t:[a/2*Math.cos(t)-.02,c-a/2*Math.sin(t),0]})),u=S(T(1.15,1.95,.22,.08),{t:[-.85,.98,1.72]}),d=w(C([[0,0,0],[1,0,.07],[1,.3,.07],[0,.3,0]],3),48);return M([{m:x(n,i,l,x(...[[0,0],[.06,-.04],[-.05,.05],[.07,.03],[-.03,-.06]].map(([e,t],n)=>S(d,{rx:(n%2?1:-1)*.02,t:[3.9+e,n*.31,.45+t]})))),mat:`clay`},{m:u,mat:`red`}],2.05)}function F(){let e=e=>(e=Math.max(0,Math.min(1,e)),e*e*(3-2*e)),t=t=>{let n=Math.PI*2*2.75*t+.5,r=3-1.45*t+.16*Math.sin(t*11)+.55*e((t-.88)/.12)**2,i=.62+8*t+.32*Math.sin(t*6.5)+.3*e((t-.88)/.12);return[Math.cos(n)*r+i*.08,i,Math.sin(n)*r]};return M([{m:E(t,(e,n)=>{let r=t(e),i=r[1]*.08,a=r[0]-i,o=0,s=r[2],c=a*n[0]+o*n[1]+s*n[2];a-=c*n[0],o-=c*n[1],s-=c*n[2];let l=Math.hypot(a,o,s)||1;a/=l,o/=l,s/=l;let u=n[1]*s-n[2]*o,d=n[2]*a-n[0]*s,f=n[0]*o-n[1]*a;l=Math.hypot(u,d,f)||1,u/=l,d/=l,f/=l;let p=.55+.75*Math.sin(Math.PI*2*1.25*e+.3),m=Math.cos(p),h=Math.sin(p);return[[u*m+a*h,d*m+o*h,f*m+s*h],[-u*h+a*m,-d*h+o*m,-f*h+s*m]]},D(1.2,.1,.045,3),280,e=>[.62+.38*Math.sin(Math.PI*Math.min(1,.08+e*1.02)),1]),mat:`steel`}],3)}function ie(){let e=5.6;return M([{m:S(T(e,e,e,.4),{t:[0,e/2,0]}),mat:`clay`},{m:{p:[-2.3,.5,2.812,e/2-.5,.5,2.812,e/2-.5,5.1,2.812,-2.3,5.1,2.812],n:[0,0,1,0,0,1,0,0,1,0,0,1],i:[0,1,2,0,2,3]},mat:`glyph`}],3.2)}var ae={juicer:ee,mirror:te,compass:N,frame:P,house:re,chip:F},oe=`
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,se=`
#include <packing>
void main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }
`,ce=`
attribute float aT;
varying vec3 vW;
varying vec3 vN;
varying vec3 vO;
varying float vT;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vO = position;
  vT = aT;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,le=e=>`
uniform vec3 u${e}Dir;
uniform vec3 u${e}Col;
uniform mat4 u${e}Mat;
uniform vec4 u${e}P;      // x 深度范围（厘米），yz 每厘米多少 UV，w 光源半径的 tan
uniform vec2 u${e}B;      // x 法线外推（厘米），y 深度偏移（厘米）
uniform sampler2D u${e}Map;
uniform sampler2DShadow u${e}Cmp;
`,ue=`
#include <packing>
${le(`Sun`)}
${le(`Lamp`)}
${le(`Fill`)}
uniform vec3 uAmbTop;
uniform vec3 uAmbBot;
uniform vec3 uExpo;
uniform vec3 uWall;        // 页面上那面墙（sRGB 0..1）
uniform vec3 uWallRad;     // 墙没影子时的光（线性，乘了曝光以前）：镜子照出来的亮度跟着它
uniform vec3 uView;        // 朝镜头的方向
uniform vec3 uSkyTint;     // 镜面照出来的那点天色
uniform vec3 uAlbedo;
uniform float uFrame;
uniform float uSpec;       // 物件的高光有多少
uniform vec4 uRect;        // glyph：贴图在物件坐标里的范围
uniform sampler2D uGlyph;
uniform int uKind;         // 0 白瓷 1 朱红 2 橙皮 3 铁屑 4 镜面 5 画心的纸 6 印字的盒子 7 墙
uniform vec3 uMirrorC;     // 镜面中心（世界坐标）
uniform float uMirrorR;
varying vec3 vW;
varying vec3 vN;
varying vec3 vO;
varying float vT;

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

// 白墙屋子：铁屑照出来的四周——上面、背后（墙）跟墙一样亮，脚下暗一截，光来的那边一团很亮（窗、灯）
vec3 envRoom(vec3 R) {
  float up = smoothstep(-0.55, 0.45, R.y);
  vec3 c = uWallRad * mix(0.32, 1.0, up);
  c += uSunCol * 2.4 * pow(max(dot(R, uSunDir), 0.0), 14.0);
  c += uLampCol * 2.2 * pow(max(dot(R, uLampDir), 0.0), 12.0);
  c += uFillCol * 1.2 * pow(max(dot(R, uFillDir), 0.0), 4.0);
  return c;
}

float tone1(float x) { return x <= KNEE ? x : KNEE + (1.0 - KNEE) * (1.0 - exp(-(x - KNEE) / (1.0 - KNEE))); }
vec3 tone(vec3 c) { return vec3(tone1(c.r), tone1(c.g), tone1(c.b)); }
vec3 srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

// 橙皮上的小坑：值噪声
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = uView;
  if (uKind == 3 && dot(N, V) < 0.0) N = -N;                          // 铁屑是一条薄带，两面都看得见
  if (uKind == 2) {                                                   // 橙皮：法线按噪声的梯度歪一点
    vec3 q = vO * 6.5;
    float e = 0.04;
    float h0 = vnoise(q);
    vec3 g = vec3(vnoise(q + vec3(e, 0, 0)) - h0, vnoise(q + vec3(0, e, 0)) - h0, vnoise(q + vec3(0, 0, e)) - h0) / e;
    N = normalize(N - 0.05 * (g - dot(g, N) * N));
  }
  float phi = ign(gl_FragCoord.xy + uFrame * 5.588238) * 6.2831853;

  // 三盏光的影子（光没开、背着光的就不算）
  float ns = dot(N, uSunDir), nl = dot(N, uLampDir), nf = dot(N, uFillDir);
  float vs = 0.0, vl = 0.0, vf = 0.0;
  if (uSunCol.r + uSunCol.g + uSunCol.b > 0.001 && ns > -0.05) vs = pcss(uSunMap, uSunCmp, uSunMat, uSunP, uSunB, vW, N, uSunDir, phi, NB, NP, 18.0, 0.035);
  if (uLampCol.r + uLampCol.g + uLampCol.b > 0.001 && nl > -0.05) vl = pcss(uLampMap, uLampCmp, uLampMat, uLampP, uLampB, vW, N, uLampDir, phi + 0.7, NB, NP, 16.0, 0.05);
  if (nf > -0.05) vf = pcss(uFillMap, uFillCmp, uFillMat, uFillP, uFillB, vW, N, uFillDir, phi + 2.1, NBF, NPF, 12.0, 0.25);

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
  vec3 rad;
  if (uKind == 3) {
  // 铁屑：金属。底色钢灰，卷尖（vT → 1）一点回火色：先一丝麦黄，再紫，到尖上发蓝
  float t = smoothstep(0.8, 1.0, vT);
  vec3 steel = vec3(0.56, 0.58, 0.61);
  vec3 temper = mix(mix(steel, vec3(0.62, 0.5, 0.3), smoothstep(0.0, 0.25, t)), vec3(0.38, 0.27, 0.56), smoothstep(0.25, 0.6, t));
  temper = mix(temper, vec3(0.2, 0.32, 0.72), smoothstep(0.6, 1.0, t));
  vec3 base = mix(steel, temper, t);
  vec3 Rr = reflect(-V, N);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 F = base + (1.0 - base) * fres;
  rad = F * envRoom(Rr) * mix(1.0, 0.55 + 0.45 * vf, 0.8);
  rad += F * (uSunCol * vs * blinn(N, uSunDir, V, 90.0) + uLampCol * vl * blinn(N, uLampDir, V, 70.0)) * 1.4;
  rad += base * 0.06 * (uSunCol * max(ns, 0.0) * vs + uLampCol * max(nl, 0.0) * vl + amb);
  } else if (uKind == 4) {
  // 镜面：很淡的天色，上浅下深一点，两道斜光
  vec3 lp = vW - uMirrorC;
  float yy = lp.y / uMirrorR;
  vec3 m = mix(uSkyTint * 0.9, mix(uSkyTint, vec3(1.0), 0.55), smoothstep(-1.0, 1.0, yy));
  float sx = (lp.x * 0.82 + lp.y * 0.57) / uMirrorR;
  float s1 = smoothstep(0.13, 0.03, abs(sx + 0.12)), s2 = smoothstep(0.05, 0.012, abs(sx - 0.2));
  m = mix(m, vec3(1.0), 0.75 * s1 + 0.6 * s2);
  rad = m * uWallRad * 1.02;
  } else {
  float wrap = 0.12;
  float ds = clamp((ns + wrap) / (1.0 + wrap), 0.0, 1.0);
  float dl = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
  float df = clamp((nf + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 dif = uSunCol * ds * vs + uLampCol * dl * vl + uFillCol * df * vf + amb * (0.72 + 0.28 * vf);
  rad = uAlbedo * dif;
  float e = uKind == 2 ? 46.0 : uKind == 1 ? 34.0 : 14.0;
  rad += uSpec * (uSunCol * vs * blinn(N, uSunDir, V, e) * max(ns, 0.0) + uLampCol * vl * blinn(N, uLampDir, V, e) * max(nl, 0.0));
  // 素坯的一点绒光：掠射的地方微微亮
  rad += uAlbedo * amb * 0.05 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
  }
  vec3 col = srgb(tone(uExpo * rad));
  if (uKind == 6) {
    vec2 uv = (vO.xy - uRect.xy) / uRect.zw;
    float ga = texture2D(uGlyph, uv).a;
    col = mix(col, vec3(0.08), ga * 0.94);
  }
  gl_FragColor = vec4(col, 1.0);
}
`,de=`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,fe=`
uniform sampler2D uPrev;
uniform sampler2D uCur;
uniform float uW;
varying vec2 vUv;
void main() { vec4 a = texture2D(uPrev, vUv), b = texture2D(uCur, vUv); gl_FragColor = a + (b - a) * uW; }
`,pe=`
uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(uTex, vUv); }
`,I=.78;function me(e){if(e<=.78)return e;let t=Math.min(.9999,(e-I)/.21999999999999997);return I-.21999999999999997*Math.log(1-t)}function he(e){return e/=255,e<=.04045?e/12.92:((e+.055)/1.055)**2.4}var L=Math.PI/180,R=6.5*L,ge={clay:{a:[.86,.855,.84],spec:.05,kind:0},board:{a:[.9,.9,.895],spec:.03,kind:0},red:{a:[.8,.062,.024],spec:.1,kind:1},orange:{a:[.8,.062,.024],spec:.16,kind:2},steel:{a:[.56,.58,.61],spec:0,kind:3},mirror:{a:[1,1,1],spec:0,kind:4},paper:{a:[.76,.77,.775],spec:.02,kind:5},glyph:{a:[.86,.855,.84],spec:.05,kind:6}},_e={sun:{r:4.4,size:{high:2048,mid:1536,low:1024}},lamp:{r:7.5,size:{high:1536,mid:1024,low:768}},fill:{r:10,size:{high:1024,mid:768,low:512}}},ve=new r(Math.sin(-8*L)*Math.cos(30*L),Math.sin(30*L),Math.cos(-8*L)*Math.cos(30*L)).normalize(),ye={high:{n:16,per:4},mid:{n:12,per:2},low:{n:6,per:1}},be={high:{NB:16,NP:20,NBF:8,NPF:12},mid:{NB:12,NP:14,NBF:6,NPF:9},low:{NB:8,NP:9,NBF:4,NPF:6}};function xe(e,t){return new r(Math.sin(e*L)*Math.cos(t*L),Math.sin(t*L),Math.cos(e*L)*Math.cos(t*L)).normalize()}function z(x,S,C){let w=C.tier,E=new g({canvas:x,antialias:C.aa,alpha:!0,premultipliedAlpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1});E.setClearColor(0,0),E.autoClear=!0;let D=E.getContext(),O=E.extensions.has(`EXT_color_buffer_float`)||E.extensions.has(`EXT_color_buffer_half_float`),k=new t,j=new s(-1,1,1,-1,1,400),M=be[w],ee={NB:M.NB,NP:M.NP,NBF:M.NBF,NPF:M.NPF},te=t=>{let i=_e[t].size[w],a=new h(i,i,f);return a.compareFunction=515,a.minFilter=l,a.magFilter=l,{key:t,rt:new n(i,i,{type:e,minFilter:_,magFilter:_,generateMipmaps:!1,depthTexture:a}),size:i,cam:new s(-1,1,1,-1,0,1),mat:new u,dir:new r(0,1,1).normalize(),dirty:!0,on:!0,inited:!1,P:[1,1,1,Math.tan(_e[t].r*L)],B:[.05,.03]}},N={sun:te(`sun`),lamp:te(`lamp`),fill:te(`fill`)};N.fill.dir.copy(ve);let P={uAmbTop:{value:new r},uAmbBot:{value:new r},uExpo:{value:new r(1,1,1)},uWall:{value:new r(.97,.976,.98)},uWallRad:{value:new r(1,1,1)},uView:{value:new r(0,Math.sin(R),Math.cos(R))},uSkyTint:{value:new r(.82,.88,.95)},uFrame:{value:0},uMirrorC:{value:new r},uMirrorR:{value:3.4}};for(let e of[`Sun`,`Lamp`,`Fill`]){let t=N[e.toLowerCase()];P[`u${e}Dir`]={value:t.dir},P[`u${e}Col`]={value:new r},P[`u${e}Mat`]={value:t.mat},P[`u${e}P`]={value:t.P},P[`u${e}B`]={value:t.B},P[`u${e}Map`]={value:t.rt.texture},P[`u${e}Cmp`]={value:t.rt.depthTexture}}let ne=new Map,re=new d(document.createElement(`canvas`)),F=(e,t={})=>{let n=e+(t.uGlyph?`:`+t.uGlyph.value.id:``),a=ne.get(n);if(a&&!t.uRect)return a;let o=e===`wall`?{a:[1,1,1],spec:0,kind:7}:ge[e],s=new i({vertexShader:ce,fragmentShader:ue,side:2,defines:ee,uniforms:{...P,uKind:{value:o.kind},uAlbedo:{value:new r(...o.a)},uSpec:{value:o.spec},uRect:{value:[0,0,1,1]},uGlyph:{value:re},...t}});return t.uRect||ne.set(n,s),s},le=new i({vertexShader:oe,fragmentShader:se,side:2}),I=new o(new a(1,1),F(`wall`));I.frustumCulled=!1,k.add(I);let z=[],Se=e=>{let t=document.createElement(`canvas`);t.width=t.height=256;let n=t.getContext(`2d`);n.fillStyle=`#000`,n.textAlign=`center`,n.textBaseline=`middle`,n.font=`400 176px "Zero Hei SC", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei UI", sans-serif`,n.fillText(e,128,136);let r=new d(t);return r.minFilter=l,r.generateMipmaps=!1,r};for(let e of S){let t=e.kind?ae[e.kind]():ie(),n=new v,r;for(let i of t.parts){let t;if(i.mat===`glyph`){let n=A(i.m);t=F(`glyph`,{uGlyph:{value:Se(e.glyph)},uRect:{value:[n.lo[0],n.lo[1],n.hi[0]-n.lo[0],n.hi[1]-n.lo[1]]}})}else t=F(i.mat);let a=new o(b(i.m),t);n.add(a),i.mat===`mirror`&&(r=a)}k.add(n),z.push({root:n,prop:t,lift:0,liftH:t.h,mirror:r})}let Ce=[],we=F(`board`),Te=new m;Te.setAttribute(`position`,new c([-1,-1,0,3,-1,0,-1,3,0],3));let Ee=new t,De=new s(-1,1,1,-1,0,1),B=new i({vertexShader:de,fragmentShader:fe,uniforms:{uPrev:{value:null},uCur:{value:null},uW:{value:1}},blending:0,depthTest:!1,depthWrite:!1}),V=new i({vertexShader:de,fragmentShader:pe,uniforms:{uTex:{value:null}},blending:0,depthTest:!1,depthWrite:!1}),H=new o(Te,V);H.frustumCulled=!1,Ee.add(H);let U=null,W=null,G=null,K=null,q=w===`low`?.6:1,J=null,Oe=-1,Y=0,X=0,ke=C.dpr,Z={frames:0,acc:0,accN:ye[w].n,mode:`none`,shadowMs:0,drawMs:0,lastMs:0,moveScale:w===`low`?.6:1};function Ae(){for(let e of[U,W,G,K])e?.dispose();K=null;let t={minFilter:_,magFilter:_,generateMipmaps:!1,depthBuffer:!1};U=new n(Y,X,{...t,type:e,depthBuffer:!0}),W=new n(Y,X,{...t,type:O?p:e}),G=new n(Y,X,{...t,type:O?p:e}),$=!1,q<1&&(K=new n(Math.max(1,Math.round(Y*q)),Math.max(1,Math.round(X*q)),{minFilter:l,magFilter:l,generateMipmaps:!1,type:e}))}function je(e,t=ke){J=e,ke=t;let n=Math.max(1,Math.round(J.w*ke)),r=Math.max(1,Math.round(J.h*ke));(n!==Y||r!==X)&&(Y=n,X=r,E.setPixelRatio(1),E.setSize(Y,X,!1),Ae());let i=J.s,a=J.w/2/i,s=J.h/2/i;j.left=-a,j.right=a,j.top=s,j.bottom=-s,j.near=1,j.far=400,j.position.set(0,Math.sin(R)*150,Math.cos(R)*150),j.up.set(0,1,0),j.lookAt(0,0,0),j.updateProjectionMatrix(),j.updateMatrixWorld();let c=e=>((J.h/2-e)/i+y.d*Math.sin(R))/Math.cos(R),l=e=>(e-J.w/2)/i;I.scale.set(a*2+40,s*2/Math.cos(R)+40,1),I.position.set(0,0,0);for(let e of Ce)k.remove(e),e.geometry.dispose();Ce.length=0;for(let e of J.rows){let t=(e.x1-e.x0)/i,n=new o(b(T(t,y.t,y.d,y.r,4)),we);n.position.set(l((e.x0+e.x1)/2),c(e.line)-y.t/2,y.d/2),k.add(n),Ce.push(n)}z.forEach((e,t)=>{let n=J.cells[t];if(!n)e.root.visible=!1;else if(Oe<0&&(e.root.visible=!0),e.root.position.set(l(n.x),c(n.line)+e.lift*.08*e.liftH,e.prop.z0),e.root.updateMatrixWorld(!0),e.mirror){let t=e.mirror.geometry.boundingSphere;P.uMirrorC.value.copy(t.center).applyMatrix4(e.mirror.matrixWorld),P.uMirrorR.value=t.radius}}),k.updateMatrixWorld(!0);for(let e of[`sun`,`lamp`,`fill`])N[e].dirty=!0}function Me(e,t){let n=z[e];if(!n||!J||Math.abs(n.lift-t)<1e-4)return;n.lift=t;let r=J.cells[e],i=e=>((J.h/2-e)/J.s+y.d*Math.sin(R))/Math.cos(R);n.root.position.y=i(r.line)+t*.08*n.liftH,n.root.updateMatrixWorld(!0),n.mirror&&P.uMirrorC.value.copy(n.mirror.geometry.boundingSphere.center).applyMatrix4(n.mirror.matrixWorld);for(let e of[`sun`,`lamp`,`fill`])N[e].dirty=!0}let Q={sunLow:1.62,sunNoon:.58,lamp:.84,fill:.12,ambTop:.8,ambBot:.6};function Ne(e,t){let n=e.sun>.001,r=e.lamp>.001,i=xe(e.az,e.el),a=xe(e.lampAz,e.lampEl);N.sun.dir.equals(i)||(N.sun.dir.copy(i),N.sun.dirty=!0),N.lamp.dir.equals(a)||(N.lamp.dir.copy(a),N.lamp.dirty=!0),N.sun.on=n,N.lamp.on=r;let o=t.flicker??1,s=Q.sunLow+(Q.sunNoon-Q.sunLow)*Math.min(1,Math.max(0,(e.el-9)/47)),c=e.sunCol.map(t=>t*s*e.sun),l=e.lampCol.map(t=>t*Q.lamp*e.lamp*o),u=e.skyCol.map(e=>e*Q.fill),d=e.skyCol.map(e=>e*Q.ambTop),f=e.skyCol.map(e=>e*Q.ambBot);P.uSunCol.value.set(...c),P.uLampCol.value.set(...l),P.uFillCol.value.set(...u),P.uAmbTop.value.set(d[0],d[1],d[2]),P.uAmbBot.value.set(f[0],f[1],f[2]);let p=[0,1,2].map(e=>c[e]*Math.max(0,i.z)+l[e]*Math.max(0,a.z)+u[e]*Math.max(0,ve.z)+(d[e]+f[e])/2),m=[1,3,5].map(e=>parseInt(t.wallHex.slice(e,e+2),16)),h=p.map((e,t)=>me(he(m[t]))/Math.max(1e-5,e));P.uExpo.value.set(h[0],h[1],h[2]),P.uWall.value.set(m[0]/255,m[1]/255,m[2]/255),P.uWallRad.value.set(p[0],p[1],p[2]),P.uSkyTint.value.set(...e.lamp>.5?[.93,.89,.84]:[.8+.1*e.warm,.87,.95])}let Pe=new r,Fe=()=>{let e=new r(1/0,1/0,1/0),t=new r(-1/0,-1/0,-1/0),n=n=>n.traverse(n=>{let r=n.geometry;if(!r||!n.visible)return;r.boundingBox||r.computeBoundingBox();let i=r.boundingBox;for(let r=0;r<8;r++)Pe.set(r&1?i.max.x:i.min.x,r&2?i.max.y:i.min.y,r&4?i.max.z:i.min.z).applyMatrix4(n.matrixWorld),e.min(Pe),t.max(Pe)});for(let e of z)e.root.visible&&n(e.root);for(let e of Ce)n(e);return{lo:e,hi:t}},Ie=new u().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);function Le(e){if(!J)return;let{lo:t,hi:n}=Fe(),i=t.clone().add(n).multiplyScalar(.5),a=Math.abs(e.dir.y)>.98?new r(0,0,-1):new r(0,1,0);e.cam.position.copy(i).addScaledVector(e.dir,200),e.cam.up.copy(a),e.cam.lookAt(i),e.cam.updateMatrixWorld(!0);let o=e.cam.matrixWorldInverse,s={x0:1/0,x1:-1/0,y0:1/0,y1:-1/0,z0:1/0,z1:-1/0},c=(e,t)=>{e.applyMatrix4(o),t&&(s.x0=Math.min(s.x0,e.x),s.x1=Math.max(s.x1,e.x),s.y0=Math.min(s.y0,e.y),s.y1=Math.max(s.y1,e.y)),s.z0=Math.min(s.z0,e.z),s.z1=Math.max(s.z1,e.z)};for(let e=0;e<8;e++)c(new r(e&1?n.x:t.x,e&2?n.y:t.y,e&4?n.z:t.z),!0);let l=(j.right-j.left)/2+2,u=(j.top-j.bottom)/2/Math.cos(R)+2;for(let[e,t]of[[-l,-u],[l,-u],[-l,u],[l,u]])c(new r(e,t,0),!1);let d=1.5+18*e.P[3];e.cam.left=s.x0-d,e.cam.right=s.x1+d,e.cam.bottom=s.y0-d,e.cam.top=s.y1+d,e.cam.near=-s.z1-2,e.cam.far=-s.z0+2,e.cam.updateProjectionMatrix(),e.mat.copy(Ie).multiply(e.cam.projectionMatrix).multiply(o);let f=e.cam.right-e.cam.left,p=e.cam.top-e.cam.bottom;e.P[0]=e.cam.far-e.cam.near,e.P[1]=1/f,e.P[2]=1/p;let m=Math.max(f,p)/e.size;e.B[0]=m*.9,e.B[1]=m*1.2+.01,I.visible=!1,k.overrideMaterial=le,E.setRenderTarget(e.rt),E.setClearColor(0xffffff,1),E.clear(!0,!0,!1),E.render(k,e.cam),E.setClearColor(0,0),k.overrideMaterial=null,I.visible=!0,e.dirty=!1}function Re(){let e=performance.now();for(let e of[`sun`,`lamp`,`fill`]){let t=N[e];t.dirty&&(t.on||e===`fill`||!t.inited)&&(Le(t),t.inited=!0)}Z.shadowMs=performance.now()-e}let ze=(e,t)=>{let n=1,r=0;for(;e>0;)n/=t,r+=e%t*n,e=Math.floor(e/t);return r};function Be(e){if(j.updateProjectionMatrix(),e>0){let t=ze(e,2)-.5,n=ze(e,3)-.5;j.projectionMatrix.elements[12]+=2*t/Y,j.projectionMatrix.elements[13]+=2*n/X,j.projectionMatrixInverse.copy(j.projectionMatrix).invert()}}let Ve=0,He=0,$=!1;function Ue(e=!1){if(!J)return;let t=performance.now();if(Re(),e&&U&&W&&G){Be(He+1),P.uFrame.value=He+1;let e=K??U;E.setRenderTarget(e),E.render(k,j),H.material=B,B.uniforms.uPrev.value=W.texture,B.uniforms.uCur.value=e.texture,B.uniforms.uW.value=$?.45:1,E.setRenderTarget(G),E.render(Ee,De),[W,G]=[G,W],$=!0,He++,Ge(),Be(0),Z.acc=1}else Be(0),P.uFrame.value=0,K?(E.setRenderTarget(K),E.render(k,j),H.material=V,V.uniforms.uTex.value=K.texture,E.setRenderTarget(null),E.render(Ee,De)):(E.setRenderTarget(null),E.render(k,j)),Z.acc=0,$=!1;if(Ve<3&&Z.frames>0){Ve++;let e=new Uint8Array(4);D.readPixels(0,0,1,1,D.RGBA,D.UNSIGNED_BYTE,e);let n=performance.now()-t;n>45&&q>.6&&(q=n>90?.5:.7,Ae(),$=!1,Z.moveScale=q)}Z.frames++,Z.mode=`move`,Z.lastMs=Z.drawMs=performance.now()-t}function We(e){if(!J||!U||!W||!G)return!0;let t=performance.now();Re();let n=Z.acc;Be(n),P.uFrame.value=n,E.setRenderTarget(U),E.render(k,j),H.material=B,B.uniforms.uPrev.value=W.texture,B.uniforms.uCur.value=U.texture,B.uniforms.uW.value=1/(n+1),E.setRenderTarget(G),E.render(Ee,De),[W,G]=[G,W],$=!0,Z.acc=n+1,Z.frames++;let r=Z.acc>=Z.accN;return(e||r)&&Ge(),Z.mode=r?`done`:`acc`,Be(0),Z.lastMs=performance.now()-t,r}function Ge(){H.material=V,V.uniforms.uTex.value=W.texture,E.setRenderTarget(null),E.render(Ee,De)}function Ke(){Z.acc=0,Z.mode=`acc`}function qe(){if(!J)return[];let e=new r;return z.map(t=>{if(!t.root.visible)return null;let n=1/0,r=-1/0,i=1/0,a=-1/0;t.root.traverse(t=>{let o=t.geometry;if(!o)return;let s=o.getAttribute(`position`);for(let o=0;o<s.count;o++)e.fromBufferAttribute(s,o).applyMatrix4(t.matrixWorld).project(j),n=Math.min(n,e.x),r=Math.max(r,e.x),i=Math.min(i,e.y),a=Math.max(a,e.y)});let o=e=>(e+1)/2*J.w,s=e=>(1-e)/2*J.h;return{x:o(n),y:s(a),w:o(r)-o(n),h:s(i)-s(a)}})}function Je(e){Oe=e,z.forEach((t,n)=>{t.root.visible=n===e});for(let e of[`sun`,`lamp`,`fill`])N[e].dirty=!0}function Ye(){for(let e of[U,W,G,K,N.sun.rt,N.lamp.rt,N.fill.rt])e?.dispose();k.traverse(e=>{let t=e;t.geometry&&t.geometry.dispose()});for(let e of ne.values())e.dispose();E.dispose()}return{renderer:E,gl:D,stats:Z,layout:je,setLift:Me,setLight:Ne,drawMove:Ue,accumulate:We,present:Ge,restartAcc:Ke,boxes:qe,solo:Je,dispose:Ye,get size(){return{pw:Y,ph:X,dpr:ke}},get dirty(){return N.sun.dirty||N.lamp.dirty||N.fill.dirty},cellCm:14}}export{z as createShelf,xe as dirOf};
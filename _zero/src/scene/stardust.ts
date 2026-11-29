// 星尘字（v3.3，Song 11-28 10:31 选的 A）：「字也是造出来的。」
// 这个文件管「画字」：字形图集（sdf.ts）、每个名字在中英两套字里的排法、那份清楚的细发光字（原生分辨率、按画面深度被造物挡住、
// 水里另画一遍倒影）、从造物身上掉下来聚成字的碎块（颜色、材质跟那样东西一样）。字放在哪、聚到哪了，由 ./words.ts 每帧定好写进来。
import {
  BoxGeometry, CustomBlending, DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter,
  LinearMipmapLinearFilter, Matrix3, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, RedFormat, RGFormat, Scene, ShaderMaterial, UnsignedByteType,
  Vector2, Vector3, Vector4, Float32BufferAttribute, ZeroFactor, type Texture, type Object3D,
} from 'three';
import { KAI } from 'virtual:guangshu';
import * as G from './glsl';
import { Atlas, SDF, famOf, KAI_FAM, type KaiInfo } from './sdf';

export type Lang = 'en' | 'zh';
export const FAM = { latin: 'Zero Display', cjk: 'Zero Hei SC' };

/** 一个名字（或那句话、wordmark）：中英两套字、字距（em）、行距（em）、碎块从哪来、多少块 */
export interface ItemDef {
  id: string;
  lines: Record<Lang, string[]>;
  ls: Record<Lang, number>;
  /** 行距（em）；v3.8 起中英可以不一样（「开天」那句话：英文小号大写、行距宽，中文照旧） */
  lh: number | Record<Lang, number>;
  scale?: Record<Lang, number>;   // 这一种语言的字比字号大多少（中英两套字号不一样时：wordmark、那句话……）
  src: number;           // -1 不聚（wordmark）；0 日 1 环 2 鲸 3 器 4 轨道；5 星（那句话，碎块就是天上那些星，另画）
  count: number;         // 碎块（高档）多少块
  glow: [number, number, number];      // 碎块的光（线性）：那样东西自己的颜色
  hot: boolean;          // 烧红的石块（日、器）
  emit: number;          // 每块石头自己发多少光（环、轨道）
  /** v3.7 光书：中文这份写成楷书（一颗彗星照笔顺写出来）。seq：一个字接一个字起笔、错开这么多（写字时间）；0 = 几个字一起写 */
  kai?: { seq: number };
  /** v3.7「进去」：字下面一道同色的细光线（底线） */
  line?: boolean;
}
/** v3.7 光书：排好的每个楷书字（笔头怎么走）：笔尖原点在字块里哪（em，字块正中是原点、y 朝上）、多大、在整份写字时间里什么时候写 */
export interface KaiGlyph { ch: string; info: KaiInfo; x: number; y: number; sc: number; t0: number; t1: number }
export interface Layout {
  n: number;             // 几个字（不含垫的那一块暗）
  box: Float32Array;     // 每格（含第 0 格：垫的暗）左、下、宽、高（em，字块正中是原点）
  uv: Float32Array;
  g: Float32Array;       // 什么时候亮、哪种
  k: Float32Array;       // v3.7：种类（0 细黑 1 垫的暗 2 光书 3 底线）、这个字什么时候起笔、写完、尾巴多长
  w: number; h: number;  // 字块多宽多高（em）
  pts: Float32Array;     // 碎块的落点：x、y（em）、那个字什么时候亮（三个一组）
  kai: KaiGlyph[];       // v3.7：光书的字（没有就是空的）
}
/** v3.7 光书：每个字写字时间的头这么多，是笔头从造物身上飞过来（还没落笔） */
export const KAI_FLY = 0.2;

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };

export interface ItemRt {
  def: ItemDef;
  lay: Record<Lang, Layout | null>;
  crisp: Record<Lang, Mesh | null>;
  refl: Record<Lang, Mesh | null>;
  swarm: Mesh | null;
  u: Record<string, { value: any }>;           // 几样共用的 uniform（位置、聚到哪、颜色……）
  alpha: Record<Lang, { value: number }>;
  swarmU: Record<string, { value: any }> | null;
  /** v3.7：中文那份自己的「聚到哪 / 写到哪」（光书照 P 算，不跟英文的星尘一起追）、加不加粗（楷书笔画本来就粗，不加） */
  uz: { value: number };
  kaiZh: boolean;
  // —— 每帧由 words.ts 定 ——
  vis: boolean;
}

export function createStardust(o: {
  scene: Scene;                  // 主场景：碎块、水里那遍字（只在倒影那遍画）
  textScene: Scene;              // 原生分辨率那一遍：清楚的字
  U: Record<string, { value: any }>;   // genesis 的共用 uniform（时钟、灯、倒影开关……）
  depth: () => Texture | null;   // 画面的深度
  mirrorOnly: Object3D[];        // genesis 在画倒影那遍时打开这些
  hwDepth?: boolean;             // v3.5 手机：画面直接画在画布上（没有画面那张深度图），清楚的字在同一个深度缓冲上按深度测试被造物挡住
  idle?: () => Promise<void>;    // v3.6：搭字分段做，每段之前等用户停下来（在动的时候不抢那几毫秒：字反正要等停下来才露面）
}) {
  const atlas = new Atlas(200);
  const tex = new DataTexture(atlas.data, atlas.W, atlas.H, RedFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = false;
  tex.needsUpdate = true;
  // v3.7 光书：每个像素什么时候被写到（两个字节，取最近的那个像素，不插值、不做 mipmap）。还没烤楷书的时候先给一张 1×1
  const auxTex = (data: Uint8Array, w: number, h: number) => {
    const t = new DataTexture(data, w, h, RGFormat, UnsignedByteType);
    t.magFilter = NearestFilter; t.minFilter = NearestFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    return t;
  };
  const auxU = { value: auxTex(new Uint8Array(2), 1, 1) };
  let texVer = -1, texAt = -1e9, texH = atlas.H;
  const atlasSize = new Vector2(atlas.W, atlas.H);
  const canvasSize = new Vector2(1, 1);
  const nf = new Vector2(1, 6000);
  const useDepth = { value: 0 };
  const depthU = { value: null as Texture | null };

  // 退路 B 的列表：画面压暗（墨蓝 80%）。画在清楚的字那一遍、字的前面（字不被压暗）
  const veilA = { value: 0 };
  const veil = (() => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.instanceCount = 1;
    const m = new ShaderMaterial({
      uniforms: { uA: veilA, uInk: o.U.uInk },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'precision highp float; uniform float uA; uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk * uA, uA); }',
      transparent: true, depthTest: false, depthWrite: false,
    });
    m.blending = CustomBlending;
    m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    mesh.visible = false;
    o.textScene.add(mesh);
    return mesh;
  })();
  // v3.7 光书的笔头：一颗彗星一个字（飞出来、照笔顺写），每帧 words.ts 算好位置写进来。主画面那遍画在字那一层（加法、发光）；
  // 水里的倒影另画一遍（跟字一样，只在倒影那遍打开）。最多 MAXC 颗（「开天」那句话十八个字 + 天上五个名字也够）
  const MAXC = 64;
  const comet = (() => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const P = new Float32Array(MAXC * 4), C = new Float32Array(MAXC * 4);
    const aP = new InstancedBufferAttribute(P, 4), aC = new InstancedBufferAttribute(C, 4);
    g.setAttribute('aCP', aP);
    g.setAttribute('aCC', aC);
    g.instanceCount = 1;   // 一颗看不见的（亮度 0）：热身那一下也把显卡程序编好
    const mk = (mirror: boolean) => {
      const m = new ShaderMaterial({
        uniforms: { ...o.U },
        vertexShader: G.COMMON + G.COMET_VERT,
        fragmentShader: G.COMMON + G.FRAG + G.COMET_FRAG,
        transparent: true, depthWrite: false, depthTest: mirror || !!o.hwDepth,
      });
      m.forceSinglePass = true;
      m.blending = CustomBlending;
      m.blendSrc = OneFactor; m.blendDst = OneFactor; m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor;
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = mirror ? 9 : 2;
      mesh.visible = false;
      return mesh;
    };
    const crisp = mk(false), refl = mk(true);
    o.textScene.add(crisp);
    o.scene.add(refl);
    o.mirrorOnly.push(refl);
    let n = 0;
    return {
      reset() { n = 0; },
      add(x: number, y: number, z: number, size: number, r: number, gg: number, b: number, a: number) {
        if (n >= MAXC || a <= 0.002) return;
        P.set([x, y, z, size], n * 4);
        C.set([r, gg, b, a], n * 4);
        n++;
      },
      /** 这一帧的笔头都写好了：交给显卡、开关 */
      commit(reflOn: boolean) {
        g.instanceCount = Math.max(1, n);
        if (!n) C.fill(0, 0, 4);
        aP.needsUpdate = true; aC.needsUpdate = true;
        crisp.visible = n > 0;
        refl.userData.want = n > 0 && reflOn;
      },
      get n() { return n; },
    };
  })();

  const items = new Map<string, ItemRt>();
  const defs: ItemDef[] = [];
  let built = false;

  function define(d: ItemDef) { defs.push(d); }

  // —— 排字：一行一行，字距、拉丁字母的字偶距；字块正中是原点（y 朝上）——
  /** v3.7 光书：这一份（语言）写不写成楷书；写的话，这个字有没有烤好的笔画 */
  const kaiOn = (d: ItemDef, lang: Lang) => lang === 'zh' && !!d.kai;
  const isHan = (ch: string) => /\p{Script=Han}/u.test(ch);
  function famFor(d: ItemDef, lang: Lang, ch: string) {
    if (kaiOn(d, lang) && isHan(ch) && atlas.has(KAI_FAM, ch)) return KAI_FAM;
    return famOf(ch, FAM.latin, FAM.cjk);
  }
  /** 楷书的字先烤进图集（字形图 + 每个像素什么时候写到）；数据里没有的字退回细黑 */
  function bakeKai(ch: string) {
    if (atlas.has(KAI_FAM, ch)) return true;
    const k = KAI[ch];
    if (!k) return false;
    atlas.addKai(ch, k.s, k.m);
    return true;
  }

  function layout(d: ItemDef, lang: Lang, nPts: number): Layout {
    const lines = d.lines[lang];
    const ls = d.ls[lang];
    const lh = typeof d.lh === 'number' ? d.lh : d.lh[lang];
    const E = SDF.em;
    type Q = { x: number; y: number; w: number; h: number; u0: number; v0: number; u1: number; v1: number; line: number; xc: number; ink: Uint16Array; gw: number; gh: number; ox: number; oy: number; kai: KaiInfo | null; px: number; py: number; ci: number; ch: string };
    const quads: Q[] = [];
    const widths: number[] = [];
    let ci = 0;   // 第几个字（写字的先后：从左到右、一行接一行）
    lines.forEach((line, li) => {
      let pen = 0;
      const chars = [...line];
      const lq: Q[] = [];
      chars.forEach((ch, i) => {
        const fam = famFor(d, lang, ch);
        if (!atlas.has(fam, ch)) atlas.add(fam, ch);
        const g = atlas.glyphs.get(atlas.key(fam, ch))!;
        if (g.w > 0) {
          lq.push({
            x: pen + g.l, y: g.b, w: g.w / E, h: g.h / E,
            u0: g.x / atlas.W, u1: (g.x + g.w) / atlas.W, v0: (g.y + g.h) / atlas.H, v1: g.y / atlas.H,
            line: li, xc: pen + g.adv / 2, ink: g.ink, gw: g.w, gh: g.h, ox: pen + g.l, oy: g.b,
            kai: g.kai ?? null, px: pen, py: 0, ci: g.kai ? ci++ : -1, ch,
          });
        }
        pen += g.adv;
        if (i < chars.length - 1) {
          const nx = chars[i + 1];
          pen += ls;
          if (fam === FAM.latin && famOf(nx, FAM.latin, FAM.cjk) === FAM.latin) pen += atlas.kern(fam, ch, nx);
        }
      });
      widths.push(pen);
      quads.push(...lq);
    });
    const w0 = Math.max(...widths, 0.01);
    const nL = lines.length;
    // 竖着：每行的视觉正中（拉丁大写、汉字都约在基线上 0.36 em）排在 (nL − 1) / 2 行距上下
    const vis = 0.36;
    for (const q of quads) {
      const dx = -widths[q.line] / 2;
      const by = ((nL - 1) / 2 - q.line) * lh - vis;
      q.x += dx; q.y += by; q.xc += dx; q.ox += dx; q.oy += by; q.px += dx; q.py += by;
    }
    const sc = d.scale?.[lang] ?? 1;
    if (sc !== 1) for (const q of quads) { q.x *= sc; q.y *= sc; q.w *= sc; q.h *= sc; q.xc *= sc; q.ox *= sc; q.oy *= sc; q.px *= sc; q.py *= sc; }
    const w = w0 * sc;
    const lineH = d.line ? 0.62 : 0;   // 「进去」：底线那一截
    const h = ((nL - 1) * lh + 0.92 + lineH) * sc;
    const r = rng(hashStr(d.id + lang));
    // 每个字什么时候亮：从左往右带一点乱（多行的往下一行稍晚一点）
    const g0s = quads.map((q) => 0.42 + 0.26 * (0.72 * ((q.xc + w / 2) / w) + 0.12 * (q.line / Math.max(1, nL - 1)) + 0.16 * r()));
    // v3.7 光书：每个字在整份写字时间（0..1）里什么时候起笔、写完——几个字一起写（栏目名），或者一个字接一个字起笔、错开一点（「开天」那句话）
    const nk = ci;
    const seq = d.kai?.seq ?? 0;
    const step = nk > 1 && seq > 0 ? Math.min(seq, 0.7 / (nk - 1)) : 0;
    const durK = 1 - step * Math.max(0, nk - 1);
    const kai: KaiGlyph[] = [];
    const n = quads.length + (d.line ? 1 : 0);
    const box = new Float32Array((n + 1) * 4), uv = new Float32Array((n + 1) * 4), g = new Float32Array((n + 1) * 2), kk = new Float32Array((n + 1) * 4);
    // 第 0 格：字底下垫的一小团暗（比字块大一圈）
    const px0 = 1.3, py0 = 1.05;
    box.set([-w / 2 - px0, -h / 2 - py0, w + px0 * 2, h + py0 * 2], 0);
    g.set([0.5, 1], 0);   // 垫的暗跟着字一起出来（字开始亮的时候才有）
    kk.set([1, 0, 1, 0], 0);
    quads.forEach((q, i) => {
      box.set([q.x, q.y, q.w, q.h], (i + 1) * 4);
      uv.set([q.u0, q.v0, q.u1, q.v1], (i + 1) * 4);
      g.set([g0s[i], 0], (i + 1) * 2);
      if (q.kai) {
        const t0 = q.ci * step, t1 = t0 + durK;
        kk.set([2, t0, t1, q.kai.tail], (i + 1) * 4);
        kai.push({ ch: q.ch, info: q.kai, x: q.px, y: q.py, sc, t0, t1 });
      } else kk.set([0, 0, 1, 0], (i + 1) * 4);
    });
    if (d.line) {
      // 底线：一道同色的细光线，在字下面，比字宽一点
      const j = quads.length + 1;
      box.set([-w / 2 - 0.15 * sc, (-vis - 0.62) * sc, w + 0.3 * sc, 0.5 * sc], j * 4);
      g.set([0, 0], j * 2);
      kk.set([3, 0, 1, 0], j * 4);
    }
    // 碎块的落点：在所有笔画像素里均匀地挑
    const total = quads.reduce((s, q) => s + q.ink.length / 2, 0);
    const pts = new Float32Array(nPts * 3);
    if (total > 0) {
      const cum: number[] = [];
      let acc = 0;
      for (const q of quads) { acc += q.ink.length / 2; cum.push(acc); }
      for (let i = 0; i < nPts; i++) {
        const t = r() * total;
        let qi = 0;
        while (cum[qi] <= t) qi++;
        const q = quads[qi];
        const k = Math.min(q.ink.length / 2 - 1, Math.floor(t - (qi ? cum[qi - 1] : 0)));
        const px = q.ink[k * 2], py = q.ink[k * 2 + 1];
        pts[i * 3] = q.ox + ((px + 0.5 + (r() - 0.5) * 0.6) / E) * sc;
        pts[i * 3 + 1] = q.oy + ((q.gh - py - 0.5 + (r() - 0.5) * 0.6) / E) * sc;
        pts[i * 3 + 2] = g0s[qi];
      }
    }
    return { n, box, uv, g, k: kk, w, h, pts, kai };
  }

  const quadGeo = () => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    return g;
  };
  const box = new BoxGeometry(1, 1, 1);

  function textMesh(lay: Layout, u: Record<string, { value: any }>, alpha: { value: number }, mirror: boolean) {
    const geo = quadGeo();
    geo.setAttribute('aBox', new InstancedBufferAttribute(lay.box, 4));
    geo.setAttribute('aUV', new InstancedBufferAttribute(lay.uv, 4));
    geo.setAttribute('aG', new InstancedBufferAttribute(lay.g, 2));
    geo.setAttribute('aK', new InstancedBufferAttribute(lay.k, 4));
    geo.instanceCount = lay.n + 1;
    const mat = new ShaderMaterial({
      uniforms: {
        ...o.U, ...u, uAlpha: alpha,
        uAtlas: { value: tex }, uAtlasSize: { value: atlasSize }, uSpread: { value: SDF.spread }, uInMax: { value: SDF.inMax },
        uDepth: depthU, uCanvas: { value: canvasSize }, uNF: { value: nf }, uUseDepth: useDepth,
        uAux: auxU, uFly: { value: KAI_FLY },
      },
      vertexShader: G.COMMON + G.TEXT_VERT,
      fragmentShader: G.COMMON + G.FRAG + G.TEXT_FRAG,
      transparent: true, depthWrite: false, depthTest: mirror || !!o.hwDepth, side: DoubleSide,
    });
    // v3.5：平的一块字，正反面一遍画完跟分两遍一样（three 对「透明 + 双面」默认分两遍、每遍重新挑着色器）
    mat.forceSinglePass = true;
    mat.blending = CustomBlending;
    if (mirror) { mat.blendSrc = OneFactor; mat.blendDst = OneFactor; mat.blendSrcAlpha = ZeroFactor; mat.blendDstAlpha = OneFactor; }
    else { mat.blendSrc = OneFactor; mat.blendDst = OneMinusSrcAlphaFactor; mat.blendSrcAlpha = OneFactor; mat.blendDstAlpha = OneMinusSrcAlphaFactor; }
    const m = new Mesh(geo, mat);
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = mirror ? 9 : 1;
    return m;
  }

  function swarmMesh(d: ItemDef, en: Layout, zh: Layout, u: Record<string, { value: any }>) {
    const N = d.count;
    const geo = new InstancedBufferGeometry();
    geo.setIndex(box.getIndex());
    geo.setAttribute('position', box.getAttribute('position'));
    geo.setAttribute('normal', box.getAttribute('normal'));
    const r = rng(hashStr(d.id + 'swarm'));
    const seed = new Float32Array(N * 4), idx = new Float32Array(N), te = new Float32Array(N * 3), tz = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      seed.set([r(), r(), r(), r()], i * 4);
      idx[i] = i / N;
      te.set(en.pts.subarray(i * 3, i * 3 + 3), i * 3);
      tz.set(zh.pts.subarray(i * 3, i * 3 + 3), i * 3);
    }
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    geo.setAttribute('aIdx', new InstancedBufferAttribute(idx, 1));
    geo.setAttribute('aTE', new InstancedBufferAttribute(te, 3));
    geo.setAttribute('aTZ', new InstancedBufferAttribute(tz, 3));
    geo.instanceCount = N;
    const su: Record<string, { value: any }> = {
      uN: { value: N }, uForm: { value: 1 }, uC: { value: new Vector3() }, uScale: { value: 1 },
      uGlowCol: { value: new Vector3(...d.glow) }, uGlow: { value: 0.6 }, uHot: { value: d.hot ? 1 : 0 }, uCDark: { value: 0 },
      uEmit: { value: d.emit }, uBright: { value: 1 },
      uMote: { value: 0.035 }, uChip: { value: 3 }, uSrc: { value: d.src },
      uSC: { value: new Vector3() }, uSRot: { value: new Matrix3() }, uSP: { value: new Vector4(46, 0, 0, 0) },
      uRA: { value: new Matrix3() }, uRB: { value: new Matrix3() }, uRC: { value: new Matrix3() },
    };
    const mat = new ShaderMaterial({
      uniforms: { ...o.U, ...u, ...su },
      vertexShader: G.COMMON + G.CHIP_HEAD + G.DUST_CHIP + G.CHIP_MAIN,
      fragmentShader: G.COMMON + G.FRAG + G.CHIP_FRAG,
    });
    const m = new Mesh(geo, mat);
    m.frustumCulled = false;
    m.visible = false;
    return { m, su };
  }

  /** 字体载好以后：排字、算字形、搭网格（分几小段做，不卡开场）。wordmark 先做 */
  async function build(order: string[]) {
    if (built) return;
    const sorted = [...defs].sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
    // 先把要用到的字一个个画进图集（每段 ~6 毫秒）
    const want: [string, string][] = [];
    for (const d of sorted) for (const l of ['en', 'zh'] as Lang[]) for (const line of d.lines[l]) for (const ch of line) {
      // v3.7 光书：中文那份的汉字烤楷书（数据里有的），别的照旧画细黑
      const fam = kaiOn(d, l) && isHan(ch) && KAI[ch] ? KAI_FAM : famOf(ch, FAM.latin, FAM.cjk);
      if (!want.some(([f, c]) => f === fam && c === ch)) want.push([fam, ch]);
    }
    let i = 0;
    while (i < want.length) {
      if (o.idle) await o.idle();
      const t0 = performance.now();
      while (i < want.length && performance.now() - t0 < 6) {
        const [f, c] = want[i];
        if (f === KAI_FAM) bakeKai(c); else atlas.add(f, c);
        i++;
      }
      if (i < want.length) await new Promise((r) => setTimeout(r, 0));
    }
    for (const d of sorted) {
      if (o.idle) await o.idle();
      const u: Record<string, { value: any }> = {
        uAnchor: { value: new Vector3() }, uRight: { value: new Vector3(1, 0, 0) }, uUp: { value: new Vector3(0, 1, 0) }, uNorm: { value: new Vector3(0, 0, 1) },
        uF: { value: 0 }, uLang: { value: 0 }, uReveal: { value: 0 },
        uCore: { value: new Vector3(1, 1, 1) }, uCoreA: { value: 0.92 }, uGlow: { value: new Vector3(0.5, 0.5, 0.5) }, uShadow: { value: 0.5 }, uBold: { value: 0 },
        uMirInf: { value: d.id === 'motto' ? 1 : 0 },
        uHot: { value: 0 }, uBreath: { value: 0 }, uKaiZh: { value: 0 },
      };
      const n = Math.max(1, d.count);
      const en = layout(d, 'en', n), zh = layout(d, 'zh', n);
      const alpha = { en: { value: 0 }, zh: { value: 0 } };
      const kaiZh = zh.kai.length > 0;
      // v3.7：中文那份写成光书的，「写到哪」照 P 算（不跟英文的星尘一起按时间追），楷书笔画也不用加粗——这两样给它单独一份
      const uz = { value: 0 };
      const uzh = kaiZh ? { ...u, uF: uz, uBold: { value: 0 } } : u;
      const it: ItemRt = { def: d, lay: { en, zh }, crisp: { en: null, zh: null }, refl: { en: null, zh: null }, swarm: null, u, alpha, swarmU: null, uz, kaiZh, vis: false };
      for (const l of ['en', 'zh'] as Lang[]) {
        const ul = l === 'zh' ? uzh : u;
        const c = textMesh(it.lay[l]!, ul, alpha[l], false);
        o.textScene.add(c);
        it.crisp[l] = c;
        const rf = textMesh(it.lay[l]!, ul, alpha[l], true);
        o.scene.add(rf);
        o.mirrorOnly.push(rf);
        it.refl[l] = rf;
      }
      if (d.src >= 0 && d.src <= 4 && d.count > 0) {
        const { m, su } = swarmMesh(d, en, zh, u);
        o.scene.add(m);
        it.swarm = m;
        it.swarmU = su;
      }
      items.set(d.id, it);
      await new Promise((r) => setTimeout(r, 0));
    }
    built = true;
  }

  /** 图集交给显卡那份（下一回画字的时候整张上传、做 mipmap）。v3.6：搭好字以后马上叫一回，热身画字那一下就传好，不留到头一回真画字 */
  function syncAtlas() {
    if (atlas.version === texVer) return;
    texVer = atlas.version;
    texAt = performance.now();
    // 图集长高了：GL 那边的纹理大小是定死的（texStorage），得扔掉重建，不然往里写会越界、新字写不进去
    if (atlas.H !== texH) { tex.dispose(); texH = atlas.H; }
    (tex.image as { data: Uint8Array; width: number; height: number }) = { data: atlas.data, width: atlas.W, height: atlas.H };
    atlasSize.set(atlas.W, atlas.H);
    tex.needsUpdate = true;
    // v3.7 光书那一张：大小变了（头一回烤楷书、图集长高）就换一张新的，没变就整张重传
    if (atlas.aux) {
      const a = auxU.value;
      if (a.image.width !== atlas.W || a.image.height !== atlas.H) { a.dispose(); auxU.value = auxTex(atlas.aux, atlas.W, atlas.H); }
      else { (a.image as { data: Uint8Array }).data = atlas.aux; a.needsUpdate = true; }
    }
  }
  /** 每帧：图集有新字就重传（搭字那一阵最多 4 回/秒，别每帧传几 MB）；画布、深度、远近平面 */
  function frame(canvasW: number, canvasH: number, depth: Texture | null, near: number, far: number) {
    const now = performance.now();
    if (atlas.version !== texVer && (built || now - texAt > 250)) syncAtlas();
    canvasSize.set(canvasW, canvasH);
    depthU.value = depth;
    useDepth.value = depth ? 1 : 0;
    nf.set(near, far);
  }

  return {
    atlas, define, build, frame, items, syncAtlas, comet,
    get built() { return built; },
    setVeil(a: number) { veilA.value = a; veil.visible = a > 0.002; },
    /** 档位：每个名字多少块碎块 */
    setBudget(k: number) {
      for (const it of items.values()) if (it.swarm) (it.swarm.geometry as InstancedBufferGeometry).instanceCount = Math.max(16, Math.round(it.def.count * k));
    },
  };
}
export type Stardust = ReturnType<typeof createStardust>;

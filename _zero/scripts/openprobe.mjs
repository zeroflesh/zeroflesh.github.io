// 临时（384）：开场那几秒停不停。改前（BEFORE）、改后（BASE）交替冷启动，量第一帧、开场 7 秒里最长的几下停顿。
// 每帧画完读 1 个像素，等显卡真画完：停在显卡那头的也量得出来。sync=0 那几回不等，看主线程自己。
import { mkdirSync, writeFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
const pw = await import(process.env.PW_MODULE || 'playwright');
const ENGINE = process.env.ENGINE || 'webkit', out = process.argv[2] || '.', N = +(process.env.N || 5);
mkdirSync(out, { recursive: true });
const A = process.env.BASE, B = process.env.BEFORE;
// SITES='名字=网址|名字=网址'：比几样就写几样；不写就是改前、改后两样
const SITES = process.env.SITES ? process.env.SITES.split('|').map((x) => { const k = x.indexOf('='); return [x.slice(0, k), x.slice(k + 1)]; }) : [['改前', B], ['改后', A]];
const SIZES = [['手机', 390, 844, 3], ['电脑', 1440, 900, 1]].filter((x) => !process.env.SIZE || process.env.SIZE === x[0]), SYNC = (process.env.SYNC || '1,0').split(',').map(Number);
if (ENGINE !== 'webkit' && !process.env.ANY) { writeFileSync(`${out}/v39-${ENGINE}.md`, '跳过\n'); writeFileSync(`${out}/v39-${ENGINE}.json`, '{}'); process.exit(0); }
/** 苹果的着色器缓存清掉：每回都是头一回来 */
function cold() {
  if (process.platform !== 'darwin') return;
  const n = [];
  for (const k of ['DARWIN_USER_CACHE_DIR', 'DARWIN_USER_TEMP_DIR']) {
    let d = ''; try { d = execSync(`getconf ${k}`).toString().trim(); } catch { continue; }
    const walk = (p, dep) => { let L = []; try { L = readdirSync(p, { withFileTypes: true }); } catch { return; } for (const e of L) { if (!e.isDirectory()) continue; const q = `${p}/${e.name}`; if (/com\.apple\.metal|gpuarchiver/i.test(e.name)) { try { rmSync(q, { recursive: true, force: true }); n.push(e.name); } catch { /* 用着就算了 */ } } else if (dep < 3) walk(q, dep + 1); } };
    if (existsSync(d)) walk(d, 0);
  }
  return n.length;
}
const md = ['# 开场那几秒（' + ENGINE + '）', '', '| 哪版 | 尺寸 | 等显卡 | 第一帧 毫秒 | 字露面 | 全热完 | 7 秒里几帧 | 最长几下（第一帧之后多少毫秒：停多久 @P） | 超过 100 毫秒的加起来 | 编译扩展 | 清了几处缓存 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
const res = [];
for (const [tag, w, h, d] of SIZES) for (const sync of SYNC) for (let i = 0; i < N; i++) for (const [name, base] of i % 2 ? SITES.slice().reverse() : SITES) {
  const cl = cold();
  const b = await pw[ENGINE].launch(process.env.CHANNEL ? { channel: process.env.CHANNEL, args: ['--ignore-gpu-blocklist', '--enable-gpu'] } : {});
  try {
    const c = await b.newContext(tag === '手机' ? { viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.addInitScript((sync) => {
      const raf = window.requestAnimationFrame.bind(window), L = (window.__L = []), px = new Uint8Array(4); let gl = null;
      const g0 = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) { const r = g0.call(this, t, ...a); if (/webgl/.test(t) && r && !gl) gl = r; return r; };
      window.requestAnimationFrame = (f) => raf((t) => {
        const a = performance.now(); f(t); const m = performance.now();
        const z = window.__zero; if (!z || z.frames() < 1) return;
        if (sync && gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const e = performance.now(), q = z.q?.(); if (L.length && L[L.length - 1][4] === z.frames()) return;
        L.push([e, m - a, e - a, z.P?.() ?? 0, z.frames(), q?.warmLeft ?? -1, q?.textReady ? 1 : 0]);
      });
    }, sync);
    await p.goto(`${base}${base.includes('?') ? '&' : '/?'}dpr=${process.env.DPR || 0.5}`, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__L.length > 1 && performance.now() - window.__L[0][0] > 9000, null, { timeout: 120000 });
    const r = await p.evaluate(() => ({ L: window.__L, ext: !!document.createElement('canvas').getContext('webgl2')?.getExtension('KHR_parallel_shader_compile') }));
    const L = r.L, t0 = L[0][0], g = L.slice(1).map((x, k) => ({ at: Math.round(x[0] - t0), dt: x[0] - L[k][0], P: +x[3].toFixed(2) })).filter((x) => x.at < 7000);
    const top = g.slice().sort((a, b) => b.dt - a.dt).slice(0, 6), lost = g.filter((x) => x.dt > 100).reduce((s, x) => s + x.dt, 0);
    const txt = L.find((x) => x[6]), warm = L.find((x) => x[5] === 0);
    const row = { name, tag, sync, first: Math.round(t0), text: txt ? Math.round(txt[0]) : null, warm: warm ? Math.round(warm[0]) : null, n: g.length, top, lost: Math.round(lost), ext: r.ext, cl };
    res.push(row);
    md.push(`| ${name} | ${tag} | ${sync ? '等' : '—'} | ${row.first} | ${row.text ?? '—'} | ${row.warm ?? '—'} | ${row.n} | ${top.map((x) => `${x.at}：${x.dt.toFixed(0)} @${x.P}`).join('，')} | ${row.lost} | ${r.ext ? '有' : '没有'} | ${cl ?? '—'} |`);
    console.log(md[md.length - 1]);
  } catch (e) { console.log(name, tag, String(e).split('\n')[0]); }
  await b.close();
}
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
md.push('', '中位数：', '');
for (const tag of ['手机', '电脑']) for (const sync of [1, 0]) for (const [name] of SITES) { const R = res.filter((r) => r.tag === tag && r.sync === sync && r.name === name); if (R.length) md.push(`- ${tag}${sync ? '（等显卡）' : ''} ${name}：第一帧 ${med(R.map((r) => r.first))}，字露面 ${med(R.map((r) => r.text ?? 99999))}，全热完 ${med(R.map((r) => r.warm ?? 99999))}，最长一下 ${med(R.map((r) => r.top[0]?.dt ?? 0)).toFixed(0)}，第二长 ${med(R.map((r) => r.top[1]?.dt ?? 0)).toFixed(0)}，超过 100 毫秒的加起来 ${med(R.map((r) => r.lost))}，7 秒里 ${med(R.map((r) => r.n))} 帧`); }
console.log(md.slice(-9).join('\n'));
writeFileSync(`${out}/v39-${ENGINE}.md`, md.join('\n') + '\n'); writeFileSync(`${out}/v39-${ENGINE}.json`, JSON.stringify(res));

// 临时探测（383）：v3.9 / v4.0 头一版 / v4.0 木纹直接算 三份货架，第一帧按 GL 调用拆开计时；再跑真验收里的 first 那一部分。量完这个分支就不要了。
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { rolldown } from 'rolldown';

const out = process.argv[2], ENGINE = process.env.ENGINE || 'chromium';
mkdirSync(out, { recursive: true });
const pw = await import('playwright');
const md = [`# 探测（${ENGINE}）`, ''];
const say = (s) => { md.push(s); console.log(s); writeFileSync(`${out}/v39-${ENGINE}.md`, md.join('\n') + '\n'); writeFileSync(`${out}/v39-${ENGINE}.json`, '{}'); };

if (ENGINE !== 'firefox') {
  const js = {};
  for (const [v, dir] of [['a', 'probe/a'], ['b', 'probe/b'], ['c', 'src/shelf']]) {
    writeFileSync(`probe/entry-${v}.ts`, `export { createShelf } from '../${dir}/shelf'; export { PROPS } from '../${dir}/props'; export { makeClock } from '../${dir}/clock';\n`);
    const b = await rolldown({ input: `probe/entry-${v}.ts`, platform: 'browser' });
    const { output } = await b.generate({ format: 'esm' });
    js[v] = output[0].code;
  }
  const html = (v) => `<!doctype html><meta charset="utf-8"><script type="module">
    const T = window.T = {}; let on = true;
    const proto = WebGL2RenderingContext.prototype;
    for (const k of Object.getOwnPropertyNames(proto)) { const d = Object.getOwnPropertyDescriptor(proto, k); if (d && typeof d.value === 'function') { const f = d.value; proto[k] = function (...a) { const t = performance.now(); const r = f.apply(this, a); const dt = performance.now() - t; const q = k === 'texImage2D' ? k + ':' + (a.find((x) => x && typeof x === 'object')?.constructor?.name || 'null') : k; T[q] = (T[q] || 0) + dt; return r; }; } }
    const { createShelf, PROPS, makeClock } = await import('/${v}.js');
    const clock = makeClock(), isNew = 'book' in PROPS, kinds = isNew ? ['juicer', 'mirror', 'compass', 'one', 'house', 'book'] : ['juicer', 'mirror', 'compass', 'frame', 'house', 'chip'];
    window.run = ({ tier, w, h, dpr, aa }) => {
      const t = [performance.now()], cv = document.createElement('canvas'); document.body.append(cv); cv.style.cssText = 'width:' + w + 'px;height:' + h + 'px';
      const s = Math.min(13, (w - 42) / 42), x0 = (w - 42 * s) / 2;
      for (const k of kinds) PROPS[k](); t.push(performance.now());
      const sh = createShelf(cv, kinds.map((k) => ({ slug: k, kind: k, glyph: '' })), { tier, dpr, aa }); t.push(performance.now());
      sh.layout({ w, h, s, cells: kinds.map((_, i) => ({ x: x0 + s * (7 + 14 * (i % 3)), line: i < 3 ? 14.6 * s : 42 * s })), rows: [{ line: 14.6 * s, x0, x1: w - x0 }, { line: 42 * s, x0, x1: w - x0 }] }, dpr);
      const L = clock.light(clock.RISE); sh.setLight(L, { wallHex: L.hex }); t.push(performance.now());
      for (const k in T) T[k] = 0;
      sh.drawMove(false); t.push(performance.now());
      const top = Object.entries(T).filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + ' ' + Math.round(v)).join('，');
      const px = new Uint8Array(4); sh.gl.readPixels(0, 0, 1, 1, sh.gl.RGBA, sh.gl.UNSIGNED_BYTE, px); t.push(performance.now());
      const d = t.slice(1).map((v, i) => Math.round(v - t[i]));
      const e = sh.gl.getExtension('WEBGL_debug_renderer_info');
      return { model: d[0], create: d[1], layout: d[2], first: d[3], sync: d[4], top, gl: e ? sh.gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '' };
    };
    window.ready = true;
  </script>`;
  const srv = createServer((q, r) => { const m = q.url.match(/^\/([abc])\.(js|html)/); if (!m) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': m[2] === 'js' ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(m[2] === 'js' ? js[m[1]] : html(m[1])); }).listen(4399);
  const browser = ENGINE === 'webkit' ? await pw.webkit.launch() : await pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const name = { a: 'v3.9', b: 'v4.0 头一版', c: 'v4.0 木纹直接算' };
  for (const [cn, c] of [['电脑 high', { tier: 'high', w: 876, h: 766, dpr: 1, aa: true }], ['电脑 high 不开 MSAA', { tier: 'high', w: 876, h: 766, dpr: 1, aa: false }], ['手机 mid', { tier: 'mid', w: 390, h: 583, dpr: 3, aa: false }]]) {
    say(`\n## ${cn}\n`);
    for (let k = 0; k < 4; k++) for (const v of ['a', 'b', 'c']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
      page.on('pageerror', (e) => say('PE ' + String(e).slice(0, 300)));
      await page.goto(`http://127.0.0.1:4399/${v}.html`); await page.waitForFunction('window.ready', null, { timeout: 30000 });
      const r = await page.evaluate((x) => window.run(x), c);
      if (k === 0 && v === 'a') say(`显卡：${r.gl}`);
      say(`- 第 ${k + 1} 回 ${name[v]}：模型 ${r.model}，建 ${r.create}，排版 ${r.layout}，**第一帧 ${r.first}**，等画完 ${r.sync}；${r.top}`);
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
}
// 真验收里的 first：整页的第一帧、帧率，跟 v3.9 轮着比
const r = spawnSync(process.execPath, ['scripts/v39-real.mjs', `${out}/real`], { env: { ...process.env, ONLY: 'first', STRICT: '0' }, encoding: 'utf8', timeout: 900000 });
say('\n## 整页（真验收的 first）\n'); say('```\n' + (r.stdout || '').slice(-3500) + (r.stderr || '').slice(-1500) + '\n```');

// v4.0「立体孪生」图标台（施工单 383）：拿货架上的模型出图——货架上的摆件和手机上的图标是同一个模型、同一套光，两边一个样。
//   node scripts/icons/icons.mjs --gongshi <gongshi 仓库的本机副本>     三个新图标全套，放进它的 ./、inch/、tp/
//   node scripts/icons/icons.mjs --flat                                六张平面图标（256，webp），放进 src/shelf/icons/
// 改了 src/shelf/props.ts 里的模型，两条都重跑一遍。icon.svg 是照着模型手画的（标签页上 16 像素那么大，另画一张简的），不归这里管。
// 环境变量：PLAYWRIGHT（playwright 包在哪，默认 node_modules 里那份）、THREE（three 的 build 文件夹）、CHANNEL（用本机的 msedge / chrome）。
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), zero = join(here, '..', '..');
const three = process.env.THREE || join(zero, 'node_modules', 'three', 'build');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(process.env.PLAYWRIGHT).href : 'playwright');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.ts': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = p === '/' ? join(here, 'icons.html') : p.startsWith('/three/') ? join(three, p.slice(7)) : p.startsWith('/ref/') ? join(here, p) : join(zero, p);
  if (!extname(f)) f += '.ts';
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  const body = extname(f) === '.ts' ? stripTypeScriptTypes(readFileSync(f, 'utf8')) : readFileSync(f);
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(body);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage();
pg.on('pageerror', (e) => { console.error('页面出错', e.message); process.exitCode = 1; });
await pg.goto(`http://127.0.0.1:${srv.address().port}/`);
await pg.waitForFunction('window.ready');
const save = (f, url) => { const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'); writeFileSync(f, buf); console.log(' ', f, buf.length); };

const out = arg('--gongshi');
if (out) for (const [kind, dir] of [['juicer', '.'], ['mirror', 'inch'], ['compass', 'tp']]) {
  const to = (n) => join(out, dir, n);
  const draw = (o) => pg.evaluate((x) => window.icon(x), { kind, ...o });
  save(to('icon-512.png'), await draw({ size: 512 }));
  save(to('icon-192.png'), await draw({ size: 192, ss: 2 }));
  save(to('apple-touch-icon.png'), await draw({ size: 180, ss: 2, bleed: true }));
  save(to('icon-maskable-512.png'), await draw({ size: 512, bleed: true, zoom: 0.82 }));
}
if (process.argv.includes('--flat')) {
  const dir = join(zero, 'src', 'shelf', 'icons'); mkdirSync(dir, { recursive: true });
  for (const kind of ['juicer', 'mirror', 'compass']) save(join(dir, `${kind}.webp`), await pg.evaluate((x) => window.icon(x), { kind, size: 256, ss: 2, type: 'image/webp', quality: 0.86 }));
  for (const [kind, src] of [['one', 'one.png'], ['house', 'house.png'], ['book', 'book.svg']]) save(join(dir, `${kind}.webp`), await pg.evaluate((x) => window.flat(x), { src: `/ref/${src}`, size: 256, quality: 0.86 }));
}
await b.close(); srv.close();

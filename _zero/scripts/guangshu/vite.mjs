// 光书（v3.7）的构建插件：只把站上实际写成光书的那些字的笔画打进包里。
// 收字：src/i18n/ui.ts 里单子第 2 节那些字段（src/i18n/guangshu.ts 的 kaiTexts 定的那张表：栏目名、「开天」那句话、首屏 wordmark 的中文、
// 「进去」、栏目页大标题）。ui.ts 是 TS（还 import 了 ../data/sites），这里用 Vite 自带的 rolldown 在内存里打成一个 ESM 再读。
// 每个字的数据从 npm 包 hanzi-writer-data（文鼎 AR PL 楷体，Arphic Public License）读：strokes（每一笔的轮廓）、medians（每一笔的中线），
// 数组顺序就是笔顺；radStrokes 用不着，不打包。数据里少一个字就直接构建失败（不让线上悄悄退回别的字体）。
// 用法：import { KAI, KAI_LICENSE } from 'virtual:guangshu'（首页的 3D 光书、栏目页大标题的 SVG 都从这儿拿）。
// 许可证 src/fonts/ARPHICPL.TXT 跟着数据一起发出去（KAI_LICENSE 是它在站上的网址）。
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { rolldown } from 'rolldown';

const ID = 'virtual:guangshu';
const RID = '\0' + ID;
const root = fileURLToPath(new URL('../../', import.meta.url));   // _zero/

async function loadTs(rel) {
  const b = await rolldown({ input: root + rel, platform: 'node', logLevel: 'silent' });
  const { output } = await b.generate({ format: 'esm' });
  await b.close?.();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
}

/** 站上写成光书的字（去重、按笔顺数据能查到的） */
export async function kaiChars() {
  const [{ ui }, { kaiTexts }] = await Promise.all([loadTs('src/i18n/ui.ts'), loadTs('src/i18n/guangshu.ts')]);
  const set = new Set();
  for (const s of kaiTexts(ui.zh)) for (const c of s) if (/\p{Script=Han}/u.test(c)) set.add(c);
  return [...set].sort();
}

export default function guangshu() {
  let code = null;
  return {
    name: 'zero-guangshu',
    resolveId(id) { return id === ID ? RID : null; },
    async load(id) {
      if (id !== RID) return null;
      if (code) return code;
      const req = createRequire(root + 'package.json');
      const pkgDir = req.resolve('hanzi-writer-data/package.json').replace(/package\.json$/, '');
      const pkg = JSON.parse(readFileSync(pkgDir + 'package.json', 'utf8'));
      const chars = await kaiChars();
      const out = {};
      const missing = [];
      for (const c of chars) {
        const f = pkgDir + c + '.json';
        if (!existsSync(f)) { missing.push(c); continue; }
        const d = JSON.parse(readFileSync(f, 'utf8'));
        out[c] = { s: d.strokes, m: d.medians };
      }
      if (missing.length) throw new Error(`光书：hanzi-writer-data 里没有这些字：${missing.join('')}`);
      const lic = JSON.stringify(root + 'src/fonts/ARPHICPL.TXT?url');
      code = `/*! 光书的楷书笔画：hanzi-writer-data ${pkg.version}（Make Me a Hanzi，出自文鼎 AR PL 楷体），Arphic Public License，许可证全文见 KAI_LICENSE */
import KAI_LICENSE from ${lic};
export { KAI_LICENSE };
export const KAI = ${JSON.stringify(out)};
export const KAI_CHARS = ${JSON.stringify(chars.join(''))};
`;
      this.info?.(`光书：${chars.length} 个字（${chars.join('')}）`);
      return code;
    },
  };
}

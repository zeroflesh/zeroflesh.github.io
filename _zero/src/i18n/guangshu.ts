// 光书（v3.7，Song 11-28 23:55 选的 B）：中文大字不再用细黑排，而是一颗彗星照笔顺一笔一划写出来的楷书。
// 笔画数据：npm 包 hanzi-writer-data（Make Me a Hanzi，出自文鼎 AR PL 楷体；Arphic Public License，见 ../fonts/ARPHICPL.TXT）。
// 这个文件只管「哪些字写成光书、写成几行」，构建和运行时共用一份规矩：
//   - 构建时 scripts/guangshu/vite.mjs 拿 kaiTexts(ui.zh) 收字，只把这些字的笔画打进包里（virtual:guangshu）；
//   - 运行时 home.ts 拿页面里那份真字（照原文、带标点）过一遍 kaiLine / mottoLines，得到画面上写的那几行。
// 数据里没有标点：画面上写的字不带标点，用断行代替（DOM 里的真字照原文、带标点）。

/** 画面上不写的：标点、破折号、空白 */
const DROP = /[\s，。、！？：；,.!?:;—–\-…·「」『』（）()《》“”‘’"'|｜]/g;
/** 一行光书：把标点、空白拿掉 */
export function kaiLine(s: string) {
  return s.replace(DROP, '');
}
/** 「开天」那句话：开头的破折号去掉，按逗号、句号拆成几行，不带标点（「把折磨肉体的活交给代码」/「把肉身还给生活」） */
export function mottoLines(motto: string) {
  return motto.replace(/^[—–\-\s]+/, '').split(/[，,。.]/).map(kaiLine).filter(Boolean);
}
/** 首屏 wordmark 的中文（「零肉身造物 | Zero-Flesh Creation」那一句的前半） */
export function brandZh(companyH: string) {
  return kaiLine(companyH.split(/[|｜]/)[0]);
}

interface ZhText {
  entry: Record<string, { name: string }>;
  acts: { enter: string };
  company: { h: string; motto: string };
  zahuopu: { h1: string };
  specimens: { h1: string };
  artifacts: { h1: string };
  codex: { h1: string };
}
/** 全站写成光书的字（单子第 2 节）：五个栏目名（第二到第六幕、天上、退路 B 的竖排名单）、「开天」那句话、首屏 wordmark 的中文那一行、
 *  「进去」（名字的落款，第 5 节）、四个栏目页的大标题。收字只认这一张表 */
export function kaiTexts(zh: ZhText): string[] {
  return [
    ...Object.values(zh.entry).map((e) => kaiLine(e.name)),
    ...mottoLines(zh.company.motto),
    brandZh(zh.company.h),
    kaiLine(zh.acts.enter),
    kaiLine(zh.zahuopu.h1), kaiLine(zh.specimens.h1), kaiLine(zh.artifacts.h1), kaiLine(zh.codex.h1),
  ].filter(Boolean);
}

/** 一个字的笔画：s 每一笔的轮廓（SVG path，1024 见方，y 朝上，基线在 0、顶在 900）；m 每一笔的中线（同一套坐标，从起笔到收笔），数组顺序就是笔顺 */
export interface KaiChar { s: string[]; m: [number, number][][] }
/** 楷书笔画的坐标：一个字 1024 见方，y 朝上；顶 900、底 -124 */
export const KAI_UNITS = 1024, KAI_TOP = 900;

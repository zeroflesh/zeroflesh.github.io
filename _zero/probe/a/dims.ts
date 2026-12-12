// v3.9 货架的尺子：3D（props.ts、shelf.ts）和页面（zahuopu/index.astro 的 CSS、page.ts 量版面）共用这一份，单位厘米。
// 这个文件不许 import 任何东西（page.ts 直接用它，不能把 three 带进页面那一小段脚本里）。
/** 一格多宽 */
export const CELL = 14;
/** 一格里物件那块多高（最高的两脚规 13.3） */
export const SPOT = 14;
/** 搁板前沿往下多远开始放字：搁板厚 + 它投在墙上那条影子最长的时候（正午 56°：深 × tan56° ≈ 9.6）+ 影子虚的那一圈 + 一点余量 */
export const BAND = 12.2;
/** 搁板：厚、深、圆角 */
export const BOARD = { t: 1.5, d: 6.5, r: 0.3 };
/** 电脑上货架两头各留多宽（早晚太阳斜着照，搁板的影子往旁边拖） */
export const SIDE = 8;

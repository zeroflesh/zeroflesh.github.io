// 临时（384）：量开场那几秒停不停，着色器几种交法比一比（跑完就不要了）
const A = process.env.BASE, B = process.env.BEFORE;
process.env.SITES = `改前=${B}/?x|后交=${A}/?cc=1|先交看得见的=${A}/?cc=2|先全交=${A}/?cc=3`;
process.env.N = '4';
await import('./openprobe.mjs');

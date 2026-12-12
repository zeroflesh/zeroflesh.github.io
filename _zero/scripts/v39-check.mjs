// 临时（383 上线以后）：同一份验收，直接对着线上新网址跑——正式的线上验收要等首页那几小时的检查全跑完才交截图，这里先拿。
process.env.BASE = 'https://zeroflesh.github.io';
delete process.env.OLD;
await import('./v39-real.mjs');
// 线上第二版（c58c30a）

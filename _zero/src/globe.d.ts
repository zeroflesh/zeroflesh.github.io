// v3.8 页尾小地球：构建插件（scripts/globe/vite.mjs）生成的模块——球面上均匀撒的点哪些落在陆地上
declare module 'virtual:globe' {
  /** 撒了多少个点（斐波那契球面格点） */
  export const GLOBE_N: number;
  /** 每个点是不是陆地：一位一个点（第 i 个点在第 i >> 3 个字节的第 i & 7 位），base64 */
  export const GLOBE_LAND: string;
  /** 落在陆地上的有几个 */
  export const GLOBE_LAND_N: number;
  /** 第 i 个点（共 n 个）在单位球上的坐标：y 朝北极，经度 0 朝 +z、东经 90° 朝 +x */
  export function globePoint(i: number, n: number): [number, number, number];
}

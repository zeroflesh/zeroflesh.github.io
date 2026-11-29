// v3.8 页尾那颗会转的小地球的构建插件：在球面上均匀撒一把点，构建时判好每个点落在陆地还是海上，只把这份标记打进包里。
// 陆地形状：npm 包 world-atlas 的 land-110m.json（Natural Earth 1:110m 陆地，公共领域；TopoJSON 用 topojson-client 解开）。
// 点怎么撒：斐波那契球面格点（GLOBE_N 个，一个比一个转 137.5°，从北极到南极均匀铺开）——这个式子跟着模块一起导出（globePoint），
// 运行时照同一个式子把点算回来，包里只有每个点「是不是陆地」那一位（1 万个点 1250 字节），多边形一个都不打包。
// 用法：import { GLOBE_N, GLOBE_LAND, globePoint } from 'virtual:globe'（src/scene/globe.ts）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ID = 'virtual:globe';
const RID = '\0' + ID;
const root = fileURLToPath(new URL('../../', import.meta.url));   // _zero/
/** 撒多少个点（高档全画；中档、低档在运行时按比例少画） */
export const GLOBE_N = 10000;

/** 第 i 个点（共 n 个）：单位球上的坐标，y 朝北极；经度 0 朝 +z、东经 90° 朝 +x。斐波那契球面格点 */
export function globePoint(i, n) {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const th = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(th) * r, y, Math.sin(th) * r];
}

/** 经纬度（度）落不落在陆地上：所有环一起按奇偶数（湖是洞）。
 *  跨日界线的环（斐济、楚科奇、弗兰格尔岛、南极）：经度先「接上」（跳过 180° 的那一下加减 360°），环就是连着的，再拿这一点和它左右各挪 360° 的影子去比；
 *  接上以后首尾差了一整圈的（南极那一圈绕着极点）从极点那头封上。南纬 80° 往南一律算陆地（南极内陆） */
function makeLand(polys) {
  const rings = [];
  for (const poly of polys) for (const raw of poly) {
    const ring = [];
    let off = 0;
    raw.forEach(([x, y], i) => {
      if (i > 0) { const d = x - raw[i - 1][0]; if (d > 180) off -= 360; else if (d < -180) off += 360; }
      ring.push([x + off, y]);
    });
    const [fx, fy] = ring[0], [lx] = ring[ring.length - 1];
    if (Math.abs(lx - fx) > 180) {
      const pole = ring.reduce((a, p) => a + p[1], 0) / ring.length < 0 ? -90 : 90;
      ring.push([lx, pole], [fx, pole], [fx, fy]);
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    rings.push({ ring, x0, x1, y0, y1 });
  }
  const inRing = (ring, lon, lat) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  return (lon, lat) => {
    if (lat < -80) return true;
    let inside = false;
    for (const { ring, x0, x1, y0, y1 } of rings) {
      if (lat < y0 || lat > y1) continue;
      let hit = false;
      for (const k of [0, -360, 360]) if (lon + k >= x0 && lon + k <= x1 && inRing(ring, lon + k, lat)) { hit = true; break; }
      if (hit) inside = !inside;
    }
    return inside;
  };
}

export async function buildMask() {
  const req = createRequire(root + 'package.json');
  const topo = await import(req.resolve('topojson-client'));
  const pkgDir = req.resolve('world-atlas/package.json').replace(/package\.json$/, '');
  const pkg = JSON.parse(readFileSync(pkgDir + 'package.json', 'utf8'));
  const land = JSON.parse(readFileSync(pkgDir + 'land-110m.json', 'utf8'));
  const fc = (topo.feature ?? topo.default.feature)(land, land.objects.land);
  const geoms = fc.type === 'FeatureCollection' ? fc.features.map((f) => f.geometry) : [fc.geometry];
  const polys = geoms.flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []));
  if (!polys.length) throw new Error('小地球：land-110m.json 里没读到陆地');
  const isLand = makeLand(polys);
  const bits = new Uint8Array(Math.ceil(GLOBE_N / 8));
  let n = 0;
  for (let i = 0; i < GLOBE_N; i++) {
    const [x, y, z] = globePoint(i, GLOBE_N);
    const lat = (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (isLand(lon, lat)) { bits[i >> 3] |= 1 << (i & 7); n++; }
  }
  // 陆地约占地球表面三成（南极算进去）：差太多说明数据或者判法错了，构建直接失败
  const frac = n / GLOBE_N;
  if (frac < 0.22 || frac > 0.36) throw new Error(`小地球：陆地占 ${(frac * 100).toFixed(1)}%，不像地球`);
  return { b64: Buffer.from(bits).toString('base64'), land: n, version: pkg.version };
}

export default function globe() {
  let code = null;
  return {
    name: 'zero-globe',
    resolveId(id) { return id === ID ? RID : null; },
    async load(id) {
      if (id !== RID) return null;
      if (code) return code;
      const m = await buildMask();
      code = `/*! 小地球的陆地：world-atlas ${m.version} land-110m（Natural Earth 1:110m，公共领域） */
export const GLOBE_N = ${GLOBE_N};
export const GLOBE_LAND = ${JSON.stringify(m.b64)};
export const GLOBE_LAND_N = ${m.land};
export ${globePoint.toString()}
`;
      this.info?.(`小地球：${GLOBE_N} 个点，陆地 ${m.land} 个`);
      return code;
    },
  };
}

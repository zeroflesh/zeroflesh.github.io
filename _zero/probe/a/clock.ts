// v3.9 白昼杂货铺：一天里的光（施工单 _ops/零肉身造物/v3.9施工单.md 第 3 节）。
// 只认访客设备上的本地时间（new Date()），不问位置、不联网。?t=HH:MM 把钟点钉死（验收、截图用）。
// 一天三段，段和段之间慢慢交班：
//   白天 06:00–18:30：太阳。方位角 = 光来的方向跟「正对着墙」的夹角，左负右正；日出 −68°、高 9°，12:15 正对着墙、高 56°，日落 +68°、高 9°，中间按正弦走。
//   清晨 05:20–06:00、黄昏 18:30–19:10：太阳和灯交班（太阳停在日出 / 日落那个位置，亮度跟灯此消彼长）。
//   夜里 19:10–05:20：铺子里一盏暖灯（左上前方，像天花板上偏左的一盏吊灯）。
// 早晚光发暖、墙微微偏暖、影子带一点蓝紫；正午中性的白；夜里墙比白天暗一档、偏暖（还是亮的页面）。
// 这个文件里只有一个自给自足的工厂函数 makeClock()：BaseLayout 把它原样（toString）塞进页面头上，第一帧之前就把墙色、theme-color、
// 太阳还是灯泡定好（不闪）；货架的代码 import 同一个函数。所以函数里不许引用外面的任何东西。

export interface DayLight {
  /** 一天里的第几分钟（0..1440，可以带小数） */
  m: number;
  /** 太阳：方位角、高度角（度）；夜里也给（停在日出 / 日落的位置），亮度看 sun */
  az: number; el: number;
  /** 太阳、灯各占几成（0..1，交班的时候两个都有） */
  sun: number; lamp: number;
  /** 灯：方位角、高度角（度） */
  lampAz: number; lampEl: number;
  /** 太阳有多暖（0 正午中性 … 1 日出日落） */
  warm: number;
  /** 墙色（sRGB 0..255）和它的 #hex（页面底色、theme-color 都是它） */
  wall: [number, number, number]; hex: string;
  /** 颜色（线性，乘在光上）：太阳、灯、天光（影子里剩下的那点光） */
  sunCol: [number, number, number]; lampCol: [number, number, number]; skyCol: [number, number, number];
  /** 「营业中」右边那个图标：白天小太阳，夜里小灯泡 */
  icon: 'sun' | 'lamp';
}

export function makeClock() {
  const RISE = 360, SET = 1110, NOON = 735, TW = 40;          // 06:00、18:30、12:15；交班 40 分钟
  const AZ = 68, EL_LOW = 9, EL_NOON = 56;                      // 日出日落 ±68°、9°；正午 0°、56°
  const LAMP_AZ = -25, LAMP_EL = 50;                            // 夜灯（单子起点 −25°、62°；62° 时搁板投在墙上那条影子太长，压到字上，调成 50°）
  // 墙：正午 #F8F9FA（微微偏冷），早晚偏暖，夜里暗一档、偏暖
  const WALL_NOON = [248, 249, 250], WALL_WARM = [251, 246, 237], WALL_NIGHT = [238, 231, 220];
  const cl = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
  const sm = (x: number) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
  const mixv = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const wrap = (m: number) => ((m % 1440) + 1440) % 1440;
  const hex = (c: number[]) => '#' + c.map((v) => Math.round(cl(v, 0, 255)).toString(16).padStart(2, '0')).join('');

  /** ?t=HH:MM（钉死）→ 分钟；没有就是 null */
  function pinned(search: string): number | null {
    const r = /[?&]t=(\d{1,2})(?::|%3A)(\d{2})(?:&|$)/i.exec(search);
    if (!r) return null;
    const h = +r[1], mi = +r[2];
    return h < 24 && mi < 60 ? h * 60 + mi : null;
  }
  function now(search: string) {
    const p = pinned(search);
    if (p != null) return p;
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  }
  /** 太阳占几成：白天 1，夜里 0，清晨、黄昏 40 分钟里平滑交班 */
  function sunW(m: number) {
    m = wrap(m);
    if (m >= RISE && m <= SET) return 1;
    if (m > RISE - TW && m < RISE) return sm((m - (RISE - TW)) / TW);
    if (m > SET && m < SET + TW) return 1 - sm((m - SET) / TW);
    return 0;
  }
  function light(mIn: number): DayLight {
    const m = wrap(mIn);
    const u = cl((m - NOON) / (SET - NOON), -1, 1);             // −1 日出 … 0 正午 … 1 日落（夜里停在两头）
    const side = m < NOON ? -1 : 1;
    const uu = m >= RISE && m <= SET ? u : side;                 // 不在白天：停在日出 / 日落的位置
    const az = AZ * Math.sin(uu * Math.PI / 2);
    const el = EL_LOW + (EL_NOON - EL_LOW) * Math.cos(uu * Math.PI / 2);
    const sun = sunW(m), lamp = 1 - sun;
    const warm = 1 - sm((el - EL_LOW) / 26);                    // 9° 最暖，35° 往上中性
    const wallDay = mixv(WALL_NOON, WALL_WARM, warm);
    const wall = mixv(wallDay, WALL_NIGHT, lamp) as [number, number, number];
    const sunCol = mixv([1, 0.985, 0.955], [1, 0.8, 0.58], warm) as [number, number, number];
    // 天光（影子里剩下的那点光）：白天偏冷，早晚蓝紫一点；夜里是灯照满屋子反回来的暖光
    const skyDay = mixv([0.955, 0.968, 1], [0.76, 0.77, 1], warm);
    const skyCol = mixv(skyDay, [1, 0.86, 0.72], lamp) as [number, number, number];
    const lampCol: [number, number, number] = [1, 0.8, 0.57];
    return { m, az, el, sun, lamp, lampAz: LAMP_AZ, lampEl: LAMP_EL, warm, wall, hex: hex(wall), sunCol, lampCol, skyCol, icon: lamp > 0.5 ? 'lamp' : 'sun' };
  }
  /** 页面头上第一帧之前跑：墙色、theme-color、图标 */
  function boot() {
    const d = document.documentElement;
    const l = light(now(location.search));
    d.style.setProperty('--wall', l.hex);
    d.setAttribute('data-light', l.icon);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', l.hex);
  }
  return { RISE, SET, NOON, TW, pinned, now, light, sunW, hex, boot, wrap };
}

export type Clock = ReturnType<typeof makeClock>;

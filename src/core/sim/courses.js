// コースの形。lap=1周、run=直線、g=ゴールから1コーナーまで（目安）、hill=[ゴールまでの距離, 高さ]
// lap・run・高低差は資料6章。g と坂の細かい形、中央ダートと地方の一部の1周は目安（needsCheck）
const T = {
  "東京 turf": { lap: 2083, run: 526, g: 34, left: 1, hill: [[0, 2.1], [300, 2.1], [460, 0], [700, .2], [1000, .9], [1120, 2.2], [1260, .6], [1560, 1.9], [1800, 2.7]] },
  "東京 dirt": { lap: 1899, run: 502, g: 38, left: 1, chute: 1, hill: [[0, 2.4], [250, 2.4], [450, 0], [700, .2], [1000, 1.0], [1120, 1.9], [1300, .6], [1600, 2.0]] },
  "中山 turf inner": { lap: 1667, run: 310, g: 72, hill: [[0, 2.2], [70, 2.2], [180, 0], [330, .1], [700, .9], [1000, 2.6], [1270, 5.3], [1470, 4.2]] },
  "中山 turf outer": { lap: 1840, run: 310, g: 72, hill: [[0, 2.2], [70, 2.2], [180, 0], [330, .1], [800, 1.2], [1150, 3.6], [1400, 5.3], [1640, 4.2]] },
  "中山 dirt": { lap: 1493, run: 308, g: 65, hill: [[0, 2.0], [80, 2.0], [200, 0], [400, .1], [800, 1.6], [1130, 4.5], [1330, 3.4]] },
  "京都 turf outer": { lap: 1894, run: 404, g: 94, hill: [[0, .2], [380, 0], [560, .4], [720, 4.3], [880, 2.0], [1100, .3], [1500, .2]] },
  "京都 turf inner": { lap: 1783, run: 328, g: 94, hill: [[0, .2], [330, 0], [500, .5], [660, 3.1], [820, 1.5], [1000, .3], [1400, .2]] },
  "京都 dirt": { lap: 1608, run: 329, g: 80, hill: [[0, .2], [330, 0], [480, .5], [630, 3.0], [790, 1.4], [950, .3], [1300, .2]] },
  "阪神 turf outer": { lap: 2089, run: 474, g: 40, hill: [[0, 1.8], [70, 1.8], [200, 0], [700, 1.6], [900, 2.0], [1500, 1.9]] },
  "阪神 turf inner": { lap: 1689, run: 357, g: 40, hill: [[0, 1.8], [70, 1.8], [200, 0], [600, 1.5], [800, 1.9], [1300, 1.8]] },
  "阪神 dirt": { lap: 1518, run: 353, g: 40, hill: [[0, 1.6], [70, 1.6], [200, 0], [600, 1.3], [800, 1.6], [1200, 1.5]] },
  "中京 turf": { lap: 1706, run: 413, g: 45, left: 1, hill: [[0, .8], [240, .6], [340, -1.4], [700, .2], [1000, 1.9], [1150, 2.1], [1400, 1.2]] },
  "中京 dirt": { lap: 1530, run: 411, g: 45, left: 1, hill: [[0, .8], [220, .6], [340, -1.2], [700, .2], [950, 2.0], [1150, 2.2], [1350, 1.2]] },
  "新潟 turf outer": { lap: 2223, run: 659, g: 60, left: 1, hill: [[0, 0], [660, 0], [850, .6], [1050, 2.2], [1250, .2]] },
  "新潟 turf straight": { lap: 1e9, run: 1e9, g: 0, hill: [[0, 0]] },
  "新潟 dirt": { lap: 1473, run: 354, g: 60, left: 1, hill: [[0, 0]] },
  "福島 turf": { lap: 1600, run: 292, g: 60, hill: [[0, 1.2], [50, 1.2], [170, 0], [400, .7], [650, 1.6], [900, .4], [1200, 1.2]] },
  "小倉 turf": { lap: 1615, run: 293, g: 50, hill: [[0, .1], [300, 0], [900, .7], [1150, 2.9], [1350, 1.0]] },
  "函館 turf": { lap: 1627, run: 262, g: 60, hill: [[0, 0], [260, .9], [600, 3.3], [800, 3.4], [1200, .8]] },
  "札幌 turf": { lap: 1641, run: 266, g: 60, hill: [[0, .3], [800, .6]] },
  "札幌 dirt": { lap: 1487, run: 264, g: 55, hill: [[0, .3]] },
  "大井 dirt": { lap: 1600, run: 386, g: 60, hill: [[0, 0]] }, "門別 dirt": { lap: 1600, run: 330, g: 60, hill: [[0, 0]] },
  "船橋 dirt": { lap: 1400, run: 308, g: 50, left: 1, hill: [[0, 0]] }, "川崎 dirt": { lap: 1200, run: 300, g: 50, left: 1, hill: [[0, 0]] },
  "盛岡 dirt": { lap: 1600, run: 300, g: 60, left: 1, hill: [[0, 0], [70, 0], [300, -1.5], [900, 1.5], [1100, 2.0]] },
  "浦和 dirt": { lap: 1200, run: 220, g: 50, left: 1, hill: [[0, 0]] }, "金沢 dirt": { lap: 1200, run: 236, g: 50, hill: [[0, 0]] },
  "名古屋 dirt": { lap: 1180, run: 240, g: 50, hill: [[0, 0]] }, "園田 dirt": { lap: 1051, run: 213, g: 45, hill: [[0, 0]] },
  "高知 dirt": { lap: 1100, run: 200, g: 50, hill: [[0, 0]] }, "佐賀 dirt": { lap: 1100, run: 200, g: 50, hill: [[0, 0]] },
};
const cache = new Map();
/** 10mごとの曲がり（1/半径）と勾配（%）。添字は「ゴールまでの距離÷10」 */
export function course(race) {
  const key = [race.course, race.surface, race.track, race.distance].join("|");
  if (cache.has(key)) return cache.get(key);
  const c = T[`${race.course} ${race.surface} ${race.track}`] || T[`${race.course} ${race.surface}`];
  if (!c) throw new Error("コースがない: " + key);
  const D = race.distance, N = Math.ceil(D / 10) + 2, curve = new Float64Array(N), grade = new Float64Array(N), S = c.run + c.g;
  const R = (c.lap - 2 * S) / (2 * Math.PI), B = Math.PI * R, b1 = c.run, b2 = b1 + B, b3 = b2 + S, b4 = b3 + B; // 3〜4角、向正面、1〜2角
  const h = x => { x %= c.lap; const p = c.hill; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
    const a = p[p.length - 1]; return a[1] + (p[0][1] - a[1]) * Math.min(1, (x - a[0]) / Math.max(1, c.lap - a[0])); };
  const st = D % c.lap, inBend = st > b3 && st < b4, chute = inBend && (st - b3 < 250);
  for (let i = 0; i < N; i++) { const X = i * 10, x = X % c.lap, last = X > D - 260 && D - X < 260;
    let k = (x > b1 && x < b2) || (x > b3 && x < b4) ? 1 / R : 0;
    if (chute && X > D - (st - b3) - 1) k = 0; else if (inBend && X > D - 150) k = 0; // 引き込み線からの発走
    curve[i] = k; grade[i] = (h(X) - h(X + 10)) * 10; }
  const corners = []; for (const [n, x] of [[4, b1], [3, b2], [2, b3], [1, b4]]) for (let X = x; X < D - 100; X += c.lap) corners.push([n, X]);
  corners.sort((a, b) => b[1] - a[1]);
  const o = { D, curve, grade, run: Math.min(c.run, D), R, corners, height: X => h(X), left: !!c.left, scale: SCALE[key] || SCALE[`${race.course} ${race.surface}`] || 1 }; cache.set(key, o); return o;
}
export const COURSES = T;
/** 時計の出やすさ。重賞級の平均タイムが目安に合うようにした係数 */
export const SCALE = { "中山|turf|inner|2000": 0.9963, "京都|turf|outer|1600": 0.99, "中山|turf|outer|1600": 0.9866, "京都|turf|outer|2400": 1.0007, "船橋|dirt|single|1800": 1.0023, "小倉|turf|single|2000": 0.9959, "中山|turf|outer|2200": 0.9982, "京都|dirt|single|1800": 0.9839, "東京|dirt|single|1400": 0.9679, "京都|turf|inner|1200": 0.9837, "京都|turf|outer|1800": 0.9921, "東京|turf|single|1600": 0.9889, "佐賀|dirt|single|2000": 1.0139, "東京|turf|single|1800": 0.9957, "京都|turf|outer|2200": 1.0014, "大井|dirt|single|1800": 1.0035, "東京|turf|single|3400": 1.0087, "阪神|turf|inner|1400": 0.9926, "東京|dirt|single|1600": 0.9718, "小倉|turf|single|1800": 0.9894, "名古屋|dirt|single|1500": 0.9931, "中山|turf|outer|1200": 0.9835, "中山|turf|inner|1800": 0.9895, "阪神|turf|outer|1600": 0.9931, "船橋|dirt|single|2400": 1.0116, "中京|turf|single|2000": 1.0007, "中京|turf|single|1400": 0.9931, "阪神|turf|inner|3000": 1.0119, "大井|dirt|single|1700": 0.9946, "高知|dirt|single|1400": 0.9998, "中山|turf|inner|2500": 1.0021, "阪神|turf|outer|1800": 0.9983, "中山|dirt|single|1800": 0.9817, "中京|turf|single|1200": 0.9857, "園田|dirt|single|1870": 1.0129, "阪神|turf|inner|2000": 1.0004, "川崎|dirt|single|2100": 1.0055, "大井|dirt|single|1200": 0.9896, "阪神|dirt|single|1800": 0.9836, "福島|turf|single|1800": 0.9947, "東京|turf|single|2400": 1.0004, "東京|turf|single|2000": 0.9996, "東京|turf|single|1400": 0.9891, "京都|dirt|single|1900": 0.9845, "京都|turf|outer|3200": 1.0028, "名古屋|dirt|single|2100": 1.0096, "船橋|dirt|single|1600": 0.9862, "園田|dirt|single|1400": 0.9929, "新潟|turf|outer|2000": 1.0039, "東京|turf|single|2500": 1.0061, "大井|dirt|single|2000": 1.004, "函館|turf|single|1200": 0.9958, "阪神|turf|inner|2200": 1.0018, "浦和|dirt|single|1400": 0.9876, "函館|turf|single|2000": 1.0096, "小倉|turf|single|1200": 0.9833, "川崎|dirt|single|1600": 0.9886, "福島|turf|single|2000": 1.0013, "盛岡|dirt|single|2000": 0.9917, "新潟|turf|outer|1600": 0.9908, "中京|dirt|single|1400": 0.9708, "新潟|turf|straight|1000": 0.9652, "札幌|turf|single|1800": 1.0037, "札幌|dirt|single|1700": 0.976, "新潟|dirt|single|1800": 0.9858, "盛岡|dirt|single|1200": 0.9809, "門別|dirt|single|1200": 0.9962, "中京|turf|single|1600": 0.9894, "札幌|turf|single|2000": 1.0101, "札幌|turf|single|1200": 0.9963, "門別|dirt|single|2000": 1.0094, "佐賀|dirt|single|1400": 0.995, "阪神|turf|inner|1200": 0.9853, "阪神|turf|outer|2400": 1.0036, "金沢|dirt|single|2100": 1.0044, "阪神|dirt|single|2000": 0.9819, "京都|turf|outer|1400": 0.9911, "盛岡|dirt|single|1600": 0.9746, "京都|turf|inner|2000": 0.9989, "京都|turf|outer|3000": 1.0095, "門別|dirt|single|1800": 1.0098, "金沢|dirt|single|1400": 0.9875, "金沢|dirt|single|1500": 0.9884, "浦和|dirt|single|2000": 1.0043, "中山|turf|inner|3600": 1.016, "中京|dirt|single|1800": 0.9839, "中山|dirt|single|1200": 0.9704, "名古屋|dirt|single|2000": 1.0092, "中山 turf": 0.996, "京都 turf": 0.9967, "船橋 dirt": 1, "小倉 turf": 0.9895, "京都 dirt": 0.9842, "東京 dirt": 0.9698, "東京 turf": 0.9984, "佐賀 dirt": 1.0045, "大井 dirt": 0.9979, "阪神 turf": 0.9984, "名古屋 dirt": 1.004, "中京 turf": 0.9922, "高知 dirt": 0.9998, "中山 dirt": 0.9761, "園田 dirt": 1.0029, "川崎 dirt": 0.997, "阪神 dirt": 0.9828, "福島 turf": 0.998, "新潟 turf": 0.9866, "函館 turf": 1.0027, "浦和 dirt": 0.996, "盛岡 dirt": 0.9824, "中京 dirt": 0.9773, "札幌 turf": 1.0034, "札幌 dirt": 0.976, "新潟 dirt": 0.9858, "門別 dirt": 1.0051, "金沢 dirt": 0.9934
};

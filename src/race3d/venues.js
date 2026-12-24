// 3Dの競馬場の設定。1周・直線・回り・坂は計算と同じ表（core/sim/courses.js）を使い、ここでは見た目だけを決める
import { COURSES } from "../core/sim/courses.js";

const BEIGE = [[.250, .215, .170], [.155, .135, .112], [.185, .165, .138]], GREY = [[.225, .212, .190], [.130, .126, .120], [.185, .175, .158]], WHITE = [[.420, .410, .385], [.255, .245, .225], [.350, .340, .318]], GREEN = [[.085, .180, .130], [.080, .168, .121], [.083, .175, .126]];
// スタンド：[部品, 40mの数, すき間]。東京・中山・京都・大井だけ実物の特徴に合わせてあり、ほかは近い形を借りている
const LOOK = {
  東京: { blds: [["tf", 8, 0], ["tm", 3, 20]], over: 122, pave: BEIGE, w: 31 },
  中山: { blds: [["ny", 8, 0]], over: 62, pave: GREY, w: 26 },
  京都: { blds: [["kg", 5, 0], ["ks", 4, 22]], over: 96, pave: WHITE, w: 28 },
  大井: { blds: [["ol", 3, 0], ["og", 2, 12], ["o4", 3, 80]], over: 74, pave: GREEN, w: 25 },
  阪神: { blds: [["ks", 6, 0], ["tm", 2, 20]], over: 80, pave: WHITE, w: 27 },
  中京: { blds: [["tm", 6, 0]], over: 70, pave: GREY, w: 27 },
  新潟: { blds: [["ny", 7, 0]], over: 70, pave: BEIGE, w: 26 },
  福島: { blds: [["kg", 5, 0]], over: 60, pave: WHITE, w: 25 },
  小倉: { blds: [["tm", 3, 0], ["ks", 3, 18]], over: 66, pave: GREY, w: 26 },
  函館: { blds: [["kg", 4, 0]], over: 56, pave: BEIGE, w: 26 },
  札幌: { blds: [["ks", 5, 0]], over: 60, pave: WHITE, w: 25 },
};
const LOCAL = { blds: [["ol", 2, 0], ["og", 2, 12], ["o4", 2, 40]], over: 60, pave: GREEN, w: 24 };
const NIGHT = ["大井", "川崎", "船橋", "門別", "名古屋", "高知", "園田"]; // ナイター開催のある所。夜にするのは4〜11月

export function venue(race) {
  const { course, surface, track, distance: D } = race, C = COURSES, sand = surface === "dirt", v = LOOK[course] || LOCAL, local = !LOOK[course] || course === "大井";
  let c = C[`${course} ${surface} ${track}`] || C[`${course} ${surface}`];
  if (c.lap > 1e6) c = { lap: 2 * (D + 90) + 2 * Math.PI * 125, run: D + 30, g: 60, left: 1, hill: c.hill }; // 直線だけのレース
  const st = c.run + c.g, R = (c.lap - 2 * st) / (2 * Math.PI), b3 = c.run + Math.PI * R + st, x = D % c.lap, off = x - b3; // off=向正面の端から、発走地点までの距離
  return {
    key: [course, surface, track, D].join("|"), name: course, sub: `${sand ? "ダート" : "芝"}・${c.left ? "左" : "右"}回り`, D, lap: c.lap, run: c.run, st, dir: c.left ? 1 : -1,
    hill: c.hill, w: sand ? Math.min(v.w, 25) : v.w, over: v.over, blds: v.blds, pave: v.pave, sand: sand ? (local ? 1 : .55) : 0, lit: local, local,
    chute: off > 0 && off < 250 && off < Math.PI * R ? off : 0,
  };
}

/** 時間帯。湿った馬場はくもり、地方のナイターは夜、秋の終わりと冬は日が傾いた色 */
export function timeOf(race, month, going) {
  if (going > 0) return "cloudy";
  if (NIGHT.includes(race.course) && month >= 4 && month <= 11) return "night";
  return month >= 10 || month === 1 ? "dusk" : "noon";
}

// 使い方：node check.mjs 1000　（レース数）。実際の集計と並べて出す
import { CFG, rng, prepare, simulate } from "../src/core/sim/race-sim.js"; import { field } from "../src/core/sim/field.js";
const t = (course, distance, track) => ({ course, surface: "turf", track, distance }), dd = (course, distance) => ({ course, surface: "dirt", distance });
// 実データ。win/t3=逃げ・先行・差し・追込、l3=上がり（勝ち馬・全馬・良の水準）、d=最後の200mが前の200mより何秒遅いか、back=1角で後ろ3頭の3着内
export const CASES = {
  n16: { race: t("中山", 1600, "outer"), n: 14, win: [17.5, 14.2, 4.3, 1.6], t3: [40.3, 39.6, 18.1, 4.8], time: 94.65, l3: [34.86, 35.65], d: .40, sh: [[16.5, 47.6, 28.2, 7.8], [32.5, 50.6, 14.5, 2.4]], fr: [9.1, 4.4], back: 9.1, f3: 35.47 },
  t16: { race: t("東京", 1600), n: 14, win: [12.7, 11.6, 6.7, 2.5], t3: [37.6, 30.5, 21.7, 9.1], time: 94.0, l3: [33.9, 0], d: .33, up: [33.9, 19.1, 11.5, 7.3, 1.5], fr: [7.8, 6.6], back: 9.6 },
  t24: { race: t("東京", 2400), n: 14, win: [11.4, 11.4, 8.5, 3.5], t3: [35, 31.2, 24, 14.3], time: 146.6, l3: [34.4, 0], d: .33, up: [39.2, 28.6], back: 19.5 },
  n12: { race: t("中山", 1200, "outer"), n: 15, win: [18.1, 14.1, 4.8, 1.4], t3: [52.1, 37.5, 17, 5.7], time: 69.0, l3: [34.5, 0], d: .47, back: 7.1 },
  o18: { race: t("阪神", 1800, "outer"), n: 13, time: 107.6, l3: [34.2, 0], d: .67, t3e: 37.7, back: 20 },
  c20: { race: t("小倉", 2000), n: 14, time: 121.0, l3: [35.5, 0], d: .10, t3e: 30.3, back: 17 },
  nd18: { race: dd("中山", 1800), n: 15, win: [20.0, 16.7, 3.2, .43], t3: [44, 46.1, 14.4, 2.9], time: 114.5, l3: [38.4, 0], d: .43, up: [41.6, 23.9, 10.4, 5.5], fr: [5.4, 9.0], back: 9.8 },
  td16: { race: dd("東京", 1600), n: 15, win: [15.9, 13.0, 5.2, 2.0], t3: [36, 33.9, 18.3, 9.1], time: 98.4, l3: [36.8, 0], d: .36, up: [33.7, 18.9, 13.4, 7.2, 1.4], fr: [5.0, 8.4], back: 9.2 },
  jc: { race: t("東京", 2400), n: 16, mean: 73, sd: 4, time: 143.5, l3: [34.4, 0], d: .18, laps: [12.84, 11.12, 12.11, 12.01, 11.86, 12.04, 12.11, 12.01, 11.96, 11.66, 11.78, 11.96] },
};
export const POP = [34, 20, 13.5, 9.5, 7.5];
export function measure(id, N, C = CFG, seed = 11) {
  const K = CASES[id], { race, n } = K, r = rng(seed), z4 = () => [0, 0, 0, 0], W = z4(), T3 = z4(), NN = z4(), up = [0, 0, 0, 0, 0], upn = [0, 0, 0, 0, 0], fw = Array(8).fill(0), fn = Array(8).fill(0), pop = Array(n).fill(0), lap = [], rec = [], mar = [];
  let tm = 0, tq = 0, w3 = 0, a3 = 0, last = 0, bk = 0, f3 = 0, lw = 0, ln = 0, d = 0;
  for (let k = 0; k < N; k++) { const hs = field(r, n, race, K.mean || 58, K.sd || 5), p = prepare(hs, race, C), R = simulate(p, k * 7919 + seed, false, C), c4 = R.pos[R.pos.length - 1], c1 = R.pos[0], w = R.order[0];
    const st = i => c1[i] === 1 ? 0 : c4[i] <= n * .34 ? 1 : c4[i] <= n * .68 ? 2 : 3;
    for (let i = 0; i < n; i++) { NN[st(i)]++; fn[(i * 8 / n) | 0]++; a3 += R.last3f[i]; if (R.late[i]) ln++; }
    W[st(w)]++; fw[(w * 8 / n) | 0]++; if (R.late[w]) lw++; for (let q = 0; q < 3; q++) { T3[st(R.order[q])]++; if (c1[R.order[q]] > n - 3) bk++; }
    const id3 = R.last3f.map((x, i) => i).sort((a, b) => R.last3f[a] - R.last3f[b]); id3.forEach((i, q) => { const z = q < 3 ? q : q < 5 ? 3 : 4; upn[z]++; if (i === w) up[z]++; });
    const rate = hs.map((h, i) => p.ve[i] + .3 * p.vm[i]); pop[rate.map((x, i) => i).sort((a, b) => rate[b] - rate[a]).indexOf(w)]++;
    tm += R.time[w]; tq += R.time[w] ** 2; w3 += R.last3f[w]; R.laps.forEach((x, i) => lap[i] = (lap[i] || 0) + (i ? x - R.laps[i - 1] : x) / N); f3 += R.laps[2]; const L = R.laps.length; d += R.laps[L - 1] - 2 * R.laps[L - 2] + (R.laps[L - 3] || 0);
    mar.push(R.time[R.order[1]] - R.time[w]); last += R.time[R.order[n - 1]] - R.time[w]; rec.push([R.laps[Math.max(2, (race.distance / 400 | 0) - 1)], st(w)]); }
  rec.sort((a, b) => a[0] - b[0]); const q = (N / 3) | 0, sh = g => [0, 1, 2, 3].map(z => g.filter(x => x[1] === z).length / g.length * 100); mar.sort((a, b) => a - b);
  const pc = (a, b) => a.map((x, i) => x / b[i] * 100), fr = pc(fw, fn);
  return { win: pc(W, NN), t3: pc(T3, NN), time: tm / N, tsd: Math.sqrt(tq / N - (tm / N) ** 2), l3: [w3 / N, a3 / N / n], d: d / N, up: pc(up, upn), sh: [sh(rec.slice(0, q)), sh(rec.slice(-q))], fr, back: bk / N / 3 * 100, f3: f3 / N, laps: lap, pop: pop.map(x => x / N * 100), mar: mar.reduce((a, b) => a + b, 0) / N, med: mar[N >> 1], last: last / N, late: [ln / N / n * 100, lw / ln * 100] };
}

const f = (a, q = 1) => a.map(v => (+v).toFixed(q)).join(" "), N = +process.argv[2] || 1000;
console.log("[ ] の中が実際の集計。走り方は 逃げ・先行・差し・追込 の順");
for (const id of (process.argv[3] || Object.keys(CASES).join(",")).split(",")) { const m = measure(id, N, CFG, 99), K = CASES[id];
  console.log(`== ${K.race.course}${K.race.surface === "turf" ? "芝" : "ダート"}${K.race.distance}m ${m.time.toFixed(1)}秒\n 勝率 ${f(m.win)} [${K.win || ""}]  3着以内 ${f(m.t3)} [${K.t3 || ""}]\n 上がり 勝ち馬と全馬 ${f(m.l3)} [${K.l3.filter(Boolean)}]  最後の200mの減速 ${m.d.toFixed(2)} [${K.d}]  上がり順位別の勝率 ${f(m.up)} [${K.up || ""}]\n 勝ち馬の走り方 速い流れ ${f(m.sh[0], 0)} 遅い流れ ${f(m.sh[1], 0)} [${K.sh ? K.sh.join(" | ") : ""}]\n 実力順の勝率 ${f(m.pop.slice(0, 5))}  枠別 ${f(m.fr)}  着差の中央 ${m.med.toFixed(2)}秒  最下位まで ${m.last.toFixed(1)}秒\n 200mごと ${f(m.laps)}`); }

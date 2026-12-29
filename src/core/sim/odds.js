// 倍率。世間が知っている情報だけで同じレースを何度も走らせ、着順の確率を出す
import { rng, normal, prepare, simulate, CFG } from "./race-sim.js";
export const ODDS = { samples: 300, publicSd: 1.3, smooth: 0.16, floor: 0.0015, payback: 0.9, minOdds: 1.1 };
/** 世間から見た馬。隠している個性と調子の波を除き、評価のずれ（点）を足す。bias は週の中で変えない */
export function publicView(h, bias) { const s = {}; for (const k in h.stats) s[k] = h.stats[k] + bias; return { ...h, stats: s, wave: 0, traits: undefined }; }
/** 勝つ割合が share(強さなりの割合) と同じになるように、馬ごとに掛ける重さを決める。全部の式別が同じ重さから出るので、倍率どうしは食い違わない */
function fit(X, n, S, share) {
  const m = new Float64Array(n).fill(1), win = new Float64Array(n); let want;
  for (let t = 0; t < 80; t++) {
    win.fill(0); for (let k = 0; k < S; k++) { let T = 0; for (let i = 0; i < n; i++) T += m[i] * X[k * n + i]; for (let i = 0; i < n; i++) win[i] += m[i] * X[k * n + i] / T / S; }
    want ??= share(Array.from(win)); let far = 0; for (let i = 0; i < n; i++) { const q = want[i] / win[i]; far = Math.max(far, Math.abs(q - 1)); m[i] *= q; }
    if (far < 0.004) break;
  }
  return m;
}
export function odds(hs, race, seed, o = {}, C = CFG) {
  const O = { ...ODDS, ...o }, r = rng(seed), n = hs.length, bias = O.bias || hs.map(() => O.publicSd * normal(r)), p = prepare(hs.map((h, i) => publicView(h, bias[i])), race, C), S = O.samples, places = n >= 8 ? 3 : 2;
  const win = new Float64Array(n), plc = new Float64Array(n), ex = new Float64Array(n * n), t3 = new Float64Array(n * n * n), w = new Float64Array(n), X = new Float64Array(S * n), tau = O.smooth * race.distance / 1600;
  for (let k = 0; k < S; k++) { for (let i = 0; i < n; i++) p.wave[i] = normal(r); const R = simulate(p, (seed * 31 + k * 2654435761) >>> 0, false, C), t0 = R.time[R.order[0]];
    for (let i = 0; i < n; i++) X[k * n + i] = Math.exp(-(R.time[i] - t0) / tau) + O.floor; } // 0.1秒台の差は、もう一度走れば入れ替わりうるとみなす
  const mul = O.share ? fit(X, n, S, O.share) : null;
  for (let k = 0; k < S; k++) { let T = 0; for (let i = 0; i < n; i++) T += w[i] = X[k * n + i] * (mul ? mul[i] : 1);
    for (let i = 0; i < n; i++) { const p1 = w[i] / T; win[i] += p1; for (let j = 0; j < n; j++) { if (j === i) continue; const p2 = p1 * w[j] / (T - w[i]); ex[i * n + j] += p2; if (places === 2) { plc[i] += p2; plc[j] += p2; }
        const q = p2 / (T - w[i] - w[j]); for (let l = 0; l < n; l++) { if (l === i || l === j) continue; const p3 = q * w[l]; t3[(i * n + j) * n + l] += p3; if (places === 3) { plc[i] += p3; plc[j] += p3; plc[l] += p3; } } } } }
  const f = x => x <= 0 ? 99999 : Math.max(O.minOdds, Math.min(99999, Math.floor(O.payback / x * 10) / 10)), key = (...a) => a.sort((x, y) => x - y).join("-"), Q = {}, W = {}, T3 = {};
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (j === i) continue; const a = key(i, j); Q[a] = (Q[a] || 0) + ex[i * n + j] / S; for (let l = 0; l < n; l++) { if (l === i || l === j) continue; const x = t3[(i * n + j) * n + l] / S, c = key(i, j, l); T3[c] = (T3[c] || 0) + x; for (const z of [a, key(i, l), key(j, l)]) W[z] = (W[z] || 0) + x; } }
  const M = x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, f(v)]));
  return { places, prob: Array.from(win, x => x / S), probPlace: Array.from(plc, x => x / S), probQuinella: Q, win: Array.from(win, x => f(x / S)), place: Array.from(plc, x => f(x / S)), quinella: M(Q), wide: M(W), trio: M(T3), exacta: (i, j) => f(ex[i * n + j] / S), trifecta: (i, j, l) => f(t3[(i * n + j) * n + l] / S) };
}

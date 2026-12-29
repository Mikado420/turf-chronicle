// 倍率。世間が知っている情報だけで同じレースを何度も走らせ、着順の確率を出す
import { rng, normal, prepare, simulate, CFG } from "./race-sim.js";
export const ODDS = { samples: 300, publicSd: 1.3, smooth: 0.16, floor: 0.0015, payback: 0.9, minOdds: 1.1, second: 0.95, third: 0.9 }; // second・third=share で割合を決めたとき、2着・3着に来る割合を勝つ割合の何乗とみなすか（1より小さいほど、人気の無い馬も来る）
/** 世間から見た馬。隠している個性と調子の波を除き、評価のずれ（点）を足す。bias は週の中で変えない */
export function publicView(h, bias) { const s = {}; for (const k in h.stats) s[k] = h.stats[k] + bias; return { ...h, stats: s, wave: 0, traits: undefined }; }
export function odds(hs, race, seed, o = {}, C = CFG) {
  const O = { ...ODDS, ...o }, r = rng(seed), n = hs.length, bias = O.bias || hs.map(() => O.publicSd * normal(r)), p = prepare(hs.map((h, i) => publicView(h, bias[i])), race, C), S = O.samples, places = n >= 8 ? 3 : 2;
  const win = new Float64Array(n), plc = new Float64Array(n), ex = new Float64Array(n * n), t3 = new Float64Array(n * n * n), w = new Float64Array(n), X = new Float64Array(S * n), tau = O.smooth * race.distance / 1600;
  for (let k = 0; k < S; k++) { for (let i = 0; i < n; i++) p.wave[i] = normal(r); const R = simulate(p, (seed * 31 + k * 2654435761) >>> 0, false, C), t0 = R.time[R.order[0]];
    for (let i = 0; i < n; i++) X[k * n + i] = Math.exp(-(R.time[i] - t0) / tau) + O.floor; } // 0.1秒台の差は、もう一度走れば入れ替わりうるとみなす
  // share があれば、試し走りから出した勝つ割合を渡して合わせたい割合をもらい、2着・3着はその割合から順に決める
  let rows = S, w2 = w, w3 = w;
  if (O.share) { const base = new Float64Array(n); for (let k = 0; k < S; k++) { let T = 0; for (let i = 0; i < n; i++) T += X[k * n + i]; for (let i = 0; i < n; i++) base[i] += X[k * n + i] / T / S; }
    X.set(O.share(Array.from(base))); rows = 1; w2 = new Float64Array(n); w3 = new Float64Array(n); }
  for (let k = 0; k < rows; k++) { let T = 0, T2 = 0, T3 = 0; for (let i = 0; i < n; i++) T += w[i] = X[k * n + i];
    if (O.share) for (let i = 0; i < n; i++) { w2[i] = w[i] ** O.second; w3[i] = w[i] ** O.third; }
    for (let i = 0; i < n; i++) { T2 += w2[i]; T3 += w3[i]; }
    for (let i = 0; i < n; i++) { const p1 = w[i] / T; win[i] += p1; for (let j = 0; j < n; j++) { if (j === i) continue; const p2 = p1 * w2[j] / (T2 - w2[i]); ex[i * n + j] += p2; if (places === 2) { plc[i] += p2; plc[j] += p2; }
        const q = p2 / (T3 - w3[i] - w3[j]); for (let l = 0; l < n; l++) { if (l === i || l === j) continue; const p3 = q * w3[l]; t3[(i * n + j) * n + l] += p3; if (places === 3) { plc[i] += p3; plc[j] += p3; plc[l] += p3; } } } } }
  const f = x => x <= 0 ? 99999 : Math.max(O.minOdds, Math.min(99999, Math.floor(O.payback / x * 10) / 10)), key = (...a) => a.sort((x, y) => x - y).join("-"), Q = {}, W = {}, T3 = {};
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (j === i) continue; const a = key(i, j); Q[a] = (Q[a] || 0) + ex[i * n + j] / rows; for (let l = 0; l < n; l++) { if (l === i || l === j) continue; const x = t3[(i * n + j) * n + l] / rows, c = key(i, j, l); T3[c] = (T3[c] || 0) + x; for (const z of [a, key(i, l), key(j, l)]) W[z] = (W[z] || 0) + x; } }
  const M = x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, f(v)]));
  return { places, prob: Array.from(win, x => x / rows), probPlace: Array.from(plc, x => x / rows), probQuinella: Q, win: Array.from(win, x => f(x / rows)), place: Array.from(plc, x => f(x / rows)), quinella: M(Q), wide: M(W), trio: M(T3), exacta: (i, j) => f(ex[i * n + j] / rows), trifecta: (i, j, l) => f(t3[(i * n + j) * n + l] / rows) };
}
